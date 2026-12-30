// Darn: the game. Aim, putt, mend, next patch.
import * as T from './three.module.min.js';
import { Sim, VMAX, DT, CUP_R, clamp, smooth, mix } from './sim.js';
import { HOLES, PAR } from './holes.js';
import { Gfx } from './gfx.js';
import { Stage } from './stage.js';
import { Quilt, QSPAN, patchAt } from './quilt.js';
import { Sound } from './audio.js';
import { P, mat, mesh, sweep, lathe, col, RAINBOW } from './kit.js';

const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), TAU = Math.PI * 2;
const TERM = (n, d) => n === 1 ? ['Invisible mend', 'You would never know.'] : d <= -2 ? ['Couture', 'Suspiciously good.'] : d === -1 ? ['Neat work', 'Tidier than the original.'] : d === 0 ? ['Good as new', 'That will do nicely.'] : d === 1 ? ['It’ll hold', 'Nobody looks that close.'] : d === 2 ? ['Darn', 'Well. It is closed.'] : d === 3 ? ['Darn it', 'It has character now.'] : ['Darn it all', 'We do not talk about this one.'];

// ------------------------------------------------------------ what gets remembered
const KEY = 'darn.v1', blank = () => ({ score: Array(18).fill(0), ace: Array(18).fill(0), trail: Array(18).fill(null), sound: true, quilts: 0, best: 0, at: 0 });
let save = blank(); try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
let cloud = null, cloudBusy = false;
function keep() { save.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} push(); }
async function push() { if (!cloud || cloudBusy) return; cloudBusy = true; const at = save.at; try { await cloud.set({ json: JSON.stringify(save), at }); } catch {} cloudBusy = false; if (save.at !== at) push(); }
(async () => { try { if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const doc = db.doc(`data/users/${id}/save`), s = await doc.get(); cloud = doc; const d = s.exists ? s.data() : null; if (d && d.at > save.at && typeof d.json === 'string') { const n = JSON.parse(d.json); if (Array.isArray(n.score) && n.score.length === 18) { save = { ...blank(), ...n }; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} if (mode === 'quilt') { quilt.paint(save); board(); } } } else if (save.at) push(); } catch {} })();

// ------------------------------------------------------------ pieces
const canvas = $('#c'), low = q.has('low'), gfx = new Gfx(canvas, { low }), snd = new Sound(save.sound);
let mode = 'load', stage = null, quilt = null, at = -1, strokes = 0, acc = 0, last = 0, ghost = null, aim = null, seq = null, cut = 0, scroll = 0, scrollV = 0, hint = 0, prev = { x: 0, y: 0 }, starts = [], fade = 0, sinceTap = 0, seen = false;
const needle = (() => { const g = new T.Group(), m = mat.metal('#f3f6fa', 0.14), b = mesh(lathe([[0, 0], [0.025, 0.14], [0.055, 0.5], [0.07, 1.4], [0.075, 2.3], [0.06, 2.62], [0, 2.68]].map(([a, y]) => [a, y]), 12), m); b.rotation.x = Math.PI / 2; g.add(b); const e = mesh(new T.CapsuleGeometry(0.022, 0.24, 3, 8), mat.matte('#4a4048')); e.rotation.x = Math.PI / 2; e.position.set(0, 0.062, 2.36); e.scale.x = 1.2; g.add(e); g.visible = false; gfx.scene.add(g); return g; })();
const DOTS = 30, dots = new T.InstancedMesh(new T.CapsuleGeometry(0.085, 0.19, 4, 10).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.12 }), DOTS); dots.count = 0; dots.frustumCulled = false; dots.castShadow = true; gfx.scene.add(dots);

