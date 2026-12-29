// The island engine: needs, work, relationships, families and the physics of invention.
// It never talks to an AI directly. It leaves requests in `this.asks`, and mind.js answers them.
import { change as changeOf, changeAtHome } from './wardrobe.js';
import { conditions, affect, inspire, spark, eager, dined, tiredOf, base } from './conditions.js';
import { opinion, between, feel, warmTo, firstViews } from './feelings.js';
import { bestBoat, setOff, aboard, BOATS, dockOf, wantDock, freeBoat } from './boats.js';
import { chooseCargo, land, canBuy, understanding, practise as learnTongue, nextVoyage, landfall } from './sea.js';
import { weather, upkeepJobs, startUpkeep, repaired, sound, SHABBY, repairNeeds } from './upkeep.js';
import { facing, peersOf, tieWith, allTies, metPeers, atWar, islandOf } from './facing.js';
import { SPECIES, spawnHerds, wild, herd, pens, nearest, roam, tameTarget, refreshPens, breed, assignRides, pace, haul, drags, trudge } from './animals.js';
import { scurry } from './mice.js';
import { lookOut, calling as beckons, horizon, seen } from './horizon.js';
import { tend, needsOf, petting, HEARTS } from './critters.js';
import { unfed, fodder, ration, fill, feedLeft, penShown, FEED_FULL } from './fodder.js';
import { NOSE, petOf, petShown, bringStrays, moreStrays, befriendable, mayBefriend, approach, befriend, roamPets } from './pets.js';
import { catchIllness, drain, passes, badMeal, treat, wounded, RAW_RISK } from './illness.js';
import { RAW, RECIPES, TRADES, PROCESSES, ERAS } from './items.js';
import { variant, rotten, choices, worthDoing, yields, inHand, spoil, relabel, rottenGoods, waste, burnLoad } from './food.js';
import { catalogue } from './goods.js';
import { forgetFire } from './unlit.js';
import { KINDS, HEARTH, CLEANS, cleaner, amountsTo, outdone, homely, vents, unvented, fitVents, bedOf, bedless, fitBeds, houseBeds, sortOriginals, effects } from './originals.js';
import { useful, goal, plenty, idle } from './supply.js';
import { notice, wanted, report, affects, jot, aimOf } from './problems.js';
import { law, gather } from './laws.js';
import { doDeed, tempted, steal, brawl, penance, shunned } from './crime.js';
import { board as putToSea, migrate, forget, settler, abroad } from './moving.js';
import { muster, ready, strike, homeAgain, relations } from './war.js';
import { heard } from './voice.js';
import { SLOTS, fits, holding, life, rack, dress, wield } from './gear.js';
import { uneasy, tense, armsOpen, armsWhy, armsWanted, armsJobs, startArms, kit } from './arms.js';
import { gifts } from './influence.js';
import { learn, leadFor, spend, recall } from './leads.js';
import { leader, guide, called, rounds, hearten } from './leader.js';
import { fullName, marry, inherit, calling, nameFamilies, family, conceive } from './family.js';
import { maker, claimed, claimedForHomes, holders, progress, take, advance } from './tasks.js';
import { inside, roofless, empties, unneeded, settle, homeOf, nightAtHome, room, ease, mood, SORE, homeName, roofed } from './homes.js';
import { PILE, change, shelf, sources, spotOf, loads, heft, tidy, inventory, at as goodsAt, meals, larderRoom, dropOff, openTo, market, workplaceOf, swapChoice } from './stores.js';
import { bridged, inRiver, inSea, enter, wading, leave, planBridge, bank, raise } from './river.js';
import { fields, clearFields, tidyRoads, countTrip, planRoads, nextStretch, lay, wear, isRoad, roadList, route } from './roads.js';
import { lit, reach, canHeat, heated, lighting, fuel, stoke, burnDown, hungry, wood, burns, flame, fireless, kept, LOW, FULL, URGENT } from './fire.js';
import { needs, needsNow } from './calls.js';
import { upgradeFor, upgrader, better, rebuild, tidings } from './upgrades.js';
import { SEASON_DAYS, temperature, fires, warm, shelter, COLD, CHILLY, HEAT } from './climate.js';
import { makeWorld, strew, NODES, MINED, FARM_REGROW, findPath, costs, climb, flood, rng, T, W, idx } from './world.js';

export const DAY = 144;            // ticks per day (10 minutes each)
// Shaping wood, bone or stone is carving by another name.
export const sameWork = (needed, tried) => PROCESSES[needed] === PROCESSES[tried] || (tried === 'shape' && PROCESSES[needed] === 'work');
const CARRIES = /\b(carr(y|ier|ying)|baskets?|bags?|sacks?|pouch(es)?|(back)?packs?|haul(er|ing)?)\b/i;
// What an invention must be, or be for, before it counts as a tool for that work. A chimney is no axe, whatever the judge says.
const SUITS = {
  cut: /\b(kni(fe|ves)|blades?|edged?|cut\w*|scrap\w*|slic\w*|chopper|sharp\w*|flakes?|razors?|swords?|daggers?)\b/i,
  hunt: /\b(hunt\w*|spears?|javelins?|bows?|arrows?|slings?\w*|darts?|clubs?|weapons?|atlatl|bolas?|boomerangs?|traps?|snares?)\b/i,
  dig: /\b(dig\w*|shovels?|spades?|hoes?|till\w*|trowels?|plou?ghs?|plows?|mattocks?)\b/i,
  fish: /\b(fish\w*|harpoons?|nets?|hooks?|barb\w*|lures?)\b/i,
  chop: /\b(axes?|hatchets?|adzes?|cleavers?|chop\w*|fell(ing)?|trees?|logs?|timber)\b/i,
  sew: /\b(needles?|awls?|sew\w*|stitch\w*|fasten\w*|threads?|pins?)\b/i,
  mine: /\b(pick(axe)?s?|mattocks?|min(e|es|ing|er)|quarry\w*|ores?|hammers?|mauls?|chisels?|smash\w*)\b/i,
  hold: /\b(hold\w*|contain\w*|jars?|pots?|bowls?|vessels?|jugs?|cups?|buckets?|flasks?|bottles?|waterskins?|pouch(es)?|troughs?|stor(e|es|ing|age))\b/i,
  boil: /\b(boil\w*|pots?|kettles?|cauldrons?)\b/i,
  tame: /\b(tam(e|es|ing)|lassos?|nooses?|snares?|leash(es)?|halters?|catch\w*|leads?|herd\w*)\b/i,
  ride: /\b(rid(e|es|ing|er)|saddles?|bridles?|reins?|harness\w*|stirrups?)\b/i,
  saw: /\b(saws?|sawing|teeth|toothed)\b/i,
  light: /\b(spark\w*|strik\w*|lighters?|firestarters?|fire ?(starters?|drills?|lighters?)|flint|tinder\w*|kindl\w*)\b/i,
};
const suits = (cap, text) => !SUITS[cap] || SUITS[cap].test(text);
const TRIAL = 3.2;                 // how badly materials for an experiment are wanted
export const DAYS_PER_YEAR = SEASON_DAYS * 4;
// People age faster than the calendar, or nobody would live to see their children grow up.
export const DAYS_TO_AGE = 4;      // days for a villager to grow a year older
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const NAMES = {
  f: ['Asha', 'Brenna', 'Cora', 'Dessa', 'Eira', 'Fenna', 'Greta', 'Hesper', 'Isla', 'Juna', 'Kaya', 'Luma', 'Mira', 'Nessa', 'Orla', 'Petra', 'Runa', 'Suri', 'Tamsin', 'Una', 'Vesna', 'Willa', 'Yara', 'Zofi', 'Alma', 'Bryn', 'Calla', 'Dova', 'Elin', 'Faye', 'Gwen', 'Hilda', 'Inga', 'Jorah', 'Kirsi', 'Linnea', 'Maren', 'Nola', 'Odette', 'Pia', 'Rowan', 'Signe', 'Tova', 'Ursa', 'Vera', 'Wilma', 'Ylva', 'Zinnia'],
  m: ['Arlo', 'Bram', 'Corin', 'Dax', 'Eskil', 'Finn', 'Garth', 'Hale', 'Ivo', 'Joss', 'Kellan', 'Leif', 'Marek', 'Nico', 'Oren', 'Pike', 'Quill', 'Rafe', 'Soren', 'Tobin', 'Ulric', 'Vance', 'Wren', 'Zeke', 'Alder', 'Birk', 'Colm', 'Dorn', 'Emric', 'Falk', 'Gorm', 'Hugo', 'Ilan', 'Jarl', 'Knut', 'Lars', 'Magnus', 'Nils', 'Otto', 'Per', 'Ragnar', 'Sven', 'Torin', 'Ulf', 'Viggo', 'Wulf', 'Yorick', 'Zoran'],
};
const TRAITS = ['curious', 'patient', 'hot-headed', 'generous', 'shy', 'playful', 'stubborn', 'gentle', 'ambitious', 'dreamy', 'practical', 'witty', 'brave', 'cautious', 'proud', 'loyal'];
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const TRADE_KEYS = Object.keys(TRADES), PICKABLE = TRADE_KEYS.filter(t => t !== 'leader'), CIVIL = PICKABLE.filter(t => !['soldier', 'guard'].includes(t));
// Added after others had played on, so these come from who somebody is and not from the dice.
const martial = v => { v.skills.soldier ??= Math.round(3 + v.id * 11 % 12 + (v.traits.includes('brave') ? 10 : 0)); v.skills.guard ??= Math.round(3 + v.id * 5 % 12 + (v.traits.includes('loyal') ? 10 : 0)); };
const mine = (v, trade) => v.trade === trade || v.craft === trade;   // a leader keeps up the trade they had before

export class Sim {
  constructor({ seed = Math.floor(Math.random() * 1e9), villagers = 15, maxVillagers = 30, name = 'Ember Isle', lacks = [], shape = {}, others = [], tick = 36 } = {}) {
    this.name = name; this.peer = null; this.others = others; this.imports = []; this.lastVoyage = tick - 36 - DAY; this.sailed = {};
    this.seed = seed; this.maxVillagers = maxVillagers;
    this.world = makeWorld(seed, lacks, shape); this.home = this.world.home;
    this.r = rng(seed ^ 0x5bd1e995);
    this.tickNo = tick; this.began = this.day; this.nextId = 1;
    this.villagers = []; this.graves = []; this.abroad = []; this.crimes = []; this.raid = null; this.voice = null; this.rel = {}; this.structures = [];
    this.bridges = []; this.fords = {}; this.bridgePlan = null; this.led = { since: 0 }; this.focus = null; this.laws = [];
    this.roads = {}; this.trips = {}; this.roadPlan = null;
    this.stock = {}; this.known = []; this.custom = {}; this.log = [];
    this.pending = [];      // experiments waiting for materials
    this.notes = [];        // what past experiments taught the village
    this.fails = {};        // failures per puzzle, so clues become clearer
    this.stats = { births: 0, deaths: 0, experiments: 0, discoveries: 0, rotted: 0, burned: 0, bait: 0 };
    this.asks = []; this.aiOn = false;
    spawnHerds(this);
    for (let i = 0; i < villagers; i++) this.addVillager({ sex: i % 2 ? 'm' : 'f', age: 18 + this.r() * 10 });
    bringStrays(this); delete this.others;
    this.note('arrival', `${villagers} people wake on an island with nothing but sticks and stones.`);
  }

