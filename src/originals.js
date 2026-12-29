// Island originals: things the villagers thought up themselves. Each one either amounts to a real thing under another name,
// which the village then knows how to do, or it meets a need of its own.
import { RECIPES, RAW } from './items.js';
import { variant, label, rotten, others } from './food.js';
import { RAW_RISK } from './illness.js';
import { BURNS } from './fire.js';
import { about } from './boats.js';

// What an original can be.
export const KINDS = ['tool', 'food', 'fun', 'clothing', 'bed', 'carry', 'container', 'medicine', 'lore', 'home'];
export const HEARTH = /\b(cook\w*|grills?|ovens?|roast\w*|stoves?|barbecues?)\b/i;   // things nobody would make without meaning to cook on them
export const CLEANS = /\bboil\w*\b.*\bwater|\bwater\b.*\b(boil|purif|steril)\w*|\bpurif\w*\b.*\bwater/i;   // makes water safe by boiling it
// Just another way to clean water: said by its name, or by what it's for. A jar that keeps clean water is something else.
const WASHES = 'boil|purif|filter|steril|distil';
export const cleaner = idea => new RegExp(`\\b(${WASHES}|clean|pure|safe)\\w*\\b.*\\bwater|\\bwater\\b.*\\b(${WASHES}|clean|still)`, 'i').test(idea.name) || new RegExp(`\\b(${WASHES})\\w*\\b.*\\bwater|\\bwater\\b.*\\b(${WASHES}|safe to drink)`, 'i').test(idea.purpose || '');
const HOMELY = /\b(chimneys?|vents?|pipes?|roof\w*|walls?|doors?|panels?|screens?|shel(f|ves|ters?)|rugs?|curtains?|windows?|stools?|benche?s?|tables?|floors?)\b/i;
const SAME = [
  ['grilled food', i => HEARTH.test(i.name)],
  ['boiled water', cleaner],
  ['flour', i => /\b(grind\w*|querns?|millstones?|pestles?)\b/i.test(i.name)],
  ['preserved food', i => /\b(smok\w*|cur(ed|ing)|salt(ed|ing)|dry(ing)?|dried|preserv\w*|jerky)\b.*\b(meat|fish|food|racks?|house|hide|storage)\b/i.test(`${i.name}, ${i.purpose}`)],
  ['clay pot', i => /\b(clay|ceramic|fired)\b.*\b(jars?|pots?|vessels?|bowls?|jugs?|urns?)\b/i.test(i.name)],
];
// Real things a village has, or could work out next.
export const real = sim => [...sim.known.filter(id => RECIPES[id]), ...sim.frontier().map(r => r.id)];
// The real thing an idea amounts to, if any: what the judge says, or else what its name gives away.
export function amountsTo(sim, idea, said) {
  const list = real(sim), told = String(said || '').toLowerCase().trim();
  return list.find(id => id === told) || SAME.find(([id, fits]) => list.includes(id) && fits(idea))?.[0] || null;
}
// What the village already has that does the same job about as well. Something new has to beat it by a quarter.
const BETTER = 1.25;
export function outdone(sim, r) {
  if (vents(r) && !sim.knownRecipes().some(vents)) return null;   // the first way to cook indoors
  const known = sim.knownRecipes().filter(k => !k.as && k.id !== r.id), cap = Object.keys(r.caps || {})[0];
  const worth = k => r.kind === 'tool' ? k.caps?.[cap] || 0 : r.kind === 'food' ? (k.makes ? Math.max(...k.needs[0].any.map(b => variant(`${b} (${k.makes})`)?.food || 0)) : k.food || 0) : k.kind === r.kind ? k.value || (r.kind === 'container' ? 1 : 0) : 0;
  const best = known.map(k => [worth(k), k.id]).sort((a, b) => b[0] - a[0])[0];
  return best && best[0] > 0 && worth(r) < best[0] * BETTER ? best[1] : null;
}
export const homely = text => HOMELY.test(text);
// Something that lets smoke out is fitted to a home, and lets the family cook indoors.
export const vents = r => r?.kind === 'home' && /\b(chimneys?|flues?|smoke ?(pipes?|holes?|vents?|hoods?)|vents?)\b/i.test(r.id);
const homes = sim => sim.structures.filter(s => sim.recipe(s.type).home);
export const unvented = sim => homes(sim).filter(s => !s.vent);
export function fitVents(sim) {
  // Fullest homes first.
  const lived = s => sim.villagers.filter(v => v.house === s.id).length;
  for (const s of unvented(sim).sort((a, b) => lived(b) - lived(a))) {
    const id = Object.keys(sim.custom).filter(i => sim.stock[i] > 0 && vents(sim.custom[i])).sort((a, b) => sim.custom[b].value - sim.custom[a].value)[0]; if (!id) return;
    sim.add(id, -1); s.vent = id;
  }
}
// Beds are fitted to a home as well, one kind for everybody who lives there. The fullest homes come first, and a better kind takes the place of a poorer one.
const quality = (sim, id) => sim.recipe(id)?.value || 0;
export const bedOf = (sim, home) => home?.bed ? quality(sim, home.bed) || 20 : 0;
export const bedless = sim => homes(sim).filter(s => !s.bed && sim.villagers.some(v => v.house === s.id));
export function fitBeds(sim) {
  const lived = s => sim.villagers.filter(v => v.house === s.id).length, all = homes(sim).filter(lived).sort((a, b) => lived(b) - lived(a));
  for (const s of [...all.filter(s => !s.bed), ...all.filter(s => s.bed)]) {
    const id = sim.knownRecipes().filter(r => r.kind === 'bed' && sim.stock[r.id] > 0).sort((a, b) => b.value - a.value)[0]?.id; if (!id) return;
    if (s.bed && quality(sim, id) <= quality(sim, s.bed)) continue;
    sim.add(id, -1); if (s.bed) sim.add(s.bed, 1); s.bed = id;
  }
}
// People used to carry their own beds about. Those go into their homes, and any left over are taken apart for what they were made of.
export function houseBeds(sim) {
  const spare = [];
  for (const v of sim.villagers) {
    const id = v.gear?.bed; if (!id) continue; delete v.gear.bed; if (v.picked) delete v.picked.bed;
    const h = homes(sim).find(s => s.id === v.house); if (h && !h.bed) h.bed = id; else spare.push(id);
  }
  for (const id of spare) { const h = homes(sim).find(s => !s.bed), n = sim.recipe(id)?.needs?.[0]; if (h) h.bed = id; else if (n) sim.add(n.any[0], n.qty); }
}
// How much nicer the village's own household inventions make a home: what is fitted to it, and other things once there is one for each home.
export function cosy(sim, home) {
  let n = sim.custom[home?.vent]?.value || 0; const all = homes(sim).length;
  if (all) for (const id in sim.custom) { const r = sim.custom[id]; if (r.kind === 'home' && !vents(r)) n += r.value * Math.min(1, (sim.stock[id] || 0) / all); }
  return Math.min(40, n);
}

