# claude.README: project map for Claude

Read this file first at the start of a conversation. It describes how the `square` project is organised and how its parts work together.

## What the project is

**A@W diamond cube** is a browser visualisation for Architect@Work (BAP 10). It shows the letters **A**, **@** and **W** as animated dots on an LED cube that stands on one of its corners (like an Aluvision Diamond).

Visitors put coloured stickers in a separate "Leave Your Mark" app, which keeps a count per colour in the **Supabase** table `dot_counts`. This page follows those counts: 1 in the count = 1 dot on the cube in that colour. Each sticker colours one random grey dot: every grey dot of the letters and of the 3 bottom (side) faces has the same chance, from the first sticker on. A side dot gets its colour from a dot that flies from the letter over the edge of the cube. The whole totem has 3,000 dots, one per expected sticker.

- Plain HTML, CSS and JavaScript. There is no build step, bundler, npm or framework.
- Run it with a static server such as VS Code Live Server on port 5502 (set in `.vscode/settings.json`), then open `start.html`.
- The only library is `three.js` (an old build that still has `BoxBufferGeometry`), vendored in `js/vendor/`.
- Code comments are in English and explain *why*. Many tuning values are named constants at the top of each file.

## File layout

```
start.html                 the only page: layout + script load order
css/style.css              layout (stage + side panel <aside>), buttons, hints
js/supabase.local.js       Supabase settings: const SUPABASE = { url, anonKey, table?, colourTable? }
js/data/A.js, at.js, W.js  baked animation data per letter -> window.AW_DATA[slug]
js/look.js                 visual style -> window.AWT (palette, background, dot drawing)
js/letter-animation.js     the letter animation engine -> window.AWLetter (class)
js/colour-app.js           letter adjustments + Supabase polling (+ an optional stand-alone colouring app)
js/diamond-letters.js      wraps AW_ADJUST: rotates/scales each letter to stand upright on the diamond
js/totem.js                builds the 3 cubes (letter face + side faces), visitors/sticker logic -> window.AW_TOTEM
js/percentages.js          percentage moment on the 3 bottom faces (one colour at a time, in a loop) -> window.AW_PERCENT
js/vendor/three.min.js     three.js
js/diamond-cube.js         the 3D corner-standing cube that shows the face canvases -> window.AW_DIAMOND
js/panel.js                the tab that slides the side panel (<aside>) away so the cube gets the whole screen
```

## How the parts connect

The files share no modules. They talk through **globals on `window`**, so **the script order in `start.html` matters**:

1. **`supabase.local.js`** defines the global `SUPABASE` config.
2. **`data/*.js`** fill `window.AW_DATA = { A, at, W }`. Each entry is a big pre-computed object exported from the original Python/After Effects animation (`explosive2.py`): `slug`, `L` (loop length, 40 s), `N` (flying dots), `NR` (letter dots), `R` (dot target positions on a 1080×1080 face), bezier control points (`r_c1`, `r_c2`, `ac1`, `ac2`, `dc1`, `dc2`), phases and so on. All the old randomness is stored in this data, so the motion stays identical. **These files are generated data. Don't edit them by hand.**
3. **`look.js` → `window.AWT`**: `BG` (background colour), `PALETTE` (the 4 app colours `#7A5CFF #D6F57A #AEEDE2 #FF6FB5`), `col()` (maps old neon colours to app colours), `dot(ctx, x, y, r, colour)` (draws a flat dot from a cached sprite; grey tones `d0`–`d3` are for dots without a sticker), and `line()`.
4. **`letter-animation.js` → `window.AWLetter`**: one instance per letter. It handles the build-up from zero dots, the endless 40 s loop, the flying and edge dots, coloured trails, and the **moments** (`drop`, `explode`, `wave`, `swirl`, `melt`, `swap`, `breathe`, `colourFirst`, with durations in `Letter.MOMENT_DUR`). The main API is `frame(t, ctx)`, which draws the face at time `t` (seconds; negative during the build-up). `setColour(i, colour)` sets the colour of letter dot `i`, `colours[]` holds the per-dot colours, `flyCol[]`/`statCol[]` hold the colours of the flying and edge dots, and `events[]` holds the moments that are playing (`{type, t0}`).
5. **`colour-app.js`**:
   - Defines `adjust(D)` → **`window.AW_ADJUST`**. It reshapes the raw `AW_DATA`: scales the letter, spreads the dots evenly, thins out dots, sets the black/grey mix, and so on.
   - **The database connection** (`startDatabase`, run on `load`). Every 2 s it reads `dot_counts` (`color`, `hex`, `count`, ordered by `id`) through the Supabase REST API and compares each colour's `count` with the dots already shown: more → `AW_TOTEM.addSticker(hex, animated)` per extra dot, fewer → `AW_TOTEM.removeSticker(hex)` per dot. The first read is applied without animation. It also sets `AWT.GROUPS` (the percentage loop order) from these rows. Status text goes to `#db`. The table name can be overridden with `SUPABASE.countTable`.
   - **An optional stand-alone colouring app**: swatches, localStorage, JSON export/import and moment buttons. It only runs when the page has `#swatches`. `start.html` doesn't have it, so on `start.html` only the two parts above run.
