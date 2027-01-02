// ゲームデータ：キャラクター、エリア、建物、住民
// 座標の単位はメートル相当。+z が南、-z が北（王宮は北側）。

const CLASSES = ['royal', 'yangban', 'jungin', 'commoner'];

// キャラクターの見た目：参考資料「身分別の服飾」に合わせて、身分ごとに男女2人ずつ
// 王族=赤と金、両班=紺（男）・若草色と紫（女）、中人=青鼠（男）・薄紫（女）、常民=生成りと茶
const DEFAULT_GENDER = { royal: 'f', yangban: 'm', jungin: 'm', commoner: 'f' };
const LOOKS8 = {
  royal_m: {
    model: 'king', // 王の3Dモデル（king.js）
    gender: 'm', skin: 0xf3cfb0, hair: 0x241b17, hairStyle: 'topknot',
    top: 0xc8423c, topTrim: 0xf3c64f, bottom: 0xc8423c, hem: 0xa8352f, hat: 'royalCrown', accessory: 'royalBelt', height: 1.0,
  },
  royal_f: {
    model: 'princess', // 王女の3Dモデル（princess.js）
    gender: 'f', skin: 0xf6d2b6, hair: 0x2b201c, hairStyle: 'bun', longJacket: true,
    top: 0xd0483c, topTrim: 0xf3c64f, bottom: 0xc0403a, hem: 0x2f4f8f, hat: 'queenCrown', accessory: 'binyeo', height: 0.92,
  },
  yangban_m: {
    model: 'yangbanMan', // 両班男性の3Dモデル（yangban-man.js）
    gender: 'm', skin: 0xf3cfb0, hair: 0x241b17, hairStyle: 'topknot',
    top: 0x35487c, topTrim: 0x24345e, bottom: 0x35487c, hem: 0x2a3a66, hat: 'gat', accessory: 'book', height: 1.0,
  },
  yangban_f: {
    model: 'yangbanWoman', // 両班の女性の3Dモデル（yangban-woman.js）
    gender: 'f', skin: 0xf6d2b6, hair: 0x3a2620, hairStyle: 'bun',
    top: 0x8f4453, topTrim: 0xf1e2c8, bottom: 0x8a3f50, hem: 0x7a3546, hat: null, accessory: 'binyeo', height: 0.94,
  },
  jungin_m: {
    model: 'chunginMan', // 中人男性（通訳官）の3Dモデル（chungin-man.js）
    gender: 'm', skin: 0xf1c9a8, hair: 0x2a1f1a, hairStyle: 'topknot',
    top: 0x2b4468, topTrim: 0xf4f1ea, bottom: 0x2b4468, hem: 0x223757, hat: 'samo', accessory: 'medbag', badge: 'crane', belt: true, height: 0.98,
  },
  jungin_f: {
    model: 'chunginWoman', // 中人の女性の3Dモデル（chungin-woman.js）
    gender: 'f', skin: 0xf3cdb0, hair: 0x2b201c, hairStyle: 'bun',
    top: 0xa8505c, topTrim: 0xf1e6d2, bottom: 0x5a6238, hem: 0x4b5230, hat: null, accessory: null, height: 0.93,
  },
  commoner_m: {
    model: 'commonerMan', // 庶民の男の子の3Dモデル（commoner-man.js）
    gender: 'm', skin: 0xecc39f, hair: 0x2f231d, hairStyle: 'topknot', pants: true,
    top: 0xf2e9d6, topTrim: 0xd9cbb0, bottom: 0xebe0c8, hem: 0xd9cbb0, hat: 'headband', accessory: 'basket', height: 0.86,
  },
  commoner_f: {
    model: 'commonerWoman', // 庶民の女の子の3Dモデル（commoner-woman.js）
    gender: 'f', skin: 0xf0c4a0, hair: 0x2f231d, hairStyle: 'bun',
    top: 0xf0e4cd, topTrim: 0x9a7b5c, bottom: 0xa07e5d, hem: 0x86684b, hat: null, accessory: null, height: 0.84,
  },
};
function lookFor(cls, g) {
  const gg = g === 'm' || g === 'f' ? g : DEFAULT_GENDER[cls] || 'f';
  return LOOKS8[`${cls}_${gg}`] || LOOKS8.commoner_f;
}
// 以前からの呼び方（身分だけ）：既定の性別の見た目
const LOOKS = { royal: lookFor('royal'), yangban: lookFor('yangban'), jungin: lookFor('jungin'), commoner: lookFor('commoner') };

