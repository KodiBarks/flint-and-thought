// Anger between the islands, and what it can lead to: raids, a war, gifts and peace. Leaders decide; fighters go when they are called.
import { chooseCargo } from './sea.js';
import { setOff } from './boats.js';
import { RAW } from './items.js';
import { variant } from './food.js';
import { facing, peersOf, atWar, side } from './facing.js';
import { arm, might, prowess, through, shoot, FIGHTERS } from './arms.js';

const TRUCE = 15, LONGEST = 14, GAP = 2, SMALLEST = 9, MOST_LOST = 3;   // days of peace after a war, days a war can last, days between raids, people an island needs to raid, and deaths a side can suffer in one war
const leaderOf = sim => sim.villagers.find(v => v.trade === 'leader');
const me = sim => side(sim, sim.peer), them = sim => 1 - me(sim);
const theirs = (sim, v) => v.origin === sim.peer.name;   // born on the other side
const both = (sim, type, text, who = []) => { sim.note(type, text, who); sim.peer.note(type, text); };
export function tieDefaults(tie) { tie.anger ||= [0, 0]; tie.war ??= null; tie.truce ??= 0; tie.wars ||= []; tie.hearts ||= {}; tie.offer ??= null; return tie; }
export const anger = sim => Math.round(sim.tie.anger[me(sim)]);
export const vex = (sim, n) => { const a = sim.tie.anger; a[me(sim)] = Math.max(0, Math.min(100, a[me(sim)] + n)); };
const grown = sim => sim.villagers.filter(v => v.age >= 18 && v.age <= 58);

export const canFight = sim => !!sim.tie.contact && !!sim.boat() && !!sim.port() && grown(sim).length >= SMALLEST && sim.peer.villagers.length >= SMALLEST;
export function declare(sim, why = '') {
  const tie = sim.tie; if (atWar(sim) || atWar(sim.peer) || !canFight(sim) || sim.day < tie.truce) return false;
  tie.war = { since: sim.day, by: sim.name, why, raids: 0, won: [0, 0], lost: [0, 0], weary: [0, 0], last: [-99, -99] }; tie.offer = null; tie.goodwill = 0;
  both(sim, 'war', `${sim.name} goes to war with ${sim.peer.name}.${why ? ` “${why}”` : ''}`);
  for (const s of [sim, sim.peer]) for (const v of s.villagers) if (theirs(s, v)) s.remember(v, `I was born on ${v.origin}, and now we are at war with my own people`);
  return true;
}
export function peace(sim, how) {
  const tie = sim.tie, w = tie.war; if (!w) return false;
  tie.war = null; tie.offer = null; tie.truce = sim.day + TRUCE; tie.anger = tie.anger.map(a => Math.min(a, 12)); tie.goodwill = 25;
  tie.wars = [...tie.wars, { since: w.since, until: sim.day, by: w.by, raids: w.raids, lost: w.lost }].slice(-10);
  // Whoever lost more raids pays to have it over.
  const gap = w.won[me(sim)] - w.won[them(sim)], [winner, loser] = gap >= 0 ? [sim, sim.peer] : [sim.peer, sim], due = gap ? chooseCargo(loser, winner, 10) : {};
  for (const [i, n] of Object.entries(due)) { loser.add(i, -n); winner.add(i, n); }
  const paid = Object.entries(due).map(([i, n]) => `${n} ${i}`).join(', ');
  both(sim, 'peace', `${how} The war between ${sim.name} and ${sim.peer.name} is over after ${sim.day - w.since || 'less than a'} day${sim.day - w.since > 1 ? 's' : ''}.${paid ? ` ${loser.name} gives ${paid} to settle it.` : ''}`);
  for (const s of [sim, sim.peer]) { if (!s.raid?.to || s.raid.to === s.peer.name) s.raid = null; for (const v of s.villagers) if (v.age >= 5) v.needs.fun = Math.min(100, v.needs.fun + 15); }
  return true;
}

