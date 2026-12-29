// Hints. When something nearly works, the clue says what to do next, so that is what they do next:
// whoever got the hint takes it up first, and the next idea has to do what the hint says.
import { RAW, RECIPES } from './items.js';

const DAY = 144, PATIENCE = 6;   // how many tries before giving it a rest
const live = sim => (sim.leads || []).filter(l => !l.until && RECIPES[l.id] && !sim.knows(l.id));

export function learn(sim, v, e, out) {
  const r = RECIPES[out?.like]; if (!r || !out.near || !out.meant || e.idea.blind || sim.knows(r.id)) return;
  sim.leads = (sim.leads || []).filter(l => !sim.knows(l.id) && !(l.until <= sim.tickNo));
  const old = sim.leads.find(l => l.id === r.id); if (old?.until) return;
  const { name, process, ingredients } = e.idea, have = Object.keys(ingredients);
  const lead = {
    id: r.id, by: v?.id ?? e.by, tick: sim.tickNo, tries: old?.tries || 0, hint: out.near, lacks: out.lacks, idea: { name, process, ingredients },
    // Every way of working it that has already been ruled out, so that none is tried twice.
    wrong: out.lacks === 'process' ? [...new Set([...(old?.wrong || []), process])] : [],
    // Once it is known how the thing has to be worked, later hints don't make them forget it.
    process: old?.process || (out.named ? r.process : undefined),
    named: !!out.named, need: out.need, keep: have.filter(i => r.needs.some(n => n.any.includes(i))),
  };
  sim.leads = [...sim.leads.filter(l => l.id !== r.id), lead].slice(-6);
}

// The hint this person should take up now. Their own come first; one left lying for half a day is anybody's.
export function leadFor(sim, v, mineOnly) {
  const ready = new Set(sim.frontier().map(r => r.id)), busy = new Set([...sim.pending.map(e => e.puzzle), ...sim.villagers.filter(o => o !== v && o.job === 'invent').map(o => o.puzzle?.id)]);
  for (const l of live(sim).sort((a, b) => (b.by === v?.id) - (a.by === v?.id) || a.tick - b.tick)) {
    const own = l.by === v?.id, free = sim.tickNo - l.tick > DAY / 2 || !sim.villagers.some(o => o.id === l.by && !o.away && !o.sick);
    if (!own && (mineOnly || !free)) continue;
    const id = ready.has(l.id) ? l.id : first(sim, l, ready);
    if (id && !busy.has(id)) return { ...l, target: id };
  }
  return null;
}
// Some hints say that something else has to come first: a hotter fire, a place to work, a tool or a material.
function first(sim, l, ready) {
  const r = RECIPES[l.id], pick = f => [...ready].find(id => f(RECIPES[id]));
  if (r.heat > sim.maxHeat()) return pick(x => x.heat_out >= r.heat);
  if (r.station && !sim.has(r.station)) return ready.has(r.station) ? r.station : null;
  if (r.cap && !sim.capAround(r.cap)) return pick(x => x.caps?.[r.cap]);
  const n = r.needs.find(n => !n.any.some(a => sim.accessible(a)));
  return n ? pick(x => n.any.includes(x.id)) || pick(x => n.any.some(i => RAW[i]?.cap && x.caps?.[RAW[i].cap])) : null;
}
export const told = l => l.voice ? `A voice from the sky told us how: “${l.voice}”. So ${l.hint}.` : `Last time we tried to ${l.idea.process} ${Object.keys(l.idea.ingredients).join(' + ')} for "${l.idea.name}", and learned this: ${l.hint}.`;

// What the next idea must do for the hint to have been followed. Says what is wrong, or nothing if it's right.
export function strays(l, idea, work) {
  if (l.target !== l.id) return '';
  const has = Object.keys(idea.ingredients), lost = l.keep.filter(i => !has.includes(i));
  if (l.process && !work(l.process, idea.process)) return `the process must be ${l.process}`;
  if (l.lacks === 'ingredient' && l.need?.length && !l.need.some(i => has.includes(i))) return `it must use ${l.need.join(' or ')}`;
  if (l.lacks === 'process') {
    if (l.named ? !work(RECIPES[l.id].process, idea.process) : l.wrong.some(p => work(p, idea.process))) return l.named ? `the process must be ${RECIPES[l.id].process}` : `the process must not be ${l.wrong.join(' or ')}`;
  }
  if (l.lacks === 'fewer' && has.length >= Object.keys(l.idea.ingredients).length) return 'it must use fewer materials';
  return ['ingredient', 'process', 'fewer'].includes(l.lacks) && lost.length ? `it must still use ${lost.join(' and ')}` : '';
}
// If the hint is ignored again, they do as it says with what they had last time.
export function heed(l, idea, work, processes) {
  const was = l.idea.ingredients, out = { ...idea, ingredients: { ...was } };
  if (l.lacks === 'fewer') out.ingredients = Object.fromEntries(l.keep.map(i => [i, was[i]]));
  if (l.lacks === 'ingredient') out.ingredients = { ...Object.fromEntries(l.keep.map(i => [i, was[i]])), [l.need[0]]: idea.ingredients[l.need[0]] || 2 };
  if (l.lacks === 'process') out.process = l.named ? RECIPES[l.id].process : l.wrong.some(p => work(p, idea.process)) ? processes.find(p => !l.wrong.some(w => work(w, p))) || idea.process : idea.process;
  if (l.process) out.process = l.process;
  return Object.keys(out.ingredients).length ? out : idea;
}
// Told by the player to boil water, they do just that, if they have what it takes. Whoever hears it takes it up next.
const BOIL = /\b(boil|heat|warm|cook)\w*\b.*\bwater\b|\bwater\b.*\b(boil|heat|warm|cook)/i;
export function instructed(sim, people, text) {
  if (!BOIL.test(text) || /\b(don.?t|do not|never|stop|without)\b/i.test(text) || !sim.frontier().some(r => r.id === 'boiled water')) return;
  const v = [...people].filter(v => v.age >= 14 && !v.away && !v.sick).sort((a, b) => b.skills.thinker - a.skills.thinker)[0]; if (!v) return;
  sim.leads = [...(sim.leads || []).filter(l => l.id !== 'boiled water'), { id: 'boiled water', by: v.id, tick: sim.tickNo, tries: 0, voice: text, hint: 'the water has to be heated over the fire in a pot', lacks: 'process', process: 'heat', named: true, wrong: [], keep: ['water'], idea: { name: 'boiled water', process: 'heat', ingredients: { water: 2 } } }].slice(-6);
}
// A hint that leads nowhere after a good many tries is left alone for a few days.
export function spend(sim, puzzle) {
  const l = live(sim).find(l => l.id === puzzle.lead?.id); if (l && ++l.tries >= PATIENCE) l.until = sim.tickNo + DAY * 3;
}
// Villages from before hints were followed up still have them in their notes.
export function recall(sim) {
  if (sim.leads) return; sim.leads = [];
  for (const n of sim.notes.slice(-25)) {
    const m = /^(\w+) (.+?) for "(.+?)": /.exec(n.text); if (!m || sim.tickNo - n.day * DAY > DAY * 12) continue;
    const idea = { name: m[3], purpose: '', process: m[1], ingredients: Object.fromEntries(m[2].split(' + ').map(i => [i, 2])) };
    if (Object.keys(idea.ingredients).every(i => sim.info(i))) learn(sim, null, { idea }, sim.judge(idea, n.puzzle));
  }
}
