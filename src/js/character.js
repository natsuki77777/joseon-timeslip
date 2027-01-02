// キャラクターの形とアニメーション
// 体は断面曲線から作る回転体（服と体がひと続きの有機的な形）。頭は大きめでやわらかい印象に。
import * as THREE from '../lib/three.module.min.js';
import { forPeople, mat, sphere, smoothLathe, mesh, cylinder, roundBox, blobSphere, torus, capsule } from './geo.js';
import { buildPrincess, posePrincess, finishArms, princessBow } from './princess.js';
import { YANGBAN, buildFarmer, poseFarmer } from './yangban-man.js';
import { CHUNGIN } from './chungin-man.js';
import { WOMAN } from './chungin-woman.js';
import { COMMONER } from './commoner-woman.js';
import { COMMONER_MAN } from './commoner-man.js';
import { YANGBAN_WOMAN } from './yangban-woman.js';
import { KING } from './king.js';
import { poseServant } from './servants.js';

const BLACK = 0x2a2220;

function robeProfile(gender) {
  // [半径, 高さ]
  return gender === 'f'
    ? [[0.001, 0.02], [0.44, 0.03], [0.42, 0.14], [0.36, 0.34], [0.28, 0.52], [0.21, 0.66], [0.19, 0.7], [0.001, 0.71]]
    : [[0.001, 0.08], [0.33, 0.09], [0.32, 0.2], [0.27, 0.42], [0.22, 0.6], [0.22, 0.72], [0.2, 0.8], [0.1, 0.86], [0.001, 0.87]];
}
// チマのひだ：回転体の下の方だけ、角度に合わせて半径を波打たせる
const pleatCache = new Map();
function pleated(geo, key, folds = 26, amp = 0.022, top = 0.56) {
  key += '|' + geo.attributes.position.count; // 細かさの違う形を取り違えない
  if (pleatCache.has(key)) return pleatCache.get(key);
  const g = geo.clone();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr < 0.01 || y > top) continue;
    const k = Math.min(1, (top - y) / 0.25);
    const f = 1 + amp * k * Math.sin(Math.atan2(z, x) * folds);
    p.setX(i, x * f); p.setZ(i, z * f);
  }
  g.computeVertexNormals();
  pleatCache.set(key, g);
  return g;
}

// 王族女性の長い上衣（大衫）
const longJacketProfile = [[0.001, 0.22], [0.36, 0.22], [0.34, 0.3], [0.29, 0.46], [0.25, 0.62], [0.24, 0.72], [0.2, 0.82], [0.1, 0.87], [0.001, 0.88]];
// 常民男性の短い上衣（チョゴリ）とパジ（ゆったりしたズボン）
const shortTopProfile = [[0.001, 0.42], [0.27, 0.42], [0.28, 0.5], [0.26, 0.66], [0.22, 0.78], [0.19, 0.83], [0.1, 0.87], [0.001, 0.88]];
const legProfile = [[0.001, 0.02], [0.085, 0.02], [0.1, 0.08], [0.125, 0.22], [0.13, 0.36], [0.12, 0.46], [0.001, 0.47]];

const jacketProfile = [[0.001, 0.6], [0.24, 0.6], [0.25, 0.66], [0.23, 0.76], [0.19, 0.82], [0.1, 0.87], [0.001, 0.88]];
const sleeveProfile = [[0.001, -0.385], [0.08, -0.38], [0.11, -0.36], [0.1, -0.28], [0.085, -0.12], [0.07, 0.01], [0.001, 0.02]];

function addFace(head, r) {
  // 顔の部品は頭の表面にぴったり沿わせる（浮いて見えないように、表面の高さと向きに合わせる）
  const ry = r * 0.96, rz = r * 0.96;
  const surf = (x, y) => rz * Math.sqrt(Math.max(0, 1 - (x / r) ** 2 - (y / ry) ** 2));
  const Z = new THREE.Vector3(0, 0, 1);
  const place = (o, x, y, lift = 0) => {
    const z = surf(x, y);
    const n = new THREE.Vector3(x / (r * r), y / (ry * ry), z / (rz * rz)).normalize();
    o.position.set(x, y, z).addScaledVector(n, lift);
    o.quaternion.setFromUnitVectors(Z, n);
    head.add(o);
    return o;
  };
  const eyeM = mat(0x2a201c, { roughness: 0.4 });
  const hiM = mat(0xffffff, { roughness: 0.3, emissive: 0x666666 });
  const blushM = mat(0xf29a96, { transparent: true, opacity: 0.55, roughness: 1, depthWrite: false });
  head.userData.eyes = [];
  for (const s of [-1, 1]) {
    const eye = mesh(sphere(0.045, 24, 16), eyeM, { cast: false });
    eye.scale.set(0.85, 1.15, 0.32);
    place(eye, s * 0.12, 0.0, 0.002);
    head.userData.eyes.push(eye);
    const hi = mesh(sphere(0.014, 12, 8), hiM, { cast: false });
    hi.scale.set(1, 1, 0.5);
    place(hi, s * 0.12 + 0.013, 0.022, 0.012);
    const blush = mesh(sphere(0.05, 20, 12), blushM, { cast: false });
    blush.scale.set(1.2, 0.6, 0.18);
    place(blush, s * 0.2, -0.08, 0.001);
  }
  // 眉（やさしいハの字）
  const browM = mat(0x3a2a22, { roughness: 0.6 });
  for (const s of [-1, 1]) {
    const brow = mesh(capsule(0.011, 0.06, 4, 10), browM, { cast: false });
    brow.scale.set(1, 1, 0.5);
    place(brow, s * 0.125, 0.085, 0.001);
    brow.rotateZ(Math.PI / 2 + s * 0.18);
  }
  // 口：表面に沿う小さな笑顔（平たくして、頭に埋めるように置く）
  const mouth = mesh(torus(0.035, 0.009, 8, 24, Math.PI), mat(0xb0524a), { cast: false });
  mouth.scale.set(1, 1, 0.45);
  place(mouth, 0, -0.105, 0.0);
  mouth.rotateZ(Math.PI);
  head.userData.smile = mouth;
  // 開いた口（話すときだけ見える）
  const mo = mesh(sphere(0.03, 16, 10), mat(0x7a2a26, { roughness: 0.6 }), { cast: false });
  mo.scale.set(0.75, 0.2, 0.3);
  place(mo, 0, -0.112, 0.0);
  mo.visible = false;
  head.userData.mouthOpen = mo;
  const nose = mesh(sphere(0.022, 16, 12), mat(0xedb999), { cast: false });
  nose.scale.set(1, 0.8, 0.6);
  place(nose, 0, -0.045, 0.002);
}

