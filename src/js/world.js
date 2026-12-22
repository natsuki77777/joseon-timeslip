// 3Dの街（王宮・両班の屋敷・書堂・中人の街・市場・庶民の村）
import * as THREE from '../lib/three.module.min.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { mat, roundBox, sphere, cylinder, smoothLathe, curvedRoof, thatchRoof, blobSphere, TEX, texMat, mesh } from './geo.js';
import { CollisionSystem } from './collision.js';

const C = {
  column: 0xa8473b, wood: 0x9a6a4a, darkWood: 0x6e4a33, stone: 0xd8d2c6, stoneDark: 0xbdb5a8,
  plaster: 0xf3ead9, ridge: 0x4d5563, mud: 0xd9bf98, leaf: 0x8fca72, leaf2: 0x7fbf6a, pine: 0x5f9a6a, trunk: 0x8a6448,
};

// 清紗灯籠の材質（赤と青）。夜に明るくするため、どこからでも同じものを取り出せるようにする
function lanternMaterials() {
  const red = mat(0xd9564a, { emissive: 0xd9564a, emissiveIntensity: 0.35, roughness: 0.7 });
  const blue = mat(0x3f6fa8, { emissive: 0x3f6fa8, emissiveIntensity: 0.2, roughness: 0.7 });
  red.userData.base = 0.35; blue.userData.base = 0.2;
  return [red, blue];
}

class World {
  constructor() {
    this.group = new THREE.Group();
    this.static = new THREE.Group(); // あとで材質ごとにまとめて描画を軽くする
    this.dynamic = new THREE.Group();
    this.group.add(this.static, this.dynamic);
    this.collision = new CollisionSystem(); // 建物・木・岩・柵の Static Collider
    this.floors = [];
    this.collision.heightAt = (x, z) => this.groundHeight(x, z);
    this.clouds = [];
    this.markers = [];
  }

