/* Page-load reveal: once the loader lifts, the page's blocks wave in one by one along a
   diagonal (top-left to bottom-right), each one unfurling from its left edge like a flag on a
   pole. Blocks further down fade up softly as they scroll into view.
   In the dark F1 theme a chequered streak sweeps the diagonal ahead of them.
   Off with prefers-reduced-motion (the <head> script then never hides anything). */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!root.classList.contains('rv-pending')) return;

  var UNITS = 'header .glass-bar,.theme-btn.is-floating,main h1,main h2,main h3,main p,main li,main img,main figure,' +
    'main .glow,main .m3-card,main .m3-btn,main button,main blockquote,main .pb-grid,main .badge-scene,' +
    'main #highlights-grid>div,main .hero-xp,main .cn-driver,main .cn-head,main .cn-cta,main .cn-foot,footer>*';
  var STEP = 70;        // ms between blocks revealed in the same batch
  var DIAG = 620;       // ms for the wave front to cross the first screen
  var DUR = 950;

  var FRAMES = [
    { opacity: 0, transform: 'perspective(900px) translate3d(-36px,22px,0) rotateY(-58deg) skewY(7deg)', clipPath: 'polygon(0 0,0 0,0 0)' },
    { opacity: 1, transform: 'perspective(900px) translate3d(4px,-2px,0) rotateY(11deg) skewY(-3deg)', clipPath: 'polygon(0 0,170% 0,0 170%)', offset: 0.45 },
    { transform: 'perspective(900px) rotateY(-4deg) skewY(1.2deg)', clipPath: 'polygon(0 0,240% 0,0 240%)', offset: 0.72 },
    { opacity: 1, transform: 'none', clipPath: 'polygon(0 0,240% 0,0 240%)' }
  ];

  function units() {
    var all = [].slice.call(document.querySelectorAll(UNITS));
    var set = new Set(all);
    return all.filter(function (el) {
      if (el.closest('[hidden],dialog,.f1x,.f1h')) return false;
      for (var p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false; // outermost only
      var cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.position !== 'fixed' && cs.visibility !== 'hidden';
    });
  }

  // sections further down: a calm fade-up, medium pace
  var FADE = [
    { opacity: 0, transform: 'translate3d(0,32px,0)' },
    { opacity: 1, transform: 'none' }
  ];

  function play(el, delay, soft) {
    el.classList.remove('rv-wait');
    if (soft) {
      el.animate(FADE, { duration: 700, delay: delay, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'backwards' });
      return;
    }
    var o = el.style.transformOrigin;
    el.style.transformOrigin = '0% 50%';
    var a = el.animate(FRAMES, { duration: DUR, delay: delay, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' });
    var done = function () { el.style.transformOrigin = o; };
    a.finished.then(done, done);
  }

  // order a batch along the diagonal: left-to-right counts a little, top-to-bottom counts most
  function wave(els, base) {
    var W = innerWidth || 1, H = innerHeight || 1;
    els.map(function (el) {
      var r = el.getBoundingClientRect();
      return { el: el, d: Math.max(0, r.left) / W * 0.55 + Math.max(0, r.top) / H };
    }).sort(function (a, b) { return a.d - b.d; }).forEach(function (u, i) {
      play(u.el, base + Math.min(u.d * DIAG, 900) + Math.min(i * STEP, 700) * 0.5);
    });
  }

  // scrolled-into-view batch: top-to-bottom, left-to-right, short stagger
  function fadeIn(els) {
    els.map(function (el) { var r = el.getBoundingClientRect(); return { el: el, t: r.top, l: r.left }; })
      .sort(function (a, b) { return (a.t - b.t) || (a.l - b.l); })
      .forEach(function (u, i) { play(u.el, Math.min(i * 90, 450), true); });
  }

  function sweep() {
    if (root.dataset.theme !== 'dark') return;
    var s = document.createElement('div');
    s.className = 'rv-flag';
    s.setAttribute('aria-hidden', 'true');
    document.body.appendChild(s);
    var a = s.animate([
      { transform: 'translate(-60vmax,-60vmax) rotate(-45deg)', opacity: 0 },
      { opacity: 0.55, offset: 0.25 },
      { opacity: 0.4, offset: 0.7 },
      { transform: 'translate(60vmax,60vmax) rotate(-45deg)', opacity: 0 }
    ], { duration: 1300, easing: 'cubic-bezier(.45,.05,.35,1)' });
    var rm = function () { s.remove(); };
    a.finished.then(rm, rm);
  }

  function start() {
    var list = units(), now = [], later = [];
    var H = innerHeight;
    list.forEach(function (el) {
      var r = el.getBoundingClientRect();
      (r.top < H && r.bottom > 0 ? now : later).push(el);
      el.classList.add('rv-wait');
    });
    root.classList.remove('rv-pending');
    sweep();
    wave(now, 60);

    if (!('IntersectionObserver' in window)) { later.forEach(function (el) { el.classList.remove('rv-wait'); }); return; }
    var queue = [], queued = false;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); } });
      if (queue.length && !queued) {
        queued = true;
        requestAnimationFrame(function () { queued = false; var b = queue; queue = []; fadeIn(b); });
      }
    }, { rootMargin: '0px 0px -6% 0px' });
    later.forEach(function (el) { io.observe(el); });
  }

  function whenReady() {
    if (root.classList.contains('f1-loading')) {
      var mo = new MutationObserver(function () {
        if (!root.classList.contains('f1-loading')) { mo.disconnect(); start(); }
      });
      mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    } else start();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', whenReady);
  else whenReady();
})();
