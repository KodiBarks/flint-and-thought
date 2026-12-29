// Small updates: the game's own files, signed with the maker's key, fetched from GitHub and run in place of the ones that came with the app.
// Nothing is unpacked, let alone run, until its signature has been checked. The app itself is never changed, and an update that doesn't start is dropped.
import { sign, verify, createPublicKey } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, renameSync, rmSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';

// Raise this when the game comes to need something new from the app around it. Older apps then leave the update alone and offer the full download.
export const SHELL = 1;
const MARK = Buffer.from('FLINTUP1'), SIGNATURE = 64, LARGEST = 20e6, UNPACKED = 80e6, TRIES = 2;
const NAME = /^(server\.js|package\.json|(src|public)(\/[\w-][\w.-]*)+)$/;

const parts = v => /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(String(v ?? ''))?.slice(1).map(Number);
export function newer(a, b) {
  const x = parts(a), y = parts(b); if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i];
}

// An update is a mark, a signature over everything else, then the files as squeezed JSON.
export function pack({ version, shell, files }, privateKey) {
  const body = gzipSync(JSON.stringify({ version, shell, files }), { level: 9 });
  return Buffer.concat([MARK, sign(null, Buffer.concat([MARK, body]), privateKey), body]);
}
export function unpack(data, publicKey) {
  const from = MARK.length + SIGNATURE;
  if (data.length <= from || data.length > LARGEST || !data.subarray(0, MARK.length).equals(MARK)) throw new Error('not an update');
  const body = data.subarray(from);
  if (!verify(null, Buffer.concat([MARK, body]), publicKey, data.subarray(MARK.length, from))) throw new Error('the signature is wrong');
  const u = JSON.parse(gunzipSync(body, { maxOutputLength: UNPACKED }));
  if (!parts(u.version) || !Number.isInteger(u.shell) || !u.files?.['server.js'] || !u.files['package.json']) throw new Error('the update is incomplete');
  for (const [name, text] of Object.entries(u.files)) if (!NAME.test(name) || typeof text !== 'string') throw new Error('the update holds a file it should not');
  if (JSON.parse(u.files['package.json']).version !== u.version) throw new Error('the version does not match');
  return u;
}

export class Updater {
  // dir: where updates are kept. builtIn: the game that came with the app, { dir, version }. save: the running game's save file.
  constructor({ dir, builtIn, save, key, url, on = true, shell = SHELL }) {
    Object.assign(this, { dir, builtIn, save, url, on, shell, key: createPublicKey(key), ready: null, checked: false, running: null });
    mkdirSync(dir, { recursive: true });
    try { this.state = JSON.parse(readFileSync(this.at('state.json'), 'utf8')); } catch { this.state = null; }
    this.state = { auto: true, bad: [], tries: 0, trying: null, ...Object(this.state) };
    if (!Array.isArray(this.state.bad)) this.state.bad = [];
  }
  at(name) { return path.join(this.dir, name); }
  put(name, data) { writeFileSync(this.at(`${name}.tmp`), data); renameSync(this.at(`${name}.tmp`), this.at(name)); }
  keep() { this.put('state.json', JSON.stringify(this.state)); }
  // A kept update, checked afresh each time, as the file could have been damaged or changed since. One that is no use any more is thrown away.
  read(name) {
    if (!existsSync(this.at(name))) return null;
    try {
      const u = unpack(readFileSync(this.at(name)), this.key);
      if (newer(u.version, this.builtIn.version) && u.shell <= this.shell && !this.state.bad.includes(u.version)) return u;
    } catch { /* thrown away below */ }
    rmSync(this.at(name), { force: true }); return null;
  }
  // What to run, best first: a new update, the last one that worked, then the game that came with the app.
  choices() {
    const s = this.state, good = this.read('good.bin'); let next = this.read('new.bin');
    // It was being tried when the whole app went down, more than once.
    if (next && s.trying === next.version && s.tries >= TRIES) { this.failed(next.version); next = null; }
    if (next && good && !newer(next.version, good.version)) { rmSync(this.at('new.bin'), { force: true }); next = null; }
    return [next && { version: next.version, trial: true, files: next.files }, good && { version: good.version, files: good.files }, this.builtIn].filter(Boolean);
  }
  // Lays an update's files out, and before its first run sets the save aside.
  prepare(g) {
    if (!g.files) return g.dir;
    const dir = this.at('game'), tmp = this.at('game.tmp');
    for (const d of [tmp, dir]) rmSync(d, { recursive: true, force: true });
    for (const [name, text] of Object.entries(g.files)) { const f = path.join(tmp, name); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); }
    renameSync(tmp, dir);
    if (g.trial) {
      const s = this.state;
      if (s.trying !== g.version) { s.trying = g.version; s.tries = 0; rmSync(this.at('before.json'), { force: true }); if (existsSync(this.save)) copyFileSync(this.save, this.at('before.json')); }
      s.tries++; this.keep();
    }
    return dir;
  }
  // It ran properly, so it is the one to come back to.
  passed(version) { if (this.state.trying !== version) return; renameSync(this.at('new.bin'), this.at('good.bin')); this.rest(); }
  // Closed by the player before it could prove itself: that is nobody's fault.
  rest() { this.state.trying = null; this.state.tries = 0; this.keep(); }
  // Never tried again, and the save goes back to how it was before.
  failed(version) {
    const s = this.state, tried = s.trying === version;
    if (!s.bad.includes(version)) s.bad = [...s.bad, version].slice(-50);
    if (tried && existsSync(this.at('before.json'))) { copyFileSync(this.at('before.json'), `${this.save}.tmp`); renameSync(`${this.save}.tmp`, this.save); }
    rmSync(this.at('new.bin'), { force: true }); this.ready = null; this.rest();
  }
  choose(auto) {
    this.state.auto = !!auto; this.keep();
    if (!auto && this.ready) { rmSync(this.at('new.bin'), { force: true }); this.ready = null; }
  }
  // For the page.
  shown() { return { auto: this.on ? this.state.auto : null, ready: this.ready, checked: this.checked }; }
  async check() {
    if (this.on && this.state.auto) try { await this.fetch(); } catch { /* offline, or not a good update: look again tomorrow */ }
    this.checked = true;
  }
  async fetch() {
    const res = await fetch(this.url, { headers: { 'user-agent': 'flint-and-thought' }, signal: AbortSignal.timeout(60000) });
    if (!res.ok) return;
    const got = []; let size = 0;
    for await (const c of res.body) { size += c.length; if (size > LARGEST) throw new Error('too large'); got.push(c); }
    const data = Buffer.concat(got), u = unpack(data, this.key);
    if (!this.state.auto || u.shell > this.shell || this.state.bad.includes(u.version) || !newer(u.version, this.running || this.builtIn.version)) return;
    if (this.state.trying) return;   // the one before it is still proving itself
    this.put('new.bin', data); this.ready = u.version;
  }
}
