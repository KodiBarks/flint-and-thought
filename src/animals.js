// Herds: wild animals that roam, are hunted, tamed, bred, milked, shorn and ridden.
import { heft } from './stores.js';
import { T, W, H, idx } from './world.js';
import { content, yields } from './critters.js';

export const SPECIES = {
  deer:  { cap: 16, size: 1.1, hunt: true },
  boar:  { cap: 9, size: 1.2, hunt: true, tame: true },
  goat:  { cap: 10, size: 0.9, hunt: true, tame: true, gives: 'dairy' },
  sheep: { cap: 10, size: 0.9, hunt: true, tame: true, gives: 'fleece' },
  fowl:  { cap: 12, size: 0.6, hunt: true, tame: true, gives: 'nest' },
  horse: { cap: 8, size: 1.5, tame: true },
  // Never hunted or penned: they make friends with one person instead. See pets.js.
  dog:   { cap: 3, size: 0.7, pet: true },
  cat:   { cap: 3, size: 0.5, pet: true },
};
export const PEN_ROOM = 6;
const LAND = [T.GRASS, T.FOREST, T.HILL, T.SAND];
const onLand = (sim, x, y) => x >= 0 && y >= 0 && x < W && y < H && LAND.includes(sim.world.tiles[idx(x, y)]);

export function spawnHerds(sim) {
  sim.animals = [];
  const grounds = sim.world.nodes.filter(n => n.type === 'game');
  for (const [kind, s] of Object.entries(SPECIES)) if (!s.pet) for (let i = 0; i < s.cap * 0.7; i++) addWild(sim, kind, sim.pick(grounds));
}
function addWild(sim, kind, at) { sim.animals.push({ id: sim.nextId++, kind, x: at.x, y: at.y, tame: false }); }

export const wild = (sim, test) => sim.animals.filter(a => !a.tame && !a.follow && !(a.held > sim.tickNo) && test(SPECIES[a.kind], a));
export const herd = (sim, kind) => sim.animals.filter(a => a.tame && !a.owner && (!kind || a.kind === kind));
export const pens = sim => sim.structures.filter(s => s.type === 'animal pen');
export const nearest = (v, list) => list.slice().sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];