// ------------------------------------------------------------ screen furniture
function tally(n, par) { let h = ''; const m = Math.max(par, n); for (let i = 0; i < m; i++) { const X = 11 + i * 17, on = i < n; h += on ? `<g stroke="${i < par ? 'var(--yarn)' : '#c8322c'}" stroke-width="3.6"><path d="M${X - 5} 7L${X + 5} 19"/><path d="M${X + 5} 7L${X - 5} 19"/></g>` : `<g stroke="#8b7a86" stroke-width="1.7" stroke-dasharray="2.6 2.6" opacity=".8"><path d="M${X - 5} 7L${X + 5} 19"/><path d="M${X + 5} 7L${X - 5} 19"/></g>`; } return `<svg viewBox="0 0 ${m * 17 + 6} 26" width="${m * 17 + 6}" height="26" fill="none" stroke-linecap="round" aria-hidden="true">${h}</svg>`; }
function hud() { const h = HOLES[at]; $('#tally').innerHTML = tally(strokes, h.par); $('#tally').setAttribute('aria-label', `${strokes} strokes, par ${h.par}`); $('#num').textContent = h.n; $('#nm').textContent = h.name; $('#hud').classList.toggle('tight', Math.max(strokes, h.par) > 4 || h.name.length > 15); document.documentElement.style.setProperty('--yarn', h.yarn === 'all' ? '#d8322f' : ({ '#fbf6ea': '#8a7850', '#fff0c4': '#9a7413', '#ffe04a': '#9c7800', '#b9f03a': '#528007', '#a9f0cb': '#1d8a5b', '#ffc62b': '#a87200', '#38cfc0': '#0f8a80', '#ff5fa8': '#d12f7e', '#ff7b45': '#d24d13', '#f2761b': '#c95806', '#ff4a2b': '#d8361a' }[h.yarn] || h.yarn)); $('#pinit').hidden = strokes < Math.max(8, h.par + 4) || !!seq; }
// room for the notch and the home bar
let insets = null; const inset = () => insets || (insets = [parseFloat(getComputedStyle($('#hud')).paddingTop) - 10 || 0, parseFloat(getComputedStyle($('#home')).paddingBottom) - 16 || 0]);
const show = (id, on) => $(id).classList.toggle('on', on);
function label(o) { $('#tag h2').textContent = o.title; $('#tag .why').textContent = o.why; $('#tag .care').textContent = o.care || ''; $('#tag .care').hidden = !o.care; $('#tag .top').innerHTML = o.top || ''; $('#tag .btns').innerHTML = (o.btns || []).map(([t, id, main]) => `<button id="${id}" class="${main ? 'main' : ''}">${t}</button>`).join(''); for (const [, id, , f] of o.btns || []) $('#' + id).onclick = e => { e.stopPropagation(); snd.start(); snd.tap(520, 0.12); f(); }; $('#tag').classList.toggle('low', !!o.low); show('#tag', true); }
function board() {
  const done = save.score.filter(Boolean).length, tot = save.score.reduce((a, b) => a + b, 0), par = HOLES.reduce((s, h, i) => s + (save.score[i] ? h.par : 0), 0), d = tot - par;
  $('#sum').innerHTML = done === 0 ? 'Eighteen holes. All of them need mending.' : `<b>${done}</b> of 18 mended <i></i> <b>${tot}</b> strokes <i></i> <b class="${d < 0 ? 'under' : d > 0 ? 'over' : ''}">${d === 0 ? 'even par' : d > 0 ? d + ' over' : -d + ' under'}</b>${done === 18 && save.best ? ` <i></i> best <b>${save.best}</b>` : ''}`;
  const n = nextHole(); $('#play').textContent = done === 0 ? 'Start mending' : done === 18 ? 'Admire it' : `Mend no. ${n + 1}`; $('#again').hidden = done === 0; $('#snd').textContent = save.sound ? 'Sound on' : 'Sound off';
}
const nextHole = (from = -1) => { for (let k = 1; k <= 18; k++) { const i = (from + k) % 18; if (!save.score[i]) return i; } return -1; };
const veil = (f) => { if (fade) return; fade = 1; $('#veil').classList.add('on'); setTimeout(() => { f(); requestAnimationFrame(() => requestAnimationFrame(() => { $('#veil').classList.remove('on'); fade = 0; })); }, 300); };

// ------------------------------------------------------------ the quilt screen
let atlas = null;
function toQuilt(o = {}) {
  if (stage) { gfx.scene.remove(stage.root); stage.dispose(); stage = null; } if (quilt) { gfx.scene.remove(quilt.root); quilt.dispose(); } at = -1; aim = null; seq = null; needle.visible = false; dots.count = 0; snd.quiet();
  quilt = new Quilt(atlas, save, { low }); gfx.scene.add(quilt.root); mode = 'quilt'; gfx.sun.light.angle = gfx.w > gfx.h * 0.8 ? 1.0 : 0.62; gfx.look.yaw = gfx.look.pitch = 0; show('#hud', false); show('#tag', false); show('#home', true); $('#pinit').hidden = true; board(); scroll = 0; scrollV = 0; quiltCam(); gfx.snap();
  sinceTap = 0; quilt.intro = o.write ? 0 : 1; if (o.write) quilt.write(0); quilt.sel = nextHole(); if (o.done) finale();
}
function quiltCam() { const tall = gfx.h / gfx.w > 1; gfx.frame([QSPAN.x0 - 0.2, QSPAN.y0 - 0.1, QSPAN.x1 + 0.2, QSPAN.y1 + 6.3], 14 + inset()[0], 142 + inset()[1], tall ? 1.16 : 1.2); gfx.aim(null); gfx.goal.at.z += scroll; gfx.goal.pos.z += scroll; if (quilt && quilt.lean) { const c = patchAt(17), k = quilt.lean, e = 0.86, D = tall ? 19 : 20, X = c.x - 0.7, Y = c.y - (tall ? 2.3 : 1.0); gfx.goal.at.lerp(P(X, Y, 0), k); v3.copy(P(X, Y, 0)); v3.y += Math.sin(e) * D; v3.z += Math.cos(e) * D; gfx.goal.pos.lerp(v3, k); } if (gfx.pm) gfx.pm.uniforms.band.value.set(0.5, 0.45, 0.12, 4); }
function finale() { seq = { k: 'finale', t: 0 }; }
function endCard() { const tot = save.score.reduce((a, b) => a + b, 0), d = tot - PAR, aces = save.ace.filter(Boolean).length; label({ low: true, top: '', title: d < 0 ? 'Better than new' : d === 0 ? 'Good as new' : d < 12 ? 'Good for another fifty years' : 'Still warm, though', why: `${tot} strokes for eighteen holes, ${d === 0 ? 'even par' : d > 0 ? d + ' over' : -d + ' under'}${aces ? `, with ${aces} invisible mend${aces > 1 ? 's' : ''}` : ''}. She has already claimed it.`, btns: [['Leave her be', 'b1', 1, () => { show('#tag', false); show('#home', true); quilt.lean = 0; }]] }); }

