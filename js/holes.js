// Darn: the 18 patches. Shapes, slopes, moving parts and the story of each hole.
// Everything here is plain data and maths so the tests can play it without a screen.
import { round, rect, arc, clamp, smooth, mix } from './sim.js';

const TAU = Math.PI * 2;
const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

// ---- 3: curtain. Half-width of the curtain at height y, pinched by the tie-back.
export const curtainW = y => 4.15 - 2.75 * gauss(y - 7.6, 2.5);

// ---- 15: necktie. Centre line, lean and half-width.
export const tieX = y => 2.15 * Math.sin((y - 1.0) / 14.5 * TAU * 0.92);
export const tieW = y => mix(0.98, 1.95, Math.pow(clamp((y - 0.6) / 13.4, 0, 1), 1.25));
const tieDX = y => (tieX(y + 0.01) - tieX(y - 0.01)) / 0.02;
function tieEdge(side, y0, y1, step = 0.3) {
  const o = [], n = Math.ceil((y1 - y0) / step);
  for (let i = 0; i <= n; i++) { const y = mix(y0, y1, i / n), d = tieDX(y), l = Math.hypot(1, d), w = tieW(y); o.push([tieX(y) + side * w / l, y - side * w * d / l]); }
  return o;
}
const TIE = [...tieEdge(1, 1.0, 14.2), [tieX(15.9) + 0.35, 17.3], ...tieEdge(-1, 1.0, 14.2).reverse()];

// ---- 14: pumpkin
const PUMPKIN = (() => {
  const o = [];
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * TAU, lobes = 1 + 0.028 * Math.abs(Math.cos(a * 4)) - 0.02;
    const c = Math.cos(a), s = Math.sin(a);
    o.push([Math.sign(c) * Math.pow(Math.abs(c), 0.78) * 4.25 * lobes, 8.7 + Math.sign(s) * Math.pow(Math.abs(s), 0.86) * 7.7 * lobes]);
  }
  return o;
})();

// ---- 17: lace. A staggered field of eyelets with two honest lines through it.
const LACE = [];
for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) {
  const odd = r % 2, x = odd ? (i - 1) * 1.9 : (i - 1.5) * 1.9;
  if (odd && i === 3) continue;
  LACE.push({ x, y: 4.6 + r * 1.9, r: 0.5, v: 6.8 });
}

// ---- 18: the cat, asleep in a ring with her nose near her tail
export const CATNAP = { x: 0, y: 10.1, R: 2.02 };
export const NAP = (() => {
  const o = [], a0 = -Math.PI / 2 + 0.93, a1 = a0 + TAU - 1.86, n = 11;
  for (let i = 0; i <= n; i++) { const t = i / n, a = mix(a0, a1, t); o.push({ a, r: mix(0.86, 1.02, Math.sin(t * Math.PI)) }); }
  return o;
})();

