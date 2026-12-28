// Named save slots beside the running game, which keeps saving itself as before. A slot, an exported file and the safety copy all share one format.
import { readFile, writeFile, rename, mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Sea } from './sea.js';
import { ERAS } from './items.js';

export const SLOTS = 8;
export const KEPT = 'before';   // the game that was running before the last load or new game, kept without being asked
export const LARGEST = 60e6;    // bytes in an imported file
const refuse = (status, message) => { throw Object.assign(new Error(message), { status }); };
const tidyName = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);

// What the menu says about a game without opening it.
export const about = sea => { const a = sea.islands[0]; return { day: a.day, year: a.year, season: a.season, era: ERAS[a.era], islands: sea.islands.map(i => ({ name: i.name, people: i.villagers.length })) }; };
export const titled = info => `${info.islands[0].name}, day ${info.day}`;

// Reads a save, made by this version or an older one, without touching the running game. Refuses anything else in plain words.
export function open(text, options) {
  let data; try { data = JSON.parse(text); } catch { refuse(400, 'That file is not a Flint and Thought save'); }
  const inner = data?.game === 'flint-and-thought' ? data.sea : data;
  if (!inner || typeof inner !== 'object' || !(Array.isArray(inner.islands) && inner.islands.length === 2 || inner.world && inner.villagers)) refuse(400, 'That file is not a Flint and Thought save');
  try { const sea = Sea.load(inner, options); about(sea); for (const i of sea.islands) i.snapshot(); return sea; }
  catch { refuse(400, 'That save is damaged, or was made by a newer version of the game'); }
}

export class Saves {
  constructor(dir, version) { this.dir = dir; this.version = version; this.seen = new Map(); this.busy = Promise.resolve(); }
  file(slot) {
    if (slot !== KEPT && !(Number.isInteger(slot) && slot >= 1 && slot <= SLOTS)) refuse(400, 'There is no such slot');
    return path.join(this.dir, `${slot}.json`);
  }
  pack(sea, name) { const info = about(sea); return JSON.stringify({ game: 'flint-and-thought', format: 1, version: this.version, name: tidyName(name) || titled(info), saved: Date.now(), info, sea }); }
  // One change at a time, and never half a file.
  change(work) { const done = this.busy.then(work); this.busy = done.catch(() => {}); return done; }
  write(slot, sea, name) {
    const file = this.file(slot), text = this.pack(sea, name);
    return this.change(async () => { await mkdir(this.dir, { recursive: true }); await writeFile(`${file}.tmp`, text); await rename(`${file}.tmp`, file); });
  }
  remove(slot) { const file = this.file(slot); return this.change(() => rm(file, { force: true })); }
  async read(slot) {
    const file = this.file(slot); await this.busy;
    try { return await readFile(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') refuse(404, 'That slot is empty'); throw e; }
  }
  // Every slot in order, null for an empty one. A file is only read again once it has changed.
  async list() {
    await this.busy;
    return Promise.all([...Array(SLOTS).keys()].map(i => i + 1).concat(KEPT).map(async slot => {
      const file = this.file(slot); let at; try { const s = await stat(file); at = `${s.mtimeMs} ${s.size}`; } catch { return { slot, save: null }; }
      if (this.seen.get(slot)?.at !== at) {
        let save; try { const { name, saved, info } = JSON.parse(await readFile(file, 'utf8')); save = { name: tidyName(name) || titled(info), saved, info }; } catch { save = { name: 'Unreadable save', damaged: true }; }
        this.seen.set(slot, { at, save });
      }
      return { slot, save: this.seen.get(slot).save };
    }));
  }
}
export const fileName = info => `flint-and-thought-${info.islands[0].name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-day-${info.day}.json`;
