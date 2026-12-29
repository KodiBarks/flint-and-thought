// What changed in each version, and whether this player has been shown it yet.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { newer } from './updates.js';

export class News {
  // list: the notes that come with the game. file: remembers the last version shown. played: whether there was a game here before now, as a new player has no use for what changed.
  constructor({ list, version, file, played }) {
    let all = []; try { all = JSON.parse(readFileSync(list, 'utf8')); } catch { /* no notes */ }
    Object.assign(this, { version, file, all: all.filter(n => !newer(n.version, version)).slice(0, 12), seen: null });
    try { this.seen = JSON.parse(readFileSync(file, 'utf8')).version; } catch { if (!played) this.mark(); }
  }
  shown() { return { version: this.version, list: this.all, fresh: this.all.some(n => n.version === this.version) && (!this.seen || newer(this.version, this.seen)) }; }
  mark() {
    this.seen = this.version;
    try { mkdirSync(path.dirname(this.file), { recursive: true }); writeFileSync(this.file, JSON.stringify({ version: this.version })); } catch { /* it is shown again next time */ }
  }
}
