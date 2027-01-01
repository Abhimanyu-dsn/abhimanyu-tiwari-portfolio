/* Homepage hero: as you scroll past it, the intro crumbles into ash from its top edge down, the flecks
   taking the colours of the words and highlights they came from (adapted from ash.js; the section
   transitions it also did are not used on this page). Tied to scroll position, so scrolling back
   brings the intro back exactly. Reduced motion: nothing moves. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const START = 92;                                   // the line near the top where pieces start to crumble
  const NS = 'http://www.w3.org/2000/svg';
  const rnd = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v) => Math.max(0, Math.min(1, v));

  const introEl = document.querySelector('.hero');
  const els = ['.hero .eyebrow', '.hero-name', '.hero-copy'].map((q) => document.querySelector(q)).filter(Boolean);
  if (!els.length) return;

  // an empty svg holding one dissolve filter per piece
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  const defs = document.createElementNS(NS, 'defs'); svg.appendChild(defs); document.body.appendChild(svg);
  const GRAD = "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='10' height='100' viewBox='0 0 10 100' preserveAspectRatio='none'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></linearGradient></defs><rect width='10' height='100' fill='url(#g)'/></svg>");

  const items = els.map((el, i) => {
    const f = document.createElementNS(NS, 'filter'); const id = 'ash-f' + i;
    f.setAttribute('id', id); f.setAttribute('x', '-5%'); f.setAttribute('y', '-5%'); f.setAttribute('width', '110%'); f.setAttribute('height', '110%');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = `<feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="${i + 3}" result="noise"/>
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.3" result="n"/>
      <feImage href="${GRAD}" x="0" y="0" width="100" height="100" preserveAspectRatio="none" result="g"/>
      <feComposite in="n" in2="g" operator="arithmetic" k2="0.3" k3="0.7" result="c"/>
      <feComponentTransfer in="c" result="m"><feFuncA type="linear" slope="-12" intercept="12"/></feComponentTransfer>
      <feComposite in="SourceGraphic" in2="m" operator="in"/>`;
    defs.appendChild(f);
    return { el, f, i, img: f.querySelector('feImage'), fa: f.querySelector('feFuncA'), parts: null, p: 0, forced: null, wind: 1, on: false,
      intro: true, head: el.matches('.eyebrow') };
  });

  /* a rough paint of the piece on a canvas: backgrounds, images/video frames and the text itself,
     so ash can be sampled from real pixels and keep their colours */
  function paint(el) {
    const R = el.getBoundingClientRect(), w = Math.max(1, Math.round(R.width)), h = Math.max(1, Math.round(R.height));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    const all = [el, ...el.querySelectorAll('*')];
    for (const n of all) {
      const cs = getComputedStyle(n); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      const r = n.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const x0 = r.left - R.left, y0 = r.top - R.top;
      const bg = cs.backgroundColor; const m = bg.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0.05)) {
        g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(x0, y0, r.width, r.height, parseFloat(cs.borderTopLeftRadius) || 0) : g.rect(x0, y0, r.width, r.height); g.fill();
      }
      if ((n.tagName === 'IMG' && n.complete && n.naturalWidth) || (n.tagName === 'VIDEO' && n.readyState >= 2)) {
        const iw = n.naturalWidth || n.videoWidth, ih = n.naturalHeight || n.videoHeight;
        const sc = Math.max(r.width / iw, r.height / ih), sw = r.width / sc, sh = r.height / sc;     // object-fit: cover
        try { g.drawImage(n, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x0, y0, r.width, r.height); } catch (e) {}
      }
    }
    // the text, glyph by glyph, in its own colour and font
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const range = document.createRange();
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const txt = t.nodeValue; if (!txt.trim()) continue;
      const cs = getComputedStyle(t.parentElement); if (cs.visibility === 'hidden') continue;
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color; g.textBaseline = 'alphabetic';
      for (let k = 0; k < txt.length; k++) {
        if (txt[k] === ' ' || txt[k] === '\n') continue;
        range.setStart(t, k); range.setEnd(t, k + 1); const r = range.getBoundingClientRect(); if (!r.width) continue;
        g.fillText(txt[k], r.left - R.left, r.bottom - R.top - r.height * 0.22);
      }
    }
    return { g, w, h };
  }
  function build(it) {
    const { g, w, h } = paint(it.el); let d;
    try { d = g.getImageData(0, 0, w, h).data; } catch (e) { it.parts = []; return; }
    const pts = [];
    for (let y = 0; y < h; y += 2) for (let x0 = (y & 2) ? 1 : 0; x0 < w; x0 += 2) { const o = (y * w + x0) * 4; if (d[o + 3] > 90) pts.push(o); }
    const r = rnd(it.i * 977 + 13), n = Math.min(1100, Math.max(60, Math.round(pts.length / 6)));
    it.parts = Array.from({ length: Math.min(n, pts.length) }, () => {
      const o = pts[Math.floor(r() * pts.length)], px = (o / 4) % w, py = Math.floor(o / 4 / w);
      const u = px / w, dy = py / h;
      return { u, dy, b: Math.max(0, (0.42 + 0.7 * dy - 0.3 * r()) / 1.3),          // when the mask reaches this spot
        col: `${d[o]},${d[o + 1]},${d[o + 2]}`, vx: .3 + r() * 1.2, vy: .5 + r() * 1.3, sway: r() * 6.28,
        s: .7 + r() * 1.5, k: .4 + r() * .6, rot: r() * 3.14, spin: (r() - .5) * 7 };
    });
  }
  new MutationObserver(() => items.forEach((it) => { it.parts = null; })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('resize', () => items.forEach((it) => { it.parts = null; }));

  /* dissolve progress p (0 whole, 1 gone) -> mask threshold; size the gradient to the piece */
  function apply(it, p) {
    if (p <= 0.001) { if (it.on) { it.el.style.filter = ''; it.el.style.visibility = ''; it.on = false; } return; }
    if (p >= 0.999) { it.el.style.visibility = 'hidden'; it.on = true; return; }
    const w = it.el.offsetWidth, h = it.el.offsetHeight;
    it.img.setAttribute('width', w); it.img.setAttribute('height', h);
    const t = 1.12 - p * 1.3;                          // threshold sweeps down the piece as p grows
    it.fa.setAttribute('intercept', (12 * t + 0.5).toFixed(3));
    it.el.style.visibility = ''; it.el.style.filter = `url(#${it.f.id})`; it.on = true;
  }

  /* ash flecks: where each one is depends only on p, so going back is exact */
  const cv = document.createElement('canvas'); cv.className = 'ash'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50';
  document.body.appendChild(cv); const x = cv.getContext('2d'); let W = 0, H = 0, D = 1;
  const size = () => { D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; x.setTransform(D, 0, 0, D, 0, 0); };
  size(); addEventListener('resize', () => { size(); draw(); });
  const dark = () => document.documentElement.dataset.theme === 'dark';

  function flecks(it, p) {
    if (p <= 0 || p >= 1.4) return;
    if (!it.parts) build(it);
    const r = it.el.getBoundingClientRect(); if (!r.width) return;
    const blow = it.wind < 0, life = blow ? .45 : .36;
    for (const q of it.parts) {
      const age = (p - q.b) / life; if (age <= 0 || age >= 1) continue;
      const ox = r.left + q.u * r.width, oy = r.top + q.dy * r.height;
      const e = age * age;
      const px = ox + it.wind * (q.vx * (blow ? 300 : 150) * e + Math.sin(q.sway + age * 5) * 10);
      const py = oy - q.vy * (blow ? 130 : 170) * e - age * 22;
      const a = (1 - age) * (1 - age * .3), s = q.s * (1 - age * .5);
      x.save(); x.translate(px, py); x.rotate(q.rot + q.spin * age);
      x.fillStyle = `rgba(${q.col},${a})`;                                  // the colour of the spot it came from
      x.fillRect(-s, -s * q.k, s * 2, s * 2 * q.k);
      x.restore();
    }
  }

  function scrollP(it) {
    if (it.intro && introEl) {                          // the intro starts to crumble with the very first bit of scroll
      const end = introEl.getBoundingClientRect().bottom + scrollY;
      return clamp(scrollY / Math.max(120, end * (it.head ? .45 : .8)));
    }
    const r = it.el.getBoundingClientRect(); if (!r.height) return 0;
    return clamp((START - r.top) / (r.height * 0.85 + 30));
  }
  function draw() {
    x.clearRect(0, 0, W, H);
    for (const it of items) {
      const p = it.forced != null ? it.forced : scrollP(it);
      it.p = p; apply(it, p); flecks(it, p);
    }
  }
  // drawn only when the page scrolls or resizes (nothing moves on its own)
  let ticking = false;
  const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; draw(); }); };
  if (!still) { addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); draw(); }

  function refresh(list) { for (const it of items) if (list.includes(it.el) && it.p <= 0) it.parts = null; }
  window.AshNav = { refresh };
})();
