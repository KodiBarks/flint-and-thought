// Roads grow where people actually walk. Trips between two places are counted, builders lay a road along
// the busiest routes, and grass slowly takes back any road nobody uses.
import { BOATS, dockOf } from './boats.js';
import { findPath, idx, W } from './world.js';
import { bridged } from './river.js';
import { residents, room, homeName } from './homes.js';

const LONG = 4, BUSY = 7, STRETCH = 6, JOIN = 5;
const LAND = { tree: 'the woods', rock: 'the stones', bush: 'the berry bushes', palm: 'the palms', reeds: 'the reeds', herb: 'the herbs', grain: 'the grain', latex: 'the rubber trees', gold: 'the gold gravel', jade: 'the jade', bamboo: 'the bamboo', cotton: 'the cotton', hive: 'the hives', spice: 'the spice bushes', oyster: 'the oyster beds', shoal: 'the fishing spot', spring: 'the spring', oil: 'the oil seep', clay: 'the clay', sand: 'the sand', salt: 'the salt' };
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
// The ground inside each animal pen, three tiles each way. Roads stop at the fence or go round it.
export const fields = sim => new Set(sim.structures.filter(s => s.type === 'animal pen').flatMap(s => [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => idx(s.x + a, s.y + b)))));
const SIDES = [1, -1, W, -W], ROUND = [...SIDES, W + 1, W - 1, 1 - W, -1 - W];
// A road that runs through a building goes all the way round it instead. One that only leads there stops at the door.
const buildings = sim => sim.structures.filter(s => !['animal pen', 'garden plot', 'dock'].includes(s.type) && !(BOATS[s.type] && dockOf(sim)));
const ring = (sim, s, shut) => ROUND.map(d => idx(s.x, s.y) + d).filter(i => { const x = i % W, y = Math.floor(i / W); return Math.abs(x - s.x) < 2 && !shut.has(i) && sim.dry(x, y) && !sim.world.nodes.some(n => !n.gone && n.type !== 'game' && n.x === x && n.y === y); });
const CLOCK = [-W, 1 - W, 1, W + 1, W, W - 1, -1, -1 - W];
function through(sim, s) {
  const at = idx(s.x, s.y), on = CLOCK.map(d => !!sim.roads[at + d]);
  return !!sim.roads[at] && (on.filter((r, i) => r && !on[(i + 7) % 8]).length > 1 || on.filter(Boolean).length > 5);
}
export function surround(sim, nightly) {
  const shut = fields(sim);
  for (const s of buildings(sim)) { const n = sim.roads[idx(s.x, s.y)]; if (through(sim, s)) for (const i of ring(sim, s, shut)) sim.roads[i] = nightly ? Math.max(sim.roads[i] || 0, n) : sim.roads[i] || n; }
}
// A road that stops just short of a bridge runs on to the bank, so it meets the planks.
export function toBridges(sim) {
  const shut = fields(sim), over = bridged(sim);
  for (const [x, y] of sim.bridges.flatMap(b => b.ends)) {
    if (isRoad(sim, x, y) || !sim.dry(x, y) || shut.has(idx(x, y))) continue;
    const near = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (isRoad(sim, x + a, y + b)) near.push([x + a, y + b]);
    const ways = near.map(([a, b]) => findPath(sim.world.tiles, x, y, a, b, sim.roads, over, shut)).filter(w => w && w.length <= 3 && w.every(([a, b]) => sim.dry(a, b) && !shut.has(idx(a, b)))).sort((a, b) => a.length - b.length);
    if (ways.length) { const end = ways[0].at(-1), n = sim.roads[idx(...end)]; for (const [a, b] of [[x, y], ...ways[0]]) sim.roads[idx(a, b)] ||= n; }
  }
}
export function tidyRoads(sim) { clearFields(sim); surround(sim); toBridges(sim); fillIn(sim); trim(sim); }
// Two routes a tile apart leave a fat block of road. Its spare corner is taken up, so one road is left.
// Filled squares, the village centre, the ground round buildings and the way onto a bridge stay as they are.
export function trim(sim) {
  const on = i => !!sim.roads[i], sides = i => SIDES.filter(d => on(i + d)).length, ends = new Set(sim.bridges.flatMap(b => b.ends.map(e => idx(...e)))), built = buildings(sim);
  for (const k of Object.keys(sim.roads)) {
    const i = +k, x = i % W, y = Math.floor(i / W); if (sides(i) !== 2 || ends.has(i) || near(sim.home, x, y, 2) || built.some(s => near(s, x, y, 1))) continue;
    const a = [1, -1].find(d => on(i + d)), b = [W, -W].find(d => on(i + d)); if (!a || !b || !on(i + a + b) || sides(i + a + b) === 4) continue;
    // Any road that met this corner diagonally must still touch what is left.
    const left = ROUND.map(d => i + d).filter(on), met = [left[0]], touch = (p, q) => Math.abs(p % W - q % W) < 2 && Math.abs(Math.floor(p / W) - Math.floor(q / W)) < 2;
    for (const p of met) for (const q of left) if (!met.includes(q) && touch(p, q)) met.push(q);
    if (met.length === left.length) delete sim.roads[i];
  }
}
// Ground with a road on all four sides becomes part of it.
export function fillIn(sim) {
  const shut = fields(sim);
  for (const k of Object.keys(sim.roads)) { const i = +k + 1; if (!sim.roads[i] && !shut.has(i) && SIDES.every(d => sim.roads[i + d]) && sim.dry(i % W, Math.floor(i / W))) sim.roads[i] = 8; }
}
// A road that ran under a field is taken up, and laid round the outside instead.
export function clearFields(sim) {
  const shut = fields(sim), gone = [...shut].filter(i => sim.roads[i]); if (!gone.length) return;
  for (const i of gone) delete sim.roads[i];
  const at = i => [i % W, Math.floor(i / W)], over = bridged(sim), ends = [...new Set(gone.flatMap(i => ROUND.map(d => i + d)))].filter(i => sim.roads[i]);
  for (const e of ends.slice(1)) {
    const way = findPath(sim.world.tiles, ...at(ends[0]), ...at(e), sim.roads, over, shut);
    if (way && way.length <= 14 && way.every(([x, y]) => !shut.has(idx(x, y)) && (sim.dry(x, y) || over.has(idx(x, y))))) for (const [x, y] of way) if (sim.dry(x, y)) sim.roads[idx(x, y)] ||= 8;
  }
  sim.roadPlan = null;
}
const missing = (sim, tiles, shut = fields(sim)) => tiles.filter(([x, y]) => !isRoad(sim, x, y) && sim.dry(x, y) && !shut.has(idx(x, y)));   // people wade where a road meets water

