// Theft, fights, and what the village does about them. Nobody dies in a village fight.
import { opinion, feel } from './feelings.js';
import { spotOf, at as goodsAt, meals } from './stores.js';
import { homeOf, homeName } from './homes.js';
import { law } from './laws.js';
import { havens, prospect, setOutFor } from './moving.js';
import { tieWith, side, peersOf } from './facing.js';
import { heard } from './voice.js';

// A guard on duty close by, if there is one.
export const watched = (sim, v, ...not) => sim.villagers.find(o => o.job === 'guard' && o !== v && !not.includes(o) && !o.away && Math.hypot(o.x - v.x, o.y - v.y) < 9) || null;

const REST = 144 * 3, LESSON = 144 * 5, WANTED = ['clothing', 'carry', 'container', 'fun'];
const HONEST = ['generous', 'gentle', 'loyal', 'patient'], GRASPING = ['ambitious', 'proud', 'hot-headed'];
const leaderOf = sim => sim.villagers.find(v => v.trade === 'leader');
const able = v => v.age >= 16 && !v.away && !v.sick;
const quiet = (sim, v) => sim.tickNo - (v.lastCrime ?? -1e6) < REST || sim.tickNo - (v.lesson ?? -1e6) < LESSON;
const awake = o => !o.away && o.steps[0]?.do !== 'sleep';
export const penance = (sim, v) => (v.penance || 0) > sim.tickNo;
export const shunned = (sim, v) => (v.shunned || 0) > sim.tickNo;

