import { fitBeds, bedless } from '../src/originals.js';
import { spoken } from '../src/unlit.js';
import { holding, defences, rack } from '../src/gear.js';
import { treat, drain, passes } from '../src/illness.js';
import { might, through, shoot } from '../src/arms.js';
import { steal, loot, brawl, foe, deeds, hearing, sentence, penalties, usual, shunned, penance } from '../src/crime.js';
import { migrate, reason, canMove, meetAcross, abroad, settler } from '../src/moving.js';
import { declare, decide, statecraft, muster, relations, peace, vex } from '../src/war.js';
import { heard, speak } from '../src/voice.js';
import { PROVIDERS } from '../src/providers.js';
import { influence, gifts } from '../src/influence.js';
import { leadFor, spend, recall } from '../src/leads.js';
import { take, progress } from '../src/tasks.js';
import { fires, fuel, reach, lighting, stoke, burnDown, kept } from '../src/fire.js';
import { feels } from '../src/climate.js';
import { effects, cosy } from '../src/originals.js';
import { marry, SURNAMES, wish, family, conceive, dwindling } from '../src/family.js';
import { ISLANDS } from '../src/sea.js';
import { facing, tieWith, metPeers, peersOf } from '../src/facing.js';
import { prospect, setOutFor } from '../src/moving.js';
import { trudge, drags } from '../src/animals.js';
import { weather, repairNeeds, blunt, mendNeeds } from '../src/upkeep.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { ease, unneeded } from '../src/homes.js';
import { Sim, DAY, NAMES } from '../src/sim.js';
import { RECIPES, RAW, TRADES, PROCESSES } from '../src/items.js';
import { leader, election, setFocus, agenda, guide } from '../src/leader.js';
import { wanted, notice } from '../src/problems.js';
import { makeLaw, dropLaw, settleLaws, settleQuarrels, gather } from '../src/laws.js';
import { Mind, cleanIdea, parseAction } from '../src/mind.js';
import { Sea, land, understanding } from '../src/sea.js';
import { spoil } from '../src/food.js';
import { herd, tameTarget, roam, refreshPens } from '../src/animals.js';
import { petOf, strays, approach, befriend, bringStrays, roamPets, mayBefriend } from '../src/pets.js';
import { tend } from '../src/critters.js';
import { inSea } from '../src/river.js';
import { scurry } from '../src/mice.js';
import { lookOut } from '../src/horizon.js';
import { ChatAI, AISettings, extractJSON } from '../src/ai.js';

const idea = (name, process, ingredients, purpose = '') => ({ name, process, ingredients, purpose });

test('every recipe is made of real things and reachable from bare hands', () => {
  const have = new Set(), caps = {}, places = new Set(); let heat = 0;
  const rawOk = i => (!RAW[i].place || places.has(RAW[i].place)) && (!RAW[i].cap || (caps[RAW[i].cap] || 0) >= (RAW[i].lvl || 1));
  for (let grew = true; grew;) {
    grew = false;
    for (const i in RAW) if (!have.has(i) && rawOk(i)) { have.add(i); grew = true; }
    for (const r of Object.values(RECIPES)) {
      assert.ok(TRADES[r.trade] && PROCESSES[r.process], r.id);
      if (have.has(r.id) || r.heat > heat || (r.cap && !caps[r.cap]) || (r.station && !places.has(r.station)) || !r.needs.every(n => n.any.some(a => have.has(a)))) continue;
      have.add(r.id); grew = true;
      for (const [c, l] of Object.entries(r.caps || {})) caps[c] = Math.max(caps[c] || 0, l);
      if (r.kind === 'structure') { places.add(r.id); heat = Math.max(heat, r.heat_out || 0); }
    }
  }
  assert.deepEqual(Object.keys(RECIPES).filter(r => !have.has(r)), []);
});

test('the island begins with only bare-handed materials', () => {
  assert.deepEqual(new Sim({ seed: 1 }).materials().sort(), ['berries', 'coconut', 'flint', 'iron chunk', 'stick', 'stone']);
});

test('ideas are judged by how the world works', () => {
  const s = new Sim({ seed: 1 });
  assert.equal(s.judge(idea('stone knife', 'strike', { stone: 2 }, 'cut things'), 'sharp flake').recipe.id, 'sharp flake');
  assert.ok(!s.judge(idea('sharp knife', 'heat', { stone: 2 }), 'sharp flake').recipe);
  for (const k of ['sharp flake', 'cordage']) s.known.push(k);
  assert.match(s.judge(idea('stone axe', 'bind', { stick: 1, stone: 1 }), 'stone axe').near, /tying/);
  assert.equal(s.judge(idea('stone axe', 'bind', { stick: 1, 'sharp flake': 1, cordage: 1 }), 'stone axe').recipe.id, 'stone axe');
  assert.match(s.judge(idea('iron bar', 'heat', { 'iron ore': 2, charcoal: 1 }), 'iron bar').near, /far more heat than the sun gives/);
  assert.equal(s.judge(idea('woven fish trap', 'weave', { 'plant fibre': 3 }), 'fishing spear').near, undefined);
  assert.deepEqual(s.judge(idea('moon ladder', 'mix', { berries: 1 }), 'free'), {});
});

for (const seed of [11, 12]) test(`island ${seed} thrives, specialises and raises children`, () => {
  const s = new Sim({ seed });
  for (let i = 0; i < DAY * 50; i++) {
    s.tick();
    for (const [k, n] of Object.entries(s.stock)) assert.ok(n > 0 && Number.isFinite(n), `${k}: ${n}`);
  }
  assert.ok(s.villagers.length >= 12, `population ${s.villagers.length}`);
  assert.ok(s.stats.births >= 3);
  assert.ok(s.known.length > 25);
  assert.ok(new Set(s.adults().map(v => v.trade)).size >= 8);
  for (const v of s.villagers) if (v.partner) { const p = s.v(v.partner); assert.ok(v.age >= 18 && p.age >= 18 && !s.isKin(v, p)); }
});

test('romance is never possible for anyone under 18 or between relatives', () => {
  const s = new Sim({ seed: 3 }), [f, m] = s.villagers;
  f.attracted = ['m']; m.attracted = ['f']; m.age = 20; f.age = 17.9;
  assert.equal(s.couldPair(f, m), false);
  f.age = 18; assert.equal(s.couldPair(f, m), true);
  m.parents = f.parents = [999]; assert.equal(s.couldPair(f, m), false);
});

test('an original invention can be the first answer to a problem', () => {
  const s = new Sim({ seed: 1 }), v = s.villagers[0];
  s.known.push('sharp flake'); s.buildBoard();
  const e = { idea: idea('fish trap', 'weave', { 'plant fibre': 3 }), puzzle: 'fishing spear', byName: v.name };
  s.discoverCustom(v, e, { kind: 'tool', cap: 'fish', value: 60 });
  assert.ok(s.knows('fish trap') && s.accessible('fish'));
  s.discoverCustom(v, { ...e, idea: idea('ore smasher', 'bind', { stone: 2 }) }, { kind: 'tool', cap: 'mine', value: 100 });
  assert.ok(!s.knows('ore smasher'));
});

test('a saved island carries on', () => {
  const s = new Sim({ seed: 5 });
  for (let i = 0; i < DAY * 6; i++) s.tick();
  const t = Sim.load(JSON.parse(JSON.stringify(s)));
  assert.equal(t.day, s.day); assert.deepEqual(t.known, s.known);
  for (let i = 0; i < DAY * 3; i++) t.tick();
  assert.ok(t.villagers.length >= 8);
});

test('model replies are parsed and cleaned safely', () => {
  assert.deepEqual(extractJSON('<think>{no}</think>Sure! ```json\n{"a": "x}y", "b": [1,],}\n```'), { a: 'x}y', b: [1] });
  assert.equal(extractJSON('no json'), null);
  const sm = new Sim({ seed: 1 }), jobs = [{ key: 'gather:stick', text: 'Gather stick' }];
  assert.equal(parseAction('J1', jobs, sm).job, 'gather:stick'); assert.equal(parseAction('J9', jobs, sm), null);
  assert.equal(parseAction(`TALK ${sm.villagers[2].name}`, jobs, sm).who, sm.villagers[2].id); assert.equal(parseAction('constructor', jobs, sm), null);
  assert.equal(parseAction(`TALK to ${sm.villagers[3].name} (friend)`, jobs, sm).who, sm.villagers[3].id);
  const mats = ['stick', 'stone', 'plant fibre'];
  assert.deepEqual(cleanIdea({ name: 'Axe', process: 'Bind', ingredients: { Sticks: 1, stones: '2' } }, mats).ingredients, { stick: 1, stone: 2 });
  assert.equal(cleanIdea({ name: 'Laser', process: 'bind', ingredients: { uranium: 1 } }, mats), null);
  assert.equal(cleanIdea({ name: 'x', process: 'constructor', ingredients: { stick: 1 } }, mats), null);
});

