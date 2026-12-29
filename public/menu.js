// The scene behind the main menu: a camp by the sea, drawn with the game's own flames, boats, animals and outfits.
// A whole day passes in four minutes, starting at sunset. It is only drawn while the menu is open.
window.MenuScene = (() => {
  const canvas = document.getElementById('scene'), g = canvas.getContext('2d'), LINE = '#10302f', DAYLONG = 240000, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // The colours of the sky and sea through the day: hour, top of the sky, middle, by the horizon, sea far off, sea near, how dark it is, cloud.
  const HOURS = [[0, '#0b1a33', '#12294a', '#1d3f63', '#173c58', '#0b2438', 1, '#2a4364'], [4.6, '#0f2140', '#1d3558', '#3a5a7c', '#21496a', '#0e2c42', .85, '#3b5474'], [6, '#28527a', '#c98379', '#ffc58a', '#c08f86', '#1c5068', .35, '#f3b9a0'], [8, '#1f6a8c', '#4b9db8', '#a9d9dc', '#58a9b8', '#1c6478', 0, '#eef7f5'],
    [15, '#1f6a8c', '#4b9db8', '#a9d9dc', '#58a9b8', '#1c6478', 0, '#eef7f5'], [17.4, '#245a7c', '#d98d62', '#ffd07f', '#d39a6c', '#1d566b', .12, '#ffd9a8'], [18.4, '#1f3d63', '#b5526a', '#ff9d5c', '#a8606a', '#174358', .4, '#e88a78'], [20, '#101f3d', '#2b3a63', '#6a4d74', '#33496b', '#0d2b42', .85, '#4a4a70'], [24, '#0b1a33', '#12294a', '#1d3f63', '#173c58', '#0b2438', 1, '#2a4364']]
    .map(r => r.map(v => typeof v === 'string' ? hex(v) : v));
  const sky = h => { const i = HOURS.findIndex(r => r[0] > h), a = HOURS[i - 1], b = HOURS[i], k = (h - a[0]) / (b[0] - a[0]); return a.map((v, n) => Array.isArray(v) ? mix(v, b[n], k) : v + (b[n] - v) * k); };
  // The same numbers every time, so nothing jumps between one frame and the next.
  const dice = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const STARS = Array.from({ length: 150 }, (_, i) => ({ x: dice(i), y: dice(i + 500) ** 1.4, r: .5 + dice(i + 900) * 1.2, p: dice(i + 1300) * 7 })), CLOUDS = Array.from({ length: 6 }, (_, i) => ({ x: dice(i + 40), y: .1 + dice(i + 70) * .5, s: .6 + dice(i + 90) * .8, v: .004 + dice(i + 60) * .005 }));
  const oval = (x, y, a, b, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  const shape = (d, f, w = 2) => { const p = new Path2D(d); g.fillStyle = f; g.fill(p); if (w) { g.strokeStyle = LINE; g.lineWidth = w; g.stroke(p); } };
  const at = (x, y, s, paint) => { g.save(); g.translate(x, y); g.scale(s, s); paint(); g.restore(); };
  const glow = (x, y, r, colour, a) => { if (a <= 0) return; const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, rgb(colour, a)); l.addColorStop(.4, rgb(colour, a * .35)); l.addColorStop(1, rgb(colour, 0)); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  // One of the game's drawings, kept as a bitmap sharp enough for this size.
  const kept = {};
  function sprite(id, x, y, size, zoom) {
    const px = Math.min(1024, 2 ** Math.ceil(Math.log2(size * zoom))), key = `${id}@${px}`; let c = kept[key];
    if (!c) { c = kept[key] = document.createElement('canvas'); c.width = c.height = px; const img = new Image(); img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, px, px); if (calm.matches) paint(performance.now()); }; img.src = /src="([^"]+)"/.exec(pic(id, 'structure'))[1]; }
    g.drawImage(c, x - size / 2, y - size, size, size);
  }

  // Somebody from the village. Sitting down hides their lower half behind their knees.
  function soul(x, y, s, { trade, hair, skin, sex = 'm', sit = false, look = 0, hop = 0, id = 0, tool = trade, asleep = false }, now) {
    const breath = Math.sin(now / 900 + id) * .35; g.lineCap = g.lineJoin = 'round';
    oval(x, y, 7.5 * s, 2.6 * s, '#0003');
    at(x, y - (sit ? 6 : 14.5) * s - hop * s, s, () => {
      const way = hop ? Math.sign(look) : 0, step = Math.sin(now / 120), swing = way ? step * 2.4 : 0;
      if (!sit) for (const e of [-1, 1]) limb(g, e * 2.9, 7.5, [e * 2.9, 10, e * 2.9 + e * way * step * 2.6, 14], HOSE[id % HOSE.length], { foot: '#3b2a1e', toe: way ? way * .9 : e * .6 });
      g.strokeStyle = LINE; g.lineWidth = 1;
      const block = (a, b, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(a, b, w, h, r); g.fill(); g.stroke(); };
      block(-6, -4 + breath * .3, 12, sit ? 11 : 14, 5, COAT[trade]); if (sex === 'f') { g.fillStyle = HAIR[hair]; g.beginPath(); g.roundRect(-6.5, -15, 13, 13, 5); g.fill(); }
      if (!sit) wear(g, trade, 'body', 0, 0, 1);
      if (sit) block(-7.5, 1.6, 15, 5, 2.5, '#6b4b35');
      const arm = (e, to) => { limb(g, e * 5, -1, [e * 8.4, 1.6, ...to], COAT[trade], {}); hand(g, ...to, SKIN[skin]); };
      arm(-1, sit ? [-5, 3.4] : [-7.4 + swing * .5, 5.2]); if (!tool) arm(1, sit ? [5, 3.4] : [7.4 + swing * .5, 5.2]);
      g.lineWidth = 1; g.save(); g.translate(look * .5, breath + (asleep ? 1 : 0)); g.fillStyle = SKIN[skin]; g.beginPath(); g.arc(0, -9, 5.8, 0, 7); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
      g.fillStyle = HAIR[hair]; g.beginPath(); g.arc(0, -10.5, 5.9, Math.PI, 0); g.fill();
      const shut = asleep || (now + id * 977) % 4200 < 130; g.strokeStyle = g.fillStyle = '#1d1310'; g.lineWidth = .7;
      for (const e of [-2.1, 2.1]) { g.beginPath(); if (shut) { g.arc(e + look, -8.9, 1, .3, Math.PI - .3); g.stroke(); } else { g.ellipse(e + look, -8.4, .85, 1.05, 0, 0, 7); g.fill(); } }
      g.beginPath(); g.arc(look, -6.7, 1.4, .5, Math.PI - .5); g.stroke(); wear(g, trade, 'hat', 0, 0, 1);
      g.restore(); if (tool) { limb(g, 5, -1, [8.6, .6, 8, 3], COAT[trade], {}); wear(g, tool, 'tool', 0, 0, 1); hand(g, 8, 3, SKIN[skin]); }
    });
  }
  function palm(x, y, s, lean, now, id) {
    const wind = Math.sin(now / 1500 + id) * 2.4 + Math.sin(now / 640 + id * 2) * .8, tx = lean + wind, ty = -92; at(x, y, s, () => {
      g.lineJoin = g.lineCap = 'round'; oval(0, 0, 18, 4, '#0003');
      shape(`M-6 0Q${lean * .1 - 4} -46 ${tx - 4} ${ty}H${tx + 4}Q${lean * .25 + 8} -44 7 0Z`, '#a8743f'); g.strokeStyle = '#7d5229'; g.lineWidth = 1.6; g.beginPath();
      for (let i = 1; i < 7; i++) { const k = i / 7, c = tx * k * k * .9 + k * (1 - k) * lean * .4; g.moveTo(c - 4 + k, -92 * k + 1); g.quadraticCurveTo(c + 1, -92 * k + 4, c + 5 - k, -92 * k); } g.stroke();
      [[-2.75, 46, '#4b8641'], [-.4, 46, '#4b8641'], [-2.2, 40, '#5c9a4c'], [-.95, 42, '#5c9a4c'], [2.85, 44, '#6fae58'], [.25, 46, '#6fae58']].forEach(([a, len, f], i) => {
        g.save(); g.translate(tx, ty); g.rotate(a + Math.sin(now / 900 + i * 1.7 + id) * .06); const down = Math.cos(a) > 0 ? 1 : -1; shape(`M0 0Q${len * .5} ${-13 * down} ${len} ${13 * down}Q${len * .72} ${4 * down} ${len * .62} ${9 * down}Q${len * .5} ${1 * down} ${len * .38} ${6 * down}Q${len * .2} 0 0 0Z`, f, 1.8); g.restore();
      });
      for (const [a, b] of [[-5, 4], [4, 6], [0, 9]]) { oval(tx + a, ty + b, 4.6, 4.8, LINE); oval(tx + a, ty + b, 3.5, 3.7, '#7a4b2a'); }
    });
  }
  // Ideas somebody by the fire has, one after another.
  const IDEAS = ['stone axe', 'canoe', 'clay pot', 'bread', 'hut', 'sailing ship', 'writing'];
  function idea(x, y, s, now, zoom) {
    const turn = now / 6500, k = turn % 1; if (k > .72) return; const a = Math.min(1, k * 9, (.72 - k) * 9), id = IDEAS[Math.floor(turn) % IDEAS.length], up = Math.sin(now / 800) * 1.2;
    g.save(); g.globalAlpha = a; for (const [dx, dy, r] of [[5, 0, 1.6], [9, -6, 2.6]]) { oval(x + dx * s, y + (dy + up * .4) * s, (r + .8) * s, (r + .8) * s, LINE); oval(x + dx * s, y + (dy + up * .4) * s, r * s, r * s, '#fffdf5'); }
    const bx = x + 20 * s, by = y + (-20 + up) * s; for (const [r, f] of [[1.1, LINE], [0, '#fffdf5']]) for (const [dx, dy, q] of [[-8, 2, 7], [8, 2, 7], [-3, -5, 8], [5, -4, 7], [0, 5, 8]]) oval(bx + dx * s, by + dy * s, (q + r) * s, (q + r) * s, f);
    const grow = .85 + Math.min(1, k * 7) * .15; sprite(id, bx, by + 9.5 * s * grow, 19 * s * grow, zoom); g.restore();
  }

  function paint(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); if (calm.matches) now = 21500;
    const hour = (17.3 + now / DAYLONG * 24) % 24, [, top, mid, low, far, near, dark, puff] = sky(hour), sea = h * .6, k = Math.max(.6, Math.min(1.7, Math.min(w / 1280, h / 800))), cx = w - Math.min(330 * k, w * .5), ground = Math.max(sea + 95 * k, h * .76);
    let l = g.createLinearGradient(0, 0, 0, sea); l.addColorStop(0, rgb(top)); l.addColorStop(.62, rgb(mid)); l.addColorStop(1, rgb(low)); g.fillStyle = l; g.fillRect(0, 0, w, sea + 2);
    if (dark > .3) {
      for (const s of STARS) { const a = (dark - .3) * 1.4 * (.55 + .45 * Math.sin(now / 700 + s.p)); if (a > 0) oval(s.x * w, s.y * sea * .9, s.r, s.r, `rgba(255,250,228,${Math.min(1, a)})`); }
      const n = Math.floor(now / 11000), t = now % 11000 / 750; if (t < 1 && dark > .8) { const x = (.35 + dice(n) * .5) * w - t * 170, y = (.06 + dice(n + 9) * .2) * h + t * 62; g.strokeStyle = `rgba(255,250,228,${Math.sin(t * Math.PI)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 46, y - 17); g.stroke(); }
    }
    // The sun crosses by day and the moon by night, and both go down behind the sea.
    const orb = (from, long) => { const d = ((hour - from + 24) % 24) / long; return d < 1.08 || d > 24 / long - .06 ? { x: w * (.95 - .42 * (d > 2 ? d - 24 / long : d)), y: sea + 20 * k - Math.sin(Math.min(1.08, d > 2 ? d - 24 / long : d) * Math.PI) * sea * .8 } : null; }, sun = orb(6, 12.4), moon = orb(18.8, 11);
    g.save(); g.beginPath(); g.rect(0, 0, w, sea); g.clip();
    if (sun) { const warm = Math.max(0, 1 - (sea - sun.y) / (sea * .5)); glow(sun.x, sun.y, (260 + warm * 90) * k, mix([255, 236, 170], [255, 128, 60], warm), .75); oval(sun.x, sun.y, 44 * k, 44 * k, rgb(mix([255, 226, 120], [255, 158, 66], warm))); }
    if (moon) { glow(moon.x, moon.y, 150 * k, [190, 214, 240], .4 * dark); oval(moon.x, moon.y, 27 * k, 27 * k, '#eef0e2'); for (const [a, b, r] of [[-8, -6, 6], [9, 4, 4.5], [-3, 11, 3.5]]) oval(moon.x + a * k, moon.y + b * k, r * k, r * k, '#d3d8cc'); }
    for (const c of CLOUDS) { const s = c.s * k, x = ((c.x + now / 1000 * c.v) % 1.3 - .15) * w, y = c.y * sea; g.globalAlpha = .82 - dark * .35; for (const [a, b, r] of [[-34, 4, 15], [-14, -5, 21], [12, -9, 24], [35, 2, 16]]) oval(x + a * s, y + b * s, r * s, r * s * .72, rgb(puff)); g.fillStyle = rgb(puff); g.beginPath(); g.roundRect(x - 50 * s, y + 1 * s, 102 * s, 14 * s, 7 * s); g.fill(); } g.globalAlpha = 1;
    if (dark < .5) { g.strokeStyle = rgb(mix([30, 60, 72], top, .2), 1 - dark * 2); g.lineCap = 'round'; g.lineWidth = 2.2 * k; for (let i = 0; i < 5; i++) { const t = (now / 38000 + i * .035) % 1, x = (1.1 - t * 1.25) * w + dice(i) * 40 * k, y = sea * (.42 + dice(i + 3) * .16) + Math.sin(now / 1400 + i) * 9, f = Math.sin(now / 170 + i * 1.8) * 5 * k; g.beginPath(); g.moveTo(x - 11 * k, y - f); g.quadraticCurveTo(x - 4 * k, y - 4 * k, x, y); g.quadraticCurveTo(x + 4 * k, y - 4 * k, x + 11 * k, y - f); g.stroke(); } }
    g.restore();
    // The other island, far off, where somebody else has a fire.
    const fx = w * .37, tone = rgb(mix(far, [20, 48, 62], .55)), smoke = rgb(mix([235, 238, 232], puff, .5));
    at(fx, sea + 2, k, () => { shape('M-92 0C-74 -12 -60 -10 -46 -24C-32 -40 -14 -38 0 -20C18 -28 38 -18 52 -9C68 -8 80 -4 92 0Z', tone, 0); for (let i = 0; i < 6; i++) { const t = (now / 9000 + i / 6) % 1; g.globalAlpha = .5 * Math.sin(t * Math.PI) * (1 - dark * .6); oval(34 + t * 26 + Math.sin(now / 1300 + i) * 2, -16 - t * 62, 2.5 + t * 7, 2.5 + t * 6, smoke); } g.globalAlpha = 1; });
    l = g.createLinearGradient(0, sea, 0, h); l.addColorStop(0, rgb(far)); l.addColorStop(.34, rgb(mix(far, near, .7))); l.addColorStop(1, rgb(near)); g.fillStyle = l; g.fillRect(0, sea, w, h - sea);
    // Light lies broken on the water below the sun or the moon.
    const shine = sun && sun.y < sea + 30 * k ? [sun, [255, 214, 140]] : moon && dark > .5 && [moon, [214, 228, 240]];
    if (shine) for (let i = 0; i < 26; i++) { const t = i / 26, y = sea + 4 + t * t * (h - sea) * .8, s = Math.sin(now / 620 + i * 2.3); g.fillStyle = rgb(shine[1], (.5 - t * .4) * (.65 + .35 * s)); g.beginPath(); g.roundRect(shine[0].x + Math.sin(now / 900 + i * 1.9) * (4 + t * 22) * k - (16 + t * 46 + s * 9) * k / 2, y, (16 + t * 46 + s * 9) * k, (1.6 + t * 3) * k, 3); g.fill(); }
    g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const t = dice(i + 20), y = sea + 12 + t ** 1.5 * (h - sea), x = ((dice(i + 77) + now / 1000 * (.002 + t * .004)) % 1.1 - .05) * w, r = (7 + t * 17) * k; g.strokeStyle = `rgba(225,244,242,${(.1 + t * .16) * (.6 + .4 * Math.sin(now / 1100 + i))})`; g.lineWidth = (1.2 + t * 1.2) * k; g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y - r * .45, x + r, y); g.stroke(); }
    glow(fx + 34 * k, sea - 14 * k, (20 + Math.sin(now / 210) * 1.5) * k, [255, 170, 80], dark); if (dark > .4) { g.fillStyle = `rgba(255,170,80,${.4 * dark})`; for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(fx + (34 - 7 + Math.sin(now / 400 + i * 2) * 3) * k, sea + (4 + i * 6) * k, (14 - i * 2) * k, 1.8 * k, 2); g.fill(); } }
    // A boat sails between the two.
    const way = now / 95000 % 1, bx = w * (1.12 - way * 1.3), by = sea + (58 + Math.sin(now / 1100) * 2.4) * k, tilt = Math.sin(now / 1300) * .035;
    const sailing = part => { g.save(); g.translate(bx, by); g.rotate(tilt); g.scale(-1.5 * k, 1.5 * k); beasties['sailing ship'](g, part, { now, rowing: true }); g.restore(); };
    sailing(false); g.save(); g.translate(bx, by); g.rotate(tilt); soul(-13 * k, 0, 1.35 * k, { trade: 'fisher', hair: 1, skin: 2, look: -.9, id: 5, tool: null }, now); soul(20 * k, 0, 1.35 * k, { trade: 'trader', hair: 0, skin: 4, look: -.9, id: 6, tool: null }, now); g.restore(); sailing(true);

    // The camp.
    const lap = Math.sin(now / 1500) * 5; at(cx, ground, k, () => {
      g.lineJoin = 'round'; const beach = o => `M${-345 - o} ${32 + o * .5}C-250 ${-22 - o * .4} -130 ${-54 - o * .4} 20 ${-56 - o * .4}C170 ${-58 - o * .4} 300 ${-34 - o * .4} ${420 + o} 0V400H${-300 - o}C-330 90 ${-372 - o} 60 ${-345 - o} ${32 + o * .5}Z`;
      shape(beach(24 + lap), '#7cc3c13d', 0); shape(beach(11 + lap * .6), '#c9eae44d', 0); shape(beach(0), '#ecd9a0', 2.6);
      shape('M-262 28C-190 -24 -90 -48 30 -50C170 -52 290 -30 420 2V400H-236C-250 90 -300 56 -262 28Z', '#6da85a', 2.4);
      shape('M-120 60C-60 34 60 30 130 44C190 56 190 92 120 104C40 118 -70 112 -116 96C-150 84 -150 72 -120 60Z', '#c9a266', 0);
      for (let i = 0; i < 44; i++) { const x = -215 + dice(i + 300) * 560, y = -24 + dice(i + 350) * 190, b = Math.sin(now / 900 + x * .02) * 1.6; if (x > -150 && x < 190 && y > 28 && y < 118 || y < 8 + Math.abs(x) * .1) continue; g.strokeStyle = i % 3 ? '#4f8c45' : '#8cc270'; g.lineWidth = 2; g.beginPath(); for (const d of [-3, 0, 3]) { g.moveTo(x + d * .5, y); g.quadraticCurveTo(x + d, y - 4, x + d * 1.5 + b, y - 8 - (d ? 0 : 2)); } g.stroke(); if (i % 5 === 0) { oval(x + 5 + b, y - 9, 2.6, 2.6, '#fff6d8'); oval(x + 5 + b, y - 9, 1.1, 1.1, '#e8a43c'); } }
    });
    const zoom = dpr, P = (x, y) => [cx + x * k, ground + y * k];
    palm(...P(238, -2), 1.75 * k, 26, now, 1); palm(...P(-196, 22), 1.35 * k, -24, now, 2);
    sprite('hut', ...P(120, 26), 132 * k, zoom); sprite('lean-to', ...P(-88, 26), 92 * k, zoom);
    at(...P(196, 62), 2.1 * k, () => beasties.goat(g, { id: 1, now, graze: (1 + Math.sin(now / 2600)) / 2 }));
    const [ox, oy] = P(18, 88), flick = Math.sin(now / 130) * .5 + Math.sin(now / 57) * .5;
    // Children chase the dog round the camp by day. At night they sit down and the dog sleeps by the fire.
    const late = dark > .7, run = now / 2600, ring = a => [ox + Math.cos(a) * 118 * k, oy + 22 * k + Math.sin(a) * 26 * k];
    const [dx, dy] = late ? P(82, 128) : ring(run + .55), [kx, ky] = late ? P(-118, 116) : ring(run), left = Math.sin(run) > 0, back = !late && Math.sin(run + .55) > 0;
    const actors = [
      [oy + 1, () => { oval(ox, oy + 2 * k, 30 * k, 9 * k, '#5b452f'); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; oval(ox + Math.cos(a) * 29 * k, oy + (2 + Math.sin(a) * 9) * k, 6.6 * k, 5 * k, LINE); oval(ox + Math.cos(a) * 29 * k, oy + (1.4 + Math.sin(a) * 9) * k, 5.2 * k, 3.7 * k, '#a9aaa2'); } g.lineCap = 'round'; for (const [a, b] of [[-17, 17], [17, -17]]) for (const [f, t] of [[LINE, 10], ['#7a4f2c', 6.5]]) { g.strokeStyle = f; g.lineWidth = t * k; g.beginPath(); g.moveTo(ox + a * k, oy + 4 * k); g.lineTo(ox + b * k, oy - 5 * k); g.stroke(); } }],
      [P(0, 72)[1], () => soul(...P(-62, 80), 2.5 * k, { trade: 'toolmaker', hair: 4, skin: 2, sit: true, look: .7, id: 1, tool: 'flint and iron' }, now)],
      [P(0, 74)[1], () => soul(...P(98, 82), 2.5 * k, { trade: 'thinker', hair: 5, skin: 0, sex: 'f', sit: true, look: -.7, id: 2, tool: null }, now)],
      [P(0, 40)[1], () => soul(...P(38, 50), 2.4 * k, { trade: 'cook', hair: 0, skin: 4, look: -.3, id: 3 }, now)],
      [ky, () => soul(kx, ky, 1.75 * k, { trade: 'forager', hair: 3, skin: 1, sit: late, asleep: dark > .97, look: late ? .7 : left ? -.9 : .9, hop: late ? 0 : Math.abs(Math.sin(now / 120)) * 3.4, id: 4, tool: null }, now)],
      [dy, () => at(dx, dy - 15 * k, 1.9 * k, () => { if (back) g.scale(-1, 1); beasties.dog(g, { id: 1, now, tame: true, asleep: late, gait: late ? null : now / 75 }); })],
    ].sort((a, b) => a[0] - b[0]); for (const [, show] of actors) show();
    // Night falls over it all, and then the fire lights up what is near.
    if (dark > .02) { g.fillStyle = `rgba(8,18,52,${dark * .46})`; g.fillRect(0, sea * 1, w, h - sea); g.save(); g.globalCompositeOperation = 'soft-light'; glow(ox, oy - 10 * k, (285 + flick * 9) * k, [255, 176, 84], dark); g.restore(); glow(ox, oy - 14 * k, (215 + flick * 8) * k, [255, 150, 60], dark * .5); }
    fire(g, ox, oy, 3.5 * k, now, 3);
    if (dark > .5) for (let i = 0; i < 12; i++) { const a = Math.max(0, Math.sin(now / 900 + i * 2.1)) * (dark - .5) * 1.8; glow(...P(-190 + dice(i + 600) * 460 + Math.sin(now / 2100 + i) * 22, -34 + dice(i + 640) * 150 + Math.cos(now / 1700 + i * 1.3) * 12), 7 * k, [214, 240, 120], a); }
    // Flint on iron: a few sparks every so often.
    const hit = now % 2300 / 420, [sx, sy] = P(-37, 62); if (hit < 1) for (let i = 0; i < 8; i++) { const a = -2.6 + i * .42, r = hit * (12 + dice(i + Math.floor(now / 2300) * 8) * 17) * k; oval(sx + Math.cos(a) * r, sy + Math.sin(a) * r + hit * hit * 11 * k, 1.9 * k * (1 - hit), 1.9 * k * (1 - hit), i % 2 ? '#ffe07a' : '#ffb347'); }
    idea(...P(108, 14), 2.2 * k, now, zoom);
    // Keeps the title and the labels readable whatever the hour.
    l = g.createLinearGradient(0, 0, Math.min(w, 470), 0); l.addColorStop(0, 'rgba(8,30,40,.62)'); l.addColorStop(.6, 'rgba(8,30,40,.34)'); l.addColorStop(1, 'rgba(8,30,40,0)'); g.fillStyle = l; g.fillRect(0, 0, Math.min(w, 470), h);
  }

  // Thirty pictures a second is plenty, and none at all once the menu is closed. People who ask for less movement get one still picture.
  let on = false, last = 0, clock = 0;
  function frame(now) {
    if (!on) return; if (!calm.matches) requestAnimationFrame(frame); const gone = now - last; if (gone < 30 && !calm.matches) return; last = now; clock += Math.min(gone, 100); paint(clock);
  }
  const play = yes => { if (on === yes) return; on = yes; if (yes) { last = performance.now(); paint(clock); requestAnimationFrame(frame); } };
  addEventListener('resize', () => { if (on) paint(clock); }); calm.addEventListener?.('change', () => { if (on) requestAnimationFrame(frame); });
  return { play, to: t => { clock = t; if (on) paint(clock); } };
})();
