// Cats and dogs. Strays wander near the village until somebody wins one over with a bit of meat or fish.
// From then on it has a name, belongs to that one person for good, and goes wherever they go.
import { T, W, H, idx } from './world.js';
import { SPECIES } from './animals.js';
import { variant, rotten } from './food.js';
import { inside } from './homes.js';

const LAND = [T.GRASS, T.FOREST, T.HILL, T.SAND], HOUR = 6;
export const PETS = Object.keys(SPECIES).filter(k => SPECIES[k].pet);
export const JOY = { Company: 0.6, Fun: 0.6 };   // an hour, for whoever has one with them
export const NOSE = 0.25, MOUSER = 0.4;   // more from each hunt with a dog, and less food going bad in a home with a cat
const MANY = 0.4;   // pets for each person, before the village feels it has enough
const NAMES = {
  dog: ['Burr', 'Rusk', 'Bramble', 'Tusk', 'Moss', 'Nettle', 'Scout', 'Badger', 'Pebble', 'Thorn', 'Barley', 'Acorn', 'Fennel', 'Biscuit', 'Gravel', 'Hazel'],
  cat: ['Soot', 'Minnow', 'Mist', 'Thistle', 'Whisk', 'Dusk', 'Sable', 'Clover', 'Pip', 'Sorrel', 'Midge', 'Velvet', 'Fidget', 'Pounce', 'Mossy', 'Plum'],
};

