    // A@W totem letter animation - VERSION 1: JavaScript copy of the After Effects / video animation (explosive2.py).
    // Every value that was random in the Python version is stored in data/*.js, so the motion is identical.
    (function () {
      const TAU = 2 * Math.PI;
      const TRAIL_N = 18, TRAIL_DT = 0.045;
      // COLOURED TRAILS: coloured dots leave long, thin lines in their colour (like the grey route lines, but stronger)
      const COLOUR_TRAIL = { strength: 2.4, width: 1.6, fade: 1.0, routeFade: 7 };   // how visible, line width, how slowly they fade (1 = slowest), seconds a letter dot's route stays after it lands
      const INK = [0.08, 0.08, 0.09];

      const clip01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
      const smooth = v => { v = clip01(v); return v * v * (3 - 2 * v); };
      const smoother = v => { v = clip01(v); return v * v * v * (v * (6 * v - 15) + 10); };
      const launch = v => { v = clip01(v); return 1 - Math.pow(1 - v, 3.2); };   // shot out fast, lands softly
      const mod1 = v => v - Math.floor(v);                                          // Python's % 1.0 (always positive)
      const rgb = (g, b, a) => `rgba(${g * 255},${g * 255},${b * 255},${a})`;

      function bez(p0, c1, c2, p3, s) {
        const u = 1 - s, a = u * u * u, b = 3 * u * u * s, c = 3 * u * s * s, d = s * s * s;
        return [a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]];
      }

      class Letter {
        static DROP_SPREAD = 1.0;
        static GLIDE = 4.0;
        static REBUILD_SLOW = 1.0;   // rebuild: how much slower each dot floats in than at the start
        static rbEase(v) { v = clip01(v); return 1 - Math.pow(1 - v, 2.4); }   // gentle: glides in and settles softly into its place   // seconds a flying dot takes to float back in from outside the square
        static BLAST_SPREAD = 1.0;    // big explosion: the letter is built again slowly (1 = as slow as at the start)   // fall away: how slowly the letter is built again (1 = as slow as at the start)
        static MOMENT_DUR = { blast: 8.5, drop: 7.5, explode: 10, colourFirst: 12, wave: 4, swirl: 7, melt: 10.5, swap: 9.5, breathe: 6.5 };
        constructor(D) {
          Object.assign(this, D);
          this.colours = new Array(this.NR).fill(null);   // null = ink (default)
        }

        // route of a flying dot: 'arr' = pile -> letter, 'dep' = letter -> pile
        path(which, s, i) {
          const arr = which === 'arr';
          const p0 = arr ? this.Hm[i] : this.T[i], c1 = arr ? this.ac1[i] : this.dc1[i], c2 = arr ? this.ac2[i] : this.dc2[i];
          const p3 = arr ? this.T[i] : this.Hm[i], n = arr ? this.an[i] : this.dn[i], Lc = arr ? this.aL[i] : this.dL[i];
          const p = bez(p0, c1, c2, p3, s);
          const k = this.sA[i] * Lc * Math.sin(Math.PI * s) * Math.sin(TAU * this.sM[i] * s + this.sP[i]);
          return [p[0] + n[0] * k, p[1] + n[1] * k];
        }

        // flying dots: positions, cycle phase u and visibility at time t
        pos(t) {
          const L = this.L, N = this.N, w = TAU * t / L;
          const P = new Array(N), U = new Float64Array(N), V = new Float64Array(N), O = new Uint8Array(N), cl = this.clearOf ? this.clearOf(t) : null, bs = cl ? cl[0] : null;
          const pev = t >= 0 && this.flyE ? this.flyE(t) : null;
          for (let i = 0; i < N; i++) {
            const u = mod1(t / L + this.phi[i]); U[i] = u;
            const REST = this.REST[i], DEP = this.DEP[i], A0 = this.A0[i];
            let p, wr = 0;
            if (u < REST) { p = this.T[i]; wr = smooth(u / 0.03) * smooth((REST - u) / 0.04); }
            else if (u < REST + DEP) p = this.path('dep', smoother((u - REST) / DEP), i);
            else if (u < A0) p = [this.Hm[i][0] + 1.5 * Math.cos(3 * w + this.th[i]), this.Hm[i][1] + 1.5 * Math.sin(4 * w + this.th[i])];
            else p = this.path('arr', launch((u - A0) / this.ARR[i]), i);
            const ox = this.ro[i] * Math.cos(this.k1[i] * w + this.th[i]), oy = this.ro[i] * Math.sin(this.k2[i] * w + this.th[i] * 1.3);
            P[i] = [p[0] + ox * wr, p[1] + oy * wr];
            if (pev && this.tIdx && (u >= A0 || u < REST + DEP)) {   // flying dots must not fly into a letter that is not there yet: they wait at the side until their letter dot is back
              const j = this.tIdx[i], home = this._backT(j, pev.type) + this.r_fly[j] * (pev.type === 'drop' ? 1 : Letter.REBUILD_SLOW);
              const arrStart = t - (u >= A0 ? u - A0 : u + 1 - A0) * this.L - pev.t0;   // when its current flight into the letter began
              if (arrStart >= 0 && arrStart <= home) {   // waits outside the square (not crowding the sides): drifts out from its side spot, and back in when its round is over
                const hm = [this.Hm[i][0] + 1.5 * Math.cos(3 * w + this.th[i]), this.Hm[i][1] + 1.5 * Math.sin(4 * w + this.th[i])], ho = this._hmOut(i);
                const since = t - pev.t0 - arrStart, rem = mod1(REST + DEP - u) * this.L;
                const f = Math.min(smoother(since / 2.0), smoother(rem / 3.0));
                P[i] = [hm[0] + (ho[0] - hm[0]) * f, hm[1] + (ho[1] - hm[1]) * f]; O[i] = 1;
              }
            }
            if (pev && this.tIdx && this._part(pev, i, t)) {   // flying dots in the letter go with their letter dot (out to the side / down to the floor) and fly back with it
              O[i] = 1; const j = this.tIdx[i];
              const tl = this._partLand(pev, i);
              if (t - pev.t0 < tl) { const r = this._dropPos(t - pev.t0, j, this.rpos(t, j), this._b0(pev).P[i], pev.type); P[i] = r[0]; V[i] = r[1]; continue; }
              // landed with its letter dot: it stays hidden behind it until its own rhythm brings it back to this place (no extra dots flying off to the sides/corners)
              const tw = this._partEnd(pev, i), q = this.rpos(t, j), f = smooth((pev.t0 + tw - t) / 2.0), T = this.T[i];
              P[i] = [T[0] + (q[0] - T[0]) * f, T[1] + (q[1] - T[1]) * f]; V[i] = 1; continue;
            }
            if (pev && this.tIdx) { V[i] = 1; continue; }
            if (this.events && this.tIdx) {   // game: flying dots resting in the letter take part in the moment (else they would show the letter)
              const we = u < REST ? 1 : u < REST + DEP ? 1 - smoother((u - REST) / DEP) : 0;
              const o = we > 0 && this.momentOff(t, this.tIdx[i]);
              if (o) {
                const f = we * (0.7 + 0.6 * mod1(Math.sin(i * 17.31) * 43758.5453)), sn = Math.sin(i) * 0.5;   // own distance and a slightly different direction
                P[i] = [P[i][0] + f * (o[0] * Math.sqrt(1 - sn * sn) - o[1] * sn), P[i][1] + f * (o[1] * Math.sqrt(1 - sn * sn) + o[0] * sn)];
              }
            }
            V[i] = t >= 0 ? 1 : smooth((t - this.v_app[i]) / (this.vFade ?? 0.5));
            if (this.landAt && this.tIdx) {
              const la = this.landAt[this.tIdx[i]];   // totem sides: no flying dot comes to rest at a place whose dot has not arrived yet
              if (la != null && t < la + 1 && (u < REST + DEP || u >= A0)) V[i] = 0;
            }
          }
          return { P, U, V, O };
        }

        // letter dots at rest (they keep gently moving)
        rpos(t, i) {
          const w = TAU * t / this.L, q = (this.r_amp ?? 3.0) * Math.sin(4 * w - this.r_dc[i] * 0.012);
          return [this.R[i][0] + this.r_ro[i] * Math.cos(this.r_k1[i] * w + this.r_th[i]) + this.r_dir[i][0] * q,
          this.R[i][1] + this.r_ro[i] * Math.sin(this.r_k2[i] * w + this.r_th[i] * 1.3) + this.r_dir[i][1] * q].map((v, k) => {
            const d = this.drift && this.drift[i];   // game option: every dot keeps circling a little around its place, so no dot ever stands still
            return d ? v + d[0] * (k ? d[3] * Math.sin(TAU * d[1] * t + d[2]) : Math.cos(TAU * d[1] * t + d[2])) : v;
          });
        }

        // game option: some letter dots sometimes fly back to the corners and return (the letter gets a bit unclear)
        // no corner trips or swaps around an explosion / fall away: the letter is built again calmly, like at the start
        _quiet(t, ts, ids) {
          if (!this.events || !this.events.length) return false;
          for (const e of this.events) {
            if ((e.type !== 'blast' && e.type !== 'drop') || t <= e.t0) continue;
            let end = 0; for (const i of ids) end = Math.max(end, this._backT(i, e.type) + this.r_fly[i] * (e.type === 'drop' ? 1 : Letter.REBUILD_SLOW) + 4);
            if (ts > e.t0 - 26 && ts < e.t0 + end) return true;
          }
          return false;
        }
        excurse(t, i, p) {
          const e = this.excursion && this.excursion[i];
          if (!e) return p;
          const [e0, dur, tx, ty, bend] = e, cyc = Math.floor(t / this.L - e0), s = (t / this.L - e0 - cyc) * this.L / dur;
          if (s >= 1 || (cyc + e0) * this.L < this.r_land[i] + 2 || this._quiet(t, (cyc + e0) * this.L, [i])) return p;   // only trips that start after the dot has landed (also after an explosion / fall away)
          const k = s < 0.4 ? launch(s / 0.4) : s < 0.6 ? 1 : 1 - smoother((s - 0.6) / 0.4);
          if (k <= 0) return p;
          const d = [tx - p[0], ty - p[1]], n = [-d[1], d[0]];
          const c1 = [p[0] + d[0] * 0.3 + n[0] * bend, p[1] + d[1] * 0.3 + n[1] * bend], c2 = [p[0] + d[0] * 0.7 + n[0] * bend * 0.5, p[1] + d[1] * 0.7 + n[1] * bend * 0.5];
          return bez(p, c1, c2, [tx, ty], k);
        }

        // how far a letter dot is out on a trip away from the letter (0 = in the letter, 1 = away); looks back over the trail time so the trail can fade out
        awayK(t, i, back) {
          if (!this.excursion || !this.excursion[i]) return 0;
          let m = 0; for (const dt of [0, back * 0.5, back]) { const p = this.excurse(t - dt, i, this.R[i]); m = Math.max(m, Math.hypot(p[0] - this.R[i][0], p[1] - this.R[i][1])); }
          return smoother((m - 25) / 60);
        }

        // game option: letter dots swap places with a partner for a while, then come back (the letter keeps changing)
        swapPos(t, i, p) {
          const w = this.swap && this.swap[i];
          if (!w) return p;
          const [j, f1, dur, stay, bend] = w, cyc = Math.floor(t / this.L - f1), u = (t / this.L - f1 - cyc) * this.L;
          if ((cyc + f1) * this.L < Math.max(this.r_land[i], this.r_land[j]) + 2 || this._quiet(t, (cyc + f1) * this.L, [i, j])) return p;
          const k = u < dur ? smoother(u / dur) : u < dur + stay ? 1 : u < 2 * dur + stay ? 1 - smoother((u - dur - stay) / dur) : 0;
          if (k <= 0) return p;
          const q = this.rpos(t, j), d = [q[0] - p[0], q[1] - p[1]], b = Math.sin(Math.PI * k) * bend;
          return [p[0] + d[0] * k - d[1] * b, p[1] + d[1] * k + d[0] * b];
        }

        // ---- game option: "moments" - short events that play over the whole letter, then the letter is back ----
        // this.events = [{ type, t0 }] is filled by the game (buttons or the automatic timer)
        momentOff(t, i) {
          const ev = this.events; if (!ev || !ev.length || t < 0) return null;
          let ox = 0, oy = 0, al = 1, any = false;
          for (const e of ev) {
            const s = t - e.t0; if (s <= 0 || s >= Letter.MOMENT_DUR[e.type] + (e.type === 'drop' ? 5 : 0)) continue;
            const o = this['m_' + e.type](Math.min(s, Letter.MOMENT_DUR[e.type]), i, e); if (o) { ox += o[0]; oy += o[1]; if (o[2] != null) al *= o[2]; any = true; }
          }
          return any ? [ox, oy, al] : null;
        }
        _prep() {   // per letter: centre, box, size; per dot: fixed random numbers
          if (this._c) return;
          let cx = 0, cy = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, rm = 0;
          for (const q of this.R) { cx += q[0]; cy += q[1]; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
          cx /= this.R.length; cy /= this.R.length; for (const q of this.R) rm = Math.max(rm, Math.hypot(q[0] - cx, q[1] - cy));
          this._c = [cx, cy]; this._bb = [x0, x1, y0, y1]; this._rm = rm;
        }
        _h(i, n) { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }

        // 0. blast (the big explosion): every dot flies out of the square and disappears at the sides,
        //    the side dots fade away too - the game then starts the build-up again from an empty square
        // timing of one dot in the big explosion: [delay out, time out, moment it turns back, time back]
        _bT(i, salt) { const h = n => this._h(i * 3 + salt, n); return [h(20) * 1.0, 1.3 + h(21) * 0.7, 4.0 + h(26) * 1.4, 2.2 + h(27) * 1.0]; }
        // where a dot flies to: outwards from the letter centre (a bit random), until it is well outside the square
        _bOut(x, y, i, salt) {
          this._prep(); const h = n => this._h(i * 3 + salt, n);
          const a = Math.atan2(y - this._c[1], x - this._c[0]) + (h(22) - 0.5) * 0.8, c = Math.cos(a), sn = Math.sin(a);
          const m = 60 + 160 * h(23);   // how far beyond the edge it goes
          const tx = c > 0 ? (1080 + m - x) / c : c < 0 ? (-m - x) / c : 1e9, ty = sn > 0 ? (1080 + m - y) / sn : sn < 0 ? (-m - y) / sn : 1e9;
          const d = Math.min(tx, ty); return [x + c * d, y + sn * d, (h(24) - 0.5) * 0.4];
        }
        // big explosion: a dot starts where it was when the explosion began, shoots out of the square into the space
        // around it, waits there unseen, and flies back in to its place (live = where it would be now without the explosion)
        _blastPos(s, i, salt, start, live) {
          const [d0, du, b0, bu] = this._bT(i, salt), [ox, oy, bend] = this._bOut(start[0], start[1], i, salt);
          const dx = ox - start[0], dy = oy - start[1];
          if (s < b0) { const k = launch((s - d0) / du), b = Math.sin(Math.PI * k) * bend; return [start[0] + dx * k - dy * b, start[1] + dy * k + dx * b]; }
          const k = smoother((s - b0) / bu), b = Math.sin(Math.PI * k) * bend * -0.8;
          const ex = live[0] - ox, ey = live[1] - oy;   // way back in, along another curve
          return [ox + ex * k - ey * b, oy + ey * k + ex * b];
        }
        _lastE(t, types, extra) { if (!this.events) return null; let r = null; for (const e of this.events) if (types.includes(e.type) && t > e.t0 && t - e.t0 < this._dropDur() + extra && (!r || e.t0 > r.t0)) r = e; return r; }
        blastE(t) { const e = this._lastE(t, ['blast'], 0); return e && e.type === 'blast' ? e : null; }
        flyE(t) { return this._lastE(t, ['blast', 'drop'], this.L + 5); }   // flying dots need a bit longer (until every one is back in its rhythm)
        _b0(e) {   // positions of all dots at the moment the explosion started (frozen start points: no dot changes direction mid-flight)
          if (this._bz && this._bz.t0 === e.t0 && this._bz.type === e.type) return this._bz;
          const keep = this.events; this.events = (keep || []).filter(x => x.t0 < e.t0);   // earlier moments still count
          const z = { t0: e.t0, type: e.type, RP: this.rstate(e.t0).RP, P: this.pos(e.t0).P };
          this.events = keep; return (this._bz = z);
        }
        m_blast() { return null; }   // handled in rstate / pos / piles

        clearOf() { return null; }   // (no moment empties the square for good any more)
        blastOf(t) { const c = this.clearOf(t); return c ? c[0] : null; }

        // 0b. fall away: gravity takes over - the dots drop like in the melt (lowest first, a little hop, faster and faster)
        //     but there is no floor: they fall out of the square into the space below, the side dots too
        _drop(s, x, y, i, salt) {
          const h = n => this._h(i * 5 + salt, n), d = (1 - y / 1080) * 1.6 + h(30) * 1.4 + (salt === 2 ? 0.8 : 0), s1 = s - d;   // lowest dots go first
          if (s1 <= 0) return [0, 0];
          const hop = s1 < 0.3 ? -10 * Math.sin(Math.PI * s1 / 0.3) : 0;                     // tiny lift as it lets go
          const f = Math.max(0, s1 - 0.15);
          return [(h(31) - 0.5) * 50 * f, hop + 0.5 * 430 * f * f];                         // gravity (px/s^2) and a little sideways drift
        }
        _hmOut(i) {   // a dot's waiting spot at the side, pushed just outside the square
          if (!this._ho) this._ho = this.Hm.map(([x, y]) => {
            const dx = x - 540, dy = y - 540;
            return Math.abs(dx) > Math.abs(dy) ? [dx > 0 ? 1110 : -30, y] : [x, dy > 0 ? 1110 : -30];
          });
          return this._ho[i];
        }
        _srcOut(i) {   // the start of a dot's route, moved just outside the square (so it glides in instead of appearing)
          if (!this._so) this._so = this.r_src.map(([x, y]) => {
            const dx = x - 540, dy = y - 540, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
            const tx = ux > 0 ? (1150 - x) / ux : ux < 0 ? (-70 - x) / ux : 1e9, ty = uy > 0 ? (1150 - y) / uy : uy < 0 ? (-70 - y) / uy : 1e9, m = Math.max(0, Math.min(tx, ty));
            return [x + ux * m, y + uy * m];
          });
          return this._so[i];
        }
        _backT(i, kind) { this._dropDur(); return (kind === 'blast' ? 7.0 : 6.0) + (this.r_land[i] - this.r_fly[i] - this._dmin) * (kind === 'blast' ? Letter.BLAST_SPREAD : Letter.DROP_SPREAD); }   // when letter dot i comes back
        // does flying dot i take part in this fall/explosion? only if it was resting in the letter when it began, and only until it leaves
        _part(e, i, t) {
          const u0 = mod1(e.t0 / this.L + this.phi[i]);
          let end;   // when it has left the letter again
          if (u0 < this.REST[i]) end = (this.REST[i] + this.DEP[i] - u0) * this.L;              // resting in the letter
          else if (u0 >= this.A0[i]) end = (1 - u0 + this.REST[i] + this.DEP[i]) * this.L;     // flying into the letter: goes with it too
          else return false;
          return (t - e.t0) < this._partEnd(e, i);
        }
        _partLand(e, i) { const j = this.tIdx[i]; return this._backT(j, e.type) + this.r_fly[j] * (e.type === 'drop' ? 1 : Letter.REBUILD_SLOW); }   // back in the letter
        _partEnd(e, i) {   // the next moment its own rhythm puts it at rest in the letter again (start of its cycle)
          const tl = e.t0 + this._partLand(e, i), u = mod1(tl / this.L + this.phi[i]);
          return tl - e.t0 + (1 - u) * this.L;
        }
        _endOf(e, i) { const u0 = mod1(e.t0 / this.L + this.phi[i]); return u0 < this.REST[i] ? (this.REST[i] + this.DEP[i] - u0) * this.L : (1 - u0 + this.REST[i] + this.DEP[i]) * this.L; }
        _stayer(e, i) { return e.type === 'drop' && this._h(this.tIdx[i], 40) < 0.12; }
        _rel(e, i, end) { const oe = this._oe(e, i); return this._stayer(e, i) ? Math.max(end, oe) : Math.max(end, oe + 0.5); }   // when it starts floating back in
        _oe(e, i) {   // time (after the start) when flying dot i, resting in the letter, was gone out of sight
          const j = this.tIdx[i];
          if (e.type === 'blast') return 0.25 + this._h(j, 20) * 0.9 + 2.0 + this._h(j, 21) * 1.0;
          if (this._h(j, 40) < 0.12) return this._backT(j, 'drop');   // lay on the floor until its letter dot left
          const y0 = this._b0(e).P[i][1]; return (1 - y0 / 1080) * 1.6 + this._h(j * 5, 30) * 1.4 + 0.15 + Math.sqrt(2 * Math.max(0, 1130 - y0) / 430);
        }
        m_drop() { return null; }   // handled in rstate / pos
        dropE(t) { return this._lastE(t, ['drop'], 0); }
        _dropDur() { if (!this._dd) { const st = this.r_land.map((l, i) => l - this.r_fly[i]); this._dmin = Math.min(...st); this._dd = 7.0 + (Math.max(...st) - this._dmin) * Math.max(Letter.DROP_SPREAD, Letter.BLAST_SPREAD) + 12; } return this._dd; }
        // fall away: only the letter falls - the dots drop out of the square (a few stay lying on the bottom edge),
        // then the letter is slowly built again: the dots come in from the sides along their routes, like at the start
        // big explosion (kind 'blast'): same, but the letter dots are shot out of the square to all sides instead of falling
        _dropPos(s, i, live, q, kind) {   // q = where the dot was when it began
          this._dropDur(); const h = n => this._h(i, n), blast = kind === 'blast';
          const back = this._backT(i, kind), sp = Math.min(s, back);   // back = when this dot flies into the letter again (same order as at the start)
          let fp;
          if (blast) {   // a soft pop, then each dot floats out to the spot at the side where its route into the letter starts (the same dots build the letter again)
            const src = this.r_src[i], dx = src[0] - q[0], dy = src[1] - q[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, bend = (h(24) - 0.5) * 0.4;
            const pop = sp < 0.9 ? 28 * Math.sin(Math.PI * Math.min(1, sp / 0.45)) * Math.exp(-sp * 2.2) + 18 * smooth(sp / 0.3) : 18;
            const k = smoother((sp - 0.25 - h(20) * 0.9) / (2.0 + h(21) * 1.0)), b = Math.sin(Math.PI * k) * bend;
            fp = [q[0] + ux * pop * (1 - k) + dx * k - dy * b, q[1] + uy * pop * (1 - k) + dy * k + dx * b];
          } else if (this.dropStyle === 'split') {   // totem: the letter unzips from top to bottom - each dot is flung out to the left or right along its own arc
            this._prep(); const hh = n => this._h(i * 5, n), cx = this._c[0], [, , y0, y1] = this._bb, dir = q[0] < cx - 4 ? -1 : q[0] > cx + 4 ? 1 : (hh(32) < 0.5 ? -1 : 1);
            const dl = (q[1] - y0) / Math.max(1, y1 - y0) * 1.4 + hh(33) * 0.5, dur = 1.6 + hh(34) * 1.2, k = Math.max(0, Math.min(1, (sp - dl) / dur));
            const e = launch(k);   // flung out fast, then floating out softly
            const ex = dir < 0 ? -110 : 1190, dist = ex - q[0], lift = (hh(36) - 0.35) * 380;   // each dot its own arc: most curve up a little, some dive
            fp = [q[0] + dist * e, q[1] - Math.sin(Math.PI * Math.min(1, e * 1.1)) * lift * 0.6 - lift * 0.5 * e * e];
          } else {   // falls like sand (lowest dots first, a tiny lift, faster and faster) and lands on the bottom edge with a small bounce
            const hh = n => this._h(i * 5, n), dl = (1 - q[1] / 1080) * 1.6 + hh(30) * 1.4, s1 = sp - dl, stay = false;
            const fy = 1180;   // every dot falls on into the space below the square (unseen)
            const f = Math.max(0, s1 - 0.15), fL = Math.sqrt(2 * Math.max(0, fy - q[1]) / 430), x = q[0] + (hh(31) - 0.5) * 50 * Math.min(f, fL);
            let y = q[1];
            if (s1 > 0) y = f < fL ? q[1] + (s1 < 0.3 ? -10 * Math.sin(Math.PI * s1 / 0.3) : 0) + 0.5 * 430 * f * f : fy - (stay ? 9 * Math.abs(Math.sin(Math.PI * Math.min(1, (f - fL) / 0.35))) * Math.exp(-(f - fL) * 3) : 0);
            fp = [x, y];
          }
          if (s < back) return [fp, 1];
          if (!blast) {   // fall away: the letter is built again exactly like at the start of the animation (same routes, same rhythm, same groups)
            const v = (s - back) / this.r_fly[i]; if (v >= 1) return [live, 1];
            const sv = launch(v), b = bez(this.r_src[i], this.r_c1[i], this.r_c2[i], this.R[i], sv);
            const k = this.r_sA[i] * this.r_L[i] * Math.sin(Math.PI * sv) * Math.sin(TAU * sv + this.r_sP[i]);
            return [[b[0] + this.r_n[i][0] * k + (live[0] - this.R[i][0]) * sv, b[1] + this.r_n[i][1] * k + (live[1] - this.R[i][1]) * sv], smooth((s - back) / 0.4)];
          }
          const v = (s - back) / (this.r_fly[i] * Letter.REBUILD_SLOW); if (v >= 1) return [live, 1];
          const sv = launch(v), b = bez(fp, this.r_c1[i], this.r_c2[i], this.R[i], sv);   // then it flies into the letter from where it is, just like at the start
          const k = this.r_sA[i] * this.r_L[i] * Math.sin(Math.PI * sv) * Math.sin(TAU * sv + this.r_sP[i]);
          return [[b[0] + this.r_n[i][0] * k + (live[0] - this.R[i][0]) * sv, b[1] + this.r_n[i][1] * k + (live[1] - this.R[i][1]) * sv], 1];
        }

        // 1. explode: every dot bursts outwards, floats a moment, then they fly back one after another
        //    (colourFirst: the coloured dots come back first and start the letter, the rest follow)
        m_explode(s, i, e) {
          this._prep(); const E = this.explodeCfg || { out: 1.4, hold: 1.2, back: 4.5, dist: 420 }, q = this.R[i], h = n => this._h(i, n);
          const a = Math.atan2(q[1] - this._c[1], q[0] - this._c[0]) + (h(1) - 0.5) * 1.4, d = E.dist * (0.45 + 0.75 * h(2));
          const dx = Math.cos(a) * d, dy = Math.sin(a) * d, bend = (h(3) - 0.5) * 0.9;
          const d1 = e.colourFirst ? (this.colours[i] ? h(5) * 0.6 : 1.8 + h(5) * 1.5) : h(5) * E.back * 0.45;
          s -= h(4) * 0.25; if (s <= 0) return null;
          let k, side;
          if (s < E.out) { k = launch(s / E.out); side = 1; }
          else if (s < E.out + E.hold + d1) { k = 1 + 0.06 * (s - E.out) / (E.hold + d1); side = 1; }
          else { k = 1.06 * (1 - smoother((s - E.out - E.hold - d1) / E.back)); side = -1; }
          const b = Math.sin(Math.PI * Math.min(1, k)) * bend * side;
          return [dx * k - dy * b, dy * k + dx * b];
        }
        m_colourFirst(s, i) { return this.m_explode(s, i, { colourFirst: true }); }

        // 2. wave: a wave runs through the letter from left to right, every dot jumps up as it passes
        m_wave(s, i) {
          this._prep(); const D = Letter.MOMENT_DUR.wave, [x0, x1] = this._bb, q = this.R[i];
          const xf = x0 - 160 + (x1 - x0 + 320) * (s / D), u = (q[0] - xf) / 85;
          const a = Math.exp(-u * u) * smooth(s / 0.4) * smooth((D - s) / 0.4);
          return [10 * u * a, -80 * a * (0.85 + 0.3 * this._h(i, 6))];
        }

        // 3. swirl: the letter twists into a spiral around its centre (inside turns more), then unwinds back
        m_swirl(s, i) {
          this._prep(); const env = s < 2.6 ? smoother(s / 2.6) : s < 3.8 ? 1 : 1 - smoother((s - 3.8) / 3.0);
          const [cx, cy] = this._c, q = this.R[i], dx = q[0] - cx, dy = q[1] - cy, r = Math.hypot(dx, dy) / this._rm;
          const ang = env * TAU * 0.75 * (1.25 - r), sc = 1 - 0.22 * env * (1 - r);
          const nx = (dx * Math.cos(ang) - dy * Math.sin(ang)) * sc, ny = (dx * Math.sin(ang) + dy * Math.cos(ang)) * sc;
          return [nx - dx, ny - dy];
        }

        // 4. melt: the dots fall to the bottom like sand, lie there a moment, then float up and rebuild the letter
        m_melt(s, i) {
          this._prep(); const q = this.R[i], h = n => this._h(i, n), [, , y0, y1] = this._bb;
          const dl = (1 - (q[1] - y0) / (y1 - y0)) * 0.7 + h(7) * 0.4, s1 = s - dl; if (s1 <= 0) return null;
          const tx = q[0] + (h(8) - 0.5) * 90, ty = 1050 - h(9) * 75;
          let k; const up = 4.2 + h(10) * 0.9;
          if (s1 < 1.5) { const v = s1 / 1.5; k = v * v; }                    // falling faster and faster
          else if (s1 < 1.8) k = 1 - 0.04 * Math.sin(Math.PI * (s1 - 1.5) / 0.3);   // tiny bounce on the floor
          else if (s1 < up) k = 1;
          else k = 1 - smoother((s1 - up) / 3.2);                             // floating back up
          return [(tx - q[0]) * k, (ty - q[1]) * k + (s1 >= up ? -Math.sin(Math.PI * (1 - k)) * 40 : 0)];
        }

        // 5. letter swap: the dots fly over and form the next letter (A -> @ -> W -> A), stay a moment, then fly back
        m_swap(s, i) {
          if (!this.morphTo) return null; const q = this.R[i], T = this.morphTo[i], h = n => this._h(i, n);
          const g = h(11) * 0.7, b = h(12) * 0.7; let k;
          if (s < g) return null;
          if (s < g + 2.4) k = smoother((s - g) / 2.4);
          else if (s < 6.0 + b) k = 1;
          else k = 1 - smoother((s - 6.0 - b) / 2.4);
          const dx = T[0] - q[0], dy = T[1] - q[1], bend = Math.sin(Math.PI * k) * (h(13) - 0.5) * 0.5;
          return [dx * k - dy * bend, dy * k + dx * bend];
        }

        // 6. breathe: the whole letter slowly swells (dots spread apart) and pulls tight again
        m_breathe(s, i) {
          this._prep(); const D = Letter.MOMENT_DUR.breathe, env = Math.pow(Math.sin(Math.PI * s / D), 2);
          const q = this.R[i], f = 0.45 * env * (0.8 + 0.4 * this._h(i, 14));
          return [(q[0] - this._c[0]) * f, (q[1] - this._c[1]) * f];
        }

        // letter dots: in the intro each one flies in from the border
        rstate(t) {
          const NR = this.NR, RP = new Array(NR), vis = new Float64Array(NR), landed = new Float64Array(NR);
          const be = this.blastE ? this.blastE(t) : null, bz = be ? this._b0(be) : null, de = this.dropE ? this.dropE(t) : null, dz = de && t >= 0 ? this._b0(de) : null;
          for (let i = 0; i < NR; i++) {
            let p = this.rpos(t, i);
            if (this.swap) p = this.swapPos(t, i, p);
            if (this.excursion) p = this.excurse(t, i, p);
            let va = 1;
            if (this.events) { const o = this.momentOff(t, i); if (o) { p = [p[0] + o[0], p[1] + o[1]]; va = o[2]; } }
            if (be && t >= 0) { const r = this._dropPos(t - be.t0, i, p, bz.RP[i], 'blast'); p = r[0]; va = r[1]; }
            if (de && t >= 0) { const r = this._dropPos(t - de.t0, i, p, dz.RP[i]); p = r[0]; va = r[1]; }
            const lT = this.landAt && this.landAt[i] != null ? this.landAt[i] : this.r_land[i];   // (totem sides: a dot can arrive later in the day)
            if (t >= 0 && t >= lT + 1.5) { RP[i] = p; vis[i] = va; landed[i] = va; continue; }
            const st = lT - this.r_fly[i];
            if (t >= st && t < lT) {
              const s = launch((t - st) / this.r_fly[i]);
              const b = bez(this.r_src[i], this.r_c1[i], this.r_c2[i], this.R[i], s);
              const k = this.r_sA[i] * this.r_L[i] * Math.sin(Math.PI * s) * Math.sin(TAU * s + this.r_sP[i]);
              p = [b[0] + this.r_n[i][0] * k + (p[0] - this.R[i][0]) * s, b[1] + this.r_n[i][1] * k + (p[1] - this.R[i][1]) * s];
            }
            RP[i] = p; vis[i] = smooth((t - st) / 0.4); landed[i] = smooth((t - lT) / 1.5);
          }
          return { RP, vis, landed };
        }

        // draws one frame at time t (t from -L to 0 = build-up from zero, t >= 0 = endless loop)
        frame(t, ctx) {
          ctx.fillStyle = AWT.BG; ctx.fillRect(0, 0, 1080, 1080);
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          const { P, U, V: vv, O: ov } = this.pos(t);
          const { RP, vis: rv, landed: rl } = this.rstate(t);
          this.lastRP = RP;
          // FIX: remember WHEN each dot got its colour, so coloured lines fade in softly from that moment
          // and a route only gets a colour if the dot already had that colour when it started moving (no lines popping up on a dot that stands still)
          const wall = performance.now() / 1000, firstF = !this._pc;
          if (firstF) { this._pc = []; this._cT = new Float64Array(this.NR); this._fpc = []; this._lrc = []; this._lra = []; this._frc = []; this._fph = []; }
          const COLS = this.colours || [];
          for (let i = 0; i < this.NR; i++) if (COLS[i] !== this._pc[i]) { this._cT[i] = firstF ? -1e9 : wall; this._pc[i] = COLS[i]; }
          const cf = i => smoother(Math.min(1, (wall - this._cT[i]) / 2.5));   // 0 -> 1 in 2.5 s after the dot got its colour
          const line = (pts, g, a, wdt = 1.1) => {
            ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
            for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
            ctx.strokeStyle = AWT.line(a); ctx.lineWidth = wdt; ctx.stroke();
          };
          // game: only 1 in 3 of the dots that are not coloured draws grey lines (fixed per dot); coloured dots keep all theirs
          const gk = (i, salt) => { if (this.greyKeep == null) return true; const h = Math.sin(i * 45.164 + salt * 94.673) * 43758.5453; return h - Math.floor(h) < this.greyKeep; };
          const GF = this.greyFade ?? 1, GF0 = GF;   // game: < 1 = grey lines disappear quicker
          const lin = (s1, n) => { const o = []; for (let k = 0; k < n; k++) o.push(s1 * k / (n - 1)); return o; };

          // threads of the flying dots
          const tbe = t >= 0 ? (this.blastE(t) || this.dropE(t)) : null;   // big explosion / fall away: no trails for the letter dots
          const tf = 1;
          if (tf > 0.005) for (let i = 0; i < this.N; i++) {
            const fnow = this.flyCol && this.flyCol[i] ? AWT.col(this.flyCol[i]) : null;   // a flying dot with a sticker colour
            {
              const ui0 = U[i], ph = ui0 >= this.A0[i] ? 'A' : ui0 < this.REST[i] ? 'R' : ui0 < this.REST[i] + this.DEP[i] ? 'D' : 'N';
              if (this._fph[i] === undefined) this._frc[i] = fnow; else if (ph !== this._fph[i] && (ph === 'A' || ph === 'D')) this._frc[i] = fnow;
              if (ph === 'N') this._frc[i] = fnow; this._fph[i] = ph;
            }
            const fcol = this._frc[i] || null;   // FIX: the route keeps the colour the dot had when it set off
            if (!(vv[i] > 0.01) || (!fcol && !gk(i, 1)) || ov[i]) continue;   // no route line for a dot that is not on its route (explosion / fall away)
            const GF = fcol ? COLOUR_TRAIL.fade : GF0;
            const ui = U[i], A0 = this.A0[i], RE = this.REST[i], DE = this.DEP[i];
            let which, s1, a;
            if (ui >= A0) { which = 'arr'; s1 = launch((ui - A0) / this.ARR[i]); a = 0.32; }
            else if (ui < RE) { which = 'arr'; s1 = 1.0; a = 0.32 * Math.pow(1 - smooth(ui / (RE * GF)), 1.5); }
            else if (ui < RE + DE) { which = 'dep'; s1 = smoother((ui - RE) / DE); a = 0.12 * (1 - smooth((ui - RE) / (DE * GF))); }
            else continue;
            if (s1 < 0.003 || a < 0.01) continue;
            const pts = lin(s1, 30).map(s => this.path(which, s, i));
            if (fcol) {
              ctx.save(); ctx.strokeStyle = fcol; ctx.globalAlpha = Math.min(1, a * vv[i] * COLOUR_TRAIL.strength); ctx.lineWidth = COLOUR_TRAIL.width; ctx.beginPath();
              pts.forEach((q, n) => n ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.restore();
            }
            else line(pts, this.tone[i], a * vv[i] * tf);
          }
          // intro: routes of the letter dots flying in
          const rb = t >= 0 ? (this.blastE(t) || this.dropE(t)) : null;   // rebuild after explosion / fall away: same route lines as at the start
          if (t < 0 || rb || this.landAt) {
            for (let i = 0; i < this.NR; i++) {
              const lA = this.landAt && this.landAt[i] != null ? this.landAt[i] : this.r_land[i];
              if (t >= 0 && !rb && !(this.landAt && t < lA + 10)) continue;
              const st = lA - this.r_fly[i], fo = (this._lrc[i] && this.lc(i)) ? COLOUR_TRAIL.routeFade : (this.greyRouteFade ?? 8 * GF);   // coloured route: fades out right after its dot lands   // grey routes fade out quicker
              let ti = t;   // time on the clock of the start animation
              let fl = this.r_fly[i], src = this.r_src[i], ease = launch;
              if (rb) {
                const bk = this._backT(i, rb.type), se = t - rb.t0; if (se < bk) continue;
                if (rb.type === 'blast') { fl *= Letter.REBUILD_SLOW; src = this._dropPos(bk - 1e-4, i, this.R[i], this._b0(rb).RP[i], rb.type)[0]; } ti = st + (se - bk);
              }
              const land = st + fl;
              const act = ti >= st && ti < land + fo;
              if (act && !this._lra[i]) this._lrc[i] = (this.colours && this.colours[i]) || null;   // FIX: colour of the route = colour at the moment the dot set off
              this._lra[i] = act;
              const rc = this._lrc[i] && this.lc(i) ? this._lrc[i] : null;
              if (!act || (!rc && !gk(i, 2))) continue;
              const s1 = ease((ti - st) / fl), a = 0.3 * (1 - smooth((ti - land) / fo));
              if (s1 < 0.003 || a < 0.01) continue;
              if (rc) { ctx.save(); ctx.globalAlpha = 0.85 * (this.colourSoft ?? 1) * (1 - smoother((ti - land) / fo)); }   // game: a coloured dot's route has its colour
              const pts = lin(s1, 26).map(s => {
                const b = bez(src, this.r_c1[i], this.r_c2[i], this.R[i], s);
                const k = this.r_sA[i] * this.r_L[i] * Math.sin(Math.PI * s) * Math.sin(TAU * s + this.r_sP[i]);
                return [b[0] + this.r_n[i][0] * k, b[1] + this.r_n[i][1] * k];
              });
              if (rc) { ctx.strokeStyle = rc; ctx.lineWidth = COLOUR_TRAIL.width + 0.8 * ctx.globalAlpha; ctx.beginPath(); pts.forEach((q, n) => n ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.restore(); }
              else line(pts, 0.08, a);
            }
          }
          // motion trails
          const hist = [];
          const TN = this.trailN ?? TRAIL_N, TD = this.trailDt ?? TRAIL_DT;   // game: finer trail steps = smooth curves instead of straight pieces
          for (let j = 0; j < TN; j++) hist.push([this.pos(t - j * TD).P, this.rstate(t - j * TD).RP]);
          // game: a trail only shows while its dot really moves - it grows and fades with the speed (slow floating = no trail),
          // so trails never flicker on and off
          const spd = (k, i) => { const n = Math.min(4, TN - 1), A = hist[0][k][i], B = hist[n][k][i]; return Math.hypot(A[0] - B[0], A[1] - B[1]) / n; };
          const sfOf = sp => this.colourLines ? smooth((sp - 1.5) / 4) : 1;
          ctx.lineWidth = 1.8;
          const bucket = [[], [], []];   // dots by trail strength (1/3, 2/3, full)
          for (const [k, vis, n] of [[0, vv, this.N], [1, rv, this.NR]]) for (let i = 0; i < n; i++) {
            if (k === 1 && this.lc(i)) continue;
            if (tbe && (k === 1 ? t - tbe.t0 < this._backT(i, tbe.type) : (this.tIdx && this._part(tbe, i, t)))) continue;   // explosion / fall away: no trails while the letter goes away
            if (k === 0 ? !gk(i, 1) : (!this.colours[i] && !gk(i, 2))) continue;
            if (!(vis[i] > 0.5)) continue;
            const sf = sfOf(spd(k, i)); if (sf < 0.05) continue;
            bucket[Math.min(2, Math.floor(sf * 3))].push([k, i]);
          }
          for (let seg = 0; seg < TN - 1; seg++) {
            const fall = Math.pow(1 - seg / (TN - 1), 1.5);
            bucket.forEach((list, bI) => {
              if (!list.length) return;
              ctx.strokeStyle = AWT.line(0.5 * fall * (bI + 1) / 3); ctx.beginPath();
              for (const [k, i] of list) {
                const A = hist[seg][k][i], B = hist[seg + 1][k][i], dd = Math.hypot(A[0] - B[0], A[1] - B[1]);
                if (dd > 0.3 && !(this.maxSeg && dd > this.maxSeg)) { ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); }
              }
              ctx.stroke();
            });
          }
          if (this.colourLines) {   // game: the trail of a coloured letter dot is drawn in its colour (only while it moves)
            for (let i = 0; i < this.NR; i++) {
              const c = this.lc(i); if (!c || !(rv[i] > 0.5) || (tbe && t - tbe.t0 < this._backT(i, tbe.type))) continue;
              if (!gk(i, 2)) continue;   // like the grey trails: only some of the dots draw one
              const sf = sfOf(spd(1, i)) * this.awayK(t, i, TN * TD); if (sf < 0.05) continue;   // only while the dot travels away from the letter (or back)
              ctx.save(); ctx.strokeStyle = c; ctx.lineCap = 'butt';
              for (let seg = 0; seg < TN - 1; seg++) {
                const A = hist[seg][1][i], B = hist[seg + 1][1][i], dd = Math.hypot(A[0] - B[0], A[1] - B[1]);
                if (dd <= 0.3 || (this.maxSeg && dd > this.maxSeg)) continue;
                const f = Math.pow(1 - seg / (TN - 1), 1.5); ctx.globalAlpha = 0.6 * sf * f * cf(i); ctx.lineWidth = 1.8; ctx.beginPath();   // same thin trail as the grey ones, just in colour
                ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
              }
              ctx.restore();
            }
          }
          // the letter: fine mesh between the letter dots
          ctx.lineWidth = 1.2; const colEdges = [];
          for (const lvl of [0.25, 0.5, 0.75, 1.0]) {
            ctx.beginPath(); let any = false;
            for (const [i, j] of this.edges) {
              let ea = Math.min(rl[i], rl[j]);
              if (false && (this.lc(i) || this.lc(j))) {   // (off: coloured lines inside the letter flickered while dots moved - they are grey now)   game: coloured line - its own slow, soft fade (in and out over a few seconds)
                if (lvl < 1) continue;
                const h = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453, r = h - Math.floor(h), nn = 1 + Math.floor(r * 2);
                ea *= smoother(((Math.sin(TAU * (nn * t / this.L + r)) + 1) / 2 - 0.1) / 0.6);
                ea *= 1 - smoother((Math.hypot(RP[i][0] - RP[j][0], RP[i][1] - RP[j][1]) - this.edgeMax * 0.5) / (this.edgeMax * 0.9));
                ea *= Math.max(this.lc(i) ? cf(i) : 0, this.lc(j) ? cf(j) : 0);   // FIX: fades in after the dot got its colour
                if (ea > 0.005) colEdges.push([i, j, ea]); continue;
              }
              if (this.greyKeep != null && !this.colours[i] && !this.colours[j] && !gk(i * 7 + j, 3)) continue;
              if (this.edgeMax) ea *= 1 - smooth((Math.hypot(RP[i][0] - RP[j][0], RP[i][1] - RP[j][1]) - this.edgeMax * 0.6) / (this.edgeMax * 0.4));   // game: a line fades as its dots move apart
              if (this.linesOff) {
                const h = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453, r = h - Math.floor(h), nn = 1 + Math.floor(r * 4);   // each line has its own rhythm (repeats every loop)
                ea *= smooth(((Math.sin(TAU * (nn * t / this.L + r)) + 1) / 2 - this.linesOff) / 0.15 + 0.5);
              }
              const sel = lvl < 1 ? (ea > lvl - 0.25 && ea <= lvl) : ea > 0.75;
              if (sel) { ctx.moveTo(RP[i][0], RP[i][1]); ctx.lineTo(RP[j][0], RP[j][1]); any = true; }
            }
            if (any) { ctx.strokeStyle = AWT.line(0.5 * lvl); ctx.stroke(); }
          }
          if (this.colourLines && this.edgeMax) {   // game: a dot with coloured lines also reaches out to 2 dots a bit further away, so its colour is visible as threads in the letter
            if (!this._links) this._links = this.R.map((p, i) => {
              const h = k => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
              const c = this.R.map((q, j) => [Math.hypot(q[0] - p[0], q[1] - p[1]), j]).filter(([d]) => d > 1.1 * this.edgeMax && d < 2.3 * this.edgeMax);
              const out = []; for (let k = 0; k < (this.colourThreads ?? 2) && c.length; k++) out.push(c.splice(Math.floor(h(k) * c.length), 1)[0][1]); return out;
            });
            for (let i = 0; i < this.NR; i++) if (this.lc(i)) for (const j of this._links[i]) {
              const h = Math.sin(i * 3.17 + j * 5.31) * 43758.5453, r = h - Math.floor(h), nn = 1 + Math.floor(r * 2);
              const ea = Math.min(rl[i], rl[j]) * smoother(((Math.sin(TAU * (nn * t / this.L + r)) + 1) / 2 - 0.2) / 0.6);   // each thread fades in and out slowly and softly, at its own rhythm
              const fd = 1 - smoother((Math.hypot(RP[i][0] - RP[j][0], RP[i][1] - RP[j][1]) - 1.9 * this.edgeMax) / (1.2 * this.edgeMax));   // fades out when a dot flies away: never a long straight line
              if (ea * fd * cf(i) > 0.005) colEdges.push([i, j, ea * fd * cf(i)]);
            }
          }
          if (colEdges.length) {   // game: a line touching a coloured dot takes its colour (two coloured dots: it blends from one colour to the other)
            ctx.save(); ctx.lineWidth = 4; ctx.lineCap = 'round';
            for (const [i, j, ea] of colEdges) {
              const g = ctx.createLinearGradient(RP[i][0], RP[i][1], RP[j][0], RP[j][1]);
              g.addColorStop(0, this.lc(i) || this.lc(j)); g.addColorStop(1, this.lc(j) || this.lc(i));
              ctx.strokeStyle = g; ctx.globalAlpha = 0.75 * (this.colourSoft ?? 1) * ea; ctx.lineWidth = 1 + 1.6 * ea; ctx.beginPath();   // gets thinner as it fades
              ctx.moveTo(RP[i][0], RP[i][1]); ctx.lineTo(RP[j][0], RP[j][1]); ctx.stroke();
            }
            ctx.restore();
          }
          // letter dots (each can have its own colour) + pile dots
          const ink = `rgb(${INK[0] * 255},${INK[1] * 255},${INK[2] * 255})`;
          const groups = new Map([[ink, []]]);
          for (let i = 0; i < this.NR; i++) {
            if (!(rv[i] > 0.01)) continue;
            const c = this.colours[i] || (this.rTone ? this.rTone[i] : ink);   // game: letter dots can have their own grey
            if (!groups.has(c)) groups.set(c, []);
            groups.get(c).push([RP[i][0], RP[i][1], this.r_size[i] * rv[i]]);
          }
          const pc = this.clearOf(t), pb = pc ? pc[0] : null; for (let i = 0; i < this.stat.length; i++) {
            let v = t >= 0 ? 1 : smooth((t - this.s_app[i]) / (this.sFade ?? 0.6)), sx = this.stat[i][0], sy = this.stat[i][1];
            if (v > 0.01) { const sc = (this.statCol && this.statCol[i]) || (this.statTone ? this.statTone[i] : ink); if (!groups.has(sc)) groups.set(sc, []); groups.get(sc).push([sx, sy, (this.pileR ?? 8.0) * v]); }   // game: pile dots can be grey too
          }
          const drawGroups = () => {
            for (const [c, list] of groups) {
              for (const [x, y, r] of list) AWT.dot(ctx, x, y, r, c);
            }
          };
          if (!this.lettersOnTop) drawGroups();
          // flying dots, by tone
          const fc = this.flyCol, key = i => (fc && fc[i]) || this.tone[i], tones = [...new Set(this.tone.map((x, i) => key(i)))];   // game: flying dots can have a colour too
          for (const g of tones) {
            for (let i = 0; i < this.N; i++) {
              if (key(i) !== g || !(vv[i] > 0.01)) continue;
              AWT.dot(ctx, P[i][0], P[i][1], this.size[i] * vv[i], g);
            }
          }
          if (this.lettersOnTop) drawGroups();   // game option: letter dots over the flying dots, so colours stay visible
        }

        // colour API: index 0 = dot 001; colour = any CSS colour, or null for ink
        setColour(i, c) { this.colours[i] = c ? AWT.col(c) : null; }
        // game: does this dot draw its lines in its colour? (only a share of the coloured dots, fixed per dot)
        lc(i) { if (!this.colourLines || !this.colours[i]) return null; const h = Math.sin(i * 91.345 + 7.13) * 43758.5453; return (h - Math.floor(h)) < this.colourLines ? this.colours[i] : null; }
      }

      window.AWLetter = Letter;
    })();

  
