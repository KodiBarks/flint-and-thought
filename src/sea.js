// Two islands and the water between them: first contact, barter and the spread of ideas.
import { BOATS } from './boats.js';
import { RAW } from './items.js';
import { variant } from './food.js';
import { Sim } from './sim.js';
import { claimed } from './tasks.js';
import { meetAcross, settler } from './moving.js';
import { tieDefaults, vex } from './war.js';
import { plainNames, ownNames } from './family.js';

// Each island lacks things the other has, so neither can reach the Bronze Age alone.
const ISLANDS = [
  { name: 'Ember Isle', lacks: ['tin', 'sulphur', 'lodestone'] },
  { name: 'Tide Isle', lacks: ['copper', 'saltpetre', 'latex'] },
];

export class Sea {
  constructor({ seed = Math.floor(Math.random() * 9e8), ...rest } = {}) {
    const a = new Sim({ ...rest, ...ISLANDS[0], seed });
    this.islands = [a, new Sim({ ...rest, ...ISLANDS[1], seed: seed + 500009, peer: a })];
    this.link();
  }
  // Everything the two peoples share lives in one object, `tie`.
  link(tie) {
    const [a, b] = this.islands;
    a.peer = b; b.peer = a; a.tongueNo = 0; b.tongueNo = 1;
    a.tie = b.tie = tieDefaults(tie || { contact: null, deals: [], goodwill: 0, words: {}, tongue: null, friction: 0, moneyNeeded: false, currency: null });
  }
  tick() { for (const i of this.islands) i.tick(); }
  summary() {
    const [a, b] = this.islands;
    const { hearts, ...tie } = a.tie;
    return { ...tie, deals: a.tie.deals.slice(-20), concepts: CONCEPTS.length, islands: this.islands.map(i => ({ name: i.name, language: LANGUAGES[i.tongueNo].name, coins: i.stock.coin || 0, people: i.villagers.length, anger: Math.round(a.tie.anger[i.tongueNo]), settlers: i.villagers.filter(v => settler(i, v)).length, folk: i.villagers.map(v => [v.id, v.name, v.surname || '']), known: i.known.length })), lacks: this.islands.map(i => Object.keys(RAW).filter(r => !RAW[r].place && !i.local(r))), boats: [!!a.boat(), !!b.boat()] };
  }
  toJSON() { return { version: 2, islands: this.islands, tie: this.islands[0].tie }; }
  static load(data, options = {}) {
    const sea = Object.create(Sea.prototype);
    if (data.version === 2) sea.islands = data.islands.map(i => Sim.load(i));
    else {
      // A save from before the second island: keep it as it is and raise a neighbour.
      const a = Sim.load(data);
      sea.islands = [a, new Sim({ ...options, ...ISLANDS[1], seed: a.seed + 500009, peer: a })];
      sea.islands[1].tickNo = a.tickNo;
    }
    sea.link(data.tie); plainNames(sea.islands); ownNames(sea.islands);
    return sea;
  }
}

// ── language: each people has its own words, and agrees on shared ones by meeting
const CONCEPTS = ['friend', 'trade', 'give', 'water', 'food', 'boat', 'sea', 'good', 'bad', 'fire', 'stone', 'wood', 'metal', 'cloth', 'animal', 'child', 'home', 'name', 'more', 'tomorrow', 'promise', 'song', 'peace', 'thanks'];
const LANGUAGES = [{ name: 'Karog', on: 'krtdgvb', vo: 'aou' }, { name: 'Leshii', on: 'lmnswyh', vo: 'iea' }];
export function wordFor(no, concept) {
  const { on, vo } = LANGUAGES[no], h = [...concept].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  return on[h % on.length] + vo[(h >>> 3) % 3] + on[(h >>> 6) % on.length] + vo[(h >>> 9) % 3] + (h & 1024 ? on[(h >>> 11) % on.length] : '');
}
// 0 to 1: how well this person can make themselves understood across the sea.
export function understanding(sim, v) {
  if (v && settler(sim, v)) return 1;   // they grew up speaking it
  const shared = Object.keys(sim.tie?.words || {}).length / CONCEPTS.length;
  return Math.min(1, Math.max(shared * 0.8, (v?.tongue || 0) / 100));
}
function learnWords(from, to, v, u) {
  const tie = from.tie, left = CONCEPTS.filter(c => !tie.words[c]), agreed = [];
  for (let k = 0; k < (u > 0.4 ? 2 : 1) && left.length; k++) {
    const c = left.splice(k ? Math.floor(from.r() * left.length) : 0, 1)[0], no = from.r() < 0.5 ? from.tongueNo : to.tongueNo;
    tie.words[c] = { word: wordFor(no, c), of: LANGUAGES[no].name };
    agreed.push(`“${tie.words[c].word}” for ${c}`);
  }
  v.tongue = Math.min(100, (v.tongue || 0) + 7);
  for (const h of to.villagers.filter(h => !h.away && h.age >= 4).slice(0, 5)) h.tongue = Math.min(100, (h.tongue || 0) + 3);
  if (!tie.tongue && Object.keys(tie.words).length >= CONCEPTS.length * 0.75) {
    tie.tongue = { name: 'Karoshii', day: from.day };
    both(from, 'contact', 'After so many crossings, the two islands settle on a common tongue.');
    ask(from, 'language');
  }
  return agreed;
}
function both(sim, type, text, who = []) { sim.note(type, text, who); sim.peer.note(type, text); }
// The AI may choose the name; otherwise the default stands.
function ask(sim, what) { if (sim.aiOn) sim.asks.push({ type: 'name', what, tick: sim.tickNo }); }

const listed = o => Object.entries(o).map(([i, n]) => `${n} ${i}`).join(', ');

// How much of an item an island would like, and how badly.
function wish(sim, item) {
  const have = sim.stock[item] || 0;
  if (item === 'water') return null;
  if (RAW[item]) {
    if (!sim.local(item) && !RAW[item].place) return have < 18 ? { n: 18 - have, worth: 3 } : null;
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
    both(from, 'contact', 'Both islands now accept coins. Debts can be settled on the spot.');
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
    both(from, 'contact', 'Unpaid debts are piling up between the islands. Somebody needs a better way than barter.');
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
  if (words.length && !tie.tongue) both(from, 'word', `The islands now share the word ${words.join(' and ')}.`);
  from.remember(v, muddled ? `Nobody on ${to.name} understood me` : `I traded on ${to.name}`);
  const host = to.villagers.filter(h => h.age >= 14 && !h.away).sort((a, b) => (b.trade === 'trader') - (a.trade === 'trader') || (b.tongue || 0) - (a.tongue || 0))[0];
  if (from.aiOn && host) from.asks.push({ type: 'parley', vid: v.id, host: host.id, u, muddled, first, gave, took, tick: from.tickNo });
  share(to, from, v, u); share(from, to, null, u);
}
