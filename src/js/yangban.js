// 両班の屋敷（Blender の 両班の屋敷 から書き出した形）
// 建物は軽い立体、家具や道具は「簡単な立体＋写真」。形と写真のデータは yangban-data.js（作り方は pics.py → gexp.py → pack.mjs）
import * as THREE from '../lib/three.module.min.js';
import * as ESTATE from './yangban-data.js';
import { library, splitByPlace } from './palace.js';

const { META, group } = library(ESTATE);

// ---- 座標 ----
// Blender の地図（x=東, y=北）から、ゲームの座標（x=東, z=南）へ。大門が西の道に面する
const OX = -36, OZ = -7.5;
const toX = (x) => OX + x, toZ = (y) => OZ - y;

// 入れる建物（id は data.js の BUILDINGS と同じ）→ 書き出した名前
const HOUSES = { yangban: 'sarang', anchae: 'an', ykitchen: 'puok', sadang: 'sadang', ystore: 'store', haengnang: 'haeng', gwang: 'gwang', bakkat: 'bak' };

// ---------------- 外観 ----------------
function buildYangban(world) {
  const root = new THREE.Group();
  root.position.set(OX, 0, OZ);
  world.group.add(root);
  for (const n of Object.keys(META.groups)) {
    if (/^(ext_|in_|yard$|walls$|field$|ground$)/.test(n)) root.add(n === 'walls' ? splitByPlace(group(n)) : group(n, { cast: !/^(ground|field|in_)/.test(n) }));
  }
  // 扉：左右に滑って開く。奥は暗い入口
  world.doors = world.doors || {};
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 });
  for (const [id, key] of Object.entries(HOUSES)) {
    const D = META.door[key];
    if (!D) continue;
    const [hx, hy, hz, rz] = D.h, half = (D.R[0] - D.L[0]) / 2, mid = (D.L[0] + D.R[0]) / 2, c = Math.cos(rz), s = Math.sin(rz);
    const g = new THREE.Group(), leaves = [];
    g.position.set(toX(hx + c * mid - s * D.L[1]), hz + D.L[2], toZ(hy + s * mid + c * D.L[1]));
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
    const r = world.grove.add(key, toX(x), 0, toZ(y), rz, s);
    world.collideCircle(toX(x), toZ(y), r, 3, 'tree');
  }
  // 建物の名前の板
  for (const [text, x, y, h, ry] of [['사랑채 舍廊', -12, -9.62, 3.2, 0], ['안채', 7.5, 8.72, 3.13, 0], ['부엌', 19.6, 9.12, 2.85, 0], ['곳간 庫間', -17.3, 5.42, 2.86, 0], ['행랑채 行廊', -12.4, -15.72, 2.96, Math.PI], ['마구간', 15.6, -15.75, 2.62, Math.PI]]) world.sign(text, toX(x), h, toZ(y), ry);
  yangbanColliders(world);
}

