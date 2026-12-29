import { lowest } from './feelings.js';
// Laws the leader has made. Some change how everybody lives; one in the leader's own words is kept in mind when people plan.
const MOST = 5, OWN = 2, SETTLED = 6;   // laws at once, how many may be in the leader's own words, and days before an unneeded one is dropped
const quarrels = sim => Object.entries(sim.rel).filter(([k, x]) => lowest(k, x) < -12 && k.split('-').every(i => sim.v(+i)));
export const LAWS = [
  { key: 'raw', text: 'Nobody eats raw meat or fish unless they are starving', need: s => !!s.rawLesson && (s.foodDays || 0) > 0.8 },
  { key: 'ill', text: 'The ill rest until they are well, and keep away from others', need: s => s.villagers.filter(v => v.sick).length >= 2 },
  { key: 'fresh', text: 'Take no more fresh food than we can eat', need: s => (s.spoilt || 0) >= 10 && (s.foodDays || 0) > 1 },
  { key: 'share', text: 'Every home shares its food with whoever is hungry', need: s => s.villagers.some(v => v.needs.food < 25) },
  { key: 'evening', text: 'Everyone gathers together in the evening', need: s => s.villagers.reduce((n, v) => n + v.needs.social + v.needs.fun, 0) / Math.max(1, s.villagers.length) < 90 },
  { key: 'peace', text: 'Quarrels are brought to the leader and settled with words', need: s => quarrels(s).length > 0 },
];
// Two more, for when people have wronged each other.
const lately = (s, kind) => (s.crimes || []).some(c => c.kind === kind && s.day - c.day <= 4);
LAWS.push(
  { key: 'theft', text: 'Whoever steals gives it back and works two days for the village', need: s => lately(s, 'theft') },
  { key: 'blows', text: 'Nobody raises a hand against another', need: s => lately(s, 'fight') },
);
export const law = (sim, key) => (sim.laws || []).some(l => l.key === key);
const chief = sim => sim.villagers.find(v => v.trade === 'leader');

// `what` is the key of a known law, or a rule in the leader's own words.
export function makeLaw(sim, what) {
  const v = chief(sim), list = sim.laws ||= [], known = LAWS.find(l => l.key === what), text = known ? known.text : String(what ?? '').replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim().slice(0, 90);
  if (!v || list.length >= MOST || text.length < 8 || list.some(l => l.key === what || l.text.toLowerCase() === text.toLowerCase()) || (!known && list.filter(l => !l.key).length >= OWN)) return false;
  list.push({ key: known ? known.key : null, text, by: v.name, day: sim.day });
  sim.note('trade', `${v.name} makes a law: ${text}.`, [v.id]);
  return true;
}
export function dropLaw(sim, l) {
  const v = chief(sim); if (!v || !(sim.laws || []).includes(l)) return false;
  sim.laws = sim.laws.filter(x => x !== l); sim.note('trade', `${v.name} ends the law: ${l.text}.`, [v.id]); return true;
}
// Laws that could be made now, the ones that would help today first.
export const possible = sim => LAWS.filter(l => !law(sim, l.key)).map(l => ({ ...l, now: !!l.need(sim) })).sort((a, b) => b.now - a.now);
// Without an AI to think it over, a leader makes a law when there is a need and ends it once there has been none for a while.
export function settleLaws(sim) {
  for (const l of sim.laws || []) if (LAWS.find(x => x.key === l.key)?.need(sim)) l.needed = sim.day;
  if (sim.aiOn || !chief(sim)) return;
  const old = (sim.laws || []).find(l => l.key && sim.day - (l.needed ?? l.day) >= SETTLED), next = possible(sim)[0];
  if (old) dropLaw(sim, old); else if (next?.now) makeLaw(sim, next.key);
}
// What the laws themselves do each day.
export function gather(sim) {
  if (law(sim, 'evening')) for (const v of sim.villagers) if (!v.away && !(v.sick && law(sim, 'ill'))) { v.needs.social = Math.min(100, v.needs.social + 14); v.needs.fun = Math.min(100, v.needs.fun + 10); }
}
export function settleQuarrels(sim) { if (law(sim, 'peace') && chief(sim)) for (const [, x] of quarrels(sim)) x.aff += 4; }
