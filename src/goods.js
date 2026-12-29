// What the villagers know about each thing they have: what it's like, what they have found it's good for,
// and where it comes from. Uses nobody has discovered are never mentioned.
import { RAW, TRADES } from './items.js';
import { variant, choices, lasts, rotten } from './food.js';
import { RAW_RISK } from './illness.js';
import { weight } from './stores.js';
import { plenty, idle } from './supply.js';
import { reserved } from './tasks.js';
import { BURNS } from './fire.js';
import { effects } from './originals.js';

const DOES = { cut: 'cutting', chop: 'felling trees', dig: 'digging', mine: 'breaking rock', fish: 'catching fish', hunt: 'hunting', hold: 'carrying water', boil: 'boiling water', light: 'lighting fires', sew: 'sewing', saw: 'sawing timber', tame: 'catching animals alive', ride: 'riding horses' };
const KIND = { clothing: 'wearing, to keep warm', carry: 'carrying more at once', container: 'carrying water', bed: 'fitting to a home, so everyone there sleeps more soundly', fun: 'enjoyment', medicine: 'treating the ill', bandage: 'binding cuts, bruises and battle wounds', lore: 'keeping knowledge', money: 'paying for goods', weapon: 'fighting', shield: 'stopping blows in a fight', armour: 'staying unhurt in a fight', ammo: 'loading weapons' };
const PLACE = { tree: 'trees', rock: 'loose stones', bush: 'berry bushes', palm: 'coconut palms', reeds: 'reeds', herb: 'herb patches', grain: 'wild grain', latex: 'rubber trees', gold: 'gravel by the river', jade: 'jade boulders', bamboo: 'bamboo groves', cotton: 'cotton bushes', hive: 'wild hives', spice: 'spice bushes', oyster: 'oyster beds', clay: 'clay banks', sand: 'the sand', salt: 'the shore', shoal: 'the shallows', game: 'wild animals', spring: 'the spring', dairy: 'penned goats', nest: 'penned fowl', fleece: 'penned sheep', oil: 'the oil seep', flint: 'flint on the ground', chunk: 'lumps of iron on the ground' };
const list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;

export function about(sim, id) {
  const raw = RAW[id], r = raw ? null : sim.recipe(id), state = variant(id), info = sim.info(id), known = sim.knownRecipes(), facts = [], uses = [];
  const caps = Object.keys(r?.caps || {});
  if (info.food) uses.push('eating');
  if (id === 'water') uses.push('drinking');
  for (const c of caps) uses.push(c === 'hunt' && r.caps[c] < 1 ? 'hunting, though a proper weapon is better' : DOES[c] || c);
  if (KIND[r?.kind] && !uses.includes(KIND[r.kind])) uses.push(KIND[r.kind]);
  if (r?.arms && r.kind === 'tool') uses.push('fighting');
  if (r?.ammo) uses.push(`shooting ${r.ammo}`);
  if (r?.home) uses.push(`shelter for ${r.home}`);
  if (r?.heat_out) uses.push('warmth and light');
  if (BURNS[id] && known.some(k => k.heat_out)) uses.push('feeding fires');
  if (r?.well) uses.push('fresh water close to home');
  if (r?.farm) uses.push('growing grain');
  if (r?.market) uses.push('swapping goods');
  if (r?.works) uses.push(`work by ${list(r.works.map(t => `${TRADES[t].label.toLowerCase()}s`))}`);
  if (rotten(id)) { if (sim.accessible('fish') || sim.accessible('meat')) uses.push('bait for fishing and hunting'); if (known.some(k => k.heat_out)) uses.push('burning, to be rid of it'); if (sim.knows('garden plot')) uses.push('feeding garden plots'); }
  // Things it goes into, and things that can't be made without it.
  const makes = known.filter(k => k.needs.some(n => choices(k, n).includes(id))).map(k => k.id);
  const helps = known.filter(k => k.id !== id && !makes.includes(k.id) && (caps.includes(k.cap) || k.station === id || (r?.heat_out && k.heat > 0 && k.heat <= r.heat_out))).map(k => k.id);

  if (raw) {
    facts.push(['Found', `at ${PLACE[raw.node] || 'rocky deposits'}`.replace('at wild animals', 'by hunting').replace(/^at penned/, 'from penned')]);
    const tool = raw.cap && known.filter(k => (k.caps?.[raw.cap] || 0) >= (raw.lvl || 1)).map(k => k.id);
    if (tool) facts.push(['Collected with', tool.length ? tool.slice(0, 3).join(', ') : 'nothing yet: a tool is needed']);
  } else if (state) facts.push(['Comes from', state.state === 'cooked' ? `cooking ${state.base} over a fire` : state.state === 'preserved' ? `salting ${state.base}` : `${state.base} that was kept too long`]);
  else if (r) facts.push([r.kind === 'structure' ? 'Built from' : 'Made from', r.needs.map(n => `${n.qty} ${n.any.find(a => sim.accessible(a)) || n.any[0]}`).join(', ')]);
  if (info.food) {
    facts.push(['Filling', info.food >= 40 ? 'very' : info.food >= 24 ? 'fairly' : 'only a little'], ['Keeps', `about ${lasts(sim, id)} days in mild weather, longer in the cold`]);
    if (RAW_RISK[id]) facts.push(['Risk', 'can make people ill if eaten raw']);
  } else if (rotten(id)) facts.push(['Risk', 'often makes people ill, so only the starving eat it']);
  if (id === 'water') facts.push(sim.boils() ? ['Safe', 'yes, the village boils it before drinking'] : ['Risk', 'can give people water fever unless it is boiled']);
  if (r?.kind !== 'structure' && weight(id) > 1) facts.push(['Weight', 'heavy, counts double when carried']);
  const held = reserved(sim, id); if (held.length) facts.push(['Reserved', held.map(h => `${h.have} by ${h.by} to ${h.text[0].toLowerCase()}${h.text.slice(1)}`).join('; ')]);
  if (idle(sim).includes(id)) facts.push(['Supply', 'more than enough; thinkers are looking for a use']);
  else if (!rotten(id) && r?.kind !== 'structure' && plenty(sim, id)) facts.push(['Supply', 'plenty, so nobody is in a hurry for more']);
  const found = sim.discoveries?.[id]; if (found) facts.push(['Discovered', `by ${found.by} on day ${found.day}`]);
  return { desc: info.desc || '', as: r?.as, effects: effects(sim, id), uses, makes, helps, facts };
}
// Everything anybody could point at: stores, belongings and buildings.
export function catalogue(sim) {
  const ids = new Set([...Object.keys(sim.stock), ...sim.structures.flatMap(s => [s.type, s.bed, s.vent].filter(Boolean))]);
  for (const v of sim.villagers) for (const i of [...Object.keys(v.inv), ...Object.keys(v.bag || {}), ...Object.keys(v.load || {}), ...Object.values(v.gear), v.packed]) if (typeof i === 'string') ids.add(i);
  return Object.fromEntries([...ids].map(i => [i, about(sim, i)]));
}
