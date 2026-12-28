import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { mkdtempSync, mkdirSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { Ollama } from '../src/ollama.js';
import { suggest, MODELS } from '../src/hardware.js';

// A stand-in for ollama.com and for Ollama itself. Nothing real is downloaded, installed or started.
async function rig(over, use) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'ollama-test-')), apps = path.join(dir, 'apps'), seen = [], have = []; mkdirSync(apps);
  const w = { up: false, signed: true, pull: null, zip: Buffer.alloc(50000, 1), cut: false };
  const srv = http.createServer(async (req, res) => {
    if (req.url === '/zip') { res.writeHead(200, { 'content-length': w.zip.length }); return res.end(w.zip); }
    if (!w.up) return req.socket.destroy();
    if (req.url === '/api/tags') return res.end(JSON.stringify({ models: have.map(name => ({ name })) }));
    let b = ''; for await (const c of req) b += c; const { model } = JSON.parse(b);
    if (w.pull) return w.pull(res, model);
    for (const l of [{ status: 'pulling manifest' }, { status: 'x', digest: 'a', total: 100, completed: 40 }, { status: 'x', digest: 'b', total: 50 }, { status: 'x', digest: 'a', total: 100, completed: 100 }]) res.write(JSON.stringify(l) + '\n');
    have.push(model); res.end('{"status":"succ' + 'ess"}\n');
  }).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const root = `http://127.0.0.1:${srv.address().port}`, exe = path.join(apps, 'Ollama.app/Contents/Resources/ollama');
  const put = to => { mkdirSync(path.join(to, 'Contents/Resources'), { recursive: true }); writeFileSync(path.join(to, 'Contents/Resources/ollama'), ''); };
  const io = { platform: 'darwin', release: '25.1.0', home: dir, local: dir, apps, root, pause: 5, exists: p => p.startsWith(dir) && existsSync(p),
    fetch: (u, o) => fetch(u.startsWith('https://ollama.com/') ? (seen.push(u), `${root}/zip`) : u, o),
    exec: async (cmd, args) => { seen.push(path.basename(cmd)); if (/codesign/.test(cmd) && !w.signed) throw new Error('bad'); if (/powershell/.test(cmd)) return w.signed ? 'Valid|CN=Ollama Inc., O=Ollama Inc., C=US' : 'Valid|CN=x, O=Somebody Else'; if (/ditto/.test(cmd)) put(args[0] === '-x' ? path.join(args[3], 'Ollama.app') : args[1]); if (/OllamaSetup/.test(cmd)) { mkdirSync(path.join(dir, 'Programs/Ollama'), { recursive: true }); writeFileSync(path.join(dir, 'Programs/Ollama/ollama.exe'), ''); } return ''; },
    spawn: () => { seen.push('serve'); w.up = true; return { on() {}, kill() { seen.push('kill'); } }; }, ...over };
  const o = new Ollama(io);
  try { await use({ o, w, seen, have, exe, put, apps, dir }); } finally { srv.close(); srv.closeAllConnections(); rmSync(dir, { recursive: true, force: true }); }
}

test('with nothing there, Ollama is installed, started and given its model', () => rig({}, async ({ o, seen, have, exe }) => {
  let used; assert.equal((await o.status()).installed, false);
  await o.setUp('qwen3.5:4b', m => { used = m; });
  assert.equal(o.job.error, ''); assert.ok(o.job.ready && existsSync(exe)); assert.equal(used, 'qwen3.5:4b'); assert.deepEqual(have, ['qwen3.5:4b']);
  assert.deepEqual([o.job.done, o.job.total], [100, 150]); assert.deepEqual(seen, ['https://ollama.com/download/Ollama-darwin.zip', 'ditto', 'codesign', 'ditto', 'serve']);
  o.stop(); assert.equal(seen.at(-1), 'kill');
}));
test('Windows runs the signed installer', () => rig({ platform: 'win32' }, async ({ o, seen }) => {
  await o.setUp('qwen3.5:2b'); assert.equal(o.job.error, ''); assert.deepEqual(seen, ['https://ollama.com/download/OllamaSetup.exe', 'powershell.exe', 'OllamaSetup.exe', 'serve']);
}));
test('a download without Ollama\'s signature is never installed', async () => {
  await rig({}, async ({ o, w, exe }) => { w.signed = false; await o.setUp('m', () => assert.fail()); assert.match(o.job.error, /signature/); assert.ok(!existsSync(exe) && !o.job.ready); });
  await rig({ platform: 'win32' }, async ({ o, w, seen }) => { w.signed = false; await o.setUp('m'); assert.match(o.job.error, /signature/); assert.ok(!seen.includes('OllamaSetup.exe')); });
});
test('only what is missing gets done', async () => {
  await rig({}, async ({ o, w, seen, have }) => { w.up = true; have.push('a:latest'); await o.setUp('a'); assert.ok(o.job.ready); assert.deepEqual(seen, []); o.stop(); assert.deepEqual(seen, [], 'an Ollama the game did not start is left running'); });
  await rig({}, async ({ o, seen, put, apps }) => { put(path.join(apps, 'Ollama.app')); await o.setUp('a'); assert.ok(o.job.ready); assert.deepEqual(seen, ['serve']); });
});
test('failures are explained and stopping works', async () => {
  await rig({}, async ({ o, w }) => { w.up = true; w.pull = res => res.end('{"error":"pull model manifest: file does not exist"}\n'); await o.setUp('nope'); assert.match(o.job.error, /no model called nope/); });
  await rig({}, async ({ o, w }) => { w.up = true; w.pull = res => res.end('{"status":"pulling"}\n'); await o.setUp('m'); assert.match(o.job.error, /did not download fully/); });
  await rig({}, async ({ o, w }) => { w.up = true; w.pull = res => res.write('{"status":"pulling"}\n'); const p = o.setUp('m', () => assert.fail()); setTimeout(() => o.cancel(), 60); await p; assert.match(o.job.error, /^Stopped/); });
  await rig({ platform: 'linux' }, async ({ o }) => { await o.setUp('m'); assert.match(o.job.error, /ollama\.com\/download/); });
  await rig({ release: '22.0.0' }, async ({ o }) => { assert.equal((await o.status()).canInstall, false); });
});
test('suggested models fit the computer', () => {
  const pc = (ram, gpu, cores = 8) => ({ platform: 'win32', arch: 'x64', cpu: 'x', cores, ram, gpu: gpu ? { name: 'g', gb: gpu } : null }), mac = ram => ({ platform: 'darwin', arch: 'arm64', cpu: 'M', cores: 8, ram, gpu: null });
  const best = hw => suggest(hw).suited.find(m => m.best)?.id;
  assert.deepEqual([mac(8), mac(16), mac(32), mac(64)].map(best), ['qwen3.5:2b', 'qwen3.5:4b', 'qwen3.5:9b', 'qwen3.5:35b']);
  assert.deepEqual([pc(32, 8), pc(32, 12), pc(16), pc(8), pc(4), pc(32, 4)].map(best), ['qwen3.5:4b', 'qwen3.5:9b', 'qwen3.5:4b', 'qwen3.5:2b', undefined, 'qwen3.5:4b']);
  for (const hw of [mac(16), mac(48), pc(64, 24)]) { const l = suggest(hw).suited; assert.ok(l.length <= 3 && l.filter(m => m.best).length === 1 && l.every(m => MODELS.some(x => x.id === m.id))); }
});
