// 両班男性の仕事の道具（机・茶器・お膳とご飯・布団・祭壇など）を、はじめから部屋や庭に置いておく
import * as THREE from '../lib/three.module.min.js';
import { manProps } from './yangban-man.js';
import { TASKS } from './daily.js';
import { lookFor } from './data.js';

const SCENE = { keunjeol: 'rite', read: 'read', poem: 'poem', greet: 'guest', inspect: 'land', report: 'report', eat: 'meal' };
// 外で座る場面のむしろ
function rug() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.03, 3.1), new THREE.MeshStandardMaterial({ color: 0xd9c48f, roughness: 0.95 }));
  const edge = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.02, 3.22), new THREE.MeshStandardMaterial({ color: 0x8c2f35, roughness: 0.9 }));
  top.position.set(0, -0.015, 0.75); edge.position.set(0, -0.025, 0.75);
  top.receiveShadow = edge.receiveShadow = true;
  g.add(top, edge);
  return g;
}
// indoor=true なら舎廊채の部屋、false なら外。場面が始まる位置・向き（daily.js）に合わせて置く
function placeManSets(indoor) {
  const group = new THREE.Group(), sets = {}, cols = [], look = lookFor('yangban', 'm');
  for (const k of TASKS.yangban_m) {
    if (!!k.inside !== indoor) continue;
    const name = SCENE[k.act], g = manProps(name, look), at = indoor ? k.inAt : k.at, to = indoor ? k.inFace : k.face;
    if (name === 'report') { g.add(rug()); g.position.y = 0.05; }
    g.position.x = at[0]; g.position.z = at[1];
    g.rotation.y = Math.atan2(to[0] - at[0], to[1] - at[1]);
    for (const o of g.userData.people) o.visible = false;
    group.add(g);
    g.updateMatrixWorld(true);
    // 机やお膳は、通りぬけられないようにする
    const all = new THREE.Box3(), b = new THREE.Box3();
    g.traverse((o) => {
      if (!o.isMesh) return;
      for (let p = o; p; p = p.parent) if (g.userData.people.includes(p)) return;
      b.setFromObject(o);
      if (b.max.y > 0.2) all.union(b);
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
