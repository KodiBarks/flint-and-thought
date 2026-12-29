// Every pair of islands has a history of its own, kept in a `tie` that both share: first contact, words, deals, anger, hearts.
// The rules for trade, war and moving are about "us" (sim) and "them" (sim.peer, sim.tie). `facing` turns two islands towards each other while such a rule runs.
export const peersOf = sim => sim.ties ? [...sim.ties.keys()] : sim.peer ? [sim.peer] : [];
export const tieWith = (sim, other) => sim.ties?.get(other) || sim.tie;
export const allTies = sim => sim.ties ? [...sim.ties.values()] : sim.tie ? [sim.tie] : [];
export const metPeers = sim => peersOf(sim).filter(p => tieWith(sim, p)?.contact);
export const unmetPeers = sim => peersOf(sim).filter(p => !tieWith(sim, p)?.contact);
export const atWar = sim => allTies(sim).some(t => t.war);
// The island by that name. Things saved before there could be more than one other island don't name it.
export const islandOf = (sim, name) => peersOf(sim).find(p => p.name === name) || sim.peer;
// Which half of the shared history is this island's: 0 or 1.
export const side = (sim, other) => sim.tongueNo > other.tongueNo ? 1 : 0;
export function facing(sim, other, fn) {
  if (!sim.ties || sim.peer === other && other.peer === sim) return fn();
  const was = [sim.peer, sim.tie, other.peer, other.tie], tie = sim.ties.get(other);
  sim.peer = other; other.peer = sim; sim.tie = other.tie = tie;
  try { return fn(); } finally { [sim.peer, sim.tie, other.peer, other.tie] = was; }
}
// The first other island for which the rule gives an answer.
export function across(sim, rule) { for (const p of peersOf(sim)) { const out = facing(sim, p, () => rule(p)); if (out) return out; } return null; }
