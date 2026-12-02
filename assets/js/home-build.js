// HomeBuild: on load, the home page is built in front of the visitor by the same swarm of
// named cursors that builds a case study in the project popup. A Layout cursor draws each
// frame, Type cursors write the headings and paragraphs, UI cursors click the buttons and
// chips into place and a Visuals cursor reveals the pictures. Each role works down the page in
// document order, so the first screen is ready first; the whole page is finished in 5 s.
// The <head> script hides the page with `hb-pending` until this starts (6.5 s safety timeout);
// with reduced motion it never does, and nothing here runs.

import { SwarmCursor } from '../../swarm/swarm-cursor.js';

const TOTAL = 5.0;  // seconds, first piece to last cursor gone
const BUILD = 4.5;  // every piece is in place by now; the cursors spend the rest leaving
const GSAP_URL = 'https://cdn.jsdelivr.net/npm/gsap@3.12.7/+esm';
const PALETTE = { // same crew colours as the popup (swarm/construction-timeline.js)
  Layout: ['#6C3CF5', '#5B2BE0'],
  Type: ['#E8368F', '#C2185B', '#D9328A', '#F06292', '#AD1457'],
  Visuals: ['#0E9F84', '#00897B', '#26A69A'],
  UI: ['#E08600', '#F4511E', '#FB8C00'],
};
const CREW = { Layout: 2, Type: 5, UI: 3, Visuals: 3 };

// What gets built, claimed in this order; anything inside a claimed atomic piece is left alone.
const RULES = [
  // [role, selector, atomic]
  ['Layout', 'header .glass-bar', false],
  ['Layout', '.purse-btn', true],
  ['Visuals', '.badge-scene, .pb-grid', true],
  ['Layout', '#highlights-grid > div, .testi-marquee', true],
  ['Layout', '#contact', false],
  ['UI', 'main .m3-btn, main button, .hero2-facts > li, main .tag, .hero2-kicker', true],
  ['Visuals', 'main img, main canvas, main figure', true],
  ['Type', 'main h1, main h2, main h3, main p, main blockquote, main li, .hero-xp-label', true],
  ['UI', 'footer > *', true],
];
const SKIP = 'dialog, [hidden], .vh, .skip-link, .hire-vid';

const CSS = `
.hb-u{visibility:hidden}
hb-r{visibility:hidden}
hb-c{display:inline-block;width:2px;height:1em;margin:0 -1px 0 1px;vertical-align:-.12em;background:currentColor}
.hb-layer{position:absolute;left:0;top:0;width:100%;overflow:hidden;pointer-events:none;z-index:60}
.hb-layer .sw-cursor{position:absolute;left:0;top:0;z-index:9;transform-origin:0 0;transition:opacity .2s}
.hb-layer .sw-ptr{display:block;width:22px;height:22px;transform-origin:3px 2px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
.hb-layer .sw-ptr svg{display:block;overflow:visible}
.hb-layer .sw-name{position:absolute;left:16px;top:18px;padding:3px 8px;border-radius:6px;background:var(--c);color:#fff;font:600 11px/1.2 'Plus Jakarta Sans',system-ui,sans-serif;white-space:nowrap}
.hb-layer .sw-cursor[data-mode="cross"] .sw-name,.hb-layer .sw-cursor[data-mode="text"] .sw-name{left:14px;top:12px}
.hb-layer .sw-trail{position:absolute;left:0;top:0;width:6px;height:6px;margin:-1px 0 0 -1px;border-radius:50%;background:var(--c);transform-origin:0 0}
.hb-sel{position:absolute;opacity:0;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 8%,transparent)}
.hb-sel.is-text{border-style:dashed;background:none}`;

const root = document.documentElement;
const reveal = () => root.classList.remove('hb-pending');

/** Splits an element's text into typed + not-yet-typed parts, so the layout never shifts. */
function makeTyper(el) {
  const parts = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue.trim() && !n.parentElement.closest('svg') ? 1 : 2),
  });
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach((n) => {
    const t = document.createElement('hb-t'), r = document.createElement('hb-r');
    r.textContent = n.nodeValue;
    n.parentNode.insertBefore(t, n);
    n.parentNode.insertBefore(r, n);
    n.remove();
    parts.push({ n, t, r, s: n.nodeValue });
  });
  const total = parts.reduce((a, p) => a + p.s.length, 0);
  let caret = null;
  return {
    total,
    set(k) {
      let left = Math.round(k);
      let last = null;
      parts.forEach((p) => {
        const c = Math.max(0, Math.min(p.s.length, left));
        left -= c;
        p.t.textContent = p.s.slice(0, c);
        p.r.textContent = p.s.slice(c);
        if (c > 0) last = p;
      });
      if (caret) (last || parts[0]).t.after(caret);
    },
    caret(on) {
      if (on && !caret && parts.length) { caret = document.createElement('hb-c'); parts[0].t.after(caret); }
      if (!on && caret) { caret.remove(); caret = null; }
    },
    done() {
      if (caret) { caret.remove(); caret = null; }
      parts.forEach((p) => { if (p.t.parentNode) { p.t.parentNode.insertBefore(p.n, p.t); p.t.remove(); p.r.remove(); } });
      parts.length = 0;
    },
  };
}