// ── what a thing does, in the game's own numbers
const said = id => id === 'water' ? 'water (unboiled)' : label(id);
const Name = id => { const t = said(id); return t[0].toUpperCase() + t.slice(1); };
const warmth = deg => `+${Math.round(deg / 24 * 100)} Warmth`;   // 24 degrees take the Warmth bar from empty to full
const per = n => `+${+n.toFixed(1)}`;
function swap(sim, r) {
  const used = r.needs.map(n => `${n.qty}x ${Name(n.any.find(a => sim.accessible(a)) || n.any[0])}`).join(' + ');
  const base = r.makes && r.needs[0].any.find(a => variant(`${a} (${r.makes})`)), out = r.id === 'boiled water' ? 'water (boiled)' : base ? `${base} (${r.makes})` : r.id;
  return `${used} -> ${r.id === 'boiled water' ? r.needs[0].qty : r.qty || 1}x ${out[0].toUpperCase()}${out.slice(1)}`;
}
export function effects(sim, id) {
  const r = RAW[id] ? null : sim.recipe(id), info = sim.info(id), out = [];
  if (r?.as) return [swap(sim, RECIPES[r.as]), ...effects(sim, r.as).slice(1)];
  if (r) out.push(swap(sim, r));
  if (r?.makes) { const b = r.needs[0].any[0], f = variant(`${b} (${r.makes})`)?.food; if (f) out.push(`+${f} Food for each ${b}, up from +${RAW[b].food} raw`); for (const [i, n] of others(r)) if (i !== b && sim.accessible(i)) out.push(`${Name(i)}: +${n} Food, up from +${RAW[i].food}`); return out; }
  if (info.food) out.push(`+${info.food} Food`);
  if (rotten(id)) out.push(`+${info.scrap} Food`);
  if (RAW_RISK[id] || rotten(id)) out.push('- Health if it makes them ill');
  if (id === 'boiled water') out.push('Protects Health: no more water fever');
  for (const [c, n] of Object.entries(r?.caps || {})) if (JOBS[c]) out.push(`${JOBS[c]}${n !== 1 ? `, at ${n}x the usual power` : ''}`);
  const v = r?.value;
  if (r?.kind === 'fun') out.push(`${per(v)} Fun each time someone plays`);
  if (r?.kind === 'medicine') out.push(`${per(v)} Health for each patient`);
  if (r?.kind === 'bandage') out.push(`${per(v)} Health for each wounded person`, 'A bandaged wound does 65% less harm and heals sooner');
  if (r?.kind === 'bed') out.push(`${per(v / 40 * 6)} Sleep and ${per(v / 60 * 6)} Comfort an hour asleep, and ${warmth(3)}, for everyone in the home it is fitted to`);
  if (r?.kind === 'clothing') out.push(`${warmth(4 + 3 * v)} when worn`);
  if (r?.kind === 'carry') out.push(`${per(2 * v)} Carrying for whoever has it`);
  if (r?.arms) out.push(`${per(20 * r.arms)}% Strength in battle${r.ammo ? `, with ${r.ammo} to shoot` : ''}`);
  if (r?.kind === 'shield' || r?.kind === 'armour') out.push(`${per(8 * v)}% Strength in battle`, `Stops ${(r.kind === 'armour' ? 10 : 6) * v}% of the harm from each blow`);
  if (id === 'arrows') out.push('+20% from each hunt with a bow');
  if (r?.kind === 'ammo') out.push('Used up in battle');
  if (r?.kind === 'container') out.push('+60 Water a drink, and carries 2');
  if (r?.kind === 'home') out.push(`${per(v / 100 * 6)} Comfort an hour at home, once ${vents(r) ? 'fitted' : 'every home has one'}`, ...(vents(r) ? ['Lets a family cook inside their own home'] : []));
  if (r?.kind === 'lore') out.push(`${per(1.2 * v)}% better chance of good ideas`);
  if (r?.home) out.push(`${warmth(9)} indoors, for ${r.home} people`);
  if (r?.heat_out) out.push(`${warmth(11)} to everyone close by, while it burns`);
  out.push(...about(id));
  if (BURNS[id]) out.push(`Keeps a fire burning for ${BURNS[id] / 6} hours`);
  return out;
}
const JOBS = { cut: 'Lets people cut', hunt: 'Lets people hunt', dig: 'Lets people dig', fish: 'Lets people fish', chop: 'Lets people fell trees', sew: 'Lets people sew', mine: 'Lets people break rock', boil: 'Can boil water over a fire', light: 'Lights a fire in 20 minutes, instead of 2 hours of rubbing sticks', tame: 'Lets people catch animals', ride: 'Lets people ride', saw: 'Lets people saw timber' };

