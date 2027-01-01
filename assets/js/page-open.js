/* Opening a case study from the homepage: the page pours out of the project you clicked (the
   "genie" transition, moved here unchanged from dock.js so it works without the Dock), and coming back
   folds the case page into that project's card. Reduced motion: plain navigation. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    setTimeout(go, 1400);                                     // never leave the page half-poured
    genie(src, T, 'open', go).catch(go);
  }
  window.dockOpenPage = openPage;

  // featured cases and the more-work list: same-site case pages only
  document.querySelectorAll('.fw-link, .mw a').forEach((a) => {
    if (a.target === '_blank' || !/^[^:]+\.html$/.test(a.getAttribute('href') || '')) return;
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      const box = a.closest('.fw, .mw'), im = box && box.querySelector('img');
      openPage(a, im && im.getAttribute('src'), (im && im.closest('figure, .mw-img')) || box || a);
    });
  });
  // coming back from a case: it folds into its own card
  addEventListener('pageshow', () => {
    document.querySelectorAll('canvas.genie').forEach((c) => c.remove());
    let back = null; try { back = sessionStorage.getItem('genieBack'); sessionStorage.removeItem('genieBack'); } catch (e) {}
    if (!back || still) return;
    const link = [...document.querySelectorAll('.fw-link, .mw a')].find((a) => (a.getAttribute('href') || '').split('/').pop() === back);
    const box = link && link.closest('.fw, .mw'), im = box && box.querySelector('img');
    if (!im) return;
    box.scrollIntoView({ block: 'center' });
    requestAnimationFrame(() => genie(im.getAttribute('src'), (im.closest('figure, .mw-img') || im).getBoundingClientRect(), 'close', (cv) => cv.remove()));
  });
})();
