// 建物の内部（手前の壁を外したドールハウスのような見せ方）
import * as THREE from '../lib/three.module.min.js';
import { mat, roundBox, sphere, cylinder, smoothLathe, blobSphere, TEX, texMat, mesh, canvasTex } from './geo.js';
import { buildCharacter } from './character.js';
import { NPC_LOOKS } from './data.js';
import { palaceRoom } from './palace.js';

const W = 12, D = 9, H = 3.4;


// 屏風の絵（墨の梅・ぶどう、色のついた牡丹）を canvas に描く
const paintCache = new Map();
function screenPainting(kind, seed = 1) {
  const key = kind + seed;
  if (paintCache.has(key)) return paintCache.get(key);
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = kind === 'peony' ? '#f3e7cf' : '#efe3c8'; g.fillRect(0, 0, 128, 256);
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  if (kind === 'peony') {
    g.strokeStyle = '#4f7d52'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(64, 250); g.bezierCurveTo(50, 180, 80, 140, 60, 70); g.stroke();
    for (let i = 0; i < 6; i++) { g.fillStyle = '#6f9f6a'; g.beginPath(); g.ellipse(40 + rnd() * 50, 90 + rnd() * 140, 16, 7, rnd() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 3; i++) {
      const x = 40 + rnd() * 50, y = 50 + i * 60;
      for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#d9566a' : '#ef8aa0'; g.beginPath(); g.arc(x + Math.cos(k) * 8, y + Math.sin(k) * 8, 11, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#f3c64f'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    }
  } else {
    g.strokeStyle = 'rgba(40,32,28,0.85)'; g.lineCap = 'round';
    const branch = (x, y, a, len, w) => {
      if (len < 8) return;
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      if (kind === 'plum' && rnd() > 0.45) { g.fillStyle = '#f6f1e8'; g.strokeStyle = 'rgba(40,32,28,0.6)'; g.lineWidth = 1; g.beginPath(); g.arc(x2, y2, 4, 0, Math.PI * 2); g.fill(); g.stroke(); g.strokeStyle = 'rgba(40,32,28,0.85)'; }
      if (kind === 'grape' && rnd() > 0.6) { g.fillStyle = 'rgba(60,50,70,0.75)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x2 + (k % 2) * 5, y2 + k * 4, 3.5, 0, Math.PI * 2); g.fill(); } }
      branch(x2, y2, a - 0.5 + rnd() * 0.3, len * 0.7, w * 0.7);
      branch(x2, y2, a + 0.4 + rnd() * 0.3, len * 0.65, w * 0.7);
    };
    branch(20 + rnd() * 30, 250, -1.3, 70, 6);
  }
  g.strokeStyle = 'rgba(74,52,38,0.35)'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 250);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  paintCache.set(key, tex);
  return tex;
}
// 屏風（8枚または指定の枚数を、少しずつ折り曲げて立てる）
function folding(g, kind, n, x, z, panelW = 0.62, h = 1.8, frame = 0x24345e) {
  for (let i = 0; i < n; i++) {
    const p = new THREE.Group();
    const fr = mesh(roundBox(panelW, h, 0.05, 0.02), mat(frame, { roughness: 0.6 }));
    p.add(fr);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(panelW * 0.84, h * 0.8), new THREE.MeshStandardMaterial({ map: screenPainting(kind, i + 1), roughness: 0.9 }));
    art.position.z = 0.03;
    p.add(art);
    p.position.set(x - (n * panelW) / 2 + panelW * (i + 0.5), h / 2 + 0.05, z + (i % 2) * 0.1);
    p.rotation.y = (i % 2 ? 0.18 : -0.18);
    g.add(p);
  }
}
// 布団（敷布団と掛け布団、枕）
// ふっくらした掛け布団：紺色に広いアイボリーの縁、細い金の線、雲と花の刺繍
let quiltTex = null;
function quiltTexture() {
  if (quiltTex) return quiltTex;
  quiltTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f4ecd9'; g.fillRect(0, 0, w, h);
    const b = 74;
    g.fillStyle = '#2c3e6b'; g.fillRect(b, b, w - b * 2, h - b * 2);
    g.strokeStyle = '#d9b45a'; g.lineWidth = 5; g.strokeRect(b - 10, b - 10, w - (b - 10) * 2, h - (b - 10) * 2);
    // 布の織り目
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
    // 雲と花の刺繍（控えめに）
    const cloud = (x, y, s) => { g.strokeStyle = 'rgba(230,214,170,0.75)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9 * s, Math.PI, 0); g.arc(x + 14 * s, y, 7 * s, Math.PI, 0); g.arc(x + 26 * s, y + 2 * s, 5 * s, Math.PI, 0.3); g.stroke(); g.beginPath(); g.moveTo(x - 9 * s, y); g.quadraticCurveTo(x + 10 * s, y + 10 * s, x + 31 * s, y + 3 * s); g.stroke(); };
    const flower = (x, y, s) => { g.fillStyle = 'rgba(233,163,176,0.85)'; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; g.beginPath(); g.arc(x + Math.cos(a) * 6 * s, y + Math.sin(a) * 6 * s, 4.5 * s, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#e8c45a'; g.beginPath(); g.arc(x, y, 3 * s, 0, Math.PI * 2); g.fill(); };
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = b + 40 + x * 92 + (y % 2) * 40, cy = b + 50 + y * 92; if ((x + y) % 2) cloud(cx, cy, 1); else flower(cx + 10, cy, 1); }
  });
  return quiltTex;
}
function softQuilt(w = 1.25, d = 1.45, h = 0.2) {
  // 角のない厚い箱を、上がふくらむように少しずつ押し上げ、表面にゆるい凹凸をつける
  const geo = new THREE.BoxGeometry(w, h, d, 28, 4, 28);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = x / (w / 2), v = z / (d / 2);
    // 縁を丸く（スーパー楕円）
    const edge = Math.max(0, 1 - Math.pow(Math.max(Math.abs(u), Math.abs(v)), 6));
    if (y > 0) y = h * 0.15 + h * 0.85 * Math.pow(edge, 0.35) * (1 + 0.35 * (1 - u * u) * (1 - v * v)) + 0.012 * Math.sin(u * 7) * Math.sin(v * 6);
    else y = -h * 0.5 * Math.pow(edge, 0.2);
    const k = 1 - 0.06 * (1 - edge);
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: quiltTexture(), roughness: 0.9 });
  const q = new THREE.Mesh(geo, m);
  q.castShadow = true; q.receiveShadow = true;
  return q;
}
function bedding(color = 0x2f5fa8, under = 0xf3ece0) {
  const b = new THREE.Group();
  const yo = mesh(roundBox(1.3, 0.14, 2.1, 0.06), mat(under));
  yo.position.y = 0.07; b.add(yo);
  const ibul = softQuilt(1.25, 1.45, 0.2);
  ibul.position.set(0, 0.16, 0.3); b.add(ibul);
  const pillow = mesh(new THREE.CapsuleGeometry(0.12, 0.45, 6, 14), mat(0xc8423c));
  pillow.rotation.z = Math.PI / 2; pillow.position.set(0, 0.26, -0.75); b.add(pillow);
  return b;
}
// 燭台（細長い台にろうそく）
function candleStand() {
  const g = new THREE.Group();
  const brass = mat(0xc9a24a, { roughness: 0.35, metalness: 0.5 });
  const base = mesh(cylinder(0.16, 0.22, 0.05, 24), brass); base.position.y = 0.03; g.add(base);
  const pole = mesh(cylinder(0.02, 0.025, 1.1, 10), brass); pole.position.y = 0.6; g.add(pole);
  const dish = mesh(cylinder(0.12, 0.08, 0.04, 20), brass); dish.position.y = 1.15; g.add(dish);
  const candle = mesh(cylinder(0.035, 0.035, 0.22, 12), mat(0xf6f1e8)); candle.position.y = 1.28; g.add(candle);
  const flame = mesh(sphere(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc46b })); flame.scale.y = 1.6; flame.position.y = 1.43; g.add(flame);
  return g;
}

