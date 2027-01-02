// 道案内の矢印：街の中心（十字路）から、自分の身分の体験場所まで道の上に矢印を並べる
import * as THREE from '../lib/three.module.min.js';

// 各体験場所までの道すじ（x, z）。道路の上を通り、当たり判定にぶつからない位置を選んである
const ROUTES = {
  hall: [[0, 8.25], [0, -30], [0, -56.0]],
  kitchen: [[0, 8.25], [0, -36.5], [12, -46.5], [28, -46.2], [32.7, -45.4], [32.7, -47.4]],
  yangban: [[0, 8.25], [0, 28.5], [-38.2, 28.5], [-38.2, 18], [-54.6, 13.8], [-57.1, 11.5]],
  seodang: [[0, 8.25], [0, 28.5], [-17, 28.5], [-17, 42.5], [-26.5, 42.5]],
  clinic: [[0, 8.25], [11.5, 8.25], [11.5, -8.1]],
  interp: [[0, 8.25], [36.9, 8.25], [36.9, 0.6], [30, 2.3], [24.9, 2.3]],
  shop: [[0, 8.25], [0, 31.75], [22, 31.75], [22, 21.6]],
  house: [[0, 8.25], [0, 31.75], [12, 31.75], [12.4, 37], [12.6, 43], [14.6, 45.4], [24.1, 45]],
};

const SPACING = 2.6;

// 角の丸いやじるし（シェブロン）の形
function arrowShape() {
  const s = new THREE.Shape();
  const w = 0.62, t = 0.3, len = 0.55;
  s.moveTo(0, len);
  s.quadraticCurveTo(0.06, len + 0.04, 0.12, len - 0.04);
  s.lineTo(w, 0.02);
  s.quadraticCurveTo(w + 0.06, -0.06, w - 0.06, -0.12);
  s.lineTo(w - t * 0.95, -0.12);
  s.lineTo(0, len - t * 1.25);
  s.lineTo(-(w - t * 0.95), -0.12);
  s.quadraticCurveTo(-w - 0.06, -0.06, -w, 0.02);
  s.lineTo(-0.12, len - 0.04);
  s.quadraticCurveTo(-0.06, len + 0.04, 0, len);
  return s;
}
let sharedGeo = null;

function buildGuide(buildingIds, color = 0xf0af3f) {
  const group = new THREE.Group();
  group.name = 'guide';
  if (!sharedGeo) {
    sharedGeo = new THREE.ShapeGeometry(arrowShape(), 8);
    sharedGeo.rotateX(-Math.PI / 2); // 地面に寝かせる（先端が -z 方向）
  }
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, fog: true });
  const seen = new Set(); // 同じ道を通るときに矢印を重ねない
  const arrows = [];
  for (const id of buildingIds) {
    const pts = ROUTES[id];
    if (!pts) continue;
    let dist = 0; // 出発点からの距離（流れるアニメーション用）
    let carry = SPACING * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const L = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(-(x1 - x0), -(z1 - z0));
      for (let d = carry; d < L - 0.3; d += SPACING) {
        const x = x0 + ((x1 - x0) * d) / L, z = z0 + ((z1 - z0) * d) / L;
        const key = `${Math.round(x * 2)}|${Math.round(z * 2)}|${Math.round(yaw * 10)}`;
        if (!seen.has(key)) {
          seen.add(key);
          const a = new THREE.Mesh(sharedGeo, m);
          a.position.set(x, 0.05, z);
          a.rotation.y = yaw;
          a.renderOrder = 2;
          a.userData.d = dist + d;
          group.add(a);
          arrows.push(a);
        }
        carry = d + SPACING - L;
      }
      if (carry < 0) carry = 0;
      dist += L;
    }
  }
  group.userData.arrows = arrows;
  group.userData.mat = m;
  return group;
}

// 矢印が行き先に向かって波のように光る
function animateGuide(group, t) {
  if (!group) return;
  for (const a of group.userData.arrows) {
    const w = 0.5 + 0.5 * Math.sin(a.userData.d * 0.45 - t * 4);
    const s = 0.85 + 0.25 * w;
    a.scale.set(s, 1, s);
    a.position.y = 0.05 + 0.03 * w;
  }
}


