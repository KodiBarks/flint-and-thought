// Anonymous reports to the game's makers. Nothing is sent until the player says yes, or if no address is set.
// A report holds counts, the computer's make-up and model names. Never prompts, keys or addresses.
// The text of an error can hold anything, so what looks private is taken out of it first.
// Chronicle entries name villagers and hold words the AI wrote, so they are a separate choice.
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PROCESSES, RAW, RECIPES } from './items.js';
import { variant } from './food.js';

const EVERY = 5 * 60000, MOST_ERRORS = 20, STORIES = 200, WAITING = 1000, UNLOCKS = 600, TRIES = 200;
const SERVICES = { 'integrate.api.nvidia.com': 'nvidia', 'api.openai.com': 'openai', 'openrouter.ai': 'openrouter', 'api.groq.com': 'groq', 'api.together.xyz': 'together', 'api.mistral.ai': 'mistral', 'api.deepseek.com': 'deepseek', 'api.anthropic.com': 'anthropic', 'generativelanguage.googleapis.com': 'google', 'api.x.ai': 'xai', 'api.fireworks.ai': 'fireworks', 'api.cerebras.ai': 'cerebras' };
const COUNTS = ['births', 'deaths', 'discoveries', 'experiments'], KINDS = ['causes', 'chronicle'];

// Private services and names that look like a path or an account are only reported as "other" and "custom".
export const service = url => { try { return SERVICES[new URL(url).hostname] || 'other'; } catch { return 'other'; } };
export const modelLabel = name => !name ? null : name.length <= 80 && /^\w[\w.-]*(\/[\w.-]+){0,2}(:[\w.-]+)?$/.test(name) ? name : 'custom';

// The kind of error and the line of the game it came from. 
export function describe(e) {
  const type = /^[A-Za-z]{1,40}$/.test(e?.name) ? e.name : 'Error', code = /^[A-Z][A-Z0-9_]{1,40}$/.test(e?.code) ? e.code : '';
  const at = String(e?.stack || '').split('\n').filter(l => !/node:|node_modules/.test(l)).map(l => l.trim().match(/[\\/]((?:src[\\/])?[a-z]+\.js):(\d+)(?::\d+)?\)?$/)).find(Boolean);
  return { type: code ? `${type} ${code}` : type, at: at ? `${at[1].replace(/\\/g, '/')}:${at[2]}` : 'unknown' };
}

