import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Heartbeat, describe, modelLabel, service } from '../src/heartbeat.js';
import { AISettings } from '../src/ai.js';
import { Sea } from '../src/sea.js';

const file = () => path.join(mkdtempSync(path.join(os.tmpdir(), 'heart-')), 'heartbeat.json');
function heart(url, options = {}) {
  const h = new Heartbeat({ url, file: file(), version: '1.0.0', env: {}, ...options }), sea = new Sea({ seed: 1, villagers: 5 });
  h.ai(new AISettings({ NVIDIA_API_KEY: 'nvapi-secret', LOCAL_AI_MODEL: '/Users/jo/private.gguf' })); h.island(sea);
  return { h, sea };
}
async function listen(handler) {
  const s = http.createServer(handler); await new Promise(r => s.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${s.address().port}/beat`, close: () => { s.closeAllConnections(); s.close(); } };
}

test('nothing is sent before a yes, after a no, or without a usable address', async () => {
  let got = 0;
  const s = await listen((req, res) => { got++; req.resume(); res.writeHead(204).end(); });
  const { h } = heart(s.url);
  await h.start(); await h.beat(); h.crash(new Error('x')); await h.stop();
  assert.equal(got, 0); assert.ok(!existsSync(h.file));
  h.choose(true); const id = h.saved.id; await h.beat(); assert.ok(got > 0);
  h.choose(false); await new Promise(r => setTimeout(r, 100)); const before = got; await h.beat(); assert.equal(got, before);
  assert.deepEqual(JSON.parse(readFileSync(h.file)), { on: false });
  h.choose(true); assert.notEqual(h.saved.id, id); await h.stop(); s.close();
  assert.equal(heart('http://example.com/beat').h.url, ''); assert.equal(heart('').h.shown().available, false);
  assert.equal(heart('https://example.com/beat', { env: { DO_NOT_TRACK: '1' } }).h.url, '');
});

test('a report holds nothing private', () => {
  const { h, sea } = heart('https://example.com/beat'), v = sea.islands[0].villagers[0];
  h.error('tick', new Error(`${v.name} broke /Users/jo/thing with nvapi-secret`));
  sea.islands[0].die(v, 'hunger');
  const r = h.report('beat'), text = JSON.stringify(r);
  for (const s of ['nvapi', '/Users', 'gguf', os.hostname(), os.userInfo().username, `"${v.name}`]) assert.ok(!text.includes(s), s);
  assert.equal(r.ai.local, 'custom'); assert.equal(r.errors[0].type, 'Error'); assert.match(describe(new TypeError('x')).at, /heartbeat\.test\.js|unknown/);
  assert.equal(modelLabel('nvidia/nemotron-3.5'), 'nvidia/nemotron-3.5'); assert.equal(modelLabel('qwen3.5:4b'), 'qwen3.5:4b');
  assert.equal(modelLabel('ft:gpt:acme::1'), 'custom'); assert.equal(modelLabel('C:\\models\\a'), 'custom'); assert.equal(service('https://ai.acme.internal/v1'), 'other');
});

test('errors say where in the game they came from', () => {
  const at = l => describe(Object.assign(new Error('x'), { stack: `Error: x\n    at a (node:fs:1:2)\n    at ${l}` })).at;
  assert.equal(at('Sim.die (file:///Users/jo/game/src/sim.js:1131:5)'), 'src/sim.js:1131');
  assert.equal(at('f (C:\\Users\\jo\\src\\sim.js:12:5)'), 'src/sim.js:12');
  assert.equal(at('http://localhost:4600/app.js:55:3'), 'app.js:55');
  assert.equal(at('main (file:///Users/jo/game/server.js:9:1)'), 'server.js:9');
});

test('only this run is counted, across a fresh start', () => {
  const { h, sea } = heart('https://example.com/beat'), [a] = sea.islands;
  a.die(a.villagers[0], 'hunger'); h.island(sea);   // as if loaded again: what came before is kept once
  assert.equal(h.lived().deaths, 1);
  a.die(a.villagers[0], 'cold'); h.island(new Sea({ seed: 2, villagers: 5 }));
  const l = h.lived(); assert.equal(l.deaths, 2); assert.deepEqual(l.causes, { hunger: 1, cold: 1 }); assert.equal(l.chronicle.death, 2);
});

