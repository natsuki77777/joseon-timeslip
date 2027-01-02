// Blender で作った人物（両班男性・中人男性・中人の女性）を動かす共通のしくみ
// 形と動きのデータと、人物ごとの設定を渡すと、その人物の関数一式を返す（yangban-man.js, chungin-man.js, commoner-man.js など）。
import * as THREE from '../lib/three.module.min.js';
import { clay } from './clay.js';

const FPS = 24;               // 動きの記録は1秒に24こま。あいだはなめらかにつなぐ
const BED = /^(bed|wake)$/;      // 布団の中の場面（就寝・起床）
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;

function makeMan({ META, BIN, IMG }, C) {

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
  if (e.si != null) {      // 骨で曲がる体と服：点ごとに、骨の番号と重み（4つまで）
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, e.si, e.n * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, e.sw, e.n * 4), 4, true));
  }
  if (e.keys) {
    g.morphAttributes.position = e.keys.map((_, k) => pos(e.kp + k * len * 2));
    if (e.kn) g.morphAttributes.normal = e.kn.map(nor);
    else if (e.calc) g.morphAttributes.normal = normals(index, weld(g.attributes.position.array), g.morphAttributes.position.map((a) => a.array));
  }
  geos[i] = g;
  return g;
}
// 時間ごとに形が変わる布（寝巻き・枕・掛け布団）：平均の形に、いくつかの「ずれ」を足し合わせて作る
function seqGeometry(i) {
  const e = META.geos[i], src = geometry(i), g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, k === 'position' || k === 'normal' ? a.clone() : a);
  g.setIndex(src.index);
  if (!e.same) { e.same = weld(src.attributes.position.array); e.d = e.kp.map((q) => new Int16Array(buffer(), q, e.n * 3)); }
  return g;
}
function seqShape(mesh, p, { K, i, f }) {
  const e = META.geos[p.geo], n = e.sq, a = new Int16Array(BUF, K[p.seq] + i * n * 2, n * 2), base = geometry(p.geo).attributes.position.array, g = mesh.geometry, out = g.attributes.position.array, nor = g.attributes.normal.array;
  if (mesh.userData.at === i + f) return;
  mesh.userData.at = i + f;
  out.set(base);
  for (let k = 0; k < n; k++) {
    const w = (a[k] + (a[k + n] - a[k]) * f) / 32767 * e.ks[k], d = e.d[k];
    for (let v = 0; v < out.length; v++) out[v] += d[v] * w;
  }
  nor.set(normals(g.index.array, e.same, [out])[0].array);
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
}
// 同じ場所にある点の番号（つなげてなめらかな陰影にするため）
function weld(p) {
  const at = new Map();
  return Uint16Array.from({ length: p.length / 3 }, (_, v) => {
    const k = [0, 1, 2].map((a) => Math.round(p[v * 3 + a] * 4000)).join();
    if (!at.has(k)) at.set(k, v);
    return at.get(k);
  });
}
// 腕は形の数が多いので、陰影（法線）はここで計算する。同じ場所にある点は、つなげてなめらかにする
function normals(index, same, shapes) {
  const n = same.length;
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

// 部品の名前から、粘土の質感の種類を決める（顔と手はなめらか、衣は織り目、道具は粘土）
function surfaceOf(name, metal) {
  if (metal) return 'metal';
  if (/Head|Face|Hand|Neck|Ear|Nose|Eye|Mouth|Cheek|Blush|Tear|Lash|Foot/.test(name)) return 'skin';
  return /^P_/.test(name) && !/Quilt|Mattress|Pillow|Cloth|Blanket|Futon/.test(name) ? 'clay' : /Hair|Topknot|Shoe|Boot|Belt|Hat|Gat|Cap|Ornament/.test(name) ? 'clay' : 'cloth';
}
function material(p, night) {
  const cloth = night && C.nightCloth(p), img = cloth ? cloth.img : p.img, { r, m: metal, a, e } = p.mat, thin = C.thin.test(p.name), dye = cloth && cloth.color;
  const kind = surfaceOf(p.name, metal);
  const key = [kind, img, r, metal, a, e, thin, dye].join('|');
  if (mats.has(key)) return mats.get(key);
  const glow = e && !img;
  const m = glow ? new THREE.MeshBasicMaterial() : new THREE.MeshStandardMaterial({ roughness: r, metalness: metal ? 0.25 : 0 });
  if (img) m.map = textures[img]; else if (dye) m.color.set(dye); else m.vertexColors = true;
  if (a) { m.transparent = true; m.opacity = a; if (glow) m.depthWrite = false; }
  if (C.clear.includes(img)) { m.transparent = true; m.depthWrite = false; }
  if (thin) m.side = THREE.DoubleSide;
  if (!glow) clay(m, kind);
  mats.set(key, m);
  return m;
}
function partMesh(p, night, skeleton = null) {
  const m = new (skeleton ? THREE.SkinnedMesh : THREE.Mesh)(p.seq ? seqGeometry(p.geo) : geometry(p.geo), material(p, night));
  const flat = p.kg === 'face' || /^nf/.test(p.kg || '') || /^(Eye|Mouth|Cheek|P_Mk|P_Rite_(Flame|Smoke)|P_\w+_Char|N_.*(Freckles|Blush|Eye|Mouth))/.test(p.name);
  m.castShadow = !flat || /Head/.test(p.name);
  m.receiveShadow = !flat;
  if (p.kg || skeleton) m.frustumCulled = false;
  if (skeleton) m.bind(skeleton, new THREE.Matrix4());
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
  for (const n of C.core) P.n[n] = readNode(clip, n, i, f);
  for (const [g, K] of Object.entries(clip.keys)) {
    if (g === 'seq') { P.k.seq = { K, i, f }; continue; }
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
  for (const n of C.core) {
    const a = A.n[n], b = B.n[n], o = new Float32Array(10), s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
    for (let i = 0; i < 10; i++) o[i] = a[i] * (1 - w) + b[i] * w * (i > 2 && i < 7 ? s : 1);
    P.n[n] = o;
  }
  for (const g of new Set([...Object.keys(A.k), ...Object.keys(B.k)])) P.k[g] = g === 'seq' ? B.k.seq || A.k.seq : mixKeys(A.k[g], B.k[g], w);
  return P;
}
// 顔の表情の名前 → 形のキー（目と口を別々に動かす人物は C.face で決める）
const look_ = (name, v = 1) => { const o = {}; for (const [k, x] of Object.entries((C.face && C.face[name]) || { [name]: 1 })) o[k] = x * v; return o; };
// 腕のしぐさを、いまの姿に混ぜる。骨で動く人物（C.gest）は、しぐさの姿の腕の骨へ近づける
function mixArm(P, side, keys, w) {
  const a = 'arm' + side, h = 'hand' + side;
  if (!C.gest) { P.k[a] = mixKeys(P.k[a], keys, w); return; }
  let G = null, sum = 0;
  for (const [k, v] of Object.entries(keys)) { if (v <= 0) continue; const g = clipPose('gest', C.gest.indexOf(k) / FPS); sum += v; G = G ? mixPose(G, g, v / sum) : g; }
  const M = mixPose({ n: P.n, k: {} }, { n: G.n, k: {} }, Math.min(w, 0.9999));
  for (const n of C.arm[side]) P.n[n] = M.n[n];
  P.k[h] = mixKeys(P.k[h], G.k[h], w);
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
  if (p.seq) { if (w.K && w.K[p.seq] != null) seqShape(mesh, p, w); return; }
  const names = META.geos[p.geo].keys;
  if (names) for (let i = 0; i < names.length; i++) mesh.morphTargetInfluences[i] = w[names[i]] || 0;
}

// ---------------- 組み立て ----------------
function build(look) {
  const night = C.bare ? !!look.asleep : !look.hat;      // 寝間着のときは、笠と快子をぬぐ
  const root = new THREE.Group(), body = new THREE.Group(), frame = new THREE.Group();
  const s = look.height * C.size;
  root.add(body);
  body.add(frame);
  frame.scale.setScalar(s);
  const nodes = {};
  for (const n of C.core) {
    nodes[n] = new THREE.Group();
    (n === C.root ? frame : nodes[META.nodes[n].parent]).add(nodes[n]);
  }
  // 骨：もとの姿での位置の逆向きの行列と組にする
  const skeleton = META.bones ? new THREE.Skeleton(META.bones.map((b) => nodes[b.n]), META.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2]))) : null;
  const parts = [];
  for (const p of META.parts) {
    if (p.scene) continue;
    if (p.tag === 'night' && !night) continue;
    const m = partMesh(p, night, META.geos[p.geo].si != null ? skeleton : null);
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
  const state = { frame, nodes, parts, blob, size: s, night, hat: !!look.hat, scene: null, act: null, react: null, phase: 0, still: Math.random() * 3, turn: 0, out: null, from: null, ft: 1, book: null };
  root.userData = { body, head: new THREE.Object3D(), arms, feet: [new THREE.Object3D(), new THREE.Object3D()], legs: [], anim, scale: look.height, [C.key]: state };
  root.userData.headNode = nodes.Head_Pivot;      // キャラクター目線で使う（頭と目の位置）
  root.userData.eyeMesh = (parts.find(({ p }) => p.name === 'Eye_White') || {}).m;
  poseMan(root, 0, 0);
  return root;
}

