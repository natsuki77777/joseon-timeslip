// 画面の流れ：言語選択 → オープニング → キャラクター選択・プロフィール → 3Dの街
import { LANGS, setLang, getLang, savedLang, t, applyI18n, onLang } from './i18n.js';
import { CLASSES, AREAS, BUILDINGS, WORLD_BOUNDS, DEFAULT_GENDER } from './data.js';
import { Game, isTouch } from './game.js';
import { MissionRunner, MISSION_IDS, badgeSVG, missionId, missionCls } from './missions.js';
import { mt, colon } from './missions-text.js';
import { hl } from './terms.js';
import { lt, clockText, scheduleIndex, SCHEDULE_HOURS, shichenOf } from './life-text.js';
import { TASK_COINS, TASK_POINTS, MISSION_COINS, START_COINS, MARKET_OPEN, ITEMS, inHours, dt as dtx, taskText, itemText, currentTask, TASKS, taskHours, taskAction, roleOf } from './daily.js';
import { itemSVG } from './illust.js';
import { missionSVG } from './hud-icons.js';
import { cleanNick, cleanRoom, newRoomCode, detectServer, hasClaudeRoom } from './multiplayer.js';
import { xt } from './extra-text.js';
import { mo } from './morning-text.js';
import { talkLines } from './talk-text.js';
import { meaning } from './glossary.js';

const $ = (id) => document.getElementById(id);
if (isTouch) document.body.classList.add('touch');
let game = null;
let selected = null;
let missions = null; // 文化体験の画面（下で作る）
let onlineCount = 0;
let lastClock = '', lastDay = '';
const talkCount = {}; // 住民ごとの会話の順番

// ---------- 保存 ----------
const save = (() => {
  let s = { visited: [], missions: {} };
  try { s = { ...s, ...JSON.parse(localStorage.getItem('joseon.save') || '{}') }; } catch (e) { /* 読めなければ初期状態 */ }
  return s;
})();
function persistGuard() { if (!save.missions) save.missions = {}; if (!Number.isFinite(save.coins)) save.coins = START_COINS; if (!save.bag) save.bag = {}; if (!save.lifePts) save.lifePts = 0; if (!save.earned) save.earned = { task: 0, exp: 0 }; for (const k of ["task", "exp"]) if (!Number.isFinite(save.earned[k])) save.earned[k] = 0; }
function persist() { try { localStorage.setItem('joseon.save', JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ } }

// ---------- ブランドフォント（Adobe Fonts）を検出して適用 ----------
addEventListener('brandfontactive', () => {
  for (const f of document.fonts) {
    const fam = f.family.replace(/["']/g, '');
    if (/omni|옴니/i.test(fam) || document.fonts.size < 30) {
      document.documentElement.style.setProperty('--font-brand', `"${fam}", ${getComputedStyle(document.documentElement).getPropertyValue('--font-brand')}`);
      break;
    }
  }
});

// ---------- 画面の切り替え ----------
const screens = ['screen-lang', 'screen-title', 'screen-intro', 'screen-select'];
function show(id) {
  screens.forEach((s) => { $(s).hidden = s !== id; });
  $('hud').hidden = id !== 'hud';
}

function buildLangButtons(el, after) {
  el.innerHTML = '';
  for (const l of LANGS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = l.label;
    b.lang = l.code;
    b.setAttribute('aria-pressed', String(getLang() === l.code));
    b.addEventListener('click', () => { setLang(l.code); after && after(l.code); });
    el.appendChild(b);
  }
}
onLang(() => {
  applyI18n();
  document.querySelectorAll('.lang-list button').forEach((b) => b.setAttribute('aria-pressed', String(b.lang === getLang())));
  $('lang-current').textContent = LANGS.find((l) => l.code === getLang()).label;
  document.title = t('siteTitle');
  renderCards();
  if (selected) renderProfile(selected);
  if (game && game.cls) $('who-name').textContent = whoText(game.cls);
  $('help').textContent = isTouch ? t('helpTouch') : t('helpPc');
  if (!$('map-modal').hidden) drawBigMap();
  if (missions) missions.render();
  if (!$('album-modal').hidden) renderAlbum();
  if (!$('life-modal').hidden) renderLife();
  lastClock = lastDay = '';
  persistGuard();
  updateScore();
  updateCoins();
  if (!$('shop-modal').hidden && shopStall) renderShop();
  if (!$('bag-modal').hidden) openBag();
  if (onlineCount) ui.onOnline(onlineCount);
  if (!$('nick-help').classList.contains('warn')) $('nick-help').textContent = t('nickHelp');
});

// ---------- 起動 ----------
setLang(savedLang() || (navigator.language || 'ja').slice(0, 2).replace(/^(?!ko|ja|en|zh|vi).*/, 'ja'));
buildLangButtons($('lang-list'), () => show('screen-title'));
buildLangButtons($('lang-list-2'));
show('screen-lang');

$('btn-lang-again').addEventListener('click', () => show('screen-lang'));

// ---------- オープニング ----------
const introKeys = ['intro1', 'intro2', 'intro3'];
let introStep = 0;
function renderIntro() {
  const el = $('intro-text');
  el.textContent = t(introKeys[introStep]);
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
}
// ---------- ニックネーム ----------
function whoText(cls) { return `${nickname ? nickname + ' · ' : ''}${t('cls_' + cls)} · ${t(nameKey('name', cls))}`; }
function loadNick() { try { return cleanNick(localStorage.getItem('joseon.nick') || ''); } catch (e) { return ''; } }
function saveNick(n) { try { localStorage.setItem('joseon.nick', n); } catch (e) { /* 保存できない環境 */ } }
let nickname = loadNick();
// ---------- 部屋コード（同時参加サーバーや Claude のページで使える） ----------
let roomCode = cleanRoom(new URLSearchParams(location.search).get('room') || (() => { try { return sessionStorage.getItem('joseon.room') || ''; } catch (e) { return ''; } })());
$('room-input').value = roomCode;
const showRoomBox = () => { if (hasClaudeRoom()) $('room-box').hidden = false; };
// 部屋コードの欄はいつも出す。サーバーから開いていないときは、その旨を書く
$('room-box').hidden = false;
detectServer().then((ok) => {
  const off = !ok && !hasClaudeRoom();
  $('room-offline').hidden = !off;
  if (off) $('room-offline').textContent = xt('roomOffline');
});
showRoomBox();
setTimeout(showRoomBox, 1500);
$('room-input').addEventListener('input', () => { const v = cleanRoom($('room-input').value); if (v !== $('room-input').value) $('room-input').value = v; });
$('btn-room-new').addEventListener('click', () => { $('room-input').value = newRoomCode(); $('room-input').focus(); });
$('nick-input').value = nickname;
$('nick-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = cleanNick($('nick-input').value);
  if (!n) {
    $('nick-help').textContent = t('nickNeed');
    $('nick-help').classList.add('warn');
    $('nick-input').focus();
    return;
  }
  nickname = n;
  $('nick-input').value = n;
  saveNick(n);
  roomCode = cleanRoom($('room-input').value);
  if (roomCode && roomCode.length < 4) {
    $('room-input').focus();
    $('nick-help').textContent = t('roomTooShort');
    $('nick-help').classList.add('warn');
    return;
  }
  try { sessionStorage.setItem('joseon.room', roomCode); } catch (e) { /* 保存できない環境 */ }
  $('nick-help').classList.remove('warn');
  $('nick-help').textContent = t('nickHelp');
  if (game) game.setNick(n);
  introStep = 0; renderIntro(); show('screen-intro');
});
$('nick-form-2').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = cleanNick($('nick-input-2').value);
  if (!n) { $('nick-input-2').focus(); return; }
  nickname = n;
  saveNick(n);
  $('nick-input-2').value = n;
  $('nick-input').value = n;
  if (game) { game.setNick(n); if (game.cls) $('who-name').textContent = whoText(game.cls); }
  toast(n);
});
$('btn-next').addEventListener('click', () => {
  introStep++;
  if (introStep >= introKeys.length) goSelect(); else renderIntro();
});
$('btn-skip').addEventListener('click', goSelect);