function addHair(head, r, look) {
  const hm = mat(look.hair, { roughness: 0.6 });
  // 頭の後ろ半分を覆う髪（顔が見えるように前側を開ける）
  const cap = mesh(new THREE.SphereGeometry(r * 1.04, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.62), hm);
  cap.rotation.x = -0.55;
  cap.position.set(0, 0.015, -0.01);
  head.add(cap);
  // 髪のつや（やわらかいハイライト）
  const shine = mesh(torus(r * 0.78, 0.012, 6, 40, Math.PI * 0.55), mat(0xffffff, { transparent: true, opacity: 0.22, roughness: 0.2 }), { cast: false });
  shine.rotation.set(-0.35, 0, Math.PI * 0.22);
  shine.position.set(0, 0.07, 0.06);
  head.add(shine);
  const back = mesh(sphere(r * 0.98, 32, 20), hm);
  back.scale.set(1, 0.95, 0.9);
  back.position.set(0, -0.02, -0.07);
  head.add(back);
  if (look.hairStyle === 'topknot') {
    const knot = mesh(sphere(0.08, 24, 16), hm);
    knot.scale.set(1, 1.15, 1);
    knot.position.set(0, r * 1.02, -0.02);
    head.add(knot);
  } else if (look.hairStyle === 'bun') {
    const bun = mesh(sphere(0.12, 28, 20), hm);
    bun.scale.set(1.2, 0.9, 0.9);
    bun.position.set(0, -0.12, -r * 0.95);
    head.add(bun);
    if (look.accessory === 'binyeo') {
      const pin = mesh(cylinder(0.014, 0.014, 0.5, 12), mat(0xf0af3f, { roughness: 0.35, metalness: 0.3 }));
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, -0.12, -r * 1.02);
      head.add(pin);
      for (const s of [-1, 1]) {
        const tip = mesh(sphere(0.03, 16, 12), mat(0xc8423c, { roughness: 0.4 }));
        tip.position.set(s * 0.26, -0.12, -r * 1.02);
        head.add(tip);
      }
    }
  } else if (look.hairStyle === 'braid') {
    // 編んだ髪（小さな球をつないでなめらかに）
    for (let i = 0; i < 6; i++) {
      const b = mesh(sphere(0.06 - i * 0.004, 20, 14), hm);
      b.position.set(0, -0.2 - i * 0.075, -r * 0.92 - i * 0.012);
      head.add(b);
    }
    const ribbon = mesh(torus(0.05, 0.02, 10, 20), mat(look.accessory === 'ribbon' ? 0xd94e5a : 0xc8423c));
    ribbon.position.set(0, -0.62, -r * 1.0);
    head.add(ribbon);
  }
}

function addHat(head, r, look) {
  if (!look.hat) return;
  if (look.hat === 'gat') {
    // 갓：馬の毛で編んだ半透明の黒い帽子
    const gm = mat(0x1d1a1a, { transparent: true, opacity: 0.82, roughness: 0.5 });
    const brim = mesh(smoothLathe([[0.001, 0.0], [0.3, -0.005], [0.5, -0.03], [0.52, -0.02], [0.3, 0.005], [0.001, 0.012]], 48, 24, 'gatbrim'), gm);
    brim.position.y = r * 0.82;
    head.add(brim);
    const crown = mesh(smoothLathe([[0.001, 0.0], [0.17, 0.0], [0.16, 0.14], [0.14, 0.27], [0.12, 0.29], [0.001, 0.3]], 40, 24, 'gatcrown'), gm);
    crown.position.y = r * 0.82;
    head.add(crown);
  } else if (look.hat === 'cap' || look.hat === 'samo') {
    const cm = mat(0x24201f, { roughness: 0.55 });
    const capG = smoothLathe([[0.001, 0.0], [0.27, 0.0], [0.27, 0.1], [0.22, 0.2], [0.1, 0.24], [0.001, 0.25]], 40, 24, 'softcap');
    const c = mesh(capG, cm);
    c.position.set(0, r * 0.62, -0.02);
    c.rotation.x = -0.15;
    head.add(c);
    if (look.hat === 'samo') {
      for (const s of [-1, 1]) {
        const wing = mesh(sphere(0.12, 24, 12), cm);
        wing.scale.set(1, 0.55, 0.12);
        wing.position.set(s * 0.32, r * 0.85, -0.12);
        head.add(wing);
      }
    }
  } else if (look.hat === 'jeollip') {
    const jm = mat(0x2a2522, { roughness: 0.55 });
    const h = mesh(smoothLathe([[0.001, 0.0], [0.45, -0.03], [0.46, 0.0], [0.2, 0.06], [0.16, 0.2], [0.001, 0.24]], 44, 24, 'jeollip'), jm);
    h.position.y = r * 0.78;
    head.add(h);
    const tassel = mesh(sphere(0.06, 20, 14), mat(0xd94e5a));
    tassel.position.y = r * 0.78 + 0.26;
    head.add(tassel);
  } else if (look.hat === 'royalCrown') {
    // 王子の冠：黒い高い冠に金の縁と、前後に下がる金の玉飾り（参考：遠遊冠）
    const black = mat(0x1f1b1b, { roughness: 0.5 });
    const gold = mat(0xf0b93f, { roughness: 0.35, metalness: 0.4 });
    const cap = mesh(smoothLathe([[0.001, 0], [0.25, 0], [0.26, 0.08], [0.24, 0.3], [0.22, 0.34], [0.001, 0.35]], 40, 20, 'royalcap'), black);
    cap.position.set(0, r * 0.62, -0.02);
    head.add(cap);
    const band = mesh(torus(0.255, 0.022, 10, 40), gold);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, r * 0.62 + 0.04, -0.02);
    head.add(band);
    const top = mesh(roundBox(0.62, 0.04, 0.36, 0.015), black);
    top.position.set(0, r * 0.62 + 0.37, -0.02);
    head.add(top);
    const rim = mesh(roundBox(0.64, 0.02, 0.38, 0.01), gold);
    rim.position.set(0, r * 0.62 + 0.395, -0.02);
    head.add(rim);
    const beadGeo = sphere(0.022, 10, 8);
    for (const zz of [0.17, -0.21]) for (let i = 0; i < 7; i++) {
      const x = -0.27 + i * 0.09;
      for (let k = 0; k < 3; k++) {
        const b = mesh(beadGeo, k === 2 ? mat(0xc8423c, { roughness: 0.4 }) : gold, { cast: false });
        b.position.set(x, r * 0.62 + 0.34 - k * 0.07, zz);
        head.add(b);
      }
    }
  } else if (look.hat === 'queenCrown') {
    // 王族女性の金の髪飾り（冠）：金の輪に赤い玉と、左右に下がる飾り
    const gold = mat(0xf0b93f, { roughness: 0.35, metalness: 0.45 });
    const red = mat(0xc8302c, { roughness: 0.3, emissive: 0x5a0e0c });
    const ring = mesh(torus(r * 0.78, 0.035, 12, 44), gold);
    ring.rotation.x = Math.PI / 2 - 0.2;
    ring.position.set(0, r * 0.72, -0.03);
    head.add(ring);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 2.2;
      const spike = mesh(new THREE.ConeGeometry(0.04, 0.16, 12), gold);
      spike.position.set(Math.sin(a) * r * 0.78, r * 0.78 + 0.07 + (i === 3 ? 0.06 : 0), Math.cos(a) * r * 0.78 - 0.08);
      head.add(spike);
      const jewel = mesh(sphere(i === 3 ? 0.05 : 0.032, 14, 10), red, { cast: false });
      jewel.position.set(Math.sin(a) * r * 0.8, r * 0.76 + (i === 3 ? 0.12 : 0.03), Math.cos(a) * r * 0.8 - 0.05);
      head.add(jewel);
    }
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) {
      const b = mesh(sphere(0.025, 10, 8), gold, { cast: false });
      b.position.set(sd * r * 0.92, r * 0.5 - k * 0.08, 0.04);
      head.add(b);
    }
  } else if (look.hat === 'headband') {
    const band = mesh(torus(r * 0.98, 0.03, 12, 40), mat(0xf6f0e4));
    band.rotation.x = Math.PI / 2 - 0.25;
    band.position.y = r * 0.35;
    head.add(band);
  }
}