// A stand-in for NVIDIA's API, so the whole AI path is exercised without a key.
async function fakeNvidia(handler, run) {
  const srv = http.createServer(async (q, r) => { let t = ''; for await (const c of q) t += c; const [code, body, h] = handler(JSON.parse(t), q); r.writeHead(code, h); r.end(typeof body === 'string' ? body : JSON.stringify(body)); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  try { return await run(`http://127.0.0.1:${srv.address().port}/v1`); } finally { srv.closeAllConnections(); srv.close(); }
}
const answer = o => [200, { choices: [{ message: { content: JSON.stringify(o) } }], usage: { total_tokens: 10 } }];
const settle = () => new Promise(r => setTimeout(r, 4));

// Plays a sensible hand: reads each person's needs from the prompt and answers in codes.
function planner(usr) {
  const hour = +usr.match(/time is (\d+)/)[1], people = usr.split('YOU ARE\n')[1].split('\n\n')[0].split('\n'), jobs = usr.match(/^J\d+/gm) || [];
  assert.equal(people.length, 1, 'one villager per call');
  assert.ok(!/EAT|DRINK|SLEEP/.test(usr), 'the body looks after itself');
  let plan;
  people.forEach(l => {
    const i = l.charCodeAt(0) + l.charCodeAt(1), act = [];
    if (hour >= 18) { const m = l.match(/Could TALK to: ([\w ]+) \(/); act.push(m ? `TALK ${m[1]}` : 'PLAY', 'PLAY'); }
    else act.push(/Too small/.test(l) ? 'PLAY' : jobs[(i * 3) % jobs.length], jobs[i % jobs.length], 'REST');
    plan = { do: act.slice(0, 6), thought: 'I will work', goal: 'Be useful', trade: l.match(/(?:"keep"|"trade"): (\w+)/)?.[1] };
  });
  return plan;
}
const rig = (base, extra = {}) => new ChatAI({ NVIDIA_API_KEY: 'test', NVIDIA_BASE_URL: base, AI_REQUESTS_PER_MINUTE: '100000', AI_CONCURRENCY: '8', ...extra });
async function play(s, m, ticks, limit = 20000) {
  let done = 0;
  for (let i = 0; i < limit && done < ticks; i++) { if (m.ready()) { s.tick(); done++; } else await new Promise(r => setTimeout(r, 1)); }
  return done;
}

test('the AI plans every action, talks, takes trades, invents and judges', async () => {
  const kinds = { plan: 0, talk: 0, invent: 0, judge: 0 };
  await fakeNvidia((b, q) => {
    assert.equal(q.headers.authorization, 'Bearer test'); assert.equal(q.url, '/v1/chat/completions');
    assert.equal(b.chat_template_kwargs.enable_thinking, false);
    const [sys, usr] = b.messages.map(m => m.content);
    assert.ok(!/undefined|NaN|\[object/.test(sys + usr), usr);
    if (sys.includes('You control')) { kinds.plan++; return answer(planner(usr)); }
    if (sys.includes('laws of nature')) { kinds.judge++; return answer({ works: true, reason: 'ok', kind: 'fun', value: 50, description: 'a game' }); }
    if (sys.includes('inventive mind')) { kinds.invent++; return answer(kinds.invent % 2 ? { thought: 'hm', name: 'sharp edge knife', purpose: 'cut', process: 'strike', ingredients: { stone: 2 } } : { thought: 'fun', name: `pebble game ${kinds.invent}`, purpose: 'play', process: 'grind', ingredients: { coconut: 1, berries: 1 } }); }
    if (sys.includes('conversations')) { kinds.talk++; return answer({ talks: [...usr.matchAll(/CONVERSATION (\d+): (\w+)/g)].map(m => ({ n: +m[1], lines: [{ who: m[2], text: 'Hello <b>friend</b>' }], feeling: 3, memory: 'We talked' })) }); }
    return answer({});
  }, async base => {
    const s = new Sim({ seed: 4 }), m = new Mind(rig(base), s);
    s.chooseTask = s.instinctIdea = () => assert.fail('instinct must never act');
    assert.equal(await play(s, m, DAY * 4), DAY * 4, 'time kept moving');
    for (const [k, n] of Object.entries(kinds)) assert.ok(n > 0, `${k} never asked`);
    assert.ok(s.knows('sharp flake'));
    assert.ok(Object.keys(s.custom).length > 0, 'an original invention was accepted');
    assert.ok(s.adults().every(v => v.trade), 'everyone chose a trade');
    assert.ok(s.villagers.length >= 14, 'people looked after themselves');
    assert.ok(s.villagers.every(v => v.needs.energy > 0), 'people sleep');
    assert.ok(new Set(s.adults().map(v => v.trade)).size >= 9, 'trades are spread out');
    assert.ok(s.log.some(l => l.type === 'talk'), 'conversations reach the chronicle');
    assert.ok(kinds.plan < 15 * 4 * 12, `calls stay reasonable: ${kinds.plan}`);
  });
});

test('time stands still while the AI is slow, throttled, silent or off, then resumes', async () => {
  let mode = 'throttle', hits = 0;
  await fakeNvidia(b => {
    hits++;
    if (mode === 'throttle') return [429, 'slow down', { 'retry-after': '30' }];
    if (mode === 'nonsense') return answer({ do: ['FLY'] });
    return b.messages[0].content.includes('You control') ? answer(planner(b.messages[1].content)) : answer({});
  }, async base => {
    const ai = rig(base), s = new Sim({ seed: 4 }), m = new Mind(ai, s), t0 = s.tickNo;
    s.chooseTask = s.instinctIdea = () => assert.fail('instinct must never act');
    assert.equal(await play(s, m, 5, 150), 0); assert.equal(s.tickNo, t0);
    assert.match(ai.error, /rate limit/); assert.ok(hits <= 8, `kept hammering: ${hits}`);
    // Answers that make no sense hold time up only briefly. People then take it easy, and never do work the AI didn't choose.
    mode = 'nonsense'; ai.pauseUntil = 0;
    assert.equal(await play(s, m, 5, 3000), 5); assert.ok(s.villagers.every(v => !v.job));
    for (const v of s.villagers) { v.plan = []; v.steps = []; }
    mode = 'ok'; ai.enabled = false;
    assert.equal(await play(s, m, 5, 100), 0);
    ai.enabled = true; ai.pauseUntil = 0;
    assert.equal(await play(s, m, 100), 100);
  });
  await fakeNvidia(() => [401, 'no'], async base => {
    const ai = rig(base), s = new Sim({ seed: 4 }), m = new Mind(ai, s);
    assert.equal(await play(s, m, 5, 100), 0); assert.equal(ai.ready, false); assert.match(ai.error, /rejected/);
  });
});

test('calls stay under the per-minute limit, and time waits for it', async () => {
  let hits = 0;
  await fakeNvidia(b => { hits++; return b.messages[0].content.includes('You control') ? answer(planner(b.messages[1].content)) : answer({}); }, async base => {
    const s = new Sim({ seed: 4 }), m = new Mind(rig(base, { AI_REQUESTS_PER_MINUTE: '7' }), s);
    assert.ok(await play(s, m, DAY, 1500) < DAY);
    assert.equal(hits, 7);
  });
});
for (const seed of [21, 22]) test(`island pair ${seed}: contact, language, money, herds and saving`, () => {
  let s = new Sea({ seed });
  const goods = () => s.islands.every(i => Object.values(i.stock).every(n => n > 0 && Number.isFinite(n)));
  assert.ok(!s.islands[0].accessible('tin ore') && !s.islands[0].local('tin ore') && !s.islands[1].local('copper ore'));
  const names = s.islands.flatMap(i => i.villagers.map(v => v.name));
  assert.equal(new Set(names).size, names.length, 'nobody shares a name');
  let met = 0, coinDay = 0, needDay = 0;
  // Long enough for both to reach bronze, share some words and keep a herd, which takes some villages longer than others.
  for (let i = 0; i < DAY * 65 || (i < DAY * 125 && !(s.islands.every(i => i.knows('bronze ingot')) && Object.keys(s.islands[0].tie.words).length >= 8 && s.islands.some(i => herd(i).length > 2))); i++) {
    s.tick();
    const [a, b] = s.islands;
    if (!met && a.tie.contact) { met = a.day; assert.ok(a.boat() || b.boat(), 'contact needs a boat'); assert.ok(understanding(a, a.villagers[0]) < 0.2); }
    if (!met) assert.ok(!a.knows('bronze ingot') && !b.knows('bronze ingot'), 'bronze needs both islands');
    if (!needDay && a.tie.moneyNeeded) needDay = a.day;
    if (!coinDay && (a.knows('coin') || b.knows('coin'))) { coinDay = a.day; assert.ok(needDay, 'money only follows need'); }
    if (i % DAY === 0) assert.ok(goods());
    if (i === DAY * 40) s = Sea.load(JSON.parse(JSON.stringify(s)));
  }
  const [a, b] = s.islands;
  assert.equal(a.tie, b.tie, 'both islands share one history after loading');
  assert.ok(met && a.tie.deals.length > 3);
  assert.ok(Object.keys(a.tie.words).length >= 8);
  for (const w of Object.values(a.tie.words)) assert.match(w.word, /^[a-z]{4,5}$/);
  assert.ok(s.islands.every(i => i.knows('bronze ingot')));
  assert.ok(s.islands.some(i => herd(i).length > 2));
  for (const i of s.islands) { assert.ok(i.animals.length < 160, `herd of ${i.animals.length}`); assert.ok(i.villagers.every(v => i.walkable(v.x, v.y)), 'nobody is stranded at sea'); JSON.stringify(i.snapshot()); }
});

test('an old single-island save gains a neighbour and keeps its people', () => {
  const old = JSON.parse(JSON.stringify(new Sim({ seed: 9 })));
  delete old.animals; delete old.name; delete old.world.own; old.world.nodes = old.world.nodes.filter(n => n.type !== 'oil');
  const s = Sea.load(old, { villagers: 6 });
  assert.deepEqual(s.islands[0].villagers.map(v => v.name), old.villagers.map(v => v.name));
  for (let i = 0; i < DAY * 3; i++) s.tick();
  assert.ok(s.islands[0].animals.length > 20 && s.islands[1].villagers.length >= 5);
});

test('AI voices meetings and names the shared tongue', async () => {
  await fakeNvidia(b => {
    const [sys, usr] = b.messages.map(m => m.content);
    assert.ok(!/undefined|NaN|\[object/.test(sys + usr), usr);
    if (sys.includes('different islands')) return answer({ lines: [{ who: usr.match(/HOST: (\w+)/)[1], text: 'You. Boat. Good?' }], goodwill: 1 });
    return answer({ name: 'Takeli' });
  }, async base => {
    const s = new Sea({ seed: 21 }), [a, b] = s.islands, m = new Mind(rig(base), a), v = a.villagers[0];
    land(a, b, v, {});
    const parley = a.asks.find(q => q.type === 'parley');
    assert.ok(parley); await m.handle(parley);
    assert.ok(a.log.concat(b.log).filter(l => l.type === 'talk' && l.text.includes('You. Boat.')).length === 2, 'both islands hear it');
    for (let i = 0; i < 40 && !a.tie.tongue; i++) land(a, b, v, {});
    const naming = a.asks.find(q => q.type === 'name');
    assert.ok(naming, 'enough voyages settle a common tongue'); await m.handle(naming);
    assert.equal(a.tie.tongue.name, 'Takeli');
  });
});

test('other providers and local models work, and never see the NVIDIA key', async () => {
  const seen = [];
  await fakeNvidia((b, q) => { seen.push([b, q.headers.authorization]); return answer({ ok: 1 }); }, async base => {
    const ai = new ChatAI({ NVIDIA_API_KEY: 'secret', AI_BASE_URL: base, AI_MODEL: 'small', AI_REQUESTS_PER_MINUTE: '1' });
    assert.ok(ai.ready && ai.local && ai.name === 'Local AI');
    for (let i = 0; i < 3; i++) { assert.ok(ai.free, 'no call limit on this computer'); await ai.json('a', 'b'); }
    assert.equal(seen[0][0].model, 'small'); assert.equal(seen[0][1], undefined);
  });
  const far = new ChatAI({ NVIDIA_API_KEY: 'secret', AI_BASE_URL: 'https://ai.example/v1', AI_MODEL: 'm' });
  assert.equal(far.ready, false); assert.equal(far.error, 'No Cloud API key yet'); assert.equal(far.key, '');
  assert.equal(new ChatAI({ NVIDIA_API_KEY: 'k' }).name, 'NVIDIA');
});

test('bodies look after themselves between planned actions, then the plan carries on', () => {
  const s = new Sim({ seed: 4 }), v = s.villagers[0];
  s.aiOn = true; s.tickNo = 10 * 6; v.steps = []; v.needs.water = 30; v.needs.energy = 80; v.needs.food = 90;
  v.plan = [{ kind: 'play', text: 'play' }];
  assert.ok(!s.prepare().includes(v)); assert.match(v.doing, /drink/i); assert.equal(v.plan.length, 1, 'plan is kept');
  v.steps = []; v.needs.water = 100;
  s.prepare(); assert.equal(v.plan.length, 0, 'then it carries on');
  v.steps = []; assert.ok(s.prepare().includes(v), 'then ready to think');
  s.tickNo = 22 * 6; v.needs.energy = 40; v.plan = [{ kind: 'play', text: 'play' }];
  assert.ok(!s.prepare().includes(v)); assert.equal(v.steps.at(-1).do, 'sleep'); assert.equal(v.plan.length, 0);
});

test('a local model and the cloud share the work, and either can carry on alone', async () => {
  const seen = { cloud: {}, local: {} }; let down = '';
  const serve = who => (b, q) => {
    const [sys, usr] = b.messages.map(m => m.content), k = sys.includes('You control') ? 'plan' : sys.includes('inventive') ? 'invent' : 'other';
    if (down === who) return [429, 'busy', { 'retry-after': '30' }];
    if (who === 'local') assert.equal(q.headers.authorization, undefined);
    seen[who][k] = (seen[who][k] || 0) + 1;
    return answer(k === 'plan' ? planner(usr) : k === 'invent' ? { thought: 'hm', name: 'sharp edge knife', purpose: 'cut', process: 'strike', ingredients: { stone: 2 } } : {});
  };
  await fakeNvidia(serve('cloud'), cloud => fakeNvidia(serve('local'), async local => {
    const { ai } = new AISettings({ NVIDIA_API_KEY: 'test', NVIDIA_BASE_URL: cloud, AI_REQUESTS_PER_MINUTE: '100000', LOCAL_AI_URL: local, LOCAL_AI_MODEL: 'small' });
    const s = new Sim({ seed: 4 }), m = new Mind(ai, s);
    assert.equal(await play(s, m, DAY), DAY);
    assert.ok(seen.local.plan > 10 && seen.cloud.invent > 0, JSON.stringify(seen));
    assert.ok(!seen.local.invent && !seen.local.other, 'the small model only plans');
    for (const who of ['cloud', 'local']) {
      down = who; assert.equal(await play(s, m, 40), 40, `time moves with ${who} throttled`);
      ai.cloud.pauseUntil = ai.helper.pauseUntil = 0;
    }
    down = 'cloud'; ai.cloud.backoff = 40000; ai.cloud.pauseUntil = Date.now() + 1e5; seen.local = {};
    // Nobody has to have an idea on any one day, so allow a few.
    for (let d = 0; d < 10 && !seen.local.invent; d++) assert.equal(await play(s, m, DAY), DAY);
    assert.ok(seen.local.invent > 0, 'the Mac covers inventing while the cloud is out');
    ai.cloud.backoff = ai.cloud.pauseUntil = 0;
    down = ''; ai.enabled = false; assert.equal(await play(s, m, 5, 60), 0, 'off means off');
    ai.enabled = true; assert.equal(await play(s, m, 5), 5);
    assert.ok(ai.status().ok > 0);
  }));
});

test('after being throttled, calls resume one at a time and more slowly', async () => {
  let busy = true;
  await fakeNvidia(() => busy ? [429, 'busy'] : answer({ ok: 1 }), async base => {
    const ai = rig(base, { AI_REQUESTS_PER_MINUTE: '30' });
    await Promise.allSettled([1, 2, 3, 4].map(() => ai.json('a', 'b')));
    assert.equal(ai.pace, 21, 'one burst counts once');
    ai.pauseUntil = 0; busy = false; assert.ok(ai.free);
    const probe = ai.json('a', 'b'); assert.equal(ai.free, false, 'one test call only');
    await probe; assert.ok(ai.free && ai.pace > 21 && ai.pace < 30);
  });
});

test('everyone wakes with a plan already made, even when the AI is slow', async () => {
  await fakeNvidia(b => b.messages[0].content.includes('You control') ? answer(planner(b.messages[1].content)) : answer({}), async base => {
    const ai = rig(base, { AI_CONCURRENCY: '2' }), s = new Sim({ seed: 4 }), m = new Mind(ai, s), json = ai.json.bind(ai);
    ai.json = async (...a) => { const r = await json(...a); await new Promise(ok => setTimeout(ok, 8)); return r; };
    let woke = 0, unready = 0, asleep = new Set();
    for (let t = 0, i = 0; t < DAY * 3 && i < 60000; i++) {
      if (!m.ready()) { await new Promise(ok => setTimeout(ok, 1)); continue; }
      const h = s.hour; s.tick(); t++;
      for (const v of s.villagers) {
        const now = v.steps.some(x => x.do === 'sleep');
        if (asleep.has(v.id) && !now && h >= 5 && h < 12) { woke++; if (!v.plan?.length) unready++; }
        now ? asleep.add(v.id) : asleep.delete(v.id);
      }
    }
    assert.ok(woke > 25, `woke ${woke}`); assert.equal(unready, 0, `${unready} of ${woke} woke with no plan`);
  });
});

test('a slow local model gets shorter work: compact plans and one conversation at a time', async () => {
  let talks = 0, plans = 0;
  await fakeNvidia(b => {
    const [sys, usr] = b.messages.map(m => m.content);
    if (sys.includes('You control')) { plans++; assert.match(sys, /separated by commas/); const p = planner(usr); return answer({ ...p, do: p.do.join(', ') }); }
    if (sys.includes('conversations')) { talks++; assert.equal(usr.match(/CONVERSATION \d/g).length, 1); }
    return answer({});
  }, async base => {
    const s = new Sim({ seed: 4 }), m = new Mind(new ChatAI({ AI_BASE_URL: base, AI_MODEL: 'small' }), s);
    assert.equal(await play(s, m, DAY), DAY); assert.ok(plans > 15 && talks > 0, `${plans} ${talks}`);
  });
});

test('an island in the background needs one call a day, never two at once, and swaps back cleanly', async () => {
  const calls = { whole: 0, solo: 0, talk: 0, other: 0 }; let open = 0, most = 0; const days = [];
  await fakeNvidia(b => {
    const [sys, usr] = b.messages.map(m => m.content);
    if (sys.includes('whole survival village')) {
      calls.whole++; days.push(+usr.match(/day (\d+)/)[1]); assert.ok(!/undefined|NaN|\[object/.test(sys + usr), usr);
      const jobs = usr.match(/^J\d+/gm), lines = usr.split('EVERYONE\n')[1].split('\n'), plans = {}, trades = {};
      lines.forEach((l, i) => { const n = l.split(':')[0]; plans[n] = [jobs[i % jobs.length], jobs[(i + 1) % jobs.length], `TALK ${lines[(i + 1) % lines.length].split(':')[0]}`, 'PLAY'].join(', '); const t = l.match(/"trade": (\w+)/)?.[1]; if (t) trades[n] = t; });
      return answer({ plans, trades });
    }
    if (sys.includes('You control')) { calls.solo++; return answer(planner(usr)); }
    if (sys.includes('conversations')) { calls.talk++; return answer({ talks: [] }); }
    calls.other++; return answer({ name: 'sharp edge knife', purpose: 'cut', process: 'strike', ingredients: { stone: 2 } });
  }, async base => {
    const ai = rig(base), s = new Sim({ seed: 4 }), m = new Mind(ai, s), json = ai.json.bind(ai);
    ai.json = async (...a) => { most = Math.max(most, ++open); try { return await json(...a); } finally { open--; } };
    s.chooseTask = s.instinctIdea = () => assert.fail('instinct must never act');
    m.background = true;
    for (let t = 0, i = 0; t < DAY * 4 && i < 20000; i++) { if (m.ready()) { s.tick(); t++; } await new Promise(ok => setTimeout(ok, 1)); }
    assert.equal(calls.solo, 0); assert.equal(calls.talk, 0); assert.equal(most, 1, 'one call at a time');
    assert.ok(calls.whole >= 4 && calls.whole <= 6, `${calls.whole} island calls in 4 days: ${days}`);
    assert.ok(s.villagers.length >= 14 && s.villagers.every(v => v.needs.energy > 0));
    m.background = false;
    assert.equal(await play(s, m, DAY), DAY); assert.ok(calls.solo > 15, 'watched again: one call each');
    const json2 = JSON.parse(JSON.stringify(s)); assert.ok(json2);
  });
});

test('illness has a name and a true cause, and old saves gain one', () => {
  const s = new Sim({ seed: 4 }), v = s.villagers[0], causes = new Set();
  for (let i = 0; i < 60; i++) { v.trade = null; v.sick = false; s.fallIll(v); causes.add(v.sick.cause); assert.ok(v.sick.name && v.sick.kind); }
  assert.ok(![...causes].some(c => /cut|winter|caught/.test(c)), [...causes].join());
  assert.match(s.log.at(-1).text, /falls ill with .+, from .+\./);
  const o = s.villagers[1]; o.sick = { kind: 'cold', name: 'a bad cold', cause: 'x', day: 1 }; causes.clear();
  for (let i = 0; i < 60; i++) { v.sick = false; s.fallIll(v); causes.add(v.sick.cause); }
  assert.ok(causes.has(`caught from ${o.name}`)); assert.ok(!s.log.some(l => l.text.includes('from caught')));
  s.recover(v, 'herbal medicine', o); assert.equal(v.sick, false); assert.match(s.log.at(-1).text, /recovers from .+, treated with herbal medicine by /);
  const old = JSON.parse(JSON.stringify(s)); old.villagers[2].sick = true;
  const w = Sim.load(old).villagers[2]; assert.ok(w.sick.name && w.sick.cause);
});

test('the map can say what each resource is good for and how much is left', () => {
  const s = new Sim({ seed: 7 }), before = s.snapshot();
  const of = (snap, node, item) => snap.resources[node].find(g => g.item === item);
  assert.deepEqual(of(before, 'bush', 'berries').uses, ['eating']);
  assert.deepEqual(of(before, 'copper', 'copper ore'), { item: 'copper ore', uses: [], can: false });
  assert.deepEqual(of(before, 'rock', 'stone').uses, []);
  s.known.push('sharp flake');
  assert.deepEqual(of(s.snapshot(), 'rock', 'stone').uses, ['sharp flake']);
  assert.equal(of(s.snapshot(), 'reeds', 'plant fibre').can, true);
  const n = s.world.nodes.find(n => n.type === 'rock'); n.amount = 12.7;
  assert.deepEqual(s.snapshot().nodes.find(x => x[0] === n.id).slice(6), [12, n.max, n.regrow]);
});

test('raw flesh can poison, cooked food never does, and the village learns from it', () => {
  const s = new Sim({ seed: 6 }), v = s.villagers[0], meals = (item, n) => { let ill = 0; for (let i = 0; i < n; i++) { s.stock = { [item]: 5 }; v.sick = false; v.needs.food = 10; s.rawLesson = null; s.eat(v); if (v.sick) { ill++; assert.equal(v.sick.cause, `eating raw ${item}`); } } return ill; };
  s.known.push('campfire', 'grilled food', 'preserved food');
  assert.ok(meals('fish', 200) > 20); assert.ok(meals('meat', 200) > 20);
  for (const safe of ['fish (cooked)', 'meat (preserved)', 'berries', 'coconut']) assert.equal(meals(safe, 100), 0, safe);
  // Safe food goes first, and once bitten people leave raw flesh alone unless they're starving.
  s.stock = { fish: 5, berries: 9 }; v.sick = false; v.needs.food = 60; s.eat(v); assert.equal(s.stock.fish, 5);
  s.rawLesson = { item: 'fish', name: v.name, day: 1 };
  s.stock = { fish: 5 }; v.needs.food = 45; s.eat(v); assert.equal(s.stock.fish, 5);
  v.needs.food = 10; s.eat(v); assert.ok((s.stock.fish || 0) < 5);
  // The lesson becomes the problem inventors most often work on.
  const t = new Sim({ seed: 6 }); t.known.push('sharp flake', 'campfire', 'fishing spear', 'digging stick', 'lean-to'); t.structures.push({ id: 999, type: 'campfire', x: 1, y: 1 }); t.stock = { fish: 30, stone: 5 }; t.rawLesson = { item: 'fish', name: 'Ada', day: 1 };
  const picks = Array.from({ length: 60 }, () => t.choosePuzzle(t.villagers[0])).filter(p => p.id === 'grilled food');
  assert.ok(picks.length > 15, `${picks.length}`); assert.match(picks[0].text, /Ada fell ill from eating raw fish/);
});

test('what grows comes back, what is mined does not, and a village copes when it runs out', () => {
  const s = new Sim({ seed: 3 }), of = t => s.world.nodes.filter(n => n.type === t);
  of('rock')[0].amount = 5; of('bush')[0].amount = 0;
  s.villagers = s.villagers.slice(0, 2); for (let i = 0; i < DAY; i++) s.tick();
  assert.ok(of('rock')[0].amount <= 5); assert.ok(of('bush')[0].amount > 0);
  // Every stone gone: nobody is sent to look for it, but stores and imports still count.
  for (const n of of('rock')) n.amount = 0;
  for (let i = 0; i < DAY; i++) s.tick();
  s.stock.stone = 0; s.imports = []; s.buildBoard();
  assert.equal(s.accessible('stone'), false); assert.ok(!s.board.some(j => j.kind === 'gather' && j.item === 'stone'));
  s.stock.stone = 2; assert.equal(s.accessible('stone'), true);
  // Older saves had refilling deposits.
  const old = JSON.parse(JSON.stringify(new Sim({ seed: 3 }))), n = old.world.nodes.find(n => n.type === 'salt'); Object.assign(n, { amount: 20, max: 30, regrow: 15 });
  const m = Sim.load(old).world.nodes.find(x => x.id === n.id); assert.deepEqual([m.amount, m.max, m.regrow], [150, 160, 0]);
});

test('families claim homes together and avoid strangers', async () => {
  const { settle, residents, unwelcome, nightAtHome, unsettled } = await import('../src/homes.js');
  const s = new Sim({ seed: 8 }); s.known.push('lean-to'); s.villagers = s.villagers.filter(v => v.age >= 18).slice(0, 5); s.rel = {}; s.structures = [];
  const [a, b, c, d, e] = s.villagers; a.partner = b.id; b.partner = a.id; for (const v of s.villagers) v.house = null;
  const kid = s.addVillager({ sex: 'f', age: 4, parents: [a, b] });
  s.place('lean-to', { x: s.home.x + 1, y: s.home.y }); const first = s.structures.at(-1);
  // The family fits together; one place is left over.
  assert.ok([a, b, kid].every(v => v.house === first.id)); assert.equal(residents(s, first).length, 4); assert.ok(s.crowded > 0);
  const lodger = [c, d, e].find(v => v.house === first.id); assert.deepEqual(unwelcome(s, lodger).map(o => o.id).sort(), [a, b, kid].map(o => o.id).sort());
  const fun = (lodger.needs.fun = 50); nightAtHome(s); assert.ok(lodger.needs.fun < fun);
  // With more homes built, the lodger moves out and nobody lives with a stranger or in an overfull home.
  for (let i = 2; i < 6; i++) s.place('lean-to', { x: s.home.x + i, y: s.home.y });
  assert.notEqual(lodger.house, a.house); assert.ok([a, b, kid].every(v => v.house === a.house)); assert.equal(unsettled(s), 0); assert.equal(s.crowded, 0);
  for (const h of s.structures) assert.ok(residents(s, h).length <= 4);
  // They stay put rather than hopping about, and new couples move in together.
  const before = s.villagers.map(v => v.house).join(); settle(s); assert.equal(s.villagers.map(v => v.house).join(), before);
  c.partner = d.id; d.partner = c.id; settle(s); assert.equal(c.house, d.house);
  const old = JSON.parse(JSON.stringify(s)); delete old.crowded; for (const v of old.villagers) delete v.house;
  assert.ok(Sim.load(old).villagers.every(v => v.house != null)); assert.match(s.log.filter(l => l.type === 'home').at(-1).text, /move into a lean-to/);
});

test('surnames come from the father at marriage, pass down, and children lean to family trades', () => {
  const s = new Sim({ seed: 12 }), men = s.villagers.filter(v => v.sex === 'm' && v.age >= 18), women = s.villagers.filter(v => v.sex === 'f' && v.age >= 18);
  assert.ok(s.villagers.every(v => !v.surname));
  const wed = (a, b) => { a.attracted = [b.sex]; b.attracted = [a.sex]; a.age = b.age = 25; const x = s.bond(a, b); x.aff = 60; x.rom = 90; s.shift(a, b, 2); assert.equal(a.partner, b.id); };
  const [dad, spare] = men, [mum, other] = women; dad.trade = 'fisher'; mum.trade = 'healer'; wed(mum, dad);
  assert.equal(dad.surname, 'Fisher'); assert.equal(mum.surname, 'Fisher'); assert.match(s.log.filter(l => l.type === 'love').at(-1).text, /taking the name Fisher/);
  dad.trade = 'miner';   // a later change of trade doesn't rename the family
  const son = s.addVillager({ sex: 'm', age: 16, parents: [mum, dad] }), girl = s.addVillager({ sex: 'f', age: 16, parents: [mum, dad] });
  assert.equal(son.surname, 'Fisher'); assert.equal(girl.surname, 'Fisher');
  // A son carries the name on whatever his own trade; a daughter takes her husband's.
  son.trade = 'cook'; wed(other, son); assert.equal(other.surname, 'Fisher');
  spare.trade = 'builder'; wed(girl, spare); assert.equal(girl.surname, 'Mason');
  assert.equal(s.addVillager({ sex: 'f', age: 0, parents: [other, son] }).surname, 'Fisher');
  // A trade nobody does comes first, whatever the parents did.
  const heir = s.addVillager({ sex: 'f', age: 15, parents: [mum, dad] }), held = t => s.villagers.some(v => v.trade === t);
  for (let i = 0; i < 20; i++) assert.ok(!held(s.scoreTrades(heir)[0].trade)); s.villagers.pop();
  // Once every trade is filled and equally needed, many follow a parent, but not all.
  const open = s.tradeNeed().map(t => t.trade); for (const t of open) if (!held(t)) s.addVillager({ sex: 'f', age: 40 }).trade = t;
  let followed = 0;
  for (let i = 0; i < 40; i++) { const k = s.addVillager({ sex: 'f', age: 15, parents: [mum, dad] }); s.board = []; if (['miner', 'healer'].includes(s.scoreTrades(k)[0].trade)) followed++; s.villagers.pop(); }
  assert.ok(followed > 12 && followed < 40, `${followed}`);
  const old = JSON.parse(JSON.stringify(s)); delete old.surnames; for (const v of old.villagers) delete v.surname;
  const m = Sim.load(old); assert.equal(m.v(mum.id).surname, 'Digger'); assert.ok(m.villagers.filter(v => !v.partner && !v.parents.length).every(v => !v.surname));
});

test('a fire and a clay pot let a village boil water, which ends water fever', () => {
  const s = new Sim({ seed: 9 }), v = s.villagers[0], fevers = () => { let n = 0; for (let i = 0; i < 80; i++) { v.sick = false; v.trade = null; s.fallIll(v); if (v.sick.kind === 'water') n++; } v.sick = false; return n; };
  const can = () => s.frontier().some(r => r.id === 'boiled water');
  s.known.push('waterskin'); s.place('campfire'); s.known.push('campfire'); assert.ok(!can(), 'a waterskin cannot go on the fire');
  s.known.push('clay pot'); assert.ok(can()); s.structures = s.structures.filter(x => x.type !== 'campfire'); assert.ok(!can(), 'no fire'); s.place('campfire');
  s.stock['clay pot'] = 1; assert.ok(fevers() > 5);
  assert.equal(s.choosePuzzle && s.judge({ name: 'boil water', purpose: 'make it safe', process: 'heat', ingredients: { water: 2, 'clay pot': 1 } }, 'boiled water').recipe?.id, 'boiled water');
  s.discover(v, s.recipe('boiled water') || s.frontier().find(r => r.id === 'boiled water'), { byName: v.name, puzzle: 'boiled water' });
  assert.ok(s.boils()); assert.equal(fevers(), 0); assert.ok(!s.materials().includes('boiled water') && !s.stock['boiled water']);
  s.buildBoard(); assert.ok(!s.board.some(j => j.recipe === 'boiled water'));
  // Lose the last pot and the river is risky again.
  s.stock['clay pot'] = 0; for (const o of s.villagers) { o.gear = {}; o.inv = {}; } assert.ok(!s.boils() && fevers() > 5);
});

test('a village with pots works out boiling, whatever else it puts in, and does it when told to', async () => {
  const mk = () => { const s = new Sim({ seed: 9 }); s.known.push('campfire', 'clay pot', 'waterskin'); s.place('campfire'); s.structures.at(-1).fuel = 100; s.tickNo = 60; s.add('clay', 10); s.add('stick', 20); for (const o of s.villagers) o.gear.container = 'waterskin'; return s; };
  const s = mk(), v = s.villagers.find(v => v.age >= 18), filter = (process, ingredients) => s.judge(idea('sand filter', process, ingredients, 'to clean water'), 'boiled water');
  // No pot anywhere: the idea waits for one, and making one is wanted.
  s.buildBoard(); assert.equal(filter('heat', { water: 2, sand: 2, salt: 4 }).lacks, 'tool'); assert.ok(s.board.some(j => j.recipe === 'clay pot'));
  // One that somebody carries about will do, and heated water has boiled whatever is in it. Unheated, it has not.
  v.gear.container = 'clay pot'; assert.equal(filter('heat', { water: 2, sand: 2, salt: 4 }).recipe?.id, 'boiled water'); assert.ok(!filter('mix', { water: 2, sand: 2 }).recipe); assert.ok(!filter('heat', { sand: 2, salt: 2 }).recipe);
  // Told to boil it, the next idea is just that, even from an AI that would rather do something else.
  speak(s, 'all', 'do not boil the water'); assert.ok(!s.leads?.length); speak(s, 'all', 'you have clay pots, use them to heat water, then it is safe to drink');
  const w = s.v(s.leads[0].by), lead = leadFor(s, w, true); assert.equal(lead.target, 'boiled water');
  const bad = { name: 'berry water', purpose: 'clean water', process: 'mix', ingredients: { water: 2, berries: 2 } }, m = new Mind({ json: async () => bad }, s), ask = { vid: w.id, puzzle: { id: 'boiled water', text: 'x', lead } };
  w.job = 'invent'; await assert.rejects(m.invent(ask), e => /must be heat/.test(e.ignored)); await m.invent({ ...ask, tries: 1, ignored: 'x' });
  assert.equal(s.judge(w.idea, 'boiled water').recipe?.id, 'boiled water');
  // Once they know that heat is the way, a later hint does not make them forget it.
  const t = mk(), u = t.villagers.find(v => v.age >= 18); t.fails['boiled water'] = 3; t.stock['clay pot'] = 1;
  const fail = (process, ingredients) => t.runExperiment(u, { id: 1, by: u.id, byName: u.name, idea: idea('boiled water', process, ingredients, 'safe water'), puzzle: 'boiled water', problem: 'x' });
  fail('mix', { water: 2 }); assert.equal(t.leads[0].process, 'heat'); fail('mix', { water: 2, sand: 1, salt: 1, clay: 1 }); assert.equal(t.leads[0].process, 'heat');
});

test('nobody keeps building tents for a family that no tent can hold', async () => {
  const { settle } = await import('../src/homes.js');
  const s = new Sim({ seed: 8 }); s.known.push('lean-to'); s.villagers = s.villagers.slice(0, 2); s.structures = [];
  const [a, b] = s.villagers; a.age = b.age = 30; a.partner = b.id; b.partner = a.id; for (let i = 0; i < 5; i++) s.addVillager({ sex: 'm', age: 3, parents: [a, b] });
  for (let i = 0; i < 3; i++) s.place('lean-to', { x: s.home.x + i, y: s.home.y }); settle(s);
  assert.ok(s.villagers.every(v => v.house != null)); assert.equal(s.crowded, 0); assert.equal(s.split, false);
  s.known.push('hut', 'stone house'); settle(s); assert.equal(s.split, true, 'a bigger home would help');
});

test('goods have a place: larders, workplaces, market, and nobody carries more than they can', async () => {
  const { inventory, heft, shelf, spotOf } = await import('../src/stores.js');
  const s = new Sim({ seed: 9 }), total = () => { const t = {}; for (const x of Object.values(inventory(s))) for (const [i, n] of Object.entries(x)) t[i] = (t[i] || 0) + n; return t; };
  const smith = s.villagers[0]; s.place('lean-to'); smith.trade = 'toolmaker'; for (const v of s.villagers.slice(1)) if (v.trade === 'toolmaker') v.trade = null;
  s.known.push('sharp flake'); assert.equal(s.recipe('sharp flake').trade, 'toolmaker'); assert.equal(+shelf(s, 'sharp flake'), smith.house, 'a toolmaker keeps tools at home');
  s.stock.stone = 30; s.add('sharp flake', 2); assert.deepEqual(total(), s.stock, 'a direct change to the total is noticed');
  s.place('workshop'); const shop = s.structures.at(-1); assert.equal(s.stores[shop.id]['sharp flake'], 2, 'and moves them to the workshop'); assert.deepEqual(total(), s.stock);
  s.add('stone', -30); assert.deepEqual(total(), s.stock);
  assert.ok(s.canCarry({ age: 30, gear: {} }) > s.canCarry({ age: 8, gear: {} })); assert.ok(s.canCarry({ age: 30, gear: { carry: 'basket' } }) > s.canCarry({ age: 30, gear: {} }));
  // Weeks of ordinary life: loads stay within limits and nothing appears or vanishes between places.
  let homeCooked = 0, carried = 0;
  for (let i = 0; i < DAY * 30; i++) {
    s.tick();
    for (const v of s.villagers) { if (/^Cooking at (home|the fire)/.test(v.doing)) homeCooked++; const w = heft({ ...v.bag, ...v.load }); if (w) carried++; if (!v.steps.some(x => ['sail', 'barter', 'unload', 'gather'].includes(x.do)) && v.age > 6) assert.ok(w <= Math.max(2, s.canCarry(v) + 12), `${v.name} carries ${w}`); }
    if (i % 100 === 0) assert.deepEqual(total(), s.stock);
  }
  assert.ok(homeCooked > 0 && carried > 0); assert.ok(s.villagers.length >= 15);
  const back = Sim.load(JSON.parse(JSON.stringify(s))); assert.deepEqual(back.stores, s.stores);
  const old = JSON.parse(JSON.stringify(s)); delete old.stores; const m = Sim.load(old); inventory(m); assert.ok(Object.keys(m.stores).length > 1, 'old saves are sorted into places');
});

test('people swap spare food at the market', async () => {
  const { swapChoice, market } = await import('../src/stores.js');
  const s = new Sim({ seed: 9 }); s.place('lean-to'); s.place('market'); const v = s.villagers.find(v => v.house != null), m = market(s);
  s.add('berries', 9, v.house); s.add('coconut', 6, m.id); assert.equal(swapChoice(s, v).get, 'coconut');
  s.buildBoard(); const job = s.board.find(j => j.kind === 'swap'); assert.ok(job && s.startJob(v, job));
  for (let i = 0; i < 200 && v.steps.length; i++) { v.needs.food = v.needs.water = v.needs.energy = 90; while (v.steps[0]) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); else break; } }
  assert.ok(s.stores[v.house].coconut > 0 && s.stores[m.id].berries > 0); assert.equal(s.stock.berries, 9); assert.equal(s.stock.coconut, 6);
});

test('no two people share a full name, and old numbered names become plain', async () => {
  const s = new Sea({ seed: 5, villagers: 6 }), a = s.islands[0], [mum, dad] = a.villagers, { called } = await import('../src/family.js');
  mum.surname = dad.surname = 'Fisher'; for (let i = 0; i < 90; i++) a.addVillager({ sex: i % 2 ? 'm' : 'f', age: 1, parents: [mum, dad] });
  const full = a.villagers.map(v => `${v.name} ${v.surname}`); assert.equal(new Set(full).size, full.length); assert.ok(!full.some(n => / I+ /.test(n)));
  const o = JSON.parse(JSON.stringify(new Sea({ seed: 5, villagers: 6 }))), [x, y] = o.islands[0].villagers;
  Object.assign(x, { name: 'Cora', surname: 'Cook' }); Object.assign(y, { name: 'Cora II', surname: 'Farmer', sex: 'f' }); o.islands[0].log.push({ id: 1, tick: 1, day: 1, type: 'birth', text: 'Cora II is born.', who: [y.id] });
  const save = JSON.stringify(o), m = Sea.load(JSON.parse(save)).islands[0]; assert.equal(m.v(y.id).name, 'Cora'); assert.equal(called(m, m.v(y.id)), 'Cora Farmer'); assert.equal(m.log.at(-1).text, 'Cora is born.');
  const again = JSON.parse(save); again.islands[0].villagers[1].surname = 'Cook'; const n = Sea.load(again).islands[0].v(y.id).name; assert.ok(n !== 'Cora' && !/ I/.test(n));
});

test('everyone with a home sleeps in it, even when given a new one at night', async () => {
  const { homeOf, inside } = await import('../src/homes.js');
  const s = new Sim({ seed: 9 }), out = new Map(); let slept = 0;
  for (let i = 0; i < DAY * 25; i++) {
    s.tick();
    for (const v of s.villagers) {
      const h = homeOf(s, v); if (!h || v.steps[0]?.do !== 'sleep') { out.delete(v.id); continue; }
      slept++;
      if (inside(s, v) === h.id) out.delete(v.id);
      else { out.set(v.id, (out.get(v.id) || 0) + 1); assert.ok(out.get(v.id) < 2, `${v.name} gets up and goes to the new home at once`); }
    }
  }
  assert.ok(slept > 1000);
});

test('buildings nobody needs are taken down and everything in them returns to stock', async () => {
  const { unneeded, empties } = await import('../src/homes.js');
  const s = new Sim({ seed: 9, maxVillagers: 15 }); s.known.push('lean-to'); for (let i = 0; i < 18; i++) s.place('lean-to');
  const b = unneeded(s)[0], v = s.villagers[0]; assert.ok(b && !s.villagers.some(v => v.house === b.id)); b.made = { stick: 8, cordage: 3 }; s.add('salt', 3, b.id);
  s.buildBoard(); const job = s.board.find(j => j.place === b.id); assert.ok(job && s.startJob(v, job)); assert.ok(!s.startJob(s.villagers[1], job), 'one person per building');
  for (let i = 0; i < 400 && v.steps.length; i++) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); }
  assert.ok(!s.structures.includes(b)); assert.deepEqual([s.stock.stick, s.stock.cordage, s.stock.salt], [8, 3, 3]);
  // Left to themselves they tidy up, keep spares, and don't start building the same homes again.
  for (let i = 0; i < DAY * 20; i++) s.tick();
  // Something can become spare at any moment, but it is dealt with inside a day.
  for (let i = 0; i < DAY && unneeded(s).length; i++) s.tick();
  assert.equal(unneeded(s).length, 0); assert.ok(empties(s).length >= 1 && s.homes() >= s.villagers.length); assert.ok(s.villagers.every(v => v.house != null));
  assert.ok(s.log.filter(l => / builds a lean-to/.test(l.text)).length <= 2, 'no building and demolishing in circles');
  const plots = () => s.structures.filter(x => x.type === 'garden plot'); for (let i = 0; i < 9; i++) s.place('garden plot'); const p = unneeded(s).find(x => x.type === 'garden plot'); s.dismantle(v, p);
  assert.ok(!plots().includes(p) && s.snapshot().nodes.filter(n => n[5]).length === plots().length);
});

test('busy routes get a road, which is quicker to walk, and unused roads grow over', async () => {
  const { planRoads, isRoad } = await import('../src/roads.js');
  const s = new Sim({ seed: 9 }), v = s.villagers[0]; s.known.push('lean-to'); s.structures = []; s.place('lean-to', s.dryNear(s.home.x + 9, s.home.y)); const h = s.structures[0], far = () => { v.x = s.home.x; v.y = s.home.y; };
  const walk = () => { far(); s.start(v, 'x'); s.goTo(v, h.x, h.y); let n = 0; while (v.steps.length) { n++; if (s.runStep(v, v.steps[0])) v.steps.shift(); } return n; };
  planRoads(s); assert.equal(s.roadPlan, null); const slow = walk(); for (let i = 0; i < 12; i++) walk();
  planRoads(s); assert.ok(s.roadPlan, 'a dozen trips earn a road'); s.buildBoard(); const job = s.board.find(j => j.kind === 'road'); assert.match(job.text, /home|lean-to|village centre/);
  for (let i = 0; i < 9 && s.roadPlan; i++) { assert.ok(s.startJob(v, job)); assert.ok(!s.startJob(s.villagers[1], job)); for (let k = 0; k < 300 && v.steps.length; k++) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); } s.finish(v); }
  assert.equal(s.roadPlan, null); assert.match(s.log.at(-1).text, /finishes a road between/); assert.ok(isRoad(s, h.x, h.y) && s.snapshot().roads.length > 5);
  assert.ok(walk() < slow, 'the road is quicker'); assert.deepEqual(Sim.load(JSON.parse(JSON.stringify(s))).roads, s.roads);
  s.trips = {}; for (let i = 0; i < 40; i++) planRoads(s); assert.equal(Object.keys(s.roads).length, 0);
});

test('a closed trade says what it is waiting for', () => {
  const s = new Sim({ seed: 9 }), why = () => s.snapshot().closed;
  assert.match(why().herder, /animal pen/); assert.match(why().trader, /market/); assert.match(why().hunter, /weapon/); assert.match(why().fisher, /catch fish/); assert.match(why().cook, /cook/);
  for (const [t, w] of Object.entries(why())) { assert.ok(!s.tradeOpen(t) && w.length > 20); assert.ok(!/undefined/.test(w)); }
  s.known.push('market'); assert.match(why().trader, /builder can/); s.place('market'); assert.ok(!why().trader);
});

test('it is warm in summer and cold in winter, and work, walls, fire and clothes all keep people warm', async () => {
  const { temperature, comfort } = await import('../src/climate.js');
  const s = new Sim({ seed: 9 }), v = s.villagers[0], at = (day, hour) => { s.tickNo = (day - 1) * DAY + hour * 6; return temperature(s); };
  for (let y = 0; y < 5; y++) { const [sp, su, au, wi] = [2, 5, 8, 11].map(d => at(y * 12 + d, 14)); assert.ok(su > sp && su > au && wi < sp && wi < au, `${[sp, su, au, wi]}`); assert.ok(at(y * 12 + 5, 14) > at(y * 12 + 5, 3)); }
  let last = at(1, 0); for (let t = 1; t < DAY * 8; t++) { s.tickNo = t; const n = temperature(s); assert.ok(Math.abs(n - last) < 1 || t === 1, 'no sudden jumps'); last = n; }
  assert.deepEqual([1, 3, 4, 9, 10, 12, 13].map(d => (at(d, 1), s.season)), ['Spring', 'Spring', 'Summer', 'Autumn', 'Winter', 'Winter', 'Spring']); at(12, 9); assert.equal(s.year, 1); at(13, 9); assert.equal(s.year, 2);
  at(11, 14); s.structures = []; s.place('lean-to', s.dryNear(s.home.x + 12, s.home.y)); const h = s.structures[0]; v.house = h.id; v.x = s.home.x; v.y = s.home.y; v.gear = {}; v.steps = [{ do: 'play' }];
  const bare = feels(s, v); v.steps = [{ do: 'gather' }]; assert.ok(feels(s, v) > bare, 'work'); v.steps = [{ do: 'play' }];
  v.gear.clothing = 'hide clothes'; const hides = feels(s, v); assert.ok(hides > bare, 'clothes'); v.gear.clothing = 'woven clothes'; assert.ok(feels(s, v) > hides, 'better clothes'); v.gear = {};
  s.place('campfire', { x: v.x + 1, y: v.y }); assert.ok(feels(s, v) > bare, 'fire'); s.structures.pop(); v.x = h.x; v.y = h.y; assert.ok(feels(s, v) > bare, 'walls');
  assert.equal(comfort(30), 100); assert.equal(comfort(-20), 0);
  // Somebody cold goes to warm up without being told, and it works.
  v.x = s.home.x; v.y = s.home.y; v.needs = { food: 90, water: 90, energy: 90, social: 90, fun: 90, warmth: 10 }; at(8, 12); s.place('campfire', { x: v.x + 5, y: v.y });
  assert.ok(s.selfCare(v)); assert.match(v.doing, /Warming up/); for (let i = 0; i < 20; i++) s.tick(); assert.ok(v.needs.warmth > 25, `${v.needs.warmth}`);
  assert.equal(typeof s.snapshot().temp, 'number'); const old = JSON.parse(JSON.stringify(s)); delete old.villagers[0].needs.warmth; assert.equal(Sim.load(old).villagers[0].needs.warmth, 80);
});

