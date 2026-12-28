// Surnames and callings that run in families.
// Each trade has several names, so that two unrelated families of foragers needn't share one.
export const SURNAMES = {
  forager: ['Gatherer', 'Berry', 'Forester', 'Bramble', 'Hazel', 'Thorn'], fisher: ['Fisher', 'Angler', 'Shore', 'Waters', 'Netter', 'Heron'],
  hunter: ['Hunter', 'Archer', 'Hart', 'Tracker', 'Fox', 'Wolfe'], farmer: ['Farmer', 'Fields', 'Barley', 'Tiller', 'Meadows', 'Croft'],
  herder: ['Shepherd', 'Lamb', 'Herd', 'Fold', 'Drover', 'Wool'], cook: ['Cook', 'Baker', 'Hearth', 'Embers', 'Kettle', 'Spicer'],
  woodcutter: ['Woodman', 'Ash', 'Oakley', 'Birch', 'Sawyer', 'Timber'], miner: ['Digger', 'Stone', 'Clay', 'Flint', 'Pitt', 'Cliff'],
  toolmaker: ['Smith', 'Turner', 'Hammer', 'Edge', 'Wright', 'Carver'], crafter: ['Weaver', 'Reed', 'Potter', 'Webb', 'Thread', 'Tanner'],
  builder: ['Mason', 'Thatcher', 'Post', 'Beam', 'Roper', 'Wall'], healer: ['Healer', 'Sorrel', 'Moss', 'Balm', 'Root', 'Leech'],
  storyteller: ['Teller', 'Singer', 'Bell', 'Piper', 'Lark', 'Harper'], trader: ['Chapman', 'Sailor', 'Porter', 'Carter', 'Mercer', 'Ferry'], thinker: ['Sage', 'Wise', 'Bright', 'Owl', 'Lore', 'Sharpe'],
  soldier: ['Spear', 'Shields', 'Banner', 'Marshal', 'Steele', 'Drummond'], guard: ['Ward', 'Watch', 'Gates', 'Sentry', 'Keeper', 'Garrison'],
  leader: ['Chief', 'Elder', 'Reeve', 'Steward', 'Warden', 'Noble'],
};
const ANYONE = ['Hill', 'Brook', 'Marsh', 'Vale', 'Dale', 'Ridge', 'Glen', 'Frost', 'Snow', 'Winter', 'Summers', 'Day', 'Rivers', 'Heath', 'Wood', 'Banks'];
const everyone = sim => [sim, sim.peer].filter(Boolean).flatMap(s => [...s.villagers, ...s.graves]);
// A name from the head of the family's trade that no other family has, living or remembered, on either island.
function newSurname(sim, head) {
  const taken = new Set(everyone(sim).map(v => v.surname)), trade = SURNAMES[head.trade] ? head.trade : Object.entries(head.skills).sort((x, y) => y[1] - x[1])[0][0];
  const free = [...SURNAMES[trade], ...ANYONE].find(n => !taken.has(n)); if (free) return free;
  let name = `${head.name}son`; while (taken.has(name)) name += 'son'; return name;
}
export const fullName = v => v.surname ? `${v.name} ${v.surname}` : v.name;

// What to call someone in company: the first name, with the surname only if somebody else here shares it.
export const called = (sim, v) => sim.villagers.some(o => o !== v && o.name === v.name) ? fullName(v) : v.name;

// The first villagers have only a first name. A couple takes the father figure's surname: the one he was
// born with, or one made from his trade on the day they marry. Two men or two women take the elder's.
export function marry(sim, a, b) {
  const head = a.sex !== b.sex ? (a.sex === 'm' ? a : b) : a.age >= b.age ? a : b, other = head === a ? b : a;
  head.surname ||= newSurname(sim, head);
  // Somebody who came from the other island keeps the name that says so.
  if (!(other.surname && other.origin !== sim.name && other.origin)) other.surname = head.surname;
  return head.surname;
}
export const inherit = (mum, dad) => dad?.surname || mum?.surname || null;

