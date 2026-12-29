// Soldiers, guards, and what they fight with. A weapon, a shield and armour are worn like clothes, and only count when people come to blows for real.
import { peersOf, tieWith, allTies, atWar, side } from './facing.js';
import { spotOf } from './stores.js';
import { chosen } from './gear.js';

export const SLOTS = ['weapon', 'shield', 'armour'], CREW = 10;   // grown-ups a village needs before it can spare anybody for fighting
export const FIGHTERS = ['soldier', 'guard'];
const adults = sim => sim.villagers.filter(v => v.age >= 14);
const temper = sim => Math.max(0, ...peersOf(sim).map(p => tieWith(sim, p)?.anger?.[side(sim, p)] || 0));
// Nobody thinks of swords until there has been some trouble.
export const uneasy = sim => !!(allTies(sim).some(t => t.war || t.wars?.length) || sim.crimes?.length || temper(sim) >= 15);
export const tense = sim => atWar(sim) || temper(sim) >= 25;
export const armsOpen = (sim, trade) => adults(sim).length >= CREW && uneasy(sim) && (trade === 'guard' || !!sim.contact);
export const armsWhy = (sim, trade) => adults(sim).length < CREW ? `Needs a village of at least ${CREW} grown-ups, so that somebody can be spared.`
  : trade === 'soldier' && !sim.contact ? 'There is nobody to fight until another island is found.' : 'Life is peaceful, so nobody sees the need. Theft, fights or anger between the islands would change that.';

const slotOf = r => r.kind === 'tool' && r.arms ? 'weapon' : SLOTS.includes(r.kind) ? r.kind : null;
const rate = r => r.arms || r.value || 0;
// A bow without arrows or a gun without bullets is little more than a stick.
const power = (sim, r) => rate(r) * (r.ammo && !(sim.stock[r.ammo] > 0) ? 0.3 : 1);
const known = (sim, slot) => sim.knownRecipes().filter(r => slotOf(r) === slot);
const held = (sim, v, slot) => { const r = v.gear[slot] && sim.recipe(v.gear[slot]); return r ? power(sim, r) : 0; };

// Take up the best there is. Hunters keep the last bow or spear unless raiders are about.
export function arm(sim, v, all = false) {
  for (const slot of SLOTS) {
    if (chosen(sim, v, slot)) continue;
    const now = held(sim, v, slot), best = known(sim, slot).filter(r => sim.stock[r.id] >= (r.kind === 'tool' && !all ? 2 : 1) && power(sim, r) > now).sort((a, b) => power(sim, b) - power(sim, a))[0];
    if (best) { sim.add(best.id, -1); if (v.gear[slot]) sim.add(v.gear[slot], 1); v.gear[slot] = best.id; }
  }
}
// Soldiers and guards keep their arms. Everybody else hands them back when the raid is over, unless they or the player chose to keep them.
export function kit(sim, v) {
  if (FIGHTERS.includes(v.trade) && v.age >= 14) return arm(sim, v);
  if (sim.raid?.members.includes(v.id)) return;
  for (const slot of SLOTS) if (!chosen(sim, v, slot) && v.gear[slot]) { sim.add(v.gear[slot], 1); delete v.gear[slot]; }
}
// What to make so that everyone who fights has the best the village can manage: [item, how many, how badly].
export function armsWanted(sim, canMake) {
  if (!uneasy(sim)) return [];
  const fighters = sim.villagers.filter(v => FIGHTERS.includes(v.trade)), n = fighters.length + (tense(sim) && adults(sim).length >= CREW ? 3 : 0), prio = sim.tie?.war ? 3.4 : tense(sim) ? 2.4 : 1.3, out = [];
  if (!n) return out;
  for (const slot of SLOTS) {
    const best = known(sim, slot).filter(r => canMake(r.id, []) && (!r.ammo || sim.stock[r.ammo] > 0 || canMake(r.ammo, []))).sort((a, b) => rate(b) - rate(a))[0]; if (!best) continue;
    const has = r => r && rate(r) >= rate(best), short = n - fighters.filter(v => has(v.gear[slot] && sim.recipe(v.gear[slot]))).length - known(sim, slot).filter(has).reduce((s, r) => s + (sim.stock[r.id] || 0), 0);
    if (short > 0) out.push([best.id, (sim.stock[best.id] || 0) + Math.min(2, short) + (best.kind === 'tool' ? 1 : 0), prio]);
    if (best.ammo) out.push([best.ammo, 8, prio * 1.1]);
  }
  return out;
}

// ── in a fight
export const prowess = v => Math.max(v.skills.soldier || 0, (v.skills.guard || 0) * 0.85, v.skills.hunter * 0.7);
export function might(sim, v) {
  const w = v.gear.weapon && sim.recipe(v.gear.weapon), worth = slot => { const r = v.gear[slot] && sim.recipe(v.gear[slot]); return r?.value || 0; };
  return 1 + 0.2 * Math.max(w ? power(sim, w) : 0, sim.holdsCap(v, 'hunt', false)?.lvl || 0) + 0.08 * (worth('shield') + worth('armour'));
}
// The share of a blow that gets through shield and armour.
export const through = (sim, v) => { const r = s => (v.gear[s] && sim.recipe(v.gear[s])?.value) || 0; return 1 - Math.min(0.65, 0.1 * r('armour') + 0.06 * r('shield')); };
export function shoot(sim, l) { for (const v of l) { const ammo = v.gear.weapon && sim.recipe(v.gear.weapon)?.ammo; if (ammo && sim.stock[ammo] > 0) sim.add(ammo, -Math.min(2, sim.stock[ammo])); } }

// ── their work
export function armsJobs(sim, post) {
  const has = t => sim.villagers.some(v => v.trade === t);
  if (has('guard') || armsOpen(sim, 'guard')) post('guard', { kind: 'guard', trade: 'guard', text: 'Keep watch over the village' }, tense(sim) ? 2.6 : 1.8);
  if (has('soldier') || armsOpen(sim, 'soldier')) post('drill', { kind: 'drill', trade: 'soldier', text: 'Train for battle' }, atWar(sim) ? 3 : tense(sim) ? 2.2 : 1.2);
}
export function startArms(sim, v, job) {
  if (v.trade !== job.trade) return false;
  if (job.kind === 'drill') {
    sim.start(v, v.gear.weapon ? `Training with a ${v.gear.weapon}` : 'Training for battle', job.key);
    sim.goTo(v, sim.home.x + (v.id % 5) - 2, sim.home.y + 3); v.steps.push({ do: 'drill', t: 9 }); return true;
  }
  // Round the stores and homes with the most in them, starting somewhere new each time.
  const all = Object.entries(sim.stores || {}).map(([id, g]) => ({ ...spotOf(sim, id), n: Object.values(g).reduce((a, b) => a + b, 0) })).sort((a, b) => b.n - a.n).slice(0, 6), k = (sim.tickNo + v.id) % (all.length || 1);
  const round = [...all.slice(k), ...all.slice(0, k)].slice(0, 4); if (!round.length) round.push(sim.home);
  sim.start(v, 'Keeping watch over the village', job.key);
  for (const p of round) { sim.goTo(v, p.x, p.y); v.steps.push({ do: 'watch', t: 4 }); }
  return true;
}