test('wading is slow and risky, and a bridge where people cross makes it easy', async () => {
  const { planBridge, risk } = await import('../src/river.js'), { T, idx, W } = await import('../src/world.js');
  const s = new Sim({ seed: 9 }), v = s.villagers[0]; v.age = 30; v.ride = null;
  // A straight river cuts the land in two around the village, with no way round.
  s.world.tiles.fill(T.GRASS); const rx = s.home.x + 4; for (let y = 0; y < 50; y++) s.world.tiles[idx(rx, y)] = T.RIVER;
  s.world.nodes = s.world.nodes.filter(n => n.type !== 'spring'); s.structures = [];
  const y = s.home.y, cross = (r = 0.99) => { s.r = () => r; v.x = rx - 3; v.y = y; Object.assign(v.needs, { warmth: 80, energy: 80 }); v.health = 100; s.start(v, 'x'); v.bag = { stone: 4 }; s.goTo(v, rx + 3, y); let n = 0; while (v.steps.length && n < 99) { n++; if (s.runStep(v, v.steps[0])) v.steps.shift(); } assert.deepEqual([v.x, v.y], [rx + 3, y]); return n; };
  const slow = cross(); assert.ok(v.needs.warmth < 80 && v.needs.energy < 80); assert.deepEqual(v.bag, { stone: 4 });
  cross(0); assert.deepEqual(v.bag, { stone: 2 }); assert.ok(v.health < 100); assert.match(s.log.at(-1).text, /knocks .* over and carries off 2 stone/);
  v.health = 5; assert.ok(risk(s, { ...v, age: 8 }) > risk(s, v) && risk(s, { ...v, ride: 'horse' }) < risk(s, v));
  // The river is worth walking round, and what lies over it counts as further away.
  s.world.nodes.push({ id: 9001, type: 'palm', x: rx + 1, y, amount: 9, max: 9, regrow: 0 }, { id: 9002, type: 'palm', x: rx - 6, y, amount: 9, max: 9, regrow: 0 }); s.world.nodes = s.world.nodes.filter(n => n.type !== 'palm' || n.id > 9000); v.x = rx - 1; v.y = y; assert.equal(s.nearestNode(v, ['palm']).id, 9002);
  for (let i = 0; i < 4; i++) cross(); planBridge(s); assert.deepEqual(s.bridgePlan.tiles, [[rx, y]]);
  s.buildBoard(); assert.ok(!s.board.some(j => j.recipe === 'bridge'), 'nobody knows how yet');
  s.known.push('bridge', 'stone axe', 'cordage'); for (const [i, n] of [['stone axe', 2], ['log', 9], ['cordage', 9]]) s.add(i, n); s.buildBoard();
  const job = s.board.find(j => j.recipe === 'bridge'); assert.equal(job.text, 'Build a bridge over the river'); v.bag = {}; s.finish(v); const logs = s.stock.log; assert.ok(s.startJob(v, job)); assert.equal(s.stock.log, logs - 3);
  for (let k = 0; k < 400 && v.steps.length; k++) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); }
  assert.equal(s.bridges.length, 1); assert.equal(s.snapshot().bridges.length, 1); assert.ok(cross(0) < slow); assert.deepEqual(v.bag, { stone: 4 }); assert.equal(v.needs.warmth, 80);
  assert.equal(Sim.load(JSON.parse(JSON.stringify(s))).bridges.length, 1);
  const old = JSON.parse(JSON.stringify(s)); delete old.bridges; delete old.fords; assert.deepEqual(Sim.load(old).bridges, []);
});

test('on short rivers people cross the river, not the sea at its mouth, and that earns a bridge', async () => {
  const { planBridge, inSea } = await import('../src/river.js'), { T, idx } = await import('../src/world.js');
  const s = new Sim({ seed: 371082583 }), v = s.villagers[0], rivers = s.world.tiles.flatMap((t, i) => t === T.RIVER ? [[i % 72, Math.floor(i / 72)]] : []); s.r = () => 0.99; v.ride = null;
  let sea = 0, waded = 0;
  for (const [x, y] of rivers) if (s.dry(x - 3, y) && s.dry(x + 3, y)) for (let k = 0; k < 2; k++) { v.x = x - 3; v.y = y; s.start(v, 'x'); s.goTo(v, x + 3, y); while (v.steps.length) { if (s.runStep(v, v.steps[0])) v.steps.shift(); if (inSea(s, v.x, v.y)) sea++; if (s.world.tiles[idx(v.x, v.y)] === T.RIVER) waded++; } }
  assert.equal(sea, 0); assert.ok(waded > 0); planBridge(s); assert.ok(Object.keys(s.fords).length); assert.ok(Object.values(s.fords).every(f => f.ends.every(e => s.dry(...e))));
  // Fishers still wade out to a shoal.
  const f = s.world.nodes.find(n => n.type === 'shoal'); s.start(v, 'x'); s.goTo(v, f.x, f.y); while (v.steps.length) if (s.runStep(v, v.steps[0])) v.steps.shift(); assert.deepEqual([v.x, v.y], [f.x, f.y]); assert.ok(s.snapshot().villagers[0].wading);
});

test('people in the river stop at the bank to drink, and shelter is the first worry', () => {
  const s = new Sim({ seed: 9 }), v = s.villagers[0], w = s.world.nodes.find(n => n.type === 'spring');
  s.start(v, 'x'); s.goTo(v, w.x, w.y); while (v.steps.length) if (s.runStep(v, v.steps[0])) v.steps.shift();
  assert.ok(!s.snapshot().villagers[0].wading && Math.hypot(v.x - w.x, v.y - w.y) < 2);
  s.known.push('campfire'); s.add('stick', 20); s.add('stone', 9); let cut = 0;   // fire comes before even this
  for (let i = 0; i < 40; i++) if (s.choosePuzzle(v).id === 'sharp flake') cut++; assert.ok(cut > 28, `cutting ${cut}`);
  s.known.push('sharp flake'); s.add('sharp flake', 4); s._local = null; let roof = 0; for (let i = 0; i < 40; i++) if (s.choosePuzzle(v).id === 'lean-to') roof++; assert.ok(roof > 28, `shelter ${roof}`);
});

test('sleeping in the open is uncomfortable, a home and a bed are not', () => {
  const s = new Sim({ seed: 9 }), v = s.villagers[0]; v.age = 30; s.tickNo = 144 * 4; s.known.push('lean-to', 'reed bed', 'stone house');
  const night = (setup) => { s.structures = []; v.house = null; setup(); v.needs.comfort = 50; v.needs.warmth = 80; const h = s.structures[0]; if (h) { v.house = h.id; v.x = h.x; v.y = h.y; } else { v.x = s.home.x; v.y = s.home.y; } v.steps = [{ do: 'sleep', t: 50, bed: h?.id }]; for (let i = 0; i < 48; i++) ease(s, v, true); return v.needs.comfort; };
  const open = night(() => {}), roof = night(() => s.place('lean-to')), both = night(() => { s.place('lean-to'); s.structures[0].bed = 'reed bed'; }), house = night(() => s.place('stone house'));
  assert.ok(open < 30 && roof > 60 && both > roof && house > roof, [open, roof, both, house].join());
  v.needs.comfort = 80; const quick = s.speed(v, 'builder'); v.needs.comfort = 10; assert.ok(s.speed(v, 'builder') < quick);
  assert.ok(s.snapshot().villagers[0].needs.comfort === 10); const old = JSON.parse(JSON.stringify(s)); delete old.villagers[0].needs.comfort; assert.equal(Sim.load(old).villagers[0].needs.comfort, 60);
});

test('high ground is slow without a road, and people go round it when they can', async () => {
  const { T, idx, findPath } = await import('../src/world.js'), s = new Sim({ seed: 9 }), v = s.villagers[0]; v.age = 30; v.ride = null; s.structures = []; s.trips = {};
  const walk = t => { s.world.tiles.fill(t); v.x = 10; v.y = 10; s.start(v, 'x'); s.goTo(v, 30, 10); let n = 0; while (v.steps.length) { n++; if (s.runStep(v, v.steps[0])) v.steps.shift(); } assert.deepEqual([v.x, v.y], [30, 10]); return n; };
  const grass = walk(T.GRASS), hill = walk(T.HILL), top = walk(T.MOUNTAIN); assert.ok(grass < hill && hill < top && top <= grass * 2 + 1, [grass, hill, top].join());
  for (let x = 10; x <= 30; x++) s.roads[idx(x, 10)] = 8; assert.ok(walk(T.MOUNTAIN) < grass, 'a road makes it easy'); s.roads = {};
  // A small mountain is walked round.
  s.world.tiles.fill(T.GRASS); for (let x = 18; x < 23; x++) for (let y = 8; y < 13; y++) s.world.tiles[idx(x, y)] = T.MOUNTAIN;
  assert.ok(findPath(s.world.tiles, 10, 10, 30, 10, {}).every(([x, y]) => s.world.tiles[idx(x, y)] === T.GRASS));
});

test('new roads branch off old ones, and nearby roads are joined', async () => {
  const { T, idx, findPath } = await import('../src/world.js'), { planRoads } = await import('../src/roads.js');
  const s = new Sim({ seed: 9 }), t = s.world.tiles; t.fill(T.GRASS); s.structures = []; s.trips = {}; s.roads = {};
  for (let x = 10; x <= 30; x++) s.roads[idx(x, 10)] = 8;
  // Somewhere below the far end of the road: most of the way there is shared.
  const p = findPath(t, 10, 10, 28, 13, s.roads), fresh = p.filter(([x, y]) => !s.roads[idx(x, y)]); assert.ok(fresh.length <= 3, `${fresh.length} new tiles`);
  // A second road that stops four tiles short.
  for (let y = 14; y <= 20; y++) s.roads[idx(20, y)] = 8;
  planRoads(s); assert.ok(s.roadPlan?.join); s.buildBoard(); const v = s.villagers[0], job = s.board.find(j => j.kind === 'road'); assert.equal(job.text, 'Join two roads together');
  assert.ok(s.startJob(v, job)); for (let k = 0; k < 400 && v.steps.length; k++) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); }
  assert.match(s.log.at(-1).text, /joins two roads together/); planRoads(s); assert.equal(s.roadPlan, null, 'one network now');
  // Never across open water.
  s.roads = {}; for (let y = 0; y < 50; y++) t[idx(20, y)] = T.RIVER; for (let x = 10; x < 19; x++) s.roads[idx(x, 10)] = 8; for (let x = 22; x < 30; x++) s.roads[idx(x, 10)] = 8;
  planRoads(s); assert.equal(s.roadPlan, null); s.bridges = [{ id: 1, tiles: [[20, 10]], ends: [[19, 10], [21, 10]] }]; planRoads(s); assert.ok(s.roadPlan?.join);
  s.roads[idx(21, 10)] = s.roads[idx(19, 10)] = 8; planRoads(s); assert.equal(s.roadPlan, null, 'a bridge already joins its two banks');
});

test('nobody dies waiting for an idea that never comes', () => {
  const s = new Sim({ seed: 9 }), v = s.villagers[0]; v.age = 30; s.aiOn = true; s.lastIdea = -999;
  Object.assign(v.needs, { food: 90, water: 90, energy: 90 }); v.gear.container = null; assert.ok(s.startJob(v, { kind: 'invent', key: 'invent', text: 'Ponder a new invention' }));
  // The AI never answers. Everybody else is kept busy, and self-care runs as usual.
  for (let i = 0; i < 144 * 3; i++) { for (const o of s.villagers) { if (o !== v) { Object.assign(o.needs, { food: 90, water: 90, energy: 90 }); if (!o.steps.length) o.steps = [{ do: 'play', t: 50 }]; } } if (!v.steps.length) { v.plan = [{ kind: 'job', job: 'invent', def: { kind: 'invent' }, text: 'Ponder a new invention' }]; s.prepare(); if (!v.steps.length) v.steps = [{ do: 'play', t: 3 }]; } s.tick(); assert.ok(s.villagers.includes(v), `died on tick ${i}`); assert.ok(v.needs.water > 5, `water ${v.needs.water} on tick ${i}`); }
});

test('food is raw, cooked, preserved or rotten', () => {
  const s = new Sim({ seed: 11 }), v = s.villagers.find(v => v.age > 20), run = r => { s.stores = {}; s.stock = {}; s.add('fish', 6); s.add('salt', 2); v.steps = []; v.bag = {}; assert.ok(s.startJob(v, { kind: 'craft', recipe: r, key: 'c', text: `Make ${r}` })); const st = v.steps.find(x => x.do === 'craft'); v.steps = []; s.deliver = (_, g) => { for (const i in g) s.add(i, g[i]); }; s.runStep(v, { ...st, t: 0 }); return s.stock; };
  s.known.push('campfire', 'grilled food', 'preserved food'); s.place('campfire');
  assert.equal(run('grilled food')['fish (cooked)'], 2); assert.equal(run('preserved food')['fish (preserved)'], 2); assert.equal(s.stock['preserved food'], undefined);
  assert.deepEqual([s.info('fish (cooked)').food > s.info('fish').food, !!s.info('fish (rotten)').food], [true, false]);
  // Raw goes off fastest, then cooked, and preserved food keeps.
  s.stores = {}; s.stock = {}; for (const i of ['fish', 'fish (cooked)', 'fish (preserved)']) s.add(i, 100);
  s.tickNo = 90; s.structures = s.structures.filter(b => b.type === 'campfire'); s.nightly();
  assert.ok(s.stock.fish < s.stock['fish (cooked)'] && s.stock['fish (cooked)'] < s.stock['fish (preserved)'], JSON.stringify(s.stock)); assert.ok(s.stock['fish (rotten)'] > 30 && s.stats.rotted > 30);
  for (const [i, n] of Object.entries(s.stock)) assert.equal(Object.values(s.stores).reduce((a, b) => a + (b[i] || 0), 0), n, i);
  // Rotten food is left alone until there is nothing else and hunger is desperate, and then it often makes people ill.
  s.stores = {}; s.stock = {}; s.add('fish (rotten)', 9); v.needs.food = 30; s.eat(v); assert.equal(s.stock['fish (rotten)'], 9);
  let ill = 0; for (let i = 0; i < 60; i++) { s.stock = {}; s.stores = {}; s.add('fish (rotten)', 5); v.sick = false; v.needs.food = 3; s.eat(v); if (v.sick) { ill++; assert.equal(v.sick.cause, 'eating rotten fish'); } } assert.ok(ill > 15, `${ill}`); assert.ok(!s.rawLesson);
  const old = JSON.parse(JSON.stringify(s)); old.stock = { 'grilled food': 4 }; old.stores = { pile: { 'grilled food': 4 } }; const w = Sim.load(old); assert.equal(w.stock['fish (cooked)'], 4); assert.equal(w.stores.pile['fish (cooked)'], 4);
});

test('a sharp flake is enough to hunt with, and a spear is better', () => {
  const s = new Sim({ seed: 4 }), v = s.villagers.find(v => v.age > 20), go = () => { v.steps = []; for (const a of s.animals) a.held = 0; return s.startJob(v, { kind: 'gather', item: 'meat', key: 'g', text: 'Gather meat' }) && v.steps.find(x => x.do === 'gather'); };
  assert.equal(s.accessible('meat'), false); s.known.push('sharp flake'); s.add('sharp flake', 1); assert.ok(s.accessible('meat'));
  const crude = go(); assert.ok(crude); assert.ok(v.inv['sharp flake']);
  s.known.push('hunting spear'); s.add('hunting spear', 1); const good = go(); assert.ok(v.inv['hunting spear'], 'the spear replaces the flake'); assert.ok(good.n > crude.n);
});

test('a home is called after the family living in it', () => {
  const s = new Sim({ seed: 5 }); s.place('lean-to'); const h = s.structures.at(-1), [a, b, c, d] = s.villagers; for (const v of s.villagers) { v.house = null; v.surname = null; }
  const called = () => s.snapshot().structures.find(x => x.id === h.id).called;
  a.house = b.house = h.id; assert.equal(called(), '', 'nobody there has a surname yet');
  a.surname = b.surname = 'Smith'; assert.equal(called(), 'Smith Home');
  c.house = h.id; assert.equal(called(), 'Smith Home'); c.surname = 'Mason'; assert.equal(called(), 'Smith and Mason Home');
  a.house = b.house = null; assert.equal(called(), 'Mason Home');
});

test('rotten food is used as bait, and what is left is burned', () => {
  const s = new Sim({ seed: 12 }), v = s.villagers.find(v => v.age > 20), total = () => Object.entries(s.stock).filter(([i]) => /rotten/.test(i)).reduce((a, [, n]) => a + n, 0);
  s.known.push('fishing spear'); s.add('fishing spear', 1);
  const fish = () => { v.steps = []; assert.ok(s.startJob(v, { kind: 'gather', item: 'fish', key: 'g', text: 'Gather fish' })); return v.steps.find(x => x.do === 'gather').n; };
  const plain = fish(); s.add('meat (rotten)', 20); assert.ok(fish() > plain); assert.equal(total(), 19); assert.match(v.doing, /meat as bait/); s.finish(v);
  s.buildBoard(); assert.ok(!s.board.some(j => j.kind === 'burn'), 'no fire to burn it on');
  s.place('campfire'); s.buildBoard(); const job = s.board.find(j => j.kind === 'burn'); assert.ok(job);
  assert.ok(s.startJob(v, job)); const left = total(); assert.ok(left < 19);
  s.cancel(v); assert.equal(total(), 19, 'nothing is lost if they are interrupted');
  v.steps = []; assert.ok(s.startJob(v, job)); const n = 19 - total(); s.runStep(v, { ...v.steps.at(-1), t: 0 }); assert.equal(s.stats.burned, n); assert.equal(total(), 19 - n);
  // A little is always kept back as bait.
  s.stock = { 'fish (rotten)': 4 }; s.stores = {}; s.buildBoard(); assert.ok(!s.board.some(j => j.kind === 'burn')); assert.equal(s.startJob(v, job), false);
});

test('an item can say what it is and only the uses that have been discovered', () => {
  const s = new Sim({ seed: 13 }); s.stock = { stick: 5, fish: 4, 'fish (rotten)': 3, 'sharp flake': 2 }; s.stores = {};
  const g = i => s.snapshot().goods[i];
  assert.deepEqual(g('stick').makes, []); assert.match(g('fish').facts.find(f => f[0] === 'Collected with')[1], /nothing yet/); assert.deepEqual(g('fish (rotten)').uses, []);
  s.known.push('sharp flake', 'campfire', 'fishing spear', 'grilled food'); s.place('campfire');
  assert.deepEqual(g('stick').makes, ['campfire', 'fishing spear']); assert.ok(g('fish').uses.includes('eating') && g('fish').makes.includes('grilled food'));
  assert.ok(g('fish (rotten)').uses.some(u => /bait/.test(u)) && g('fish (rotten)').uses.some(u => /burning/.test(u)));
  assert.ok(g('sharp flake').uses.includes('cutting') && g('sharp flake').helps.includes('fishing spear')); assert.ok(g('campfire').helps.includes('grilled food'));
  for (const [i, x] of Object.entries(s.snapshot().goods)) { assert.ok(x.desc, i); assert.doesNotMatch(JSON.stringify(x), /undefined|NaN/); }
});

test('plentiful and useless things are not stockpiled, and thinkers look for a use', () => {
  const s = new Sim({ seed: 14 }), job = i => { s.buildBoard(); return s.board.find(j => j.key === `gather:${i}`); };
  s.known.push('sharp flake', 'campfire', 'bronze knife'); s.stock = { stone: 1, latex: 0, stick: 30, berries: 200, coconut: 200 }; s.stores = {}; for (const v of s.villagers) v.inv = { 'sharp flake': 1, 'bronze knife': 1 };
  assert.ok(job('stone').prio > job('latex').prio, 'latex has no use yet'); s.stock.latex = 5; assert.equal(job('latex'), undefined, 'a sample is enough');
  const low = job('stone').prio; s.stock.stone = 8; assert.ok(job('stone').prio < low, 'less urgent as the pile grows'); s.stock.stone = 12; assert.equal(job('stone'), undefined);
  // A plan made earlier is dropped once there's plenty.
  const v = s.villagers.find(v => v.age > 20); v.steps = []; const old = { kind: 'job', job: 'gather:stone', def: { kind: 'gather', item: 'stone', key: 'gather:stone', trade: 'miner', text: 'Gather stone' }, text: 'Gather stone' };
  assert.equal(s.act(v, old), true); assert.equal(v.steps.length, 0); s.stock.stone = 2; s.board = []; s.act(v, old); assert.ok(v.steps.length);
  // A useless pile becomes something to think about.
  s.stock.bone = 40; const about = () => Array.from({ length: 80 }, () => s.choosePuzzle(v)).filter(p => /40 bone/.test(p.text)).length;
  s.known.push('lean-to', 'cordage', 'digging stick'); s.aiOn = true; assert.ok(about() > 8, `${about()}`); assert.match(JSON.stringify(s.snapshot().goods.bone.facts), /looking for a use/);
});

test('the first proper tool for a job counts, whatever problem it was meant for', () => {
  const s = new Sim({ seed: 15 }), v = s.villagers[0], e = { id: 1, puzzle: 'campfire', byName: v.name, idea: { name: 'bone spear', purpose: 'hunt animals', process: 'bind', ingredients: { hide: 1, bone: 1 } } };
  s.known.push('sharp flake'); assert.ok(s.toolUses('campfire').includes('hunt'));
  s.discoverCustom(v, e, { kind: 'tool', cap: 'hunt', value: 60, description: 'a bone-tipped spear' }); assert.ok(s.knows('bone spear')); assert.equal(s.recipe('bone spear').caps.hunt, 1); assert.equal(s.toolsFor('hunt')[0].id, 'bone spear');
  // If the judge names no real use, a clear name still tells what it's for; nonsense still fails.
  s.discoverCustom(v, { ...e, idea: { ...e.idea, name: 'bone hatchet' } }, { kind: 'tool', cap: 'none', value: 60 }); assert.equal(s.recipe('bone hatchet').caps.chop, 1);
  s.discoverCustom(v, { ...e, idea: { ...e.idea, name: 'bone wobbler' } }, { kind: 'tool', cap: 'none', value: 60 }); assert.ok(!s.knows('bone wobbler'));
  const old = JSON.parse(JSON.stringify(s)); old.fails = { campfire: 1 }; old.notes = [{ day: 1, puzzle: 'campfire', text: 'bind hide + bone for "bone spear": it holds together, but does nothing our other tools cannot' }];
  const w = Sim.load(old); assert.equal(w.notes.length, 0); assert.equal(w.fails.campfire, 0);
});

test('problems are noticed, worked on and solved', () => {
  const s = new Sim({ seed: 16 }), v = s.villagers.find(v => v.age > 20), get = k => s.snapshot().problems.find(p => p.key === k), look = () => { s.tickNo = Math.ceil((s.tickNo + 1) / 6) * 6 - 1; s.tick(); };
  look(); assert.match(get('shelter').text, /sleep in the open/); assert.equal(get('raw'), undefined, 'nothing has happened yet');
  s.poison(v, 'fish', { kind: 'stomach', name: 'food poisoning', cause: 'eating raw fish', day: 1 }); s.stock.bone = 30; look();
  assert.match(get('raw').text, new RegExp(`${v.name} fell ill`)); assert.match(get('idle:bone').title, /Find a use for bone/); assert.ok(get('medicine'));
  assert.doesNotMatch(JSON.stringify(s.snapshot().problems), /lean-to|grilled/, 'the answer is never given away');
  s.fails.campfire = 1; assert.equal(get('raw').tries, 1, 'fire is the first step to cooking'); s.known.push('campfire'); assert.equal(get('raw').tries, 0);
  s.fails['lean-to'] = 2; s.pending.push({ id: 1, byName: v.name, idea: { name: 'leaf roof', process: 'build', ingredients: { stick: 2 } }, puzzle: 'lean-to', problem: 'x', busy: 0, tick: s.tickNo });
  assert.equal(get('shelter').ideas[0].name, 'leaf roof'); assert.equal(get('shelter').tries, 2);
  s.discover(v, s.recipe('lean-to'), { byName: v.name, puzzle: 'lean-to', idea: { ingredients: {} } }); assert.deepEqual([get('shelter').solved.by, get('shelter').solved.who], ['lean-to', v.name]);
  // Something already solved never becomes a problem, and a pile that is used up is forgotten.
  s.stock.bone = 0; s.stores = {}; look(); assert.equal(get('idle:bone'), undefined);
  const w = Sim.load(JSON.parse(JSON.stringify(s))); assert.ok(w.snapshot().problems.some(p => p.key === 'raw')); delete w.problems; assert.deepEqual(w.snapshot().problems.filter(p => !p.live), []);
});

test('no two unrelated families share a surname', () => {
  const sea = new Sea({ seed: 17 }), [a, b] = sea.islands, couples = [];
  for (const s of [a, b, a, b, a]) { const m = s.villagers.find(v => v.sex === 'm' && !v.partner), f = s.villagers.find(v => v.sex === 'f' && !v.partner); m.trade = 'forager'; m.partner = f.id; f.partner = m.id; marry(s, m, f); assert.equal(m.surname, f.surname); couples.push(m.surname); }
  assert.equal(couples[0], 'Gatherer'); assert.equal(new Set(couples).size, 5, couples.join());
  // Names never clash with first names, or run out.
  const firsts = new Set(Object.values(NAMES).flat()), all = Object.values(SURNAMES).flat(); assert.ok(all.every(n => !firsts.has(n))); assert.equal(new Set(all).size, all.length);
  const many = new Sim({ seed: 18, villagers: 60 }), men = many.villagers.filter(v => v.sex === 'm'), women = many.villagers.filter(v => v.sex === 'f'), got = men.slice(0, women.length).map((m, i) => { m.trade = 'cook'; return marry(many, m, women[i]); }); assert.equal(new Set(got).size, got.length);
  // Older saves are put right: the first family keeps the name, and a child goes with its parents.
  const [m1, f1, m2, f2] = [0, 1].flatMap(i => { const m = a.villagers.filter(v => v.sex === 'm')[i], f = a.villagers.filter(v => v.sex === 'f')[i]; m.partner = f.id; f.partner = m.id; m.trade = 'forager'; m.surname = f.surname = 'Gatherer'; return [m, f]; });
  for (const v of [...a.villagers, ...b.villagers]) if (![m1, f1, m2, f2].includes(v)) v.surname = v.partner = null;
  const kid = a.addVillager({ sex: 'f', age: 1, parents: [f2, m2] }); assert.equal(kid.surname, 'Gatherer');
  a.log.push({ id: 1, tick: 5, day: 1, type: 'love', text: 'x become partners, taking the name Gatherer.', who: [m1.id, f1.id] }, { id: 2, tick: 9, day: 1, type: 'love', text: 'y become partners, taking the name Gatherer.', who: [m2.id, f2.id] });
  const n = Sea.load(JSON.parse(JSON.stringify(sea))).islands[0], name = v => n.v(v.id).surname;
  assert.equal(name(m1), 'Gatherer'); assert.equal(name(f1), 'Gatherer'); assert.equal(name(m2), 'Berry'); assert.equal(name(f2), 'Berry'); assert.equal(name(kid), 'Berry');
  assert.match(n.log.find(l => l.id === 2 && l.type === 'love').text, /the name Berry/); assert.match(n.log.find(l => l.id === 1 && l.type === 'love').text, /the name Gatherer/);
});

test('shaping counts as carving, and a carrying frame is for carrying', () => {
  const s = new Sim({ seed: 19 }), v = s.villagers[0]; s.known.push('sharp flake'); s.add('sharp flake', 1);
  assert.equal(s.judge(idea('digging stick', 'shape', { stick: 1, stone: 1 }), 'digging stick').recipe?.id, 'digging stick');
  assert.ok(!s.judge(idea('fire drill set', 'shape', { stick: 4, stone: 1 }), 'campfire').recipe, 'fire still has to be rubbed');
  const e = { puzzle: 'basket', byName: v.name, idea: { name: 'carrier frame', purpose: 'carry more goods', process: 'bind', ingredients: { stick: 2, 'plant fibre': 4 } } };
  s.discoverCustom(v, e, { kind: 'tool', cap: 'none', value: 60 }); assert.equal(s.recipe('carrier frame').kind, 'carry'); assert.ok(s.recipe('carrier frame').value >= 1);
  const old = JSON.parse(JSON.stringify(s)); old.fails = { basket: 1, campfire: 1, 'digging stick': 1 };
  old.notes = [['basket', 'bind stick + plant fibre for "carrier frame": it holds together, but is no use for any work we do'], ['campfire', 'shape stick + stone for "fire drill set": the right materials, but the wrong way of working them'], ['digging stick', 'shape stick + stone for "digging stick": the right materials, but the wrong way of working them']].map(([puzzle, text]) => ({ day: 1, puzzle, text }));
  const w = Sim.load(old); assert.deepEqual(w.notes.map(n => n.puzzle), ['campfire']); assert.deepEqual(w.fails, { basket: 0, campfire: 1, 'digging stick': 0 });
});

test('problems that touch more people come first', () => {
  const s = new Sim({ seed: 20 }), [a, b, c] = s.villagers, look = () => { s.tickNo = Math.ceil((s.tickNo + 1) / 6) * 6 - 1; s.tick(); }, get = k => s.snapshot().problems.find(p => p.key === k), cook = Object.values(RECIPES).find(r => r.makes === 'cooked');
  const ill = v => v.sick = { kind: 'stomach', name: 'food poisoning', cause: 'eating raw fish', day: 1 };
  ill(a); look(); assert.equal(get('raw').affects, 1); assert.equal(get('shelter').affects, s.villagers.length); const few = wanted(s, cook, 1);
  assert.equal(get('shelter').priority, 'Critical'); assert.equal(get('raw').priority, 'Normal');
  ill(b); ill(c); for (const v of s.villagers.slice(3, 8)) ill(v); look(); assert.equal(get('raw').priority, 'High'); for (const v of s.villagers.slice(3, 8)) { v.sick = false; delete s.problems.find(p => p.key === 'raw').folk[v.id]; } look(); assert.equal(get('raw').affects, 3); assert.ok(wanted(s, cook, 1) > few); assert.ok(wanted(s, s.recipe('lean-to'), 1) > wanted(s, cook, 1));
  for (const v of [a, b, c]) v.sick = false; s.tickNo += DAY * 4; assert.equal(get('raw').affects, 0, 'it wears off'); assert.equal(get('raw').priority, 'Low');
});

