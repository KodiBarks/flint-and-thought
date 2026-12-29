// Where people come from, and what it takes to start again on another island: a vacant trade, somebody they love, or being sent away.
import { RECIPES } from './items.js';
import { setOff } from './boats.js';
import { takeAlong } from './pets.js';
import { SURNAMES, fullName } from './family.js';
import { facing, peersOf, tieWith, islandOf } from './facing.js';

const FEWEST = 8, SPARE_ROOM = 6, SETTLED = 10;   // people an island keeps, newcomers it takes beyond its own limit, and days before anybody moves again
export const FOND = 25, INLOVE = 45;
export const shortName = isle => isle.split(' ')[0];
export const settler = (sim, v) => !!v.origin && v.origin !== sim.name;
const world = sim => [sim, ...peersOf(sim)];

// Someone from Ember Isle who shapes tools across the sea is an Embersmith. No two families share a name, so the next one is an Emberturner.
export function islandName(sim, v, job = v.trade) {
  const isle = shortName(v.origin), trade = SURNAMES[job === 'leader' ? v.craft : job] || SURNAMES[Object.entries(v.skills).filter(([k]) => k !== 'leader').sort((a, b) => b[1] - a[1])[0][0]];
  const taken = new Set(world(sim).flatMap(s => [...s.villagers, ...s.graves]).map(o => o.surname)), ends = [...trade.slice(), 'Folk', 'Hand', 'Born', 'Kin', 'Walker'].filter(w => !w.startsWith(isle)).map(w => isle + w.toLowerCase());
  const free = ends.find(n => !taken.has(n)); if (free) return free;
  let name = `${isle}${v.name.toLowerCase()}`; while (taken.has(name)) name += 'son'; return name;
}

// ── hearts across the sea. Ids belong to one island, so ties between the two use `uid`, which stays the same for life.
const pairKey = (a, b) => [a.uid, b.uid].sort().join('|');
const heartsOf = sim => sim.tie.hearts ||= {};
const kinIds = (sim, v) => [v.uid, ...v.parents.map(p => sim.person(p)?.uid), ...v.parents.flatMap(p => sim.person(p)?.parents || []).map(p => sim.person(p)?.uid)].filter(Boolean);
export function couldLove(from, a, to, b) {
  return a.age >= 18 && b.age >= 18 && Math.abs(a.age - b.age) < 16 && !a.partner && !b.partner && a.attracted.includes(b.sex) && b.attracted.includes(a.sex) && !kinIds(from, a).some(u => kinIds(to, b).includes(u));
}
// On every visit a sailor spends time with one or two people, whoever they already care for first.
export function meetAcross(from, to, v) {
  const all = heartsOf(from), hosts = to.villagers.filter(h => h.age >= 14 && !h.away).map(h => ({ h, s: (all[pairKey(v, h)]?.rom || 0) * 3 + (all[pairKey(v, h)]?.aff || 0) + (couldLove(from, v, to, h) ? 25 : 0) + from.rand(0, 30) })).sort((a, b) => b.s - a.s).slice(0, 2);
  for (const { h } of hosts) {
    const x = all[pairKey(v, h)] ||= { aff: 0, rom: 0, met: 0 }, was = x.rom;
    x.met++; x.aff = Math.min(100, x.aff + from.rand(3, 12) + from.tie.goodwill / 20);
    if (couldLove(from, v, to, h) && x.aff > 8) x.rom = Math.min(100, x.rom + from.rand(8, 20));
    if (was < FOND && x.rom >= FOND) {
      const text = `${v.name} of ${from.name} and ${h.name} of ${to.name} have grown fond of each other.`;
      from.note('love', text, [v.id]); to.note('love', text, [h.id]);
      from.remember(v, `I can't stop thinking of ${h.name} on ${to.name}`); to.remember(h, `I can't stop thinking of ${v.name} from ${from.name}`);
    }
  }
}
// The person across the sea somebody loves, if any, and where they live.
export function sweetheart(sim, v, least = FOND, isles = peersOf(sim)) {
  if (v.partner) return null;
  return isles.flatMap(isle => Object.entries(tieWith(sim, isle)?.hearts || {}).filter(([k, x]) => x.rom >= least && k.split('|').includes(v.uid))
    .map(([k, x]) => ({ o: isle.villagers.find(o => o !== v && o.uid === k.split('|').find(u => u !== v.uid)), x, isle }))).sort((a, b) => b.x.rom - a.x.rom).find(({ o, isle }) => o && couldLove(sim, v, isle, o)) || null;
}
export function forget(sim) {
  const alive = new Set(world(sim).flatMap(s => s.villagers.map(v => v.uid)));
  for (const k of Object.keys(sim.tie?.hearts || {})) if (!k.split('|').every(u => alive.has(u))) delete sim.tie.hearts[k];
}

