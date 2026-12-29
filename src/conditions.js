// What is affecting somebody right now: its name, what it really does to them, and where it came from.
// Every number is an hourly rate that the simulation applies, so what people are told is always true.
import { variant } from './food.js';
import { drain } from './illness.js';
import { COLD, CHILLY, fires } from './climate.js';
import { reach } from './fire.js';
import { inside, SORE } from './homes.js';
import { sweating } from './wardrobe.js';

const HOUR = 6;   // ticks
const WET = { Warmth: -5, Comfort: -5 }, WARM = { Water: -2, Comfort: -4 }, SOAKED = 12, SPLASHED = 5;
export const base = i => variant(i)?.base || i;
export const FOOTSORE = 8;   // energy spent on walking before it's felt
const ACHES = { Comfort: -2, Fun: -0.6 };
const MEALS = 6, SAME = 4;   // meals remembered, and how many of one thing in a row before they tire of it

// Wading leaves people wet until they dry out.
export function soak(v, from, deep) { v.wet = { left: Math.max(v.wet?.left || 0, deep ? SOAKED : SPLASHED), from: deep || !v.wet ? from : v.wet.from }; }
// Remembers what each meal mostly was. The first time somebody tires of a food, they notice.
export function dined(sim, v, eaten) {
  const count = {}; for (const i of eaten) count[base(i)] = (count[base(i)] || 0) + 1;
  const main = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!main) return;
  const was = tiredOf(v); v.meals = [...(v.meals || []), main].slice(-MEALS);
  const now = tiredOf(v); if (now && now !== was) sim.remember(v, `I am tired of eating ${now} at every meal`);
}
const run = v => { const l = v.meals || [], last = l.at(-1); let n = 0; while (n < l.length && l[l.length - 1 - n] === last) n++; return n; };
export const tiredOf = v => run(v) >= SAME ? v.meals.at(-1) : null;

// Working something out lifts whoever did it for a day. Coming close lifts them too, but less and not for as long.
// Thinking counts as that much more skill at it while it lasts, and `again` is how soon they are ready for another problem.
const INSPIRED = { 1: { Fun: 1, Thinking: 15, ticks: 12 * HOUR, again: 6 * HOUR }, 2: { Fun: 3, Thinking: 30, ticks: 24 * HOUR, again: 3 * HOUR } };
export const spark = v => INSPIRED[v.inspired?.level]?.Thinking || 0;
export const eager = (sim, v) => !!v.inspired && sim.tickNo - (v.mused ?? -999) >= INSPIRED[v.inspired.level].again;
export function inspire(v, level, from) {
  const was = v?.inspired; if (!v || was?.level > level || level === 2 && was?.level === 2 && was.left === INSPIRED[2].ticks) return;
  v.inspired = { level, left: INSPIRED[level].ticks, from };
}

export function conditions(sim, v, hot = fires(sim)) {
  const out = [], n = v.needs, add = (key, name, effects, from, more) => out.push({ key, name, effects, from, ...more }), r = x => Math.round(x * 10) / 10;
  if (v.sick) add('ill', `Ill with ${v.sick.name}`, { Health: r(-drain(v) * HOUR), Work: '-40%' }, v.sick.cause, { day: v.sick.day, dressed: !!v.sick.dressed });
  if (n.food <= 0) add('hungry', 'Starving', { Health: -2.1 }, 'having nothing to eat');
  if (n.water <= 0) add('thirsty', 'Parched', { Health: -3.6 }, 'having nothing to drink');
  if (n.energy <= 0) add('weary', 'Worn out', { Health: -0.6 }, 'going without sleep');
  if (v.trek >= FOOTSORE) add('footsore', 'Footsore', ACHES, 'walking so far and carrying so much');
  if (v.wet) add('wet', 'Wet', WET, v.wet.from);
  if (n.warmth < CHILLY) add('cold', n.warmth < COLD ? 'Freezing' : 'Cold', { ...(n.warmth < COLD ? { Health: r(-0.16 * (1 - n.warmth / COLD) * HOUR) } : {}), Comfort: -1.5 }, v.wet ? 'being wet' : v.gear.clothing ? 'the weather' : 'the weather, with no warm clothes');
  const heat = !v.wet && sweating(sim, v, hot); if (heat) add('hot', 'Too warm', WARM, heat);
  if (n.comfort < SORE) add('sore', 'Sore', { Fun: -0.6, Work: '-15%' }, v.house == null ? 'sleeping on the open ground' : 'too little comfort');
  const dull = tiredOf(v); if (dull) add('dull', `Tired of ${dull}`, { Fun: dullness(v) }, `eating ${dull} ${run(v) >= MEALS ? `${MEALS} or more` : run(v)} meals running`, { food: dull });
  const up = v.inspired; if (up) add('inspired', up.level > 1 ? 'Inspired' : 'A little inspired', { Thinking: INSPIRED[up.level].Thinking, Fun: INSPIRED[up.level].Fun }, up.from, { hours: Math.ceil(up.left / HOUR), strong: up.level > 1 });
  return out;
}
const dullness = v => run(v) >= MEALS ? -2 : -1;
// The part of this that nothing else applies: being wet or too warm, having the same food again and again, and being inspired.
export function affect(sim, v, hot = fires(sim)) {
  const n = v.needs, dull = tiredOf(v), resting = v.steps[0]?.do === 'sleep';
  if (v.trek >= FOOTSORE && !resting) { n.comfort = Math.max(0, n.comfort + ACHES.Comfort / HOUR); n.fun = Math.max(0, n.fun + ACHES.Fun / HOUR); }
  if (v.trek) v.trek = Math.max(0, v.trek - (resting ? 0.35 : 0.04));
  if (dull) n.fun = Math.max(0, n.fun + dullness(v) / HOUR);
  if (v.inspired) { n.fun = Math.min(100, n.fun + INSPIRED[v.inspired.level].Fun / HOUR); if (--v.inspired.left <= 0) v.inspired = null; }
  if (!v.wet && sweating(sim, v, hot)) { n.water = Math.max(0, n.water + WARM.Water / HOUR); n.comfort = Math.max(0, n.comfort + WARM.Comfort / HOUR); }
  if (!v.wet || v.away) return;
  n.warmth = Math.max(0, n.warmth + WET.Warmth / HOUR); n.comfort = Math.max(0, n.comfort + WET.Comfort / HOUR);
  // Indoors or by a fire they dry three times as fast.
  v.wet.left -= inside(sim, v) != null || hot.some(f => Math.hypot(f.x - v.x, f.y - v.y) <= reach(f)) ? 3 : 1; if (v.wet.left <= 0) v.wet = null;
}
// In words, for whoever is planning their day.
export function troubles(sim, v) {
  const l = conditions(sim, v); if (!l.length) return '';
  const dull = l.find(c => c.key === 'dull');
  return ` Affected by: ${l.map(c => `${c.name} (${Object.entries(c.effects).map(([k, x]) => `${k} ${x > 0 ? '+' : ''}${x}`).join(', ')} an hour, from ${c.from})`).join('; ')}.${dull ? ` They would be happier eating something other than ${dull.food}, so finding different food is worth their while.` : ''}${v.inspired ? ' Their mind is racing, so working on another problem or trying out an idea appeals to them more than usual.' : ''}`;
}