// Older saves: put a real purpose on originals that had none, or the wrong one. Things made as separate goods turn into the real ones.
const GOODS = { 'preserved food': 'meat (preserved)', 'clay pot': 'clay pot' };
export function sortOriginals(sim, suits) {
  for (const r of Object.values(sim.custom)) {
    if (r.as || r.kind === 'fun') continue;
    const text = `${r.id} ${r.desc}`, right = r.kind === 'tool' && !cleaner({ name: r.id, purpose: r.desc }) && Object.keys(r.caps || {}).every(c => suits(c, text));
    const as = right ? null : amountsTo(sim, { name: r.id, purpose: r.desc });
    if (as) {
      Object.assign(r, { as, kind: 'practice', qty: 0, trade: RECIPES[as].trade }); for (const k of ['caps', 'food', 'value']) delete r[k];
      if (!sim.knows(as)) sim.grant(null, as, r.id);
      if (GOODS[as]) replace(sim, r.id, GOODS[as]);
    } else if (!right && ['tool', 'material'].includes(r.kind) && HOMELY.test(text)) { delete r.caps; r.kind = 'home'; r.value = 20; r.trade = 'crafter'; replace(sim, r.id, r.id); }
    else continue;
    for (const v of sim.villagers) {
      v.plan = (v.plan || []).filter(a => a.job !== `craft:${r.id}`);
      if (v.job === `craft:${r.id}` && !v.away) { for (const s of v.steps) for (const [i, n] of Object.entries(s.hold || {})) sim.add(i, n); v.steps = []; v.job = null; }
    }
  }
}
// Hands everything called `old` in to the stores as `now`.
function replace(sim, old, now) {
  let n = 0;
  for (const v of sim.villagers) {
    for (const bag of [v.inv, v.bag, v.load]) if (bag?.[old]) { n += +bag[old] || 1; delete bag[old]; }
    for (const k of Object.keys(v.gear)) if (v.gear[k] === old) { n++; delete v.gear[k]; }
    if (v.packed === old) { n++; v.packed = null; }
  }
  for (const s of sim.structures) if (s.bed === old && sim.recipe(now)?.kind !== 'bed') { n++; delete s.bed; } else if (s.bed === old) s.bed = now;
  if (old !== now && sim.stock[old]) { n += sim.stock[old]; sim.add(old, -sim.stock[old]); }
  if (n) sim.add(now, n);
}
