// The villagers' minds: turns island state into prompts, and model replies into safe actions.
import { troubles } from './conditions.js';
import { opinion } from './feelings.js';
import { uneasy } from './arms.js';
import { outfit, defences } from './gear.js';
import { temperature } from './climate.js';
import { at as goodsAt } from './stores.js';
import { called, fullName, familyTrades } from './family.js';
import { upgradeFor } from './upgrades.js';
import { homeOf, roofless, unwelcome, homeName, residents } from './homes.js';
import { TRADES, PROCESSES, ERAS, RAW } from './items.js';
import { label } from './food.js';
import { real, KINDS } from './originals.js';
import { idle } from './supply.js';
import { told, strays, heed } from './leads.js';
import { sameWork } from './sim.js';
import { leader, agenda, setFocus } from './leader.js';
import { deeds, penalties, PENALTIES, usual, sentence, penance, shunned } from './crime.js';
import { affairs, settleAffair } from './war.js';
import { peersOf, metPeers, tieWith, islandOf } from './facing.js';
import { calling, rumour } from './horizon.js';
import { settler, sweetheart } from './moving.js';
import { heard } from './voice.js';
import { withPet } from './pets.js';
import { possible, makeLaw, dropLaw } from './laws.js';
import { unlit, RULE, spoken, told as inTheirWords } from './unlit.js';

const say = (s, n = 160) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const word = n => n > 70 ? 'good' : n > 40 ? 'fair' : n > 20 ? 'low' : 'desperate';

const AHEAD = 6, OVERNIGHT = 9;   // actions each villager plans in their own call, by day and while asleep
const holding = new WeakMap();   // island -> villagers holding up time who have not been asked yet

// Said only while people sleep outside and somebody knows how to build.
const roofs = s => { const n = roofless(s), h = n && s.knownRecipes().filter(r => r.home).sort((a, b) => a.home - b.home)[0]; return h ? ` ${n} ${n > 1 ? 'people sleep' : 'person sleeps'} in the open, so gathering ${h.needs.map(x => x.any[0]).join(' and ')} to build a ${h.id} comes next, whatever their trade.` : ''; };
export class Mind {
  constructor(ai, sim) {
    this.ai = ai; this.sim = sim; this.waiting = [];
    this.background = false;   // set for an island nobody is watching
    this.busy = 0;             // calls in flight for this island
    sim.aiOn = true;
    // Pick up anything a saved island was in the middle of.
    sim.pending = sim.pending.filter(e => !e.idea.blind);
    for (const v of sim.villagers) {
      v.thinking = false; v.plan ||= [];
      if (v.steps[0]?.do === 'ponder' || (v.job === 'invent' && v.puzzle)) { for (const s of v.steps) if (s.do === 'ponder') s.t = 1e6; sim.asks.push({ type: 'invent', vid: v.id, puzzle: v.puzzle, tick: sim.tickNo }); }
    }
  }

  // Call before every tick. Time may only move when this returns true.
  ready() {
    const { ai, sim } = this;
    this.waiting = sim.prepare();
    // Babies need no thought: they doze, play and stay near a parent.
    const babies = this.waiting.filter(v => v.age < 3);
    if (babies.length && ai.ready) { for (const v of babies) { const mum = v.parents.map(i => sim.v(i)).find(p => p && !p.away); v.plan = [{ kind: 'rest', text: 'rest' }, { kind: 'play', text: 'play' }, ...(mum ? [{ kind: 'talk', who: mum.id, text: `talk to ${mum.name}` }] : []), { kind: 'home', text: 'home' }]; } this.waiting = sim.prepare(); }
    // Nobody is watching: people repeat the last plan the AI gave them until the next island-wide call.
    if (this.background && ai.ready && this.waiting.some(v => v.routine?.length)) {
      for (const v of this.waiting) if (v.routine?.length) v.plan = [...v.routine, { kind: 'rest', text: 'rest' }];
      this.waiting = sim.prepare();
    }
    if (!ai.ready) return false;
    sim.asks = sim.asks.filter(a => {
      const age = sim.tickNo - a.tick;
      if (a.type === 'talk' || a.type === 'parley') return age < 60;
      return a.type !== 'invent' || sim.v(a.vid)?.job === 'invent';
    });
    if (this.background) {
      // Nobody is watching, so the usual punishment is given without a call of its own.
      for (const a of sim.asks) if (a.type === 'trial') { const c = sim.crimes.find(c => c.id === a.crime); if (c) sentence(sim, c, usual(sim, c)); }
      sim.asks = sim.asks.filter(a => a.type !== 'trial');
    }
    if (this.background) sim.asks = sim.asks.filter(a => !['talk', 'lead'].includes(a.type));   // they still chat, but it isn't voiced
    while (ai.free) {
      const ask = this.next();
      if (!ask) break;
      this.handle(ask);
    }
    this.dreaming = !this.background && this.night();
    return !this.waiting.length && !ai.cooling && !this.dreaming;
  }
  // Tomorrow is planned during sleep. Every sleeper's plan is asked for as soon as a call is free, while the night runs on.
  // Time then stops at most once, just before people wake, until the last plan is made, so nobody wakes with nothing to do.
  night() {
    const s = this.sim;
    return s.hour >= 5 && s.hour < 5.5 && s.villagers.some(v => !v.plan?.length && v.steps.some(x => x.do === 'sleep'));
  }
  // How far the sleepers have got with tomorrow, and whose plan is being made right now.
  sleepers() {
    const asleep = this.sim.villagers.filter(v => v.steps.some(x => x.do === 'sleep')), planned = v => v.plan?.length > 0;
    return { done: asleep.filter(planned).length, total: asleep.length, thinking: asleep.filter(v => v.thinking && !planned(v)) };
  }
  // An island in the background makes one call at a time: a single plan for everybody each night,
  // or sooner if somebody has nothing to go on, then any inventing.
  nextInBackground() {
    const { sim, ai } = this, date = Math.floor((sim.tickNo + 15) / 144), night = sim.hour >= 22 || sim.hour < 5;
    holding.set(sim, 0);
    if (this.busy || !ai.can('island')) return null;
    if (this.waiting.length || (night && this.planned !== date)) {
      const all = sim.villagers.filter(v => !v.away), who = night ? all : all.filter(v => !v.routine?.length || this.waiting.includes(v));
      return { type: 'plan', whole: true, date: night ? date : null, who: who.map(v => v.id) };
    }
    const i = sim.asks.findIndex(a => ['judge', 'invent', 'name', 'parley'].includes(a.type));
    return i >= 0 ? sim.asks.splice(i, 1)[0] : null;
  }
  next() {
    const { sim, ai } = this;
    if (this.background) return this.nextInBackground();
    // Voices get a guaranteed share of calls: one every ten seconds, covering up to four conversations.
    // A model on this computer writes slowly, so there it is one conversation at a time, when nobody is waiting.
    const slow = ai.slow, held = slow && (this.waiting.some(v => !v.thinking) || this.dreaming);
    if (ai.can('talk') && !held && Date.now() - (this.voiced || 0) > (slow ? 30000 : 10000)) {
      const p = sim.asks.findIndex(a => a.type === 'parley'), talks = sim.asks.filter(a => a.type === 'talk').slice(slow ? -1 : -4);
      if (p >= 0 || talks.length) this.voiced = Date.now();
      if (p >= 0) return sim.asks.splice(p, 1)[0];
      if (talks.length) { sim.asks = sim.asks.filter(a => !talks.includes(a)); return { type: 'talk', pairs: talks }; }
    }
    // Whoever is holding up time comes first, on either island. Spare calls go to those who will need a plan soonest.
    const left = v => v.plan?.length || 0, plan = v => ({ type: 'plan', who: [v.id] });
    const stuck = this.waiting.filter(v => !v.thinking);
    holding.set(sim, Math.max(0, stuck.length - 1));
    if (stuck.length) return plan(stuck[0]);
    if (ai.can('invent')) for (const type of ['lead', 'trial', 'judge', 'invent', 'name']) {
      const i = sim.asks.findIndex(a => a.type === type);
      if (i >= 0) return sim.asks.splice(i, 1)[0];
    }
    if (peersOf(sim).some(p => holding.get(p))) return null;
    const soon = sim.villagers.filter(v => !v.thinking && left(v) <= 1 && v.steps[0]?.do !== 'ponder').sort((a, b) => left(a) - left(b))[0];
    if (soon) return plan(soon);
    return null;
  }
  async handle(ask) {
    const { sim } = this, who = (ask.who || []).map(id => sim.v(id)).filter(Boolean);
    for (const v of who) v.thinking = true;
    this.busy++;
    let failed = null;
    try { await this[ask.type](ask); }
    catch (e) {
      failed = e;
      if (!e.counted) this.onError?.(e);   // a fault in the game, not a failed AI call
      // Nothing is decided without the AI: the question simply goes back in the queue.
      if (['lead', 'trial', 'judge', 'invent', 'name'].includes(ask.type)) {
        const bad = !this.ai.cooling || e.unusable;
        ask.tries = (ask.tries || 0) + (bad ? 1 : 0); if (e.ignored) ask.ignored = e.ignored;
        if (ask.tries < 4) sim.asks.push(ask);
        else if (ask.type === 'trial') { const c = sim.crimes.find(c => c.id === ask.crime); if (c) sentence(sim, c, usual(sim, c)); }
        else if (ask.type === 'judge') sim.failExperiment(sim.v(ask.vid), ask.exp, ask.exp.clue || 'nothing useful happened', 'unjudged');
        else if (ask.type === 'invent') { const v = sim.v(ask.vid); if (v?.job === 'invent') { sim.finish(v); v.stuck = 'Ponder a new invention'; } }
      }
    } finally { this.busy--; for (const v of who) v.thinking = false; }
    // An answer that can't be used, three times running, must not stop time for everyone. They take it easy for a bit, then are asked again.
    if (ask.type === 'plan' && (!failed || failed.unusable)) for (const v of who) {
      v.misses = v.plan?.length || v.steps.length ? 0 : (v.misses || 0) + 1;
      if (v.misses >= 3) { v.misses = 0; v.plan = [{ kind: 'rest', text: 'rest' }, { kind: 'play', text: 'play' }]; }
    }
  }

