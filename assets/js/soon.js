/* Coming soon popup, on the homepage and every case page. Anything that opens a coming-soon case
   (a [data-soon] button, or a link to that case's page, e.g. Chomp's "Next") shows the same popup:
   the card says it's coming soon and the live case studies are offered under it.
   Data: window.SOON_DATA from soon-data.js (written by build_editorial.py). */
(() => {
  const DATA = window.SOON_DATA; if (!DATA) return;
  const here = location.pathname.split('/').pop() || 'index.html';
  const pageOf = Object.fromEntries(Object.entries(DATA.pages || {}).map(([n, h]) => [h, n]));
  const target = (el) => {
    const b = el.closest('[data-soon]'); if (b) return b.dataset.soon;
    const a = el.closest('a[href]'); if (!a || a.target === '_blank') return null;
    const file = (a.getAttribute('href') || '').split('#')[0].split('?')[0].split('/').pop();
    return pageOf[file] || null;
  };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // the live case studies, from the page's own project list
  const live = (DATA.live || []).filter((p) => p.href !== here);    // never offer the page you're on
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  const dlg = document.createElement('dialog');
  dlg.className = 'soon-dlg'; dlg.setAttribute('aria-labelledby', 'soon-dlg-h');
  dlg.innerHTML = `<button type="button" class="soon-x">Close</button>
    <div class="soon-stage">
      <div class="soon-card"><p class="soon-k">Coming soon</p><h2 id="soon-dlg-h"></h2><span class="soon-rule" aria-hidden="true"></span></div>
      <div class="soon-more" aria-live="polite"><div>
        <p class="soon-k">Other projects</p>
        <ul>${live.map((p, i) => `<li><a href="${esc(p.href)}">
          <img src="${esc(p.img)}" alt="" loading="lazy">
          <span class="sm-t"><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></span>${arrow}</a></li>`).join('')}</ul>
      </div></div>
    </div>`;
  document.body.appendChild(dlg);
  const card = dlg.querySelector('.soon-card'), head = card.querySelector('h2');
  const more = dlg.querySelector('.soon-more > div'), stage = dlg.querySelector('.soon-stage');

  let shown = false;
  function reveal() { shown = true; stage.classList.add('is-more'); }
  function reset() { shown = false; stage.classList.remove('is-more', 'is-still'); }

  let opener = null;
  function openFor(name, from) {
    opener = from; reset(); head.textContent = name;
    if (dlg.open) dlg.close();
    dlg.showModal(); dlg.querySelector('.soon-x').focus();
    stage.classList.add('is-still'); reveal();
  }
  // capture phase, so the page-open transition and other link handlers never see these clicks
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (dlg.contains(e.target)) return;
    const name = target(e.target); if (!name) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openFor(name, e.target.closest('a,button') || e.target);
  }, true);
  window.SoonPopup = { open: (name) => openFor(name, document.activeElement) };
  dlg.querySelector('.soon-x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { reset(); if (opener) opener.focus(); });
})();
