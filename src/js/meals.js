// 朝鮮時代の食事（3D）：器・料理・お膳。朝ご飯と、王の水剌床で使う
import * as THREE from '../lib/three.module.min.js';
import { mat, mesh, smoothLathe, cylinder, sphere, blobSphere, roundBox } from './geo.js';

const BRASS = 0xd7b25a, PORCELAIN = 0xf4f1ea, EARTH = 0x7a4b34, WOOD = 0x9a6a4a;

// 器（高さ h、口の半径 r）
function vessel(r = 0.11, h = 0.08, color = PORCELAIN, metal = false) {
  const prof = [[0.001, 0], [r * 0.55, 0], [r * 0.6, h * 0.12], [r * 0.95, h * 0.75], [r, h], [r * 0.92, h], [r * 0.85, h * 0.7], [0.001, h * 0.18]];
  return mesh(smoothLathe(prof, 32, 10, `vessel${r}${h}`), mat(color, metal ? { metalness: 0.55, roughness: 0.32 } : { roughness: 0.25 }));
}
// 器の中身（上面の円盤）
function fill(r, y, color, rough = 0.7) {
  const m = mesh(new THREE.CircleGeometry(r, 28), mat(color, { roughness: rough }), { cast: false });
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  return m;
}
function heap(r, h, color, seed = 1) {
  const m = mesh(blobSphere(r, seed), mat(color, { roughness: 0.85 }));
  m.scale.set(1, h / r, 1);
  return m;
}

