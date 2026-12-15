    // Small app: choose a colour -> one (random, still black) dot of the letter takes it and keeps it.
    (function () {
      const S = 1080, KEYS = ['A', 'at', 'W'], LABEL = { A: 'A', at: '@', W: 'W' }, STORE = 'aw_dot_colours_v1_ae13';
      const PALETTE = AWT.PALETTE;   // the app colours
      let t0 = performance.now();
      // game look: letter slightly bigger (around its own centre), fewer dots, all dots the same size, overlapping only partly. Routes are bent along so the motion keeps its shape.
      const LETTER_SCALE = 1.1, DOT_R = 13;   // every dot (letter, flying, piles) has the same radius
      const MIN_GAP = 31;           // spacing of the dots in the letter (px, original size): higher = fewer dots
      const INSIDE = { A: 10, at: 10, W: 14 };   // how wide the letter shape is taken around the original dots (W a bit wider: its thin stroke gets fuller)
      const BLACK_SHARE = 0.7;     // share of the letter dots that is black (the rest are greys); a black dot still never touches more than one other black dot
      const FLY_BLACK = 0.4;       // share of the dots at the sides (edge dots + flying dots) that is black; at most two black dots together there, never a clump
      const LINES_OFF = 0.3;       // share of the time a line between two letter dots is switched off (randomly, fading)
      const FLY_KEEP = 0.4;        // (was 0.55: less crowded)
      const STAT_KEEP = 0.65;      // share of the edge dots of the letter faces that is kept       // share of the flying dots that is kept
      const WOBBLE = 1.4;          // how much the letter dots float (1 = like the original animation)
      const GREY_LINES = 1 / 2;    // share of the not-coloured dots that draw grey lines (routes, trails, mesh) - calmer build-up
      const GREY_ROUTE_FADE = 5;   // seconds a grey route into the letter takes to fade out after its dot lands
      const GREY_FADE = 0.4;       // grey lines disappear quicker (1 = like before)
      const COLOUR_LINES = 1;      // share of the coloured dots that draw their lines in their colour (the others keep grey lines)
      const COLOUR_THREADS = 0;     // how many longer coloured threads such a dot reaches out with
      const AUTO_EVERY = 90;        // a moment (explosion, fall away, ...) plays every 1.5 min - which one is chosen in the panel
      const AUTO_FIRST = 90;        // the first one 1.5 min after the letters are built
      const EXPLODE = { out: 1.4, hold: 1.2, back: 4.5, dist: 420 };   // seconds out / floating / back, and how far the dots fly (px)
      const DRIFT = 5;             // every letter dot also circles a little around its place (px), so none ever stands still
      const TAIL = { A: [[752, 852], [778, 859], [805, 858], [830, 850], [850, 838]] };   // bottom-right tail of the A: comes out of the side of the leg (where it is in the original) and curves up, like the curl of the left leg
      const SWAP = 0.7;            // share of the letter dots that change places with another dot for a while, then come back
      const AWAY = 0.22;           // share of the letter dots that sometimes fly back to the corners and return (letter gets a bit unclear)
      // letter shapes from a font: the dots fill A, @ and W as this font draws them (false = the shape of the original animation)
      const USE_FONT = true;
      const font = sz => `700 ${sz}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      const GLYPH = { A: 'A', at: '@', W: 'W' };
      // draws the character on a hidden canvas and fits it into the box (x0, y0)-(x1, y1); returns inside(x, y)
      function glyphMask(slug, x0, y0, x1, y1) {
        const SZ = 800, W = 1400, H = 1200, c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.font = font(SZ); g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; g.fillText(GLYPH[slug], 200, 950);
        const px = g.getImageData(0, 0, W, H).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && px[(y * W + x) * 4 + 3] > 127;
        let gx0 = W, gy0 = H, gx1 = 0, gy1 = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 127) { gx0 = Math.min(gx0, x); gy0 = Math.min(gy0, y); gx1 = Math.max(gx1, x); gy1 = Math.max(gy1, y); }
        const s = Math.min((x1 - x0) / (gx1 - gx0), (y1 - y0) / (gy1 - gy0));   // keep the font's proportions, centred in the box
        const ox = (x0 + x1) / 2 - s * (gx0 + gx1) / 2, oy = (y0 + y1) / 2 - s * (gy0 + gy1) / 2;
        return (x, y) => on(Math.round((x - ox) / s), Math.round((y - oy) / s));
      }
      function adjust(D0) {
        const D = JSON.parse(JSON.stringify(D0)); let cx = 0, cy = 0;
        // organic, even letter: the dots spread over the letter shape like a relaxed honeycomb (centroidal Voronoi):
        // the same distance between neighbours everywhere -> no holes, no clumps, thin strokes covered too.
        // Each place takes over the flight of the nearest original dot.
        const R0 = D.R, IN = INSIDE[D.slug] ?? 10, cell = 16, buck = new Map();
        for (const q of R0) { const k = Math.floor(q[0] / cell) + ',' + Math.floor(q[1] / cell); if (!buck.has(k)) buck.set(k, []); buck.get(k).push(q); }
        const nearOrig = (x, y) => {
          let bd = 1e9; const cx0 = Math.floor(x / cell), cy0 = Math.floor(y / cell);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of buck.get((cx0 + i) + ',' + (cy0 + j)) || []) bd = Math.min(bd, (q[0] - x) ** 2 + (q[1] - y) ** 2); return Math.sqrt(bd);
        };
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of R0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        const cand = [];
        if (USE_FONT && GLYPH[D.slug]) { const inside = glyphMask(D.slug, x0, y0, x1, y1); for (let y = y0; y <= y1; y += 4) for (let x = x0; x <= x1; x += 4) if (inside(x, y)) cand.push([x, y]); }
        else for (let y = y0 - IN; y <= y1 + IN; y += 4) for (let x = x0 - IN; x <= x1 + IN; x += 4) if (nearOrig(x, y) < IN && !(TAIL[D.slug] && x > TAIL[D.slug][0][0] + 8 && y > TAIL[D.slug][0][1] - 25)) cand.push([x, y]);   // the tail is placed by hand below
        const N = Math.min(R0.length, Math.round(cand.length * 16 / (0.866 * MIN_GAP * MIN_GAP)));   // (never more places than original dots: each place takes over one dot's flight)
        let sites = []; const sh = cand.slice().sort(() => Math.random() - 0.5);
        for (const c of sh) { if (sites.length >= N) break; if (sites.every(q => (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 >= (0.85 * MIN_GAP) ** 2)) sites.push(c.slice()); }
        for (const c of sh) { if (sites.length >= N) break; sites.push(c.slice()); }
        for (let it = 0; it < 24; it++) {                       // relax: every dot moves to the middle of its own area
          const sb = new Map(), sc = MIN_GAP;
          sites.forEach((q, i) => { const k = Math.floor(q[0] / sc) + ',' + Math.floor(q[1] / sc); if (!sb.has(k)) sb.set(k, []); sb.get(k).push(i); });
          const sx = new Float64Array(sites.length), sy = new Float64Array(sites.length), sn = new Float64Array(sites.length);
          for (const c of cand) {
            let best = -1, bd = 1e18; const cx0 = Math.floor(c[0] / sc), cy0 = Math.floor(c[1] / sc);
            for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const s of sb.get((cx0 + i) + ',' + (cy0 + j)) || []) { const d = (sites[s][0] - c[0]) ** 2 + (sites[s][1] - c[1]) ** 2; if (d < bd) { bd = d; best = s; } }
            if (best >= 0) { sx[best] += c[0]; sy[best] += c[1]; sn[best]++; }
          }
          sites = sites.map((q, i) => sn[i] ? [sx[i] / sn[i], sy[i] / sn[i]] : q);
        }
        if (TAIL[D.slug] && !USE_FONT) {                                  // the tail: dots evenly along a soft curve, so it reads as one clean stroke
          const T = TAIL[D.slug], step = 0.95 * MIN_GAP; let carry = 0;
          for (let k = 0; k + 1 < T.length; k++) {
            const a = T[k], b = T[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            for (let u = carry; u <= len; u += step) {
              const q = [a[0] + (b[0] - a[0]) * u / len, a[1] + (b[1] - a[1]) * u / len];
              if (sites.every(g => Math.hypot(g[0] - q[0], g[1] - q[1]) > 0.8 * MIN_GAP)) sites.push(q); carry = u + step - len;
            }
          }
        }
        const used = new Set(), keep = [], pos = [];
        for (const g of sites) {
          let best = -1, bd = 1e18; R0.forEach((q, i) => { if (used.has(i)) return; const d = (q[0] - g[0]) ** 2 + (q[1] - g[1]) ** 2; if (d < bd) { bd = d; best = i; } });
          if (best < 0) continue; used.add(best); keep.push(best); pos.push(g);
        }
        for (const key of ['R', 'r_ro', 'r_k1', 'r_k2', 'r_th', 'r_size', 'r_dc', 'r_dir', 'r_land', 'r_fly', 'r_src', 'r_c1', 'r_c2', 'r_n', 'r_L', 'r_sA', 'r_sP'])
          D[key] = keep.map(i => D[key][i]);
        D.R.forEach((p, k) => {
          const d = [pos[k][0] - p[0], pos[k][1] - p[1]];          // move to its place, bend its flight along
          D.r_c1[k] = [D.r_c1[k][0] + d[0] * 0.28, D.r_c1[k][1] + d[1] * 0.28]; D.r_c2[k] = [D.r_c2[k][0] + d[0] * 0.7, D.r_c2[k][1] + d[1] * 0.7]; D.R[k] = pos[k];
        });
        const seen = new Set(), R = D.R;          // reconnect the mesh: each dot to its 3 nearest neighbours
        for (let i = 0; i < R.length; i++) {
          const near = R.map((q, j) => [Math.hypot(q[0] - R[i][0], q[1] - R[i][1]), j]).filter(([d, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 3);
          for (const [d, j] of near) if (d < 2.2 * MIN_GAP) seen.add(Math.min(i, j) + ',' + Math.max(i, j));
        }
        D.edges = [...seen].map(k => k.split(',').map(Number));
        D.NR = R.length;
        // fewer flying dots (every dot keeps its own route and timing)
        const fk = []; for (let i = 0; i < D.N; i++) if (((i * 0.6180339887) % 1) < FLY_KEEP) fk.push(i);
        for (const key of ['Hm', 'T', 'phi', 'ARR', 'DEP', 'REST', 'A0', 'ac1', 'ac2', 'an', 'aL', 'dc1', 'dc2', 'dn', 'dL', 'sA', 'sM', 'sP', 'ro', 'k1', 'k2', 'th', 'size', 'tone', 'v_app'])
          D[key] = fk.map(i => D[key][i]);
        D.N = fk.length;
        // fewer dots along the edges of the letter faces (less crowded)
        const sk = []; for (let i = 0; i < D.stat.length; i++) if (((i * 0.7548776662) % 1) < STAT_KEEP) sk.push(i);
        D.stat = sk.map(i => D.stat[i]); D.s_app = sk.map(i => D.s_app[i]);
        for (const [x, y] of D.R) { cx += x; cy += y; } cx /= D.R.length; cy /= D.R.length;
        const sc = p => [cx + (p[0] - cx) * LETTER_SCALE, cy + (p[1] - cy) * LETTER_SCALE];
        const shift = (c, d, w) => [c[0] + d[0] * w, c[1] + d[1] * w];
        D.R.forEach((p, i) => {
          const q = sc(p), d = [q[0] - p[0], q[1] - p[1]];
          D.r_c1[i] = shift(D.r_c1[i], d, 0.28); D.r_c2[i] = shift(D.r_c2[i], d, 0.7); D.R[i] = q;
        });
        D.T.forEach((p, i) => {
          const q = sc(p), d = [q[0] - p[0], q[1] - p[1]];
          D.ac1[i] = shift(D.ac1[i], d, 0.28); D.ac2[i] = shift(D.ac2[i], d, 0.7);      // pile -> letter
          D.dc1[i] = shift(D.dc1[i], d, 0.72); D.dc2[i] = shift(D.dc2[i], d, 0.3);      // letter -> pile
          D.T[i] = q;
        });
        // same size everywhere, calmer wobble so neighbours hardly touch
        D.r_size = D.r_size.map(() => DOT_R); D.size = D.size.map(() => DOT_R); D.pileR = DOT_R;
        D.r_ro = D.r_ro.map(r => r * WOBBLE); D.r_amp = 3.0 * WOBBLE;      // letter dots keep moving gently
        D.drift = D.R.map(() => [DRIFT * (0.75 + Math.random() * 0.5), 1 / (3 + Math.random() * 2), Math.random() * 6.283, Math.random() < 0.5 ? -1 : 1]);   // [radius, turns per second, start, direction]
        // flying dots come to rest half over a letter dot: they overlap it, but never cover it completely
        const load = new Array(D.R.length).fill(0);   // each letter dot gets about the same number of resting flying dots (no clumps)
        D.tIdx = []; D.T = D.T.map((p, i) => {
          let best = 0, bd = 1e9; D.R.forEach((q, j) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + load[j] * 9000; if (d < bd) { bd = d; best = j; } }); load[best]++; D.tIdx[i] = best;
          return D.R[best].slice();
        });   // a resting flying dot sits exactly behind a letter dot: nothing piles on top
        D.ro = D.ro.map(() => 0); D.lettersOnTop = true;
        // tones: the letter is a mix of black and greys, and a black dot never gets more than one black neighbour (no black blobs)
        const GREYS = ['#555558', '#7d7d80', '#a6a6a9'], blackOf = [];
        D.R.forEach((p, i) => {
          const nb = blackOf.filter((b, j) => b && Math.hypot(D.R[j][0] - p[0], D.R[j][1] - p[1]) < 1.3 * MIN_GAP).length;
          blackOf.push(nb < 2 && Math.random() < Math.min(1, BLACK_SHARE / 0.75));   // a bit higher chance, because some are blocked
        });
        D.rTone = blackOf.map(b => b ? null : GREYS[Math.floor(Math.random() * GREYS.length)]).map(c => c || 'rgb(20.4,20.4,22.95)');
        // dots at the sides (the edge dots and the flying dots waiting there): black and greys mixed, and a black dot there
        // has at most one other black dot next to it (no black rows or clumps along the sides)
        const side = [...D.stat.map((p, i) => ['s', i, p]), ...D.Hm.map((p, i) => ['f', i, p])].sort(() => Math.random() - 0.5), sideBlack = [];
        const GV = [0.35, 0.55, 0.72], gi = () => Math.floor(Math.random() * 3);
        D.statTone = D.stat.map(() => null);
        for (const [kind, i, p] of side) {
          const near = sideBlack.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3.1 * DOT_R);   // black dots close by
          const black = near.length < 2 && near.every(q => q.n < 1) && Math.random() < Math.min(1, FLY_BLACK / 0.6);   // at most a pair, never a clump
          if (black) { near.forEach(q => q.n++); const q = p.slice(); q.n = near.length; sideBlack.push(q); }
          if (kind === 's') D.statTone[i] = black ? 'rgb(20.4,20.4,22.95)' : GREYS[gi()];
          else D.tone[i] = black ? 0.08 : GV[gi()];
        }
        // 70 % of the letter dots change places: in pairs, each dot glides to its partner's place (a few dots away),
        // stays there a while and glides back - every 40 s at its own moment, so the letter keeps changing but stays full
        const free = D.R.map((p, i) => i).filter(() => Math.random() < SWAP).sort(() => Math.random() - 0.5), taken = new Set();
        D.swap = D.R.map(() => 0);
        for (const i of free) {
          if (taken.has(i)) continue;
          const cand = free.filter(j => j !== i && !taken.has(j)).map(j => [Math.hypot(D.R[j][0] - D.R[i][0], D.R[j][1] - D.R[i][1]), j]).filter(([d]) => d > 1.8 * MIN_GAP && d < 5.5 * MIN_GAP);
          if (!cand.length) continue;
          const j = cand[Math.floor(Math.random() * cand.length)][1]; taken.add(i); taken.add(j);
          const f1 = Math.random(), dur = 2.5 + Math.random() * 2, stay = 6 + Math.random() * 10, bend = 0.15 + Math.random() * 0.2;
          D.swap[i] = [j, f1, dur, stay, bend]; D.swap[j] = [i, f1, dur, stay, -bend];
        }
        // some letter dots go back to the corners for a few seconds (each one at its own moment of the 40 s loop), then return
        const corners = D.Hm.filter(([x, y]) => (x < 260 || x > 820) && (y < 260 || y > 820));
        D.excursion = D.R.map((p, i) => Math.random() < AWAY ? [Math.random(), 5 + Math.random() * 5, ...(corners[Math.floor(Math.random() * corners.length)] || [40, 40]), (0.15 + Math.random() * 0.3) * (Math.random() < 0.5 ? -1 : 1)] : 0);
        D.edgeMax = 1.9 * MIN_GAP * LETTER_SCALE; D.linesOff = LINES_OFF; D.greyKeep = GREY_LINES; D.greyFade = GREY_FADE; D.greyRouteFade = GREY_ROUTE_FADE; D.explodeCfg = EXPLODE; D.events = [];
        D.colourLines = COLOUR_LINES; D.colourThreads = COLOUR_THREADS;   // share of the coloured dots whose lines and trails get their colour (thick, well visible)
        D.trailN = 36; D.trailDt = 0.0225; D.maxSeg = 45;   // smooth trails, and never a long straight piece
        // build-up: the edge dots appear one by one (spread over 30 s) instead of many at once, and fade in softly
        const order = D.s_app.map((v, i) => i).sort(() => Math.random() - 0.5);
        order.forEach((i, k) => { D.s_app[i] = -D.L + 0.5 + k * (30 / order.length); }); D.sFade = 1.2;
        // flying dots fade in at a random moment while they wait at the edge, not all together with their group
        D.v_app = D.v_app.map((v, i) => {
          const tl = (((D.A0[i] - D.phi[i]) % 1) + 1) % 1 * D.L - D.L;
          return Math.max(-D.L + 0.3, Math.min(tl - 1.0, tl - 4 * (0.3 + 0.7 * ((i * 0.754877666) % 1))));
        }); D.vFade = 1.0;
        return D;
      }
      window.AW_ADJUST = adjust;   // the totem preview reuses the same letters

      // ---- database: every new row in the Supabase table 'dots' colours one dot with the colour of that sticker ----
      // columns: id, created_at, session_id, sticker_id, color, x, y. On opening the page all rows so far are applied at once,
      // after that the table is checked every POLL seconds and each new row arrives as a travelling, animated dot.
      // The exact colour comes from the colours table (columns: id, color, hex, category, count): 'purple' -> '#7A5CFF'.
      const POLL = 2;
      function startDatabase() {
        const totem = window.AW_TOTEM, status = document.getElementById('db');
        if (!totem) return;   // (page without the totem)
        if (typeof SUPABASE === 'undefined') { if (status) status.textContent = 'No Supabase settings (js/supabase.local.js).'; return; }
        const cfg = SUPABASE, DB_TABLE = cfg.table || 'dots', COLOUR_TABLE = cfg.colourTable || 'colors', headers = { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey };
        // colour name -> hex. These are the colours table as it is now (backup if that table can't be read); the table itself overrides them
        const HEX = { purple: '#7A5CFF', pink: '#FF6FB5', yellowgreen: '#D6F57A', teal: '#AEEDE2', orange: '#FFB36B' };
        const cleanHex = h => { h = String(h || '').trim().toUpperCase(); if (/^[0-9A-F]{6}$/.test(h)) h = '#' + h; return /^#[0-9A-F]{6}$/.test(h) ? h : null; };
        async function loadColours() {
          try {
            const res = await fetch(`${cfg.url}/rest/v1/${COLOUR_TABLE}?select=color,hex`, { headers });
            if (!res.ok) throw new Error(res.status + ' ' + (await res.text()));
            const rows = await res.json();
            for (const r of rows) { const h = cleanHex(r.hex); if (r.color && h) HEX[String(r.color).trim().toLowerCase()] = h; }
            AWT.setGroups(rows.map(r => ({ name: String(r.color || '').trim(), hex: cleanHex(r.hex) })));   // the percentage groups = the colours of this table
          } catch (err) {
            console.warn('Supabase colours table "' + COLOUR_TABLE + '":', err);
            AWT.setGroups(Object.entries(HEX).map(([name, hex]) => ({ name, hex })));   // backup: the built-in colours
          }
        }
        const toColour = c => {   // 'purple' -> '#7A5CFF' (from the colours table); a hex code in the dot row also works
          c = String(c || '').trim();
          let h = HEX[c.toLowerCase()] || cleanHex(c);
          if (!h && (h = cssHex(c))) {   // not in the colours table but a normal colour name ('red', 'blue', ...): use it, and add it to the percentage loop
            HEX[c.toLowerCase()] = h;
            if (!AWT.group(h)) AWT.setGroups([...AWT.GROUPS, { name: c.toLowerCase(), hex: h }]);
          }
          if (!h) console.warn('Unknown sticker colour (not in the colours table):', c);
          return h || '#555558';   // unknown: stays grey
        };
        const cssCtx = document.createElement('canvas').getContext('2d');
        function cssHex(name) {   // a CSS colour name -> '#RRGGBB' (null if the browser does not know the name)
          if (!/^[a-z]+$/i.test(name)) return null;
          cssCtx.fillStyle = '#010203'; cssCtx.fillStyle = name;
          return cssCtx.fillStyle === '#010203' ? null : cleanHex(cssCtx.fillStyle);
        }
        let lastId = -1, first = true, busy = false;
        async function fetchNew() {
          if (busy) return; busy = true;
          try {
            const res = await fetch(`${cfg.url}/rest/v1/${DB_TABLE}?select=id,color&id=gt.${lastId}&order=id.asc&limit=1000`, { headers });
            if (!res.ok) throw new Error(res.status + ' ' + (await res.text()));
            const rows = await res.json();
            if (rows.some(r => r.color && !HEX[String(r.color).trim().toLowerCase()] && !cleanHex(r.color))) await loadColours();   // a new colour was added to the colours table
            for (const r of rows) { lastId = Math.max(lastId, r.id); if (r.color) totem.addSticker(toColour(r.color), !first); }
            if (rows.length === 1000) { busy = false; return fetchNew(); }   // more waiting: keep reading
            first = false;
            if (status) status.textContent = 'Live: new stickers appear as they are added.';
          } catch (err) { console.warn('Supabase:', err); if (status) status.textContent = 'No connection to the database, trying again…'; }
          busy = false;
        }
        loadColours().then(() => { fetchNew(); setInterval(fetchNew, POLL * 1000); });
      }
      addEventListener('load', startDatabase);   // totem.js is loaded after this file

      if (!document.getElementById('swatches')) return;   // (loaded by another page: only the letter set-up is needed)
      const letters = {}; for (const k of KEYS) letters[k] = new AWLetter(adjust(AW_DATA[k]));
      window.AW_GAME = { letters };   // for checking from the console
      const stage = document.getElementById('stage');
      const views = KEYS.map(k => { const c = document.createElement('canvas'); c.width = c.height = S; stage.appendChild(c); return { k, ctx: c.getContext('2d') }; });

      // ---- state: colour of every dot (null = black), kept in localStorage ----
      let state = {}, history = [], target = 'any';
      const fly = {}, side = {};   // colours of the flying dots and the side dots (they get stickers once the letter is full)
      for (const k of KEYS) { state[k] = new Array(letters[k].NR).fill(null); fly[k] = new Array(letters[k].N).fill(null); side[k] = new Array(letters[k].stat.length).fill(null); }
      try { const saved = JSON.parse(localStorage.getItem(STORE)); if (saved) { for (const k of KEYS) if (Array.isArray(saved[k])) state[k] = saved[k].slice(0, letters[k].NR).concat(new Array(Math.max(0, letters[k].NR - saved[k].length)).fill(null)); history = saved.history || []; for (const k of KEYS) { if (saved.fly && Array.isArray(saved.fly[k])) saved.fly[k].forEach((c, i) => { if (i < fly[k].length) fly[k][i] = c; }); if (saved.side && Array.isArray(saved.side[k])) saved.side[k].forEach((c, i) => { if (i < side[k].length) side[k][i] = c; }); } } } catch (e) { }
      const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...state, fly, side, history: history.slice(-5000) })); } catch (e) { } };
      // flying + side dot colours go to the animation; with many colours the coloured lines get softer so it stays readable
      const applyExtra = () => {
        let all = 0, col = 0;
        for (const k of KEYS) { letters[k].flyCol = fly[k]; letters[k].statCol = side[k]; for (const a of [state[k], fly[k], side[k]]) { all += a.length; col += a.filter(Boolean).length; } }
        for (const k of KEYS) letters[k].colourSoft = 1 - 0.55 * smooth01(col / all);
      };
      const smooth01 = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      const sync = () => { for (const k of KEYS) state[k].forEach((c, i) => letters[k].setColour(i, c)); applyExtra(); renderCounts(); };

      // ---- colour one dot ----
      function colourDot(colour) {
        const pool = target === 'any' ? KEYS : [target];
        const tNow = (performance.now() - t0) / 1000 - AW_DATA.A.L;   // during the build-up only dots that already landed can take a colour
        let free = []; for (const k of pool) state[k].forEach((c, i) => { if (!c) free.push([k, i]); });
        if (tNow < 0) { const landed = free.filter(([k, i]) => letters[k].r_land[i] < tNow); if (landed.length) free = landed; }
        if (!free.length) {   // the letter is full: the sticker colours a flying dot or a dot at the side - the colour spreads out from the letters
          const rest = []; for (const k of pool) { fly[k].forEach((c, i) => { if (!c) rest.push([k, i, 'f']); }); side[k].forEach((c, i) => { if (!c) rest.push([k, i, 's']); }); }
          if (!rest.length) { note('Every dot of ' + pool.map(k => LABEL[k]).join(' ') + ' already has a colour.'); return; }
          const [k, i, w] = rest[Math.floor(Math.random() * rest.length)];
          (w === 'f' ? fly : side)[k][i] = colour; history.push([k, i, w]); applyExtra(); save(); renderCounts(); return;
        }
        const [k, i] = free[Math.floor(Math.random() * free.length)];
        state[k][i] = colour; history.push([k, i]); letters[k].setColour(i, colour);
        save(); renderCounts();
      }

      // ---- panel ----
      const sw = document.getElementById('swatches');
      for (const c of PALETTE) { const b = document.createElement('button'); b.className = 'sw'; b.style.background = c; b.title = c; b.onclick = () => colourDot(c); sw.appendChild(b); }
      document.getElementById('addCustom').onclick = () => colourDot(document.getElementById('pick').value.toUpperCase());
      document.querySelectorAll('#target button').forEach(b => b.onclick = () => {
        target = b.dataset.t; document.querySelectorAll('#target button').forEach(x => x.classList.toggle('on', x === b));
      });
      document.getElementById('undo').onclick = () => {
        const last = history.pop(); if (!last) return;
        if (last[0] === 'ALL') { for (const [k, i] of last[1]) { state[k][i] = null; letters[k].setColour(i, null); } save(); renderCounts(); return; }   // (old saves)
        if (last[2]) { (last[2] === 'f' ? fly : side)[last[0]][last[1]] = null; applyExtra(); save(); renderCounts(); return; }
        state[last[0]][last[1]] = null; letters[last[0]].setColour(last[1], null); save(); renderCounts();
      };
      let armed = 0;
      document.getElementById('reset').onclick = e => {
        if (performance.now() - armed > 3000) { armed = performance.now(); e.target.textContent = 'Click again to reset'; setTimeout(() => e.target.textContent = 'Reset all', 3000); return; }
        for (const k of KEYS) { state[k].fill(null); fly[k].fill(null); side[k].fill(null); } history = []; save(); sync(); e.target.textContent = 'Reset all'; armed = 0;
      };
      function renderCounts() {
        const tally = new Map(); let total = 0, all = 0;
        for (const k of KEYS) { all += state[k].length; for (const c of state[k]) if (c) { tally.set(c, (tally.get(c) || 0) + 1); total++; } }
        const el = document.getElementById('counts'); el.innerHTML = '';
        for (const [c, n] of [...tally].sort((a, b) => b[1] - a[1])) el.insertAdjacentHTML('beforeend', `<div><span class="dot" style="background:${c}"></span>${c}<span class="n">${n}</span></div>`);
        el.insertAdjacentHTML('beforeend', `<div><span class="dot" style="background:#2F2F37"></span>letter dots not coloured yet<span class="n">${all - total}</span></div>`);
        for (const k of KEYS) {   // per cube: letter dots first, then the flying and side dots
          const lc = state[k].filter(Boolean).length, oc = fly[k].filter(Boolean).length + side[k].filter(Boolean).length, on = fly[k].length + side[k].length;
          el.insertAdjacentHTML('beforeend', `<div class="hint">${LABEL[k]}: letter ${lc} / ${state[k].length} · other dots ${oc} / ${on}</div>`);
        }
      }
      const note = txt => { const n = document.getElementById('note'); n.textContent = txt; };

      // export / import: same format as the After Effects project and index.html
      document.getElementById('export').onclick = () => {
        const out = { fields: { default: '#141417' } }; for (const k of KEYS) out[k] = state[k].map(c => c || 'default');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
        a.download = 'AW_dot_colours.json'; a.click();
      };
      document.getElementById('importBtn').onclick = () => document.getElementById('import').click();
      document.getElementById('import').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const d = JSON.parse(await f.text());
          for (const k of KEYS) state[k] = (d[k] || []).slice(0, letters[k].NR).map(v => { if (d.fields && d.fields[v] !== undefined) v = d.fields[v]; return v && v !== '#141417' && v !== 'default' ? v : null; }).concat([]);
          for (const k of KEYS) while (state[k].length < letters[k].NR) state[k].push(null);
          history = []; save(); sync(); note('Imported ' + f.name);
        } catch (err) { note('Could not read that file.'); }
        e.target.value = '';
      };

      // ---- animation: the full build-up from zero dots (40 s), then the loop forever. R = start again ----
      const L = AW_DATA.A.L;
      addEventListener('keydown', e => { if ((e.key === 'r' || e.key === 'R') && e.target === document.body) t0 = performance.now(); });
      document.getElementById('restart').onclick = () => { t0 = performance.now(); };
      // ---- moments: buttons play one now; the automatic one plays every AUTO_EVERY seconds ----
      const MOMENTS = ['drop', 'explode', 'wave', 'swirl', 'melt', 'swap', 'breathe', 'colourFirst'];
      const STAGGER = { A: 0, at: 0.25, W: 0.5 };   // A, @, W start just after each other
      const play = (type, t) => { if (t <= 0) return; for (const k of KEYS) { const Lr = letters[k]; Lr.events = Lr.events.filter(e => t - e.t0 < 14); Lr.events.push({ type, t0: t + STAGGER[k] }); } };
      document.querySelectorAll('[data-moment]').forEach(b => b.onclick = () => play(b.dataset.moment, (performance.now() - t0) / 1000 - L));
      const autoSel = document.getElementById('auto');
      let nextAuto = AUTO_FIRST;
      // letter swap: every dot of a letter gets a place in the next letter (A -> @ -> W -> A), matched from top to bottom
      KEYS.forEach((k, n) => {
        const src = letters[k].R, dst = letters[KEYS[(n + 1) % 3]].R;
        const so = src.map((q, i) => i).sort((a, b) => src[a][1] - src[b][1] || src[a][0] - src[b][0]);
        const dO = dst.map((q, i) => i).sort((a, b) => dst[a][1] - dst[b][1] || dst[a][0] - dst[b][0]);
        letters[k].morphTo = new Array(src.length);
        so.forEach((i, r) => { const q = dst[dO[Math.min(dst.length - 1, Math.floor(r * dst.length / src.length))]]; letters[k].morphTo[i] = q; });
      });
      function draw() {
        const now = performance.now();   // one clock for everything (buttons use it too)
        const t = (now - t0) / 1000 - L;   // keeps growing: everything repeats every 40 s by itself (wrapping caused jumps)
        if (t < 0) { nextAuto = AUTO_FIRST; for (const k of KEYS) letters[k].events = []; }   // restarted
        else if (KEYS.every(k => { const c = letters[k].clearOf(t); return c != null && c[0] > AWLetter.MOMENT_DUR[c[1]] + 0.8; })) { t0 = now; requestAnimationFrame(draw); return; }   // after 'fall away' the square is empty: build the letters again from the start (colours stay)
        else if (t >= nextAuto) {
          const ch = autoSel.value; if (ch !== 'off') play(ch === 'random' ? MOMENTS[Math.floor(Math.random() * MOMENTS.length)] : ch, nextAuto);
          nextAuto += AUTO_EVERY; if (nextAuto < t) nextAuto = t + AUTO_EVERY;
        }
        for (const v of views) {
          letters[v.k].frame(t, v.ctx);
        }
        requestAnimationFrame(draw);
      }
      sync(); requestAnimationFrame(draw);
    })();

  
