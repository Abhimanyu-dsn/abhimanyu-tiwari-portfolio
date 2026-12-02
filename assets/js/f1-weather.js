/* Live time and weather for the visitor.
   Shows a chip at the right end of the top bar ("24° Rain · Mumbai · 9:42 PM") and tells the
   page what the sky is doing where the visitor is, so the home hero can match it
   (assets/js/f1-hero-fx.js listens for the `f1weather` event and reads window.F1Weather).
   - Approximate location: from the visitor's connection (get.geojs.io; no permission prompt,
     city-level only, nothing stored on any server of ours).
   - Weather and sunrise/sunset: Open-Meteo (free, no key).
   Cached in the browser for 30 minutes. If anything fails, the chip still shows the local time
   and the hero keeps its default rainy night. */
(function () {
  'use strict';
  var GEO = 'https://get.geojs.io/v1/ip/geo.json';
  var WX = 'https://api.open-meteo.com/v1/forecast';
  var KEY = 'f1-wx-v1', TTL = 30 * 60 * 1000;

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
    snow: CLOUD_UP + '<path d="M8 19h.01M12 21h.01M16 19h.01"/>'
  };

  var CSS =
    '.wx-chip{display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 16px 0 12px;margin-left:8px;border-radius:22px;' +
    'background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#E6E6E6;font-size:var(--fs-label,14px);font-weight:600;white-space:nowrap;flex:none}' +
    '.wx-chip svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}' +
    '.wx-chip[data-wx="rain"] svg,.wx-chip[data-wx="storm"] svg{color:#7FB2FF}.wx-chip[data-wx="sun"] svg{color:#FFC24A}' +
    '.wx-meta{font-weight:500;color:#A5A5A5}' +
    '.wx-temp:empty{display:none}' +
    '@media (max-width:1279px){.wx-city{display:none}}' +
    '@media (max-width:1023px){.wx-meta{display:none}}' +
    '@media (max-width:760px){.wx-chip{height:40px;padding:0 10px;gap:4px;margin-left:2px}.wx-chip svg{width:18px;height:18px}}';

  var state = { live: false, phase: phaseByClock(new Date()), kind: 'rain', rain: 1, clouds: 1, storm: true, mist: 1, snow: false };
  window.F1Weather = { state: state, ready: false };
  var chip, data = null;

  function phaseByClock(d) {
    var h = d.getHours() + d.getMinutes() / 60;
    if (h >= 5 && h < 7) return 'dawn';
    if (h >= 7 && h < 17.5) return 'day';
    if (h >= 17.5 && h < 19.5) return 'dusk';
    return 'night';
  }
  // dawn/dusk = the hour either side of sunrise/sunset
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

  function icon(phase, kind) {
    if (kind === 'rain') return ['rain', ICONS.rain];
    if (kind === 'storm') return ['storm', ICONS.storm];
    if (kind === 'fog') return ['fog', ICONS.fog];
    if (kind === 'snow') return ['snow', ICONS.snow];
    if (kind === 'cloud') return ['cloud', ICONS.cloud];
    return phase === 'night' ? ['moon', ICONS.moon] : ['sun', ICONS.sun];
  }

  function timeText(d) {
    try { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2); }
  }

  function render() {
    if (!chip) return;
    var now = new Date();
    var ic = icon(state.phase, data ? state.kind : 'clear');
    chip.dataset.wx = ic[0];
    chip.querySelector('svg').innerHTML = ic[1];
    chip.querySelector('.wx-temp').textContent = data ? Math.round(data.temp) + '°' : '';
    chip.querySelector('.wx-cond').textContent = data ? data.label + ' · ' : '';
    chip.querySelector('.wx-city').textContent = data && data.city ? data.city + ' · ' : '';
    chip.querySelector('.wx-time').textContent = timeText(now);
    chip.title = data
      ? data.label + ', ' + Math.round(data.temp) + '°C' + (data.city ? ' in ' + data.city : '') + ' (approximate location)'
      : 'Your local time';
    chip.setAttribute('aria-label', chip.title + ', ' + timeText(now));
  }

  function publish() {
    if (data) {
      var w = fromCode(data.code, data.cloud);
      state.live = true; state.kind = w.kind; state.rain = w.rain; state.clouds = w.clouds;
      state.storm = w.storm; state.mist = w.mist; state.snow = w.snow;
      state.phase = phaseBySun(Date.now(), data.rise, data.set);
      data.label = w.label;
    } else state.phase = phaseByClock(new Date());
    document.documentElement.dataset.sky = state.phase;
    window.F1Weather.ready = state.live;
    render();
    try { document.dispatchEvent(new CustomEvent('f1weather', { detail: state })); } catch (e) {}
  }

  function mount() {
    var nav = document.querySelector('header nav');
    if (!nav || document.querySelector('.wx-chip')) return;
    if (!document.getElementById('wx-css')) {
      var st = document.createElement('style'); st.id = 'wx-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    chip = document.createElement('div');
    chip.className = 'wx-chip';
    chip.setAttribute('role', 'img');
    chip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><span class="wx-temp"></span>' +
      '<span class="wx-meta"><span class="wx-cond"></span><span class="wx-city"></span><span class="wx-time"></span></span>';
    nav.appendChild(chip);
    render();
    setInterval(function () { var p = state.phase; publish(); if (p !== state.phase) render(); }, 30000);
  }

  function readCache() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < TTL) return c.d; } catch (e) {}
    return null;
  }
  function writeCache(d) { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} }

  function getJSON(url, ms) {
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(url, { signal: ctl ? ctl.signal : undefined, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { clearTimeout(to); if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  function load() {
    var cached = readCache();
    if (cached) { data = cached; publish(); return; }
    getJSON(GEO, 5000).then(function (g) {
      var lat = parseFloat(g.latitude), lon = parseFloat(g.longitude);
      if (!isFinite(lat) || !isFinite(lon)) throw new Error('no location');
      var q = '?latitude=' + lat.toFixed(2) + '&longitude=' + lon.toFixed(2) +
        '&current=temperature_2m,weather_code,cloud_cover&daily=sunrise,sunset&timezone=auto&forecast_days=1';
      return getJSON(WX + q, 6000).then(function (w) {
        var off = (w.utc_offset_seconds || 0) * 1000;
        var t = function (s) { return s ? Date.parse(s + 'Z') - off : 0; }; // local ISO → epoch ms
        data = {
          temp: w.current.temperature_2m, code: w.current.weather_code, cloud: w.current.cloud_cover,
          rise: t(w.daily && w.daily.sunrise && w.daily.sunrise[0]), set: t(w.daily && w.daily.sunset && w.daily.sunset[0]),
          city: g.city || ''
        };
        writeCache(data);
        publish();
      });
    }).catch(function () { publish(); });
  }

  function start() { mount(); publish(); load(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
