// Collects the game's anonymous reports and shows the totals. Run it on a server of your own, behind https.
// It keeps the newest report of each run. Senders' network addresses are never stored or logged.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { runPage, statsPage, storiesPage, triesPage } from './pages.js';

const QUIET = 12 * 60000, LIMIT = 500000, PER_MINUTE = 1200;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, EVENTS = ['start', 'beat', 'stop', 'crash'];
const num = (n, max = 1e12) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0;
const str = (s, max = 80) => typeof s === 'string' ? s.replace(/[^\x20-\x7e]/g, '').slice(0, max) || null : null;
const counts = o => Object.fromEntries(Object.entries(Object(o)).slice(0, 40).map(([k, n]) => [str(k, 40), num(n, 1e9)]).filter(([k, n]) => k && n));

// Why an experiment came to nothing.
const WHY = ['known', 'judge', 'worth', 'unjudged', 'heat', 'place', 'tool', 'ingredient', 'process', 'fewer', 'close', 'nothing'];

// Only the fields listed here are kept, whatever is sent.
export function clean(b) {
  if (b?.v !== 1 || !ID.test(b.install) || !ID.test(b.run) || !EVENTS.includes(b.event)) return null;
  const h = Object(b.hardware), a = Object(b.ai), i = Object(b.island);
  return {
    install: b.install, run: b.run, seq: num(b.seq, 1e9), event: b.event, version: str(b.version, 20), app: b.app === 'desktop' ? 'desktop' : 'source', seconds: num(b.seconds, 1e9),
    hardware: { os: str(h.os, 20), release: str(h.release, 20), arch: str(h.arch, 20), cpu: str(h.cpu), cores: num(h.cores, 4096), memoryGB: num(h.memoryGB, 1e5), gpu: str(h.gpu) },
    ai: { service: str(a.service, 20), cloud: str(a.cloud), inventor: str(a.inventor), local: str(a.local), calls: num(a.calls), ok: num(a.ok), failed: num(a.failed), tokens: num(a.tokens), avgMs: num(a.avgMs, 1e7), failures: counts(a.failures) },
    island: { ...Object.fromEntries(['births', 'deaths', 'discoveries', 'experiments', 'day', 'people'].map(k => [k, num(i[k], 1e9)])), causes: counts(i.causes), chronicle: counts(i.chronicle), eras: (Array.isArray(i.eras) ? i.eras : []).slice(0, 2).map(e => num(e, 100)), originals: num(i.originals, 1e6),
      tech: (Array.isArray(i.tech) ? i.tech : []).slice(0, 600).map(e => Object(e)).map(e => ({ world: num(e.world, 1e6), island: num(e.island, 1), day: num(e.day, 1e9), tech: str(e.tech, 40), era: num(e.era, 100), learned: e.learned === true })).filter(e => e.tech) },
    tries: (Array.isArray(b.tries) ? b.tries : []).slice(0, 200).map(e => Object(e)).map(e => ({ n: num(e.n, 1e9), world: num(e.world, 1e6), island: num(e.island, 1), day: num(e.day, 1e9), process: str(e.process, 20), ingredients: Object.fromEntries(Object.entries(counts(e.ingredients)).slice(0, 6)), for: str(e.for, 40), like: str(e.like, 40), why: WHY.includes(e.why) ? e.why : 'nothing', dropped: e.dropped === true, name: str(e.name, 60), said: str(e.said, 200) })).filter(e => e.process),
    stories: (Array.isArray(b.stories) ? b.stories : []).slice(0, 200).map(e => Object(e)).map(e => ({ world: num(e.world, 1e6), island: num(e.island, 1), id: num(e.id), day: num(e.day, 1e9), type: str(e.type, 20), text: typeof e.text === 'string' ? e.text.replace(/[\x00-\x1f]/g, ' ').slice(0, 400) : '' })).filter(e => e.text),
    errors: (Array.isArray(b.errors) ? b.errors : []).slice(0, 20).map(e => Object(e)).map(e => ({ during: str(e.during, 20), type: str(e.type, 80), at: str(e.at, 60), text: str(e.text, 200), count: num(e.count, 1e9) })),
  };
}

const ending = (r, now) => r.event === 'stop' ? 'finished' : r.event === 'crash' ? 'crashed' : now - r.last < QUIET ? 'playing' : 'vanished';
const modelOf = a => [a.cloud, a.inventor && a.inventor !== a.cloud && `${a.inventor} (inventing)`, a.local && `${a.local} (local)`].filter(Boolean).join(' + ') || 'AI off';
const middle = l => l[Math.floor((l.length - 1) / 2)];

