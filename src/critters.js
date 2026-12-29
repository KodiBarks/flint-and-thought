// What tame animals need: food, water and sleep, and for somebody's pet, warmth and being social too. It's all simple logic, with no cost to anybody's AI.
// Wild animals and strays have no needs. They just wander, see animals.js and pets.js.
import { W, H, idx } from './world.js';
import { SPECIES } from './animals.js';
import { comfort, temperature, HEAT } from './climate.js';
import { fires, reach } from './fire.js';
import { inside } from './homes.js';
import { onLand, dice, night, scrap } from './pets.js';
import { pounce } from './mice.js';
import { dockOf } from './boats.js';
import { FEED_FULL, PORTION } from './fodder.js';

export const NEEDS = ['food', 'water', 'sleep'], PET_NEEDS = [...NEEDS, 'warmth', 'social'];
export const needsOf = a => a.owner ? PET_NEEDS : NEEDS;
const HOUR = 6;
// What each loses in an hour awake, and gains in an hour of seeing to it.
const LOSS = { food: 4, water: 6, sleep: 4.5, social: 4 }, GAIN = { food: 40, water: 90, sleep: 12 };
// Below this they eat or drink. When they do, they carry on until they've had plenty.
const WANT = { water: 45, food: 45 }, PLENTY = { water: 92, food: 88 };
// How many degrees a pet's own coat is worth.
const COAT = { dog: 13, cat: 12 };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const add = (a, k, n) => { a.needs[k] = Math.max(0, Math.min(100, a.needs[k] + n / HOUR)); };
export const content = a => a.needs ? needsOf(a).reduce((n, k) => n + (a.needs[k] ?? 70), 0) / needsOf(a).length : 70;
// A herd that is looked after gives all it can, and a miserable or hungry one half of that.
export const yields = a => Math.max(0.5, Math.min(1, content(a) / 50, (a.needs?.food ?? 70) / 30));

// How far every spot is from where boats land, worked out once for an island. Land joined together shares a number.
const maps = new WeakMap();
function lie(sim) {
  const had = maps.get(sim.world); if (had) return had;
  const land = Array.from({ length: W * H }, (_, i) => onLand(sim, i % W, Math.floor(i / W)));
  const flow = from => {
    const d = new Int16Array(W * H).fill(-1); let edge = from; for (const i of edge) d[i] = 0;
    while (edge.length) { const next = []; for (const i of edge) for (const [a, b] of DIRS) { const x = i % W + a, y = Math.floor(i / W) + b, j = idx(x, y); if (onLand(sim, x, y) && d[j] < 0) { d[j] = d[i] + 1; next.push(j); } } edge = next; }
    return d;
  };
  const all = land.flatMap((ok, i) => ok ? [i] : []);
  const sea = sim.port(), part = new Int16Array(W * H).fill(-1); let k = 0; for (const i of all) if (part[i] < 0) { flow([i]).forEach((d, j) => { if (d >= 0) part[j] = k; }); k++; }
  const made = { part, shore: flow(sea ? all.filter(i => Math.max(Math.abs(i % W - sea.x), Math.abs(Math.floor(i / W) - sea.y)) <= 1) : []) }; maps.set(sim.world, made); return made;
}

const fresh = (sim, a) => Object.fromEntries(PET_NEEDS.map((k, i) => [k, 55 + Math.round(dice(sim, a, 20 + i) * 40)]));
// One step along a map.
function follow(sim, a, map) { const at = map[idx(a.x, a.y)]; if (at <= 0) return at === 0; const to = DIRS.map(([x, y]) => [a.x + x, a.y + y]).find(([x, y]) => onLand(sim, x, y) && map[idx(x, y)] === at - 1); if (to) [a.x, a.y] = to; return false; }

