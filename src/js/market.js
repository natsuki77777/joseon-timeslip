// 市場（Blender の 市場 から書き出した形）：土の通りの両側に、布とわらの屋根の屋台がならぶ。北側に石塀の屋敷（商人の店）
// データは market-data.js（作り方は mexp.py → pack.mjs）。中人・庶民の仕事で使う屋台は man-sets.js が TASKS の場所に置く
import * as THREE from '../lib/three.module.min.js';
import { clay } from './clay.js';
import * as MARKET from './market-data.js';
import { library, splitByPlace } from './palace.js';
import { MARKET_STALLS } from './data.js';

const { META, group } = library(MARKET);

// ---- 座標 ----
// Blender の地図（x=東, y=北、1m=1m）から、ゲームの座標（x=東, z=南）へ。通りのまん中が z=23.2
const OX = 20, OZ = 23.2;
const toX = (x) => OX + x, toZ = (y) => OZ - y;

// ---------------- 土の道 ----------------
// ふちがゆれて、草にとけこむ帯。[通る点], 幅の半分, 高さ
const ROADS = [
  [[[-17.6, 0], [-8, 0], [4, -0.05], [15.6, -0.1], [18.6, 0.2]], 3.0, 0.024],
  [[[16.4, -1], [16.9, 2.5], [16.9, 7], [16.9, 14.6]], 1.9, 0.03],
];
function road([points, half, y], n, material) {
  const V = points.map(([x, z]) => new THREE.Vector2(x, z)), length = [0];
  for (let i = 1; i < V.length; i++) length.push(length[i - 1] + V[i].distanceTo(V[i - 1]));
  const total = length[length.length - 1], steps = Math.ceil(total / 0.6), pos = [], uv = [], col = [], idx = [];
  const at = (s) => { let k = 0; while (k < V.length - 2 && length[k + 1] < s) k++; return V[k].clone().lerp(V[k + 1], Math.min(1, Math.max(0, (s - length[k]) / (length[k + 1] - length[k])))); };
  const across = [[-1, 0], [-0.9, 0.55], [-0.72, 1], [0, 1], [0.72, 1], [0.9, 0.55], [1, 0]], W = across.length;
  for (let i = 0; i <= steps; i++) {
    const s = (total * i) / steps, p = at(s), d = at(Math.min(total, s + 0.8)).sub(at(Math.max(0, s - 0.8))).normalize();
    const end = Math.min(1, (total - s) / 1.5, n ? 1 : s / 0.9);   // 端もぼかす
    for (const [u, a] of across) {
      const w = half + 0.17 * Math.sin(i * 0.9 + u * 7 + n) + 0.1 * Math.sin(i * 2.3 + u * 3);
      const x = p.x - d.y * w * u, z = p.y + d.x * w * u;
      pos.push(toX(x), y, toZ(z)); uv.push(x / 7, z / 7); col.push(1, 1, 1, a * Math.max(0, end));
    }
    if (i < steps) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + W; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
function dirt() {
  const img = new Image(), tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  img.onload = () => { tex.needsUpdate = true; };
  img.src = 'data:image/webp;base64,' + MARKET.IMG.dirtm;
  return clay(new THREE.MeshStandardMaterial({ map: tex, roughness: 1, vertexColors: true, transparent: true, depthWrite: false }), 'earth');
}

// ---------------- 外観 ----------------
function buildMarket(world) {
  const root = new THREE.Group();
  root.position.set(OX, 0, OZ);
  world.group.add(root);
  // 庶民の男の子の小さな売り場は、男の子の動作に合わせた屋台（man-sets.js）に置きかえる
  const small = (x, z) => x > 13.55 && x < 16.25 && z > 3.5 && z < 4.75;
  for (const n of ['stalls', 'goods', 'yard']) root.add(splitByPlace(group(n), small));
  const earth = dirt();
  ROADS.forEach((r, i) => world.group.add(road(r, i, earth)));
  // 屋敷の門：左右に滑って開く（中は商人の店）
  const { L, R } = META.door, mid = (L[0] + R[0]) / 2, door = new THREE.Group(), leaves = [];
  door.position.set(toX(mid), L[2], toZ(L[1]));
  for (const [side, p, [x]] of [[-1, 'L', L], [1, 'R', R]]) {
    const leaf = group('door_' + p, { cast: false });
    Object.assign(leaf.userData, { baseX: x - mid, side, slide: 0.56 });
    leaf.position.x = x - mid;
    door.add(leaf);
    leaves.push(leaf);
  }
  world.dynamic.add(door);
  world.doors = world.doors || {};
  world.doors.shop = { group: door, leaves, open: 0, target: 0, closeAt: 0 };
  world.sign('상점 商店', toX(mid), 2.5, toZ(6.5), 0);
  for (const [key, x, y, ry, s] of [['欅1', 19.6, 11.6, 0.3, 0.8], ['低木1', 12.6, 11.4, 0, 1.1], ['低木1', -7.1, 9.6, 1, 0.9], ['低木1', -17.1, 11.2, 2, 0.9]]) {
    world.collideCircle(toX(x), toZ(y), world.grove.add(key, toX(x), 0, toZ(y), ry, s), 3, 'tree');
  }
  marketColliders(world);
}

// 当たり判定（座標は Blender の地図）
function marketColliders(w) {
  const box = (x0, x1, y0, y1, h, tag) => w.collide(toX((x0 + x1) / 2), toZ((y0 + y1) / 2), Math.abs(x1 - x0), Math.abs(y1 - y0), h, 0, tag);
  const circle = (x, y, r, h = 0.6) => w.collideCircle(toX(x), toZ(y), r, h, 'jar');
  const roof = (x0, x1, y0, y1, h0, h1) => (w.roofBoxes || (w.roofBoxes = [])).push({ x0: toX(x0), x1: toX(x1), z0: toZ(y1), z1: toZ(y0), y0: h0, y1: h1 });
  // 屋台：低い箱（カメラは屋台ごしに見える）と、屋根
  for (const { bx, side } of MARKET_STALLS) {
    if (side === 'E') { box(18.2, 20.6, 0.7, 3.3, 1, 'stall'); roof(18.1, 20.8, 0.5, 3.5, 1.95, 2.7); continue; }
    const [y0, y1] = side === 'N' ? [3.2, 5.55] : [-5.7, -3.3];
    box(bx - 1.34, bx + 1.34, y0, y1, 1, 'stall');
    roof(bx - 1.4, bx + 1.4, y0 - 0.2, y1 + 0.2, 1.95, 2.7);
  }
  // 通りに出ている籠
  for (const [x, y, r] of [[-7.8, 2.85, 0.28], [-4.7, 2.85, 0.28], [5.25, 2.85, 0.28], [-12.7, -3.05, 0.45], [-7.8, -3, 0.28], [-6.4, -3, 0.28], [-0.95, -3, 0.28], [-4.6, -7, 0.75]]) circle(x, y, r);
  for (const [x, z, r] of [[7.15, 28.9, 0.65], [6.75, 27.8, 0.45], [37.75, 20.25, 0.35]]) w.collideCircle(x, z, r, 0.6, 'jar');
  // 庶民の男の子の屋台の日よけ（台と柱の当たり判定は man-sets.js）
  roof(14.0, 15.8, -5.2, -3.7, 1.6, 2.0);
  // 屋敷：石塀（中には入れない）と門
  box(-15.75, 0.2, 6.8, 12.9, 2.2, 'wall'); box(3.0, 7.95, 7.05, 12.9, 2.2, 'wall'); box(0.2, 3.0, 7.0, 12.9, 4, 'building');
  box(-14.6, -7.2, 8, 11.9, 4, 'building'); box(-6.4, -2.7, 8.8, 11.9, 4, 'building');
  for (const s of [-1, 1]) box(1.6 + s * 0.83, 1.6 + s * 1.35, 6.2, 7.1, 2.4, 'building');
  for (const s of [-1, 1]) box(1.6 + s * 1.24, 1.6 + s * 1.66, 5.3, 5.8, 0.45, 'rock');
  w.addFloor(toX(0.15), toX(3.05), toZ(7.2), toZ(5.7), 0.4);
  w.addRamp(toX(0.2), toX(3), toZ(4.5), toZ(5.7), 0, 0.4);
  roof(-15.3, -6.5, 7.2, 12.8, 2.9, 5); roof(-7, -2.1, 8.2, 12.6, 2.7, 4.6); roof(-0.3, 3.5, 5.5, 8.4, 2.95, 4.6);
}

export { buildMarket };
