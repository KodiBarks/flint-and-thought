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