function room(group, floorTex, wallColor = 0xffffff) {
  const floor = mesh(roundBox(W, 0.3, D, 0.1), texMat(floorTex, 0xffffff, floorTex === TEX.maru ? [3, 1.5] : [2.4, 1.8]), { cast: false });
  floor.position.y = -0.15;
  group.add(floor);
  const wallM = texMat(TEX.plaster, wallColor, [2, 1]);
  const back = mesh(roundBox(W, H, 0.3, 0.1), wallM);
  back.position.set(0, H / 2, -D / 2);
  group.add(back);
  for (const s of [-1, 1]) {
    const side = mesh(roundBox(0.3, H, D, 0.1), wallM);
    side.position.set(s * W / 2, H / 2, 0);
    group.add(side);
    // 障子窓
    const win = mesh(roundBox(0.12, 1.4, 2.4, 0.05), texMat(TEX.lattice, 0xffffff, [2, 1]));
    win.position.set(s * (W / 2 - 0.18), 1.9, -0.5);
    group.add(win);
  }
  // 柱と梁
  const woodM = mat(0x9a6a4a);
  for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) {
    const c = mesh(cylinder(0.18, 0.2, H + 0.4, 20), woodM);
    c.position.set(x, (H + 0.4) / 2, z);
    group.add(c);
  }
  const beam = mesh(roundBox(W + 0.4, 0.35, 0.4, 0.1), woodM);
  beam.position.set(0, H + 0.2, -D / 2);
  group.add(beam);
  // 前の壁（真ん中が入口。開いた両開きの扉の向こうに外の明るい庭が見える）
  const front = new THREE.Group();
  group.add(front);
  group.userData.frontWall = front;
  const DW = 2.2, DH = 2.5;
  for (const sx of [-1, 1]) {
    const seg = mesh(roundBox((W - DW) / 2, H, 0.3, 0.1), wallM);
    seg.position.set(sx * (DW / 2 + (W - DW) / 4), H / 2, D / 2);
    front.add(seg);
    const win = mesh(roundBox(1.8, 1.2, 0.12, 0.05), texMat(TEX.lattice, 0xffffff, [2, 1]));
    win.position.set(sx * (DW / 2 + (W - DW) / 4), 1.9, D / 2 - 0.18);
    front.add(win);
    // 開いた扉（内側に開いて壁に沿う）
    const leaf = mesh(roundBox(DW / 2 - 0.05, DH - 0.1, 0.07, 0.02), texMat(TEX.lattice, 0xfff7ea, [1, 1.4]));
    // 引き戸（ミダジ）：左右の壁の内側へ滑らせて開けてある
    leaf.position.set(sx * (DW / 2 + DW / 4 - 0.05), DH / 2, D / 2 - 0.2);
    front.add(leaf);
    const post = mesh(roundBox(0.18, DH + 0.1, 0.36, 0.04), woodM);
    post.position.set(sx * (DW / 2 + 0.05), (DH + 0.1) / 2, D / 2);
    front.add(post);
  }
  const lintel = mesh(roundBox(W, H - DH, 0.3, 0.08), wallM);
  lintel.position.set(0, DH + (H - DH) / 2, D / 2);
  front.add(lintel);
  const head = mesh(roundBox(DW + 0.4, 0.2, 0.4, 0.04), woodM);
  head.position.set(0, DH + 0.05, D / 2);
  front.add(head);
  const sill = mesh(roundBox(DW + 0.2, 0.12, 0.4, 0.04), woodM);
  sill.position.set(0, 0.04, D / 2);
  front.add(sill);
  // 外（庭と空）
  const outside = new THREE.Group();
  const yard = mesh(new THREE.PlaneGeometry(16, 10), mat(0xeadcc8, { roughness: 1 }), { cast: false });
  yard.rotation.x = -Math.PI / 2; yard.position.set(0, -0.3, D / 2 + 5);
  outside.add(yard);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshBasicMaterial({ color: 0xcfe5ff }));
  sky.position.set(0, 4, D / 2 + 9);
  sky.rotation.y = Math.PI;
  outside.add(sky);
  const hedge = mesh(roundBox(16, 1.4, 0.6, 0.3), mat(0x7fbf6a), { cast: false });
  hedge.position.set(0, 0.4, D / 2 + 7.5);
  outside.add(hedge);
  group.add(outside);
  // 天井：切妻の屋根裏。垂木（서까래）が並び、真ん中に棟木、横に大梁。上を向いたときだけ見える
  const ceil = new THREE.Group();
  ceil.name = 'ceiling';
  group.add(ceil);
  group.userData.ceilingGroup = ceil;
  const RH = 1.7; // 棟の高さ（壁の上から）
  const half = W / 2 + 0.2, slope = Math.hypot(half, RH), ang = Math.atan2(RH, half);
  const boardM = mat(0xc9a27a, { roughness: 0.85, side: THREE.DoubleSide });
  const raftM = mat(0x8a6448, { roughness: 0.8 });
  for (const sx of [-1, 1]) {
    const board = mesh(new THREE.PlaneGeometry(slope, D + 0.6), boardM, { cast: false });
    board.rotation.x = -Math.PI / 2;
    board.rotation.order = 'YXZ';
    board.rotation.set(-Math.PI / 2, 0, 0);
    const pivot = new THREE.Group();
    pivot.position.set(sx * half / 2, H + RH / 2 + 0.06, 0);
    pivot.rotation.z = -sx * ang;
    pivot.add(board);
    ceil.add(pivot);
    for (let z = -D / 2 + 0.3; z <= D / 2 - 0.2; z += 0.55) {
      const r = mesh(cylinder(0.06, 0.06, slope, 10), raftM, { cast: false });
      r.rotation.z = Math.PI / 2 + sx * ang;
      r.position.set(sx * half / 2, H + RH / 2 - 0.03, z);
      ceil.add(r);
    }
    // 屋根の三角の壁（前と後ろ）
  }
  for (const zz of [-D / 2, D / 2]) {
    const tri = new THREE.Shape();
    tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, RH); tri.lineTo(-half, 0);
    const gable = mesh(new THREE.ShapeGeometry(tri), texMat(TEX.plaster, wallColor, [2, 1]), { cast: false });
    gable.material.side = THREE.DoubleSide;
    gable.position.set(0, H, zz);
    ceil.add(gable);
  }
  const ridge = mesh(roundBox(0.32, 0.32, D + 0.4, 0.08), woodM, { cast: false });
  ridge.position.set(0, H + RH - 0.05, 0);
  ceil.add(ridge);
  for (const zz of [-D / 4, D / 4]) {
    const tie = mesh(roundBox(W, 0.34, 0.34, 0.08), woodM, { cast: false });
    tie.position.set(0, H + 0.05, zz);
    ceil.add(tie);
    const post = mesh(roundBox(0.22, RH - 0.2, 0.22, 0.05), woodM, { cast: false });
    post.position.set(0, H + RH / 2, zz);
    ceil.add(post);
  }
  group.userData.ceiling = (x) => H + RH * Math.max(0, 1 - Math.abs(x) / half);
  // ろうそく（夜になると火がともり、部屋を照らす）
  group.userData.flames = [];
  for (const sx of [-1, 1]) {
    const cs = candleStand();
    cs.position.set(sx * (W / 2 - 0.7), 0, -D / 2 + 0.8);
    group.add(cs);
    const fl = cs.children[cs.children.length - 1];
    group.userData.flames.push(fl);
    const pl = new THREE.PointLight(0xffb060, 0, 7, 1.8);
    pl.position.set(sx * (W / 2 - 0.7), 1.5, -D / 2 + 0.8);
    group.add(pl);
    fl.userData.light = pl;
  }
  // 出口のマット
  const exitMat = mesh(new THREE.CircleGeometry(0.9, 40), new THREE.MeshBasicMaterial({ color: 0xf0af3f, transparent: true, opacity: 0.55 }), { cast: false });
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(0, 0.02, D / 2 - 0.6);
  group.add(exitMat);
  group.userData.exit = new THREE.Vector3(0, 0, D / 2 - 0.6);
  group.userData.exitMat = exitMat;
}

