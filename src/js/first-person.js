// キャラクター目線：操作している人物の目の位置から街を見る
// ふだんの視点の計算はそのまま動かしておき、描く直前に目線のカメラへ差しかえる（いつでも元の視点にもどせる）
import * as THREE from '../lib/three.module.min.js';
import { addFace } from './character.js';

const TURN = 0.0042, KEY_TURN = 2.0;            // ドラッグと ← → キーで向きを変える速さ
const UP = 1.15, DOWN = -1.2, REST = -0.1;      // 見上げる・見下ろす限界と、ふだんの目の向き
// 仕事や食事のあいだは、手もとが見えるように少し下を見る。相手がいるときは、顔が見えるように前を見る
const HANDS = -0.62, FACES = -0.1;
const WITH_PEOPLE = /^(munan|report|direct|greet|inspect|pulse|goods|sell|court|gift|guest|land|envoy|trade|brief|keunjeol|rite)$/;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);   // 人物は +z、カメラは -z を向く
// 自分の頭は描かない（影だけは落とす）
const HIDDEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

// 庶民の女の子の店に来る客は、後ろ姿だけで作ってある。売る側から見えるように、顔をつける
function customerFace(o) {
  if (o.name !== 'N_Customer_Root' || o.userData.face) return;
  const f = o.userData.face = new THREE.Group(), r = 0.345;
  f.position.y = 1.4; f.rotation.y = Math.atan2(0.616, -0.788);
  f.scale.set(1, 0.315 / (r * 0.96), 0.365 / (r * 0.96));
  addFace(f, r);
  o.add(f);
}