// ---------------- プレイヤーの今いる場所からの道案内 ----------------
// 当たり判定から「歩けるマス」の地図を作り、A* で道を探す。段差（0.45m より高い）は越えない。
// 道に沿って矢印を並べ、足もとには行き先の方を向く大きな矢印を出す（歩くと向きが変わる）。
class PathGuide {
  constructor(world, bounds, { cell = 0.7, clear = 0.42 } = {}) {
    this.world = world;
    this.sys = world.collision;
    this.cell = cell;
    this.clear = clear;
    this.x0 = bounds.minX; this.z0 = bounds.minZ;
    this.nx = Math.ceil((bounds.maxX - bounds.minX) / cell);
    this.nz = Math.ceil((bounds.maxZ - bounds.minZ) / cell);
    const n = this.nx * this.nz;
    this.free = new Uint8Array(n);
    this.h = new Float32Array(n);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = this.x0 + (i + 0.5) * cell, z = this.z0 + (j + 0.5) * cell;
      const k = j * this.nx + i;
      this.free[k] = this.sys.overlaps(x, z, clear) ? 0 : 1;
      this.h[k] = world.groundHeight ? world.groundHeight(x, z) : 0;
    }
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.closed = new Uint8Array(n); this.stamp = new Uint32Array(n); this.run = 0;
    // 表示
    this.group = new THREE.Group();
    this.group.name = 'pathGuide';
    if (!sharedGeo) { sharedGeo = new THREE.ShapeGeometry(arrowShape(), 8); sharedGeo.rotateX(-Math.PI / 2); }
    this.mat = new THREE.MeshBasicMaterial({ color: 0xf6a96b, transparent: true, opacity: 0.95, depthWrite: false, fog: true });
    this.arrows = [];
    for (let i = 0; i < 36; i++) {
      const a = new THREE.Mesh(sharedGeo, this.mat);
      a.renderOrder = 2; a.visible = false;
      this.group.add(a); this.arrows.push(a);
    }
    const pm = new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
    this.pointer = new THREE.Mesh(sharedGeo, pm);
    this.pointer.scale.setScalar(1.25);
    this.pointer.renderOrder = 5;
    this.pointer.visible = false;
    this.group.add(this.pointer);
    this.target = null;
    this.path = null;
    this.timer = 0;
    this.last = new THREE.Vector2(1e9, 1e9);
    this.dist = 0;
  }
  // 道具が出たり、しまわれたりした所を調べなおす
  refresh(boxes) {
    for (const b of boxes) {
      const R = this.clear + this.cell, i1 = Math.min(this.nx - 1, Math.floor((b.x1 + R - this.x0) / this.cell)), j1 = Math.min(this.nz - 1, Math.floor((b.z1 + R - this.z0) / this.cell));
      for (let j = Math.max(0, Math.floor((b.z0 - R - this.z0) / this.cell)); j <= j1; j++) for (let i = Math.max(0, Math.floor((b.x0 - R - this.x0) / this.cell)); i <= i1; i++) {
        this.free[j * this.nx + i] = this.sys.overlaps(this.x0 + (i + 0.5) * this.cell, this.z0 + (j + 0.5) * this.cell, this.clear) ? 0 : 1;
      }
    }
    this.path = null; this.timer = 0; this.last.set(1e9, 1e9);
  }
  idx(x, z) {
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1;
    return j * this.nx + i;
  }
  center(k) { return [this.x0 + ((k % this.nx) + 0.5) * this.cell, this.z0 + (Math.floor(k / this.nx) + 0.5) * this.cell]; }
  // 近くの歩けるマスを探す
  snap(x, z) {
    const k0 = this.idx(x, z);
    if (k0 >= 0 && this.free[k0]) return k0;
    const i0 = Math.floor((x - this.x0) / this.cell), j0 = Math.floor((z - this.z0) / this.cell);
    for (let r = 1; r < 8; r++) {
      let best = -1, bd = Infinity;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = i0 + di, j = j0 + dj;
        if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
        const k = j * this.nx + i;
        if (!this.free[k]) continue;
        const [cx, cz] = this.center(k);
        const d = (cx - x) ** 2 + (cz - z) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  findPath(sx, sz, tx, tz) {
    const s = this.snap(sx, sz), t = this.snap(tx, tz);
    if (s < 0 || t < 0) return null;
    const run = ++this.run, nx = this.nx, c = this.cell;
    const heap = [];
    const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const [txc, tzc] = this.center(t);
    const hfun = (k) => { const [x, z] = this.center(k); return Math.hypot(x - txc, z - tzc); };
    this.stamp[s] = run; this.g[s] = 0; this.from[s] = -1; this.closed[s] = 0;
    push(s, hfun(s));
    const N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let found = false, iter = 0;
    while (heap.length && iter++ < 60000) {
      const [, k] = pop();
      if (this.stamp[k] === run && this.closed[k]) continue;
      this.closed[k] = 1;
      if (k === t) { found = true; break; }
      const i = k % nx, j = (k / nx) | 0;
      for (const [di, dj, w] of N) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= nx || jj >= this.nz) continue;
        const q = jj * nx + ii;
        if (!this.free[q]) continue;
        if (di && dj && (!this.free[j * nx + ii] || !this.free[jj * nx + i])) continue;
        if (Math.abs(this.h[q] - this.h[k]) > 0.75) continue;
        const ng = this.g[k] + w * c;
        if (this.stamp[q] !== run) { this.stamp[q] = run; this.closed[q] = 0; this.g[q] = Infinity; }
        if (this.closed[q] || ng >= this.g[q]) continue;
        this.g[q] = ng; this.from[q] = k;
        push(q, ng + hfun(q));
      }
    }
    if (!found) return null;
    const cells = [];
    for (let k = t; k >= 0; k = this.from[k]) cells.push(this.center(k));
    cells.reverse();
    cells[0] = [sx, sz];
    cells.push([tx, tz]);
    return this.smooth(cells);
  }
  // まっすぐ歩けるところは点を省く
  clearLine(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let ph = this.world.groundHeight ? this.world.groundHeight(a[0], a[1]) : 0;
    for (let d = 0.3; d < L; d += 0.3) {
      const x = a[0] + ((b[0] - a[0]) * d) / L, z = a[1] + ((b[1] - a[1]) * d) / L;
      if (this.sys.overlaps(x, z, this.clear)) return false;
      const h = this.world.groundHeight ? this.world.groundHeight(x, z) : 0;
      if (Math.abs(h - ph) > 0.3) return false;
      ph = h;
    }
    return true;
  }
  smooth(pts) {
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.clearLine(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }
  setTarget(t) {
    const same = t && this.target && t.x === this.target.x && t.z === this.target.z;
    this.target = t || null;
    if (!same) { this.path = null; this.timer = 0; this.last.set(1e9, 1e9); }
  }
  update(dt, time, pos) {
    const show = !!this.target;
    if (!show) { for (const a of this.arrows) a.visible = false; this.pointer.visible = false; this.path = null; return; }
    const tx = this.target.x, tz = this.target.z;
    const near = Math.hypot(tx - pos.x, tz - pos.z) < 1.6;
    this.timer -= dt;
    if (!near && (this.timer <= 0 || this.last.distanceTo(new THREE.Vector2(pos.x, pos.z)) > 1.2)) {
      this.timer = 0.5;
      this.last.set(pos.x, pos.z);
      this.path = this.findPath(pos.x, pos.z, tx, tz) || [[pos.x, pos.z], [tx, tz]];
      this.dist = 0;
      for (let i = 1; i < this.path.length; i++) this.dist += Math.hypot(this.path[i][0] - this.path[i - 1][0], this.path[i][1] - this.path[i - 1][1]);
    }
    if (near || !this.path) { for (const a of this.arrows) a.visible = false; this.pointer.visible = false; this.dist = near ? 0 : this.dist; return; }
    // 道の始まりを今の位置にする
    const path = this.path.slice();
    path[0] = [pos.x, pos.z];
    let n = 0, d0 = 1.9, acc = 0;
    const gh = (x, z) => (this.world.groundHeight ? this.world.groundHeight(x, z) : 0);
    for (let i = 0; i < path.length - 1 && n < this.arrows.length; i++) {
      const [x0, z0] = path[i], [x1, z1] = path[i + 1];
      const L = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(-(x1 - x0), -(z1 - z0));
      for (let d = d0; d < L - 0.4 && n < this.arrows.length; d += 2.2) {
        const a = this.arrows[n++];
        const x = x0 + ((x1 - x0) * d) / L, z = z0 + ((z1 - z0) * d) / L;
        const w = 0.5 + 0.5 * Math.sin((acc + d) * 0.45 - time * 4);
        a.visible = true;
        a.position.set(x, gh(x, z) + 0.06 + 0.03 * w, z);
        a.rotation.y = yaw;
        const sc = 0.85 + 0.25 * w;
        a.scale.set(sc, 1, sc);
        d0 = d + 2.2 - L;
      }
      if (d0 < 0) d0 = 0.4;
      acc += L;
    }
    for (let i = n; i < this.arrows.length; i++) this.arrows[i].visible = false;
    // 足もとの大きな矢印：次に向かう点の方を向く
    let nxp = path[1];
    for (let i = 1; i < path.length; i++) { nxp = path[i]; if (Math.hypot(path[i][0] - pos.x, path[i][1] - pos.z) > 0.8) break; }
    const dx = nxp[0] - pos.x, dz = nxp[1] - pos.z, L = Math.hypot(dx, dz) || 1;
    const bob = 0.15 * Math.sin(time * 5);
    this.pointer.visible = true;
    this.pointer.position.set(pos.x + (dx / L) * (1.35 + bob), (pos.y || 0) + 0.12, pos.z + (dz / L) * (1.35 + bob));
    this.pointer.rotation.y = Math.atan2(-dx, -dz);
  }
}


export {
  ROUTES,
  buildGuide,
  animateGuide,
  PathGuide,
};
