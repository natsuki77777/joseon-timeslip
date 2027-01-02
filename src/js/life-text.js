// 「身分別のくらし」：1日の予定表・住まい・時刻表示・新しい住民、と歴史用語の一覧（5言語）
// 予定は史料に見える一般的な生活の流れを、中高生向けにまとめたもの（人や時期によって違いがあった）。
import { getLang, addTextSource } from './i18n.js';

// 予定表の時間帯（時）。文章は言語ごとに同じ順番で並べる
const SCHEDULE_HOURS = {
  royal: [[5, 7], [7, 9], [9, 11], [11, 15], [15, 19], [19, 23]],
  royal_m: [[5, 7], [7, 9], [9, 11], [11, 13], [13, 15], [15, 17], [17, 19]],   // 王
  yangban_m: [[5, 7], [7, 9], [9, 11], [11, 13], [13, 17], [17, 19]],   // 両班の男性
  jungin_m: [[5, 7], [7, 9], [9, 12], [12, 13], [13, 15], [15, 17], [17, 19]],   // 中人の男性（通訳官）
  yangban: [[5, 7], [7, 11], [11, 13], [13, 15], [15, 17], [17, 19]],   // 両班の女性
  jungin: [[5, 7], [7, 9], [9, 11], [11, 13], [13, 15], [15, 17], [17, 19]],   // 中人の女性
  commoner: [[5, 7], [7, 9], [9, 11], [11, 13], [13, 15], [15, 17], [17, 19]],   // 庶民の女性
  commoner_m: [[3, 5], [5, 11], [11, 13], [13, 18], [18, 21], [21, 3]],   // 庶民の男性
};

const ja = {
  shichen: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'],
  clock: (sc, hm) => `${sc}の刻 ${hm}`,
  ui: {
    lifeBtn: '身分別のくらし', lifeTitle: '身分別のくらし', now: 'いま', schedule: '1日の予定', housing: '住まい',
    goTime: 'この時間へ', nowDoing: 'いま{cls}は…', night: '夜', timeNote: '時刻は朝鮮時代の「十二時辰」でも表しています（1つの時辰は約2時間）。',
    sleep: '眠っている時間', note: '人や時期によって暮らし方には違いがありました。ここでは代表的な1日を紹介しています。',
  },
  sched: {
    royal: [
      '起床。王や王子は、大妃（王の母）など目上の王族に朝のあいさつ「問安」をする。',
      '「経筵」：学者の官僚から儒学の講義を受け、政治について話し合う。',
      '朝の「水剌」（食事）のあと、官僚の報告を聞いて政務を行う。',
      '政務や臣下との面会、昼の経筵。王子・王女は学問と礼儀作法を学ぶ。',
      '夕方の経筵や読書。夕方の水剌のあと、再び目上の王族へ問安。',
      '各地から届いた報告書に目を通し、「寝殿」で休む。',
    ],
    royal_m: [
      "起床・朝食・朝の問安：寝殿で起きて着がえ、朝ご飯を食べてから、大妃殿で「問安」をする。",
      "経筵（読書）：学問所で「経筵」に出て、本を読む。",
      "朝議：正殿に官僚が品階の順に整列し、玉座の王に礼をする。",
      "昼食：寝殿で「水剌」をとる。",
      "報告書の確認・政務：届いた報告書を読み、筆で返事を書く。",
      "王室儀礼・王族との交流：王室の人たちとあいさつをかわす。",
      "就寝：「寝殿」で休む。",
    ],
    jungin_m: [
      "身支度・朝の準備：起きて服を着がえ、一日の用意をする。",
      "外交文書の整理：外国の文書を読み、書き写して整理する。",
      "外国使節の接待：使節と役人のあいだで通訳をする。",
      "昼の休み。",
      "外国産品の取引：「市場」で外国の商人と品物の値段を交渉する。",
      "外交情報の報告：集めた外国の情報を上役に報告する。",
      "夕食・就寝：夕食をとり、布団で休む。",
    ],
    yangban_m: [
      "祖先への礼：身なりを整え、「祠堂」で祖先に礼をする。",
      "儒学の勉強：「舎廊채」で儒学の本を読み、科挙の勉強をする。",
      "詩文の練習：筆で漢詩や文章を書く。",
      "客人の接待：客を舎廊채に迎え、学問や政治を語り合う。",
      "土地の管理：帳面を持って田畑を見回る。",
      "夕食・就寝：夕食をとり、布団で休む。",
    ],
    yangban: [
      '祖先への礼：身なりを整え、「祠堂」で祖先に礼をする。',
      '家の指図：「안채」の前で、衣食の用意や家の仕事を使用人に指図する。',
      '客人への対応：안채に女性の客を迎え、お茶をすすめて話をする。',
      '家計管理：帳面とそろばんで、家の蓄えやお金を管理する。',
      '祭祀の準備：祭壇を整え、供え物を置く。',
      '夕食・就寝：夕食をとり、寝巻きに着がえて布団で休む。',
    ],
    jungin: [
      '文字を書く：アンチェ（안채）の文机で、筆で文字を書く。',
      '朝食の準備・台所の整理：かまどで朝ご飯を作り、器を片づける。',
      '裁縫・刺繍：布に花の模様を刺しゅうする。',
      '昼食。',
      '「市場」で買い物・品物の値段を比較：野菜を見くらべ、値段を聞いてから買う。',
      '家計管理・生活用品の整理：帳面とそろばんで家のお金を計算し、布や道具を整理する。',
      '就寝：寝巻きに着がえ、布団で休む。',
    ],
    commoner: [
      'かまどの火・朝食の準備：かまどに火をおこし、野菜を切って朝ご飯を用意する。火は「オンドル」の床も温める。',
      '井戸で水汲み・洗濯：つるべで水をくみ、井戸のわきで洗濯をする。',
      '織物：機に座って、木綿や麻の布を織る。',
      '昼食・休息：木のかげで昼ご飯を食べて休む。',
      '「市場」で農産物や手工芸品を売る：屋台で、家でとれた作物や手作りの品を売る。',
      '機織り・衣服の補修：布を織り、やぶれた服を針と糸でつくろう。',
      '就寝：寝巻きに着がえ、布団で休む。',
    ],
    commoner_m: [
      '夜明け前に起き、女性はかまどに火をおこして食事を作る。かまどの火はオンドルの床も温める。',
      '男性は田畑を耕し、田植えや草取りをする。女性は機織りや洗濯、子どもも手伝う。',
      '田畑のそばの木のかげで食事をとる。家から食事を運んで、みんなで食べる。',
      '再び農作業。5日ごとの「場市」の日には、市場で作物や手作りの品を売り買いする。',
      '夜なべ仕事：わらじを編み、縄をなう。',
      'オンドルの部屋で家族そろって眠る。',
    ],
  },
  housing: {
    royal: '王族は「景福宮」などの宮殿に住んだ。儀式を行う正殿（景福宮の「勤政殿」）、王が政務をとる便殿、王と王妃が寝起きする「寝殿」などに分かれ、建物は「丹青」で彩られていた。',
    yangban: '両班は瓦屋根の大きな屋敷に住んだ。「儒教」の考えから男女の場所を分け、男性が学問をし客を迎える「舎廊채」、女性と家族が暮らす「안채」、祖先をまつる「祠堂」、門の両わきに使用人が住む「行廊채」があった。',
    jungin: '中人は都の中心部、清渓川のあたりに多く住み、瓦屋根の中くらいの家に暮らした。家には薬箪笥や医書、外国語の本など、専門の仕事の道具が置かれていた。',
    commoner: '常民の多くは、わら屋根に土の壁の小さな家（草家）に住んだ。台所（부엌）のかまどで料理をすると、その熱が「オンドル」の部屋の床を温めるしくみだった。常民は「租税」・「貢納」・「役」（労役や軍役）を負担した。',
  },
  npc: { naesi: '内侍', subok: '守僕', courtlady: '尚宮', farmer: '農夫', lady: '両班の夫人', junginwoman: '中人の女性' },
  line: {
    in_ykitchen: 'かまどの火は、ご飯をたくだけでなく、オンドルの部屋もあたためます。',
    in_sadang: 'ここは祠堂。ご先祖の位牌をまつり、朝夕にあいさつをします。',
    in_ystore: '米や穀物の俵、道具をしまう倉庫です。一年分の食べ物を大切に守ります。',
    in_haengnang: '行廊채は大門のそばにあり、使用人が寝起きする所です。',
    in_gwang: '豆や米、干した食べ物をたくわえる部屋です。風がよく通ります。',
    in_bakkat: '縫い物や石うすの仕事をしたり、少し休んだりする小さな部屋です。',
    naesi: '王のそば近くに仕える内侍です。何かお伝えすることはございますか。',
    subok: '守僕です。掃除や祭礼の準備を手伝っています。',
    courtlady: 'ここは寝殿。王族の方々が寝起きなさる場所です。',
    farmer: '日が昇る前から畑仕事だよ。',
    lady: '안채で家のことを取り仕切っています。',
    junginwoman: '薬草を干す手伝いをしています。',
  },
  bld: { chimjeon: '寝殿（王女の居室）', chimjeon_m: '寝殿（王の居室）', daebi: '大妃殿', study: '学問所', anchae: '안채（アンチェ）', ykitchen: '内棟の台所（부엌）', sadang: '祠堂（사당）', ystore: '倉庫（곳간）', haengnang: '使用人の居所（행랑채）', gwang: '貯蔵室（광）', bakkat: '内棟の離れの小部屋', janchae: '訳官の家のアンチェ（居室）', jkitchen: '訳官の家の台所（プオク）', jstore: '訳官の家の収納（クァン）' },
  terms: ['朝参', '宮女', '道袍', '独床', '初朝飯', '医女', '小作人', '장독대', '卯仕酉罷', '十二時辰', '世界の記憶', '水剌床', '品階石', '舎廊채', '行廊채', '東医宝鑑', '訓民正音', '千字文', '文房四宝', '常平通宝', '景福宮', '勤政殿', '典医監', '恵民署', '司訳院', '褓負商', '両班', '中人', '常民', '賤民', '科挙', '文科', '武科', '雑科', '殿試', '品階', '経筵', '問安', '水剌', '書堂', '訓長', '世宗', '許浚', '訳官', '場市', '寝殿', '안채', '祠堂', 'オンドル', '儒教', '儒学', '丹青', '租税', '貢納', '文班', '武班', '気味', '詩社', '粛宗', '草家'],
};

