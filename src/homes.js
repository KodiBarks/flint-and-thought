import { opinion } from './feelings.js';
import { cosy, bedOf } from './originals.js';
// Who lives where. Couples and their children stay together, and people would rather not share a roof with strangers.
export const room = (sim, s) => sim.recipe(s.type)?.home || 0;
export const houses = sim => sim.structures.filter(s => room(sim, s));
// The building somebody is inside, if any. Passing by doesn't count, and yards, stalls and pens have no walls.
const WALLS = new Set(['workshop', 'cookhouse', 'healing hut', 'school', 'mill', 'power station']);
export const roofed = (sim, s) => !!room(sim, s) || WALLS.has(s.type);
export function inside(sim, v) {
  const s = v.steps[0]; if (v.away || !s || s.do === 'walk' || s.do === 'home') return null;
  const at = b => b.x === v.x && b.y === v.y, h = homeOf(sim, v);
  if (h && (at(h) || (s.do === 'sleep' && Math.hypot(h.x - v.x, h.y - v.y) < 1.5))) return h.id;
  return sim.structures.find(b => at(b) && roofed(sim, b))?.id ?? null;
}
export const homeOf = (sim, v) => v.house == null ? undefined : sim.structures.find(s => s.id === v.house && room(sim, s));
export const residents = (sim, s) => sim.villagers.filter(v => v.house === s.id);

// A home is called after the family in it: "Smith Home", or "Smith and Mason Home" where two families share.
export function homeName(sim, s) {
  const count = {}; for (const v of residents(sim, s)) if (v.surname) count[v.surname] = (count[v.surname] || 0) + 1;
  const names = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 2);
  return names.length ? `${names.join(' and ')} Home` : '';
}

// Everyone belongs to one household: a couple or single adult, plus the children they look after.
export function households(sim) {
  const groups = new Map(), add = (k, v) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(v); };
  const key = v => v.partner && sim.v(v.partner) ? Math.min(v.id, v.partner) : v.id;
  for (const v of sim.villagers) {
    if (v.age >= 18) { add(key(v), v); continue; }
    const parent = v.parents.map(p => sim.v(p)).find(Boolean);
    // An orphan goes to a grown brother or sister, or else to the adult who likes them best.
    const carer = parent || sim.villagers.filter(o => o.age >= 18).sort((a, b) => kin(sim, v, b) - kin(sim, v, a) || opinion(sim, v, b) - opinion(sim, v, a))[0];
    add(carer ? key(carer) : v.id, v);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length || a[0].id - b[0].id);
}
const FAMILY = ['partner', 'parent', 'child', 'sibling'];
const kin = (sim, a, b) => FAMILY.includes(sim.relLabel(a, b)) ? 1 : 0;
const FEELING = { 'close friend': 1, sweetheart: 1, friend: 0.3, acquaintance: -1.5, stranger: -2.5, rival: -5 };
const feeling = (sim, a, b) => kin(sim, a, b) ? 2 : FEELING[sim.relLabel(a, b)] ?? -2;
// The people under your roof you'd rather not live with. Someone is no stranger to a household if any of it is their family.
export function unwelcome(sim, v) {
  if (v.house == null) return [];
  const mine = households(sim).find(g => g.includes(v)) || [v];
  return sim.villagers.filter(o => o.house === v.house && !mine.includes(o) && !mine.some(m => kin(sim, m, o)) && feeling(sim, v, o) < 0);
}

// Each household picks the free home it would be happiest in, and moves only when that's clearly better.
export function settle(sim, quiet = false) {
  assign(sim, quiet);
  sim.crowded = unsettled(sim); sim.split = households(sim).some(g => apart(sim, g));
}
function assign(sim, quiet) {
  const all = houses(sim), groups = households(sim);
  for (const v of sim.villagers) if (v.house != null && !homeOf(sim, v)) v.house = null;
  const liking = (g, s) => residents(sim, s).filter(o => !g.includes(o)).reduce((n, o) => n + g.reduce((m, v) => m + feeling(sim, v, o), 0) / g.length, 0);
  const free = (g, s) => room(sim, s) - residents(sim, s).filter(o => !g.includes(o)).length;
  for (const g of groups) {
    const here = g.every(v => v.house === g[0].house) ? g[0].house : null;
    const score = s => liking(g, s) + (residents(sim, s).every(o => g.includes(o)) ? 1 : 0) + room(sim, s) * 0.05 + (s.id === here ? 1.5 : 0);
    let best = all.filter(s => free(g, s) >= g.length).sort((a, b) => score(b) - score(a))[0];
    if (!best) {
      // A big family takes a home that smaller households are rattling around in; they choose again afterwards. Nobody is turned out of a home they upgraded themselves.
      const later = groups.slice(groups.indexOf(g) + 1).filter(o => o.length < g.length).flat(), stuck = s => residents(sim, s).filter(o => !g.includes(o) && !later.includes(o)).length;
      best = all.filter(s => !residents(sim, s).some(o => o.id === s.upgraded?.by) && room(sim, s) - stuck(s) >= g.length).sort((a, b) => residents(sim, a).length - residents(sim, b).length || room(sim, a) - room(sim, b))[0];
      if (best) for (const o of residents(sim, best)) if (later.includes(o)) o.house = null;
    }
    if (best) {
      if (best.id === here) continue;
      for (const v of g) v.house = best.id;
      if (!quiet) moved(sim, g, best);
      continue;
    }
    // No single home has space for them all, so they squeeze in wherever they can, together where possible.
    for (const v of g) {
      if (homeOf(sim, v)) continue;
      const s = all.filter(s => free([v], s) >= 1).sort((a, b) => g.filter(o => o.house === b.id).length - g.filter(o => o.house === a.id).length || liking([v], b) - liking([v], a))[0];
      v.house = s ? s.id : null;
    }
  }
}
function moved(sim, g, s) {
  const names = g.filter(v => v.age >= 18).map(v => v.name).join(' and ') || g[0].name, kids = g.filter(v => v.age < 18).length;
  const others = residents(sim, s).filter(o => !g.includes(o)).map(o => o.name);
  const text = `${names} ${g.length > kids + 1 ? 'move' : 'moves'} into a ${s.type}${kids && g.length > kids ? ` with ${kids === 1 ? 'a child' : `${kids} children`}` : ''}${others.length ? `, sharing with ${others.join(', ')}` : ''}${homeName(sim, s) ? `. It is now the ${homeName(sim, s)}` : ''}.`;
  sim.note('home', text, g.map(v => v.id));
  for (const v of g) if (v.age >= 5) sim.remember(v, others.length ? `We moved into a ${s.type} with ${others[0]}${others.length > 1 ? ' and others' : ''}` : `We moved into our own ${s.type}`);
}
// A family is only worth building for if some home the village knows how to build would hold them all.
const apart = (sim, g) => g.some(v => v.house !== g[0].house) && g.length <= Math.max(0, ...sim.knownRecipes().map(r => r.home || 0));
// How many households are sleeping rough, needlessly split up, or sharing with people they'd rather not.
export const unsettled = sim => households(sim).filter(g => g.some(v => v.house == null) || apart(sim, g) || g.some(v => unwelcome(sim, v).length)).length;

