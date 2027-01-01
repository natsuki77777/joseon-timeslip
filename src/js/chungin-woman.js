// 中人の女性の3Dモデル
// 形と動きは Blender で作ったもの（chungin-woman-data.js）。動かすしくみは man-model.js（中人の男性と共通）。
import * as THREE from '../lib/three.module.min.js';
import { META, BIN, IMG } from './chungin-woman-data.js';
import { CHUNGIN } from './chungin-man.js';
import { makeMan, FPS } from './man-model.js';
import { houseDesk } from './chungin-house.js';

// 昼食の器とおかずは、中人の男性の夕食と同じもの。お膳は使わず、家の文机にのせる（お膳の面 0.425 → 机の面 0.5）
function dishes() {
  const g = new THREE.Group(), v = new THREE.Vector3();
  for (const p of CHUNGIN.META.parts) {
    if (p.scene !== 'meal' || p.node !== 'Scene_meal') continue;
    const m = CHUNGIN.partMesh(p), geo = m.geometry, pos = geo.attributes.position, ix = geo.index.array, keep = [];
    for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every((k) => v.fromBufferAttribute(pos, ix[i + k]).y > 0.415 && Math.hypot(v.x, v.z - 1.02) < 0.415)) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    m.geometry = geo.clone(); m.geometry.setIndex(keep);
    m.position.y = 0.075; g.add(m);
  }
  return g;
}
// 家の文机。人物の動きに合う大きさにして置く（面の高さ 0.5）。on: 机の上の物
function studyDesk(...on) {
  const g = new THREE.Group(), k = 0.763, put = (part, x = 0, z = 0) => { const o = houseDesk(part); o.scale.setScalar(k); o.rotation.y = Math.PI; o.position.set(x, 0, 0.865 + z); g.add(o); };
  put('');
  if (on.includes('ink')) put('_ink');
  if (on.includes('pot')) put('_pot', -0.06, 0.08);
  if (on.includes('books')) put('_books', -1.32, -0.14);      // 右の手前。左はそろばんの場所
  return g;
}
const DESK_ON = ['ink', 'pot', 'books'];

// ---- 調整するところ ----
const DAYWEAR = /^(Jacket|Collar|Ribbon|Skirt|Sleeve)/;
const WOMAN = makeMan({ META, BIN, IMG }, {
  key: 'chunginF', root: 'ChunginWoman_Root', core: ['ChunginWoman_Root', 'Body_Pivot', 'Head_Pivot', 'Night_Hand_R', 'Night_Hand_L'],
  size: 0.78,                 // ほかの人物とそろえるための大きさ
  walk: 14 / 24, run: 15 / 24, stride: 12, strideRun: 15,   // 歩く・走る：2歩にかかる秒数（小さいほど速い）と、記録のこま数。走るは元の速さ
  idleWait: 7, idle: ['thinking', 'smile', 'touched'], sleepy: 'thinking',   // 立ち止まってから、しぐさを始めるまでの秒数と、しぐさ
  hatY: 0, hatSmall: 1, hat: /^$/, swing: [], bareIndoors: false, bare: true,   // bare: いつも帽子がない（寝巻きかどうかは look.asleep で決める）
  fade: 0.35,                 // 動作の切りかわりにかける秒数
  sleep: { asleep: 200 / FPS, from: 224.5 / FPS, to: 247 / FPS, up: 49 / FPS, swing: true },   // 就寝：眠る時刻、そのあと息をくり返す区間（行ったり来たり）、起きるときに戻る所（秒）
  talk: ['talk_a', 'talk_b'], hold: 'read', bow: 'bow', bookScene: 'read', leaf: 'Page_',
  thin: /^(Mouth_Open|N_.*Mouth_Open|Jacket|Skirt|Ribbon|Collar|Night_|Sleeve|P_Desk_(Char|Note)|P_Read_(Page|Book_Text)|P_Emb_Cloth|P_Buy_|N_.*(Vest|Coat|Sleeve|Pants|Hat))/,
  clear: ['blush'],
  // 寝巻き：布団の中では寝巻きの形、立っているときは昼の衣と同じ形で布だけ替える
  nightCloth: (p) => (p.tag === 'day' && DAYWEAR.test(p.name) ? { color: '#e8d8c2' } : null),
  nightOn: (p, inBed) => inBed,
  dayAtNight: (p, inBed) => !inBed,
  // 筆は、机の上に寝かせておく
  lay: {}, layAt: {}, deskY: 0.5, pages: null,
  borrow: { meal: () => studyDesk().add(dishes()), desk: () => studyDesk(...DESK_ON), account: () => studyDesk(...DESK_ON) },
});

// 部屋にいつも置いてある文机（場面が始まる所と同じ位置）
WOMAN.desk = (look) => { const g = new THREE.Group(), d = studyDesk(...DESK_ON); d.scale.setScalar(look.height * 0.78); g.add(d); g.userData.people = []; return g; };

export { WOMAN };
