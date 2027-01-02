// いつもの視点：人物の南がわの、少し高い所から見る三人称のカメラ（あつまれ どうぶつの森のような見え方）
// 向きは回さない。見る高さと距離だけを、場面に合わせてなめらかに変える。キャラクター目線（V キー）は first-person.js
import * as THREE from '../lib/three.module.min.js';
import { seeAt } from './clay.js';

// pitch=見下ろす角度（ラジアン）, dist=人物までの距離, near/far=ホイールで近づける・離れる限界
const OUT = { pitch: 0.34, dist: 12, near: 7.5, far: 17 };
const IN = { pitch: 0.62, dist: 8.6, near: 5.5, far: 12 };
const LENS = 45, LENS_TALL = 60;       // 画角（横長の画面・縦長の画面）
const LIFTS = [0, 0.13, 0.26];    // 建物がじゃまなときに、見下ろす角度を足していく順番
const SIDE = 0.38;                     // 仕事や会話の場面で、手もとが見えるように横へ回る角度の上限
const clamp = THREE.MathUtils.clamp;
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _ray = new THREE.Raycaster();

class ViewCam {
  constructor(game) {
    this.g = game;
    this.v = null;              // いまのカメラ：at=見ている所, yaw, pitch, dist
    this.zoom = { world: 1, interior: 1 };
    this.lift = { to: 0, hold: 0 };
    this.pick = null;           // 場面ごとに選んだ向き
    this.shift = 0;             // 会話の札に隠れないように、画面を上へずらす量（px）
  }
  lens() {
    const c = this.g.camera, tall = innerWidth < innerHeight, sel = this.g.mode === 'select';
    const f = sel ? (tall ? 62 : 50) : tall ? LENS_TALL : LENS;
    if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); }
  }
  // 見る所・向き・角度・距離を決めて、なめらかに近づける。g.camPos が null なら、すぐにそこへ移る
  aim(to, dt, rate) {
    const g = this.g, cut = !g.camPos || !this.v, k = cut ? 1 : Math.min(1, dt * rate);
    if (cut) this.v = { at: to.at.clone(), yaw: to.yaw, pitch: to.pitch, dist: to.dist };
    const v = this.v;
    v.at.lerp(to.at, k);
    for (const n of ['yaw', 'pitch', 'dist']) v[n] += (to[n] - v[n]) * Math.min(1, k * 0.7 + (cut ? 1 : 0));
    g.camPos = this.spot(v.at, v.yaw, v.pitch, v.dist);
    g.camera.position.copy(g.camPos);
    g.camera.lookAt(v.at);
  }
  spot(at, yaw, pitch, dist) {
    return new THREE.Vector3(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  }
  // 人物からカメラまでのあいだに、建物や壁がないか
  clear(from, at, yaw, pitch, dist) {
    const g = this.g, to = this.spot(at, yaw, pitch, dist);
    if (g.mode === 'world') return g.world.viewClear(from, to);
    // 部屋の中：壁・柱・びょうぶの形そのものと比べる（場面ごとに1度だけ。手前の壁と天井は描かないので数えない）
    const room = g.interior.room, u = room.userData, skip = [u.frontWall, u.ceilingGroup, u.bed, ...Object.values(u.sets || {})];
    const parts = room.children.filter((o) => !skip.includes(o));
    // 壁ぎわに寄りすぎないように、カメラの左右 0.7m も見る
    return [0, 0.7, -0.7].every((s) => {
      const end = new THREE.Vector3(to.x + Math.cos(yaw) * s, to.y, to.z - Math.sin(yaw) * s);
      _ray.set(from, _d.copy(end).sub(from).normalize());
      _ray.near = 0.6; _ray.far = from.distanceTo(end);
      return !_ray.intersectObjects(parts, true).some((h) => h.object.material.isMeshStandardMaterial);
    });
  }

  // 歩いているとき
  follow(p, dt, wheel = 0) {
    const g = this.g, inside = g.mode === 'interior', B = inside ? IN : OUT, mode = inside ? 'interior' : 'world';
    this.pick = null;
    this.zoom[mode] = clamp(this.zoom[mode] + wheel * 0.09, B.near / B.dist, B.far / B.dist);
    const dist = B.dist * this.zoom[mode];
    if (inside) {
      // 部屋の幅が画面に入るときは真ん中で止め、広い部屋では人物についていく。奥の壁と床がいつも見える
      const { w, d } = g.roomSize(), half = Math.tan(THREE.MathUtils.degToRad(g.camera.fov / 2)) * g.camera.aspect * dist;
      const lim = Math.max(0, w / 2 - half * 0.82), back = -d / 2 + 2.1;
      this.aim({ at: new THREE.Vector3(clamp(p.x, -lim, lim), p.y + 0.75, Math.max(back, Math.min(p.z - 0.5, d / 2 - 1.6))), yaw: 0, pitch: B.pitch, dist }, dt, 6);
      return;
    }
    const at = new THREE.Vector3(p.x, p.y + 2.3, p.z), from = _p.set(p.x, p.y + 0.9, p.z), L = this.lift;
    let up = LIFTS.find((l) => this.clear(from, at, 0, B.pitch + l, dist));
    if (up === undefined) up = LIFTS[1];        // どの高さでも隠れるときは、屋根を丸くあけて見せる（clay.js）
    // すぐに上げ、下げるときは少し待つ（塀ぞいを歩くときに、上下にゆれないように）
    if (up >= L.to) { L.to = up; L.hold = 0.7; } else if ((L.hold -= dt) <= 0) L.to = up;
    this.aim({ at, yaw: 0, pitch: B.pitch + L.to, dist }, dt, 6);
  }

  // 仕事・会話・食事・寝起き：同じ南がわから、少し近づいて写す。key が同じあいだは、向きを選び直さない
  stage(key, from, at, { yaw = 0, pitch = 0.5, dist = 5.4, fixed = false }, dt, rate = 4) {
    if (innerWidth < innerHeight) dist *= 1.15;
    if (!this.pick || this.pick.key !== key) {
      const eye = new THREE.Vector3(from.x, from.y + 0.75, from.z), turns = [yaw, yaw * 0.5, 0, -yaw * 0.5, -yaw];
      if (this.g.mode === 'interior') turns.push(-Math.sign(from.x) * 0.25, -Math.sign(from.x) * 0.45);   // 壁ぎわでは、部屋の真ん中のほうへ
      let best = fixed ? { yaw, pitch } : null;
      for (const l of this.g.mode === 'world' ? LIFTS : [0]) { for (const y of turns) if (!best && this.clear(eye, at, y, pitch + l, dist)) best = { yaw: y, pitch: pitch + l }; }
      this.pick = { key, ...(best || { yaw: turns[turns.length - 1] * (this.g.mode === 'interior' ? 1 : 0), pitch: pitch + LIFTS[1] }) };
    }
    this.aim({ at, yaw: this.pick.yaw, pitch: this.pick.pitch, dist }, dt, rate);
  }
  // 向いている方（face）と、決めてある側（side=1 右, -1 左）から、横へ回る角度を出す。東や西を向くときは、そのまま横から見える
  lean(face, side = 1) { return SIDE * side * Math.cos(face); }

  // 描く直前：会話の札と重ならないように画面をずらし、建物のかげの人物を透かす
  finish(dt) {
    const g = this.g, c = g.camera, play = g.mode === 'world' || g.mode === 'interior';
    const card = play && !g.fp.active ? g.ui.cardBox() : null, pl = play && g.activePlayer();
    c.clearViewOffset();
    c.updateMatrixWorld();
    let want = 0;
    if (card) {
      const at = (o, y) => (-_p.set(o.position.x, o.position.y + y, o.position.z).project(c).y * 0.5 + 0.5) * innerHeight;
      const feet = Math.max(...[pl, g.talkTarget].filter(Boolean).map((o) => at(o, -0.1))), head = at(pl, 1.75);
      want = clamp(feet + 18 - card.top, 0, Math.max(0, head - card.roof));
    }
    this.shift += (want - this.shift) * Math.min(1, dt * 7);
    if (this.shift > 0.5) c.setViewOffset(innerWidth, innerHeight, 0, this.shift, innerWidth, innerHeight);
    seeAt(play && !g.fp.active ? new THREE.Vector3(pl.position.x, pl.position.y + 0.8, pl.position.z) : null, c);
  }
}

export {
  ViewCam,
};
