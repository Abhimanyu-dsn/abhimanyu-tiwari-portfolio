/* Why hire me: the round video in the button plays while the button is on screen (never with reduced motion). */
(() => {
  const v = document.querySelector('.cta-vid video'); if (!v) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }).observe(v);
})();