// ---------- キャラクター選択とプロフィール ----------
function ensureGame() {
  if (game) return game;
  game = new Game($('scene'), ui);
  game.setNick(nickname);
  game.mp.connect(roomCode);
  window.__game = game; // 動作確認用
  return game;
}
function goSelect() {
  // 開いている会話・画面・暗転をすべて閉じてから、人物を選ぶ画面へ
  ui.setPrompt(null);
  $('goal-pill').hidden = true;
  dialogDone = null;
  $('dialog').hidden = true;
  for (const id of ['map-modal', 'settings-modal', 'album-modal', 'life-modal', 'shop-modal', 'bag-modal', 'confirm-modal']) { const m = $(id); if (m) m.hidden = true; }
  if (missions && missions.isOpen) missions.close();
  menu(false);
  $('fade').classList.remove('on');
  $('eyes').classList.remove('open');
  if (game) { game.talkTarget = null; game.focusPoint = null; game.entering = null; game.exiting = false; game.pendingCelebrate = 0; game.pendingAdvance = false; }
  if (game) { game.interior = null; game.action = null; game.timeWarp = null; game.hour = undefined; }
  ensureGame().showSelect(save.genders || {});
  selected = null;
  $('profile').hidden = true;
  document.getElementById('screen-select').classList.remove('has-focus');
  renderCards();
  show('screen-select');
}
// 性別（身分ごとに選べる）。既定の性別の名前は name_<身分>、もう一方は name_<身分>_<性別>
function genderOf(cls) { return (save.genders && save.genders[cls]) || DEFAULT_GENDER[cls]; }
function nameKey(base, cls, g = genderOf(cls)) { return g === DEFAULT_GENDER[cls] ? `${base}_${cls}` : `${base}_${cls}_${g}`; }
document.querySelectorAll('#pf-gender button').forEach((b) => b.addEventListener('click', () => {
  if (!selected) return;
  save.genders = { ...(save.genders || {}), [selected]: b.dataset.g };
  persist();
  game.setSelectGender(selected, b.dataset.g);
  renderCards();
  renderProfile(selected);
}));
function renderCards() {
  const wrap = $('cards');
  wrap.innerHTML = '';
  for (const cls of CLASSES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card';
    b.setAttribute('aria-pressed', String(selected === cls));
    b.dataset.cls = cls;
    b.innerHTML = `<span class="c-class"></span><span class="c-name"></span><span class="c-who"></span>`;
    b.querySelector('.c-class').textContent = t('cls_' + cls);
    b.querySelector('.c-name').textContent = t(nameKey('name', cls));
    b.querySelector('.c-who').textContent = t(nameKey('who', cls));
    b.addEventListener('click', () => selectClass(cls));
    wrap.appendChild(b);
  }
}
// 3Dの人物の足もとに身分の札を置き、見出しを頭のすぐ上に置く（毎フレーム game から呼ばれる）
function layoutSelect(list) {
  const head = document.querySelector('.select-head');
  const cards = [...document.querySelectorAll('#cards .card')];
  let top = Infinity;
  for (const it of list) {
    top = Math.min(top, it.headY);
    const c = cards.find((x) => x.dataset.cls === it.cls);
    if (!c) continue;
    c.style.left = `${Math.round(it.x)}px`;
    c.style.top = `${Math.round(it.footY + 10)}px`;
  }
  if (head && Number.isFinite(top)) head.style.top = `${Math.max(12, Math.round(top - head.offsetHeight - 14))}px`;
}
function selectClass(cls) {
  selected = cls;
  document.getElementById('screen-select').classList.add('has-focus');
  game.focusSelect(cls);
  renderCards();
  renderProfile(cls);
  $('profile').hidden = false;
}
function renderProfile(cls) {
  $('pf-class').textContent = t('cls_' + cls);
  $('pf-name').textContent = t(nameKey('name', cls));
  $('pf-who').textContent = t(nameKey('who', cls));
  document.querySelectorAll('#pf-gender button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === genderOf(cls))));
  $('pf-life-btn').textContent = lt('ui.lifeBtn');
  $('pf-role').innerHTML = hl(t('role_' + cls));
  $('pf-life').textContent = t('life_' + cls);
  const ul = $('pf-exp');
  ul.innerHTML = '';
  for (const n of [1, 2]) { const li = document.createElement('li'); li.textContent = t(`exp_${cls}_${n}`); ul.appendChild(li); }
}
$('btn-pf-back').addEventListener('click', () => { selected = null; game.focusSelect(null); $('profile').hidden = true; document.getElementById('screen-select').classList.remove('has-focus'); renderCards(); });
$('btn-pf-go').addEventListener('click', () => {
  if (!selected) return;
  save.cls = selected;
  persist();
  $('loading').hidden = false;
  // 読み込み表示を先に描いてから街を組み立てる
  requestAnimationFrame(() => setTimeout(() => {
    game.startWorld(selected, save, genderOf(selected));
    game.fp.toggle(!!save.fp);
    viewButton(!!save.fp);
    $('loading').hidden = true;
    $('who-name').textContent = whoText(selected);
    show('hud');
    showHelp(save.fp ? viewHelp() : isTouch ? t('helpTouch') : t('helpPc'));
  }, 30));
});

// ---------- 会話・お知らせ ----------
let dialogDone = null;
function openDialog(name, text, extra = '') {
  $('dialog-name').textContent = name;
  $('dialog-text').innerHTML = hl(text); // 会話の中の歴史用語も赤く
  $('dialog-extra').innerHTML = extra;
  $('dialog').hidden = false;
  $('dialog-close').focus({ preventScroll: true });
}
function closeDialog() {
  $('dialog').hidden = true;
  if (dialogDone) { const f = dialogDone; dialogDone = null; f(); }
  $('scene').focus({ preventScroll: true });
}
$('dialog-close').addEventListener('click', closeDialog);
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    menu(false);
    if (!$('dialog').hidden) closeDialog();
    if (!$('map-modal').hidden) $('map-modal').hidden = true;
    if (!$('settings-modal').hidden) $('settings-modal').hidden = true;
    if (!$('album-modal').hidden) $('album-modal').hidden = true;
    if (!$('life-modal').hidden) $('life-modal').hidden = true;
    if (!$('confirm-modal').hidden) $('confirm-modal').hidden = true;
    if (!$('shop-modal').hidden) $('shop-modal').hidden = true;
    if (!$('bag-modal').hidden) $('bag-modal').hidden = true;
    if (missions && missions.isOpen) missions.close();
  }
  // 会話中の E / Enter は「閉じる」
  if (!$('dialog').hidden && ['KeyE', 'Enter', 'Space', 'NumpadEnter'].includes(e.code) && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); closeDialog(); return; }
  // 開いている画面（屋台・持ち物など）は Esc のほか Q でも閉じられる
  if (e.code === 'KeyQ' && !e.repeat) {
    for (const id of ['shop-modal', 'bag-modal', 'life-modal', 'album-modal', 'map-modal', 'settings-modal']) if (!$(id).hidden) { $(id).hidden = true; e.stopImmediatePropagation(); }
  }
}, true);

