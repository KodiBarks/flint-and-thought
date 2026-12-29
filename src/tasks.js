// Seeing a job through. Whoever takes on something to build, make or try out keeps its materials for that job,
// fetches whatever is missing, and then gets on with it, picking up where they left off after meals and sleep.
import { RAW } from './items.js';
import { choices } from './food.js';
import { wood, kept } from './fire.js';
import { plenty } from './supply.js';
import { needs } from './calls.js';

const PATIENCE = 288, IDLE = 110, TRIPS = 24;   // two days in all, most of a day without getting to it, or this many trips, and they let somebody else try

// Can this be had at all, by picking it up or by making it from things that can?
export function maker(sim) {
  const cache = {};
  const canMake = (item, seen = []) => {
    if ((sim.stock[item] || 0) > 0) return true;
    if (seen.includes(item) || !sim.accessible(item)) return false;
    if (!seen.length && item in cache) return cache[item];
    if (RAW[item] && !sim.local(item)) return false;   // only the sea can bring more
    const s = [...seen, item], raw = RAW[item], r = sim.recipe(item);
    const capOk = (cap, lvl) => !cap || sim.capAround(cap, lvl) || sim.toolsFor(cap, lvl).some(t => canMake(t.id, s));
    const ok = raw ? capOk(raw.cap, raw.lvl)
      : r.heat <= sim.maxHeat() && (!r.station || sim.has(r.station)) && capOk(r.cap) && r.needs.every(n => n.any.some(a => canMake(a, s)));
    if (!seen.length) cache[item] = ok;
    return ok;
  };
  return canMake;
}

// Homes and hearths come before other work, and after that whoever asked first.
const before = (a, b) => (b.task.first || 0) - (a.task.first || 0) || a.task.since - b.task.since || a.id - b.id;
const ahead = (sim, v) => sim.villagers.filter(o => o !== v && o.task && !(v?.task && before(v, o) < 0));
// How much of a thing is spoken for by other people's jobs.
export const claimed = (sim, item, v = null) => ahead(sim, v).reduce((n, o) => n + (o.task.need[item] || 0), 0);
export const claimedForHomes = (sim, item, v = null) => ahead(sim, v).reduce((n, o) => n + (o.task.home ? o.task.need[item] || 0 : 0), 0);
export const holders = (sim, key) => sim.villagers.filter(v => v.task?.key === key);
// What somebody has put by so far, for the page. The fire's last few sticks aren't theirs.
export const progress = (sim, v) => v.task && { text: v.task.text, by: needs(sim, v, v.task), parts: Object.entries(v.task.need).map(([item, need]) => ({ item, need, have: Math.max(0, Math.min(need, (sim.stock[item] || 0) - claimed(sim, item, v) - (v.task.recipe ? kept(sim, item) : 0))) })) };
export const reserved = (sim, item) => sim.villagers.filter(v => v.task?.need[item]).map(v => ({ ...progress(sim, v).parts.find(p => p.item === item), by: v.name, text: v.task.text })).filter(p => p.have > 0);

