/* Live time and weather.
   A chip at the right end of the top bar ("22° Clear · Pune · 10:10 PM"). Clicking it opens a
   dropdown:
   - Locations: the visitor's own city plus cities around the world, each with its live weather
     and local time. Picking one makes the site take on that city's sky (remembered next visit).
   - Try a sky: preview any time of day and weather; "Back to live weather" undoes it.
   The home hero follows whatever is chosen (assets/js/f1-hero-fx.js listens for `f1weather`
   and reads window.F1Weather).
   Data: the visitor's approximate city from their connection (get.geojs.io, no permission
   prompt) and weather + sunrise/sunset from Open-Meteo (free, no key). Cached for 30 minutes.
   If anything fails, the chip still shows the time and the hero keeps its rainy night. */
(function () {
  'use strict';
  var GEO = 'https://get.geojs.io/v1/ip/geo.json';
  var API = 'https://api.open-meteo.com/v1/forecast';
  var CACHE = 'f1-wx-v2', PICK = 'f1-wx-place', TTL = 30 * 60 * 1000;

  var PLACES = [
    { id: 'here', name: 'Your location' },
    { id: 'del', name: 'New Delhi', lat: 28.61, lon: 77.21 },
    { id: 'bom', name: 'Mumbai', lat: 19.08, lon: 72.88 },
    { id: 'blr', name: 'Bengaluru', lat: 12.97, lon: 77.59 },
    { id: 'maa', name: 'Chennai', lat: 13.08, lon: 80.27 },
    { id: 'ccu', name: 'Kolkata', lat: 22.57, lon: 88.36 },
    { id: 'hyd', name: 'Hyderabad', lat: 17.39, lon: 78.49 }
  ];
  var TIMES = [['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']];
  var SKIES = [['clear', 'Clear', 0], ['cloud', 'Cloudy', 3], ['rain', 'Rain', 63], ['storm', 'Storm', 95], ['fog', 'Fog', 45], ['snow', 'Snow', 73]];

  // Small original weather glyphs (24×24, stroke = currentColor)
  var CLOUD = '<path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 10.4 3.8 3.8 0 0 0 7 18Z"/>';
  var CLOUD_UP = '<path d="M7 15h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 7.4 3.8 3.8 0 0 0 7 15Z"/>';
  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
    cloud: CLOUD,
    rain: CLOUD_UP + '<path d="M8 18.5l-1 2.5M12 18.5l-1 2.5M16 18.5l-1 2.5"/>',
    storm: CLOUD_UP + '<path d="M12.5 15 10.5 18.5h3l-2 3.5"/>',
    fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
    snow: CLOUD_UP + '<path d="M8 19h.01M12 21h.01M16 19h.01"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    chev: '<path d="m7 10 5 5 5-5"/>',
    flask: '<path d="M9.5 3h5M10.5 3v6L5 19a1.4 1.4 0 0 0 1.2 2h11.6a1.4 1.4 0 0 0 1.2-2l-5.5-10V3"/><path d="M7.5 15h9"/>'
  };
  var svg = function (k, cls) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + ICONS[k] + '</svg>'; };

  var CSS =
    '.wx-wrap{position:relative;display:inline-flex;flex:none;margin-left:8px}' +
    '.wx-chip{display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 10px 0 12px;border-radius:22px;cursor:pointer;font-family:inherit;' +
    'background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#E6E6E6;font-size:var(--fs-label,14px);font-weight:600;white-space:nowrap;transition:background-color .15s,border-color .15s}' +
    '.wx-chip:hover,.wx-chip[aria-expanded="true"]{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.22)}' +
    '.wx-chip:focus-visible,.wx-panel button:focus-visible{outline:2px solid #E10600;outline-offset:2px}' +
    '.wx-wrap svg,.wx-panel svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}' +
    '.wx-chip .wx-chev{width:16px;height:16px;color:#A5A5A5;transition:transform .2s}.wx-chip[aria-expanded="true"] .wx-chev{transform:rotate(180deg)}' +
    '[data-wx="rain"]>svg:first-child,[data-wx="storm"]>svg:first-child,[data-wx="snow"]>svg:first-child{color:#7FB2FF}[data-wx="sun"]>svg:first-child{color:#FFC24A}' +
    '.wx-meta{font-weight:500;color:#A5A5A5}.wx-temp:empty{display:none}' +
    '.wx-tag{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#fff;background:#E10600;border-radius:6px;padding:2px 6px}' +
    '.wx-panel{position:fixed;z-index:60;width:340px;max-height:min(78vh,640px);overflow:auto;overscroll-behavior:contain;' +
    'padding:8px;border-radius:20px;background:rgba(16,16,16,.96);border:1px solid #303030;box-shadow:0 24px 60px -12px rgba(0,0,0,.7);color:#E6E6E6;text-align:left;font-family:"Plus Jakarta Sans",system-ui,sans-serif;' +
    '-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);transform-origin:100% 0}' +
    '.wx-panel[hidden]{display:none}' +
    '.wx-panel.is-in{animation:wx-in .18s cubic-bezier(.23,1,.32,1)}@keyframes wx-in{from{opacity:0;transform:translateY(-6px) scale(.98)}}' +
    '.wx-h{display:flex;align-items:center;gap:8px;margin:8px 10px 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8A8A8A}' +
    '.wx-h svg{width:14px;height:14px}' +
    '.wx-list{list-style:none;margin:0;padding:0}' +
    '.wx-row{display:grid;grid-template-columns:24px 1fr auto;align-items:center;gap:10px;width:100%;min-height:48px;padding:6px 10px;border:0;border-radius:12px;background:none;color:inherit;font:inherit;cursor:pointer;text-align:left}' +
    '.wx-row:hover{background:rgba(255,255,255,.06)}' +
    '.wx-row[aria-checked="true"]{background:rgba(225,6,0,.14);box-shadow:inset 3px 0 0 #E10600}' +
    '.wx-row b{display:block;font-size:14px;font-weight:600;color:#F2F2F2}' +
    '.wx-row small{display:block;font-size:12px;color:#9A9A9A;margin-top:1px}' +
    '.wx-row .wx-t{font-size:16px;font-weight:700;color:#F2F2F2;font-variant-numeric:tabular-nums}' +
    '.wx-sep{height:1px;background:#262626;margin:8px 6px}' +
    '.wx-seg{display:grid;gap:6px;margin:0 6px 8px}.wx-seg.t4{grid-template-columns:repeat(4,1fr)}.wx-seg.t3{grid-template-columns:repeat(3,1fr)}' +
    '.wx-seg button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:56px;padding:6px 4px;border-radius:12px;' +
    'border:1px solid #2C2C2C;background:#171717;color:#CFCFCF;font:inherit;font-size:12px;font-weight:600;cursor:pointer}' +
    '.wx-seg button:hover{border-color:#444;background:#1E1E1E}' +
    '.wx-seg button[aria-pressed="true"]{border-color:#E10600;background:rgba(225,6,0,.16);color:#fff}' +
    '.wx-sub{margin:2px 10px 6px;font-size:12px;color:#8A8A8A}' +
    '.wx-live{display:flex;align-items:center;justify-content:center;width:calc(100% - 12px);height:44px;margin:4px 6px 6px;border-radius:12px;border:0;background:#E10600;color:#fff;font:inherit;font-size:14px;font-weight:700;cursor:pointer}' +
    '.wx-live[hidden]{display:none}.wx-live:hover{background:#C70500}' +
    '.wx-note{margin:6px 10px 4px;font-size:11px;line-height:1.4;color:#6E6E6E}' +
    '@media (max-width:1279px){.wx-chip .wx-city{display:none}}' +
    '@media (max-width:1023px){.wx-chip .wx-meta{display:none}}' +
    '@media (max-width:760px){.wx-wrap{margin-left:2px}.wx-chip{height:40px;padding:0 8px;gap:4px}.wx-chip svg{width:18px;height:18px}.wx-chip .wx-chev{display:none}' +
    '.wx-panel{width:auto}}' +
    '@media (prefers-reduced-motion:reduce){.wx-panel.is-in{animation:none}.wx-chip .wx-chev{transition:none}}';

  var state = { live: false, phase: phaseByClock(new Date()), kind: 'rain', rain: 1, clouds: 1, storm: true, mist: 1, snow: false };
  window.F1Weather = { state: state, ready: false };

  var store = {};          // place id → { name, temp, code, cloud, rise, set, tz }
  var pick = 'here';       // chosen place
  var preview = null;      // { phase, kind } while trying a sky
  var allLoaded = 0;
  var wrap, chip, panel, list, liveBtn;
  try { pick = localStorage.getItem(PICK) || 'here'; } catch (e) {}
  if (!PLACES.some(function (p) { return p.id === pick; })) pick = 'here';

  // ---------- sky logic ----------
  function phaseByClock(d) {
    var h = d.getHours() + d.getMinutes() / 60;
    if (h >= 5 && h < 7) return 'dawn';
    if (h >= 7 && h < 17.5) return 'day';
    if (h >= 17.5 && h < 19.5) return 'dusk';
    return 'night';
  }
  function phaseBySun(now, rise, set) {
    var H = 3600e3;
    if (!rise || !set) return phaseByClock(new Date(now));
    if (Math.abs(now - rise) < H) return 'dawn';
    if (Math.abs(now - set) < H) return 'dusk';
    return now > rise && now < set ? 'day' : 'night';
  }
  // WMO weather code → what the hero should do
  function fromCode(c, cloudPct) {
    var cl = Math.max(0.2, Math.min(1, (cloudPct == null ? 50 : cloudPct) / 100));
    if (c === 0 || c === 1) return { kind: 'clear', label: c ? 'Mostly clear' : 'Clear', rain: 0, clouds: Math.max(0.15, cl * 0.5), storm: false, mist: 0.4, snow: false };
    if (c === 2 || c === 3) return { kind: 'cloud', label: c === 2 ? 'Partly cloudy' : 'Cloudy', rain: 0, clouds: c === 2 ? 0.7 : 1.1, storm: false, mist: 0.7, snow: false };
    if (c === 45 || c === 48) return { kind: 'fog', label: 'Fog', rain: 0, clouds: 0.9, storm: false, mist: 2.6, snow: false };
    if (c >= 51 && c <= 57) return { kind: 'rain', label: 'Drizzle', rain: 0.35, clouds: 1, storm: false, mist: 1.2, snow: false };
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) {
      var k = c === 61 || c === 80 ? 0.55 : c === 63 || c === 81 || c === 66 ? 0.85 : 1.15;
      return { kind: 'rain', label: k < 0.6 ? 'Light rain' : k < 1 ? 'Rain' : 'Heavy rain', rain: k, clouds: 1.1, storm: false, mist: 1.1, snow: false };
    }
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { kind: 'snow', label: 'Snow', rain: 0.6, clouds: 1, storm: false, mist: 1.2, snow: true };
    if (c >= 95) return { kind: 'storm', label: 'Thunderstorm', rain: 1.15, clouds: 1.3, storm: true, mist: 1.2, snow: false };
    return { kind: 'cloud', label: 'Cloudy', rain: 0, clouds: 1, storm: false, mist: 0.8, snow: false };
  }
  function iconKey(phase, kind) {
    if (kind === 'clear') return phase === 'night' ? 'moon' : 'sun';
    return kind;
  }
  function timeIn(tz, d) {
    try { return (d || new Date()).toLocaleTimeString([], tz ? { hour: 'numeric', minute: '2-digit', timeZone: tz } : { hour: 'numeric', minute: '2-digit' }); }
    catch (e) { var x = d || new Date(); return x.getHours() + ':' + ('0' + x.getMinutes()).slice(-2); }
  }
  var place = function (id) { for (var i = 0; i < PLACES.length; i++) if (PLACES[i].id === id) return PLACES[i]; return PLACES[0]; };
  var nameOf = function (id) { var d = store[id]; return id === 'here' ? (d && d.name) || 'Your location' : place(id).name; };

  // ---------- publish to the page ----------
  function publish() {
    var d = store[pick];
    if (preview) {
      var p = fromCode(SKIES.filter(function (s) { return s[0] === preview.kind; })[0][2], preview.kind === 'clear' ? 0 : 90);
      apply(p, preview.phase, true);
    } else if (d) {
      apply(fromCode(d.code, d.cloud), phaseBySun(Date.now(), d.rise, d.set), true);
    } else {
      state.live = false; state.phase = phaseByClock(new Date());
    }
    document.documentElement.dataset.sky = state.phase;
    document.documentElement.dataset.wx = state.live ? state.kind : 'clear';
    window.F1Weather.ready = state.live;
    render();
    try { document.dispatchEvent(new CustomEvent('f1weather', { detail: state })); } catch (e) {}
  }
  function apply(w, phase, live) {
    state.live = live; state.kind = w.kind; state.label = w.label; state.rain = w.rain; state.clouds = w.clouds;
    state.storm = w.storm; state.mist = w.mist; state.snow = w.snow; state.phase = phase;
  }

  // ---------- chip ----------
  function render() {
    if (!chip) return;
    var d = store[pick];
    var key = iconKey(state.phase, preview || d ? state.kind : 'clear');
    chip.dataset.wx = key === 'moon' || key === 'sun' ? key : state.kind;
    chip.querySelector('svg').innerHTML = ICONS[key];
    chip.querySelector('.wx-temp').textContent = !preview && d ? Math.round(d.temp) + '°' : '';
    var time = timeIn(d && d.tz);
    var meta = chip.querySelector('.wx-meta');
    if (preview) {
      meta.innerHTML = '<span class="wx-tag">Preview</span> ' + label(TIMES, preview.phase) + ' · ' + label(SKIES, preview.kind);
      chip.setAttribute('aria-label', 'Weather preview: ' + label(TIMES, preview.phase) + ', ' + label(SKIES, preview.kind) + '. Change location or preview');
    } else {
      meta.innerHTML = (d ? '<span class="wx-cond">' + state.label + ' · </span>' : '') +
        '<span class="wx-city">' + (d ? esc(nameOf(pick)) + ' · ' : '') + '</span><span class="wx-time">' + time + '</span>';
      chip.setAttribute('aria-label', (d ? state.label + ', ' + Math.round(d.temp) + '°C in ' + nameOf(pick) + ', ' : '') + time + '. Change location or preview');
    }
    if (panel && !panel.hidden) renderPanel();
  }
  function label(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i][0] === id) return arr[i][1]; return id; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- dropdown ----------
  function buildPanel() {
    panel = document.createElement('div');
    panel.className = 'wx-panel';
    panel.id = 'wx-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Weather and time');
    var seg = function (arr, cls, attr) {
      return '<div class="wx-seg ' + cls + '" role="group">' + arr.map(function (x) {
        var ic = attr === 'kind' ? svg(x[0] === 'clear' ? 'sun' : x[0]) : svg(x[0] === 'night' ? 'moon' : 'sun');
        return '<button type="button" data-' + attr + '="' + x[0] + '" aria-pressed="false">' + ic + x[1] + '</button>';
      }).join('') + '</div>';
    };
    panel.innerHTML =
      '<p class="wx-h">' + svg('pin') + 'Locations</p><ul class="wx-list" role="radiogroup" aria-label="Location"></ul>' +
      '<div class="wx-sep"></div>' +
      '<p class="wx-h">' + svg('flask') + 'Try a sky</p><p class="wx-sub">Preview any time and weather on the page.</p>' +
      '<p class="wx-h" style="margin-top:4px">Time of day</p>' + seg(TIMES, 't4', 'phase') +
      '<p class="wx-h">Weather</p>' + seg(SKIES, 't3', 'kind') +
      '<button type="button" class="wx-live" hidden>Back to live weather</button>' +
      '<p class="wx-note">Live data from Open-Meteo. Your location is approximate, from your connection.</p>';
    list = panel.querySelector('.wx-list');
    liveBtn = panel.querySelector('.wx-live');
    document.body.appendChild(panel); // outside the blurred top bar, which would trap a fixed panel

    panel.addEventListener('click', function (e) {
      var row = e.target.closest('.wx-row'), b = e.target.closest('.wx-seg button');
      if (row) { choose(row.dataset.id); return; }
      if (b) {
        var cur = preview || { phase: state.phase, kind: state.kind || 'rain' };
        preview = { phase: b.dataset.phase || cur.phase, kind: b.dataset.kind || cur.kind };
        publish();
        return;
      }
      if (e.target.closest('.wx-live')) { preview = null; publish(); chip.focus(); }
    });
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); chip.focus(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var rows = [].slice.call(list.querySelectorAll('.wx-row')), i = rows.indexOf(document.activeElement);
        if (i < 0) return;
        e.preventDefault();
        rows[(i + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length].focus();
      }
    });
  }
  function renderPanel() {
    list.innerHTML = PLACES.map(function (p) {
      var d = store[p.id], w = d ? fromCode(d.code, d.cloud) : null;
      var ph = d ? phaseBySun(Date.now(), d.rise, d.set) : null;
      var ic = w ? iconKey(ph, w.kind) : (p.id === 'here' ? 'pin' : 'cloud');
      var sub = d ? w.label + ' · ' + timeIn(d.tz) : (allLoaded === -1 ? 'Weather unavailable' : 'Loading…');
      var on = !preview && p.id === pick;
      return '<li><button type="button" class="wx-row" role="radio" aria-checked="' + on + '" data-id="' + p.id + '"' +
        ' data-wx="' + (w ? w.kind : '') + '">' + svg(ic) + '<span><b>' + esc(nameOf(p.id)) + (p.id === 'here' && d ? ' <small style="display:inline;color:#E10600">· You</small>' : '') + '</b><small>' + sub + '</small></span>' +
        '<span class="wx-t">' + (d ? Math.round(d.temp) + '°' : '') + '</span></button></li>';
    }).join('');
    [].forEach.call(panel.querySelectorAll('.wx-seg button'), function (b) {
      var on = !!preview && (b.dataset.phase ? b.dataset.phase === preview.phase : b.dataset.kind === preview.kind);
      b.setAttribute('aria-pressed', on);
    });
    liveBtn.hidden = !preview;
  }
  function choose(id) {
    pick = id; preview = null;
    try { localStorage.setItem(PICK, id); } catch (e) {}
    publish();
    if (!store[id]) loadPlace(id);
  }
  // place the panel under the chip (full width with side margins on phones)
  function place_() {
    var r = chip.getBoundingClientRect(), top = Math.round(r.bottom + 10);
    var bar = chip.closest('header') || chip;
    if (innerWidth <= 760) {
      top = Math.round(bar.getBoundingClientRect().bottom + 8);
      panel.style.left = '12px'; panel.style.right = '12px';
    } else {
      panel.style.left = 'auto'; panel.style.right = Math.max(12, Math.round(innerWidth - r.right)) + 'px';
    }
    panel.style.top = top + 'px';
    panel.style.maxHeight = Math.min(640, innerHeight - top - 16) + 'px';
  }
  function open() {
    place_();
    panel.hidden = false;
    panel.classList.remove('is-in'); void panel.offsetWidth; panel.classList.add('is-in');
    chip.setAttribute('aria-expanded', 'true');
    renderPanel();
    loadAll();
    var sel = list.querySelector('[aria-checked="true"]') || list.querySelector('.wx-row');
    if (sel) sel.focus({ preventScroll: true });
    document.addEventListener('pointerdown', outside, true);
    addEventListener('resize', place_);
  }
  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    chip.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    removeEventListener('resize', place_);
  }
  function outside(e) { if (!wrap.contains(e.target) && !panel.contains(e.target)) close(); }

  function mount() {
    var nav = document.querySelector('header nav');
    if (!nav || document.querySelector('.wx-chip')) return;
    if (!document.getElementById('wx-css')) {
      var st = document.createElement('style'); st.id = 'wx-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    wrap = document.createElement('div');
    wrap.className = 'wx-wrap';
    wrap.innerHTML = '<button type="button" class="wx-chip" aria-haspopup="dialog" aria-expanded="false" aria-controls="wx-panel">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><span class="wx-temp"></span><span class="wx-meta"></span>' + svg('chev', 'wx-chev') + '</button>';
    chip = wrap.firstChild;
    nav.appendChild(wrap);
    buildPanel();
    chip.addEventListener('click', function () { panel.hidden ? open() : close(); });
    render();
    setInterval(publish, 30000);
  }

  // ---------- data ----------
  function readCache() {
    try { var c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c && c.s) return c.s; } catch (e) {}
    return {};
  }
  function saveCache() {
    try { localStorage.setItem(CACHE, JSON.stringify({ s: store })); } catch (e) {}
  }
  var fresh = function (id) { return store[id] && Date.now() - store[id].at < TTL; };

  function getJSON(url, ms) {
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(url, { signal: ctl ? ctl.signal : undefined, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { clearTimeout(to); if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  // Open-Meteo for one or more points; returns them in order
  function weatherFor(pts) {
    var q = '?latitude=' + pts.map(function (p) { return p.lat.toFixed(2); }).join(',') +
      '&longitude=' + pts.map(function (p) { return p.lon.toFixed(2); }).join(',') +
      '&current=temperature_2m,weather_code,cloud_cover&daily=sunrise,sunset&timezone=auto&forecast_days=1';
    return getJSON(API + q, 7000).then(function (r) {
      return (Array.isArray(r) ? r : [r]).map(function (w) {
        var off = (w.utc_offset_seconds || 0) * 1000;
        var t = function (s) { return s ? Date.parse(s + 'Z') - off : 0; };
        return { temp: w.current.temperature_2m, code: w.current.weather_code, cloud: w.current.cloud_cover, tz: w.timezone,
          rise: t(w.daily && w.daily.sunrise && w.daily.sunrise[0]), set: t(w.daily && w.daily.sunset && w.daily.sunset[0]), at: Date.now() };
      });
    });
  }
  var here = null; // pending lookup of the visitor's own place
  function loadHere() {
    if (fresh('here')) return Promise.resolve();
    return here || (here = getJSON(GEO, 5000).then(function (g) {
      var lat = parseFloat(g.latitude), lon = parseFloat(g.longitude);
      if (!isFinite(lat) || !isFinite(lon)) throw new Error('no location');
      return weatherFor([{ lat: lat, lon: lon }]).then(function (r) {
        r[0].name = g.city || 'Your location';
        store.here = r[0]; saveCache();
        if (pick === 'here') publish(); else render();
      });
    }).catch(function () { here = null; }));
  }
  function loadPlace(id) {
    if (id === 'here') return loadHere();
    if (fresh(id)) return Promise.resolve();
    return weatherFor([place(id)]).then(function (r) { store[id] = r[0]; saveCache(); publish(); }).catch(function () {});
  }
  function loadAll() {
    if (allLoaded === 1) return;
    var need = PLACES.filter(function (p) { return p.id !== 'here' && !fresh(p.id); });
    loadHere();
    if (!need.length) { allLoaded = 1; renderPanel(); return; }
    allLoaded = 1;
    weatherFor(need).then(function (r) {
      need.forEach(function (p, i) { store[p.id] = r[i]; });
      saveCache();
      render(); if (!panel.hidden) renderPanel();
    }).catch(function () { allLoaded = -1; if (!panel.hidden) renderPanel(); allLoaded = 0; });
  }

  // ---------- rain, snow and lightning on pages without the home hero ----------
  // (the home page draws its own in f1-hero-fx.js)
  function pageSky() {
    if (document.querySelector('script[src*="f1-hero-fx"]')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = document.createElement('canvas'), g = cv.getContext('2d');
    if (!g) return;
    cv.className = 'f1r'; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';
    document.body.appendChild(cv);
    var W = 0, H = 0, dpr = 1, drops = [], raf = 0, last = 0, flash = 0, nextBolt = 4;
    var wx = { rain: 0, snow: false, storm: false };
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
    }
    function drop(any) {
      var z = Math.pow(Math.random(), 1.6) * 0.8 + 0.2;
      return { x: Math.random() * W * 1.2, y: any ? Math.random() * H : -20 - Math.random() * 40, z: z, v: 700 + 900 * z, l: 8 + 26 * z };
    }
    function count() { return wx.rain > 0 ? Math.round(Math.min(W < 700 ? 160 : 360, W * H / 5200) * Math.min(1.2, wx.rain)) : 0; }
    function fill() { var n = count(); while (drops.length < n) drops.push(drop(true)); drops.length = n; }
    function frame(now) {
      raf = 0;
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      var spd = wx.snow ? 0.12 : 1, lk = wx.snow ? 0.1 : 1, wind = 0.16;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round';
      if (wx.storm) {
        nextBolt -= dt;
        if (nextBolt <= 0) { flash = 1; nextBolt = 3 + Math.random() * 5; }
      }
      if (flash > 0.01) { g.fillStyle = 'rgba(200,215,255,' + (flash * 0.16) + ')'; g.fillRect(0, 0, W, H); flash *= Math.pow(0.02, dt); } else flash = 0;
      for (var b = 0; b < 3; b++) {
        g.beginPath();
        for (var i = 0; i < drops.length; i++) {
          var d = drops[i], zz = (d.z - 0.2) / 0.8;
          if (zz < b / 3 || zz >= (b + 1) / 3) continue;
          d.y += d.v * dt * spd; d.x -= d.v * wind * dt * spd;
          if (d.y - d.l > H || d.x < -40) { drops[i] = drop(false); continue; }
          g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * wind * lk, d.y - d.l * lk);
        }
        g.strokeStyle = 'rgba(200,208,222,' + ((0.08 + 0.12 * b) * (wx.snow ? 2.2 : 1) + flash * 0.2) + ')';
        g.lineWidth = (0.6 + 0.5 * b) * (wx.snow ? 2.6 : 1);
        g.stroke();
      }
      if (drops.length || flash) go();
    }
    function go() { if (!raf && !document.hidden && (drops.length || wx.storm)) raf = requestAnimationFrame(frame); }
    function update(st) {
      wx.rain = st.live ? st.rain || 0 : 0; wx.snow = !!(st.live && st.snow); wx.storm = !!(st.live && st.storm);
      fill(); if (!drops.length && !wx.storm) g.clearRect(0, 0, W, H);
      last = 0; go();
    }
    size();
    addEventListener('resize', function () { size(); fill(); });
    document.addEventListener('visibilitychange', function () { last = 0; go(); });
    document.addEventListener('f1weather', function (e) { update(e.detail); });
    update(state);
  }

  function start() {
    store = readCache();
    mount();
    pageSky();
    publish();
    loadPlace(pick);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