function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}

const bldName = (b) => t(b.id === 'chimjeon' && game && game.role === 'royal_m' ? 'bld_chimjeon_m' : b.name);   // 王の時の寝殿は「王の居室」
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- ゲームから呼ばれる UI ----------
const ui = {
  onSelectCharacter: (cls) => selectClass(cls),
  onSelectLayout: (list) => layoutSelect(list),
  isModalOpen: () => !$('confirm-modal').hidden || !$('dialog').hidden || !$('map-modal').hidden || !$('settings-modal').hidden || !$('mission-modal').hidden || !$('album-modal').hidden || !$('life-modal').hidden || !$('shop-modal').hidden || !$('bag-modal').hidden,
  setPrompt(p) {
    const el = $('prompt');
    const act = $('btn-act');
    if (!p) { el.hidden = true; act.hidden = true; act._p = null; return; }
    let label = '';
    if (p.kind === 'npc') label = `${t('talk')} · ${t('npc_' + p.npc.def.role)}`;
    else if (p.kind === 'building') label = `${t('enter')} · ${bldName(p.b)}`;
    else if (p.kind === 'host') label = t('talk');
    else if (p.kind === 'exit') label = t('exit');
    else if (p.kind === 'task') label = `${dtx('ui.doTask')} · ${taskText(game.cls, game.goal.idx, game.gender).name}`;
    else if (p.kind === 'stall') label = dtx('ui.browse');
    else if (p.kind === 'morning') label = mo(p.step === 'sleep' ? 'ui.sleep' : `ui.${p.step}`);
    const mine = (p.kind === 'building' && p.b.exp && p.b.exp.cls === game.cls) || p.kind === 'task' || p.kind === 'morning';
    $('prompt-text').innerHTML = (mine ? '<span class="star">★</span> ' : '') + esc(label);
    el.hidden = false;
    el.style.left = `${Math.round(p.x)}px`;
    el.style.top = `${Math.round(p.y)}px`;
    if (isTouch) {
      act.hidden = false;
      act.textContent = p.kind === 'npc' || p.kind === 'host' ? t('talk') : p.kind === 'exit' ? t('exit') : p.kind === 'task' ? dtx('ui.doTask') : p.kind === 'stall' ? dtx('ui.browse') : p.kind === 'morning' ? mo(`ui.${p.step}`) : t('enter');
    }
  },
  onArea(id) {
    if (!save.visited.includes(id)) { save.visited.push(id); persist(); }
    $('area-pill').hidden = false;
    $('area-text').textContent = t('area_' + id);
    toast(t('area_' + id));
  },
  onGateBlocked() {
    openDialog(t('npc_guard'), t('gateBlocked'));
  },
  onTalk(role, done) {
    dialogDone = done;
    // 話しかけるたびに、ちがう話をする
    const lines = [t('line_' + role), ...talkLines(role)].filter((x) => x && !String(x).startsWith('line_'));
    talkCount[role] = ((talkCount[role] ?? -1) + 1) % Math.max(1, lines.length);
    const line = lines[talkCount[role]] || t('line_' + role);
    if (game) { game.talkTime = 0; game.talkLen = Math.min(5, 0.8 + String(line).length * 0.06); }
    openDialog(t('npc_' + role), line);
  },
  onEnter(b) {
    const name = bldName(b);
    $('area-pill').hidden = false;
    $('area-text').textContent = name;
    toast(name);
  },
  onExit() {
    const a = game.currentArea;
    $('area-pill').hidden = !a;
    $('area-text').textContent = a ? t('area_' + a) : '';
  },
  onHost(b, cls, done) {
    dialogDone = done || null;
    if (game) { game.talkTime = 0; game.talkLen = Math.min(4.5, 0.8 + String(t('line_' + b.host)).length * 0.06); }
    let extra = '';
    if (b.exp && b.exp.cls === cls) {
      const id = missionId(b.exp);
      const rec = save.missions[id];
      extra = `<strong>★ ${esc(t('expHere'))}</strong>${esc(t(`exp_${cls}_${b.exp.n}`))}`
        + (rec && rec.done ? `<span class="done-tag">${esc(mt('ui.expDone'))} · ${esc(mt('ui.score', { n: rec.score }))}</span>` : '')
        + `<br><button class="btn btn-main" id="btn-exp-start" data-mission="${id}">${esc(mt(rec && rec.done ? 'ui.expAgain' : 'ui.expStart'))}</button>`;
    } else if (b.exp) {
      extra = esc(mt('ui.expOther', { cls: t('cls_' + b.exp.cls) }));
    }
    const own = `line_in_${b.id}`; // その建物だけの話があれば、それを話す
    openDialog(t('npc_' + b.host), t(own) === own ? t('line_' + b.host) : t(own), extra);
    const start = $('btn-exp-start');
    if (start) {
      start.focus({ preventScroll: true });
      start.addEventListener('click', () => { closeDialog(); missions.open(start.dataset.mission); });
    }
  },
  toggleMap() {
    const m = $('map-modal');
    m.hidden = !m.hidden;
    if (!m.hidden) drawBigMap();
  },
  onFrame(g) { if (!$('hud-menu').hidden) drawMinimap(g); updateClock(g); updateDay(g); updateGoal(g); },
  // 会話の札の上のふちと、画面の上の表示の下のふち（px）。札がないときは null
  cardBox() {
    const d = $('dialog');
    return d.hidden ? null : { top: d.offsetTop - 16, roof: $('day-card').offsetTop + $('day-card').offsetHeight + 10 };
  },
  // 今の時間の仕事をした
  onTask(cls, idx, gender) {
    const { name, text } = taskText(cls, idx, gender);
    save.coins += TASK_COINS; save.lifePts += TASK_POINTS; save.earned.task += TASK_COINS;
    persist(); updateCoins(); updateScore();
    const reward = `<p class="task-reward"><span class="coin-ico"></span>${esc(dtx('ui.reward', { c: TASK_COINS, p: TASK_POINTS }))}</p>`;
    openDialog(`${dtx('ui.taskNow')} · ${name}`, '', `<p class="task-text">${hl(text)}</p>${reward}`);
    const left = (TASKS[roleOf(cls, gender)] || []).length - ((game.save.daily && game.save.daily.done.length) || 0);
    if (left <= 0) setTimeout(() => toast(dtx('ui.dailyAll')), 400);
  },
  onStall(stall, hour) { openShop(stall, hour); },
  // 朝の準備（起きる・着がえる・朝ご飯）
  onMorning(kind, cls, done) {
    dialogDone = done || null;
    const tag = kind === 'wake' ? mo('ui.tagLive') : kind === 'dress' ? mo('ui.tagWear') : mo('ui.tagFood');
    const title = kind === 'wake' ? mo('ui.dawn') : mo(`ui.${kind}`);
    const eater = cls === 'royal' && game.gender !== 'f' ? 'royal_m' : cls;   // 王の朝ご飯は、王女とちがう
    const text = kind === 'eat' ? mo(`${eater}.meal`) : mo(`${cls}.${kind}`);
    const dish = kind === 'eat' ? `<p class="morning-dish">${hl(mo(`${eater}.mealName`))}</p>` : '';
    openDialog(`${mo('ui.title')} · ${title}`, '', `<p class="task-text"><span class="morning-tag">${esc(tag)}</span>${hl(text)}</p>${dish}${kind !== 'wake' ? `<p class="task-reward">+2 ${esc(mt('ui.pointsShort'))}</p>` : ''}`);
  },
  // 1日の終わり：すぐに、人物を選ぶ画面にもどる
  onDayEnd() {
    goSelect();
    toast(mo('ui.dayEnd'));
  },
  onTimeSkip() { /* 表示しない */ },
  onMorningStep(step) {
    if (step >= 2) { save.lifePts = (save.lifePts || 0) + 2; persist(); updateScore(); }
    if (step === 3) toast(mo('ui.allDone'));
  },
  // キャラクター目線に切りかわった・もどった
  onView(on) {
    save.fp = on; persist();
    viewButton(on);
    toast(t(on ? 'x_viewOn' : 'x_viewOff'));
    showHelp(on ? viewHelp() : isTouch ? t('helpTouch') : t('helpPc'));
  },
  fade(on) { $('fade').classList.toggle('on', !!on); },
  // 目を覚ます：まぶたがゆっくり開く（まばたき2回）
  eyes() { const e = $('eyes'); e.classList.remove('open'); void e.offsetWidth; e.classList.add('open'); },
  onNewDay() { persist(); },
  // 同時参加している人数（自分を含む）
  onOnline(n) {
    $('online-pill').hidden = n < 1;
    $('online-text').textContent = t('online').replace('{n}', n) + (game && game.mp.code ? ` · ${t('roomShort')} ${game.mp.code}` : '');
    onlineCount = n;
  },
};

