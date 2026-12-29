// The states food can be in. Fresh food keeps its plain name in the stores ("fish"); the rest say so: "fish (cooked)".
import { RAW } from './items.js';
import { temperature } from './climate.js';
import { change } from './stores.js';
import { catHomes, MOUSER } from './pets.js';

// How filling each food is once cooked or preserved. Grain keeps by itself, so nobody needs to preserve it.
const FILLING = {
  cooked: { meat: 46, fish: 46, eggs: 40, milk: 32, coconut: 32, berries: 27, 'wild grain': 24 },
  preserved: { meat: 42, fish: 42, eggs: 34, milk: 32, coconut: 30, berries: 26 },
};
// Days most of it lasts in mild weather.
const KEEPS = { fish: 2, meat: 2.5, milk: 2, berries: 4, eggs: 6, coconut: 14, 'wild grain': 80, bread: 7, cheese: 40, honey: 400, 'honey cake': 12 };
const COOKED = 5, PRESERVED = 60;

// Rotten food still has its uses: a few portions are kept as bait, and the rest is burned.
export const BAIT = 4;
export const rottenGoods = sim => Object.entries(sim.stock).filter(([i, n]) => n > 0 && rotten(i)).sort((a, b) => b[1] - a[1]);
export const waste = sim => rottenGoods(sim).reduce((t, [, n]) => t + n, 0) - BAIT;
// One load for the fire, as much as somebody can carry.
export function burnLoad(sim, limit) {
  const hold = {}; let left = Math.min(limit, waste(sim));
  for (const [i, n] of rottenGoods(sim)) { const k = Math.min(n, left); if (k > 0) { hold[i] = k; left -= k; } }
  return hold;
}

const cache = {};
// "fish (cooked)" → { base: 'fish', state: 'cooked' }. Null for anything that isn't a prepared or spoilt food.
export function variant(id) {
  if (id in cache) return cache[id];
  const [, base, state] = /^(.+) \((cooked|preserved|rotten)\)$/.exec(id) || [];
  if (!base) return null;
  if (state === 'rotten') return cache[id] = { base, state, kind: 'food', scrap: 5, desc: 'spoilt, and likely to make anyone who eats it ill' };
  const food = FILLING[state][base];
  return cache[id] = food ? { base, state, kind: 'food', food, desc: state === 'cooked' ? 'cooked, filling and safe' : 'salted so that it keeps' } : null;
}
export const rotten = id => variant(id)?.state === 'rotten';
export const label = id => RAW[id]?.food ? `${id} (raw)` : id;
// What a cooking or preserving recipe can be used on: what it was discovered with, and other foods like it.
export const choices = (r, n) => r.makes && RAW[n.any[0]]?.food ? Object.keys(FILLING[r.makes]) : n.any;
export const gain = (r, i) => FILLING[r.makes][i] - RAW[i].food;
// Cooks start with whatever does the most good: how much better it gets, and how much of it is waiting.
export const worthDoing = (sim, r, i) => gain(r, i) * Math.min(sim.stock[i] || 0, 20);
export const others = r => r.makes ? Object.entries(FILLING[r.makes]) : [];
// What comes out of a recipe, given what went in.
export function yields(r, used) {
  if (!r.makes) return { [r.id]: r.qty };
  const base = Object.keys(used || {}).find(i => FILLING[r.makes][i]) || r.needs[0].any[0];
  return { [`${base} (${r.makes})`]: r.qty };
}
export const inHand = (sim, item) => {
  const r = sim.recipe(item);
  return (sim.stock[item] || 0) + (r?.makes ? Object.keys(FILLING[r.makes]).reduce((n, b) => n + (sim.stock[`${b} (${r.makes})`] || 0), 0) : 0);
};
export const lasts = (sim, id) => { const s = variant(id)?.state; return s === 'cooked' ? COOKED : s === 'preserved' ? PRESERVED : KEEPS[id] || (sim.recipe(id)?.heat ? COOKED : 6); };

// Every night some food goes off, faster in the heat. Rotten food nobody deals with slowly breaks down, feeding any garden plots.
export function spoil(sim) {
  const heat = Math.max(0.35, Math.min(1.6, (temperature(sim) + 4) / 18)), plots = sim.world.nodes.filter(n => n.farm);
  let lost = 0; const mousers = catHomes(sim);
  for (const [id, goods] of Object.entries(sim.stores || {})) for (const [item, n] of Object.entries({ ...goods })) {
    if (rotten(item)) {
      const k = Math.ceil(n / 4); change(sim, item, -k, id);
      for (const p of plots) p.amount = Math.min(p.max, p.amount + k * 0.5 / plots.length);
    } else if (sim.info(item).food) {
      const share = n * (1 - Math.exp(-heat / lasts(sim, item))) * (mousers.has(id) ? 1 - MOUSER : 1), k = Math.min(n, Math.floor(share) + (sim.r() < share % 1 ? 1 : 0));
      if (k) { change(sim, item, -k, id); change(sim, `${variant(item)?.base || item} (rotten)`, k, id); lost += k; }
    }
  }
  sim.spoilt = lost; sim.stats.rotted = (sim.stats.rotted || 0) + lost;
  if (lost >= 10 && sim.day - (sim.rotDay ?? -9) >= 3) { sim.rotDay = sim.day; sim.note('rot', `${lost} portions of food go rotten overnight.`); }
}
// Older saves had one kind of cooked food and one of preserved.
export function relabel(sim) {
  for (const [old, now] of [['grilled food', 'fish (cooked)'], ['preserved food', 'fish (preserved)']])
    for (const goods of [sim.stock, ...Object.values(sim.stores || {})]) if (goods[old]) { goods[now] = (goods[now] || 0) + goods[old]; delete goods[old]; }
}
