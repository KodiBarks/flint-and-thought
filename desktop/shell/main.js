// The desktop window. The game's own server runs in a hidden helper process and this shows its page.
import { app, BrowserWindow, Menu, dialog, shell, utilityProcess } from 'electron';
import { mkdirSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const HERE = import.meta.dirname;
let win, game, quitting = false;

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().on('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

async function answers(url) {
  for (let i = 0; i < 150 && !quitting; i++) {
    try { if ((await fetch(url)).ok) return; } catch { /* still starting */ }
    await new Promise(r => setTimeout(r, 200));
  }
  if (!quitting) throw new Error('The island took too long to start.');
}

function fail(message) {
  if (quitting) return;
  quitting = true;
  dialog.showErrorBox('Flint and Thought', message);
  game?.kill();
  app.exit(1);
}

async function start() {
  const saves = path.join(app.getPath('userData'), 'island');
  mkdirSync(saves, { recursive: true });
  const port = await freePort(), url = `http://127.0.0.1:${port}/`;
  let log = '';
  game = utilityProcess.fork(path.join(HERE, 'host.js'), [], {
    env: { ...process.env, PORT: String(port), SAVE_FILE: path.join(saves, 'island.json') }, stdio: 'pipe', serviceName: 'Flint and Thought game',
  });
  for (const s of [game.stdout, game.stderr]) s.on('data', d => { process.stdout.write(d); log = (log + d).slice(-1500); });
  game.on('exit', code => { game = null; fail(`The island stopped unexpectedly (${code}).\n\n${log}`); });

  win = new BrowserWindow({ width: 1400, height: 900, minWidth: 800, minHeight: 600, title: 'Flint and Thought', backgroundColor: '#5fa8c7', show: false });
  win.once('ready-to-show', () => win.show());
  // Only the game itself opens in this window. Web links go to the normal browser.
  const outside = to => { if (/^https?:/.test(to)) shell.openExternal(to); };
  win.webContents.setWindowOpenHandler(({ url: to }) => { outside(to); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith(url)) { e.preventDefault(); outside(to); } });
  await answers(url);
  if (!quitting) await win.loadURL(url);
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
    game.removeAllListeners('exit');
    const done = setTimeout(() => { game?.kill(); app.exit(0); }, 8000);
    game.once('exit', () => { clearTimeout(done); game = null; app.exit(0); });
    game.postMessage('quit');
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []), { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  app.whenReady().then(start).catch(e => fail(e.message));
}
