import http from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Sea } from './src/sea.js';
import { Mind } from './src/mind.js';
import { AISettings } from './src/ai.js';
import { Heartbeat } from './src/heartbeat.js';
import { Updates } from './src/updates.js';
import { News } from './src/news.js';
import { Ollama, ADDRESS } from './src/ollama.js';
import { hardware, suggest } from './src/hardware.js';
import { TRADES, RAW, RECIPES, ERAS } from './src/items.js';
import { influence } from './src/influence.js';
import { Saves, open, about as summary, titled, fileName, KEPT, LARGEST } from './src/saves.js';
import { W, H, EFFORT } from './src/world.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
if (existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
const PORT = +process.env.PORT || 4600;
const SAVE = path.resolve(ROOT, process.env.SAVE_FILE || 'data/island.json');
const saves = new Saves(path.join(path.dirname(SAVE), 'saves'), JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8')).version);
const options = { villagers: +process.env.START_VILLAGERS || 15, maxVillagers: +process.env.MAX_VILLAGERS || 30 };

// The shortest an island day can be at 1x, in real minutes. The AI usually needs longer, so it sets the real pace.
const TICK_MS = Math.max(0.5, +process.env.DAY_MINUTES || 1) * 60000 / 144;
// Choices made in the web UI are kept beside the island's save and win over .env. The file can hold API keys.
const AI_FILE = path.join(path.dirname(SAVE), 'ai-settings.json');
let settings, ai;
try { settings = new AISettings(process.env, existsSync(AI_FILE) ? JSON.parse(await readFile(AI_FILE, 'utf8')) : {}); }
catch (e) { console.error(`Could not use ${path.basename(AI_FILE)} (${e.message}). Using .env instead.`); settings = new AISettings(); }
ai = settings.ai;
const about = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
const heart = new Heartbeat({ url: about.heartbeat, version: about.version, file: path.join(path.dirname(SAVE), 'heartbeat.json') });
heart.ai(settings);
const updates = new Updates({ repo: about.updates, version: about.version });
if (process.parentPort) updates.attach(process.parentPort, () => sea && broadcast(), path.join(path.dirname(SAVE), 'updates-once'));   // only there in the desktop app
const news = new News({ list: path.join(ROOT, 'public', 'news.json'), version: about.version, file: path.join(path.dirname(SAVE), 'news-seen.json'), played: existsSync(SAVE) });
process.on('uncaughtExceptionMonitor', e => heart.crash(e));
const ollama = new Ollama();
let computer;   // looked at once, when somebody opens the AI settings
// If the local model is meant to be on, make sure Ollama is awake. It's left alone if it's already running or not installed.
const wake = () => { const v = settings.values; if (v.localOn && v.localUrl === ADDRESS) ollama.start().catch(() => {}); };
// Once a model is ready it is switched on. Cloud stays as it was, unless it was only on by default and has no key.
const useLocal = async model => { const v = settings.values; await changeAI({ localOn: true, localUrl: ADDRESS, localModel: model, ...(v.cloudOn && !settings.keyFor(v.cloudUrl) ? { cloudOn: false } : {}) }); broadcast(); };
async function changeAI(b) {
  const next = settings.check(b);
  await mkdir(path.dirname(AI_FILE), { recursive: true });
  await writeFile(`${AI_FILE}.tmp`, JSON.stringify(next, null, 2), { mode: 0o600 }); await rename(`${AI_FILE}.tmp`, AI_FILE);
  settings.apply(next); ai = settings.ai; heart.ai(settings);
  for (const m of minds) m.ai = ai;
}
let sea, minds, game = 0, turn = 0, speed = 1, timer, saving = Promise.resolve();
const clients = new Set();

function adopt(s) { sea = s; game++; blockedSince = 0; minds = sea.islands.map(mind); heart.island(sea); watch(); }
function mind(i) { const m = new Mind(ai, i); m.onError = e => heart.error('thinking', e); return m; }
// Raises another island in the running game.
function raise(name) { const s = sea.add(name, options); if (!s) return false; minds.push(mind(s)); heart.joined(s); watch(); return true; }
// Puts another game in place of the running one, which is kept in case that was a mistake.
async function change(next) { await saves.write(KEPT, sea, titled(summary(sea))); adopt(next); await save(); broadcast(); }
// Time stands still while somebody has the main menu open. It moves again by itself if their page goes away.
const held = () => [...clients].some(c => c.menu);
// Time moves only when everyone on every island has an AI decision to act on.
// The islands take turns asking first, so all get a fair share of the call limit.
let blockedSince = 0;
function think() {
  turn = (turn + 1) % minds.length;
  const go = [...minds.slice(turn), ...minds.slice(0, turn)].map(m => m.ready()).every(Boolean);
  if (go) blockedSince = 0; else blockedSince ||= Date.now();
  return go;
}
// The island on screen gets a call for each villager. The others run in the background, each on one call for everybody.
let watched = 0;
function watch() {
  const seen = new Set([...clients].map(c => c.island));
  if (seen.size && !seen.has(watched)) watched = [...seen][0];
  minds.forEach((m, i) => { m.background = seen.size ? !seen.has(i) : i !== watched; });
}
// Someone the banner names: their island, and enough to draw their face when that island is not on screen.
const named = (i, v) => [i, v.id, v.name, { sex: v.sex, age: v.age, look: v.look, trade: v.trade }];
// Tomorrow's planning, over every island whose night is being held.
function sleepers() {
  const all = minds.flatMap((m, i) => m.dreaming ? [{ i, ...m.sleepers() }] : []);
  return { done: all.reduce((n, s) => n + s.done, 0), total: all.reduce((n, s) => n + s.total, 0), thinking: all.flatMap(s => s.thinking.map(v => named(s.i, v))) };
}
// The island nobody is watching is planned as a whole, so it is not told villager by villager.
const planningOther = () => minds.some(m => m.background && (m.waiting.length || m.sim.villagers.some(v => v.thinking)));
const waiting = () => blockedSince && speed > 0 ? { ms: Date.now() - blockedSince, names: minds.flatMap((m, i) => m.background ? [] : m.waiting.map(v => named(i, v))), other: planningOther(), night: minds.some(m => m.dreaming), sleepers: sleepers(), limit: ai.ready && !ai.cooling && !ai.active && !ai.free } : null;
async function begin() {
  try {
    if (existsSync(SAVE)) { adopt(Sea.load(JSON.parse(await readFile(SAVE, 'utf8')), options)); console.log(`Resuming day ${sea.islands[0].day}`); return; }
  } catch (e) {
    heart.error('loading', e);
    const kept = `${SAVE}.unreadable-${Date.now()}`;
    await rename(SAVE, kept).catch(() => {});
    console.error(`Could not load the save (${e.message}). Kept it as ${path.basename(kept)} and started a new island.`);
  }
  adopt(new Sea(options));
}
function save() {
  const text = JSON.stringify(sea);
  saving = saving.then(async () => {
    await mkdir(path.dirname(SAVE), { recursive: true });
    await writeFile(`${SAVE}.tmp`, text); await rename(`${SAVE}.tmp`, SAVE);
  }).catch(e => { heart.error('saving', e); console.error('Save failed:', e.message); });
  return saving;
}

const state = i => JSON.stringify({ island: i, game, ...sea.islands[i].snapshot(), sea: sea.summary(), speed, tickMs: TICK_MS / Math.max(1, speed), waiting: waiting(), background: minds.map(m => m.background), ai: settings.status(), update: updates.shown, autoUpdate: updates.auto });
const which = url => { const i = +url.searchParams.get('island'); return sea.islands[i] ? i : 0; };
function broadcast() {
  if (!clients.size) return;
  const msg = {};
  for (const c of clients) if (c.writableLength < 1e6) c.write(msg[c.island] ||= `data: ${state(c.island)}\n\n`);
}
let lastSent = 0;
function loop() {
  clearTimeout(timer);
  if (speed > 0 && !held()) {
    try { if (think()) sea.tick(); } catch (e) { heart.error('tick', e); console.error('Tick failed:', e); speed = 0; }
    if (Date.now() - lastSent > (blockedSince ? 500 : 180)) { lastSent = Date.now(); broadcast(); }
  }
  timer = setTimeout(loop, speed > 0 ? (blockedSince ? 100 : TICK_MS / speed) : 500);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/style.css': 'style.css', '/app.js': 'app.js', '/art.js': 'art.js', '/sound.js': 'sound.js', '/menu.js': 'menu.js' };
const reply = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

async function body(req, most = 5000) {
  const refuse = (status, message) => { throw Object.assign(new Error(message), { status }); };
  if (!(req.headers['content-type'] || '').startsWith('application/json')) refuse(415, 'JSON only');
  const parts = []; let size = 0;
  for await (const c of req) { parts.push(c); size += c.length; if (size > most) refuse(413, 'Too large'); }
  const text = Buffer.concat(parts).toString();
  if (most > 5000) return text;
  return Object(JSON.parse(text || '{}'));
}

const server = http.createServer(async (req, res) => {
  try {
    // Local use only: refuse requests that arrive under another host name.
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return reply(res, 403, { error: 'Local access only' });
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && FILES[url.pathname]) {
      const f = FILES[url.pathname];
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)], 'cache-control': 'no-cache', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:" });
      return res.end(await readFile(path.join(ROOT, 'public', f)));
    }
    const sim = sea.islands[which(url)];
    if (req.method === 'GET' && url.pathname === '/api/world')
      return reply(res, 200, { W, H, seed: sim.seed, tiles: sim.world.tiles, home: sim.home, trades: TRADES, effort: EFFORT, eras: ERAS, recipes: Object.values(RECIPES).map(r => ({ id: r.id, era: r.era, kind: r.kind, desc: r.desc })), raw: Object.fromEntries(Object.entries(RAW).map(([k, r]) => [k, { desc: r.desc, food: !!r.food }])) });
    if (req.method === 'GET' && url.pathname === '/api/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      res.island = which(url); res.who = url.searchParams.get('me'); res.menu = url.searchParams.get('menu') === '1'; clients.add(res); watched = res.island; watch(); res.write(`data: ${state(res.island)}\n\n`);
      return req.on('close', () => { clients.delete(res); watch(); });
    }
    if (req.method === 'POST' && url.pathname === '/api/control') {
      const b = await body(req);
      if ([0, 1, 2, 5, 10].includes(b.speed)) { speed = b.speed; loop(); }
      if (typeof b.addIsland === 'string') { if (!raise(b.addIsland)) return reply(res, 400, { error: 'That island is already here' }); await save(); }
      if (b.newIsland === true) await change(new Sea({ ...options, ...(Number.isInteger(b.islands) ? { islands: b.islands } : {}), ...(Number.isInteger(b.seed) && b.seed >= 0 ? { seed: b.seed } : {}) }));
      if (typeof b.menu === 'boolean') { for (const c of clients) if (c.who && c.who === b.me) c.menu = b.menu; blockedSince = 0; }
      broadcast();
      return reply(res, 200, { ok: true });
    }
    if (req.method === 'GET' && url.pathname === '/api/saves') return reply(res, 200, { now: summary(sea), slots: await saves.list() });
    if (req.method === 'POST' && url.pathname === '/api/saves') {
      const b = await body(req);
      if (b.do === 'save') { if (b.slot === KEPT) return reply(res, 400, { error: 'That slot is filled for you' }); await saves.write(b.slot, sea, b.name); }
      else if (b.do === 'load') await change(open(await saves.read(b.slot), options));
      else if (b.do === 'delete') await saves.remove(b.slot);
      else return reply(res, 400, { error: 'Not something a slot can do' });
      return reply(res, 200, { now: summary(sea), slots: await saves.list() });
    }
    // Export downloads a slot, or the running game if none is named. Import plays an exported file, or the island.json of an older version.
    if (req.method === 'GET' && url.pathname === '/api/export') {
      const slot = url.searchParams.get('slot'), text = slot ? await saves.read(slot === KEPT ? KEPT : +slot) : saves.pack(sea);
      let info; try { info = JSON.parse(text).info; info.islands[0].name; } catch { return reply(res, 400, { error: 'That save is damaged' }); }
      res.writeHead(200, { 'content-type': 'application/json', 'content-disposition': `attachment; filename="${fileName(info)}"` });
      return res.end(text);
    }
    if (req.method === 'POST' && url.pathname === '/api/import') { await change(open(await body(req, LARGEST), options)); return reply(res, 200, { now: summary(sea), slots: await saves.list() }); }
    if (req.method === 'POST' && url.pathname === '/api/influence') {
      const b = await body(req), said = influence(sim, b);
      if (b.kind === 'unlock') heart.had?.[which(url)]?.add(b.id);   // the player's doing, not a discovery
      broadcast();
      return reply(res, 200, { said });
    }
    if (req.method === 'GET' && url.pathname === '/api/ai') return reply(res, 200, settings.shown());
    if (req.method === 'POST' && url.pathname === '/api/ai') { await changeAI(await body(req)); wake(); broadcast(); return reply(res, 200, settings.shown()); }
    if (req.method === 'GET' && url.pathname === '/api/ollama') { computer ||= hardware(); return reply(res, 200, { ...await ollama.status(), ...suggest(await computer) }); }
    if (req.method === 'POST' && url.pathname === '/api/ollama') {
      const b = await body(req);
      if (b.cancel === true) ollama.cancel();
      else {
        const model = String(b.model || '').trim().toLowerCase();
        if (!/^[a-z0-9][a-z0-9._/-]{0,80}(:[a-z0-9._-]{1,60})?$/.test(model)) return reply(res, 400, { error: 'Choose a model first' });
        ollama.setUp(model, useLocal);
      }
      return reply(res, 200, { job: ollama.shown() });
    }
    if (req.method === 'POST' && url.pathname === '/api/models') return reply(res, 200, { models: await settings.models(await body(req)) });
    if (req.method === 'GET' && url.pathname === '/api/heartbeat') return reply(res, 200, heart.shown());
    if (req.method === 'POST' && url.pathname === '/api/heartbeat') {
      const b = await body(req);
      if (typeof b.on === 'boolean') heart.choose(b.on, b.stories);
      return reply(res, 200, heart.shown());
    }
    if (req.method === 'GET' && url.pathname === '/api/news') return reply(res, 200, news.shown());
    if (req.method === 'POST' && url.pathname === '/api/news') { await body(req); news.mark(); return reply(res, 200, { ok: true }); }
    if (req.method === 'POST' && url.pathname === '/api/update') { const b = await body(req); if (b.check === true) { const found = await updates.look(); broadcast(); return reply(res, 200, found); } updates.ask(b); return reply(res, 200, { ok: true }); }
    if (req.method === 'POST' && url.pathname === '/api/fault') { const b = await body(req); heart.error('page', { name: b.name, message: b.message, stack: b.stack }); return reply(res, 200, { ok: true }); }
    reply(res, 404, { error: 'Not found' });
  } catch (e) { if (!e.status && !(e instanceof SyntaxError)) heart.error('request', e); if (!res.headersSent) reply(res, e.status || (e instanceof SyntaxError ? 400 : 500), { error: e.message }); else res.end(); }
});

await begin();
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Set another PORT in .env.` : e.message); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => console.log(`Island ready at http://localhost:${PORT}\nAI minds: ${ai.ready ? ai.model : `off (${ai.error}). The islands stay paused until then.`}`));
loop();
heart.start();
updates.start();
wake();
process.on('exit', () => ollama.stop());
setInterval(save, 30000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { clearTimeout(timer); speed = 0; ollama.cancel(); await save(); await heart.stop(); process.exit(0); });