export class Store {
  constructor(file) {
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS runs (run TEXT PRIMARY KEY, install TEXT NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, beats INTEGER NOT NULL, seq INTEGER NOT NULL, event TEXT NOT NULL, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS stories (run TEXT NOT NULL, world INTEGER NOT NULL, island INTEGER NOT NULL, id INTEGER NOT NULL, day INTEGER NOT NULL, type TEXT, text TEXT NOT NULL, got INTEGER NOT NULL, PRIMARY KEY (run, world, island, id)); CREATE TABLE IF NOT EXISTS tries (run TEXT NOT NULL, n INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (run, n))');
    this.fail = this.db.prepare('INSERT OR IGNORE INTO tries VALUES (?, ?, ?)');
    this.tell = this.db.prepare('INSERT OR IGNORE INTO stories VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    this.put = this.db.prepare(`INSERT INTO runs VALUES (?, ?, ?, ?, 1, ?, ?, ?) ON CONFLICT(run) DO UPDATE SET beats = beats + 1, last = excluded.last, seq = excluded.seq, event = excluded.event, data = excluded.data WHERE excluded.seq > runs.seq AND excluded.install = runs.install`);
  }
  add({ install, run, seq, event, stories, tries, ...rest }, now = Date.now()) {
    this.db.exec('BEGIN');
    try {
      this.put.run(run, install, now, now, seq, event, JSON.stringify(rest));
      for (const s of stories) this.tell.run(run, s.world, s.island, s.id, s.day, s.type, s.text, now);
      for (const { n, ...t } of tries) this.fail.run(run, n, JSON.stringify(t));
      this.db.exec('COMMIT');
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  // The newest islands' stories, each told from its beginning.
  stories(islands = 20) {
    return this.db.prepare('SELECT run, world, island, MAX(got) AS last FROM stories GROUP BY run, world, island ORDER BY last DESC LIMIT ?').all(islands)
      .map(s => ({ ...s, entries: this.db.prepare('SELECT day, type, text FROM stories WHERE run = ? AND world = ? AND island = ? ORDER BY id DESC LIMIT 500').all(s.run, s.world, s.island).reverse() }));
  }
  shelf(most = 100) { return this.db.prepare('SELECT run, world, island, MAX(got) AS last, MAX(day) AS day, COUNT(*) AS entries FROM stories GROUP BY run, world, island ORDER BY last DESC, island LIMIT ?').all(most); }
  tale({ run, world, island }, most = 3000) { return this.db.prepare('SELECT day, type, text FROM stories WHERE run = ? AND world = ? AND island = ? ORDER BY id DESC LIMIT ?').all(run, world, island, most).reverse(); }
  // Failed experiments, the same ingredients and work for the same problem counted together.
  tries(now, { days = 0, version = '', why = '' } = {}) {
    const same = {}, reasons = {}; let total = 0;
    for (const r of this.db.prepare("SELECT t.data, r.install FROM tries t JOIN runs r ON r.run = t.run WHERE r.first >= ? AND (? = '' OR json_extract(r.data, '$.version') = ?) ORDER BY t.rowid").iterate(days ? now - days * 86400000 : 0, version, version)) {
      const t = JSON.parse(r.data); reasons[t.why] = (reasons[t.why] || 0) + 1; total++;
      if (why && t.why !== why) continue;
      const parts = Object.keys(t.ingredients).sort(), g = same[[t.process, parts, t.for, t.why].join('|')] ||= { process: t.process, parts, for: t.for, why: t.why, like: t.like, times: 0, dropped: 0, installs: new Set(), days: [], names: {}, said: '' };
      g.times++; g.installs.add(r.install); g.days.push(t.day); g.like = t.like || g.like; g.said = t.said || g.said; if (t.dropped) g.dropped++; if (t.name) g.names[t.name] = (g.names[t.name] || 0) + 1;
    }
    const list = Object.values(same).map(({ installs, days: l, names, ...g }) => ({ ...g, installs: installs.size, first: Math.min(...l), names: Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n) })).sort((a, b) => b.installs - a.installs || b.times - a.times);
    return { total, reasons, list };
  }
  run(id) { const r = this.db.prepare('SELECT * FROM runs WHERE run = ?').get(id); return r && { ...r, ...JSON.parse(r.data), state: ending(r, Date.now()), model: modelOf(JSON.parse(r.data).ai), story: this.storyOf(r.run) }; }
  storyOf(run) { return this.db.prepare('SELECT run, world, island FROM stories WHERE run = ? ORDER BY world DESC, island LIMIT 1').get(run); }
  close() { this.db.close(); }
  // Runs that started in the last so many days (0 for all of them), of one version or every one.
  totals(now = Date.now(), { days = 0, version = '' } = {}) {
    const installs = new Set(), t = { installs: 0, runs: 0, fresh: 0, live: 0, callbacks: 0, hours: 0, seconds: 0, playing: 0, finished: 0, crashed: 0, vanished: 0, calls: 0, answered: 0, tokens: 0, births: 0, deaths: 0, discoveries: 0, experiments: 0, originals: 0 };
    const groups = { models: {}, services: {}, processors: {}, graphics: {}, memory: {}, systems: {}, versions: {} }, tallies = { causes: {}, chronicle: {}, failures: {} }, errors = {}, eras = {}, tech = {}, starts = [], recent = [], born = new Map(), allVersions = new Set(), since = days ? now - days * 86400000 : 0;
    const plus = (o, more) => { for (const [k, n] of Object.entries(more)) o[k] = (o[k] || 0) + n; };
    for (const r of this.db.prepare('SELECT * FROM runs ORDER BY first').iterate()) {
      const d = JSON.parse(r.data), h = d.hardware, a = d.ai, hours = d.seconds / 3600;
      const state = ending(r, now);
      if (d.version) allVersions.add(d.version);
      born.set(r.install, Math.min(r.first, born.get(r.install) ?? Infinity));
      if (version && d.version !== version) continue;
      if (state === 'playing') t.live++;
      if (r.first < since) continue;
      installs.add(r.install); t.runs++; t.callbacks += r.beats; t.hours += hours;
      t.seconds += d.seconds; t[state]++; starts.push([r.first, r.install]);
      t.calls += a.calls; t.answered += a.ok; t.tokens += a.tokens;
      for (const k of ['births', 'deaths', 'discoveries', 'experiments']) t[k] += d.island[k];
      const group = (o, name) => { const g = o[name || 'unknown'] ||= { installs: new Set(), runs: 0, hours: 0, seconds: 0, calls: 0, answered: 0, ms: 0 }; g.seconds += d.seconds; g.installs.add(r.install); g.runs++; g.hours += hours; g.calls += a.calls; g.answered += a.ok; g.ms += a.avgMs * a.ok; };
      const model = modelOf(a);
      t.originals += d.island.originals || 0;
      for (const u of d.island.tech || []) { const g = tech[`${u.era}|${u.tech}`] ||= { name: u.tech, era: u.era, days: [], learned: 0 }; g.days.push(u.day); if (u.learned) g.learned++; }
      group(groups.models, model);
      recent.push({ run: r.run, install: r.install, first: r.first, state, version: d.version, hardware: h, model, seconds: d.seconds, day: d.island.day, deaths: d.island.deaths, tech: (d.island.tech || []).length, errors: d.errors.reduce((n, e) => n + e.count, 0) }); if (recent.length > 25) recent.shift();
      const era = Math.max(0, ...(d.island.eras || []).map(Number).filter(Number.isFinite)); eras[era] = (eras[era] || 0) + 1;
      group(groups.services, [a.service, a.local && 'local'].filter(Boolean).join(' + ') || 'none');
      group(groups.processors, `${h.cpu}, ${h.cores} cores`); if (h.gpu) group(groups.graphics, h.gpu);
      group(groups.memory, `${h.memoryGB} GB`); group(groups.systems, `${h.os} ${h.release} ${h.arch}`); group(groups.versions, `${d.version} ${d.app}`);
      plus(tallies.causes, d.island.causes); plus(tallies.chronicle, d.island.chronicle); plus(tallies.failures, a.failures);
      for (const e of d.errors) { const g = errors[`${d.version}|${e.during}|${e.type}|${e.at}`] ||= { version: d.version, during: e.during, type: e.type, at: e.at, text: '', count: 0, runs: 0, last: 0 }; g.text = e.text || g.text; g.count += e.count; g.runs++; g.last = Math.max(g.last, r.last); }
    }
    t.installs = installs.size; t.fresh = [...installs].filter(i => born.get(i) >= since).length;
    for (const r of recent) r.story = this.storyOf(r.run);
    t.hours = +t.hours.toFixed(1);
    for (const k in groups) groups[k] = Object.entries(groups[k]).map(([name, { installs: who, ms, ...g }]) => ({ name, installs: who.size, ...g, hours: +g.hours.toFixed(1), avgMs: g.answered ? Math.round(ms / g.answered) : 0 })).sort((a, b) => b.runs - a.runs);
    return { totals: t, ...groups, ...tallies, eras, starts,
      tech: Object.values(tech).map(({ days, ...g }) => { days.sort((a, b) => a - b); return { ...g, times: days.length, first: days[0], typical: middle(days), last: days.at(-1) }; }).sort((a, b) => a.era - b.era || a.typical - b.typical || b.times - a.times),
      recent: recent.reverse(), allVersions: [...allVersions].sort().reverse(), errors: Object.values(errors).sort((a, b) => b.count - a.count) };
  }
}

export function receiver({ store, password }) {
  const hash = s => createHash('sha256').update(s).digest(), want = hash(password);
  const allowed = req => { const [kind, code] = (req.headers.authorization || '').split(' '); return kind === 'Basic' && timingSafeEqual(hash(Buffer.from(code || '', 'base64').toString().replace(/^[^:]*:/, '')), want); };
  let minute = 0, taken = 0;
  return http.createServer(async (req, res) => {
    const nonce = randomBytes(12).toString('base64');
    const end = (code, text = '', type = 'text/plain') => { res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(type === 'text/html' && { 'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`, 'referrer-policy': 'no-referrer' }), ...(code === 401 && { 'www-authenticate': 'Basic realm="stats"' }) }); res.end(text); };
    try {
      const { pathname, searchParams: q } = new URL(req.url, 'http://localhost');
      if (req.method === 'POST' && pathname === '/beat') {
        const now = Math.floor(Date.now() / 60000); if (now !== minute) { minute = now; taken = 0; }
        if (++taken > PER_MINUTE) return end(429);
        let text = ''; for await (const c of req) { text += c; if (text.length > LIMIT) return end(413); }
        let b = null; try { b = clean(JSON.parse(text)); } catch { /* not a report */ }
        if (!b) return end(400);
        store.add(b); return end(204);
      }
      if (req.method === 'GET' && ['/', '/stats.json', '/stories', '/stories.json', '/run', '/tries', '/tries.json'].includes(pathname)) {
        if (!allowed(req)) return end(401, 'Password needed');
        const now = Date.now(), json = o => end(200, JSON.stringify(o, null, 2), 'application/json');
        if (pathname === '/stories.json') return json(store.stories());
        if (pathname === '/stories') {
          const shelf = store.shelf(), open = q.has('run') ? shelf.find(s => s.run === q.get('run') && s.world === +q.get('world') && s.island === +q.get('island')) : shelf[0];
          return end(200, storiesPage(shelf, open, open ? store.tale(open) : [], { now, nonce }), 'text/html');
        }
        if (pathname === '/run') { const r = store.run(q.get('id') || ''); return end(r ? 200 : 404, runPage(r, { now, nonce }), 'text/html'); }
        const days = [0, 1, 7, 30, 90].includes(+(q.get('days') || NaN)) ? +q.get('days') : pathname.includes('.') ? 0 : 30, version = q.get('version') || '', s = store.totals(now, { days, version });
        if (pathname.startsWith('/tries')) {
          const why = WHY.includes(q.get('why')) ? q.get('why') : '', t = store.tries(now, { days, version, why });
          return pathname === '/tries' ? end(200, triesPage(t, { days, version, why, allVersions: s.allVersions, now, nonce }), 'text/html') : json(t);
        }
        if (pathname === '/') return end(200, statsPage({ ...s, tries: store.tries(now, { days, version }) }, { days, version, now, nonce }), 'text/html');
        const { starts, ...rest } = s; return json(rest);
      }
      end(404);
    } catch (e) { console.error(e); if (!res.headersSent) end(500); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { STATS_PASSWORD, PORT = 4700, HOST = '0.0.0.0', DB_FILE = 'heartbeat.db' } = process.env;
  if (!STATS_PASSWORD) { console.error('Set STATS_PASSWORD first. It protects the stats page.'); process.exit(1); }
  receiver({ store: new Store(DB_FILE), password: STATS_PASSWORD }).listen(+PORT, HOST, () => console.log(`Collecting reports at port ${PORT}`));
}
