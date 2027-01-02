// 粘土のミニチュアの質感：ゲーム中のすべての立体（建物・人物・家具・小物・地面・木）に、同じ手作りの粘土の表面を入れる
//
// しくみ：MeshStandardMaterial の描き方に手を加え、形のデータはそのままで、表面だけを変える。
//   1. 指でならしたようなゆるい起伏と、細かなざらつき（法線を少しゆらす）
//   2. 色のむらと、つやのむら（ところどころ乾いた感じ）。つやは上限を決めて、プラスチックのように光らせない
//   3. 色を少し落ち着かせる（あざやかすぎる色ほど強く。緑は黄みに寄せて自然な緑に）
// 材質ごとの違いは KINDS で決める。material.userData.clay に種類の名前を入れると、その質感になる。
import * as THREE from '../lib/three.module.min.js';

// fine=細かなざらつき, soft=指でならした起伏, tint=色のむら, relief=絵（木目・瓦・わらなど）から起こす凹凸, rough=つやの下限, mute=色を落ち着かせる強さ
const KINDS = {
  clay: { fine: 0.26, soft: 0.42, tint: 0.13, relief: 0, rough: 0.84, mute: 0.3 },
  wood: { fine: 0.22, soft: 0.42, tint: 0.12, relief: 1.1, rough: 0.8, mute: 0.3 },
  stone: { fine: 0.42, soft: 0.4, tint: 0.16, relief: 1.3, rough: 0.94, mute: 0.3 },
  tile: { fine: 0.26, soft: 0.34, tint: 0.16, relief: 1.2, rough: 0.88, mute: 0.5 },
  earth: { fine: 0.45, soft: 0.5, tint: 0.16, relief: 0.9, rough: 0.97, mute: 0.3 },
  straw: { fine: 0.3, soft: 0.3, tint: 0.14, relief: 1.6, rough: 0.96, mute: 0.25 },
  leaf: { fine: 0.3, soft: 0.5, tint: 0.18, relief: 0, rough: 0.92, mute: 0.34 },
  cloth: { fine: 0.3, soft: 0.16, tint: 0.07, relief: 0.5, rough: 0.9, mute: 0.16, weave: true },
  ceramic: { fine: 0.06, soft: 0.16, tint: 0.07, relief: 0, rough: 0.6, mute: 0.25 },
  metal: { fine: 0.1, soft: 0.16, tint: 0.08, relief: 0, rough: 0.56, mute: 0.25 },
  skin: { fine: 0.07, soft: 0.07, tint: 0.025, relief: 0, rough: 0.78, mute: 0.06 },
  picture: { fine: 0.1, soft: 0.16, tint: 0.06, relief: 0.6, rough: 0.86, mute: 0.2 },
  water: { fine: 0, soft: 0.5, tint: 0.08, relief: 0, rough: 0.4, mute: 0.3 },
};

