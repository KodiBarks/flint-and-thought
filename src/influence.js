// The player's own hand in things: set how people are, put goods in the stores, or simply show the village how something is made.
import { RAW, RECIPES } from './items.js';
import { variant, yields } from './food.js';
import { raise } from './river.js';
import { notice } from './problems.js';
import { speak } from './voice.js';
import { NAMES } from './sim.js';
import { SLOTS, wield, fits } from './gear.js';
import { fullName } from './family.js';

export const STATS = ['food', 'water', 'warmth', 'comfort', 'energy', 'social', 'fun'];
const refuse = m => { throw Object.assign(new Error(m), { status: 400 }); };
const whole = (n, lo, hi) => Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : refuse('That is not a number');

// Anything the village could already have in its stores. A tool nobody understands would only lie there, so its recipe comes first.
export function gifts(sim) {
  const made = sim.knownRecipes().filter(r => !['structure', 'bridge', 'practice'].includes(r.kind)).flatMap(r => Object.keys(yields(r)));
  return [...new Set([...Object.keys(RAW), ...made])].filter(i => RAW[i] || sim.recipe(i) || variant(i));
}

export function influence(sim, b) {
  if (b.kind === 'stat') return setStat(sim, b);
  if (b.kind === 'give') {
    if (typeof b.item !== 'string' || !gifts(sim).includes(b.item)) refuse('The village has no such item');
    const n = whole(b.n, 1, 500); sim.add(b.item, n); sim.note('gift', `You give the village ${n} ${b.item}.`); sim.buildBoard();
    return `Added ${n} ${b.item} to the village stores.`;
  }
  if (b.kind === 'equip') {
    const v = sim.villagers.find(v => v.id === b.who), s = SLOTS.find(s => s.key === b.slot), r = typeof b.item === 'string' && sim.recipe(b.item);
    if (!v) refuse('Nobody by that name is here'); if (!s) refuse('There is no such place to put it');
    if (v.away) refuse(`${v.name} is away from the village`);
    if (!['auto', 'none'].includes(b.item)) { if (!r || !fits(r, s.key)) refuse('That cannot go there'); if (v.age < s.age) refuse(`${v.name} is too young for that`); }
    if (!wield(sim, v, s.key, b.item)) refuse(`The stores have no ${b.item} left`);
    return b.item === 'auto' ? `${v.name} will see to it.` : b.item === 'none' ? `${v.name} has put it away.` : `${v.name} now has the ${b.item}.`;
  }
  if (b.kind === 'unlock') return unlock(sim, b.id);
  if (b.kind === 'newcomer') return newcomer(sim, b);
  if (b.kind === 'speak') {
    if (typeof b.text !== 'string' || !b.text.trim()) refuse('Write something for them to hear first');
    const n = speak(sim, b.who, b.text); if (!n) refuse('Nobody by that name is here');
    return `${b.who === 'all' ? 'Everyone' : sim.v(b.who).name} heard you.`;
  }
  refuse('Unknown influence');
}
const CROWD = 60;
function newcomer(sim, { name = '', sex, age }) {
  if (sim.villagers.length >= CROWD) refuse(`${sim.name} has no room for more than ${CROWD} people`);
  if (typeof name !== 'string' || typeof sex !== 'string' || !Object.hasOwn(NAMES, sex)) refuse('Choose a man or a woman');
  const n = name.replace(/\s+/g, ' ').trim(), years = whole(age, 3, 80);
  if (n && !/^\p{L}[\p{L}' -]{0,13}$/u.test(n)) refuse('A name can have up to 14 letters');
  const first = n && n[0].toUpperCase() + n.slice(1);
  if (first && sim.villagers.some(v => v.name === first && !v.surname)) refuse(`There is already a ${first} here`);
  const v = sim.addVillager({ sex, age: years, ...(first ? { name: first } : {}) });
  sim.note('arrival', `${v.name} washes ashore and joins the village.`, [v.id]); sim.remember(v, `I washed ashore on ${sim.name}`);
  sim.settleHomes(); sim.buildBoard();
  return `${fullName(v)}, ${years}, has joined ${sim.name}.`;
}
function setStat(sim, { who, stat, value }) {
  const people = who === 'all' ? sim.villagers : sim.villagers.filter(v => v.id === who), skill = typeof stat === 'string' && stat.startsWith('skill:') ? stat.slice(6) : null;
  if (!people.length) refuse('Nobody by that name is here');
  const known = v => skill ? Object.hasOwn(v.skills, skill) : stat === 'health' || STATS.includes(stat);
  if (!known(people[0])) refuse('There is no such stat');
  // Health stops at 1, so a slip of the hand kills nobody.
  const n = whole(value, stat === 'health' ? 1 : 0, 100);
  for (const v of people) if (skill) v.skills[skill] = n; else if (stat === 'health') v.health = n; else v.needs[stat] = n;
  return `${people.length > 1 ? 'Everyone' : people[0].name} set to ${n}.`;
}
function unlock(sim, id) {
  const r = typeof id === 'string' && Object.hasOwn(RECIPES, id) && RECIPES[id]; if (!r) refuse('There is no such recipe');
  if (sim.knows(id)) refuse('They already know that');
  const era = sim.era; sim.known.push(id); (sim.discoveries ||= {})[id] = { by: 'you', day: sim.day, tick: sim.tickNo };
  if (r.kind === 'structure') sim.place(id); else if (r.kind === 'bridge') raise(sim); else if (r.qty) for (const [i, n] of Object.entries(yields(r))) sim.add(i, n);
  sim.pending = sim.pending.filter(p => p.puzzle !== id); if (sim.leads) sim.leads = sim.leads.filter(l => l.id !== id);
  sim.note('discovery', `You reveal ${id} to everyone: ${r.desc}.`);
  if (sim.era > era) sim.note('era', `${sim.name} enters a new age.`);
  notice(sim); sim.graspObvious(); sim.buildBoard();
  return `The village now knows ${id}.`;
}
