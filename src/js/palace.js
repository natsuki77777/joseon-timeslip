// 王宮（Blender の 王宮マップ から書き出した形）と、場所ごとに使い分ける木
// 形のデータは palace-data.js。world.js（外観）と interiors.js（部屋の中）から使う。
import * as THREE from '../lib/three.module.min.js';
import { clay, kindOf } from './clay.js';
import * as PALACE from './palace-data.js';

// ---- 座標 ----
// Blender の地図（x=東, y=北）から、ゲームの座標（x=東, z=南）へ。正門が z=-30 に来る
const GATE_Z = -61;
const toZ = (y) => GATE_Z - y;

// ---------------- データを読む ----------------
// 圧縮（deflate）をもどす
function inflate(src, size) {
  const out = new Uint8Array(size);
  let ip = 0, op = 0, buf = 0, cnt = 0;
  const bits = (n) => { while (cnt < n) { buf |= src[ip++] << cnt; cnt += 8; } const v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v; };
  const table = (lens) => {
    const count = new Uint16Array(16), offs = new Uint16Array(16), sym = new Uint16Array(lens.length);
    for (const l of lens) count[l]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    lens.forEach((l, i) => { if (l) sym[offs[l]++] = i; });
    return { count, sym };
  };
  const decode = ({ count, sym }) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = count[len];
      if (code - first < c) return sym[index + code - first];
      index += c; first = (first + c) << 1; code <<= 1;
    }
    throw new Error('palace data');
  };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  for (let last = 0; !last;) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      buf = cnt = 0;
      const len = src[ip] | (src[ip + 1] << 8);
      ip += 4;
      out.set(src.subarray(ip, ip + len), op);
      ip += len; op += len;
      continue;
    }
    let lit, dist;
    if (type === 1) {
      lit = table(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      dist = table(new Array(30).fill(5));
    } else {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Array(19).fill(0), lens = [];
      for (let i = 0; i < nc; i++) cl[ORDER[i]] = bits(3);
      const ct = table(cl);
      while (lens.length < nl + nd) {
        const s = decode(ct);
        if (s < 16) lens.push(s);
        else { const v = s === 16 ? lens[lens.length - 1] : 0; for (let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); n > 0; n--) lens.push(v); }
      }
      lit = table(lens.slice(0, nl));
      dist = table(lens.slice(nl));
    }
    for (;;) {
      const s = decode(lit);
      if (s === 256) break;
      if (s < 256) { out[op++] = s; continue; }
      const len = LB[s - 257] + bits(LX[s - 257]), d = decode(dist), from = op - (DB[d] + bits(DX[d]));
      for (let i = 0; i < len; i++) out[op++] = out[from + i];
    }
  }
  return out;
}