// The trades a person grew up around, father's and mother's, living or remembered.
export function familyTrades(sim, v) {
  return v.parents.map(id => sim.person(id)).filter(p => p?.trade).map(p => ({ trade: p.trade, name: p.name, tie: p.sex === 'm' ? 'father' : 'mother' }));
}
export const calling = (sim, v, trade) => familyTrades(sim, v).find(f => f.trade === trade);

// Saves from before surnames: couples are named from his trade now, and their children after them.
export function nameFamilies(sim) {
  for (const v of sim.villagers) { const p = v.partner && sim.v(v.partner); if (p && v.id < p.id) marry(sim, v, p); }
  for (const v of [...sim.villagers].sort((a, b) => b.age - a.age)) if (!v.surname && v.parents.length) { const [mum, dad] = v.parents.map(i => sim.person(i)); v.surname = inherit(mum, dad); }
  sim.surnames = true;
}

// Saves from when unrelated families could share a surname. The one that has had it longest keeps it, and the others take a new one.
export function ownNames(sims) {
  const families = [];
  for (const s of sims) {
    const all = [...s.villagers, ...s.graves], left = new Set(all.filter(v => v.surname));
    for (const first of left) {
      const kin = [first]; left.delete(first);
      for (const a of kin) for (const b of left) if (b.surname === a.surname && (a.partner === b.id || b.partner === a.id || a.parents?.includes(b.id) || b.parents?.includes(a.id) || a.parents?.some(p => b.parents?.includes(p)))) { left.delete(b); kin.push(b); }
      const wed = s.log.find(l => l.type === 'love' && l.text.includes(`the name ${first.surname}`) && l.who.some(i => kin.some(v => v.id === i)));
      families.push({ s, kin, since: wed?.tick ?? 0, id: Math.min(...kin.map(v => v.id)) });
    }
  }
  const kept = new Set();
  for (const f of families.sort((a, b) => a.since - b.since || a.id - b.id)) {
    const old = f.kin[0].surname; if (!kept.has(old)) { kept.add(old); continue; }
    const adults = f.kin.filter(v => v.age >= 18), head = (adults.length ? adults : f.kin).sort((a, b) => (b.sex === 'm') - (a.sex === 'm') || b.age - a.age)[0], name = newSurname(f.s, head), ids = new Set(f.kin.map(v => v.id));
    const rest = new Set(families.filter(o => o !== f && o.s === f.s && o.kin[0].surname === old).flatMap(o => o.kin.map(v => v.id))), fix = t => t.replace(new RegExp(`\\b${old}\\b`, 'g'), name);
    for (const v of f.kin) { v.surname = name; for (const m of v.memories || []) m.text = fix(m.text); }
    for (const l of f.s.log) if (l.who.some(i => ids.has(i)) && !l.who.some(i => rest.has(i))) l.text = fix(l.text);
    kept.add(name);
  }
}

// Saves from when repeated names were numbered ("Cora II"). They go back to the plain name, or a fresh one if a namesake shares the surname.
export function plainNames(sims) {
  const people = sims.flatMap(s => [...s.villagers, ...s.graves]);
  for (const s of sims) for (const v of [...s.villagers, ...s.graves]) {
    if (!/ I{2,}$/.test(v.name)) continue;
    const old = v.name, base = old.replace(/ I+$/, '');
    v.name = people.some(o => o !== v && o.name === base && o.surname === v.surname) ? s.freshName(v.sex, v.surname) : base;
    const fix = t => t.replace(new RegExp(`${old}(?!I)`, 'g'), v.name);
    for (const i of sims) { for (const l of i.log) l.text = fix(l.text); for (const p of i.villagers) for (const m of p.memories) m.text = fix(m.text); for (const d of Object.values(i.discoveries || {})) if (d.by === old) d.by = v.name; for (const e of i.pending) if (e.byName === old) e.byName = v.name; }
  }
}