// What a night at home does to people's moods. Living together also turns strangers into friends, slowly.
// How comfortable life is. A night under a roof in a proper bed restores it, a night on open ground wrecks it,
// and an ordinary day wears it down a little.
export const SORE = 25;
export function ease(sim, v, asleep) {
  const h = inside(sim, v) != null && homeOf(sim, v), bed = bedOf(sim, h), n = v.needs;
  let d = asleep ? (h ? 0.3 + room(sim, h) / 20 + bed / 60 : -0.5) : h ? 0.3 : -0.08;
  if (h) d += cosy(sim, h) / 100;
  if (h?.wear >= 70) d -= 0.35;   // it leaks and creaks
  if (n.warmth < 30) d -= 0.25;
  n.comfort = Math.max(0, Math.min(100, (n.comfort ?? 60) + d));
}
export const mood = sim => sim.villagers.reduce((s, v) => s + (v.needs.comfort ?? 60), 0) / Math.max(1, sim.villagers.length);

export function nightAtHome(sim) {
  for (const v of sim.villagers) {
    if (v.away || v.age < 5) continue;
    if (v.house == null) { v.needs.fun = Math.max(0, v.needs.fun - 6); if (sim.r() < 0.3) sim.remember(v, 'I sleep on the open ground and wake up aching'); continue; }
    const bad = unwelcome(sim, v), family = sim.villagers.some(o => o !== v && o.house === v.house && kin(sim, v, o));
    v.needs.comfort = Math.max(0, (v.needs.comfort ?? 60) - Math.min(15, bad.length * 5));
    v.needs.fun = Math.max(0, Math.min(100, v.needs.fun + (family ? 5 : 0) - Math.min(15, bad.length * 5)));
    if (family) v.needs.social = Math.min(100, v.needs.social + 8);
    for (const o of bad) if (v.id < o.id) sim.shift(v, o, sim.relLabel(v, o) === 'rival' ? -0.5 : 1);
    if (bad.length && sim.r() < 0.15) sim.remember(v, `I don't like sharing a home with ${bad[0].name}`);
  }
}

// How many people have no home at all.
export const roofless = sim => sim.villagers.filter(v => v.house == null).length;
export const empties = sim => houses(sim).filter(s => !residents(sim, s).length);
// Buildings the village could do without: empty homes beyond a couple of spares, smallest first,
// and any more plots, pens or cars than there are people for.
export function unneeded(sim) {
  const pop = sim.villagers.length, due = sim.villagers.filter(v => v.pregnant).length, out = [];
  let places = sim.homes(); const spare = empties(sim).sort((a, b) => room(sim, a) - room(sim, b) || Math.hypot(b.x - sim.home.x, b.y - sim.home.y) - Math.hypot(a.x - sim.home.x, a.y - sim.home.y));
  for (const h of spare.slice(0, Math.max(0, spare.length - 2))) if (places - room(sim, h) >= pop + due + 6) { places -= room(sim, h); out.push(h); }
  const types = new Map();
  for (const s of sim.structures) { const r = sim.recipe(s.type); if (!r.home) types.set(s.type, [...(types.get(s.type) || []), s]); }
  for (const [type, all] of types) {
    const r = sim.recipe(type), most = r.per ? Math.ceil(pop / r.per) + 1 : r.max || 1;
    out.push(...all.slice(most).filter(s => type !== 'animal pen' || !sim.animals.some(a => a.pen === s.id)));
  }
  return out;
}