function lowTable(w = 1.6, d = 0.9, h = 0.45, color = 0x9a6a4a) {
  const g = new THREE.Group();
  const top = mesh(roundBox(w, 0.1, d, 0.04), mat(color));
  top.position.y = h;
  g.add(top);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const leg = mesh(cylinder(0.05, 0.05, h, 12), mat(0x6e4a33));
    leg.position.set(s * (w / 2 - 0.12), h / 2, t * (d / 2 - 0.12));
    g.add(leg);
  }
  return g;
}
function books(n = 3) {
  const g = new THREE.Group();
  const cols = [0x5b86c4, 0xd9b77a, 0xc8574a, 0x6f9f86];
  for (let i = 0; i < n; i++) {
    const b = mesh(roundBox(0.5, 0.07, 0.36, 0.02), mat(cols[i % cols.length]));
    b.position.y = 0.04 + i * 0.075;
    b.rotation.y = (i % 2) * 0.12;
    g.add(b);
  }
  return g;
}
function cushion(color = 0xd94e5a) {
  const c = mesh(roundBox(0.9, 0.16, 0.9, 0.07), mat(color));
  c.position.y = 0.08;
  return c;
}
function jar(scale = 1) {
  const j = mesh(smoothLathe([[0.001, 0], [0.35, 0.02], [0.55, 0.4], [0.5, 0.75], [0.3, 0.9], [0.32, 0.98], [0.001, 1.0]], 32, 20, 'onggi'), mat(0x7a4b34, { roughness: 0.35 }));
  j.scale.setScalar(scale);
  return j;
}
function bowl(color = 0xf6f1e8) {
  return mesh(smoothLathe([[0.001, 0], [0.08, 0], [0.13, 0.07], [0.12, 0.09], [0.001, 0.03]], 24, 10, 'bowl'), mat(color, { roughness: 0.3 }));
}

// 部屋ごとの家具。colliders はプレイヤーが通れない場所
// ---- 部屋の小物（参考画像：本棚・掛け軸・薬草の束・薬の袋・つるしたかご・笠・農具） ----
function bookshelf(w = 1.8, h = 2.2) {
  const g = new THREE.Group();
  const wood = mat(0x6e4a33);
  const back = mesh(roundBox(w, h, 0.06, 0.02), mat(0x5a3e2b)); back.position.set(0, h / 2, -0.2); g.add(back);
  for (const sx of [-1, 1]) { const side = mesh(roundBox(0.06, h, 0.45, 0.02), wood); side.position.set(sx * w / 2, h / 2, 0); g.add(side); }
  const cols = [0xc8b08a, 0xa7d9e6, 0xe8c9a0, 0x8a5a3a, 0xbee5c8, 0xf3ece0];
  for (let k = 0; k < 4; k++) {
    const y = 0.1 + k * (h - 0.2) / 4;
    const bd = mesh(roundBox(w, 0.04, 0.45, 0.01), wood); bd.position.y = y; g.add(bd);
    let x = -w / 2 + 0.1;
    let n = 0;
    while (x < w / 2 - 0.2) { const bw = 0.06 + ((k * 7 + n) % 3) * 0.02; const bh = 0.32 + ((n * 5 + k) % 3) * 0.06; const b = mesh(roundBox(bw, bh, 0.3, 0.01), mat(cols[(n + k) % cols.length])); b.position.set(x + bw / 2, y + 0.02 + bh / 2, 0); g.add(b); x += bw + 0.01; n++; if (n % 7 === 6) x += 0.15; }
  }
  return g;
}
function hangingScroll(seed = 1) {
  const g = new THREE.Group();
  const paper = mesh(roundBox(0.5, 1.3, 0.01, 0.005), mat(0xfaf3e4)); g.add(paper);
  for (const y of [-0.68, 0.68]) { const rod = mesh(cylinder(0.025, 0.025, 0.6, 8), mat(0x5a3e2b)); rod.rotation.z = Math.PI / 2; rod.position.y = y; g.add(rod); }
  for (let i = 0; i < 6; i++) { const c = mesh(roundBox(0.09, 0.09, 0.012, 0.01), mat(0x2a2522)); c.position.set(((i + seed) % 2) * 0.12 - 0.06, 0.45 - i * 0.17, 0.008); g.add(c); }
  return g;
}
function herbBundle() {
  const g = new THREE.Group();
  const tie = mesh(cylinder(0.03, 0.03, 0.06, 8), mat(0xc8a46e)); g.add(tie);
  for (let i = 0; i < 9; i++) { const st = mesh(cylinder(0.008, 0.004, 0.45, 5), mat(i % 3 ? 0x7a8a4a : 0x8a6a3a)); st.position.set(Math.cos(i) * 0.03, -0.22, Math.sin(i) * 0.03); st.rotation.set(Math.sin(i) * 0.2, 0, Math.cos(i) * 0.2); g.add(st); const lf = mesh(sphere(0.035, 8, 6), mat(0x6f8a4a)); lf.scale.set(1, 0.4, 0.6); lf.position.set(Math.cos(i) * 0.06, -0.38, Math.sin(i) * 0.06); g.add(lf); }
  return g;
}
function medBag() {
  const g = new THREE.Group();
  const b = mesh(roundBox(0.5, 0.3, 0.22, 0.08), mat(0x4a3a30, { roughness: 0.6 })); b.position.y = 0.15; g.add(b);
  const h = mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 20, Math.PI), mat(0x3a2a22)); h.position.y = 0.3; g.add(h);
  return g;
}
function hangBasket() { return mesh(smoothLathe([[0.001, 0], [0.18, 0], [0.24, 0.12], [0.25, 0.14], [0.001, 0.04]], 20, 6, 'hbask'), mat(0xc8a46e, { roughness: 0.9 })); }
function strawHat() { return mesh(new THREE.ConeGeometry(0.35, 0.22, 20), mat(0xd9c79a, { roughness: 1 })); }
function sickle() {
  const g = new THREE.Group();
  const h = mesh(cylinder(0.02, 0.02, 0.45, 8), mat(0x8a6448)); h.position.y = 0.22; g.add(h);
  const blade = mesh(new THREE.TorusGeometry(0.12, 0.015, 6, 16, Math.PI), mat(0x5a5a5a, { metalness: 0.6 })); blade.position.set(0.12, 0.45, 0); g.add(blade);
  return g;
}
function openWindow(g, x, z, w, h, y, green = 0x6fae5a) {
  const frame = mesh(roundBox(w + 0.2, h + 0.2, 0.12, 0.02), mat(0x8a5a36)); frame.position.set(x, y + h / 2, z + 0.02); g.add(frame);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xffffff, map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const t = c.getContext('2d'); const gr = t.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#dff0ff'); gr.addColorStop(1, '#f6fbff'); t.fillStyle = gr; t.fillRect(0, 0, 256, 160); for (let i = 0; i < 40; i++) { t.fillStyle = ['#5f9a4a', '#7fbf6a', '#4f8a3a'][i % 3]; t.beginPath(); t.arc(Math.random() * 256, 40 + Math.random() * 130, 14 + Math.random() * 26, 0, Math.PI * 2); t.fill(); } t.fillStyle = '#6e4a33'; for (let i = 0; i < 5; i++) t.fillRect(20 + i * 52, 70, 5, 90); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; })() }));
  view.position.set(x, y + h / 2, z + 0.09); g.add(view);
  const sill = mesh(roundBox(w + 0.3, 0.08, 0.25, 0.02), mat(0x9a6a4a)); sill.position.set(x, y, z + 0.12); g.add(sill);
  // 開いた格子の窓の戸（左右）
  for (const sx of [-1, 1]) { const lf = mesh(roundBox(w / 2, h, 0.05, 0.01), texMat(TEX.lattice, 0xfff7ea, [1, 1.5])); lf.position.set(x + sx * (w * 0.75 + 0.1), y + h / 2, z + 0.1); g.add(lf); }
}
function openBookMesh() {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const pg = mesh(roundBox(0.22, 0.02, 0.3, 0.005), mat(0xfffaf0)); pg.position.x = sx * 0.11; pg.rotation.z = -sx * 0.1; g.add(pg);
    for (let r = 0; r < 4; r++) { const ln = mesh(roundBox(0.012, 0.005, 0.22, 0.002), mat(0x2a2522)); ln.position.set(sx * (0.05 + r * 0.04), 0.014, 0); g.add(ln); }
  }
  return g;
}


