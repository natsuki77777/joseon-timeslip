// 両班男性（両班・男性）の3Dモデル
// 形と動きは Blender で作ったもの（yangban-man-data.js）。ほかの人物と同じように扱えるよう、
// character.js の buildCharacter / animateCharacter から呼び出す。
import * as THREE from '../lib/three.module.min.js';
import { META, BIN, IMG } from './yangban-man-data.js';

// ---- 調整するところ ----
const WALK_CYCLE = 14 / 24;   // 歩く：2歩にかかる秒数（小さいほど速い）
const RUN_CYCLE = 14 / 24;    // 走る：2歩にかかる秒数
const SIZE = 0.78;            // ほかの人物とそろえるための大きさ
const IDLE_WAIT = 7;          // 立ち止まってから、しぐさを始めるまでの秒数
const IDLE_ACTS = ['calm', 'thinking', 'calm', 'smile'];   // 立ち止まっているときのしぐさ
const HAT_Y = 0.6;              // 笠を小さくするときの中心の高さ（首から）
const HAT_SMALL = 0.78;        // 身分を選ぶ画面での、笠の大きさ（1＝もとの大きさ）
const FADE = 0.35;            // 動作の切りかわりにかける秒数

const FPS = 24;               // 動きの記録は1秒に24こま。あいだはなめらかにつなぐ
const SLEEP = { asleep: 2.1, from: 50 / FPS, to: 112 / FPS };   // 就寝：眠る時刻と、そのあと息をくり返す区間（秒）
const CORE = ['Yangban_Root', 'Body_Pivot', 'Head_Pivot', 'Bead_Pivot_R', 'Bead_Pivot_L'];
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;

// ---------------- データを読む ----------------
let BUF = null;
const textures = {}, geos = [], mats = new Map();
function buffer() {
  if (BUF) return BUF;
  const raw = atob(BIN), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  BUF = bytes.buffer;
  return BUF;
}
for (const [name, b64] of Object.entries(IMG)) {
  const img = new Image(), tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  img.onload = () => { tex.needsUpdate = true; };
  img.src = 'data:image/webp;base64,' + b64;
  textures[name] = tex;
}

function geometry(i) {
  if (geos[i]) return geos[i];
  const e = META.geos[i], buf = buffer(), len = e.n * 3;
  const pos = (at) => {
    const q = new Int16Array(buf, at, len), out = new Float32Array(len);
    for (let k = 0; k < len; k++) out[k] = q[k] * e.sc + e.mid[k % 3];
    return new THREE.BufferAttribute(out, 3);
  };
  const nor = (at) => new THREE.BufferAttribute(Float32Array.from(new Int8Array(buf, at, len), (x) => x / 127), 3);
  const g = new THREE.BufferGeometry(), index = new Uint16Array(buf, e.i, e.m);
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.setAttribute('position', pos(e.p));
  g.setAttribute('normal', nor(e.nr));
  if (e.uv != null) g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Uint16Array(buf, e.uv, e.n * 2), (x) => (x / 65535) * e.ur[1] + e.ur[0]), 2));
  else {
    const col = new Float32Array(len);
    let k = 0;
    for (const [n, r, gr, b] of e.col) for (let j = 0; j < n; j++) { col[k++] = r; col[k++] = gr; col[k++] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  if (e.keys) {
    g.morphAttributes.position = e.keys.map((_, k) => pos(e.kp + k * len * 2));
    if (e.kn) g.morphAttributes.normal = e.kn.map(nor);
    else if (e.calc) g.morphAttributes.normal = normals(index, g.attributes.position.array, g.morphAttributes.position.map((a) => a.array));
  }
  geos[i] = g;
  return g;
}
// 腕は形の数が多いので、陰影（法線）はここで計算する。同じ場所にある点は、つなげてなめらかにする
function normals(index, base, shapes) {
  const n = base.length / 3, at = new Map(), same = new Uint16Array(n);
  for (let v = 0; v < n; v++) {
    const k = [0, 1, 2].map((a) => Math.round(base[v * 3 + a] * 4000)).join();
    if (!at.has(k)) at.set(k, v);
    same[v] = at.get(k);
  }
  return shapes.map((p) => {
    const sum = new Float32Array(p.length), out = new Float32Array(p.length);
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [index[t], index[t + 1], index[t + 2]]) { const s = same[q] * 3; sum[s] += x; sum[s + 1] += y; sum[s + 2] += z; }
    }
    for (let v = 0; v < n; v++) {
      const s = same[v] * 3, l = Math.hypot(sum[s], sum[s + 1], sum[s + 2]) || 1;
      for (let a = 0; a < 3; a++) out[v * 3 + a] = sum[s + a] / l;
    }
    return new THREE.BufferAttribute(out, 3);
  });
}