// Which material to use for each need: one there's enough of already, or else whichever they're closest to having.
function choose(sim, v, r, canMake) {
  const need = {}, free = a => (sim.stock[a] || 0) - (need[a] || 0) - sim.saved(r, a, v);
  for (const n of r.needs) {
    const opts = choices(r, n), pick = opts.filter(a => free(a) >= n.qty || canMake(a)).sort((a, b) => (free(b) >= n.qty) - (free(a) >= n.qty) || free(b) - free(a))[0];
    if (!pick) return null;
    need[pick] = (need[pick] || 0) + n.qty;
  }
  return need;
}
export function take(sim, v, job) {
  if (sim.startJob(v, job)) return true;
  if (v.task || v.age < 14 || v.sick || !['craft', 'test', 'upgrade'].includes(job.kind)) return false;
  const e = job.kind === 'test' && sim.pending.find(e => e.id === job.exp), own = job.kind === 'upgrade', r = (own || job.kind === 'craft') && sim.recipe(job.recipe); if (!e && !r || e?.busy || (e || own) && sim.villagers.some(o => o !== v && (o.task?.key === job.key || o.job === job.key))) return false;
  const need = e ? { ...e.idea.ingredients } : choose(sim, v, r, maker(sim)); if (!need) return false;
  v.task = { key: job.key, kind: job.kind, recipe: job.recipe, exp: job.exp, ...(own ? { place: job.place } : {}), text: job.text, need, since: sim.tickNo, trips: 0, stuck: 0, home: !own && !!r?.home, first: !own && r?.home || r?.heat_out || job.urgent ? 1 : 0 };
  if (advance(sim, v)) return true;
  v.task = null; return false;
}
// Has the job been overtaken by events?
function pointless(sim, v) {
  const t = v.task; if (v.sick || v.away || sim.tickNo - t.since > PATIENCE || sim.tickNo - (t.last ?? t.since) > IDLE || t.trips >= TRIPS) return true;
  if (t.kind === 'test') { const e = sim.pending.find(e => e.id === t.exp); return !e || !!e.busy; }
  const r = sim.recipe(t.recipe); if (!r || !sim.knows(t.recipe)) return true;
  if (t.kind === 'upgrade') { const h = sim.structures.find(s => s.id === t.place); return !h || v.house !== h.id || sim.recipe(h.type).home >= r.home; }
  if (r.kind === 'bridge') return !sim.bridgePlan;
  if (r.kind === 'structure') return !r.home && sim.structures.filter(s => s.type === r.id).length >= (r.per ? Math.ceil(sim.villagers.length / r.per) : 1);
  return plenty(sim, r.id);
}
// The next step of the job: do it if everything is there, or fetch something that isn't.
export function advance(sim, v) {
  const t = v.task; if (!t) return false;
  if (pointless(sim, v)) { v.task = null; return false; }
  t.trips++; t.last = sim.tickNo;
  if (sim.startJob(v, { kind: t.kind, key: t.key, recipe: t.recipe, exp: t.exp, place: t.place, text: t.text })) { v.task = null; return true; }
  const canMake = maker(sim), what = t.kind === 'test' ? 'to try an idea' : `to ${t.text[0].toLowerCase()}${t.text.slice(1)}`, r = t.recipe && sim.recipe(t.recipe);
  // The materials settled on may have run out while something just as good came in.
  if (r) { const need = choose(sim, v, r, canMake); if (need) t.need = need; }
  const short = r ? missing(sim, v, r, canMake) : Object.entries(t.need).filter(([i, n]) => (sim.stock[i] || 0) - claimed(sim, i, v) < n).map(([i]) => i);
  if (short.some(i => fetch(sim, v, i, canMake, [t.recipe]))) { if (/^(Gathering|Making|Fishing|Hunting)/.test(v.doing)) v.doing += ` ${what}`; t.stuck = 0; return true; }
  if (++t.stuck >= 3) v.task = null;
  return false;
}
// Tools first, then materials, then something to light the fire with.
function missing(sim, v, r, canMake) {
  const out = [], tool = r.cap && !sim.takeTool(v, r.cap) && sim.toolsFor(r.cap).find(t => canMake(t.id)); if (tool) out.push(tool.id);
  for (const [i, n] of Object.entries(choose(sim, v, r, canMake) || {})) if ((sim.stock[i] || 0) - sim.saved(r, i, v) < n) out.push(i);
  if (r.heat && !wood(sim)) out.push('stick');
  return out;
}
function fetch(sim, v, item, canMake, path) {
  if (path.includes(item) || path.length > 6) return false;
  const raw = RAW[item], next = [...path, item];
  if (raw) {
    if (!sim.local(item)) return false;
    if (sim.startJob(v, { kind: 'gather', item, key: `gather:${item}`, text: `Gather ${item}` })) return true;
    const tool = raw.cap && !(sim.holdsCap(v, raw.cap)?.lvl >= (raw.lvl || 1)) && sim.toolsFor(raw.cap, raw.lvl).find(t => canMake(t.id));
    return !!tool && fetch(sim, v, tool.id, canMake, next);
  }
  const r = sim.recipe(item); if (!r || !sim.knows(item) || r.kind === 'structure') return false;
  if (sim.startJob(v, { kind: 'craft', recipe: item, key: `craft:${item}`, text: `Make ${item}` })) return true;
  return missing(sim, v, r, canMake).some(i => fetch(sim, v, i, canMake, next));
}
