// Darn: the cat. Sculpted from soft blobs, skinned, then given fur in layers.
import * as T from './three.module.min.js';
import { clamp, smooth, mix, rng } from './sim.js';
import { mesh, mat, sweep, P, col } from './kit.js';
import { CATNAP, NAP } from './holes.js';

const V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2;
const ORANGE = col('#ee9340'), DARK = col('#bd5f1e'), WHITE = col('#fff6ea'), PINK = col('#f2a59a');

// ------------------------------------------------------------ sculpting
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ball = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
const egg = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z); return (k - 1) * Math.min(r[0], r[1], r[2]); };
const limb = (p, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t, p[2] - a[2] - dz * t) - mix(ra, rb, t); };

function skin(f, lo, hi, s, paint) {               // surface nets
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1, F = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f([lo[0] + i * s, lo[1] + j * s, lo[2] + k * s]);
  const at = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0; const c = [0, 1, 2, 3, 4, 5, 6, 7].map(q => F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    if (n) { at[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * s, lo[1] + (j + y / n) * s, lo[2] + (k + z / n) * s); }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = F[id(i, j, k)] < 0;
    if (v !== F[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !v);
    if (v !== F[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !v);
    if (v !== F[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !v); }
  const g = new T.BufferGeometry(), nor = new Float32Array(pos.length), c = new Float32Array(pos.length), e = s * 0.6, C = new T.Color();
  for (let i = 0; i < pos.length; i += 3) { const p = [pos[i], pos[i + 1], pos[i + 2]], q = [0, 1, 2].map(a => { const u = [...p], w = [...p]; u[a] += e; w[a] -= e; return f(u) - f(w); }), l = Math.hypot(...q) || 1; nor[i] = q[0] / l; nor[i + 1] = q[1] / l; nor[i + 2] = q[2] / l; paint(C, p, [nor[i], nor[i + 1], nor[i + 2]]); c[i] = C.r; c[i + 1] = C.g; c[i + 2] = C.b; }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setIndex(idx); return g;
}

// ------------------------------------------------------------ fur
export function furry(geo, len = 0.2, shells = 14, fine = 19, comb = [0, -0.35, 0]) {
  const g = new T.Group(), base = mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: '#c2ada0' })); g.add(base);
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = s => {
    s.uniforms.uComb = { value: V(...comb) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying float vS; uniform vec3 uComb;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vB = position; vS = (float(gl_InstanceID) + 1.0) / ${shells.toFixed(1)}; { vec3 d = normalize(normal + uComb * vS * 1.4 + 0.18 * sin(position.yzx * 5.0)); transformed += d * ${len.toFixed(3)} * vS; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; varying float vS;
      vec3 h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vB * ${fine.toFixed(1)}, c = floor(q), f = fract(q) - 0.5, h = h3(c); f += (h - 0.5) * 0.5; float w = h.x * 0.55 + 0.45; if (length(f) > 0.62 * (1.0 - vS / w * 0.92) ) discard;
        diffuseColor.rgb *= mix(0.55, 1.14, vS) * (0.86 + 0.28 * h.y); }`);
  };
  const f = new T.InstancedMesh(geo, m, shells), I = new T.Matrix4(); for (let i = 0; i < shells; i++) f.setMatrixAt(i, I); f.frustumCulled = false; f.receiveShadow = true; f.castShadow = false; g.add(f); g.userData.geo = geo; return g;
}

// ------------------------------------------------------------ eyes
function eye(r, c0 = '#b8dc4a', c1 = '#5c9a2a') {
  const u = { open: { value: 0.3 } }, m = new T.MeshStandardMaterial({ roughness: 0.04, envMapIntensity: 1.6 });
  m.onBeforeCompile = s => { s.uniforms.uOpen = u.open; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = normalize(position);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE; uniform float uOpen;').replace('#include <color_fragment>', `
      { vec2 p = vE.xy; float d = length(p), a = atan(p.y, p.x); float pw = mix(0.10, 0.62, uOpen), ph = 0.70; float pu = length(vec2(p.x / pw, p.y / ph)); vec3 iris = mix(vec3(${col(c0).toArray().map(v => v.toFixed(3))}), vec3(${col(c1).toArray().map(v => v.toFixed(3))}), smoothstep(0.25, 0.92, d)); iris *= 0.88 + 0.12 * sin(a * 38.0); iris = mix(iris, vec3(0.95, 0.72, 0.15), 0.4 * smoothstep(0.55, 0.2, d));
        diffuseColor.rgb = mix(vec3(0.012), iris, smoothstep(0.93, 1.05, pu)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.03, 0.02), smoothstep(0.90, 0.97, d)); if (vE.z < 0.0) diffuseColor.rgb = vec3(0.05, 0.03, 0.02); }`); };
  const e = new T.Mesh(new T.SphereGeometry(r, 28, 20), m); e.userData.u = u; return e;
}
const tabby = (C, k) => C.copy(ORANGE).lerp(DARK, clamp(k, 0, 1) * 0.85);

// ------------------------------------------------------------ the cat watching from the far end
export function catHead(K) {
  const g = new T.Group(), H = new T.Group(); g.add(H);
  const f = p => { const x = Math.abs(p[0]), q = [x, p[1], p[2]]; let d = egg(q, [0, 0.12, 0], [1.6, 1.28, 1.3]); d = smin(d, ball(q, [0.82, -0.32, 0.52], 0.74), 0.5); d = smin(d, limb(q, [0, 0.35, 0.95], [0, -0.12, 1.36], 0.34, 0.26), 0.35); d = smin(d, ball(q, [0.27, -0.40, 1.22], 0.40), 0.18); d = smin(d, ball(q, [0, -0.76, 1.0], 0.34), 0.25);
    const e = [q[0], q[1], q[2] * 1.7 + 0.15]; d = smin(d, limb(e, [0.92, 0.85, 0], [1.24, 1.92, 0], 0.52, 0.09), 0.22); d = Math.max(d, -egg(q, [1.13, 1.38, 0.42], [0.27, 0.52, 0.30]));
    d = Math.max(d, -ball(q, [0.62, 0.10, 1.26], 0.33)); return smin(d, egg(q, [0, -0.5, -1.0], [1.35, 1.1, 1.0]), 0.5); };
  const paint = (C, p) => { const x = Math.abs(p[0]), [, y, z] = p; let k = 0; if (z > -1.3) { k = Math.max(k, smooth(0.5, 0.9, Math.sin(x * 9.5 + 1.1)) * smooth(0.45, 0.8, y) * smooth(1.2, 0.8, x)); k = Math.max(k, smooth(0.4, 0.9, Math.sin((y * 1.2 + x * 0.35) * 9)) * smooth(0.95, 1.25, x) * smooth(0.6, 0.3, y)); } else k = smooth(0.2, 0.9, Math.sin(z * 5 + x * 0.6)); tabby(C, k);
    const w = smooth(0.62, 0.42, Math.hypot(x * 0.95, (y + 0.52) * 1.05)) * smooth(0.6, 0.9, z) + smooth(-0.85, -1.1, y) * smooth(-1.6, -0.6, z); C.lerp(WHITE, clamp(w, 0, 1)); if (Math.hypot((x - 1.13) / 0.3, (y - 1.36) / 0.55) < 1 && z > 0.02 && y > 0.85) C.copy(PINK); };
  H.add(furry(skin(f, [-2.6, -2.6, -3.6], [2.6, 2.3, 2.1], K.low ? 0.14 : 0.115, paint), 0.2, K.low ? 9 : 12, 17, [0, -0.25, -0.15]));
  // the rest of her, loafed behind
  const bf = p => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = egg(q, [0, 0.95, -2.9], [2.15, 1.55, 2.7]); d = smin(d, egg(q, [0, 0.9, -0.7], [1.35, 1.0, 1.2]), 0.8); d = smin(d, limb(q, [0.62, 0.36, -0.2], [0.66, 0.30, 1.35], 0.42, 0.40), 0.2); d = smin(d, ball(q, [0.42, 0.24, 1.62], 0.22), 0.08); d = smin(d, ball(q, [0.68, 0.26, 1.72], 0.23), 0.08); d = smin(d, ball(q, [0.92, 0.24, 1.60], 0.21), 0.08); return Math.max(d, -p[1] - 0.05); };
  const bp = (C, p) => { tabby(C, smooth(0.1, 0.8, Math.sin(p[2] * 4.4 + Math.abs(p[0]) * 0.9)) * smooth(0.5, 1.1, p[1])); C.lerp(WHITE, clamp(smooth(0.2, 0.9, p[2]) + smooth(-0.4, 0.4, p[2]) * smooth(1.0, 0.5, Math.abs(p[0])) * smooth(1.6, 1.0, p[1]), 0, 1)); };
  g.add(furry(skin(bf, [-2.5, -0.3, -5.9], [2.5, 2.8, 2.2], K.low ? 0.18 : 0.155, bp), 0.2, K.low ? 7 : 9, 15, [0, -0.3, 0.1]));
  const eyes = [-1, 1].map(s => { const e = eye(0.40); e.position.set(s * 0.60, 0.12, 0.98); H.add(e); return e; });
  const lids = [-1, 1].map(s => { const l = mesh(new T.SphereGeometry(0.43, 20, 10, 0, TAU, 0, Math.PI * 0.42), mat.matte('#d97d2e')); l.position.set(s * 0.60, 0.12, 0.98); H.add(l); return l; });
  const n = mesh(new T.SphereGeometry(0.15, 16, 12), mat.gloss('#e8877c', 0.35)); n.scale.set(1.15, 0.78, 0.7); n.position.set(0, -0.17, 1.62); H.add(n);
  const mo = mat.matte('#7a3b25'); for (const s of [-1, 1]) H.add(mesh(sweep([V(0, -0.28, 1.64), V(0, -0.42, 1.65), V(s * 0.13, -0.53, 1.62), V(s * 0.32, -0.50, 1.55)], 0.022, { sides: 4 }), mo, false));
  const wh = mat.matte('#ffffff', 0.5); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = -0.32 - i * 0.07; H.add(mesh(sweep([V(s * 0.4, y, 1.5), V(s * 1.3, y + 0.12 - i * 0.09, 1.55), V(s * 2.3, y + 0.05 - i * 0.2, 1.25)], 0.017, { sides: 4, taper: t => 1 - 0.8 * t }), wh, false)); }
  H.rotation.x = -0.42; H.position.set(0, 1.95, 0.15); H.scale.setScalar(1.12);
  const w = V(0, 0, 0), q = new T.Quaternion(), m = new T.Matrix4(), z = V(0, 0, 0), up = V(0, 1, 0);
  return { group: g, crouch(v) { H.position.y += (1.95 + v - H.position.y) * 0.15; }, tilt(v) { H.rotation.z += (v - H.rotation.z) * 0.1; }, look(t, blink, keen) {
    H.updateWorldMatrix(true, false); w.copy(t); H.worldToLocal(w); const yaw = clamp(Math.atan2(w.x, w.z), -0.5, 0.5); H.rotation.y += (yaw * 0.45 - H.rotation.y) * 0.08;
    eyes.forEach((e, i) => { z.copy(w).sub(e.position); const a = clamp(Math.atan2(z.x, z.z), -0.55, 0.55), b = clamp(Math.atan2(-z.y, Math.hypot(z.x, z.z)), -0.3, 0.62); e.rotation.set(b, a, 0); e.userData.u.open.value += (mix(0.16, 1, keen) - e.userData.u.open.value) * 0.18; lids[i].rotation.x = mix(-0.75 - keen * 0.35, 0.95, blink); });
  } };
}

// ------------------------------------------------------------ the paw
export function catPaw(K) {
  const f = p => { const q = [p[0], p[1], Math.abs(p[2])]; let d = egg(p, [0, 0, 0], [0.66, 0.42, 0.56]); d = smin(d, limb(p, [0.3, 0.1, 0], [6.2, 0.5, 0], 0.44, 0.78), 0.3); d = smin(d, ball(q, [-0.48, -0.06, 0.15], 0.23), 0.07); d = smin(d, ball(q, [-0.36, -0.08, 0.44], 0.22), 0.07); return d; };
  const paint = (C, p) => { tabby(C, smooth(0.3, 0.9, Math.sin(p[0] * 5.2 + 0.6))); C.lerp(WHITE, smooth(1.25, 0.85, p[0])); };
  const g = furry(skin(f, [-1.0, -1.0, -1.1], [6.3, 1.6, 1.1], K.low ? 0.15 : 0.125, paint), 0.13, K.low ? 7 : 9, 19, [-0.35, 0, 0]);
  const cl = mat.gloss('#fff3dc', 0.2), claws = [-0.44, -0.15, 0.15, 0.44].map(z => { const c = mesh(new T.ConeGeometry(0.05, 0.24, 8), cl); c.position.set(-0.72 + Math.abs(z) * 0.25, -0.14, z); c.rotation.z = 1.9; g.add(c); return c; });
  const d = V(0, 0, 0), X = V(1, 0, 0), q = new T.Quaternion();
  return { group: g, set(from, to, ready) { g.position.copy(to); d.subVectors(from, to).normalize(); q.setFromUnitVectors(X, d); g.quaternion.copy(q); for (const c of claws) c.scale.setScalar(0.4 + 0.8 * ready); } };
}

// ------------------------------------------------------------ the cat asleep on the last square
export function catNap(K) {
  const g = new T.Group(), n = NAP.length - 1, at = (t, R = CATNAP.R) => { const a = mix(NAP[0].a, NAP[n].a, t); return [Math.cos(a) * R, 0, -Math.sin(a) * R]; };
  const chain = []; for (let i = 0; i <= 22; i++) { const t = i / 22, p = at(t), r = mix(0.98, 0.60, smooth(0.25, 1, t)) * mix(0.82, 1, smooth(0, 0.16, t)); chain.push([p[0], r * 0.72 + 0.05, p[2], r]); }
  const h = at(0.985), hd = [h[0] * 0.98, 0.76, h[2]], face = Math.atan2(-hd[0] * 1 + 0.4, -hd[2] - 0.2 + 3.2), cf = Math.cos(face), sf = Math.sin(face);
  const loc = p => { const x = p[0] - hd[0], z = p[2] - hd[2]; return [x * cf - z * sf, p[1] - hd[1], x * sf + z * cf]; };       // head space, nose along +z
  const hip = at(0.09, CATNAP.R + 0.1), f1 = at(0.86, CATNAP.R - 0.55), f2 = at(1.0, CATNAP.R - 0.85), b1 = at(0.10, CATNAP.R - 0.5), b2 = at(-0.04, CATNAP.R - 0.62);
  const f = p => {
    let d = 9; for (const c of chain) d = smin(d, ball(p, c, c[3]), 0.42); d = smin(d, egg(p, [hip[0], 0.72, hip[2]], [0.98, 0.86, 0.98]), 0.35);
    d = smin(d, limb(p, [f1[0], 0.3, f1[2]], [f2[0], 0.2, f2[2]], 0.28, 0.24), 0.14); d = smin(d, limb(p, [b1[0], 0.3, b1[2]], [b2[0], 0.2, b2[2]], 0.32, 0.26), 0.16);
    const q = loc(p), x = Math.abs(q[0]), s = [x, q[1], q[2]]; let e = egg(s, [0, 0.05, 0], [0.86, 0.70, 0.76]); e = smin(e, ball(s, [0.40, -0.18, 0.34], 0.42), 0.28); e = smin(e, ball(s, [0.14, -0.22, 0.70], 0.22), 0.12); const E = [s[0], s[1], s[2] * 1.7 + 0.1]; e = smin(e, limb(E, [0.48, 0.45, 0], [0.66, 1.03, 0], 0.30, 0.05), 0.13); e = Math.max(e, -egg(s, [0.60, 0.76, 0.22], [0.14, 0.28, 0.15])); d = smin(d, e, 0.16);
    return Math.max(d, -p[1] - 0.02); };
  const paint = (C, p) => { const a = Math.atan2(-p[2], p[0]), q = loc(p), x = Math.abs(q[0]), H = Math.hypot(...q); let k; if (H < 1.0) { k = Math.max(smooth(0.5, 0.9, Math.sin(x * 17 + 1.1)) * smooth(0.2, 0.45, q[1]) * smooth(0.7, 0.45, x), smooth(0.4, 0.9, Math.sin((q[1] * 1.2 + x * 0.4) * 17)) * smooth(0.5, 0.65, x) * smooth(0.3, 0.1, q[1])); } else { const r = Math.hypot(p[0], p[2]); k = smooth(0.15, 0.75, Math.sin(a * 8.5 + Math.sin(r * 3) * 0.5)) * smooth(0.25, 0.7, p[1]) ; k = Math.max(k, smooth(0.25, 0.08, Math.abs(r - CATNAP.R)) * smooth(1.1, 1.3, p[1]) * 0.9); } tabby(C, k);
    let w = H < 1.0 ? smooth(0.48, 0.3, Math.hypot(x, q[1] + 0.27)) * smooth(0.3, 0.5, q[2]) : smooth(0.55, 0.25, p[1]) * smooth(CATNAP.R + 0.1, CATNAP.R - 0.35, Math.hypot(p[0], p[2])); C.lerp(WHITE, clamp(w, 0, 1)); if (H < 1.4 && Math.hypot((x - 0.60) / 0.16, (q[1] - 0.76) / 0.3) < 1 && q[2] > 0) C.copy(PINK); };
  const body = furry(skin(f, [-3.4, -0.25, -3.4], [3.4, 2.3, 3.2], K.low ? 0.13 : 0.11, paint), 0.17, K.low ? 9 : 12, 19, [0, -0.45, 0]); g.add(body);
  const F = new T.Group(); F.position.set(...hd); F.rotation.y = face; body.add(F); const dk = mat.matte('#5b2a14');
  const lids = [-1, 1].map(s => { const m = mesh(sweep([V(s * 0.17, 0.06, 0.80), V(s * 0.27, -0.01, 0.82), V(s * 0.38, 0.0, 0.76), V(s * 0.47, 0.08, 0.66)], 0.03, { sides: 5 }), dk, false); F.add(m); return m; });
  const open = eye(0.17); open.position.set(0.32, 0.05, 0.62); open.rotation.x = -0.3; F.add(open); open.visible = false; open.userData.u.open.value = 0.05;
  const no = mesh(new T.SphereGeometry(0.075, 12, 10), mat.gloss('#e8877c', 0.35)); no.scale.set(1.2, 0.8, 0.7); no.position.set(0, -0.10, 0.93); F.add(no); const wm = mat.matte('#ffffff', 0.5); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) F.add(mesh(sweep([V(s * 0.2, -0.2 - i * 0.04, 0.86), V(s * 0.7, -0.16 - i * 0.07, 0.95), V(s * 1.15, -0.24 - i * 0.12, 0.8)], 0.011, { sides: 3, taper: t => 1 - 0.8 * t }), wm, false));
  // the tail is its own piece so it can tap
  const tN = 16, tail = furry(sweep(Array.from({ length: tN }, (_, i) => V(i * 0.1, 0, 0)), 0.2, { sides: 9 }), 0.13, K.low ? 7 : 10, 21, [0, 0, 0]), tg = tail.userData.geo, C = new T.Color(), tc = new Float32Array(tg.attributes.position.count * 3); for (let i = 0; i < tc.length / 3; i++) { const t = Math.floor(i / 10) / (tN - 1); tabby(C, smooth(0.2, 0.8, Math.sin(t * 22))); C.lerp(WHITE, smooth(0.86, 0.95, t)); tc.set([C.r, C.g, C.b], i * 3); } tg.setAttribute('color', new T.BufferAttribute(tc, 3)); g.add(tail);
  g.position.copy(P(CATNAP.x, CATNAP.y, 0));
  return { group: g, update(dt, S) {
    const c = S.fx, b = 1 + 0.016 * c.breath; body.scale.set(1 + 0.006 * c.breath, b, 1 + 0.006 * c.breath); const awake = c.annoyed > 0.25; open.visible = awake; lids[1].visible = !awake; F.rotation.z = Math.sin(S.t * 0.8) * 0.01 + (awake ? 0.03 * Math.sin(S.t * 30) * c.annoyed : 0);
    const a0 = NAP[0].a, pts = []; for (let i = 0; i < tN; i++) { const t = i / (tN - 1), a = a0 + 0.42 - t * (0.42 + 0.36 + 0.1 + 0.95 * c.tail), R = CATNAP.R + mix(0.62, 0.28, smooth(0, 0.5, t)); pts.push(V(Math.cos(a) * R, 0.24 + 0.22 * (1 - smooth(0, 0.4, t)) + 0.10 * smooth(0.75, 1, t) * c.tail, -Math.sin(a) * R)); }
    const s = sweep(pts, 0.2, { sides: 9, taper: t => mix(1.1, 0.82, t) }); tg.attributes.position.array.set(s.attributes.position.array); tg.attributes.normal.array.set(s.attributes.normal.array); tg.attributes.position.needsUpdate = tg.attributes.normal.needsUpdate = true; s.dispose();
  } };
}
