// Darn: puts one patch together. Floor, walls, hole, ball, yarn, props.
import * as T from './three.module.min.js';
import { Sim, CUP_R, clamp, smooth, mix, inPoly, rng } from './sim.js';
import { HOLES } from './holes.js';
import { REGION, PRINT, clothMaterial, layerOf, shared } from './fabric.js';
import { LOOKS } from './looks.js';
import * as kit from './kit.js';
const { P, mat, mesh, sweep, along, offset, stitches, button, spool, pin, lathe, wood, yarnBall, Trail, darnMesh, fray, pit, col } = kit;

const TAU = Math.PI * 2, PX = 72;
const canvas = document.createElement('canvas'); canvas.width = REGION.w * PX; canvas.height = REGION.h * PX;

export class Stage {
  constructor(i, opt = {}) {
    const hole = this.hole = HOLES[i], look = this.look = LOOKS[i]; this.low = opt.low;
    this.sim = new Sim(hole, 1 + Math.floor(Math.random() * 1e6)); this.root = new T.Group(); this.ticks = []; this.bumps = []; this.trash = []; this.t = 0;
    this.ground = this.makeGround();
    const K = this.K = this.kit();
    this.paint(); this.floor(); this.edges(); this.cup();
    look.build(K);
    const c = hole.yarn; this.ball = yarnBall(c); this.root.add(this.ball); this.spin = new T.Quaternion(); this.trail = new Trail(c, this.ground); this.root.add(this.trail.mesh);
    this.root.add(kit.floorboards(this.trash, -1.0)); if (look.under) { const u = new T.Mesh(new T.PlaneGeometry(REGION.w - 1, REGION.h - 1), new T.MeshStandardMaterial({ color: look.under, roughness: 1 })); u.rotation.x = -Math.PI / 2; u.position.set(0, -0.5, -(REGION.y0 + REGION.h / 2)); u.receiveShadow = true; this.root.add(u); }
    this.marks = []; this.sync(0);
  }

