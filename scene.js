// The landing objects: three real folders, laid out on top of DOM slots so they follow the page at any size.
import { COLORS, drawMark, studio, damp } from './kit.js';

const W = 2.4, H = 3.0;

function roundedShape(w, h, r, tab) {
  const s = new window.THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  if (tab) {
    const [a, b, th] = tab; // tab from x=a to x=b, height th
    s.lineTo(b + 0.12, y + h); s.bezierCurveTo(b + 0.04, y + h, b + 0.04, y + h + th, b - 0.06, y + h + th);
    s.lineTo(a + 0.06, y + h + th); s.bezierCurveTo(a - 0.04, y + h + th, a - 0.04, y + h, a - 0.12, y + h);
  }
  if (!tab || tab[0] - 0.12 > x + r) s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ---------- cover engravings: light a tiny 3D still life, then cut it into ink lines ----------
function stillLife(kind) {
  const T = window.THREE, s = new T.Scene();
  const mat = (c = 0xffffff) => new T.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const add = (geo, x, y, z, c, rot) => { const m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; s.add(m); return m; };
  add(new T.PlaneGeometry(60, 60), 0, 0, 0, 0xffffff, [-Math.PI / 2, 0, 0]);
  if (kind === 'learn') {
    // a popcorn tub and the coins it earns
    const tub = new T.CylinderGeometry(1.0, 0.72, 1.9, 40);
    add(tub, -0.55, 0.95, 0, 0xffffff);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const st = add(new T.BoxGeometry(0.28, 1.86, 0.05), -0.55 + Math.sin(a) * 0.87, 0.95, Math.cos(a) * 0.87, 0x3a3a3a); st.rotation.order = 'YXZ'; st.rotation.set(0.146, a, 0); }
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 62; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 0.92, y = 2.0 + (0.92 - r) * 0.55 * rnd() + 0.06; add(new T.IcosahedronGeometry(0.17 + rnd() * 0.08, 1), -0.55 + Math.sin(a) * r, y, Math.cos(a) * r, 0xffffff); }
    [[1.05, 0.55, 9], [1.75, -0.35, 14], [0.75, 1.5, 4], [1.9, 1.0, 2]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) add(new T.CylinderGeometry(0.36, 0.36, 0.085, 36), x + (rnd() - 0.5) * 0.05, 0.05 + i * 0.105, z + (rnd() - 0.5) * 0.05, i % 2 ? 0xffffff : 0xbdbdbd); });
  } else if (kind === 'make') {
    // five years of cash, standing on the grid of a spreadsheet
    for (let i = 0; i < 5; i++) { const h = 0.55 + i * 0.5; add(new T.BoxGeometry(0.62, h, 0.62), -1.75 + i * 0.86, h / 2, 0.9 - i * 0.28, 0xffffff); }
    for (let i = -14; i < 15; i++) { add(new T.BoxGeometry(0.025, 0.012, 40), i * 0.55, 0.006, 0, 0x2a2a2a); add(new T.BoxGeometry(40, 0.012, 0.025), 0, 0.006, i * 0.55, 0x2a2a2a); }
  } else {
    // steps up to an open doorway
    for (let i = 0; i < 7; i++) add(new T.BoxGeometry(2.5 - i * 0.12, 0.3, 3.2 - i * 0.42), 0, 0.15 + i * 0.3, -0.21 * i, i % 2 ? 0xd8d8d8 : 0xffffff);
    const arch = new T.Shape(); arch.moveTo(-0.95, 0); arch.lineTo(-0.95, 1.5); arch.absarc(0, 1.5, 0.95, Math.PI, 0, true); arch.lineTo(0.95, 0); arch.lineTo(0.55, 0); arch.lineTo(0.55, 1.5); arch.absarc(0, 1.5, 0.55, 0, Math.PI, false); arch.lineTo(-0.55, 0);
    add(new T.ExtrudeGeometry(arch, { depth: 0.4, bevelEnabled: false, curveSegments: 40 }), 0, 2.1, -1.75, 0xffffff);
    add(new T.SphereGeometry(0.42, 40, 30), 0, 2.52, -1.5, 0xffffff);
    add(new T.SphereGeometry(0.28, 32, 24), 1.75, 0.28, 0.9, 0xd0d0d0);
  }
  const sun = new T.DirectionalLight(0xffffff, 1.35); sun.position.set(...(kind === 'make' ? [4.6, 5.2, -3.4] : [-4.5, 5.5, 4])); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sun.shadow.bias = -0.002;
  s.add(sun, new T.AmbientLight(0xffffff, 0.16), new T.HemisphereLight(0xffffff, 0x777777, 0.12));
  s.fog = new T.Fog(0xffffff, 9, 19); s.background = new T.Color(0xffffff);
  const cam = new T.PerspectiveCamera(33, 1, 0.1, 60);
  cam.position.set(...(kind === 'make' ? [-3.4, 3.7, 8.2] : kind === 'learn' ? [0.6, 3.0, 8.2] : [1.6, 2.6, 9.6]));
  cam.lookAt(...(kind === 'make' ? [0.1, 1.15, -0.4] : kind === 'learn' ? [0.35, 1.05, 0] : [0.1, 2.0, -0.6]));
  return [s, cam];
}

