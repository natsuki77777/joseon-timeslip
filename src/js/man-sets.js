// 両班の男性と女性・中人の男性と女性の仕事の道具（机・茶器・お膳とご飯・布団など）を、はじめから部屋や外に置いておく
import * as THREE from '../lib/three.module.min.js';
import { YANGBAN } from './yangban-man.js';
import { CHUNGIN } from './chungin-man.js';
import { WOMAN } from './chungin-woman.js';
import { COMMONER } from './commoner-woman.js';
import { COMMONER_MAN } from './commoner-man.js';
import { YANGBAN_WOMAN } from './yangban-woman.js';
import { KING } from './king.js';
import { buildRanks } from './officials.js';
import { TASKS } from './daily.js';
import { lookFor } from './data.js';

// 予定表の種類 → 人物、仕事の部屋 room、寝起きする部屋 home、布団の位置、仕事の種類ごとの場面の名前
// （両班男性の祖先への礼は祠堂の中の祭壇に向かって行うので、何も置かない）
const MEN = {
  yangban_m: { man: YANGBAN, cls: 'yangban', room: 'yangban', home: 'yangban', bed: [3.85, -0.75], scenes: { read: 'read', poem: 'poem', greet: 'guest', inspect: 'land', eat: 'meal' } },
  // 両班の女性。仕事の道具は、みな안채に置いておく。breakfast: 朝ご飯も、夕食のお膳で食べる（朝の礼は祠堂の中、家の指図は안채の前で行うので、何も置かない）
  yangban: { man: YANGBAN_WOMAN, cls: 'yangban', sex: 'f', breakfast: true, room: [], home: 'anchae', bed: [-8.9, -1.0], scenes: { greet: 'guest', account: 'desk', rite: 'rite', eat: 'meal' } },
  jungin_m: { man: CHUNGIN, cls: 'jungin', room: 'interp', home: 'janchae', bed: [-3.7, -1.9], scenes: { docs: 'docs', envoy: 'envoy', trade: 'market', brief: 'report', eat: 'meal' } },
  // 中人の女性。仕事が2つの場面に分かれるときは、続けて行う（場所が変わるときは daily.js の then）
  jungin: { man: WOMAN, cls: 'jungin', sex: 'f', own: true, room: ['jkitchen'], home: 'janchae', bed: [-3.7, -1.9], scenes: { study: ['desk'], cook: ['cook', 'tidk'], sew: ['emb', 'emb'], lunch: ['meal'], trade: ['price', 'buy'], house: ['account', 'tids'] } },
  // 庶民の女の子。家の中では家のかまどと機を使うので、部屋には何も置かない（home なし）。外に置くのは、井戸のつるべ・井戸端のたらい・木かげの昼ご飯・市場の屋台
  commoner: { man: COMMONER, cls: 'commoner', sex: 'f', own: true, room: [], home: null, bed: null, scenes: { fire: ['fire', 'prep'], wash: ['draw', 'wash'], loom: ['loom'], eat: ['meal'], sell: ['sell'], weave: ['loom', 'mend'] } },
  // 庶民の男の子。かまど・畑は家と村のものを使う。外に置くのは、木かげの昼ご飯・市場の屋台（inHand: 手に持つ道具だけの場面なので、何も置かない）
  commoner_m: { man: COMMONER_MAN, cls: 'commoner', own: true, breakfast: true, room: [], home: null, bed: null, inHand: ['hoe'], scenes: { fire: ['fire'], hoe: ['hoe'], eat: ['meal'], sell: ['sell'], weave: ['shoes'] } },
  // 王。宮殿の家具を使うので、部屋に置くのは、大妃・臣下・料理・文書・布団だけ（palace）。always: いつもそこにいる人の場面
  royal_m: { man: KING, cls: 'royal', own: true, palace: true, breakfast: true, room: ['daebi', 'study', 'hall'], home: 'chimjeon', bed: [0, -3.7, 0.34, -Math.PI / 2], always: ['munan'], scenes: { munan: ['munan'], read: ['read'], court: ['court'], lunch: ['meal'], doc: ['doc'], gift: ['gift'] } },
};
// 部屋の種類 → その部屋の道具を使う人の予定表。中人の女性の道具は、本人のときだけ置く（アンチェは中人の男性と同じ部屋なので）
const usesRoom = (r, type) => [MEN[r].home].concat(MEN[r].room).includes(type);
const manRoomRole = (type, role) => (MEN[role] && usesRoom(role, type) ? role : Object.keys(MEN).find((r) => !MEN[r].own && usesRoom(r, type)));
const sexOf = (role) => MEN[role].sex || 'm';
// 朝議の官僚：正殿に、王に近いほうから品階の順（紅・紅・青・緑の官服）に並ぶ。[官服の色, 前後の位置]
const COURT = { rows: [['red', 0.1], ['red', 1.3], ['blue', 2.5], ['green', 3.7]], files: [1.55, 2.85] };
// room に部屋の種類を渡すと部屋の中、省くと外。cols は [x0, x1, z0, z1, その道具]（道具が出ているあいだだけ、ぶつかる）
// 場面が始まる位置・向き（daily.js）に合わせて置く
function placeManSets(role, room, home_ = false) {
  const { man, cls, home, bed: bedAt, scenes } = MEN[role], indoor = !!room;
  const group = new THREE.Group(), sets = {}, cols = [], look = lookFor(cls, sexOf(role)), list = [];
  for (const k of TASKS[role]) {
    if (!scenes[k.act] || (MEN[role].inHand || []).includes(k.act) || (k.inside || null) !== (room || null)) continue;
    const names = [].concat(scenes[k.act]);
    list.push([names[0], indoor ? k.inAt : k.at, indoor ? k.inFace : k.face]);
    if (k.then && k.then.inAt) list.push([names[1], k.then.inAt, k.then.inFace]);
  }
  // 中人の女性は、部屋の中では家の家具を使う。置いておくのは、書斎から運んだ文机だけ
  // 王は、朝と夜の寝殿には、昼食の膳を出さない
  if (MEN[role].palace && indoor) { if (home_) list.splice(0, list.length, ...list.filter(([n]) => n !== 'meal')); } else if (MEN[role].own && indoor) list.splice(0, list.length, ...list.filter(([n]) => n === 'desk'));
  for (const [name, at, to] of list) {
    if (name === 'court') {
      const g = sets.court = buildRanks(COURT.rows, COURT.files);
      g.userData.stay = true;    // 場面のあいだも、そのまま並んでいる
      for (const o of g.userData.officials) cols.push([o.position.x - 0.25, o.position.x + 0.25, o.position.z - 0.25, o.position.z + 0.25, g]);
      group.add(g);
      continue;
    }
    const g = MEN[role].own && indoor && !MEN[role].palace ? man.desk(look) : man.props(name, look);
    g.position.x = at[0]; g.position.z = at[1];
    g.rotation.y = Math.atan2(to[0] - at[0], to[1] - at[1]);
    for (const o of g.userData.people) o.visible = false;
    group.add(g);
    g.updateMatrixWorld(true);
    // 机やお膳は、通りぬけられないようにする
    // （床の敷物は数えない。机と同じ形にまとまっていることがあるので、高さ 0.2m より上、屋台の日よけより下の点だけを見る）
    if (MEN[role].own) { if (name !== 'draw') cols.push(...footprint(g).map((c) => [...c, g])); sets[name] = g; continue; }
    const all = new THREE.Box3(), v = new THREE.Vector3();
    g.traverse((o) => {
      if (!o.isMesh) return;
      for (let p = o; p; p = p.parent) if (g.userData.people.includes(p)) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) if (v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).y > 0.2 && v.y < 1.8) all.expandByPoint(v);
    });
    if (!all.isEmpty()) cols.push([all.min.x, all.max.x, all.min.z, all.max.z, g]);
    sets[name] = g;
  }
  if (indoor && room === home) {
    const bed = man.bed(look);
    bed.position.set(bedAt[0], bedAt[2] || 0, bedAt[1]);
    bed.rotation.y = bedAt[3] || 0;
    group.add(bed);
    sets.bed = bed;
  }
  // 同じ文机を使う場面（そのあいだは、場面の机と入れかえる）
  if (MEN[role].own && sets.desk) sets.account = sets.meal = sets.desk;
  return { group, sets, cols };
}