// An error's own words, without what could be private: known secrets and names, then anything shaped like an address, a path, a key or quoted text.
export function redact(message, secrets = [], names = []) {
  let t = String(message ?? '').slice(0, 2000);
  for (const s of secrets) if (s && s.length > 2) t = t.replaceAll(s, '[private]');
  t = t.replace(/\b[a-z][a-z\d+.-]*:\/\/[^\s'"`)]+/gi, '[address]').replace(/[^\s@'"`]+@[^\s@'"`]+\.[^\s@'"`]+/g, '[email]').replace(/\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, '[address]')
    // Quoted: a path may have spaces in it, and a plain word such as 'food' is worth keeping.
    .replace(/(["'`])((?:(?!\1)[^\n])*)\1/g, (all, q, inside) => q !== '"' && /^[\w$.\[\]-]{1,40}$/.test(inside) ? all : /^([a-z]:)?[\\/~]/i.test(inside) ? '[path]' : '[text]')
    .replace(/(^|[\s(=:,])(?:[a-z]:[\\/]|~?\/|\\\\)[^\n:,;)]*/gi, '$1[path]')
    .replace(/\b(?:(?:nvapi|sk|gsk|key)[-_]|bearer\s+)[\w.-]{6,}/gi, '[key]').replace(/\b(?=[\w-]*\d)[\w-]{20,}\b/g, '[key]');
  if (names.length) t = t.replace(new RegExp(`(?<![\\p{L}\\d])(?:${names.map(n => n.replace(/[^\p{L}\d ]/gu, '\\$&')).join('|')})(?![\\p{L}\\d])`, 'gu'), '[name]');
  return t.replace(/\s+/g, ' ').trim().slice(0, 200);
}

const graphics = () => new Promise(done => {
  if (process.platform === 'darwin') return done(null);   // the chip's name says it
  execFile('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader'], { timeout: 4000, windowsHide: true }, (e, out) => done(e ? null : out.split('\n')[0].trim().slice(0, 80) || null));
});

// Goes up when reports start to hold more than players were told of. Whoever agreed to less is asked again, and nothing is sent until they answer.
export const TERMS = 2;

export class Heartbeat {
  constructor({ url, file, version, env = process.env, every = EVERY }) {
    this.url = this.address(env.DO_NOT_TRACK && env.DO_NOT_TRACK !== '0' ? '' : env.HEARTBEAT_URL || url);
    Object.assign(this, { file, version, every });
    this.run = randomUUID(); this.began = performance.now(); this.seq = 0;
    this.errors = new Map(); this.tallies = new Set(); this.past = this.zero(); this.base = null; this.gpu = null;
    this.world = 0; this.had = []; this.older = []; this.read = []; this.untold = []; this.tries = []; this.tried = 0;
    this.saved = { on: null };
    try { if (existsSync(file)) this.saved = { on: null, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { /* ask again */ }
    if (this.saved.on === true && (this.saved.terms || 1) < TERMS) this.saved.on = null;
  }
  address(url) {
    try { const u = new URL(url); return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)) ? u.href : ''; } catch { return ''; }
  }
  get stories() { return this.on && this.saved.stories === true; }
  get on() { return !!this.url && this.saved.on === true; }
  zero() { return { ...Object.fromEntries(COUNTS.map(k => [k, 0])), causes: {}, chronicle: {} }; }
  write() {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify(this.saved)); renameSync(`${this.file}.tmp`, this.file);
  }

  // ── what is counted
  ai(settings) { this.settings = settings; for (const a of [settings.cloud, settings.helper]) this.tallies.add(a.stats); }
  totals(sea) {
    const t = this.zero();
    for (const s of sea.islands) {
      for (const k of COUNTS) t[k] += s.stats[k] || 0;
      for (const g of s.graves) t.causes[g.cause] = (t.causes[g.cause] || 0) + 1;
      for (const [k, n] of Object.entries(s.stats.entries || {})) t.chronicle[k] = (t.chronicle[k] || 0) + n;
    }
    return t;
  }
  // Only what happened in this run: a loaded save's history is not counted again.
  island(sea) { this.collect(); this.older = this.unlocks(); this.world++;
    sea.islands.forEach((s, i) => this.listen(s, i));
    this.had = sea.islands.map(s => new Set(Object.keys(s.discoveries || {}))); this.read = sea.islands.map(s => s.log.at(-1)?.id || 0); this.past = this.lived(); this.sea = sea; this.base = this.totals(sea); }
  listen(s, i) { s.onFail = f => { try { this.failed(s, i, f); } catch (e) { this.error('reporting', e); } }; }
  // Another island raised in the running game.
  joined(s) { const i = this.sea.islands.indexOf(s); this.listen(s, i); this.had[i] = new Set(); this.read[i] = 0; }
  // An experiment that came to nothing: what went in, what it was for and why it was turned down. The names the AI gave are only kept if stories are shared.
  failed(sim, island, { idea, puzzle, said, by, dropped }) {
    if (idea.blind) return;
    const own = i => !!sim.custom[i], plain = i => variant(i)?.base || i, real = i => !own(i) && (Object.hasOwn(RAW, plain(i)) || Object.hasOwn(RECIPES, plain(i))), out = sim.judge(idea, puzzle), parts = {};
    for (const [i, n] of Object.entries(idea.ingredients)) { const k = real(i) || this.stories ? i : 'something they made up'; parts[k] = (parts[k] || 0) + n; }
    const recipe = id => Object.hasOwn(RECIPES, id ?? '') ? id : null;
    this.tries.push({ n: ++this.tried, world: this.world, island, day: sim.day, process: Object.hasOwn(PROCESSES, idea.process) ? idea.process : null, ingredients: parts, for: recipe(puzzle),
      why: out.known ? 'known' : by || out.lacks || (out.near ? 'close' : 'nothing'), like: recipe(out.known || out.like), dropped, ...(this.stories && { name: String(idea.name).slice(0, 60), said: String(said).slice(0, 200) }) });
    this.tries = this.tries.slice(-WAITING);
  }
  // What each island unlocked in this run, and on which of its days. Things the villagers made up are only counted, since the AI named them.
  unlocks() {
    const now = !this.sea ? [] : this.sea.islands.flatMap((s, island) => Object.entries(s.discoveries || {}).filter(([id]) => !this.had[island].has(id)).map(([id, d]) => {
      const known = !s.custom[id] && Object.hasOwn(RECIPES, id);
      return { world: this.world, island, day: d.day, tech: known ? id : null, era: known ? RECIPES[id].era : null, learned: /^the people of /.test(d.by) };
    }));
    return [...this.older, ...now].slice(-UNLOCKS);
  }
  lived() {
    if (!this.sea) return this.past;
    const now = this.totals(this.sea), out = this.zero();
    for (const k of COUNTS) out[k] = this.past[k] + now[k] - this.base[k];
    for (const m of KINDS) for (const c of new Set([...Object.keys(this.past[m]), ...Object.keys(now[m])])) {
      const n = (this.past[m][c] || 0) + (now[m][c] || 0) - (this.base[m][c] || 0);
      if (n > 0) out[m][c] = n;
    }
    return out;
  }
  // Chronicle entries written since last time, kept until they get through.
  collect() {
    if (!this.sea) return;
    this.sea.islands.forEach((s, i) => {
      if (this.stories) for (const l of s.log) if (l.id > this.read[i]) this.untold.push(this.entry(l, i));
      this.read[i] = s.log.at(-1)?.id || 0;
    });
    this.untold = this.untold.slice(-WAITING);
  }
  entry(l, i) { return { world: this.world, island: i, id: l.id, day: l.day, type: l.type, text: String(l.text).slice(0, 400) }; }
  error(during, e) {
    const d = { during, ...describe(e) }, key = Object.values(d).join('|');
    if (!this.errors.has(key) && this.errors.size >= MOST_ERRORS) return;
    const text = this.words(e), seen = this.errors.get(key);
    if (seen) { seen.count++; seen.text = text || seen.text; } else this.errors.set(key, { ...d, text, count: 1 });
  }

  // Never lets a fault in the cleaning stop the game or send the text as it was.
  words(e) {
    try {
      const s = this.settings, keys = s ? [...Object.values(s.keys), s.env.NVIDIA_API_KEY, s.env.AI_API_KEY] : [];
      const people = (this.sea?.islands || []).flatMap(i => [...i.villagers, ...i.graves]), made = (this.sea?.islands || []).flatMap(i => Object.keys(i.custom || {}));
      const names = [...new Set([...people.flatMap(v => [v.name, v.surname]), ...made])].filter(Boolean).sort((a, b) => b.length - a.length);
      return redact(e?.message, [...keys, os.homedir(), os.hostname(), os.userInfo().username], names);
    } catch { return ''; }
  }
  report(event) {
    const unlocked = this.unlocks();
    const v = this.settings.values, sum = { calls: 0, ok: 0, failed: 0, tokens: 0, ms: 0 }, failures = {};
    for (const t of this.tallies) {
      for (const k in sum) sum[k] += t[k] || 0;
      for (const [k, n] of Object.entries(t.reasons || {})) failures[k] = (failures[k] || 0) + n;
    }
    const cloud = v.cloudOn ? service(v.cloudUrl) : null, theirs = m => cloud === 'other' && m ? 'custom' : modelLabel(m), cpus = os.cpus();
    return {
      v: 1, install: this.saved.id || '(made when you say yes)', run: this.run, seq: this.seq, event, version: this.version,
      app: process.versions.electron ? 'desktop' : 'source', seconds: Math.round((performance.now() - this.began) / 1000),
      hardware: { os: process.platform, release: os.release().split('.').slice(0, 2).join('.'), arch: process.arch, cpu: (cpus[0]?.model || 'unknown').trim().slice(0, 80), cores: cpus.length, memoryGB: Math.round(os.totalmem() / 2 ** 30), gpu: this.gpu },
      ai: { service: cloud, cloud: v.cloudOn ? theirs(v.cloudModel) : null, inventor: v.cloudOn ? theirs(v.inventor) : null, local: v.localOn ? modelLabel(v.localModel) : null,
        calls: sum.calls, ok: sum.ok, failed: sum.failed, tokens: sum.tokens, avgMs: sum.ok ? Math.round(sum.ms / sum.ok) : 0, failures },
      island: { ...this.lived(), day: this.sea.islands[0].day, people: this.sea.islands.reduce((n, s) => n + s.villagers.length, 0), eras: this.sea.islands.map(s => s.era),
        tech: unlocked.filter(u => u.tech), originals: unlocked.filter(u => !u.tech).length },
      errors: [...this.errors.values()],
    };
  }

  // ── sending. A lost report doesn't matter, as the next one carries the run's totals again
  async post(body, timeout = 8000) {
    try { return (await fetch(this.url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'flint-and-thought' }, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(timeout) })).ok; }
    catch { return false; }
  }
  async beat(event = 'beat', timeout) {
    if (!this.on) return;
    this.seq++; this.collect();
    const stories = this.untold.slice(0, STORIES), tries = this.tries.slice(0, TRIES), sent = await this.post({ ...this.report(event), ...(tries.length && { tries }), ...(stories.length && { stories }) }, timeout);
    if (sent) this.tries = this.tries.filter(t => !tries.includes(t));
    if (sent) this.untold = this.untold.filter(s => !stories.includes(s));
    return sent;
  }
  async start() {
    if (!this.on || this.timer) return;
    this.timer = setInterval(() => this.beat(), this.every); this.timer.unref();
    this.gpu ??= await graphics();
    if (this.saved.crash) {
      // Kept until it gets through, unless the player has said no meanwhile.
      const crash = this.saved.crash;
      if (await this.post(crash) && this.on && this.saved.crash === crash) { delete this.saved.crash; this.write(); }
    }
    if (this.timer) await this.beat('start');
  }
  async stop() { if (!this.timer) return; clearInterval(this.timer); this.timer = null; await this.beat('stop', 2000); }
  // There is no time to send anything while crashing, so it is written down and sent next time.
  crash(e) {
    if (!this.on) return;
    try { this.error('crash', e); this.seq++; this.saved.crash = this.report('crash'); this.write(); } catch { /* never make a crash worse */ }
  }
  // Saying no forgets the number, so nothing ties a later yes to it.
  choose(on, stories = false) {
    this.collect();   // entries from before a yes are never sent
    const was = this.saved.on, id = this.saved.id || randomUUID();
    this.saved = on ? { ...this.saved, id, on, terms: TERMS, stories: stories === true } : { on };
    if (!this.stories) { this.untold = []; this.tries = this.tries.filter(t => !t.name); }
    this.write();
    if (on === was) return;
    if (on) { this.start(); return; }
    clearInterval(this.timer); this.timer = null; this.run = randomUUID(); this.seq = 0;
  }
  shown() { return { available: !!this.url, on: this.saved.on, stories: this.saved.stories === true, example: this.url ? { ...this.report('beat'), tries: this.tries.slice(-2) } : null, story: this.sea.islands.flatMap((s, i) => s.log.slice(-1).map(l => this.entry(l, i))) }; }
}
