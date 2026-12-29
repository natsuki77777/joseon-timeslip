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
  const hat = S ? !!META.clips[S.name].hat && P.hat : P.hat;
  for (const n of CORE) applyNode(P.nodes[n], pose.n[n]);
  for (const { p, m } of P.parts) {
    if (p.tag === 'hat') m.visible = hat;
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
// 両班男性の布団だけを部屋に置く
function yangbanBed(look) {
  const g = new THREE.Group(), frame = new THREE.Group();
  frame.scale.setScalar(look.height * SIZE);
  const r = readNode(META.clips.bed, 'Yangban_Root', 0, 0);
  frame.quaternion.set(r[3], r[4], r[5], r[6]).invert();
  frame.position.set(-r[0], 0, -r[2]).multiplyScalar(look.height * SIZE).applyQuaternion(frame.quaternion);
  g.add(frame);
  poseProps('bed', buildProps('bed', frame, null), 0, clipPose('bed', 0).k);
  return g;
}

export { buildYangbanMan, poseYangbanMan, yangbanReact, yangbanBed, startScene as startManScene, stopScene as stopManScene, sceneLength as manSceneLength, SLEEP as MAN_SLEEP };
