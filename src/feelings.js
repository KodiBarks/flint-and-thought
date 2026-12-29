// What people think of each other. Every pair shares a bond, and each of the two leans a little warmer or cooler than it,
// so one can care more than the other.
const clamp = (n, m = 100) => Math.max(-m, Math.min(m, n));
const of = (sim, a, b) => sim.rel[sim.key(a, b)];
const view = (x, id) => clamp(x.aff + (x.lean?.[id] || 0));

// What `a` thinks of `b`, from -100 to 100.
export const opinion = (sim, a, b) => { const x = of(sim, a, b); return x ? view(x, a.id) : 0; };
export const lowest = (key, x) => Math.min(...key.split('-').map(i => view(x, +i)));
export const between = (sim, a, b) => (opinion(sim, a, b) + opinion(sim, b, a)) / 2;
// Something changes how `a` sees `b` by `n`. A little of it comes back the other way.
const BACK = 0.3;
export function feel(sim, a, b, n) {
  const x = sim.bond(a, b), was = view(x, a.id); x.lean ||= {};
  x.aff = clamp(x.aff + n * BACK); x.lean[a.id] = clamp(clamp(was + n) - x.aff, 80);
}
// Everybody takes to some people more than others, for no particular reason. It shows as they talk, and old grudges soften.
const taste = (a, b) => ((a.id * 7919 + b.id * 104729 + a.id * b.id * 31) % 25) - 12;
export function warmTo(sim, a, b) {
  const x = sim.bond(a, b); x.lean ||= {};
  for (const [v, o] of [[a, b], [b, a]]) { const n = x.lean[v.id] || 0; x.lean[v.id] = n + (taste(v, o) - n) * 0.15; }
}
// Islands from before people had views of their own.
export function firstViews(sim) {
  for (const [k, x] of Object.entries(sim.rel)) if (!x.lean && x.met > 0) { const [a, b] = k.split('-').map(i => ({ id: +i })), much = 1 - 0.85 ** x.met; x.lean = { [a.id]: taste(a, b) * much, [b.id]: taste(b, a) * much }; }
}