// ── motives. Each gives what somebody could be tempted into now, or null. `free` is set when the player's voice has spoken: then no grudge is needed.
export function loot(sim, v, free = false) {
  if (!able(v) || !free && quiet(sim, v)) return null;
  const honest = v.traits.some(t => HONEST.includes(t)), greedy = v.traits.some(t => GRASPING.includes(t)), h = homeOf(sim, v);
  // An empty larder beside a full one, unless sharing is the law.
  if (free || h && !law(sim, 'share') && meals(sim, h.id) < 40 && v.needs.food < 65) {
    const full = sim.structures.filter(s => s.id !== v.house && sim.villagers.some(o => o.house === s.id)).map(s => ({ s, m: meals(sim, s.id) })).sort((a, b) => b.m - a.m)[0];
    const item = full?.m > (free ? 20 : 120) && Object.entries(goodsAt(sim, full.s.id)).filter(([i]) => sim.info(i).food).sort((a, b) => b[1] - a[1])[0], owner = item && sim.villagers.find(o => o.house === full.s.id && o.age >= 16);
    if (owner) return { from: full.s.id, item: item[0], n: Math.min(4, item[1]), owner: owner.id, text: `steal ${Math.min(4, item[1])} ${item[0]} from the ${homeName(sim, full.s) || `${full.s.type} where ${owner.name} lives`}` };
  }
  if (!free && (honest || !greedy && !sim.villagers.some(o => opinion(sim, v, o) < -20))) return null;
  // Something somebody else has and they don't. A rival's things tempt them most.
  for (const kind of WANTED) {
    if (v.gear[kind] || kind === 'clothing' && sim.season === 'Winter' && !free) continue;
    const o = sim.villagers.filter(o => o !== v && o.age >= 14 && !o.away && o.gear[kind] && sim.recipe(o.gear[kind]) && o.partner !== v.id && !sim.isKin(o, v)).sort((a, b) => opinion(sim, v, a) - opinion(sim, v, b))[0];
    if (o) return { gear: kind, item: o.gear[kind], n: 1, owner: o.id, text: `steal the ${o.gear[kind]} that belongs to ${o.name}` };
  }
  return null;
}
export function foe(sim, v) {
  if (!able(v) || v.health < 50 || quiet(sim, v)) return null;
  // Being wronged with nothing done about it rankles for a few days.
  const wrong = sim.crimes.filter(c => c.against === v.id && c.seen && sim.day - c.day <= 4 && (!c.penalty || c.penalty === 'pardon')).map(c => c.by), sore = v.traits.some(t => ['hot-headed', 'proud', 'brave', 'stubborn'].includes(t));
  const hot = v.traits.includes('hot-headed'), limit = (hot ? -5 : -12) - (law(sim, 'blows') || law(sim, 'peace') ? 10 : 0);
  return sim.villagers.filter(o => o !== v && able(o) && o.health >= 50 && awake(o) && o.partner !== v.id && opinion(sim, v, o) < (sore && wrong.includes(o.id) ? 12 : limit)).sort((a, b) => opinion(sim, v, a) - opinion(sim, v, b))[0] || null;
}
// What somebody could do today that isn't work or company. The AI is offered these; without one, people now and then give in.
export function deeds(sim, v) {
  const out = [], told = !!heard(sim, v), take = loot(sim, v, told), rival = foe(sim, v), go = prospect(sim, v), far = told ? havens(sim, v).filter(p => p.name !== go?.to) : [];
  if (take) out.push({ code: 'STEAL', text: take.text, act: { kind: 'steal', text: take.text } });
  if (rival) out.push({ code: `FIGHT ${rival.name}`, text: `come to blows with ${rival.name}, who they have fallen out with`, act: { kind: 'fight', who: rival.id, text: `fight ${rival.name}` } });
  else if (told && able(v)) out.push({ code: 'FIGHT <name>', text: 'only if the voice asks for it', act: null });
  for (const t of [go, ...far.map(p => ({ to: p.name, text: 'because the voice told them to' }))].filter(Boolean)) out.push({ code: peersOf(sim).length > 1 ? `MOVE ${t.to}` : 'MOVE', text: `leave for good to live on ${t.to}, ${t.text}`, act: { kind: 'move', to: t.to, text: `move to ${t.to}` } });
  return out;
}
export function tempted(sim, v) {
  const all = deeds(sim, v).filter(d => d.act); if (!all.length) return false;
  const d = sim.pick(all); return sim.r() < (sim.villagers.some(o => o.job === 'guard') ? 0.6 : 1) * { steal: 0.03, fight: 0.05, move: 0.12 }[d.act.kind] && doDeed(sim, v, d.act);
}
export function doDeed(sim, v, a) {
  const told = !!heard(sim, v);
  if (a.kind === 'move') {
    const best = prospect(sim, v), to = told && havens(sim, v).find(p => !a.to || p.name === a.to), why = best && (!a.to || best.to === a.to || !to) ? best : to && { why: 'told', to: to.name };
    return !!why && setOutFor(sim, v, why);
  }
  if (a.kind === 'steal') {
    const l = loot(sim, v, told); if (!l) return false;
    const p = l.from ? spotOf(sim, l.from) : sim.v(l.owner);
    sim.start(v, 'Creeping about where they have no business'); sim.goTo(v, p.x, p.y); v.steps.push({ do: 'steal', t: 2, loot: l }); return true;
  }
  const o = sim.v(a.who); if (!o || o === v || !able(o) || !able(v) || !awake(o) || !(told || foe(sim, v) && opinion(sim, v, o) < 12)) return false;
  const at = sim.beside(v, o); sim.start(v, `Going to have it out with ${o.name}`); sim.goTo(v, at.x, at.y); v.steps.push({ do: 'brawl', who: o.id, t: 2 }); return true;
}