// 当たり判定と歩ける高さ（座標は Blender の地図）
function yangbanColliders(w) {
  const box = (x0, x1, y0, y1, h = 4, tag = 'building') => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), Math.abs(x1 - x0), Math.abs(y1 - y0), h, 0, tag);
  const floor = (x0, x1, y0, y1, h) => w.addFloor(toX(x0), toX(x1), toZ(y1), toZ(y0), h);
  const ramp = (x0, x1, yA, yB, hA, hB) => w.addRamp(toX(x0), toX(x1), toZ(yA), toZ(yB), hA, hB);
  const roof = (x0, x1, y0, y1, h0, h1) => (w.roofBoxes || (w.roofBoxes = [])).push({ x0: toX(x0), x1: toX(x1), z0: toZ(y1), z1: toZ(y0), y0: h0, y1: h1 });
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
  const wall = (x0, y0, x1, y1, h = 2.3, t = 0.75) => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), Math.hypot(x1 - x0, y1 - y0), t, h, Math.atan2(y1 - y0, x1 - x0), 'wall');
  const X0 = -23, X1 = 24.6, YS = -21, YN = 19.6;
  wall(X0, YS, 0.4, YS); wall(6, YS, X1, YS);
  wall(X1, YS, X1, YN); wall(X1, YN, -15.2, YN); wall(-15.2, YN, X0, 14.4); wall(X0, 14.4, X0, YS);
  wall(-5.75, -6.3, 2.3, -6.3); wall(4.9, -6.3, X1, -6.3);
  for (const x of [X0, X1]) box(x - 0.6, x + 0.6, YS - 0.6, YS + 0.6, 3);
  // 庭の物
  box(17.35, 23.25, -5.1, -2.7, 1.3, 'jar');                     // 甕置き場
  circle(16, -11.6, 1.05, 1, 'stone');                           // 井戸
  box(15.1, 15.3, -11.8, -11.4, 2.4, 'pillar'); box(16.9, 17.1, -11.8, -11.4, 2.4, 'pillar');
  box(21, 22.8, 7.1, 8.1, 1, 'stone');                           // 外のかまど
  box(-15.75, -13.65, 3.95, 5.45, 1.2, 'jar');
  box(2.0, 3.8, 0.9, 1.5, 1.7, 'fence'); box(-8.1, -6.3, -13.9, -13.3, 1.7, 'fence');   // 物干し
  for (const [x, y, r] of [[-6, -11, 0.35], [-10, -13.4, 0.5], [4.6, 0.6, 0.45], [-15.6, -13.3, 0.45], [9.2, -15, 0.85], [20.2, -15.2, 0.3], [17.6, -12.4, 0.25], [14.3, -12.2, 0.35], [-19.3, -3.6, 0.5]]) circle(x, y, r, 0.9, 'jar');
  // 畑の柵：北側の口から入れる
  const FX0 = -24.9, FX1 = -6.4, FY0 = -54.6, FY1 = -28.7;
  for (const [a, b, c, d] of [[FX0, FY0, FX1, FY0], [FX0, FY0, FX0, FY1], [FX1, FY0, FX1, FY1], [FX0, FY1, -20.6, FY1], [-17.8, FY1, FX1, FY1]]) wall(a, b, c, d, 1.1, 0.3);
}

// ---------------- 部屋の中 ----------------
// 間仕切りと前の壁（x0, x1, z0, z1）。家具の当たり判定は書き出したデータにある
const WALLS = {
  yangban: [[-2.2, -2, -2.4, 1.26], [2, 2.2, -2.4, 1.26], [-5.4, -4.3, 1.14, 1.26], [-3.2, -2, 1.14, 1.26], [-2, -0.72, 1.14, 1.26], [0.72, 2, 1.14, 1.26], [2, 3.2, 1.14, 1.26], [4.3, 5.4, 1.14, 1.26]],
  anchae: [[-4.1, -3.9, -2.6, 1.3], [-0.5, -0.3, -2.6, 1.3], [4.5, 4.7, -2.6, 1.3], [-4, -3.1, 1.24, 1.36], [-1.3, -0.4, 1.24, 1.36]],
  haengnang: [[-3.4, -3.2, -1.8, 0.9], [-0.1, 0.1, -1.8, 0.9], [3.2, 3.4, -1.8, 0.9]],
  bakkat: [[-0.1, 0.1, -1.8, -0.4]],
};
const WALK_OVER = ['米の籠', '硯', '針箱', '針山', '本', '桶'];
// rooms: 原点は部屋の真ん中の床、奥が -z。morning=true のときは、朝の布団とお膳を置く所の家具をしまう
function yangbanRoom(id, morning) {
  const key = HOUSES[id], info = META.room[key];
  const g = new THREE.Group();
  g.userData.partitions = WALLS[id] || [];
  g.add(group('room_' + key));
  if (!morning) g.add(group('m_' + key));
  const front = group('front_' + key, { cast: false }), ceil = group('ceil_' + key, { cast: false });
  g.add(front, ceil);
  const cols = META.cols[key].filter(([n, m]) => !(m && morning) && !WALK_OVER.includes(n)).map((c) => c.slice(2)).concat(WALLS[id] || []);
  return { group: g, front, ceil, w: info.w, d: info.d, h: info.hc, cols };
}

export { buildYangban, yangbanRoom };
