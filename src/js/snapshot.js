// 3Dの絵を画像にする（クイズの場面・王の食事のおかず）。ゲームと同じ人物や建物を使い、小さな舞台を作って撮る
import * as THREE from '../lib/three.module.min.js';
import { mat, mesh, roundBox, cylinder, sphere, smoothLathe, blobSphere, TEX, texMat } from './geo.js';
import { buildCharacter, animateCharacter, attachEating } from './character.js';
import { lookFor, NPC_LOOKS } from './data.js';
import { buildServant } from './servants.js';
import { dish, table } from './meals.js';
import { World } from './world.js';

let R = null;
const cache = new Map();
function renderer() {
  if (R) return R;
  const canvas = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
  R.setPixelRatio(1);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  return R;
}
function stage(bg = 0xfff8e6, ground = 0xeadcc8) {
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(bg);
  sc.add(new THREE.HemisphereLight(0xfbf0de, 0xc4ab88, 1.6));
  const sun = new THREE.DirectionalLight(0xffe6c4, 2.2);
  sun.position.set(4, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  sun.shadow.bias = -0.0005;
  sc.add(sun);
  if (ground !== null) {
    const g = mesh(new THREE.CircleGeometry(30, 48), mat(ground, { roughness: 1 }), { cast: false });
    g.rotation.x = -Math.PI / 2; g.receiveShadow = true;
    sc.add(g);
  }
  return sc;
}
// 動く絵（クリップ）用：場面の中で動くものの一覧と、撮る枚数
let CUR = { chars: [], fns: [] };
let FRAMES = 1;
function poseAt(c, t) {
  const a = c.ch.userData.anim, ph = Math.sin(t * Math.PI * 2);
  a.bow = 0; a.cheer = 0; a.raise = 0; a.wave = 0; a.talk = 0; a.pose = null; a.poseW = 0;
  const pulse = 0.5 - 0.5 * Math.cos(t * Math.PI * 2); // 0→1→0
  switch (c.pose) {
    case 'bow': a.bow = FRAMES > 1 ? pulse : 1; break;
    case 'cheer': a.cheer = FRAMES > 1 ? 0.4 + 0.6 * pulse : 0.6; break;
    case 'raise': a.raise = FRAMES > 1 ? pulse : 1; break;
    case 'wave': a.wave = 1; break;
    case 'talk': a.talk = 1; break;
    case 'hold': case 'eat': case 'read': case 'crouch': case 'pulse': case 'offer': case 'hoe': case 'weave': a.pose = c.pose; a.poseW = 1; break;
    default: break;
  }
  a.t = t * Math.PI * 2 / 2.0 * 2 + (c.seed || 0);
  // 食べる：さじを口へ運び（ひじを曲げる）、もぐもぐかんで、また下ろす
  a.eatChewT = t;
  if (c.pose === 'eat') a.eatK = FRAMES > 1 ? (t < 0.35 ? 0.5 - 0.5 * Math.cos(t / 0.35 * Math.PI) : t < 0.75 ? 1 : 0.5 + 0.5 * Math.cos((t - 0.75) / 0.25 * Math.PI)) : 1;
  if (c.pose === 'talk' || c.talk) a.talk = 1;
  animateCharacter(c.ch, 0, 0);
}
function shot(sc, camPos, look, w = 640, h = 320, fov = 32) {
  if (FRAMES > 1) {
    const out = [];
    for (let i = 0; i < FRAMES; i++) {
      const t = i / FRAMES;
      for (const c of CUR.chars) poseAt(c, t);
      for (const f of CUR.fns) f(t);
      out.push(shot1(sc, camPos, look, w, h, fov));
    }
    return out;
  }
  for (const c of CUR.chars) poseAt(c, 0.25);
  for (const f of CUR.fns) f(0);
  return shot1(sc, camPos, look, w, h, fov);
}
function shot1(sc, camPos, look, w = 640, h = 320, fov = 32) {
  const r = renderer();
  r.setSize(w, h, false);
  const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 200);
  cam.position.set(...camPos);
  cam.lookAt(...look);
  sc.traverse((o) => { if (o.isMesh) { o.castShadow = o.castShadow ?? true; o.receiveShadow = true; } });
  r.render(sc, cam);
  return r.domElement.toDataURL('image/png');
}
// 人物（pose: 'bow' お辞儀 | 'raise' 手を挙げる | 'cheer' | null）
function person(role, x, z, ry = 0, pose = null, cls = null, gen = '') {
  const look = cls ? lookFor(cls, gen) : NPC_LOOKS[role];
  const ch = buildCharacter(look);
  ch.position.set(x, 0, z);
  ch.rotation.y = ry;
  CUR.chars.push({ ch, pose, seed: CUR.chars.length * 0.37 });
  return ch;
}
// 宮女（王宮の使用人のモデル）。clip: 'basic' 立つ | 'bow' お辞儀、from〜to: その場面の何秒目から何秒目まで
function maid(x, z, ry, clip = 'basic', from = 0, to = 0) {
  const ch = buildServant('courtlady'), M = ch.userData.servantModel, P = ch.userData.servant;
  ch.position.set(x, 0, z); ch.rotation.y = ry;
  const at = (t) => { P.act = null; P.react = clip === 'basic' ? null : clip; ch.userData.anim.t = t * Math.PI; M.pose(ch, clip === 'basic' ? 0 : from + (to - from) * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)), 0); };
  CUR.fns.push((t) => at(FRAMES > 1 ? t : 0.5));
  return ch;
}
// 腕の節を、手が to（体の真ん中から見た位置）に届くように曲げる
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _r = new THREE.Quaternion(), _w = new THREE.Quaternion();
function reach(ch, side, to) {
  const N = ch.userData.servant.nodes, hand = N['Hand_' + side];
  ch.updateMatrixWorld(true);
  N.Body_Pivot.localToWorld(_t.copy(to));
  for (let k = 0; k < 10; k++) for (let i = 6; i >= 0; i--) {
    const j = N[`Arm_${side}_${i}`];
    j.worldToLocal(_a.setFromMatrixPosition(hand.matrixWorld)).normalize(); j.worldToLocal(_b.copy(_t)).normalize();
    j.quaternion.multiply(_r.setFromUnitVectors(_a, _b).slerp(_w.identity(), 0.6));
    j.updateMatrixWorld(true);
  }
}
// 気味：宮女が、左手の器からさじで少しすくって、王より先に味をみる
function taster(x, z, ry) {
  const ch = maid(x, z, ry), body = ch.userData.servant.nodes.Body_Pivot, head = ch.userData.servant.nodes.Head_Pivot;
  const brass = mat(0xd7b25a, { metalness: 0.5 }), bowl = mesh(smoothLathe([[0.001, 0], [0.06, 0], [0.1, 0.05], [0.115, 0.1], [0.1, 0.1], [0.085, 0.055], [0.001, 0.045]], 24, 6, 'tbowl'), brass), soup = mesh(cylinder(0.095, 0.095, 0.01, 20), mat(0xd9a066));
  soup.position.y = 0.08; bowl.add(soup);
  const sp = new THREE.Group(), stem = mesh(cylinder(0.01, 0.01, 0.2, 8), brass), cup = mesh(sphere(0.035, 14, 10), brass);
  stem.rotation.x = Math.PI / 2; stem.position.z = -0.1; cup.scale.set(1, 0.4, 1.3); sp.add(stem, cup); body.add(bowl, sp);
  const low = new THREE.Vector3(-0.02, 0.33, 0.42), high = new THREE.Vector3(-0.02, 0.585, 0.43), tip = new THREE.Vector3(), hand = new THREE.Vector3();
  CUR.fns.push((t) => {
    const k = FRAMES > 1 ? Math.min(1, Math.max(0, 1.5 - Math.abs(t - 0.5) * 5)) : 1, e = k * k * (3 - 2 * k);
    bowl.position.set(0.06, 0.22, 0.42);
    tip.lerpVectors(low, high, e); hand.copy(tip).add(_a.set(-0.19, -0.03 - 0.02 * e, 0.06));
    sp.position.copy(tip); sp.rotation.set(0, Math.atan2(tip.x - hand.x, tip.z - hand.z), 0);
    head.rotation.x += 0.1 * (1 - e);
    reach(ch, 'L', _b.set(0.17, 0.24, 0.42).clone()); reach(ch, 'R', hand.clone());
  });
  return ch;
}
// 手に持つ物
function inHand(ch, obj, arm = 1) { obj.position.set(0, -0.28, 0.05); const A = ch.userData.arms[arm]; (A.userData.fore || A).add(obj); return obj; }
function spoon() { const g = new THREE.Group(); const s1 = mesh(roundBox(0.02, 0.2, 0.02, 0.005), mat(0xd8d2c6, { metalness: 0.5 })); g.add(s1); const b = mesh(sphere(0.03, 10, 8), mat(0xd8d2c6, { metalness: 0.5 })); b.scale.set(1, 0.4, 1.3); b.position.y = -0.11; g.add(b); return g; }
let W = null;
function world() { if (!W) W = new World(); return W; }
function hall(w = 8, d = 4, palace = true) { return world().hanok({ w, d, colH: 2.6, roofH: 1.9, palace, base: 0.6 }); }
function rankStone(x, z) { const s = mesh(roundBox(0.32, 0.55, 0.22, 0.05), mat(0xd8d2c6)); s.position.set(x, 0.27, z); return s; }
function book(w = 0.5, d = 0.7, h = 0.06, c = 0xc8b08a) {
  const g = new THREE.Group();
  const b = mesh(roundBox(w, h, d, 0.01), mat(c, { roughness: 0.8 })); b.position.y = h / 2; g.add(b);
  const p = mesh(roundBox(w - 0.03, h * 0.8, d - 0.03, 0.005), mat(0xfaf6ea)); p.position.set(0.012, h / 2, 0); g.add(p);
  for (let i = 0; i < 4; i++) { const st = mesh(roundBox(0.012, h * 1.05, 0.012, 0.002), mat(0x7a1f1f)); st.position.set(-w / 2 + 0.03, h / 2, -d / 2 + (d * (i + 1)) / 5); g.add(st); }
  return g;
}
function openBook() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const pg = mesh(roundBox(0.6, 0.03, 0.8, 0.01), mat(0xfffaf0)); pg.position.set(s * 0.31, 0.03, 0); pg.rotation.z = -s * 0.08; g.add(pg);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { const ch = mesh(roundBox(0.07, 0.01, 0.07, 0.01), mat(0x2a2522)); ch.position.set(s * (0.13 + c * 0.12), 0.055 + (s > 0 ? -c : c) * 0.002 * 0, -0.27 + r * 0.17); g.add(ch); }
  }
  const cover = mesh(roundBox(1.28, 0.02, 0.86, 0.01), mat(0xc8b08a)); cover.position.y = 0.005; g.add(cover);
  return g;
}
function brush(len = 0.9) {
  const g = new THREE.Group();
  const st = mesh(cylinder(0.025, 0.025, len, 12), mat(0x9a6a4a)); st.position.y = len / 2; g.add(st);
  const tip = mesh(new THREE.ConeGeometry(0.04, 0.16, 12), mat(0x2a2522)); tip.rotation.x = Math.PI; tip.position.y = -0.06; g.add(tip);
  return g;
}
function coin(r = 0.22) {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); shape.absarc(0, 0, r, 0, Math.PI * 2);
  const hole = new THREE.Path(); const q = r * 0.28; hole.moveTo(-q, -q); hole.lineTo(q, -q); hole.lineTo(q, q); hole.lineTo(-q, q); hole.lineTo(-q, -q);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 32 });
  const m = mesh(geo, mat(0xc99a3f, { metalness: 0.6, roughness: 0.35 }));
  g.add(m);
  return g;
}
function stall(x, z, color = 0xffb7c1, goodsColor = 0x9ccc72) {
  const g = new THREE.Group();
  const top = mesh(roundBox(2.2, 0.15, 1.1, 0.05), mat(0x9a6a4a)); top.position.y = 0.8; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = mesh(cylinder(0.05, 0.06, 2.2, 10), mat(0x6e4a33)); p.position.set(sx * 1.05, 1.1, sz * 0.5); g.add(p); }
  const roof = mesh(roundBox(2.6, 0.06, 1.5, 0.03), mat(color)); roof.position.y = 2.2; roof.rotation.x = 0.12; g.add(roof);
  for (let i = 0; i < 4; i++) { const f = mesh(blobSphere(0.18, i + 3), mat(goodsColor)); f.position.set(-0.7 + i * 0.45, 1.0, 0); g.add(f); }
  g.position.set(x, 0, z);
  return g;
}
function bubble(color) {
  const g = new THREE.Group();
  const b = mesh(roundBox(0.9, 0.55, 0.08, 0.2), mat(0xffffff)); g.add(b);
  const tail = mesh(new THREE.ConeGeometry(0.08, 0.2, 4), mat(0xffffff)); tail.rotation.z = Math.PI; tail.position.set(-0.2, -0.33, 0); g.add(tail);
  for (let i = 0; i < 3; i++) { const l = mesh(roundBox(0.6, 0.05, 0.02, 0.02), mat(color)); l.position.set(0, 0.15 - i * 0.15, 0.05); g.add(l); }
  return g;
}
function hangul(ch) {
  const s = new THREE.Shape();
  const box = (x0, y0, x1, y1) => { const p = new THREE.Shape(); p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.lineTo(x0, y0); return p; };
  const parts = {
    g: [box(0, 0.85, 0.9, 1), box(0.75, 0, 0.9, 1)],
    n: [box(0, 0, 0.15, 1), box(0, 0, 0.9, 0.15)],
    m: [box(0, 0, 0.15, 1), box(0.75, 0, 0.9, 1), box(0, 0, 0.9, 0.15), box(0, 0.85, 0.9, 1)],
    s: [], o: [],
  }[ch];
  const g = new THREE.Group();
  const m = mat(0x5a4a42, { roughness: 0.5 });
  if (ch === 's') {
    for (const sd of [-1, 1]) { const b = mesh(roundBox(0.14, 1.1, 0.2, 0.05), m); b.position.set(0.45 + sd * 0.25, 0.5, 0); b.rotation.z = sd * 0.45; g.add(b); }
  } else if (ch === 'o') {
    const t = mesh(new THREE.TorusGeometry(0.4, 0.08, 16, 40), m); t.position.set(0.45, 0.5, 0); g.add(t);
  } else for (const p of parts) g.add(mesh(new THREE.ExtrudeGeometry(p, { depth: 0.2, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), m));
  return g;
}

// ---------- クイズの場面 ----------
const OFF = (cls) => ({ red: 'official', blue: 'official' });
const SCENES = {
  royal_1: [
    // 正殿の前で、左右2列に並んで礼をする官僚たち（朝会の儀式）
    () => { const sc = stage(0xc9dade, 0xd8d2c6); const h = hall(9, 4.5); h.position.set(0, 0, -6); sc.add(h);
      for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { sc.add(rankStone(sd * 1.6, -2.6 + i * 1.3)); sc.add(person(sd > 0 ? 'civil' : 'military', sd * 2.3, -2.6 + i * 1.3, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 'bow')); }
      const road = mesh(roundBox(1.4, 0.04, 9, 0.02), mat(0xc8c0b2)); road.position.set(0, 0.02, -1); sc.add(road);
      return shot(sc, [0, 6.2, 10], [0, 1.4, -2.8]); },
    () => { const sc = stage(0xc9dade, 0xd8d2c6); for (let i = 0; i < 5; i++) { sc.add(rankStone(-3.2 + i * 1.6, 0)); sc.add(person('official', -3.2 + i * 1.6, -0.75, 0, 'bow')); } return shot(sc, [0, 2.4, 5.2], [0, 0.6, -0.3]); },
    () => { const sc = stage(0xc9dade, 0xd8d2c6); const road = mesh(roundBox(1.2, 0.04, 9, 0.02), mat(0xc8c0b2)); road.position.y = 0.02; sc.add(road);
      for (let i = 0; i < 4; i++) { sc.add(person('official', -1.6, -2 + i * 1.3, Math.PI, 'bow')); const b = person('official', 1.6, -2 + i * 1.3, Math.PI, 'bow'); sc.add(b); }
      const k = person(null, 0, -4.2, 0, 'raise', 'royal', 'm'); sc.add(k);
      return shot(sc, [0, 4.2, 6.5], [0, 0.5, -1]); },
    // 3: 儀式のおわり：東に文官（赤・鶴）、西に武官（青・虎）がそろって正殿の王へおじぎ
    () => { const sc = stage(0xc9dade, 0xd8d2c6); const h = hall(9, 4.5); h.position.set(0, 0, -6.5); sc.add(h);
      const road = mesh(roundBox(1.4, 0.04, 9, 0.02), mat(0xc8c0b2)); road.position.set(0, 0.02, -1); sc.add(road);
      for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { sc.add(rankStone(sd * 1.3, -3.0 + i * 1.35)); sc.add(person(sd > 0 ? 'civil' : 'military', sd * 1.9, -2.7 + i * 1.35, Math.PI, 'bow')); }
      return shot(sc, [0, 4.4, 6.6], [0, 0.8, -1.8]); },
  ],
  royal_2: [
    () => { const sc = stage(); const t = table('royal'); sc.add(t); const y = t.userData.top; [['rice', -0.2, 0.25], ['soup', 0.2, 0.25], ['kimchi', -0.35, -0.2], ['fish', 0, -0.3], ['namul', 0.35, -0.15], ['jeon', 0.1, 0.0]].forEach(([k, x, z]) => { const d = dish(k, 'brass'); d.position.set(x, y, z); t.add(d); }); { const k = person(null, 0, -1.2, 0, 'eat', 'royal', 'm'); attachEating(k, { kind: 'spoon', bowl: false }); sc.add(k); } return shot(sc, [0, 2.3, 2.6], [0, 0.6, -0.3]); },
    () => { const sc = stage(); const t = table('royal'); sc.add(t); const y = t.userData.top; const kinds = ['fish', 'namul', 'jjim', 'jeon', 'jeotgal', 'meat', 'sprouts', 'kimchi', 'egg', 'stirfry', 'raw', 'gim'];
      kinds.forEach((k, i) => { const a = (i / kinds.length) * Math.PI * 2; const r = i % 2 ? 0.48 : 0.3; const d = dish(k, 'brass'); d.position.set(Math.cos(a) * r, y, Math.sin(a) * r); t.add(d); });
      const rc = dish('rice', 'brass'); rc.position.set(0, y, 0); t.add(rc); sc.add(maid(-1.3, -0.35, Math.PI / 2, 'bow', 0.1, 0.9)); return shot(sc, [0, 2.2, 1.9], [-0.2, 0.4, 0]); },
    () => { const sc = stage(); const t = table('royal'); t.position.x = 0.6; sc.add(t); const y = t.userData.top; ['soup', 'kimchi', 'fish'].forEach((k, i) => { const d = dish(k, 'brass'); d.position.set(-0.3 + i * 0.3, y, 0); t.add(d); });
      sc.add(taster(-0.75, 0.1, 0.75)); return shot(sc, [0.1, 1.6, 3.2], [0, 0.8, 0]); },
  ],
  yangban_1: [
    () => { const sc = stage(); const tb = table('doksang'); tb.scale.setScalar(1.6); sc.add(tb); const ob = openBook(); ob.position.y = 0.72; ob.scale.setScalar(0.6); sc.add(ob); const br = brush(0.6); br.position.set(0.55, 0.78, 0.1); br.rotation.z = 0.5; sc.add(br); animFn((t) => { br.position.set(0.35 + Math.sin(t * Math.PI * 2) * 0.12, 0.8 + Math.abs(Math.cos(t * Math.PI * 4)) * 0.04, -0.1 + t * 0.3); }); return shot(sc, [0, 2.0, 1.6], [0, 0.6, 0]); },
    () => { const sc = stage(); const cols = [0xc8b08a, 0xa7d9e6, 0xe8c9a0, 0xbee5c8, 0xc8b08a]; cols.forEach((c, i) => { const b = book(0.55, 0.75, 0.07, c); b.position.set(i * 0.01, i * 0.075, 0); b.rotation.y = i * 0.06; sc.add(b); }); const ob = openBook(); ob.position.set(1.0, 0, 0.2); ob.scale.setScalar(0.5); sc.add(ob); { const st = person('child', 1.0, -0.6, 0, 'read'); const bk = openBook(); bk.scale.setScalar(0.25); bk.rotation.x = -0.6; bk.position.set(0, 0.62, 0.42); st.userData.body.add(bk); sc.add(st); } return shot(sc, [0.6, 1.5, 3.0], [0.5, 0.6, 0]); },
    () => { const sc = stage(0xfff8e6, 0xe9d7b5); const teacher = person('teacher', 0, -1.6, 0, 'talk'); sc.add(teacher); const tt = table('doksang'); tt.position.set(0, 0, -0.9); sc.add(tt);
      for (let i = 0; i < 3; i++) { const t = table('doksang'); t.scale.setScalar(0.8); t.position.set(-1.6 + i * 1.6, 0, 0.6); sc.add(t); const b = openBook(); b.scale.setScalar(0.35); b.position.set(-1.6 + i * 1.6, 0.38, 0.6); sc.add(b); sc.add(person('child', -1.6 + i * 1.6, 1.3, Math.PI, i === 1 ? 'raise' : null)); }
      return shot(sc, [0, 3.0, 4.6], [0, 0.6, -0.3]); },
  ],
  yangban_2: [
    () => { const sc = stage(); const paper = mesh(roundBox(0.7, 0.01, 0.9, 0.005), mat(0xfffaf0)); paper.position.set(-1.0, 0.01, 0); sc.add(paper); const br = brush(0.8); br.position.set(-0.9, 0.35, 0.1); br.rotation.set(0.2, 0, 0.1); sc.add(br); animFn((t) => { br.position.set(-1.1 + Math.sin(t * Math.PI * 2) * 0.15, 0.32 + Math.abs(Math.sin(t * Math.PI * 6)) * 0.05, -0.2 + t * 0.4); });
      const ink = mesh(roundBox(0.12, 0.08, 0.5, 0.02), mat(0x2a2522)); ink.position.set(0.25, 0.04, 0); sc.add(ink); const stone = mesh(roundBox(0.5, 0.1, 0.7, 0.05), mat(0x5d5650)); stone.position.set(0.8, 0.05, 0); sc.add(stone); const well = mesh(roundBox(0.32, 0.03, 0.25, 0.04), mat(0x1a1716)); well.position.set(0.8, 0.105, -0.15); sc.add(well);
      const fan = mesh(new THREE.CircleGeometry(0.55, 24, 0.3, 1.6), mat(0xd94e5a, { side: THREE.DoubleSide })); fan.position.set(1.45, 0.03, 0.15); fan.rotation.x = -Math.PI / 2; fan.rotation.z = 0.4; sc.add(fan); return shot(sc, [0.3, 1.9, 2.4], [0.3, 0.1, 0]); },
    () => { const sc = stage(0xc9dade, 0xd8d2c6); const h = hall(9, 4.5); h.position.set(0, 0, -5); sc.add(h); for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { sc.add(person(null, -2.4 + i * 1.6, -0.6 + r * 1.6, Math.PI, 'read', 'yangban', 'm')); const p = mesh(roundBox(0.5, 0.01, 0.35, 0.005), mat(0xfffaf0)); p.position.set(-2.4 + i * 1.6, 0.01, -1.1 + r * 1.6); sc.add(p); } return shot(sc, [0, 3.6, 6.5], [0, 0.8, -1.5]); },
    () => { const sc = stage(); const board = mesh(roundBox(4.2, 2.4, 0.1, 0.05), mat(0xfffaf0)); board.position.set(0, 1.5, -0.5); sc.add(board); for (let s = -1; s <= 1; s += 2) { const p = mesh(cylinder(0.06, 0.06, 2.8, 10), mat(0x6e4a33)); p.position.set(s * 2.2, 1.4, -0.5); sc.add(p); }
      for (let i = 0; i < 33; i++) { const n = mesh(roundBox(0.1, 0.5, 0.02, 0.01), mat(0x2a2522)); n.position.set(-1.9 + (i % 11) * 0.38, 2.3 - Math.floor(i / 11) * 0.7, -0.44); sc.add(n); }
      sc.add(person(null, -1.2, 1.0, Math.PI * 0.95, 'cheer', 'yangban', 'm')); sc.add(person(null, 1.0, 1.2, Math.PI * 1.05, null, 'yangban', 'f')); return shot(sc, [0, 2.0, 5.5], [0, 1.2, 0]); },
  ],
  jungin_1: [
    () => { const sc = stage(); for (let i = 0; i < 5; i++) { const b = book(0.4, 0.6, 0.1, i % 2 ? 0xb9a07a : 0xc8b08a); b.rotation.z = Math.PI / 2; b.position.set(-0.6 + i * 0.13, 0.3, 0); sc.add(b); }
      for (let i = 0; i < 3; i++) { const t = mesh(smoothLathe([[0.001, 0], [0.3, 0], [0.42, 0.08], [0.44, 0.1], [0.001, 0.04]], 24, 8, 'tray'), mat(0xc8a46e)); t.position.set(0.8 + i * 0.25, 0, 0.6 - i * 0.5); sc.add(t); for (let k = 0; k < 4; k++) { const h = mesh(blobSphere(0.08, k + i), mat(0x7fbf6a)); h.position.set(0.8 + i * 0.25 + Math.cos(k) * 0.15, 0.08, 0.6 - i * 0.5 + Math.sin(k) * 0.15); sc.add(h); } }
      sc.add(person('doctor', 1.3, -0.5, 0.2, 'crouch')); return shot(sc, [0.3, 1.7, 3.4], [0.4, 0.5, 0]); },
    () => { const sc = stage(0xfff8e6, 0xe9d7b5); { const dr = person('doctor', -0.6, 0, 0.3, 'read'); const b = book(0.3, 0.4, 0.05, 0xb9a07a); b.position.set(0, 0.6, 0.44); b.rotation.x = -0.6; dr.userData.body.add(b); sc.add(dr); } const tb = table('doksang'); tb.position.set(0.9, 0, 0.2); sc.add(tb); for (let i = 0; i < 3; i++) { const bk = book(0.35, 0.5, 0.06); bk.position.set(0.9, 0.45 + i * 0.06, 0.2); bk.rotation.y = i * 0.2; sc.add(bk); } return shot(sc, [0.2, 1.6, 3.3], [0.2, 0.8, 0]); },
    () => { const sc = stage(); const ped = mesh(roundBox(1.2, 0.8, 0.8, 0.05), mat(0x9a6a4a)); ped.position.y = 0.4; sc.add(ped); const b = book(0.6, 0.8, 0.12, 0xb9a07a); b.position.set(0, 0.8, 0); b.rotation.y = 0.2; sc.add(b);
      const medal = mesh(cylinder(0.22, 0.22, 0.05, 32), mat(0xf0c040, { metalness: 0.6, roughness: 0.3 })); medal.rotation.x = Math.PI / 2; medal.position.set(0.9, 1.25, 0); sc.add(medal); const rib = mesh(roundBox(0.18, 0.5, 0.02, 0.01), mat(0xd94e5a)); rib.position.set(0.9, 0.85, 0); sc.add(rib);
      const globe = new THREE.Group(); const gs = mesh(sphere(0.38, 32, 20), mat(0x7eb6ff, { roughness: 0.4 })); globe.add(gs); for (let k = 0; k < 4; k++) { const land = mesh(blobSphere(0.12, k + 2), mat(0x7fbf6a)); land.position.setFromSphericalCoords(0.36, 1.1 + k * 0.3, k * 1.6); globe.add(land); } globe.position.set(-1.0, 0.95, 0); sc.add(globe); animFn((t) => { globe.rotation.y = t * Math.PI * 2; }); const st = mesh(cylinder(0.05, 0.2, 0.55, 12), mat(0x6e4a33)); st.position.set(-1.0, 0.28, 0); sc.add(st);
      return shot(sc, [0, 1.5, 3.4], [0, 0.85, 0]); },
  ],
  jungin_2: [
    () => { const sc = stage(0xc9dade, 0xe9d7b5); const h = hall(8, 4, false); h.position.set(0, 0, -4.5); sc.add(h); sc.add(person('interp', -0.8, 0, Math.PI / 2 - 0.4, 'talk')); sc.add(person('merchant', 0.8, 0, -Math.PI / 2 + 0.4, 'wave')); const bb = bubble(0x7eb6ff); bb.position.set(-0.4, 2.2, 0); sc.add(bb); return shot(sc, [0, 2.6, 6.4], [0, 1.5, -1.2]); },
    () => { const sc = stage(); [0x7eb6ff, 0xd94e5a, 0x7fbf6a].forEach((c, i) => { sc.add(person(['interp', 'merchant', 'official'][i], -2 + i * 2, 0, 0, 'talk')); const bb = bubble(c); bb.position.set(-2 + i * 2 + 0.3, 2.3, 0); sc.add(bb); }); return shot(sc, [0, 1.9, 6], [0, 1.3, 0]); },
    () => { const sc = stage(); sc.add(person('doctor', -0.8, 0, 0.6, 'pulse')); sc.add(person('interp', 0.8, 0, -0.6, 'talk')); for (let k = 0; k < 4; k++) { const h = mesh(blobSphere(0.1, k), mat(0x7fbf6a)); h.position.set(-1.6 + Math.cos(k) * 0.2, 0.1, 0.4); sc.add(h); } const b = book(0.35, 0.5, 0.06); b.position.set(1.6, 0, 0.4); sc.add(b); return shot(sc, [0, 1.6, 4.2], [0, 1.0, 0]); },
  ],
  commoner_1: [
    () => { const sc = stage(); for (let i = 0; i < 9; i++) { const c = coin(0.2); const t = i / 8; c.position.set(-1.6 + 3.2 * t, 0.9 - Math.sin(t * Math.PI) * 0.5, 0); c.rotation.y = 0.3; sc.add(c); animFn((tt) => { c.rotation.y = 0.3 + Math.sin(tt * Math.PI * 2 + i * 0.6) * 0.5; }); } const rope = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 1.0, 0.02), new THREE.Vector3(0, 0.38, 0.02), new THREE.Vector3(1.8, 1.0, 0.02)]), 32, 0.015, 6), mat(0xc8a46e)); sc.add(rope); return shot(sc, [0, 0.9, 3.6], [0, 0.65, 0]); },
    () => { const sc = stage(0xc9dade, 0xe9d7b5); sc.add(stall(0.8, -0.6)); sc.add(person('merchant', 0.8, -1.4, 0, 'bow')); sc.add(person('villager', -0.9, 0.4, 2.4, 'offer')); const pouch = mesh(blobSphere(0.16, 4), mat(0xc8a46e)); pouch.position.set(-0.6, 0.9, 0.0); sc.add(pouch); return shot(sc, [-0.2, 2.0, 4.4], [0, 0.9, -0.4]); },
    () => { const sc = stage(0xc9dade, 0xe9d7b5); [[-2.6, 0xffb7c1, 0x9ccc72], [0, 0xa7d9e6, 0xf08a3c], [2.6, 0xcdb7f6, 0xe8cf6a]].forEach(([x, c, g]) => sc.add(stall(x, -1.2, c, g))); [['merchant', -2.6, -2.0, 0], ['merchant', 2.6, -2.0, 0], ['villager', -1.3, 0.6, 2.8, 'offer'], ['farmer', 1.1, 0.8, -2.6, 'wave'], ['child', 0.2, 1.4, 3.1, 'cheer']].forEach(([r, x, z, ry, ps]) => sc.add(person(r, x, z, ry, ps))); return shot(sc, [0, 3.2, 6.6], [0, 0.8, -0.8]); },
  ],
  commoner_2: [
    () => { const sc = stage(0xc9dade, 0xd8d2c6); const h = hall(9, 4.5); h.position.set(0, 0, -3.5); sc.add(h); sc.add(person(null, 0, 0, 0, 'raise', 'royal', 'm')); sc.add(person('official', -1.6, 1.2, Math.PI - 0.4, 'bow')); sc.add(person('official', 1.6, 1.2, Math.PI + 0.4, 'bow')); return shot(sc, [0, 2.6, 6.2], [0, 1.2, -0.5]); },
    () => { const sc = stage(0xc9dade, 0xe9d7b5); const wall = mesh(roundBox(4, 2.4, 0.3, 0.08), texMat(TEX.plaster, 0xffffff)); wall.position.set(0, 1.2, -1); sc.add(wall); const pap = mesh(roundBox(1.4, 1.0, 0.02, 0.01), mat(0xfffaf0)); pap.position.set(0, 1.5, -0.84); sc.add(pap); for (let i = 0; i < 5; i++) { const l = mesh(roundBox(0.06, 0.7, 0.01, 0.005), mat(0x2a2522)); l.position.set(0.45 - i * 0.22, 1.5, -0.82); sc.add(l); }
      [['villager', -1.1, 0.3, Math.PI, null], ['farmer', 0.2, 0.6, Math.PI, 'talk'], ['child', 1.2, 0.3, Math.PI, 'raise']].forEach(([r, x, z, ry, ps]) => sc.add(person(r, x, z, ry, ps))); return shot(sc, [0, 1.9, 4.4], [0, 1.2, -0.4]); },
    () => { const sc = stage(); ['g', 'n', 'm', 's', 'o'].forEach((c, i) => { const h = hangul(c); h.position.set(-3 + i * 1.25, 0.1, 0); sc.add(h); animFn((t) => { h.position.y = 0.1 + Math.max(0, Math.sin(t * Math.PI * 2 - i * 0.9)) * 0.35; }); }); return shot(sc, [0, 1.6, 5.4], [0, 0.55, 0]); },
  ],
};
function quizImage(missionId, qi) {
  const key = `${missionId}:${qi}`;
  if (cache.has(key)) return cache.get(key);
  const f = SCENES[missionId] && SCENES[missionId][qi];
  if (!f) return '';
  let url = '';
  CUR = { chars: [], fns: [] }; FRAMES = 1;
  try { url = f(); } catch (e) { console.warn(e); }
  cache.set(key, url);
  return url;
}
// 正解したあとに、その場面が本当に動いているところ（数枚の絵を順に出す）
function quizClip(missionId, qi, frames = 12) {
  const key = `${missionId}:${qi}:clip`;
  if (cache.has(key)) return cache.get(key);
  const f = SCENES[missionId] && SCENES[missionId][qi];
  if (!f) return [];
  let urls = [];
  CUR = { chars: [], fns: [] }; FRAMES = frames;
  try { urls = f(true); } catch (e) { console.warn(e); urls = []; }
  FRAMES = 1;
  cache.set(key, urls);
  return urls;
}
function animFn(fn) { CUR.fns.push(fn); }