// ---------- 文化体験・ポイント・図鑑 ----------
persistGuard();
function totalPoints() { return (save.lifePts || 0) + MISSION_IDS.reduce((sum, id) => sum + ((save.missions[id] && save.missions[id].score) || 0), 0); }
function badgeCount() { return MISSION_IDS.filter((id) => save.missions[id] && save.missions[id].done).length; }
function record(id, pts) {
  const prev = save.missions[id];
  save.missions[id] = { done: true, score: Math.max(pts, (prev && prev.score) || 0) };
  if (!prev || !prev.done) { save.coins += MISSION_COINS; save.earned.exp += MISSION_COINS; updateCoins(); toast(`+${dtx('ui.coins', { n: MISSION_COINS })}`); }
  persist();
  updateScore();
}
function updateScore() {
  $('score-pts').textContent = `${totalPoints()} ${mt('ui.pointsShort')}`;
  $('score-badges').textContent = `· ${mt('ui.badgesShort')} ${badgeCount()}/${MISSION_IDS.length}`;
  $('score-pill').setAttribute('aria-label', mt('ui.album'));
}
missions = new MissionRunner($('mission-modal'), {
  onClear: (id, pts) => record(id, pts),
  onFinish: (id, pts) => { record(id, pts); missions.lastFinished = true; },
  onClose: (stuck) => { if (game) { game.refreshMarkers(); if (missions.lastFinished) { missions.lastFinished = false; game.celebrate(2.6); game.pendingAdvance = true; } else if (stuck) game.pendingReact = 'troubled'; } $('scene').focus({ preventScroll: true }); },
  getBest: () => totalPoints(),
});
window.__missions = missions; // 動作確認用
function renderAlbum() {
  $('album-title').textContent = mt('ui.album');
  $('album-hint').textContent = mt('ui.albumHint');
  $('album-total').textContent = `★ ${mt('ui.total')}${colon()}${mt('ui.score', { n: totalPoints() })} · ${mt('ui.badgesShort')} ${badgeCount()}/${MISSION_IDS.length}`;
  $('album-list').innerHTML = MISSION_IDS.map((id) => {
    const rec = save.missions[id];
    const cls = t('cls_' + missionCls(id));
    if (!rec || !rec.done) {
      return `<div class="album-item locked">${badgeSVG(id, true, 56)}<div><p class="meta">${esc(mt('ui.playAs', { cls }))}</p><h3>${esc(mt(id + '.title'))}</h3><p class="meta">${esc(mt('ui.locked'))}</p></div></div>`;
    }
    return `<div class="album-item">${badgeSVG(id, false, 56)}<div><p class="meta">${esc(cls)} · ${esc(mt('ui.score', { n: rec.score }))}</p><h3>${esc(mt(id + '.badge'))}</h3>
      <details><summary>${hl(mt(id + '.cardTitle'))}</summary><p>${hl(mt(id + '.card'))}</p></details></div></div>`;
  }).join('');
}
function openAlbum() { renderAlbum(); $('album-modal').hidden = false; }
$('btn-album').addEventListener('click', openAlbum);
$('score-pill').addEventListener('click', openAlbum);
$('album-close').addEventListener('click', () => { $('album-modal').hidden = true; });
updateScore();