  // On the island being watched each villager decides alone, with one call for one person.
  // In the background (whole), one call plans everybody.
  async plan({ who, whole, date }) {
    const s = this.sim, people = who.map(id => s.v(id)).filter(Boolean);
    if (!people.length) return;
    const word = new Map(people.map(v => [v, heard(s, v)])), told = [...new Set([...word.values()].filter(Boolean))];
    const others = k => s.villagers.filter(o => !people.includes(o) && (o.plan || []).some(a => a.job === k)).length;
    const asleep = people.every(v => v.steps.some(x => x.do === 'sleep')), slow = this.ai.compact, ahead = whole ? 8 : (asleep ? OVERNIGHT : AHEAD) + (slow ? 3 : 0);   // a longer plan costs a slow model little
    const jobs = [], add = j => { if (j && !jobs.some(x => x.key === j.key)) jobs.push(j); };
    // Work the player's voice asked for comes first in the list, even if the village had no need of it.
    for (const w of told) for (const j of wished(s, w.text)) if (people.some(v => word.get(v) === w && s.mayWork(v, j))) add(j);
    // What each family could do with its own home. Someone the voice has told about homes sees that first.
    const own = new Map(people.map(v => [v, upgradeFor(s, v)]).filter(p => p[1]));
    for (const [v, j] of own) if (word.get(v) && /\b(upgrad\w*|improv\w*|better|bigger|rebuild)\b/i.test(word.get(v).text) && /\b(home|house|hut|lean-to)s?\b/i.test(word.get(v).text)) add(j);
    const named = jobs.length;
    for (const v of people) for (const j of s.board.filter(j => (j.trade === v.trade || j.trade === v.craft) && s.mayWork(v, j)).slice(0, v.craft ? 3 : 2)) add(j);
    for (const j of s.board) if (jobs.length < (whole ? 24 : 14) + named && people.some(v => s.mayWork(v, j)) && !(j.kind === 'invent' && others(j.key) + (j.busy || 0) > 0)) add(j);
    for (const j of own.values()) add(j);
    // Anybody without a pet hears about the strays, however long the list of work is.
    const strays = s.board.filter(j => j.kind === 'befriend' && !others(j.key) && !j.busy && people.some(v => s.mayWork(v, j))); for (const j of strays) add(j);
    const trades = Object.fromEntries(s.tradeNeed().map(o => [o.trade, o])), choices = {};
    const line = v => {
      const n = v.needs, pals = s.villagers.filter(o => o !== v && !o.away).map(o => ({ o, l: s.relLabel(v, o), a: opinion(s, v, o) })).sort((a, b) => b.a - a.a);
      const near = [...pals.slice(0, 2), ...(pals.length > 2 ? [s.pick(pals.slice(2)), s.pick(pals.slice(2))] : [])].filter((p, i, a) => a.indexOf(p) === i).map(p => `${called(s, p.o)} (${p.l})`).join(', ');
      const best = Object.entries(v.skills).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => TRADES[k].skill).join(', ');
      let t = whole ? `${called(s, v)}: ${v.trade ? TRADES[v.trade].label : v.age < 14 ? 'child' : 'no trade'}, age ${Math.floor(v.age)}, ${needs(v, 12)}, likes ${pals.slice(0, 2).map(p => called(s, p.o)).join(' and ') || 'nobody yet'}.` : `${called(s, v)}: age ${Math.floor(v.age)}, ${v.traits.join(' and ')}, ${v.trade === 'leader' ? `the village leader${v.craft ? `, and still a ${TRADES[v.craft].label.toLowerCase()}` : ', who also does other work'}` : v.trade ? `${TRADES[v.trade].label} by trade` : v.age < 14 ? 'a child' : 'no trade yet'}, best at ${best}. Now: ${needs(v, s.hour)}. Could TALK to: ${near || 'nobody'}. Lately: ${v.memories.slice(-2).map(m => m.text).join('; ') || 'just arrived'}.`;
      t += troubles(s, v);
      if (v.age < 6) t += ' Too small to work: only REST, PLAY, LEARN or TALK.';
      else if (v.age < 14) t += ' A child: may LEARN and only do simple gathering jobs, no tools or building.';
      if (v.plan?.length && !whole) t += ` Already going to: ${v.plan.map(a => a.text).join(', ')}.`;
      if (!v.goal && !whole) t += ' Give a "goal".';
      if (!whole && outfit(s, v)) t += ` Equipped with: ${outfit(s, v)}.`;
      const arms = !whole && uneasy(s) || heard(s, v) ? defences(s, v) : [];
      if (arms.length) t += ` If they feel in danger${heard(s, v) ? ' or are told to' : ''}, they could arm themselves: ${arms.map(i => `EQUIP ${i}`).join(', ')}.`;
      const mine = own.get(v), code = mine && `J${jobs.findIndex(j => j.key === mine.key) + 1}`;
      if (mine) t += whole ? ` Could choose to improve their own home: ${code}.` : ` ${mine.why}. Upgrading their own home (${code}) is well worth a day or two, but it is their own choice.`;
      const could = deeds(s, v); if (could.length) t += ` Only if it fits their character and feelings, they could also ${could.map(d => `${d.code} (${d.text})`).join(', or ')}.`;
      const leave = could.find(d => d.act?.kind === 'move'); if (leave && !heard(s, v)) t += ` People do move, and ${leave.code} is a real choice for them.`;
      const pet = withPet(s, v), stray = !pet && strays.filter(j => s.mayWork(v, j)).map(j => `${j.species} (J${jobs.findIndex(x => x.key === j.key) + 1})`);
      if (pet) t += ` ${pet[0].toUpperCase()}${pet.slice(1)}.`;
      else if (stray.length) t += ` They have no pet, and could win over a stray ${stray.join(' or ')} to be their own companion for life.`;
      if (penance(s, v)) t += ' They are working off a punishment, so by day they only work.';
      if (shunned(s, v)) t += ' Nobody but family will speak to them today.';
      if (v.stuck && !whole) t += ` Could not do: ${v.stuck}.`;
      if (v.asking) {
        // While some trades have nobody, those are the ones on offer.
        const all = s.scoreTrades(v), empty = all.filter(o => !o.holders), opts = (empty.length ? empty : all).slice(0, 6).map(o => o.trade), kin = familyTrades(s, v).filter(f => f.trade !== v.trade && trades[f.trade] && (!empty.length || !trades[f.trade].holders));
        for (const f of kin) if (!opts.includes(f.trade)) opts.unshift(f.trade);
        if (v.vacancy && !opts.includes(v.vacancy)) opts.unshift(v.vacancy);
        choices[v.id] = opts;
        t += ` ${v.trade ? `The village has nobody for ${v.vacancy}. Set "trade" to change, or "keep"` : 'Must choose a "trade"'}: ${opts.map(o => `${o} (skill ${Math.round(v.skills[o])}, ${trades[o]?.holders || 0} doing it)`).join(', ')}.${!v.trade && kin.length ? ` They grew up around ${kin.map(f => `their ${f.tie}'s work as a ${TRADES[f.trade].label.toLowerCase()}`).join(' and ')} and feel strongly drawn to it.` : ''}`;
      }
      return t;
    };
    // The last thing read is the most reliably followed, so what matters now goes here.
    const ask = v => {
      const round = v.trade === 'leader' ? jobs.findIndex(j => j.kind === 'lead') + 1 : 0;
      const w = !whole && word.get(v), first = w ? `A voice from the sky told them: “${w.text}”. They take it to heart: start the plan with whatever codes come closest to doing what it asks, and let "thought" answer it. ` : '';
      return `${first}${round ? `As leader, include J${round} exactly once. ` : ''}Choose a varied day, at most 3 of any one job. Reply with "do", "thought"${v.goal ? '' : ', "goal"'}${choices[v.id] ? `, and "trade" (one of: ${choices[v.id].join(', ')}${v.trade ? ', keep' : ''})` : ''}.`;
    };
    const duty = whole && date && leader(s) ? agenda(s) : null, abroad = duty ? affairs(s, !!heard(s, leader(s))) : [];
    const voices = whole && told.length ? `\nA VOICE FROM THE SKY\n${told.map(w => `${s.voice === w ? 'Everyone' : people.filter(v => word.get(v) === w).map(v => called(s, v)).join(', ')} heard: “${w.text}”. Start their plans with whatever codes come closest to doing what it asks.`).join('\n')}\n` : '';
    const hh = Math.floor(s.hour), out = whole ? await this.askPeople(
      `You control a whole survival village. For every person listed, plan their next day as ${ahead} actions in order, using only the action codes given. They eat, drink and sleep by themselves, so never plan those. If the village is short of food, gathering it matters most.${roofs(s)} Whoever takes on building or making something fetches what is missing, keeps it for that job and then finishes it, so choose the job itself rather than gathering for it.
Everyone works mostly at their own trade, talks to somebody by name once or twice, and ends the day with TALK or PLAY. Spread people over the jobs. At most two people ponder a new invention.
Reply with only a JSON object: {"plans": {"<name>": "<${ahead} codes separated by commas>", ...}${Object.keys(choices).length || people.some(v => v.asking) ? ', "trades": {"<name>": "<trade>"} for people asked to choose, each a different one' : ''}${duty ? ', "focus": "<code of the one thing their leader asks the village to put first>", "law": "<code of a new law their leader makes, only if it is really needed, otherwise none>"' : ''}${abroad.length ? ', "sea": "<S code for what their leader does about another island, or none, which is usual>"' : ''}}. Example of one plan: "J3, J3, TALK Name, J5, J3, J1, TALK Other, PLAY". Plan for exactly ${people.length === 1 ? 'this 1 person' : `these ${people.length} people`} and nobody else, even if others are mentioned: ${people.map(v => called(s, v)).join(', ')}.`,
      `${this.scene()}\n\nACTIONS\nREST, PLAY, HOME, ${people.some(v => v.age < 14) ? 'LEARN (children under 14 only), ' : ''}TALK <name>\n${jobs.map((j, i) => `J${i + 1} ${j.text} (${TRADES[j.trade].label})`).join('\n')}\n\n${duty ? `WHAT THE LEADER COULD ASK FOR\n${duty.map((c, i) => `P${i + 1} ${c.title}. ${c.text}`).join('\n')}\n${bill(s).join('\n')}${abroad.length ? `\n${abroad.map((c, i) => `S${i + 1} ${c.text}`).join('\n')}` : ''}\n\n` : ''}EVERYONE\n${people.map(line).join('\n')}\n${voices}`,
      { maxTokens: 220 + people.length * 75, temperature: 0.7, kind: 'island' }) : await this.askPeople(
      `You control one villager of a survival village. Decide as they would, from their needs, character, trade and friendships. Plan their next ${ahead} actions in order, using only the action codes given. Each job takes one to three hours, and a chat or play about one hour.
They eat, drink and sleep by themselves when they need to, so never plan those. If the village is short of food, gathering it matters most.${roofs(s)} Whoever takes on building or making something fetches what is missing, keeps it for that job and then finishes it, so choose the job itself rather than gathering for it.
By day (05:30 to 18:00) work mostly at your own trade, with one TALK to somebody by name. In the evening (18:00 to 21:30) mostly TALK and PLAY. Talk to new people as well as friends; lonely people TALK first.
Example by day: ${slow ? '"J3, TALK Name, J3, J5"' : '["J3", "TALK Name", "J3", "J5"]'}. Example in the evening: ${slow ? '"TALK Name, PLAY, TALK Other, PLAY"' : '["TALK Name", "PLAY", "TALK Other", "PLAY"]'}.
Ponder a new invention only once in a plan. Prefer jobs that nobody else is on or planning; a job may be repeated. If asked to choose a trade, prefer one nobody does; if all are taken, follow what they feel drawn to.
Reply with only a JSON object: {"do": ${slow ? `"<${ahead} codes separated by commas>"` : `["<code>", ... ${ahead} codes]`}, "thought": "<first-person, in character, max ${slow ? 7 : 12} words>"}. Add "goal": "<personal ambition, max 8 words>" only if asked to give one, and "trade": "<trade>" only if asked to choose one.`,
      `${this.scene()}\nThe time is ${String(hh).padStart(2, '0')}:${String(Math.floor(s.hour % 1 * 60)).padStart(2, '0')}.${asleep ? ' They are asleep. Plan their whole day from when they wake at 05:30, ending with company in the evening.' : s.hour >= 17.5 ? ' It is evening, time for company.' : ' It is daytime.'}\n\nACTIONS\nREST, PLAY, HOME, ${people.some(v => v.age < 14) ? 'LEARN (children under 14 only), ' : ''}TALK <name>\n${jobs.map((j, i) => `J${i + 1} ${j.text} (${TRADES[j.trade].label}${j.short ? ', some materials still to fetch' : ''}${j.busy ? `, ${j.busy} on it` : ''}${others(j.key) ? `, ${others(j.key)} planning it` : ''})`).join('\n')}\n\nYOU ARE\n${people.map(line).join('\n')}\n\n${people.map(ask).join('\n')}`,
      { maxTokens: 260, temperature: 0.7, kind: 'plan' });
    if (duty) setFocus(s, duty[parseInt(String(out.focus || '').replace(/\D/g, '')) - 1]?.key);
    if (duty) enact(s, spoken(s, out.law));
    if (abroad.length) foreign(s, abroad, out.sea);
    for (const v of people) {
      if (!s.villagers.includes(v) || heard(s, v) !== word.get(v) && heard(s, v)) continue;   // the player spoke while this was being thought over
      let p = out.do ? out : out.plans?.[called(s, v)] || out[called(s, v)];   // some models wrap the answer in a name
      if (whole && (typeof p === 'string' || Array.isArray(p))) p = { do: p, trade: out.trades?.[called(s, v)] };
      if (!p || typeof p !== 'object') continue;
      const plan = (Array.isArray(p.do) ? p.do : String(p.do || '').split(/[,;\n]/)).slice(0, ahead).map(c => parseAction(c, jobs, s)).filter((a, i, all) => a && !(a.kind === 'sleep' && all.findIndex(b => b?.kind === 'sleep') < i) && (a.kind !== 'learn' || v.age < 14) && !(['talk', 'fight'].includes(a.kind) && a.who === v.id));
      if (word.get(v)) for (const a of plan) if (a.kind === 'job' && jobs.findIndex(j => j.key === a.job) < named) a.told = true;
      if (!plan.length) continue;
      v.plan = whole && date ? plan : [...(v.plan || []), ...plan]; v.routine = [...plan]; if (whole && date) this.planned = date;
      v.planned = s.tickNo;
      if (p.thought) v.thought = spoken(s, say(p.thought));
      if (p.goal) v.goal = spoken(s, say(p.goal, 90));
      if (choices[v.id] && v.asking) {
        const t = say(p.trade).toLowerCase();
        // Somebody planned at the same moment may have just taken it; if so, ask again next time.
        const now = s.tradeNeed(), taken = now.find(o => o.trade === t)?.holders && now.some(o => !o.holders);
        if (choices[v.id].includes(t) && t !== v.trade) { if (!taken) s.setTrade(v, t); }
        else if (v.trade) { v.asking = false; v.tradeDay = s.day; }
      }
    }
  }

  home(v) {
    const s = this.sim, h = homeOf(s, v), bad = h ? unwelcome(s, v) : [], others = h ? residents(s, h).filter(o => o !== v && !bad.includes(o)) : [], names = l => l.slice(0, 5).map(o => o.name).join(', ');
    const larder = h ? Object.entries(goodsAt(s, h.id)).filter(([i]) => s.info(i).food).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i, n]) => `${n} ${label(i)}`).join(', ') : '';
    return !h ? `none, you sleep ${unlit(s) ? 'in the open' : 'by the fire'}` : `${homeName(s, h) ? `the ${homeName(s, h)}, ` : ''}a ${h.type}${others.length ? ` with ${names(others)}` : bad.length ? '' : ' to yourself'}${bad.length ? `, unhappily shared with ${names(bad)}` : ''}, larder: ${larder || 'empty'}`;
  }
  persona(v) {
    const s = this.sim, best = Object.entries(v.skills).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${TRADES[k].skill} ${Math.round(n)}`);
    const people = s.villagers.filter(o => o !== v).map(o => ({ o, l: s.relLabel(v, o), a: opinion(s, v, o) })).filter(x => x.l !== 'stranger').sort((a, b) => Math.abs(b.a) - Math.abs(a.a)).slice(0, 5);
    return `You are ${fullName(v)}, age ${Math.floor(v.age)}, ${v.traits.join(' and ')}. Trade: ${v.trade ? TRADES[v.trade].label : 'none yet'}${v.craft ? `, and still a ${TRADES[v.craft].label.toLowerCase()}` : ''}. Best skills (0-100): ${best.join(', ')}.
Feeling: food ${word(v.needs.food)}, water ${word(v.needs.water)}, energy ${word(v.needs.energy)}, warmth ${word(v.needs.warmth)}, comfort ${word(v.needs.comfort)}${v.house == null ? ' (sleeping in the open)' : ''}, company ${word(v.needs.social)}, fun ${word(v.needs.fun)}, health ${word(v.health)}${penance(s, v) ? ', working off a punishment' : ''}${shunned(s, v) ? ', shunned by the village' : ''}${v.sick ? `, ill with ${v.sick.name}` : ''}.
Home: ${this.home(v)}.
People: ${people.map(p => `${called(s, p.o)} (${p.l})`).join(', ') || 'you barely know anyone'}.
Lately: ${v.memories.slice(-5).map(m => m.text).join('; ') || 'you just arrived'}.${settler(s, v) ? `\nYou were born on ${v.origin} and came here to live.` : ''}${sweetheart(s, v) ? `\nYou love ${sweetheart(s, v).o.name}, who lives across the sea on ${sweetheart(s, v).isle.name}.` : ''}${v.goal ? `\nYour ambition: ${v.goal}` : ''}${heard(s, v) ? `\nA voice from the sky told you: “${heard(s, v).text}”. You take it seriously.` : ''}`;
  }
  scene() {
    const s = this.sim;
    const river = s.bridges.length ? ` ${s.bridges.length === 1 ? 'A bridge crosses' : `${s.bridges.length} bridges cross`} the river.` : s.villagers.some(v => s.tickNo - (v.soaked ?? -1e6) < 288) ? ' The river has no bridge: people wade it slowly, get soaked and are sometimes knocked over.' : '';
    return `It is ${s.season}, day ${s.day}, ${Math.round(temperature(s))}°C, on ${s.name}, a small island in the ${ERAS[s.era]}.${river}${metPeers(s).map((p, i) => { const t = tieWith(s, p); return ` ${i ? 'There' : 'Across the sea'} ${i ? 'is also' : 'lies'} ${p.name}, whose people you ${t.war ? 'are at WAR with, so nobody trades or visits; you know them' : 'trade with'}${t.tongue ? ` in a common tongue, ${t.tongue.name}` : ', though you share few words'}.${t.currency ? ` Both islands accept a currency called ${t.currency.name}.` : ''}`; }).join('')}${calling(s) ? rumour(s) : s.contact ? '' : ' You know of no other people.'} ${s.villagers.length} villagers.${leader(s) ? ` ${leader(s).name} leads the village${s.focus ? ` and asks everyone to put this first: ${s.focus.title.toLowerCase()}` : ''}.` : ''}${s.laws?.length ? ` The village's laws: ${s.laws.map(l => l.text).join('; ')}.` : ''} Food for ${s.foodDays.toFixed(1)} days. ${wrongs(s)}They have learned: ${s.known.slice(-14).join(', ') || 'nothing yet; only sticks and stones'}.`;
  }

  // Asks for something people say, think or decide. Before fire is discovered, the AI is told that they don't know of it, and isn't shown the word.
  askPeople(system, user, opts) { const s = this.sim; return unlit(s) ? this.ai.json(`${system}\n${RULE}`, inTheirWords(s, user), opts) : this.ai.json(system, user, opts); }

  // One call voices several conversations.
  async talk({ pairs }) {
    const s = this.sim, live = pairs.map(p => [s.v(p.a), s.v(p.b)]).filter(p => p[0] && p[1]);
    if (!live.length) return;
    const brief = v => `${called(s, v)} (${Math.floor(v.age)}, ${v.traits.join(' and ')}, ${v.trade ? TRADES[v.trade].label.toLowerCase() : v.age < 14 ? 'child' : 'no trade'}${v.sick ? `, ill with ${v.sick.name}` : ''}${settler(s, v) ? `, born on ${v.origin}` : ''}${heard(s, v) ? `, who heard a voice from the sky say “${heard(s, v).text}”` : ''}; lately: ${v.memories.slice(-3).map(m => m.text).join('; ') || 'just arrived'})`;
    const out = await this.askPeople(
      'You write brief, natural conversations between people in a survival village simulation. Make each specific to their lives, moods and history: warm, funny, worried or quarrelsome as fits. Wholesome, with no modern references. Reply with only a JSON object: {"talks": [{"n": <conversation number>, "lines": [{"who": "<name>", "text": "<max 14 words>"}], "feeling": <-6 to 6, how it changed their bond>, "memory": "<what both will remember, max 10 words>"}]}. Give each conversation 2 or 3 lines.',
      `${this.scene()}\n\n${live.map(([a, b], i) => `CONVERSATION ${i + 1}: ${brief(a)} and ${brief(b)}. They are: ${s.relLabel(a, b)}.`).join('\n')}`, { maxTokens: 60 + live.length * 170, temperature: 0.95 });
    for (const [i, t] of (Array.isArray(out.talks) ? out.talks : [out]).entries()) {
      const pair = live[(Math.round(+t?.n) || i + 1) - 1];
      if (!pair || !pair.every(p => s.villagers.includes(p))) continue;
      const [A, B] = pair, lines = (Array.isArray(t.lines) ? t.lines : []).slice(0, 4).map(l => ({ who: [A, B].filter(p => say(l?.who).startsWith(called(s, p))).sort((a, b) => called(s, b).length - called(s, a).length)[0] || A, text: spoken(s, say(l?.text, 110)) })).filter(l => l.text);
      if (!lines.length) continue;
      for (const p of pair) { const l = lines.filter(l => l.who === p).pop(); if (l) p.say = { text: l.text, until: s.tickNo + 5 }; }
      s.shift(A, B, Math.max(-6, Math.min(6, +t.feeling || 0)));
      if (t.memory) for (const p of pair) s.remember(p, spoken(s, say(t.memory, 90)));
      s.note('talk', lines.map(l => `${l.who.name}: “${l.text}”`).join('  '), [A.id, B.id]);
    }
  }

  // The meeting on the far shore, limited by how much the two sides can understand.
  async parley({ to, vid, host, u, muddled, first, gave, took }) {
    const s = this.sim, v = s.v(vid), there = islandOf(s, to), tie = tieWith(s, there), h = there.v(host);
    if (!v || !h) return;
    const words = Object.entries(tie.words).slice(-10).map(([c, w]) => `${w.word} = ${c}`).join(', ');
    const dark = unlit(s) ? s : there;   // if either people has no word for fire, it doesn't come up
    const out = await this.ai.json(
      'You write a brief meeting between two people from different islands with different languages. Their shared understanding is given as a percentage: when low they use gestures, broken phrases and the shared words listed; when high they speak easily. No modern references. Reply with only a JSON object: {"lines": [{"who": "<name>", "text": "<max 16 words>"}], "goodwill": <-3 to 3>}. Use 2 or 3 lines.' + (unlit(dark) ? `\n${RULE}` : ''),
      `VISITOR: ${v.name}, ${v.traits.join(' and ')}, from ${s.name}.\nHOST: ${h.name}, ${h.traits.join(' and ')}, of ${there.name}.\nUnderstanding: ${Math.round(u * 100)}%.${first ? ' This is the first time the two peoples have ever met.' : ''}${muddled ? ' They misunderstand each other over the deal.' : ''}\nVisitor brought: ${gave || 'nothing'}. Host gave: ${took || 'nothing'}.\nShared words: ${words || 'none yet'}.`, { maxTokens: 220, temperature: 0.9 });
    const lines = (Array.isArray(out.lines) ? out.lines : []).slice(0, 4).map(l => ({ who: say(l?.who).startsWith(h.name) ? h.name : v.name, text: spoken(dark, say(l?.text, 120)) })).filter(l => l.text);
    if (!lines.length) return;
    tie.goodwill = Math.max(0, Math.min(100, tie.goodwill + Math.max(-3, Math.min(3, +out.goodwill || 0))));
    const text = lines.map(l => `${l.who}: “${l.text}”`).join('  ');
    s.note('talk', text, [vid]); there.note('talk', text, [host]);
  }
  async name({ what, to }) {
    const s = this.sim, there = islandOf(s, to), tie = tieWith(s, there), isLang = what === 'language';
    const out = await this.ai.json(
      `You name things for two island peoples who have grown together. Reply with only a JSON object: {"name": "<one invented word, 4 to 10 letters>"}`,
      isLang ? `Name the common tongue that grew from ${s.name} and ${there.name}. Its words include: ${Object.values(tie.words).map(w => w.word).join(', ')}.` : `Name the shared currency of ${s.name} and ${there.name}. Their word for trade is ${tie.words.trade?.word || 'unknown'} and for promise is ${tie.words.promise?.word || 'unknown'}.`, { maxTokens: 40 });
    const n = say(out.name, 14);
    if (!/^\p{L}{3,12}$/u.test(n)) return;
    const name = isLang ? n[0].toUpperCase() + n.slice(1).toLowerCase() : n.toLowerCase();
    (isLang ? tie.tongue : tie.currency).name = name;
    const where = peersOf(s).length > 1 ? ` of ${s.name} and ${there.name}` : '', text = isLang ? `The common tongue${where} is given a name: ${name}.` : `${where ? `${s.name} and ${there.name}` : 'The islands'} name their money the ${name}.`;
    s.note('contact', text); there.note('contact', text);
  }

  async invent({ vid, puzzle, ignored, tries }) {
    const s = this.sim, v = s.v(vid);
    if (!v) return;
    const spare = idle(s), mats = s.materials(), show = m => `- ${m}: ${s.info(m).desc}${s.stock[m] ? ` (have ${s.stock[m]}${spare.includes(m) ? ', no use found for it yet' : ''})` : ''}`;
    const deep = v.inspired ? 2 : 1;   // an inspired mind remembers twice as much of what has been tried
    const notes = [...s.notes.filter(n => n.puzzle === puzzle.id).slice(-5 * deep), ...s.notes.filter(n => n.puzzle !== puzzle.id).slice(-3 * deep)];
    const heat = ['no fire yet', 'an open campfire', 'a hot kiln', 'a fierce blown furnace', 'an extreme blast furnace'][s.maxHeat()];
    const out = await this.ai.json(
      `You are the inventive mind of a villager who solves problems using only what the island offers. Work out ONE realistic next invention, as real history might have done it, from the listed materials.
Rules: use 1 to 4 ingredients, spelled exactly as listed. Never use anything unlisted. Do not list a tool you merely work with. Pick one process from: ${Object.keys(PROCESSES).join(', ')}. Use a plain, common name. Learn from past failures and do not repeat them. Do not propose something already known, or another way to do what a known thing already does, unless it is far better${s.knows('boiled water') ? ', or any other way to clean water, because the village already boils it' : ''}.
Reply with only a JSON object: {"thought": "<first-person reasoning, max 25 words${unlit(s) ? ', never naming fire, flames, smoke, burning or cooking, which nobody has seen: say what is missing, such as a way of keeping warm' : ''}>", "name": "<1-3 words>", "purpose": "<max 12 words>", "process": "<process>", "ingredients": {"<material>": <quantity 1-8>}}`,
      `${v.name} is a ${v.traits.join(', ')} villager in the ${ERAS[s.era]}.${v.inspired ? ` ${v.name} is inspired after ${v.inspired.from}, and thinks more clearly than usual: build on what that taught them if it fits the problem, and compare it with every past failure before answering.` : ''}\nPROBLEM: ${puzzle.text}${heard(s, v) ? `\nA VOICE FROM THE SKY told them: “${heard(s, v).text}”. If that points to an answer to this problem, use it.` : ''}${puzzle.lead ? `\n\n${puzzle.lead.target !== puzzle.lead.id ? `WHY NOW: we want a ${puzzle.lead.id}, but cannot make one until the problem above is solved. Your next idea MUST solve the problem above, and nothing else.` : `HINT: ${told(puzzle.lead)} Your next idea MUST do what this hint says. Change only what it tells you to change.`}${ignored ? ` Your last answer ignored it: ${ignored}.` : ''}` : ''}\n\nMATERIALS:\n${mats.map(show).join('\n')}\n\nHEAT AVAILABLE: ${heat}\nPLACES: ${[...new Set(s.structures.map(x => x.type))].join(', ') || 'none'}\nALREADY KNOWN: ${s.known.join(', ') || 'nothing'}\n\nPAST FAILURES:\n${notes.map(n => `- ${n.text}`).join('\n') || '- none yet'}`,
      { maxTokens: 320, temperature: 0.7, inventor: true });
    if (v.job !== 'invent') return;
    let idea = cleanIdea(out, mats);
    if (!idea) throw unusable('unusable idea');
    // An answer that ignores the hint is sent back once. After that they simply do as the hint says.
    const wrong = puzzle.lead && strays(puzzle.lead, idea, sameWork);
    if (wrong && !tries) throw Object.assign(unusable('ignored the hint'), { ignored: wrong });
    if (wrong) idea = heed(puzzle.lead, idea, sameWork, Object.keys(PROCESSES));
    if (s.pending.some(e => e.idea.name === idea.name) || s.villagers.some(o => o.idea?.name === idea.name)) throw unusable('someone is already trying that');
    // Before anyone gathers a thing: would it do anything new? If the judge can't be asked now, it's asked once the thing is made.
    const guess = s.judge(idea, puzzle.id), exp = { idea, puzzle: puzzle.id, problem: puzzle.text };
    let why = guess.known && `that only does what ${guess.known} does`;
    if (s.original(guess, idea)) {
      idea.verdict = await this.verdict(exp).catch(() => null);
      if (v.job !== 'invent') return;
      if (idea.verdict?.works === true) why = s.appraise(exp, idea.verdict).no;
    }
    if (why) return s.dropIdea(v, idea, puzzle, why);
    if (out.thought) v.thought = spoken(s, say(out.thought, 200));
    v.idea = idea;
  }

  // The leader hears what somebody did and decides what should become of it.
  async trial({ crime }) {
    const s = this.sim, chief = leader(s), c = s.crimes.find(c => c.id === crime), v = c && s.v(c.by); if (!c || c.status !== 'open') return;
    if (!chief || !v || chief === v) return sentence(s, c, usual(s, c));
    const may = penalties(s, c), past = s.crimes.filter(x => x !== c && x.by === c.by && x.penalty).map(x => x.text), o = s.v(c.against);
    const out = await this.askPeople(
      `You are the leader of a survival village and must settle a wrong between two of its people. Be true to your own character, but weigh why they did it, whether they have done it before, and the village's laws. Reply with only a JSON object: {"penalty": "<A code>", "say": "<what you tell them, first person, max 16 words>"}`,
      `${this.persona(chief)}\n\nWHAT HAPPENED\nOn day ${c.day} ${c.name} ${c.text}.\n${c.name} is ${Math.floor(v.age)}, ${v.traits.join(' and ')}, and was ${needs(v, 12)}. To you they are: ${s.relLabel(chief, v)}.\n${o ? `${c.victim} is ${o.traits.join(' and ')}. To you they are: ${s.relLabel(chief, o)}.\n` : ''}Before this: ${past.length ? past.join('; ') : 'nothing known against them'}.\nLaws: ${s.laws.map(l => l.text).join('; ') || 'none'}.\n\nCHOICES\n${may.map((k, i) => `A${i + 1} ${PENALTIES[k]}`).join('\n')}`,
      { maxTokens: 120, temperature: 0.6 });
    const pick = may[parseInt(String(out.penalty || '').replace(/\D/g, '')) - 1]; if (!pick) throw unusable('no clear judgement');
    sentence(s, c, pick, spoken(s, say(out.say, 120)));
  }

  // Each night the leader decides what the village should put first.
  async lead() {
    const s = this.sim, v = leader(s); if (!v) return;
    const list = agenda(s), abroad = affairs(s, !!heard(s, v));
    const out = await this.askPeople(
      `You are the leader of a survival village, chosen by the others. Decide the ONE thing the village should put first tomorrow. Weigh how many people each trouble affects, how dangerous it is, and whether anything can be done about it now.
You may also make one law, but only if you feel the village really needs it, because everyone has to live by it: give a code, or a rule in your own words (max 10 words) that villagers of this age could follow. End a law that no longer helps. On most nights both are "none".
Reply with only a JSON object: {"focus": "<P code>", "say": "<what you tell the village, first person, in character, max 14 words>", "law": "<L code, your own rule, or none>", "end": "<E code or none>"${abroad.length ? ', "sea": "<S code or none>"' : ''}}${abroad.length ? `\n"sea" is what you do about ${[...new Set(abroad.map(c => c.to))].join(' or ')}. A war costs lives and trade, so only a grave wrong or real need is worth one. On most nights it is "none".` : ''}`,
      `${this.persona(v)}\n\n${this.scene()}\n\nCHOICES\n${list.map((c, i) => `P${i + 1} ${c.title}. ${c.text}`).join('\n')}\n\nLAWS YOU COULD MAKE\n${bill(s).join('\n')}\n\nLAWS IN FORCE\n${s.laws.map((l, i) => `E${i + 1} ${l.text} (since day ${l.day})`).join('\n') || 'none'}${abroad.length ? `\n\nABOUT ${[...new Set(abroad.map(c => c.to))].join(' AND ').toUpperCase()}\n${abroad.map((c, i) => `S${i + 1} ${c.text}`).join('\n')}` : ''}`,
      { maxTokens: 180, temperature: 0.6 });
    const pick = list[parseInt(String(out.focus || '').replace(/\D/g, '')) - 1];
    if (!pick) throw unusable('no clear choice');
    const old = /^E(\d+)\b/i.exec(say(out.end)); if (old) dropLaw(s, s.laws[old[1] - 1]);
    enact(s, spoken(s, out.law));
    if (abroad.length) foreign(s, abroad, out.sea);
    setFocus(s, pick.key, spoken(s, say(out.say, 110)));
  }

  // An idea outside the known laws of the island: ask whether it would work in reality.
  async judge({ exp, vid }) { this.sim.rule(this.sim.v(vid), exp, await this.verdict(exp)); }
  async verdict(exp) {
    const s = this.sim, i = exp.idea;
    const caps = s.toolUses(exp.puzzle);
    const out = await this.ai.json(
      `You are the laws of nature, a strict but fair judge of experiments in a realistic simulation. Decide if this exact combination would really produce a working, useful object with the given technology. Reject anything vague, magical, missing essential parts, or not really different from what exists.
If it does not work, look at the very object they made, from these ingredients alone, and say in "instead" what it would honestly be good for, if anything: hollow shells hold water, taut hide makes a drum, soft fibre makes bedding. Its name says what it is made of, such as "bone whistle". It must be able to do that job just as it is. Most failures are good for nothing, and then "instead" is null.
Reply with only a JSON object: {"works": true|false, "reason": "<max 14 words, phrased as what was observed>", "kind": "tool|food|fun|clothing|bed|carry|container|medicine|lore|home", "same": "<the one REAL THING it amounts to, or is a tool for making, else none>", "cap": "<the work this object itself does by hand, one of: ${[...caps, 'none'].join(', ')}>", "value": <usefulness 0-100>, "description": "<max 10 words>", "instead": null | {"name": "<material and object, 2-3 words>", "kind": "<as above>", "same": "<as above>", "cap": "<as above>", "value": <0-100>, "description": "<what it is good for, max 10 words>"}}
Use kind "carry" for anything that helps people carry loads, "container" for anything that holds water, and "home" for things that make a house drier, warmer or nicer. It must meet a need of the villagers or be one of the REAL THINGS; otherwise it does not work.`,
      `NAME: ${i.name}\nPURPOSE: ${i.purpose}\nPROBLEM IT SHOULD SOLVE: ${exp.problem}\nPROCESS: ${i.process}\nINGREDIENTS: ${Object.entries(i.ingredients).map(([m, n]) => `${n} ${m} (${s.info(m).desc})`).join('; ')}\nHEAT LEVEL: ${s.maxHeat()} of 4\nREAL THINGS: ${real(s).join(', ')}\nALREADY EXISTS: ${s.known.join(', ')}`,
      { maxTokens: 340, temperature: 0.2, inventor: true });
    return { ...out, instead: out.works === true ? null : otherUse(out.instead), reason: say(out.reason, 110).replace(/\.$/, ''), description: say(out.description, 120) };
  }
}

