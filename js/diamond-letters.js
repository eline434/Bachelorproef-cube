    // A@W diamond: turn each letter inside its animation so it stands upright on the corner-standing cube, and make it bigger.
    // The edge dots (where the dots wait and fly from) are not turned: they stay along the edges of the face.
    (function () {
      const orig = window.AW_ADJUST; if (!orig) return;
      const TURN = { A: Math.PI / 4, at: -3 * Math.PI / 4, W: -Math.PI / 4 };   // which way is "up" on each top face
      const FIT = 760, C = 540;   // the turned letter fits in a 760 × 760 px area in the middle of the 1080 px face (room for the edge dots)
      const shift = (c, d, w) => [c[0] + d[0] * w, c[1] + d[1] * w];
      window.AW_ADJUST = function (D0) {
        const D = orig(D0), th = TURN[D.slug]; if (th === undefined) return D;
        const cs = Math.cos(th), sn = Math.sin(th);
        const rot = p => [p[0] * cs + p[1] * sn, -p[0] * sn + p[1] * cs];
        // turn the letter, then scale and centre it so all of it stays on the face
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const p of D.R) { const q = rot(p); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
        // centre on the middle of the letter's dots (its visual weight), then make sure nothing reaches the edge dots
        let mx = 0, my = 0; for (const p of D.R) { const q = rot(p); mx += q[0]; my += q[1]; } mx /= D.R.length; my /= D.R.length;
        const W_BIG = D.helv && D.slug === 'W';
        if (W_BIG) { mx = (x0 + x1) / 2; my = (y0 + y1) / 2; }   // the Helvetica W is wide and heavy at the top: centre it on its outline, so it can grow evenly
        const half = Math.max(mx - x0, x1 - mx, my - y0, y1 - my);
        const BIG = W_BIG ? (C - 150) / half   // the Helvetica W centred on its outline, with the same 150 px edge room as the A: a bit taller than before, not heavier than the A
          : Math.min(FIT / Math.max(x1 - x0, y1 - y0), (C - 150) / half) * (D.helv && D.slug === 'at' ? 0.76 : D.helv && D.slug === 'A' ? 0.97 : 1);   // the Helvetica @ is round and full: a bit smaller so it weighs the same as A and W
        const tf = p => { const q = rot(p); return [C + BIG * (q[0] - mx), C + BIG * (q[1] - my)]; };
        D.R.forEach((p, i) => { const q = tf(p), d = [q[0] - p[0], q[1] - p[1]]; D.r_c1[i] = shift(D.r_c1[i], d, 0.28); D.r_c2[i] = shift(D.r_c2[i], d, 0.7); D.R[i] = q; });
        D.T.forEach((p, i) => {
          const q = tf(p), d = [q[0] - p[0], q[1] - p[1]];
          D.ac1[i] = shift(D.ac1[i], d, 0.28); D.ac2[i] = shift(D.ac2[i], d, 0.7); D.dc1[i] = shift(D.dc1[i], d, 0.72); D.dc2[i] = shift(D.dc2[i], d, 0.3); D.T[i] = q;
        });
        D.edgeMax *= BIG;
        return D;
      };
    })();
  
