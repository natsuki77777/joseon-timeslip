// 王女（王族・女性）の3Dモデル
// 形は Blender で作ったもの（princess-data.js）。ほかの人物と同じように扱えるよう、
// character.js の buildCharacter / animateCharacter から呼び出す。
import * as THREE from '../lib/three.module.min.js';
import { clay } from './clay.js';
import { META, BIN, IMG } from './princess-data.js';

// ---- 調整するところ ----
const WALK_CYCLE = 0.8;  // 2歩にかかる秒数。小さいほど速い（1.6 にすると半分の速さ）
const SIZE = 0.78;       // ほかの人物とそろえるための大きさ

const HIP = new THREE.Vector3(...META.nodes.Body_Pivot.rest[0]);
const SHOULDER = [0.205, 0.93, 0];
const ELBOW = 0.19;
const MOUTH = new THREE.Vector3(0, 0.153, 0.365);     // 首の付け根から見た口の位置
const CLASP = new THREE.Vector3(0.05, 0.63, 0.3);     // 前で合わせた手の位置
const PLAIN = 0xfbfaf6;                               // 寝巻きの色

// ---------------- データを読む ----------------
let LIB = null, BUF = null;
const textures = {};
for (const [name, b64] of Object.entries(IMG)) {
  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  img.onload = () => { tex.needsUpdate = true; };
  img.src = 'data:image/webp;base64,' + b64;
  // 色見本の画像は、となりの色とまざらないようにする
  if (name === 'palette') { tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; }
  textures[name] = tex;
}

function library() {
  if (LIB) return LIB;
  const raw = atob(BIN);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const buf = bytes.buffer;
  BUF = buf;
  LIB = {};
  for (const p of META.parts) if (!isProp(p.name)) LIB[p.name] = readPart(p);
  return LIB;
}
// 場面の道具（文机・お膳・布団）は、その場面になったときに読む
const isProp = (name) => /^p[A-Z]/.test(name);
function propPart(p) {
  library();
  if (!LIB[p.name]) LIB[p.name] = readPart(p);
  return LIB[p.name];
}

function readPart(p) {
  const buf = BUF;
  const pos = (at) => {
    const q = new Int16Array(buf, at, p.n * 3), out = new Float32Array(p.n * 3);
    for (let i = 0; i < out.length; i++) out[i] = q[i] * p.sc + p.mid[i % 3];
    return new THREE.BufferAttribute(out, 3);
  };
  const nor = (at) => new THREE.BufferAttribute(Float32Array.from(new Int8Array(buf, at, p.n * 3), (x) => x / 127), 3);
  const base = (at, nr) => {
    const g = new THREE.BufferGeometry();
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, p.i, p.m), 1));
    g.setAttribute('position', pos(at));
    g.setAttribute('normal', nor(nr));
    if (p.img) g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(buf, p.uv, p.n * 2), (x) => (x / 65535) * p.ur[1] + p.ur[0]), 2));
    else {
      const col = new Float32Array(p.n * 3);
      let i = 0;
      for (const [n, r, gr, b] of p.col) for (let k = 0; k < n; k++) { col[i++] = r; col[i++] = gr; col[i++] = b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    return g;
  };
  const geo = base(p.p, p.nr);
  const names = Object.keys(p.keys).filter((k) => k !== 'rig');
  if (names.length) {
    geo.morphAttributes.position = names.map((k) => pos(p.keys[k][0]));
    // 頭は口のくぼみだけが動くので、陰影は元のまま（口のまわりをなめらかに見せる）
    if (p.name !== 'head') geo.morphAttributes.normal = names.map((k) => nor(p.keys[k][1]));
  }
  const part = { geo, names, img: p.img };
  if (p.keys.rig) part.rig = skinArm(base(...p.keys.rig));
  return part;
}

// 物を持つ・食べるなど、ひじを曲げて動かす腕。骨は 0=胴 1=上腕 2=前腕
function skinArm(g) {
  const p = g.attributes.position, n = p.count;
  const idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) {
    const fore = st(0.045, -0.045, p.getY(i) - (SHOULDER[1] - ELBOW));
    const body = (1 - fore) * st(0.185, 0.115, Math.abs(p.getX(i)));
    idx.set([0, 1, 2, 0], i * 4);
    w.set([body, 1 - fore - body, fore, 0], i * 4);
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
  return g;
}

