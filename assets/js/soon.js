/* Coming soon popup, on the homepage and every case page. Anything that opens a coming-soon case
   (a [data-soon] button, or a link to that case's page, e.g. Chomp's "Next") shows the same popup:
   the card says it's coming soon, burns into ash (the hero's dissolve and flecks, driven by time),
   and the live case studies are offered instead. Reduced motion: no burn, both are shown together.
   Data: window.SOON_DATA from soon-data.js (written by build_editorial.py). */
(() => {
  const DATA = window.SOON_DATA; if (!DATA) return;
  const here = location.pathname.split('/').pop() || 'index.html';
  const pageOf = Object.fromEntries(Object.entries(DATA.pages || {}).map(([n, h]) => [h, n]));
  const target = (el) => {
    const b = el.closest('[data-soon]'); if (b) return b.dataset.soon;
    const a = el.closest('a[href]'); if (!a || a.target === '_blank') return null;
    const file = (a.getAttribute('href') || '').split('#')[0].split('?')[0].split('/').pop();
    return pageOf[file] || null;
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rnd = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const SHOW = 1500, BURN = 2600;                    // ms the card is read, ms it takes to burn

  // the live case studies, from the page's own project list
  const live = (DATA.live || []).filter((p) => p.href !== here);    // never offer the page you're on
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  const dlg = document.createElement('dialog');
  dlg.className = 'soon-dlg'; dlg.setAttribute('aria-labelledby', 'soon-dlg-h');
  dlg.innerHTML = `<button type="button" class="soon-x">Close</button>
    <div class="soon-stage">
      <div class="soon-card"><p class="soon-k">Coming soon</p><h2 id="soon-dlg-h"></h2><span class="soon-rule" aria-hidden="true"></span></div>
      <div class="soon-more" aria-live="polite"><div>
        <p class="soon-k">Other projects</p>
        <ul>${live.map((p, i) => `<li><a href="${esc(p.href)}">
          <img src="${esc(p.img)}" alt="" loading="lazy"><span class="sm-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <span class="sm-t"><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></span>${arrow}</a></li>`).join('')}</ul>
      </div></div>
    </div>`;
  document.body.appendChild(dlg);
  const card = dlg.querySelector('.soon-card'), head = card.querySelector('h2');
  const more = dlg.querySelector('.soon-more > div'), stage = dlg.querySelector('.soon-stage');

  // one dissolve filter for the card
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  const GRAD = "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='10' height='100' viewBox='0 0 10 100' preserveAspectRatio='none'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></linearGradient></defs><rect width='10' height='100' fill='url(#g)'/></svg>");
  svg.innerHTML = `<defs><filter id="soon-burn" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="7" result="noise"/>
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.3" result="n"/>
    <feImage href="${GRAD}" x="0" y="0" width="100" height="100" preserveAspectRatio="none" result="g"/>
    <feComposite in="n" in2="g" operator="arithmetic" k2="0.3" k3="0.7" result="c"/>
    <feComponentTransfer in="c" result="m"><feFuncA type="linear" slope="-12" intercept="12"/></feComponentTransfer>
    <feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs>`;
  document.body.appendChild(svg);
  const fImg = svg.querySelector('feImage'), fA = svg.querySelector('feFuncA');

  // flecks are drawn on a canvas inside the dialog so they sit above the backdrop
  const cv = document.createElement('canvas'); cv.className = 'soon-ash'; cv.setAttribute('aria-hidden', 'true');
  dlg.appendChild(cv); const x = cv.getContext('2d'); let D = 1;
  const size = () => { D = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * D; cv.height = innerHeight * D; x.setTransform(D, 0, 0, D, 0, 0); };

  // sample the card's real pixels (its background, rule and letters) so the ash keeps their colours
  function sample() {
    const R = card.getBoundingClientRect(), w = Math.max(1, Math.round(R.width)), h = Math.max(1, Math.round(R.height));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    for (const n of [card, ...card.querySelectorAll('*')]) {
      const cs = getComputedStyle(n), r = n.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const m = cs.backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0.05)) { g.fillStyle = cs.backgroundColor; g.fillRect(r.left - R.left, r.top - R.top, r.width, r.height); }
    }
    const tw = document.createTreeWalker(card, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const cs = getComputedStyle(t.parentElement), txt = t.nodeValue;
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color;
      for (let k = 0; k < txt.length; k++) {
        if (!txt[k].trim()) continue; range.setStart(t, k); range.setEnd(t, k + 1);
        const r = range.getBoundingClientRect(); if (r.width) g.fillText(txt[k], r.left - R.left, r.bottom - R.top - r.height * 0.22);
      }
    }
    let d; try { d = g.getImageData(0, 0, w, h).data; } catch (e) { return []; }
    const pts = [];
    for (let y = 0; y < h; y += 2) for (let x0 = (y & 2) ? 1 : 0; x0 < w; x0 += 2) { const o = (y * w + x0) * 4; if (d[o + 3] > 90) pts.push(o); }
    const r = rnd(41), n = Math.min(1400, Math.max(80, Math.round(pts.length / 5)));
    return Array.from({ length: Math.min(n, pts.length) }, () => {
      const o = pts[Math.floor(r() * pts.length)], px = (o / 4) % w, py = Math.floor(o / 4 / w), dy = py / h;
      return { u: px / w, dy, b: Math.max(0, (0.42 + 0.7 * dy - 0.3 * r()) / 1.3), col: `${d[o]},${d[o + 1]},${d[o + 2]}`,
        vx: .3 + r() * 1.2, vy: .5 + r() * 1.3, sway: r() * 6.28, s: .7 + r() * 1.5, k: .4 + r() * .6, rot: r() * 3.14, spin: (r() - .5) * 7 };
    });
  }

  let timers = [], raf = 0, parts = null, rect = null;
  function frame(p) {
    // the card: a ragged edge sweeps down it
    if (p < 0.999) {
      fImg.setAttribute('width', card.offsetWidth); fImg.setAttribute('height', card.offsetHeight);
      fA.setAttribute('intercept', (12 * (1.12 - p * 1.3) + 0.5).toFixed(3));
      card.style.filter = 'url(#soon-burn)';
    } else card.style.visibility = 'hidden';
    // the flecks lift off where the edge passes and drift up and to the right
    x.clearRect(0, 0, innerWidth, innerHeight);
    for (const q of parts) {
      const age = (p - q.b) / 0.36; if (age <= 0 || age >= 1) continue;
      const e = age * age, ox = rect.left + q.u * rect.width, oy = rect.top + q.dy * rect.height;
      const a = (1 - age) * (1 - age * .3), s = q.s * (1 - age * .5);
      x.save(); x.translate(ox + q.vx * 150 * e + Math.sin(q.sway + age * 5) * 10, oy - q.vy * 170 * e - age * 22);
      x.rotate(q.rot + q.spin * age); x.fillStyle = `rgba(${q.col},${a})`; x.fillRect(-s, -s * q.k, s * 2, s * 2 * q.k); x.restore();
    }
  }
  function burn() {
    size(); rect = card.getBoundingClientRect(); parts = sample();
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1.4, (now - t0) / BURN * 1.4); frame(p);
      if (p >= 0.75 && !shown) reveal();
      if (p < 1.4) raf = requestAnimationFrame(step); else x.clearRect(0, 0, innerWidth, innerHeight);
    };
    raf = requestAnimationFrame(step);
  }
  let shown = false;
  function reveal() { shown = true; stage.classList.add('is-more'); }
  function reset() {
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
    card.style.filter = ''; card.style.visibility = ''; shown = false;
    stage.classList.remove('is-more', 'is-still'); x.clearRect(0, 0, cv.width, cv.height);
  }

  let opener = null;
  function openFor(name, from) {
    opener = from; reset(); head.textContent = name;
    if (dlg.open) dlg.close();
    dlg.showModal(); dlg.querySelector('.soon-x').focus();
    if (still) { stage.classList.add('is-still'); reveal(); return; }
    timers.push(setTimeout(burn, SHOW));
  }
  // capture phase, so the page-open transition and other link handlers never see these clicks
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (dlg.contains(e.target)) return;
    const name = target(e.target); if (!name) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openFor(name, e.target.closest('a,button') || e.target);
  }, true);
  window.SoonPopup = { open: (name) => openFor(name, document.activeElement) };
  dlg.querySelector('.soon-x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { reset(); if (opener) opener.focus(); });
})();