// ------------------------------------------------------------ a patch
function toHole(i) {
  if (quilt) { gfx.scene.remove(quilt.root); quilt.dispose(); quilt = null; } if (stage) { gfx.scene.remove(stage.root); stage.dispose(); }
  at = i; strokes = 0; gfx.sun.light.angle = gfx.w > gfx.h * 0.8 ? 0.95 : 0.40; stage = new Stage(i, { low }); gfx.scene.add(stage.root); ghost = new Sim(HOLES[i]); ghost.brain = null; ghost.dyn = []; ghost.emit = () => {}; mode = 'play'; acc = 0; aim = null; seq = null; cut = 0; starts = [0]; needle.visible = false; dots.count = 0; const c = dots.material; c.color.set(HOLES[i].yarn === 'all' ? '#ffffff' : HOLES[i].yarn); c.emissive.set(HOLES[i].yarn === 'all' ? '#ffffff' : HOLES[i].yarn); c.emissiveIntensity = 0.25;
  const b = stage.sim.b; stage.trail.add(b.x, b.y, b.h - b.r); prev = { x: b.x, y: b.y }; holeCam(); gfx.look.yaw = gfx.look.pitch = 0; gfx.aim(b); gfx.snap(); gfx.cam.position.y += 6; gfx.cam.position.z += 5; hud(); show('#home', false); show('#hud', true); snd.hole(i); snd.purr(i === 17 ? 0.16 : 0);
  const h = HOLES[i]; label({ top: `<span>No. ${h.n}</span><span>${tally(0, h.par)}</span>`, title: h.name, why: h.why, care: h.care }); clearTimeout(label.t); label.t = setTimeout(() => { if (mode === 'play' && !seq) show('#tag', false); }, 5200); hint = i === 0 && !save.score.some(Boolean) ? 1 : 0;
}
function holeCam() { const x = [], y = []; for (const f of stage.sim.floors) for (const p of f) { x.push(p[0]); y.push(p[1]); } const extra = at === 8 ? 1.2 : 0; gfx.frame([Math.min(...x) - 0.35, Math.min(...y) - 0.35, Math.max(...x) + 0.35, Math.max(...y) + 0.6 + extra], 96 + inset()[0], 40 + inset()[1], 0.93); if (gfx.pm) gfx.pm.uniforms.band.value.set(0.5, 0.37, 0.28, 4.5); }
const canPutt = () => mode === 'play' && !seq && stage && stage.sim.b.rest && stage.sim.b.state === 'play';
function putt(a, p) {
  if (!canPutt() || p <= 0) return; strokes++; const s = stage.sim; s.putt(a, mix(1.3, VMAX, Math.pow(p, 1.12))); starts.push(stage.trail.pts.length); hud(); aim = null; dots.count = 0; needle.kick = 0.12; hint = 0; show('#tag', false); snd.start(); snd.play('thump1', 0.35 + 0.5 * p, 1.25);
}
function sunk() {
  snd.quiet(); const h = HOLES[at], first = !save.score[at], better = first || strokes < save.score[at]; const tr = []; let lx = 1e9, ly = 1e9; for (const p of stage.trail.pts) { if (p.gap) { tr.push(null, null); lx = 1e9; } if (Math.hypot(p.x - lx, p.y - ly) > 0.45) { tr.push(Math.round(p.x * 10), Math.round(p.y * 10)); lx = p.x; ly = p.y; } } tr.push(Math.round(h.cup[0] * 10), Math.round(h.cup[1] * 10));
  if (better) { save.score[at] = strokes; save.ace[at] = strokes === 1 ? 1 : 0; save.trail[at] = tr.slice(-700); } const full = save.score.every(Boolean); if (full && better) { const t = save.score.reduce((a, b) => a + b, 0); if (first) save.quilts++; if (!save.best || t < save.best) save.best = t; } keep(); redo = full && !better; seq = { k: 'mend', t: 0, x: stage.sim.b.x, y: stage.sim.b.y, h: stage.sim.b.h, i: 0, better, first }; needle.visible = false; $('#pinit').hidden = true;
}
function result() {
  const h = HOLES[at], d = strokes - h.par, [t, w] = seq?.pinned ? ['Safety pin', 'We will come back to this one.'] : TERM(strokes, d), n = nextHole(at); seq = { k: 'done', t: 0 }; const go = n < 0 ? ['See the quilt', 'b1', 1, () => veil(() => toQuilt({ done: !redo }))] : [`On to no. ${n + 1}`, 'b1', 1, () => veil(() => toHole(n))];
  label({ low: true, top: `<span>No. ${h.n}</span><span>${tally(strokes, h.par)}</span>`, title: t, why: w, care: `${strokes} stroke${strokes === 1 ? '' : 's'}, ${d === 0 ? 'even par' : d > 0 ? d + ' over par' : -d + ' under par'}`, btns: [go, ['Do it over', 'b2', 0, () => veil(() => toHole(at))]] });
}
function pinIt() { if (mode !== 'play' || seq) return; const h = HOLES[at]; strokes = Math.max(strokes, h.par + 5); if (!save.score[at]) { save.score[at] = strokes; save.trail[at] = null; } keep(); aim = null; dots.count = 0; const c = h.cup, H = stage.cupH + 0.1, m = mat.metal('#f1d27a', 0.18), pts = [[-0.95, 0.12], [-0.3, 0.2], [0.6, 0.18], [0.95, 0.1], [1.02, -0.12], [0.82, -0.22], [0.72, -0.02], [0.86, 0.06], [0.7, -0.2], [0, -0.2], [-0.9, -0.12]].map(([x, y], i) => P(c[0] + x, c[1] + y, H + 0.12 * Math.sin(i / 10 * Math.PI))); stage.root.add(mesh(sweep(new T.CatmullRomCurve3(pts).getPoints(70), 0.055, { sides: 7 }), m)); const cap = mesh(new T.CapsuleGeometry(0.17, 0.2, 4, 12), m); cap.rotation.x = Math.PI / 2; cap.position.copy(P(c[0] - 0.98, c[1], H)); stage.root.add(cap); snd.tap(1800, 0.2, 0.1, 'sine'); seq = { k: 'pin', t: 0, pinned: true }; hud(); }