  // ---------------------------------------------------------- the shape of the cloth, padding included
  makeGround() {
    const S = this.sim, q = this.look.quilt, segs = [];
    for (const f of S.floors) for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; segs.push([a[0], a[1], b[0] - a[0], b[1] - a[1]]); }
    const far = (x, y) => { let m = 1e9; for (const s of segs) { const l = s[2] * s[2] + s[3] * s[3] || 1e-9, t = clamp(((x - s[0]) * s[2] + (y - s[1]) * s[3]) / l, 0, 1), dx = x - s[0] - s[2] * t, dy = y - s[1] - s[3] * t, d = dx * dx + dy * dy; if (d < m) m = d; } return Math.sqrt(m); };
    this.far = far;
    const pad = (x, y) => q === 'diamond' ? Math.pow(Math.abs(Math.sin((x + y) * Math.PI / 2.6) * Math.sin((x - y) * Math.PI / 2.6)), 0.42) : q === 'line' ? Math.pow(Math.abs(Math.sin((x * 0.7 + y) * Math.PI / 1.7)), 0.5) : q === 'clam' ? (() => { const s = 2.2, j = Math.floor(y / (s / 2)); let m = 0; for (let k = 0; k <= 1; k++) { const jj = j - k, cy = jj * s / 2, cx = (Math.round(x / s - (jj & 1 ? 0.5 : 0)) + (jj & 1 ? 0.5 : 0)) * s, d = Math.hypot(x - cx, y - cy) / (s / 2); if (d < 1) { m = Math.pow(1 - d * d, 0.4); break; } } return m; })() : 0.75 + 0.15 * Math.sin(x * 1.1 + 1) * Math.sin(y * 0.8);
    return (x, y, t = 0) => { if (S.inside(x, y)) return S.ground(x, y, t); const d = far(x, y), base = this.hole.noEdge ? 0 : 0; return base + 0.42 * smooth(0.12, 1.15, d) * (0.3 + 0.7 * pad(x, y)); };
  }

  // ---------------------------------------------------------- paint
  paint() {
    const S = this.sim, L = this.look, g = canvas.getContext('2d'), R = { x0: REGION.x0, y0: REGION.y0, x1: REGION.x0 + REGION.w, y1: REGION.y0 + REGION.h };
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(PX, 0, 0, -PX, -REGION.x0 * PX, (REGION.y0 + REGION.h) * PX);
    const trace = f => { g.moveTo(f[0][0], f[0][1]); for (let i = 1; i < f.length; i++) g.lineTo(f[i][0], f[i][1]); g.closePath(); };
    PRINT[L.out[0]](g, R, L.out[1], L.out[2]);
    // quilting lines sewn through the padding
    g.save(); g.lineCap = 'round'; g.setLineDash([0.17, 0.11]); g.lineWidth = 0.05; g.strokeStyle = 'rgba(255,255,255,0.75)';
    if (L.quilt === 'diamond') for (let k = -40; k < 50; k++) for (const s of [1, -1]) { g.beginPath(); g.moveTo(R.x0, k * 2.6 - s * R.x0); g.lineTo(R.x1, k * 2.6 - s * R.x1); g.stroke(); }
    if (L.quilt === 'line') for (let k = -20; k < 40; k++) { g.beginPath(); g.moveTo(R.x0, k * 1.7 - 0.7 * R.x0); g.lineTo(R.x1, k * 1.7 - 0.7 * R.x1); g.stroke(); }
    if (L.quilt === 'clam') { const s = 2.2; for (let j = -6; j < 26; j++) for (let i = -6; i < 7; i++) { g.beginPath(); g.arc((i + (j & 1 ? 0.5 : 0)) * s, j * s / 2, s / 2, 0.04, Math.PI - 0.04); g.stroke(); } }
    g.restore();
    // shade where the padding dips to the edge
    g.save(); g.lineJoin = 'round'; for (const [w, a] of [[1.7, 0.10], [1.1, 0.12], [0.7, 0.16]]) { g.lineWidth = w; g.strokeStyle = `rgba(20,8,20,${a})`; g.beginPath(); S.floors.forEach(trace); g.stroke(); } g.restore();
    g.save(); g.beginPath(); S.floors.forEach(trace); g.clip(); L.play(g, R);
    g.globalCompositeOperation = 'source-atop';
    g.lineJoin = 'round'; for (const w of S.walls) for (const [k, a] of [[1.15, 0.07], [0.75, 0.10], [0.5, 0.12]]) { g.lineWidth = w.r * 2 + k * 0.8; g.strokeStyle = `rgba(20,8,20,${a})`; g.beginPath(); w.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (w.closed) g.closePath(); g.stroke(); }
    // the years around the hole
    const [cx, cy] = this.hole.cup, r = rng(this.hole.n * 7);
    if (L.burn) { for (const [d, c] of [[1.5, 'rgba(70,30,10,0.55)'], [1.05, 'rgba(35,14,6,0.9)'], [0.8, 'rgba(12,5,3,1)']]) { const q = g.createRadialGradient(cx, cy, 0.3, cx, cy, d); q.addColorStop(0, c); q.addColorStop(1, 'rgba(60,25,10,0)'); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, d, 0, TAU); g.fill(); } }
    else if (!L.under) { g.strokeStyle = L.cloth[1]; g.lineCap = 'round'; for (let i = 0; i < 70; i++) { const a = r() * TAU, d = CUP_R + r() * 0.42, l = 0.08 + r() * 0.24; g.globalAlpha = 0.25 + r() * 0.4; g.lineWidth = 0.02 + r() * 0.025; g.beginPath(); g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.lineTo(cx + Math.cos(a) * (d + l), cy + Math.sin(a) * (d + l)); g.stroke(); } g.globalAlpha = 1; }
    g.restore(); g.globalCompositeOperation = 'source-over';
    const m = this.macro = new T.CanvasTexture(canvas); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 8; m.wrapS = m.wrapT = T.ClampToEdgeWrapping; m.generateMipmaps = true; m.minFilter = T.LinearMipmapLinearFilter; this.trash.push(m);
    // which weave goes where
    const N = 12, w = REGION.w * N, h = REGION.h * N, d = new Uint8Array(w * h * 4), out = layerOf('cotton'), base = layerOf(this.hole.fabric);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = REGION.x0 + (i + 0.5) / N, y = REGION.y0 + (j + 0.5) / N, k = (j * w + i) * 4; let id = out, a = 0; if (S.inside(x, y)) { const z = S.zoneAt(x, y), z2 = L.zoneFabric && L.zoneFabric(x, y); id = z2 ? layerOf(z2) : z && z.fabric ? layerOf(z.fabric) : base; a = id === layerOf('corduroy') ? (z && z.grain !== undefined ? z.grain : this.hole.grain || 0) : 0; } d[k] = id; d[k + 1] = Math.round(((a / TAU) % 1 + 1) % 1 * 255); d[k + 3] = 255; }
    const s = this.splat = new T.DataTexture(d, w, h); s.needsUpdate = true; this.trash.push(s);
  }

  // ---------------------------------------------------------- cloth
  floor() {
    const st = this.hole.moving ? 0.2 : this.low ? 0.17 : 0.13, nx = Math.round(REGION.w / st), ny = Math.round(REGION.h / st), g = new T.BufferGeometry(), n = (nx + 1) * (ny + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(nx * ny * 6);
    let k = 0; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { pos[k * 3] = REGION.x0 + i * st; pos[k * 3 + 2] = -(REGION.y0 + j * st); }
    k = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx[k++] = a; idx[k++] = a + 1; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b + 1; idx[k++] = b; }
    const W = nx + 1, H = new Float32Array(n); this.inner = [];
    for (let i = 0; i < n; i++) { const x = pos[i * 3], y = -pos[i * 3 + 2]; H[i] = this.ground(x, y); if (this.hole.moving && this.sim.inside(x, y)) this.inner.push(i); }
    const shape = list => { for (const i of list) pos[i * 3 + 1] = H[i]; for (const i of list) { const c = i % W, r = (i / W) | 0, l = H[r * W + Math.max(0, c - 1)], q = H[r * W + Math.min(nx, c + 1)], d = H[Math.max(0, r - 1) * W + c], u = H[Math.min(ny, r + 1) * W + c], a = (l - q) / (2 * st), b = (u - d) / (2 * st), m = 1 / Math.sqrt(1 + a * a + b * b); nor[i * 3] = a * m; nor[i * 3 + 1] = m; nor[i * 3 + 2] = b * m; } };
    shape(Array.from({ length: n }, (_, i) => i));
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -10), 30);
    const m = this.floorMat = clothMaterial({ macro: this.macro, splat: this.splat, cup: this.hole.cup, holeEdge: CUP_R }); const f = this.floorMesh = mesh(g, m, !this.look.under); this.root.add(f);
    if (this.hole.moving) this.ticks.push(() => { for (const i of this.inner) H[i] = this.sim.ground(pos[i * 3], -pos[i * 3 + 2], this.sim.t); shape(this.inner); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; });
  }

  // ---------------------------------------------------------- piping and hand stitching round the edge
  edges() {
    const S = this.sim, L = this.look, base = this.hole, pc = mat.cord(L.pipe), list = [];
    for (const w of S.walls) {
      if (!['piping', 'rail'].includes(w.kind)) continue;
      const pts = along(w.pts, 0.16, w.closed); if (!w.closed) pts.push([...w.pts[w.pts.length - 1], 0]);
      list.push(sweep(pts.map(([x, y]) => P(x, y, Math.max(S.ground(x, y, 0), 0) + w.r * 0.82)), w.r, { closed: w.closed, sides: 9, twist: 1.1 }));
    }
    if (list.length) this.root.add(mesh(kit.merge(list), pc));
    if (L.stitch) { const run = []; for (const f of S.floors) run.push(...along(offset(f, -0.44, true), 0.42, true).filter(([x, y]) => S.inside(x, y) && S.walls.every(w => !w.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < w.r + 0.12)))); if (!base.noEdge) this.root.add(stitches(run, L.stitch, (x, y) => S.ground(x, y, 0))); }
  }

  cup() {
    const [x, y] = this.hole.cup, L = this.look, h = this.sim.ground(x + CUP_R, y, 0), c = L.cloth; this.cupH = h;
    this.root.add(pit(x, y, CUP_R, h, L.under ? '#a9cdf2' : '#f4ead6')); this.fray = fray(x, y, CUP_R, L.burn ? ['#1c0a06', '#3a160c', c[0]] : c, h, this.low ? 30 : 46, this.hole.n); this.root.add(this.fray);
    this.darn = darnMesh(x, y, CUP_R, this.hole.yarn, h + 0.0); this.root.add(this.darn); this.darn.visible = false;
    const y0 = this.hole.yarn === 'all' ? '#d8322f' : this.hole.yarn, p = this.flag = pin('#ffffff', 2.3, 0.17), fl = kit.mesh(new T.PlaneGeometry(1.15, 0.72, 10, 1), new T.MeshStandardMaterial({ map: this.flagTex(y0), side: T.DoubleSide, roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0.32 })); fl.material.emissiveMap = fl.material.map; fl.position.set(0.58, 1.86, 0); p.add(fl); this.flagCloth = fl; this.flagRest = fl.geometry.attributes.position.array.slice();
    p.position.copy(P(x + 0.30, y + CUP_R + 0.18, h)); p.rotation.set(-0.10, 0, -0.07); this.root.add(p);
  }
  flagTex(c) { const q = document.createElement('canvas'); q.width = 230; q.height = 144; const g = q.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 230, 144); const C = col(c), dark = C.r * 0.3 + C.g * 0.6 + C.b * 0.1 > 0.32; g.strokeStyle = dark ? 'rgba(30,20,30,.7)' : 'rgba(255,255,255,.85)'; g.setLineDash([13, 9]); g.lineWidth = 4; g.strokeRect(9, 9, 212, 126); g.fillStyle = dark ? '#2a1a26' : '#fff'; g.font = 'bold 96px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.hole.n, 115, 78); const t = new T.CanvasTexture(q); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; this.trash.push(t); return t; }

  // ---------------------------------------------------------- what the looks file gets to play with
  kit() {
    const s = this, add = o => { s.root.add(o); return o; }, at = (o, x, y, h = s.ground(x, y)) => { o.position.copy(P(x, y, h)); return add(o); };
    return { sim: s.sim, ground: s.ground, low: s.low, add, at, tick: f => s.ticks.push(f),
      put(o, c) { at(o, c.x, c.y, s.sim.ground(c.x, c.y, 0) - 0.01); s.bumps.push({ o, c, k: 0, v: 0 }); return o; },
      buttons(c, th) { for (const q of s.sim.circles) this.put(button(q.r, c, th), q); },
      spool: (x, y, c, h) => at(spool(c, h), x, y), pinAt: (x, y, c) => { const p = pin(c, 1.5, 0.2); p.rotation.set(0.3, 0, -0.35); return at(p, x, y); },
      thimble(x, y) { const m = mat.metal('#e8ecf1', 0.3), g = new T.Group(); g.add(mesh(lathe([[0.62, 0], [0.62, 0.1], [0.55, 0.14], [0.45, 1.0], [0.36, 1.16], [0, 1.2]], 28), m)); const d = new T.InstancedMesh(new T.SphereGeometry(0.045, 6, 4), mat.matte('#7d858f', 0.6), 96), M = new T.Matrix4(); for (let i = 0; i < 96; i++) { const r = Math.floor(i / 16), a = (i % 16 + (r & 1) * 0.5) / 16 * TAU, y = 0.32 + r * 0.115, q = mix(0.55, 0.45, (y - 0.14) / 0.86); M.makeTranslation(Math.cos(a) * q, y, Math.sin(a) * q); d.setMatrixAt(i, M); } g.add(d); return at(g, x, y); },
      stitch: (pts, c, step = 0.42) => add(stitches(along(pts, step), c, (x, y) => s.sim.ground(x, y, 0))), stitchRect: (x0, y0, x1, y1, c, h) => add(stitches(along([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0.36, true).map(q => [q[0], q[1], q[2], h]), c, () => h)),
      pit: (x, y, r) => add(pit(x, y, r, s.sim.ground(x + r, y, 0) + 0.02)), fray: (x, y, r, c, n) => add(fray(x, y, r, c, s.sim.ground(x, y, 0) + 0.02, n, 5 + Math.round(x * 3))),
      tex: (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; s.trash.push(t); return t; } };
  }

  // ---------------------------------------------------------- every frame
  bumped(x, y, v) { let b = null, m = 9; for (const q of this.bumps) { const d = Math.hypot(q.c.x - x, q.c.y - y) - q.c.r; if (d < m) { m = d; b = q; } } if (b && m < 0.6) b.v += Math.min(9, v * 0.9); }
  sync(dt) {
    this.t += dt; const S = this.sim, b = S.b, B = this.ball;
    for (const f of this.ticks) f(dt);
    for (const q of this.bumps) if (q.v || q.k) { q.v += (-q.k * 420 - q.v * 13) * dt; q.k += q.v * dt; if (Math.abs(q.k) < 1e-4 && Math.abs(q.v) < 1e-3) q.k = q.v = 0; q.o.scale.set(1 + q.k * 0.35, 1 - q.k * 0.8, 1 + q.k * 0.35); }
    const hid = b.state === 'tunnel' || this.hideBall; B.visible = !hid;
    if (!hid && b.state === 'play') { B.position.copy(P(b.x, b.y, b.h - 0.02)); const v = Math.hypot(b.vx, b.vy); if (v > 0.01 && dt) { this.ax = (this.ax || new T.Vector3()).set(-b.vy, 0, -b.vx).normalize(); this.ax.set(-b.vy / v, 0, -b.vx / v); this.spin.setFromAxisAngle(this.ax, v * dt / b.r); B.quaternion.premultiply(this.spin); } }
    B.scale.setScalar(b.r * 1.08);
    shared.uBall.value.set(hid ? 99 : B.position.x, hid ? 99 : B.position.z, b.r, Math.max(0, B.position.y - b.r - this.ground(b.x, b.y, S.t)));
    const p = this.flagCloth.geometry.attributes.position, r = this.flagRest, w = this.hole.wind ? S.hole.wind(S.t)[0] / 2.45 : 0.25; for (let i = 0; i < p.count; i++) { const u = r[i * 3] + 0.575; p.setZ(i, Math.sin(u * 4.2 - this.t * (2.2 + 7 * w)) * 0.10 * u * (0.7 + w)); } p.needsUpdate = true;
  }
  dispose() { this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) { if (m.userData.u) for (const k of ['tMacro', 'tSplat']) m.userData.u[k].value?.dispose(); for (const k of ['map', 'normalMap']) if (m[k] && m[k] !== kit.cord.map && m[k] !== kit.cord.normal) m[k].dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); for (const t of this.trash) t.dispose(); }
}
