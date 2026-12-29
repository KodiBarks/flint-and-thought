// Boats, best first: how much each one carries, how long a crossing takes, and what it burns on the way.
export const BOATS = {
  motorboat: { cargo: 40, time: 6, fuel: 'petrol' },
  'sailing ship': { cargo: 40, time: 14 },
  canoe: { cargo: 16, time: 26 },
};
export const dockOf = sim => sim.structures.find(s => s.type === 'dock') || null;
// Whoever has a boat sees at once that it needs somewhere to lie. They still have to build it.
export function wantDock(sim) {
  const boat = !sim.knows('dock') && sim.port() && Object.keys(BOATS).reverse().find(t => sim.knows(t)); if (!boat) return;
  sim.grant(sim.villagers.find(v => v.age >= 14 && v.name === sim.discoveries?.[boat]?.by), 'dock', boat, 'sees that boats need a dock to lie at');
}
export function bestBoat(sim) {
  const type = Object.keys(BOATS).find(t => sim.has(t) && (!BOATS[t].fuel || sim.stock[BOATS[t].fuel] > 0));
  return type ? { type, ...BOATS[type] } : null;
}
// The best boat that isn't out at sea already. People who left together share one.
export function freeBoat(sim) {
  const crews = {}; for (const v of sim.villagers) { const s = v.steps.find(s => s.boat); if (s) (crews[s.boat] ||= new Set()).add(s.settle ? `s${s.settle}` : v.job === 'voyage' ? v.id : 'raid'); }
  const type = Object.keys(BOATS).find(t => sim.structures.filter(s => s.type === t).length > (crews[t]?.size || 0) && (!BOATS[t].fuel || sim.stock[BOATS[t].fuel] > 0));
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
