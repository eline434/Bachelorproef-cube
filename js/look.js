    // ===== App look (Leave Your Mark data app): black background, FLAT dots in the 4 sticker colours =====
    window.AWT = (function () {
      const BG = '#0B0B0E';
      const PALETTE = ['#7A5CFF', '#D6F57A', '#AEEDE2', '#FF6FB5'];                 // the app colours
      const NEON = { '#FF1F5A': '#FF6FB5', '#FF5E00': '#FF6FB5', '#FFD300': '#D6F57A', '#39FF14': '#D6F57A', '#00E5FF': '#AEEDE2', '#1F51FF': '#7A5CFF', '#B026FF': '#7A5CFF', '#FF00E6': '#FF6FB5' };
      const col = c => (c && NEON[c.toUpperCase ? c.toUpperCase() : c]) || c;      // old neon colours -> app colours
      // the same 3-stop orb gradients as the app's Today page (light centre, colour, dark edge)
      const ORB = { '#7A5CFF': ['#9A59FF', '#4100F5', '#1D006E'], '#D6F57A': ['#FFFFD3', '#D6F57A', '#606E37'], '#AEEDE2': ['#FFFFFF', '#AEEDE2', '#4E6B66'], '#FF6FB5': ['#FFA3F9', '#E04AA0', '#652148'] };
      // dots without a sticker yet: dim grey orbs on the black (darkest = the old black dots)
      const GREY = { d0: ['#D4D4DC', '#A6A6B0', '#70707A'], d1: ['#DEDEE5', '#B2B2BB', '#7A7A84'], d2: ['#E8E8EE', '#BFBFC7', '#85858F'], d3: ['#F2F2F6', '#CCCCD3', '#91919A'] };   // dots without a sticker: light enough to read on black
      const TONE = { 'rgb(20.4,20.4,22.95)': 'd0', '#141417': 'd0', '#555558': 'd1', '#7d7d80': 'd2', '#a6a6a9': 'd3', 'grey': 'd1' };
      const S = 128, D = 124;                                                         // sprite size, orb diameter inside it (room for the glow)
      const cache = new Map();
      // FLAT look (like the app): every dot is one solid colour with a crisp edge - no gradient, no glow, no blur
      const FLAT = {
        '#7A5CFF': '#7A5CFF', '#D6F57A': '#D6F57A', '#AEEDE2': '#AEEDE2', '#FF6FB5': '#FF6FB5',
        d0: '#6E6E76', d1: '#7E7E86', d2: '#8E8E96', d3: '#A0A0A8'
      };   // greys: readable on black, like the app's grey dots
      function sprite(key) {
        if (cache.has(key)) return cache.get(key);
        const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
        x.fillStyle = FLAT[key] || (/^#[0-9A-F]{6}$/.test(key) ? key : FLAT.d1); x.beginPath(); x.arc(S / 2, S / 2, D / 2, 0, Math.PI * 2); x.fill();
        cache.set(key, c); return c;
      }
      function keyOf(c) {
        if (typeof c === 'number') return c < 0.2 ? 'd0' : c < 0.4 ? 'd1' : c < 0.6 ? 'd2' : 'd3';
        c = col(c); if (ORB[c]) return c; if (TONE[c]) return TONE[c]; return typeof c === 'string' && /^#[0-9A-F]{6}$/.test(c) ? c : 'd1';
      }
      function dot(ctx, x, y, r, c) { if (!(r > 0.2)) return; const sp = sprite(keyOf(c)), w = r * 2 * S / D; ctx.drawImage(sp, x - w / 2, y - w / 2, w, w); }
      return { BG, PALETTE, col, dot, keyOf, line: a => `rgba(235,235,245,${0.32 * a})` };
    })();
  
