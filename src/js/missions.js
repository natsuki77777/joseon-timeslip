// 文化体験：ミッション → 達成（ポイント・バッジ）→ 解説カード → クイズ3問 → 結果
// 画面は #mission-modal の中に描く。言語を切り替えても render() で描き直せる。
import { quizSVG } from './illust.js';
import { quizImage, quizClip, dishImage, royalTableImage, portraitImage } from './snapshot.js';
import { mt, colon } from './missions-text.js';
import { hl } from './terms.js';

const MISSION_IDS = ['royal_1', 'royal_2', 'yangban_1', 'yangban_2', 'jungin_1', 'jungin_2', 'commoner_1', 'commoner_2'];
const missionId = (exp) => `${exp.cls}_${exp.n}`;
const missionCls = (id) => id.split('_')[0];

// バッジの図柄（漢字1文字）と色
const META = {
  royal_1: { glyph: '禮', color: '#f0af3f' },
  royal_2: { glyph: '膳', color: '#e58a5a' },
  yangban_1: { glyph: '天', color: '#7fb3c8' },
  yangban_2: { glyph: '筆', color: '#5fa9bd' },
  jungin_1: { glyph: '醫', color: '#6fa7a0' },
  jungin_2: { glyph: '譯', color: '#8d84b8' },
  commoner_1: { glyph: '錢', color: '#c9a77a' },
  commoner_2: { glyph: '訓', color: '#9cc58f' },
};

const POINTS_CLEAR = 100, POINTS_BONUS = 50, POINTS_QUIZ = 10;

