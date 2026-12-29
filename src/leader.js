// The village leader: chosen by the others, still works like everybody else, and says what matters most.
import { opinion, feel } from './feelings.js';
import { report } from './problems.js';
import { hearing } from './crime.js';
import { uneasy } from './arms.js';
import { settleLaws, settleQuarrels } from './laws.js';

const TERM = 12, VOTERS = 7;   // a year between votes, and how many grown villagers make a village worth leading
const grown = sim => sim.villagers.filter(v => v.age >= 18);
export const leader = sim => sim.villagers.find(v => v.trade === 'leader') || null;

// Everyone backs whoever they like and trust best. Skill at leading counts, and so does having led well before.
export function vote(sim) {
  const people = grown(sim), votes = new Map(people.map(v => [v, 0])), worth = (v, o) => opinion(sim, v, o) + o.skills.leader * 0.5 + Math.min(o.age, 60) * 0.2 + (o.trade === 'leader' ? 8 : 0);
  for (const v of people) { const pick = people.filter(o => o !== v).sort((a, b) => worth(v, b) - worth(v, a) || a.id - b.id)[0]; if (pick) votes.set(pick, votes.get(pick) + 1); }
  const all = v => people.reduce((n, o) => n + (o === v ? 0 : worth(o, v)), 0);
  const [who, n] = [...votes].sort((a, b) => b[1] - a[1] || all(b[0]) - all(a[0]))[0] || [];
  return who && { who, votes: n, of: people.length };
}
// At night, once people know each other, when there is no leader or the leader has served a year.
export function election(sim) {
  const now = leader(sim);
  if (now && sim.day - sim.led.since < TERM || sim.day - (sim.began || 1) < 2 || grown(sim).length < VOTERS) return;
  const { who, votes, of } = vote(sim), say = `with ${votes} of ${of} voices`;
  sim.led = { since: sim.day, votes, of };
  if (who === now) return sim.note('trade', `The village asks ${who.name} to go on leading, ${say}.`, [who.id]);
  if (now) { now.trade = now.craft || null; now.craft = null; now.tradeDay = sim.day; sim.remember(now, `I handed the leading of the village to ${who.name}`); }
  // Leading takes little of the day, so they carry on with the work they did before.
  who.craft = who.trade; who.trade = 'leader'; who.tradeDay = sim.day; who.asking = false; sim.focus = null;
  sim.note('trade', `The village chooses ${who.name} as its leader, ${say}${now ? `, after ${now.name}` : ''}.`, [who.id]);
  sim.remember(who, 'The village chose me to lead');
}

// Kinds of work a leader can call for, when no particular problem matters more.
const CALLS = [
  { key: 'food', title: 'Bring in more food', trades: ['forager', 'fisher', 'hunter', 'farmer', 'cook'] },
  { key: 'building', title: 'Build and repair', trades: ['builder', 'woodcutter'] },
  { key: 'making', title: 'Make tools and goods', trades: ['toolmaker', 'crafter', 'miner'] },
  { key: 'safety', title: 'Keep the village safe', trades: ['soldier', 'guard'], when: uneasy },
];
// What the leader could ask for, most pressing first.
export function agenda(sim) {
  const open = report(sim).filter(p => !p.solved && !p.live && !p.beyond && !p.key.startsWith('idle:') && p.affects).sort((a, b) => b.urgency - a.urgency || b.days - a.days).slice(0, 6).map(p => ({ key: p.key, title: p.title, text: `${p.priority}. ${p.text} Affects ${p.affects} of ${sim.villagers.length} people.` }));
  const calls = CALLS.filter(c => !c.when || c.when(sim)).map(c => ({ key: c.key, title: c.title, text: c.key === 'food' ? `We have food for ${(sim.foodDays || 0).toFixed(1)} days.` : '' }));
  return (sim.foodDays || 0) < 1 ? [calls[0], ...open, ...calls.slice(1)] : [...open, ...calls];
}
export function setFocus(sim, key, say = '') {
  const v = leader(sim), c = agenda(sim).find(c => c.key === key); if (!v || !c) return false;
  const changed = sim.focus?.key !== key;
  sim.focus = { key, title: c.title, say, by: v.name, day: sim.day };
  if (changed) sim.note('trade', `${v.name} asks the village to put this first: ${c.title.toLowerCase()}.${say ? ` “${say}”` : ''}`, [v.id]);
  return true;
}
// Each night the leader settles what comes first tomorrow. With an AI they think it over, and without one they pick the most pressing.
export function guide(sim) {
  election(sim); hearing(sim); settleQuarrels(sim); settleLaws(sim);
  if (!leader(sim)) { sim.focus = null; return; }
  if (!sim.aiOn) setFocus(sim, agenda(sim)[0].key);
  else if (!sim.asks.some(a => a.type === 'lead')) sim.asks.push({ type: 'lead', tick: sim.tickNo });
}
// Work the leader has called for goes a little further up the list.
export const called = (sim, trade) => CALLS.find(c => c.key === sim.focus?.key)?.trades.includes(trade) ? 1.3 : 1;

// About once a day the leader goes round: people who are down first, then a word with those who don't get on.
export function rounds(sim, v) {
  const low = sim.villagers.filter(o => o !== v && !o.away && o.age >= 6 && !o.steps.some(s => s.do === 'sleep')).sort((a, b) => a.needs.social + a.needs.fun - b.needs.social - b.needs.fun);
  return low.slice(0, 3);
}
export function hearten(sim, v, o) {
  if (!o) return;
  const k = 1 + v.skills.leader / 60, up = n => Math.min(100, n);
  o.needs.social = up(o.needs.social + 8 * k); o.needs.fun = up(o.needs.fun + 5 * k); v.needs.social = up(v.needs.social + 6); feel(sim, o, v, 3 * k);
  const foe = sim.villagers.find(p => p !== o && p !== v && opinion(sim, o, p) < -12);
  if (foe) { feel(sim, o, foe, 5 * k); sim.remember(o, `${v.name} talked me round about ${foe.name}`); }
}
