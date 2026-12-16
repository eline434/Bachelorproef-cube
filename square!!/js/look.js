// ===== App look (Connection takes shape): black background, FLAT dots in the 5 A@W sticker colours =====
// The 5 sticker colours come from the ARCHITECT@WORK brand guidelines (secondary country colours).
// By default the exact A@W colours are used; 'Brighter for LED' draws them a little more saturated (VIVID).
window.AWT = (function () {
  const BG = '#0B0B0E';
  // brand colour per group (the order is also the order of the groups)
  const GROUPS = [
    { hex: '#AD72AF', country: 'Switzerland', name: 'Architects & interior architects', short: 'Architects' },
    { hex: '#E7D200', country: 'Czech', name: 'Designers & shopfitters', short: 'Designers' },
    { hex: '#2BB7B4', country: 'United Kingdom', name: 'Engineers & urban planners', short: 'Engineers' },
    { hex: '#A5C20F', country: 'France', name: 'Lecturers, students & others', short: 'Lecturers' },
    { hex: '#EF7A79', country: 'Spain', name: 'Developers & consultants', short: 'Developers' }
  ];
  const PALETTE = GROUPS.map(g => g.hex);
  // screen version of each colour: same hue, more saturation, so it pops on the black LED cube
  const VIVID = { '#AD72AF': '#C35BC7', '#E7D200': '#F2DC00', '#2BB7B4': '#14CFCB', '#A5C20F': '#B4DA00', '#EF7A79': '#FF6664' };
  // old colours (earlier app palette, neon tests and the database names) -> the new A@W colours
  const OLD = {
    '#7A5CFF': '#AD72AF', '#D6F57A': '#E7D200', '#AEEDE2': '#2BB7B4', '#FFB36B': '#A5C20F', '#FF6FB5': '#EF7A79',
    '#FF1F5A': '#EF7A79', '#FF5E00': '#A5C20F', '#FFD300': '#E7D200', '#39FF14': '#A5C20F', '#00E5FF': '#2BB7B4',
    '#1F51FF': '#AD72AF', '#B026FF': '#AD72AF', '#FF00E6': '#EF7A79'
  };
  // any other colour (for example the LED hex codes in the database table dot_counts: '#FF0005', '#30F25E')
  // -> the A@W colour with the closest hue, so every sticker counts for its group
  const BACK = Object.fromEntries(Object.entries(VIVID).map(([a, v]) => [v, a]));   // the LED versions -> the A@W colours
  const hueOf = h => {   // hue in the Lab colour space (closer to how we see colour than HSL), null for greys
    const v = parseInt(h.slice(1), 16), lin = x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
    const R = lin(v >> 16 & 255), G = lin(v >> 8 & 255), B = lin(v & 255), f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
    const x = f((R * .4124 + G * .3576 + B * .1805) / .95047), y = f(R * .2126 + G * .7152 + B * .0722), z = f((R * .0193 + G * .1192 + B * .9505) / 1.08883);
    const a = 500 * (x - y), b = 200 * (y - z); return Math.hypot(a, b) < 10 ? null : (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
  };
  const near = new Map();
  const nearest = u => {
    if (near.has(u)) return near.get(u);
    const h = hueOf(u); let best = u;
    if (h !== null) { let bd = 361; for (const g of GROUPS) { const gh = hueOf(g.hex), d = Math.min(Math.abs(h - gh), 360 - Math.abs(h - gh)); if (d < bd) { bd = d; best = g.hex; } } }
    near.set(u, best); return best;
  };
  const col = c => {
    if (!c || typeof c !== 'string') return c; const u = c.toUpperCase();
    if (OLD[u]) return OLD[u]; if (BACK[u]) return BACK[u]; if (GROUPS.some(g => g.hex === u)) return u;
    return /^#[0-9A-F]{6}$/.test(u) ? nearest(u) : u;
  };
  let boost = true;    // true = a little more saturated for the LED screen (the cube's setting), false = the exact A@W colours
  const vivid = c => { const b = col(c); return boost ? (VIVID[b] || b) : b; };
  const group = c => GROUPS.find(g => g.hex === col(c)) || null;
  // dots without a sticker yet: greys, readable on black
  const GREY = { d0: '#6E6E76', d1: '#7E7E86', d2: '#8E8E96', d3: '#A0A0A8' };
  const TONE = { 'rgb(20.4,20.4,22.95)': 'd0', '#141417': 'd0', '#555558': 'd1', '#7d7d80': 'd2', '#a6a6a9': 'd3', 'grey': 'd1' };
  const S = 128, D = 124;                                                         // sprite size, dot diameter inside it
  const cache = new Map();
  // FLAT look (like the app): every dot is one solid colour with a crisp edge - no gradient, no glow, no blur
  function sprite(key) {
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    x.fillStyle = GREY[key] || (boost && VIVID[key]) || (/^#[0-9A-F]{6}$/.test(key) ? key : GREY.d1); x.beginPath(); x.arc(S / 2, S / 2, D / 2, 0, Math.PI * 2); x.fill();
    cache.set(key, c); return c;
  }
  function keyOf(c) {
    if (typeof c === 'number') return c < 0.2 ? 'd0' : c < 0.4 ? 'd1' : c < 0.6 ? 'd2' : 'd3';
    if (TONE[c]) return TONE[c];
    c = col(c); return typeof c === 'string' && /^#[0-9A-F]{6}$/.test(c) ? c : 'd1';
  }
  function dot(ctx, x, y, r, c) { if (!(r > 0.2)) return; const sp = sprite(keyOf(c)), w = r * 2 * S / D; ctx.drawImage(sp, x - w / 2, y - w / 2, w, w); }
  // the screen colours come from the database (table dot_counts), so the cube shows exactly the same colours
  // as the tunnel app and the phone app: setLed('#AD72AF', '#C35BC7') = Switzerland is drawn in that database hex
  function setLed(groupHex, dbHex) {
    groupHex = String(groupHex).toUpperCase(); dbHex = String(dbHex).toUpperCase(); if (VIVID[groupHex] === dbHex) return;
    VIVID[groupHex] = dbHex; BACK[dbHex] = groupHex; near.clear(); cache.clear();
  }
  return { BG, PALETTE, GROUPS, col, vivid, group, dot, keyOf, setLed, setBoost: v => { boost = !!v; cache.clear(); }, get boost() { return boost; }, line: a => `rgba(235,235,245,${0.32 * a})` };
})();