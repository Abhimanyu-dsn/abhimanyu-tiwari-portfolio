/* Home: Selected work as three folders on the left.
   The folders are hidden at first; hovering the Dock's Selected work icon brings them in from the left
   (the intro stays in the middle). Moving onto the folders slides the intro over to the right.
   Clicking anywhere else on the page puts the folders away and brings the intro back to the middle.
   Hovering (or focusing, or tapping) a folder opens it: the folder comes forward with a brighter edge,
   the other two fall back, and a glass canvas grows out of its right edge toward the middle of the page,
   dealing that category's three projects in one by one. Moving between the folder and its canvas keeps
   it open; leaving both closes it. Only one folder is open at a time; hovering another swaps the projects.
   A click on a folder keeps it open until you click outside or press Esc.
   The Dock's Selected work icon opens the first folder. Replaces the earlier column (worknav.js). */
(() => {
  const P = window.PROJECTS || []; if (!P.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const find = (n) => P.find((p) => p.name.toLowerCase().startsWith(n.toLowerCase()));
  // Baskit and NameGenius have no pages or images on the site yet, so CRED · CREDex and Jobhunt stand in for them
  const CATS = [
    { name: 'Complex systems, made usable', items: ['Harmony', 'FlytBase', 'BattleXO'] },
    { name: 'Everyday apps, rethought', items: ['Chomp', 'CRED', 'Zepto'] },
    { name: 'Things I built', items: ['PixelPeek', 'Canoe Rush', 'Jobhunt'] },
  ].map((c) => ({ ...c, projects: c.items.map(find).filter(Boolean) }));
  // card previews composed from each project's own screens (assets/site-build/compose_banners.py)
  const BANNER = { harmony: 'harmony', flytbase: 'flytbase', battlexo: 'battlexo', chomp: 'chomp', cred: 'cred', zepto: 'zepto', pixelpeek: 'pixelpeek', canoe: 'canoe', jobhunt: 'jobhunt' };
  const banner = (p) => { const k = Object.keys(BANNER).find((n) => p.name.toLowerCase().replace(/\s/g, '').startsWith(n)); return k ? `assets/v2/banners/bn-${BANNER[k]}.webp` : p.img; };

  /* sound removed: every step is silent now */
  const sfx = { open() {}, cards() {}, swap() {}, close() {}, go() {}, arrive() {}, away() {} };

  /* ---------- markup ---------- */
  const nav = document.createElement('nav'); nav.className = 'fnav'; nav.setAttribute('aria-label', 'Selected work');
  nav.innerHTML = `<div class="f-stack">${CATS.map((c, k) => `
      <button type="button" class="folder" data-k="${k}" aria-expanded="false" aria-controls="f-canvas">
        <svg class="f-shape" aria-hidden="true"><defs><linearGradient id="fg${k}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="f-g0"/><stop offset="1" class="f-g1"/></linearGradient></defs><path fill="url(#fg${k})"/></svg>
        <span class="f-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l1.8 2h9a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/></svg></span>
        <span class="f-title">${esc(c.name)}</span><span class="f-count">${c.projects.length} projects</span>
      </button>`).join('')}</div>
    <section class="f-canvas" id="f-canvas" aria-live="polite" hidden>
      <header class="fc-head"><div><p class="fc-title"></p><p class="fc-count"></p></div>
        <button type="button" class="fc-next" aria-label="Next category"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></header>
      <div class="fc-cards"></div>
    </section>`;
  const main = document.querySelector('main#top');
  (main ? main.after(nav) : document.body.appendChild(nav));
  const folders = [...nav.querySelectorAll('.folder')], canvas = nav.querySelector('.f-canvas');
  canvas.querySelector('.fc-next').addEventListener('click', () => { if (active >= 0) open((active + 1) % CATS.length, 'pin'); });
  const cTitle = canvas.querySelector('.fc-title'), cCount = canvas.querySelector('.fc-count'), cCards = canvas.querySelector('.fc-cards');

  /* folder silhouette: a tab on the top-left that slopes down into the body; drawn to each folder's size */
  function shape(f) {
    const w = f.offsetWidth, h = f.offsetHeight; if (!w || !h) return;
    const r = 16, th = 22, tw = Math.min(w * 0.46, 118), s = 20;
    const d = `M0.75 ${r} Q0.75 0.75 ${r} 0.75 H${tw - 8} Q${tw} 0.75 ${tw + 5} 6 L${tw + s - 5} ${th - 5} Q${tw + s} ${th} ${tw + s + 8} ${th}`
      + ` H${w - r} Q${w - 0.75} ${th} ${w - 0.75} ${th + r} V${h - r} Q${w - 0.75} ${h - 0.75} ${w - r} ${h - 0.75} H${r} Q0.75 ${h - 0.75} 0.75 ${h - r} Z`;
    const svg = f.querySelector('.f-shape'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.querySelector('path').setAttribute('d', d);
  }
  const ro = new ResizeObserver(() => { folders.forEach(shape); if (active >= 0) place(active); });
  folders.forEach((f) => ro.observe(f));

  /* ---------- open / swap / close ---------- */
  let active = -1, pinned = false, tClose = 0;
  const wide = () => innerWidth >= 1000;
  function fill(k) {
    const c = CATS[k]; cTitle.textContent = c.name; cCount.textContent = `${c.projects.length} projects`;
    cCards.innerHTML = c.projects.map((p, i) => `<a class="fc-card" href="${esc(p.href)}" style="--i:${i}"${p.ext ? ' target="_blank" rel="noopener"' : ''}>`
      + `<span class="fc-img"><img src="${esc(banner(p))}" alt="" draggable="false"></span>`
      + `<span class="fc-txt"><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span>`
      + `<svg class="fc-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>`).join('');
    cCards.querySelectorAll('.fc-card').forEach((a) => a.addEventListener('click', (e) => {
      if (a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); sfx.go(); const p = P.find((x) => x.href === a.getAttribute('href'));
      if (window.dockOpenPage) window.dockOpenPage(a, p ? p.img : 'x', a); else location.href = a.getAttribute('href');
    }));
    canvas.setAttribute('aria-label', c.name);
  }
  function place(k) {                       // the canvas grows from the folder's right edge toward the middle of the page
    if (!wide()) { canvas.style.cssText = ''; return; }
    const f = folders[k], fr = f.getBoundingClientRect(), nr = nav.getBoundingClientRect();
    const mLeft = main ? main.getBoundingClientRect().left - shiftNow() + (introRight ? introShift() : 0) : innerWidth * 0.6;
    const left = fr.right - nr.left + 10, room = mLeft - fr.right - 46;
    const w = Math.max(520, Math.min(740, room));
    canvas.style.left = left + 'px'; canvas.style.width = w + 'px';
    const h = canvas.offsetHeight || 330, mid = fr.top + fr.height / 2 - nr.top;
    const top = Math.max(-10, Math.min(innerHeight - nr.top - h - 120, mid - h / 2));
    canvas.style.top = top + 'px';
    canvas.style.setProperty('--hook', Math.max(24, Math.min(h - 24, mid - top)) + 'px');   // where the canvas meets the folder
  }
  /* folders arrive / leave; the intro slides right while you're using them */
  let shown = false, introRight = false;
  const root = document.documentElement;
  const shiftNow = () => { const m = main && getComputedStyle(main).transform; if (!m || m === 'none') return 0; return new DOMMatrixReadOnly(m).m41; };
  function introShift() {
    if (!main || !wide()) return 0;
    const w = main.offsetWidth, left0 = (innerWidth - w) / 2, rm = Math.max(32, Math.min(200, innerWidth * 0.09));
    return Math.max(0, innerWidth - rm - w - left0);
  }
  function moveIntro(on) {
    on = on && wide(); if (on === introRight) return; introRight = on;
    root.style.setProperty('--intro-shift', introShift() + 'px'); root.classList.toggle('intro-right', on);
  }
  function showFolders() {
    if (shown) return; shown = true; nav.classList.add('in'); sfx.arrive();
    // if the folders would sit on top of the intro (narrower windows), move the intro right away
    if (wide() && main) { const nr = folders[0].getBoundingClientRect(); if (nr.right + 24 > (innerWidth - main.offsetWidth) / 2) moveIntro(true); }
  }
  function hideFolders() {
    if (!shown) return; close(true); shown = false; nav.classList.remove('in'); moveIntro(false); sfx.away();
    if (window.dockClosed) window.dockClosed();
  }
  nav.addEventListener('pointerenter', () => { if (shown) moveIntro(true); });

  function open(k, how) {
    if (!shown) showFolders();
    moveIntro(true);
    clearTimeout(tClose);
    if (k === active) { if (how === 'pin') pinned = true; return; }
    const swapping = active >= 0;
    active = k; if (how === 'pin') pinned = true;
    folders.forEach((f, i) => { const on = i === k; f.classList.toggle('on', on); f.setAttribute('aria-expanded', String(on)); });
    nav.classList.add('has-open');
    fill(k);
    canvas.hidden = false; place(k);
    setTimeout(() => { if (active === k) place(k); }, 750);             // folders may still be sliding in: place again once they settle
    if (swapping) { canvas.classList.remove('swap'); void canvas.offsetWidth; canvas.classList.add('swap'); sfx.swap(); sfx.cards(); }
    else { canvas.classList.remove('open', 'closing'); void canvas.offsetWidth; canvas.classList.add('open'); sfx.open(); sfx.cards(); }
  }
  function close(quiet) {
    if (active < 0) return;
    active = -1; pinned = false;
    folders.forEach((f) => { f.classList.remove('on'); f.setAttribute('aria-expanded', 'false'); });
    nav.classList.remove('has-open');
    canvas.classList.remove('open', 'swap'); canvas.classList.add('closing'); if (!quiet) sfx.close();
    setTimeout(() => { if (active < 0) { canvas.hidden = true; canvas.classList.remove('closing'); } }, still ? 0 : 340);
  }
  const over = () => canvas.matches(':hover') || folders.some((f) => f.matches(':hover'));
  const later = () => {                                               // grace period: no flicker between folder and canvas
    if (pinned) return; clearTimeout(tClose);
    tClose = setTimeout(function check(tries = 0) { if (pinned || active < 0) return; if (over()) { if (tries < 40) tClose = setTimeout(() => check(tries + 1), 150); return; } close(); }, 240);
  };

  folders.forEach((f, k) => {
    f.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && hoverable.matches) open(k); });
    f.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') later(); });
    f.addEventListener('focus', () => { if (!shown || !f.matches(':focus-visible')) return; open(k); });
    f.addEventListener('click', () => {
      if (active === k && pinned) { close(); return; }
      open(k, 'pin');
    });
    f.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); open(k, 'pin'); const a = cCards.querySelector('a'); a && a.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); folders[(k + 1) % 3].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); folders[(k + 2) % 3].focus(); }
    });
  });
  canvas.addEventListener('pointerenter', () => clearTimeout(tClose));
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') later(); });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' && active >= 0) { e.preventDefault(); folders[active].focus(); }
  });
  nav.addEventListener('focusout', (e) => { if (!nav.contains(e.relatedTarget) && !pinned) later(); });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !shown) return;
    if (active >= 0) { const f = folders[active]; close(); f.focus({ preventScroll: true }); } else hideFolders();
  });
  // a click anywhere else on the page puts the folders away and brings the intro back to the middle
  document.addEventListener('pointerdown', (e) => { if (shown && !nav.contains(e.target) && !(e.target.closest && e.target.closest('[data-key="work"]'))) hideFolders(); });
  addEventListener('resize', () => { if (introRight) root.style.setProperty('--intro-shift', introShift() + 'px'); if (active >= 0) place(active); });
  addEventListener('pageshow', () => { shown = false; nav.classList.remove('in'); introRight = false; root.classList.remove('intro-right'); active = -1; pinned = false; folders.forEach((f) => { f.classList.remove('on'); f.setAttribute('aria-expanded', 'false'); }); nav.classList.remove('has-open'); canvas.hidden = true; canvas.className = 'f-canvas'; });
  if (still) nav.classList.add('still');
  folders.forEach(shape);

  /* the Dock's Selected work icon: hovering brings the folders in; a click does too and focuses the first one */
  const dummy = document.createElement('div'); dummy.hidden = true; document.body.appendChild(dummy);
  window.WorkRail = { el: nav, overlay: dummy, show() { showFolders(); return 'rail'; }, hide() {}, openAll() { showFolders(); folders[0].focus({ preventScroll: true }); }, close: hideFolders, isOverlayOpen: () => false };
})();
