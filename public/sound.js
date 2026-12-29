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

  // Animals. Each call is worked out sample by sample, the way a throat makes it: vocal cords buzz at a pitch that moves,
  // breath hisses through them, and the shape of the mouth, which opens and closes, lets some frequencies ring.
  // Everything written as [when, value] pairs runs from 0, the start of a syllable, to 1, its end.
  const along = (list, u) => { if (typeof list === 'number') return list; let i = 1; while (i < list.length - 1 && list[i][0] < u) i++; const [a, x] = list[i - 1], [b, y] = list[i], k = Math.max(0, Math.min(1, (u - a) / (b - a))); return x + (y - x) * k * k * (3 - 2 * k); };
  const some = l => l[Math.floor(Math.random() * l.length)];
  // at, long: seconds. f: pitch. a: loudness. mouth: what rings, as [frequency, width, strength]. breath: how much is hiss.
  // shake: [times a second, of loudness, of pitch]. rough: how uneven one buzz is from the next. dull: where the buzz loses its edge.
  function syllable(out, rate, { at = 0, long, f, a, mouth, breath = 0.1, shake = [0, 0, 0], rough = 0, dull = 2500 }) {
    const from = Math.floor(at * rate), n = Math.min(out.length - from, Math.floor(long * rate)), rings = mouth.map(() => [0, 0, 0, 0]), soft = 1 - Math.exp(-2 * Math.PI * dull / rate);
    let phase = 0, drift = 0, buzz = 0, uneven = 1, set = [], pitch = 0, loud = 0, hissing = 0, turn = rnd(0, 6);
    for (let i = 0; i < n; i++) {
      if (i % 32 === 0) {
        const u = i / n, sh = Math.sin(turn + 2 * Math.PI * shake[0] * i / rate); drift += (rnd(-1, 1) - drift) * 0.08;
        pitch = along(f, u) * (1 + shake[2] * sh + drift * 0.05); loud = along(a, u) * (1 - shake[1] * (0.5 - 0.5 * sh)); hissing = along(breath, u);
        set = mouth.map(([hz, width, strength]) => { const w = 2 * Math.PI * Math.min(along(hz, u), rate * 0.45) / rate, al = Math.sin(w) * width / (2 * along(hz, u)), k = 1 + al; return [al / k, -2 * Math.cos(w) / k, (1 - al) / k, strength]; });
      }
      const d = pitch / rate; phase += d; if (phase >= 1) { phase -= 1; uneven = 1 - rough * Math.random(); }
      // A sawtooth with its corner rounded off, so that high calls don't whistle.
      let saw = 2 * phase - 1; if (phase < d) { const x = phase / d; saw -= x + x - x * x - 1; } else if (phase > 1 - d) { const x = (phase - 1) / d; saw -= x * x + x + x + 1; }
      buzz += (saw * uneven - buzz) * soft;
      const x = buzz * (1 - hissing) + rnd(-1, 1) * hissing * (0.45 + 0.55 * (1 - phase)); let y = 0;
      for (let j = 0; j < set.length; j++) { const [b0, a1, a2, strength] = set[j], r = rings[j], v = b0 * (x - r[1]) - a1 * r[2] - a2 * r[3]; r[1] = r[0]; r[0] = x; r[3] = r[2]; r[2] = v; y += (j % 2 ? -v : v) * strength; }
      out[from + i] += y * loud * Math.min(1, i / 60, (n - i) / 200);
    }
  }
  // p: how high this one's voice is, z: how small its mouth is.
  const THROATS = {
    // Woof: the mouth snaps open and shut on a short harsh burst.
    dog: (p, z) => { const l = [], n = some([1, 2, 2, 3]); let at = 0; for (let i = 0; i < n; i++) { const long = rnd(0.15, 0.19), f = p * rnd(0.94, 1.06); l.push({ at, long, f: [[0, 260 * f], [0.28, 520 * f], [1, 210 * f]], a: [[0, 0], [0.12, 1], [0.45, 0.8], [1, 0]], mouth: [[[[0, 420 * z], [0.35, 950 * z], [1, 480 * z]], 220, 1], [[[0, 1000 * z], [0.35, 1750 * z], [1, 1000 * z]], 320, 0.75], [2900 * z, 600, 0.3]], breath: [[0, 0.5], [0.3, 0.22], [1, 0.5]], rough: 0.55, dull: 2600 }); at += long + rnd(0.13, 0.24); } return l; },
    // Mi-a-ow: closed, wide open, then rounding off.
    cat: (p, z) => [{ long: rnd(0.68, 0.92), f: [[0, 470 * p], [0.4, 610 * p], [0.65, 580 * p], [1, 400 * p]], a: [[0, 0], [0.2, 0.25], [0.45, 1], [0.7, 0.65], [1, 0]], mouth: [[[[0, 380 * z], [0.25, 500 * z], [0.5, 850 * z], [1, 480 * z]], 200, 1], [[[0, 2100 * z], [0.5, 1650 * z], [1, 1000 * z]], 320, 0.35], [3400 * z, 600, 0.08]], breath: 0.1, shake: [5, 0.03, 0.006], rough: 0, dull: 1700 }],
    // Baa: a low, nasal voice that shakes.
    sheep: (p, z) => [{ long: rnd(0.8, 1.15), f: [[0, 150 * p], [0.2, 185 * p], [0.7, 170 * p], [1, 135 * p]], a: [[0, 0], [0.1, 0.45], [0.22, 1], [0.75, 0.8], [1, 0]], mouth: [[[[0, 300 * z], [0.18, 720 * z], [1, 640 * z]], 130, 1], [[[0, 1200 * z], [0.18, 1750 * z], [1, 1600 * z]], 180, 0.8], [2700 * z, 260, 0.5]], breath: 0.12, shake: [rnd(8, 10), 0.6, 0.05], rough: 0.3, dull: 2600 }],
    // Meh-eh-eh: higher and sharper than a sheep, with a quicker shake.
    goat: (p, z) => [{ long: rnd(0.6, 0.9), f: [[0, 290 * p], [0.2, 370 * p], [0.7, 345 * p], [1, 260 * p]], a: [[0, 0], [0.08, 0.7], [0.2, 1], [0.7, 0.85], [1, 0]], mouth: [[[[0, 420 * z], [0.15, 900 * z], [1, 800 * z]], 150, 1], [[[0, 1500 * z], [0.15, 2050 * z], [1, 1900 * z]], 200, 0.95], [3200 * z, 300, 0.55]], breath: 0.1, shake: [rnd(13, 16), 0.72, 0.07], rough: 0.25, dull: 3600 }],
    // Grunts so low that every buzz can be heard, with a wet snort in the nose.
    boar: (p, z) => { const l = [], n = some([2, 3, 3, 4]); let at = 0; for (let i = 0; i < n; i++) { const long = rnd(0.14, 0.24), f = p * rnd(0.9, 1.12); l.push({ at, long, f: [[0, 62 * f], [0.35, 88 * f], [1, 55 * f]], a: [[0, 0], [0.2, 1], [0.6, 0.75], [1, 0]], mouth: [[[[0, 320 * z], [0.4, 520 * z], [1, 340 * z]], 170, 1], [[[0, 950 * z], [0.4, 1250 * z], [1, 900 * z]], 260, 0.6], [2300 * z, 500, 0.25]], breath: [[0, 0.55], [0.4, 0.3], [1, 0.6]], rough: 0.6, dull: 1500 }); at += long + rnd(0.07, 0.18); } return l; },
    // Buk, buk, buk, ba-gawk.
    fowl: (p, z) => { const l = [], n = some([2, 3, 4]), cluck = (at, long, f, a) => ({ at, long, f, a, mouth: [[1050 * z, 260, 1], [2300 * z, 420, 0.6], [3900 * z, 700, 0.25]], breath: 0.16, rough: 0.35, dull: 3200 }); let at = 0; for (let i = 0; i < n; i++) { const f = p * rnd(0.93, 1.08); l.push(cluck(at, 0.065, [[0, 430 * f], [0.3, 520 * f], [1, 300 * f]], [[0, 0], [0.15, 0.6], [1, 0]])); at += rnd(0.17, 0.25); } if (Math.random() < 0.65) { l.push(cluck(at, 0.07, [[0, 420 * p], [1, 520 * p]], [[0, 0], [0.2, 0.6], [1, 0.1]])); l.push(cluck(at + 0.085, rnd(0.3, 0.42), [[0, 560 * p], [0.18, 980 * p], [0.6, 860 * p], [1, 520 * p]], [[0, 0], [0.12, 1], [0.6, 0.75], [1, 0]])); } return l; },
    // A whinny: a scream that shakes its way down into a chuckle. Now and then only a snort through loose lips.
    horse: (p, z) => {
      if (Math.random() < 0.3) return [{ long: rnd(0.7, 0.95), f: 26, a: [[0, 0], [0.08, 1], [0.5, 0.6], [1, 0]], mouth: [[550 * z, 420, 1], [1500 * z, 900, 0.7], [3300 * z, 1500, 0.35]], breath: 0.93, shake: [rnd(20, 26), 0.92, 0], dull: 900 }];
      const long = rnd(1.15, 1.5), rate = rnd(10, 12.5), l = [{ long, f: [[0, 520 * p], [0.12, 1020 * p], [0.4, 900 * p], [1, 430 * p]], a: [[0, 0], [0.08, 0.8], [0.3, 1], [0.8, 0.7], [1, 0.2]], mouth: [[[[0, 700 * z], [0.15, 1150 * z], [1, 750 * z]], 260, 1], [[[0, 1700 * z], [0.15, 2500 * z], [1, 1700 * z]], 380, 0.7], [3700 * z, 600, 0.35]], breath: [[0, 0.12], [0.6, 0.18], [1, 0.4]], shake: [rate, 0.55, 0.09], rough: 0.25, dull: 3400 }];
      for (let i = 0; i < 4; i++) l.push({ at: long + 0.01 + i * 0.105, long: 0.085, f: [[0, (300 - i * 38) * p], [1, (225 - i * 30) * p]], a: [[0, 0], [0.3, 0.55 - i * 0.1], [1, 0]], mouth: [[620 * z, 200, 1], [1500 * z, 320, 0.45]], breath: 0.4, rough: 0.4, dull: 1500 }); return l;
    },
    // A short nasal bleat.
    deer: (p, z) => [{ long: rnd(0.35, 0.5), f: [[0, 430 * p], [0.25, 560 * p], [1, 370 * p]], a: [[0, 0], [0.15, 1], [0.6, 0.7], [1, 0]], mouth: [[[[0, 550 * z], [0.3, 950 * z], [1, 700 * z]], 150, 1], [[[0, 1500 * z], [0.3, 2150 * z], [1, 1700 * z]], 220, 0.7], [3300 * z, 380, 0.3]], breath: 0.12, shake: [9, 0.12, 0.02], rough: 0.2, dull: 2800 }],
  };
  const GENTLE = { cat: 0.55 };   // a meow is quieter than the rest
  // One animal's call as samples. The same animal always has the same voice, though it never says quite the same thing twice.
  function call(kind, rate, id = Math.floor(rnd(0, 99))) {
    const l = THROATS[kind](0.88 + (id * 37 % 25) / 100, 0.93 + (id * 53 % 15) / 100), out = new Float32Array(Math.ceil((Math.max(...l.map(s => (s.at || 0) + s.long)) + 0.02) * rate));
    for (const s of l) syllable(out, rate, s);
    // Every kind comes out as loud as the next, but for the gentle ones: by how loud its loudest twentieth of a second is, without ever clipping.
    const w = Math.floor(rate / 20); let peak = 0, most = 0; for (let i = 0; i < out.length; i += w) { let e = 0, m = 0; for (let j = i; j < i + w && j < out.length; j++) { e += out[j] * out[j]; m = Math.max(m, Math.abs(out[j])); } most = Math.max(most, Math.sqrt(e / w)); peak = Math.max(peak, m); }
    const k = Math.min(0.24 / most, 0.85 / peak) * (GENTLE[kind] || 1); for (let i = 0; i < out.length; i++) out[i] *= k; return out;
  }
  function cry(c, out, t, kind, who) { const d = call(kind, c.sampleRate, who?.id), b = c.createBuffer(1, d.length, c.sampleRate), s = c.createBufferSource(); b.getChannelData(0).set(d); s.buffer = b; s.connect(out); s.start(t); }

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
    mouse: (c, o, t) => { for (let i = 0, d = 0; i < some([2, 3, 4]); i++, d += rnd(0.08, 0.14)) { const f = rnd(3600, 4600); tone(c, o, t + d, { f, to: f * rnd(1.1, 1.3), long: 0.06, top: 0.14, type: 'sine' }); } },
    ...Object.fromEntries(Object.keys(THROATS).map(kind => [kind, (c, o, t, who) => cry(c, o, t, kind, who)])),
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
    [/^Gathering (meat|hide|bone)|^Hunting/i, null], [/^(Gathering|Searching for food)/i, 'rustle'], [/^(Building|Upgrading|Repairing|Mending)/i, 'hammer'],
    [/^(Cooking|Preserving)|grilled food|roast/i, 'sizzle'], [/^(Making|Experimenting)/i, 'tap'], [/^Entertaining/i, 'song'],
  ];
  const work = doing => WORK.find(([r]) => r.test(doing))?.[1] || null;
  const CALLS = { dog: 1, cat: 0.8, sheep: 0.7, goat: 0.7, fowl: 0.8, boar: 0.4, horse: 0.4, deer: 0.2 };   // how readily each one makes itself heard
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
    if (see.animals.length && due('animal', 4, 13)) { const a = pick(see.animals); if (Math.random() < (CALLS[a.kind] || 0)) play(a.kind, { gain: 0.35 * a.near, pan: a.pan, who: a }); }
  }
  // Something was written in the Chronicle. The most important of several is the one heard.
  function news(entries) { const of = l => l.type === 'animal' ? (/\b(dog|cat)\b/.exec(l.text)?.[1] || (/horse|sheep|goat|boar|fowl/.exec(l.text)?.[0])) : NEWS[l.type], l = entries.filter(of), first = ['era', 'war', 'death', 'birth', 'contact', 'discovery'].map(k => l.find(x => x.type === k)).find(Boolean) || l[0]; if (first && now() - last > 1.5) { last = now(); play(of(first), { gain: 0.6 }); } }
  return { EFFECTS, NEWS, call, work, play, answer, hear, news, start, wake, get on() { return on; }, get volume() { return volume; }, set(v) { volume = Math.max(0, Math.min(100, Math.round(v))); on = volume > 0; apply(); }, toggle() { on = !on; if (on && !volume) volume = 50; apply(); return on; }, get running() { return c?.state === 'running'; } };
})();
if (typeof module !== 'undefined') module.exports = Sound;
