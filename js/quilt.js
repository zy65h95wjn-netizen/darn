// Darn: the whole quilt. It is the title, the menu, the scorecard and the ending.
import * as T from './three.module.min.js';
import { clamp, smooth, mix, rng } from './sim.js';
import { HOLES, CATNAP } from './holes.js';
import { REGION, PRINT, clothMaterial, layerOf, shared } from './fabric.js';
import { P, mat, mesh, sweep, stitches, along, yarnBall, RAINBOW, col, floorboards } from './kit.js';
import { catNap } from './cat.js';

const TAU = Math.PI * 2, PX = 72;
// which square of each patch goes on the quilt
export const CROPS = HOLES.map((h, i) => { const s = 8.6, y = { 7: 6.4, 9: 11.2, 11: 12.1, 18: 10.1, 17: 12.2 }[i + 1] ?? h.cup[1] - 1.0; return { x: i === 14 ? 0.1 : 0, y: Math.min(y, 13.2), s }; });
const A = 4.2, G = 0.46, X0 = -(3 * A + 2 * G) / 2, Y1 = 22.6;
export const patchAt = i => ({ x: X0 + (i % 3) * (A + G) + A / 2, y: Y1 - Math.floor(i / 3) * (A + G) - A / 2, s: A });
const SPAN = { x0: X0 - G, x1: -X0 + G, y1: Y1 + G, y0: Y1 - 6 * A - 5 * G - G };
const toPatch = (i, x, y) => { const p = patchAt(i), c = CROPS[i], k = p.s / c.s; return [p.x + (x - c.x) * k, p.y + (y - c.y) * k]; };

const WORD = [[1.0, 0.86], [0.56, 1.03], [0.13, 0.74], [0.09, 0.28], [0.43, 0.0], [0.86, 0.22], [1.04, 0.80], [1.11, 1.55], [1.13, 2.18], [1.03, 2.2], [1.01, 1.4], [1.03, 0.5], [1.16, 0.08], [1.42, 0.04], [1.66, 0.26], [1.86, 0.70], [2.18, 0.99], [2.42, 0.90], [2.14, 1.04], [1.78, 0.86], [1.66, 0.42], [1.82, 0.05], [2.16, 0.08], [2.40, 0.46], [2.50, 0.94], [2.47, 0.45], [2.56, 0.07], [2.80, 0.05], [3.04, 0.42], [3.18, 0.98], [3.24, 1.16], [3.34, 0.98], [3.56, 0.93], [3.72, 0.90], [3.72, 0.62], [3.70, 0.28], [3.84, 0.04], [4.08, 0.12], [4.28, 0.58], [4.38, 0.98], [4.42, 0.55], [4.42, 0.06], [4.46, 0.45], [4.68, 0.88], [4.95, 1.0], [5.10, 0.78], [5.12, 0.36], [5.22, 0.04], [5.46, 0.0], [5.70, 0.16], [5.95, 0.20]];