// What a leader could do about the other island tonight.
export function statecraft(sim, told = false) {
  const tie = sim.tie, out = []; if (!sim.tie?.contact || !leaderOf(sim)) return out;
  const a = anger(sim), foe = sim.peer.name;
  if (tie.war) {
    if (tie.offer && tie.offer.by !== sim.name) out.push({ key: 'accept', text: `Accept the peace ${foe} offers` });
    else if (!tie.offer) out.push({ key: 'offer', text: `Offer ${foe} peace` });
    if (mayRaid(sim)) out.push({ key: 'raid', text: `Send a raiding party to ${foe} tomorrow` });
    return out;
  }
  if ((a >= 25 || told) && !atWar(sim) && !atWar(sim.peer) && canFight(sim) && sim.day >= tie.truce) out.push({ key: 'war', text: `Go to war with ${foe}. Our people are ${a >= 60 ? 'furious' : a >= 25 ? 'angry' : 'not angry'} with them. ${soldiers(sim)} People will be hurt and trade will stop` });
  if (tie.goodwill < 40 && sim.boat() && Object.values(chooseCargo(sim, sim.peer, 6)).reduce((a, b) => a + b, 0) >= 3) out.push({ key: 'gift', text: `Send ${foe} a gift to mend things between us` });
  return out;
}
const soldiers = sim => { const n = sim.villagers.filter(v => v.trade === 'soldier').length; return n ? `We have ${n} soldier${n > 1 ? 's' : ''}.` : 'We have no soldiers.'; };
const mayRaid = sim => canFight(sim) && !sim.raid && sim.day - sim.tie.war.last[me(sim)] >= GAP;
export function decide(sim, key, say = '') {
  if (!statecraft(sim, true).some(c => c.key === key)) return false;
  const v = leaderOf(sim), tie = sim.tie, foe = sim.peer.name;
  if (key === 'war') return declare(sim, say);
  if (key === 'accept') return peace(sim, `${v.name} accepts the peace that ${foe} offered.`);
  if (key === 'offer') { tie.offer = { by: sim.name, day: sim.day }; both(sim, 'peace', `${v.name} of ${sim.name} offers ${foe} peace.`, [v.id]); return true; }
  if (key === 'raid') { sim.raid = { to: foe, called: sim.day, by: v.name, members: [], gone: false }; sim.note('war', `${v.name} calls for a raid on ${foe} in the morning.`, [v.id]); return true; }
  const load = chooseCargo(sim, sim.peer, 6); for (const [i, n] of Object.entries(load)) { sim.add(i, -n); sim.peer.add(i, n); }
  tie.goodwill = Math.min(100, tie.goodwill + 10); vex(sim.peer, -18); vex(sim, -6);
  both(sim, 'peace', `${v.name} of ${sim.name} sends ${foe} a gift of ${Object.entries(load).map(([i, n]) => `${n} ${i}`).join(', ')}.`, [v.id]); return true;
}
// The same for every island they know, and carrying one of those choices out.
export const affairs = (sim, told) => peersOf(sim).flatMap(p => facing(sim, p, () => statecraft(sim, told)).map(c => ({ ...c, to: p.name })));
export const settleAffair = (sim, c, say) => { const p = peersOf(sim).find(p => p.name === c.to); return !!p && facing(sim, p, () => decide(sim, c.key, say)); };
// How a leader decides with no AI to ask.
export function usualCourse(sim) {
  const can = statecraft(sim).map(c => c.key), a = anger(sim), w = sim.tie.war, tired = w ? w.weary[me(sim)] : 0;
  if (w) return can.includes('accept') && (tired >= 15 || a < 40) ? 'accept' : can.includes('offer') && tired >= 45 ? 'offer' : can.includes('raid') && tired < 45 ? 'raid' : null;
  return can.includes('war') && a >= 45 && sim.tie.goodwill < 25 && sim.r() < 0.5 ? 'war' : can.includes('gift') && a < 25 && sim.tie.anger[them(sim)] >= 8 && sim.tie.goodwill < 15 && sim.r() < 0.3 ? 'gift' : null;
}
// Every night: tempers cool, offers lapse, and a war nobody can win wears itself out.
export function relations(sim) {
  const tie = sim.tie; if (!tie.contact) return;
  vex(sim, tie.war ? -0.5 : -1.5 - tie.goodwill / 50);
  if (sim.raid && sim.day - sim.raid.called > 2) sim.raid = null;
  // Going hungry beside a full island breeds resentment.
  if ((sim.foodDays || 0) < 0.6 && (sim.peer.foodDays || 0) > 2.5) vex(sim, 5);
  if (tie.offer?.by === sim.name && sim.day - tie.offer.day >= 3) tie.offer = null;
  if (tie.war && (sim.day - tie.war.since >= LONGEST || !canFight(sim) && !canFight(sim.peer))) return peace(sim, 'Both sides are too tired to go on.');
  if (!sim.aiOn || !leaderOf(sim)) { const k = usualCourse(sim); if (k) decide(sim, k); }
}

