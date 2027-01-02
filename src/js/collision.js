// 当たり判定（Collision System）
// - StaticCollider : 建物・木・岩・柵など動かない物。回転できる箱（OBB）か円
// - DynamicCollider: プレイヤーや住民など動く物。円（上から見た足元）
// - CollisionSystem: 両者の衝突を検知し、動く物が静的な物の中に入らないように移動を制限する
//
// 判定は上から見た2D（x-z平面）で行い、高さ h はカメラのめり込み防止とマップ表示に使う。
// 移動は「小さな歩幅に分割 → 押し出し」を繰り返すので、速く動いても斜めに動いても
// 薄い柵や角をすり抜けない。押し出しきれなかった場合は直前の安全な位置に戻す。

class StaticCollider {
  // shape: 'box' は中心(x,z)・幅w・奥行きd・回転rot（y軸、ラジアン）、'circle' は中心と半径r
  constructor({ shape = 'box', x, z, w = 1, d = 1, r = 0.5, rot = 0, h = 4, tag = '' }) {
    this.shape = shape;
    this.x = x; this.z = z;
    this.hw = w / 2; this.hd = d / 2; this.r = r;
    this.rot = rot; this.h = h; this.tag = tag;
    this.cos = Math.cos(rot); this.sin = Math.sin(rot);
    // 上から見た外接矩形（broadphase・マップ表示用）
    if (shape === 'circle') {
      this.x0 = x - r; this.x1 = x + r; this.z0 = z - r; this.z1 = z + r;
    } else {
      const ex = Math.abs(this.cos) * this.hw + Math.abs(this.sin) * this.hd;
      const ez = Math.abs(this.sin) * this.hw + Math.abs(this.cos) * this.hd;
      this.x0 = x - ex; this.x1 = x + ex; this.z0 = z - ez; this.z1 = z + ez;
    }
  }
  // ワールド座標 → 箱のローカル座標（three.js の rotation.y と同じ向き）
  toLocal(px, pz) {
    const dx = px - this.x, dz = pz - this.z;
    return [this.cos * dx - this.sin * dz, this.sin * dx + this.cos * dz];
  }
  toWorld(lx, lz) {
    return [this.x + this.cos * lx + this.sin * lz, this.z - this.sin * lx + this.cos * lz];
  }
  // 円（中心p・半径rad）との衝突。重なっていれば押し出しベクトル {nx,nz,depth} を返す
  contact(px, pz, rad) {
    if (this.off) return null;      // しまってある道具
    if (this.shape === 'circle') {
      const dx = px - this.x, dz = pz - this.z;
      const d = Math.hypot(dx, dz), min = this.r + rad;
      if (d >= min) return null;
      if (d < 1e-6) return { nx: 0, nz: 1, depth: min };
      return { nx: dx / d, nz: dz / d, depth: min - d };
    }
    const [lx, lz] = this.toLocal(px, pz);
    const cx = Math.max(-this.hw, Math.min(lx, this.hw));
    const cz = Math.max(-this.hd, Math.min(lz, this.hd));
    const dx = lx - cx, dz = lz - cz;
    const d2 = dx * dx + dz * dz;
    let lnx, lnz, depth;
    if (d2 > 1e-12) {
      if (d2 >= rad * rad) return null;
      const d = Math.sqrt(d2);
      lnx = dx / d; lnz = dz / d; depth = rad - d;
    } else {
      // 中心が箱の内側：いちばん近い面から外へ出す
      const px0 = lx + this.hw, px1 = this.hw - lx, pz0 = lz + this.hd, pz1 = this.hd - lz;
      const m = Math.min(px0, px1, pz0, pz1);
      if (m === px0) { lnx = -1; lnz = 0; } else if (m === px1) { lnx = 1; lnz = 0; } else if (m === pz0) { lnx = 0; lnz = -1; } else { lnx = 0; lnz = 1; }
      depth = m + rad;
    }
    // 法線をワールドの向きに戻す
    return { nx: this.cos * lnx + this.sin * lnz, nz: -this.sin * lnx + this.cos * lnz, depth };
  }
  // 光線（2D始点・方向、高さ付き）との交差距離。当たらなければ Infinity
  raycast(o, dir, maxT) {
    if (this.off) return Infinity;
    // 高さ方向のスラブ
    let tmin = 0, tmax = maxT;
    if (Math.abs(dir.y) < 1e-6) { if (o.y < 0 || o.y > this.h) return Infinity; }
    else {
      let t1 = (0 - o.y) / dir.y, t2 = (this.h - o.y) / dir.y;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }
    if (this.shape === 'circle') {
      const ox = o.x - this.x, oz = o.z - this.z;
      const a = dir.x * dir.x + dir.z * dir.z;
      if (a < 1e-12) return ox * ox + oz * oz <= this.r * this.r ? tmin : Infinity;
      const b = 2 * (ox * dir.x + oz * dir.z), c = ox * ox + oz * oz - this.r * this.r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) return Infinity;
      const s = Math.sqrt(disc);
      const t1 = (-b - s) / (2 * a), t2 = (-b + s) / (2 * a);
      const lo = Math.max(tmin, t1), hi = Math.min(tmax, t2);
      return lo <= hi ? lo : Infinity;
    }
    const [lx, lz] = this.toLocal(o.x, o.z);
    const ldx = this.cos * dir.x - this.sin * dir.z, ldz = this.sin * dir.x + this.cos * dir.z;
    for (const [p, d, hw] of [[lx, ldx, this.hw], [lz, ldz, this.hd]]) {
      if (Math.abs(d) < 1e-9) { if (p < -hw || p > hw) return Infinity; continue; }
      let t1 = (-hw - p) / d, t2 = (hw - p) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }
    return tmin;
  }
}

