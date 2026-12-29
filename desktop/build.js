// Packages the game for Mac and Windows into dist/. Only the game's own files are copied: never saves, keys or .env.
// The work happens in a temporary folder, because iCloud tags files in Documents and macOS then refuses to sign them.
import { cpSync, rmSync, mkdirSync, mkdtempSync, writeFileSync, readFileSync, copyFileSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { notes } from './update.js';

const here = import.meta.dirname, root = path.dirname(here);
const { version, build } = JSON.parse(readFileSync(path.join(here, 'package.json')));
// The game compares its own version with GitHub's newest release, so a mismatch would offer players an update they already have.
const game = JSON.parse(readFileSync(path.join(root, 'package.json'))).version;
if (game !== version) { console.error(`package.json says ${game} but desktop/package.json says ${version}. Make them match first.`); process.exit(1); }
try { notes(root, version); } catch (e) { console.error(e.message); process.exit(1); }
const work = mkdtempSync(path.join(os.tmpdir(), 'flint-build-')), app = path.join(work, 'app');
mkdirSync(path.join(app, 'game'), { recursive: true });
cpSync(path.join(here, 'shell'), app, { recursive: true });
cpSync(path.join(here, 'resources'), path.join(work, 'resources'), { recursive: true });
for (const f of ['server.js', 'package.json', 'src', 'public']) cpSync(path.join(root, f), path.join(app, 'game', f), { recursive: true, filter: p => !path.basename(p).startsWith('.') });
writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'flint-and-thought', productName: build.productName, version, description: 'An AI-driven island of villagers', author: build.productName, type: 'module', main: 'main.js' }, null, 2));

// Both at once, each in its own project folder.
const pack = target => new Promise((resolve, reject) => {
  const project = path.join(work, target);
  mkdirSync(project);
  for (const d of ['app', 'resources']) cpSync(path.join(work, d), path.join(project, d), { recursive: true });
  writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'flint-and-thought-desktop', version, private: true, build }, null, 2));
  spawn(path.join(here, 'node_modules/.bin/electron-builder'), [`--${target}`, '--projectDir', project], { stdio: 'inherit' })
    .on('error', reject).on('exit', code => code ? reject(new Error(`${target} build failed`)) : resolve(path.join(project, 'dist')));
});
try {
  const wanted = process.argv.slice(2).map(a => a.replace(/^-+/, ''));
  const outs = await Promise.all((wanted.length ? wanted : ['mac', 'win']).map(pack));
  mkdirSync(path.join(here, 'dist'), { recursive: true });
  for (const out of outs) for (const f of readdirSync(out).filter(f => /\.(zip|exe)$/.test(f))) { copyFileSync(path.join(out, f), path.join(here, 'dist', f)); console.log(`Ready: dist/${f}`); }
} finally { rmSync(work, { recursive: true, force: true }); }
