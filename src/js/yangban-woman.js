// 両班の女性の3Dモデル
// 形と動きは Blender で作ったもの（yangban-woman-data.js）。動かすしくみは man-model.js（庶民の男の子と同じく、体と服が骨で曲がる）。
import { META, BIN, IMG } from './yangban-woman-data.js';
import { makeMan, FPS } from './man-model.js';

const BONES = new Set(META.bones.map((b) => b.n));
const armOf = (s) => [...BONES].filter((n) => new RegExp(`^(Arm|Fore|Hand)_${s}`).test(n));

// ---- 調整するところ ----
const YANGBAN_WOMAN = makeMan({ META, BIN, IMG }, {
  key: 'yangbanF', root: 'Woman_Root', core: Object.keys(META.nodes).filter((n) => n === 'Woman_Root' || BONES.has(n)),
  size: 0.78,                 // ほかの人物とそろえるための大きさ
  walk: 16 / 24, run: 12 / 24, stride: 16, strideRun: 12,   // 歩く・走る：2歩にかかる秒数（小さいほど速い）と、記録のこま数
  idleWait: 7, idle: ['thinking', 'smile', 'touched'], sleepy: 'thinking',   // 立ち止まってから、しぐさを始めるまでの秒数と、しぐさ
  hatY: 0, hatSmall: 1, hat: /^$/, swing: [], bareIndoors: false, bare: true,   // bare: いつも帽子がない（寝巻きかどうかは look.asleep で決める）
  fade: 0.35,                 // 動作の切りかわりにかける秒数
  sleep: { asleep: 232 / FPS, from: 250 / FPS, to: 310 / FPS, up: 62 / FPS },   // 就寝：眠る時刻、そのあと息をくり返す区間、起きるときに戻る所（秒）
  talk: ['talk_a', 'talk_b'], hold: 'read', bow: 'bow', bookScene: 'basic', leaf: null,
  // 手のしぐさは、骨の姿（gest の1こまずつ）で記録してある。顔は、目 e_ と口 m_ を別々に動かす
  gest: ['raise', 'wave_a', 'wave_b', 'talk_a', 'talk_b', 'bow', 'read'], arm: { R: armOf('R'), L: armOf('L') },
  face: { smile: { e_smile: 1, m_grin: 1 }, talk: { m_talk: 1 }, close: { e_close: 1 }, read: { e_down: 1 } },
  thin: /^(Mouth_Open|Hair|Jacket|Skirt|Collar|Sleeve|Ribbon|Flower|Night_|N_|P_Guest_|P_Desk_|P_Dinner_|P_Sleep_|P_Rite_(Screen|Tablet_Text))/,
  clear: ['blush', 'glyph', 'tablet'],
  // 寝るとき：寝巻きに着がえて、まげと髪飾りをとる
  nightCloth: () => null, nightOn: () => true, dayAtNight: () => false,
  shoeless: /^(guest|desk|meal|bow|bed)$/,
  held: /^P_(Desk_Brush|Dinner_(Chopsticks|Hand_Bowl)|Rite_Hand_Dish)/,   // 手に持つ物は、置いてある道具には入れない
  lay: {}, layAt: {}, deskY: 0.5, pages: null,
});

export { YANGBAN_WOMAN };
