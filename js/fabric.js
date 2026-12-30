// Darn: cloth. Woven detail tiles, printed cotton, and the material that puts them together.
import * as T from './three.module.min.js';
import { rng, clamp, smooth, mix } from './sim.js';

const TAU = Math.PI * 2;
export const REGION = { x0: -10, y0: -5, w: 20, h: 30 };

// ------------------------------------------------------------ woven detail
// name: [roughness, sheen, bump, tile size in units]
export const CLOTH = {
  plain:    [0.92, 0.25, 0.85, 1.5],
  waffle:   [0.95, 0.25, 1.15, 1.6],
  corduroy: [0.90, 0.55, 1.25, 1.5],
  denim:    [0.90, 0.20, 1.00, 1.4],
  nylon:    [0.42, 0.25, 0.55, 1.6],
  satin:    [0.30, 0.35, 0.22, 1.5],
  flannel:  [0.98, 0.70, 0.55, 1.5],
  brocade:  [0.62, 0.35, 0.80, 2.4],
  velvet:   [0.88, 1.15, 0.45, 1.6],
  aida:     [0.94, 0.20, 1.10, 1.6],
  canvas:   [0.94, 0.20, 1.15, 1.6],
  knit:     [0.98, 0.55, 1.35, 1.8],
  felt:     [1.00, 0.55, 0.70, 1.8],
  silk:     [0.40, 0.35, 0.45, 1.2],
  sail:     [0.66, 0.15, 0.60, 2.0],
  lace:     [0.85, 0.30, 1.00, 1.4],
};
export const LAYER = Object.fromEntries(Object.keys(CLOTH).map((k, i) => [k, i]));
export const DETAIL_OF = { cotton: 'plain', gingham: 'plain' };
export const layerOf = f => LAYER[DETAIL_OF[f] || f];

