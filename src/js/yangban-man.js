// 両班男性（両班・男性）の3Dモデル
// 形と動きは Blender で作ったもの（yangban-man-data.js）。ほかの人物と同じように扱えるよう、
// character.js の buildCharacter / animateCharacter から呼び出す。動かすしくみは man-model.js。
import * as THREE from '../lib/three.module.min.js';
import { META, BIN, IMG } from './yangban-man-data.js';
import { makeMan, FPS } from './man-model.js';

const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
// ---- 調整するところ ----
const SIZE = 0.78;            // ほかの人物とそろえるための大きさ
const MAN = makeMan({ META, BIN, IMG }, {
  key: 'yangban', root: 'Yangban_Root', core: ['Yangban_Root', 'Body_Pivot', 'Head_Pivot', 'Bead_Pivot_R', 'Bead_Pivot_L'], size: SIZE,
  walk: 14 / 24, run: 14 / 24, stride: 14,   // 歩く・走る：2歩にかかる秒数（小さいほど速い）と、記録のこま数
  idleWait: 7, idle: ['calm', 'thinking', 'calm', 'smile'],   // 立ち止まってから、しぐさを始めるまでの秒数と、しぐさ
  hatY: 0.6, hatSmall: 0.78, hat: /^Gat/, swing: ['Bead_Pivot_R', 'Bead_Pivot_L'],   // 笠を小さくするときの中心の高さ（首から）と、身分を選ぶ画面での大きさ
  fade: 0.35,                 // 動作の切りかわりにかける秒数
  sleep: { asleep: 2.1, from: 50 / FPS, to: 112 / FPS },   // 就寝：眠る時刻と、そのあと息をくり返す区間（秒）
  talk: ['rep_b', 'rep_c'], hold: 'read_a', bow: 'bow_s', bookScene: 'read', leaf: 'P_Read_Leaf',
  thin: /^(Mouth_Open|N_.*Mouth_Open|Robe_Lower|Sleeve|Gat_|P_Read|P_Report_Paper|P_Bed_Quilt|P_Calm|P_Land|P_Poem|N_.*(Skirt|Coat|Sleeves|Trousers))/,
  clear: ['blush', 'poem'],
  // 寝巻き：昼の衣と同じ形で、布だけ替える
  nightCloth: (p) => (p.img === 'brocade' ? { img: 'ivory' } : null),
  nightOn: (p, inBed) => p.kg !== 'narm' || inBed,
  dayAtNight: (p, inBed) => p.kg === 'cloth' || p.name.startsWith('Robe') || (p.name.startsWith('Sleeve') && !inBed),
  // 手に持つ道具の置き方（本・筆は、机の上に寝かせておく）と、机の上での位置 x, z
  lay: { read: 'pages', poem: 'brush', meal: 'sticks', guest: null }, layAt: { read: [0, 0.72], poem: [0.3, 0.7], meal: [-0.1, 0.53] }, deskY: 0.425, pages: /Book_Pages/,
});
const { buffer, partMesh, applyNode, applyKeys } = MAN;

// ---------------- 農民（両班男性.blend の小作人） ----------------
const FARMER_STEP = 0.72;     // 歩く：2歩にかかる秒数
// くわを握る所 [手もと, 先のほう]：ふり上げたとき / 土に当てたとき（腰からの位置）
const HOE = [[0.02, 0.18, 0.38, -0.16, 0.38, 0.47], [0.03, 0.18, 0.33, -0.03, 0.04, 0.54]];
function buildFarmer(look) {
  const root = new THREE.Group(), body = new THREE.Group(), frame = new THREE.Group(), nodes = {}, parts = [];
  buffer();
  frame.scale.setScalar(look.height * SIZE);
  root.add(body); body.add(frame);
  const group = (n) => {
    if (nodes[n]) return nodes[n];
    const g = nodes[n] = new THREE.Group(), up = META.nodes[n].parent;
    applyNode(g, META.nodes[n].rest);
    (up && up !== 'Scene_work' ? group(up) : frame).add(g);
    return g;
  };
  for (const p of META.parts) if (p.scene === 'work') { const m = partMesh(p, false); group(p.node).add(m); if (p.kg) parts.push({ p, m }); }
  const arms = [0, 1].map(() => { const a = new THREE.Group(), fore = new THREE.Group(); a.userData.fore = fore; a.add(fore); nodes.N_Worker_Body.add(a); return a; });
  const hoe = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x8a6448, roughness: 0.8 }), iron = new THREE.MeshStandardMaterial({ color: 0x5a4a42, roughness: 0.6 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.3, 10), wood), blade = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.24), iron);
  shaft.position.y = 0.5; blade.position.set(0, 1.12, -0.1); blade.rotation.x = 0.25;
  hoe.add(shaft, blade); hoe.visible = false;
  for (const m of hoe.children) m.castShadow = true;
  nodes.N_Worker_Body.add(hoe);
  const anim = { t: Math.random() * 10, speed: 0, bow: 0, cheer: 0, raise: 0, wave: 0 };
  root.userData = { body, head: new THREE.Object3D(), arms, feet: [new THREE.Object3D(), new THREE.Object3D()], legs: [], anim, scale: look.height, farmer: { nodes, parts, hoe, work: 0, phase: 0 } };
  poseFarmer(root, 0, 0);
  return root;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4();
