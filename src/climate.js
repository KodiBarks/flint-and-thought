// The weather, and what it does to people.
import { inside, homeOf } from './homes.js';
import { fires, reach } from './fire.js';
export { fires };

export const SEASON_DAYS = 3;
const DAY = 144, NOON = 72;   // in ticks
// Degrees at the middle of each season's day, and how far a night falls below it.
const MIDDAY = { Spring: 14, Summer: 26, Autumn: 12, Winter: 0 }, ORDER = ['Spring', 'Summer', 'Autumn', 'Winter'];
const NIGHT = 9;
// Every day is a little warmer or colder than the season usually is.
const whim = (seed, day) => { const x = Math.sin((seed % 9973) * 12.9898 + day * 78.233) * 43758.5453; return (x - Math.floor(x) - 0.5) * 6; };

// Slides from the middle of one season to the middle of the next, and from one day's weather to another's.
// Warmest in the afternoon and coldest before dawn.
const slide = (at, from) => { const n = Math.floor(at), k = (1 - Math.cos((at - n) * Math.PI)) / 2; return from(n) * (1 - k) + from(n + 1) * k; };
export function temperature(sim) {
  const hour = (sim.tickNo % DAY) / 6;
  return slide(sim.tickNo / DAY / SEASON_DAYS - 0.5, n => MIDDAY[ORDER[((n % 4) + 4) % 4]]) + slide((sim.tickNo - NOON) / DAY, d => whim(sim.seed, d)) - NIGHT * (1 - Math.cos((hour - 15) / 12 * Math.PI)) / 2;
}

export const HEAT = { fire: 11, indoors: 9 };   // degrees that a fire close by, and walls and a roof, add to the air
const WORK = new Set(['gather', 'craft', 'road', 'dismantle', 'repair', 'burn', 'feed', 'fodder', 'light', 'test', 'tame', 'befriend', 'walk']);
// How warm it feels to somebody: the air, plus what they wear, what they're doing and where they are.
export function feels(sim, v, air = temperature(sim), hot = fires(sim)) {
  const step = v.steps[0]?.do, at = inside(sim, v), indoors = at != null, bed = step === 'sleep' && indoors && sim.structures.find(s => s.id === at)?.bed ? 3 : 0;
  return air + (v.gear.clothing ? 4 + 3 * (sim.recipe(v.gear.clothing)?.value || 1) : 0) + (WORK.has(step) ? 5 : 0) + (indoors ? HEAT.indoors : 0) + bed + (hot.some(f => Math.hypot(f.x - v.x, f.y - v.y) <= reach(f)) ? HEAT.fire : 0);
}
// Comfortable from 16 degrees up; at 8 below, there's no warmth left to find.
export const comfort = t => Math.max(0, Math.min(100, (t + 8) / 24 * 100));
// Bodies warm and cool gradually. Below COLD it starts to hurt.
export const COLD = 18, CHILLY = 30;
export function warm(sim, v, air, hot) { const w = v.needs.warmth ?? 80; v.needs.warmth = w + (comfort(feels(sim, v, air, hot)) - w) * 0.07; }

// The nearest place to warm up: a fire, or home if that's closer.
export function shelter(sim, v) {
  return [...fires(sim), homeOf(sim, v)].filter(Boolean).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
}
