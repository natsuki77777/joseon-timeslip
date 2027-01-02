// 両班の屋敷（Blender の 両班の屋敷 から書き出した形）
// 建物は軽い立体、家具や道具は「簡単な立体＋写真」。形と写真のデータは yangban-data.js（作り方は pics.py → gexp.py → pack.mjs）
import * as THREE from '../lib/three.module.min.js';
import * as ESTATE from './yangban-data.js';
import { library, splitByPlace } from './palace.js';

const { META, group } = library(ESTATE);

// ---- 座標 ----
// Blender の地図（x=東, y=北）から、ゲームの座標（x=東, z=南）へ。大門が西の道に面する
// 建物・庭・塀は人物に合わせて K 倍に広げてある（家具や道具は元の大きさ。gexp.py）
const K = META.k, OX = -42.15, OZ = -2.6;
const toX = (x) => OX + x * K, toZ = (y) => OZ - y * K;
// 畑は広げず、道の南に置く
const FIELD_X = -42, FIELD_Z = 3.8;

// 入れる建物（id は data.js の BUILDINGS と同じ）→ 書き出した名前
const HOUSES = { yangban: 'sarang', anchae: 'an', ykitchen: 'puok', sadang: 'sadang', ystore: 'store', haengnang: 'haeng', gwang: 'gwang', bakkat: 'bak' };

// 置かない木：西の庭（舎廊채の西がわ）の松と欅
const NO_TREES = ['松2', '欅2'];

// ---------------- 外観 ----------------
function buildYangban(world) {
  const root = new THREE.Group();
  root.position.set(OX, 0, OZ);
  world.group.add(root);
  for (const n of Object.keys(META.groups)) {
    if (/^(ext_|in_|yard$|walls$|ground$)/.test(n)) root.add(n === 'walls' ? splitByPlace(group(n)) : group(n, { cast: !/^(ground|in_)/.test(n) }));
  }
  const field = group('field', { cast: false });
  field.position.set(FIELD_X, 0, FIELD_Z);
  world.group.add(field);
  // 扉：左右に滑って開く。奥は暗い入口
  world.doors = world.doors || {};
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 });
  for (const [id, key] of Object.entries(HOUSES)) {
    const D = META.door[key];
    if (!D) continue;
    const [hx, hy, hz, rz] = D.h, half = (D.R[0] - D.L[0]) / 2, mid = (D.L[0] + D.R[0]) / 2, c = Math.cos(rz), s = Math.sin(rz);
    const g = new THREE.Group(), leaves = [];
    g.position.set(OX + hx + c * mid - s * D.L[1], hz + D.L[2], OZ - hy - s * mid - c * D.L[1]);
    g.rotation.y = rz;
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, D.H), dark);
    hole.position.set(0, D.H / 2, -0.08);
    g.add(hole);
    for (const [sd, p] of [[-1, 'L'], [1, 'R']]) {
      const leaf = group(`door_${key}_${p}`, { cast: false });
      Object.assign(leaf.userData, { baseX: sd * half, side: sd, slide: half * 0.86 });
      leaf.position.x = sd * half;
      g.add(leaf);
      leaves.push(leaf);
    }
    world.dynamic.add(g);
    world.doors[id] = { group: g, leaves, open: 0, target: 0, closeAt: 0 };
  }
  for (const [key, x, y, rz, s] of META.inst) {
    if (NO_TREES.includes(key)) continue;
    const r = world.grove.add(key, OX + x, 0, OZ - y, rz, s);
    world.collideCircle(OX + x, OZ - y, r, 3, 'tree');
  }
  // 建物の名前の板
  for (const [text, x, y, h, ry] of [['사랑채 舍廊', -12, -9.62, 3.2, 0], ['안채', 7.5, 8.72, 3.13, 0], ['부엌', 19.6, 9.12, 2.85, 0], ['곳간 庫間', -17.3, 5.42, 2.86, 0], ['행랑채 行廊', -12.4, -15.72, 2.96, Math.PI], ['마구간', 15.6, -15.75, 2.62, Math.PI]]) world.sign(text, toX(x), h * K - 0.28, toZ(y), ry);
  yangbanColliders(world);
}