// Their wandering has its own dice, so that a cat crossing the green never changes what happens to people.
export const dice = (sim, a, n = 0) => { let h = Math.imul(sim.seed + 1, 374761393) ^ Math.imul(a.id + 1, 668265263) ^ Math.imul(sim.tickNo + 1, 2246822519) ^ Math.imul(n + 1, 3266489917); h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const onLand = (sim, x, y) => x >= 0 && y >= 0 && x < W && y < H && LAND.includes(sim.world.tiles[idx(x, y)]);

export const petOf = (sim, v, kind) => sim.animals.find(a => a.owner === v.id && (!kind || a.kind === kind)) || null;
export const strays = (sim, kind) => sim.animals.filter(a => SPECIES[a.kind].pet && !a.owner && (!kind || a.kind === kind));
const free = (sim, kind) => strays(sim, kind).filter(a => !(a.held > sim.tickNo));

function arrive(sim, kind) {
  const a = { id: sim.nextId++, kind, x: 0, y: 0, tame: false }, turn = dice(sim, a, 1) * Math.PI * 2, far = 7 + dice(sim, a, 2) * 9;
  let at = { x: Math.round(sim.home.x + Math.cos(turn) * far), y: Math.round(sim.home.y + Math.sin(turn) * far) };
  if (!onLand(sim, at.x, at.y)) at = sim.dryNear(sim.home.x, sim.home.y);
  sim.animals.push(Object.assign(a, { x: at.x, y: at.y }));
}
// A few to begin with, and for islands from before there were any.
export function bringStrays(sim) { for (const k of PETS) if (!sim.animals.some(a => a.kind === k)) for (let i = 0; i < 2; i++) arrive(sim, k); }
// Now and then another turns up, so there is always one about for whoever wants it.
export function moreStrays(sim) { for (const k of PETS) { const n = strays(sim, k).length; if (n < 1 || (n < SPECIES[k].cap && dice(sim, { id: n }, k.length + k.charCodeAt(0)) < 0.12)) arrive(sim, k); } }

// What they can be won over with. A hungry village keeps its food.
export function titbit(sim, kind) {
  if (!(sim.foodDays >= 1)) return null;
  const likes = i => !rotten(i) && ['meat', 'fish', ...(kind === 'cat' ? ['milk'] : [])].includes(variant(i)?.base || i);
  return Object.keys(sim.stock).filter(i => likes(i) && sim.stock[i] >= 2).sort((a, b) => sim.stock[b] - sim.stock[a])[0] || null;
}
// Something from the village's stock for a pet to eat: what it likes best, or anything there is plenty of.
export const scrap = (sim, kind) => titbit(sim, kind) || (sim.foodDays >= 1.5 && Object.keys(sim.stock).filter(i => sim.stock[i] >= 5 && !rotten(i) && sim.info(i).food).sort((a, b) => sim.stock[b] - sim.stock[a])[0]) || null;
// Which kinds somebody could go and make friends with now.
export const befriendable = sim => sim.animals.filter(a => a.owner).length >= sim.villagers.length * MANY ? [] : PETS.filter(k => free(sim, k).length && titbit(sim, k) && sim.villagers.some(v => mayBefriend(sim, v)));
export const mayBefriend = (sim, v) => v.age >= 6 && !petOf(sim, v);

export function approach(sim, v, job) {
  const a = free(sim, job.species).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0], food = titbit(sim, job.species);
  if (!a || !food || !mayBefriend(sim, v)) return false;
  sim.add(food, -1, null, v); a.held = sim.tickNo + 90;
  sim.start(v, `Making friends with a stray ${job.species}`, job.key); sim.goTo(v, a.x, a.y);
  v.steps.push({ do: 'befriend', animal: a.id, t: 6 }); return true;
}
export function befriend(sim, v, id) {
  const a = sim.animals.find(a => a.id === id); if (!a || a.owner || petOf(sim, v)) return;
  a.held = 0; sim.practise(v, 'herder', 0.8);
  if (dice(sim, a, 3) > 0.6 + v.skills.herder / 200) { sim.remember(v, `A stray ${a.kind} took my food and ran off`); return; }
  const taken = new Set([...sim.animals.map(x => x.name), ...sim.villagers.map(x => x.name)]), list = NAMES[a.kind], from = Math.floor(dice(sim, a, 4) * list.length);
  const first = !sim.animals.some(x => x.owner && x.kind === a.kind);
  a.name = list.map((_, i) => list[(from + i) % list.length]).find(n => !taken.has(n)) || list[from]; a.owner = v.id; a.tame = true;
  v.needs.fun = Math.min(100, v.needs.fun + 25); v.needs.social = Math.min(100, v.needs.social + 15);
  sim.note('animal', `${v.name} befriends ${first ? `the island's first ${a.kind}` : `a stray ${a.kind}`} and names it ${a.name}.`, [v.id]); sim.remember(v, `I made friends with a stray ${a.kind} and named it ${a.name}`);
}

// A dog sleeps when its person does, on the ground just outside whatever they sleep in, or beside them if that is nothing.
function bedDown(sim, a, v) {
  const id = inside(sim, v), h = id != null && sim.structures.find(s => s.id === id); a.outside = h ? h.id : null;
  const free = h && [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]].map(([x, y]) => ({ x: h.x + x, y: h.y + y })).find(p => onLand(sim, p.x, p.y) && !sim.structures.some(s => s.x === p.x && s.y === p.y));
  a.x = (free || v).x; a.y = (free || v).y;
}
// At night strays sleep too, but out in the open: they first slip away from any people and buildings close by.
export const night = sim => sim.hour >= 21 || sim.hour < 5, APART = 4, FAR = 16;
function settleDown(sim, a) {
  const all = [...sim.structures, ...sim.villagers.filter(v => !v.away)], clear = (x, y) => !all.some(o => Math.hypot(o.x - x, o.y - y) < APART);
  a.outside = null; if (a.asleep && clear(a.x, a.y)) return;
  let to = null, least = Infinity;
  for (let x = a.x - FAR; x <= a.x + FAR; x++) for (let y = a.y - FAR; y <= a.y + FAR; y++) { const d = Math.hypot(x - a.x, y - a.y); if (d < least && onLand(sim, x, y) && clear(x, y)) { least = d; to = { x, y }; } }
  a.asleep = !to || least === 0; if (!a.asleep) { a.x += Math.sign(to.x - a.x); a.y += Math.sign(to.y - a.y); }
}
const cheerUp = v => { v.needs.social = Math.min(100, v.needs.social + JOY.Company / HOUR); v.needs.fun = Math.min(100, v.needs.fun + JOY.Fun / HOUR); };
// Every tick: pets keep close to their person, strays wander.
export function roamPets(sim) {
  for (const a of sim.animals) {
    if (!SPECIES[a.kind].pet) continue;
    if (a.owner) {
      const v = sim.v(a.owner); a.asleep = !!v && (v.away ? !!a.nap : v.steps[0]?.do === 'sleep' && (a.kind === 'dog' || inside(sim, v) == null)); if (v?.away) a.outside = null; if (!v) { orphaned(sim, a); continue; }
      if (v.away) continue;   // waits where the boat will come back to, see critters.js
      if (!a.asleep && a.busy) { cheerUp(v); continue; }   // off asking somebody else for attention
      const turn = Math.floor((sim.tickNo + a.id) / 9) * 2.4 + a.id, x = Math.round(v.x + Math.cos(turn)), y = Math.round(v.y + Math.sin(turn));
      if (a.asleep) bedDown(sim, a, v); else { const at = v.steps[0]?.do !== 'sleep' && onLand(sim, x, y) ? { x, y } : v; a.x = at.x; a.y = at.y; }
      cheerUp(v);
      continue;
    }
    if (night(sim) && !(a.held > sim.tickNo)) { settleDown(sim, a); continue; }
    a.asleep = false; if (a.busy) continue;
    if (a.held > sim.tickNo || dice(sim, a) > 0.2) continue;
    // They never stray far from where people are.
    const pull = (at, to) => Math.abs(at - to) > 14 ? Math.sign(to - at) : Math.floor(dice(sim, a, at === a.x ? 5 : 6) * 3) - 1;
    const x = a.x + pull(a.x, sim.home.x), y = a.y + (Math.abs(a.y - sim.home.y) > 14 ? Math.sign(sim.home.y - a.y) : Math.floor(dice(sim, a, 7) * 3) - 1);
    if (onLand(sim, x, y)) { a.x = x; a.y = y; }
  }
}
// When its person dies, one of the family takes it in. With nobody left to, it goes back to wandering.
function orphaned(sim, a) {
  const g = sim.graves.find(g => g.id === a.owner), kin = v => g && (v.id === g.partner || g.parents?.includes(v.id) || v.parents.includes(g.id) || v.parents.some(p => g.parents?.includes(p)));
  const heir = sim.villagers.filter(v => kin(v) && mayBefriend(sim, v)).sort((x, y) => (y.id === g.partner) - (x.id === g.partner) || x.id - y.id)[0], was = g ? `${g.name}'s ${a.kind}` : `a ${a.kind}`;
  if (heir) { a.owner = heir.id; sim.note('animal', `${a.name}, ${was}, now goes everywhere with ${heir.name}.`, [heir.id]); sim.remember(heir, `${a.name} the ${a.kind} came to live with me`); return; }
  sim.note('animal', `${a.name}, ${was}, wanders off alone.`); delete a.owner; delete a.name; a.tame = false;
}
// Somebody who moves to the other island takes theirs along.
export function takeAlong(from, to, old, v) {
  const a = from.animals.find(a => a.owner === old); if (!a) return;
  from.animals = from.animals.filter(x => x !== a); to.animals.push({ ...a, id: to.nextId++, owner: v.id, x: v.x, y: v.y, ask: 0, petted: 0 });
}
export const withPet = (sim, v) => { const a = petOf(sim, v); return a ? `their ${a.kind} ${a.name} goes everywhere with them` : ''; };
export const catHomes = sim => new Set(sim.animals.filter(a => a.kind === 'cat' && a.owner).map(a => sim.v(a.owner)?.house).filter(h => h != null).map(String));
// For the page: what having it does.
export const petShown = (sim, v) => { const a = petOf(sim, v); return a && { id: a.id, kind: a.kind, name: a.name, effects: JOY, also: a.kind === 'dog' ? `Brings down ${NOSE * 100}% more on each hunt` : v.house != null ? `Keeps mice from the larder at home, so food there goes bad ${MOUSER * 100}% more slowly` : 'Will keep mice from the larder once they have a home' }; };
