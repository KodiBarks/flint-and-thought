'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
let island = 0, es, world, S, selected = null, tab = 'village', filter = 'story', terrain, painted = '', fading = null, lastLog = 0, downOnPanel = false;
const beasts = new Map(), seen = new Map();   // smoothed villager positions
const SKIN = ['#f1c9a5', '#dba577', '#b97a50', '#8f5a3a', '#6d4029', '#e6b48d'], HAIR = ['#2a1c17', '#5a3520', '#8c5526', '#c98f3c', '#3b3330', '#a33f22'];
const COAT = { forager: '#5b9a3c', fisher: '#2c7fa3', hunter: '#8c4a2f', farmer: '#c99a1e', cook: '#d8653a', herder: '#8a7a2e', trader: '#1f5f8b', woodcutter: '#3d6b45', miner: '#6b6f78', toolmaker: '#4a4f8a', crafter: '#a3558f', builder: '#a5793f', healer: '#e8efe9', storyteller: '#b0375a', thinker: '#6a4fb0', leader: '#a8322c', soldier: '#8f3b36', guard: '#4d7396' };
// What people really wear and hold: a coat over the marks of their trade, armour over that, a helmet in place of the hat, and only what is truly in their hands.
// Visitors and the dead, whose gear isn't known, are shown with their trade's own.
const ARMED = ['soldier', 'guard'];
function layers(v, part) {
  const g = v.gear, armour = g?.armour && worn(g.armour, 'armour'), dressing = v.sick?.dressed ? ['dressing'] : [];
  if (part === 'body') return [v.trade, g?.clothing && worn(g.clothing, 'clothing'), armour, g?.carry && !g.shield && worn(g.carry, 'carry'), ...dressing].filter(Boolean);
  if (part === 'hat') return [armour || dressing[0] || v.trade];
  const weapon = g?.weapon && worn(g.weapon, 'weapon'), hand = v.hand && worn(v.hand, 'tool');
  return [weapon && (ARMED.includes(v.trade) || !hand) ? weapon : hand || !g && v.trade, g?.shield && worn(g.shield, 'shield')].filter(Boolean);
}
// How big each resource is drawn on the map.
const SIZES = { tree: 32, palm: 32, latex: 32, bush: 25, reeds: 25, herb: 23, grain: 25, spring: 25, oil: 30, bamboo: 32, hive: 28, cotton: 26, spice: 25 };

// ── talking to the server
async function control(body) {
  try {
    const r = await fetch('/api/control', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json()).error);
  } catch (e) { toast(`That didn't go through: ${e.message}`); }
}
async function loadWorld() {
  world = await (await fetch(`/api/world?island=${island}`)).json();
  terrain = null; painted = ''; fading = null; seen.clear(); lastLog = 0;
}
function connect() {
  es?.close();
  const mine = es = new EventSource(`/api/stream?island=${island}&me=${me}&menu=${$('menu').open ? 1 : 0}`);
  let busy = false, late = null;   // the newest message that came while the map was loading, as with time standing still there may be no other
  mine.onmessage = async e => {
    if (mine !== es) return;
    if (busy) { late = e; return; }
    const next = JSON.parse(e.data);
    $('lost').hidden = true;
    if (!world || world.seed !== next.seed || S && S.game !== next.game) { busy = true; try { await loadWorld(); fit(); } catch { return; } finally { busy = false; } if (S && S.game !== next.game) wanted = null; selected = null; }
    S = next;
    if (wanted != null) { selected = wanted; wanted = null; tab = 'person'; lastRender = 0; $('panel').scrollTop = 0; }
    onState();
    if (late) { const e = late; late = null; mine.onmessage(e); }
  };
  mine.onerror = () => { $('lost').hidden = false; };
}

let toastTimer;
function toast(type, t, ids) { $('toast').innerHTML = `${type === 'animal' ? picture('goat') : pic(type)}${S ? names(t, ids) : esc(t)}`; veilAll($('toast')); $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500); }

