// 画面左の「現在のミッション」の絵。仕事の種類（daily.js の act）ごとに選ぶ
const P = {
  bowl: '<path d="M16 9c-2 2 2 3 0 5M24 7c-2 2 2 4 0 6M32 9c-2 2 2 3 0 5" stroke="#C9B49B" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M5 21h38c0 9-5 16-12 18v2H17v-2C10 37 5 30 5 21Z" fill="#7A4636"/><ellipse cx="24" cy="21" rx="19" ry="6" fill="#945845"/><ellipse cx="24" cy="21.5" rx="15.5" ry="4.2" fill="#F8F1E0"/><path d="M21 21c2-2 5-2 7 0-2 1.6-5 1.6-7 0Z" fill="#7FB069"/>',
  book: '<path d="M6 12c6-3 12-3 18 1 6-4 12-4 18-1v25c-6-3-12-3-18 1-6-4-12-4-18-1Z" fill="#6B4A78"/><path d="M9 11c5-2 10-2 15 1.5C29 9 34 9 39 11v22c-5-2-10-2-15 1.5C19 31 14 31 9 33Z" fill="#FFF8E8"/><path d="M24 12.5v22M13 17c3-.8 5-.6 8 .6M13 22c3-.8 5-.6 8 .6M27 17.6c3-1.2 5-1.4 8-.6M27 22.6c3-1.2 5-1.4 8-.6" stroke="#B99F83" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  brush: '<path d="M7 9h24v31H7z" fill="#FFF8E8" stroke="#E3CDA8" stroke-width="2"/><path d="M13 16h12M13 22h9M13 28h11" stroke="#8B6E5B" stroke-width="2.4" stroke-linecap="round"/><path d="M41 6 29 28" stroke="#A8683F" stroke-width="4" stroke-linecap="round"/><path d="m30.5 25.5-6 11c5-1 8-4 9-9Z" fill="#3A302B"/>',
  flower: '<g fill="#B5654A"><circle cx="24" cy="12.5" r="8"/><circle cx="34.5" cy="20" r="8"/><circle cx="30.5" cy="32.5" r="8"/><circle cx="17.5" cy="32.5" r="8"/><circle cx="13.5" cy="20" r="8"/></g><circle cx="24" cy="24" r="6" fill="#F6CF7A"/>',
  people: '<circle cx="16" cy="14" r="7" fill="#3A302B"/><circle cx="16" cy="16" r="5.5" fill="#F3CDB0"/><path d="M5 40c0-10 4-16 11-16s11 6 11 16Z" fill="#8A3F50"/><circle cx="33" cy="17" r="6.5" fill="#3A302B"/><circle cx="33" cy="19" r="5" fill="#F3CDB0"/><path d="M23 41c0-9 4-15 10-15s10 6 10 15Z" fill="#6E8A4E"/>',
  coin: '<circle cx="24" cy="24" r="18" fill="#C99A3F" stroke="#8A6326" stroke-width="3"/><path d="M17.5 17.500h13v13h-13z" fill="#FFF8E8" stroke="#8A6326" stroke-width="2.4"/>',
  needle: '<circle cx="21" cy="27" r="14" fill="#F8F1E0" stroke="#C9955F" stroke-width="4"/><path d="M15 27c3-6 9-6 12 0-3 5-9 5-12 0Z" fill="#C8606A"/><path d="M41 7 24 25" stroke="#7D7A78" stroke-width="2.6" stroke-linecap="round"/><path d="M41 7c4 6-2 9 1 15" stroke="#6B3F7C" stroke-width="2" fill="none" stroke-linecap="round"/>',
  fire: '<path d="M24 5c2 8 12 12 12 24a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 4-10 3-18Z" fill="#E8793A"/><path d="M24 22c1 5 6 7 6 12a6 6 0 0 1-12 0c0-4 4-6 6-12Z" fill="#F9CF6B"/><path d="M9 43h30" stroke="#7A4636" stroke-width="4" stroke-linecap="round"/>',
  field: '<path d="M6 40h36" stroke="#8A6448" stroke-width="5" stroke-linecap="round"/><path d="M24 39V16" stroke="#5E9F4C" stroke-width="3.4" stroke-linecap="round"/><path d="M24 22C14 22 11 16 10 9c9 0 14 4 14 13ZM24 28c8 0 12-4 14-12-9-1-14 4-14 12Z" fill="#7FB069"/>',
  water: '<path d="M8 20h32l-4 20H12Z" fill="#A8744B"/><path d="M8 20h32l-1 6H9Z" fill="#8A5A38"/><ellipse cx="24" cy="20" rx="16" ry="4.5" fill="#A7D9E6"/><path d="M16 11c2-3 4-3 6 0s4 3 6 0 4-3 6 0" stroke="#7FB9CC" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
  robe: '<path d="M17 8h14l12 9-5 8-5-3v19H15V22l-5 3-5-8Z" fill="#8A3F50"/><path d="m17 8 7 11 7-11" fill="none" stroke="#FFF8E8" stroke-width="3.6" stroke-linejoin="round"/><path d="M24 19v12" stroke="#F6CF7A" stroke-width="3" stroke-linecap="round"/>',
  moon: '<path d="M31 6a18 18 0 1 0 11 27A16 16 0 0 1 31 6Z" fill="#F6CF7A"/><path d="m36 12 1.4 3.600L41 17l-3.6 1.400L36 22l-1.4-3.600L31 17l3.6-1.400Z" fill="#6B3F7C"/>',
  home: '<path d="M24 7 4 22h6v18h28V22h6Z" fill="#F0DDBB"/><path d="M24 6 3 22h42Z" fill="#6A5D57"/><path d="M19 27h10v13H19z" fill="#A8683F"/>',
};
const KIND = {
  eat: 'bowl', lunch: 'bowl', cook: 'bowl', dress: 'robe', out: 'home', home: 'home', sleep: 'moon',
  read: 'book', study: 'brush', poem: 'brush', docs: 'brush', doc: 'brush', account: 'brush', house: 'brush', brief: 'book',
  keunjeol: 'flower', rite: 'flower', munan: 'flower',
  greet: 'people', envoy: 'people', direct: 'people', report: 'people', court: 'people', gift: 'people',
  trade: 'coin', sell: 'coin', sew: 'needle', weave: 'needle', loom: 'needle', fire: 'fire', inspect: 'field', hoe: 'field', wash: 'water',
};
function missionSVG(act) { return `<svg viewBox="0 0 48 48">${P[KIND[act] || 'flower']}</svg>`; }

export {
  missionSVG,
};
