// 王宮の使用人：宮女・内侍・守僕の3Dモデル
// 形と動きは Blender で作ったもの（servant-*-data.js）。動かすしくみは man-model.js（ほかの人物と共通）。
// する動作は、歩く・走る・お辞儀・しゃべる の4つだけ。
import * as GUNG from './servant-gung-data.js';
import * as NAESI from './servant-naesi-data.js';
import * as SUBOK from './servant-subok-data.js';
import { makeMan } from './man-model.js';

// ---- 調整するところ ----
const SIZE = 0.78;                          // ほかの人物とそろえるための大きさ
const WALK_SPEED = 1.3, RUN_SPEED = 2.8;    // 歩く・走る速さ（1秒に何m）
const RUN_CHANCE = 0.4, RUN_FROM = 5;       // 行き先が RUN_FROM m より遠いとき、急いで走る割合
const BOW_RATE = 1.5;                       // お辞儀の速さ（1 = Blender と同じ）

const make = (D, key) => makeMan(D, {
  key, root: 'Man_Root', core: Object.keys(D.META.nodes),
  size: SIZE, walk: 14 / 24, run: 11 / 24, stride: 16, strideRun: 12,
  idleWait: Infinity, idle: [], hatY: 0, hatSmall: 1, hat: /^$/, swing: [], bare: true, fade: 0.35,
  clips: { bow: 'bow', talk: 'speak', rate: { bow: BOW_RATE } },     // お辞儀としゃべるは、Blender の場面をそのまま使う
  sleep: {}, thin: /^(Mouth_Open|Hair|Robe|Jeogori|Vest|Skirt|Collar|Sleeve|Trousers|Apron|Ribbon|Sash|Hat)/, clear: ['blush'],
  nightCloth: () => null, nightOn: () => false, dayAtNight: () => false, shoeless: /^$/, lay: {}, layAt: {}, pages: null,
});
// 住民の役 → モデル。尚宮と水剌間の女官は、宮女の姿
const MODELS = { gung: make(GUNG, 'servant'), naesi: make(NAESI, 'servant'), subok: make(SUBOK, 'servant') };
const ROLES = { courtlady: 'gung', cook: 'gung', naesi: 'naesi', subok: 'subok' };

function buildServant(role) {
  const M = MODELS[ROLES[role]];
  if (!M) return null;
  const ch = M.build({ height: 1, hat: null });
  ch.userData.servantModel = M;
  return ch;
}
const poseServant = (ch, dt, sp) => ch.userData.servantModel.pose(ch, dt, sp);
// 場所の遠さから、歩くか走るかを決める
const servantSpeed = (distance) => (distance > RUN_FROM && Math.random() < RUN_CHANCE ? RUN_SPEED : WALK_SPEED);
const isBowing = (ch) => !!(ch.userData.servant && ch.userData.servant.react);

export { buildServant, poseServant, servantSpeed, isBowing, RUN_SPEED };
