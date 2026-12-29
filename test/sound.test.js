import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
function page(cookie = '') {
  const module = { exports: {} }, document = { cookie, hidden: false };
  vm.runInNewContext(read('public/sound.js'), { module, document, performance, setTimeout, Math, Number, WeakMap }); return { sound: module.exports, document };
}

test('people sound like the work they are doing', () => {
  const { sound } = page();
  for (const [doing, name] of [['Gathering log', 'chop'], ['Gathering clay', 'dig'], ['Gathering stone', 'pick'], ['Gathering iron ore', 'pick'], ['Gathering fish', 'splash'], ['Fishing with raw fish as bait', 'splash'], ['Gathering berries', 'rustle'], ['Building hut', 'hammer'], ['Making stone axe', 'tap'], ['Cooking meat', 'sizzle'], ['Entertaining the village', 'song'], ['Sleeping', null], ['Hunting with raw fish as bait', null], ['Chatting with Una', null]]) assert.equal(sound.work(doing), name, doing);
  for (const name of [...Object.values(sound.NEWS), 'voice', 'snore', 'deer', 'dog', 'cat', 'sheep', 'goat', 'boar', 'fowl', 'horse']) assert.equal(typeof sound.EFFECTS[name], 'function', name);
});

test('each animal has a call of its own, at the pitch and length of the real thing', () => {
  const { sound } = page(), R = 44100;
  // Counts how often the wave repeats, by finding the shift that matches it best.
  const pitch = (d, at, lo, hi) => { const n = 2400, i = Math.floor(at * d.length), r = []; for (let l = Math.floor(R / hi); l < R / lo; l++) { let s = 0, a = 0, b = 0; for (let j = i; j + l < i + n; j++) { s += d[j] * d[j + l]; a += d[j] ** 2; b += d[j + l] ** 2; } r.push([l, s / Math.sqrt(a * b + 1e-12)]); } const m = Math.max(...r.map(x => x[1])); return R / r.find(x => x[1] > m * 0.93)[0]; };
  for (const [kind, least, most] of [['dog', 0.14, 1.4], ['cat', 0.6, 1], ['sheep', 0.75, 1.2], ['goat', 0.55, 1], ['boar', 0.3, 1.8], ['fowl', 0.2, 1.7], ['horse', 0.65, 2.1], ['deer', 0.3, 0.6]]) for (let i = 0; i < 4; i++) {
    const d = sound.call(kind, R, i), peak = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0); assert.ok(d.every(Number.isFinite), kind); assert.ok(peak > 0.1 && peak < 0.9, `${kind} ${peak}`); assert.ok(d.length / R > least && d.length / R < most, `${kind} lasts ${d.length / R}`);
  }
  const sheep = pitch(sound.call('sheep', R, 1), 0.4, 90, 400), goat = pitch(sound.call('goat', R, 1), 0.4, 150, 700), cat = pitch(sound.call('cat', R, 1), 0.4, 250, 1100); assert.ok(sheep > 130 && sheep < 240 && goat > sheep * 1.4 && cat > goat * 1.3, `${sheep} ${goat} ${cat}`);
});

test('the volume and the switch are remembered, and nothing breaks without sound', () => {
  const { sound, document } = page(); assert.equal(sound.volume, 50); assert.equal(sound.on, true);
  sound.set(80); assert.match(document.cookie, /^sound=80-1;/); sound.toggle(); assert.match(document.cookie, /^sound=80-0;/);
  const again = page('other=1; sound=80-0').sound; assert.equal(again.volume, 80); assert.equal(again.on, false); assert.equal(again.toggle(), true);
  again.set(0); assert.equal(again.on, false); again.toggle(); assert.equal(again.volume, 50);
  again.start(); again.news([{ type: 'discovery', text: 'x' }]); again.hear({}); again.answer('voice', { who: { id: 1, age: 30, sex: 'f' } }); assert.equal(again.running, false);
});

test('the page loads its sounds from the game itself', () => {
  assert.match(read('public/index.html'), /src="\/sound\.js"/); assert.match(read('server.js'), /'\/sound\.js': 'sound\.js'/);
});