test('villagers choose a leader, who guides them and keeps working', () => {
  const s = new Sim({ seed: 21 }), adults = s.villagers.filter(v => v.age >= 18), v = adults[3]; assert.ok(adults.length >= 7);
  assert.match(s.snapshot().closed.leader, /choose a leader/); election(s); assert.equal(leader(s), null, 'too soon');
  for (const o of s.villagers) { o.trade ||= 'forager'; if (o !== v) s.bond(o, v).aff = 80; } v.trade = 'thinker';
  s.tickNo = DAY * 3; election(s); assert.equal(leader(s), v); assert.equal(v.craft, 'thinker'); assert.ok(s.led.votes >= adults.length - 2); assert.equal(s.snapshot().closed.leader, undefined);
  assert.ok(!s.tradeNeed().some(t => t.trade === 'leader') && !s.scoreTrades(adults[0]).some(t => t.trade === 'leader'), 'nobody can simply take it up');
  // What the leader asks for weighs more.
  const look = () => { s.tickNo = Math.ceil((s.tickNo + 1) / 6) * 6 - 1; s.tick(); }; look(); const home = s.recipe('lean-to'), before = wanted(s, home, 1); assert.ok(setFocus(s, 'shelter', 'We need roofs.')); assert.ok(wanted(s, home, 1) > before); assert.ok(!setFocus(s, 'nonsense'));
  // A round lifts people up and heals quarrels, and other work goes on.
  for (const o of s.villagers) { o.steps = []; o.job = null; o.x = s.home.x; o.y = s.home.y; } const low = adults.find(o => o !== v), foe = s.villagers.find(o => o !== v && o !== low); low.needs.social = low.needs.fun = 0; s.bond(low, foe).aff = -40;
  s.led.round = -999; s.buildBoard(); const job = s.board.find(j => j.kind === 'lead'); assert.ok(job && s.mayWork(v, job) && !s.mayWork(low, job)); assert.ok(s.startJob(v, job));
  for (let i = 0; i < 300 && v.steps.length; i++) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); } assert.ok(low.needs.social >= 8); assert.ok(s.bond(low, foe).aff > -40); s.finish(v);
  s.buildBoard(); assert.ok(!s.board.some(j => j.kind === 'lead'), 'only a small part of the day');
  // A year on they vote again, and the old leader goes back to their trade. The dead are replaced.
  const w = adults[5]; for (const o of s.villagers) { if (o !== v) s.bond(o, v).aff = -20; if (o !== w) s.bond(o, w).aff = 90; } election(s); assert.equal(leader(s), v); s.tickNo += DAY * 12; election(s); assert.equal(leader(s), w); assert.equal(v.trade, 'thinker'); assert.equal(v.craft, null);
  const n = Sim.load(JSON.parse(JSON.stringify(s))); assert.equal(leader(n).id, w.id); assert.equal(n.led.since, s.day); s.die(w, 'old age'); election(s); assert.ok(leader(s) && leader(s) !== w);
  const old = JSON.parse(JSON.stringify(new Sim({ seed: 3 }))); delete old.led; delete old.focus; for (const o of old.villagers) delete o.skills.leader; const m = Sim.load(old); assert.ok(m.villagers.every(o => o.skills.leader > 0)); for (let i = 0; i < DAY * 4; i++) m.tick(); assert.ok(leader(m) && m.focus);
});

