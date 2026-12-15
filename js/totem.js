(function () {
  const F = 1080, TAU = Math.PI * 2, R = 13, SCALE = 0.5;   // a face is 1080 × 1080 (drawn at half size here)
  const KEYS = ['A', 'at', 'W'], LABEL = { A: 'A', at: '@', W: 'W' };
  const PALETTE = AWT.PALETTE;
  const GREYS = ['#141417', '#141417', '#555558', '#7d7d80', '#a6a6a9'];
  const VISITORS = 3000, TOTAL = 3000;   // the whole totem has 3,000 dots from the start: one for every sticker   // dots per side face: about 70 in the morning, about 410 at the end of the day
  const rnd = (a, b) => a + Math.random() * (b - a), isCol = c => typeof c === 'string' && c[0] === '#' && !GREYS.includes(c);   // a sticker colour (any colour from the database), not a grey
  const smooth = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };

  // ---------- a side face: flocking streams - groups of dots fly in from the edges along curved routes, clash in the middle and fly out again ----------
  // every side has its own fixed set of sticker dots (black / grey until a sticker colours them); a dot that flew out comes back later with another group
  const softCache = new Map();
  const soft = c => {   // a neon colour mixed with white: a softer, pastel line colour
    if (!softCache.has(c)) {
      const n = parseInt(c.slice(1), 16), m = v => Math.round(v + (255 - v) * 0.45);
      softCache.set(c, `rgb(${m(n >> 16 & 255)},${m(n >> 8 & 255)},${m(n & 255)})`);
    }
    return softCache.get(c);
  };
  class Stream {
    constructor(n, fromStart) {
      this.NR = n; this.t = 0; this.colours = new Array(n).fill(null); this.landAt = new Array(n).fill(-Infinity); this.flyCol = []; this.statCol = [];
      this.D = []; for (let i = 0; i < n; i++) this.D.push({ x: -200, y: -200, vx: 0, vy: 0, base: GREYS[Math.floor(Math.random() * GREYS.length)], tr: [] });
      this.flocks = []; const size = 26, idx = this.D.map((d, i) => i).sort(() => Math.random() - 0.5);
      for (let k = 0; k * size < n; k++) this.flocks.push(this.newFlock(idx.slice(k * size, (k + 1) * size), fromStart ? this.t + 1 + k * (28 / Math.ceil(n / size)) + rnd(0, 2) : this.t - rnd(0, 18)));
      this.lastRP = this.D.map(d => [d.x, d.y]);
    }
    setColour(i, c) { this.colours[i] = c ? AWT.col(c) : null; }
    edgePoint(side, out) {
      const u = Math.random() < 0.45 ? (Math.random() < 0.5 ? rnd(-0.05, 0.18) : rnd(0.82, 1.05)) : rnd(0, 1), p = u * F;
      return side === 0 ? [p, -out] : side === 1 ? [F + out, p] : side === 2 ? [p, F + out] : [-out, p];
    }
    newFlock(members, t0) {   // enters on one side, leaves on another, along a curve through the middle
      const a = Math.floor(rnd(0, 4)), b = (a + 1 + Math.floor(rnd(0, 3))) % 4, P0 = this.edgePoint(a, 90), P3 = this.edgePoint(b, 90);
      const mid = [rnd(280, 800), rnd(280, 800)], sw = rnd(-1, 1) * 280;
      const f = {
        P0, P3, c1: [P0[0] + (mid[0] - P0[0]) * 0.9 + sw, P0[1] + (mid[1] - P0[1]) * 0.9 - sw], c2: [P3[0] + (mid[0] - P3[0]) * 0.9 - sw, P3[1] + (mid[1] - P3[1]) * 0.9 + sw],
        t0, dur: rnd(8, 14), wa: rnd(25, 80), wf: rnd(1, 3), wp: rnd(0, TAU), members
      };
      for (const i of members) { const d = this.D[i]; d.lag = rnd(0, 4.5); d.off = [rnd(-1, 1) * 40, rnd(-1, 1) * 40]; d.fl = f; const p = this.fpos(f, -d.lag); d.x = p[0]; d.y = p[1]; d.vx = d.vy = 0; d.tr.push(null); }   // (break in the trail: the old part fades out by itself)
      return f;
    }
    fpos(f, lag) {
      let u = (this.t - f.t0 + lag) / f.dur; u = Math.max(-0.3, Math.min(1.3, u)); const e = Math.max(0, Math.min(1, u + 0.12 * Math.sin(TAU * u)));
      const B = (u2) => { const v = 1 - u2; return [v * v * v * f.P0[0] + 3 * v * v * u2 * f.c1[0] + 3 * v * u2 * u2 * f.c2[0] + u2 * u2 * u2 * f.P3[0], v * v * v * f.P0[1] + 3 * v * v * u2 * f.c1[1] + 3 * v * u2 * u2 * f.c2[1] + u2 * u2 * u2 * f.P3[1]]; };
      let p = B(e); const q = B(Math.min(1, e + 0.01)), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, w = f.wa * Math.sin(Math.PI * e) * Math.sin(TAU * f.wf * e + f.wp);
      p = [p[0] - dy / L * w, p[1] + dx / L * w];
      return p;
    }
    step(dt) {
      if (this.showK > 0) return;   // percentage moment: the streams stand still, so every dot keeps one calm place on the edge (and comes back to where it was)
      this.t += dt; const D = this.D;
      this.flocks.forEach((f, k) => { if (this.t - f.t0 > f.dur + 5.5) this.flocks[k] = this.newFlock(f.members, this.t + rnd(0, 2)); });   // flew out: comes back from another side
      const cell = 40, grid = new Map(); D.forEach((d, i) => { const key = (d.x / cell | 0) + ',' + (d.y / cell | 0); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i); });
      D.forEach((d, i) => {
        if (this.t - d.fl.t0 - d.lag < 0) { const w = this.fpos(d.fl, -d.lag); d.x = w[0] + d.off[0]; d.y = w[1] + d.off[1]; d.vx = d.vy = 0; d.wait = true; return; }   // not started yet: waits quietly outside the square (no pushing)
        d.wait = false;
        const p = this.fpos(d.fl, -d.lag), rot = 0.6 * Math.sin(this.t * 0.7 + i), ox = d.off[0] * Math.cos(rot) - d.off[1] * Math.sin(rot), oy = d.off[0] * Math.sin(rot) + d.off[1] * Math.cos(rot);
        d.vx += ((p[0] + ox - d.x) * 4 - d.vx * 2.2) * dt; d.vy += ((p[1] + oy - d.y) * 4 - d.vy * 2.2) * dt;
        let sx = 0, sy = 0; const cx = d.x / cell | 0, cy = d.y / cell | 0;   // clash: dots of other groups bounce each other aside
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of grid.get((cx + a) + ',' + (cy + b)) || []) {
          if (j === i || D[j].wait) continue; const e = D[j], dx = d.x - e.x, dy = d.y - e.y, r = Math.hypot(dx, dy); if (r > 40 || r === 0) continue;
          const kf = e.fl === d.fl ? 1 : 3.5; sx += dx / r * (40 - r) * kf; sy += dy / r * (40 - r) * kf;
        }
        d.vx += sx * 3.2 * dt; d.vy += sy * 3.2 * dt;
      });
      D.forEach((d, i) => { d.x += d.vx * dt; d.y += d.vy * dt; d.acc = (d.acc || 0) + dt; if (d.acc >= 1 / 60) { d.acc = 0; d.tr.push([d.x, d.y]); if (d.tr.length > (this.colours[i] ? 260 : 140)) d.tr.shift(); } this.lastRP[i] = [d.x, d.y]; });
    }
    frame(tl, ctx) {
      ctx.fillStyle = AWT.BG; ctx.fillRect(0, 0, F, F);
      const k = this.showK || 0, ek = smooth(k);   // percentage moment: 0 = normal streams, 1 = dots pushed to the edges and the number shown
      if (ek < 0.98) {
        ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const by = new Map(); this.D.forEach((d, i) => { const c = this.colours[i] || 'grey'; if (!by.has(c)) by.set(c, []); by.get(c).push(d); });
        for (const [c, list] of by) for (let lv = 0; lv < 4; lv++) {   // long thin trails, fading towards the end
          const grey = c === 'grey';
          ctx.strokeStyle = grey ? '#5E5E68' : AWT.vivid(c); ctx.globalAlpha = (1 - ek) * (grey ? 0.32 * (lv + 1) / 4 : 0.35 + 0.65 * (lv + 1) / 4); ctx.lineWidth = grey ? 1.3 : 2; ctx.beginPath();   // grey trails stay quiet, coloured trails are clear and saturated
          for (const d of list) {
            const tr = d.tr, n = tr.length; if (n < 2) continue; const a0 = Math.floor((n - 1) * lv / 4), a1 = Math.floor((n - 1) * (lv + 1) / 4);
            let pen = false; for (let q0 = Math.max(0, a0 - 1); q0 <= a1; q0++) { const q = tr[q0]; if (!q) { pen = false; continue; } if (pen) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); pen = true; } }
          }   // (the pieces overlap by one point: no gaps)
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      // where a dot is drawn: during the moment it glides out to a frame along the edges of the face
      const at = d => {
        if (ek <= 0) return [d.x, d.y];
        const dx = d.x - F / 2, dy = d.y - F / 2, m = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
        if (d.ring === undefined) { d.ring = rnd(445, 505); d.lagK = rnd(0, 0.35); }
        if (m >= d.ring) return [d.x, d.y];   // already at the edge (or waiting outside): stays
        const kk = smooth((k - d.lagK) / (1 - 0.35)), s2 = d.ring / m;   // each dot leaves at its own moment and glides calmly, never all at once
        return [d.x + (F / 2 + dx * s2 - d.x) * kk, d.y + (F / 2 + dy * s2 - d.y) * kk];
      };
      const g = new Map(); this.D.forEach((d, i) => { const c = this.colours[i] || d.base; if (!g.has(c)) g.set(c, []); g.get(c).push(d); });
      for (const [c, list] of [...g].sort((a, b) => isCol(a[0]) - isCol(b[0]))) for (const d of list) { const p = at(d); AWT.dot(ctx, p[0], p[1], R, c); }
      if (this.info && this.numIn > 0 && window.AW_PERCENT) AW_PERCENT.draw(ctx, this);   // the percentage on top (js/percentages.js)
    }
  }
  const makeSide = (k, n) => new Stream(n, true);   // the sides start empty and the streams come in one after another

  // ---------- the three cubes ----------
  const stage = document.getElementById('stage'), cubes = {};
  const order = ['A', 'at', 'W'];   // top to bottom
  const letterOf = {}; for (const k of KEYS) letterOf[k] = new AWLetter(window.AW_ADJUST(AW_DATA[k]));
  const sideN = (() => { const lt = KEYS.reduce((a, k) => a + letterOf[k].NR + letterOf[k].N + letterOf[k].stat.length, 0), rest = TOTAL - lt, out = []; for (let f = 0; f < 6; f++) out.push(Math.floor(rest / 6) + (f < rest % 6 ? 1 : 0)); return out; })();   // 3,000 minus the letter dots, shared over the 6 sides
  for (const k of order) {
    const wrap = document.createElement('div'); wrap.className = 'cube';
    wrap.innerHTML = `<div class="labels"><span>${LABEL[k]} · letter (top face)</span><span>${LABEL[k]} · side (bottom face)</span></div>`;
    const cv = document.createElement('canvas'); cv.width = 2 * F * SCALE; cv.height = F * SCALE; wrap.appendChild(cv); stage.appendChild(wrap);
    const letter = letterOf[k], fi = KEYS.indexOf(k) * 2;
    letter.dropStyle = 'split';
    letter.flyCol = new Array(letter.N).fill(null); letter.statCol = new Array(letter.stat.length).fill(null);
    cubes[k] = { k, cv, ctx: cv.getContext('2d'), letter, sides: [makeSide(k, sideN[fi]), makeSide(k, sideN[fi + 1])], flying: [], offs: [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = F; return c; }) };
  }

  // ---------- visitors: a sticker colours one random grey dot, on a letter or on a side ----------
  let visitors = 0, target = 0, backMode = 'same';
  function letterFree() { const out = []; for (const k of KEYS) cubes[k].letter.colours.forEach((c, i) => { if (!c) out.push([k, i]); }); return out; }
  const applied = [];   // every sticker colour that came in from the database, in order (to replay after a restart)
  function oneVisitor(animated, colour) {   // one sticker = one of the 3,000 dots gets its colour
    if (visitors >= VISITORS) return;
    visitors++;
    const col = colour || PALETTE[Math.floor(Math.random() * PALETTE.length)];
    // every grey dot has the same chance, from the first sticker on: the letter dots and the side dots of the
    // 3 bottom faces go into one pool (a side dot that a colour is already flying to doesn't count as grey).
    // The sides have more dots than the letters, so they get coloured a little more often.
    const pool = letterFree().map(([k, i]) => ({ cube: cubes[k], i, side: false }));
    for (const k of KEYS) { const sd = cubes[k].sides[0]; sd.colours.forEach((c, i) => { if (!c && !(sd.reserved && sd.reserved.has(i))) pool.push({ cube: cubes[k], i, side: true }); }); }
    if (pool.length) {
      const pick = pool[Math.floor(Math.random() * pool.length)], cube = pick.cube;
      if (!pick.side) cube.letter.setColour(pick.i, col);
      else {
        // the picked dot is kept even when its flock is off screen right now: so every flock of the face gets a chance
        // in proportion to its grey dots, and colours that arrive together don't all end up in the same flock
        const s = 0, side = cube.sides[s], tgt = pick.i;
        if (animated) {   // the colour travels from a letter dot over the edge of the cube onto the side
          const L = cube.letter, li = Math.floor(Math.random() * L.NR), src = (L.lastRP || L.R)[li];
          const bx = s === 0 || backMode === 'same' ? src[0] : F - src[0], by = s === 1 && backMode === 'rotate' ? F - src[1] : src[1];   // from the back: the turned letter
          cube.flying.push({ src: [bx + (s === 0 ? 0 : 2 * F), by], tgt, s, col, t0: performance.now(), dur: rnd(2.2, 3.4) * 1000, bend: rnd(-0.35, 0.35), tr: [] });
          (side.reserved = side.reserved || new Set()).add(tgt);
        } else side.setColour(tgt, col);
      }
    }
    decor();
  }
  function decor() {
    for (const k of KEYS) { const L = cubes[k].letter, n = L.colours.filter(Boolean).length; L.colourSoft = 1 - 0.45 * smooth(n / Math.max(1, L.NR)); }   // many coloured dots: their routes get a little lighter, so they never pile up into a heavy knot
    // (the flying and edge dots stay grey: only real stickers colour a dot, 1 sticker = 1 dot)
  }
  function addSticker(colour, animated) {   // a new row in the database: one dot takes the sticker's colour
    applied.push(colour); oneVisitor(animated, colour); target = visitors; ui();
  }
  function removeSticker(colour) {   // a count went down in the database: one dot of that colour turns grey again (the last place it fills first: sides, then letters)
    const h = AWT.col(colour), same = c => c && c.toUpperCase() === String(h).toUpperCase();
    const ai = applied.map(same).lastIndexOf(true); if (ai >= 0) applied.splice(ai, 1);
    let done = false;
    for (const k of KEYS) {   // a dot still on its way to a side: it simply does not arrive
      const c = cubes[k], fi = c.flying.findIndex(fl => same(fl.col));
      if (fi >= 0) { const fl = c.flying.splice(fi, 1)[0], sd = c.sides[fl.s]; if (sd.reserved) sd.reserved.delete(fl.tgt); done = true; break; }
    }
    if (!done) {
      const spots = [];
      for (const k of KEYS) cubes[k].sides.forEach(sd => sd.colours.forEach((c, i) => { if (same(c)) spots.push(() => sd.setColour(i, null)); }));
      if (!spots.length) for (const k of KEYS) { const L = cubes[k].letter; L.colours.forEach((c, i) => { if (same(c)) spots.push(() => L.setColour(i, null)); }); }
      if (spots.length) { spots[Math.floor(Math.random() * spots.length)](); done = true; }
    }
    if (done) visitors = Math.max(0, visitors - 1);
    decor(); target = visitors; ui();
  }
  function reset() {
    visitors = 0; target = 0;
    for (const k of KEYS) { const c = cubes[k]; c.letter.colours.fill(null); c.sides = [makeSide(k, sideN[KEYS.indexOf(k) * 2]), makeSide(k, sideN[KEYS.indexOf(k) * 2 + 1])]; c.letter.flyCol.fill(null); c.letter.statCol.fill(null); c.flying = []; }
  }

  // ---------- drawing ----------
  let t0 = performance.now(), last = performance.now(), tick = 0;
  const letterTime = () => (performance.now() - t0) / 1000 - AW_DATA.A.L;   // the letters start already built ('Start the morning again' shows the build-up)
  const L0 = AW_DATA.A.L;
  function frame() {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; tick++;
    const tl = (now - t0) / 1000 - L0;   // letters: build-up from zero, then the endless loop (same as the game)
    autoMoment(); if (window.AW_PERCENT) AW_PERCENT.tick();   // percentage moment: js/percentages.js
    for (const k of KEYS) {
      const c = cubes[k], ctx = c.ctx;
      const ci = KEYS.indexOf(k), faces = [c.letter, c.sides[0]];   // only the faces the diamond uses
      c.sides.forEach(sd => sd.step(dt));
      faces.forEach((L, n) => { if ((tick + ci + n) % (n ? 2 : 3) === 0) L.frame(tl, c.offs[n].getContext('2d')); });   // letters every 3rd frame, sides every 2nd (9 animations at once)
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.drawImage(c.offs[0], 0, 0); ctx.drawImage(c.offs[1], F, 0);   // only the faces the diamond uses: letter, side
      // travelling colours: from the letter over the edge onto the side, then they colour a grey dot there
      c.flying = c.flying.filter(fl => {
        const u = Math.min(1, (now - fl.t0) / fl.dur), e = 1 - Math.pow(1 - u, 2.2);
        const sd = c.sides[fl.s], tp = (sd.lastRP || sd.R)[fl.tgt], ox = fl.s === 0 ? F : 3 * F, P0 = fl.src;
        // the target dot may be off the face (its flock is outside): then the colour flies to the nearest point on the
        // face's edge, where that dot will come in, and stays inside the side face instead of flying over the letter
        const P3 = [ox + Math.max(R, Math.min(F - R, tp[0])), Math.max(R, Math.min(F - R, tp[1]))];
        const dx = P3[0] - P0[0], dy = P3[1] - P0[1], c1 = [P0[0] + dx * 0.3 - dy * fl.bend, P0[1] + dy * 0.3 + dx * fl.bend], c2 = [P0[0] + dx * 0.75, P0[1] + dy * 0.75];
        const v = 1 - e, x = v * v * v * P0[0] + 3 * v * v * e * c1[0] + 3 * v * e * e * c2[0] + e * e * e * P3[0], y = v * v * v * P0[1] + 3 * v * v * e * c1[1] + 3 * v * e * e * c2[1] + e * e * e * P3[1];
        fl.tr.push([x, y]); if (fl.tr.length > 30) fl.tr.shift();
        if (fl.s === 0) {
          ctx.strokeStyle = AWT.vivid(fl.col); ctx.lineWidth = 2.4; ctx.globalAlpha = 0.85; ctx.beginPath(); fl.tr.forEach((q, n) => n ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
          ctx.globalAlpha = 1; AWT.dot(ctx, x, y, R, fl.col);
        }   // flights to the unused side are not drawn
        if (u >= 1) { const sd = c.sides[fl.s]; sd.setColour(fl.tgt, fl.col); if (sd.reserved) sd.reserved.delete(fl.tgt); return false; }
        return true;
      });
      ctx.fillStyle = '#000'; for (let f = 1; f < 2; f++) ctx.fillRect(f * F - 3, 0, 6, F);   // the corners of the cube
    }
    requestAnimationFrame(frame);
  }

  // ---------- moment: every 1.5 min the letters split apart, A, @, W just after each other ----------
  const AUTO_EVERY = 90, STAGGER = { A: 0, at: 0.25, W: 0.5 };
  let nextAuto = AUTO_EVERY;
  function play() {
    const t = letterTime(); if (t <= 0) return;
    for (const k of KEYS) {
      const c = cubes[k];
      const L = c.letter; L.events = (L.events || []).filter(e => t - e.t0 < 80); L.events.push({ type: 'drop', t0: t + STAGGER[k] });
    }   // only the letters
    nextAuto = t + AUTO_EVERY;
  }
  function autoMoment() {
    const t = letterTime(); if (t < 0) { nextAuto = AUTO_EVERY; return; }
    if (t >= nextAuto) play();
  }

  // ---------- panel ----------
  function ui() {
    document.getElementById('vcount').textContent = visitors.toLocaleString('en');
    let lt = 0, lc = 0, st = 0, sc = 0, ft = 0, fc = 0;
    for (const k of KEYS) { const c = cubes[k]; lt += c.letter.NR; lc += c.letter.colours.filter(Boolean).length; const tn = letterTime(); for (const sd of c.sides) { st += sd.NR; sc += sd.colours.filter(Boolean).length; } const Lt = c.letter; ft += Lt.flyCol.length + Lt.statCol.length; fc += Lt.flyCol.filter(Boolean).length + Lt.statCol.filter(Boolean).length; }
    document.getElementById('stat').innerHTML = `<div><span>Letter dots coloured</span><span>${lc} / ${lt}</span></div><div><span>Side dots (6 sides, there from the start)</span><span>${st}</span></div><div><span>Side dots coloured</span><span>${sc}</span></div><div><span>Flying + edge dots of the letters coloured</span><span>${fc} / ${ft}</span></div>`;
  }
  document.getElementById('restart').onclick = () => { reset(); for (const c of applied) oneVisitor(false, c); target = visitors; t0 = performance.now(); nextAuto = AUTO_EVERY; for (const k of KEYS) cubes[k].letter.events = []; ui(); };   // build-up again, the colours from the database stay
  setInterval(ui, 500);
  AWT.setBoost(true);   // brighter colours for the LED panels (lines and numbers)
  window.AW_TOTEM = { cubes, applied, KEYS, F, addSticker, removeSticker, playMoment: () => play() };   // (js/percentages.js uses cubes, applied, KEYS and F)
  ui(); requestAnimationFrame(frame);
})();
