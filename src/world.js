// Island generation and pathfinding.
export const W = 72, H = 50;
export const T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6, RIVER: 7 };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(r, cells) {
  const g = Array.from({ length: (cells + 2) * (cells + 2) }, r), s = t => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), a = s(x - i), b = s(y - j);
    const at = (p, q) => g[q * (cells + 2) + p];
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}

export const idx = (x, y) => y * W + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const walkable = t => t !== T.DEEP;

// Dug out of the ground, so once it's gone it's gone.
export const MINED = new Set(['rock', 'clay', 'sand', 'salt', 'limestone', 'copper', 'tin', 'sulphur', 'saltpetre', 'iron', 'coal', 'lodestone', 'oil', 'flint', 'chunk', 'gold', 'jade']);
// Each deposit: [terrain list, how many, amount, regrowth per day for things that grow]
export const FARM_REGROW = 9;
export const NODES = {
  tree: [[T.FOREST], 70, 14, 1.5], rock: [[T.HILL, T.GRASS], 16, 40, 0], bush: [[T.GRASS, T.FOREST], 28, 10, 2.5],
  palm: [[T.SAND], 14, 8, 1.5], reeds: [[T.GRASS], 14, 14, 3, 'river'], herb: [[T.GRASS, T.FOREST], 9, 8, 1.5],
  grain: [[T.GRASS], 9, 12, 2], latex: [[T.FOREST], 6, 10, 1.5], clay: [[T.GRASS, T.SAND], 7, 80, 0, 'river'],
  sand: [[T.SAND], 6, 150, 0], salt: [[T.SAND], 5, 160, 0], shoal: [[T.SHALLOW], 14, 12, 3.5], game: [[T.FOREST, T.GRASS], 13, 10, 5],
  limestone: [[T.HILL], 4, 90, 0], copper: [[T.HILL, T.MOUNTAIN], 5, 90, 0], tin: [[T.HILL, T.MOUNTAIN], 4, 70, 0],
  sulphur: [[T.MOUNTAIN], 3, 60, 0], saltpetre: [[T.MOUNTAIN, T.HILL], 3, 60, 0], iron: [[T.MOUNTAIN], 5, 120, 0],
  coal: [[T.MOUNTAIN, T.HILL], 4, 120, 0], lodestone: [[T.MOUNTAIN], 2, 50, 0],
  oil: [[T.SAND, T.GRASS], 3, 400, 0],
  gold: [[T.GRASS, T.SAND, T.FOREST, T.HILL], 6, 60, 0, 'river'], jade: [[T.HILL, T.MOUNTAIN], 4, 60, 0],
  bamboo: [[T.GRASS, T.FOREST], 10, 16, 3], cotton: [[T.GRASS], 9, 12, 2.5], hive: [[T.FOREST], 7, 8, 1.5],
  spice: [[T.FOREST, T.GRASS], 6, 8, 1.2], oyster: [[T.SHALLOW], 8, 8, 1],
  flint: [[T.HILL, T.SAND], 6, 30, 0], chunk: [[T.HILL, T.GRASS], 4, 6, 0],
};
// Found on one island only, and only where they're asked for.
export const RARE = new Set(['gold', 'jade', 'bamboo', 'cotton', 'hive', 'spice', 'oyster']);
// Flint and lumps of iron lie about on the surface. They're put down last, so islands made before there were any can have them too.
const LOOSE = ['flint', 'chunk'];
export function strew(world, taken = []) {
  const r = rng(world.seed ^ 0x5f1e), dist = flood(world.tiles, world.home.x, world.home.y);
  for (const type of LOOSE) {
    if (world.nodes.some(n => n.type === type)) continue;
    const [terrain, count, amount, regrow] = NODES[type], full = new Set(world.nodes.map(n => idx(n.x, n.y))), free = [];
    for (let i = 0; i < W * H; i++) { const x = i % W, y = Math.floor(i / W); if (terrain.includes(world.tiles[i]) && dist[i] >= 0 && !full.has(i) && Math.hypot(x - world.home.x, y - world.home.y) > 5 && !taken.some(s => Math.abs(s.x - x) < 2 && Math.abs(s.y - y) < 2)) free.push(i); }
    free.sort((a, b) => dist[a] - dist[b]);
    // Two of each lie within easy reach.
    for (let k = 0; k < count && free.length; k++) { const [i] = free.splice(Math.floor(r() * (k < 2 ? Math.min(20, free.length) : free.length)), 1); world.nodes.push({ id: world.nodes.length, type, x: i % W, y: Math.floor(i / W), amount, max: amount, regrow }); }
  }
  return world;
}

