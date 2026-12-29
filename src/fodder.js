// What the animals in a pen are given to eat. There is always water in the trough, but somebody has to bring the food.
import { rotten } from './food.js';
import { pens } from './animals.js';
import { claimed } from './tasks.js';

export const FEED_FULL = 24, PORTION = 100;   // how many portions a pen holds, and how much of an animal's hunger one of them stills
const LOW = 0.6, HERB = ['wild grain', 'berries', 'coconut'], SPARE = 1.5, KEEP = 6;
const kept = (sim, pen) => sim.animals.filter(a => a.tame && !a.owner && a.pen === pen.id && !a.rider);
export const feedLeft = pen => pen.feed ?? FEED_FULL / 2;
// The pen most in need of food, if any is running low.
export const unfed = sim => pens(sim).filter(p => feedLeft(p) < FEED_FULL * LOW && kept(sim, p).length).sort((a, b) => feedLeft(a) - feedLeft(b))[0] || null;
// Reeds make hay, which nobody else eats. People's own food is only shared when there's enough of it.
const hay = sim => Math.floor((sim.stock['plant fibre'] || 0) - Math.max(KEEP, claimed(sim, 'plant fibre')));
export const fodder = sim => [
  ...(hay(sim) > 0 ? [['plant fibre', hay(sim)]] : []),
  ...(sim.foodDays >= SPARE ? HERB.filter(i => sim.stock[i] >= 2 && !rotten(i)).map(i => [i, Math.floor(sim.stock[i] / 2)]) : []),
];
export function ration(sim, pen, most) {
  const hold = {}; let room = Math.min(most, Math.ceil(FEED_FULL - feedLeft(pen)));
  for (const [i, n] of fodder(sim)) { const k = Math.min(n, room); if (k > 0) { hold[i] = k; room -= k; } }
  return hold;
}
export const fill = (pen, hold) => { pen.feed = Math.min(FEED_FULL, feedLeft(pen) + Object.values(hold).reduce((a, b) => a + b, 0)); };
// For the page: how much is left, and what it's for.
export const penShown = (sim, s) => s.type === 'animal pen' ? { feed: Math.ceil(feedLeft(s)), feedMost: FEED_FULL, herd: kept(sim, s).length } : {};