// Each night, old trips fade, unused roads wear away, and the busiest route without a road is chosen.
export function planRoads(sim) {
  for (const k in sim.trips) if ((sim.trips[k] *= 0.8) < 0.3) delete sim.trips[k];
  for (const k in sim.roads) { sim.roads[k] *= 0.88; if (sim.roads[k] < 0.4) delete sim.roads[k]; }
  surround(sim, true); fillIn(sim); trim(sim); sim.roadPlan = null;
  const shut = fields(sim), extra = new Set(buildings(sim).filter(s => through(sim, s)).flatMap(s => ring(sim, s, shut))).size;
  if (Object.keys(sim.roads).length - extra > 40 + sim.villagers.length * 5) return;
  if (sim.roadPlan = link(sim)) return;   // a tile or two joins what's already there, so it comes first
  toBridges(sim);
  for (const [key] of Object.entries(sim.trips).filter(([, n]) => n >= BUSY).sort((a, b) => b[1] - a[1])) {
    const [a, b] = key.split('|').map(p => { const [x, y] = p.split(',').map(Number); return { x, y }; });
    const tiles = [[a.x, a.y], ...(findPath(sim.world.tiles, a.x, a.y, b.x, b.y, sim.roads, bridged(sim), fields(sim)) || [])], todo = missing(sim, tiles);
    if (tiles.length < LONG || tiles.length > 45 || !todo.length) continue;
    sim.roadPlan = { key, tiles, name: `${called(sim, a)} and ${called(sim, b)}` }; return;
  }
}
// The rest of somebody's walk, as only the squares where it turns and the one where it ends.
export function route(v) {
  const s = v.steps[0], p = s?.do === 'walk' && !v.away ? s.path : []; if (!p.length) return undefined;
  const all = [[v.x, v.y], ...p]; return all.slice(1).filter(([x, y], i) => { const [a, b] = all[i], n = all[i + 2]; return !n || n[0] - x !== x - a || n[1] - y !== y - b; });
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
    const tiles = [p, ...(findPath(sim.world.tiles, ...p, ...q, sim.roads, over, fields(sim)) || [])];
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
  sim.roads[idx(x, y)] = 8; surround(sim); fillIn(sim);
  const p = sim.roadPlan; if (!p || missing(sim, p.tiles).length) return;
  sim.roadPlan = null; sim.note('build', p.join ? `${v.name} joins two roads together.` : `${v.name} finishes a road between ${p.name}.`, [v.id]); sim.remember(v, p.join ? 'I joined two of our roads together' : `I finished the road between ${p.name}`);
}
export const wear = (sim, x, y) => { const k = idx(x, y); if (sim.roads[k]) sim.roads[k] = Math.min(12, sim.roads[k] + 0.5); };
// What the map shows: paved right under a building with road round it, and stopping at the door of any other.
export const roadList = sim => { const built = new Set(buildings(sim).filter(s => !through(sim, s) && SIDES.filter(d => sim.roads[idx(s.x, s.y) + d]).length < 3).map(s => idx(s.x, s.y))); return Object.keys(sim.roads).filter(k => !built.has(+k)).map(k => [k % W, Math.floor(k / W)]); };