// 料理を1つ作る（器ごと）。kind で中身が変わる
function dish(kind, ware = 'porcelain') {
  const g = new THREE.Group();
  const col = ware === 'brass' ? BRASS : ware === 'earth' ? EARTH : ware === 'wood' ? WOOD : PORCELAIN;
  const metal = ware === 'brass';
  const add = (o, y = 0, x = 0, z = 0) => { o.position.set(x, o.position.y + y, z); g.add(o); return o; };
  switch (kind) {
    case 'rice': case 'barley': {
      add(vessel(0.1, 0.11, col, metal));
      add(heap(0.085, 0.06, kind === 'barley' ? 0xd9c79a : 0xfdfbf4, 3), 0.1);
      if (metal) { const lid = mesh(smoothLathe([[0.001, 0.07], [0.1, 0.02], [0.105, 0], [0.001, 0]], 28, 6, 'lid'), mat(BRASS, { metalness: 0.55, roughness: 0.3 })); lid.position.set(0.17, 0, 0.02); lid.rotation.z = 0.15; g.add(lid); }
      break;
    }
    case 'porridge': add(vessel(0.12, 0.1, col, metal)); add(fill(0.11, 0.085, 0xf3ead2, 0.4)); break;
    case 'soup': case 'doenjang': add(vessel(0.11, 0.09, col, metal)); add(fill(0.1, 0.075, kind === 'doenjang' ? 0xa8743c : 0xd9a066, 0.2)); {
      for (let i = 0; i < 2; i++) { const b = mesh(roundBox(0.032, 0.022, 0.032, 0.005), mat(0xfaf6ea)); b.position.set(-0.03 + i * 0.05, 0.08, (i % 2) * 0.03 - 0.01); g.add(b); }
      for (let i = 0; i < 2; i++) { const z = mesh(cylinder(0.022, 0.022, 0.008, 14), mat(0xd9e8a0)); z.position.set(-0.04 + i * 0.07, 0.078, 0.035 - i * 0.06); g.add(z); const rim = mesh(new THREE.TorusGeometry(0.022, 0.004, 4, 14), mat(0x4f8a3a)); rim.rotation.x = Math.PI / 2; rim.position.copy(z.position); g.add(rim); }
      for (let i = 0; i < 4; i++) { const sc = mesh(roundBox(0.01, 0.006, 0.01, 0.002), mat(0x6fb84f)); sc.position.set(0.0 + (i % 2) * 0.012, 0.08, (i > 1 ? 0.012 : 0)); g.add(sc); }
    } break;
    case 'greenbeans': { const plate = mesh(smoothLathe([[0.001, 0], [0.09, 0], [0.1, 0.015], [0.001, 0.012]], 24, 4, 'flatplate'), mat(col)); g.add(plate); for (let i = 0; i < 4; i++) { const b = mesh(new THREE.CapsuleGeometry(0.012, 0.08, 4, 8), mat(0x6fb84f, { roughness: 0.5 })); b.rotation.z = Math.PI / 2; b.rotation.y = 0.5; b.position.set(-0.01 + (i % 2) * 0.01, 0.025 + (i > 1 ? 0.015 : 0), -0.03 + i * 0.02); g.add(b); } break; }
    case 'kimchi': add(vessel(0.085, 0.045, col, metal)); for (let i = 0; i < 5; i++) { const k = mesh(sphere(0.03, 12, 8), mat(i % 2 ? 0xe0603e : 0xf08a4b, { roughness: 0.6 })); k.scale.set(1.4, 0.5, 0.8); k.position.set(Math.cos(i * 1.3) * 0.03, 0.05 + (i % 2) * 0.015, Math.sin(i * 1.3) * 0.03); k.rotation.y = i; g.add(k); } break;
    case 'namul': add(vessel(0.085, 0.04, col, metal)); for (let i = 0; i < 8; i++) { const n = mesh(cylinder(0.006, 0.006, 0.09, 6), mat(0x6fa84f)); n.rotation.set(Math.PI / 2, i * 0.8, 0.4); n.position.set(Math.cos(i) * 0.025, 0.05 + (i % 3) * 0.008, Math.sin(i) * 0.025); g.add(n); } break;
    case 'sprouts': add(vessel(0.085, 0.04, col, metal)); for (let i = 0; i < 9; i++) { const n = mesh(cylinder(0.005, 0.005, 0.08, 6), mat(0xf3edc8)); n.rotation.set(Math.PI / 2, i * 0.7, 0.3); n.position.set(Math.cos(i) * 0.025, 0.05, Math.sin(i) * 0.025); g.add(n); const hd = mesh(sphere(0.008, 6, 4), mat(0xe8d46a)); hd.position.copy(n.position).add(new THREE.Vector3(0.03, 0.005, 0)); g.add(hd); } break;
    case 'fish': { const plate = mesh(roundBox(0.24, 0.02, 0.12, 0.01), mat(col, metal ? { metalness: 0.5, roughness: 0.3 } : { roughness: 0.25 })); plate.position.y = 0.01; g.add(plate); const f = mesh(sphere(0.05, 18, 12), mat(0xc98b45, { roughness: 0.5 })); f.scale.set(2.2, 0.55, 0.8); f.position.y = 0.045; g.add(f); const tail = mesh(new THREE.ConeGeometry(0.03, 0.05, 3), mat(0xb07636)); tail.rotation.z = Math.PI / 2; tail.position.set(0.12, 0.045, 0); g.add(tail); break; }
    case 'jeon': { const plate = mesh(roundBox(0.2, 0.02, 0.2, 0.05), mat(col, metal ? { metalness: 0.5, roughness: 0.3 } : { roughness: 0.25 })); plate.position.y = 0.01; g.add(plate); for (let i = 0; i < 3; i++) { const j = mesh(cylinder(0.045, 0.045, 0.015, 18), mat(0xf2c95a, { roughness: 0.6 })); j.position.set(-0.05 + i * 0.05, 0.03 + i * 0.008, (i % 2) * 0.03); g.add(j); } break; }
    case 'meat': add(vessel(0.09, 0.035, col, metal)); for (let i = 0; i < 4; i++) { const m = mesh(roundBox(0.07, 0.012, 0.04, 0.005), mat(0x8a5638, { roughness: 0.6 })); m.position.set(0, 0.04 + i * 0.012, -0.03 + i * 0.02); m.rotation.y = 0.2 * i; g.add(m); } break;
    case 'egg': add(vessel(0.085, 0.035, col, metal)); { const e = mesh(roundBox(0.09, 0.04, 0.06, 0.015), mat(0xf6d35a, { roughness: 0.5 })); e.position.y = 0.05; g.add(e); } break;
    case 'tofu': add(vessel(0.085, 0.035, col, metal)); for (let i = 0; i < 3; i++) { const t = mesh(roundBox(0.045, 0.03, 0.045, 0.006), mat(0xfaf6ea)); t.position.set(-0.04 + i * 0.04, 0.05, 0); g.add(t); } break;
    case 'gim': { const plate = mesh(roundBox(0.16, 0.02, 0.12, 0.03), mat(col)); plate.position.y = 0.01; g.add(plate); for (let i = 0; i < 4; i++) { const s = mesh(roundBox(0.1, 0.006, 0.07, 0.002), mat(0x1f2a22)); s.position.set(0, 0.025 + i * 0.006, 0); s.rotation.y = i * 0.12; g.add(s); } break; }
    case 'jeotgal': add(vessel(0.06, 0.05, col, metal)); add(heap(0.045, 0.025, 0xd9673e, 7), 0.05); break;
    case 'jjim': add(vessel(0.1, 0.06, col, metal)); for (let i = 0; i < 4; i++) { const c = mesh(blobSphere(0.035, i + 2), mat([0x8a5638, 0xf08a4b, 0xf6f1e8, 0x7fbf6a][i], { roughness: 0.6 })); c.position.set(Math.cos(i * 1.6) * 0.04, 0.06, Math.sin(i * 1.6) * 0.04); g.add(c); } break;
    case 'stirfry': add(vessel(0.09, 0.035, col, metal)); for (let i = 0; i < 7; i++) { const c = mesh(roundBox(0.05, 0.01, 0.015, 0.004), mat([0x8a5638, 0xf08a4b, 0x6fa84f][i % 3])); c.position.set(Math.cos(i) * 0.035, 0.045 + (i % 2) * 0.01, Math.sin(i) * 0.035); c.rotation.y = i; g.add(c); } break;
    case 'raw': { const plate = mesh(roundBox(0.18, 0.02, 0.14, 0.04), mat(col)); plate.position.y = 0.01; g.add(plate); for (let i = 0; i < 5; i++) { const s = mesh(roundBox(0.07, 0.012, 0.03, 0.006), mat(0xf49a8a, { roughness: 0.35 })); s.position.set(-0.04 + i * 0.02, 0.028 + i * 0.004, 0); s.rotation.y = 0.5; g.add(s); } break; }
    case 'vinegar': add(vessel(0.08, 0.04, col, metal)); for (let i = 0; i < 6; i++) { const c = mesh(cylinder(0.015, 0.015, 0.01, 10), mat(0x9ccc72)); c.rotation.x = Math.PI / 2; c.position.set(Math.cos(i) * 0.03, 0.05, Math.sin(i) * 0.03); g.add(c); } break;
    case 'fried': add(vessel(0.085, 0.035, col, metal)); for (let i = 0; i < 3; i++) { const f = mesh(blobSphere(0.035, i + 11), mat(0xd9a046, { roughness: 0.6 })); f.position.set(-0.035 + i * 0.035, 0.05, 0); g.add(f); } break;
    case 'pickle': add(vessel(0.075, 0.04, col, metal)); for (let i = 0; i < 5; i++) { const p = mesh(roundBox(0.03, 0.03, 0.03, 0.006), mat(0xe8d07a)); p.position.set(Math.cos(i * 1.2) * 0.025, 0.05, Math.sin(i * 1.2) * 0.025); g.add(p); } break;
    case 'sauce': add(vessel(0.05, 0.04, col, metal)); add(fill(0.045, 0.035, 0x3a2418, 0.15)); break;
    case 'spoon': { const sp = mesh(roundBox(0.025, 0.006, 0.26, 0.003), mat(0xd8d2c6, { metalness: 0.6, roughness: 0.3 })); sp.position.set(0, 0.01, 0); g.add(sp); const bowl = mesh(sphere(0.025, 12, 8), mat(0xd8d2c6, { metalness: 0.6, roughness: 0.3 })); bowl.scale.set(1, 0.3, 1.4); bowl.position.set(0, 0.01, -0.14); g.add(bowl); for (const cx of [0.045, 0.065]) { const ch = mesh(roundBox(0.008, 0.008, 0.25, 0.003), mat(0xd8d2c6, { metalness: 0.6, roughness: 0.3 })); ch.position.set(cx, 0.012, 0.0); g.add(ch); } break; }
    default: add(vessel());
  }
  return g;
}

