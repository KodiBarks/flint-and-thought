// The islands and the water between them: first contact, barter and the spread of ideas.
import { freeBoat, BOATS } from './boats.js';
import { RAW } from './items.js';
import { variant } from './food.js';
import { Sim } from './sim.js';
import { claimed } from './tasks.js';
import { meetAcross, settler } from './moving.js';
import { tieDefaults, vex } from './war.js';
import { plainNames, ownNames } from './family.js';
import { peersOf, side, facing, tieWith, metPeers, unmetPeers } from './facing.js';
import { spotted, calling } from './horizon.js';

// Every island has something that is found nowhere else (`only`), so nobody can do everything alone. Bronze needs the first two.
export const ISLANDS = [
  { name: 'Ember Isle', only: ['copper', 'saltpetre', 'latex'] },
  { name: 'Tide Isle', only: ['tin', 'sulphur', 'lodestone', 'oil'] },
  { name: 'Broad Isle', only: ['bamboo', 'jade'], big: true, about: 'Far more land than anywhere else, with everything a long way apart' },
  { name: 'Raven Isle', only: ['gold'], scarce: 0.35, without: ['limestone', 'iron', 'coal'], people: 1.6, most: 1.5, about: 'Crowded and poor. It has to trade for nearly everything' },
  { name: 'Bloom Isle', only: ['cotton', 'hive'], about: 'Meadows and woods, full of flowers' },
  { name: 'Pearl Isle', only: ['oyster', 'spice'], about: 'Warm shallows and fragrant bushes' },
];
export const MOST = ISLANDS.length;
const itemsOf = isle => Object.keys(RAW).filter(i => isle.only.includes(RAW[i].node));
const raise = (no, seed, rest) => {
  const { name, only, without = [], people = 1, most = 1, big, scarce } = ISLANDS[no], lacks = [...without, ...ISLANDS.flatMap((o, i) => i === no ? [] : o.only)];
  return new Sim({ ...rest, name, seed: seed + 500009 * no, villagers: Math.round((rest.villagers ?? 15) * people), maxVillagers: Math.round((rest.maxVillagers ?? 30) * most), lacks, shape: { has: only, big, scarce } });
};
const freshTie = () => ({ contact: null, deals: [], goodwill: 0, words: {}, tongue: null, friction: 0, moneyNeeded: false, currency: null });

