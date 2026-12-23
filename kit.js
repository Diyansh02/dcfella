// Shared 3D helpers: the DCFella mark, rounded solids, studio light and the folder palette.
export const COLORS = {
  blue: '#7FA8D9', gold: '#E9B440', red: '#E8623A', green: '#357A56', ink: '#26241F', cream: '#F3E7CF', rose: '#E08FA8',
};
export const INK = '#1B1A17';

// The mark is the buddy: a round head with a folder tab, a dark visor and two bright eyes.
export const HEAD_PATH = 'M10.5 8H6.2V7A2.5 2.5 0 0 1 8.7 4.5h4.1A2.5 2.5 0 0 1 15.3 7v1H21.5A7.5 7.5 0 0 1 29 15.5v5A7.5 7.5 0 0 1 21.5 28h-11A7.5 7.5 0 0 1 3 20.5v-5A7.5 7.5 0 0 1 6.2 9.3V8Z';
export const VISOR_PATH = 'M10.3 12h11.4a3.6 3.6 0 0 1 3.6 3.6v4.3a3.6 3.6 0 0 1-3.6 3.6H10.3a3.6 3.6 0 0 1-3.6-3.6v-4.3A3.6 3.6 0 0 1 10.3 12Z';
export const EYES_PATH = 'M11.3 16.6a1.2 1.2 0 0 1 2.4 0v2.4a1.2 1.2 0 0 1-2.4 0ZM18.3 16.6a1.2 1.2 0 0 1 2.4 0v2.4a1.2 1.2 0 0 1-2.4 0Z';
export const markSvg = (fg = 'currentColor', visor = '#fff', eyes = fg) => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${HEAD_PATH}" fill="${fg}"/><path d="${VISOR_PATH}" fill="${visor}"/><path d="${EYES_PATH}" fill="${eyes}"/></svg>`;

export function drawMark(g, x, y, s, fg, visor) {
  g.save(); g.translate(x, y); g.scale(s / 32, s / 32);
  g.fillStyle = fg; g.fill(new Path2D(HEAD_PATH)); g.fillStyle = visor; g.fill(new Path2D(VISOR_PATH)); g.fillStyle = fg; g.fill(new Path2D(EYES_PATH));
  g.restore();
}

export function hasWebGL() {
  try { return !!window.THREE && !!document.createElement('canvas').getContext('webgl'); } catch { return false; }
}

export function roundedBox(w, h, d, r, seg = 10) {
  const T = window.THREE, geo = new T.BoxGeometry(w, h, d, seg, seg, seg);
  const p = geo.attributes.position, n = geo.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
  const lim = [w / 2 - r, h / 2 - r, d / 2 - r];
  const half = [w / 2, h / 2, d / 2];
  // Spread the grid so that the rounded edges get most of the vertices.
  const warp = (x, H, L) => { const t = x / H; const s = Math.sign(t) * Math.pow(Math.abs(t), 0.55); return Math.abs(t) < 1e-6 ? 0 : s * H; };
  for (let i = 0; i < p.count; i++) {
    v.set(warp(p.getX(i), half[0], lim[0]), warp(p.getY(i), half[1], lim[1]), warp(p.getZ(i), half[2], lim[2]));
    c.set(Math.max(-lim[0], Math.min(lim[0], v.x)), Math.max(-lim[1], Math.min(lim[1], v.y)), Math.max(-lim[2], Math.min(lim[2], v.z)));
    v.sub(c).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return geo;
}

// A small softbox studio, baked into an environment map for clean white reflections.
export function studio(renderer) {
  const T = window.THREE, s = new T.Scene();
  s.background = new T.Color(0xb9bdc4);
  const card = (x, y, z, w, h, power, tint = 0xffffff) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  card(0, 7, 1, 9, 6, 3.2); card(-7, 2, 3, 3, 7, 2.2, 0xeaf1ff); card(7, 1, 2, 3, 6, 1.5, 0xfff0d8);
  card(0, -6, 0, 14, 14, 0.75, 0xf6e9d2);
  const gen = new T.PMREMGenerator(renderer), rt = gen.fromScene(s, 0.04);
  gen.dispose();
  return rt.texture;
}
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
