// Warm clothes come off when the weather turns hot. They are put away at home, still their owner's, and go back on when it cools.
import { temperature, fires } from './climate.js';
import { reach } from './fire.js';
import { inside } from './homes.js';
import { chosen } from './gear.js';

const DAY = 144, WORK = 5, FIRE = 11;
export const HOT = 33;   // how hot it can feel before it bothers people
const layer = (sim, item) => item ? 4 + 3 * (sim.recipe(item)?.value || 1) : 0;
// The warmest it will be today, or tomorrow once the evening comes.
export const peak = sim => { const day = Math.floor(sim.tickNo / DAY) + (sim.tickNo % DAY > 108 ? 1 : 0); return temperature({ seed: sim.seed, tickNo: day * DAY + 90 }); };
const swelter = (sim, item, top = peak(sim)) => top + layer(sim, item) + WORK;
// Is it too hot out for these clothes, even before anybody puts them on?
export const tooHotFor = (sim, item) => swelter(sim, item) > HOT;
// 'off' when they should take their clothes home, 'on' when it is time to fetch them, or null.
export function change(sim, v) {
  if (v.away || chosen(sim, v, 'clothing')) return null;
  return v.gear.clothing ? tooHotFor(sim, v.gear.clothing) ? 'off' : null : v.packed && swelter(sim, v.packed) <= HOT - 2 ? 'on' : null;
}
// Whoever is at home changes there and then. People with no home keep their things with them.
export function changeAtHome(sim, v) {
  if (v.house != null && inside(sim, v) !== v.house) return;
  const to = change(sim, v);
  if (to === 'off') { if (v.packed) sim.add(v.packed, 1); v.packed = v.gear.clothing; delete v.gear.clothing; }
  else if (to === 'on') { v.gear.clothing = v.packed; v.packed = null; }
}
// Why somebody is too warm, or null when they are fine. On a hot day people stand well back from a fire unless they are working at it.
export function sweating(sim, v, hot = fires(sim), air = temperature(sim)) {
  if (v.away || v.wading) return null;
  const work = ['gather', 'craft', 'road', 'dismantle', 'repair', 'burn', 'feed', 'fodder', 'light', 'test', 'tame', 'befriend', 'walk'].includes(v.steps[0]?.do), fire = ['craft', 'test', 'light', 'feed', 'burn'].includes(v.steps[0]?.do) && hot.some(f => Math.hypot(f.x - v.x, f.y - v.y) <= reach(f)), worn = v.gear.clothing;
  if (air < 16 || air + layer(sim, worn) + (work ? WORK : 0) + (fire ? FIRE : 0) <= HOT) return null;
  return worn ? `wearing ${worn} in this heat` : fire ? 'working at the fire on a hot day' : 'hard work in the summer heat';
}
