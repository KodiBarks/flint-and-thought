// Boats, best first: how much each one carries, how long a crossing takes, and what it burns on the way.
export const BOATS = {
  motorboat: { cargo: 40, time: 6, fuel: 'petrol' },
  'sailing ship': { cargo: 40, time: 14 },
  canoe: { cargo: 16, time: 26 },
};
export function bestBoat(sim) {
  const type = Object.keys(BOATS).find(t => sim.has(t) && (!BOATS[t].fuel || sim.stock[BOATS[t].fuel] > 0));
  return type ? { type, ...BOATS[type] } : null;
}
// Fuel for there and back, taken as they set off.
export function setOff(sim, boat) { if (boat.fuel) sim.add(boat.fuel, -1); return boat.type; }
// The boat somebody is out in now, or is sitting in on the far shore.
export const aboard = v => ['sail', 'cross', 'barter', 'raid'].includes(v.steps[0]?.do) ? v.steps[0].boat || 'canoe' : undefined;
export function about(id) {
  const b = BOATS[id]; if (!b) return [];
  const hours = Math.round(b.time / 6 * 2) / 2;
  return [`Crosses the sea in about ${hours} hour${hours === 1 ? '' : 's'}, with up to ${b.cargo} goods aboard`, ...(b.fuel ? [`Burns 1 ${b.fuel} on every trip`] : [])];
}
