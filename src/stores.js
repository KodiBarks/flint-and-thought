// Where everything is kept. `sim.stock` says how much the village owns; `sim.stores` says which place each thing is in.
import { law } from './laws.js';
import { RAW } from './items.js';
import { room, homeOf } from './homes.js';

const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// The open pile in the middle of the village, used until there is somewhere better.
export const PILE = 'pile';
export const spotOf = (sim, id) => id === PILE ? sim.home : sim.structures.find(s => s.id === +id) || sim.home;
const larderOwners = (sim, id) => id === PILE ? 0 : sim.villagers.filter(v => v.house === +id).length;

// People can only carry so much, and heavy things count double.
const HEAVY = new Set(['log', 'plank', 'brick', 'wheel', 'mortar', 'iron bar', 'iron chunk', 'steel', 'bronze ingot', 'copper ingot', 'tin ingot', 'steam engine', 'combustion engine', 'water',
  ...Object.keys(RAW).filter(i => RAW[i].trade === 'miner' && i !== 'salt')]);
export const weight = item => HEAVY.has(item) ? 2 : 1;
export const heft = goods => Object.entries(goods || {}).reduce((s, [i, n]) => s + weight(i) * n, 0);
// Split a heap into loads one person can manage. A single thing can always be carried, however heavy.
export function loads(goods, limit) {
  const out = [{}]; let left = limit;
  for (const [i, n] of Object.entries(goods)) for (let k = 0; k < n; k++) {
    if (left < weight(i) && Object.keys(out.at(-1)).length) { out.push({}); left = limit; }
    out.at(-1)[i] = (out.at(-1)[i] || 0) + 1; left -= weight(i);
  }
  return out;
}

// Who looks after each kind of thing. Most raw materials go to whoever works them, not whoever found them.
const KEEPER = { 'plant fibre': 'crafter', hide: 'crafter', bone: 'crafter', wool: 'crafter', latex: 'crafter', cotton: 'crafter', pearl: 'crafter', spice: 'cook', herbs: 'healer', water: 'cook' };
const GOODS = ['clothing', 'container', 'carry', 'bed', 'fun', 'money'];
export const market = sim => sim.structures.find(s => sim.recipe(s.type)?.market);
export const workplaceOf = (sim, trade) => sim.structures.filter(s => sim.recipe(s.type)?.works?.includes(trade)).at(-1);
// The logical place for a thing: food and finished goods at the market, the rest with the trade that uses it,
// at its workplace or, until there is one, at that person's home.
export function shelf(sim, item) {
  const info = sim.info(item), open = market(sim)?.id ?? PILE;
  if (info.food || info.scrap || GOODS.includes(info.kind)) return open;
  const trade = KEEPER[item] || info.trade, work = workplaceOf(sim, trade);
  if (work) return work.id;
  return sim.villagers.find(v => (v.trade === trade || v.craft === trade) && homeOf(sim, v))?.house ?? open;
}

// Keep the places in step with the total, whatever changed it.
function square(sim, item) {
  sim.stores ||= {};
  let sum = 0;
  for (const [id, s] of Object.entries(sim.stores)) {
    if (!s[item]) continue;
    if (id !== PILE && !sim.structures.some(x => x.id === +id)) { const p = sim.stores[PILE] ||= {}; p[item] = (p[item] || 0) + s[item]; delete s[item]; }
  }
  for (const s of Object.values(sim.stores)) sum += s[item] || 0;
  const gap = (sim.stock[item] || 0) - sum;
  if (gap > 0) { const p = sim.stores[PILE] ||= {}; p[item] = (p[item] || 0) + gap; }
  if (gap < 0) draw(sim, item, -gap, sources(sim, item, sim.home, true));
}
export function sources(sim, item, at = sim.home, raw = false) {
  if (!raw) square(sim, item);
  const mine = at.house;
  // Your own home first, then shared places, and other people's larders only when nothing else is left.
  const rank = id => +id === mine ? 0 : sim.info(item).food && larderOwners(sim, id) ? 2 : 1;
  return Object.keys(sim.stores).filter(id => sim.stores[id][item] > 0).sort((a, b) => rank(a) - rank(b) || near(at, spotOf(sim, a)) - near(at, spotOf(sim, b)));
}
function draw(sim, item, n, from) {
  const took = [];
  for (const id of from) {
    const k = Math.min(n, sim.stores[id][item] || 0); if (k <= 0) continue;
    sim.stores[id][item] -= k; if (sim.stores[id][item] <= 0) delete sim.stores[id][item];
    if (!Object.keys(sim.stores[id]).length) delete sim.stores[id];
    took.push([id, k]); if ((n -= k) <= 0) break;
  }
  return took;
}
// Add or remove goods, at a place if one is named. Returns where anything removed came from.
export function change(sim, item, n, at, who) {
  square(sim, item);
  let took = [];
  if (n > 0) { const id = at ?? shelf(sim, item), s = sim.stores[id] ||= {}; s[item] = (s[item] || 0) + n; }
  else if (n < 0) { const from = sources(sim, item, who, true), first = at == null ? [] : from.filter(id => id === String(at)); took = draw(sim, item, -n, [...first, ...from.filter(id => !first.includes(id))]); }
  sim.stock[item] = (sim.stock[item] || 0) + n; if (sim.stock[item] <= 0) delete sim.stock[item];
  return took;
}
export function inventory(sim) { for (const i of new Set([...Object.keys(sim.stock), ...Object.values(sim.stores || {}).flatMap(s => Object.keys(s))])) square(sim, i); return sim.stores ||= {}; }
export const at = (sim, id) => sim.stores?.[id] || {};
// When a new place to keep things opens, whatever belongs there is moved in. Larders are left alone.
export function tidy(sim) {
  for (const [id, s] of Object.entries(inventory(sim))) for (const [item, n] of Object.entries({ ...s })) {
    if (sim.info(item).food && larderOwners(sim, id)) continue;
    const to = String(shelf(sim, item)); if (to === id) continue;
    delete s[item]; const t = sim.stores[to] ||= {}; t[item] = (t[item] || 0) + n;
    if (!Object.keys(s).length) delete sim.stores[id];
  }
}

// ── larders
export const meals = (sim, id) => Object.entries(at(sim, id)).reduce((s, [i, n]) => s + (sim.info(i).food || 0) * n, 0);
const mouths = (sim, id) => sim.villagers.filter(v => v.house === +id).length;
// How much more food a household would like at home, given how many days it wants to be ready for.
export const larderRoom = (sim, v, days) => homeOf(sim, v) ? Math.max(0, mouths(sim, v.house) * 70 * days - meals(sim, v.house)) : 0;
export const dropOff = (sim, v, item) => sim.info(item).food && larderRoom(sim, v, 2) > 0 ? v.house : shelf(sim, item);
export const openTo = (sim, v, id) => law(sim, 'share') || +id === v.house || !larderOwners(sim, id);

// Spare food at home that could be swapped for something different at the market.
export function swapChoice(sim, v) {
  const m = market(sim); if (!m || !homeOf(sim, v)) return null;
  const food = id => Object.entries(at(sim, id)).filter(([i]) => sim.info(i).food).sort((a, b) => b[1] - a[1]), mine = at(sim, v.house);
  const give = food(v.house).find(([, n]) => n >= 5), get = give && food(m.id).find(([i, n]) => i !== give[0] && n >= 2 && (mine[i] || 0) < 2);
  return get ? { give: give[0], get: get[0], n: Math.min(6, give[1] - 2, get[1]), market: m } : null;
}