test('the AI leader decides what comes first', async () => {
  const bills = ['L1', 'none', 'Always leave the river before dark.', 'P3'];
  await fakeNvidia(b => {
    const [sys, usr] = b.messages.map(m => m.content); assert.ok(!/undefined|NaN|\[object/.test(sys + usr), usr);
    return /leader of a survival village/.test(sys) ? answer({ focus: 'P2', say: 'Follow me.', law: bills.shift(), end: 'none' }) : answer({});
  }, async base => {
    const s = new Sim({ seed: 22 }); s.tick(); s.place('lean-to'); for (const v of s.villagers.slice(0, 15)) v.house = s.structures.at(-1).id; const mind = new Mind(rig(base), s); for (const v of s.villagers) v.trade ||= 'forager'; s.tickNo = DAY * 4 - 9; election(s); assert.ok(leader(s));
    const want = agenda(s)[1].key; await mind.lead(); assert.equal(s.focus.key, want); assert.equal(s.focus.say, 'Follow me.'); assert.match(mind.scene(), new RegExp(`${leader(s).name} leads the village and asks`));
    assert.equal(s.laws.length, 1); assert.ok(s.laws[0].key); await mind.lead(); assert.equal(s.laws.length, 1); await mind.lead(); assert.equal(s.laws[1].text, 'Always leave the river before dark'); assert.equal(s.laws[1].key, null); assert.match(mind.scene(), /laws: .*leave the river before dark/); await mind.lead(); assert.equal(s.laws.length, 2, 'a stray code is no law');
    guide(s); assert.equal(s.asks.filter(a => a.type === 'lead').length, 1); guide(s); assert.equal(s.asks.filter(a => a.type === 'lead').length, 1);
  });
});

test('AI settings switch Local and Cloud, and keep each key with its own service', async () => {
  const set = new AISettings({ NVIDIA_API_KEY: 'nv-secret', LOCAL_AI_MODEL: 'small' });
  assert.ok(set.ai.cloud && set.ai.helper, 'both on, as .env says');
  set.apply(set.check({ cloudOn: false })); assert.ok(set.ai.local && set.ai.ready);
  set.apply(set.check({ localOn: false })); assert.equal(set.ai.ready, false); assert.ok(set.status().off);
  set.apply(set.check({ cloudOn: true, cloudModel: 'big' })); assert.equal(set.ai.model, 'big'); assert.equal(set.ai.key, 'nv-secret');
  const away = { cloudUrl: 'https://ai.example/v1/', cloudModel: 'm' };
  assert.throws(() => set.check(away), /Paste a key/); assert.equal(set.ai.name, 'NVIDIA', 'a refused change alters nothing');
  set.apply(set.check({ ...away, cloudKey: ' ex-secret ' }));
  assert.equal(set.ai.base, 'https://ai.example/v1'); assert.equal(set.ai.key, 'ex-secret');
  assert.ok(!/secret/.test(JSON.stringify([set.shown(), set.status()])), 'keys never reach the page');
  assert.throws(() => set.check({ localOn: true, localModel: 'x', localUrl: 'https://ai.example/v1' }), /this computer/);
  assert.throws(() => set.check({ cloudKey: 'two words' }), /spaces/);
  const again = new AISettings({ NVIDIA_API_KEY: 'nv-secret' }, JSON.parse(JSON.stringify({ values: set.values, keys: set.keys })));
  assert.equal(again.ai.key, 'ex-secret'); assert.equal(again.ai.model, 'm');
  assert.ok(!JSON.stringify(again.keys).includes('nv-secret'), 'a key from .env is not copied');
  const mine = new AISettings({ NVIDIA_API_KEY: 'nv-secret', AI_BASE_URL: 'http://localhost:11434/v1', AI_MODEL: 'small' });
  assert.ok(mine.ai.local && !mine.values.cloudOn);
});

test('changing the model keeps the count of recent calls', async () => {
  await fakeNvidia(() => answer({ ok: 1 }), async base => {
    const set = new AISettings({ NVIDIA_API_KEY: 'k', NVIDIA_BASE_URL: base });
    await set.ai.json('a', 'b'); set.apply(set.check({ cloudModel: 'other' }));
    assert.equal(set.ai.model, 'other'); assert.equal(set.ai.sent.length, 1); assert.equal(set.ai.status().ok, 1);
  });
});

test('laws change how people live, and end when they are no longer needed', () => {
  const s = new Sim({ seed: 23 }), [v, a, b] = s.villagers.filter(v => v.age >= 18); s.tick();
  assert.ok(!makeLaw(s, 'raw'), 'only a leader makes laws'); v.trade = 'leader'; s.led = { since: 1 };
  s.rawLesson = { item: 'fish', name: a.name, day: 1 }; a.needs.food = 20; assert.ok(s.edible(a, 'fish')); assert.ok(makeLaw(s, 'raw')); assert.ok(!s.edible(a, 'fish')); a.needs.food = 5; assert.ok(s.edible(a, 'fish'), 'nobody starves for a law'); assert.ok(!makeLaw(s, 'raw'), 'not twice');
  s.buildBoard(); const job = s.board.find(j => s.mayWork(b, j)); b.sick = { name: 'a cold', kind: 'cold', cause: 'x', day: 1 }; assert.ok(s.mayWork(b, job)); makeLaw(s, 'ill'); assert.ok(!s.mayWork(b, job)); b.sick = false;
  s.bond(a, b).aff = -40; settleQuarrels(s); assert.equal(s.bond(a, b).aff, -40); makeLaw(s, 'peace'); settleQuarrels(s); assert.equal(s.bond(a, b).aff, -36);
  makeLaw(s, 'evening'); a.needs.social = 10; gather(s); assert.equal(a.needs.social, 24); assert.ok(makeLaw(s, 'Always share a song at the fire')); assert.ok(!makeLaw(s, 'share'), 'five at most');
  const n = Sim.load(JSON.parse(JSON.stringify(s))); assert.equal(n.laws.length, 5); assert.equal(n.snapshot().laws.length, 5); assert.ok(dropLaw(s, s.laws[4])); assert.equal(s.laws.length, 4);
  // Without an AI, need decides.
  s.laws = []; s.rawLesson = null; s.spoilt = 0; for (const o of s.villagers) { o.sick = false; o.needs.food = o.needs.social = o.needs.fun = 90; } s.rel = {}; settleLaws(s); assert.equal(s.laws.length, 0);
  a.sick = b.sick = { name: 'a cold', kind: 'cold', cause: 'x', day: 1 }; settleLaws(s); assert.deepEqual(s.laws.map(l => l.key), ['ill']); a.sick = b.sick = false; s.tickNo += DAY * 7; settleLaws(s); assert.equal(s.laws.length, 0);
});

test('needed work says who is on it and who plans to be', () => {
  const s = new Sim({ seed: 24 }), [a, b] = s.villagers.filter(v => v.age >= 18); s.tick(); s.buildBoard(); const key = s.board[0].key, row = () => s.snapshot().board[0];
  for (const v of s.villagers) { v.job = null; v.plan = []; } assert.deepEqual([row().on, row().next], [[], []]);
  assert.ok(['Critical', 'High', 'Normal', 'Low'].includes(row().priority)); const order = s.snapshot().board.map(j => ['Critical', 'High', 'Normal', 'Low'].indexOf(j.priority)); assert.deepEqual(order, [...order].sort((x, y) => x - y));
  a.job = key; b.plan = [{ kind: 'job', job: key, text: 'x' }]; assert.deepEqual([row().on, row().next], [[a.id], [b.id]]); assert.ok(TRADES[row().trade]);
  assert.deepEqual(s.snapshot().villagers.find(v => v.id === b.id).queue, [{ text: 'x', by: 'logic' }]);
});

test('an unusable plan never stops time for good', async () => {
  assert.deepEqual(extractJSON('{"plans": {"Ann": "J1, PLAY", "Bo": "J2, RE'), { plans: { Ann: 'J1, PLAY' } }, 'a cut-off answer keeps what was finished');
  assert.deepEqual(extractJSON('x {"a": [1, {"b": 2}, 3'), { a: [1, { b: 2 }] }); assert.equal(extractJSON('{"a": "never'), null);
  let asked = '';
  await fakeNvidia(b => { asked = b.messages.map(m => m.content).join(); return [200, { choices: [{ message: { content: 'sorry, no plan today' } }] }]; }, async base => {
    const s = new Sim({ seed: 25 }), ai = rig(base), m = new Mind(ai, s), [v, mum] = s.villagers; for (const o of s.villagers) { o.trade ||= 'forager'; if (o !== v) { o.plan = Array.from({ length: 60 }, () => ({ kind: 'rest', text: 'rest' })); } }
    let n = 0; for (let i = 0; i < 4000 && n < 20; i++) { ai.pauseUntil = 0; if (m.ready()) { s.tick(); n++; } else await new Promise(r => setTimeout(r, 1)); }
    assert.equal(n, 20); assert.ok(asked.length > 0, 'it did ask');
    // A newborn is never a reason to wait.
    for (const o of s.villagers) o.plan = Array.from({ length: 60 }, () => ({ kind: 'rest', text: 'rest' })); const c = s.addVillager({ sex: 'f', age: 0, parents: [mum, v] });
    m.ready(); assert.ok(!m.waiting.includes(c)); assert.ok(c.plan.length || c.steps.length);
  });
});

test('a problem beyond the village waits, and leaders ask for something they can do', () => {
  const s = new Sim({ seed: 26 }), v = s.villagers.find(v => v.age >= 18), get = k => s.snapshot().problems.find(p => p.key === k), look = () => { s.tickNo = Math.ceil((s.tickNo + 1) / 6) * 6 - 1; s.tick(); };
  v.trade = 'leader'; s.led = { since: 1 }; s.bridgePlan = { tiles: [], ends: [[1, 1], [2, 2]] }; for (const o of s.villagers) o.soaked = s.tickNo; look();
  assert.ok(get('river').affects > 5); assert.equal(get('river').beyond, true); assert.equal(get('river').priority, 'Low'); assert.ok(!get('shelter').beyond);
  assert.ok(!agenda(s).some(c => c.key === 'river')); assert.ok(!setFocus(s, 'river')); s.focus = { key: 'river', title: 'x', by: v.name }; look(); assert.equal(s.focus, null, 'an older wish is dropped');
  s.known.push('cordage', 'stone axe'); s.bridgePlan = { tiles: [], ends: [[1, 1], [2, 2]] }; assert.ok(s.frontier().some(r => r.id === 'bridge')); assert.equal(get('river').beyond, false); assert.ok(agenda(s).some(c => c.key === 'river'));
  // With a fire but no pot, working out a pot is the way to safe water.
  v.sick = { name: 'water fever', kind: 'water', cause: 'x', day: 1 }; s.known.push('sharp flake', 'digging stick', 'campfire'); s.place('campfire'); look(); assert.equal(get('fever').beyond, false); assert.ok(wanted(s, s.recipe('clay pot'), 1) > 1);
});

test('only things made for the work count as tools', () => {
  const s = new Sim({ seed: 27 }), v = s.villagers.find(v => v.age >= 18), make = (name, purpose, cap) => { s.discoverCustom(v, { puzzle: 'stone axe', idea: { name, purpose, process: 'bind', ingredients: { stick: 2, stone: 2 } } }, { kind: 'tool', cap, value: 60 }); return s.recipe(name); };
  assert.equal(make('clay chimney', 'lets smoke out of the lean-to', 'chop').kind, 'home'); assert.ok(!make('mud lump', 'is round', 'chop')); assert.equal(s.toolsFor('chop').length, 0);
  assert.equal(make('stone wedge', 'splits and fells trees', 'chop').caps.chop, 1); assert.ok(!make('bone hatchet', 'a handy thing', 'dig'), 'a second axe no better than the first'); s.known = s.known.filter(k => k !== 'stone wedge');
  assert.equal(make('bone hatchet', 'a handy thing', 'dig').caps.chop, 1, 'the name says more than the judge'); s.known.push('stone wedge');
  // An older save with a chimney for an axe is put right; real axes and other tools are left alone.
  s.custom['clay chimney'] = { ...s.custom['stone wedge'], id: 'clay chimney', desc: 'clay vent for smoke' }; s.known.push('clay chimney'); s.stock['clay chimney'] = 2;
  s.custom['smoke pipe'] = { ...s.custom['stone wedge'], id: 'smoke pipe', desc: 'x', caps: { cut: 1 } }; s.known.push('smoke pipe');
  const old = Sim.load(JSON.parse(JSON.stringify(s))); assert.deepEqual(old.toolsFor('chop').map(r => r.id).sort(), ['bone hatchet', 'stone wedge']); assert.equal(old.recipe('clay chimney').kind, 'home'); assert.equal(old.stock['clay chimney'], 2); assert.equal(old.recipe('smoke pipe').kind, 'home');
  for (let i = 0; i < DAY; i++) old.tick(); old.snapshot();
});

test('the night shows how many sleepers have a plan and who is making one', () => {
  const s = new Sim({ seed: 5 }), m = new Mind(new ChatAI({}), s), [a, b, c, ...rest] = s.villagers;
  for (const v of rest) { v.steps = []; v.plan = []; }
  for (const v of [a, b, c]) { v.steps = [{ do: 'sleep', t: 100 }]; v.plan = []; }
  a.plan = [{ kind: 'rest', text: 'rest' }]; b.thinking = true; rest[0].thinking = true;
  const z = m.sleepers();
  assert.equal(z.done, 1); assert.equal(z.total, 3); assert.deepEqual(z.thinking, [b], 'people who are awake are not counted');
});

test('the night stops once for everybody, not again and again for a few', async () => {
  await fakeNvidia(b => b.messages[0].content.includes('You control') ? answer(planner(b.messages[1].content)) : answer({}), async base => {
    const ai = rig(base, { AI_CONCURRENCY: '8' }), s = new Sim({ seed: 4 }), m = new Mind(ai, s), json = ai.json.bind(ai);
    ai.json = async (...a) => { const r = await json(...a); await new Promise(ok => setTimeout(ok, 120)); return r; };
    const stops = {}; let was = false, together = 0;
    for (let t = 0, i = 0; t < DAY * 3 && i < 60000; i++) {
      const go = m.ready(), night = Math.floor((s.tickNo + 36) / DAY);
      if (m.dreaming) { together = Math.max(together, m.sleepers().thinking.length); if (!was) stops[night] = (stops[night] || 0) + 1; }
      was = m.dreaming;
      if (!go) { await new Promise(ok => setTimeout(ok, 1)); continue; }
      s.tick(); t++;
    }
    assert.ok(Object.keys(stops).length >= 2, 'the nights were held'); assert.ok(Object.values(stops).every(n => n === 1), `stops per night: ${JSON.stringify(stops)}`);
    assert.ok(together >= 4, `${together} planned at once`);
  });
});

test('a village with a fire and a cookhouse or grill cooks its raw food', () => {
  const s = new Sim({ seed: 28 }), v = s.villagers.find(v => v.age >= 18); v.trade = 'cook'; const learn = id => s.discover(v, s.recipe(id), { idea: { ingredients: {} } });
  learn('cookhouse'); assert.ok(s.knows('grilled food')); assert.equal(s.discoveries['grilled food'].by, v.name); assert.equal(s.log.filter(l => /starts cooking/.test(l.text)).length, 1);
  s.stock.meat = 40; s.stock.stick = 20; s.buildBoard(); assert.ok(s.board.some(j => j.key === 'craft:grilled food'));
  for (let i = 0; i < DAY; i++) s.tick(); assert.ok(s.stats.produced?.['grilled food'] > 0 || Object.keys(s.stock).some(k => /cooked/.test(k)) || s.villagers.some(v => Object.keys({ ...v.inv, ...v.bag }).some(k => /cooked/.test(k))), 'it gets cooked');
  // A grill is no use before there is a fire, and an older save is put right.
  const b = new Sim({ seed: 29 }); b.custom['meat grill'] = { id: 'meat grill', custom: true, kind: 'material', needs: [], process: 'bind', desc: 'x', words: '', trade: 'crafter', era: 0, qty: 1 }; b.known.push('meat grill'); b.graspObvious(); assert.ok(!b.knows('grilled food'));
  b.known.push('campfire'); b.place('campfire'); assert.ok(Sim.load(JSON.parse(JSON.stringify(b))).knows('grilled food'));
});

test('water says whether it has been boiled', () => {
  const s = new Sim({ seed: 30 }), v = s.villagers.find(v => v.age >= 18), sip = () => { v.steps = []; v.needs.water = 20; s.act(v, { kind: 'drink' }); return v.doing; };
  assert.equal(sip(), 'Fetching water (unboiled) to drink'); assert.equal(s.snapshot().boils, false); v.flask = 1; assert.equal(sip(), 'Drinking water (unboiled)');
  s.stock.water = 2; assert.match(JSON.stringify(s.snapshot().goods.water.facts), /water fever/);
  s.known.push('campfire', 'clay pot', 'boiled water'); s.place('campfire'); s.stock['clay pot'] = 1;
  assert.equal(sip(), 'Fetching water (boiled) to drink'); assert.equal(s.snapshot().boils, true); assert.match(JSON.stringify(s.snapshot().goods.water.facts), /boils it/);
});

test('a hungry village with grain works towards bread, and every trouble gets a turn', () => {
  const s = new Sim({ seed: 31 }), v = s.villagers.find(v => v.age >= 18), odds = () => { const c = {}; for (let i = 0; i < 300; i++) { const t = s.choosePuzzle(v); c[t.id] = (c[t.id] || 0) + 1; } return c; };
  s.known.push('sharp flake', 'digging stick', 'lean-to', 'campfire', 'clay pot', 'grilled food', 'preserved food'); s.place('campfire'); s.place('lean-to'); s.stock['sharp flake'] = 2; s.stock['wild grain'] = 12; s.foodDays = 1; s.aiOn = true;
  s.log.push({ type: 'sick', text: 'Someone has water fever', tick: 0, ids: [] });
  assert.ok((odds().flour || 0) > 20, 'flour is thought of'); s.known.push('flour'); assert.ok((odds().bread || 0) > 20, 'then bread');
  const before = odds()['boiled water'] || 0; s.tried = { 'boiled water': s.tickNo }; assert.ok((odds()['boiled water'] || 0) < before / 2, 'a problem just tried steps back');
  // Whatever they call it, boiling a pot to clean water is boiled water. A jar for carrying water is not.
  const make = (name, purpose, kind) => s.discoverCustom(v, { byName: v.name, puzzle: 'boiled water', idea: { name, purpose, process: 'heat', ingredients: { 'clay pot': 1, stick: 2 } } }, { kind, value: 60, description: purpose });
  make('water jar', 'holds water from the river', 'carry'); assert.ok(!s.knows('boiled water')); make('water purifier', 'clay pot boiled water', 'medicine'); assert.ok(s.knows('boiled water'));
  // One way to clean water is enough: other ones are nothing new, waiting ones are dropped, and other uses of water are untouched.
  const idea = (name, purpose, ingredients = { 'clay pot': 1, stone: 3 }) => ({ name, purpose, process: 'heat', ingredients });
  for (const i of [idea('herbal water still', 'gives clean drinks'), idea('sand filter', 'filters river water')]) assert.equal(s.judge(i, 'free').known, 'boiled water');
  assert.notEqual(s.judge(idea('big jar', 'keeps clean water at home'), 'free').known, 'boiled water'); assert.equal(s.judge({ ...idea('herbal water', 'eases sickness', { herbs: 2, water: 1 }), process: 'mix' }, 'herbal medicine').recipe?.id, 'herbal medicine');
  s.pending = [{ puzzle: 'free', idea: idea('water purifier two', 'boils water') }, { puzzle: 'free', idea: idea('big jar', 'keeps things') }]; s.graspObvious(); assert.equal(s.pending.length, 1); assert.ok(!odds()['boiled water']);
});

test('island originals count as a real thing or meet a need, and say what they do', () => {
  const s = new Sim({ seed: 32 }), v = s.villagers.find(v => v.age >= 18), make = (name, purpose, verdict) => { s.discoverCustom(v, { byName: v.name, puzzle: 'flour', idea: { name, purpose, process: 'bind', ingredients: { stone: 2, stick: 1 } } }, { value: 60, description: purpose, ...verdict }); return s.knows(name) && s.recipe(name); };
  s.known.push('sharp flake', 'campfire', 'lean-to'); s.place('campfire'); s.place('lean-to');
  let r = make('grinding stone', 'crushes grain', { kind: 'tool', cap: 'none', same: 'none' }); assert.equal(r.as, 'flour'); assert.ok(s.knows('flour')); assert.ok(!s.stock['grinding stone']); assert.match(effects(s, 'grinding stone')[0], /3x Wild grain.* -> 2x Flour/);
  assert.ok(!make('quern', 'crushes grain', { kind: 'tool', same: 'flour' }), 'nothing new'); assert.match(s.notes.at(-1).text, /already know/);
  r = make('sleeping nest', 'soft place to lie', { kind: 'bed', same: 'reed bed' }); assert.equal(r.as, 'reed bed'); assert.ok(s.knows('reed bed'));
  assert.ok(!make('rock lump', 'sits there', { kind: 'material', same: 'none' }), 'useless things are not discoveries');
  r = make('clay chimney', 'lets smoke out', { kind: 'tool', cap: 'chop', same: 'none' }); assert.equal(r.kind, 'home'); assert.match(effects(s, 'clay chimney').join(), /Comfort an hour at home/);
  // A chimney is fitted to a home and lets the family cook there. Without one, they use the fire.
  s.known.push('grilled food'); const h = s.structures.find(x => x.type === 'lean-to'), cook = () => { s.finish(v); s.stores[h.id] = { fish: 4 }; s.stock.fish = 4; s.add('stick', 9); assert.ok(s.cookAtHome(v)); const d = v.doing; s.finish(v); return d; }; s.stores ||= {}; v.house = h.id;
  s.buildBoard(); assert.equal(h.vent, 'clay chimney'); assert.ok(!s.stock['clay chimney']); assert.equal(cosy(s, h), r.value); assert.equal(cook(), 'Cooking at home');
  delete h.vent; s.buildBoard(); assert.equal(cosy(s, h), 0); assert.equal(cook(), 'Cooking at the fire');
  const all = s.structures; s.structures = all.filter(x => x.type !== 'campfire'); s.place('kiln'); s.finish(v); s.stores[h.id] = { fish: 4 }; s.stock.fish = 4; s.add('stick', 9); assert.equal(s.cookAtHome(v), false, 'no chimney and no fire, no cooking'); s.buildBoard(); assert.ok(s.board.some(j => j.key === 'craft:campfire' || j.key === 'gather:stick' && j.prio > 3), 'somebody is asked to see to a fire'); s.structures = all; assert.match(effects(s, 'clay chimney').join(), /cook inside their own home/);
  r = make('stone rattle', 'shaken for fun', { kind: 'fun' }); assert.deepEqual(effects(s, 'stone rattle').slice(1), [`+${r.value} Fun each time someone plays`]);
  assert.match(effects(s, 'meat (cooked)').join(), /\+46 Food/); assert.match(effects(s, 'hide clothes').join(), /\+29 Warmth when worn/); assert.match(effects(s, 'fish').join(), /Health/);
  // Another way to do the same job has to be a good deal better.
  assert.ok(!make('bone clapper', 'shaken for fun', { kind: 'fun', value: 65 })); assert.match(s.notes.at(-1).text, /hardly better than stone rattle/); assert.ok(make('grand drum', 'played by all', { kind: 'fun', value: 100 }));
  assert.ok(make('bone hatchet', 'chops trees', { kind: 'tool', cap: 'chop' })); assert.ok(!make('stone cleaver', 'chops trees', { kind: 'tool', cap: 'chop' }));
  const k = s.snapshot().known.find(k => k.id === 'grinding stone'); assert.equal(k.as, 'flour'); assert.ok(k.effects.length); for (const id of Object.keys(RECIPES)) effects(s, id);
  // Older saves: goods made under another name become the real ones.
  s.known.push('digging stick');   // so that they can reach clay
  const old = JSON.parse(JSON.stringify(s)), base = { custom: true, era: 0, process: 'bind', needs: [{ any: ['clay'], qty: 5 }], qty: 1, heat: 0, words: '', why: '', trade: 'crafter' };
  old.custom['clay water jar'] = { ...base, id: 'clay water jar', desc: 'Water container', kind: 'carry', value: 1 }; old.known.push('clay water jar'); old.villagers[0].gear.carry = 'clay water jar'; old.villagers[1].job = 'craft:clay water jar';
  old.custom['clay water purifier'] = { ...base, id: 'clay water purifier', desc: 'cleans water', kind: 'tool', caps: { boil: 1 } }; old.known.push('clay water purifier', 'clay pot');
  const t = Sim.load(old); assert.equal(t.custom['clay water jar'].as, 'clay pot'); assert.equal(t.custom['clay water purifier'].as, 'boiled water'); assert.ok(t.knows('clay pot')); assert.ok(t.stock['clay pot'] >= 1); assert.ok(!t.villagers[0].gear.carry && !t.villagers[1].job);
  for (let i = 0; i < DAY; i++) t.tick(); assert.ok(t.villagers.every(v => Object.values(v.needs).every(Number.isFinite)));
});

test('an idea that would do nothing new is dropped at once, before anything is gathered', async () => {
  let idea = {}, verdict = {}, judged = 0;
  await fakeNvidia(b => { const t = b.messages[0].content; if (t.includes('laws of nature')) { judged++; return answer(verdict); } return answer(idea); }, async base => {
    const s = new Sim({ seed: 33 }), ai = rig(base), m = new Mind(ai, s), v = s.villagers.find(v => v.age >= 18), puzzle = { id: 'free', text: 'What could we make?' }; s.aiOn = true;
    s.discoverCustom(v, { byName: v.name, puzzle: 'free', idea: { name: 'stone rattle', purpose: 'shaken for fun', process: 'bind', ingredients: { stone: 2 } } }, { kind: 'fun', value: 60 }); assert.ok(s.knows('stone rattle'));
    const think = async (i, j) => { idea = { thought: 'Hm', process: 'bind', ingredients: { stone: 1, stick: 2 }, ...i }; verdict = { works: true, reason: 'fine', same: 'none', description: 'x', ...j }; s.finish(v); v.job = 'invent'; v.puzzle = puzzle; v.steps = [{ do: 'ponder', t: 1e6 }]; v.idea = null; await m.invent({ vid: v.id, puzzle }); };
    await think({ name: 'stick clacker', purpose: 'noisy fun' }, { kind: 'fun', value: 62 });
    assert.equal(v.idea, null); assert.equal(v.job, null); assert.equal(s.pending.length, 0); assert.match(v.thought, /hardly better than stone rattle/); assert.equal(s.tried.free, s.tickNo); assert.match(s.notes.at(-1).text, /dropped before trying/);
    // Something clearly better goes ahead, and isn't judged a second time.
    await think({ name: 'great drum', purpose: 'music for all' }, { kind: 'fun', value: 100 }); assert.ok(v.idea); const n = judged; s.propose(v, v.idea, puzzle); s.runExperiment(v, s.pending[0]); assert.ok(s.knows('great drum')); assert.equal(judged, n); assert.ok(!s.asks.some(a => a.type === 'judge'));
    // One that can't work is still tried, and teaches them something.
    await think({ name: 'cloud rope', purpose: 'hangs from the sky' }, { works: false, reason: 'It falls down.' }); assert.ok(v.idea); s.propose(v, v.idea, puzzle); s.runExperiment(v, s.pending[0]); assert.match(s.notes.at(-1).text, /It falls down/);
  });
});

test('fires need wood, go out without it, and are quicker to light with flint and iron', () => {
  const s = new Sim({ seed: 34 }), v = s.villagers.find(v => v.age >= 18), fire = () => s.structures.find(b => b.type === 'campfire');
  for (const t of ['flint', 'chunk']) assert.ok(s.world.nodes.some(n => n.type === t), t);
  s.known.push('sharp flake', 'campfire', 'grilled food'); s.stock = {}; s.stores = {}; s.place('campfire', { x: v.x + 1, y: v.y }); const f = fire(); f.fuel = 2;
  assert.equal(fires(s).length, 1); burnDown(s); burnDown(s); assert.equal(fires(s).length, 0, 'it burns out'); assert.match(s.log.at(-1).text, /burned out/); const n = s.log.length; burnDown(s); assert.equal(s.log.length, n, 'said once');
  assert.ok(!s.boils()); assert.equal(s.snapshot().structures.find(b => b.id === f.id).lit, false);
  s.buildBoard(); assert.ok(!s.board.some(j => j.kind === 'feed'), 'no wood to bring'); assert.ok(s.board.find(j => j.key === 'gather:stick').prio > 3);
  s.add('meat', 4); assert.ok(!s.startJob?.(v, { kind: 'craft', recipe: 'grilled food', key: 'craft:grilled food', text: 'Make grilled food' }), 'nothing to cook with');
  s.add('stick', 20); s.buildBoard(); const job = s.board.find(j => j.kind === 'feed'); assert.match(job.text, /Light the fire again/);
  assert.equal(lighting(s, f), 12); s.known.push('flint and iron'); s.add('flint and iron', 1); assert.equal(lighting(s, f), 2);
  stoke(s, f, { stick: 5 }); assert.equal(f.fuel, 90); assert.equal(fires(s).length, 1); assert.equal(lighting(s, f), 0); stoke(s, f, { log: 9 }); assert.equal(f.fuel, 144, 'only so much fits');
  s.place('kiln'); const k = s.structures.at(-1); assert.equal(fires(s).length, 1, 'a kiln is cold until it is used'); stoke(s, k, { stick: 1 }); assert.equal(fires(s).length, 2);
  s.known = s.known.filter(k => k !== 'flint and iron');
  assert.equal(s.judge({ name: 'spark striker', purpose: 'light fires', process: 'strike', ingredients: { flint: 1, 'iron chunk': 1 } }, 'flint and iron').recipe?.id, 'flint and iron');
  // Older islands gain flint and iron, on open ground, and their fires have wood in them.
  const old = JSON.parse(JSON.stringify(s)); old.world.nodes = old.world.nodes.filter(n => !['flint', 'chunk'].includes(n.type)); delete old.structures.find(b => b.id === f.id).fuel;
  const t = Sim.load(old), put = t.world.nodes.filter(n => ['flint', 'chunk'].includes(n.type)); assert.ok(put.length >= 6); assert.ok(put.every(n => !t.structures.some(b => b.x === n.x && b.y === n.y))); assert.equal(t.structures.find(b => b.id === f.id).fuel, 72);
});

test('having no fire is always critical, and somebody sees to it at once', () => {
  // Not worked out yet: the first thing anybody thinks about.
  const s = new Sim({ seed: 35 }), v = s.villagers.find(v => v.age >= 18), top = () => { s.buildBoard(); return s.board.find(j => j.urgent); }, fires = k => s.snapshot().problems.find(p => p.key === k);
  assert.equal(top().kind, 'invent'); let n = 0; for (let i = 0; i < 40; i++) if (s.choosePuzzle(v).id === 'campfire') n++; assert.ok(n > 36, `${n} of 40`);
  for (let i = 0; i < 6; i++) s.tick(); assert.equal(fires('fire').priority, 'Critical');
  // Known but not built.
  const b = new Sim({ seed: 35 }), w = b.villagers.find(v => v.age >= 18); b.known.push('campfire'); b.stock.stick = 20; b.buildBoard(); assert.equal(b.board.find(j => j.key === 'craft:campfire').urgent, true);
  assert.equal(b.snapshot().problems.find(p => p.key === 'out').priority, 'Critical'); b.place('campfire'); const f = b.structures.at(-1); assert.ok(!b.snapshot().problems.some(p => p.key === 'out'));
  // Gone out: the next person free goes, but only one, and nobody gets up at night.
  f.fuel = 0; b.tickNo = DAY + 60; b.buildBoard(); assert.equal(b.board[0].kind, 'feed'); assert.equal(b.snapshot().board[0].priority, 'Critical'); assert.match(b.snapshot().problems[0].title, /gone out/);
  b.finish(w); b.tickNo = DAY + 6; assert.equal(b.seeToFire(w), false, 'asleep'); b.tickNo = DAY + 60; assert.equal(b.seeToFire(w), true); assert.equal(w.job, 'feed');
  const o = b.villagers.find(v => v !== w && v.age >= 18); b.finish(o); assert.equal(b.seeToFire(o), false, 'one is enough'); assert.deepEqual(b.snapshot().problems[0].doing, [w.name]); assert.equal(b.snapshot().board.find(j => /fire/i.test(j.text)).priority, 'Critical', 'still critical while somebody is on it');
  for (let i = 0; i < 40 && !f.fuel; i++) b.tick(); assert.ok(f.fuel > 0); assert.ok(!b.snapshot().problems.some(p => p.key === 'out'));
  // The last sticks are for the fire.
  b.stock.stick = 7; b.stock.log = 0; assert.equal(kept(b, 'stick'), 6); assert.equal(kept(b, 'stone'), 0);
});

test('a discovery inspires whoever made it, and coming close does so less', async () => {
  const { conditions, affect, inspire, troubles } = await import('../src/conditions.js');
  const s = new Sim({ seed: 21 }), v = s.villagers.find(v => v.age >= 18), up = () => conditions(s, v).find(c => c.key === 'inspired');
  const attempt = (process, ingredients, name = 'fibre rope') => s.runExperiment(v, { id: 1, by: v.id, byName: v.name, idea: { name, purpose: 'to tie things', process, ingredients }, puzzle: 'cordage', problem: 'x' });
  attempt('bind', { clay: 1 }, 'mud lump'); assert.equal(up(), undefined, 'a plain failure lifts nobody');
  attempt('bind', { 'plant fibre': 2 }); assert.equal(up().name, 'A little inspired'); assert.equal(up().from, 'coming close with fibre rope'); assert.deepEqual([up().effects.Fun, up().hours, up().strong], [1, 12, false]);
  attempt('weave', { 'plant fibre': 2 }); assert.ok(s.knows('cordage')); assert.equal(up().name, 'Inspired'); assert.equal(up().from, 'discovering cordage'); assert.deepEqual([up().effects.Fun, up().hours], [3, 24]); assert.match(troubles(s, v), /Inspired \(Thinking \+30, Fun \+3 an hour/);
  inspire(v, 1, 'coming close'); assert.equal(up().name, 'Inspired', 'a near miss takes nothing away');
  v.meals = []; v.wet = null; v.needs.fun = 50; for (let i = 0; i < 6; i++) affect(s, v, []); assert.ok(Math.abs(v.needs.fun - 53) < 1e-9, 'three an hour, as it says');
  for (let i = 0; i < 138; i++) affect(s, v, []); assert.equal(up(), undefined); assert.ok(v.needs.fun <= 100);
});

test('a hint is followed up next, by whoever got it, and the next idea does what it says', async () => {
  const s = new Sim({ seed: 21 }), v = s.villagers.find(v => v.age >= 18), o = s.villagers.find(x => x !== v && x.age >= 18), answers = [], m = new Mind({ json: async () => answers.shift() }, s);
  s.known.push('campfire', 'sharp flake'); s.place('campfire'); s.structures.at(-1).fuel = 100; s.add('sharp flake', 3); s.tickNo = 60; s.buildBoard();
  const fail = (process, ingredients, name = 'fibre rope') => s.runExperiment(v, { id: 1, by: v.id, byName: v.name, idea: { name, purpose: 'to tie things', process, ingredients }, puzzle: 'cordage', problem: 'x' });
  s.fails.cordage = 1; fail('bind', { 'plant fibre': 2 }); const lead = s.leads[0];
  assert.equal(lead.id, 'cordage'); assert.match(lead.hint, /weave/);
  // Not somebody else's to take yet, but the next thing its owner does, ahead of the plan they had.
  assert.equal(leadFor(s, o), null); v.plan = [{ kind: 'drink', text: 'Drink' }]; Object.assign(v.needs, { food: 90, water: 90, energy: 90, warmth: 90 });
  s.finish(v); assert.equal(s.followUp(v), true); assert.equal(v.puzzle.id, 'cordage'); assert.equal(v.doing, 'Following up a hint'); assert.equal(v.plan.length, 1);
  // An answer that ignores the hint goes back once, saying why; after that they do as the hint says.
  const again = { name: 'fibre rope', purpose: 'tie', process: 'bind', ingredients: { 'plant fibre': 2 } }, ask = { vid: v.id, puzzle: v.puzzle };
  answers.push(again, again); await assert.rejects(m.invent(ask), e => /must be weave/.test(e.ignored));
  await m.invent({ ...ask, tries: 1, ignored: 'x' }); assert.equal(v.idea.process, 'weave'); assert.equal(s.judge(v.idea, 'cordage').recipe.id, 'cordage');
  s.finish(v); assert.ok(leadFor(s, v)); s.discover(v, s.recipe('cordage'), { byName: v.name, puzzle: 'cordage', idea: v.idea }); assert.equal(leadFor(s, v), null, 'done with');
  // Left lying, it is anybody's; leading nowhere, it is given a rest. It survives saving.
  s.known.splice(s.known.indexOf('cordage'), 1); s.leads = [{ ...lead, tick: s.tickNo }]; const w = Sim.load(JSON.parse(JSON.stringify(s))); assert.equal(w.leads.length, 1);
  s.tickNo += DAY; assert.equal(leadFor(s, o).id, 'cordage'); for (let i = 0; i < 6; i++) spend(s, { lead }); assert.equal(leadFor(s, v), null);
  // Older villages take up the hints still in their notes.
  delete s.leads; s.notes = [{ day: s.day, puzzle: 'cordage', text: 'bind plant fibre for "fibre rope": the right materials' }]; recall(s); assert.equal(s.leads[0].id, 'cordage');
});

test('the player can set stats, give items and unlock recipes, and nothing else', () => {
  const s = new Sim({ seed: 12 }), v = s.villagers[0], o = s.villagers[1], had = o.needs.food;
  influence(s, { kind: 'stat', who: v.id, stat: 'food', value: 7 }); assert.equal(v.needs.food, 7); assert.equal(o.needs.food, had);
  influence(s, { kind: 'stat', who: 'all', stat: 'health', value: -5 }); assert.ok(s.villagers.every(x => x.health === 1), 'never straight to death');
  influence(s, { kind: 'stat', who: 'all', stat: 'health', value: 100 }); influence(s, { kind: 'stat', who: v.id, stat: 'skill:builder', value: 80 }); assert.equal(v.skills.builder, 80);
  influence(s, { kind: 'give', item: 'berries', n: 25 }); assert.equal(s.stock.berries, 25); assert.match(s.log.at(-1).text, /give the village 25 berries/);
  influence(s, { kind: 'unlock', id: 'campfire' }); assert.ok(s.knows('campfire') && s.has('campfire')); assert.equal(s.stats.discoveries, 0); influence(s, { kind: 'unlock', id: 'sharp flake' }); assert.ok(s.stock['sharp flake'] > 0);
  const e = new Sim({ seed: 12 }); e.notes = []; for (const r of Object.values(RECIPES)) if (!e.knows(r.id)) influence(e, { kind: 'unlock', id: r.id });
  for (const i of gifts(e)) influence(e, { kind: 'give', item: i, n: 1 }); for (let i = 0; i < 30; i++) e.tick(); e.snapshot();
  for (const b of [{}, { kind: 'stat', who: 'all', stat: 'constructor', value: 5 }, { kind: 'stat', who: 'all', stat: 'skill:toString', value: 5 }, { kind: 'stat', who: 999, stat: 'food', value: 5 }, { kind: 'stat', who: 'all', stat: 'food', value: 'x' }, { kind: 'give', item: '__proto__', n: 5 }, { kind: 'give', item: 'lean-to', n: 5 }, { kind: 'give', item: 'berries' }, { kind: 'unlock', id: 'campfire' }, { kind: 'unlock', id: 'constructor' }]) assert.throws(() => influence(s, b), x => x.status === 400, JSON.stringify(b));
});

test('a deposit mined to the last leaves the map, while plants that grow back stay', () => {
  const s = new Sim({ seed: 8 }), rock = s.world.nodes.find(n => n.type === 'rock'), bush = s.world.nodes.find(n => n.type === 'bush'), shown = n => s.snapshot().nodes.some(x => x[0] === n.id);
  rock.amount = 0; bush.amount = 0; s.tick(); assert.ok(!shown(rock) && shown(bush)); assert.ok(s.local('stone'), 'others are left');
  for (const n of s.world.nodes) if (n.type === 'clay') n.amount = 0; s.tick(); assert.ok(!s.local('clay'));
  const w = Sim.load(JSON.parse(JSON.stringify(s))); assert.ok(!w.snapshot().nodes.some(x => x[1] === 'clay' || x[0] === rock.id), 'and stays gone after a restart');
});

test('each cloud service gets its own key and is spoken to in its own way', async () => {
  const real = globalThis.fetch, seen = []; let respond;
  globalThis.fetch = async (u, o = {}) => { const b = o.body ? JSON.parse(o.body) : null; seen.push({ u: String(u), h: o.headers || {}, b }); const [code, out] = respond(b, String(u)); return new Response(JSON.stringify(out), { status: code }); };
  const make = (url, model, extra) => new ChatAI({ AI_BASE_URL: url, AI_API_KEY: 'k', AI_MODEL: model, NVIDIA_API_KEY: 'nv', ...extra }), ok = [200, { choices: [{ message: { content: '{"a":1}' } }] }];
  try {
    // Claude: its own address, header and shape, with room to think and no temperature.
    respond = () => [200, { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"a":1}' }], stop_reason: 'end_turn', usage: { input_tokens: 5, output_tokens: 7 } }];
    const c = make('https://api.anthropic.com/v1', 'claude-haiku-5-5'); assert.deepEqual(await c.json('sys', 'hi', { maxTokens: 100 }), { a: 1 }); const r = seen.pop();
    assert.equal(r.u, 'https://api.anthropic.com/v1/messages'); assert.equal(r.h['x-api-key'], 'k'); assert.ok(!r.h.authorization && r.h['anthropic-version']);
    assert.equal(r.b.system, 'sys'); assert.deepEqual(r.b.messages, [{ role: 'user', content: 'hi' }]); assert.ok(r.b.max_tokens > 1000 && !('temperature' in r.b)); assert.equal(c.stats.tokens, 12); assert.equal(c.name, 'Claude');
    // OpenAI: settings a model rejects are dropped, and remembered.
    respond = b => b.reasoning_effort ? [400, { error: { message: 'Unsupported parameter: reasoning_effort' } }] : ok;
    const g = make('https://api.openai.com/v1', 'gpt'); seen.length = 0; await g.json('s', 'u'); await g.json('s', 'u'); assert.deepEqual(seen.map(x => !!x.b.reasoning_effort), [true, false, false]); assert.ok(seen[2].b.max_completion_tokens); assert.equal(seen[0].h.authorization, 'Bearer k');
    // A wrong key, even when it is called a bad request, stops at once and says so.
    respond = () => [400, { error: 'Incorrect API key provided.' }]; const x = make('https://api.x.ai/v1', 'grok'); seen.length = 0; await assert.rejects(x.json('s', 'u'), /Cloud API \(xAI \(Grok\)\) rejected the key/); assert.equal(seen.length, 1); assert.equal(x.ready, false);
    // A model that spends its whole reply thinking is given more length next time.
    respond = b => b.max_tokens > 3000 ? ok : [200, { choices: [{ message: { content: '' }, finish_reason: 'length' }] }]; const d = make('https://api.deepseek.com/v1', 'd'); await assert.rejects(d.json('s', 'u', { maxTokens: 150 }), /usable/); assert.deepEqual(await d.json('s', 'u', { maxTokens: 150 }), { a: 1 });
    // The settings: every provider is offered, keys stay with their own service, and lists leave out what can't chat.
    const set = new AISettings({ NVIDIA_API_KEY: 'nv' }); assert.ok(['NVIDIA', 'OpenAI', 'Claude', 'Gemini', 'Groq'].every(n => set.shown().providers.some(p => p.name === n))); const cl = PROVIDERS.find(p => p.id === 'claude');
    assert.throws(() => set.check({ cloudUrl: cl.url, cloudModel: cl.model }), /Paste a key/); set.apply(set.check({ cloudUrl: cl.url, cloudModel: cl.model, inventor: cl.inventor, cloudKey: 'ck' }));
    assert.deepEqual([set.ai.key, set.ai.model, set.ai.inventor, set.keyFor(set.nvidia)], ['ck', 'claude-haiku-5-5', 'claude-opus-5-6', 'nv']); assert.equal(set.status().name, 'Cloud API'); assert.doesNotMatch(JSON.stringify(set.shown()), /"ck"|"nv"/);
    respond = () => [200, { data: [{ id: 'b' }, { id: 'a' }, { id: 'tts-1' }, { id: 'gpt-image' }] }]; seen.length = 0; assert.deepEqual(await set.models({ kind: 'cloud', url: cl.url }), ['a', 'b']); assert.equal(seen[0].h['x-api-key'], 'ck');
    assert.equal(new ChatAI({}).error, 'No Cloud API key yet');
  } finally { globalThis.fetch = real; }
});

test('latex waits for a bronze knife: nobody thinks of it, gathers it or needs it before then', () => {
  const s = new Sim({ seed: 4 }), jobs = () => { s.board = null; return s.buildBoard() || s.board; }, tapping = () => [...(jobs().values?.() || jobs())].some(j => j.item === 'latex');
  assert.ok(s.local('latex')); s.known.push('sharp flake', 'campfire', 'cordage', 'stone axe', 'bone pick', 'clay pot'); s.stock['sharp flake'] = 9;
  assert.ok(s.accessible('plant fibre')); assert.ok(!s.materials().includes('latex')); assert.equal(s.resources().latex[0].can, false); assert.ok(!tapping());
  s.stock.latex = 5; assert.ok(!s.materials().includes('latex'), 'latex from an older save is left alone too'); s.stock.latex = 0;
  const v = s.adults()[0]; v.inv['sharp flake'] = 1; assert.equal(s.takeTool(v, 'cut', 2), false, 'a flake is not enough');
  s.known.push('bronze knife'); s.stock['bronze knife'] = 1; assert.ok(s.materials().includes('latex')); assert.ok(s.takeTool(v, 'cut', 2)); s.stock['bronze knife'] = 1; assert.ok(tapping());
});

test('flint knives and axes sit between stone and bronze, and people swap up to them', () => {
  const s = new Sim({ seed: 4 }), idea = (name, process, ingredients) => ({ name, purpose: 'cut better', process, ingredients }), v = s.adults()[0];
  assert.ok(!s.frontier().some(r => r.late), 'they need a cutting edge first'); s.known.push('sharp flake', 'cordage'); s.stock['sharp flake'] = 1;
  const next = s.frontier().map(r => r.id); assert.ok(next.includes('flint knife') && next.includes('flint axe'));
  // Told apart from each other and from the stone and bronze ones.
  assert.equal(s.judge(idea('flint knife', 'bind', { stick: 1, flint: 1, cordage: 1 }), 'flint knife').recipe?.id, 'flint knife'); assert.equal(s.judge(idea('hafted flint blade', 'bind', { bone: 1, flint: 1, hide: 1 }), 'flint knife').recipe?.id, 'flint knife');
  assert.equal(s.judge(idea('flint axe', 'bind', { stick: 1, flint: 1, cordage: 1 }), 'flint axe').recipe?.id, 'flint axe'); assert.equal(s.judge(idea('stone axe', 'bind', { stick: 1, stone: 1, cordage: 1 }), 'stone axe').recipe?.id, 'stone axe');
  // Whoever holds the lesser tool takes the better one, puts the old one back, and never swaps down.
  s.known.push('stone axe', 'flint knife', 'flint axe'); s.stock = { 'flint knife': 1, 'flint axe': 1 }; s.stores = {}; v.inv = { 'sharp flake': 1, 'stone axe': 1 };
  assert.ok(s.takeTool(v, 'cut') && s.takeTool(v, 'chop')); assert.deepEqual(Object.keys(v.inv).sort(), ['flint axe', 'flint knife']); assert.equal(s.stock['sharp flake'], 1);
  assert.ok(s.takeTool(v, 'cut')); assert.ok(v.inv['flint knife'], 'no swapping back'); assert.equal(s.takeTool(v, 'cut', 2), false); assert.ok(!s.accessible('latex'), 'only bronze taps trees');
  s.known.push('bronze knife'); s.stock['bronze knife'] = 1; assert.ok(s.takeTool(v, 'cut', 2) && v.inv['bronze knife']);
  // A village that knows them makes them while there is flint, and falls back to stone when there is none.
  const made = flint => { const t = new Sim({ seed: 4 }); t.known.push('campfire', 'sharp flake', 'cordage', 'stone axe', 'flint axe', 'flint knife'); for (const x of t.villagers) x.inv = {}; t.stock = { stick: 20, stone: 20, cordage: 20, 'sharp flake': 1, flint: flint ? 20 : 0 }; t.stores = {}; if (!flint) { for (const n of t.world.nodes) if (n.type === 'flint') n.amount = 0; t._local = null; } t.buildBoard(); return t.board.map(j => j.recipe); };
  assert.ok(made(true).includes('flint axe') && made(true).includes('flint knife')); assert.ok(made(false).includes('stone axe') && !made(false).includes('flint axe'));
  // Nobody's island drops back an age because these were added.
  const o = new Sim({ seed: 4 }), of = e => Object.values(RECIPES).filter(r => r.era === e && !r.late).map(r => r.id); o.known = [...of(0), ...of(1).slice(0, 18), ...of(2).slice(0, 3)]; assert.equal(o.era, 2);
});

test('people without a home sleep round the fire, inside its warmth and each on their own patch', () => {
  const s = new Sim({ seed: 4 }); s.known.push('campfire'); s.structures = []; for (const v of s.villagers) v.house = null;
  assert.equal(s.byFire(s.villagers[0]), null, 'no fire, nothing to lie beside');
  s.place('campfire', s.home); const f = s.structures.find(b => b.type === 'campfire'); f.fuel = 144;
  for (const v of s.villagers) s.turnIn(v);
  const beds = s.villagers.map(v => v.steps.find(p => p.do === 'sleep').at);
  assert.equal(new Set(beds.map(b => `${b.x},${b.y}`)).size, beds.length, 'nobody lies on top of anybody');
  for (const b of beds) { const d = Math.hypot(b.x - f.x, b.y - f.y); assert.ok(d > 1 && d <= reach(f), `${d} tiles away`); assert.ok(s.walkable(b.x, b.y) && s.dry(b.x, b.y)); }
  // Six tiles away is warm beside a campfire, and no longer so once it is out.
  const v = s.villagers[0]; v.steps = [{ do: 'play' }]; v.gear = {}; v.x = f.x + 6; v.y = f.y; const near = feels(s, v); v.x = f.x + 7; assert.ok(near > feels(s, v)); v.x = f.x + 6; f.fuel = 0; assert.ok(near > feels(s, v)); assert.equal(s.byFire(v), null);
  // Anyone with a home still goes to it.
  f.fuel = 144; s.place('hut', { x: s.home.x + 4, y: s.home.y }); const h = s.structures.find(b => b.type === 'hut'); v.house = h.id; s.turnIn(v); assert.equal(s.bed(v).id, h.id); assert.equal(v.steps.find(p => p.do === 'sleep').at, undefined);
});

test('while people sleep in the open, homes come first, and whoever builds one fetches what it needs', () => {
  const s = new Sim({ seed: 4 }); s.aiOn = true; s.tickNo = 60; s.known.push('sharp flake', 'campfire', 'lean-to', 'carved figurine'); s.structures = []; s.place('campfire', s.home); s.structures[0].fuel = 144; for (const v of s.villagers) { v.house = null; v.steps = []; v.plan = []; for (const k in v.needs) v.needs[k] = 90; }
  s.stock = { berries: 80, 'sharp flake': 4, stick: 4 }; s.stores = {}; s.buildBoard();
  assert.ok(s.board.some(j => j.roof && j.short), 'offered before the materials are in'); assert.ok(s.board.find(j => j.key === 'gather:stick').prio > 4);
  // Playthings leave the makings of a home alone; tools don't have to wait.
  assert.equal(s.saved(s.recipe('carved figurine'), 'stick') - s.saved(s.recipe('lean-to'), 'stick'), 8); assert.equal(s.saved(s.recipe('sharp flake'), 'stone'), 0);
  // Several take one on at once, though nobody had planned to, and never more than are needed.
  s.prepare(); const on = () => s.villagers.filter(v => v.job === 'craft:lean-to' || v.task?.key === 'craft:lean-to'); assert.equal(on().length, 3); assert.ok(on().every(v => v.age >= 14 && /^Gathering .* to build a lean-to$/.test(v.doing)), on().map(v => v.doing).join());
  // Left to it, they finish, with nobody telling them anything more.
  for (let i = 0; i < 144 && !s.structures.some(b => b.type === 'lean-to'); i++) { s.tick(); s.asks.length = 0; s.prepare(); } assert.ok(s.structures.some(b => b.type === 'lean-to'));
});

test('materials are kept for whoever has the job, except from the fire', () => {
  const s = new Sim({ seed: 4 }); s.aiOn = true; s.tickNo = 60; s.known.push('sharp flake', 'campfire', 'digging stick', 'cordage', 'lean-to', 'stone axe'); s.structures = []; s.place('campfire', s.home); const f = s.structures[0]; f.fuel = 144; s.place('lean-to'); for (const v of s.villagers) { v.house = s.structures[1].id; v.steps = []; v.plan = []; v.inv = {}; for (const k in v.needs) v.needs[k] = 90; }
  const [a, b] = s.adults(), lean = { kind: 'craft', recipe: 'lean-to', key: 'craft:lean-to', text: 'Build a lean-to' }, dig = { kind: 'craft', recipe: 'digging stick', key: 'craft:digging stick', text: 'Make digging stick' };
  s.stock = { 'sharp flake': 4, stick: 10, 'plant fibre': 1 }; s.stores = {};
  assert.ok(take(s, a, lean)); assert.deepEqual(a.task.need, { stick: 8, 'plant fibre': 3 }); assert.equal(a.doing, 'Gathering stick to build a lean-to', 'the last six sticks belong to the fire');
  const held = progress(s, a).parts; assert.deepEqual(held.map(p => [p.item, p.have, p.need]), [['stick', 4, 8], ['plant fibre', 1, 3]]);
  // Nobody else can use them up, but anybody short fetches their own.
  assert.equal(s.startJob(b, dig), false); assert.ok(take(s, b, dig)); assert.match(b.doing, /^Gathering stick to make digging stick/); assert.equal(s.snapshot().villagers.find(v => v.id === a.id).task.text, 'Build a lean-to');
  assert.match(JSON.stringify(s.snapshot().goods.stick.facts), new RegExp(`4 by ${a.name} to build a lean-to`));
  f.fuel = 0; assert.ok(s.startJob(s.adults()[2], { kind: 'feed', key: 'feed', text: 'Light the fire again' }), 'the fire may have them'); f.fuel = 144;
  // Meals and sleep don't end the job, and it is saved with the island.
  s.finish(a); assert.ok(a.task); assert.equal(Sim.load(JSON.parse(JSON.stringify(s))).villagers.find(v => v.id === a.id).task.key, 'craft:lean-to');
  s.add('stick', 20); s.add('plant fibre', 3); a.steps = []; assert.ok(s.carryOn(a)); assert.equal(a.job, 'craft:lean-to'); assert.equal(a.task, null, 'nothing is held once it is in their hands');
  // Falling ill, or never getting round to it, lets go of everything.
  for (const end of [v => { v.sick = { name: 'x', cause: 'x', day: 1 }; }, () => { s.tickNo += 144; }]) { s.tickNo = 60; b.sick = false; s.stock = {}; s.stores = {}; s.finish(b); b.task = null; assert.ok(take(s, b, lean)); end(b); s.finish(b); s.tickNo = Math.floor(s.tickNo / 144) * 144 + 60; assert.equal(s.carryOn(b), false); assert.equal(b.task, null); }
});

test('a missing tool or part is made on the way to the job', () => {
  const s = new Sim({ seed: 4 }); s.aiOn = true; s.tickNo = 60; s.known.push('sharp flake', 'campfire', 'cordage', 'stone axe'); s.structures = []; s.place('campfire', s.home); s.structures[0].fuel = 144; for (const v of s.villagers) v.inv = {}; const v = s.adults()[0]; s.stock = {}; s.stores = {}; const did = new Set();
  assert.ok(take(s, v, { kind: 'craft', recipe: 'stone axe', key: 'craft:stone axe', text: 'Make stone axe' }));
  for (let i = 0; i < 600 && !s.stock['stone axe'] && !v.inv['stone axe']; i++) { s.tickNo = 60; for (const k in v.needs) v.needs[k] = 90; did.add(v.doing); if (v.steps[0]) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); } else { s.finish(v); s.carryOn(v); } if (v.task) v.task.since = v.task.last = 60; }
  assert.ok(s.stock['stone axe'] || v.inv['stone axe'], [...did].join('; ')); assert.ok([...did].some(d => /^Gathering plant fibre to make stone axe/.test(d)) && [...did].some(d => /^Making cordage/.test(d)), [...did].join('; '));
});

test('a campfire can be built from logs, and burns them when sticks run short', () => {
  const s = new Sim({ seed: 4 }), v = s.adults()[0]; s.structures = []; s.known.push('sharp flake', 'stone axe'); s.stock = { log: 5 }; s.stores = {};
  assert.equal(s.judge({ name: 'fire drill', purpose: 'make fire', process: 'rub', ingredients: { log: 4 } }, 'campfire').recipe?.id, 'campfire'); s.known.push('campfire');
  assert.ok(s.startJob(v, { kind: 'craft', recipe: 'campfire', key: 'craft:campfire', text: 'Build a campfire' })); assert.equal(s.stock.log, 1);
  s.stock = { log: 3, stick: 4 }; assert.deepEqual(fuel(s, 144), { log: 2 }); s.stock = { log: 3, stick: 30 }; assert.ok(fuel(s, 144).stick); s.stock = { log: 9, stick: 30 }; assert.ok(fuel(s, 144).log);
  // It is seen to before it goes out, not after.
  s.finish(v); s.place('campfire', s.home); const f = s.structures.at(-1); f.fuel = 20; s.tickNo = 60; s.buildBoard(); assert.ok(s.board.find(j => j.kind === 'feed').urgent); f.fuel = 60; s.buildBoard(); assert.ok(!s.board.find(j => j.kind === 'feed').urgent);
});

// Two islands that know each other and both have a boat, with everybody well and nobody in the way.
function neighbours(seed) {
  const sea = new Sea({ seed }), [a, b] = sea.islands; for (const s of [a, b]) { influence(s, { kind: 'unlock', id: 'canoe' }); s.buildBoard(); }
  a.tie.contact = { day: 1, by: 'x', from: a.name }; a.tie.goodwill = 40; return { sea, a, b };
}
const sound = s => { const ids = s.villagers.map(v => v.id); assert.equal(new Set(ids).size, ids.length); for (const v of s.villagers) { assert.ok(v.parents.every(p => s.person(p)), v.name); if (v.partner) assert.equal(s.v(v.partner).partner, v.id); } s.snapshot(); };

test('people can move to the other island, and their new surname says where they are from', () => {
  const { sea, a, b } = neighbours(31), [mum, dad] = a.villagers; assert.ok([...a.villagers].every(v => v.origin === 'Ember Isle')); b.villagers.length = 10; a.maxVillagers = b.maxVillagers = 40;
  Object.assign(dad, { trade: 'toolmaker' }); mum.trade = 'forager'; marry(a, mum, dad); mum.partner = dad.id; dad.partner = mum.id; const was = dad.surname, kid = a.addVillager({ sex: 'f', age: 5, parents: [mum, dad] }), old = dad.id;
  migrate(a, b, [dad, mum, kid], { why: 'work', trade: 'toolmaker' });
  assert.equal(dad.surname, 'Embersmith'); assert.deepEqual([mum.surname, kid.surname], ['Embersmith', 'Embersmith']); assert.ok(b.villagers.includes(kid) && !a.villagers.includes(kid) && settler(b, dad)); assert.equal(understanding(b, dad), 1); assert.deepEqual(kid.parents, [mum.id, dad.id]); sound(a); sound(b);
  const known = abroad(a).find(o => o.id === old); assert.equal(known.isle, 'Tide Isle'); assert.equal(known.there, dad.id);
  // A second toolmaker from Ember takes another name, and a weaver from Tide is a Tideweaver.
  const two = a.villagers[0]; two.trade = 'toolmaker'; migrate(a, b, [two], { why: 'work' }); assert.match(two.surname, /^Ember(?!smith)[a-z]+$/); const w = b.villagers.find(v => v.origin === 'Tide Isle'); w.trade = 'crafter'; migrate(b, a, [w], { why: 'work' }); assert.match(w.surname, /^Tideweaver$/);
  // Going home again gives back the old name and the old place in the family.
  migrate(b, a, [dad, mum, kid], { why: 'love' }); assert.equal(dad.surname, was); assert.equal(dad.id, old); assert.ok(!a.abroad.some(o => o.uid === dad.uid)); sound(a); sound(b);
  const again = Sea.load(JSON.parse(JSON.stringify(sea))); for (const s of again.islands) sound(s); for (let i = 0; i < 300; i++) again.tick(); again.islands.forEach(sound);
});

test('love across the sea or a vacant trade gives a reason to move, and a whole family sails together', () => {
  const { a, b } = neighbours(33), v = a.villagers[0], h = b.villagers.find(o => o.sex !== v.sex); Object.assign(v, { attracted: [h.sex], age: 24 }); Object.assign(h, { attracted: [v.sex], age: 25 }); b.villagers = [h, ...b.villagers.filter(o => o !== h).slice(0, 9)];
  assert.equal(reason(a, v), null); for (let i = 0; i < 30; i++) meetAcross(a, b, v); a.tie.hearts = { [[v.uid, h.uid].sort().join('|')]: { aff: 60, rom: 70, met: 5 } }; const why = reason(a, v); assert.equal(why.why, 'love');
  assert.ok(deeds(a, v).some(d => d.code === 'MOVE')); v.needs = Object.fromEntries(Object.keys(v.needs).map(k => [k, 100])); assert.ok(a.act(v, { kind: 'move' }));
  for (let i = 0; i < 200 && a.villagers.includes(v); i++) { a.tick(); b.tick(); } assert.ok(b.villagers.includes(v)); assert.equal(v.partner, h.id); assert.match(v.surname, /^Ember/); sound(b);
  // Not while the islands are at war, and never so many that an island empties.
  const x = a.villagers.find(o => o.trade !== 'leader' && o.age >= 18); x.sick = false; x.away = false; assert.ok(canMove(a, x, [x])); a.tie.war = {}; assert.ok(!canMove(a, x, [x])); a.tie.war = null; a.villagers.length = 8; assert.ok(!canMove(a, a.villagers[0], [a.villagers[0]]));
});

test('thieves who are seen answer to the leader, and repeat offenders fare worse', () => {
  const { a: s } = neighbours(35), [thief, owner, chief, ...rest] = s.villagers; chief.trade = 'leader'; for (const v of s.villagers) { v.x = thief.x; v.y = thief.y; }
  s.rand = () => 1; const real = s.r; owner.gear.fun = 'bone flute'; thief.traits = ['proud']; const l = loot(s, thief); assert.ok(l && l.gear); s.r = () => 0;
  steal(s, thief, { gear: 'fun', item: 'bone flute', n: 1, owner: owner.id }); s.r = real; assert.equal(thief.gear.fun, 'bone flute'); const c = s.crimes[0]; assert.ok(c.seen); assert.equal(usual(s, c), 'amends'); assert.ok(!penalties(s, c).includes('exile'));
  hearing(s); assert.equal(c.penalty, 'amends'); assert.equal(owner.gear.fun, 'bone flute'); assert.ok(!thief.gear.fun); assert.equal(loot(s, thief), null, 'they have learned their lesson for now');
  s.crimes.push({ ...c, id: 900, status: 'open', penalty: null }); hearing(s); assert.equal(s.crimes[1].penalty, 'labour'); assert.ok(penance(s, thief));
  s.crimes.push({ ...c, id: 901, status: 'open', penalty: null }); assert.ok(penalties(s, s.crimes[2]).includes('exile')); sentence(s, s.crimes[2], 'shun'); assert.ok(shunned(s, thief) && s.coldShoulder(rest[0], thief)); assert.ok(!s.act(rest[0], { kind: 'talk', who: thief.id }));
  s.crimes.push({ ...c, id: 902, status: 'open', penalty: null }); sentence(s, s.crimes[3], 'exile'); for (let i = 0; i < 200 && s.villagers.includes(thief); i++) s.tick(); assert.ok(s.peer.villagers.includes(thief));
  // Unseen, only the loss is known. With no leader nothing is done.
  chief.trade = null; s.crimes = [{ ...c, id: 903, by: rest[0].id, name: rest[0].name, seen: false, status: 'open', penalty: null }, { ...c, id: 904, by: rest[1].id, seen: true, status: 'open', penalty: null }]; s.r = () => 0.9; assert.equal(s.snapshot().crimes.find(x => x.by === rest[0].id).text, null); hearing(s); assert.equal(s.crimes[1].status, 'unanswered'); assert.equal(s.crimes[0].status, 'open');
});

test('rivals can come to blows, but a village fight never kills and children take no part', () => {
  const s = new Sim({ seed: 36 }), [a, b] = s.villagers; s.bond(a, b).aff = -60; assert.equal(foe(s, a), b); b.age = 12; assert.equal(foe(s, a), null); b.age = 20;
  for (let i = 0; i < 40; i++) { a.sick = b.sick = false; brawl(s, a, b); } assert.ok(a.health >= 20 && b.health >= 20 && s.villagers.includes(a) && s.villagers.includes(b)); assert.ok(s.crimes.some(c => c.kind === 'fight')); assert.equal(foe(s, a), null, 'not again so soon');
});

test('war needs a leader and a cause, stops trade, sends raids, and ends in peace', () => {
  const { sea, a, b } = neighbours(37); for (const s of [a, b]) { s.led = { since: 1, votes: 1, of: 1 }; s.villagers[0].trade = 'leader'; } assert.ok(!statecraft(a).some(c => c.key === 'war')); vex(a, 50); assert.ok(statecraft(a).some(c => c.key === 'war'));
  assert.ok(decide(a, 'war', 'Enough')); assert.ok(a.tie.war); for (const s of [a, b]) { s.buildBoard(); assert.ok(!s.board.some(j => j.kind === 'voyage')); }
  assert.ok(decide(a, 'raid')); for (const v of a.villagers) { v.traits = ['brave']; v.sick = false; for (const k in v.needs) v.needs[k] = 95; } while (a.tickNo % DAY !== 48) a.tickNo = b.tickNo = a.tickNo + 1; muster(a); const band = a.raid.members.slice(); assert.ok(band.length >= 2);
  const before = a.villagers.length + b.villagers.length; for (let i = 0; i < 200 && a.raid; i++) sea.tick(); assert.equal(a.tie.war?.raids ?? a.tie.wars[0].raids, 1); assert.equal(a.raid, null); assert.ok(band.map(i => a.v(i)).filter(Boolean).every(v => !v.away)); assert.ok(before - a.villagers.length - b.villagers.length <= 2);
  a.tie.war ||= { since: a.day, by: a.name, raids: 1, won: [1, 0], lost: [0, 0], weary: [0, 0], last: [0, 0] }; a.tie.offer = null; assert.ok(decide(a, 'offer')); assert.ok(statecraft(b).some(c => c.key === 'accept')); assert.ok(decide(b, 'accept')); assert.equal(a.tie.war, null); vex(a, 90); assert.ok(!declare(a), 'there is a truce');
  const again = Sea.load(JSON.parse(JSON.stringify(sea))); assert.equal(again.islands[0].tie.wars.length, 1); again.tick();
});

test('the player can add a villager and speak to one person or to all', async () => {
  const s = new Sim({ seed: 38 }), n = s.villagers.length; assert.match(influence(s, { kind: 'newcomer', name: 'wilda', sex: 'f', age: 30 }), /Wilda, 30/); const v = s.villagers.at(-1); assert.deepEqual([s.villagers.length, v.name, v.age, v.origin], [n + 1, 'Wilda', 30, s.name]);
  influence(s, { kind: 'newcomer', sex: 'm', age: 5 }); for (const b of [{ sex: 'x', age: 20 }, { sex: 'toString', age: 20 }, { sex: 'f' }, { sex: 'f', age: 20, name: '<b>' }, { sex: 'f', age: 20, name: 'Wilda' }]) assert.throws(() => influence(s, { kind: 'newcomer', ...b }), x => x.status === 400);
  for (const o of s.villagers) o.plan = [{ kind: 'rest', text: 'rest' }]; influence(s, { kind: 'speak', who: v.id, text: '  Gather\nsome berries ' }); assert.equal(heard(s, v).text, 'Gather some berries'); assert.equal(heard(s, s.villagers[0]), null); assert.equal(v.plan.length, 0); assert.equal(s.villagers[0].plan.length, 1);
  influence(s, { kind: 'speak', who: 'all', text: 'Be kind' }); assert.equal(heard(s, v).text, 'Be kind', 'the latest words count'); assert.equal(s.log.at(-1).words, 'Be kind'); assert.doesNotMatch(s.log.at(-1).text, /kind/); for (const b of [{ who: 'all', text: ' ' }, { who: 999, text: 'x' }, { who: 'all' }]) assert.throws(() => influence(s, { kind: 'speak', ...b }), x => x.status === 400);
  s.tickNo += DAY + 1; assert.equal(heard(s, v), null);
  // It reaches the AI, with matching work at the top of the list, and a plan thought up before the words is thrown away.
  const t = new Sim({ seed: 39 }); let asked = [], go; const ai = { ready: true, free: 1, json: async (sys, usr) => { asked.push(usr); if (go) go(); return { do: ['J1', 'STEAL', 'FIGHT Nobody'], thought: 'ok' }; }, can: () => true }, m = new Mind(ai, t); t.buildBoard(); const o = t.villagers[0]; o.plan = [];
  influence(t, { kind: 'speak', who: o.id, text: 'Go and gather stone' }); await m.plan({ who: [o.id] }); assert.match(asked[0], /Go and gather stone/); assert.match(asked[0], /J1 Gather stone/); assert.equal(o.plan[0].job, 'gather:stone'); assert.ok(o.plan[0].told);
  o.plan = []; go = () => influence(t, { kind: 'speak', who: 'all', text: 'Stop' }); await m.plan({ who: [o.id] }); assert.equal(o.plan.length, 0);
});

test('the leader decides punishments and war through the AI', async () => {
  const { a } = neighbours(40), chief = a.villagers[0], v = a.villagers[1], o = a.villagers[2]; chief.trade = 'leader'; a.led = { since: 1, votes: 1, of: 1 }; let said = {}, seen = []; const m = new Mind({ ready: true, free: 1, json: async (sys, usr) => { seen.push(sys + usr); return said; }, can: () => true }, a);
  a.buildBoard(); a.crimes = [{ id: 1, kind: 'fight', by: v.id, name: v.name, against: o.id, victim: o.name, text: `started a fight with ${o.name}`, day: a.day, seen: true, status: 'open' }]; hearing(a); const ask = a.asks.find(x => x.type === 'trial'); assert.ok(ask); said = { penalty: 'A3', say: 'You will work.' }; await m.trial(ask); assert.equal(a.crimes[0].penalty, 'labour'); assert.match(a.log.at(-1).text, /You will work/); assert.match(seen[0], /started a fight/);
  vex(a, 60); a.foodDays = 2; said = { focus: 'P1', say: 'Enough.', law: 'none', end: 'none', sea: 'none' }; await m.lead(); assert.match(seen.at(-1), /S1 Go to war/); assert.equal(a.tie.war, null); said.sea = 'S1'; await m.lead(); assert.ok(a.tie.war);
  assert.equal(parseAction(`FIGHT ${o.name}`, [], a).who, o.id); assert.equal(parseAction('MOVE', [], a).kind, 'move');
});

test('soldiers and guards appear once there is trouble, and arm themselves with the best there is', () => {
  const s = new Sim({ seed: 37 }), open = t => s.tradeOpen(t); assert.ok(!open('guard') && !open('soldier')); assert.match(s.tradeWhy('guard'), /peaceful/); s.known.push('bow', 'bronze ingot', 'cordage', 'sharp flake', 'bone needle');
  const arms = () => s.frontier().map(r => r.id); assert.ok(arms().includes('arrows')); assert.ok(!arms().includes('bronze sword')); s.crimes.push({ id: 1, day: 1, status: 'closed' }); assert.ok(open('guard')); assert.ok(!open('soldier'), 'nobody to fight yet'); assert.ok(arms().includes('bronze sword') && arms().includes('leather armour'));
  const [g, o] = s.adults(); g.trade = 'guard'; o.trade = 'forager'; s.known.push('bronze sword', 'iron sword', 'plate armour', 'leather armour', 'wooden shield', 'musket', 'bullets');
  for (const i of ['bronze sword', 'iron sword', 'musket', 'plate armour', 'leather armour', 'wooden shield']) s.stock[i] = 1; s.equip(g); s.equip(o);
  assert.deepEqual([g.gear.weapon, g.gear.armour, g.gear.shield], ['iron sword', 'plate armour', 'wooden shield'], 'a gun with no bullets is no use'); assert.ok(!o.gear.weapon); s.stock.bullets = 4; s.equip(g); assert.equal(g.gear.weapon, 'musket'); assert.equal(s.stock['iron sword'], 1);
  assert.ok(might(s, g) > might(s, o)); assert.ok(through(s, g) < 0.7); shoot(s, [g]); assert.equal(s.stock.bullets, 2); g.trade = 'forager'; s.equip(g); assert.ok(!g.gear.weapon && !g.gear.armour); assert.equal(s.stock.musket, 1);
  for (const i of ['musket', 'plate armour', 'arrows', 'iron shield']) assert.ok(effects(s, i).length > 1, i);
});

test('a guard on watch catches thieves, and soldiers go first on a raid', () => {
  const s = new Sim({ seed: 37 }), [g, v, o] = s.adults(); g.trade = 'guard'; g.skills.guard = 100; s.crimes.push({ id: 1, day: 1, status: 'closed' }); s.buildBoard(); const job = s.board.find(j => j.kind === 'guard'); assert.ok(job); assert.ok(!s.mayWork(v, job)); assert.ok(s.startJob(g, job));
  for (const p of [g, v, o]) { p.x = s.home.x; p.y = s.home.y; } s.r = () => 0.5; o.gear.fun = 'bone flute'; steal(s, v, { gear: 'fun', item: 'bone flute', n: 1, owner: o.id }); assert.equal(o.gear.fun, 'bone flute'); assert.ok(!v.gear.fun); const c = s.crimes.at(-1); assert.match(c.text, /tried to take/); assert.ok(c.seen); assert.ok(sentence(s, c, 'amends')); assert.equal(o.gear.fun, 'bone flute');
  const { a } = neighbours(37); a.villagers[0].trade = 'leader'; vex(a, 50); assert.ok(decide(a, 'war')); assert.ok(decide(a, 'raid')); for (const p of a.villagers) { p.sick = false; p.traits = ['shy']; for (const k in p.needs) p.needs[k] = 95; } const two = a.villagers.filter(p => p.age >= 18 && p.age <= 50 && p.trade !== 'leader').slice(0, 2); for (const p of two) p.trade = 'soldier';
  a.known.push('bronze sword'); a.stock['bronze sword'] = 2; muster(a); assert.deepEqual(a.raid.members.slice().sort(), two.map(p => p.id).sort()); assert.ok(two.every(p => p.gear.weapon === 'bronze sword'));
  const old = JSON.parse(JSON.stringify(s)); for (const p of old.villagers) { delete p.skills.soldier; delete p.skills.guard; } const back = Sim.load(old); assert.ok(back.villagers.every(p => p.skills.soldier > 0 && p.skills.guard > 0)); back.tick();
});

test('bandages are for wounds and medicine for the ill', () => {
  const s = new Sim({ seed: 37 }), [h, a, b] = s.adults(); h.skills.healer = 0; for (const v of s.villagers) { v.sick = false; v.health = 100; }
  assert.equal(treat(s), null); s.known.push('sharp flake', 'bandages', 'herbal medicine'); s.stock.bandages = 3; assert.equal(treat(s), null, 'nobody needs help');
  a.sick = { kind: 'water', name: 'water fever', cause: 'x', day: 1 }; assert.equal(treat(s), null, 'a bandage does nothing for a fever'); s.stock['herbal medicine'] = 2; assert.equal(treat(s).m.id, 'herbal medicine');
  b.sick = { kind: 'battle', name: 'a battle wound', cause: 'x', day: 1 }; b.health = 40; assert.deepEqual([treat(s).p, treat(s).m.id], [b, 'bandages']); const open = drain(b), sleep = passes(b);
  s.buildBoard(); s.r = () => 0.99; h.steps = []; assert.ok(s.startJob(h, s.board.find(j => j.kind === 'heal'))); assert.match(h.doing, /Bandaging/); s.runStep(h, h.steps.find(x => x.do === 'heal')); const st = h.steps.find(x => x.do === 'heal'); st.t = 0; h.steps = [st]; h.x = b.x; h.y = b.y; s.endStep?.(h, st);
  for (let i = 0; i < 12 && !b.sick?.dressed; i++) s.tick(); assert.ok(b.sick.dressed); assert.ok(drain(b) < open && passes(b) > sleep); assert.equal(s.stock.bandages, 2); assert.notEqual(treat(s)?.m.id, 'bandages', 'one is enough');
  b.sick = false; b.health = 60; b.hurt = s.tickNo; a.sick = false; assert.equal(treat(s).m.id, 'bandages', 'and for somebody knocked about in a fight'); assert.ok(effects(s, 'bandages').some(e => /Health/.test(e)));
});

test('people equip what they use, and a choice of the player is kept', () => {
  const s = new Sim({ seed: 41 }), [w, h, k] = s.adults(); const put = (o) => { for (const [i, n] of Object.entries(o)) { if (!s.knows(i)) s.known.push(i); s.stock[i] = n; } };
  for (const v of s.villagers) { v.inv = {}; v.gear = {}; v.trade = null; } w.trade = 'woodcutter'; h.trade = 'hunter'; k.trade = 'cook';
  const you = (who, slot, item) => influence(s, { kind: 'equip', who: who.id, slot, item }), left = i => s.stock[i] || 0;
  put({ 'stone axe': 2, bow: 2, 'hide clothes': 1, 'woven clothes': 1, basket: 1, 'wooden shield': 1, 'leather armour': 1 });
  assert.equal(holding(s, w), null); assert.ok(s.takeTool(w, 'chop')); assert.equal(holding(s, w), 'stone axe'); s.finish(w); assert.equal(holding(s, w), 'stone axe', 'the tool of their trade stays in hand');
  assert.ok(s.takeTool(k, 'chop')); assert.equal(holding(s, k), 'stone axe'); s.finish(k); assert.equal(holding(s, k), null, 'and one for another job is put away');
  s.equip(k); assert.equal(k.gear.clothing, 'woven clothes'); you(k, 'clothing', 'hide clothes'); assert.equal(left('woven clothes'), 1); s.equip(k); assert.equal(k.gear.clothing, 'hide clothes', 'not swapped back for a better one');
  you(k, 'clothing', 'auto'); assert.equal(k.gear.clothing, 'woven clothes'); you(k, 'clothing', 'none'); s.equip(k); assert.ok(!k.gear.clothing); assert.equal(left('woven clothes'), 1);
  you(h, 'weapon', 'bow'); s.equip(h); assert.equal(h.gear.weapon, 'bow', 'nobody has to be a soldier to carry one'); assert.equal(s.holdsCap(h, 'hunt').lvl, 2); assert.equal(holding(s, h), 'bow'); assert.ok(!h.inv.bow);
  for (let i = 0; i < 60; i++) s.useTool(h, 'hunt', 2); assert.ok(!h.gear.weapon, 'it wears out like any tool'); s.equip(h); assert.ok(!h.picked.weapon);
  assert.throws(() => you(k, 'shield', 'bow'), /cannot go there/); assert.throws(() => you(k, 'hat', 'bow'), /no such place/); s.stock['wooden shield'] = 0; assert.throws(() => you(k, 'shield', 'wooden shield'), /no wooden shield left/); s.stock['wooden shield'] = 1;
  const child = s.addVillager({ sex: 'f', age: 8 }); assert.throws(() => you(child, 'armour', 'leather armour'), /too young/); assert.ok(!child.gear.armour && left('leather armour') === 1);
  assert.deepEqual(defences(s, k).sort(), ['leather armour', 'wooden shield']); const a = parseAction('EQUIP wooden shield', [], s); assert.ok(s.act(k, a)); s.equip(k); assert.equal(k.gear.shield, 'wooden shield'); assert.equal(parseAction('EQUIP moonbeam', [], s), null);
  s.tickNo += DAY * 3; s.equip(k); assert.ok(!k.gear.shield, 'the fright passes and it goes back'); assert.equal(left('wooden shield'), 1);
  const seen = JSON.parse(JSON.stringify(s.snapshot())); assert.equal(seen.villagers.find(v => v.id === w.id).hand, 'stone axe'); assert.ok(seen.rack.shield.includes('wooden shield'));
});

test('beds are fitted to homes, for everyone who lives there', () => {
  const s = new Sim({ seed: 43 }), [a, b, c] = s.adults(); s.known.push('lean-to', 'reed bed'); s.structures = []; s.place('lean-to'); s.place('lean-to'); const [one, two] = s.structures; for (const v of s.villagers) v.house = null;
  const lie = (v, h) => { v.house = h.id; v.x = h.x; v.y = h.y; v.steps = [{ do: 'sleep', t: 50, bed: h.id }]; }; lie(a, one); lie(b, one); lie(c, two);
  const cold = feels(s, a, 0, []); assert.equal(bedless(s).length, 2); s.stock['reed bed'] = 1; fitBeds(s); assert.equal(one.bed, 'reed bed', 'the fullest home comes first'); assert.ok(!two.bed && !s.stock['reed bed']);
  assert.equal(feels(s, a, 0, []), cold + 3); const e = [a, b, c].map(v => { v.needs.energy = 10; s.runStep(v, v.steps[0]); return v.needs.energy; }); assert.ok(e[0] === e[1] && e[0] > e[2], e.join());
  s.custom['feather bed'] = { id: 'feather bed', custom: true, kind: 'bed', value: 40, needs: [{ any: ['plant fibre'], qty: 2 }], process: 'weave', desc: 'soft', words: '', trade: 'crafter', era: 0, qty: 1 }; s.known.push('feather bed'); s.stock['feather bed'] = 2;
  fitBeds(s); assert.equal(one.bed, 'feather bed'); assert.equal(two.bed, 'feather bed'); assert.equal(s.stock['reed bed'], 1, 'the old one goes back to the stores'); fitBeds(s); assert.equal(one.bed, 'feather bed');
  assert.ok(!rack(s).bed); assert.throws(() => influence(s, { kind: 'equip', who: a.id, slot: 'bed', item: 'reed bed' }), /no such place/);
  // Beds people carried about in an older save go into their homes, and spare ones back to what they were made of.
  const old = JSON.parse(JSON.stringify(s)); for (const h of old.structures) delete h.bed; old.stock['plant fibre'] = 0; for (const v of old.villagers.slice(0, 5)) v.gear.bed = 'reed bed';
  const now = Sim.load(old); assert.ok(now.structures.every(h => h.bed === 'reed bed')); assert.ok(now.villagers.every(v => !v.gear.bed)); assert.equal(now.stock['plant fibre'], 15); assert.ok(now.snapshot().goods['reed bed']);
});

test('every task says whether doing it needs an AI call or simple logic', async () => {
  const s = new Sim({ seed: 44 }), [v, o] = s.adults(), kid = s.addVillager({ sex: 'm', age: 2, parents: [v, o] }), view = () => s.snapshot().villagers.find(x => x.id === v.id), job = def => ({ kind: 'job', job: def.key || def.kind, def, text: def.kind }), marks = plan => { v.plan = plan; return view().queue.map(q => q.by); };
  s.aiOn = true; const odd = { id: 7, idea: { name: 'wobble frame', purpose: 'x', process: 'bind', ingredients: { hide: 1, salt: 1 } }, puzzle: 'cordage', problem: 'x', tick: s.tickNo }, sure = { ...odd, id: 8, idea: { ...odd.idea, verdict: { works: true } } }, real = { ...odd, id: 9, idea: { name: 'cordage', purpose: 'x', process: 'weave', ingredients: { 'plant fibre': 3 } } }; s.pending = [odd, sure, real];
  const all = [{ kind: 'talk', who: o.id, text: 'talk' }, { kind: 'talk', who: kid.id, text: 'play with a baby' }, job({ kind: 'invent' }), job({ kind: 'gather', item: 'stick', key: 'gather:stick' }), job({ kind: 'test', exp: 7, key: 'test:7' }), job({ kind: 'test', exp: 8, key: 'test:8' }), job({ kind: 'test', exp: 9, key: 'test:9' }), job({ kind: 'voyage' }), { kind: 'play', text: 'play' }, { kind: 'rest', text: 'rest' }];
  assert.deepEqual(marks(all), ['ai', 'logic', 'ai', 'logic', 'ai', 'logic', 'logic', 'ai', 'logic', 'logic']);
  // The mark on what they are doing now matches the calls that are really made.
  v.plan = []; v.steps = []; o.steps = []; s.asks = []; s.socialise(v, o); assert.equal(view().by, 'ai'); s.converse(v, o); assert.equal(s.asks.length, 1); s.converse(v, kid); assert.equal(s.asks.length, 1);
  v.steps = [{ do: 'gather' }]; assert.equal(view().by, 'logic'); v.steps = [{ do: 'test', exp: 7 }]; assert.equal(view().by, 'ai'); s.asks = []; s.runExperiment(v, sure); s.runExperiment(v, real); assert.equal(s.asks.length, 0); s.runExperiment(v, odd); assert.equal(s.asks[0].type, 'judge');
  s.pending = [odd]; v.task = { key: 'test:7', kind: 'test', exp: 7, text: 'Try an idea: wobble frame', need: { hide: 1 }, since: 0 }; v.steps = [{ do: 'gather' }]; assert.deepEqual([view().by, view().task.by], ['logic', 'ai'], 'fetching for it needs no call'); v.task = null; v.steps = []; assert.equal(view().by, null);
  s.aiOn = false; assert.ok(marks(all).every(b => b === 'logic'));
});

test('failures say what they were for, and problems keep what was tried and what worked', () => {
  const s = new Sim({ seed: 45 }), v = s.adults()[0], get = k => s.snapshot().problems.find(p => p.key === k); s.known.push('sharp flake'); s.add('sharp flake', 2);
  const idea = (name, ingredients, process = 'grind') => ({ name, purpose: 'x', process, ingredients }), exp = (puzzle, i) => ({ id: 1, idea: i, puzzle, problem: `long words about ${puzzle}`, byName: v.name });
  s.failExperiment(v, exp('lean-to', idea('mud pile', { clay: 2 })), 'it slumps'); notice(s);
  assert.equal(s.snapshot().notes.at(-1).problem, RECIPES['lean-to'].why); assert.equal(s.snapshot().notes.at(-1).by, v.name);
  assert.deepEqual(get('shelter').attempts.map(n => n.by), [v.name], 'tries from before it was seen as a problem count'); assert.match(get('shelter').attempts[0].text, /mud pile.*slumps/); assert.ok(!get('fire').attempts.length);
  s.dropIdea(v, idea('leaf hat', { 'palm leaf': 1 }), { id: 'lean-to', text: 'x' }, 'it is only a hat'); for (let i = 0; i < 6; i++) s.failExperiment(v, exp('lean-to', idea(`wall ${i}`, { clay: 1 })), 'no'); assert.equal(get('shelter').attempts.length, 5); assert.equal(get('shelter').earlier, 3); assert.match(get('shelter').attempts[0].text, /wall 5/);
  const used = Object.fromEntries(RECIPES['lean-to'].needs.map(n => [n.any[0], n.qty])); s.discover(v, RECIPES['lean-to'], exp('lean-to', idea('lean-to', used, RECIPES['lean-to'].process))); notice(s);
  const done = get('shelter'); assert.equal(done.solved.who, v.name); assert.deepEqual(done.solved.how, { process: RECIPES['lean-to'].process, ingredients: used }); assert.equal(done.attempts.length, 5);
  assert.equal(s.snapshot().known.find(k => k.id === 'lean-to').problem, RECIPES['lean-to'].why);
  // Older saves have neither, so they fall back on the notes and the usual recipe.
  const old = JSON.parse(JSON.stringify(s)); delete old.discoveries['lean-to'].with; for (const p of old.problems) delete p.attempts; for (const n of old.notes) { delete n.by; delete n.problem; }
  old.notes.push({ day: s.day + 2, puzzle: 'hut', text: 'build stone for "late hut": no' });
  const w = Sim.load(old); notice(w); const p = w.snapshot().problems.find(p => p.key === 'shelter'); assert.ok(!p.attempts.some(n => /late hut/.test(n.text)), 'only tries made before it was solved'); assert.equal(p.solved.how.process, RECIPES['lean-to'].process); assert.ok(p.attempts.length); assert.equal(w.snapshot().notes.at(-2).problem, RECIPES['lean-to'].why);
});

test('families hear about a better kind of home, and choose for themselves to upgrade theirs', async () => {
  const { upgradeFor, upgrader } = await import('../src/upgrades.js');
  const s = new Sim({ seed: 46 }), [a, b, c] = s.adults(); s.villagers = [a, b, c]; for (const v of s.villagers) Object.assign(v, { partner: null, parents: [], sick: false, steps: [], plan: [], age: 30 }); a.partner = b.id; b.partner = a.id;
  s.known.push('sharp flake', 'campfire', 'lean-to', 'reed bed', 'stone axe', 'digging stick'); s.structures = []; s.place('campfire', s.home); s.structures[0].fuel = 144; s.place('lean-to'); s.place('lean-to'); const [, one, two] = s.structures; a.house = b.house = one.id; c.house = two.id; one.bed = 'reed bed'; one.made = { stick: 8, cordage: 3 };
  s.stock = { berries: 200, 'stone axe': 3, 'sharp flake': 4, 'digging stick': 3, stick: 20 }; s.stores = {}; s.buildBoard(); assert.equal(upgradeFor(s, a), null, 'nothing better is known');
  s.known.push('hut'); s.buildBoard(); assert.match(s.log.at(-1).text, /families wonder about upgrading/); for (const v of s.villagers) assert.match(v.memories.at(-1).text, /turn our lean-to into a hut/); const told = s.log.length; s.buildBoard(); assert.equal(s.log.length, told, 'said once');
  const job = upgradeFor(s, a); assert.equal(job.recipe, 'hut'); assert.equal(job.place, one.id); assert.ok(!s.board.some(j => j.kind === 'upgrade'), 'never on the village board'); assert.equal(s.startJob(c, job), false, 'only those who live there');
  // The AI is told, and nothing happens unless it says so.
  const asked = [], m = new Mind({ ready: true, compact: false, json: async (sys, text) => { asked.push(text); const code = text.match(/Upgrading their own home \((J\d+)\)/)?.[1]; return { do: asked.length === 1 ? ['PLAY'] : [code, code], thought: 'x' }; } }, s);
  await m.plan({ who: [a.id], whole: false }); assert.match(asked[0], /Home is a lean-to for 4, with 2 living there.*a hut: room for 6.*their own choice/); assert.ok(!a.plan.some(p => p.def?.kind === 'upgrade'));
  a.plan = []; await m.plan({ who: [a.id], whole: false }); assert.equal(a.plan[0].def.kind, 'upgrade'); while (s.hour < 8 || s.hour > 9) s.tickNo++; for (const v of s.villagers) for (const k in v.needs) v.needs[k] = 95; s.structures[0].fuel = 144; s.foodDays = 3;
  assert.ok(s.act(a, a.plan.shift())); assert.equal(upgrader(s, one.id), a); assert.equal(upgradeFor(s, b), null, 'one of them is enough'); assert.ok(upgradeFor(s, c), 'neighbours decide for themselves'); assert.equal(s.snapshot().structures.find(h => h.id === one.id).next.on, a.id);
  const sticks = () => (s.stock.stick || 0); a.steps = []; a.task = null; a.job = null; Object.assign(s.stock, { log: 8, clay: 6, 'plant fibre': 6, stick: 20 }); s.stores = {}; const before = sticks(); assert.ok(s.startJob(a, upgradeFor(s, a))); assert.match(a.doing, /^Upgrading the lean-to to a hut|^Upgrading the .* Home to a hut/);
  for (let i = 0; i < 600 && a.steps.length; i++) { const x = a.steps[0]; if (s.runStep(a, x) && a.steps[0] === x) a.steps.shift(); }
  assert.equal(one.type, 'hut'); assert.equal(s.structures.length, 3); assert.equal(one.bed, 'reed bed'); assert.ok(a.house === one.id && b.house === one.id); assert.equal(sticks(), before + 8, 'the old materials come back'); assert.equal(s.stock.cordage, 3); assert.equal(one.made.log, 5); assert.equal(one.upgraded.from, 'lean-to');
  assert.equal(two.type, 'lean-to'); assert.equal(upgradeFor(s, a), null); s.foodDays = 0.3; assert.equal(upgradeFor(s, c), null, 'not while food is short'); s.foodDays = 3; b.house = null; assert.equal(upgradeFor(s, c), null, 'nor while somebody has no roof');
});

test('two people can see each other differently, and old islands get views of their own', async () => {
  const { opinion, feel, firstViews } = await import('../src/feelings.js');
  const s = new Sim({ seed: 4 }), [a, b] = s.villagers; s.rel = {}; s.bond(a, b).aff = 10;
  assert.equal(opinion(s, a, b), 10); feel(s, a, b, -30); assert.ok(Math.abs(opinion(s, a, b) + 20) < 1e-9); assert.ok(opinion(s, b, a) > -5, 'only a little comes back');
  assert.equal(s.relLabel(a, b), 'rival'); assert.equal(s.relLabel(b, a), 'acquaintance');
  s.bond(a, b).met = 1; const [r] = s.snapshot().rels; assert.deepEqual([r.ab, r.ba].sort((x, y) => x - y), [-20, 1]);
  s.rel = { [s.key(a, b)]: { aff: 30, rom: 0, met: 9, spark: 1 } }; firstViews(s); assert.ok(Object.keys(s.bond(a, b).lean).length === 2 && Math.abs(opinion(s, a, b) - 30) <= 12);
  for (let i = 0; i < 60; i++) feel(s, a, b, -50); assert.ok(opinion(s, a, b) >= -100 && opinion(s, b, a) >= -100);
});
test('roads go round fields and buildings, fill in closed squares, and run right up to a bridge', async () => {
  const { T, idx, findPath } = await import('../src/world.js'), { tidyRoads, fields, isRoad, roadList } = await import('../src/roads.js');
  const s = new Sim({ seed: 9 }), t = s.world.tiles; t.fill(T.GRASS); s.world.nodes = []; s.structures = []; s.roads = {}; s.bridges = [];
  for (let x = 10; x <= 30; x++) s.roads[idx(x, 10)] = 8;
  s.structures.push({ id: 900, type: 'animal pen', x: 20, y: 10 }); tidyRoads(s); const shut = fields(s);
  assert.ok([...shut].every(i => !s.roads[i])); const way = findPath(t, 10, 10, 30, 10, s.roads, null, shut); assert.ok(way.every(([x, y]) => isRoad(s, x, y)), 'the road carries on round the field');
  s.structures = [{ id: 901, type: 'hut', x: 14, y: 10 }]; tidyRoads(s); for (const [a, b] of [[-1, -1], [0, -1], [1, 1], [0, 1], [-1, 0]]) assert.ok(isRoad(s, 14 + a, 10 + b)); assert.ok(roadList(s).some(([x, y]) => x === 14 && y === 10));
  s.structures = []; s.roads = {}; for (const [x, y] of [[5, 4], [5, 6], [4, 5], [6, 5]]) s.roads[idx(x, y)] = 8; tidyRoads(s); assert.ok(isRoad(s, 5, 5));
  s.roads = {}; for (let y = 0; y < 50; y++) t[idx(20, y)] = T.RIVER; s.bridges = [{ id: 1, tiles: [[20, 10]], ends: [[19, 10], [21, 10]] }]; for (let x = 10; x < 18; x++) s.roads[idx(x, 10)] = 8;
  tidyRoads(s); assert.ok(isRoad(s, 18, 10) && isRoad(s, 19, 10)); assert.ok(!isRoad(s, 21, 10));
});
test('the best boat goes out, and a motorboat needs petrol', async () => {
  const { bestBoat, setOff, about } = await import('../src/boats.js');
  const s = new Sim({ seed: 3 }); s.stock.petrol = 0; assert.equal(s.boat(), null); for (const b of ['canoe', 'sailing ship', 'motorboat']) s.place(b);
  assert.equal(s.boat().type, 'sailing ship'); s.add('petrol', 1); assert.equal(s.boat().type, 'motorboat'); assert.equal(setOff(s, bestBoat(s)), 'motorboat'); assert.equal(s.boat().type, 'sailing ship');
  assert.match(about('canoe')[0], /16 goods/); assert.equal(about('hut').length, 0);
});

test('eggs are cooked when there are plenty of them', () => {
  const s = new Sim({ seed: 5 }), v = s.villagers.find(v => v.age >= 18), r = s.recipe('grilled food'); s.known.push('campfire', 'grilled food'); s.place('campfire'); s.structures.at(-1).fuel = 200; s.stock = {}; s.stores = {};
  s.add('eggs', 20); s.add('fish', 3); v.steps = []; v.job = null; v.x = s.home.x; v.y = s.home.y;
  assert.ok(s.startJob(v, { kind: 'craft', recipe: r.id, key: 'c', text: 'Make grilled food' })); assert.equal(v.doing, 'Cooking eggs'); assert.equal(s.info('eggs (cooked)').food, 40);
});

test('conditions say what they do and why, and the same food again and again makes people look for something else', async () => {
  const { conditions, tiredOf, soak, affect, troubles } = await import('../src/conditions.js');
  const s = new Sim({ seed: 6 }), v = s.villagers.find(v => v.age > 20), eat = () => { v.needs.food = 60; s.eat(v); }; s.stock = {}; s.stores = {}; v.meals = []; v.needs.comfort = 60;
  assert.deepEqual(conditions(s, v), []); s.add('coconut', 40); for (let i = 0; i < 4; i++) eat();
  assert.equal(tiredOf(v), 'coconut'); const [c] = conditions(s, v); assert.match(c.from, /eating coconut 4 meals running/); assert.equal(c.effects.Fun, -1); assert.match(v.memories.at(-1).text, /tired of eating coconut/); assert.match(troubles(s, v), /other than coconut/);
  const fun = v.needs.fun = 50; for (let i = 0; i < 6; i++) affect(s, v, []); assert.ok(Math.abs(fun - 1 - v.needs.fun) < 1e-9, 'one an hour, as it says');
  s.add('berries', 20); eat(); assert.equal(v.meals.at(-1), 'berries', 'the filling food is passed over for a change'); assert.equal(tiredOf(v), null);
  soak(v, 'crossing the river', true); assert.equal(conditions(s, v)[0].from, 'crossing the river'); for (let i = 0; i < 12; i++) affect(s, v, []); assert.ok(!v.wet);
  v.sick = { kind: 'stomach', name: 'food poisoning', cause: 'eating raw eggs', day: 1 }; assert.deepEqual([conditions(s, v)[0].effects.Health, conditions(s, v)[0].from], [-0.6, 'eating raw eggs']);
});

test('warm clothes go home in the summer heat and come back out when it turns cold', async () => {
  const { sweating, peak, change } = await import('../src/wardrobe.js'), { conditions } = await import('../src/conditions.js');
  const s = new Sim({ seed: 8 }), v = s.villagers.find(v => v.age > 20); s.place('hut'); const h = s.structures.at(-1); v.house = h.id; v.steps = []; v.gear = { clothing: 'woven clothes' }; v.picked = {};
  const at = (day, hour) => { s.tickNo = day * DAY + hour * 6; }; at(4, 15); assert.ok(peak(s) > 20, 'midsummer'); v.x = h.x + 9; v.y = h.y;
  assert.match(sweating(s, v), /woven clothes/); const hot = conditions(s, v).find(c => c.key === 'hot'); assert.ok(hot.effects.Comfort < 0 && /in this heat/.test(hot.from));
  assert.equal(change(s, v), 'off'); assert.ok(s.changeClothes(v)); assert.equal(v.doing, 'Taking warm clothes home'); for (let i = 0; i < 99 && v.steps.length; i++) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); }
  assert.equal(v.packed, 'woven clothes'); assert.ok(!v.gear.clothing && !s.stock['woven clothes']); assert.equal(sweating(s, v), null);
  s.known.push('hide clothes'); s.add('hide clothes', 1); s.equip(v); assert.ok(!v.gear.clothing, 'nothing warm goes on in the heat');
  at(10, 15); assert.equal(change(s, v), 'on'); v.x = h.x; v.y = h.y; v.steps = [{ do: 'play', t: 5 }]; v.changed = undefined; v.steps = []; assert.ok(s.changeClothes(v)); for (let i = 0; i < 99 && v.steps.length; i++) { const x = v.steps[0]; if (s.runStep(v, x) && v.steps[0] === x) v.steps.shift(); }
  assert.equal(v.gear.clothing, 'woven clothes'); assert.ok(!v.packed);
});