// 継ぎ目なくくり返す、でこぼこの絵。R,G=傾き, B=高さ（細かい）, A=高さ（大きなむら）
const SIZE = 256;
function bumpTexture(weave) {
  let s = weave ? 77 : 29;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const layer = (n) => {
    const v = Float32Array.from({ length: n * n }, rnd), ease = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = (x / SIZE) * n, w = (y / SIZE) * n, i = Math.floor(u), j = Math.floor(w), a = ease(u - i), b = ease(w - j);
      const q = (p, r) => v[(p % n) + (r % n) * n];
      return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    };
  };
  const big = layer(4), mid = layer(9), L = [[layer(12), 0.5], [layer(30), 0.24], [layer(70), 0.13], [layer(128), 0.08]];
  const H = new Float32Array(SIZE * SIZE), turn = Math.PI * 2 * 64 / SIZE;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let h = 0;
    for (const [f, k] of L) h += f(x, y) * k;
    // 布：たて糸とよこ糸が交わる織り目
    if (weave) h = h * 0.4 + 0.05 * (Math.sin(x * turn) * Math.sin(y * turn) + 0.6 * Math.abs(Math.sin((x + y) * turn / 2)));
    H[x + y * SIZE] = h;
  }
  const d = new Uint8Array(SIZE * SIZE * 4), at = (x, y) => H[((x + SIZE) % SIZE) + ((y + SIZE) % SIZE) * SIZE];
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = (x + y * SIZE) * 4;
    d[o] = byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * 3);
    d[o + 1] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * 3);
    d[o + 2] = byte(at(x, y));
    d[o + 3] = byte(big(x, y) * 0.6 + mid(x, y) * 0.4);
  }
  const t = new THREE.DataTexture(d, SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const bumps = {};
const bump = (weave) => bumps[weave] || (bumps[weave] = { value: bumpTexture(weave) });
const time = { value: 0 };
const shared = {};
function numbers(kind) {
  const k = KINDS[kind] || KINDS.clay;
  return shared[kind] || (shared[kind] = {
    clayBump: bump(!!k.weave),
    clayShape: { value: new THREE.Vector4(k.fine, k.soft, k.tint, k.relief) },
    clayLook: { value: new THREE.Vector2(k.rough, k.mute) },
    clayTime: time,
  });
}

const VERTEX_HEAD = `
varying vec3 vClayP;
varying vec3 vClayN;
uniform float clayTime;
void main() {`;
// 粘土の表面は、形といっしょに動く（人物が動いても、むらが流れない）。大きさは実際の長さにそろえる
const VERTEX = `#include <begin_vertex>
vClayP = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
vClayN = normal;
#ifdef USE_INSTANCING
  // 木：上の方ほど、風でゆっくりゆれる
  float clayH = max(0.0, position.y - 0.8);
  float clayPhase = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
  transformed.x += clayH * (0.010 * sin(clayTime * 0.9 + clayPhase) + 0.004 * sin(clayTime * 2.3 + clayPhase + position.z * 2.0));
  transformed.z += clayH * 0.007 * sin(clayTime * 0.7 + clayPhase * 1.7);
#endif`;
const FRAGMENT_HEAD = `
varying vec3 vClayP;
varying vec3 vClayN;
uniform sampler2D clayBump;
uniform vec4 clayShape;
uniform vec2 clayLook;
uniform mat3 normalMatrix;
uniform vec4 claySee;
uniform vec3 clayUp;
vec3 clayGrad = vec3(0.0);
float clayHigh = 0.5;
float clayBlot = 0.5;
float clayRelief = 0.5;
// 三方向から貼って、どの向きの面にも同じ粗さの凹凸を出す
void claySurface() {
  vec3 w = pow(abs(vClayN) + 0.001, vec3(4.0));
  w /= w.x + w.y + w.z;
  vec3 p = vClayP * 1.7, q = vClayP * 0.31 + 0.37;
  vec4 ax = texture2D(clayBump, p.zy), ay = texture2D(clayBump, p.xz), az = texture2D(clayBump, p.xy);
  vec4 bx = texture2D(clayBump, q.zy), by = texture2D(clayBump, q.xz), bz = texture2D(clayBump, q.xy);
  vec3 a = vec3(0.0, ax.g - 0.5, ax.r - 0.5) * w.x + vec3(ay.r - 0.5, 0.0, ay.g - 0.5) * w.y + vec3(az.r - 0.5, az.g - 0.5, 0.0) * w.z;
  vec3 b = vec3(0.0, bx.g - 0.5, bx.r - 0.5) * w.x + vec3(by.r - 0.5, 0.0, by.g - 0.5) * w.y + vec3(bz.r - 0.5, bz.g - 0.5, 0.0) * w.z;
  clayGrad = a * clayShape.x + b * clayShape.y;
  clayHigh = ax.b * w.x + ay.b * w.y + az.b * w.z;
  clayBlot = mix(dot(vec3(ax.a, ay.a, az.a), w), dot(vec3(bx.a, by.a, bz.a), w), 0.6);
}
vec3 clayColor(vec3 c) {
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  float sat = (hi - lo) / (hi + 0.0001);
  c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(1.05, 1.0, 0.93), clayLook.y * sat);
  // 緑は黄みを足して、青白い緑を自然な草の色に
  float green = max(0.0, c.g - max(c.r, c.b));
  c.r += green * 0.34 * step(0.1, clayLook.y);
  c.b -= green * 0.14 * step(0.1, clayLook.y);
  // 青紫の瓦を、焼いた土の灰色へ。真っ黒は、粘土らしい深い茶に
  float blue = max(0.0, c.b - max(c.r, c.g));
  c.b -= blue * 1.5 * min(0.45, clayLook.y * step(0.25, clayLook.y) * 1.6);
  c = c * 0.98 + vec3(0.0075, 0.0058, 0.0046);
  float shade = (clayBlot - 0.5) * 2.0 + (clayHigh - 0.48) * 0.8;
  return max(vec3(0.0), c * (1.0 + clayShape.z * shade * vec3(1.0, 1.05, 1.15)));
}
// カメラと人物のあいだにある屋根や壁は、人物のまわりだけ丸くあける（claySee=人物の胸の位置と穴の大きさ。人物の胸より低い物は消さない）
void claySeeThrough() {
  if (claySee.w <= 0.0) return;
  vec3 at = -vViewPosition;
  float near = -at.z, far = -claySee.z;
  if (near > far - 0.9 || dot(at - claySee.xyz, clayUp) < 0.3) return;
  float r = length(at.xy * (far / near) - claySee.xy);
  float keep = min(smoothstep(claySee.w * 0.8, claySee.w, r), smoothstep(1.7, 2.0, near));
  if (keep < 0.02 + 0.96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
}
void main() {`;

const cut = (code, tag, text) => {
  if (!code.includes(tag)) throw new Error('clay.js: ' + tag);
  return code.replace(tag, () => text);
};
function surface(shader) {
  Object.assign(shader.uniforms, numbers(this.userData.clay || guess(this)), { claySee: this.userData.see ? see : unseen, clayUp: up });
  shader.vertexShader = cut(cut(shader.vertexShader, 'void main() {', VERTEX_HEAD), '#include <begin_vertex>', VERTEX);
  let f = cut(shader.fragmentShader, 'void main() {', FRAGMENT_HEAD);
  f = cut(f, '#include <color_fragment>', `#include <color_fragment>
claySeeThrough();
claySurface();
clayRelief = sqrt(max(0.0, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))));
diffuseColor.rgb = clayColor(diffuseColor.rgb);`);
  f = cut(f, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = min(1.0, max(roughnessFactor, clayLook.x) + (clayBlot - 0.5) * 0.2);`);
  f = cut(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 clayTilt = normalMatrix * clayGrad;
normal = normalize(normal - (clayTilt - normal * dot(clayTilt, normal)) * faceDirection);
#ifdef USE_MAP
if (clayShape.w > 0.0) {
  // 絵の明るい所を高く、暗い所（板のすき間・瓦の谷・織り目）を低くする。遠くでは弱める
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
  vec3 r1 = cross(py, normal), r2 = cross(normal, px);
  float det = dot(px, r1);
  vec2 dh = clamp(vec2(dFdx(clayRelief), dFdy(clayRelief)), -0.25, 0.25) * clayShape.w * 0.02 * smoothstep(34.0, 6.0, vViewPosition.z);
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
  vec3 bent = abs(det) * normal - g;
  if (dot(bent, bent) > 1e-18) normal = normalize(bent);
}
#endif`);
  shader.fragmentShader = f;
}

// 人物が建物のかげに入ったときに、透かして見せる。seeThrough(組) で印をつけた物だけが対象（人物は対象にしない）
const see = { value: new THREE.Vector4(0, 0, 0, 0) }, unseen = { value: new THREE.Vector4(0, 0, 0, 0) }, up = { value: new THREE.Vector3(0, 1, 0) };
function seeThrough(group, skip = []) {
  const walk = (o) => {
    if (skip.includes(o) || o.userData.anim) return;
    if (o.isMesh) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) m.userData.see = true;
    o.children.forEach(walk);
  };
  walk(group);
}
// 毎フレーム、描く直前に人物の位置（世界座標）を入れる。at が null なら透かさない
function seeAt(at, camera, radius = 1.15) {
  if (!at) { see.value.w = 0; return; }
  camera.updateMatrixWorld();
  const v = at.clone().applyMatrix4(camera.matrixWorldInverse);
  see.value.set(v.x, v.y, v.z, radius);
  up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
}

// 種類が書かれていない材質は、つやと色から見当をつける
function guess(m) {
  if (m.metalness > 0.15) return 'metal';
  if (!m.map && !m.vertexColors && m.roughness <= 0.36) return 'ceramic';
  if (m.map) return 'picture';
  return 'clay';
}
// 書き出した材質の名前（g_wood, t_pave など）から種類を決める
const NAMES = [
  [/wood|_wd|floor(?!_red_)|desk/, 'wood'], [/tile/, 'tile'], [/stone|base|brick|pave|kfloor/, 'stone'], [/plast|earth|sand|clay|dirt|grass/, 'earth'],
  [/thatch|straw|mat$|weave|_wv|blind/, 'straw'], [/cloth|linen|quilt|navy/, 'cloth'], [/metal/, 'metal'], [/water/, 'water'], [/atlas|pic|cut|ondol/, 'picture'],
];
const kindOf = (name) => (/kfloor/.test(name) ? 'stone' : (NAMES.find(([re]) => re.test(name)) || [0, 'clay'])[1]);
function clay(m, kind) { m.userData.clay = kind; return m; }

THREE.MeshStandardMaterial.prototype.onBeforeCompile = surface;

export { clay, kindOf, time as clayTime, seeThrough, seeAt };