// 書き出したデータ1つ分（王宮・両班の屋敷）の形と材質を取り出す道具
const glowMaterials = [], paperMaterials = [];
const PICTURES = ['atlas', 'pic', 'cut'];
function library({ META, IMG, BIN }) {
  let bytes = null;
  function data() {
    if (bytes) return bytes;
    const raw = atob(BIN), src = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) src[i] = raw.charCodeAt(i);
    return (bytes = inflate(src, META.size));
  }

  function readGeometry(e) {
    const b = data();
    let at = e.o, high = 0;
    const next = () => { let v = 0, s = 0, x; do { x = b[at++]; v |= (x & 127) << s; s += 7; } while (x & 128); return v >>> 0; };
    const idx = new (e.n > 65535 ? Uint32Array : Uint16Array)(e.m);
    for (let i = 0; i < e.m; i++) { const v = high - next(); idx[i] = v; if (v === high) high++; }
    const plane = (put) => { let p = 0; for (let k = 0; k < e.n; k++) { const z = next(); p += (z >>> 1) ^ -(z & 1); put(k, p); } };
    const g = new THREE.BufferGeometry();
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const pos = new Float32Array(e.n * 3), nor = new Int8Array(e.n * 3);
    for (let a = 0; a < 3; a++) plane((k, v) => { pos[k * 3 + a] = e.lo[a] + v * e.s; });
    for (let a = 0; a < 3; a++) plane((k, v) => { nor[k * 3 + a] = v - 128; });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    if (e.ur) {
      const uv = new Float32Array(e.n * 2);
      for (let a = 0; a < 2; a++) plane((k, v) => { uv[k * 2 + a] = e.ur[a] + (v / 65535) * e.ur[a + 2]; });
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    if (e.pal) {
      const col = new Float32Array(e.n * 3);
      plane((k, v) => { col.set(META.pal[v], k * 3); });
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    g.computeBoundingSphere();
    return g;
  }

  // ---------------- 材質（つやのない粘土の質感） ----------------
  const mats = new Map();
  function picture(c) {
    const img = new Image(), tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = PICTURES.includes(c) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.anisotropy = 8;
    img.onload = () => { tex.needsUpdate = true; };
    img.src = 'data:image/webp;base64,' + IMG[c];
    return tex;
  }
  function material(c) {
    if (mats.has(c)) return mats.get(c);
    const m = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 });
    if (c === 'solid') m.vertexColors = true;
    else if (c.startsWith('g_')) { m.vertexColors = true; m.color.setScalar(1 / 0.65); m.map = picture(c); }   // 木目や石の質感 × 色
    else if (c === 'metal') { m.vertexColors = true; m.roughness = 0.42; m.metalness = 0.2; }
    else if (c === 'glow') {
      // 障子紙と灯籠：夜は中から光る
      m.vertexColors = true;
      m.emissive.set(0xffc46b);
      m.emissiveIntensity = 0.3;
      glowMaterials.push(m);
    } else if (c === 'water') { m.color.set(0x4f9fbf); m.roughness = 0.12; } else {
      const tex = m.map = picture(c);
      // 写真のうち、まわりがすけている物（掛け軸・ほうき・作物など）
      if (c === 'cut') m.alphaTest = 0.5;
      // 格子戸の障子紙：夜は部屋の明かりでほんのり光る
      if (c === 'atlas') { m.emissiveMap = tex; m.emissive.set(0xffb765); m.emissiveIntensity = 0; paperMaterials.push(m); }
    }
    mats.set(c, clay(m, kindOf(c)));
    return m;
  }
  function group(name, { cast = true } = {}) {
    const g = new THREE.Group();
    g.name = name;
    for (const e of META.groups[name] || []) {
      const m = new THREE.Mesh(readGeometry(e), material(e.c));
      m.castShadow = cast && e.c !== 'water';
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }
  return { META, readGeometry, material, group };
}
const { META, readGeometry, material, group } = library(PALACE);

// 時刻に合わせて、障子と灯籠の明るさを変える（up=1 昼, 0 夜）
function palaceLight(up) {
  for (const m of glowMaterials) m.emissiveIntensity = 0.12 + 0.75 * (1 - up);
  for (const m of paperMaterials) m.emissiveIntensity = 0.55 * (1 - up);
}

// 長い塀を四つの区画に分ける。見えない区画は描かれないので軽くなる（頂点は共有したまま）
// skip(x, z) が true の所の面は出さない
function splitByPlace(g, skip = null) {
  for (const m of [...g.children]) {
    const { index, attributes } = m.geometry, p = attributes.position, parts = [[], [], [], []];
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      if (skip && skip((p.getX(a) + p.getX(b) + p.getX(c)) / 3, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3)) continue;
      parts[(p.getX(a) > 0 ? 1 : 0) + (p.getZ(a) > 0 ? 2 : 0)].push(a, b, c);
    }
    g.remove(m);
    for (const part of parts) {
      if (!part.length) continue;
      const geo = new THREE.BufferGeometry(), v = new THREE.Vector3(), box = new THREE.Box3();
      for (const [n, at] of Object.entries(attributes)) geo.setAttribute(n, at);
      geo.setIndex(part);
      for (const k of part) box.expandByPoint(v.fromBufferAttribute(p, k));
      geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const o = new THREE.Mesh(geo, m.material);
      o.castShadow = m.castShadow; o.receiveShadow = true;
      g.add(o);
    }
  }
  return g;
}