6. **`diamond-letters.js`** wraps `AW_ADJUST` again. It rotates each letter (A: +45°, @: −135°, W: −45°) so it stands upright on its top face of the corner-standing cube, scales it into a 760 px area and shifts the bezier routes to match.
7. **`totem.js` → `window.AW_TOTEM = { cubes, addSticker }`**:
   - Creates one `AWLetter` per letter from `AW_ADJUST(AW_DATA[k])`, plus 2 `Stream` side faces per cube. A `Stream` is a flocking animation in which groups of dots fly in along curves, clash and fly out. Each cube draws to offscreen canvases (`cubes[k].offs[0]` = letter face, `offs[1]` = side face). In the flat view, the canvases go into `#stage`.
   - Sticker logic in `oneVisitor()`: a free letter dot gets the colour first. When all letter dots are coloured, a dot flies from the letter onto a grey dot of the visible side face (`sides[0]`). `removeSticker()` turns one dot of that colour grey again (side dots first, then letter dots). Flying and edge dots are never coloured: 1 sticker = 1 dot.
   - Runs the main animation loop, plays an automatic `drop` moment every 90 s (A, @ and W slightly staggered), updates the side panel (`#vcount`, `#stat`) and runs the "Start the morning again" button (`#restart`), which replays all stickers that have already been applied.
8. **`percentages.js` → `window.AW_PERCENT = { tick, draw, show }`** (right after `totem.js`): every 40 s the side dots of the 3 bottom faces glide to the edges (`Stream.showK`) and the faces show the share of one sticker colour (its stickers / all stickers), in bold Helvetica Neue, as an outline that fills in. The colours take turns in the order of `AWT.GROUPS` (the rows of `dot_counts`). `totem.js` calls `AW_PERCENT.tick()` every frame and `AW_PERCENT.draw()` when a bottom face is drawn.
9. **`diamond-cube.js` → `window.AW_DIAMOND`** (the last script; it needs `AW_TOTEM` and `THREE`): adds the View and Bottom-faces controls to the side panel and builds a three.js scene with a cube turned so (1,1,1) points up, on a pole, base and floor. The **3 top faces** show the letter canvases. The **3 bottom faces** show the side streams, the letters again, or stay dark. Each face texture is redrawn every 2nd frame. You can drag to orbit, scroll to zoom and double-click to start the auto-spin again. The "Unfolded faces" view hides the 3D view and shows the flat 2D canvases.

## Data flow in one line

`Supabase dot_counts` → `colour-app.js sync()` → `AW_TOTEM.addSticker()` / `removeSticker()` → `AWLetter.setColour()` / side `Stream.setColour()` → face canvases → three.js textures on the diamond cube.

## Conventions and gotchas

- **Face size:** every face is 1080×1080 in data coordinates. `totem.js` draws at `SCALE = 0.5`, and `diamond-cube.js` composes the faces at 540 px.
- **Letter keys:** `'A'`, `'at'`, `'W'`, always in that order (`KEYS`). The label for `at` is `@`.
- **Colours:** `null` or a grey means "no sticker yet". Any `#RRGGBB` that isn't in the grey list counts as a sticker colour. Unknown colour names fall back to grey `#555558` and log a warning.
- **`AW_ADJUST` is a chain:** `colour-app.js` defines it and `diamond-letters.js` wraps it. If you change how letters are laid out, check both.
- **Performance:** 3 letters and 6 side faces animate at the same time. Letter faces are redrawn every 3rd frame and side faces every 2nd frame. Keep per-frame work light.
- **Secrets:** `js/supabase.local.js` holds the Supabase URL and the publishable (anon) key. `js/supabase.example.js` is an empty template for it. Don't put a service-role key in either file.
- **Debugging handles in the console:** `AW_TOTEM`, `AW_DIAMOND` (`setBottom`, `setYaw`, `setPitch`), `AWT`, `AW_DATA`, and `AW_GAME` (only in the stand-alone colouring app).
