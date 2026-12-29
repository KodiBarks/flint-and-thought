// Troubles the villagers have really run into, and the inventions that put an end to them.
import { wounded } from './illness.js';
import { RECIPES } from './items.js';
import { idle, useful } from './supply.js';
import { choices } from './food.js';
import { mood } from './homes.js';
import { CHILLY } from './climate.js';
import { fireless } from './fire.js';
import { BOATS } from './boats.js';
import { FOOTSORE } from './conditions.js';
import { calling, seen } from './horizon.js';

const some = l => l.length === 1 ? l[0].name : l.length === 2 ? `${l[0].name} and ${l[1].name}` : `${l[0].name} and ${l.length - 1} others`;
const RECENT = 2;   // a trouble still counts for somebody for this many days
// `now` gives what is happening and to whom, if it is, and `cure` says whether an invention would deal with it.
const about = (l, text) => l.length ? [text(some(l), l), l] : null;
const TROUBLES = [
  { key: 'shelter', title: 'Nowhere to shelter', cure: r => !!r.home,
    now: s => about(s.villagers.filter(v => v.house == null), (n, l) => `${n} ${l.length > 1 ? 'have' : 'has'} to sleep in the open.`) },
  { key: 'fire', title: 'We have no way of keeping warm', cure: r => !!r.heat_out,
    now: s => about(s.villagers.filter(v => v.needs.warmth < CHILLY), n => `${n} got badly cold.`) || (!s.knownRecipes().some(r => r.heat_out) && ['Nights are cold and dark, and nothing we have keeps us warm.', s.villagers]) },
  { key: 'clothes', title: 'Cold away from the fire', cure: r => r.kind === 'clothing',
    now: s => s.knownRecipes().some(r => r.heat_out) && about(s.villagers.filter(v => v.needs.warmth < CHILLY), n => `${n} got badly cold even though we have fire.`) },
  { key: 'raw', title: 'Raw food makes people ill', cure: r => r.makes === 'cooked',
    now: s => about(s.villagers.filter(v => /eating raw/.test(v.sick?.cause)), (n, l) => `${n} fell ill from ${l[0].sick.cause}.`) || (s.rawLesson && !s.problems.some(p => p.key === 'raw') && [`${s.rawLesson.name} fell ill from eating raw ${s.rawLesson.item}.`, s.villagers.filter(v => v.name === s.rawLesson.name)]) },
  { key: 'rot', title: 'Food goes rotten', cure: r => r.makes === 'preserved',
    now: s => s.spoilt >= 10 && [`${s.spoilt} portions went rotten in one night.`, s.villagers] },
  { key: 'fever', title: 'The water makes people ill', cure: r => r.id === 'boiled water',
    now: s => about(s.villagers.filter(v => v.sick?.name === 'water fever'), n => `${n} caught water fever.`) },
  { key: 'medicine', title: 'No medicine for the ill', cure: r => r.kind === 'medicine',
    now: s => about(s.villagers.filter(v => v.sick), n => `${n} fell ill, and nobody knew how to help.`) },
  { key: 'wounds', title: 'Wounds are left open', cure: r => r.kind === 'bandage',
    now: s => about(s.villagers.filter(wounded), (n, l) => `${n} ${l.length > 1 ? 'have' : 'has'} a wound and nothing to bind it with.`) },
  { key: 'hunt', title: 'Hunting without a real weapon', cure: r => (r.caps?.hunt || 0) >= 1,
    now: s => about(s.villagers.filter(v => v.steps.some(x => x.crude)), n => `${n} went hunting with only a flake in the hand, which is slow and brings home little.`) },
  { key: 'river', title: 'The river is in the way', cure: r => r.kind === 'bridge',
    now: s => s.bridgePlan && ['People keep having to wade across the same stretch of river.', s.villagers.filter(v => s.tickNo - (v.soaked ?? -1e6) < 288)] },
  { key: 'distance', title: 'Long walks and heavy loads wear us out', cure: r => !!r.caps?.ride || r.id === 'cart' || r.id === 'motor car',
    now: s => { const l = s.villagers.filter(v => v.trek >= FOOTSORE); return l.length >= 3 && about(l, (n, l) => `${n} are footsore. Everything we need is a long way off, and we carry it all home ourselves.`); } },
  { key: 'horizon', title: 'Something lies across the sea', cure: r => !!BOATS[r.id],
    now: s => calling(s) && [seen(s), s.villagers] },
  { key: 'bed', title: 'Sore from sleeping badly', cure: r => r.kind === 'bed',
    now: s => mood(s) < 45 && ['Most of the village wakes up sore and uncomfortable.', s.villagers.filter(v => v.needs.comfort < 45)] },
];
const spare = item => ({ key: `idle:${item}`, title: `Find a use for ${item}`, cure: r => r.kind !== 'practice' && r.needs.some(n => choices(r, n).includes(item)) });
const trouble = key => key.startsWith('idle:') ? spare(key.slice(5)) : TROUBLES.find(t => t.key === key);