// ---------------- 木 ----------------
// 松・柳・竹・槐・銀杏・欅・楡・楢・栗・低木。同じ形をまとめて描くので、本数が増えても軽い
const TRUNK = { 松: 0.45, 柳: 0.5, 竹: 0.65, 槐: 0.4, 銀杏: 0.4, 欅: 0.42, 楡: 0.42, 楢: 0.46, 栗: 0.42, 低木: 0.75 };
let leafM = null;
function leafMaterial(c) { return c === 'solid' ? leafM || (leafM = clay(new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true }), 'leaf')) : material(c); }
class Grove {
  constructor() { this.spots = new Map(); }
  // key は「松1」のように、種類と形の番号
  add(key, x, y, z, ry, s) {
    // 近くの木どうしでまとめる（見えない所の木を描かないため）
    const cell = `${key}|${Math.floor(x / 45)}|${Math.floor(z / 45)}`;
    if (!this.spots.has(cell)) this.spots.set(cell, []);
    this.spots.get(cell).push([x, y, z, ry, s]);
    return TRUNK[key.replace(/[\d_.].*$/, '')] * s;
  }
  build(parent) {
    const o = new THREE.Object3D(), shapes = new Map();
    const shape = (e) => { if (!shapes.has(e)) shapes.set(e, readGeometry(e)); return shapes.get(e); };
    for (const [cell, spots] of this.spots) for (const e of META.groups['tree_' + cell.split('|')[0]]) {
      const m = new THREE.InstancedMesh(shape(e), leafMaterial(e.c), spots.length);
      spots.forEach(([x, y, z, ry, s], i) => {
        o.position.set(x, y, z);
        o.rotation.y = ry;
        o.scale.setScalar(s);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      parent.add(m);
    }
  }
}

// ---------------- 外観 ----------------
// 建物の番号（id は data.js の BUILDINGS と同じ）
const HALLS = { hall: 'main', daebi: 'queen', chimjeon: 'princess', study: 'study', kitchen: 'kitchen' };

function buildPalace(world) {
  const root = new THREE.Group();
  root.position.z = GATE_Z;
  world.group.add(root);
  for (const n of Object.keys(META.groups)) if (/^(ext_|walls$|ground$)/.test(n)) root.add(n === 'walls' ? splitByPlace(group(n)) : group(n, { cast: n !== 'ground' }));
  // 扉：左右に滑って開く。奥は暗い入口
  world.doors = world.doors || {};
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 });
  for (const [id, key] of Object.entries(HALLS)) {
    const L = META.door[key + '_L'], R = META.door[key + '_R'], g = new THREE.Group(), leaves = [];
    const mid = (L[0] + R[0]) / 2, half = R[0] - mid;
    g.position.set(mid, L[2], toZ(L[1]));
    const tall = id === 'hall' ? 3.05 : 2.25;
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, tall), dark);
    hole.position.set(0, tall / 2, -0.16);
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
  for (const [key, x, y, z, ry, s] of META.inst) {
    const r = world.grove.add(key, x, z, toZ(y), ry, s);
    world.collideCircle(x, toZ(y), r, 3, 'tree');
  }
  palaceColliders(world);
}

