// 両班男性の仕事の道具（机・茶器・お膳とご飯・布団など）を、はじめから部屋に置いておく
import * as THREE from '../lib/three.module.min.js';
import { manProps } from './yangban-man.js';
import { TASKS } from './daily.js';
import { lookFor } from './data.js';

// 祖先への礼は祠堂の中の祭壇に向かって行うので、ここでは何も置かない
const SCENE = { read: 'read', poem: 'poem', greet: 'guest', inspect: 'land', eat: 'meal' };
// indoor=true なら舎廊채の部屋、false なら外。場面が始まる位置・向き（daily.js）に合わせて置く
function placeManSets(indoor) {
  const group = new THREE.Group(), sets = {}, cols = [], look = lookFor('yangban', 'm');
  for (const k of TASKS.yangban_m) {
    if (!SCENE[k.act] || !!k.inside !== indoor) continue;
    const name = SCENE[k.act], g = manProps(name, look), at = indoor ? k.inAt : k.at, to = indoor ? k.inFace : k.face;
    g.position.x = at[0]; g.position.z = at[1];
    g.rotation.y = Math.atan2(to[0] - at[0], to[1] - at[1]);
    for (const o of g.userData.people) o.visible = false;
    group.add(g);
    g.updateMatrixWorld(true);
    // 机やお膳は、通りぬけられないようにする
    // （床の敷物は数えない。机と同じ形にまとまっていることがあるので、高さ 0.2m より上の点だけを見る）
    const all = new THREE.Box3(), v = new THREE.Vector3();
    g.traverse((o) => {
      if (!o.isMesh) return;
      for (let p = o; p; p = p.parent) if (g.userData.people.includes(p)) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) if (v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).y > 0.2) all.expandByPoint(v);
    });
    if (!all.isEmpty()) cols.push([all.min.x, all.max.x, all.min.z, all.max.z]);
    sets[name] = g;
  }
  if (indoor) {
    const bed = manProps('bed', look);
    bed.position.set(3.95, 0, -0.75);
    group.add(bed);
    sets.bed = bed;
  }
  return { group, sets, cols };
}

export { placeManSets };