  // ── small helpers
  // The first people they ever met, if they have met any.
  get contact() { return allTies(this).find(t => t.contact)?.contact || null; }
  get day() { return Math.floor(this.tickNo / DAY) + 1; }
  get hour() { return (this.tickNo % DAY) / 6; }
  get season() { return SEASONS[Math.floor((this.day - 1) / SEASON_DAYS) % 4]; }
  get year() { return Math.floor((this.day - 1) / DAYS_PER_YEAR) + 1; }
  rand(a, b) { return a + this.r() * (b - a); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  v(id) { return this.villagers.find(v => v.id === id); }
  recipe(id) { return RECIPES[id] || this.custom[id]; }
  info(id) { return RAW[id] || this.recipe(id) || variant(id) || {}; }
  knows(id) { return this.known.includes(id); }
  knownRecipes() { return this.known.map(k => this.recipe(k)); }
  has(type) { return this.structures.some(s => s.type === type); }
  maxHeat() { return Math.max(0, ...this.structures.map(s => this.recipe(s.type).heat_out || 0)); }
  add(item, n, at, who) { return change(this, item, n, at, who); }
  // How much weight somebody can carry: a grown adult 8, children and elders less, and more with a basket, horse or cart.
  canCarry(v) { return (v.age < 6 ? 2 : v.age < 14 ? 5 : v.age > 60 ? 6 : 8) + 2 * ((v.gear.carry ? this.recipe(v.gear.carry).value : 0) + haul(this, v)); }
  // An age begins once most of the previous one is mastered and several of its own discoveries are made.
  get era() {
    const got = i => this.known.filter(k => RECIPES[k]?.era === i && !RECIPES[k].late).length, all = i => Object.values(RECIPES).filter(r => r.era === i && !r.late).length;
    let e = 0;
    while (e < ERAS.length - 1 && got(e) >= all(e) * 0.6 && got(e + 1) >= 3) e++;
    return e;
  }
  adults() { return this.villagers.filter(v => v.age >= 14); }
  note(type, text, who = []) {
    this.log.push({ id: this.nextId++, tick: this.tickNo, day: this.day, type, text, who });
    if (this.log.length > 500) this.log.shift();
    const n = this.stats.entries ||= {}; n[type] = (n[type] || 0) + 1;
  }
  remember(v, text) { v.memories.push({ day: this.day, text }); if (v.memories.length > 14) v.memories.shift(); }

  // ── people
  // A first name nobody has had if possible, then one no living islander has. Two people never share a full name.
  freshName(sex, surname) {
    const here = [...this.villagers, ...this.graves], all = [...here, ...(this.others || peersOf(this)).flatMap(p => [...p.villagers, ...p.graves])], same = o => (o.surname || null) === (surname || null);
    const without = l => NAMES[sex].filter(n => !l.some(o => o.name === n)), tiers = [without(all), without([...this.villagers, ...all.filter(same)]), without(all.filter(same)), without(this.villagers), NAMES[sex]];
    return this.pick(tiers.find(t => t.length));
  }
  addVillager({ sex, age, parents = [], name }) {
    const surname = inherit(...parents);
    name ||= this.freshName(sex, surname);
    const [mum, dad] = parents;
    const skills = {};
    for (const t of CIVIL) skills[t] = Math.round(parents.length ? (mum.skills[t] + dad.skills[t]) * 0.12 + this.rand(0, 8) : this.rand(3, 18));
    if (!parents.length) skills[this.pick(CIVIL)] += 20;
    skills.leader = 4 + this.nextId * 7 % 13;
    const traits = parents.length ? [this.pick(mum.traits), this.pick(TRAITS)] : [this.pick(TRAITS), this.pick(TRAITS)];
    const roll = this.r(), other = sex === 'f' ? 'm' : 'f';
    const v = {
      id: this.nextId++, name, surname, sex, age, x: this.home.x + Math.round(this.rand(-3, 3)), y: this.home.y + Math.round(this.rand(-2, 2)),
      attracted: roll < 0.88 ? [other] : roll < 0.94 ? ['f', 'm'] : [sex],
      needs: { food: this.rand(65, 95), water: this.rand(65, 95), energy: this.rand(75, 100), social: this.rand(50, 80), fun: this.rand(50, 80), warmth: 80, comfort: 60 },
      health: 100, sick: false, skills, speaks: Object.fromEntries([...new Set(parents.flatMap(p => Object.keys(p.speaks || {})))].map(k => [k, Math.round(Math.max(...parents.map(p => p.speaks?.[k] || 0)) * 0.5)])), traits: [...new Set(traits)], trade: null, tradeDay: 0, inv: {}, wear: {}, gear: {},
      steps: [], doing: 'Looking around', thought: '', goal: '', say: null, memories: [], plan: [], planned: 0,
      partner: null, parents: parents.map(p => p.id), pregnant: 0, father: null,
      look: { skin: Math.floor(this.rand(0, 6)), hair: Math.floor(this.rand(0, 6)) },
    };
    v.origin = this.name; v.uid = `${this.name}-${v.id}`; martial(v);
    if (parents.length) { v.x = mum.x; v.y = mum.y; v.look = { skin: this.pick(parents).look.skin, hair: this.pick(parents).look.hair }; }
    this.villagers.push(v);
    return v;
  }
  key(a, b) { return a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`; }
  bond(a, b) { return this.rel[this.key(a, b)] ||= { aff: 0, rom: 0, met: 0, spark: this.rand(-6, 4) }; }
  isKin(a, b) {
    return a.parents.includes(b.id) || b.parents.includes(a.id) || a.parents.some(p => b.parents.includes(p)) ||
      a.parents.some(p => { const q = this.person(p); return q && (q.parents.includes(b.id) || q.parents.some(g => b.parents.includes(g))); }) ||
      b.parents.some(p => this.person(p)?.parents.includes(a.id));
  }
  person(id) { return this.v(id) || this.graves.find(g => g.id === id) || this.abroad.find(o => o.id === id); }
  settleHomes() { settle(this); }
  // How `a` would describe `b`. With `shared`, how both would put it.
  relLabel(a, b, shared) {
    if (a.partner === b.id) return 'partner';
    if (a.parents.includes(b.id)) return 'parent';
    if (b.parents.includes(a.id)) return 'child';
    if (a.parents.some(p => b.parents.includes(p))) return 'sibling';
    const x = this.rel[this.key(a, b)];
    if (!x) return 'stranger';
    if (x.rom > 25) return 'sweetheart';
    const n = shared ? between(this, a, b) : opinion(this, a, b);
    return n > 55 ? 'close friend' : n > 20 ? 'friend' : n < -12 ? 'rival' : 'acquaintance';
  }

  // ── what is possible right now
  toolsFor(cap, lvl = 1) {
    return this.knownRecipes().filter(r => r.caps && (r.caps[cap] || 0) >= lvl).sort((a, b) => b.caps[cap] - a.caps[cap]);
  }
  // The best tool they have for a kind of work. A bow or spear worn as a weapon hunts as well as any other, but nobody else can count on it.
  holdsCap(v, cap, worn = true) {
    let best = null;
    for (const i in v.inv) { const c = this.recipe(i)?.caps?.[cap]; if (c && (!best || c > best.lvl)) best = { item: i, lvl: c }; }
    const w = worn && v.gear?.weapon, c = w && this.recipe(w)?.caps?.[cap]; if (c && (!best || c > best.lvl)) best = { item: w, lvl: c, worn: true };
    return best;
  }
  stockCap(cap, lvl = 1) { return this.toolsFor(cap, lvl).find(t => this.stock[t.id] > 0); }
  capAround(cap, lvl = 1) { return cap === 'boil' && this.potted() || !!this.stockCap(cap, lvl) || this.villagers.some(v => (this.holdsCap(v, cap, false)?.lvl || 0) >= lvl); }
  accessible(item) {
    const raw = RAW[item];
    if (raw && !this.local(item)) return this.imports.includes(item) || (this.stock[item] || 0) > 0;
    return raw ? !raw.cap || this.toolsFor(raw.cap, raw.lvl).length > 0 : this.knows(item);
  }
  // Can this raw material still be had on this island? A mined one stops counting once every deposit is empty.
  local(item) {
    this._local ||= new Set(this.world.nodes.filter(n => n.max > 0 && (!MINED.has(n.type) || n.amount >= 1)).map(n => n.type));
    return this._local.has(RAW[item].node);
  }
  materials() { return [...Object.keys(RAW), ...this.known.filter(k => !this.recipe(k).makes && !['structure', 'bridge', 'money', 'practice'].includes(this.recipe(k).kind))].filter(i => this.accessible(i)); }
  // What each kind of deposit gives, what the villagers have found it's good for, and whether they can collect it.
  resources() {
    const out = {}, known = this.knownRecipes();
    for (const [item, raw] of Object.entries(RAW)) {
      const uses = known.filter(r => r.needs.some(n => choices(r, n).includes(item))).map(r => r.id);
      if (item === 'water') uses.unshift('drinking'); else if (raw.food) uses.unshift('eating');
      (out[raw.node] ||= []).push({ item, uses, can: !raw.cap || this.toolsFor(raw.cap, raw.lvl).length > 0 });
    }
    return out;
  }
  // Undiscovered things whose every ingredient is already within reach.
  frontier() {
    const heat = this.maxHeat();
    return Object.values(RECIPES).filter(r => !this.knows(r.id) && (!r.gate || (r.gate === 'arms' ? uneasy(this) : r.gate === 'money' ? allTies(this).some(t => t.moneyNeeded) : r.gate.split('|').some(g => this.knows(g)))) && r.heat <= heat && (!r.cap || this.toolsFor(r.cap).length) &&
      (!r.station || this.has(r.station)) && r.needs.every(n => n.any.some(a => this.accessible(a))));
  }

  // What a job must leave in the store: wood for the fire, whatever others have put by for their own jobs,
  // and while anyone sleeps in the open, the makings of a home.
  saved(r, item, v = null) {
    const fire = kept(this, item) + claimed(this, item, v);
    if (r.home || r.caps || r.heat_out || !RAW[item] || RAW[item].food || !roofless(this)) return fire;
    const h = this.knownRecipes().filter(x => x.home).sort((a, b) => a.home - b.home)[0];
    return fire + Math.max(0, (h?.needs.find(n => n.any.includes(item))?.qty || 0) - claimedForHomes(this, item, v));
  }
  stocked(r) { return r.needs.every(n => choices(r, n).some(a => (this.stock[a] || 0) - this.saved(r, a) >= n.qty)); }

  // ── the village job board: works backwards from needs to raw materials
  buildBoard() {
    fitVents(this); fitBeds(this); tidings(this); wantDock(this);
    const jobs = new Map(), pop = this.villagers.length, coming = {}, busy = {};
    for (const v of this.villagers) {
      for (const [i, n] of Object.entries(v.incoming || {})) coming[i] = (coming[i] || 0) + n;
      if (v.job) busy[v.job] = (busy[v.job] || 0) + 1;
      if (v.task && v.task.key !== v.job) {
        busy[v.task.key] = (busy[v.task.key] || 0) + 1;
        const r = v.task.recipe && this.recipe(v.task.recipe); if (r && !['structure', 'bridge'].includes(r.kind)) coming[r.id] = (coming[r.id] || 0) + r.qty;
      }
    }
    const post = (key, job, prio) => {
      const old = jobs.get(key);
      if (!old || old.prio < prio) jobs.set(key, { key, ...job, prio });
    };
    // While people sleep in the open, a roof comes before nearly everything, and what it's built from is kept for it.
    const out = roofless(this), starving = this.foodDays < 0.4;
    const canMake = maker(this);
    const wantCap = (cap, lvl, prio, path) => {
      if (this.capAround(cap, lvl)) return true;
      const t = this.toolsFor(cap, lvl).find(t => !path.includes(t.id) && canMake(t.id, path));
      if (t) want(t.id, 1, prio * 1.1, path);
      return false;
    };
    const want = (item, n, prio, path = []) => {
      if (path.includes(item) || path.length > 9) return;
      const need = n - inHand(this, item) - (coming[item] || 0) + (path.length ? 0 : claimed(this, item));
      if (need <= 0) return;
      const p = [...path, item], raw = RAW[item];
      if (!path.length && prio !== TRIAL && prio < URGENT) prio *= 0.55 + 0.45 * need / n;   // the fuller the store, the less it matters
      if (raw) {
        if (!this.local(item)) return;
        if (raw.cap && !wantCap(raw.cap, raw.lvl, prio, p)) return;
        post(`gather:${item}`, { kind: 'gather', item, trade: raw.trade, text: `Gather ${item}` }, prio);
      } else if (this.knows(item)) make(this.recipe(item), Math.min(3, Math.ceil(need / this.recipe(item).qty)), prio, p);
    };
    const make = (r, batches, prio, path) => {
      if (r.heat > this.maxHeat()) {
        const st = this.knownRecipes().find(x => (x.heat_out || 0) >= r.heat);
        if (st && !path.includes(st.id)) make(st, 1, prio * 1.1, [...path, st.id]);
        return;
      }
      if (r.station && !this.has(r.station)) {
        if (this.knows(r.station) && !path.includes(r.station)) make(this.recipe(r.station), 1, prio * 1.1, [...path, r.station]);
        return;
      }
      if (r.cap && !wantCap(r.cap, 1, prio, path)) return;
      // One of each building at a time, unless there are people enough without a roof to fill more.
      const full = ['structure', 'bridge'].includes(r.kind) && (busy[`craft:${r.id}`] || 0) >= (r.home ? Math.max(1, Math.min(3, Math.ceil(out / r.home))) : 1);
      let ready = true, possible = true;
      for (const n of r.needs) {
        if (choices(r, n).some(a => (this.stock[a] || 0) - this.saved(r, a) >= (full ? 0 : n.qty))) continue;
        ready = false;
        const opts = n.any.filter(a => canMake(a, path)).sort((a, b) => (this.stock[b] || 0) - (this.stock[a] || 0));
        if (opts[0]) want(opts[0], (full ? 0 : n.qty * batches) + this.saved(r, opts[0]), prio * 1.03, path); else possible = false;
      }
      if (r.heat && !wood(this)) return want('stick', 2, prio * 1.05, path);   // nothing to light the fire with
      // Things wanted for themselves are offered before everything is there: whoever takes the job on fetches the rest.
      if (!full && (ready || (possible && path.length < 2)))
        post(`craft:${r.id}`, { kind: 'craft', recipe: r.id, ...(ready ? {} : { short: true }), ...(r.home && out ? { roof: true } : {}), trade: r.trade, text: r.kind === 'structure' ? `Build a ${r.id}` : r.kind === 'bridge' ? 'Build a bridge over the river' : `Make ${r.id}` }, prio * 1.05);
    };

    // Food first.
    const foodHave = Object.entries(this.stock).reduce((s, [i, n]) => s + (this.info(i).food || 0) * n, 0);
    const target = pop * 190, hunger = clamp(1 - foodHave / target, 0, 1);
    this.foodDays = foodHave / Math.max(1, pop * 70);
    if (hunger > 0) {
      for (const i in RAW) if (RAW[i].food && this.accessible(i) && !(law(this, 'fresh') && this.foodDays > 1.5)) want(i, 12 + pop * 2, (1.5 + hunger * 3.5) * (1 + this.villagers.filter(v => tiredOf(v) && tiredOf(v) !== i).length / pop * 0.6));   // people tired of one food go after another
      for (const r of this.knownRecipes()) if (r.kind === 'food') want(r.id, pop * 3, 2.2 + hunger * 3.5);
    }
    // Clothes, a basket and so on for everyone.
    const sore = mood(this) < 45;   // an uncomfortable village sees to beds and roofs sooner
    const personal = [['clothing', this.season === 'Winter' || this.season === 'Autumn' ? 3.2 : 2], ['container', 2], ['carry', 2], ['fun', 1.5]];
    for (const [kind, prio] of personal) {
      const opts = this.knownRecipes().filter(r => r.kind === kind && canMake(r.id, [])).sort((a, b) => (b.value || 1) - (a.value || 1));
      if (!opts.length) continue;
      const lacking = this.villagers.filter(v => v.age >= 3 && !v.gear[kind] && !(kind === 'clothing' && v.packed)).length;
      const inStock = opts.reduce((s, r) => s + (this.stock[r.id] || 0), 0);
      if (lacking > inStock) want(opts[0].id, Math.min(3, lacking), prio);
    }
    for (const [item, n, prio] of armsWanted(this, canMake)) want(item, n, prio);
    armsJobs(this, post);
    // Tools for every kind of work.
    const caps = [...new Set(this.knownRecipes().flatMap(r => Object.keys(r.caps || {})))].filter(c => c !== 'hold' && c !== 'boil');
    for (const cap of caps) {
      const t = this.toolsFor(cap).find(t => canMake(t.id, []));
      if (!t) continue;
      const count = this.toolsFor(cap).reduce((s, x) => s + (this.stock[x.id] || 0), 0) + this.villagers.filter(v => this.holdsCap(v, cap, false)).length;
      const goal = ['sew', 'saw', 'light'].includes(cap) ? 1 : Math.ceil(pop / 4);
      if (count < goal) want(t.id, (this.stock[t.id] || 0) + 1, count ? 2.2 : 3.4);
      else if (!this.stock[t.id] && !this.villagers.some(v => v.inv[t.id])) want(t.id, 1, 1.8);
    }
    // One pot is always kept for boiling water, even when everybody has a waterskin to drink from.
    const pot = !this.potted() && this.toolsFor('boil').find(t => canMake(t.id, [])); if (pot) want(pot.id, 1, 3.4);
    // Homes and village works.
    // Families stuck sharing with strangers, or sleeping outside, want somewhere of their own.
    if (this.homes() < pop + 3 || (this.crowded && (this.split || empties(this).length < 2) && this.homes() < pop * (this.split ? 3.5 : 2) + 4)) {
      const can = this.knownRecipes().filter(r => r.home && canMake(r.needs[0].any[0], [])).sort((a, b) => b.home - a.home), h = out && can.find(r => this.stocked(r)) || can[0];
      if (h) make(h, out ? Math.min(3, Math.ceil(out / h.home)) : 1, out ? starving ? 4 : 5.8 : sore ? 4 : 3, [h.id]);
    }
    for (const r of this.knownRecipes()) {
      if (r.kind === 'structure' && !r.home) {
        const n = this.structures.filter(s => s.type === r.id).length;
        if (n < (r.per ? Math.ceil(pop / r.per) : 1)) make(r, 1, r.id === 'campfire' ? URGENT : r.heat_out === 1 ? 4 : r.dock ? 3.2 : BOATS[r.id] && beckons(this) && !this.boat() ? 3.4 : 2.4, [r.id]);
      }
      if (r.kind === 'material') want(r.id, goal(this, r.id), useful(this, r.id) ? 1 : 0.5);
      if (r.kind === 'medicine') want(r.id, 3, 1.6);
      if (r.kind === 'bandage') want(r.id, tense(this) ? 8 : 4, this.villagers.some(wounded) ? 3 : tense(this) ? 2.4 : 1.4);
      if (r.kind === 'lore') want(r.id, 1, 1.2);
      // Every home wants a chimney or something like it, but only one. Of several kinds, they make the best.
      if (r.kind === 'home' && vents(r)) { if (r === this.knownRecipes().filter(vents).sort((a, b) => b.value - a.value)[0]) want(r.id, unvented(this).length, 1.6); }
      else if (r.kind === 'home') want(r.id, this.structures.filter(s => this.recipe(s.type).home).length, 0.9);
      // Beds are fitted to homes too: one for each home that somebody lives in, of the best kind they know.
      if (r.kind === 'bed' && r === this.knownRecipes().filter(k => k.kind === 'bed').sort((a, b) => b.value - a.value)[0]) want(r.id, Math.min(3, bedless(this).length), sore ? 2.6 : 1.6);
      if (r.kind === 'money') want(r.id, 30, 1.8);
    }
    if (market(this) && this.villagers.some(v => v.age >= 14 && swapChoice(this, v))) post('swap', { kind: 'swap', trade: 'trader', text: 'Swap spare food at the market' }, 1.6);
    if (this.bridgePlan && this.knows('bridge')) make(this.recipe('bridge'), 1, 2.3, ['bridge']);
    if (this.roadPlan) post('road', { kind: 'road', trade: 'builder', text: this.roadPlan.join ? 'Join two roads together' : `Lay a road between ${this.roadPlan.name}` }, 2.1);
    // Fires need wood: enough in store for the day, and somebody to put it on before the fire goes out.
    if (this.structures.some(s => this.recipe(s.type).heat_out)) {
      const low = hungry(this); if (low?.prio === URGENT && burns(this) < 6) want('stick', 8, URGENT);   // enough to last, not just a stick or two
      want('stick', Math.max(6, 14 - 4 * Math.floor(this.stock.log || 0)), Math.min(4.8, low?.prio || 1.8));   // a log lasts as long as four
      if (low && wood(this)) post('feed', { kind: 'feed', trade: 'woodcutter', text: lit(this, low.place) ? 'Bring wood to the fire' : 'Light the fire again' }, low.prio + 0.3);
    }
    if (waste(this) >= 5 && fires(this).length) post('burn', { kind: 'burn', trade: 'cook', text: 'Burn the rotten food' }, 2.4);
    upkeepJobs(this, post, want, canMake);
    for (const s of unneeded(this).slice(0, 2)) post(`dismantle:${s.id}`, { kind: 'dismantle', place: s.id, trade: 'builder', text: `Take down an unneeded ${s.type}` }, 2);
    // Strays need no pen or lasso, only somebody with a bit of food to share.
    for (const k of befriendable(this)) post(`befriend:${k}`, { kind: 'befriend', species: k, trade: 'forager', text: `Make friends with a stray ${k}` }, 1.3);
    // Animals in a pen only have what people bring them.
    const bare = unfed(this);
    if (bare) {
      const prio = feedLeft(bare) < FEED_FULL / 4 ? 3.4 : 2.4;
      if (fodder(this).length || this.local('plant fibre')) post('fodder', { kind: 'fodder', trade: 'herder', text: 'Bring food to the animal pen' }, prio + 0.3);
    }
    // Herding.
    if (this.has('animal pen') && this.capAround('tame')) {
      const k = tameTarget(this);
      if (k) post(`tame:${k}`, { kind: 'tame', species: k, trade: 'herder', text: `Tame a wild ${k}` }, k === 'horse' ? 3 : 2.6);
    }
    if (this.has('motor car') || this.has('motorboat')) want('petrol', 8, 2.4);
    for (const i in RAW) if (this.accessible(i) && (i !== 'water' || this.pending.length)) {
      const export_ = metPeers(this).some(p => !p.local(i));
      want(i, RAW[i].food ? 5 + Math.ceil(pop / 3) + (export_ ? 18 : 0) : goal(this, i), export_ ? 1.6 : useful(this, i) ? 0.8 : 0.4);
    }
    // The sea: explore until somebody is found, then trade.
    const trip = this.peer && this.hour > 5 && this.hour < 14 && nextVoyage(this);
    if (trip) post('voyage', { kind: 'voyage', trade: 'trader', text: trip.text, to: trip.to, explore: trip.explore }, trip.prio);
    // Experiments, new ideas, care and entertainment.
    const dark = !this.knows('campfire');   // nobody has worked out fire yet
    for (const e of this.pending) {
      if (e.busy || holders(this, `test:${e.id}`).length) continue;   // whoever took it on is fetching what it needs
      const now = dark && e.puzzle === 'campfire';
      const short = Object.entries(e.idea.ingredients).filter(([i, n]) => (this.stock[i] || 0) - claimed(this, i) < n);
      for (const [i, n] of short) want(i, n, now ? URGENT : TRIAL);
      if (short.every(([i]) => canMake(i))) post(`test:${e.id}`, { ...(short.length ? { short: true } : {}), kind: 'test', exp: e.id, trade: 'thinker', text: `Try an idea: ${e.idea.name}` }, now ? URGENT : 3.6);
    }
    const hint = this.aiOn && !busy.invent && !dark && leadFor(this);
    if (hint) post('invent', { kind: 'invent', trade: 'thinker', text: 'Follow up a hint' }, 4);
    else if (this.tickNo - (this.lastIdea || 0) > 12 + this.era * 14 && this.pending.length + (busy.invent || 0) < 2 + Math.floor(pop / 8)) post('invent', { kind: 'invent', trade: 'thinker', text: 'Ponder a new invention' }, dark && !this.pending.some(e => e.puzzle === 'campfire') && !this.villagers.some(v => v.job === 'invent' && v.puzzle?.id === 'campfire') ? URGENT : idle(this).length ? 3 : 2.6);
    if (treat(this)) post('heal', { kind: 'heal', trade: 'healer', text: 'Tend the sick' }, 5);
    const joy = this.villagers.reduce((s, v) => s + v.needs.fun, 0) / Math.max(1, pop);
    if (leader(this) && this.tickNo - (this.led.round || 0) > 90) post('lead', { kind: 'lead', trade: 'leader', text: 'Go round the village as its leader' }, 5);
    if (joy < 75) post('perform', { kind: 'perform', trade: 'storyteller', text: 'Entertain the village' }, 1 + (75 - joy) / 25);
    // Don't send everybody to one job.
    this.board = [...jobs.values()].map(j => ({ ...j, urgent: j.prio >= URGENT, busy: busy[j.key] || 0, prio: j.prio * called(this, j.trade) / (1 + (busy[j.key] || 0) * 0.7) })).sort((a, b) => b.prio - a.prio);
  }
  // How much there is to gain from a trip to the island in question, or 0 if it can wait.
  worthSailing(boat = this.boat()) {
    const n = Object.values(chooseCargo(this, this.peer, boat.cargo)).reduce((a, b) => a + b, 0);
    return n >= 5 ? n : canBuy(this, this.peer) ? 5 : 0;
  }
  boat() { return bestBoat(this); }
  // The nearest shallow water to the village, where boats land.
  port() {
    if (this._port) return this._port;
    const reach = flood(this.world.tiles, this.home.x, this.home.y);
    let best = null;
    this.world.tiles.forEach((t, i) => {
      const p = { x: i % W, y: Math.floor(i / W) }, d = Math.hypot(p.x - this.home.x, p.y - this.home.y);
      if (t === T.SHALLOW && reach[i] >= 0 && (!best || d < best.d)) best = { ...p, d };
    });
    return this._port = best;
  }
  homes() { return this.structures.reduce((s, x) => s + (this.recipe(x.type).home || 0), 0); }

  // ── trades: people drift toward what the village lacks and what they're good at
  tradeNeed() {
    const need = Object.fromEntries(TRADE_KEYS.map(t => [t, 0]));
    for (const j of this.board || []) need[j.trade] += Math.min(5, j.prio);
    if (atWar(this)) need.soldier += 6;   // a war calls people up
    const holders = Object.fromEntries(TRADE_KEYS.map(t => [t, this.adults().filter(v => v.trade === t).length]));
    return PICKABLE.filter(t => this.tradeOpen(t)).map(t => ({ trade: t, holders: holders[t], need: need[t] + 1 }));
  }
  tradeOpen(t) {
    if (t === 'leader') return !!leader(this);
    if (t === 'soldier' || t === 'guard') return armsOpen(this, t);
    if (t === 'herder') return this.has('animal pen');
    if (t === 'trader') return !!market(this) || !!this.peer && !!this.boat();
    if (['forager', 'thinker', 'woodcutter', 'miner', 'toolmaker', 'storyteller', 'builder'].includes(t)) return true;
    return Object.keys(RAW).some(i => RAW[i].trade === t && this.accessible(i)) || this.knownRecipes().some(r => r.trade === t);
  }
  // Why nobody can take up a trade yet, in plain words for whoever is watching.
  tradeWhy(t) {
    const made = id => this.knows(id) ? 'A builder can put one up.' : 'Nobody has worked out how to build one yet.';
    if (t === 'leader') return 'The villagers choose a leader themselves, once there are at least seven adults and they have had three days to get to know each other.';
    if (t === 'soldier' || t === 'guard') return armsWhy(this, t);
    if (t === 'herder') return `Needs an animal pen to keep animals in. ${made('animal pen')}`;
    if (t === 'trader') return `Needs a market to swap goods at${this.peer ? ', or a boat to reach another island' : ''}. ${made('market')}`;
    const TOOL = { hunt: 'a weapon that can bring down an animal', fish: 'something to catch fish with', cut: 'a cutting edge', chop: 'an axe', dig: 'a digging tool', mine: 'a pick', hold: 'something to carry liquid in' };
    const raw = Object.keys(RAW).filter(i => RAW[i].trade === t), here = raw.filter(i => this.local(i)), cap = here.map(i => RAW[i].cap).find(c => c && !this.toolsFor(c).length);
    if (cap) return `Needs ${TOOL[cap] || 'a new kind of tool'}. Nobody has invented one yet.`;
    if (raw.length && !here.length) return 'There is nothing left on the island for this trade to gather.';
    return `Nobody has worked out how to make anything a ${TRADES[t].label.toLowerCase()} makes yet.`;
  }
  // A trade nobody does always comes first. After that, people lean towards what their parents did.
  scoreTrades(v) {
    const own = this.r() < 0.25;   // some would rather go their own way
    return this.tradeNeed().filter(o => o.trade !== v.trade).map(o => ({ ...o, score: (calling(this, v, o.trade) ? (own ? 0.15 : 2) : 1) * (3 + Math.min(o.need, 12)) * (0.5 + v.skills[o.trade] / 50) / (1 + o.holders * (calling(this, v, o.trade) ? 1 : 3)) })).sort((a, b) => !b.holders - !a.holders || b.score - a.score);
  }
  setTrade(v, trade, why = '') {
    if (!TRADES[trade] || v.trade === trade) return;
    const old = v.trade, kin = calling(this, v, trade);
    v.trade = trade; v.tradeDay = this.day; v.asking = false;
    this.note('trade', old ? `${v.name} leaves ${TRADES[old].skill.toLowerCase()} behind to become a ${TRADES[trade].label.toLowerCase()}.${why ? ` “${why}”` : ''}` : `${v.name} takes up the trade of ${TRADES[trade].label.toLowerCase()}${kin ? `, like their ${kin.tie} ${kin.name}` : ''}.${why ? ` “${why}”` : ''}`, [v.id]);
    this.remember(v, `I became a ${TRADES[trade].label.toLowerCase()}${kin ? `, like my ${kin.tie}` : ''}`);
  }
  reviewTrades() {
    if (this.aiOn) for (const v of this.adults()) if (!v.trade) v.asking = true;
    const free = this.adults().find(v => !v.trade && !v.asking);
    if (free) return this.askTrade(free);
    if (this.aiOn && this.adults().some(v => !v.trade)) return;
    const open = this.tradeNeed(), empty = open.filter(o => !o.holders).sort((a, b) => b.need - a.need)[0];
    if (!empty || this.villagers.some(v => v.asking)) return;
    const crowd = open.filter(o => o.holders > 1).map(o => o.trade);
    // People in their family's trade are the last to be asked to leave it.
    const pull = v => v.skills[empty.trade] - v.skills[v.trade] - (calling(this, v, v.trade) ? 30 : 0) + (calling(this, v, empty.trade) ? 30 : 0);
    const mover = this.adults().filter(v => crowd.includes(v.trade) && this.day - v.tradeDay >= 1)
      .sort((a, b) => pull(b) - pull(a))[0];
    if (mover) this.askTrade(mover, empty.trade);
  }
  askTrade(v, vacancy) {
    if (this.aiOn) { v.asking = true; v.vacancy = vacancy || null; }   // answered with their next plan
    else this.setTrade(v, vacancy || this.scoreTrades(v)[0].trade);
  }

  // ── movement and tasks
  goTo(v, x, y) {
    if (v.steps.length) { v.steps.push({ do: 'home', x, y }); return true; }   // worked out on the way, from wherever they are by then
    if (!this.walkable(x, y)) ({ x, y } = this.dryNear(x, y));
    if (!this.walkable(v.x, v.y)) ({ x: v.x, y: v.y } = this.dryNear(v.x, v.y));
    const p = findPath(this.world.tiles, v.x, v.y, x, y, this.roads, bridged(this), fields(this)); if (p) countTrip(this, v.x, v.y, x, y, p.length); if (p?.length) v.steps.push({ do: 'walk', path: p }); return !!p;
  }
  walkable(x, y) { return x >= 0 && y >= 0 && x < W && this.world.tiles[idx(x, y)] > T.DEEP; }
  dryNear(x, y) {
    for (let d = 1; d < 40; d++) for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) if (Math.max(Math.abs(a), Math.abs(b)) === d && x + a >= 0 && x + a < W && this.dry(x + a, y + b)) return { x: x + a, y: y + b };
    return { ...this.home };
  }
  spot(v) { return { x: this.home.x + ((v.id * 3) % 7) - 3, y: this.home.y + ((v.id * 2) % 5) - 2 }; }
  // A free place to stand next to somebody, on dry land where possible.
  beside(v, o) {
    if (Math.hypot(v.x - o.x, v.y - o.y) < 2.5 && this.dry(v.x, v.y)) return { x: v.x, y: v.y };
    const ring = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].map(([a, b]) => ({ x: o.x + a, y: o.y + b })).filter(p => this.dry(p.x, p.y));
    return ring.find(p => !this.villagers.some(q => q !== v && q.x === p.x && q.y === p.y)) || ring[0] || { x: o.x, y: o.y };
  }
  dry(x, y) { return ![undefined, T.DEEP, T.SHALLOW, T.RIVER].includes(this.world.tiles[idx(x, y)]); }
  bed(v) {
    return homeOf(this, v) || this.byFire(v) || this.spot(v);
  }
  turnIn(v) {
    const b = this.bed(v); this.start(v, 'Sleeping'); this.goTo(v, b.x, b.y);
    v.steps.push({ do: 'sleep', t: 80, ...(b.id == null ? { at: { x: b.x, y: b.y } } : {}) });
  }
  // With no home to go to, people lie down round the nearest burning campfire, each on their own patch within its warmth.
  byFire(v) {
    const f = this.structures.filter(s => s.type === 'campfire' && lit(this, s)).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0]; if (!f) return null;
    const taken = this.villagers.filter(o => o !== v && !o.away).map(o => o.steps.find(s => s.do === 'sleep')?.at).filter(Boolean), full = new Set([...this.structures, ...this.world.nodes.filter(n => n.amount >= 1)].map(o => `${o.x},${o.y}`)), free = [], R = reach(f) - 1;
    for (let y = f.y - R; y <= f.y + R; y++) for (let x = f.x - R; x <= f.x + R; x++) {
      const d = Math.hypot(x - f.x, y - f.y); if (d < 1.9 || d > R || !this.walkable(x, y) || !this.dry(x, y) || full.has(`${x},${y}`)) continue;
      if (!taken.some(o => o.y === y && Math.abs(o.x - x) < 2)) free.push({ x, y, d });   // lying down takes up two places side by side
    }
    free.sort((a, b) => a.d - b.d || Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y));
    return free[0] ? { x: free[0].x, y: free[0].y } : null;
  }
  nearestNode(v, types) {
    // Nearest by the way they'd have to walk, so what lies over the river counts as further off.
    const all = this.world.nodes.filter(n => types.includes(n.type) && n.amount >= 1); if (all.length < 2) return all[0];
    const d = costs(this.world.tiles, v.x, v.y, bridged(this), this.roads, fields(this)), far = n => d[idx(n.x, n.y)] < 0 ? 1e6 : d[idx(n.x, n.y)] + Math.hypot(n.x - v.x, n.y - v.y) * 0.01;
    return all.sort((a, b) => far(a) - far(b))[0];
  }
  start(v, doing, job = null, incoming = null) {
    v.doing = doing; v.job = job; v.incoming = incoming; v.steps = []; v.load = null;
    if (v.errand) { const p = v.errand; v.errand = null; if (Math.hypot(p.x - v.x, p.y - v.y) > 2) this.goTo(v, p.x, p.y); }   // collect the tool first
  }
  close(v, p, d = 2) { return Math.hypot(p.x - v.x, p.y - v.y) <= d; }
  // Take what a job needs from wherever it is kept, and carry it to where the work is, in as many trips as that takes.
  collect(v, hold, site) {
    const piles = {};
    for (const [i, n] of Object.entries(hold)) for (const [id, k] of this.add(i, -n, null, v)) (piles[id] ||= {})[i] = k;
    return () => {
      for (const [id, goods] of Object.entries(piles)) {
        const p = spotOf(this, id); if (Math.hypot(p.x - site.x, p.y - site.y) <= 2) continue;   // already where it's needed
        for (const load of loads(goods, this.canCarry(v))) { this.goTo(v, p.x, p.y); v.steps.push({ do: 'lift', load, t: 1 }); this.goTo(v, site.x, site.y); v.steps.push({ do: 'drop' }); }
      }
      if (!v.steps.length || v.steps.at(-1).do !== 'drop') this.goTo(v, site.x, site.y);
    };
  }
  // Before cooking or firing anything: put some wood on, and get the fire going if it's out.
  light(v, place) {
    const full = place.type === 'campfire' && (place.fuel ?? 48) > LOW, hold = full ? {} : fuel(this, 18, 1);
    for (const [i, n] of Object.entries(hold)) this.add(i, -n, null, v);
    if (Object.keys(hold).length) v.steps.push({ do: 'light', place: place.id, hold, t: 1 + lighting(this, place) });
  }
  // Carry goods from here to wherever each belongs. What won't fit in one load waits for another trip.
  deliver(v, goods, max = 9) {
    const from = { x: v.x, y: v.y }, by = {};
    for (const [i, n] of Object.entries(goods)) if (n > 0) (by[dropOff(this, v, i)] ||= {})[i] = n;
    v.bag = {}; let trip = 0;
    for (const [id, g] of Object.entries(by)) for (const load of loads(g, this.canCarry(v))) {
      if (trip++ >= max) return;
      if (trip > 1) this.goTo(v, from.x, from.y);
      v.steps.push({ do: 'load', hold: load });
      const p = spotOf(this, id); this.goTo(v, p.x, p.y); v.steps.push({ do: 'store', at: id });
    }
  }
  finish(v) { v.hand = null; v.job = null; v.incoming = null; v.steps = []; v.load = null; }
  cancel(v) {
    v.away = false;
    for (const s of v.steps) if (s.hold) for (const [i, n] of Object.entries(s.hold)) this.add(i, n);
    for (const [i, n] of Object.entries(v.bag || {})) this.add(i, n);
    v.bag = {};
    const e = this.pending.find(e => e.busy === v.id); if (e) e.busy = 0;
    this.finish(v);
  }
  takeTool(v, cap, lvl = 1) {
    const mine = this.holdsCap(v, cap), best = this.stockCap(cap, lvl), better = best && best.caps[cap] > (mine?.lvl || 0) ? best : null;
    if (better) {
      const [[from] = []] = this.add(better.id, -1, null, v); if (from) v.errand = spotOf(this, from); v.inv[better.id] = 1; v.wear[better.id] = 0; v.hand = better.id;
      if (mine && !mine.worn) { delete v.inv[mine.item]; delete v.wear[mine.item]; this.add(mine.item, 1); }
      return true;
    }
    if (mine?.lvl >= lvl) v.hand = mine.item;
    return !!mine && mine.lvl >= lvl;
  }
  useTool(v, cap, amount = 1) {
    const t = this.holdsCap(v, cap);
    if (!t) return;
    v.hand = t.item; v.wear[t.item] = (v.wear[t.item] || 0) + amount;
    if (v.wear[t.item] > 26 * (1 + t.lvl)) { if (t.worn) delete v.gear.weapon; else delete v.inv[t.item]; delete v.wear[t.item]; this.remember(v, `My ${t.item} broke`); }
  }
  speed(v, trade) {
    const machines = this.structures.reduce((s, x) => s + (sound(x) && this.recipe(x.type).work || 0), 1);
    return (0.8 + (v.skills[trade] + (trade === 'thinker' ? spark(v) : 0)) / 60) * machines * (v.age < 14 ? 0.5 : v.age > 60 ? 0.7 : 1) * (v.sick ? 0.6 : 1) * (v.needs.comfort < SORE ? 0.85 : 1);
  }
  practise(v, trade, n = 0.6) { v.skills[trade] = clamp(v.skills[trade] + n * (1 - v.skills[trade] / 110) * (mine(v, trade) ? 1.3 : 0.7)); }

  startJob(v, job) {
    v.errand = null;
    if (job.kind === 'gather') {
      const raw = RAW[job.item];
      if (raw.cap && !this.takeTool(v, raw.cap, raw.lvl)) return false;
      const prey = raw.node === 'game' ? nearest(v, wild(this, s => s.hunt)) : null;
      const node = raw.node === 'game' ? prey : this.nearestNode(v, [raw.node]);
      if (!node) return false;
      const lvl = raw.cap ? this.holdsCap(v, raw.cap).lvl : 1, crude = lvl < 1;   // a flake will do for hunting, but slowly and for less
      const bonus = this.structures.some(s => this.recipe(s.type).bonus === raw.trade) ? 1.5 : 1;
      const carry = Math.max(1, Math.floor(this.canCarry(v) / heft({ [job.item]: 1 })));
      let n = Math.max(1, Math.round(Math.min(carry, 3 + lvl + v.skills[raw.trade] / 18) * bonus * (prey ? SPECIES[prey.kind].size : 1) * (crude ? 0.6 : 1)));
      if (prey) prey.held = this.tickNo + 60;
      // Good arrows bring down more game.
      if (raw.cap === 'hunt' && this.recipe(this.holdsCap(v, 'hunt').item)?.ammo === 'arrows' && this.stock.arrows > 0) { this.add('arrows', -1); n += Math.max(1, Math.round(n * 0.2)); }
      if (raw.cap === 'hunt' && petOf(this, v, 'dog')) n += Math.max(1, Math.round(n * NOSE));   // a dog finds more and lets less get away
      // Rotten food draws fish and animals in, so baited trips bring home more.
      const [bait] = (raw.cap === 'fish' || raw.cap === 'hunt') && rottenGoods(this)[0] || [];
      if (bait) { const [[from] = []] = this.add(bait, -1, null, v); if (from) v.errand ||= spotOf(this, from); n += Math.max(1, Math.round(n * 0.3)); this.stats.bait++; }
      this.start(v, bait ? `${raw.cap === 'fish' ? 'Fishing' : 'Hunting'} with ${variant(bait).base} as bait` : `Gathering ${job.item}`, job.key, { [job.item]: n });
      this.goTo(v, node.x, node.y);
      v.steps.push({ do: 'gather', node: prey ? null : node.id, animal: prey?.id, item: job.item, n, crude, t: 2 + n * (crude ? 3 : 1.6) / this.speed(v, raw.trade) });
      return true;
    }
    if (job.kind === 'craft' || job.kind === 'upgrade') {
      const r = this.recipe(job.recipe), old = job.kind === 'upgrade' && this.structures.find(s => s.id === job.place);
      if (job.kind === 'upgrade' && (!old || v.house !== old.id || room(this, old) >= r.home || ![undefined, v].includes(upgrader(this, old.id)))) return false;
      if (r.cap && !this.takeTool(v, r.cap)) return false;
      const hold = {};
      for (const n of r.needs) {
        const a = choices(r, n).filter(a => (this.stock[a] || 0) - (hold[a] || 0) - this.saved(r, a, v) >= n.qty).sort((a, b) => (r.makes && RAW[a].food && RAW[b].food ? worthDoing(this, r, b) - worthDoing(this, r, a) : 0) || this.stock[b] - this.stock[a])[0];
        if (!a) return false;
        hold[a] = (hold[a] || 0) + n.qty;
      }
      const span = r.kind === 'bridge', site = old ? this.beside(v, old) : span ? bank(this, v) : r.kind === 'structure' ? this.site(r.id) : this.workplace(r, v); if (!site) return false;
      if (r.heat && !span && r.kind !== 'structure' && !canHeat(this, site)) return false;
      const bring = this.collect(v, hold, site);
      this.start(v, r.makes ? `${r.makes === 'cooked' ? 'Cooking' : 'Preserving'} ${Object.keys(hold).find(i => RAW[i]?.food)}` : job.text.replace(/^Make/, 'Making').replace(/^Build/, 'Building').replace(/^Upgrade/, 'Upgrading'), job.key, span || r.kind === 'structure' ? null : { [r.id]: r.qty });
      bring(); if (r.heat && site.id) this.light(v, site);
      v.steps.push({ do: 'craft', recipe: r.id, hold, site, ...(old ? { place: old.id } : {}), t: (span ? 20 : r.kind === 'structure' ? 14 : 6) / this.speed(v, r.trade) * (this.recipe(site.type)?.works?.includes(r.trade) ? 0.8 : 1) + 1 });
      return true;
    }
    if (job.kind === 'test') {
      const e = this.pending.find(e => e.id === job.exp);
      if (!e || e.busy || Object.entries(e.idea.ingredients).some(([i, n]) => (this.stock[i] || 0) - claimed(this, i, v) < n)) return false;
      e.busy = v.id;
      const s = workplaceOf(this, 'thinker') || this.spot(v), bring = this.collect(v, e.idea.ingredients, s);
      this.start(v, `Experimenting: ${e.idea.name}`, job.key);
      bring();
      v.steps.push({ do: 'test', exp: e.id, hold: { ...e.idea.ingredients }, t: (9 + this.era * 5) / this.speed(v, 'thinker') + 2 });
      return true;
    }
    if (job.kind === 'invent') {
      const puzzle = this.choosePuzzle(v);
      if (!puzzle) return false;
      this.start(v, puzzle.lead ? 'Following up a hint' : 'Pondering a problem', job.key);
      v.thought = puzzle.lead ? `${puzzle.lead.hint[0].toUpperCase()}${puzzle.lead.hint.slice(1)}. I'll act on that next.` : puzzle.text;
      const s = this.spot(v); this.goTo(v, s.x, s.y);
      v.puzzle = puzzle; v.idea = null;
      if (this.aiOn) this.asks.push({ type: 'invent', vid: v.id, puzzle, tick: this.tickNo });
      v.steps.push({ do: 'ponder', t: this.aiOn ? 1e6 : 24 / this.speed(v, 'thinker') + 6, min: 6 });
      return true;
    }
    if (job.kind === 'heal') {
      const { p, m } = treat(this) || {}; if (!p) return false;
      const [[from] = []] = this.add(m.id, -1, null, v); if (from) v.errand = spotOf(this, from);
      this.start(v, m.kind === 'bandage' ? `Bandaging ${p.id === v.id ? 'own wounds' : p.name}` : `Tending ${p.id === v.id ? 'own wounds' : p.name}`, job.key);
      this.goTo(v, p.x, p.y);
      v.steps.push({ do: 'heal', who: p.id, hold: { [m.id]: 1 }, med: m.id, t: 4 });
      return true;
    }
    if (job.kind === 'befriend') return approach(this, v, job);
    if (job.kind === 'tame') {
      if (!this.takeTool(v, 'tame') || (job.species === 'horse' && !this.takeTool(v, 'ride'))) return false;
      const a = nearest(v, wild(this, (_, a) => a.kind === job.species));
      if (!a) return false;
      a.held = this.tickNo + 70;
      this.start(v, `Taming a ${job.species}`, job.key);
      this.goTo(v, a.x, a.y);
      const pen = pens(this)[0];
      v.steps.push({ do: 'tame', animal: a.id, t: 9 }, { do: 'home', x: pen.x, y: pen.y }, { do: 'penUp', animal: a.id, t: 1 });
      return true;
    }
    if (job.kind === 'voyage') {
      // A plan made last night may no longer hold, so they go wherever is best now if their first choice won't do.
      const boat = freeBoat(this), port = this.port(), trip = nextVoyage(this), to = trip && (trip.explore ? landfall(this) : islandOf(this, trip.to));
      if (!boat || !port || !to || v.age < 18 || v.pregnant || v.sick || v.needs.energy < 45) return false;
      const hold = trip.explore ? {} : facing(this, to, () => chooseCargo(this, to, boat.cargo)), aim = { boat: boat.type, to: to.name, ...(trip.explore ? { explore: true } : {}) };
      for (const [i, n] of Object.entries(hold)) this.add(i, -n);
      this.lastVoyage = this.tickNo; (this.sailed ||= {})[to.name] = this.tickNo; if (trip.explore) this.sailed['new shores'] = this.tickNo;
      this.start(v, !trip.explore ? `Sailing to ${to.name}` : 'Exploring the open sea', job.key);
      this.goTo(v, port.x, port.y);
      const t = boat.time / (0.9 + v.skills.trader / 150);
      setOff(this, boat);
      v.steps.push({ do: 'sail', out: true, t, total: t, hold, ...aim }, { do: 'barter', t: 8, ...aim }, { do: 'sail', t, total: t, ...aim }, { do: 'unload' });
      return true;
    }
    if (job.kind === 'road') {
      const todo = nextStretch(this, v); if (!todo.length || this.villagers.some(o => o !== v && o.job === job.key)) return false;
      this.start(v, 'Laying a road', job.key);
      for (const [x, y] of todo) { this.goTo(v, x, y); v.steps.push({ do: 'road', tile: [x, y], t: 1.5 / this.speed(v, 'builder') }); }
      return true;
    }
    if (job.kind === 'feed') {
      const fire = hungry(this)?.place, hold = fire ? fuel(this, FULL - (fire.fuel || 0), this.canCarry(v)) : {};
      if (!Object.keys(hold).length || this.villagers.some(o => o !== v && o.job === job.key)) return false;
      const bring = this.collect(v, hold, this.beside(v, fire)), t = 1 + lighting(this, fire);
      this.start(v, lit(this, fire) ? 'Bringing wood to the fire' : 'Lighting the fire', job.key); bring();
      v.steps.push({ do: 'light', place: fire.id, hold, t }); return true;
    }
    if (job.kind === 'fodder') {
      const pen = unfed(this), hold = pen ? ration(this, pen, this.canCarry(v)) : {};
      if (!pen || this.villagers.some(o => o !== v && o.job === job.key)) return false;
      if (!Object.keys(hold).length) {   // nothing to spare in store, so they cut reeds and take them straight there
        const node = this.nearestNode(v, ['reeds']); if (!node) return false;
        const blade = this.takeTool(v, 'cut'), n = Math.min(Math.ceil(this.canCarry(v) / (blade ? 1 : 2)), Math.ceil(FEED_FULL - feedLeft(pen)));   // without one they pull up what they can by hand
        this.start(v, 'Gathering plant fibre for the animals', job.key); this.goTo(v, node.x, node.y);
        v.steps.push({ do: 'gather', node: node.id, item: 'plant fibre', n, pen: pen.id, t: 2 + n / this.speed(v, 'herder') }); this.goTo(v, pen.x, pen.y); v.steps.push({ do: 'fodder', place: pen.id, hold: {}, t: 1 }); return true;
      }
      const bring = this.collect(v, hold, pen); this.start(v, 'Feeding the animals', job.key); bring();
      v.steps.push({ do: 'fodder', place: pen.id, hold, t: 1 }); return true;
    }
    if (job.kind === 'burn') {
      const fire = fires(this).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0], hold = fire ? burnLoad(this, this.canCarry(v)) : {};
      if (!Object.keys(hold).length) return false;
      const bring = this.collect(v, hold, fire);
      this.start(v, 'Burning rotten food', job.key); bring();
      v.steps.push({ do: 'burn', hold, t: 2 }); return true;
    }
    if (job.kind === 'repair' || job.kind === 'mend') return startUpkeep(this, v, job, workplaceOf(this, 'toolmaker') || this.spot(v));
    if (job.kind === 'dismantle') {
      const s = this.structures.find(s => s.id === job.place);
      if (!s || !unneeded(this).includes(s) || this.villagers.some(o => o !== v && o.job === job.key)) return false;
      this.start(v, `Taking down a ${s.type}`, job.key);
      this.goTo(v, s.x, s.y); v.steps.push({ do: 'dismantle', place: s.id, t: 7 / this.speed(v, 'builder') + 1 });
      return true;
    }
    if (job.kind === 'swap') {
      const c = swapChoice(this, v), h = homeOf(this, v); if (!c) return false;
      c.n = Math.max(1, Math.min(c.n, Math.floor(this.canCarry(v) / heft({ [c.give]: 1 }))));
      this.add(c.give, -c.n, v.house, v);
      this.start(v, 'Swapping food at the market', job.key);
      this.goTo(v, h.x, h.y); v.steps.push({ do: 'load', hold: { [c.give]: c.n } });
      this.goTo(v, c.market.x, c.market.y); v.steps.push({ do: 'swap', give: c.give, get: c.get, n: c.n, at: c.market.id, home: v.house, t: 3 });
      return true;
    }
    if (job.kind === 'lead') {
      const all = v.trade === 'leader' ? rounds(this, v) : []; if (!all.length) return false;
      this.led.round = this.tickNo; this.start(v, 'Going round the village', job.key);
      for (const o of all) { const p = this.beside(v, o); this.goTo(v, p.x, p.y); v.steps.push({ do: 'hearten', who: o.id, t: 1 }); }
      return true;
    }
    if (job.kind === 'guard' || job.kind === 'drill') return startArms(this, v, job);
    if (job.kind === 'perform') {
      this.start(v, 'Entertaining the village', job.key);
      this.goTo(v, this.home.x, this.home.y);
      v.steps.push({ do: 'perform', t: 9 });
      return true;
    }
    return false;
  }
  workplace(r, v) {
    const hot = s => (this.recipe(s.type).heat_out || 0) >= r.heat, own = workplaceOf(this, r.trade);
    if (!r.station && own && (!r.heat || hot(own))) return own;
    return this.structures.find(s => r.station ? s.type === r.station : r.heat && hot(s)) || homeOf(this, v) || this.spot(v);
  }
  site(type) {
    // A dock goes where boats land, and boats are kept at it.
    const by = type === 'dock' ? this.port() : BOATS[type] && dockOf(this); if (by) return { x: by.x, y: by.y };
    const pen = type === 'animal pen', open = [T.GRASS, T.FOREST, T.HILL, T.SAND];
    // A field needs three clear tiles each way, off the roads and away from the village centre.
    const clear = (x, y) => [-1, 0, 1].every(a => [-1, 0, 1].every(b => open.includes(this.world.tiles[idx(x + a, y + b)]) && !isRoad(this, x + a, y + b) && !this.world.nodes.some(n => !n.gone && n.type !== 'game' && n.x === x + a && n.y === y + b)))
      && !(Math.abs(x - this.home.x) < 5 && Math.abs(y - this.home.y) < 4) && !this.structures.some(s => Math.abs(s.x - x) < 3 && Math.abs(s.y - y) < 3);
    // Spiral outward from the village centre to the first free plot.
    for (let d = 0; d < 400; d++) {
      const a = d * 2.4, q = 2 + Math.sqrt(d) * 0.95, x = Math.round(this.home.x + Math.cos(a) * q * 1.3), y = Math.round(this.home.y + Math.sin(a) * q);
      const t = this.world.tiles[idx(x, y)];
      if (!open.includes(t) || pen && !clear(x, y)) continue;
      if (this.structures.some(s => Math.abs(s.x - x) < 2 && Math.abs(s.y - y) < 2) || isRoad(this, x, y) || this.world.nodes.some(n => !n.gone && n.x === x && n.y === y)) continue;
      if (this.villagers.some(v => v.steps.some(s => s.site && s.site.x === x && s.site.y === y))) continue;
      return { x, y };
    }
    return pen ? this.site() : { ...this.home };
  }
  // What a building gives back when it's taken down: whatever went into it, or for older ones, its usual materials.
  salvage(s) { return s.made || Object.fromEntries(this.recipe(s.type).needs.map(n => [n.any.find(a => RAW[a] && this.local(a)) || n.any[0], n.qty])); }
  dismantle(v, s) {
    if (!unneeded(this).some(x => x.id === s.id)) { v.thought = `Someone needs that ${s.type} after all.`; return; }
    const goods = { ...this.salvage(s) }; for (const i of [s.vent, s.bed]) if (i) goods[i] = (goods[i] || 0) + 1;
    this.clear(s, goods, v);
    this.note('build', `${v.name} takes down ${/^[aeiou]/.test(s.type) ? 'an' : 'a'} ${s.type} nobody needed and saves the materials.`, [v.id]);
    v.doing = 'Carrying materials back'; this.deliver(v, goods, Infinity);
  }
  // Takes a building off the map. Anything left inside is added to `goods`.
  clear(s, goods, v) {
    for (const [i, n] of Object.entries({ ...goodsAt(this, s.id) })) { this.add(i, -n, s.id, v); goods[i] = (goods[i] || 0) + n; }
    this.structures = this.structures.filter(x => x !== s);
    // The plot goes back to grass. Its deposit stays listed, because deposits are looked up by number.
    const r = this.recipe(s.type), n = (r.farm || r.well) && this.world.nodes.find(n => (r.farm ? n.farm : n.type === 'spring') && n.x === s.x && n.y === s.y);
    if (n) { Object.assign(n, { amount: 0, max: 0, regrow: 0, farm: false, gone: true }); this._local = null; }
  }
  // It fell down by itself, so what's left goes on the village pile.
  raze(s, goods) {
    for (const i of [s.vent, s.bed]) if (i) goods[i] = (goods[i] || 0) + 1;
    this.clear(s, goods); for (const [i, n] of Object.entries(goods)) this.add(i, n);
    if (this.recipe(s.type).home) settle(this); if (s.type === 'animal pen') { for (const a of this.animals) if (a.pen === s.id) { a.pen = pens(this)[0]?.id ?? null; if (!a.pen && a.kind !== 'horse') a.tame = false; } refreshPens(this); }
  }
  place(type, at = this.site(type), made) {
    const r = this.recipe(type);
    this.structures.push({ id: this.nextId++, type, x: at.x, y: at.y, ...(made ? { made } : {}) });
    const dock = (r.dock || BOATS[type]) && dockOf(this); if (dock) for (const s of this.structures) if (BOATS[s.type]) { s.x = dock.x; s.y = dock.y; }
    if (r.home) settle(this);
    if (r.works) tidy(this);
    if (type === 'animal pen') clearFields(this);
    if (r.farm) this.world.nodes.push({ id: this.world.nodes.length, type: 'grain', x: at.x, y: at.y, amount: 10, max: 20, regrow: FARM_REGROW, farm: true });
    if (r.well) this.world.nodes.push({ id: this.world.nodes.length, type: 'spring', x: at.x, y: at.y, amount: 999, max: 999, regrow: 999 });
  }

  // ── invention
  choosePuzzle(v) {
    const taken = new Set([...this.pending.map(e => e.puzzle), ...this.villagers.filter(x => x !== v && x.job === 'invent').map(x => x.puzzle?.id)]);
    const open = this.frontier().filter(r => !taken.has(r.id));
    // A hint is followed up before anything new is thought about. Only having no fire comes first.
    const lead = this.aiOn && leadFor(this, v), dark = !this.knows('campfire') && open.some(r => r.id === 'campfire');
    if (lead && (!dark || lead.target === 'campfire')) return { id: lead.target, text: RECIPES[lead.target].why, lead };
    // A pile of something useless begs for a use.
    const spare = idle(this), uses = r => r.needs.some(n => n.any.some(i => spare.includes(i)));
    const odd = spare.length && { id: 'free', text: `We have ${this.stock[spare[0]]} ${spare[0]} and nobody knows what it is good for. What could we make with it?` };
    if (!open.length) return this.aiOn ? odd || { id: 'free', text: 'What new thing could make our lives better?' } : null;
    if (this.aiOn && odd && !open.some(uses) && this.r() < 0.25) return odd;
    const lowEra = Math.min(...open.map(r => r.era));
    // What leads on to other things is worth more, such as cord for tools and flour for bread.
    const leadsTo = r => Object.values(RECIPES).filter(x => x.era <= this.era + 1 && !this.knows(x.id) && x.needs.some(n => n.any.includes(r.id) && !n.any.some(a => a !== r.id && this.accessible(a)))).length;
    const unlocks = r => (r.caps || r.heat_out || r.home ? 2 : 1) + Math.min(2, leadsTo(r) * 0.4);
    // Bread feeds people far better than whole grain, which matters most when stores are low.
    const hungry = (this.foodDays ?? 9) < 3, bread = r => (r.id === 'flour' || r.id === 'bread') && !this.knows('bread');
    // After an idea has been tried, other troubles get a turn.
    const rested = r => r.id === 'campfire' ? 1 : this.tickNo - (this.tried?.[r.id] ?? -9999) < DAY * 3 ? 0.3 : 1;
    // Raw flesh piling up uneaten, or having made someone ill, makes safe food a pressing problem.
    const rawStock = Object.keys(RAW_RISK).reduce((n, i) => n + (this.stock[i] || 0), 0), cooks = r => r.food && r.needs.some(n => n.any.some(i => RAW_RISK[i] && this.stock[i] > 0));
    const fever = this.log.some(l => l.type === 'sick' && l.text.includes('water fever'));
    // Nobody should sleep outside for long, and nearly everything starts with something that cuts.
    const roofless = !this.knownRecipes().some(r => r.home), blunt = !this.capAround('cut');
    const pressing = r => r.id === 'campfire' ? 20 : r.home && roofless ? (mood(this) < 45 ? 9 : 6) : r.caps?.cut && blunt ? 6 : r.id === 'bridge' && this.bridgePlan ? 6 : cooks(r) && !this.knownRecipes().some(k => !k.custom && cooks(k)) ? (this.rawLesson ? 5 : rawStock > 20 ? 2.5 : 1) : r.id === 'boiled water' && fever ? 5 : r.makes === 'preserved' && this.spoilt > 12 ? 3 : bread(r) ? (hungry ? 4 : 2) : 1;
    const scored = open.map(r => ({ r, s: rested(r) * unlocks(r) * wanted(this, r, pressing(r)) * (uses(r) ? 1.8 : 1) * (r.era === lowEra ? 2 : 1) * (mine(v, r.trade) ? 1.5 : 1) * this.rand(0.4, 1.6) / (1 + (this.fails[r.id] || 0) * 0.15) })).sort((a, b) => b.s - a.s);
    const pile = spare.find(i => scored[0].r.needs.some(n => n.any.includes(i)));
    const top = scored[0].r, raw = cooks(top) && Object.keys(RAW_RISK).filter(i => top.needs.some(n => n.any.includes(i))).sort((a, b) => (this.stock[b] || 0) - (this.stock[a] || 0))[0];
    const worry = !raw ? '' : this.rawLesson ? ` ${this.rawLesson.name} fell ill from eating raw ${this.rawLesson.item}. We need a way to make ${raw} safe to eat.` : this.stock[raw] > 20 ? ` We have ${this.stock[raw]} raw ${raw} that nobody wants to eat as it is.` : '';
    return { id: top.id, text: top.why + (BOATS[top.id] && beckons(this) ? ` ${seen(this)}` : '') + worry + (top.id === 'boiled water' && fever ? ' Several of us have caught water fever. We have clay pots and a fire: how do we make water safe?' : '') + (top.id === 'boiled water' && (this.fails[top.id] || 0) >= 2 ? ` Nothing we add to the water, and nothing we strain it through, has made it safe.${this.knownRecipes().some(k => k.makes === 'cooked') ? ' Raw meat was not safe either, until we cooked it.' : ''}` : '') + (top.makes === 'preserved' && this.spoilt > 12 ? ` ${this.spoilt} portions went rotten last night.` : '') + (pile ? ` We also have ${this.stock[pile]} ${pile} that nobody has found a use for. Could it help?` : '') + affects(this, top) };
  }
  // Without an AI, people tinker at random and sometimes strike lucky.
  instinctIdea(v, puzzle) {
    const r = RECIPES[puzzle.id];
    if (!r) return null;
    if (this.r() < (this.known.length < 6 ? 0.4 : 0.12) + (v.skills.thinker + spark(v)) / 400 + this.lore() * 0.012) {
      const ingredients = {};
      for (const n of r.needs) { const a = n.any.filter(a => this.accessible(a)).sort((a, b) => (this.stock[b] || 0) - (this.stock[a] || 0))[0]; ingredients[a] = Math.max(ingredients[a] || 0, n.qty); }
      return { name: r.id, purpose: r.desc, process: r.process, ingredients };
    }
    const mats = this.materials().filter(m => !this.recipe(m)?.caps), ingredients = {};
    for (let k = 0; k < 2; k++) ingredients[this.pick(mats)] = 1;
    const process = this.pick(Object.keys(PROCESSES)), names = Object.keys(ingredients);
    return { name: `${process} ${names.join(' with ')}`, purpose: puzzle.text, process, ingredients, blind: true };
  }
  lore() {
    return this.knownRecipes().reduce((s, r) => s + (r.kind === 'lore' && this.stock[r.id] ? r.value : 0), 0) + this.structures.reduce((s, x) => s + (this.recipe(x.type).lore || 0), 0);
  }
  propose(v, idea, puzzle) {
    const e = { id: this.nextId++, by: v.id, byName: v.name, idea, puzzle: puzzle.id, problem: puzzle.text, ...(puzzle.lead ? { lead: puzzle.lead } : {}), busy: 0, tick: this.tickNo };
    this.pending.push(e); this.lastIdea = this.tickNo; (this.tried ||= {})[puzzle.id] = this.tickNo;
    this.practise(v, 'thinker', 0.8);
    this.note('idea', `${v.name} has an idea: ${idea.name} (${idea.process} ${Object.entries(idea.ingredients).map(([i, n]) => `${n} ${i}`).join(' + ')}).`, [v.id]);
    this.remember(v, `I had an idea for ${idea.name}`);
  }
  // Compares an idea with how the world really works.
  judge(idea, puzzleId) {
    const have = Object.keys(idea.ingredients), words = `${idea.name} ${idea.purpose}`.toLowerCase(), name = idea.name.toLowerCase();
    const isExtra = i => !!this.recipe(i)?.caps || i === 'water' || i === 'stick' || i === 'cordage';
    const affinity = r => (name === r.id ? 12 : name.includes(r.id) ? 9 : 0) + (r.id === puzzleId ? 3 : 0) +
      r.words.split(' ').filter(w => w && new RegExp(`\\b${w}`).test(name)).length * 3 + r.words.split(' ').filter(w => w && new RegExp(`\\b${w}`).test(words)).length;
    let hit = null, near = null;
    for (const r of Object.values(RECIPES)) {
      const missing = r.needs.filter(n => !n.any.some(a => have.includes(a)));
      const extras = have.filter(h => !r.needs.some(n => n.any.includes(h)) && !isExtra(h)).length;
      const same = sameWork(r.process, idea.process), a = affinity(r);
      if (!missing.length && extras <= 1 && same) { if (a > 0 && (!hit || a - extras > hit.a)) hit = { r, a: a - extras }; }
      else if (a > 0 && !this.knows(r.id)) {
        // Sharing a word but no ingredient is coincidence, not a near miss.
        if (missing.length === r.needs.length) continue;
        const s = a - missing.length - extras - (same ? 0 : 1), named = name.includes(r.id) || r.words.split(' ').some(w => new RegExp(`\\b${w}`).test(name));
        if (!near || s > near.s) near = { r, s, missing, same, extras, named };
      }
    }
    // What was close, and what the clue about it says to do next.
    const almost = n => ({ near: this.clue(n), original: !n.named, like: n.r.id, meant: n.named || n.r.id === puzzleId, lacks: n.missing.length ? 'ingredient' : !n.same ? 'process' : n.extras > 1 ? 'fewer' : 'close',
      need: n.missing[0]?.any.filter(a => this.accessible(a)), named: !n.missing.length && !n.same && (this.fails[n.r.id] || 0) >= 1 });
    // Whatever else is in the pot, water that has been heated through has boiled.
    if (!this.knows('boiled water') && have.includes('water') && sameWork('heat', idea.process) && (puzzleId === 'boiled water' || cleaner(idea)) && (!hit || this.knows(hit.r.id))) hit = { r: RECIPES['boiled water'], a: 99 };
    // One way to make water safe is enough.
    if (!hit && this.knows('boiled water') && cleaner(idea)) return { known: 'boiled water' };
    // An unknown thing whose clear name was intended beats a known thing made from the same parts.
    if (hit && this.knows(hit.r.id)) return near && near.s > hit.a ? { ...almost(near), original: false } : { known: hit.r.id };
    if (hit) {
      const r = hit.r;
      if (r.heat > this.maxHeat()) return { near: `the materials for ${idea.name} seem right, but ${this.maxHeat() ? 'our fire is nowhere near hot enough' : 'they need far more heat than the sun gives'}`, like: r.id, meant: true, lacks: 'heat' };
      if (r.station && !this.has(r.station)) return { near: `${idea.name} seems possible, but we first need a ${this.knows(r.station) ? r.station : 'better place to make it'}`, like: r.id, meant: true, lacks: 'place' };
      if (r.cap && !this.capAround(r.cap)) return { near: `${idea.name} seems possible, but we lack a tool that can ${r.cap}`, like: r.id, meant: true, lacks: 'tool' };
      return { recipe: r };
    }
    return near && near.s > -1 ? almost(near) : {};
  }
  clue({ r, missing, same, extras }) {
    const tries = this.fails[r.id] || 0;
    if (missing.length) {
      const m = missing[0].any.find(a => this.accessible(a));
      if (!m) return `${r.id} needs something we have not found or made yet`;
      return tries >= 2 ? `it almost worked as a ${r.id}; it was missing ${m}` : `it nearly worked, but it lacked something: ${this.info(m).desc}`;
    }
    if (!same) return tries >= 1 ? `the right materials for a ${r.id}, but we should ${r.process} them instead` : `the right materials, but the wrong way of working them`;
    return extras > 1 ? 'too many things muddled together; something simpler would work' : 'close, but not quite';
  }
  runExperiment(v, e) {
    this.pending = this.pending.filter(x => x !== e);
    this.stats.experiments++;
    const out = this.judge(e.idea, e.puzzle);
    if (out.recipe) return this.discover(v, out.recipe, e);
    e.hint = out;
    if (this.original(out, e.idea)) { e.clue = out.near || ''; if (e.idea.verdict) return this.rule(v, e, e.idea.verdict); this.asks.push({ type: 'judge', exp: e, vid: v.id, tick: this.tickNo }); v.thought = `Something is happening with my ${e.idea.name}…`; return; }
    this.failExperiment(v, e, out.known ? `that only makes ${out.known}, which we already know` : out.near || 'nothing useful happened');
  }
  // Ideas outside the known laws of the island go to the AI judge.
  original(out, idea) { return (!out.near || out.original) && !out.known && !out.recipe && this.aiOn && !idea.blind; }
  rule(v, e, out) {
    if (out.works === true) this.discoverCustom(v, e, out);
    else {
      // It may be no good for what they wanted and still be good for something else.
      const o = out.instead, idea = o && { ...e.idea, name: o.name, purpose: o.description }, other = o && this.appraise({ ...e, idea }, o), a = n => /^(an?|some|the) /i.test(n) || /s$/.test(n) ? n : `${/^[aeiou]/i.test(n) ? 'an' : 'a'} ${n}`;
      const but = other && (other.r ? `it won't do for that, but it works as ${a(o.name)}` : `it could be ${a(o.name)}, but ${other.no.replace(/^it (works|holds together), but/, 'that')}`);
      this.failExperiment(v, e, [out.reason, e.clue, but].filter(Boolean).join('; ') || 'nothing useful happened', 'judge');
      if (other?.r) this.discoverCustom(v, { ...e, idea, problem: `It was meant to be ${a(e.idea.name)}, which failed.`, puzzle: 'free' }, o);
    }
  }
  // Thinking it over, they see it would do nothing new, so they drop it before gathering anything and turn to something else.
  dropIdea(v, idea, puzzle, why) {
    this.onFail?.({ idea, puzzle: puzzle.id, said: why, by: 'worth', dropped: true });
    (this.tried ||= {})[puzzle.id] = this.tickNo; this.lastIdea = this.tickNo;
    jot(this, { day: this.day, puzzle: puzzle.id, by: v.name, problem: RECIPES[puzzle.id]?.why || puzzle.text, dropped: true, text: `${idea.name}, dropped before trying: ${why}` });
    this.remember(v, `I thought of ${idea.name}, but ${why}`); this.practise(v, 'thinker', 0.3);
    if (puzzle.lead) spend(this, puzzle);
    v.idea = null; this.finish(v); v.thought = `${idea.name[0].toUpperCase()}${idea.name.slice(1)}? No, ${why}.`;
  }
  // `by` says who turned it down, when it wasn't the laws of the island: the AI judge, or it being of no worth.
  failExperiment(v, e, lesson, by) {
    this.onFail?.({ idea: e.idea, puzzle: e.puzzle, said: lesson, by, dropped: false });
    this.fails[e.puzzle] = (this.fails[e.puzzle] || 0) + 1;
    if (e.lead) spend(this, e); learn(this, v, e, e.hint);
    jot(this, { day: this.day, puzzle: e.puzzle, by: v?.name || e.byName, problem: RECIPES[e.puzzle]?.why || e.problem, text: `${e.idea.process} ${Object.keys(e.idea.ingredients).join(' + ')} for "${e.idea.name}": ${lesson}` });
    if (v) { this.practise(v, 'thinker', 0.5); this.remember(v, `My ${e.idea.name} failed: ${lesson}`); if (e.hint?.near && e.hint.meant && !e.idea.blind) inspire(v, 1, `coming close with ${e.idea.name}`); }
    this.note('fail', `${v?.name || e.byName}'s ${e.idea.name} fails: ${lesson}.`, v ? [v.id] : []);
  }
  discover(v, r, e) {
    if (this.knows(r.id)) return;
    const before = this.era;
    this.known.push(r.id); this.stats.discoveries++;
    this.discoveries ||= {};
    this.discoveries[r.id] = { by: v?.name || e.byName, day: this.day, tick: this.tickNo, ...(e.idea?.process ? { with: { process: e.idea.process, ingredients: { ...e.idea.ingredients } }, problem: RECIPES[e.puzzle]?.why || e.problem } : {}) };
    if (r.kind === 'structure') this.place(r.id); else if (r.kind === 'bridge') raise(this); else if (r.qty) for (const [i, n] of Object.entries(yields(r, e.idea.ingredients))) this.add(i, n);
    this.pending = this.pending.filter(p => p.puzzle !== r.id);
    if (v) { this.practise(v, 'thinker', 4); this.practise(v, r.trade, 3); v.needs.fun = clamp(v.needs.fun + 30); inspire(v, 2, `discovering ${r.id}`); this.remember(v, `I discovered ${r.id}!`); v.thought = `It works! ${r.id}: ${r.desc}.`; }
    this.note('discovery', `${v?.name || e.byName} discovers ${r.id}: ${r.desc}.`, v ? [v.id] : []);
    if (this.era > before) this.note('era', `${this.name} enters the ${ERAS[this.era]}.`);
    notice(this); this.buildBoard(); this.graspObvious(v);
  }
  // Some things need no separate working out: with a fire and a grill people cook, and whoever boils a pot to clean water has boiled water, whatever they call it.
  graspObvious(by) {
    const hot = this.maxHeat() >= 1, inventions = Object.values(this.custom).filter(r => this.knows(r.id));
    const grill = hot && this.known.find(k => HEARTH.test(k)), still = hot && this.toolsFor('boil').length && inventions.find(r => CLEANS.test(`${r.id} ${r.desc}`))?.id;
    for (const [id, how, trade, tell] of [['grilled food', grill, 'cook', 'starts cooking raw food over the fire'], ['boiled water', still, 'healer', 'shows everyone that boiled water is safe to drink']]) {
      if (!how || this.knows(id)) continue;
      this.grant(by || this.villagers.find(v => v.trade === trade), id, how, tell);
    }
    if (this.knows('boiled water')) this.pending = this.pending.filter(p => !cleaner(p.idea) || this.judge(p.idea, p.puzzle).recipe);
  }
  // Knowing a real thing by way of something they made themselves. They still have to make it.
  grant(by, id, how, tell = `works out ${id}`) {
    const v = by || this.villagers.find(v => v.age >= 18); if (!v || this.knows(id)) return;
    this.known.push(id); this.stats.discoveries++; (this.discoveries ||= {})[id] = { by: v.name, day: this.day, tick: this.tickNo, ...(how ? { with: { via: how } } : {}) };
    this.pending = this.pending.filter(p => p.puzzle !== id);
    this.note('discovery', `With a ${how} to use, ${v.name} ${tell}.`, [v.id]); inspire(v, 2, `working out ${id}`); this.remember(v, `I worked out ${id}!`);
    notice(this); this.buildBoard();
  }
  // Learning from others needs no experiment, but the village must still make the thing itself.
  learn(v, r, from) {
    if (this.knows(r.id)) return;
    if (r.custom) this.custom[r.id] = r;
    if (r.as) this.grant(v, r.as, r.id);
    const before = this.era;
    this.known.push(r.id);
    this.discoveries ||= {};
    this.discoveries[r.id] = { by: `the people of ${from}`, day: this.day, tick: this.tickNo };
    this.pending = this.pending.filter(p => p.puzzle !== r.id);
    this.note('discovery', `${this.name} learns how to make ${r.id} from ${from}.`, v ? [v.id] : []);
    if (this.era > before) this.note('era', `${this.name} enters the ${ERAS[this.era]}.`);
  }
  // Kinds of work a new tool could be for: those already done, the one being puzzled over, and simple ones of this age that nobody has a proper tool for yet.
  // Mining opens the way to metal, so it has to be worked out on purpose.
  toolUses(puzzle) {
    const simple = Object.values(RECIPES).filter(r => r.kind === 'tool' && r.era <= this.era).flatMap(r => Object.keys(r.caps || {}).filter(c => r.caps[c] === 1 && !['hold', 'boil', 'mine'].includes(c)));
    return [...new Set([...[...this.knownRecipes(), this.recipe(puzzle) || {}].flatMap(r => Object.keys(r.caps || {})), ...simple])];
  }
  // An original invention the AI judge ruled plausible. Its power is limited to what the village already has.
  discoverCustom(v, e, verdict) {
    const { r, no } = this.appraise(e, verdict); if (no) return this.failExperiment(v, e, no, 'worth');
    this.custom[r.id] = r; this.discover(v, r, e); if (r.as) this.grant(v, r.as, r.id);
  }
  // What an idea would turn out to be if it works, or why nobody needs it.
  appraise(e, verdict) {
    const id = e.idea.name.toLowerCase().slice(0, 40);
    if (this.recipe(id) || RAW[id]) return { no: 'we already have that' };
    // The same thing by another name is that thing. They learn it if it's new to them, and otherwise it's nothing new.
    const as = amountsTo(this, e.idea, verdict.kind === 'container' ? '' : verdict.same);   // a coconut cup does a waterskin's job, but it is no waterskin
    if (as && this.knows(as)) return { no: `that only does what ${as} does, which we already know` };
    let kind = KINDS.includes(verdict.kind) ? verdict.kind : homely(e.idea.name) ? 'home' : verdict.kind === 'material' ? null : 'fun';
    if (!as && !kind) return { no: 'it holds together, but meets no need of ours' };
    const val = clamp(Number(verdict.value) || 30), best = k => Math.max(0, ...this.knownRecipes().filter(r => r.kind === k).map(r => r.value || 0));
    const r = { id, custom: true, era: this.era, process: e.idea.process, needs: Object.entries(e.idea.ingredients).map(([i, n]) => ({ any: [i], qty: n })), qty: 1, heat: PROCESSES[e.idea.process] === 'heat' ? Math.min(1, this.maxHeat()) : 0, desc: String(verdict.description || e.idea.purpose).slice(0, 140), words: '', why: '' };
    if (as) { Object.assign(r, { as, kind: 'practice', qty: 0, trade: RECIPES[as].trade }); return { r }; }
    if (kind === 'tool' && homely(e.idea.name) && !suits(verdict.cap, `${e.idea.name} ${e.idea.purpose}`)) kind = 'home';
    // Something made for carrying is no tool, whatever the judge called it.
    if (kind === 'tool' && CARRIES.test(`${e.idea.name} ${e.idea.purpose}`) && !this.toolUses(e.puzzle).includes(verdict.cap)) kind = 'carry';
    if (kind === 'tool') {
      // It may match the best tool we have, or be the first real tool for its work, whatever problem they had in mind.
      const can = this.toolUses(e.puzzle), words = e.idea.name.toLowerCase().split(/\s+/);
      const cap = can.includes(verdict.cap) && suits(verdict.cap, `${e.idea.name} ${e.idea.purpose}`) ? verdict.cap : can.find(c => Object.values(RECIPES).some(x => x.caps?.[c] >= 1 && x.words.split(' ').some(w => words.includes(w))));
      if (!cap) return { no: 'it holds together, but is no use for any work we do' };
      r.caps = { [cap]: 1 };
    }
    if (kind === 'food') r.food = Math.round(10 + val * 0.45);
    if (kind === 'fun') r.value = Math.round(8 + val * 0.25);
    if (kind === 'medicine') r.value = Math.round(15 + val * 0.4);
    if (kind === 'bed') r.value = Math.round(10 + val * 0.3);
    if (kind === 'clothing' || kind === 'carry') r.value = Math.max(1, Math.min(4, best(kind) + (val > 70 ? 1 : 0)));
    if (kind === 'lore') r.value = 1;
    if (kind === 'container') Object.assign(r, { value: 1, caps: { hold: 1 } });
    if (kind === 'home') r.value = Math.round(8 + val * 0.2);
    r.kind = kind;
    // Another way to do what they can do already is only worth having if it's a good deal better.
    const rival = outdone(this, r);
    if (rival) return { no: `it works, but is hardly better than ${rival}` };
    r.trade = { tool: 'toolmaker', food: 'cook', fun: 'storyteller', clothing: 'crafter', bed: 'crafter', carry: 'crafter', container: 'crafter', medicine: 'healer', lore: 'thinker', home: 'crafter' }[kind];
    return { r };
  }

  // ── running a step
  runStep(v, s) {
    // Whatever happens at sea or on a far shore is between this island and the one they are bound for.
    if (s.to && this.peer && s.to !== this.peer.name && islandOf(this, s.to).name === s.to) return facing(this, islandOf(this, s.to), () => this.runStep(v, s));
    if (s.do === 'walk') {
      // A road doubles the pace.
      if (s.wade > 0 && wading(this, v, s)) return false;
      let k = pace(v) - (s.owed || 0); s.owed = 0; const drag = drags(this, v);   // time still owed for the last steep tile, and how much a load slows them
      while (k > 0 && s.path.length) {
        const from = [v.x, v.y]; [v.x, v.y] = s.path.shift();
        if (inRiver(this, v.x, v.y) || inSea(this, v.x, v.y)) { enter(this, v, s, from); return false; }
        if (s.ford) leave(this, v, s);
        if (isRoad(this, v.x, v.y)) { wear(this, v.x, v.y); k -= 0.5 * (1 + drag); trudge(v, 0.5, drag); if (drag && k < 0) s.owed = Math.min(0.5 * drag, -k); }
        else { const up = climb(this.world.tiles[idx(v.x, v.y)]), slow = (1 + up) * (1 + drag) - 1; k -= 1 + slow; trudge(v, 1 + up, drag); if (slow && k < 0) s.owed = Math.min(slow, -k); }
      }
      return !s.path.length;
    }
    if (s.do === 'home') { v.steps.shift(); const rest = v.steps; v.steps = []; this.goTo(v, s.x, s.y); v.steps.push(...rest); return false; }
    s.t -= 1;
    if (s.do === 'muster') return ready(this, v, s);
    if (s.do === 'sleep') {
      // Given a new home after going to bed, they get up and walk to it.
      const h = homeOf(this, v);
      if (h && s.bed !== h.id && !this.close(v, h, 1.5)) { v.steps = []; this.goTo(v, h.x, h.y); v.steps.push({ do: 'sleep', t: 80, bed: h.id }); return false; }
      v.needs.energy = clamp(v.needs.energy + 2 + (inside(this, v) === h?.id ? bedOf(this, h) / 40 : 0));
      return v.needs.energy >= 99 && (this.hour > 5.5 && this.hour < 21) || v.needs.water < 6 || v.needs.food < 6;
    }
    if (s.do === 'warm' && v.needs.warmth > 60) s.t = 0;
    if (s.do === 'change') changeAtHome(this, v);
    if (s.do === 'ponder') {
      s.min--; if (v.idea && s.min <= 0) s.t = 0;
      // The answer can be a long time coming. A hungry, thirsty or tired thinker leaves it and sees to themselves.
      else if (!v.idea && (v.needs.water < 35 || v.needs.food < 35 || v.needs.energy < 15)) { this.finish(v); v.thought = 'No answer has come to me. I must look after myself first.'; return true; }
    }
    if (s.do === 'perform') for (const o of this.villagers) if (!o.away && Math.hypot(o.x - v.x, o.y - v.y) < 7) { o.needs.fun = clamp(o.needs.fun + 2.2 + v.skills.storyteller / 40); o.needs.social = clamp(o.needs.social + 0.8); }
    if (s.do === 'play') v.needs.fun = clamp(v.needs.fun + 5 + (v.gear.fun ? this.recipe(v.gear.fun).value / 6 : 0));
    v.away = ['sail', 'barter', 'cross', 'raid'].includes(s.do);
    if (s.t > 0) return false;
    if (s.do === 'sail') {
      this.practise(v, 'trader', 1.2);
      if (s.out) {
        // An unlucky explorer finds only water and turns back.
        const found = this.tie.contact || this.r() < (this.sighted ? 0.9 : 0.45 + v.skills.trader / 200);   // easier with something to steer by
        const next = v.steps[1];
        if (found) { next.hold = s.hold; v.doing = `Visiting ${this.peer.name}`; }
        else { v.steps.splice(1, 1); v.doing = 'Turning back for home'; this.note('sea', `${v.name} heads out past the horizon and finds only water.`, [v.id]); }
        s.hold = null;
      } else v.away = false;
    }
    if (s.do === 'cross') {
      if (!s.settle) { if (!s.out) { v.away = false; homeAgain(this, v); } return true; }
      const head = this.v(s.settle), with_ = this.villagers.filter(o => o.steps[0]?.settle === s.settle);
      if (head && head !== v && head.steps[0]?.settle === s.settle) return false;   // the family lands together
      migrate(this, this.peer, [v, ...with_.filter(o => o !== v)], s.why); return true;
    }
    if (s.do === 'raid') { strike(this, v); return true; }
    if (s.do === 'board') { putToSea(this, v, s.why); return true; }
    if (s.do === 'steal') { steal(this, v, s.loot); return true; }
    if (s.do === 'brawl') { brawl(this, v, this.v(s.who)); return true; }
    // A trader caught out by a war is turned away with everything still aboard.
    if (s.do === 'barter' && this.tie.war) { v.bag = { ...v.bag, ...s.hold }; s.hold = null; v.doing = `Turned away from ${this.peer.name}`; this.note('sea', `${v.name} is turned away from ${this.peer.name} because of the war.`, [v.id]); return true; }
    if (s.do === 'barter') { land(this, this.peer, v, s.hold || {}); s.hold = null; v.doing = `Sailing home from ${this.peer.name}`; }
    if (s.do === 'gather') {
      const node = this.world.nodes[s.node], prey = s.animal && this.animals.find(a => a.id === s.animal), raw = RAW[s.item];
      const n = s.animal ? (prey ? s.n : 0) : Math.floor(Math.min(s.n, node.amount));
      if (prey) this.animals = this.animals.filter(a => a !== prey); else if (node) { node.amount -= n; if (node.amount < 1) this._local = null; } v.bag = { ...(v.bag || {}) };
      if (n) v.bag[s.item] = (v.bag[s.item] || 0) + n;
      if (s.pen) { const next = v.steps.find(x => x.do === 'fodder'); if (next) { next.hold = v.bag; v.bag = {}; } if (this.holdsCap(v, 'cut')) this.useTool(v, 'cut', 2); this.practise(v, 'herder'); return true; }   // straight to the pen, not into store
      // Hunting yields the whole animal.
      if (raw.node === 'game' && n) { for (const i of ['meat', 'hide', 'bone']) if (i !== s.item && (this.stock[i] || 0) < (useful(this, i) ? 30 : 12)) v.bag[i] = (v.bag[i] || 0) + Math.ceil(n / 2); }   // no point hauling home yet more of what they have plenty of
      this.deliver(v, v.bag, 4);
      if (raw.cap) this.useTool(v, raw.cap, 2);
      this.practise(v, raw.trade);
    }
    if (s.do === 'befriend') befriend(this, v, s.animal);
    if (s.do === 'pet') petting(this, v, s);
    if (s.do === 'tame') {
      const a = this.animals.find(a => a.id === s.animal);
      this.practise(v, 'herder', 1.5); this.useTool(v, 'tame', 2);
      if (a && this.r() < 0.45 + v.skills.herder / 130) a.follow = v.id;
      else { if (a) a.held = 0; this.remember(v, `A ${a?.kind || 'beast'} broke free from me`); this.finish(v); return true; }
    }
    if (s.do === 'penUp') {
      const a = this.animals.find(a => a.id === s.animal), pen = pens(this).find(p => this.animals.filter(x => x.pen === p.id).length < 6) || pens(this)[0];
      if (a && a.follow === v.id) {
        const first = !herd(this, a.kind).length;
        Object.assign(a, { follow: 0, held: 0, tame: true, pen: pen.id, x: pen.x, y: pen.y });
        this.note(first ? 'animal' : 'build', first ? `${v.name} tames the island's first ${a.kind}.` : `${v.name} brings a tamed ${a.kind} to the pen.`, [v.id]);
        if (first) this.remember(v, `I tamed our first ${a.kind}`);
        refreshPens(this); assignRides(this);
      }
    }
    if (s.do === 'store') { for (const [i, n] of Object.entries(v.bag || {})) this.add(i, n, s.at); v.bag = {}; }
    if (s.do === 'load') { v.bag = { ...s.hold }; s.hold = null; }
    if (s.do === 'road') { lay(this, v, s.tile); this.practise(v, 'builder', 0.15); }
    if (s.do === 'light') { const p = this.structures.find(b => b.id === s.place), hold = s.hold; s.hold = null; if (p) { if (!lit(this, p)) this.remember(v, `I lit the ${p.type === 'campfire' ? 'campfire' : 'hearth'}`); stoke(this, p, hold); } }
    if (s.do === 'fodder') { const p = this.structures.find(b => b.id === s.place), hold = s.hold; s.hold = null; if (p) { fill(p, hold); this.practise(v, 'herder', 0.3); } }
    if (s.do === 'burn') { const n = Object.values(s.hold).reduce((a, b) => a + b, 0); s.hold = null; this.stats.burned += n; this.remember(v, `I burned ${n} portions of rotten food`); }
    if (s.do === 'dismantle') { const b = this.structures.find(b => b.id === s.place); if (b) { this.dismantle(v, b); this.practise(v, 'builder', 0.6); } }
    if (s.do === 'repair') repaired(this, v, s);
    if (s.do === 'unload') this.deliver(v, v.bag || {});
    if (s.do === 'lift') v.load = s.load;
    if (s.do === 'drop') v.load = null;
    if (s.do === 'meal') { this.eat(v, s.at); this.shop(v, s.at); }
    if (s.do === 'swap') {
      for (const [i, n] of Object.entries(v.bag || {})) this.add(i, n, s.at);
        const n = Math.min(s.n, goodsAt(this, s.at)[s.get] || 0), got = n ? s.get : s.give, k = n || s.n;
      this.add(got, -k, s.at, v); v.bag = { [got]: k };
      if (n) { v.needs.fun = clamp(v.needs.fun + 10); v.needs.social = clamp(v.needs.social + 10); this.practise(v, 'trader', 0.6); this.remember(v, `I swapped ${s.n} ${s.give} for ${n} ${s.get} at the market`); }
      const h = spotOf(this, s.home); this.goTo(v, h.x, h.y); v.steps.push({ do: 'store', at: s.home });
    }
    if (s.do === 'craft') {
      const r = this.recipe(s.recipe), made = s.hold;
      s.hold = null;
      if (s.place != null) {
        const h = this.structures.find(b => b.id === s.place);
        if (h && room(this, h) < r.home) { const old = rebuild(this, v, h, r, made); settle(this); this.deliver(v, old, Infinity); } else this.deliver(v, made, Infinity);
      } else if (r.kind === 'structure') {
        this.place(r.id, s.site, made);
        this.note('build', `${v.name} builds a ${r.id}.`, [v.id]);
      } else if (r.kind === 'bridge') {
        if (raise(this)) { this.note('build', `${v.name} builds a bridge over the river.`, [v.id]); this.remember(v, 'I built a bridge over the river'); } else for (const [i, n] of Object.entries(made)) this.add(i, n);
      } else if (s.at != null) { for (const [i, n] of Object.entries(yields(r, made))) this.add(i, n, s.at); } else this.deliver(v, yields(r, made));
      if (r.cap) this.useTool(v, r.cap);
      this.practise(v, r.trade, 0.9);
    }
    if (s.do === 'test') { s.hold = null; const e = this.pending.find(e => e.id === s.exp); if (e) this.runExperiment(v, e); }
    if (s.do === 'ponder') {
      const idea = v.idea || (this.aiOn ? null : this.instinctIdea(v, v.puzzle));
      if (idea) this.propose(v, idea, v.puzzle);
      v.idea = null;
    }
    if (s.do === 'heal') {
      const p = this.v(s.who), m = this.recipe(s.med); s.hold = null;
      if (p) {
        p.health = clamp(p.health + m.value * (0.7 + v.skills.healer / 100));
        p.hurt = null;
        if (p.sick && (m.kind !== 'bandage' || wounded(p)) && this.r() < 0.45 + m.value / 150 + v.skills.healer / 250) this.recover(p, m.id, v);
        else if (m.kind === 'bandage' && wounded(p)) p.sick.dressed = true;
        if (p !== v) { feel(this, p, v, 9); this.remember(p, m.kind === 'bandage' ? `${v.name} bandaged my wounds` : `${v.name} cared for me`); }
        this.practise(v, 'healer', 1.5);
      }
    }
    if (s.do === 'perform') { this.practise(v, 'storyteller', 1.2); }
    if (s.do === 'watch') this.practise(v, 'guard', 0.5);
    if (s.do === 'drill') this.practise(v, 'soldier', 1.4);
    if (s.do === 'hearten') { hearten(this, v, this.v(s.who)); this.practise(v, 'leader', 1); }
    if (s.do === 'drink') { v.needs.water = 100; if (v.gear.container) v.flask = 2; }
    if (s.do === 'forage') { const n = this.world.nodes[s.node], k = Math.min(3, Math.floor(n.amount)); n.amount -= k; v.needs.food = clamp(v.needs.food + k * RAW[s.item].food); if (s.item === 'coconut') v.needs.water = clamp(v.needs.water + 15); this.practise(v, 'forager', 0.3); }
    if (s.do === 'talk') this.converse(v, this.v(s.who));
    if (s.do === 'learn') { const p = this.v(s.who); if (p?.trade) v.skills[p.trade] = clamp(v.skills[p.trade] + 1.6 * (this.structures.some(x => this.recipe(x.type).school) ? 2 : 1)); v.needs.fun = clamp(v.needs.fun + 12); v.needs.social = clamp(v.needs.social + 15); }
    return true;
  }

  // ── society
  converse(a, b) {
    if (!b) return;
    const x = this.bond(a, b), shared = a.traits.filter(t => b.traits.includes(t)).length;
    for (const v of [a, b]) { v.needs.social = clamp(v.needs.social + 34); v.needs.fun = clamp(v.needs.fun + 8); }
    x.met++;
    const temper = [a, b].some(v => v.traits.includes('hot-headed')) ? 2 : 0;
    this.shift(a, b, x.spark + shared * 1.5 + this.rand(-1 - temper, 8));
    warmTo(this, a, b);
    if (this.aiOn && a.age >= 5 && b.age >= 5) this.asks.push({ type: 'talk', a: a.id, b: b.id, tick: this.tickNo });
  }
  // Romance is only ever possible between unrelated adults.
  couldPair(a, b) {
    return a.age >= 18 && b.age >= 18 && Math.abs(a.age - b.age) < 16 && !this.isKin(a, b) && a.attracted.includes(b.sex) && b.attracted.includes(a.sex);
  }
  shift(a, b, d) {
    const x = this.bond(a, b), was = this.relLabel(a, b, true);
    x.aff = clamp(x.aff + d, -100);
    const could = this.couldPair(a, b);
    const free = (!a.partner && !b.partner) || a.partner === b.id;
    if (could && free && x.aff > 14 && d > 0) { x.rom = clamp(x.rom + d * 1.7 + 2); a.heart = b.heart = this.tickNo + HEARTS; }
    if (d < -3) x.rom = clamp(x.rom + d);
    if (could && !a.partner && !b.partner && x.rom >= 55) {
      a.partner = b.id; b.partner = a.id; x.aff = clamp(x.aff + 15);
      const had = [a, b].some(v => v.surname), family = marry(this, a, b);
      this.note('love', `${a.name} and ${b.name} become partners${a.surname !== b.surname ? '' : `${had ? ', sharing' : ', taking'} the name ${family}`}.`, [a.id, b.id]);
      this.remember(a, `${b.name} and I became partners`); this.remember(b, `${a.name} and I became partners`);
      settle(this);
    }
    if (a.partner === b.id && between(this, a, b) < -10) {
      a.partner = b.partner = null; x.rom = 0;
      this.note('strife', `${a.name} and ${b.name} part ways.`, [a.id, b.id]);
      settle(this);
    }
    const now = this.relLabel(a, b, true);
    if (now !== was && ['close friend', 'rival'].includes(now)) this.note(now === 'rival' ? 'strife' : 'bond', `${a.name} and ${b.name} are now ${now}s.`, [a.id, b.id]);
  }
  nightly() {
    this._local = null; weather(this); spoil(this); planBridge(this); planRoads(this); breed(this); moreStrays(this); nightAtHome(this); guide(this); for (const p of peersOf(this)) facing(this, p, () => { relations(this); forget(this); });
    const cars = this.structures.filter(s => s.type === 'motor car').length;
    if (cars && this.stock.petrol) this.add('petrol', -Math.min(this.stock.petrol, Math.ceil(cars / 2)));
    // Once the islands share a tongue, everyone picks it up, children fastest.
    for (const p of peersOf(this)) if (tieWith(this, p).tongue) for (const v of this.villagers) if (v.age >= 2) learnTongue(v, p, (v.age < 14 ? 8 : 4) * (this.has('school') ? 1.5 : 1));
    for (const v of this.villagers) {
      if (v.pregnant && ++v.pregnant > 3) {
        const dad = this.person(v.father) || v, c = this.addVillager({ sex: this.villagers.filter(x => x.sex === 'f').length * 2 > this.villagers.length ? (this.r() < 0.65 ? 'm' : 'f') : (this.r() < 0.65 ? 'f' : 'm'), age: 0, parents: [v, dad] });
        v.pregnant = 0; v.borne = Math.max((v.borne || 0) + 1, family(this, v, dad)); this.stats.births++;   // counts the newborn
        for (const q of [v, dad]) if (this.v(q.id)) { const b = this.bond(q, c); b.aff = 70; this.remember(q, `Our child ${c.name} was born`); }
        this.note('birth', `${fullName(c)} is born to ${v.name} and ${dad.name}.`, [c.id, v.id, dad.id]);
      }
      const clean = (this.knownRecipes().some(r => r.hygiene) ? 0.5 : 1) * (this.boils() ? 0.6 : 1);
      if (!v.sick && this.r() < (this.season === 'Winter' ? 0.035 : 0.015) * clean) this.fallIll(v);
      else if (v.sick && this.r() < passes(v) * (law(this, 'ill') ? 1.4 : 1)) this.recover(v);
      if (v.age > 58 && this.r() < (v.age - 56) / 160) this.die(v, 'old age');
      if (v.gear.clothing && this.r() < 0.02) { delete v.gear.clothing; this.remember(v, 'My clothes wore out'); }
    }
    conceive(this); settle(this);
  }
  // Safe water needs the know-how, a fire and somebody's clay pot.
  boils() { return this.knows('boiled water') && heated(this) && this.potted(); }
  potted() { return this.toolsFor('boil').some(t => this.stock[t.id] > 0 || this.villagers.some(v => v.gear.container === t.id || v.inv[t.id])); }
  drink() { return `water (${this.boils() ? 'boiled' : 'unboiled'})`; }
  // People work out what made them ill, and the whole village grows wary of it.
  poison(v, item, sick) {
    this.fallIll(v, sick);
    if (rotten(item)) return this.remember(v, `Rotten ${variant(item).base} made me ill. Food must be eaten in time, or made to keep`);
    this.rawLesson = { item, name: v.name, day: this.day };
    this.remember(v, `Raw ${item} made me ill. There must be a safer way to eat it`);
  }
  fallIll(v, sick = catchIllness(this, v)) {
    v.sick = sick;
    this.note('sick', `${v.name} falls ill with ${v.sick.name}, from ${v.sick.cause}.`.replace('from caught from', 'caught from'), [v.id]);
    this.remember(v, `I fell ill with ${v.sick.name}`);
  }
  recover(v, medicine, healer) {
    const what = v.sick.name || 'an illness'; v.sick = false;
    this.note('sick', `${v.name} recovers from ${what}${medicine ? `, treated with ${medicine}${healer && healer !== v ? ` by ${healer.name}` : ''}` : ''}.`, [v.id]);
  }
  die(v, cause) {
    this.cancel(v);
    if (!this.villagers.includes(v)) return;
    for (const i of [...Object.keys(v.inv), ...Object.values(v.gear), ...(v.packed ? [v.packed] : [])]) this.add(i, 1);
    this.villagers = this.villagers.filter(x => x !== v);
    const p = v.partner && this.v(v.partner); if (p) p.partner = null;
    this.graves.push({ id: v.id, uid: v.uid, origin: v.origin, name: v.name, surname: v.surname, sex: v.sex, age: Math.floor(v.age), trade: v.trade, cause, day: this.day, parents: v.parents, partner: v.partner, look: v.look, skills: v.skills, traits: v.traits });
    this.stats.deaths++;
    for (const o of this.villagers) if (opinion(this, o, v) > 25) { this.remember(o, `${v.name} died of ${cause}`); o.needs.fun = clamp(o.needs.fun - 25); }
    this.note('death', `${v.name} dies of ${cause}, aged ${Math.floor(v.age)}.`, [v.id]);
  }

  // ── AI play: beyond looking after their bodies, people act solely on plans the AI made. Returns whoever still needs one.
  prepare() {
    if (!this.board) this.buildBoard();
    const waiting = [];
    for (const v of this.villagers) {
      if (v.steps.length) continue;
      this.finish(v); this.equip(v);
      if (this.seeToFire(v) || this.raiseRoof(v) || this.selfCare(v) || this.carryOn(v) || this.followUp(v) || this.muse(v)) continue;
      while (v.plan?.length && !v.steps.length) {
        const a = v.plan.shift();
        if (this.act(v, a)) v.stuck = '';
        else { v.stuck = a.text; v.plan = v.plan.filter(b => b.text !== a.text); }
      }
      if (!v.steps.length) waiting.push(v);
    }
    return waiting;
  }
  // With no fire, the next person free sees to it at once, without having to think it over. Nobody gets up in the night for it, or goes when they're in a bad way.
  seeToFire(v) {
    const n = v.needs; if (v.age < 14 || v.sick || v.away || this.hour >= 21.5 || this.hour < 5 || Math.min(n.food, n.water, n.energy) < 15) return false;
    const jobs = (this.board || []).filter(j => j.urgent && j.kind !== 'invent' && this.mayWork(v, j)); if (!jobs.length) return false;
    if (this.villagers.some(o => o !== v && jobs.some(j => j.key === o.job || j.key === o.task?.key))) return false;
    if (!jobs.some(j => take(this, v, j))) return false;
    this.buildBoard(); return true;
  }
  // While people sleep in the open, the next grown-up free takes on building a home, fetching whatever it needs, builders first.
  raiseRoof(v) {
    const n = v.needs; if (v.age < 14 || v.sick || v.away || this.hour >= 19 || this.hour < 5 || Math.min(n.food, n.water, n.energy) < 25 || !roofless(this) || v.task) return false;
    const job = (this.board || []).find(j => j.roof && this.mayWork(v, j)); if (!job) return false;
    if (v.trade !== 'builder' && this.villagers.some(o => o !== v && o.trade === 'builder' && !o.steps.length && !o.sick && !o.away)) return false;
    if (!take(this, v, job)) return false;
    this.buildBoard(); return true;
  }
  // Somebody seeing a job through goes on with it by day. If they badly need company or some fun and have it planned next, that comes first.
  carryOn(v) {
    if (!v.task || this.hour >= 19 || this.hour < 5 || (Math.min(v.needs.social, v.needs.fun) < 25 && ['talk', 'play'].includes(v.plan?.[0]?.kind))) return false;
    const on = advance(this, v);
    this.buildBoard(); return on;
  }
  // Whoever was given a hint acts on it next, before going on with their plan.
  followUp(v) {
    if (!this.aiOn || v.age < 14 || v.sick || v.away || this.hour >= 20 || this.hour < 5 || !leadFor(this, v, true)) return false;
    if (this.board?.some(j => j.urgent && j.kind === 'invent')) return false;
    return !!this.startJob(v, { key: 'invent', kind: 'invent', trade: 'thinker', text: 'Follow up a hint' });
  }
  // Somebody inspired goes looking for another problem to solve, without waiting for the village to need a thinker.
  // They leave it if they have a job to see through, if food is short, or if two people are already deep in thought.
  muse(v) {
    if (!eager(this, v) || v.age < 14 || v.sick || v.away || v.task || this.hour >= 19 || this.hour < 5 || this.foodDays < 1 || Math.min(v.needs.food, v.needs.water, v.needs.energy) < 25) return false;
    const deep = this.villagers.filter(o => o !== v && o.job === 'invent').length;
    if (deep > 1 || deep + this.pending.length >= 3 + Math.floor(this.villagers.length / 8) || this.board?.some(j => j.urgent)) return false;
    if (!this.startJob(v, { key: 'invent', kind: 'invent', trade: 'thinker', text: 'Ponder another problem' })) return false;
    v.mused = this.tickNo; this.buildBoard(); return true;
  }
  // Drinking, eating and sleeping need no thought. The body sees to them between planned actions;
  // afterwards the plan carries on, or the villager is ready for the AI to think again.
  selfCare(v) {
    const n = v.needs, night = this.hour >= 21.5 || this.hour < 5, busy = () => v.steps.length > 0;
    if (n.warmth < CHILLY && !night && this.warmUp(v)) return true;
    if (!night && this.changeClothes(v)) return true;
    if (n.water < (night ? 65 : 45)) { this.act(v, { kind: 'drink' }); if (busy()) return true; }
    if (n.food < 50) { this.act(v, { kind: 'eat' }); if (busy()) return true; }
    else if (night && n.food < 70 && this.meal(v) && busy()) return true;
    if ((night && n.energy < 92) || n.energy < 15) {
      this.act(v, { kind: 'sleep' });
      if (busy()) { v.plan = []; return true; }   // a new day deserves a new plan, made while they sleep
    }
    return false;
  }
  // Cold people head for a fire or home until they feel better. If it doesn't help much, they get on with the day for a while.
  warmUp(v) {
    const p = shelter(this, v); if (!p || this.tickNo - (v.warmed ?? -99) < 30) return false;
    v.warmed = this.tickNo; this.start(v, p.type === 'campfire' ? 'Warming up by the fire' : 'Warming up indoors');
    const at = p.id === v.house ? p : this.beside(v, p); this.goTo(v, at.x, at.y); v.steps.push({ do: 'warm', t: 14 }); return true;
  }
  // Goes home to take off warm clothes in the heat, or to fetch them when it turns cold.
  changeClothes(v) {
    const h = v.age >= 6 && homeOf(this, v), to = h && changeOf(this, v); if (!to || this.tickNo - (v.changed ?? -99) < 36) return false;
    v.changed = this.tickNo; this.start(v, to === 'off' ? 'Taking warm clothes home' : 'Fetching warm clothes from home'); this.goTo(v, h.x, h.y); v.steps.push({ do: 'change', t: 1 }); return true;
  }
  act(v, a) {
    const rest = (doing, t) => { this.start(v, doing); v.steps.push({ do: 'play', t }); return true; };
    if (a.kind === 'drink') {
      if (v.needs.water > 75) return true;   // not thirsty: on to the next thing
      if (v.flask > 0) { v.flask--; v.needs.water = clamp(v.needs.water + 60); return rest(`Drinking ${this.drink()}`, 1); }
      const w = this.nearestNode(v, ['spring']);
      this.start(v, `Fetching ${this.drink()} to drink`); this.goTo(v, w.x, w.y); v.steps.push({ do: 'drink', t: 1 }); return true;
    }
    if (a.kind === 'eat') {
      if (v.needs.food > 75) return true;
      if (this.meal(v)) { if (!v.steps.length) rest('Eating', 1); return true; }
      const f = v.age >= 6 && this.nearestNode(v, ['bush', 'palm']);
      if (!f) return rest('Waiting to be fed', 4);
      this.forage(v, f); return true;
    }
    if (a.kind === 'sleep') {
      if (v.needs.energy > (this.hour >= 20 || this.hour < 5 ? 92 : 40)) return true;   // too rested to sleep
      this.turnIn(v); return true; }
    if (a.kind === 'home') { const s = this.bed(v); this.start(v, 'Heading home'); this.goTo(v, s.x, s.y); v.steps.push({ do: 'play', t: 1 }); return true; }
    if (a.kind === 'rest') return rest('Resting', 5);
    if (a.kind === 'play') { if (this.toil(v)) return true; this.play(v); return true; }
    if (a.kind === 'talk') { const o = this.v(a.who); return !!o && o.steps[0]?.do !== 'sleep' && !this.coldShoulder(v, o) && this.socialise(v, o); }
    if (a.kind === 'equip') { const s = SLOTS.find(s => ['weapon', 'shield', 'armour'].includes(s.key) && fits(this.recipe(a.item), s.key)); if (!s || !wield(this, v, s.key, a.item, 'self')) return false; this.remember(v, `I armed myself with the ${a.item}`); return true; }
    if (['steal', 'fight', 'move'].includes(a.kind)) return doDeed(this, v, a);
    if (a.kind === 'learn') {
      const p = v.age < 14 && (this.teacher(v) || this.adults().find(p => !p.away));
      if (!p) return false;
      this.start(v, `Learning from ${p.name}`); this.goTo(v, p.x, p.y); v.steps.push({ do: 'learn', who: p.id, t: 6 }); return true;
    }
    // Gathering and making stay useful even if the job has just left the board.
    if (a.def?.kind === 'upgrade' && upgrader(this, v.house)) return true;   // somebody at home is already seeing to it
    const own = a.kind === 'job' && a.def?.kind === 'upgrade' && upgradeFor(this, v);   // their own home, so it is never on the village's board
    const j = a.kind === 'job' && (this.board.find(j => j.key === a.job) || (own?.key === a.job ? own : null) || (['gather', 'craft', 'perform'].includes(a.def?.kind) && this.recipe(a.def.recipe)?.kind !== 'structure' ? a.def : null));
    // Unless there's already plenty, in which case they move on to the next thing.
    if (j && !a.told && !this.board.some(b => b.key === j.key) && (j.kind === 'gather' || j.kind === 'craft') && plenty(this, j.item || j.recipe)) return true;
    if (!j || !this.mayWork(v, j) || !take(this, v, j)) return false;
    this.buildBoard(); return true;
  }
  // Nobody speaks to someone who is being shunned, except their family.
  coldShoulder(v, o) { return (shunned(this, v) || shunned(this, o)) && !['partner', 'parent', 'child'].includes(this.relLabel(v, o)); }
  // Whoever is working off a punishment has no play by day.
  toil(v) {
    if (!penance(this, v) || this.hour < 5.5 || this.hour > 18) return false;
    for (const j of this.rankJobs(v).slice(0, 8)) if (take(this, v, j)) { this.buildBoard(); return true; }
    return false;
  }
  mayWork(v, j) { return v.sick && law(this, 'ill') ? false : j.kind === 'upgrade' ? v.age >= 18 && v.house === j.place : ['lead', 'guard', 'drill'].includes(j.kind) ? v.trade === j.trade : j.kind === 'befriend' ? mayBefriend(this, v) : j.kind === 'swap' ? v.age >= 14 && !!swapChoice(this, v) : v.age >= 14 || (v.age >= 6 && j.kind === 'gather' && !['hunt', 'mine', 'chop'].includes(RAW[j.item].cap)); }
  // Children learn at either parent's side, so they grow up skilled in the family trades.
  teacher(v) { const near = v.parents.map(i => this.v(i)).filter(p => p && !p.away); return near.length ? this.pick(near) : null; }
  // Find something to eat: cook at home if there's something to cook, else go to wherever the best food is.
  meal(v) {
    if (v.age < 6) return this.eat(v);   // small children are brought theirs
    if (this.cookAtHome(v)) return true;
    const dull = tiredOf(v), wild = i => RAW_RISK[i] || rotten(i), ok = i => this.edible(v, i), places = Object.keys(inventory(this));
    const rank = id => { const f = Object.keys(goodsAt(this, id)).filter(ok); return !f.length ? 9 : (f.every(rotten) ? 3 : f.every(wild) ? 2 : 0) + (+id === v.house ? 0 : 1) + (openTo(this, v, id) ? 0 : 4) + (dull && f.every(i => base(i) === dull) ? 1.5 : 0); };
    // Neighbours share their larders with anyone going hungry.
    const id = places.filter(id => rank(id) < (v.needs.food < 30 ? 9 : 4)).sort((a, b) => rank(a) - rank(b) || Math.hypot(spotOf(this, a).x - v.x, spotOf(this, a).y - v.y) - Math.hypot(spotOf(this, b).x - v.x, spotOf(this, b).y - v.y))[0];
    if (!id) return false;
    const p = spotOf(this, id);
    this.start(v, +id === v.house ? 'Eating at home' : market(this)?.id === +id ? 'Eating at the market' : 'Going to eat');
    if (!this.close(v, p)) this.goTo(v, p.x, p.y);
    v.steps.push({ do: 'meal', at: id, t: 1 }); return true;
  }
  cookAtHome(v) {
    const h = homeOf(this, v); if (!h || v.age < 12 || this.maxHeat() < 1) return false;
    const has = goodsAt(this, h.id), r = this.knownRecipes().filter(r => r.kind === 'food' && r.heat <= 1 && !r.station && !r.cap && r.needs.every(n => choices(r, n).some(i => has[i] >= n.qty))).sort((a, b) => b.food - a.food)[0];
    if (!r) return false;
    // Campfires and cookhouses are for cooking on, and a kiln isn't. With no chimney and no fire, somebody has to build one first.
    const hearths = this.structures.filter(s => this.recipe(s.type).heat_out === 1 && canHeat(this, s)); if (r.heat && (h.vent ? !canHeat(this, h) : !hearths.length)) return false;
    const hold = {}; for (const n of r.needs) hold[choices(r, n).find(i => has[i] >= n.qty)] = n.qty;
    for (const [i, n] of Object.entries(hold)) this.add(i, -n, h.id, v);
    // Cooking needs somewhere for the smoke to go. Without a chimney at home, they take the food to the nearest fire and bring the meal back.
    const inside = !r.heat || h.vent, fire = !inside && hearths.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0], at = fire ? this.beside(v, fire) : h;
    this.start(v, fire ? 'Cooking at the fire' : r.heat ? 'Cooking at home' : 'Preparing food at home', null, { [r.id]: r.qty }); this.goTo(v, at.x, at.y); if (r.heat) this.light(v, fire || h);
    v.steps.push({ do: 'craft', recipe: r.id, hold, site: null, at: h.id, t: 3 }); return true;
  }
  // Once raw flesh has made someone ill, people only touch it when they're starving. Rotten food is the very last resort.
  edible(v, i) { return rotten(i) ? v.needs.food < 12 : !!this.info(i).food && (!RAW_RISK[i] || v.needs.food < (law(this, 'raw') ? 12 : this.rawLesson ? 25 : 101)); }
  // Having eaten at a shared place, take some home if the larder is low.
  shop(v, id) {
    if (v.age < 14 || +id === v.house || !openTo(this, v, id) || this.foodDays < 0.7) return;
    let room = larderRoom(this, v, 1), left = this.canCarry(v); const bag = {};
    if (room < 40) return;
    for (const [i, n] of Object.entries({ ...goodsAt(this, id) }).filter(([i]) => this.info(i).food).sort((a, b) => !!RAW_RISK[a[0]] - !!RAW_RISK[b[0]] || this.info(b[0]).food - this.info(a[0]).food)) {
      const k = Math.min(Math.ceil(n / 2), left, Math.ceil(room / this.info(i).food)); if (k <= 0) continue;
      this.add(i, -k, id, v); bag[i] = k; left -= k; room -= k * this.info(i).food;
    }
    if (!Object.keys(bag).length) return;
    const h = homeOf(this, v); v.doing = 'Taking food home'; v.bag = bag; this.goTo(v, h.x, h.y); v.steps.push({ do: 'store', at: v.house });
  }
  eat(v, at) {
    // Safe food first, then what was put by to keep, then raw flesh, and rotten food last of all.
    const last = i => rotten(i) ? 3 : RAW_RISK[i] ? 2 : variant(i)?.state === 'preserved' ? 1 : 0;
    const best = () => Object.keys(at == null ? this.stock : goodsAt(this, at)).filter(i => this.edible(v, i))
      .sort((a, b) => last(a) - last(b) || (base(a) === dull) - (base(b) === dull) || this.info(b).food - this.info(a).food)[0];
    let ate = false; const eaten = [], dull = tiredOf(v);
    for (let i = best(), k = 0; i && v.needs.food < 80 && k < 5; i = best(), k++) { this.add(i, -1, at, v); eaten.push(i); const bad = badMeal(this, v, i); if (bad) this.poison(v, i, bad); v.needs.food = clamp(v.needs.food + (this.info(i).food || this.info(i).scrap) * (v.age < 10 ? 1.6 : 1)); ate = true; if (this.info(i).food > 40) v.needs.fun = clamp(v.needs.fun + 2); }
    dined(this, v, eaten);
    return ate || v.needs.food >= 80;
  }
  forage(v, f) { this.start(v, 'Searching for food'); this.goTo(v, f.x, f.y); v.steps.push({ do: 'forage', node: f.id, item: f.type === 'bush' ? 'berries' : 'coconut', t: 3 }); }
  equip(v) {
    kit(this, v);
    dress(this, v);   // pick up missing belongings from the village store
  }

  // ── the engine's own simple choices, used only when it runs without an AI (the test suite)
  chooseTask(v) {
    const n = v.needs, h = this.hour, night = h >= 21.5 || h < 5.5;
    this.equip(v);
    if (n.water < 45 || (night && n.water < 65)) {
      if (v.flask > 0) { v.flask--; n.water = clamp(n.water + 60); }
      else {
        const w = this.nearestNode(v, ['spring']);
        this.start(v, `Fetching ${this.drink()} to drink`); this.goTo(v, w.x, w.y); v.steps.push({ do: 'drink', t: 1 }); return;
      }
    }
    if (this.seeToFire(v) || this.raiseRoof(v)) return;
    if (n.warmth < CHILLY && !night && this.warmUp(v)) return;
    if (!night && this.changeClothes(v)) return;
    if (n.food < 50 || (night && n.food < 70)) {
      const ate = this.meal(v); if (v.steps.length) return;
      if (!ate && n.food < 50 && v.age >= 5) {
        const f = this.nearestNode(v, ['bush', 'palm']);
        if (f) return this.forage(v, f);
      }
    }
    if (night || n.energy < 15) {
      this.turnIn(v); return;
    }
    if (v.age < 6) {
      const s = this.spot(v);
      this.start(v, 'Playing near home'); this.goTo(v, clampInt(s.x + this.rand(-2, 2)), clampInt(s.y + this.rand(-2, 2))); v.steps.push({ do: 'play', t: 6 });
      n.social = clamp(n.social + 14); return;
    }
    if (v.age < 14 && this.r() < 0.5) {
      const p = this.teacher(v) || this.pick(this.adults());
      if (p) { this.start(v, `Learning from ${p.name}`); this.goTo(v, p.x, p.y); v.steps.push({ do: 'learn', who: p.id, t: 6 }); return; }
    }
    const evening = h >= 18;
    // Evenings are spent together in the village, not wherever work ended.
    if (evening && Math.hypot(v.x - this.home.x, v.y - this.home.y) > 6) { const s = this.spot(v); this.start(v, 'Heading home for the evening'); if (this.goTo(v, s.x, s.y) && v.steps.length) return; }
    if (n.social < 28 || (evening && n.social < 80 && this.r() < 0.7)) { if (this.socialise(v)) return; }
    if (n.fun < 28 || (evening && n.fun < 75 && this.r() < 0.6)) return this.play(v);
    if (this.carryOn(v) || this.muse(v) || tempted(this, v)) return;
    for (const j of this.rankJobs(v).slice(0, 8)) if (take(this, v, j)) { this.buildBoard(); return; }
    this.start(v, 'Wandering'); const s = this.spot(v);
    this.goTo(v, clampInt(s.x + this.rand(-3, 3)), clampInt(s.y + this.rand(-3, 3))); v.steps.push({ do: 'play', t: 4 });
  }
  rankJobs(v) {
    const own = !penance(this, v) && upgradeFor(this, v);
    return [...this.board || [], ...(own ? [own] : [])].filter(j => this.mayWork(v, j))
      .map(j => ({ ...j, score: j.prio * (mine(v, j.trade) ? 2.6 : 1) * (j.trade === 'thinker' ? 1 + spark(v) / 30 : 1) * (0.6 + v.skills[j.trade] / 100) * this.rand(0.85, 1.15) })).sort((a, b) => b.score - a.score);
  }
  play(v) {
    const s = this.structures.find(s => s.type === 'campfire') || this.spot(v);
    this.start(v, v.gear.fun ? `Enjoying ${v.gear.fun}` : 'Playing a game'); this.goTo(v, clampInt(s.x + this.rand(-1, 1)), clampInt(s.y + this.rand(-1, 1))); v.steps.push({ do: 'play', t: 6 });
  }
  socialise(v, who) {
    const o = who || this.villagers.filter(o => o !== v && !o.away && o.age >= 4 && o.doing !== 'Sleeping' && !this.coldShoulder(v, o)).map(o => {
      const x = this.rel[this.key(v, o)] || { aff: 5, rom: 0, met: 0 };
      const fresh = 40 / (1 + x.met), courting = !v.partner && !o.partner && x.aff > -5 && this.couldPair(v, o) ? 60 : 0;
      return { o, s: (20 + opinion(this, v, o) * 0.6 + x.rom + fresh + courting + (v.partner === o.id ? 40 : 0)) * this.rand(0.3, 1.7) - Math.hypot(o.x - v.x, o.y - v.y) * (this.hour >= 18 ? 6 : 1) };
    }).sort((a, b) => b.s - a.s)[0]?.o;
    if (!o || o === v || o.away) return false;
    const at = this.beside(v, o);
    this.start(v, `Chatting with ${o.name}`); this.goTo(v, at.x, at.y); v.steps.push({ do: 'talk', who: o.id, t: 4 });
    return true;
  }

  // ── one tick of island time
  tick() {
    this.tickNo++; burnDown(this);
    const winter = this.season === 'Winter', air = temperature(this), hot = fires(this);
    const cheer = this.structures.reduce((s, x) => s + (this.recipe(x.type).cheer || 0), 0);
    // What was mined to the last is gone for good, and leaves the map.
    for (const n of this.world.nodes) if (!n.gone && n.amount < 1 && MINED.has(n.type)) { n.gone = true; this._local = null; }
    for (const n of this.world.nodes) n.amount = Math.min(n.max, n.amount + n.regrow / DAY * (winter && ['bush', 'grain', 'reeds', 'cotton', 'spice', 'hive'].includes(n.type) ? 0.4 : 1));
    if (!this.board || this.tickNo % 3 === 0) this.buildBoard();
    if (this.tickNo % 12 === 0) this.reviewTrades();
    if (this.tickNo % 36 === 0) assignRides(this);
    scurry(this); tend(this); roam(this); roamPets(this); lookOut(this);
    if (this.raid && this.tickNo % DAY === 48) facing(this, islandOf(this, this.raid.to), () => muster(this));   // eight in the morning
    if (this.tickNo % DAY === 114) gather(this);   // seven in the evening
    if (this.tickNo % DAY === 135) this.nightly();
    if (this.tickNo % 6 === 0) notice(this);
    this.pending = this.pending.filter(e => e.busy || this.tickNo - e.tick < DAY * 3);
    for (const v of [...this.villagers]) {
      if (!this.villagers.includes(v)) continue;   // gone since this round began
      const n = v.needs, asleep = v.steps[0]?.do === 'sleep', k = v.age < 6 ? 0.6 : 1, z = asleep ? 0.45 : 1;
      v.age += 1 / (DAY * DAYS_TO_AGE);
      n.food = clamp(n.food - 0.48 * k * z * (v.pregnant ? 1.2 : 1));
      n.water = clamp(n.water - 0.62 * k * z);
      n.social = clamp(n.social - 0.3 * z);
      n.fun = clamp(n.fun - 0.32 * z * (n.comfort < SORE ? 1.3 : 1) + (this.hour > 18 ? cheer : 0));
      if (!asleep) n.energy = clamp(n.energy - 0.6);
      // Small children are fed and watered by the village.
      if (v.age < 6) { n.water = Math.max(n.water, 55); if (n.food < 30) n.food += 0.4; }
      // Sailors take provisions and sleep aboard.
      if (v.away) for (const k of ['food', 'water', 'energy', 'warmth']) n[k] = Math.max(n[k], 40);
      let d = 0;
      if (n.food <= 0) d -= 0.35;
      if (n.water <= 0) d -= 0.6;
      if (n.energy <= 0) d -= 0.1;
      if (v.sick) d -= drain(v);
      warm(this, v, air, hot);
      if (!v.away) ease(this, v, asleep);
      affect(this, v, hot);
      if (this.tickNo % 6 === 0 && !v.away) changeAtHome(this, v);
      if (n.warmth < COLD) d -= 0.16 * (1 - n.warmth / COLD);
      if (!d) d = (n.food + n.water) / 200 * 0.16;
      v.health = clamp(v.health + d);
      if (v.health <= 0) { this.die(v, n.water <= 0 ? 'thirst' : n.food <= 0 ? 'hunger' : v.sick ? v.sick.name || 'sickness' : 'cold'); continue; }
      if (v.say && this.tickNo > v.say.until) v.say = null;
      if (!v.steps.length && !this.aiOn) { this.finish(v); this.chooseTask(v); }
      const s = v.steps[0];
      if (s) { if (this.runStep(v, s) && v.steps[0] === s) v.steps.shift(); }
      if (!v.steps.length) { v.job = null; v.incoming = null; }
    }
  }

  // ── what the browser sees
  snapshot() {
    const canMake = maker(this), next = h => { const r = room(this, h) && better(this, h, canMake); return r ? { to: r.id, home: r.home, needs: r.needs.map(n => [n.any.find(i => canMake(i)), n.qty]), on: upgrader(this, h.id)?.id } : undefined; };
    const stores = inventory(this);
    const rels = [];
    for (const [k, x] of Object.entries(this.rel)) {
      const [a, b] = k.split('-').map(i => this.v(+i));
      if (a && b && (x.met || Math.abs(x.aff) > 4 || a.partner === b.id)) rels.push({ a: a.id, b: b.id, ab: Math.round(opinion(this, a, b)), ba: Math.round(opinion(this, b, a)), rom: Math.round(x.rom), label: this.relLabel(a, b), back: this.relLabel(b, a) });
    }
    const recipes = r => ({ id: r.id, era: r.era, desc: r.desc, trade: r.trade, kind: r.kind, custom: !!r.custom, as: r.as, effects: effects(this, r.id), process: r.process, needs: r.needs.map(n => `${n.qty} ${n.any.find(a => this.accessible(a)) || n.any[0]}`), ...(this.discoveries?.[r.id] || {}) });
    const dock = peersOf(this).flatMap(p => p.villagers.filter(v => ['barter', 'raid'].includes(v.steps[0]?.do) && islandOf(p, v.steps[0].to) === this).map(v => [p, v])), sea = [this, ...peersOf(this)];
    return {
      name: this.name, afar: horizon(this).length ? horizon(this) : null, animals: this.animals.filter(a => !a.rider).map(a => [a.id, a.kind, a.x, a.y, a.tame ? 1 : 0, a.owner || 0, a.name || '', a.asleep ? a.outside ?? 0 : null, a.doing || '', a.needs ? needsOf(a).map(k => Math.round(a.needs[k] ?? 70)) : null, a.heart > this.tickNo ? 1 : 0, !a.owner || !a.busy ? 0 : a.errand ? -1 : a.ask !== a.owner ? a.ask || 0 : 0]).concat((this.mice || []).map(m => [m.id, 'mouse', m.x, m.y, 0, 0, '', null, '', null, 0, 0])), herd: herd(this).reduce((o, a) => (o[a.kind] = (o[a.kind] || 0) + 1, o), {}), port: this.peer ? this.port() : null, boat: this.boat()?.type || null, imports: this.imports,
      visitors: dock.map(([p, v]) => ({ from: p.name, name: v.name, craft: aboard(v), look: v.look, sex: v.sex, age: v.age, trade: v.trade, origin: v.origin })), abroad: abroad(this), voice: heard(this), crimes: this.crimes.slice().reverse().slice(0, 14).map(c => ({ name: c.name, by: c.by, against: c.against, victim: c.victim, text: c.seen || c.status !== 'open' && c.status !== 'unsolved' ? c.text : null, lost: c.kind === 'theft' ? `${c.gear ? 'the' : c.n} ${c.item}` : '', day: c.day, status: c.status, penalty: c.penalty || null, judge: c.judge || null })),
      seed: this.seed, tick: this.tickNo, day: this.day, hour: this.hour, season: this.season, temp: Math.round(temperature(this)), air: Math.round(temperature(this) * 10) / 10, heat: HEAT, seasonDay: (this.day - 1) % SEASON_DAYS + 1, seasonDays: SEASON_DAYS, year: this.year, era: ERAS[this.era], eraNo: this.era,
      villagers: this.villagers.map(v => ({
        id: v.id, name: v.name, surname: v.surname || '', sex: v.sex, age: Math.floor(v.age), x: v.x, y: v.y, house: v.house ?? null, health: Math.round(v.health), sick: v.sick, conditions: conditions(this, v), pregnant: !!v.pregnant,
        needs: Object.fromEntries(Object.entries(v.needs).map(([k, n]) => [k, Math.round(n)])), skills: Object.fromEntries(Object.entries(v.skills).map(([k, n]) => [k, Math.round(n)])),
        traits: v.traits, trade: v.trade, craft: v.craft || null, inv: { ...v.inv }, bag: { ...v.bag, ...v.load }, load: heft({ ...v.bag, ...v.load }), limit: this.canCarry(v), gear: v.gear, packed: v.packed || null, hand: holding(this, v), life: life(this, v), picked: Object.fromEntries(Object.entries(v.picked || {}).map(([k, p]) => [k, p.by])), doing: v.doing, task: progress(this, v) || null, by: v.steps.length ? needsNow(this, v) : null, queue: (v.plan || []).filter(a => a.text).map(a => ({ text: a.text, by: needs(this, v, a) })), thought: v.thought, goal: v.goal, say: v.say, memories: v.memories, partner: v.partner, parents: v.parents.map(p => ({ id: p, name: this.person(p)?.name })), look: v.look, origin: v.origin, moved: settler(this, v) ? v.moved ?? null : null, voice: heard(this, v), penance: penance(this, v), shunned: shunned(this, v), asleep: v.steps[0]?.do === 'sleep', inside: inside(this, v),
        away: !!v.away, fond: v.heart > this.tickNo || undefined, way: route(v), wading: inRiver(this, v.x, v.y) || inSea(this, v.x, v.y), ride: v.ride || null, pet: petShown(this, v), mount: v.ride === 'horse' ? this.animals.find(a => a.rider === v.id)?.id : undefined, tongues: metPeers(this).map(p => [p.name, facing(this, p, () => Math.round(understanding(this, v) * 100))]), craft: aboard(v), voyage: ['sail', 'cross'].includes(v.steps[0]?.do) ? (v.steps[0].out ? 1 - v.steps[0].t / v.steps[0].total : v.steps[0].t / v.steps[0].total) : null,
      })),
      rels, structures: this.structures.map(s => ({ ...s, next: next(s), ...flame(this, s), ...penShown(this, s), roofed: roofed(this, s), mend: s.wear >= SHABBY ? repairNeeds(this, s, canMake) : undefined, home: room(this, s), called: homeName(this, s), works: this.recipe(s.type).works, store: stores[s.id] })), pile: stores[PILE] || {}, nodes: this.world.nodes.filter(n => !n.gone).map(n => [n.id, n.type, n.x, n.y, n.max ? +(n.amount / n.max).toFixed(2) : 1, n.farm ? 1 : 0, Math.floor(n.amount), n.max, +(n.regrow || 0).toFixed(1)]), resources: this.resources(), boils: this.boils(),
      stock: this.stock, rack: rack(this), slots: SLOTS, larder: Object.entries(this.stock).filter(([i, n]) => n > 0 && this.info(i).food).map(([i, n]) => [i, n, +(n * this.info(i).food / Math.max(1, this.villagers.length * 70)).toFixed(2)]).sort((a, b) => b[2] - a[2]), gifts: gifts(this), goods: catalogue(this), foodDays: this.foodDays || 0, homes: this.homes(), known: this.knownRecipes().map(recipes),
      totals: ERAS.map((name, i) => ({ name, total: Object.values(RECIPES).filter(r => r.era === i && (!r.rare || sea.some(s => s.world.nodes.some(n => n.type === r.rare)))).length })),
      led: leader(this) ? { ...this.led, id: leader(this).id, focus: this.focus } : null, laws: this.laws, problems: report(this), pending: this.pending.map(e => ({ id: e.id, by: e.byName, name: e.idea.name, process: e.idea.process, ingredients: e.idea.ingredients, problem: e.problem, busy: !!e.busy })),
      notes: this.notes.slice(-12).map(n => ({ day: n.day, by: n.by, text: n.text, problem: aimOf(n) })), board: (this.board || []).slice(0, 14).map(j => ({ text: j.text, trade: j.trade, busy: j.busy, priority: j.urgent || j.prio >= 5 ? 'Critical' : j.prio >= 3 ? 'High' : j.prio >= 1.2 ? 'Normal' : 'Low', on: this.villagers.filter(v => v.job === j.key || v.task?.key === j.key).map(v => v.id), next: this.villagers.filter(v => v.job !== j.key && v.task?.key !== j.key && v.plan?.some(a => a.job === j.key)).map(v => v.id) })), bridges: this.bridges.map(b => b.ends), spans: this.bridges.flatMap(b => b.tiles), closed: Object.fromEntries(TRADE_KEYS.filter(t => !this.tradeOpen(t)).map(t => [t, this.tradeWhy(t)])), roads: roadList(this), trades: this.board ? this.tradeNeed().map(t => ({ trade: t.trade, need: Math.round(t.need) })) : [],
      log: this.log.slice(-160), graves: this.graves.map(g => ({ id: g.id, name: g.name, surname: g.surname || '', sex: g.sex, look: g.look, partner: g.partner, parents: (g.parents || []).map(p => ({ id: p })), age: g.age, cause: g.cause, day: g.day, trade: g.trade, origin: g.origin })), stats: this.stats,
    };
  }
  toJSON() { const { r, board, asks, peer, tie, ties, _local, _port, ...rest } = this; return rest; }
  static load(data) {
    const s = Object.create(Sim.prototype);
    Object.assign(s, data, { asks: [], board: null });
    s.home = s.world.home; s.r = rng((s.seed ^ s.tickNo * 2654435761) >>> 0);
    s.name ||= 'Ember Isle'; s.imports ||= []; s.lastVoyage ??= -DAY;
    for (const v of s.villagers) { v.needs.warmth ??= 80; v.needs.comfort ??= 60; v.asking = false; v.thinking = false; v.skills.trader ??= 5; v.skills.herder ??= 5; v.skills.leader ??= 4 + v.id * 7 % 13; martial(v); }
    s.abroad ||= []; s.crimes ||= []; s.raid ??= null; s.voice ??= null;
    for (const v of [...s.villagers, ...s.graves]) { v.origin ??= s.name; v.uid ??= `${s.name}-${v.id}`; }
    s.led ||= { since: 0 }; s.focus ||= null; s.laws ||= [];
    // Saves from before herds and oil gain them in place.
    if (!s.world.own && !s.world.nodes.some(n => n.type === 'oil')) { const p = s.dryNear(s.home.x + 9, s.home.y); s.world.nodes.push({ id: s.world.nodes.length, type: 'oil', ...p, amount: 400, max: 400, regrow: 0 }); }
    // Mined deposits used to refill. In older saves they stop, and grow to today's size less whatever has been dug.
    for (const n of s.world.nodes) if (MINED.has(n.type) && n.regrow) { const size = NODES[n.type][2]; n.amount = Math.max(0, size - (n.max - n.amount)); n.max = size; n.regrow = 0; }
    // Growing things used to come back much faster.
    for (const n of s.world.nodes) if (n.farm) n.regrow = FARM_REGROW; else if (NODES[n.type] && !n.gone) n.regrow = NODES[n.type][3];
    if (!s.surnames) nameFamilies(s);
    if (s.crowded === undefined) settle(s, true);
    s.bridges ||= []; s.fords ||= {}; s.bridgePlan ||= null;
    s.roads ||= {}; s.trips ||= {}; s.roadPlan ||= null; tidyRoads(s); firstViews(s);
    if (!s.stores) tidy(s);
    forgetFire(s);
    // Some ideas used to be turned down unfairly: first tools of their kind, things for carrying, and carving called shaping. Forget those lessons, so people try again.
    const unfair = n => /does nothing our other tools cannot$/.test(n.text) || (/no use for any work we do$/.test(n.text) && CARRIES.test(n.text)) || (/^shape .*wrong way of working them$/.test(n.text) && PROCESSES[RECIPES[n.puzzle]?.process] === 'work');
    for (const n of s.notes.filter(unfair)) { s.fails[n.puzzle] = Math.max(0, (s.fails[n.puzzle] || 0) - 1); s.notes = s.notes.filter(x => x !== n); }
    // Older saves could hold chimneys that fell trees. They stay, but only as things.
    for (const r of Object.values(s.custom)) if (r.kind === 'tool' && r.caps?.chop && !suits('chop', `${r.id} ${r.desc}`)) { delete r.caps; r.kind = 'material'; r.trade = 'crafter'; }
    relabel(s); s.stats.rotted ??= 0; s.stats.burned ??= 0; s.stats.bait ??= 0;
    if (!s.animals) spawnHerds(s);
    bringStrays(s);
    // Islands from before flint and iron chunks get them where nothing stands. Old fires start with half a day's wood.
    strew(s.world, [...s.structures, ...Object.keys(s.roads).map(k => ({ x: k % W, y: Math.floor(k / W) }))]); s._local = null;
    for (const b of s.structures) if (b.type === 'campfire') b.fuel ??= LOW;
    s.tried ||= {}; recall(s); s.graspObvious(); sortOriginals(s, suits); houseBeds(s);
    // Older saves only knew that somebody was ill, not with what.
    for (const v of s.villagers) if (v.sick === true) v.sick = catchIllness(s, v);
    return s;
  }
}
const clampInt = n => Math.round(n);
