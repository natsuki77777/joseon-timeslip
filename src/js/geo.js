// 形と質感の共通部品
// 方針：分割数を十分にとり、なめらかな陰影（Smooth Shading）。角は必ずベベル。素の BoxGeometry は使わない。
import * as THREE from '../lib/three.module.min.js';
import { clay } from './clay.js';
import { RoundedBoxGeometry } from '../lib/RoundedBoxGeometry.js';

const matCache = new Map();
let people = false;
// 人物の材質は、建物の材質と分けて作る（建物だけを透かすことがあるため。clay.js の seeThrough）
function forPeople(on) { const was = people; people = on; return was; }
function mat(color, opts = {}) {
  const key = (people ? 'p' : '') + color + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const { kind, ...rest } = opts;
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...rest });
  clay(m, kind);
  matCache.set(key, m);
  return m;
}

const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

// 形の細かさ（1=いちばん細かい）。遠くから見る町や住民は粗くして軽くする
let detail = 1;
function withDetail(k, make) {
  const before = detail;
  detail = k;
  try { return make(); } finally { detail = before; }
}
const fine = (n, min) => Math.max(Math.min(n, min), Math.round(n * detail));

// 角丸の箱（ベベル付き）
function roundBox(w, h, d, r = 0.08, seg = 4) {
  // 小さい物の角は、粗くしても見分けがつかない
  seg = detail < 1 && Math.max(w, h, d) < 0.5 ? 1 : fine(seg, 2);
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return cached(`rb${w}|${h}|${d}|${rr}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, rr));
}

function sphere(r, ws = 40, hs = 28) {
  ws = fine(ws, 10); hs = fine(hs, 7);
  return cached(`sp${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
}

function cylinder(rt, rb, h, seg = 32) {
  seg = fine(seg, 8);
  return cached(`cy${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1));
}

function torus(r, tube, rs = 10, ts = 40, arc = Math.PI * 2) {
  rs = fine(rs, 5); ts = fine(ts, 10);
  return cached(`to${r}|${tube}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
}

function capsule(r, len, cap = 4, seg = 10) {
  cap = fine(cap, 2); seg = fine(seg, 6);
  return cached(`ca${r}|${len}|${cap}|${seg}`, () => new THREE.CapsuleGeometry(r, len, cap, seg));
}

// 断面の点列（[半径, 高さ]）をなめらかな曲線にして回転体を作る
function smoothLathe(profile, seg = 48, samples = 40, key = null) {
  seg = fine(seg, 12); samples = fine(samples, 8);
  const make = () => {
    const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
    const pts = curve.getPoints(samples).map((p) => new THREE.Vector2(Math.max(0.0005, p.x), p.y));
    const g = new THREE.LatheGeometry(pts, seg);
    g.computeVertexNormals();
    return g;
  };
  return key ? cached(`la${key}|${seg}|${samples}`, make) : make();
}

// 角を持ち上げた韓国建築風の屋根。
// 分割した直方体を変形して、反りのある寄棟（入母屋風）屋根を作る。
function curvedRoof(w, d, h, { ridgeX = 0.62, ridgeZ = 0.08, lift = 0.6, sag = 1.7 } = {}) {
  return cached(`roof${w}|${d}|${h}|${ridgeX}|${ridgeZ}|${lift}|${sag}`, () => {
    const nx = Math.round(w / 0.4), nz = Math.round(d / 0.4); // 瓦の列の数
    const g = new THREE.BoxGeometry(w, h, d, nx * 6, 9, nz * 6);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const nx = v.x / (w / 2), nz = v.z / (d / 2);
      const ny = Math.min(1, Math.max(0, (v.y + h / 2) / h)); // 0=軒先 1=棟
      const x = v.x * THREE.MathUtils.lerp(1, ridgeX, ny);
      const z = v.z * THREE.MathUtils.lerp(1, ridgeZ, ny);
      // 軒先はゆるく、棟に近いほど急になる（反り）
      let y = -h / 2 + h * Math.pow(ny, sag);
      // 隅の反り上がり（角ほど持ち上がる）
      const corner = Math.pow(nx * nx * nz * nz, 0.65);
      const edge = 0.25 * Math.pow(Math.max(Math.abs(nx), Math.abs(nz)), 6);
      y += lift * (corner + edge) * Math.pow(1 - ny, 1.4);
      // 隅を少し外へ張り出す
      const flare = 1 + 0.05 * corner * (1 - ny);
      p.setXYZ(i, x * flare, y, z * flare);
    }
    // 瓦：丸い瓦の列を盛り上げ、段ごとに少し重なりをつける（面ごとに、列の向きが変わる）
    const n = g.attributes.uv.count, src = new THREE.BoxGeometry(w, h, d, nx * 6, 9, nz * 6), sn = src.attributes.normal, sp = src.attributes.position;
    for (let i = 0; i < n; i++) {
      if (Math.abs(sn.getY(i)) > 0.5) continue;
      const side = Math.abs(sn.getX(i)) > 0.5, u = side ? sp.getZ(i) / d + 0.5 : sp.getX(i) / w + 0.5;
      const wave = Math.max(0, Math.cos(u * (side ? nz : nx) * Math.PI * 2)), edge = Math.min(1, Math.min(u, 1 - u) * 12);
      p.setY(i, p.getY(i) + 0.13 * Math.sqrt(wave) * edge * Math.min(1, (0.5 - sp.getY(i) / h) * 6));
    }
    g.computeVertexNormals();
    return g;
  });
}

// わら屋根（草葺き）：ふっくらした丸い屋根
function thatchRoof(w, d, h) {
  return cached(`thatch${w}|${d}|${h}`, () => {
    const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // 箱寄りの丸み（スーパー楕円）にする
      const a = Math.atan2(v.z, v.x);
      const rr = Math.hypot(v.x, v.z);
      const c = Math.cos(a), s = Math.sin(a);
      const k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -0.25);
      p.setXYZ(i, c * rr * k * w / 2, Math.pow(Math.max(0, v.y), 0.8) * h, s * rr * k * d / 2);
    }
    g.computeVertexNormals();
    return g;
  });
}