// 道具が床をふさいでいる所（高さ 0.2〜1m）を、小さなますに分けて調べ、横に続くますを1つの四角にまとめる。人が囲まれて座る場面でも、まわりを歩けるように
// lo: これより低い物（敷物・座布団）は数えない。skip(物): 数えない物
function footprint(g, S = 0.16, { lo = 0.2, hi = 1, skip = () => false } = {}) {
  const cells = new Set(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), q = new THREE.Vector3();
  g.traverse((o) => {
    if (!o.isMesh || !o.geometry.index) return;
    for (let p = o; p; p = p.parent) if ((g.userData.people || []).includes(p) || !p.visible || skip(p)) return;
    const pos = o.geometry.attributes.position, ix = o.geometry.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      A.fromBufferAttribute(pos, ix[i]).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(pos, ix[i + 1]).applyMatrix4(o.matrixWorld); C.fromBufferAttribute(pos, ix[i + 2]).applyMatrix4(o.matrixWorld);
      if (Math.max(A.y, B.y, C.y) < lo || Math.min(A.y, B.y, C.y) > hi) continue;
      const n = Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / S) + 1;
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
        q.set(0, 0, 0).addScaledVector(A, a / n).addScaledVector(B, b / n).addScaledVector(C, 1 - (a + b) / n);
        if (q.y > lo && q.y < hi) cells.add(Math.floor(q.x / S) + ',' + Math.floor(q.z / S));
      }
    }
  });
  const rows = new Map(), out = [];
  for (const c of cells) { const [x, z] = c.split(',').map(Number); if (!rows.has(z)) rows.set(z, []); rows.get(z).push(x); }
  for (const [z, xs] of rows) {
    xs.sort((a, b) => a - b);
    for (let i = 0, from = xs[0]; i < xs.length; i++) if (xs[i + 1] !== xs[i] + 1) { out.push([from * S, (xs[i] + 1) * S, z * S, (z + 1) * S]); from = xs[i + 1]; }
  }
  return out;
}

// 王の朝ご飯の膳（寝殿）。真ん中が原点
const MEAL_SIT = 0.67;      // 膳の真ん中から、座る所まで
function kingBreakfast() {
  const g = new THREE.Group(), o = KING.props('breakfast', lookFor('royal', 'm'));
  o.position.z = -MEAL_SIT;
  g.add(o);
  return g;
}

export { MEAL_SIT, kingBreakfast, MEN, manRoomRole, sexOf, placeManSets, footprint };
