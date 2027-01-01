// 両班男性・中人男性の仕事の道具（机・茶器・お膳とご飯・布団など）を、はじめから部屋や外に置いておく
import * as THREE from '../lib/three.module.min.js';
import { YANGBAN } from './yangban-man.js';
import { CHUNGIN } from './chungin-man.js';
import { TASKS } from './daily.js';
import { lookFor } from './data.js';

// 予定表の種類 → 人物、仕事の部屋 room、寝起きする部屋 home、布団の位置、仕事の種類ごとの場面の名前
// （両班男性の祖先への礼は祠堂の中の祭壇に向かって行うので、何も置かない）
const MEN = {
  yangban_m: { man: YANGBAN, cls: 'yangban', room: 'yangban', home: 'yangban', bed: [3.95, -0.75], scenes: { read: 'read', poem: 'poem', greet: 'guest', inspect: 'land', eat: 'meal' } },
  jungin_m: { man: CHUNGIN, cls: 'jungin', room: 'interp', home: 'janchae', bed: [-3.7, -1.9], scenes: { docs: 'docs', envoy: 'envoy', trade: 'market', brief: 'report', eat: 'meal' } },
};
const manRoomRole = (type) => Object.keys(MEN).find((r) => MEN[r].room === type || MEN[r].home === type);   // 部屋の種類 → その部屋を使う人の予定表
// room に部屋の種類を渡すと部屋の中、省くと外。場面が始まる位置・向き（daily.js）に合わせて置く
function placeManSets(role, room) {
  const { man, cls, home, bed: bedAt, scenes } = MEN[role], indoor = !!room;
  const group = new THREE.Group(), sets = {}, cols = [], look = lookFor(cls, 'm');
  for (const k of TASKS[role]) {
    if (!scenes[k.act] || (k.inside || null) !== (room || null)) continue;
    const name = scenes[k.act], g = man.props(name, look), at = indoor ? k.inAt : k.at, to = indoor ? k.inFace : k.face;
    g.position.x = at[0]; g.position.z = at[1];
    g.rotation.y = Math.atan2(to[0] - at[0], to[1] - at[1]);
    for (const o of g.userData.people) o.visible = false;
    group.add(g);
    g.updateMatrixWorld(true);
    // 机やお膳は、通りぬけられないようにする
    // （床の敷物は数えない。机と同じ形にまとまっていることがあるので、高さ 0.2m より上、屋台の日よけより下の点だけを見る）
    const all = new THREE.Box3(), v = new THREE.Vector3();
    g.traverse((o) => {
      if (!o.isMesh) return;
      for (let p = o; p; p = p.parent) if (g.userData.people.includes(p)) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) if (v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).y > 0.2 && v.y < 1.8) all.expandByPoint(v);
    });
    if (!all.isEmpty()) cols.push([all.min.x, all.max.x, all.min.z, all.max.z]);
    sets[name] = g;
  }
  if (indoor && room === home) {
    const bed = man.bed(look);
    bed.position.set(bedAt[0], 0, bedAt[1]);
    group.add(bed);
    sets.bed = bed;
  }
  return { group, sets, cols };
}

export { MEN, manRoomRole, placeManSets };
