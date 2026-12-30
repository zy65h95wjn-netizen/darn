// Darn: how each of the 18 patches looks. Paint first, then the things sitting on it.
import * as T from './three.module.min.js';
import { rng, clamp, smooth, mix, rect, arc, round, BALL_R } from './sim.js';
import { HOLES, curtainW, tieX, tieW, CATNAP, NAP } from './holes.js';
import { PRINT, clothMaterial, layerOf } from './fabric.js';
import { P, mat, wood, mesh, lathe, merge, sweep, along, offset, stitches, button, spool, pin, tassel, fray, pit, col, cord } from './kit.js';
import { catHead, catPaw, catNap } from './cat.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);
const fillPoly = (g, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
const dash = (g, pts, c, w = 0.07, d = [0.24, 0.13], closed = false) => { g.save(); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash(d); g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (closed) g.closePath(); g.stroke(); g.restore(); };
const band = (g, x, y, w, h, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, w, h); g.globalAlpha = 1; };
export const glow = (g, x, y, r, c0, c1 = 'rgba(0,0,0,0)') => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

// flat bit of cloth of one colour, for pockets, tabs and ribbons
export function plainCloth(K, color, fabric = 'cotton', side = T.DoubleSide) {
  const px = (r, g, b, srgb) => { const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  const c = col(color).convertLinearToSRGB(), m = clothMaterial({ macro: px(c.r * 255, c.g * 255, c.b * 255, true), splat: px(layerOf(fabric), 0, 0), cup: [99, 99], holeEdge: 0.1 }); m.side = side; return m;
}
export function sheet(nx, ny, f) { const g = new T.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const v = f(u.getX(i), u.getY(i)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
export function textTexture(lines, { w = 256, h = 128, bg = '#fff', fg = '#222', font = 'bold 60px "Helvetica Neue", Helvetica, Arial, sans-serif', round: r = 0 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; r ? (g.beginPath(), g.roundRect(0, 0, w, h, r), g.fill()) : g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, w / 2, h * (i + 0.5) / lines.length + 3)); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

const PIX = { H: ['x.x', 'x.x', 'xxx', 'x.x', 'x.x'], O: ['xxx', 'x.x', 'x.x', 'x.x', 'xxx'], M: ['x...x', 'xx.xx', 'x.x.x', 'x...x', 'x...x'], E: ['xxx', 'x..', 'xx.', 'x..', 'xxx'], I: ['x', 'x', 'x', 'x', 'x'], S: ['xxx', 'x..', 'xxx', '..x', 'xxx'], W: ['x...x', 'x...x', 'x.x.x', 'xx.xx', 'x...x'], R: ['xx.', 'x.x', 'xx.', 'x.x', 'x.x'], T: ['xxx', '.x.', '.x.', '.x.', '.x.'], ' ': ['.', '.', '.', '.', '.'] };
function crossStitch(g, text, x, y, s, c) {
  let w = 0; for (const ch of text) w += (PIX[ch][0].length + 1) * s; let cx = x - (w - s) / 2; g.strokeStyle = c; g.lineWidth = s * 0.34; g.lineCap = 'round';
  for (const ch of text) { PIX[ch].forEach((row, j) => [...row].forEach((q, i) => { if (q !== 'x') return; const X = cx + i * s, Y = y - j * s, d = s * 0.36; g.beginPath(); g.moveTo(X - d, Y - d); g.lineTo(X + d, Y + d); g.moveTo(X + d, Y - d); g.lineTo(X - d, Y + d); g.stroke(); })); cx += (PIX[ch][0].length + 1) * s; }
}
const xs = (g, pts, s, c) => { g.strokeStyle = c; g.lineWidth = s * 0.34; g.lineCap = 'round'; for (const [x, y] of pts) { const d = s * 0.36; g.beginPath(); g.moveTo(x - d, y - d); g.lineTo(x + d, y + d); g.moveTo(x + d, y - d); g.lineTo(x - d, y + d); g.stroke(); } };

// ------------------------------------------------------------ the 18 looks
// play: paints the patch. out: [print, colours, size] for the quilt round it. quilt: the stitched pattern in the padding.
export const LOOKS = [
  { // 1 dish towel
    out: ['ditsy', ['#58b7b4', '#fff7e6', '#ffcf5c', '#2e8583', '#e9573f'], 1.25], quilt: 'diamond', pipe: '#d8382f', stitch: '#fff4dc', cloth: ['#f4ead6', '#dfd2b8', '#d8382f'],
    play(g, R) { PRINT.solid(g, R, ['#f6eddb']); for (const x of [-2.55, 1.95]) band(g, x, 0, 0.6, 18, '#d2372f', 0.92); for (const x of [-1.75, 1.6]) band(g, x, 0, 0.13, 18, '#d2372f', 0.92); glow(g, 0.9, 14.3, 1.6, 'rgba(160,130,90,0.35)', 'rgba(160,130,90,0)'); },
    build(K) { K.buttons('#d8382f', '#fff'); const m = plainCloth(K, '#d2372f', 'canvas'); K.add(mesh(sweep(arc(0, 17.0, 0.75, -0.25, Math.PI + 0.25, 0.12).map(([x, y]) => P(x, y + 0.1, 0.16)), 0.13, { flat: 0.5 }), m)); K.spool(-6.0, 19.5, '#d8322f'); K.spool(-4.6, 20.4, '#58b7b4', 1.2); K.pinAt(3.6, 18.6, '#ffc62b'); },
  },
  { // 2 work shirt
    out: ['tartan', ['#e0a42c', '#b4691b', '#fff2c8', '#5a3410', '#fff2c8'], 2.8], quilt: 'line', pipe: '#fbf6ea', stitch: '#fff6e2', cloth: ['#7ba4d2', '#cfe0f2', '#4c76a8'],
    play(g, R) { PRINT.solid(g, R, ['#82aad8']); band(g, 0.05, 8, 1.4, 10, '#8fb6e2'); dash(g, [[0.12, 8], [0.12, 18]], '#fdf6e4', 0.05); dash(g, [[1.38, 8], [1.38, 18]], '#fdf6e4', 0.05); band(g, -5, 2.9, 5, 0.08, '#5f89b8'); dash(g, [[-5, 3.15], [-0.6, 3.15]], '#fdf6e4', 0.05); glow(g, 2.75, 13.35, 1.9, 'rgba(226,238,250,0.65)', 'rgba(226,238,250,0)'); glow(g, -3.2, 14.2, 2.2, 'rgba(220,232,246,0.5)', 'rgba(220,232,246,0)'); },
    build(K) { K.buttons('#fbf8ef', '#3a6aa8'); K.spool(-5.6, 19.0, '#f2761b'); K.thimble(4.2, 18.4); },
  },
  { // 3 curtain
    out: ['ditsy', ['#7cc4ee', '#ffffff', '#fff3b0', '#3f8fc0', '#ffb52e'], 1.3], quilt: 'clam', pipe: '#fffdf4', stitch: '#ffffff', cloth: ['#ffd74f', '#fff6d6', '#f0b51d'],
    play(g, R) { PRINT.gingham(g, R, ['#fffaf0', '#ffc21c'], 0.42); for (const s of [-1, 1]) { g.fillStyle = 'rgba(190,120,0,0.10)'; for (let k = -2; k <= 2; k++) { g.beginPath(); for (let y = 0; y < 18; y += 0.4) { const w = curtainW(y), x = w * (k + 0.5 * (s > 0 ? 1 : 1)) / 2.5; y ? g.lineTo(x, y) : g.moveTo(x, y); } for (let y = 18; y > 0; y -= 0.4) { const w = curtainW(y); g.lineTo(w * (k + 0.85) / 2.5, y); } g.fill(); } } glow(g, 1.2, 14, 4.5, 'rgba(255,253,240,0.75)', 'rgba(255,253,240,0)'); },
    build(K) {
      const rod = mesh(new T.CylinderGeometry(0.2, 0.2, 15, 16), wood('#d99a5b', [1, 6])); rod.rotation.z = Math.PI / 2; rod.position.copy(P(0, 17.75, 0.95)); K.add(rod);
      for (let i = -4; i <= 4; i++) { const r = mesh(new T.TorusGeometry(0.42, 0.075, 8, 22), mat.metal('#e9c06a', 0.25)); r.rotation.y = Math.PI / 2; r.position.copy(P(i * 0.98, 17.6, 0.72)); K.add(r); }
      const b = plainCloth(K, '#2f63d0', 'satin'); for (const s of [-1, 1]) { const x = s * 1.72; K.add(mesh(sweep([[0, 0], [0.9, 0.5], [1.7, 0.35], [1.6, -0.35], [0.8, -0.45], [0, 0]].map(([a, c]) => P(x + s * a, 7.6 + c, 0.32)), 0.17, { flat: 0.45 }), b)); K.add(mesh(sweep([[0, 0], [0.8, -0.9], [1.3, -1.9]].map(([a, c]) => P(x + s * a, 7.6 + c, 0.3)), 0.17, { flat: 0.35 }), b)); K.add(mesh(new T.SphereGeometry(0.27, 14, 10), b)).position.copy(P(x, 7.6, 0.36)); }
    },
  },
  { // 4 corduroys
    out: ['dots', ['#1f8f8a', '#ffe9b8'], 1.0], quilt: 'diamond', pipe: '#f7e8c8', stitch: '#ffe2a6', cloth: ['#bd5a22', '#8b3d12', '#e2935a'],
    play(g, R) { PRINT.solid(g, R, ['#cd6427']); band(g, -5, 8.4, 10, 9, '#b9531c', 1); band(g, 1.1, 8.25, 3.4, 0.3, '#8a3d12', 0.6); glow(g, -1.9, 14.6, 1.9, 'rgba(244,200,150,0.6)', 'rgba(244,200,150,0)'); },
    build(K) { K.buttons('#3b2414', '#ffe2a6'); K.stitch([[1.3, 8.62], [3.8, 8.62]], '#ffe2a6'); K.stitch([[1.3, 8.18], [3.8, 8.18]], '#ffe2a6'); const l = mesh(new T.BoxGeometry(2.6, 0.09, 1.5), mat.gloss('#8d5a2b', 0.55)); l.position.copy(P(0, 18.6, 0.47)); K.add(l); K.stitchRect(-1.15, 18.0, 1.15, 19.2, '#ffe2a6', 0.515); K.spool(5.5, 19.6, '#38cfc0'); },
  },
  { // 5 denim jacket
    out: ['bandana', ['#cf2f2d', '#fff4e4', '#2a1512'], 1.75], quilt: 'diamond', pipe: '#e08a2c', stitch: '#f0a03c', cloth: ['#3b5b94', '#b9cbe6', '#dfe8f5'],
    play(g, R) { PRINT.solid(g, R, ['#3a5a96']); for (const [x, y, r, a] of [[0, 3, 3, 0.35], [-2, 13, 3.4, 0.3], [2.8, 12, 2.2, 0.35], [3, 5, 1.6, 0.25]]) glow(g, x, y, r, `rgba(190,210,240,${a})`, 'rgba(190,210,240,0)'); for (const x of [-3.72, 3.72]) band(g, x - 0.03, 0, 0.06, 18, '#22386a', 0.7); glow(g, -1.7, 14.7, 1.4, 'rgba(225,235,250,0.65)', 'rgba(225,235,250,0)'); },
    build(K) {
      const c = '#f0a03c'; for (const [x0, x1, tab] of [[-3.15, -1.25, 1], [-0.35, 1.55, 0]]) {
        const m = plainCloth(K, '#466aab', 'denim'); K.add(mesh(sheet(16, 14, (u, v) => { const x = mix(x0, x1, u), e = Math.pow(Math.sin(u * Math.PI), 0.4), y = 6.72 + v * 2.2 + (v > 0.9 ? 0 : 0), h = 0.06 + e * mix(0.72, 0.18, Math.pow(v, 0.7)); return P(x, y + 0.12 * (1 - e) * (1 - v), h); }), m));
        const ph = (x, y) => { const u = clamp((x - x0) / (x1 - x0), 0, 1), v = clamp((y - 6.72) / 2.2, 0, 1), e = Math.pow(Math.sin(u * Math.PI), 0.4); return 0.09 + e * mix(0.72, 0.18, Math.pow(v, 0.7)); };
        for (const q of [[[x0 + 0.17, 7.0], [x0 + 0.17, 8.75]], [[x1 - 0.17, 7.0], [x1 - 0.17, 8.75]], [[x0 + 0.3, 8.72], [x1 - 0.25, 8.72]], [[x0 + 0.2, 6.92], [x1 - 0.1, 6.92]], [[x0 + 0.2, 7.12], [x1 - 0.1, 7.12]]]) K.add(stitches(along(q, 0.3), c, ph, 0.2));
        const dark = new T.Mesh(sheet(12, 1, (u, v) => P(mix(x0 + 0.1, x1 - 0.1, u), 6.75, v * Math.pow(Math.sin(u * Math.PI), 0.4) * 0.72 + 0.01)), new T.MeshBasicMaterial({ color: '#101c36', side: T.DoubleSide })); dark.position.z = -0.35; K.add(dark);
        if (tab) { const t = mesh(sheet(4, 6, (u, v) => P(x0 - 0.02 - v * 0.55, 7.5 + u * 0.55, 0.34 - v * 0.05 + 0.1 * Math.sin(v * 3))), plainCloth(K, '#e02a2a', 'satin')); K.add(t); }
      }
      K.stitch([[-3.7, 9.98], [2.2, 9.98]], c); K.stitch([[-3.7, 9.22], [2.2, 9.22]], c);
      const e = new T.Mesh(sheet(10, 1, (u, v) => P(-2.45 + u * 1.5, 10.02 + v * 0.3 * Math.sin(u * Math.PI), 0.02 + 0.3 * v)), new T.MeshBasicMaterial({ color: '#0e1830', side: T.DoubleSide })); K.add(e);
      for (const q of K.sim.circles) { const r = mesh(lathe([[0, 0], [q.r, 0], [q.r, 0.16], [q.r * 0.82, 0.3], [q.r * 0.4, 0.34], [q.r * 0.3, 0.26], [0, 0.26]], 24), mat.metal('#e59a5e', 0.28)); K.put(r, q); }
      K.spool(-5.6, 19.4, '#ffc62b'); K.pinAt(5.2, 18.6, '#fff');
    },
  },
  { // 6 sleeping bag
    out: ['leaves', ['#1f6b4a', '#4fa36e', '#cfe39a'], 1.45], quilt: 'clam', pipe: '#17325c', stitch: '#ffe6b0', cloth: ['#f47a20', '#ffd9b0', '#c94f0c'],
    play(g, R) { PRINT.solid(g, R, ['#f57d22']); for (let i = 0; i < 10; i++) { const y = i * 1.9; band(g, -5, y - 0.05, 10, 0.1, '#c9560d', 0.55); dash(g, [[-5, y], [5, y]], '#ffe0b2', 0.05, [0.2, 0.12]); } for (const x of [-1.9, 1.7]) glow(g, x, 4, 2.4, 'rgba(255,220,160,0.28)', 'rgba(255,220,160,0)'); },
    build(K) {
      const S = K.sim, W = 3.55, tape = plainCloth(K, '#17325c', 'canvas'), n = 34, tg = new T.BoxGeometry(0.12, 0.13, 0.27), tm = mat.metal('#f3d58a', 0.26);
      const lining = K.tex(256, 256, g => { g.scale(256 / 4, 256 / 4); PRINT.tartan(g, { x0: 0, y0: 0, x1: 4, y1: 4 }, ['#b8342f', '#1d2f55', '#f6e3b4', '#f6e3b4', '#ffffff'], 2); });
      const all = S.fx.zips.map(q => {
        const teeth = new T.InstancedMesh(tg, tm, n * 2); teeth.castShadow = true; teeth.frustumCulled = false; K.add(teeth);
        const strips = [0, 1].map(() => { const m = mesh(new T.PlaneGeometry(1, 1, n, 1), tape); m.frustumCulled = false; K.add(m); return m; });
        const gap = new T.Mesh(new T.PlaneGeometry(1, 1, n, 1), new T.MeshStandardMaterial({ map: lining, roughness: 0.9, color: '#a8a0a0', side: T.DoubleSide })); gap.frustumCulled = false; gap.receiveShadow = true; K.add(gap);
        const pull = new T.Group(), bm = mat.metal('#dfe5ec', 0.2); pull.add(mesh(lathe([[0, 0], [0.27, 0], [0.3, 0.06], [0.24, 0.22], [0, 0.26]], 20), bm)); pull.children[0].scale.set(1.25, 1.2, 0.95); const h = mesh(sweep(arc(0, 0, 0.3, 0, TAU - 0.01, 0.1).map(([x, y]) => V(x * 0.62, 0, y * 1.35)), 0.055, { closed: true }), bm); h.position.set(0, 0.36, 0.42); h.rotation.x = 0.35; pull.add(h); K.add(pull);
        return { q, teeth, strips, gap, pull };
      });
      const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), one = V(1, 1, 1), p = V(0, 0, 0);
      K.tick(() => { for (const { q, teeth, strips, gap, pull } of all) {
        const open = x => { const d = (x - q.x) * -q.side; return d <= 0 ? 0 : 0.62 * Math.sin(clamp(d / Math.max(0.6, W + q.x * q.side) , 0, 1) * Math.PI * 0.62) * smooth(0, 1.4, d + 0.2); };
        for (let i = 0; i <= n; i++) { const x = mix(-W, W, i / n), o = open(x);
          for (const s of [0, 1]) { const g = strips[s].geometry.attributes.position, d = s ? 1 : -1; g.setXYZ(i, x, 0.10, -(q.y + d * (o + 0.34))); g.setXYZ(i + n + 1, x, 0.12, -(q.y + d * (o + (o ? 0.02 : 0)))); g.needsUpdate = true;
            if (i < n) { const X = mix(-W, W, (i + 0.25 + s * 0.5) / n), O = open(X), a = (open(X + 0.05) - open(X - 0.05)) / 0.1 * d; E.set(0, a, 0); Q.setFromEuler(E); p.copy(P(X, q.y + d * (O + 0.03), 0.16)); M.compose(p, Q, one); teeth.setMatrixAt(i * 2 + s, M); } }
          const G = gap.geometry.attributes.position, U = gap.geometry.attributes.uv; G.setXYZ(i, x, 0.085, -(q.y - o)); G.setXYZ(i + n + 1, x, 0.085, -(q.y + o)); U.setXY(i, x / 2, (q.y - o) / 2); U.setXY(i + n + 1, x / 2, (q.y + o) / 2); G.needsUpdate = U.needsUpdate = true; }
        teeth.instanceMatrix.needsUpdate = true; pull.position.copy(P(q.x, q.y, 0.04)); pull.rotation.y = q.side > 0 ? 0 : Math.PI; pull.children[1].position.x = -0.0; pull.children[1].rotation.z = 0;
      } });
    },
  },
  { // 7 party dress
    out: ['roses', ['#ffdbe2', '#f07f9e', '#d64a74', '#7fb58c'], 1.9], quilt: 'clam', pipe: '#f0c25a', stitch: '#fff0c8', cloth: ['#0c9a68', '#aef0d0', '#056144'],
    play(g, R) { PRINT.solid(g, R, ['#0fa06d']); g.save(); g.translate(0, 11.6); for (let i = 0; i < 26; i++) { const a = -0.3 + i * 0.15; g.fillStyle = i & 1 ? 'rgba(180,255,220,0.13)' : 'rgba(0,50,35,0.16)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 7, a, a + 0.15); g.fill(); } g.restore(); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) band(g, s > 0 ? 1 + i * 0.36 : -4.3 + i * 0.36, 0, 0.18, 11.6, i & 1 ? '#0a7d55' : '#3cc592', 0.18); },
    build(K) {
      for (const q of K.sim.circles) { const r = q.r, g = new T.Group(); const st = mesh(lathe([[0, 0], [r * 1.0, 0], [r * 1.0, 0.12], [r * 0.7, 0.42], [0, 0.42]], 8).toNonIndexed(), new T.MeshStandardMaterial({ color: '#ffe3f2', roughness: 0.03, metalness: 0.35, envMapIntensity: 3, flatShading: true, emissive: '#ff9ccc', emissiveIntensity: 0.22 })); st.geometry.computeVertexNormals(); g.add(st); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const b = mesh(new T.SphereGeometry(0.07, 8, 6), mat.metal('#ffd877', 0.2)); b.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r); g.add(b); } K.put(g, q); }
      const n = 520, s = new T.InstancedMesh(new T.CylinderGeometry(0.085, 0.085, 0.012, 10), new T.MeshStandardMaterial({ color: '#7dffc4', metalness: 0.75, roughness: 0.16, envMapIntensity: 2.6, emissive: '#0a5a3a', emissiveIntensity: 0.6 }), n), r = rng(6), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(); let k = 0;
      while (k < n) { const a = r() * Math.PI, d = 1.35 + Math.pow(r(), 2.2) * 2.6, up = r() < 0.6, x = up ? Math.cos(a) * d : (r() < 0.5 ? -1 : 1) * d, y = up ? 11.6 + Math.sin(a) * d : 9.2 + r() * 2.4 - Math.pow(r(), 3) * 3; if (!K.sim.inside(x, y)) continue; E.set((r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7); Q.setFromEuler(E); M.compose(P(x, y, K.ground(x, y) + 0.02), Q, V(1, 1, 1)); s.setMatrixAt(k++, M); } K.add(s);
      const w = mesh(sweep(arc(0, 11.6, 0.55, 0, TAU - 0.02, 0.15).map(([x, y]) => P(x, y, 0.25)), 0.16, { closed: true, flat: 0.6 }), mat.metal('#ffd877', 0.25)); K.add(w); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = mesh(new T.IcosahedronGeometry(0.12, 0), mat.gloss('#ff5fa8', 0.05)); b.position.copy(P(Math.cos(a) * 0.55, 11.6 + Math.sin(a) * 0.55, 0.42)); K.add(b); }
    },
  },
  { // 8 flannel
    out: ['sprigs', ['#f7efdd', '#4d8b5a', '#d23c35'], 1.5], quilt: 'line', pipe: '#16243f', stitch: '#fff3d8', cloth: ['#c9302c', '#1b2745', '#f3d9a8'],
    play(g, R) { PRINT.tartan(g, R, ['#d23a33', '#1b2745', '#8f1b1e', '#ffe7ae', '#fff6e0'], 2.9); glow(g, 1.9, 14.5, 1.6, 'rgba(255,225,205,0.45)', 'rgba(255,225,205,0)'); },
    build(K) {
      K.buttons('#16243f', '#a9f0cb'); const S = K.sim, st = mat.metal('#e8edf3', 0.16), g = new T.Group();
      const plate = mesh(new T.BoxGeometry(6.4, 0.06, 4.4), mat.metal('#c9d0d8', 0.34)); plate.position.copy(P(0, 8.6, -0.02)); // the throat plate shows either side of the seam
      for (const s of [-1, 1]) { const p = mesh(new T.BoxGeometry(2.05, 0.1, 3.7), mat.metal('#ccd3db', 0.3)); p.position.copy(P(s * 2.72, 8.6, 0.46)); K.add(p); for (let i = 0; i < 4; i++) { const l = mesh(new T.BoxGeometry(1.3, 0.012, 0.045), mat.matte('#4a5058')); l.position.copy(P(s * 2.7, 7.6 + i * 0.6, 0.515)); K.add(l); } const c = mesh(new T.CylinderGeometry(0.16, 0.16, 0.05, 18), mat.metal('#eef2f6', 0.2)); c.position.copy(P(s * 3.4, 10.05, 0.52)); K.add(c); }
      for (const s of [-1, 1]) { const toe = mesh(sweep([[0.80, 7.38, 0.34], [0.78, 7.65, 0.17], [0.75, 8.6, 0.15], [0.72, 9.45, 0.17], [0.55, 9.75, 0.6], [0, 9.8, 0.98]].map(([x, y, h]) => P(s * x, y, h)), 0.19, { flat: 0.7, sides: 10 }), st); g.add(toe); }
      const br = mesh(new T.BoxGeometry(0.75, 0.32, 0.5), st); br.position.copy(P(0, 9.75, 1.05)); g.add(br); const sh = mesh(new T.CylinderGeometry(0.2, 0.2, 1.7, 14), st); sh.position.copy(P(0, 9.85, 1.95)); g.add(sh); K.add(g);
      const nd = new T.Group(), body = mesh(lathe([[0.0, 0], [0.05, 0.22], [0.075, 0.4], [0.075, 1.6], [0.13, 1.7], [0.13, 2.1], [0, 2.1]], 12), mat.metal('#f4f7fa', 0.12)); nd.add(body); const cl = mesh(new T.CylinderGeometry(0.26, 0.26, 0.6, 16), st); cl.position.y = 2.25; nd.add(cl); K.add(nd);
      const list = Array.from({ length: 14 }, (_, i) => [0, 8.6 + i * 0.4, Math.PI / 2]), line = stitches(list, '#a9f0cb', () => 0.0, 0.3, 1.3); K.add(line); let off = 0, last = S.t;
      K.tick(() => { nd.position.copy(P(0, 8.55, -0.35 + S.fx.needle * 1.35)); const dt = clamp(S.t - last, 0, 0.1); last = S.t; off = (off + S.zones[0].surf(S.t)[1] * dt) % 0.4; line.position.z = -off; });
      K.spool(5.3, 13.4, '#a9f0cb', 1.7); K.spool(-5.5, 3.2, '#16243f');
    },
  },
  { // 9 the good chair
    out: ['damask', ['#f4b08a', '#e98a63'], 3.0], quilt: 'none', pipe: '#0f4c52', stitch: null, cloth: ['#1c7c82', '#e9c56a', '#0d4448'],
    play(g, R) { PRINT.solid(g, R, ['#1d858b']); const S = 2.3; g.strokeStyle = 'rgba(4,40,44,0.5)'; g.lineWidth = 0.05; for (let j = -1; j < 5; j++) for (let i = -4; i < 5; i++) { const y = 4.2 + j * S, x = (i - (j & 1 ? 0.5 : 0)) * S * 0.5 * 2 / 2; void x; void y; } glow(g, 0.3, 13.3, 1.8, 'rgba(230,220,180,0.5)', 'rgba(230,220,180,0)'); },
    build(K) {
      const S = K.sim, spots = []; for (let x = -4; x <= 4; x += 0.1) for (let y = 3; y <= 12.8; y += 0.1) { const h = S.hole.height(x, y); if (h < -0.09 && h <= S.hole.height(x + 0.1, y) && h <= S.hole.height(x - 0.1, y) && h <= S.hole.height(x, y + 0.1) && h <= S.hole.height(x, y - 0.1) && S.inside(x, y) && !spots.some(s => Math.hypot(s[0] - x, s[1] - y) < 0.6)) spots.push([x, y]); }
      const bg = lathe([[0, 0.09], [0.1, 0.085], [0.2, 0.045], [0.24, 0], [0, 0]].reverse(), 18), bm = mat.gloss('#e9c56a', 0.45); for (const [x, y] of spots) { const b = mesh(bg, bm); b.position.copy(P(x, y, S.ground(x, y) - 0.01)); K.add(b); }
      const nails = along(offset(S.floors[0], 0.42, true), 0.52, true), nm = new T.InstancedMesh(new T.SphereGeometry(0.15, 12, 7, 0, TAU, 0, Math.PI / 2), mat.metal('#f0c566', 0.2), nails.length), M = new T.Matrix4(); nails.forEach(([x, y], i) => { M.makeTranslation(x, K.ground(x, y) + 0.02, -y); nm.setMatrixAt(i, M); }); nm.castShadow = true; K.add(nm);
      const head = catHead(K), paw = catPaw(K); K.add(head.group); K.add(paw.group); K.cat = head; head.group.position.copy(P(0.1, 18.5, 0)); let look = V(0, 0, 0), bl = 2;
      K.tick(dt => { const c = S.fx, b = S.b; look.lerp(P(b.x, b.y, b.h), 1 - Math.exp(-dt * 7)); bl -= dt; if (bl < -0.14) bl = 1.5 + Math.random() * 4; head.look(look, bl < 0 ? 1 : 0, c.state === 'wind' || c.state === 'swat' ? 1 : c.keen); head.crouch(c.state === 'wind' ? 0.2 : -c.keen * 0.4); head.tilt(Math.sin(S.t * 0.7) * 0.04 + (c.state === 'wind' ? 0.12 : 0)); paw.set(V(8.6, 1.6, -(c.paw.y + 2.2)), P(c.paw.x, c.paw.y, c.paw.h), c.state === 'wind' ? 1 : 0); });
    },
  },
  { // 10 velvet curtain
    out: ['damask', ['#f3dfae', '#e0bd6c'], 3.2], quilt: 'none', pipe: '#e8ab3a', stitch: '#ffd98a', cloth: ['#a3142f', '#4d0614', '#e8597a'], burn: true,
    play(g, R) {
      PRINT.solid(g, R, ['#b3163a']); const r = rng(77);
      for (const [y0, y1, s] of [[4.2, 7.4, -1], [7.4, 10.6, 1], [10.6, 13.2, -1]]) {
        const q = g.createLinearGradient(s > 0 ? -4 : 4, 0, s > 0 ? 4 : -4, 0); q.addColorStop(0, s > 0 ? '#e2466e' : '#7a0a26'); q.addColorStop(1, s > 0 ? '#ee6389' : '#8c0f2d'); g.fillStyle = q; g.fillRect(-4.2, y0, 8.4, y1 - y0);
        g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = -4 + r() * 8, y = y0 + 0.2 + r() * (y1 - y0 - 0.4), l = 0.5 + r() * 1.1; g.strokeStyle = s > 0 ? 'rgba(255,190,205,0.22)' : 'rgba(255,120,150,0.20)'; g.lineWidth = 0.05 + r() * 0.05; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * l * 0.5, y + 0.06, x + s * l, y - 0.02); g.stroke(); }
        g.strokeStyle = 'rgba(255,214,224,0.62)'; g.lineWidth = 0.13; for (let k = -3; k <= 3; k += 1.5) { const x = k, y = (y0 + y1) / 2; for (const o of [0, 0.32]) { g.beginPath(); g.moveTo(x + s * (o - 0.2), y - 0.42); g.quadraticCurveTo(x + s * (o + 0.18), y - 0.05, x + s * (o + 0.22), y); g.quadraticCurveTo(x + s * (o + 0.18), y + 0.05, x + s * (o - 0.2), y + 0.42); g.stroke(); } }
      }
    },
    build(K) {
      for (const q of K.sim.circles) K.put(tassel('#eab344'), q);
      const l = []; for (let i = 0; i < 60; i++) { const x = -5.9 + i * 0.2; l.push(sweep([[0, 0.55], [0.02, 0.3], [0, 0.05]].map(([a, h], k) => P(x + a, 18.3 - k * 0.42, h + 0.05)), 0.07, { sides: 5 })); } K.add(mesh(merge(l), mat.cord('#eab344'))); K.add(mesh(sweep([-6.2, -3, 0, 3, 6.2].map(x => P(x, 18.35, 0.6)), 0.24), mat.cord('#eab344')));
    },
  },
  { // 11 sampler
    out: ['ditsy', ['#c9b3ea', '#ffffff', '#ffe08a', '#7f5fb8', '#ff9ec0'], 1.25], quilt: 'diamond', pipe: '#8245cf', stitch: '#ffffff', cloth: ['#f0e4c9', '#cdbb93', '#8245cf'],
    play(g, R) {
      PRINT.solid(g, R, ['#f5ead1']); band(g, -1.6, 0, 3.2, 6.6, '#ffd23c'); g.fillStyle = '#2a2418'; for (let i = 0; i < 27; i++) { const y = 0.9 + i * 0.2, l = i % 5 === 0 ? 0.75 : 0.38; g.fillRect(-1.5, y, l, 0.035); g.fillRect(1.5 - l, y, l, 0.035); } g.save(); g.textAlign = 'center'; g.font = 'bold 0.62px "Helvetica Neue", Arial'; for (let i = 0; i < 5; i++) { g.save(); g.translate(0, 1.72 + i); g.scale(1, -1); g.fillText(String(i + 1), 0, 0); g.restore(); } g.restore();
      crossStitch(g, 'HOME IS', 0, 12.35, 0.19, '#c8385a'); crossStitch(g, 'WHERE THE', 0, 11.05, 0.165, '#c8385a');
      const o = []; for (let i = 0; i < 74; i++) { const a = i / 74 * TAU, r = 3.5 + 0.16 * Math.cos(a * 12); if (a > 0.5 && a < 1.25) continue; o.push([Math.cos(a) * r, 12.1 + Math.sin(a) * r]); } xs(g, o, 0.19, '#3f8f5a'); const f = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.26; if (a > 0.5 && a < 1.25) continue; f.push([Math.cos(a) * 3.06, 12.1 + Math.sin(a) * 3.06]); } for (const [x, y] of f) { xs(g, [[x - 0.19, y], [x + 0.19, y], [x, y + 0.19], [x, y - 0.19]], 0.19, '#e2587c'); xs(g, [[x, y]], 0.19, '#f2b32c'); }
      for (const [x, s] of [[-1.5, 1], [0.2, -1]]) { const b = ['..xx....', '.xxxx..x', 'xxxxxxxx', '..xxxxx.', '...x.x..']; const p = []; b.forEach((w, j) => [...w].forEach((q, i) => q === 'x' && p.push([x + s * (i - 4) * 0.15, (s > 0 ? 14.3 : 10.0) - j * 0.15]))); xs(g, p, 0.15, '#2f63d0'); }
    },
    zoneFabric: (x, y) => y < 6.4 && Math.abs(x) < 1.7 ? 'nylon' : null,
    build(K) {
      const w = wood('#edc48c', [10, 1]); for (const [r, h, t] of [[4.24, 0.42, 0.17], [4.55, 0.36, 0.14]]) K.add(mesh(sweep(arc(0, 12.1, r, 0, TAU - 0.05, 0.2).map(([x, y]) => P(x, y, h)), t, { closed: true, flat: 2.1, sides: 10, twist: 0.06 }), w));
      const b = mat.metal('#ecc66e', 0.22); for (const s of [-1, 1]) { const q = mesh(new T.BoxGeometry(0.22, 0.62, 0.62), b); q.position.copy(P(s * 0.32, 16.85, 0.42)); K.add(q); } const sc = mesh(new T.CylinderGeometry(0.1, 0.1, 1.7, 12), b); sc.rotation.z = Math.PI / 2; sc.position.copy(P(0.3, 16.95, 0.46)); K.add(sc); const kn = mesh(new T.CylinderGeometry(0.3, 0.3, 0.22, 14), b); kn.rotation.z = Math.PI / 2; kn.position.copy(P(1.2, 16.95, 0.46)); K.add(kn);
      const cl = mesh(sheet(30, 1, (u, v) => { const a = u * TAU; return P(Math.cos(a) * (4.1 + v * 0.1), 12.1 + Math.sin(a) * (4.1 + v * 0.1), v ? 0 : 0.5); }), plainCloth(K, '#e6d7b4', 'aida')); K.add(cl);
      const e = mesh(sheet(8, 1, (u, v) => P(mix(-1.55, 1.55, u), 6.3, v * 1.04)), plainCloth(K, '#d9a91c', 'nylon')); K.add(e); const st = mesh(new T.BoxGeometry(3.2, 0.24, 0.12), mat.metal('#e9edf2', 0.22)); st.position.copy(P(0, 6.33, 0.95)); K.add(st);
      const nd = mesh(sweep([[0.3, 15.4, 0.62], [1.4, 14.5, 0.66], [2.4, 13.9, 0.95]].map(([x, y, h]) => P(x, y, h)), 0.045, { taper: t => 1 - 0.4 * t }), mat.metal('#f2f5f8', 0.12)); K.add(nd); K.add(mesh(sweep(new T.CatmullRomCurve3([P(0.3, 15.4, 0.6), P(-0.6, 15.2, 0.56), P(-0.9, 14.5, 0.56), P(0.1, 14.3, 0.56), P(0.8, 15.0, 0.56), P(1.9, 14.9, 0.56)]).getPoints(40), 0.03, { sides: 4 }), mat.cord('#3f8f5a')));
    },
  },
  { // 12 tent
    out: ['leaves', ['#5aa84a', '#2f7d3a', '#b6da6a'], 1.35], quilt: 'clam', pipe: '#5a3a1c', stitch: '#5a3a1c', cloth: ['#e0ac52', '#8f6423', '#f7dfae'],
    play(g, R) { PRINT.solid(g, R, ['#e6b25a']); band(g, -5, 8.45, 10, 0.5, '#c98f33', 0.6); for (const x of [-1.4, 1.2]) band(g, x, 0, 0.07, 18, '#b67f2a', 0.6); { const q = g.createLinearGradient(0, 5.7, 0, 8.7); q.addColorStop(0, 'rgba(120,70,10,0)'); q.addColorStop(0.25, 'rgba(120,70,10,0.30)'); q.addColorStop(1, 'rgba(110,60,8,0.50)'); g.fillStyle = q; g.fillRect(-5, 5.7, 6.7, 3); g.fillRect(2.95, 5.7, 2, 3); const w = g.createLinearGradient(0, 8.7, 0, 11.7); w.addColorStop(0, 'rgba(255,248,220,0.55)'); w.addColorStop(1, 'rgba(255,248,220,0)'); g.fillStyle = w; g.fillRect(-5, 8.7, 6.7, 3); g.fillRect(2.95, 8.7, 2, 3); } glow(g, -1.5, 14.3, 1.5, 'rgba(255,240,205,0.6)', 'rgba(255,240,205,0)'); },
    build(K) {
      const S = K.sim, r = mat.cord('#f3e6c8'); const pole = mesh(new T.CylinderGeometry(0.09, 0.09, 5.6, 10), wood('#b87c42', [1, 4])); pole.rotation.z = Math.PI / 2; pole.position.copy(P(-1.35, 8.7, 1.6)); K.add(pole);
      for (const [x, y, X, Y] of [[-4.1, 8.7, -6.4, 7.0], [-4.1, 8.7, -6.2, 10.8], [1.2, 9.2, 1.4, 14.4], [1.3, 8.2, 2.35, 4.6], [-3.6, 9.2, -3.0, 12.6]]) { const a = P(x, y, x < -4 ? 1.55 : 1.4), b = P(X, Y, 0.3), m = []; for (let i = 0; i <= 10; i++) { const t = i / 10; m.push(V(mix(a.x, b.x, t), mix(a.y, b.y, t) - Math.sin(t * Math.PI) * 0.06, mix(a.z, b.z, t))); } K.add(mesh(sweep(m, 0.045, { sides: 5 }), r)); }
      const pg = x => { const g = mesh(lathe([[0, 0], [0.2, 0], [0.24, 0.5], [0.24, 0.62], [0.1, 0.7], [0, 0.7]].reverse(), 12), wood('#c98d4e')); g.rotation.x = -0.15; return g; }; for (const q of S.circles) K.put(pg(), q); for (const [x, y] of [[-6.4, 7], [-6.2, 10.8]]) K.at(pg(), x, y, 0.1);
      const flap = plainCloth(K, '#efc677', 'canvas'); for (const s of [-1, 1]) K.add(mesh(sheet(8, 4, (u, v) => P(2.33 + s * (0.55 + 0.3 * v + 0.05 * Math.sin(u * 9)), 7.2 + u * 0.7, 0.1 + 0.85 * v)), flap));
      const a = mat.gloss('#b5672a', 0.4), c = mat.cord('#6d431c'); for (const [x, y, q] of [[4.6, 16.2, 0.4], [5.3, 15.5, 1.8], [4.5, 15.1, 3.3]]) { const g = new T.Group(); g.add(mesh(lathe([[0, -0.36], [0.1, -0.3], [0.22, -0.05], [0.22, 0.14], [0, 0.14]], 16), a)); g.add(mesh(lathe([[0.27, 0.06], [0.28, 0.14], [0.2, 0.28], [0.05, 0.33], [0.04, 0.46], [0, 0.46]], 16), c)); g.rotation.set(1.35, q, 0.3); K.at(g, x, y, 0.42); }
    },
  },
  { // 13 sweater
    out: ['fairisle', ['#1d3a63', '#f5efe0', '#d8423a', '#7fc2c9'], 0.2], quilt: 'none', pipe: '#e9dcc0', stitch: null, cloth: ['#f2e9d4', '#cdbf9f', '#ffffff'],
    play(g, R) { PRINT.solid(g, R, ['#f4ebd7']); for (let x = -5; x < 5; x += 0.3) { band(g, x, 0.8, 0.11, 1.5, '#cbbd9c', 0.55); band(g, x, 15.6, 0.11, 1.2, '#cbbd9c', 0.35); } g.save(); g.globalCompositeOperation = 'destination-out'; for (const p of HOLES[12].pits) { g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = p.r * (1 + 0.07 * Math.sin(a * 5 + p.x) + 0.05 * Math.sin(a * 11)); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.fill(); } g.restore(); },
    build(K) {
      const S = K.sim; for (const q of S.pits) { K.pit(q.x, q.y, q.r); K.fray(q.x, q.y, q.r, ['#efe4ca', '#d9ccaa', '#fffaf0'], 24); }
      const wing = K.tex(128, 128, g => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#d9bd8b'; g.beginPath(); g.moveTo(4, 70); g.quadraticCurveTo(30, 10, 118, 6); g.quadraticCurveTo(124, 60, 92, 92); g.quadraticCurveTo(60, 124, 24, 104); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,80,40,.6)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(8, 72); g.quadraticCurveTo(50, 50 + i * 12, 112 - i * 9, 14 + i * 20); g.stroke(); } g.fillStyle = '#7c5228'; g.beginPath(); g.arc(78, 48, 10, 0, 7); g.fill(); g.fillStyle = '#f6e7c4'; g.beginPath(); g.arc(78, 48, 5, 0, 7); g.fill(); });
      const moths = [0, 1, 2].map(i => { const g = new T.Group(), m = new T.MeshStandardMaterial({ map: wing, alphaTest: 0.4, side: T.DoubleSide, roughness: 0.9 }), w = [-1, 1].map(s => { const h = new T.Group(), p = mesh(new T.PlaneGeometry(0.85, 0.85), m); p.rotation.x = -Math.PI / 2; p.position.set(s * 0.42, 0, 0.04); p.scale.x = s; h.add(p); g.add(h); return h; }); const b = mesh(new T.CapsuleGeometry(0.085, 0.36, 4, 10), mat.matte('#c6a672')); b.rotation.x = Math.PI / 2; g.add(b); K.add(g); return { g, w, i, x: 0, y: 8, z: 2, a: 0, sit: 0 }; }); const H = V(0, 0, 0);
      K.tick(dt => { const t = S.t, b = S.b; for (const m of moths) { const k = t * 0.5 + m.i * 2.1, rest = b.rest && m.i === 0; let X = Math.sin(k * 1.3 + m.i) * 3.4 + Math.sin(k * 3.1) * 0.8, Y = 9 + Math.cos(k * 0.9 + m.i * 2) * 5.5 + Math.sin(k * 4.3) * 0.5, Z = 1.9 + Math.sin(k * 5) * 0.4; if (rest) { X = b.x; Y = b.y; Z = b.h + b.r + 0.12; } const q = 1 - Math.exp(-dt * (rest ? 1.6 : 1.8)), ox = m.x, oy = m.y; m.x += (X - m.x) * q; m.y += (Y - m.y) * q; m.z += (Z - m.z) * q; const sit = rest && Math.hypot(m.x - b.x, m.y - b.y) < 0.12; m.sit += ((sit ? 1 : 0) - m.sit) * q; if (!sit && Math.hypot(m.x - ox, m.y - oy) > 1e-4) { const a = Math.atan2(-(m.x - ox), (m.y - oy)); m.a += Math.atan2(Math.sin(a - m.a), Math.cos(a - m.a)) * Math.min(1, dt * 5); } m.g.position.copy(P(m.x, m.y, m.z)); m.g.rotation.y = m.a; const f = mix(Math.sin(t * 34 + m.i * 2) * 0.95, 0.28 + 0.12 * Math.sin(t * 2), m.sit); m.w[0].rotation.z = -f; m.w[1].rotation.z = f; } });
      const kn = [[-6.4, 18.2, 2.8, 20.2], [-5.0, 20.6, 4.6, 17.9]]; for (const [x, y, X, Y] of kn) { K.add(mesh(sweep([P(x, y, 0.62), P(X, Y, 0.72)], 0.15), wood('#e9b978', [6, 1]))); K.at(mesh(new T.SphereGeometry(0.34, 16, 12), mat.gloss('#d8423a')), x, y, 0.62); }
    },
  },
  { // 14 halloween
    out: ['bats', ['#6b3fa8', '#24123f', '#ffd45e'], 2.1], quilt: 'none', pipe: '#1c1420', stitch: '#b9f03a', cloth: ['#ff8a1f', '#b45206', '#ffd09a'],
    play(g, R) {
      PRINT.solid(g, R, ['#ff8b22']); g.save(); g.translate(0, 8.7); g.strokeStyle = 'rgba(190,80,0,0.33)'; g.lineWidth = 0.3; for (const k of [-0.75, -0.4, 0.4, 0.75]) { g.beginPath(); g.ellipse(0, 0, 4.4 * Math.abs(k), 7.8, 0, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); } g.restore();
      g.fillStyle = '#1c1420'; fillPoly(g, [[-2.6, 11.4], [-0.9, 11.4], [-1.75, 13.0]]); fillPoly(g, [[2.6, 11.4], [0.9, 11.4], [1.75, 13.0]]); fillPoly(g, [[-0.42, 10.0], [0.42, 10.0], [0, 10.8]]);
      fillPoly(g, [[-3.0, 6.0], [-2.3, 5.5], [-1.9, 6.0], [-1.3, 5.2], [-0.75, 5.8], [0, 4.95], [0.75, 5.8], [1.3, 5.2], [1.9, 6.0], [2.3, 5.5], [3.0, 6.0], [2.4, 4.5], [1.6, 3.9], [1.1, 4.5], [0.4, 3.6], [-0.4, 3.6], [-1.1, 4.5], [-1.6, 3.9], [-2.4, 4.5]]);
    },
    build(K) {
      const S = K.sim, blk = plainCloth(K, '#1c1420', 'felt'); for (const w of S.walls.filter(w => w.kind === 'felt')) { const s = new T.Shape(w.pts.map(p => new T.Vector2(p[0], p[1]))), g = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.1, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); const m = mesh(g, blk); m.position.y = 0.02; K.add(m); }
      const st = plainCloth(K, '#3f8f3a', 'felt'); K.add(mesh(sweep([[0, 16.4], [0.1, 17.3], [0.6, 18.3]].map(([x, y]) => P(x, y, 0.35)), 0.55, { flat: 0.5, taper: t => 1 - 0.35 * t }), st)); K.add(mesh(sheet(8, 8, (u, v) => { const l = v, w = Math.sin(v * Math.PI) * 0.75; return P(-0.5 - l * 2.3, 17.1 + (u - 0.5) * 2 * w + l * 0.8, 0.45 + 0.15 * Math.sin(u * Math.PI)); }), st));
      const m = mat.metal('#e6ebf0', 0.14), hm = mat.gloss('#e2342f', 0.25), F = S.fx, L = F.L;
      const blade = s => { const g = new T.Group(), sh = new T.Shape(); sh.moveTo(-0.5, -0.34 * s); sh.lineTo(L * 0.55, -0.36 * s); sh.quadraticCurveTo(L * 0.86, -0.3 * s, L + 0.1, 0.02 * s); sh.lineTo(L * 0.5, 0.17 * s); sh.lineTo(-0.5, 0.2 * s); sh.closePath(); const e = new T.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }); e.rotateX(-Math.PI / 2); g.add(mesh(e, m)); const h = mesh(sweep(new T.CatmullRomCurve3([[-0.4, 0], [-1.3, 0.25 * s], [-2.0, 0.95 * s], [-3.2, 1.0 * s], [-3.6, 0.3 * s], [-2.9, -0.15 * s], [-1.9, 0.25 * s]].map(([x, y]) => P(x, y, 0.08)), true).getPoints(44), 0.21, { closed: true, flat: 0.8 }), hm); g.add(h); K.add(g); return g; };
      const a = blade(1), b = blade(-1), sc = mesh(lathe([[0, 0], [0.3, 0], [0.3, 0.1], [0.2, 0.17], [0, 0.17]].reverse(), 20), mat.metal('#ffd98a', 0.2)); K.at(sc, F.x, F.y, 0.58); K.tick(() => { a.position.copy(P(F.x, F.y, 0.3)); b.position.copy(P(F.x, F.y, 0.44)); a.rotation.y = F.th; b.rotation.y = -F.th; });
    },
  },
  { // 15 necktie
    out: ['pin', ['#eef3fa', '#7f9fd0'], 0.5], quilt: 'none', pipe: '#ffd97a', stitch: null, cloth: ['#1b2f63', '#c2273c', '#f2c14e'],
    play(g, R) { PRINT.solid(g, R, ['#1e3570']); g.save(); g.rotate(-0.72); for (let y = -14; y < 26; y += 1.7) { band(g, -30, y, 60, 0.5, '#c62a40'); band(g, -30, y + 0.6, 60, 0.11, '#f5c653'); band(g, -30, y - 0.21, 60, 0.11, '#f5c653'); } g.restore(); },
    build(K) {
      const hem = along(K.sim.floors[0], 0.16, true); K.add(mesh(sweep(hem.map(([x, y]) => P(x, y, 0.36)), 0.17, { closed: true, sides: 9 }), plainCloth(K, '#1a2d62', 'silk')));
      for (const [x, y] of [[-3.7, 4.6], [3.6, 12.2], [-3.9, 17.6], [3.9, 1.6]]) K.at(button(0.5, '#ffffff', '#7f9fd0'), x, y, K.ground(x, y));
      const y = 7.9, x = tieX(y), w = tieW(y) + 0.12, a = Math.atan((tieX(y + 0.01) - tieX(y - 0.01)) / 0.02), g = new T.Group(), gd = mat.metal('#f3cf74', 0.18); const bar = mesh(new T.BoxGeometry(w * 2 + 0.3, 0.1, 0.34), gd); bar.position.y = 1.22; g.add(bar); for (const s of [-1, 1]) { const p = mesh(new T.BoxGeometry(0.1, 0.95, 0.34), gd); p.position.set(s * (w + 0.1), 0.78, 0); g.add(p); } const j = mesh(new T.IcosahedronGeometry(0.15, 0), mat.gloss('#e9f4ff', 0.03)); j.position.set(0, 1.32, 0); g.add(j); g.rotation.y = -a; g.position.copy(P(x, y, 0)); K.add(g);
      const S = plainCloth(K, '#ffffff', 'cotton'); for (const s of [-1, 1]) K.add(mesh(sheet(10, 10, (u, v) => { const X = s * (1.5 + u * 4.2), Y = -0.6 - v * 3.2 - u * 1.6 + 1.2; return P(X, Y, 0.45 + 0.25 * Math.sin(u * Math.PI) + 0.1 * v); }), S));
    },
  },
  { // 16 sail
    out: ['waves', ['#1f74b8', '#e9f7ff', '#7cc6ee'], 1.05], quilt: 'none', pipe: '#1c4f96', stitch: '#1c4f96', cloth: ['#fbfcf8', '#c8d6e0', '#1c4f96'],
    play(g, R) { PRINT.solid(g, R, ['#fafbf5']); g.save(); g.transform(1, 0.12, 0, 1, 0, 0); band(g, -5, 6.0, 11, 0.4, '#dfe9ee'); band(g, -5, 10.4, 11, 0.4, '#dfe9ee'); band(g, -5, 7.6, 11, 0.55, '#e4412d'); band(g, -5, 8.4, 11, 0.22, '#1c4f96'); g.restore(); g.save(); g.translate(-2.2, 3.4); g.scale(1, -1); g.fillStyle = '#1c4f96'; g.font = 'bold 1.9px "Helvetica Neue", Arial'; g.textAlign = 'center'; g.fillText('K16', 0.35, 0.2); g.restore(); },
    build(K) {
      const S = K.sim, b = mat.metal('#f0ca72', 0.18); for (const q of S.circles) { const g = new T.Group(); g.add(mesh(lathe([[q.r * 0.5, 0.0], [q.r, 0.0], [q.r * 1.02, 0.14], [q.r * 0.82, 0.3], [q.r * 0.6, 0.24], [q.r * 0.5, 0.06]], 32), b)); const d = new T.Mesh(new T.CircleGeometry(q.r * 0.55, 20), new T.MeshBasicMaterial({ color: '#11395f' })); d.rotation.x = -Math.PI / 2; d.position.y = 0.05; g.add(d); K.put(g, q); }
      const rp = mat.cord('#f4ead2', 1); K.add(mesh(sweep(new T.CatmullRomCurve3([P(-6, 18.6, 0.35), P(-3, 18.0, 0.5), P(-1, 17.6, 0.55), P(1, 18.4, 0.45), P(3.2, 16.8, 0.45), P(4.4, 13.5, 0.45), P(5.4, 9.5, 0.45), P(6.6, 6.5, 0.4)]).getPoints(80), 0.2), rp));
      const tails = [[-3.4, 5.2, '#e4412d'], [2.6, 6.9, '#23a05a'], [-3.3, 11.6, '#e4412d'], [1.0, 13.9, '#23a05a']].map(([x, y, c]) => { const n = 14, m = mesh(new T.PlaneGeometry(1, 1, n, 1), plainCloth(K, c, 'nylon')); m.frustumCulled = false; K.add(m); const p = pin('#ffffff', 0.75, 0.1); K.at(p, x, y, K.ground(x, y)); return { x, y, m, n, k: 0 }; });
      K.tick(dt => { const w = S.hole.wind(S.t)[0] / 2.45; for (const q of tails) { q.k += dt * (3 + 13 * w); const g = q.m.geometry.attributes.position; let x = q.x, y = q.y, h = 0.72; const droop = 1.25 * (1 - w); for (let i = 0; i <= q.n; i++) { const t = i / q.n, a = Math.sin(t * 7 - q.k) * 0.55 * t * (0.25 + w); g.setXYZ(i, x, h + 0.10, -(y - 0.13)); g.setXYZ(i + q.n + 1, x, h - 0.10, -(y + 0.13)); const s = 0.17; x += Math.cos(a) * Math.cos(droop) * s; y += Math.sin(a) * s * 0.8; h = Math.max(0.12, h - Math.sin(droop) * s); } g.needsUpdate = true; q.m.geometry.computeVertexNormals(); } });
    },
  },
  { // 17 veil
    out: ['roses', ['#f9e4e6', '#f4b8c4', '#e88fa4', '#a9c9a4'], 1.8], quilt: 'clam', pipe: '#ffffff', stitch: '#ffffff', cloth: ['#ffffff', '#efe9ff', '#ffffff'], under: '#86b4e6',
    play(g, R) {
      PRINT.solid(g, R, ['#ffffff']); const S = HOLES[16], cut = f => { g.save(); g.globalCompositeOperation = 'destination-out'; f(); g.restore(); };
      // tulle first, then the flowers worked over it
      cut(() => { const s = 0.27; for (let j = 0, y = 0.9; y < 17.3; y += s * 0.86, j++) for (let x = -4; x < 4.1; x += s) { g.beginPath(); g.arc(x + (j & 1 ? s / 2 : 0), y, 0.093, 0, TAU); g.fill(); } });
      const petal = (x, y, a, l, w, c = '#ffffff') => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.3, w, l * 0.85, w, l, 0); g.bezierCurveTo(l * 0.85, -w, l * 0.3, -w, 0, 0); g.fill(); g.strokeStyle = '#aab6dd'; g.lineWidth = 0.035; g.stroke(); g.beginPath(); g.moveTo(l * 0.15, 0); g.lineTo(l * 0.8, 0); g.stroke(); g.restore(); };
      for (const p of S.pits) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; petal(p.x + Math.cos(a) * 0.40, p.y + Math.sin(a) * 0.40, a, 0.52, 0.17); } }
      for (let i = 0; i < 4; i++) for (const q of [-1, 1]) for (const [a, l] of [[0.5, 0.75], [1.2, 0.62], [-0.2, 0.62], [1.9, 0.45]]) petal(q * 3.7, 2.4 + i * 3.6, q > 0 ? Math.PI - a : a, l, 0.15);
      for (let i = 0; i < 9; i++) petal(-3.2 + i * 0.8, 1.05, Math.PI / 2, 0.62, 0.2);
      for (let i = 0; i < 16; i++) petal(Math.cos(i / 16 * TAU) * 0.62, 14.7 + Math.sin(i / 16 * TAU) * 0.62, i / 16 * TAU, 1.0, 0.19, i & 1 ? '#ffffff' : '#eef0fb'); for (let i = 0; i < 16; i++) petal(Math.cos(i / 16 * TAU + 0.2) * 0.5, 14.7 + Math.sin(i / 16 * TAU + 0.2) * 0.5, i / 16 * TAU + 0.2, 0.55, 0.13);
      cut(() => { for (const p of S.pits) { g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); } });
    },
    build(K) {
      const pearls = along(offset(K.sim.floors[0], 0.5, true), 0.5, true), pm = new T.InstancedMesh(new T.SphereGeometry(0.15, 14, 10), new T.MeshStandardMaterial({ color: '#fff8f0', roughness: 0.18, envMapIntensity: 1.5 }), pearls.length), M = new T.Matrix4(); pearls.forEach(([x, y], i) => { M.makeTranslation(x, K.ground(x, y) + 0.1, -y); pm.setMatrixAt(i, M); }); pm.castShadow = true; K.add(pm);
      const r = []; for (const p of K.sim.pits) r.push(sweep(arc(p.x, p.y, p.r + 0.055, 0, TAU - 0.02, 0.12).map(([x, y]) => P(x, y, 0.03)), 0.06, { closed: true, sides: 6 })); K.add(mesh(merge(r), mat.cord('#ffffff')));
    },
  },
  { // 18 the last square
    out: ['dots', ['#fff3d6', '#f2b8a0'], 1.0], quilt: 'diamond', pipe: '#b8443a', stitch: '#ffffff', cloth: ['#f3e3c2', '#d8322f', '#2f63d0'],
    play(g, R) {
      PRINT.solid(g, R, ['#f7ecd2']); const clip = (x0, y0, x1, y1, f) => { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); f({ x0, y0, x1, y1 }); g.restore(); };
      const strips = [['#ffd74f', 'gingham'], ['#82aad8', 'solid'], ['#f6eddb', 'towel'], ['#ff8b22', 'solid'], ['#c9b3ea', 'ditsy'], ['#e6b25a', 'solid'], ['#58b7b4', 'ditsy'], ['#cf2f2d', 'bandana'], ['#1e3570', 'tie'], ['#fafbf5', 'sail'], ['#1d858b', 'solid'], ['#ffdbe2', 'roses']];
      const draw = (k, R2) => { const [c, t] = strips[k % strips.length]; if (t === 'gingham') PRINT.gingham(g, R2, ['#fffaf0', '#ffc21c'], 0.3); else if (t === 'ditsy') PRINT.ditsy(g, R2, [c, '#fff', '#ffe08a', '#3a7f7c', '#e9573f'], 0.95); else if (t === 'bandana') PRINT.bandana(g, R2, ['#cf2f2d', '#fff4e4', '#2a1512'], 1.2); else if (t === 'roses') PRINT.roses(g, R2, ['#ffdbe2', '#f07f9e', '#d64a74', '#7fb58c'], 1.2); else if (t === 'towel') { PRINT.solid(g, R2, [c]); band(g, R2.x0, (R2.y0 + R2.y1) / 2 - 0.12, 20, 0.24, '#d2372f'); } else if (t === 'tie') { PRINT.solid(g, R2, [c]); g.save(); g.rotate(-0.72); for (let y = -14; y < 26; y += 1.1) { band(g, -30, y, 60, 0.32, '#c62a40'); band(g, -30, y + 0.4, 60, 0.08, '#f5c653'); } g.restore(); } else if (t === 'sail') PRINT.stripes(g, R2, [c, '#1c4f96'], 0.16, true); else PRINT.solid(g, R2, [c]); };
      let x0 = -2.9, x1 = 2.9, y0 = 2.45, y1 = 15.55, k = 0; const w = 0.72; for (let i = 0; i < 3; i++) { for (const s of [[x0, y0, x1, y0 + w], [x1 - w, y0 + w, x1, y1], [x0, y1 - w, x1 - w, y1], [x0, y0 + w, x0 + w, y1 - w]]) { clip(...s, R2 => draw(k, R2)); g.strokeStyle = 'rgba(60,30,20,0.35)'; g.lineWidth = 0.05; g.strokeRect(s[0], s[1], s[2] - s[0], s[3] - s[1]); k++; } x0 += w; x1 -= w; y0 += w; y1 -= w; } clip(x0, y0, x1, y1, () => PRINT.solid(g, { x0, y0, x1, y1 }, ['#d8423a']));
      clip(-4.6, 0.7, 4.6, 2.45, q => PRINT.tartan(g, q, ['#d23a33', '#1b2745', '#8f1b1e', '#ffe7ae', '#fff6e0'], 1.9)); clip(2.9, 2.45, 4.6, 15.55, q => PRINT.solid(g, q, ['#3a5a96'])); clip(-4.6, 15.55, 4.6, 17.3, q => PRINT.solid(g, q, ['#cd6427'])); clip(-4.6, 2.45, -2.9, 15.55, q => PRINT.solid(g, q, ['#0fa06d']));
    },
    build(K) {
      const cat = catNap(K); K.add(cat.group); K.cat = cat; const S = K.sim; K.tick(dt => cat.update(dt, S)); K.spool(-5.8, 19.3, '#d8322f'); K.spool(-4.6, 20.2, '#2f63d0', 1.2); K.spool(5.6, 19.7, '#ffc62b'); K.thimble(4.2, 18.9);
    },
  },
];