// 当たり判定と歩ける高さ（座標は Blender の地図）
function yangbanColliders(w) {
  const box = (x0, x1, y0, y1, h = 4, tag = 'building') => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), Math.abs(x1 - x0) * K, Math.abs(y1 - y0) * K, h * K, 0, tag);
  // 庭の道具：置き場所だけ広がり、大きさはそのまま
  const prop = (x0, x1, y0, y1, h, tag) => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), x1 - x0, y1 - y0, h, 0, tag);
  const floor = (x0, x1, y0, y1, h) => w.addFloor(toX(x0), toX(x1), toZ(y1), toZ(y0), h * K);
  const ramp = (x0, x1, yA, yB, hA, hB) => w.addRamp(toX(x0), toX(x1), toZ(yA), toZ(yB), hA * K, hB * K);
  const roof = (x0, x1, y0, y1, h0, h1) => (w.roofBoxes || (w.roofBoxes = [])).push({ x0: toX(x0), x1: toX(x1), z0: toZ(y1), z1: toZ(y0), y0: h0 * K, y1: h1 * K });
  const circle = (x, y, r, h, tag) => w.collideCircle(toX(x), toZ(y), r, h, tag);
  // 建物：中心, 幅, 奥行き, 基壇の張り出しと高さ, 軒と棟の高さ
  const house = (x, y, bw, bd, m, h, ov, h0, h1) => {
    floor(x - bw / 2 - m, x + bw / 2 + m, y - bd / 2 - m, y + bd / 2 + m, h);
    box(x - bw / 2 - 0.12, x + bw / 2 + 0.12, y - bd / 2 - 0.14, y + bd / 2 + 0.14, h0 + 0.8);
    roof(x - bw / 2 - ov, x + bw / 2 + ov, y - bd / 2 - ov, y + bd / 2 + ov, h0, h1);
  };
  house(-12, -7, 10.8, 4.8, 0.7, 0.5, 1.05, 3.5, 6);             // 舎廊棟
  ramp(-13.3, -10.7, -11.2, -10.1, 0, 0.5);
  house(7.5, 11.5, 20.6, 5.2, 0.7, 0.45, 1, 3.4, 6);             // 内棟
  ramp(6.1, 8.9, 7.2, 8.2, 0, 0.45);
  house(-1, 5.6, 3.6, 6.6, 0.7, 0.45, 0.85, 3.2, 5);             // バッカッチェ
  house(16, 5.2, 3.6, 7.4, 0.7, 0.45, 0.85, 3.2, 5);             // 광
  house(19.6, 11.5, 3.6, 4.4, 0.7, 0.45, 0.85, 3.1, 4.9);        // 台所
  house(-10.5, 15.2, 6.8, 3.8, 1, 0.85, 1.1, 3.95, 6.4);         // 祠堂
  ramp(-11.5, -9.5, 11.0, 12.3, 0, 0.85);
  house(-17.3, 7.4, 5.6, 3.6, 0.6, 0.42, 0.8, 3.1, 5.1);         // 倉庫
  box(-22.2, -20.1, 5.7, 9.3, 2.4);
  house(-12.4, -17.7, 13.2, 3.6, 0.55, 0.35, 0.8, 3.1, 5);       // 使用人の居所
  house(15.6, -17.7, 11.2, 3.6, 0.5, 0.3, 0.8, 2.8, 4.7);        // 馬小屋
  // 大門と中門：真ん中だけ通れる
  floor(-0.05, 6.45, -22.25, -18.55, 0.36);
  for (const s of [-1, 1]) box(3.2 + s * 1.22, 3.2 + s * 2.85, -21.75, -19.05, 5);
  roof(-0.4, 6.8, -22.6, -18.2, 3.5, 5.9);
  floor(1.95, 5.25, -7.65, -4.95, 0.24);
  for (const s of [-1, 1]) box(3.6 + s * 1.08, 3.6 + s * 1.5, -7.3, -5.3, 2.7);
  roof(1.6, 5.6, -8, -4.6, 2.7, 4.3);
  // 塀
  const wall = (x0, y0, x1, y1, h = 2.3, t = 0.75) => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), Math.hypot(x1 - x0, y1 - y0) * K, t * K, h * K, Math.atan2(y1 - y0, x1 - x0), 'wall');
  const X0 = -23, X1 = 24.6, YS = -21, YN = 19.6;
  wall(X0, YS, 0.4, YS); wall(6, YS, X1, YS);
  wall(X1, YS, X1, YN); wall(X1, YN, -15.2, YN); wall(-15.2, YN, X0, 14.4); wall(X0, 14.4, X0, YS);
  wall(-5.75, -6.3, 2.3, -6.3); wall(4.9, -6.3, X1, -6.3);
  for (const x of [X0, X1]) box(x - 0.6, x + 0.6, YS - 0.6, YS + 0.6, 3);
  // 庭の物
  prop(17.35, 23.25, -5.1, -2.7, 1.3, 'jar');                     // 甕置き場
  circle(16, -11.6, 1.72, 1, 'stone');                           // 井戸
  for (const s of [-1, 1]) w.collide(toX(16) + s * 0.9, toZ(-11.6), 0.2, 0.4, 2.4, 0, 'pillar');
  prop(21, 22.8, 7.1, 8.1, 1, 'stone');                           // 外のかまど
  prop(-15.75, -13.65, 3.95, 5.45, 1.2, 'jar');
  prop(2.0, 3.8, 0.9, 1.5, 1.7, 'fence'); prop(-8.1, -6.3, -13.9, -13.3, 1.7, 'fence');   // 物干し
  for (const [x, z, r] of [[-67, 9.85, 0.5], [-58.9, -16.5, 0.45], [-19.8, 10.05, 0.45], [-38.35, -8.35, 0.4], [-49.25, 6.2, 0.35], [-66.95, 1.8, 0.5], [-49.6, 2.8, 0.35], [-35.85, -8.7, 0.25]]) w.collideCircle(x, z, r, 0.6, 'rock');   // 庭石
  for (const [x, y, r] of [[-6, -11, 0.35], [-10, -13.4, 0.5], [4.6, 0.6, 0.45], [-15.6, -13.3, 0.45], [9.2, -15, 0.85], [20.2, -15.2, 0.3], [17.6, -12.4, 0.25], [14.3, -12.2, 0.35], [-19.3, -3.6, 0.5]]) circle(x, y, r, 0.9, 'jar');
  // 畑の柵：北側の口から入れる
  const FX0 = FIELD_X - 24.9, FX1 = FIELD_X - 6.4, FZ0 = FIELD_Z + 28.7, FZ1 = FIELD_Z + 54.6;
  const fence = (x0, z0, x1, z1) => w.collide((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) || 0.3, Math.abs(z1 - z0) || 0.3, 1.1, 0, 'wall');
  fence(FX0, FZ1, FX1, FZ1); fence(FX0, FZ0, FX0, FZ1); fence(FX1, FZ0, FX1, FZ1);
  fence(FX0, FZ0, FIELD_X - 20.6, FZ0); fence(FIELD_X - 17.8, FZ0, FX1, FZ0);
}