export class Sea {
  constructor({ seed = Math.floor(Math.random() * 9e8), islands = 2, ...rest } = {}) {
    this.islands = [];
    for (let no = 0; no < Math.max(2, Math.min(MOST, islands)); no++) this.islands.push(raise(no, seed, { ...rest, others: [...this.islands] }));
    this.link();
  }
  // Everything two peoples share lives in one object, a `tie`. There is one for every pair, listed here by the islands' names.
  link(kept = []) {
    this.islands.forEach((s, i) => { const no = ISLANDS.findIndex(x => x.name === s.name); s.tongueNo = no < 0 ? i : no; });
    this.ties = this.islands.flatMap((a, i) => this.islands.slice(i + 1).map(b => {
      const pair = side(a, b) ? [b, a] : [a, b], names = pair.map(s => s.name);
      return { pair, tie: tieDefaults(kept.find(k => names.every(n => k.between.includes(n)))?.tie || freshTie()) };
    }));
    for (const s of this.islands) {
      const mine = this.ties.filter(t => t.pair.includes(s)).map(t => [t.pair.find(o => o !== s), t.tie]).sort((a, b) => this.islands.indexOf(a[0]) - this.islands.indexOf(b[0]));
      s.ties = new Map(mine); [s.peer, s.tie] = mine[0];
      for (const v of s.villagers) v.speaks ||= v.tongue ? { [s.peer.name]: v.tongue } : {};
    }
  }
  // Islands that could still be raised, and what each would have that nobody else does.
  spare() { return ISLANDS.filter(x => !this.islands.some(s => s.name === x.name)).map(x => ({ name: x.name, only: itemsOf(x), about: x.about || '' })); }
  // Raises another island in a running game. Its people wake at the same moment as everybody else, with nothing but what lies about.
  add(name, options = {}) {
    const no = ISLANDS.findIndex(x => x.name === name); if (no < 0 || this.islands.some(s => s.name === name)) return null;
    const first = this.islands[0], s = raise(no, first.seed - 500009 * Math.max(0, first.tongueNo), { ...options, others: [...this.islands], tick: first.tickNo });
    const kept = this.kept(); this.islands.push(s); this.link(kept); return s;
  }
  kept() { return this.ties.map(t => ({ between: t.pair.map(s => s.name), tie: t.tie })); }
  tick() { for (const i of this.islands) i.tick(); }
  summary() {
    const from = (s, o) => s.villagers.filter(v => settler(s, v) && v.origin === o.name).length;
    return {
      concepts: CONCEPTS.length, spare: this.spare(),
      islands: this.islands.map(i => ({ name: i.name, language: LANGUAGES[i.tongueNo].name, coins: i.stock.coin || 0, people: i.villagers.length, boat: !!i.boat(), folk: i.villagers.map(v => [v.id, v.name, v.surname || '']), known: i.known.length, only: itemsOf(ISLANDS[i.tongueNo]).filter(r => i.local(r) && !this.islands.some(o => o !== i && o.local(r))) })),
      ties: this.ties.map(({ pair, tie: { hearts, ...tie } }) => ({ ...tie, deals: tie.deals.slice(-20), between: pair.map(s => this.islands.indexOf(s)), moods: tie.anger.map(Math.round), settlers: pair.map((s, i) => from(s, pair[1 - i])) })),
    };
  }
  // Two islands are saved as they always were, so an older version can still open them.
  toJSON() { return this.islands.length === 2 ? { version: 2, islands: this.islands, tie: this.islands[0].tie } : { version: 3, islands: this.islands, ties: this.kept() }; }
  static load(data, options = {}) {
    const sea = Object.create(Sea.prototype);
    if (data.version === 2 || data.version === 3) sea.islands = data.islands.map(i => Sim.load(i));
    else {
      // A save from before the second island: keep it as it is and raise a neighbour.
      const a = Sim.load(data);
      sea.islands = [a, raise(1, a.seed, { ...options, others: [a] })];
      sea.islands[1].tickNo = a.tickNo;
    }
    sea.link(data.ties || (data.tie ? [{ between: sea.islands.map(s => s.name), tie: data.tie }] : [])); plainNames(sea.islands); ownNames(sea.islands);
    return sea;
  }
}

