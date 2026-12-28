// Collects the game's anonymous reports and shows the totals. Run it on a server of your own, behind https.
// It keeps the newest report of each run. Senders' network addresses are never stored or logged.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const QUIET = 12 * 60000, LIMIT = 200000, PER_MINUTE = 1200;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, EVENTS = ['start', 'beat', 'stop', 'crash'];
const num = (n, max = 1e12) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0;
const str = (s, max = 80) => typeof s === 'string' ? s.replace(/[^\x20-\x7e]/g, '').slice(0, max) || null : null;
const counts = o => Object.fromEntries(Object.entries(Object(o)).slice(0, 40).map(([k, n]) => [str(k, 40), num(n, 1e9)]).filter(([k, n]) => k && n));

// Only the fields listed here are kept, whatever is sent.
export function clean(b) {
  if (b?.v !== 1 || !ID.test(b.install) || !ID.test(b.run) || !EVENTS.includes(b.event)) return null;
  const h = Object(b.hardware), a = Object(b.ai), i = Object(b.island);
  return {
    install: b.install, run: b.run, seq: num(b.seq, 1e9), event: b.event, version: str(b.version, 20), app: b.app === 'desktop' ? 'desktop' : 'source', seconds: num(b.seconds, 1e9),
    hardware: { os: str(h.os, 20), release: str(h.release, 20), arch: str(h.arch, 20), cpu: str(h.cpu), cores: num(h.cores, 4096), memoryGB: num(h.memoryGB, 1e5), gpu: str(h.gpu) },
    ai: { service: str(a.service, 20), cloud: str(a.cloud), inventor: str(a.inventor), local: str(a.local), calls: num(a.calls), ok: num(a.ok), failed: num(a.failed), tokens: num(a.tokens), avgMs: num(a.avgMs, 1e7), failures: counts(a.failures) },
    island: { ...Object.fromEntries(['births', 'deaths', 'discoveries', 'experiments', 'day', 'people'].map(k => [k, num(i[k], 1e9)])), causes: counts(i.causes), chronicle: counts(i.chronicle), eras: (Array.isArray(i.eras) ? i.eras : []).slice(0, 2).map(e => num(e, 100)) },
    stories: (Array.isArray(b.stories) ? b.stories : []).slice(0, 200).map(e => Object(e)).map(e => ({ world: num(e.world, 1e6), island: num(e.island, 1), id: num(e.id), day: num(e.day, 1e9), type: str(e.type, 20), text: typeof e.text === 'string' ? e.text.replace(/[\x00-\x1f]/g, ' ').slice(0, 400) : '' })).filter(e => e.text),
    errors: (Array.isArray(b.errors) ? b.errors : []).slice(0, 20).map(e => Object(e)).map(e => ({ during: str(e.during, 20), type: str(e.type, 80), at: str(e.at, 60), count: num(e.count, 1e9) })),
  };
}