// ------------------------------------------------------------ fingers, mouse
const ptr = new Map(), v3 = new T.Vector3(), ray = new T.Raycaster(), v2 = new T.Vector2(); let drag = null, look0 = null;
const ground = (sx, sy, h) => { v2.set(sx / gfx.w * 2 - 1, 1 - sy / gfx.h * 2); ray.setFromCamera(v2, gfx.cam); const o = ray.ray.origin, d = ray.ray.direction, t = (h - o.y) / d.y; return [o.x + d.x * t, -(o.z + d.z * t)]; };
const full = () => Math.min(gfx.w, gfx.h) * 0.46;
function aimFrom(dx, dy) { const b = stage.sim.b, l = Math.hypot(dx, dy), p = clamp((l - 14) / full(), 0, 1); if (p <= 0) { aim = null; return; } v3.set(b.x, b.h, -b.y).project(gfx.cam); const sx = (v3.x + 1) / 2 * gfx.w, sy = (1 - v3.y) / 2 * gfx.h, k = 60 / l, g = ground(sx - dx * k, sy - dy * k, b.h); aim = { a: Math.atan2(g[1] - b.y, g[0] - b.x), p }; }
canvas.addEventListener('pointerdown', e => { snd.start(); sinceTap = 0; if (mode === 'play' && !seq) show('#tag', false); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {} if (ptr.size === 2 || e.button === 2) { drag = null; aim = null; look0 = null; } else drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, id: e.pointerId, late: !canPutt() }; });
canvas.addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY;
  if (ptr.size >= 2 || (!drag && ptr.size)) { if (mode === 'play') { gfx.look.yaw = clamp(gfx.look.yaw - dx / ptr.size * 0.005, -1.1, 1.1); gfx.look.pitch = clamp(gfx.look.pitch - dy / ptr.size * 0.004, -0.42, 0.5); } return; }   // up looks down: inverted
  if (!drag || drag.id !== e.pointerId) return; drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
  if (mode === 'quilt') { if (drag.moved > 8) { const k = gfx.base.D * 2 * Math.tan(gfx.cam.fov * Math.PI / 360) / gfx.h; scroll = clamp(scroll - dy * k, -scrollMax(), scrollMax()); scrollV = -dy * k; } }
  else if (mode === 'play') { if (drag.late && canPutt()) { drag.late = false; drag.sx = e.clientX; drag.sy = e.clientY; } if (canPutt()) aimFrom(e.clientX - drag.sx, e.clientY - drag.sy); }
});
const scrollMax = () => 0.8;
const up = e => { const had = drag && drag.id === e.pointerId; ptr.delete(e.pointerId); if (!had) return; const d = drag; drag = null; if (e.type === 'pointercancel') { aim = null; return; } if (mode === 'quilt' && d.moved < 9 && !seq) { v2.set(e.clientX / gfx.w * 2 - 1, 1 - e.clientY / gfx.h * 2); ray.setFromCamera(v2, gfx.cam); const i = quilt.pick(ray); if (i >= 0) { snd.start(); snd.tap(560, 0.14); veil(() => toHole(i)); } } else if (mode === 'play') { if (aim) putt(aim.a, aim.p); else if (d.moved < 9 && seq) { if (seq.k === 'mend' && seq.t > 0.5) seq.t = Math.max(seq.t, 2.3); } } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
for (const t of ['touchstart', 'touchmove', 'gesturestart']) canvas.addEventListener(t, e => e.preventDefault(), { passive: false });

// ------------------------------------------------------------ keys and controller
const keys = {}; addEventListener('keydown', e => { keys[e.key] = 1; if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault(); if (e.key === ' ' || e.key === 'Enter') { if (e.target.tagName === 'BUTTON') return; press(); } if (e.key === 'Escape') back(); }); addEventListener('keyup', e => { keys[e.key] = 0; });
let ka = { a: Math.PI / 2, p: 0.4, on: 0 }, was = [];
const mainButton = () => { const b = $('#tag.on .btns .main') || ($('#home.on') && $('#play')); if (b) { b.click(); return true; } return false; };
function press() { snd.start(); if (mode === 'play' && canPutt()) { if (ka.on || aim) putt(aim ? aim.a : ka.a, aim ? aim.p : ka.p); ka.on = 0; } else mainButton(); }
const back = () => { if (mode === 'play' && !fade) veil(() => toQuilt()); };
function pads(dt) {
  if (canPutt()) { const f = keys.Shift ? 0.35 : 1; if (keys.ArrowLeft || keys.ArrowRight || keys.ArrowUp || keys.ArrowDown) { if (!ka.on) { const b = stage.sim.b, c = HOLES[at].cup; ka.a = Math.atan2(c[1] - b.y, c[0] - b.x); } ka.on = 1; ka.a += ((keys.ArrowLeft || 0) - (keys.ArrowRight || 0)) * dt * 1.4 * f; ka.p = clamp(ka.p + ((keys.ArrowUp || 0) - (keys.ArrowDown || 0)) * dt * 0.6 * f, 0.03, 1); } if (ka.on && !drag) aim = { a: ka.a, p: ka.p }; }
  let list = []; try { list = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; } catch {} const g = list[0]; if (!g) return; const ax = i => Math.abs(g.axes[i] || 0) > 0.14 ? g.axes[i] : 0, bt = i => g.buttons[i]?.pressed, hit = i => bt(i) && !was[i], lx = ax(0), ly = ax(1), m = Math.min(1, Math.hypot(lx, ly));
  if (mode === 'play') { gfx.look.yaw = clamp(gfx.look.yaw - ax(2) * dt * 1.8, -1.1, 1.1); gfx.look.pitch = clamp(gfx.look.pitch - ax(3) * dt * 1.4, -0.42, 0.5); if (canPutt() && !drag) { if (m > 0.2) { aimFrom(lx * full() * 1.02 * m + lx * 14, ly * full() * 1.02 * m + ly * 14); pads.on = 1; if (hit(0) && aim) { snd.start(); putt(aim.a, aim.p); } } else if (pads.on) { aim = null; pads.on = 0; } } if (hit(0) && !canPutt()) press(); if (hit(1)) back(); if (hit(3)) { gfx.look.yaw = gfx.look.pitch = 0; } }
  else if (mode === 'quilt' && !fade) { if (quilt.sel < 0) quilt.sel = 0; const s = quilt.sel; if (hit(12) && s > 2) quilt.sel -= 3; if (hit(13) && s < 15) quilt.sel += 3; if (hit(14) && s % 3) quilt.sel--; if (hit(15) && s % 3 < 2) quilt.sel++; if (quilt.sel !== s) { snd.tap(480, 0.08); quilt.pad = 1; } if (hit(0)) { snd.start(); if ($('#tag.on')) mainButton(); else { const i = quilt.sel; veil(() => toHole(i)); } } }
  was = g.buttons.map(b => b.pressed);
}

// ------------------------------------------------------------ aiming thread and needle
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S1 = new T.Vector3();
function drawAim(dt, t) {
  const b = stage.sim.b; if (needle.kick > 0) { needle.kick -= dt; needle.back = Math.max(0.1, (needle.back || 1) - dt * 30); placeNeedle(b0.x, b0.y, b0.h, needle.a, needle.back); if (needle.kick <= 0) needle.visible = false; }
  if (!aim) { dots.count = 0; if (!(needle.kick > 0)) needle.visible = false; return; }
  b0 = { x: b.x, y: b.y, h: b.h }; needle.a = aim.a; needle.back = 0.42 + aim.p * 1.9 + Math.sin(t * 22) * 0.03 * smooth(0.85, 1, aim.p); needle.visible = true; placeNeedle(b.x, b.y, b.h, aim.a, needle.back);
  const g = ghost; Object.assign(g.b, b); g.t = stage.sim.t; g.dyn = stage.sim.dyn.filter(d => d.on && (d.kind === 'cat' || d.kind === 'zip')); g.safe = [...stage.sim.safe]; g.b.vx = Math.cos(aim.a) * mix(1.3, VMAX, Math.pow(aim.p, 1.12)); g.b.vy = Math.sin(aim.a) * mix(1.3, VMAX, Math.pow(aim.p, 1.12)); g.b.rest = false; g.b.run = 0; const long = 2.2 + aim.p * 5.2; let d = 0, next = 0.62, n = 0, px = b.x, py = b.y; const gap = 0.40, off = (t * 0.9) % gap; next += off;
  for (let i = 0; i < 420 && d < long && n < DOTS; i++) { g.step(DT); if (g.b.state !== 'play' || g.b.rest) break; const s = Math.hypot(g.b.x - px, g.b.y - py); d += s; if (d >= next && s > 0) { const k = clamp(1 - (d / long) ** 2, 0.12, 1) * smooth(0.5, 0.8, d); E.set(0, Math.atan2(g.b.x - px, -(g.b.y - py)), 0); Q.setFromEuler(E); M.compose(P(g.b.x, g.b.y, Math.max(g.b.h - g.b.r, g.ground(g.b.x, g.b.y)) + 0.075), Q, S1.set(k, k, 0.4 + 0.6 * k)); dots.setMatrixAt(n, M); if (HOLES[at].yarn === 'all') dots.setColorAt(n, col(RAINBOW[n % 8])); n++; next += gap; } px = g.b.x; py = g.b.y; }
  dots.count = n; dots.instanceMatrix.needsUpdate = true; if (dots.instanceColor) dots.instanceColor.needsUpdate = true; g.events.length = 0;
}
let b0 = { x: 0, y: 0, h: 0 }, redo = false;
function placeNeedle(x, y, h, a, back) { needle.position.set(x - Math.cos(a) * back, h + 0.05 + back * 0.16, -(y - Math.sin(a) * back)); needle.rotation.set(0, 0, 0); needle.rotation.order = 'YXZ'; needle.rotation.y = Math.atan2(-Math.cos(a), Math.sin(a)); needle.rotation.x = -0.22; }

// ------------------------------------------------------------ what just happened
function events() {
  const S = stage.sim; for (const e of S.events) {
    switch (e.type) {
      case 'hit': snd.hit(e.kind, e.v); if (!['piping', 'seam', 'cat'].includes(e.kind)) stage.bumped(e.x, e.y, e.v); if (e.kind === 'cat' && e.v > 3) snd.play('trill1', 0.4, 0.92); break;
      case 'land': snd.play('thump3', clamp(e.v / 8, 0.1, 0.8), 0.85); break; case 'lip': snd.tap(300, 0.14, 0.07); break;
      case 'pocket': case 'fell': snd.play('thump2', 0.6, 0.65); snd.quiet(); stage.gap = 1; break; case 'pop': snd.tap(420, 0.22, 0.08); snd.play('thump1', 0.4, 1.4); stage.gap = 2; break;
      case 'snip': snd.play(Math.random() < 0.5 ? 'snip1' : 'snip2', 0.3); break; case 'needle': snd.play(Math.random() < 0.5 ? 'needle1' : 'needle2', 0.22); break;
      case 'wind': snd.play('trill' + (1 + Math.floor(Math.random() * 3)), 0.32, 1.05); break; case 'swat': snd.play('thump2', 0.3, 1.5); break;
      case 'out': snd.quiet(); seq = { k: 'reel', t: 0, n: stage.trail.pts.length, x: S.b.x, y: S.b.y, h: S.b.h, why: e.why }; snd.play('thump2', 0.4, 0.6); break;
      case 'sunk': sunk(); break; case 'stop': snd.quiet(); break;
    }
  } S.events.length = 0;
}

// ------------------------------------------------------------ sequences: the mend, the reel-in, the ending
function sequence(dt) {
  if (!seq) return; seq.t += dt; const t = seq.t;
  if (seq.k === 'mend') {
    const B = stage.ball, c = HOLES[at].cup; if (t < 0.32) { const k = t / 0.32; B.position.copy(P(mix(seq.x, c[0], Math.min(1, k * 1.6)), mix(seq.y, c[1], Math.min(1, k * 1.6)), seq.h - k * k * 0.95)); } else if (!stage.hideBall) { stage.hideBall = true; stage.trail.add(c[0], c[1], stage.cupH - 0.5); snd.play('thump3', 0.8, 0.7); }
    const w = clamp((t - 0.5) / 1.55, 0, 1); stage.darn.visible = w > 0; stage.darn.userData.reveal(w); const n = Math.floor(w * 18); while (seq.i < n) { const k = seq.i++; snd.note([0, 2, 4, 7, 9, 11, 14, 11, 9, 7, 9, 11, 14, 16, 14, 11, 14, 16][k] - 7, 0.10 + k * 0.006); }
    if (w >= 1 && !seq.pat) { seq.pat = 1; for (const [d, a] of [[-7, 0], [0, 0.03], [2, 0.09], [4, 0.15], [7, 0.22], [9, 0.30]]) snd.note(d, 0.2, a, 1.8); if (strokes === 1) for (let i = 0; i < 9; i++) snd.note(14 + [0, 2, 4, 7, 9, 7, 4, 2, 7][i], 0.09, 0.45 + i * 0.07); }
    const pat = clamp((t - 2.05) / 0.28, 0, 1); stage.darn.scale.y = 1 - 0.25 * Math.sin(pat * Math.PI); stage.flag.position.y = stage.cupH + 5 * smooth(0.35, 1.1, t) ** 2; stage.flag.visible = t < 1.1; if (t > 2.45) result();
  } else if (seq.k === 'pin') { if (t > 0.9) result(); }
  else if (seq.k === 'reel') {
    const B = stage.ball, S = stage.sim, k = clamp((t - 0.35) / 0.55, 0, 1), from = starts[starts.length - 1] || 0; if (t < 0.35) { const f = t / 0.35; B.position.copy(P(seq.x, seq.y, seq.h - (seq.why === 'pit' ? f * f * 1.1 : f * f * 0.3))); } else { const n = Math.max(from, Math.round(mix(seq.n, from, smooth(0, 1, k)))), p = stage.trail.pts[Math.min(n, stage.trail.pts.length - 1)] || { x: S.safe[0], y: S.safe[1], h: 0 }; B.position.copy(P(p.x, p.y, p.h + S.b.r + Math.sin(k * Math.PI) * 0.9)); stage.trail.cut(Math.max(1, n)); }
    if (k >= 1) { S.undo(); S.events.length = 0; prev = { x: S.b.x, y: S.b.y }; stage.gap = 0; seq = null; }
  } else if (seq.k === 'finale') { if (t > 0.1 && !seq.a) { seq.a = 1; show('#home', false); snd.hole(0); [0, 2, 4, 7, 5, 4, 2, 4, 3, 5, 7, 9, 7, 5, 4, 2, 0, 4, 7, 11, 14].forEach((d, i) => snd.note(d - (i % 4 ? 0 : 7), 0.18, 0.5 + i * 0.27, 1.8)); snd.purr(0.30); } quilt.lean = smooth(3.2, 6.2, t); if (t > 6.6 && !seq.b) { seq.b = 1; endCard(); seq = null; } }
}

// ------------------------------------------------------------ every frame
let slow = 0, frames = 0, tried = null;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = clamp(raw || 0.016, 0.001, 0.05); last = now; if (document.hidden) return; tick(dt, now / 1000);
  if (raw < 0.2) { frames++; slow += raw; if (frames === 50) { const ms = slow / frames * 1000; frames = slow = 0; if (mode !== 'play' || tried === 'done') return;
    // too slow: draw fewer pixels. If that changes nothing the phone is holding the rate itself (Low Power Mode), so put the sharpness back.
    if (tried && ms > tried.ms * 0.88) { gfx.sharp = tried.s; tried = 'done'; gfx.inner(); } else if (ms > 21 && gfx.sharp > 0.6) { tried = { ms, s: gfx.sharp }; gfx.sharp -= 0.18; gfx.inner(); } else tried = null; } }
}
function tick(dt, t) {
  pads(dt); sinceTap += dt;
  if (mode === 'quilt') {
    if (quilt.intro < 1) { quilt.intro = Math.min(1, quilt.intro + dt / 2.6); const k = quilt.intro, e = k * k * (3 - 2 * k); quilt.write(e); const n = Math.floor(e * 14); if (n > (quilt.n || 0)) { quilt.n = n; snd.note(n - 5, 0.1); } } if (!drag) { scroll += scrollV; scrollV *= Math.exp(-dt * 6); scroll = clamp(scroll, -scrollMax(), scrollMax()); } quiltCam(); quilt.sync(dt); gfx.ease(dt, quilt.lean !== undefined ? 3.2 : 9); sequence(dt);
    ring(t);
  } else if (mode === 'play') {
    acc += dt; let n = 0; const S = stage.sim, b = S.b; while (acc >= DT && n < 16) { if (!seq || seq.k === 'done' || seq.k === 'pin') S.step(DT); else { const st = b.state; b.state = 'held'; S.step(DT); b.state = st; } acc -= DT; n++; if (S.events.length) { events(); if (seq) break; } } if (n >= 16) acc = 0;
    if (!seq || seq.k !== 'done') { const d = Math.hypot(b.x - prev.x, b.y - prev.y), sp = Math.hypot(b.vx, b.vy); if (b.state === 'play' && !seq) { if (stage.gap === 2) { stage.trail.add(b.x, b.y, S.ground(b.x, b.y), true); prev = { x: b.x, y: b.y }; stage.gap = 0; } else if (!stage.gap && !b.rest) { snd.rolled(d > 2 ? 0 : d, sp, b.air ? 0.1 : 1); const last = stage.trail.pts[stage.trail.pts.length - 1], g = b.h - b.r; if (last && Math.hypot(b.x - last.x, b.y - last.y) > 0.16) stage.trail.add(b.x, b.y, g); else stage.trail.head(b.x, b.y, g); prev = { x: b.x, y: b.y }; } } }
    stage.sync(dt); sequence(dt); if (mode !== 'play' || !stage) return;
    if (!ptr.size || drag) { const k = Math.exp(-dt * (drag || !b.rest ? 1.2 : 0.35)); if (ptr.size < 2) { gfx.look.yaw *= k; gfx.look.pitch *= k; } }
    const lean = seq && (seq.k === 'mend' || seq.k === 'done') ? smooth(0.1, 1.1, seq.k === 'done' ? 9 : seq.t) * 0.62 : 0; gfx.aim(b, lean, HOLES[at].cup); gfx.ease(dt, lean ? 3.2 : 5); drawAim(dt, t); sel.visible = false; finger(t);
  }
  gfx.render(t);
}
// a hoop of thread round the patch that is up next
const sel = mesh(new T.BufferGeometry(), mat.cord('#ffd75a'), true); sel.geometry = sweep([[-2.12, -2.12], [2.12, -2.12], [2.12, 2.12], [-2.12, 2.12]].flatMap(([x, y], i, a) => { const [X, Y] = a[(i + 1) % 4]; return Array.from({ length: 18 }, (_, k) => P(mix(x, X, k / 18), mix(y, Y, k / 18), 0)); }), 0.11, { closed: true, sides: 7 }); sel.visible = false; gfx.scene.add(sel);
function ring(t) { const i = quilt.sel; sel.visible = i >= 0 && !(seq && seq.k === 'finale') && (quilt.pad || save.score.filter(Boolean).length < 18); if (!sel.visible) return; const p = patchAt(i); sel.position.copy(P(p.x, p.y, 0.34)); sel.scale.setScalar(1 + 0.012 * Math.sin(t * 3)); }
// first hole only: a ghost finger shows the pull
function finger(t) { const f = $('#finger'), on = hint && !drag && !aim && canPutt() && !$('#tag.on .btns button'); f.classList.toggle('on', !!on); if (!on) return; const k = (t % 2.4) / 2.4, y = smooth(0.12, 0.6, k) * 120, o = smooth(0, 0.1, k) * (1 - smooth(0.72, 0.86, k)); f.style.transform = `translate(${gfx.w * 0.5}px, ${gfx.h * 0.66 + y}px)`; f.style.opacity = o; }