// ── moving
// A partner comes along, and so do children who would be left with neither parent.
export function household(sim, v) {
  const p = v.partner && sim.v(v.partner), grown = [v, p].filter(Boolean);
  return [...grown, ...sim.villagers.filter(c => c.age < 18 && c.parents.some(i => grown.some(g => g.id === i)) && !c.parents.some(i => sim.v(i) && !grown.some(g => g.id === i)))];
}
export function canMove(sim, v, group = household(sim, v)) {
  const to = sim.peer;
  return !!to && !!sim.tie.contact && !sim.tie.war && !!(sim.boat() || to.boat()) && !!sim.port() && !!to.port() && v.age >= 18 && v.trade !== 'leader' && !v.sick && group.every(o => !o.away && o.trade !== 'leader') &&
    sim.day - (v.moved ?? -99) >= SETTLED && sim.villagers.length - group.length >= FEWEST && to.villagers.length + group.length <= to.maxVillagers + SPARE_ROOM;
}
// Why somebody would want to go: love first, then an empty belly, work nobody over there can do, or a village with no room left in it.
export function reason(sim, v) {
  if (!canMove(sim, v)) return null;
  const love = sweetheart(sim, v, INLOVE, [sim.peer]); if (love) return { why: 'love', who: love.o.uid, text: `to live with ${love.o.name}, whom they love` };
  if (v.partner && sim.v(v.partner)?.trade === null) return null;
  const to = sim.peer, same = sim.adults().filter(o => o.trade === v.trade).length;
  if ((sim.foodDays ?? 9) < 0.8 && (to.foodDays || 0) > 2) return { why: 'hunger', text: `because there is too little to eat here and plenty on ${to.name}` };
  const room = sim.villagers.length > sim.maxVillagers * 0.75 && to.villagers.length < to.maxVillagers * 0.75 && { why: 'room', text: `because this village is crowded and ${to.name} has land to spare` };
  if (!v.trade || same < 2) return room || null;
  const jobs = to.tradeNeed().filter(o => !o.holders && v.skills[o.trade] >= 25 && (o.trade === v.trade || v.skills[o.trade] > v.skills[v.trade])).sort((a, b) => (b.trade === v.trade) - (a.trade === v.trade) || v.skills[b.trade] - v.skills[a.trade]);
  return jobs[0] ? { why: 'work', trade: jobs[0].trade, text: `because nobody there is a ${jobs[0].trade}` } : room || null;
}
// The best reason there is to go to any of the islands they know, with the name of the island.
const PULL = ['love', 'hunger', 'work', 'room'];
export const prospect = (sim, v) => peersOf(sim).map(p => { const why = facing(sim, p, () => reason(sim, v)); return why && { ...why, to: p.name }; }).filter(Boolean).sort((a, b) => PULL.indexOf(a.why) - PULL.indexOf(b.why))[0] || null;
// Everywhere somebody could go if they had to.
export const havens = (sim, v, group) => peersOf(sim).filter(p => facing(sim, p, () => canMove(sim, v, group)));
export const setOutFor = (sim, v, why) => { const p = islandOf(sim, why.to); return facing(sim, p, () => setOut(sim, v, why)); };
export function setOut(sim, v, why) {
  const p = sim.port(); sim.start(v, `Leaving to live on ${sim.peer.name}`); v.plan = []; v.task = null; sim.goTo(v, p.x, p.y);
  v.steps.push({ do: 'board', t: 1, why, to: sim.peer.name }); return true;
}
// At the shore: whoever goes with them is there too, and they put to sea together.
export function board(sim, v, why) {
  const group = why.why === 'exile' ? [v] : household(sim, v);
  if (why.why !== 'exile' ? !canMove(sim, v, group) : sim.tie.war) { sim.finish(v); return false; }
  const lender = sim.boat() ? sim : sim.peer, t = lender.boat().time, boat = setOff(lender, lender.boat());
  for (const o of group) {
    if (o !== v) { sim.cancel(o); sim.start(o, `Leaving to live on ${sim.peer.name}`); o.plan = []; o.task = null; o.x = v.x; o.y = v.y; }
    o.steps = [{ do: 'cross', out: true, settle: v.id, why, t, total: t, boat, to: sim.peer.name }]; o.away = true;
  }
  return true;
}
// Somebody who is known here but lives across the sea, or once did.
function shell(sim, v, isle, id = sim.nextId++) {
  const s = { id, uid: v.uid, name: v.name, surname: v.surname, sex: v.sex, age: v.age, look: v.look, parents: [], partner: null, trade: v.trade, skills: { ...v.skills }, traits: v.traits, isle, origin: v.origin };
  sim.abroad.push(s); return s;
}
const localId = (from, to, id) => { const p = from.person(id); return p ? [...to.villagers, ...to.graves, ...to.abroad].find(o => o.uid === p.uid)?.id ?? shell(to, p, p.isle || from.name).id : null; };

