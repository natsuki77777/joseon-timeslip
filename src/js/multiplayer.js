// 同時参加：同じページを開いている人どうしで、位置・向き・身分・ニックネームを共有する
// Claude の公開ページの room 機能（presence）を使う。使えない環境（ファイルを直接開いたときなど）では何もしない。
import * as THREE from '../lib/three.module.min.js';
import { buildCharacter, animateCharacter, startEmote } from './character.js';
import { lookFor, CLASSES } from './data.js';

const SEND_INTERVAL = 0.1; // 秒。位置は1秒に約10回送る

// ニックネームを安全な短い文字列にする（制御文字・見えない文字を除き、最大12文字）
function cleanNick(s) {
  return String(s ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁯﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
}

// 頭の上の名札（文字は canvas に描くので HTML として解釈されない）
function makeNameTag(text, { self = false } = {}) {
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-brand') || 'sans-serif';
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const fs = 44, padX = 26;
  ctx.font = `700 ${fs}px ${font}`;
  const w = Math.ceil(ctx.measureText(text).width) + padX * 2, h = fs + 30;
  c.width = w; c.height = h + 12;
  ctx.font = `700 ${fs}px ${font}`;
  ctx.fillStyle = self ? '#f0af3f' : 'rgba(255,250,243,0.95)';
  ctx.beginPath(); ctx.roundRect(2, 2, w - 4, h - 4, (h - 4) / 2); ctx.fill();
  ctx.strokeStyle = self ? '#d98f1c' : 'rgba(74,52,38,0.25)'; ctx.lineWidth = 3; ctx.stroke();
  // 下向きの小さな三角
  ctx.beginPath(); ctx.moveTo(w / 2 - 10, h - 3); ctx.lineTo(w / 2 + 10, h - 3); ctx.lineTo(w / 2, h + 9); ctx.closePath();
  ctx.fillStyle = self ? '#f0af3f' : 'rgba(255,250,243,0.95)'; ctx.fill();
  ctx.fillStyle = '#4a3426'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const sh = 0.5;
  sp.scale.set(sh * (c.width / c.height), sh, 1);
  sp.center.set(0.5, 0);
  sp.renderOrder = 20;
  sp.userData.dispose = () => { tex.dispose(); sp.material.dispose(); };
  return sp;
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// 学校のPCなどで動かす同時参加サーバー（server.js）につなぐ。Claude の room と同じ形で使えるようにする
// 部屋コード：英数字4〜8文字（大文字）。空なら全員が入る共通の部屋
function cleanRoom(s) {
  return String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}
function newRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 見まちがえやすい I O 0 1 は使わない
  const r = new Uint8Array(5);
  crypto.getRandomValues(r);
  return [...r].map((v) => chars[v % chars.length]).join('');
}
// このページが同時参加サーバー（server.js）から開かれているか
let lanProbe = null;
function detectServer() {
  if (!lanProbe) {
    lanProbe = (async () => {
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return false;
      if (typeof EventSource !== 'function') return false;
      try {
        const r = await fetch('mp/hello', { cache: 'no-store' });
        if (!r.ok) return false;
        const j = await r.json();
        return !!(j && j.app === 'joseon-timeslip');
      } catch (e) {
        return false;
      }
    })();
  }
  return lanProbe;
}
// Claude の公開ページの room が使えるか
function hasClaudeRoom() {
  return !!(window.claude && typeof window.claude.use === 'function');
}

class LanRoom {
  static async detect(code) {
    return (await detectServer()) ? new LanRoom(code) : null;
  }
  constructor(code) {
    this.code = cleanRoom(code);
    this.q = `room=${encodeURIComponent(this.code)}`;
    const rnd = new Uint8Array(12);
    crypto.getRandomValues(rnd);
    this.id = [...rnd].map((v) => (v % 36).toString(36)).join('');
    this.me = {};
    this.prev = new Map();
    this.handlers = [];
    this.sending = false;
    this.dirty = false;
    this.lastSend = 0;
    this.es = new EventSource(`mp/stream?id=${this.id}&${this.q}`);
    this.gotStream = 0;
    this.es.onmessage = (e) => { this.gotStream = Date.now(); try { this.receive(JSON.parse(e.data)); } catch (err) { /* 壊れたデータは無視 */ } };
    // 回線によっては Server-Sent Events が届かない（インターネット公開の Quick Tunnel など）。
    // 4秒たっても届かなければ、0.3秒ごとに取りに行く方法に切りかえる
    this.pollCheck = setTimeout(() => { if (!this.gotStream && !this.closed) this.startPolling(); }, 4000);
    // 何も変わらなくても2秒ごとに送り、退出扱いにならないようにする
    this.keep = setInterval(() => { if (Date.now() - this.lastSend > 2000) { this.dirty = true; this.flush(); } }, 1000);
    let gone = false;
    const bye = () => {
      if (gone) return;
      gone = true;
      this.closed = true;
      clearInterval(this.keep);
      clearTimeout(this.pollCheck);
      clearTimeout(this.pollTimer);
      try { this.es.close(); } catch (e) { /* 閉じられなくてもよい */ }
      try { navigator.sendBeacon(`mp/bye?id=${this.id}&${this.q}`, ''); } catch (e) { /* 送れなくても数秒で退出扱いになる */ }
    };
    addEventListener('pagehide', bye);
    addEventListener('beforeunload', bye);
  }
  startPolling() {
    this.polling = true;
    const tick = () => {
      if (this.closed) return;
      // あとから Server-Sent Events が届くようになったら、そちらを使う
      if (this.gotStream) { this.polling = false; return; }
      fetch(`mp/peers?id=${this.id}&${this.q}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((m) => { if (m) this.receive(m); })
        .catch(() => {})
        .finally(() => { if (!this.closed) this.pollTimer = setTimeout(tick, 300); });
    };
    tick();
  }
  peer(id, presence) {
    const self = id === this.id;
    return { peer: id, by: null, isMe: self, sameTab: self, kind: 'viewer', guest: false, presence, updatedAt: Date.now() };
  }
  receive(msg) {
    if (!msg || !Array.isArray(msg.peers)) return;
    const next = new Map();
    const joined = [], updated = [], left = [];
    for (const it of msg.peers.slice(0, 200)) {
      if (!it || typeof it.id !== 'string' || !it.p || typeof it.p !== 'object') continue;
      const key = JSON.stringify(it.p);
      const old = this.prev.get(it.id);
      const pr = old && old.key === key ? old.peer : this.peer(it.id, it.p);
      next.set(it.id, { key, peer: pr });
      if (!old) joined.push(pr); else if (old.key !== key) updated.push(pr);
    }
    for (const [id, old] of this.prev) if (!next.has(id)) left.push(old.peer);
    this.prev = next;
    const peers = [...next.values()].map((v) => v.peer);
    if (!next.has(this.id)) peers.push(this.peer(this.id, this.me));
    const change = { peers, joined, updated, left };
    for (const h of this.handlers) h(change);
  }
  onPeers(fn) { this.handlers.push(fn); return () => { this.handlers = this.handlers.filter((h) => h !== fn); }; }
  presence(patch) {
    this.me = { ...this.me, ...patch };
    this.dirty = true;
    this.flush();
    return Promise.resolve();
  }
  flush() {
    if (this.closed || this.sending || !this.dirty || !this.me.n) return;
    this.sending = true;
    this.dirty = false;
    this.lastSend = Date.now();
    fetch(`mp/state?id=${this.id}&${this.q}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.me), keepalive: true })
      .catch(() => {})
      .finally(() => { this.sending = false; if (this.dirty) setTimeout(() => this.flush(), 50); });
  }
}

