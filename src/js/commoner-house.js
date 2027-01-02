// 庶民の家（Blender の 庶民の家 から書き出した形）：西に台所、まん中に居室、東に収納、前にマル（縁側）
// データは commoner-house-data.js（作り方は gexp.py → pack.mjs）。部屋の中は、家全体を1つの場面にして、平面図のとおりに歩ける
import * as THREE from '../lib/three.module.min.js';
import * as HOUSE from './commoner-house-data.js';
import { library } from './palace.js';
import { buildSteam } from './steam.js';

const { META, group } = library(HOUSE);

// ---- 座標 ----
// 書き出した形（x=東, y=北、ゲームの人物の大きさにそろえた m）から、ゲームの座標（x=東, z=南）へ。K は図面の m からの倍率
// 高さ H(z) は、床・戸・軒・棟がほかの家とそろうように決めてある（gexp.py の ZM）
const OX = 23.5, OZ = 41.5, K = META.KO;
const H = (z) => { const L = META.zm; let i = 0; while (i < L.length - 2 && z > L[i + 1][0]) i++; const [a, p] = L[i], [b, q] = L[i + 1]; return p + (q - p) * (z - a) / (b - a); };
const toX = (x) => OX + x * K, toZ = (y) => OZ - y * K;

// ---------------- 外観 ----------------
function buildCommonerHouse(world) {
  const root = new THREE.Group();
  root.position.set(OX, 0, OZ);
  root.add(group('ext_roof'), group('ext'));
  world.group.add(root);
  // 居室の引き戸：まん中の2枚が、左右の戸のうしろへ滑って開く。奥は暗い入口
  const { L, R } = META.door.house, x0 = L.x + L.a, x1 = R.x + R.b, mid = (x0 + x1) / 2, g = new THREE.Group(), leaves = [];
  g.position.set(OX + mid, L.z, OZ - L.y);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * 2, L.H + 0.1), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 }));
  hole.position.set(0, L.H / 2, -0.12);
  g.add(hole);
  for (const [side, p, d] of [[-1, 'L', L], [1, 'R', R]]) {
    const leaf = group('door_house_' + p, { cast: false });
    Object.assign(leaf.userData, { baseX: d.x - mid, side, slide: (d.b - d.a) * 0.94 });
    leaf.position.x = d.x - mid;
    g.add(leaf);
    leaves.push(leaf);
  }
  world.dynamic.add(g);
  (world.doors || (world.doors = {})).house = { group: g, leaves, open: 0, target: 0, closeAt: 0 };
  world.sign('초가 草家', toX(3.45), H(3.86), toZ(-1.42), 0);
  // 煙突の煙（場所は world.js の mergeStatic でまとめて作る煙と同じ）
  world.group.add(buildSteam([[toX(-9.67), H(2.99), toZ(-0.35), 0.31, 2.8, 0.55]]));
  colliders(world);
}