export function tend(sim) {
  const air = temperature(sim), hot = fires(sim), dark = night(sim), map = lie(sim);
  for (const a of sim.animals) {
    if (!a.tame) { if (a.needs) letGo(sim, a); a.doing = ''; a.busy = a.errand = false; continue; }
    a.needs = { ...fresh(sim, a), ...a.needs }; for (const k of ['fun', 'company', ...(a.owner ? [] : ['warmth', 'social'])]) delete a.needs[k]; a.busy = a.errand = false; a.doing = '';
    const n = a.needs, pet = !!SPECIES[a.kind].pet, v = a.owner ? sim.v(a.owner) : a.rider ? sim.v(a.rider) : null, pen = a.tame && !v && sim.structures.find(s => s.id === a.pen);
    if (!v) a.asleep = a.asleep ? n.water > 12 && (dark ? n.sleep < 100 : n.sleep < 70) : n.water > 25 && (dark ? n.sleep < 90 : n.sleep < 12);
    // With its person over the sea, a pet sleeps by itself.
    a.nap = !!(a.owner && v?.away) && (a.nap ? n.sleep < 95 && dark || n.sleep < 60 : dark && n.sleep < 90 || n.sleep < 12);
    const asleep = a.rider ? v?.steps[0]?.do === 'sleep' : a.asleep || pet && v && (v.away ? a.nap : v.steps[0]?.do === 'sleep'), by = v && !v.away, home = by && inside(sim, v) != null;
    for (const k of ['food', 'water', ...(a.owner ? ['social'] : [])]) add(a, k, -LOSS[k] * (asleep ? 0.4 : 1));
    add(a, 'sleep', asleep ? GAIN.sleep : -LOSS.sleep);
    if (a.owner) { const warm = comfort(air + COAT[a.kind] + (home ? HEAT.indoors : 0) + (hot.some(f => Math.hypot(f.x - a.x, f.y - a.y) <= reach(f)) ? HEAT.fire : 0)); n.warmth += (warm - n.warmth) * 0.07; }
    if (asleep) { a.doing = 'Asleep'; a.want = null; a.ask = 0; continue; }
    if (a.owner && n.sleep < 20) add(a, 'sleep', GAIN.sleep);   // it dozes when it can, and finds scraps before it starves
    if (a.owner && n.food < 25) add(a, 'food', GAIN.food / 4);
    const asking = a.owner && v && (attention(sim, a, v) || mousing(sim, a, v, map));
    if (v) {   // whoever has one, or rides it, sees that it gets what they get
      if (v.away) {
        // It goes to where its person will land, and stays there.
        if (!a.busy) { for (let i = 0; i < 3; i++) follow(sim, a, map.shore); }
        a.doing ||= `Waiting ${dockOf(sim) ? 'by the dock' : 'on the shore'} for ${v.name}`; add(a, 'food', n.food < 45 ? LOSS.food * 2 : 0); add(a, 'water', n.water < 50 ? LOSS.water * 2 : 0); continue; }
      if (!a.owner && n.food < 95) add(a, 'food', GAIN.food / 4); if (n.water < 95) add(a, 'water', GAIN.water / 4);
      if (!asking) a.doing = `With ${v.name}`; continue;
    }
    dine(sim, a, pen);
  }
}
// In 1.0.16 wild animals had needs too, which drew them all to the river. Any that still do lose them, and go back to the hunting grounds.
function letGo(sim, a) {
  for (const k of ['needs', 'want', 'since', 'rest', 'den', 'homing']) delete a[k]; if (SPECIES[a.kind].pet) return;
  a.asleep = false; const l = a.follow || a.held > sim.tickNo ? [] : sim.world.nodes.filter(n => n.type === 'game'), n = l[Math.floor(dice(sim, a, 40) * l.length)]; if (n) { a.x = n.x; a.y = n.y; }
}
// A pen has a trough of water, but only what food people bring. A tame animal without a pen grazes where it is.
function dine(sim, a, pen) {
  const n = a.needs, feed = pen ? pen.feed ??= FEED_FULL / 2 : 1;
  if (a.want && n[a.want] >= PLENTY[a.want]) a.want = null;
  if (a.want !== 'water' && n.water < WANT.water) a.want = 'water'; else if (!a.want && n.food < WANT.food) a.want = 'food';
  if (!a.want) return;
  if (a.want === 'food' && feed <= 0) { a.want = null; a.doing = 'Hungry, with no food left in the pen'; return; }
  add(a, a.want, GAIN[a.want]); a.doing = a.want === 'water' ? pen ? 'Drinking from the trough' : 'Drinking' : pen ? 'Eating' : 'Grazing';
  if (pen && a.want === 'food') pen.feed = Math.max(0, feed - GAIN.food / HOUR / PORTION);
}

