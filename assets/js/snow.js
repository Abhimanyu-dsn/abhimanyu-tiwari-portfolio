/* Snow on every page: a soft drizzle that settles.
   Flakes are soft, irregular clumps (no fixed shape): each one is drawn from a set of pre-made
   blobs made of a few overlapping soft dots, in many sizes. They drift down in a light wind and
   settle into soft drifts: along the bottom of the page and on top of the Dock (where there is one).
   Every 15 seconds a little plow truck drives in from the left along the bottom, climbs up onto
   the Dock, clears it, drives back down and clears the rest of the bottom before leaving on the right,
   throwing the snow ahead of its blade. The canvas sits above the Dock so the drifts and the truck
   can sit on it; clicks pass through. Reduced motion: snow is shown settled, with no falling or truck. */
(() => {
  if (window.__snow) return; window.__snow = true;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas'); cv.className = 'snow'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:62';
  document.body.appendChild(cv);
  const x = cv.getContext('2d');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const isDark = () => {
    const m = getComputedStyle(document.documentElement).backgroundColor.match(/\d+(\.\d+)?/g);
    if (m && (m.length < 4 || +m[3] > 0)) { const [r, g, b] = m.map(Number); return 0.299 * r + 0.587 * g + 0.114 * b < 128; }
    return document.documentElement.dataset.theme === 'dark';
  };
  let W = 0, H = 0, D = 1, dark = true;

  /* ---------- soft flake shapes: a few overlapping soft dots, all different ---------- */
  const SPR = 36, sprites = [];
  for (let s = 0; s < 28; s++) {
    const c = document.createElement('canvas'); c.width = c.height = SPR; const g = c.getContext('2d');
    const n = 1 + Math.floor(Math.random() * 4), spread = n === 1 ? 0 : rnd(3, 7);
    for (let k = 0; k < n; k++) {
      const cx = SPR / 2 + rnd(-spread, spread), cy = SPR / 2 + rnd(-spread, spread) * 0.8, r = rnd(5, 10) * (n === 1 ? 1.1 : 0.85);
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.45, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, r, r * rnd(0.7, 1), rnd(0, 3), 0, Math.PI * 2); g.fill();
    }
    sprites.push(c);
  }

  /* ---------- falling snow ---------- */
  let flakes = [];
  function flake(any) {
    const z = Math.pow(Math.random(), 1.5);
    return { x: rnd(-20, W + 20), y: any ? rnd(-H, H) : rnd(-40, -8), z, s: 3 + z * 9 + (Math.random() < .08 ? 4 : 0),
      v: 28 + z * 55, sway: rnd(6, 20), ph: rnd(0, 6.28), sp: rnd(.4, 1), rot: rnd(0, 6.28), spin: rnd(-.5, .5), img: sprites[Math.floor(Math.random() * sprites.length)] };
  }

  /* ---------- drifts: height per 4px column, at the bottom and on top of the Dock ---------- */
  const STEP = 4, GMAX = 26, DMAX = 13;
  let ground = [], deck = [], dockR = null, dockAt = 0;
  function readDock() {
    const d = document.querySelector('.dock .dock-glass') || document.querySelector('.dock');
    if (!d) { dockR = null; return; }
    const r = d.getBoundingClientRect(); if (!r.width) { dockR = null; return; }
    const n = Math.max(1, Math.round((r.width - 24) / STEP));
    if (!dockR || deck.length !== n) deck = new Array(n).fill(0);
    dockR = { l: r.left + 12, r: r.right - 12, t: r.top, n };
  }
  function addPile(arr, i, amt, max) {
    const put = (j, a) => { if (j >= 0 && j < arr.length) arr[j] = Math.min(max, arr[j] + a); };
    for (let j = -4; j <= 4; j++) put(i + j, amt * (5 - Math.abs(j)) / 25);
  }
  function relax(arr, k = .18) {         // keep drifts soft and rounded: snow slides off steps and evens out
    for (let i = 0; i < arr.length - 1; i++) { const d = arr[i] - arr[i + 1]; if (Math.abs(d) > .5) { const m = d * k; arr[i] -= m; arr[i + 1] += m; } }
  }
  function softStart(n, lo, hi) {       // gentle rolling drifts to begin with
    const p1 = rnd(0, 6), p2 = rnd(0, 6), f1 = rnd(.02, .05), f2 = rnd(.08, .14);
    return Array.from({ length: n }, (_, i) => lo + (hi - lo) * (.55 + .3 * Math.sin(i * f1 + p1) + .15 * Math.sin(i * f2 + p2)));
  }
  function drawPile(arr, x0, step, base, roundEnds) {
    if (!arr.length) return;
    let peak = 0; for (const v of arr) if (v > peak) peak = v;
    if (peak < .3) return;
    x.beginPath(); x.moveTo(x0, base);
    let prevX = x0, prevY = base;
    for (let i = 0; i < arr.length; i++) {
      let h = arr[i];
      if (roundEnds) { const e = Math.min(i, arr.length - 1 - i); if (e < 4) h *= (e + 1) / 5; }
      const px = x0 + i * step + step / 2, py = base - h;
      x.quadraticCurveTo(prevX, prevY, (prevX + px) / 2, (prevY + py) / 2); prevX = px; prevY = py;
    }
    x.lineTo(x0 + arr.length * step, base); x.closePath();
    const g = x.createLinearGradient(0, base - peak, 0, base);
    g.addColorStop(0, 'rgba(255,255,255,.97)'); g.addColorStop(1, dark ? 'rgba(225,232,245,.92)' : 'rgba(240,243,248,.96)');
    x.save();
    x.shadowColor = dark ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.10)'; x.shadowBlur = dark ? 8 : 4;
    x.fillStyle = g; x.fill(); x.restore();
  }

  /* ---------- the plow truck ---------- */
  const truck = { on: false, x: -140, load: 0, spray: [], next: 6 };
  const RAMP = 80;
  function surface(px) {                // the road: the bottom of the page, up and over the Dock
    const g = H;
    if (!dockR) return g;
    const top = dockR.t, l = dockR.l - 12, r = dockR.r + 12;
    const s = (u) => u * u * (3 - 2 * u);
    if (px < l - RAMP || px > r + RAMP) return g;
    if (px < l) return g + (top - g) * s((px - (l - RAMP)) / RAMP);
    if (px > r) return top + (g - top) * s((px - r) / RAMP);
    return top;
  }
  function clearAt(bx) {                // the blade scrapes whatever drift it is driving over
    let got = 0;
    const onDeck = dockR && bx >= dockR.l && bx <= dockR.r && Math.abs(surface(bx) - dockR.t) < 2;
    if (onDeck) {
      const i0 = Math.floor((bx - dockR.l) / STEP);
      for (let i = i0 - 2; i <= i0 + 1; i++) if (i >= 0 && i < deck.length) { got += deck[i]; deck[i] = 0; }
    } else if (Math.abs(surface(bx) - H) < 2) {
      const i0 = Math.floor(bx / STEP);
      for (let i = i0 - 2; i <= i0 + 1; i++) if (i >= 0 && i < ground.length) { got += ground[i]; ground[i] = 0; }
    }
    return got;
  }
  function rr(a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function drawTruck(t) {
    const tx = truck.x, rear = tx - 24, front = tx + 24;
    const yr = surface(rear), yf = surface(front), ang = Math.atan2(yf - yr, front - rear);
    x.save(); x.translate(tx, (yr + yf) / 2); x.rotate(ang);
    const wheelR = 9, spin = tx / wheelR;
    x.fillStyle = '#2b2b30'; x.fillRect(-36, -16, 70, 8);                                   // chassis
    const bed = x.createLinearGradient(0, -40, 0, -14); bed.addColorStop(0, '#ffc83a'); bed.addColorStop(1, '#e09a00');
    x.fillStyle = bed; rr(-38, -38, 36, 24, 4); x.fill();                                    // dump bed
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let k = -34; k < -4; k += 8) x.fillRect(k, -36, 3, 20);
    const cab = x.createLinearGradient(0, -46, 0, -14); cab.addColorStop(0, '#ffd75a'); cab.addColorStop(1, '#eaa400');
    x.fillStyle = cab; rr(0, -44, 28, 30, 5); x.fill();                                      // cab
    x.fillStyle = '#9fd3f2'; rr(13, -40, 12, 11, 2.5); x.fill();                             // window
    x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(15, -39, 3, 9);
    x.fillStyle = '#3a3a40'; x.fillRect(4, -48, 7, 4);                                       // beacon base
    const blink = (Math.sin(t * 9) + 1) / 2;
    x.fillStyle = `rgb(255,${Math.round(140 + 60 * blink)},20)`; rr(4.5, -53, 6, 5.5, 2.5); x.fill();   // amber beacon
    if (blink > .4) { const gl = x.createRadialGradient(7.5, -50, 0, 7.5, -50, 18); gl.addColorStop(0, `rgba(255,170,40,${.45 * blink})`); gl.addColorStop(1, 'rgba(255,170,40,0)'); x.fillStyle = gl; x.fillRect(-12, -70, 40, 40); }
    x.fillStyle = '#555'; x.fillRect(-5, -50, 3, 10);                                        // exhaust stack
    x.fillStyle = '#3a3a40'; x.fillRect(28, -18, 8, 4);                                      // blade arm
    const bl = x.createLinearGradient(36, 0, 48, 0); bl.addColorStop(0, '#d9480f'); bl.addColorStop(1, '#ff7a2e');
    x.fillStyle = bl; x.beginPath(); x.moveTo(36, -30); x.quadraticCurveTo(50, -26, 48, -2); x.lineTo(38, -2); x.quadraticCurveTo(42, -18, 36, -30); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(44, -24); x.lineTo(45, -6); x.stroke(); x.setLineDash([]);
    if (truck.load > 0.5) {                                                                  // snow pushed ahead of the blade
      const m = Math.min(16, 3 + truck.load * 0.05);
      x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(48 + m * .6, 0, m, m * .6, 0, Math.PI, 0); x.fill();
    }
    [-24, 20].forEach((wx) => {                                                              // wheels
      x.fillStyle = '#16161a'; x.beginPath(); x.arc(wx, -wheelR, wheelR, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#9a9aa2'; x.beginPath(); x.arc(wx, -wheelR, 4, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#5a5a62'; x.lineWidth = 1.5; x.beginPath();
      for (let k = 0; k < 3; k++) { const a = spin + k * 2.09; x.moveTo(wx, -wheelR); x.lineTo(wx + Math.cos(a) * 7, -wheelR + Math.sin(a) * 7); } x.stroke();
    });
    x.restore();
  }

  function size() {
    D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * D); cv.height = Math.round(H * D); x.setTransform(D, 0, 0, D, 0, 0);
    const n = Math.ceil(W / STEP); if (ground.length !== n) ground = Array.from({ length: n }, (_, i) => ground[i] || 0);
    const want = Math.round(Math.min(150, Math.max(50, W * H / 11000)));
    while (flakes.length < want) flakes.push(flake(true)); flakes.length = want;
    readDock();
  }

  let last = performance.now(), raf = 0, chk = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    if ((chk -= dt) <= 0) { dark = isDark(); chk = .5; }
    if ((dockAt -= dt) <= 0) { readDock(); dockAt = .4; }
    const wind = 8 + Math.sin(t * .13) * 10;
    flakes.forEach((f, i) => {                                         // fall, then settle
      f.y += f.v * dt; f.x += (wind * (.4 + f.z) + Math.cos(t * f.sp + f.ph) * f.sway * .5) * dt; f.rot += f.spin * dt;
      const amt = f.s * f.s * 0.45;
      if (dockR && f.x > dockR.l && f.x < dockR.r && f.y > dockR.t - 16 && f.y < dockR.t + 10) {
        const k = Math.floor((f.x - dockR.l) / STEP); if (f.y >= dockR.t - (deck[k] || 0)) { addPile(deck, k, amt, DMAX); flakes[i] = flake(false); return; }
      }
      const g = Math.floor(f.x / STEP);
      if (f.y >= H - (ground[g] || 0) - 1) { addPile(ground, g, amt, GMAX); flakes[i] = flake(false); return; }
      if (f.x > W + 30 || f.x < -30) flakes[i] = flake(false);
    });
    relax(ground); relax(deck); relax(ground); relax(deck);
    truck.next -= dt;                                                  // the plow, every 15 seconds
    if (!truck.on && truck.next <= 0) { truck.on = true; truck.x = -70; truck.load = 0; truck.next = 15; }
    if (truck.on) {
      truck.x += 150 * dt;
      const got = clearAt(truck.x + 46);
      if (got > 0) {
        truck.load += got;
        for (let k = 0; k < Math.min(6, 1 + got * .3); k++) truck.spray.push({ x: truck.x + 50, y: surface(truck.x + 46) - rnd(4, 14), vx: rnd(40, 140), vy: rnd(-120, -40), life: rnd(.5, 1), s: rnd(2, 5) });
      }
      truck.load *= Math.pow(.6, dt);
      if (truck.x > W + 120) truck.on = false;
    }
    for (let k = truck.spray.length - 1; k >= 0; k--) { const p = truck.spray[k]; p.vy += 320 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.life <= 0) truck.spray.splice(k, 1); }

    x.clearRect(0, 0, W, H);
    drawPile(ground, 0, STEP, H, false);
    if (dockR) drawPile(deck, dockR.l, STEP, dockR.t + 1.5, true);
    if (truck.on) drawTruck(t);
    x.fillStyle = 'rgba(255,255,255,.9)';
    truck.spray.forEach((p) => { x.globalAlpha = Math.min(1, p.life * 1.5); x.beginPath(); x.arc(p.x, p.y, p.s, 0, Math.PI * 2); x.fill(); });
    x.globalAlpha = 1;
    flakes.forEach((f) => {
      const s = f.s * 2.2; x.save(); x.globalAlpha = .55 + f.z * .45; x.translate(f.x, f.y); x.rotate(f.rot);
      x.drawImage(f.img, -s / 2, -s / 2, s, s); x.restore();
    });
    if (!still) raf = requestAnimationFrame(frame);
  }
  size(); addEventListener('resize', size);
  // the page starts with some snow already settled
  ground = softStart(ground.length, 4, 12); deck = softStart(deck.length, 3, 8);
  if (still) {                          // settled snow only
    ground = softStart(ground.length, 5, 13);
    const once = () => { dark = isDark(); readDock(); deck = softStart(deck.length, 3, 8); x.clearRect(0, 0, W, H); drawPile(ground, 0, STEP, H, false); if (dockR) drawPile(deck, dockR.l, STEP, dockR.t + 1.5, true); };
    setTimeout(once, 300); new MutationObserver(once).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return;
  }
  raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
})();