export class Quilt {
  constructor(atlas, save, opt = {}) {
    this.root = new T.Group(); this.t = 0; this.low = opt.low; this.canvas = document.createElement('canvas'); this.canvas.width = REGION.w * PX; this.canvas.height = REGION.h * PX; this.atlas = atlas; this.trash = [];
    this.tex = new T.CanvasTexture(this.canvas); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 8; this.trash.push(this.tex);
    this.build(); this.paint(save);
    this.word(); this.cat = catNap({ low: true }); const k = A / CROPS[17].s, c = toPatch(17, CATNAP.x, CATNAP.y); this.cat.group.scale.setScalar(k * 1.02); this.cat.group.position.copy(P(c[0], c[1], 0.30)); this.root.add(this.cat.group); this.fx = { fx: { breath: 0, tail: 0, annoyed: 0 }, t: 0 };
  }
  inPatch(x, y) { for (let i = 0; i < 18; i++) { const p = patchAt(i); if (Math.abs(x - p.x) < A / 2 && Math.abs(y - p.y) < A / 2) return i; } return -1; }
  height(x, y) {
    const S = SPAN, dx = Math.min(x - S.x0, S.x1 - x), dy = Math.min(y - S.y0, S.y1 - y), e = Math.min(dx, dy); if (e < 0) return -0.5; const cell = A + G, u = (((x - X0 + G / 2) % cell) + cell) % cell - G / 2, v = (((Y1 - y + G / 2) % cell) + cell) % cell - G / 2;
    const inX = u / A, inY = v / A; let h = 0.10; if (inX > 0 && inX < 1 && inY > 0 && inY < 1) h += 0.34 * Math.pow(Math.min(1, 16 * inX * (1 - inX) * inY * (1 - inY) * 1.5), 0.45); return (h + 0.06 * Math.sin(x * 0.5 + 1) * Math.sin(y * 0.33)) * smooth(0, 0.35, e) - 0.02;
  }
  build() {
    const st = 0.13, nx = Math.round((SPAN.x1 - SPAN.x0 + 0.3) / st), ny = Math.round((SPAN.y1 - SPAN.y0 + 0.3) / st), g = new T.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = SPAN.x0 - 0.15 + (p.getX(i) + 0.5) * (SPAN.x1 - SPAN.x0 + 0.3), y = SPAN.y0 - 0.15 + (p.getY(i) + 0.5) * (SPAN.y1 - SPAN.y0 + 0.3); p.setXYZ(i, x, this.height(x, y), -y); } g.computeVertexNormals();
    const s = new T.DataTexture(new Uint8Array([layerOf('cotton'), 0, 0, 255]), 1, 1); s.needsUpdate = true; const m = mesh(g, clothMaterial({ macro: this.tex, splat: s, cup: [99, 99], holeEdge: 0.1 })); this.root.add(m); this.mesh = m; this.trash.push(s);
    // floorboards
    this.root.add(floorboards(this.trash, -0.12));
    const run = []; for (const o of [0.2]) run.push(...along([[SPAN.x0 + o, SPAN.y0 + o], [SPAN.x1 - o, SPAN.y0 + o], [SPAN.x1 - o, SPAN.y1 - o], [SPAN.x0 + o, SPAN.y1 - o]], 0.42, true)); this.root.add(stitches(run, '#fff6e0', (a, b) => this.height(a, b)));
  }
  paint(save) {
    const g = this.canvas.getContext('2d'); g.setTransform(PX, 0, 0, -PX, -REGION.x0 * PX, (REGION.y0 + REGION.h) * PX); const R = { x0: REGION.x0, y0: REGION.y0, x1: 10, y1: 25 }; PRINT.dots(g, R, ['#c93a3a', '#ffe9c4'], 0.62);
    g.fillStyle = '#fff3d6'; g.fillRect(SPAN.x0 + 0.02, SPAN.y0, 0.40, 40); g.fillRect(SPAN.x1 - 0.42, SPAN.y0, 0.40, 40); g.fillRect(SPAN.x0, SPAN.y0 + 0.02, 40, 0.40); g.fillRect(SPAN.x0, SPAN.y1 - 0.42, 40, 0.40);
    for (let i = 0; i < 18; i++) {
      const p = patchAt(i), x = p.x - A / 2, y = p.y - A / 2, S = this.atlas.width / 3; g.save(); g.translate(x, y + A); g.scale(1, -1); g.drawImage(this.atlas, (i % 3) * S, Math.floor(i / 3) * S, S, S, 0, 0, A, A); g.restore();
      g.save(); g.beginPath(); g.rect(x, y, A, A); g.clip(); const h = HOLES[i], sc = save.score[i], c = h.yarn === 'all' ? null : h.yarn, tr = save.trail[i];
      if (sc && tr && tr.length > 3) { g.lineCap = g.lineJoin = 'round'; for (const [w, k, a] of [[0.13, 'rgba(20,8,16,0.35)', 0], [0.095, null, 1]]) { let pen = false, n = 0; g.lineWidth = w; g.strokeStyle = k || c || RAINBOW[0]; g.beginPath(); for (let j = 0; j < tr.length; j += 2) { if (tr[j] === null) { pen = false; continue; } const [X, Y] = toPatch(i, tr[j] / 10, tr[j + 1] / 10); pen ? g.lineTo(X + (a ? 0 : 0.02), Y - (a ? 0 : 0.03)) : g.moveTo(X, Y); pen = true; if (a && !c && ++n % 6 === 0) { g.stroke(); g.beginPath(); g.moveTo(X, Y); g.strokeStyle = RAINBOW[(n / 6) % RAINBOW.length]; } } g.stroke(); } }
      if (sc) { const [X, Y] = toPatch(i, h.cup[0], h.cup[1]), r = 0.36, n = 7, s = 2 * r / n; g.fillStyle = 'rgba(20,8,16,0.4)'; g.beginPath(); g.arc(X + 0.02, Y - 0.03, r + 0.05, 0, TAU); g.fill(); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const u = -r + (a + 0.5) * s, v = -r + (b + 0.5) * s; if (Math.hypot(u, v) > r + 0.03) continue; const cc = col(save.ace[i] ? '#f6c445' : c || RAINBOW[(a + b) % 8]); if ((a + b) & 1) cc.multiplyScalar(0.72); g.fillStyle = '#' + cc.getHexString(); const wd = (a + b) & 1; g.beginPath(); g.roundRect(X + u - s * (wd ? 0.36 : 0.56), Y + v - s * (wd ? 0.56 : 0.36), s * (wd ? 0.72 : 1.12), s * (wd ? 1.12 : 0.72), s * 0.3); g.fill(); } }
      g.restore();
      // a little woven tag with the number, then the score
      g.save(); g.translate(x + 0.14, y + A - 0.14); g.scale(1, -1); g.fillStyle = '#fffaf0'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 6; g.scale(1.22, 1.22); g.fillRect(0, 0, sc ? 1.40 : 0.78, 0.66); g.shadowBlur = 0; g.fillStyle = '#2a1a26'; g.font = 'bold 0.48px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(i + 1, 0.39, 0.35); if (sc) { const d = sc - h.par; g.fillStyle = save.ace[i] ? '#c98a00' : d < 0 ? '#1f8a4c' : d === 0 ? '#2f63d0' : '#c8322c'; g.fillRect(0.76, 0.06, 0.58, 0.54); g.fillStyle = '#fff'; g.fillText(sc, 1.05, 0.35); } g.restore();
    }
    this.tex.needsUpdate = true;
  }
  word() {
    const k = 2.0, ox = -6.55, oy = 24.6, c = new T.CatmullRomCurve3(WORD.map(([x, y], i) => P(ox + x * k, oy + y * k * 1.02, 0.17 + i * 0.006)), false, 'centripetal'); this.curve = c; const g = sweep(c.getSpacedPoints(420), 0.24, { sides: 9, twist: 1.2 }); this.wordMesh = mesh(g, mat.cord('#e23a34')); this.wordTotal = g.index.count; this.root.add(this.wordMesh); this.ball = yarnBall('#e23a34'); this.ball.scale.setScalar(0.62); this.root.add(this.ball); this.write(1);
  }
  write(t) { this.wordMesh.geometry.setDrawRange(0, t >= 1 ? this.wordTotal : Math.floor(this.wordTotal * t / 54) * 54); const p = this.curve.getPointAt(clamp(t, 0, 1)); const q = this.ball.position; if (this.last !== undefined) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d > 1e-4) this.ball.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(dz / d, 0, -dx / d), d / 0.62)); } q.set(p.x + (t >= 1 ? 0.25 : 0), 0.52, p.z); this.last = t; }
  sync(dt) { this.t += dt; this.fx.t = this.t; this.fx.fx.breath = Math.sin(this.t * 1.5); this.fx.fx.tail = smooth(-0.2, 0.95, Math.sin(this.t * 1.35)) * 0.7; this.cat.update(dt, this.fx); shared.uBall.value.set(99, 99, 0.3, 9); }
  pick(ray) { const o = ray.ray.origin, d = ray.ray.direction, t = (0.25 - o.y) / d.y; return this.inPatch(o.x + d.x * t, -(o.z + d.z * t)); }
  dispose() { this.root.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }); if (o.isInstancedMesh) o.dispose(); }); this.trash.forEach(t => t.dispose()); }
}
export const QSPAN = SPAN;
