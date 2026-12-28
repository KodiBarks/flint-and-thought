// Roads grow where people actually walk. Trips between two places are counted, builders lay a road along
// the busiest routes, and grass slowly takes back any road nobody uses.
import { findPath, idx, W } from './world.js';
import { bridged } from './river.js';
import { residents, room, homeName } from './homes.js';

const LONG = 4, BUSY = 7, STRETCH = 6, JOIN = 5;
const LAND = { tree: 'the woods', rock: 'the stones', bush: 'the berry bushes', palm: 'the palms', reeds: 'the reeds', herb: 'the herbs', grain: 'the grain', latex: 'the rubber trees', shoal: 'the fishing spot', spring: 'the spring', oil: 'the oil seep', clay: 'the clay', sand: 'the sand', salt: 'the salt' };
const near = (a, x, y, d) => Math.abs(a.x - x) <= d && Math.abs(a.y - y) <= d;

// The place somebody is at, as something a road could lead to.
function placeAt(sim, x, y) {
  const s = sim.structures.find(s => near(s, x, y, 1)); if (s) return s;
  if (near(sim.home, x, y, 3)) return sim.home;
  return sim.world.nodes.find(n => n.type !== 'game' && !n.gone && near(n, x, y, 1));
}
function called(sim, p) {
  const s = sim.structures.find(s => s.x === p.x && s.y === p.y);
  if (s && room(sim, s)) { const v = residents(sim, s).sort((a, b) => b.age - a.age)[0]; return v ? (homeName(sim, s) ? `the ${homeName(sim, s)}` : `${v.name}'s home`) : `a ${s.type}`; }
  if (s) return `the ${s.type}`;
  if (near(sim.home, p.x, p.y, 0)) return 'the village centre';
  const n = sim.world.nodes.find(n => n.x === p.x && n.y === p.y && !n.gone); return n ? LAND[n.type] || `the ${n.type}` : 'the village';
}
export const isRoad = (sim, x, y) => !!sim.roads[idx(x, y)];
export function countTrip(sim, x0, y0, x1, y1, steps) {
  if (steps < LONG) return;
  const a = placeAt(sim, x0, y0), b = placeAt(sim, x1, y1); if (!a || !b || a === b) return;
  const key = [`${a.x},${a.y}`, `${b.x},${b.y}`].sort().join('|'); sim.trips[key] = (sim.trips[key] || 0) + 1;
}
const missing = (sim, tiles) => tiles.filter(([x, y]) => !isRoad(sim, x, y) && sim.dry(x, y));   // people wade where a road meets water

// Each night, old trips fade, unused roads wear away, and the busiest route without a road is chosen.
export function planRoads(sim) {
  for (const k in sim.trips) if ((sim.trips[k] *= 0.8) < 0.3) delete sim.trips[k];
  for (const k in sim.roads) { sim.roads[k] *= 0.88; if (sim.roads[k] < 0.4) delete sim.roads[k]; }
  sim.roadPlan = null;
  if (Object.keys(sim.roads).length > 40 + sim.villagers.length * 5) return;
  if (sim.roadPlan = link(sim)) return;   // a tile or two joins what's already there, so it comes first
  for (const [key] of Object.entries(sim.trips).filter(([, n]) => n >= BUSY).sort((a, b) => b[1] - a[1])) {
    const [a, b] = key.split('|').map(p => { const [x, y] = p.split(',').map(Number); return { x, y }; });
    const tiles = [[a.x, a.y], ...(findPath(sim.world.tiles, a.x, a.y, b.x, b.y, sim.roads, bridged(sim)) || [])], todo = missing(sim, tiles);
    if (tiles.length < LONG || tiles.length > 45 || !todo.length) continue;
    sim.roadPlan = { key, tiles, name: `${called(sim, a)} and ${called(sim, b)}` }; return;
  }
}
// Roads that end close to each other but don't meet are joined up by the shortest way between them.
function link(sim) {
  // Roads either side of a bridge already meet.
  const over = bridged(sim), left = new Set([...Object.keys(sim.roads).map(Number), ...over]), nets = [];
  while (left.size) {
    const net = [left.values().next().value]; left.delete(net[0]);
    for (const i of net) for (const j of [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W].map(d => i + d)) if (left.delete(j)) net.push(j);
    if (net.some(i => sim.roads[i])) nets.push(net.map(i => [i % W, Math.floor(i / W)]));
  }
  // Every pair of roads is tried, closest first, since the closest may have the river between them.
  const pairs = [];
  nets.forEach((a, n) => { for (const b of nets.slice(n + 1)) {
    let ends = null, gap = JOIN + 1;
    for (const p of a) for (const q of b) { const d = Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])); if (d < gap) { gap = d; ends = [p, q]; } }
    if (ends) pairs.push({ gap, ends });
  } });
  for (const { ends: [p, q] } of pairs.sort((a, b) => a.gap - b.gap)) {
    const tiles = [p, ...(findPath(sim.world.tiles, ...p, ...q, sim.roads, over) || [])];
    // A road can only cross the river on a bridge.
    if (tiles.length <= JOIN + 3 && tiles.every(([x, y]) => sim.dry(x, y) || over.has(idx(x, y))) && missing(sim, tiles).length) return { key: 'link', join: true, tiles, name: 'two roads' };
  }
  return null;
}
// The next stretch to lay, starting from whichever end is closer.
export function nextStretch(sim, v) {
  const todo = sim.roadPlan ? missing(sim, sim.roadPlan.tiles) : [], d = ([x, y]) => Math.hypot(x - v.x, y - v.y);
  if (todo.length && d(todo.at(-1)) < d(todo[0])) todo.reverse();
  return todo.slice(0, STRETCH);
}
export function lay(sim, v, [x, y]) {
  sim.roads[idx(x, y)] = 8;
  const p = sim.roadPlan; if (!p || missing(sim, p.tiles).length) return;
  sim.roadPlan = null; sim.note('build', p.join ? `${v.name} joins two roads together.` : `${v.name} finishes a road between ${p.name}.`, [v.id]); sim.remember(v, p.join ? 'I joined two of our roads together' : `I finished the road between ${p.name}`);
}
export const wear = (sim, x, y) => { const k = idx(x, y); if (sim.roads[k]) sim.roads[k] = Math.min(12, sim.roads[k] + 0.5); };
export const roadList = sim => Object.keys(sim.roads).map(k => [k % W, Math.floor(k / W)]);
