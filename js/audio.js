// Darn: sound. The rolling ball turns a music box, so a fast putt plays fast and a slow one winds down.
import { clamp, rng } from './sim.js';

const FILES = ['purr', 'trill1', 'trill2', 'trill3', 'snip1', 'snip2', 'zip', 'needle1', 'needle2', 'thump1', 'thump2', 'thump3'];
// chords as steps of a major scale; every hole walks this tune from its own key
const CHORDS = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8], [2, 4, 6], [5, 7, 9], [1, 3, 5], [4, 6, 8]];
const PATTERN = [0, 1, 2, 3, 1, 2, 3, 2], MAJOR = [0, 2, 4, 5, 7, 9, 11], KEYS = [0, 5, 2, 7, 3, 10, 5, 0, 9, 8, 2, 7, 0, 3, 10, 5, 7, 0];
const pitch = (deg, key) => 261.63 * Math.pow(2, (key > 6 ? key - 12 : key) / 12) * Math.pow(2, Math.floor(deg / 7) + MAJOR[((deg % 7) + 7) % 7] / 12);

export class Sound {
  constructor(on = true) { this.on = on; this.buf = {}; this.key = 0; this.n = 0; this.roll = 0; this.r = rng(9); }
  start() {                                         // only allowed from a touch
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
      const c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.on ? 0.9 : 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 5; this.out.connect(lim); lim.connect(c.destination);
      const L = c.sampleRate * 1.7, ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { lp += ((this.r() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.pow(1 - i / L, 3.2); } } const v = c.createConvolver(); v.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.55; this.wet.connect(v); v.connect(this.out);
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = this.r() * 2 - 1; this.hiss = c.createBufferSource(); this.hiss.buffer = nb; this.hiss.loop = true; const f = this.hf = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7; this.hg = c.createGain(); this.hg.gain.value = 0; this.hiss.connect(f); f.connect(this.hg); this.hg.connect(this.out); this.hiss.start();
      for (const n of FILES) fetch(`snd/${n}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((y, z) => c.decodeAudioData(b, y, z))).then(b => { this.buf[n] = b; if (n === 'purr' && this.wantPurr) this.purr(this.wantPurr); }).catch(() => {});
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  set(on) { this.on = on; if (this.out) this.out.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.03); }
  hole(i) { this.key = KEYS[i]; this.n = 0; this.gone = 0; }
  // one tine of a thumb piano
  pluck(f, v = 0.3, at = 0, long = 1) {
    const c = this.ctx; if (!c || !this.on || c.state !== 'running') return; const t = c.currentTime + at, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) { p.pan.value = clamp((Math.log2(f / 400)) * 0.35, -0.6, 0.6); g.connect(p); p.connect(this.out); p.connect(this.wet); } else { g.connect(this.out); g.connect(this.wet); }
    g.gain.value = 1; for (const [m, a, d] of [[1, 1, 1.25 * long], [2.0, 0.22, 0.5 * long], [5.42, 0.13, 0.11]]) { const o = c.createOscillator(), e = c.createGain(); o.type = 'sine'; o.frequency.value = f * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * v, t + 0.003); e.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(e); e.connect(g); o.start(t); o.stop(t + d + 0.02); }
  }
  note(deg, v, at, long) { this.pluck(pitch(deg, this.key), v, at, long); }
  // called with the distance rolled since last frame
  rolled(d, sp, soft = 1) {
    if (!this.ctx) return; this.gone = (this.gone || 0) + d; while (this.gone > 0.95) { this.gone -= 0.95; const c = CHORDS[Math.floor(this.n / 8) % 8], k = PATTERN[this.n % 8], deg = k === 3 ? c[0] + 7 : c[k]; this.note(deg, clamp(0.07 + sp * 0.014, 0.07, 0.26)); if (this.n % 8 === 0) this.note(c[0] - 7, 0.16, 0, 1.4); this.n++; }
    this.hg.gain.setTargetAtTime(this.on ? clamp(sp / 17, 0, 1) * 0.09 * soft : 0, this.ctx.currentTime, 0.05); this.hf.frequency.setTargetAtTime(260 + sp * 38, this.ctx.currentTime, 0.05);
  }
  quiet() { if (this.ctx) this.hg.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
  play(n, v = 0.5, rate = 1, at = 0) { const c = this.ctx, b = this.buf[n]; if (!c || !b || !this.on || c.state !== 'running') return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(this.out); s.start(c.currentTime + at); return s; }
  purr(v) { this.wantPurr = v; const c = this.ctx; if (!c) return; if (!this.pg && this.buf.purr) { this.ps = c.createBufferSource(); this.ps.buffer = this.buf.purr; this.ps.loop = true; this.ps.loopStart = 0.06; this.ps.loopEnd = 5.98; this.pg = c.createGain(); this.pg.gain.value = 0; this.ps.connect(this.pg); this.pg.connect(this.out); this.ps.start(0, 0.06); } if (this.pg) this.pg.gain.setTargetAtTime(v, c.currentTime, 0.5); }
  tap(f = 700, v = 0.2, d = 0.05, type = 'triangle') { const c = this.ctx; if (!c || !this.on || c.state !== 'running') return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + 0.02); }
  hit(kind, v) {
    const a = clamp(v / 10, 0.06, 1); switch (kind) {
      case 'button': case 'peg': this.tap(620 + this.r() * 80, 0.34 * a, 0.055); this.tap(1500, 0.12 * a, 0.02); break;
      case 'gem': case 'rivet': case 'metal': case 'needle': case 'grommet': case 'blade': case 'zip': this.tap(1900 + this.r() * 500, 0.16 * a, 0.09, 'sine'); this.tap(3300, 0.07 * a, 0.12, 'sine'); break;
      case 'hoop': this.tap(330, 0.4 * a, 0.08); break; case 'cat': case 'paw': case 'tail': this.play('thump2', 0.5 * a, 0.7); break;
      default: this.play('thump' + (1 + Math.floor(this.r() * 3)), 0.75 * a, 0.9 + this.r() * 0.25);
    }
  }
}