function layout() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === gfx.w && h === gfx.h)) return; insets = null; gfx.size(); if (mode === 'quilt') { quiltCam(); gfx.snap(); } else if (mode === 'play') { holeCam(); gfx.aim(stage.sim.b); gfx.snap(); } }
addEventListener('resize', layout); if (window.ResizeObserver) new ResizeObserver(layout).observe(canvas);
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 400); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); if (snd.ctx) snd.ctx.resume().catch(() => {}); } else if (snd.ctx) snd.ctx.suspend().catch(() => {}); });

$('#play').onclick = () => { snd.start(); snd.tap(520, 0.12); const n = nextHole(); if (n < 0) finale(); else veil(() => toHole(n)); };
$('#snd').onclick = () => { snd.start(); save.sound = !save.sound; snd.set(save.sound); keep(); board(); if (save.sound) snd.note(4, 0.25); };
$('#again').onclick = () => { $('#sure').hidden = false; }; $('#no').onclick = () => { $('#sure').hidden = true; };
$('#yes').onclick = () => { $('#sure').hidden = true; save.score.fill(0); save.ace.fill(0); save.trail.fill(null); keep(); snd.play('zip', 0.4); quilt.paint(save); quilt.sel = 0; board(); };
$('#back').onclick = () => { snd.start(); snd.tap(480, 0.1); back(); }; $('#pinit').onclick = () => { snd.start(); pinIt(); }; $('#num').parentElement.onclick = () => { if (mode === 'play' && !seq) { const h = HOLES[at]; label({ top: `<span>No. ${h.n}</span><span>${tally(strokes, h.par)}</span>`, title: h.name, why: h.why, care: h.care }); } };
$('#tag').addEventListener('pointerdown', () => { if (!$('#tag .btns button')) show('#tag', false); });

const im = new Image(); im.onload = () => { atlas = im; toQuilt({ write: true }); const n = +q.get('hole'); if (n >= 1 && n <= 18) toHole(n - 1); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 700); last = performance.now(); requestAnimationFrame(frame); window.darn = { get mode() { return mode; }, get stage() { return stage; }, get quilt() { return quilt; }, get seq() { return seq; }, get save() { return save; }, get strokes() { return strokes; }, get aim() { return aim; }, gfx, snd, putt, toHole, toQuilt, tick, canPutt, board, keep }; }; im.onerror = () => { $('#load p').textContent = 'The quilt did not load. Please try again.'; }; fetch('img/quilt.jpg').then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { im.src = URL.createObjectURL(b); }).catch(() => { im.src = 'img/quilt.jpg'; });
