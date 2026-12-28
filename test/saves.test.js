import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { Sea } from '../src/sea.js';
import { Saves, open, SLOTS, KEPT } from '../src/saves.js';

const temp = t => mkdtemp(path.join(os.tmpdir(), 'flint-saves-')).then(d => { t.after(() => rm(d, { recursive: true, force: true })); return d; });

test('slots keep, list, replace and clear games', async t => {
  const s = new Saves(path.join(await temp(t), 'saves'), '1.0.0'), a = new Sea({ seed: 5 }); for (let i = 0; i < 300; i++) a.tick();
  assert.ok((await s.list()).every(x => x.save === null)); await assert.rejects(s.read(1), /empty/);
  await s.write(2, a, '  My   island '); await s.write(3, a);
  const l = await s.list(); assert.equal(l.length, SLOTS + 1); assert.deepEqual([l[1].save.name, l[2].save.name, l[1].save.info.day], ['My island', 'Ember Isle, day 3', 3]); assert.equal(l[0].save, null);
  const b = open(await s.read(2)); assert.deepEqual(JSON.parse(JSON.stringify(b)).islands.map(i => i.villagers.map(v => v.name)), a.islands.map(i => i.villagers.map(v => v.name))); b.tick();
  await s.write(2, new Sea({ seed: 6 }), 'Other'); assert.equal((await s.list())[1].save.name, 'Other', 'a replaced slot is read afresh');
  await s.remove(2); assert.equal((await s.list())[1].save, null);
  for (const bad of [0, SLOTS + 1, 1.5, '1', '../island', null]) assert.throws(() => s.file(bad), /no such slot/);
  await writeFile(s.file(4), '{'); assert.ok((await s.list())[3].save.damaged);
});
test('only real saves open, and ones from before slots still do', () => {
  const a = new Sea({ seed: 7 }); assert.equal(open(JSON.stringify(a)).islands[0].seed, a.islands[0].seed);
  for (const bad of ['', 'hello', 'null', '[]', '{}', '{"game":"flint-and-thought"}', '{"version":2,"islands":[]}']) assert.throws(() => open(bad), /not a Flint and Thought save/);
  assert.throws(() => open('{"version":2,"islands":[{},{}]}'), /damaged/);
});
test('the server saves, loads, exports and imports, keeps the game it replaces and waits for the menu', { timeout: 60000 }, async t => {
  const dir = await temp(t), port = await new Promise(r => { const n = net.createServer().listen(0, '127.0.0.1', () => { const p = n.address().port; n.close(() => r(p)); }); }), url = `http://127.0.0.1:${port}`;
  let calls = 0; const mind = http.createServer((q, r) => { q.resume(); if (q.method === 'POST') calls++; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ choices: [{ message: { content: '{}' } }] })); }); await new Promise(r => mind.listen(0, '127.0.0.1', r)); t.after(() => { mind.closeAllConnections(); mind.close(); });
  await writeFile(path.join(dir, 'ai-settings.json'), JSON.stringify({ values: { localOn: true, localUrl: `http://127.0.0.1:${mind.address().port}/v1`, localModel: 'stand-in', cloudOn: false } }));
  // Run from a copy of the game's own files, so a real .env and its keys are never read and no real AI is called.
  const home = path.join(dir, 'game'), root = path.dirname(import.meta.dirname); for (const f of ['server.js', 'package.json', 'src', 'public']) await cp(path.join(root, f), path.join(home, f), { recursive: true });
  const p = spawn(process.execPath, ['server.js'], { cwd: home, env: { PATH: process.env.PATH, PORT: port, SAVE_FILE: path.join(dir, 'island.json'), DO_NOT_TRACK: '1', UPDATE_CHECK: '0' } }); t.after(() => p.kill('SIGKILL'));
  for (let i = 0; ; i++) { try { await fetch(url); break; } catch { assert.ok(i < 200); await new Promise(r => setTimeout(r, 100)); } }
  const using = await (await fetch(`${url}/api/ai`)).json(); assert.ok(using.values?.cloudOn !== true && using.cloudOn !== true && !JSON.stringify(using).includes('"hasKey":true'), 'only the stand-in AI is used');
  const post = async (to, b) => { const r = await fetch(url + to, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof b === 'string' ? b : JSON.stringify(b) }); return [r.status, await r.json()]; }, seed = async () => (await (await fetch(`${url}/api/world`)).json()).seed;
  await post('/api/control', { newIsland: true, seed: 11 }); assert.equal((await post('/api/saves', { do: 'save', slot: 1, name: 'First' }))[1].slots[0].save.name, 'First');
  await post('/api/control', { newIsland: true, seed: 12 }); assert.equal(await seed(), 12);
  const file = await fetch(`${url}/api/export`), text = await file.text(); assert.match(file.headers.get('content-disposition'), /^attachment; filename="flint-and-thought-ember-isle-day-1\.json"$/);
  assert.equal((await post('/api/saves', { do: 'load', slot: 1 }))[0], 200); assert.equal(await seed(), 11);
  assert.equal(open(await readFile(path.join(dir, 'saves', `${KEPT}.json`), 'utf8')).islands[0].seed, 12, 'the replaced game is kept'); assert.equal(open(await readFile(path.join(dir, 'island.json'), 'utf8')).islands[0].seed, 11);
  assert.equal((await post('/api/saves', { do: 'load', slot: KEPT }))[0], 200); assert.equal(await seed(), 12, 'and can be gone back to');
  assert.equal((await post('/api/import', '{"no":1}'))[0], 400); assert.equal(await seed(), 12, 'a bad file changes nothing');
  await post('/api/saves', { do: 'load', slot: 1 }); assert.equal((await post('/api/import', text))[0], 200); assert.equal(await seed(), 12);
  assert.equal((await post('/api/saves', { do: 'load', slot: 5 }))[0], 404); assert.equal((await post('/api/saves', { do: 'save', slot: KEPT }))[0], 400); assert.equal((await post('/api/saves', { do: 'save', slot: '../x' }))[0], 400);
  const quiet = async () => { for (let i = 0, last = -1, same = 0; i < 150; i++) { await new Promise(r => setTimeout(r, 100)); same = calls === last ? same + 1 : 0; last = calls; if (same === 15) return true; } }, stream = new AbortController(); t.after(() => stream.abort());
  await fetch(`${url}/api/stream?island=0&me=abc&menu=1`, { signal: stream.signal }); assert.ok(await quiet(), 'nobody thinks while the menu is open'); const before = calls;
  await post('/api/control', { menu: false, me: 'abc' }); for (let i = 0; i < 100 && calls === before; i++) await new Promise(r => setTimeout(r, 100)); assert.ok(calls > before, 'and time goes on once it is closed');
  assert.ok(!/apiKey|cloudKey|nvapi|"key"/i.test(text), 'no AI settings in an exported file');
});
