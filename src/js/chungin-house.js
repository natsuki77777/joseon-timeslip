// 中人の家（Blender の 中人の家 から書き出した形）：門、中庭、サランチェ（書斎）、アンチェ（寝室・針仕事の部屋）、台所、収納
// 軽い立体に、参考画像から切り出した写真と、木目・石・土壁の質感を貼ってある。データは chungin-house-data.js（作り方は gexp.py → pack.mjs）
import * as THREE from '../lib/three.module.min.js';
import * as HOUSE from './chungin-house-data.js';
import { library, splitByPlace } from './palace.js';

const { META, group } = library(HOUSE);

// ---- 座標 ----
// Blender の地図（x=東, y=北、1m=1m）から、ゲームの座標（x=東, z=南）へ。門が南の道に面する
const OX = 34, OZ = -11;
const toX = (x) => OX + x, toZ = (y) => OZ - y;

// 入れる建物（id は data.js の BUILDINGS と同じ）→ 書き出した名前
const HOUSES = { interp: 'sarang', janchae: 'an', jkitchen: 'puok', jstore: 'store' };

// ---------------- 外観 ----------------
function buildChunginHouse(world) {
  const root = new THREE.Group();
  root.position.set(OX, 0, OZ);
  world.group.add(root);
  for (const n of Object.keys(META.groups)) {
    if (/^(ext_|yard$|walls$|ground$)/.test(n)) root.add(n === 'walls' ? splitByPlace(group(n)) : group(n, { cast: n !== 'ground' }));
  }
  // 戸：左右に滑って開く。奥は暗い入口
  world.doors = world.doors || {};
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 });
  for (const [id, key] of Object.entries(HOUSES)) {
    const D = META.door[key];
    if (!D) continue;
    const { L, R } = D, x0 = L.x + L.a, x1 = R.x + R.b, mid = (x0 + x1) / 2;
    const g = new THREE.Group(), leaves = [];
    g.position.set(toX(mid), L.z, toZ(L.y));
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, L.H), dark);
    hole.position.set(0, L.H / 2, -0.1);
    g.add(hole);
    for (const [side, p, d] of [[-1, 'L', L], [1, 'R', R]]) {
      const leaf = group(`door_${key}_${p}`, { cast: false });
      Object.assign(leaf.userData, { baseX: d.x - mid, side, slide: (d.b - d.a) * 0.86 });
      leaf.position.x = d.x - mid;
      g.add(leaf);
      leaves.push(leaf);
    }
    world.dynamic.add(g);
    world.doors[id] = { group: g, leaves, open: 0, target: 0, closeAt: 0 };
  }
  for (const [key, x, y, rz, s, kind] of META.inst) {
    const r = world.grove.add(key, toX(x), 0, toZ(y), rz, s);
    if (kind !== '花の咲く木') world.collideCircle(toX(x), toZ(y), r, 3, 'tree');
  }
  for (const [text, x, y, h] of [['사랑채 舍廊', -9.1, -11.75, 3.72], ['안채', -6.9, 3.5, 3.62], ['부엌', 1.3, 3.55, 2.95], ['광 庫房', 9.4, -10.62, 2.72], ['역관 譯官', 2.9, -16.35, 3.72]]) world.sign(text, toX(x), h, toZ(y), 0);
  houseColliders(world);
}