// What the judge says a failed idea is good for instead, if it says so clearly enough to act on and thinks it would do the job well.
// Small models score the same cup anywhere from 10 to 80, so something that holds water is known by its name.
const VESSEL = /(cup|bowl|pot|jar|jug|bucket|pail|vessel|pouch|bag|skin|flask|bottle|basin|bladder|gourd|dish|trough|ladle|canteen|container)s?$/;
function otherUse(o) {
  const name = say(o?.name, 40).toLowerCase().replace(/[^\p{L}\d' -]/gu, '').trim();
  return name && !/^(none|null|nothing|n a)$/.test(name) && KINDS.includes(o.kind) && (o.kind === 'container' ? VESSEL.test(name) : Number(o.value) >= 35) && !(o.kind === 'clothing' && /\b(shield|armou?r|helmet)/.test(name)) ? { name, kind: o.kind, same: o.same, cap: o.cap, value: o.value, description: say(o.description, 120).replace(/\.$/, '') || `works as ${name}` } : null;
}
// What their leader does about another island, if anything.
function foreign(s, list, answer) { const m = /^S(\d+)\b/i.exec(say(answer)); if (m && list[m[1] - 1]) settleAffair(s, list[m[1] - 1]); }
// Wrongs that everybody is still talking about.
function wrongs(s) { const l = s.crimes.filter(c => c.seen && s.day - c.day <= 2).slice(-3).map(c => `${c.name} ${c.text}${c.penalty === 'pardon' ? ' and was forgiven' : c.penalty ? ' and was punished' : ''}`); return l.length ? `People are talking: ${l.join('; ')}. ` : ''; }
// Jobs that match what the player's voice said: anything on the board, or any material or thing they can already get or make.
const DULL = new Set(['gather', 'make', 'build', 'with', 'from', 'that', 'this', 'their', 'have', 'more', 'some', 'your', 'them', 'they', 'food', 'into', 'over', 'work', 'village', 'island']);
export function wished(s, text) {
  const words = new Set(text.toLowerCase().match(/\p{L}{3,}/gu)?.flatMap(w => [w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ies$/, 'y')]) || []), names = n => { const l = n.toLowerCase().match(/\p{L}{3,}/gu)?.filter(w => !DULL.has(w)) || []; return l.length > 0 && l.every(w => words.has(w) || words.has(w.replace(/s$/, ''))); };
  const raw = Object.keys(RAW).filter(i => names(i) && s.accessible(i)).map(i => ({ key: `gather:${i}`, kind: 'gather', item: i, trade: RAW[i].trade, text: `Gather ${i}` }));
  const made = s.knownRecipes().filter(r => names(r.id) && !['structure', 'bridge', 'practice'].includes(r.kind)).map(r => ({ key: `craft:${r.id}`, kind: 'craft', recipe: r.id, trade: r.trade, text: `Make ${r.id}`, short: true }));
  const board = s.board.filter(j => names(j.text) || names(j.recipe || j.item || '') || j.kind === 'invent' && /\b(invent|think|idea|discover)/i.test(text));
  return [...board, ...raw, ...made].slice(0, 8);
}

// The laws a leader could make, and what became of the answer: a code, a rule in their own words, or nothing.
const bill = s => possible(s).map((l, i) => `L${i + 1} ${l.text}${l.now ? ' (would help now)' : ''}`);
function enact(s, answer) {
  const a = say(answer, 90), code = /^L(\d+)\b/i.exec(a);
  if (code) return makeLaw(s, possible(s)[code[1] - 1]?.key);
  return /^(none|no|null|nothing|n\/a|-)?\b\W*$/i.test(a) || /^[A-Z]\d+\b/.test(a) ? false : makeLaw(s, a);
}

// Plain words steer the model better than numbers.
function needs(v, hour) {
  const n = v.needs, night = hour >= 21 || hour < 5, out = [];
  const add = (x, low, very, a, b) => { if (x < very) out.push(b); else if (x < low) out.push(a); };
  add(n.water, 55, 25, 'thirsty', 'desperate for water'); add(n.food, 55, 25, 'hungry', 'starving');
  add(n.energy, night ? 92 : 28, 12, 'tired', 'exhausted'); add(n.social, 60, 25, 'lonely', 'very lonely'); add(n.fun, 45, 20, 'bored', 'miserable with boredom');
  add(n.warmth, 35, 18, 'cold', 'freezing');
  if (v.sick) out.push(`ill with ${v.sick.name}`); if (v.health < 50) out.push('weak');
  return out.join(', ') || 'content, nothing pressing';
}

const unusable = m => Object.assign(new Error(m), { unusable: true });

// Turns a model's action code into something the engine can carry out, or null.
export function parseAction(code, jobs, sim) {
  const c = say(code, 60), j = c.match(/^J\s*(\d+)/i), k = c.toLowerCase().split(/\s+/)[0];
  if (j) { const job = jobs[+j[1] - 1]; return job ? { kind: 'job', job: job.key, def: { ...job, busy: 0 }, text: job.text } : null; }
  if (k === 'talk') { const n = c.slice(4).replace(/[<>:"]/g, ' ').trim().replace(/^(to|with)\s+/i, '').toLowerCase(), o = sim.villagers.filter(v => n === called(sim, v).toLowerCase() || n.startsWith(`${called(sim, v).toLowerCase()} `) || n.startsWith(`${called(sim, v).toLowerCase()},`)).sort((a, b) => called(sim, b).length - called(sim, a).length)[0]; return o ? { kind: 'talk', who: o.id, text: `talk to ${o.name}` } : null; }
  if (k === 'fight') { const o = parseAction(`talk ${c.slice(5)}`, jobs, sim); return o && { kind: 'fight', who: o.who, text: `fight ${sim.v(o.who).name}` }; }
  if (k === 'equip') { const n = c.slice(5).replace(/[<>"]/g, ' ').trim().toLowerCase(), r = sim.knownRecipes().find(r => r.id.toLowerCase() === n); return r ? { kind: 'equip', item: r.id, text: `equip the ${r.id}` } : null; }
  if (k === 'steal') return { kind: 'steal', text: 'take something that isn\'t theirs' };
  if (k === 'move') { const to = peersOf(sim).find(p => c.toLowerCase().includes(p.name.split(' ')[0].toLowerCase())) || (peersOf(sim).length === 1 ? sim.peer : null); return sim.peer ? { kind: 'move', to: to?.name, text: to ? `move to ${to.name}` : 'move to another island' } : null; }
  return ['eat', 'drink', 'sleep', 'rest', 'play', 'home', 'learn'].includes(k) ? { kind: k, text: k } : null;
}

// Only real, reachable materials and known ways of working survive.
export function cleanIdea(out, mats) {
  const find = raw => {
    const n = say(raw, 40).toLowerCase();
    return mats.find(m => m === n) || mats.find(m => [n.replace(/s$/, ''), n.replace(/es$/, ''), n.replace(/y$/, 'ies'), n + 's'].includes(m)) || mats.find(m => n && (` ${n} `.includes(` ${m} `) || ` ${m} `.includes(` ${n} `)));
  };
  const ing = {}, src = Array.isArray(out.ingredients) ? Object.fromEntries(out.ingredients.map(i => typeof i === 'string' ? [i, 1] : [i?.item || i?.name, i?.qty || i?.quantity || 1])) : out.ingredients;
  if (!src || typeof src !== 'object') return null;
  for (const [k, q] of Object.entries(src).slice(0, 5)) {
    const m = find(k);
    if (!m) return null;
    ing[m] = Math.max(1, Math.min(8, Math.round(+q) || 1));
  }
  const process = say(out.process).toLowerCase().split(/[\s,/|]+/).find(p => Object.hasOwn(PROCESSES, p)), name = say(out.name, 40).toLowerCase();
  return Object.keys(ing).length && process && name ? { name, purpose: say(out.purpose, 120), process, ingredients: ing } : null;
}
