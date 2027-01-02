// 王（王族・男の子）の3Dモデル
// 形と動きは Blender で作ったもの（king-data.js）。動かすしくみは man-model.js（両班・中人・庶民の人物と共通）。
// 家具は、ゲームの宮殿にあるもの（玉座・大妃の座・学問所の机・寝殿の文机）を使う。Blender からは、手に持つ物・料理・布団・まわりの人だけを使う。
import * as THREE from '../lib/three.module.min.js';
import { META, BIN, IMG } from './king-data.js';
import { makeMan, FPS } from './man-model.js';
import { palaceDesk } from './palace.js';

// 食事の膳：寝殿の文机と同じ机を、体に合う大きさにして置く（面の高さ 0.425）。机の上の料理は Blender のもの
function mealTable() {
  const o = palaceDesk();
  o.scale.set(1.13, 0.425 / 0.47, 1.2);
  o.position.set(0, 0, 0.9);
  return o;
}

// 朝議の臣下は、品階の順に整列した官僚たち（officials.js）を部屋に置くので、場面の中の3人は使わない
META.clips.court.show = [];

// ---- 調整するところ ----
const ROBE = /^(Robe|Sleeve)/;
const KING = makeMan({ META, BIN, IMG }, {
  key: 'king', root: 'King_Root', core: ['King_Root', 'Body_Pivot', 'Head_Pivot'],
  size: 0.78,                 // ほかの人物とそろえるための大きさ
  walk: 16 / 24, run: 14 / 24, stride: 16, strideRun: 14,   // 歩く・走る：2歩にかかる秒数（小さいほど速い）と、記録のこま数
  idleWait: 7, idle: ['thinking', 'smile', 'touched'], sleepy: 'thinking',   // 立ち止まってから、しぐさを始めるまでの秒数と、しぐさ
  hatY: 0, hatSmall: 1, hat: /^$/, swing: [], bareIndoors: false, bare: true,   // bare: 翼善冠は部屋の中でもかぶる（寝間着かどうかは look.asleep で決める）
  fade: 0.35,                 // 動作の切りかわりにかける秒数
  sleep: { asleep: 196 / FPS, from: 196 / FPS, to: 268 / FPS, up: 24 / FPS },   // 就寝：眠る時刻、そのあと息をくり返す区間、起きるときに戻る所（秒）
  bedFade: true, bedSet: 'made',   // 立った姿から、なめらかに布団に入る。ふだんの布団は、平らに敷いた形
  talk: ['talk_a', 'talk_b'], hold: 'read_a', bow: 'bow_s', bookScene: 'read', leaf: 'P_Read_Leaf',
  thin: /^(Mouth_Open|Cap|Robe_|Sleeve|Collar|Belt|Dragon|Night_|P_Read_|P_Doc_|P_Bed_|N_.*(Skirt|Coat|Sleeves|Cuff|Panel|Dragon|Shoulder|Badge|Hair))/,
  clear: ['blush', 'dragon', 'dragon_shoulder', 'queen_panel'],
  // 寝間着：昼の衣と同じ形で、布だけを白に替える（袖も同じ色）
  nightCloth: (p) => (p.tag === 'day' && ROBE.test(p.name) ? { color: '#f3ead9' } : null),
  nightOn: () => true,
  dayAtNight: (p) => ROBE.test(p.name),
  lay: {}, layAt: {}, deskY: 0.5, pages: null,
  borrow: { meal: mealTable, breakfast: mealTable },
});

export { KING };