export class Store {
  constructor(file) {
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS runs (run TEXT PRIMARY KEY, install TEXT NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, beats INTEGER NOT NULL, seq INTEGER NOT NULL, event TEXT NOT NULL, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS stories (run TEXT NOT NULL, world INTEGER NOT NULL, island INTEGER NOT NULL, id INTEGER NOT NULL, day INTEGER NOT NULL, type TEXT, text TEXT NOT NULL, got INTEGER NOT NULL, PRIMARY KEY (run, world, island, id))');
    this.tell = this.db.prepare('INSERT OR IGNORE INTO stories VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    this.put = this.db.prepare(`INSERT INTO runs VALUES (?, ?, ?, ?, 1, ?, ?, ?) ON CONFLICT(run) DO UPDATE SET beats = beats + 1, last = excluded.last, seq = excluded.seq, event = excluded.event, data = excluded.data WHERE excluded.seq > runs.seq AND excluded.install = runs.install`);
  }
  add({ install, run, seq, event, stories, ...rest }, now = Date.now()) {
    this.db.exec('BEGIN');
    try {
      this.put.run(run, install, now, now, seq, event, JSON.stringify(rest));
      for (const s of stories) this.tell.run(run, s.world, s.island, s.id, s.day, s.type, s.text, now);
      this.db.exec('COMMIT');
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  // The newest islands' stories, each told from its beginning.
  stories(islands = 20) {
    return this.db.prepare('SELECT run, world, island, MAX(got) AS last FROM stories GROUP BY run, world, island ORDER BY last DESC LIMIT ?').all(islands)
      .map(s => ({ ...s, entries: this.db.prepare('SELECT day, type, text FROM stories WHERE run = ? AND world = ? AND island = ? ORDER BY id DESC LIMIT 500').all(s.run, s.world, s.island).reverse() }));
  }
  close() { this.db.close(); }
  totals(now = Date.now()) {
    const installs = new Set(), t = { installs: 0, runs: 0, callbacks: 0, hours: 0, playing: 0, finished: 0, crashed: 0, vanished: 0, calls: 0, answered: 0, tokens: 0, births: 0, deaths: 0, discoveries: 0, experiments: 0 };
    const groups = { models: {}, services: {}, processors: {}, graphics: {}, memory: {}, systems: {}, versions: {} }, tallies = { causes: {}, chronicle: {}, failures: {} }, errors = {};
    const plus = (o, more) => { for (const [k, n] of Object.entries(more)) o[k] = (o[k] || 0) + n; };
    for (const r of this.db.prepare('SELECT * FROM runs').iterate()) {
      const d = JSON.parse(r.data), h = d.hardware, a = d.ai, hours = d.seconds / 3600;
      installs.add(r.install); t.runs++; t.callbacks += r.beats; t.hours += hours;
      t[r.event === 'stop' ? 'finished' : r.event === 'crash' ? 'crashed' : now - r.last < QUIET ? 'playing' : 'vanished']++;
      t.calls += a.calls; t.answered += a.ok; t.tokens += a.tokens;
      for (const k of ['births', 'deaths', 'discoveries', 'experiments']) t[k] += d.island[k];
      const group = (o, name) => { const g = o[name || 'unknown'] ||= { installs: new Set(), runs: 0, hours: 0, calls: 0, answered: 0, ms: 0 }; g.installs.add(r.install); g.runs++; g.hours += hours; g.calls += a.calls; g.answered += a.ok; g.ms += a.avgMs * a.ok; };
      group(groups.models, [a.cloud, a.inventor && a.inventor !== a.cloud && `${a.inventor} (inventing)`, a.local && `${a.local} (local)`].filter(Boolean).join(' + ') || 'AI off');
      group(groups.services, [a.service, a.local && 'local'].filter(Boolean).join(' + ') || 'none');
      group(groups.processors, `${h.cpu}, ${h.cores} cores`); if (h.gpu) group(groups.graphics, h.gpu);
      group(groups.memory, `${h.memoryGB} GB`); group(groups.systems, `${h.os} ${h.release} ${h.arch}`); group(groups.versions, `${d.version} ${d.app}`);
      plus(tallies.causes, d.island.causes); plus(tallies.chronicle, d.island.chronicle); plus(tallies.failures, a.failures);
      for (const e of d.errors) { const g = errors[`${d.version}|${e.during}|${e.type}|${e.at}`] ||= { version: d.version, during: e.during, type: e.type, at: e.at, count: 0, runs: 0 }; g.count += e.count; g.runs++; }
    }
    t.installs = installs.size; t.hours = +t.hours.toFixed(1);
    for (const k in groups) groups[k] = Object.entries(groups[k]).map(([name, { installs: who, ms, ...g }]) => ({ name, installs: who.size, ...g, hours: +g.hours.toFixed(1), avgMs: g.answered ? Math.round(ms / g.answered) : 0 })).sort((a, b) => b.runs - a.runs);
    return { totals: t, ...groups, ...tallies, errors: Object.values(errors).sort((a, b) => b.count - a.count) };
  }
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const table = (title, heads, rows) => `<section><h2>${title}</h2>${rows.length ? `<table><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr>${rows.slice(0, 50).map(r => `<tr>${r.map(c => `<td>${esc(typeof c === 'number' ? c.toLocaleString('en') : c)}</td>`).join('')}</tr>`).join('')}</table>` : '<p>Nothing yet.</p>'}</section>`;
const NAMES = ['Ember Isle', 'Tide Isle'];
const tales = l => `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Island stories</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:800px;margin:32px auto;padding:0 16px;color:#10302f;background:#f5f8f4}summary{cursor:pointer;font-weight:600;padding:8px 0}</style><h1>Island stories</h1><p><a href="/">Back to stats</a></p>${l.map(s => `<details><summary>${NAMES[s.island]}, run ${esc(s.run.slice(0, 8))}, up to day ${s.entries.at(-1).day}</summary>${s.entries.map(e => `<p><b>Day ${e.day}</b> ${esc(e.text)}</p>`).join('')}</details>`).join('') || '<p>Nothing yet.</p>'}</html>`;
function page(s) {
  const groups = (title, l) => table(title, ['', 'Installs', 'Runs', 'Hours', 'AI calls', 'Answered', 'Avg reply (s)'], l.map(g => [g.name, g.installs, g.runs, g.hours, g.calls, g.answered, +(g.avgMs / 1000).toFixed(1)]));
  const tally = (title, o) => table(title, ['', 'Count'], Object.entries(o).sort((a, b) => b[1] - a[1])), t = s.totals;
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Flint and Thought stats</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:32px auto;padding:0 16px;color:#10302f;background:#f5f8f4}section{overflow-x:auto}h2{font-size:17px;margin:28px 0 6px}table{border-collapse:collapse;width:100%}th,td{text-align:right;padding:5px 9px;border-bottom:1px solid #cfdcd2;font-variant-numeric:tabular-nums}th:first-child,td:first-child{text-align:left}</style>
<h1>Flint and Thought</h1><p>Only players who agreed to share are counted. <a href="/stories">Read the island stories</a></p>
${table('Totals', ['', ''], [['Installs', t.installs], ['Runs', t.runs], ['Callbacks received', t.callbacks], ['Hours run', t.hours], ['Average run (minutes)', t.runs ? Math.round(t.hours * 60 / t.runs) : 0], ['Running now', t.playing], ['Closed normally', t.finished], ['Crashed', t.crashed], ['Went silent', t.vanished], ['AI calls', t.calls], ['AI calls answered', t.answered], ['Tokens', t.tokens], ['Villagers born', t.births], ['Villagers died', t.deaths], ['Discoveries', t.discoveries], ['Experiments', t.experiments]])}
${groups('AI models', s.models)}${groups('AI services', s.services)}
${table('Errors', ['Type', 'Where', 'During', 'Version', 'Runs', 'Count'], s.errors.map(e => [e.type, e.at, e.during, e.version, e.runs, e.count]))}
${tally('Failed AI calls', s.failures)}${tally('Causes of death', s.causes)}${tally('Chronicle entries', s.chronicle)}
${groups('Processors', s.processors)}${groups('Graphics cards', s.graphics)}${groups('Memory', s.memory)}${groups('Systems', s.systems)}${groups('Versions', s.versions)}</html>`;
}

export function receiver({ store, password }) {
  const hash = s => createHash('sha256').update(s).digest(), want = hash(password);
  const allowed = req => { const [kind, code] = (req.headers.authorization || '').split(' '); return kind === 'Basic' && timingSafeEqual(hash(Buffer.from(code || '', 'base64').toString().replace(/^[^:]*:/, '')), want); };
  let minute = 0, taken = 0;
  return http.createServer(async (req, res) => {
    const end = (code, text = '', type = 'text/plain') => { res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', ...(code === 401 && { 'www-authenticate': 'Basic realm="stats"' }) }); res.end(text); };
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (req.method === 'POST' && pathname === '/beat') {
        const now = Math.floor(Date.now() / 60000); if (now !== minute) { minute = now; taken = 0; }
        if (++taken > PER_MINUTE) return end(429);
        let text = ''; for await (const c of req) { text += c; if (text.length > LIMIT) return end(413); }
        let b = null; try { b = clean(JSON.parse(text)); } catch { /* not a report */ }
        if (!b) return end(400);
        store.add(b); return end(204);
      }
      if (req.method === 'GET' && ['/', '/stats.json', '/stories', '/stories.json'].includes(pathname)) {
        if (!allowed(req)) return end(401, 'Password needed');
        if (pathname === '/stories') return end(200, tales(store.stories()), 'text/html');
        if (pathname === '/stories.json') return end(200, JSON.stringify(store.stories(), null, 2), 'application/json');
        return pathname === '/' ? end(200, page(store.totals()), 'text/html') : end(200, JSON.stringify(store.totals(), null, 2), 'application/json');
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