// ── language: each people has its own words, and agrees on shared ones by meeting
const CONCEPTS = ['friend', 'trade', 'give', 'water', 'food', 'boat', 'sea', 'good', 'bad', 'fire', 'stone', 'wood', 'metal', 'cloth', 'animal', 'child', 'home', 'name', 'more', 'tomorrow', 'promise', 'song', 'peace', 'thanks'];
const LANGUAGES = [{ name: 'Karog', on: 'krtdgvb', vo: 'aou' }, { name: 'Leshii', on: 'lmnswyh', vo: 'iea' }, { name: 'Vorrun', on: 'vrznkd', vo: 'uoa' }, { name: 'Ayeli', on: 'lyfmbn', vo: 'eai' }, { name: 'Tikko', on: 'tkpjch', vo: 'iou' }, { name: 'Sualo', on: 'shlwmd', vo: 'uai' }];
export function wordFor(no, concept) {
  const { on, vo } = LANGUAGES[no], h = [...concept].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  return on[h % on.length] + vo[(h >>> 3) % 3] + on[(h >>> 6) % on.length] + vo[(h >>> 9) % 3] + (h & 1024 ? on[(h >>> 11) % on.length] : '');
}
// 0 to 1: how well this person can make themselves understood across the sea.
export function understanding(sim, v) {
  if (v?.origin && v.origin === sim.peer?.name) return 1;   // they grew up speaking it
  const shared = Object.keys(sim.tie?.words || {}).length / CONCEPTS.length;
  return Math.min(1, Math.max(shared * 0.8, (v?.speaks?.[sim.peer?.name] || 0) / 100));
}
export function practise(v, other, n) { v.speaks = { ...v.speaks, [other.name]: Math.min(100, (v.speaks?.[other.name] || 0) + n) }; }
// Two languages run together, until the AI thinks of something better.
const blend = (a, b) => { const [x, y] = [a, b].sort((m, n) => m.tongueNo - n.tongueNo).map(s => LANGUAGES[s.tongueNo].name); return x === 'Karog' && y === 'Leshii' ? 'Karoshii' : x.slice(0, 3) + y.slice(-3); };
function learnWords(from, to, v, u) {
  const tie = from.tie, left = CONCEPTS.filter(c => !tie.words[c]), agreed = [];
  for (let k = 0; k < (u > 0.4 ? 2 : 1) && left.length; k++) {
    const c = left.splice(k ? Math.floor(from.r() * left.length) : 0, 1)[0], no = from.r() < 0.5 ? from.tongueNo : to.tongueNo;
    tie.words[c] = { word: wordFor(no, c), of: LANGUAGES[no].name };
    agreed.push(`“${tie.words[c].word}” for ${c}`);
  }
  practise(v, to, 7);
  for (const h of to.villagers.filter(h => !h.away && h.age >= 4).slice(0, 5)) practise(h, from, 3);
  if (!tie.tongue && Object.keys(tie.words).length >= CONCEPTS.length * 0.75) {
    tie.tongue = { name: blend(from, to), day: from.day };
    both(from, 'contact', `After so many crossings, ${between(from, 'the two islands')} settle on a common tongue.`);
    ask(from, 'language');
  }
  return agreed;
}
// With only two islands there's no need to say which are meant.
const between = (sim, plain) => peersOf(sim).length > 1 ? `${sim.name} and ${sim.peer.name}` : plain;
function both(sim, type, text, who = []) { sim.note(type, text, who); sim.peer.note(type, text); }
// The AI may choose the name; otherwise the default stands.
function ask(sim, what) { if (sim.aiOn) sim.asks.push({ type: 'name', what, to: sim.peer.name, tick: sim.tickNo }); }

const listed = o => Object.entries(o).map(([i, n]) => `${n} ${i}`).join(', ');

// Things that do grow or lie here, but far too little of them for this many people.
const thin = new WeakMap();
function poor(sim, item) {
  let t = thin.get(sim); const at = Math.floor(sim.tickNo / 36);
  if (t?.at !== at) { t = { at, left: {} }; for (const n of sim.world.nodes) t.left[n.type] = (t.left[n.type] || 0) + n.max + n.regrow * 10; thin.set(sim, t); }
  return !RAW[item].place && !['spring', 'chunk', 'flint'].includes(RAW[item].node) && (t.left[RAW[item].node] || 0) < sim.villagers.length * 6;
}
// How much of an item an island would like, and how badly.
function wish(sim, item) {
  const have = sim.stock[item] || 0;
  if (item === 'water') return null;
  if (RAW[item]) {
    if (!sim.local(item) && !RAW[item].place) return have < 18 ? { n: 18 - have, worth: 3 } : null;
    if (poor(sim, item) && have < 12) return { n: 12 - have, worth: 2 };
    return have < 3 && sim.accessible(item) ? { n: 6 - have, worth: 1 } : null;
  }
  const kind = variant(item);
  if (kind) return kind.food && sim.foodDays <= 2 && have < 6 ? { n: 6 - have, worth: 2 } : null;
  const r = sim.recipe(item);
  if (!r || r.makes || !sim.knows(item) || r.kind === 'structure' || r.kind === 'bridge' || r.kind === 'money' || r.kind === 'practice' || r.custom || (r.food && sim.foodDays > 2)) return null;
  return have < 2 ? { n: 3 - have, worth: 2 + r.era * 0.5 } : null;
}
function spare(sim, item) {
  const have = sim.stock[item] || 0, info = sim.info(item);
  if (info.food && sim.foodDays < 1.5) return 0;
  return Math.max(0, have - claimed(sim, item) - (RAW[item] ? (sim.local(item) || RAW[item].place ? 6 : 18) : 4));
}
// The most valuable load `from` can spare that `to` would want.
export function chooseCargo(from, to, room, budget = Infinity) {
  const cargo = {};
  const picks = Object.keys(from.stock).map(i => ({ i, w: wish(to, i), s: spare(from, i) })).filter(p => p.w && p.s > 0).sort((a, b) => b.w.worth - a.w.worth);
  // Share the hold between goods instead of filling it with one.
  for (let more = true; more && room > 0 && budget > 0;) {
    more = false;
    for (const p of picks) {
      const got = cargo[p.i] || 0, n = Math.min(3, p.w.n - got, p.s - got, room, Math.ceil(budget / p.w.worth));
      if (n <= 0) continue;
      cargo[p.i] = got + n; room -= n; budget -= n * p.w.worth; more = true;
    }
  }
  return cargo;
}
const worth = (sim, cargo) => Object.entries(cargo).reduce((s, [i, n]) => s + n * (wish(sim, i)?.worth || 0.5), 0);
// With money in hand, a boat may sail empty and still come home full.
export function canBuy(from, to) {
  return !!from.tie?.currency && (from.stock.coin || 0) >= 10 && Object.values(chooseCargo(to, from, 16, 10)).reduce((a, b) => a + b, 0) >= 3;
}
function receive(sim, cargo) { for (const i in cargo) if (RAW[i] && !sim.local(i) && !sim.imports.includes(i)) sim.imports.push(i); }