export function migrate(from, to, group, why) {
  const head = group[0], ids = new Map(), port = to.port() || to.home, had = head.surname, work = why.trade || head.trade;   // the name comes from their work, even if nobody can do it here yet
  // Whatever only their old island knows how to look after stays there.
  for (const v of group) for (const bag of [v.gear, v.inv]) for (const [k, i] of Object.entries(bag)) { const item = bag === v.gear ? i : k; if (!RECIPES[item]) { from.add(item, 1); delete bag[k]; } }
  const left = group.map(v => ({ v, old: v.id, partner: v.partner, parents: v.parents, father: v.father }));
  from.villagers = from.villagers.filter(o => !group.includes(o));
  for (const { v, old, parents, partner } of left) {
    const back = to.abroad.find(o => o.uid === v.uid); if (back) to.abroad = to.abroad.filter(o => o !== back);
    v.id = back ? back.id : to.nextId++; ids.set(old, v.id); v.known = back?.parents;
    const p = partner && from.v(partner); if (p) p.partner = null;
    Object.assign(shell(from, v, to.name, old), { parents, partner });
  }
  for (const { v, old, partner, parents, father } of left) {
    const at = i => i == null ? null : ids.get(i) ?? localId(from, to, i);
    v.parents = v.known?.length ? v.known : parents.map(at).filter(Boolean); delete v.known;
    v.partner = partner && ids.get(partner) || null; v.father = father && at(father);
    for (const [k, x] of Object.entries(from.rel)) { const [a, b] = k.split('-').map(Number), o = a === old ? b : b === old ? a : 0; if (ids.has(o) && old < o) to.rel[[v.id, ids.get(o)].sort((m, n) => m - n).join('-')] = { ...x, ...(x.lean ? { lean: { [v.id]: x.lean[old] || 0, [ids.get(o)]: x.lean[o] || 0 } } : {}) }; }
    for (const [i, n] of Object.entries(v.bag || {})) to.add(i, n);
    Object.assign(v, { x: port.x, y: port.y, bag: {}, steps: [], plan: [], routine: [], task: null, job: null, incoming: null, load: null, errand: null, house: null, ride: null, away: false, asking: false, vacancy: null, craft: null, moved: to.day, doing: `Settling in on ${to.name}` });
    if (v.trade && !to.tradeOpen(v.trade)) v.trade = null;
    to.villagers.push(v); takeAlong(from, to, old, v);
  }
  // On the other island a name says where you are from. Back home, the old one will do.
  for (const v of group) if (v.born === undefined) v.born = v.surname || null;
  const name = settler(to, head) ? islandName(to, head, work) : head.born;
  for (const v of group) if (name || v === head) v.surname = name;
  for (const v of group) { const s = from.abroad.find(o => o.uid === v.uid); s.surname = v.surname; }
  if (why.trade && to.tradeOpen(why.trade)) { head.trade = why.trade; head.tradeDay = to.day; }
  const others = group.slice(1).map(v => v.name), who = `${head.name}${others.length ? `, with ${others.join(' and ')},` : ''}`, because = why.why === 'exile' ? 'was sent away' : why.why === 'love' ? 'follows their heart' : why.why === 'work' ? `goes where a ${why.trade} is needed` : why.why === 'hunger' ? 'goes where there is enough to eat' : why.why === 'room' ? 'goes where there is more room' : 'wants a new start';
  from.note('move', `${who} leaves ${from.name} to live on ${to.name}. ${head.name} ${because}.`, group.map(v => ids.size ? [...ids].find(([, n]) => n === v.id)[0] : v.id));
  to.note('move', `${who} comes from ${from.name} to live here${name && name !== had ? `, and is now known as ${fullName(head)}` : ''}.`, group.map(v => v.id));
  for (const v of group) if (v.age >= 5) to.remember(v, `I left ${from.name} to live on ${to.name}`);
  const love = why.why === 'love' && to.villagers.find(o => o.uid === why.who);
  if (love && !love.partner) {
    const h = from.tie.hearts?.[pairKey(head, love)] || { aff: 40, rom: 60, met: 1 };
    Object.assign(to.bond(head, love), { aff: Math.max(30, h.aff), rom: Math.max(60, h.rom), met: h.met }); delete from.tie.hearts?.[pairKey(head, love)]; to.shift(head, love, 6);
  }
  // Skilled hands bring one craft along that nobody here knows yet.
  const craft = from.knownRecipes().find(r => !r.custom && r.trade === head.trade && !to.knows(r.id) && r.era <= to.era && r.needs.every(n => n.any.some(a => to.accessible(a)))); if (craft) to.learn(head, craft, from.name);
  to.settleHomes(); from.settleHomes(); to.buildBoard(); from.buildBoard();
}
// The people of other islands as they are now, for family trees here.
export function abroad(sim) {
  return sim.abroad.filter(o => !sim.villagers.some(v => v.uid === o.uid)).map(o => {
    const at = l => peersOf(sim).find(p => p[l].some(x => x.uid === o.uid)), home = at('villagers') || at('graves'), v = home?.villagers.find(x => x.uid === o.uid), g = !v && home?.graves.find(x => x.uid === o.uid);
    return { id: o.id, name: o.name, surname: (v || g || o).surname || '', sex: o.sex, look: o.look, age: Math.floor((v || g || o).age), trade: (v || g || o).trade, partner: o.partner, parents: o.parents.map(id => ({ id })), isle: home?.name || o.isle, origin: (v || g || o).origin || null, no: home ? peersOf(sim).indexOf(home) : null, there: v?.id ?? null, died: g ? g.day : null };
  });
}
