// 身分ごとの「1日の仕事」と、市場での買い物（品物・値段・お金）
// 仕事は予定表（SCHEDULE_HOURS）の時間帯ごとに1つ。その時間に決まった場所へ行って E で行う。
import { getLang } from './i18n.js';
import { SCHEDULE_HOURS } from './life-text.js';
import { MARKET_STALLS } from './data.js';

// then: 続けて行う2つめの場面の場所（via: そこまで歩く道）
// 仕事の場所（x, z）。f は女性のときの場所（なければ同じ）
// inCam: カメラの向き [前, 横, 高さ]
// block は SCHEDULE_HOURS の何番目の時間帯か
const TASKS = {
  royal: [
    { block: 0, at: [0, -79.1], act: 'munan', face: [0, -90], inside: 'daebi', inAt: [0, 0.75], inFace: [0, -2.9] },
    { block: 1, at: [-31.8, -47.4], act: 'read', face: [-31.8, -40], inside: 'study', inAt: [-0.4, -0.6], inFace: [-0.4, 3] },
    { block: 2, at: [0, -47.5], act: 'report', face: [0, -40] },
    { block: 3, at: [32.7, -47.6], act: 'eat', face: [32.7, -40], inside: 'kitchen', inAt: [3.6, 2.4], inFace: [1.5, 3.4] },
    { block: 4, at: [0, -79.1], act: 'munan', face: [0, -90], inside: 'daebi', inAt: [0, 0.75], inFace: [0, -2.9] },
  ],
  // 王。mark: 仕事を始める所（座る所まで歩いて行けないとき。終わるとここへ戻る）。inCam の4つめからは、カメラまでの距離・見る所（前へ何m・高さ）
  royal_m: [
    { block: 0, at: [0, -79.1], act: 'munan', face: [0, -90], inside: 'daebi', inAt: [0, 0.75], inFace: [0, -2.9], inCam: [0.15, 1, 0.5, 6.2, 2.1, 0.75] },
    { block: 1, at: [-31.8, -47.4], act: 'read', face: [-31.8, -40], inside: 'study', inAt: [-3.7, -2.39], inFace: [0, -2.39], mark: [-2.2, -2.1], inCam: [1, -0.5, 0.45, 3.9, 0.4, 0.8] },
    { block: 2, at: [0, -56.3], act: 'court', face: [0, -40], inside: 'hall', inAt: [0, -3.45], inFace: [0, 3], mark: [0, 0.9], inCam: [1, 0.05, 0.45, 6.4, 3.0, 1.0] },
    { block: 3, at: [-26.9, -70.1], act: 'lunch', face: [-26.9, -60], inside: 'chimjeon', inAt: [2.2, -1.57], inFace: [2.2, 3], inCam: [0.9, -0.5, 0.6, 4.1, 0.5, 0.85] },
    { block: 4, at: [-26.9, -70.1], act: 'doc', face: [-26.9, -60], inside: 'chimjeon', inAt: [0, 1.67], inFace: [0, -3], inCam: [0.9, 0.6, 0.55, 4.1, 0.5, 0.85] },
    { block: 5, at: [0, -47.5], act: 'gift', face: [0, -40], inCam: [1, 0.15, 0.2, 4.2, 0.3, 0.8] },
  ],
  // 両班の男性（女性は下の yangban）
  yangban_m: [
    { block: 0, at: [-55.3, -16], act: 'keunjeol', face: [-55.3, -20.7], inside: 'sadang', inAt: [0, 2.12], inFace: [0, -2], inCam: [-0.15, 1] },
    { block: 1, at: [-57.1, 11.5], act: 'read', face: [-57.1, 6.8], inside: 'yangban', inAt: [-6.3, 0.3], inFace: [-6.3, -3] },
    { block: 2, at: [-57.1, 11.5], act: 'poem', face: [-57.1, 6.8], inside: 'yangban', inAt: [-4.25, 0.3], inFace: [-4.25, -3] },
    { block: 3, at: [-57.1, 11.5], act: 'greet', face: [-57.1, 6.8], inside: 'yangban', inAt: [1.55, -0.95], inFace: [-3, -0.95] },
    { block: 4, at: [-1.3, 41], act: 'inspect', face: [-7, 41] },
    { block: 5, at: [-57.1, 11.5], act: 'eat', face: [-57.1, 6.8], inside: 'yangban', inAt: [6.3, -1.55], inFace: [6.3, 3] },
  ],
  // 中人の男性（通訳官）
  jungin_m: [
    { block: 1, at: [24.9, 2.3], act: 'docs', face: [24.9, -2], inside: 'interp', inAt: [-0.6, -2.0], inFace: [-0.6, 3], inCam: [0.95, 0.5] },
    { block: 2, at: [24.9, 2.3], act: 'envoy', face: [24.9, -2], inside: 'interp', inAt: [2.6, -2.1], inFace: [2.6, 3], inCam: [1, 0.12] },
    { block: 4, at: [28.65, 25.85], act: 'trade', face: [28.65, 33], inCam: [0.9, 0.6] },
    { block: 5, at: [24.9, 2.3], act: 'brief', face: [24.9, -2], inside: 'interp', inAt: [0.9, 1.3], inFace: [4, 1.3], inCam: [0.3, 1] },
    { block: 6, at: [24.1, -12.8], act: 'eat', face: [24.1, -18], inside: 'janchae', inAt: [-6.0, 0.4], inFace: [-6.0, 3] },
  ],
  // 両班の女性
  yangban: [
    { block: 0, at: [-55.3, -16], act: 'keunjeol', face: [-55.3, -20.7], inside: 'sadang', inAt: [0, 2.05], inFace: [0, -2], inCam: [-0.15, 1] },
    { block: 1, at: [-32.8, -10.2], act: 'direct', face: [-32.8, -3.2] },
    { block: 2, at: [-32.8, -11.3], act: 'greet', face: [-32.8, -16], inside: 'anchae', inAt: [1.5, -0.3], inFace: [0.81, 0.42], inCam: [0.65, 0.55, 0.5, 4.0, 0.5, 0.6] },
    { block: 3, at: [-32.8, -11.3], act: 'account', face: [-32.8, -16], inside: 'anchae', inAt: [-2.9, -1.0], inFace: [-2.9, 3], inCam: [1, 0.3, 0.55, 3.4, 0.35, 0.6] },
    { block: 4, at: [-32.8, -11.3], act: 'rite', face: [-32.8, -16], inside: 'anchae', inAt: [2.94, -2.2], inFace: [2.94, -4], inCam: [-0.35, 1, 0.5, 3.7, 0.3, 0.75] },
    { block: 5, at: [-32.8, -11.3], act: 'eat', face: [-32.8, -16], inside: 'anchae', inAt: [4.9, -1.0], inFace: [4.9, 3], inCam: [1, 0.3, 0.6, 3.5, 0.4, 0.6] },
  ],
  // 中人の女性
  jungin: [
    { block: 0, at: [24.1, -12.8], act: 'study', face: [24.1, -18], inside: 'janchae', inAt: [-1.9, 0.6], inFace: [-1.9, 4], inCam: [1, 0.3] },
    { block: 1, at: [34.7, -13.2], act: 'cook', face: [34.7, -18], inside: 'jkitchen', inAt: [-1.97, -1.465], inFace: [-5, -1.465], inCam: [0.22, 1], then: { inAt: [2.638, -0.614], inFace: [2.638, 3], inCam: [1, -0.3], via: [[0, -1.0], [2.0, -1.2]] } },
    { block: 2, at: [24.1, -12.8], act: 'sew', face: [24.1, -18], inside: 'janchae', inAt: [3.8, 0.108], inFace: [3.8, 4], inCam: [1, 0.3] },
    { block: 3, at: [24.1, -12.8], act: 'lunch', face: [24.1, -18], inside: 'janchae', inAt: [-1.9, 0.6], inFace: [-1.9, 4], inCam: [1, 0.3] },
    { block: 4, at: [31.55, 26.25], act: 'trade', face: [31.55, 36], inCam: [0.3, -1] },
    { block: 5, at: [24.1, -12.8], act: 'house', face: [24.1, -18], inside: 'janchae', inAt: [-1.9, 0.6], inFace: [-1.9, 4], inCam: [1, 0.3], then: { inAt: [4.456, 0.108], inFace: [4.456, 4], inCam: [1, 0.3], via: [[-1.0, -0.2], [3.4, -0.5]] } },
  ],
  // 庶民の男性
  commoner_m: [
    { block: 0, at: [24.1, 44.6], act: 'fire', face: [24.1, 41], inside: 'house', inAt: [-6.56, 0.97], inFace: [-6.56, 1.71], inCam: [-0.5, 1, 0.42, 3.2] },
    { block: 1, at: [-8.6, 40.5], act: 'hoe', face: [-8.6, 42.5], inCam: [0.8, 0.8, 0.4] },
    { block: 2, at: [-7.9, 34.7], act: 'eat', face: [-4, 36.5], inCam: [1, -0.5, 0.45, 3.9, 0.3, 0.7] },
    { block: 3, at: [34.9, 28.0], act: 'sell', face: [34.9, 26.1], inCam: [1, 0.35, 0.22] },
    { block: 4, at: [24.1, 44.6], act: 'weave', face: [24.1, 41], inside: 'house', inAt: [-0.95, -0.25], inFace: [-0.95, 1], inCam: [1, 0.35, 0.4, 3.0, 0.3, 0.5] },
  ],
  // 庶民の女性
  commoner: [
    { block: 0, at: [24.1, 44.6], act: 'fire', face: [24.1, 41], inside: 'house', inAt: [-7.27, 1.14], inFace: [-6.52, 2.14], inCam: [0.15, 1, 0.45], then: { inAt: [-5.6, 0.2], inFace: [-5.6, 3], inCam: [0.45, 1, 0.6, 2.9, 0.35, 0.4], via: [[-6.4, 0.6]] } },
    { block: 1, at: [6, 38.53], act: 'wash', face: [6, 39.6], inCam: [0.55, 1, 0.5, 3.9, 0.5, 0.7], then: { inAt: [7.6, 41.2], inFace: [7.6, 45], inCam: [0.9, -0.6, 0.5], via: [[7.4, 38.9]] } },
    { block: 2, at: [24.1, 44.6], act: 'loom', face: [24.1, 41], inside: 'house', inAt: [-1.6, 0.1], inFace: [-1.6, 0.8], inCam: [0.05, 1, 0.5, 3.1] },
    { block: 3, at: [-7.9, 34.7], act: 'eat', face: [-4, 36.5], inCam: [1, -0.5, 0.45, 3.9, 0.3, 0.7] },
    { block: 4, at: [32.2, 18.55], act: 'sell', face: [32.2, 27], inCam: [1, 0.35, 0.22] },
    { block: 5, at: [24.1, 44.6], act: 'weave', face: [24.1, 41], inside: 'house', inAt: [-1.6, 0.1], inFace: [-1.6, 0.8], inCam: [0.05, 1, 0.5, 3.1], then: { inAt: [1.0, -0.9], inFace: [1.0, 2], inCam: [1, 0.4, 0.5, 2.8, 0.3, 0.5], via: [[-1.2, -0.9]] } },
  ],
};
const TASK_COINS = 5;
const TASK_POINTS = 3;
const MISSION_COINS = 10;
const START_COINS = 30;
const MARKET_OPEN = [6, 19];