function badgeSVG(id, locked = false, size = 72) {
  const m = META[id];
  const c = locked ? '#d9cfc3' : m.color;
  const g = locked ? '?' : m.glyph;
  return `<svg class="badge-svg" width="${size}" height="${size}" viewBox="0 0 72 72" aria-hidden="true">
    <circle cx="36" cy="36" r="34" fill="${c}"/>
    <circle cx="36" cy="36" r="27" fill="#fffaf3" opacity="${locked ? 0.55 : 0.95}"/>
    <circle cx="36" cy="36" r="27" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="3 3"/>
    <text x="36" y="37" text-anchor="middle" dominant-baseline="central" font-size="28" font-weight="700" fill="${locked ? '#b5a898' : '#4a3426'}" font-family="'Noto Serif KR','Noto Serif JP','Hiragino Mincho ProN',serif">${g}</text>
  </svg>`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const range = (n) => [...Array(n).keys()];

// ハングルの組み立て
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const compose = (l, v, tl) => String.fromCharCode(0xac00 + (CHO.indexOf(l) * 21 + JUNG.indexOf(v)) * 28 + JONG.indexOf(tl));
const decompose = (s) => { const c = s.charCodeAt(0) - 0xac00; return [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], JONG[c % 28]]; };
const PAL = { lead: [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅎ'], vowel: [...'ㅏㅓㅗㅜㅡㅣ'], tail: ['', 'ㄴ', 'ㄹ', 'ㅁ', 'ㅇ'] };

// 千字文の最初の2句（韓国語の訓と音）
const CHEONJA = [
  { h: ['天', '地', '玄', '黃'], k: ['하늘 천', '따 지', '검을 현', '누를 황'] },
  { h: ['宇', '宙', '洪', '荒'], k: ['집 우', '집 주', '넓을 홍', '거칠 황'] },
];
const ROYAL_SIDES = ['east', 'west', 'east', 'west', 'east', 'west'];

class MissionRunner {
  constructor(modal, { onClear, onFinish, onClose, getBest }) {
    this.modal = modal;
    this.title = modal.querySelector('#ms-title');
    this.icon = modal.querySelector('#ms-icon');
    this.body = modal.querySelector('#ms-body');
    this.cb = { onClear, onFinish, onClose, getBest };
    this.s = null;
    modal.querySelector('#ms-close').addEventListener('click', () => this.close());
    this.body.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el || el.disabled) return;
      this.act(el.dataset.act, el.dataset.i !== undefined ? +el.dataset.i : null, el);
    });
  }
  get isOpen() { return !this.modal.hidden; }

  open(id) {
    this.s = { id, step: 'intro', mistakes: 0, msg: null, g: this.initGame(id), quiz: null, qi: 0, quizPts: 0, clearPts: 0 };
    this.modal.hidden = false;
    this.render();
    const first = this.body.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }
  close() {
    const s = this.s, stuck = !!s && (s.mistakes > 0 || !!(s.quiz && s.quiz.wrong.size));   // まちがえた所があった
    this.modal.hidden = true;
    this.s = null;
    this.cb.onClose && this.cb.onClose(stuck);
  }
  T(k, v) { return mt(`${this.s.id}.${k}`, v); }
  U(k, v) { return mt(`ui.${k}`, v); }

  initGame(id) {
    switch (id) {
      case 'royal_1': return { sel: null, placed: {}, order: shuffle(range(6)) };
      case 'royal_2': return { on: new Set(), phase: 'set', opts: shuffle(range(3)), wrong: new Set() };
      case 'yangban_1': return { line: 0, next: 0, tiles: CHEONJA.map(() => shuffle(range(4))), lineDone: false };
      case 'yangban_2': return { found: new Set(), wrong: new Set(), order: shuffle(range(8)) };
      case 'jungin_1': case 'jungin_2': return { i: 0, wrong: new Set() };
      case 'commoner_1': return { i: 0, n: 0 };
      case 'commoner_2': return { w: 0, s: 0, lead: null, vowel: null, tail: '' };
      default: return {};
    }
  }

  // ---------- 操作 ----------
  mistake(msg) { this.s.mistakes++; this.s.msg = { kind: 'bad', text: msg }; this.shake = true; }
  act(a, i, el) {
    const s = this.s, g = s.g;
    if (!s) return;
    s.msg = null; this.shake = false;
    if (a === 'begin') s.step = 'play';
    else if (a === 'toCard') s.step = 'card';
    else if (a === 'toQuiz') { s.step = 'quiz'; s.qi = 0; this.newQuestion(); }
    else if (a === 'answer') this.answer(i);
    else if (a === 'nextQ') { s.qi++; if (s.qi >= 3) this.finishQuiz(); else this.newQuestion(); }
    else if (a === 'finish') { this.close(); return; }
    else this.playAct(a, i);
    this.render();
  }
  playAct(a, i) {
    const s = this.s, g = s.g;
    switch (s.id) {
      case 'royal_1':
        if (a === 'pick') g.sel = i;
        else if (a === 'zone') {
          const side = i === 0 ? 'west' : 'east';
          if (g.sel == null) { s.msg = { kind: 'info', text: this.T('pick') }; break; }
          if (ROYAL_SIDES[g.sel] === side) { g.placed[g.sel] = side; g.sel = null; if (Object.keys(g.placed).length === 6) this.clear(); }
          else this.mistake(this.T('hint'));
        }
        break;
      case 'royal_2':
        if (a === 'dish') { if (g.on.has(i)) g.on.delete(i); else g.on.add(i); }
        else if (a === 'serve') { if (g.on.size === 12) g.phase = 'taste'; else this.mistake(this.T('hint', { n: g.on.size })); }
        else if (a === 'taste') { if (i === 0) g.phase = 'tasted'; else { g.wrong.add(i); this.mistake(this.T('q2hint')); } }
        else if (a === 'tasted') this.clear();
        break;
      case 'yangban_1':
        if (a === 'tile') {
          if (i === g.next) { g.next++; if (g.next === 4) g.lineDone = true; }
          else this.mistake(this.T('hint'));
        } else if (a === 'nextLine') {
          if (g.line === CHEONJA.length - 1) this.clear();
          else { g.line++; g.next = 0; g.lineDone = false; }
        }
        break;
      case 'yangban_2':
        if (a === 'item') {
          if (i < 4) { g.found.add(i); if (g.found.size === 4) this.clear(); }
          else { g.wrong.add(i); this.mistake(this.T('hint')); }
        }
        break;
      case 'jungin_1': case 'jungin_2': {
        const cases = this.T('cases');
        if (a === 'opt') {
          if (i === cases[g.i].ok) {
            g.i++; g.wrong = new Set();
            s.msg = { kind: 'good', text: this.U('correct') };
            if (g.i >= cases.length) this.clear();
          } else { g.wrong.add(i); this.mistake(this.T('hint')); }
        }
        break;
      }
      case 'commoner_1': {
        const o = this.T('orders')[g.i];
        if (a === 'coin') g.n += i;
        else if (a === 'reset') g.n = 0;
        else if (a === 'pay') {
          if (g.n === o.p) { g.i++; g.n = 0; s.msg = { kind: 'good', text: this.U('correct') }; if (g.i >= 3) this.clear(); }
          else this.mistake(this.T('hint', { p: o.p, n: g.n }));
        }
        break;
      }
      case 'commoner_2': {
        const word = this.T('words')[g.w].w;
        if (a === 'lead') g.lead = PAL.lead[i];
        else if (a === 'vowel') g.vowel = PAL.vowel[i];
        else if (a === 'tail') g.tail = PAL.tail[i];
        else if (a === 'write') {
          const want = word[g.s];
          const got = g.lead && g.vowel ? compose(g.lead, g.vowel, g.tail) : '';
          if (got === want) {
            g.s++; g.lead = g.vowel = null; g.tail = '';
            if (g.s >= word.length) { g.w++; g.s = 0; if (g.w >= this.T('words').length) { this.clear(); break; } }
            s.msg = { kind: 'good', text: this.U('correct') };
          } else {
            const parts = decompose(want).filter(Boolean).join(' + ');
            this.mistake(this.T('hint', { s: want, parts }));
          }
        }
        break;
      }
    }
  }
  clear() {
    const s = this.s;
    s.step = 'clear';
    s.clearPts = POINTS_CLEAR + (s.mistakes === 0 ? POINTS_BONUS : 0);
    s.msg = null;
    this.cb.onClear && this.cb.onClear(s.id, s.clearPts);
  }
  newQuestion() {
    const s = this.s;
    s.quiz = { order: shuffle(range(3)), wrong: new Set(), solved: false };
  }
  answer(i) {
    const s = this.s, q = this.T('quiz')[s.qi];
    if (s.quiz.solved) return;
    if (i === q.ok) {
      s.quiz.solved = true;
      if (s.quiz.wrong.size === 0) s.quizPts += POINTS_QUIZ;
    } else s.quiz.wrong.add(i);
  }
  finishQuiz() {
    const s = this.s;
    s.step = 'result';
    this.cb.onFinish && this.cb.onFinish(s.id, s.clearPts + s.quizPts);
  }

  // ---------- 描画 ----------
  // 3Dで撮った絵（撮れないときは何も出さない）
  pic(make, cls = '') {
    let url = '';
    try { url = make(); } catch (e) { url = ''; }
    return url ? `<img class="${cls}" src="${url}" alt="" draggable="false">` : '';
  }
  quizPic(id, qi) {
    let url = '';
    try { url = quizImage(id, qi); } catch (e) { url = ''; }
    return url ? `<img src="${url}" alt="" draggable="false">` : quizSVG(id, qi);
  }
  render() {
    const s = this.s;
    if (!s) return;
    this.title.textContent = this.T('title');
    this.icon.innerHTML = badgeSVG(s.id, false, 40);
    let html = '';
    if (s.step === 'intro') {
      html = `<p class="ms-label">${esc(this.U('mission'))}</p><p class="ms-goal">${hl(this.T('goal'))}</p>
        <p class="ms-label">${esc(this.U('how'))}</p><p class="ms-how">${hl(this.T('how'))}</p>
        <div class="ms-actions"><button class="btn btn-main" data-act="begin">${esc(this.U('begin'))}</button></div>`;
    } else if (s.step === 'play') {
      html = `<p class="ms-goal small">${hl(this.T('goal'))}</p>${this.renderGame()}`;
      if (s.msg) html += `<p class="ms-msg ${s.msg.kind}" role="status">${s.msg.kind === 'bad' ? `<strong>${esc(this.U('hint'))}</strong>` : ''}${hl(s.msg.text)}</p>`;
    } else if (s.step === 'clear') {
      html = `<div class="ms-clear">
          <div class="ms-illust playing" data-clip="${s.id}:${s.id === 'royal_2' ? 2 : 0}">${this.quizPic(s.id, s.id === 'royal_2' ? 2 : 0)}</div>
          <div class="ms-badge pop">${badgeSVG(s.id, false, 112)}</div>
          <p class="ms-big">${esc(this.U('clear'))}</p>
          <p class="ms-pts">${esc(this.U('pts', { n: POINTS_CLEAR }))}${s.clearPts > POINTS_CLEAR ? ` <span class="ms-bonus">${esc(this.U('bonus'))} ${esc(this.U('pts', { n: POINTS_BONUS }))}</span>` : ''}</p>
          <p class="ms-badge-name">${esc(this.U('badgeGet'))}${colon()}<strong>${esc(this.T('badge'))}</strong></p>
        </div>
        <div class="ms-actions"><button class="btn btn-main" data-act="toCard">${esc(this.U('toCard'))}</button></div>`;
    } else if (s.step === 'card') {
      html = `<article class="ms-card">
          <p class="ms-label">${esc(this.U('cardHead'))}</p>
          <h3>${hl(this.T('cardTitle'))}</h3>
          <p>${hl(this.T('card'))}</p>
        </article>
        <div class="ms-actions"><button class="btn btn-main" data-act="toQuiz">${esc(this.U('toQuiz'))}</button></div>`;
    } else if (s.step === 'quiz') {
      const q = this.T('quiz')[s.qi], z = s.quiz;
      html = `<p class="ms-label">${esc(this.U('quizN', { i: s.qi + 1 }))}</p><div class="ms-illust${z.solved ? ' playing' : ''}">${this.quizPic(s.id, s.qi)}${z.solved ? '<span class="ms-play" aria-hidden="true">▶</span>' : ''}</div><p class="ms-q">${hl(q.q)}</p><div class="ms-opts">`;
      for (const k of z.order) {
        const cls = z.solved && k === q.ok ? 'ok' : z.wrong.has(k) ? 'no' : '';
        html += `<button class="ms-opt ${cls}" data-act="answer" data-i="${k}" ${z.solved || z.wrong.has(k) ? 'disabled' : ''}>${esc(q.a[k])}</button>`;
      }
      html += '</div>';
      if (z.solved) html += `<p class="ms-msg good" role="status"><strong>${esc(this.U('correct'))}</strong>${hl(q.ex)}</p><div class="ms-actions"><button class="btn btn-main" data-act="nextQ">${esc(this.U('next'))}</button></div>`;
      else if (z.wrong.size) html += `<p class="ms-msg bad" role="status"><strong>${esc(this.U('wrong'))}</strong>${hl(q.ex)} ${esc(this.U('retry'))}</p>`;
    } else if (s.step === 'result') {
      const best = this.cb.getBest ? this.cb.getBest() : null;
      html = `<div class="ms-clear">
          ${s.id === 'royal_1' ? `<div class="ms-illust playing" data-clip="royal_1:3">${this.quizPic('royal_1', 3)}</div>` : ''}
          <div class="ms-badge">${badgeSVG(s.id, false, 96)}</div>
          <p class="ms-big">${esc(this.U('result'))}</p>
          <p class="ms-pts">${esc(this.U('score', { n: s.clearPts + s.quizPts }))}</p>
          ${best != null ? `<p class="ms-badge-name">${esc(this.U('total'))}${colon()}<strong>${esc(this.U('score', { n: best }))}</strong></p>` : ''}
        </div>
        <div class="ms-actions"><button class="btn btn-main" data-act="finish">${esc(this.U('finish'))}</button></div>`;
    }
    this.body.innerHTML = html;
    // 正解したら、その場面が本当に動き出す（3Dの絵を順に出す）
    clearInterval(this.clipTimer);
    const clipEl = this.body.querySelector('.ms-illust[data-clip]');
    if ((s.step === 'quiz' && s.quiz && s.quiz.solved) || clipEl) {
      const img = this.body.querySelector('.ms-illust img');
      let frames = [];
      const [cid, cq] = clipEl ? clipEl.dataset.clip.split(':') : [s.id, s.qi];
      try { frames = quizClip(cid, +cq); } catch (e) { frames = []; }
      if (img && frames.length > 1) {
        let i = 0;
        this.clipTimer = setInterval(() => { if (!img.isConnected) { clearInterval(this.clipTimer); return; } i = (i + 1) % frames.length; img.src = frames[i]; }, 110);
      }
    }
    if (this.shake) {
      const card = this.modal.querySelector('.modal-card');
      card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      this.shake = false;
    }
  }

  renderGame() {
    const s = this.s, g = s.g;
    const btn = (act, i, label, cls = '', dis = false) => `<button class="${cls}" data-act="${act}" data-i="${i}" ${dis ? 'disabled' : ''}>${label}</button>`;
    switch (s.id) {
      case 'royal_1': {
        const items = this.T('items');
        const zone = (k, side) => `<button class="ms-zone" data-act="zone" data-i="${k}"><span class="ms-zone-name">${esc(this.T(side))}</span>
          ${range(6).filter((n) => g.placed[n] === side).map((n) => `<span class="ms-chip placed">${this.pic(() => portraitImage(ROYAL_SIDES[n] === 'east' ? 'civil' : 'military'), 'ms-pt')}${esc(items[n])}</span>`).join('')}</button>`;
        return `<div class="ms-court"><div class="ms-north">${esc(this.T('north'))}</div>${zone(0, 'west')}<div class="ms-path" aria-hidden="true"></div>${zone(1, 'east')}</div>
          <div class="ms-pool">${g.order.filter((n) => !g.placed[n]).map((n) => btn('pick', n, `${this.pic(() => portraitImage(ROYAL_SIDES[n] === 'east' ? 'civil' : 'military'), 'ms-pt')}${esc(items[n])}`, `ms-chip ${g.sel === n ? 'sel' : ''}`)).join('')}</div>`;
      }
      case 'royal_2': {
        const d = this.T('dishes');
        if (g.phase === 'tasted') {
          // 正解：尚宮が本当に毒見（気味）をしてから、王が食べる
          const a = this.T('q2a');
          return `<p class="ms-q">${hl(this.T('q2'))}</p><p class="ms-msg good">✔ ${hl(a[0])}</p>
            <div class="ms-illust playing" data-clip="royal_2:2">${this.quizPic('royal_2', 2)}<span class="ms-play" aria-hidden="true">▶</span></div>
            <div class="ms-actions"><button class="btn btn-main" data-act="tasted" data-i="0">${esc(this.U('next'))}</button></div>`;
        }
        if (g.phase === 'taste') {
          const a = this.T('q2a');
          return `<p class="ms-q">${hl(this.T('q2'))}</p><div class="ms-opts">${g.opts.map((k) => btn('taste', k, esc(a[k]), `ms-opt ${g.wrong.has(k) ? 'no' : ''}`, g.wrong.has(k))).join('')}</div>`;
        }
        return `<p class="ms-count">${esc(this.T('count', { n: g.on.size }))}</p>
          <p class="ms-label">${esc(this.T('table'))}</p>
          <div class="ms-table3d">${this.pic(() => royalTableImage(g.on))}</div>
          <div class="ms-table">${[...g.on].map((k) => btn('dish', k, `${this.pic(() => dishImage(k), 'ms-dish-img')}<span>${esc(d[k])}</span>`, 'ms-dish on')).join('') || '<span class="ms-empty"></span>'}</div>
          <p class="ms-label">${esc(this.T('tray'))}</p>
          <div class="ms-grid">${range(d.length).filter((k) => !g.on.has(k)).map((k) => btn('dish', k, `${this.pic(() => dishImage(k), 'ms-dish-img')}<span>${esc(d[k])}</span>`, 'ms-dish')).join('')}</div>
          <div class="ms-actions"><button class="btn btn-main" data-act="serve">${esc(this.T('serve'))}</button></div>`;
      }
      case 'yangban_1': {
        const L = CHEONJA[g.line], mean = this.T('meanings')[g.line];
        let h = `<p class="ms-label">${esc(this.T('line', { i: g.line + 1 }))}</p><div class="ms-slots">`;
        for (let k = 0; k < 4; k++) h += `<span class="ms-slot ${k < g.next ? 'filled' : ''}">${k < g.next ? `<b>${L.h[k]}</b><small>${esc(L.k[k])}</small>` : ''}</span>`;
        h += '</div>';
        if (g.lineDone) {
          h += `<p class="ms-msg good"><strong>${L.h.join('')}</strong>${esc(this.T('lineMeaning')[g.line])}</p><div class="ms-actions"><button class="btn btn-main" data-act="nextLine">${esc(this.U('next'))}</button></div>`;
        } else {
          h += `<div class="ms-tiles">${g.tiles[g.line].filter((k) => k >= g.next).map((k) => btn('tile', k, `<b>${L.h[k]}</b><small>${esc(L.k[k])}</small><small class="mean">${esc(mean[k])}</small>`, 'ms-tile')).join('')}</div>`;
        }
        return h;
      }
      case 'yangban_2': {
        const it = this.T('items');
        return `<p class="ms-count">${esc(this.T('found', { n: g.found.size }))}</p>
          <div class="ms-grid four">${g.order.map((k) => btn('item', k, esc(it[k]), `ms-item ${g.found.has(k) ? 'ok' : ''} ${g.wrong.has(k) ? 'no' : ''}`, g.found.has(k) || g.wrong.has(k))).join('')}</div>`;
      }
      case 'jungin_1': case 'jungin_2': {
        const cases = this.T('cases'), opts = this.T('options');
        if (g.i >= cases.length) return '';
        return `<p class="ms-label">${esc(this.T('caseN', { i: g.i + 1 }))}</p><p class="ms-speech">${hl(cases[g.i].t)}</p>
          <div class="ms-opts">${opts.map((o, k) => btn('opt', k, esc(o), `ms-opt ${g.wrong.has(k) ? 'no' : ''}`, g.wrong.has(k))).join('')}</div>`;
      }
      case 'commoner_1': {
        const o = this.T('orders')[Math.min(g.i, 2)];
        const coins = Math.min(g.n, 60);
        return `<p class="ms-label">${esc(this.T('orderN', { i: Math.min(g.i + 1, 3) }))}</p>
          <div class="ms-order"><span>${esc(o.item)}</span><strong>${esc(this.T('price', { p: o.p }))}</strong></div>
          <div class="ms-coins" aria-hidden="true">${'<i class="coin"></i>'.repeat(coins)}</div>
          <p class="ms-count">${esc(this.T('have', { n: g.n }))}</p>
          <div class="ms-actions spread">
            <button class="btn btn-ghost" data-act="coin" data-i="1">${esc(this.T('one'))}</button>
            <button class="btn btn-ghost" data-act="coin" data-i="10">${esc(this.T('ten'))}</button>
            <button class="btn btn-ghost" data-act="reset">${esc(this.T('reset'))}</button>
            <button class="btn btn-main" data-act="pay">${esc(this.T('pay'))}</button>
          </div>`;
      }
      case 'commoner_2': {
        const words = this.T('words'), wd = words[Math.min(g.w, words.length - 1)];
        const preview = g.lead && g.vowel ? compose(g.lead, g.vowel, g.tail) : (g.lead || '') + (g.vowel || '');
        const row = (key, label) => `<p class="ms-label">${esc(this.T(label))}</p><div class="ms-jamo">${PAL[key].map((c, k) => btn(key, k, c ? esc(c) : esc(this.T('none')), `ms-j ${g[key] === c && (c || key === 'tail') ? 'sel' : ''}`)).join('')}</div>`;
        return `<p class="ms-label">${esc(this.T('wordN', { i: g.w + 1 }))}</p>
          <div class="ms-word"><span class="ms-target">${[...wd.w].map((c, k) => `<span class="${k < g.s ? 'done' : k === g.s ? 'now' : ''}">${c}</span>`).join('')}</span><span class="ms-mean">${esc(this.T('target'))}${colon()}${esc(wd.m)}</span></div>
          <div class="ms-preview">${esc(preview) || '&nbsp;'}</div>
          ${row('lead', 'lead')}${row('vowel', 'vowel')}${row('tail', 'tail')}
          <div class="ms-actions"><button class="btn btn-main" data-act="write">${esc(this.T('write'))}</button></div>`;
      }
    }
    return '';
  }
}


export {
  MISSION_IDS,
  missionId,
  missionCls,
  badgeSVG,
  MissionRunner,
};