export function roam(sim) {
  for (const a of sim.animals) {
    if (SPECIES[a.kind].pet) continue;
    if (a.follow) {
      const v = sim.v(a.follow);
      if (v?.job?.startsWith('tame')) { a.x = v.x; a.y = v.y; continue; }
      a.follow = 0;   // the lead was dropped
    }
    if (a.asleep || a.busy) continue;   // resting, or seeing to something it needs
    if (a.held > sim.tickNo || sim.r() > (a.tame ? 0.08 : 0.2)) continue;
    const x = a.x + Math.round(sim.rand(-1, 1)), y = a.y + Math.round(sim.rand(-1, 1));
    const pen = a.tame && sim.structures.find(s => s.id === a.pen);
    if (onLand(sim, x, y) && (!pen || Math.hypot(x - pen.x, y - pen.y) < 1.8)) { a.x = x; a.y = y; }
  }
}
// The species the village has most use for next.
export function tameTarget(sim) {
  const pop = sim.villagers.length;
  // Horses graze outside, so they need no pen space.
  const full = herd(sim).filter(a => a.kind !== 'horse').length >= pens(sim).length * PEN_ROOM;
  return Object.entries(SPECIES).filter(([k, s]) => s.tame && (k === 'horse' ? sim.capAround('ride') : !full))
    .map(([k]) => ({ k, short: (k === 'horse' ? Math.ceil(pop / 4) : 3) - herd(sim, k).length }))
    .filter(o => o.short > 0 && wild(sim, (_, a) => a.kind === o.k).length).sort((a, b) => b.short - a.short)[0]?.k || null;
}
// Milk, wool and eggs come from pseudo-deposits at the pen, sized by the herd.
export function refreshPens(sim) {
  const pen = pens(sim)[0];
  if (!pen) return;
  for (const [kind, s] of Object.entries(SPECIES)) if (s.gives) {
    let n = sim.world.nodes.find(n => n.type === s.gives);
    const count = herd(sim, kind).length, most = herd(sim, kind).reduce((n, a) => n + yields(a), 0);
    if (!n && count) { n = { id: sim.world.nodes.length, type: s.gives, x: pen.x, y: pen.y, amount: 2, max: 0, regrow: 0 }; sim.world.nodes.push(n); }
    if (n) { n.max = Math.round(most * 5); n.regrow = Math.round(most * 40) / 10; }
  }
  sim._local = null;
}
export function breed(sim) {
  for (const [kind, s] of Object.entries(SPECIES)) {
    if (s.pet) continue;
    const w = sim.animals.filter(a => !a.tame && a.kind === kind), grounds = sim.world.nodes.filter(n => n.type === 'game');
    let more = Math.round(w.length * 0.6 * (1 - w.length / s.cap) + sim.r() * 0.6);
    if (w.length < 2) more = 2 - w.length;   // stragglers drift in from the far hills
    for (let i = 0; i < more; i++) addWild(sim, kind, sim.pick(grounds));
    const t = herd(sim, kind).filter(a => content(a) >= 35 && (a.needs?.food ?? 70) >= 20), all = herd(sim, kind).length;   // miserable or hungry animals have no young
    // Herders only let a herd grow while there is use for it.
    const limit = kind === 'horse' ? Math.ceil(sim.villagers.length / 3) : 8;
    for (let i = 0, births = Math.min(Math.floor(t.length / 2), limit - all); i < births; i++) if (sim.r() < 0.35) sim.animals.push({ id: sim.nextId++, kind, x: t[0].x, y: t[0].y, tame: true, pen: t[0].pen });
  }
  // A full pen means meat for the village; horses are kept.
  const room = pens(sim).length * PEN_ROOM, all = herd(sim).filter(a => a.kind !== 'horse');
  const extra = all.slice().reverse().sort((a, b) => herd(sim, b.kind).length - herd(sim, a.kind).length).slice(0, Math.max(0, all.length - room));
  for (const a of extra) {
    sim.animals = sim.animals.filter(x => x !== a);
    const z = SPECIES[a.kind].size;
    sim.add('meat', Math.ceil(5 * z)); sim.add('hide', Math.ceil(1.5 * z)); sim.add('bone', Math.ceil(1.5 * z));
  }
  refreshPens(sim);
}
// Hand out cars and horses to those who travel furthest.
export function assignRides(sim) {
  const order = ['trader', 'hunter', 'miner', 'woodcutter', 'forager', 'fisher', 'herder'];
  const people = sim.villagers.filter(v => v.age >= 14).sort((a, b) => (order.indexOf(a.trade) + 99) % 99 - (order.indexOf(b.trade) + 99) % 99);
  let cars = (sim.stock.petrol || 0) > 0 ? sim.structures.filter(s => s.type === 'motor car').length : 0;
  const horses = herd(sim, 'horse'); for (const h of horses) h.rider = 0;
  for (const v of sim.villagers) v.ride = null;
  for (const v of people) {
    if (cars > 0) { cars--; v.ride = 'car'; }
    else if (horses.length) { horses.pop().rider = v.id; v.ride = 'horse'; }
    else break;
  }
}
export const pace = v => v.ride === 'car' ? 6 : v.ride === 'horse' ? 4 : 2;
export const haul = (sim, v) => { const cart = sim.has('cart'); return v.ride === 'car' ? 8 : v.ride === 'horse' ? (cart ? 5 : 2) : cart ? 1 : 0; };

// Walking takes it out of people, uphill most of all, and a load both slows them and tires them faster. A horse or a car does that work for them.
const STEP = 0.13, HEAVY = 0.7;   // energy for one step on open ground, and how much longer it takes under a full load
// Without either, a cart still takes half the weight off.
export const drags = (sim, v) => { if (v.ride) return 0; const w = heft({ ...v.bag, ...v.load }); return w ? HEAVY * (sim.has('cart') ? 0.5 : 1) * Math.min(1, w / sim.canCarry(v)) : 0; };
export function trudge(v, ground, drag) {
  if (v.age < 6) return;
  const cost = STEP * ground * (1 + 2 * drag) * (v.ride === 'car' ? 0.1 : v.ride === 'horse' ? 0.25 : 1);
  v.needs.energy = Math.max(0, v.needs.energy - cost); v.trek = Math.min(25, (v.trek || 0) + cost);
}