// The banner's icon for each reason time has stopped.
const WAIT_ICONS = {
  pause: '<path d="M7.5 5v14M16.5 5v14" stroke-width="5"/>',
  alert: '<path d="M12 3 2 21h20zM12 10v5M12 18v.1"/>',
  hourglass: '<path d="M5 2h14M5 22h14M7 2v4l5 6 5-6V2M7 22v-4l5-6 5 6v4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 3"/>',
  zzz: '<path d="M2 12h9L2 22h9M12.5 6.5h6l-6 7h6M18.5 1h4l-4 4.5h4"/>',
  island: '<path d="M2 21q10-7 20 0zM12 17q2-5 0-10M12 7q-4-4-8 0M12 7q4-4 8 0M12 7q-4 0-5 5M12 7q4 0 5 5"/>',
  thought: '<path d="M7 15a5 5 0 0 1-1-9.8A6 6 0 0 1 17 5a5 5 0 0 1 0 10z"/><circle cx="7" cy="19" r="1.3"/><circle cx="3.5" cy="22" r=".6"/>',
};
let autoSeen;   // what the menu last showed about updates
function onState() {
  document.documentElement.dataset.ready = '1';   // tells the desktop app that the page works
  if (selected == null || !S.villagers.some(v => v.id === selected)) selected = S.villagers[0]?.id ?? null;
  const top = S.log.at(-1)?.id || 0;
  if (lastLog) { const big = S.log.filter(l => l.id > lastLog && ['discovery', 'era', 'birth', 'death', 'contact', 'animal'].includes(l.type)).at(-1); if (big) toast(big.type, big.text, big.who); }
  if (lastLog) Sound.news(S.log.filter(l => l.id > lastLog));
  lastLog = top;
  setHTML($('isles'), S.sea.islands.map((x, i) => `<button data-isle="${i}" data-k="i${i}" aria-pressed="${i === island}">${esc(x.name)}<small>${x.people}${S.background?.[i] ? ', in background' : ' people'}</small></button>`).join('') + (S.sea.spare.length ? '<button data-raise data-k="raise" title="Add another island to this game">Add island</button>' : ''));
  $('isles').classList.toggle('many', S.sea.islands.length > 3);
  $('update').hidden = !S.update; showScale();
  if (S.update) {
    const u = $('update'), text = u.dataset.busy ? 'Restarting' : S.update.restart ? `Restart to update to ${S.update.version}` : `Get version ${S.update.version}`;
    if (S.update.restart) u.href = '#'; else u.href = S.update.url;
    if (u.textContent !== text) u.textContent = text;
  }
  const offer = `${S.autoUpdate} ${S.update?.version || ''}`; if (autoSeen !== offer) { autoSeen = offer; if ($('menu').open) showMenu(); }
  $('date').title = `Day ${S.seasonDay} of ${S.seasonDays} in ${S.season.toLowerCase()}`;
  $('era').textContent = `${S.era}, ${String(S.temp).replace('-', '\u2212')}°C`;
  const h = Math.floor(S.hour), m = Math.floor((S.hour % 1) * 60);
  $('date').textContent = `Year ${S.year}, ${S.season}, day ${S.day}, ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  showPeeks();
  for (const b of $('speeds').children) b.setAttribute('aria-pressed', +b.dataset.speed === S.speed);
  const w = S.waiting, off = !S.ai.ready, stopped = S.speed === 0;
  $('wait').hidden = !(stopped || w && (off || w.ms > 1500));
  if (stopped || w) {
    const people = (list, most) => {
      const all = list.slice(0, most).map(([i, id, n, v = i === island && S.villagers.find(o => o.id === id)]) => linkTo(id, n, i, v ? face(v, 32) : ''));
      if (list.length > most) all.push(`${list.length - most} more`);
      return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all.join('');
    };
    const waiters = stopped ? '' : people(w.names, 3), z = w?.sleepers, other = w?.other ? '<br>Planning other islands' : '';
    const [icon, reason] = stopped ? ['pause', 'You pressed Pause. Pick a speed to carry on']
      : off ? ['alert', esc(S.ai.error || (S.ai.hasKey ? 'the AI needs attention' : 'add an AI key to bring the villagers to life'))]
      : S.ai.cooling ? ['hourglass', `${esc(S.ai.error) || 'the AI is busy'}. Trying again in ${S.ai.cooling}s`]
      : w.limit ? ['clock', 'Call limit reached, waiting for the next free slot']
      : !waiters && w.night ? ['zzz', (z?.total ? `Sleepers planning tomorrow: ${z.done}/${z.total}${z.thinking.length ? `<br>Thinking now: ${people(z.thinking, 5)}` : ''}` : 'The night lingers while sleepers plan tomorrow') + other]
      : !waiters && w.other ? ['island', 'Planning other islands']
      : ['thought', `${waiters || 'The villagers'} ${w.names.length === 1 ? 'is' : 'are'} deciding what to do next${other}`];
    // Dots only where something is under way. They keep to one clock, so a new countdown second doesn't restart them.
    const dots = icon === 'pause' || icon === 'alert' ? '' : '<span class="dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>';
    if (!downOnPanel) setHTML($('wait'), `<svg viewBox="0 0 24 24" aria-hidden="true">${WAIT_ICONS[icon]}</svg><div class="wait-reason">${reason}${dots}</div>`);
    for (const x of $('wait').getAnimations({ subtree: true })) x.startTime = 0;
  }
  const a = S.ai, el = $('ai');
  el.className = `ai ${a.ready ? (a.error ? 'warn' : 'on') : ''}`;
  setHTML(el, `<i></i><span>${a.ready ? `${esc(a.name)} minds` : 'Minds asleep'}<small>${a.ready ? (a.error ? (a.cooling ? `Resting ${a.cooling}s` : 'Last request failed') : `${a.lastMinute}${a.rpm ? `/${a.rpm}` : ''} calls a minute`) : a.off ? 'Local and Cloud are off' : a.hasKey ? 'Needs attention' : 'Add a key or local model'}</small></span>`);
  render();
}
// Until an island discovers fire, nobody there has a word for it, or for anything done with it.
const UNKNOWN = /\b(?:(?:camp|bon)?fire\w*|(?:un|over)?cook\w*|(?:un)?burn\w*|(?:un)?boil\w*|flam(?:es?|ing)|hearths?|grill\w*|roast\w*|bak(?:e|es|ed|er|ers|ery|ing)|smok\w*|kilns?|charcoal|torch(?:es)?|kindl\w*|embers?(?! isle)|blaz\w*|ablaze)\b/gi;
const unlit = () => !!S && !S.known.some(k => k.id === 'campfire');
const veil = t => unlit() ? String(t).replace(UNKNOWN, '??????') : t;
function veilAll(el) {
  if (!unlit()) return;
  const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; n = words.nextNode();) { const t = veil(n.data); if (t !== n.data) n.data = t; }
  for (const x of el.querySelectorAll('[aria-label],[title]')) for (const a of ['aria-label', 'title']) if (x.hasAttribute(a)) x.setAttribute(a, veil(x.getAttribute(a)));
}
function setHTML(el, html) {
  const dark = unlit(); if (el._html === html && el._dark === dark) return;
  const key = el.contains(document.activeElement) && document.activeElement.dataset?.k;
  const open = [...el.querySelectorAll('details[open]')].map(d => d.dataset.k), rolled = [...el.querySelectorAll('[data-scroll]')].filter(b => b.scrollTop || b.scrollLeft).map(b => [b.dataset.scroll, b.scrollTop, b.scrollLeft]), top = el.scrollTop;
  el._html = html; el._dark = dark; el.innerHTML = html; if (el !== $('ai')) veilAll(el);
  for (const d of el.querySelectorAll('details')) if (open.includes(d.dataset.k)) d.open = true;
  for (const [k, y, x] of rolled) { const b = el.querySelector(`[data-scroll="${CSS.escape(k)}"]`); if (b) { b.scrollTop = y; b.scrollLeft = x; } }
  if (el.dataset.scroll && top) el.scrollTop = top;
  if (key) el.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

// ── side panel
let lastRender = 0, rolling = 0;   // lists hold still while somebody is scrolling them
document.addEventListener('wheel', e => { if (e.target.closest?.('#panel,.peek')) rolling = Date.now() + 350; }, { passive: true });
// The counts at the top, and the lists that open under them.
function showPeeks() {
  $('techCount').textContent = S.known.length; $('foodCount').textContent = S.foodDays.toFixed(1);
  if (!world || Date.now() < rolling) return;
  const eras = world.eras.map((e, i) => [e, S.known.filter(k => k.era === i)]).filter(([, l]) => l.length).reverse();
  setHTML($('techPeek'), eras.length ? eras.map(([e, l]) => `<h4>${esc(e)} <span class="soft">${l.length}</span></h4><div class="tags">${l.slice().sort((a, b) => a.id.localeCompare(b.id)).map(k => `<span class="tag" data-item="${esc(k.id)}">${icon(k.id)}${esc(cap(k.id))}</span>`).join('')}</div>`).join('') : '<p class="empty">Nothing discovered yet.</p>');
  setHTML($('foodPeek'), S.larder.length ? `<h4>What there is to eat</h4><ul class="rows">${S.larder.map(([i, n, d]) => `<li data-item="${esc(i)}"><span>${icon(i)}${esc(cap(goodsName(i)))} <b>${n}</b></span><span class="soft">${d < 0.05 ? 'under 0.1' : d.toFixed(1)} days</span></li>`).join('')}</ul>` : '<p class="empty">There is nothing to eat.</p>');
}
function render(force) {
  if (!S || downOnPanel || (!force && Date.now() < rolling) || (!force && Date.now() - lastRender < 400)) return;
  lastRender = Date.now();
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === tab);
  setHTML($('people'), S.villagers.map(v => `<button class="chip" data-who="${v.id}" data-k="c${v.id}" aria-pressed="${v.id === selected}">${face(v, 30)}<span><b>${esc(v.name)}${v.moved != null ? ` ${flag(v.origin)}` : ''}</b><small>${v.trade ? world.trades[v.trade].label : v.age < 14 ? `Child, ${v.age}` : 'No trade yet'}</small></span></button>`).join(''));
  setHTML($('panel'), { person: personPanel, village: villagePanel, tech: techPanel, bonds: bondsPanel, land: landPanel, sea: seaPanel, stats: statsPanel, log: logPanel, hand: handPanel }[tab]());
  if (tab === 'hand') { showStats(); fillWords(); }
}
// ── influence: the player's own hand in things
const flag = isle => `<span class="flag" role="img" aria-label="from ${esc(isle)}" title="From ${esc(isle)}">${pic(isle)}</span>`;
const wish = { hear: 'all', text: '', name: '', sex: 'f', age: 22, who: 'all', item: 'berries', n: 10, id: '', said: '' };
const NEED_BARS = [['health', 'Health'], ['food', 'Food'], ['water', 'Water'], ['warmth', 'Warmth'], ['comfort', 'Comfort'], ['energy', 'Sleep'], ['social', 'Company'], ['fun', 'Fun']];
const option = (v, text, on) => `<option value="${esc(String(v))}"${on ? ' selected' : ''}>${esc(text)}</option>`;
// Until fire is discovered, everything that needs it stays out of the list. Fire itself is there, under its ??????.
const teachable = () => world.recipes.filter(r => !S.known.some(k => k.id === r.id) && (!unlit() || r.id === 'campfire' || veil(r.id) === r.id));
function handPanel() {
  if (wish.who !== 'all' && !S.villagers.some(v => v.id === wish.who)) wish.who = 'all';
  if (wish.hear !== 'all' && !S.villagers.some(v => v.id === wish.hear)) wish.hear = 'all';
  if (!S.gifts.includes(wish.item)) wish.item = S.gifts[0];
  const free = teachable(), r = free.find(r => r.id === wish.id) || free[0]; wish.id = r?.id || '';
  const slide = ([k, l]) => `<label class="slide"><span>${l}</span><input type="range" min="${k === 'health' ? 1 : 0}" max="100" data-stat="${k}" data-k="s-${k}" aria-label="${l}"><output></output></label>`;
  const eras = world.eras.map((e, i) => [e, free.filter(r => r.era === i)]).filter(([, l]) => l.length);
  return `<h2>Influence</h2><p class="soft">Change ${esc(S.name)} directly. Everything here takes effect at once.</p><p class="said" role="status">${esc(wish.said)}</p>
  <h3>Speak to them</h3><p class="soft">They hear it as a voice from the sky, stop what they had planned, and do their best to act on it. It stays on their minds for a day.${S.ai.ready ? '' : ' <b>Their minds are asleep, so they will remember it but can\'t act on it yet.</b>'}</p>
  <label class="field">Who hears it<select data-wish="hear" data-k="w-hear">${option('all', 'Everyone', wish.hear === 'all')}${S.villagers.map(v => option(v.id, full(v), v.id === wish.hear)).join('')}</select></label><label class="field">What you say<textarea rows="3" maxlength="240" data-wish="text" data-k="w-text" placeholder="Build more homes before winter"></textarea></label><button class="do" data-do="speak" data-k="w-speak">Announce it</button>
  <h3>Add a villager</h3><div class="give"><label class="field">Name, or leave it to chance<input type="text" maxlength="14" data-wish="name" data-k="w-name"></label><label class="field">Age<input type="number" min="3" max="80" value="${wish.age}" data-wish="age" data-k="w-age"></label></div><label class="field">Sex<select data-wish="sex" data-k="w-sex">${option('f', 'Female', wish.sex === 'f')}${option('m', 'Male', wish.sex === 'm')}</select></label><button class="do" data-do="newcomer" data-k="w-new">Add to ${esc(S.name)}</button>
  <h3>Set stats</h3><label class="field">Who<select data-wish="who" data-k="w-who">${option('all', 'Everyone', wish.who === 'all')}${S.villagers.map(v => option(v.id, full(v), v.id === wish.who)).join('')}</select></label>
  ${NEED_BARS.map(slide).join('')}<details data-k="w-skills"><summary>Skills</summary>${Object.keys(world.trades).map(k => slide([`skill:${k}`, world.trades[k].skill])).join('')}</details>
  <h3>Give items</h3><div class="give"><label class="field">Item<select data-wish="item" data-k="w-item">${S.gifts.slice().sort().map(i => option(i, cap(goodsName(i)), i === wish.item)).join('')}</select></label><label class="field">How many<input type="number" min="1" max="500" value="${wish.n}" data-wish="n" data-k="w-n"></label></div><button class="do" data-do="give" data-k="w-give">Give to the village</button>
  <h3>Unlock a recipe</h3>${r ? `<label class="field">Recipe<select data-wish="id" data-k="w-id">${eras.map(([e, l]) => `<optgroup label="${esc(e)}">${l.map(x => option(x.id, cap(x.id), x.id === wish.id)).join('')}</optgroup>`).join('')}</select></label><p class="soft">${esc(cap(r.desc))}.${r.kind === 'structure' ? ' The first one is built for them.' : ''}</p><button class="do" data-do="unlock" data-k="w-unlock">Unlock</button>` : '<p class="empty">They know everything there is to know.</p>'}`;
}
// The sliders follow the island without the panel being drawn again, so a choice being made is never interrupted.
function showStats() {
  const of = wish.who === 'all' ? S.villagers : S.villagers.filter(v => v.id === wish.who); if (!of.length) return;
  for (const i of $('panel').querySelectorAll('[data-stat]')) {
    const k = i.dataset.stat, n = Math.round(of.reduce((t, v) => t + (k === 'health' ? v.health : k.startsWith('skill:') ? v.skills[k.slice(6)] : v.needs[k]), 0) / of.length);
    i.value = n; i.nextElementSibling.textContent = n;
  }
}
async function useHand(body) {
  let ok = true; try { wish.said = (await ask(`/api/influence?island=${island}`, body)).said; } catch (e) { wish.said = e.message; ok = false; }
  render(true); return ok;
}
// What has been typed is kept when the panel is drawn again.
function fillWords() { for (const k of ['text', 'name']) { const i = $('panel').querySelector(`[data-wish="${k}"]`); if (i && i.value !== wish[k]) i.value = wish[k]; } }
const readWish = i => { wish[i.dataset.wish] = ['n', 'age'].includes(i.dataset.wish) ? +i.value : ['who', 'hear'].includes(i.dataset.wish) && i.value !== 'all' ? +i.value : i.value; };
$('panel').addEventListener('input', e => { if (e.target.dataset.stat) e.target.nextElementSibling.textContent = e.target.value; else if (['n', 'age', 'text', 'name'].includes(e.target.dataset.wish)) readWish(e.target); });
$('panel').addEventListener('change', e => {
  const i = e.target;
  if (i.dataset.stat) useHand({ kind: 'stat', who: wish.who, stat: i.dataset.stat, value: +i.value });
  else if (['text', 'name'].includes(i.dataset.wish)) readWish(i);
  else if (i.dataset.wish) { readWish(i); wish.said = ''; render(true); }
});
$('panel').addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  if (b.dataset.do === 'speak') return useHand({ kind: 'speak', who: wish.hear, text: wish.text }).then(ok => { if (ok) { wish.text = ''; fillWords(); } });
  if (b.dataset.do === 'newcomer') return useHand({ kind: 'newcomer', name: wish.name, sex: wish.sex, age: wish.age }).then(ok => { if (ok) { wish.name = ''; fillWords(); } });
  useHand(b.dataset.do === 'give' ? { kind: 'give', item: wish.item, n: wish.n } : { kind: 'unlock', id: wish.id });
});
const icon = i => pic(i, S.known.find(k => k.id === i)?.kind);
// Fresh food is just "fish" in the stores; say so where it sits beside cooked, preserved and rotten.
// Food says what state it is in. So does water: what is in the stores has been boiled if the village boils its water.
const goodsName = i => i === 'water' ? `water (${S.boils ? 'boiled' : 'unboiled'})` : world.raw[i]?.food ? `${i} (raw)` : i;
const full = v => v.surname ? `${v.name} ${v.surname}` : v.name;
const who = (id, name) => `<button class="link" data-who="${id}" data-k="w${id}">${esc(name)}</button>`;
// Turns every name in a piece of text into a link to that person. `ids` says who the text is about, which settles
// shared first names; `isle` is the island the text comes from. Names of the dead stay plain, as nobody is there to open.
let folkFor, folkBy;
function folk() {
  if (folkFor === S) return folkBy;
  const all = S.sea.islands.map((x, i) => i === island ? S.villagers.map(v => [v.id, v.name, v.surname || '']) : x.folk || []);
  folkFor = S;
  return folkBy = all.map(l => {
    const by = new Map(), put = (k, id) => by.set(k, [...(by.get(k) || []), id]);
    for (const [id, name, surname] of l) { put(name, id); if (surname) put(`${name} ${surname}`, id); }
    const keys = [...by.keys()].sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return { by, find: keys.length ? new RegExp(`(?<![\\p{L}])(${keys.join('|')})(?![\\p{L}])`, 'gu') : null };
  });
}
const linkTo = (id, name, isle = island, image = '') => `<button class="link" data-who="${id}"${isle === island ? '' : ` data-from="${isle}"`}>${image}${esc(name)}</button>`;
function names(text, ids = [], isle = island) {
  const at = folk()[isle], others = S.sea.ties.filter(t => t.contact && t.between.includes(isle)).map(t => t.between.find(i => i !== isle)); text = String(text ?? '').replace(/\bgather(ing)? water\b(?! \()/i, '$& (unboiled)');
  const pick = (f, k) => { const l = f?.by.get(k) || []; return l.length < 2 ? l[0] : l.find(id => ids.includes(id)) ?? l[0]; };
  const swap = (t, i, rest) => { const f = folk()[i]; if (!f?.find) return rest(t); let out = '', from = 0; for (const m of t.matchAll(f.find)) { out += rest(t.slice(from, m.index)) + linkTo(pick(f, m[0]), m[0], i); from = m.index + m[0].length; } return out + rest(t.slice(from)); };
  return at ? swap(text, isle, t => others.reduceRight((rest, i) => t => swap(t, i, rest), esc)(t)) : esc(text);
}
const items = o => { const e = Object.entries(o).filter(([, n]) => n > 0); return e.length ? `<div class="tags">${e.sort((a, b) => b[1] - a[1]).map(([i, n]) => `<span class="tag" data-item="${esc(i)}" tabindex="0">${icon(i)}${esc(goodsName(i))} <b>${n}</b></span>`).join('')}</div>` : ''; };
const bar = (label, n, skill) => `<span>${label}</span><div class="bar"><i class="${skill ? 'skill' : n < 25 ? 'bad' : n < 50 ? 'mid' : ''}" style="width:${n}%"></i></div><span>${n}</span>`;
function face(v, size) {
  const kid = v.age < 14 ? 0.85 : 1, long = v.sex === 'f';
  const hair = v.age > 55 ? '#c9ccc9' : HAIR[v.look.hair], on = part => `<g transform="translate(20 32) scale(1.55)" stroke-linejoin="round" stroke-linecap="round">${layers(v, part).map(l => outfit(l, part)).join('')}</g>`;
  return `<svg class="face" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><path d="M${v.trade ? '10.7 42V31q0-5 5-5h8.6q5 0 5 5v11z' : '6 40a14 12 0 0 1 28 0z'}" fill="${COAT[v.trade] || '#8fb39f'}"${v.trade ? ' stroke="#10302f" stroke-width="1.4"' : ''}/>${long ? `<rect x="10" y="11" width="20" height="19" rx="8" fill="${hair}"/>` : ''}${on('body')}<circle cx="20" cy="18" r="${9 * kid}" fill="${SKIN[v.look.skin]}"/><path d="M10.5 17a9.5 9.5 0 0 1 19 0c-4-5-13-5-19 0z" fill="${hair}"/><circle cx="16.7" cy="19" r="1.2" fill="#222"/><circle cx="23.3" cy="19" r="1.2" fill="#222"/>${on('hat')}${layers(v, 'tool').length ? `<path d="M28 31Q33.6 33 32.4 37" fill="none" stroke="#10302f" stroke-width="6.4" stroke-linecap="round"/><path d="M28 31Q33.6 33 32.4 37" fill="none" stroke="${sleeve(v)}" stroke-width="4" stroke-linecap="round"/>` : ''}${on('tool')}${layers(v, 'tool').length ? `<circle cx="32.4" cy="36.6" r="2.6" fill="${SKIN[v.look.skin]}" stroke="#10302f" stroke-width="1.1"/>` : ''}</svg>`;
}
function homeLine(v) {
  const h = S.structures.find(s => s.id === v.house), live = h ? S.villagers.filter(o => o.house === h.id && o !== v) : [];
  return !h ? 'none, sleeps by the fire' : `<button class="link" data-home="${h.id}" data-k="h${h.id}" title="Show on the map">${esc(h.called || h.type)}</button>${h.called ? ` (${esc(h.type)})` : ''}, ${live.length ? `with ${live.map(o => who(o.id, o.name)).join(', ')}` : 'living alone'}`;
}
// Whether doing something needs an AI call of its own, or simple logic can handle it.
const CHOSE = { ai: ['AI', 'Needs an AI call when they do it.'], logic: ['Logic', 'Handled by simple logic, with no AI call. Simple logic also steps in between when they need to eat, drink, sleep or warm up.'] };
const chose = by => CHOSE[by] ? ` <span class="by ${by}" data-by="${by}" tabindex="0" aria-label="${CHOSE[by][0]}: ${CHOSE[by][1]}">${CHOSE[by][0]}</span>` : '';
// What they have planned next, in order. The same thing several times running is one line.
function queueList(v) {
  const l = []; for (const { text: t, by } of v.queue) if (l.at(-1)?.t === t && l.at(-1).by === by) l.at(-1).n++; else l.push({ t, by, n: 1 });
  const t = v.task, busy = t ? `<p><b>Seeing through:</b> ${names(t.text)}${chose(t.by)}</p><ul class="queue">${t.parts.map(p => `<li>${esc(goodsName(p.item))}: ${p.have} of ${p.need} set aside</li>`).join('')}</ul>` : '';
  return `${busy}<p><b>Coming up:</b>${l.length ? '' : v.asleep ? ' will plan the day while asleep' : ' nothing yet, will decide after this'}</p>${l.length ? `<ol class="queue">${l.map(({ t, n, by }) => `<li>${names(cap(t))}${n > 1 ? ` <span class="soft">${n} times</span>` : ''}${chose(by)}</li>`).join('')}</ol>` : ''}`;
}
// Relatives by generation, living and remembered. Everyone living can be clicked.
function familyTree(v) {
  const all = [...S.villagers, ...S.graves.map(g => ({ ...g, dead: true })), ...S.abroad.map(o => ({ ...o, dead: true, away: true, day: o.died }))], by = new Map(all.map(o => [o.id, o])), get = ids => [...new Set(ids)].map(i => by.get(i)).filter(Boolean);
  const parentsOf = o => get(o.parents.map(p => p.id)), childrenOf = o => all.filter(c => c.parents.some(p => p.id === o.id)), age = l => l.sort((a, b) => a.id - b.id), sexed = (o, m, f) => o.sex === 'm' ? m : f;
  const parents = parentsOf(v), grand = get(parents.flatMap(p => p.parents.map(q => q.id)));
  const siblings = age(all.filter(o => o !== v && o.parents.some(p => v.parents.some(q => q.id === p.id)))), kids = age(childrenOf(v));
  const partners = get([v.partner, ...all.filter(o => o.dead && o.partner === v.id).map(o => o.id), ...kids.flatMap(k => k.parents.map(p => p.id))].filter(i => i && i !== v.id));
  const grandkids = age([...new Set(kids.flatMap(childrenOf))]);
  if (!parents.length && !partners.length && !kids.length) return '<p class="empty">No family on the island yet.</p>';
  const card = (o, tie) => `<${o.dead || o === v ? 'div' : `button data-who="${o.id}" data-k="t${o.id}"`} class="kin${o === v ? ' me' : ''}${o.dead && !(o.away && !o.died) ? ' gone' : ''}">${face(o, 38)}<b>${esc(o.name)}</b>${o.surname ? `<span>${esc(o.surname)}</span>` : ''}${o.origin ? flag(o.origin) : ''}<small>${tie}${o.away && !o.died ? `, on ${esc(o.isle)}` : o.dead ? `, died day ${o.day}` : ''}</small></${o.dead || o === v ? 'div' : 'button'}>`;
  const row = (l, tie) => l.length ? `<div class="gen">${l.map(o => card(o, tie(o))).join('')}</div>` : '';
  const middle = `<div class="gen">${siblings.map(o => card(o, sexed(o, 'brother', 'sister'))).join('')}${card(v, 'selected')}${partners.map(o => card(o, o.id === v.partner ? 'partner' : o.dead && !(o.away && !o.died) ? 'late partner' : 'former partner')).join('')}</div>`;
  return `<div class="tree">${row(grand, o => sexed(o, 'grandfather', 'grandmother'))}${row(parents, o => sexed(o, 'father', 'mother'))}${middle}${row(kids, o => sexed(o, 'son', 'daughter'))}${row(grandkids, o => sexed(o, 'grandson', 'granddaughter'))}</div>`;
}
// What fills each slot, how worn it is, and a way for the player to change it.
const inSlot = (v, k) => k === 'hand' ? v.hand : v.gear[k];
const wearOf = (v, i) => v.life[i] == null ? '' : `<span class="life" role="img" aria-label="${Math.round(v.life[i] * 100)}% of its use left" title="${Math.round(v.life[i] * 100)}% of its use left"><i class="${v.life[i] < .25 ? 'low' : ''}" style="width:${v.life[i] * 100}%"></i></span>`;
const thing = i => `<span class="tag" data-item="${esc(i)}" tabindex="0">${icon(i)}${esc(i)}</span>`;
function equipment(v) {
  const spare = Object.keys(v.inv).filter(i => i !== v.hand);
  return `<ul class="slotlist">${S.slots.filter(s => v.age >= s.age).map(s => { const i = inSlot(v, s.key); return `<li><span class="soft">${s.name}${v.picked[s.key] === 'you' ? '<small>Your choice</small>' : ''}</span><span>${i ? thing(i) + wearOf(v, i) : '<span class="soft">Nothing</span>'}</span><button class="small" data-equip="${s.key}" data-k="e-${s.key}" aria-label="Change ${s.name.toLowerCase()}">Change</button></li>`; }).join('')}</ul>${spare.length ? `<p class="soft">Other tools they own</p><div class="tags">${spare.map(thing).join('')}</div>` : ''}`;
}
function equipDialog(v, key) {
  const s = S.slots.find(s => s.key === key), now = inSlot(v, key), own = key === 'hand' ? Object.keys(v.inv).filter(i => i !== now) : [], from = S.rack[key].filter(i => i !== now && !own.includes(i));
  const pickOne = (item, title, note, img = '') => `<li><button type="button" data-wield="${esc(item)}">${img}<span><b>${esc(title)}</b>${note ? `<small>${esc(note)}</small>` : ''}</span></button></li>`;
  const good = i => (S.goods[i]?.effects || []).filter(e => !e.includes('->')).join('. '), list = [...own.map(i => pickOne(i, cap(i), `Already theirs. ${good(i)}`, icon(i))), ...from.map(i => pickOne(i, cap(i), `${S.stock[i]} in the stores. ${good(i)}`, icon(i)))];
  dialog(`<h2>${esc(v.name)}: ${s.name.toLowerCase()}</h2><p>${now ? `Now: ${esc(now)}.` : 'Nothing there now.'}${list.length ? '' : ' The stores hold nothing else that would go here.'}</p><ul class="choices">${list.join('')}${now ? pickOne('none', 'Nothing', 'Put it back in the stores') : ''}${pickOne('auto', `Let ${v.name} decide`, key === 'hand' ? 'They take whatever their work needs' : 'They pick the best there is')}</ul><p class="bad" id="equipError" role="alert"></p><div class="actions"><button type="button" data-close>Cancel</button></div>`);
  veilAll($('dlgBody'));
  for (const b of $('dlgBody').querySelectorAll('[data-wield]')) b.onclick = async () => { try { const { said } = await ask(`/api/influence?island=${island}`, { kind: 'equip', who: v.id, slot: key, item: b.dataset.wield }); $('dlg').close(); toast('story', said); } catch (e) { $('equipError').textContent = e.message; } };
}
$('panel').addEventListener('click', e => { const b = e.target.closest('[data-equip]'), v = b && S.villagers.find(v => v.id === selected); if (v) equipDialog(v, b.dataset.equip); });
// What is affecting them, what it does and where it came from.
function conditionList(v) {
  if (!v.conditions.length) return '';
  const does = c => Object.entries(c.effects).map(([k, n]) => `<span class="cut${n > 0 ? ' lift' : ''}">${k} ${typeof n === 'number' ? signed(n) : esc(n.replace('-', '−'))}</span>`).join('');
  return `<ul class="conds">${v.conditions.map(c => `<li>${pic(c.food || c.key)}<div><b>${esc(c.name)}</b> ${does(c)}<small>${/^caught/.test(c.from) ? '' : 'From '}${names(c.from)}${c.day != null ? `, since day ${c.day}` : ''}${c.dressed ? '. Bandaged, and on the mend' : ''}${c.hours ? `. Wears off in ${c.hours} hour${c.hours > 1 ? 's' : ''}` : ''}</small></div></li>`).join('')}</ul><p class="soft hourly">Changes to needs and health are for each hour.</p>`;
}
function personPanel() {
  const v = S.villagers.find(v => v.id === selected);
  if (!v) return '<p class="empty">Nobody is left on the island. Start a new one to try again.</p>';
  const rels = S.rels.filter(r => r.a === v.id || r.b === v.id).map(r => ({ id: r.a === v.id ? r.b : r.a, label: r.a === v.id ? r.label : r.back, aff: r.a === v.id ? r.ab : r.ba, theirs: r.a === v.id ? r.ba : r.ab })).filter(r => Math.abs(r.aff) > 4 || Math.abs(r.theirs) > 4 || r.label === 'partner').sort((a, b) => Math.abs(b.aff) - Math.abs(a.aff));
  const nm = id => S.villagers.find(o => o.id === id)?.name;
  const carry = {};
  for (const [i, n] of Object.entries(v.bag)) carry[i] = (carry[i] || 0) + n;
  return `<div class="hero">${face(v, 66)}<div><h2>${esc(full(v))} <span class="sex" role="img" aria-label="${v.sex === 'm' ? 'male' : 'female'}" title="${v.sex === 'm' ? 'Male' : 'Female'}">${pic(v.sex === 'm' ? 'male' : 'female')}</span></h2><div>${v.trade ? `${v.trade === 'herder' ? picture('goat') : tradePic(v.trade)}${world.trades[v.trade].label}${v.craft ? ` and ${world.trades[v.craft].label.toLowerCase()}` : ''}` : v.age < 14 ? 'Child' : 'No trade yet'}, age ${v.age}</div><div class="soft">${v.traits.map(cap).join(', ')}${v.pregnant ? ', expecting a child' : ''}</div><div>${flag(v.origin)} From ${esc(v.origin)}${v.moved != null ? `, moved here on day ${v.moved}` : ''}</div></div></div>
  ${v.voice ? `<p class="heard">${pic('voice')} Heard a voice say: “${names(v.voice.text)}”</p>` : ''}${v.penance ? `<p class="bad">${pic('justice')} Working off a punishment, with no play by day.</p>` : ''}${v.shunned ? `<p class="bad">${pic('justice')} Being shunned. Only family will speak to them.</p>` : ''}
  ${v.thought ? `<p class="thought">${names(v.thought)}</p>` : ''}
  ${conditionList(v)}<p><b>Now:</b> ${names(v.doing)}${chose(v.by)}</p>${queueList(v)}<p><b>Home:</b> ${homeLine(v)}</p>${v.goal ? `<p><b>Ambition:</b> ${names(v.goal)}</p>` : ''}${v.ride ? `<p><b>Travels by:</b> ${v.ride}</p>` : ''}${v.tongues.map(([isle, n]) => `<p><b>Speaks with ${esc(isle)}:</b> ${n < 15 ? 'only gestures' : n < 45 ? 'a few words' : n < 80 ? 'gets by' : 'fluently'}</p>`).join('')}
  ${v.pet ? `<h3>Pet</h3><div class="pet">${picture(v.pet.kind)}<div><b>${esc(v.pet.name)}</b> the ${v.pet.kind}, who goes everywhere with them${petDoes(v.pet)}</div></div>` : ''}
  <h3>Needs</h3><div class="bars">${bar('Health', v.health)}${bar('Food', v.needs.food)}${bar('Water', v.needs.water)}${bar('Warmth', v.needs.warmth)}${bar('Comfort', v.needs.comfort)}${bar('Sleep', v.needs.energy)}${bar('Company', v.needs.social)}${bar('Fun', v.needs.fun)}</div>
  <h3>Equipment</h3>${equipment(v)}${v.packed ? `<p class="soft">${icon(v.packed)} ${esc(cap(v.packed))} put away ${v.house != null ? 'at home' : 'with their things'} until it turns cold.</p>` : ''}
  <h3>Carrying</h3><p class="soft">Load ${v.load} of ${v.limit}. Heavy things count double; equipment is not counted.</p><div class="left"><i style="width:${Math.min(100, v.load / v.limit * 100)}%"></i></div>${items(carry) || '<p class="empty">Nothing in their bag.</p>'}
  ${S.crimes.some(c => c.by === v.id && c.text) ? `<h3>Wrongdoing</h3><ul class="rows">${S.crimes.filter(c => c.by === v.id && c.text).map(c => `<li><span>${names(cap(c.text), [c.against])}</span><span class="soft">${fate(c)}, day&nbsp;${c.day}</span></li>`).join('')}</ul>` : ''}
  <h3>Skills</h3><div class="bars wide">${Object.entries(v.skills).sort((a, b) => b[1] - a[1]).map(([k, n]) => bar(world.trades[k].skill, n, true)).join('')}</div>
  <h3>Relationships</h3>${rels.length ? `<ul class="rows">${rels.slice(0, 12).map(r => `<li><span>${who(r.id, nm(r.id))} <span class="soft">${r.label}</span></span><span><span class="${r.aff < 0 ? 'bad' : 'good'}">${signed(r.aff)}</span> <span class="soft">theirs ${signed(r.theirs)}</span></span></li>`).join('')}</ul>` : '<p class="empty">Still getting to know everyone.</p>'}
  <h3>Family</h3>${familyTree(v)}
  <h3>Memories</h3>${v.memories.length ? `<ul class="rows">${v.memories.slice().reverse().map(m => `<li><span>${esc(m.text)}</span><span class="soft">Day&nbsp;${m.day}</span></li>`).join('')}</ul>` : '<p class="empty">Nothing memorable yet.</p>'}`;
}
// Shared places one by one, then every household's larder together.
function storage() {
  // Every place keeps its box even when it is empty, and things stay in order of name, so nothing jumps about.
  const homes = {}, part = (key, img, name, goods) => {
    const l = Object.entries(goods || {}).filter(([, n]) => n > 0).sort((a, b) => goodsName(a[0]).localeCompare(goodsName(b[0])));
    return `<section class="store"><h4 class="kept">${img}${name}</h4><div class="goods" data-scroll="${key}" tabindex="0" role="group" aria-label="${name}">${l.length ? l.map(([i, n]) => `<span class="tag" data-item="${esc(i)}">${icon(i)}<span>${esc(goodsName(i))}</span> <b>${n}</b></span>`).join('') : '<span class="empty">Empty</span>'}</div></section>`;
  };
  for (const s of S.structures) if (s.home) for (const [i, n] of Object.entries(s.store || {})) homes[i] = (homes[i] || 0) + n;
  return part('pile', pic('pile'), 'Village pile', S.pile) + S.structures.filter(s => !s.home && (s.store || s.works)).map(s => part(`s${s.id}`, pic(s.type, 'structure'), cap(esc(s.type)), s.store)).join('') + (S.structures.some(s => s.home) ? part('homes', pic('hut'), 'In people\'s homes', homes) : '');
}
const isPet = a => a[1] === 'dog' || a[1] === 'cat';
function strayCount() { const n = k => S.animals.filter(a => a[1] === k && !a[5]).length, say = k => `${n(k)} stray ${k}${n(k) === 1 ? '' : 's'}`; return `${say('dog')} and ${say('cat')} ${n('dog') + n('cat') === 1 ? 'wanders' : 'wander'} near the village.`; }
// Who leads, how they were chosen, and what they have asked everyone to put first.
function leaderBox() {
  const l = S.led, v = l && S.villagers.find(v => v.id === l.id); if (!v) return S.laws.length ? lawList() : '';
  return `<h3>Leader</h3><div class="lead">${face(v, 46)}<div><p>${who(v.id, full(v))}, chosen on day ${l.since} with ${l.votes} of ${l.of} votes.</p>${l.focus ? `<p><b>Comes first:</b> ${esc(l.focus.title)}</p>${l.focus.say ? `<p class="soft">“${names(l.focus.say)}”</p>` : ''}` : '<p class="soft">Will settle tonight what the village should put first.</p>'}</div></div>${lawList()}`;
}
const FATE = { pardon: 'Forgiven', amends: 'Made amends', labour: 'Set to work', shun: 'Shunned for a day', exile: 'Sent away' };
const fate = c => FATE[c.penalty] || (c.status === 'open' ? (c.text ? 'To be judged' : 'Nobody knows who') : c.status === 'unsolved' ? 'Never solved' : c.status === 'unanswered' ? 'Nothing was done' : 'Closed');
// What people have done to each other, and what came of it. Until somebody is found out, only the loss is known.
function crimeList() {
  return `<h3>Crime and punishment</h3>${S.crimes.length ? `<ul class="rows">${S.crimes.slice(0, 8).map(c => `<li><span>${c.text ? `${names(c.name, [c.by])} ${names(c.text, [c.against])}` : `Somebody took ${esc(c.lost)} from ${names(c.victim, [c.against])}`}</span><span class="soft">${fate(c)}, day&nbsp;${c.day}</span></li>`).join('')}</ul>` : '<p class="empty">Nobody has wronged anybody lately.</p>'}`;
}
function lawList() {
  return `<h3>Laws</h3>${S.laws.length ? `<ol class="laws">${S.laws.map(l => `<li>${names(l.text)}.<br><span class="soft">Made by ${names(l.by)} on day ${l.day}</span></li>`).join('')}</ol>` : '<p class="empty">No laws yet. The leader makes one when the village needs it.</p>'}`;
}
const MYSTERY = '<svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#dfe6df" stroke="#15302f" stroke-width="1.6"/><path d="M8.8 9.6Q9 6.4 12 6.4T15.2 9.4Q15.2 11.2 13.2 12.2Q12 12.9 12 14.6" fill="none" stroke="#15302f" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.3" fill="#15302f"/></svg>';
const tradePic = t => t === 'cook' && unlit() ? MYSTERY : pic(t);   // a steaming pot would give it away
const tradeMark = t => `<span class="mark" role="img" aria-label="${world.trades[t].label}" title="${world.trades[t].label}">${t === 'herder' ? picture('goat') : tradePic(t)}</span>`;
// Who is on a job, who has it in their plans, or which trade it is waiting for.
function jobWho(j) {
  const list = ids => ids.map(i => S.villagers.find(v => v.id === i)).filter(Boolean).map(v => esc(v.name)).join(', '), label = world.trades[j.trade].label.toLowerCase(), can = S.villagers.filter(v => v.trade === j.trade || v.craft === j.trade).map(v => v.id);
  const lines = [j.on.length && `<b>Working on it:</b> ${list(j.on)}`, j.next.length && `<b>Planning to:</b> ${list(j.next)}`].filter(Boolean);
  return lines.join('<br>') || `<b>Waiting for a ${label}</b><br>${can.length ? `${list(can)} ${can.length > 1 ? 'are' : 'is'} doing something else for now` : `Nobody is a ${label} yet, so someone else may help out`}`;
}
function villagePanel() {
  const open = Object.fromEntries(S.trades.map(t => [t.trade, t.need])), built = {};
  for (const s of S.structures) built[s.type] = (built[s.type] || 0) + 1;
  return `<h2>The village</h2><p class="soft">Room for ${S.homes} people. ${S.stats.births} births and ${S.stats.deaths} deaths so far.</p>
  ${leaderBox()}
  ${crimeList()}
  <h3>Trades</h3><ul class="rows">${Object.entries(world.trades).map(([k, t]) => {
    const p = S.villagers.filter(v => v.trade === k);
    return `<li><span>${k === 'herder' ? picture('goat') : tradePic(k)}${t.label}</span><span>${p.length ? p.map(v => who(v.id, v.name)).join(', ') : S.closed[k] ? `<span class="soft why" tabindex="0">${k === 'leader' ? 'Not chosen yet' : 'Not possible yet'}<span class="reason" role="tooltip">${esc(S.closed[k])}</span></span>` : '<span class="soft">Nobody yet; others help out</span>'}</span></li>`;
  }).join('')}</ul>
  <h3>Where things are kept</h3>${storage()}
  <h3>Built</h3>${items(built) || '<p class="empty">No buildings yet.</p>'}
  <h3>Animals</h3>${Object.keys(S.herd).length ? `<div class="tags">${Object.entries(S.herd).map(([k, n]) => `<span class="tag">${picture(k)}${k} <b>${n}</b></span>`).join('')}</div>` : '<p class="empty">None tamed yet.</p>'}<p class="soft">${S.animals.filter(a => !a[4] && !isPet(a) && a[1] !== 'mouse').length} wild animals roam the island.</p>
  <h3>Pets</h3>${S.animals.some(a => a[5]) ? `<ul class="rows">${S.animals.filter(a => a[5]).map(a => `<li><span>${picture(a[1])}${esc(a[6])} the ${a[1]}</span><span>${who(a[5], S.villagers.find(v => v.id === a[5])?.name || '')}</span></li>`).join('')}</ul>` : '<p class="empty">Nobody has one yet.</p>'}<p class="soft">${strayCount()}</p>
  <h3>Most needed work</h3>${S.board.length ? `<ul class="rows">${S.board.slice(0, 10).map(j => `<li class="job ${j.priority.toLowerCase()}"><span class="what">${tradeMark(j.trade)}<span>${names(j.text)}</span></span><span class="level">${j.priority}</span><span class="soft why" tabindex="0">${j.on.length ? `${j.on.length} on it` : j.next.length ? 'Planned' : 'Waiting'}<span class="reason" role="tooltip">${jobWho(j)}</span></span></li>`).join('')}</ul>` : '<p class="empty">Nothing pressing.</p>'}
  ${S.graves.length ? `<h3>Remembered</h3><ul class="rows">${S.graves.slice().reverse().map(g => `<li><span>${esc(full(g))}, ${g.age}</span><span class="soft">${esc(cap(g.cause))}, day ${g.day}</span></li>`).join('')}</ul>` : ''}`;
}
const foundBy = (who, say = esc) => !who ? '' : who === 'you' ? ', unlocked by you' : /^the people of /.test(who) ? `, learned from ${esc(who)}` : `, discovered by ${say(who)}`;
// The recipe behind a discovery, drawn with its ingredients.
const madeFrom = (h, named) => !h ? '' : h.via ? `<b>How:</b> worked out from the ${esc(h.via)} they already had` : `<b>Recipe:</b> ${esc(h.process)} ${Object.entries(h.ingredients).map(([i, n]) => `<span class="part"${named ? '' : ` data-item="${esc(i)}"`}>${n}x ${icon(i)}${esc(goodsName(i))}</span>`).join(' + ')}`;
// Pointing at a problem shows what people have tried, and what worked in the end.
function aboutProblem(key) {
  const p = S.problems.find(p => p.key === key); if (!p || p.live) return '';
  const tries = p.attempts || [];
  return `<h4>${esc(p.title)}</h4>${p.solved ? `<h5>What worked</h5><p>${icon(p.solved.by)}<b>${esc(cap(p.solved.by))}</b>${foundBy(p.solved.who)}, on day ${p.solved.day}</p><p>${madeFrom(p.solved.how, true)}</p>` : ''}<h5>${p.solved ? 'What they tried first' : 'What they have tried'}</h5>${tries.length ? `<ul>${tries.map(n => `<li>${esc(cap(n.text))} <span class="soft">${n.by ? `${esc(n.by)}, ` : ''}day ${n.day}</span></li>`).join('')}</ul>${p.earlier ? `<p class="soft">And ${p.earlier} earlier.</p>` : ''}` : `<p>${p.tries ? 'Their early tries were not written down.' : p.solved ? 'No failed tries on record.' : 'Nothing yet.'}</p>`}`;
}
// Troubles people have met, most pressing first, and then the ones an invention has put right.
const LEVELS = ['Critical', 'High', 'Normal', 'Low'];
function problemList() {
  const all = S.problems.filter(p => !p.solved).sort((a, b) => LEVELS.indexOf(a.priority) - LEVELS.indexOf(b.priority) || a.beyond - b.beyond || b.urgency - a.urgency || b.affects - a.affects || b.days - a.days || a.since - b.since), idle = all.filter(p => p.key.startsWith('idle:')), open = all.filter(p => !idle.includes(p)), done = S.problems.filter(p => p.solved).sort((a, b) => b.solved.day - a.solved.day);
  const when = p => p.since === p.last ? `Day ${p.since}` : `Since day ${p.since}, last on day ${p.last}`;
  const state = p => { const l = [...p.ideas.map(i => `${names(i.who)} ${i.busy ? 'is testing' : 'has an idea to try'}: ${esc(i.name)}`), ...(p.thinking.length ? [`${p.thinking.map(n => names(n)).join(' and ')} ${p.thinking.length > 1 ? 'are' : 'is'} thinking about it`] : []), ...(p.doing?.length ? [`${p.doing.map(n => names(n)).join(' and ')} ${p.doing.length > 1 ? 'are' : 'is'} seeing to it`] : [])];
    return `<span class="${l.length ? 'good' : 'soft'}">${l.join('. ') || 'Nobody is working on it yet'}.</span>${p.tries ? ` <span class="soft">${p.tries} ${p.tries > 1 ? 'tries have' : 'try has'} failed.</span>` : ''}`; };
  const later = '<span class="soft"><i>This problem is too advanced for us to solve yet.</i></span>';
  const card = p => `<div class="idea problem ${p.priority.toLowerCase()}" data-problem="${esc(p.key)}" tabindex="0"><span class="level">${p.priority}</span><b>${esc(p.title)}</b> <span class="soft">${when(p)}</span>${p.key === S.led?.focus?.key ? '<br><b class="first">The leader puts this first</b>' : ''}<br>${names(p.text)}${p.affects ? ` <b>Affects ${p.affects} of ${S.villagers.length} people.</b>` : ''}<br>${p.beyond && !p.ideas.length && !p.thinking.length ? later : state(p)}</div>`;
  return `<h3>Problems to solve</h3>${open.length ? open.map(card).join('') : '<p class="empty">Nothing is troubling the village right now.</p>'}
  ${idle.length ? `<details data-k="idle"><summary>Find a use for (${idle.length})</summary><div class="inner">${idle.map(card).join('')}</div></details>` : ''}
  ${done.length ? `<details data-k="solved"><summary>Solved problems (${done.length})</summary><div class="inner">${done.map(p => `<div class="idea" data-problem="${esc(p.key)}" tabindex="0"><b>${esc(p.title)}</b><br>Solved by ${esc(p.solved.by)} on day ${p.solved.day}${foundBy(p.solved.who, names)}.<br>${madeFrom(p.solved.how)}</div>`).join('')}</div></details>` : ''}`;
}
function techPanel() {
  return `<h2>Discoveries</h2><p class="soft">${S.stats.experiments} experiments tried, ${S.known.length} things discovered.</p>
  ${problemList()}
  <h3>Being worked on</h3>${S.pending.length ? S.pending.map(p => `<div class="idea"><b>${esc(cap(p.name))}</b> <span class="soft">by ${names(p.by)}, ${p.busy ? 'testing now' : 'gathering materials'}</span><br>${esc(cap(p.process))} ${Object.entries(p.ingredients).map(([i, n]) => `${n} ${esc(i)}`).join(' + ')}<br><span class="soft">${names(p.problem)}</span></div>`).join('') : '<p class="empty">No experiments under way.</p>'}
  ${S.totals.map((e, i) => {
    const k = S.known.filter(r => r.era === i && !r.custom);
    return k.length || i <= S.eraNo + 1 ? `<h3 class="era">${e.name}<span>${k.length} of ${e.total}</span></h3>${k.map(tech).join('') || '<p class="empty">Nothing yet.</p>'}` : '';
  }).join('')}
  ${S.known.some(k => k.custom) ? `<h3>Island originals</h3>${S.known.filter(k => k.custom).map(tech).join('')}` : ''}
  <h3>What failed</h3>${S.notes.length ? S.notes.slice().reverse().map(n => `<div class="idea">${n.problem ? `<b>Problem:</b> ${names(n.problem)}<br>` : ''}<b>Tried:</b> ${names(n.text)}<br><span class="soft">${n.by ? `${names(n.by)}, ` : ''}day ${n.day}</span></div>`).join('') : '<p class="empty">No failures recorded.</p>'}`;
}
// What it does, in numbers: what goes in and comes out, and which stats it changes.
// "2x Meat (raw) + 1x Salt -> 2x Meat (preserved)" drawn as icons, each named when pointed at. A hover panel can't be pointed at, so there the names are written out.
const swapLine = (t, named) => t.split(/( \+ | -> )/).map(part => {
  if (part === ' -> ') return ' <span role="img" aria-label="makes">&rarr;</span> ';
  const m = part.match(/^(\d+)x (.+)$/); if (!m) return esc(part);
  const id = m[2].toLowerCase().replace(/ \((raw|boiled|unboiled)\)$/, '');
  return named ? `<span class="part">${m[1]}x ${icon(id)}${esc(m[2])}</span>` : `<span class="part" data-item="${esc(id)}" data-name="${esc(m[2])}" role="img" aria-label="${esc(`${m[1]} ${m[2]}`)}" tabindex="0">${m[1]}x ${icon(id)}</span>`;
}).join('');
const does = (e, as, named) => `${as ? `<p><b>Counts as ${esc(as)}</b></p>` : ''}${e?.length ? `<ul class="does">${e.map(t => `<li>${t.includes(' -> ') ? swapLine(t, named) : esc(t)}</li>`).join('')}</ul>` : ''}`;
const tech = r => `<details data-k="t-${esc(r.id)}"><summary>${pic(r.id, r.kind)}${esc(cap(r.id))}</summary><p>${esc(cap(r.desc))}.</p>${does(r.effects, r.as)}<p>${esc(cap(r.process))} ${r.needs.map(esc).join(' + ')}.</p>${r.problem ? `<p>${/^It was meant to be /.test(r.problem) ? '<b>A happy accident:</b>' : '<b>Problem:</b>'} ${names(r.problem)}</p>` : ''}<p class="soft">${r.by === 'you' ? 'Unlocked by you' : `Discovered by ${names(r.by)}`} on day ${r.day}.${r.with ? ` ${madeFrom(r.with)}` : ''}</p></details>`;
const lineOf = r => r.label === 'partner' ? 'partner' : r.label === 'sweetheart' ? 'sweetheart' : ['parent', 'child', 'sibling'].includes(r.label) ? 'family' : /friend/.test(r.label) ? 'friend' : r.label === 'rival' ? 'rival' : 'other';
// Who thinks what of whom: a row for each person's opinions, a column for what others think of them.
const VIEWS = [[-101, 'Can’t stand', '#a83232'], [-40, 'Rival', '#e06a5f'], [-12, 'Cool', '#f6cfc9'], [-3, 'Neutral', '#e9ece9'], [4, 'Warm', '#cfe0f5'], [21, 'Friend', '#7fb0e6'], [56, 'Close friend', '#2563ad']];
const viewOf = n => VIEWS.findLast(([from]) => n >= from), signed = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
let pair = null;   // the square being read, as "row-column"
const viewsMap = () => { const m = new Map(); for (const r of S.rels) { m.set(`${r.a}-${r.b}`, { n: r.ab, tie: r.label }); m.set(`${r.b}-${r.a}`, { n: r.ba, tie: r.back }); } return m; };
function pairLine(m = viewsMap()) {
  const [a, b] = (pair || '').split('-').map(i => S.villagers.find(v => v.id === +i)); if (!a || !b) return '<span class="soft">Point at a square to read it, or choose a name to highlight that person.</span>';
  const say = (x, y) => { const r = m.get(`${x.id}-${y.id}`); return r ? `${who(x.id, x.name)} thinks of ${esc(y.name)}: <b>${signed(r.n)}</b>, ${viewOf(r.n)[1].toLowerCase()}` : `${who(x.id, x.name)} doesn’t know ${esc(y.name)} yet`; }, tie = m.get(`${a.id}-${b.id}`)?.tie;
  return `${say(a, b)}<br>${say(b, a)}${['partner', 'sweetheart', 'parent', 'child', 'sibling'].includes(tie) ? `<br><span class="soft">${esc(b.name)} is ${esc(a.name)}’s ${tie}</span>` : ''}`;
}
function matrix() {
  const all = S.villagers, m = viewsMap(), size = Math.max(17, Math.min(34, Math.floor(($('panel').clientWidth - 122) / all.length))), big = size >= 25;
  const cell = (a, b) => {
    if (a === b) return '<td class="self"></td>';
    const r = m.get(`${a.id}-${b.id}`), hot = a.id === selected || b.id === selected, id = `${a.id}-${b.id}`;
    if (!r) return `<td data-pair="${id}" class="none${hot ? ' hot' : ''}" aria-label="${esc(`${a.name} doesn’t know ${b.name}`)}"></td>`;
    const [from, l, c] = viewOf(r.n), close = ['partner', 'sweetheart'].includes(r.tie) ? ' pairs' : ['parent', 'child', 'sibling'].includes(r.tie) ? ' blood' : '';
    return `<td data-pair="${id}" class="v${close}${hot ? ' hot' : ''}${Math.abs(r.n) > 55 || from === -101 ? ' deep' : ''}" style="background:${c}" aria-label="${esc(`${a.name} of ${b.name}: ${signed(r.n)}, ${l}`)}">${big ? signed(r.n) : r.n < -12 ? '−' : r.n > 20 ? '+' : ''}</td>`;
  };
  const name = v => `<button data-who="${v.id}" aria-pressed="${v.id === selected}">${esc(v.name)}</button>`;
  return `<div class="grid" data-scroll="bonds" style="--c:${size}px"><table><thead><tr><th class="corner">Thinks &rarr;<br>of &uarr;</th>${all.map(v => `<th scope="col">${name(v)}</th>`).join('')}</tr></thead><tbody>${all.map(a => `<tr><th scope="row">${name(a)}</th>${all.map(b => cell(a, b)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const readPair = e => { const c = e.target.closest?.('[data-pair]'); if (!c || c.dataset.pair === pair) return; pair = c.dataset.pair; $('panel').querySelector('td.read')?.classList.remove('read'); c.classList.add('read'); $('pairline').innerHTML = pairLine(); };
$('panel').addEventListener('pointerover', readPair); $('panel').addEventListener('click', readPair);
function bondsPanel() {
  const couples = S.villagers.filter(v => v.partner && v.id < v.partner).map(v => [v, S.villagers.find(o => o.id === v.partner)]).filter(c => c[1]);
  const kids = S.villagers.filter(v => v.parents.length);
  return `<h2>Bonds</h2><p class="soft">Read along a row for what that person thinks of everybody else.</p>
  ${matrix().replace(`data-pair="${pair}" class="`, '$&read ')}
  <p id="pairline">${pairLine()}</p>
  <div class="key">${VIEWS.map(([, l, c]) => `<span><i class="box" style="background:${c}"></i>${l}</span>`).join('')}<span><i class="box none"></i>Never met</span><span><i class="box pairs"></i>Couple</span><span><i class="box blood"></i>Family</span></div>
  <h3>Couples</h3>${couples.length ? `<ul class="rows">${couples.map(([a, b]) => `<li><span>${who(a.id, a.name)} and ${who(b.id, b.name)} ${esc(a.surname)}</span></li>`).join('')}</ul>` : '<p class="empty">No couples yet.</p>'}
  <h3>Island-born</h3>${kids.length ? `<ul class="rows">${kids.map(v => `<li><span>${who(v.id, full(v))}, ${v.age}</span><span class="soft">Child of ${v.parents.map(p => names(p.name, [p.id])).join(' and ')}</span></li>`).join('')}</ul>` : '<p class="empty">No children yet.</p>'}`;
}
const isleOf = name => Math.max(0, S.sea.islands.findIndex(i => i.name === name));
const cargo = o => Object.entries(o).map(([i, n]) => `${n} ${esc(i)}`).join(', ');
// War or peace, how angry each side is, and who has crossed over to live.
function relationsBox(q, a, b) {
  const w = q.war, mood = n => n >= 60 ? 'furious' : n >= 25 ? 'angry' : n >= 10 ? 'uneasy' : 'calm';
  return `<h3>War and peace</h3>${w ? `<p class="bad">${pic('war')} <b>At war since day ${w.since}.</b> ${esc(w.by)} declared it.${w.why ? ` “${names(w.why, [], isleOf(w.by))}”` : ''}</p><p>${w.raids} raid${w.raids === 1 ? '' : 's'} so far. ${[a, b].map((x, i) => `${esc(x.name)} has won ${w.won[i]} and lost ${w.lost[i]} ${w.lost[i] === 1 ? 'life' : 'lives'}`).join('. ')}. No trade while it lasts.</p>${q.offer ? `<p class="good">${pic('peace')} ${esc(q.offer.by)} has offered peace.</p>` : ''}` : `<p>${pic('peace')} At peace.${q.wars.length ? ` The last war ended on day ${q.wars.at(-1).until}, after ${q.wars.at(-1).raids} raid${q.wars.at(-1).raids === 1 ? '' : 's'}.` : ''}</p>`}
  <p>${[a, b].map((x, i) => `${flag(x.name)} The people of ${esc(x.name)} are ${mood(q.moods[i])} with ${esc((i ? a : b).name)}.${q.settlers[i] ? ` ${q.settlers[i]} of them came from there.` : ''}`).join('<br>')}</p>`;
}
// What only one island has, so everybody else has to trade for it.
const onlyHere = () => `<h3>Found on one island only</h3><ul class="rows">${S.sea.islands.map(x => `<li><span>${flag(x.name)} ${esc(x.name)}</span><span>${x.only.length ? x.only.map(i => `${icon(i)}${esc(i)}`).join(', ') : '<span class="soft">nothing special</span>'}</span></li>`).join('')}</ul>`;
function seaPanel() {
  const q = S.sea, mine = q.ties.filter(t => t.between.includes(island)), met = mine.filter(t => t.contact), unmet = mine.filter(t => !t.contact).map(t => q.islands[t.between.find(i => i !== island)].name);
  const strangers = unmet.length ? `<p>Nobody on ${esc(q.islands[island].name)} knows about ${unmet.map(esc).join(', ').replace(/, ([^,]*)$/, ' or $1')} yet. Someone has to build a canoe and find the way.</p><p class="soft">${q.islands.some(x => x.boat) ? 'A boat is ready, and explorers set out in the mornings.' : 'No island has a boat yet.'}</p>` : '';
  return `<h2>Across the sea</h2>${met.map(t => tiePanel(t, met.length > 1)).join('')}${strangers}${onlyHere()}`;
}
function tiePanel(tie, several) {
  const q = { ...tie, concepts: S.sea.concepts }, [a, b] = tie.between.map(i => S.sea.islands[i]), far = tie.between[0] === island ? b : a, words = Object.entries(q.words), share = Math.round(words.length / q.concepts * 100);
  return `<h3 class="shore">${flag(far.name)} ${esc(far.name)}</h3><p>${names(q.contact.by, [], isleOf(q.contact.from))} of ${esc(q.contact.from)} made first contact on day ${q.contact.day}.</p>
  <div class="bars" style="margin-top:12px">${bar('Goodwill', Math.round(q.goodwill))}${bar('Language', q.tongue ? 100 : share, true)}</div>
  ${relationsBox(q, a, b)}
  <h3>Language</h3><p>${q.tongue ? `Both islands now share a common tongue, <b>${esc(q.tongue.name)}</b>, settled on day ${q.tongue.day}.` : `${esc(a.name)} speaks ${esc(a.language)} and ${esc(b.name)} speaks ${esc(b.language)}. They agree on ${words.length} of ${q.concepts} words.`}</p>
  ${words.length ? `<div class="words">${words.map(([c, w]) => `<span><b>${esc(w.word)}</b> <span class="soft">${esc(c)}, ${esc(w.of)}</span></span>`).join('')}</div>` : ''}
  <h3>Money</h3><p>${q.currency ? `Both islands accept the <b>${esc(q.currency.name)}</b>, in use since day ${q.currency.day}. ${esc(a.name)} holds ${a.coins} and ${esc(b.name)} holds ${b.coins}.` : q.moneyNeeded ? 'Barter is leaving debts behind, and people are looking for something better.' : `Barter only. ${q.friction ? `${q.friction} uneven swaps so far have left somebody owing.` : 'No debts yet.'}`}</p>
  <h3>Recent voyages</h3>${q.deals.length ? q.deals.slice(several ? -5 : -20).reverse().map(d => `<div class="deal"><b>${names(d.by, [], isleOf(d.from))}</b> to ${esc(d.to)} <span class="soft">day ${d.day}${d.muddled ? ', <span class="bad">misunderstood</span>' : ''}</span><br>Gave ${cargo(d.gave) || 'nothing'}${d.coins < 0 ? ` and ${-d.coins} coins` : ''}<br>Got ${cargo(d.got) || 'nothing'}${d.coins > 0 ? ` and ${d.coins} coins` : ''}</div>`).join('') : '<p class="empty">No voyages yet.</p>'}`;
}
// Everything the island holds: how much is left of each kind, whether it comes back, and what it gives.
const ENDLESS = new Set(['spring']);
function landPanel() {
  const by = {}; for (const [, type, , , , farm, n, max, regrow] of S.nodes) { if (farm) continue; const t = by[type] ||= { type, n: 0, max: 0, spots: 0, spent: 0, regrow: 0 }; t.n += n; t.max += max; t.spots++; t.regrow += regrow; if (n < 1) t.spent++; }
  const alive = f => S.animals.filter(f).length, stock = i => S.stock[i] || 0;
  const row = (type, img, name, left, most, note) => `<li class="res"><div class="resTop">${img}<b>${name}</b><span>${left}</span></div>${most ? `<div class="left"><i class="${most[0] < most[1] * .25 ? 'low' : ''}" style="width:${Math.min(100, most[0] / Math.max(1, most[1]) * 100)}%"></i></div>` : ''}${note ? `<small>${note}</small>` : ''}<div class="tags">${(S.resources[type] || []).map(g => `<span class="tag" data-item="${esc(g.item)}" tabindex="0">${icon(g.item)}${esc(goodsName(g.item))} <b>${stock(g.item)}</b></span>`).join('')}</div></li>`;
  const deposit = t => row(t.type, pic(`map ${t.type} 3`), esc(PLACES[t.type] || cap(t.type)), ENDLESS.has(t.type) ? 'never runs out' : `<b>${t.n}</b> of ${t.max}`, ENDLESS.has(t.type) ? null : [t.n, t.max], `${t.spots} ${t.spots === 1 ? 'place' : 'places'}${t.spent ? `, ${t.spent} used up` : ''}${t.regrow && !ENDLESS.has(t.type) ? `, grows back about ${+t.regrow.toFixed(1)} a day` : ''}`);
  const all = Object.values(by).sort((a, b) => a.n / a.max - b.n / b.max), grows = all.filter(t => t.regrow || ENDLESS.has(t.type)), dug = all.filter(t => !grows.includes(t));
  const pen = ks => alive(a => a[4] && ks.includes(a[1])), wildN = alive(a => !a[4] && !['dog', 'cat', 'mouse', 'horse'].includes(a[1]));
  const beastsRow = row('game', picture('deer'), 'Wild animals', `<b>${wildN}</b>`, null, 'Hunted for these, and they breed while enough are left') + [['dairy', 'goat', 'Milk', ['goat']], ['nest', 'fowl', 'Eggs', ['fowl']], ['fleece', 'sheep', 'Wool', ['sheep']]].filter(([t]) => S.resources[t]).map(([t, k, name, ks]) => row(t, picture(k), name, `<b>${pen(ks)}</b> ${k === 'goat' && pen(ks) !== 1 ? 'goats' : k} kept`, null, '')).join('');
  const none = Object.keys(S.resources).filter(t => !by[t] && !['game', 'dairy', 'nest', 'fleece'].includes(t)), from = t => S.sea.islands.filter((x, i) => i !== island && S.resources[t].some(g => x.only.includes(g.item))).map(x => flag(x.name)).join('');
  return `<h2>Resources</h2><p class="soft">What is left in the ground and growing on ${esc(S.name)}. The small numbers are what the village has in store.</p>
  <h3>Gone for good once used</h3><ul class="land">${dug.map(deposit).join('') || '<li class="empty">Nothing left to dig up.</li>'}</ul>
  <h3>Grows back</h3><ul class="land">${grows.map(deposit).join('')}</ul><h3>Animals</h3><ul class="land">${beastsRow}</ul>
  ${none.length ? `<h3>Not on this island</h3><div class="tags">${none.map(t => `<span class="tag">${pic(`map ${t} 3`)}${esc(PLACES[t] || cap(t))}${from(t) ? ` ${from(t)}` : ''}</span>`).join('')}</div>` : ''}`;
}
// Averages over everybody on this island, with the best and worst off for each need.
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
function statsPanel() {
  const all = S.villagers, n = all.length; if (!n) return '<h2>Stats</h2><p class="empty">Nobody is left on the island.</p>';
  const adults = all.filter(v => v.age >= 14), ill = all.filter(v => v.sick), days = Math.max(1, S.day), tile = (v, l) => `<div><b>${v}</b>${l}</div>`;
  const needs = [['Health', v => v.health], ['Food', v => v.needs.food], ['Water', v => v.needs.water], ['Warmth', v => v.needs.warmth], ['Comfort', v => v.needs.comfort], ['Sleep', v => v.needs.energy], ['Company', v => v.needs.social], ['Fun', v => v.needs.fun]];
  const low = needs.map(([l, f]) => { const v = all.reduce((a, b) => f(b) < f(a) ? b : a); return [l, v, f(v)]; }).sort((a, b) => a[2] - b[2]).slice(0, 4);
  const skills = Object.keys(world.trades).map(k => { const best = adults.reduce((a, b) => !a || b.skills[k] > a.skills[k] ? b : a, null); return [k, Math.round(mean(adults.map(v => v.skills[k]))), best]; }).sort((a, b) => b[1] - a[1]);
  const ties = l => S.rels.filter(r => lineOf(r) === l).length, tally = l => Object.entries(l.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);
  const row = (a, b) => `<li><span>${a}</span><span class="soft">${b}</span></li>`, housed = all.filter(v => v.house != null).length, sickness = tally(ill.map(v => v.sick.name)), causes = tally(S.graves.map(g => g.cause));
  return `<h2>Stats</h2><p class="soft">Averages for the ${n} people of ${esc(S.sea.islands[island].name)}, right now.</p>
  <div class="tiles">${tile(n, 'people')}${tile(mean(all.map(v => v.age)).toFixed(0), 'average age')}${tile(S.foodDays.toFixed(1), 'days of food')}${tile(`${housed} of ${n}`, 'have a home')}${tile(ill.length, 'ill now')}${tile(all.filter(v => v.pregnant).length, 'expecting')}</div>
  <h3>Average needs</h3><div class="bars">${needs.map(([l, f]) => bar(l, Math.round(mean(all.map(f))))).join('')}</div>
  <h3>Worst off</h3><ul class="rows">${low.map(([l, v, x]) => row(who(v.id, v.name), `${l.toLowerCase()} ${x}`)).join('')}</ul>
  <h3>Average skills</h3>${adults.length ? `<div class="bars wide">${skills.map(([k, x]) => bar(world.trades[k].skill, x, true)).join('')}</div><h3>Most skilled</h3><ul class="rows">${skills.map(([k, , v]) => row(world.trades[k].skill, `${who(v.id, v.name)} ${v.skills[k]}`)).join('')}</ul>` : '<p class="empty">No adults yet.</p>'}
  <h3>People</h3><ul class="rows">${row('Women and girls', all.filter(v => v.sex === 'f').length)}${row('Men and boys', all.filter(v => v.sex === 'm').length)}${row('Children under 14', n - adults.length)}${row('Over 60', all.filter(v => v.age > 60).length)}${row('Couples', all.filter(v => v.partner && v.id < v.partner).length)}${row('Friendships', ties('friend'))}${row('Rivalries', ties('rival'))}${row('Average load carried', mean(all.map(v => v.load)).toFixed(1))}</ul>
  <h3>Since the start</h3><ul class="rows">${row('Births', S.stats.births)}${row('Deaths', S.stats.deaths)}${row('Discoveries', `${S.stats.discoveries}, one every ${(days / Math.max(1, S.stats.discoveries)).toFixed(1)} days`)}${row('Experiments', S.stats.experiments)}${row('Food gone rotten', S.stats.rotted || 0)}${row('Rotten food burned', S.stats.burned || 0)}${row('Rotten food used as bait', S.stats.bait || 0)}${row('Buildings standing', S.structures.length)}${row('Road tiles', S.roads.length)}${row('Bridges', S.bridges.length)}</ul>
  ${sickness.length ? `<h3>Ill with</h3><ul class="rows">${sickness.map(([k, x]) => row(esc(cap(k)), x)).join('')}</ul>` : ''}${causes.length ? `<h3>Causes of death</h3><ul class="rows">${causes.map(([k, x]) => row(esc(cap(k)), x)).join('')}</ul>` : ''}${sharing?.available ? `<h3>Anonymous stats</h3><ul class="rows"><li><span>Sharing is ${sharing.on ? sharing.stories ? 'on, with stories' : 'on' : 'off'}</span><button class="link" data-share data-k="share">Change</button></li></ul>` : ''}`;
}
const FILTERS = { story: ['Story', ['arrival', 'trade', 'discovery', 'era', 'love', 'bond', 'strife', 'birth', 'death', 'contact', 'animal', 'home', 'gift', 'crime', 'justice', 'war', 'peace', 'move', 'voice']], conflict: ['Conflict', ['strife', 'crime', 'justice', 'war', 'peace']], sea: ['Sea', ['sea', 'contact', 'word', 'move', 'war', 'peace']], talk: ['Conversations', ['talk']], ideas: ['Inventing', ['idea', 'fail', 'discovery']], all: ['Everything', null] };
function logPanel() {
  const f = FILTERS[filter][1], l = S.log.filter(x => !f || f.includes(x.type)).reverse();
  return `<h2>Chronicle</h2><div class="filters" style="margin-top:10px">${Object.entries(FILTERS).map(([k, [n]]) => `<button data-filter="${k}" data-k="f${k}" aria-pressed="${k === filter}">${n}</button>`).join('')}</div>
  ${l.length ? `<ul class="log">${l.map(x => `<li><span>${x.type === 'animal' ? picture('goat') : pic(x.type === 'gift' ? 'basket' : x.type)}</span><span class="${['era', 'discovery', 'birth', 'death', 'contact'].includes(x.type) ? 'big' : ''}">${names(x.text, x.who)}${x.words ? ` “${names(x.words)}”` : ''} <small>Day ${x.day}</small></span></li>`).join('')}</ul>` : `<p class="empty">${filter === 'talk' && !S.ai.ready ? 'Conversations are voiced by the AI. Add a Cloud API key or a local model to hear them.' : 'Nothing here yet.'}</p>`}`;
}

// ── map
const canvas = $('map'), ctx = canvas.getContext('2d'), P = 24;
let view = { x: 0, y: 0, z: 1 };
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// Colours of the ground through the year: beach, grass, forest floor, hills, mountain, grass blades, and tree crowns with their highlights.
const GROUND = {
  Spring: ['#ecd9a0', '#93c465', '#78ae55', '#a9ad84', '#8b8f88', '#6fa94a', [['#3d8246', '#63ab58'], ['#3d8246', '#63ab58'], ['#d58ba6', '#f3bfcf']]],
  Summer: ['#ecd9a0', '#86b35a', '#6b9d4b', '#a3a582', '#8b8f88', '#6f9c48', [['#2f6a3c', '#458a4b']]],
  Autumn: ['#e6d09a', '#b3ab58', '#a08d47', '#aca07c', '#8d8c84', '#94883f', [['#b4552a', '#dd8238'], ['#c28a28', '#e6b549'], ['#93402f', '#c4613a'], ['#4f7440', '#6f9350']]],
  Winter: ['#ece6d2', '#e9f0f1', '#dbe6e6', '#d3dbdb', '#a7b0b1', '#b9c8c6', [['#4c6d62', '#ffffff'], ['#5c7a6e', '#ffffff']]],
};
function paintTerrain(season) {
  const [beach, grass, forest, hill, mountain, blade, crowns] = GROUND[season] || GROUND.Summer;
  const { W, H, tiles } = world, c = document.createElement('canvas');
  c.width = W * P; c.height = H * P;
  const g = c.getContext('2d'), at = (x, y) => tiles[y * W + x];
  // Rounded layers from sea floor to summit give a soft, natural outline.
  const layer = (test, colour, r) => { g.fillStyle = colour; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (test(at(x, y))) { g.beginPath(); g.arc((x + .5) * P, (y + .5) * P, r * P, 0, 7); g.fill(); } };
  layer(t => t >= 1, '#17606d', 1.7); layer(t => t >= 1, '#23808a', 1.05); layer(t => t >= 1, '#3fa3a3', .75);
  layer(t => t >= 2, '#c9ecdf', .92); layer(t => t >= 2, beach, .78);
  layer(t => t >= 3, grass, .78); layer(t => t === 4, forest, .8);
  layer(t => t === 5 || t === 6, hill, .82); layer(t => t === 6, mountain, .8);
  // The river: one continuous stroke through neighbouring tiles, running out into the sea.
  for (const [colour, wide] of [['#d9d3a0', 1.15], ['#3f9bb5', .8]]) {
    g.strokeStyle = colour; g.lineWidth = wide * P; g.lineCap = 'round'; g.beginPath();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === 7) for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const t = at(x + a, y + b); if (t !== 7 && t > 1) continue;
      g.moveTo((x + .5) * P, (y + .5) * P); g.lineTo((x + a * (t === 7 ? 1 : .6) + .5) * P, (y + b * (t === 7 ? 1 : .6) + .5) * P);
    }
    g.stroke();
  }
  g.fillStyle = '#3f9bb5';
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) if ([at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)].every(t => t === 7)) g.fillRect((x + .5) * P, (y + .5) * P, P, P);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = at(x, y), h = hash(x, y), k = hash(y + 99, x), px = (x + .2 + h * .6) * P, py = (y + .2 + k * .6) * P;
    if (t === 3 && h < .5) { g.strokeStyle = blade; g.lineWidth = 1.4; g.beginPath(); g.moveTo(px - 3, py); g.lineTo(px - 4, py - 5); g.moveTo(px, py); g.lineTo(px, py - 6); g.moveTo(px + 3, py); g.lineTo(px + 4, py - 5); g.stroke(); }
    if (t === 4 && h < .75) tree(g, px, py, .75 + k * .5, crowns[Math.floor(h * 997) % crowns.length], season === 'Winter');
    if (t === 5 && h < .35) { g.fillStyle = '#8f9273'; g.beginPath(); g.ellipse(px, py, 8, 5, 0, Math.PI, 0); g.fill(); }
    if (t === 6 && h < .5) { const s = 13 + k * 14; g.fillStyle = '#6d726e'; g.beginPath(); g.moveTo(px - s, py + s * .6); g.lineTo(px, py - s); g.lineTo(px + s, py + s * .6); g.fill(); g.fillStyle = '#f0f4f1'; g.beginPath(); g.moveTo(px - s * .32, py - s * .48); g.lineTo(px, py - s); g.lineTo(px + s * .32, py - s * .48); g.lineTo(px + s * .08, py - s * .36); g.lineTo(px - s * .1, py - s * .5); g.fill(); }
    if (t < 2 && h < .05) { g.strokeStyle = '#ffffff30'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 7, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  }
  findWater();
  return c;
}
function tree(g, x, y, s, [crown, shine], snow) {
  g.fillStyle = '#5b4128'; g.fillRect(x - 1.5 * s, y - 2, 3 * s, 8 * s);
  g.fillStyle = crown; g.beginPath(); g.arc(x, y - 6 * s, 9 * s, 0, 7); g.fill();
  g.fillStyle = shine; g.beginPath(); if (snow) g.ellipse(x, y - 10.5 * s, 7.4 * s, 4.6 * s, 0, 0, 7); else g.arc(x - 2.5 * s, y - 8.5 * s, 5.5 * s, 0, 7); g.fill();
}
const inset = () => ({ w: canvas.clientWidth, h: canvas.clientHeight - $('people').offsetHeight });
function fit() {
  const { w, h } = inset(), { W, H, tiles } = world;
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  tiles.forEach((t, i) => { if (t > 1) { const x = i % W, y = Math.floor(i / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  view.z = Math.min(w / ((x1 - x0 + 5) * P), h / ((y1 - y0 + 5) * P));
  view.x = w / 2 - (x0 + x1 + 1) / 2 * P * view.z; view.y = h / 2 - (y0 + y1 + 1) / 2 * P * view.z;
}
function zoom(f, cx, cy) {
  const { w, h } = inset(); cx ??= w / 2; cy ??= h / 2;
  const z = Math.max(.3, Math.min(4, view.z * f)), k = z / view.z;
  view.x = cx - (cx - view.x) * k; view.y = cy - (cy - view.y) * k; view.z = z;
}
// Brings a building to the middle of the map and opens its label beside it.
function goHome(id) {
  const s = S?.structures.find(s => s.id === id); if (!s) return;
  const { w, h } = inset(), tip = $('tip'); view.z = Math.max(view.z, 2);
  view.x = w / 2 - (s.x + .5) * P * view.z; view.y = h / 2 - (s.y + .5) * P * view.z;
  canvas.scrollIntoView({ block: 'nearest' });
  pinned = id; tip.hidden = false; tip.classList.add('pinned'); setHTML(tip, aboutPlace(s));
  tip.style.left = `${Math.max(6, Math.min(w - tip.offsetWidth - 6, w / 2 + 22 * view.z))}px`; tip.style.top = `${Math.max(6, Math.min(h - tip.offsetHeight - 6, h / 2 - tip.offsetHeight / 2))}px`;
}
// Plants lean in the breeze from their roots. Gusts cross the island, so neighbours move together.
const BREEZE = { palm: .07, reeds: .13, grain: .12, herb: .07, latex: .03, tree: .03, bamboo: .05, cotton: .08, spice: .05 };
function sway(id, x, y, size, much, now) {
  ctx.save(); ctx.translate(x, y + size / 2); ctx.transform(1, 0, much * (Math.sin(now / 900 - x / 90) + Math.sin(now / 370 - y / 40) * .35), 1, 0, 0);
  art(id, 0, -size / 2, size); ctx.restore();
}
// Glints drifting on the river, and small waves rolling in to every shore.
let waters = [];
function findWater() {
  const { W, H, tiles } = world, at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : tiles[y * W + x]; waters = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = at(x, y), h = hash(x + 7, y + 3), px = (x + .5) * P, py = (y + .5) * P;
    if (t === 7) { const across = at(x - 1, y) === 7 || at(x + 1, y) === 7; waters.push({ px, py, h, dx: across ? 1 : 0, dy: across ? 0 : 1, river: true }); }
    else if (t < 2 && h < .7) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + a, y + b) >= 2) { waters.push({ px, py, h, dx: a, dy: b }); break; }
  }
}
function ripples(now, x0, y0, x1, y1) {
  ctx.lineCap = 'round';
  for (const { px, py, h, dx, dy, river } of waters) {
    if (px < x0 || px > x1 || py < y0 || py > y1) continue;
    const k = (now / (river ? 2600 : 4200) + h * 9) % 1, fade = Math.sin(k * Math.PI);
    ctx.strokeStyle = `rgba(255,255,255,${fade * (river ? .5 : .6)})`; ctx.lineWidth = river ? 1.3 : 1.7; ctx.beginPath();
    if (river) { const s = (k - .5) * 16, o = (h * 97 % 1 - .5) * 11, x = px + dx * s + dy * o, y = py + dy * s + dx * o; ctx.moveTo(x - dx * 4, y - dy * 4); ctx.quadraticCurveTo(x + dy * 1.6, y + dx * 1.6, x + dx * 4, y + dy * 4); }
    else { const s = k * 11 - 9, x = px + dx * s, y = py + dy * s, w = 5 + fade * 3; ctx.moveTo(x - dy * w, y - dx * w); ctx.quadraticCurveTo(x + dx * 4, y + dy * 4, x + dy * w, y + dx * w); }
    ctx.stroke();
  }
}
// The marks over people's heads: floating Zs, a shivering thermometer, a bubbling flask, a bobbing thought.
function moodMark(mark, x, y, now) {
  if (mark === 'love') { for (let i = 0; i < 3; i++) { const k = (now / 2400 + i / 3) % 1; ctx.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 1.6); art('one heart', x + Math.sin(k * 6 + i * 2.1) * 5, y + 4 - k * 20, 5 + k * 4.5); } ctx.globalAlpha = 1; return; }
  if (mark === 'sleep') { for (let i = 0; i < 3; i++) { const k = (now / 3000 + i / 3) % 1; ctx.globalAlpha = Math.sin(k * Math.PI); art('one z', x - 4 + k * 9 + Math.sin(k * 7) * 1.5, y + 6 - k * 17, 4 + k * 5.5); } ctx.globalAlpha = 1; return; }
  const t = now / 1000 + x, turn = mark === 'ill' ? Math.sin(t * 16) * .12 * Math.max(0, Math.sin(t * 2)) : mark === 'test' ? Math.sin(t * 5) * .2 : Math.sin(t * 2) * .06;
  ctx.save(); ctx.translate(x, y + (mark === 'think' ? Math.sin(t * 2.6) * 1.6 : 0)); ctx.rotate(turn); art(mark, 0, 0, 13); ctx.restore();
  if (mark === 'test') for (let i = 0; i < 3; i++) { const k = (t * .8 + i / 3) % 1; ctx.fillStyle = `rgba(214,140,200,${1 - k})`; ctx.beginPath(); ctx.arc(x + Math.sin(t * 3 + i * 2) * 2.5, y - 7 - k * 9, 1.2 + k, 0, 7); ctx.fill(); }
}
const art = (id, x, y, size) => stamp(ctx, id, x, y, size, view.z * (devicePixelRatio || 1));
// Animals are drawn facing right, at their own size. How they are drawn is in art.js.
const BULK = { mouse: .5, deer: 1, boar: .95, goat: .85, sheep: .95, horse: 1.15, fowl: .75, dog: .74, cat: .6 };
function beast(g, kind, x, y, left = false, how) {
  const s = BULK[kind]; g.save(); g.translate(x, y); g.scale(left ? -s : s, s); beasties[kind](g, how); g.restore();
}
// The straightest way out to open sea from the landing place, over as little land as possible.
function course() {
  if (course.at === S.port.x * 1000 + S.port.y && course.world === world) return course.way;
  const land = ([a, b]) => { let n = 0; for (let k = 1; k <= 14; k++) { const x = Math.round(S.port.x + a * k), y = Math.round(S.port.y + b * k); if (x >= 0 && y >= 0 && x < world.W && y < world.H) { const t = world.tiles[y * world.W + x]; n += t > 1 ? 5 : t ? .3 : 0; } } return n; };
  const ways = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
  course.at = S.port.x * 1000 + S.port.y; course.world = world; return course.way = ways.map(w => [land(w) - Math.abs(w[0]) * .5, w]).sort((a, b) => a[0] - b[0])[0][1];
}
// Other islands, once their fires have been seen or somebody has been there: small dark shapes around where the boats head, with smoke by day and a glow by night.
const FAN = [0, .55, -.55, 1.1, -1.1];
function farIsles() {
  if (!S.afar || !S.port) return []; if (farIsles.at !== world || farIsles.port !== S.port.x) { farIsles.at = world; farIsles.port = S.port.x; farIsles.spots = {}; }
  // Each keeps its own place on the horizon, however many are known.
  return S.afar.map(a => ({ ...a, ...(farIsles.spots[a.no] ||= farSpot(FAN[(a.no - (a.no > S.sea.islands.findIndex(x => x.name === S.name) ? 1 : 0)) % FAN.length])) }));
}
function farSpot(turn) {
  let x0 = world.W, x1 = 0, y0 = world.H, y1 = 0; world.tiles.forEach((t, i) => { if (t > 1) { const x = i % world.W, y = Math.floor(i / world.W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  const way = course(), at = Math.atan2(way[1], way[0]) + turn, cx = Math.cos(at), cy = Math.sin(at); let k = 4; while (k < 60 && S.port.x + cx * k > x0 - .5 && S.port.x + cx * k < x1 + .5 && S.port.y + cy * k > y0 - .5 && S.port.y + cy * k < y1 + .5) k += .5;
  return { x: (S.port.x + cx * k + .5) * P, y: (S.port.y + cy * k + .5) * P };
}
const drawFar = now => farIsles().forEach(f => drawIsle(f, now));
function drawIsle(f, now) {
  ctx.save(); ctx.translate(f.x, f.y);
  ctx.fillStyle = '#8fc6c433'; ctx.beginPath(); ctx.ellipse(0, 3, 34, 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#31606a'; ctx.beginPath(); ctx.moveTo(-26, 3); ctx.bezierCurveTo(-20, -4, -15, -3, -11, -8); ctx.bezierCurveTo(-7, -13, -2, -12, 2, -6); ctx.bezierCurveTo(8, -9, 13, -5, 17, -2); ctx.quadraticCurveTo(23, -1, 27, 3); ctx.closePath(); ctx.fill();
  if (f.met) sway(f.name, -4, -17, 15, .07, now);
  if (f.lit) for (let i = 0; i < 5; i++) { const k = (now / 5200 + i / 5) % 1; ctx.fillStyle = `rgba(222,228,226,${.55 * Math.sin(k * Math.PI)})`; ctx.beginPath(); ctx.arc(9 + k * 9 + Math.sin(now / 900 + i) * 1.2, -7 - k * 30, 1.8 + k * 4, 0, 7); ctx.fill(); }
  ctx.restore();
}
const glowFar = (now, dark) => farIsles().filter(f => f.lit).forEach(f => glowIsle(f, now, dark));
function glowIsle(f, now, dark) {
  const r = 26 + Math.sin(now / 260) * 1.6 + Math.sin(now / 97), g = ctx.createRadialGradient(f.x + 9, f.y - 5, 1, f.x + 9, f.y - 5, r), a = Math.min(1, dark * 2);
  g.addColorStop(0, `rgba(255,190,90,${.95 * a})`); g.addColorStop(.25, `rgba(255,140,50,${.45 * a})`); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x + 9, f.y - 5, r, 0, 7); ctx.fill();
}
// Whoever is in a boat is drawn between its two sides, in a row.
const afloat = new Map(), SEATS = { canoe: [0, 34], 'sailing ship': [2, 40], motorboat: [-5, 30] }, MAST = { canoe: [-19, -11], 'sailing ship': [-24, -16], motorboat: [-22, -13] };
function boat(kind, x, y, left, now, crew = [], rowing = false, isle = S.name) {
  const part = near => { ctx.save(); ctx.translate(x, y); if (left) ctx.scale(-1, 1); beasties[kind](ctx, near, { now, rowing }); ctx.restore(); };
  const [stern, top] = MAST[kind]; sway(isle, x + (left ? -stern : stern), y + top, 17, .1, now);   // whose boat it is
  const [mid, wide] = SEATS[kind], gap = Math.min(13, wide / Math.max(1, crew.length - 1));
  part(false);
  crew.forEach((v, i) => { const px = x + (left ? -1 : 1) * (mid + (crew.length - 1) * gap / 2 - i * gap); person({ ...v, ride: null, wading: false, seated: true }, { x: px, y: y - 7, tx: px + (left ? -1 : 1), ty: y - 7 }, now); });
  part(true);
}
function fish(g, x, y) {
  g.strokeStyle = '#10302f99'; g.lineWidth = .8; g.fillStyle = '#a9c9d6';
  g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x - 7.5, y - 2.6); g.lineTo(x - 7.5, y + 2.6); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(x, y, 5, 2.5, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#10302f'; g.beginPath(); g.arc(x + 2.8, y - .5, .6, 0, 7); g.fill();
}
// The same drawing as a small picture for the side panel.
const pictures = {};
function picture(kind) {
  if (!pictures[kind]) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 66; const [k, x, y] = { horse: [1.8, 15.4, 21.5], deer: [1.8, 16, 22.5], dog: [2.3, 12.6, 16.6], cat: [2.7, 11.2, 14.4] }[kind] || [2.1, 14.4, 17.5]; g.scale(k, k); beast(g, kind, x, y); pictures[kind] = c.toDataURL(); }
  return `<img class="beast" src="${pictures[kind]}" alt="">`;
}
let lastFrame = 0;
function draw(now) {
  const frame = Math.min(200, now - lastFrame); lastFrame = now;
  requestAnimationFrame(draw);
  const dpr = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); if (world) fit(); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0f4a56'; ctx.fillRect(0, 0, w, h);
  if (!S || !world) return;
  // The ground is painted once per season, and fades from one to the next.
  if (painted !== S.season) { fading = terrain && { old: terrain, from: now }; terrain = paintTerrain(S.season); painted = S.season; }
  ctx.save(); ctx.translate(view.x, view.y); ctx.scale(view.z, view.z);
  ctx.drawImage(terrain, 0, 0);
  if (fading) { const k = 1 - (now - fading.from) / 2500; if (k <= 0) fading = null; else { ctx.globalAlpha = Math.min(1, k); ctx.drawImage(fading.old, 0, 0); ctx.globalAlpha = 1; } }
  ripples(now, -view.x / view.z - P, -view.y / view.z - P, (w - view.x) / view.z + P, (h - view.y) / view.z + P);
  paths(S.roads);
  const pens = S.structures.filter(s => s.type === 'animal pen'), fence = near => { for (const s of pens) { ctx.save(); ctx.translate((s.x + .5) * P, (s.y + .5) * P); beasties.field(ctx, near, S.season, s.feed / s.feedMost); ctx.restore(); } };
  if (effortOn) effortMap(); else if (heatOn) heatMap(w, h);
  fence(false);
  for (const b of S.bridges || []) bridge(...b);
  for (const [n, type, x, y, amt, farm, left] of S.nodes) {
    const px = (x + .5) * P, py = (y + .5) * P;
    if (['game', 'dairy', 'nest', 'fleece'].includes(type)) continue;
    if (farm) { ctx.fillStyle = '#7a5532'; ctx.fillRect(px - 20, py - 14, 40, 28); for (let i = -2; i < Math.ceil(amt * 5) - 2; i++) sway('crop', px + i * 8, py + (i % 2 ? 5 : -4), 14, .12, now); }
    else if (type === 'shoal') [[-5, -4], [5, 4], [-6, 6], [6, -6]].slice(0, left < 1 ? 0 : Math.ceil(amt * 4)).forEach(([a, b], i) => fish(ctx, px + a, py + b + Math.sin(now / 500 + x + i * 2) * 1.5));
    else if (type !== 'spring' || !S.structures.some(s => s.x === x && s.y === y)) {
      const id = seasonal(`map ${type} ${left < 1 ? 0 : amt > .66 ? 3 : amt > .33 ? 2 : 1}`, S.season, x * 7 + n * 13), size = SIZES[type] || 27, y = py - (type === 'tree' ? 4 : 0);
      if (BREEZE[type]) sway(id, px, y, size, BREEZE[type], now); else art(id, px, y, size);
    }
  }
  const dock = dockAt(); if (dock) pier(dock, now);
  const chiefs = leadersHouse();
  for (const s of S.structures) {
    if (s.type === 'garden plot') continue;
    const px = (s.x + .5) * P, py = (s.y + .5) * P;
    if (s.type === 'animal pen' || s.type === 'dock' || moored(s)) continue;
    ctx.fillStyle = S.season === 'Winter' ? '#b8c4c2aa' : '#c7b27c99'; ctx.beginPath(); ctx.ellipse(px, py + 9, 19, 9, 0, 0, 7); ctx.fill();
    // A chimney stands behind a proper roof, but in front of a lean-to's.
    const stack = () => { const [a, b] = STACK[s.type]; art(/pipe/.test(s.vent) ? 'pipe stack' : 'clay stack', px + a, py + b, 13); }, fitted = s.vent && STACK[s.type];
    if (fitted && s.type !== 'lean-to') stack();
    art(s.type === 'campfire' ? 'fire logs' : s.id === chiefs ? leaderHome(s.type) : s.type, px, py, 34);
    if (fitted && s.type === 'lean-to') stack();
    if (s.wear >= 70) moodMark('mend', px + 16, py - 15, now);   // falling apart
  }
  if (Object.keys(S.pile).length) { const px = (world.home.x + .5) * P, py = (world.home.y + .5) * P; flagpole(px + 15, py + 11, 38, now); art('pile', px, py, 26); }
  const porch = {};   // dogs asleep outside each house
  for (const [id, kind, x, y, tame, owner, , bed, , , fond, ask] of S.animals) {
    // A pet goes indoors with its person, but a dog sleeps outside the door.
    const asleep = bed != null, door = bed && S.structures.find(s => s.id === bed);
    const keeper = owner && S.villagers.find(v => v.id === owner); if (!asleep && !ask && keeper && !keeper.away && keeper.inside != null && !seen.get(owner)?.moving) { beasts.delete(id); continue; }
    // Animals in a field keep off the fence.
    const pen = tame && pens.find(s => Math.abs(s.x - x) < 2 && Math.abs(s.y - y) < 2), keep = (n, mid, a, b) => pen ? Math.max((mid + .5) * P - a, Math.min((mid + .5) * P + b, n)) : n;
    // Pets trot along at their person's side, where they can be seen.
    const by = ask ? ask > 0 && seen.get(ask) : keeper && !keeper.away && seen.get(owner), side = id % 2 ? 15 : -15;
    const spot = door && (porch[bed] = (porch[bed] || 0) + 1), beside = spot && (spot % 2 ? 1 : -1) * (10 + Math.ceil(spot / 2) * 9);
    const tx = door ? (door.x + .5) * P + beside : by ? by.x + side : keep((x + .5) * P + (id * 29) % 11 - 5, pen?.x, 20, 20), ty = door ? (door.y + .5) * P + 15 : by ? by.y + 5 : keep((y + .5) * P + (id * 41) % 9 - 4, pen?.y, 14, 14), p = beasts.get(id) || { x: tx, y: ty };
    if (Math.abs(tx - p.x) > 1) p.left = tx < p.x;
    const going = Math.hypot(tx - p.x, ty - p.y) > 1.5;
    p.x += (tx - p.x) * .06; p.y += (ty - p.y) * .06; beasts.set(id, p);
    // Standing about, they put their heads down to graze or peck now and then.
    p.graze = (p.graze || 0) + ((!going && !asleep && Math.sin(now / 4000 + id * 2.3) > .1 ? 1 : 0) - (p.graze || 0)) * .05;
    beast(ctx, kind, p.x, p.y, p.left ?? id % 2 === 0, { id, now, tame, graze: p.graze, gait: going ? now / 95 + id : null, asleep: asleep && !going });
    if (fond) moodMark('love', p.x, p.y - 14, now);
    if (asleep && !going) moodMark('sleep', p.x + (p.left ?? id % 2 === 0 ? -9 : 9), p.y - 4, now);
  }
  fence(true);
  drawFar(now);
  // Boats head out from the landing place toward the edge of the map.
  if (S.port) {
    const bx = (S.port.x + .5) * P, by = (S.port.y + .5) * P, [cx, cy] = course(), home = cx < 0;
    // People who set off together share a boat.
    const crews = {}; for (const v of S.villagers) if (v.voyage != null && v.away) (crews[`${v.craft} ${v.voyage.toFixed(3)}`] ||= []).push(v);
    for (const id of afloat.keys()) if (!Object.values(crews).some(c => c[0].id === id)) afloat.delete(id);
    for (const crew of Object.values(crews)) {
      const out = crew[0].voyage * 14 * P, tx = bx + cx * out, ty = by + cy * out, p = afloat.get(crew[0].id) || { x: tx, y: ty, left: home };
      if (Math.abs(tx - p.x) > 2) p.left = tx < p.x;
      if (Math.hypot(tx - p.x, ty - p.y) > 9 * P) { p.x = tx; p.y = ty; }
      p.x += (tx - p.x) * .06; p.y += (ty - p.y) * .06; afloat.set(crew[0].id, p);
      boat(crew[0].craft, p.x, p.y + Math.sin(now / 400) * 1.5, p.left, now, crew, true);
    }
    if (S.boat && !dock && !S.villagers.some(v => v.away)) boat(S.boat, bx, by, home, now);
    const guests = {}; for (const [i, g] of S.visitors.entries()) (guests[`${g.craft}|${g.from}`] ||= []).push({ ...g, id: -1 - i, doing: '' });
    Object.entries(guests).forEach(([kind, crew], i) => boat(kind.split('|')[0], bx + 40, by + 20 + i * 26, !home, now + 900, crew, false, crew[0].from));
  }
  drift(now, w, h);
  // Nightfall, with firelight.
  const hr = S.hour, dark = hr < 5 ? .5 : hr < 7 ? (7 - hr) * .25 : hr > 20.5 ? .5 : hr > 18 ? (hr - 18) * .2 : 0;
  if (dark > 0 && !effortOn && !heatOn) {   // these layers keep their true colours at night
    ctx.fillStyle = `rgba(10,22,60,${dark})`; ctx.fillRect(-view.x / view.z, -view.y / view.z, w / view.z, h / view.z); glowFar(now, dark);
    const lit = S.structures.some(s => s.type === 'electric lights');
    for (const s of S.structures) if (['campfire', 'kiln', 'bloomery', 'forge', 'electric lights', 'blast furnace', 'cookhouse'].includes(s.type) || lit) {
      if (s.lit === false) continue;
      const px = (s.x + .5) * P, py = (s.y + .5) * P, r = (s.type === 'campfire' ? 6.5 * P : 60) + Math.sin(now / 160 + s.id) * 4, g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, `rgba(255,196,92,${dark * .9})`); g.addColorStop(1, 'rgba(255,170,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    }
  }
  // Flames go on after the dark so they stay bright at night.
  for (const s of S.structures) {
    const f = FLAMES[s.type]; if (!f || s.lit === false) continue;   // no flames without wood
    fire(ctx, (s.x + .5) * P + f[0], (s.y + .5) * P + f[1], f[2], now, s.id, f[3]);
  }
  // Smoke rises from a home's chimney while somebody cooks inside, and thins out once they've finished.
  for (const v of S.villagers) if (v.inside != null && v.doing === 'Cooking at home') cooked.set(v.inside, now);
  for (const s of S.structures) {
    const age = now - (cooked.get(s.id) ?? -1e9); if (!s.vent || !STACK[s.type] || age > 5000) continue;
    const [a, b] = STACK[s.type], x = (s.x + .5) * P + a, y = (s.y + .5) * P + b - 7;
    for (let i = 0; i < 4; i++) { const k = (now / 2600 + i / 4 + s.id * .13) % 1; ctx.globalAlpha = Math.sin(k * Math.PI) * .75 * Math.min(1, (5000 - age) / 2500); ctx.fillStyle = '#eef1ee'; ctx.strokeStyle = '#7d8a88'; ctx.lineWidth = .6; ctx.beginPath(); ctx.arc(x + (Math.sin(k * 5 + i) * 1.5 + k * 24) * Math.sign(a), y - k * 11, 1.8 + k * 3.6, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  const placed = [];
  for (const v of S.villagers) {
    if (v.away) { seen.delete(v.id); continue; }
    const tx = (v.x + .5) * P + ((v.id * 37) % 13 - 6), ty = (v.y + .5) * P + ((v.id * 53) % 11 - 5);
    // Walk at an even pace that lasts the whole tick, so slow days still move smoothly.
    const p = seen.get(v.id) || { x: tx, y: ty, tx, ty, left: 0 };
    if (p.tx !== tx || p.ty !== ty) { p.tx = tx; p.ty = ty; p.left = Math.min(S.tickMs, 5000) * 1.05; }
    const k = p.left > 0 ? Math.min(1, frame / p.left) : 1; p.left -= frame;
    p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.moving = Math.hypot(tx - p.x, ty - p.y) > 1; seen.set(v.id, p); placed.push([v, p]);
  }
  // Once through the door people are out of sight; the building shows how many are in.
  const indoors = new Map();
  for (let i = placed.length; i--;) { const [v, p] = placed[i]; if (v.inside == null || p.moving) continue; placed.splice(i, 1); indoors.set(v.inside, [...(indoors.get(v.inside) || []), v]); }
  if (waysOn) wayLines(now);
  placed.sort((a, b) => a[1].y - b[1].y);
  for (const [v, p] of placed) person(v, p, now);
  for (const s of S.structures) if (indoors.has(s.id)) { headcount((s.x + .5) * P, (s.y + .5) * P - 27, indoors.get(s.id), now); if (indoors.get(s.id).some(v => v.fond)) moodMark('love', (s.x + .5) * P, (s.y + .5) * P - 38, now); }
  ctx.restore();
  // Labels and speech stay a readable size at any zoom.
  said = [];
  const taken = [], clear = (x, y, w, h) => { if (taken.some(t => x < t[0] + t[2] && t[0] < x + w && y < t[1] + t[3] && t[1] < y + h)) return false; taken.push([x, y, w, h]); return true; };
  placed.sort((a, b) => (b[0].id === selected) - (a[0].id === selected));
  for (const [v, p] of placed) {
    const x = view.x + p.x * view.z, y = view.y + p.y * view.z, on = v.id === selected;
    ctx.font = '600 12px "Avenir Next",system-ui,sans-serif';
    const lw = ctx.measureText(v.name).width; if ((on || view.z > 1.15) && clear(x - lw / 2, y + 11 * view.z, lw, 13)) { said.push([x - lw / 2, y + 11 * view.z, lw, 13, v.id]); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#10302fdd'; ctx.strokeText(v.name, x, y + 11 * view.z); ctx.fillStyle = on ? '#ffd36b' : '#fff'; ctx.fillText(v.name, x, y + 11 * view.z); }
  }
  if (waysOn) wayNames(clear);
  taken.length = 0;
  for (const s of S.structures) { const v = (indoors.get(s.id) || []).find(v => v.say); if (v) bubble(`${v.name}: ${v.say.text}`, view.x + (s.x + .5) * P * view.z, view.y + ((s.y + .5) * P - 36) * view.z, w, clear, v.id); }
  for (const [v, p] of placed) if (v.say) bubble(v.say.text, view.x + p.x * view.z, view.y + (p.y - 29) * view.z, w, clear, v.id);
}
// Where a chimney stands on each kind of home, from its middle, and when each home was last cooked in.
const STACK = { 'lean-to': [-5, -13], hut: [6.5, -9], 'stone house': [7, -10], 'bamboo house': [6.5, -9] }, cooked = new Map();
// Where the flames sit in each drawing: across, down, size, and whether it's open to the air.
const FLAMES = { campfire: [0, 8, 1.15, true], kiln: [0, 11, .5], bloomery: [0, 11, .5], forge: [0, -5, .55], 'blast furnace': [2.6, 11, .45] };
// Planks from bank to bank, with a rail along each side.
// The movement layer: how hard each spot is to cross, in the same numbers people use to choose their way. Light is easy, dark is hard.
const EFFORT = [['road', 'Road', '#fff1dc'], ['plain', 'Open ground, bridge', '#fccf9c'], ['hill', 'Hill', '#f5a05c'], ['mountain', 'Mountain', '#db6a2c'], ['river', 'River', '#a03d12'], ['sea', 'Shallow sea', '#5e1f08']];
let effortOn = false, heatOn = false, waysOn = false;
function effortAt(x, y) {
  const t = world.tiles[y * world.W + x]; if (!t) return null;
  if (effortAt.S !== S) { effortAt.S = S; effortAt.easy = new Set([...S.roads, ...(S.spans || [])].map(([a, b]) => b * world.W + a)); effortAt.span = new Set((S.spans || []).map(([a, b]) => b * world.W + a)); }
  const i = y * world.W + x;
  return effortAt.span.has(i) ? 'bridge' : effortAt.easy.has(i) ? 'road' : t === 1 ? 'sea' : t === 7 ? 'river' : t === 6 ? 'mountain' : t === 5 ? 'hill' : 'plain';
}
const effortOf = k => world.effort[k === 'bridge' ? 'plain' : k];
function effortMap() {
  const colour = Object.fromEntries(EFFORT.map(([k, , c]) => [k, c])); colour.bridge = colour.plain;
  ctx.globalAlpha = .88;
  for (let y = 0; y < world.H; y++) for (let x = 0; x < world.W; x++) { const k = effortAt(x, y); if (k) { ctx.fillStyle = colour[k]; ctx.fillRect(x * P, y * P, P + .5, P + .5); } }
  ctx.globalAlpha = 1;
}
// The temperature layer: the air, warmer near a burning fire and under a roof, as people feel it before clothes and work.
const WARMTHS = [[28, '28° and up', '#b8461b'], [22, '22 to 27°', '#e88443'], [16, '16 to 21°', '#ece8dc'], [10, '10 to 15°', '#c3daec'], [4, '4 to 9°', '#8fbbdf'], [-2, '−2 to 3°', '#5891c8'], [-8, '−8 to −3°', '#2f68a6'], [-99, 'Below −8°', '#173f74']];
const degrees = n => `${Math.round(n)}`.replace('-', '\u2212').replace(/^\u22120$/, '0') + '°', warmthOf = n => WARMTHS.find(([from]) => Math.round(n) >= from)[2];
function heatAt(x, y) {
  const fire = S.structures.some(s => s.lit && s.reach && Math.hypot(s.x - x, s.y - y) <= s.reach), roof = S.structures.some(s => s.roofed && s.x === x && s.y === y);
  return { fire, roof, at: S.air + (fire ? S.heat.fire : 0) + (roof ? S.heat.indoors : 0) };
}
function heatMap(w, h) {
  if (heatMap.S !== S) { heatMap.S = S; heatMap.at = world.tiles.map((t, i) => t ? heatAt(i % world.W, Math.floor(i / world.W)).at : null); }
  const x0 = Math.max(0, Math.floor(-view.x / view.z / P)), y0 = Math.max(0, Math.floor(-view.y / view.z / P)), x1 = Math.min(world.W, Math.ceil((w - view.x) / view.z / P)), y1 = Math.min(world.H, Math.ceil((h - view.y) / view.z / P)), said = view.z > 1.6;
  ctx.font = '600 6.5px "Avenir Next",system-ui,sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const n = heatMap.at[y * world.W + x]; if (n == null) continue;
    ctx.globalAlpha = .85; ctx.fillStyle = warmthOf(n); ctx.fillRect(x * P, y * P, P + .5, P + .5); ctx.globalAlpha = 1;
    if (said) { ctx.strokeStyle = '#10302f22'; ctx.lineWidth = .5; ctx.strokeRect(x * P, y * P, P, P); ctx.fillStyle = Math.round(n) < 4 || Math.round(n) >= 28 ? '#fff' : '#15302f'; ctx.fillText(degrees(n), (x + 1) * P - 2, y * P + 2); }
  }
}
function heatHere(x, y) {
  const a = Math.floor(x / P), b = Math.floor(y / P); if (!heatOn || !world.tiles[b * world.W + a]) return '';
  const t = heatAt(a, b); return `<p>Temperature here: <b>${degrees(t.at)}</b></p>${t.fire || t.roof ? `<p class="soft">Air ${degrees(S.air)}${t.fire ? `, fire close by +${S.heat.fire}°` : ''}${t.roof ? `, indoors +${S.heat.indoors}°` : ''}</p>` : ''}`;
}
// The paths layer: where everybody who is walking is going, and the way they'll take.
const WAYS = ['#ffd23f', '#ff7a59', '#5ad1ff', '#b6f05a', '#ff8fd0', '#c4a5ff', '#4fe0b0', '#ffffff'];
const walking = () => S.villagers.filter(v => v.way && seen.has(v.id)).sort((a, b) => (a.id === selected) - (b.id === selected));
function wayLines(now) {
  const list = walking(), z = view.z, some = list.some(v => v.id === selected); ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  for (const v of list) {
    const on = v.id === selected, p = seen.get(v.id), mid = n => (n + .5) * P, [x, y] = v.way.at(-1); ctx.globalAlpha = on || !some ? 1 : .6;
    const line = new Path2D(); line.moveTo(p.x, p.y + 6); for (const [a, b] of [[v.x, v.y], ...v.way]) line.lineTo(mid(a), mid(b));
    ctx.setLineDash([]); ctx.strokeStyle = '#10302f'; ctx.lineWidth = (on ? 7 : 4.5) / z; ctx.stroke(line);
    ctx.setLineDash([9 / z, 6 / z]); ctx.lineDashOffset = -now / 50 / z; ctx.strokeStyle = WAYS[v.id % WAYS.length]; ctx.lineWidth = (on ? 4 : 2.4) / z; ctx.stroke(line); ctx.setLineDash([]);
    ctx.fillStyle = WAYS[v.id % WAYS.length]; ctx.strokeStyle = '#10302f'; ctx.lineWidth = 2 / z; ctx.beginPath(); ctx.arc(mid(x), mid(y), (on ? 8 : 6) / z, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#10302f'; ctx.beginPath(); ctx.arc(mid(x), mid(y), (on ? 3 : 2.2) / z, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function wayNames(clear) {
  for (const v of walking().reverse()) {
    const on = v.id === selected; if (!on && view.z <= 1.15) continue;
    const [a, b] = v.way.at(-1), text = `${v.name}: ${veil(v.doing)}`, x = view.x + (a + .5) * P * view.z, y = view.y + (b + .5) * P * view.z + 11; ctx.font = '600 12px "Avenir Next",system-ui,sans-serif'; const w = ctx.measureText(text).width + 12;
    if (!clear(x - w / 2, y, w, 18) && !on) continue;
    said.push([x - w / 2, y, w, 18, v.id]); ctx.fillStyle = '#10302fe6'; ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, 18, 6); ctx.fill(); ctx.fillStyle = WAYS[v.id % WAYS.length]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 9.5);
  }
}
function showScale() {
  if (!world || !S) return;
  for (const [id, on] of [['layer', effortOn], ['warmth', heatOn], ['ways', waysOn]]) $(id).setAttribute('aria-pressed', on); $('scale').hidden = !(effortOn || heatOn || waysOn);
  const n = waysOn ? S.villagers.filter(v => v.way).length : 0;
  setHTML($('scale'), (effortOn ? effortScale() : heatOn ? `<b>Temperature</b>${WARMTHS.map(([, l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}<small>Air ${degrees(S.air)}. A fire close by adds ${S.heat.fire}°, being indoors ${S.heat.indoors}°. From 16° up, nobody is cold.</small>` : '') + (waysOn ? `<b${effortOn || heatOn ? ' class="next"' : ''}>Paths</b><small>${n ? `${n} ${n === 1 ? 'person is' : 'people are'} walking. Each line ends where they are going.` : 'Nobody is walking just now.'} Click somebody to pick out theirs.</small>` : ''));
}
function effortScale() {
  return `<b>Effort to cross</b>${EFFORT.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l}<em>${+world.effort[k].toFixed(1)}</em></span>`).join('')}<small>Open ground counts as 1. People choose the way with the lowest total.</small>`;
}
// The dock: a pier from the shore out over the water, with the boats that are at home tied up along both sides.
const VESSELS = ['canoe', 'sailing ship', 'motorboat'], dockAt = () => S.structures.find(s => s.type === 'dock'), moored = s => { const d = VESSELS.includes(s.type) && dockAt(); return !!d && d.x === s.x && d.y === s.y; };
function pier(d, now) {
  let lx = 0, ly = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (world.tiles[(d.y + b) * world.W + d.x + a] > 1) { lx += a / (a * a + b * b); ly += b / (a * a + b * b); }
  const flat = Math.abs(lx) >= Math.abs(ly), out = flat ? [-Math.sign(lx) || 1, 0] : [0, -Math.sign(ly)], x = (d.x + .5) * P, y = (d.y + .5) * P, back = P * 1.05, on = P * 2;
  const home = S.structures.filter(s => moored(s) && !S.villagers.some(v => v.away && v.craft === s.type)), spot = i => { const k = 14 + Math.floor(i / 2) * 26, side = i % 2 ? 1 : -1; return flat ? [x + out[0] * (k + 8), y + side * (side > 0 ? 21 : 17)] : [x + side * 36, y + out[1] * k]; };
  const tie = i => { const [a, b] = spot(i); boat(home[i].type, a, b + Math.sin(now / 700 + i * 2) * 1.2, out[0] < 0, now); };
  home.forEach((_, i) => { if (!flat || i % 2 === 0) tie(i); });
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(out[1], out[0]));
  ctx.fillStyle = '#06323f55'; ctx.fillRect(-back, -6, back + on, 18);
  for (let k = 0; k <= on; k += P * .95) for (const e of [-9, 9]) { ctx.fillStyle = '#10302f'; ctx.beginPath(); ctx.arc(k, e, 3.6, 0, 7); ctx.fill(); ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.arc(k, e, 2.3, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#b98249'; ctx.strokeStyle = '#10302f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-back, -8, back + on, 16, 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 5 - back; k < on - 2; k += 5) { ctx.moveTo(k, -7); ctx.lineTo(k, 7); } ctx.stroke();
  ctx.restore();
  const [fx, fy] = [x - out[0] * back * .8, y - out[1] * back * .8]; flagpole(flat ? fx : fx - 13, flat ? fy - 8 : fy, 34, now);
  home.forEach((_, i) => { if (flat && i % 2) tie(i); });
}
// The island's flag on a pole that stands on x, y.
function flagpole(x, y, tall, now) {
  ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.ellipse(x + 2, y, 5, 2, 0, 0, 7); ctx.fill();
  ctx.lineCap = 'round'; for (const [c, w] of [['#10302f', 4], ['#7a5230', 2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - tall); ctx.stroke(); }
  sway(S.name, x + 7, y - tall + 10, 24, .06, now);
}
function bridge([x0, y0], [x1, y1]) {
  const a = (x0 + .5) * P, b = (y0 + .5) * P, dx = (x1 - x0) * P, dy = (y1 - y0) * P, d = Math.hypot(dx, dy), end = P * .28;
  ctx.save(); ctx.translate(a, b); ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = '#0003'; ctx.fillRect(end, -7, d - end * 2, 18);
  ctx.fillStyle = '#b98249'; ctx.strokeStyle = '#10302f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(end, -8, d - end * 2, 16, 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = end + 5; k < d - end - 2; k += 5) { ctx.moveTo(k, -7); ctx.lineTo(k, 7); } ctx.stroke();
  for (const e of [-8.5, 8.5]) for (const [c, w] of [['#10302f', 4], ['#8d5f34', 2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(end - 2, e); ctx.lineTo(d - end + 2, e); ctx.stroke(); }
  ctx.restore();
}
// Roads join up with whichever road tiles are next to them, cutting corners only where there's no square way round.
function paths(roads) {
  if (!roads.length) return;
  const on = new Set(roads.map(r => r.join())), has = (x, y) => on.has(`${x},${y}`), mid = n => (n + .5) * P;
  // The outer corners of paved ground are rounded off, unless another road or a bridge meets them there.
  const soft = new Map(), spans = S.spans || [];
  for (const [x, y] of roads) {
    const a = has(x + 1, y) - has(x - 1, y), b = has(x, y + 1) - has(x, y - 1);
    if (a && b && has(x + a, y + b) && !has(x - a, y - b) && !spans.some(([p, q]) => Math.abs(p - x) < 2 && Math.abs(q - y) < 2)) soft.set(`${x},${y}`, [x, y, a, b]);
  }
  // Two corners side by side can't both be rounded.
  const tight = [...soft].filter(([, [x, y, a, b]]) => soft.has(`${x + a},${y}`) || soft.has(`${x},${y + b}`)); for (const [k] of tight) soft.delete(k);
  const line = new Path2D(), round = new Path2D(), cut = (x, y) => soft.has(`${x},${y}`);
  for (const [x, y, a, b] of soft.values()) {
    for (const p of [line, round]) { p.moveTo(mid(x + a), mid(y)); p.quadraticCurveTo(mid(x), mid(y), mid(x), mid(y + b)); }
    round.lineTo(mid(x + a), mid(y + b)); round.closePath();
  }
  for (const [x, y] of roads) {
    if (cut(x, y)) continue;
    line.moveTo(mid(x), mid(y)); line.lineTo(mid(x) + .01, mid(y));
    for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (has(x + a, y + b) && !cut(x + a, y + b) && !(a && b && (has(x + a, y) || has(x, y + b)))) { line.moveTo(mid(x), mid(y)); line.lineTo(mid(x + a), mid(y + b)); }
  }
  // Four together make a paved square, with no gap in the middle.
  const paved = roads.filter(([x, y]) => has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1) && ![[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => cut(x + a, y + b)));
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [c, w] of [['#8f7447', 15], ['#d3b47c', 11.5]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(line); ctx.fillStyle = c; ctx.fill(round); for (const [x, y] of paved) ctx.fillRect(mid(x), mid(y), P, P); }
  ctx.fillStyle = '#a98a55'; for (const [x, y] of roads) if (!cut(x, y)) for (let i = 0; i < 2; i++) ctx.fillRect(mid(x) - 4 + (x * 7 + y * 3 + i * 5) % 8, mid(y) - 3 + (x * 5 + y * 11 + i * 4) % 6, 2, 1.5);
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}
// Something always in the air: petals in spring, falling leaves in autumn, snow in winter.
const AIR = { Spring: ['#f6bfd0', 26, 26, 2.2], Autumn: ['#d9803a', 26, 34, 2.8], Winter: ['#ffffff', 90, 30, 1.9] }, still = matchMedia('(prefers-reduced-motion: reduce)');
function drift(now, w, h) {
  const a = AIR[S.season]; if (!a || still.matches) return;
  const [colour, many, speed, size] = a, t = now / 1000, dpr = devicePixelRatio || 1;
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = colour; ctx.globalAlpha = .85;
  for (let i = 0; i < many; i++) {
    const f = .6 + hash(i, 1) * .8, x = (hash(i, 2) * w + t * 9 * f + Math.sin(t * f + i) * 16 + w) % w, y = (hash(i, 3) * h + t * speed * f) % h;
    ctx.beginPath(); if (S.season === 'Winter') ctx.arc(x, y, size * f, 0, 7); else ctx.ellipse(x, y, size * f * 1.5, size * f * .8, t * f + i, 0, 7); ctx.fill();
  }
  ctx.restore();
}
// A small tag above a building with how many people are inside. It turns gold when the selected person is one of them.
function headcount(x, y, people, now) {
  const on = people.some(v => v.id === selected), n = String(people.length);
  ctx.font = '700 11px "Avenir Next",system-ui,sans-serif'; const w = Math.max(24, ctx.measureText(n).width + 19);
  ctx.fillStyle = on ? '#ffd36b' : '#fffffff2'; ctx.strokeStyle = '#10302f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 8, w, 16, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#10302f'; ctx.beginPath(); ctx.arc(x - w / 2 + 7.5, y - 2.4, 2.4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x - w / 2 + 7.5, y + 4.6, 4, Math.PI, 0); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(n, x - w / 2 + 13, y + .5);
  if (people.some(v => v.asleep)) moodMark('sleep', x + w / 2 + 6, y - 5, now);
}
// Eyes that blink and look where they're going, closed in sleep, and a mouth that turns down when they're ill.
function features(v, p, x, y, s, now) {
  const look = p.moving ? Math.sign(p.tx - p.x) * .8 : 0, shut = v.asleep || (now + v.id * 977) % 4200 < 130, dark = '#1d1310';
  ctx.save(); ctx.translate(x + look * s, y); ctx.scale(s, s); ctx.lineCap = 'round'; ctx.strokeStyle = ctx.fillStyle = dark;
  for (const e of [-2.1, 2.1]) {
    ctx.beginPath();
    if (shut) { ctx.lineWidth = .7; ctx.arc(e, -8.9, 1, .3, Math.PI - .3); ctx.stroke(); }
    else { ctx.ellipse(e, -8.4, .85, 1.05, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e + .3, -8.8, .3, 0, 7); ctx.fill(); ctx.fillStyle = dark; }
  }
  ctx.lineWidth = .7; ctx.beginPath(); if (v.sick) ctx.arc(0, -4.6, 1.3, Math.PI + .5, -.5); else ctx.arc(0, -6.7, 1.4, .5, Math.PI - .5); ctx.stroke();
  ctx.restore();
}
// Work that shows in the arms, and how far and how fast: chopping and hammering go hard, stirring goes gently.
const TOIL = [[/^(Gathering|Building|Upgrading|Repairing|Mending|Making|Taking down|Laying|Training|Joining)/, .55, 170], [/^(Cooking|Preserving|Experimenting|Tending|Bandaging)/, .22, 260], [/^(Fishing|Hunting)/, .14, 520]];
const LIFT = 4.5;   // how far the body stands off the ground on its legs
// Legs that step while walking. On a horse only the near one shows, hanging down its side.
function legs(g, v, step, astride) {
  const hose = HOSE[v.id % HOSE.length], foot = '#3b2a1e';
  if (astride) return limb(g, 1, 7, [4.5, 8.5, 3.6, 13.5], hose, { foot, toe: 1 });
  for (const e of [-1, 1]) { const k = step ? Math.sin(step.at + (e > 0 ? Math.PI : 0)) : 0, up = step ? Math.max(0, Math.cos(step.at + (e > 0 ? Math.PI : 0))) * 2.2 : 0, x = e * 2.9; limb(g, x, 7.5, [x, 10, x + k * 2.6 * (step?.way || 0), 14 - up], hose, { foot, toe: step ? step.way * .9 : e * .6 }); }
}
const sleeve = v => SLEEVES[v.gear?.armour && worn(v.gear.armour, 'armour')] || SLEEVES[v.gear?.clothing && worn(v.gear.clothing, 'clothing')] || COAT[v.trade] || '#8fb39f';
// Sleepers out in the open lie on their side, some facing each way, breathing slowly. Indoors nobody is drawn at all.
function person(v, p, now) {
  const s = v.age < 14 ? .55 + v.age / 40 : 1, riding = v.ride && p.moving, skin = SKIN[v.look.skin];
  if (riding) { if (v.ride === 'car') art('motor car', p.x, p.y + 6, 32); else beast(ctx, 'horse', p.x, p.y + 3, p.tx < p.x, { id: v.mount ?? v.id, now, ridden: true, gait: now / 75 + v.id }); }
  const bob = riding ? 11 : p.moving ? Math.abs(Math.sin(now / 110 + v.id)) * 2.5 : 0, x = p.x, onLegs = !riding && !v.wading && !v.seated && !(v.asleep && !p.moving), y = p.y - bob - (onLegs ? LIFT * s : 0);
  const lying = v.asleep && !p.moving && !v.wading, side = v.id % 2 ? 1 : -1;
  ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 9 * s, (lying ? 14 : 7) * s, (lying ? 4 : 3) * s, 0, 0, 7); ctx.fill();
  if (v.id === selected) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(p.x, p.y + 9 * s, lying ? 18 * s : 12, lying ? 8 : 6, 0, 0, 7); ctx.stroke(); }
  ctx.save();
  if (lying) { ctx.translate(p.x, p.y + 4 * s); ctx.rotate(side * Math.PI / 2); ctx.scale(1 + Math.sin(now / 900 + v.id) * .03, 1); ctx.translate(-p.x, -p.y + 2.5 * s); }
  const hair = v.age > 55 ? '#c9ccc9' : HAIR[v.look.hair];
  ctx.strokeStyle = '#10302f'; ctx.lineWidth = 1;
  const part = draw => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); draw(ctx); ctx.restore(); }, step = p.moving && !riding ? { at: now / 110 + v.id, way: Math.abs(p.tx - p.x) > .8 ? Math.sign(p.tx - p.x) : 0 } : null;
  if (onLegs || lying) part(g => legs(g, v, step));
  ctx.strokeStyle = '#10302f'; ctx.lineWidth = 1;
  ctx.fillStyle = COAT[v.trade] || '#8fb39f'; ctx.beginPath(); ctx.roundRect(x - 6 * s, y - 4 * s, 12 * s, 14 * s, 5 * s); ctx.fill(); ctx.stroke();
  if (v.ride === 'horse' && riding) part(g => legs(g, v, null, true));
  if (v.sex === 'f') { ctx.fillStyle = hair; ctx.beginPath(); ctx.roundRect(x - 6.5 * s, y - 15 * s, 13 * s, 13 * s, 5 * s); ctx.fill(); }
  for (const l of layers(v, 'body')) wear(ctx, l, 'body', x, y, s);
  // Arms: at their sides, swinging as they walk, or bent towards whatever they hold. The one with the tool is drawn with it, below.
  const tools = !v.asleep && !v.wading ? layers(v, 'tool') : [], shield = tools.find(l => /shield/.test(l)), tool = tools.find(l => l !== shield), held = !v.asleep && Object.keys({ ...v.bag })[0], cloth = sleeve(v), swing = step ? Math.sin(step.at) * 2.4 : 0;
  const near = held ? [-8.6, 2, -5.6, 5] : riding ? [-7.6, 2, -4, 4.4] : [-8.4, 1.6, -7.4 + swing * .5, 5.4 - Math.abs(swing) * .4], far = riding && !tool ? [7.6, 2, 4, 4.4] : [8.4, 1.6, 7.4 + swing * .5, 5.4 - Math.abs(swing) * .4];
  if (!v.wading) part(g => { limb(g, -5, -1, near, cloth, {}); if (!held) hand(g, near[2], near[3], skin); if (!tool) { limb(g, 5, -1, far, cloth, {}); hand(g, far[2], far[3], skin); } });
  ctx.strokeStyle = '#10302f'; ctx.lineWidth = 1;
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, y - 9 * s, 5.8 * s, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(x, y - 10.5 * s, 5.9 * s, Math.PI, 0); ctx.fill();
  features(v, p, x, y, s, now);
  if (!lying) for (const l of layers(v, 'hat')) wear(ctx, l, 'hat', x, y, s);
  ctx.restore();
  // The tool and the hand on it move together, from the shoulder.
  const toil = !p.moving && !still.matches && TOIL.find(([r]) => r.test(v.doing || ''));
  if (tool) part(g => { if (toil) { const k = Math.sin(now / toil[2] + v.id); g.translate(5, -1); g.rotate((k > 0 ? k : k * .35) * toil[1]); g.translate(-5, 1); } else if (step) { g.translate(0, swing * .25); } limb(g, 5, -1, [8.6, .6, 8, 3], cloth, {}); wear(g, tool, 'tool', 0, 0, 1); hand(g, 8, 3, skin); });
  if (shield) wear(ctx, shield, 'tool', x, y, s);
  // Waist deep, with ripples spreading out.
  if (v.wading) {
    ctx.fillStyle = '#4b9fc4'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 8 * s, 11 * s, 7 * s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffffb0'; ctx.lineWidth = 1.2; const w = (now / 900 + v.id * .3) % 1; ctx.globalAlpha = 1 - w; ctx.beginPath(); ctx.ellipse(p.x, p.y + 7 * s, (8 + w * 7) * s, (3 + w * 3) * s, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // Whatever they're carrying goes in front of them.
  if (held) { art(held, x - 6 * s, y + 4 * s, 13 * s); if (!v.wading) part(g => hand(g, -9.4, 6.6, skin)); }
  if (v.origin && v.origin !== S.name && !lying) art(v.origin, x - 11 * s, y - 13 * s, 11);   // settlers and visitors fly their own island's flag
  const mark = /^Going to have it out/.test(v.doing) ? 'strife' : v.asleep ? 'sleep' : v.sick ? 'ill' : v.conditions?.some(c => c.key === 'wet') && !v.wading ? 'wet' : /^Experiment/.test(v.doing) ? 'test' : /^Ponder/.test(v.doing) ? 'think' : v.conditions?.some(c => c.strong) ? 'inspired' : '';
  if (v.fond) moodMark('love', x, y - 22 * s, now);
  if (mark) moodMark(mark, x + (lying ? side * 13 : 11) * s, y - (lying ? 7 : 18) * s, now);
}
let said = [];   // where names and speech were last drawn on the map, and whose they are
function bubble(text, x, y, w, clear, id) {
  ctx.font = '500 12.5px "Avenir Next",system-ui,sans-serif';
  const lines = ['']; for (const t of veil(text).split(' ')) { const n = `${lines.at(-1)} ${t}`.trim(); if (ctx.measureText(n).width > 170 && lines.at(-1)) lines.push(t); else lines[lines.length - 1] = n; }
  const bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 18, bh = lines.length * 16 + 11, bx = Math.max(6, Math.min(w - bw - 6, x - bw / 2)), by = Math.max(6, y - bh - 6);
  if (!clear(bx, by, bw, bh + 4)) return;
  said.push([bx, by, bw, bh, id]);
  ctx.fillStyle = '#fffffff2'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 9); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 5, by + bh - 1); ctx.lineTo(x, by + bh + 6); ctx.lineTo(x + 5, by + bh - 1); ctx.fill();
  ctx.fillStyle = '#15302f'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; lines.forEach((l, i) => ctx.fillText(l, bx + 9, by + 7 + i * 16));
}

// ── input
let wanted = null;   // somebody to open once the other island has loaded
function visit(i, id = null) { if (i === island) return; unpin(); wanted = id; island = i; S = null; world = null; terrain = null; selected = null; beasts.clear(); connect(); }
function choose(id, open = true) { selected = +id; if (open && tab !== 'bonds') tab = 'person'; $('panel').scrollTop = 0; render(true); }
// ── what's under the pointer
const PLACES = { tree: 'Trees', rock: 'Stones', bush: 'Berry bush', palm: 'Coconut palm', reeds: 'Reeds', herb: 'Herbs', grain: 'Wild grain', latex: 'Rubber tree', clay: 'Clay', sand: 'Sand', salt: 'Salt', shoal: 'Fish', limestone: 'Limestone', copper: 'Copper ore', tin: 'Tin ore', sulphur: 'Sulphur', saltpetre: 'Saltpetre', iron: 'Iron ore', coal: 'Coal', lodestone: 'Lodestone', flint: 'Flint', chunk: 'Iron chunks', oil: 'Oil seep', spring: 'Water (unboiled)', dairy: 'Milk', nest: 'Eggs', fleece: 'Wool', gold: 'Gold', jade: 'Jade', bamboo: 'Bamboo', cotton: 'Cotton', hive: 'Wild bees', spice: 'Spice bush', oyster: 'Oysters' };
let pointer = null, pinned = null;   // a clicked building's label stays put, so the names in it can be clicked
function unpin() { pinned = null; $('tip').classList.remove('pinned'); $('tip').hidden = true; }
function useLines(goods) {
  const found = goods.some(g => g.uses.length);
  return `<p class="${found ? 'known' : 'new'}">${found ? 'Discovered' : 'Not discovered: no known use yet'}</p>` + goods.filter(g => found || !g.can).map(g => {
    const shown = g.uses.slice(0, 5), more = g.uses.length - shown.length;
    return `<p>${icon(g.item)}<b>${cap(esc(g.item))}</b>${g.uses.length ? `: ${shown.map(esc).join(', ')}${more > 0 ? ` and ${more} more` : ''}` : found ? ': no known use yet' : ''}${g.can ? '' : `${found ? ';' : ':'} nobody has a tool to collect it yet`}</p>`;
  }).join('');
}
function amountLine(n, max, regrow) {
  if (max >= 999) return '<p>Never runs out</p>';
  if (!max) return `<p>${n} ready to collect</p>`;
  return `<p><b>${n}</b> of ${max} left${!regrow ? ', and it won\'t come back' : n < max ? `, grows back about ${Math.round(regrow)} a day` : ''}</p><div class="left"><i class="${n < max * .25 ? 'low' : ''}" style="width:${Math.min(100, n / max * 100)}%"></i></div>`;
}
// The building the leader lives in, if there is a leader and they have a home.
const leadersHouse = () => S.led ? S.villagers.find(v => v.id === S.led.id)?.house ?? null : null;
// A home lists its places and who has claimed them, family by family.
const boatsKept = () => { const l = S.structures.filter(moored); return `<p><b>Boats kept here:</b> ${l.length ? l.map(b => `${pic(b.type)}${cap(b.type)}${S.villagers.some(v => v.away && v.craft === b.type) ? ' (out at sea)' : ''}`).join(', ') : 'none yet'}</p>`; };
// What the animals in a pen have to eat and drink.
const penKept = s => `<p><b>${s.herd}</b> ${s.herd === 1 ? 'animal lives' : 'animals live'} here</p><p>Food: <b>${s.feed}</b> of ${s.feedMost} portions</p><div class="left"><i class="${s.feed < s.feedMost * .25 ? 'low' : ''}" style="width:${s.feed / s.feedMost * 100}%"></i></div>${s.feed ? '' : '<p class="new">Empty. Somebody has to bring plant fibre, grain or fruit</p>'}<p>Water: the trough is always full</p>`;
// How a building is holding up, and what would put it right.
const upkeep = s => s.type === 'campfire' || s.type === 'garden plot' ? '' : `<p>Condition: <b>${Math.max(0, Math.round(100 - (s.wear || 0)))}%</b>${s.wear >= 70 ? ', <span class="new">falling apart</span>' : ''}</p><div class="left"><i class="${s.wear >= 70 ? 'low' : ''}" style="width:${100 - (s.wear || 0)}%"></i></div>${s.mend ? `<p>Repairs need ${Object.entries(s.mend).map(([i, n]) => `${n}x ${icon(i)}${esc(goodsName(i))}`).join(', ')}</p>` : ''}`;
function aboutPlace(s) {
  const people = S.villagers.filter(v => v.inside === s.id), now = people.length ? `<p><b>Inside now:</b> ${people.map(v => linkTo(v.id, v.name)).join(', ')}</p>` : '';
  const chiefs = s.id === leadersHouse(), title = `<h4>${pic(chiefs ? leaderHome(s.type) : s.type, 'structure')}${s.called ? esc(s.called) : cap(esc(s.type))}</h4>${s.called ? `<p>${cap(esc(s.type))}</p>` : ''}${chiefs ? '<p>The leader\'s home</p>' : ''}`;
  const kept = s.store ? `<p><b>${s.home ? 'Kept at home' : 'Kept here'}</b></p>${items(s.store)}` : s.works ? '<p>Nothing stored here yet</p>' : '';
  const burning = s.lit === undefined || s.home ? '' : s.wood === undefined ? `<p>${s.lit ? 'The fire is lit' : 'The fire is out until somebody needs it'}</p>` : s.lit ? `<p>Burning, with about <b>${s.wood < 1 ? 'less than an hour' : `${s.wood} hour${s.wood === 1 ? '' : 's'}`}</b> of wood left</p>` : '<p class="new">Gone out. It needs wood, and lighting again</p>';
  if (!s.home) { const k = S.known.find(k => k.id === s.type); return `${title}${k?.desc ? `<p>${cap(esc(k.desc))}</p>` : ''}${upkeep(s)}${s.type === 'dock' ? boatsKept() : ''}${s.feedMost ? penKept(s) : ''}${burning}${s.works ? `<p><b>Used by:</b> ${s.works.map(t => world.trades[t].label.toLowerCase()).join(', ')}</p>` : ''}${now}${kept}`; }
  const live = S.villagers.filter(v => v.house === s.id), left = [...live], families = [];
  while (left.length) {
    const g = [left.shift()];
    for (let grew = true; grew;) { grew = false; for (const o of [...left]) if (g.some(v => v.partner === o.id || v.parents.some(p => p.id === o.id || o.parents.some(q => q.id === p.id)) || o.parents.some(p => p.id === v.id))) { g.push(o); left.splice(left.indexOf(o), 1); grew = true; } }
    families.push(g.sort((a, b) => b.age - a.age));
  }
  return `${title}<p><b>${live.length}</b> of ${s.home} places taken</p><div class="left"><i style="width:${Math.min(100, live.length / s.home * 100)}%"></i></div>` +
    (families.length ? families.map(g => `<p>${g[0].surname ? `<b>${esc(g[0].surname)}:</b> ` : ''}${g.map(v => `${linkTo(v.id, v.name)}${v.age < 18 ? ` (${v.age})` : ''}`).join(', ')}</p>`).join('') : '<p>Nobody lives here yet</p>') + upkeep(s) + (s.vent ? `<p>Has a ${esc(s.vent)}, so the family can cook indoors</p>` : '<p>No chimney, so meals are cooked at the fire</p>') +
    (s.bed ? `<p>Fitted with ${esc(s.bed)}s, so everyone here sleeps better</p>` : '<p>No beds yet, so everyone sleeps on the floor</p>') + (s.upgraded ? `<p>Upgraded from a ${esc(s.upgraded.from)} by ${esc(s.upgraded.who)} on day ${s.upgraded.day}</p>` : '') +
    (s.next && live.length ? `<p>${s.next.on ? `<b>${linkTo(s.next.on, S.villagers.find(v => v.id === s.next.on)?.name || 'Somebody')}</b> is upgrading it to a ${esc(s.next.to)}` : `The family could upgrade it to a <b>${esc(s.next.to)}</b>`}, with room for ${s.next.home}: ${s.next.needs.map(([i, n]) => `${n}x ${icon(i)}${esc(goodsName(i))}`).join(', ')}</p>` : '') + now + kept;
}
const waterRisk = () => S.boils ? '<p class="known">Safe: the village boils it before drinking</p>' : '<p class="new">Can give people water fever until they learn to boil it</p>';
// Water says what kind it is. With the movement layer on, bare ground says what it costs to cross.
function onGround(x, y) {
  const a = Math.floor(x / P), b = Math.floor(y / P); if (a < 0 || b < 0 || a >= world.W || b >= world.H) return '';
  const k = effortAt(a, b), t = world.tiles[b * world.W + a], heat = heatHere(x, y), water = k === 'bridge' ? '' : t < 2 ? `<h4>${icon('water')}Water (salt)</h4><p>Sea water, too salty to drink</p>` : t === 7 ? `<h4>${icon('water')}Water (unboiled)</h4>${waterRisk()}` : '';
  return water + (effortOn && k ? `<h4>${k === 'bridge' ? 'Bridge' : EFFORT.find(e => e[0] === k)[1].split(',')[0]}</h4><p>Effort to cross: <b>${+effortOf(k).toFixed(1)}</b></p>` : '') + heat;
}
// Strays belong to nobody yet. A pet says whose it is and what it does for them.
function aboutPet(a) {
  const [, kind, , , , owner, name, bed] = a;
  const v = owner && S.villagers.find(v => v.id === owner);
  return v?.pet ? `<h4>${picture(kind)}${esc(name)} the ${kind}</h4><p>Belongs to ${linkTo(v.id, v.name)} and goes everywhere with them</p>${bed == null ? '' : `<p>Asleep ${bed ? 'outside the door' : 'beside them'}</p>`}${petDoes(v.pet)}${animalNeeds(a)}` : `<h4>${picture(kind)}Stray ${kind}</h4>${bed == null ? '' : '<p>Asleep</p>'}<p>Anybody without a pet can win it over with a little ${kind === 'cat' ? 'meat, fish or milk' : 'meat or fish'}</p>${animalNeeds(a)}`;
}
// How an animal is faring, and what it is doing about it.
const animalNeeds = ([, , , , , , , , doing, needs]) => needs ? `${doing && !/^(With|Asleep)/.test(doing) ? `<p><b>${esc(doing)}</b></p>` : ''}<div class="bars vitals">${['Food', 'Water', 'Sleep', 'Warmth', 'Social'].slice(0, needs.length).map((l, i) => bar(l, needs[i])).join('')}</div>` : '';
const petDoes = p => `<p>${Object.entries(p.effects).map(([k, n]) => `<span class="good">${k} ${signed(n)}</span>`).join(' ')} <span class="soft">an hour for them</span></p><p class="soft">${esc(p.also)}</p>`;
function describe(x, y) {
  const reach = Math.max(15, 13 / view.z); let best = null, bd = reach;
  const near = (px, py, what) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = what; } };
  for (const n of S.nodes) if (n[1] !== 'game') near((n[2] + .5) * P, (n[3] + .5) * P, { node: n });
  for (const a of S.animals) { const p = beasts.get(a[0]); if (p) near(p.x, p.y, { animal: a }); }
  for (const s of S.structures) if (!moored(s)) near((s.x + .5) * P, (s.y + .5) * P, { place: s });
  if (Object.keys(S.pile).length) near((world.home.x + .5) * P, (world.home.y + .5) * P, { pile: true });
  // Someone standing here is what you're pointing at, not the ground under them.
  for (const v of S.villagers) { const p = seen.get(v.id); if (p && !v.away && v.inside == null) near(p.x, p.y - 6, { person: true }); }
  const far = farIsles().find(f => Math.hypot(f.x - x, f.y - y) < 30); if (far) return `<h4>${far.met ? `${pic(far.name)}${esc(far.name)}` : 'Something across the sea'}</h4><p>${far.met ? 'Where our neighbours live' : 'Nobody has been there yet. It would take a boat'}</p>`;
  if (!best) return onGround(x, y);
  if (best.person) return '';
  if (best.pile) return `<h4>${pic('pile')}Village pile</h4><p>Things with no better place to be kept</p>${items(S.pile)}`;
  if (best.place) return aboutPlace(best.place) + heatHere((best.place.x + .5) * P, (best.place.y + .5) * P);
  if (best.node) {
    const same = S.nodes.filter(n => n[1] !== 'game' && n[2] === best.node[2] && n[3] === best.node[3]);
    return same.map(([, type, , , , farm, n, max, regrow]) => `<h4>${farm ? 'Garden plot' : PLACES[type] || cap(type)}</h4>${type === 'spring' ? waterRisk() : ''}${amountLine(n, max, regrow)}${useLines(S.resources[type] || [])}`).join('');
  }
  if (best.animal[1] === 'dog' || best.animal[1] === 'cat') return aboutPet(best.animal);
  if (best.animal[1] === 'mouse') return `<h4>${picture('mouse')}Mouse</h4><p>Nibbles at stored food by night. Hungry cats and dogs hunt them, and a home with a cat is left alone.</p>`;
  const [, kind, , , tame] = best.animal, n = S.animals.filter(a => a[1] === kind && a[4] === tame).length;
  const goods = kind === 'horse' ? '' : useLines([...S.resources.game, ...(S.resources[{ goat: 'dairy', fowl: 'nest', sheep: 'fleece' }[kind]] || []).filter(() => tame)]);
  const ride = S.known.some(k => k.id === 'bridle');
  return `<h4>${picture(kind)}${cap(kind)}, ${tame ? 'tame' : 'wild'}</h4><p><b>${n}</b> ${tame ? 'in the herd' : 'left in the wild'}</p>${best.animal[7] != null ? '<p>Asleep</p>' : ''}${animalNeeds(best.animal)}${goods || `<p class="${ride ? 'known' : 'new'}">${ride ? 'Discovered</p><p>Riding' : 'Not discovered: no known use yet'}</p>`}`;
}
function showTip() {
  const tip = $('tip'), b = canvas.getBoundingClientRect();
  if (pinned != null) { const s = S?.structures.find(s => s.id === pinned); if (!s) return unpin(); if (!downOnPanel) setHTML(tip, aboutPlace(s)); return; }
  const html = pointer && S && world && !drag?.moved ? describe((pointer.x - b.left - view.x) / view.z, (pointer.y - b.top - view.y) / view.z) : '';
  if (tip.hidden !== !html) tip.hidden = !html;
  if (!html) return;
  setHTML(tip, html);
  const x = pointer.x - b.left, y = pointer.y - b.top, w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${Math.max(6, x + 16 + w > b.width ? x - w - 14 : x + 16)}px`; tip.style.top = `${Math.max(6, Math.min(b.height - h - 6, y + 16))}px`;
}
canvas.addEventListener('pointermove', e => { pointer = { x: e.clientX, y: e.clientY }; showTip(); });
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { pointer = null; showTip(); } });
// On a touch screen, tapping a resource shows its label, and tapping elsewhere hides it.
canvas.addEventListener('pointerdown', e => { pointer = { x: e.clientX, y: e.clientY }; showTip(); });
setInterval(showTip, 250);
// ── details of whichever item is pointed at, tapped or reached with the keyboard
let mouse = null;
function aboutItem(id, name = goodsName(id)) {
  const g = S.goods?.[id]; if (!g) return `<h4>${icon(id)}${cap(esc(name))}</h4>`;   // nobody has one yet, so there's only its name
  const some = (l, n = 6) => esc(l.slice(0, n).join(', ')) + (l.length > n ? ` and ${l.length - n} more` : ''), lines = [...g.uses.map(u => esc(cap(u))), ...(g.makes.length ? [`Making ${some(g.makes)}`] : []), ...(g.helps.length ? [`Helps to make ${some(g.helps)}`] : [])];
  const built = S.structures.filter(s => s.type === id).length;
  return `<h4>${icon(id)}${cap(esc(name))}</h4>${g.desc ? `<p>${esc(cap(g.desc))}.</p>` : ''}${does(g.effects, g.as, true)}<h5>Discovered uses</h5>${lines.length ? `<ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul>` : '<p>Nobody has found a use for it yet.</p>'}` +
    `<dl>${built ? `<dt>Built</dt><dd>${built}</dd>` : `<dt>In store</dt><dd>${S.stock[id] || 0} across the village</dd>`}${g.facts.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
}
function showItem() {
  // Lists are redrawn as the island changes, so look afresh at what is under the pointer.
  const under = mouse && document.elementFromPoint(mouse.x, mouse.y)?.closest?.('[data-item],[data-problem],[data-by]'), focused = document.activeElement?.matches?.('[data-item]:focus-visible,[data-problem]:focus-visible,[data-by]:focus-visible') ? document.activeElement : null;
  const el = under || focused, box = $('about'), html = !el || !S || !world ? '' : el.dataset.by ? `<h4>${CHOSE[el.dataset.by][0]}</h4><p>${CHOSE[el.dataset.by][1]}</p>` : el.dataset.problem ? aboutProblem(el.dataset.problem) : aboutItem(el.dataset.item, el.dataset.name);
  box.hidden = !html; if (!html) return;
  setHTML(box, html);
  const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, edge = el.closest('aside')?.getBoundingClientRect().left ?? r.left, beside = edge - w - 10 >= 8;   // over the map, clear of the list
  box.style.left = `${beside ? edge - w - 10 : Math.max(8, Math.min(innerWidth - w - 8, r.left))}px`;
  box.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, beside ? r.top - 12 : r.bottom + 8 + h > innerHeight ? r.top - h - 8 : r.bottom + 8))}px`;
}
for (const kind of ['pointermove', 'pointerdown']) document.addEventListener(kind, e => { mouse = { x: e.clientX, y: e.clientY }; showItem(); });
document.addEventListener('pointerleave', () => { mouse = null; showItem(); });
document.addEventListener('focusin', showItem); document.addEventListener('focusout', () => setTimeout(showItem));
document.addEventListener('keydown', e => { if (e.key === 'Tab') mouse = null; if (e.key === 'Escape') { mouse = null; document.activeElement?.blur?.(); showItem(); } });
document.addEventListener('scroll', showItem, true);
setInterval(showItem, 400);
// Whoever is clicked says something in their own voice, or snores on.
function greet(id) { const v = S?.villagers.find(v => v.id === +id); if (v) Sound.answer(v.asleep ? 'snore' : 'voice', { gain: .6, who: v }); }
$('people').addEventListener('click', e => { const b = e.target.closest('[data-who]'); if (b) greet(b.dataset.who); });
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 4) drag.moved = true; if (drag.moved) { view.x = drag.vx + dx; view.y = drag.vy + dy; } });
// What a click at this spot of the map would land on: words, a person, an animal or a building.
function clickable(cx, cy) {
  if (!S || !world) return null;
  const words = said.find(([l, t, w, h]) => cx >= l && cx <= l + w && cy >= t && cy <= t + h); if (words) return { person: words[4] };
  const x = (cx - view.x) / view.z, y = (cy - view.y) / view.z; let best = null, bd = Math.max(16, 20 / view.z);
  for (const v of S.villagers) { const p = seen.get(v.id); if (p && v.inside == null) { const d = Math.hypot(p.x - x, p.y - 6 - y); if (d < bd) { bd = d; best = { person: v.id }; } } }
  // An animal nearer than any person answers for itself.
  for (const a of S.animals) { const p = beasts.get(a[0]); if (p) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { animal: a }; } } }
  if (best) return best;
  const s = S.structures.filter(s => !moored(s)).map(s => [Math.hypot((s.x + .5) * P - x, (s.y + .5) * P - y), s]).filter(([d]) => d < Math.max(18, 14 / view.z)).sort((a, b) => a[0] - b[0])[0]?.[1];
  return s ? { building: s.id } : null;
}
// A pointing finger over whatever can be clicked. People and animals move, so it is looked at again even while the mouse is still.
function showCursor() { const b = canvas.getBoundingClientRect(); canvas.style.cursor = drag?.moved ? 'grabbing' : pointer && clickable(pointer.x - b.left, pointer.y - b.top) ? 'pointer' : ''; }
canvas.addEventListener('pointermove', showCursor); setInterval(() => { if (pointer) showCursor(); }, 200);
canvas.addEventListener('pointerup', e => {
  if (drag && !drag.moved && S) {
    const b = canvas.getBoundingClientRect(), cx = e.clientX - b.left, cy = e.clientY - b.top, hit = clickable(cx, cy);
    unpin();
    if (hit?.person != null) { greet(hit.person); choose(hit.person); }
    else if (hit?.animal) Sound.answer(hit.animal[7] != null ? 'snore' : hit.animal[1], { gain: .6, who: { id: hit.animal[0], age: 8 }, pan: (cx / canvas.clientWidth - .5) * 1.4 });
    else if (hit) { showTip(); pinned = hit.building; $('tip').hidden = false; $('tip').classList.add('pinned'); showTip(); }
  }
  drag = null; showCursor();
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); const b = canvas.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0015), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
$('zin').onclick = () => zoom(1.35); $('zout').onclick = () => zoom(1 / 1.35); $('zfit').onclick = fit;
$('layer').onclick = () => { if (!world) return; effortOn = !effortOn; heatOn = false; showScale(); };
$('warmth').onclick = () => { if (!world) return; heatOn = !heatOn; effortOn = false; showScale(); };
$('ways').onclick = () => { if (!world) return; waysOn = !waysOn; showScale(); };
$('speeds').onclick = e => { const s = e.target.dataset.speed; if (s !== undefined) control({ speed: +s }); };
// Raising another island in the game that is being played.
function raiseIsland() {
  const l = S.sea.spare;
  dialog(`<h2>Add an island</h2><p>Its people start from nothing, like yours did, and have to be found by boat. Each island has things found nowhere else.</p><div class="choices">${l.map((x, i) => `<label><input type="radio" name="isle" value="${esc(x.name)}"${i ? '' : ' checked'}>${pic(x.name)}<span><b>${esc(x.name)}</b><small>${x.only.map(o => `${icon(o)}${esc(o)}`).join(', ')}</small>${x.about ? `<small>${esc(x.about)}</small>` : ''}</span></label>`).join('')}</div><p class="soft">Islands you are not looking at run in the background. Each one needs an AI call of its own now and then, so days pass a little slower. An island cannot be taken away again.</p><div class="actions"><button type="button" data-close>Cancel</button><button class="go save" value="ok">Add it</button></div>`,
    async () => { const name = $('dlgBody').querySelector('[name=isle]:checked')?.value; try { await ask('/api/control', { addIsland: name }); toast('contact', `${name} rises from the sea`); } catch (e) { toast('fail', e.message); } });
}
$('isles').onclick = e => { if (e.target.closest('[data-raise]')) return raiseIsland(); const b = e.target.closest('[data-isle]'); if (b) visit(+b.dataset.isle); };
$('tabs').onclick = e => { if (e.target.dataset.tab) { tab = e.target.dataset.tab; $('panel').scrollTop = 0; render(true); } };
// The panel redraws as the island changes, so hold still while a click is in progress.
document.addEventListener('pointerdown', e => { downOnPanel = !!e.target.closest('#panel,#people,#tip,#toast,#wait'); });
document.addEventListener('pointercancel', () => { downOnPanel = false; });
document.addEventListener('pointerup', () => setTimeout(() => { downOnPanel = false; }));
document.addEventListener('click', e => {
  const w = e.target.closest('[data-who]'), f = e.target.closest('[data-filter]'), home = e.target.closest('[data-home]');
  downOnPanel = false;
  if (home) goHome(+home.dataset.home);
  if (w) { if (w.dataset.from) visit(+w.dataset.from, +w.dataset.who); else choose(w.dataset.who); if (w.closest('#tip')) unpin(); }
  if (f) { filter = f.dataset.filter; render(true); }
});
function dialog(html, onOk) { $('dlgBody').innerHTML = html; $('dlg').returnValue = ''; $('dlg').onclose = () => { if ($('dlg').returnValue === 'ok') onOk?.(); }; $('dlg').showModal(); }

// ── main menu: carry on, start a new game, save slots, and files to move between computers
const me = Math.random().toString(36).slice(2);   // tells the server which page has the menu open, so time waits for it
const kept = { page: 'home', data: null, note: '', bad: false, busy: false };
const gameLine = i => `Day ${i.day}, ${esc(i.season.toLowerCase())} of year ${i.year}. ${esc(i.era)}. ${i.islands.map(x => `${x.people} people on ${esc(x.name)}`).join(', ')}.`;
const when = t => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const say = (note, bad = false) => { kept.note = note; kept.bad = bad; showMenu(); };
async function openMenu(page = 'home') {
  kept.page = page; kept.note = ''; showMenu();
  if (!$('menu').open) { $('menu').showModal(); window.MenuScene?.play(true); control({ menu: true, me }); }
  try { kept.data = await ask('/api/saves'); showMenu(); } catch (e) { say(`Could not read your saves: ${e.message}`, true); }
}
const closeMenu = () => $('menu').close();
let news = null;   // what changed in each version
const looked = { busy: false, text: '' };   // what came of looking for updates by hand
async function lookForUpdates() {
  if (looked.busy) return; looked.busy = true; looked.text = 'This takes a few seconds'; showMenu();
  try { const r = await ask('/api/update', { check: true }); looked.text = r.off ? 'Looking for updates is turned off on this computer' : r.update ? '' : r.reached ? `Version ${r.version} is the newest` : 'Could not reach GitHub. Try again in a while.'; if (r.update && S) S.update = r.update; }
  catch (e) { looked.text = `Could not look: ${e.message}`; }
  looked.busy = false; showMenu();
}
$('menu').onclose = () => { window.MenuScene?.play(false); control({ menu: false, me }); };
$('menuOpen').onclick = () => openMenu();
function showMenu() {
  if (showMenu.page !== kept.page) { showMenu.page = kept.page; $('menuBody').scrollTop = 0; }
  const d = kept.data, b = (go, text, more = '') => `<button data-go="${go}" ${kept.page === go ? 'aria-current="page"' : ''} ${kept.busy ? 'disabled' : ''}>${text}${more}</button>`;
  setHTML($('menuNav'), `<h1 id="menuTitle">Flint and Thought</h1>${b('play', 'Continue', d ? `<small>${esc(d.now.islands[0].name)}, day ${d.now.day}</small>` : '')}${b('new', 'New game')}${b('save', 'Save game')}${b('load', 'Load game')}${b('files', 'Export and import')}${b('ai', 'AI settings')}${b('news', 'What’s new', news ? `<small>Version ${esc(news.version)}</small>` : '')}${S?.update ? S.update.restart ? b('restart', 'Update now', `<small>Version ${esc(S.update.version)} is ready. The game restarts and keeps your save.</small>`) : b('restart', `Get version ${esc(S.update.version)}`, '<small>Opens its download page</small>') : b('check', looked.busy ? 'Looking for updates' : 'Check for updates', looked.text ? `<small role="status">${esc(looked.text)}</small>` : '')}${S && S.autoUpdate != null ? `<label class="auto"><input type="checkbox" data-auto ${S.autoUpdate ? 'checked' : ''}><span>Update by itself<small>Small updates only. They start when you restart the game.</small></span></label>` : ''}<label class="loud"><span>Sound</span><input type="range" min="0" max="100" step="5" value="${Sound.on ? Sound.volume : 0}" data-loud aria-label="Sound volume"></label>`);
  const note = `<p class="menuNote ${kept.bad ? 'bad' : 'good'}" role="status">${esc(kept.note)}</p>`, dis = kept.busy ? 'disabled' : '';
  const row = ({ slot, save }) => {
    const auto = slot === 'before', saving = kept.page === 'save';
    if (auto && (saving || !save)) return '';
    const label = auto ? 'Before your last switch' : `Slot ${slot}`, act = (name, text, cls = '') => `<button type="button" class="${cls}" data-act="${name}" data-slot="${slot}" aria-label="${esc(`${text}: ${label}`)}" ${dis}>${text}</button>`;
    return `<li><div><small>${label}</small><b>${save ? esc(save.name) : 'Empty'}</b>${save?.info ? `<small>${gameLine(save.info)}</small><small>Saved ${esc(when(save.saved))}</small>` : save ? '<small>This file cannot be read.</small>' : ''}</div><span>${saving ? act('save', save ? 'Replace' : 'Save here', 'main') : save && !save.damaged ? act('load', 'Load', 'main') + act('export', 'Export') : ''}${save && !auto ? act('delete', 'Delete') : ''}</span></li>`;
  };
  const list = () => d ? `<ul class="slots">${[...d.slots.filter(s => s.slot === 'before'), ...d.slots.filter(s => s.slot !== 'before')].map(row).join('')}</ul>` : '<p>Reading your saves.</p>';
  setHTML($('menuBody'), {
    home: () => `${note}<h2>Where things stand</h2><p>${d ? gameLine(d.now) : 'Reading your saves.'}</p><p class="soft">Time waits while this menu is open. The game you are playing saves itself every 30 seconds, so you only need a slot to keep a moment to come back to.</p>`,
    new: () => `${note}<h2>New game</h2><p>Fresh islands with new people. The game you are playing now is kept under Load game, as "Before your last switch", until you switch again.</p><label class="field">Island seed, if you want a particular one<input id="seed" inputmode="numeric" maxlength="9" placeholder="Random" autocomplete="off"></label><label class="field">How many islands<select id="count">${[2, 3, 4, 5, 6].map(n => `<option>${n}</option>`).join('')}</select></label><p class="soft">Each has something found nowhere else. More islands means more trade and slower days. You can add more later.</p><button type="button" class="do" data-act="new" ${dis}>Start a new game</button>`,
    news: () => `${note}<h2>What’s new</h2>${news?.list.length ? news.list.map(n => `<h3>Version ${esc(n.version)}${n.version === news.version ? '<small> the one you are playing</small>' : ''}</h3><ul class="news">${n.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('') : '<p>There are no notes for this version.</p>'}`,
    save: () => `${note}<h2>Save game</h2>${list()}`,
    load: () => `${note}<h2>Load game</h2>${list()}`,
    files: () => `${note}<h2>Export and import</h2><p>An exported save is a single file. Keep it as a backup, or open it on another computer. It never holds your AI keys.</p><button type="button" class="do" data-act="export" ${dis}>Export this game</button><h3>Import a save</h3><p>Choose a file you exported. It starts straight away, and the game you are playing now is kept as "Before your last switch".</p><button type="button" class="do" data-act="import" ${dis}>Choose a file</button>`,
  }[kept.page]());
}
// Runs one change to the saves, with the buttons off until it is done.
async function keep(work, done) {
  if (kept.busy) return; kept.busy = true; showMenu();
  try { kept.data = await work(); kept.busy = false; say(done); return true; } catch (e) { kept.busy = false; say(e.message, true); }
}
// A download, which the desktop app turns into a "save as" window.
function download(slot) { const a = document.createElement('a'); a.href = `/api/export${slot ? `?slot=${slot}` : ''}`; a.download = ''; document.body.append(a); a.click(); a.remove(); }
const slotAsk = (o, extra = {}) => ask('/api/saves', { do: o, ...extra });
const ACTS = {
  new: async () => { const s = $('seed').value.trim(); if (s && !/^\d{1,9}$/.test(s)) return say('A seed is a number of up to 9 digits.', true); if (await keep(async () => { await ask('/api/control', { newIsland: true, islands: +$('count').value, ...(s ? { seed: +s } : {}) }); return ask('/api/saves'); }, '')) closeMenu(); },
  save: (slot, old) => {
    const now = kept.data.now, name = `${now.islands[0].name}, day ${now.day}`;
    dialog(`<h2>${old ? `Replace slot ${slot}?` : `Save to slot ${slot}`}</h2>${old ? `<p>"${esc(old.name)}" will be gone for good.</p>` : ''}<label>Name<input id="slotName" maxlength="40" value="${esc(name)}" autocomplete="off"></label><div class="actions"><button type="button" data-close>Cancel</button><button class="go ${old ? '' : 'save'}" value="ok">${old ? 'Replace' : 'Save'}</button></div>`,
      () => keep(() => slotAsk('save', { slot, name: $('slotName').value }), `Saved to slot ${slot}.`)); $('slotName').select();
  },
  load: async (slot, old) => { if (await keep(() => slotAsk('load', { slot }), '')) { closeMenu(); toast('story', `Loaded ${old.name}`); } },
  delete: (slot, old) => dialog(`<h2>Delete slot ${slot}?</h2><p>"${esc(old.name)}" will be gone for good.</p><div class="actions"><button type="button" data-close>Keep it</button><button class="go" value="ok">Delete</button></div>`, () => keep(() => slotAsk('delete', { slot }), `Slot ${slot} is empty.`)),
  export: slot => { download(slot); say('Your save is on its way to a file.'); },
  import: () => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json';
    f.onchange = async () => { const file = f.files[0]; if (file && await keep(async () => { const r = await fetch('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: file }), out = await r.json(); if (!r.ok) throw new Error(out.error); return out; }, '')) { closeMenu(); toast('story', 'Your save is loaded'); } };
    f.click();
  },
};
$('menu').addEventListener('click', e => {
  const go = e.target.closest('[data-go]')?.dataset.go, act = e.target.closest('[data-act]');
  if (go === 'play') closeMenu(); else if (go === 'restart') $('update').click(); else if (go === 'check') lookForUpdates(); else if (go === 'ai') $('ai').click(); else if (go) { kept.page = go; say(''); }
  if (act) { const slot = act.dataset.slot === 'before' ? 'before' : +act.dataset.slot || undefined; ACTS[act.dataset.act](slot, kept.data?.slots.find(s => s.slot === slot)?.save); }
});
$('menu').addEventListener('change', e => { if (e.target.matches('[data-auto]')) ask('/api/update', { auto: e.target.checked }).catch(() => {}); });
$('menu').addEventListener('input', e => { if (e.target.matches('[data-loud]')) { Sound.set(+e.target.value); soundButton(); } });
$('update').addEventListener('click', e => {
  if (!S?.update?.restart) return;
  e.preventDefault(); if ($('update').dataset.busy) return;
  $('update').dataset.busy = '1'; $('update').textContent = 'Restarting';
  ask('/api/update', { restart: true }).catch(() => { delete $('update').dataset.busy; });
});
$('dlg').addEventListener('click', e => { if (e.target.closest('[data-close]')) $('dlg').close(); });
// ── AI settings: Local and Cloud switches, their models and the key
const OWN = '\u0000own';   // the "type a name" choice in a model list
async function ask(path, body) {
  const r = await fetch(path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), out = await r.json();
  if (!r.ok) throw new Error(out.error);
  return out;
}
const picker = (kind, model) => `<label>Model<select id="${kind}Pick"></select></label><input id="${kind}Own" aria-label="Model name" placeholder="Model name" value="${esc(model)}" autocomplete="off" spellcheck="false" hidden><p class="hint" id="${kind}Hint" role="status"></p>`;
function fillPicker(kind, models) {
  const own = $(`${kind}Own`), now = own.value.trim(), all = now && !models.includes(now) ? [now, ...models] : models, pick = $(`${kind}Pick`);
  pick.innerHTML = `${now ? '' : '<option value="">Choose a model</option>'}${all.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}<option value="own">Type another name…</option>`;
  pick.lastElementChild.value = OWN; pick.value = now; own.hidden = true;
}
const listing = {};
async function listModels(kind, prefer) {
  const mine = listing[kind] = {}, hint = $(`${kind}Hint`), still = () => listing[kind] === mine && hint.isConnected;
  hint.textContent = 'Loading the list of models…';
  try {
    const { models } = await ask('/api/models', { kind, url: $(`${kind}Url`).value, ...(kind === 'cloud' ? { key: $('cloudKey').value } : {}) });
    if (!still()) return;
    // Nothing chosen yet: take the newest of the kind that suits the game.
    if (prefer && !$(`${kind}Own`).value) $(`${kind}Own`).value = models.filter(m => new RegExp(prefer).test(m)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1) || '';
    if ($(`${kind}Own`).hidden) fillPicker(kind, models);
    hint.textContent = models.length ? `${models.length} model${models.length === 1 ? '' : 's'} available` : kind === 'local' ? 'No models installed yet. In a terminal, run: ollama pull qwen3.5:4b' : 'This service lists no models';
  } catch (e) { if (still()) hint.textContent = `No list: ${e.message}. You can still type a name.`; }
}
// Models that suit this computer, and getting Ollama and the chosen one if they're missing.
const size = gb => `${gb < 10 ? gb.toFixed(1) : Math.round(gb)} GB`, owns = (o, id) => o.models.includes(id) || o.models.includes(`${id}:latest`);
let following = 0;
async function followOllama(c) {
  const mine = ++following, box = $('suited'); if (!box) return;
  box._html ?? setHTML(box, '<p class="hint">Looking at this computer…</p>');
  let had = false;
  while (mine === following && box.isConnected) {
    let o; try { o = await ask('/api/ollama'); } catch { return setHTML(box, ''); }
    if (mine !== following || !box.isConnected) return;
    if ($('localUrl').value.trim().replace(/\/+$/, '') !== o.address) return setHTML(box, '');   // some other local service
    const j = o.job;
    if (had && !j?.busy) {
      listModels('local');
      if (j?.ready) {
        // It has been switched on already, so the form should say the same.
        $('aiError').textContent = '';
        $('localOwn').value = j.model; const now = await ask('/api/ai').catch(() => null);
        if (now && !$('cloudKey').value && !now.cloudOn && $('cloudOn').checked) $('cloudOn').click();
      }
    }
    had = !!j?.busy; setHTML(box, suited(o));
    for (const b of box.querySelectorAll('[data-model]')) b.onclick = async () => {
      if (b.dataset.use) { $('localOwn').value = b.dataset.model; listModels('local'); return; }
      b.disabled = true; try { await ask('/api/ollama', { model: b.dataset.model }); } catch (e) { $('aiError').textContent = e.message; }
      followOllama(c);
    };
    const stop = box.querySelector('[data-stop]'); if (stop) stop.onclick = async () => { stop.disabled = true; await ask('/api/ollama', { cancel: true }).catch(() => {}); };
    if (!had) return;
    await new Promise(r => setTimeout(r, 800));
  }
}
function suited(o) {
  const j = o.job;
  if (j?.busy) {
    const part = j.total ? Math.min(100, j.done / j.total * 100) : 0;
    return `<div class="setup" role="status"><b>${esc(j.step)}${/model/.test(j.step) ? ` ${esc(j.model)}` : ''}</b><div class="left"><i style="width:${part.toFixed(1)}%"></i></div><small>${j.total ? `${size(j.done / 1e9)} of ${size(j.total / 1e9)}.` : 'This can take a minute.'} You can close this and keep the game open; it carries on.</small><button type="button" class="small" data-stop data-k="stop">Stop</button></div>`;
  }
  const missing = !o.running && !o.installed, manual = missing && !o.canInstall, extra = missing ? o.installGB : 0;
  const act = m => owns(o, m.id) && o.running ? `<button type="button" class="small" data-use="1" data-model="${m.id}" data-k="m-${m.id}">Use</button>` : manual ? '' : `<button type="button" class="small" data-model="${m.id}" data-k="m-${m.id}">${missing ? 'Set up' : 'Get'}, ${size(m.size + extra)}</button>`;
  return `<div class="setup"><b>Suggested for this computer</b><small>${esc(o.computer)}.</small>
    ${j?.error ? `<p class="bad" role="alert">${esc(j.error)}</p>` : j?.ready ? `<p class="good" role="status">${esc(j.model)} is ready and switched on.</p>` : ''}
    ${o.suited.length ? `<ul class="rows">${o.suited.map(m => `<li><span><b>${m.id}</b>${m.best ? ' <span class="best">Best fit</span>' : ''}<br><small>${esc(m.about)}</small></span>${act(m)}</li>`).join('')}</ul>` : '<p>This computer is probably too small to run a good model. Cloud will work better.</p>'}
    ${o.slow && o.suited.length ? '<small>Without a large graphics card, local days will be slow. Cloud is quicker.</small>' : ''}
    ${manual ? '<p>Models run in Ollama, which isn\u2019t installed. <a href="https://ollama.com/download" target="_blank" rel="noopener">Get it from ollama.com</a>, then open this again.</p>' : missing ? '<small>Models run in Ollama, a free program that isn\u2019t installed yet. Setting up downloads it from ollama.com and installs it, then gets the model and switches Local on.</small>' : !o.running ? '<small>Ollama is installed but not running. The game will start it.</small>' : ''}</div>`;
}
$('ai').onclick = async () => {
  if (!S || $('dlg').open) return;
  let c; try { c = await ask('/api/ai'); } catch { return; }
  if ($('dlg').open) return;
  const a = S.ai, side = (kind, name, about, fields) => `<fieldset><label class="switch"><span><b>${name}</b><small>${about}</small></span><input type="checkbox" role="switch" id="${kind}On" ${c[`${kind}On`] ? 'checked' : ''}></label><div id="${kind}Fields">${fields}</div></fieldset>`;
  dialog(`<h2>AI minds</h2><p class="soft" id="aiMode"></p>
    ${side('local', 'Local', 'A model on this computer. No key, no call limit.', `<div id="suited"></div>${picker('local', c.localModel)}<details><summary>Address</summary><label>Local AI address<input id="localUrl" value="${esc(c.localUrl)}" spellcheck="false"></label></details>`)}
    ${side('cloud', 'Cloud API', 'A model hosted by a company. Needs a key.', `<label>Provider<select id="provider">${c.providers.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}<option value="other">Another service…</option></select></label><label id="ownService">Service address (OpenAI-compatible)<input id="cloudUrl" value="${esc(c.cloudUrl)}" spellcheck="false"></label><label>API key<input id="cloudKey" type="password" autocomplete="new-password" spellcheck="false"></label><p class="hint" id="keyHint"></p>${picker('cloud', c.cloudModel)}<p class="hint">The game makes many calls, so a small, quick model suits it best. Paid services charge for each call.</p><details><summary>Inventing model</summary><label>Model for inventing<input id="inventor" value="${esc(c.inventor)}" placeholder="Same as above" autocomplete="off" spellcheck="false"></label></details>`)}
    <p class="soft">${a.ok} answers, ${a.failed} failures, ${a.tokens.toLocaleString()} tokens so far.${a.ok ? ` Average reply ${(a.avgMs / 1000).toFixed(1)}s.` : ''}${a.share ? ` Local answered ${a.share.local}, Cloud ${a.share.cloud}.` : ''}</p>
    <p class="bad" id="aiError" role="alert">${a.off ? '' : esc(a.error)}</p>
    <div class="actions"><button type="button" id="aiCancel">Cancel</button><button class="go save" id="aiSave" value="saved">Save</button></div>`);
  const on = kind => $(`${kind}On`).checked, url = () => $('cloudUrl').value.trim().replace(/\/+$/, '');
  let other = false; const service = () => other ? null : c.providers.find(p => p.url === url());
  // Each provider has its own key and models. Going back to the one in use brings back what was chosen for it.
  $('provider').onchange = e => {
    const p = c.providers.find(p => p.id === e.target.value), back = p && p.url === c.cloudUrl; other = !p;
    $('cloudUrl').value = p ? p.url : c.providers.some(p => p.url === c.cloudUrl) ? '' : c.cloudUrl; $('cloudKey').value = '';
    $('cloudOwn').value = back ? c.cloudModel : p?.model || ''; $('inventor').value = back ? c.inventor : p?.inventor || '';
    fillPicker('cloud', []); show(); if (p) listModels('cloud', p.prefer); else { listing.cloud = {}; $('cloudHint').textContent = ''; $('cloudUrl').focus(); }
  };
  const show = () => {
    for (const k of ['local', 'cloud']) $(`${k}Fields`).hidden = !on(k);
    $('aiMode').textContent = on('local') && on('cloud') ? 'Both on: Local plans villagers\u2019 days, while the Cloud API invents, voices conversations and helps plan.' : on('local') ? 'Local does all the thinking.' : on('cloud') ? 'The Cloud API does all the thinking.' : 'Both off: the islands stay paused.';
    const has = c.keyed.includes(url());
    $('cloudKey').placeholder = has ? 'Key saved. Paste a new one to replace it' : 'Paste your key';
    const p = service(); $('ownService').hidden = !!p; $('provider').value = p?.id || 'other';
    $('keyHint').innerHTML = has ? '' : p ? `Get a key at <a href="https://${p.keys}" target="_blank" rel="noopener">${p.keys}</a>.` : 'Each service needs its own key.';
  };
  for (const k of ['local', 'cloud']) {
    fillPicker(k, []);
    $(`${k}On`).onchange = () => { show(); if (on(k)) listModels(k); };
    $(`${k}Url`).onchange = () => { show(); listModels(k); };
    $(`${k}Pick`).onchange = e => { const own = e.target.value === OWN; $(`${k}Own`).hidden = !own; $(`${k}Own`).value = own ? '' : e.target.value; if (own) $(`${k}Own`).focus(); };
    if (on(k)) listModels(k);
  }
  $('localOn').addEventListener('change', () => { if (on('local')) followOllama(c); }); $('localUrl').addEventListener('change', () => followOllama(c));
  if (on('local')) followOllama(c);
  $('cloudKey').onchange = () => listModels('cloud', service()?.prefer);
  $('aiCancel').onclick = () => $('dlg').close();
  $('aiSave').onclick = async e => {
    e.preventDefault();
    const button = e.currentTarget; button.disabled = true; $('aiError').textContent = '';
    try {
      await ask('/api/ai', { localOn: on('local'), localUrl: $('localUrl').value, localModel: $('localOwn').value, cloudOn: on('cloud'), cloudUrl: $('cloudUrl').value, cloudModel: $('cloudOwn').value, cloudKey: $('cloudKey').value, inventor: $('inventor').value });
      if (button.isConnected) { $('cloudKey').value = ''; $('dlg').close(); }
    } catch (err) { if (button.isConnected) $('aiError').textContent = err.message; } finally { button.disabled = false; }
  };
  show();
};
// ── anonymous stats: asked once, and changed from the Stats tab
let sharing = null;
async function shareDialog() {
  if ($('dlg').open) return;
  let c; try { c = await ask('/api/heartbeat'); } catch { return; }
  if ($('dlg').open || !c.available) return;
  sharing = c;
  dialog(`<h2>Share anonymous stats?</h2><p>It helps improve the game. While you play, it would report every five minutes: how long the game ran, your computer's hardware, which AI models you use and how well they answer, births, deaths, what was discovered and on which day, which experiments failed and why, how many of each kind of Chronicle entry there were, and any errors: where in the game's code, and what they said.</p>
    <p>It never includes your API keys, service addresses or anything you type. Error text has names, keys, addresses and file paths taken out wherever the game can recognise them. A random number stands for this install.</p>
    <label class="tick"><input type="checkbox" id="shareStories" ${c.stories ? 'checked' : ''}><span><b>Also share my islands\u2019 stories</b><small>The text of new Chronicle entries, and the names and reasons the AI gave for failed experiments. These include villagers\u2019 names and words the AI wrote.</small></span></label>
    <details><summary>See exactly what would be sent</summary><pre class="sent" id="sent"></pre></details>
    <p class="soft">${c.on === null ? 'Nothing is sent unless you say yes.' : `Sharing is ${c.on ? 'on' : 'off'} now.`} You can change this in the Stats tab.</p><p class="bad" id="shareError" role="alert"></p>
    <div class="actions"><button type="button" id="shareNo">${c.on ? 'Stop sharing' : 'No thanks'}</button><button type="button" class="go save" id="shareYes">${c.on ? 'Save' : 'Share'}</button></div>`);
  const show = () => { $('sent').textContent = JSON.stringify({ ...c.example, ...($('shareStories').checked && { stories: c.story }) }, null, 2); };
  $('shareStories').onchange = show; show();
  const choose = on => async () => { try { sharing = await ask('/api/heartbeat', { on, stories: on && $('shareStories').checked }); $('dlg').close(); render(true); } catch (e) { $('shareError').textContent = e.message; } };
  $('shareNo').onclick = choose(false); $('shareYes').onclick = choose(true);
}
document.addEventListener('click', e => { if (e.target.closest('[data-share]')) shareDialog(); });
ask('/api/heartbeat').then(c => { sharing = c; if (c.available && c.on === null) shareDialog(); }).catch(() => {});
// Faults on this page go to the game's own server, which only passes them on if sharing is on.
let faults = 0;
const fault = e => { if (e && faults++ < 20) ask('/api/fault', { name: String(e.name), message: String(e.message).slice(0, 1000), stack: String(e.stack).slice(0, 3000) }).catch(() => {}); };
addEventListener('error', e => fault(e.error)); addEventListener('unhandledrejection', e => fault(e.reason));
// The game opens on its menu, once for each window. Refreshing the page goes straight back to the island.
let greeted = false; try { greeted = !!sessionStorage.greeted; sessionStorage.greeted = '1'; } catch { /* no storage: always greet */ }
if (!greeted) openMenu();
// After an update, the menu opens once on what changed.
ask('/api/news').then(n => { news = n; if (n.fresh) { if ($('menu').open) kept.page = 'news'; else openMenu('news'); ask('/api/news', {}).catch(() => {}); } if ($('menu').open) showMenu(); }).catch(() => {});
// ── sound: a switch on the map, a slider in the menu, and what can be heard from where the map is looking
function soundButton() {
  const on = Sound.on; $('sound').setAttribute('aria-pressed', String(on)); $('sound').setAttribute('aria-label', 'Sound'); $('sound').title = on ? 'Turn sound off' : 'Turn sound on';
  $('sound').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.2H7.6L13 4.6V19.4L7.6 14.8H3.5Z" fill="#f0b63f" stroke="#15302f" stroke-width="1.7" stroke-linejoin="round"/><path d="${on ? 'M16 8.8Q18.4 12 16 15.2M18.6 6.2Q22.6 12 18.6 17.8' : 'M16.4 9.2L21.8 14.8M21.8 9.2L16.4 14.8'}" fill="none" stroke="#15302f" stroke-width="1.9" stroke-linecap="round"/></svg>`;
}
$('sound').onclick = () => { Sound.toggle(); soundButton(); };
for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => { Sound.start(); Sound.wake(); });
document.addEventListener('visibilitychange', () => Sound.wake());
const begged = new Map();
function inEarshot() {
  const w = canvas.clientWidth, h = canvas.clientHeight, zoom = Math.max(0.25, Math.min(1, (view.z - 0.4) / 1.8));
  const at = (px, py) => { const x = view.x + px * view.z, y = view.y + py * view.z; return x < 0 || y < 0 || x > w || y > h ? null : { pan: (x / w - 0.5) * 1.4, near: zoom * (1 - 0.5 * Math.hypot(x / w - 0.5, y / h - 0.5)) }; };
  let sea = 0, river = 0; const across = 12, down = 8;
  for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) { const a = Math.floor(((i + .5) / across * w - view.x) / view.z / P), b = Math.floor(((j + .5) / down * h - view.y) / view.z / P), t = a < 0 || b < 0 || a >= world.W || b >= world.H ? 0 : world.tiles[b * world.W + a]; if (t < 2) sea++; else if (t === 7) river++; }
  const people = [], animals = []; let fire = null;
  for (const v of S.villagers) { const p = seen.get(v.id), e = p && !p.moving && !v.away && !v.asleep && at(p.x, p.y); if (e) people.push({ doing: v.doing, ...e }); }
  for (const a of S.animals) { const p = beasts.get(a[0]), e = p && a[7] == null && at(p.x, p.y); if (e) animals.push({ id: a[0], kind: a[1], ...e }); }
  for (const s of S.structures) if (FLAMES[s.type] && s.lit !== false) { const e = at((s.x + .5) * P, (s.y + .5) * P); if (e && e.near > (fire?.near || 0)) fire = e; }
  for (const a of S.animals) { const was = begged.get(a[0]), now = /^(Asking|Begging)/.test(a[8]); begged.set(a[0], now); if (now && was === false && !$('menu').open) { const p = beasts.get(a[0]) || seen.get(a[5]), e = p && at(p.x, p.y); if (e) Sound.play(a[1], { gain: .5 * e.near, pan: e.pan, who: { id: a[0], age: 8 } }); } }   // a pet asking for attention says so
  return { quiet: $('menu').open, still: S.speed === 0 || !!S.waiting, winter: S.season === 'Winter', night: S.hour > 20 || S.hour < 5, sea: sea / across / down, river: Math.min(1, river / 8), fire, people, animals };
}
setInterval(() => { if (S && world && Sound.running) Sound.hear(inEarshot()); else Sound.wake(); }, 250);
soundButton();
requestAnimationFrame(draw);
connect();