export const HOLES = [
  {
    name: 'Dish towel', why: 'Caught on the oven door. Every day, for eleven years.',
    care: 'Pull back anywhere on the screen. Let go.',
    par: 2, fabric: 'waffle', tee: [0, 2.2], cup: [0.9, 14.3], yarn: '#d8322f',
    floor: [[[-1.75, 0.8, 0.8], [1.75, 0.8, 0.8], [1.75, 8.6, 1.5], [3.1, 10.8, 1.5], [3.1, 16.6, 1.6], [-3.1, 16.6, 1.6], [-3.1, 10.8, 1.5], [-1.75, 8.6, 1.5]]],
    height: (x, y) => 0.34 * gauss(y - 7.4, 0.95),
    circles: [{ x: -1.25, y: 12.1, r: 0.62, id: 0 }],
  },
  {
    name: 'Work shirt', why: 'Left elbow. Leaned on it to think.',
    care: 'Bends at the elbow.',
    par: 2, fabric: 'cotton', tee: [-2.4, 2.2], cup: [2.75, 13.35], yarn: '#f2761b',
    floor: [[[-4.1, 0.8, 0.7], [-0.7, 0.8, 0.7], [-0.7, 9.9, 0.7], [4.2, 9.9, 0.9], [4.2, 16.2, 0.9], [-1.3, 16.2, 0.3], [-4.1, 13.4, 0.3]]],
    circles: [{ x: 0.75, y: 11.2, r: 0.46, id: 0 }, { x: 0.75, y: 15.0, r: 0.46, id: 1 }, { x: -2.4, y: 7.2, r: 0.46, id: 2 }],
  },
  {
    name: 'Kitchen curtain', why: 'The sun did this. It took its time.',
    care: 'The pleats know where they are going.',
    par: 3, fabric: 'gingham', tee: [-2.0, 2.1], cup: [2.15, 14.4], yarn: '#2f63d0',
    floor: [(() => { const a = [], b = []; for (let y = 0.8; y <= 16.61; y += 0.4) { a.push([curtainW(y), y]); b.unshift([-curtainW(y), y]); } return [...a, ...b]; })()],
    height: (x, y) => { const w = curtainW(y), u = x / w; return 0.125 * (w / 4.15) ** 2 * smooth(0.6, 3.5, y) * (1 - 0.65 * smooth(13.2, 15.6, y)) * Math.cos(u * Math.PI * 5); },
  },
  {
    name: 'Corduroys', why: 'Right knee. Slid into second in the good trousers.',
    care: 'Rolls with the ribs, not across them.',
    par: 3, fabric: 'corduroy', grain: 1.05, tee: [-2.3, 2.2], cup: [-1.9, 14.6], yarn: '#38cfc0',
    floor: [[[-4, 0.8, 0.8], [4, 0.8, 0.8], [4, 16.6, 1], [-4, 16.6, 1]]],
    walls: [{ pts: [[-4, 8.4], [1.1, 8.4]], r: 0.2 }],
    zones: [{ pts: rect(-4, 8.4, 4, 16.6), fabric: 'corduroy', grain: 2.2 }],
    circles: [{ x: 0.2, y: 5.2, r: 0.5, id: 0 }, { x: 0.9, y: 14.6, r: 0.5, id: 1 }],
  },
  {
    name: 'Denim jacket', why: 'Barbed wire. Worth it.',
    care: 'Check the pockets.',
    par: 3, fabric: 'denim', tee: [0, 2.1], cup: [-1.7, 14.7], yarn: '#ffc62b',
    floor: [[[-4, 0.8, 0.8], [4, 0.8, 0.8], [4, 16.6, 0.8], [-4, 16.6, 0.8]]],
    walls: [
      { pts: [[-4, 9.6], [2.3, 9.6]], r: 0.2 },
      { pts: [[-3.15, 6.7], [-3.15, 8.9], [-1.25, 8.9], [-1.25, 6.7]], r: 0.1, top: 0.4, kind: 'seam' },
      { pts: [[-0.35, 6.7], [-0.35, 8.9], [1.55, 8.9], [1.55, 6.7]], r: 0.1, top: 0.4, kind: 'seam' },
    ],
    pockets: [
      { mouth: [-3.05, 6.9, -1.35, 6.9], dir: [0, 1], to: { x: -1.7, y: 10.35, a: Math.PI / 2 }, keep: 0.75, min: 2.6, max: 7.5, wait: 0.9 },
      { mouth: [-0.25, 6.9, 1.45, 6.9], dir: [0, 1], to: { x: 3.0, y: 1.9, a: Math.PI * 0.62 }, keep: 0.55, min: 2.6, max: 5, wait: 1.1 },
    ],
    circles: [{ x: 3.1, y: 8.0, r: 0.26, id: 0, kind: 'rivet' }, { x: 0.9, y: 12.6, r: 0.26, id: 1, kind: 'rivet' }, { x: -0.1, y: 14.4, r: 0.26, id: 2, kind: 'rivet' }],
  },
  {
    name: 'Sleeping bag', why: 'The zipper. Every single time.',
    care: 'Wait for the zip.',
    par: 3, fabric: 'nylon', tee: [0, 2.1], cup: [0.2, 14.9], yarn: '#fbf6ea',
    floor: [[[-3.7, 0.8, 1.2], [3.7, 0.8, 1.2], [3.7, 13.2, 2.5], [2.3, 16.8, 2.0], [-2.3, 16.8, 2.0], [-3.7, 13.2, 2.5]]],
    height: (x, y) => 0.07 * Math.abs(Math.sin(y * Math.PI / 1.9)) * smooth(3.7, 2.6, Math.abs(x)),
    brain: sim => {
      const z = [{ y: 6.7, side: -1, ph: 0.4, T: 7 }, { y: 11.0, side: 1, ph: 2.0, T: 7 }];
      sim.fx = { zips: z };
      for (const q of z) { q.seg = sim.addSeg({ r: 0.15, top: 0.5, e: 0.55, kind: 'zip' }); q.pull = sim.addCirc({ r: 0.3, top: 0.6, e: 0.6, kind: 'zip' }); }
      return dt => { for (const q of z) {
        const s = Math.sin(sim.t / q.T * TAU + q.ph); q.x = 2.75 * clamp(s * 1.12, -1, 1);
        sim.moveSeg(q.seg, q.side * 3.7, q.y, q.x, q.y, dt); q.seg.u1 = q.seg.u2 = 0;
        sim.moveCirc(q.pull, q.x, q.y, dt);
      } };
    },
  },
  {
    name: 'Party dress', why: 'Champagne cork, just before midnight.',
    care: 'Satin. Go easy.',
    par: 3, fabric: 'satin', tee: [2.6, 2.0], cup: [-3.0, 4.6], sag: 0.05, yarn: '#ff5fa8',
    circles: [{ x: -2.3, y: 7.0, r: 0.42, id: 0, kind: 'gem' }, { x: -1.55, y: 4.1, r: 0.3, id: 1, kind: 'gem' }],
    floor: [[[1.0, 0.8, 0.7], [4.25, 0.8, 0.7], ...arc(0, 11.6, 4.25, 0, Math.PI, 0.35), [-4.25, 2.6, 1.2], [-1.0, 2.6, 1.2], ...arc(0, 11.6, 1.0, Math.PI, 0, 0.3)]],
    height: (x, y) => { const r = y > 11.6 ? Math.hypot(x, y - 11.6) : Math.abs(x); return 0.42 * smooth(2.7, 4.6, r) + 0.10 * gauss(y - 7.4, 0.8) * (x < 0 ? 1 : 0); },
  },
  {
    name: 'Flannel pyjamas', why: 'Seat. Good years.',
    care: 'Mind the needle.',
    par: 3, fabric: 'flannel', tee: [-1.6, 2.2], cup: [1.9, 14.5], yarn: '#a9f0cb',
    floor: [[[-3.8, 0.8, 0.9], [3.8, 0.8, 0.9], [3.8, 5.0, 1.2], [1.25, 6.6, 0.8], [1.25, 10.6, 0.8], [3.8, 12.0, 1.2], [3.8, 16.6, 0.9], [-3.8, 16.6, 0.9], [-3.8, 12.0, 1.2], [-1.25, 10.6, 0.8], [-1.25, 6.6, 0.8], [-3.8, 5.0, 1.2]]],
    walls: [
      { pts: [[-0.78, 7.6], [-0.72, 9.3]], r: 0.19, top: 0.7, e: 0.55, kind: 'metal', base: 0 },
      { pts: [[0.78, 7.6], [0.72, 9.3]], r: 0.19, top: 0.7, e: 0.55, kind: 'metal', base: 0 },
    ],
    zones: [{ pts: rect(-1.25, 6.4, 1.25, 10.8), fabric: 'flannel', surf: t => [0, Math.cos(t * TAU * 0.7) > -0.1 ? 2.3 : 0] }],
    circles: [{ x: -0.4, y: 13.6, r: 0.5, id: 0 }],
    brain: sim => {
      const n = sim.addCirc({ x: 0, y: 8.55, r: 0.13, top: 3, e: 0.5, kind: 'needle' });
      sim.fx = { needle: 1, down: false };
      return () => { const c = Math.cos(sim.t * TAU * 0.7); sim.fx.needle = 0.5 + 0.5 * c; const down = sim.fx.needle < 0.36; if (down && !sim.fx.down) sim.emit('needle', 1); sim.fx.down = n.on = down; };
    },
  },
  {
    name: 'The good chair', why: 'The cat.',
    care: 'Do not leave unattended.',
    par: 3, fabric: 'brocade', tee: [0, 2.1], cup: [0.3, 13.3], yarn: '#ff7b45',
    floor: [[[-3.5, 0.8, 0.9], [3.5, 0.8, 0.9], [3.5, 3.6, 0.8], [4.2, 5.4, 1.2], [4.2, 13.4, 2.4], [2.4, 15.9, 2.0], [0, 16.4, 2.2], [-2.4, 15.9, 2.0], [-4.2, 13.4, 2.4], [-4.2, 5.4, 1.2], [-3.5, 3.6, 0.8]]],
    height: (x, y) => {                              // tufting: a soft dip at every button
      const S = 2.3, u = x / S + (y - 4.2) / S * 0.5, v = (y - 4.2) / S * 1.0, m = smooth(3.0, 4.6, y) * smooth(12.6, 11.4, y);
      if (!m) return 0;
      const a = Math.cos((2 * u - v) * Math.PI), b = Math.cos(v * Math.PI);
      return -0.2 * m * Math.pow(clamp(a * b * 0.5 + 0.5, 0, 1), 5) + 0.05 * m;
    },
    brain: sim => {
      const cat = sim.fx = { state: 'watch', t: 0, wait: 0, paw: { x: 6.2, y: 12.4, h: 1.2 }, tx: 0, ty: 0, swats: 0, keen: 0, blink: 0 };
      const paw = sim.addCirc({ x: 6.2, y: 12.4, r: 0.62, top: 1.4, e: 0.35, kind: 'paw', on: false });
      return dt => {
        const b = sim.b, P = cat.paw, go = (x, y, h, k) => { const q = 1 - Math.exp(-dt * k); P.x += (x - P.x) * q; P.y += (y - P.y) * q; P.h += (h - P.h) * q; };
        cat.t += dt;
        const reach = b.state === 'play' && b.y > 8.9 && b.y < 15 && b.x > -2.5, sp = Math.hypot(b.vx, b.vy);
        if (b.rest) cat.swats = 0;
        if (cat.state === 'watch') {
          go(6.2, 12.4, 1.2, 5);
          cat.keen = clamp(cat.keen + (reach ? dt * (b.rest ? 0.2 : 1.6) : -dt * 0.8), 0, 1);
          cat.wait -= dt;
          if (reach && cat.wait <= 0 && cat.swats < 2 && (!b.rest || cat.keen >= 1)) { cat.state = 'wind'; cat.t = 0; cat.soft = b.rest; cat.tx = clamp(b.x + b.vx * 0.42, -2.4, 3.6); cat.ty = clamp(b.y + b.vy * 0.42, 8.9, 15); sim.emit('wind', 1); }
        } else if (cat.state === 'wind') {
          go(clamp(cat.tx + 2.6, 2.4, 5.6), cat.ty + 0.5, 1.9, 11);
          if (cat.t > 0.44) { cat.state = 'swat'; cat.t = 0; sim.emit('swat', 1); }
        } else if (cat.state === 'swat') {
          go(cat.tx - 1.5, cat.ty - 0.3, 0.5, 17);
          paw.on = P.h < 1.35 && cat.t > 0.03;
          if (cat.t > 0.3) { cat.state = 'back'; cat.t = 0; cat.wait = 1.3; cat.swats++; cat.keen = 0; paw.on = false; }
        } else { go(6.2, 12.4, 1.2, 6); if (cat.t > 0.6) cat.state = 'watch'; }
        paw.x = P.x; paw.y = P.y; paw.u = cat.soft ? -4.2 : -5.4; paw.v = -1.4;
      };
    },
  },
  {
    name: 'Velvet curtain', why: 'Cigarette, opening night.',
    care: 'Leans the way it was brushed.',
    par: 3, fabric: 'velvet', tee: [2.4, 2.1], cup: [-2.2, 14.6], yarn: '#fff0c4',
    floor: [[[-4, 0.8, 0.8], [4, 0.8, 0.8], [4, 16.6, 0.8], [-4, 16.6, 0.8]]],
    zones: [
      { pts: rect(-4, 4.2, 4, 7.4), fabric: 'velvet', push: [-3.3, 0] },
      { pts: rect(-4, 7.4, 4, 10.6), fabric: 'velvet', push: [3.3, 0] },
      { pts: rect(-4, 10.6, 4, 13.2), fabric: 'velvet', push: [-3.3, 0] },
    ],
    walls: [{ pts: [[4, 7.4], [1.9, 7.4]], r: 0.2 }, { pts: [[-4, 10.6], [-1.3, 10.6]], r: 0.2 }],
    circles: [{ x: -1.2, y: 6.4, r: 0.42, id: 0, kind: 'tassel' }, { x: 1.3, y: 12.6, r: 0.42, id: 1, kind: 'tassel' }],
  },
  {
    name: 'Sampler', why: 'Never finished it. Said what it meant to.',
    care: 'Jump. Not too hard.',
    par: 3, fabric: 'aida', tee: [0, 1.9], cup: [1.05, 13.75], sag: 0.16, yarn: '#8245cf',
    floor: [[[-1.5, 0.8, 0.5], [1.5, 0.8, 0.5], [1.5, 6.3], [-1.5, 6.3]], arc(0, 12.1, 4.15, 0, TAU - 0.06, 0.3)],
    noEdge: true,
    walls: [
      { pts: [[-1.5, 6.25], [-1.5, 0.8, 0.5], [1.5, 0.8, 0.5], [1.5, 6.25]], r: 0.2 },
      { pts: arc(0, 12.1, 4.2, 0, TAU - 0.06, 0.3), closed: true, r: 0.17, top: 0.24, base: 0.5, e: 0.8, kind: 'hoop' },
    ],
    zones: [{ at: (x, y) => Math.hypot(x, y - 12.1) < 4.2, fabric: 'aida', spring: 0.5 }],
    height: (x, y) => Math.hypot(x, y - 12.1) < 4.32 ? 0.5 : (Math.abs(x) < 1.8 && y < 6.32) ? 1.05 * Math.pow(clamp((y - 3.4) / 2.9, 0, 1), 1.35) : 0,
  },
  {
    name: 'Tent', why: 'Bear. (It was a squirrel.)',
    care: 'Over the top, or find the flap.',
    par: 3, fabric: 'canvas', tee: [-0.6, 2.1], cup: [-1.5, 14.3], yarn: '#e5372c',
    floor: [[[-3.2, 0.8, 0.6], [3.2, 0.8, 0.6], [4.1, 8.7, 0.5], [3.2, 16.6, 0.6], [-3.2, 16.6, 0.6], [-4.1, 8.7, 0.5]]],
    height: (x, y) => { const d = Math.abs(y - 8.7), roof = smax(1.6 - d * 0.56, 0, 0.35) - 0.03; return Math.max(0, roof) * (1 - smooth(1.45, 1.75, x) * smooth(3.2, 2.9, x) * 0.995); },
    circles: [{ x: 1.4, y: 14.4, r: 0.24, id: 0, kind: 'peg' }, { x: -3.0, y: 12.6, r: 0.24, id: 1, kind: 'peg' }, { x: 2.35, y: 4.6, r: 0.24, id: 2, kind: 'peg' }],
  },
  {
    name: 'Wool sweater', why: 'Moths.',
    care: 'Every hole goes somewhere.',
    par: 3, fabric: 'knit', tee: [0.4, 2.1], cup: [-3.05, 14.5], yarn: '#1f9259',
    floor: [[[-2.7, 0.8, 0.7], [2.7, 0.8, 0.7], [2.7, 9.8, 1.0], [4.4, 10.6, 0.7], [4.4, 16.4, 1.0], [-4.4, 16.4, 1.0], [-4.4, 10.6, 0.7], [-2.7, 9.8, 1.0]]],
    height: (x, y) => { const c = Math.sin(y * 1.9) * 0.42, q = smooth(3.4, 4.4, y) * smooth(10.6, 9.6, y), one = o => { const u = x - o; return Math.max(gauss(u - c, 0.3), gauss(u + c, 0.3)); }; return 0.075 * q * (one(-1.55) + one(1.55)); },
    pits: (() => {
      const P = [[0.0, 6.6, -1.0, 13.7], [-1.75, 8.4, 1.75, 3.6], [1.75, 8.9, 3.3, 14.4]], o = [];
      for (const [x, y, X, Y] of P) o.push({ x, y, r: 0.42, to: { x: X, y: Y } }, { x: X, y: Y, r: 0.42, to: { x, y } });
      return o;
    })(),
  },
  {
    name: 'Halloween costume', why: 'Cut too short. Twice.',
    care: 'Snip, snip.',
    par: 4, fabric: 'felt', tee: [0, 2.4], cup: [0, 14.2], yarn: '#b9f03a',
    floor: [PUMPKIN],
    walls: [
      { pts: [[-2.6, 11.4], [-0.9, 11.4], [-1.75, 13.0]], closed: true, r: 0.1, top: 0.45, e: 0.6, kind: 'felt' },
      { pts: [[2.6, 11.4], [0.9, 11.4], [1.75, 13.0]], closed: true, r: 0.1, top: 0.45, e: 0.6, kind: 'felt' },
    ],
    brain: sim => {
      const S = sim.fx = { x: -3.9, y: 7.7, L: 6.75, th: 0.4, shut: false };
      const mk = () => sim.addSeg({ r: 0.17, top: 0.8, e: 0.5, kind: 'blade' }), a = mk(), b = mk();
      return dt => {
        const w = 0.5 - 0.5 * Math.cos(sim.t / 3.6 * TAU); S.th = 0.03 + 0.55 * smooth(0.06, 0.8, w);
        for (const [s, q] of [[a, -1], [b, 1]]) sim.moveSeg(s, S.x, S.y, S.x + Math.cos(S.th) * S.L, S.y + q * Math.sin(S.th) * S.L, dt);
        const shut = S.th < 0.08; if (shut && !S.shut) sim.emit('snip', 1); S.shut = shut;
        const B = sim.b, d = B.x - S.x;                 // squeezed out of the blades, not crushed
        if (S.th < 0.3 && B.state === 'play' && Math.abs(B.y - S.y) < Math.tan(S.th) * d + 0.05 && d < S.L) { B.x += dt * 9; B.vx = Math.max(B.vx, 5); B.vy *= 0.5; B.rest = false; }
      };
    },
  },
  {
    name: 'Necktie', why: 'Shut in a car door. The interview went fine.',
    care: 'There are no walls. Breathe.',
    par: 4, fabric: 'silk', tee: [tieX(1.9), 1.9], cup: [tieX(15.0) + 0.15, 14.9], yarn: '#ffe04a',
    floor: [TIE], noEdge: true,
    walls: [
      { pts: tieEdge(1, 2.4, 6.4), r: 0.13, top: 0.34, kind: 'rail' },
      { pts: tieEdge(-1, 9.0, 13.4), r: 0.13, top: 0.34, kind: 'rail' },
    ],
    height: (x, y) => { const Y = clamp(y, 1, 15.6), d = tieDX(Y), u = Math.abs(x - tieX(Y)) / Math.hypot(1, d) / tieW(Y); return u < 1.12 ? 0.32 + 0.17 * u * u * smooth(16, 14, y) : 0; },
  },
  {
    name: 'Sail', why: 'Wind. It wins eventually.',
    care: 'Watch the ribbons.',
    par: 3, fabric: 'sail', tee: [2.6, 2.1], cup: [-1.75, 13.9], yarn: '#ff4a2b',
    floor: [[[-4.1, 0.8, 0.5], [4.3, 0.8, 0.5], [3.2, 6.8, 3], [0.2, 16.9, 0.7], [-4.1, 16.9, 0.7]]],
    wind: t => { const g = 0.5 + 0.5 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1); return [2.45 * smooth(0.15, 0.95, g), 0.25 * g]; },
    height: (x, y, t) => 0.05 * Math.sin(x * 1.3 - t * 3.1 + y * 0.35) * smooth(4.1, 2.4, Math.abs(x)) + 0.09 * (gauss(y - 6.2 - x * 0.12, 0.22) + gauss(y - 10.6 - x * 0.12, 0.22)),
    moving: true,
    circles: [{ x: -2.0, y: 8.4, r: 0.5, id: 0, kind: 'grommet' }, { x: 0.5, y: 11.9, r: 0.42, id: 1, kind: 'grommet' }],
  },
  {
    name: 'Wedding veil', why: 'Nothing happened to it. Lace is mostly holes.',
    care: 'Straight and steady.',
    par: 3, fabric: 'lace', tee: [0, 2.0], cup: [0, 14.7], yarn: '#d5386f',
    floor: [[[-3.9, 0.8, 0.8], [3.9, 0.8, 0.8], [3.9, 13.4], ...arc(0, 13.2, 3.9, 0.05, Math.PI - 0.05, 0.4), [-3.9, 13.4]]],
    pits: LACE,
  },
  {
    name: 'The last square', why: 'Use. Just use.',
    care: 'Made from all the others. Please do not wake the cat.',
    par: 6, fabric: 'cotton', tee: [-3.6, 1.65], cup: [0, 10.0], sag: 0.16, yarn: 'all',
    floor: [[[-4.5, 0.8, 0.5], [2.9, 0.8], [4.5, 2.4], [4.5, 15.6], [2.9, 17.2], [-2.9, 17.2], [-4.5, 15.6]]],
    walls: [
      { pts: [[-4.5, 2.45], [2.9, 2.45], [2.9, 15.55], [-2.9, 15.55], [-2.9, 5.1]], r: 0.16 },
      { pts: [[-4.5, 4.1], [-2.9, 2.45]], r: 0.16 },
      { pts: [[1.5, 2.45], [2.9, 3.9]], r: 0.16 },
    ],
    zones: [
      { pts: rect(-4.5, 0.8, 4.5, 2.45), fabric: 'flannel' },
      { pts: rect(2.9, 2.45, 4.5, 15.55), fabric: 'denim' },
      { pts: rect(-4.5, 15.55, 4.5, 17.2), fabric: 'corduroy', grain: 0 },
      { pts: rect(-4.5, 2.45, -2.9, 15.55), fabric: 'satin' },
    ],
    brain: sim => {
      const c = sim.fx = { breath: 0, tail: 0, annoyed: 0 };
      const body = NAP.map(n => sim.addCirc({ x: CATNAP.x + Math.cos(n.a) * CATNAP.R, y: CATNAP.y + Math.sin(n.a) * CATNAP.R, r: n.r, top: 1.6, e: 0.25, kind: 'cat', on: true }));
      const tail = [0, 1, 2].map(() => sim.addCirc({ r: 0.2, top: 0.6, e: 0.3, kind: 'tail' }));
      return dt => {
        c.breath = Math.sin(sim.t * 1.5); c.annoyed = Math.max(0, c.annoyed - dt * 0.4);
        body.forEach((q, i) => q.r = NAP[i].r * (1 + 0.012 * c.breath));
        for (const e of sim.events) if (e.type === 'hit' && e.kind === 'cat' && e.v > 3 && !e.seen) { e.seen = 1; c.annoyed = 1; }
        c.tail = smooth(-0.2, 0.95, Math.sin(sim.t * 1.35)) * (0.8 + 0.2 * Math.sin(sim.t * 5));       // the tip taps across the way in
        const a0 = NAP[0].a - 0.36;
        tail.forEach((q, i) => { const a = a0 - (0.1 + 0.95 * c.tail) * (i + 1) / 3, R = CATNAP.R + 0.28; sim.moveCirc(q, CATNAP.x + Math.cos(a) * R, CATNAP.y + Math.sin(a) * R, dt); });
      };
    },
  },
];
HOLES.forEach((h, i) => { h.n = i + 1; });
export const PAR = HOLES.reduce((s, h) => s + h.par, 0);