// 当たり判定と歩ける高さ
function palaceColliders(w) {
  const box = (x0, x1, y0, y1, h, tag = 'building') => w.collide((x0 + x1) / 2, toZ((y0 + y1) / 2), Math.abs(x1 - x0), Math.abs(y1 - y0), h, 0, tag);
  const roof = (x0, x1, y0, y1, h0, h1) => (w.roofBoxes || (w.roofBoxes = [])).push({ x0, x1, z0: toZ(y1), z1: toZ(y0), y0: h0, y1: h1 });
  // 基壇のある建物：正面（南）の石段だけから上れる
  const hall = (x, y, bw, bd, m, h, sw, run, rh) => {
    const X = bw / 2 + m, Y = bd / 2 + m, f = y - Y;
    w.addFloor(x - X, x + X, toZ(y + Y), toZ(f), h);
    w.addRamp(x - sw / 2, x + sw / 2, toZ(f - run), toZ(f), 0, h);
    box(x - bw / 2 - 0.3, x + bw / 2 + 0.3, y - bd / 2 - 0.25, y + bd / 2 + 0.3, h + 4);          // 建物の本体
    const e = 0.3;
    for (const s of [-1, 1]) {
      box(x + s * X, x + s * (X - e), f, y + Y, h, 'terrace');
      box(x + s * sw / 2, x + s * X, f, f + e, h, 'terrace');
      box(x + s * sw / 2, x + s * (sw / 2 + 0.4), f - run, f, h * 0.6, 'terrace');                   // 石段のわき
    }
    box(x - X, x + X, y + Y - e, y + Y, h, 'terrace');
    roof(x - bw / 2 - 2, x + bw / 2 + 2, y - bd / 2 - 2, y + bd / 2 + 2, h + rh, h + rh + 4.6);
  };
  hall(0, 24, 12.5, 10.2, 1.1, 1.0, 3.2, 1.44, 3.4);          // 大妃殿
  hall(-26.9, 15, 13, 10.2, 1.1, 1.0, 3.2, 1.44, 3.4);        // 王女の居室
  hall(-31.8, -8.5, 11.5, 8.6, 1.1, 1.0, 3.2, 1.44, 3.3);    // 学問所
  hall(32.7, -8.5, 15, 8.2, 1.1, 1.0, 2.6, 1.44, 3.3);       // 水刺間
  box(33.0, 40.4, -24.1, -18.9, 4);                          // 倉
  roof(32.4, 41, -24.8, -18.2, 3, 6.4);
  // 正殿の前庭の敷石と、まん中の一段高い道（足が石にうまらないように）
  w.addFloor(-22, 22, toZ(-8.8), toZ(-25.8), 0.1);
  w.addFloor(-2.7, 2.7, toZ(-8.8), toZ(-25.8), 0.28);
  // 正殿：二段の基壇
  w.addFloor(-13.2, 13.2, toZ(10.7), toZ(-7.7), 1.0);
  w.addRamp(-1.9, 1.9, toZ(-8.8), toZ(-7.7), 0, 1.0);
  w.addFloor(-10.5, 10.5, toZ(10.2), toZ(-5.2), 2.0);
  w.addRamp(-1.8, 1.8, toZ(-7.0), toZ(-5.2), 1.0, 2.0);
  box(-9.1, 9.1, -3.8, 8.8, 8);
  roof(-11.2, 11.2, -5.9, 10.9, 6.6, 12.5);
  for (const s of [-1, 1]) {
    box(s * 13.2, s * 12.9, -7.7, 10.7, 1, 'terrace');
    box(s * 1.9, s * 13.2, -7.7, -7.4, 1, 'terrace');
    box(s * 10.5, s * 10.1, -5.2, 10.2, 2.8, 'terrace');
    box(s * 1.85, s * 10.5, -5.2, -4.8, 2.8, 'terrace');
    box(s * 1.8, s * 2.3, -7.1, -5.2, 2, 'terrace');
    box(s * 1.9, s * 2.4, -8.8, -7.7, 1, 'terrace');
  }
  box(-13.2, 13.2, 10.4, 10.7, 1, 'terrace');
  // 正門：真ん中の通路だけ通れる
  w.addFloor(-2.3, 2.3, toZ(-26.9), toZ(-35.1), 1.1);
  w.addRamp(-3.7, 3.7, toZ(-36.2), toZ(-35.1), 0, 1.1);
  w.addFloor(-8.1, 8.1, toZ(-33.4), toZ(-35.1), 1.1);
  w.addRamp(-2.6, 2.6, toZ(-25.8), toZ(-26.9), 0, 1.1);
  w.addFloor(-8.1, 8.1, toZ(-26.9), toZ(-28.6), 1.1);
  for (const s of [-1, 1]) {
    box(s * 2.25, s * 7.2, -33.6, -28.4, 9);
    box(s * 8.1, s * 7.8, -35.1, -26.9, 1.1, 'terrace');
    box(s * 3.75, s * 8.1, -35.1, -34.8, 1.1, 'terrace');
    box(s * 2.65, s * 8.1, -27.2, -26.9, 1.1, 'terrace');
  }
  roof(-8.8, 8.8, -35.7, -26.3, 5.4, 9.8);
  // 塀
  const wx = (x0, x1, y, t = 0.55) => box(x0, x1, y - t, y + t, 4, 'wall'), wy = (x, y0, y1, t = 0.6) => box(x - t, x + t, y0, y1, 4, 'wall');
  wx(-43.8, 43.8, 31.5);                                     // 北（小門は閉じている）
  wx(-43.8, -7.2, -31); wx(7.2, 43.8, -31);
  for (const s of [-1, 1]) {
    wy(s * 43.8, -31, 31.5);
    box(s * 22.3, s * 38.7, -1.75, -0.65, 4, 'wall'); box(s * 41.5, s * 43.5, -1.75, -0.65, 4, 'wall');     // 仕切り塀と小門の柱
    wy(s * 23, -30.8, -15.9, 0.75); wy(s * 23, -13.1, 1.6, 0.75);
    box(s * 10.6, s * 16.6, 3.2, 6.8, 5); box(s * 16.3, s * 23.8, 0.8, 4.4, 5);                              // 回廊
    roof(Math.min(s * 10.3, s * 24.2), Math.max(s * 10.3, s * 24.2), 0.3, 7.3, 3.2, 6);
    for (let i = 0; i < 6; i++) w.collide(s * 4.15, toZ(-23.6 + i * 2.55), 0.86, 0.72, 1.2, 0, 'stone');     // 品階石
    for (let i = 0; i < 4; i++) w.collide(s * 6.7, toZ(-40.2 - i * 4.7), 3.3, 3.3, 0.5, 0, 'stone');         // 参道の木の植えます
  }
  // 池・大樽・甕・石灯籠
  w.collideCircle(27.5, toZ(19.8), 5.6, 0.6, 'water');
  for (const s of [-1, 1]) w.collideCircle(27.5 + s * 3.2, toZ(19.8), 4.6, 0.6, 'water');
  w.collideCircle(31.3, toZ(-20.3), 0.8, 2, 'jar');
  w.collide(29.45, toZ(-18.15), 2.8, 1.5, 1, 0, 'jar');
  w.collideCircle(-20.5, toZ(8), 0.6, 2, 'stone');
}

