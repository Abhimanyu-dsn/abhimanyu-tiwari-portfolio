/* Selected work: filter tabs (All, Web, App, Design system, AI) with a sliding pill and
   cards that glide into their new places; project videos play while a card is hovered. */
(() => {
  const tabs = document.querySelector('.wtabs'), grid = document.getElementById('work-grid');
  if (!tabs || !grid) return;
  const pill = tabs.querySelector('.wt-pill'), btns = [...tabs.querySelectorAll('button')];
  const cards = [...grid.querySelectorAll('.card')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function movePill(b, instant) {
    if (!pill || !b) return;
    if (instant) pill.style.transition = 'none';
    pill.style.width = b.offsetWidth + 'px'; pill.style.translate = b.offsetLeft + 'px 0';
    if (instant) { void pill.offsetWidth; pill.style.transition = ''; }
  }
  function filter(f) {
    const first = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
    const show = (c) => f === 'all' || (c.dataset.cats || '').split(' ').includes(f);
    const leaving = cards.filter((c) => !c.hidden && !show(c));
    const entering = cards.filter((c) => c.hidden && show(c));
    if (still) { cards.forEach((c) => { c.hidden = !show(c); }); return; }
    leaving.forEach((c) => c.classList.add('out'));
    setTimeout(() => {
      leaving.forEach((c) => { c.hidden = true; c.classList.remove('out'); });
      entering.forEach((c) => { c.hidden = false; c.classList.add('out'); });
      cards.filter((c) => !c.hidden && !entering.includes(c)).forEach((c) => {   // glide the ones that stay (FLIP)
        const a = first.get(c), b = c.getBoundingClientRect();
        const dx = a.left - b.left, dy = a.top - b.top;
        if (dx || dy) c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1,.3,1)' });
      });
      requestAnimationFrame(() => entering.forEach((c, i) => setTimeout(() => c.classList.remove('out'), 40 + i * 50)));
    }, leaving.length ? 220 : 0);
  }
  btns.forEach((b) => b.addEventListener('click', () => {
    if (b.getAttribute('aria-selected') === 'true') return;
    btns.forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    movePill(b); filter(b.dataset.f);
  }));
  tabs.addEventListener('keydown', (e) => {                       // arrow keys move between tabs
    const i = btns.indexOf(document.activeElement); if (i < 0) return;
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
    if (n >= 0 && n < btns.length) { e.preventDefault(); btns[n].focus(); btns[n].click(); }
  });
  const sel = () => btns.find((b) => b.getAttribute('aria-selected') === 'true');
  movePill(sel(), true);
  addEventListener('resize', () => movePill(sel(), true));
  document.fonts && document.fonts.ready.then(() => movePill(sel(), true));

  // hover video
  cards.forEach((c) => {
    const v = c.querySelector('video.hov'); if (!v) return;
    const play = () => { if (still) return; v.preload = 'auto'; const p = v.play(); c.classList.add('playing'); p && p.catch(() => c.classList.remove('playing')); };
    const stop = () => { c.classList.remove('playing'); v.pause(); };
    c.addEventListener('mouseenter', play); c.addEventListener('mouseleave', stop);
    c.addEventListener('focus', play); c.addEventListener('blur', stop);
  });
})();