class Multiplayer {
  constructor(game, { onCount } = {}) {
    this.game = game;
    this.onCount = onCount || (() => {});
    this.room = null;
    this.nick = '';
    this.remotes = new Map(); // peer -> { model, tag, nick, cls, scene, tx, tz, tr, v }
    this.sendT = 0;
    this.last = '';
  }

  // room に接続（使えなければ何もしない＝1人用のまま）
  // Claude の公開ページなら room、同時参加サーバー（server.js）から開いたならそのサーバーを使う
  // code: 部屋コード（空なら共通の部屋）
  async connect(code = '') {
    if (this.room || this.connecting) return !!this.room;
    this.connecting = true;
    this.code = cleanRoom(code);
    try {
      let room = null;
      if (hasClaudeRoom()) {
        const lobby = await window.claude.use('room');
        // Claude のページでは、部屋コードを名前付きの部屋に使う
        if (lobby && this.code) { try { room = await lobby.join('joseon-' + this.code.toLowerCase()); } catch (e) { room = lobby; } }
        else room = lobby;
      }
      if (!room) room = await LanRoom.detect(this.code);
      if (!room) return false;
      this.room = room;
      this.kind = room instanceof LanRoom ? 'lan' : 'claude';
      room.onPeers((ch) => this.onPeers(ch), () => { this.room = null; this.clearAll(); this.onCount(0); });
      return true;
    } catch (e) {
      return false;
    } finally {
      this.connecting = false;
    }
  }
  get online() { return !!this.room; }
  setNick(n) { this.nick = cleanNick(n); this.last = ''; }