// Cooking and boiling both need a fire, so without one, working out fire is the first step. Boiling needs a pot as well, and a boat needs something to fell a tree with.
const helps = (sim, key, r) => trouble(key).cure(r) || key === 'horizon' && !!r.caps?.chop && !sim.knownRecipes().some(k => k.caps?.chop) || key === 'fever' && !!r.caps?.boil && !sim.knownRecipes().some(k => k.caps?.boil) || (key === 'raw' || key === 'fever') && !!r.heat_out && !sim.knownRecipes().some(k => k.heat_out);

// What a failed idea was meant to put right, in a sentence.
export const aimOf = n => n.problem || RECIPES[n.puzzle]?.why || '';
// Was this failed idea a try at this problem?
const triedFor = (sim, p, n) => p.key.startsWith('idle:') ? new RegExp(`\\b${p.key.slice(5)}\\b`).test(`${n.text} ${n.problem || ''}`) : !!RECIPES[n.puzzle] && helps(sim, p.key, RECIPES[n.puzzle]);
const MEMORY = 12, SHOWN = 5;   // tries kept for each problem, and how many of the latest the page lists
const brief = n => ({ day: n.day, by: n.by, text: n.text, dropped: n.dropped });
const keep = (p, n) => { p.attempts = [...p.attempts || [], brief(n)].slice(-MEMORY); };
// Tries made before anybody saw it as a problem, or before tries were kept, are found in the notes.
const recalled = (sim, p) => sim.notes.filter(n => (!p.solved || n.day <= p.solved.day) && triedFor(sim, p, n)).map(brief).slice(-MEMORY);
// Writes a failure down, both in the village's notes and beside every open problem it was meant to solve.
export function jot(sim, n) {
  sim.notes.push(n); if (sim.notes.length > 60) sim.notes.shift();
  for (const p of sim.problems || []) if (!p.solved && p.attempts && triedFor(sim, p, n)) keep(p, n);
}
// How a discovery was made: what they really used, or for things learned some other way, the usual recipe.
function recipeOf(sim, id) {
  const d = sim.discoveries?.[id], r = sim.recipe(id); if (d?.with) return d.with;
  return r && { process: r.process, ingredients: Object.fromEntries(r.needs.map(n => [n.any.find(a => sim.accessible(a)) || n.any[0], n.qty])) };
}

export function notice(sim) {
  const list = sim.problems ||= [], known = sim.knownRecipes();
  const meet = (key, text, who = []) => {
    let p = list.find(p => p.key === key);
    if (!p) { if (known.some(trouble(key).cure)) return; list.push(p = { key, text, since: sim.day, last: sim.day, days: 1, solved: null }); }
    if (p.solved) return;
    p.folk ||= {}; for (const v of who) p.folk[v.id] = sim.day;
    if (p.last !== sim.day) p.days++;
    p.last = sim.day; p.text = text;
  };
  for (const t of TROUBLES) { const it = t.now(sim); if (it) meet(t.key, ...it); }
  for (const i of idle(sim)) meet(`idle:${i}`, `We have ${sim.stock[i]} ${i} lying about.`);
  for (const p of list) {
    if (p.solved) continue;
    const fix = known.find(trouble(p.key).cure); if (fix) p.solved = { by: fix.id, who: sim.discoveries?.[fix.id]?.by || '', day: sim.discoveries?.[fix.id]?.day ?? sim.day };
    if (p.solved && sim.focus?.key === p.key) sim.focus = null;   // done: the leader picks something else tonight
  }
  for (const p of list) p.attempts ||= recalled(sim, p);
  if (sim.focus && list.some(p => p.key === sim.focus.key) && !reachable(sim, sim.focus.key)) sim.focus = null;   // no use asking for what nobody can do yet
  // A useless pile that has gone is no longer a problem. Only the latest solutions are kept.
  const done = list.filter(p => p.solved).sort((a, b) => b.solved.day - a.solved.day).slice(0, 25);
  sim.problems = list.filter(p => p.solved ? done.includes(p) : !p.key.startsWith('idle:') || (sim.stock[p.key.slice(5)] || 0) >= 5 && !useful(sim, p.key.slice(5)));
}
// How many people a trouble has touched lately.
const hurt = (sim, p) => Object.entries(p.folk || {}).filter(([id, day]) => sim.day - day <= RECENT && sim.v(+id)).length;
// Can anybody do something about it with what the village has and knows? The simplest inventions are never far off. People may also think up clothes, beds, remedies and weapons of their own.
const OWN_IDEAS = ['clothes', 'bed', 'medicine', 'hunt'];
const reachable = (sim, key) => key.startsWith('idle:') || (sim.aiOn && OWN_IDEAS.includes(key)) ||
  sim.knownRecipes().some(r => trouble(key).cure(r)) || Object.values(RECIPES).some(r => r.era === 0 && !sim.knows(r.id) && trouble(key).cure(r)) || sim.frontier().some(r => helps(sim, key, r));