// ---------------- 部屋の中 ----------------
// rooms: 原点は部屋の真ん中の床、奥が -z
function palaceRoom(id) {
  const key = HALLS[id], info = META.room[key];
  const g = new THREE.Group();
  g.add(group('room_' + key));
  const front = group('front_' + key, { cast: false }), ceil = group('ceil_' + key, { cast: false });
  g.add(front, ceil);
  return { group: g, front, ceil, w: info.w * 2, d: info.d, h: info.hc, cols: (META.cols[key] || []).filter(([n]) => !n.startsWith('座布団')).map(([, c]) => c) };
}

// 三角形のうち、keep(3点の最小・最大) が真のものだけを残す
function cutGeometry(geo, keep) {
  const p = geo.attributes.position, ix = geo.index.array, out = [], b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) {
    b.makeEmpty();
    for (let k = 0; k < 3; k++) b.expandByPoint(v.fromBufferAttribute(p, ix[i + k]));
    if (keep(b.min, b.max)) out.push(ix[i], ix[i + 1], ix[i + 2]);
  }
  geo.setIndex(out);
  return out.length;
}
// 寝殿の文机だけを取り出す（机の真ん中が原点、面の高さ 0.47）。上の本や硯は含まない
const DESK_BOX = { x: 0.99, z0: 0.62, z1: 1.38 };
function palaceDesk() {
  const g = new THREE.Group(), o = group('room_princess');
  for (const m of [...o.children]) if (cutGeometry(m.geometry, (a, b) => a.x > -DESK_BOX.x && b.x < DESK_BOX.x && a.z > DESK_BOX.z0 && b.z < DESK_BOX.z1 && b.y > 0.07 && a.y > 0.01 && (b.y < 0.474 || Math.min(Math.abs(a.x), Math.abs(b.x)) > 0.83))) { m.position.z = -1; g.add(m); }
  return g;
}
// 寝殿の文机の上の、開いた本をかたづける（王が報告書を書く場所をあける）
function clearDesk(room) {
  room.traverse((m) => { if (m.isMesh && m.geometry.index) cutGeometry(m.geometry, (a, b) => !(a.x > -0.27 && b.x < 0.27 && a.z > 0.86 && b.z < 1.21 && a.y > 0.468 && b.y < 0.6)); });
}

export { library, splitByPlace, palaceDesk, clearDesk, buildPalace, palaceRoom, palaceLight, Grove, toZ };