// ---------- 時刻と身分別のくらし ----------
function updateCoins() {
  $('coin-text').textContent = dtx('ui.coins', { n: save.coins });
  const n = Object.values(save.bag).reduce((a, b) => a + b, 0);
  $('coin-bag').textContent = n ? ` · ${dtx('ui.bag')} ${n}` : '';
}
let lastGoal = '';
function updateGoal(g) {
  const goal = g && (g.mode === 'world' || g.mode === 'interior') ? g.goal : null;
  const el = $('goal-pill');
  if (!goal) { if (!el.hidden) el.hidden = true; lastGoal = ''; return; }
  const job = goal.kind === 'task' || goal.kind === 'next';
  const name = job ? taskText(g.cls, goal.idx, g.gender).name : goal.kind === 'morning' ? mo(goal.step === 'sleep' ? 'ui.sleep' : `ui.${goal.step}`) : goal.kind === 'home' ? mo('ui.goHome') : t(goal.b.name);
  const label = goal.kind === 'next' ? mo('ui.next') : job || (goal.kind === 'morning' && goal.step !== 'out') ? xt('mission') : dtx('ui.target');
  // 画面上での行き先の向き（カメラから見て）
  const inside = g.mode === 'interior' && g.interior;
  const p = inside ? g.interior.player.position : g.player.position;
  const cy = inside ? g.icam.yaw : g.cam.yaw;
  const ang = Math.atan2(goal.x - p.x, goal.z - p.z) - Math.atan2(-Math.sin(cy), -Math.cos(cy));
  $('goal-arrow').style.transform = `rotate(${(-ang * 180) / Math.PI - 90}deg)`;
  const key = `${goal.kind}|${name}|${goal.dist}|${document.documentElement.lang}`;
  if (key === lastGoal) return;
  lastGoal = key;
  el.hidden = false;
  $('goal-label').textContent = label;
  $('goal-name').textContent = name;
  $('goal-ico').innerHTML = missionSVG(job ? taskAction(roleOf(g.cls, g.gender), goal.idx, g.gender).act : goal.kind === 'morning' ? goal.step : 'home');
  $('goal-count').textContent = goal.kind === 'next' ? `${goal.at}:00` : '0/1';
  $('goal-dist').textContent = goal.dist > 1 ? dtx('ui.toGo', { m: goal.dist }) : '';
  el.querySelector('.goal-way').hidden = !(goal.dist > 1);
}
// ---------- 1日の予定（画面の上） ----------
function updateDay(g) {
  if (!g || g.hour === undefined || !g.cls) return;
  const role = roleOf(g.cls, g.gender), list = TASKS[role] || [], done = (g.save.daily && g.save.daily.cls === role && g.save.daily.done) || [];
  const now = currentTask(role, g.hour), key = `${role}|${now}|${done.join()}|${document.documentElement.lang}`;
  if (key === lastDay) return;
  lastDay = key;
  $('day-title').textContent = xt('day_' + role);
  $('day-steps').innerHTML = list.map((_, i) => {
    const [a, b] = taskHours(role, i), fin = done.includes(i), cur = i === now;
    return `<li class="${fin ? 'done' : ''}${cur ? ' now' : ''}"${cur ? ' aria-current="step"' : ''}><span class="dot">${fin ? '<svg viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2 8.8-9.2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</span><span class="step"><b>${esc(xt('hours', { a, b }))}</b><span>${esc(taskText(g.cls, i, g.gender).name.replace(/（[^）]*）$/, ''))}</span></span></li>`;
  }).join('');
}
// ---------- 市場の屋台と持ち物 ----------
let shopStall = null, shopHour = 0;
function openShop(stall, hour) {
  shopStall = stall; shopHour = hour;
  renderShop();
  $('shop-modal').hidden = false;
}
function renderShop() {
  const open = inHours(MARKET_OPEN, game ? game.hour : shopHour);
  $('shop-title').textContent = dtx('ui.shop');
  $('shop-welcome').textContent = `${t('npc_merchant')}「${dtx('ui.welcome')}」`;
  $('shop-note').textContent = open ? dtx('ui.shopNote') : dtx('ui.closed');
  $('shop-wallet').innerHTML = `<span class="coin-ico"></span>${esc(dtx('ui.wallet'))}${colon()}<b>${esc(dtx('ui.coins', { n: save.coins }))}</b>`;
  const list = ITEMS.filter((it) => it.kind === shopStall.kind);
  $('shop-list').innerHTML = list.map((it) => {
    const [name, desc] = itemText(it.id);
    const have = save.bag[it.id] || 0;
    const can = open && save.coins >= it.price;
    return `<li class="shop-item"><span class="shop-pic">${itemSVG(it.id)}</span><span class="shop-info"><b>${esc(name)}</b><small>${hl(desc)}</small>${have ? `<em class="shop-have">${esc(dtx('ui.bag'))} ×${have}</em>` : ''}</span>`
      + `<button class="btn btn-main shop-buy" data-id="${it.id}" ${can ? '' : 'disabled'} title="${can ? '' : esc(open ? dtx('ui.notEnough') : dtx('ui.closed'))}"><span class="coin-ico"></span>${esc(dtx('ui.price', { n: it.price }))}<span class="shop-buy-label">${esc(dtx('ui.buy'))}</span></button></li>`;
  }).join('');
}
$('shop-list').addEventListener('click', (e) => {
  const b = e.target.closest('.shop-buy');
  if (!b || b.disabled) return;
  const it = ITEMS.find((x) => x.id === b.dataset.id);
  if (!it || save.coins < it.price || !inHours(MARKET_OPEN, game.hour)) return;
  save.coins -= it.price;
  save.bag[it.id] = (save.bag[it.id] || 0) + 1;
  persist(); updateCoins();
  toast(dtx('ui.bought', { item: itemText(it.id)[0] }));
  renderShop();
});
$('shop-close').addEventListener('click', () => { $('shop-modal').hidden = true; $('scene').focus({ preventScroll: true }); });
function openBag() {
  $('bag-title').textContent = dtx('ui.bag');
  $('bag-wallet').innerHTML = `<span class="coin-ico"></span>${esc(dtx('ui.wallet'))}${colon()}<b>${esc(dtx('ui.coins', { n: save.coins }))}</b> <small>(${esc(dtx('ui.moneyFrom', { a: save.earned.task, b: save.earned.exp }))})</small>`;
  const owned = ITEMS.filter((it) => save.bag[it.id]);
  $('bag-list').innerHTML = owned.length ? owned.map((it) => {
    const [name, desc] = itemText(it.id);
    return `<li class="shop-item"><span class="shop-pic">${itemSVG(it.id)}</span><span class="shop-info"><b>${esc(name)} ×${save.bag[it.id]}</b><small>${hl(desc)}</small></span></li>`;
  }).join('') : `<li class="shop-empty">${esc(dtx('ui.bagEmpty'))}</li>`;
  $('bag-modal').hidden = false;
}
$('coin-pill').addEventListener('click', openBag);
$('bag-close').addEventListener('click', () => { $('bag-modal').hidden = true; $('scene').focus({ preventScroll: true }); });
$('goal-pill').addEventListener('click', () => $('clock-pill').click());
document.querySelectorAll('#emote-bar .emote-btn').forEach((b) => b.addEventListener('click', () => { if (game) game.doEmote(b.dataset.emote); $('scene').focus({ preventScroll: true }); }));
function updateClock(g) {
  if (!g || g.hour === undefined) return;
  const h = g.hour;
  const key = `${Math.floor(h * 6)}|${roleOf(g.cls, g.gender)}|${document.documentElement.lang}`; // 10分ごとに書き換える
  if (key === lastClock) return;
  lastClock = key;
  $('clock-text').textContent = clockText(h);
  // 昼は太陽、夕方は夕日、夜は月の印
  const ico = h >= 5 && h < 17 ? 'sun' : h >= 17 && h < 19.5 ? 'dusk' : 'moon';
  $('clock-ico').className = `clock-ico ${ico}`;
}
let lifeTab = null;
function hourRange(a, b) {
  const f = (x) => `${String(x % 24).padStart(2, '0')}:00`;
  return `${f(a)}–${f(b)}`;
}
function renderLife() {
  const cur = lifeTab || (game && game.cls) || 'royal';
  $('life-title').textContent = lt('ui.lifeTitle');
  const tabs = $('life-tabs');
  tabs.innerHTML = '';
  for (const cls of CLASSES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(cls === cur));
    b.textContent = t('cls_' + cls);
    b.addEventListener('click', () => { lifeTab = cls; renderLife(); });
    tabs.appendChild(b);
  }
  const h = game && game.hour !== undefined ? game.hour : -1;
  const key = roleOf(cur, genderOf(cur));   // 両班は、男性と女性で予定がちがう
  const nowIdx = h >= 0 ? scheduleIndex(key, h) : -1;
  const rows = SCHEDULE_HOURS[key].map(([a, b], i) => `
    <li class="sch-row ${i === nowIdx ? 'now' : ''}">
      <div class="sch-time"><b>${esc(hourRange(a, b))}</b><span>${esc(shichenOf(a))}</span>${i === nowIdx ? `<em>${esc(lt('ui.now'))}</em>` : ''}</div>
      <p class="sch-act">${hl(lt(`sched.${key}.${i}`))}</p>
      ${game && game.hour !== undefined ? `<button type="button" class="sch-go" data-h="${a}">${esc(lt('ui.goTime'))}</button>` : ''}
    </li>`).join('');
  $('life-body').innerHTML = `
    <section class="life-sec"><h3>${esc(lt('ui.housing'))}</h3><p>${hl(lt(`housing.${cur}`))}</p></section>
    <section class="life-sec"><h3>${esc(lt('ui.schedule'))}</h3><ol class="sch-list">${rows}</ol>
    <p class="life-note">${esc(lt('ui.note'))} ${esc(lt('ui.timeNote'))}</p></section>`;
  $('life-body').querySelectorAll('.sch-go').forEach((btn) => btn.addEventListener('click', () => {
    if (!game) return;
    // その時間を体験する：（ちがう身分の表なら、その人物になって）その時間の街へ行く
    const cls = lifeTab || game.cls;
    $('life-modal').hidden = true;
    if (cls !== game.cls) { selected = cls; save.cls = cls; persist(); game.skipMorning = true; game.startWorld(cls, save, genderOf(cls)); game.skipMorning = false; $('who-name').textContent = whoText(cls); }
    game.jumpToHour((+btn.dataset.h + 0.25) % 24);
    lastClock = '';
    toast(clockText(game.hour));
  }));
}
function openLife() { lifeTab = (game && game.cls) || lifeTab; renderLife(); $('life-modal').hidden = false; }
$('clock-pill').addEventListener('click', openLife);
$('pf-life-btn').addEventListener('click', () => { lifeTab = selected || lifeTab; renderLife(); $('life-modal').hidden = false; });
$('life-close').addEventListener('click', () => { $('life-modal').hidden = true; });