// ---------------- 部屋の中 ----------------
// 間仕切りと前の壁（x0, x1, z0, z1）。家具の当たり判定は書き出したデータにある
const WALLS = {
  yangban: [[-3.08, -2.8, -3.36, 1.76], [2.8, 3.08, -3.36, 1.76], [-7.56, -6.02, 1.6, 1.76], [-4.48, -2.8, 1.6, 1.76], [-2.8, -1.01, 1.6, 1.76], [1.01, 2.8, 1.6, 1.76], [2.8, 4.48, 1.6, 1.76], [6.02, 7.56, 1.6, 1.76]],
  anchae: [[-5.74, -5.46, -3.64, 1.82], [-0.7, -0.42, -3.64, 1.82], [6.3, 6.58, -3.64, 1.82], [-5.6, -4.17, 1.74, 1.9], [-1.99, -0.56, 1.74, 1.9], [-0.56, 1.4, 1.74, 1.9], [4.48, 6.44, 1.74, 1.9], [6.44, 7.87, 1.74, 1.9], [10.05, 11.48, 1.74, 1.9]],
  haengnang: [[-4.76, -4.48, -2.52, 1.26], [-0.14, 0.14, -2.52, 1.26], [4.48, 4.76, -2.52, 1.26]],
  bakkat: [[-0.14, 0.14, -2.52, -0.56]],
};
// 舎廊채：両班男性の仕事の道具（man-sets.js）を置く所 [x0, x1, z0, z1]。もとの机や座布団はしまう
// 안채：両班の女性の道具を置く所（大庁と、そのとなりの部屋の文机）
const CLEAR = { anchae: [[-0.35, 5.1, -3.45, 1.3], [5.1, 6.15, -2.75, 1.3], [-3.9, -1.7, -1.4, 0.4]], yangban: [[-7.0, -3.3, -1.38, 1.1], [-1.6, 2.35, -1.7, -0.1], [3.15, 7.1, -2.0, 0.9]] };
const CLEAR_TOP = 1.75;   // しまう物の高さ（立てた屏風の上のふちまで）。低いと、ふちだけが宙に残る
function clear(g, areas) {
  g.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  g.traverse((o) => {
    if (!o.isMesh || !o.geometry.index) return;
    const ix = o.geometry.index, pos = o.geometry.attributes.position, keep = [];
    for (let i = 0; i < ix.count; i += 3) {
      let hit = false;
      for (let k = 0; k < 3 && !hit; k++) {
        v.fromBufferAttribute(pos, ix.getX(i + k)).applyMatrix4(o.matrixWorld);
        hit = v.y > 0.012 && v.y < CLEAR_TOP && areas.some(([x0, x1, z0, z1]) => v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1);
      }
      if (!hit) keep.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
    }
    if (keep.length === ix.count) return;
    o.geometry = o.geometry.clone();
    o.geometry.setIndex(keep);
  });
}
// 物を少し動かす：部屋の [x0, x1, z0, z1] にまるごと入っている形を、x に dx、z に dz だけ
// 祠堂：前の小さな台は、両班男性が礼をするときに頭が当たらないよう、供え物の台に寄せる
const SHIFT = { sadang: { area: [-0.45, 0.45, 0.7, 1.2], dx: 0, dz: -0.24 },
  ykitchen: { area: [-1.3, -0.3, -0.95, 0.15], dx: -1.2, dz: 0 } };   // 台所の桶：かまどの前を通れるように、左へ
