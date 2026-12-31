// 中人男性（通訳官。中人・男性）の3Dモデル
// 形と動きは Blender で作ったもの（chungin-man-data.js）。動かすしくみは man-model.js。
import { META, BIN, IMG } from './chungin-man-data.js';
import { makeMan, FPS } from './man-model.js';

// ---- 調整するところ ----
const ROBE = /^(Collar|Robe|Sleeve)/;
const CHUNGIN = makeMan({ META, BIN, IMG }, {
  key: 'chungin', root: 'Chungin_Root', core: ['Chungin_Root', 'Body_Pivot', 'Head_Pivot', 'Flap_Pivot_R', 'Flap_Pivot_L', 'Night_Hand_R', 'Night_Hand_L'],
  size: 0.78,                 // ほかの人物とそろえるための大きさ
  walk: 14 / 24, run: 14 / 24, stride: 14,   // 歩く・走る：2歩にかかる秒数（小さいほど速い）と、記録のこま数
  idleWait: 7, idle: ['calm', 'thinking', 'calm', 'smile'],   // 立ち止まってから、しぐさを始めるまでの秒数と、しぐさ
  hatY: 0.6, hatSmall: 1, hat: /^Hat/, swing: [], bareIndoors: true,   // bareIndoors: 部屋の中では帽子をぬぐ（使節の接待のあいだはかぶる）
  fade: 0.35,                 // 動作の切りかわりにかける秒数
  sleep: { asleep: 340 / FPS, from: 366 / FPS, to: 430 / FPS, up: 96 / FPS },   // 就寝：眠る時刻、そのあと息をくり返す区間、起きるときに戻る所（秒）
  talk: ['mkt_b', 'mkt_c'], hold: 'mkt_a', bow: 'talk_c', bookScene: 'market', leaf: null,
  thin: /^(Mouth_Open|N_.*Mouth_Open|Robe_|Night_|Sleeve|P_Desk_Char|P_Report_Paper|P_Market_(Paper|Awning)|P_Calm|N_.*(Skirt|Coat|Sleeve))/,
  clear: ['blush'],
  // 寝巻き：布団の中では寝巻きの形、立っているときは昼の衣と同じ形で布だけ替える
  nightCloth: (p) => (p.tag === 'day' && ROBE.test(p.name) ? { color: '#e8d8c2' } : null),
  nightOn: (p, inBed) => inBed,
  dayAtNight: (p, inBed) => !inBed && !/^Belt/.test(p.name),
  // 手に持つ道具の置き方（筆は、机の上に寝かせておく）と、机の上での位置 x, z
  lay: { docs: 'brush', meal: 'sticks' }, layAt: { docs: [0.42, 0.7], meal: [-0.1, 0.53] }, deskY: 0.425, pages: null,
});

export { CHUNGIN };