function engrave(renderer, kind, ink) {
  const T = window.THREE, N = 1024, rt = new T.WebGLRenderTarget(N, N, { samples: 4 });
  const [s, cam] = stillLife(kind);
  const old = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.render(s, cam);
  const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, px);
  renderer.setRenderTarget(null); renderer.setClearAlpha(old); rt.dispose();
  s.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), out = g.createImageData(N, N), rgb = new T.Color(ink);
  const [R, G, B] = [rgb.r, rgb.g, rgb.b].map(v => Math.round(Math.pow(v, 1 / 2.2) * 255));
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Three million pixels while the page opens, so the slow sums are done once, or only where there could be ink.
  const light = Float64Array.from({ length: 256 }, (_, v) => Math.pow(v / 255, 0.75)), sway = Float64Array.from({ length: N }, (_, x) => Math.sin(x * 0.012) * 5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = light[px[((N - 1 - y) * N + x) * 4]], dark = 1 - l, grain = (rnd() - 0.5) * 0.14; // l: 0 dark, 1 light
    if (dark * 1.12 - 0.06 <= grain) continue; // too light for any line: stays clear
    const line = 0.5 + 0.5 * Math.sin((y + sway[x] + Math.sin(x * 0.031 + y * 0.006) * 2.5 + l * 7) * 0.78);
    const t = dark > 0.62 ? Math.min(line, (0.5 + 0.5 * Math.sin((x * 0.72 + y * 0.72) * 0.82)) * 0.9) : line;
    if (dark * 1.12 - 0.06 <= t * 0.92 + grain) continue;
    const i = (y * N + x) * 4; out.data[i] = R; out.data[i + 1] = G; out.data[i + 2] = B; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
}

const SPEC = {
  make: { color: COLORS.green, ink: '#08170F', type: '#F6EEDC', title: ['Make', 'a DCF'], tab: [-1.0, 0.0], rest: [-0.16, 0.34, 0.075] },
  learn: { color: COLORS.blue, ink: '#0E1B2E', type: '#0E1826', title: ['Learn', 'a DCF'], tab: [-0.45, 0.5], rest: [-0.12, 0.1, -0.05] },
  master: { color: COLORS.ink, ink: '#E9DDC3', type: '#F3E7CF', title: ['Master', 'a DCF'], tab: [0.05, 1.0], rest: [-0.16, -0.32, 0.06] },
};

function coverTexture(art, spec, color) {
  const T = window.THREE, w = 1200, h = 1500, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  // card stock fibres
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5200; i++) { g.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.05)'; g.lineWidth = 1 + rnd(); const x = rnd() * w, y = rnd() * h, a = rnd() * 6.28, l = 5 + rnd() * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  // the Learn folder changes colour with the speed, so its ink is a deep shade of that colour
  const deep = spec === SPEC.learn && '#' + new T.Color(color).lerp(new T.Color('#0B0D12'), 0.88).getHexString(), type = deep || spec.type;
  let plate = art;
  if (deep) { plate = document.createElement('canvas'); plate.width = plate.height = art.width; const q = plate.getContext('2d'); q.drawImage(art, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = deep; q.fillRect(0, 0, art.width, art.width); }
  g.drawImage(plate, 0, h - w, w, w);
  g.fillStyle = type; g.textBaseline = 'alphabetic';
  g.font = '500 218px "Libre Caslon Condensed", Georgia, serif';
  try { g.letterSpacing = '-5px'; } catch {}
  g.fillText(spec.title[0], 88, 262); g.fillText(spec.title[1], 88, 462);
  drawMark(g, w - 210, 96, 120, type, color);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
  t.repeat.set(1 / W, 1 / (H - 0.08)); t.offset.set(0.5, 0.5);
  return t;
}

