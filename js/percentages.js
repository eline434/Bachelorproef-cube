// ===== Percentages on the 3 bottom faces of the diamond cube =====
// Every PCT.every seconds the side dots glide to the edges (totem.js: Stream.showK) and the bottom faces show
// the share of one sticker colour, in Helvetica Bold. The colours take turns, always in the same order.
// Loaded after totem.js: it uses window.AW_TOTEM (cubes, applied, KEYS, F); totem.js calls AW_PERCENT.tick() every frame
// and AW_PERCENT.draw(ctx, side) when a bottom face is drawn.
(function () {
  const T = window.AW_TOTEM; if (!T) return;
  const { cubes, applied, KEYS, F } = T;

  // the percentage of one group, in the middle of a bottom face (turned so it reads upright on the cube):
  // only the number, in Helvetica Bold and in the colour of the group - the colour says which group it is.
  // 2 styles: counter and outline.
  const NUM = { size: 430, pct: 0.42, track: 0.012 };   // a little open letter spacing: the digits never touch
  let numStyle = 'outline';   // fixed: the number draws itself as an outline
  const HELV = w => `700 ${w}px "Helvetica Neue", Helvetica, Arial, sans-serif`;   // the same font as the letters (colour-app.js)
  function helveticaInUse() {   // which font the percentages really use (Helvetica and Arial have the same widths, so the shapes are compared)
    const cv = document.createElement('canvas'); cv.width = 420; cv.height = 90; const c = cv.getContext('2d');
    const sig = f => { c.clearRect(0, 0, 420, 90); c.font = `700 70px ${f}`; c.fillStyle = '#000'; c.fillText('R1G7a%', 4, 72); const d = c.getImageData(0, 0, 420, 90).data; let h = 0; for (let i = 3; i < d.length; i += 16) h = (h * 31 + d[i]) | 0; return h; };
    const arial = sig('Arial'), mono = sig('monospace');
    const sys = sig('"Helvetica Neue", monospace'), sys2 = sig('Helvetica, monospace');
    if ((sys !== mono && sys !== arial) || (sys2 !== mono && sys2 !== arial)) return 'Helvetica Bold';
    return 'Arial (Helvetica not found on this computer)';
  }
  const clamp01 = v => Math.max(0, Math.min(1, v)), eOut = v => 1 - Math.pow(1 - clamp01(v), 3), eInOut = v => { v = clamp01(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
  function layout(ctx, text) {   // where the number and the small % go, centred on the face
    ctx.font = HELV(NUM.size); if (ctx.letterSpacing !== undefined) ctx.letterSpacing = NUM.size * NUM.track + 'px';
    const full = ctx.measureText(text).width;
    ctx.font = HELV(Math.round(NUM.size * NUM.pct)); if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px';
    const wp = ctx.measureText('%').width, gap = NUM.size * 0.03, x0 = -(full + gap + wp) / 2, cap = NUM.size * 0.72, base = cap / 2;
    return { full, x0, base, cap, px: x0 + full + gap, py: base - cap + NUM.size * NUM.pct * 0.72 };
  }
  function drawPercent(ctx, info, reveal, count, turn) {
    if (reveal <= 0.001) return;
    const final = String(info.pct), col = AWT.vivid(info.hex);
    ctx.save(); ctx.translate(F / 2, F / 2); ctx.rotate(turn); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const L = layout(ctx, final), big = HELV(NUM.size), small = HELV(Math.round(NUM.size * NUM.pct));
    const ls = v => { if (ctx.letterSpacing !== undefined) ctx.letterSpacing = v + 'px'; };
    const pctSign = (dy = 0) => { ctx.font = small; ls(0); ctx.fillText('%', L.px, L.py + dy); };
    if (numStyle === 'counter') {   // rises out of a line while it counts up, sinks back at the end
      const value = String(Math.round(info.pct * count)), lift = (1 - reveal) * L.cap * 0.35;
      ctx.beginPath(); ctx.rect(-F / 2, L.base - (L.cap + 40) * reveal, F, (L.cap + 40) * reveal + 4); ctx.clip();
      ctx.font = big; ls(NUM.size * NUM.track); ctx.fillText(value, L.x0 + L.full - ctx.measureText(value).width, L.base + lift);
      pctSign(lift);
    } else {   // outline: the contour draws itself, then the inside fills from left to right
      const draw = clamp01(reveal / 0.6), fill = clamp01((reveal - 0.55) / 0.45);
      ctx.lineWidth = 5; ctx.setLineDash([2400, 2400]); ctx.lineDashOffset = 2400 * (1 - eInOut(draw));
      ctx.font = big; ls(NUM.size * NUM.track); ctx.strokeText(final, L.x0, L.base); ctx.font = small; ls(0); ctx.strokeText('%', L.px, L.py);
      ctx.setLineDash([]);
      if (fill > 0) { ctx.beginPath(); ctx.rect(L.x0 - 20, -F / 2, (L.px - L.x0 + NUM.size * NUM.pct + 40) * eInOut(fill), F); ctx.clip(); ctx.font = big; ls(NUM.size * NUM.track); ctx.fillText(final, L.x0, L.base); pctSign(); }
    }
    ctx.restore();
  }

  // ---------- percentage moment on the 3 bottom faces ----------
  // Every PCT.every seconds the flocking dots glide out to the edges of the bottom faces and stop there for a moment,
  // and all 3 faces show the percentage of ONE colour (readable from every side). The next time it is the next colour,
  // always in the same order (the order of the colours table), and then around again.
  // The colours come from the colours table in Supabase (AWT.GROUPS, filled by colour-app.js);
  // the counts are the sticker rows that came in from the dots table (applied).
  const PCT = { every: 40, out: 2.6, hold: 7, back: 2.8, stagger: 0.35 };   // every: seconds from one colour to the next
  const TURN = { A: Math.PI / 4, at: Math.PI / 4, W: -Math.PI / 4 };   // turns the number upright on each bottom face of the diamond
  let pctMode = 'loop', pctStart = null, pctNext = 40, lastHex = null;   // lastHex: the colour shown last time (the loop goes on from there)
  let c0 = performance.now();   // the clock of the percentages: starts with the page, again at 'Start the morning again'
  const pctClock = () => (performance.now() - c0) / 1000;
  function groupCounts() { const n = AWT.GROUPS.map(() => 0); for (const c of applied) { const g = AWT.GROUPS.indexOf(AWT.group(c)); if (g >= 0) n[g]++; } return n; }
  function startPercent() {
    // the share of a colour = its stickers / ALL stickers so far (a sticker whose colour fits no group still counts in the total)
    const G = AWT.GROUPS, n = groupCounts(), total = applied.length;
    if (!total || !G.length) { pctNext = pctClock() + 10; return; }
    const from = lastHex ? G.findIndex(g => g.hex === lastHex) + 1 : 0;   // the next colour after the last one (a removed colour: start at the beginning)
    let i = -1; for (let j = 0; j < G.length; j++) { const c = (from + j) % G.length; if (n[c] > 0) { i = c; break; } }   // colours without stickers yet are skipped
    if (i < 0) { pctNext = pctClock() + 10; return; }
    const g = G[i], pct = Math.round(100 * n[i] / total);
    KEYS.forEach(k => { const sd = cubes[k].sides[0]; sd.info = { hex: g.hex, name: g.short, pct, sub: n[i] + ' of ' + total + ' dots today' }; sd.turn = TURN[k]; });
    lastHex = g.hex; pctStart = pctClock(); pctNext = pctStart + PCT.every;
  }
  function percentMoment() {
    if (pctMode === 'off') { KEYS.forEach(k => { cubes[k].sides[0].showK = 0; cubes[k].sides[0].numIn = 0; }); return; }
    const t = pctClock(); if (pctStart === null && t >= pctNext) startPercent();
    if (pctStart === null) return;
    const len = PCT.out + PCT.hold + PCT.back; let done = true;
    KEYS.forEach((k, f) => {
      const u = t - pctStart - f * PCT.stagger, sd = cubes[k].sides[0];
      if (!sd.info) { sd.showK = 0; sd.numIn = 0; return; }   // no group for this face this time
      sd.showK = u <= 0 ? 0 : u < PCT.out ? u / PCT.out : u < PCT.out + PCT.hold ? 1 : u < len ? 1 - (u - PCT.out - PCT.hold) / PCT.back : 0;
      const easeOut = v => 1 - Math.pow(1 - Math.max(0, Math.min(1, v)), 3), easeIn = v => Math.pow(Math.max(0, Math.min(1, v)), 2.2);
      const inAt = PCT.out * 0.6, outAt = PCT.out + PCT.hold;   // the number rises while the dots finish moving out, and sinks just before they come back
      const inDur = numStyle === 'outline' ? 2.8 : 0.9, outDur = numStyle === 'outline' ? 1.2 : 0.6;   // the outline draws itself slowly
      sd.numIn = u < inAt ? 0 : u < outAt - outDur ? (numStyle === 'outline' ? clamp01((u - inAt) / inDur) : easeOut((u - inAt) / inDur)) : 1 - easeIn((u - outAt + outDur) / outDur);
      sd.numCount = easeOut((u - inAt) / 1.3);
      if (u < len) done = false;
    });
    if (done) pctStart = null;
  }
  (function pctPanel() {   // the cube's settings are fixed: one colour at a time, in a loop · Helvetica Bold · Outline numbers · Brighter for LED
    pctMode = 'loop'; numStyle = 'outline';
    const aside = document.querySelector('aside'), el = document.createElement('div');
    el.innerHTML = `<h2>Percentages on the bottom faces</h2>
          <div class="hint">One colour at a time, in a loop · Helvetica Bold · Outline · Brighter for LED</div>
          <div class="row" style="margin-top:8px"><button id="pNow">Show now</button></div>
          <div class="hint" id="pFont" style="margin-top:6px"></div>
          <div class="hint" style="margin-top:6px">Every ${PCT.every} s the dots of the 3 bottom faces glide to the edges and stop for ${PCT.hold} s, and the faces show the share of the next colour (always in the same order).</div>`;
    aside.insertBefore(el, aside.lastElementChild);
    const showFont = () => { el.querySelector('#pFont').textContent = 'Number font: ' + helveticaInUse(); };
    showFont(); try { document.fonts.ready.then(showFont); } catch (e) { }
    el.querySelector('#pNow').onclick = () => { pctStart = null; startPercent(); };
  })();

  // 'Start the morning again': the loop starts again from the first colour
  document.getElementById('restart').addEventListener('click', () => { c0 = performance.now(); pctStart = null; pctNext = PCT.every; lastHex = null; });

  window.AW_PERCENT = {
    tick: percentMoment,                                                                            // every frame (totem.js)
    draw: (ctx, sd) => drawPercent(ctx, sd.info, sd.numIn, sd.numCount ?? 1, sd.turn || 0),       // on a bottom face (totem.js, Stream.frame)
    show: () => { pctStart = null; startPercent(); }                                                // the next colour now (also the 'Show now' button)
  };
})();