function collect() {
  const claimed = new Set(), atoms = [], jobs = [];
  const inside = (el) => atoms.some((a) => a !== el && a.contains(el));
  RULES.forEach(([role, sel, atomic]) => {
    document.querySelectorAll(sel).forEach((el) => {
      if (claimed.has(el) || el.closest(SKIP) || inside(el)) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.position === 'fixed') return;
      if (role === 'Type' && !el.textContent.trim()) return;
      // Type only the outermost text block (a <p> inside a <li> is typed with it)
      if (role === 'Type' && jobs.some((j) => j.role === 'Type' && j.el.contains(el))) return;
      claimed.add(el);
      if (atomic) atoms.push(el);
      jobs.push({ role, el });
    });
  });
  // document order, so each role works its way down the page
  jobs.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  return jobs;
}

function run(gsap) {
  const jobs = collect();
  if (!jobs.length) return reveal();

  if (!document.getElementById('hb-css')) {
    const st = document.createElement('style');
    st.id = 'hb-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const docH = () => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  const layer = document.createElement('div');
  layer.className = 'hb-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.height = docH() + 'px';
  document.body.appendChild(layer);

  // hide every piece, then let the page show (it is all invisible pieces now)
  jobs.forEach((j) => {
    if (j.role === 'Layout') j.el.style.clipPath = 'inset(0 100% 100% 0)';
    else j.el.classList.add('hb-u');
    if (j.role === 'Type') j.typer = makeTyper(j.el);
  });
  reveal();

  const W = () => document.documentElement.clientWidth;
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
  };
  const show = (el) => el.classList.remove('hb-u');

  // ---- crew: one sequential timeline per cursor --------------------------------------------
  const cursors = [];
  const master = gsap.timeline({ paused: true });
  const tick = () => cursors.forEach((c) => c.tick());
  Object.keys(CREW).forEach((role) => {
    const mine = jobs.filter((j) => j.role === role);
    for (let k = 0; k < CREW[role]; k++) {
      const list = mine.filter((_, i) => i % CREW[role] === k);
      if (!list.length) continue;
      const color = PALETTE[role][k % PALETTE[role].length];
      const cur = new SwarmCursor(layer, { name: role, color, side: k % 2 ? -1 : 1 }, gsap);
      cur.sel = document.createElement('div');
      cur.sel.className = 'hb-sel';
      cur.sel.style.setProperty('--c', color);
      layer.appendChild(cur.sel);
      cursors.push(cur);
      // walk in from the nearer side, level with the first piece
      const b0 = box(list[0].el), fromLeft = (b0.x + b0.w / 2) < W() / 2;
      cur.door = fromLeft ? -40 : W() + 40;
      cur.set(cur.door, b0.y + 10);
      const tl = gsap.timeline();
      list.forEach((j) => tl.add(step(cur, j)));
      // and leave by the nearest side
      tl.call(() => cur.setMode('arrow'));
      tl.add(() => {}, '+=0.05');
      master.add(tl, (k * 0.06) + (role === 'Layout' ? 0 : 0.12));
      cur.leave = () => cur.moveTo(cur.pos.x < W() / 2 ? -60 : W() + 60, cur.pos.y + 40, { duration: 0.45, ease: 'power2.in' });
    }
  });

  const sel = (cur, x, y, w, h, text) => {
    const s = cur.sel.style;
    s.left = x + 'px'; s.top = y + 'px'; s.width = Math.max(0, w) + 'px'; s.height = Math.max(0, h) + 'px'; s.opacity = '1';
    cur.sel.classList.toggle('is-text', !!text);
  };

  function step(cur, j) {
    const tl = gsap.timeline(), el = j.el;
    let b;
    const at = () => (b = box(el));
    if (j.role === 'Layout') {
      tl.call(() => { at(); cur.setMode('cross'); });
      tl.add(moveLazy(cur, () => [b.x, b.y], 0.32));
      tl.add(cur.press());
      tl.call(() => sel(cur, b.x, b.y, 0, 0));
      tl.add(dragLazy(cur, () => [b.x + b.w, b.y + b.h], 0.34, (nx, ny) => {
        const w = nx - b.x, h = ny - b.y;
        sel(cur, b.x, b.y, w, h);
        el.style.clipPath = `inset(0 ${Math.max(0, (1 - w / b.w) * 100)}% ${Math.max(0, (1 - h / b.h) * 100)}% 0)`;
      }));
      tl.add(cur.release());
      tl.call(() => { el.style.clipPath = ''; });
      tl.to(cur.sel, { opacity: 0, duration: 0.12 });
    } else if (j.role === 'Type') {
      const o = { n: 0 }, len = j.typer.total;
      tl.call(() => { at(); cur.setMode('text'); });
      tl.add(moveLazy(cur, () => [b.x, b.y + 2], 0.26));
      tl.add(cur.press());
      tl.call(() => sel(cur, b.x - 3, b.y - 3, b.w + 6, b.h + 6, true));
      tl.add(cur.release());
      tl.call(() => { j.typer.set(0); j.typer.caret(true); show(el); });
      tl.to(o, { n: len, duration: Math.min(0.7, Math.max(0.12, len * 0.006)), ease: 'none', onUpdate: () => j.typer.set(o.n) });
      tl.call(() => { j.typer.done(); cur.sel.style.opacity = '0'; });
    } else if (j.role === 'UI') {
      tl.call(() => { at(); cur.setMode('arrow'); });
      tl.add(moveLazy(cur, () => [b.x + Math.min(b.w / 2, 40), b.y + b.h / 2], 0.28));
      tl.add(cur.click());
      tl.call(() => show(el));
      tl.fromTo(el, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: 'back.out(2)', clearProps: 'transform,opacity' }, '<');
    } else { // Visuals
      tl.call(() => { at(); cur.setMode('cross'); });
      tl.add(moveLazy(cur, () => [b.x + b.w / 2, b.y + b.h / 2], 0.3));
      tl.call(() => sel(cur, b.x, b.y, b.w, b.h));
      tl.add(cur.click());
      tl.call(() => show(el));
      tl.fromTo(el, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.42, ease: 'power3.out', clearProps: 'clipPath' }, '<');
      tl.to(cur.sel, { opacity: 0, duration: 0.15 }, '>-0.1');
    }
    return tl;
  }

  // moves whose target is read when the move starts (pieces can shift while images load)
  function moveLazy(cur, target, duration) {
    const o = { t: 0 };
    let x0, y0, x1, y1, cx, cy;
    return gsap.to(o, {
      t: 1, duration, ease: 'power3.inOut',
      onStart() {
        x0 = cur.pos.x; y0 = cur.pos.y; [x1, y1] = target();
        const dx = x1 - x0, dy = y1 - y0;
        cx = x0 + dx / 2 - dy * 0.12 * cur.side; cy = y0 + dy / 2 + dx * 0.12 * cur.side;
      },
      onUpdate() {
        const t = o.t, u = 1 - t;
        cur.set(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1);
      },
    });
  }
  function dragLazy(cur, target, duration, onUpdate) {
    const o = { t: 0 };
    let x0, y0, x1, y1;
    return gsap.to(o, {
      t: 1, duration, ease: 'power2.inOut',
      onStart() { x0 = cur.pos.x; y0 = cur.pos.y; [x1, y1] = target(); },
      onUpdate() {
        const nx = x0 + (x1 - x0) * o.t, ny = y0 + (y1 - y0) * o.t;
        cur.set(nx, ny);
        onUpdate(nx, ny);
      },
    });
  }

  // fit the whole build into BUILD seconds, then the crew walks off
  const built = master.duration() || 1;
  master.timeScale(built / BUILD);
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    window.__homeBuild.built = performance.now();
    master.progress(1).kill();
    jobs.forEach((j) => {
      if (j.typer) j.typer.done();
      j.el.classList.remove('hb-u');
      if (j.role === 'Layout') j.el.style.clipPath = '';
    });
    const out = gsap.timeline({ onComplete: () => { gsap.ticker.remove(tick); gsap.ticker.lagSmoothing(500, 33); layer.remove(); } });
    cursors.forEach((c) => { c.sel.style.opacity = '0'; out.add(c.leave(), 0); });
    out.to(layer, { opacity: 0, duration: 0.2 }, '-=0.2');
    out.timeScale(0.45 / Math.max(0.45, TOTAL - BUILD));
  }
  master.eventCallback('onComplete', finish);
  // follow the wall clock even if frames drop, so the page really is done at 5 s
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(tick);
  cursors.forEach((c) => gsap.to(c.root, { opacity: 1, duration: 0.15 }));
  master.play(0);
  // in a background tab the ticker sleeps; never leave pieces hidden
  setTimeout(finish, (TOTAL + 1.5) * 1000);
  window.__homeBuild = { master, finish, t0: performance.now() }; // for testing: __homeBuild.master.pause().seek(t)
}

function start() {
  if (!root.classList.contains('hb-pending')) return; // reduced motion, or already revealed
  const fail = setTimeout(reveal, 2500); // slow network: show the page as it is
  import(GSAP_URL)
    .then((g) => {
      clearTimeout(fail);
      if (!root.classList.contains('hb-pending')) return; // too late, the page is already up
      run(g.gsap || g.default);
    })
    .catch(() => { clearTimeout(fail); reveal(); });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