function paperTexture(kind) {
  const T = window.THREE, c = document.createElement('canvas'); c.width = 600; c.height = 760; const g = c.getContext('2d');
  g.fillStyle = '#FFFDF8'; g.fillRect(0, 0, 600, 760); g.strokeStyle = kind === 'make' ? 'rgba(40,90,65,.35)' : 'rgba(60,90,130,.3)'; g.lineWidth = 1.5;
  for (let y = 80; y < 760; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(600, y); g.stroke(); }
  if (kind === 'make') for (let x = 40; x < 600; x += 80) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 760); g.stroke(); }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
}

const lin = c => new window.THREE.Color(c).convertSRGBToLinear();
function makeFolder(kind, art, color) {
  const T = window.THREE, spec = SPEC[kind], g = new T.Group();
  const card = new T.MeshStandardMaterial({ color: lin(color), roughness: 0.94, envMapIntensity: 0.2 });
  const shade = new T.MeshStandardMaterial({ color: lin(color).multiplyScalar(0.72), roughness: 0.95, envMapIntensity: 0.2 });
  const cover = new T.MeshStandardMaterial({ map: coverTexture(art, spec, color), roughness: 0.92, envMapIntensity: 0.2 });
  const ex = { depth: 0.022, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2, curveSegments: 16 };
  const cast = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const back = cast(new T.Mesh(new T.ExtrudeGeometry(roundedShape(W, H, 0.09, [...spec.tab, 0.24]), ex), [card, shade]));
  back.position.z = -0.12; g.add(back);
  const sheets = [];
  const pt = paperTexture(kind);
  for (let i = 0; i < 6; i++) {
    const m = cast(new T.Mesh(new T.BoxGeometry(W - 0.2, H - 0.2, 0.012), new T.MeshStandardMaterial({ map: pt, roughness: 0.95, envMapIntensity: 0.3 })));
    m.position.set(0.05 + i * 0.006, 0.02 + ((i * 37) % 5) * 0.012, -0.075 + i * 0.026); m.rotation.z = (((i * 53) % 7) - 3) * 0.004; g.add(m); sheets.push(m);
  }
  const hinge = new T.Group(); hinge.position.set(-W / 2, 0, 0.09); g.add(hinge);
  const front = cast(new T.Mesh(new T.ExtrudeGeometry(roundedShape(W, H - 0.08, 0.09), ex), [cover, shade]));
  front.position.set(W / 2, -0.04, 0); hinge.add(front);
  const inside = new T.Mesh(new T.PlaneGeometry(W - 0.03, H - 0.12), card); inside.rotation.y = Math.PI; inside.position.set(W / 2, -0.04, -0.012); hinge.add(inside);
  const spine = cast(new T.Mesh(new T.BoxGeometry(0.035, H - 0.1, 0.24), shade)); spine.position.set(-W / 2 + 0.004, -0.03, -0.015); g.add(spine);
  if (kind === 'make') { // binder clip
    const steel = new T.MeshStandardMaterial({ color: 0x050505, roughness: 0.35, metalness: 0.4 }), wire = new T.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.2, metalness: 1 });
    const clip = new T.Group(); const b = cast(new T.Mesh(new T.BoxGeometry(0.52, 0.2, 0.34), steel)); clip.add(b);
    const loop = cast(new T.Mesh(new T.TorusGeometry(0.13, 0.014, 10, 30, Math.PI * 1.75), wire)); loop.rotation.z = -Math.PI * 0.375 + Math.PI; loop.position.set(0, 0.2, 0.1); loop.scale.y = 1.35; clip.add(loop);
    clip.position.set(0.72, H / 2 - 0.03, -0.0); g.add(clip);
  }
  if (kind === 'learn') { // paper clip
    const wire = new T.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.18, metalness: 1 }), V = (x, y) => new T.Vector3(x, y, 0);
    const path = new T.CatmullRomCurve3([V(0.09, -0.2), V(0.09, 0.16), V(0.02, 0.24), V(-0.06, 0.16), V(-0.06, -0.26), V(0.03, -0.35), V(0.14, -0.26), V(0.14, 0.24), V(0.03, 0.34), V(-0.11, 0.24), V(-0.11, -0.16)]);
    const clip = cast(new T.Mesh(new T.TubeGeometry(path, 120, 0.013, 8), wire)); clip.position.set(0.78, 0.035, 0.036); clip.position.y = H / 2 - 0.12; hinge.add(clip); clip.position.x = W - 0.72;
  }
  g.userData = { ...g.userData, kind, hinge, sheets, cover, card, shade, spec, art };
  return g;
}