// お膳。kind: 'soban'（丸い小さなお膳）| 'doksang'（四角い一人用）| 'royal'（大きな赤い丸膳）
function table(kind = 'soban') {
  const g = new THREE.Group();
  if (kind === 'royal') {
    const top = mesh(smoothLathe([[0.001, 0.5], [0.72, 0.5], [0.76, 0.54], [0.74, 0.58], [0.001, 0.58]], 48, 8, 'rtable'), mat(0xb8322c, { roughness: 0.4 }));
    g.add(top);
    for (let i = 0; i < 4; i++) { const l = mesh(roundBox(0.08, 0.5, 0.08, 0.03), mat(0x8a2a22)); const a = i * Math.PI / 2 + Math.PI / 4; l.position.set(Math.cos(a) * 0.55, 0.25, Math.sin(a) * 0.55); g.add(l); }
    g.userData.top = 0.58; g.userData.r = 0.66;
  } else if (kind === 'doksang') {
    const top = mesh(roundBox(0.9, 0.06, 0.62, 0.04), mat(0x7a4e30, { roughness: 0.45 }));
    top.position.y = 0.42; g.add(top);
    const rim = mesh(roundBox(0.92, 0.05, 0.64, 0.02), mat(0x5a3820));
    rim.position.y = 0.39; g.add(rim);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = mesh(roundBox(0.06, 0.38, 0.06, 0.02), mat(0x5a3820)); l.position.set(sx * 0.38, 0.19, sz * 0.24); g.add(l); }
    g.userData.top = 0.45; g.userData.w = 0.8; g.userData.d = 0.52;
  } else {
    const top = mesh(smoothLathe([[0.001, 0.36], [0.48, 0.36], [0.5, 0.4], [0.47, 0.42], [0.001, 0.42]], 40, 8, 'soban2'), mat(WOOD, { roughness: 0.55 }));
    g.add(top);
    const leg = mesh(cylinder(0.32, 0.4, 0.36, 24, true), mat(0x7a5236, { side: THREE.DoubleSide }));
    leg.position.y = 0.18; g.add(leg);
    g.userData.top = 0.42; g.userData.r = 0.42;
  }
  return g;
}

