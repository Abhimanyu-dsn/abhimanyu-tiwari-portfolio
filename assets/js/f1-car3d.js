/* 3D race car for the loading screen (three.js, built from primitives — an original open-wheel
   design in the site's carbon black and racing red, no real team livery).
   createCar3D(container) mounts a full-size transparent canvas and returns
   { play(ms) -> Promise, dispose() }. Throws if WebGL isn't available. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const RED = 0xE10600;

function mats() {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xC40500, metalness: 0.35, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.3, roughness: 0.45 }),
    gloss: new THREE.MeshPhysicalMaterial({ color: 0x0C0C0C, metalness: 0.2, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xF4F4F4, roughness: 0.3, clearcoat: 1 }),
    tyre: new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.92 }),
    rim: new THREE.MeshStandardMaterial({ color: 0x2A2A2A, metalness: 0.9, roughness: 0.3 }),
    redline: new THREE.MeshStandardMaterial({ color: RED, emissive: 0x500000, roughness: 0.4 }),
    halo: new THREE.MeshStandardMaterial({ color: 0x1C1C1C, metalness: 0.8, roughness: 0.35 }),
    visor: new THREE.MeshPhysicalMaterial({ color: 0x0A0A0A, metalness: 0.6, roughness: 0.05, clearcoat: 1 }),
    light: new THREE.MeshBasicMaterial({ color: 0xFF2A1A })
  };
}

// side profile (x = length, y = height) extruded across the car, centred on z
function profile(points, depth, mat, bevel = 0.05) {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, mat);
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function rod(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}

function numberDecal() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.font = 'italic 800 92px "Plus Jakarta Sans", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#FFFFFF';
  g.fillText('AT', 128, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
}

function wheel(m, r, w) {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 40, 1, true), m.tyre);
  const side = new THREE.TorusGeometry(r - 0.035, 0.04, 10, 40);
  const s1 = new THREE.Mesh(side, m.tyre), s2 = new THREE.Mesh(side, m.tyre);
  s1.rotation.x = s2.rotation.x = Math.PI / 2;
  s1.position.y = w / 2 - 0.02; s2.position.y = -w / 2 + 0.02;
  const wall = new THREE.Mesh(new THREE.CircleGeometry(r - 0.03, 40), m.tyre);
  wall.rotation.x = -Math.PI / 2; wall.position.y = w / 2;
  const wall2 = wall.clone(); wall2.rotation.x = Math.PI / 2; wall2.position.y = -w / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.01, 24), m.rim);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, 0.018, 8, 40), m.redline);
  ring.rotation.x = Math.PI / 2; ring.position.y = w / 2 + 0.012;
  const ring2 = ring.clone(); ring2.position.y = -w / 2 - 0.012;
  // spokes so the spin reads
  const spokes = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const sp = box(r * 1.1, 0.03, 0.05, m.carbon, 0, 0, 0);
    sp.rotation.y = (i / 5) * Math.PI;
    spokes.add(sp);
  }
  spokes.position.y = w / 2 + 0.015;
  const spokes2 = spokes.clone(); spokes2.position.y = -w / 2 - 0.015;
  g.add(tyre, s1, s2, wall, wall2, rim, ring, ring2, spokes, spokes2);
  g.rotation.x = Math.PI / 2; // axle along z
  const spin = new THREE.Group();
  spin.add(g);
  return spin;
}

function buildCar(m) {
  const car = new THREE.Group();
  // floor / plank
  car.add(profile([[-2.0, 0.1], [1.2, 0.1], [1.5, 0.14], [-2.0, 0.14]], 1.5, m.carbon, 0.02));
  // tub + engine cover + shark fin
  car.add(profile([[-2.05, 0.16], [0.9, 0.16], [0.9, 0.52], [0.45, 0.62], [0.05, 0.66], [-0.35, 0.98], [-0.75, 1.0], [-1.5, 0.72], [-2.05, 0.5]], 0.62, m.paint, 0.08));
  car.add(profile([[-0.9, 0.95], [-0.5, 1.02], [-2.0, 0.66], [-2.1, 0.62]], 0.02, m.gloss, 0.01));
  // nose
  car.add(profile([[0.7, 0.2], [2.72, 0.16], [2.72, 0.27], [2.2, 0.36], [0.7, 0.56]], 0.3, m.paint, 0.07));
  // sidepods (with white livery stripe)
  [-1, 1].forEach(sz => {
    const pod = profile([[-1.55, 0.16], [0.5, 0.16], [0.5, 0.5], [0.25, 0.6], [-0.6, 0.55], [-1.55, 0.36]], 0.38, m.paint, 0.07);
    pod.position.z = sz * 0.5;
    car.add(pod);
    const inlet = box(0.06, 0.28, 0.34, m.gloss, 0.54, 0.36, sz * 0.5);
    car.add(inlet);
    const stripe = box(1.7, 0.05, 0.02, m.white, -0.5, 0.4, sz * 0.71);
    stripe.rotation.z = -0.06;
    car.add(stripe);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), numberDecal());
    num.position.set(-1.05, 0.7, sz * 0.405);
    if (sz < 0) num.rotation.y = Math.PI;
    car.add(num);
  });
  // cockpit opening, helmet, halo
  car.add(box(0.7, 0.04, 0.42, m.gloss, 0.25, 0.66, 0));
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), m.white);
  helmet.position.set(0.1, 0.8, 0);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.172, 24, 16, -0.9, 1.8, 1.1, 0.5), m.visor);
  visor.position.copy(helmet.position);
  const stripeH = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.02, 6, 24), m.redline);
  stripeH.position.copy(helmet.position); stripeH.rotation.y = Math.PI / 2;
  car.add(helmet, visor, stripeH);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 10, 32, Math.PI), m.halo);
  halo.rotation.x = -Math.PI / 2; halo.rotation.z = -Math.PI / 2;
  halo.position.set(0.05, 0.95, 0);
  car.add(halo, rod([0.62, 0.66, 0], [0.38, 0.95, 0], 0.035, m.halo));
  // front wing
  car.add(box(0.42, 0.035, 1.95, m.carbon, 2.55, 0.1, 0));
  const flap = box(0.26, 0.03, 1.8, m.paint, 2.45, 0.17, 0); flap.rotation.z = 0.28; car.add(flap);
  [-1, 1].forEach(sz => car.add(box(0.5, 0.2, 0.025, m.carbon, 2.5, 0.16, sz * 0.97)));
  // rear wing + pylon + endplates
  const main = box(0.42, 0.05, 1.1, m.carbon, -2.28, 0.92, 0); main.rotation.z = -0.12; car.add(main);
  const top = box(0.24, 0.04, 1.1, m.paint, -2.2, 1.05, 0); top.rotation.z = -0.4; car.add(top);
  [-1, 1].forEach(sz => {
    car.add(box(0.62, 0.62, 0.03, m.carbon, -2.25, 0.78, sz * 0.56));
    car.add(box(0.5, 0.06, 0.035, m.redline, -2.25, 1.08, sz * 0.56));
  });
  car.add(rod([-2.05, 0.55, 0], [-2.25, 0.92, 0], 0.03, m.carbon));
  // diffuser + rain light
  car.add(profile([[-2.3, 0.1], [-1.7, 0.1], [-1.7, 0.16], [-2.3, 0.34]], 0.9, m.carbon, 0.01));
  const rain = box(0.03, 0.08, 0.14, m.light, -2.36, 0.42, 0);
  car.add(rain);
  // wheels + suspension
  const wheels = [];
  [[1.78, 0.36, 0.38], [-1.62, 0.37, 0.46]].forEach(([x, r, w]) => {
    [-1, 1].forEach(sz => {
      const wh = wheel(m, r, w);
      wh.position.set(x, r, sz * 0.86);
      car.add(wh); wheels.push(wh);
      const inner = sz * 0.32;
      car.add(rod([x - 0.25, 0.32, inner], [x, r + 0.05, sz * 0.66], 0.022, m.carbon));
      car.add(rod([x + 0.25, 0.42, inner], [x, r + 0.12, sz * 0.66], 0.022, m.carbon));
    });
  });
  car.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return { car, wheels, rain };
}

// a soft studio environment for the paint reflections (core three only, no addons)
function studioEnv(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x050505);
  const panel = (c, w, h, x, y, z, ry, rx = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.rotation.y = ry; p.rotation.x = rx; s.add(p);
  };
  panel(0xFFFFFF, 14, 2.2, 0, 7, 0, 0, Math.PI / 2);      // overhead strip
  panel(0xCFCFCF, 6, 3, 0, 3, 9, Math.PI);                // front softbox
  panel(0xE10600, 8, 2, -9, 2, 0, Math.PI / 2);            // red side bounce
  panel(0x9A9A9A, 6, 2.5, 9, 3, -3, -Math.PI / 2);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return env;
}

function glowTexture(stops) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function trailTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 16;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 0);
  gr.addColorStop(0, 'rgba(225,6,0,0)');
  gr.addColorStop(0.6, 'rgba(225,6,0,.25)');
  gr.addColorStop(0.95, 'rgba(255,60,30,.95)');
  gr.addColorStop(1, 'rgba(255,140,110,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 16);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const ease = {
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
};

export function createCar3D(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const cv = renderer.domElement;
  cv.className = 'f1x-3d';
  cv.setAttribute('aria-hidden', 'true');
  container.appendChild(cv);

  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xFFFFFF, 0x220000, 0.5));
  const key = new THREE.DirectionalLight(0xFFFFFF, 2.2); key.position.set(3, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xFF2A10, 2.4); rim.position.set(-6, 2, -5); scene.add(rim);

  const m = mats();
  const { car, wheels, rain } = buildCar(m);
  const rig = new THREE.Group();
  rig.add(car);
  scene.add(rig);

  // contact shadow + red glow on the "tarmac" under the car
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.6),
    new THREE.MeshBasicMaterial({ map: glowTexture([[0, 'rgba(0,0,0,.85)'], [0.6, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005;
  rig.add(shadow);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(16, 6),
    new THREE.MeshBasicMaterial({ map: glowTexture([[0, 'rgba(225,6,0,.55)'], [0.5, 'rgba(225,6,0,.12)'], [1, 'rgba(225,6,0,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.002;
  scene.add(glow);

  // two light trails pouring off the rear tyres
  const trailMat = new THREE.MeshBasicMaterial({ map: trailTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const trails = [-1, 1].map(sz => {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.12), trailMat);
    t.geometry.translate(-7, 0, 0);
    t.position.set(-1.7, 0.2, sz * 0.86);
    rig.add(t);
    return t;
  });

  function size() {
    const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    camera.aspect = w / h;
    // keep the whole car (about 7 units incl. margin) across the screen on any aspect
    const fit = 7.2 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const dist = Math.max(11, fit);
    camera.position.set(dist * 0.3, dist * 0.32, dist * 0.9);
    camera.lookAt(0, 0.4, 0);
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // sit the car at ~40% of the screen height, above the name and percentage
    const sy = (1 - new THREE.Vector3(0.3, 0.45, 0).project(camera).y) / 2 * h;
    camera.setViewOffset(w, h, 0, Math.round(sy - h * 0.4), w, h);
  }
  size();
  addEventListener('resize', size);

  let raf = 0;
  const FROM = -22, TO = 26;
  function play(ms) {
    return new Promise(resolve => {
      const t0 = performance.now();
      let lastX = null, lastT = t0;
      (function frame(now) {
        const p = Math.min(1, (now - t0) / ms);
        pose(p, now, lastX === null ? 16 : now - lastT, lastX);
        lastX = rig.position.x; lastT = now;
        renderer.render(scene, camera);
        if (p < 1) raf = requestAnimationFrame(frame); else resolve();
      })(t0);
    });
  }

  // place the car at progress p (0..1) of the pass; returns its speed in units/ms
  function pose(p, now, dt, lastX) {
        let x, yaw = 0;
        if (p < 0.4) x = FROM + (0 - FROM) * ease.out(p / 0.4);              // in hard, braking to the centre
        else if (p < 0.62) {                                                 // a beat: turns to show itself off
          const k = (p - 0.4) / 0.22;
          x = 0.5 * ease.inOut(k);
          yaw = -Math.sin(k * Math.PI) * 0.6;
        } else x = 0.5 + (TO - 0.5) * ease.in((p - 0.62) / 0.38);           // and away
        dt = Math.max(1, dt);
        const v = lastX === null ? 0.05 : (x - lastX) / dt;                  // units per ms
        rig.position.x = x;
        rig.rotation.y = yaw;
        car.rotation.z = THREE.MathUtils.clamp(-v * 0.9, -0.03, 0.03) + (p > 0.62 ? 0.02 * Math.min(1, (p - 0.62) * 8) : 0); // squat / pitch
        car.position.y = Math.sin(now / 40) * 0.004 * Math.min(1, Math.abs(v) * 20);
        wheels.forEach(w => { w.rotation.z -= v * dt / 0.36; });
        const speed = Math.min(1, Math.abs(v) * 60);
        trails.forEach(t => { t.scale.x = 0.15 + speed; t.material.opacity = speed; });
        rain.material.color.setHex(Math.floor(now / 120) % 2 ? 0xFF2A1A : 0x400000);
        glow.position.x = x * 0.6;
        return v;
  }
  // still frame at progress p (used for checking the look)
  function seek(p) { pose(Math.max(0, p - 0.004), 0, 16, null); const x = rig.position.x; pose(p, 16, 16, x); renderer.render(scene, camera); }

  function dispose() {
    cancelAnimationFrame(raf);
    removeEventListener('resize', size);
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    });
    if (scene.environment) scene.environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    cv.remove();
  }

  // render one still frame off-screen left so shaders compile before the pass starts
  rig.position.x = -22;
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  return { play, seek, dispose };
}