const N = 256;
function noiseTile(seed, cells) {                  // smooth tileable value noise
  const r = rng(seed), g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
  return (u, v) => { u *= cells; v *= cells; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), I = ((i % cells) + cells) % cells, J = ((j % cells) + cells) % cells, I1 = (I + 1) % cells, J1 = (J + 1) % cells;
    return mix(mix(g[J * cells + I], g[J * cells + I1], s), mix(g[J1 * cells + I], g[J1 * cells + I1], s), t); };
}
const fr = v => v - Math.floor(v);
const bump = (d, w = 0.5) => Math.sqrt(Math.max(0, 1 - (d / w) * (d / w)));   // round cross-section of a thread
function weave(n, over, r, m = n) {                // over(i, j) true when the across-thread is on top
  const a = Array.from({ length: n }, () => r()), b = Array.from({ length: m }, () => r());
  return (u, v) => { const x = u * n, y = v * m, i = Math.floor(x) % n, j = Math.floor(y) % m, cx = fr(x) - 0.5, cy = fr(y) - 0.5;
    const o = over(i, j); return o ? [bump(cy, 0.52) * (0.55 + 0.45 * Math.cos(cx * Math.PI)), 0.9 + 0.2 * b[j], 1] : [bump(cx, 0.52) * (0.55 + 0.45 * Math.cos(cy * Math.PI)), 0.9 + 0.2 * a[i], 0]; };
}
// each returns [height 0..1, brightness around 1]
const MAKERS = {
  plain(r) { const w = weave(24, (i, j) => (i + j) & 1, r), n = noiseTile(3, 8); return (u, v) => { const [h, c] = w(u, v); return [h * 0.8, c * (0.86 + 0.16 * h) * (0.96 + 0.08 * n(u, v))]; }; },
  waffle(r) { const w = weave(32, (i, j) => (i + j) & 1, r); return (u, v) => { const x = Math.abs(fr(u * 4) - 0.5) * 2, y = Math.abs(fr(v * 4) - 0.5) * 2, e = Math.max(x, y), wall = smooth(0.35, 0.95, e), [h, c] = w(u, v); return [wall * 1.9 + h * 0.3, c * (0.72 + 0.32 * wall)]; }; },
  corduroy(r) { const n = noiseTile(5, 64), m = noiseTile(6, 16); return (u, v) => { const p = fr(v * 5) - 0.5, h = Math.pow(Math.max(0, Math.cos(p * Math.PI)), 0.62); return [h * 2.6 + n(u * 0.6, v) * 0.35, (0.50 + 0.58 * h) * (0.93 + 0.14 * m(u, v)) + (n(u, v) - 0.5) * 0.12]; }; },
  denim(r) { const k = 27, a = Array.from({ length: k }, () => r()), n = noiseTile(8, 12); return (u, v) => { const x = u * k, y = v * k, i = Math.floor(x) % k, j = Math.floor(y) % k, cx = fr(x) - 0.5, cy = fr(y) - 0.5, weft = (i + j) % 3 === 0; const h = weft ? bump(cy) * 0.35 : bump(cx) * (0.75 + 0.25 * Math.cos(cy * Math.PI)); return [h, (weft ? 1.42 : 0.86 + 0.18 * a[i]) * (0.93 + 0.14 * n(u, v))]; }; },
  nylon(r) { const w = weave(40, (i, j) => (i + j) & 1, r); return (u, v) => { const [h, c] = w(u, v), g = Math.max(smooth(0.93, 0.98, Math.abs(fr(u * 5) - 0.5) * 2), smooth(0.93, 0.98, Math.abs(fr(v * 5) - 0.5) * 2)); return [h * 0.3 + g * 0.75, (0.96 + 0.05 * h) * (1 + g * 0.09)]; }; },
  satin(r) { const n = noiseTile(11, 64), m = noiseTile(12, 6), a = Array.from({ length: 64 }, () => r()); return (u, v) => { const j = Math.floor(v * 64) % 64; return [bump(fr(v * 64) - 0.5) * 0.3 + n(u * 0.2, v) * 0.3 + m(u, v) * 1.2, 0.96 + 0.07 * a[j]]; }; },
  flannel(r) { const w = weave(22, (i, j) => ((i + j) >> 1) & 1, r), n = noiseTile(14, 48), m = noiseTile(15, 90); return (u, v) => { const [h, c] = w(u, v); return [h * 0.35 + n(u, v) * 0.8 + m(u, v) * 0.6, c * 0.5 + 0.38 + n(u, v) * 0.14 + m(u, v) * 0.1]; }; },
  brocade(r) { const n = noiseTile(17, 64); const leaf = (x, y, a, l, w) => { const c = Math.cos(a), s = Math.sin(a), p = x * c + y * s, q = -x * s + y * c; return p > 0 && p < l ? Math.max(0, 1 - Math.abs(q) / (w * Math.sin(p / l * Math.PI) + 1e-4)) : 0; };
    const motif = (x, y) => { let m = 0; for (let i = 0; i < 6; i++) m = Math.max(m, leaf(x, y, i * TAU / 6 + 0.52, 0.225, 0.052)); m = Math.max(m, 1 - Math.hypot(x, y) / 0.05); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m = Math.max(m, 1 - Math.hypot(x - Math.cos(a) * 0.17, y - Math.sin(a) * 0.17) / 0.032); } return m; };
    return (u, v) => { const x = fr(u) - 0.5, y = fr(v) - 0.5, X = fr(u + 0.5) - 0.5, Y = fr(v + 0.5) - 0.5, m = smooth(0.02, 0.2, Math.max(motif(x, y), motif(X, Y))), g = m > 0.5 ? bump(fr(u * 60) - 0.5) : bump(fr(v * 60) - 0.5); return [m * 1.6 + g * 0.35, (0.90 + 0.05 * g) + m * 0.42 + (n(u, v) - 0.5) * 0.05]; }; },
  velvet() { const n = noiseTile(21, 110), m = noiseTile(22, 24), k = noiseTile(23, 5); return (u, v) => [n(u, v) * 0.7 + m(u, v) * 0.8, 0.84 + n(u, v) * 0.14 + m(u, v) * 0.1 + k(u, v) * 0.1]; },
  aida(r) { const w = weave(40, (i, j) => (((i >> 1) + (j >> 1)) & 1), r); return (u, v) => { const x = fr(u * 10) - 0.5, y = fr(v * 10) - 0.5, X = Math.abs(Math.abs(x) - 0.5), Y = Math.abs(Math.abs(y) - 0.5), hole = 1 - smooth(0.05, 0.17, Math.hypot(X, Y)), [h, c] = w(u, v); return [h * 0.55 - hole * 1.5 + 0.4, c * (1 - hole * 0.55) * (0.9 + 0.1 * h)]; }; },
  canvas(r) { const w = weave(16, (i, j) => (i + j) & 1, r), n = noiseTile(27, 60); return (u, v) => { const [h, c] = w(u, v); return [h * 1.15 + n(u, v) * 0.15, c * (0.78 + 0.24 * h)]; }; },
  knit(r) { const n = noiseTile(29, 80), C = 6, R = 8; return (u, v) => { const x = fr(u * C) - 0.5, y = v * R; let h = 0, f = 0; for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { const cy = Math.floor(y) + k + 0.5, dx = x - s * 0.24, dy = y - cy, a = s * 0.62, p = dx * C * 0 + (dx * Math.cos(a) - dy * 0.75 * Math.sin(a)), q = dx * Math.sin(a) + dy * 0.75 * Math.cos(a), d = Math.hypot(p / 0.21, q / 0.62); if (d < 1) { const b = Math.sqrt(1 - d * d); if (b > h) { h = b; f = fr(q * 5 + p * 7 * s); } } } return [h * 2.3 + (f > 0.5 ? 0.18 : 0) * h + n(u, v) * 0.25, 0.60 + 0.42 * h + (n(u, v) - 0.5) * 0.1 - (f > 0.5 ? 0.05 : 0)]; }; },
  felt(r) { const g = new Float32Array(N * N); for (let i = 0; i < 5200; i++) { let x = r() * N, y = r() * N, a = r() * TAU, l = 8 + r() * 26, b = r() * 0.55 + 0.15; for (let k = 0; k < l; k++) { a += (r() - 0.5) * 0.35; x += Math.cos(a); y += Math.sin(a); const q = ((Math.floor(y) % N + N) % N) * N + (Math.floor(x) % N + N) % N; g[q] = Math.max(g[q], b); } } const n = noiseTile(31, 40), m = noiseTile(32, 7); return (u, v) => { const q = g[(Math.floor(v * N) % N) * N + Math.floor(u * N) % N]; return [q * 0.9 + n(u, v) * 0.9 + m(u, v) * 0.8, 0.86 + q * 0.16 + n(u, v) * 0.1 + m(u, v) * 0.06]; }; },
  silk(r) { const n = noiseTile(34, 40); return (u, v) => { const d = fr((u + v) * 40) - 0.5, h = bump(d); return [h * 0.5 + n(u, v) * 0.15, 0.93 + 0.09 * h]; }; },
  sail(r) { const w = weave(46, (i, j) => (i + j) & 1, r), n = noiseTile(36, 5); return (u, v) => { const [h, c] = w(u, v), g = Math.max(smooth(0.95, 0.985, Math.abs(fr(u * 4) - 0.5) * 2), smooth(0.95, 0.985, Math.abs(fr(v * 4) - 0.5) * 2)); return [h * 0.35 + g * 0.6 + n(u, v) * 0.7, 0.96 + 0.04 * h - g * 0.05]; }; },
  lace() { const n = noiseTile(38, 60); return (u, v) => { let best = 9, second = 9; const C = 10, R = 12, x = u * C, y = v * R; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const Y = Math.floor(y) + j, o = (((Y % 2) + 2) % 2) * 0.5, X = Math.floor(x - o) + i + 0.5 + o, d = Math.hypot(x - X, (y - Y - 0.5) * 0.866); if (d < best) { second = best; best = d; } else if (d < second) second = d; } const e = 1 - smooth(0.02, 0.2, second - best); return [e * 1.3, 0.74 + 0.32 * e + n(u, v) * 0.04]; }; },
};