// 住民の見た目（役割ごと）
const NPC_LOOKS = {
  guard: { gender: 'm', skin: 0xeec5a2, hair: 0x241b17, hairStyle: 'topknot', top: 0x3f5f8f, topTrim: 0xc8423c, bottom: 0x3f5f8f, hem: 0x34507a, hat: 'jeollip', accessory: 'spear', height: 1.02 },
  official: { gender: 'm', skin: 0xf1c9a8, hair: 0x241b17, hairStyle: 'topknot', top: 0x4f7fb8, topTrim: 0x2c4e78, bottom: 0x4f7fb8, hem: 0x416ea3, hat: 'samo', accessory: 'sash', height: 1.0 },
  cook: { gender: 'f', skin: 0xf4cdb0, hair: 0x2b201c, hairStyle: 'bun', top: 0x9cc58f, topTrim: 0x5f8a54, bottom: 0x3f5f8f, hem: 0x34507a, hat: null, accessory: null, height: 0.95 },
  scholar: { gender: 'm', skin: 0xf3cfb0, hair: 0x241b17, hairStyle: 'topknot', top: 0x3f5288, topTrim: 0x24345e, bottom: 0x3f5288, hem: 0x2a3a66, hat: 'gat', accessory: 'book', height: 1.0 },
  teacher: { gender: 'm', skin: 0xf0c8a6, hair: 0x9a948c, hairStyle: 'topknot', top: 0xe8e2d4, topTrim: 0xa99f8a, bottom: 0xe8e2d4, hem: 0xd9d1c0, hat: 'gat', accessory: 'beard', height: 1.0 },
  // 大妃（王の母）：落ち着いた色の唐衣と、ゆったりした髪
  dowager: { gender: 'f', skin: 0xeec9ad, hair: 0x5a504a, hairStyle: 'bun', longJacket: true, top: 0x5a6f9a, topTrim: 0xd9b45a, bottom: 0x3f4f7a, hem: 0x2f3f6a, hat: null, accessory: 'binyeo', height: 0.98 },
  // 文官（赤い団領・鶴の胸背）と武官（青い団領・虎の胸背・刀）
  civil: { gender: 'm', skin: 0xf3cfb0, hair: 0x241b17, hairStyle: 'topknot', top: 0xa8322c, topTrim: 0x8a2a24, bottom: 0xa8322c, hem: 0x8a2a24, hat: 'samo', badge: 'crane', belt: true, accessory: null, height: 1.0 },
  military: { gender: 'm', skin: 0xf1c9a8, hair: 0x241b17, hairStyle: 'topknot', top: 0x2a3a6e, topTrim: 0xb8322c, bottom: 0x2a3a6e, hem: 0xb8322c, hat: 'samo', badge: 'tiger', belt: true, accessory: 'sword', height: 1.0 },
  // 医官：緑の団領（官服）に烏紗帽（サモ）、胸背と角帯。往診の薬の袋
  doctor: { gender: 'm', skin: 0xf1c9a8, hair: 0x2a1f1a, hairStyle: 'topknot', top: 0x2f6b55, topTrim: 0x24503f, bottom: 0x2f6b55, hem: 0x24503f, hat: 'samo', accessory: 'medbag', beard: true, badge: 'crane', belt: true, height: 1.0 },
  // 許浚（ホ・ジュン）：『東医宝鑑』をまとめた御医。位の高い官僚の赤い団領
  heojun: { gender: 'm', skin: 0xeec4a2, hair: 0x3a3330, hairStyle: 'topknot', top: 0x9a3a32, topTrim: 0x7a2a24, bottom: 0x9a3a32, hem: 0x7a2a24, hat: 'samo', accessory: 'book', beard: true, beardColor: 0xd9d4cc, badge: 'crane', belt: true, height: 1.02 },
  interp: { gender: 'm', skin: 0xf1c9a8, hair: 0x2a1f1a, hairStyle: 'topknot', top: 0x8d84b8, topTrim: 0x5b5388, bottom: 0x8d84b8, hem: 0x7a71a6, hat: 'cap', accessory: null, height: 1.0 },
  merchant: { gender: 'm', skin: 0xebbf98, hair: 0x2f231d, hairStyle: 'topknot', top: 0xf2e6cf, topTrim: 0xb89a74, bottom: 0xc9b08a, hem: 0xb89a74, hat: 'headband', accessory: null, height: 0.98 },
  villager: { gender: 'f', skin: 0xefc29c, hair: 0x2f231d, hairStyle: 'bun', top: 0xf0e4cd, topTrim: 0x9a7b5c, bottom: 0xa07e5d, hem: 0x86684b, hat: null, accessory: null, height: 0.95 },
  farmer: { model: 'farmer', gender: 'm', skin: 0xe8bd98, hair: 0x2f231d, hairStyle: 'topknot', pants: true, top: 0xf2e9d6, topTrim: 0xd9cbb0, bottom: 0xebe0c8, hem: 0xd9cbb0, hat: 'headband', accessory: 'basket', height: 1.0 },
  lady: { gender: 'f', skin: 0xf6d2b6, hair: 0x2b201c, hairStyle: 'bun', top: 0xc4dca2, topTrim: 0x7c5aa6, bottom: 0x8d6fbd, hem: 0x6f529a, hat: null, accessory: 'binyeo', height: 0.96 },
  junginwoman: { gender: 'f', skin: 0xf3cdb0, hair: 0x2b201c, hairStyle: 'bun', top: 0xd1c3ea, topTrim: 0x7f61b3, bottom: 0x9e8bcc, hem: 0x8270b3, hat: null, accessory: null, height: 0.95 },
  courtlady: { gender: 'f', skin: 0xf4cdb0, hair: 0x2b201c, hairStyle: 'bun', top: 0x9cc58f, topTrim: 0x5f8a54, bottom: 0x3f5f8f, hem: 0x34507a, hat: null, accessory: null, height: 0.95 },
  child: { gender: 'm', skin: 0xf2c8a4, hair: 0x2f231d, hairStyle: 'braid', top: 0xf6eedd, topTrim: 0xe39a5a, bottom: 0xd9c4a0, hem: 0xc9b08a, hat: null, accessory: null, height: 0.72 },
};

