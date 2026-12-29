import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Heartbeat, describe, modelLabel, redact, service } from '../src/heartbeat.js';
import { AISettings } from '../src/ai.js';
import { Sea } from '../src/sea.js';

const file = () => path.join(mkdtempSync(path.join(os.tmpdir(), 'heart-')), 'heartbeat.json');
function heart(url, options = {}) {
  const h = new Heartbeat({ url, file: file(), version: '1.0.0', env: {}, ...options }), sea = new Sea({ seed: 1, villagers: 5 });
  h.ai(new AISettings({ NVIDIA_API_KEY: 'nvapi-secret', LOCAL_AI_MODEL: '/Users/jo/private.gguf' })); h.island(sea);
  return { h, sea };
}
async function listen(handler) {
  const s = http.createServer(handler); await new Promise(r => s.listen(0, '127.0.0.1', r)); s.unref();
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

test('whoever agreed to less is asked again, and keeps their number', async () => {
  let got = 0; const s = await listen((req, res) => { got++; req.resume(); res.writeHead(204).end(); }), old = file();
  writeFileSync(old, JSON.stringify({ on: true, id: 'abc', stories: false }));
  const { h } = heart(s.url, { file: old }); assert.equal(h.shown().on, null); await h.start(); await h.beat(); assert.equal(got, 0);
  h.choose(true); await h.beat(); assert.ok(got > 0); assert.equal(h.saved.id, 'abc'); await h.stop();
  assert.equal(heart(s.url, { file: old }).h.shown().on, true, 'not asked twice'); s.close();
});

test('the stats page knows every built-in discovery', async () => {
  const { TECH } = await import('../heartbeat/tech.js'), { RECIPES } = await import('../src/items.js');
  assert.deepEqual(TECH.map(l => [...l].sort()), TECH.map((_, e) => Object.values(RECIPES).filter(r => r.era === e).map(r => r.id).sort())); assert.equal(TECH.flat().length, Object.keys(RECIPES).length);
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

test('failed tries say what went in and why, and hold AI wording only with the stories', async () => {
  const got = [], s = await listen(async (req, res) => { let t = ''; for await (const c of req) t += c; got.push(JSON.parse(t)); res.writeHead(got.length === 1 ? 500 : 204).end(); });
  const { h, sea } = heart(s.url), [a] = sea.islands, v = a.villagers[0];
  const fail = (name, process, ingredients, more = {}) => a.runExperiment(v, { id: 1, by: v.id, byName: v.name, puzzle: 'campfire', problem: '', idea: { name, purpose: '', process, ingredients, ...more } });
  h.saved = { on: true, id: crypto.randomUUID() }; a.aiOn = true; a.custom['moon cup'] = { id: 'moon cup', custom: true, desc: '' };
  const no = { verdict: { works: false, reason: 'Berries cannot shine' } };
  fail('moon ladder', 'mix', { berries: 1, 'moon cup': 2 }, no); fail('campfire', 'weave', { stick: 2 }); fail('blind guess', 'mix', { berries: 1 }, { blind: true });
  a.dropIdea(v, { name: 'star cup', purpose: '', process: 'mix', ingredients: { berries: 1 } }, { id: 'campfire' }, 'it is no use');
  await h.beat(); await h.beat(); await h.beat(); assert.deepEqual(got[1].tries, got[0].tries); assert.equal(got[2].tries, undefined);   // refused once, sent again, then done
  const t = got[1].tries, text = JSON.stringify(got[1]); assert.equal(t.length, 3);
  assert.deepEqual([t[0].process, t[0].ingredients, t[0].for, t[0].why, t[0].dropped], ['mix', { berries: 1, 'something they made up': 2 }, 'campfire', 'judge', false]);
  assert.deepEqual([t[1].why, t[1].like], ['process', 'campfire']); assert.equal(t[2].dropped, true);
  for (const w of ['moon', 'star cup', 'shine', v.name]) assert.ok(!text.includes(w), w);
  h.choose(true, true); fail('moon ladder', 'mix', { berries: 1, 'moon cup': 2 }, no); await h.beat();
  assert.equal(got[3].tries[0].name, 'moon ladder'); assert.match(got[3].tries[0].said, /cannot shine/);
  fail('moon ladder', 'mix', { berries: 1 }, no); h.choose(true, false); await h.beat(); assert.equal(got[4].tries, undefined);
  assert.ok(!JSON.stringify(sea).includes('onFail')); s.close();
});

test('error text is kept, without what could be private', () => {
  const is = (from, to, ...more) => assert.equal(redact(from, ...more), to);
  is("Cannot read properties of undefined (reading 'food')", "Cannot read properties of undefined (reading 'food')");
  is('v.steps is not a function', 'v.steps is not a function');
  is("ENOENT: no such file or directory, open '/Users/jo smith/data/island.json'", 'ENOENT: no such file or directory, open [path]');
  is('EPERM: C:\\Users\\jo smith\\island.json, rename', 'EPERM: [path], rename'); is('at /home/jo/my game/x.js', 'at [path]');
  is('Unexpected token H, "Hello Zinnia"... is not valid JSON', 'Unexpected token H, [text]... is not valid JSON');
  is('connect ECONNREFUSED 192.168.0.7:11434', 'connect ECONNREFUSED [address]'); is('bad https://ai.acme.internal/v1?k=1 and jo@acme.com', 'bad [address] and [email]');
  is('key nvapi-abc_DEF123456 and AbCdEf0123456789AbCdEf99', 'key [key] and [key]');
  is('Zinnia Fisher lost to Otto', '[name] [name] lost to [name]', [], ['Zinnia', 'Fisher', 'Otto']); is("no 'Zinnia' here, Ottoman", "no '[name]' here, Ottoman", [], ['Zinnia', 'Otto']);
  is(undefined, ''); assert.ok(redact('word '.repeat(900)).length <= 200);
  const { h, sea } = heart('https://example.com/beat'), v = sea.islands[0].villagers[0];
  h.error('tick', new Error(`${v.name} fell, nvapi-secret`)); h.error('page', { name: 'TypeError', message: 'S is null' });
  assert.deepEqual(h.report('beat').errors.map(e => e.text), ['[name] fell, [private]', 'S is null']);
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

test('unlocked tech is reported with its day, once, and made-up things are never named', () => {
  const { h, sea } = heart('https://example.com/beat'), [a, b] = sea.islands, found = (s, id, by, day) => { s.discoveries = { ...s.discoveries, [id]: { by, day, tick: 1 } }; };
  found(a, 'campfire', 'Zinnia', 2); h.island(sea);   // as if loaded again: the campfire belongs to what came before
  h.older = []; found(a, 'sharp flake', 'Zinnia', 3); found(b, 'campfire', 'the people of Ember Isle', 5);
  a.custom['Zinnia cup'] = { id: 'Zinnia cup' }; found(a, 'Zinnia cup', 'Zinnia', 4);
  const { tech, originals } = h.report('beat').island;
  assert.deepEqual(tech.map(u => [u.island, u.tech, u.day, u.learned]), [[0, 'sharp flake', 3, false], [1, 'campfire', 5, true]]);
  assert.equal(originals, 1); assert.ok(!JSON.stringify(h.report('beat')).includes('Zinnia'));
  h.island(new Sea({ seed: 2, villagers: 5 })); found(h.sea.islands[0], 'campfire', 'Otto', 1);
  assert.deepEqual(h.report('beat').island.tech.map(u => [u.world, u.tech]), [[2, 'sharp flake'], [2, 'campfire'], [3, 'campfire']]);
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
  const s = receiver({ store, password: 'pass' }); await new Promise(r => s.listen(0, '127.0.0.1', r)); s.unref();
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
  const unlock = (tech, day, more) => ({ world: 1, island: 0, era: 0, learned: false, tech, day, ...more });
  store.add(clean({ ...h.report('beat'), run: crypto.randomUUID(), version: 'tech', island: { tech: [unlock('campfire', 2), unlock('campfire', 6, { island: 1, learned: true }), unlock('<i>x', 3)], originals: 2 } }), Date.now() - 86400000 * 100);
  const known = store.totals(Date.now(), { version: 'tech' }), last = known.recent[0].run; assert.deepEqual(known.tech.find(u => u.name === 'campfire'), { name: 'campfire', era: 0, learned: 1, times: 2, first: 2, typical: 2, last: 6 }); assert.equal(known.totals.originals, 2);
  const one = await (await fetch(`${base}/run?id=${last}`, auth)).text(); assert.match(one, /Day 6<\/b><span>Campfire/); assert.ok(!one.includes('<i>x')); assert.equal((await fetch(`${base}/run?id=nope`, auth)).status, 404); assert.equal((await fetch(`${base}/run?id=${last}`)).status, 401);
  const lost = await (await fetch(`${base}/?days=0&version=tech`, auth)).text(), gap = lost.slice(lost.indexOf('Never unlocked')); assert.match(gap, /No tries aimed at it/); assert.ok(gap.includes('Bow') && !/>Campfire</.test(gap.slice(0, gap.indexOf('Failed tries</h2>'))));
  store.db.prepare('DELETE FROM runs WHERE run = ?').run(last);
  const flop = (n, more) => ({ n, world: 1, island: 0, day: 3, process: 'mix', ingredients: { berries: 1, stick: 2 }, for: 'campfire', like: null, why: 'judge', dropped: false, ...more });
  const tried = clean({ ...h.report('beat'), run: crypto.randomUUID(), version: 'try', tries: [flop(1), flop(2, { name: '<i>cup', said: 'no' }), flop(3, { why: 'heat' }), flop(4, { why: 'made up', process: null })] });
  store.add(tried); store.add({ ...tried, seq: tried.seq + 1 });
  const flops = store.tries(Date.now(), { days: 7, version: 'try' }); assert.deepEqual([flops.total, flops.reasons, flops.list[0].times, flops.list[0].installs], [3, { judge: 2, heat: 1 }, 2, 1]);
  assert.equal(store.tries(Date.now(), { why: 'heat' }).list.length, 1); assert.equal(store.tries(Date.now(), { version: '1.0.0' }).total, 0);
  const seen = await (await fetch(`${base}/tries?why=judge`, auth)).text(); assert.ok(seen.includes('Mix berries + stick') && !seen.includes('<i>cup')); assert.equal((await fetch(`${base}/tries`)).status, 401);
  store.db.prepare('DELETE FROM runs WHERE run = ?').run(tried.run);
  // The page can be narrowed by date and version, and runs nothing a report brings with it.
  const bad = clean({ ...h.report('beat'), run: crypto.randomUUID(), version: '<img src=x>', errors: [{ during: 'tick', type: '<script>x', at: '"><u>', text: '<script>x', count: 1 }] });
  store.add(bad, Date.now() - 40 * 86400000);
  const get = async q => { const r = await fetch(`${base}/${q}`, auth); return [await r.text(), r.headers.get('content-security-policy')]; }, [text, policy] = await get('?days=90');
  assert.ok(!text.includes('<img src=x') && !text.includes('<script>x') && !text.includes('"><u>')); assert.match(policy, /default-src 'none'.*script-src 'nonce-/);
  assert.equal(store.totals(Date.now(), { days: 30 }).totals.crashed + store.totals(Date.now(), { days: 30 }).errors.length, 1); assert.equal(store.totals(Date.now(), { days: 90 }).errors.length, 2);
  assert.equal(store.totals(Date.now(), { version: '1.0.0' }).errors.length, 1); assert.deepEqual(store.totals().allVersions, ['<img src=x>', '1.0.0']);
  for (const q of ['?days=0', '?days=1', '?days=x&version=nope', 'stories?run=nope', 'stats.json?days=7']) assert.equal((await fetch(`${base}/${q}`, auth)).status, 200, q);
  s.closeAllConnections(); s.close(); store.close();
});

test('time is split into even steps with the empty ones kept', { skip: !sqlite && 'needs a newer Node' }, async () => {
  const { buckets } = await import('../heartbeat/pages.js'), now = Date.UTC(2026, 11, 28, 9), ago = d => now - d * 86400000;
  const week = buckets([[ago(0), 'a'], [ago(0), 'a'], [ago(3), 'b'], [ago(6.9), 'c']], 7, now).list;
  assert.equal(week.length, 7); assert.equal(week.reduce((n, b) => n + b.runs, 0), 4); assert.deepEqual([week.at(-1).runs, week.at(-1).players], [2, 1]);
  assert.equal(buckets([], 1, now).list.length, 24); assert.ok(buckets([[ago(400), 'a']], 0, now).list.length < 60);
});