// 場面の道具と、まわりの人（客人・小作人）
const onBody = (n) => { for (; n; n = META.nodes[n] && META.nodes[n].parent) if (n === 'Body_Pivot') return true; return false; };
function buildProps(name, frame, bodyNode, only = null) {
  buffer();
  const clip = META.clips[name], nodes = {}, parts = [], tops = [];
  const group = (n) => {
    if (n === 'Body_Pivot') return bodyNode;
    if (nodes[n]) return nodes[n];
    const g = nodes[n] = new THREE.Group(), up = META.nodes[n].parent, to = up ? group(up) : frame;
    g.name = n;
    applyNode(g, META.nodes[n].rest);
    to.add(g);
    if (to === frame || to === bodyNode) tops.push(g);
    return g;
  };
  for (const p of META.parts) {
    if (!p.scene || !clip.show.includes(p.scene) || (only && !only(p))) continue;
    if (p.node === 'Body_Pivot' && !bodyNode) continue;
    if (!bodyNode && onBody(p.node)) continue;      // 体に付いている道具
    const m = partMesh(p, false), to = group(p.node);
    to.add(m);
    if (to === bodyNode) tops.push(m);
    parts.push({ p, m });
  }
  // ほかの人物から借りる道具（昼食のお膳など）
  if (!only && C.borrow && C.borrow[name]) { const o = C.borrow[name](); frame.add(o); tops.push(o); }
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
function poseMan(ch, dt, sp) {
  const { body, anim, arms } = ch.userData, P = ch.userData[C.key];
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  let pose;
  if (P.scene) pose = poseScene(ch, dt);
  else {
    const walk = Math.min(1, sp), run = clamp((sp - 1) / 0.7, 0, 1);
    P.phase += sp > 0.02 ? (dt / (C.walk + (C.run - C.walk) * run)) * Math.max(0.5, walk) : 0;
    const loop = C.stride / FPS, runLoop = (C.strideRun || C.stride) / FPS;
    pose = clipPose('basic', anim.t / 2, sceneLength('basic'));
    pose = actPose(ch, dt, sp, pose);
    if (walk > 0.01) {
      let go = clipPose('walk', P.phase * loop, loop);
      if (run > 0) go = mixPose(go, clipPose('run', P.phase * runLoop, runLoop), run);
      const r = go.n[C.root]; r[3] = r[4] = r[5] = 0; r[6] = 1; r[0] = r[2] = 0;
      go.k.face = pose.k.face;
      pose = mixPose(pose, go, walk);
    } else pose = mixPose(pose, pose, 0.5);        // 記録を書きかえないように写す
    // 手を挙げる・手を振る（右手）
    const up = clamp(Math.max(anim.raise, anim.wave), 0, 1);
    if (up > 0.01) {
      const w = anim.wave > 0.05 ? 0.5 + 0.5 * Math.sin(anim.t * 7) : 0;
      const k = anim.wave > anim.raise ? { wave_a: w, wave_b: 1 - w } : { raise: 1 };
      mixArm(pose, 'R', k, up);
      pose.k.face = mixKeys(pose.k.face, look_('smile'), up);
      tilt(pose.n.Head_Pivot, 0, 0, 0.06 * up);
    }
    // 話す：口を動かし、右手をさし出す
    const talk = C.clips ? 0 : anim.talk || 0;
    if (talk > 0) {
      const g = 0.5 + 0.5 * Math.sin(anim.t * 1.3), h = 0.5 + 0.5 * Math.sin(anim.t * 2.6);
      mixArm(pose, 'R', { [C.talk[0]]: h, [C.talk[1]]: 1 - h }, talk * smooth(g, 0.25, 0.7) * (1 - up));
      pose.k.face = mixKeys(pose.k.face, look_('talk'), talk * Math.abs(Math.sin(anim.t * 5 + Math.sin(anim.t * 1.7))));
      tilt(pose.n.Head_Pivot, 0.05 * talk * Math.sin(anim.t * 1.6), 0, 0.05 * talk * Math.sin(anim.t * 0.9));
    }
    // 本を読む・物を持つ
    const pw = anim.poseW || 0, hold = anim.pose || anim.lastPose;
    const holding = pw > 0.01 && ['read', 'hold', 'offer', 'eat'].includes(hold);
    if (holding) {
      for (const a of ['R', 'L']) mixArm(pose, a, { [C.hold]: 1 }, pw);
      pose.k.face = mixKeys(pose.k.face, look_('read'), pw);
      tilt(pose.n.Head_Pivot, 0.12 * pw);
    }
    const wantBook = holding && hold === 'read' && pw > 0.5;
    if (wantBook && !P.book) { P.book = buildProps(C.bookScene, P.frame, P.nodes.Body_Pivot, (p) => p.node === 'Body_Pivot' || !!(C.leaf && p.node.startsWith(C.leaf))); poseProps(C.bookScene, P.book, 0, {}); }
    if (!wantBook && P.book) { P.book.dispose(); P.book = null; }
    // 立ったままのお辞儀（手を前で重ねて、腰から前へ）
    const bow = clamp(Math.max(anim.bow, anim.emBowV || 0), 0, C.clips ? 0 : 1);
    if (bow > 0.001 || anim.bodyX != null || anim.headX != null) {
      if (bow > 0.001) for (const a of ['R', 'L']) mixArm(pose, a, { [C.bow]: 1 }, bow);
      if (bow > 0.001) pose.k.face = mixKeys(pose.k.face, look_('close'), bow * 0.9);
      tilt(pose.n.Body_Pivot, anim.bodyX != null ? anim.bodyX : bow * 0.5);
      tilt(pose.n.Head_Pivot, anim.headX != null ? anim.headX : bow * 0.2);
    }
    // 横になっているとき（布団のほかで寝かされたとき）は目をとじる
    if (ch.rotation.x < -1.2) pose.k.face = look_('close');
  }
  // 前の姿から、なめらかにつなぐ
  if (P.from) {
    P.ft = dt > 0 ? P.ft + dt / C.fade : 1;
    if (P.ft >= 1) P.from = null; else pose = mixPose(P.from, pose, P.ft * P.ft * (3 - 2 * P.ft));
  }
  P.out = pose;
  apply(ch, pose);
}

// 立っているときのしぐさと表情。喜ぶ=満面の笑み、うれしい=笑い、立ち止まって少しすると扇子・考え中など
function actPose(ch, dt, sp, base) {
  const { anim } = ch.userData, P = ch.userData[C.key];
  const own = C.clips;      // お辞儀・しゃべるを、記録した場面で行う人物（王宮の使用人）
  if (own && !P.react && (anim.bow > 0.5 || (ch.userData.emote && ch.userData.emote.kind === 'bow'))) { P.react = own.bow; ch.userData.emote = null; anim.bow = 0; }
  const busy = sp > 0.05 || anim.talk > 0 || anim.pose || ch.userData.emote || anim.bow > 0.05 || ch.userData.ik || ch.rotation.x < -1.2;
  P.still = busy || anim.cheer > 0.02 || P.react ? 0 : P.still + dt;
  let want = anim.cheer > 0.35 ? 'joy' : anim.cheer > 0.1 ? 'smile' : null;
  if (!want && P.react) { if (sp > 0.05 && !own) P.react = null; else want = P.react; }
  if (!want && own && anim.talk > 0) want = own.talk;
  if (!want && P.idle) { if (busy) P.idle = null; else want = P.idle; }
  if (!want && !P.idle && P.still > C.idleWait && !ch.userData.quiet) {
    P.idle = want = ch.userData.sleepy ? C.sleepy || 'doze' : C.idle[P.turn++ % C.idle.length];
  }
  let A = P.act;
  if (A && A.name !== want) { A.w = dt > 0 ? A.w - dt * 4 : 0; if (A.w <= 0) { endAct(P); A = null; } }
  if (!A && want) A = P.act = { name: want, t: 0, w: 0, props: META.clips[want].show.length ? buildProps(want, P.frame, P.nodes.Body_Pivot) : null };
  if (!A) return base;
  if (A.name === want) A.w = dt > 0 ? Math.min(1, A.w + dt * 5) : 1;
  A.t += dt * ((own && own.rate[A.name]) || 1);
  const len = sceneLength(A.name), held = (anim.cheer > 0.1 || (own && A.name === own.talk)) && A.name === want;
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
function react(ch, name) {
  const P = ch.userData[C.key];
  if (!P.scene && META.clips[name]) { P.react = name; P.idle = null; }
}

function apply(ch, pose) {
  const P = ch.userData[C.key], S = P.scene, inBed = !!S && BED.test(S.name);
  const hat = S ? !!META.clips[S.name].hat && P.hat : P.hat && !(C.bareIndoors && ch.userData.indoors), small = ch.userData.smallHat ? C.hatSmall : 1;
  for (const n of C.core) applyNode(P.nodes[n], pose.n[n]);
  if (small !== 1) for (const n of C.swing) { const o = P.nodes[n]; o.position.x *= small; o.position.z *= small; if (C.swingY) o.position.y = C.hatY + (o.position.y - C.hatY) * small; o.scale.multiplyScalar(small); }
  for (const { p, m } of P.parts) {
    if (p.tag === 'hat') { m.visible = hat; if (small !== 1 && C.hat.test(p.name)) { m.scale.setScalar(small); m.position.y = C.hatY * (1 - small); } }
    else if (p.tag === 'shoe') m.visible = !P.night && !(S && C.shoeless.test(S.name));
    else if (p.tag === 'nohat') m.visible = !hat;
    else if (p.tag === 'night') m.visible = P.night && C.nightOn(p, inBed);
    else if (p.tag === 'day' && P.night) m.visible = C.dayAtNight(p, inBed);
    if (p.kg && m.visible) applyKeys(m, p, p.kg === 'arm' ? pose.k['arm' + p.side] : pose.k[p.kg]);
  }
}

// ---------------- 場面（Blender で作った動作をそのまま再生する） ----------------
// rite=祖先への礼, read=儒学の勉強, poem=詩文の練習, guest=客人の接待, land=土地の管理, meal=食事, bed=就寝
// 場面を始める。長さ（秒）を返す。speed を負にすると逆に動く
function startScene(ch, name, { at = 0, speed = 1 } = {}) {
  const P = ch.userData[C.key], from = P.out;
  if (P.scene) clearScene(P);
  endAct(P); P.react = P.idle = null;
  if (P.book) { P.book.dispose(); P.book = null; }
  P.scene = { name, t: at, speed, props: buildProps(name, P.frame, P.nodes.Body_Pivot) };
  // 場面に出てくる相手（キャラクター目線で、そちらを向く）
  const N = P.scene.props.nodes;
  ch.userData.company = Object.keys(N).filter((n) => /^N_.*_Root$/.test(n)).map((n) => N[n.replace('_Root', '_Head')] || N[n]);
  // 人物が、いま立っている所から始まるように、場面全体の位置と向きを合わせる
  const r = readNode(META.clips[name], C.root, 0, 0);
  _q.set(r[3], r[4], r[5], r[6]).invert();
  P.frame.quaternion.copy(_q);
  P.frame.position.set(-r[0], 0, -r[2]).multiplyScalar(P.size).applyQuaternion(_q);
  P.from = null;
  if (from && at === 0 && (!BED.test(name) || (C.bedFade && name === 'bed'))) {
    // 前の姿も、同じ場所・同じ向きから始める
    const f = mixPose(from, from, 0.5), n = Float32Array.from(r); n[1] = 0; f.n[C.root] = n;
    P.from = f; P.ft = 0;
  }
  poseMan(ch, 0.0001, 0);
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
  const P = ch.userData[C.key];
  if (!P || !P.scene) return;
  const f = mixPose(P.out, P.out, 0.5);
  clearScene(P);
  ch.userData.company = null;
  f.n[C.root] = Float32Array.from([0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  P.still = 0;
  P.from = f; P.ft = 0;
  poseMan(ch, 0.0001, 0);
}
function poseScene(ch, dt) {
  const P = ch.userData[C.key], S = P.scene;
  S.t += dt * S.speed;
  if (S.name === 'bed' && S.speed > 0 && S.t > C.sleep.to && C.sleep.swing) { S.t = C.sleep.to; S.speed = -S.speed; S.swing = true; }
  else if (S.swing && S.speed < 0 && S.t < C.sleep.from) { S.t = C.sleep.from; S.speed = -S.speed; }
  else if (S.name === 'bed' && S.speed > 0 && S.t > C.sleep.to) S.t = C.sleep.from + (S.t - C.sleep.to) % (C.sleep.to - C.sleep.from);
  const t = clamp(S.t, 0, sceneLength(S.name)), pose = clipPose(S.name, t);
  poseProps(S.name, S.props, t, pose.k);
  P.blob.visible = !BED.test(S.name);
  return pose;
}
// 場面の道具（机・お膳とご飯・茶器・本・布団など）を、はじめから置いておく。場面が始まる所と同じ位置になる
// 本・筆は、机の上に寝かせておく。まわりの人（客人・小作人）は userData.people で出し入れする
function manProps(name, look) {
  const g = new THREE.Group(), frame = new THREE.Group(), held = name in C.lay, s = look.height * C.size;
  frame.scale.setScalar(s);
  const clip = META.clips[name], r = readNode(clip, C.root, 0, 0);
  frame.quaternion.set(r[3], r[4], r[5], r[6]).invert();
  frame.position.set(-r[0], 0, -r[2]).multiplyScalar(s).applyQuaternion(frame.quaternion);
  g.add(frame);
  const t = 0, pose = clipPose(name, t), root = new THREE.Group(), body = new THREE.Group();
  applyNode(root, pose.n[C.root]); applyNode(body, pose.n.Body_Pivot);
  frame.add(root); root.add(body);
  const set = buildProps(name, frame, held ? body : null);
  poseProps(name, set, t, pose.k);
  if (C.held) for (const [n, o] of Object.entries(set.nodes)) if (C.held.test(n)) o.visible = false;
  if (C.lay[name]) {
    const lay = new THREE.Group(), on = body.children.filter((o) => { const k = !/Bite/.test((set.parts.find(({ m }) => m === o) || { p: { name: '' } }).p.name); o.visible = k; return k; }), q = new THREE.Quaternion(), box = new THREE.Box3(), c = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
    frame.updateMatrixWorld(true);
    const inv = frame.matrixWorld.clone().invert();
    frame.add(lay);
    for (const o of on) lay.attach(o);
    lay.updateMatrixWorld(true);
    // 紙の面（いちばん多くの面が向いている向き）を上へ。筆は横に寝かせる
    if (C.lay[name] === 'pages') {
      const leaf = set.parts.find(({ p }) => C.pages.test(p.name) && !p.node.startsWith('Scene')).m, no = leaf.geometry.attributes.normal, M = new THREE.Matrix4().multiplyMatrices(inv, leaf.matrixWorld);
      for (let i = 0; i < no.count; i++) { v.fromBufferAttribute(no, i).transformDirection(M); n.sub(v); }
      q.setFromUnitVectors(n.normalize(), new THREE.Vector3(0, 1, 0));
    } else if (C.lay[name] === 'brush') q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    lay.quaternion.copy(q);
    lay.updateMatrixWorld(true);
    box.setFromObject(lay, true).applyMatrix4(inv); box.getCenter(c);
    lay.userData.box = box;
    const [x, z] = C.layAt[name];
    lay.position.set(x - c.x, C.deskY + 0.004 - box.min.y, z - c.z);
  }
  g.userData.people = Object.entries(set.nodes).filter(([n]) => /^N_.*_Root$/.test(n)).map(([, o]) => o);
  return g;
}

return { META, buffer, partMesh, applyNode, applyKeys, build, pose: poseMan, react, props: manProps, bed: (look) => manProps(C.bedSet || 'bed', look), start: startScene, stop: stopScene, length: sceneLength, sleep: C.sleep };
}

export { makeMan, FPS };