// Where the next boat should go. People they know are visited in turn, whoever has most to swap first, and now and then somebody looks for new shores.
export function nextVoyage(sim) {
  const boat = freeBoat(sim); if (!boat) return null;
  const out = sim.villagers.filter(v => v.job === 'voyage').map(v => v.steps.find(s => s.do === 'sail') || {}), several = peersOf(sim).length > 1, list = [];
  // Until a boat has gone there, counted from when the two peoples met.
  const since = (to, met) => sim.tickNo - (sim.sailed?.[to] ?? (several && met?.day ? (met.day - 1) * 144 : sim.lastVoyage));
  for (const p of metPeers(sim)) {
    const met = tieWith(sim, p).contact;
    if (tieWith(sim, p).war || out.some(s => s.to === p.name) || since(p.name, met) <= 72) continue;
    const goods = facing(sim, p, () => sim.worthSailing(boat)); if (goods) list.push({ to: p.name, prio: 3.6, score: goods + since(p.name, met) / 48, text: `Sail to trade with ${p.name}` });
  }
  if (unmetPeers(sim).length && !out.some(s => s.explore)) {
    const call = calling(sim), met = !!sim.contact;
    if (since('new shores', sim.contact) > (met && !call ? 432 : 144)) list.push({ explore: true, prio: call ? 3.6 + (met ? 0.2 : 0) : met ? 3.7 : 2.8, score: 0, text: call ? 'Sail to what was seen across the sea' : 'Explore beyond the horizon' });
  }
  return list.sort((a, b) => b.prio - a.prio || b.score - a.score)[0] || null;
}
// Explorers steer by what was seen, if anything was. Otherwise the wind decides.
export const landfall = sim => { const l = unmetPeers(sim), seen = spotted(sim); return l.includes(seen) ? seen : l.length > 1 ? sim.pick(l) : l[0]; };

// Explaining a craft takes words.
function share(teacher, pupil, v, u) {
  const ideas = teacher.knownRecipes().filter(r => !pupil.knows(r.id) && r.era <= pupil.era + 1 && r.needs.every(n => n.any.some(a => pupil.accessible(a))));
  const coin = ideas.find(r => r.id === 'coin');
  if (ideas.length && (coin || pupil.r() < 0.05 + u * 0.2)) pupil.learn(v, coin || pupil.pick(ideas), teacher.name);
}