const THIN = /^(Mouth_Open|N_.*Mouth_Open|Robe_Lower|Sleeve|Gat_|P_Read|P_Report_Paper|P_Bed_Quilt|P_Calm|P_Land|P_Poem|N_.*(Skirt|Coat|Sleeves|Trousers))/;
function material(p, night) {
  const img = night && p.img === 'brocade' ? 'ivory' : p.img, { r, m: metal, a, e } = p.mat, thin = THIN.test(p.name);
  const key = [img, r, metal, a, e, thin].join('|');
  if (mats.has(key)) return mats.get(key);
  const glow = e && !img;
  const m = glow ? new THREE.MeshBasicMaterial() : new THREE.MeshStandardMaterial({ roughness: r, metalness: metal ? 0.25 : 0 });
  if (img) m.map = textures[img]; else m.vertexColors = true;
  if (a) { m.transparent = true; m.opacity = a; if (glow) m.depthWrite = false; }
  if (img === 'blush' || img === 'poem') { m.transparent = true; m.depthWrite = false; }
  if (thin) m.side = THREE.DoubleSide;
  mats.set(key, m);
  return m;
}
function partMesh(p, night) {
  const m = new THREE.Mesh(geometry(p.geo), material(p, night));
  const flat = p.kg === 'face' || p.kg === 'nface' || /^(Eye|Mouth|Cheek|P_Mk|P_Rite_(Flame|Smoke)|P_Poem_Char|N_.*(Freckles|Blush|Eye|Mouth))/.test(p.name);
  m.castShadow = !flat || /Head/.test(p.name);
  m.receiveShadow = !flat;
  if (p.kg) m.frustumCulled = false;
  return m;
}

