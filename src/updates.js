// Looks on GitHub for a newer release and says so. It never downloads or installs anything.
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
    Object.assign(this, { version, api, found: null });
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
  start() { if (!this.repo) return; this.check(); setInterval(() => this.check(), EVERY).unref(); }
}