const ko = {
  shichen: ['자시', '축시', '인시', '묘시', '진시', '사시', '오시', '미시', '신시', '유시', '술시', '해시'],
  clock: (sc, hm) => `${sc} ${hm}`,
  ui: {
    lifeBtn: '신분별 생활', lifeTitle: '신분별 생활', now: '지금', schedule: '하루 일과', housing: '사는 곳',
    goTime: '이 시간으로', nowDoing: '지금 {cls}은(는)…', night: '밤', timeNote: '시각은 조선 시대의 「12시진」으로도 나타냈어요(1시진은 약 2시간).',
    sleep: '잠자는 시간', note: '사람과 시기에 따라 생활 방식은 달랐어요. 여기서는 대표적인 하루를 소개해요.',
  },
  sched: {
    royal: [
      '일어나기. 왕과 왕자는 대비(왕의 어머니) 같은 웃어른께 아침 인사 「문안」을 드려요.',
      '「경연」: 학식 있는 관리에게 유학 강의를 듣고 정치를 의논해요.',
      '아침 「수라」(식사)를 들고, 관리들의 보고를 들으며 정무를 봐요.',
      '정무와 신하 접견, 낮 경연. 왕자·공주는 학문과 예절을 배워요.',
      '저녁 경연이나 독서. 저녁 수라 뒤에 다시 웃어른께 문안을 드려요.',
      '여러 곳에서 올라온 보고서를 읽고 「침전」에서 쉬어요.',
    ],
    royal_m: [
      "기상·아침 식사·아침 문안: 침전에서 일어나 옷을 갈아입고 아침을 먹은 뒤, 대비전에서 「문안」을 드린다.",
      "경연(독서): 학문소에서 「경연」에 나가 책을 읽는다.",
      "조회: 정전에 신하들이 품계 순서로 줄지어 서서 옥좌의 왕에게 절한다.",
      "점심: 침전에서 「수라」를 든다.",
      "보고서 확인·정무: 올라온 보고서를 읽고 붓으로 답을 쓴다.",
      "왕실 의례·왕족과의 교류: 왕실 사람들과 인사를 나눈다.",
      "취침: 「침전」에서 쉰다.",
    ],
    jungin_m: [
      "몸단장·아침 준비: 일어나 옷을 갈아입고 하루를 준비한다.",
      "외교 문서 정리: 외국 문서를 읽고 옮겨 적으며 정리한다.",
      "외국 사신 접대: 사신과 관리 사이에서 통역한다.",
      "낮 휴식.",
      "외국 물품 거래: 「시장」에서 외국 상인과 값을 흥정한다.",
      "외교 정보 보고: 모은 외국 정보를 윗사람에게 보고한다.",
      "저녁 식사·취침: 저녁을 먹고 이불에서 쉰다.",
    ],
    yangban_m: [
      "조상께 드리는 예: 몸가짐을 바르게 하고 「사당」에서 조상께 절한다.",
      "유학 공부: 「사랑채」에서 유학 책을 읽으며 과거를 준비한다.",
      "시문 연습: 붓으로 한시와 글을 쓴다.",
      "손님 접대: 사랑채에서 손님과 학문과 정치를 이야기한다.",
      "토지 관리: 장부를 들고 논밭을 둘러본다.",
      "저녁 식사·취침: 저녁을 먹고 이불에서 쉰다.",
    ],
    yangban: [
      '조상께 드리는 예: 몸가짐을 바르게 하고 「사당」에서 조상께 절한다.',
      '집안일 지휘: 「안채」 앞에서 옷과 음식 준비, 집안일을 하인에게 이른다.',
      '손님 맞이: 안채에서 여자 손님을 맞아 차를 권하며 이야기한다.',
      '살림 돈 관리: 장부와 주판으로 집안의 재물과 돈을 관리한다.',
      '제사 준비: 제상을 차리고 제물을 올린다.',
      '저녁 식사·취침: 저녁을 먹고 잠옷으로 갈아입은 뒤 이불에서 쉰다.',
    ],
    jungin: [
      '글쓰기: 안채의 책상에서 붓으로 글을 써요.',
      '아침 준비·부엌 정리: 아궁이에서 아침밥을 짓고 그릇을 정리해요.',
      '바느질·자수: 천에 꽃무늬를 수놓아요.',
      '점심 식사.',
      '「시장」에서 장보기·물건값 비교: 채소를 견주어 보고 값을 물어본 뒤 사요.',
      '살림 돈 관리·생활용품 정리: 장부와 주판으로 집안 돈을 계산하고 천과 도구를 정리해요.',
      '잠자리: 잠옷으로 갈아입고 이불에서 쉬어요.',
    ],
    commoner: [
      '아궁이 불·아침 준비: 아궁이에 불을 지피고 채소를 썰어 아침밥을 준비해요. 불은 「온돌」 바닥도 데워요.',
      '우물에서 물 긷기·빨래: 두레박으로 물을 긷고 우물 옆에서 빨래해요.',
      '베 짜기: 베틀에 앉아 무명과 삼베를 짜요.',
      '점심·휴식: 나무 그늘에서 점심을 먹고 쉬어요.',
      '시장에서 농산물과 수공예품 팔기: 가게에서 거둔 작물과 손수 만든 물건을 팔아요.',
      '베 짜기·옷 수선: 베를 짜고, 해진 옷을 바늘과 실로 기워요.',
      '취침: 잠옷으로 갈아입고 이불에서 쉬어요.',
    ],
    commoner_m: [
      '날이 밝기 전에 일어나, 여성은 아궁이에 불을 지펴 밥을 지어요. 아궁이 불은 온돌 방바닥도 데워요.',
      '남성은 논밭을 갈고 모내기와 김매기를 해요. 여성은 베를 짜고 빨래를 하며, 아이들도 거들어요.',
      '논밭 가까운 나무 그늘에서 밥을 먹어요. 집에서 새참을 날라 다 함께 먹어요.',
      '다시 농사일. 5일마다 열리는 「장시」 날에는 장터에서 곡식과 손수 만든 물건을 사고팔아요.',
      '밤일: 짚신을 삼고 새끼를 꼬아요.',
      '온돌방에서 온 가족이 함께 잠들어요.',
    ],
  },
  housing: {
    royal: '왕족은 「경복궁」 같은 궁궐에 살았어요. 의식을 치르는 정전(경복궁의 「근정전」), 왕이 정무를 보는 편전, 왕과 왕비가 생활하는 「침전」 등으로 나뉘었고, 건물은 「단청」으로 꾸며졌어요.',
    yangban: '양반은 기와지붕의 큰 집에 살았어요. 「유교」의 생각에 따라 남녀의 공간을 나누어, 남성이 학문을 하고 손님을 맞는 「사랑채」, 여성과 가족이 생활하는 「안채」, 조상을 모시는 「사당」, 대문 양옆에 하인이 사는 「행랑채」가 있었어요.',
    jungin: '중인은 한양 중심부, 청계천 일대에 많이 살았고 기와지붕의 중간 크기 집에서 생활했어요. 집에는 약장, 의서, 외국어 책 같은 전문 일의 도구가 있었어요.',
    commoner: '상민의 대부분은 짚으로 지붕을 이고 흙벽을 친 작은 집(초가)에 살았어요. 부엌 아궁이에서 밥을 지으면 그 열기가 「온돌」 방바닥을 데우는 구조였어요. 상민은 「조세」·「공납」·「역」(노역과 군역)을 부담했어요.',
  },
  npc: { naesi: '내시', subok: '수복', courtlady: '상궁', farmer: '농부', lady: '양반 부인', junginwoman: '중인 여성' },
  line: {
    in_ykitchen: '아궁이 불은 밥을 지을 뿐 아니라 온돌방도 데워요.',
    in_sadang: '이곳은 사당이에요. 조상의 신주를 모시고 아침저녁으로 인사를 드려요.',
    in_ystore: '쌀과 곡식 가마니, 도구를 넣어 두는 곳간이에요. 한 해 먹을 것을 소중히 지켜요.',
    in_haengnang: '행랑채는 대문 가까이에 있고 하인들이 지내는 곳이에요.',
    in_gwang: '콩과 쌀, 말린 먹을거리를 갈무리하는 방이에요. 바람이 잘 통해요.',
    in_bakkat: '바느질과 맷돌 일을 하거나 잠시 쉬는 작은 방이에요.',
    naesi: '임금님을 가까이에서 모시는 내시입니다. 전할 말씀이 있으신지요?',
    subok: '수복입니다. 청소와 제사 준비를 돕고 있습니다.',
    courtlady: '이곳은 침전이에요. 왕실 분들이 생활하시는 곳이지요.',
    farmer: '해 뜨기 전부터 밭일을 한다네.',
    lady: '안채에서 집안일을 맡고 있어요.',
    junginwoman: '약초 말리는 일을 돕고 있어요.',
  },
  bld: { chimjeon: '침전(공주의 거처)', chimjeon_m: '침전(왕의 거처)', daebi: '대비전', study: '학문소', anchae: '안채', ykitchen: '안채 부엌', sadang: '사당', ystore: '곳간', haengnang: '행랑채', gwang: '광(저장실)', bakkat: '안채 곁의 작은 방', janchae: '역관의 집 안채', jkitchen: '역관의 집 부엌', jstore: '역관의 집 광' },
  terms: ['조참', '궁녀', '도포', '독상', '초조반', '반상', '의녀', '소작인', '장독대', '묘사유파', '12시진', '세계기록유산', '수라상', '품계석', '사랑채', '행랑채', '동의보감', '훈민정음', '천자문', '문방사우', '상평통보', '경복궁', '근정전', '전의감', '혜민서', '사역원', '보부상', '양반', '중인', '상민', '천민', '과거', '문과', '무과', '잡과', '전시', '품계', '경연', '문안', '수라', '서당', '훈장', '세종', '허준', '역관', '장시', '침전', '안채', '사당', '온돌', '유교', '유학', '단청', '조세', '공납', '문반', '무반', '기미', '시사', '숙종', '초가'],
};