// ---------------- 動きを読む ----------------
// 姿 = { n: 節の位置・向き・大きさ, k: 形のキーの強さ }
function track(v, w, i, f, q, out, at) {
  if (Array.isArray(v)) { for (let k = 0; k < w; k++) out[at + k] = v[k]; return; }
  const a = new Int16Array(BUF, v + i * w * 2, w * 2);
  for (let k = 0; k < w; k++) out[at + k] = (a[k] + (a[k + w] - a[k]) * f) / q;
}
function readNode(clip, name, i, f, out = new Float32Array(10)) {
  const v = clip.nodes[name];
  if (!v) { out.set(META.nodes[name].rest); return out; }
  track(v[0], 3, i, f, 8000, out, 0); track(v[1], 4, i, f, 32767, out, 3); track(v[2], 3, i, f, 8000, out, 7);
  return out;
}
const sceneLength = (name) => (META.clips[name].n - 1) / FPS;
function frameOf(clip, t) { const x = clamp(t * FPS, 0, clip.n - 1.001), i = Math.floor(x); return [i, x - i]; }
function clipPose(name, t, loop = 0) {
  buffer();
  const clip = META.clips[name], [i, f] = frameOf(clip, loop ? ((t % loop) + loop) % loop : t), P = { n: {}, k: {} };
  for (const n of CORE) P.n[n] = readNode(clip, n, i, f);
  for (const [g, K] of Object.entries(clip.keys)) {
    const o = {};
    for (const [k, v] of Object.entries(K)) {
      if (Array.isArray(v)) o[k] = v[0];
      else { const a = new Uint8Array(BUF, v + i, 2); o[k] = (a[0] + (a[1] - a[0]) * f) / 255; }
    }
    P.k[g] = o;
  }
  P.k.armR = P.k.arm || {}; P.k.armL = P.k.arm || {};
  return P;
}
function mixKeys(a = {}, b = {}, w) {
  const o = {};
  for (const k in a) o[k] = a[k] * (1 - w);
  for (const k in b) o[k] = (o[k] || 0) + b[k] * w;
  return o;
}
function mixPose(A, B, w) {
  if (w <= 0) return A;
  if (w >= 1) return B;
  const P = { n: {}, k: {} };
  for (const n of CORE) {
    const a = A.n[n], b = B.n[n], o = new Float32Array(10), s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
    for (let i = 0; i < 10; i++) o[i] = a[i] * (1 - w) + b[i] * w * (i > 2 && i < 7 ? s : 1);
    P.n[n] = o;
  }
  for (const g of new Set([...Object.keys(A.k), ...Object.keys(B.k)])) P.k[g] = mixKeys(A.k[g], B.k[g], w);
  return P;
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
function tilt(node, x, y = 0, z = 0) {
  _q.set(node[3], node[4], node[5], node[6]).multiply(_q2.setFromEuler(_e.set(x, y, z))).toArray(node, 3);
}
function applyNode(o, d) {
  o.position.set(d[0], d[1], d[2]);
  o.quaternion.set(d[3], d[4], d[5], d[6]).normalize();
  o.scale.set(Math.max(1e-4, d[7]), Math.max(1e-4, d[8]), Math.max(1e-4, d[9]));
}
function applyKeys(mesh, p, w = {}) {
  const names = META.geos[p.geo].keys;
  if (names) for (let i = 0; i < names.length; i++) mesh.morphTargetInfluences[i] = w[names[i]] || 0;
}

// ---------------- 組み立て ----------------
function buildYangbanMan(look) {
  const night = !look.hat;      // 寝間着のときは、笠と快子をぬぐ
  const root = new THREE.Group(), body = new THREE.Group(), frame = new THREE.Group();
  const s = look.height * SIZE;
  root.add(body);
  body.add(frame);
  frame.scale.setScalar(s);
  const nodes = {};
  for (const n of CORE) {
    nodes[n] = new THREE.Group();
    (n === 'Yangban_Root' ? frame : nodes[META.nodes[n].parent]).add(nodes[n]);
  }
  const parts = [];
  for (const p of META.parts) {
    if (p.scene) continue;
    if (p.tag === 'night' && !night) continue;
    const m = partMesh(p, night);
    nodes[p.node].add(m);
    parts.push({ p, m });
  }
  // ほかの人物と同じ名前の節。手に物を持たせる所（使うのは場面のない動作だけ）
  const arms = [-1, 1].map((sd) => {
    const a = new THREE.Group(), fore = new THREE.Group();
    a.position.set(sd * 0.2, 0.31, 0); fore.position.y = -0.19;
    a.userData.fore = fore; a.add(fore); nodes.Body_Pivot.add(a);
    return a;
  });
  // 足元のやわらかい丸影
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.45, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  root.add(blob);
  const anim = { t: Math.random() * 10, speed: 0, bow: 0, cheer: 0, raise: 0, wave: 0 };
  const yangban = { frame, nodes, parts, blob, size: s, night, hat: !!look.hat, scene: null, act: null, react: null, phase: 0, still: Math.random() * 3, turn: 0, out: null, from: null, ft: 1, book: null };
  root.userData = { body, head: new THREE.Object3D(), arms, feet: [new THREE.Object3D(), new THREE.Object3D()], legs: [], anim, scale: look.height, yangban };
  poseYangbanMan(root, 0, 0);
  return root;
}

// 場面の道具と、まわりの人（客人・小作人）
function buildProps(name, frame, bodyNode, only = null) {
  buffer();
  const clip = META.clips[name], nodes = {}, parts = [], tops = [];
  const group = (n) => {
    if (n === 'Body_Pivot') return bodyNode;
    if (nodes[n]) return nodes[n];
    const g = nodes[n] = new THREE.Group(), up = META.nodes[n].parent, to = up ? group(up) : frame;
    applyNode(g, META.nodes[n].rest);
    to.add(g);
    if (to === frame || to === bodyNode) tops.push(g);
    return g;
  };
  for (const p of META.parts) {
    if (!p.scene || !clip.show.includes(p.scene) || (only && !only(p))) continue;
    if (p.node === 'Body_Pivot' && !bodyNode) continue;
    if (p.node.startsWith('P_Read_Leaf') && !bodyNode) continue;
    const m = partMesh(p, false), to = group(p.node);
    to.add(m);
    if (to === bodyNode) tops.push(m);
    parts.push({ p, m });
  }
  return { nodes, parts, dispose() { for (const o of tops) o.removeFromParent(); } };
}
function poseProps(name, props, t, k) {
  const clip = META.clips[name], [i, f] = frameOf(clip, t);
  for (const [n, g] of Object.entries(props.nodes)) {
    if (!clip.nodes[n]) continue;
    const d = readNode(clip, n, i, f);
    applyNode(g, d);
    g.visible = d[7] > 0.01;
  }
  for (const { p, m } of props.parts) if (p.kg) applyKeys(m, p, k[p.kg]);
}

// ---------------- ふだんの動き ----------------
function poseYangbanMan(ch, dt, sp) {
  const { body, anim, arms } = ch.userData, P = ch.userData.yangban;
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  let pose;
  if (P.scene) pose = poseScene(ch, dt);
  else {
    const walk = Math.min(1, sp), run = clamp((sp - 1) / 0.7, 0, 1);
    P.phase += sp > 0.02 ? (dt / (WALK_CYCLE + (RUN_CYCLE - WALK_CYCLE) * run)) * Math.max(0.5, walk) : 0;
    const loop = 14 / FPS;
    pose = clipPose('basic', anim.t / 2, sceneLength('basic'));
    pose = actPose(ch, dt, sp, pose);
    if (walk > 0.01) {
      let go = clipPose('walk', P.phase * loop, loop);
      if (run > 0) go = mixPose(go, clipPose('run', P.phase * loop, loop), run);
      const r = go.n.Yangban_Root; r[3] = r[4] = r[5] = 0; r[6] = 1; r[0] = r[2] = 0;
      go.k.face = pose.k.face;
      pose = mixPose(pose, go, walk);
    } else pose = mixPose(pose, pose, 0.5);        // 記録を書きかえないように写す
    // 手を挙げる・手を振る（右手）
    const up = clamp(Math.max(anim.raise, anim.wave), 0, 1);
    if (up > 0.01) {
      const w = anim.wave > 0.05 ? 0.5 + 0.5 * Math.sin(anim.t * 7) : 0;
      const k = anim.wave > anim.raise ? { wave_a: w, wave_b: 1 - w } : { raise: 1 };
      pose.k.armR = mixKeys(pose.k.armR, k, up);
      pose.k.face = mixKeys(pose.k.face, { smile: 1 }, up);
      tilt(pose.n.Head_Pivot, 0, 0, 0.06 * up);
    }
    // 話す：口を動かし、右手をさし出す
    const talk = anim.talk || 0;
    if (talk > 0) {
      const g = 0.5 + 0.5 * Math.sin(anim.t * 1.3), h = 0.5 + 0.5 * Math.sin(anim.t * 2.6);
      pose.k.armR = mixKeys(pose.k.armR, { rep_b: h, rep_c: 1 - h }, talk * smooth(g, 0.25, 0.7) * (1 - up));
      pose.k.face = mixKeys(pose.k.face, { talk: 1 }, talk * Math.abs(Math.sin(anim.t * 5 + Math.sin(anim.t * 1.7))));
      tilt(pose.n.Head_Pivot, 0.05 * talk * Math.sin(anim.t * 1.6), 0, 0.05 * talk * Math.sin(anim.t * 0.9));
    }
    // 本を読む・物を持つ
    const pw = anim.poseW || 0, hold = anim.pose || anim.lastPose;
    const holding = pw > 0.01 && ['read', 'hold', 'offer', 'eat'].includes(hold);
    if (holding) {
      pose.k.armR = mixKeys(pose.k.armR, { read_a: 1 }, pw);
      pose.k.armL = mixKeys(pose.k.armL, { read_a: 1 }, pw);
      pose.k.face = mixKeys(pose.k.face, { read: 1 }, pw);
      tilt(pose.n.Head_Pivot, 0.12 * pw);
    }
    const wantBook = holding && hold === 'read' && pw > 0.5;
    if (wantBook && !P.book) { P.book = buildProps('read', P.frame, P.nodes.Body_Pivot, (p) => p.node === 'Body_Pivot' || p.node.startsWith('P_Read_Leaf')); poseProps('read', P.book, 0, {}); }
    if (!wantBook && P.book) { P.book.dispose(); P.book = null; }
    // 立ったままのお辞儀（手を前で重ねて、腰から前へ）
    const bow = clamp(Math.max(anim.bow, anim.emBowV || 0), 0, 1);
    if (bow > 0.001 || anim.bodyX != null || anim.headX != null) {
      if (bow > 0.001) for (const a of ['armR', 'armL']) pose.k[a] = mixKeys(pose.k[a], { bow_s: 1 }, bow);
      if (bow > 0.001) pose.k.face = mixKeys(pose.k.face, { close: 1 }, bow * 0.9);
      tilt(pose.n.Body_Pivot, anim.bodyX != null ? anim.bodyX : bow * 0.5);
      tilt(pose.n.Head_Pivot, anim.headX != null ? anim.headX : bow * 0.2);
    }
    // 横になっているとき（布団のほかで寝かされたとき）は目をとじる
    if (ch.rotation.x < -1.2) pose.k.face = { close: 1 };
  }
  // 前の姿から、なめらかにつなぐ
  if (P.from) {
    P.ft = dt > 0 ? P.ft + dt / FADE : 1;
    if (P.ft >= 1) P.from = null; else pose = mixPose(P.from, pose, P.ft * P.ft * (3 - 2 * P.ft));
  }
  P.out = pose;
  apply(ch, pose);
}

// 立っているときのしぐさと表情。喜ぶ=満面の笑み、うれしい=笑い、立ち止まって少しすると扇子・考え中など
function actPose(ch, dt, sp, base) {
  const { anim } = ch.userData, P = ch.userData.yangban;
  const busy = sp > 0.05 || anim.talk > 0 || anim.pose || ch.userData.emote || anim.bow > 0.05 || ch.userData.ik || ch.rotation.x < -1.2;
  P.still = busy || anim.cheer > 0.02 || P.react ? 0 : P.still + dt;
  let want = anim.cheer > 0.35 ? 'joy' : anim.cheer > 0.1 ? 'smile' : null;
  if (!want && P.react) { if (sp > 0.05) P.react = null; else want = P.react; }
  if (!want && P.idle) { if (busy) P.idle = null; else want = P.idle; }
  if (!want && !P.idle && P.still > IDLE_WAIT && !ch.userData.quiet) {
    P.idle = want = ch.userData.sleepy ? 'doze' : IDLE_ACTS[P.turn++ % IDLE_ACTS.length];
  }
  let A = P.act;
  if (A && A.name !== want) { A.w = dt > 0 ? A.w - dt * 4 : 0; if (A.w <= 0) { endAct(P); A = null; } }
  if (!A && want) A = P.act = { name: want, t: 0, w: 0, props: META.clips[want].show.length ? buildProps(want, P.frame, P.nodes.Body_Pivot) : null };
  if (!A) return base;
  if (A.name === want) A.w = dt > 0 ? Math.min(1, A.w + dt * 5) : 1;
  A.t += dt;
  const len = sceneLength(A.name), held = anim.cheer > 0.1 && A.name === want;
  if (!held && A.t >= len) {
    if (P.react === A.name) P.react = null;
    if (P.idle === A.name) { P.idle = null; P.still = 0; }
    if (A.t > len + 0.4) { endAct(P); return base; }
  }
  const t = held ? (dt > 0 ? A.t : anim.t / 2) % len : Math.min(A.t, len), pose = clipPose(A.name, t);
  if (A.props) { poseProps(A.name, A.props, t, pose.k); for (const { m } of A.props.parts) m.visible = A.w > 0.5; }
  return mixPose(base, pose, A.w * A.w * (3 - 2 * A.w));
}
function endAct(P) { if (P.act && P.act.props) P.act.props.dispose(); P.act = null; }
// 表情のしぐさを1回だけする（surprised=驚き, troubled=悩み, touched=感動, angry=怒り など）
function yangbanReact(ch, name) {
  const P = ch.userData.yangban;
  if (!P.scene && META.clips[name]) { P.react = name; P.idle = null; }
}

function apply(ch, pose) {
  const P = ch.userData.yangban, S = P.scene, inBed = !!S && S.name === 'bed';
  const hat = S ? !!META.clips[S.name].hat && P.hat : P.hat, small = ch.userData.smallHat ? HAT_SMALL : 1;
  for (const n of CORE) applyNode(P.nodes[n], pose.n[n]);
  if (small !== 1) for (const n of ['Bead_Pivot_R', 'Bead_Pivot_L']) { const o = P.nodes[n]; o.position.x *= small; o.position.z *= small; o.scale.multiplyScalar(small); }
  for (const { p, m } of P.parts) {
    if (p.tag === 'hat') { m.visible = hat; if (small !== 1 && p.name.startsWith('Gat')) { m.scale.setScalar(small); m.position.y = HAT_Y * (1 - small); } }
    else if (p.tag === 'nohat') m.visible = !hat;
    else if (p.kg === 'narm') m.visible = P.night && inBed;
    else if (p.tag === 'day' && P.night) m.visible = p.kg === 'cloth' || p.name.startsWith('Robe') || (p.name.startsWith('Sleeve') && !inBed);
    if (p.kg && m.visible) applyKeys(m, p, p.kg === 'arm' ? pose.k['arm' + p.side] : pose.k[p.kg]);
  }
}

// ---------------- 場面（Blender で作った動作をそのまま再生する） ----------------
// rite=祖先への礼, read=儒学の勉強, poem=詩文の練習, guest=客人の接待, land=土地の管理, report=小作人の報告, meal=食事, bed=就寝
// 場面を始める。長さ（秒）を返す。speed を負にすると逆に動く
function startScene(ch, name, { at = 0, speed = 1 } = {}) {
  const P = ch.userData.yangban, from = P.out;
  if (P.scene) clearScene(P);
  endAct(P); P.react = P.idle = null;
  if (P.book) { P.book.dispose(); P.book = null; }
  P.scene = { name, t: at, speed, props: buildProps(name, P.frame, P.nodes.Body_Pivot) };
  // 人物が、いま立っている所から始まるように、場面全体の位置と向きを合わせる
  const r = readNode(META.clips[name], 'Yangban_Root', 0, 0);
  _q.set(r[3], r[4], r[5], r[6]).invert();
  P.frame.quaternion.copy(_q);
  P.frame.position.set(-r[0], 0, -r[2]).multiplyScalar(P.size).applyQuaternion(_q);
  P.from = null;
  if (from && at === 0 && name !== 'bed') {
    // 前の姿も、同じ場所・同じ向きから始める
    const f = mixPose(from, from, 0.5), n = Float32Array.from(r); n[1] = 0; f.n.Yangban_Root = n;
    P.from = f; P.ft = 0;
  }
  poseYangbanMan(ch, 0.0001, 0);
  return sceneLength(name);
}
function clearScene(P) {
  P.scene.props.dispose();
  P.scene = null;
  P.frame.position.set(0, 0, 0);
  P.frame.quaternion.identity();
  P.blob.visible = true;
}
function stopScene(ch) {
  const P = ch.userData.yangban;
  if (!P || !P.scene) return;
  const f = mixPose(P.out, P.out, 0.5);
  clearScene(P);
  f.n.Yangban_Root = Float32Array.from([0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  P.still = 0;
  P.from = f; P.ft = 0;
  poseYangbanMan(ch, 0.0001, 0);
}
function poseScene(ch, dt) {
  const P = ch.userData.yangban, S = P.scene;
  S.t += dt * S.speed;
  if (S.name === 'bed' && S.speed > 0 && S.t > SLEEP.to) S.t = SLEEP.from + (S.t - SLEEP.to) % (SLEEP.to - SLEEP.from);
  const t = clamp(S.t, 0, sceneLength(S.name)), pose = clipPose(S.name, t);
  poseProps(S.name, S.props, t, pose.k);
  P.blob.visible = S.name !== 'bed';
  return pose;
}
// 場面の道具（机・お膳とご飯・茶器・本・祭壇・布団など）を、はじめから置いておく。場面が始まる所と同じ位置になる
// 本・筆・報告書は、机の上に寝かせておく。まわりの人（客人・小作人）は userData.people で出し入れする
// 手に持つ道具 → [上へ向ける向き（体から見て）, 机の上での位置 x, z]
const LAY = { read: 'pages', poem: 'brush', report: 'pages', meal: 'sticks', guest: null };
const LAY_AT = { read: [0, 0.72], poem: [0.3, 0.7], report: [0, 0.72], meal: [-0.1, 0.53] };
const DESK_Y = 0.425;
function manProps(name, look) {
  const g = new THREE.Group(), frame = new THREE.Group(), held = name in LAY, s = look.height * SIZE;
  frame.scale.setScalar(s);
  const clip = META.clips[name], r = readNode(clip, 'Yangban_Root', 0, 0);
  frame.quaternion.set(r[3], r[4], r[5], r[6]).invert();
  frame.position.set(-r[0], 0, -r[2]).multiplyScalar(s).applyQuaternion(frame.quaternion);
  g.add(frame);
  const t = 0, pose = clipPose(name, t), root = new THREE.Group(), body = new THREE.Group();
  applyNode(root, pose.n.Yangban_Root); applyNode(body, pose.n.Body_Pivot);
  frame.add(root); root.add(body);
  const set = buildProps(name, frame, held ? body : null);
  poseProps(name, set, t, pose.k);
  if (LAY[name]) {
    const lay = new THREE.Group(), on = body.children.filter((o) => { const k = !/Bite/.test((set.parts.find(({ m }) => m === o) || { p: { name: '' } }).p.name); o.visible = k; return k; }), q = new THREE.Quaternion(), box = new THREE.Box3(), c = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
    frame.updateMatrixWorld(true);
    const inv = frame.matrixWorld.clone().invert();
    frame.add(lay);
    for (const o of on) lay.attach(o);
    lay.updateMatrixWorld(true);
    // 紙の面（いちばん多くの面が向いている向き）を上へ。筆は横に寝かせる
    if (LAY[name] === 'pages') {
      const leaf = set.parts.find(({ p }) => /Book_Pages|Report_Paper/.test(p.name) && !p.node.startsWith('Scene')).m, no = leaf.geometry.attributes.normal, M = new THREE.Matrix4().multiplyMatrices(inv, leaf.matrixWorld);
      for (let i = 0; i < no.count; i++) { v.fromBufferAttribute(no, i).transformDirection(M); n.sub(v); }
      q.setFromUnitVectors(n.normalize(), new THREE.Vector3(0, 1, 0));
    } else if (LAY[name] === 'brush') q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    lay.quaternion.copy(q);
    lay.updateMatrixWorld(true);
    box.setFromObject(lay, true).applyMatrix4(inv); box.getCenter(c);
    lay.userData.box = box;
    const [x, z] = LAY_AT[name];
    lay.position.set(x - c.x, DESK_Y + 0.004 - box.min.y, z - c.z);
  }
  g.userData.people = Object.entries(set.nodes).filter(([n]) => /^N_.*_Root$/.test(n)).map(([, o]) => o);
  return g;
}
const yangbanBed = (look) => manProps('bed', look);

// ---------------- 農民（両班男性.blend の小作人） ----------------
const FARMER_STEP = 0.72;     // 歩く：2歩にかかる秒数
// くわを握る所 [手もと, 先のほう]：ふり上げたとき / 土に当てたとき（腰からの位置）
const HOE = [[0.02, 0.18, 0.38, -0.16, 0.38, 0.47], [0.03, 0.18, 0.33, -0.03, 0.04, 0.54]];
function buildFarmer(look) {
  const root = new THREE.Group(), body = new THREE.Group(), frame = new THREE.Group(), nodes = {}, parts = [];
  buffer();
  frame.scale.setScalar(look.height * SIZE);
  root.add(body); body.add(frame);
  const group = (n) => {
    if (nodes[n]) return nodes[n];
    const g = nodes[n] = new THREE.Group(), up = META.nodes[n].parent;
    applyNode(g, META.nodes[n].rest);
    (up && up !== 'Scene_work' ? group(up) : frame).add(g);
    return g;
  };
  for (const p of META.parts) if (p.scene === 'work') { const m = partMesh(p, false); group(p.node).add(m); if (p.kg) parts.push({ p, m }); }
  const arms = [0, 1].map(() => { const a = new THREE.Group(), fore = new THREE.Group(); a.userData.fore = fore; a.add(fore); nodes.N_Worker_Body.add(a); return a; });
  const hoe = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x8a6448, roughness: 0.8 }), iron = new THREE.MeshStandardMaterial({ color: 0x5a4a42, roughness: 0.6 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.3, 10), wood), blade = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.24), iron);
  shaft.position.y = 0.5; blade.position.set(0, 1.12, -0.1); blade.rotation.x = 0.25;
  hoe.add(shaft, blade); hoe.visible = false;
  for (const m of hoe.children) m.castShadow = true;
  nodes.N_Worker_Body.add(hoe);
  const anim = { t: Math.random() * 10, speed: 0, bow: 0, cheer: 0, raise: 0, wave: 0 };
  root.userData = { body, head: new THREE.Object3D(), arms, feet: [new THREE.Object3D(), new THREE.Object3D()], legs: [], anim, scale: look.height, farmer: { nodes, parts, hoe, work: 0, phase: 0 } };
  poseFarmer(root, 0, 0);
  return root;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4();