// 王の水剌床のおかず（ミッション用）。kind の一覧は水剌床のおかずの順
const ROYAL_DISHES = ['fish', 'namul', 'jjim', 'jeon', 'jeotgal', 'meat', 'sprouts', 'kimchi', 'egg', 'tofu', 'stirfry', 'raw', 'gim', 'vinegar', 'fried', 'pickle'];
function dishImage(i) {
  const key = `dish:${i}`;
  if (cache.has(key)) return cache.get(key);
  CUR = { chars: [], fns: [] };
  const sc = stage(0xfff8e6, null);
  const d = dish(ROYAL_DISHES[i] || 'kimchi', 'brass');
  d.scale.setScalar(4);
  sc.add(d);
  const url = shot(sc, [0, 1.3, 1.3], [0, 0.15, 0], 160, 128, 30);
  cache.set(key, url);
  return url;
}
// お膳に並んだおかず（選んだ番号の集まり）
function royalTableImage(list) {
  const key = `rt:${[...list].sort((a, b) => a - b).join(',')}`;
  if (cache.has(key)) return cache.get(key);
  CUR = { chars: [], fns: [] };
  const sc = stage(0xfff8e6, 0xeadcc8);
  const t = table('royal');
  t.scale.setScalar(1.6);
  sc.add(t);
  const y = t.userData.top;
  const rc = dish('rice', 'brass'); rc.position.set(-0.12, y, 0.3); t.add(rc);
  const sp = dish('soup', 'brass'); sp.position.set(0.14, y, 0.3); t.add(sp);
  const arr = [...list];
  arr.forEach((k, i) => {
    const ring = i < 6 ? 0 : 1, idx = ring ? i - 6 : i, n = ring ? Math.max(1, arr.length - 6) : Math.min(6, arr.length);
    const a = Math.PI * 1.08 + (idx + 0.5) * (Math.PI * 0.84 / n);
    const r = ring ? 0.6 : 0.36;
    const d = dish(ROYAL_DISHES[k] || 'kimchi', 'brass'); d.position.set(Math.cos(a) * r, y, Math.sin(a) * r * 0.95 + 0.05); t.add(d);
  });
  const url = shot(sc, [0, 3.3, 2.5], [0, 0.55, -0.1], 560, 240, 32);
  cache.set(key, url);
  return url;
}

// 人物の上半身の絵（ミッションの札に使う）
function portraitImage(role) {
  const key = `pt:${role}`;
  if (cache.has(key)) return cache.get(key);
  CUR = { chars: [], fns: [] }; FRAMES = 1;
  const sc = stage(0xfff8e6, null);
  sc.add(person(role, 0, 0, 0.25));
  const url = shot(sc, [0, 1.25, 2.6], [0, 0.95, 0], 96, 96, 30);
  cache.set(key, url);
  return url;
}


export {
  quizImage,
  quizClip,
  animFn,
  ROYAL_DISHES,
  dishImage,
  royalTableImage,
  portraitImage,
};
