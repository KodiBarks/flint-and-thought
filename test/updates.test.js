import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { Updates, newer } from '../src/updates.js';

test('versions are compared as numbers', () => {
  assert.ok(newer('v1.0.1', '1.0.0') && newer('1.10.0', '1.9.9') && newer('v2.0.0', '1.9.9'));
  for (const [a, b] of [['v1.0.0', '1.0.0'], ['1.0.0', '1.0.1'], ['1.9.0', '1.10.0'], ['v2.0.0-beta', '1.0.0'], ['', '1.0.0'], [undefined, '1.0.0']]) assert.ok(!newer(a, b), `${a} ${b}`);
});

test('a newer release is found, and trouble reaching GitHub changes nothing', async () => {
  let code = 302, to = 'https://evil.example/a/b/releases/tag/v1.2.0', asked = 0;
  const s = http.createServer((req, res) => { asked++; assert.equal(req.url, '/a/b/releases/latest'); res.writeHead(code, to ? { location: to } : {}).end(); });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const make = o => new Updates({ repo: 'a/b', version: '1.0.0', env: {}, site: `http://127.0.0.1:${s.address().port}`, ...o }), u = make();
  await u.check(); assert.deepEqual(u.found, { version: '1.2.0', url: 'https://github.com/a/b/releases/tag/v1.2.0' });
  code = 429; to = ''; assert.equal(await u.check(), false); assert.equal(u.found.version, '1.2.0');
  code = 302; to = 'https://github.com/a/b/releases'; assert.equal(await u.check(), false); assert.equal(u.found.version, '1.2.0');
  to = 'https://github.com/a/b/releases/tag/v1.0.0'; assert.equal(await u.check(), true); assert.equal(u.found, null);
  const before = asked; await make({ env: { UPDATE_CHECK: '0' } }).check(); await make({ repo: '' }).check(); assert.equal(asked, before);
  s.closeAllConnections(); s.close();
});

test('looking for updates by hand works through the window, and leaves the player\'s choice as it was', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'flint-look-')), note = path.join(dir, 'once'), sent = [];
  let ready = null, auto = false;
  const tell = () => process.emit('window', { updates: { auto, ready, checked: true } });
  // Behaves as the window does: it answers at once, and again when it has looked.
  const port = { postMessage: m => { sent.push(m); if (typeof m.auto !== 'boolean') return; auto = m.auto; tell(); if (auto) setTimeout(() => { ready = port.found; tell(); }, 20); }, found: null };
  const u = new Updates({ repo: 'a/b', version: '1.0.0', env: {} }); let answers = true; u.check = async () => answers;
  u.attach(port, () => {}, note); assert.deepEqual(await u.look(), { off: true }); tell();
  try {
    assert.deepEqual(await u.look(), { reached: true, version: '1.0.0', update: null }); assert.deepEqual(sent, [{ auto: true }, { auto: false }]); assert.equal(u.auto, false); assert.ok(!existsSync(note));
    answers = false; assert.equal((await u.look()).reached, false); answers = true;
    // Something is there: it stays ready for the restart, while the menu still shows that updates are off.
    port.found = '1.0.1'; const [a, b] = await Promise.all([u.look(), u.look()]); assert.deepEqual(a, { reached: true, version: '1.0.0', update: { version: '1.0.1', restart: true } }); assert.equal(a, b);
    assert.equal(auto, true); assert.equal(u.auto, false); assert.ok(existsSync(note));
    // The new version starts, and puts the choice back.
    process.removeAllListeners('window'); ready = null; const next = new Updates({ repo: 'a/b', version: '1.0.1', env: {} }); next.check = async () => true; next.attach(port, () => {}, note); tell();
    assert.equal(auto, false); assert.equal(next.auto, false); assert.ok(!existsSync(note));
  } finally { process.removeAllListeners('window'); rmSync(dir, { recursive: true, force: true }); }
});