// 韓屋の部屋らしさ：壁の下の腰板と、左右の格子戸（参考写真）
function hanokWalls(g) {
  const panelM = mat(0x8a5a36, { roughness: 0.7 });
  for (const sx of [-1, 1]) {
    const wain = mesh(roundBox(0.06, 0.7, D - 0.6, 0.02), panelM); wain.position.set(sx * (W / 2 - 0.18), 0.35, 0); g.add(wain);
    for (let k = 0; k < 2; k++) {
      const door = mesh(roundBox(0.06, 2.1, 1.1, 0.02), texMat(TEX.lattice, 0xfff7ea, [1, 2.4])); door.position.set(sx * (W / 2 - 0.2), 1.45, 1.4 + k * 1.15); g.add(door);
    }
  }
  const back = mesh(roundBox(W - 0.6, 0.7, 0.06, 0.02), panelM); back.position.set(0, 0.35, -D / 2 + 0.18); g.add(back);
  for (let i = 0; i < 8; i++) { const st = mesh(roundBox(0.05, 0.66, 0.08, 0.01), mat(0x6e4a33)); st.position.set(-W / 2 + 0.9 + i * 1.45, 0.35, -D / 2 + 0.2); g.add(st); }
}

const BUILDERS = {
  // 両班の舎廊房：主人が学問をし、客を迎える部屋（文机・書棚・墨の屏風・座布団）
  // 舎廊채（サランチェ）：両班の男性の部屋。学問をし、客を迎えて語り合う（参考写真：板の間・格子戸・腰板・庭の見える窓）
  yangban(g, col) {
    room(g, TEX.maru, 0xf6efe2);
    hanokWalls(g);
    // 奥の窓：開け放つと庭の松が見える
    openWindow(g, 0, -D / 2 + 0.16, 3.0, 1.7, 1.6);
    // 学問の机（書案）と、開いた本・筆・すずり
    const desk = lowTable(1.5, 0.6, 0.4, 0x6e4a33); desk.position.set(-2.6, 0, -2.6); g.add(desk);
    const ob = openBookMesh(); ob.position.set(-2.7, 0.45, -2.6); g.add(ob);
    const ink = mesh(roundBox(0.22, 0.05, 0.3, 0.02), mat(0x2a2522)); ink.position.set(-2.1, 0.45, -2.6); g.add(ink);
    const brushStand = mesh(cylinder(0.06, 0.07, 0.2, 14), mat(0xf4f1ea, { roughness: 0.3 })); brushStand.position.set(-1.95, 0.5, -2.8); g.add(brushStand);
    for (let i = 0; i < 3; i++) { const b = mesh(cylinder(0.01, 0.01, 0.32, 6), mat(0x8a6448)); b.position.set(-1.97 + i * 0.02, 0.68, -2.8); b.rotation.z = (i - 1) * 0.15; g.add(b); }
    const stdy = cushion(0xb8322c); stdy.position.set(-2.6, 0, -1.9); g.add(stdy);
    // 客と語り合う：低い茶卓と、向かい合う座布団と背もたれ（보료）
    const tea = lowTable(1.1, 0.7, 0.36, 0x9a6a4a); tea.position.set(1.6, 0, -0.6); g.add(tea);
    for (const sx of [-1, 1]) {
      const c = cushion(0x9a2a2a); c.scale.set(0.8, 1, 0.8); c.position.set(1.6 + sx * 1.05, 0, -0.6); g.add(c);
      const back = mesh(roundBox(0.12, 0.6, 0.6, 0.05), mat(0x6e4a33)); back.position.set(1.6 + sx * 1.45, 0.4, -0.6); back.rotation.z = -sx * 0.25; g.add(back);
    }
    for (let i = 0; i < 2; i++) { const cup = mesh(smoothLathe([[0.001, 0], [0.04, 0], [0.05, 0.06], [0.001, 0.01]], 16, 4, 'cup'), mat(0xf4f1ea, { roughness: 0.2 })); cup.position.set(1.4 + i * 0.4, 0.42, -0.6); g.add(cup); }
    // 本棚（四方卓子）と書物、掛け軸
    const bs = bookshelf(2.0, 2.3); bs.position.set(5.55, 0, -1.6); bs.rotation.y = -Math.PI / 2; g.add(bs);
    for (const sx of [-1, 1]) { const sc = hangingScroll(sx > 0 ? 1 : 0); sc.position.set(sx * 3.4, 2.0, -D / 2 + 0.17); g.add(sc); }
    const chest = mesh(roundBox(1.6, 0.55, 0.5, 0.05), mat(0x7a5236)); chest.position.set(-5.2, 0.28, 1.6); chest.rotation.y = Math.PI / 2; g.add(chest);
    col.push([-2.6, -2.6, 1.6, 0.7], [1.6, -0.6, 1.2, 0.8], [5.4, -1.6, 0.6, 2.1], [-5.2, 1.6, 0.6, 1.7]);
  },
  // 안채（アンチェ）：女性と家族の部屋。食事・家事・子育て（参考写真：白い壁と格子戸、低い膳、白い座布団、花）
  anchae(g, col) {
    room(g, TEX.jangpan, 0xfbf6ec);
    hanokWalls(g);
    openWindow(g, 0, -D / 2 + 0.16, 1.6, 1.4, 1.5, 0xdfe8d0);
    // 低い膳に花びん、白い座布団
    const t = lowTable(1.2, 0.6, 0.36, 0x3a2a22); t.position.set(0, 0, -2.6); g.add(t);
    const vase = mesh(smoothLathe([[0.001, 0], [0.12, 0], [0.18, 0.2], [0.1, 0.38], [0.08, 0.42], [0.001, 0.43]], 24, 12, 'vase2'), mat(0x1f1a18, { roughness: 0.2 })); vase.position.set(0.3, 0.41, -2.6); g.add(vase);
    for (let i = 0; i < 9; i++) { const f = mesh(sphere(0.05, 8, 6), mat(0x9a7ad0)); f.position.set(0.3 + Math.cos(i) * 0.15, 0.95 + (i % 3) * 0.08, -2.6 + Math.sin(i) * 0.1); g.add(f); }
    for (const sx of [-1, 1]) { const c = cushion(0xf4f1ea); c.scale.set(0.7, 1, 0.7); c.position.set(sx * 0.75, 0, -1.6); g.add(c); }
    // 衣食：つづらと反物、針仕事のかご、たたんだ布団と箱だんす（반닫이）
    const ban = mesh(roundBox(1.6, 0.8, 0.6, 0.05), mat(0x6e4a33)); ban.position.set(-4.6, 0.4, -3.6); g.add(ban);
    for (let k = 0; k < 3; k++) { const f = mesh(roundBox(1.4, 0.15, 0.55, 0.06), mat([0xf4a7b5, 0xf3ece0, 0x7eb6ff][k])); f.position.set(-4.6, 0.88 + k * 0.16, -3.6); g.add(f); }
    const sew = mesh(smoothLathe([[0.001, 0], [0.22, 0], [0.28, 0.12], [0.29, 0.14], [0.001, 0.04]], 20, 6, 'sew'), mat(0xc8a46e)); sew.position.set(-2.2, 0, -0.2); g.add(sew);
    for (let i = 0; i < 3; i++) { const th = mesh(cylinder(0.04, 0.04, 0.08, 10), mat([0xd94e5a, 0x5b86c4, 0xf0c040][i])); th.position.set(-2.3 + i * 0.1, 0.15, -0.2); g.add(th); }
    const cloth = mesh(roundBox(0.6, 0.02, 0.45, 0.01), mat(0xf4a7b5)); cloth.position.set(-1.6, 0.01, -0.3); g.add(cloth);
    // 子育て：ゆりかご（요람）
    const cradle = new THREE.Group();
    const bs = mesh(smoothLathe([[0.001, 0.08], [0.3, 0.06], [0.36, 0.25], [0.34, 0.27], [0.001, 0.12]], 24, 6, 'cradle'), mat(0x9a6a4a)); bs.scale.set(1.4, 1, 0.8); cradle.add(bs);
    const baby = mesh(sphere(0.12, 16, 12), mat(0xf6d2b6)); baby.position.set(0.15, 0.3, 0); cradle.add(baby);
    const blanket = mesh(roundBox(0.35, 0.08, 0.3, 0.04), mat(0xf4a7b5)); blanket.position.set(-0.08, 0.26, 0); cradle.add(blanket);
    cradle.position.set(3.4, 0, -2.6); g.add(cradle);
    g.userData.cradle = cradle;
    // 家族の食事のお膳（丸い小盤）
    const soban = lowTable(0.9, 0.9, 0.34, 0x9a6a4a); soban.position.set(3.4, 0, 0.6); g.add(soban);
    col.push([0, -2.6, 1.3, 0.7], [-4.6, -3.6, 1.7, 0.7], [3.4, -2.6, 1.1, 0.7], [3.4, 0.6, 1.0, 1.0], [-2.2, -0.2, 0.6, 0.6]);
  },
  seodang(g, col) {
    room(g, TEX.maru);
    const t = lowTable(1.4, 0.7, 0.4);
    t.position.set(0, 0, -3.2); g.add(t);
    const bk = books(4); bk.position.set(0, 0.45, -3.2); g.add(bk);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
      const d = lowTable(1.0, 0.6, 0.32);
      const x = -2.6 + k * 2.6, z = -0.6 + r * 1.8;
      d.position.set(x, 0, z); g.add(d);
      const b = openBookMesh(); b.scale.setScalar(0.9); b.position.set(x, 0.37, z); g.add(b);
      // 机の前に座って本を読む子ども（声に出して読む）
      const kid = buildCharacter({ ...NPC_LOOKS.child, top: [0xf6f1e8, 0xbee5c8, 0xa7d9e6, 0xffd9a0, 0xf4c4cc, 0xf6f1e8][r * 3 + k] });
      kid.position.set(x, -0.2, z + 0.6); kid.rotation.y = Math.PI;
      kid.userData.anim.pose = 'read'; kid.userData.anim.poseW = 1; kid.userData.anim.t = r * 3 + k;
      g.add(kid);
      (g.userData.actors || (g.userData.actors = [])).push(kid);
      col.push([x, z + 0.2, 1.1, 1.2]);
    }
    col.push([0, -3.2, 1.6, 0.9]);
  },
  clinic(g, col) {
    room(g, TEX.maru);
    // 薬だんす（小さな引き出しがたくさん）
    const cab = mesh(roundBox(3.2, 2.4, 0.7, 0.1), mat(0x9a6a4a));
    cab.position.set(-2.4, 1.2, -D / 2 + 0.6); g.add(cab);
    const knobM = mat(0xf0af3f, { roughness: 0.4, metalness: 0.3 });
    for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) {
      const drawer = mesh(roundBox(0.46, 0.38, 0.06, 0.03), mat(0xb27c56));
      drawer.position.set(-3.6 + i * 0.5, 0.35 + k * 0.44, -D / 2 + 0.97); g.add(drawer);
      const kn = mesh(sphere(0.03, 12, 8), knobM);
      kn.position.set(-3.6 + i * 0.5, 0.35 + k * 0.44, -D / 2 + 1.02); g.add(kn);
    }
    const t = lowTable(1.6, 0.9, 0.45); t.position.set(1.6, 0, -2); g.add(t);
    const mortar = mesh(smoothLathe([[0.001, 0], [0.18, 0], [0.22, 0.18], [0.2, 0.2], [0.001, 0.1]], 24, 10, 'mortar'), mat(0xbdb5a8));
    mortar.position.set(1.4, 0.5, -2); g.add(mortar);
    // 天井からつるした薬草の束、薬の袋と医学の本（参考画像）
    const pole = mesh(cylinder(0.04, 0.04, 4, 8), mat(0x6e4a33)); pole.rotation.z = Math.PI / 2; pole.position.set(2.6, 2.7, -3.6); g.add(pole);
    for (let i = 0; i < 6; i++) { const hb = herbBundle(); hb.position.set(1.0 + i * 0.62, 2.68, -3.6); g.add(hb); }
    const bag = medBag(); bag.position.set(2.1, 0.5, -2.05); g.add(bag);
    const bk = books(2); bk.position.set(1.0, 0.5, -2.0); g.add(bk);
    col.push([-2.4, -D / 2 + 0.6, 3.4, 1], [1.6, -2, 1.8, 1.1]);
  },
  interp(g, col) {
    room(g, TEX.maru);
    const t = lowTable(2, 0.9, 0.45); t.position.set(0, 0, -2.6); g.add(t);
    const bk = books(4); bk.position.set(-0.5, 0.5, -2.6); g.add(bk);
    // 巻物
    const scroll = mesh(cylinder(0.06, 0.06, 1, 16), mat(0xf6ecd9));
    scroll.rotation.z = Math.PI / 2; scroll.position.set(0.5, 0.56, -2.5); g.add(scroll);
    const globeStand = mesh(roundBox(1.6, 1.8, 0.6, 0.08), mat(0x8a5a3a));
    globeStand.position.set(4.4, 0.9, -3.4); g.add(globeStand);
    col.push([0, -2.6, 2.2, 1.1], [4.4, -3.4, 1.8, 0.8]);
  },
  shop(g, col) {
    room(g, TEX.wood, 0xf1e2c8);
    const shelf = mesh(roundBox(6, 2.2, 0.8, 0.1), mat(0x9a6a4a));
    shelf.position.set(0, 1.1, -D / 2 + 0.7); g.add(shelf);
    const cols = [0xd94e5a, 0x5b86c4, 0xf0af3f, 0x7fb3ab, 0xf6f1e8];
    for (let i = 0; i < 8; i++) {
      const r = mesh(cylinder(0.18, 0.18, 0.9, 20), mat(cols[i % cols.length]));
      r.rotation.z = Math.PI / 2; r.position.set(-2.4 + i * 0.68, 2.3, -D / 2 + 0.7); g.add(r);
    }
    const counter = mesh(roundBox(3, 0.9, 1, 0.12), mat(0xb27c56)); counter.position.set(0, 0.45, -1.4); g.add(counter);
    for (let i = 0; i < 3; i++) { const b = mesh(smoothLathe([[0.001, 0], [0.3, 0], [0.42, 0.25], [0.44, 0.3], [0.001, 0.12]], 28, 12, 'basket'), mat(0xc8a46e)); b.position.set(-0.9 + i * 0.9, 0.9, -1.4); g.add(b); const f = mesh(blobSphere(0.22, i + 4), mat([0xf0af3f, 0x9ccc72, 0xd94e5a][i])); f.position.set(-0.9 + i * 0.9, 1.15, -1.4); f.scale.y = 0.6; g.add(f); }
    for (let i = 0; i < 2; i++) { const j = jar(0.8); j.position.set(4.6, 0, -1 + i * 1.2); g.add(j); }
    col.push([0, -D / 2 + 0.7, 6.2, 1], [0, -1.4, 3.2, 1.2], [4.6, -0.4, 1.2, 2.6]);
  },
  // 中人の家：瓦屋根の家の部屋。本と薬草のかめ、たんす
  jhome(g, col) {
    room(g, TEX.maru, 0xfbf3e6);
    folding(g, 'grape', 4, -1.6, -D / 2 + 0.55, 0.6, 1.6, 0x5a4a3a);
    const ch = mesh(roundBox(1.8, 0.9, 0.55, 0.05), mat(0x8a5a3a)); ch.position.set(3.6, 0.45, -3.7); g.add(ch);
    for (let i = 0; i < 3; i++) { const j = jar(0.55); j.position.set(5.0, 0, -2.4 + i * 0.8); g.add(j); }
    const t = lowTable(1.2, 0.6, 0.38, 0x6e4a33); t.position.set(1.8, 0, -3.3); g.add(t);
    const bk = books(3); bk.position.set(1.6, 0.42, -3.3); g.add(bk);
    const bag = medBag(); bag.position.set(3.6, 0.9, -3.7); g.add(bag);
    for (let i = 0; i < 3; i++) { const hb = herbBundle(); hb.position.set(-4.6 + i * 0.5, 2.6, -D / 2 + 0.3); g.add(hb); }
    const sc = hangingScroll(1); sc.position.set(4.2, 2.0, -D / 2 + 0.17); g.add(sc);
    col.push([3.6, -3.7, 1.9, 0.65], [5.0, -1.6, 0.9, 2.6], [1.8, -3.3, 1.3, 0.7], [-1.6, -D / 2 + 0.55, 2.6, 0.5]);
  },
  // 常民の草ぶきの家：土間の台所（かまどと鉄の釜）と、オンドルの部屋がひと続き
  house(g, col) {
    room(g, TEX.jangpan, 0xf1e2c8);
    // 左半分は土間の台所（一段低い土の床）
    const dirt = mesh(roundBox(5.2, 0.06, D - 0.6, 0.03), mat(0xb89770, { roughness: 1 }), { cast: false });
    dirt.position.set(-W / 2 + 2.9, 0.0, 0); g.add(dirt);
    const stove = mesh(roundBox(3.6, 0.85, 1.3, 0.25), texMat(TEX.plaster, 0xc9a77a));
    stove.position.set(-3.4, 0.42, -3.5); g.add(stove);
    for (const x of [-4.3, -2.5]) {
      const hole = mesh(roundBox(0.55, 0.42, 0.08, 0.06), mat(0x2a201a)); hole.position.set(x, 0.3, -2.84); g.add(hole);
      const pot = mesh(smoothLathe([[0.001, 0], [0.3, 0.02], [0.42, 0.25], [0.5, 0.3], [0.38, 0.45], [0.2, 0.5], [0.06, 0.58], [0.001, 0.6]], 32, 16, 'sot'), mat(0x2f2a28, { roughness: 0.4 }));
      pot.position.set(x, 0.85, -3.5); g.add(pot);
    }
    // 薪の束
    for (let i = 0; i < 6; i++) { const log = mesh(cylinder(0.08, 0.08, 1.1, 10), mat(0x8a6448)); log.rotation.z = Math.PI / 2; log.position.set(-4.9 + (i % 3) * 0.02, 0.09 + Math.floor(i / 3) * 0.16, -1.6 + (i % 3) * 0.17); g.add(log); }
    // 棚の器
    const shelf = mesh(roundBox(2.4, 0.08, 0.4, 0.03), mat(0x8a6448)); shelf.position.set(-3.4, 2.2, -D / 2 + 0.35); g.add(shelf);
    for (let i = 0; i < 5; i++) { const b = bowl(i % 2 ? 0xe7d7b8 : 0xf6f1e8); b.scale.setScalar(1.4); b.position.set(-4.3 + i * 0.45, 2.25, -D / 2 + 0.35); g.add(b); }
    for (let i = 0; i < 2; i++) { const j = jar(0.75); j.position.set(-1.4, 0, -3.6 + i * 1.2); g.add(j); }
    // 右半分はオンドルの部屋：むしろ、小さなお膳、たたんだ布団、かご
    const mat1 = mesh(roundBox(3.6, 0.04, 2.6, 0.02), mat(0xd6b98a, { roughness: 1 }), { cast: false });
    mat1.position.set(2.6, 0.03, -1.2); g.add(mat1);
    const t = mesh(smoothLathe([[0.001, 0.38], [0.6, 0.38], [0.62, 0.45], [0.001, 0.46]], 40, 8, 'soban'), mat(0x9a6a4a));
    t.position.set(2.4, 0, -1.2); g.add(t);
    const leg = mesh(cylinder(0.4, 0.5, 0.38, 24), mat(0x8a5a3a)); leg.position.set(2.4, 0.19, -1.2); g.add(leg);
    for (let i = 0; i < 3; i++) { const b = bowl(); b.position.set(2.1 + i * 0.3, 0.46, -1.2); g.add(b); }
    for (let k = 0; k < 3; k++) { const f = mesh(roundBox(1.6, 0.16, 0.9, 0.07), mat([0xd94e5a, 0xf3ece0, 0x7f9f6a][k])); f.position.set(4.4, 0.08 + k * 0.17, -3.5); g.add(f); }
    const bask = mesh(smoothLathe([[0.001, 0], [0.3, 0], [0.42, 0.25], [0.44, 0.3], [0.001, 0.12]], 28, 12, 'basket'), mat(0xc8a46e)); bask.position.set(5.0, 0, -1.4); g.add(bask);
    // かまどの火、壁につるしたかご、笠、鎌（参考画像）
    g.userData.stoveFires = [];
    for (const x of [-4.3, -2.5]) { const fire = mesh(new THREE.ConeGeometry(0.13, 0.28, 10), mat(0xf6a96b, { emissive: 0xf08a3c, emissiveIntensity: 1.4 })); fire.position.set(x, 0.24, -2.78); g.add(fire); g.userData.stoveFires.push(fire); }
    // 機（はた）：布を織る道具
    const loom = new THREE.Group();
    const lw = mat(0x8a6448);
    for (const sx of [-1, 1]) { const leg = mesh(roundBox(0.08, 1.2, 1.2, 0.02), lw); leg.position.set(sx * 0.55, 0.6, 0); leg.rotation.x = 0.25; loom.add(leg); }
    const beam1 = mesh(cylinder(0.05, 0.05, 1.2, 10), lw); beam1.rotation.z = Math.PI / 2; beam1.position.set(0, 1.15, -0.15); loom.add(beam1);
    const beam2 = mesh(cylinder(0.06, 0.06, 1.2, 10), lw); beam2.rotation.z = Math.PI / 2; beam2.position.set(0, 0.55, 0.45); loom.add(beam2);
    const cloth = mesh(roundBox(1.0, 0.02, 0.9, 0.005), mat(0xf6f1e8)); cloth.position.set(0, 0.85, 0.15); cloth.rotation.x = 0.68; loom.add(cloth);
    for (let i = 0; i < 14; i++) { const th = mesh(cylinder(0.004, 0.004, 0.9, 4), mat(0xe8dcc0)); th.position.set(-0.45 + i * 0.07, 0.86, 0.13); th.rotation.x = -0.9; loom.add(th); }
    const shuttle = mesh(new THREE.CapsuleGeometry(0.03, 0.18, 4, 8), mat(0x6e4a33)); shuttle.rotation.z = Math.PI / 2; shuttle.position.set(0, 0.72, 0.35); loom.add(shuttle);
    loom.userData.shuttle = shuttle;
    loom.position.set(-4.4, 0, 2.7); loom.rotation.y = Math.PI; g.add(loom);
    g.userData.loom = loom;
    col.push([-4.4, 2.8, 1.3, 1.1]);
    const glowL = new THREE.PointLight(0xffa860, 2.5, 4, 2); glowL.position.set(-3.4, 0.5, -2.4); g.add(glowL);
    for (let i = 0; i < 3; i++) { const hbk = hangBasket(); hbk.rotation.x = Math.PI / 2; hbk.position.set(1.6 + i * 0.7, 2.1 - (i % 2) * 0.2, -D / 2 + 0.2); g.add(hbk); }
    const hat = strawHat(); hat.rotation.x = Math.PI / 2 - 0.2; hat.position.set(-5.7, 2.0, 0.6); hat.rotation.z = Math.PI / 2; g.add(hat);
    const sk = sickle(); sk.position.set(-5.6, 0, 1.6); sk.rotation.z = -0.25; g.add(sk);
    col.push([-3.4, -3.5, 3.8, 1.5], [-4.9, -1.45, 1.2, 0.7], [-1.4, -3.0, 1.2, 2.4], [2.4, -1.2, 1.4, 1.4], [4.4, -3.5, 1.8, 1.1], [5.0, -1.4, 1, 1]);
  },
};

