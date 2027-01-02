/* Hero: one particle system that shows Abhi's design process as four shapes, one at a time.
   Discover (a magnifying glass) → Define (stacked layers) → Design (a product interface) → Deliver (rising growth),
   then it disperses and gathers into the magnifying glass again.

   How it works
   - Plain WebGL, no library. One persistent buffer: every particle carries its place in all four shapes
     (aP0..aP3) and a seed; the GPU moves it between them, so the same particles travel from shape to shape.
   - The CPU only runs the timeline (15 s per shape, a few seconds of travel) and sets a handful of uniforms.
   - Additive glow: each frame draws the particles twice, a wide faint halo pass and a fine core pass.
   - Stops when the hero is off screen or the tab is hidden; fewer particles on small or modest devices.
   - Reduced motion: no travel or drift; the still shape changes every 15 s.
   - No WebGL: the stage text still changes; the visual stays a quiet glow. */
(() => {
  const fig = document.querySelector('.pz'); if (!fig) return;
  const canvas = fig.querySelector('.pz-canvas');
  const stagesEl = [...fig.querySelectorAll('.pz-stage')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const HOLD = 15, MORPH = 2.8, LOOP_MORPH = 3.8, ARRIVE = 3.2;
  // No stage behind the particles: they sit on the page itself. On dark paper they glow (additive light);
  // on light paper they are drawn as deeper ink of the same hues, blended normally, so they stay visible.
  const COLORS_DARK = [[0.62, 0.42, 1.0], [0.24, 0.55, 1.0], [1.0, 0.64, 0.24], [0.14, 0.83, 0.6]];    // purple, blue, amber, emerald
  const COLORS_LIGHT = [[0.42, 0.2, 0.92], [0.1, 0.36, 0.88], [0.85, 0.42, 0.02], [0.02, 0.56, 0.38]];
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  let COLORS = isDark() ? COLORS_DARK : COLORS_LIGHT;
  const CSSCOL = ['#9d6bff', '#3d8bff', '#ffa53d', '#22d39a'];

  /* ---------- the info panel ---------- */
  let shown = 0;
  function showStage(k) {
    if (k === shown && !stagesEl[k].hidden) return;
    const old = stagesEl[shown];
    old.classList.remove('is-in');
    const next = stagesEl[k];
    setTimeout(() => {
      old.hidden = true; next.hidden = false;
      requestAnimationFrame(() => next.classList.add('is-in'));
    }, still ? 0 : 240);
    fig.style.setProperty('--pz-c', CSSCOL[k]);
    shown = k;
  }
  stagesEl[0].classList.add('is-in'); fig.style.setProperty('--pz-c', CSSCOL[0]);

  /* ---------- shapes (unit space, about -1.1..1.1) ---------- */
  const cores = navigator.hardwareConcurrency || 4;
  const small = innerWidth < 700;
  const N = small ? 6500 : cores <= 4 ? 10000 : 15000;
  let s = 20260101;
  const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const seg = (a, b, j = 0.006) => { const p = lerp(a, b, rnd()); return [p[0] + (rnd() - .5) * j, p[1] + (rnd() - .5) * j, p[2] + (rnd() - .5) * j]; };
  const rectOutline = (x0, y0, x1, y1, z) => {            // a random point on a rectangle's edge, evenly by length
    const w = x1 - x0, h = y1 - y0, L = 2 * (w + h); let d = rnd() * L;
    if (d < w) return [x0 + d, y1, z]; d -= w;
    if (d < h) return [x1, y1 - d, z]; d -= h;
    if (d < w) return [x1 - d, y0, z]; d -= w;
    return [x0, y0 + d, z];
  };
  const rectFill = (x0, y0, x1, y1, z) => [x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), z];
  const rotY = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
  const rotX = (p, a) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)];

  // roles: fx.x 1 orbits the lens, 2 escapes and returns (Discover) · fx.z 1 interaction point (Design)
  //        fx.w 1 ripple on the floor, 2 rising spark (Deliver)
  const P = [new Float32Array(N * 3), new Float32Array(N * 3), new Float32Array(N * 3), new Float32Array(N * 3)];
  const SEED = new Float32Array(N * 4), FX = new Float32Array(N * 4);
  const put = (k, i, p) => { P[k][i * 3] = p[0]; P[k][i * 3 + 1] = p[1]; P[k][i * 3 + 2] = p[2]; };

  // Discover: a lens (a torus), a little glass, a handle, particles orbiting it and a few that wander off and back
  const LC = [-0.18, 0.2, 0], LR = 0.56;
  function discover(i, u) {
    if (u < 0.5) {                                       // the rim
      const a = rnd() * Math.PI * 2, b = rnd() * Math.PI * 2, r = 0.055 * Math.sqrt(rnd());
      return [LC[0] + (LR + r * Math.cos(b)) * Math.cos(a), LC[1] + (LR + r * Math.cos(b)) * Math.sin(a), r * Math.sin(b)];
    }
    if (u < 0.6) {                                       // the glass: sparse, with a highlight arc
      const a = rnd() * Math.PI * 2, r = LR * 0.9 * Math.sqrt(rnd());
      return [LC[0] + r * Math.cos(a), LC[1] + r * Math.sin(a), (rnd() - .5) * 0.02];
    }
    if (u < 0.8) {                                       // the handle, down and to the right
      const d = [Math.cos(-Math.PI / 4), Math.sin(-Math.PI / 4)], t = rnd();
      const len = LR + 0.06 + t * 0.62, a = rnd() * Math.PI * 2, r = (0.075 + 0.015 * t) * Math.sqrt(rnd() * 0.3 + 0.7);
      const nx = -d[1], ny = d[0];
      return [LC[0] + d[0] * len + nx * r * Math.cos(a), LC[1] + d[1] * len + ny * r * Math.cos(a), r * Math.sin(a)];
    }
    FX[i * 4] = u < 0.96 ? 1 : 2;                          // orbiters (placed by the shader) and wanderers
    const a = rnd() * Math.PI * 2;
    return [LC[0] + LR * Math.cos(a), LC[1] + LR * Math.sin(a), 0];
  }

  // Define: four stacked plates seen from above at an angle: dense edges, a light grid on each face
  function define(i, u) {
    const layer = Math.floor(rnd() * 4), y = -0.66 + layer * 0.44, h = 0.82 - layer * 0.1;
    let p;
    if (u < 0.55) p = rectOutline(-h, -h, h, h, 0);
    else if (u < 0.85) {                                 // grid lines on the face
      const lines = 6, along = rnd() * 2 * h - h, at = -h + (Math.floor(rnd() * (lines + 1)) / lines) * 2 * h;
      p = rnd() < 0.5 ? [along, at, 0] : [at, along, 0];
    } else p = rectFill(-h, -h, h, h, 0);
    let q = [p[0], y + (rnd() - .5) * 0.012, p[1]];       // lie the plate flat
    q = rotY(q, Math.PI / 4);
    q = [q[0], q[1], q[2]];
    if (u >= 0.85) q[1] += (rnd() - .5) * 0.02;
    return rotX(q, -0.42);
  }

  // Design: a browser frame with a header, cards, lines of text and a button; a phone in front; interaction points
  function design(i, u) {
    let p;
    const W = [-1.0, -0.6, 0.62, 0.62];                  // x0 y0 x1 y1 of the main frame
    if (u < 0.16) p = rectOutline(W[0], W[1], W[2], W[3], 0);
    else if (u < 0.22) p = seg([W[0], 0.48, 0], [W[2], 0.48, 0]);                        // header bar
    else if (u < 0.27) { const c = Math.floor(rnd() * 3); p = [W[0] + 0.06 + c * 0.05 + (rnd() - .5) * 0.02, 0.55 + (rnd() - .5) * 0.02, 0]; }  // window dots
    else if (u < 0.45) { const c = Math.floor(rnd() * 3), x0 = W[0] + 0.08 + c * 0.53; p = rectOutline(x0, 0.0, x0 + 0.45, 0.38, 0); }        // cards
    else if (u < 0.58) { const c = Math.floor(rnd() * 3), x0 = W[0] + 0.08 + c * 0.53, r = Math.floor(rnd() * 3); p = seg([x0 + 0.05, 0.27 - r * 0.08, 0], [x0 + 0.05 + (r === 0 ? 0.3 : 0.22), 0.27 - r * 0.08, 0], 0.004); }
    else if (u < 0.66) { const r = Math.floor(rnd() * 3); p = seg([W[0] + 0.08, -0.14 - r * 0.1, 0], [W[0] + (r === 2 ? 0.7 : 1.1), -0.14 - r * 0.1, 0], 0.004); }
    else if (u < 0.72) p = rectFill(W[0] + 0.08, -0.52, W[0] + 0.48, -0.42, 0);            // button
    else if (u < 0.82) p = rectOutline(0.5, -0.72, 0.98, 0.3, 0.42);                          // phone
    else if (u < 0.88) { const r = Math.floor(rnd() * 4); p = seg([0.57, 0.18 - r * 0.2, 0.42], [0.91, 0.18 - r * 0.2, 0.42], 0.004); }
    else if (u < 0.94) {                                   // interaction points
      FX[i * 4 + 2] = 1;
      const pts = [[W[0] + 0.28, -0.47, 0], [W[0] + 0.61, 0.19, 0], [0.74, -0.5, 0.42], [0.2, 0.55, 0]];
      const c = pts[Math.floor(rnd() * pts.length)], a = rnd() * Math.PI * 2, r = 0.045 + rnd() * 0.01;
      p = [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2]];
    } else p = seg([W[0] + 0.48, -0.47, 0], [0.5, -0.5, 0.42], 0.01);                         // a connection to the phone
    return rotX(rotY(p, -0.32), 0.12);
  }

  // Deliver: rising bars, a line through their tops, ripples on the floor and sparks rising
  const BARS = 5;
  const barTop = (b) => -0.62 + 0.28 + b * 0.27;
  function deliver(i, u) {
    const FLOOR = -0.66;
    let p;
    if (u < 0.5) {                                         // bar edges (boxes)
      const b = Math.floor(rnd() * BARS), x = -0.8 + b * 0.4, d = 0.12, top = barTop(b);
      const e = Math.floor(rnd() * 12), t = rnd();
      const c = [[-d, -d], [d, -d], [d, d], [-d, d]];
      if (e < 4) { const k = c[e]; p = [x + k[0], FLOOR + t * (top - FLOOR), k[1]]; }          // verticals
      else if (e < 8) { const a = c[e - 4], bb = c[(e - 3) % 4]; p = [x + a[0] + (bb[0] - a[0]) * t, top, a[1] + (bb[1] - a[1]) * t]; }
      else { const a = c[e - 8], bb = c[(e - 7) % 4]; p = [x + a[0] + (bb[0] - a[0]) * t, FLOOR, a[1] + (bb[1] - a[1]) * t]; }
      if (rnd() < 0.25) p = [x + (rnd() - .5) * 2 * d, FLOOR + rnd() * (top - FLOOR), d];   // a little fill on the front face
    } else if (u < 0.64) {                                 // the line joining the tops, and its points
      const b = Math.floor(rnd() * (BARS - 1)), t = rnd();
      const a = [-0.8 + b * 0.4, barTop(b) + 0.16, 0], c = [-0.8 + (b + 1) * 0.4, barTop(b + 1) + 0.16, 0];
      if (rnd() < 0.3) { const k = rnd() < 0.5 ? a : c, an = rnd() * Math.PI * 2, r = 0.035; p = [k[0] + r * Math.cos(an), k[1] + r * Math.sin(an), 0]; }
      else p = seg(a, c, 0.005);
    } else if (u < 0.86) { FX[i * 4 + 3] = 1; p = [0, FLOOR, 0]; }                              // ripples (placed by the shader)
    else { FX[i * 4 + 3] = 2; const b = Math.floor(rnd() * BARS); p = [-0.8 + b * 0.4 + (rnd() - .5) * 0.2, FLOOR, (rnd() - .5) * 0.2]; }  // sparks
    return rotX(rotY(p, 0.35), -0.22);
  }

  for (let i = 0; i < N; i++) {
    const u = (i + rnd()) / N;                             // stratified, so every shape gets its share of each part
    put(0, i, discover(i, (u * 7.31) % 1));
    put(1, i, define(i, (u * 3.17) % 1));
    put(2, i, design(i, (u * 5.13) % 1));
    put(3, i, deliver(i, (u * 2.71) % 1));
    for (let k = 0; k < 4; k++) SEED[i * 4 + k] = rnd();
  }

  /* ---------- WebGL ---------- */
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) { fig.classList.add('pz-nogl'); return runTextOnly(); }

  const VERT = `
  attribute vec3 aP0; attribute vec3 aP1; attribute vec3 aP2; attribute vec3 aP3;
  attribute vec4 aSeed; attribute vec4 aFx;
  uniform vec4 uFrom; uniform float uFromS; uniform vec4 uTo; uniform float uToS;
  uniform float uT; uniform float uTravel; uniform float uTime; uniform float uMotion;
  uniform vec2 uRot; uniform vec2 uScale; uniform float uSize; uniform float uHalo;
  uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uPtr; uniform vec3 uSpark;
  varying vec3 vCol; varying float vA;
  const float PI = 3.14159265;
  vec3 scatter(){ vec3 d = normalize(vec3(aSeed.y - .5, aSeed.z - .5, aSeed.w - .5) + 1e-4); return d * (1.3 + aSeed.x * 1.6); }
  vec3 orbit(){                              // a ring around the lens, each in its own tilted plane
    float a = aSeed.y * 6.2832 + uTime * (0.18 + aSeed.z * 0.35) * uMotion;
    float r = 0.7 + aSeed.w * 0.36;
    float tilt = (aSeed.z - .5) * 1.6, tw = aSeed.x * 6.2832;
    vec3 u = vec3(cos(tw), sin(tw), 0.0), v = normalize(cross(vec3(sin(tilt) * .4, cos(tilt) * .2, 1.0), u));
    return vec3(-0.18, 0.2, 0.0) + r * (cos(a) * u + sin(a) * v) * vec3(1.0, 1.0, 0.6);
  }
  vec3 shape(vec4 w, float sc, out float extra){
    extra = 0.0;
    vec3 p = aP0 * w.x + aP1 * w.y + aP2 * w.z + aP3 * w.w + scatter() * sc;
    // Discover: orbiters circle the lens; wanderers slip away now and then and come back
    float orb = step(0.5, aFx.x) * step(aFx.x, 1.5), wander = step(1.5, aFx.x);
    p += w.x * orb * (orbit() - aP0);
    float out1 = pow(max(0.0, sin(uTime * 0.31 * uMotion + aSeed.y * 6.2832)), 8.0);
    p += w.x * wander * normalize(aP0 - vec3(-0.18, 0.2, 0.0) + 1e-4) * out1 * (0.5 + aSeed.w * 0.7);
    // Deliver: ripples spread over the floor, sparks rise from the bars
    float rip = step(0.5, aFx.w) * step(aFx.w, 1.5), rise = step(1.5, aFx.w);
    float ring = floor(aSeed.z * 3.0);
    float rr = fract(uTime * 0.16 * uMotion + ring / 3.0) * 1.35 + 0.08;
    vec3 rp = vec3(cos(aSeed.y * 6.2832) * rr, 0.0, sin(aSeed.y * 6.2832) * rr * 0.55) + vec3(0.0, -0.66, 0.0);
    float cy = cos(0.35), sy = sin(0.35); rp = vec3(rp.x * cy + rp.z * sy, rp.y, -rp.x * sy + rp.z * cy);
    float cx = cos(-0.22), sx = sin(-0.22); rp = vec3(rp.x, rp.y * cx - rp.z * sx, rp.y * sx + rp.z * cx);
    p += w.w * rip * (rp - aP3);
    float up = fract(uTime * 0.12 * uMotion + aSeed.y);
    p += w.w * rise * vec3(0.0, up * 1.25, 0.0);
    extra = w.w * (rip * (1.0 - smoothstep(0.3, 1.4, rr)) * 0.9 - rip + rise * (sin(up * PI) - 1.0))
          + w.z * step(0.5, aFx.z) * (0.6 + 0.4 * sin(uTime * 3.0 + aSeed.y * 6.0));
    return p;
  }
  void main(){
    float ea, eb;
    vec3 a = shape(uFrom, uFromS, ea), b = shape(uTo, uToS, eb);
    // each particle leaves a little later or earlier than its neighbours, and travels on a curve
    float t = clamp((uT - aSeed.x * 0.35) / 0.65, 0.0, 1.0);
    float e = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(a, b, e);
    float arc = sin(e * PI);
    vec3 dir = normalize(vec3(aSeed.w - .5, aSeed.y - .5, aSeed.z - .5) + 1e-4);
    p += (dir * (0.35 + aSeed.w * 0.65) + cross(p, vec3(0.0, 1.0, 0.0)) * 0.6) * arc * uTravel;
    // breathing drift, so a formation is never frozen
    p += 0.012 * uMotion * vec3(sin(uTime * (0.6 + aSeed.x) + aSeed.y * 6.2832), cos(uTime * (0.5 + aSeed.z) + aSeed.x * 6.2832), sin(uTime * (0.55 + aSeed.w) + aSeed.z * 6.2832));
    // view: a slow turn plus the pointer's pull
    float cyw = cos(uRot.x), syw = sin(uRot.x), cp = cos(uRot.y), sp = sin(uRot.y);
    p = vec3(p.x * cyw + p.z * syw, p.y, -p.x * syw + p.z * cyw);
    p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
    float persp = 3.6 / (3.6 - p.z);
    vec2 sc = p.xy * persp;
    vec2 away = sc - uPtr.xy; float near = exp(-dot(away, away) * 18.0) * uPtr.z;
    sc += normalize(away + 1e-4) * near * 0.05;
    gl_Position = vec4(sc * uScale, 0.0, 1.0);
    float extra = mix(ea, eb, e);
    float depth = clamp(0.55 + p.z * 0.45, 0.25, 1.0);
    float sparkle = step(0.93, aSeed.z);
    vCol = mix(mix(uColA, uColB, smoothstep(0.15, 0.85, uT)), uSpark, sparkle * 0.55 + near * 0.3);
    vA = clamp((0.42 + 0.35 * aSeed.y) * depth * (1.0 + extra) * (1.0 + near * 0.6), 0.0, 1.0);
    gl_PointSize = max(1.0, uSize * (0.55 + aSeed.z * 1.25) * persp * uHalo);
  }`;
  const FRAG = `
  precision mediump float;
  varying vec3 vCol; varying float vA; uniform float uHaloA; uniform float uGain;
  void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d); a *= a; float k = min(1.0, a * vA * uHaloA * uGain); gl_FragColor = vec4(vCol * k, k); }`;

  const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : (console.warn(gl.getShaderInfoLog(sh)), null); };
  const vs = mk(gl.VERTEX_SHADER, VERT), fs = mk(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs) { fig.classList.add('pz-nogl'); return runTextOnly(); }
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { fig.classList.add('pz-nogl'); return runTextOnly(); }
  gl.useProgram(prog);
  const attr = (name, data, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };
  P.forEach((arr, k) => attr('aP' + k, arr, 3)); attr('aSeed', SEED, 4); attr('aFx', FX, 4);
  const U = {}; ['uFrom', 'uFromS', 'uTo', 'uToS', 'uT', 'uTravel', 'uTime', 'uMotion', 'uRot', 'uScale', 'uSize', 'uHalo', 'uHaloA', 'uColA', 'uColB', 'uPtr', 'uSpark', 'uGain'].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
  function theme() {
    const dark = isDark(); COLORS = dark ? COLORS_DARK : COLORS_LIGHT;
    if (dark) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // glow vs ink
    gl.uniform3fv(U.uSpark, dark ? [1, 1, 1] : [0.08, 0.07, 0.12]);
    halo = dark ? [4.5, 0.07] : [3.2, 0.035];
    gl.uniform1f(U.uGain, dark ? 1.0 : 1.8);
  }
  let halo = [4.5, 0.07];
  theme();
  new MutationObserver(() => { theme(); if (!running) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  let W = 0, H = 0, dpr = 1;
  function size() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    const unit = Math.min(W, H) * (W < 480 ? 0.36 : 0.46);
    gl.uniform2f(U.uScale, unit * 2 / W, unit * 2 / H);
    gl.uniform1f(U.uSize, Math.max(1.2, unit / 180) * 1.6 * dpr);
  }
  new ResizeObserver(() => { size(); if (!running) draw(); }).observe(canvas);
  size();

  /* ---------- pointer: a gentle pull of the view and a small parting of the particles ---------- */
  let ptr = { x: 0, y: 0, on: 0 }, px = 0, py = 0, pOn = 0;
  const host = fig.querySelector('.pz-visual');
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect(), unit = Math.min(W, H) * (W < 480 ? 0.36 : 0.46);
    ptr = { x: (e.clientX - r.left - W / 2) / unit, y: -(e.clientY - r.top - H / 2) / unit, on: 1 };
  });
  host.addEventListener('pointerleave', () => { ptr.on = 0; });

  /* ---------- timeline ---------- */
  const one = (k) => [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0, k === 3 ? 1 : 0];
  let from = -1, to = 0, phase = 'arrive', pt = 0, time = 0, stage = 0;
  if (still) { from = 0; to = 0; phase = 'hold'; }
  function advance(dt) {
    pt += dt;
    if (phase === 'arrive' && pt >= ARRIVE) { phase = 'hold'; pt = 0; from = to; }
    else if (phase === 'hold' && pt >= HOLD) {
      phase = 'morph'; pt = 0; from = stage; stage = (stage + 1) % 4; to = stage;
      if (still) { from = to; phase = 'hold'; showStage(stage); }
    } else if (phase === 'morph') {
      const dur = from === 3 ? LOOP_MORPH : MORPH;
      if (pt >= dur * 0.4 && shown !== stage) showStage(stage);
      if (pt >= dur) { phase = 'hold'; pt = 0; from = to; }
    }
  }
  function uniforms() {
    let t = 1, travel = 0;
    if (phase === 'arrive') { t = Math.min(1, pt / ARRIVE); travel = 0.5; }
    else if (phase === 'morph') { const dur = from === 3 ? LOOP_MORPH : MORPH; t = Math.min(1, pt / dur); travel = from === 3 ? 1.15 : 0.45; }
    const f = from < 0 ? [0, 0, 0, 0] : one(from);
    gl.uniform4fv(U.uFrom, f); gl.uniform1f(U.uFromS, from < 0 ? 1 : 0);
    gl.uniform4fv(U.uTo, one(to)); gl.uniform1f(U.uToS, 0);
    gl.uniform1f(U.uT, phase === 'hold' ? 1 : t); gl.uniform1f(U.uTravel, still ? 0 : travel);
    gl.uniform3fv(U.uColA, COLORS[from < 0 ? to : from]); gl.uniform3fv(U.uColB, COLORS[to]);
    gl.uniform1f(U.uTime, time); gl.uniform1f(U.uMotion, still ? 0 : 1);
    px += (ptr.x - px) * 0.08; py += (ptr.y - py) * 0.08; pOn += (ptr.on - pOn) * 0.06;
    const yaw = (still ? 0 : Math.sin(time * 0.12) * 0.22) + px * 0.12 * pOn, pitch = (still ? 0 : Math.sin(time * 0.09) * 0.05) - py * 0.08 * pOn;
    gl.uniform2f(U.uRot, yaw, pitch); gl.uniform3f(U.uPtr, px, py, still ? 0 : pOn);
  }
  function draw() {
    uniforms();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.uHalo, halo[0]); gl.uniform1f(U.uHaloA, halo[1]); gl.drawArrays(gl.POINTS, 0, N);   // glow
    gl.uniform1f(U.uHalo, 1.0); gl.uniform1f(U.uHaloA, 1.0); gl.drawArrays(gl.POINTS, 0, N);    // cores
  }

  let running = false, raf = 0, last = 0, visible = false;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    time += dt; advance(dt); draw();
    raf = requestAnimationFrame(loop);
  };
  function play() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
  function pause() { running = false; cancelAnimationFrame(raf); }
  // reduced motion: no loop; a still frame, changed every 15 s
  let tick = 0;
  function playStill() { if (tick) return; draw(); tick = setInterval(() => { advance(HOLD); draw(); }, HOLD * 1000); }
  function pauseStill() { clearInterval(tick); tick = 0; }
  const on = () => (still ? playStill() : play()), off = () => (still ? pauseStill() : pause());
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? on() : off(); }, { threshold: 0.05 }).observe(canvas);
  document.addEventListener('visibilitychange', () => (visible && !document.hidden ? on() : off()));
  window.HeroParticles = { stageNow: () => stage, phase: () => phase, count: N, skip: (s) => { pt += s; } };   // for testing

  /* ---------- no WebGL: the words still change every 15 s ---------- */
  function runTextOnly() {
    let k = 0;
    setInterval(() => { if (document.hidden) return; k = (k + 1) % 4; showStage(k); }, HOLD * 1000);
  }
})();
