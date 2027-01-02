// 画面の仕上げ：すき間や物の足もとのやわらかい影（アンビエントオクルージョン）、遠くのわずかなぼけ、四すみのほのかな暗さ。
// 机の上のミニチュアをのぞいているように見せる。重いときは enabled=false で、仕上げなしの描き方に切りかわる
import * as THREE from '../lib/three.module.min.js';

const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = `
uniform sampler2D tDepth;
uniform mat4 unproject;
uniform vec2 range;
varying vec2 vUv;
float dist(vec2 uv) { float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * range.x * range.y / (range.y + range.x - z * (range.y - range.x)); }
`;
const AO = `${DEPTH}
uniform vec2 px;
uniform float scale;
vec3 at(vec2 uv) { vec4 p = unproject * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
  float raw = texture2D(tDepth, vUv).x;
  vec3 p = at(vUv);
  float far = -p.z;
  if (raw >= 1.0 || far > 70.0) { gl_FragColor = vec4(1.0, min(far, 900.0), 0.0, 1.0); return; }
  // 面の向き：となりの点のうち、段差の小さい方から求める
  vec3 r = at(vUv + vec2(px.x, 0.0)) - p, l = p - at(vUv - vec2(px.x, 0.0)), u = at(vUv + vec2(0.0, px.y)) - p, d = p - at(vUv - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float noise = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  float sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5) / 12.0, a = (float(i) + noise) * 2.39996;
    // 近くの細いすき間と、大きな物の足もとの両方を見る
    float R = i < 6 ? 0.28 : 0.85;
    vec2 o = vec2(cos(a), sin(a)) * sqrt(fract(k * 2.0) + 0.08) * min(R * scale / far, 0.16);
    vec3 v = at(vUv + o * vec2(px.x / px.y, 1.0)) - p;
    float vv = dot(v, v);
    sum += max(0.0, dot(v, n) - 0.012 * far * 0.2 - 0.012) / (vv + 0.02) * max(0.0, 1.0 - vv / (R * R)) * (R * 0.62);
  }
  gl_FragColor = vec4(clamp(1.0 - sum / 12.0 * 2.6, 0.0, 1.0), far, 0.0, 1.0);
}`;
const BLUR = `
uniform sampler2D tAO;
uniform vec2 px;
varying vec2 vUv;
void main() {
  vec2 c = texture2D(tAO, vUv).xy;
  float s = 0.0, w = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec2 q = texture2D(tAO, vUv + (vec2(float(x), float(y)) + 0.5) * px).xy;
    float k = 0.001 + max(0.0, 1.0 - abs(q.y - c.y) / (0.04 * c.y + 0.05));
    s += q.x * k; w += k;
  }
  gl_FragColor = vec4(s / w, c.y, 0.0, 1.0);
}`;
const FINISH = `${DEPTH}
uniform sampler2D tColor;
uniform sampler2D tAO;
uniform vec2 px;
uniform float plain;
uniform float focus;
void main() {
  float raw = texture2D(tDepth, vUv).x, far = dist(vUv);
  vec3 c = texture2D(tColor, vUv).rgb;
  // 遠くだけ、ほんの少しぼかす
  float soft = raw >= 1.0 ? 0.0 : smoothstep(focus + 14.0, focus + 75.0, far) * 1.9;
  if (soft > 0.2) {
    vec3 s = c; float w = 1.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 2.39996;
      vec2 q = vUv + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.7) / 8.0) * soft * 1.5 * px;
      float k = step(far * 0.7, dist(q));
      s += texture2D(tColor, q).rgb * k; w += k;
    }
    c = s / w;
  }
  float ao = mix(texture2D(tAO, vUv).x, 1.0, smoothstep(35.0, 70.0, far));
  c *= mix(vec3(0.30, 0.235, 0.20), vec3(1.0), ao);
  vec2 e = vUv - 0.5;
  float edge = 1.0 - 0.34 * smoothstep(0.22, 0.95, dot(e, e) * 2.0);
  gl_FragColor = vec4(c * edge, 1.0);
  // 色だけの背景（人物を選ぶ画面・室内の外側）は、指定した色のまま出す
  if (raw < 1.0 || plain < 0.5) {
    #include <tonemapping_fragment>
  }
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`;

class ClayPost {
  constructor(renderer) {
    this.renderer = renderer;
    this.enabled = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera();
    this.size = new THREE.Vector2();
    const u = this.u = {
      tColor: { value: null }, tDepth: { value: null }, tAO: { value: null }, unproject: { value: new THREE.Matrix4() }, range: { value: new THREE.Vector2() },
      plain: { value: 0 }, focus: { value: 10 }, scale: { value: 1 },
    };
    this.full = { value: new THREE.Vector2() };
    this.half = { value: new THREE.Vector2() };
    const pass = (fragmentShader, px, toneMapped = false) => new THREE.ShaderMaterial({ uniforms: { ...u, px }, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false, toneMapped });
    this.ao = pass(AO, this.half);
    this.blur = pass(BLUR, this.half);
    this.finish = pass(FINISH, this.full, true);
  }
  targets() {
    const { x: w, y: h } = this.renderer.getDrawingBufferSize(this.size);
    if (this.main && this.main.width === w && this.main.height === h) return;
    this.dispose();
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...opts, samples: 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    this.a = new THREE.WebGLRenderTarget(hw, hh, { ...opts, depthBuffer: false });
    this.b = new THREE.WebGLRenderTarget(hw, hh, { ...opts, depthBuffer: false });
    this.full.value.set(1 / w, 1 / h);
    this.half.value.set(1 / hw, 1 / hh);
  }
  dispose() {
    for (const t of [this.main, this.a, this.b]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }
    this.main = null;
  }
  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.cam);
  }
  render(scene, camera, focus = 10) {
    const R = this.renderer, u = this.u;
    if (!this.enabled) { R.render(scene, camera); return; }
    this.targets();
    R.setRenderTarget(this.main);
    R.render(scene, camera);
    const shadows = R.shadowMap.enabled;
    R.shadowMap.enabled = false;
    u.tColor.value = this.main.texture;
    u.tDepth.value = this.main.depthTexture;
    u.unproject.value.copy(camera.projectionMatrixInverse);
    u.range.value.set(camera.near, camera.far);
    u.scale.value = camera.projectionMatrix.elements[5] / 2;
    u.plain.value = scene.background ? 1 : 0;
    u.focus.value = focus;
    u.tAO.value = null;
    this.draw(this.ao, this.a);
    u.tAO.value = this.a.texture;
    this.draw(this.blur, this.b);
    u.tAO.value = this.b.texture;
    this.draw(this.finish, null);
    R.shadowMap.enabled = shadows;
  }
}

export { ClayPost };
