// The desktop window. The game's own server runs in a hidden helper process and this shows its page.
import { app, BrowserWindow, Menu, dialog, shell, utilityProcess } from 'electron';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { Updater } from './updater.js';

const HERE = import.meta.dirname, DAY = 24 * 3600000;
const PROVING = 20000;   // how long a new update must run before it is trusted
const pause = ms => new Promise(r => setTimeout(r, ms));
let win, game, updater, saves, url = '', log = '', proving = null, busy = false, quitting = false;

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().on('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

function fail(message) {
  if (quitting) return;
  quitting = true;
  dialog.showErrorBox('Flint and Thought', message);
  game?.kill();
  app.exit(1);
}

// Asks the game to save and stop, and waits until it has.
function stop() {
  const g = game; clearTimeout(proving); proving = null;
  if (!g) return Promise.resolve();
  g.removeAllListeners('exit');
  return new Promise(resolve => {
    const late = setTimeout(() => { g.kill(); game = null; resolve(); }, 8000);
    g.once('exit', () => { clearTimeout(late); game = null; resolve(); });
    g.postMessage('quit');
  });
}
const tell = () => game?.postMessage({ updates: updater.shown() });
const unreadable = () => readdirSync(saves).filter(f => f.includes('.unreadable-')).length;

// Starts one version of the game and waits until its page is showing the island.
async function run(g) {
  const port = await freePort(), at = `http://127.0.0.1:${port}/`, lost = unreadable();
  let gone = null; log = '';
  game = utilityProcess.fork(path.join(HERE, 'host.js'), [updater.prepare(g)], {
    env: { ...process.env, PORT: String(port), SAVE_FILE: path.join(saves, 'island.json') }, stdio: 'pipe', serviceName: 'Flint and Thought game',
  });
  for (const s of [game.stdout, game.stderr]) s.on('data', d => { process.stdout.write(d); log = (log + d).slice(-1500); });
  game.on('exit', code => { game = null; gone = `The island stopped unexpectedly (${code}).\n\n${log}`; });
  game.on('message', m => { if (m?.restart) relaunch(); if (typeof m?.auto === 'boolean') { updater.choose(m.auto); tell(); if (m.auto) look(); } });
  const until = async (test, tries, message) => {
    for (let i = 0; i < tries && !quitting; i++) { if (gone) throw new Error(gone); if (await test().catch(() => false)) return; await pause(200); }
    if (!quitting) throw new Error(message);
  };
  await until(async () => (await fetch(at)).ok, 150, 'The island took too long to start.');
  if (quitting) return;
  url = at; await win.loadURL(at);
  // Only an update has to prove more: that its page works, that it could read the save, and that it keeps running.
  if (g.trial) {
    await until(() => win.webContents.executeJavaScript("document.documentElement.dataset.ready === '1'"), 100, 'The page did not start.');
    if (unreadable() > lost) throw new Error('It could not read the save.');
  }
  if (gone) throw new Error(gone);
  if (quitting) return;
  updater.running = g.version;
  game.removeAllListeners('exit');
  game.on('exit', code => {
    game = null; const why = `The island stopped unexpectedly (${code}).\n\n${log}`;
    if (!proving) return fail(why);
    clearTimeout(proving); proving = null; updater.failed(g.version); launch().catch(e => fail(e.message));
  });
  if (g.trial) proving = setTimeout(() => { proving = null; updater.passed(g.version); }, PROVING);
  tell();
}

// Runs the newest version that works. An update that doesn't is dropped for the one before it.
async function launch() {
  busy = true;
  try {
    for (const g of updater.choices()) {
      try { return await run(g); } catch (e) {
        if (quitting) return;
        await stop();
        if (!g.trial) { await updater.check(); throw e; }   // an update may already mend whatever this is, ready for next time
        console.error(`Version ${g.version} did not start: ${e.message}`); updater.failed(g.version);
      }
    }
  } finally { busy = false; }
}
async function relaunch() {
  if (busy || quitting || !updater.ready) return;
  busy = true; updater.ready = null;
  await stop();
  if (!quitting) await launch().catch(e => fail(e.message));
}
async function look() { await updater.check(); tell(); }

async function start() {
  saves = path.join(app.getPath('userData'), 'island');
  mkdirSync(saves, { recursive: true });
  const about = JSON.parse(readFileSync(path.join(HERE, 'game', 'package.json'), 'utf8'));
  updater = new Updater({
    dir: path.join(app.getPath('userData'), 'updates'), builtIn: { dir: path.join(HERE, 'game'), version: about.version }, save: path.join(saves, 'island.json'),
    key: readFileSync(path.join(HERE, 'update-key.pem')), url: `https://github.com/${about.updates}/releases/download/updates/game.bin`, on: process.env.UPDATE_CHECK !== '0',
  });
  win = new BrowserWindow({ width: 1400, height: 900, minWidth: 800, minHeight: 600, title: 'Flint and Thought', backgroundColor: '#5fa8c7', show: false });
  win.once('ready-to-show', () => win.show());
  // Only the game itself opens in this window. Web links go to the normal browser.
  const outside = to => { if (/^https?:/.test(to)) shell.openExternal(to); };
  win.webContents.setWindowOpenHandler(({ url: to }) => { outside(to); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith(url)) { e.preventDefault(); outside(to); } });
  await launch();
  if (!quitting) { look(); setInterval(look, DAY); }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.on('window-all-closed', () => app.quit());
  // Let the game write its save before everything closes.
  app.on('before-quit', e => {
    if (!game) return;
    e.preventDefault();
    if (quitting) return;
    quitting = true;
    if (updater.state.trying) updater.rest();
    stop().then(() => app.exit(0));
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []), { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  app.whenReady().then(start).catch(e => fail(e.message));
}