// `lacks` names deposits this island doesn't have, and `has` the rare ones it does. A `big` one has far more land, with everything spread
// across it. On a `scarce` one there's only that share of most things, though the sea is as full of fish as anywhere.
const PLENTY = { shoal: 1.6, palm: 1, reeds: 1, bush: 0.8, game: 0.8, grain: 0.8, herb: 0.7 }, BASICS = ['tree', 'rock', 'bush', 'reeds', 'grain', 'shoal', 'game'];
export function makeWorld(seed, lacks = [], shape = {}) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const w = tryWorld(seed + attempt * 7919, lacks, shape);
    if (w) return w;
  }
  throw new Error('Could not raise an island from that seed');
}

function tryWorld(seed, lacks, { has = [], big = false, scarce = 0 } = {}) {
  const r = rng(seed), n1 = noise(r, 4), n2 = noise(r, 9), n3 = noise(r, 18), f1 = noise(r, 8);
  const tiles = new Array(W * H).fill(0), elev = new Array(W * H);
  let peak = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, dx = (u - 0.5) * 2, dy = (v - 0.5) * 2, d = Math.sqrt(dx * dx + dy * dy);
    const n = n1(u, v) * 0.55 + n2(u, v) * 0.3 + n3(u, v) * 0.15;
    const e = n * 0.75 + (big ? 0.82 : 0.62) - d * 0.98 - (Math.max(Math.abs(dx), Math.abs(dy)) > 0.9 ? 0.5 : 0);
    const i = idx(x, y);
    elev[i] = e; if (e > elev[peak]) peak = i;
  }
  const top = elev[peak];
  for (let i = 0; i < W * H; i++) {
    const e = elev[i], fr = f1((i % W) / W, Math.floor(i / W) / H);
    tiles[i] = e < 0.2 ? T.DEEP : e < 0.27 ? T.SHALLOW : e < 0.33 ? T.SAND : e > top - 0.13 ? T.MOUNTAIN : e > top - 0.24 ? T.HILL : fr > 0.52 ? T.FOREST : T.GRASS;
  }
  // A river wanders downhill from the peak.
  let x = peak % W, y = Math.floor(peak / W);
  const seen = new Set(), river = [];
  for (let k = 0; k < 160; k++) {
    const i = idx(x, y); seen.add(i);
    if (tiles[i] === T.SHALLOW || tiles[i] === T.DEEP) break;
    if (k > 4) { tiles[i] = T.RIVER; river.push([x, y]); }
    let best = null, bv = Infinity;
    for (const [a, b] of DIRS.slice(0, 4)) {
      if (!inside(x + a, y + b) || seen.has(idx(x + a, y + b))) continue;
      const v = elev[idx(x + a, y + b)] + r() * 0.02;
      if (v < bv) { bv = v; best = [x + a, y + b]; }
    }
    if (!best) return null;
    [x, y] = best;
  }
  if (river.length < 9) return null;
  // Settle on grassland near the river's middle.
  const [mx, my] = river[Math.floor(river.length * 0.6)];
  let home = null, hb = Infinity;
  for (let yy = 3; yy < H - 3; yy++) for (let xx = 3; xx < W - 3; xx++) {
    if (tiles[idx(xx, yy)] !== T.GRASS && tiles[idx(xx, yy)] !== T.FOREST) continue;
    const near = Math.min(...river.map(([a, b]) => Math.hypot(a - xx, b - yy)));
    if (near < 4) continue;
    const s = Math.hypot(mx - xx, my - yy) + near;
    if (s < hb) { hb = s; home = { x: xx, y: yy }; }
  }
  if (!home) return null;
  for (let yy = -4; yy <= 4; yy++) for (let xx = -5; xx <= 5; xx++) {
    const i = inside(home.x + xx, home.y + yy) ? idx(home.x + xx, home.y + yy) : -1;
    if (i >= 0 && [T.FOREST, T.HILL].includes(tiles[i])) tiles[i] = T.GRASS;
  }
  const dist = flood(tiles, home.x, home.y);
  if (dist.filter(d => d >= 0).length < 900) return null;

  const nodes = [], used = new Set();
  const nearRiver = (a, b) => river.some(([p, q]) => Math.abs(p - a) + Math.abs(q - b) <= 3);
  for (const [type, [terr, count, amount, regrow, where]] of Object.entries(NODES)) {
    if (lacks.includes(type) || LOOSE.includes(type) || RARE.has(type) && !has.includes(type)) continue;
    const many = Math.max(2, Math.round(count * (scarce && !has.includes(type) ? PLENTY[type] ?? scarce : big ? 1.4 : 1)));
    let spots = [];
    for (let i = 0; i < W * H; i++) {
      const a = i % W, b = Math.floor(i / W);
      if (terr.includes(tiles[i]) && dist[i] >= 0 && !used.has(i) && Math.hypot(a - home.x, b - home.y) > 5 && (!where || nearRiver(a, b))) spots.push(i);
    }
    if (spots.length < 2) return null;
    // Some of everything lies within reach; the rest is scattered.
    spots.sort((a, b) => dist[a] - dist[b]);
    const pick = [];
    for (let k = 0; k < many && spots.length; k++) {
      const p = big && (k || !BASICS.includes(type)) ? Math.floor((0.15 + r() * 0.85) * spots.length) : k < 2 ? Math.floor(r() * Math.min(12, spots.length)) : Math.floor(r() * spots.length);
      pick.push(spots.splice(p, 1)[0]);
    }
    for (const i of pick) { used.add(i); nodes.push({ id: nodes.length, type, x: i % W, y: Math.floor(i / W), amount, max: amount, regrow }); }
  }
  const [sx, sy] = river.reduce((a, b) => Math.hypot(a[0] - home.x, a[1] - home.y) < Math.hypot(b[0] - home.x, b[1] - home.y) ? a : b);
  nodes.push({ id: nodes.length, type: 'spring', x: sx, y: sy, amount: 999, max: 999, regrow: 999 });
  return strew({ seed, tiles, nodes, home, own: true });
}

