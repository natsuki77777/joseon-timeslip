// 湯気と煙：かまどの湯気、民家の煙突の煙、線香の煙。丸い粘土のけむりが、ゆっくり上ってほどける
import * as THREE from '../lib/three.module.min.js';
import { clayTime } from './clay.js';

// places = [x, y, z, 大きさ, 上る高さ, 濃さ]
function buildSteam(places) {
  const at = [], how = [], seed = [];
  places.forEach(([x, y, z, size, rise, alpha], i) => {
    const n = size < 0.1 ? 40 : 14;   // 細い煙は、粒をつめて1本の筋に見せる
    for (let k = 0; k < n; k++) { at.push(x, y, z); how.push(size, rise, alpha); seed.push(i * 3.7 + k, k / n); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('how', new THREE.Float32BufferAttribute(how, 3));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: clayTime, light: { value: 1 }, high: { value: 800 } },
    vertexShader: `attribute vec3 how; attribute vec2 seed; uniform float time, high; varying float vA;
      void main() {
        float t = fract(seed.y + time * 0.11), s = seed.x * 2.4;
        vec3 p = position;
        p.y += how.y * t;
        p.x += how.x * (sin(s) * 0.35 + t * (0.9 + sin(time * 0.35 + s) * 0.9));
        p.z += how.x * (cos(s * 1.3) * 0.35 + t * cos(time * 0.3 + s) * 0.7);
        vec4 v = viewMatrix * modelMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = min(high * 0.5, how.x * (0.9 + t * 2.4) * projectionMatrix[1][1] * high * 0.5 / -v.z);
        vA = how.z * smoothstep(0.0, 0.15, t) * (1.0 - t) * smoothstep(0.6, 2.0, -v.z);
      }`,
    fragmentShader: `uniform float light; varying float vA;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
        if (r > 1.0) discard;
        gl_FragColor = vec4(mix(vec3(0.80, 0.76, 0.70), vec3(0.97, 0.94, 0.88), 0.5 - q.y * 0.5) * light, vA * (1.0 - r) * (1.0 - r * 0.4));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 4;
  p.onBeforeRender = (r) => { const t = r.getRenderTarget(); m.uniforms.high.value = t ? t.height : r.domElement.height; };
  return p;
}

// 室内で湯気や煙が上る所（かまど・釜・香炉）
const ROOM_STEAM = {
  kitchen: [[-6.7, 1.05, -0.9, 0.2, 1.3, 0.5], [-6.7, 1.05, 1.3, 0.2, 1.3, 0.5]],
  ykitchen: [[-1.0, 1.0, -1.9, 0.2, 1.3, 0.5], [0.7, 1.0, -1.9, 0.2, 1.3, 0.5]],
  haengnang: [[7.4, 0.9, -1.9, 0.18, 1.1, 0.45]],
  jkitchen: [[-2.6, 0.95, -2.1, 0.18, 1.2, 0.5]],
  house: [[-4.03, 0.95, -3.3, 0.16, 1.1, 0.5], [-2.77, 0.95, -3.3, 0.16, 1.1, 0.5]],
  sadang: [[0, 0.95, 0.18, 0.045, 1.1, 0.35]],
};

export { buildSteam, ROOM_STEAM };
