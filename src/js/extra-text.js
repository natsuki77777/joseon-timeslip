// 追加の画面の文字（5言語）。t('x_…') で引ける
import { getLang, addTextSource } from './i18n.js';
const X = {
  ja: { roomOffline: 'いまの開き方では同時参加はできません（1人で遊べます）。同時参加するときは、サーバーに表示されたURL（https://〜.trycloudflare.com や http://192.168.〜:8080）から開いてください。', more: 'くわしく見る', closeKey: '閉じる（Esc）', raise: '手を挙げる', wave: 'あいさつ', bow: 'おじぎ', viewMe: 'キャラクター目線', viewOn: 'キャラクター目線になりました', viewOff: 'いつもの視点にもどりました', viewPc: 'WASD：歩く · ドラッグか ← → で見回す · V でもどす', viewTouch: '画面をドラッグして見回す', mission: '現在のミッション', menu: 'メニュー', hours: '{a}〜{b}時', day_royal: '王女の一日', day_royal_m: '王の一日', day_yangban: '両班の女性の一日', day_yangban_m: '両班の男性の一日', day_jungin: '中人の女性の一日', day_jungin_m: '中人の男性の一日', day_commoner: '庶民の女性の一日', day_commoner_m: '庶民の男性の一日' },
  ko: { roomOffline: '지금 연 방식으로는 함께 참여할 수 없어요(혼자 놀 수 있어요). 함께 하려면 서버에 표시된 URL로 여세요.', more: '자세히 보기', closeKey: '닫기 (Esc)', raise: '손 들기', wave: '인사', bow: '절하기', viewMe: '캐릭터 시점', viewOn: '캐릭터 시점으로 바뀌었어요', viewOff: '원래 시점으로 돌아왔어요', viewPc: 'WASD: 걷기 · 드래그나 ← → 로 둘러보기 · V 로 되돌리기', viewTouch: '화면을 드래그해서 둘러보기', mission: '현재 미션', menu: '메뉴', hours: '{a}~{b}시', day_royal: '공주의 하루', day_royal_m: '왕의 하루', day_yangban: '양반 여성의 하루', day_yangban_m: '양반 남성의 하루', day_jungin: '중인 여성의 하루', day_jungin_m: '중인 남성의 하루', day_commoner: '서민 여성의 하루', day_commoner_m: '서민 남성의 하루' },
  en: { roomOffline: 'Multiplayer isn’t available when opened this way (you can still play alone). To play together, open the URL shown by the server.', more: 'Learn more', closeKey: 'Close (Esc)', raise: 'Raise hand', wave: 'Wave', bow: 'Bow', viewMe: 'Character view', viewOn: 'Seeing through your character’s eyes', viewOff: 'Back to the usual view', viewPc: 'WASD: walk · Drag or ← → to look around · V to switch back', viewTouch: 'Drag the screen to look around', mission: 'Current mission', menu: 'Menu', hours: '{a}:00–{b}:00', day_royal: 'A princess’s day', day_royal_m: 'The king’s day', day_yangban: 'A yangban woman’s day', day_yangban_m: 'A yangban man’s day', day_jungin: 'A jungin woman’s day', day_jungin_m: 'A jungin man’s day', day_commoner: 'A commoner woman’s day', day_commoner_m: 'A commoner man’s day' },
  zh: { roomOffline: '用现在的方式打开无法多人参与（可以一个人玩）。多人参与时，请从服务器显示的网址打开。', more: '查看详情', closeKey: '关闭（Esc）', raise: '举手', wave: '打招呼', bow: '鞠躬', viewMe: '角色视角', viewOn: '已切换到角色视角', viewOff: '已回到平时的视角', viewPc: 'WASD：行走 · 拖动或按 ← → 环顾 · 按 V 返回', viewTouch: '拖动画面环顾四周', mission: '当前任务', menu: '菜单', hours: '{a}～{b}点', day_royal: '公主的一天', day_royal_m: '国王的一天', day_yangban: '两班女性的一天', day_yangban_m: '两班男性的一天', day_jungin: '中人女性的一天', day_jungin_m: '中人男性的一天', day_commoner: '平民女性的一天', day_commoner_m: '平民男性的一天' },
  vi: { roomOffline: 'Mở theo cách này thì không chơi cùng được (vẫn chơi một mình được). Muốn chơi cùng, hãy mở URL do máy chủ hiển thị.', more: 'Xem thêm', closeKey: 'Đóng (Esc)', raise: 'Giơ tay', wave: 'Vẫy chào', bow: 'Cúi chào', viewMe: 'Góc nhìn nhân vật', viewOn: 'Đang nhìn bằng mắt nhân vật', viewOff: 'Đã về góc nhìn thường', viewPc: 'WASD: đi · Kéo chuột hoặc ← → để nhìn quanh · V để quay lại', viewTouch: 'Kéo màn hình để nhìn quanh', mission: 'Nhiệm vụ hiện tại', menu: 'Menu', hours: '{a}–{b} giờ', day_royal: 'Một ngày của công chúa', day_royal_m: 'Một ngày của nhà vua', day_yangban: 'Một ngày của nữ yangban', day_yangban_m: 'Một ngày của nam yangban', day_jungin: 'Một ngày của nữ trung nhân', day_jungin_m: 'Một ngày của nam trung nhân', day_commoner: 'Một ngày của nữ thường dân', day_commoner_m: 'Một ngày của nam thường dân' },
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