const en = {
  shichen: ['Ja (Rat)', 'Chuk (Ox)', 'In (Tiger)', 'Myo (Rabbit)', 'Jin (Dragon)', 'Sa (Snake)', 'O (Horse)', 'Mi (Goat)', 'Sin (Monkey)', 'Yu (Rooster)', 'Sul (Dog)', 'Hae (Pig)'],
  clock: (sc, hm) => `${hm} · ${sc} hour`,
  ui: {
    lifeBtn: 'Daily life by class', lifeTitle: 'Daily life by class', now: 'Now', schedule: 'A day', housing: 'Home',
    goTime: 'Go to this time', nowDoing: 'Right now the {cls}…', night: 'Night', timeNote: 'Time is also shown in Joseon’s “twelve double-hours” (each about 2 hours).',
    sleep: 'Sleeping', note: 'Life differed by person and period. This shows a typical day.',
  },
  sched: {
    royal: [
      'Wake up. The king and princes greet senior royals such as the queen dowager with a morning visit (munan).',
      'Gyeongyeon: a lecture on Confucian classics by scholar-officials, followed by discussion of politics.',
      'The morning sura (meal), then hearing officials’ reports and handling state affairs.',
      'State affairs, audiences and the midday gyeongyeon. Princes and princesses study and learn etiquette.',
      'The evening gyeongyeon or reading. After the evening sura, another munan to senior royals.',
      'Reading reports sent from across the country, then resting in the royal sleeping hall.',
    ],
    royal_m: [
      "Waking, breakfast and morning greeting: get up and dress in the sleeping hall, eat, then greet the queen dowager (munan).",
      "Royal lecture: attend the gyeongyeon in the study hall and read.",
      "Court assembly: officials line up by rank in the main hall and bow to the king on the throne.",
      "Midday meal: eat sura in the sleeping hall.",
      "Reading reports: read the reports and write replies with a brush.",
      "Royal ceremonies and family: exchange greetings with the royal family.",
      "Sleep: rest in the sleeping hall.",
    ],
    jungin_m: [
      "Getting ready: wake up, change clothes and prepare for the day.",
      "Sorting diplomatic papers: read and copy documents from abroad.",
      "Receiving foreign envoys: interpret between the envoy and the officials.",
      "Midday rest.",
      "Trading foreign goods: bargain with foreign merchants at the market.",
      "Reporting diplomatic news: report what you learned to your superior.",
      "Dinner and sleep: eat dinner, then rest.",
    ],
    yangban_m: [
      "Honoring the ancestors: dress neatly and bow at the sadang shrine.",
      "Confucian study: read the classics in the sarangchae and prepare for the state exam.",
      "Writing practice: write poems and prose with a brush.",
      "Receiving guests: talk about learning and politics in the sarangchae.",
      "Managing the land: look over the fields with a ledger.",
      "Dinner and sleep: eat dinner, then rest.",
    ],
    yangban: [
      'Honoring the ancestors: dress neatly and bow at the sadang shrine.',
      'Directing the household: give servants instructions about clothes, food and housework in front of the anchae.',
      'Receiving a guest: welcome a lady to the anchae and talk over tea.',
      'Household accounts: manage the family’s stores and money with a ledger and an abacus.',
      'Preparing the ancestral rite: set the altar and place the offerings.',
      'Dinner and sleep: eat dinner, change into nightclothes and rest.',
    ],
    jungin: [
      'Writing: write with a brush at the desk in the anchae.',
      'Making breakfast and tidying the kitchen: cook at the hearth and put the bowls in order.',
      'Sewing and embroidery: embroider flowers on cloth.',
      'Lunch.',
      'Shopping and comparing prices at the market: compare vegetables, ask the price, then buy.',
      'Managing the household money and tidying: do the accounts with a ledger and abacus, then put cloth and tools in order.',
      'Bedtime: change into nightclothes and rest in bed.',
    ],
    commoner: [
      'Stove fire and breakfast: light the agungi (fire hole) and cut vegetables for breakfast. The fire also warms the ondol floor.',
      'Water and washing at the well: draw water with a bucket and do the laundry.',
      'Weaving: weave cotton and hemp cloth at the loom.',
      'Lunch and rest: eat in the shade of a tree.',
      'Selling crops and handmade goods at the market.',
      'Weaving and mending: weave cloth and mend torn clothes with needle and thread.',
      'Sleep: change into nightclothes and rest.',
    ],
    commoner_m: [
      'Up before dawn: women light the agungi (fire hole) to cook. The same fire also warms the ondol floor.',
      'Men plough the fields, plant rice and weed. Women weave and wash; children help.',
      'Eat in the shade of a tree by the fields: food is carried from home and shared.',
      'More farm work. On jangsi days, every five days, people buy and sell crops and handmade goods at the market.',
      'Evening work: making straw sandals and twisting rope.',
      'The whole family sleeps together in the ondol room.',
    ],
  },
  housing: {
    royal: 'The royal family lived in palaces such as Gyeongbokgung. A palace was divided into the throne hall for ceremonies (Geunjeongjeon at Gyeongbokgung), halls where the king handled state affairs, and the sleeping halls of the king and queen. Buildings were painted with dancheong.',
    yangban: 'Yangban lived in large tile-roofed houses. Following Confucianism, men’s and women’s spaces were separated: the sarangchae where men studied and received guests, the anchae where women and family lived, the sadang for ancestors, and the haengnangchae beside the gate where servants lived.',
    jungin: 'Many jungin lived in the centre of the capital, around the Cheonggyecheon stream, in medium-sized tile-roofed houses filled with tools of their trade: medicine chests, medical books and foreign-language books.',
    commoner: 'Most commoners lived in small houses with straw roofs and earthen walls (choga). Cooking at the kitchen agungi sent the heat under the ondol floor of the room. Commoners bore taxes: land tax (jose), tribute (gongnap) and service (labour and military duty).',
  },
  npc: { naesi: 'Palace eunuch', subok: 'Subok (caretaker)', courtlady: 'Court lady', farmer: 'Farmer', lady: 'Yangban lady', junginwoman: 'Jungin woman' },
  line: {
    in_ykitchen: 'The stove fire cooks the rice and also heats the ondol rooms.',
    in_sadang: 'This is the sadang. We keep our ancestors’ tablets here and greet them morning and evening.',
    in_ystore: 'We store sacks of rice, grain and tools here. A year of food is kept safe.',
    in_haengnang: 'The haengnangchae stands beside the main gate. The servants live here.',
    in_gwang: 'Beans, rice and dried food are kept in this room. The air flows through well.',
    in_bakkat: 'A small room for sewing, grinding with the millstone, or a short rest.',
    naesi: 'I am a naesi, a eunuch who serves close to the king. Is there a message to deliver?',
    subok: 'I am a subok. I help with cleaning and preparing the rites.',
    courtlady: 'This is the sleeping hall, where the royal family lives.',
    farmer: 'I start in the fields before sunrise.',
    lady: 'I run the household from the anchae.',
    junginwoman: 'I am helping to dry medicinal herbs.',
  },
  bld: { chimjeon: 'Sleeping hall (the princess’s rooms)', chimjeon_m: 'Sleeping hall (the king’s rooms)', daebi: 'Queen Dowager’s Hall', study: 'Study hall', anchae: 'Anchae (women’s quarters)', ykitchen: 'Anchae kitchen (bueok)', sadang: 'Ancestral shrine (sadang)', ystore: 'Storehouse (gotgan)', haengnang: 'Servants’ quarters (haengnangchae)', gwang: 'Pantry (gwang)', bakkat: 'Small room beside the anchae', janchae: 'Interpreter’s house: anchae (living quarters)', jkitchen: 'Interpreter’s house: kitchen (bueok)', jstore: 'Interpreter’s house: storeroom (gwang)' },
  terms: ['dopo', 'doksang', 'chojobban', 'bansang', 'tenant farmers', 'jangdokdae', 'uinyeo', 'Memory of the World', 'Thousand Character Classic', 'Four Treasures of the Study', 'Sangpyeong Tongbo', 'Hunminjeongeum', 'Dongui Bogam', 'Gyeongbokgung', 'Geunjeongjeon', 'haengnangchae', 'twelve double-hours', 'Jeonuigam', 'Hyeminseo', 'Sayeogwon', 'sarangchae', 'pumgyeseok', 'surasang', 'Confucianism', 'Confucian', 'gyeongyeon', 'bobusang', 'dancheong', 'gongnap', 'anchae', 'sadang', 'yangban', 'jungin', 'gwageo', 'japgwa', 'seodang', 'hunjang', 'Sejong', 'Heo Jun', 'jangsi', 'munban', 'muban', 'ondol', 'munan', 'sura', 'gimi', 'sisa', 'choga', 'jose', 'Sukjong'],
};