// After a mouse. With none about there are only scraps to be found.
function hunt(sim, a, map) {
  const part = map.part[idx(a.x, a.y)], far = m => Math.hypot(m.x - a.x, m.y - a.y), m = (sim.mice || []).filter(m => far(m) <= SCENT && map.part[idx(m.x, m.y)] === part).sort((x, y) => far(x) - far(y))[0];
  if (!m) { a.busy = false; a.doing = 'Looking for mice'; add(a, 'food', GAIN.food / 4); return; }
  a.busy = a.errand = true; const was = far(m), got = pounce(sim, a, m); a.doing = got ? 'Eating a mouse' : 'Chasing a mouse'; if (got) { add(a, 'food', MOUSE * HOUR); a.chase = 0; } else if (far(m) >= was) add(a, 'food', GAIN.food / 8);
}
// A pet nobody can feed hunts for itself, and a cat out and about can't resist a mouse close by.
function mousing(sim, a, v, map) {
  if (a.needs.food < HUNGRY) { hunt(sim, a, map); return true; }
  if (a.kind !== 'cat' || inside(sim, v) != null) return false;
  if (a.chase > sim.tickNo || dice(sim, a, 32) < 0.2) { if ((sim.mice || []).some(m => Math.hypot(m.x - a.x, m.y - a.y) <= 5)) { if (!(a.chase > sim.tickNo)) a.chase = sim.tickNo + 6; hunt(sim, a, map); return true; } }
  return false;
}
// A pet that wants attention, or is hungry, goes up to somebody and asks for it out loud: its own person first, or whoever else is about.
const LONELY = 40, HUNGRY = 40, PETTED = 60, FED = 60, MOUSE = 45, SCENT = 14, EARSHOT = 12, PATIENCE = 8, STROKE = 2;
export const HEARTS = 3;   // ticks that hearts float for
// They'll break off anything ordinary for a moment, but not when it can't wait.
const BREAKS = new Set(['walk', 'gather', 'craft', 'road', 'play', 'watch', 'drill', 'dismantle', 'repair', 'sit', 'warm', 'learn']);
const canPet = (sim, o) => { const s = o.steps[0]; return !o.away && o.age >= 3 && !sim.raid && o.health > 25 && Math.min(o.needs.food, o.needs.water, o.needs.energy) > 12 && (!s || BREAKS.has(s.do) && !(s.wade > 0) && !s.ford); };
function attention(sim, a, v) {
  const about = o => o && !o.away && o.steps[0]?.do !== 'sleep' && (o === v || o.age >= 3 && inside(sim, o) == null);
  if (a.petted > sim.tickNo) { const o = sim.v(a.ask); a.doing = o ? `Being ${a.begs === 'food' ? 'fed' : 'petted'} by ${o.name}` : ''; a.busy = !!o && o !== v; return !!o; }
  a.begs = a.needs.food < HUNGRY && scrap(sim, a.kind) ? 'food' : a.needs.social < LONELY ? 'social' : ''; if (!a.begs) { a.ask = 0; return false; }
  let o = a.ask && sim.v(a.ask);
  if (!about(o) || sim.tickNo - a.asked > PATIENCE) {   // nobody is minding it, so it tries somebody else
    const was = a.ask, far = p => Math.hypot(p.x - a.x, p.y - a.y);
    o = [v, ...sim.villagers.filter(p => p !== v && far(p) <= EARSHOT).sort((p, q) => far(p) - far(q))].filter(p => about(p) && p.id !== was)[0] || (about(o) ? o : null);
    a.ask = o?.id || 0; a.asked = sim.tickNo; a.called = false; if (!o) return false;
  }
  if (o !== v) {
    a.busy = true;
    for (let i = 0; i < 4 && Math.hypot(o.x - a.x, o.y - a.y) > 1.5; i++) { const x = a.x + Math.sign(o.x - a.x), y = a.y + Math.sign(o.y - a.y); if (!onLand(sim, x, y)) break; a.x = x; a.y = y; }
    if (Math.hypot(o.x - a.x, o.y - a.y) > 1.5) { a.doing = `Going up to ${o.name}`; return true; }
  }
  const food = a.begs === 'food'; a.doing = food ? `Begging ${o.name} for food` : `Asking ${o.name} for attention`;
  if (!a.called) a.called = true; else if (canPet(sim, o)) { a.petted = sim.tickNo + STROKE; o.steps.unshift({ do: 'pet', animal: a.id, food, t: STROKE, was: o.doing }); o.doing = `${food ? 'Feeding' : 'Petting'} ${a.name}`; if (!food) o.heart = a.heart = sim.tickNo + HEARTS; a.doing = `Being ${food ? 'fed' : 'petted'} by ${o.name}`; }
  return true;
}
export function petting(sim, v, s) {
  const a = sim.animals.find(a => a.id === s.animal); if (/^(Petting|Feeding) /.test(v.doing)) v.doing = s.was || ''; if (!a) return;
  const bit = s.food && scrap(sim, a.kind); if (bit) { sim.add(bit, -1, null, v); add(a, 'food', FED * HOUR); }
  if (a.needs && a.owner && !s.food) add(a, 'social', PETTED * HOUR); v.needs.fun = Math.min(100, v.needs.fun + 6); v.needs.social = Math.min(100, v.needs.social + 6);
}