// 当たり判定と歩ける高さ（座標は Blender の地図）
function houseColliders(w) {
  const box = (x0, x1, y0, y1, h = 4, tag = 'building') => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), Math.abs(x1 - x0), Math.abs(y1 - y0), h, 0, tag);
  const floor = (x0, x1, y0, y1, h) => w.addFloor(toX(x0), toX(x1), toZ(y1), toZ(y0), h);
  const ramp = (x0, x1, yA, yB, hA, hB) => w.addRamp(toX(x0), toX(x1), toZ(yA), toZ(yB), hA, hB);
  const roof = (x0, x1, y0, y1, h0, h1) => (w.roofBoxes || (w.roofBoxes = [])).push({ x0: toX(x0), x1: toX(x1), z0: toZ(y1), z1: toZ(y0), y0: h0, y1: h1 });
  const circle = (x, y, r, h, tag) => w.collideCircle(toX(x), toZ(y), r, h, tag);
  // 建物：中心, 幅, 奥行き, 基壇の張り出しと高さ, 軒の張り出し, 軒と棟の高さ
  const house = (x, y, bw, bd, m, h, ov, h0, h1) => {
    floor(x - bw / 2 - m, x + bw / 2 + m, y - bd / 2 - m, y + bd / 2 + m, h);
    box(x - bw / 2 - 0.14, x + bw / 2 + 0.14, y - bd / 2 - 0.16, y + bd / 2 + 0.14, h0 + 0.8);
    roof(x - bw / 2 - ov, x + bw / 2 + ov, y - bd / 2 - ov, y + bd / 2 + ov, h0, h1);
  };
  house(-6.9, 6.2, 11.8, 4.9, 0.62, 0.82, 1.2, 4.1, 6.6);      // アンチェ
  ramp(-8.3, -5.5, 2.35, 3.13, 0, 0.82);
  house(1.3, 6.2, 4.6, 4.6, 0.62, 0.5, 0.95, 3.4, 5.3);         // 台所
  house(-9.1, -8.4, 8.2, 6.2, 0.55, 0.42, 1.1, 4.1, 6.5);       // サランチェ（縁側ごと）
  ramp(-10.4, -7.8, -12.8, -12.0, 0, 0.42);
  house(9.4, -7.6, 5.7, 4.2, 0.62, 0.42, 0.95, 3.2, 5);         // 収納
  ramp(8.3, 10.5, -11.0, -10.3, 0, 0.42);
  // 門：真ん中だけ通れる
  floor(0.63, 5.17, -16.57, -13.43, 0.62);
  ramp(1.35, 4.45, -17.75, -16.57, 0, 0.62);
  ramp(1.35, 4.45, -12.35, -13.43, 0, 0.62);
  for (const s of [-1, 1]) {
    box(2.9 + s * 1.32, 2.9 + s * 2.27, -16.3, -13.6, 4);
    box(2.9 + s * 1.5, 2.9 + s * 2.7, -17.55, -16.3, 0.8, 'terrace');
  }
  roof(0.05, 5.75, -17.15, -12.85, 3.9, 6);
  // 塀
  const X0 = -15.8, X1 = 14.6, YS = -15, YN = 12, t = 0.36;
  box(X0 - t, 0.8, YS - t, YS + t, 2.6, 'wall'); box(5, X1 + t, YS - t, YS + t, 2.6, 'wall');
  box(X0 - t, X1 + t, YN - t, YN + t, 2.6, 'wall');
  for (const x of [X0, X1]) box(x - t, x + t, YS, YN, 2.6, 'wall');
  // 中庭の物
  box(5.1, 8.9, 5.5, 8.5, 1.6, 'jar');                            // 甕置き場
  box(4.9, 10.2, 9.35, 9.65, 1.8, 'fence'); box(9.95, 10.25, 4.9, 9.65, 1.8, 'fence');
  circle(5.5, -3.3, 1.35, 1.2, 'stone');                          // 花の咲く木と庭石
  for (const [x, y, r] of [[7.38, -10.06, 0.42], [8.07, -10.06, 0.3], [10.9, -10.06, 0.42], [11.55, -10, 0.3], [-14.6, -4.4, 0.4], [-13.7, -13.3, 0.7], [13.4, -4.4, 0.35]]) circle(x, y, r, 1.2, 'jar');
}

// ---------------- 部屋の中 ----------------
// アンチェ：寝室（西）と針仕事の部屋（東）の間仕切り。開いた戸の所だけ通れる（x0, x1, z0, z1）
const WALLS = { janchae: [[-0.22, 0.22, -3.43, -1.2], [-0.22, 0.22, 0.62, 3.43]] };
const WALK_OVER = ['はさみ', '物差し', '火のし', '針山', '刺しゅうの布', '籠', '硯'];
// rooms: 原点は部屋の真ん中の床、奥が -z
function chunginRoom(id) {
  const key = HOUSES[id], { w, d, hc } = META.room[key], g = new THREE.Group();
  g.userData.partitions = WALLS[id] || [];
  const front = group('front_' + key, { cast: false }), ceil = group('ceil_' + key, { cast: false });
  g.add(group('room_' + key), front, ceil);
  // 動作のあいだだけ動かす家具：釜のふた（lidoff=取ったふた）、裁縫台の布、たたんだふとん
  const own = {};
  for (const n of ['lid', 'lidoff', 'cloth', 'futon']) if (META.groups[n + '_' + key]) g.add(own[n] = group(n + '_' + key));
  if (own.lidoff) own.lidoff.visible = false;
  g.userData.own = own;
  const cols = (META.cols[key] || []).filter(([n]) => !WALK_OVER.includes(n)).map((c) => c.slice(1)).concat(WALLS[id] || []);
  return { group: g, front, ceil, w, d, h: hc, cols };
}

// 家の文机と、その上の本・硯・筆立て（中人の女性が書き物・家計・昼食に使う。原点は机のまん中の床）
const houseDesk = (part = '') => group('desk' + part);

export { buildChunginHouse, chunginRoom, houseDesk };
