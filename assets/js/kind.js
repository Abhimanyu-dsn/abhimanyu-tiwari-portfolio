/* Kind words: clicking a testimonial (in the Dock's Kind words stack or in the Kind words section)
   flies that same card to the middle of the screen, then unrolls it like a scroll over a blurred page. */
(() => {
  const K = window.KIND || []; if (!K.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1V21h-4v-5.1c0-1.22-.02-2.79-1.7-2.79-1.7 0-1.96 1.33-1.96 2.7V21h-4z"/></svg>';

  const back = document.createElement('div'); back.className = 'ks-back'; back.hidden = true;
  const box = document.createElement('div'); box.className = 'ks'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = '<span class="ks-roll top" aria-hidden="true"></span><div class="ks-paper"><div class="ks-head"></div><blockquote class="ks-q"></blockquote></div>'
    + '<span class="ks-roll bot" aria-hidden="true"></span><button type="button" class="ks-x" aria-label="Close">✕</button>';
  document.body.append(back, box);
  const paper = box.querySelector('.ks-paper'), head = box.querySelector('.ks-head'), qEl = box.querySelector('.ks-q');
  const rTop = box.querySelector('.ks-roll.top'), rBot = box.querySelector('.ks-roll.bot'), xBtn = box.querySelector('.ks-x');
  let from = null, lastFocus = null, busy = false;

  function fill(k) {
    const t = K[k];
    head.innerHTML = (t.img ? `<img src="${esc(t.img)}" alt="">` : `<span class="ks-ini">${esc(t.n[0])}</span>`)
      + `<span class="ks-who"><b>${esc(t.n)}</b><small>${esc(t.r)}</small></span>`
      + (t.li ? `<a class="ks-li" href="${esc(t.li)}" target="_blank" rel="noopener" aria-label="${esc(t.n)} on LinkedIn">${LI}</a>` : '');
    qEl.innerHTML = `“${t.q}”`;
    box.setAttribute('aria-label', 'Kind words from ' + t.n);
  }

  async function open(k, el) {
    if (busy) return; busy = true;
    lastFocus = document.activeElement; fill(k);
    back.hidden = false; box.hidden = false; box.classList.remove('done');
    requestAnimationFrame(() => back.classList.add('on'));
    const B = box.getBoundingClientRect(), H = paper.offsetHeight, hc = head.offsetHeight + 28;   // closed: just the person's row shows
    const gap = H - hc;
    from = el ? el.getBoundingClientRect() : null;
    // closed scroll: the paper rolled up to one row, sitting where the middle of the open scroll will be
    const closed = { clip: `inset(0 0 ${gap}px 0 round 4px)`, bot: `translateY(${-gap}px)`, lift: `translateY(${gap / 2}px)` };
    const open = { clip: 'inset(0 0 0px 0 round 4px)', bot: 'translateY(0px)', lift: 'translateY(0px)' };
    paper.style.clipPath = closed.clip; rBot.style.transform = closed.bot; box.style.transform = closed.lift;
    if (still) { paper.style.clipPath = open.clip; rBot.style.transform = open.bot; box.style.transform = open.lift; finish(); return; }
    // 1) the same card flies from where it was to the middle
    if (from) {
      const cx = from.left + from.width / 2, cy = from.top + from.height / 2;
      const tx = B.left + B.width / 2, ty = B.top + (hc + 2 * 14) / 2 + gap / 2;
      const s = Math.max(0.3, from.width / B.width);
      await box.animate([
        { transform: `translate(${cx - tx}px,${cy - ty}px) ${closed.lift} scale(${s})`, opacity: 0.6 },
        { transform: `${closed.lift} scale(1)`, opacity: 1 }],
      { duration: 460, easing: 'cubic-bezier(.2,.9,.25,1)' }).finished;
    }
    // 2) it unrolls: the bottom roller travels down, revealing the words
    const opts = { duration: 720, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'forwards' };
    await Promise.all([
      paper.animate([{ clipPath: closed.clip }, { clipPath: open.clip }], opts).finished,
      rBot.animate([{ transform: closed.bot }, { transform: open.bot }], opts).finished,
      box.animate([{ transform: closed.lift }, { transform: open.lift }], opts).finished,
    ]);
    paper.style.clipPath = open.clip; rBot.style.transform = open.bot; box.style.transform = open.lift;
    finish();
    function finish() { box.classList.add('done'); busy = false; xBtn.focus({ preventScroll: true }); }
  }

  async function close() {
    if (box.hidden || busy) return; busy = true; box.classList.remove('done');
    const H = paper.offsetHeight, hc = head.offsetHeight + 28, gap = H - hc;
    if (!still) {
      const opts = { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' };
      await Promise.all([                                              // roll it back up…
        paper.animate([{ clipPath: 'inset(0 0 0px 0 round 4px)' }, { clipPath: `inset(0 0 ${gap}px 0 round 4px)` }], opts).finished,
        rBot.animate([{ transform: 'translateY(0px)' }, { transform: `translateY(${-gap}px)` }], opts).finished,
        box.animate([{ transform: 'translateY(0px)' }, { transform: `translateY(${gap / 2}px)` }], opts).finished,
      ]);
      back.classList.remove('on');
      const B = box.getBoundingClientRect();
      const kind = document.querySelector('.dock [data-key="kind"] .dk-btn');   // …and send it home
      const to = from && from.width ? from : kind ? kind.getBoundingClientRect() : null;
      if (to) {
        const tx = B.left + B.width / 2, ty = B.top + B.height / 2;
        await box.animate([{ transform: `translateY(${gap / 2}px)`, opacity: 1 },
          { transform: `translate(${to.left + to.width / 2 - tx}px,${to.top + to.height / 2 - ty + gap / 2}px) scale(${Math.max(0.2, to.width / B.width)})`, opacity: 0 }],
        { duration: 380, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished;
      }
    } else back.classList.remove('on');
    box.getAnimations().forEach((a) => a.cancel()); [paper, rBot].forEach((e) => e.getAnimations().forEach((a) => a.cancel()));
    box.hidden = true; setTimeout(() => { back.hidden = true; }, 250); busy = false;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // Dock: the Kind words cards
  document.querySelectorAll('#fan-kind .fan-i').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); open(+a.dataset.k, a.querySelector('.fan-card') || a);
  }));
  // Kind words section on the page (the LinkedIn button inside a card still opens LinkedIn)
  document.querySelectorAll('.tcard').forEach((c, i) => {
    c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-haspopup', 'dialog');
    c.addEventListener('click', (e) => { if (e.target.closest('a')) return; open(i, c.querySelector('figure') || c); });
    c.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); open(i, c.querySelector('figure') || c); } });
  });
  xBtn.addEventListener('click', close);
  back.addEventListener('click', close);
  addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') { const f = [...box.querySelectorAll('a,button')]; const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  }, true);
})();
