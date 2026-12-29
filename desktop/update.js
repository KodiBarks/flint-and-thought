// Makes, signs and publishes a small update: only the game's own files, which the desktop app fetches for itself.
//   node desktop/update.js key       makes the signing key, once
//   node desktop/update.js make      packs, signs and tries out an update, leaving it in desktop/dist
//   node desktop/update.js publish   does the same, then puts it where the apps look for it
import { readFileSync, writeFileSync, mkdirSync, readdirSync, mkdtempSync, rmSync, existsSync, openSync, closeSync } from 'node:fs';
import { generateKeyPairSync, createPrivateKey, createPublicKey } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pack, unpack, newer } from './shell/updater.js';

const HERE = import.meta.dirname, ROOT = path.dirname(HERE), PUBLIC = path.join(HERE, 'shell', 'update-key.pem');
// The secret half stays out of the project, so it can't be committed by accident. Whoever has it can put code on every player's computer.
const SECRET = process.env.UPDATE_KEY || path.join(os.homedir(), '.flint-and-thought', 'update-signing-key.pem');
const GAME = ['server.js', 'package.json', 'src', 'public'], TAG = 'updates', FILE = 'game.bin';

export function gather(root) {
  const files = {}, add = name => {
    if (path.basename(name).startsWith('.')) return;
    const at = path.join(root, name);
    try { for (const f of readdirSync(at).sort()) add(`${name}/${f}`); } catch (e) { if (e.code !== 'ENOTDIR') throw e; files[name] = readFileSync(at, 'utf8'); }
  };
  GAME.forEach(add);
  const { version, shell = 1 } = JSON.parse(files['package.json']);
  return { version, shell, files };
}
// Every version tells its players what changed.
export function notes(root, version) {
  const n = JSON.parse(readFileSync(path.join(root, 'public', 'news.json'), 'utf8'))[0];
  if (n?.version !== version || !n.items?.length) throw new Error(`public/news.json has no notes for ${version}. Put them first in the list.`);
  return n.items;
}

function key() {
  if (existsSync(SECRET) || existsSync(PUBLIC)) throw new Error('There is a signing key already. Apps in use only accept updates signed with it, so it is not replaced.');
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  mkdirSync(path.dirname(SECRET), { recursive: true, mode: 0o700 });
  const f = openSync(SECRET, 'wx', 0o600); writeFileSync(f, privateKey.export({ type: 'pkcs8', format: 'pem' })); closeSync(f);
  writeFileSync(PUBLIC, publicKey.export({ type: 'spki', format: 'pem' }));
  console.log(`The secret key is in ${SECRET}. Keep a copy somewhere safe and never share it.\nThe public key is in ${path.relative(ROOT, PUBLIC)} and belongs in the project.`);
}

// Runs the packed files by themselves, with no AI, saves or stats, and sees that the game answers.
async function tryOut(u) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'flint-update-'));
  let p;
  try {
    for (const [name, text] of Object.entries(u.files)) { const f = path.join(dir, 'game', name); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); }
    const port = await new Promise((resolve, reject) => { const s = net.createServer().on('error', reject); s.listen(0, '127.0.0.1', () => { const n = s.address().port; s.close(() => resolve(n)); }); });
    p = spawn(process.execPath, ['server.js'], { cwd: path.join(dir, 'game'), stdio: ['ignore', 'ignore', 'inherit'], env: { PATH: process.env.PATH, HOME: dir, PORT: String(port), SAVE_FILE: path.join(dir, 'island.json'), DO_NOT_TRACK: '1', UPDATE_CHECK: '0' } });
    let gone = false; p.on('exit', () => { gone = true; });
    for (let i = 0; i < 100; i++) {
      if (gone) break;
      try { if ((await (await fetch(`http://127.0.0.1:${port}/api/news`)).json()).version === u.version && (await fetch(`http://127.0.0.1:${port}/api/world`)).ok) return; } catch { /* still starting */ }
      await new Promise(r => setTimeout(r, 200));
    }
    throw new Error('The packed game did not start, so nothing was made.');
  } finally {
    if (p && p.exitCode === null) { const done = new Promise(r => p.once('exit', r)); p.kill('SIGKILL'); await done; }
    rmSync(dir, { recursive: true, force: true });
  }
}

async function make() {
  const u = gather(ROOT), secret = createPrivateKey(readFileSync(SECRET)), open = createPublicKey(readFileSync(PUBLIC));
  if (JSON.parse(readFileSync(path.join(HERE, 'package.json'), 'utf8')).version !== u.version) throw new Error('package.json and desktop/package.json have different versions.');
  notes(ROOT, u.version);
  const data = pack(u, secret), back = unpack(data, open);   // also proves that the two halves of the key belong together
  await tryOut(back);
  mkdirSync(path.join(HERE, 'dist'), { recursive: true });
  const out = path.join(HERE, 'dist', FILE); writeFileSync(out, data);
  console.log(`Ready: version ${u.version}, ${Object.keys(u.files).length} files, ${Math.round(data.length / 1024)} KB, signed.`);
  return { u, data, out, open };
}

async function publish() {
  const run = (cmd, ...a) => execFileSync(cmd, a, { cwd: ROOT, encoding: 'utf8' }).trim(), repo = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).updates;
  // Players get exactly what is public on GitHub.
  if (run('git', 'status', '--porcelain', '--', ...GAME, 'desktop/shell')) throw new Error('The game has changes that are not committed.');
  run('git', 'fetch', '-q', 'origin', 'main');
  if (run('git', 'diff', '--name-only', 'origin/main', 'HEAD', '--', ...GAME)) throw new Error('The game here is not the same as main on GitHub. Push it first.');
  const live = `https://github.com/${repo}/releases/download/${TAG}/${FILE}`, now = async () => { const r = await fetch(live, { cache: 'no-store' }); if (r.status === 404) return null; if (!r.ok) throw new Error(`GitHub answered ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
  const { u, data, out, open } = await make(), old = await now();
  if (old && !newer(u.version, unpack(old, open).version)) throw new Error(`Version ${unpack(old, open).version} is already out. Raise the version first.`);
  let there = true; try { execFileSync('gh', ['release', 'view', TAG, '--repo', repo], { stdio: 'ignore' }); } catch { there = false; }
  // A pre-release, so that it never takes the place of the newest full download.
  if (!there) run('gh', 'release', 'create', TAG, '--repo', repo, '--target', run('git', 'rev-parse', 'HEAD'), '--prerelease', '--latest=false', '--title', 'Small updates', '--notes', 'The desktop game fetches its small updates from here by itself. To install the game, use the latest full release instead.');
  run('gh', 'release', 'upload', TAG, out, '--repo', repo, '--clobber');
  for (let i = 0; i < 10; i++) { if ((await now())?.equals(data)) { console.log(`Version ${u.version} is out. Apps look for it when they start and once a day.`); return; } await new Promise(r => setTimeout(r, 3000)); }
  throw new Error('It was uploaded, but GitHub does not serve it yet. Check the "updates" release.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const what = { key, make, publish }[process.argv[2]];
  if (!what) { console.error('Use: node desktop/update.js key | make | publish'); process.exit(1); }
  try { await what(); } catch (e) { console.error(e.message); process.exit(1); }
}
