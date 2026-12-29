// The player's own words, heard by one villager or by everybody. They stay in mind for a day.
import { instructed } from './leads.js';
const LASTS = 144;
export function heard(sim, v) {
  const l = [v?.voice, sim.voice].filter(x => x && sim.tickNo - x.tick < LASTS); return l.sort((a, b) => b.no - a.no)[0] || null;
}
export function speak(sim, who, said) {
  const all = who === 'all', people = all ? sim.villagers : sim.villagers.filter(v => v.id === who), text = String(said ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 240);
  if (!people.length || !text) return 0;
  const word = { text, tick: sim.tickNo, day: sim.day, no: sim.heardNo = (sim.heardNo || 0) + 1 };
  if (all) sim.voice = word;
  // They finish what they are in the middle of, then think again with this in mind.
  for (const v of people) { if (!all) v.voice = word; v.plan = []; v.routine = []; v.task = null; if (v.age >= 3) sim.remember(v, `A voice from the sky told ${all ? 'us all' : 'me'}: “${text}”`); }
  instructed(sim, people, text);
  // The words themselves are kept apart from the chronicle's own text, which players can choose to share.
  sim.note('voice', all ? 'A voice from the sky speaks to everyone.' : `A voice only ${people[0].name} can hear speaks from the sky.`, all ? [] : [people[0].id]); sim.log.at(-1).words = text;
  return people.length;
}
