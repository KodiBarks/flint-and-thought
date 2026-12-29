import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { generateKeyPairSync, createPublicKey } from 'node:crypto';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Updater, pack, unpack } from '../desktop/shell/updater.js';
import { gather, notes } from '../desktop/update.js';
import { News } from '../src/news.js';
import { Updates } from '../src/updates.js';

const ROOT = path.dirname(import.meta.dirname), mine = generateKeyPairSync('ed25519'), theirs = generateKeyPairSync('ed25519');
const pem = mine.publicKey.export({ type: 'spki', format: 'pem' });
const game = (version, more = {}) => ({ version, shell: 1, files: { 'server.js': `// ${version}`, 'package.json': JSON.stringify({ version }), 'src/sim.js': 'x', ...more.files }, ...(more.shell ? { shell: more.shell } : {}) });
const make = (v, more) => pack(game(v, more), mine.privateKey);
const temp = t => { const d = mkdtempSync(path.join(os.tmpdir(), 'flint-test-')); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };
async function host(t) { const h = { data: null, asked: 0 }, s = http.createServer((q, r) => { h.asked++; h.data ? r.end(h.data) : r.writeHead(404).end(); }); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); }); h.url = `http://127.0.0.1:${s.address().port}/`; return h; }

test('only an untouched update signed with the right key is opened', () => {
  const good = make('1.2.0'); assert.equal(unpack(good, mine.publicKey).version, '1.2.0');
  for (const i of [0, 10, 80, good.length - 1]) { const bad = Buffer.from(good); bad[i] ^= 1; assert.throws(() => unpack(bad, mine.publicKey), /not an update|signature/); }
  assert.throws(() => unpack(pack(game('1.2.0'), theirs.privateKey), mine.publicKey), /signature/);
  assert.throws(() => unpack(Buffer.alloc(0), mine.publicKey)); assert.throws(() => unpack(good.subarray(0, 72), mine.publicKey));
  // Even a signed one can't write outside its own folder, or leave out what it needs.
  for (const f of ['../evil.js', 'src/../../evil.js', '/etc/x', 'src/.env', '.env', 'src\\x.js', 'data/island.json']) assert.throws(() => unpack(make('1.2.0', { files: { [f]: 'x' } }), mine.publicKey), /should not/, f);
  assert.throws(() => unpack(pack({ version: '1.2.0', shell: 1, files: { 'server.js': 'x', 'package.json': '{"version":"1.3.0"}' } }, mine.privateKey), mine.publicKey), /match/);
});

test('an update is fetched, tried with the save set aside, then trusted', async t => {
  const dir = temp(t), h = await host(t), save = path.join(dir, 'island.json'), builtIn = { dir: '/app/game', version: '1.0.0' }; writeFileSync(save, 'old save');
  const open = o => new Updater({ dir: path.join(dir, 'updates'), builtIn, save, key: pem, url: h.url, ...o });
  let u = open(); await u.check(); assert.deepEqual(u.shown(), { auto: true, ready: null, checked: true }); assert.deepEqual(u.choices(), [builtIn]);
  // Not newer, for another app, or signed by somebody else: left alone.
  for (const d of [make('1.0.0'), make('0.9.0'), make('1.1.0', { shell: 2 }), pack(game('1.1.0'), theirs.privateKey), Buffer.from('<html>')]) { h.data = d; await u.check(); assert.equal(u.ready, null); assert.ok(!existsSync(u.at('new.bin'))); }
  h.data = make('1.1.0'); await u.check(); assert.equal(u.ready, '1.1.0');
  u = open(); let [g, last] = u.choices(); assert.equal(g.version, '1.1.0'); assert.ok(g.trial); assert.equal(last, builtIn);
  assert.equal(readFileSync(path.join(u.prepare(g), 'server.js'), 'utf8'), '// 1.1.0'); u.passed('1.1.0');
  [g] = open().choices(); assert.equal(g.version, '1.1.0'); assert.ok(!g.trial, 'trusted now');
  // The next one breaks the save and falls over: back to the one that worked, with the save as it was, and it is never fetched again.
  u = open(); u.running = '1.1.0'; h.data = make('1.2.0'); await u.check(); assert.equal(u.ready, '1.2.0'); [g] = u.choices(); u.prepare(g); writeFileSync(save, 'ruined'); u.failed('1.2.0');
  assert.equal(readFileSync(save, 'utf8'), 'old save'); assert.equal(open().choices()[0].version, '1.1.0'); await u.check(); assert.equal(u.ready, null);
  // The whole app going down twice during a trial counts as falling over. Being closed by the player doesn't.
  h.data = make('1.3.0'); await u.check();
  for (let i = 0; i < 4; i++) { u = open(); [g] = u.choices(); assert.equal(g.version, '1.3.0'); u.prepare(g); u.rest(); }
  for (let i = 0; i < 2; i++) { u = open(); [g] = u.choices(); assert.equal(g.version, '1.3.0'); u.prepare(g); }
  assert.equal(open().choices()[0].version, '1.1.0');
  // A kept update that was meddled with is thrown away, and a newer app needs none of them.
  const file = path.join(dir, 'updates', 'good.bin'), kept = readFileSync(file); assert.equal(open({ builtIn: { dir: '/app/game', version: '2.0.0' } }).choices().length, 1); assert.ok(!existsSync(file));
  kept[100] ^= 1; writeFileSync(file, kept); assert.deepEqual(open().choices(), [builtIn]); assert.ok(!existsSync(file));
});