export function detailArray(size = N) {
  const names = Object.keys(CLOTH), data = new Uint8Array(size * size * 4 * names.length), h = new Float32Array(size * size), c = new Float32Array(size * size);
  names.forEach((name, L) => {
    const f = MAKERS[name](rng(100 + L));
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const [a, b] = f((i + 0.5) / size, (j + 0.5) / size); h[j * size + i] = a; c[j * size + i] = b; }
    const o = L * size * size * 4;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const k = j * size + i, l = h[j * size + (i + size - 1) % size], r = h[j * size + (i + 1) % size], d = h[((j + size - 1) % size) * size + i], u = h[((j + 1) % size) * size + i];
      const nx = (l - r) * 1.5, ny = (d - u) * 1.5, q = 1 / Math.sqrt(1 + nx * nx + ny * ny);
      data[o + k * 4] = 127.5 + 127.5 * nx * q; data[o + k * 4 + 1] = 127.5 + 127.5 * ny * q; data[o + k * 4 + 2] = clamp(c[k] * 127.5, 0, 255); data[o + k * 4 + 3] = clamp(h[k] * 110, 0, 255);
    }
  });
  const t = new T.DataArrayTexture(data, size, size, names.length);
  t.format = T.RGBAFormat; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// a round twisted cord: used on piping, yarn and thread