test('houses ringed by road stand on it, and fat blocks of road are trimmed to one road', async () => {
  const { T, idx } = await import('../src/world.js'), { tidyRoads, trim, isRoad, roadList } = await import('../src/roads.js');
  const s = new Sim({ seed: 9 }), t = s.world.tiles; t.fill(T.GRASS); s.world.nodes = []; s.structures = []; s.bridges = []; s.home = { x: 45, y: 45 };
  const lay = l => { s.roads = {}; for (const [x, y] of l) s.roads[idx(x, y)] = 8; }, shown = (x, y) => roadList(s).some(r => r[0] === x && r[1] === y), line = (x0, x1, y) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
  s.structures = [{ id: 1, type: 'hut', x: 15, y: 10 }]; lay(line(10, 20, 10)); tidyRoads(s); assert.ok(shown(15, 10) && isRoad(s, 15, 9) && isRoad(s, 14, 11), 'no gap under it');
  lay(line(10, 15, 10)); tidyRoads(s); assert.ok(!shown(15, 10) && shown(14, 10), 'a road that ends there stops at the door');
  s.structures = []; lay([...line(10, 15, 10), ...line(15, 20, 11), [14, 11]]); trim(s); const all = Object.keys(s.roads).map(Number);
  assert.ok(!all.some(i => [1, 48, 49].every(d => all.includes(i + (d === 1 ? 1 : d === 48 ? idx(0, 1) : idx(1, 1))))), 'no block left'); assert.ok(isRoad(s, 10, 10) && isRoad(s, 20, 11));
  const met = [all[0]]; for (const p of met) for (const q of all) if (!met.includes(q) && Math.abs(p % idx(0, 1) - q % idx(0, 1)) < 2 && Math.abs(Math.floor(p / idx(0, 1)) - Math.floor(q / idx(0, 1))) < 2) met.push(q); assert.equal(met.length, all.length, 'still one road');
  lay([4, 5, 6].flatMap(y => line(4, 6, y))); trim(s); assert.equal(Object.keys(s.roads).length, 9, 'a filled square stays');
});

