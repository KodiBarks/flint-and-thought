// Which actions need the AI at the moment they are carried out. A plan is one call for the whole list, made beforehand;
// after that most of it is simple logic, and only talking, inventing, judging an unfamiliar idea and meeting people overseas ask again.
const chat = (v, o) => v.age >= 5 && o?.age >= 5;
function untested(sim, id) { const e = sim.pending.find(e => e.id === id); return !!e && !e.idea.verdict && !!sim.original(sim.judge(e.idea, e.puzzle), e.idea); }
const mark = yes => yes ? 'ai' : 'logic';
export function needs(sim, v, a) {   // something planned, or a job being seen through
  const j = a.def || a, kind = a.kind === 'job' ? j.kind : a.kind, key = a.job || a.key || '';
  return mark(sim.aiOn && (kind === 'talk' ? chat(v, sim.v(a.who)) : kind === 'invent' || kind === 'voyage' || key === 'invent' || key === 'voyage' || (kind === 'test' && untested(sim, j.exp))));
}
export const needsNow = (sim, v) => mark(sim.aiOn && v.steps[0]?.do !== 'pet' && v.steps.some(s => s.do === 'talk' ? chat(v, sim.v(s.who)) : s.do === 'ponder' || s.do === 'barter' || (s.do === 'test' && untested(sim, s.exp))));
