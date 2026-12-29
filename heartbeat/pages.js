// The stats and stories pages. Everything in a report comes from outside, so every value is escaped on its way in.
import { TECH } from './tech.js';
const ERAS = ['Stone Age', 'Neolithic', 'Bronze Age', 'Iron Age', 'Age of Learning', 'Industrial Age', 'Electrical Age'];
const ISLES = ['Ember Isle', 'Tide Isle'], SYSTEMS = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };
const RANGES = [[1, '24 hours'], [7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'All time']];
// Why an experiment came to nothing. The first few are where a fair try is most likely to have been refused.
const WHY = { judge: 'The AI judge said it wouldn’t work', nothing: 'Matched nothing the game knows', close: 'Close, but not quite', process: 'Right materials, wrong way of working', ingredient: 'Missing an ingredient', fewer: 'Too many ingredients', heat: 'Fire not hot enough', place: 'Needed a building first', tool: 'Needed a tool first', worth: 'Would work, but does nothing new', known: 'Makes something already known', unjudged: 'The AI judge never gave an answer' };
const HOUR = 3600000, DAY = 24 * HOUR;
const ENDS = { finished: ['Closed normally', 'good', '✓'], playing: ['Still running', 'live', '●'], vanished: ['Went silent', 'warn', '?'], crashed: ['Crashed', 'bad', '✕'] };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const big = n => n >= 10000 ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n) : Math.round(n).toLocaleString('en');
const share = (a, b) => !b ? '–' : a && a / b < .01 ? '<1%' : a < b && a / b > .99 ? '>99%' : `${Math.round(a / b * 100)}%`;
const plural = (n, one, many = `${one}s`) => `${big(n)} ${n === 1 ? one : many}`;
const lasted = s => s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.round(s / 60)}m` : s < 360000 ? `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m` : `${big(s / 3600)}h`;
const ago = (t, now) => { const s = Math.max(0, now - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`; };
const exact = t => `${new Date(t).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
const when = (t, now) => `<time title="${exact(t)}">${ago(t, now)}</time>`;
const date = (t, o) => new Date(t).toLocaleString('en-GB', { timeZone: 'UTC', ...o });

const STYLE = `
:root{color-scheme:light;--page:#f9f9f9;--card:#fff;--ink:#191919;--soft:#666;--grid:#e7e7e7;--axis:#c2c2c2;--edge:rgba(11,11,11,.1);--mark:#257de0;--wash:#257de014;--good:#0aac23;--warn:#fbb315;--bad:#dc3c3d}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--page:#0b0b0b;--card:#191919;--ink:#efefef;--soft:#9c9c9c;--grid:#303030;--axis:#474747;--edge:rgba(255,255,255,.1);--mark:#338ced;--wash:#338ced22}}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;font:14px/1.45 "Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif;color:var(--ink);background:var(--page)}
:focus-visible{outline:3px solid #f3b338;outline-offset:2px}a{color:inherit;text-underline-offset:3px}
header{background:#15302f;color:#eaf3ec}header>div{max-width:1240px;margin:auto;padding:14px 20px;display:flex;align-items:center;gap:8px 22px;flex-wrap:wrap}
h1{font:700 20px Superclarendon,Rockwell,"Roboto Slab",Georgia,serif;margin:0}header nav{display:flex;gap:4px;margin-right:auto}header nav a{padding:6px 12px;border-radius:8px;font-weight:600;text-decoration:none}header nav a:hover{background:#24474a}header nav a[aria-current]{background:#f3b338;color:#15302f}
.fresh{color:#b9ccc4;font-size:13px}main{max-width:1240px;margin:auto;padding:18px 20px 60px;transition:opacity .15s}main.busy{opacity:.6}
.filters{display:flex;gap:10px 18px;flex-wrap:wrap;align-items:center;margin-bottom:16px}.seg{display:flex;flex-wrap:wrap;background:var(--card);border:1px solid var(--edge);border-radius:9px;padding:3px}.seg a{padding:5px 11px;border-radius:6px;text-decoration:none;color:var(--soft);font-weight:600}.seg a:hover{color:var(--ink)}.seg a[aria-current]{background:var(--wash);color:var(--ink)}
select{font:inherit;color:inherit;background:var(--card);border:1px solid var(--edge);border-radius:8px;padding:6px 9px}label{color:var(--soft)}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:12px}@media(max-width:700px){.tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.tile.hero{grid-column:1/-1;grid-row:auto!important}}.card,.tile{background:var(--card);border:1px solid var(--edge);border-radius:12px;padding:16px 18px;min-width:0}
.tile span,.tile small{display:block;color:var(--soft);font-size:13px}.tile b{display:block;font-size:28px;font-weight:600;line-height:1.25}.tile.hero b{font-size:48px;line-height:1.05}.tile.hero{grid-row:span 2;display:flex;flex-direction:column;justify-content:center}
.grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}.w4{grid-column:span 4}.w6{grid-column:span 6}.w12{grid-column:span 12}@media(max-width:900px){.w4,.w6{grid-column:span 12}}
h2{font-size:15px;margin:0}h2+p{margin:1px 0 12px;color:var(--soft);font-size:13px}.group{grid-column:1/-1;font-size:18px;margin:18px 0 0}.none{color:var(--soft);margin:12px 0 2px}
.plot{display:grid;grid-template-columns:auto 1fr;gap:0 8px;margin-top:4px}.ticks{display:flex;flex-direction:column;justify-content:space-between;text-align:right;color:var(--soft);font-size:12px;height:150px;margin:-8px 0;padding:0;font-variant-numeric:tabular-nums;height:166px}
.cols{height:150px;display:flex;border-bottom:1px solid var(--axis);background:linear-gradient(var(--grid) 1px,transparent 1px) 0 0/100% 50%}.cols i{flex:1;min-width:0;display:flex;align-items:flex-end;justify-content:center;padding:0 1px}.cols i::before{content:"";width:100%;max-width:24px;height:var(--h);background:var(--mark);border-radius:4px 4px 0 0}.cols i.on{background:var(--wash)}
.dates{grid-column:2;display:flex;justify-content:space-between;color:var(--soft);font-size:12px;margin-top:5px}details{margin-top:10px}summary{cursor:pointer;color:var(--soft);font-size:13px}details .scroll{max-height:240px;overflow:auto}
.whole{display:flex;gap:2px;height:28px;margin:4px 0 12px}.whole i{border-radius:4px;min-width:4px;font-style:normal;font-weight:600;font-size:12px;line-height:28px;padding-left:8px;color:#fff;white-space:nowrap}.whole i.slim{padding:0}.good{background:var(--good)}.live{background:var(--mark)}.warn{background:var(--warn)}.bad{background:var(--bad)}.whole .warn{color:#0b0b0b}
.key{display:flex;flex-wrap:wrap;gap:6px 18px;list-style:none;margin:0;padding:0}.key li{display:flex;align-items:center;gap:7px}.key i,.state i{display:inline-grid;place-items:center;width:16px;height:16px;border-radius:4px;color:#fff;font:700 10px/1 system-ui;flex:none}.key .warn,.state .warn{color:#0b0b0b}.key span{color:var(--soft)}
.bars{display:grid;gap:9px;margin:0;padding:0;list-style:none}.bars li{display:grid;grid-template-columns:1fr auto;gap:2px 10px}.bars span{overflow-wrap:anywhere}.bars b{font-weight:600;font-variant-numeric:tabular-nums}.bars i{grid-column:1/-1;height:8px;width:var(--w);min-width:2px;background:var(--mark);border-radius:0 4px 4px 0}.bars li:hover i,.bars li:focus-visible i{filter:brightness(1.15)}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th{color:var(--soft);font-weight:600;font-size:12.5px;white-space:nowrap}th,td{padding:7px 10px;text-align:right;border-bottom:1px solid var(--grid);vertical-align:top}tr:last-child td{border-bottom:0}th.l,td.l{text-align:left}td{white-space:nowrap}td .track{display:block;height:8px;width:var(--w);min-width:2px;background:var(--mark);border-radius:0 4px 4px 0;margin-top:6px}td.b{width:32%;min-width:110px}details.era .scroll{max-height:none}.era{border-top:1px solid var(--grid);margin:0;padding:9px 0}.era>summary{color:var(--ink);font-size:14px;font-weight:600}.era>summary span{color:var(--soft);font-weight:400}.aka{display:block;color:var(--soft)}.steps{list-style:none;margin:10px 0 0;padding:0}.steps li{display:grid;grid-template-columns:64px 1fr;gap:10px;padding:5px 0;border-bottom:1px solid var(--grid)}.steps b{font-weight:600;color:var(--soft);font-variant-numeric:tabular-nums}.steps small{color:var(--soft);margin-left:6px}td.n{white-space:normal;overflow-wrap:anywhere}td:first-child,th:first-child{padding-left:0}td:last-child,th:last-child{padding-right:0}td.n{min-width:200px}code{font:12.5px ui-monospace,Menlo,Consolas,monospace}.state{display:flex;gap:7px;align-items:center;white-space:nowrap}time{white-space:nowrap}
#tip{position:fixed;z-index:9;pointer-events:none;background:var(--ink);color:var(--card);border-radius:8px;padding:6px 10px;font-size:13px;max-width:280px}#tip b{display:block;font-size:15px}
.reader{display:grid;grid-template-columns:300px minmax(0,1fr);gap:14px;align-items:start}@media(max-width:800px){.reader{grid-template-columns:1fr}.shelf{max-height:260px}}
.shelf{display:grid;gap:8px;max-height:calc(100vh - 110px);overflow-y:auto;align-content:start;padding:3px}@media(min-width:801px){.shelf{position:sticky;top:12px}}.shelf a{display:block;background:var(--card);border:1px solid var(--edge);border-radius:10px;padding:10px 13px;text-decoration:none}.shelf a:hover{border-color:var(--axis)}.shelf a[aria-current]{border-color:var(--mark);background:var(--wash)}.shelf small{display:block;color:var(--soft)}
.tale{font-size:16px;line-height:1.6}.top{display:flex;gap:10px;justify-content:space-between;align-items:start;flex-wrap:wrap}.tale h3{font-size:14px;margin:20px 0 4px;color:var(--soft);border-bottom:1px solid var(--grid)}.tale p{margin:5px 0;overflow-wrap:anywhere}.tale small{color:var(--soft);font-size:12px;margin-left:6px}.tale h2+p{font-size:13px;margin:0}`;

const SCRIPT = `
const tip=document.getElementById('tip');let on;
function show(el,x,y){if(on!==el){on?.classList.remove('on');on=el;el?.classList.add('on')}tip.hidden=!el;if(!el)return;const [v,l]=el.dataset.tip.split('|');tip.replaceChildren(Object.assign(document.createElement('b'),{textContent:v}),l||'');const r=el.getBoundingClientRect();x??=r.left+r.width/2;y??=r.top;tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-6,x+12))+'px';tip.style.top=Math.max(6,y-tip.offsetHeight-10)+'px'}
addEventListener('pointermove',e=>show(e.target.closest?.('[data-tip]'),e.clientX,e.clientY));addEventListener('scroll',()=>show(),true);
addEventListener('focusin',e=>{if(!e.target.matches(':focus-visible'))return;show(e.target.closest('.cols')?.lastElementChild||e.target.closest('[data-tip]'))});addEventListener('focusout',()=>show());
addEventListener('keydown',e=>{const c=e.target.closest?.('.cols'),d={ArrowLeft:'previousElementSibling',ArrowRight:'nextElementSibling'}[e.key];if(c&&d){e.preventDefault();show((c.contains(on)?on[d]:null)||(c.contains(on)?on:c.lastElementChild))}if(e.key==='Escape')show()});
addEventListener('change',e=>{if(['version','why'].includes(e.target.name))e.target.form.requestSubmit();if(e.target.id==='kind'){for(const p of document.querySelectorAll('[data-kind]'))p.hidden=!!e.target.value&&p.dataset.kind!==e.target.value;for(const s of document.querySelectorAll('.day'))s.hidden=!s.querySelector('p:not([hidden])')}});
const main=document.querySelector('main');
if(main.dataset.live)setInterval(async()=>{if(document.hidden||main.contains(document.activeElement))return;main.classList.add('busy');try{const r=await fetch(location.href);if(r.ok){const next=new DOMParser().parseFromString(await r.text(),'text/html'),folds=[...main.querySelectorAll('details')].map(d=>[d.id,d.open]);show();main.replaceChildren(...next.querySelector('main').childNodes);for(const [id,o] of folds)document.getElementById(id)?.toggleAttribute('open',o);document.querySelector('.fresh').textContent=next.querySelector('.fresh').textContent}}catch{}main.classList.remove('busy')},60000);`;

const shell = ({ title, here, nonce, live, body, note }) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>${STYLE}</style></head><body>
<header><div><h1>Flint and Thought</h1><nav aria-label="Pages">${[['/', 'Stats'], ['/tries', 'Failed tries'], ['/stories', 'Stories']].map(([to, l]) => `<a href="${to}"${to === here ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav><span class="fresh">${note}</span></div></header>
<main${live ? ' data-live="1"' : ''}>${body}</main><div id="tip" role="status" hidden></div><script nonce="${nonce}">${SCRIPT}</script></body></html>`;

const card = (size, title, about, body) => `<section class="card w${size}"><h2>${title}</h2><p>${about}</p>${body}</section>`;
const none = text => `<p class="none">${text}</p>`;
// Columns are [heading, cell, kind], where kind is l for words and n for a wide name.
const table = (cols, rows) => `<div class="scroll"><table><thead><tr>${cols.map(([h, , k]) => `<th${k ? ' class="l"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(([, f, k]) => `<td${k ? ` class="l ${k}"` : ''}>${f(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function bars(list, unit, most = 8) {
  if (!list.length) return none('Nothing yet.');
  const top = Math.max(...list.map(([, n]) => n)), all = list.reduce((a, [, n]) => a + n, 0), rest = list.slice(most);
  const shown = rest.length > 1 ? [...list.slice(0, most), [`${rest.length} others`, rest.reduce((a, [, n]) => a + n, 0)]] : list, max = Math.max(top, shown.at(-1)[1], 1);
  return `<ul class="bars">${shown.map(([name, n]) => `<li tabindex="0" data-tip="${esc(`${share(n, all)} of ${unit}|${String(name).replaceAll('|', ' ')}`)}"><span>${esc(name)}</span><b>${big(n)}</b><i style="--w:${n / max * 100}%"></i></li>`).join('')}</ul>`;
}
const ranked = o => Object.entries(o).sort((a, b) => b[1] - a[1]), words = s => { const t = String(s).replace(/^an? /, '').replace(/^http /, 'HTTP '); return t[0].toUpperCase() + t.slice(1); };

// Runs and players over time, with empty hours, days or weeks filled in.
export function buckets(starts, days, now) {
  const first = starts.length ? Math.min(...starts.map(s => s[0])) : now, step = days === 1 ? HOUR : days || now - first < 120 * DAY ? DAY : 7 * DAY;
  const last = Math.floor(now / step), from = days ? last - (days === 1 ? 24 : days) + 1 : Math.min(last - 6, Math.floor(first / step));
  const out = Array.from({ length: last - from + 1 }, (_, i) => ({ at: (from + i) * step, runs: 0, who: new Set() }));
  for (const [t, install] of starts) { const b = out[Math.max(0, Math.floor(t / step) - from)]; if (b) { b.runs++; b.who.add(install); } }
  return { step, list: out.map(({ who, ...b }) => ({ ...b, players: who.size })) };
}
function columns(id, title, about, { step, list }, key, unit) {
  const top = Math.max(...list.map(b => b[key])), ten = 10 ** Math.floor(Math.log10(Math.max(top, 1))), max = Math.max(2, (ten === 1 ? [2, 4, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10]).map(m => m * ten).find(m => m >= top));
  const name = t => step === HOUR ? date(t, { hour: '2-digit', minute: '2-digit', weekday: 'short' }) : `${step === DAY ? '' : 'Week from '}${date(t, { day: 'numeric', month: 'short' })}`;
  const peak = list.reduce((a, b) => b[key] > a[key] ? b : a);
  return card(6, title, about, `<div class="plot"><div class="ticks" aria-hidden="true"><span>${big(max)}</span><span>${big(max / 2)}</span><span>0</span></div>
    <div class="cols" tabindex="0" role="img" aria-label="${title}. Highest: ${plural(peak[key], unit)}, ${name(peak.at)}. The table below has every value.">${list.map(b => `<i style="--h:${b[key] / max * 100}%" data-tip="${plural(b[key], unit)}|${name(b.at)}"></i>`).join('')}</div>
    <div class="dates" aria-hidden="true"><span>${name(list[0].at)}</span><span>${name(list[Math.floor(list.length / 2)].at)}</span><span>${name(list.at(-1).at)}</span></div></div>
    <details id="${id}"><summary>Show as a table</summary>${table([['When (UTC)', b => name(b.at), 'l'], [title, b => big(b[key])]], list.slice().reverse())}</details>`);
}

const system = h => `${SYSTEMS[h.os] || h.os || 'Unknown'} ${h.arch || ''}`.trim();
const state = s => { const [name, tone, icon] = ENDS[s]; return `<span class="state"><i class="${tone}" aria-hidden="true">${icon}</i>${name}</span>`; };
const runLink = id => `/run?${new URLSearchParams({ id })}`;
const taleLink = s => `/stories?${new URLSearchParams({ run: s.run, world: s.world, island: s.island })}`;

// Every tech by era, in the order islands usually reach it.
function unlocked(tech) {
  if (!tech.length) return none('Nothing yet. Runs of older versions of the game don’t report this.');
  const longest = Math.max(1, ...tech.map(u => u.typical)), eras = Map.groupBy(tech, u => u.era);
  return [...eras].map(([era, l], i) => `<details class="era" id="t-era${era}"${i < 2 ? ' open' : ''}><summary>${esc(ERAS[era] || 'Later')} <span>${l.length} unlocked so far</span></summary>${table([['Tech', u => esc(words(u.name)), 'l n'], ['Typical day', u => `${big(u.typical)}<span class="track" style="--w:${u.typical / longest * 100}%"></span>`, 'l b'], ['Earliest', u => `Day ${big(u.first)}`], ['Latest', u => `Day ${big(u.last)}`], ['Islands', u => big(u.times)], ['Learned from the other island', u => share(u.learned, u.times)]], l)}</details>`).join('');
}

// What no island has unlocked, era by era, with the failed tries that were after it.
function missing(tech, tries) {
  const got = new Set(tech.map(u => u.name)), after = {};
  for (const g of tries) if (g.for) { const a = after[g.for] ||= { times: 0, why: {} }; a.times += g.times; a.why[g.why] = (a.why[g.why] || 0) + g.times; }
  const left = TECH.map(l => l.filter(i => !got.has(i)));
  if (!left.some(l => l.length)) return none('Everything has been unlocked by somebody.');
  return left.map((l, era) => l.length ? `<details class="era" id="t-missing${era}"${era < 2 ? ' open' : ''}><summary>${esc(ERAS[era])} <span>${l.length} of ${TECH[era].length} never unlocked</span></summary>${table([['Tech', i => esc(words(i)), 'l n'], ['Failed tries for it', i => big(after[i]?.times || 0)], ['Mostly failed because', i => after[i] ? esc(WHY[ranked(after[i].why)[0][0]]) : 'No tries aimed at it', 'l']], l.slice().sort((a, b) => (after[b]?.times || 0) - (after[a]?.times || 0)))}</details>` : '').join('');
}

// The one row of filters. `extra` is what else a page can be narrowed by.
const filterRow = (path, { days, version, allVersions }, more = {}, extra = '') => `<form class="filters" action="${path}"><div class="seg" role="group" aria-label="Runs started in the last">${RANGES.map(([d, l]) => `<a href="${esc(`${path}?${new URLSearchParams({ days: d, ...(version && { version }), ...more })}`)}"${d === days ? ' aria-current="true"' : ''}>${l}</a>`).join('')}</div>
    <input type="hidden" name="days" value="${days}"><label>Version <select name="version"><option value="">All</option>${allVersions.map(v => `<option${v === version ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>${extra}<noscript><button>Show</button></noscript></form>`;

const attempts = l => table([['Tried', t => `${esc(words(t.process))} ${t.parts.map(esc).join(' + ')}${t.names.length ? `<small class="aka">“${t.names.map(esc).join('”, “')}”</small>` : ''}`, 'l n'], ['To make', t => esc(t.for || 'something else'), 'l'], ['Closest real recipe', t => esc(t.like || '–'), 'l'], ['Why it failed', t => `${esc(WHY[t.why])}${t.said ? `<small class="aka">${esc(t.said)}</small>` : ''}`, 'l n'], ['First day', t => big(t.first)], ['Installs', t => big(t.installs)], ['Times', t => big(t.times)]], l);

export function triesPage(t, { days, version, why, allVersions, now, nonce }) {
  const pick = `<label>Why <select name="why"><option value="">Any reason</option>${Object.entries(WHY).map(([k, l]) => `<option value="${k}"${k === why ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const body = `${filterRow('/tries', { days, version, allVersions }, why ? { why } : {}, pick)}<div class="grid">
  ${card(12, 'Why experiments failed', `${plural(t.total, 'failed try', 'failed tries')} in this period, including ideas dropped before anything was gathered`, bars(ranked(t.reasons).map(([k, n]) => [WHY[k], n]), 'failed tries', 12))}
  ${card(12, 'What they tried', 'The same ingredients, worked the same way for the same thing, are counted together. Tried by the most installs first. Names and the AI’s own reasons only show where players share stories', t.list.length ? attempts(t.list.slice(0, 300)) + (t.list.length > 300 ? none(`And ${big(t.list.length - 300)} rarer ones.`) : '') : none('No failed tries here. Older versions of the game don’t report them.'))}</div>`;
  return shell({ title: 'Failed tries', here: '/tries', nonce, live: true, body, note: `Only players who agreed to share. Updated ${date(now, { hour: '2-digit', minute: '2-digit' })} UTC` });
}

export function statsPage(s, { days, version, now, nonce }) {
  const t = s.totals, mean = t.runs ? t.seconds / t.runs : 0;
  const tile = (label, value, more = '', hero = '') => `<div class="tile ${hero}"><span>${label}</span><b>${value}</b><small>${more}</small></div>`;
  const ends = Object.keys(ENDS).filter(k => t[k]), over = buckets(s.starts, days, now), by = l => l.map(g => [g.name, g.installs]).sort((a, b) => b[1] - a[1]);
  const faults = [['Where', e => `<code>${esc(e.at)}</code>`, 'l'], ['Error', e => `<b>${esc(e.type)}</b>${e.text ? `<br>${esc(e.text)}` : ''}`, 'l n'], ['While', e => esc(e.during), 'l'], ['Version', e => esc(e.version), 'l'], ['Runs', e => big(e.runs)], ['Times', e => big(e.count)], ['Last seen', e => when(e.last, now)]];
  const filters = filterRow('/', { days, version, allVersions: s.allVersions });
  const body = `${filters}
  <div class="tiles">${tile('Installs', big(t.installs), `${big(t.fresh)} new in this period`, 'hero')}${tile('Playing now', big(t.live), 'at any start date')}${tile('Runs', big(t.runs), t.installs ? `${(t.runs / t.installs).toFixed(1)} per install` : '')}${tile('Time played', lasted(t.seconds), `${lasted(mean)} average run`)}
    ${tile('AI calls answered', share(t.answered, t.calls), `${big(t.answered)} of ${big(t.calls)}`)}${tile('Runs that crashed', share(t.crashed, t.runs), plural(t.crashed, 'crash', 'crashes'))}${tile('Callbacks', big(t.callbacks), 'reports received')}</div>
  <div class="grid">
  ${columns('t-runs', 'Runs started', 'Each time the game was opened', over, 'runs', 'run')}${columns('t-players', 'Installs playing', 'Different installs that started a run', over, 'players', 'install')}
  ${card(12, 'How runs ended', 'Silent runs stopped reporting without closing: a forced quit, lost power or lost connection', t.runs ? `<div class="whole" role="img" aria-label="${ends.map(k => `${ENDS[k][0]}: ${plural(t[k], 'run')}, ${share(t[k], t.runs)}`).join('. ')}">${ends.map(k => `<i class="${ENDS[k][1]}${t[k] / t.runs < .07 ? ' slim' : ''}" style="flex:${t[k]}" data-tip="${plural(t[k], 'run')}, ${share(t[k], t.runs)}|${ENDS[k][0]}">${t[k] / t.runs < .07 ? '' : share(t[k], t.runs)}</i>`).join('')}</div>
    <ul class="key">${ends.map(k => `<li><i class="${ENDS[k][1]}" aria-hidden="true">${ENDS[k][2]}</i>${ENDS[k][0]} <span>${big(t[k])}</span></li>`).join('')}</ul>` : none('No runs in this period.'))}

  <h2 class="group">Problems</h2>
  ${card(12, 'Errors', 'Most frequent first, with the newest wording. Names, keys, addresses and paths are taken out before it is sent', s.errors.length ? table(faults, s.errors.slice(0, 10)) + (s.errors.length > 10 ? `<details id="t-errors"><summary>${s.errors.length - 10} more</summary>${table(faults, s.errors.slice(10, 200))}</details>` : '') : none('No errors in this period.'))}

  <h2 class="group">AI</h2>
  ${card(12, 'Models', 'The setup each run was using when it last reported', s.models.length ? table([['Model', g => esc(g.name), 'l n'], ['Installs', g => big(g.installs)], ['Runs', g => big(g.runs)], ['Time played', g => lasted(g.seconds)], ['AI calls', g => big(g.calls)], ['Answered', g => share(g.answered, g.calls)], ['Average reply', g => g.answered ? `${(g.avgMs / 1000).toFixed(1)}s` : '–']], s.models.slice(0, 30)) : none('Nothing yet.'))}
  ${card(6, 'Services', 'Installs using each', bars(by(s.services), 'installs'))}${card(6, 'Failed calls', 'Why the AI gave no usable answer', bars(ranked(s.failures).map(([k, n]) => [words(k), n]), 'failures'))}

  <h2 class="group">On the islands</h2>
  <div class="tiles w12" style="margin:0">${tile('Born', big(t.births))}${tile('Died', big(t.deaths))}${tile('Discoveries', big(t.discoveries))}${tile('Experiments', big(t.experiments), `${share(t.discoveries, t.experiments)} led to a discovery`)}</div>
  ${card(4, 'Causes of death', 'Villagers', bars(ranked(s.causes).map(([k, n]) => [words(k), n]), 'deaths'))}${card(4, 'Furthest era', 'Runs, by the more advanced island', bars(ERAS.map((e, i) => [e, s.eras[i] || 0]).filter(([, n]) => n), 'runs'))}${card(4, 'Chronicle entries', 'By kind', bars(ranked(s.chronicle).map(([k, n]) => [words(k), n]), 'entries'))}

  ${card(12, 'Unlocked tech', `The island day each was unlocked. Typical means half the islands that got there had it by then${t.originals ? `. Villagers also made up ${plural(t.originals, 'thing')} of their own` : ''}`, unlocked(s.tech))}

  ${card(12, 'Never unlocked', 'Built-in discoveries no island made in this period. Runs of older versions don’t say what they unlocked', s.tech.length ? missing(s.tech, s.tries.list) : none('Nothing to go on yet. This fills in once a run reports what it unlocked.'))}

  ${card(12, 'Failed tries', `${plural(s.tries.total, 'experiment')} came to nothing. These were tried by the most installs`, s.tries.list.length ? `${attempts(s.tries.list.slice(0, 8))}<p class="none"><a href="${esc(`/tries?${new URLSearchParams({ days, ...(version && { version }) })}`)}">See them all, and why they failed</a></p>` : none('Nothing yet. Older versions of the game don’t report them.'))}

  <h2 class="group">Computers</h2>
  ${card(4, 'Systems', 'Installs', bars(by(s.systems).map(([k, n]) => [k.replace(/^darwin (\S+)/, 'macOS (Darwin $1)').replace(/^win32/, 'Windows').replace(/^linux/, 'Linux'), n]), 'installs'))}${card(4, 'Memory', 'Installs', bars(s.memory.map(g => [g.name, g.installs]).sort((a, b) => parseInt(a[0]) - parseInt(b[0])), 'installs', 12))}${card(4, 'Versions', 'Installs', bars(by(s.versions), 'installs'))}
  ${card(6, 'Processors', 'Installs', bars(by(s.processors), 'installs'))}${card(6, 'Graphics cards', 'Installs. NVIDIA cards only', bars(by(s.graphics), 'installs'))}

  <h2 class="group">Latest runs</h2>
  ${card(12, 'Last 25', 'Each install is a random number, shortened here', s.recent.length ? table([['Started', r => when(r.first, now), 'l'], ['Install', r => `<code>${esc(r.install.slice(0, 6))}</code>`, 'l'], ['Ended', r => state(r.state), 'l'], ['Version', r => esc(r.version), 'l'], ['System', r => esc(system(r.hardware)), 'l'], ['Model', r => esc(r.model), 'l n'], ['Played', r => lasted(r.seconds)], ['Island day', r => big(r.day)], ['Deaths', r => big(r.deaths)], ['Tech', r => r.tech ? `<a href="${esc(runLink(r.run))}" aria-label="${plural(r.tech, 'unlock')} in this run">${big(r.tech)}</a>` : '0'], ['Errors', r => big(r.errors)], ['Stories', r => r.story ? `<a href="${esc(taleLink(r.story))}">Read</a>` : '–']], s.recent) : none('No runs in this period.'))}
  </div>`;
  return shell({ title: 'Flint and Thought stats', here: '/', nonce, live: true, body, note: `Only players who agreed to share. Updated ${date(now, { hour: '2-digit', minute: '2-digit' })} UTC` });
}

// One run: what it was, and what each of its islands unlocked, day by day.
export function runPage(r, { now, nonce }) {
  const note = 'Only players who agreed to share';
  if (!r) return shell({ title: 'Run not found', here: '', nonce, note, body: `<section class="card">${none('That run isn’t here. <a href="/">Back to stats</a>')}</section>` });
  const worlds = [...Map.groupBy(r.island.tech || [], u => `${u.world}|${u.island}`)].map(([, l]) => l.sort((a, b) => a.day - b.day)).sort((a, b) => b[0].world - a[0].world || a[0].island - b[0].island), several = new Set(worlds.map(l => l[0].world)).size > 1;
  const tile = (label, value, more = '') => `<div class="tile"><span>${label}</span><b>${value}</b><small>${more}</small></div>`;
  const body = `<p style="margin:0 0 14px"><a href="/">Back to stats</a></p>
  <section class="card" style="margin-bottom:12px"><h2>Run ${esc(r.run.slice(0, 6))}</h2><p>Started ${exact(r.first)}, install <code>${esc(r.install.slice(0, 6))}</code></p>${state(r.state)}<p class="none">Version ${esc(r.version)} on ${esc(system(r.hardware))}, thinking with ${esc(r.model)}.${r.story ? ` <a href="${esc(taleLink(r.story))}">Read its story</a>` : ''}</p></section>
  <div class="tiles">${tile('Played', lasted(r.seconds), `up to day ${big(r.island.day)}`)}${tile('Tech unlocked', big((r.island.tech || []).length), 'in this run')}${tile('Island originals', big(r.island.originals || 0), 'made up by villagers')}${tile('Died', big(r.island.deaths), `${big(r.island.births)} born`)}</div>
  ${r.errors.length ? `<section class="card" style="margin-bottom:12px"><h2>Errors</h2><p>In this run</p>${table([['Where', e => `<code>${esc(e.at)}</code>`, 'l'], ['Error', e => `<b>${esc(e.type)}</b>${e.text ? `<br>${esc(e.text)}` : ''}`, 'l n'], ['While', e => esc(e.during), 'l'], ['Times', e => big(e.count)]], r.errors)}</section>` : ''}
  <div class="grid">${worlds.map(l => card(6, ISLES[l[0].island], `${plural(l.length, 'unlock')}${several ? `, islands no. ${l[0].world} of this run` : ''}`, `<ol class="steps">${l.map(u => `<li><b>Day ${big(u.day)}</b><span>${esc(words(u.tech))}<small>${esc(ERAS[u.era] || '')}${u.learned ? ', learned from the other island' : ''}</small></span></li>`).join('')}</ol>`)).join('') || card(12, 'Unlocked tech', 'Day by day', none('Nothing was unlocked in this run, or its version of the game doesn’t report it.'))}</div>`;
  return shell({ title: `Run ${esc(r.run.slice(0, 6))}`, here: '', nonce, note, body });
}

export function storiesPage(shelf, open, entries, { now, nonce }) {
  const kinds = [...new Set(entries.map(e => e.type).filter(Boolean))].sort(), days = Map.groupBy(entries, e => e.day);
  const body = !shelf.length ? `<section class="card">${none('No stories yet. They appear here once a player ticks the box to share them.')}</section>` : `<div class="reader">
    <nav class="shelf" aria-label="Islands">${shelf.map(s => `<a href="${esc(taleLink(s))}"${s === open ? ' aria-current="page"' : ''}><b>${ISLES[s.island]}</b><small>Day ${s.day}, ${plural(s.entries, 'entry', 'entries')}</small><small>Run ${esc(s.run.slice(0, 6))}, ${ago(s.last, now)}</small></a>`).join('')}</nav>
    <article class="card tale">${open ? `<div class="top"><div><h2>${ISLES[open.island]}, up to day ${open.day}</h2><p class="none" style="margin:0">Run ${esc(open.run.slice(0, 6))}. Last heard from ${exact(open.last)}</p></div><label>Show <select id="kind"><option value="">Everything</option>${kinds.map(k => `<option value="${esc(k)}">${esc(words(k))}</option>`).join('')}</select></label></div>
    ${[...days].map(([d, l]) => `<section class="day"><h3>Day ${d}</h3>${l.map(e => `<p data-kind="${esc(e.type)}">${esc(e.text)}<small>${esc(e.type)}</small></p>`).join('')}</section>`).join('')}` : none('That story isn’t here.')}</article></div>`;
  return shell({ title: 'Island stories', here: '/stories', nonce, body, note: 'Shared by players who ticked the box' });
}