  onPeers(ch) {
    for (const p of ch.left) this.remove(p.peer);
    for (const p of [...ch.joined, ...ch.updated]) {
      if (p.sameTab || p.kind !== 'viewer') continue;
      this.upsert(p);
    }
    const others = ch.peers.filter((p) => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.n).length;
    this.onCount(others + 1);
  }

  upsert(p) {
    const s = p.presence || {};
    const nick = cleanNick(s.n);
    if (!nick || typeof s.x !== 'number' || typeof s.z !== 'number') { this.remove(p.peer); return; }
    const cls = CLASSES.includes(s.c) ? s.c : 'commoner';
    const gen = s.g === 'm' || s.g === 'f' ? s.g : '';
    let r = this.remotes.get(p.peer);
    if (r && (r.cls !== cls || r.nick !== nick || r.gen !== gen)) { this.remove(p.peer); r = null; }
    if (!r) {
      const model = buildCharacter(lookFor(cls, gen));
      const tag = makeNameTag(nick);
      tag.position.y = 2.05;
      model.add(tag);
      model.position.set(s.x, 0, s.z);
      model.rotation.y = +s.r || 0;
      r = { model, tag, nick, cls, gen, scene: null };
      this.remotes.set(p.peer, r);
    }
    r.tx = THREE.MathUtils.clamp(s.x, -60, 70); r.tz = THREE.MathUtils.clamp(s.z, -90, 70);
    r.tr = Number.isFinite(s.r) ? s.r : 0;
    r.v = THREE.MathUtils.clamp(+s.v || 0, 0, 2);
    r.where = typeof s.s === 'string' ? s.s.slice(0, 24) : '';
    // あいさつなど（番号が変わったら1回だけ動く）
    if (typeof s.et === 'number' && s.et !== r.et) {
      if (r.seen) startEmote(r.model, s.e);
      r.et = s.et;
    }
    r.seen = true;
  }

  remove(peer) {
    const r = this.remotes.get(peer);
    if (!r) return;
    r.model.parent && r.model.parent.remove(r.model);
    r.tag.userData.dispose();
    this.remotes.delete(peer);
  }
  clearAll() { for (const k of [...this.remotes.keys()]) this.remove(k); }

  // 毎フレーム：自分の状態を送り、他の人を動かす
  update(dt) {
    const g = this.game;
    if (!this.room || !g.player || !this.nick) return;
    const inside = g.mode === 'interior' && g.interior;
    const me = inside ? g.interior.player : g.player;
    const where = inside ? g.interior.b.id : 'w';
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = SEND_INTERVAL;
      const st = {
        n: this.nick, c: g.cls, g: g.gender || '', s: where,
        x: Math.round(me.position.x * 100) / 100, z: Math.round(me.position.z * 100) / 100,
        r: Math.round(me.rotation.y * 100) / 100,
        v: Math.round((me.userData.anim ? me.userData.anim.speed : 0) * 10) / 10,
      };
      if (g.emoteSeq) { st.e = g.emoteKind; st.et = g.emoteSeq % 1000; }
      const key = JSON.stringify(st);
      if (key !== this.last) { this.last = key; this.room.presence(st).catch(() => {}); }
    }
    const scene = inside ? g.interior.scene : g.worldScene;
    for (const r of this.remotes.values()) {
      const want = r.where === where ? scene : null;
      if (r.model.parent !== want) {
        if (r.model.parent) r.model.parent.remove(r.model);
        if (want) { want.add(r.model); r.model.position.set(r.tx, 0, r.tz); }
      }
      if (!want) continue;
      const k = Math.min(1, dt * 10);
      r.model.position.x += (r.tx - r.model.position.x) * k;
      r.model.position.z += (r.tz - r.model.position.z) * k;
      r.model.rotation.y = lerpAngle(r.model.rotation.y, r.tr, k);
      if (where === 'w' && g.world) r.model.position.y = g.world.groundHeight(r.model.position.x, r.model.position.z);
      animateCharacter(r.model, dt, r.v);
    }
  }
}


export {
  cleanNick,
  makeNameTag,
  cleanRoom,
  newRoomCode,
  detectServer,
  hasClaudeRoom,
  Multiplayer,
};