// 1人分のキャラクターを作る
function buildCharacter(look) {
  const was = forPeople(true);
  try { return build(look); } finally { forPeople(was); }
}
function build(look) {
  if (look.model === 'princess') return buildPrincess(look, reachTo);
  if (look.model === 'yangbanMan') return YANGBAN.build(look);
  if (look.model === 'chunginMan') return CHUNGIN.build(look);
  if (look.model === 'chunginWoman') return WOMAN.build(look);
  if (look.model === 'commonerWoman') return COMMONER.build(look);
  if (look.model === 'commonerMan') return COMMONER_MAN.build(look);
  if (look.model === 'yangbanWoman') return YANGBAN_WOMAN.build(look);
  if (look.model === 'king') return KING.build(look);
  if (look.model === 'farmer') return buildFarmer(look);
  const root = new THREE.Group();
  const body = new THREE.Group(); // 歩くときに上下・傾きを付ける部分
  root.add(body);
  const s = look.height;
  body.scale.setScalar(s);

  const skinM = mat(look.skin, { roughness: 0.7, kind: 'skin' });
  const topM = mat(look.top);
  const trimM = mat(look.topTrim);
  const bottomM = mat(look.bottom);

  // 胴体（チマ・袍）
  const legs = [];
  if (look.pants) {
    // パジ（ゆったりしたズボン）と短いチョゴリ。足首は白い脚絆（行纏）でしぼる
    for (const sd of [-1, 1]) {
      const leg = mesh(smoothLathe(legProfile, 28, 20, 'leg'), bottomM);
      leg.position.x = sd * 0.11;
      body.add(leg);
      const wrap = mesh(cylinder(0.09, 0.088, 0.07, 20), mat(0xfaf6ec), { cast: false });
      wrap.position.set(sd * 0.11, 0.07, 0);
      body.add(wrap);
      legs.push(leg);
    }
    const top = mesh(smoothLathe(shortTopProfile, 64, 30, 'shorttop'), topM);
    body.add(top);
    const tie = mesh(torus(0.255, 0.022, 10, 40), mat(0xc9b28e));
    tie.rotation.x = Math.PI / 2;
    tie.position.y = 0.47;
    body.add(tie);
  } else {
    const robeGeo = smoothLathe(robeProfile(look.gender), 96, 40, 'robe96' + look.gender);
    const robe = mesh(look.gender === 'f' ? pleated(robeGeo, 'chima') : pleated(robeGeo, 'po', 14, 0.008, 0.5), bottomM);
    body.add(robe);
  }
  // 前の合わせ目（衿から裾へ斜めに下りる線）
  const seamM = mat(look.topTrim, { roughness: 0.7 });
  if (look.gender === 'm' && !look.pants) {
    const seam = mesh(capsule(0.012, 0.42, 4, 8), seamM, { cast: false });
    seam.position.set(0.05, 0.45, 0.255);
    seam.rotation.set(-0.18, 0, -0.12);
    body.add(seam);
  }
  // 裾の縁取り
  const hem = mesh(torus(look.gender === 'f' ? 0.43 : 0.325, 0.025, 12, 48), mat(look.hem));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = look.gender === 'f' ? 0.04 : 0.1;
  if (!look.pants) body.add(hem);

  if (look.gender === 'f') {
    // 上衣（チョゴリ）。王族は長い大衫に金の縁取り
    const jacket = mesh(smoothLathe(look.longJacket ? longJacketProfile : jacketProfile, 48, 30, look.longJacket ? 'longjacket' : 'jacket'), topM);
    body.add(jacket);
    if (look.longJacket) {
      const edge = mesh(torus(0.355, 0.03, 12, 48), trimM);
      edge.rotation.x = Math.PI / 2;
      edge.position.y = 0.23;
      body.add(edge);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const motif = mesh(sphere(0.045, 14, 10), trimM, { cast: false });
        motif.scale.set(1, 1, 0.3);
        motif.position.set(Math.sin(a) * 0.31, 0.42, Math.cos(a) * 0.31);
        motif.lookAt(0, 0.42, 0);
        body.add(motif);
      }
    }
    // 結び紐（コルム）
    const knot = mesh(sphere(0.05, 20, 14), trimM);
    knot.scale.set(1.2, 0.8, 0.6);
    knot.position.set(0.06, 0.7, 0.22);
    body.add(knot);
    for (const [dx, rz] of [[0.04, 0.25], [0.09, 0.05]]) {
      const tail = mesh(capsule(0.022, 0.18, 6, 12), trimM);
      tail.position.set(dx, 0.58, 0.235);
      tail.rotation.z = rz;
      body.add(tail);
    }
  } else if (!look.pants) {
    // 帯
    const sash = mesh(torus(0.235, 0.03, 12, 48), mat(look.accessory === 'sash' ? look.topTrim : 0x8a6b4f));
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.6;
    body.add(sash);
  }
  // 襟（白い掛け襟）
  const collar = mesh(torus(0.11, 0.028, 12, 32), mat(0xffffff));
  collar.rotation.x = Math.PI / 2 - 0.35;
  collar.position.set(0, 0.84, 0.02);
  body.add(collar);
  // 白い掛け襟（동정）が胸の前でV字に重なる
  const dongM = mat(0xffffff, { roughness: 0.55 });
  for (const sd of [-1, 1]) {
    const band = mesh(capsule(0.022, 0.15, 4, 10), dongM, { cast: false });
    band.position.set(sd * 0.05, 0.775, look.gender === 'f' ? 0.205 : 0.2);
    band.rotation.set(-0.35, 0, sd * 0.55);
    body.add(band);
  }
  const neck = mesh(cylinder(0.07, 0.08, 0.1, 24), skinM);
  neck.position.y = 0.89;
  body.add(neck);

  // 腕（肩を支点に振る）
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.2, 0.8, 0);
    pivot.rotation.z = side * 0.18;
    // 上腕と前腕（ひじで曲がる）
    const upper = mesh(smoothLathe([[0.001, -0.21], [0.088, -0.2], [0.086, -0.12], [0.07, 0.01], [0.001, 0.02]], 32, 16, 'sleeveU'), topM);
    pivot.add(upper);
    const elbowBall = mesh(sphere(0.088, 18, 12), topM);
    elbowBall.position.y = -0.19;
    pivot.add(elbowBall);
    const fore = new THREE.Group();
    fore.position.y = -0.19;
    pivot.add(fore);
    const lower = mesh(smoothLathe([[0.001, -0.195], [0.08, -0.19], [0.11, -0.17], [0.1, -0.09], [0.088, 0.0], [0.001, 0.005]], 32, 16, 'sleeveL'), topM);
    fore.add(lower);
    const cuff = mesh(torus(0.1, 0.018, 10, 28), look.gender === 'f' ? trimM : mat(0xffffff));
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.17;
    fore.add(cuff);
    const hand = mesh(sphere(0.062, 24, 16), skinM);
    hand.position.y = -0.23;
    fore.add(hand);
    pivot.userData.fore = fore;
    body.add(pivot);
    arms.push(pivot);
  }

  // 足（裾から少しのぞく靴）
  const feet = [];
  for (const side of [-1, 1]) {
    const foot = mesh(sphere(0.075, 24, 16), mat(look.gender === 'f' ? look.topTrim : 0x3a3330));
    foot.scale.set(0.9, 0.6, 1.5);
    foot.position.set(side * 0.11, 0.04, 0.1);
    if (look.gender === 'f') {
      // コッシン（花靴）の反り上がったつま先
      const toe = mesh(sphere(0.03, 12, 10), mat(look.hem), { cast: false });
      toe.scale.set(1, 1.3, 1);
      toe.position.set(0, 0.06, 0.06);
      foot.add(toe);
    }
    body.add(foot);
    feet.push(foot);
  }

  // 頭
  const head = new THREE.Group();
  head.position.y = 1.18;
  const r = 0.34;
  const skull = mesh(sphere(r, 48, 32), skinM);
  skull.scale.set(1.0, 0.96, 0.96);
  head.add(skull);
  for (const side of [-1, 1]) {
    const ear = mesh(sphere(0.06, 20, 14), skinM);
    ear.scale.set(0.5, 1, 0.8);
    ear.position.set(side * r * 0.98, -0.02, 0);
    head.add(ear);
  }
  addFace(head, r);
  addHair(head, r, look);
  addHat(head, r, look);
  if (look.accessory === 'beard' || look.beard) {
    const beard = mesh(smoothLathe([[0.001, -0.2], [0.04, -0.14], [0.06, -0.02], [0.001, 0]], 24, 16, 'beard'), mat(look.beardColor || look.hair));
    beard.position.set(0, -0.2, r * 0.8);
    beard.rotation.x = 0.3;
    head.add(beard);
  }
  body.add(head);

  if (look.accessory === 'spear') {
    const spear = new THREE.Group();
    spear.add(mesh(cylinder(0.025, 0.025, 2.2, 12), mat(0x8a5a3a)));
    const tip = mesh(new THREE.ConeGeometry(0.06, 0.22, 16), mat(0xc9ccd2, { metalness: 0.4, roughness: 0.4 }));
    tip.position.y = 1.2;
    spear.add(tip);
    const tas = mesh(sphere(0.07, 16, 12), mat(0xd94e5a));
    tas.position.y = 1.05;
    spear.add(tas);
    spear.position.set(0.02, 0.1, 0.02);
    arms[1].add(spear);
  }
  if (look.accessory === 'royalBelt') {
    // 金の帯と胸の丸い刺繍（補）
    const belt = mesh(torus(0.24, 0.035, 12, 48), mat(0xf0b93f, { roughness: 0.35, metalness: 0.4 }));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.58;
    body.add(belt);
    const bo = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 32), mat(0xf3c64f, { roughness: 0.4, metalness: 0.2 }), { cast: false });
    bo.rotation.x = Math.PI / 2 - 0.15;
    bo.position.set(0, 0.7, 0.215);
    body.add(bo);
  }
  if (look.accessory === 'book') {
    // 本は手に持つ（左手で胸にかかえる）
    const held = new THREE.Group();
    const book = mesh(roundBox(0.2, 0.26, 0.05, 0.015), mat(0x2f3f6b, { roughness: 0.7 }), { cast: false });
    held.add(book);
    const pages = mesh(roundBox(0.18, 0.24, 0.035, 0.01), mat(0xf6efe0), { cast: false });
    pages.position.set(0.012, 0, 0.0); held.add(pages);
    held.position.set(0.03, -0.25, 0.06);
    held.rotation.set(0.1, 0.4, 0);
    arms[0].userData.fore.add(held);
    held.userData.isBook = true;
  }
  if (look.accessory === 'gourd') {
    // 腰に下げたひょうたん
    const gourd = mesh(smoothLathe([[0.001, 0], [0.07, 0.01], [0.085, 0.06], [0.05, 0.12], [0.06, 0.17], [0.04, 0.22], [0.015, 0.24], [0.001, 0.245]], 24, 16, 'gourd'), mat(0xc58a4a, { roughness: 0.5 }));
    gourd.position.set(0.24, 0.32, 0.08);
    body.add(gourd);
  }
  if (look.accessory === 'basket') {
    // 背中のかご（チゲに載せた背負いかご）
    const basket = mesh(smoothLathe([[0.001, 0], [0.16, 0.0], [0.2, 0.12], [0.21, 0.3], [0.2, 0.32], [0.001, 0.1]], 28, 14, 'backbasket'), mat(0xc49a62, { roughness: 0.9 }));
    basket.scale.set(1, 1, 0.75);
    basket.position.set(0, 0.5, -0.38); // 背中から少しはなして背負う（体にささらないように）
    body.add(basket);
    for (const sd of [-1, 1]) {
      const strap = mesh(capsule(0.015, 0.3, 4, 8), mat(0x8a6448), { cast: false });
      strap.position.set(sd * 0.12, 0.66, 0.0);
      strap.rotation.x = 0.35;
      body.add(strap);
    }
  }
  // 官服（団領）の胸の刺繍（胸背）と、腰の角帯
  if (look.badge) {
    const bd = mesh(roundBox(0.2, 0.2, 0.02, 0.01), mat(look.badge === 'crane' ? 0x24345e : 0x3a4a7a));
    bd.position.set(0, 0.6, 0.255); bd.rotation.x = -0.12; body.add(bd);
    const frame = mesh(roundBox(0.22, 0.22, 0.012, 0.01), mat(0xd9a441)); frame.position.set(0, 0.6, 0.25); frame.rotation.x = -0.12; body.add(frame);
    if (look.badge === 'tiger') {
      // 虎（武官）
      const tg = mesh(sphere(0.05, 12, 8), mat(0xf08a3c)); tg.scale.set(1.5, 0.7, 0.3); tg.position.set(0, 0.6, 0.268); body.add(tg);
      const hd = mesh(sphere(0.028, 10, 8), mat(0xf08a3c)); hd.position.set(0.06, 0.63, 0.27); body.add(hd);
      for (let i = 0; i < 3; i++) { const st = mesh(roundBox(0.008, 0.05, 0.01, 0.003), mat(0x2a2522)); st.position.set(-0.03 + i * 0.025, 0.6, 0.285); body.add(st); }
    } else {
      // 鶴（文官）
      const bird = mesh(sphere(0.05, 12, 8), mat(0xf6f1e8)); bird.scale.set(1.4, 0.6, 0.3); bird.position.set(0, 0.61, 0.268); body.add(bird);
      for (const sx of [-1, 1]) { const wing = mesh(roundBox(0.06, 0.015, 0.01, 0.005), mat(0xf6f1e8)); wing.position.set(sx * 0.06, 0.645, 0.27); wing.rotation.z = sx * 0.5; body.add(wing); }
      const crest = mesh(sphere(0.012, 8, 6), mat(0xd94e5a)); crest.position.set(0.055, 0.64, 0.28); body.add(crest);
    }
  }
  if (look.belt) {
    const belt = mesh(torus(0.29, 0.025, 8, 36), mat(0x2a2522, { roughness: 0.4 }));
    belt.rotation.x = Math.PI / 2 + 0.12; belt.position.set(0, 0.46, 0.02); body.add(belt);
    for (let i = 0; i < 5; i++) { const st = mesh(roundBox(0.035, 0.035, 0.02, 0.005), mat(0xf0c040, { metalness: 0.5 })); const a = -0.6 + i * 0.3; st.position.set(Math.sin(a) * 0.3, 0.46 + Math.cos(a) * 0.035, Math.cos(a) * 0.3); body.add(st); }
  }
  if (look.accessory === 'sword') {
    // 腰の刀（武官）
    const sw = new THREE.Group();
    const sh = mesh(cylinder(0.025, 0.03, 0.62, 10), mat(0x2a2522, { roughness: 0.4 })); sw.add(sh);
    const hilt = mesh(cylinder(0.022, 0.022, 0.16, 10), mat(0xd9a441, { metalness: 0.4 })); hilt.position.y = 0.38; sw.add(hilt);
    const tassel = mesh(new THREE.ConeGeometry(0.025, 0.12, 8), mat(0xd94e5a)); tassel.position.set(0.02, 0.24, 0.02); sw.add(tassel);
    sw.position.set(0.3, 0.38, 0.12); sw.rotation.set(0.25, 0, 0.35); body.add(sw);
  }
  if (look.accessory === 'medbag') {
    const bag = mesh(roundBox(0.2, 0.15, 0.09, 0.04), mat(0x4a3a30, { roughness: 0.6 }));
    bag.position.set(-0.27, 0.36, 0.05); body.add(bag);
    const strap = mesh(torus(0.33, 0.012, 6, 30), mat(0x3a2a22)); strap.rotation.set(0.2, 0, 0.75); strap.position.set(-0.05, 0.62, 0); body.add(strap);
  }
  if (look.accessory === 'bag') {
    const bag = mesh(sphere(0.12, 24, 16), mat(0xc9a77a));
    bag.scale.set(1, 0.8, 0.5);
    bag.position.set(-0.26, 0.42, 0.08);
    body.add(bag);
  }

  // 足元のやわらかい丸影（影の計算が軽い場面用）
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.45, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  root.add(blob);

  const anim = { t: Math.random() * 10, speed: 0, bow: 0, cheer: 0, raise: 0, wave: 0 };
  root.userData = { body, head, arms, feet, legs, anim, scale: s };
  return root;
}