function softShadow() {
  const T = window.THREE, c = document.createElement('canvas'); c.width = 340; c.height = 340 * H / W; const g = c.getContext('2d');
  g.shadowColor = 'rgba(70,50,20,.55)'; g.shadowBlur = 44; g.shadowOffsetX = 1000; g.fillRect(-1000 + 70, c.height * 0.206, 200, c.height * 0.588);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
}

export function createScene(canvas, { learnColor, onOpen, onHover }) {
  const T = window.THREE;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.outputEncoding = T.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const arts = { make: engrave(renderer, 'make', SPEC.make.ink), learn: engrave(renderer, 'learn', SPEC.learn.ink), master: engrave(renderer, 'master', SPEC.master.ink) };
  const scene = new T.Scene(); scene.environment = studio(renderer);
  const cam = new T.PerspectiveCamera(26, 1, 0.1, 200);
  const sun = new T.DirectionalLight(0xfffaf2, 0.92); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 9; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const soft = softShadow();
  const shadows = [0, 1, 2].map(() => { const m = new T.Mesh(new T.PlaneGeometry(W * 1.7, H * 1.7), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })); scene.add(m); return m; });
  const folders = ['make', 'learn', 'master'].map(k => { const f = makeFolder(k, arts[k], k === 'learn' ? learnColor : SPEC[k].color); scene.add(f); return f; });
  const st = folders.map(() => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, open: 0.1, delay: 0, peek: 0 }));
  let slots = [], raf = 0, last = 0, t0 = 0, hover = -1, opening = -1, active = false, mx = 0, my = 0, still = false, vw = 1, vh = 1;

  function layout() {
    vw = innerWidth; vh = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(vw, vh, false);
    cam.aspect = vw / vh; cam.position.set(0, 0, vh / 200 / Math.tan(cam.fov * Math.PI / 360)); cam.far = cam.position.z + 40; cam.updateProjectionMatrix();
    const span = Math.max(vw, vh) / 100; Object.assign(sun.shadow.camera, { left: -span * 0.75, right: span * 0.75, top: span * 0.75, bottom: -span * 0.75, near: 0.1, far: 60 }); sun.shadow.camera.updateProjectionMatrix();
    sun.position.set(-6, 9, 14);
    slots = [...document.querySelectorAll('[data-folder-slot]')].map(e => { const r = e.getBoundingClientRect(); return { x: (r.left + r.width / 2 - vw / 2) / 100, y: -(r.top + r.height / 2 - vh / 2) / 100, s: Math.min(r.height / 100 / (H + 0.42), r.width / 100 / (W + 0.5)) }; });
  }
  function enter(first) {
    opening = -1; hover = -1; still = matchMedia('(prefers-reduced-motion: reduce)').matches; layout();
    st.forEach((s, i) => { const o = slots[i]; if (!o) return; s.delay = still ? 0 : (first ? 0.16 : 0.06) * i; s.open = 0.05; s.peek = 0;
      Object.assign(s, still ? { x: o.x, y: o.y, z: 0, s: o.s, rx: SPEC[folders[i].userData.kind].rest[0], ry: SPEC[folders[i].userData.kind].rest[1], rz: SPEC[folders[i].userData.kind].rest[2] } : { x: o.x + (i - 1) * 0.6, y: vh / 200 + o.s * 2.6 + i * 0.3, z: 2, s: o.s, rx: -0.9, ry: 1.2 - i * 1.1, rz: 0.7 - i * 0.6 }); });
    active = true; t0 = last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }
  function step(now) {
    const dt = Math.min(0.25, (now - last) / 1000), t = (now - t0) / 1000; last = now;
    folders.forEach((f, i) => {
      const s = st[i], o = slots[i], u = f.userData; if (!o) return;
      if (t < s.delay) { f.visible = true; } else {
        const rest = u.spec.rest, on = hover === i, away = opening >= 0 && opening !== i, me = opening === i;
        const bob = still ? 0 : Math.sin(t * 0.9 + i * 1.9) * 0.045;
        const tx = me ? 0 : o.x + (away ? (i - opening) * vw / 260 : 0), ty = me ? 0 : o.y + bob + (on ? 0.1 : 0) - (away ? vh / 90 : 0);
        const big = Math.min(vh / 100 / (H + 0.2), vw / 100 / W) * 1.02;
        const k = me ? 5.2 : 4.2;
        s.x = damp(s.x, tx, k, dt); s.y = damp(s.y, ty, k, dt); s.z = damp(s.z, me ? 1.2 : on ? 0.55 : 0, k, dt); s.s = damp(s.s, me ? big : o.s * (on ? 1.045 : 1), k, dt);
        s.rx = damp(s.rx, me ? 0 : rest[0] + (still ? 0 : my * 0.13) + (on ? 0.05 : 0), 4, dt);
        s.ry = damp(s.ry, me ? 0 : (on ? rest[1] * 0.55 : rest[1]) + (still ? 0 : mx * 0.2), 4, dt);
        s.rz = damp(s.rz, me ? 0 : on ? rest[2] * 0.4 : rest[2], 4, dt);
        s.open = damp(s.open, me ? 2.75 : on ? 0.42 : 0.07, me ? 4.4 : 6, dt); s.peek = damp(s.peek, on && !me ? 1 : 0, 6, dt);
      }
      const lift = 1 + s.z * 0.5, sh = shadows[i]; sh.position.set(s.x + 0.2 * lift, s.y - 0.34 * lift, -1.6); sh.rotation.z = s.rz; sh.scale.set(s.s * Math.cos(s.ry) * lift, s.s * lift, 1); sh.material.opacity = 0.62 / lift * (opening === i ? 0.4 : 1);
      f.position.set(s.x, s.y, s.z); f.rotation.set(s.rx, s.ry, s.rz); f.scale.setScalar(s.s);
      u.hinge.rotation.y = -s.open; u.sheets.forEach((m, j) => { m.position.y = 0.02 + ((j * 37) % 5) * 0.012 + s.peek * (j + 1) * 0.028; });
    });
  }
  function tick(now) { if (!active) return; step(now); renderer.render(scene, cam); raf = requestAnimationFrame(tick); }

  const ray = new T.Raycaster(), pt = new T.Vector2();
  const pick = e => { pt.set(e.clientX / vw * 2 - 1, -(e.clientY / vh) * 2 + 1); ray.setFromCamera(pt, cam); const h = ray.intersectObjects(folders, true)[0]; if (!h) return -1; let o = h.object; while (o && !folders.includes(o)) o = o.parent; return folders.indexOf(o); };
  addEventListener('pointermove', e => { if (!active || opening >= 0) return; mx = e.clientX / vw * 2 - 1; my = e.clientY / vh * 2 - 1; if (e.target === canvas) { const i = pick(e); canvas.style.cursor = i >= 0 ? 'pointer' : ''; if (i !== hover) { hover = i; onHover(i); } } });
  canvas.addEventListener('click', e => { const i = pick(e); if (i >= 0 && opening < 0) onOpen(folders[i].userData.kind); });
  addEventListener('resize', () => { if (active) layout(); });
  const relayout = () => active && layout();
  document.fonts?.ready.then(relayout);

  return {
    enter, relayout,
    leave() { active = false; cancelAnimationFrame(raf); },
    setHover(i) { hover = i; },
    open(kind) { opening = folders.findIndex(f => f.userData.kind === kind); },
    setLearn(color) { const u = folders[1].userData; u.cover.map.dispose(); u.cover.map = coverTexture(u.art, u.spec, color); u.cover.needsUpdate = true; u.card.color.copy(lin(color)); u.shade.color.copy(lin(color)).multiplyScalar(0.72); },
  };
}