function charge(sim, c) { sim.crimes = [...sim.crimes, { id: sim.nextId++, day: sim.day, status: 'open', ...c }].slice(-30); return sim.crimes.at(-1); }
export function steal(sim, v, l) {
  const o = sim.v(l.owner), has = o && (l.from ? goodsAt(sim, l.from)[l.item] || 0 : o.gear[l.gear] === l.item && !v.gear[l.gear] ? 1 : 0), n = Math.min(l.n, has || 0);
  v.lastCrime = sim.tickNo; if (!n) return;
  const guard = watched(sim, v, o);
  if (guard && sim.r() < 0.45 + guard.skills.guard / 200) {
    const it = l.gear ? `the ${l.item}` : l.item;
    charge(sim, { kind: 'theft', by: v.id, name: v.name, against: o.id, victim: o.name, item: l.item, n: 0, gear: null, text: `tried to take ${it} from ${o.name}`, seen: true });
    blame(sim, o, v, -12); sim.practise(guard, 'guard', 1.5); sim.remember(v, `${guard.name} caught me trying to take ${it} from ${o.name}`); sim.remember(guard, `I caught ${v.name} stealing`);
    sim.note('crime', `${guard.name}, on watch, catches ${v.name} trying to take ${it} from ${o.name}.`, [guard.id, v.id, o.id]); return;
  }
  if (l.from) { sim.add(l.item, -n, l.from); v.bag = { ...v.bag, [l.item]: n }; } else { delete o.gear[l.gear]; v.gear[l.gear] = l.item; }
  const near = sim.villagers.filter(p => p !== v && awake(p) && p.age >= 6 && Math.hypot(p.x - v.x, p.y - v.y) < 5), seen = near.length > 0 && sim.r() < 0.25 + 0.1 * Math.min(near.length, 5) + (law(sim, 'theft') ? 0.15 : 0), what = l.gear ? `the ${l.item}` : `${n} ${l.item}`;
  charge(sim, { kind: 'theft', by: v.id, name: v.name, against: o.id, victim: o.name, item: l.item, n, gear: l.gear || null, text: `took ${what} from ${o.name}`, seen });
  sim.remember(v, `I took ${what} from ${o.name}${seen ? ' and was seen' : ', and nobody saw'}`);
  if (seen) { blame(sim, o, v, -22); sim.remember(o, `${v.name} stole ${what} from me`); sim.note('crime', `${sim.pick(near).name} sees ${v.name} take ${what} from ${o.name}.`, [v.id, o.id]); }
  else { sim.remember(o, `Somebody stole ${what} from me`); sim.note('crime', `${o.name} is missing ${what}, and nobody saw who took ${n > 1 ? 'them' : 'it'}.`, [o.id]); }
  // Food goes to their own larder.
  if (l.from) { const h = homeOf(sim, v); if (h) { sim.goTo(v, h.x, h.y); v.steps.push({ do: 'store', at: h.id }); } else sim.deliver(v, v.bag); }
}
const blame = feel;

const might = (sim, v) => v.health / 100 * (0.7 + v.skills.hunter / 150) * (v.traits.includes('brave') ? 1.15 : 1) * (v.age > 50 ? 0.75 : 1) * sim.rand(0.6, 1.4);
export const BRUISE = { kind: 'bruise', name: 'a bad bruise' };
export function brawl(sim, v, o) {
  if (!o || !sim.v(o.id) || !able(o)) return;
  const [won, lost] = might(sim, v) >= might(sim, o) ? [v, o] : [o, v], guard = watched(sim, v, o), hurt = (p, n) => { p.health = Math.max(Math.min(p.health, 25), p.health - n * (guard ? 0.5 : 1)); p.hurt = sim.tickNo; };
  v.lastCrime = sim.tickNo; hurt(lost, sim.rand(10, 20)); hurt(won, sim.rand(3, 9));
  if (!lost.sick && sim.r() < 0.35) lost.sick = { ...BRUISE, cause: `a fight with ${won.name}`, day: sim.day };
  for (const p of sim.villagers) if (p !== v && p !== o && awake(p) && Math.hypot(p.x - v.x, p.y - v.y) < 6) blame(sim, p, v, -3);
  const cleared = sim.r() < 0.25; blame(sim, v, o, cleared ? 25 : -8);
  sim.note('strife', `${v.name} and ${o.name} come to blows, and ${won.name} gets the better of it${guard ? ` until ${guard.name} pulls them apart` : ''}.${cleared ? ' Afterwards they shake hands.' : ''}`, [v.id, o.id]);
  sim.remember(v, `I fought ${o.name}${cleared ? ' and we made up' : ''}`); sim.remember(o, `${v.name} started a fight with me${cleared ? ', but we made up' : ''}`);
  if (!cleared) charge(sim, { kind: 'fight', by: v.id, name: v.name, against: o.id, victim: o.name, text: `started a fight with ${o.name}`, seen: true });
}

// ── judgement
export const PENALTIES = {
  pardon: 'Forgive them this time',
  amends: 'Have them make amends to whoever they wronged',
  labour: 'Two days of work for the village, with no play by day',
  shun: 'Nobody speaks to them for a day',
  exile: 'Send them away to live on another island',
};
const priors = (sim, c) => sim.crimes.filter(x => x !== c && x.by === c.by && x.penalty && x.penalty !== 'pardon' && sim.day - x.day < 20).length;
// An outcast goes to whichever people the village gets on with best.
const refuge = (sim, v) => havens(sim, { ...v, moved: -99, sick: false }, [v]).sort((a, b) => tieWith(sim, b).goodwill - tieWith(sim, a).goodwill)[0];
function mayExile(sim, v) { return !!v && !sim.villagers.some(c => c.age < 18 && c.parents.includes(v.id)) && !!refuge(sim, v); }
export const penalties = (sim, c) => { const v = sim.v(c.by); return Object.keys(PENALTIES).filter(k => k !== 'exile' || priors(sim, c) >= 2 && mayExile(sim, v)); };
export const usual = (sim, c) => { const n = priors(sim, c) + (law(sim, c.kind === 'theft' ? 'theft' : 'blows') ? 1 : 0), may = penalties(sim, c); return ['amends', 'labour', 'shun', 'exile'].slice(0, n + 1).reverse().find(k => may.includes(k)); };