// How pressing a trouble is, from 0 to about 5: how many it touches, and how much harm it can do.
const DANGER = { fire: 1.5, fever: 1.5, medicine: 1.5, wounds: 1, raw: 1.2, shelter: 1, clothes: 1, river: 0.5, horizon: -0.6, bed: -0.7 };
const urgency = (sim, p) => { const n = hurt(sim, p); return n && !p.key.startsWith('idle:') ? Math.max(0, 3 * n / Math.max(1, sim.villagers.length) + (DANGER[p.key] || 0)) : 0; };
export const LEVELS = ['Critical', 'High', 'Normal', 'Low'];
const level = score => LEVELS[score >= 3.2 ? 0 : score >= 2.1 ? 1 : score >= 1 ? 2 : 3];
const worst = (sim, r) => (sim.problems || []).filter(p => !p.solved && !p.key.startsWith('idle:') && helps(sim, p.key, r)).map(p => ({ p, n: hurt(sim, p), u: urgency(sim, p) })).sort((a, b) => (b.p.key === sim.focus?.key) - (a.p.key === sim.focus?.key) || b.u - a.u)[0];
// How much an invention matters: more the more pressing its problem is, and more again if the leader asks for it.
export function wanted(sim, r, base) {
  const w = worst(sim, r); if (!w) return base;
  return Math.max(base, 1.5) * (1 + 0.27 * w.u) * (w.p.key === sim.focus?.key ? 1.4 : 1);
}
export function affects(sim, r) {
  const w = worst(sim, r); if (!w) return '';
  return (w.n > 1 ? ` This troubles ${w.n} of us.` : '') + (w.p.key === sim.focus?.key ? ` ${sim.focus.by}, who leads us, asks for this before anything else.` : '');
}
// For the page: who is on it, and how many tries have failed. What the answer might be is never given away.
export function report(sim) {
  // A fire that has gone out, or that nobody has built, is a problem only until it burns again, so it isn't kept.
  const out = sim.knows('campfire') && fireless(sim), built = sim.structures.some(s => s.type === 'campfire'), on = sim.villagers.filter(v => (sim.board || []).some(j => j.urgent && j.key === v.job)).map(v => v.name);
  const live = out ? [{ key: 'out', live: true, title: built ? 'The fire has gone out' : 'We have no fire', text: 'Without one there is no warmth, cooked food or safe water.', since: sim.day, last: sim.day, days: 1, solved: null, affects: sim.villagers.length, urgency: 9, beyond: false, priority: 'Critical', tries: 0, ideas: [], thinking: [], doing: on }] : [];
  return live.concat((sim.problems || []).map(p => {
    const t = trouble(p.key), tries = p.attempts || recalled(sim, p), item = p.key.startsWith('idle:') && p.key.slice(5), out = { key: p.key, title: t.title, text: p.text, since: p.since, last: p.last, days: p.days, solved: p.solved && { ...p.solved, how: recipeOf(sim, p.solved.by) }, attempts: tries.slice(-SHOWN).reverse(), earlier: Math.max(0, tries.length - SHOWN), affects: hurt(sim, p), urgency: urgency(sim, p) };
    out.beyond = !reachable(sim, p.key);
    out.priority = p.key === 'fire' ? 'Critical' : out.beyond ? 'Low' : level(out.urgency + (p.key === sim.focus?.key ? 1 : 0));   // what the leader asks for goes up a step
    if (p.solved) return out;
    const ids = new Set(Object.values(RECIPES).filter(r => !sim.knows(r.id) && helps(sim, p.key, r)).map(r => r.id));
    const on = (id, text, used) => item ? used?.[item] || new RegExp(`\\b${item}\\b`).test(text || '') : ids.has(id);
    return { ...out, tries: item ? 0 : [...ids].reduce((n, id) => n + (sim.fails[id] || 0), 0),
      ideas: sim.pending.filter(e => on(e.puzzle, e.problem, e.idea.ingredients)).map(e => ({ who: e.byName, name: e.idea.name, busy: !!e.busy })),
      thinking: sim.villagers.filter(v => v.job === 'invent' && v.puzzle && on(v.puzzle.id, v.puzzle.text)).map(v => v.name) };
  }));
}