function poseFarmer(ch, dt, sp) {
  const { body, anim, farmer: F } = ch.userData, N = F.nodes, B = N.N_Worker_Body, H = N.N_Worker_Head, L = N.N_Worker_Leg_L, R = N.N_Worker_Leg_R;
  body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
  const walk = Math.min(1, sp * 1.35), t = anim.t, talk = anim.talk || 0;
  if (sp > 0.02) F.phase += (dt / FARMER_STEP) * Math.PI * 2;
  F.work = clamp(F.work + (anim.pose === 'hoe' ? dt : -dt) * 4, 0, 1);
  const step = Math.sin(F.phase), up = clamp(Math.max(anim.raise, anim.wave, anim.cheer), 0, 1) * (1 - F.work);
  // くわ：ゆっくりふり上げて、すばやく下ろす
  const c = (t * 0.55) % 1, dig = c < 0.6 ? 1 - smooth(c, 0.12, 0.6) : smooth(c, 0.64, 0.8);
  const w = { walk_a: walk * (0.5 + 0.5 * step), walk_b: walk * (0.5 - 0.5 * step) };
  const gest = talk * smooth(0.5 + 0.5 * Math.sin(t * 1.3), 0.3, 0.7) * (1 - walk);
  w.talk = gest;
  for (const k in w) w[k] *= (1 - F.work) * (1 - up);
  w.hoe_a = F.work * (1 - dig); w.hoe_b = F.work * dig; w.raise = up;
  L.rotation.x = -0.5 * step * walk; R.rotation.x = 0.5 * step * walk;
  const bow = clamp(Math.max(anim.bow, anim.emBowV || 0), 0, 1);
  B.position.y = 0.62 + 0.012 * walk * Math.abs(Math.cos(F.phase)) + 0.004 * Math.sin(t * 1.8);
  B.rotation.set(0.5 * bow + F.work * (0.15 * dig - 0.04) + 0.04 * walk, 0.05 * step * walk, 0.03 * step * walk);
  H.rotation.set(0.05 + 0.16 * bow + 0.1 * F.work * dig + 0.05 * talk * Math.sin(t * 3.1), 0.05 * Math.sin(t * 0.6) * (1 - F.work), 0.03 * Math.sin(t * 0.9));
  const face = { f_talk: talk * Math.abs(Math.sin(t * 5 + Math.sin(t * 1.7))), f_close: Math.max(smooth(bow, 0.3, 0.8), (t * 0.31) % 1 < 0.035 ? 1 : 0) };
  for (const { p, m } of F.parts) applyKeys(m, p, p.kg === 'warm' ? w : face);
  F.hoe.visible = F.work > 0.5;
  if (F.hoe.visible) {
    const q = HOE[0].map((v, i) => v + (HOE[1][i] - v) * dig);
    _a.set(q[0], q[1], q[2]); _b.set(q[3], q[4], q[5]).sub(_a).normalize();
    _x.set(1, 0, 0).addScaledVector(_b, -_b.x).normalize();
    F.hoe.position.copy(_a);
    F.hoe.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _b, _a.crossVectors(_x, _b)));
  }
}

export { MAN as YANGBAN, buildFarmer, poseFarmer };
