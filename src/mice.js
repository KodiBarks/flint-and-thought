// Mice live round the food stores and the grain. They nibble what is kept, mostly at night, and are what cats and strays hunt.
import { onLand, dice, night, catHomes } from './pets.js';
import { rotten } from './food.js';
import { spotOf } from './stores.js';

const MOST = 10, FEW = 3, ROOM = 3, NIBBLES = 0.25 / 144;   // each eats a portion about every four days
const foods = (sim, goods) => Object.keys(goods || {}).filter(i => goods[i] >= 1 && !rotten(i) && sim.info(i).food);
// Everywhere with something for a mouse to eat.
const larders = sim => { const cats = catHomes(sim); return Object.entries(sim.stores || {}).filter(([id, g]) => !cats.has(id) && foods(sim, g).length).map(([id]) => ({ id, ...(({ x, y }) => ({ x, y }))(spotOf(sim, id)) })); };
const fields = sim => sim.world.nodes.filter(n => n.type === 'grain' && !n.gone);

export function scurry(sim) {
  const mice = sim.mice ||= [], homes = sim.tickNo % 12 === 0 || !mice.length || night(sim) ? larders(sim) : null;
  if (sim.tickNo % 12 === 0) {
    const n = homes.reduce((n, h) => n + foods(sim, sim.stores[h.id]).reduce((k, i) => k + sim.stores[h.id][i], 0), 0), spots = [...homes, ...fields(sim)];
    if (spots.length && mice.length < Math.min(MOST, FEW + n / 40)) {
      const m = { id: -(sim.mouseNo = (sim.mouseNo || 0) + 1), x: 0, y: 0 }, at = spots[Math.floor(dice(sim, m, 1) * spots.length)];
      if (onLand(sim, at.x, at.y)) mice.push(Object.assign(m, { x: at.x, y: at.y, hx: at.x, hy: at.y }));
    }
  }
  for (const m of [...mice]) {
    if (dice(sim, m, 2) < 0.3) { const x = m.x + Math.floor(dice(sim, m, 3) * 3) - 1, y = m.y + Math.floor(dice(sim, m, 4) * 3) - 1; if (onLand(sim, x, y) && Math.hypot(x - m.hx, y - m.hy) <= ROOM) { m.x = x; m.y = y; } }
    // They only ever take from plenty.
    if (homes && night(sim) && sim.foodDays >= 1 && dice(sim, m, 5) < NIBBLES * 3) {
      const h = homes.find(h => Math.hypot(h.x - m.x, h.y - m.y) <= ROOM), i = h && foods(sim, sim.stores[h.id])[0]; if (i) sim.add(i, -1, h.id);
    }
  }
}
// One tick of the chase. True once there is nothing left to chase or it's caught.
export function pounce(sim, a, m) {
  for (let i = 0; i < 3 && Math.hypot(m.x - a.x, m.y - a.y) > 1; i++) { const dx = Math.sign(m.x - a.x), dy = Math.sign(m.y - a.y), way = [[dx, dy], [dx, 0], [0, dy]].find(([x, y]) => (x || y) && onLand(sim, a.x + x, a.y + y)); if (!way) break; a.x += way[0]; a.y += way[1]; }
  if (Math.hypot(m.x - a.x, m.y - a.y) > 1.5) return false;
  if (dice(sim, a, 31) < (a.kind === 'cat' ? 0.6 : 0.35)) { sim.mice = sim.mice.filter(x => x !== m); return true; }
  const x = m.x + Math.floor(dice(sim, m, 6) * 5) - 2, y = m.y + Math.floor(dice(sim, m, 7) * 5) - 2; if (onLand(sim, x, y)) { m.x = x; m.y = y; } return false;   // away it goes
}