export function cordTexture() {
  const W = 64, H = 64, h = new Float32Array(W * H), d = new Uint8Array(W * H * 4), c = new Uint8Array(W * H * 4), r = rng(5);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = fr((i / W) * 2 + (j / H) * 2) - 0.5, f = fr((i / W) * 2 + (j / H) * 12) - 0.5; h[j * W + i] = Math.pow(Math.cos(p * Math.PI), 0.7) * 3 + Math.cos(f * TAU) * 0.35 + r() * 0.35; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, nx = (h[j * W + (i + W - 1) % W] - h[j * W + (i + 1) % W]) * 0.45, ny = (h[((j + H - 1) % H) * W + i] - h[((j + 1) % H) * W + i]) * 0.45, q = 1 / Math.sqrt(1 + nx * nx + ny * ny);
    d.set([127.5 + 127.5 * nx * q, 127.5 + 127.5 * ny * q, 127.5 + 127.5 * q, 255], k * 4); const v = clamp(188 + h[k] * 24, 0, 255); c.set([v, v, v, 255], k * 4); }
  const mk = (a, s) => { const t = new T.DataTexture(a, W, H); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (s) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { normal: mk(d), map: mk(c, true) };
}

// ------------------------------------------------------------ printed cotton
// ctx is already in course units with y up the screen.
const each = (R, step, f, stagger = 0) => { let j = 0; for (let y = R.y0; y < R.y1 + step; y += step, j++) for (let x = R.x0 + (j & 1 ? stagger * step : 0); x < R.x1 + step; x += step) f(x, y, j); };
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
export const PRINT = {
  solid(g, R, c) { g.fillStyle = c[0]; g.fillRect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); },
  dots(g, R, c, s = 0.9) { PRINT.solid(g, R, c); g.fillStyle = c[1]; each(R, s, (x, y) => disc(g, x, y, s * 0.15), 0.5); },
  ditsy(g, R, c, s = 1.15) { PRINT.solid(g, R, c); const r = rng(8); each(R, s, (x, y) => { x += (r() - 0.5) * 0.35; y += (r() - 0.5) * 0.35; const a = r() * TAU, k = 0.12 + r() * 0.05; g.fillStyle = c[3] || c[1]; for (const q of [0.9, 2.6]) { g.beginPath(); g.ellipse(x + Math.cos(a + q) * k * 2, y + Math.sin(a + q) * k * 2, k * 1.05, k * 0.42, a + q, 0, TAU); g.fill(); } g.fillStyle = r() > 0.5 ? c[1] : c[2]; for (let i = 0; i < 5; i++) disc(g, x + Math.cos(a + i * TAU / 5) * k, y + Math.sin(a + i * TAU / 5) * k, k * 0.66); g.fillStyle = c[4] || '#ffd75a'; disc(g, x, y, k * 0.5); }, 0.5); },
  gingham(g, R, c, s = 0.62) { PRINT.solid(g, R, c); g.fillStyle = c[1]; g.globalAlpha = 0.5; for (let x = Math.floor(R.x0 / s / 2) * s * 2; x < R.x1; x += 2 * s) g.fillRect(x, R.y0, s, R.y1 - R.y0); for (let y = Math.floor(R.y0 / s / 2) * s * 2; y < R.y1; y += 2 * s) g.fillRect(R.x0, y, R.x1 - R.x0, s); g.globalAlpha = 1; },
  stripes(g, R, c, s = 0.5, across = false) { PRINT.solid(g, R, c); g.fillStyle = c[1]; if (across) for (let y = R.y0; y < R.y1; y += 2 * s) g.fillRect(R.x0, y, R.x1 - R.x0, s); else for (let x = R.x0; x < R.x1; x += 2 * s) g.fillRect(x, R.y0, s, R.y1 - R.y0); },
  pin(g, R, c, s = 0.55) { PRINT.solid(g, R, c); g.strokeStyle = c[1]; g.lineWidth = 0.045; g.setLineDash([0.07, 0.05]); for (let x = R.x0; x < R.x1; x += s) { g.beginPath(); g.moveTo(x, R.y0); g.lineTo(x, R.y1); g.stroke(); } g.setLineDash([]); },
  tartan(g, R, c, s = 3.1) { PRINT.solid(g, R, c); const bands = [[0, 0.30, 1, 0.55], [0.36, 0.05, 3, 0.8], [0.5, 0.24, 2, 0.6], [0.80, 0.045, 4, 0.85], [0.92, 0.03, 1, 0.7]]; for (const [o, w, k, a] of bands) { g.fillStyle = c[k] || c[1]; g.globalAlpha = a * 0.72; for (let x = Math.floor(R.x0 / s) * s; x < R.x1; x += s) g.fillRect(x + o * s, R.y0, w * s, R.y1 - R.y0); for (let y = Math.floor(R.y0 / s) * s; y < R.y1; y += s) g.fillRect(R.x0, y + o * s, R.x1 - R.x0, w * s); } g.globalAlpha = 1; },
  bandana(g, R, c, s = 1.7) { PRINT.solid(g, R, c); each(R, s, (x, y, j) => { g.fillStyle = c[1]; for (let i = 0; i < 10; i++) disc(g, x + Math.cos(i * TAU / 10) * 0.36, y + Math.sin(i * TAU / 10) * 0.36, 0.045); disc(g, x, y, 0.13); g.fillStyle = c[0]; disc(g, x, y, 0.06); g.save(); g.translate(x + s / 2, y); g.rotate(j * 1.3); g.fillStyle = c[1]; g.beginPath(); g.moveTo(0, 0.42); g.bezierCurveTo(0.42, 0.1, 0.28, -0.36, 0, -0.34); g.bezierCurveTo(-0.32, -0.32, -0.24, 0.12, 0, 0.42); g.fill(); g.fillStyle = c[2] || c[0]; disc(g, 0, -0.12, 0.11); g.restore(); }, 0.5); },
  sprigs(g, R, c, s = 1.5) { PRINT.solid(g, R, c); const r = rng(12); each(R, s, (x, y) => { g.save(); g.translate(x + (r() - 0.5) * 0.3, y + (r() - 0.5) * 0.3); g.rotate(r() * TAU); g.strokeStyle = c[1]; g.lineWidth = 0.045; g.beginPath(); g.moveTo(0, -0.42); g.quadraticCurveTo(0.08, 0, 0, 0.42); g.stroke(); for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const t = -0.34 + i * 0.085; g.beginPath(); g.moveTo(0, t); g.lineTo(q * 0.19, t + 0.13); g.stroke(); } g.fillStyle = c[2]; disc(g, 0.05, -0.36, 0.065); disc(g, -0.08, -0.3, 0.065); g.restore(); }, 0.5); },
  damask(g, R, c, s = 3.0) { PRINT.solid(g, R, c); g.fillStyle = c[1]; each(R, s, (x, y) => { for (const q of [-1, 1]) { g.save(); g.translate(x, y); g.scale(q, 1); for (const [a, b, l, w, t] of [[0, 0.1, 0.85, 0.2, 0.35], [0.1, 0, 0.7, 0.18, 1.0], [0.1, -0.25, 0.6, 0.15, 1.75], [0, -0.35, 0.5, 0.13, 2.5]]) { g.save(); g.translate(a, b); g.rotate(-t); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, l * 0.5, 0, l); g.quadraticCurveTo(-w * 0.55, l * 0.5, 0, 0); g.fill(); g.restore(); } g.restore(); } g.beginPath(); g.ellipse(x, y + 0.75, 0.13, 0.34, 0, 0, TAU); g.fill(); disc(g, x, y - 0.95, 0.09); }, 0.5); },
  bats(g, R, c, s = 2.1) { PRINT.solid(g, R, c); const r = rng(31); g.fillStyle = c[1]; each(R, s, (x, y) => { g.save(); g.translate(x + (r() - 0.5) * 0.5, y + (r() - 0.5) * 0.5); g.rotate((r() - 0.5) * 0.9); const k = 0.55 + r() * 0.3; g.scale(k, k); g.beginPath(); for (const q of [-1, 1]) { g.moveTo(0, 0.18); g.quadraticCurveTo(q * 0.3, 0.1, q * 0.42, 0.42); g.quadraticCurveTo(q * 0.95, 0.35, q * 1.12, -0.12); g.quadraticCurveTo(q * 0.86, 0.05, q * 0.68, -0.16); g.quadraticCurveTo(q * 0.45, 0.02, q * 0.24, -0.2); g.quadraticCurveTo(q * 0.14, -0.05, 0, -0.42); g.closePath(); } g.fill(); disc(g, 0, 0.14, 0.17); g.restore(); }, 0.5); g.fillStyle = c[2]; each(R, 1.05, (x, y) => { if (r() < 0.4) disc(g, x + r() * 0.5, y + r() * 0.5, 0.05); }); },
  waves(g, R, c, s = 0.95) { PRINT.solid(g, R, c); g.lineWidth = 0.075; let j = 0; for (let y = R.y0; y < R.y1; y += s * 0.5, j++) for (let x = R.x0 - (j & 1 ? s / 2 : 0); x < R.x1 + s; x += s) for (let k = 0; k < 3; k++) { g.strokeStyle = k === 0 ? c[1] : c[2]; g.globalAlpha = k === 0 ? 0.95 : 0.65; g.beginPath(); g.arc(x, y, s * (0.48 - k * 0.14), 0.15, Math.PI - 0.15); g.stroke(); } g.globalAlpha = 1; },
  roses(g, R, c, s = 1.9) { PRINT.solid(g, R, c); const r = rng(44); each(R, s, (x, y) => { x += (r() - 0.5) * 0.3; y += (r() - 0.5) * 0.3; const a = r() * TAU; g.fillStyle = c[3]; for (const q of [0.4, 2.4, 4.5]) { g.beginPath(); g.ellipse(x + Math.cos(a + q) * 0.42, y + Math.sin(a + q) * 0.42, 0.27, 0.12, a + q, 0, TAU); g.fill(); } g.fillStyle = c[1]; for (let i = 0; i < 6; i++) disc(g, x + Math.cos(a + i * TAU / 6) * 0.2, y + Math.sin(a + i * TAU / 6) * 0.2, 0.19); g.fillStyle = c[2]; for (let i = 0; i < 4; i++) disc(g, x + Math.cos(a + i * TAU / 4) * 0.09, y + Math.sin(a + i * TAU / 4) * 0.09, 0.115); g.strokeStyle = c[1]; g.lineWidth = 0.03; g.beginPath(); for (let i = 0; i < 26; i++) { const q = i * 0.42, k = 0.012 * i * 0.55; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); } g.stroke(); }, 0.5); },
  fairisle(g, R, c, s = 0.2) { PRINT.solid(g, R, c); const rows = ['..x...x.', '.xxx.xxx', '..x...x.', '........', 'x...x...', '.x.x.x.x', '..x...x.', '.x.x.x.x', 'x...x...', '........', 'xx..xx..', '..xx..xx', '........']; let j = 0; for (let y = R.y0; y < R.y1; y += s, j++) { const q = rows[j % rows.length]; g.fillStyle = [c[1], c[2], c[3]][Math.floor((j % rows.length) / 4.4)]; let i = 0; for (let x = R.x0; x < R.x1; x += s, i++) if (q[i % 8] === 'x') g.fillRect(x, y, s * 0.92, s * 0.92); } },
  leaves(g, R, c, s = 1.5) { PRINT.solid(g, R, c); const r = rng(51); each(R, s, (x, y) => { x += (r() - 0.5) * 0.7; y += (r() - 0.5) * 0.7; const a = r() * TAU, k = 0.42 + r() * 0.2; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = r() > 0.4 ? c[1] : c[2]; g.beginPath(); g.moveTo(0, -k); g.quadraticCurveTo(k * 0.62, 0, 0, k); g.quadraticCurveTo(-k * 0.62, 0, 0, -k); g.fill(); g.strokeStyle = c[0]; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0, -k); g.lineTo(0, k * 0.8); g.stroke(); g.restore(); }, 0.5); },
};