class DynamicCollider {
  constructor(radius = 0.45, tag = 'player') {
    this.radius = radius;
    this.tag = tag;
    this.contacts = []; // 直近の移動でぶつかった StaticCollider
  }
}

const CELL = 4; // 空間ハッシュの1マスの大きさ（m）

class CollisionSystem {
  constructor() {
    this.statics = [];
    this.grid = new Map();
  }
  addStatic(def) {
    const c = def instanceof StaticCollider ? def : new StaticCollider(def);
    this.statics.push(c);
    for (let i = Math.floor(c.x0 / CELL); i <= Math.floor(c.x1 / CELL); i++)
      for (let k = Math.floor(c.z0 / CELL); k <= Math.floor(c.z1 / CELL); k++) {
        const key = i * 100003 + k;
        if (!this.grid.has(key)) this.grid.set(key, []);
        this.grid.get(key).push(c);
      }
    return c;
  }
  box(x, z, w, d, h = 4, rot = 0, tag = '') { return this.addStatic({ shape: 'box', x, z, w, d, h, rot, tag }); }
  circle(x, z, r, h = 3, tag = '') { return this.addStatic({ shape: 'circle', x, z, r, h, tag }); }

  // 円の近くにある静的コライダー（broadphase）
  near(x, z, rad) {
    const out = new Set();
    for (let i = Math.floor((x - rad) / CELL); i <= Math.floor((x + rad) / CELL); i++)
      for (let k = Math.floor((z - rad) / CELL); k <= Math.floor((z + rad) / CELL); k++) {
        const list = this.grid.get(i * 100003 + k);
        if (list) for (const c of list) out.add(c);
      }
    return out;
  }
  // 衝突検知：位置 (x,z) の半径 rad の円が、どれかに重なっているか
  overlaps(x, z, rad) {
    for (const c of this.near(x, z, rad)) {
      const h = c.contact(x, z, rad);
      if (h && h.depth > 1e-4) return true;
    }
    return false;
  }
  // 重なりを押し出す（複数の箱に同時に触れても、何回か繰り返して全部から出す）
  resolve(pos, rad, contacts) {
    for (let iter = 0; iter < 6; iter++) {
      let moved = false;
      for (const c of this.near(pos.x, pos.z, rad + 0.5)) {
        const h = c.contact(pos.x, pos.z, rad);
        if (!h) continue;
        pos.x += h.nx * (h.depth + 1e-4);
        pos.z += h.nz * (h.depth + 1e-4);
        if (contacts && !contacts.includes(c)) contacts.push(c);
        moved = true;
      }
      if (!moved) return true;
    }
    return !this.overlaps(pos.x, pos.z, rad);
  }
  // 動く物を (dx,dz) だけ動かす。壁に沿って滑り、すり抜けない
  move(pos, dx, dz, rad, bounds, contacts) {
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / (rad * 0.4)));
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      const safeX = pos.x, safeZ = pos.z;
      pos.x += sx; pos.z += sz;
      if (bounds) {
        pos.x = Math.min(bounds.maxX, Math.max(bounds.minX, pos.x));
        pos.z = Math.min(bounds.maxZ, Math.max(bounds.minZ, pos.z));
      }
      if (!this.resolve(pos, rad, contacts)) {
        // 押し出せない狭い所：この歩幅は動かない
        pos.x = safeX; pos.z = safeZ;
        break;
      }
      // 高い段差（0.45m より高い）には上がれない。階段や坂なら上がれる
      if (this.heightAt && this.heightAt(pos.x, pos.z) - this.heightAt(safeX, safeZ) > 0.45) {
        pos.x = safeX; pos.z = safeZ;
        break;
      }
    }
    return pos;
  }
  // カメラ用：from→to の線上で最初に当たる距離
  raycast(from, to, minH = 2, skip = []) {
    const dir = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const len = Math.hypot(dir.x, dir.y, dir.z);
    dir.x /= len; dir.y /= len; dir.z /= len;
    let best = len;
    for (const c of this.statics) {
      if (c.h < minH || skip.includes(c.tag)) continue;
      const t = c.raycast(from, dir, best);
      if (t > 0.3 && t < best) best = t;
    }
    return best;
  }
}

// 当たり判定の確認用表示（?debug=collision または F2 キー）。見た目には影響しない
function buildDebugView(THREE, system) {
  const g = new THREE.Group();
  const colors = { building: 0xff5a5a, terrace: 0xff8a3a, stairs: 0xff8a3a, wall: 0xff5ad2, fence: 0xd25aff, tree: 0x3ac25a, rock: 0x8a7a6a, pillar: 0xffd23a, jar: 0x3a9aff, furniture: 0xff5a5a, npc: 0x3a9aff };
  for (const c of system.statics) {
    const color = colors[c.tag] ?? 0xffffff;
    const h = Math.min(c.h, 3);
    const geo = c.shape === 'circle' ? new THREE.CylinderGeometry(c.r, c.r, h, 24, 1, true) : new THREE.BoxGeometry(c.hw * 2, h, c.hd * 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false }));
    m.position.set(c.x, h / 2 + 0.02, c.z);
    m.rotation.y = c.rot;
    m.renderOrder = 10;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color }));
    m.add(e);
    g.add(m);
  }
  return g;
}


export {
  StaticCollider,
  DynamicCollider,
  CollisionSystem,
  buildDebugView,
};
