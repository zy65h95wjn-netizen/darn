// Darn: the sewing box. Reusable pieces: cord, stitches, buttons, yarn, wood, metal, light.
import * as T from './three.module.min.js';
import { rng, clamp, smooth, mix } from './sim.js';
import { cordTexture } from './fabric.js';

const TAU = Math.PI * 2;
export const cord = cordTexture();
export const col = c => new T.Color(c);
export const P = (x, y, h = 0) => new T.Vector3(x, h, -y);         // course space to the scene

export const mat = {
  cord: (c, rx = 1) => { const n = cord.normal.clone(), m = cord.map.clone(); n.repeat.set(rx, 1); m.repeat.set(rx, 1); n.needsUpdate = m.needsUpdate = true; return new T.MeshStandardMaterial({ color: c, normalMap: n, map: m, roughness: 0.88 }); },
  metal: (c = '#dfe3e8', r = 0.24) => new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: r, envMapIntensity: 1.5 }),
  gloss: (c, r = 0.22) => new T.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 1.25 }),
  matte: (c, r = 0.9) => new T.MeshStandardMaterial({ color: c, roughness: r }),
};
let woodTex;
export function wood(c = '#e2b077', rep = [1, 1]) {
  if (!woodTex) { const g = document.createElement('canvas'); g.width = 256; g.height = 256; const x = g.getContext('2d'), r = rng(9); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(90,50,20,${0.04 + r() * 0.13})`; x.lineWidth = 0.6 + r() * 2.2; const y = r() * 256; x.beginPath(); for (let k = 0; k <= 256; k += 16) x.lineTo(k, y + Math.sin(k / 256 * TAU + i) * 3); x.stroke(); } woodTex = new T.CanvasTexture(g); woodTex.colorSpace = T.SRGBColorSpace; woodTex.wrapS = woodTex.wrapT = T.RepeatWrapping; woodTex.anisotropy = 4; }
  const t = woodTex.clone(); t.repeat.set(...rep); t.needsUpdate = true;
  return new T.MeshStandardMaterial({ color: c, map: t, roughness: 0.5 });
}
export const mesh = (g, m, shadow = true) => { const o = new T.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };
export const lathe = (pts, seg = 28) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);

// join several geometries into one draw
export function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), hasC = list.some(g => g.attributes.color), c = hasC && new Float32Array(nv * 3).fill(1);
  let v = 0, i = 0;
  for (const g of list) { const n = g.attributes.position.count; pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2); if (g.attributes.color) c.set(g.attributes.color.array, v * 3);
    if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) idx[i++] = a[k] + v; } else for (let k = 0; k < n; k++) idx[i++] = k + v; v += n; }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(pos, 3)); o.setAttribute('normal', new T.BufferAttribute(nor, 3)); o.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (hasC) o.setAttribute('color', new T.BufferAttribute(c, 3)); o.setIndex(new T.BufferAttribute(idx, 1)); return o;
}

// a cord laid along a line of points [Vector3]
export function sweep(pts, r, { closed = false, sides = 8, twist = 1.4, flat = 1, caps = true, taper } = {}) {
  const n = pts.length, rings = closed ? n + 1 : n, pos = [], nor = [], uv = [], idx = [], t = new T.Vector3(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(), u = new T.Vector3(); let len = 0;
  for (let i = 0; i < rings; i++) {
    const p = pts[i % n], a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    t.subVectors(b, a).normalize(); if (i) len += p.distanceTo(pts[(i - 1) % n]);
    s.crossVectors(t, Math.abs(t.y) > 0.95 ? u.set(1, 0, 0) : up).normalize(); u.crossVectors(s, t);
    const R = taper ? r * taper(i / (rings - 1)) : r;
    for (let k = 0; k <= sides; k++) { const q = k / sides * TAU, c = Math.cos(q), d = Math.sin(q) * flat; const nx = s.x * c + u.x * d, ny = s.y * c + u.y * d, nz = s.z * c + u.z * d; pos.push(p.x + nx * R, p.y + ny * R, p.z + nz * R); const l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l); uv.push(len / (r * TAU) * twist, k / sides); }
  }
  const w = sides + 1; for (let i = 0; i < rings - 1; i++) for (let k = 0; k < sides; k++) { const a = i * w + k, b = a + w; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  if (!closed && caps) for (const e of [0, rings - 1]) { const c = pos.length / 3, p = pts[e]; const q = pts[e ? n - 2 : 1]; t.subVectors(p, q).normalize(); pos.push(p.x + t.x * r * 0.5, p.y + t.y * r * 0.5, p.z + t.z * r * 0.5); nor.push(t.x, t.y, t.z); uv.push(0, 0.5); for (let k = 0; k < sides; k++) e ? idx.push(e * w + k + 1, e * w + k, c) : idx.push(k, k + 1, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// evenly spaced points along [x, y] pairs
export function along(pts, step, closed = false) {
  const o = [], n = pts.length; let carry = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = carry; while (d < l) { o.push([mix(a[0], b[0], d / l), mix(a[1], b[1], d / l), Math.atan2(b[1] - a[1], b[0] - a[0])]); d += step; } carry = d - l; }
  return o;
}
export function offset(pts, d, closed) {
  const n = pts.length, o = [];
  for (let i = 0; i < n; i++) { const a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; o.push([pts[i][0] + dy / l * d, pts[i][1] - dx / l * d]); }
  return o;
}

// a run of hand stitches
const stitchGeo = (() => { const g = sweep([[-0.5, -0.02], [-0.36, 0.5], [0, 0.85], [0.36, 0.5], [0.5, -0.02]].map(([x, y]) => new T.Vector3(x, y * 0.16, 0)), 0.11, { sides: 5, twist: 0.4 }); return g; })();
export function stitches(list, color, ground, len = 0.26, size = 1) {
  const m = new T.InstancedMesh(stitchGeo, mat.cord(color), list.length), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(len, 0.32 * size, 0.32 * size), r = rng(3);
  list.forEach(([x, y, a, h], i) => { e.set(0, a + (r() - 0.5) * 0.12, 0); q.setFromEuler(e); M.compose(P(x, y, (h ?? ground(x, y)) + 0.012), q, s); m.setMatrixAt(i, M); });
  m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; return m;
}

// ------------------------------------------------------------ yarn
export function yarnBall(color) {
  const r = rng(17), list = [], v = new T.Vector3(), q = new T.Quaternion(), A = new T.Vector3(), many = color === 'all', C = new T.Color();
  for (let i = 0; i < 40; i++) {
    const pts = [], k = (r() - 0.5) * 0.5, R = 0.93 + r() * 0.035, rr = Math.sqrt(1 - k * k), a = i % 5, base = Math.floor(i / 5);
    A.set(Math.cos(base * 2.4), Math.sin(base * 1.7 + 0.4), Math.sin(base * 2.4)).normalize(); q.setFromUnitVectors(v.set(0, 0, 1), A);
    const kk = (a - 2) * 0.17 + (r() - 0.5) * 0.04, r2 = Math.sqrt(1 - kk * kk);
    for (let j = 0; j < 34; j++) { const t = j / 34 * TAU; pts.push(new T.Vector3(Math.cos(t) * r2, Math.sin(t) * r2, kk).applyQuaternion(q).multiplyScalar(R + 0.02 * Math.sin(t * 3 + i))); }
    const g = sweep(pts, 0.088, { closed: true, sides: 5, twist: 0.8 });
    if (many) { C.set(RAINBOW[base % RAINBOW.length]); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let j = 0; j < n; j++) c.set([C.r, C.g, C.b], j * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); }
    list.push(g);
  }
  const core = new T.IcosahedronGeometry(0.9, 2); core.deleteAttribute('uv'); core.setAttribute('uv', new T.BufferAttribute(new Float32Array(core.attributes.position.count * 2), 2));
  const m = mat.cord(many ? '#ffffff' : color); m.vertexColors = many;
  const o = mesh(merge(list), m); o.add(mesh(core, mat.matte(many ? '#8a4a55' : col(color).multiplyScalar(0.45)), false));
  return o;
}
export const RAINBOW = ['#d8322f', '#f2761b', '#ffc62b', '#1f9259', '#38cfc0', '#2f63d0', '#8245cf', '#ff5fa8'];

// the strand it leaves behind
export class Trail {
  constructor(color, ground) {
    this.ground = ground; this.max = 1500; this.sides = 5; this.r = 0.058; this.many = color === 'all';
    const V = this.max * (this.sides + 1), g = this.geo = new T.BufferGeometry();
    this.pos = new T.BufferAttribute(new Float32Array(V * 3), 3).setUsage(T.DynamicDrawUsage); this.nor = new T.BufferAttribute(new Float32Array(V * 3), 3).setUsage(T.DynamicDrawUsage); this.uv = new T.BufferAttribute(new Float32Array(V * 2), 2).setUsage(T.DynamicDrawUsage); this.colr = new T.BufferAttribute(new Float32Array(V * 3).fill(1), 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', this.uv); g.setAttribute('color', this.colr);
    const idx = new Uint16Array(this.max * this.sides * 6); let k = 0; const w = this.sides + 1; for (let i = 0; i < this.max - 1; i++) for (let j = 0; j < this.sides; j++) { const a = i * w + j, b = a + w; idx[k++] = a; idx[k++] = a + 1; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b + 1; idx[k++] = b; }
    g.setIndex(new T.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
    const m = mat.cord(this.many ? '#ffffff' : color); m.vertexColors = true; this.mesh = mesh(g, m); this.mesh.frustumCulled = false; this.pts = []; this.len = 0; this.shown = 0; this.r2 = rng(4);
  }
  put(i, p, gap) {                                  // write one ring; gap hides the jump between two strands
    const a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(this.pts.length - 1, i + 1)]; let dx = (b.x - a.x), dy = (b.y - a.y); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = this.sides + 1, r = gap ? 0 : this.r, wob = gap ? 0 : p.w, X = p.x - dy * wob, Y = p.y + dx * wob, c = this.many ? col(RAINBOW[Math.floor(p.s / 2.2) % RAINBOW.length]) : null;
    for (let k = 0; k <= this.sides; k++) { const q = k / this.sides * TAU, s = Math.cos(q), u = Math.sin(q), o = i * w + k; this.pos.setXYZ(o, X - dy * s * r, p.h + r * 0.75 + u * r, -(Y + dx * s * r)); this.nor.setXYZ(o, -dy * s, u, -dx * s); this.uv.setXY(o, p.s / (this.r * TAU) * 0.8, k / this.sides); if (c) this.colr.setXYZ(o, c.r, c.g, c.b); }
  }
  add(x, y, h, gap = false) {
    if (this.pts.length >= this.max) return; const q = this.pts[this.pts.length - 1];
    if (q && !gap) this.len += Math.hypot(x - q.x, y - q.y);
    const i = this.pts.length; this.pts.push({ x, y, h, s: this.len, gap, w: 0.035 * Math.sin(this.len * 1.9) + 0.025 * Math.sin(this.len * 4.7 + 1) });
    if (gap && i) { this.put(i, { ...this.pts[i - 1], w: 0 }, true); this.pts.push({ x, y, h, s: this.len, gap: true, w: 0 }); this.put(i + 1, this.pts[i + 1], true); }
    else { if (i) this.put(i - 1, this.pts[i - 1], this.pts[i - 1].gap); this.put(i, this.pts[i], gap); }
    this.shown = this.pts.length; this.flush(Math.max(0, i - 1), this.pts.length);
  }
  head(x, y, h) {                                   // the last ring follows the ball
    const n = this.pts.length; if (!n || n >= this.max) return; const q = this.pts[n - 1]; const s = this.pts[n] = { x, y, h, s: this.len + Math.hypot(x - q.x, y - q.y), w: 0 }; this.put(n, s, false); if (!q.gap) this.put(n - 1, q, false); this.pts.length = n; this.shown = n + 1; this.flush(Math.max(0, n - 1), n + 1);
  }
  flush(a, b) { const w = this.sides + 1; for (const t of [this.pos, this.nor, this.uv, this.colr]) { t.addUpdateRange(a * w * t.itemSize, (b - a) * w * t.itemSize); t.needsUpdate = true; } this.geo.setDrawRange(0, Math.max(0, this.shown - 1) * this.sides * 6); }
  cut(n) { this.pts.length = Math.min(this.pts.length, n); this.len = n ? this.pts[this.pts.length - 1]?.s || 0 : 0; this.shown = this.pts.length; this.geo.setDrawRange(0, Math.max(0, this.shown - 1) * this.sides * 6); }
}

// the mend: threads woven across the hole, over and under
export function darnMesh(cx, cy, R, color, h0) {
  const n = 9, list = [], many = color === 'all', r = rng(23), C = new T.Color(), step = 2 * R / (n - 0.8), th = step * 0.43;
  for (const dir of [0, 1]) for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * step, half = Math.sqrt(Math.max(0.05, (R * 1.08) ** 2 - o * o)) + 0.10 + r() * 0.10, pts = [], m = Math.round(half * 2 / step * 9), fl = i & 1 ? -1 : 1, bow = (r() - 0.5) * 0.02;
    for (let j = 0; j <= m; j++) { const t = mix(-half, half, dir && (i & 1) ? 1 - j / m : j / m), e = smooth(half, half - 0.13, Math.abs(t)), w = Math.cos(t / step * Math.PI) * fl * (dir ? 1 : -1), z = h0 + 0.055 + th * 0.62 * w * e - (1 - e) * (th * 2.2 + 0.05), q = o + bow * Math.cos(t / half * 1.5); pts.push(dir ? P(cx + t, cy + q, z) : P(cx + q, cy + t, z)); }
    const g = sweep(pts, th, { sides: 6, twist: 0.9 });
    if (many) { C.set(RAINBOW[(i + dir * 4) % RAINBOW.length]); const k = g.attributes.position.count, c = new Float32Array(k * 3); for (let q = 0; q < k; q++) c.set([C.r, C.g, C.b], q * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); }
    list.push(g);
  }
  const g = merge(list), mt = mat.cord(many ? '#ffffff' : color); mt.vertexColors = many; const o = mesh(g, mt); o.userData.total = g.index.count; o.userData.reveal = t => g.setDrawRange(0, Math.floor(g.index.count * clamp(t, 0, 1) / 3) * 3); o.userData.reveal(0); return o;
}

// worn threads hanging round the edge of a hole
export function fray(cx, cy, R, colors, h, count = 44, seed = 2) {
  const r = rng(seed), list = [], C = new T.Color();
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU + (r() - 0.5) * 0.35, l = 0.07 + r() * r() * 0.42, up = r() < 0.13, bend = (r() - 0.5) * 3.2, pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5, d = R * 1.05 + 0.04 - l * t * (up ? -0.5 : 1), b = a + bend * t * l; pts.push(P(cx + Math.cos(b) * d, cy + Math.sin(b) * d, h + 0.015 + (up ? 0.12 * Math.sin(t * 2.4) : 0.03 * Math.sin(t * 3) - 0.17 * t * t))); }
    const g = sweep(pts, 0.016 + r() * 0.008, { sides: 3, twist: 0.3, taper: t => 1 - 0.6 * t }); C.set(colors[Math.floor(r() * colors.length)]); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let q = 0; q < n; q++) c.set([C.r, C.g, C.b], q * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); list.push(g);
  }
  return mesh(merge(list), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), false);
}
// what you see down the hole: cotton batting, then dark
export function pit(cx, cy, R, h, inner = '#f4ead6', deep = 0.75) {
  const g = new T.CylinderGeometry(R * 1.16, R * 0.95, deep, 24, 4, true), p = g.attributes.position, c = new Float32Array(p.count * 3), C = col(inner), r = rng(3);
  for (let i = 0; i < p.count; i++) { const t = clamp(0.5 + p.getY(i) / deep, 0, 1), k = 0.10 + 0.62 * t * t; c.set([C.r * k, C.g * k, C.b * k], i * 3); const w = 1 + (r() - 0.5) * 0.12; p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals();
  const o = new T.Group(), a = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })), b = new T.Mesh(new T.CircleGeometry(R * 1.05, 24), new T.MeshBasicMaterial({ color: C.clone().multiplyScalar(0.06) }));
  b.rotation.x = -Math.PI / 2; a.position.copy(P(cx, cy, h - deep / 2 - 0.02)); b.position.copy(P(cx, cy, h - deep)); o.add(a, b); return o;
}

// ------------------------------------------------------------ notions
export function button(r, color, thread = '#ffffff', holes = 4) {
  const g = new T.Group(), H = 0.34;
  const body = mesh(lathe([[0, 0], [r * 0.9, 0], [r, 0.07], [r, H - 0.09], [r * 0.93, H], [r * 0.80, H], [r * 0.70, H - 0.09], [0, H - 0.075]], 36), mat.gloss(color)); g.add(body);
  const hm = new T.MeshBasicMaterial({ color: col(color).multiplyScalar(0.13) }), d = r * 0.2, spots = holes === 2 ? [[-d, 0], [d, 0]] : [[-d, -d], [d, -d], [d, d], [-d, d]];
  for (const [x, z] of spots) { const q = new T.Mesh(new T.CircleGeometry(r * 0.105, 14), hm); q.rotation.x = -Math.PI / 2; q.position.set(x, H - 0.071, z); g.add(q); }
  const th = (a, b) => { const p = [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b].map(([x, z], i) => new T.Vector3(x, H - 0.07 + (i === 1 ? 0.055 : -0.02), z)); g.add(mesh(sweep(new T.CatmullRomCurve3(p).getPoints(8), r * 0.055, { sides: 5 }), mat.cord(thread), false)); };
  if (holes === 2) { th(spots[0], spots[1]); } else { th(spots[0], spots[2]); th(spots[1], spots[3]); }
  return g;
}
export function spool(color, h = 1.5, r = 0.55) {
  const g = new T.Group(), w = wood('#e8bd86', [2, 1]);
  g.add(mesh(lathe([[0, 0], [r, 0], [r * 1.02, 0.05], [r, 0.12], [r * 0.6, 0.26], [r * 0.6, h - 0.26], [r, h - 0.12], [r * 1.02, h - 0.05], [r, h], [r * 0.25, h], [r * 0.22, h - 0.2], [0, h - 0.2]], 28), w));
  const m = mat.cord(color); m.map = m.map.clone(); m.normalMap = m.normalMap.clone(); m.map.repeat.set(1, 9); m.normalMap.repeat.set(1, 9); m.map.rotation = m.normalMap.rotation = 0; m.map.needsUpdate = m.normalMap.needsUpdate = true;
  const t = []; for (let i = 0; i <= 18; i++) { const k = i / 18; t.push([r * (0.78 + 0.05 * Math.sin(k * Math.PI)) + (i & 1 ? 0.012 : 0), 0.2 + (h - 0.4) * k]); } g.add(mesh(lathe(t, 24), mat.matte(color, 0.75))); return g;
}
export function pin(color, height = 2.4, head = 0.2) {
  const g = new T.Group(); const s = mesh(new T.CylinderGeometry(0.03, 0.012, height, 8), mat.metal('#e9edf2', 0.2)); s.position.y = height / 2; g.add(s);
  const b = mesh(new T.SphereGeometry(head, 20, 14), mat.gloss(color, 0.12)); b.position.y = height; g.add(b); return g;
}
export function tassel(color = '#e2a93b') {
  const g = new T.Group(), m = mat.cord(color, 1); g.add(mesh(lathe([[0, 1.25], [0.16, 1.2], [0.24, 1.05], [0.22, 0.9], [0.13, 0.82], [0.17, 0.76], [0.13, 0.7], [0.27, 0.55], [0.38, 0.2], [0.42, 0], [0, 0]], 20), mat.matte(color, 0.55)));
  const l = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; l.push(sweep([[0.14, 0.7], [0.29, 0.5], [0.40, 0.2], [0.45, 0.01]].map(([r, y]) => new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)), 0.032, { sides: 4 })); } g.add(mesh(merge(l), m)); return g;
}

// the floor the quilt lies on
export function floorboards(trash, y) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'), r = rng(5);
  for (let i = 0; i < 4; i++) { const h = 27 + r() * 6, l = 60 + r() * 9; x.fillStyle = `hsl(${h},48%,${l}%)`; x.fillRect(i * 128, 0, 128, 1024); for (let k = 0; k < 60; k++) { x.strokeStyle = `rgba(110,62,24,${0.04 + r() * 0.10})`; x.lineWidth = 0.6 + r() * 2.4; const X = i * 128 + r() * 128; x.beginPath(); for (let q = 0; q <= 1024; q += 32) x.lineTo(X + Math.sin(q / 170 + k) * 4, q); x.stroke(); } x.fillStyle = 'rgba(60,30,10,.55)'; x.fillRect(i * 128, 0, 3, 1024); const e = r() * 1000; x.fillRect(i * 128, e, 128, 3); for (const q of [14, 110]) { x.beginPath(); x.arc(i * 128 + q, e + 12, 3, 0, 7); x.arc(i * 128 + q, e - 10, 3, 0, 7); x.fill(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(8.8, 5.4); t.anisotropy = 8; trash.push(t);
  const f = new T.Mesh(new T.PlaneGeometry(160, 180), new T.MeshStandardMaterial({ map: t, roughness: 0.55 })); f.rotation.x = -Math.PI / 2; f.position.set(0, y, -14); f.receiveShadow = true; return f;
}

// ------------------------------------------------------------ light
// The sun through a window with a plant in it. Drawn small every frame and shone down by the lamp.
export class Sun {
  constructor(renderer, size = 2048) {
    this.r = renderer; this.rt = new T.WebGLRenderTarget(256, 256, { depthBuffer: false }); this.rt.texture.colorSpace = T.NoColorSpace;
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new T.Scene();
    this.m = new T.ShaderMaterial({ depthTest: false, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 v; uniform float t, k;
        float leaf(vec2 p, vec2 c, float a, float l, float w){ p -= c; p = vec2(p.x*cos(a)+p.y*sin(a), -p.x*sin(a)+p.y*cos(a)); float q = clamp(p.x/l, 0.0, 1.0); float e = w*sin(3.1416*pow(q, 0.8)); return smoothstep(0.022, -0.022, abs(p.y)-e) * step(0.0, p.x) * step(p.x, l); }
        void main(){ float s = 1.0; vec2 p = v;
          s *= mix(0.72, 1.0, smoothstep(0.012, 0.034, abs(p.x*0.96 + p.y*0.10 - 0.60)));
          s *= mix(0.72, 1.0, smoothstep(0.012, 0.034, abs(p.y*0.98 - p.x*0.07 - 0.40)));
          float L = 0.0;
          for (int i = 0; i < 11; i++) { float f = float(i), h = fract(sin(f*12.98)*437.5), w = 0.05*sin(t*(0.5+h*0.5)+f*1.7)+0.02*sin(t*1.7+f); vec2 c = vec2(0.02+0.055*f*0.45, 1.02-0.06*f*0.62); L = max(L, leaf(p, c, -0.35-1.7*h+w, 0.20+0.12*h, 0.034+0.018*h)); }
          for (int i = 0; i < 7; i++) { float f = float(i), h = fract(sin(f*7.13+2.0)*917.5), w = 0.05*sin(t*(0.6+h*0.4)+f*2.1); vec2 c = vec2(1.02, 0.16+0.075*f); L = max(L, leaf(p, c, 2.5+1.3*h+w, 0.17+0.1*h, 0.03+0.016*h)); }
          s *= 1.0 - 0.42*L; gl_FragColor = vec4(vec3(mix(1.0, s, k)) * vec3(1.0, 0.985, 0.955), 1.0); }` });
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.m));
    const l = this.light = new T.SpotLight('#fff1d8', 4.2, 0, 0.40, 0.0, 0); l.position.set(-25, 37, -21); l.target.position.set(0, 0, -9); l.map = this.rt.texture; l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = 25; l.shadow.camera.far = 72; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.035; l.shadow.radius = 3.2;
  }
  draw(t) { this.m.uniforms.t.value = t; const p = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(p); }
}
export function roomLight(renderer) {
  const s = new T.Scene(), box = (c, k, w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  const room = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: '#8d857c', side: T.BackSide })); s.add(room); box('#e9d9c2', 0.9, 19, 0.1, 19, 0, -5.8, 0); box('#fff6e6', 1.1, 19, 0.1, 19, 0, 5.8, 0);
  box('#dcebff', 9, 0.2, 5, 4, -9.7, 1.5, -5); box('#dcebff', 9, 0.2, 5, 4, -9.7, 1.5, 0.5); box('#fff0d4', 5, 5, 4, 0.2, -2, 2, -9.7); box('#ffcf9a', 1.4, 0.2, 5, 8, 9.7, 0, 3);
  const g = new T.PMREMGenerator(renderer), t = g.fromScene(s, 0.04).texture; g.dispose(); return t;
}
