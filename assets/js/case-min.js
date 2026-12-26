/* Case study page motion: reveal on scroll, and the mobile user-flow player. */
(() => {
  const root = document.documentElement;
  const motionOff = () => root.dataset.motion === 'off';
  // Pause motion: stops the rain, the screen rows and the flow auto-play (WCAG 2.2.2)
  const mb = document.querySelector('[data-motion-toggle]');
  function syncMotion() { const off = motionOff(); if (mb) { mb.setAttribute('aria-pressed', String(off)); mb.querySelector('.lbl').textContent = off ? 'Play motion' : 'Pause motion'; } }
  if (mb) mb.addEventListener('click', () => { const off = !motionOff(); if (off) root.dataset.motion = 'off'; else delete root.dataset.motion; try { localStorage.setItem('motion', off ? 'off' : 'on'); } catch (e) {} syncMotion(); document.dispatchEvent(new Event('motionchange')); });
  syncMotion();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // reveal: sections' parts rise in as they enter
  const targets = document.querySelectorAll('.cs-head, .cover, .cs > *:not(.flow), .laptop:not(.sm), .next, .cs-foot');
  targets.forEach((el) => el.classList.add('rv'));
  if (still || !('IntersectionObserver' in window)) targets.forEach((el) => el.classList.add('in'));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    targets.forEach((el) => io.observe(el));
  }

  // user flows: each [data-flow] auto-advances while in view; a tap ripple marks each move.
  // Optional data-taps="x,y;x,y;..." places the ripple (percent of the screen) for each step.
  document.querySelectorAll('[data-flow]').forEach((flow) => {
  const btns = [...flow.querySelectorAll('[data-step]')], imgs = [...flow.querySelectorAll('.screens img')];
  const dots = [...flow.querySelectorAll('.flow-mini span')], tap = flow.querySelector('.tap');
  const DUR = +(flow.dataset.dur || 2600); flow.style.setProperty('--dur', DUR + 'ms');
  let cur = -1, timer = null, visible = false;
  const tapAt = flow.dataset.taps ? flow.dataset.taps.split(';').map((p) => p.split(',').map(Number)) : [];
  const hots = flow.dataset.hots ? flow.dataset.hots.split(';').map((p) => p.split(',').map(Number)) : null, hot = flow.querySelector('.hot');
  function go(i) {
    const prev = cur; cur = (i + btns.length) % btns.length;
    imgs.forEach((im, k) => { im.classList.toggle('on', k === cur); im.classList.toggle('out', k === prev && k !== cur); im.setAttribute('aria-hidden', String(k !== cur)); });
    btns.forEach((b, k) => (k === cur ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    dots.forEach((d, k) => d.classList.toggle('on', k === cur));
    if (hot && hots && hots[cur]) { hot.style.left = hots[cur][0] + '%'; hot.style.top = hots[cur][1] + '%'; hot.classList.remove('show'); void hot.offsetWidth; hot.classList.add('show'); }
    const bar = btns[cur].querySelector('.bar'); bar.style.display = 'none'; void bar.offsetWidth; bar.style.display = '';
    schedule();
  }
  function ripple() {
    if (still || !tap) return; const [x, y] = tapAt[cur] || [50, 50];
    tap.style.left = x + '%'; tap.style.top = y + '%'; tap.classList.remove('go'); void tap.offsetWidth; tap.classList.add('go');
  }
  function schedule() {
    clearTimeout(timer); if (still || !visible || motionOff()) return;
    timer = setTimeout(() => { ripple(); setTimeout(() => go(cur + 1), 320); }, DUR - 320);
  }
  btns.forEach((b, k) => b.addEventListener('click', () => go(k)));
  flow.addEventListener('mouseenter', () => { flow.classList.add('paused'); clearTimeout(timer); });
  flow.addEventListener('mouseleave', () => { flow.classList.remove('paused'); go(cur); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(cur < 0 ? 0 : cur); else clearTimeout(timer); }, { threshold: .35 }).observe(flow);
  document.addEventListener('motionchange', () => schedule());
  go(0);
  });
})();

/* Website / Mobile switch */
document.querySelectorAll('.dev').forEach((fig) => {
  const lap = fig.querySelector('.laptop'), ph = fig.querySelector('.dev-phone');
  fig.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.show; fig.dataset.dev = v;
    fig.querySelectorAll('[data-show]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    lap.setAttribute('aria-hidden', String(v !== 'web')); ph.setAttribute('aria-hidden', String(v !== 'mobile'));
  }));
});

/* Section descriptions: 3 lines max; a "Read more" button only when text is cut */
document.querySelectorAll('.cs .body').forEach((p) => {
  if (p.scrollHeight <= p.clientHeight + 2) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'more-btn'; b.textContent = 'Read more'; b.setAttribute('aria-expanded', 'false');
  b.addEventListener('click', () => { const o = p.classList.toggle('open'); b.textContent = o ? 'Show less' : 'Read more'; b.setAttribute('aria-expanded', String(o)); });
  p.after(b);
});

/* Idea form: opens WhatsApp or the mail app with the idea filled in */
(() => {
  const f = document.querySelector('[data-idea]'); if (!f) return;
  const foot = f.closest('.cs-foot'), email = foot.dataset.email, wa = foot.dataset.wa;
  const waBtn = f.querySelector('[data-via="whatsapp"]'); if (wa) waBtn.hidden = false;
  const desc = f.elements.desc, count = f.querySelector('.count'), err = f.querySelector('.idea-err');
  desc.addEventListener('input', () => { count.textContent = desc.value.length + ' / 280'; });
  let via = 'email';
  f.querySelectorAll('[data-via]').forEach((b) => b.addEventListener('click', () => { via = b.dataset.via; }));
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = f.elements.name.value.trim(), d = desc.value.trim();
    if (!name || !d) { err.textContent = !name ? 'Add a name for your idea.' : 'Add a short description.'; (!name ? f.elements.name : desc).focus(); return; }
    err.textContent = '';
    const text = 'Idea: ' + name + '\n\n' + d;
    if (via === 'whatsapp' && wa) window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    else location.href = 'mailto:' + email + '?subject=' + encodeURIComponent('Idea: ' + name) + '&body=' + encodeURIComponent(d);
  });
})();

/* Genie hand-off with the minimal home page: the project's cover fades away as the page appears,
   and going back folds the page into the Dock there. */
(() => {
  try {
    sessionStorage.setItem('genieBack', location.pathname.split('/').pop() || '');
    const src = sessionStorage.getItem('genieIn'); sessionStorage.removeItem('genieIn');
    if (!src || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const v = document.createElement('div');
    // arrive on a sheet of paper (grain texture), not the banner image
    const grain = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.18'/%3E%3C/svg%3E\")";
    v.style.cssText = `position:fixed;inset:0;z-index:9999;pointer-events:none;background:${grain},${getComputedStyle(document.documentElement).backgroundColor};box-shadow:inset 0 0 120px rgba(0,0,0,.12);transition:opacity .45s ease`;
    document.body.appendChild(v);
    requestAnimationFrame(() => requestAnimationFrame(() => { v.style.opacity = '0'; }));
    setTimeout(() => v.remove(), 600);
  } catch (e) {}
})();