function poseFarmer(ch, dt, sp) {
  const { body, anim, farmer: F } = ch.userData, N = F.nodes, B = N.N_Worker_Body, H = N.N_Worker_Head, L = N.N_Worker_Leg_L, R = N.N_Worker_Leg_R;
  body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
  const walk = Math.min(1, sp * 1.35), t = anim.t, talk = anim.talk || 0;
  if (sp > 0.02) F.phase += (dt / FARMER_STEP) * Math.PI * 2;
  F.work = clamp(F.work + (anim.pose === 'hoe' ? dt : -dt) * 4, 0, 1);
  const step = Math.sin(F.phase), up = clamp(Math.max(anim.raise, anim.wave, anim.cheer), 0, 1) * (1 - F.work);
  // くわ：ゆっくりふり上げて、すばやく下ろす
  const c = (t * 0.55) % 1, dig = c < 0.6 ? 1 - smooth(c, 0.12, 0.6) : smooth(c, 0.64, 0.8);
  const w = { walk_a: walk * (0.5 + 0.5 * step), walk_b: walk * (0.5 - 0.5 * step) };
  const gest = talk * smooth(0.5 + 0.5 * Math.sin(t * 1.3), 0.3, 0.7) * (1 - walk);
  w.talk = gest;
  for (const k in w) w[k] *= (1 - F.work) * (1 - up);
  w.hoe_a = F.work * (1 - dig); w.hoe_b = F.work * dig; w.raise = up;
  L.rotation.x = -0.5 * step * walk; R.rotation.x = 0.5 * step * walk;
  const bow = clamp(Math.max(anim.bow, anim.emBowV || 0), 0, 1);
  B.position.y = 0.62 + 0.012 * walk * Math.abs(Math.cos(F.phase)) + 0.004 * Math.sin(t * 1.8);
  B.rotation.set(0.5 * bow + F.work * (0.15 * dig - 0.04) + 0.04 * walk, 0.05 * step * walk, 0.03 * step * walk);
  H.rotation.set(0.05 + 0.16 * bow + 0.1 * F.work * dig + 0.05 * talk * Math.sin(t * 3.1), 0.05 * Math.sin(t * 0.6) * (1 - F.work), 0.03 * Math.sin(t * 0.9));
  const face = { f_talk: talk * Math.abs(Math.sin(t * 5 + Math.sin(t * 1.7))), f_close: Math.max(smooth(bow, 0.3, 0.8), (t * 0.31) % 1 < 0.035 ? 1 : 0) };
  for (const { p, m } of F.parts) applyKeys(m, p, p.kg === 'warm' ? w : face);
  F.hoe.visible = F.work > 0.5;
  if (F.hoe.visible) {
    const q = HOE[0].map((v, i) => v + (HOE[1][i] - v) * dig);
    _a.set(q[0], q[1], q[2]); _b.set(q[3], q[4], q[5]).sub(_a).normalize();
    _x.set(1, 0, 0).addScaledVector(_b, -_b.x).normalize();
    F.hoe.position.copy(_a);
    F.hoe.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _b, _a.crossVectors(_x, _b)));
  }
}

export { buildYangbanMan, poseYangbanMan, yangbanReact, yangbanBed, manProps, buildFarmer, poseFarmer, startScene as startManScene, stopScene as stopManScene, sceneLength as manSceneLength, SLEEP as MAN_SLEEP };