// 身分ごとの朝ご飯（お膳＋料理）
const BREAKFAST = {
  royal: { table: 'royal', ware: 'porcelain', front: ['porridge', 'sauce'], sides: ['kimchi', 'jeotgal', 'namul', 'meat', 'egg', 'pickle'] },
  yangban: { table: 'doksang', ware: 'brass', front: ['rice', 'soup'], sides: ['kimchi', 'fish', 'namul', 'jeon', 'meat', 'sauce'] },
  jungin: { table: 'soban', ware: 'porcelain', front: ['rice', 'doenjang'], sides: ['kimchi', 'greenbeans', 'egg', 'sauce'] },
  commoner: { table: 'soban', ware: 'earth', front: ['barley', 'doenjang'], sides: ['kimchi', 'namul', 'sprouts'] },
};
function buildMeal(cls) {
  const def = BREAKFAST[cls] || BREAKFAST.commoner;
  const t = table(def.table);
  const y = t.userData.top;
  // 器は大きめに（お膳の上に見やすく）
  const place = (d, x, z) => { d.scale.setScalar(1.45); d.position.set(x, y + 0.004, z); t.add(d); };
  // 手前にご飯（粥）と汁、奥と横におかず
  def.front.forEach((k, i) => place(dish(k, def.ware), -0.14 + i * 0.28, 0.17));
  const n = def.sides.length;
  if (def.table === 'doksang') {
    const pos = [[-0.27, -0.16], [0, -0.17], [0.27, -0.16], [-0.3, 0.06], [0.05, 0.0], [0.22, 0.05]];
    def.sides.forEach((k, i) => place(dish(k, def.ware), pos[i][0], pos[i][1]));
  } else {
    const n = def.sides.length;
    def.sides.forEach((k, i) => { const a = Math.PI + (i + 0.5) * (Math.PI / n); const r = (t.userData.r || 0.4) * 0.62; place(dish(k, def.ware), Math.cos(a) * r, Math.sin(a) * r * 0.9 + 0.02); });
  }
  // さじと箸は、お膳の右側に縦に置く
  const sp = dish('spoon'); sp.scale.setScalar(1.3); sp.position.set(def.table === 'royal' ? 0.5 : 0.36, y + 0.004, 0.08); t.add(sp);
  t.scale.setScalar(1.15);
  return t;
}


export {
  dish,
  table,
  BREAKFAST,
  buildMeal,
};