test('updating by itself can be turned off', async t => {
  const dir = temp(t), h = await host(t), open = o => new Updater({ dir, builtIn: { dir: '/app', version: '1.0.0' }, save: path.join(dir, 'none.json'), key: pem, url: h.url, ...o });
  h.data = make('1.1.0'); let u = open(); await u.check(); assert.equal(u.ready, '1.1.0'); u.choose(false); assert.equal(u.choices().length, 1, 'one still waiting is dropped');
  u = open(); const n = h.asked; await u.check(); assert.equal(h.asked, n); assert.deepEqual(u.shown(), { auto: false, ready: null, checked: true });
  u.choose(true); await u.check(); assert.equal(u.ready, '1.1.0');
  const off = open({ on: false }); await off.check(); assert.equal(off.shown().auto, null);
});

test('the page offers a restart, or the full download when there is no small update', async () => {
  const sent = [], u = new Updates({ repo: 'a/b', version: '1.0.0', env: {} }); let looked = 0; u.check = async () => { looked++; u.found = { version: '2.0.0', url: 'x' }; };
  u.attach({ postMessage: m => sent.push(m) }); u.start(); assert.equal(looked, 0, 'waits for the window'); assert.equal(u.shown, null);
  process.emit('window', { updates: { auto: true, ready: null, checked: false } }); assert.equal(looked, 0); assert.equal(u.auto, true);
  process.emit('window', { updates: { auto: true, ready: '1.1.0', checked: true } }); assert.deepEqual(u.shown, { version: '1.1.0', restart: true }); assert.equal(looked, 0);
  process.emit('window', { updates: { auto: true, ready: null, checked: true } }); assert.equal(looked, 1); assert.equal(u.shown.url, 'x');
  u.ask({ restart: 'yes', auto: 1 }); assert.deepEqual(sent, []); u.ask({ restart: true }); u.ask({ auto: false }); assert.deepEqual(sent, [{ restart: true }, { auto: false }]);
  process.removeAllListeners('window');
});

test('what changed is shown once after an update, and never to a new player', t => {
  const dir = temp(t), list = path.join(dir, 'news.json'), file = path.join(dir, 'seen.json'); writeFileSync(list, JSON.stringify([{ version: '1.3.0', items: ['c'] }, { version: '1.2.0', items: ['b'] }, { version: '1.1.0', items: ['a'] }]));
  const open = (version, played = true) => new News({ list, version, file, played });
  let n = open('1.2.0'); assert.ok(n.shown().fresh); assert.deepEqual(n.shown().list.map(x => x.version), ['1.2.0', '1.1.0'], 'nothing from versions still to come'); n.mark(); assert.ok(!open('1.2.0').shown().fresh);
  assert.ok(open('1.3.0').shown().fresh); rmSync(file); assert.ok(!open('1.3.0', false).shown().fresh); assert.ok(!open('1.3.0').shown().fresh);
  assert.deepEqual(new News({ list: path.join(dir, 'gone'), version: '1.0.0', file, played: true }).shown().list, []);
});

test('the game packs whole, and its notes are in order', () => {
  const g = gather(ROOT), u = unpack(pack(g, mine.privateKey), mine.publicKey);
  for (const d of ['src', 'public']) for (const f of readdirSync(path.join(ROOT, d)).filter(f => !f.startsWith('.'))) assert.equal(u.files[`${d}/${f}`], readFileSync(path.join(ROOT, d, f), 'utf8'));
  assert.throws(() => notes(ROOT, '0.0.1'), /no notes/); assert.ok(!Object.keys(g.files).some(f => /env|data|pem/.test(f)));
  assert.equal(createPublicKey(readFileSync(path.join(ROOT, 'desktop/shell/update-key.pem'))).asymmetricKeyType, 'ed25519');
});
