'use strict';
// Every sound in the game is made here from plain tones and noise, so there are no sound files.
// What is heard depends on what is in view: the closer the map is zoomed in, the clearer the people and animals are.
const Sound = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), LOUDEST = 0.9;
  const hiss = new WeakMap();   // two seconds of noise for each audio context
  const noise = c => { let b = hiss.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; hiss.set(c, b); } return b; };
  // Rises quickly to `top` and dies away over `long` seconds.
  const swell = (c, out, t, top, long, rise = 0.005) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(top, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + rise + long); g.connect(out); return g; };
  function tone(c, out, t, { f, to = f, long = 0.2, top = 0.3, type = 'sine', rise, wobble = 0, rate = 6, pass = 0, q = 1 }) {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + long);
    let end = swell(c, out, t, top, long, rise);
    if (pass) { const p = c.createBiquadFilter(); p.type = 'bandpass'; p.frequency.value = pass; p.Q.value = q; p.connect(end); end = p; }
    if (wobble) { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = rate; g.gain.value = wobble; l.connect(g).connect(o.frequency); l.start(t); l.stop(t + long + 0.1); }
    o.connect(end); o.start(t); o.stop(t + (rise || 0.005) + long + 0.05);
  }
  function puff(c, out, t, { f = 1000, to = f, q = 1, long = 0.1, top = 0.3, kind = 'bandpass', rise }) {
    const s = c.createBufferSource(), p = c.createBiquadFilter(); s.buffer = noise(c); p.type = kind; p.Q.value = q; p.frequency.setValueAtTime(f, t); p.frequency.exponentialRampToValueAtTime(to, t + long);
    s.connect(p).connect(swell(c, out, t, top, long, rise)); s.start(t, rnd(0, 1)); s.stop(t + (rise || 0.005) + long + 0.05);
  }
  const notes = (c, out, t, list, gap, how = {}) => list.forEach((f, i) => { tone(c, out, t + i * gap, { f, long: 0.7, top: 0.16, type: 'triangle', ...how }); tone(c, out, t + i * gap, { f: f * 2, long: 0.4, top: 0.04, ...how, type: 'sine' }); });

  // Each one plays itself into `out` from time `t`.
  const EFFECTS = {
    // people at work
    chop: (c, o, t) => { const f = rnd(150, 190); for (const d of [0, 0.55]) { puff(c, o, t + d, { f: 1500, to: 500, q: 1.4, long: 0.09, top: 0.55 }); tone(c, o, t + d, { f, to: f * 0.6, long: 0.13, top: 0.4, type: 'triangle' }); } },
    hammer: (c, o, t) => { const f = rnd(300, 360); for (const d of [0, 0.28, 0.56]) { puff(c, o, t + d, { f: 2300, q: 2.5, long: 0.04, top: 0.5 }); tone(c, o, t + d, { f, to: f * 0.8, long: 0.08, top: 0.3, type: 'triangle' }); } },
    pick: (c, o, t) => { const f = rnd(1700, 2300); for (const d of [0, 0.6]) { puff(c, o, t + d, { f: 3200, q: 1.5, long: 0.05, top: 0.35 }); tone(c, o, t + d, { f, long: 0.22, top: 0.09 }); tone(c, o, t + d, { f: f * 1.52, long: 0.14, top: 0.05 }); } },
    dig: (c, o, t) => { puff(c, o, t, { f: 700, to: 350, q: 0.7, long: 0.24, top: 0.4, rise: 0.05 }); puff(c, o, t + 0.45, { f: 420, to: 250, q: 0.7, long: 0.16, top: 0.35, rise: 0.02 }); },
    rustle: (c, o, t) => { for (let i = 0; i < 4; i++) puff(c, o, t + i * 0.11 + rnd(0, 0.05), { f: rnd(3200, 5200), q: 0.8, long: 0.09, top: rnd(0.08, 0.2), rise: 0.02 }); },
    tap: (c, o, t) => { for (let i = 0; i < 4; i++) { const f = rnd(620, 780); tone(c, o, t + i * 0.17, { f, to: f * 0.85, long: 0.05, top: 0.22, type: 'triangle' }); puff(c, o, t + i * 0.17, { f: 2600, q: 3, long: 0.03, top: 0.18 }); } },
    sizzle: (c, o, t) => { puff(c, o, t, { f: 5200, q: 0.6, long: 1.3, top: 0.12, rise: 0.15 }); for (let i = 0; i < 5; i++) puff(c, o, t + rnd(0.1, 1.2), { f: rnd(3000, 6000), q: 4, long: 0.03, top: 0.2 }); },
    splash: (c, o, t) => { puff(c, o, t, { f: 1800, to: 600, q: 0.6, long: 0.35, top: 0.35, rise: 0.02 }); for (let i = 0; i < 3; i++) { const f = rnd(500, 900); tone(c, o, t + 0.15 + i * 0.09, { f, to: f * 1.7, long: 0.07, top: 0.1 }); } },
    song: (c, o, t) => { const s = [392, 440, 523, 587, 659, 784]; let i = Math.floor(rnd(1, 5)); for (let k = 0; k < 5; k++) { tone(c, o, t + k * 0.26, { f: s[i], long: 0.34, top: 0.14, rise: 0.04, wobble: 5 }); i = Math.max(0, Math.min(5, i + (Math.random() < 0.5 ? -1 : 1))); } },
    // animals
    dog: (c, o, t) => { const f = rnd(330, 470), n = Math.random() < 0.4 ? 1 : 2; for (let i = 0; i < n; i++) { tone(c, o, t + i * 0.24, { f: f * 1.35, to: f * 0.7, long: 0.12, top: 1.1, type: 'sawtooth', pass: 950, q: 1.3, rise: 0.012 }); puff(c, o, t + i * 0.24, { f: 1100, to: 600, q: 1.2, long: 0.09, top: 0.22 }); } },
    cat: (c, o, t) => { const f = rnd(520, 680), g = swell(c, o, t, 0.5, 0.55, 0.09), p = c.createBiquadFilter(), s = c.createOscillator(); p.type = 'bandpass'; p.Q.value = 2.2; p.frequency.setValueAtTime(900, t); p.frequency.linearRampToValueAtTime(2100, t + 0.22); p.frequency.linearRampToValueAtTime(900, t + 0.6); s.type = 'sawtooth'; s.frequency.setValueAtTime(f, t); s.frequency.linearRampToValueAtTime(f * 1.3, t + 0.2); s.frequency.linearRampToValueAtTime(f * 0.85, t + 0.62); s.connect(p).connect(g); s.start(t); s.stop(t + 0.7); },
    sheep: (c, o, t) => { const f = rnd(270, 330); tone(c, o, t, { f, to: f * 0.88, long: 0.6, top: 0.7, type: 'sawtooth', pass: 1000, q: 1.2, wobble: 26, rate: 9, rise: 0.05 }); },
    goat: (c, o, t) => { const f = rnd(400, 480); tone(c, o, t, { f, to: f * 0.85, long: 0.48, top: 0.7, type: 'sawtooth', pass: 1400, q: 1.4, wobble: 45, rate: 13, rise: 0.03 }); },
    boar: (c, o, t) => { for (const d of [0, 0.2]) { tone(c, o, t + d, { f: rnd(85, 110), long: 0.13, top: 0.9, type: 'sawtooth', pass: 380, q: 1, wobble: 18, rate: 32, rise: 0.02 }); puff(c, o, t + d, { f: 500, q: 1, long: 0.12, top: 0.18, rise: 0.02 }); } },
    fowl: (c, o, t) => { for (const [d, k] of [[0, 1], [0.17, 1], [0.34, 1.5]]) { const f = rnd(560, 620) * k; tone(c, o, t + d, { f, to: f * 0.75, long: k > 1 ? 0.2 : 0.07, top: 0.4, type: 'sawtooth', pass: 1500, q: 1.6 }); } },
    horse: (c, o, t) => { tone(c, o, t, { f: 1050, to: 420, long: 0.8, top: 0.6, type: 'sawtooth', pass: 1500, q: 1.3, wobble: 70, rate: 14, rise: 0.06 }); puff(c, o, t + 0.8, { f: 500, to: 260, q: 0.8, long: 0.3, top: 0.25, rise: 0.03 }); },
    deer: (c, o, t) => { const f = rnd(560, 640); tone(c, o, t, { f, to: f * 0.72, long: 0.32, top: 0.55, type: 'sawtooth', pass: 1200, q: 1.8, wobble: 14, rate: 11, rise: 0.04 }); },
    // people: a few wordless syllables in a voice of their own, or a snore
    voice: (c, o, t, who = {}) => {
      const id = who.id || 0, own = 0.88 + (id * 37 % 25) / 100, f = own * (who.age < 5 ? 420 : who.age < 14 ? 310 : who.sex === 'm' ? 125 : 215), small = who.age < 14 ? 1.35 : who.sex === 'm' ? 1 : 1.17;
      const n = 2 + Math.floor(Math.random() * 2); let at = t;
      for (let i = 0; i < n; i++) {
        const long = rnd(0.11, 0.17) + (i === n - 1 ? 0.08 : 0), [a, b] = [[700, 1150], [500, 1800], [400, 850], [620, 1500]][Math.floor(Math.random() * 4)], lift = f * rnd(0.95, 1.18), to = lift * (i === n - 1 ? 1.12 : 0.93);
        for (const [pass, top] of [[a, 0.9], [b, 0.5]]) tone(c, o, at, { f: lift, to, long, top, type: 'sawtooth', pass: pass * small, q: 3.5, wobble: f * 0.015, rate: 6, rise: 0.03 });
        at += long + 0.03;
      }
    },
    snore: (c, o, t, who = {}) => { const k = who.age < 14 ? 1.6 : who.sex === 'm' ? 1 : 1.25; tone(c, o, t, { f: 62 * k, to: 78 * k, long: 0.7, top: 0.8, type: 'sawtooth', pass: 330 * k, q: 1.2, wobble: 9, rate: 24, rise: 0.25 }); puff(c, o, t + 1.05, { f: 900 * k, to: 500 * k, q: 0.9, long: 0.6, top: 0.12, rise: 0.12 }); },
    bird: (c, o, t) => { const f = rnd(2300, 3600), n = Math.floor(rnd(2, 5)); for (let i = 0; i < n; i++) tone(c, o, t + i * 0.13, { f: f * rnd(0.9, 1.1), to: f * rnd(1.1, 1.35), long: 0.08, top: 0.07, rise: 0.015 }); },
    cricket: (c, o, t) => { const f = rnd(4100, 4500); for (let i = 0; i < 3; i++) tone(c, o, t + i * 0.055, { f, long: 0.035, top: 0.035, rise: 0.008 }); },
    crackle: (c, o, t) => { for (let i = 0; i < Math.ceil(rnd(1, 4)); i++) puff(c, o, t + rnd(0, 0.3), { f: rnd(1200, 4200), q: 2.5, long: rnd(0.01, 0.035), top: rnd(0.2, 0.6) }); },
    // news
    discovery: (c, o, t) => notes(c, o, t, [523, 659, 784, 1047], 0.11),
    era: (c, o, t) => { notes(c, o, t, [392, 523, 659, 784], 0.17, { long: 1.1 }); notes(c, o, t + 0.72, [523, 659, 1047], 0, { long: 1.8, top: 0.13 }); },
    birth: (c, o, t) => notes(c, o, t, [659, 784, 659, 988], 0.17, { long: 0.6, top: 0.11 }),
    death: (c, o, t) => notes(c, o, t, [330, 294, 220], 0.42, { long: 1.3, top: 0.14 }),
    love: (c, o, t) => notes(c, o, t, [523, 698, 880], 0.15, { top: 0.1 }),
    contact: (c, o, t) => { for (const d of [0, 0.75]) tone(c, o, t + d, { f: 175, to: 185, long: 0.65, top: 0.7, type: 'sawtooth', pass: 480, q: 0.8, rise: 0.12 }); },
    war: (c, o, t) => { for (const d of [0, 0.35, 0.52, 0.7]) { tone(c, o, t + d, { f: 105, to: 55, long: 0.3, top: 0.8 }); puff(c, o, t + d, { f: 220, q: 0.7, long: 0.08, top: 0.3 }); } },
    strife: (c, o, t) => { for (const d of [0, 0.22]) { puff(c, o, t + d, { f: 500, to: 220, q: 0.8, long: 0.1, top: 0.5 }); tone(c, o, t + d, { f: 140, to: 70, long: 0.12, top: 0.5 }); } },
  };
  // What somebody's work sounds like, from what they are doing.
  const WORK = [
    [/^Gathering (log|stick|resin|bark)|^Bring|^Taking down/i, 'chop'], [/^Gathering (clay|sand|root)|^Laying a road/i, 'dig'],
    [/^Gathering (fish|water|salt)|^Fishing|^Fetching .* to drink/i, 'splash'], [/^Gathering .*(stone|rock|flint|ore|chunk|coal|sulphur|sulfur|iron)/i, 'pick'],
    [/^Gathering (meat|hide|bone)|^Hunting/i, null], [/^(Gathering|Searching for food)/i, 'rustle'], [/^(Building|Upgrading)/i, 'hammer'],
    [/^(Cooking|Preserving)|grilled food|roast/i, 'sizzle'], [/^(Making|Experimenting)/i, 'tap'], [/^Entertaining/i, 'song'],
  ];
  const work = doing => WORK.find(([r]) => r.test(doing))?.[1] || null;
  const CALLS = { dog: 1, cat: 0.8, sheep: 0.7, goat: 0.7, fowl: 0.8, boar: 0.4, horse: 0.4 };   // how readily each one makes itself heard
  const NEWS = { discovery: 'discovery', era: 'era', birth: 'birth', death: 'death', love: 'love', contact: 'contact', war: 'war', strife: 'strife', crime: 'strife', peace: 'love' };

  // ── how loud, kept in a cookie because the desktop game has a new address each time it starts
  const saved = /(?:^|; )sound=(\d+)-([01])/.exec(typeof document === 'undefined' ? '' : document.cookie);
  let volume = saved ? Math.min(100, +saved[1]) : 50, on = saved ? saved[2] === '1' : true;
  let c = null, master, effects, beds = {}, last = 0, dueAt = {};
  const keepIt = () => { document.cookie = `sound=${volume}-${on ? 1 : 0}; max-age=34000000; path=/; samesite=strict`; };
  const level = () => on ? (volume / 100) ** 1.6 * LOUDEST : 0;
  function start() {   // browsers allow sound only once somebody has clicked or pressed a key
    if (c || !on || !volume || typeof AudioContext === 'undefined') return; c = new AudioContext();
    const limit = c.createDynamicsCompressor(); master = c.createGain(); master.gain.value = level(); master.connect(limit).connect(c.destination); effects = c.createGain(); effects.connect(master);
    for (const [name, kind, f, q] of [['waves', 'lowpass', 520, 0.3], ['wind', 'bandpass', 420, 0.9], ['river', 'bandpass', 1000, 0.5], ['fire', 'lowpass', 260, 0.4]]) {
      const s = c.createBufferSource(), p = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); s.loop = true; s.playbackRate.value = rnd(0.75, 0.95); p.type = kind; p.frequency.value = f; p.Q.value = q; g.gain.value = 0;
      s.connect(p).connect(g).connect(master); s.start(0, rnd(0, 1)); beds[name] = { g, p };
    }
  }
  function apply() { keepIt(); if (on) start(); if (c) { master.gain.setTargetAtTime(level(), c.currentTime, 0.05); wake(); } }
  function wake() { if (!c) return; const want = on && volume && !document.hidden; if (want && c.state !== 'running') c.resume().catch(() => {}); if (!want && c.state === 'running') setTimeout(() => { if (!(on && volume && !document.hidden)) c.suspend().catch(() => {}); }, 250); }
  function play(name, { gain = 1, pan = 0, who } = {}) {
    if (!c || c.state !== 'running' || !on || !EFFECTS[name]) return;
    const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = gain; p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p).connect(effects); EFFECTS[name](c, g, c.currentTime + 0.02, who);
    setTimeout(() => p.disconnect(), 4000);
  }
  // Something was clicked, so it answers. The very first click is also what lets sound start, which takes a moment.
  let answered = 0;
  function answer(name, how) {
    start(); if (!c || !on || !volume || now() - answered < 0.15) return; answered = now();
    if (c.state === 'running') play(name, how); else c.resume().then(() => play(name, how)).catch(() => {});
  }
  const now = () => performance.now() / 1000, due = (key, a, b) => { const t = now(); if (t < (dueAt[key] ?? 0)) return false; const first = !(key in dueAt); dueAt[key] = t + rnd(a, b); return !first; };
  const bed = (name, to) => beds[name]?.g.gain.setTargetAtTime(to, c.currentTime, 0.8);

  // A few times a second: `see` says what is in view and how near it is.
  function hear(see) {
    if (!c) return; wake(); if (c.state !== 'running') return;
    const t = now(), surf = 0.55 + 0.45 * Math.sin(t * 0.75) * Math.sin(t * 0.31 + 1), gust = 0.55 + 0.45 * Math.sin(t * 0.23) * Math.sin(t * 0.61);
    bed('waves', 0.05 + see.sea * 0.3 * surf); bed('wind', (see.winter ? 0.13 : 0.05) * gust); bed('river', see.quiet ? 0 : see.river * 0.035); bed('fire', see.quiet ? 0 : (see.fire?.near || 0) * 0.16);
    if (see.quiet) return;   // the menu is open
    if (see.fire && due('crackle', 0.12, 0.7)) play('crackle', { gain: see.fire.near * 0.4, pan: see.fire.pan });
    if (!see.winter && see.night && due('cricket', 0.5, 1.6)) play('cricket', { gain: 0.8, pan: rnd(-0.7, 0.7) });
    if (!see.winter && !see.night && due('bird', 3, 11)) play('bird', { gain: rnd(0.3, 0.8), pan: rnd(-0.7, 0.7) });
    if (see.still) return;   // time is standing still, so nobody is working
    const busy = see.people.filter(p => work(p.doing)), pick = l => l[Math.floor(Math.random() * l.length)];
    if (busy.length && due('work', 0.7, 2.4 / Math.min(2, 0.6 + busy.length / 8))) { const p = pick(busy); play(work(p.doing), { gain: 0.5 * p.near, pan: p.pan }); }
    if (see.animals.length && due('animal', 4, 13)) { const a = pick(see.animals); if (Math.random() < (CALLS[a.kind] || 0)) play(a.kind, { gain: 0.35 * a.near, pan: a.pan }); }
  }
  // Something was written in the Chronicle. The most important of several is the one heard.
  function news(entries) { const of = l => l.type === 'animal' ? (/\b(dog|cat)\b/.exec(l.text)?.[1] || (/horse|sheep|goat|boar|fowl/.exec(l.text)?.[0])) : NEWS[l.type], l = entries.filter(of), first = ['era', 'war', 'death', 'birth', 'contact', 'discovery'].map(k => l.find(x => x.type === k)).find(Boolean) || l[0]; if (first && now() - last > 1.5) { last = now(); play(of(first), { gain: 0.6 }); } }
  return { EFFECTS, NEWS, work, play, answer, hear, news, start, wake, get on() { return on; }, get volume() { return volume; }, set(v) { volume = Math.max(0, Math.min(100, Math.round(v))); on = volume > 0; apply(); }, toggle() { on = !on; if (on && !volume) volume = 50; apply(); return on; }, get running() { return c?.state === 'running'; } };
})();
if (typeof module !== 'undefined') module.exports = Sound;
