// 覚えたい歴史用語（中高生レベル）を、赤い文字と黒い下線で示す
import { termList } from './life-text.js';
import { getLang } from './i18n.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cache = new Map();
function regexFor(lang) {
  if (cache.has(lang)) return cache.get(lang);
  const list = [...termList()].sort((a, b) => b.length - a.length).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // 英語・ベトナム語は単語の途中で区切らない
  const latin = lang === 'en' || lang === 'vi';
  const re = new RegExp(latin ? `(?<![\\p{L}])(${list.join('|')})(?![\\p{L}])` : `(${list.join('|')})`, latin ? 'giu' : 'gu');
  cache.set(lang, re);
  return re;
}
// 文章をエスケープし、用語だけを <span class="term"> で囲んだ HTML を返す
function hl(text) {
  const s = String(text ?? '');
  const re = regexFor(getLang());
  re.lastIndex = 0;
  let out = '', last = 0, m;
  while ((m = re.exec(s))) {
    out += esc(s.slice(last, m.index)) + `<span class="term">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  return out + esc(s.slice(last));
}


export {
  hl,
};
