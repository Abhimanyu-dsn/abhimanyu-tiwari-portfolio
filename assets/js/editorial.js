/* Redesign homepage: the header gains a rule once the page scrolls, the nav marks the section you are
   in, work below the first screen settles in once as it arrives (it is readable before that: it only
   starts slightly faded and lower), and a case with a demo video plays it while hovered or focused.
   Reduced motion: no settling, no video autoplay. */
(() => {
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const bar = document.querySelector('.bar');
  const onScroll = () => bar && bar.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // nav: the section in the middle band of the screen is "current"
  const links = [...document.querySelectorAll('.bar-nav a')];
  const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const secs = [...map.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  if ('IntersectionObserver' in window && secs.length) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.removeAttribute('aria-current'));
      const a = map.get(e.target.id); if (a) a.setAttribute('aria-current', 'true');
    }), { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach((s) => io.observe(s));
  }

  // settle in once, only for items that start below the first screen
  if (!still && 'IntersectionObserver' in window) {
    root.classList.add('js-reveal');
    const items = [...document.querySelectorAll('[data-reveal]')].filter((el) => el.getBoundingClientRect().top > innerHeight * 0.92);
    items.forEach((el) => el.classList.add('pre'));
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.remove('pre'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  }

  // demo video on hover / keyboard focus (Jobhunt): loads only when first wanted
  if (!still) document.querySelectorAll('.fw').forEach((card) => {
    const v = card.querySelector('.sh-vid'); if (!v) return;
    const on = () => { card.classList.add('playing'); v.play().catch(() => {}); };
    const off = () => { card.classList.remove('playing'); v.pause(); };
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
    card.addEventListener('pointerleave', off);
    card.addEventListener('focusin', on); card.addEventListener('focusout', off);
  });
})();
