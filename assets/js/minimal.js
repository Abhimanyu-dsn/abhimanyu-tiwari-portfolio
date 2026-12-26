/* Theme switch: remembers the choice; follows the system until one is made. */
(() => {
  const root = document.documentElement;
  document.querySelectorAll('.theme [data-set]').forEach((b) => b.addEventListener('click', () => {
    root.dataset.theme = b.dataset.set;
    try { localStorage.setItem('theme', b.dataset.set); } catch (e) {}
    document.querySelectorAll('.theme [data-set]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  document.querySelectorAll('.theme [data-set]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.set === root.dataset.theme)));
})();

/* Watch my video: opens the intro video in a dialog. */
(() => {
  const d = document.querySelector('.vid'), v = d && d.querySelector('video');
  if (!d) return;
  document.querySelectorAll('[data-video]').forEach((b) => b.addEventListener('click', () => { d.showModal(); v.play().catch(() => {}); }));
  d.querySelector('.vid-close').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => v.pause());
})();

/* Background: design rain in both themes.
   Each column falls and flickers like data rain, but it carries design words, business goals,
   metrics, drawn design icons and tool shortcuts. Words read top to bottom; a flickering letter
   jumbles for a moment and settles back. */
(() => {
  const c = document.querySelector('.bg'); if (!c) return;
  const x = c.getContext('2d'), root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROW = 16, GAP = 22;
  const CFG = window.RAIN || {};
  const WORDS = CFG.words || [
    // design
    'GRID','KERNING','PIXEL','FLOW','WIREFRAME','PROTOTYPE','PERSONA','JOURNEY','TOKENS','COMPONENT',
    'HIERARCHY','CONTRAST','HANDOFF','USABILITY','A11Y','AUTO-LAYOUT','SPACING','TYPE SCALE','EMPATHY','ITERATE',
    // business goals
    'GROWTH','RETENTION','REVENUE','CONVERSION','ACTIVATION','ENGAGEMENT','ADOPTION','ROI','PMF','ONBOARDING',
    // metrics
    'NPS','CSAT','DAU','MAU','CTR','CAC','LTV','ARPU','CHURN','SUS','KPI','OKR','A/B TEST','FUNNEL','TIME ON TASK'
  ];
  const KEYS = CFG.keys || ['⌘K','⌘D','⌘G','⌘Z','⌘⇧H','⌥⇧','⇧A','⌘/','V','F','R','T','P','K','O','L'];
  const ICONS = (CFG.icons || [
    'M15.7 3.3l5 5-9.9 9.9-6.5 1.6 1.6-6.5z M12 8l4 4',                                   // pen tool
    'M4 4l7 17 2.5-7.5L21 11z',                                                           // cursor
    'M12 2 2 7l10 5 10-5-10-5z M2 17l10 5 10-5 M2 12l10 5 10-5',                           // layers
    'M3 3h18v18H3z M3 9h18 M3 15h18 M9 3v18 M15 3v18',                                      // grid
    'M12 2l3 3-3 3-3-3z M19 9l3 3-3 3-3-3z M12 16l3 3-3 3-3-3z M5 9l3 3-3 3-3-3z',          // component
    'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z',  // eye
    'M3 21h18 M6 17v-6 M11 17V5 M16 17V9',                                                  // bar chart
    'M3 17l6-6 4 4 8-8 M15 7h6v6',                                                          // trending up
    'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2z', // target
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-1a6 6 0 0 1 12 0v1 M16 3.1a4 4 0 0 1 0 7.8 M22 21v-1a6 6 0 0 0-4-5.7', // users
    'M9 18h6 M10 22h4 M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z',                    // idea
    'M12 2.7l5.7 5.6a8 8 0 1 1-11.4 0z',                                                    // colour drop
    'M4 7V4h16v3 M9 20h6 M12 4v16',                                                         // type
    'M4 8h16 M4 16h16 M8 4v16 M16 4v16',                                                    // frame
    'M21.2 15.9A10 10 0 1 1 8 2.8 M22 12A10 10 0 0 0 12 2v10z',                             // pie chart
    'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M11 18h2',     // mobile screen
    'M12 2v20 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',                           // revenue
    'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z'                                 // layout / dashboard
  ]).map((d) => new Path2D(d));
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const pick = (a) => a[Math.random() * a.length | 0];
  let W, H, dpr, cols = [], last = 0;

  // Build one column: a few tokens stacked top to bottom, with a blank row between them.
  function stream() {
    const cells = [], n = 1 + (Math.random() * 2 | 0);
    for (let k = 0; k < n; k++) {
      const r = Math.random();
      if (r < 0.55) for (const ch of pick(WORDS)) cells.push({ t: 'c', v: ch, word: true });
      else if (r < 0.8) cells.push({ t: 'i', v: Math.random() * ICONS.length | 0 });
      else for (const ch of pick(KEYS)) cells.push({ t: 'c', v: ch });
      if (k < n - 1) cells.push(null);
    }
    return cells.reverse(); // index 0 = the head (lowest cell)
  }
  function reset(col, first) {
    col.cells = stream();
    col.y = first ? Math.random() * H * 1.3 : -Math.random() * 240;
    col.v = 85 + Math.random() * 90;
  }
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = [];
    for (let i = 0; i < Math.ceil(W / GAP); i++) { const col = { x: i * GAP + 4 }; reset(col, true); cols.push(col); }
  }
  function draw(now, dt, frozen) {
    const dark = root.dataset.theme === 'dark';
    const cs = getComputedStyle(document.body), v = (n, d) => (cs.getPropertyValue(n).trim() || d);
    const head = `rgba(${v('--rain-head', dark ? '198,248,0' : '96,112,24')},${v('--rain-head-a', dark ? '.85' : '.75')})`;
    const tail = v('--rain-tail', dark ? '241,239,232' : '112,108,92');
    const tailA = +v('--rain-tail-a', dark ? '.34' : '.46');
    x.clearRect(0, 0, W, H);
    x.font = '500 12px ui-monospace,SFMono-Regular,Menlo,monospace';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 1.8; x.lineCap = 'round'; x.lineJoin = 'round';
    for (const col of cols) {
      col.y += col.v * dt;
      const len = col.cells.length;
      if (col.y - len * ROW > H) reset(col, false);
      for (let i = 0; i < len; i++) {
        const cell = col.cells[i]; if (!cell) continue;
        const y = col.y - i * ROW; if (y < -ROW || y > H + ROW) continue;
        // jumble: a cell flickers to a random value for a moment, then settles back
        if (!frozen && Math.random() < 0.045) { cell.until = now + 50 + Math.random() * 70; cell.alt = cell.t === 'i' ? Math.random() * ICONS.length | 0 : pick(LETTERS); }
        const jumbling = cell.until > now;
        const col0 = i === 0 || jumbling ? head : `rgba(${tail},${tailA * (0.45 + 0.55 * (1 - i / len))})`;
        if (cell.t === 'i') {
          const s = 13 / 24;
          x.save(); x.translate(col.x - 6.5, y - 6.5); x.scale(s, s);
          x.strokeStyle = col0; x.stroke(ICONS[jumbling ? cell.alt : cell.v]); x.restore();
        } else {
          x.fillStyle = col0; x.fillText(jumbling ? cell.alt : cell.v, col.x, y);
        }
      }
    }
  }
  function frame(now) {
    const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
    const off = root.dataset.motion === 'off';
    draw(now, off ? 0 : dt, off);
    if (!still) requestAnimationFrame(frame);
  }
  addEventListener('resize', size);
  size();
  if (still) { draw(performance.now(), 0); new MutationObserver(() => draw(performance.now(), 0)).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); }
  else requestAnimationFrame(frame);
})();

