// Crossing the river. Wading is slow, tiring and cold, and the current sometimes knocks people over.
// Where many people wade, the village wants a bridge, once somebody has worked out how to build one.
import { soak } from './conditions.js';
import { idx, T, W } from './world.js';
import { temperature } from './climate.js';

const WADE = 3, RIDE = 2, SEA = 2, WANTED = 3, APART = 4, MOST = 4;   // ticks to wade a tile of river on foot or mounted, and of sea; crossings that earn a bridge; tiles between bridges; bridges per island
export const bridged = sim => new Set(sim.bridges.flatMap(b => b.tiles.map(([x, y]) => idx(x, y))));
export const inSea = (sim, x, y) => sim.world.tiles[idx(x, y)] === T.SHALLOW && !sim.structures.some(s => s.type === 'dock' && s.x === x && s.y === y);   // a dock keeps feet dry
export const inRiver = (sim, x, y) => sim.world.tiles[idx(x, y)] === T.RIVER && !sim.bridges.some(b => b.tiles.some(t => t[0] === x && t[1] === y));

// `s` is the walking step. `from` is the last tile before the water.
export function enter(sim, v, s, from) {
  if (inSea(sim, v.x, v.y)) { s.wade = SEA; return; }
  s.wade = v.ride ? RIDE : WADE; s.ford ||= { from, tiles: [] }; s.ford.tiles.push([v.x, v.y]);
}
// The chance of being knocked over: worse when the snow melts, for the young and the old, and with full arms.
export function risk(sim, v) {
  return 0.05 * (sim.season === 'Spring' ? 1.6 : 1) * (v.age < 14 || v.age > 60 ? 1.6 : 1) * (Object.values(v.bag || {}).some(n => n > 0) ? 1.3 : 1) * (v.ride ? 0.4 : 1);
}
// One tick in the water. True while they are still struggling across this stretch.
export function wading(sim, v, s) {
  if (--s.wade > 0) return true;
  const n = v.needs, cold = Math.max(0, 22 - temperature(sim));
  // The shallows are calm: tiring and chilly, but nobody is swept off their feet.
  if (inSea(sim, v.x, v.y)) { n.energy = Math.max(0, n.energy - 1); n.warmth = Math.max(0, (n.warmth ?? 80) - cold * 0.15); soak(v, 'wading in the sea'); return false; }
  n.energy = Math.max(0, n.energy - 3); n.warmth = Math.max(0, (n.warmth ?? 80) - cold * 0.6); v.soaked = sim.tickNo; soak(v, 'crossing the river', true);
  if (sim.r() < risk(sim, v)) {
    // The river hurts and robs people, but never kills by itself.
    v.health = Math.max(Math.min(v.health, 20), v.health - 8); n.warmth = Math.max(0, n.warmth - 15);
    const lost = [];
    for (const [i, k] of Object.entries(v.bag || {})) if (k > 0) { const gone = Math.ceil(k / 2); v.bag[i] -= gone; if (!v.bag[i]) delete v.bag[i]; lost.push(`${gone} ${i}`); }
    sim.note('river', `The river knocks ${v.name} over${lost.length ? ` and carries off ${lost.join(' and ')}` : ''}.`, [v.id]);
    sim.remember(v, `The river knocked me over${lost.length ? ` and took ${lost.join(' and ')}` : ''}`);
  }
  return false;
}
// Back on dry land. Crossings are counted by where they were made.
export function leave(sim, v, s) {
  const { from, tiles } = s.ford, key = tiles.map(t => t.join()).sort().join('|'); delete s.ford;
  if ((from[0] === v.x && from[1] === v.y) || !sim.dry(...from) || !sim.dry(v.x, v.y)) return;   // a bridge needs a bank at each end
  const f = sim.fords[key] ||= { n: 0 }; f.n++; f.tiles = tiles; f.ends = [from, [v.x, v.y]];
}
const clear = (sim, tiles) => !sim.bridges.some(b => b.tiles.some(([a, c]) => tiles.some(([x, y]) => Math.hypot(a - x, c - y) < APART)));

// Each night old crossings fade and the busiest one without a bridge is chosen.
export function planBridge(sim) {
  for (const k in sim.fords) if ((sim.fords[k].n *= 0.85) < 0.3) delete sim.fords[k];
  const best = sim.bridges.length < MOST && Object.values(sim.fords).filter(f => f.n >= WANTED && f.tiles.length <= 3 && clear(sim, f.tiles)).sort((a, b) => b.n - a.n)[0];
  sim.bridgePlan = best ? { tiles: best.tiles, ends: best.ends } : null;
}
// The narrowest place near the village, for a first bridge where nobody has worn a crossing yet.
function narrows(sim) {
  const { tiles } = sim.world, spots = [];
  tiles.forEach((t, i) => {
    if (t !== T.RIVER) return;
    const x = i % W, y = Math.floor(i / W);
    if (sim.world.nodes.some(n => !n.gone && n.x === x && n.y === y) || !clear(sim, [[x, y]])) return;
    for (const [a, b] of [[1, 0], [0, 1]]) if (sim.dry(x - a, y - b) && sim.dry(x + a, y + b)) spots.push({ tiles: [[x, y]], ends: [[x - a, y - b], [x + a, y + b]], d: Math.hypot(x - sim.home.x, y - sim.home.y) });
  });
  return spots.sort((a, b) => a.d - b.d)[0];
}
// Where a builder stands: the bank closer to them.
export const bank = (sim, v) => { const e = sim.bridgePlan?.ends; if (!e) return null; const [x, y] = [...e].sort((a, b) => Math.hypot(a[0] - v.x, a[1] - v.y) - Math.hypot(b[0] - v.x, b[1] - v.y))[0]; return { x, y }; };
export function raise(sim) {
  const p = sim.bridgePlan || narrows(sim); sim.bridgePlan = null; if (!p) return false;
  sim.bridges.push({ id: sim.nextId++, tiles: p.tiles, ends: p.ends });
  for (const k in sim.fords) if (!clear(sim, sim.fords[k].tiles)) delete sim.fords[k];
  return true;
}
