// Looks on GitHub for a newer release and says so. The desktop app fetches small updates for itself (desktop/shell/updater.js) and tells the game about them here.
import { existsSync, rmSync, writeFileSync } from 'node:fs';

const EVERY = 24 * 3600000;

const parts = v => /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(String(v ?? '').trim())?.slice(1).map(Number);
// Only plain versions such as v1.2.3 count, so test releases are passed over.
export function newer(a, b) {
  const x = parts(a), y = parts(b);
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

export class Updates {
  constructor({ repo, version, env = process.env, site = 'https://github.com' }) {
    this.repo = /^[\w-]+\/[\w.-]+$/.test(repo || '') && env.UPDATE_CHECK !== '0' ? repo : '';
    Object.assign(this, { version, site, found: null, window: null });
  }
  // True if GitHub answered. The address of the newest release's page leads on to one with its version in it. GitHub's API would say too,
  // but only 60 times an hour for everybody sharing a connection.
  async check() {
    if (!this.repo) return false;
    try {
      const res = await fetch(`${this.site}/${this.repo}/releases/latest`, { method: 'HEAD', redirect: 'manual', headers: { 'user-agent': 'flint-and-thought' }, signal: AbortSignal.timeout(10000) });
      const tag = decodeURIComponent(/\/releases\/tag\/([^/?#]+)$/.exec(res.headers.get('location') || '')?.[1] || ''); if (!tag) return false;
      this.found = newer(tag, this.version) ? { version: parts(tag).join('.'), url: `https://github.com/${this.repo}/releases/tag/${encodeURIComponent(tag.trim())}` } : null;
      return true;
    } catch { return false; /* offline or GitHub is busy: try again tomorrow */ }
  }
  // For the page: an update waiting for a restart, or a release to download. `auto` is null where updates don't install themselves.
  get shown() { return this.window?.ready ? { version: this.window.ready, restart: true } : this.found; }
  get auto() { return this.window?.auto == null ? null : this.window.auto && !this.once; }
  // In the desktop app, the window looks for a small update first. A whole release is only offered if there was none.
  // `note` is a file that remembers, across the restart, that updates were only let in this once.
  attach(port, changed = () => {}, note = '') {
    this.port = port; this.note = note; let over = !!note && existsSync(note);
    process.on('window', async m => {
      if (!m?.updates) return;
      this.window = m.updates; this.heard?.(m.updates);
      if (over) { over = false; rmSync(note, { force: true }); if (m.updates.auto) port.postMessage({ auto: false }); }   // it is in, so back to asking first
      if (m.updates.checked && !m.updates.ready && !this.looking) await this.check();
      changed();
    });
  }
  // Somebody asked to look now. Says what there is, and whether GitHub could be reached at all.
  look() { return this.looking ||= this.lookNow().finally(() => { this.looking = null; }); }
  async lookNow(patience = 65000) {
    if (!this.repo || this.port && this.window?.auto == null) return { off: true };
    if (this.port && !this.window.ready) {
      // The window looks whenever it is told to update by itself. It answers at once, and again when it has looked.
      const off = !this.window.auto; let times = 0, late;
      if (off) this.once = true;
      await new Promise(done => { late = setTimeout(done, patience); this.heard = u => { if (u.ready || ++times >= 2) done(); }; this.port.postMessage({ auto: true }); });
      clearTimeout(late); this.heard = null;
      if (off && this.window.ready) { if (this.note) try { writeFileSync(this.note, ''); } catch { /* then they stay on, as the menu will show */ } }
      else if (off) { this.port.postMessage({ auto: false }); this.once = false; }
    }
    const reached = this.window?.ready ? true : await this.check();
    return { reached, version: this.version, update: this.shown };
  }
  ask(b) { if (!this.port) return; if (b.restart === true) this.port.postMessage({ restart: true }); if (typeof b.auto === 'boolean') { this.once = false; if (this.note) rmSync(this.note, { force: true }); this.port.postMessage({ auto: b.auto }); } }
  start() { if (this.port) return; if (!this.repo) return; this.check(); setInterval(() => this.check(), EVERY).unref(); }
}
