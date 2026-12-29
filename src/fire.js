// Fires need feeding. A campfire burns day and night while it has wood; a cookhouse, kiln, furnace or home hearth is only lit when somebody uses it.

export const BURNS = { stick: 18, log: 72 };   // how long each keeps a fire going, in ticks of ten minutes
const START = 48;                              // what a new fire is built with
export const FULL = 144;                       // a campfire holds up to a day's wood
export const LOW = 72;                         // below this, somebody should bring more
const LAST = 24;                               // four hours left: somebody drops everything and sees to it before it goes out
const NIGHT = 60, HOT = 18, RUBBING = 12, STRIKING = 2;

const hearth = (sim, s) => (sim.recipe(s.type)?.heat_out || 0) >= 1;
const steady = s => s.type === 'campfire';
export const lit = (sim, s) => steady(s) ? (s.fuel ?? START) > 0 : (s.hot || 0) > sim.tickNo;
export const wood = sim => Object.keys(BURNS).reduce((n, i) => n + Math.floor(sim.stock[i] || 0), 0);
// The same in sticks' worth of burning.
export const burns = sim => Math.floor(sim.stock.stick || 0) + Math.floor(sim.stock.log || 0) * BURNS.log / BURNS.stick;
// The last few sticks are kept for the campfire, so making things can't leave it with none.
export const kept = (sim, item) => item === 'stick' && (sim.stock.log || 0) < 2 && sim.structures.some(steady) ? 6 : 0;
export const fires = sim => sim.structures.filter(s => hearth(sim, s) && lit(sim, s));
// How far the warmth carries, in tiles. An open campfire warms a whole ring of people; walls keep most of a kiln's heat in.
export const reach = s => steady(s) ? 6 : 3;
// Is there a fire to use, or wood to make one with?
export const canHeat = (sim, place) => steady(place) && lit(sim, place) || wood(sim) > 0;
export const heated = sim => sim.structures.some(s => hearth(sim, s) && canHeat(sim, s));
export const striker = sim => sim.capAround('light');
// An ember from another fire lights a new one at once. Otherwise it's flint and iron, or a long time rubbing sticks.
export const lighting = (sim, place) => lit(sim, place) || fires(sim).length ? 0 : striker(sim) ? STRIKING : RUBBING;

// Which wood to bring. Logs last longest, so they go on when there are plenty, or when sticks are running short.
export function fuel(sim, ticks, most = 8) {
  const hold = {}, id = ticks >= BURNS.log && ((sim.stock.log || 0) > 6 || (sim.stock.log || 0) >= 1 && (sim.stock.stick || 0) < 10) ? 'log' : (sim.stock.stick || 0) >= 1 ? 'stick' : (sim.stock.log || 0) >= 1 ? 'log' : null;
  if (id) hold[id] = Math.min(most, Math.floor(sim.stock[id]), Math.max(1, Math.floor(ticks / BURNS[id])));
  return hold;
}
// Wood goes on, and the fire is lit if it wasn't.
export function stoke(sim, place, hold) {
  const t = Object.entries(hold || {}).reduce((n, [i, k]) => n + (BURNS[i] || 0) * k, 0);
  if (steady(place)) { if (t) { place.fuel = Math.min(FULL, Math.max(0, place.fuel ?? START) + t); delete place.out; } } else if (t) place.hot = sim.tickNo + HOT;
}
// Wood burns down. When it's gone, the fire goes out.
export function burnDown(sim) {
  for (const s of sim.structures) if (steady(s)) {
    s.fuel = Math.max(0, (s.fuel ?? START) - 1);
    if (!s.fuel && !s.out) { s.out = sim.tickNo; sim.note('fire', 'The campfire has burned out. It needs wood, and lighting again.', []); }
  }
}
// The steady fire that most needs seeing to, and how urgent that is.
export function hungry(sim) {
  const s = sim.structures.filter(steady).sort((a, b) => (a.fuel ?? START) - (b.fuel ?? START))[0], left = s && (s.fuel ?? START);
  if (!s || left >= LOW) return null;
  const dusk = sim.hour >= 18 && left < NIGHT;   // it wouldn't last until morning
  return { place: s, prio: left < LAST || dusk ? URGENT : 4.2 - left / LOW * 1.6 };
}
// Nothing matters more than having a fire: getting one going comes before all other work.
export const URGENT = 10;
export const fireless = sim => !sim.structures.some(s => steady(s) && lit(sim, s));
// What the page shows about each fire.
export const flame = (sim, s) => hearth(sim, s) ? { lit: lit(sim, s), reach: reach(s), wood: steady(s) ? Math.round((s.fuel ?? START) / 6) : undefined } : {};
