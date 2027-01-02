// クイズと市場の品物のイラスト（SVG）。文字は使わず、どの言語でも同じ絵を出す
// 実在の人物の顔やロゴは描かない（人物は小さなデフォルメの姿だけ）

const BG = '#fbf3e4', INK = '#4a3b30', RED = '#d94e5a', BLUE = '#5b86c4', GOLD = '#f0af3f', GREEN = '#7fb37a', WOOD = '#9a6a4a', STONE = '#cfc6b6';

// デフォルメの人物（x, y は足もと）。hat: 'gat' | 'samo' | 'crown' | 'bun' | 'cap' | null
function person(x, y, { body = BLUE, hat = 'gat', s = 1, skirt = false, face = 0 } = {}) {
  const k = s;
  let h = '';
  h += `<g transform="translate(${x} ${y}) scale(${k})">`;
  h += skirt
    ? `<path d="M-13 0 Q0 -30 13 0 Z" fill="${body}"/>`
    : `<path d="M-11 0 L-9 -22 Q0 -27 9 -22 L11 0 Z" fill="${body}"/>`;
  h += `<rect x="-8" y="-27" width="16" height="9" rx="4" fill="#f6f1e8"/>`;
  h += `<circle cx="0" cy="-36" r="10" fill="#f3d2b0"/>`;
  h += `<path d="M-10 -38 Q0 -50 10 -38 Q8 -44 0 -45 Q-8 -44 -10 -38Z" fill="#2f2621"/>`;
  if (face === 0) h += `<circle cx="-3.5" cy="-35" r="1.3" fill="${INK}"/><circle cx="3.5" cy="-35" r="1.3" fill="${INK}"/><path d="M-2.5 -31 Q0 -29.5 2.5 -31" stroke="${INK}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  if (hat === 'gat') h += `<ellipse cx="0" cy="-44" rx="16" ry="3" fill="#2b2523"/><rect x="-6" y="-54" width="12" height="10" rx="3" fill="#2b2523"/>`;
  if (hat === 'samo') h += `<rect x="-8" y="-55" width="16" height="11" rx="5" fill="#2b2523"/><ellipse cx="-11" cy="-47" rx="5" ry="2" fill="#2b2523"/><ellipse cx="11" cy="-47" rx="5" ry="2" fill="#2b2523"/>`;
  if (hat === 'crown') h += `<path d="M-9 -45 L-9 -54 L-4 -49 L0 -56 L4 -49 L9 -54 L9 -45 Z" fill="${GOLD}"/>`;
  if (hat === 'bun') h += `<circle cx="0" cy="-47" r="5.5" fill="#2f2621"/><rect x="-9" y="-48" width="18" height="2" rx="1" fill="${GOLD}"/>`;
  if (hat === 'cap') h += `<path d="M-10 -40 Q0 -52 10 -40 Z" fill="#6e5a48"/>`;
  return h + '</g>';
}
const svg = (inner, w = 320, h = 160) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><rect width="${w}" height="${h}" rx="14" fill="${BG}"/>${inner}</svg>`;
const roof = (x, y, w, col = '#4d5563') => `<path d="M${x - w / 2 - 14} ${y + 14} Q${x} ${y - 8} ${x + w / 2 + 14} ${y + 14} L${x + w / 2} ${y + 6} Q${x} ${y - 2} ${x - w / 2} ${y + 6} Z" fill="${col}"/>`;
const hall = (x, y, w, h) => roof(x, y - h - 12, w) + `<rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" fill="#f3ead9"/>` +
  Array.from({ length: 5 }, (_, i) => `<rect x="${x - w / 2 + (i * w) / 4 - 2}" y="${y - h}" width="4" height="${h}" fill="${RED}"/>`).join('') + `<rect x="${x - w / 2 - 6}" y="${y}" width="${w + 12}" height="6" fill="${STONE}"/>`;
const bowl = (x, y, c = '#f6f1e8', r = 9) => `<path d="M${x - r} ${y} Q${x} ${y + r * 1.1} ${x + r} ${y} Z" fill="${c}" stroke="${INK}" stroke-width="1"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.28}" fill="${c === '#f6f1e8' ? '#e9a55a' : '#fff'}" opacity=".8"/>`;
const table = (x, y, w, h = 14) => `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h * 0.35}" rx="3" fill="${WOOD}"/><rect x="${x - w / 2 + 6}" y="${y + h * 0.35}" width="5" height="${h}" fill="#7a5238"/><rect x="${x + w / 2 - 11}" y="${y + h * 0.35}" width="5" height="${h}" fill="#7a5238"/>`;
const book = (x, y, w = 34, h = 44, c = '#c8b08a') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${c}" stroke="${INK}" stroke-width="1.2"/><rect x="${x + w - 9}" y="${y + 5}" width="5" height="${h - 10}" fill="#f6f1e8"/>` +
  [0.2, 0.4, 0.6, 0.8].map((t) => `<line x1="${x}" y1="${y + h * t}" x2="${x + 4}" y2="${y + h * t}" stroke="${INK}" stroke-width="1"/>`).join('');
const openBook = (x, y, w = 120, h = 70) => `<path d="M${x} ${y + 6} Q${x + w / 4} ${y - 4} ${x + w / 2} ${y + 6} Q${x + (3 * w) / 4} ${y - 4} ${x + w} ${y + 6} L${x + w} ${y + h} Q${x + (3 * w) / 4} ${y + h - 10} ${x + w / 2} ${y + h} Q${x + w / 4} ${y + h - 10} ${x} ${y + h} Z" fill="#fffaf0" stroke="${INK}" stroke-width="1.5"/><line x1="${x + w / 2}" y1="${y + 6}" x2="${x + w / 2}" y2="${y + h}" stroke="${INK}" stroke-width="1"/>`;
const coin = (x, y, r = 16) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#c99a3f" stroke="#8a6326" stroke-width="2"/><rect x="${x - r * 0.3}" y="${y - r * 0.3}" width="${r * 0.6}" height="${r * 0.6}" fill="${BG}" stroke="#8a6326" stroke-width="1.5"/>`;
const scroll = (x, y, w = 90, h = 60) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fffaf0" stroke="${INK}" stroke-width="1.2"/><rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="6" rx="3" fill="${WOOD}"/><rect x="${x - 5}" y="${y + h - 1}" width="${w + 10}" height="6" rx="3" fill="${WOOD}"/>`;
const lines = (x, y, n, w, gap = 9, col = INK) => Array.from({ length: n }, (_, i) => `<line x1="${x}" y1="${y + i * gap}" x2="${x + w * (0.7 + 0.3 * ((i * 7) % 3) / 2)}" y2="${y + i * gap}" stroke="${col}" stroke-width="2" stroke-linecap="round" opacity=".55"/>`).join('');
const herb = (x, y, c = GREEN) => `<path d="M${x} ${y} q-8 -10 0 -22 q8 12 0 22z" fill="${c}"/><path d="M${x} ${y} q-14 -4 -16 -14 q12 0 16 14z" fill="${c}" opacity=".8"/>`;
const stall = (x, y, c = '#f6d8a8') => `<rect x="${x - 40}" y="${y - 52}" width="80" height="10" rx="5" fill="${c}"/><rect x="${x - 38}" y="${y - 44}" width="3" height="44" fill="${WOOD}"/><rect x="${x + 35}" y="${y - 44}" width="3" height="44" fill="${WOOD}"/><rect x="${x - 40}" y="${y - 18}" width="80" height="6" fill="${WOOD}"/>`;
const ground = (y = 140) => `<rect x="0" y="${y}" width="320" height="${160 - y}" fill="#e8dcc4" rx="0"/>`;

const QUIZ = {
  royal_1: [
    // 正殿の前で、左右に分かれて並ぶ官僚（上が北）
    () => svg(`${hall(160, 52, 110, 26)}<path d="M150 150 L160 120 L170 150 Z" fill="${STONE}"/>` +
      [0, 1, 2].map((i) => person(70 + i * 18, 128 - i * 6, { body: RED, hat: 'samo', s: 0.55 }) + person(250 - i * 18, 128 - i * 6, { body: BLUE, hat: 'samo', s: 0.55 })).join('') +
      `<g transform="translate(286 30)"><circle r="16" fill="#fff" stroke="${INK}"/><path d="M0 -12 L5 2 L0 -2 L-5 2Z" fill="${RED}"/></g>`),
    // 品階石の列
    () => svg(ground(120) + [0, 1, 2, 3, 4].map((i) => `<path d="M${40 + i * 60} 132 l6 -34 l12 0 l6 34z" fill="${STONE}" stroke="${INK}"/><rect x="${48 + i * 60}" y="104" width="8" height="18" fill="#9b9283" opacity=".6"/>` + person(70 + i * 60, 140, { body: i < 2 ? RED : BLUE, hat: 'samo', s: 0.55 })).join('')),
    // 2つの列（文班と武班）
    () => svg(ground(130) + `<path d="M160 20 L160 150" stroke="${STONE}" stroke-width="22"/>` + [0, 1, 2, 3].map((i) => person(110, 60 + i * 26, { body: RED, hat: 'samo', s: 0.5 }) + person(210, 60 + i * 26, { body: BLUE, hat: 'samo', s: 0.5 })).join('')),
  ],
  royal_2: [
    () => svg(table(160, 90, 180, 30) + [0, 1, 2, 3, 4].map((i) => bowl(100 + i * 30, 86, i % 2 ? '#e7d7b8' : '#f6f1e8')).join('') + person(40, 140, { body: RED, hat: 'crown', s: 0.8 })),
    () => svg(table(160, 104, 230, 26) + Array.from({ length: 12 }, (_, i) => bowl(70 + (i % 6) * 36, i < 6 ? 84 : 100, ['#f6f1e8', '#e7d7b8', '#f3c3a0'][i % 3], 8)).join('')),
    () => svg(table(200, 96, 120, 26) + bowl(180, 92) + bowl(215, 92, '#e7d7b8') + person(90, 140, { body: '#7fb3ab', hat: 'bun', s: 0.9, skirt: true }) +
      `<path d="M102 98 L170 80" stroke="#c9a35c" stroke-width="3" stroke-linecap="round"/><ellipse cx="172" cy="80" rx="6" ry="3" fill="#c9a35c"/>`),
  ],
  yangban_1: [
    () => svg(openBook(100, 40) + `<path d="M248 20 L262 110" stroke="${WOOD}" stroke-width="6" stroke-linecap="round"/><path d="M262 110 l4 16 l-9 -12z" fill="${INK}"/>` + lines(112, 58, 5, 30) + lines(172, 58, 5, 30)),
    () => svg([0, 1, 2, 3].map((i) => book(100 + i * 4, 110 - i * 22, 120, 20, ['#c8b08a', '#b3dfea', '#e8c9a0', '#cfe8c4'][i])).join('') + `<rect x="230" y="60" width="60" height="60" fill="#fffaf0" stroke="${INK}"/>` + lines(240, 74, 4, 40)),
    () => svg(ground(118) + roof(160, 6, 260, '#8a6a48') + person(70, 112, { body: '#f6f1e8', hat: 'gat', s: 0.85 }) + [0, 1, 2].map((i) => table(150 + i * 60, 118, 44, 12) + person(150 + i * 60, 150, { body: ['#b3dfea', '#f0af3f', '#cfe8c4'][i], hat: null, s: 0.7 })).join('')),
  ],
  yangban_2: [
    () => svg(`<rect x="30" y="40" width="60" height="78" fill="#fffaf0" stroke="${INK}"/>` + `<path d="M120 30 L130 120" stroke="${WOOD}" stroke-width="6" stroke-linecap="round"/>` +
      `<rect x="150" y="60" width="16" height="60" rx="3" fill="#2b2523"/>` + `<rect x="190" y="80" width="50" height="40" rx="8" fill="#5d5650"/><rect x="198" y="86" width="34" height="16" rx="6" fill="#2b2523"/>` +
      `<path d="M262 120 L300 50 A70 70 0 0 0 262 40 Z" fill="${RED}" opacity=".85"/><path d="M262 120 L300 50 M262 120 L290 44 M262 120 L278 40" stroke="${WOOD}"/>`),
    () => svg(hall(160, 70, 140, 34) + ground(120) + [0, 1, 2, 3, 4].map((i) => person(60 + i * 50, 150, { body: '#f6f1e8', hat: 'gat', s: 0.6 }) + `<rect x="${52 + i * 50}" y="128" width="16" height="10" fill="#fffaf0" stroke="${INK}" stroke-width=".8"/>`).join('')),
    () => svg(scroll(60, 26, 200, 104) + Array.from({ length: 33 }, (_, i) => `<rect x="${74 + (i % 11) * 16.5}" y="${40 + Math.floor(i / 11) * 28}" width="8" height="20" rx="2" fill="${INK}" opacity=".55"/>`).join('')),
  ],
  jungin_1: [
    () => svg([0, 1, 2, 3, 4].map((i) => book(60 + i * 40, 50, 34, 70, ['#c8b08a', '#b9a07a', '#c8b08a', '#b9a07a', '#c8b08a'][i])).join('') + herb(280, 130) + herb(30, 130, '#9ccc72')),
    () => svg(book(60, 40, 70, 90) + `<rect x="170" y="40" width="100" height="90" rx="6" fill="#fff" stroke="${INK}"/><rect x="170" y="40" width="100" height="20" rx="6" fill="${RED}"/>` +
      Array.from({ length: 12 }, (_, i) => `<rect x="${180 + (i % 4) * 22}" y="${68 + Math.floor(i / 4) * 20}" width="14" height="12" rx="2" fill="${STONE}"/>`).join('')),
    () => svg(book(120, 40, 80, 96) + `<circle cx="230" cy="58" r="22" fill="${GOLD}" stroke="#a87a26" stroke-width="2"/><path d="M220 78 l-8 30 l18 -10 l18 10 l-8 -30" fill="${RED}"/><circle cx="230" cy="58" r="12" fill="#fff3c4"/>` +
      `<g transform="translate(70 80)"><circle r="30" fill="#b3dfea" stroke="${INK}"/><path d="M-30 0 H30 M0 -30 V30 M-26 -14 Q0 -6 26 -14 M-26 14 Q0 6 26 14" stroke="${INK}" fill="none" opacity=".5"/></g>`),
  ],
  jungin_2: [
    () => svg(hall(160, 70, 140, 30) + ground(120) + person(120, 150, { body: '#7fb3ab', hat: 'gat', s: 0.7 }) + person(200, 150, { body: '#c9a0d9', hat: 'cap', s: 0.7 }) +
      `<path d="M136 92 h34 a8 8 0 0 1 8 8 v10 a8 8 0 0 1 -8 8 h-20 l-8 8 v-8 h-6 a8 8 0 0 1 -8 -8 v-10 a8 8 0 0 1 8 -8z" fill="#fff" stroke="${INK}"/>`),
    () => svg([0, 1, 2].map((i) => `<g transform="translate(${30 + i * 96} 30)"><rect width="80" height="70" rx="12" fill="#fff" stroke="${INK}"/><path d="M20 70 l0 16 l16 -16" fill="#fff" stroke="${INK}"/>` +
      [0, 1, 2].map((r) => `<path d="M14 ${18 + r * 18} ${['q10 -8 20 0 t20 0 t20 0', 'h14 m6 0 h14 m6 0 h12', 'c6 -10 12 10 18 0 s12 -10 18 0 s12 10 16 0'][i]}" stroke="${[RED, BLUE, GREEN][i]}" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('') + '</g>').join('')),
    () => svg(ground(130) + person(110, 140, { body: '#7fb3ab', hat: 'gat', s: 1 }) + person(210, 140, { body: '#f6f1e8', hat: 'gat', s: 1 }) + herb(250, 120) + book(60, 90, 24, 30)),
  ],
  commoner_1: [
    () => svg(`<path d="M40 80 Q160 140 280 80" stroke="#8a6326" stroke-width="3" fill="none"/>` + Array.from({ length: 9 }, (_, i) => { const t = i / 8; const x = 40 + 240 * t, y = 80 + 60 * 4 * t * (1 - t) * 0.5; return coin(x, y, 14); }).join('')),
    () => svg(ground(130) + stall(220, 130) + person(100, 150, { body: '#e7d7b8', hat: 'cap', s: 1 }) + `<path d="M130 100 q20 -10 30 6 q-6 16 -26 10z" fill="#c8a46e" stroke="${INK}"/>` + person(220, 150, { body: '#a07e5d', hat: null, s: 0.9 })),
    () => svg(ground(132) + stall(70, 132, '#f9f0e7') + stall(160, 132, '#b3dfea') + stall(250, 132, '#f6d8a8') + person(115, 150, { body: '#e7d7b8', hat: 'cap', s: 0.6 }) + person(205, 150, { body: '#a07e5d', hat: null, s: 0.6, skirt: true })),
  ],
  commoner_2: [
    () => svg(hall(160, 100, 160, 40) + person(160, 150, { body: RED, hat: 'crown', s: 0.6 }) + `<rect x="40" y="110" width="30" height="40" fill="${WOOD}" opacity=".4"/>`),
    () => svg(scroll(90, 26, 140, 100) + lines(104, 44, 8, 110)),
    () => svg(`<g fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="M30 50 h40 v50"/><path d="M95 50 v50 h40"/><rect x="160" y="50" width="40" height="50"/><path d="M245 50 l-20 50 M245 50 l20 50"/></g><circle cx="290" cy="75" r="20" fill="none" stroke="${INK}" stroke-width="9"/>`),
  ],
};
function quizSVG(missionId, qi) {
  const f = QUIZ[missionId] && QUIZ[missionId][qi];
  return f ? f() : '';
}

// 市場の品物
const ITEM_ART = {
  cabbage: `<ellipse cx="40" cy="48" rx="26" ry="20" fill="#cfe8b0"/><path d="M18 46 Q40 0 62 46" fill="#8fc46f"/><path d="M40 20 V64" stroke="#f3f7e8" stroke-width="3"/>`,
  radish: `<path d="M30 30 Q40 80 50 30 Z" fill="#f3efe3" stroke="#cfc6b6"/><path d="M34 30 q-10 -20 0 -24 q6 10 6 24 M46 30 q10 -20 0 -24 q-6 10 -6 24" fill="#7fb37a"/>`,
  beans: Array.from({ length: 9 }, (_, i) => `<ellipse cx="${22 + (i % 3) * 18}" cy="${30 + Math.floor(i / 3) * 14}" rx="8" ry="6" fill="#c9a35c" stroke="#9a7a3a"/>`).join(''),
  cotton: `<rect x="14" y="30" width="52" height="26" rx="13" fill="#f6f1e8" stroke="#cfc6b6"/><ellipse cx="14" cy="43" rx="6" ry="13" fill="#ebe3d3" stroke="#cfc6b6"/>`,
  silk: `<rect x="14" y="30" width="52" height="26" rx="13" fill="#d94e5a"/><ellipse cx="14" cy="43" rx="6" ry="13" fill="#b83a46"/><path d="M24 36 q10 6 20 0 t20 0" stroke="#f0af3f" fill="none" stroke-width="2"/>`,
  ramie: `<rect x="14" y="30" width="52" height="26" rx="13" fill="#d8e8e4" stroke="#a9c2bd"/><ellipse cx="14" cy="43" rx="6" ry="13" fill="#c3d9d4"/>`,
  onggi: `<path d="M24 66 Q12 40 26 24 H54 Q68 40 56 66 Z" fill="#7a4b34"/><rect x="28" y="18" width="24" height="8" rx="3" fill="#6a3f2b"/><path d="M22 44 q18 6 36 0" stroke="#5a3424" fill="none"/>`,
  baekja: `<path d="M14 36 Q40 76 66 36 Z" fill="#eef2f6" stroke="#c8d0da" stroke-width="2"/><rect x="32" y="60" width="16" height="6" rx="2" fill="#dfe5ec"/>`,
  brush: `<path d="M24 64 L56 18" stroke="#9a6a4a" stroke-width="6" stroke-linecap="round"/><path d="M24 64 l-6 10 l10 -6z" fill="#3a3330"/>`,
  persimmon: `<circle cx="40" cy="44" r="22" fill="#f08a3c"/><path d="M30 24 q10 6 20 0 q-4 8 -10 8 q-6 0 -10 -8z" fill="#5f9a6a"/>`,
  pear: `<path d="M40 18 Q56 30 56 50 A16 16 0 0 1 24 50 Q24 30 40 18 Z" fill="#e8cf6a"/><path d="M40 18 v-8" stroke="#8a6448" stroke-width="3"/>`,
  croaker: `<path d="M10 42 Q34 20 58 40 L72 28 Q66 42 72 56 L58 46 Q34 62 10 42 Z" fill="#d5dadd" stroke="#7d8994" stroke-width="2"/><path d="M14 38 Q34 22 56 39" stroke="#7d8994" stroke-width="5" fill="none"/><circle cx="20" cy="41" r="2.5" fill="#2a2420"/>`,
  rice: `<path d="M18 38 Q10 66 24 68 H56 Q70 66 62 38 Z" fill="#e6cdae" stroke="#bfa27e" stroke-width="2"/><ellipse cx="40" cy="36" rx="24" ry="10" fill="#d8bb98"/><path d="M20 34 Q40 12 60 34 Q40 44 20 34 Z" fill="#fbf6e8" stroke="#ded3b8"/>`,
  redbean: Array.from({ length: 9 }, (_, i) => `<ellipse cx="${22 + (i % 3) * 18}" cy="${28 + Math.floor(i / 3) * 14}" rx="8" ry="6" fill="#98262b" stroke="#6d171b"/><path d="M${19 + (i % 3) * 18} ${27 + Math.floor(i / 3) * 14} h6" stroke="#f3e6dc" stroke-width="1.5"/>`).join(''),
  basket: `<path d="M14 34 H66 Q64 66 52 68 H28 Q16 66 14 34 Z" fill="#d9a866" stroke="#a8743c" stroke-width="2"/><path d="M17 46 H63 M20 57 H60 M28 36 V67 M40 36 V68 M52 36 V67" stroke="#a8743c" stroke-width="2"/><rect x="11" y="28" width="58" height="9" rx="4" fill="#c08a4a"/>`,
  mat: `<path d="M12 26 L58 18 L70 54 L24 64 Z" fill="#dfc27a" stroke="#a88a44" stroke-width="2"/><path d="M15 34 L61 26 M18 43 L64 35 M21 53 L67 45" stroke="#b98a4a" stroke-width="2"/>`,
  jipsin: `<path d="M12 54 Q14 40 30 42 Q50 46 66 44 Q72 54 62 60 H22 Q12 60 12 54 Z" fill="#d8b068" stroke="#9a7434" stroke-width="2"/><path d="M26 42 Q30 26 44 34 Q56 40 62 45" stroke="#9a7434" stroke-width="3" fill="none"/><path d="M30 45 l-4 12 M38 46 l-3 12 M46 47 l-2 12 M54 47 l0 12" stroke="#9a7434" stroke-width="1.6"/>`,
  jujube: `<ellipse cx="30" cy="42" rx="11" ry="14" fill="#a8402f"/><ellipse cx="50" cy="46" rx="11" ry="14" fill="#b84a36"/>`,
};
function itemSVG(id) {
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="80" height="80" rx="16" fill="${BG}"/>${ITEM_ART[id] || ''}</svg>`;
}


export {
  quizSVG,
  itemSVG,
};