class FirstPerson {
  constructor(game) {
    this.g = game;
    this.on = false;
    this.camera = new THREE.PerspectiveCamera(66, 1, 0.04, 900);
    this.pitch = REST;
    this.turn = { x: 0, y: 0 };                 // 仕事のあいだに見回した分
    this.pos = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.eyes = new WeakMap();
    this.last = null;                           // 前のコマの状態（場所や動作が変わったら、体の正面を向く）
  }
  toggle(on = !this.on) {
    this.on = on;
    this.last = null;
    // 元の視点にもどるときは、見ていた向きのまま後ろへ下がる
    this.g.camPos = null;
    return on;
  }
  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 78 : 66;
    this.camera.updateProjectionMatrix();
  }
  get active() { return this.on && (this.g.mode === 'world' || this.g.mode === 'interior') && !!this.g.player; }

  // いまの状態。free=自由に歩ける, scene=仕事・食事・寝起きの動作（頭の動きに合わせる）, fixed=元の画面がもう目線になっている
  state() {
    const g = this.g, it = g.mode === 'interior' ? g.interior : null, mo = it && it.morning;
    if (g.action) return g.action.act === 'draw' && g.action.face ? 'fixed' : 'scene';
    if (it && mo && mo.step === 0) return 'fixed';
    if (it && (it.lying || it.eating || (mo && mo.stand > 0 && mo.stand < 1))) return 'scene';
    return 'free';
  }
  cam() { return this.g.mode === 'interior' ? this.g.icam : this.g.cam; }

  // 入力：向きを変える。毎フレーム、ゲームを進める前に呼ぶ
  input(dt) {
    if (!this.active) return;
    const g = this.g, inp = g.input, st = this.state(), cam = this.cam(), pl = g.activePlayer();
    const key = `${st}|${g.mode}`;
    if (!this.last || this.last.key !== key || this.last.scene !== g.scene) {
      if (st === 'free') { cam.yaw = pl.rotation.y + Math.PI; this.pitch = REST; }
      this.turn.x = this.turn.y = 0;
      this.last = { key, scene: g.scene, cut: !this.last || this.last.scene !== g.scene || this.last.key.startsWith('fixed') };
    }
    const k = inp.keys, busy = g.ui.isModalOpen();
    let dx = inp.look.dx * TURN, dy = inp.look.dy * TURN;
    inp.look.dx = inp.look.dy = 0; inp.zoom = 0;
    if (busy) return;
    dx += ((k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0)) * KEY_TURN * dt;
    if (st === 'free') {
      cam.yaw = wrap(cam.yaw - dx);
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy, DOWN, UP);
    } else {
      this.turn.x = THREE.MathUtils.clamp(this.turn.x - dx, -1.5, 1.5);
      this.turn.y = THREE.MathUtils.clamp(this.turn.y - dy, -0.9, 1.1);
    }
  }

  // 頭の節と、その中での両目の真ん中
  eye(pl) {
    let e = this.eyes.get(pl);
    if (e) return e;
    const u = pl.userData, head = u.headNode || u.head, at = new THREE.Vector3();
    if (u.eyeMesh) { const b = u.eyeMesh.geometry; b.computeBoundingBox(); b.boundingBox.getCenter(at); }
    else if (head.userData.eyes) { for (const o of head.userData.eyes) at.add(o.position); at.multiplyScalar(1 / head.userData.eyes.length); }
    // 立っているときの目の高さ。歩くときは上下にゆらさない（酔わないように）
    e = { head, at, h: null };
    this.eyes.set(pl, e);
    return e;
  }

  // 目のカメラを置く
  place(dt) {
    const g = this.g, pl = g.activePlayer(), st = this.state(), cam = this.cam(), C = this.camera;
    if (st === 'fixed') { C.position.copy(g.camera.position); C.quaternion.copy(g.camera.quaternion); this.pos.copy(C.position); this.q.copy(C.quaternion); return; }
    const e = this.eye(pl);
    e.head.updateWorldMatrix(true, false);
    const eye = e.head.localToWorld(_v.copy(e.at));
    const cut = !this.last || this.last.cut;
    if (this.last) this.last.cut = false;
    if (st === 'free') {
      // 話している相手や、お膳・衣桁・入っていく扉のほうを向く
      const to = this.lookTarget(eye);
      if (to) {
        const k = Math.min(1, dt * 6);
        cam.yaw = wrap(cam.yaw + wrap(Math.atan2(eye.x - to.x, eye.z - to.z) - cam.yaw) * k);
        this.pitch += (THREE.MathUtils.clamp(Math.atan2(to.y - eye.y, Math.hypot(to.x - eye.x, to.z - eye.z)), -0.6, UP) - this.pitch) * k;
      }
      if (e.h === null || !(pl.userData.anim.speed > 0)) e.h = e.h === null ? eye.y - pl.position.y : e.h + (eye.y - pl.position.y - e.h) * Math.min(1, dt * 3);
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), A = pl.userData.anim, bow = Math.max(A.bow || 0, A.emBowV || 0);
      const fwd = 0.1 + bow * 0.12;
      _v.set(pl.position.x + fx * fwd, pl.position.y + e.h - bow * 0.15, pl.position.z + fz * fwd);
      _q.setFromEuler(_e.set(this.pitch - bow * 0.6, cam.yaw, 0));
      // 向きはすぐに、高さだけなめらかに
      const y = cut ? _v.y : this.pos.y + (_v.y - this.pos.y) * Math.min(1, dt * 12);
      this.pos.copy(_v).setY(y);
      this.q.copy(_q);
    } else {
      // 動作のあいだは、頭の向きに合わせる。ドラッグでまわりも見られる
      const lying = g.mode === 'interior' && (g.interior.lying || (g.interior.morning && g.interior.morning.stand < 1));
      e.head.getWorldQuaternion(_q).multiply(FLIP);
      if (!lying) {
        // 首をかしげても、景色はかたむけない（真下を向く深い礼のときは、そのまま）
        _e.setFromQuaternion(_q);
        _e.z *= THREE.MathUtils.smoothstep(Math.abs(Math.sin(_e.x)), 0.75, 0.95);
        // 首を深く曲げて食べたり作業したりする人物は、真下ではなく手もとを見る
        if (!pl.userData.headNode && !pl.userData.princess && !(g.action && /^(keunjeol|munan)$/.test(g.action.act))) { _e.x = Math.max(_e.x, -0.1); _e.z = 0; }
        _q.setFromEuler(_e);
      }
      const see = !lying && this.sceneTarget(pl);
      if (see) {
        _e.setFromQuaternion(_q);
        // 深く頭を下げているあいだは、床を見たままにする
        const k = see.k * (1 - THREE.MathUtils.smoothstep(-Math.sin(_e.x), 0.5, 0.8));
        const dx = see.at.x - eye.x, dz = see.at.z - eye.z, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(see.at.y - eye.y, Math.hypot(dx, dz));
        _e.set(_e.x + (pitch - _e.x) * k, _e.y + THREE.MathUtils.clamp(wrap(yaw - _e.y), -1.3, 1.3) * k, _e.z * (1 - k));
        _q.setFromEuler(_e);
        if (see.back) { eye.x -= Math.sin(pl.rotation.y) * see.back; eye.z -= Math.cos(pl.rotation.y) * see.back; eye.y += see.back * 0.6; }
      }
      // 朝ご飯のお膳に顔が近すぎないように、少し体を起こす
      if (g.mode === 'interior' && g.interior.eating && !pl.userData.headNode && !pl.userData.princess) { eye.x -= Math.sin(pl.rotation.y) * 0.3; eye.z -= Math.cos(pl.rotation.y) * 0.3; eye.y += 0.2; }
      if (cut) this.q.copy(_q); else this.q.slerp(_q, Math.min(1, dt * 5));
      if (cut) this.pos.copy(eye); else this.pos.lerp(eye, Math.min(1, dt * 10));
      this.pos.y = Math.max(this.pos.y, pl.position.y + 0.12);
      C.position.copy(this.pos);
      C.quaternion.copy(this.q).multiply(_q2.setFromEuler(_e.set((lying || (see && see.k === 1) ? 0 : g.action && WITH_PEOPLE.test(g.action.act) ? FACES : HANDS) + this.turn.y, this.turn.x, 0)));
      return;
    }
    C.position.copy(this.pos);
    C.quaternion.copy(this.q);
  }
  // 仕事の場面で見るもの：相手の顔、かまどの火、機の布
  sceneTarget(pl) {
    const g = this.g, a = g.action, old = !pl.userData.headNode;
    if (!a) return null;
    const who = (pl.userData.company || []).filter((o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; });
    if (who.length) {
      who.forEach(customerFace);
      // 頭の節がない人は、足もとから顔の高さまで上げる
      const at = who.map((o) => { const v = o.getWorldPosition(new THREE.Vector3()); if (/_Root$/.test(o.name)) v.y += 1.0; return v; });
      const dir = at.map((v) => Math.atan2(v.x - pl.position.x, v.z - pl.position.z));
      // 左右にはなれて立っているときは、ひとりずつ順番に見る
      if (at.some((_, i) => Math.abs(wrap(dir[i] - dir[0])) > 0.9)) return { at: at[Math.min(at.length - 1, Math.floor(a.t / 2.6) % at.length)], k: 0.9 };
      return { at: at.reduce((m, v) => m.add(v), new THREE.Vector3()).multiplyScalar(1 / at.length), k: 0.85 };
    }
    const fires = a.act === 'fire' && g.mode === 'interior' && g.interior.room.userData.stoveFires;
    if (fires && fires[1]) return { at: fires[1].getWorldPosition(new THREE.Vector3()), k: 1, back: old ? 0.15 : 0 };
    const f = { x: Math.sin(pl.rotation.y), z: Math.cos(pl.rotation.y) };
    // 両班女性の祭祀の準備：位牌に近づきすぎず、供え物と手もとを見る
    if (a.act === 'rite' && !old) return { at: new THREE.Vector3(pl.position.x + f.x * 0.85, 0.42, pl.position.z + f.z * 0.85), k: 1 };
    if (a.act === 'jar' && a.face) return { at: new THREE.Vector3(a.face[0], 0.75, a.face[1]), k: 1, back: 0.45 };
    if (a.act === 'weave' && old) return { at: new THREE.Vector3(pl.position.x + f.x * 0.9, 0.55, pl.position.z + f.z * 0.9), k: 1, back: 0.5 };
    return null;
  }
  lookTarget(eye) {
    const g = this.g;
    if (g.ui.isModalOpen()) {
      if (g.talkTarget) { const e = this.eye(g.talkTarget); e.head.updateWorldMatrix(true, false); return e.head.localToWorld(new THREE.Vector3().copy(e.at)).add({ x: 0, y: -0.12, z: 0 }); }
      if (g.focusPoint) return g.focusPoint;
    }
    if (g.entering && g.mode === 'world') return new THREE.Vector3(g.entering.to.x, eye.y, g.entering.to.z);
    return null;
  }

  // 目線のカメラで描く。頭・前の壁・天井は描くあいだだけ切りかえて、終わったら元にもどす
  render(dt, draw) {
    const g = this.g, pl = g.activePlayer(), back = [];
    const set = (o, k, v) => { if (o && o[k] !== v) { back.push([o, k, o[k]]); o[k] = v; } };
    this.place(dt);
    if (this.state() !== 'fixed') {
      set(pl, 'visible', true);
      this.eye(pl).head.traverse((o) => { if (o.isMesh) set(o, 'material', HIDDEN); });
    }
    const room = g.mode === 'interior' && g.interior.room.userData;
    if (room) { set(room.frontWall, 'visible', true); set(room.ceilingGroup, 'visible', true); }
    // 足もとの大きな矢印は、目の前をふさがないように、少し先へ小さく出す
    const guide = room ? g.interior.guide : g.pathGuide, ptr = guide && guide.pointer, at = ptr && ptr.position.clone(), size = ptr && ptr.scale.x;
    if (ptr) { ptr.position.x += (at.x - pl.position.x) * 0.7; ptr.position.z += (at.z - pl.position.z) * 0.7; ptr.scale.setScalar(size * 0.5); }
    draw(this.camera);
    if (ptr) { ptr.position.copy(at); ptr.scale.setScalar(size); }
    for (const [o, k, v] of back) o[k] = v;
  }

  // 「調べる」の案内を出す所。自分の頭の上や後ろになるものは、画面の下のほうに出す
  prompt(pos, h) {
    const p = this.g.activePlayer().position, mid = { x: innerWidth / 2, y: innerHeight * 0.62 };
    if (pos === p) return mid;
    const v = new THREE.Vector3(pos.x, h, pos.z).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.7) return mid;
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }
}

export {
  FirstPerson,
};
