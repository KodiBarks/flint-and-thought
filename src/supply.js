// How much of a thing the village needs. Something nobody has a use for is only worth a small sample,
// and a pile of it is a question for the thinkers: what could this be good for?
import { metPeers } from './facing.js';
import { RAW } from './items.js';
import { choices, inHand, rotten } from './food.js';

// Eating, drinking, wearing and working with a thing all count, as does making something else from it.
export function useful(sim, item) {
  if (RAW[item] ? RAW[item].food || item === 'water' : sim.recipe(item)?.kind !== 'material') return true;
  return sim.knownRecipes().some(r => r.needs.some(n => choices(r, n).includes(item)));
}
const wantedAbroad = (sim, item) => !!(RAW[item] && metPeers(sim).some(p => !p.local(item)));
// How many to keep in store when nothing in particular calls for more.
export function goal(sim, item) {
  const pop = sim.villagers.length, abroad = wantedAbroad(sim, item) ? 18 : 0;
  if (RAW[item]?.food) return 12 + pop * 2;
  if (RAW[item]) return (useful(sim, item) ? 5 + Math.ceil(pop / 3) : 5) + abroad;
  const r = sim.recipe(item);
  return r?.kind === 'food' ? pop * 3 : r?.kind === 'money' ? 30 : r?.kind === 'ammo' ? 12 : r?.kind === 'bandage' ? 8 : r?.kind === 'material' ? (useful(sim, item) ? 4 : 1) : Math.max(3, Math.ceil(pop / 4));
}
export const plenty = (sim, item) => inHand(sim, item) >= goal(sim, item);
// Things piling up that nobody has found a use for, biggest pile first.
export const idle = sim => Object.entries(sim.stock).filter(([i, n]) => n >= 8 && !rotten(i) && !useful(sim, i) && !wantedAbroad(sim, i)).sort((a, b) => b[1] - a[1]).map(([i]) => i);