const mats = new Map();
function material(name, img, night) {
  const white = night && ['skirt', 'jacket', 'sleeveR', 'sleeveL', 'goreum', 'shoes'].includes(name);
  const key = `${name}|${white}`;
  if (mats.has(key)) return mats.get(key);
  const shiny = /^(orn|crown|but|bead|ear|pSpoon|pTable$|pDesk$)/.test(name);
  const m = new THREE.MeshStandardMaterial({
    roughness: shiny ? 0.36 : /^(head|hand|neck)/.test(name) ? 0.62 : name === 'hair' ? 0.55 : 0.75,
    metalness: shiny ? 0.12 : 0,
  });
  if (white) m.color.set(PLAIN);
  else if (img) m.map = textures[img];
  else m.vertexColors = true;
  if (name === 'blush') { m.transparent = true; m.depthWrite = false; }
  if (['skirt', 'under', 'saek', 'mouthIn', 'pText', 'pPage', 'pLabel', 'pBook', 'pQuilt'].includes(name)) m.side = THREE.DoubleSide;
  clay(m, shiny ? 'metal' : /^(head|hand|neck|mouth|blush|eye|brow)/.test(name) ? 'skin' : /^(hair|p[A-Z])/.test(name) && name !== 'pQuilt' ? 'clay' : 'cloth');
  mats.set(key, m);
  return m;
}