  add(obj, x = 0, y = 0, z = 0, ry = 0, parent = this.static) {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    parent.add(obj);
    // 屋根の張り出し（カメラが屋根の中に入らないようにするための箱）
    const rb = obj.userData.roofBox;
    if (rb) {
      const swap = Math.abs(Math.sin(ry)) > 0.7;
      const hw = swap ? rb.hd : rb.hw, hd = swap ? rb.hw : rb.hd;
      (this.roofBoxes || (this.roofBoxes = [])).push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0: y + rb.y0, y1: y + rb.y1 });
    }
    return obj;
  }
  // 歩ける高さ（基壇・階段）。床は一定の高さ、坂は z に沿って高さが変わる
  addFloor(x0, x1, z0, z1, h) { this.floors.push({ x0, x1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), h }); }
  addRamp(x0, x1, zA, zB, hA, hB) { this.floors.push({ x0, x1, z0: Math.min(zA, zB), z1: Math.max(zA, zB), zA, zB, hA, hB }); }
  groundHeight(x, z) {
    let h = 0;
    for (const f of this.floors) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const v = f.zA === undefined ? f.h : f.hA + ((z - f.zA) / (f.zB - f.zA)) * (f.hB - f.hA);
      if (v > h) h = v;
    }
    return h;
  }
  // 静的コライダー一覧（各要素は x0,x1,z0,z1 の外接矩形と高さ h を持つ。マップ表示にも使う）
  get colliders() { return this.collision.statics; }
  // 箱の当たり判定。見た目の足元（基壇・壁・柱）に合わせる。rot は建物の向き
  collide(cx, cz, w, d, h = 4, rot = 0, tag = '') {
    return this.collision.box(cx, cz, w, d, h, rot, tag);
  }
  // 円の当たり判定（木の幹・甕・柱・石など丸い物）
  collideCircle(cx, cz, r, h = 3, tag = '') {
    return this.collision.circle(cx, cz, r, h, tag);
  }
  // 韓屋の当たり判定：屋根の張り出しは含めず、基壇（足元）だけ。軒下・建物の前は歩ける
  hanokCollider(x, z, w, d, h, rot = 0, tag = 'building') {
    return this.collide(x, z, w + 1, d + 1, h, rot, tag);
  }

  build() {
    this.ground();
    this.sky();
    this.palace();
    this.yangbanHouse();
    this.seodang();
    this.junginQuarter();
    this.market();
    this.farmerStall();
    this.village();
    this.nature();
    this.mergeStatic();
    return this;
  }

  // ---------------- 地面と空 ----------------
  ground() {
    const g = mesh(new THREE.PlaneGeometry(260, 280), texMat(TEX.grass, 0xffffff, [40, 44]), { cast: false });
    g.rotation.x = -Math.PI / 2;
    g.position.set(0, 0, -14);
    this.group.add(g);
    const road = (x0, x1, z0, z1) => {
      const w = x1 - x0, d = z1 - z0;
      const r = mesh(new THREE.PlaneGeometry(w, d), texMat(TEX.road, 0xffffff, [w / 6, d / 6]), { cast: false });
      r.rotation.x = -Math.PI / 2;
      r.position.set((x0 + x1) / 2, 0.015, (z0 + z1) / 2);
      this.group.add(r);
    };
    road(-3, 3, -30, 58);
    road(-42, 42, 6.5, 10);
    road(-12, 42, 30.5, 33);
    // 王宮の石畳の庭
    const court = mesh(new THREE.PlaneGeometry(52, 50), texMat(TEX.stone, 0xffffff, [7, 7]), { cast: false });
    court.rotation.x = -Math.PI / 2;
    court.position.set(0, 0.02, -55);
    this.group.add(court);
    // 王宮前の広場
    const plaza = mesh(new THREE.PlaneGeometry(30, 10), texMat(TEX.stone, 0xf4efe6, [4, 1.4]), { cast: false });
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.018, -24);
    this.group.add(plaza);
  }

  sky() {
    // 上が水色、地平線がクリーム色のグラデーションの空
    const geo = new THREE.SphereGeometry(400, 32, 16);
    const top = new THREE.Color(0x8cc0ff), mid = new THREE.Color(0xcfe5ff), bottom = new THREE.Color(0xfff8e6);
    const cols = [];
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 400;
      const c = y > 0.15 ? mid.clone().lerp(top, Math.min(1, (y - 0.15) / 0.6)) : bottom.clone().lerp(mid, Math.max(0, (y + 0.05) / 0.2));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const skyM = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
    const sky = new THREE.Mesh(geo, skyM);
    sky.renderOrder = -1;
    this.skyMesh = sky;
    this.group.add(sky);
    // 雲
    const cloudM = mat(0xffffff, { roughness: 1, emissive: 0xfff3e2, emissiveIntensity: 0.35 });
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Group();
      const n = 3 + (i % 3);
      for (let k = 0; k < n; k++) {
        const b = mesh(blobSphere(2.5 + (k % 2) * 1.2, k + i), cloudM, { cast: false, receive: false });
        b.position.set(k * 3 - n * 1.5, (k % 2) * 1.2, (k % 3) * 0.8);
        c.add(b);
      }
      const ang = (i / 14) * Math.PI * 2;
      c.position.set(Math.cos(ang) * (90 + (i % 4) * 20), 38 + (i % 5) * 5, Math.sin(ang) * (90 + (i % 3) * 25) - 20);
      c.userData.speed = 0.6 + (i % 4) * 0.25;
      this.clouds.push(c);
      this.dynamic.add(c);
    }
  }

  // ---------------- 建物の部品 ----------------
  // 韓屋（瓦屋根）。前面は +z。palace=true で丹青と大きな基壇
  hanok({ w, d, colH = 3, roofH = 2.6, lift = 0.7, palace = false, base = 0.6, overhang = 1.6, ridgeX = 0.62, walls = 'lattice', door = null }) {
    const g = new THREE.Group();
    const baseM = texMat(TEX.stone, 0xffffff, [w / 8, 1]);
    const b = mesh(roundBox(w + 1, base, d + 1, 0.12), baseM);
    b.position.y = base / 2;
    g.add(b);
    // 柱
    const colM = mat(palace ? C.column : C.wood, { roughness: 0.7 });
    const nx = Math.max(2, Math.round(w / 3) + 1), nz = Math.max(2, Math.round(d / 3) + 1);
    const colGeo = cylinder(0.2, 0.24, colH, 24);
    const stoneGeo = smoothLathe([[0.001, 0], [0.34, 0], [0.36, 0.1], [0.28, 0.2], [0.001, 0.21]], 24, 12, 'colbase');
    const stoneM = mat(C.stoneDark);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      if (i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
      const x = -w / 2 + (w * i) / (nx - 1), z = -d / 2 + (d * k) / (nz - 1);
      const c = mesh(colGeo, colM);
      c.position.set(x, base + colH / 2, z);
      g.add(c);
      const s = mesh(stoneGeo, stoneM);
      s.position.set(x, base, z);
      g.add(s);
    }
    // 壁（前面は障子の格子、ほかはしっくい）
    const wallM = texMat(TEX.plaster, 0xffffff);
    const latM = texMat(TEX.lattice, 0xffffff, [Math.max(1, nx - 1) * 2, 1]);
    const inset = 0.35;
    const front = mesh(roundBox(w - 0.2, colH - 0.5, 0.16, 0.05), walls === 'lattice' ? latM : wallM);
    front.position.set(0, base + colH / 2 - 0.15, d / 2 - inset);
    g.add(front);
    // 格子の上の小壁（梁までふさいで、屋根と壁のすき間をなくす）
    const frieze = mesh(roundBox(w - 0.2, 0.62, 0.18, 0.04), wallM);
    frieze.position.set(0, base + colH - 0.12, d / 2 - inset);
    g.add(frieze);
    const back = mesh(roundBox(w - 0.2, colH + 0.15, 0.16, 0.05), wallM);
    back.position.set(0, base + (colH + 0.15) / 2, -d / 2 + inset);
    g.add(back);
    for (const s of [-1, 1]) {
      const side = mesh(roundBox(0.16, colH + 0.15, d - inset * 2 + 0.02, 0.05), wallM);
      side.position.set(s * (w / 2 - inset), base + (colH + 0.15) / 2, 0);
      g.add(side);
    }
    // 壁の上から梁・屋根の下までをふさぐ板（軒の内側のすき間）
    const soffit = mesh(roundBox(w + 0.5, 0.08, d + 0.5, 0.03), mat(0x8a6448));
    soffit.position.y = base + colH + 0.3;
    g.add(soffit);
    // 梁と丹青の帯
    const beamM = palace ? texMat(TEX.dancheong, 0xffffff, [w / 3, 1]) : mat(C.darkWood);
    const beamF = mesh(roundBox(w + 0.6, 0.45, 0.4, 0.1), beamM);
    beamF.position.set(0, base + colH + 0.1, d / 2);
    g.add(beamF);
    const beamB = beamF.clone(); beamB.position.z = -d / 2; g.add(beamB);
    for (const s of [-1, 1]) {
      const bs = mesh(roundBox(0.4, 0.45, d + 0.6, 0.1), palace ? texMat(TEX.dancheong, 0xffffff, [d / 3, 1]) : mat(C.darkWood));
      bs.position.set(s * w / 2, base + colH + 0.1, 0);
      g.add(bs);
    }
    // 屋根
    const roof = this.roof(w + overhang * 2, d + overhang * 2, roofH, lift, ridgeX);
    roof.position.y = base + colH + 0.3 + roofH / 2;
    g.add(roof);
    g.userData.top = base + colH + 0.3 + roofH;
    g.userData.roofBox = { hw: w / 2 + overhang, hd: d / 2 + overhang, y0: base + colH - 0.3, y1: g.userData.top + 0.3 };
    this.hanokDetails(g, { w, d, colH, base, overhang, palace, nx, nz });
    if (!palace && base >= 0.4 && walls === 'lattice') this.maru(g, w, d, base, inset);
    if (door) g.add(this.makeDoor(door, Math.min(2.2, w * 0.3), colH - 0.6, base + (colH - 0.6) / 2, d / 2 - inset + 0.14, palace));
    return g;
  }

  // 韓屋の細部：軒下の垂木の先、宮殿の組物（공포）、清紗灯籠、民家の煙突
  hanokDetails(g, { w, d, colH, base, overhang, palace, nx, nz }) {
    const eaveY = base + colH + 0.3;
    // 垂木（서까래）の丸い先端を、前後の軒下に並べる
    const rafterM = palace ? mat(0x4f8f7a, { roughness: 0.6 }) : mat(C.darkWood);
    const tipM = palace ? mat(0xf3d36b, { roughness: 0.5 }) : mat(0xc9a77a);
    const rafterGeo = cylinder(0.075, 0.075, overhang * 0.95, 12);
    const tipGeo = cylinder(0.08, 0.08, 0.03, 12);
    const span = w + overhang * 1.2;
    const n = Math.max(6, Math.round(span / 0.42));
    for (const side of [-1, 1]) {
      for (let i = 0; i <= n; i++) {
        const x = -span / 2 + (span * i) / n;
        const zc = side * (d / 2 + overhang * 0.5);
        const r = mesh(rafterGeo, rafterM, { cast: false });
        r.rotation.x = Math.PI / 2;
        r.position.set(x, eaveY - 0.1, zc);
        g.add(r);
        const tip = mesh(tipGeo, tipM, { cast: false });
        tip.rotation.x = Math.PI / 2;
        tip.position.set(x, eaveY - 0.1, zc + side * overhang * 0.48);
        g.add(tip);
      }
    }
    // 宮殿の柱の上の組物（緑と赤の段々）
    if (palace) {
      const b1 = roundBox(0.62, 0.22, 0.62, 0.06), b2 = roundBox(0.9, 0.18, 0.5, 0.06);
      const gM = mat(0x5f9c86, { roughness: 0.6 }), rM = mat(0xc8473b, { roughness: 0.6 });
      for (let i = 0; i < nx; i++) for (const z of [-d / 2, d / 2]) {
        const x = -w / 2 + (w * i) / (nx - 1);
        const a = mesh(b1, rM, { cast: false }); a.position.set(x, base + colH + 0.42, z); g.add(a);
        const b = mesh(b2, gM, { cast: false }); b.position.set(x, base + colH + 0.6, z); g.add(b);
      }
      // 正面の軒下に清紗灯籠（赤と青のちょうちん）を下げる
      for (let i = 0; i < nx - 1; i++) {
        if (nx > 3 && i % 2 === 1) continue;
        const x = -w / 2 + (w * (i + 0.5)) / (nx - 1);
        const l = this.lantern();
        l.position.set(x, base + colH - 0.15, d / 2 + 0.05);
        g.add(l);
      }
    } else {
      // 民家・屋敷の煙突（굴뚝）：基壇の後ろの角に低い土の煙突
      const ch = new THREE.Group();
      const body = mesh(smoothLathe([[0.001, 0], [0.32, 0], [0.3, 0.6], [0.26, 1.3], [0.24, 1.45], [0.001, 1.46]], 28, 16, 'chimney'), texMat(TEX.stone, 0xe9dcc6, [1, 1]));
      ch.add(body);
      const cap = mesh(roundBox(0.7, 0.12, 0.7, 0.05), mat(C.ridge));
      cap.position.y = 1.52;
      ch.add(cap);
      ch.position.set(w / 2 + 0.05, base, -d / 2 - 0.05);
      g.add(ch);
    }
  }

  // 툇마루（建物の前の細い板の縁側）と댓돌（くつぬぎ石）と、ぬいだはきもの
  maru(g, w, d, base, inset) {
    const plankM = mat(0xc29466, { roughness: 0.75 });
    const lineM = mat(0x8a6448, { roughness: 0.8 });
    const md = 0.7, mz = d / 2 - inset + 0.08 + md / 2;
    const deck = mesh(roundBox(w - 0.5, 0.12, md, 0.03), plankM);
    deck.position.set(0, base + 0.32, mz);
    g.add(deck);
    for (let i = 1; i < 4; i++) {
      const l = mesh(roundBox(w - 0.52, 0.125, 0.015, 0.005), lineM, { cast: false });
      l.position.set(0, base + 0.322, mz - md / 2 + (md * i) / 4);
      g.add(l);
    }
    for (const sx of [-1, 0, 1]) {
      const leg = mesh(roundBox(0.12, 0.3, 0.12, 0.03), lineM);
      leg.position.set(sx * (w / 2 - 0.5), base + 0.15, mz + md / 2 - 0.1);
      g.add(leg);
    }
    const stone = mesh(roundBox(1.4, 0.24, 0.6, 0.1), mat(C.stoneDark, { roughness: 0.9 }));
    stone.position.set(-w * 0.18, base + 0.12, d / 2 + 0.22);
    g.add(stone);
    // ぬいだはきもの（ひと組）
    const shoeM = mat(0xf4efe4, { roughness: 0.5 });
    for (const sx of [-0.13, 0.13]) {
      const sh = mesh(sphere(0.12, 16, 10), shoeM);
      sh.scale.set(0.75, 0.45, 1.6);
      sh.position.set(-w * 0.18 + sx, base + 0.27, d / 2 + 0.24);
      g.add(sh);
    }
  }

  // 井戸：石を積んだ丸い井戸と、つるべの木の枠
  well(x, z) {
    const g = new THREE.Group();
    const ring = mesh(smoothLathe([[0.6, 0], [0.95, 0], [0.98, 0.7], [0.9, 0.82], [0.62, 0.82], [0.6, 0.1]], 32, 12, 'well'), texMat(TEX.stone, 0xe6dfd2, [3, 1]));
    g.add(ring);
    const water = mesh(new THREE.CircleGeometry(0.6, 28), mat(0x5e8fa8, { roughness: 0.2, metalness: 0.1 }), { cast: false });
    water.rotation.x = -Math.PI / 2; water.position.y = 0.45; g.add(water);
    for (const s of [-1, 1]) {
      const post = mesh(cylinder(0.07, 0.08, 2.1, 12), mat(C.darkWood));
      post.position.set(s * 0.95, 1.05, 0); g.add(post);
    }
    const bar = mesh(cylinder(0.06, 0.06, 2.1, 12), mat(C.wood));
    bar.rotation.z = Math.PI / 2; bar.position.y = 1.95; g.add(bar);
    const rope = mesh(cylinder(0.015, 0.015, 1.1, 6), mat(0xc8a46e));
    rope.position.y = 1.4; g.add(rope);
    const bucket = mesh(cylinder(0.17, 0.13, 0.26, 16), mat(C.wood));
    bucket.position.y = 0.85; g.add(bucket);
    // 洗濯だらい
    const tub = mesh(smoothLathe([[0.001, 0], [0.45, 0], [0.55, 0.22], [0.5, 0.24], [0.001, 0.08]], 28, 8, 'tub'), mat(0xb27c56));
    tub.position.set(1.5, 0, 0.7); g.add(tub);
    this.add(g, x, 0, z);
    this.collideCircle(x, z, 1.0, 1, 'rock');
    this.collideCircle(x + 1.5, z + 0.7, 0.5, 0.3, 'jar');
  }

  // 開く扉（両開き）。中央の柱に寄せず、建物の正面中央に置く。mergeStatic で動く部品として取り出す
  makeDoor(id, width, height, y, z, palace = false) {
    const g = new THREE.Group();
    g.position.set(0, y, z);
    g.userData.door = id;
    const frameM = mat(palace ? C.column : C.darkWood, { roughness: 0.6 });
    const panelM = texMat(TEX.lattice, 0xfff7ea, [1, 1.4]);
    const leaves = [];
    // 扉の奥の暗い入口（開いたときに中が見える）
    const hole = mesh(roundBox(width, height, 0.04, 0.005), mat(0x2a2018, { roughness: 1 }), { cast: false });
    hole.position.z = -0.03;
    g.add(hole);
    for (const sd of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sd * width / 2, 0, 0);
      pivot.userData.baseX = sd * width / 2;
      pivot.userData.slide = width / 2;
      const leaf = new THREE.Group();
      leaf.position.x = -sd * width / 4;
      const fr = mesh(roundBox(width / 2 - 0.02, height, 0.08, 0.02), frameM, { cast: false });
      leaf.add(fr);
      const pn = mesh(roundBox(width / 2 - 0.16, height - 0.16, 0.06, 0.01), panelM, { cast: false });
      pn.position.z = 0.02;
      leaf.add(pn);
      const knob = mesh(sphere(0.045, 12, 8), mat(0xd9a441, { metalness: 0.4, roughness: 0.4 }), { cast: false });
      knob.position.set(-sd * (width / 4 - 0.12), 0, 0.07);
      leaf.add(knob);
      pivot.add(leaf);
      pivot.userData.side = sd;
      g.add(pivot);
      leaves.push(pivot);
    }
    g.userData.leaves = leaves;
    return g;
  }

  // 清紗灯籠：上が青、下が赤のやわらかく光るちょうちん
  lantern() {
    const l = new THREE.Group();
    const [red, blue] = lanternMaterials();
    const cord = mesh(cylinder(0.012, 0.012, 0.3, 6), mat(0x4a3426), { cast: false });
    cord.position.y = 0.15;
    l.add(cord);
    const top = mesh(smoothLathe([[0.001, 0.0], [0.16, -0.02], [0.2, -0.1], [0.2, -0.16], [0.001, -0.16]], 24, 10, 'lanternTop'), blue, { cast: false });
    l.add(top);
    const bodyM = mesh(smoothLathe([[0.001, -0.16], [0.2, -0.16], [0.24, -0.32], [0.2, -0.5], [0.12, -0.56], [0.001, -0.56]], 24, 14, 'lanternBody'), red, { cast: false });
    l.add(bodyM);
    const tassel = mesh(cylinder(0.03, 0.015, 0.18, 8), mat(0xf3c64f), { cast: false });
    tassel.position.y = -0.65;
    l.add(tassel);
    return l;
  }

  // 王宮の門を守るヘテ（獬豸）の石像
  haetae(x, z, ry) {
    const g = new THREE.Group();
    const stone = mat(0xcfc6b6, { roughness: 0.9 });
    const dark = mat(0x9f9584, { roughness: 0.9 });
    const ped = mesh(roundBox(1.3, 0.7, 1.7, 0.12), stone);
    ped.position.y = 0.35;
    g.add(ped);
    const body = mesh(smoothLathe([[0.001, 0], [0.42, 0.02], [0.46, 0.3], [0.38, 0.62], [0.24, 0.82], [0.001, 0.86]], 32, 20, 'haetaeBody'), stone);
    body.scale.set(1, 1, 1.25);
    body.position.set(0, 0.7, -0.15);
    g.add(body);
    const head = mesh(sphere(0.36, 32, 20), stone);
    head.scale.set(1.05, 0.95, 1);
    head.position.set(0, 1.7, 0.22);
    g.add(head);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 2.4;
      const curl = mesh(sphere(0.13, 16, 12), dark);
      curl.position.set(Math.sin(a) * 0.36, 1.72 + Math.cos(a) * 0.22, 0.02);
      g.add(curl);
    }
    const snout = mesh(sphere(0.2, 24, 16), stone);
    snout.scale.set(1.1, 0.8, 0.9);
    snout.position.set(0, 1.58, 0.52);
    g.add(snout);
    for (const s of [-1, 1]) {
      const eye = mesh(sphere(0.07, 16, 12), dark);
      eye.position.set(s * 0.14, 1.8, 0.52);
      g.add(eye);
      const leg = mesh(cylinder(0.1, 0.13, 0.55, 16), stone);
      leg.position.set(s * 0.22, 0.98, 0.32);
      g.add(leg);
    }
    const horn = mesh(new THREE.ConeGeometry(0.07, 0.24, 16), dark);
    horn.position.set(0, 2.08, 0.18);
    g.add(horn);
    this.add(g, x, 0, z, ry);
    this.collide(x, z, 1.3, 1.7, 2.2, ry, 'rock');
  }

  roof(w, d, h, lift = 0.7, ridgeX = 0.62) {
    const g = new THREE.Group();
    const tileM = texMat(TEX.tile, 0xffffff, [w / 2.2, 1]);
    const underM = mat(0x7a6656);
    const r = mesh(curvedRoof(w, d, h, { lift, ridgeX }), [tileM, tileM, tileM, underM, tileM, tileM]);
    g.add(r);
    // 棟（やわらかく丸い）
    const rr = Math.min(0.22, 0.05 + h * 0.06);
    const ridge = mesh(new THREE.CapsuleGeometry(rr, w * ridgeX - 0.2, 8, 20), mat(C.ridge));
    ridge.rotation.z = Math.PI / 2;
    ridge.position.y = h / 2 + rr * 0.4;
    g.add(ridge);
    for (const s of [-1, 1]) {
      const end = mesh(sphere(rr * 1.5, 24, 16), mat(C.ridge));
      end.scale.set(0.8, 1.1, 0.8);
      end.position.set(s * (w * ridgeX) / 2, h / 2 + rr, 0);
      g.add(end);
    }
    return g;
  }

  // 低い塀（しっくい + 瓦の笠木）
  wall(x0, z0, x1, z1, h = 2.6, thick = 0.7, stoneWall = false) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const g = new THREE.Group();
    const body = mesh(roundBox(len, h, thick, 0.12), stoneWall ? texMat(TEX.stone, 0xe8dfcf, [len / 6, 0.6]) : texMat(TEX.plaster, 0xffffff, [len / 4, 1]));
    body.position.y = h / 2;
    g.add(body);
    const capM = texMat(TEX.tile, 0xffffff, [len / 2, 0.4]);
    const cap = mesh(roundBox(len + 0.4, 0.35, thick + 0.7, 0.15), capM);
    cap.position.y = h + 0.12;
    g.add(cap);
    const ridge = mesh(new THREE.CapsuleGeometry(0.14, Math.max(0.1, len), 6, 12), mat(C.ridge));
    ridge.rotation.z = Math.PI / 2;
    ridge.position.y = h + 0.35;
    g.add(ridge);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const ang = Math.atan2(-(z1 - z0), x1 - x0);
    this.add(g, cx, 0, cz, ang);
    // 塀の本体（笠木は頭より上なので含めない）。両端は少し延ばして角のすき間をなくす
    this.collide(cx, cz, len + thick, thick + 0.2, h, ang, 'wall');
  }

  // ---------------- 王宮 ----------------
  palace() {
    // 塀
    this.wall(-27, -30, -6.5, -30);
    this.wall(6.5, -30, 27, -30);
    this.wall(-27, -30, -27, -80);
    this.wall(27, -30, 27, -80);
    this.wall(-27, -80, 27, -80);
    // 正門（二重屋根の門）
    const gate = new THREE.Group();
    const gbase = mesh(roundBox(14, 1, 5, 0.15), texMat(TEX.stone, 0xffffff, [2, 1]));
    gbase.position.y = 0.5;
    gate.add(gbase);
    for (const x of [-4.4, 4.4]) {
      const pier = mesh(roundBox(4.6, 4.2, 4, 0.2), texMat(TEX.plaster, 0xf6efe2));
      pier.position.set(x, 3.1, 0);
      gate.add(pier);
    }
    for (const x of [-2.1, 2.1]) {
      const c = mesh(cylinder(0.26, 0.3, 4.2, 24), mat(C.column));
      c.position.set(x, 3.1, 2.1);
      gate.add(c);
    }
    const beam = mesh(roundBox(14.4, 0.6, 4.6, 0.15), texMat(TEX.dancheong, 0xffffff, [5, 1]));
    beam.position.y = 5.4;
    gate.add(beam);
    const r1 = this.roof(17, 8, 2.2, 0.8, 0.7);
    r1.position.y = 6.7;
    gate.add(r1);
    const upper = mesh(roundBox(10, 2, 3.6, 0.15), texMat(TEX.lattice, 0xffffff, [6, 1]));
    upper.position.y = 8.6;
    gate.add(upper);
    const beam2 = mesh(roundBox(10.4, 0.5, 4, 0.12), texMat(TEX.dancheong, 0xffffff, [4, 1]));
    beam2.position.y = 9.8;
    gate.add(beam2);
    const r2 = this.roof(14, 7, 2.6, 0.9, 0.6);
    r2.position.y = 11.3;
    gate.add(r2);
    for (const x of [-2.1, 2.1]) {
      const l = this.lantern();
      l.position.set(x, 5.0, 2.35);
      gate.add(l);
    }
    this.add(gate, 0, 0, -30);
    // 門の通路の床（高さ1m）と前後の石段。歩いて上り下りできる
    this.addFloor(-1.8, 1.8, -32.5, -27.5, 1.0);
    this.addRamp(-1.8, 1.8, -26.0, -27.5, 0, 1.0);
    this.addRamp(-1.8, 1.8, -34.0, -32.5, 0, 1.0);
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
      const st = mesh(roundBox(3.6, (k + 1) * 0.333, 1.5 - k * 0.5, 0.05), texMat(TEX.stone, 0xf6f1e8, [1, 0.3]));
      st.position.set(0, ((k + 1) * 0.333) / 2, -30 + sd * (2.5 + (1.5 - k * 0.5) / 2));
      this.static.add(st);
    }
    this.haetae(-8.6, -27.4, 0);
    this.haetae(8.6, -27.4, 0);
    // 門の左右（袖の壁と基壇）。中央の通路（柱の内側）だけ通れる
    for (const s of [-1, 1]) {
      this.collide(s * 4.4, -30, 4.6, 4, 12, 0, 'building');       // 袖の壁
      this.collide(s * 4.55, -30, 4.9, 5, 1, 0, 'building');        // 基壇
      this.collideCircle(s * 2.1, -27.9, 0.32, 5, 'pillar');       // 正面の柱
    }

    // 中央の通路（三道）と品階石の列
    const path = mesh(roundBox(4, 0.12, 22, 0.05), texMat(TEX.stone, 0xf6f1e8, [1, 4]), { cast: false });
    this.add(path, 0, 0.06, -44);
    const stoneM = mat(0xcac2b4);
    const pgGeo = roundBox(0.45, 1.0, 0.3, 0.12);
    for (let i = 0; i < 9; i++) {
      for (const s of [-1, 1]) {
        const st = mesh(pgGeo, stoneM);
        const z = -36 - i * 1.9;
        this.add(st, s * 3.4, 0.5, z);
        const cap = mesh(sphere(0.2, 20, 12), stoneM);
        cap.scale.set(1.1, 0.5, 0.75);
        this.add(cap, s * 3.4, 1.0, z);
        this.collide(s * 3.4, z, 0.5, 0.36, 1.1, 0, 'stone');
      }
    }
    // 正殿：二段の基壇（月台）の上に二重屋根。正面の階段で上の段まで登れる
    const hall = new THREE.Group();
    const terraceM = texMat(TEX.stone, 0xffffff, [3, 0.5]);
    const stepM = texMat(TEX.stone, 0xf6f1e8, [1, 0.3]);
    const t1 = mesh(roundBox(30, 1.2, 18, 0.2), terraceM);
    t1.position.set(0, 0.6, 0);
    hall.add(t1);
    const t2 = mesh(roundBox(24, 1.2, 13, 0.2), terraceM);
    t2.position.set(0, 1.8, -0.5);
    hall.add(t2);
    // 1段目の階段（地面→下の段）：4段、2段目の階段（下の段→上の段）：4段
    for (let k = 0; k < 4; k++) {
      const front = 12.4 - k * 0.85, back = 9; // ローカル z（正殿の中心から）
      const st = mesh(roundBox(5, (k + 1) * 0.3, front - back, 0.06), stepM);
      st.position.set(0, ((k + 1) * 0.3) / 2, (front + back) / 2);
      hall.add(st);
      const front2 = 8.1 - k * 0.525, back2 = 6;
      const st2 = mesh(roundBox(5, 1.2 + (k + 1) * 0.3, front2 - back2, 0.06), stepM);
      st2.position.set(0, (1.2 + (k + 1) * 0.3) / 2, (front2 + back2) / 2);
      hall.add(st2);
    }
    // 階段の中央の踏道（王の通り道を示す彫刻の石板）
    const dapdo = mesh(roundBox(1.3, 0.12, 3.6, 0.05), mat(0xd8cfbf, { roughness: 0.8 }));
    dapdo.position.set(0, 0.68, 10.7);
    dapdo.rotation.x = -Math.atan2(1.2, 3.4);
    hall.add(dapdo);
    // 欄干（石の手すり）：下の段と上の段の正面と両わき
    const railM = mat(0xe4ded2, { roughness: 0.85 });
    const railRow = (y, z, x0, x1) => {
      const len = x1 - x0;
      const bar = mesh(roundBox(len, 0.12, 0.16, 0.05), railM);
      bar.position.set((x0 + x1) / 2, y + 0.62, z);
      hall.add(bar);
      const n = Math.max(2, Math.round(len / 1.6));
      for (let k = 0; k <= n; k++) {
        const post = mesh(roundBox(0.26, 0.78, 0.26, 0.08), railM);
        post.position.set(x0 + (len * k) / n, y + 0.39, z);
        hall.add(post);
        const cap = mesh(sphere(0.12, 14, 10), railM);
        cap.position.set(x0 + (len * k) / n, y + 0.84, z);
        hall.add(cap);
      }
    };
    for (const sd of [-1, 1]) {
      railRow(1.2, 8.8, sd > 0 ? 2.7 : -14.7, sd > 0 ? 14.7 : -2.7);
      railRow(2.4, 5.8, sd > 0 ? 2.7 : -11.7, sd > 0 ? 11.7 : -2.7);
    }
    const lower = this.hanok({ w: 16, d: 9, colH: 4, roofH: 2.6, lift: 0.9, palace: true, base: 0.6, overhang: 2, door: 'hall' });
    lower.position.y = 2.4;
    hall.add(lower);
    const upperBody = mesh(roundBox(12, 2.4, 6.6, 0.12), texMat(TEX.lattice, 0xffffff, [8, 1]));
    upperBody.position.y = 2.4 + lower.userData.top + 0.4;
    hall.add(upperBody);
    const ubeam = mesh(roundBox(12.6, 0.5, 7.2, 0.12), texMat(TEX.dancheong, 0xffffff, [5, 1]));
    ubeam.position.y = upperBody.position.y + 1.4;
    hall.add(ubeam);
    const uroof = this.roof(17, 11, 3.6, 1.1, 0.58);
    uroof.position.y = ubeam.position.y + 0.3 + 1.8;
    hall.add(uroof);
    this.add(hall, 0, 0, -62);
    // 歩ける高さ：下の段（1.2m）、上の段（2.4m）、2つの階段（坂として扱う）
    this.addFloor(-15, 15, -71, -53, 1.2);
    this.addFloor(-12, 12, -69, -56, 2.4);
    this.addRamp(-2.5, 2.5, -49.6, -53, 0, 1.2);
    this.addRamp(-2.5, 2.5, -53.9, -56, 1.2, 2.4);
    // 段の縁は壁として扱う（階段のところだけ開いている）。落ちたり、よじ登ったりできない
    for (const sd of [-1, 1]) {
      this.collide(sd * 8.75, -53.2, 12.5, 0.4, 1.2, 0, 'terrace');
      this.collide(sd * 7.25, -56.0, 9.5, 0.4, 2.4, 0, 'terrace');
      this.collide(sd * 14.8, -62, 0.4, 18, 1.2, 0, 'terrace');
      this.collide(sd * 11.8, -62.5, 0.4, 13, 2.4, 0, 'terrace');
    }
    this.collide(0, -70.8, 30, 0.4, 1.2, 0, 'terrace');
    this.collide(0, -68.8, 24, 0.4, 2.4, 0, 'terrace');
    this.collide(0, -62, 17, 10, 16, 0, 'building'); // 正殿の本体（基壇の上）

    // 王宮の厨房（東側）
    const kitchen = this.hanok({ w: 8, d: 5, colH: 2.8, roofH: 2.0, palace: true, base: 0.5, door: 'kitchen' });
    this.add(kitchen, 15, 0, -48);
    this.hanokCollider(15, -48, 8, 5, 6);
    for (let i = 0; i < 3; i++) {
      const jar = mesh(smoothLathe([[0.001, 0], [0.35, 0.02], [0.55, 0.4], [0.5, 0.75], [0.3, 0.9], [0.32, 0.98], [0.001, 1.0]], 32, 20, 'onggi'), mat(0x7a4b34, { roughness: 0.35 }));
      this.add(jar, 8 + i * 1.3, 0, -47);
    }
    for (let i = 0; i < 3; i++) this.collideCircle(8 + i * 1.3, -47, 0.56, 1, 'jar');
    // 寝殿（王族が寝起きする建物）
    const chim = this.hanok({ w: 7, d: 4.5, colH: 2.6, roofH: 1.8, palace: true, base: 0.5, door: 'chimjeon' });
    this.add(chim, -14, 0, -44.5);
    this.hanokCollider(-14, -44.5, 7, 4.5, 6);
    this.sign('침전 寢殿', -14, 3.2, -44.5 + 2.6, 0);
    // 両側の回廊の雰囲気を出す低い建物
    for (const s of [-1, 1]) {
      const cor = this.hanok({ w: 4, d: 28, colH: 2.4, roofH: 1.4, palace: true, base: 0.3, overhang: 1, ridgeX: 0.5, walls: 'plaster' });
      this.add(cor, s * 24, 0, -58);
      this.hanokCollider(s * 24, -58, 4, 28, 5);
    }
    // 柳と松を少し
    this.pine(-20, -36, 1.1); this.pine(21, -35, 1.0); this.pine(-21, -74, 1.2);
  }

  // ---------------- 両班の屋敷 ----------------
  yangbanHouse() {
    // 両班の屋敷：儒教の決まりに合わせて建物を分ける
    //   行廊채（門の両わき・使用人）、舎廊채（男性・客と学問）、안채（女性と家族）、祠堂（祖先をまつる）
    const x = -24, z = -9;
    this.wall(x - 11, z - 10, x + 11, z - 10);
    this.wall(x - 11, z - 10, x - 11, z + 8);
    this.wall(x + 11, z - 10, x + 11, z + 8);
    this.wall(x - 11, z + 8, x - 1.6, z + 8);
    this.wall(x + 1.6, z + 8, x + 11, z + 8);
    // 솟을대문（屋根が一段高い大門）
    const gate = new THREE.Group();
    for (const s of [-1, 1]) {
      const p = mesh(cylinder(0.2, 0.22, 3.6, 20), mat(C.wood));
      p.position.set(s * 1.4, 1.8, 0);
      gate.add(p);
    }
    const lintel = mesh(roundBox(3.4, 0.3, 0.35, 0.08), mat(C.darkWood));
    lintel.position.y = 3.5;
    gate.add(lintel);
    const gr = this.roof(5, 2.8, 1.4, 0.5, 0.7);
    gr.position.y = 4.4;
    gate.add(gr);
    this.add(gate, x, 0, z + 8);
    for (const s of [-1, 1]) this.collideCircle(x + s * 1.4, z + 8, 0.24, 3.6, 'pillar');
    // 行廊채（門の両わき。庭の方を向く）
    for (const s of [-1, 1]) {
      const wing = this.hanok({ w: 5, d: 2.6, colH: 2.3, roofH: 1.4, base: 0.3, overhang: 0.9, walls: 'plaster' });
      this.add(wing, x + s * 6.8, 0, z + 5.9, Math.PI);
      this.hanokCollider(x + s * 6.8, z + 5.9, 5, 2.6, 4, Math.PI);
    }
    this.sign('행랑채 行廊', x - 6.8, 3.0, z + 4.1, Math.PI);
    // 舎廊채（主人の男性が学問をし、客を迎える）
    const sarang = this.hanok({ w: 6, d: 4, colH: 2.7, roofH: 2.0, base: 0.8, door: 'yangban' });
    this.add(sarang, x + 6, 0, z);
    this.hanokCollider(x + 6, z, 6, 4, 6);
    this.sign('사랑채 舍廊', x + 6, 3.75, z + 2.25, 0);
    // 안채（女性と家族の暮らしの場。外から一番奥）
    const anchae = this.hanok({ w: 7, d: 4.5, colH: 2.8, roofH: 2.2, base: 0.7, door: 'anchae' });
    this.add(anchae, x - 5.5, 0, z - 5.5);
    this.hanokCollider(x - 5.5, z - 5.5, 7, 4.5, 6);
    this.sign('안채', x - 5.5, 3.75, z - 5.5 + 2.5, 0);
    // 祠堂（祖先の位牌をまつる。高い基壇の上の小さな建物）
    const sadang = this.hanok({ w: 3.4, d: 2.2, colH: 2.2, roofH: 1.4, base: 1.0, overhang: 0.9 });
    this.add(sadang, x + 6.5, 0, z - 7.5);
    this.hanokCollider(x + 6.5, z - 7.5, 3.4, 2.2, 5);
    this.sign('사당 祠堂', x + 6.5, 3.45, z - 7.5 + 1.35, 0);
    // 庭：甕置き場（장독대）と木
    for (let i = 0; i < 5; i++) {
      const j = mesh(smoothLathe([[0.001, 0], [0.35, 0.02], [0.55, 0.4], [0.5, 0.75], [0.3, 0.9], [0.32, 0.98], [0.001, 1.0]], 32, 20, 'onggi'), mat(0x7a4b34, { roughness: 0.35 }));
      const sc = 0.6 + (i % 3) * 0.15;
      j.scale.setScalar(sc);
      const jx = x - 9.2 + (i % 3) * 1.0, jz = z - 1.2 + Math.floor(i / 3) * 1.0;
      this.add(j, jx, 0, jz);
      this.collideCircle(jx, jz, 0.55 * sc, 1, 'jar');
    }
    this.tree(x - 3.2, z + 3.4, 0.75, 3);
  }

  // 木の看板（現板）：ハングルと漢字で建物の名前を示す
  sign(text, x, y, z, ry) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 72;
    const g = c.getContext('2d');
    g.fillStyle = '#3d2c22'; g.fillRect(0, 0, 256, 72);
    g.strokeStyle = '#c9a24a'; g.lineWidth = 5; g.strokeRect(5, 5, 246, 62);
    g.fillStyle = '#f3e6cc'; g.font = '700 34px "Noto Serif KR","Noto Serif JP","Apple SD Gothic Neo","Hiragino Mincho ProN",serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 38);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    board.position.set(x, y, z);
    board.rotation.y = ry;
    this.dynamic.add(board); // 文字のテクスチャを保つため、まとめずに置く
  }

  // ---------------- 書堂 ----------------
  seodang() {
    const x = -28, z = 18;
    const h = this.hanok({ w: 7, d: 4.5, colH: 2.6, roofH: 1.9, base: 0.5, door: 'seodang' });
    this.add(h, x, 0, z - 1.5, 0);
    this.hanokCollider(x, z - 1.5, 7, 4.5, 5);
    // 竹垣（丸いくいの列）
    const postM = mat(0xc8a46e);
    const postG = smoothLathe([[0.001, 0], [0.08, 0], [0.08, 1.1], [0.05, 1.2], [0.001, 1.22]], 16, 10, 'fencepost');
    for (let i = 0; i <= 20; i++) {
      const px = x - 8 + i * 0.8;
      if (Math.abs(px - x) < 1.5) continue;
      this.add(mesh(postG, postM), px, 0, z + 5.5);
    }
    for (let i = 0; i <= 14; i++) {
      this.add(mesh(postG, postM), x - 8, 0, z - 5.5 + i * 0.8);
    }
    // 竹垣：くいの列に沿った細い箱（入口のすき間は通れる）
    this.collide(x - 4.8, z + 5.5, 6.56, 0.3, 1.2, 0, 'fence');
    this.collide(x + 4.8, z + 5.5, 6.56, 0.3, 1.2, 0, 'fence');
    this.collide(x - 8, z + 0.1, 0.3, 11.36, 1.2, 0, 'fence');
    this.tree(x + 5, z - 4, 0.75, 5);
  }

  // ---------------- 中人の街 ----------------
  junginQuarter() {
    const clinic = this.hanok({ w: 7, d: 5, colH: 2.7, roofH: 2.0, base: 0.5, door: 'clinic' });
    this.add(clinic, 24, 0, -12);
    this.hanokCollider(24, -12, 7, 5, 5);
    // 薬草を干すざる
    for (let i = 0; i < 3; i++) {
      const tray = mesh(smoothLathe([[0.001, 0], [0.55, 0.02], [0.6, 0.12], [0.55, 0.13], [0.001, 0.05]], 32, 12, 'tray'), mat(0xd2b07a));
      this.add(tray, 20 + i * 1.5, 0.6, -7.6);
      // 干した薬草：根の輪切り、細い枝、葉（いかにも草の薬らしく）
      const herb = new THREE.Group();
      for (let k = 0; k < 14; k++) {
        const a = k * 2.4 + i, rr = 0.1 + (k % 4) * 0.1;
        let o;
        if (k % 3 === 0) { o = mesh(cylinder(0.06, 0.06, 0.02, 10), mat(0xc9a46e, { roughness: 0.9 })); }
        else if (k % 3 === 1) { o = mesh(cylinder(0.012, 0.012, 0.28, 5), mat(0x8a6a3a)); o.rotation.set(Math.PI / 2, 0, a); }
        else { o = mesh(sphere(0.07, 8, 6), mat(i === 1 ? 0x9aa860 : 0x6f8a4a, { roughness: 0.9 })); o.scale.set(1, 0.25, 0.55); o.rotation.y = a; }
        o.position.set(Math.cos(a) * rr, 0.03, Math.sin(a) * rr);
        herb.add(o);
      }
      this.add(herb, 20 + i * 1.5, 0.72, -7.6);
      const leg = mesh(cylinder(0.08, 0.1, 0.6, 12), mat(C.wood));
      this.add(leg, 20 + i * 1.5, 0.3, -7.6);
    }
    for (let i = 0; i < 3; i++) this.collideCircle(20 + i * 1.5, -7.6, 0.62, 0.8, 'tray');
    const interp = this.hanok({ w: 6, d: 4.5, colH: 2.6, roofH: 1.9, base: 0.5, door: 'interp' });
    this.add(interp, 31, 0, 0);
    this.hanokCollider(31, 0, 6, 4.5, 5);
    this.wall(17, -18, 38, -18, 2.2);
    this.tree(36, -12, 0.8, 6);
    this.tree(16, 2, 0.7, 7);
  }

  // ---------------- 市場 ----------------
  market() {
    const shop = this.hanok({ w: 6, d: 3.6, colH: 2.5, roofH: 1.6, base: 0.4, walls: 'plaster', door: 'shop' });
    this.add(shop, 22, 0, 18.5);
    this.hanokCollider(22, 18.5, 6, 3.6, 4);
    const goods = [
      () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const c = mesh(blobSphere(0.28, i), mat(0x9ccc72)); c.position.set(-0.9 + i * 0.6, 0.25, 0); g.add(c); } return g; },
      () => { const g = new THREE.Group(); const cols = [0xd94e5a, 0x5b86c4, 0xf0af3f, 0x7fb3ab]; cols.forEach((c, i) => { const r = mesh(cylinder(0.22, 0.22, 1.1, 24), mat(c)); r.rotation.z = Math.PI / 2; r.position.set(0, 0.22 + (i % 2) * 0.4, -0.3 + i * 0.2); g.add(r); }); return g; },
      () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const j = mesh(smoothLathe([[0.001, 0], [0.2, 0.01], [0.32, 0.25], [0.28, 0.45], [0.16, 0.55], [0.17, 0.6], [0.001, 0.61]], 28, 16, 'smalljar'), mat(0x7a4b34, { roughness: 0.35 })); j.position.set(-0.8 + i * 0.8, 0, 0); g.add(j); } return g; },
      () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = mesh(smoothLathe([[0.001, 0], [0.3, 0], [0.42, 0.25], [0.44, 0.3], [0.001, 0.12]], 28, 12, 'basket'), mat(0xc8a46e)); b.position.set(-0.8 + i * 0.8, 0, 0); g.add(b); const f = mesh(blobSphere(0.25, i + 9), mat([0xf0af3f, 0xd94e5a, 0xf3c64f][i])); f.position.set(-0.8 + i * 0.8, 0.3, 0); f.scale.y = 0.6; g.add(f); } return g; },
    ];
    const clothCols = [0xfff8e6, 0xa7d9e6, 0xffb7c1, 0xcdb7f6];
    let n = 0;
    for (const zz of [14.5, 25.8]) {
      for (const xx of [10, 15, 29, 34]) {
        const stall = new THREE.Group();
        // 売り台は低め（売り手が品物より大きく見えるように）
        const table = mesh(roundBox(3, 0.2, 1.6, 0.1), mat(C.wood));
        table.position.y = 0.5;
        stall.add(table);
        for (const s of [-1, 1]) for (const t of [-1, 1]) {
          const post = mesh(cylinder(0.08, 0.09, 2.6, 12), mat(C.darkWood));
          post.position.set(s * 1.5, 1.3, t * 0.85);
          stall.add(post);
        }
        // たるんだ布の日よけ
        const cloth = new THREE.PlaneGeometry(3.6, 2.2, 24, 12);
        const p = cloth.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) / 1.8, v = p.getY(i) / 1.1;
          p.setZ(i, -0.18 * (1 - u * u) * (1 - v * v) - 0.05 * Math.sin(u * 6));
        }
        cloth.computeVertexNormals();
        const cm = mesh(cloth, mat(clothCols[n % clothCols.length], { side: THREE.DoubleSide }));
        cm.rotation.x = -Math.PI / 2 + 0.12;
        cm.position.y = 2.65;
        stall.add(cm);
        const gd = goods[n % goods.length]();
        gd.position.y = 0.6;
        stall.add(gd);
        const lt = this.lantern();
        lt.scale.setScalar(0.8);
        lt.position.set(1.45, 2.45, 0.85);
        stall.add(lt);
        this.add(stall, xx, 0, zz, zz > 20 ? Math.PI : 0);
        this.collide(xx, zz, 3.2, 1.9, 2.6, 0, 'stall');
        (this.roofBoxes || (this.roofBoxes = [])).push({ x0: xx - 1.9, x1: xx + 1.9, z0: zz - 1.2, z1: zz + 1.2, y0: 2.2, y1: 3.0 });
        n++;
      }
    }
  }

  // 農民が自分の作物を売る小さな売り場（竹かごと浅いざるに、大根・白菜・ねぎ・唐辛子・豆・穀物）
  farmerStall() {
    const x = 24.6, z = 26.2;
    const g = new THREE.Group();
    const top = mesh(roundBox(2.4, 0.12, 0.9, 0.04), mat(C.wood)); top.position.y = 0.45; g.add(top);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = mesh(roundBox(0.08, 0.42, 0.08, 0.02), mat(C.darkWood)); l.position.set(sx * 1.1, 0.21, sz * 0.38); g.add(l); }
    const bask = (bx, color, kind) => {
      const b = mesh(smoothLathe([[0.001, 0], [0.2, 0], [0.26, 0.12], [0.27, 0.14], [0.001, 0.04]], 20, 6, 'fbask'), mat(0xc8a46e, { roughness: 0.9 }));
      b.position.set(bx, 0.51, 0); g.add(b);
      for (let i = 0; i < 6; i++) {
        let o;
        if (kind === 'radish') { o = mesh(new THREE.CapsuleGeometry(0.04, 0.16, 4, 8), mat(0xf6f1e4)); o.rotation.z = Math.PI / 2; }
        else if (kind === 'cabbage') { o = mesh(blobSphere(0.08, i), mat(0x9ccc72)); }
        else if (kind === 'leek') { o = mesh(cylinder(0.015, 0.015, 0.3, 6), mat(i % 2 ? 0x6fae4f : 0xf6f1e4)); o.rotation.z = Math.PI / 2; }
        else if (kind === 'pepper') { o = mesh(new THREE.CapsuleGeometry(0.018, 0.07, 4, 6), mat(0xd9402a)); o.rotation.z = 1.2; }
        else if (kind === 'beans') { o = mesh(sphere(0.03, 8, 6), mat(0xc9a35c)); }
        else { o = mesh(sphere(0.12, 12, 8), mat(0xe8d79a)); o.scale.y = 0.35; if (i) continue; }
        o.position.set(bx + Math.cos(i * 1.7) * 0.1, 0.62 + (i % 2) * 0.03, Math.sin(i * 1.7) * 0.08);
        g.add(o);
      }
    };
    [['radish', -0.95], ['cabbage', -0.57], ['leek', -0.19], ['pepper', 0.19], ['beans', 0.57], ['grain', 0.95]].forEach(([k, bx]) => bask(bx, 0, k));
    const mat2 = mesh(roundBox(2.8, 0.02, 1.4, 0.01), mat(0xd9c79a, { roughness: 1 }), { cast: false }); mat2.position.set(0, 0.01, 0.2); g.add(mat2);
    this.add(g, x, 0, z);
    this.collide(x, z, 2.5, 1.0, 0.6, 0, 'stall');
  }

  // ---------------- 庶民の村 ----------------
  choga(x, z, ry = 0, w = 6, d = 4, door = null) {
    const g = new THREE.Group();
    const base = mesh(roundBox(w + 0.6, 0.4, d + 0.6, 0.12), texMat(TEX.stone, 0xe8dfcf, [1, 0.3]));
    base.position.y = 0.2;
    g.add(base);
    // 土壁は屋根の下まで（屋根と壁のすき間ができないように）
    const body = mesh(roundBox(w, 2.75, d, 0.25), texMat(TEX.plaster, 0xf1e2c8));
    body.position.y = 1.77;
    g.add(body);
    for (let i = 0; i < 2; i++) {
      if (door && i === 1) {
        const dg = this.makeDoor(door, 1.3, 1.6, 1.3, d / 2 + 0.06);
        dg.position.x = w / 4;
        g.add(dg);
        continue;
      }
      const dr = mesh(roundBox(1.1, 1.6, 0.12, 0.06), texMat(TEX.lattice, 0xffffff));
      dr.position.set(-w / 4 + i * (w / 2), 1.3, d / 2 + 0.02);
      g.add(dr);
    }
    for (const s of [-1, 1]) {
      const c = mesh(cylinder(0.14, 0.16, 2.4, 16), mat(C.wood));
      c.position.set(s * (w / 2 + 0.3), 1.4, d / 2 + 0.45);
      g.add(c);
    }
    const roof = mesh(thatchRoof(w + 2.2, d + 2.2, 1.9), texMat(TEX.thatch, 0xffffff, [3, 2]));
    roof.position.y = 2.5;
    g.add(roof);
    // 屋根の上の박（ユウガオの実）とつる
    const gourdM = mat(0xf3efe0, { roughness: 0.6 }), vineM = mat(0x6f9a58, { roughness: 0.8 });
    [[-0.25, 0.3, 0.32], [0.18, 0.55, 0.26], [0.05, -0.2, 0.22]].forEach(([u, v, r], i) => {
      const gx = u * w, gz = v * d * 0.5;
      const gy = 2.5 + 1.9 * Math.max(0, 1 - (gx / ((w + 2.2) / 2)) ** 2 - (gz / ((d + 2.2) / 2)) ** 2) ** 0.5;
      const gd = mesh(blobSphere(r, 30 + i), gourdM);
      gd.scale.y = 0.85;
      gd.position.set(gx, gy + r * 0.5, gz);
      g.add(gd);
      const lf = mesh(sphere(r * 0.7, 10, 8), vineM);
      lf.scale.set(1.3, 0.35, 1);
      lf.position.set(gx + r * 0.9, gy + 0.08, gz - r * 0.4);
      g.add(lf);
    });
    // 薪の山（家の横）と土の煙突（家の後ろ）
    for (let i = 0; i < 9; i++) {
      const log = mesh(cylinder(0.09, 0.09, 1.2, 10), mat(0x8a6448));
      log.rotation.x = Math.PI / 2;
      log.position.set(w / 2 + 0.75 + (i % 3) * 0.19, 0.1 + Math.floor(i / 3) * 0.17, -0.3 + ((i * 7) % 3) * 0.02);
      g.add(log);
    }
    const chimney = mesh(smoothLathe([[0.001, 0], [0.28, 0], [0.24, 0.8], [0.2, 1.6], [0.22, 1.7], [0.001, 1.71]], 24, 14, 'clayChimney'), texMat(TEX.plaster, 0xc9a77a));
    chimney.position.set(-w / 2 + 0.4, 0, -d / 2 - 0.55);
    g.add(chimney);
    this.add(g, x, 0, z, ry);
    // 家の向き（ry）に合わせて回転した箱。前の2本の柱は円で
    this.collide(x, z, w + 0.6, d + 0.6, 4, ry, 'building');
    // 薪の山と煙突の当たり判定（家の向きに合わせて回す）
    const lw = (lx, lz) => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz];
    const [fx, fz] = lw(w / 2 + 0.94, -0.28);
    this.collide(fx, fz, 0.7, 1.3, 0.6, ry, 'rock');
    const [cx2, cz2] = lw(-w / 2 + 0.4, -d / 2 - 0.55);
    this.collideCircle(cx2, cz2, 0.3, 1.7, 'pillar');
    for (const s of [-1, 1]) {
      const lx = s * (w / 2 + 0.3), lz = d / 2 + 0.45;
      this.collideCircle(x + Math.cos(ry) * lx + Math.sin(ry) * lz, z - Math.sin(ry) * lx + Math.cos(ry) * lz, 0.2, 2.6, 'pillar');
    }
  }

  village() {
    this.choga(24, 41, 0, 6, 4, 'house');
    this.well(6, 39.6);
    // 家の前の平床（板の腰かけ台）
    const bench = new THREE.Group();
    const top = mesh(roundBox(1.8, 0.1, 1.1, 0.04), mat(0xc29466));
    top.position.y = 0.48; bench.add(top);
    for (const sx of [-0.8, 0.8]) for (const sz of [-0.45, 0.45]) { const lg = mesh(roundBox(0.1, 0.46, 0.1, 0.02), mat(C.darkWood)); lg.position.set(sx, 0.23, sz); bench.add(lg); }
    this.add(bench, 18.6, 0, 42.2);
    this.collide(18.6, 42.2, 1.9, 1.2, 0.6, 0, 'stall');
    this.choga(10, 47, 0.1, 5, 3.6);
    this.choga(36, 38.5, -0.15, 5, 3.6);
    this.choga(34, 51, 0, 5.5, 3.8);
    this.choga(-9, 53, 0.08, 5, 3.6);
    // 石垣（トルダム）
    const stoneM = mat(0xb9ae9c);
    for (let i = 0; i < 18; i++) {
      const r = mesh(blobSphere(0.42 + (i % 3) * 0.06, i + 40), stoneM);
      r.scale.set(1.2, 0.75, 1);
      this.add(r, 14 + i * 1.0, 0.3 + (i % 2) * 0.22, 35.5);
    }
    this.collide(22.5, 35.5, 18.2, 1.05, 1, 0, 'rock'); // 石垣（岩の列）
    // 甕置き場
    for (let i = 0; i < 4; i++) {
      const j = mesh(smoothLathe([[0.001, 0], [0.35, 0.02], [0.55, 0.4], [0.5, 0.75], [0.3, 0.9], [0.32, 0.98], [0.001, 1.0]], 32, 20, 'onggi'), mat(0x7a4b34, { roughness: 0.35 }));
      j.scale.setScalar(0.8 + (i % 2) * 0.2);
      this.add(j, 29 + (i % 2) * 1.1, 0, 44 + Math.floor(i / 2) * 1.1);
    }
    for (let i = 0; i < 4; i++) this.collideCircle(29 + (i % 2) * 1.1, 44 + Math.floor(i / 2) * 1.1, 0.55 * (0.8 + (i % 2) * 0.2), 1, 'jar');
    // 畑：耕した茶色い土の上に、低いうねと双葉の芽が並ぶ（うねのあいだの溝は歩ける）
    const soil = mesh(roundBox(8.2, 0.08, 11.4, 0.04), mat(0x8a5a36, { roughness: 1 }), { cast: false });
    this.add(soil, -7.75, 0.0, 42);
    const ridgeM = mat(0x7a4b2c, { roughness: 1 });
    const stemM = mat(0x6fae4f), leafM = mat(0x8fcf6a, { roughness: 0.6 });
    for (let r = 0; r < 5; r++) {
      const x = -11 + r * 1.6;
      const ridge = mesh(new THREE.CapsuleGeometry(0.28, 10.2, 6, 14), ridgeM, { cast: false });
      ridge.rotation.x = Math.PI / 2;
      ridge.scale.set(1, 1, 0.45);
      this.add(ridge, x, 0.06, 42);
      for (let k = 0; k < 9; k++) {
        const sp = new THREE.Group();
        const st = mesh(cylinder(0.018, 0.022, 0.2, 6), stemM); st.position.y = 0.1; sp.add(st);
        for (const sd of [-1, 1]) { const lf = mesh(sphere(0.09, 10, 8), leafM); lf.scale.set(1.2, 0.3, 0.7); lf.position.set(sd * 0.09, 0.21, 0); lf.rotation.z = -sd * 0.35; sp.add(lf); }
        this.add(sp, x + ((k % 2) - 0.5) * 0.06, 0.15, 37.4 + k * 1.15, k * 0.7);
      }
      this.collide(x, 42, 0.22, 10.6, 0.5, 0, 'field');
    }
    this.tree(40, 46, 0.9, 8);
    this.tree(4, 40, 0.7, 9);
  }

  // ---------------- 木・山 ----------------
  tree(x, z, s = 1, seed = 1) {
    const g = new THREE.Group();
    const trunk = mesh(smoothLathe([[0.001, 0], [0.32, 0], [0.22, 0.6], [0.2, 1.6], [0.16, 2.2], [0.001, 2.25]], 20, 16, 'trunk'), mat(C.trunk));
    g.add(trunk);
    const leafM = mat(seed % 2 ? C.leaf : C.leaf2);
    const puffs = [[0, 2.8, 0, 1.5], [0.9, 2.4, 0.3, 1.0], [-0.8, 2.5, -0.2, 1.05], [0.1, 3.5, -0.3, 1.0]];
    puffs.forEach(([px, py, pz, r], i) => {
      const b = mesh(blobSphere(r, seed * 3 + i), leafM);
      b.position.set(px, py, pz);
      g.add(b);
    });
    g.scale.setScalar(s);
    this.add(g, x, 0, z, seed);
    this.collideCircle(x, z, 0.34 * s, 3, 'tree'); // 幹の根元
  }

  pine(x, z, s = 1) {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.3, 1.2, 0), new THREE.Vector3(-0.2, 2.4, 0.2), new THREE.Vector3(0.4, 3.6, 0)]);
    const trunk = mesh(new THREE.TubeGeometry(curve, 24, 0.22, 12), mat(0x9a6a52));
    g.add(trunk);
    const leafM = mat(C.pine);
    [[0.4, 3.8, 0, 1.3], [-0.6, 3.1, 0.3, 1.0], [0.9, 2.8, -0.2, 0.9]].forEach(([px, py, pz, r], i) => {
      const b = mesh(blobSphere(r, 30 + i), leafM);
      b.scale.y = 0.5;
      b.position.set(px, py, pz);
      g.add(b);
    });
    g.scale.setScalar(s);
    this.add(g, x, 0, z);
    this.collideCircle(x + 0.06 * s, z, 0.3 * s, 3, 'tree'); // 曲がった幹の根元
  }

  nature() {
    // 王宮の背後の山（北岳山をイメージしたやわらかい山並み）
    const hills = [
      [0, -150, 70, 45, 0x9cc79a], [-70, -135, 55, 30, 0xa9d0a3], [70, -140, 60, 34, 0xa2cba0],
      [-120, -60, 50, 22, 0xb2d6ad], [120, -50, 55, 24, 0xb2d6ad], [-125, 40, 50, 18, 0xbddcb5], [125, 50, 50, 18, 0xbddcb5], [0, 130, 70, 16, 0xc3dfba],
    ];
    hills.forEach(([x, z, r, h, c], i) => {
      const m = mesh(blobSphere(1, 50 + i), mat(c, { roughness: 1 }), { cast: false, receive: false });
      m.scale.set(r, h, r * 0.8);
      m.position.set(x, -4, z);
      this.group.add(m);
    });
    // 外周の木
    const spots = [[-44, -20], [-46, 0], [-45, 30], [-40, 52], [44, -24], [46, 12], [45, 28], [-14, 56], [-30, 46], [-36, 36], [40, -40], [-40, -44], [-38, -66], [38, -70]];
    spots.forEach(([x, z], i) => (i % 3 === 0 ? this.pine(x, z, 1.2) : this.tree(x, z, 1 + (i % 3) * 0.15, i + 10)));
    this.tree(-10, -14, 0.8, 21);
    this.tree(9, -18, 0.75, 22);
    this.tree(-8, 30, 0.8, 23);
  }

  // 動かない物を材質ごとに1つにまとめる（描画回数を大きく減らす）
  mergeStatic() {
    this.static.updateMatrixWorld(true);
    // 扉は動かすので、まとめる前に取り出して dynamic に移す
    this.doors = {};
    const doorGroups = [];
    this.static.traverse((o) => { if (o.userData.door) doorGroups.push(o); });
    for (const dg of doorGroups) {
      const m = dg.matrixWorld.clone();
      dg.parent.remove(dg);
      m.decompose(dg.position, dg.quaternion, dg.scale);
      this.dynamic.add(dg);
      this.doors[dg.userData.door] = { group: dg, leaves: dg.userData.leaves, open: 0, target: 0, closeAt: 0 };
    }
    const buckets = new Map();
    const keep = [];
    this.static.traverse((o) => {
      if (!o.isMesh) return;
      if (Array.isArray(o.material)) { keep.push(o); return; }
      const key = o.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { material: o.material, geos: [] });
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      buckets.get(key).geos.push(g);
    });
    const merged = new THREE.Group();
    for (const { material, geos } of buckets.values()) {
      const g = mergeGeometries(geos, false);
      if (!g) continue;
      const m = new THREE.Mesh(g, material);
      m.castShadow = true; m.receiveShadow = true;
      merged.add(m);
    }
    for (const o of keep) {
      const clone = new THREE.Mesh(o.geometry, o.material);
      o.matrixWorld.decompose(clone.position, clone.quaternion, clone.scale);
      clone.castShadow = true; clone.receiveShadow = true;
      merged.add(clone);
    }
    this.group.remove(this.static);
    this.static = merged;
    this.group.add(merged);
  }

  // 扉を開け閉めする（target 0=閉 1=開）
  setDoor(id, open, closeAfter = 0) {
    const d = this.doors && this.doors[id];
    if (!d) return false;
    d.target = open ? 1 : 0;
    d.closeAt = closeAfter ? performance.now() + closeAfter * 1000 : 0;
    return true;
  }
  update(dt) {
    if (this.doors) {
      const now = performance.now();
      for (const d of Object.values(this.doors)) {
        if (d.closeAt && now > d.closeAt) { d.target = 0; d.closeAt = 0; }
        d.open += (d.target - d.open) * Math.min(1, dt * 7);
        // 引き戸（ミダジ）：左右に滑って開く
        for (const lf of d.leaves) { lf.rotation.y = 0; lf.position.x = lf.userData.baseX + lf.userData.side * d.open * lf.userData.slide * 0.98; lf.position.z = 0.06 * d.open; }
      }
    }
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 160) c.position.x = -160;
    }
  }

  // 円（プレイヤー・住民）の重なりを押し戻す
  resolve(pos, radius) {
    this.collision.resolve(pos, radius);
  }
  // 円を (dx,dz) だけ動かす（すり抜け防止・壁沿いに滑る）
  move(pos, dx, dz, radius, bounds, contacts) {
    return this.collision.move(pos, dx, dz, radius, bounds, contacts);
  }

  // カメラが建物に埋まらないよう、視線上の最初の箱までの距離を返す
  cameraClamp(from, to) {
    let best = this.collision.raycast(from, to, 2);
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    for (const b of this.roofBoxes || []) {
      // 線分と箱の交わり（スラブ法）。見る点が箱の中なら（軒下にいるとき）は無視する
      if (from.x > b.x0 && from.x < b.x1 && from.z > b.z0 && from.z < b.z1 && from.y > b.y0 && from.y < b.y1) continue;
      let t0 = 0, t1 = 1;
      for (const [o, v, lo, hi] of [[from.x, d.x, b.x0, b.x1], [from.y, d.y, b.y0, b.y1], [from.z, d.z, b.z0, b.z1]]) {
        if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) { t0 = 2; break; } continue; }
        let a = (lo - o) / v, c = (hi - o) / v;
        if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
        if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 <= 1) best = Math.min(best, Math.max(0.3, t0 * len));
    }
    return best;
  }
}


export {
  lanternMaterials,
  World,
};