const WORLD_BOUNDS = { minX: -76, maxX: 50, minZ: -97, maxZ: 62 };
const SPAWN = { x: 0, z: 10, yaw: Math.PI };

// エリア（マップ表示・到達判定に使う）
const AREAS = [
  { id: 'palace', x0: -44, x1: 44, z0: -93, z1: -29, color: '#f0af3f', spawn: { x: 0, z: -22 } },
  { id: 'yangban', x0: -73, x1: -10, z0: -28, z1: 25.5, color: '#b3dfea', spawn: { x: -38.2, z: 28.5 } },
  { id: 'seodang', x0: -40, x1: -16, z0: 31.3, z1: 49.3, color: '#cfe8c4', spawn: { x: -14, z: 39.3 } },
  { id: 'jungin', x0: 5, x1: 49, z0: -23.4, z1: 6, color: '#c9dcd9', spawn: { x: 13.5, z: 3 } },
  { id: 'market', x0: 4, x1: 41, z0: 10.4, z1: 30, color: '#f6d8a8', spawn: { x: 3.4, z: 23.2 } },
  { id: 'village', x0: -12, x1: 42, z0: 33, z1: 56, color: '#e6d3b3', spawn: { x: 2, z: 36 } },
];

// 入れる建物・調べられる場所
// exp: そこで体験できる身分と体験番号
const BUILDINGS = [
  { id: 'gate', name: 'bld_gate', x: 0, z: -30, r: 6, kind: 'gate' },
  { id: 'hall', name: 'bld_hall', x: 0, z: -56.4, r: 3.4, kind: 'enter', interior: 'hall', host: 'official', exp: { cls: 'royal', n: 1 }, exit: { x: 0, z: -56.3 } },
  { id: 'kitchen', name: 'bld_kitchen', x: 32.7, z: -47.7, r: 3, kind: 'enter', interior: 'kitchen', host: 'cook', exp: { cls: 'royal', n: 2 }, exit: { x: 32.7, z: -47.6 } },
  // 両班の屋敷。exit.yaw は建物の正面の向き（省くと南）
  { id: 'yangban', name: 'bld_yangban', x: -57.1, z: 10, r: 2.8, kind: 'enter', interior: 'yangban', host: 'scholar', exp: { cls: 'yangban', n: 2 }, exit: { x: -57.1, z: 11.5 } },
  { id: 'anchae', name: 'bld_anchae', x: -32.8, z: -12.7, r: 2.8, kind: 'enter', interior: 'anchae', host: 'lady', exit: { x: -32.8, z: -11.3 } },
  { id: 'ykitchen', name: 'bld_ykitchen', x: -17.6, z: -13.6, r: 2.4, kind: 'enter', interior: 'ykitchen', host: 'villager', exit: { x: -17.6, z: -12.6 } },
  { id: 'sadang', name: 'bld_sadang', x: -55.3, z: -17.7, r: 2.8, kind: 'enter', interior: 'sadang', host: 'scholar', exit: { x: -55.3, z: -16 } },
  { id: 'ystore', name: 'bld_ystore', x: -63.8, z: -9.1, r: 2.4, kind: 'enter', interior: 'ystore', host: 'farmer', exit: { x: -63.8, z: -8 } },
  { id: 'gwang', name: 'bld_gwang', x: -25.1, z: -7.1, r: 2.2, kind: 'enter', interior: 'gwang', host: 'villager', exit: { x: -26.1, z: -7.1, yaw: -Math.PI / 2 } },
  { id: 'bakkat', name: 'bld_bakkat', x: -40.4, z: -7.2, r: 2.2, kind: 'enter', interior: 'bakkat', host: 'villager', exit: { x: -39.4, z: -7.2, yaw: Math.PI / 2 } },
  { id: 'haengnang', name: 'bld_haengnang', x: -57.6, z: 16.5, r: 2.4, kind: 'enter', interior: 'haengnang', host: 'farmer', exit: { x: -57.6, z: 15.4, yaw: Math.PI } },
  { id: 'chimjeon', name: 'bld_chimjeon', x: -26.9, z: -70.2, r: 3, kind: 'enter', interior: 'chimjeon', host: 'courtlady', exit: { x: -26.9, z: -70.1 } },
  { id: 'daebi', name: 'bld_daebi', x: 0, z: -79.2, r: 3, kind: 'enter', interior: 'daebi', host: 'dowager', exit: { x: 0, z: -79.1 } },
  { id: 'study', name: 'bld_study', x: -31.8, z: -47.5, r: 3, kind: 'enter', interior: 'study', host: 'official', exit: { x: -31.8, z: -47.4 } },
  { id: 'seodang', name: 'bld_seodang', x: -28, z: 39.3, r: 5.5, kind: 'enter', interior: 'seodang', host: 'teacher', exp: { cls: 'yangban', n: 1 } },
  { id: 'clinic', name: 'bld_clinic', x: 11, z: -10, r: 5.5, kind: 'enter', interior: 'clinic', host: 'heojun', exp: { cls: 'jungin', n: 1 } },
  // 中人の家（訳官の家）：サランチェ＝書斎、アンチェ＝寝室と針仕事の部屋、台所、収納
  { id: 'interp', name: 'bld_interp', x: 24.9, z: 0.6, r: 2.8, kind: 'enter', interior: 'interp', host: 'interp', exp: { cls: 'jungin', n: 2 }, exit: { x: 24.9, z: 2.3 } },
  { id: 'janchae', name: 'bld_janchae', x: 24.1, z: -14.3, r: 2.8, kind: 'enter', interior: 'janchae', host: 'junginwoman', exit: { x: 24.1, z: -12.8 } },
  { id: 'jkitchen', name: 'bld_jkitchen', x: 34.7, z: -14.5, r: 2.4, kind: 'enter', interior: 'jkitchen', host: 'villager', exit: { x: 34.7, z: -13.2 } },
  { id: 'jstore', name: 'bld_jstore', x: 43.4, z: -0.9, r: 2.4, kind: 'enter', interior: 'jstore', host: 'villager', exit: { x: 43.4, z: 0.6 } },
  { id: 'shop', name: 'bld_shop', x: 21.6, z: 17.6, r: 2.6, kind: 'enter', interior: 'shop', host: 'merchant', exp: { cls: 'commoner', n: 1 }, exit: { x: 21.6, z: 18.6 } },
  { id: 'house', name: 'bld_house', x: 24.1, z: 43, r: 3.2, kind: 'enter', interior: 'house', host: 'villager', exp: { cls: 'commoner', n: 2 }, exit: { x: 24.1, z: 44.6 } },
];