// 王宮の部屋：Blender で作った部屋をそのまま使う（palace.js）
// host=案内役, spawn=入った所, flames=夜の明かり, walk=床に置いてあっても通れる物の番号は除く
const PALACE_ROOMS = {
  hall: { host: [1.7, 1.2], lamps: [[-5.3, 2.2], [5.3, 2.2], [0, -2]], extra: [[-4.3, 3, 0.9, 0.9], [4.3, 3, 0.9, 0.9], [-4.3, -0.2, 0.9, 0.9], [4.3, -0.2, 0.9, 0.9], [-4.3, -3.4, 0.9, 0.9], [4.3, -3.4, 0.9, 0.9]] },
  kitchen: { host: [1.4, 2.0], lamps: [[-5.4, -0.9], [2.8, 0.2]], extra: [[0.9, -0.9, 0.5, 0.5]] },
  chimjeon: { host: [-1.9, 0.2], lamps: [[-3.3, 2.8], [3.1, -1.2]], extra: [[0, -3.78, 5.9, 2.5], [-3.6, -2.45, 1.4, 0.4], [3.6, -2.45, 1.4, 0.4]] },
  daebi: { host: [0, -2.75], lamps: [[-3.1, 2.4], [3.1, 1.6], [0, -2.4]], extra: [] },
  study: { host: [0.6, -2.4], lamps: [[-2.6, 0.6], [2.6, 0.6]], extra: [] },
};
function buildPalaceRoom(type) {
  const def = PALACE_ROOMS[type], R = palaceRoom(type), g = R.group, { w, d, h } = R;
  g.userData.size = { w, d };
  g.userData.frontWall = R.front;
  g.userData.ceilingGroup = R.ceil;
  g.userData.ceiling = () => h + 0.2;
  // 開いた扉の向こうの庭と空
  const yard = mesh(new THREE.PlaneGeometry(26, 12), mat(0xcabcac, { roughness: 1 }), { cast: false });
  yard.rotation.x = -Math.PI / 2; yard.position.set(0, -0.3, d / 2 + 6);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(44, 16), new THREE.MeshBasicMaterial({ color: 0xcfe5ff }));
  sky.position.set(0, 4, d / 2 + 12); sky.rotation.y = Math.PI;
  const hedge = mesh(roundBox(26, 1.6, 0.6, 0.3), mat(0x7fbf6a), { cast: false });
  hedge.position.set(0, 0.5, d / 2 + 10);
  R.front.add(yard, sky, hedge);
  // 夜は灯籠がともる
  g.userData.flames = def.lamps.map(([x, z]) => {
    const f = new THREE.Object3D(), pl = new THREE.PointLight(0xffb060, 0, 8, 1.7);
    pl.position.set(x, 1.5, z);
    g.add(pl);
    f.userData.light = pl;
    return f;
  });
  const exitMat = mesh(new THREE.CircleGeometry(0.9, 40), new THREE.MeshBasicMaterial({ color: 0xf0af3f, transparent: true, opacity: 0.55, depthWrite: false }), { cast: false });
  exitMat.rotation.x = -Math.PI / 2; exitMat.position.set(0, 0.05, d / 2 - 0.75);
  g.add(exitMat);
  g.userData.exitMat = exitMat;
  g.userData.exit = new THREE.Vector3(0, 0, d / 2 - 0.75);
  if (type === 'chimjeon') {
    const bed = bedding(0x2f5fa8);
    bed.rotation.y = Math.PI / 2; bed.position.set(0, 0.34, -3.7); g.add(bed);
    g.userData.bed = bed;
  }
  const box = ([x, z, bw, bd]) => ({ x0: x - bw / 2, x1: x + bw / 2, z0: z - bd / 2, z1: z + bd / 2, h: 0 });
  g.userData.colliders = [[0, -d / 2, w, 0.6], [-w / 2, 0, 0.5, d], [w / 2, 0, 0.5, d], [0, d / 2 + 0.3, w, 0.6], ...def.extra].map(box)
    .concat(R.cols.map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1, h: 0 })));
  g.userData.host = new THREE.Vector3(def.host[0], 0, def.host[1]);
  g.userData.spawn = new THREE.Vector3(0, 0, d / 2 - 1.9);
  return g;
}