test('stories are sent only after their own yes, and only from then on', async () => {
  const got = [], s = await listen(async (req, res) => { let t = ''; for await (const c of req) t += c; got.push(JSON.parse(t)); res.writeHead(got.length === 3 ? 500 : 204).end(); });
  const { h, sea } = heart(s.url), [a] = sea.islands, note = t => a.note('talk', t);
  h.saved = { on: true, id: crypto.randomUUID() };
  note('before'); await h.beat(); assert.equal(got[0].stories, undefined); assert.ok(!JSON.stringify(got[0]).includes('before'));
  const { id } = h.saved; h.choose(true, true); assert.equal(h.saved.id, id);
  note('first'); await h.beat(); assert.deepEqual(got[1].stories.map(x => x.text), ['first']);
  note('second'); await h.beat(); h.island(new Sea({ seed: 2, villagers: 5 })); await h.beat();   // refused once, so it goes again
  assert.deepEqual(got[3].stories.map(x => x.text), ['second']);
  h.sea.islands[0].note('talk', 'third'); h.choose(true, false); await h.beat(); assert.equal(got[4].stories, undefined); s.close();
});

test('a crash is written down and sent by the next run', async () => {
  const got = [], s = await listen(async (req, res) => { let t = ''; for await (const c of req) t += c; got.push(JSON.parse(t)); res.writeHead(204).end(); });
  const { h } = heart(s.url); h.choose(true); await h.beat(); h.crash(new RangeError('boom')); clearInterval(h.timer);
  const next = new Heartbeat({ url: s.url, file: h.file, version: '1.0.0', env: {} }); next.ai(h.settings); next.island(h.sea);
  await next.start(); await next.stop(); s.close();
  const crash = got.find(b => b.event === 'crash'); assert.equal(crash.run, h.run); assert.equal(crash.errors[0].type, 'RangeError');
  assert.ok(!JSON.parse(readFileSync(h.file)).crash); assert.ok(got.some(b => b.event === 'stop' && b.run === next.run));
});

const sqlite = await import('node:sqlite').then(() => true, () => false);
test('the receiver counts installs, runs, callbacks and endings', { skip: !sqlite && 'needs a newer Node' }, async () => {
  const { receiver, Store, clean } = await import('../heartbeat/receiver.js'), store = new Store(':memory:');
  const s = receiver({ store, password: 'pass' }); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${s.address().port}`, { h, sea } = heart(`${base}/beat`);
  h.saved = { on: true, id: crypto.randomUUID() };
  await h.start(); sea.islands[0].die(sea.islands[0].villagers[0], 'hunger'); h.error('tick', new Error('x')); await h.beat(); await h.stop();
  assert.equal((await fetch(base)).status, 401);
  const auth = { headers: { authorization: `Basic ${btoa('me:pass')}` } }, all = await (await fetch(`${base}/stats.json`, auth)).json();
  assert.equal(all.totals.installs, 1); assert.equal(all.totals.runs, 1); assert.equal(all.totals.callbacks, 3); assert.equal(all.totals.finished, 1);
  assert.equal(all.causes.hunger, 1); assert.equal(all.errors[0].count, 1);
  assert.match(await (await fetch(base, auth)).text(), /Causes of death/);
  assert.equal((await fetch(`${base}/beat`, { method: 'POST', body: '{"v":1}' })).status, 400);
  // An older report arriving late changes nothing, and one that never closed counts as gone silent.
  const late = clean({ ...h.report('beat'), seq: 1 }); store.add(late); assert.equal(store.totals().totals.finished, 1);
  store.add({ ...late, run: crypto.randomUUID() }, Date.now() - 3600000); assert.equal(store.totals().totals.vanished, 1);
  assert.equal(clean({ ...h.report('beat'), extra: 'x' }).extra, undefined);
  const told = clean({ ...h.report('beat'), seq: 9, stories: [{ world: 1, island: 0, id: 5, day: 2, type: 'birth', text: '<b>Zoë</b> is born' }] });
  store.add(told); store.add({ ...told, seq: 10 }); assert.equal(store.stories()[0].entries.length, 1);
  const tales = await (await fetch(`${base}/stories`, auth)).text(); assert.ok(tales.includes('Zoë') && !tales.includes('<b>Zoë')); assert.equal((await fetch(`${base}/stories`)).status, 401);
  s.closeAllConnections(); s.close(); store.close();
});