// 王宮に入れない身分（門番に止められる）
const PALACE_BLOCKED = ['commoner'];

// 歩き回る住民（エリアの中をランダムに歩く）
// 住民。plan は [開始時, 終了時, エリアid または範囲] の一覧で、どれにも当たらない時間は家に帰っている（姿が見えない）
const YARD = { x0: -54.6, x1: -43.4, z0: 12.5, z1: 16 };          // 両班の屋敷：舎廊채の前庭
const INNER_YARD = { x0: -37.1, x1: -28.4, z0: -10, z1: 1.8 };    // 内庭（안마당）
const WORK_YARD = { x0: -26.5, x1: -13.4, z0: 7.8, z1: 16.1 };    // 井戸と馬小屋のある庭
const FIELD = { x0: -10.6, x1: -5, z0: 37.5, z1: 46.5 };                // 畑のわき
const CLINIC_YARD = { x0: 6, x1: 16, z0: -6, z1: 5 };                   // 医院の前
const HOUSE_YARD = { x0: 24, x1: 37.5, z0: -11.5, z1: -6 };             // 中人の家の中庭
// 王女の居室の前
const CHIMJEON = { x0: -34, x1: -20, z0: -68, z1: -62 };
const DAEBI_YARD = { x0: -12, x1: 12, z0: -77, z1: -68 };     // 大妃殿の前
const COURT = { x0: -20, x1: 20, z0: -51.5, z1: -36 };        // 中庭
const KITCHEN_YARD = { x0: 25, x1: 41, z0: -46, z1: -43 };   // 水刺間の前
const STREET = { x0: 5, x1: 35, z0: 21.2, z1: 25.2 };                    // 市場の通り
// 市場の屋台（market.js の形と同じ場所）。bx は Blender の x、side は通りの北(N)・南(S)・つきあたり(E)
// kind は daily.js の ITEMS の種類：0 野菜、1 布、2 焼き物、3 果物、4 魚と穀物、5 籠とわら細工
// seller は売り手の立つ所 [横, 奥へ]（なければ、だれも立たない）
const MARKET_STALLS = [
  [-13.6, 'N', 1, [0, 0.72]], [-10.85, 'N', 1, [0, 0.35]], [-8.05, 'N', 0, [0, 0.35]], [-5.2, 'N', 2, [-0.2, 0.45]], [-2.3, 'N', 5, [0, 0.35]],
  [5.6, 'N', 3, [0, 0.45]], [8.6, 'N', 3, [-0.1, 0.45]],
  [-11.6, 'S', 4, [0, 0.85]], [-8.7, 'S', 5, null], [-5.8, 'S', 5, [-0.75, 0.5]], [-2.9, 'S', 5, [0, 0.4]], [0, 'S', 4, [0.7, 0.45]], [2.9, 'S', 4, [0, 0.45]],
  [19.4, 'E', 5, [0, 0.45]],
].map(([bx, side, kind, s], id) => {
  const x = 20 + bx;
  if (side === 'E') return { id, bx, side, kind, x, z: 21.2, front: [37.3, 21.2], seller: [x + s[1], 21.2], yaw: -Math.PI / 2 };
  const n = side === 'N', z = n ? 18.82 : 27.7;
  return { id, bx, side, kind, x, z, front: [x, n ? 20.9 : 25.6], seller: s && [x + s[0], n ? z - s[1] : z + s[1]], yaw: n ? 0 : Math.PI };
});
const NPCS = [
  { role: 'guard', x: -5.6, z: -24.2, area: null, fixed: true, yaw: 0 },
  { role: 'guard', x: 5.6, z: -24.2, area: null, fixed: true, yaw: 0 },
  { role: 'official', x: -9, z: -44, wander: COURT, plan: [[5, 19, COURT]] },
  { role: 'official', x: 10, z: -48, wander: COURT, plan: [[5, 19, COURT]] },
  { role: 'cook', x: 30, z: -44.5, wander: KITCHEN_YARD, plan: [[4, 21, KITCHEN_YARD]] },
  { role: 'courtlady', x: -23, z: -67, wander: CHIMJEON },
  // 王宮の使用人：内侍は正殿の前、守僕は大妃殿の前
  { role: 'naesi', x: 4, z: -46, wander: COURT, plan: [[5, 21, COURT]] },
  { role: 'subok', x: 6, z: -74, wander: DAEBI_YARD, plan: [[5, 20, DAEBI_YARD]] },
  { role: 'scholar', x: -49.6, z: 14.3, wander: YARD, plan: [[5, 22, YARD]] },
  { role: 'lady', x: -32.8, z: -5.7, wander: INNER_YARD, plan: [[6, 21, INNER_YARD]] },
  { role: 'villager', x: -22.1, z: 14.8, wander: WORK_YARD, plan: [[5, 20, WORK_YARD]] },
  { role: 'teacher', x: -22, z: 43.3, area: 'seodang', fixed: true, yaw: 0.6, plan: [[6, 18, 'seodang']] },
  { role: 'child', x: -24, z: 42.3, area: 'seodang', work: 'read', plan: [[7, 15, 'seodang']] },
  { role: 'child', x: -20, z: 46.3, area: 'seodang', work: 'read', plan: [[7, 15, 'seodang']] },
  { role: 'doctor', x: 9, z: -4, wander: CLINIC_YARD, plan: [[6, 19, CLINIC_YARD]] },
  { role: 'interp', x: 33, z: -6, wander: HOUSE_YARD, plan: [[6, 19, HOUSE_YARD]] },
  { role: 'junginwoman', x: 30, z: -9, wander: HOUSE_YARD, plan: [[6, 20, HOUSE_YARD]] },
  // 市場の屋台の売り手（売り台の後ろに立って客の方を向く）
  ...MARKET_STALLS.filter((s) => s.seller).map(({ id, seller: [x, z], yaw }) => ({ role: id % 3 === 1 ? 'villager' : 'merchant', x, z, fixed: true, seller: true, stall: id, yaw, plan: [[6, 19, { x0: x - 1, x1: x + 1, z0: z - 0.6, z1: z + 0.6 }]] })),
  { role: 'villager', x: 17, z: 23, wander: STREET, plan: [[7, 18, STREET]] },
  { role: 'villager', x: 10, z: 42, area: 'village', plan: [[4, 21, 'village']] },
  { role: 'villager', x: 34, z: 48, area: 'village', plan: [[4, 21, 'village']] },
  // 畑のうねのあいだで、くわを使って耕す
  { role: 'farmer', x: -10.2, z: 43.5, fixed: true, yaw: 0.3, plan: [[4, 18, FIELD], [18, 21, 'village']] },
  { role: 'farmer', x: -5.4, z: 39.5, fixed: true, yaw: -0.4, plan: [[4, 18, FIELD], [18, 21, STREET]] },
  { role: 'child', x: 16, z: 50, area: 'village', plan: [[7, 19, 'village']] },
  { role: 'merchant', x: -4, z: 4, area: null, wander: { x0: -6, x1: 6, z0: -20, z1: 30 }, plan: [[6, 20, { x0: -6, x1: 6, z0: -20, z1: 30 }]] },
];


export {
  CLASSES,
  DEFAULT_GENDER,
  LOOKS8,
  lookFor,
  LOOKS,
  NPC_LOOKS,
  WORLD_BOUNDS,
  SPAWN,
  AREAS,
  BUILDINGS,
  MARKET_STALLS,
  PALACE_BLOCKED,
  NPCS,
};