function buildInterior(type) {
  if (PALACE_ROOMS[type]) return buildPalaceRoom(type);
  const g = new THREE.Group();
  const cols = [];
  (BUILDERS[type] || BUILDERS.house)(g, cols);
  // 壁の当たり判定
  const walls = [[0, -D / 2, W, 0.6], [-W / 2, 0, 0.6, D], [W / 2, 0, 0.6, D], [0, D / 2 + 0.3, W, 0.6]];
  const colliders = [...walls, ...cols].map(([x, z, w, d]) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: 0 }));
  g.userData.colliders = colliders;
  const hostAt = { seodang: [0, -2.3], house: [0.6, 0.4], yangban: [2.65, -0.6], anchae: [-1.5, 0.6], shop: [2.5, -1.0] };
  const hp = hostAt[type] || [0, -1.3];
  g.userData.host = new THREE.Vector3(hp[0], 0, hp[1]);
  g.userData.hostAtDesk = type === 'seodang';
  g.userData.spawn = new THREE.Vector3(0, 0, D / 2 - 2.4);
  return g;
}
const ROOM = { w: W, d: D };

// 朝のはじまり用の家具：寝ている布団、着がえる衣桁（횃대）、朝ご飯のお膳
const MORNING = {
  chimjeon: { bed: [0, -3.7, 0.34], bedBuilt: true, rack: [-2.4, -1.9], meal: [2.2, -0.9] },
  yangban: { bed: [-3.6, 1.2, 0], rack: [-5.3, -1.0], meal: [1.7, 2.1] },
  anchae: { bed: [-2.6, 2.2, 0], rack: [5.3, -0.6], meal: [1.9, 1.7] },
  jhome: { bed: [-2.6, -2.2, 0], rack: [-5.3, 1.2], meal: [2.4, 0.6] },
  house: { bed: [3.6, 1.0, 0], rack: [1.4, -3.9], meal: [-2.8, 0.8] },
};
const CLOTHES = { royal: [0xd94e5a, 0xf0c040], yangban: [0x24345e, 0xffffff], jungin: [0x6f8fb8, 0xffffff], commoner: [0xf3efe4, 0xc9b79a] };
function addMorning(g, type, cls, meal, look = null) {
  const m = MORNING[type];
  if (!m) return null;
  const cols = [];
  if (!m.bedBuilt) {
    const bed = bedding(cls === 'commoner' ? 0x8fa07a : cls === 'jungin' ? 0x6f8fb8 : 0x2f5fa8);
    bed.position.set(m.bed[0], 0, m.bed[1]);
    g.add(bed);
  }
  // 衣桁：2本の柱と横木に、身分の服を掛ける
  const rack = new THREE.Group();
  const wood = mat(0x6e4a33);
  for (const sx of [-1, 1]) { const p = mesh(cylinder(0.04, 0.05, 1.9, 10), wood); p.position.set(sx * 0.7, 0.95, 0); rack.add(p); const f = mesh(roundBox(0.12, 0.06, 0.5, 0.02), wood); f.position.set(sx * 0.7, 0.03, 0); rack.add(f); }
  const bar = mesh(cylinder(0.035, 0.035, 1.6, 10), wood); bar.rotation.z = Math.PI / 2; bar.position.y = 1.75; rack.add(bar);
  // 掛けてある服は、これから着る服と同じ色
  const [c1, c2] = look ? [look.top, look.topTrim] : (CLOTHES[cls] || CLOTHES.commoner);
  const robe = mesh(smoothLathe([[0.001, 0], [0.42, 0], [0.38, 0.6], [0.3, 1.1], [0.2, 1.2], [0.001, 1.22]], 28, 10, 'robe'), mat(c1, { roughness: 0.7 }));
  robe.scale.set(1, 1, 0.28); robe.position.y = 0.52; rack.add(robe);
  const sleeve = mesh(roundBox(1.3, 0.22, 0.12, 0.06), mat(c1, { roughness: 0.7 })); sleeve.position.y = 1.62; rack.add(sleeve);
  const collar = mesh(roundBox(0.3, 0.05, 0.13, 0.02), mat(c2)); collar.position.set(0, 1.68, 0.02); rack.add(collar);
  g.userData.rackClothes = [robe, sleeve, collar];
  rack.position.set(m.rack[0], 0, m.rack[1]);
  rack.rotation.y = Math.abs(m.rack[0]) > 5 ? Math.PI / 2 * Math.sign(m.rack[0]) * -1 : 0;
  g.add(rack);
  cols.push([m.rack[0], m.rack[1], Math.abs(m.rack[0]) > 5 ? 0.6 : 1.6, Math.abs(m.rack[0]) > 5 ? 1.6 : 0.6]);
  // 朝ご飯
  if (meal) {
    meal.position.set(m.meal[0], 0, m.meal[1]); g.add(meal);
    g.userData.meal = meal;
    const bb = new THREE.Box3().setFromObject(meal);
    cols.push([m.meal[0], m.meal[1], Math.min(1.9, bb.max.x - bb.min.x + 0.1), Math.min(1.9, bb.max.z - bb.min.z + 0.1)]);
  }
  for (const [x, z, w, d] of cols) g.userData.colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: 0 });
  return {
    bed: new THREE.Vector3(m.bed[0], m.bed[2], m.bed[1]),
    rack: new THREE.Vector3(m.rack[0] + (Math.abs(m.rack[0]) > 5 ? -Math.sign(m.rack[0]) * 1.0 : 0), 0, m.rack[1] + (Math.abs(m.rack[0]) > 5 ? 0 : 0.95)),
    meal: new THREE.Vector3(m.meal[0], 0, m.meal[1] + (cls === 'royal' ? 1.35 : 1.0)),
    mealAt: new THREE.Vector3(m.meal[0], 0, m.meal[1]),
    rackAt: new THREE.Vector3(m.rack[0], 0, m.rack[1]),
  };
}


export {
  softQuilt,
  buildInterior,
  ROOM,
  addMorning,
};