// タッチ用の「調べる」ボタン
$('btn-act').addEventListener('click', () => { if (game) game.activate(); });
$('btn-map').addEventListener('click', () => ui.toggleMap());
$('minimap').addEventListener('click', () => { menu(false); ui.toggleMap(); });
$('map-close').addEventListener('click', () => ui.toggleMap());
$('btn-settings').addEventListener('click', () => { $('nick-input-2').value = nickname; $('settings-modal').hidden = false; });
$('settings-close').addEventListener('click', () => { $('settings-modal').hidden = true; });
// キャラクター目線の切りかえ（V キーでも）
function viewHelp() { return t(isTouch ? 'x_viewTouch' : 'x_viewPc'); }
function showHelp(text) {
  const help = $('help');
  help.textContent = text;
  help.classList.remove('fade');
  clearTimeout(help._t);
  help._t = setTimeout(() => help.classList.add('fade'), 12000);
}
function viewButton(on) { $('btn-hud-view').setAttribute('aria-pressed', String(on)); }
$('btn-hud-view').addEventListener('click', () => { if (game && !ui.isModalOpen()) game.setView(); $('scene').focus({ preventScroll: true }); });
// 右上のメニュー：地図・図鑑・設定・お金・あいさつなど
function menu(on) { $('hud-menu').hidden = !on; $('btn-menu').setAttribute('aria-expanded', String(on)); $('btn-menu').classList.toggle('open', on); }
$('btn-menu').addEventListener('click', () => { menu($('hud-menu').hidden); $('scene').focus({ preventScroll: true }); });
$('scene').addEventListener('pointerdown', () => menu(false));
$('hud-menu').addEventListener('click', (e) => { if (e.target.closest('button')) menu(false); });
// 画面の「キャラクターを変える」「最初からやり直す」
$('btn-hud-char').addEventListener('click', () => {
  if (game.interior) game.exitBuilding();
  goSelect();
});
$('btn-hud-restart').addEventListener('click', () => { $('confirm-modal').hidden = false; $('confirm-no').focus(); });
$('confirm-no').addEventListener('click', () => { $('confirm-modal').hidden = true; });
$('confirm-yes').addEventListener('click', () => {
  try {
    for (const k of ['joseon.save', 'joseon.nick']) localStorage.removeItem(k);
    sessionStorage.removeItem('joseon.room');
  } catch (e) { /* 消せない環境 */ }
  location.href = location.pathname + location.search.replace(/([?&])room=[^&]*&?/, '$1').replace(/[?&]$/, '');
});
$('btn-change-char').addEventListener('click', () => {
  $('settings-modal').hidden = true;
  if (game.interior) game.exitBuilding();
  goSelect();
});
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true; }));

