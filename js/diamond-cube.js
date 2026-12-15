    // ===== A@W on one LED cube standing on its corner (like the Aluvision Diamond) =====
    // The 3 top faces show the letters A, @ and W; the 3 bottom faces show the side animations (or one of the other options).
    (function () {
      const T = window.AW_TOTEM; if (!T || !window.THREE) return;
      const cubes = T.cubes, KEYS = ['A', 'at', 'W'];
      const stage = document.getElementById('stage');

      // ---------- panel controls (added at the top of the side panel)
      const aside = document.querySelector('aside');
      const box = document.createElement('div');
      box.innerHTML = `
    <h1 style="margin-bottom:6px">A@W diamond cube</h1>
    <div class="hint" style="margin-bottom:12px">One LED cube standing on its corner. The 3 top faces show the letters A, @ and W, the 3 bottom faces show the side animation. Drag to walk around it, scroll to zoom, double-click to let it spin again. In the unfolded faces, click a face to open it in its own window (for a real cube).</div>
    <h2>View</h2>
    <div class="row" id="dView"><button data-v="cube" class="on">Diamond cube</button><button data-v="flat">Unfolded faces</button></div>
    <h2 style="margin-top:14px">Bottom 3 faces</h2>
    <div class="row" id="dBottom">
      <button data-b="streams" class="on">Flocking streams</button>
      <button data-b="letters">The letters again</button>
      <button data-b="dark">Dark (off)</button>
    </div>
    <div class="hint" style="margin-top:6px" id="dBottomHint"></div>`;
      aside.insertBefore(box, aside.firstChild);
      const HINT = {
        streams: 'The flocking streams of the sides: groups of dots fly in and leave grey (and later coloured) trails.',
        letters: 'Each letter is shown twice: on a top face and again on the bottom face on the opposite side, so you can read A, @ and W from every direction.',
        dark: 'Only the top 3 faces are screens: the bottom is black. Cheaper (half the LED panels).'
      };
      let view = 'cube', bottom = 'streams', orient = 'up', look = 'white';
      const group = (id, attr, fn) => document.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => { document.querySelectorAll(`#${id} button`).forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset[attr]); });

      // ---------- face sources
      const F = cubes.A.offs[0].width;
      const letterCv = KEYS.map(k => cubes[k].offs[0]), sideCv = KEYS.map(k => cubes[k].offs[1]);
      const darkCv = (() => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.fillStyle = '#050506'; x.fillRect(0, 0, 8, 8); return c; })();
      // dark look: the face drawn with its colours turned around (white -> black) but the colours kept
      const invCv = [...letterCv, ...sideCv].map(() => { const c = document.createElement('canvas'); c.width = c.height = F / 2; return c; });

      // ---------- three.js scene
      const cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block;cursor:grab';
      const holder = document.createElement('div'); holder.style.cssText = 'position:relative;flex:1;min-height:0;width:100%';
      holder.appendChild(cv); stage.insertBefore(holder, stage.firstChild);
      stage.style.padding = '0'; stage.style.justifyContent = 'stretch';
      const wraps = [...stage.querySelectorAll('.cube')];
      const setView = v => { view = v; holder.style.display = v === 'cube' ? 'block' : 'none'; wraps.forEach(w => w.style.display = v === 'cube' ? 'none' : ''); stage.style.padding = v === 'cube' ? '0' : '20px'; stage.style.justifyContent = v === 'cube' ? 'stretch' : 'center'; resize(); };

      const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#050507');
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      const mkTex = c => { const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.center.set(0.5, 0.5); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
      // BoxGeometry face order: +x, -x, +y, -y, +z, -z. Standing on a corner with (1,1,1) up: +x, +y, +z are the top faces.
      const TOP = [0, 2, 4], BOT = [1, 3, 5];
      // turn each picture so its top points to the highest corner of that face
      const UPROT = { 0: Math.PI / 4, 2: -3 * Math.PI / 4, 4: -Math.PI / 4, 1: -Math.PI / 4, 3: -Math.PI / 4, 5: Math.PI / 4 };
      const mats = Array.from({ length: 6 }, () => new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const cube = new THREE.Mesh(new THREE.BoxBufferGeometry(1, 1, 1), mats);
      cube.quaternion.setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxBufferGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x000000 }));
      cube.add(edges);
      const H = Math.sqrt(3) / 2, cubeY = H + 0.55; cube.position.y = cubeY; scene.add(cube);
      const dark = new THREE.MeshBasicMaterial({ color: 0x101013 });
      const pole = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.06, 0.09, 0.6, 24), dark); pole.position.y = 0.3; scene.add(pole);
      const base = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.55, 0.55, 0.03, 48), new THREE.MeshBasicMaterial({ color: 0x121216 })); base.position.y = 0.015; scene.add(base);
      const floor = new THREE.Mesh(new THREE.PlaneBufferGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0x08080a })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
      // light spill of the screens on the floor
      const spillTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
      const spill = new THREE.Mesh(new THREE.PlaneBufferGeometry(3, 3), new THREE.MeshBasicMaterial({ map: spillTex, transparent: true, opacity: 0.12, depthWrite: false })); spill.rotation.x = -Math.PI / 2; spill.position.y = 0.002; scene.add(spill);

      // every face gets its own picture, composed each update: the source turned (letters upright) or inverted (dark look)
      const FS = 540;
      const faceCv = Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = FS; return c; });
      const faceTex = faceCv.map(c => { const t = mkTex(c); return t; });
      faceTex.forEach((t, f) => { mats[f].map = t; mats[f].needsUpdate = true; });
      function sourceOf(f) {
        const ti = TOP.indexOf(f), bi = BOT.indexOf(f);
        if (ti >= 0) return { cv: letterCv[ti], letter: true };
        if (bottom === 'streams') return { cv: sideCv[bi], letter: false };
        if (bottom === 'letters') return { cv: letterCv[bi], letter: true, turn: UPROT[f] - UPROT[TOP[bi]] };
        return null;
      }
      function compose(f) {
        const x = faceCv[f].getContext('2d'), s = sourceOf(f);
        x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none';
        if (!s) { x.fillStyle = '#050506'; x.fillRect(0, 0, FS, FS); return; }
        x.fillStyle = AWT.BG; x.fillRect(0, 0, FS, FS);
        if (s.letter && s.turn) {
          // the letter again on a bottom face: a quarter turn keeps it upright there (no cropping)
          x.translate(FS / 2, FS / 2); x.rotate(-s.turn); x.drawImage(s.cv, -FS / 2, -FS / 2, FS, FS);
        } else x.drawImage(s.cv, 0, 0, FS, FS);
        x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none';
      }
      function assign() { for (let f = 0; f < 6; f++) { compose(f); faceTex[f].needsUpdate = true; } document.getElementById('dBottomHint').textContent = HINT[bottom]; }

      function resize() {
        const w = holder.clientWidth || 800, h = holder.clientHeight || 600;
        renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      }
      window.addEventListener('resize', resize);
      if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(holder);   // the stage grows or shrinks (side panel slides away): the 3D view follows

      // drag / zoom
      let yaw = 0.6, pitchA = 0.1, zoom = 1, dragging = false, autoSpin = true, px = 0, py = 0;
      cv.addEventListener('pointerdown', e => { dragging = true; autoSpin = false; px = e.clientX; py = e.clientY; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (!dragging) return; yaw -= (e.clientX - px) * 0.008; pitchA = Math.max(-0.6, Math.min(1.0, pitchA + (e.clientY - py) * 0.005)); px = e.clientX; py = e.clientY; });
      cv.addEventListener('pointerup', () => { dragging = false; });
      cv.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.45, Math.min(2.2, zoom * (1 + e.deltaY * 0.001))); }, { passive: false });
      cv.addEventListener('dblclick', () => { autoSpin = true; });

      // ---------- face windows: click an unfolded face -> it opens in its own window, to show it on a real LED panel ----------
      // Every window shows one face at full size (1080 × 1080), the same picture as in the unfolded view.
      // In the window: F or a click = fullscreen, R = turn the picture a quarter (to match how the panel hangs).
      // The pictures are drawn by this page: keep this window open (it may be in the background, but not minimised).
      const LABEL = { A: 'A', at: '@', W: 'W' }, WIN = 1080, wins = [];
      const FACE_NAME = (k, n) => LABEL[k] + (n ? ' · side' : ' · letter');
      function openFace(k, n) {   // k: 'A' / 'at' / 'W', n: 0 = letter face, 1 = side face
        const old = wins.find(w => w.k === k && w.n === n && !w.win.closed); if (old) { old.win.focus(); return; }
        const win = window.open('', 'aw_face_' + k + '_' + n, 'width=600,height=600');
        if (!win) { alert('The window was blocked: allow pop-ups for this page.'); return; }
        const d = win.document; d.open();
        d.write(`<!doctype html><html><head><meta charset="utf-8"><title>A@W face · ${FACE_NAME(k, n)}</title><style>
          html,body{margin:0;height:100%;background:#000;overflow:hidden;cursor:none}
          canvas{position:absolute;inset:0;margin:auto;width:min(100vw,100vh);height:min(100vw,100vh);display:block}
          #tip{position:absolute;left:12px;bottom:10px;font:12px system-ui,sans-serif;color:#888;transition:opacity 1s}
        </style></head><body><canvas width="${WIN}" height="${WIN}"></canvas><div id="tip">${FACE_NAME(k, n)} · click or F = fullscreen · R = turn</div></body></html>`);
        d.close();
        const w = { k, n, win, cv: d.querySelector('canvas'), turn: 0 };
        const full = () => { if (!d.fullscreenElement) d.documentElement.requestFullscreen().catch(() => { }); };
        d.addEventListener('click', full);
        d.addEventListener('keydown', e => { if (e.key === 'f' || e.key === 'F') full(); if (e.key === 'r' || e.key === 'R') w.turn = (w.turn + 1) % 4; });
        win.setTimeout(() => { const t = d.getElementById('tip'); if (t) t.style.opacity = 0; }, 4000);
        wins.push(w);
      }
      function drawWindows() {   // every open face window gets the current picture of its face
        for (let i = wins.length - 1; i >= 0; i--) {
          const w = wins[i]; if (w.win.closed) { wins.splice(i, 1); continue; }
          const src = cubes[w.k].offs[w.n], x = w.cv.getContext('2d');   // the face as the unfolded view shows it (1080 × 1080)
          x.setTransform(1, 0, 0, 1, 0, 0); x.translate(WIN / 2, WIN / 2); x.rotate(w.turn * Math.PI / 2); x.drawImage(src, -WIN / 2, -WIN / 2, WIN, WIN); x.setTransform(1, 0, 0, 1, 0, 0);
        }
      }
      KEYS.forEach((k, i) => {   // the unfolded faces: left half = letter face, right half = side face
        const c = cubes[k].cv; c.style.cursor = 'pointer'; c.title = 'Click a face to open it in its own window';
        c.addEventListener('click', e => { const r = c.getBoundingClientRect(); openFace(k, e.clientX - r.left < r.width / 2 ? 0 : 1); });
      });
      addEventListener('beforeunload', () => wins.forEach(w => { try { w.win.close(); } catch (e) { } }));   // the windows cannot work without this page

      group('dView', 'v', setView);
      group('dBottom', 'b', v => { bottom = v; assign(); });

      let last = performance.now(), n = 0;
      function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; n++;
        if (n % 2 === 0) drawWindows();
        if (view === 'cube') {
          // refresh the pictures (every 2nd frame is enough: the faces themselves are drawn every 2nd / 3rd frame)
          if (n % 2 === 0) { for (let f = 0; f < 6; f++) { compose(f); faceTex[f].needsUpdate = true; } }
          if (!dragging && autoSpin) yaw += dt * 0.12;
          const dist = 4.6 * zoom;
          cam.position.set(Math.sin(yaw) * dist * Math.cos(pitchA), cubeY + Math.sin(pitchA) * dist, Math.cos(yaw) * dist * Math.cos(pitchA));
          cam.lookAt(0, cubeY - 0.08, 0);
          renderer.render(scene, cam);
        }
        requestAnimationFrame(loop);
      }
      assign(); setView('cube');
      window.AW_DIAMOND = { setBottom: v => document.querySelector(`#dBottom [data-b="${v}"]`).click(), setYaw: v => { yaw = v; autoSpin = false; }, setPitch: v => { pitchA = v; } };
      requestAnimationFrame(loop);
    })();

  