// 当たり判定と歩ける高さ（座標は図面の m）
function colliders(w) {
  const FL = META.FL;
  const box = (x0, x1, y0, y1, h = 4, tag = 'building') => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), (x1 - x0) * K, (y1 - y0) * K, h, 0, tag);
  const floor = (x0, x1, y0, y1, h) => w.addFloor(toX(x0), toX(x1), toZ(y1), toZ(y0), h);
  const circle = (x, y, r, h, tag) => w.collideCircle(toX(x), toZ(y), r * K, h, tag);
  const roof = (x0, x1, y0, y1, h0, h1) => (w.roofBoxes || (w.roofBoxes = [])).push({ x0: toX(x0), x1: toX(x1), z0: toZ(y1), z1: toZ(y0), y0: h0, y1: h1 });
  box(-7.5, -2.8, -1.5, 4.5, 2.8);              // 台所（縁側の前の線まで）
  box(-2.8, 6.3, -0.15, 4.6, 4);              // 居室と収納
  box(5.93, 6.25, -1.4, -0.1);                  // 縁側の東の端の壁
  // 縁側：まん中の踏み石から上がる
  floor(-2.8, 6.0, -1.42, 0, FL);
  const step = (yA, yB, hA, hB) => w.addRamp(toX(-1.41), toX(1.92), toZ(yA), toZ(yB), hA, hB);
  const s1 = H(0.39), s2 = H(0.84);
  step(-2.55, -2.25, 0, s1); step(-2.25, -1.9, s1, s1); step(-1.9, -1.7, s1, s2); step(-1.7, -1.6, s2, s2); step(-1.6, -1.38, s2, FL);
  box(-2.8, -1.45, -2.3, -1.3, FL, 'terrace'); box(1.96, 5.93, -1.46, -1.3, FL, 'terrace'); box(1.96, 3.6, -2.3, -1.46, 0.5, 'terrace');
  circle(6.05, -1.25, 0.5, 1, 'pillar');
  w.collideCircle(29, 42.5, 0.45, 1, 'pillar');
  roof(-8.3, -2.9, -2.2, 5.1, H(3.15), H(5.33));
  roof(-4.1, 7.35, -2.4, 5.35, H(4.57), H(8.2));
  // 煙突・煙道・甕・臼・桶
  circle(-9.67, -0.35, 0.95, 3, 'pillar'); box(-9, -7.4, -0.75, 0.15, 2, 'pillar');
  for (const [x, y, r] of [[-7.81, -2.15, 0.56], [-6.87, -2.55, 0.42], [-6.17, -2.45, 0.32]]) circle(x, y, r, 1.2, 'jar');
  circle(4.33, -2.03, 0.22, 1, 'jar'); circle(5.35, -2.0, 0.36, 0.7, 'jar');
}

// ---------------- 部屋の中 ----------------
// 原点は家の真ん中の床、奥（北）が -z。台所の床も、歩きやすいように居室と同じ高さにしてある
const ROOM = META.room, T = 0.14;
const wallX = ROOM.wall[0], frontZ = ROOM.front, D2 = ROOM.d / 2;
// 仕切り壁 [x0, x1, z0, z1]：台所と居室（戸口は開いている）、居室と収納、居室と収納の南の壁（開いた戸の所だけ通れる）
const WALLS = [
  [wallX - 0.2, wallX + 0.2, -D2, ROOM.open[0] + 0.1], [wallX - 0.2, wallX + 0.2, ROOM.open[1] - 0.1, D2],
  [ROOM.store[0] - 0.16, ROOM.store[0] + 0.16, -D2, frontZ + T],
  [wallX, ROOM.door[1] - 0.1, frontZ - T, frontZ + T], [ROOM.door[2] + 0.1, ROOM.store[1] + 0.06, frontZ - T, frontZ + T], [ROOM.store[2] - 0.06, ROOM.w / 2, frontZ - T, frontZ + T],
];
const FIRE = new THREE.MeshBasicMaterial({ vertexColors: true });   // 火は、部屋の明るさに関係なく同じ色で光る
function commonerRoom() {
  const g = new THREE.Group(), front = group('front_house', { cast: false }), ceil = group('ceil_house', { cast: false });
  g.userData.partitions = WALLS;
  g.userData.sideWalls = WALLS.slice(0, 3);
  // 床と床のすき間から外が見えないように、下に1枚敷く
  const under = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 1 }));
  under.rotation.x = -Math.PI / 2; under.position.y = -0.03;
  g.add(group('room_house'), front, ceil, under);
  // かまどの火（焚き口に向かって左・右。庶民の仕事では右を使う）
  const [sx, sz, gap] = ROOM.stove;
  g.userData.stoveFires = [1, 0].map((i) => {
    const f = group('fire_' + i, { cast: false });
    for (const m of f.children) if (!m.material.map) m.material = FIRE;
    f.position.set(sx + (i ? gap : -gap), 0, sz);
    g.add(f);
    return f;
  });
  return { group: g, front, ceil, w: ROOM.w, d: ROOM.d, h: ROOM.hc, cols: META.cols.map((c) => c.slice(1)).concat(WALLS) };
}

export { buildCommonerHouse, commonerRoom };
