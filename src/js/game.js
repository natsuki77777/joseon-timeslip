// ゲーム本体：描画、操作、カメラ、住民の動き、当たり判定、建物の出入り
import * as THREE from '../lib/three.module.min.js';
import { buildTextures, mat, mesh, smoothLathe, roundBox, cylinder, sphere, withDetail } from './geo.js';
import { buildCharacter, animateCharacter, startEmote, attachEating } from './character.js';
import { buildOfficial, ranksBow, poseRanks } from './officials.js';
import { buildServant, servantSpeed, isBowing, RUN_SPEED } from './servants.js';
import { startScene, stopScene, sceneLength, princessBed, SLEEP } from './princess.js';
import { World } from './world.js';
import { buildInterior, addMorning, softQuilt, gardenLight, ROOM } from './interiors.js';
import { palaceLight } from './palace.js';
import { buildMeal } from './meals.js';
import { CollisionSystem, DynamicCollider, buildDebugView } from './collision.js';
import { Multiplayer } from './multiplayer.js';
import { PathGuide, ROUTES } from './guide.js';
import { FirstPerson } from './first-person.js';
import { ClayPost } from './clay-post.js';
import { clayTime } from './clay.js';
import { buildSteam, ROOM_STEAM } from './steam.js';
import { MEN, MEAL_SIT, kingBreakfast, manRoomRole, sexOf, placeManSets } from './man-sets.js';
import { TASKS, STALLS, roleOf, inHours, taskSpot, currentTask, taskAction, taskHours } from './daily.js';

const DEBUG_COLLISION = /[?&]debug=collision/.test(location.search);
const SKIP_MORNING = /[?&]skipmorning/.test(location.search); // 動作確認用：朝の場面を飛ばす
import { LOOKS, NPC_LOOKS, NPCS, BUILDINGS, AREAS, SPAWN, WORLD_BOUNDS, PALACE_BLOCKED, CLASSES, lookFor } from './data.js';

const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------------- 入力 ----------------
class Input {
  constructor(canvas, joystickEl) {
    this.keys = new Set();
    this.move = new THREE.Vector2();
    this.look = { dx: 0, dy: 0 };
    this.zoom = 0;
    this.interact = false;
    this.mapToggle = false;
    this.enabled = true;
    addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, textarea, select')) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { if (!e.repeat) this.interact = true; }
      if (e.code === 'KeyM' && !e.repeat) this.mapToggle = true;
      if (e.code === 'KeyV' && !e.repeat) this.viewToggle = true;
      if (!e.repeat && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) this.emote = ['raise', 'wave', 'bow'][+e.code.slice(5) - 1];
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // カメラ操作：マウスのドラッグ、または画面のドラッグ（スティック以外）
    const drags = new Map();
    let pinch = 0;
    canvas.addEventListener('pointerdown', (e) => {
      drags.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const d = drags.get(e.pointerId);
      if (!d) return;
      if (drags.size === 2) {
        const pts = [...drags.values()];
        d.x = e.clientX; d.y = e.clientY;
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinch) this.zoom += (pinch - dist) * 0.02;
        pinch = dist;
        return;
      }
      this.look.dx += e.clientX - d.x;
      this.look.dy += e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY;
    });
    const end = (e) => { drags.delete(e.pointerId); pinch = 0; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY) * 0.8; e.preventDefault(); }, { passive: false });

    // 仮想スティック
    this.stick = new THREE.Vector2();
    if (joystickEl) {
      const knob = joystickEl.querySelector('.knob');
      let id = null, cx = 0, cy = 0;
      const R = 48;
      const set = (x, y) => {
        let dx = x - cx, dy = y - cy;
        const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.stick.set(dx / R, -dy / R);
      };
      joystickEl.addEventListener('pointerdown', (e) => {
        id = e.pointerId;
        const r = joystickEl.getBoundingClientRect();
        cx = r.left + r.width / 2; cy = r.top + r.height / 2;
        joystickEl.setPointerCapture(id);
        set(e.clientX, e.clientY);
      });
      joystickEl.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e.clientX, e.clientY); });
      const release = (e) => { if (e.pointerId !== id) return; id = null; this.stick.set(0, 0); knob.style.transform = ''; };
      joystickEl.addEventListener('pointerup', release);
      joystickEl.addEventListener('pointercancel', release);
    }
  }
  // turn=true のときは、← → キーは横歩きではなく向きを変えるのに使う（キャラクター目線）
  read(turn = false) {
    const k = this.keys;
    let x = (k.has('KeyD') || (!turn && k.has('ArrowRight')) ? 1 : 0) - (k.has('KeyA') || (!turn && k.has('ArrowLeft')) ? 1 : 0);
    let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    if (this.stick.lengthSq() > 0.01) { x = this.stick.x; y = this.stick.y; }
    this.move.set(x, y);
    if (this.move.lengthSq() > 1) this.move.normalize();
    const run = k.has('ShiftLeft') || k.has('ShiftRight') || this.stick.length() > 0.95;
    return { move: this.move, run };
  }
  consume() {
    const out = { look: { ...this.look }, zoom: this.zoom, interact: this.interact, map: this.mapToggle };
    this.look.dx = this.look.dy = 0; this.zoom = 0; this.interact = false; this.mapToggle = false;
    return out;
  }
}

// ---------------- 住民 ----------------
class Npc {
  constructor(def, world) {
    this.def = def;
    const servant = buildServant(def.role);      // 王宮の使用人（宮女・内侍・守僕）
    this.servant = !!servant;
    this.model = servant || withDetail(0.55, () => buildCharacter(NPC_LOOKS[def.role]));
    // 立ち止まっているときにする仕事（畑を耕す・料理をする・布を織る など）
    this.work = def.work || (def.seller ? 'offer' : NPC_WORK[def.role] || null);
    if (this.work === 'hoe' && !this.model.userData.farmer) {
      const hoe = new THREE.Group();
      const h = mesh(cylinder(0.025, 0.025, 1.3, 8), mat(0x8a6448)); h.position.y = -0.35; hoe.add(h);
      const blade = mesh(roundBox(0.22, 0.04, 0.18, 0.01), mat(0x5a4a42)); blade.position.set(0, -1.0, 0.1); hoe.add(blade);
      hoe.rotation.x = 0.4; hoe.position.set(0, -0.27, 0.05);
      this.model.userData.arms[1].userData.fore.add(hoe);
    }
    this.model.position.set(def.x, 0, def.z);
    this.model.rotation.y = def.yaw ?? Math.random() * Math.PI * 2;
    this.world = world;
    this.target = null;
    this.wait = 1 + Math.random() * 3;
    this.facing = this.model.rotation.y;
    this.area = def.wander || (def.area ? AREAS.find((a) => a.id === def.area) : null);
    this.talking = false;
    this.planIdx = -2;
    this.collider = new DynamicCollider(0.5, 'npc');
    if (world.resolve) world.resolve(this.model.position, this.collider.radius); // 置いた場所が物と重なっていたら外へ
  }
  // 予定（plan）：[[開始時, 終了時, エリアid または {x0,x1,z0,z1}], ...]。どれにも当たらない時間は家に帰っている
  setHour(h) {
    const plan = this.def.plan;
    if (!plan) return;
    let idx = -1;
    plan.forEach(([a, b], i) => { if (a < b ? h >= a && h < b : h >= a || h < b) idx = i; });
    if (idx === this.planIdx) return;
    this.planIdx = idx;
    this.model.visible = idx >= 0;
    if (idx < 0) { this.talking = false; return; }
    const where = plan[idx][2];
    this.area = typeof where === 'string' ? AREAS.find((a) => a.id === where) : where;
    this.target = null;
    this.wait = 0.5;
    // 新しい場所へ移る（見えないうちに移動しておく）
    if (this.def.fixed && idx === 0) { this.model.position.set(this.def.x, 0, this.def.z); this.model.rotation.y = this.facing = this.def.yaw ?? 0; }
    else if (this.area && (p_outside(this.model.position, this.area))) {
      const a = this.area;
      this.model.position.set((a.x0 + a.x1) / 2, 0, (a.z0 + a.z1) / 2);
      // 物から離れた空き地に置く
      const sys = this.world.collision;
      for (let i = 0; sys && i < 40 && sys.overlaps(this.model.position.x, this.model.position.z, 0.9); i++) {
        this.model.position.set(a.x0 + 1 + Math.random() * (a.x1 - a.x0 - 2), 0, a.z0 + 1 + Math.random() * (a.z1 - a.z0 - 2));
      }
      if (this.world.resolve) this.world.resolve(this.model.position, this.collider.radius);
    }
  }
  pickTarget() {
    const a = this.area, p = this.model.position, sys = this.world.collision;
    if (!sys) return null;
    const pad = Math.min(1.2, (a.x1 - a.x0) / 4, (a.z1 - a.z0) / 4);
    for (let tries = 0; tries < 14; tries++) {
      const x = a.x0 + pad + Math.random() * (a.x1 - a.x0 - pad * 2), z = a.z0 + pad + Math.random() * (a.z1 - a.z0 - pad * 2);
      if (sys.overlaps(x, z, 0.85)) continue;
      const L = Math.hypot(x - p.x, z - p.z);
      let clear = true;
      for (let d = 0.3; d < L; d += 0.3) {
        if (sys.overlaps(p.x + ((x - p.x) * d) / L, p.z + ((z - p.z) * d) / L, 0.7)) { clear = false; break; }
      }
      if (clear) return new THREE.Vector2(x, z);
    }
    return null;
  }
  update(dt, playerPos, others) {
    if (!this.model.visible) return;
    const p = this.model.position;
    if (this.world.groundHeight) p.y = this.world.groundHeight(p.x, p.z);
    const toPlayer = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
    let speed = 0;
    if (this.servant && isBowing(this.model)) {
      // お辞儀が終わるまで、その場を動かない
    } else if (this.talking && this.talkFacing != null) {
      this.facing = this.talkFacing;
    } else if (toPlayer < 3 || this.talking) {
      // プレイヤーが近いと立ち止まって振り向く
      this.facing = Math.atan2(playerPos.x - p.x, playerPos.z - p.z);
    } else if (!this.def.fixed && this.area) {
      if (!this.target) {
        this.wait -= dt;
        if (this.wait <= 0) {
          // 行き先は、物に重ならず、まっすぐ歩いて障害物に当たらない場所だけを選ぶ
          this.target = this.pickTarget();
          this.stuck = 0;
          if (this.servant && this.target) this.pace = servantSpeed(Math.hypot(this.target.x - p.x, this.target.y - p.z));
          if (!this.target) this.wait = 1 + Math.random() * 2;
        }
      } else {
        const dx = this.target.x - p.x, dz = this.target.y - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4 || this.stuck > 0.6) {
          this.target = null;
          this.wait = 2 + Math.random() * 4;
        } else {
          const v = this.servant ? this.pace : 1.6;
          // 前にほかの人がいたら、ぶつからないように待つ
          if (others) for (const o of others) {
            if (o === this || !o.model.visible) continue;
            const ox = o.model.position.x - p.x, oz = o.model.position.z - p.z;
            const od = Math.hypot(ox, oz);
            if (od < 1.1 && (ox * dx + oz * dz) / (d * (od || 1)) > 0.3) { this.stuck += dt * 0.6; this.facing = Math.atan2(dx, dz); animateCharacter(this.model, dt, 0); return; }
          }
          const before = p.clone();
          this.world.move(p, (dx / d) * v * dt, (dz / d) * v * dt, this.collider.radius);
          if (before.distanceTo(p) < v * dt * 0.3) this.stuck += dt; else this.stuck = 0;
          this.facing = Math.atan2(dx, dz);
          speed = this.servant ? (v === RUN_SPEED ? 1.7 : 1) : 0.75;
        }
      }
    }
    this.model.rotation.y = lerpAngle(this.model.rotation.y, this.facing, Math.min(1, dt * 6));
    // 止まっているあいだは仕事をする（話しているときはやめる）
    const a = this.model.userData.anim;
    a.pose = this.work && speed < 0.05 && !this.talking && !(toPlayer < 2.2) ? this.work : null;
    animateCharacter(this.model, dt, speed);
  }
}
// 部屋の広さ（王宮の部屋は建物ごとに違う）
const roomSize = (room) => (room && room.userData.size) || ROOM;
const NPC_WORK = { farmer: 'hoe', villager: 'weave', junginwoman: 'crouch', scholar: 'read' };

// 寝巻き（白い木綿の上下。冠や帽子はとる）
function sleepLook(look) {
  // 真っ白な寝巻き：冠・帽子・官服の刺繍・帯・持ち物はすべてはずす
  return { ...look, top: 0xfbfaf6, topTrim: 0xf4f1ea, bottom: 0xfbfaf6, hem: 0xf1ede4, hat: null, asleep: true, accessory: null, badge: null, belt: false, longJacket: false, beard: look.beard, pants: look.gender === 'm' ? true : look.pants };
}
// 王女と両班男性・中人の男性と女性の仕事は、Blender で作った動作（princess.js / man-model.js の場面）で行う
// acts: 仕事の種類 → 場面の名前（いくつかあるときは、続けて行う）。wake: 朝に起きる動きの速さ。bedX: 寝ている人の真ん中（布団の位置から）
const PRINCESS = {
  acts: { munan: ['munan'], keunjeol: ['manner'], read: ['read'], eat: ['meal'] },
  start: startScene, stop: stopScene, length: sceneLength, bed: princessBed, sleep: SLEEP, sleepScene: 'sleep', wake: 2.6,
  sit: 0.55, side: [0, 2.0], bedAt: [0, -0.22], state: (ch) => ch.userData.princess,
};
const YANGBAN_MAN = {
  acts: { keunjeol: ['rite'], read: ['read'], poem: ['poem'], greet: ['guest'], inspect: ['land'], eat: ['meal'] },
  ...MEN.yangban_m.man, sleepScene: 'bed', wake: 0.9,
  sit: 0.62, side: [1.25, 0.3], bedAt: [0, 0], state: (ch) => ch.userData.yangban,
};
const CHUNGIN_MAN = {
  acts: { docs: ['docs'], envoy: ['envoy'], trade: ['market'], brief: ['report'], eat: ['meal'] },
  ...MEN.jungin_m.man, sleepScene: 'bed', wake: 2.6,
  sit: 0.62, side: [0.35, 1.25], bedAt: [0.3, 0], bedX: 0.3, state: (ch) => ch.userData.chungin,
};
const CHUNGIN_WOMAN = {
  acts: MEN.jungin.scenes,
  ...MEN.jungin.man, sleepScene: 'bed', wake: 1.6,
  sit: 0.62, side: [0.35, 1.25], bedAt: [0, 0], bedX: 0.3, state: (ch) => ch.userData.chunginF,
};
const COMMONER_GIRL = {
  acts: MEN.commoner.scenes,
  ...MEN.commoner.man, sleepScene: 'bed', wake: 1,
  sit: 0.62, side: [0.35, 1.25], bedAt: [0, 0], bedX: 0, state: (ch) => ch.userData.commonerF,
};
const COMMONER_BOY = {
  acts: MEN.commoner_m.scenes,
  ...MEN.commoner_m.man, sleepScene: 'bed', wake: 1.6, mealScene: 'breakfast',
  sit: 0.55, mealY: 0.05, side: [0.35, 1.25], bedAt: [0, 0], bedX: 0, state: (ch) => ch.userData.commonerM,
};
const YANGBAN_LADY = {
  acts: { keunjeol: ['bow'], direct: ['order'], greet: ['guest'], account: ['desk'], rite: ['rite'], eat: ['meal'] },
  ...MEN.yangban.man, sleepScene: 'bed', wake: 1.6,
  sit: 0.66, mealSet: 'meal', side: [1.25, 0.3], bedAt: [0, 0], bedX: 0, state: (ch) => ch.userData.yangbanF,
};
const THE_KING = {
  acts: MEN.royal_m.scenes,
  ...MEN.royal_m.man, sleepScene: 'bed', wakeScene: 'wake', wake: 1.5, mealScene: 'breakfast',
  sit: MEAL_SIT, side: [0, 2.0], bedAt: [0, 0.3], bedX: 0, bedYaw: MEN.royal_m.bed[3], bedCam: [1.9, 3.7, 0.75], state: (ch) => ch.userData.king,
};
const modelOf = (ch) => (!ch ? null : ch.userData.princess ? PRINCESS : ch.userData.yangban ? YANGBAN_MAN : ch.userData.chungin ? CHUNGIN_MAN : ch.userData.chunginF ? CHUNGIN_WOMAN : ch.userData.commonerF ? COMMONER_GIRL : ch.userData.commonerM ? COMMONER_BOY : ch.userData.yangbanF ? YANGBAN_LADY : ch.userData.king ? THE_KING : null);
const isMan = (ch) => !!ch && !!(ch.userData.yangban || ch.userData.chungin || ch.userData.chunginF || ch.userData.commonerF || ch.userData.commonerM || ch.userData.yangbanF || ch.userData.king);   // 両班の男性と女性・中人の男性と女性・庶民の女の子と男の子・王（同じしくみで動く人）
const _sway = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
// 朝議：官僚が礼をする時刻（秒）、カメラが回りこむ時刻と、そのあとの向き（daily.js の inCam と同じ）
const BOWS = [0.3, 3.5, 6.7], COURT_TURN = 5.2, COURT_CAM = [-1, 0.1, 0.5, 4.4, 5.4, 0.5];
const WALK_V = 1.7;   // 仕事の場面のあいだに歩く速さ（1秒に何m）
const BEDTIME = { royal: 22, royal_m: 17, yangban: 19, jungin: 17, commoner: 17, commoner_m: 21, yangban_m: 19, jungin_m: 19 };
function p_outside(p, a) { return p.x < a.x0 || p.x > a.x1 || p.z < a.z0 || p.z > a.z1; }

// 清紗灯籠の材質（夜に明るくする）
import { lanternMaterials } from './world.js';
const LANTERN_MATS = lanternMaterials();

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// ---------------- 体験場所の目印 ----------------
// 体験場所の目印：遠くからでも分かる、光る大きなピンと光の柱
function makeMarker(color) {
  const g = new THREE.Group();
  const pin = mesh(smoothLathe([[0.001, -0.6], [0.12, -0.35], [0.38, 0.05], [0.42, 0.3], [0.3, 0.55], [0.001, 0.62]], 36, 24, 'pin'), mat(color, { emissive: color, emissiveIntensity: 0.9, roughness: 0.35 }), { cast: false });
  pin.scale.setScalar(1.6);
  g.add(pin);
  const ring = mesh(new THREE.TorusGeometry(0.62, 0.07, 12, 40), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.8 }), { cast: false });
  ring.position.y = 0.45;
  g.add(ring);
  const dot = mesh(new THREE.SphereGeometry(0.2, 24, 16), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.8 }), { cast: false });
  dot.position.set(0, 0.42, 0.5);
  g.add(dot);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 30, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 15;
  beam.renderOrder = 3;
  g.add(beam);
  g.userData.ring = ring;
  return g;
}

let sun_hemi = null; // 直前に作った半球光（街の時間帯の明るさに使う）

// ---------------- 時間の流れ（1日 = 現実の約12分） ----------------
const HOURS_PER_SEC = 2 / 60;
const C_SKY_DAY = new THREE.Color(1, 1, 1), C_SKY_DUSK = new THREE.Color(1.0, 0.78, 0.62), C_SKY_NIGHT = new THREE.Color(0.22, 0.27, 0.45);
const C_FOG_DAY = new THREE.Color(0xe9e6d8), C_FOG_DUSK = new THREE.Color(0xf1cfb4), C_FOG_NIGHT = new THREE.Color(0x2a3350);
const C_SUN_DAY = new THREE.Color(0xffe6c4), C_SUN_DUSK = new THREE.Color(0xffb27a);
// 昼の度合い（0=夜, 1=昼）と、朝夕の色づきの度合い
function daylight(h) {
  const rise = 5.5, set = 19;
  const up = THREE.MathUtils.smoothstep(h, rise - 0.7, rise + 1.2) * (1 - THREE.MathUtils.smoothstep(h, set - 1.2, set + 0.8));
  const dusk = Math.max(Math.exp(-((h - rise - 0.4) ** 2) / 1.2), Math.exp(-((h - set + 0.3) ** 2) / 1.2));
  return { up, dusk: dusk * 0.9 };
}

