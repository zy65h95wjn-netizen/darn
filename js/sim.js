// Darn: the physics. No drawing in here, so the same code runs in the game and in the tests.
// Course space: x across, y up the screen, h is height off the table.

export const G = 20;                 // gravity, units / s^2
const ROLL = 5 / 7;                  // a rolling ball only gets 5/7 of the slope
export const BALL_R = 0.30;          // a full ball of yarn
export const BALL_MIN = 0.235;       // the smallest it unwinds to
const UNWIND = 90;                   // units of yarn from full to smallest
export const VMAX = 17;              // the hardest putt
export const CUP_R = 0.50;
export const DT = 1 / 240;

// How each cloth rolls. a: steady drag, k: drag that grows with speed.
// ax / kx: drag across the grain (corduroy). push: which way the nap leans (velvet), set per zone.
export const FEEL = {
  waffle:   { a: 3.2, k: 0.28 },
  cotton:   { a: 3.1, k: 0.27 },
  gingham:  { a: 2.9, k: 0.25 },
  corduroy: { a: 2.3, k: 0.22, ax: 7.5, kx: 1.9 },
  denim:    { a: 3.5, k: 0.28 },
  nylon:    { a: 2.0, k: 0.20 },
  satin:    { a: 0.95, k: 0.13 },
  flannel:  { a: 3.9, k: 0.33 },
  brocade:  { a: 2.9, k: 0.27 },
  velvet:   { a: 3.7, k: 0.26 },
  aida:     { a: 2.3, k: 0.22 },
  canvas:   { a: 3.3, k: 0.27 },
  knit:     { a: 4.0, k: 0.33 },
  felt:     { a: 3.9, k: 0.31 },
  silk:     { a: 1.9, k: 0.19 },
  sail:     { a: 2.7, k: 0.24 },
  lace:     { a: 2.7, k: 0.24 },
};

// ---------------------------------------------------------------- shapes