export function flood(tiles, x, y) {
  const d = new Array(W * H).fill(-1), q = [idx(x, y)];
  d[q[0]] = 0;
  for (let k = 0; k < q.length; k++) {
    const i = q[k], a = i % W, b = Math.floor(i / W);
    for (const [p, s] of DIRS) if (inside(a + p, b + s)) {
      const j = idx(a + p, b + s);
      if (d[j] < 0 && walkable(tiles[j])) { d[j] = d[i] + 1; q.push(j); }
    }
  }
  return d;
}

// How far every tile is from this one for somebody on foot, counting a plain tile as 2 and a road, which is twice as quick, as 1.
// Wading a tile of river or sea is as bad as walking several.
const PLAIN = 2, RIVER_COST = 12, SEA_COST = 18;
// Climbing is hard going too, unless there's a road.
const FIELD_COST = 16;   // climbing two fences and minding the animals, so only those with business there go in
const HILL_COST = 4, MOUNTAIN_COST = 6;
export const climb = t => t === T.MOUNTAIN ? 1 : t === T.HILL ? 0.5 : 0;   // extra time on each tile
const toll = (tiles, i, bridges, roads, fields) => fields?.has(i) ? FIELD_COST : roads?.[i] ? 1 : tiles[i] === T.MOUNTAIN ? MOUNTAIN_COST : tiles[i] === T.HILL ? HILL_COST : tiles[i] === T.SHALLOW ? SEA_COST : tiles[i] === T.RIVER && !bridges?.has(i) ? RIVER_COST : PLAIN;
// The same numbers for the map's movement layer, with open ground as 1.
export const EFFORT = { road: 1 / PLAIN, plain: 1, hill: HILL_COST / PLAIN, mountain: MOUNTAIN_COST / PLAIN, river: RIVER_COST / PLAIN, sea: SEA_COST / PLAIN };
export function costs(tiles, x, y, bridges, roads, fields) {
  const d = new Array(W * H).fill(-1), done = new Uint8Array(W * H), rows = [[idx(x, y)]];
  d[idx(x, y)] = 0;
  for (let c = 0; c < rows.length; c++) for (const i of rows[c] || []) {
    if (done[i]) continue; done[i] = 1;
    const a = i % W, b = Math.floor(i / W), next = c + toll(tiles, i, bridges, roads, fields);
    for (const [p, s] of DIRS) if (inside(a + p, b + s)) {
      const j = idx(a + p, b + s);
      if (walkable(tiles[j]) && !done[j] && (d[j] < 0 || next < d[j])) { d[j] = next; (rows[next] ||= []).push(j); }
    }
  }
  return d;
}

// People take the quickest way, so they follow roads where that helps. They go round a river, or to a bridge, unless that is much further.
export function findPath(tiles, x0, y0, x1, y1, roads, bridges, fields) {
  if (x0 === x1 && y0 === y1) return [];
  const d = costs(tiles, x1, y1, bridges, roads, fields);
  if (d[idx(x0, y0)] < 0) return null;
  const path = [], wet = i => tiles[i] === T.RIVER && !bridges?.has(i);
  let x = x0, y = y0;
  while (x !== x1 || y !== y1) {
    let best = null, bv = Infinity;
    for (const [a, b] of DIRS) if (inside(x + a, y + b)) {
      const i = idx(x + a, y + b), v = d[i];
      if (v < 0) continue;
      const score = v + toll(tiles, i, bridges, roads, fields) + (a && b ? 0.1 : 0) + Math.hypot(x + a - x1, y + b - y1) * 0.001;
      if (score < bv) { bv = score; best = [x + a, y + b]; }
    }
    [x, y] = best; path.push(best);
  }
  // Something in the river, such as the spring, is reached from the bank.
  while (path.length && wet(idx(...path.at(-1)))) path.pop();
  return path;
}