const zh = {
  shichen: ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'],
  clock: (sc, hm) => `${sc} ${hm}`,
  ui: {
    lifeBtn: '各身份的生活', lifeTitle: '各身份的生活', now: '现在', schedule: '一天的安排', housing: '住所',
    goTime: '到这个时间', nowDoing: '现在{cls}正在…', night: '夜', timeNote: '时间也用朝鲜时代的“十二时辰”表示（一个时辰约2小时）。',
    sleep: '睡觉的时间', note: '生活方式因人因时而异。这里介绍的是有代表性的一天。',
  },
  sched: {
    royal: [
      '起床。国王和王子向大妃（国王的母亲）等长辈问早安，称为“问安”。',
      '“经筵”：听学者官员讲授儒学，并讨论政治。',
      '用早上的“水剌”（膳食）后，听取官员报告、处理政务。',
      '处理政务、接见臣子，并参加午间经筵。王子、公主学习学问和礼仪。',
      '傍晚的经筵或读书。用过晚上的水剌后，再次向长辈问安。',
      '阅读各地送来的报告，然后在“寝殿”休息。',
    ],
    royal_m: [
      "起床、早膳、早晨问安：在寝殿起床更衣，吃过早膳后，到大妃殿“问安”。",
      "经筵（读书）：在学问所出席“经筵”，阅读书籍。",
      "朝议：官员们在正殿按品阶排列，向宝座上的国王行礼。",
      "午膳：在寝殿用“水剌”。",
      "批阅报告·政务：阅读送来的报告，用毛笔写答复。",
      "王室礼仪·与王族交流：与王室成员互相问候。",
      "就寝：在“寝殿”休息。",
    ],
    jungin_m: [
      "梳洗·早晨准备：起床更衣，准备一天的工作。",
      "整理外交文书：阅读并抄写外国文书。",
      "接待外国使节：在使节和官员之间担任翻译。",
      "午间休息。",
      "交易外国商品：在市场与外国商人商谈价格。",
      "报告外交信息：向上级报告收集到的外国信息。",
      "晚餐·就寝：吃完晚餐后休息。",
    ],
    yangban_m: [
      "祭拜祖先：整理衣冠，在祠堂向祖先行礼。",
      "学习儒学：在舍廊채读儒学书籍，准备科举。",
      "练习诗文：用毛笔写汉诗和文章。",
      "接待客人：在舍廊채与客人谈论学问和政治。",
      "管理土地：拿着账本巡视田地。",
      "晚餐·就寝：吃完晚餐后休息。",
    ],
    yangban: [
      '祭拜祖先：整理衣冠，在“祠堂”向祖先行礼。',
      '主持家务：在“안채”前吩咐仆人准备衣食、做家务。',
      '接待客人：在안채迎接女客，请茶聊天。',
      '管理家计：用账本和算盘管理家里的积蓄和钱。',
      '准备祭祀：布置祭坛，摆放供品。',
      '晚餐·就寝：吃完晚餐后换上睡衣，在被褥里休息。',
    ],
    jungin: [
      '写字：在内宅（안채）的书桌前用毛笔写字。',
      '准备早饭、整理厨房：在灶上做早饭，收拾碗具。',
      '缝纫、刺绣：在布上绣花。',
      '午饭。',
      '在「市场」买东西、比较价钱：比较蔬菜，问清价钱后再买。',
      '管理家计、整理生活用品：用账本和算盘计算家用，整理布料和工具。',
      '就寝：换上睡衣，在被褥里休息。',
    ],
    commoner: [
      '生灶火・准备早饭：在灶口生火，切菜准备早饭。灶火也温暖“温突”地板。',
      '在井边打水・洗衣：用吊桶打水，在井旁洗衣。',
      '织布：坐在织机前织棉布和麻布。',
      '午饭・休息：在树荫下吃午饭、休息。',
      '在市场卖农产品和手工艺品。',
      '织布・缝补衣服：织布，用针线缝补破了的衣服。',
      '就寝：换上睡衣，在被褥里休息。',
    ],
    commoner_m: [
      '天亮前起床，女性在灶口生火做饭。灶火同时也温暖“温突”地板。',
      '男性耕田、插秧、除草。女性织布、洗衣，孩子也来帮忙。',
      '在田边的树荫下吃饭，从家里送来饭菜大家一起吃。',
      '继续农活。每五天一次的“场市”那天，到集市买卖粮食和手工制品。',
      '夜里干活：编草鞋、搓绳子。',
      '一家人一起睡在温突房里。',
    ],
  },
  housing: {
    royal: '王族住在“景福宫”等宫殿里。宫殿分为举行仪式的正殿（景福宫的“勤政殿”）、国王处理政务的便殿、国王和王妃起居的“寝殿”等，建筑都绘有“丹青”。',
    yangban: '两班住在瓦顶的大宅院。依照“儒教”思想把男女的空间分开：男性读书、待客的“舍廊채”，女性和家人生活的“안채”，供奉祖先的“祠堂”，以及大门两侧仆人居住的“行廊채”。',
    jungin: '中人多住在都城中心的清溪川一带，住在中等大小的瓦房里，家中放着药柜、医书、外语书等专业工作的用具。',
    commoner: '大多数常民住在草顶土墙的小房子（草家）里。在厨房的灶口做饭时，热气会让“温突”房间的地板变暖。常民要负担“租税”“贡纳”和“役”（劳役与军役）。',
  },
  npc: { naesi: '内侍', subok: '守仆', courtlady: '尚宫', farmer: '农夫', lady: '两班夫人', junginwoman: '中人女性' },
  line: {
    in_ykitchen: '灶火不只用来煮饭，也能把温突房间烧暖。',
    in_sadang: '这里是祠堂，供奉祖先的牌位，早晚都来行礼。',
    in_ystore: '这里存放米、粮食和工具，好好保管一年的口粮。',
    in_haengnang: '行廊在大门旁边，是下人们居住的地方。',
    in_gwang: '这间屋子存放豆子、米和干货，通风很好。',
    in_bakkat: '这是做针线、推石磨或稍作休息的小屋。',
    naesi: '我是在国王身边侍奉的内侍。有什么话要转达吗？',
    subok: '我是守仆，帮忙打扫和准备祭礼。',
    courtlady: '这里是寝殿，是王室成员起居的地方。',
    farmer: '天还没亮就开始干农活了。',
    lady: '我在안채主持家务。',
    junginwoman: '我在帮忙晾晒药草。',
  },
  bld: { chimjeon: '寝殿（公主的居室）', chimjeon_m: '寝殿（国王的居室）', daebi: '大妃殿', study: '学问所', anchae: '안채（内院）', ykitchen: '内院厨房', sadang: '祠堂', ystore: '仓库', haengnang: '下人住处（行廊）', gwang: '储藏室', bakkat: '内院旁的小屋', janchae: '译官之家的内院（居室）', jkitchen: '译官之家的厨房', jstore: '译官之家的储藏室' },
  terms: ['朝参', '宫女', '道袍', '独床', '初朝饭', '医女', '佃农', '酱缸台', '卯仕酉罢', '十二时辰', '世界记忆名录', '水剌床', '品阶石', '舍廊채', '行廊채', '东医宝鉴', '训民正音', '千字文', '文房四宝', '常平通宝', '景福宫', '勤政殿', '典医监', '惠民署', '司译院', '褓负商', '两班', '中人', '常民', '贱民', '科举', '文科', '武科', '杂科', '殿试', '品阶', '经筵', '问安', '水剌', '书堂', '训长', '世宗', '许浚', '译官', '场市', '寝殿', '안채', '祠堂', '温突', '儒教', '儒学', '丹青', '租税', '贡纳', '文班', '武班', '气味', '诗社', '肃宗', '草家'],
};

