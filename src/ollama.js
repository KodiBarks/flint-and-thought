// Sets up Ollama, which runs models on this computer: installs it, starts it and downloads a model.
// Nothing is installed or downloaded unless the player presses the button.
import { spawn, execFile } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { access, mkdir, mkdtemp, rm, statfs, constants } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const ROOT = 'http://localhost:11434';
export const ADDRESS = `${ROOT}/v1`;
const TEAM = '3MU9H2V9Y9';   // Ollama's Apple developer team
const GET = { darwin: { url: 'https://ollama.com/download/Ollama-darwin.zip', gb: 0.25 }, win32: { url: 'https://ollama.com/download/OllamaSetup.exe', gb: 2.1 } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const exec = (cmd, args, env) => new Promise((ok, no) => execFile(cmd, args, { windowsHide: true, timeout: 15 * 60000, env: { ...process.env, ...env } }, (e, out) => e ? no(e) : ok(String(out))));
const plain = m => Object.assign(new Error(m), { plain: true });   // words fit for the player

export class Ollama {
  // Everything that touches the computer can be swapped out for testing.
  constructor(io = {}) {
    this.io = { platform: process.platform, release: os.release(), home: os.homedir(), root: ROOT, apps: '/Applications', local: process.env.LOCALAPPDATA || '', fetch: (...a) => fetch(...a), exec, spawn, exists: existsSync, ...io };
    this.job = null; this.child = null;
  }
  // The program that serves models, wherever it was put.
  find() {
    const { platform, home, apps, local, exists } = this.io, inApp = 'Ollama.app/Contents/Resources/ollama';
    const places = platform === 'darwin' ? [path.join(apps, inApp), path.join(home, 'Applications', inApp), '/opt/homebrew/bin/ollama', '/usr/local/bin/ollama']
      : platform === 'win32' ? [path.join(local, 'Programs', 'Ollama', 'ollama.exe')] : ['/usr/local/bin/ollama', '/usr/bin/ollama', '/bin/ollama'];
    return places.find(p => exists(p)) || null;
  }
  // Null when nothing answers, otherwise the models it has.
  async models() {
    try { const r = await this.io.fetch(`${this.io.root}/api/tags`, { signal: AbortSignal.timeout(2500) }); return r.ok ? ((await r.json()).models || []).map(m => m.name) : null; } catch { return null; }
  }
  canInstall() { const { platform, release } = this.io; return !!GET[platform] && (platform !== 'darwin' || parseInt(release) >= 23); }   // Ollama needs macOS 14
  async status() {
    const models = await this.models();
    return { address: ADDRESS, running: !!models, installed: !!models || !!this.find(), models: models || [], canInstall: this.canInstall(), installGB: GET[this.io.platform]?.gb || 0, job: this.shown() };
  }
  shown() { const j = this.job; return j && { model: j.model, step: j.step, done: j.done, total: j.total, busy: j.busy, error: j.error, ready: j.ready }; }

  // Runs in the background. The page asks for `status` to follow along.
  setUp(model, finished = () => {}) {
    if (this.job?.busy) return this.job.promise;
    const job = this.job = { model, step: 'Getting ready', done: 0, total: 0, busy: true, error: '', ready: false, stop: new AbortController() };
    return job.promise = (async () => {
      try {
        if (!await this.models()) {
          if (!this.find()) await this.install(job);
          job.step = 'Starting Ollama'; job.done = job.total = 0;
          if (!await this.start(job.stop.signal)) throw plain('Ollama is installed but did not start. Open it yourself, then try again.');
        }
        const has = await this.models(); if (!has?.includes(model) && !has?.includes(`${model}:latest`)) await this.pull(job);
        await finished(model); job.ready = true; job.step = 'Ready';
      } catch (e) {
        job.error = job.stop.signal.aborted ? 'Stopped. Nothing was changed in your AI settings.' : e.plain ? e.message : e.code === 'ENOSPC' ? 'The disk is full.' : `Setup did not finish: ${/fetch failed|terminated|network/i.test(e.message) ? 'the download was interrupted. Check your connection and try again.' : e.message.split('\n')[0].slice(0, 160)}`;
      } finally { job.busy = false; }
    })();
  }
  cancel() { if (this.job?.busy) this.job.stop.abort(); }
  async room(dir, gb) {
    const s = await statfs(dir).catch(() => null), free = s ? s.bavail * s.bsize / 1e9 : Infinity;
    if (free < gb) throw plain(`There isn't enough space on the disk. This needs about ${Math.ceil(gb)} GB free, and there is ${Math.floor(free)} GB.`);
  }
  async install(job) {
    const { platform, exec: run } = this.io, from = GET[platform];
    if (!this.canInstall()) throw plain(platform === 'darwin' ? 'Ollama needs macOS 14 or newer.' : 'Install Ollama from ollama.com/download, then try again.');
    const dir = await mkdtemp(path.join(os.tmpdir(), 'flint-ollama-')), file = path.join(dir, path.basename(from.url));
    try {
      await this.room(dir, from.gb * 3);
      job.step = 'Downloading Ollama'; await this.download(from.url, file, job);
      job.stop.signal.throwIfAborted(); job.step = 'Installing Ollama'; job.done = job.total = 0;
      // Only a program signed by Ollama itself is ever opened.
      const unsigned = () => { throw plain('The download did not carry Ollama\'s signature, so it was not installed.'); };
      if (platform === 'darwin') {
        await run('/usr/bin/ditto', ['-x', '-k', file, dir]); const app = path.join(dir, 'Ollama.app');
        await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', `-R=anchor apple generic and certificate leaf[subject.OU] = "${TEAM}"`, app]).catch(unsigned);
        const to = await access(this.io.apps, constants.W_OK).then(() => this.io.apps, async () => { const mine = path.join(this.io.home, 'Applications'); await mkdir(mine, { recursive: true }); return mine; });
        await run('/usr/bin/ditto', [app, path.join(to, 'Ollama.app')]);
      } else {
        const said = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$s = Get-AuthenticodeSignature -LiteralPath $env:FLINT_FILE; "$($s.Status)|$($s.SignerCertificate.Subject)"'], { FLINT_FILE: file });
        if (!/^Valid\|.*\bO="?Ollama\b/i.test(said.trim())) unsigned();
        await run(file, ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART']);
      }
      if (!this.find()) throw plain('Ollama could not be installed. Install it from ollama.com/download, then try again.');
    } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
  }
  async download(url, file, job) {
    const r = await this.io.fetch(url, { signal: job.stop.signal }); if (!r.ok || !r.body) throw plain(`ollama.com answered with an error (${r.status}). Try again later.`);
    job.total = +r.headers.get('content-length') || 0; job.done = 0;
    const out = createWriteStream(file, { mode: 0o700 }), failed = new Promise((_, no) => out.on('error', no)); failed.catch(() => {});
    try { for await (const c of r.body) { job.done += c.length; if (!out.write(c)) await Promise.race([new Promise(ok => out.once('drain', ok)), failed]); } }
    finally { await Promise.race([new Promise(ok => out.end(ok)), failed]).catch(() => {}); }
    if (job.total && job.done < job.total) throw plain('The download was cut short. Try again.');
  }
  // Starts it quietly, without its window, and stops it again when the game closes. If it's already running it is left alone.
  async start(signal) {
    if (await this.models()) return true;
    // Its own installer may be starting it already.
    for (let i = 0; this.io.platform === 'win32' && i < 6; i++) { await wait(this.io.pause ?? 1000); if (await this.models()) return true; }
    const exe = this.find(); if (!exe) return false;
    if (!this.child) {
      const c = this.child = this.io.spawn(exe, ['serve'], { stdio: 'ignore', windowsHide: true });
      const gone = () => { if (this.child === c) this.child = null; }; c.on('error', gone); c.on('exit', gone);
    }
    for (let i = 0; i < 40; i++) { signal?.throwIfAborted(); if (await this.models()) return true; await wait(this.io.pause ?? 750); }
    return false;
  }
  stop() { this.child?.kill(); this.child = null; }
  async pull(job) {
    job.step = 'Downloading the model'; job.done = job.total = 0;
    const r = await this.io.fetch(`${this.io.root}/api/pull`, { method: 'POST', body: JSON.stringify({ model: job.model }), signal: job.stop.signal }), parts = new Map(), text = new TextDecoder(); let rest = '';
    const line = l => {
      if (!l.trim()) return; const m = JSON.parse(l);
      if (m.error) throw plain(/not exist|not found/i.test(m.error) ? `Ollama has no model called ${job.model}.` : `Ollama says: ${String(m.error).slice(0, 160)}`);
      if (m.digest && m.total) { parts.set(m.digest, [m.completed || 0, m.total]); job.done = job.total = 0; for (const [d, t] of parts.values()) { job.done += d; job.total += t; } }
      if (m.status === 'success') ok = true;
    };
    let ok = false; if (!r.body) throw plain('Ollama did not answer.');
    for await (const c of r.body) { rest += text.decode(c, { stream: true }); const l = rest.split('\n'); rest = l.pop(); l.forEach(line); }
    line(rest); if (!ok) throw plain('The model did not download fully. Try again; it carries on from where it stopped.');
  }
}
