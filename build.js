// src/ のファイルを1枚の index.html にまとめる（npm install 不要）
//
// 使い方:  node build.js            index.html を作り直す
//          node build.js --check    index.html が src/ と一致しているかだけ確かめる
//
// 対応している書き方（src/js, src/lib）:
//   import { a, b as c } from './x.js';   import * as X from './x.js';   （1行で書く）
//   export { a, b as c };                 （ファイルの最後にまとめて書く）
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'index.html');
const ENTRY = 'js/main.js';
const MIME = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const read = (p) => fs.readFileSync(path.join(SRC, p), 'utf8').replace(/\r\n/g, '\n');

const IMPORT = /^import (\{[^}\n]*\}|\* as \w+) from '(\.[^'\n]+)';$/gm;
const EXPORT = /^export \{([^}]*)\};\n*$/m;

const done = new Map();     // ファイル名 -> 変換後のコード（依存される側が先に並ぶ）
const visiting = new Set();

function addModule(file) {
  if (done.has(file) || visiting.has(file)) return;
  visiting.add(file);
  const deps = [];
  let code = read(file).replace(IMPORT, (_, names, from) => {
    const dep = path.posix.join(path.posix.dirname(file), from);
    deps.push(dep);
    const left = names.startsWith('*') ? names.slice(5) : names.replace(/(\w+) as (\w+)/g, '$1: $2');
    return `const ${left} = __req('${dep}');`;
  });
  code = code.replace(EXPORT, (_, list) => list.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const [local, name = local] = s.split(' as ');
    return `__e['${name}'] = ${local};\n`;
  }).join(''));
  const bad = /^(import|export)\b.*$/m.exec(code);
  if (bad) throw new Error(`src/${file}: build.js が対応していない書き方です: ${bad[0].slice(0, 80)}`);
  if (/<\/script/i.test(code)) throw new Error(`src/${file}: コードの中に </script は書けません`);
  deps.forEach(addModule);
  done.set(file, `__m['${file}'] = function (__e) {\n'use strict';\n${code}};\n`);
}

function build() {
  addModule(ENTRY);
  const js = `(function () {
var __m = {}, __c = {};
function __req(k) { if (__c[k]) return __c[k]; var e = __c[k] = {}; __m[k](e); return e; }
${[...done.values()].join('')}__req('${ENTRY}');
})();
`;
  const css = read('css/style.css').replace(/url\('(\.\.\/assets\/[^']+)'\)/g, (_, rel) => {
    const file = path.join(SRC, 'css', rel);
    const mime = MIME[path.extname(file).toLowerCase()];
    if (!mime) throw new Error(`対応していない画像の種類です: ${rel}`);
    return `url('data:${mime};base64,${fs.readFileSync(file).toString('base64')}')`;
  });
  const swap = (html, tag, text) => {
    if (!html.includes(tag)) throw new Error(`src/index.html に ${tag} が見つかりません`);
    return html.replace(tag, () => text);
  };
  let html = read('index.html');
  html = swap(html, '<link rel="stylesheet" href="css/style.css">', `<style>\n${css}</style>`);
  html = swap(html, `<script type="module" src="${ENTRY}"></script>`, `<script>\n${js}</script>`);
  return html;
}

const html = build();
if (process.argv.includes('--check')) {
  const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') === html;
  console.log(same ? 'OK: index.html は src/ と一致しています' : 'NG: node build.js を実行してください');
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(OUT, html);
console.log(`index.html を作りました（${done.size} ファイル, ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB）`);