// ---------------- 本体 ----------------
class Game {
  constructor(canvas, ui) {
    this.ui = ui;
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch || devicePixelRatio < 2, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.pixelRatio = Math.min(devicePixelRatio, 1.5));
    this.slow = { t: 0, n: 0, bad: 0 };
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // ふちのやわらかい影（やわらかさは lights() の shadow.radius）
    this.renderer.shadowMap.autoUpdate = false; // 影は1コマおきに描き直す（render() を参照）
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.post = new ClayPost(this.renderer); // すき間の影・遠くのぼけ（clay-post.js）
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
    this.fp = new FirstPerson(this);
    this.clock = new THREE.Clock();
    this.input = new Input(canvas, document.getElementById('joystick'));
    this.mode = 'none';
    this.paused = false;
    buildTextures();
    // 同時参加（使えるときだけ）
    this.nick = '';
    this.mp = new Multiplayer(this, { onCount: (n) => ui.onOnline && ui.onOnline(n) });
    addEventListener('resize', () => this.resize());
    this.resize();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 62 : 50;
    this.camera.updateProjectionMatrix();
    this.fp.resize(w, h);
  }

  lights(scene, shadowSize = 30) {
    const hemi = new THREE.HemisphereLight(0xf4ecdd, 0xe2c6a0, 1.3);
    scene.add(hemi);
    sun_hemi = hemi;
    const sun = new THREE.DirectionalLight(0xffe6c4, 2.2);
    sun.position.set(30, 50, 25);
    sun.castShadow = true;
    const ms = isTouch ? 1024 : 2048;
    sun.shadow.mapSize.set(ms, ms);
    const c = sun.shadow.camera;
    c.left = c.bottom = -shadowSize; c.right = c.top = shadowSize; c.near = 1; c.far = 160;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = shadowSize > 15 ? 2.4 : 4;
    scene.add(sun, sun.target);
    return sun;
  }

  // ---------- キャラクター選択の舞台 ----------
  showSelect(genders = {}) {
    this.mode = 'select';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfff8e6);
    this.lights(scene, 8);
    const stage = mesh(smoothLathe([[0.001, 0], [6.2, 0], [6.4, 0.15], [6.2, 0.3], [0.001, 0.3]], 64, 12, 'stage'), mat(0xeadcc8));
    stage.position.y = -0.3;
    scene.add(stage);
    // 背景色に溶け込む床（影だけを受ける）
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.ShadowMaterial({ opacity: 0.12, depthWrite: false }));
    floor.receiveShadow = true;
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.31;
    scene.add(floor);
    this.selChars = CLASSES.map((cls, i) => {
      const ch = buildCharacter(lookFor(cls, genders[cls]));
      ch.userData.smallHat = true;   // 両班男性の笠は、この画面では小さめに見せる
      ch.position.set(-3.3 + i * 2.2, 0, (i % 2) * -0.3);
      ch.userData.cls = cls;
      scene.add(ch);
      const ring = mesh(new THREE.TorusGeometry(0.62, 0.05, 12, 48), mat(0x7fbf6a, { emissive: 0x7fbf6a, emissiveIntensity: 0.5 }), { cast: false });
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      ring.visible = false;
      ch.add(ring);
      ch.userData.ring = ring;
      return ch;
    });
    this.selScene = scene;
    this.selFocus = null;
    this.camera.position.set(0, 2.2, 8.4);
    this.camera.lookAt(0, 1.0, 0);
    this.scene = scene;
    // 舞台上のキャラクターを押して選べる
    this.selClick = (e) => {
      if (this.mode !== 'select') return;
      const r = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, this.camera);
      const hit = ray.intersectObjects(this.selChars, true)[0];
      if (!hit) return;
      let o = hit.object;
      while (o && !o.userData.cls) o = o.parent;
      if (o) this.ui.onSelectCharacter(o.userData.cls);
    };
    this.canvas.addEventListener('click', this.selClick);
  }
  // 選択画面で性別を切り替えたときに、その人物だけ作り直す
  setSelectGender(cls, g) {
    const i = (this.selChars || []).findIndex((c) => c.userData.cls === cls);
    if (i < 0) return;
    const old = this.selChars[i];
    const ch = buildCharacter(lookFor(cls, g));
    ch.userData.smallHat = true;
    ch.position.copy(old.position);
    ch.rotation.copy(old.rotation);
    ch.userData.cls = cls;
    ch.userData.ring = old.userData.ring;
    ch.add(old.userData.ring);
    this.selScene.remove(old);
    this.selScene.add(ch);
    this.selChars[i] = ch;
  }
  focusSelect(cls) {
    this.selFocus = cls;
    for (const ch of this.selChars || []) ch.userData.ring.visible = ch.userData.cls === cls;
  }

  // ---------- 3Dの街 ----------
  startWorld(cls, save, gender) {
    if (this.hour === undefined) this.hour = 6; // 朝6時（卯の刻）から始まる
    this.cls = cls;
    this.gender = gender;
    this.save = save;
    this.input.consume();
    if (this.selClick) this.canvas.removeEventListener('click', this.selClick);
    this.slow.bad = 0;
    if (!this.worldScene) {
      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0xe4f1f3, 60, 220);
      this.sun = this.lights(scene, 26);
      this.hemi = sun_hemi;
      this.world = new World().build();
      // 両班男性・中人男性の外の仕事の道具（田畑で待つ小作人、市場の清の商人の屋台）
      this.manSets = {};
      for (const role of Object.keys(MEN)) {
        const M = placeManSets(role, false);
        scene.add(M.group);
        this.manSets[role] = M.sets;
        if (role === 'royal_m') for (const g of Object.values(M.sets)) g.position.y = this.world.groundHeight(g.position.x, g.position.z);   // 前庭の一段高い道の上
        for (const [x0, x1, z0, z1, set] of M.cols) (set.userData.cols ||= []).push(this.world.collide((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0.6, 0, 'furniture'));
      }
      scene.add(this.world.group);
      this.npcs = NPCS.map((d) => new Npc(d, this.world));
      this.npcs.forEach((n) => scene.add(n.model));
      // 朝の儀式（朝参）：正殿の前の品階石のわきに官僚が2列に並び、王に向かってそろっておじぎをする
      this.ceremony = [];
      for (let i = 1; i <= 6; i++) for (const sd of [-1, 1]) {
        // 東（+x）に文官、西に武官
        // 正殿に近いほど位が高い：紅（正三品より上）・青（従三品〜六品）・緑（七〜九品）の官服
        const m = buildOfficial(i > 4 ? 'red' : i > 2 ? 'blue' : 'green', sd > 0 ? 'civil' : 'military', i * 2 + (sd > 0 ? 1 : 0));
        m.position.set(sd * 5.1, 0.1, -34.85 - i * 2.55);
        m.rotation.y = Math.PI;
        m.visible = false;
        scene.add(m);
        this.ceremony.push(m);
      }
      this.worldScene = scene;
      this.markerGroup = new THREE.Group();
      scene.add(this.markerGroup);
      // 今いる場所から行き先までの道案内（矢印）
      this.pathGuide = new PathGuide(this.world, WORLD_BOUNDS);
      scene.add(this.pathGuide.group);
      // 今の時間の仕事の場所の目印（緑）
      // 仕事をする場所：床に光る輪（上の目印ではなく）
      this.taskMarker = new THREE.Group();
      const ringM = new THREE.MeshBasicMaterial({ color: 0xf6a96b, transparent: true, opacity: 0.85, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 48), ringM); ring.rotation.x = -Math.PI / 2; this.taskMarker.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.8, 48), new THREE.MeshBasicMaterial({ color: 0xffd76b, transparent: true, opacity: 0.35, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = -0.005; this.taskMarker.add(disc);
      this.taskMarker.userData.ring = ring;
      this.taskMarker.renderOrder = 3;
      this.taskMarker.visible = false;
      scene.add(this.taskMarker);
      // 当たり判定の確認表示（F2 で切り替え）
      this.collisionView = buildDebugView(THREE, this.world.collision);
      this.collisionView.visible = DEBUG_COLLISION;
      scene.add(this.collisionView);
      addEventListener('keydown', (e) => { if (e.code === 'F2' && this.collisionView) { this.collisionView.visible = !this.collisionView.visible; e.preventDefault(); } });
    }
    if (this.player) this.worldScene.remove(this.player);
    this.player = buildCharacter(lookFor(cls, gender));
    this.player.position.set(SPAWN.x, 0, SPAWN.z);
    this.playerCollider = new DynamicCollider(0.45, 'player');
    this.player.rotation.y = SPAWN.yaw;
    this.attachTag(this.player);
    this.worldScene.add(this.player);
    // 自分の体験場所に目印
    this.refreshMarkers();
    this.cam = { yaw: 0, pitch: 0.4, dist: 10.5, targetDist: 10.5 };
    this.scene = this.worldScene;
    this.mode = 'world';
    this.interior = null;
    this.currentArea = null;
    this.gateWarned = false;
    this.camPos = null;
    // 1日は自分の家で目を覚ますところから始まる
    if (!this.skipMorning && !SKIP_MORNING) this.startMorning();
  }

  // 朝のはじまり：家の布団で目を覚まし、着がえて、朝ご飯を食べてから外へ出る（衣・食・住）
  homeBuilding() {
    const byId = (id) => BUILDINGS.find((x) => x.id === id);
    if (this.cls === 'royal') return { ...byId('chimjeon'), exp: null, home: true };
    // 両班の男性は舎廊채、女性は안채で寝起きする
    if (this.cls === 'yangban') return this.gender === 'f' ? { ...byId('anchae'), exp: null, home: true, host: 'lady' } : { ...byId('yangban'), exp: null, home: true, host: 'scholar' };
    // 中人は、男性も女性も、中人の家のアンチェで寝起きする
    if (this.cls === 'jungin') return { ...byId('janchae'), exp: null, home: true, host: 'junginwoman' };
    return { ...byId('house'), exp: null, home: true };
  }
  startMorning() {
    // 朝から始めるときは、その日の仕事も最初から（とちゅうでやめて始め直しても、朝の礼などがなくならないように）
    this.dailyState().done = [];
    this.hour = this.role === 'commoner_m' ? 4.6 : 5.4;
    this.tickTime(0);
    this.enterBuilding(this.homeBuilding());
  }

  // ニックネーム（頭の上の名札と、同時参加で送る名前）
  setNick(n) {
    this.nick = n;
    this.mp.setNick(n);
    if (this.player) this.attachTag(this.player);
    if (this.interior) this.attachTag(this.interior.player);
  }
  attachTag(model) {
    if (model.userData.tag) { model.remove(model.userData.tag); model.userData.tag.userData.dispose(); model.userData.tag = null; }
    // 自分の名札は出さない（自分の名前は画面左上に表示）。他の人の名札は multiplayer.js が付ける
  }

  // 体験場所の目印（クリアした場所は金色）と、まだの場所への道案内の矢印
  refreshMarkers() {
    if (!this.markerGroup) return;
    this.markerGroup.clear();
    const done = (this.save && this.save.missions) || {};
    this.todo = BUILDINGS.filter((b) => b.exp && b.exp.cls === this.cls && !done[`${b.exp.cls}_${b.exp.n}`]?.done);
    for (const b of BUILDINGS) {
      if (!b.exp || b.exp.cls !== this.cls) continue;
      const cleared = done[`${b.exp.cls}_${b.exp.n}`]?.done;
      const m = makeMarker(cleared ? 0xf0c040 : 0xff4a3d);
      m.position.set(b.x, b.id === 'hall' ? 7 : 6, b.z);
      m.userData.base = m.position.y;
      this.markerGroup.add(m);
    }
  }

  // ---------- 建物の中へ ----------
  enterBuilding(b) {
    const g = buildInterior(b.interior, !!b.home, this.role);
    // 舎廊채と中人の家のアンチェには、いつも布団と衣桁がある。男性の家なら、そこで寝起きする
    const sets = g.userData.sets, owner = sets && g.userData.owner, spots = sets ? addMorning(g, b.interior, MEN[owner].cls, MEN[owner].palace && b.home && !b.night ? kingBreakfast() : null, lookFor(MEN[owner].cls, sexOf(owner))) : null;
    const morning = !b.home ? null : spots || addMorning(g, b.interior, this.cls, buildMeal(this.cls), lookFor(this.cls, this.gender));
    if (sets && !(b.home && !b.night) && this.role === owner) for (const c of g.userData.rackClothes || []) c.visible = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfff8e6);
    const iSun = this.lights(scene, 10);
    const iHemi = sun_hemi;
    const lamp = new THREE.PointLight(0xffd9a0, 18, 14, 1.6);
    lamp.position.set(0, 3, 0);
    scene.add(lamp);
    scene.add(g);
    if (ROOM_STEAM[b.interior]) scene.add(this.roomSteam = buildSteam(ROOM_STEAM[b.interior]));
    const host = new Npc({ role: b.host, x: g.userData.host.x, z: g.userData.host.z, fixed: true, yaw: 0 }, { resolve() {}, move() {} });
    scene.add(host.model);
    if (this.role === 'royal_m' && b.interior === 'daebi') host.model.visible = false;   // 王の時は、座にすわった大妃がいる
    const iPlayer = buildCharacter(b.home && !b.night ? sleepLook(lookFor(this.cls, this.gender)) : lookFor(this.cls, this.gender));
    iPlayer.position.copy(g.userData.spawn);
    iPlayer.rotation.y = Math.PI;
    this.attachTag(iPlayer);
    scene.add(iPlayer);
    // 王女と両班男性・中人男性の部屋の布団は、寝る動作に合わせたものに替える
    let ownBed = null;
    if (sets && this.role === owner) {
      ownBed = sets.bed || null;
      if (ownBed) ownBed.visible = !!b.night;      // 布団は、夜と朝だけ敷いてある
    } else if (modelOf(iPlayer) && morning && g.userData.bed) {
      g.userData.bed.visible = false;
      ownBed = modelOf(iPlayer).bed(lookFor(this.cls, this.gender));
      ownBed.position.copy(morning.bed);
      ownBed.visible = !!b.night;
      scene.add(ownBed);
    }
    if (!morning && g.userData.bed) g.userData.bed.visible = false;
    // 室内の当たり判定：壁と家具を Static Collider に、案内役も動かない円として登録
    const collision = new CollisionSystem();
    for (const c of g.userData.colliders) {
      const box = collision.box((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2, c.x1 - c.x0, c.z1 - c.z0, 3, 0, 'furniture');
      if (c.set) (c.set.userData.cols ||= []).push(box);     // 出たり、しまわれたりする道具
    }
    collision.circle(g.userData.host.x, g.userData.host.z, 0.35, 2, 'npc');
    this.interior = { b, scene, room: g, host, player: iPlayer, colliders: g.userData.colliders, collision, iSun, iHemi, lamp, ownBed, spots };
    // 部屋の中の仕事の場所（床の輪）
    const iring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 40), new THREE.MeshBasicMaterial({ color: 0xf6a96b, transparent: true, opacity: 0.85, depthWrite: false }));
    iring.rotation.x = -Math.PI / 2; iring.visible = false; scene.add(iring);
    this.interior.ring = iring;
    // 室内の道案内の矢印
    const size = roomSize(g);
    this.interior.guide = new PathGuide({ collision, groundHeight: () => 0 }, { minX: -size.w / 2, maxX: size.w / 2, minZ: -size.d / 2 - 0.1, maxZ: size.d / 2 + 0.1 }, { cell: 0.35, clear: 0.38 });
    scene.add(this.interior.guide.group);
    if (morning && b.night) {
      // 夜：家に帰ってきた。布団で寝ると次の日の朝になる
      this.interior.morning = { step: 'sleep', spots: morning, stand: 1 };
    } else if (morning) {
      // 布団に寝ている姿から始める
      this.interior.morning = { step: 0, spots: morning, stand: 0 };
      const yaw = b.interior === 'chimjeon' ? Math.PI / 2 : 0;
      iPlayer.rotation.order = 'YXZ';
      iPlayer.rotation.set(-Math.PI / 2, yaw, 0);
      iPlayer.position.set(morning.bed.x + Math.sin(yaw) * 0.8, morning.bed.y + 0.34, morning.bed.z + Math.cos(yaw) * 0.8);
      if (ownBed) { iPlayer.rotation.set(0, 0, 0); iPlayer.position.copy(morning.bed); const M = modelOf(iPlayer); iPlayer.rotation.y = M.bedYaw || 0; if (M.wakeScene) M.start(iPlayer, M.wakeScene, { at: 0.01, speed: 0 }); else M.start(iPlayer, M.sleepScene, { at: M.sleep.asleep, speed: 0 }); }
      // 目を開けるところから（自分の目線で天井を見上げる）
      this.interior.wakeView = { t: 0 };
      if (this.ui.eyes) this.ui.eyes();
      setTimeout(() => { if (this.interior && this.interior.morning && this.interior.morning.step === 0) this.ui.onMorning('wake', this.cls, () => this.wakeUp()); }, 2300);
    }
    this.returnPos = this.player.position.clone();
    this.mode = 'interior';
    this.scene = scene;
    // 室内のカメラ：入口のすぐ内側で、人物の後ろから部屋の奥を見る。上を向くと屋根裏が見える
    this.icam = { yaw: 0, pitch: 0.55, dist: 7, targetDist: 7, minPitch: -0.5, minDist: 0.7, side: 0.3 };
    if (morning) Object.assign(this.icam, { yaw: b.interior === 'house' ? -0.5 : 0.6, pitch: 0.55, dist: 4.2, targetDist: 4.2, side: 0 });
    // 正殿：斜め前から天井を見上げる
    if (g.userData.flatCeil) { Object.assign(this.icam, { yaw: 0.45, pitch: -0.22, dist: 3.2, targetDist: 3.2, lookY: 1.4, side: 0, minPitch: -0.6 }); iPlayer.position.set(0.6, 0, 1.2); }
    this.camPos = null;
    this.ui.onEnter(b);
  }
  exitBuilding() {
    if (!this.interior) return;
    if (this.camera.fov !== 50) { this.camera.fov = 50; this.camera.updateProjectionMatrix(); }
    const b = this.interior.b;
    this.interior = null;
    this.mode = 'world';
    this.scene = this.worldScene;
    // 建物の正面（南側）に出る
    this.player.position.set(b.x, 0, b.z + Math.min(b.r - 0.5, 4.5));
    if (b.exit) this.player.position.set(b.exit.x, 0, b.exit.z);
    this.world.resolve(this.player.position, 0.45);
    this.player.position.y = this.world.groundHeight(this.player.position.x, this.player.position.z);
    const facing = (b.exit && b.exit.yaw) || 0;
    this.player.rotation.y = facing;
    // 出てくるときは扉が開いていて、少しして閉まる
    if (this.world.doors && this.world.doors[b.id]) { this.world.doors[b.id].open = 1; this.world.setDoor(b.id, true, 1.2); }
    // 建物と重ならないように、建物の外側（正面）から見る
    this.cam.yaw = facing; this.cam.pitch = 0.4; this.cam.dist = this.cam.targetDist = 8;
    this.camPos = null;
    this.ui.onExit();
  }

  // 寝る：暗くなって、次の日の朝に家で目を覚ます
  sleepNight() {
    // 寝ると1日がおわる。アナウンスして人物を選ぶ画面へ
    if (this.ui.fade) this.ui.fade(true);
    const tasks = (this.dailyState().done || []).length + ' / ' + (TASKS[this.role] || []).length;
    setTimeout(() => {
      if (this.save) this.save.day = (this.save.day || 0) + 1;
      if (this.ui.onNewDay) this.ui.onNewDay();
      this.ui.onDayEnd ? this.ui.onDayEnd({ tasks }) : this.startMorning();
    }, 800);
  }
  // 指定の時間へ（「この時間へ」）：建物の中にいれば外へ出て、その時間の仕事へ案内する
  jumpToHour(h) {
    if (this.mode === 'interior') this.exitBuilding();
    this.hour = h;
    this.timeWarp = null;
    // えらんだ時間の仕事は、もうすんでいても、もう一度できる
    const ti = currentTask(this.role, h), daily = this.dailyState();
    daily.done = daily.done.filter((i) => i !== ti);
    this.tickTime(0);
    this.camPos = null;
  }
  // 仕事や体験が終わったら、次の仕事の時間まで時間を早める
  advanceTime() {
    const list = TASKS[this.role] || [];
    const done = this.dailyState().done;
    let target = null;
    for (let i = 0; i < list.length; i++) {
      if (done.includes(i)) continue;
      const [a] = taskHours(this.role, i);
      if (a > this.hour + 0.05 && (target === null || a < target)) target = a;
    }
    if (target === null) {
      // 仕事がすべてすんだら、寝る時間まで進める
      const bt = MEN[this.role] && !MEN[this.role].own ? 18 : BEDTIME[this.role] || 22;
      if (this.hour < bt) { this.timeWarp = bt + 0.05; if (this.ui.onTimeSkip) this.ui.onTimeSkip(bt); }
      return;
    }
    this.timeWarp = target + 0.05;
    if (this.ui.onTimeSkip) this.ui.onTimeSkip(target);
  }
  // 予定表の種類：両班の男性は、女性とちがう1日をすごす
  get role() { return roleOf(this.cls, this.gender); }
  isNight() {
    const h = this.hour, bt = BEDTIME[this.role] || 22;
    // 両班男性・中人男性は、夕食がすんだら寝る（17〜19時：夕食・就寝）
    if (MEN[this.role] && h >= 17 && this.dailyState().done.includes(TASKS[this.role].length - 1)) return true;
    return h >= bt || h < 3;
  }
  // 両班男性・中人男性の場面の道具（いつも置いてある）。客人・小作人・使節・商人・上役は、その仕事の時間だけ来ている
  updateSets() {
    const room = this.mode === 'interior' && this.interior.room.userData;
    const all = room ? (room.sets ? { [room.owner]: room.sets } : {}) : this.mode === 'world' ? this.manSets || {} : {};
    for (const [role, sets] of Object.entries(all)) {
      const mine = this.role === role, done = mine ? this.dailyState().done : [];
      // 小物は、それを使う行動の時間が来たら出てきて、すんだらしまう。部屋の中では、ほかの人が見に行ったときも、その時間に出ている
      const now = (name) => (mine || !!room) && TASKS[role].some((k, i) => [].concat(MEN[role].scenes[k.act] || []).includes(name) && inHours(taskHours(role, i), this.hour) && !done.includes(i));
      const out = new Map();      // 同じ道具を、いくつかの行動で使うことがある
      for (const [name, g] of Object.entries(sets)) if (name !== 'bed') out.set(g, out.get(g) || now(name) || !!g.userData.keep || (MEN[role].always || []).includes(name) || (!room && !!MEN[role].scenes.trade && [].concat(MEN[role].scenes.trade).includes(name)));
      const mo = room && this.interior.morning;
      if (mine && mo && mo.step === 2 && modelOf(this.activePlayer()).mealSet) out.set(sets[modelOf(this.activePlayer()).mealSet], true);   // 朝ご飯も、夕食のお膳で食べる
      if (!this.action && !(this.interior && this.interior.eating)) for (const [g, on] of out) this.putOut(g, on);
      for (const [name, g] of Object.entries(sets)) {
        const here = mine && now(name);
        // 市場の商人は、仕事の前もあとも、いつも屋台に立っている（立っているあいだは、少し体を動かす）
        const seller = !room && MEN[role].scenes.trade && [].concat(MEN[role].scenes.trade).includes(name);
        g.userData.people.forEach((o, n) => {
          o.visible = here || !!seller || (MEN[role].always || []).includes(name);
          if (!seller) return;
          const q = o.userData.still || (o.userData.still = o.quaternion.clone());
          o.quaternion.copy(q).multiply(_sway.setFromAxisAngle(_up, 0.05 * Math.sin(performance.now() / 1300 + n)));
        });
      }
    }
  }
  // 道具を出す・しまう。しまってあるあいだは、そこを通りぬけられる
  putOut(g, on) {
    g.visible = on;
    const cols = g.userData.cols;
    if (!cols || !cols.length || !cols[0].off === on) return;
    for (const c of cols) c.off = !on;
    const guide = this.mode === 'interior' ? this.interior.guide : this.pathGuide;
    if (guide) guide.refresh(cols);
  }
  // 部屋の中で、時間によって出したりしまったりする物：朝ご飯のお膳・布団・わらじ作りの道具
  updateRoomThings() {
    const it = this.interior, u = it.room.userData, mo = it.morning;
    if (u.meal && !it.eating) this.putOut(u.meal, !!mo && mo.step === 2);
    if (u.shoes) {
      const i = TASKS.commoner_m.findIndex((k) => k.act === 'weave'), on = this.role === 'commoner_m' && inHours(taskHours('commoner_m', i), this.hour) && !this.dailyState().done.includes(i);
      this.putOut(u.shoes, on);
      u.shoes.userData.light.intensity = on ? 2.2 : 0;
    }
    if (it.ownBed && mo && !(mo.stand > 0 && mo.stand < 1) && mo.step !== 0 && !it.lying) it.ownBed.visible = mo.step !== 3;
  }
  // 中人の女性の部屋：寝る時だけ、たたんである家のふとんを敷く。釜のふたは、料理のあいだだけ取る
  updateOwnRoom() {
    const it = this.interior, u = it.room.userData, own = u.own;
    if (!own || !MEN[u.owner] || !MEN[u.owner].own || this.role !== u.owner) return;
    if (own.futon && it.ownBed) {
      const S = modelOf(it.player).state(it.player).scene, mo = it.morning, bed = !!S && S.name === 'bed', out = bed || (!!mo && mo.step !== 3);
      it.ownBed.visible = out && !bed; own.futon.visible = !out;
    }
    if (own.lidoff) own.lidoff.visible = !own.lid.visible;
  }
  // 朝ご飯を本当に食べる：お椀とさじを持ち、口へ運んでもぐもぐ
  eatBreakfast(table, done) {
    const it = this.interior, pl = it.player;
    pl.rotation.y = Math.atan2(table.x - pl.position.x, table.z - pl.position.z);
    const M = modelOf(pl);
    if (M) {
      // 王女と両班男性は、お膳の前に座って食べる（部屋のお膳のかわりに、動作に合わせたお膳を使う）
      const back = pl.position.clone(), room = M.mealSet ? (it.room.userData.sets || {})[M.mealSet] : it.room.userData.meal;
      if (M === COMMONER_GIRL || M === COMMONER_BOY || M === YANGBAN_LADY || M === THE_KING) pl.rotation.y = 0;   // 庶民の家は手前に壁がないので、奥の壁を背にして座る
      const at = it.morning && it.morning.spots.mealAt;
      if (at) pl.position.set(at.x - Math.sin(pl.rotation.y) * M.sit, M.mealY || 0, at.z - Math.cos(pl.rotation.y) * M.sit);
      if (room) room.visible = false;
      const dur = M.start(pl, M.mealScene || 'meal');
      if (it.guide) { it.guide.setTarget(null); it.guide.update(0, 0, pl.position); }
      it.eating = { t: 0, dur, props: { dispose: () => { M.stop(pl); pl.position.copy(back); if (room) room.visible = true; } }, done };
      return;
    }
    const bowlColor = this.cls === 'commoner' ? 0x7a4b34 : this.cls === 'yangban' ? 0xd7b25a : 0xf4f1ea;
    const props = attachEating(pl, { kind: this.cls === 'royal' ? 'spoon' : 'chopsticks', bowlColor, food: this.cls === 'royal' ? 0xf3ead2 : this.cls === 'commoner' ? 0xd9c79a : 0xfdfbf4 });
    it.eating = { t: 0, dur: 7.2, props, done };
  }
  // 王女・両班男性・中人男性が寝る：布団の上に立つ → 座って掛け布団を広げる → 横になって眠る
  princessSleep(dt, L, bd, pl) {
    const it = this.interior, M = modelOf(pl);
    L.t += dt;
    if (!L.scene) {
      // 布団のうしろの真ん中（動作の始まりの場所）まで歩いて、正面を向く
      const to = new THREE.Vector3(bd.x + M.bedAt[0], bd.y + 0.11, bd.z + M.bedAt[1]);
      if (!L.from) { L.from = pl.position.clone(); L.turn = Math.atan2(to.x - pl.position.x, to.z - pl.position.z); }
      const k = Math.min(1, L.t / 1.5), e = k * k * (3 - 2 * k);
      pl.position.lerpVectors(L.from, to, e);
      pl.rotation.y = lerpAngle(pl.rotation.y, k < 0.7 ? L.turn : M.bedYaw || 0, Math.min(1, dt * 9));
      if (L.t > 1.9) { L.scene = true; pl.rotation.set(0, M.bedYaw || 0, 0); pl.position.copy(bd); it.ownBed.visible = false; M.start(pl, M.sleepScene); }
      animateCharacter(pl, dt, k < 1 ? 0.8 : 0);
    } else {
      L.s = (L.s || 0) + dt;
      animateCharacter(pl, dt, 0);
    }
    pl.visible = true;
    const cx = bd.x + (M.bedX || 0), [up, back, eye] = M.bedCam || [1.75, 3.0, 0.4], want = new THREE.Vector3(cx + 0.25, bd.y + up, bd.z + back);
    if (!this.camPos) this.camPos = this.camera.position.clone();
    this.camPos.lerp(want, Math.min(1, dt * 2.5));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(cx, bd.y + eye, bd.z);
    this.ui.setPrompt(null);
    if (L.s > M.sleep.asleep + 1 && !L.asked) { L.asked = true; this.ui.onSleep(this.cls, () => this.sleepNight()); }
    this.input.consume();
    this.ui.onFrame(this);
  }
  // 着がえ：くるっと回って、寝巻きから身分の服になる
  changeClothes(done) {
    const it = this.interior;
    if (!it) return;
    it.spin = { t: 0, done, swapped: false };
  }
  // 布団から起き上がる
  wakeUp() {
    const it = this.interior;
    if (!it || !it.morning || it.morning.step !== 0) return;
    it.morning.step = 1;
    it.morning.stand = 0.0001;
    it.player.visible = true;
    it.pullBack = 2.2; // 目線からゆっくり引いていく
    this.ui.onMorningStep && this.ui.onMorningStep(1);
  }
  morningGoal() {
    const it = this.interior;
    const m = it && it.morning;
    // 建物の中でする仕事（舎廊채で勉強する など）
    if (it && (!m || m.step === 3)) {
      const ti = currentTask(this.role, this.hour);
      if (ti >= 0 && !this.dailyState().done.includes(ti)) {
        const ta = taskAction(this.role, ti, this.gender);
        if (ta.inside === it.b.id && ta.inAt) { const [x, z] = ta.mark || ta.inAt; return { kind: 'task', idx: ti, x, z, inner: true }; }
      }
    }
    if (!m) {
      // ふつうの建物の中：まだの体験があれば案内役へ、すんでいれば出口へ
      if (!it) return null;
      const b = it.b;
      const done = this.save && this.save.missions && b.exp && this.save.missions[`${b.exp.cls}_${b.exp.n}`];
      if (b.exp && b.exp.cls === this.cls && !(done && done.done)) return { kind: 'host', x: it.host.model.position.x, z: it.host.model.position.z + 1.1, b };
      return { kind: 'morning', step: 'out', x: it.room.userData.exit.x, z: it.room.userData.exit.z };
    }
    if (m.step === 'sleep') return { kind: 'morning', step: 'sleep', x: m.spots.bed.x + (m.spots.bed.y > 0 ? 0 : 1.15), z: m.spots.bed.z + (m.spots.bed.y > 0 ? 1.9 : 0) };
    if (m.step === 0) return null;
    if (m.step === 1) return { kind: 'morning', step: 'dress', x: m.spots.rack.x, z: m.spots.rack.z };
    if (m.step === 2) return { kind: 'morning', step: 'eat', x: m.spots.meal.x, z: m.spots.meal.z };
    return { kind: 'morning', step: 'out', x: it.room.userData.exit.x, z: it.room.userData.exit.z };
  }

  // 室内の明るさ：昼は窓からの光、夜はろうそくの灯りだけ
  interiorLight(it, t) {
    const { up } = daylight(this.hour);
    const night = 1 - up;
    gardenLight(up);
    if (this.roomSteam) this.roomSteam.material.uniforms.light.value = 0.55 + 0.45 * up;
    if (it.iSun) it.iSun.intensity = 0.25 + 1.85 * up;
    if (it.iHemi) it.iHemi.intensity = 0.25 + 1.0 * up;
    if (it.lamp) it.lamp.intensity = 18 * up;
    it.scene.background.setRGB(1 - 0.75 * night, 0.97 - 0.75 * night, 0.9 - 0.6 * night);
    for (const [i, f] of (it.room.userData.flames || []).entries()) {
      f.visible = night > 0.3;
      if (f.userData.light) f.userData.light.intensity = night > 0.3 ? 14 * night * (0.9 + 0.1 * Math.sin(t * 13 + i * 2)) : 0;
      f.scale.y = 1.6 + Math.sin(t * 11 + i) * 0.2;
    }
  }
  // 室内でカメラが壁や天井の外に出ないようにする（届く距離を返す）
  // 部屋の中の仕切り壁の手前まで（仕事の動作に寄せるカメラが、壁の向こうに出ないように）
  partitionClamp(look, far, which = 'partitions') {
    const walls = (this.interior && this.interior.room && this.interior.room.userData[which]) || [];
    const dx = far.x - look.x, dz = far.z - look.z, L = far.distanceTo(look);
    let t = 1;
    for (const [x0, x1, z0, z1] of walls) {
      const span = (o, d, lo, hi) => (Math.abs(d) < 1e-6 ? (o > lo && o < hi ? [0, 1] : [2, 2]) : [(lo - o) / d, (hi - o) / d].sort((a, b) => a - b));
      const [ax, bx] = span(look.x, dx, x0, x1), [az, bz] = span(look.z, dz, z0, z1);
      const near = Math.max(ax, az);
      if (near > 0 && near <= Math.min(bx, bz)) t = Math.min(t, near);
    }
    return t * L;
  }

  // 後ろから見るカメラ：庶民の家のように部屋が続いている所では、となりの部屋との壁の手前まで
  orbitClamp(look, far) { return Math.min(this.roomClamp(look, far), this.partitionClamp(look, far, 'sideWalls')); }
  roomClamp(look, far) {
    const room = this.interior && this.interior.room;
    const { w, d: depth } = roomSize(room), W2 = w / 2 - 0.4, D2 = depth / 2 - 0.4;
    const d = far.clone().sub(look), L = d.length() || 1;
    let t = 1;
    if (d.x > 0) t = Math.min(t, (W2 - look.x) / d.x); else if (d.x < 0) t = Math.min(t, (-W2 - look.x) / d.x);
    const ceilVis = room && ((room.userData.ceilingGroup && room.userData.ceilingGroup.visible) || room.userData.flatCeil);
    if (d.z > 0) t = Math.min(t, ((ceilVis ? D2 : D2 + 7) - look.z) / d.z); else if (d.z < 0) t = Math.min(t, (-D2 - look.z) / d.z);
    // 屋根裏が見えているとき（上を向いたとき）は天井の下まで、見えていないときは部屋を上からのぞける
    const ceilOn = room && room.userData.ceilingGroup && room.userData.ceilingGroup.visible;
    const top = room && room.userData.flatCeil ? room.userData.flatCeil - 0.4 : ceilOn && room.userData.ceiling ? room.userData.ceiling(THREE.MathUtils.clamp(far.x, -W2, W2)) - 0.3 : 9;
    if (d.y > 0) t = Math.min(t, (top - look.y) / d.y); else if (d.y < 0) t = Math.min(t, (0.3 - look.y) / d.y);
    return Math.max(0, t) * L + 0.4;
  }

  teleport(areaId) {
    const a = AREAS.find((x) => x.id === areaId);
    if (!a || this.mode !== 'world') return;
    this.player.position.set(a.spawn.x, 0, a.spawn.z);
    this.world.resolve(this.player.position, 0.45);
    this.camPos = null;
  }

  // ---------- 毎フレーム ----------
  loop() {
    requestAnimationFrame(this.loop);
    // 話している人の口を動かす（会話の文が出てから数秒）
    if (this.talkTarget && this.ui.isModalOpen()) {
      const a = this.talkTarget.userData.anim;
      if (!isBowing(this.talkTarget)) this.talkTime = (this.talkTime || 0) + 0.016;      // 使用人は、お辞儀をしてから話しはじめる
      if (a) a.talk = this.talkTime < (this.talkLen || 3) ? 1 : 0;
    } else if (this.talkTime) {
      this.talkTime = 0;
      for (const n of this.npcs || []) n.model.userData.anim.talk = 0;
      if (this.interior) this.interior.host.model.userData.anim.talk = 0;
    }
    if (this.pendingCelebrate && !this.ui.isModalOpen()) { this.celebrate(this.pendingCelebrate); this.pendingCelebrate = 0; }
    if (this.pendingReact && !this.ui.isModalOpen()) { this.react(this.pendingReact); this.pendingReact = null; }
    if (this.player) this.activePlayer().userData.sleepy = this.isNight();   // 夜に立ち止まると、眠くなる
    if (this.pendingAdvance && !this.ui.isModalOpen()) { this.pendingAdvance = false; setTimeout(() => this.advanceTime(), 1800); }
    if (this.input.emote) { const k = this.input.emote; this.input.emote = null; if (!this.ui.isModalOpen()) this.doEmote(k); }
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    if (this.input.viewToggle) { this.input.viewToggle = false; if ((this.mode === 'world' || this.mode === 'interior') && !this.ui.isModalOpen()) this.setView(); }
    this.fp.input(dt);
    if (this.mode === 'select') this.updateSelect(dt, t);
    else if (this.mode === 'world') this.updateWorld(dt, t);
    else if (this.mode === 'interior') this.updateInterior(dt, t);
    if (this.mode === 'world' || this.mode === 'interior') this.mp.update(dt);
    if (this.scene) this.render(dt);
  }
  // キャラクター目線と、後ろから見るいつもの視点を切りかえる
  setView(on) {
    this.fp.toggle(on);
    if (this.ui.onView) this.ui.onView(this.fp.on);
  }
  render(dt) {
    this.oddFrame = !this.oddFrame;
    if (this.oddFrame || this.shadowScene !== this.scene) this.renderer.shadowMap.needsUpdate = true;
    this.shadowScene = this.scene;
    // 遠くの住民は点ほどの大きさなので描かない（予定どおりの行動は続ける）
    const far = [], fp = this.fp.active, c = fp ? this.activePlayer().position : this.camera.position;
    if (this.mode === 'world') for (const n of this.npcs) {
      const q = n.model.position;
      if (n.model.visible && Math.hypot(q.x - c.x, q.z - c.z) > 62) { n.model.visible = false; far.push(n.model); }
    }
    clayTime.value = this.clock.elapsedTime;
    if (fp) this.fp.render(dt, (cam) => this.post.render(this.scene, cam));
    else this.post.render(this.scene, this.camera);
    for (const m of far) m.visible = true;
    this.keepSmooth();
  }
  // 動きが重いパソコンでは、画面の細かさを少しずつ下げてなめらかに保つ
  keepSmooth() {
    const now = performance.now(), ms = now - (this.lastFrame || now), s = this.slow;
    this.lastFrame = now;
    if (ms <= 0 || ms > 250) return; // 読み込みや、別のタブを見ていた時間は数えない
    s.t += ms; s.n++;
    if (s.t < 2000) return;
    if (s.t / s.n > 25 && this.post.enabled) {
      // 2回続けて重かったら、まず画面の仕上げをやめる
      if (++s.bad >= 2) { this.post.enabled = false; this.post.dispose(); }
    } else if (s.t / s.n > 25 && this.pixelRatio > 0.8) {
      this.pixelRatio = Math.max(0.8, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.resize();
    }
    if (s.t / s.n <= 25) s.bad = 0;
    s.t = s.n = 0;
  }

  updateSelect(dt, t) {
    for (const ch of this.selChars) {
      const focused = ch.userData.cls === this.selFocus;
      const want = focused ? Math.sin(t * 2) * 0.35 : 0;
      ch.rotation.y += (want - ch.rotation.y) * Math.min(1, dt * 4);
      ch.userData.anim.cheer += ((focused ? 0.25 : 0) - ch.userData.anim.cheer) * Math.min(1, dt * 5);
      animateCharacter(ch, dt, 0);
    }
    const focus = this.selChars.find((c) => c.userData.cls === this.selFocus);
    const narrow = innerWidth < innerHeight;
    const tx = focus ? focus.position.x + (narrow ? 0 : 1.25) : 0;
    const tz = focus ? (narrow ? 6.6 : 5.6) : (narrow ? 11 : 7.2);
    this.camera.position.x += (tx - this.camera.position.x) * Math.min(1, dt * 3);
    this.camera.position.z += (tz - this.camera.position.z) * Math.min(1, dt * 3);
    this.camera.position.y = 1.9;
    this.camera.lookAt(this.camera.position.x, focus && narrow ? 0.05 : narrow ? 1.25 : 0.95, 0);
    // 画面の上での人物の位置（札と見出しを近くに置くため）
    if (this.ui.onSelectLayout) {
      this.camera.updateMatrixWorld();
      const v = new THREE.Vector3();
      const list = this.selChars.map((ch) => {
        v.set(ch.position.x, -0.05, ch.position.z).project(this.camera);
        const x = (v.x * 0.5 + 0.5) * innerWidth, footY = (-v.y * 0.5 + 0.5) * innerHeight;
        v.set(ch.position.x, 2.15, ch.position.z).project(this.camera);
        return { cls: ch.userData.cls, x, footY, headY: (-v.y * 0.5 + 0.5) * innerHeight };
      });
      this.ui.onSelectLayout(list);
    }
  }

  // 入力から移動量を求め、Collision System で動かす（静的な物の中には入らない）
  moveCharacter(model, dt, cam, system, collider, bounds) {
    const fp = this.fp.active;
    const { move, run } = this.input.read(fp);
    const blocked = this.paused || this.ui.isModalOpen() || !!this.entering;
    let speed = 0, dx = 0, dz = 0;
    if (!blocked && move.lengthSq() > 0.001) {
      const fwd = new THREE.Vector2(-Math.sin(cam.yaw), -Math.cos(cam.yaw));
      const right = new THREE.Vector2(Math.cos(cam.yaw), -Math.sin(cam.yaw));
      const dir = fwd.multiplyScalar(move.y).add(right.multiplyScalar(move.x));
      const mag = Math.min(1, dir.length());
      dir.normalize(); // 斜め入力でも速さは同じ
      const v = (run ? 7 : 4.2) * mag;
      dx = dir.x * v * dt; dz = dir.y * v * dt;
      if (!fp) model.rotation.y = lerpAngle(model.rotation.y, Math.atan2(dir.x, dir.y), Math.min(1, dt * 12));
      speed = run ? 1.7 * mag : mag;
    }
    if (fp && !this.entering) model.rotation.y = cam.yaw + Math.PI;   // キャラクター目線では、体はいつも見ている方を向く
    collider.contacts.length = 0;
    const before = { x: model.position.x, z: model.position.z };
    system.move(model.position, dx, dz, collider.radius, bounds, collider.contacts);
    // 足元の高さ（基壇や階段の上）に合わせる
    const gy = system.heightAt ? system.heightAt(model.position.x, model.position.z) : 0;
    model.position.y += (gy - model.position.y) * Math.min(1, dt * 14);
    // 壁に当たって進めないときは足踏みにしない
    if (speed > 0 && (dx || dz)) {
      const moved = Math.hypot(model.position.x - before.x, model.position.z - before.z);
      speed *= Math.min(1, moved / Math.hypot(dx, dz) + 0.25);
    }
    // 喜びのジャンプ（体験を終えたとき）
    const an = model.userData.anim;
    if (model.userData.celebrate > 0) { model.userData.celebrate -= dt; an.cheer += (1 - an.cheer) * Math.min(1, dt * 8); }
    else if (an.cheer > 0) an.cheer = Math.max(0, an.cheer - dt * 4);
    animateCharacter(model, dt, speed);
  }

  orbit(cam, target, dt, clamp, minDist = 4, maxDist = 16) {
    const ev = this.input.consume();
    if (!this.ui.isModalOpen()) {
      cam.yaw -= ev.look.dx * 0.005;
      cam.pitch = THREE.MathUtils.clamp(cam.pitch + ev.look.dy * 0.004, cam.minPitch ?? 0.12, 1.2);
      cam.targetDist = THREE.MathUtils.clamp((cam.targetDist ?? cam.dist) + ev.zoom, minDist, maxDist);
    }
    cam.dist += ((cam.targetDist ?? cam.dist) - cam.dist) * Math.min(1, dt * 8);
    // 体験が成功して飛びはねて喜んでいるところをアップで
    const me = this.mode === 'interior' && this.interior ? this.interior.player : this.player;
    if (me && me.userData.celebrate > 0 && !this.ui.isModalOpen()) {
      const fx = Math.sin(me.rotation.y), fz = Math.cos(me.rotation.y);
      const lk = new THREE.Vector3(target.x, target.y + 0.95, target.z);
      const dir = new THREE.Vector3(fx * 2.4 + fz * 0.6, 0.25, fz * 2.4 - fx * 0.6);
      const far = lk.clone().add(dir);
      const lim = this.mode === 'interior' ? this.roomClamp(lk, far) : this.world.cameraClamp(lk, far);
      const dl = dir.length(); const want = lk.clone().addScaledVector(dir.normalize(), Math.max(0.9, Math.min(dl, lim - 0.3)));
      if (!this.camPos) this.camPos = this.camera.position.clone();
      this.camPos.lerp(want, Math.min(1, dt * 6));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(target.x, target.y + 0.95, target.z);
      return ev;
    }
    // 朝ご飯や着がえのときは、お膳や衣桁を近くから写す
    if (this.focusPoint && this.ui.isModalOpen()) {
      const f = this.focusPoint;
      let dx = target.x - f.x, dz = target.z - f.z;
      const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      const want = new THREE.Vector3(f.x + dx * 1.5 - dz * 0.5, f.y + 1.55, f.z + dz * 1.5 + dx * 0.5);
      if (!this.camPos) this.camPos = this.camera.position.clone();
      this.camPos.lerp(want, Math.min(1, dt * 5));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(f.x, f.y - 0.4, f.z);
      return ev;
    }
    if (this.focusPoint && !this.ui.isModalOpen()) this.focusPoint = null;
    // 話している間は、2人の顔が両方見えるように横から写す（向かい合い、少しカメラの方を向く）
    if (this.talkTarget && this.ui.isModalOpen()) {
      const tp = this.talkTarget.position;
      const sc = this.talkTarget.userData.scale || 1;
      let ux = tp.x - target.x, uz = tp.z - target.z;
      const L = Math.hypot(ux, uz) || 1;
      ux /= L; uz /= L;
      const mx = (tp.x + target.x) / 2, mz = (tp.z + target.z) / 2, my = (tp.y + target.y) / 2;
      let px = -uz, pz = ux;
      if (this.talkSide === undefined) {
        const c = this.camPos || this.camera.position;
        this.talkSide = Math.sign((c.x - mx) * px + (c.z - mz) * pz) || 1;
      }
      px *= this.talkSide; pz *= this.talkSide;
      const cd = Math.max(2.6, L * 1.25 + 1.4);
      const want = new THREE.Vector3(mx + px * cd - ux * 0.25, my + 1.25 * sc, mz + pz * cd - uz * 0.25);
      if (!this.camPos) this.camPos = this.camera.position.clone();
      this.camPos.lerp(want, Math.min(1, dt * 5));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(mx, my + 0.95 * sc, mz);
      // 向かい合いながら、少しカメラの方を向く
      const cheat = this.fp.active ? 0 : 0.6;   // キャラクター目線では、まっすぐ自分のほうを向く
      const face = (fx, fz) => Math.atan2(fx * Math.cos(cheat) + px * Math.sin(cheat), fz * Math.cos(cheat) + pz * Math.sin(cheat));
      if (this.talkSelf) this.talkSelf.rotation.y = lerpAngle(this.talkSelf.rotation.y, face(ux, uz), Math.min(1, dt * 8));
      if (this.talkNpc) this.talkNpc.talkFacing = face(-ux, -uz);
      return ev;
    }
    this.talkSide = undefined;
    if (this.talkNpc) { this.talkNpc.talkFacing = null; this.talkNpc = null; }
    if (this.talkTarget && !this.ui.isModalOpen()) { this.talkTarget = null; }
    // 建物に入っていくときは、カメラはその場に止めて、人物が扉の中へ歩いていくのを見せる
    if (this.entering && this.mode === 'world' && this.camPos) {
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(target.x, target.y + 1.1, target.z);
      return ev;
    }
    const look = new THREE.Vector3(target.x, target.y + 1.3 + (cam.lookY || 0), target.z);
    if (cam.side) look.add(new THREE.Vector3(Math.cos(cam.yaw) * cam.side, 0, -Math.sin(cam.yaw) * cam.side));
    const off = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    let dist = cam.dist;
    if (clamp) dist = Math.min(dist, clamp(look, look.clone().addScaledVector(off, cam.dist)) - 0.4);
    dist = Math.max(cam.minDist ?? 1.6, dist);
    const want = look.clone().addScaledVector(off, dist);
    if (!this.camPos) this.camPos = want.clone();
    const pb = this.interior && this.interior.pullBack > 0;
    if (pb) this.interior.pullBack -= dt;
    this.camPos.lerp(want, Math.min(1, dt * (pb ? 1.6 : 10)));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(look);
    return ev;
  }

  // 仕事の動作：道具を持ち、カメラを寄せて数秒その動作をする
  // 正殿に並んだ、朝議の官僚たち（王のときだけ）
  courtRanks() { const s = this.mode === 'interior' && this.interior.room.userData.sets; return (s && s.court) || null; }
  activePlayer() { return this.mode === 'interior' && this.interior ? this.interior.player : this.player; }
  startAction(act, face, done, then = null) {
    const pl = this.activePlayer();
    const SC = this.scene;
    const extras = [];
    pl.visible = true;     // カメラが近くて隠れていても、仕事のあいだは見せる
    // 持っている本は、仕事のあいだはしまう
    pl.traverse((o) => { if (o.userData.isBook) { o.visible = false; o.userData.hiddenForAction = true; } });
    if (face) pl.rotation.y = Math.atan2(face[0] - pl.position.x, face[1] - pl.position.z);
    const props = [];
    const { arms, body } = pl.userData;
    const M = modelOf(pl), scenes = M && M.acts[act], scene = scenes ? scenes[0] : null;
    const hand = (arm, obj, x = 0, y = -0.27, z = 0.05) => { obj.position.set(x, y, z); (arm.userData.fore || arm).add(obj); props.push(obj); };
    const wood = mat(0x8a6448), dark = mat(0x5a4a42);
    if (scene) {
      // 王女・両班男性の動作：外では、むしろを敷いて座る
      const floorY = pl.position.y;
      // 本を読むときは、壁ではなく庭のほうを向く（顔が見えるように）
      if (act === 'read' && this.mode === 'world') pl.rotation.y += Math.PI;
      // 祭壇やむしろが場面に入っているとき、立ったままのときは敷かない
      let rugOn = () => {};
      if (this.mode === 'world' && scene !== 'rite' && !isMan(pl)) rugOn = () => {
        const far = ['guest', 'report'].includes(scenes[part]) ? 1.0 : 0;   // 向かいに人が座るときは、長いむしろ
        const rug = mesh(roundBox(1.5 + far * 0.3, 0.03, 1.9 + far, 0.01), mat(0xd9c48f, { roughness: 0.95 }));
        const edge = mesh(roundBox(1.62 + far * 0.3, 0.02, 2.02 + far, 0.01), mat(0x8c2f35, { roughness: 0.9 }));
        const rg = new THREE.Group();
        rg.add(rug, edge);
        rg.position.set(pl.position.x + Math.sin(pl.rotation.y) * (0.3 + far * 0.4), floorY + 0.05, pl.position.z + Math.cos(pl.rotation.y) * (0.3 + far * 0.4));
        rg.rotation.y = pl.rotation.y;
        SC.add(rg); props.push(rg);
        pl.position.y = floorY + 0.065;
      };
      // 続けて行う場面があるときの、いまの順番と、次の場面の始まる時刻
      let part = 0, until = M.length(scene), walk = null;
      // 置いてある道具は、場面のあいだ、動く道具（同じ所にある）と入れかえる
      const allSets = (this.mode === 'interior' ? this.interior.room.userData.sets : (this.manSets || {})[this.role]) || {};
      const showSet = (n, on) => { if (allSets[n] && !allSets[n].userData.stay) allSets[n].visible = on; };
      if (scene !== 'land') rugOn();
      M.start(pl, scene);
      if ((pl.userData.commonerF || pl.userData.commonerM) && this.mode === 'interior') this.houseWork(scene, extras);
      const dow = act === 'munan' && !isMan(pl) && this.interior && this.interior.b.host === 'dowager' ? this.interior.host : null;
      let nod = false;
      const aside = (scene === 'court' || (scene === 'doc' && isMan(pl) && M === THE_KING)) && this.interior ? this.interior.host.model : null;   // 朝議のあいだは、臣下の列だけにする
      if (aside) aside.visible = false;
      // 朝議：品階の順に並んだ官僚が、玉座の王にそろって礼をする
      const ranks = scene === 'court' && this.mode === 'interior' ? this.courtRanks() : null;
      if (ranks) {
        this.putOut(ranks, true);
        pl.userData.company = ranks.userData.officials.filter((o) => o.userData.row === 1).map((o) => o.userData.headNode);
        let n = 0;
        extras.push({ obj: { parent: null }, tick: (t) => {
          if (n < BOWS.length && t > BOWS[n]) { n++; ranksBow(ranks); }
          if (t > COURT_TURN && this.action) this.action.cam = COURT_CAM;      // とちゅうから、官僚たちの顔が見えるほうへ回る
        } });
      }
      extras.push({ obj: { parent: null }, tick: (t) => {
        // 次の場面の場所まで歩く
        if (walk) {
          let d = (t - walk.t0) * walk.v, i = 0;
          while (i < walk.seg.length - 1 && d > walk.seg[i]) d -= walk.seg[i++];
          const k = Math.min(1, d / walk.seg[i]), p = walk.pts[i], q = walk.pts[i + 1], end = i === walk.seg.length - 1 && k > 0.8;
          pl.position.x = p[0] + (q[0] - p[0]) * k; pl.position.z = p[1] + (q[1] - p[1]) * k;
          pl.rotation.y = lerpAngle(pl.rotation.y, end ? walk.yaw : Math.atan2(q[0] - p[0], q[1] - p[1]), end ? 0.25 : 0.15);
          this.action.walk = 0.9;
          if (t < until) return;
          pl.rotation.y = walk.yaw; walk = null; this.action.walk = 0;
          showSet(scenes[part], false); this.action.cam = then.inCam;
          M.start(pl, scenes[part]); until += M.length(scenes[part]);
        } else if (then && then.inAt && t >= until && part === 0) {
          part = 1; M.stop(pl); showSet(scenes[0], true);
          walk = { t0: t, v: WALK_V, pts: [[pl.position.x, pl.position.z], ...(then.via || []), then.inAt], yaw: Math.atan2(then.inFace[0] - then.inAt[0], then.inFace[1] - then.inAt[1]) };
          walk.seg = walk.pts.slice(1).map((q, i) => Math.hypot(q[0] - walk.pts[i][0], q[1] - walk.pts[i][1]));
          until += walk.seg.reduce((a, b) => a + b, 0) / WALK_V;
        } else if (t >= until && part < scenes.length - 1) { part++; if (scenes[part - 1] === 'land') rugOn(); M.start(pl, scenes[part]); until += M.length(scenes[part]); }
        if (!dow) return;
        dow.talking = true;
        dow.facing = Math.atan2(pl.position.x - dow.model.position.x, pl.position.z - dow.model.position.z);
        dow.model.userData.anim.talk = t > 6.0 ? 1 : 0;
        if (t > 6.0 && !nod) { nod = true; startEmote(dow.model, 'bow'); }
      }, end: () => { M.stop(pl); pl.position.y = floorY; for (const n of scenes) showSet(n, true); if (aside) aside.visible = true; if (dow) { dow.talking = false; dow.model.userData.anim.talk = 0; } } });
    } else if (act === 'read') {
      const book = new THREE.Group();
      for (const sd of [-1, 1]) { const pg = mesh(roundBox(0.22, 0.02, 0.3, 0.01), mat(0xfffaf0)); pg.position.x = sd * 0.11; pg.rotation.z = -sd * 0.18; book.add(pg); const cv = mesh(roundBox(0.23, 0.012, 0.31, 0.005), mat(0xc8b08a)); cv.position.set(sd * 0.11, -0.016, 0); cv.rotation.z = -sd * 0.18; book.add(cv); }
      for (let r = 0; r < 4; r++) for (const sd of [-1, 1]) { const ln = mesh(roundBox(0.012, 0.005, 0.2, 0.002), mat(0x2a2522)); ln.position.set(sd * (0.05 + r * 0.035), 0.017, 0); book.add(ln); }
      book.position.set(0, 0.6, 0.44); book.rotation.x = -0.55; body.add(book); props.push(book);
    } else if (act === 'hoe') {
      const hoe = new THREE.Group();
      const h = mesh(cylinder(0.025, 0.025, 1.3, 8), wood); h.position.y = -0.35; hoe.add(h);
      const blade = mesh(roundBox(0.22, 0.04, 0.18, 0.01), dark); blade.position.set(0, -1.0, 0.1); hoe.add(blade);
      hoe.rotation.x = 0.4; hand(arms[1], hoe);
      // くわが土に当たるたびに、土が飛ぶ
      const clods = [];
      for (let i = 0; i < 8; i++) { const c = mesh(sphere(0.035, 6, 5), mat(0x7a5236)); c.visible = false; SC.add(c); clods.push(c); }
      extras.push({ obj: { parent: { remove: () => clods.forEach((c) => c.parent && c.parent.remove(c)) } }, tick: (t) => {
        const ph = (t * 3.2 / (Math.PI * 2)) % 1;
        clods.forEach((c, i) => {
          const u = (ph + i * 0.03) % 1;
          c.visible = u < 0.35;
          const bx = pl.position.x + fxv * 0.9, bz = pl.position.z + fzv * 0.9;
          c.position.set(bx + Math.cos(i * 0.8) * u * 0.6, 0.05 + Math.sin(u / 0.35 * Math.PI) * 0.35 * (0.6 + (i % 3) * 0.2), bz + Math.sin(i * 0.8) * u * 0.6);
        });
      } });
    } else if (act === 'eat') {
      // 田畑の昼ごはんは白いおにぎり。宮中では箸でご飯
      const ep = attachEating(pl, this.cls === 'commoner' ? { kind: 'riceball', bowl: false } : { kind: 'chopsticks', bowlColor: 0xd7b25a });
      props.push({ parent: { remove: () => ep.dispose() } });
    } else if (act === 'hold' || act === 'offer' || act === 'pulse') {
      const it = act === 'hold' ? mesh(roundBox(0.28, 0.2, 0.02, 0.01), mat(0xfffaf0)) : mesh(smoothLathe([[0.001, 0], [0.16, 0], [0.22, 0.1], [0.23, 0.12], [0.001, 0.04]], 20, 6, 'ebask'), mat(0xc8a46e));
      if (act !== 'pulse') { it.position.set(0, 0.82, 0.38); it.rotation.x = act === 'hold' ? -0.6 : 0; body.add(it); props.push(it); }
    } else if (act === 'weave') {
      const sandal = mesh(roundBox(0.14, 0.04, 0.3, 0.03), mat(0xd9c79a)); sandal.position.set(0, 0.6, 0.35); body.add(sandal); props.push(sandal);
    } else if (act === 'crouch') {
      if (this.cls === 'commoner') { const fire = mesh(new THREE.ConeGeometry(0.12, 0.3, 10), mat(0xf6a96b, { emissive: 0xf08a3c, emissiveIntensity: 1.2 })); fire.position.set(0, 0.2, 0.7); body.add(fire); props.push(fire); }
    }
    // 手伝いの人や、動く道具（その動作で何をしているかがわかるように）
    const fxv = Math.sin(pl.rotation.y), fzv = Math.cos(pl.rotation.y);
    if (scene && isMan(pl)) {
      // 置いてある道具は、場面のあいだ、動く道具（同じ所にある）と入れかわる
      const set = (this.mode === 'interior' ? this.interior.room.userData.sets || {} : (this.manSets || {})[this.role] || {})[scene];
      if (set && !set.userData.stay) {
        pl.position.y = set.position.y;
        set.visible = false;
        extras.push({ obj: { parent: null }, end: () => { set.visible = true; } });
      }
    }
    if (act === 'direct') {
      // 안채で使用人に指図する：使用人がおじぎをして、かごを運んでいく
      const sv = buildCharacter(NPC_LOOKS.villager);
      sv.position.set(pl.position.x + fxv * 1.5, 0, pl.position.z + fzv * 1.5);
      sv.rotation.y = pl.rotation.y + Math.PI;
      const bk = mesh(smoothLathe([[0.001, 0], [0.2, 0], [0.26, 0.14], [0.27, 0.16], [0.001, 0.05]], 20, 6, 'sbask'), mat(0xc8a46e));
      bk.position.set(0, 1.5, 0); sv.add(bk);
      SC.add(sv);
      if (sv.userData.head) { sv.updateWorldMatrix(true, true); sv.userData.head.attach(bk); }   // おじぎのとき、かごだけ宙に残らないように
      const T = scene ? 2.9 : 1.1;     // 指図を聞いてから、おじぎをして行く時刻
      extras.push({ obj: sv, tick: (t) => {
        const a = sv.userData.anim;
        if (t < T) { a.bow = Math.sin(Math.min(1, Math.max(0, (t - T + 1.1) / 1.1)) * Math.PI) * 0.35; animateCharacter(sv, 0.016, 0); }
        else { a.bow = 0; sv.rotation.y = pl.rotation.y + Math.PI / 2; sv.position.x += Math.cos(pl.rotation.y) * 0.035; sv.position.z -= Math.sin(pl.rotation.y) * 0.035; animateCharacter(sv, 0.016, 0.8); }
      } });
    } else if (scene && isMan(pl)) {
      // 場面の道具だけを使う
    } else if (act === 'jar' && face) {
      // 甕のふたを持ち上げて、横に置く
      const lid = mesh(smoothLathe([[0.001, 0.08], [0.06, 0.08], [0.07, 0.05], [0.24, 0.03], [0.28, 0], [0.26, -0.01], [0.001, 0.02]], 24, 6, 'jlid2'), mat(0x8a5a3a, { roughness: 0.4 }));
      const top = 0.76;
      lid.position.set(face[0], top, face[1]);
      SC.add(lid);
      extras.push({ obj: lid, tick: (t) => {
        const k = Math.min(1, Math.max(0, (t - 0.6) / 1.2));
        // ふたを両手で持ち上げて、胸の前まで持ってくる
        const hx = pl.position.x + Math.sin(pl.rotation.y) * 0.5, hz = pl.position.z + Math.cos(pl.rotation.y) * 0.5;
        lid.position.set(face[0] + (hx - face[0]) * k, top + 0.03 + (0.95 - top) * k + Math.sin(k * Math.PI) * 0.2, face[1] + (hz - face[1]) * k);
        lid.rotation.x = k * 0.5;
      } });
      const glow = mesh(new THREE.CircleGeometry(0.17, 20), mat(0x3a2418, { roughness: 0.15 }), { cast: false });
      glow.rotation.x = -Math.PI / 2; glow.position.set(face[0], top - 0.02, face[1]); SC.add(glow); extras.push({ obj: glow });
    } else if (act === 'keunjeol' || act === 'munan') {
      // 祖先（位牌）や目上の人へのクンジョル：手をそろえ、ひざをつき、両手を床について深く頭を下げ、起き上がって座る
      const A = pl.userData.anim;
      const full = act === 'keunjeol';
      const dow = act === 'munan' && this.interior && this.interior.b.host === 'dowager' ? this.interior.host : null;
      extras.push({ obj: { parent: null }, tick: (t) => {
        const sm = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
        const hands = sm(0.6, 1.8) * (1 - sm(4.2, 5.4)) + sm(8.0, 9.2) * 0.0;
        const lean = sm(1.8, 2.8);
        const kneel = full ? sm(2.8, 4.4) : 0;
        const floor = full ? sm(4.2, 5.8) * (1 - sm(7.8, 9.2)) : sm(2.6, 3.6) * (1 - sm(5.0, 6.0));
        A.kneel = kneel;
        A.bodyX = 0.3 * lean * (1 - floor) + (full ? 1.15 : 0.75) * floor - 0.25 * (full ? sm(7.8, 9.2) : 0) * 0;
        if (full && t > 9.2) A.bodyX = 0.05;
        A.headX = 0.15 * lean + 0.35 * floor;
        const fx = Math.sin(pl.rotation.y), fz = Math.cos(pl.rotation.y), sx = Math.cos(pl.rotation.y), sz = -Math.sin(pl.rotation.y);
        const P = (f, sd, y) => new THREE.Vector3(pl.position.x + fx * f + sx * sd, pl.position.y + y, pl.position.z + fz * f + sz * sd);
        const s0 = pl.userData.scale || 1;
        let L = null, R = null;
        if (floor > 0.05 && full) { L = P(0.42 + 0.1 * floor, -0.1, 0.04); R = P(0.42 + 0.1 * floor, 0.1, 0.04); }
        else if (hands > 0.05 || (full && t > 9.2)) { const y = full && t > 9.2 ? 0.25 : 0.72 * s0 - 0.3 * kneel; L = P(0.26, -0.02, y); R = P(0.26, 0.02, y + 0.02); }
        pl.userData.ik = L ? { L, R, reach: 0.25 } : null;
        if (dow) { dow.talking = true; dow.facing = Math.atan2(pl.position.x - dow.model.position.x, pl.position.z - dow.model.position.z); dow.model.userData.anim.talk = t > 6.0 ? 1 : 0; if (t > 6.0 && t < 6.05) startEmote(dow.model, 'bow'); }
      }, end: () => { const A2 = pl.userData.anim; A2.kneel = 0; delete A2.bodyX; delete A2.headX; pl.userData.ik = null; if (dow) { dow.talking = false; dow.model.userData.anim.talk = 0; } } });
    } else if (act === 'report') {
      // 品階の順に並んだ官僚の前へ、位の高い官僚が歩いてきて、おじぎをし、報告する。王はうなずきながら聞く
      const of = buildOfficial('red', 'civil', 2);
      const sx0 = pl.position.x + fxv * 5, sz0 = pl.position.z + fzv * 5;
      of.position.set(sx0, pl.position.y, sz0); SC.add(of);
      extras.push({ obj: of, tick: (t) => {
        const k = Math.min(1, t / 1.8);
        of.position.set(sx0 + (pl.position.x + fxv * 2 - sx0) * k, pl.position.y, sz0 + (pl.position.z + fzv * 2 - sz0) * k);
        of.rotation.y = Math.atan2(pl.position.x - of.position.x, pl.position.z - of.position.z);
        if (t > 1.8 && !of.userData.bowed) { of.userData.bowed = true; of.userData.servantModel.react(of, 'bow'); }
        of.userData.anim.talk = t > 4.6 && t < 7.6 ? 1 : 0;
        pl.userData.anim.talk = t > 7.6 ? 1 : 0;
        pl.userData.anim.headX = t > 4.6 && t < 7.6 ? Math.max(0, Math.sin(t * 4)) * 0.2 : 0;
        animateCharacter(of, 0.016, t < 1.8 ? 0.8 : 0);
      }, end: () => { delete pl.userData.anim.headX; pl.userData.anim.talk = 0; } });
    } else if (act === 'herbs') {
      // ざるの上の薬草を、少しずつ持ち上げて裏返し、広げて干す
      const tray = new THREE.Vector3(face[0], 0.74, face[1]);
      const pieces = [];
      for (let i = 0; i < 5; i++) {
        const pc = new THREE.Group();
        const lf = mesh(sphere(0.08, 10, 6), mat(0x6f8a4a, { roughness: 0.9 })); lf.scale.set(1, 0.22, 0.55); pc.add(lf);
        const back = mesh(sphere(0.078, 10, 6), mat(0xa9b878, { roughness: 0.9 })); back.scale.set(1, 0.18, 0.52); back.position.y = -0.008; pc.add(back);
        const a = i * 1.25;
        pc.userData.home = new THREE.Vector3(tray.x + Math.cos(a) * 0.28, tray.y, tray.z + Math.sin(a) * 0.22);
        pc.position.copy(pc.userData.home); pc.rotation.y = a;
        SC.add(pc); pieces.push(pc);
        extras.push({ obj: pc });
      }
      const A = pl.userData.anim;
      extras.push({ obj: { parent: null }, tick: (t) => {
        const sm = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
        const lean = sm(0.2, 1.0) * (1 - sm(8.2, 9.0));
        A.bodyX = 0.42 * lean; A.headX = 0.5 * lean;
        const i = Math.floor((t - 1.0) / 1.4);
        let L = null, R = null;
        if (t > 1.0 && i < 3) {
          const pc = pieces[i], u = ((t - 1.0) % 1.4) / 1.4;
          const lift = Math.sin(Math.min(1, u / 0.85) * Math.PI) * 0.12;
          const flip = Math.min(1, Math.max(0, (u - 0.2) / 0.5));
          // 少し横へずらして、重ならないように広げる
          const dest = pc.userData.home.clone().add(new THREE.Vector3(Math.cos(i * 2) * 0.06, 0, Math.sin(i * 2) * 0.06));
          pc.position.lerpVectors(pc.userData.home, dest, Math.min(1, u / 0.85)); pc.position.y = tray.y + lift;
          pc.rotation.z = Math.PI * (flip * flip * (3 - 2 * flip));
          if (u >= 0.85) { pc.userData.home.copy(dest); }
          L = pc.position.clone().add(new THREE.Vector3(-0.06, 0.04, 0)); R = pc.position.clone().add(new THREE.Vector3(0.06, 0.04, 0));
          A.headX = 0.5 * lean + Math.sin(t * 2) * 0.05;
        }
        pl.userData.ik = L ? { L, R, reach: 0.25 } : null;
      }, end: () => { delete A.bodyX; delete A.headX; pl.userData.ik = null; } });
    } else if (act === 'pulse' && this.mode === 'interior') {
      // 脈診：患者は座って手首を出し、医官は手首を支えて、3本の指を手首の内側に軽く当てる
      const pt = buildCharacter(NPC_LOOKS.villager);
      pt.position.set(face[0], 0, face[1]); pt.rotation.y = Math.atan2(pl.position.x - face[0], pl.position.z - face[1]);
      SC.add(pt);
      const mid = new THREE.Vector3((pl.position.x + face[0]) / 2, 0.5, (pl.position.z + face[1]) / 2);
      const fingers = new THREE.Group();
      for (let i = -1; i <= 1; i++) { const f = mesh(new THREE.CapsuleGeometry(0.014, 0.06, 4, 6), pl.userData.head.children[0].material); f.position.set(i * 0.03, -0.05, 0.03); f.rotation.x = 0.6; fingers.add(f); }
      fingers.position.set(0, -0.23, 0); pl.userData.arms[1].userData.fore.add(fingers);
      props.push(fingers);
      const A = pl.userData.anim, B = pt.userData.anim;
      extras.push({ obj: pt, tick: (t) => {
        const sm = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
        A.kneel = sm(0, 0.8); B.kneel = 1;
        const reach = sm(0.8, 2.0) * (1 - sm(7.2, 8.4));
        A.bodyX = 0.28 * reach; A.headX = 0.45 * reach;
        const breathe = Math.sin(t * 1.6) * 0.004;
        const wrist = mid.clone(); wrist.y = 0.5 + breathe;
        // 患者は手首を前に出したまま
        pt.userData.ik = { R: wrist.clone().add(new THREE.Vector3(0, -0.02, 0)), reach: 0.25 };
        const adj = t > 2.0 && t < 3.0 ? Math.sin(t * 9) * 0.012 : 0;
        if (reach > 0.05) pl.userData.ik = { L: wrist.clone().add(new THREE.Vector3(0, -0.07, 0)), R: wrist.clone().add(new THREE.Vector3(adj, 0.09, 0)), reach: 0.25 };
        else pl.userData.ik = null;
        animateCharacter(pt, 0.016, 0);
      }, end: () => { delete A.bodyX; delete A.headX; A.kneel = 0; pl.userData.ik = null; } });
    } else if (act === 'goods') {
      // 外国から来た品物（青い磁器のつぼ）を手に取り、目の高さで回して見て、触って確かめ、元にもどしてから値段をたずねる
      const item = mesh(smoothLathe([[0.001, 0], [0.06, 0], [0.09, 0.08], [0.05, 0.16], [0.045, 0.2], [0.001, 0.2]], 20, 10, 'impjar'), mat(0xe8eef6, { roughness: 0.2 }));
      const band = mesh(cylinder(0.088, 0.088, 0.03, 20), mat(0x3a5aa0)); band.position.y = 0.08; item.add(band);
      const home = new THREE.Vector3(face[0] + 0.3, 0.62, face[1] + 0.35);
      item.position.copy(home); SC.add(item); extras.push({ obj: item });
      const A = pl.userData.anim;
      const seller = this.npcs.find((n) => n.def.seller && Math.abs(n.def.x - face[0]) < 0.1 && n.def.z < 20);
      extras.push({ obj: { parent: null }, tick: (t) => {
        const sm = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
        const fx = Math.sin(pl.rotation.y), fz = Math.cos(pl.rotation.y);
        const eye = new THREE.Vector3(pl.position.x + fx * 0.38, 1.05, pl.position.z + fz * 0.38);
        const up = sm(1.6, 2.6) * (1 - sm(5.0, 6.0));
        const reachI = sm(1.0, 1.6);
        if (t < 1.6) item.position.copy(home);
        else item.position.lerpVectors(home, eye, up);
        item.rotation.y = up > 0.9 ? Math.sin(t * 1.8) * 1.2 : 0;
        A.headX = t < 1.6 ? 0.35 : up > 0.5 ? 0.05 + Math.sin(t * 1.8) * 0.05 : 0.2;
        const handAt = item.position.clone().add(new THREE.Vector3(0, -0.02, 0));
        let L = null, R = null;
        if (reachI > 0.05 && t < 6.2) R = t < 1.6 ? pl.position.clone().lerp(handAt, reachI).setY(0.7 + (handAt.y - 0.7) * reachI) : handAt;
        if (t > 3.2 && t < 4.8) L = item.position.clone().add(new THREE.Vector3(Math.sin(t * 6) * 0.03, 0.1, 0));
        // 値段をたずねる（手のひらを上に）
        if (t > 6.4 && t < 8.0) R = new THREE.Vector3(pl.position.x + fx * 0.35 + Math.cos(pl.rotation.y) * 0.15, 0.78 + Math.sin(t * 5) * 0.03, pl.position.z + fz * 0.35 - Math.sin(pl.rotation.y) * 0.15);
        pl.userData.ik = L || R ? { L, R, reach: 0.25 } : null;
        A.talk = t > 6.4 && t < 7.6 ? 1 : 0;
        if (t > 8.6 && t < 9.6) A.headX = Math.max(0, Math.sin((t - 8.6) * 9)) * 0.25; // うなずく
        if (t > 9.6) A.headX = 0.15 + Math.sin(t * 2) * 0.15; // 品物と商人を見くらべる
        if (seller) { seller.model.userData.anim.talk = t > 7.6 && t < 8.8 ? 1 : 0; if (t > 7.6 && t < 7.65) startEmote(seller.model, 'wave'); }
      }, end: () => { delete A.headX; A.talk = 0; pl.userData.ik = null; if (seller) seller.model.userData.anim.talk = 0; } });
    } else if (act === 'fire' && this.mode === 'interior') {
      // かまどに火をおこす：しゃがんで薪を取り、焚き口から差し込み、火が大きくなるのを見守る
      const fires = this.interior.room.userData.stoveFires || [];
      const fire = fires[1] || fires[0];
      const mouth = new THREE.Vector3(face[0], 0.26, face[1] + 0.05);
      if (fire) fire.scale.setScalar(0.15);
      const basket = new THREE.Group();
      const bk = mesh(smoothLathe([[0.001, 0], [0.18, 0], [0.22, 0.18], [0.23, 0.2], [0.001, 0.05]], 20, 6, 'logbask'), mat(0xc8a46e)); basket.add(bk);
      for (let i = 0; i < 5; i++) { const lg = mesh(cylinder(0.025, 0.025, 0.4, 8), mat(0x8a6448)); lg.position.set(-0.06 + (i % 3) * 0.05, 0.25, (i > 2 ? 0.05 : -0.03)); lg.rotation.z = 0.15 * (i - 2); basket.add(lg); }
      const sxv = Math.cos(pl.rotation.y), szv = -Math.sin(pl.rotation.y);
      basket.position.set(pl.position.x - sxv * 0.6 + fxv * 0.15, 0, pl.position.z - szv * 0.6 + fzv * 0.15);
      SC.add(basket); extras.push({ obj: basket });
      const logs = [0, 1].map((i) => { const lg = mesh(cylinder(i ? 0.015 : 0.03, i ? 0.015 : 0.03, i ? 0.3 : 0.42, 8), mat(0x8a6448)); lg.visible = false; SC.add(lg); extras.push({ obj: lg }); return lg; });
      const sparks = [], smoke = [];
      for (let i = 0; i < 10; i++) { const sp = mesh(sphere(0.012, 5, 4), new THREE.MeshBasicMaterial({ color: 0xff7a3a })); sp.visible = false; SC.add(sp); sparks.push(sp); extras.push({ obj: sp }); }
      for (let i = 0; i < 5; i++) { const sm2 = mesh(sphere(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xdedad2, transparent: true, opacity: 0.0, depthWrite: false })); SC.add(sm2); smoke.push(sm2); extras.push({ obj: sm2 }); }
      const glow = new THREE.PointLight(0xff9a40, 0, 5, 1.6); glow.position.copy(mouth).add(new THREE.Vector3(0, 0.1, 0.3)); SC.add(glow); extras.push({ obj: glow });
      const A = pl.userData.anim;
      const rHand = () => { const v = new THREE.Vector3(); pl.userData.arms[1].userData.fore.localToWorld(v.set(0, -0.25, 0.03)); return v; };
      extras.push({ obj: { parent: null }, tick: (t) => {
        const sm = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
        A.kneel = 0.75 * sm(0, 0.9); A.bodyX = 0.35 * sm(0, 0.9) - 0.25 * sm(8.2, 9.0); A.headX = 0.35 * sm(0, 0.9);
        const take = (lg, t0) => {
          const grab = basket.position.clone().add(new THREE.Vector3(0, 0.32, 0));
          if (t < t0) return null;
          if (t < t0 + 0.7) { const k = sm(t0, t0 + 0.7); return pl.position.clone().setY(0.6).lerp(grab, k); }
          lg.visible = true;
          const k = sm(t0 + 0.7, t0 + 1.9);
          const tgt = grab.clone().lerp(mouth.clone().add(new THREE.Vector3(0, 0.03, 0.12)), k);
          if (t < t0 + 2.1) { const h = rHand(); lg.position.copy(h); lg.rotation.set(Math.PI / 2 * k, pl.rotation.y, 0); }
          else if (!lg.userData.placed) { lg.userData.placed = true; lg.position.copy(mouth).add(new THREE.Vector3(0, -0.03, -0.12)); lg.rotation.set(Math.PI / 2, 0, 0); }
          return t < t0 + 2.3 ? tgt : null;
        };
        let R = take(logs[0], 1.0) || take(logs[1], 3.6);
        let L = t > 1.6 && t < 2.6 ? mouth.clone().add(new THREE.Vector3(-0.14, 0.12, 0.12)) : null;
        if (t > 7.0 && t < 8.0) R = mouth.clone().add(new THREE.Vector3(Math.sin(t * 6) * 0.04, 0.02, 0.14)); // 薪の位置を直す
        pl.userData.ik = R || L ? { L, R, reach: 0.25 } : null;
        // 火：差し込んだあとで少しずつ大きくなる
        const grow = sm(3.0, 7.0);
        if (fire) { fire.scale.set(0.15 + grow, 0.15 + grow * (1 + Math.sin(t * 14) * 0.15), 0.15 + grow); }
        glow.intensity = 6 * grow * (0.85 + 0.15 * Math.sin(t * 17));
        sparks.forEach((sp, i) => { const u = (t * 0.9 + i * 0.13) % 1; sp.visible = grow > 0.3 && u < 0.6; sp.position.set(mouth.x + Math.sin(i * 3 + t) * 0.08, 0.3 + u * 0.5, mouth.z + 0.05 + u * 0.15); });
        smoke.forEach((sm2, i) => { const u = (t * 0.25 + i * 0.2) % 1; sm2.material.opacity = grow * 0.3 * (1 - u); sm2.scale.setScalar(0.6 + u * 1.6); sm2.position.set(mouth.x + Math.sin(i + t * 0.5) * 0.1, 0.5 + u * 1.6, mouth.z + 0.1); });
      }, end: () => { A.kneel = 0; delete A.bodyX; delete A.headX; pl.userData.ik = null; if (fire) fire.scale.setScalar(1); } });
    } else if (act === 'sell') {
      // 自分の作物を並べ、客に紹介して、品物を渡し、お金を受け取る
      const cu = buildCharacter(NPC_LOOKS.lady);
      const st = new THREE.Vector3(pl.position.x + fxv * 5.5, 0, pl.position.z + fzv * 5.5);
      cu.position.copy(st); SC.add(cu);
      const radish = mesh(new THREE.CapsuleGeometry(0.045, 0.18, 4, 8), mat(0xf6f1e4)); radish.rotation.z = Math.PI / 2; radish.visible = false; SC.add(radish); extras.push({ obj: radish });
      const coin = mesh(cylinder(0.035, 0.035, 0.01, 14), mat(0xc99a3f, { metalness: 0.5 })); coin.visible = false; SC.add(coin); extras.push({ obj: coin });
      const A = pl.userData.anim, C2 = cu.userData.anim;
      const table = new THREE.Vector3(pl.position.x + fxv * 1.45, 0.62, pl.position.z + fzv * 1.45);
      const mid = new THREE.Vector3(pl.position.x + fxv * 1.45, 0.8, pl.position.z + fzv * 1.45);
      const sxv = Math.cos(pl.rotation.y), szv = -Math.sin(pl.rotation.y);
      const hw = (arm, ch) => { const v = new THREE.Vector3(); ch.userData.arms[arm].userData.fore.localToWorld(v.set(0, -0.26, 0.04)); return v; };
      extras.push({ obj: cu, tick: (t) => {
        const sm = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
        let L = null, R = null;
        // ① 品物を両手で並べる
        if (t < 1.6) { const k = Math.sin(t * 4) * 0.25; L = table.clone().add(new THREE.Vector3(-sxv * (0.4 + k), 0.05, -szv * (0.4 + k))); R = table.clone().add(new THREE.Vector3(sxv * (0.3 - k), 0.05, szv * (0.3 - k))); A.headX = 0.35; }
        // ② 客が来る
        const ck = sm(1.2, 3.2);
        cu.position.lerpVectors(st, new THREE.Vector3(pl.position.x + fxv * 2.75, 0, pl.position.z + fzv * 2.75), ck);
        cu.rotation.y = Math.atan2(pl.position.x - cu.position.x, pl.position.z - cu.position.z);
        if (t > 1.6 && t < 3.2) A.headX = 0.05;
        // ③ 紹介：片手で品物を指し、もう片方の手のひらを上に
        if (t > 3.2 && t < 5.0) { R = table.clone().add(new THREE.Vector3(-sxv * 0.6, 0.12, -szv * 0.6)); L = mid.clone().add(new THREE.Vector3(-sxv * 0.25, 0.05 + Math.sin(t * 5) * 0.03, -szv * 0.25)).lerp(pl.position.clone().setY(0.8), 0.5); A.talk = 1; } else A.talk = 0;
        C2.headX = t > 4.6 && t < 6.0 ? 0.35 : 0;
        // ④ 大根を渡す
        if (t > 6.0 && t < 7.6) {
          radish.visible = true;
          const k = sm(6.0, 7.0);
          const from = table.clone().add(new THREE.Vector3(-sxv * 0.95, 0.05, -szv * 0.95));
          radish.position.lerpVectors(from, mid.clone().add(new THREE.Vector3(0, 0.08, 0)), k);
          R = radish.position.clone().add(new THREE.Vector3(0, -0.03, 0));
        }
        let cR = null, cL = null;
        if (t > 6.8 && t < 7.8) cL = mid.clone().add(new THREE.Vector3(0, 0.05, 0));
        if (t >= 7.6) { radish.visible = true; radish.position.copy(hw(0, cu)); }
        // ⑤ お金を受け取る（手のひらを上に）
        if (t > 7.8 && t < 9.2) {
          coin.visible = true;
          const k = sm(7.8, 8.6);
          const from = hw(1, cu); coin.position.lerpVectors(from, mid.clone().add(new THREE.Vector3(0, 0.02, 0)), k);
          cR = mid.clone().add(new THREE.Vector3(0, 0.06, 0)).lerp(cu.position.clone().setY(0.8), 1 - k);
          L = mid.clone().add(new THREE.Vector3(0, -0.02, 0));
        }
        if (t >= 9.2) { coin.position.copy(hw(0, pl)); A.headX = 0.15 + Math.max(0, Math.sin((t - 9.2) * 9)) * 0.2; }
        // ⑥ 客は帰っていく
        if (t > 9.6) { const k2 = sm(9.6, 11); cu.position.lerpVectors(new THREE.Vector3(pl.position.x + fxv * 2.75, 0, pl.position.z + fzv * 2.75), st, k2); cu.rotation.y = Math.atan2(st.x - cu.position.x, st.z - cu.position.z) || cu.rotation.y; }
        pl.userData.ik = L || R ? { L, R, reach: 0.25 } : null;
        cu.userData.ik = cL || cR ? { L: cL, R: cR, reach: 0.25 } : null;
        C2.talk = t > 5.0 && t < 6.0 ? 1 : 0;
        animateCharacter(cu, 0.016, (t > 1.2 && t < 3.2) || t > 9.6 ? 0.8 : 0);
      }, end: () => { delete A.headX; A.talk = 0; pl.userData.ik = null; } });
    } else if (act === 'weave' && this.mode === 'interior') {
      // 機（はた）の前に座り、ひを左右に通して布を織る
      const loom = this.interior.room.userData.loom;
      const sh = loom && loom.userData.shuttle;
      const A = pl.userData.anim;
      extras.push({ obj: { parent: null }, tick: (t) => {
        A.kneel = Math.min(1, t * 1.5); A.bodyX = 0.15; A.headX = 0.3;
        const u = Math.sin(t * 2.2);
        if (sh) sh.position.x = u * 0.4;
        const base = sh ? sh.getWorldPosition(new THREE.Vector3()) : pl.position.clone().setY(0.6);
        pl.userData.ik = { R: u > 0 ? base.clone().add(new THREE.Vector3(0, 0.03, 0)) : null, L: u <= 0 ? base.clone().add(new THREE.Vector3(0, 0.03, 0)) : null, reach: 0.25 };
        if (!pl.userData.ik.R) pl.userData.ik.R = pl.position.clone().add(new THREE.Vector3(0.2, 0.5, 0.35));
        if (!pl.userData.ik.L) pl.userData.ik.L = pl.position.clone().add(new THREE.Vector3(-0.2, 0.5, 0.35));
      }, end: () => { A.kneel = 0; delete A.bodyX; delete A.headX; pl.userData.ik = null; if (sh) sh.position.x = 0; } });
    } else if (act === 'greet') {
      // 客が大門から歩いてきて、たがいにおじぎをし、舎廊채へ案内する
      const gu = buildCharacter(NPC_LOOKS.scholar);
      const sx0 = pl.position.x + fxv * 6, sz0 = pl.position.z + fzv * 6;
      gu.position.set(sx0, 0, sz0); gu.rotation.y = pl.rotation.y + Math.PI;
      SC.add(gu);
      extras.push({ obj: gu, tick: (t) => {
        const k = Math.min(1, t / 1.6);
        gu.position.set(sx0 + (pl.position.x + fxv * 1.3 - sx0) * k, 0, sz0 + (pl.position.z + fzv * 1.3 - sz0) * k);
        if (t > 1.6 && !gu.userData.bowed) { gu.userData.bowed = true; startEmote(gu, 'bow'); startEmote(pl, 'bow'); }
        gu.userData.anim.talk = t > 3.0 && t < 4.6 ? 1 : 0;
        let walk = t < 1.6 ? 0.8 : 0;
        // あいさつのあと、客は舎廊채の石段へ歩いて入っていく
        if (t > 4.8) {
          const door = [-57.1, 11.6];
          const dx = door[0] - gu.position.x, dz = door[1] - gu.position.z, L = Math.hypot(dx, dz);
          if (L > 0.15) { const st = Math.min(L, 0.037); gu.position.x += (dx / L) * st; gu.position.z += (dz / L) * st; gu.rotation.y = Math.atan2(dx, dz); walk = 0.8; }
          else gu.visible = false;
          if (this.world.doors && this.world.doors.yangban) this.world.setDoor('yangban', L < 2.5, 1.5);
        }
        animateCharacter(gu, 0.016, walk);
      } });
    } else if (act === 'inspect') {
      // 小作人が畑を耕しながら、作物の育ち方を話す
      const fm = buildCharacter(NPC_LOOKS.farmer);
      fm.position.set(pl.position.x + fxv * 1.5, 0, pl.position.z + fzv * 1.5); fm.rotation.y = pl.rotation.y + Math.PI;
      SC.add(fm);
      extras.push({ obj: fm, tick: (t) => { const a = fm.userData.anim; if (t < 1.2) { a.pose = 'hoe'; a.talk = 0; } else { a.pose = null; a.talk = 1; if (!fm.userData.bowed) { fm.userData.bowed = true; startEmote(fm, 'bow'); } } pl.userData.anim.talk = t > 2.6 ? 1 : 0; animateCharacter(fm, 0.016, 0); } });
    } else if (act === 'pulse') {
      // 患者が来て、手首を出す。医者は脈をみる
      const pt = buildCharacter(NPC_LOOKS.villager);
      pt.position.set(pl.position.x + fxv * 1.2, 0, pl.position.z + fzv * 1.2);
      pt.rotation.y = pl.rotation.y + Math.PI;
      SC.add(pt);
      extras.push({ obj: pt, tick: (t) => { const a = pt.userData.anim; a.pose = 'offer'; a.talk = t > 1.2 && t < 2.2 ? 1 : 0; animateCharacter(pt, 0.016, 0); } });
    } else if (act === 'grind') {
      // 恵民署：薬研（ヤギョン）で薬草をすりつぶす
      const g = new THREE.Group();
      const trough = mesh(roundBox(0.9, 0.18, 0.22, 0.08), mat(0x5d5650, { metalness: 0.3, roughness: 0.5 })); trough.position.y = 0.09; g.add(trough);
      const groove = mesh(roundBox(0.8, 0.02, 0.08, 0.01), mat(0x6f9a58)); groove.position.y = 0.185; g.add(groove);
      const wheel = new THREE.Group();
      const disc = mesh(cylinder(0.16, 0.16, 0.05, 24), mat(0x7a7268, { metalness: 0.4 })); disc.rotation.x = Math.PI / 2; wheel.add(disc);
      const axle = mesh(cylinder(0.02, 0.02, 0.5, 8), wood); axle.rotation.x = Math.PI / 2; wheel.add(axle);
      wheel.position.y = 0.3; g.add(wheel);
      g.position.set(pl.position.x + fxv * 0.75, 0, pl.position.z + fzv * 0.75);
      g.rotation.y = pl.rotation.y + Math.PI / 2;
      SC.add(g);
      extras.push({ obj: g, tick: (t) => { const w = Math.sin(t * 3.4); wheel.position.x = w * 0.28; disc.rotation.y = 0; wheel.rotation.z = -w * 2; } });
    }
    // 井戸：自分の目線になって、つるべで水をくみ上げる
    let fp = null;
    if (act === 'draw' && face) {
      const g = new THREE.Group();
      const bucket = mesh(cylinder(0.17, 0.13, 0.26, 16), wood);
      const water = mesh(new THREE.CircleGeometry(0.14, 16), mat(0x5e8fa8, { roughness: 0.2 }), { cast: false }); water.rotation.x = -Math.PI / 2; water.position.y = 0.1; bucket.add(water);
      g.add(bucket);
      const rope = mesh(cylinder(0.012, 0.012, 1, 6), mat(0xc8a46e)); g.add(rope);
      g.position.set(face[0], 0, face[1]);
      SC.add(g);
      fp = { g, bucket, rope };
    }
    const DUR = { draw: 3.6, read: 3.2, direct: 3.4, eat: 7.0, greet: 7.2, inspect: 4.2, hoe: 4.0, keunjeol: 11.0, munan: 7.5, report: 9.5, herbs: 9.2, pulse: 9.0, goods: 10.5, fire: 9.0, sell: 11.2, weave: 6.0 };
    // 続けて行う場面の場所が変わるときは、歩く時間も数える
    const path = scene && then && then.inAt ? [[pl.position.x, pl.position.z], ...(then.via || []), then.inAt] : [];
    const walking = path.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - path[i][0], q[1] - path[i][1]), 0) / WALK_V;
    this.action = { act, scene, t: 0, dur: scene ? scenes.reduce((a, n) => a + M.length(n), walking) : DUR[act] || 2.8, props, done, fp, face, extras };
    const NOPOSE = ['bow', 'greet', 'inspect', 'keunjeol', 'munan', 'report', 'herbs', 'pulse', 'goods', 'fire', 'sell', 'weave'];
    pl.userData.anim.pose = scene || NOPOSE.includes(act) ? null : act === 'direct' ? 'point' : act === 'jar' ? 'lift' : act;
    if (act === 'bow') startEmote(pl, 'bow');
  }
  // 庶民の女の子と男の子：家のかまどの火を大きくする、家の機を動かす、わらじ作りの道具を動かす
  houseWork(scene, extras) {
    const u = this.interior.room.userData;
    if (scene === 'fire') {
      const fires = u.stoveFires || [], fire = fires[1];
      extras.push({ obj: { parent: null }, tick: (t) => {
        const k = 0.35 + 0.85 * Math.min(1, t / 5);
        if (fire) fire.scale.set(k * (1 + 0.08 * Math.sin(t * 9)), k * (1.1 + 0.2 * Math.sin(t * 13)), k);
      }, end: () => { if (fire) fire.scale.setScalar(1); } });
    } else if (['loom', 'shoes'].includes(scene) && u[scene]) {
      this.interior.player.position.y = u[scene].position.y;
      u[scene].visible = false;   // 場面のあいだは、動く機・わらじ作りの道具（同じ所にある）と入れかえる
      const pl = this.interior.player, S = modelOf(pl);
      extras.push({ obj: { parent: null }, tick: () => { const c = S.state(pl).scene; u[scene].visible = !c || c.name !== scene; }, end: () => { u[scene].visible = true; } });
    }
  }
  updateAction(dt) {
    const a = this.action, pl = this.activePlayer();
    a.t += dt;
    if (a.act === 'bow' && a.t > 1.5 && a.t - dt <= 1.5) startEmote(pl, 'bow');
    if (a.fp) {
      // つるべが水面から井戸の口まで上がってくる
      const k = Math.min(1, Math.max(0, (a.t - 0.4) / (a.dur - 1.0)));
      const y = 0.35 + k * 0.8 + Math.sin(a.t * 9) * 0.01;
      a.fp.bucket.position.y = y;
      a.fp.rope.scale.y = 1.95 - (y + 0.13); a.fp.rope.position.y = (1.95 + y + 0.13) / 2;
    }
    for (const e of a.extras || []) if (e.tick) e.tick(a.t);
    // カメラとのあいだに住民が入らないように、近くの住民は少しのあいだ隠す
    if (this.mode === 'world') for (const n of this.npcs) { const q = n.model.position; if (n.def.seller && a.act !== 'sell') continue; if (Math.hypot(q.x - pl.position.x, q.z - pl.position.z) < 2.6) { n.hiddenByAction = n.hiddenByAction || n.model.visible; n.model.visible = false; } }
    animateCharacter(pl, dt, a.walk || 0);
    if (a.t >= a.dur) {
      pl.userData.anim.pose = null;
      for (const o of a.props) o.parent && o.parent.remove(o);
      for (const e of a.extras || []) { if (e.end) e.end(); e.obj.parent && e.obj.parent.remove(e.obj); }
      pl.traverse((o) => { if (o.userData.hiddenForAction) { o.visible = true; o.userData.hiddenForAction = false; } });
      if (pl.userData.seated) { pl.userData.seated = false; pl.position.y = 0;
        // 両班男性・中人男性は、机にぶつからないように後ろへ立つ
        if (a.back) pl.position.set(a.back[0], 0, a.back[1]);
        else if (isMan(pl)) { pl.position.x -= Math.sin(pl.rotation.y) * 0.4; pl.position.z -= Math.cos(pl.rotation.y) * 0.4; }
        else pl.position.z += 0.5;
        this.freeSpot(pl.position);
      }
      for (const n of this.npcs) if (n.hiddenByAction) { n.model.visible = true; n.hiddenByAction = false; }
      if (a.fp) a.fp.g.parent && a.fp.g.parent.remove(a.fp.g);
      pl.visible = true;
      this.action = null;
      this.camPos = null;
      a.done && a.done();
    }
  }
  // 部屋の中で、出口まで歩いて行ける場所のうち、いちばん近い所へ動かす（家具と壁のあいだに閉じこめられないように）
  freeSpot(p) {
    const it = this.interior, S = 0.1, R = 0.45;
    if (!it) return;
    const { w, d } = roomSize(it.room), e = it.room.userData.exit, nx = Math.ceil(w / 2 / S), nz = Math.ceil(d / 2 / S);
    const free = (i, k) => Math.abs(i) <= nx && Math.abs(k) <= nz && !it.collision.overlaps(i * S, k * S, R);
    // 出口の近くの、立てる所から広げていく
    const list = [], seen = new Set(), add = (i, k) => { const id = i * 10007 + k; if (!seen.has(id) && free(i, k)) { seen.add(id); list.push([i, k]); } };
    const ei = Math.round(e.x / S), ek = Math.round(e.z / S);
    for (let r = 0; r < 12 && !list.length; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (!list.length) add(ei + a, ek + b);
    let best = null, bd = Infinity;
    for (let n = 0; n < list.length; n++) {
      const [i, k] = list[n], q = Math.hypot(i * S - p.x, k * S - p.z);
      if (q < bd) { bd = q; best = list[n]; }
      add(i + 1, k); add(i - 1, k); add(i, k + 1); add(i, k - 1);
    }
    // もとの場所のままで歩けるなら動かさない
    if (best && (bd > S || it.collision.overlaps(p.x, p.z, R))) { p.x = best[0] * S; p.z = best[1] * S; }
  }
  actionCamera(dt) {
    const a = this.action, pl = this.activePlayer(), p = pl.position;
    const fx = Math.sin(pl.rotation.y), fz = Math.cos(pl.rotation.y);
    let want, look;
    if (a.act === 'draw' && a.face) {
      // 自分の目線：井戸の中をのぞきこむ
      pl.visible = false;
      want = new THREE.Vector3(p.x + fx * 0.15, p.y + 1.45, p.z + fz * 0.15);
      look = new THREE.Vector3(a.face[0], 0.55, a.face[1]);
    } else {
      // 横から少し前に回りこんで、手もとと顔が見えるように
      const sx = Math.cos(pl.rotation.y), sz = -Math.sin(pl.rotation.y);
      // 相手や道具があるときは、自分と相手の真ん中を見る
      const wide = ['jar', 'grind', 'pulse', 'direct', 'greet', 'inspect', 'hoe', 'report', 'munan', 'keunjeol', 'herbs', 'goods', 'fire', 'sell', 'weave'].includes(a.act);
      const reach = a.act === 'direct' || a.act === 'inspect' ? 0.75 : a.act === 'greet' ? 1.0 : a.act === 'pulse' ? 0.6 : 0.5;
      const man = a.scene && isMan(pl);
      look = new THREE.Vector3(p.x + fx * (man ? 0.6 : a.scene ? 0.35 : reach), p.y + (man ? 0.62 : a.scene ? 0.5 : wide ? 0.75 : 0.9), p.z + fz * (man ? 0.6 : a.scene ? 0.35 : reach));
      if (a.cam && a.cam[4] != null) look.set(p.x + fx * a.cam[4], p.y + (a.cam[5] ?? 0.62), p.z + fz * a.cam[4]);   // 王：見る所（前へ何m・高さ）
      // 前の斜め横から。建物や屋根にぶつかるなら反対側から
      let best = null;
      const SIDE = ['keunjeol', 'munan', 'herbs', 'pulse', 'fire', 'goods', 'sell', 'report'];
      const cands = SIDE.includes(a.act) ? [[0.25, 1], [0.25, -1], [0.7, 1], [0.7, -1], [-0.4, 1]] : a.act === 'jar' || a.act === 'grind' || a.act === 'greet' || a.act === 'weave' ? [[-0.5, 1], [-0.5, -1], [0.3, 1], [0.3, -1]] : [[1, 1], [1, -1], [-0.6, 1], [-0.6, -1]];
      // 両班男性・中人男性：顔と相手が見えるように、左の前から
      for (const [fr, side, up, dist] of a.cam ? [a.cam] : man ? [[0.55, 1], [0.15, 1], [0.9, 1], [0.55, -1], [-0.4, 1]] : cands) {
        const R = dist || (man || ['jar', 'grind', 'pulse', 'direct', 'greet', 'inspect', 'hoe', 'report', 'munan', 'keunjeol', 'herbs', 'goods', 'fire', 'sell', 'weave'].includes(a.act) ? (man ? 3.9 : 3.4) : 2.6);
        const dir = new THREE.Vector3(fx * 1.1 * fr + sx * side * 1.25, up ?? (R > 3 ? 0.65 : 0.4), fz * 1.1 * fr + sz * side * 1.25).normalize();
        const far = look.clone().addScaledVector(dir, R);
        const d = Math.min(R, (this.mode === 'interior' ? Math.min(this.roomClamp(look, far), this.partitionClamp(look, far)) : this.world.cameraClamp(look, far)) - 0.25);
        if (!best || d > best.d) best = { d, dir };
        if (d >= 2.2) break;
      }
      want = look.clone().addScaledVector(best.dir, Math.max(1.0, best.d));
    }
    if (!this.camPos) this.camPos = this.camera.position.clone();
    this.camPos.lerp(want, Math.min(1, dt * (a.act === 'draw' ? 8 : 4)));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(look);
    // カメラが部屋の中にあるときは、前の壁も見せる
    const room = this.mode === 'interior' && this.interior.room;
    if (room && room.userData.frontWall) room.userData.frontWall.visible = this.camPos.z < (room.userData.frontZ ?? roomSize(room).d / 2) - 0.2;
  }
  // 体験を終えたときなどに、飛びはねて喜ぶ
  celebrate(sec = 2.2) {
    const model = this.mode === 'interior' && this.interior ? this.interior.player : this.player;
    if (!model) return;
    model.userData.celebrate = sec;
  }
  // 表情のしぐさ（両班男性・中人男性だけ）：surprised=驚き, troubled=悩み, touched=感動, angry=怒り
  react(name) {
    const pl = this.player && this.activePlayer();
    if (isMan(pl)) modelOf(pl).react(pl, name);
  }
  // あいさつ・手を挙げる・お辞儀（ほかの参加者にも見える）
  doEmote(kind) {
    const model = this.mode === 'interior' && this.interior ? this.interior.player : this.player;
    if (!model || (this.mode !== 'world' && this.mode !== 'interior')) return;
    startEmote(model, kind);
    this.emoteKind = kind;
    this.emoteSeq = (this.emoteSeq || 0) + 1;
    this.mp.sendT = 0;
  }

  // 時刻を進め、空・光・灯籠の明るさを時間帯に合わせる
  tickTime(dt) {
    // 時間を早める（数秒で次の仕事の時間まで）
    if (this.timeWarp != null) {
      const left = this.timeWarp - this.hour;
      if (left <= 0) this.timeWarp = null;
      else { this.hour = Math.min(this.timeWarp, this.hour + Math.max(dt * 1.6, left * dt * 2)); if (this.hour >= this.timeWarp) this.timeWarp = null; }
    }
    let nh = this.hour + dt * HOURS_PER_SEC;
    // 今の時間の仕事をすませるまでは、その時間帯から先へ進まない
    if (this.timeWarp == null && this.cls && (this.mode === 'world' || this.mode === 'interior') && this.save) {
      const ti = currentTask(this.role, this.hour);
      if (ti >= 0 && !this.dailyState().done.includes(ti)) {
        const [, end] = taskHours(this.role, ti);
        const lim = end - 0.02;
        if (this.hour <= lim) nh = Math.min(nh, lim);
      }
    }
    if (nh >= 24 && this.save) { this.save.day = (this.save.day || 0) + 1; if (this.ui.onNewDay) this.ui.onNewDay(); }
    this.hour = nh % 24;
    const { up, dusk } = daylight(this.hour);
    if (this.world && this.world.skyMesh) {
      const sky = this.world.skyMesh.material.color;
      sky.copy(C_SKY_NIGHT).lerp(C_SKY_DAY, up).lerp(C_SKY_DUSK, dusk * up + dusk * 0.4 * (1 - up));
    }
    if (this.worldScene && this.worldScene.fog) this.worldScene.fog.color.copy(C_FOG_NIGHT).lerp(C_FOG_DAY, up).lerp(C_FOG_DUSK, dusk * 0.7);
    if (this.sun) {
      this.sun.intensity = 0.25 + 1.85 * up;
      this.sun.color.copy(C_SUN_DAY).lerp(C_SUN_DUSK, dusk);
    }
    if (this.hemi) {
      this.hemi.intensity = 0.45 + 0.8 * up;
      this.hemi.color.setRGB(0.55 + 0.38 * up, 0.62 + 0.27 * up, 0.85 - 0.04 * up);
    }
    // 夜は清紗灯籠が明るく光る（同じ材質を共有しているので一度に変わる）
    const glow = 0.35 + 1.4 * (1 - up);
    palaceLight(up);
    if (this.world && this.world.smoke) this.world.smoke.material.uniforms.light.value = 0.16 + 0.84 * up;
    for (const m of LANTERN_MATS) m.emissiveIntensity = m.userData.base * glow / 0.35;
    // 住民は時間に合わせて現れたり帰ったりする
    for (const n of this.npcs || []) n.setHour(this.hour);
  }

  updateWorld(dt, t) {
    const p = this.player.position;
    this.tickTime(dt);
    this.updateSets();
    if (this.entering) {
      const en = this.entering;
      en.t -= dt;
      // 扉が開いたら、扉に向かって歩く
      if (en.t < 0.8) {
        const dx = en.to.x - p.x, dz = en.to.z - p.z, L = Math.hypot(dx, dz);
        if (L > 0.05) {
          const step = Math.min(L, dt * 3.2);
          p.x += (dx / L) * step; p.z += (dz / L) * step;
          this.player.rotation.y = lerpAngle(this.player.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 10));
        }
        animateCharacter(this.player, dt, 0.8);
      }
      if (en.t < 0.3 && !en.faded) { en.faded = true; if (this.ui.fade) this.ui.fade(true); }
      if (en.t <= 0) {
        const b = en.b;
        this.entering = null;
        if (this.world.doors && this.world.doors[b.id]) { this.world.setDoor(b.id, false); this.world.doors[b.id].open = 0; }
        this.enterBuilding(b);
        if (this.ui.fade) setTimeout(() => this.ui.fade(false), 80);
        return;
      }
    }
    if (this.action) this.updateAction(dt);
    else this.moveCharacter(this.player, dt, this.cam, this.world.collision, this.playerCollider, WORLD_BOUNDS);
    // 王宮の門：入れない身分は門番に止められる
    if (PALACE_BLOCKED.includes(this.cls) && p.z < -27.2 && p.z > -34 && Math.abs(p.x) < 6.5) {
      p.z = -27.2;
      if (!this.gateWarned) { this.gateWarned = true; this.ui.onGateBlocked(); }
    }
    if (p.z > -24) this.gateWarned = false;
    for (const n of this.npcs) n.update(dt, p, this.npcs);
    // 王族が通ると、近くの人はおじぎをする
    if (this.cls === 'royal') {
      const now = performance.now();
      for (const n of this.npcs) {
        if (!n.model.visible || n.talking) continue;
        const q = n.model.position, d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d < 3.6 && (!n.bowedAt || now - n.bowedAt > 25000)) { n.bowedAt = now; n.facing = Math.atan2(p.x - q.x, p.z - q.z); startEmote(n.model, 'bow'); }
      }
    }
    // 住民とぶつからない（重ならないように押し出す）
    for (const n of this.npcs) {
      if (!n.model.visible) continue;
      const q = n.model.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      if (d < 0.85 && d > 0.0001) { p.x = q.x + (dx / d) * 0.85; p.z = q.z + (dz / d) * 0.85; this.world.resolve(p, 0.45); }
    }
    // 朝の儀式（7時〜11時。朝参と朝議）：ときどき、そろって正殿のほうへ礼をする
    const cer = this.hour >= 7 && this.hour < 11;
    const bowNow = cer && Math.floor(t / 7) !== this.cerBeat;
    if (bowNow) this.cerBeat = Math.floor(t / 7);
    for (const m of this.ceremony) {
      m.visible = cer;
      if (!cer) continue;
      if (bowNow) m.userData.servantModel.react(m, 'bow');
      animateCharacter(m, dt, 0);
      const dx = p.x - m.position.x, dz = p.z - m.position.z, d = Math.hypot(dx, dz);
      if (d < 0.8 && d > 0.001) { p.x = m.position.x + (dx / d) * 0.8; p.z = m.position.z + (dz / d) * 0.8; }
    }
    this.world.update(dt);
    // 影はプレイヤーの周りだけ計算する
    const ang = ((this.hour - 6) / 12) * Math.PI; // 6時に東、12時に真上、18時に西
    const el = Math.max(0.25, Math.sin(ang));
    this.sun.position.set(p.x + Math.cos(ang) * 45, 15 + 45 * el, p.z + 22);
    this.sun.target.position.set(p.x, 0, p.z);
    this.updateGoal(dt, t);
    for (const m of this.markerGroup.children) {
      m.position.y = m.userData.base + Math.sin(t * 2) * 0.3;
      m.rotation.y = t * 1.2;
    }
    let ev;
    if (this.action) { ev = this.input.consume(); this.actionCamera(dt); }
    else ev = this.orbit(this.cam, p, dt, (a, b) => this.world.cameraClamp(a, b), 4, 18);
    // 今いるエリア
    const area = AREAS.find((a) => p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1);
    const id = area ? area.id : null;
    if (id !== this.currentArea) { this.currentArea = id; if (id) this.ui.onArea(id); }
    // 近くで調べられるもの
    this.updatePrompt(ev);
    if (ev.map) this.ui.toggleMap();
    this.ui.onFrame(this);
  }

  // 今日の仕事の記録（ゲームの中の1日ごと）
  dailyState() {
    const s = this.save;
    if (!s) return { done: [] };
    if (!s.daily || s.daily.day !== (s.day || 0) || s.daily.cls !== this.role) s.daily = { day: s.day || 0, cls: this.role, done: [] };
    return s.daily;
  }
  // 今の行き先：今の時間の仕事（まだなら）→ まだの体験場所のうち近いもの
  updateGoal(dt, t) {
    const p = this.player.position;
    const ti = currentTask(this.role, this.hour);
    const daily = this.dailyState();
    let goal = null;
    if (this.isNight()) {
      // 夜は家に帰って寝る
      const hb = this.homeBuilding();
      const r = ROUTES[hb.id];
      const [x, z] = hb.exit ? [hb.exit.x, hb.exit.z] : r ? r[r.length - 1] : [hb.x, hb.z + hb.r * 0.7];
      goal = { kind: 'home', b: hb, x, z };
    } else if (ti >= 0 && !daily.done.includes(ti)) {
      const [x, z] = taskSpot(this.role, ti, this.gender);
      const ta = taskAction(this.role, ti, this.gender);
      goal = { kind: 'task', idx: ti, x, z, inside: ta.inside || null };
    } else if (this.todo && this.todo.length) {
      let bd = Infinity;
      for (const b of this.todo) {
        const r = ROUTES[b.id];
        const [x, z] = r ? r[r.length - 1] : [b.x, b.z + b.r * 0.7];
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < bd) { bd = d; goal = { kind: 'building', b, x, z }; }
      }
    }
    if (!goal) {
      // 矢印を切らさない：次の仕事の場所へ（その時間になったらできる）
      const list = TASKS[this.role] || [];
      let best = null;
      for (let i = 0; i < list.length; i++) {
        if (daily.done.includes(i)) continue;
        const [a] = taskHours(this.role, i);
        if (a > this.hour && (!best || a < best.a)) best = { i, a };
      }
      if (best) { const [x, z] = taskSpot(this.role, best.i, this.gender); goal = { kind: 'next', idx: best.i, at: best.a, x, z }; }
      else { const hb = this.homeBuilding(); goal = { kind: 'home', b: hb, x: hb.exit ? hb.exit.x : hb.x, z: hb.exit ? hb.exit.z : hb.z + hb.r * 0.7 }; }
    }
    this.goal = goal;
    this.pathGuide.setTarget(this.action ? null : goal);
    this.pathGuide.update(dt, t, p);
    if (goal) goal.dist = Math.max(0, Math.round(this.pathGuide.dist || Math.hypot(goal.x - p.x, goal.z - p.z)));
    const tm = this.taskMarker;
    tm.visible = !!goal && goal.kind === 'task' && !goal.inside && !this.action;
    if (tm.visible) {
      tm.position.set(goal.x, this.world.groundHeight(goal.x, goal.z) + 0.05, goal.z);
      const k = 1 + Math.sin(t * 3) * 0.08;
      tm.userData.ring.scale.set(k, k, 1);
    }
  }

  nearest() {
    const p = this.player.position;
    let best = null, bd = Infinity;
    // 今の時間の仕事の場所
    const g = this.goal;
    if (g && g.kind === 'task' && !g.inside && Math.hypot(g.x - p.x, g.z - p.z) < 1.9) return { type: 'task', idx: g.idx, pos: p, h: 2.4 };
    // 市場の屋台
    for (const st of STALLS) {
      const d = Math.hypot(st.front[0] - p.x, st.front[1] - p.z);
      if (d < 1.7 && d < bd) { bd = d; best = { type: 'stall', stall: st, pos: new THREE.Vector3(st.x, 0, st.z), h: 2.9 }; }
    }
    if (best) return best;
    for (const n of this.npcs) {
      if (!n.model.visible) continue;
      const d = Math.hypot(n.model.position.x - p.x, n.model.position.z - p.z);
      if (d < 2.4 && d < bd) { bd = d; best = { type: 'npc', npc: n, pos: n.model.position, h: 2.2 }; }
    }
    if (!best) {
      for (const b of BUILDINGS) {
        if (b.kind !== 'enter') continue;
        const d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < b.r && d < bd) { bd = d; best = { type: 'building', b, pos: p, h: 2.6 }; }
      }
    }
    return best;
  }

  promptAt(near) {
    if (this.fp.active) return this.fp.prompt(near.pos, near.h);
    const v = new THREE.Vector3(near.pos.x, near.h, near.pos.z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }

  updatePrompt(ev) {
    if (this.ui.isModalOpen() || this.action) { this.ui.setPrompt(null); return; }
    const near = this.nearest();
    this.near = near;
    if (!near) { this.ui.setPrompt(null); return; }
    const { x, y } = this.promptAt(near);
    this.ui.setPrompt({ x, y, kind: near.type, b: near.b, npc: near.npc });
    if (ev.interact) this.activate();
  }

  activate(near = this.mode === 'interior' ? this.iNear : this.near) {
    if (!near) return;
    if (near.type === 'npc') {
      near.npc.talking = true;
      near.npc.model.userData.anim.bow = 1;
      setTimeout(() => { near.npc.model.userData.anim.bow = 0; }, 500);
      this.talkTarget = near.npc.model;
      this.talkSelf = this.player; this.talkNpc = near.npc;
      this.ui.onTalk(near.npc.def.role, () => { near.npc.talking = false; this.talkTarget = null; });
    } else if (near.type === 'building') {
      // 扉が開き、扉の方へ歩いて入っていく（入る直前に暗くなり、中に切りかわる）
      if (this.entering) return;
      const home = this.homeBuilding();
      if (this.isNight() && home.id === near.b.id) near = { ...near, b: { ...home, night: true } };
      const door = this.world.doors && this.world.doors[near.b.id];
      this.world.setDoor(near.b.id, true);
      const to = door ? door.group.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(near.b.x, 0, near.b.z);
      this.entering = { b: near.b, t: 1.05, to, faded: false };
    } else if (near.type === 'host') {
      near.npc.model.userData.anim.bow = 1;
      setTimeout(() => { near.npc.model.userData.anim.bow = 0; }, 500);
      near.npc.talking = true;
      this.talkTarget = near.npc.model;
      this.talkSelf = this.interior.player; this.talkNpc = near.npc;
      if (this.interior.b.home) { this.ui.onTalk(this.interior.b.host, () => { near.npc.talking = false; this.talkTarget = null; }); return; }
      this.ui.onHost(this.interior.b, this.cls, () => { near.npc.talking = false; this.talkTarget = null; });
    } else if (near.type === 'morning' && near.step === 'sleep') {
      if (!this.interior.lying) this.interior.lying = { t: 0 };
    } else if (near.type === 'morning') {
      const mo = this.interior.morning;
      this.focusPoint = near.step === 'eat' ? mo.spots.mealAt.clone().setY(0.45) : new THREE.Vector3(near.pos.x, 0.9, near.pos.z);
      if (near.step === 'dress') this.focusPoint = mo.spots.rackAt.clone().setY(1.1);
      this.interior.player.userData.anim.bow = 1;
      setTimeout(() => { if (this.interior) this.interior.player.userData.anim.bow = 0; }, 500);
      const show = () => this.ui.onMorning(near.step, this.cls, () => {
        if (!this.interior || this.interior.morning !== mo) return;
        mo.step = near.step === 'dress' && (!MEN[this.role] || MEN[this.role].breakfast) ? 2 : 3;   // 両班男性・中人男性の食事は夕食だけ
        if (mo.step === 3 && currentTask(this.role, this.hour) < 0) this.advanceTime();   // 仕事の時間までまだなら、時間を進める
        this.ui.onMorningStep && this.ui.onMorningStep(mo.step);
      });
      if (near.step === 'dress') { this.focusPoint = null; this.changeClothes(show); }
      else if (near.step === 'eat') { this.focusPoint = null; this.eatBreakfast(mo.spots.mealAt, () => { this.focusPoint = mo.spots.mealAt.clone().setY(0.5); show(); }); }
      else show();
    } else if (near.type === 'exit') {
      if (this.exiting) return;
      this.exiting = true;
      if (this.ui.fade) this.ui.fade(true);
      setTimeout(() => { this.exiting = false; this.exitBuilding(); if (this.ui.fade) setTimeout(() => this.ui.fade(false), 60); }, 260);
    } else if (near.type === 'task') {
      if (this.action) return;
      // 本当にその仕事をする（動作のあとで説明が出る）
      const ta = taskAction(this.role, near.idx, this.gender);
      const inner = this.mode === 'interior';
      const { act } = ta;
      // 部屋の中の机では、座布団に座って本を読む
      // 玉座のように離れた所へ座るときは、暗くしてから移る
      if (inner && ta.mark && !near.moved) {
        if (this.seating) return;
        this.seating = true;
        if (this.ui.fade) this.ui.fade(true);
        const it = this.interior;
        setTimeout(() => { this.seating = false; if (this.interior === it && !this.action) { this.activate({ ...near, moved: true }); this.camPos = null; } if (this.ui.fade) setTimeout(() => this.ui.fade(false), 60); }, 300);
        return;
      }
      if (inner && ta.inAt) { this.interior.player.position.set(ta.inAt[0], modelOf(this.interior.player) || act === 'munan' || act === 'keunjeol' ? 0 : -0.22, ta.inAt[1]); this.interior.player.userData.seated = true; }
      const face = inner ? ta.inFace : ta.face;
      if (!inner && MEN[this.role]) { const [x, z] = taskSpot(this.role, near.idx); this.player.position.x = x; this.player.position.z = z; }
      this.startAction(act, face, () => {
        const daily = this.dailyState();
        if (!daily.done.includes(near.idx)) daily.done.push(near.idx);
        this.ui.onTask(this.cls, near.idx, this.gender);
        this.pendingCelebrate = 1.6;
        this.pendingAdvance = true;
      }, inner || !ta.inside ? ta.then : null);
      if (ta.inCam && (inner || !ta.inside) && this.action) this.action.cam = ta.inCam;
      if (inner && ta.mark && this.action) this.action.back = ta.mark;
    } else if (near.type === 'stall') {
      const st = near.stall;
      const seller = this.npcs.find((n) => n.def.stall === st.id);
      if (seller && seller.model.visible) startEmote(seller.model, 'wave');
      this.ui.onStall(st, this.hour);
    }
  }

  updateInterior(dt, t) {
    const it = this.interior;
    it.player.userData.indoors = true;     // 中人男性は、部屋の中では帽子をぬぐ
    const ranks = this.courtRanks();
    if (ranks) { poseRanks(ranks, dt); it.host.model.visible = !ranks.visible; }     // 朝議の官僚が並んでいるあいだは、案内役は下がっている
    this.tickTime(dt);
    if (!it.collider) it.collider = new DynamicCollider(0.45, 'player');
    if (this.action) {
      this.updateOwnRoom();
      if (it.ring) it.ring.visible = false;
      if (it.guide) it.guide.setTarget(null), it.guide.update(dt, t, it.player.position);
      this.updateAction(dt);
      if (this.action) this.actionCamera(dt);
      this.input.consume();
      this.ui.setPrompt(null);
      this.ui.onFrame(this);
      return;
    }
    // 夕食がすんで夜になったら、そのまま布団で寝られる
    if (it.spots && it.ownBed && (!it.morning || it.morning.step === 3) && this.isNight()) it.morning = { step: 'sleep', spots: it.spots, stand: 1 };
    this.updateSets();
    this.updateRoomThings();
    this.updateOwnRoom();
    const mo = it.morning;
    if (mo && mo.step === 0) {
      // まだ寝ている：自分の目線で、屋根裏（天井）を見上げる
      animateCharacter(it.player, dt, 0);
      const yaw = it.ownBed ? Math.PI / 2 : it.player.rotation.y, bd = mo.spots.bed;
      const hx = bd.x - Math.sin(yaw) * 0.45, hz = bd.z - Math.cos(yaw) * 0.45, hy = bd.y + 0.75;
      it.player.visible = false;
      if (it.room.userData.ceilingGroup) it.room.userData.ceilingGroup.visible = true;
      if (it.room.userData.frontWall) it.room.userData.frontWall.visible = true;
      it.wakeView.t += dt;
      const sway = Math.sin(it.wakeView.t * 0.8) * 0.15;
      this.camera.position.set(hx, hy, hz);
      this.camera.lookAt(hx + Math.sin(yaw) * (1.2 + sway), hy + 3, hz + Math.cos(yaw) * 1.2);
      this.camPos = this.camera.position.clone();
      this.input.consume();
      this.ui.setPrompt(null);
      this.goal = null;
      this.ui.onFrame(this);
      return;
    }
    if (it.lying) {
      // 布団に入る：布団のそばへ歩き、横になって、かけ布団をかける
      const L = it.lying, bd = it.morning.spots.bed;
      // 寝る前に寝巻きに着がえる
      if (!L.changed) {
        L.changed = true;
        const nm = buildCharacter(sleepLook(lookFor(this.cls, this.gender)));
        nm.position.copy(it.player.position); nm.rotation.copy(it.player.rotation);
        it.scene.remove(it.player); it.scene.add(nm); it.player = nm;
      }
      const pl = it.player;
      if (it.ownBed) { this.princessSleep(dt, L, bd, pl); return; }
      const yaw = it.b.interior === 'chimjeon' ? Math.PI / 2 : 0;
      const side = new THREE.Vector3(bd.x + (bd.y > 0 ? 0 : 1.0), 0, bd.z + (bd.y > 0 ? 1.7 : 0));
      const lieAt = new THREE.Vector3(bd.x + Math.sin(yaw) * 0.8, bd.y + 0.3, bd.z + Math.cos(yaw) * 0.8);
      L.t += dt;
      if (L.t < 1.0) { pl.position.lerp(side, Math.min(1, dt * 4)); pl.rotation.y = lerpAngle(pl.rotation.y, Math.atan2(bd.x - pl.position.x, bd.z - pl.position.z), Math.min(1, dt * 8)); animateCharacter(pl, dt, 0.6); }
      else {
        const k = Math.min(1, (L.t - 1.0) / 1.0), e = k * k * (3 - 2 * k);
        if (!L.from) L.from = pl.position.clone();
        pl.rotation.order = 'YXZ';
        pl.rotation.set(-Math.PI / 2 * e, yaw, 0);
        pl.position.lerpVectors(L.from, lieAt, e);
        pl.userData.anim.bow = Math.sin(e * Math.PI) * 0.8;
        animateCharacter(pl, dt, 0);
        if (k >= 1 && !L.cover) {
          // かけ布団（体の上にかける）
          // ふっくらした掛け布団を、顔の下まで体にかける
          const cv = new THREE.Group();
          const q = softQuilt(1.2, 1.3, 0.28);
          cv.add(q);
          cv.position.set(bd.x + Math.sin(yaw) * 0.32, bd.y + 0.36, bd.z + Math.cos(yaw) * 0.32);
          cv.rotation.y = yaw;
          it.scene.add(cv); L.cover = cv;
          if (it.room.userData.ceilingGroup) it.room.userData.ceilingGroup.visible = true;
        }
      }
      // 上から見下ろすカメラ
      const want = new THREE.Vector3(bd.x + 1.2, 3.2, bd.z + 2.2);
      if (!this.camPos) this.camPos = this.camera.position.clone();
      this.camPos.lerp(want, Math.min(1, dt * 2.5));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(bd.x, 0.4, bd.z);
      this.ui.setPrompt(null);
      if (L.t > 2.8 && !L.asked) { L.asked = true; this.ui.onSleep(this.cls, () => this.sleepNight()); }
      this.input.consume();
      this.ui.onFrame(this);
      return;
    }
    if (it.eating) {
      const e = it.eating, pl = it.player;
      e.t += dt;
      animateCharacter(pl, dt, 0);
      // 顔と手もとが見えるように、前の斜め横から
      const fx = Math.sin(pl.rotation.y), fz = Math.cos(pl.rotation.y);
      const far = isMan(pl) ? 1.45 : 1;   // 両班男性・中人男性は、丸いお膳の料理も見えるように少し離れる
      const want = new THREE.Vector3(pl.position.x + (fx * 1.6 + fz * 0.9) * far, 1.35 * far, pl.position.z + (fz * 1.6 - fx * 0.9) * far);
      if (!this.camPos) this.camPos = this.camera.position.clone();
      this.camPos.lerp(want, Math.min(1, dt * 4));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(pl.position.x + fx * 0.25, 0.85, pl.position.z + fz * 0.25);
      this.ui.setPrompt(null);
      if (e.t > e.dur) { e.props.dispose(); it.eating = null; e.done && e.done(); }
      this.input.consume();
      this.ui.onFrame(this);
      return;
    }
    if (it.spin) {
      const sp = it.spin;
      sp.t += dt;
      it.player.rotation.y += dt * 14 * Math.min(1, sp.t * 3) * Math.max(0, Math.min(1, (1.3 - sp.t) * 3));
      it.player.userData.anim.cheer = 0.3;
      if (!sp.swapped && sp.t > 0.6) {
        // 回っているあいだに服が変わる
        sp.swapped = true;
        const nm = buildCharacter(lookFor(this.cls, this.gender));
        nm.position.copy(it.player.position); nm.rotation.copy(it.player.rotation);
        it.scene.remove(it.player); it.scene.add(nm); it.player = nm;
        for (const c of it.room.userData.rackClothes || []) c.visible = false; // 衣桁の服を着た
        if (this.talkSelf) this.talkSelf = nm;
      }
      animateCharacter(it.player, dt, 0);
      if (sp.t > 1.4) { it.player.userData.anim.cheer = 0; const f = sp.done; it.spin = null; if (f) f(); }
      this.orbit(this.icam, it.player.position, dt, (look, far) => this.orbitClamp(look, far), 2, 6.5);
      this.ui.onFrame(this);
      return;
    }
    if (mo && mo.stand > 0 && mo.stand < 1) {
      // 起き上がる
      if (it.ownBed) {
        // 王女・両班男性・中人男性：寝る動作を逆にたどって、起きて、掛け布団を畳んで、立つ
        const pl = it.player, bd = mo.spots.bed, M = modelOf(pl);
        if (M.state(pl).scene) M.state(pl).scene.speed = M.wakeScene ? M.wake : -M.wake;
        animateCharacter(pl, dt, 0);
        pl.visible = true;
        const sc = M.state(pl).scene;
        // 王は、起床の場面（目を覚まし、起き上がって、のびをする）をそのまま再生する
        const woke = M.wakeScene && sc ? sc.t / M.length(M.wakeScene) : null;
        mo.stand = woke !== null ? Math.min(0.999, Math.max(0.001, woke)) : sc ? Math.min(0.999, Math.max(0.001, 1 - (sc.t - (M.sleep.up || 0)) / M.sleep.asleep)) : 1;
        if (!sc || (woke !== null ? woke >= 1 : sc.t <= (M.sleep.up || 0))) {
          mo.stand = 1;
          M.stop(pl);
          it.ownBed.visible = true;
          pl.rotation.order = 'XYZ'; pl.rotation.set(0, 0, 0);
          pl.position.set(bd.x + M.side[0], 0, bd.z + M.side[1]);
          it.collision.resolve(pl.position, 0.45);
          this.camPos = null;
        }
        const cx = bd.x + (M.bedX || 0), [up, back, eye] = M.bedCam || [1.75, 3.0, 0.4], want = new THREE.Vector3(cx + 0.25, bd.y + up, bd.z + back);
        if (this.camPos) {
          this.camPos.lerp(want, Math.min(1, dt * 2.5));
          this.camera.position.copy(this.camPos);
          this.camera.lookAt(cx, bd.y + eye, bd.z);
        }
        if (it.room.userData.ceilingGroup) it.room.userData.ceilingGroup.visible = false;
        if (it.room.userData.frontWall) it.room.userData.frontWall.visible = false;
        this.input.consume();
        this.ui.setPrompt(null);
        this.ui.onFrame(this);
        return;
      }
      mo.stand = Math.min(1, mo.stand + dt * 0.85);
      // 腰を曲げて上体を起こし、なめらかに立ち上がる
      const k = mo.stand * mo.stand * (3 - 2 * mo.stand);
      it.player.rotation.x = -Math.PI / 2 * (1 - k);
      it.player.userData.anim.bow = Math.sin(k * Math.PI) * 0.85;
      if (mo.stand >= 1) it.player.userData.anim.bow = 0;
      const yaw = it.player.rotation.y;
      const off = 0.8 * (1 - k);
      // 布団の上で上体を起こす（布団の高さより下には沈まない）
      it.player.position.set(mo.spots.bed.x + Math.sin(yaw) * off, mo.spots.bed.y + 0.3, mo.spots.bed.z + Math.cos(yaw) * off);
      if (k >= 1) { const bd = mo.spots.bed; it.player.rotation.order = 'XYZ'; it.player.rotation.set(0, 0, 0); if (bd.y > 0) it.player.position.set(bd.x, 0, bd.z + 2.0); else it.player.position.set(bd.x + 1.15, 0, bd.z); it.collision.resolve(it.player.position, 0.45); }
    }
    const rs = roomSize(it.room);
    this.moveCharacter(it.player, dt, this.icam, it.collision, it.collider, { minX: 0.5 - rs.w / 2, maxX: rs.w / 2 - 0.5, minZ: 0.5 - rs.d / 2, maxZ: rs.d / 2 - 0.3 });
    it.host.update(dt, it.player.position);
    it.room.userData.exitMat.material.opacity = 0.4 + Math.sin(t * 3) * 0.15;
    // 部屋の中の人たち（書堂で本を読む子どもなど）
    for (const [i, ac] of (it.room.userData.actors || []).entries()) { ac.userData.anim.talk = Math.sin(t * 1.3 + i) > 0 ? 1 : 0; animateCharacter(ac, dt, 0); }
    if (it.room.userData.cradle) it.room.userData.cradle.rotation.z = Math.sin(t * 1.6) * 0.08;
    // 正殿は広く見わたせるように画角を広げる
    const wantFov = it.room.userData.flatCeil ? 74 : 50;
    if (this.camera.fov !== wantFov) { this.camera.fov = wantFov; this.camera.updateProjectionMatrix(); }
    // 上を向くと屋根裏（天井）が出てくる。ふだんは天井をはずして、部屋の中がよく見えるようにする
    const cg = it.room.userData.ceilingGroup;
    if (cg && !cg.userData.locked) cg.visible = this.icam.pitch < 0.12 && !this.ui.isModalOpen();
    // 仕事の場所の輪
    if (it.ring) { const gg = this.goal; it.ring.visible = !!gg && gg.kind === 'task' && gg.inner && !this.action; if (it.ring.visible) { it.ring.position.set(gg.x, 0.03, gg.z); const k = 1 + Math.sin(t * 3) * 0.08; it.ring.scale.set(k, k, 1); } }
    // 夜はろうそくに火がともる（電気のない時代）
    this.interiorLight(it, t);
    const ev = this.orbit(this.icam, it.player.position, dt, (look, far) => this.orbitClamp(look, far), 2, 6.5);
    // カメラが前の壁より外にあるときは、前の壁を消して中をのぞけるようにする
    if (it.room.userData.frontWall) it.room.userData.frontWall.visible = this.camera.position.z < (it.room.userData.frontZ ?? rs.d / 2) - 0.2;
    // カメラが頭に近すぎるときは自分の姿を消して、部屋が見えるようにする
    it.player.visible = this.camera.position.distanceTo(new THREE.Vector3(it.player.position.x, 1.3, it.player.position.z)) > 1.35;
    const p = it.player.position;
    const hp = it.host.model.position;
    let near = null;
    this.goal = this.morningGoal();
    if (this.goal) this.goal.dist = Math.round(Math.hypot(this.goal.x - p.x, this.goal.z - p.z));
    if (it.guide) { it.guide.setTarget(this.ui.isModalOpen() ? null : this.goal); it.guide.update(dt, t, p); }
    if (mo && mo.step === 'sleep') {
      const g = this.goal;
      if (g && Math.hypot(g.x - p.x, g.z - p.z) < 1.5) near = { type: 'morning', step: 'sleep', pos: mo.spots.bed, h: 1.4 };
    }
    if (mo && (mo.step === 1 || mo.step === 2)) {
      const spot = mo.step === 1 ? mo.spots.rack : mo.spots.meal;
      if (Math.hypot(spot.x - p.x, spot.z - p.z) < 1.5) near = { type: 'morning', step: mo.step === 1 ? 'dress' : 'eat', pos: mo.step === 1 ? spot : mo.spots.mealAt, h: 1.9 };
    }
    // 書斎の席は机や屏風にかこまれているので、少し離れた所からでも座れる
    if (!near && this.goal && this.goal.kind === 'task' && this.goal.inner && Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < (this.cls === 'jungin' ? 1.7 : 1.2)) near = { type: 'task', idx: this.goal.idx, pos: p, h: 1.9 };
    if (near) { /* 朝の準備・仕事を優先 */ }
    else if (Math.hypot(hp.x - p.x, hp.z - p.z) < 2.2) near = { type: 'host', npc: it.host, pos: hp, h: 2.2 };
    else if (p.distanceTo(it.room.userData.exit) < 1.1) near = { type: 'exit', pos: it.room.userData.exit, h: 1.2 };
    this.iNear = near;
    if (this.ui.isModalOpen() || !near) this.ui.setPrompt(null);
    else {
      this.ui.setPrompt({ ...this.promptAt(near), kind: near.type, step: near.step });
      if (ev.interact) this.activate();
    }
    if (ev.map) this.ui.toggleMap();
    this.ui.onFrame(this);
  }
}




export {
  isTouch,
  BEDTIME,
  Game,
};
