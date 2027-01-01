// 中人の女性の3Dモデル
// 形と動きは Blender で作ったもの（chungin-woman-data.js）。動かすしくみは man-model.js（中人の男性と共通）。
import * as THREE from '../lib/three.module.min.js';
import { META, BIN, IMG } from './chungin-woman-data.js';
import { CHUNGIN } from './chungin-man.js';
import { makeMan, FPS } from './man-model.js';
import { houseDesk, houseBook } from './chungin-house.js';

// 昼食のお膳とおかずは、中人の男性の夕食と同じもの（台の高さも同じ）
function mealTable() {
  const g = new THREE.Group();
  for (const p of CHUNGIN.META.parts) if (p.scene === 'meal' && p.node === 'Scene_meal') g.add(CHUNGIN.partMesh(p));
  return g;
}

// 読み書きの机は、中人の家の文机（本・硯・筆立てつき）。人物の動きに合う大きさにして置く。open: 机の本を開いておく
function studyDesk(open) {
  const g = new THREE.Group(), k = 0.763, put = (o, y, z) => { o.scale.setScalar(k); o.rotation.y = Math.PI; o.position.set(0, y, z); g.add(o); };
  put(houseDesk(), 0, 0.865);
  if (open) put(houseBook(), 0.5, 0.735);
  return g;
}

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
  thin: /^(Mouth_Open|N_.*Mouth_Open|Jacket|Skirt|Ribbon|Collar|Night_|Sleeve|P_Desk_(Char|Note)|P_Read_(Page|Book_Text)|P_Readd_Leaf|P_Emb_Cloth|P_Buy_|N_.*(Vest|Coat|Sleeve|Pants|Hat))/,
  clear: ['blush'],
  // 寝巻き：布団の中では寝巻きの形、立っているときは昼の衣と同じ形で布だけ替える
  nightCloth: (p) => (p.tag === 'day' && DAYWEAR.test(p.name) ? { color: '#e8d8c2' } : null),
  nightOn: (p, inBed) => inBed,
  dayAtNight: (p, inBed) => !inBed,
  // 筆は、机の上に寝かせておく
  lay: { account: 'brush' }, layAt: { account: [-0.02, 1.0] }, deskY: 0.5, pages: null,
  borrow: { meal: mealTable, readd: () => studyDesk(true), desk: () => studyDesk(false) },
});

export { WOMAN };
