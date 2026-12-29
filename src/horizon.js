// The other island lies just too far away to see, until somebody there keeps a fire. Then there is smoke by day and a glow by night.
import { T, W, H } from './world.js';
import { fires } from './fire.js';
import { inside } from './homes.js';
import { dice } from './pets.js';
import { unlit } from './unlit.js';
import { peersOf, unmetPeers, tieWith } from './facing.js';

const NEAR = 4, NIGHT = 0.012, DAY = 0.003;   // how close to the sea, and each person's chance every ten minutes
const shores = new WeakMap();
function shore(world) {
  const had = shores.get(world); if (had) return had;
  const near = new Uint8Array(W * H);
  world.tiles.forEach((t, i) => { if (t > T.SHALLOW) return; const x = i % W, y = Math.floor(i / W); for (let a = Math.max(0, x - NEAR); a <= Math.min(W - 1, x + NEAR); a++) for (let b = Math.max(0, y - NEAR); b <= Math.min(H - 1, y + NEAR); b++) near[b * W + a] = 1; });
  shores.set(world, near); return near;
}
const dark = sim => sim.hour >= 18.5 || sim.hour < 6;
const alight = isle => fires(isle).length > 0;
// The island that was spotted, and all that can be made out from here: those spotted or visited.
export const spotted = sim => sim.sighted ? peersOf(sim).find(p => p.name === sim.sighted.isle) || peersOf(sim)[0] : null;
export const horizon = sim => peersOf(sim).map((p, no) => ({ no, name: tieWith(sim, p)?.contact ? p.name : null, lit: alight(p), met: !!tieWith(sim, p)?.contact, seen: spotted(sim) === p })).filter(p => p.met || p.seen).map(({ seen, ...p }) => p);
// Every tick, whoever is out and about near the sea may notice it. The longer it goes on, the likelier.
export function lookOut(sim) {
  if (calling(sim)) return;   // one mystery at a time
  const there = unmetPeers(sim).find(alight); if (!there) return;
  sim.glowing = (sim.glowing || 0) + 1;
  const near = shore(sim.world), chance = (dark(sim) ? NIGHT : DAY) * (1 + sim.glowing / 144);
  const v = sim.villagers.find(v => v.age >= 5 && !v.away && v.steps[0]?.do !== 'sleep' && near[v.y * W + v.x] && inside(sim, v) == null && dice(sim, v, 50) < chance);
  if (!v) return;
  sim.sighted = { day: sim.day, by: v.name, night: dark(sim), isle: there.name }; sim.glowing = 0;
  sim.note('sea', `${v.name} ${told(sim)}`, [v.id]); sim.remember(v, `I saw ${thing(sim)} far across the sea`);
}
// People who have never had a fire can't know what they are looking at.
const thing = sim => unlit(sim) ? sim.sighted.night ? 'a strange orange light' : 'a strange grey cloud rising from one spot' : sim.sighted.night ? 'the glow of a fire' : 'the smoke of a fire';
const told = sim => `sees ${thing(sim)} far across the sea. ${unlit(sim) ? 'Something is out there.' : `${sim.contact ? 'Yet more people' : 'Somebody else'} must live out there.`}`;
export const calling = sim => { const p = spotted(sim); return !!p && !tieWith(sim, p)?.contact; };
export const seen = sim => `${sim.sighted.by} saw ${thing(sim)} far across the sea, and nobody can get there to see what it is.`;
export const rumour = sim => ` ${sim.sighted.by} has seen ${thing(sim)} far across the sea, so there may be ${sim.contact ? 'more people out there' : 'other people'}, but nobody has met them or knows anything about them.`;
