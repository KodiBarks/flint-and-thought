// Nothing lasts by itself. Weather wears buildings down and work blunts tools, until somebody mends them with what they were made from.
import { claimed } from './tasks.js';

const FRAIL = /^(stick|plant fibre|cordage|hide|cloth|cotton|wool)$/, TOUGH = /^(stone|brick|mortar|steel|iron bar|limestone|gears|dynamo|copper wire|combustion engine|rubber)$/;
const wearOf = item => FRAIL.test(item) ? 3.4 : TOUGH.test(item) ? 0.8 : 1.8;   // out of 100, for each day
export const SHABBY = 35, RUN_DOWN = 70;
const spared = r => r.farm || r.id === 'campfire';   // a plot is worked every day anyway, and a fire is only its wood
export const condition = s => Math.max(0, Math.round(100 - (s.wear || 0)));
export const sound = s => (s.wear || 0) < RUN_DOWN;

const parts = (sim, s) => Object.entries(sim.salvage(s));
// Every night. Whatever nobody looked after in all that time falls down, and half of it can still be used.
export function weather(sim) {
  const rough = { Winter: 1.4, Autumn: 1.15 }[sim.season] || 0.9;
  for (const s of [...sim.structures]) {
    const r = sim.recipe(s.type); if (!r || spared(r)) continue;
    const l = parts(sim, s), n = l.reduce((t, [, k]) => t + k, 0) || 1, was = s.wear || 0;
    s.wear = Math.min(100, was + l.reduce((t, [i, k]) => t + wearOf(i) * k, 0) / n * rough);
    if (was < RUN_DOWN && s.wear >= RUN_DOWN) sim.note('build', `The ${s.type} is falling apart and needs mending.`);
    if (s.wear < 100) continue;
    sim.raze(s, Object.fromEntries(l.map(([i, k]) => [i, Math.floor(k / 2)]).filter(([, k]) => k)));
    sim.note('build', `A ${s.type} falls down, as nobody had mended it.`);
  }
}
// What it takes to put one right: the more worn it is, the more of its materials, up to half of them.
export function repairNeeds(sim, s, canMake = () => false) {
  const l = parts(sim, s), share = (s.wear || 0) / 200, out = {}, had = i => (sim.stock[i] || 0) > 0 || canMake(i);
  for (const [i, n] of l) {
    const swap = had(i) ? i : sim.recipe(s.type).needs.find(x => x.any.includes(i))?.any.find(had) || i, k = sim.recipe(i) ? Math.floor(n * share) : Math.ceil(n * share); if (k) out[swap] = (out[swap] || 0) + k;
  }
  if (!Object.keys(out).length) out[l.sort((a, b) => b[1] - a[1])[0][0]] = 1;
  return out;
}

// ── tools
const life = (sim, i) => 26 * (1 + Math.max(1, ...Object.values(sim.recipe(i)?.caps || {})));
export const blunt = sim => {
  const worst = {};
  for (const v of sim.villagers) for (const [i, n] of Object.entries(v.wear || {})) {
    const worn = n / life(sim, i); if (worn >= 0.65 && (v.inv[i] || v.gear.weapon === i) && !(worst[i]?.worn > worn) && !v.away) worst[i] = { item: i, worn, v };
  }
  return Object.values(worst).sort((a, b) => b.worn - a.worn);
};
// One new part: the head or blade if there is one, since the handle and the lashing outlast it.
export function mendNeeds(sim, i, canMake = () => false) {
  const needs = sim.recipe(i).needs, n = needs.find(n => !n.any.some(a => FRAIL.test(a))) || needs[0];
  return { [n.any.find(a => (sim.stock[a] || 0) > 0) || n.any.find(a => canMake(a)) || n.any[0]]: 1 };
}

const ready = (sim, need, v) => Object.entries(need).every(([i, n]) => (sim.stock[i] || 0) - claimed(sim, i, v) >= n);
export function upkeepJobs(sim, post, want, canMake) {
  const offer = (key, job, need, prio) => { if (ready(sim, need)) post(key, job, prio); else for (const [i, n] of Object.entries(need)) want(i, n, prio); };
  for (const s of sim.structures.filter(s => (s.wear || 0) >= SHABBY && !spared(sim.recipe(s.type))).sort((a, b) => b.wear - a.wear).slice(0, 3)) {
    const r = sim.recipe(s.type), bad = s.wear >= RUN_DOWN;
    offer(`repair:${s.id}`, { kind: 'repair', place: s.id, trade: 'builder', text: `Repair the ${s.type}` }, repairNeeds(sim, s, canMake), bad ? r.home || r.heat_out ? 4.2 : 3.4 : s.wear >= 50 ? 2.6 : 1.7);
  }
  for (const { item, worn } of blunt(sim).slice(0, 3)) offer(`mend:${item}`, { kind: 'mend', item, trade: 'toolmaker', text: `Mend a worn ${item}` }, mendNeeds(sim, item, canMake), worn > 0.85 ? 2.8 : 2);
}
export function startUpkeep(sim, v, job, spot) {
  if (sim.villagers.some(o => o !== v && o.job === job.key)) return false;
  const s = job.kind === 'repair' && sim.structures.find(s => s.id === job.place), t = job.kind === 'mend' && blunt(sim).find(b => b.item === job.item);
  if (s ? (s.wear || 0) < SHABBY : !t) return false;
  const need = s ? repairNeeds(sim, s) : mendNeeds(sim, t.item); if (!ready(sim, need, v)) return false;
  const site = s ? sim.beside(v, s) : spot, bring = sim.collect(v, need, site);
  sim.start(v, s ? `Repairing the ${s.type}` : t.v === v ? `Mending their ${t.item}` : `Mending ${t.v.name}'s ${t.item}`, job.key); bring();
  v.steps.push({ do: 'repair', hold: need, ...(s ? { place: s.id } : { item: t.item, who: t.v.id }), t: (s ? 3 + s.wear / 15 : 3) / sim.speed(v, job.trade || (s ? 'builder' : 'toolmaker')) + 1 });
  return true;
}
export function repaired(sim, v, step) {
  const hold = step.hold; step.hold = null;
  const s = sim.structures.find(b => b.id === step.place), o = step.who && sim.v(step.who);
  if (s) { s.wear = 0; sim.practise(v, 'builder', 0.6); return; }
  if (o?.wear[step.item] != null) { o.wear[step.item] = 0; sim.practise(v, 'toolmaker', 0.6); if (o !== v) sim.remember(o, `${v.name} mended my ${step.item}`); return; }
  sim.deliver(v, hold);   // gone or broken before they got to it
}