// ---------- 地図 ----------
const roads = [[-3, 3, -26, 58], [3, 49, 6.5, 10], [-73, -3, 26.6, 30.4], [-12, 42, 30.5, 33], [3, 38, 20.6, 25.9], [35.2, 38.6, 8.5, 20.6]];
function mapTransform(w, h, pad = 24) {
  const b = WORLD_BOUNDS;
  const s = Math.min((w - pad * 2) / (b.maxX - b.minX), (h - pad * 2) / (b.maxZ - b.minZ));
  const ox = (w - (b.maxX - b.minX) * s) / 2, oz = (h - (b.maxZ - b.minZ) * s) / 2;
  return { s, X: (x) => ox + (x - b.minX) * s, Z: (z) => oz + (z - b.minZ) * s };
}
function fontFamily() { return getComputedStyle(document.body).fontFamily; }

function drawWorldMap(ctx, X, Z, s, g, labels) {
  // エリア
  for (const a of AREAS) {
    const visited = save.visited.includes(a.id);
    ctx.fillStyle = a.color;
    ctx.globalAlpha = visited ? 0.9 : 0.45;
    ctx.beginPath(); ctx.roundRect(X(a.x0), Z(a.z0), (a.x1 - a.x0) * s, (a.z1 - a.z0) * s, 10 * (s / 6)); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 道
  ctx.fillStyle = '#ead8b5';
  for (const [x0, x1, z0, z1] of roads) ctx.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s);
  // 建物
  if (g && g.world) {
    ctx.fillStyle = 'rgba(110,80,60,0.55)';
    for (const c of g.world.colliders) {
      if (c.h < 4) continue;
      ctx.beginPath(); ctx.roundRect(X(c.x0), Z(c.z0), Math.max(2, (c.x1 - c.x0) * s), Math.max(2, (c.z1 - c.z0) * s), 2); ctx.fill();
    }
  }
  // 自分の体験場所
  if (g && g.cls) {
    for (const b of BUILDINGS) {
      if (!b.exp || b.exp.cls !== g.cls) continue;
      ctx.fillStyle = '#b3dfea'; ctx.strokeStyle = '#5fa9bd'; ctx.lineWidth = Math.max(2, s * 0.4);
      ctx.beginPath(); ctx.arc(X(b.x), Z(b.z), Math.max(labels ? 14 : 7, s * 1.6), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  // エリア名
  if (labels) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const a of AREAS) {
      const cx = X((a.x0 + a.x1) / 2), cy = Z(a.id === 'palace' ? a.z0 + 22 : (a.z0 + a.z1) / 2);
      const fs = Math.max(26, Math.round(s * 3));
      ctx.font = `700 ${fs}px ${fontFamily()}`;
      const text = t('area_' + a.id);
      const w = ctx.measureText(text).width + fs * 1.1;
      ctx.fillStyle = 'rgba(255,250,243,0.94)';
      ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - fs * 0.85, w, fs * 1.7, fs * 0.85); ctx.fill();
      ctx.fillStyle = '#4a3426';
      ctx.fillText(text, cx, cy + 1);
    }
  }
  // ほかの参加者（街にいる人だけ）
  if (g && g.mp) {
    ctx.fillStyle = '#5fa9bd'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, s * 0.3);
    for (const r of g.mp.remotes.values()) {
      if (r.where !== 'w') continue;
      ctx.beginPath(); ctx.arc(X(r.tx), Z(r.tz), Math.max(labels ? 9 : 4.5, s * 1.1), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  // プレイヤー
  if (g && g.player) {
    const p = g.interior ? g.returnPos : g.player.position;
    const yaw = g.interior ? 0 : g.player.rotation.y;
    ctx.save();
    ctx.translate(X(p.x), Z(p.z));
    ctx.rotate(-yaw + Math.PI);
    ctx.fillStyle = '#f0af3f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, s * 0.5);
    const r = Math.max(labels ? 16 : 8, s * 1.8);
    ctx.beginPath(); ctx.moveTo(0, -r * 1.3); ctx.lineTo(r, r); ctx.lineTo(0, r * 0.5); ctx.lineTo(-r, r); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawMinimap(g) {
  const c = $('minimap');
  const ctx = c.getContext('2d');
  const w = c.width, h = c.height;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#cfe6c3'; ctx.fillRect(0, 0, w, h);
  const s = 3.2;
  const p = g.interior ? g.returnPos : g.player.position;
  const X = (x) => w / 2 + (x - p.x) * s, Z = (z) => h / 2 + (z - p.z) * s;
  drawWorldMap(ctx, X, Z, s, g, false);
  ctx.restore();
}

let mapAreas = [];
function drawBigMap() {
  const c = $('bigmap');
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#cfe6c3'; ctx.fillRect(0, 0, c.width, c.height);
  const { s, X, Z } = mapTransform(c.width, c.height);
  drawWorldMap(ctx, X, Z, s, game, true);
  mapAreas = AREAS.map((a) => ({ id: a.id, x0: X(a.x0), x1: X(a.x1), z0: Z(a.z0), z1: Z(a.z1) }));
}
$('bigmap').addEventListener('click', (e) => {
  const c = $('bigmap');
  const r = c.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * c.width, y = ((e.clientY - r.top) / r.height) * c.height;
  const hit = mapAreas.find((a) => x > a.x0 && x < a.x1 && y > a.z0 && y < a.z1);
  if (!hit || !save.visited.includes(hit.id) || !game || game.interior) return;
  game.teleport(hit.id);
  $('map-modal').hidden = true;
  toast(t('area_' + hit.id));
});

// ---------- 歴史用語の意味（赤い文字を押すと出る） ----------
const termPop = document.createElement('div');
termPop.id = 'term-pop'; termPop.hidden = true; termPop.setAttribute('role', 'tooltip');
document.getElementById('ui').appendChild(termPop);
document.addEventListener('click', (e) => {
  const el = e.target.closest && e.target.closest('.term');
  if (!el) { termPop.hidden = true; return; }
  e.preventDefault(); e.stopPropagation();
  const m = meaning(el.textContent);
  termPop.innerHTML = m ? `<b>${esc(m.name)}</b><span>${esc(m.text)}</span>` : `<b>${esc(el.textContent)}</b>`;
  termPop.hidden = false;
  const r = el.getBoundingClientRect();
  const w = Math.min(320, innerWidth - 16);
  termPop.style.width = `${w}px`;
  termPop.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  const below = r.bottom + 8, h = termPop.offsetHeight;
  termPop.style.top = `${below + h > innerHeight - 8 ? r.top - h - 8 : below}px`;
}, true);
addEventListener('keydown', (e) => { if (e.code === 'Escape') termPop.hidden = true; });


