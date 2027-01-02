// 庶民の女の子の3Dモデル
// 形と動きは Blender で作ったもの（commoner-woman-data.js）。動かすしくみは man-model.js（両班・中人の人物と共通）。
// かまどと井戸は、ゲームの家と村にあるものを使う。
import { META, BIN, IMG } from './commoner-woman-data.js';
import { makeMan, FPS } from './man-model.js';

// ---- 調整するところ ----
const DAYWEAR = /^(Jacket|Skirt|Sleeve)/;
const COMMONER = makeMan({ META, BIN, IMG }, {
  key: 'commonerF', root: 'Woman_Root', core: ['Woman_Root', 'Body_Pivot', 'Head_Pivot'],
  size: 0.78,                 // ほかの人物とそろえるための大きさ
  walk: 14 / 24, run: 12 / 24, stride: 14, strideRun: 12,   // 歩く・走る：2歩にかかる秒数（小さいほど速い）と、記録のこま数
  idleWait: 7, idle: ['thinking', 'smile', 'touched'], sleepy: 'thinking',   // 立ち止まってから、しぐさを始めるまでの秒数と、しぐさ
  hatY: 0, hatSmall: 1, hat: /^$/, swing: [], bareIndoors: false, bare: true,   // bare: いつも帽子がない（寝巻きかどうかは look.asleep で決める）
  fade: 0.35,                 // 動作の切りかわりにかける秒数
  sleep: { asleep: 130 / FPS, from: 172 / FPS, to: 206 / FPS, up: 40 / FPS, swing: true },   // 就寝：眠る時刻、そのあと息をくり返す区間（行ったり来たり）、起きるときに戻る所（秒）
  talk: ['talk_a', 'talk_b'], hold: 'read', bow: 'bow', bookScene: 'basic', leaf: null,
  thin: /^(Mouth_Open|Jacket|Skirt|Under_|Ribbon|Collar|Night_|Sleeve|N_|P_Sell_|P_Sleep_|P_Meal_|P_Wash_|P_Loom_|P_Prep_|P_Draw_|P_Mend_)/,
  clear: ['blush'],
  // 寝巻き：昼の衣と同じ形で、布だけを生成りの麻に替える（袖も同じ色）。胸のリボンは、寝巻きの小さな結び紐に替える
  nightCloth: (p) => (p.tag !== 'day' ? null : DAYWEAR.test(p.name) ? { color: '#e4d5ba' } : /^Collar/.test(p.name) ? { color: '#eee3ce' } : null),
  nightOn: () => true,
  dayAtNight: (p) => !/^Ribbon/.test(p.name),
  lay: {}, layAt: {}, deskY: 0.5, pages: null,
});

export { COMMONER };