const vi = {
  shichen: ['Giờ Tý', 'Giờ Sửu', 'Giờ Dần', 'Giờ Mão', 'Giờ Thìn', 'Giờ Tỵ', 'Giờ Ngọ', 'Giờ Mùi', 'Giờ Thân', 'Giờ Dậu', 'Giờ Tuất', 'Giờ Hợi'],
  clock: (sc, hm) => `${sc} ${hm}`,
  ui: {
    lifeBtn: 'Đời sống theo tầng lớp', lifeTitle: 'Đời sống theo tầng lớp', now: 'Bây giờ', schedule: 'Một ngày', housing: 'Nơi ở',
    goTime: 'Đến giờ này', nowDoing: 'Bây giờ tầng lớp {cls}…', night: 'Đêm', timeNote: 'Thời gian cũng được ghi theo “mười hai canh giờ” thời Joseon (mỗi giờ khoảng 2 tiếng).',
    sleep: 'Giờ ngủ', note: 'Cách sống khác nhau tùy người và thời kỳ. Đây là một ngày tiêu biểu.',
  },
  sched: {
    royal: [
      'Thức dậy. Nhà vua và hoàng tử đến chào buổi sáng các bậc bề trên như đại phi (mẹ vua) – gọi là “vấn an”.',
      '“Kinh diên”: nghe các quan học giả giảng Nho học và bàn việc chính sự.',
      'Dùng bữa “sura” buổi sáng, rồi nghe các quan báo cáo và xử lý chính sự.',
      'Chính sự, tiếp kiến bề tôi và kinh diên buổi trưa. Hoàng tử, công chúa học chữ và lễ nghi.',
      'Kinh diên buổi chiều hoặc đọc sách. Sau bữa sura buổi tối lại vấn an bề trên.',
      'Đọc báo cáo gửi về từ các nơi rồi nghỉ ở “tẩm điện”.',
    ],
    royal_m: [
      "Thức dậy, ăn sáng, vấn an: dậy và thay áo ở tẩm điện, ăn sáng rồi đến điện Đại phi vấn an.",
      "Kinh diên (đọc sách): dự “kinh diên” ở nhà học và đọc sách.",
      "Họp triều: các quan xếp hàng theo phẩm cấp trong chính điện và cúi lạy nhà vua trên ngai.",
      "Bữa trưa: dùng “sura” ở tẩm điện.",
      "Xem tấu chương: đọc báo cáo và viết trả lời bằng bút lông.",
      "Nghi lễ và gặp gỡ hoàng tộc: chào hỏi người trong hoàng tộc.",
      "Đi ngủ: nghỉ ở tẩm điện.",
    ],
    jungin_m: [
      "Chuẩn bị buổi sáng: thức dậy, thay y phục và chuẩn bị cho một ngày.",
      "Sắp xếp văn thư ngoại giao: đọc và chép lại văn thư nước ngoài.",
      "Tiếp sứ thần nước ngoài: phiên dịch giữa sứ thần và quan lại.",
      "Nghỉ trưa.",
      "Buôn bán hàng ngoại quốc: thương lượng giá với thương nhân nước ngoài ở chợ.",
      "Báo cáo tin tức ngoại giao: báo cáo thông tin thu thập được với cấp trên.",
      "Bữa tối và đi ngủ: ăn tối rồi nghỉ ngơi.",
    ],
    yangban_m: [
      "Lễ tổ tiên: chỉnh trang rồi lạy tổ tiên ở từ đường.",
      "Học Nho học: đọc sách ở sarangchae, ôn thi khoa cử.",
      "Luyện thơ văn: viết thơ và văn bằng bút lông.",
      "Tiếp khách: bàn học vấn và chính sự ở sarangchae.",
      "Quản lý ruộng đất: cầm sổ đi xem ruộng.",
      "Bữa tối và đi ngủ: ăn tối rồi nghỉ ngơi.",
    ],
    yangban: [
      'Lễ tổ tiên: chỉnh trang rồi lạy tổ tiên ở “từ đường”.',
      'Sai bảo việc nhà: trước “anchae”, dặn người hầu lo áo quần, cơm nước và việc nhà.',
      'Tiếp khách: đón khách nữ ở anchae, mời trà và trò chuyện.',
      'Quản lý chi tiêu: dùng sổ và bàn tính quản lý của cải và tiền bạc trong nhà.',
      'Chuẩn bị lễ cúng: bày bàn thờ và đặt đồ cúng.',
      'Bữa tối và đi ngủ: ăn tối, thay đồ ngủ rồi nghỉ ngơi.',
    ],
    jungin: [
      'Viết chữ: viết chữ bằng bút lông ở bàn viết trong anchae.',
      'Nấu bữa sáng, dọn bếp: nấu ăn ở bếp lò và xếp bát đĩa.',
      'May vá, thêu thùa: thêu hoa trên vải.',
      'Bữa trưa.',
      'Mua sắm và so sánh giá ở chợ: so sánh rau, hỏi giá rồi mới mua.',
      'Quản lý chi tiêu, sắp xếp đồ dùng: tính tiền nhà bằng sổ và bàn tính, rồi xếp vải và dụng cụ.',
      'Đi ngủ: thay đồ ngủ và nghỉ trong chăn đệm.',
    ],
    commoner: [
      'Nhóm bếp và chuẩn bị bữa sáng: nhóm lửa bếp lò (agungi), thái rau. Lửa bếp cũng sưởi ấm sàn “ondol”.',
      'Múc nước giếng và giặt giũ: kéo gàu múc nước, giặt đồ bên giếng.',
      'Dệt vải: ngồi bên khung cửi dệt vải bông, vải gai.',
      'Bữa trưa và nghỉ ngơi: ăn trưa dưới bóng cây.',
      'Bán nông sản và đồ thủ công ở chợ.',
      'Dệt vải và vá quần áo: dệt vải, dùng kim chỉ vá quần áo rách.',
      'Đi ngủ: thay đồ ngủ và nghỉ ngơi.',
    ],
    commoner_m: [
      'Dậy trước khi trời sáng, phụ nữ nhóm lửa ở bếp lò (agungi) để nấu cơm. Lửa bếp cũng sưởi ấm sàn “ondol”.',
      'Đàn ông cày ruộng, cấy lúa, làm cỏ. Phụ nữ dệt vải, giặt giũ; trẻ em cũng giúp.',
      'Ăn cơm dưới bóng cây bên ruộng: cơm được mang từ nhà ra và cùng ăn.',
      'Tiếp tục làm đồng. Vào ngày “chợ phiên” 5 ngày một lần, mọi người mua bán nông sản và đồ thủ công.',
      'Việc ban đêm: đan dép rơm, bện dây thừng.',
      'Cả nhà cùng ngủ trong phòng ondol.',
    ],
  },
  housing: {
    royal: 'Hoàng tộc sống trong các cung điện như “Gyeongbokgung”. Cung chia thành chính điện để cử hành nghi lễ (“Geunjeongjeon” ở Gyeongbokgung), điện nơi vua làm việc chính sự, và “tẩm điện” nơi vua và vương phi sinh hoạt. Các tòa nhà được trang trí bằng “dancheong”.',
    yangban: 'Yangban sống trong những ngôi nhà lớn mái ngói. Theo tư tưởng “Nho giáo”, không gian nam nữ được tách riêng: “sarangchae” nơi đàn ông học và tiếp khách, “anchae” nơi phụ nữ và gia đình sinh hoạt, “sadang” thờ tổ tiên, và “haengnangchae” hai bên cổng nơi người hầu ở.',
    jungin: 'Nhiều trung nhân sống ở trung tâm kinh đô, quanh suối Cheonggyecheon, trong những ngôi nhà mái ngói cỡ vừa, có tủ thuốc, sách y học, sách ngoại ngữ – dụng cụ của nghề chuyên môn.',
    commoner: 'Phần lớn thường dân sống trong những ngôi nhà nhỏ mái rơm, tường đất (choga). Nấu ăn ở bếp lò thì hơi nóng truyền xuống sàn “ondol” của căn phòng. Thường dân phải gánh “thuế ruộng”, “cống nạp” và “dịch” (lao dịch và binh dịch).',
  },
  npc: { naesi: 'Nội thị', subok: 'Subok (người trông coi)', courtlady: 'Thượng cung', farmer: 'Nông dân', lady: 'Phu nhân yangban', junginwoman: 'Phụ nữ trung nhân' },
  line: {
    in_ykitchen: 'Lửa bếp vừa nấu cơm vừa sưởi ấm các phòng ondol.',
    in_sadang: 'Đây là sadang, nơi thờ bài vị tổ tiên. Sáng tối chúng tôi đều đến chào.',
    in_ystore: 'Kho này cất gạo, ngũ cốc và dụng cụ, giữ lương thực cho cả năm.',
    in_haengnang: 'Haengnangchae ở cạnh cổng chính, là nơi người hầu sinh hoạt.',
    in_gwang: 'Phòng này trữ đậu, gạo và đồ khô, rất thoáng gió.',
    in_bakkat: 'Phòng nhỏ để may vá, xay cối đá hoặc nghỉ một lát.',
    naesi: 'Tôi là nội thị hầu cận nhà vua. Có điều gì cần chuyển lời không ạ?',
    subok: 'Tôi là subok. Tôi giúp quét dọn và chuẩn bị tế lễ.',
    courtlady: 'Đây là tẩm điện, nơi hoàng tộc sinh hoạt.',
    farmer: 'Tôi ra đồng từ trước khi mặt trời mọc.',
    lady: 'Tôi quán xuyến việc nhà ở anchae.',
    junginwoman: 'Tôi đang giúp phơi dược thảo.',
  },
  bld: { chimjeon: 'Tẩm điện (phòng công chúa)', chimjeon_m: 'Tẩm điện (phòng của vua)', daebi: 'Điện Đại phi', study: 'Nhà học', anchae: 'Anchae (nội viện)', ykitchen: 'Bếp của anchae', sadang: 'Nhà thờ tổ tiên (sadang)', ystore: 'Nhà kho', haengnang: 'Nơi ở của người hầu (haengnangchae)', gwang: 'Phòng trữ đồ ăn', bakkat: 'Phòng nhỏ cạnh anchae', janchae: 'Nhà dịch quan: anchae (nơi ở)', jkitchen: 'Nhà dịch quan: bếp', jstore: 'Nhà dịch quan: nhà kho' },
  terms: ['cung nữ', 'dopo', 'doksang', 'y nữ', 'tá điền', 'Di sản Tư liệu Thế giới', 'mười hai canh giờ', 'Thiên tự văn', 'văn phòng tứ bảo', 'Thường Bình Thông Bảo', 'Huấn dân chính âm', 'Đông y bảo giám', 'Gyeongbokgung', 'Geunjeongjeon', 'haengnangchae', 'Điển y giám', 'Huệ dân thự', 'Tư dịch viện', 'phẩm giai thạch', 'sarangchae', 'surasang', 'Nho giáo', 'Nho học', 'kinh diên', 'vấn an', 'tẩm điện', 'dancheong', 'bobusang', 'chợ phiên', 'trung nhân', 'thường dân', 'tạp khoa', 'văn khoa', 'võ khoa', 'điện thí', 'khoa cử', 'từ đường', 'cống nạp', 'yangban', 'anchae', 'sadang', 'seodang', 'hunjang', 'Sejong', 'Heo Jun', 'dịch quan', 'ondol', 'sura', 'choga', 'thi xã', 'Sukjong'],
};