// 毎フレームの動き。speed は 0（立ち）〜1（歩き）〜2（走り）
function animateCharacter(ch, dt, speed) {
  const { body, head, arms, feet, anim } = ch.userData;
  anim.speed += (speed - anim.speed) * Math.min(1, dt * 10);
  const sp = anim.speed;
  anim.t += dt * (2 + sp * 4.5);
  const ph = anim.t * 2.0;
  const walk = Math.min(1, sp);
  // 上下のはずみと左右のゆれ
  body.position.y = Math.abs(Math.sin(ph)) * 0.06 * walk + Math.sin(anim.t * 1.3) * 0.006 * (1 - walk);
  body.position.z = 0;
  body.rotation.z = Math.sin(ph) * 0.04 * walk;
  // あいさつ・手を挙げる・お辞儀（emote）
  const em = ch.userData.emote;
  let wantR = 0, wantW = 0, wantB = 0;
  if (em) {
    em.t -= dt;
    const env = Math.max(0, Math.min(1, (em.total - em.t) * 5, em.t * 4));
    if (em.kind === 'raise') wantR = env;
    else if (em.kind === 'wave') wantW = env;
    else if (em.kind === 'bow') wantB = env;
    if (em.t <= 0) ch.userData.emote = null;
  }
  const k12 = Math.min(1, dt * 12);
  anim.raise += (wantR - anim.raise) * k12;
  anim.wave += (wantW - anim.wave) * k12;
  anim.emBowV = (anim.emBowV || 0) + (wantB - (anim.emBowV || 0)) * Math.min(1, dt * 8);
  // 動作（読む・耕す・くむ など）
  anim.poseW = (anim.poseW || 0) + ((anim.pose ? 1 : 0) - (anim.poseW || 0)) * Math.min(1, dt * 6);
  const pw = anim.poseW, pose = anim.pose || anim.lastPose;
  if (anim.pose) anim.lastPose = anim.pose;
  // 腕：歩くときは前後に振る。上げるときは横から上げて、頭に当たらないようにする
  const swing = Math.sin(ph) * 0.55 * walk;
  let ax0 = swing, ax1 = -swing, az0 = 0, az1 = 0;
  // 喜び（両手を横から上へ）
  az0 -= anim.cheer * 2.5; az1 += anim.cheer * 2.5;
  ax0 -= anim.cheer * 0.3; ax1 -= anim.cheer * 0.3;
  // 手を挙げる・手を振る（右手を横から上げる）
  const up = Math.max(anim.raise, anim.wave);
  az1 += up * 2.55 + Math.sin(anim.t * 14) * 0.35 * anim.wave;
  ax1 = ax1 * (1 - up) - 0.25 * up;
  // お辞儀（腰から前に倒し、頭も下げ、手を前で重ねる）
  const bow = Math.max(anim.bow, anim.emBowV);
  if (bow > 0.001) { ax0 = ax0 * (1 - bow) - 0.5 * bow; ax1 = ax1 * (1 - bow) - 0.5 * bow; az0 += 0.25 * bow; az1 -= 0.25 * bow; }
  let bodyX = bow * 0.5 + sp * 0.06, headX = bow * 0.35, lift = 0;
  if (pw > 0.001) {
    const t = anim.t;
    let p0 = 0, p1 = 0, pz0 = 0, pz1 = 0, bx = 0, hx = 0;
    switch (pose) {
      case 'read': p0 = p1 = -1.25; pz0 = 0.25; pz1 = -0.25; hx = 0.38; break;
      case 'hold': p0 = p1 = -1.05; pz0 = 0.15; pz1 = -0.15; hx = 0.2; break;
      case 'pulse': p0 = p1 = -0.95; pz0 = 0.2; pz1 = -0.2; hx = 0.3; bx = 0.2; break;
      case 'eat': { const k = anim.eatK ?? (0.5 - 0.5 * Math.cos(t * 2.2)); p0 = -0.75; pz0 = 0.3; p1 = -0.55 - 0.55 * k; pz1 = -0.2 - 0.32 * k; hx = 0.12 - 0.12 * k; break; }
      case 'hoe': { const w = Math.sin(t * 3.2); p0 = p1 = -1.3 - w * 0.9; pz0 = 0.2; pz1 = -0.2; bx = 0.15 + Math.max(0, w) * 0.25; hx = 0.2; break; }
      case 'draw': { const w = Math.sin(t * 3); p0 = -1.6 + w * 0.6; p1 = -1.6 - w * 0.6; pz0 = 0.15; pz1 = -0.15; bx = 0.35; hx = 0.45; break; }
      case 'crouch': p0 = p1 = -0.9 + Math.sin(t * 4) * 0.15; pz0 = 0.2; pz1 = -0.2; bx = 0.35; hx = 0.3; break;
      case 'weave': p0 = -1.0 + Math.sin(t * 5) * 0.25; p1 = -1.0 - Math.sin(t * 5) * 0.25; pz0 = 0.15; pz1 = -0.15; hx = 0.3; break;
      case 'offer': p0 = p1 = -1.4; pz0 = 0.1; pz1 = -0.1; bx = 0.25; hx = 0.25; break;
      case 'point': p0 = 0.1; p1 = -1.45 + Math.sin(t * 2) * 0.08; pz1 = 0.1; hx = 0.05; break;
      case 'grind': { const w = Math.sin(t * 3.4); p0 = p1 = -1.15 + w * 0.25; pz0 = 0.25; pz1 = -0.25; bx = 0.4; hx = 0.35; break; }
      case 'lift': p0 = p1 = -1.2; pz0 = 0.2; pz1 = -0.2; bx = 0.3; hx = 0.35; break;
      default: break;
    }
    ax0 = ax0 * (1 - pw) + p0 * pw; ax1 = ax1 * (1 - pw) + p1 * pw;
    az0 += pz0 * pw; az1 += pz1 * pw;
    bodyX += bx * pw; headX += hx * pw; lift *= pw;
  }
  arms[0].rotation.y = 0; arms[1].rotation.y = 0;
  arms[0].rotation.x = ax0; arms[1].rotation.x = ax1;
  // ひじ：持つ・読む・食べるときは曲げる。話すときは身ぶり
  let f0 = 0, f1 = 0;
  if (pw > 0.001) {
    const k = anim.eatK ?? (0.5 - 0.5 * Math.cos(anim.t * 2.2));
    const fb = { read: [-0.7, -0.7], hold: [-0.6, -0.6], pulse: [-0.5, -0.5], offer: [-0.4, -0.4], eat: [-0.9, -0.5 - 1.5 * k], hoe: [-0.3, -0.3], draw: [-0.6, -0.6], crouch: [-0.4, -0.4], weave: [-0.9, -0.9], grind: [-0.5, -0.5] }[pose] || [0, 0];
    f0 = fb[0] * pw; f1 = fb[1] * pw;
  }
  const talk = anim.talk || 0;
  if (talk > 0) {
    // 話しながら身ぶり手ぶり
    const g = 0.5 + 0.5 * Math.sin(anim.t * 2.6);
    arms[0].rotation.x += -0.5 * talk * g; f0 += -0.9 * talk * g;
    arms[1].rotation.x += -0.35 * talk * (1 - g); f1 += -0.7 * talk * (1 - g);
    arms[0].rotation.z += 0.15 * talk * g; arms[1].rotation.z -= 0.15 * talk * (1 - g);
  }
  if (arms[0].userData.fore) { arms[0].userData.fore.rotation.x = f0; arms[1].userData.fore.rotation.x = f1; }
  arms[0].rotation.z = -0.18 + az0; arms[1].rotation.z = 0.18 + az1;
  anim.chew = 0;
  if (pose === 'eat' && pw > 0.5 && ch.userData.eatRig && arms[0].userData.fore) eatMotion(ch, dt);
  feet[0].position.z = 0.1 + Math.sin(ph) * 0.12 * walk;
  feet[1].position.z = 0.1 - Math.sin(ph) * 0.12 * walk;
  if (ch.userData.legs && ch.userData.legs.length) {
    // パジの足は前後に少しずらすだけ（腰の位置は動かさない）
    ch.userData.legs[0].position.z = Math.sin(ph) * 0.05 * walk;
    ch.userData.legs[1].position.z = -Math.sin(ph) * 0.05 * walk;
  }
  feet[0].position.y = 0.04 + Math.max(0, Math.cos(ph)) * 0.05 * walk;
  feet[1].position.y = 0.04 + Math.max(0, -Math.cos(ph)) * 0.05 * walk;
  // 正座・クンジョル（ひざをつく）：体を下げ、足を後ろにたたむ
  const kn = anim.kneel || 0;
  if (kn > 0.001) {
    lift -= 0.3 * kn;
    for (const f of feet) { f.position.y += 0.3 * kn; f.position.z = f.position.z * (1 - kn) - 0.12 * kn; }
  }
  // 体を前に倒すときは、腰（足もとから0.35）を中心に回して足が浮かないようにする
  if (anim.bodyX != null) bodyX = anim.bodyX;
  if (anim.headX != null) headX = anim.headX;
  body.rotation.x = bodyX;
  const hp = 0.35 * (body.scale.y || 1);
  body.position.z += -hp * Math.sin(bodyX);
  body.position.y += hp - hp * Math.cos(bodyX) + lift;
  head.rotation.z = Math.sin(anim.t * 0.9) * 0.04 * (1 - walk) + Math.sin(anim.t * 1.7) * 0.09 * talk;
  head.rotation.x = headX + Math.sin(anim.t * 3.1) * 0.06 * talk;
  // まばたきと表情（話すときは目を細めてにこにこ）
  const eyes = head.userData.eyes;
  if (eyes) {
    const blink = (anim.t * 0.37 + (anim.seed || (anim.seed = Math.random() * 10))) % 3.2 < 0.06 ? 0.12 : 1;
    const happy = talk > 0 ? 0.75 + 0.25 * Math.sin(anim.t * 1.3) : 1;
    for (const e of eyes) e.scale.y = 1.15 * Math.min(blink, happy) * (1 - 0.6 * anim.cheer * 0.5);
  }
  // 王女は、体・顔・衣装の動きを Blender で作ったモデルに合わせる
  if (ch.userData.princess) posePrincess(ch, dt, sp);
  // 両班男性・中人の男性と女性は、すべての動きを Blender の記録から作る（ジャンプも記録に入っている）
  if (ch.userData.yangban) { YANGBAN.pose(ch, dt, sp); return; }
  if (ch.userData.chungin) { CHUNGIN.pose(ch, dt, sp); return; }
  if (ch.userData.chunginF) { WOMAN.pose(ch, dt, sp); return; }
  if (ch.userData.commonerF) { COMMONER.pose(ch, dt, sp); return; }
  if (ch.userData.commonerM) { COMMONER_MAN.pose(ch, dt, sp); return; }
  if (ch.userData.yangbanF) { YANGBAN_WOMAN.pose(ch, dt, sp); return; }
  if (ch.userData.king) { KING.pose(ch, dt, sp); return; }
  if (ch.userData.servant) { poseServant(ch, dt, sp); return; }
  // 農民（小作人）も同じ
  if (ch.userData.farmer) { poseFarmer(ch, dt, sp); return; }
  // 喜びのジャンプ
  if (anim.cheer > 0) body.position.y += Math.abs(Math.sin(anim.t * 3)) * 0.22 * anim.cheer;
  // 手を決まった場所へ（手首を支える・物を持つ など）。target はワールド座標
  const ik = ch.userData.ik;
  if (ik && arms[0].userData.fore) {
    ch.updateMatrixWorld(true);
    for (const [side, key] of [[-1, 'L'], [1, 'R']]) {
      const tg = ik[key];
      if (!tg) continue;
      const local = arms[0].parent.worldToLocal(tg.clone());
      reachTo(arms[side < 0 ? 0 : 1], local, ik.reach || 0.25, side);
    }
  }
  if (ch.userData.princess) finishArms(ch);
  // 話すときは口が動く
  const mo = head.userData.mouthOpen;
  if (mo) {
    // 「お」の形の口（丸く開く）。食べているときはもぐもぐ
    const chew = anim.chew || 0;
    const open = Math.max((anim.talk || 0) * Math.abs(Math.sin(anim.t * 9 + Math.sin(anim.t * 3))), chew);
    mo.scale.set(0.62 + open * 0.12, 0.25 + open * 0.85, 0.3);
    mo.visible = open > 0.04;
    if (head.userData.smile) head.userData.smile.visible = open < 0.25;
  }
}
// あいさつなどの動きを始める（kind: 'raise' | 'wave' | 'bow'）
function startEmote(ch, kind) {
  if (!ch || !['raise', 'wave', 'bow'].includes(kind)) return;
  // 王女のお辞儀は、宮中の礼（平礼のあと、座って深く頭を下げる）
  if (kind === 'bow' && ch.userData.princess) { princessBow(ch); return; }
  const total = kind === 'bow' ? 1.4 : 1.9;
  ch.userData.emote = { kind, t: total, total };
}