// 予定表の種類：男性と女性で予定がちがう
function roleOf(cls, gender) { return gender !== 'f' ? cls + '_m' : cls; }
function taskHours(cls, i) { return SCHEDULE_HOURS[cls][TASKS[cls][i].block]; }
function inHours([a, b], h) { return a < b ? h >= a && h < b : h >= a || h < b; }
function taskSpot(cls, i, gender) { const t = TASKS[cls][i]; return (gender === 'f' && t.f) || t.at; }
// 仕事の動作（読む・耕す・くむ など）と向く方向
function taskAction(cls, i, gender) {
  const t = TASKS[cls][i];
  const f = gender === 'f' && t.f;
  return { act: (f && t.fAct) || t.act || 'hold', face: (f && t.fFace) || t.face || null, inside: !f && t.inside, inAt: t.inAt, inFace: t.inFace, inCam: t.inCam, then: t.then, mark: t.mark };
}
// いまの時刻の仕事の番号（なければ -1）
function currentTask(cls, h) {
  const list = TASKS[cls] || [];
  for (let i = 0; i < list.length; i++) if (inHours(taskHours(cls, i), h)) return i;
  return -1;
}

// 市場の店（屋台の場所と種類は data.js の MARKET_STALLS）
const STALLS = MARKET_STALLS;
const ITEMS = [
  // [id, 屋台の種類, 値段（文）, 色]
  ['cabbage', 0, 3, '#8fc46f'], ['radish', 0, 2, '#f3efe3'], ['beans', 0, 2, '#c9a35c'],
  ['cotton', 1, 8, '#f6f1e8'], ['silk', 1, 20, '#d94e5a'], ['ramie', 1, 12, '#d8e8e4'],
  ['onggi', 2, 10, '#7a4b34'], ['baekja', 2, 15, '#eef2f6'], ['brush', 2, 6, '#3a3330'],
  ['persimmon', 3, 2, '#f08a3c'], ['pear', 3, 3, '#e8cf6a'], ['jujube', 3, 2, '#a8402f'],
  ['croaker', 4, 5, '#a9b2ba'], ['rice', 4, 6, '#f4ecd6'], ['redbean', 4, 2, '#98262b'],
  ['basket', 5, 4, '#d9a866'], ['mat', 5, 7, '#dfc27a'], ['jipsin', 5, 3, '#d8b068'],
].map(([id, kind, price, color]) => ({ id, kind, price, color }));