// ------------------------------------------------------------ the cloth material
export const shared = {
  tDet: { value: null }, uFeel: { value: Object.values(CLOTH).map(c => new T.Vector4(...c)) },
  uBall: { value: new T.Vector4(0, 0, 0.3, 0) },
};
export function clothMaterial({ macro, splat, cup, holeEdge }) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  const u = m.userData.u = { tMacro: { value: macro }, tSplat: { value: splat }, uCup: { value: new T.Vector4(cup[0], -cup[1], holeEdge, 0) }, ...shared };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform vec4 uBall;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 q = transformed.xz - uBall.xy; transformed.y -= 0.085 * exp(-dot(q, q) / 0.13) * (1.0 - smoothstep(0.0, 0.4, uBall.w)); }
      vW = transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      varying vec3 vW; uniform sampler2D tMacro, tSplat; uniform sampler2DArray tDet; uniform vec4 uFeel[16]; uniform vec4 uCup, uBall;
      vec4 gDet, gFeel; vec2 gRot; float gShade;`)
      .replace('#include <map_fragment>', `
        vec2 muv = vec2((vW.x - (${REGION.x0.toFixed(1)})) / ${REGION.w.toFixed(1)}, (-vW.z - (${REGION.y0.toFixed(1)})) / ${REGION.h.toFixed(1)});
        vec4 mac = texture2D(tMacro, muv), spl = texture2D(tSplat, muv);
        vec2 cq = vW.xz - uCup.xy; float cd = length(cq), ca = atan(cq.y, cq.x);
        float edge = uCup.z * (1.0 + 0.045 * sin(ca * 7.0 + 1.0) + 0.03 * sin(ca * 13.0) + 0.02 * sin(ca * 29.0));
        if (mac.a < 0.5 || cd < edge) discard;
        int lay = int(spl.r * 255.0 + 0.5); gFeel = uFeel[lay];
        float ang = spl.g * 6.2831853; gRot = vec2(cos(ang), sin(ang));
        vec2 p = vec2(vW.x, -vW.z); p = vec2(p.x * gRot.x + p.y * gRot.y, -p.x * gRot.y + p.y * gRot.x);
        gDet = texture(tDet, vec3(p / gFeel.w, float(lay)));
        gShade = 1.0;
        vec2 bq = vW.xz - uBall.xy; float bd = length(bq);
        gShade *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, uBall.z * 1.25, bd)) * (1.0 - smoothstep(0.0, 0.8, uBall.w));
        gShade *= 1.0 - 0.35 * (1.0 - smoothstep(edge, edge + 0.28, cd));
        diffuseColor.rgb *= mac.rgb * gDet.b * 2.0;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(gFeel.x + (0.5 - gDet.a) * 0.12, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `{
        vec2 nd = (gDet.rg * 2.0 - 1.0) * gFeel.z; nd = vec2(nd.x * gRot.x - nd.y * gRot.y, nd.x * gRot.y + nd.y * gRot.x);
        normal = normalize(normal + (viewMatrix * vec4(nd.x, 0.0, -nd.y, 0.0)).xyz); }`)
      .replace('#include <opaque_fragment>', `
        { float nv = 1.0 - saturate(dot(normal, normalize(vViewPosition))); outgoingLight += diffuseColor.rgb * gFeel.y * pow(nv, 2.2) * 0.9; outgoingLight *= gShade; }
        #include <opaque_fragment>`);
  };
  return m;
}
