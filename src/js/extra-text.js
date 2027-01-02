// 追加の画面の文字（5言語）。t('x_…') で引ける
import { getLang, addTextSource } from './i18n.js';
const X = {
  ja: { roomOffline: 'いまの開き方では同時参加はできません（1人で遊べます）。同時参加するときは、サーバーに表示されたURL（https://〜.trycloudflare.com や http://192.168.〜:8080）から開いてください。', more: 'くわしく見る', closeKey: '閉じる（Esc）', raise: '手を挙げる', wave: 'あいさつ', bow: 'おじぎ', viewMe: 'キャラクター目線', viewOn: 'キャラクター目線になりました', viewOff: 'いつもの視点にもどりました', viewPc: 'WASD：歩く · ドラッグか ← → で見回す · V でもどす', viewTouch: '画面をドラッグして見回す' },
  ko: { roomOffline: '지금 연 방식으로는 함께 참여할 수 없어요(혼자 놀 수 있어요). 함께 하려면 서버에 표시된 URL로 여세요.', more: '자세히 보기', closeKey: '닫기 (Esc)', raise: '손 들기', wave: '인사', bow: '절하기', viewMe: '캐릭터 시점', viewOn: '캐릭터 시점으로 바뀌었어요', viewOff: '원래 시점으로 돌아왔어요', viewPc: 'WASD: 걷기 · 드래그나 ← → 로 둘러보기 · V 로 되돌리기', viewTouch: '화면을 드래그해서 둘러보기' },
  en: { roomOffline: 'Multiplayer isn’t available when opened this way (you can still play alone). To play together, open the URL shown by the server.', more: 'Learn more', closeKey: 'Close (Esc)', raise: 'Raise hand', wave: 'Wave', bow: 'Bow', viewMe: 'Character view', viewOn: 'Seeing through your character’s eyes', viewOff: 'Back to the usual view', viewPc: 'WASD: walk · Drag or ← → to look around · V to switch back', viewTouch: 'Drag the screen to look around' },
  zh: { roomOffline: '用现在的方式打开无法多人参与（可以一个人玩）。多人参与时，请从服务器显示的网址打开。', more: '查看详情', closeKey: '关闭（Esc）', raise: '举手', wave: '打招呼', bow: '鞠躬', viewMe: '角色视角', viewOn: '已切换到角色视角', viewOff: '已回到平时的视角', viewPc: 'WASD：行走 · 拖动或按 ← → 环顾 · 按 V 返回', viewTouch: '拖动画面环顾四周' },
  vi: { roomOffline: 'Mở theo cách này thì không chơi cùng được (vẫn chơi một mình được). Muốn chơi cùng, hãy mở URL do máy chủ hiển thị.', more: 'Xem thêm', closeKey: 'Đóng (Esc)', raise: 'Giơ tay', wave: 'Vẫy chào', bow: 'Cúi chào', viewMe: 'Góc nhìn nhân vật', viewOn: 'Đang nhìn bằng mắt nhân vật', viewOff: 'Đã về góc nhìn thường', viewPc: 'WASD: đi · Kéo chuột hoặc ← → để nhìn quanh · V để quay lại', viewTouch: 'Kéo màn hình để nhìn quanh' },
};
function xt(key, vars) {
  let s = (X[getLang()] || X.ja)[key];
  if (s == null) s = X.ja[key];
  if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}
function addX(lang, obj) { Object.assign(X[lang], obj); }
addTextSource((key) => (key.startsWith('x_') ? xt(key.slice(2)) : null));


export {
  xt,
  addX,
};