// ── raids
const force = (sim, l) => l.reduce((n, v) => n + v.health / 100 * (0.7 + prowess(v) / 120) * (v.traits.includes('brave') ? 1.2 : 1) * might(sim, v), 0) * sim.rand(0.75, 1.25);
const fit = v => v.age >= 18 && v.age <= 55 && !v.sick && !v.pregnant && !v.away && v.health > 60 && Math.min(v.needs.food, v.needs.water, v.needs.energy) > 25;
// In the morning the leader's call goes round. The gentle and the timid stay behind, and so do people from the other side.
export function muster(sim) {
  const r = sim.raid; if (!r || r.members.length || !sim.tie.war) { if (r && !sim.tie.war) sim.raid = null; return; }
  const people = sim.villagers.filter(v => fit(v) && !['healer', 'guard'].includes(v.trade) && !theirs(sim, v) && (v.trade === 'soldier' || !v.traits.some(t => ['gentle', 'shy', 'cautious'].includes(t)))), keen = v => prowess(v) + (v.trade === 'soldier' ? 60 : 0) + (v.traits.includes('brave') ? 30 : 0) + (v.traits.includes('hot-headed') ? 15 : 0) + v.health / 5 - (v.trade === 'leader' ? 20 : 0);
  const n = Math.min(5, Math.max(2, Math.floor(sim.boat()?.cargo / 5) || 0), Math.floor(grown(sim).length / 3)), go = people.sort((a, b) => keen(b) - keen(a)).slice(0, n), port = sim.port();
  if (go.length < 2 || !port || !canFight(sim)) { sim.raid = null; sim.note('war', 'Too few answer the call, so there is no raid.'); return; }
  r.members = go.map(v => v.id); sim.tie.war.last[me(sim)] = sim.day; const { time: t } = sim.boat(), boat = setOff(sim, sim.boat());
  for (const v of go) { sim.cancel(v); arm(sim, v, true); sim.start(v, `Gathering for a raid on ${sim.peer.name}`); sim.goTo(v, port.x, port.y); const to = sim.peer.name; v.steps.push({ do: 'muster', t: 40, to }, { do: 'cross', out: true, t, total: t, boat, to }, { do: 'raid', t: 4, boat, to }, { do: 'cross', t, total: t, boat, to }, { do: 'unload' }); }
  sim.note('war', `${go.map(v => v.name).join(', ')} take${go.length > 1 ? '' : 's'} up arms to raid ${sim.peer.name}.`, r.members);
}
// On the shore they wait for each other. False while waiting.
export function ready(sim, v, s) {
  const r = sim.raid; if (!r || !sim.tie.war) { sim.finish(v); return true; }
  if (r.gone) { if (sim.tickNo - r.gone > 1) { sim.finish(v); r.members = r.members.filter(i => i !== v.id); } return true; }
  const here = r.members.map(i => sim.v(i)).filter(o => o?.steps[0]?.do === 'muster');
  if (here.length < r.members.filter(i => sim.v(i)).length && s.t > 0) return false;
  if (here.length < 2) { sim.raid = null; sim.finish(v); return true; }
  r.gone = sim.tickNo; r.members = here.map(o => o.id); return true;
}
// First whatever is badly wanted at home, then a share of whatever there is most of.
function plunder(from, to, room) {
  const took = chooseCargo(from, to, room); let left = Math.min(room, 12) - Object.values(took).reduce((a, b) => a + b, 0);
  for (const [i, n] of Object.entries(from.stock).filter(([i]) => i !== 'water' && !/\(rotten\)$/.test(i) && (RAW[i] || to.recipe(i) || variant(i))).sort((a, b) => b[1] - a[1])) { const k = Math.min(left, Math.floor((n - (took[i] || 0)) / 3), 5); if (k > 0) { took[i] = (took[i] || 0) + k; left -= k; } }
  return took;
}
const stands = v => prowess(v) + (FIGHTERS.includes(v.trade) ? 60 : 0);
export function strike(sim, v) {
  const r = sim.raid, to = sim.peer, w = sim.tie.war; if (r && !r.members.includes(v.id)) return;
  if (!r || !w) { v.doing = 'Sailing home, as the war is over'; return; }
  if (r.done) return; r.done = true;
  const band = r.members.map(i => sim.v(i)).filter(Boolean), guard = to.villagers.filter(o => o.age >= 16 && o.age <= 60 && !o.away && !o.sick && !o.pregnant && Math.hypot(o.x - to.home.x, o.y - to.home.y) < 14).sort((a, b) => stands(b) - stands(a)).slice(0, band.length), watch = to.villagers.some(o => o.job === 'guard');
  for (const p of guard) arm(to, p, true);
  const won = force(sim, band) > force(to, guard) * (watch ? 1.18 : 1.08), mine = me(sim), foes = them(sim), fallen = [];
  shoot(sim, band); shoot(to, guard);
  const suffer = (s, side, l, beaten, cause) => {
    for (const p of l) { const k = through(s, p), n = (beaten ? s.rand(12, 28) : s.rand(3, 14)) * k; p.health = Math.max(Math.min(p.health, 20), p.health - n); p.hurt = s.tickNo; if (!p.sick && s.r() < (beaten ? 0.35 : 0.15) * k) p.sick = { kind: 'battle', name: 'a battle wound', cause, day: s.day }; }
    if (l.length && s.r() < (beaten ? 0.25 : 0.08) * l.reduce((n, p) => n + through(s, p), 0) / l.length && s.villagers.length > SMALLEST + 1 && w.lost[side] < MOST_LOST) { const p = l.reduce((a, b) => b.health < a.health ? b : a); w.lost[side]++; fallen.push(p.name); if (s === sim) r.members = r.members.filter(i => i !== p.id); s.die(p, `wounds from ${cause}`); }
    w.weary[side] = Math.min(100, w.weary[side] + (beaten ? 18 : 8) + 12 * w.lost[side]);
  };
  suffer(sim, mine, band, !won, `the raid on ${to.name}`); suffer(to, foes, guard, won, `defending ${to.name}`);
  w.raids++; w.won[won ? mine : foes]++; vex(to, 18); vex(sim, won ? -12 : 4); sim.tie.goodwill = 0;
  const left = band.filter(p => sim.v(p.id)), room = left.reduce((n, p) => n + sim.canCarry(p), 0), took = won ? plunder(to, sim, room) : {};
  let k = 0; for (const [i, n] of Object.entries(took)) { to.add(i, -n); for (let j = 0; j < n; j++) { const p = left[k++ % left.length]; p.bag = { ...p.bag, [i]: (p.bag?.[i] || 0) + 1 }; } }
  const goods = Object.entries(took).map(([i, n]) => `${n} ${i}`).join(', ');
  for (const p of left) { p.doing = `Sailing home from ${to.name}`; sim.remember(p, won ? `We raided ${to.name} and won` : `We raided ${to.name} and were driven off`); }
  for (const p of guard) if (to.v(p.id)) to.remember(p, won ? `Raiders from ${sim.name} beat us` : `We drove off raiders from ${sim.name}`);
  both(sim, 'war', `${band.length} raiders from ${sim.name} land on ${to.name}. ${won ? `They get past ${guard.length || 'no'} defender${guard.length === 1 ? '' : 's'}${goods ? ` and make off with ${goods}` : ' but find nothing worth taking'}.` : `${guard.length} people drive them off.`}${fallen.length ? ` ${fallen.join(' and ')} ${fallen.length > 1 ? 'do' : 'does'} not survive.` : ''}`, r.members);
}
export const homeAgain = (sim, v) => { const r = sim.raid; if (r?.done && (r.members = r.members.filter(i => i !== v.id && sim.v(i))).length === 0) sim.raid = null; };