function shift(g, { area: [x0, x1, z0, z1], dx, dz }) {
  g.updateMatrixWorld(true);
  const v = new THREE.Vector3(), inside = () => v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1 && v.y < 1.2;
  g.traverse((o) => {
    if (!o.isMesh || !o.geometry.index) return;
    const ix = o.geometry.index, pos = o.geometry.attributes.position, move = new Set();
    for (let i = 0; i < ix.count; i += 3) {
      const t = [0, 1, 2].map((k) => ix.getX(i + k));
      if (t.every((j) => { v.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld); return inside(); })) t.forEach((j) => move.add(j));
    }
    if (!move.size) return;
    o.geometry = o.geometry.clone();
    const to = o.geometry.attributes.position, inv = o.matrixWorld.clone().invert();
    for (const j of move) { v.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld); v.x += dx; v.z += dz; v.applyMatrix4(inv); to.setXYZ(j, v.x, v.y, v.z); }
  });
}
// 部屋の前の引き戸：ふだんは閉まっていて、人が近づくと、まん中の2枚が左右へ滑って開く [名前, 真ん中の x, 1枚の幅]
const AUTO_DOORS = { anchae: { z: 1.82, list: [['ko', -3.08, 1.085], ['dae', 2.94, 1.54], ['up', 8.96, 1.085]] } };
function autoDoors(id, key, front) {
  const A = AUTO_DOORS[id];
  return !A ? null : A.list.map(([n, x, w]) => {
    const leaves = ['L', 'R'].map((s) => { const g = group(`idoor_${key}_${n}_${s}`, { cast: false }); front.add(g); return g; });
    return { x, z: A.z, w, leaves, open: 0 };
  });
}
function moveDoors(doors, p, dt) {
  for (const d of doors) {
    const near = Math.abs(p.x - d.x) < d.w + 0.5 && Math.abs(p.z - d.z) < 1.15;
    d.open += ((near ? 1 : 0) - d.open) * Math.min(1, dt * 7);
    d.leaves.forEach((g, i) => { g.position.x = (i ? 1 : -1) * d.open * d.w * 0.94; g.position.z = -0.09 * Math.min(1, d.open * 4); });
  }
}
const WALK_OVER = ['米の籠', '硯', '針箱', '針山', '本', '桶'];
// rooms: 原点は部屋の真ん中の床、奥が -z。morning=true のときは、朝の布団とお膳を置く所の家具をしまう
function yangbanRoom(id, morning) {
  const key = HOUSES[id], info = META.room[key];
  const g = new THREE.Group();
  g.userData.partitions = WALLS[id] || [];
  const parts = [group('room_' + key)];
  if (!morning) parts.push(group('m_' + key));
  g.add(...parts);
  const areas = CLEAR[id] || [];
  if (areas.length) clear(g, areas);
  const S = SHIFT[id];
  if (S) shift(g, S);
  const front = group('front_' + key, { cast: false }), ceil = group('ceil_' + key, { cast: false });
  g.add(front, ceil);
  g.userData.autoDoors = autoDoors(id, key, front);
  const cols = META.cols[key].filter(([n, m]) => !(m && morning) && !WALK_OVER.includes(n)).map((c) => c.slice(2)).filter(([x0, x1, z0, z1]) => !areas.some((a) => (x0 + x1) / 2 > a[0] && (x0 + x1) / 2 < a[1] && (z0 + z1) / 2 > a[2] && (z0 + z1) / 2 < a[3])).concat(WALLS[id] || [])
    .map((c) => (S && c[0] > S.area[0] && c[1] < S.area[1] && c[2] > S.area[2] && c[3] < S.area[3] ? [c[0] + S.dx, c[1] + S.dx, c[2] + S.dz, c[3] + S.dz] : c));
  return { group: g, front, ceil, w: info.w, d: info.d, h: info.hc, cols };
}

export { buildYangban, yangbanRoom, moveDoors };
