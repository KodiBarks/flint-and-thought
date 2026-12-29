import { tooHotFor } from './wardrobe.js';
// What everybody wears, holds and keeps by them. People see to this themselves from the village stores. The player, or somebody's own fear, can settle a slot differently, and that choice is then left alone.
export const SLOTS = [
  { key: 'hand', name: 'In hand', age: 6 }, { key: 'weapon', name: 'Weapon', age: 14 }, { key: 'shield', name: 'Shield', age: 14 }, { key: 'armour', name: 'Armour', age: 14 }, { key: 'clothing', name: 'Clothes', age: 3 },
  { key: 'carry', name: 'Carries with', age: 3 }, { key: 'container', name: 'Water from', age: 3 }, { key: 'fun', name: 'For fun', age: 3 },
];
export const PERSONAL = ['clothing', 'container', 'carry', 'fun'];
const DAY = 144, OWN_CHOICE = 2 * DAY;   // how long somebody who armed themselves keeps it up
const MAIN = { woodcutter: 'chop', miner: 'mine', hunter: 'hunt', fisher: 'fish', farmer: 'dig', herder: 'tame', toolmaker: 'cut' };
export const fits = (r, slot) => !!r && (slot === 'hand' ? r.kind === 'tool' && !!r.caps : slot === 'weapon' ? r.kind === 'weapon' || r.kind === 'tool' && !!r.arms : r.kind === slot);

// Everything in the stores that could be equipped, slot by slot.
export const rack = sim => Object.fromEntries(SLOTS.map(({ key }) => [key, sim.knownRecipes().filter(r => fits(r, key) && sim.stock[r.id] > 0).map(r => r.id)]));
// What is in their hand: the tool for the job they are on, one the player gave them, or the tool of their trade.
export function holding(sim, v) {
  const has = i => i && (v.inv[i] || v.gear.weapon === i) ? i : null;
  return has(v.hand) || has(v.picked?.hand?.item) || (MAIN[v.trade] && sim.holdsCap(v, MAIN[v.trade])?.item) || null;
}
// How much use is left in each tool, from 1 for a new one down to 0.
export const life = (sim, v) => Object.fromEntries(Object.entries(v.wear).filter(([i]) => v.inv[i] || v.gear.weapon === i).map(([i, n]) => [i, Math.max(0.01, +(1 - n / (26 * (1 + Math.max(1, ...Object.values(sim.recipe(i)?.caps || {}))))).toFixed(2))]));

// Has this slot been settled by somebody's choice? A choice lapses once the thing itself is worn out or gone.
export function chosen(sim, v, slot) {
  const p = v.picked?.[slot]; if (!p) return false;
  if (p.item !== 'none' && v.gear[slot] !== p.item || p.by === 'self' && sim.tickNo - p.tick > OWN_CHOICE) { delete v.picked[slot]; return false; }
  return true;
}
const putBack = (sim, v, slot) => { if (v.gear[slot]) sim.add(v.gear[slot], 1); delete v.gear[slot]; };
// Equips one thing from the stores, 'none' to put away what is there, or 'auto' to let them see to it themselves again. Says whether it could be done.
export function wield(sim, v, slot, item, by = 'you') {
  const s = SLOTS.find(s => s.key === slot); if (!s || v.away) return false;
  v.picked ||= {};
  if (item === 'auto') { delete v.picked[slot]; sim.equip(v); return true; }
  if (slot === 'hand') {
    if (item === 'none') { const i = holding(sim, v); delete v.picked.hand; v.hand = null; if (i && v.inv[i]) { delete v.inv[i]; delete v.wear[i]; sim.add(i, 1); } return true; }
    if (v.age < s.age || !fits(sim.recipe(item), slot)) return false;
    if (!v.inv[item]) { if (!sim.knows(item) || !(sim.stock[item] > 0)) return false; sim.add(item, -1); v.inv[item] = 1; v.wear[item] = 0; }
    v.hand = item;
  } else if (item === 'none') putBack(sim, v, slot);
  else {
    if (v.age < s.age || !fits(sim.recipe(item), slot)) return false;
    if (v.gear[slot] !== item) { if (!sim.knows(item) || !(sim.stock[item] > 0)) return false; sim.add(item, -1); putBack(sim, v, slot); v.gear[slot] = item; }
  }
  v.picked[slot] = { item, by, tick: sim.tickNo };
  return true;
}
// Everyday belongings: the best the stores hold, unless the slot has been settled otherwise.
export function dress(sim, v) {
  for (const slot of PERSONAL) {
    if (chosen(sim, v, slot) || v.age < 3 || slot === 'clothing' && !v.gear.clothing && v.packed) continue;
    const now = v.gear[slot] ? sim.recipe(v.gear[slot]).value || 1 : 0;
    const best = sim.knownRecipes().filter(r => r.kind === slot && sim.stock[r.id] && (r.value || 1) > now && !(slot === 'clothing' && tooHotFor(sim, r.id))).sort((a, b) => (b.value || 1) - (a.value || 1))[0];
    if (best) { sim.add(best.id, -1); putBack(sim, v, slot); v.gear[slot] = best.id; }
  }
}
// What somebody who is no fighter could take up to protect themselves: the best of each kind lying in the stores.
export function defences(sim, v) {
  if (v.age < 14 || v.away || ['soldier', 'guard'].includes(v.trade)) return [];
  return ['weapon', 'shield', 'armour'].filter(s => !v.gear[s]).map(s => sim.knownRecipes().filter(r => fits(r, s) && sim.stock[r.id] > (r.kind === 'tool' ? 1 : 0)).sort((a, b) => (b.arms || b.value || 0) - (a.arms || a.value || 0))[0]?.id).filter(Boolean);
}
// In a few words, for the AI that decides for them.
export const outfit = (sim, v) => [holding(sim, v), ...['weapon', 'shield', 'armour', 'clothing', 'carry'].map(s => v.gear[s])].filter((i, k, a) => i && a.indexOf(i) === k).join(', ');