// ふわっとした木の葉（ノイズで少し凸凹させた球）
function blobSphere(r, seed = 1) {
  const ws = fine(36, 12), hs = fine(24, 8);
  return cached(`blob${r}|${seed}|${ws}`, () => {
    const g = new THREE.SphereGeometry(r, ws, hs);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n = 0.07 * Math.sin(v.x * 5 + seed) * Math.cos(v.y * 4 + seed * 2) + 0.05 * Math.sin(v.z * 6 + seed * 3);
      v.multiplyScalar(r * (1 + n));
      v.y *= 0.88;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  });
}

// ------- キャンバスで作るやわらかいテクスチャ -------
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  return tex;
}

function rand(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const TEX = {};
function buildTextures() {
  // 장판（オンドルの床に貼る油紙）：あめ色で、紙の継ぎ目がうっすら見える
  TEX.jangpan = canvasTex(512, 512, (g, w, h) => {
    const r = rand(11);
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#e2b46e'); grd.addColorStop(1, '#d6a45c');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${150 + r() * 60},${100 + r() * 40},${40 + r() * 30},${0.05 + r() * 0.06})`; g.fillRect(r() * w, r() * h, 2 + r() * 10, 1 + r() * 2); }
    g.strokeStyle = 'rgba(140,90,40,0.28)'; g.lineWidth = 2;
    for (let y = 0; y <= h; y += 128) for (let x = (y / 128) % 2 ? -64 : 0; x < w; x += 128) g.strokeRect(x + 1, y + 1, 126, 126);
  });
  // 마루（板の間）：細長い板が並ぶ木の床
  TEX.maru = canvasTex(512, 512, (g, w, h) => {
    const r = rand(5);
    for (let x = 0; x < w; x += 64) {
      const l = 150 + Math.floor(r() * 25);
      g.fillStyle = `rgb(${l + 30},${l - 5},${l - 50})`; g.fillRect(x, 0, 64, h);
      for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(90,55,30,${0.08 + r() * 0.08})`; g.lineWidth = 1 + r() * 1.5; g.beginPath(); const yy = r() * h; g.moveTo(x + 4, yy); g.bezierCurveTo(x + 20, yy + r() * 20 - 10, x + 44, yy + r() * 20 - 10, x + 60, yy); g.stroke(); }
      g.fillStyle = 'rgba(70,40,20,0.45)'; g.fillRect(x, 0, 2, h);
      const cut = r() * h; g.fillRect(x, cut, 64, 2);
    }
  });
  // 전돌（宮殿の床の焼き煉瓦）
  TEX.jeondol = canvasTex(512, 512, (g, w, h) => {
    const r = rand(3);
    g.fillStyle = '#8f8a82'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { const l = 120 + Math.floor(r() * 30); g.fillStyle = `rgb(${l},${l - 4},${l - 10})`; g.fillRect(x + 2, y + 2, 60, 60); }
  });
  // 瓦（縦の筋）
  TEX.tile = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#5b5f66'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      const grd = g.createLinearGradient(x, 0, x + 16, 0);
      grd.addColorStop(0, '#565a62'); grd.addColorStop(0.5, '#61656d'); grd.addColorStop(1, '#565a62');
      g.fillStyle = grd; g.fillRect(x, 0, 16, h);
    }
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < h; y += 22) g.fillRect(0, y, w, 3);
  });
  // 丹青（緑地に赤・白・青の模様）
  TEX.dancheong = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#4f9a84'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8574a'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
    for (let x = 16; x < w; x += 32) {
      g.fillStyle = '#f9f0e7'; g.beginPath(); g.arc(x, h / 2, 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e0824e'; g.beginPath(); g.arc(x, h / 2, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5b86c4'; g.beginPath(); g.arc(x, h / 2, 3, 0, Math.PI * 2); g.fill();
    }
  });
  // 障子（格子と韓紙）
  TEX.lattice = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f6ecd9'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#9a6a4a'; g.lineWidth = 5;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.lineWidth = 3;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); }
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, i * h / 5); g.lineTo(w, i * h / 5); g.stroke(); }
  });
  // 石畳（大きさの違う板石）
  TEX.stone = canvasTex(512, 512, (g, w, h) => {
    const r = rand(7);
    g.fillStyle = '#cfc9be'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      let x = -r() * 60;
      while (x < w) {
        const sw = 60 + r() * 70;
        const l = 196 + Math.floor(r() * 30);
        g.fillStyle = `rgb(${l},${l - 4},${l - 12})`;
        g.beginPath(); g.roundRect(x + 3, y + 3, sw - 6, 58, 10); g.fill();
        x += sw;
      }
    }
  }, [1, 1]);
  // 土の道
  TEX.road = canvasTex(256, 256, (g, w, h) => {
    const r = rand(3);
    g.fillStyle = '#e6d2ad'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(160,120,80,0.10)' : 'rgba(255,255,255,0.18)';
      g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 4, 0, Math.PI * 2); g.fill();
    }
  });
  // 芝生
  TEX.grass = canvasTex(256, 256, (g, w, h) => {
    const r = rand(11);
    g.fillStyle = '#a3bb7c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(98,122,62,0.16)' : 'rgba(214,216,160,0.20)';
      g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 5, 1 + r() * 2, r() * 3, 0, Math.PI * 2); g.fill();
    }
  });
  // 木の床（マル）
  TEX.wood = canvasTex(256, 256, (g, w, h) => {
    const r = rand(5);
    for (let y = 0; y < h; y += 32) {
      const l = 196 + Math.floor(r() * 20);
      g.fillStyle = `rgb(${l},${l - 52},${l - 102})`; g.fillRect(0, y, w, 32);
      g.fillStyle = 'rgba(80,40,10,0.25)'; g.fillRect(0, y, w, 2);
    }
  });
  // オンドルの床（油紙）
  TEX.ondol = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e9c98c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,100,40,0.35)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
  });
  // わら
  TEX.thatch = canvasTex(256, 256, (g, w, h) => {
    const r = rand(13);
    g.fillStyle = '#d9b77a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      // ふき重ねたわら：細く長い筋。上下は継ぎ目なくつなぐ
      g.strokeStyle = r() > 0.5 ? `rgba(128,92,44,${0.10 + r() * 0.16})` : `rgba(246,220,164,${0.12 + r() * 0.2})`;
      g.lineWidth = 0.8 + r() * 1.3; const x = r() * w, y = r() * h, l = 26 + r() * 50, dx = (r() - 0.5) * 7;
      for (const o of [0, -h]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + dx, y + o + l); g.stroke(); }
    }
  });
  // しっくい壁と土壁
  TEX.plaster = canvasTex(128, 128, (g, w, h) => {
    const r = rand(17);
    g.fillStyle = '#f3ead9'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(180,150,110,0.08)'; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 6, 0, Math.PI * 2); g.fill(); }
  });
}

// どの絵が、どの材質か（clay.js の種類）
const TEX_KIND = { jangpan: 'picture', ondol: 'picture', maru: 'wood', wood: 'wood', jeondol: 'stone', stone: 'stone', tile: 'tile', thatch: 'straw', plaster: 'earth', road: 'earth', grass: 'earth', lattice: 'picture', dancheong: 'picture' };
const texMatCache = new Map();
function texMat(tex, color = 0xffffff, repeat = null, opts = {}) {
  const rk = repeat ? repeat.map((v) => Math.max(0.25, Math.round(v * 4) / 4)) : null;
  const key = tex.uuid + '|' + color + '|' + (rk ? rk.join(',') : '') + JSON.stringify(opts);
  if (texMatCache.has(key)) return texMatCache.get(key);
  const m = makeTexMat(tex, color, rk, opts);
  texMatCache.set(key, m);
  return m;
}
function makeTexMat(tex, color, repeat, opts) {
  const t = repeat ? tex.clone() : tex;
  if (repeat) { t.needsUpdate = true; t.repeat.set(repeat[0], repeat[1]); }
  return clay(new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.9, ...opts }), TEX_KIND[Object.keys(TEX).find((k) => TEX[k] === tex)]);
}

// メッシュを作って影の設定をする小さな関数
function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}


export {
  forPeople,
  mat,
  roundBox,
  withDetail,
  torus,
  capsule,
  sphere,
  cylinder,
  smoothLathe,
  curvedRoof,
  thatchRoof,
  blobSphere,
  canvasTex,
  TEX,
  buildTextures,
  texMat,
  mesh,
};
