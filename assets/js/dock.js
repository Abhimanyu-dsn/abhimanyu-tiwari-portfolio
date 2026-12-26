/* Dock: open a stack's fan on hover (mouse) or tap/Enter (touch, keyboard); live Bengaluru clock;
   Selected work pages four projects at a time along the curve; project pages open and close with a Genie effect. */
(() => {
  const dock = document.querySelector('.dock'); if (!dock) return;
  const items = [...dock.querySelectorAll('.dk-item')];
  const canHover = matchMedia('(hover: hover)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const main = document.querySelector('main');
  let openItem = null, tIn = null, tOut = null;
  const scrim = document.createElement('div'); scrim.className = 'dock-scrim'; document.body.appendChild(scrim);

  const wFan = dock.querySelector('#fan-work');
  const wCards = wFan ? [...wFan.querySelectorAll('.fan-i')] : [];

  /* ---------- placing a fan: side margin if it fits, else above the bar ---------- */
  function visibleCards(fan) { return [...fan.querySelectorAll('.fan-i')].filter((a) => !a.classList.contains('pre') && !a.classList.contains('post')); }
  function extent(fan) {
    let a = Infinity, b = -Infinity;
    visibleCards(fan).forEach((i) => i.querySelectorAll('.fan-card,.fan-lbl').forEach((e) => { const r = e.getBoundingClientRect(); a = Math.min(a, r.left); b = Math.max(b, r.right); }));
    return [a, b];
  }
  function measure(item, fan) {                                       // lay the fan out instantly, read it, put it back
    fan.classList.add('measure'); item.classList.add('open');
    const e = extent(fan), anc = fan.getBoundingClientRect();
    let top = Infinity;                                               // heading: the next slot on the curve, above everything
    const vis = visibleCards(fan), n = vis.length;
    vis.forEach((i) => { const r = i.querySelector('.fan-card').getBoundingClientRect(), l = i.querySelector('.fan-lbl'), lt = l ? l.getBoundingClientRect().top : Infinity; top = Math.min(top, r.top, lt); });
    const m = Math.max(1, n - 1); fan.style.setProperty('--hn', n); fan.style.setProperty('--hxc', (n * n * 3.2 * Math.min(1, 60 / (3.2 * m * m))).toFixed(1) + 'px'); fan.style.setProperty('--hr', (n * 2.4 * Math.min(1, 4 / m)).toFixed(1) + 'deg');
    fan.style.setProperty('--hy', Math.round(anc.top - top + 14) + 'px');
    const h = fan.querySelector('.fan-h'); if (h) { const r = h.getBoundingClientRect(); e[0] = Math.min(e[0], r.left); e[1] = Math.max(e[1], r.right); }
    item.classList.remove('open'); void fan.offsetWidth; fan.classList.remove('measure');
    return e;
  }
  function place(item) {
    const fan = item.querySelector('.fan'), btn = item.querySelector('.dk-btn');
    const r = btn.getBoundingClientRect(), cx = r.left + r.width / 2, vw = innerWidth;
    const m = main.getBoundingClientRect(), left = cx < vw / 2;
    fan.style.setProperty('--shift', '0px');
    fan.style.setProperty('--dir', left ? -1 : 1); fan.dataset.lbl = left ? 'left' : 'right';
    const g = left ? [12, m.left - 20] : [m.right + 20, vw - 12];
    fan.classList.remove('wide-side');
    let [a, b] = measure(item, fan);
    if (b - a > g[1] - g[0] && fan.querySelector('.f-row')) { fan.classList.add('wide-side'); [a, b] = measure(item, fan); }
    if (g[1] - g[0] > 120 && b - a <= g[1] - g[0]) {
      fan.classList.add('side-mode'); scrim.classList.remove('on');
      fan.style.setProperty('--shift', Math.round((g[0] + g[1]) / 2 - (a + b) / 2) + 'px');
      return;
    }
    fan.classList.remove('side-mode'); fan.classList.toggle('wide-side', !!fan.querySelector('.f-row')); scrim.classList.add('on');
    fan.style.setProperty('--dir', cx > vw * 0.62 ? -1 : 1); fan.dataset.lbl = left ? 'right' : 'left';
    [a, b] = measure(item, fan);
    let s = 0; if (a < 8) s = 8 - a; else if (b > vw - 8) s = vw - 8 - b;
    fan.style.setProperty('--shift', s + 'px');
  }
  const WR = () => window.WorkRail;
  const isWork = (item) => item && item.dataset.key === 'work' && WR();
  let railMode = null;
  function open(item) {
    if (openItem === item) return; close();
    openItem = item;
    if (isWork(item)) { railMode = WR().show(); scrim.classList.toggle('on', railMode === 'over'); }   // Selected work: the curved rail (or the full curve)
    else place(item);
    item.classList.add('open');
    item.querySelector('.dk-btn').setAttribute('aria-expanded', 'true');
  }
  function close() {
    if (!openItem) return;
    const it = openItem; openItem = null;
    scrim.classList.remove('on');
    if (isWork(it)) { WR().hide(); railMode = null; } else it.querySelector('.fan').style.setProperty('--shift', '0px');
    it.classList.remove('open');
    it.querySelector('.dk-btn').setAttribute('aria-expanded', 'false');
  }
  items.forEach((item) => {
    const btn = item.querySelector('.dk-btn');
    btn.addEventListener('click', () => {
      if (isWork(item)) { clearTimeout(tIn); clearTimeout(tOut); if (openItem !== item) { openItem && close(); openItem = item; item.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); } WR().openAll(); return; }
      openItem === item ? close() : open(item);
    });
    if (canHover) {
      item.addEventListener('mouseenter', () => { clearTimeout(tOut); clearTimeout(tIn); tIn = setTimeout(() => open(item), 90); });
      item.addEventListener('mouseleave', () => { clearTimeout(tIn); if (isWork(item) && WR().isOverlayOpen()) return; tOut = setTimeout(() => { if (openItem === item) close(); }, 450); });
    }
    item.querySelectorAll('a.fan-i').forEach((a) => a.addEventListener('click', () => setTimeout(close, 50)));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openItem && !(WR() && WR().isOverlayOpen())) { const b = openItem.querySelector('.dk-btn'); close(); b.focus(); } });
  const inRail = (t) => !!(WR() && (WR().el.contains(t) || WR().overlay.contains(t)));
  document.addEventListener('pointerdown', (e) => { if (openItem && !openItem.contains(e.target) && !inRail(e.target)) close(); });
  dock.addEventListener('focusout', (e) => { if (openItem && !openItem.contains(e.relatedTarget) && !inRail(e.relatedTarget)) close(); });
  if (WR()) {                                                        // moving from the icon onto the rail keeps it open
    WR().el.addEventListener('mouseenter', () => clearTimeout(tOut));
    WR().el.addEventListener('mouseleave', () => { if (WR().isOverlayOpen()) return; tOut = setTimeout(() => { if (openItem && openItem.dataset.key === 'work') close(); }, 450); });
    const more = WR().el.querySelector('.prail-more'); if (more) more.addEventListener('click', () => clearTimeout(tOut));
    window.dockClosed = () => { if (openItem && openItem.dataset.key === 'work') { const it = openItem; openItem = null; it.classList.remove('open'); it.querySelector('.dk-btn').setAttribute('aria-expanded', 'false'); } };
  }

  /* ---------- Genie: a page pours out of its card when opened, and back into the Dock when closed ---------- */
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const smooth = (u) => u * u * (3 - 2 * u);
  function loadImg(src) { return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
  /* the page that pours is a sheet of the site's paper (grain, soft edge shading), not the banner image,
     so nothing gets stretched or pixelated while it bends */
  function paperSheet(vw, vh, dpr) {
    const root = document.documentElement, dark = root.dataset.theme === 'dark';
    const cs = getComputedStyle(root), paper = (cs.getPropertyValue('--paper') || '').trim() || (dark ? '#121211' : '#f8f6f1');
    const pg = document.createElement('canvas'); pg.width = Math.round(vw * dpr); pg.height = Math.round(vh * dpr);
    const g = pg.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = dark ? '#1b1b19' : paper; g.fillRect(0, 0, vw, vh);
    // paper fibre grain
    const tile = document.createElement('canvas'); tile.width = tile.height = 160; const tg = tile.getContext('2d'), id = tg.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255 | 0; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = dark ? 16 : 22; }
    tg.putImageData(id, 0, 0); g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(0, 0, vw, vh);
    // light falling across the sheet, darker towards the edges
    let gr = g.createLinearGradient(0, 0, vw, vh); gr.addColorStop(0, dark ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.5)'); gr.addColorStop(.6, 'rgba(255,255,255,0)'); gr.addColorStop(1, dark ? 'rgba(0,0,0,.35)' : 'rgba(80,70,50,.10)');
    g.fillStyle = gr; g.fillRect(0, 0, vw, vh);
    gr = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .35, vw / 2, vh / 2, Math.max(vw, vh) * .75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, dark ? 'rgba(0,0,0,.45)' : 'rgba(60,50,30,.14)');
    g.fillStyle = gr; g.fillRect(0, 0, vw, vh);
    g.strokeStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(60,50,30,.18)'; g.lineWidth = 1.5; g.strokeRect(.75, .75, vw - 1.5, vh - 1.5);
    return pg;
  }
  async function genie(src, T, mode, done) {
    const vw = innerWidth, vh = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    const pageC = paperSheet(vw, vh, dpr);
    const cv = document.createElement('canvas'); cv.className = 'genie'; cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); document.body.appendChild(cv);
    const c = cv.getContext('2d'), band = 1; c.scale(dpr, dpr); c.imageSmoothingQuality = 'high';
    // the funnel always narrows toward the target; when the target is in the top half, work upside down
    const cy = (T.top + T.bottom) / 2, flip = cy < vh / 2;
    const top = Math.max(0, Math.min(vh, flip ? vh - T.bottom : T.top)), bot = Math.max(top + 1, Math.min(vh, flip ? vh - T.top : T.bottom));
    const tL = Math.max(0, T.left), tR = Math.min(vw, T.right);
    function frame(p) {
      const a = ease(clamp(p / 0.55)), b = ease(clamp((p - 0.28) / 0.72));
      const Hd = vh + (bot - vh) * a, shift = b * bot;                 // squeeze toward the target, then pour into it
      c.clearRect(0, 0, vw, vh);
      for (let y = 0; y < vh; y += band) {
        if (b > 0 && y >= bot) break;
        const rr = (y - shift) / Hd; if (rr < 0 || rr > 1) continue;
        const kk = a * smooth(clamp(y / Math.max(1, top)));
        const l = kk * tL, r = vw + (tR - vw) * kk, sh = Math.max(1, band * vh / Hd);
        const sy = flip ? vh - rr * vh - sh : rr * vh, dy = flip ? vh - y - band : y;
        c.drawImage(pageC, 0, Math.max(0, sy) * dpr, vw * dpr, sh * dpr, l, dy, r - l, band + .6);
      }
    }
    frame(mode === 'close' ? 0 : 1);
    const dur = 600, t0 = performance.now();
    (function step(now) {
      const t = clamp((now - t0) / dur), p = mode === 'close' ? t : 1 - t; frame(p);
      if (t < 1) requestAnimationFrame(step); else done && done(cv);
    })(t0);
  }
  function openPage(a, src, fromEl) {
    const href = a.getAttribute('href');
    if (still || !src) { location.href = href; return; }
    const T = (fromEl || a).getBoundingClientRect();
    try { sessionStorage.setItem('genieIn', src); } catch (e) {}
    let gone = false; const go = () => { if (!gone) { gone = true; location.href = href; } };
    close(); setTimeout(go, 1400);                                     // never leave the page half-poured
    genie(src, T, 'open', go).catch(go);
  }
  window.dockOpenPage = openPage;
  // projects in the Selected work grid
  [...wCards, ...document.querySelectorAll('#work a.card')].forEach((a) => {
    if (a.target === '_blank' || !/^[^:]+\.html$/.test(a.getAttribute('href') || '')) return;
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); const im = a.querySelector('img');
      openPage(a, im && im.getAttribute('src'), a.querySelector('.fan-card') || im || a);
    });
  });
  // coming back from a project: it folds into the Selected work icon
  function genieBack() {
    document.querySelectorAll('canvas.genie').forEach((c) => c.remove());
    let back = null; try { back = sessionStorage.getItem('genieBack'); sessionStorage.removeItem('genieBack'); } catch (e) {}
    if (!back || still) return;
    const strip = (h) => (h || '').split('/').pop().replace(/\.html$/, '');
    const proj = (window.PROJECTS || []).find((p) => !p.ext && strip(p.href) === strip(back)); const icon = dock.querySelector('[data-key="work"] .dk-btn');
    if (!proj || !icon) return;
    genie(proj.img, icon.getBoundingClientRect(), 'close', (cv) => { cv.remove(); icon.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' }); });
  }
  addEventListener('pageshow', genieBack);

  /* ---------- Bengaluru time (IST) ---------- */
  const hh = dock.querySelector('.aclock .hh'), mh = dock.querySelector('.aclock .mh');
  const big = dock.querySelector('[data-clock-big]'), date = dock.querySelector('[data-clock-date]');
  const tf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
  const df = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
  function tick() {
    const now = new Date(), t = tf.format(now), [h, m] = t.split(':').map(Number);
    if (hh) hh.style.transform = `rotate(${(h % 12) * 30 + m * 0.5}deg)`;
    if (mh) mh.style.transform = `rotate(${m * 6}deg)`;
    if (big) big.textContent = t; if (date) date.textContent = df.format(now);
    const b = dock.querySelector('[data-key="time"] .dk-btn'); if (b) b.setAttribute('aria-label', 'Time in Bengaluru: ' + t);
  }
  tick(); setInterval(tick, 15000);
})();
