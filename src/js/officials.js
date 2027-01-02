// 朝議・朝参の官僚たち：官位・品階の順に整列して、王にそろって礼をする
// 体と動き（立つ・歩く・お辞儀・しゃべる）は内侍と同じ Blender のモデル。官服の色・紗帽の翼・胸背（きょうはい）をここで付ける。
// 並び方：東（+x）に文官、西に武官。王に近いほど位が高い。
import * as THREE from '../lib/three.module.min.js';
import { clay } from './clay.js';
import { roundBox, sphere } from './geo.js';
import { buildServant } from './servants.js';

// ---- 調整するところ ----
// 官服（公服）の色：正三品より上は紅、従三品から六品は青、七品から九品は緑（『経国大典』）
const ROBES = { red: 0xa3352c, blue: 0x2f5f8c, green: 0x47734c };
const HEIGHT = 1.08;
const BOW_RATE = 1.4;       // 礼の速さ（1 = Blender と同じ）

const mats = new Map();
const plain = (key, color, kind, more = {}) => {
  if (!mats.has(key)) mats.set(key, clay(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more }), kind));
  return mats.get(key);
};
// 胸背：文官は鶴、武官は虎の刺しゅう
const badges = {};
function badge(kind) {
  if (badges[kind]) return badges[kind];
  const c = document.createElement('canvas'), S = c.width = c.height = 128, x = c.getContext('2d');
  x.fillStyle = '#24345e'; x.fillRect(0, 0, S, S);
  x.strokeStyle = '#cda349'; x.lineWidth = 9; x.strokeRect(6, 6, S - 12, S - 12);
  x.fillStyle = '#7fa08a'; for (const [a, b] of [[30, 104], [64, 108], [98, 104]]) { x.beginPath(); x.ellipse(a, b, 20, 9, 0, 0, 7); x.fill(); }
  if (kind === 'civil') {
    x.fillStyle = '#f4efe2';
    x.beginPath(); x.ellipse(62, 66, 22, 13, -0.3, 0, 7); x.fill();
    x.beginPath(); x.moveTo(50, 62); x.quadraticCurveTo(28, 22, 20, 34); x.quadraticCurveTo(26, 58, 52, 74); x.fill();
    x.strokeStyle = '#f4efe2'; x.lineWidth = 6; x.beginPath(); x.moveTo(78, 60); x.quadraticCurveTo(100, 52, 92, 30); x.stroke();
    x.fillStyle = '#c0392b'; x.beginPath(); x.arc(91, 27, 6, 0, 7); x.fill();
  } else {
    x.fillStyle = '#d9a04a';
    x.beginPath(); x.ellipse(58, 72, 28, 15, 0, 0, 7); x.fill();
    x.beginPath(); x.arc(86, 50, 17, 0, 7); x.fill();
    x.strokeStyle = '#d9a04a'; x.lineWidth = 7; x.beginPath(); x.moveTo(32, 68); x.quadraticCurveTo(14, 52, 28, 34); x.stroke();
    x.strokeStyle = '#3a2a1c'; x.lineWidth = 4; for (const a of [44, 56, 68]) { x.beginPath(); x.moveTo(a, 60); x.lineTo(a - 4, 82); x.stroke(); }
    x.fillStyle = '#3a2a1c'; for (const a of [80, 92]) { x.beginPath(); x.arc(a, 48, 3, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (badges[kind] = clay(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), 'cloth'));
}
function part(geo, m, x, y, z) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
  return o;
}
let wing = null, plate = null, tuft = null;
// robe: red / blue / green、side: civil（文官）/ military（武官）、n: 何人目か（ひげと背の高さを少しずつ変える）
function buildOfficial(robe = 'red', side = 'civil', n = 0) {
  const ch = buildServant('naesi'), P = ch.userData.servant;
  wing = wing || sphere(0.15, 20, 12); plate = plate || roundBox(0.27, 0.27, 0.016, 0.006); tuft = tuft || sphere(0.07, 16, 12);
  ch.scale.setScalar(HEIGHT * (1 + ((n * 7) % 5 - 2) * 0.012));
  ch.userData.official = true;
  const dye = plain('robe-' + robe, ROBES[robe], 'cloth', { side: THREE.DoubleSide });
  for (const { p, m } of P.parts) {
    if (/^(Collar_Navy|Sleeve|Robe)/.test(p.name)) m.material = dye;
    else if (p.name === 'Belt') m.material = plain('belt', 0x3a2a20, 'clay');
  }
  const head = P.nodes.Head_Pivot, body = P.nodes.Body_Pivot, hair = plain('samo', 0x1f1b1c, 'clay');
  // 紗帽の左右の翼
  for (const s of [-1, 1]) { const w = part(wing, hair, s * 0.62, 0.66, -0.3); w.scale.set(1.25, 0.55, 0.14); w.rotation.z = s * 0.08; head.add(w); }
  for (const s of [1, -1]) { const b = part(plate, badge(side), 0, 0.19, s * BADGE_Z[s > 0 ? 0 : 1]); b.rotation.set(s * -0.16, s > 0 ? 0 : Math.PI, 0, 'YXZ'); b.castShadow = false; body.add(b); }
  if (n % 3 !== 1) { const b = part(tuft, plain('beard' + (n % 3), n % 3 ? 0x2b2320 : 0x8d8780, 'clay'), 0, 0.03, 0.37); b.scale.set(0.8, 1.1, 0.5); head.add(b); }
  return ch;
}
const BADGE_Z = [0.3, 0.28];

// rows: [[官服の色, 前後の位置 z], …]（王に近い順）、files: 真ん中からの左右の位置。みな王（-z）のほうを向く
function buildRanks(rows, files) {
  const g = new THREE.Group(), list = [];
  rows.forEach(([robe, z], i) => files.forEach((x, k) => [1, -1].forEach((s) => {
    const o = buildOfficial(robe, s > 0 ? 'civil' : 'military', list.length);
    o.position.set(s * x, 0, z); o.rotation.y = Math.PI;
    o.userData.row = i; g.add(o); list.push(o);
  })));
  g.userData.officials = list;
  g.userData.people = [];
  return g;
}
// 全員そろって礼をする（1回）
function ranksBow(g) { for (const o of g.userData.officials) o.userData.servantModel.react(o, 'bow'); }
function poseRanks(g, dt) { for (const o of g.userData.officials) { o.userData.anim.t += dt * 2; o.userData.servantModel.pose(o, dt * (o.userData.servant.react ? BOW_RATE / 1.5 : 1), 0); } }

export { buildOfficial, buildRanks, ranksBow, poseRanks };
