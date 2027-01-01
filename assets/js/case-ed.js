/* Case pages, redesign M3: section index (rail on wide screens, jump menu elsewhere) and a lightbox
   for images shown smaller than they are. Built from the page's own headings and images; adds no words. */
(() => {
  const sheet = document.querySelector('main.sheet'); if (!sheet) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- section index ---------- */
  const heads = [...sheet.querySelectorAll('h2')].filter((h) => !h.closest('.cs-foot') && h.textContent.trim());
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'section';
  const used = new Set();
  heads.forEach((h) => {
    if (!h.id) { let s = 'sec-' + slug(h.textContent), k = s, n = 2; while (used.has(k) || document.getElementById(k)) k = s + '-' + n++; h.id = k; }
    used.add(h.id);
  });
  if (heads.length > 1) {
    const nav = document.createElement('nav');
    nav.className = 'cs-index'; nav.setAttribute('aria-label', 'Sections of this case study');
    nav.innerHTML = '<button type="button" class="ix-btn" aria-expanded="false" aria-controls="ix-panel">Sections'
      + '<svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 5l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>'
      + '<div class="ix-panel" id="ix-panel"><p class="ix-h">On this page</p><ol></ol></div>';
    const ol = nav.querySelector('ol');
    heads.forEach((h) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent.trim(); li.append(a); ol.append(li); });
    sheet.before(nav);
    // below the wide layout, the Sections button shows once the page intro has scrolled away
    const intro = document.querySelector('.intro-pane');
    const ready = (on) => nav.classList.toggle('is-ready', on);
    if (intro && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => ready(!e.isIntersecting || matchMedia('(min-width: 1320px)').matches), { threshold: 0.15 }).observe(intro);
    } else ready(true);
    const btn = nav.querySelector('.ix-btn'), panel = nav.querySelector('.ix-panel');
    const wide = matchMedia('(min-width: 1320px)');
    const setOpen = (o) => { btn.setAttribute('aria-expanded', String(o)); panel.hidden = !o && !wide.matches; };
    const sync = () => { if (wide.matches) panel.hidden = false; else setOpen(false); };
    sync(); wide.addEventListener('change', sync);
    btn.addEventListener('click', () => { const o = btn.getAttribute('aria-expanded') !== 'true'; setOpen(o); if (o) ol.querySelector('a').focus(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wide.matches && btn.getAttribute('aria-expanded') === 'true') { setOpen(false); btn.focus(); } });
    document.addEventListener('click', (e) => { if (!wide.matches && !nav.contains(e.target)) setOpen(false); });
    const links = [...ol.querySelectorAll('a')];
    links.forEach((a) => a.addEventListener('click', (e) => {
      const t = document.getElementById(a.hash.slice(1)); if (!t) return; e.preventDefault();
      const box = t.closest('section.cs') || t;
      box.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
      // lazy images above the target can load during the scroll and push it down: settle on it again
      let tries = 0;
      const settle = () => { const off = box.getBoundingClientRect().top - 24; if (Math.abs(off) > 4 && tries++ < 4) { scrollBy(0, off); setTimeout(settle, 250); } };
      setTimeout(settle, still ? 60 : 700);
      history.replaceState(null, '', a.hash);
      t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
      if (!wide.matches) setOpen(false);
    }));
    // current section: the last heading above a line 30% down the screen
    let tick = false;
    const mark = () => {
      tick = false; const y = innerHeight * 0.3; let cur = 0;
      heads.forEach((h, i) => { if ((h.closest('section.cs') || h).getBoundingClientRect().top <= y) cur = i; });
      links.forEach((a, i) => (i === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    };
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();
  }

  /* arriving from a homepage section chip (page.html#sec-...): land on the whole section, label included,
     and settle again as lazy images above it load */
  if (location.hash.length > 1) {
    const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const box = t && (t.closest('section.cs') || t);
    if (box) {
      let n = 0, user = false;
      ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { user = true; }, { once: true, passive: true }));
      const land = () => { if (user) return; const off = box.getBoundingClientRect().top - 24; if (Math.abs(off) > 4) scrollBy(0, off); if (n++ < 6) setTimeout(land, 250); };
      requestAnimationFrame(land);
    }
  }

  /* ---------- lightbox ---------- */
  const lb = document.createElement('dialog');
  lb.className = 'lb'; lb.setAttribute('aria-label', 'Enlarged image');
  lb.innerHTML = '<figure style="margin:0"><img alt=""><figcaption></figcaption></figure><button type="button" class="lb-x">Close</button>';
  document.body.append(lb);
  const big = lb.querySelector('img'), cap = lb.querySelector('figcaption');
  let opener = null;
  lb.querySelector('.lb-x').addEventListener('click', () => lb.close());
  lb.addEventListener('click', (e) => { if (e.target === lb || e.target.tagName === 'FIGURE') lb.close(); });
  lb.addEventListener('close', () => { if (opener) opener.focus(); });
  const open = (img) => {
    opener = img; big.src = img.currentSrc || img.src; big.alt = img.alt || '';
    const fc = img.closest('figure') && img.closest('figure').querySelector('figcaption');
    cap.textContent = (fc && fc.textContent.trim()) || img.alt || '';
    lb.showModal();
  };
  const skip = '.next, .marquee, .flow, .screens, .thumb, a, button, .cs-foot';
  const consider = (img) => {
    if (img.closest(skip) || img.classList.contains('zoomable') || !img.naturalWidth) return;
    if (img.naturalWidth < img.clientWidth * 1.25) return;
    img.classList.add('zoomable'); img.tabIndex = 0; img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Enlarge image' + (img.alt ? ': ' + img.alt : ''));
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); } });
  };
  sheet.querySelectorAll('img').forEach((img) => { if (img.complete) consider(img); else img.addEventListener('load', () => consider(img), { once: true }); });
})();

/* Website / Mobile switch: the device that is hidden (aria-hidden) can't be reached by Tab either */
document.querySelectorAll('.dev .dev-phone, .dev .laptop').forEach((el) => {
  const sync = () => { el.inert = el.getAttribute('aria-hidden') === 'true'; };
  sync(); new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['aria-hidden'] });
});
