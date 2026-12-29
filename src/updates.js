// Looks on GitHub for a newer release and says so. The desktop app fetches small updates for itself (desktop/shell/updater.js) and tells the game about them here.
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
  constructor({ repo, version, env = process.env, api = 'https://api.github.com' }) {
    this.repo = /^[\w-]+\/[\w.-]+$/.test(repo || '') && env.UPDATE_CHECK !== '0' ? repo : '';
    Object.assign(this, { version, api, found: null, window: null });
  }
  async check() {
    if (!this.repo) return;
    try {
      const res = await fetch(`${this.api}/repos/${this.repo}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'flint-and-thought' }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) return;
      const tag = (await res.json()).tag_name;
      this.found = newer(tag, this.version) ? { version: parts(tag).join('.'), url: `https://github.com/${this.repo}/releases/tag/${encodeURIComponent(tag.trim())}` } : null;
    } catch { /* offline or GitHub is busy: try again tomorrow */ }
  }
  // For the page: an update waiting for a restart, or a release to download. `auto` is null where updates don't install themselves.
  get shown() { return this.window?.ready ? { version: this.window.ready, restart: true } : this.found; }
  get auto() { return this.window?.auto ?? null; }
  // In the desktop app, the window looks for a small update first. A whole release is only offered if there was none.
  attach(port, changed = () => {}) {
    this.port = port;
    process.on('window', async m => { if (!m?.updates) return; this.window = m.updates; if (m.updates.checked && !m.updates.ready) await this.check(); changed(); });
  }
  ask(b) { if (!this.port) return; if (b.restart === true) this.port.postMessage({ restart: true }); if (typeof b.auto === 'boolean') this.port.postMessage({ auto: b.auto }); }
  start() { if (this.port) return; if (!this.repo) return; this.check(); setInterval(() => this.check(), EVERY).unref(); }
}