export function sentence(sim, c, penalty, say = '') {
  if (c.status !== 'open' || !penalties(sim, c).includes(penalty)) return false;
  const v = sim.v(c.by), o = sim.v(c.against), chief = leaderOf(sim); if (!v) { c.status = 'closed'; return false; }
  Object.assign(c, { status: 'judged', penalty, judge: chief && chief !== v ? chief.name : 'the village', judged: sim.day }); v.lesson = sim.tickNo;
  // Whatever was taken goes back, unless they are let off.
  if (c.kind === 'theft' && penalty !== 'pardon') {
    if (c.gear) { if (v.gear[c.gear] === c.item) { delete v.gear[c.gear]; if (o && !o.gear[c.gear]) o.gear[c.gear] = c.item; else sim.add(c.item, 1); } }
    else if (v.house != null && o?.house != null) { const n = Math.min(c.n, goodsAt(sim, v.house)[c.item] || 0); if (n) { sim.add(c.item, -n, v.house); sim.add(c.item, n, o.house); } }
  }
  if (o) blame(sim, o, v, { pardon: 0, amends: 14, labour: 8, shun: 5, exile: 0 }[penalty]);
  if (chief && chief !== v) { blame(sim, chief, v, penalty === 'pardon' ? 6 : -3); if (o && o !== chief) blame(sim, chief, o, penalty === 'pardon' ? -6 : 3); }
  if (penalty === 'labour') v.penance = sim.tickNo + 288; if (penalty === 'shun') v.shunned = sim.tickNo + 144;
  const haven = penalty === 'exile' ? refuge(sim, v) : null, does = { pardon: `forgives ${v.name}`, amends: `has ${v.name} make amends to ${c.victim}`, labour: `sets ${v.name} two days of work for the village`, shun: `asks everyone not to speak to ${v.name} for a day`, exile: `sends ${v.name} away to ${haven?.name}` }[penalty];
  sim.note('justice', `${v.name} ${c.text}. ${c.judge[0].toUpperCase()}${c.judge.slice(1)} ${does}.${say ? ` “${say}”` : ''}`, [v.id, c.against, ...(chief ? [chief.id] : [])]);
  sim.remember(v, penalty === 'pardon' ? `I was forgiven after I ${c.text}` : `I was punished because I ${c.text}`);
  if (penalty === 'exile') { sim.cancel(v); setOutFor(sim, v, { why: 'exile', to: haven.name }); tieWith(sim, haven).anger[side(haven, sim)] += 4; }
  return true;
}
// Each night the leader hears what has happened. Without one, wrongs go unanswered and grudges grow.
export function hearing(sim) {
  const chief = leaderOf(sim);
  for (const c of sim.crimes) {
    if (c.status !== 'open') continue;
    const v = sim.v(c.by); if (!v) { c.status = 'closed'; continue; }
    if (!c.seen) {
      if (sim.day - c.day > 6) { c.status = 'unsolved'; continue; }
      if (sim.r() > 0.15) continue;
      c.seen = true; const o = sim.v(c.against); if (o) { blame(sim, o, v, -25); sim.remember(o, `It was ${v.name} who stole from me`); }
      sim.note('crime', `It comes out that ${v.name} ${c.text} on day ${c.day}.`, [v.id, c.against]);
    }
    if (!chief) { c.status = 'unanswered'; const o = sim.v(c.against); if (o) blame(sim, o, v, -8); sim.note('crime', `${v.name} ${c.text}, but nobody leads the village, so nothing is done about it.`, [v.id, c.against]); continue; }
    if (sim.aiOn && chief !== v) { if (!sim.asks.some(a => a.type === 'trial' && a.crime === c.id)) sim.asks.push({ type: 'trial', crime: c.id, tick: sim.tickNo }); } else sentence(sim, c, usual(sim, c));
  }
}
