// What people fall ill with, and why. Every cause is something that is really true of that person's life.
import { opinion } from './feelings.js';
import { law } from './laws.js';
import { rotten, variant } from './food.js';
// The chance that one raw portion makes somebody ill. Anything cooked or preserved is always safe.
// Rotten food is far worse.
const ROTTEN_RISK = 0.35;
export const RAW_RISK = { meat: 0.09, fish: 0.07, eggs: 0.03, milk: 0.03 };
const CUTS = { miner: 'digging', woodcutter: 'chopping wood', toolmaker: 'shaping sharp stone', hunter: 'the hunt', builder: 'building', crafter: 'craft work', soldier: 'weapons training' };

export const ILLNESSES = {
  cold:     { name: 'a bad cold', drain: 0.09, spreads: true },
  chill:    { name: 'a chest chill', drain: 0.16 },
  stomach:  { name: 'food poisoning', drain: 0.1, passes: 0.6 },
  water:    { name: 'water fever', drain: 0.15 },
  wound:    { name: 'an infected cut', drain: 0.17 },
  bruise:   { name: 'a bad bruise', drain: 0.03, passes: 0.7 },
  battle:   { name: 'a battle wound', drain: 0.13 },
  weary:    { name: 'a weakness fever', drain: 0.12 },
};

// Weighs up what this person has been exposed to and picks one illness.
export function catchIllness(sim, v) {
  const clean = sim.knownRecipes().some(r => r.hygiene), risks = [], add = (kind, weight, cause) => risks.push({ kind, weight, cause });
  const ill = law(sim, 'ill') ? [] : sim.villagers.filter(o => o !== v && !o.away && ILLNESSES[o.sick?.kind]?.spreads);
  const near = ill.sort((a, b) => opinion(sim, v, b) - opinion(sim, v, a))[0];
  if (sim.boils()) add('cold', 0.4, 'a change in the weather');
  else add('water', clean ? 0.3 : 0.8, 'drinking unboiled water');
  if (near) add('cold', 2.5, `caught from ${near.name}`);
  if (sim.season === 'Winter' && !v.gear.clothing) add('chill', 2.5, 'winter nights without warm clothes');
  else if (sim.season === 'Winter') add('cold', 1.2, 'the winter cold');
  if (sim.tickNo - (v.soaked ?? -1e6) < 144 && sim.season !== 'Summer') add('chill', 0.8, 'a soaking in the river');
  if (v.needs.warmth < 30) add('chill', 2, 'getting too cold');
  if (CUTS[v.trade] && v.age >= 14) add('wound', clean ? 0.4 : 1, `a cut from ${CUTS[v.trade]}`);
  if (v.needs.energy < 15) add('weary', 1.5, 'going too long without rest');
  let roll = sim.r() * risks.reduce((a, r) => a + r.weight, 0);
  const { kind, cause } = risks.find(r => (roll -= r.weight) <= 0) || risks[0];
  return { kind, name: ILLNESSES[kind].name, cause, day: sim.day };
}
// A wound under a bandage does far less harm, and heals sooner.
export const drain = v => (ILLNESSES[v.sick?.kind]?.drain ?? 0.14) * (v.sick?.dressed ? 0.35 : 1);
// The chance each night of shaking it off without medicine.
export const passes = v => Math.min(0.9, (ILLNESSES[v.sick?.kind]?.passes ?? 0.4) + (v.sick?.dressed ? 0.25 : 0));

// Wounds are for bandages, and so is anybody knocked about in a fight in the last two days. Medicine does for everything else, and for a wound when there are no bandages.
export const wounded = v => ['wound', 'bruise', 'battle'].includes(v.sick?.kind);
const battered = (sim, v) => !v.sick && v.health < 75 && sim.tickNo - (v.hurt ?? -1e6) < 288;
// Who to see to next, worst first, and what with. Null when there is nothing to be done for anybody.
export function treat(sim) {
  const best = kind => sim.knownRecipes().filter(r => r.kind === kind && sim.stock[r.id] > 0).sort((a, b) => b.value - a.value)[0], cure = best('medicine'), wrap = best('bandage');
  if (!cure && !wrap) return null;
  for (const p of sim.villagers.filter(v => !v.away && (v.sick || v.health < 45 || battered(sim, v))).sort((a, b) => a.health - b.health)) {
    const m = wrap && (wounded(p) && !p.sick.dressed || battered(sim, p)) ? wrap : p.sick || p.health < 45 ? cure : null;
    if (m) return { p, m };
  }
  return null;
}
// Called for every portion eaten. Returns food poisoning when a raw one was bad.
export function badMeal(sim, v, item) {
  const off = rotten(item);
  if (v.sick || !(sim.r() < (off ? ROTTEN_RISK : RAW_RISK[item] || 0))) return null;
  return { kind: 'stomach', name: ILLNESSES.stomach.name, cause: off ? `eating rotten ${variant(item).base}` : `eating raw ${item}`, day: sim.day };
}
