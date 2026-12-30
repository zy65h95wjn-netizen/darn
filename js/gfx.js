// Darn: the camera, the window light and a macro-lens finish.
import * as T from './three.module.min.js';
import { Sun, roomLight, P } from './kit.js';
import { detailArray, shared } from './fabric.js';
import { clamp } from './sim.js';

export class Gfx {
  constructor(canvas, { low = false } = {}) {
    this.canvas = canvas; this.low = low;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: low, powerPreference: 'high-performance', alpha: false });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.0; r.setClearColor('#d9c7b2');
    shared.tDet.value = detailArray(low ? 128 : 256);
    this.scene = new T.Scene(); this.scene.environment = roomLight(r); this.scene.environmentIntensity = 0.42;
    this.sun = new Sun(r, low ? 1024 : 2048); this.scene.add(this.sun.light, this.sun.light.target); this.hemi = new T.HemisphereLight('#dfeaff', '#d8b79c', 0.92); this.scene.add(this.hemi);
    this.cam = new T.PerspectiveCamera(26, 1, 2, 160); this.look = { yaw: 0, pitch: 0 }; this.goal = { pos: new T.Vector3(0, 30, 20), at: new T.Vector3(0, 0, -8) }; this.at = this.goal.at.clone(); this.pr = Math.min(window.devicePixelRatio || 1, 2); this.sharp = 1;
    if (!low) {
      this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }); this.post = new T.Scene(); this.pcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.pm = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture }, px: { value: new T.Vector2() }, band: { value: new T.Vector4(0.5, 0.36, 0.30, 5) }, dim: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform vec4 band; uniform float dim;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main(){ float d = max(0.0, abs(v.y - band.x) - band.y) / band.z; float R = clamp(d, 0.0, 1.0); R = R * R * band.w; vec3 c = texture2D(t, v).rgb;
            if (R > 0.3) { float w = 1.0, a0 = hash(gl_FragCoord.xy) * 6.283; for (int i = 1; i < 20; i++) { float f = float(i), r = sqrt(f / 20.0), a = f * 2.39996 + a0; vec3 s = min(texture2D(t, v + vec2(cos(a), sin(a)) * r * R * px).rgb, vec3(4.0)); c += s; w += 1.0; } c /= w; }
            vec2 q = v - 0.5; c *= 1.0 - 0.30 * smoothstep(0.32, 0.86, length(q * vec2(0.85, 1.0))); c *= 1.0 - dim;
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            gl_FragColor.rgb += (hash(gl_FragCoord.xy + 7.0) - 0.5) / 200.0; }` });
      this.post.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.pm));
    }
    this.size();
  }
  size() {
    const w = Math.max(1, this.canvas.clientWidth || innerWidth), h = Math.max(1, this.canvas.clientHeight || innerHeight); this.w = w; this.h = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.inner();
    this.cam.aspect = w / h; this.cam.fov = w / h > 1 ? 24 : 27; this.cam.updateProjectionMatrix();
  }
  // the picture is drawn into its own buffer, so slow phones can use fewer pixels without touching the canvas
  inner() { if (this.rt) { this.rt.setSize(Math.round(this.w * this.pr * this.sharp), Math.round(this.h * this.pr * this.sharp)); this.pm.uniforms.px.value.set(1 / this.w, 1 / this.h); } }
  // place the camera so the whole patch is in view between the top and bottom margins (in pixels)
  frame(box, top = 74, bottom = 36, elev = 0.93) {
    const c = new T.PerspectiveCamera(this.cam.fov, this.cam.aspect, 1, 300), at = new T.Vector3((box[0] + box[2]) / 2, 0, -(box[1] + box[3]) / 2), pts = [P(box[0], box[1]), P(box[2], box[1]), P(box[0], box[3]), P(box[2], box[3])], t = 1 - 2 * top / this.h, b = -1 + 2 * bottom / this.h, v = new T.Vector3(); let D = 40;
    for (let k = 0; k < 24; k++) {
      c.position.set(at.x, at.y + Math.sin(elev) * D, at.z + Math.cos(elev) * D); c.lookAt(at); c.updateMatrixWorld(); let xm = 0, y0 = 9, y1 = -9; for (const p of pts) { v.copy(p).project(c); xm = Math.max(xm, Math.abs(v.x)); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const s = Math.max(xm / 0.96, (y1 - y0) / (t - b)); D *= 1 + (s - 1) * 0.8; const mid = (y0 + y1) / 2 - (t + b) / 2; at.z -= mid * D * Math.tan(this.cam.fov * Math.PI / 360) / Math.sin(elev) * 0.8;
    }
    this.base = { at, D, elev };
  }
  aim(ball, close = 0, cup) {                       // follow the ball a little, lean in when it drops
    const b = this.base, L = this.look, at = this.goal.at.copy(b.at); if (ball) { at.x += ball.x * 0.10; at.z += (-ball.y - b.at.z) * 0.07; } let D = b.D; if (close && cup) { at.lerp(P(cup[0], cup[1], 0.2), close); D = D * (1 - close) + 13 * close; }
    const e = clamp(b.elev + L.pitch - close * 0.12, 0.42, 1.5), y = L.yaw; this.goal.pos.set(at.x + Math.sin(y) * Math.cos(e) * D, at.y + Math.sin(e) * D, at.z + Math.cos(y) * Math.cos(e) * D);
  }
  ease(dt, k = 5) { const q = 1 - Math.exp(-dt * k); this.cam.position.lerp(this.goal.pos, q); this.at.lerp(this.goal.at, q); this.cam.lookAt(this.at); }
  snap() { this.cam.position.copy(this.goal.pos); this.at.copy(this.goal.at); this.cam.lookAt(this.at); }
  render(t) {
    this.sun.draw(t);
    if (this.rt) { this.r.setRenderTarget(this.rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); this.r.render(this.post, this.pcam); } else this.r.render(this.scene, this.cam);
  }
}
