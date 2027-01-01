/* Home: Kind words as a scroll reel (after "Scroll Reel Testimonials" by @smammar on 21st.dev,
   rebuilt without React/Tailwind for this static site).
   Left: three columns of tiles. The middle column holds each person's photo and moves one step per
   testimonial; the outer columns move the other way. Right: the quote rises in letter by letter,
   after the old one lifts out. Arrows, the ←/→ keys or a swipe move between testimonials.
   Data: window.KIND from build_minimal.py (quote, name, role, photo, LinkedIn). */
(() => {
  const T = (window.KIND || []).filter((t) => t.q && t.n); if (!T.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CELL = 121.33, GAP = 8, STEP = 3 * (CELL + GAP), EXIT = 240, SLIDE = 800, STAGGER = 2.2;
  const n = T.length;

  const cell = '<div class="rl-cell"></div>';
  const feat = (t) => `<div class="rl-feat">${t.img ? `<img src="${esc(t.img)}" alt="" loading="lazy">` : `<span>${esc(t.n[0])}</span>`}<i class="rl-desat"></i><i class="rl-sheen"></i></div>`;
  let mid = cell.repeat(3); T.forEach((t, i) => { mid += feat(t); if (i < n - 1) mid += cell.repeat(2); }); mid += cell.repeat(3);
  const side = cell.repeat(4 + 2 * n);
  const li = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1V21h-4v-5.1c0-1.22-.02-2.79-1.7-2.79-1.7 0-1.96 1.33-1.96 2.7V21h-4z"/></svg>';
  const arrow = (d) => `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${d}"/></svg>`;

  const sec = document.createElement('section'); sec.className = 'rl-wrap'; sec.id = 'words'; sec.setAttribute('aria-labelledby', 'rl-h');
  sec.innerHTML = `<h2 class="rl-h" id="rl-h">Kind words</h2>
    <div class="rl" role="region" aria-roledescription="carousel" aria-label="Testimonials" tabindex="0">
      <div class="rl-reel" aria-hidden="true"><div class="rl-cols">
        <div class="rl-col" data-s>${side}</div><div class="rl-col" data-m>${mid}</div><div class="rl-col" data-s>${side}</div></div></div>
      <div class="rl-body">
        <div class="rl-top">
          <svg class="rl-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.58 17.32C3.55 16.23 3 15 3 13.01c0-3.5 2.46-6.64 6.03-8.19l.9 1.38c-3.34 1.8-4 4.15-4.25 5.62.54-.28 1.24-.38 1.93-.31 1.8.17 3.23 1.65 3.23 3.49a3.5 3.5 0 0 1-3.5 3.5c-1.07 0-2.1-.49-2.75-1.18zm10 0C13.55 16.23 13 15 13 13.01c0-3.5 2.46-6.64 6.03-8.19l.9 1.38c-3.34 1.8-4 4.15-4.25 5.62.54-.28 1.24-.38 1.93-.31 1.8.17 3.23 1.65 3.23 3.49a3.5 3.5 0 0 1-3.5 3.5c-1.07 0-2.1-.49-2.75-1.18z"/></svg>
          <div class="rl-stage" aria-live="polite"><div class="rl-size" aria-hidden="true"></div><div class="rl-text"></div></div>
        </div>
        <div class="rl-ctl">
          <button type="button" class="rl-btn" data-d="-1" aria-label="Previous testimonial">${arrow('M7.5 2.5 3.5 6l4 3.5')}</button>
          <button type="button" class="rl-btn" data-d="1" aria-label="Next testimonial">${arrow('m4.5 2.5 4 3.5-4 3.5')}</button>
          <span class="rl-count" aria-hidden="true"></span>
        </div>
      </div>
    </div>`;
  const anchor = document.getElementById('decks') || document.querySelector('main#top');
  anchor.after(sec);


  const box = sec.querySelector('.rl'), cols = sec.querySelectorAll('.rl-col'), size = sec.querySelector('.rl-size');
  const text = sec.querySelector('.rl-text'), btns = sec.querySelectorAll('.rl-btn'), count = sec.querySelector('.rl-count');

  const chars = (s, start) => { let k = start; return s.split(' ').map((w) => `<span class="rl-w">${[...w].map((ch) => `<span class="rl-c" style="animation-delay:${(k++ * STAGGER).toFixed(0)}ms">${esc(ch)}</span>`).join('')}</span>`).join(' '); };
  const author = (t, anim) => `<p class="rl-a"><b>${anim ? chars(t.n, t.q.length + 6) : esc(t.n)}</b>${t.r ? `<span class="rl-role">${esc(t.r)}</span>` : ''}${t.li ? `<a class="rl-li" href="${esc(t.li)}" target="_blank" rel="noopener" aria-label="${esc(t.n)} on LinkedIn">${li}</a>` : ''}</p>`;
  const block = (t, anim) => `<p class="rl-q">${anim ? chars(t.q, 0) : esc(t.q)}</p>${author(t, anim)}`;

  let index = 0, busy = false;
  function place(animate) {
    const my = ((n - 1) / 2 - index) * STEP;
    cols.forEach((c) => { c.style.transition = animate ? `transform ${SLIDE}ms cubic-bezier(.65,0,.35,1)` : 'none'; c.style.transform = `translateY(${c.hasAttribute('data-m') ? my : -my}px)`; });
    btns[0].disabled = index === 0; btns[1].disabled = index === n - 1;
    count.textContent = `${index + 1} / ${n}`;
  }
  function show(anim) { const t = T[index]; size.innerHTML = block(t, false); text.innerHTML = block(t, anim && !still); text.classList.remove('rl-exit'); }
  function go(d) {
    const next = index + d; if (busy || next < 0 || next >= n) return;
    busy = true; index = next; place(!still);
    if (still) { show(false); busy = false; return; }
    text.classList.add('rl-exit');
    setTimeout(() => show(true), EXIT);
    setTimeout(() => { busy = false; }, SLIDE);
  }
  place(false); show(false);
  btns.forEach((b) => b.addEventListener('click', () => go(+b.dataset.d)));
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
  let sx = null;
  box.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') sx = e.clientX; });
  box.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); });
})();