// ---------------- 組み立て ----------------
function buildPrincess(look, reachTo) {
  const lib = library();
  const night = !look.hat;     // 寝巻きのときは、冠や耳飾りをはずす
  const root = new THREE.Group();
  const body = new THREE.Group();
  const s = look.height * SIZE;
  body.scale.setScalar(s);
  root.add(body);

  // 腰から上（腰を中心に傾く）。中の座標は body と同じ
  const waist = new THREE.Group();
  waist.position.copy(HIP);
  body.add(waist);
  const torso = new THREE.Group();
  torso.position.copy(HIP).negate();
  waist.add(torso);

  const node = (name, parent, off = null) => {
    const g = new THREE.Group();
    g.position.fromArray(META.nodes[name].rest[0]);
    if (off) g.position.add(off);
    parent.add(g);
    return g;
  };
  const head = node('Head_Pivot', torso, HIP);
  const swing = {};
  for (const [k, n] of [['crown', 'Swing_Crown_Pivot'], ['butR', 'Swing_Butterfly_R_Pivot'], ['butL', 'Swing_Butterfly_L_Pivot'], ['earR', 'Earring_Pivot_R'], ['earL', 'Earring_Pivot_L']]) swing[k] = node(n, head);
  for (const sd of ['R', 'L']) {
    // 垂れ玉は蝶の下の縁を支点に揺れる
    const g = new THREE.Group();
    g.position.set(0, -0.054, 0.021);
    swing['but' + sd].add(g);
    swing['bead' + sd] = g;
  }
  if (night) for (const g of Object.values(swing)) g.visible = false;

  const parts = {};
  const holders = { Princess_Root: body, Head_Pivot: head };
  for (const p of META.parts) {
    if (isProp(p.name)) continue;
    if (night && (p.name === 'orn' || p.name === 'saek')) continue;
    const L = lib[p.name];
    const m = new THREE.Mesh(L.geo, material(p.name, L.img, night));
    if (swing[p.name]) {
      swing[p.name].add(m);
      if (p.name.startsWith('bead')) m.position.copy(swing[p.name].position).negate();
    } else if (p.node === 'Body_Pivot') { m.position.copy(HIP); torso.add(m); } else holders[p.node].add(m);
    m.castShadow = !/^(eyes|brow|blush|mouth|under|saek|legs)/.test(p.name);
    m.receiveShadow = !/^(eyes|brow|blush|mouth)/.test(p.name);
    parts[p.name] = m;
  }

  // 動かせる腕（ふだんは隠しておき、手を使うときだけ、前で合わせた手と入れ替える）
  const arms = [], rigs = [];
  for (const [side, sd] of [[-1, 'R'], [1, 'L']]) {
    const still = new THREE.Bone(), pivot = new THREE.Bone(), fore = new THREE.Bone();
    pivot.position.set(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    fore.position.y = -ELBOW;
    pivot.add(fore);
    torso.add(still, pivot);
    pivot.userData.fore = fore;
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton([still, pivot, fore]);
    for (const part of ['sleeve', 'hand']) {
      const m = new THREE.SkinnedMesh(lib[part + sd].rig, parts[part + sd].material);
      m.position.copy(HIP);
      torso.add(m);
      m.updateMatrixWorld(true);
      m.bind(skeleton);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.visible = false;
      rigs.push(m);
    }
    arms.push(pivot);
  }
  // 前で手を合わせた形（動かせる腕の、始まりの形）
  const clasp = arms.map((a, i) => {
    const side = i ? 1 : -1;
    reachTo(a, new THREE.Vector3(side * CLASP.x, CLASP.y, CLASP.z), 0.25, side);
    return { q: a.quaternion.clone(), f: a.userData.fore.rotation.x };
  });

  // 足元のやわらかい丸影
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.45, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  root.add(blob);

  const anim = { t: Math.random() * 10, speed: 0, bow: 0, cheer: 0, raise: 0, wave: 0 };
  const princess = { waist, torso, swing, parts, rigs, clasp, blob, size: s, scene: null, armW: 0, phase: 0, last: null, vel: new THREE.Vector3(), ear: [0, 0, 0, 0], bead: [0, 0, 0, 0] };
  root.userData = { body, head, arms, feet: [new THREE.Object3D(), new THREE.Object3D()], legs: [], anim, scale: look.height, mouth: MOUTH, princess, eyeMesh: parts.eyes };
  return root;
}

// ---------------- 動き ----------------
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _qa = new THREE.Quaternion();

function weights(mesh, name, w) {
  if (!mesh) return;
  const names = LIB[name].names;
  for (let i = 0; i < names.length; i++) mesh.morphTargetInfluences[i] = w[names[i]] || 0;
}

// 体・顔・スカート・髪飾り。腕を決まった場所へのばす処理（ik）の前に呼ぶ
function posePrincess(ch, dt, sp) {
  const { body, head, arms, anim } = ch.userData, P = ch.userData.princess;
  // お辞儀のボタンの礼は、終わるか歩き出すと、もとの姿にもどる
  if (P.scene && P.scene.auto && (sp > 0.15 || P.scene.t >= sceneLength(P.scene.name))) stopScene(ch);
  if (P.scene) { poseScene(ch, dt); return; }
  head.position.fromArray(META.nodes.Head_Pivot.rest[0]).add(HIP);
  const walk = Math.min(1, sp);
  // 走るときは、歩く姿のまま、揺れる速さだけ2倍（走る速さ sp は 1.7）
  P.phase += dt * (Math.PI * 2 / WALK_CYCLE) * (sp > 1 ? 1 + (sp - 1) / 0.7 : Math.max(0.5, sp)) * (sp > 0.02 ? 1 : 0);
  const p = P.phase, sin = Math.sin(p), cos = Math.cos(p), cos2 = Math.cos(2 * p);

  // 手を使う動作のあいだは動かせる腕に、それ以外は前で合わせた手に
  const holding = arms.some((a) => a.userData.fore.children.some((o) => o.visible));
  const busy = anim.wave > 0.05 || holding || !!anim.pose || !!ch.userData.ik || !!ch.userData.eatRig || anim.raise > 0.05;
  if (dt > 0) P.armW = clamp(P.armW + (busy ? dt : -dt) * 5, 0, 1); else P.armW = busy ? 1 : 0;
  const free = 1 - P.armW;

  // 表情：うれしいとき・手を振るときは笑顔。とても喜ぶときは、体も笑顔のしぐさになる
  const joy = smooth(anim.cheer, 0.35, 0.85);
  const smile = Math.max(clamp(anim.cheer * 3.5, 0, 1), clamp(anim.wave, 0, 1));
  const kneel = anim.kneel || 0;
  const talk = anim.talk || 0;

  // 体：generic の前かがみ（bodyX）は、スカートを立てたまま腰から上だけに使う
  const lean = body.rotation.x - (anim.bodyX == null ? sp * 0.06 : 0);
  body.position.set(0, 0, 0);          // 喜びのジャンプは、このあと animateCharacter が足す
  body.rotation.set(0, 0, 0);
  const L = META.pose.smile, lw = joy * free;
  const br = (i) => L.Body_Pivot[1][i] * lw;
  const hr = (i) => L.Head_Pivot[1][i] * lw;
  P.waist.position.set(
    HIP.x + 0.014 * cos * walk + (L.Body_Pivot[0][0] - HIP.x) * lw,
    HIP.y - 0.010 * cos2 * walk + (L.Body_Pivot[0][1] - HIP.y) * lw + Math.sin(anim.t * 1.3) * 0.004 * (1 - walk) - 0.16 * kneel,
    HIP.z,
  );
  const calm = ch.userData.ik ? 0 : 1;
  P.waist.rotation.set(
    lean + (0.012 - 0.012 * cos2) * walk + br(0),
    (-0.105 * sin * walk + br(1)) * calm,
    (-0.050 * cos * walk + br(2)) * calm,
  );
  // 大きな結い髪が床にめりこまないように、深いお辞儀は少し浅くする
  if (kneel > 0) { P.waist.rotation.x = Math.min(lean, 0.85 + 0.3 * (1 - kneel)); head.rotation.x *= 1 - 0.6 * kneel; }
  head.rotation.x += (0.045 + 0.014 * Math.cos(2 * p - 0.6)) * walk + hr(0);
  head.rotation.y = 0.072 * sin * walk + hr(1);
  head.rotation.z = head.rotation.z * 0.8 + 0.028 * cos * walk + hr(2);

  // 腕を上げるときは、大きな髪に当たらない高さまで
  arms[0].rotation.z = Math.max(-1.75, arms[0].rotation.z);
  arms[1].rotation.z = Math.min(1.75, arms[1].rotation.z);

  // 布と足
  const step = (q, k = 1 - kneel) => ({ walk_a: (0.5 + 0.5 * Math.sin(q)) * walk * k, walk_b: (0.5 - 0.5 * Math.sin(q)) * walk * k, walk_r: Math.max(0, Math.cos(q)) * walk * k, walk_l: Math.max(0, -Math.cos(q)) * walk * k, smile: lw, lap: kneel });
  const cloth = step(p - 0.55), leg = step(p);
  for (const n of ['skirt', 'saek', 'under', 'goreum']) weights(P.parts[n], n, cloth);
  for (const n of ['legs', 'shoes', 'sleeveR', 'sleeveL', 'handR', 'handL']) weights(P.parts[n], n, leg);
  P.parts.legs.visible = P.parts.shoes.visible = kneel < 0.35;

  // 顔
  const lying = ch.rotation.x < -1.2 ? 1 : 0;
  const blink = (anim.t * 0.37 + (anim.seed || (anim.seed = Math.random() * 10))) % 3.2 < 0.06 ? 1 : 0;
  const open = Math.max(talk * Math.abs(Math.sin(anim.t * 9 + Math.sin(anim.t * 3))), anim.chew || 0);
  const face = { smile };
  const shut = Math.max(blink, lying) * (1 - smile);
  weights(P.parts.eyes, 'eyes', { ...face, act_close: shut });
  weights(P.parts.brow, 'brow', face);
  weights(P.parts.blush, 'blush', face);
  const talking = Math.min(1, open) * 0.8 * (1 - joy);
  const mouth = { smile: smile * (1 - talking), surprised: talking };
  for (const n of ['mouth', 'mouthIn', 'head']) weights(P.parts[n], n, mouth);

  swingOrnaments(ch, dt, walk, p);
}

// 髪飾り・耳飾り：重さで下を向き、頭が動くと遅れて揺れる（振り子の計算）
function swingOrnaments(ch, dt, walk, p) {
  const { head } = ch.userData, P = ch.userData.princess;
  let fore = 0, side = 0;
  if (dt > 0) {
    ch.updateWorldMatrix(true, false);
    P.waist.updateWorldMatrix(true, false);
    head.updateWorldMatrix(true, false);
    head.localToWorld(_p.set(0, 0.3, 0.05));
    if (P.last) {
      _a.copy(_p).sub(P.last).divideScalar(dt);
      if (_a.length() < 12) {
        const ax = clamp((_a.x - P.vel.x) / dt, -14, 14), az = clamp((_a.z - P.vel.z) / dt, -14, 14);
        const c = Math.cos(ch.rotation.y), s = Math.sin(ch.rotation.y);
        side = ax * c - az * s;
        fore = ax * s + az * c;
      } else _a.set(0, 0, 0);
      P.vel.copy(_a);
    }
    P.last = (P.last || new THREE.Vector3()).copy(_p);
    for (const [st, hz, damp, len] of [[P.ear, 1.5, 0.17, 1.6], [P.bead, 2.1, 0.13, 0.9]]) {
      const om = Math.PI * 2 * hz, n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
      for (let i = 0; i < n; i++) {
        st[2] += (-om * om * st[0] - 2 * damp * om * st[2] + fore / len) * h; st[0] += st[2] * h;
        st[3] += (-om * om * st[1] - 2 * damp * om * st[3] - side / len) * h; st[1] += st[3] * h;
      }
      for (const i of [0, 1]) if (Math.abs(st[i]) > 0.35) { st[i] = Math.sign(st[i]) * 0.35; st[i + 2] = 0; }
    }
  }
  const tiltX = P.waist.rotation.x + head.rotation.x, tiltZ = P.waist.rotation.z + head.rotation.z;
  const S = P.swing;
  for (const [k, sd] of [['earR', -1], ['earL', 1]]) {
    // 耳飾りは、頬や髪に食い込まないように内側へは少ししか振れない
    const z = -tiltZ * 0.9 + P.ear[1] - 0.065 * Math.cos(p - 0.9) * walk;
    S[k].rotation.set(clamp(-tiltX * 0.9 + P.ear[0], -0.7, 0.3), 0, sd > 0 ? clamp(z, -0.1, 0.45) : clamp(z, -0.45, 0.1));
  }
  for (const k of ['beadR', 'beadL']) S[k].rotation.set(clamp(-tiltX * 0.6 + P.bead[0], -0.5, 0.03), 0, clamp(-tiltZ * 0.6 + P.bead[1] - 0.11 * Math.cos(p - 1) * walk, -0.35, 0.35));
  for (const k of ['butR', 'butL']) S[k].rotation.set(P.bead[0] * 0.22, 0, P.bead[1] * 0.22);
  S.crown.rotation.set(P.bead[0] * 0.4, 0, P.bead[1] * 0.4);
}

// 腕の形が決まったあとに呼ぶ：前で合わせた手 ⇔ 動かせる腕 をなめらかにつなぐ
function finishArms(ch) {
  const { arms } = ch.userData, P = ch.userData.princess, w = P.scene ? 0 : P.armW;
  const show = w > 0.01, e = w * w * (3 - 2 * w);
  for (const m of P.rigs) m.visible = show;
  for (const n of ['sleeveR', 'sleeveL', 'handR', 'handL']) P.parts[n].visible = !show;
  if (!show || w >= 1) return;
  arms.forEach((a, i) => {
    const c = P.clasp[i], fore = a.userData.fore;
    _qa.copy(a.quaternion);
    a.quaternion.copy(c.q).slerp(_qa, e);
    fore.rotation.x = c.f + (fore.rotation.x - c.f) * e;
  });
}

// ---------------- 場面（Blender で作った動作をそのまま再生する） ----------------
// munan=問安の礼、manner=平礼と大きな礼、read=読書、meal=食事、sleep=布団をしいて寝る
const FPS = 12;                                  // 記録は1秒に12こま。あいだはなめらかにつなぐ
const SLEEP = { asleep: 11.7, from: 13.1, to: 15.9 };  // sleep：眠る時刻と、そのあと息をくり返す区間（秒）
const SWINGS = { crown: 'Swing_Crown_Pivot', butR: 'Swing_Butterfly_R_Pivot', butL: 'Swing_Butterfly_L_Pivot', beadR: 'Swing_Bead_R2_Pivot', beadL: 'Swing_Bead_L2_Pivot', earR: 'Earring_Pivot_R', earL: 'Earring_Pivot_L' };
const _s0 = new Float32Array(8), _q3 = new THREE.Quaternion();

function sceneLength(name) { return (META.clips[name].n - 1) / FPS; }

// 節の位置(0-2)・向き(3-6)・大きさ(7)を読む
function readNode(clip, name, i, f) {
  const v = clip.nodes[name];
  if (Array.isArray(v)) { _s0.set(v); return _s0; }
  const a = new Int16Array(BUF, v + i * 16, 16);
  for (let k = 0; k < 8; k++) _s0[k] = (a[k] + (a[k + 8] - a[k]) * f) / (k > 2 && k < 7 ? 32767 : 8000);
  return _s0;
}
function applyNode(o, d, pos = true) {
  if (pos) o.position.set(d[0], d[1], d[2]);
  o.quaternion.copy(_q3.set(d[3], d[4], d[5], d[6]).normalize());
}

// 道具を置く。stage は床に置くもの、waist は手に持つもの（さじ）の親
function buildProps(name, stage, waist) {
  const clip = META.clips[name], nodes = {}, parts = {};
  const group = (n) => {
    if (nodes[n]) return nodes[n];
    const g = nodes[n] = new THREE.Group(), up = META.nodes[n].parent;
    (up === 'Body_Pivot' ? waist : /^Prop_/.test(up) ? group(up) : stage).add(g);
    return g;
  };
  for (const p of META.parts) {
    if (!isProp(p.name) || !clip.nodes[p.node]) continue;
    if (p.node === 'Prop_Spoon_Pivot' && !waist) continue;
    const L = propPart(p), m = new THREE.Mesh(L.geo, material(p.name, L.img, false));
    m.castShadow = !/^p(Text|Label|Page|DeskFl|TableFl|BedFl)$/.test(p.name);
    m.receiveShadow = true;
    m.frustumCulled = false;
    group(p.node).add(m);
    parts[p.name] = m;
  }
  return { nodes, parts };
}
function poseProps(name, props, i, f) {
  const clip = META.clips[name];
  for (const [n, g] of Object.entries(props.nodes)) {
    const d = readNode(clip, n, i, f);
    applyNode(g, d);
    g.visible = d[7] > 0.02;
    g.scale.setScalar(Math.max(0.001, d[7]));
  }
  poseKeys(clip, props.parts, i, f);
}
function poseKeys(clip, parts, i, f) {
  for (const [n, mesh] of Object.entries(parts)) {
    const names = LIB[n].names, keys = clip.keys[n];
    for (let k = 0; k < names.length; k++) {
      const at = keys && keys[names[k]];
      if (at == null) { mesh.morphTargetInfluences[k] = 0; continue; }
      const a = new Uint8Array(BUF, at + i, 2);
      mesh.morphTargetInfluences[k] = (a[0] + (a[1] - a[0]) * f) / 255;
    }
  }
}

// 場面を始める。長さ（秒）を返す。speed を負にすると逆に動く
function startScene(ch, name, { at = 0, speed = 1 } = {}) {
  const P = ch.userData.princess;
  stopScene(ch);
  library();
  const stage = new THREE.Group();
  stage.scale.setScalar(P.size);
  ch.add(stage);
  P.scene = { name, t: at, speed, stage, props: buildProps(name, stage, P.waist) };
  return sceneLength(name);
}
function princessBow(ch) {
  if (ch.userData.princess.scene) return;
  startScene(ch, 'manner');
  ch.userData.princess.scene.auto = true;
}
function stopScene(ch) {
  const P = ch.userData.princess;
  if (!P || !P.scene) return;
  P.scene.stage.removeFromParent();
  for (const g of Object.values(P.scene.props.nodes)) g.removeFromParent();
  P.scene = null;
  P.armW = 0;
  P.last = null;
  P.ear.fill(0); P.bead.fill(0);
  P.blob.visible = true;
  posePrincess(ch, 0, 0);
  finishArms(ch);
}
function poseScene(ch, dt) {
  const { body, head } = ch.userData, P = ch.userData.princess, S = P.scene, clip = META.clips[S.name];
  S.t += dt * S.speed;
  if (S.name === 'sleep' && S.speed > 0 && S.t > SLEEP.to) S.t = SLEEP.from + (S.t - SLEEP.to) % (SLEEP.to - SLEEP.from);
  const x = clamp(S.t * FPS, 0, clip.n - 1.001), i = Math.floor(x), f = x - i;
  body.rotation.set(0, 0, 0);
  body.position.fromArray(clip.root).multiplyScalar(P.size);
  applyNode(P.waist, readNode(clip, 'Body_Pivot', i, f));
  applyNode(head, readNode(clip, 'Head_Pivot', i, f));
  head.position.add(HIP);
  for (const [k, n] of Object.entries(SWINGS)) if (clip.nodes[n]) applyNode(P.swing[k], readNode(clip, n, i, f), false);
  P.parts.legs.visible = P.parts.shoes.visible = true;
  P.blob.visible = S.name !== 'sleep';
  poseKeys(clip, P.parts, i, f);
  poseProps(S.name, S.props, i, f);
}
// 王女の布団だけを部屋に置く（畳んだ掛け布団つき）
function princessBed(look) {
  library();
  const g = new THREE.Group();
  g.scale.setScalar(look.height * SIZE);
  poseProps('sleep', buildProps('sleep', g, null), 0, 0);
  return g;
}

export { buildPrincess, posePrincess, finishArms, startScene, stopScene, princessBow, sceneLength, princessBed, SLEEP };