// Points are [x, y] or [x, y, r] for a rounded corner.
export function round(pts, closed = true, step = 0.22) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], r = p[2] || 0;
    if (!r || (!closed && (i === 0 || i === n - 1))) { out.push([p[0], p[1]]); continue; }
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    let ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1];
    const la = Math.hypot(ax, ay) || 1e-9, lb = Math.hypot(bx, by) || 1e-9;
    ax /= la; ay /= la; bx /= lb; by /= lb;
    const half = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by))) / 2;
    const t = Math.min(r / Math.tan(half), la * 0.499, lb * 0.499), rr = t * Math.tan(half);
    const mx = ax + bx, my = ay + by, ml = Math.hypot(mx, my) || 1, d = rr / Math.sin(half);
    const cx = p[0] + mx / ml * d, cy = p[1] + my / ml * d;
    let a0 = Math.atan2(p[1] + ay * t - cy, p[0] + ax * t - cx);
    let a1 = Math.atan2(p[1] + by * t - cy, p[0] + bx * t - cx);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const m = Math.max(2, Math.ceil(Math.abs(da) * rr / step));
    for (let j = 0; j <= m; j++) out.push([cx + Math.cos(a0 + da * j / m) * rr, cy + Math.sin(a0 + da * j / m) * rr]);
  }
  return out;
}
export const rect = (x0, y0, x1, y1, r = 0) => [[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]];
export function arc(cx, cy, r, a0, a1, step = 0.25) {
  const m = Math.max(3, Math.ceil(Math.abs(a1 - a0) * r / step)), o = [];
  for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return o;
}
export function inPoly(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const mix = (a, b, t) => a + (b - a) * t;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- the simulation

export class Sim {
  constructor(hole, seed = 7) {
    this.hole = hole;
    this.t = 0;
    this.rnd = rng(seed);
    this.cup = hole.cup;
    this.sag = hole.sag ?? 0.11;
    this.floors = hole.floor.map(p => round(p));
    this.walls = (hole.walls || []).map(w => ({ r: 0.2, top: 0.62, e: 0.72, kind: 'piping', ...w, pts: round(w.pts, !!w.closed) }));
    if (!hole.noEdge) for (const f of this.floors) this.walls.unshift({ r: 0.2, top: 0.62, e: 0.72, kind: 'piping', pts: f, closed: true });
    this.circles = (hole.circles || []).map(c => ({ top: 0.5, e: 0.8, kind: 'button', ...c }));
    this.zones = (hole.zones || []).map(z => ({ ...z, poly: z.pts && round(z.pts) }));
    this.pits = hole.pits || [];
    this.pockets = hole.pockets || [];
    this.dyn = [];                    // moving things the ball can hit
    this.events = [];
    this.b = { x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, r: BALL_R, air: false, rest: true, still: 0, state: 'play', run: 0, yarn: 0 };
    this.buildGrid();
    this.brain = hole.brain ? hole.brain(this) : null;
    this.place(hole.tee[0], hole.tee[1]);
    this.step(0.0001);
  }

  // walls go in a coarse grid so each step only looks at the near ones
  buildGrid() {
    const g = this.grid = new Map(), put = (x, y, s) => { const k = x * 1000 + y; let l = g.get(k); if (!l) g.set(k, l = []); l.push(s); };
    for (const w of this.walls) {
      const n = w.pts.length;
      for (let i = 0; i < (w.closed ? n : n - 1); i++) {
        const a = w.pts[i], b = w.pts[(i + 1) % n];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) continue;
        const s = { x1: a[0], y1: a[1], x2: b[0], y2: b[1], r: w.r, top: w.top, e: w.e, kind: w.kind, base: w.base ?? this.ground((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0) };
        const m = w.r + 0.45;
        for (let cx = Math.floor(Math.min(a[0], b[0]) - m); cx <= Math.floor(Math.max(a[0], b[0]) + m); cx++)
          for (let cy = Math.floor(Math.min(a[1], b[1]) - m); cy <= Math.floor(Math.max(a[1], b[1]) + m); cy++) put(cx, cy, s);
      }
    }
  }

  ground(x, y, t = this.t) {
    let h = this.hole.height ? this.hole.height(x, y, t) : 0;
    const dx = x - this.cup[0], dy = y - this.cup[1], d2 = dx * dx + dy * dy;
    if (d2 < 9) h -= this.sag * Math.exp(-d2 / 0.95);
    return h;
  }
  slope(x, y) {
    const e = 0.03;
    return [(this.ground(x + e, y) - this.ground(x - e, y)) / (2 * e), (this.ground(x, y + e) - this.ground(x, y - e)) / (2 * e)];
  }
  zoneAt(x, y) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (z.poly ? inPoly(x, y, z.poly) : z.at(x, y)) return z;
    }
    return null;
  }
  inside(x, y) { for (const f of this.floors) if (inPoly(x, y, f)) return true; return false; }

  place(x, y) {
    const b = this.b;
    b.x = x; b.y = y; b.vx = b.vy = b.vh = 0; b.air = false; b.rest = true; b.still = 0; b.state = 'play'; b.run = 0;
    b.h = this.ground(x, y) + b.r;
    this.safe = [x, y];
  }
  putt(angle, speed) {
    const b = this.b;
    this.safe = [b.x, b.y];
    b.vx = Math.cos(angle) * speed; b.vy = Math.sin(angle) * speed; b.rest = false; b.still = 0; b.run = 0;
    this.emit('putt', speed);
  }
  emit(type, v, more) { if (this.events.length < 64) this.events.push({ type, v, x: this.b.x, y: this.b.y, ...more }); }

  addSeg(o) { const s = { r: 0.12, top: 1, e: 0.7, kind: 'metal', on: true, x1: 0, y1: 0, x2: 0, y2: 0, u1: 0, v1: 0, u2: 0, v2: 0, seg: true, ...o }; this.dyn.push(s); return s; }
  addCirc(o) { const s = { r: 0.4, top: 1, e: 0.7, kind: 'metal', on: true, x: 0, y: 0, u: 0, v: 0, ...o }; this.dyn.push(s); return s; }
  moveSeg(s, x1, y1, x2, y2, dt) {
    if (dt > 0.001) { s.u1 = (x1 - s.x1) / dt; s.v1 = (y1 - s.y1) / dt; s.u2 = (x2 - s.x2) / dt; s.v2 = (y2 - s.y2) / dt; }
    s.x1 = x1; s.y1 = y1; s.x2 = x2; s.y2 = y2;
  }
  moveCirc(s, x, y, dt) { if (dt > 0.001) { s.u = (x - s.x) / dt; s.v = (y - s.y) / dt; } s.x = x; s.y = y; }

  // push the ball out of something and bounce it. nx, ny points at the ball.
  bounce(nx, ny, depth, e, u, v, kind) {
    const b = this.b;
    b.x += nx * depth; b.y += ny * depth;
    const rx = b.vx - u, ry = b.vy - v, vn = rx * nx + ry * ny;
    if (vn < 0) {
      const hit = -vn, ee = hit < 0.6 ? 0 : e;
      b.vx -= (1 + ee) * vn * nx; b.vy -= (1 + ee) * vn * ny;
      const tx = -ny, ty = nx, vt = (b.vx - u) * tx + (b.vy - v) * ty;      // a little grab along the wall
      b.vx -= vt * 0.03 * tx; b.vy -= vt * 0.03 * ty;
      if (hit > 0.5) this.emit('hit', hit, { kind });
      if (hit > 0.3) { b.rest = false; b.still = 0; }
    }
    if (b.rest && (u || v)) { b.rest = false; b.still = 0; }
  }
  hitSeg(s, u1 = 0, v1 = 0, u2 = 0, v2 = 0) {
    const b = this.b;
    if (b.h - b.r > s.top + (s.base || 0)) return;
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((b.x - s.x1) * dx + (b.y - s.y1) * dy) / l2, 0, 1) : 0;
    let nx = b.x - s.x1 - dx * t, ny = b.y - s.y1 - dy * t;
    const d = Math.hypot(nx, ny), m = s.r + b.r;
    if (d >= m) return;
    if (d < 1e-6) { nx = -dy; ny = dx; const q = Math.hypot(nx, ny) || 1; nx /= q; ny /= q; } else { nx /= d; ny /= d; }
    this.bounce(nx, ny, m - d, s.e, mix(u1, u2, t), mix(v1, v2, t), s.kind);
  }
  hitCirc(c, u = 0, v = 0) {
    const b = this.b;
    if (b.h - b.r > c.top + (c.base || 0)) return;
    let nx = b.x - c.x, ny = b.y - c.y; const d = Math.hypot(nx, ny), m = c.r + b.r;
    if (d >= m) return;
    if (d < 1e-6) { nx = 0; ny = -1; } else { nx /= d; ny /= d; }
    const before = b.vx * nx + b.vy * ny;
    this.bounce(nx, ny, m - d, c.e, u, v, c.kind);
    if (c.kick && before < -1.2) { b.vx += nx * c.kick; b.vy += ny * c.kick; this.emit('kick', c.kick, { id: c.id }); }
  }

  step(dt = DT) {
    const b = this.b;
    this.t += dt;
    if (this.brain) this.brain(dt);
    if (b.state === 'tunnel') {
      b.wait -= dt;
      if (b.wait <= 0) {
        const o = b.exit;
        b.state = 'play'; b.x = o.x; b.y = o.y; b.vx = Math.cos(o.a) * o.v; b.vy = Math.sin(o.a) * o.v; b.vh = o.hop || 0;
        b.h = this.ground(b.x, b.y) + b.r; b.air = b.vh > 0; b.rest = false; b.still = 0; b.immune = 0.5;
        this.emit('pop', o.v);
      }
      return;
    }
    if (b.state !== 'play') return;
    if (b.immune > 0) b.immune -= dt;
    const px = b.x, py = b.y;
    b.r = BALL_R - (BALL_R - BALL_MIN) * Math.min(1, b.yarn / UNWIND);

    if (!b.rest) b.run += dt;

    // forces
    if (b.air) {
      b.vh -= G * dt; b.h += b.vh * dt;
      if (this.hole.wind) { const w = this.hole.wind(this.t); b.vx += w[0] * dt * 0.6; b.vy += w[1] * dt * 0.6; }
    } else {
      const s = this.slope(b.x, b.y), z = this.zoneAt(b.x, b.y);
      const f = FEEL[z && z.fabric || this.hole.fabric];
      const q = 1 / (1 + s[0] * s[0] + s[1] * s[1]);
      let fx = -G * ROLL * s[0] * q, fy = -G * ROLL * s[1] * q;
      if (z && z.push) { fx += z.push[0]; fy += z.push[1]; }
      if (this.hole.wind) { const w = this.hole.wind(this.t); fx += w[0]; fy += w[1]; }
      const sx = z && z.surf ? z.surf(this.t)[0] : 0, sy = z && z.surf ? z.surf(this.t)[1] : 0;
      let rx = b.vx - sx, ry = b.vy - sy, sp = Math.hypot(rx, ry);
      const tired = b.run > 9 ? 1 + (b.run - 9) * 0.6 : 1, a = f.a * tired, F = Math.hypot(fx, fy);
      if (sp < a * dt * 1.5 && F < a) { rx = ry = 0; }
      else {
        rx += fx * dt; ry += fy * dt; sp = Math.hypot(rx, ry);
        if (sp > 1e-6) { const l = Math.max(0, sp - (a + f.k * sp) * dt) / sp; rx *= l; ry *= l; }
        if (f.ax) {                                   // corduroy: the ribs hold it on line
          const d = z && z.grain !== undefined ? z.grain : this.hole.grain || 0, cx = Math.cos(d), cy = Math.sin(d);
          const al = rx * cx + ry * cy; let ac = -rx * cy + ry * cx;
          const was = Math.abs(ac), now = Math.max(0, was - (f.ax + f.kx * was) * dt), lost = was * was - now * now;
          ac = Math.sign(ac) * now;
          const al2 = Math.sign(al || 1) * Math.sqrt(al * al + lost * 0.55);
          rx = al2 * cx - ac * cy; ry = al2 * cy + ac * cx;
        }
      }
      b.vx = rx + sx; b.vy = ry + sy;
      b.sx = s[0]; b.sy = s[1];
    }

    b.x += b.vx * dt; b.y += b.vy * dt;

    // things to hit
    const near = this.grid.get(Math.floor(b.x) * 1000 + Math.floor(b.y));
    if (near) for (let i = 0; i < near.length; i++) this.hitSeg(near[i]);
    for (const c of this.circles) this.hitCirc(c);
    for (const d of this.dyn) if (d.on) d.seg ? this.hitSeg(d, d.u1, d.v1, d.u2, d.v2) : this.hitCirc(d, d.u, d.v);
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 24) { b.vx *= 24 / sp; b.vy *= 24 / sp; }

    // height
    const g = this.ground(b.x, b.y) + b.r;
    if (b.air) {
      if (b.h <= g) {
        const s = this.slope(b.x, b.y), vg = b.vx * s[0] + b.vy * s[1], hit = vg - b.vh;
        b.h = g;
        const z = this.zoneAt(b.x, b.y), spring = z && z.spring || 0.28;
        if (hit > 1.6) { b.vh = vg + hit * spring; b.vx *= 0.95; b.vy *= 0.95; this.emit('land', hit); }
        else { b.air = false; b.vh = 0; }
      }
    } else {
      const s = this.slope(b.x, b.y), vh = b.vx * (b.sx || 0) + b.vy * (b.sy || 0), v2 = b.vx * s[0] + b.vy * s[1];
      if (vh - v2 > G * dt + 0.004 && b.h > g - 0.05 && sp > 1) { b.air = true; b.vh = vh - G * dt; b.h = Math.max(g, b.h + b.vh * dt); }
      else b.h = g;
    }

    const went = Math.hypot(b.x - px, b.y - py);
    b.yarn += went;

    // holes: the real one, then the ones that aren't
    if (this.dropIn(this.cup[0], this.cup[1], CUP_R, 9.2)) { b.state = 'sunk'; this.emit('sunk', sp); return; }
    if (!(b.immune > 0)) for (const p of this.pits) {
      if (!this.dropIn(p.x, p.y, p.r, p.v ?? 7.5)) continue;
      if (p.to) { b.state = 'tunnel'; b.wait = p.wait ?? 0.7; b.exit = { a: Math.atan2(b.vy, b.vx), v: clamp(sp * 0.5, 1.4, 3), hop: 5.2, ...p.to }; this.emit('fell', sp, { pit: p }); return; }
      b.state = 'out'; this.emit('out', sp, { why: 'pit' }); return;
    }
    if (!b.air) for (const p of this.pockets) {
      const [x1, y1, x2, y2] = p.mouth, nx = p.dir[0], ny = p.dir[1];
      const was = (px - x1) * nx + (py - y1) * ny, now = (b.x - x1) * nx + (b.y - y1) * ny;
      const al = ((b.x - x1) * (x2 - x1) + (b.y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2);
      if (was < 0 && now >= 0 && al > 0 && al < 1) {
        b.state = 'tunnel'; b.wait = p.wait ?? 0.8; b.exit = { ...p.to, v: clamp(sp * (p.keep ?? 0.8), p.min ?? 3, p.max ?? 9) }; this.emit('pocket', sp, { pocket: p }); return;
      }
    }

    // off the cloth?
    if (((this.tick = (this.tick || 0) + 1) & 3) === 0 && !this.inside(b.x, b.y) && (!b.air || b.h < g + 0.02)) { b.state = 'out'; this.emit('out', sp, { why: 'edge' }); return; }

    // stopped?
    if (!b.air && Math.hypot(b.vx, b.vy) < 0.09) { b.still += dt; if (b.still > 0.16 && !b.rest) { b.rest = true; this.emit('stop', 0); } }
    else { b.still = 0; if (b.rest && Math.hypot(b.vx, b.vy) > 0.25) b.rest = false; }
  }

  dropIn(x, y, r, vmax) {
    const b = this.b, dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
    if (d > r || b.h - b.r > this.ground(x, y) + 0.35) return false;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < vmax * (1 - 0.55 * d / r) && !(b.air && b.vh > 0.5)) return true;
    if (!b.air && sp > 2) {                          // too fast: it clips the edge and hops
      b.vx *= 0.93; b.vy *= 0.93;
      if (!b.lip || this.t - b.lip > 0.4) { b.lip = this.t; b.air = true; b.vh = 1.5 + sp * 0.08; this.emit('lip', sp); }
    }
    return false;
  }

  // back to where the last putt was taken from
  undo() { const b = this.b; this.place(this.safe[0], this.safe[1]); b.state = 'play'; }
}