// A boat from `from` reaches `to`.
export function land(from, to, v, hold) {
  const tie = from.tie, first = !tie.contact;
  if (first) {
    tie.contact = { day: from.day, by: v.name, from: from.name }; tie.goodwill = 10;
    from.note('contact', `${v.name} crosses the sea and finds ${to.name}. We are not alone, but nobody understands a word.`, [v.id]);
    to.note('contact', `A stranger named ${v.name} lands from ${from.name}, speaking no language we know.`);
    from.remember(v, `I was the first to find ${to.name}`);
  }
  const u = understanding(from, v), muddled = !first && from.r() > 0.45 + u * 0.75;
  // Money exists between the islands once both sides know what a coin is.
  if (!tie.currency && from.knows('coin') && to.knows('coin')) {
    tie.currency = { name: 'coin', day: from.day };
    both(from, 'contact', `${between(from, 'Both islands')} now accept coins. Debts can be settled on the spot.`);
    ask(from, 'currency');
  }
  const paid = worth(to, hold), room = BOATS[v.steps[0]?.boat || from.boat()?.type]?.cargo || 16, sent = Object.keys(hold).length > 0;
  for (const [i, n] of Object.entries(hold)) to.add(i, n);
  receive(to, hold);
  // Hosts repay what the goods are worth to them; coins buy more. The first visitor gets gifts.
  const purse = tie.currency ? Math.min(from.stock.coin || 0, 30) : 0;
  const back = chooseCargo(to, from, room, first ? 12 : muddled ? paid * 0.4 : paid * 1.1 + purse), got = worth(from, back);
  for (const [i, n] of Object.entries(back)) { to.add(i, -n); v.bag = { ...(v.bag || {}), [i]: (v.bag?.[i] || 0) + n }; }
  receive(from, back);
  let coins = 0;
  if (tie.currency && !muddled) {
    coins = Math.round(paid - got);   // positive: the hosts pay the visitor
    coins = coins > 0 ? Math.min(coins, to.stock.coin || 0) : -Math.min(-coins, from.stock.coin || 0);
    if (coins) { from.add('coin', coins); to.add('coin', -coins); }
  }
  // Every lopsided swap is a debt somebody has to remember.
  const uneven = Math.abs(got - paid - (tie.currency ? -coins : 0)) > 0.35 * Math.max(got, paid, 1);
  if (!first && uneven && !tie.currency) tie.friction++;
  if (!tie.moneyNeeded && tie.friction >= 5 && Object.keys(tie.words).length >= 8) {
    tie.moneyNeeded = true;
    both(from, 'contact', `Unpaid debts are piling up between ${between(from, 'the islands')}. Somebody needs a better way than barter.`);
  }
  tie.goodwill = Math.max(0, Math.min(100, tie.goodwill + (muddled ? -4 : uneven ? 1 : 3)));
  // Being misunderstood or left out of pocket is remembered.
  if (muddled) { vex(from, 7); vex(to, 7); } else if (uneven && !tie.currency) vex(got < paid ? from : to, 3);
  meetAcross(from, to, v);
  const words = learnWords(from, to, v, u), gave = listed(hold), took = listed(back);
  tie.deals = [...tie.deals, { day: from.day, by: v.name, from: from.name, to: to.name, gave: hold, got: back, coins, muddled }].slice(-40);
  if (sent || took) {
    const pay = coins > 0 ? ` and ${coins} coins` : '', cost = coins < 0 ? ` and ${-coins} coins` : '';
    const text = first ? `${to.name} sends ${v.name} home with ${took || 'good wishes'}.`
      : muddled ? `${v.name} of ${from.name} and the people of ${to.name} misunderstand each other. ${gave || 'Nothing'} changes hands for ${took || 'nothing'}.`
      : took || pay ? `${v.name} of ${from.name} trades ${gave || 'nothing'}${cost} for ${took || 'nothing'}${pay} on ${to.name}.`
      : `${v.name} of ${from.name} leaves ${gave} on ${to.name}, to be repaid some day.`;
    both(from, 'sea', text, [v.id]);
  }
  if (words.length && !tie.tongue) both(from, 'word', `${between(from, 'The islands')} now share the word ${words.join(' and ')}.`);
  from.remember(v, muddled ? `Nobody on ${to.name} understood me` : `I traded on ${to.name}`);
  const host = to.villagers.filter(h => h.age >= 14 && !h.away).sort((a, b) => (b.trade === 'trader') - (a.trade === 'trader') || (b.speaks?.[from.name] || 0) - (a.speaks?.[from.name] || 0))[0];
  if (from.aiOn && host) from.asks.push({ type: 'parley', to: to.name, vid: v.id, host: host.id, u, muddled, first, gave, took, tick: from.tickNo });
  share(to, from, v, u); share(from, to, null, u);
}