test('an idea that fails can turn out to be good for something else', async () => {
  let verdict = {}, asked = '';
  await fakeNvidia(b => { const t = b.messages[0].content; if (t.includes('laws of nature')) { asked = t; return answer(verdict); } return answer({ thought: 'Hm', name: 'coconut-fish trap', purpose: 'traps fish', process: 'carve', ingredients: { coconut: 1 } }); }, async base => {
    const s = new Sim({ seed: 33 }), m = new Mind(rig(base), s), v = s.villagers.find(v => v.age >= 18), puzzle = { id: 'fishing spear', text: 'Fish slip through our hands.' }; s.aiOn = true;
    const cup = { name: 'Coconut Cup', kind: 'container', same: 'waterskin', cap: 'none', value: 70, description: 'holds water to drink' };
    const attempt = async o => { verdict = { works: false, reason: 'Coconuts cannot trap slippery fish effectively.', ...o }; s.finish(v); v.job = 'invent'; v.puzzle = puzzle; v.steps = [{ do: 'ponder', t: 1e6 }]; v.idea = null; await m.invent({ vid: v.id, puzzle }); assert.ok(v.idea); s.propose(v, v.idea, puzzle); s.runExperiment(v, s.pending[0]); return s.notes.at(-1).text; };
    assert.match(await attempt({ instead: cup }), /slippery fish effectively; it won't do for that, but it works as a coconut cup/); assert.match(asked, /"instead"/);
    assert.ok(s.knows('coconut cup') && !s.knows('fishing spear') && !s.knows('waterskin')); assert.equal(s.fails['fishing spear'], 1);
    const r = s.recipe('coconut cup'); assert.deepEqual([r.kind, r.caps, r.needs[0].any], ['container', { hold: 1 }, ['coconut']]); assert.match(s.discoveries['coconut cup'].problem, /coconut-fish trap/); assert.ok(s.accessible('water'), 'they can fetch water in it');
    s.add('coconut cup', 1); v.gear = {}; v.picked = {}; s.equip(v); assert.equal(v.gear.container, 'coconut cup');
    // Nothing is learned from a use they already have covered, one that isn't clear, or none at all.
    assert.match(await attempt({ instead: { ...cup, name: 'coconut bowl' } }), /it could be a coconut bowl, but that is hardly better than coconut cup/); assert.ok(!s.knows('coconut bowl'));
    for (const instead of [null, 'a pot', { name: 'none', kind: 'none' }, { ...cup, name: 'orb', kind: 'magic' }, { ...cup, name: 'reed shield' }, { ...cup, name: 'shell rattle', kind: 'fun', value: 20 }]) assert.match(await attempt({ instead }), /slippery fish effectively$/);
    const n = s.known.length; Sim.load(JSON.parse(JSON.stringify(s))); assert.equal(s.known.length, n);
  });
});

test('people who have not discovered fire never speak of it, only of what they lack', async () => {
  const FIRE = /fire|flame|burn|cook|roast|boil|smok/i, sent = [];
  await fakeNvidia(b => {
    sent.push(b.messages); const t = b.messages[0].content;
    if (t.includes('conversations between people')) return answer({ talks: [{ n: 1, lines: [{ who: 'A', text: 'We need a warm fire tonight.' }, { who: 'B', text: 'Yes, and cooked meat by the fire!' }], feeling: 2, memory: 'talked about building a campfire' }] });
    return answer({ do: 'REST, PLAY', thought: 'If only we had fire.', goal: 'Build a big fire' });
  }, async base => {
    const s = new Sim({ seed: 35 }), m = new Mind(rig(base), s), [a, b] = s.villagers.filter(v => v.age >= 18); s.aiOn = true; s.remember(a, 'shivered without a fire'); s.board || s.buildBoard();
    await m.talk({ pairs: [{ a: a.id, b: b.id }] }); await m.plan({ who: [a.id] });
    const said = () => [a.thought, a.goal, a.say?.text, b.say?.text, a.memories.at(-1).text, s.log.at(-1).text].join(' | ');
    assert.ok(!FIRE.test(said()), said()); assert.match(said(), /way of keeping warm/); assert.equal(a.thought, 'If only we had a way of keeping warm.');
    for (const [sys, user] of sent) { assert.match(sys.content, /never seen|ever seen or heard of fire/); assert.ok(!/\bfires?\b/i.test(user.content), 'the AI is not shown the word'); }
    for (const [x, y] of [['We have no fire', 'We have no way of keeping warm'], ['I sat by the fire.', 'I sat somewhere warm.'], ['Fire would help', 'A way of keeping warm would help'], ['Cook the fish', 'Prepare the fish'], ['Boiled water is good', 'Safer water is good'], ['Ember Isle is home', 'Ember Isle is home']]) assert.equal(spoken(s, x), y);
    // An older save forgets the word too, and once fire is known people talk about it freely.
    a.goal = 'light a fire'; const old = Sim.load(JSON.parse(JSON.stringify(s))); assert.ok(!FIRE.test(old.v(a.id).goal));
    s.known.push('campfire'); a.goal = ''; a.plan = []; await m.plan({ who: [a.id] }); assert.equal(a.goal, 'Build a big fire'); assert.ok(!/ever seen or heard of fire/.test(sent.at(-1)[0].content));
  });
});

test('the page is told how warm each spot is and where people are walking', async () => {
  const { feels, temperature, HEAT } = await import('../src/climate.js'), { route } = await import('../src/roads.js');
  const s = new Sim({ seed: 12 }), v = s.villagers.find(v => v.age > 20); s.known.push('campfire'); s.place('campfire'); s.structures.at(-1).fuel = 100; const f = s.structures.at(-1), seen = s.snapshot(), fire = seen.structures.find(x => x.id === f.id);
  assert.deepEqual([fire.lit, fire.reach, seen.heat], [true, 6, HEAT]); assert.ok(Math.abs(seen.air - temperature(s)) < 0.06);
  // What is shown for a square is what somebody with no warm clothes, standing still there, feels.
  v.gear = {}; v.steps = []; v.x = f.x; v.y = f.y; assert.ok(Math.abs(feels(s, v) - (seen.air + HEAT.fire)) < 0.06);
  assert.equal(route(v), undefined); v.steps = [{ do: 'walk', path: [[f.x + 1, f.y], [f.x + 2, f.y], [f.x + 3, f.y + 1], [f.x + 4, f.y + 2]] }];
  assert.deepEqual(s.snapshot().villagers.find(x => x.id === v.id).way, [[f.x + 2, f.y], [f.x + 4, f.y + 2]]); v.away = true; assert.equal(route(v), undefined);
});

test('stray cats and dogs make friends with one person and follow them everywhere', () => {
  const s = new Sim({ seed: 41 }), [v, o, w] = s.villagers; s.aiOn = false;
  assert.ok(strays(s, 'dog').length >= 1 && strays(s, 'cat').length >= 1);
  s.add('meat', 20); s.add('berries', 200); s.buildBoard();
  const job = s.board.find(j => j.key === 'befriend:dog'); assert.ok(job && s.mayWork(v, job));
  assert.ok(approach(s, v, job)); assert.equal(s.stock.meat, 19); assert.match(v.doing, /Making friends with a stray dog/);
  // Not every try works, but one of them soon does.
  let dog; for (let i = 0; i < 40 && !dog; i++) { s.tickNo++; befriend(s, v, strays(s, 'dog')[0].id); dog = petOf(s, v); }
  assert.ok(dog.name && dog.owner === v.id); assert.equal(mayBefriend(s, v), false); assert.equal(s.mayWork(v, job), false);
  // One pet each, never counted as livestock.
  befriend(s, v, strays(s, 'cat')[0].id); assert.equal(s.animals.filter(a => a.owner === v.id).length, 1);
  assert.equal(herd(s).length, 0); assert.notEqual(tameTarget(s), 'dog');
  for (const [x, y] of [[s.home.x + 3, s.home.y], [s.home.x - 5, s.home.y + 2]]) { v.x = x; v.y = y; s.tickNo += 9; roamPets(s); assert.ok(Math.hypot(dog.x - x, dog.y - y) < 2); }
  const seen = s.snapshot(); assert.equal(seen.villagers.find(x => x.id === v.id).pet.name, dog.name); assert.deepEqual(seen.animals.find(a => a[0] === dog.id).slice(4, 7), [1, v.id, dog.name]);
  // At night a dog sleeps on the ground just outside its person's house, or beside them when they have none.
  const hut = { id: 9002, type: 'hut', x: s.home.x + 3, y: s.home.y + 1 }, steps = v.steps, there = () => s.snapshot().animals.find(a => a[0] === dog.id)[7]; s.structures.push(hut); v.house = hut.id; v.x = hut.x; v.y = hut.y; v.steps = [{ do: 'sleep', t: 40 }]; roamPets(s);
  assert.ok(dog.asleep); assert.equal(there(), hut.id); assert.equal(Math.max(Math.abs(dog.x - hut.x), Math.abs(dog.y - hut.y)), 1); assert.ok(!s.structures.some(b => b.x === dog.x && b.y === dog.y));
  v.house = null; v.x = s.home.x + 5; v.y = s.home.y; roamPets(s); assert.deepEqual([dog.x, dog.y, there()], [v.x, v.y, 0]);
  v.steps = steps; roamPets(s); assert.ok(!dog.asleep); assert.equal(there(), null); s.structures.pop();
  // Strays sleep at night too, but not close to people or buildings.
  const cat = strays(s, 'cat')[0], close = () => Math.min(...[...s.structures, ...s.villagers].map(o => Math.hypot(o.x - cat.x, o.y - cat.y))), was = s.tickNo; Object.assign(cat, { x: s.home.x, y: s.home.y, held: 0 });
  s.tickNo = Math.ceil(was / 144) * 144; while (!(s.hour >= 21)) s.tickNo++; roamPets(s); assert.ok(!cat.asleep, 'it slips away first'); for (let i = 0; i < 40; i++) roamPets(s);
  assert.ok(cat.asleep); assert.ok(close() >= 4, `${close()} tiles off`); const { x: cx, y: cy } = cat; roamPets(s); assert.deepEqual([cat.x, cat.y], [cx, cy]); while (s.hour >= 21 || s.hour < 5) s.tickNo++; roamPets(s); assert.ok(!cat.asleep); s.tickNo = was;
  // It lasts through a save, and family takes it in when its person dies.
  const back = Sim.load(JSON.parse(JSON.stringify(s))); assert.equal(petOf(back, back.v(v.id)).name, dog.name);
  v.partner = o.id; o.partner = v.id; s.die(v, 'old age'); roamPets(s); assert.equal(dog.owner, o.id);
  o.partner = null; s.die(o, 'old age'); s.villagers.forEach(x => { x.parents = []; }); roamPets(s); assert.ok(!dog.owner && !dog.name && !dog.tame && w);
  // Islands from before there were any get some.
  const old = JSON.parse(JSON.stringify(s)); old.animals = old.animals.filter(a => !['dog', 'cat'].includes(a.kind)); const now = Sim.load(old); assert.ok(strays(now, 'cat').length && strays(now, 'dog').length);
});

test('tame animals need food, water and sleep, pets need warmth and to be social too, and wild ones need nothing', () => {
  const s = new Sim({ seed: 12 }), [dog] = strays(s, 'dog'), v = s.villagers[0], deer = s.animals.find(a => a.kind === 'deer'); s.foodDays = 3; Object.assign(dog, { owner: v.id, name: 'Moss', tame: true });
  s.place('animal pen'); const pen = s.structures.at(-1), goats = s.animals.filter(a => a.kind === 'goat').slice(0, 3), low = {}, doing = new Set(); for (const g of goats) Object.assign(g, { tame: true, pen: pen.id, x: pen.x, y: pen.y });
  for (let i = 0; i < 144 * 6; i++) { s.tickNo++; pen.feed = 24; v.steps = s.hour >= 22 || s.hour < 6 ? [{ do: 'sleep', t: 9 }] : []; tend(s); roam(s); roamPets(s); for (const a of [dog, ...goats]) { doing.add(a.doing); if (i > 144) for (const k of ['food', 'water', 'sleep']) low[k] = Math.min(low[k] ?? 100, a.needs[k]); } }
  for (const [k, n] of Object.entries(low)) assert.ok(n > 4, `${k} fell to ${n}`); for (const d of ['Drinking from the trough', 'Eating', 'Asleep']) assert.ok(doing.has(d), d);
  const shown = id => s.snapshot().animals.find(a => a[0] === id)[9]; assert.equal(shown(dog.id).length, 5); assert.equal(shown(goats[0].id).length, 3); assert.equal(shown(deer.id), null); assert.equal(shown(strays(s, 'cat')[0].id), null); assert.ok(!deer.needs);
  dog.owner = 0; dog.tame = false; tend(s); assert.equal(dog.needs, undefined);
});

test('wild animals drawn to the river by an older version go back to the hunting grounds', () => {
  const s = new Sim({ seed: 3 }), wild = s.animals.filter(a => !['dog', 'cat'].includes(a.kind)), at = s.dryNear(s.home.x, s.home.y); for (const a of wild) Object.assign(a, { x: at.x, y: at.y, needs: { food: 50, water: 20, sleep: 50 }, want: 'water' });
  tend(s); assert.ok(wild.every(a => !a.needs && !a.want && !a.busy)); assert.ok(new Set(wild.map(a => `${a.x},${a.y}`)).size > 5);
  const was = wild.map(a => [a.x, a.y]); tend(s); assert.deepEqual(wild.map(a => [a.x, a.y]), was, 'only the once');
});

test('a pen has water but only the food people bring, and a hungry herd gives less', () => {
  const s = new Sim({ seed: 12 }), v = s.villagers.find(v => v.age > 18); s.place('animal pen'); const pen = s.structures.at(-1), goats = s.animals.filter(a => a.kind === 'goat').slice(0, 3); for (const g of goats) Object.assign(g, { tame: true, pen: pen.id, x: pen.x, y: pen.y });
  const milk = () => { refreshPens(s); return s.world.nodes.find(n => n.type === 'dairy').max; }; tend(s); assert.equal(milk(), 15); pen.feed = 3;
  for (let i = 0; i < 144 * 5; i++) { s.tickNo++; tend(s); } assert.equal(pen.feed, 0); assert.ok(goats.every(g => g.needs.food < 15 && g.needs.water > 10)); assert.equal(milk(), 8); assert.ok(goats.some(g => /no food left/.test(g.doing) || g.doing === 'Asleep'));
  s.foodDays = 0.5; s.add('berries', 20); s.stock['plant fibre'] = 0; const berries = s.stock.berries, work = () => { for (let i = 0; i < 400 && v.steps.length; i++) if (s.runStep(v, v.steps[0])) v.steps.shift(); assert.equal(v.steps.length, 0, 'they get it done'); };
  // With nothing in store to spare, somebody cuts reeds and takes them straight there. A hungry village keeps its berries.
  s.buildBoard(); assert.ok(s.startJob(v, s.board.find(j => j.key === 'fodder'))); assert.match(v.doing, /^Gathering plant fibre for the animals/); work(); assert.ok(pen.feed >= 3, `${pen.feed}`); assert.equal(s.stock.berries, berries); assert.equal(s.stock['plant fibre'] || 0, 0); assert.ok(Math.hypot(v.x - pen.x, v.y - pen.y) < 3);
  pen.feed = 0;
  s.add('plant fibre', 30); s.buildBoard(); const job = s.board.find(j => j.key === 'fodder'); assert.equal(job.text, 'Bring food to the animal pen'); const had = s.stock['plant fibre'];
  assert.ok(s.startJob(v, job)); assert.equal(v.doing, 'Feeding the animals'); const took = had - s.stock['plant fibre']; assert.ok(took > 0);
  work(); assert.equal(pen.feed, took); assert.equal(s.snapshot().structures.find(x => x.id === pen.id).feed, took);
  for (let i = 0; i < 144; i++) { s.tickNo++; pen.feed = 20; tend(s); } assert.equal(milk(), 15);
  // Put down half way, it goes back into store.
  pen.feed = 0; s.add('plant fibre', 30); s.buildBoard(); const before = s.stock['plant fibre']; assert.ok(s.startJob(v, s.board.find(j => j.key === 'fodder'))); s.cancel(v); assert.equal(s.stock['plant fibre'], before);
});

test('a pet that wants attention asks somebody, who stops to pet it, and hearts show', () => {
  const s = new Sim({ seed: 12 }), [dog] = strays(s, 'dog'), [v, o] = s.villagers.filter(v => v.age > 18), others = s.villagers.filter(x => x !== v && x !== o); s.tickNo = 70; for (const x of others) x.away = true;
  Object.assign(dog, { owner: v.id, name: 'Moss', tame: true, x: s.home.x, y: s.home.y, held: 0 }); v.x = s.home.x; v.y = s.home.y; o.x = s.home.x + 1; o.y = s.home.y; const shown = () => s.snapshot().animals.find(a => a[0] === dog.id);
  tend(s); dog.needs.social = 90; tend(s); assert.match(dog.doing, /^With/); dog.needs.social = 20;
  const work = { do: 'craft', recipe: 'cordage', t: 9 }; v.steps = [work]; v.doing = 'Making cordage';
  s.tickNo++; tend(s); assert.equal(dog.doing, `Asking ${v.name} for attention`); assert.equal(v.steps[0], work, 'it asks before anybody answers');
  s.tickNo++; tend(s); assert.equal(v.steps[0].do, 'pet'); assert.equal(v.doing, 'Petting Moss'); assert.equal(shown()[10], 1); assert.ok(s.snapshot().villagers.find(x => x.id === v.id).fond);
  // They go straight back to what they were doing, and it has had enough for a while.
  for (let i = 0; i < 2; i++) { const st = v.steps[0]; if (s.runStep(v, st)) v.steps.shift(); } assert.equal(v.steps[0], work); assert.equal(v.doing, 'Making cordage'); assert.ok(dog.needs.social > 70);
  s.tickNo += 5; tend(s); assert.match(dog.doing, /^With/); assert.equal(shown()[10], 0);
  // With its person away over the sea, it goes to somebody else. Somebody asleep is left alone.
  v.away = true; dog.needs.social = 10; o.steps = []; for (let i = 0; i < 4 && o.steps[0]?.do !== 'pet'; i++) { s.tickNo++; tend(s); roamPets(s); } assert.equal(o.doing, 'Petting Moss'); assert.equal(shown()[11], o.id);
  s.tickNo += 9; o.steps = [{ do: 'sleep', t: 9 }]; dog.needs.social = 10; dog.needs.sleep = 80; tend(s); assert.match(dog.doing, /^Waiting on the shore for/);
});

test('a hungry pet begs for food from the stock, and hunts mice when there is none to spare', () => {
  const s = new Sim({ seed: 12 }), [cat] = strays(s, 'cat'), v = s.villagers.find(v => v.age > 18); s.tickNo = 70; for (const x of s.villagers) if (x !== v) x.away = true;
  Object.assign(cat, { owner: v.id, name: 'Soot', tame: true, x: s.home.x, y: s.home.y, held: 0 }); v.x = s.home.x; v.y = s.home.y; v.steps = []; s.mice = []; s.add('meat', 6); s.foodDays = 3;
  tend(s); Object.assign(cat.needs, { food: 20, social: 90 }); s.tickNo++; tend(s); assert.equal(cat.doing, `Begging ${v.name} for food`); s.tickNo++; tend(s); assert.equal(v.doing, 'Feeding Soot'); assert.ok(!(v.heart > s.tickNo), 'hearts are for petting');
  for (let i = 0; i < 2; i++) if (s.runStep(v, v.steps[0])) v.steps.shift(); assert.equal(s.stock.meat, 5); assert.ok(cat.needs.food > 70);
  // A village with nothing to spare keeps its food, so the cat goes after a mouse.
  s.tickNo += 5; s.foodDays = 0.5; cat.needs.food = 20; s.mice = [{ id: -1, x: cat.x + 5, y: cat.y, hx: cat.x + 5, hy: cat.y }]; s.world.tiles.fill(3); s.tickNo++; tend(s); assert.match(cat.doing, /a mouse$/); assert.equal(s.snapshot().animals.find(a => a[0] === cat.id)[11], -1); assert.ok(s.snapshot().animals.some(a => a[1] === 'mouse') || !s.mice.length);
  for (let i = 0; i < 40 && s.mice.length; i++) { s.tickNo++; tend(s); } assert.equal(s.mice.length, 0); assert.ok(cat.needs.food > 45); assert.equal(s.stock.meat, 5);
});

test('mice gather round food, stay few, and never take from a hungry village', () => {
  const run = days => { const s = new Sim({ seed: 12 }); s.add('berries', 400); const n = s.stock.berries; s.foodDays = days; for (let i = 0; i < 144 * 8; i++) { s.tickNo++; scurry(s); } return { s, lost: n - s.stock.berries }; }, rich = run(5), poor = run(0.5);
  assert.ok(rich.s.mice.length > 2 && rich.s.mice.length <= 10, `${rich.s.mice.length} mice`); assert.ok(rich.lost > 0 && rich.lost < 40, `${rich.lost} eaten`); assert.equal(poor.lost, 0);
  assert.equal(Sim.load(JSON.parse(JSON.stringify(rich.s))).mice.length, rich.s.mice.length);
});

test('the first boat makes people think of a dock, which is built where boats land and keeps them', () => {
  const s = new Sim({ seed: 3 }), port = s.port(), v = s.villagers.find(v => v.age > 18), [dog] = strays(s, 'dog'); s.buildBoard(); assert.ok(!s.knows('dock')); assert.ok(!s.frontier().some(r => r.id === 'dock'));
  s.stock.log = 30; s.stock.stick = 30; s.discover(v, RECIPES.canoe, { idea: {}, byName: v.name }); assert.ok(s.knows('dock')); assert.equal(s.discoveries.dock.by, v.name); assert.ok(!s.structures.some(x => x.type === 'dock'), 'they still have to build it');
  s.buildBoard(); const job = s.board.find(j => j.key === 'craft:dock'); assert.match(job.text, /Build a dock/);
  const canoe = s.structures.find(x => x.type === 'canoe'); assert.notDeepEqual([canoe.x, canoe.y], [port.x, port.y]);
  s.place('dock'); const dock = s.structures.at(-1); assert.deepEqual([dock.x, dock.y], [port.x, port.y]); assert.deepEqual([canoe.x, canoe.y], [port.x, port.y]); s.place('sailing ship'); assert.deepEqual([s.structures.at(-1).x, s.structures.at(-1).y], [port.x, port.y]);
  assert.equal(inSea(s, port.x, port.y), false); s.buildBoard(); assert.ok(!s.board.some(j => j.key === 'craft:dock')); assert.ok(!unneeded(s).some(x => x.type === 'dock'));
  // A pet whose person is over the sea waits beside it.
  Object.assign(dog, { owner: v.id, name: 'Moss', tame: true, held: 0, x: s.home.x, y: s.home.y }); for (const o of s.villagers) o.away = true; s.mice = []; s.tickNo = 70;
  for (let i = 0; i < 30; i++) { s.tickNo++; tend(s); roamPets(s); Object.assign(dog.needs, { food: 80, social: 80, sleep: 80 }); } assert.equal(dog.doing, `Waiting by the dock for ${v.name}`); assert.ok(Math.max(Math.abs(dog.x - port.x), Math.abs(dog.y - port.y)) <= 1);
});

test('hearts float over two people as they grow closer in love, and not over friends', () => {
  const s = new Sim({ seed: 12 }), [a, b, c] = s.villagers.filter(v => v.age > 18), fond = v => !!s.snapshot().villagers.find(x => x.id === v.id).fond;
  for (const v of [a, b]) { v.partner = null; v.parents = []; } a.age = b.age = 25; a.sex = 'f'; b.sex = 'm'; a.attracted = ['m']; b.attracted = ['f'];
  s.bond(a, b).aff = 30; assert.ok(!fond(a)); s.shift(a, b, 5); assert.ok(fond(a) && fond(b) && !fond(c)); s.tickNo += 4; assert.ok(!fond(a));
  a.attracted = []; s.shift(a, b, 5); assert.ok(!fond(a) && !fond(b));
});

test('a pet moves to the other island with its person, and a cat keeps food at home from going bad', () => {
  const sea = new Sea({ seed: 9 }), [a, b] = sea.islands, v = a.villagers[0], cat = strays(a, 'cat')[0];
  Object.assign(cat, { owner: v.id, name: 'Soot', tame: true }); a.tie.contact = true;
  migrate(a, b, [v], { why: 'work', trade: 'fisher' });
  assert.ok(!a.animals.includes(cat)); assert.equal(petOf(b, v).name, 'Soot'); assert.equal(a.villagers.includes(v), false);
  const lost = owned => { const s = new Sim({ seed: 12 }), p = s.villagers[0], h = { id: 9001, type: 'hut', x: s.home.x + 2, y: s.home.y }; s.structures.push(h); p.house = h.id; s.add('berries', 2000, h.id); if (owned) Object.assign(strays(s, 'cat')[0], { owner: p.id, name: 'Mist', tame: true }); spoil(s); return s.spoilt; };
  const without = lost(false), withCat = lost(true); assert.ok(withCat < without * 0.65 && withCat > without * 0.55, `${withCat} of ${without}`);
});

test('couples stop at about as many children as they want, rest between them, and let childless couples go first', () => {
  const s = new Sim({ seed: 12 }), [a, b, c, d] = s.villagers; s.foodDays = 3; s.homes = () => 99; s.r = () => 0.3;   // likely enough for a child they want, not for one they don't
  for (const v of s.villagers) { v.partner = null; v.age = 50; v.parents = []; v.health = 100; } const pair = (f, m) => { Object.assign(f, { sex: 'f', age: 25, partner: m.id }); Object.assign(m, { sex: 'm', age: 27, partner: f.id }); }; pair(a, b);
  const born = age => { s.addVillager({ sex: 'm', age, parents: [a, b] }); a.pregnant = 0; }, want = wish(a, b); assert.ok(want >= 1 && want <= 4); assert.ok(!dwindling(s));
  conceive(s); assert.equal(a.pregnant, 1); born(1); conceive(s); assert.equal(a.pregnant, 0, 'still resting');
  s.villagers.at(-1).age = 3; for (let i = 1; i < want; i++) { conceive(s); assert.equal(a.pregnant, 1, `child ${i + 1} of ${want}`); born(3); }
  assert.equal(family(s, a, b), want); for (let i = 0; i < 50; i++) conceive(s); assert.equal(a.pregnant, 0, 'they have all they want');
  // A shrinking village needs more of them.
  s.sizes = [s.villagers.length + 3]; conceive(s); assert.equal(a.pregnant, 1); a.pregnant = 0; s.sizes = [];
  // One place left, and one couple still has none.
  s.villagers = s.villagers.filter(v => !v.parents.length); born(5); pair(c, d); const big = s.villagers.length + 1; s.homes = () => big; if (want > 1) { conceive(s); assert.equal(a.pregnant, 0); assert.equal(c.pregnant, 1); }
});

test('a fire on one island is spotted from the other, which makes people there want a boat', () => {
  const sea = new Sea({ seed: 9 }), [a, b] = sea.islands, v = a.villagers.find(v => v.age > 18), at = a.port(); b.structures = []; for (const o of a.villagers) o.away = o !== v; Object.assign(v, { x: at.x, y: at.y, steps: [], house: null });
  const watch = s => { for (let i = 0; i < 144 * 6 && !s.sighted; i++) { s.tickNo++; lookOut(s); } };
  watch(a); assert.ok(!a.sighted, 'nothing to see yet'); assert.equal(a.snapshot().afar, null); notice(a); assert.ok(!a.problems.some(p => p.key === 'horizon'));
  b.place('campfire'); stoke(b, b.structures.at(-1), { log: 2 }); assert.ok(fires(b).length); watch(a); assert.equal(a.sighted.by, v.name); assert.equal(a.snapshot().afar[0].lit, true);
  // Nobody here has had a fire, so they don't know what it is.
  const line = a.log.at(-1).text; assert.match(line, /strange (orange light|grey cloud)/); assert.doesNotMatch(line, /fire|smoke/); for (const o of a.villagers) o.away = false; notice(a);
  const p = a.problems.find(p => p.key === 'horizon'); assert.match(p.text, /far across the sea/); a.known.push('campfire'); notice(a); assert.match(p.text, /of a fire/);
  // It makes a boat matter more, and an axe first if they have none.
  assert.ok(wanted(a, RECIPES.canoe, 1) > 2); assert.ok(wanted(a, RECIPES['stone axe'], 1) > 2); a.known.push('stone axe'); assert.equal(wanted(a, RECIPES['stone axe'], 1), 1);
  assert.equal(Sea.load(JSON.parse(JSON.stringify(sea))).islands[0].sighted.by, v.name);
  a.known.push('canoe', 'cordage', 'sharp flake'); a.add('stone axe', 1); a.add('log', 40); a.buildBoard(); assert.ok(a.board.some(j => j.key === 'craft:canoe')); a.place('canoe'); a.tickNo += 144 - a.tickNo % 144 + 48; a.lastVoyage = -999; a.buildBoard(); assert.equal(a.board.find(j => j.key === 'voyage').text, 'Sail to what was seen across the sea');
  a.tie.contact = { day: 1 }; notice(a); assert.ok(a.problems.find(p => p.key === 'horizon').solved); assert.equal(a.snapshot().afar[0].met, true);
});

test('inspired people think better and take on another problem by themselves', async () => {
  const { inspire } = await import('../src/conditions.js');
  const s = new Sim({ seed: 21 }), v = s.villagers.find(v => v.age >= 18 && v.age < 50); s.known.push('campfire'); s.place('campfire'); stoke(s, s.structures.at(-1), { log: 2 }); s.tickNo = 60; s.add('berries', 200); s.foodDays = 5; s.board = []; Object.assign(v.needs, { food: 90, water: 90, energy: 90 });
  const plain = s.speed(v, 'thinker'), other = s.speed(v, 'builder'); assert.equal(s.muse(v), false, 'nothing drives them yet');
  inspire(v, 1, 'coming close'); const some = s.speed(v, 'thinker'); inspire(v, 2, 'discovering cordage'); assert.ok(some > plain && s.speed(v, 'thinker') > some); assert.equal(s.speed(v, 'builder'), other, 'only thinking gets better');
  s.foodDays = 0.5; assert.equal(s.muse(v), false, 'food comes first'); s.foodDays = 5;
  assert.equal(s.muse(v), true); assert.equal(v.job, 'invent'); assert.ok(v.puzzle.id);
  s.finish(v); s.tickNo += 6; assert.equal(s.muse(v), false, 'they need a rest first'); s.tickNo += 12; assert.equal(s.muse(v), true, 'and then go on to the next');
  s.finish(v); s.tickNo += 18; for (const o of s.villagers.filter(o => o !== v).slice(0, 2)) o.job = 'invent'; assert.equal(s.muse(v), false, 'two deep in thought is enough');
  // The AI hears about it, and is shown more of what has failed already.
  const asked = [], m = new Mind({ json: async (sys, user) => { asked.push(user); throw new Error('enough'); } }, s), puzzle = { id: 'cordage', text: 'We need a way to tie things.' };
  s.notes = Array.from({ length: 12 }, (_, i) => ({ day: 1, puzzle: 'cordage', by: 'x', text: `try number ${i}` }));
  await m.invent({ vid: v.id, puzzle }).catch(() => {}); v.inspired = null; await m.invent({ vid: v.id, puzzle }).catch(() => {});
  const tries = t => t.match(/try number/g).length; assert.equal(asked.length, 2); assert.match(asked[0], /is inspired after discovering cordage/); assert.doesNotMatch(asked[1], /inspired/); assert.deepEqual(asked.map(tries), [10, 5]);
});

test('every island has something the others lack, one is big, one is crowded and poor', () => {
  const sea = new Sea({ seed: 12, islands: 6 }), by = n => sea.islands.find(s => s.name === n), has = (s, t) => s.world.nodes.some(n => n.type === t);
  for (const { name, only } of ISLANDS) for (const type of only) assert.deepEqual(sea.islands.filter(s => has(s, type)).map(s => s.name), [name], type);
  assert.deepEqual([ISLANDS.filter(i => i.only.includes('oil')).length, ISLANDS.filter(i => i.only.includes('gold')).length], [1, 1]);
  const land = s => s.world.tiles.filter(t => t > 1).length, dug = s => s.world.nodes.filter(n => ['rock', 'clay', 'flint', 'salt'].includes(n.type)).reduce((a, n) => a + n.amount, 0);
  assert.ok(sea.islands.every(s => s.name === 'Broad Isle' || land(by('Broad Isle')) > land(s) * 1.1)); const poor = by('Raven Isle'), ember = by('Ember Isle');
  assert.ok(poor.villagers.length > ember.villagers.length && poor.maxVillagers > ember.maxVillagers && dug(poor) < dug(ember) * 0.7);
  assert.equal(sea.ties.length, 15); assert.equal(sea.summary().spare.length, 0); JSON.stringify(sea.islands.map(s => s.snapshot()));
});

test('an island added to a running game is found, traded with, moved to and saved with the rest', () => {
  const sea = new Sea({ seed: 31 }); for (let i = 0; i < 200; i++) sea.tick(); assert.equal(JSON.parse(JSON.stringify(sea)).version, 2, 'two islands are saved as before');
  assert.equal(sea.add('Atlantis'), null); assert.equal(sea.add('Tide Isle'), null); const c = sea.add('Raven Isle', {}), [a, b] = sea.islands; assert.equal(sea.islands.length, 3); assert.equal(c.tickNo, a.tickNo); assert.equal(peersOf(a).length, 2);
  // Each pair has its own history: meeting Raven says nothing about Tide.
  a.place('canoe'); a.known.push('canoe', 'cordage'); Object.assign(tieWith(a, c), { contact: { day: 1, by: 'x', from: a.name }, goodwill: 40 }); assert.deepEqual(metPeers(a), [c]); assert.deepEqual(metPeers(b), []); assert.equal(tieWith(a, c), tieWith(c, a)); assert.equal(tieWith(a, b).contact, null);
  a.maxVillagers = c.maxVillagers = 60; const v = a.villagers.find(v => v.age > 20 && v.trade !== 'leader'), was = a.peer; a.foodDays = 0.2; c.foodDays = 5;
  const why = prospect(a, v); assert.equal(why.why, 'hunger'); assert.equal(why.to, 'Raven Isle'); assert.ok(setOutFor(a, v, why)); assert.equal(a.peer, was, 'and turns back afterwards'); a.foodDays = 5;
  for (let i = 0; i < 300 && a.villagers.includes(v); i++) sea.tick(); assert.ok(c.villagers.includes(v)); assert.equal(v.origin, 'Ember Isle');
  const again = Sea.load(JSON.parse(JSON.stringify(sea))); assert.equal(again.islands.length, 3); assert.equal(tieWith(again.islands[0], again.islands[2]).goodwill, tieWith(a, c).goodwill); assert.equal(tieWith(again.islands[2], again.islands[0]), tieWith(again.islands[0], again.islands[2]));
  for (let i = 0; i < DAY; i++) again.tick(); for (const s of again.islands) { sound(s); assert.ok(s.villagers.every(v => s.walkable(v.x, v.y))); }
});

test('people on several islands are told about each of them, and their leader deals with one at a time', async () => {
  const sea = new Sea({ seed: 8, islands: 4 }), [a, b, c] = sea.islands, v = a.villagers.find(v => v.age > 20), seen = []; a.known.push('campfire');
  for (const p of [b, c]) Object.assign(tieWith(a, p), { contact: { day: 1, by: v.name, from: a.name }, goodwill: 50 });
  a.led = { id: v.id, since: 1, votes: 5, of: 9 }; v.trade = 'leader'; a.aiOn = true; a.buildBoard();
  const m = new Mind({ json: async (...x) => { seen.push(JSON.stringify(x)); return {}; }, slots: 1, free: () => true, ready: true }, a); const text = m.scene ? m.scene(v) : '';
  for (const s of [text, ...seen]) assert.doesNotMatch(String(s), /undefined|NaN|\[object/);
  assert.match(text, /Tide Isle/); assert.match(text, /Broad Isle/); assert.doesNotMatch(text, /Raven Isle/);
});

test('walking and carrying tire people, and a horse, a car or a cart makes it easier', () => {
  const s = new Sim({ seed: 6 }), v = s.villagers.find(v => v.age > 20), cost = (ride, load) => { v.ride = ride; v.bag = load ? { stone: 6 } : {}; v.load = null; v.needs.energy = 90; v.trek = 0; for (let i = 0; i < 50; i++) trudge(v, 1, drags(s, v)); return 90 - v.needs.energy; };
  const foot = cost(null), laden = cost(null, true), horse = cost('horse', true), car = cost('car', true); assert.ok(foot > 0 && laden > foot * 1.3, `${foot} ${laden}`); assert.ok(horse < foot && car < horse);
  v.ride = null; v.bag = { stone: 6 }; const drag = drags(s, v); s.place('cart'); assert.ok(drags(s, v) < drag, 'a cart takes some of the weight'); assert.equal((v.ride = 'horse', drags(s, v)), 0);
});

test('buildings and tools wear out, and are mended with what they were made of', () => {
  const s = new Sim({ seed: 14 }), v = s.villagers.find(v => v.age > 20); s.place('hut', undefined, { log: 5, clay: 3, 'plant fibre': 3 }); const h = s.structures.at(-1), others = s.villagers.filter(o => o !== v);
  weather(s); assert.ok(h.wear > 0 && h.wear < 5); s.place('campfire'); weather(s); assert.ok(!s.structures.at(-1).wear, 'a fire is only its wood');
  h.wear = 80; const need = repairNeeds(s, h); assert.ok(Object.keys(need).every(i => ['log', 'clay', 'plant fibre'].includes(i))); assert.ok(need.log >= 1 && need.log <= 3);
  s.stock = {}; s.known.push('hut'); s.buildBoard(); assert.ok(!s.board.some(j => j.key === `repair:${h.id}`), 'nothing to do it with yet'); for (const [i, n] of Object.entries(need)) s.add(i, n);
  for (const o of others) o.away = true; s.buildBoard(); const job = s.board.find(j => j.key === `repair:${h.id}`); assert.equal(job.trade, 'builder'); assert.ok(s.startJob(v, job)); for (const i of Object.keys(need)) assert.equal(s.stock[i] || 0, 0, `${i} is used`);
  const back = Sim.load(JSON.parse(JSON.stringify(s))); assert.equal(back.structures.find(x => x.id === h.id).wear, 80); for (let i = 0; i < 40 && h.wear; i++) { Object.assign(v.needs, { food: 90, water: 90, energy: 90, warmth: 90 }); s.stepVillager ? s.stepVillager(v) : s.tick(); } assert.equal(h.wear, 0);
  // Left alone for good, it falls down, and half of it is still of use.
  h.wear = 99.9; s.stock = {}; const n = s.structures.length; weather(s); assert.equal(s.structures.length, n - 1); assert.equal(s.stock.log, 2); assert.ok(s.villagers.every(o => o.house !== h.id));
  v.inv['stone axe'] = 1; v.wear['stone axe'] = 45; const [t] = blunt(s); assert.equal(t.item, 'stone axe'); assert.equal(Object.values(mendNeeds(s, 'stone axe')).length, 1); assert.ok(['sharp flake', 'stone'].includes(Object.keys(mendNeeds(s, 'stone axe'))[0]));
});