const ja = {
  ui: {
    welcome: 'いらっしゃい！何にしますか？',
    taskNow: 'いまの仕事', taskDone: 'すんだ', taskNone: 'いまは休む時間', go: '行く', doTask: '仕事をする',
    reward: '+{c}文 · +{p}点', coins: '{n}文', wallet: 'お金', bag: '持ち物', bagEmpty: 'まだ何も持っていません。市場の屋台で買ってみよう。',
    shop: '市場の屋台', buy: '買う', closed: '市場が閉まっている時間です（6時〜19時に開いています）。', notEnough: 'お金が足りません',
    bought: '{item}を買いました', price: '{n}文', shopNote: 'お金は「常平通宝」（1枚＝1文）。仕事をしたり体験をクリアしたりするともらえます。',
    browse: '屋台を見る', dailyAll: '今日の仕事はすべてすみました！', moneyFrom: '仕事 +{a}文 / 体験 +{b}文',
    toGo: 'あと{m}m', target: '目的地',
  },
  task: {
    royal: [
      ['問安', '大妃殿で、大妃（王の母）に朝のあいさつ「問安」をしました。王族は目上の人への礼をとても大切にしました。'],
      ['経筵', '学問所で「経筵」に出ました。学者の官僚から儒学の講義を受け、政治について話し合います。'],
      ['政務', '品階石の並ぶ庭で、官僚の報告を聞きました。官僚は位（品階）の順に並びました。'],
      ['昼の水剌', '厨房で、王の食事「水剌床」の支度を確かめました。全国から届いた食材が使われました。'],
      ['夕方の問安', 'もう一度大妃殿へ行き、大妃に夕方の「問安」をしました。そのあと部屋で読書をします。'],
    ],
    royal_m: [
      ["朝の問安", "大妃殿で、大妃（王の母）の前にひざをつき、深く頭を下げて朝のあいさつ「問安」をしました。王も、目上の人への礼をとても大切にしました。"],
      ["経筵（読書）", "学問所で「経筵」に出て、儒学や歴史の本を読みました。王は学者の官僚と本を読みながら、政治について話し合いました。"],
      ["朝議", "正殿の玉座にすわりました。官僚たちは官位・品階の順に、東に文官、西に武官と分かれて整列し、王にそろって深く礼をしました。官服の色も、品階によってちがいました。"],
      ["昼食（昼の水剌）", "寝殿で、ご飯といろいろなおかずの並んだ食事をとりました。王の食事は「水剌」と呼ばれました。"],
      ["報告書の確認・政務", "各地や役所から届いた報告書を読み、筆で返事を書きました。王への文書は「承政院」という役所が取りつぎました。"],
      ["王族との交流", "王室の人たちとあいさつをかわし、贈り物をわたしました。王室では、冠礼や冊封などの儀礼も大切にされました。このあとは寝殿で休みます。"],
    ],
    jungin_m: [
      ["外交文書の整理", "外国から届いた文書を読み、筆で書き写して整理しました。訳官は外国語と漢文の知識を使う専門職でした。"],
      ["外国使節の接待", "清から来た使節と朝鮮の役人のあいだに座り、お茶を囲んで話を通訳しました。訳官は両国の言葉をつなぐ大切な役目でした。"],
      ["外国産品の取引", "市場で品物の目録を見ながら、清から来た商人と値段を交渉しました。訳官の中には、貿易で豊かになる人もいました。"],
      ["外交情報の報告", "使節や商人から聞いた外国の様子を文書にまとめ、上役の前で読み上げて報告しました。"],
      ["夕食・就寝", "部屋で夕食を食べました。このあとは布団で休みます。"],
    ],
    yangban_m: [
      ["祖先への礼", "祠堂の中で、祖先の位牌に深く頭を下げて礼をしました。儒教では祖先をまつることがとても大切でした。"],
      ["儒学の勉強", "舎廊채で儒学の本『論語』を読みました。科挙（官僚になる試験）では、儒学の知識が問われました。"],
      ["詩文の練習", "筆に墨をつけて、漢詩を書きました。詩や文章を上手に書くことは、両班の大切な教養でした。"],
      ["客人の接待", "舎廊채に客を迎え、お茶をすすめながら学問や政治を語り合いました。"],
      ["土地の管理", "帳面を手に村の田畑を見回りました。両班の多くは土地を持つ地主でした。"],
      ["夕食・就寝", "お膳いっぱいの夕食を食べました。このあとは布団で休みます。"],
    ],
    yangban: [
      ['祖先への礼', '祠堂の中で、祖先の位牌の前にひざをつき、深く頭を下げて礼をしました。儒教では祖先をまつることがとても大切でした。'],
      ['家の指図', '안채の前で、衣食の用意や家の仕事を使用人に指図しました。両班の家では、家の中の仕事を取り仕切るのは女主人の役目でした。'],
      ['客人への対応', '안채に女性の客を迎え、向かい合って座り、お茶をすすめながら話をしました。男性の客は舎廊채、女性の客は안채と、迎える場所も分かれていました。'],
      ['家計管理', '帳面に米や布の出入りを筆で書き、そろばんで計算しました。大きな家の蓄えや支出を管理することは、女主人の大切な仕事でした。'],
      ['祭祀の準備', '祭壇を整え、なつめを盛った器を供えて礼をしました。祖先の祭祀（제사）の供え物を用意することは、両班の家の女性の大切な務めでした。'],
      ['夕食・就寝', 'お膳の前に座って夕食を食べました。このあとは寝巻きに着がえ、布団で休みます。'],
    ],
    jungin: [
      ['文字を書く', '文机の前に座って、帳面に筆で文字を書きました。中人の家では、医学・外国語・法律などの専門の仕事のために、読み書きを大切にしました。紙・筆・墨・硯は「文房四友」とよばれました。'],
      ['朝食の準備・台所の整理', 'かまどの釜で汁を煮て朝ご飯を用意し、洗った器を重ねて台所を片づけました。'],
      ['裁縫・刺繍', '布を枠に張り、針と糸で花の模様を刺しゅうしました。服や寝具を縫うことは、女性の大切な仕事でした。'],
      ['昼食', 'お膳の前に座って、ご飯とおかずを食べました。'],
      ['市場で買い物・品物の値段を比較', '野菜を手に取って見くらべ、商人に値段を聞いてから、常平通宝で買いました。'],
      ['家計管理・生活用品の整理', '帳面に家の出費を書き、そろばんで計算しました。そのあと、収納の布や道具を整理しました。'],
    ],
    commoner: [
      ["かまどの火・朝食の準備", "夜明けにかまどに火をおこし、大根や青菜を切って朝ご飯の用意をしました。かまどの熱はオンドルの床も温めます。"],
      ["井戸で水汲み・洗濯", "つるべで井戸の水をくみ、そのわきで洗濯をしました。水くみと洗濯は、毎日かかせない女性の仕事でした。"],
      ["織物", "機に座って布を織りました。木綿や麻の布は家で作り、税として納めることもありました。"],
      ["昼食・休息", "木のかげにお膳を置いて昼ご飯を食べ、ひと休みしました。"],
      ["市場で売る", "市場の屋台で、家でとれた農産物や手作りの品を売りました。各地に5日ごとに開く場市がありました。"],
      ["機織り・衣服の補修", "もう一度機を織り、そのあと、やぶれた服に布をあてて針と糸でつくろいました。布は貴重で、服は何度も直して着ました。このあとは布団で休みます。"],
    ],
    commoner_m: [
      ["かまどの火", "夜明け前にかまどに火をおこしました。かまどの熱はオンドルの床も温めます。"],
      ["田畑を耕す", "田畑を耕しました。常民の多くは農民で、租税を納め、兵役もつとめました。"],
      ["昼の休み", "畑のそばの木のかげで、運んでもらった軽い食事を食べてひと休みしました。"],
      ["市場で売る", "市場の屋台で作物を売りました。各地に5日ごとに開く場市がありました。"],
      ["夜なべ", "家で、灯りのそばに座ってわらじを編みました。暗くなっても家の仕事は続きました。"],
    ],
  },
  item: {
    cabbage: ['白菜', '漬物や汁物に使う野菜。'], radish: ['大根', 'キムチや煮物に使う。'], beans: ['大豆', 'みそや醤油の材料。'],
    cotton: ['木綿の布', '庶民の服の布。税として納めることもあった。'], silk: ['絹の布', '両班や王族の晴れ着に使う高い布。'], ramie: ['苧麻（モシ）の布', '夏用の涼しい布。'],
    onggi: ['甕（オンギ）', '醤油・みそ・キムチを保存する焼き物。'], baekja: ['白磁の器', '朝鮮時代に好まれた白い焼き物。'], brush: ['筆', '文房四宝の1つ。書堂の子どもも使った。'],
    persimmon: ['柿', '干し柿にして冬に食べた。'], pear: ['梨', '甘くて水分の多い果物。'], jujube: ['なつめ', '祭祀や薬にも使った。'],
    croaker: ['イシモチ（チョギ）', '塩づけにして干し、祭祀や晴れの日の食卓に出した魚。'], rice: ['米', '税としても納めた大切な穀物。布とならんで、お金のかわりにもなった。'], redbean: ['小豆', '冬至に小豆がゆを作って食べた。'],
    basket: ['竹かご', '野菜や穀物を入れて運んだり、しまったりする。'], mat: ['ござ（トッチャリ）', 'いぐさなどで編んだ敷物。床に広げて座る。'], jipsin: ['わらじ（チプシン）', '稲わらで編んだはき物。農家が夜なべで作って売った。'],
  },
};
const ko = {
  ui: {
    welcome: '어서 오세요! 뭘 드릴까요?',
    taskNow: '지금 할 일', taskDone: '완료', taskNone: '지금은 쉬는 시간', go: '가기', doTask: '일하기',
    reward: '+{c}푼 · +{p}점', coins: '{n}푼', wallet: '돈', bag: '소지품', bagEmpty: '아직 가진 것이 없어요. 시장 가게에서 사 보세요.',
    shop: '시장 가게', buy: '사기', closed: '시장이 문을 닫은 시간이에요(6시~19시에 열려요).', notEnough: '돈이 부족해요',
    bought: '{item}을(를) 샀어요', price: '{n}푼', shopNote: '돈은 「상평통보」(1개 = 1푼). 일을 하거나 체험을 마치면 받을 수 있어요.',
    browse: '가게 보기', dailyAll: '오늘 할 일을 모두 마쳤어요!', moneyFrom: '일 +{a}푼 / 체험 +{b}푼',
    toGo: '{m}m 남음', target: '목적지',
  },
  task: {
    royal: [
      ['문안', '대비전에서 대비(왕의 어머니)께 아침 인사 「문안」을 드렸어요. 왕실은 웃어른에 대한 예를 매우 중요하게 여겼어요.'],
      ['경연', '학문소에서 「경연」에 참석했어요. 학자 관리에게 유학 강의를 듣고 정치를 논의해요.'],
      ['정무', '품계석이 늘어선 마당에서 관리들의 보고를 들었어요. 관리들은 품계 순서대로 섰어요.'],
      ['점심 수라', '수라간에서 왕의 식사 「수라상」 준비를 살폈어요. 전국에서 올라온 식재료를 썼어요.'],
      ['저녁 문안', '다시 대비전으로 가서 대비께 저녁 「문안」을 드렸어요. 그 뒤 방에서 책을 읽어요.'],
    ],
    royal_m: [
      ["아침 문안", "대비전에서 대비(왕의 어머니) 앞에 무릎을 꿇고 깊이 절하며 아침 인사 「문안」을 드렸어요. 왕도 윗사람에 대한 예를 매우 소중히 여겼어요."],
      ["경연(독서)", "학문소에서 「경연」에 나가 유학과 역사 책을 읽었어요. 왕은 학자 관료들과 책을 읽으며 정치를 의논했어요."],
      ["조회", "정전의 옥좌에 앉았어요. 신하들은 품계 순서대로 동쪽에 문관, 서쪽에 무관으로 나누어 줄지어 서서 왕에게 일제히 깊이 절했어요. 관복의 색도 품계에 따라 달랐어요."],
      ["점심 수라", "침전에서 밥과 여러 가지 반찬이 놓인 식사를 했어요. 왕의 식사는 「수라」라고 불렀어요."],
      ["보고서 확인·정무", "각지와 관청에서 올라온 보고서를 읽고 붓으로 답을 썼어요. 왕에게 올리는 문서는 「승정원」이라는 관청이 전했어요."],
      ["왕족과의 교류", "왕실 사람들과 인사를 나누고 선물을 건넸어요. 왕실에서는 관례와 책봉 같은 의례도 중요했어요. 이제 침전에서 쉬어요."],
    ],
    jungin_m: [
      ["외교 문서 정리", "외국에서 온 문서를 읽고 붓으로 옮겨 적으며 정리했어요. 역관은 외국어와 한문 지식을 쓰는 전문직이었어요."],
      ["외국 사신 접대", "청나라 사신과 조선 관리 사이에 앉아 차를 마시며 이야기를 통역했어요. 역관은 두 나라의 말을 이어 주는 중요한 역할을 했어요."],
      ["외국 물품 거래", "시장에서 물품 목록을 보며 청나라 상인과 값을 흥정했어요. 역관 가운데는 무역으로 부유해진 사람도 있었어요."],
      ["외교 정보 보고", "사신과 상인에게 들은 외국 소식을 문서로 정리해 윗사람 앞에서 읽으며 보고했어요."],
      ["저녁 식사·취침", "방에서 저녁을 먹었어요. 이제 이불에서 쉬어요."],
    ],
    yangban_m: [
      ["조상께 드리는 예", "사당 안에서 조상의 신주에 깊이 절을 올렸어요. 유교에서는 조상을 모시는 일이 매우 중요했어요."],
      ["유학 공부", "사랑채에서 유학 책 『논어』를 읽었어요. 과거(관리가 되는 시험)에서는 유학 지식을 물었어요."],
      ["시문 연습", "붓에 먹을 묻혀 한시를 썼어요. 시와 글을 잘 짓는 것은 양반의 중요한 교양이었어요."],
      ["손님 접대", "사랑채에 손님을 맞아 차를 권하며 학문과 정치를 이야기했어요."],
      ["토지 관리", "장부를 들고 마을 논밭을 둘러보았어요. 많은 양반은 땅을 가진 지주였어요."],
      ["저녁 식사·취침", "상 가득 차린 저녁을 먹었어요. 이제 이불에서 쉬어요."],
    ],
    yangban: [
      ['조상께 드리는 예', '사당 안에서 조상의 신주 앞에 무릎을 꿇고 깊이 절을 올렸어요. 유교에서는 조상을 모시는 일이 매우 중요했어요.'],
      ['집안일 지휘', '안채 앞에서 옷과 음식 준비, 집안일을 하인에게 일렀어요. 양반 집에서는 안주인이 집안 살림을 맡아 다스렸어요.'],
      ['손님 맞이', '안채에 여자 손님을 맞아 마주 앉아 차를 권하며 이야기를 나누었어요. 남자 손님은 사랑채, 여자 손님은 안채로, 맞이하는 곳도 나뉘어 있었어요.'],
      ['살림 돈 관리', '장부에 쌀과 베가 들고 난 것을 붓으로 적고 주판으로 계산했어요. 큰 집의 재물과 지출을 관리하는 일은 안주인의 중요한 일이었어요.'],
      ['제사 준비', '제상을 차리고 대추를 담은 그릇을 올린 뒤 절을 했어요. 조상의 제사에 올릴 음식을 준비하는 일은 양반 집 여성의 중요한 책임이었어요.'],
      ['저녁 식사·취침', '상 앞에 앉아 저녁을 먹었어요. 이제 잠옷으로 갈아입고 이불에서 쉬어요.'],
    ],
    jungin: [
      ['글쓰기', '책상 앞에 앉아 공책에 붓으로 글을 썼어요. 중인 집안은 의학·외국어·법률 같은 전문 일을 위해 읽고 쓰기를 소중히 여겼어요. 종이·붓·먹·벼루는 \'문방사우\'라고 불렸어요.'],
      ['아침 준비·부엌 정리', '아궁이 솥에 국을 끓여 아침을 준비하고, 씻은 그릇을 포개어 부엌을 정리했어요.'],
      ['바느질·자수', '천을 틀에 끼우고 바늘과 실로 꽃무늬를 수놓았어요. 옷과 이부자리를 짓는 일은 여성의 중요한 일이었어요.'],
      ['점심 식사', '밥상 앞에 앉아 밥과 반찬을 먹었어요.'],
      ['장보기·물건값 비교', '채소를 들고 견주어 보고, 상인에게 값을 물어본 뒤 상평통보로 샀어요.'],
      ['살림 돈 관리·생활용품 정리', '장부에 집안 지출을 적고 주판으로 계산했어요. 그다음 광의 천과 도구를 정리했어요.'],
    ],
    commoner: [
      ["아궁이 불·아침 준비", "새벽에 아궁이에 불을 지피고, 무와 푸성귀를 썰어 아침밥을 준비했어요. 아궁이의 열은 온돌 바닥도 데워요."],
      ["우물에서 물 긷기·빨래", "두레박으로 우물물을 긷고, 그 옆에서 빨래를 했어요. 물 긷기와 빨래는 날마다 빠질 수 없는 여성의 일이었어요."],
      ["베 짜기", "베틀에 앉아 베를 짰어요. 무명과 삼베는 집에서 만들었고 세금으로 내기도 했어요."],
      ["점심·휴식", "나무 그늘에 상을 놓고 점심을 먹으며 잠시 쉬었어요."],
      ["시장에서 팔기", "시장 가게에서 집에서 거둔 농산물과 손수 만든 물건을 팔았어요. 각지에 5일마다 열리는 장시가 있었어요."],
      ["베 짜기·옷 수선", "다시 베를 짜고, 그다음 해진 옷에 천을 대어 바늘과 실로 기웠어요. 천이 귀해서 옷은 몇 번이고 고쳐 입었어요. 이제 이불에서 쉬어요."],
    ],
    commoner_m: [
      ["아궁이 불", "해 뜨기 전에 아궁이에 불을 지폈어요. 아궁이의 열은 온돌 바닥도 데워요."],
      ["논밭 갈기", "논밭을 갈았어요. 상민의 대부분은 농민으로, 조세를 내고 군역도 졌어요."],
      ["새참", "밭 가까운 나무 그늘에서 가져다준 새참을 먹으며 잠시 쉬었어요."],
      ["시장에서 팔기", "시장 가게에서 곡식과 채소를 팔았어요. 각지에 5일마다 열리는 장시가 있었어요."],
      ["밤일", "집에서 등잔불 곁에 앉아 짚신을 삼았어요. 어두워져도 집안일은 계속되었어요."],
    ],
  },
  item: {
    cabbage: ['배추', '김치나 국에 쓰는 채소.'], radish: ['무', '김치나 조림에 써요.'], beans: ['콩', '된장과 간장의 재료.'],
    cotton: ['무명', '백성의 옷감. 세금으로 내기도 했어요.'], silk: ['비단', '양반과 왕실의 나들이옷에 쓰는 비싼 천.'], ramie: ['모시', '여름용 시원한 천.'],
    onggi: ['옹기', '간장·된장·김치를 보관하는 그릇.'], baekja: ['백자 그릇', '조선 시대에 사랑받은 흰 자기.'], brush: ['붓', '문방사우의 하나. 서당 아이들도 썼어요.'],
    persimmon: ['감', '곶감으로 만들어 겨울에 먹었어요.'], pear: ['배', '달고 물이 많은 과일.'], jujube: ['대추', '제사나 약에도 썼어요.'],
    croaker: ['조기', '소금에 절여 말려서 제사상이나 잔칫상에 올린 생선.'], rice: ['쌀', '세금으로도 냈던 귀한 곡식. 베와 함께 돈처럼 쓰이기도 했다.'], redbean: ['팥', '동지에 팥죽을 쑤어 먹었다.'],
    basket: ['대바구니', '채소나 곡식을 담아 나르거나 보관한다.'], mat: ['돗자리', '왕골 등으로 엮은 깔개. 바닥에 펴고 앉는다.'], jipsin: ['짚신', '볏짚으로 삼은 신. 농가에서 밤일로 만들어 팔았다.'],
  },
};
const en = {
  ui: {
    welcome: 'Welcome! What would you like?',
    taskNow: 'Task now', taskDone: 'done', taskNone: 'Rest time now', go: 'Go', doTask: 'Do task',
    reward: '+{c} pun · +{p} pts', coins: '{n} pun', wallet: 'Money', bag: 'Bag', bagEmpty: 'Nothing yet. Try buying something at a market stall.',
    shop: 'Market stall', buy: 'Buy', closed: 'The market is closed now (open 6:00–19:00).', notEnough: 'Not enough money',
    bought: 'You bought: {item}', price: '{n} pun', shopNote: 'Money is Sangpyeong Tongbo coins (1 coin = 1 pun). Earn it by doing tasks and clearing experiences.',
    browse: 'Browse stall', dailyAll: 'All of today’s tasks are done!', moneyFrom: 'Tasks +{a} / Experiences +{b}',
    toGo: '{m} m to go', target: 'Destination',
  },
  task: {
    royal: [
      ['Morning greeting', 'In the Queen Dowager’s Hall you greeted the queen dowager (the king’s mother) — munan. The royal family valued respect for elders highly.'],
      ['Royal lecture', 'In the study hall you joined gyeongyeon: scholar-officials lectured on Confucianism and discussed politics.'],
      ['State affairs', 'In the courtyard lined with pumgyeseok rank stones you heard officials’ reports. Officials lined up by rank.'],
      ['Midday sura', 'In the royal kitchen you checked the preparation of the king’s meal, surasang, made from food sent from all over the country.'],
      ['Evening greeting', 'You went back to the Queen Dowager’s Hall for the evening munan. After that you read books in your room.'],
    ],
    royal_m: [
      ["Morning greeting", "In the Queen Dowager’s Hall you knelt and bowed deeply to the queen dowager (the king’s mother) — munan. Even the king showed great respect to his elders."],
      ["Royal lecture and reading", "You attended the gyeongyeon in the study hall and read books on Confucianism and history. The king read with scholar-officials and discussed government with them."],
      ["Court assembly", "You sat on the throne in the main hall. The officials lined up by rank, civil officials on the east and military officials on the west, and all bowed deeply to the king together. The colour of their robes also showed their rank."],
      ["Midday sura", "In the sleeping hall you ate rice with many side dishes. The king’s meal was called sura."],
      ["Reading reports", "You read reports sent from the provinces and offices, and wrote replies with a brush. An office called the Seungjeongwon passed documents to the king."],
      ["Time with the royal family", "You greeted members of the royal family and gave them a gift. Ceremonies such as coming-of-age rites and investitures mattered greatly at court. Now rest in the sleeping hall."],
    ],
    jungin_m: [
      ["Sorting diplomatic papers", "You read documents from abroad and copied them out with a brush. Interpreters were specialists in foreign languages and classical Chinese."],
      ["Receiving foreign envoys", "Seated between an envoy from Qing China and a Joseon official, you interpreted their talk over tea. Interpreters linked the two countries’ languages."],
      ["Trading foreign goods", "At the market you checked a list of goods and bargained with a merchant from Qing China. Some interpreters grew rich through trade."],
      ["Reporting diplomatic news", "You wrote up what you had heard from envoys and merchants about other countries, and read the report aloud to your superior."],
      ["Dinner and sleep", "You ate dinner in your room. Now it is time to rest."],
    ],
    yangban_m: [
      ["Honoring the ancestors", "Inside the sadang shrine you bowed deeply to the ancestral tablets. Honoring ancestors was central to Confucianism."],
      ["Confucian study", "In the sarangchae you read the Analects. The gwageo civil service exam tested knowledge of the Confucian classics."],
      ["Writing poetry", "You dipped the brush in ink and wrote a Chinese-style poem. Writing fine poems and prose was an important skill for yangban."],
      ["Receiving a guest", "You welcomed a guest to the sarangchae, served tea, and talked about learning and politics."],
      ["Managing the land", "Ledger in hand, you looked over the village fields. Many yangban were landowners."],
      ["Dinner and sleep", "You ate dinner from a table full of dishes. Now it is time to rest."],
    ],
    yangban: [
      ['Honoring the ancestors', 'Inside the sadang shrine you knelt before the ancestral tablets and bowed deeply. Honoring ancestors was central to Confucianism.'],
      ['Directing the household', 'In front of the anchae you told a servant what to do about clothes, food and housework. In a yangban home, the lady of the house was in charge of everything inside it.'],
      ['Receiving a guest', 'You welcomed a lady to the anchae, sat face to face and talked over tea. Male guests were received in the sarangchae and female guests in the anchae.'],
      ['Household accounts', 'You wrote down the rice and cloth coming in and going out with a brush, and added it up on an abacus. Managing a large home’s stores and spending was important work for its lady.'],
      ['Preparing the ancestral rite', 'You set the altar, offered a dish of jujubes and bowed. Preparing the offerings for jesa, the ancestral rite, was an important duty for women of yangban families.'],
      ['Dinner and sleep', 'You sat down at the table and ate dinner. Now change into your nightclothes and rest.'],
    ],
    jungin: [
      ['Writing', 'You sat at the writing desk and wrote in a notebook with a brush. Jungin families valued literacy, because their specialist work in medicine, foreign languages and law depended on it. Paper, brush, ink stick and inkstone were called the "four friends of the study".'],
      ['Breakfast and the kitchen', 'You cooked soup in the cauldron for breakfast, then stacked the clean bowls and tidied the kitchen.'],
      ['Sewing and embroidery', 'You stretched cloth on a frame and embroidered flowers with needle and thread. Sewing clothes and bedding was important work for women.'],
      ['Lunch', 'You sat down at the low table and ate rice and side dishes.'],
      ['Shopping and comparing prices', 'You picked up vegetables to compare them, asked the merchant the price, and paid with Sangpyeong Tongbo coins.'],
      ['Household money and tidying', 'You wrote the household spending in a ledger and added it up on an abacus. Then you put the cloth and tools in the storeroom in order.'],
    ],
    commoner: [
      ["Lighting the stove and making breakfast", "At dawn you lit the kitchen stove and cut radish and greens for breakfast. Its heat also warms the ondol floor."],
      ["Drawing water and washing", "You drew water from the well with a bucket on a rope and did the laundry beside it. Fetching water and washing were women’s work every single day."],
      ["Weaving", "You sat at the loom and wove cloth. Cotton and hemp cloth was made at home and sometimes paid as tax."],
      ["Lunch and rest", "You set a small table in the shade of a tree, ate lunch and rested for a while."],
      ["Selling at market", "At a market stall you sold crops and handmade goods from home. Markets (jangsi) opened every five days around the country."],
      ["Weaving and mending clothes", "You wove some more, then sewed a patch on torn clothes with needle and thread. Cloth was precious, so clothes were mended many times. Now it is time to sleep."],
    ],
    commoner_m: [
      ["Lighting the stove", "Before dawn you lit the kitchen stove. Its heat also warms the ondol floor."],
      ["Plowing", "You plowed the fields. Most commoners were farmers who paid taxes (jose) and served in the army."],
      ["Field snack", "You rested in the shade of a tree near the field and ate a light meal brought out to you."],
      ["Selling at market", "You sold crops at a market stall. Markets (jangsi) opened every five days around the country."],
      ["Night work", "At home, sitting by the lamp, you wove straw sandals. Housework went on after dark."],
    ],
  },
  item: {
    cabbage: ['Napa cabbage', 'For kimchi and soups.'], radish: ['Radish', 'For kimchi and stews.'], beans: ['Soybeans', 'Used to make bean paste and soy sauce.'],
    cotton: ['Cotton cloth', 'Everyday clothing cloth; sometimes paid as tax.'], silk: ['Silk', 'Costly cloth for yangban and royal formal wear.'], ramie: ['Ramie cloth', 'Cool cloth for summer.'],
    onggi: ['Onggi jar', 'Earthenware for storing sauces and kimchi.'], baekja: ['White porcelain bowl', 'Joseon people loved white porcelain.'], brush: ['Brush', 'One of the Four Treasures of the Study.'],
    persimmon: ['Persimmon', 'Dried to eat in winter.'], pear: ['Pear', 'Sweet and juicy.'], jujube: ['Jujube', 'Used in rites and medicine.'],
    croaker: ['Yellow croaker', 'Salted and dried, this fish was served at ancestral rites and feasts.'], rice: ['Rice', 'A precious grain that was also paid as tax. Like cloth, it could be used in place of money.'], redbean: ['Red beans', 'Cooked into red bean porridge at the winter solstice.'],
    basket: ['Bamboo basket', 'For carrying and storing vegetables and grain.'], mat: ['Woven mat (dotjari)', 'A floor mat woven from sedge. People spread it out to sit on.'], jipsin: ['Straw shoes (jipsin)', 'Shoes woven from rice straw. Farm families made them in the evenings to sell.'],
  },
};
const zh = {
  ui: {
    welcome: '欢迎光临！要买什么？',
    taskNow: '现在的工作', taskDone: '完成', taskNone: '现在是休息时间', go: '前往', doTask: '做工作',
    reward: '+{c}文 · +{p}分', coins: '{n}文', wallet: '钱', bag: '随身物品', bagEmpty: '还没有东西。去市场的摊位买买看吧。',
    shop: '市场摊位', buy: '买', closed: '现在市场关门了（6点～19点开放）。', notEnough: '钱不够',
    bought: '买了{item}', price: '{n}文', shopNote: '钱是“常平通宝”（1枚＝1文）。做工作或完成体验就能得到。',
    browse: '看摊位', dailyAll: '今天的工作全部完成了！', moneyFrom: '工作 +{a}文 / 体验 +{b}文',
    toGo: '还有{m}米', target: '目的地',
  },
  task: {
    royal: [
      ['问安', '在大妃殿向大妃（王的母亲）行早晨的问候“问安”。王室非常重视对长辈的礼节。'],
      ['经筵', '在学问所参加“经筵”，听学者官员讲授儒学并讨论政治。'],
      ['政务', '在排列着品阶石的庭院里听取官员的报告。官员按品阶顺序站立。'],
      ['午间水剌', '在厨房查看王的膳食“水剌床”的准备。使用全国送来的食材。'],
      ['傍晚问安', '再次前往大妃殿，向大妃行傍晚的“问安”，然后回房读书。'],
    ],
    royal_m: [
      ["早晨问安", "在大妃殿，向大妃（国王的母亲）跪下，深深行礼，进行早晨的“问安”。国王也非常重视对长辈的礼节。"],
      ["经筵（读书）", "在学问所出席“经筵”，阅读儒学和历史书籍。国王与学者官员一起读书，并讨论政治。"],
      ["朝议", "坐在正殿的宝座上。官员们按品阶排列，文官在东，武官在西，一起向国王深深行礼。官服的颜色也因品阶而不同。"],
      ["午膳（水剌）", "在寝殿吃了米饭和各种小菜。国王的膳食称为“水剌”。"],
      ["批阅报告·政务", "阅读各地和官署送来的报告，并用毛笔写下答复。呈给国王的文书由“承政院”转递。"],
      ["与王族交流", "与王室成员互相问候，并赠送礼物。王室也很重视冠礼、册封等礼仪。接下来在寝殿休息。"],
    ],
    jungin_m: [
      ["整理外交文书", "阅读外国送来的文书，并用毛笔抄写整理。译官是运用外语和汉文知识的专门职业。"],
      ["接待外国使节", "坐在清朝使节和朝鲜官员之间，一边喝茶一边为他们翻译。译官担负着沟通两国语言的重要职责。"],
      ["交易外国商品", "在市场看着货物目录，与清朝商人商谈价格。译官中也有人靠贸易致富。"],
      ["报告外交信息", "把从使节和商人那里听到的外国情况整理成文书，在上级面前宣读报告。"],
      ["晚餐·就寝", "在房间里吃了晚餐。接下来就在被褥里休息。"],
    ],
    yangban_m: [
      ["祭拜祖先", "在祠堂里向祖先的牌位深深行礼。儒教非常重视祭祀祖先。"],
      ["学习儒学", "在舍廊채读了儒学书籍《论语》。科举（成为官员的考试）会考儒学知识。"],
      ["练习诗文", "用毛笔蘸墨写了汉诗。写好诗文是两班重要的教养。"],
      ["接待客人", "在舍廊채迎接客人，一边请客人喝茶，一边谈论学问和政治。"],
      ["管理土地", "拿着账本查看了村里的田地。许多两班是拥有土地的地主。"],
      ["晚餐·就寝", "吃了满满一桌的晚餐。接下来就在被褥里休息。"],
    ],
    yangban: [
      ['祭拜祖先', '在祠堂里，跪在祖先的牌位前深深低头行礼。儒教非常重视祭祀祖先。'],
      ['主持家务', '在안채前，吩咐仆人准备衣食、做家务。在两班家里，家中的事务由女主人主持。'],
      ['接待客人', '在안채迎接女客，面对面坐下，一边请茶一边聊天。男客在舍廊채接待，女客在안채接待，地方是分开的。'],
      ['管理家计', '用毛笔在账本上记下米和布的收支，再用算盘计算。管理大家庭的积蓄和开支，是女主人的重要工作。'],
      ['准备祭祀', '布置祭坛，供上一盘红枣并行礼。准备祭祀祖先的供品，是两班家女性的重要职责。'],
      ['晚餐·就寝', '坐在饭桌前吃了晚餐。接下来换上睡衣，在被褥里休息。'],
    ],
    jungin: [
      ['写字', '坐在书桌前，用毛笔在本子上写字。中人家庭从事医学、外语、法律等专业工作，所以很重视读写。纸、笔、墨、砚被称为“文房四友”。'],
      ['准备早饭、整理厨房', '在灶上的锅里煮汤准备早饭，再把洗好的碗叠起来，收拾好厨房。'],
      ['缝纫、刺绣', '把布绷在架子上，用针线绣出花纹。缝制衣服和被褥是女性的重要工作。'],
      ['午饭', '坐在小桌前吃了米饭和小菜。'],
      ['买东西、比较价钱', '拿起蔬菜比较，向商人问过价钱后，用常平通宝买下。'],
      ['管理家计、整理生活用品', '在账本上记下家里的开支，用算盘计算。然后整理了库房里的布料和工具。'],
    ],
    commoner: [
      ["生灶火・准备早饭", "天亮时在灶里生火，切萝卜和青菜准备早饭。灶的热也会温暖温突的地面。"],
      ["在井边打水・洗衣", "用吊桶从井里打水，在井旁洗衣。打水和洗衣是女性每天不可缺少的工作。"],
      ["织布", "坐在织机前织布。棉布和麻布在家里制作，有时也作为税缴纳。"],
      ["午饭・休息", "在树荫下摆好小饭桌，吃午饭，休息一下。"],
      ["在市场卖东西", "在市场摊位上卖家里收获的农产品和手工制品。各地有每五天开一次的场市。"],
      ["织布・缝补衣服", "又织了一会儿布，然后用针线给破了的衣服打补丁。布很珍贵，衣服要补了又补。接下来就在被褥里休息。"],
    ],
    commoner_m: [
      ["生灶火", "天亮前在灶里生火。灶的热也会温暖温突的地面。"],
      ["耕田", "耕种田地。常民大多是农民，要缴纳租税，也要服兵役。"],
      ["田间小憩", "在田地旁的树荫下吃送来的简单饭食，休息一下。"],
      ["在市场卖东西", "在市场摊位上卖农作物。各地有每五天开一次的场市。"],
      ["夜间工作", "在家里坐在灯旁编草鞋。天黑后家务仍在继续。"],
    ],
  },
  item: {
    cabbage: ['白菜', '用来做泡菜和汤。'], radish: ['萝卜', '用来做泡菜和炖菜。'], beans: ['黄豆', '大酱和酱油的原料。'],
    cotton: ['棉布', '百姓衣服的布料，有时作为税缴纳。'], silk: ['丝绸', '两班和王室礼服用的昂贵布料。'], ramie: ['苎麻布', '夏天穿的凉爽布料。'],
    onggi: ['瓮器', '保存酱油、大酱、泡菜的陶器。'], baekja: ['白瓷碗', '朝鲜时代人们喜爱的白色瓷器。'], brush: ['毛笔', '文房四宝之一。书堂的孩子也用。'],
    persimmon: ['柿子', '晒成柿饼冬天吃。'], pear: ['梨', '甜而多汁的水果。'], jujube: ['枣', '也用于祭祀和药材。'],
    croaker: ['黄鱼', '用盐腌好晒干，是祭祀和宴席上的鱼。'], rice: ['大米', '也用来交税的珍贵粮食，和布一样可以当钱用。'], redbean: ['红豆', '冬至时煮红豆粥吃。'],
    basket: ['竹篮', '用来搬运和存放蔬菜、粮食。'], mat: ['草席', '用莞草等编成的垫子，铺在地上坐。'], jipsin: ['草鞋', '用稻草编的鞋，农家晚上编好拿去卖。'],
  },
};
const vi = {
  ui: {
    welcome: 'Mời vào! Bạn muốn mua gì?',
    taskNow: 'Việc bây giờ', taskDone: 'xong', taskNone: 'Bây giờ là giờ nghỉ', go: 'Đi', doTask: 'Làm việc',
    reward: '+{c} xu · +{p} điểm', coins: '{n} xu', wallet: 'Tiền', bag: 'Đồ mang theo', bagEmpty: 'Chưa có gì. Hãy thử mua ở sạp chợ.',
    shop: 'Sạp chợ', buy: 'Mua', closed: 'Chợ đang đóng cửa (mở 6:00–19:00).', notEnough: 'Không đủ tiền',
    bought: 'Đã mua: {item}', price: '{n} xu', shopNote: 'Tiền là đồng Thường Bình Thông Bảo (1 đồng = 1 xu). Nhận được khi làm việc và hoàn thành trải nghiệm.',
    browse: 'Xem sạp', dailyAll: 'Đã xong mọi việc hôm nay!', moneyFrom: 'Việc +{a} / Trải nghiệm +{b}',
    toGo: 'còn {m} m', target: 'Điểm đến',
  },
  task: {
    royal: [
      ['Vấn an buổi sáng', 'Tại điện Đại phi, bạn chào buổi sáng Đại phi (mẹ vua) — vấn an. Hoàng tộc rất coi trọng lễ với người trên.'],
      ['Kinh diên', 'Tại nhà học, bạn dự kinh diên: quan học giả giảng Nho học và cùng bàn chuyện chính sự.'],
      ['Chính sự', 'Ở sân có hàng phẩm giai thạch, bạn nghe quan lại báo cáo. Quan lại đứng theo thứ bậc.'],
      ['Sura buổi trưa', 'Ở nhà bếp, bạn xem chuẩn bị bữa ăn của vua — surasang, làm từ thực phẩm gửi về từ khắp nước.'],
      ['Vấn an buổi chiều', 'Bạn lại đến điện Đại phi để vấn an buổi chiều, rồi về phòng đọc sách.'],
    ],
    royal_m: [
      ["Vấn an buổi sáng", "Tại điện Đại phi, bạn quỳ xuống và cúi lạy sâu trước Đại phi (mẹ của vua) để vấn an buổi sáng. Nhà vua cũng rất coi trọng lễ nghĩa với bề trên."],
      ["Kinh diên (đọc sách)", "Bạn dự buổi “kinh diên” ở nhà học, đọc sách Nho học và lịch sử. Vua cùng các quan học giả đọc sách và bàn việc trị nước."],
      ["Họp triều", "Bạn ngồi trên ngai vàng trong chính điện. Các quan xếp hàng theo phẩm cấp, quan văn bên đông, quan võ bên tây, và cùng cúi lạy nhà vua. Màu quan phục cũng khác nhau theo phẩm cấp."],
      ["Bữa trưa (sura)", "Trong tẩm điện, bạn ăn cơm với nhiều món ăn kèm. Bữa ăn của vua được gọi là “sura”."],
      ["Xem tấu chương", "Bạn đọc các bản báo cáo gửi từ khắp nơi và viết trả lời bằng bút lông. Văn thư dâng vua được chuyển qua cơ quan “Thừa chính viện”."],
      ["Gặp gỡ hoàng tộc", "Bạn chào hỏi người trong hoàng tộc và trao quà. Các nghi lễ như lễ trưởng thành và sắc phong rất được coi trọng. Giờ hãy nghỉ ngơi ở tẩm điện."],
    ],
    jungin_m: [
      ["Sắp xếp văn thư ngoại giao", "Bạn đọc văn thư từ nước ngoài và dùng bút lông chép lại. Dịch quan là nghề chuyên môn, cần giỏi ngoại ngữ và Hán văn."],
      ["Tiếp sứ thần nước ngoài", "Ngồi giữa sứ thần nhà Thanh và quan Joseon, bạn phiên dịch câu chuyện bên bàn trà. Dịch quan là cầu nối ngôn ngữ giữa hai nước."],
      ["Buôn bán hàng ngoại quốc", "Ở chợ, bạn xem danh mục hàng và thương lượng giá với thương nhân nhà Thanh. Có dịch quan trở nên giàu có nhờ buôn bán."],
      ["Báo cáo tin tức ngoại giao", "Bạn ghi lại những điều nghe được từ sứ thần và thương nhân về nước ngoài, rồi đọc báo cáo trước cấp trên."],
      ["Bữa tối và đi ngủ", "Bạn ăn bữa tối trong phòng. Giờ là lúc nghỉ ngơi."],
    ],
    yangban_m: [
      ["Lễ tổ tiên", "Trong từ đường, bạn cúi lạy bài vị tổ tiên. Thờ cúng tổ tiên rất quan trọng trong Nho giáo."],
      ["Học Nho học", "Ở sarangchae, bạn đọc sách Luận ngữ. Khoa cử (kỳ thi làm quan) hỏi về kiến thức Nho học."],
      ["Luyện thơ văn", "Bạn chấm mực và viết một bài thơ chữ Hán. Viết thơ văn hay là học vấn quan trọng của yangban."],
      ["Tiếp khách", "Bạn đón khách ở sarangchae, mời trà và bàn về học vấn, chính sự."],
      ["Quản lý ruộng đất", "Bạn cầm sổ đi xem ruộng làng. Nhiều yangban là địa chủ."],
      ["Bữa tối và đi ngủ", "Bạn ăn bữa tối với mâm cơm đầy món. Giờ là lúc nghỉ ngơi."],
    ],
    yangban: [
      ['Lễ tổ tiên', 'Trong từ đường, bạn quỳ trước bài vị tổ tiên và cúi lạy thật sâu. Thờ cúng tổ tiên rất quan trọng trong Nho giáo.'],
      ['Sai bảo việc nhà', 'Trước anchae, bạn dặn người hầu lo áo quần, cơm nước và việc nhà. Trong nhà yangban, bà chủ là người quán xuyến mọi việc bên trong.'],
      ['Tiếp khách', 'Bạn đón một vị khách nữ ở anchae, ngồi đối diện, mời trà và trò chuyện. Khách nam được tiếp ở sarangchae, khách nữ ở anchae.'],
      ['Quản lý chi tiêu', 'Bạn dùng bút lông ghi gạo và vải nhập xuất vào sổ rồi tính bằng bàn tính. Quản lý của cải và chi tiêu của một gia đình lớn là việc quan trọng của bà chủ.'],
      ['Chuẩn bị lễ cúng', 'Bạn bày bàn thờ, dâng đĩa táo tàu rồi cúi lạy. Chuẩn bị đồ cúng tổ tiên (jesa) là bổn phận quan trọng của phụ nữ nhà yangban.'],
      ['Bữa tối và đi ngủ', 'Bạn ngồi vào mâm ăn tối. Sau đó thay đồ ngủ và nghỉ ngơi.'],
    ],
    jungin: [
      ['Viết chữ', 'Bạn ngồi trước bàn viết và viết chữ vào sổ bằng bút lông. Nhà trung nhân làm các nghề chuyên môn như y học, ngoại ngữ, luật pháp nên rất coi trọng việc đọc viết. Giấy, bút, mực và nghiên được gọi là "bốn người bạn của phòng văn".'],
      ['Bữa sáng và dọn bếp', 'Bạn nấu canh trong nồi trên bếp lò cho bữa sáng, rồi xếp chồng bát đã rửa và dọn bếp.'],
      ['May vá, thêu thùa', 'Bạn căng vải lên khung và thêu hoa bằng kim chỉ. May quần áo và chăn đệm là công việc quan trọng của phụ nữ.'],
      ['Bữa trưa', 'Bạn ngồi trước mâm và ăn cơm với các món phụ.'],
      ['Mua sắm và so sánh giá', 'Bạn cầm rau lên so sánh, hỏi giá người bán rồi trả bằng tiền Sangpyeong Tongbo.'],
      ['Chi tiêu và sắp xếp đồ dùng', 'Bạn ghi chi tiêu trong nhà vào sổ và tính bằng bàn tính. Sau đó bạn sắp xếp vải và dụng cụ trong kho.'],
    ],
    commoner: [
      ["Nhóm bếp và chuẩn bị bữa sáng", "Lúc rạng sáng, bạn nhóm lửa bếp, thái củ cải và rau để chuẩn bị bữa sáng. Hơi nóng của bếp cũng sưởi ấm sàn ondol."],
      ["Múc nước giếng và giặt giũ", "Bạn kéo gàu múc nước giếng rồi giặt đồ ngay bên cạnh. Múc nước và giặt giũ là việc phụ nữ phải làm mỗi ngày."],
      ["Dệt vải", "Bạn ngồi bên khung cửi dệt vải. Vải bông, vải gai làm ở nhà và có khi dùng để nộp thuế."],
      ["Bữa trưa và nghỉ ngơi", "Bạn đặt mâm cơm dưới bóng cây, ăn trưa và nghỉ một lát."],
      ["Bán ở chợ", "Ở sạp chợ, bạn bán nông sản của nhà và đồ thủ công. Khắp nơi có chợ phiên họp năm ngày một lần."],
      ["Dệt vải và vá quần áo", "Bạn dệt thêm một lúc, rồi dùng kim chỉ vá miếng vải lên quần áo rách. Vải rất quý nên quần áo được vá đi vá lại nhiều lần. Sau đó là giờ đi ngủ."],
    ],
    commoner_m: [
      ["Nhóm bếp", "Trước bình minh, bạn nhóm lửa bếp. Hơi nóng của bếp cũng sưởi ấm sàn ondol."],
      ["Cày ruộng", "Bạn cày ruộng. Phần lớn thường dân là nông dân, phải nộp thuế và đi lính."],
      ["Nghỉ trưa", "Bạn nghỉ dưới bóng cây gần ruộng và ăn bữa nhẹ được mang ra."],
      ["Bán ở chợ", "Bạn bán nông sản ở sạp chợ. Khắp nơi có chợ phiên họp năm ngày một lần."],
      ["Việc ban đêm", "Ở nhà, bạn ngồi bên ngọn đèn bện dép rơm. Trời tối việc nhà vẫn tiếp tục."],
    ],
  },
  item: {
    cabbage: ['Cải thảo', 'Làm kimchi và canh.'], radish: ['Củ cải', 'Làm kimchi và món kho.'], beans: ['Đậu nành', 'Nguyên liệu làm tương và xì dầu.'],
    cotton: ['Vải bông', 'Vải may áo của dân; có khi nộp thuế.'], silk: ['Lụa', 'Vải đắt cho lễ phục yangban và hoàng tộc.'], ramie: ['Vải gai', 'Vải mát mặc mùa hè.'],
    onggi: ['Chum onggi', 'Đồ gốm đựng tương và kimchi.'], baekja: ['Bát sứ trắng', 'Người Joseon rất chuộng sứ trắng.'], brush: ['Bút lông', 'Một trong văn phòng tứ bảo.'],
    persimmon: ['Hồng', 'Phơi khô ăn mùa đông.'], pear: ['Lê', 'Ngọt và nhiều nước.'], jujube: ['Táo tàu', 'Dùng trong cúng tế và làm thuốc.'],
    croaker: ['Cá đù vàng', 'Cá ướp muối phơi khô, dùng trong lễ cúng tổ tiên và tiệc.'], rice: ['Gạo', 'Loại lương thực quý, cũng dùng để nộp thuế. Giống như vải, gạo có thể dùng thay tiền.'], redbean: ['Đậu đỏ', 'Nấu cháo đậu đỏ ăn vào ngày Đông chí.'],
    basket: ['Giỏ tre', 'Dùng để mang và cất rau củ, ngũ cốc.'], mat: ['Chiếu (dotjari)', 'Tấm trải đan bằng cói, trải ra sàn để ngồi.'], jipsin: ['Giày rơm (jipsin)', 'Giày bện bằng rơm. Nhà nông làm vào buổi tối để bán.'],
  },
};
const D = { ja, ko, en, zh, vi };
function L() { return D[getLang()] || D.ja; }
function dt(key, vars) {
  let s = key.split('.').reduce((o, k) => (o == null ? o : o[k]), L());
  if (s == null) s = key.split('.').reduce((o, k) => (o == null ? o : o[k]), D.ja);
  if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}
// 仕事の名前と説明（女性用の文があればそれを使う）
function taskText(cls, i, gender) {
  const row = L().task[roleOf(cls, gender)][i];
  const f = gender === 'f' && row.length > 2;
  return { name: f ? row[2] : row[0], text: f ? row[3] : row[1] };
}
function itemText(id) { return L().item[id] || D.ja.item[id]; }


export {
  TASKS,
  roleOf,
  TASK_COINS,
  TASK_POINTS,
  MISSION_COINS,
  START_COINS,
  MARKET_OPEN,
  taskHours,
  inHours,
  taskSpot,
  taskAction,
  currentTask,
  STALLS,
  ITEMS,
  dt,
  taskText,
  itemText,
};