// ---------------- 食べる動作 ----------------
// 2本の骨（上腕・前腕）の逆運動学：肩から見て target に手（または手に持った物の先）が届くように、肩とひじを曲げる
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const UP_ARM = 0.19;
function reachTo(arm, target, L2, side) {
  const S = arm.position;
  _v.copy(target).sub(S);
  let d = _v.length();
  const maxD = UP_ARM + L2 - 0.001, minD = Math.abs(L2 - UP_ARM) + 0.02;
  d = Math.min(maxD, Math.max(minD, d));
  const D = _v.normalize().clone();
  const cosE = (UP_ARM * UP_ARM + L2 * L2 - d * d) / (2 * UP_ARM * L2);
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosE)));
  // 前腕を前へ曲げたときの、手（物の先）の位置（肩の向きの中で）
  const H = new THREE.Vector3(0, -UP_ARM - L2 * Math.cos(bend), L2 * Math.sin(bend)).normalize();
  _q.setFromUnitVectors(H, D);
  // ひじが下・外側を向くように、まわす向き（ロール）を合わせる
  const E = new THREE.Vector3(0, -1, 0).applyQuaternion(_q);
  const want = new THREE.Vector3(side * 0.6, -1, -0.2).normalize();
  const proj = (v) => v.clone().sub(D.clone().multiplyScalar(v.dot(D))).normalize();
  const e = proj(E), w = proj(want);
  let ang = Math.acos(Math.max(-1, Math.min(1, e.dot(w))));
  if (new THREE.Vector3().crossVectors(e, w).dot(D) < 0) ang = -ang;
  _q2.setFromAxisAngle(D, ang);
  arm.quaternion.copy(_q2.multiply(_q));
  arm.userData.fore.rotation.set(-bend, 0, 0);
}
const ease = (x) => x * x * (3 - 2 * x);
// 1回の流れ（秒）：休む → 口へ運ぶ → 口に当たる → もぐもぐ → 少し離す → もどす
const EAT = { rest: 0.5, up: 0.9, touch: 0.2, chew: 1.1, away: 0.25, down: 0.7 };
const EAT_T = EAT.rest + EAT.up + EAT.touch + EAT.chew + EAT.away + EAT.down;
function eatMotion(ch, dt) {
  const { anim, head, arms, eatRig: rig } = ch.userData;
  let reach, chew = 0, bite = true;
  if (anim.eatK != null) { reach = anim.eatK; chew = reach > 0.97 ? Math.abs(Math.sin((anim.eatChewT || 0) * Math.PI * 8)) : 0; }
  else {
    anim.eatT = ((anim.eatT || 0) + dt) % EAT_T;
    let t = anim.eatT;
    if ((t -= EAT.rest) < 0) reach = 0;
    else if ((t -= EAT.up) < 0) reach = ease(1 + t / EAT.up);
    else if ((t -= EAT.touch) < 0) reach = 1;
    else if ((t -= EAT.chew) < 0) { reach = 1; const c = 1 + t / EAT.chew; chew = Math.abs(Math.sin(c * Math.PI * 3)); bite = c < 0.15; }
    else if ((t -= EAT.away) < 0) { reach = 1 - 0.25 * ease(1 + t / EAT.away); chew = 0.3; bite = false; }
    else { reach = 0.75 * (1 - ease(Math.min(1, (t + EAT.down) / EAT.down))); bite = false; }
  }
  // 口の位置（体の中の座標）：頭の向きも入れる。食べ物の先が唇に当たるように少し前へ
  const mouth = (ch.userData.mouth ? ch.userData.mouth.clone() : new THREE.Vector3(0, -0.11, 0.335)).applyQuaternion(head.quaternion).add(head.position);
  const rest = new THREE.Vector3(0.1, 0.7, 0.34);
  const target = rest.clone().lerp(mouth, reach);
  reachTo(arms[1], target, rig.reach, 1);
  // 反対の手は胸の前でお椀を持つ（お椀がないときは下ろしたまま）
  if (rig.bowl) reachTo(arms[0], new THREE.Vector3(-0.06, 0.66, 0.36), 0.25, -1);
  // 口を開けて迎え、かんでいる間は開け閉め
  anim.chew = Math.max(chew, reach > 0.8 && reach < 1 ? (reach - 0.8) * 3 : 0);
  if (rig.food) {
    if (rig.consume) { if (anim._wasBite && !bite) rig.bites = (rig.bites || 0) + 1; rig.food.scale.setScalar(Math.max(0.35, 1 - (rig.bites || 0) * 0.15)); rig.food.visible = true; }
    else rig.food.visible = bite;
  }
  anim._wasBite = bite;
}
// 食べる道具を持たせる。kind: 'chopsticks'（箸でご飯）| 'spoon'（さじ）| 'riceball'（おにぎり）
function attachEating(ch, { kind = 'chopsticks', bowl = true, bowlColor = 0xf4f1ea, food = 0xfdfbf4 } = {}) {
  const { arms } = ch.userData;
  const props = [];
  const rFore = arms[1].userData.fore, lFore = arms[0].userData.fore;
  const rig = { reach: 0.33, bowl: null, food: null };
  if (kind === 'riceball') {
    // 手に持ったおにぎり（三角）。先が口に当たる
    const ball = new THREE.Group();
    const tri = mesh(blobSphere(0.075, 5), mat(0xfdfbf4, { roughness: 0.85 }));
    tri.scale.set(1, 1.15, 0.7); ball.add(tri);
    const nori = mesh(roundBox(0.09, 0.05, 0.11, 0.02), mat(0x1f2a22)); nori.position.y = -0.06; ball.add(nori);
    ball.position.set(0, -0.31, 0.03);
    rFore.add(ball); props.push(ball);
    rig.reach = 0.36; rig.food = ball; rig.consume = true;
  } else {
    // 箸（またはさじ）は前腕の向きのまま手から先へのび、先にひと口のご飯
    const tool = new THREE.Group();
    if (kind === 'chopsticks') for (const x of [-0.008, 0.008]) { const c = mesh(roundBox(0.008, 0.16, 0.008, 0.003), mat(0xd9c39a, { roughness: 0.5 })); c.position.set(x, -0.08, 0); tool.add(c); }
    else { const sp = mesh(roundBox(0.018, 0.14, 0.008, 0.003), mat(0xd8d2c6, { metalness: 0.5 })); sp.position.y = -0.07; tool.add(sp); const b = mesh(sphere(0.022, 10, 8), mat(0xd8d2c6, { metalness: 0.5 })); b.scale.set(1, 1.3, 0.4); b.position.y = -0.15; tool.add(b); }
    tool.position.set(0, -0.24, 0.0);
    rFore.add(tool); props.push(tool);
    const bite = mesh(blobSphere(0.03, 7), mat(food, { roughness: 0.8 }));
    bite.position.y = -0.165; tool.add(bite);
    rig.food = bite;
    rig.reach = 0.42;
  }
  if (bowl) {
    const bw = mesh(smoothLathe([[0.001, 0], [0.06, 0], [0.1, 0.06], [0.11, 0.09], [0.001, 0.02]], 24, 6, 'eatbowl'), mat(bowlColor, { roughness: 0.3 }));
    const rice = mesh(blobSphere(0.085, 9), mat(food, { roughness: 0.8 })); rice.scale.y = 0.5; rice.position.y = 0.08; bw.add(rice);
    bw.position.set(0, -0.3, 0.04);
    lFore.add(bw); props.push(bw);
    rig.bowl = bw;
  }
  ch.userData.eatRig = rig;
  const a = ch.userData.anim; a.pose = 'eat'; a.eatT = 0;
  // 食べるときは本を持たない
  const books = []; ch.traverse((o) => { if (o.userData.isBook && o.visible) { o.visible = false; books.push(o); } });
  props.dispose = () => { for (const o of props) o.parent && o.parent.remove(o); for (const b of books) b.visible = true; ch.userData.eatRig = null; if (ch.userData.anim.pose === 'eat') ch.userData.anim.pose = null; };
  return props;
}


export {
  addFace,
  buildCharacter,
  animateCharacter,
  startEmote,
  reachTo,
  attachEating,
};