const LT = { ja, ko, en, zh, vi };
function lt(path) {
  const get = (obj) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  const v = get(LT[getLang()]);
  return v == null ? get(LT.ja) : v;
}
// 時刻の表示（時は小数）
function clockText(h) {
  const L = LT[getLang()] || LT.ja;
  const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
  const idx = Math.floor(((hh + 1) % 24) / 2);
  return L.clock(L.shichen[idx], `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
}
function shichenOf(h) {
  const L = LT[getLang()] || LT.ja;
  return L.shichen[Math.floor(((Math.floor(h) % 24 + 1) % 24) / 2)];
}
// いまの時刻に当たる予定の番号
function scheduleIndex(cls, h) {
  const list = SCHEDULE_HOURS[cls];
  for (let i = 0; i < list.length; i++) {
    const [a, b] = list[i];
    if (a < b ? h >= a && h < b : h >= a || h < b) return i;
  }
  return -1;
}
function termList() {
  return (LT[getLang()] || LT.ja).terms;
}

// npc_xxx / line_xxx / bld_xxx を t() から引けるようにする
addTextSource((key) => {
  const m = /^(npc|line|bld)_(\w+)$/.exec(key);
  return m ? lt(`${m[1]}.${m[2]}`) : null;
});


export {
  SCHEDULE_HOURS,
  lt,
  clockText,
  shichenOf,
  scheduleIndex,
  termList,
};
