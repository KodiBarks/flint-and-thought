// Making an old home into a better one. Nobody is told to: once a better kind of home is known, the grown-ups who live in a
// poorer one are told what it could become, and each family makes up its own mind.
import { room, houses, homeOf, homeName, residents, households, roofless } from './homes.js';
import { maker, holders } from './tasks.js';

const ENOUGH_FOOD = 0.7;   // days of food below which nobody thinks about a nicer house
const a = s => `${/^[aeiou]/.test(s) ? 'an' : 'a'} ${s}`;

// The roomiest kind of home this one could be made into with what the island has.
export function better(sim, h, canMake = maker(sim)) {
  return sim.knownRecipes().filter(r => r.home > room(sim, h) && r.needs.every(n => n.any.some(i => canMake(i)))).sort((x, y) => y.home - x.home)[0];
}
export const upgrader = (sim, id) => sim.villagers.find(v => v.job === `upgrade:${id}` || v.task?.key === `upgrade:${id}`);
// The upgrade somebody could choose for their own home, if there is one and this is a time for it.
// People without a roof come first, and only so many families have the builders in at once.
export function upgradeFor(sim, v, canMake) {
  const h = v.age >= 18 && !v.away && !v.sick && homeOf(sim, v); if (!h || roofless(sim) || sim.foodDays < ENOUGH_FOOD || upgrader(sim, h.id)) return null;
  const under = houses(sim).filter(s => upgrader(sim, s.id)).length; if (under >= Math.max(2, Math.ceil(households(sim).length / 4))) return null;
  const r = better(sim, h, canMake); if (!r) return null;
  const live = residents(sim, h).length;
  return { key: `upgrade:${h.id}`, kind: 'upgrade', place: h.id, recipe: r.id, trade: 'builder', text: `Upgrade ${homeName(sim, h) ? `the ${homeName(sim, h)}` : `the ${h.type}`} to ${a(r.id)}`,
    prio: 1.8 + live / room(sim, h) + (v.needs.comfort < 50 ? 1 : 0),   // how much they'd like it, when there is no AI to ask
    why: `Home is ${a(h.type)} for ${room(sim, h)}, with ${live} living there. The village now knows how to build ${a(r.id)}: room for ${r.home}, and more comfort every night` };
}
export function rebuild(sim, v, h, r, made) {
  const old = { ...sim.salvage(h) }, was = h.type;
  h.type = r.id; h.made = made; h.wear = 0; h.upgraded = { by: v.id, who: v.name, day: sim.day, from: was };
  const name = homeName(sim, h); sim.note('build', `${v.name} upgrades ${name ? `the ${name} from ${a(was)}` : a(was)} to ${a(r.id)}.`, residents(sim, h).map(o => o.id));
  for (const o of residents(sim, h)) if (o.age >= 5) { o.needs.comfort = Math.min(100, (o.needs.comfort ?? 60) + 10); sim.remember(o, o === v ? `I turned our ${was} into ${a(r.id)}` : `${v.name} turned our ${was} into ${a(r.id)}`); }
  return old;
}
// Word gets round once when a better kind of home is discovered, so that every family has it on their mind.
export function tidings(sim) {
  const best = sim.knownRecipes().filter(r => r.home).sort((x, y) => y.home - x.home)[0]; if (!best || sim.bestHome === best.id) return;
  sim.bestHome = best.id;
  const poorer = houses(sim).filter(h => room(sim, h) < best.home && residents(sim, h).length); if (!poorer.length) return;
  sim.note('home', `Now that people know how to build ${a(best.id)}, families wonder about upgrading their own homes.`);
  for (const h of poorer) for (const v of residents(sim, h)) if (v.age >= 18) sim.remember(v, `We could turn our ${h.type} into ${a(best.id)}, with more room and comfort`);
}
