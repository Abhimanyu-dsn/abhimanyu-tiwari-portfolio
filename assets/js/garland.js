/* Home: a winter garland along the top of the page.
   Pine swags sag across the top edge (cut off by it, as if hung from the ceiling), with red berries,
   pine cones and red ribbon bows where the swags meet. Ornaments hang on strings and swing slowly:
   red and green baubles, gold bells, stars and candy canes. A string of bulbs runs along the garland:
   unlit in the light theme; in the dark theme they glow warm and twinkle.
   Everything is drawn on one 2D canvas; the pine greenery is drawn once per swag and reused. */
(() => {
  const cv = document.querySelector('canvas.garland'); if (!cv) return;
  const x = cv.getContext('2d'), root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDark = () => root.dataset.theme === 'dark';
  let W = 0, H = 0, D = 1, swags = [], hangs = [], bulbs = [];

  function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let r = seeded(2026);
  const rr = (a, b) => a + r() * (b - a);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];

  /* ---------- a swag: a sagging curve between two anchors ---------- */
  const TOP = -6, SAG = 52, BAND = 32;
  function swagY(s, f) { return TOP + Math.sin(Math.PI * f) * s.sag; }          // f = 0..1 along the swag
  function swagPt(s, f) { return [s.x0 + (s.x1 - s.x0) * f, swagY(s, f)]; }

  function drawGreenery(s) {           // pine sprigs along the swag, rendered once to its own canvas
    const pad = 40, w = s.x1 - s.x0 + pad * 2, h = s.sag + BAND + pad * 2;
    const c = document.createElement('canvas'); c.width = Math.ceil(w * D); c.height = Math.ceil(h * D);
    const g = c.getContext('2d'); g.scale(D, D); g.translate(pad - s.x0, pad - TOP);
    const greens = ['#1f4d2b', '#265c33', '#2e6b3b', '#357a43', '#3f8a4c', '#4a9656'];
    g.lineCap = 'round';
    for (let layer = 0; layer < 3; layer++) {          // dark underlayer first, lighter tips on top
      for (let f = -0.02; f <= 1.02; f += 0.006) {
        const [px, py] = swagPt(s, f), off = rr(-BAND / 2, BAND / 2) * (1 - layer * 0.25);
        const cx = px + rr(-4, 4), cy = py + off;
        const base = rr(-0.6, 0.6) + (r() < .5 ? 0 : Math.PI);           // sprigs point left or right along the swag
        const n = 7 + Math.floor(r() * 5);
        for (let k = 0; k < n; k++) {
          const a = base + rr(-1.1, 1.1), len = rr(7, 15) * (1 - layer * .15);
          g.strokeStyle = greens[Math.min(greens.length - 1, layer * 2 + Math.floor(r() * 2))];
          g.lineWidth = rr(1.1, 1.8);
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); g.stroke();
        }
      }
    }
    // pine cones and berry clusters tucked into the greenery
    for (let i = 0; i < 3; i++) { const [px, py] = swagPt(s, rr(.15, .85)); cone(g, px + rr(-6, 6), py + rr(-4, 8), rr(.7, .95), rr(-.6, .6)); }
    for (let i = 0; i < 4; i++) { const [px, py] = swagPt(s, rr(.08, .92)); berries(g, px + rr(-8, 8), py + rr(-8, 8), 3 + Math.floor(r() * 3)); }
    s.img = c; s.pad = pad;
  }
  function cone(g, cx, cy, k, rot) {
    g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(k, k);
    const grd = g.createLinearGradient(0, -14, 0, 14); grd.addColorStop(0, '#7a4a25'); grd.addColorStop(1, '#4a2a14');
    g.fillStyle = grd; g.beginPath(); g.ellipse(0, 0, 9, 14, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(30,15,5,.55)'; g.lineWidth = 1;
    for (let row = -10; row <= 10; row += 4) for (let col = -6 + (row % 8 ? 2 : 0); col <= 6; col += 4) {
      g.beginPath(); g.arc(col, row, 2.6, 0, Math.PI); g.stroke();
    }
    g.restore();
  }
  function berries(g, cx, cy, n) {
    for (let i = 0; i < n; i++) {
      const bx = cx + rr(-6, 6), by = cy + rr(-5, 5), br = rr(2.6, 3.6);
      const grd = g.createRadialGradient(bx - br * .35, by - br * .35, 0, bx, by, br);
      grd.addColorStop(0, '#ff6b6b'); grd.addColorStop(.5, '#c8102e'); grd.addColorStop(1, '#7a0a1c');
      g.fillStyle = grd; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
    }
  }
  function bow(g, cx, cy) {            // red ribbon bow where two swags meet
    g.save(); g.translate(cx, cy);
    const red = (y0, y1) => { const grd = g.createLinearGradient(0, y0, 0, y1); grd.addColorStop(0, '#e0303f'); grd.addColorStop(1, '#8e0d1f'); return grd; };
    g.fillStyle = red(-8, 40);
    g.beginPath(); g.moveTo(-3, 4); g.lineTo(-13, 38); g.lineTo(-6, 34); g.lineTo(-2, 40); g.lineTo(2, 6); g.fill();   // tails
    g.beginPath(); g.moveTo(3, 4); g.lineTo(14, 36); g.lineTo(7, 33); g.lineTo(3, 39); g.lineTo(-1, 6); g.fill();
    g.fillStyle = red(-12, 12);
    g.beginPath(); g.ellipse(-12, -2, 13, 8, -0.35, 0, Math.PI * 2); g.fill();                                      // loops
    g.beginPath(); g.ellipse(12, -2, 13, 8, 0.35, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(-12, -1, 6, 3, -0.35, 0, Math.PI * 2); g.ellipse(12, -1, 6, 3, 0.35, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b3122a'; g.beginPath(); g.ellipse(0, 0, 5, 6, 0, 0, Math.PI * 2); g.fill();                       // knot
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(-14, -5, 6, 2, -0.4, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /* ---------- hanging ornaments ---------- */
  const KINDS = ['bauble', 'bauble', 'bauble', 'bell', 'star', 'cane', 'cone', 'bauble'];
  const BAUBLE = [['#ff5a6a', '#b0122a', '#4a0510'], ['#e8475a', '#8f1028', '#3a0410'], ['#6fd08a', '#1f7a3e', '#0b2e17'], ['#ffe08a', '#c9962a', '#5c3d0a']];
  function drawHang(o, ax, ay, ang, dark) {
    x.save(); x.translate(ax, ay); x.rotate(ang);
    x.strokeStyle = dark ? 'rgba(220,200,160,.55)' : 'rgba(120,95,60,.7)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, o.len); x.stroke();
    x.translate(0, o.len);
    const s = o.size;
    if (o.kind === 'bauble') {
      const [hi, mid, lo] = o.col, R = s;
      x.fillStyle = '#b89a4a'; x.fillRect(-R * .28, -2, R * .56, R * .3);                      // cap
      x.strokeStyle = '#8a6d2a'; x.beginPath(); x.arc(0, -2, 2.4, Math.PI, 0); x.stroke();
      const grd = x.createRadialGradient(-R * .35, R * .55, R * .1, 0, R, R * 1.05);
      grd.addColorStop(0, hi); grd.addColorStop(.45, mid); grd.addColorStop(1, lo);
      x.fillStyle = grd; x.beginPath(); x.arc(0, R, R, 0, Math.PI * 2); x.fill();
      x.save(); x.beginPath(); x.arc(0, R, R, 0, Math.PI * 2); x.clip();
      x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1.2;
      if (o.pat === 1) { for (let k = -R; k <= R; k += R / 3) { x.beginPath(); x.ellipse(0, R, Math.abs(k) + .1, R, 0, 0, Math.PI * 2); x.stroke(); } }      // ribbed
      if (o.pat === 2) { for (let k = -2 * R; k <= 2 * R; k += R / 2.2) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 2 * R, 2 * R); x.moveTo(k, 2 * R); x.lineTo(k + 2 * R, 0); x.stroke(); } }  // quilted
      x.restore();
      x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(-R * .38, R * .55, R * .18, R * .3, -0.5, 0, Math.PI * 2); x.fill();   // shine
    } else if (o.kind === 'bell') {
      const grd = x.createLinearGradient(-s, 0, s, 0); grd.addColorStop(0, '#8a6512'); grd.addColorStop(.4, '#f3cf62'); grd.addColorStop(1, '#a37a18');
      x.fillStyle = grd; x.beginPath(); x.moveTo(-s * .35, 0); x.quadraticCurveTo(-s * .45, s * .9, -s, s * 1.5); x.lineTo(s, s * 1.5);
      x.quadraticCurveTo(s * .45, s * .9, s * .35, 0); x.closePath(); x.fill();
      x.fillStyle = '#6e4e0c'; x.beginPath(); x.arc(0, s * 1.62, s * .22, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#c8102e'; x.beginPath(); x.ellipse(-5, -1, 5, 3, -.4, 0, Math.PI * 2); x.ellipse(5, -1, 5, 3, .4, 0, Math.PI * 2); x.fill();   // little red bow
    } else if (o.kind === 'star') {
      const grd = x.createRadialGradient(-s * .2, s * .7, 0, 0, s, s * 1.1); grd.addColorStop(0, '#fff3c4'); grd.addColorStop(.5, '#f0c24a'); grd.addColorStop(1, '#9c7316');
      x.fillStyle = grd; x.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 ? s * .45 : s; x.lineTo(Math.cos(a) * rad, s + Math.sin(a) * rad); }
      x.closePath(); x.fill();
    } else if (o.kind === 'cane') {
      x.lineCap = 'round'; x.lineWidth = s * .38;
      const path = () => { x.beginPath(); x.moveTo(s * .55, s * 2.4); x.lineTo(s * .55, s * .7); x.arc(0, s * .7, s * .55, 0, Math.PI, true); };
      x.strokeStyle = '#f7f4ee'; path(); x.stroke();
      x.setLineDash([s * .32, s * .32]); x.strokeStyle = '#d0152f'; path(); x.stroke(); x.setLineDash([]);
    } else if (o.kind === 'cone') {
      cone(x, 0, s * 1.1, s / 12, 0);
    }
    x.restore();
  }

  /* ---------- the string of lights ---------- */
  const LIGHT = [[255, 196, 92], [255, 214, 140], [255, 72, 72], [255, 196, 92], [110, 230, 120], [255, 214, 140]];

  function build() {
    r = seeded(2026); swags = []; hangs = []; bulbs = [];
    const n = Math.max(3, Math.round(W / 330)), span = W / n;
    for (let i = 0; i < n; i++) {
      const s = { x0: i * span - 10, x1: (i + 1) * span + 10, sag: SAG + rr(-6, 8), ph: rr(0, 6.28), i };
      drawGreenery(s); swags.push(s);
      // ornaments hanging from this swag
      const m = 3 + Math.floor(r() * 2);
      for (let k = 0; k < m; k++) {
        const f = (k + .5 + rr(-.18, .18)) / m, kind = pick(KINDS);
        hangs.push({ s, f, kind, len: rr(14, 46) + Math.sin(Math.PI * f) * 6, size: kind === 'bauble' ? rr(11, 17) : kind === 'cane' ? rr(10, 12) : rr(11, 15),
          col: pick(BAUBLE), pat: Math.floor(r() * 3), amp: rr(.05, .1), w: rr(.7, 1.2), ph: rr(0, 6.28) });
      }
      // bulbs along a wire that runs a little below the middle of the swag
      for (let f = 0.04; f < 1; f += 0.085) bulbs.push({ s, f: f + rr(-.015, .015), c: LIGHT[bulbs.length % LIGHT.length], ph: rr(0, 6.28), sp: rr(1.2, 3.2), blink: rr(0, 10) });
    }
  }

  function size() {
    D = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = Math.round(Math.min(190, Math.max(140, innerHeight * .2)));
    cv.width = Math.round(W * D); cv.height = Math.round(H * D); cv.style.height = H + 'px';
    x.setTransform(D, 0, 0, D, 0, 0);
    build();
  }

  let on = isDark() ? 1 : 0, last = performance.now(), raf = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    on += ((isDark() ? 1 : 0) - on) * Math.min(1, dt * 3);
    const dark = on > .5;
    x.clearRect(0, 0, W, H);
    // greenery (each swag bobs a touch on its own) + the wire of lights
    swags.forEach((s) => {
      s.dy = still ? 0 : Math.sin(t * .55 + s.ph) * 1.6;
      x.drawImage(s.img, s.x0 - s.pad, TOP - s.pad + s.dy, s.img.width / D, s.img.height / D);
    });
    x.strokeStyle = dark ? 'rgba(40,60,40,.9)' : 'rgba(40,70,45,.8)'; x.lineWidth = 1.2; x.beginPath();
    swags.forEach((s) => { for (let f = 0; f <= 1.0001; f += .05) { const [px, py] = swagPt(s, f); const y = py + 9 + Math.sin(f * 9 + s.i) * 3 + s.dy; f ? x.lineTo(px, y) : x.moveTo(px, y); } });
    x.stroke();
    // ornaments swing slowly on their strings
    hangs.forEach((o) => {
      const [ax, ay] = swagPt(o.s, o.f), ang = still ? 0 : Math.sin(t * o.w + o.ph) * o.amp;
      drawHang(o, ax, ay + 8 + o.s.dy, ang, dark);
    });
    // bows where the swags meet (on top of the greenery)
    for (let i = 0; i <= swags.length; i++) { const px = i * (W / swags.length); bow(x, px, TOP + 10 + (swags[Math.min(i, swags.length - 1)].dy || 0)); }
    // bulbs: off (glass only) in the light theme, glowing and twinkling in the dark theme
    bulbs.forEach((b) => {
      const [px, py0] = swagPt(b.s, b.f), py = py0 + 9 + Math.sin(b.f * 9 + b.s.i) * 3 + b.s.dy + 4;
      let lvl = still ? 1 : .6 + .4 * Math.sin(t * b.sp + b.ph);
      if (!still && ((t + b.blink) % 9) < .35) lvl *= .15;                  // the odd bulb blinks off for a moment
      const L = on * lvl, [R, G, B] = b.c;
      if (L > .03) {
        const gl = x.createRadialGradient(px, py, 0, px, py, 22);
        gl.addColorStop(0, `rgba(${R},${G},${B},${.55 * L})`); gl.addColorStop(1, `rgba(${R},${G},${B},0)`);
        x.fillStyle = gl; x.beginPath(); x.arc(px, py, 22, 0, Math.PI * 2); x.fill();
      }
      x.fillStyle = '#3a3a30'; x.fillRect(px - 2, py - 7, 4, 4);                                   // socket
      const off = `rgba(${Math.round(R * .55 + 70)},${Math.round(G * .55 + 70)},${Math.round(B * .55 + 70)},.85)`;
      x.fillStyle = L > .03 ? `rgba(${Math.round(R + (255 - R) * L * .5)},${Math.round(G + (255 - G) * L * .5)},${Math.round(B + (255 - B) * L * .5)},${.7 + .3 * L})` : off;
      x.beginPath(); x.ellipse(px, py, 3.2, 5, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.ellipse(px - 1, py - 1.5, 1, 1.8, 0, 0, Math.PI * 2); x.fill();
    });
    if (!still) raf = requestAnimationFrame(frame);
  }
  size(); addEventListener('resize', () => { size(); if (still) frame(performance.now()); });
  if (still) { frame(performance.now()); new MutationObserver(() => { on = isDark() ? 1 : 0; frame(performance.now()); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); }
  else raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (still) return; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
})();
