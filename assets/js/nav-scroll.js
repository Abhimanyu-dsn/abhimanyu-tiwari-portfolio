/* Home page: the top-bar "Work" and "Experiments with AI" links glide to their sections
   instead of jumping, and the active pill follows whichever of the two is in view.
   Arriving from another page with /#work or /#experiments glides there once the loader is gone. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var IDS = ['work', 'experiments'];
  var anim = 0;

  function offset() {
    var h = document.querySelector('header');
    return (h ? h.getBoundingClientRect().height : 80) + 12;
  }
  function targetY(el) {
    return Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY - offset()));
  }
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  function glide(el) {
    cancelAnimationFrame(anim);
    if (reduce.matches) { scrollTo(0, targetY(el)); return; }
    var y0 = scrollY, t0 = performance.now();
    var dist = Math.abs(targetY(el) - y0);
    var dur = Math.min(1400, Math.max(650, dist * 0.45));
    var stop = function () { cancelAnimationFrame(anim); off(); };
    var off = function () { removeEventListener('wheel', stop); removeEventListener('touchstart', stop); };
    addEventListener('wheel', stop, { passive: true });
    addEventListener('touchstart', stop, { passive: true });
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur);
      // re-read the target each frame: images and the 3D cards can shift layout mid-glide
      scrollTo(0, y0 + (targetY(el) - y0) * ease(k));
      if (k < 1) anim = requestAnimationFrame(step); else off();
    })(t0);
  }

  // ---- active pill ----
  var links = {};
  IDS.forEach(function (id) {
    links[id] = document.querySelector('header nav a[href="#' + id + '"]');
  });
  var ON = { background: 'var(--md-secondary-container)', color: 'var(--md-on-secondary-container)', fontWeight: '600' };
  var OFF = { background: '', color: 'var(--md-on-surface-variant)', fontWeight: '500' };
  function setActive(id) {
    IDS.forEach(function (k) {
      var a = links[k]; if (!a) return;
      var st = k === id ? ON : OFF;
      a.style.background = st.background; a.style.color = st.color; a.style.fontWeight = st.fontWeight;
      if (k === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  var expEl = document.getElementById('experiments');
  function onScroll() {
    if (!expEl) return;
    setActive(expEl.getBoundingClientRect().top < innerHeight * 0.45 ? 'experiments' : 'work');
  }
  addEventListener('scroll', onScroll, { passive: true });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var id = a.getAttribute('href').slice(1);
    var el = id && document.getElementById(id);
    if (!el || id === 'main') return;
    e.preventDefault();
    if (IDS.indexOf(id) >= 0) setActive(id);
    history.pushState(null, '', '#' + id);
    glide(el);
  });

  // Arriving with a hash: start at the top, then glide once the intro has gone.
  var hashEl = IDS.indexOf(location.hash.slice(1)) >= 0 && document.getElementById(location.hash.slice(1));
  if (hashEl && !reduce.matches) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // drop the hash for now so the browser doesn't jump there again on load
    var hash = location.hash;
    history.replaceState(null, '', location.pathname + location.search);
    scrollTo(0, 0);
    addEventListener('load', function () { if (!gliding) scrollTo(0, 0); });
    var gliding = false;
    var go = function () { setTimeout(function () { gliding = true; history.replaceState(null, '', hash); glide(hashEl); }, 350); };
    if (root.classList.contains('f1-loading')) {
      var mo = new MutationObserver(function () {
        if (!root.classList.contains('f1-loading')) { mo.disconnect(); go(); }
      });
      mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    } else go();
  }
  onScroll();
})();
