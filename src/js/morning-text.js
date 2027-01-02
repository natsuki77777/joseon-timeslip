// 朝のはじまり（衣・食・住）：起きる → 着がえる → 朝ご飯 の文章（5言語）
import { getLang } from './i18n.js';

const ja = {
  ui: {
    dayEnd: '1日が終わりました', dayEndText: '朝起きてから夜寝るまで、この身分の1日を体験しました。ほかの身分の人の1日もくらべてみよう。', skip: '時間が進みます', next: '次の仕事',
    goHome: '家に帰って寝る', sleep: '寝る', goodNight: 'おやすみなさい',
    title: '朝の準備', wake: '起きる', dress: '着がえる', eat: '朝ご飯', out: '外へ出かける',
    goMorning: '{step}をしよう', allDone: '朝の準備ができました。扉から外へ出かけよう！', dawn: '夜が明けました',
    tagLive: '住', tagWear: '衣', tagFood: '食',
  },
  royal_m: {
    meal: "「水剌（スラ）」と呼ばれる王の食事をとりました。ご飯と汁、彩りのよいおかずが並びます。全国から届いた食材が使われました。",
    mealName: "朝の水剌（ご飯・汁・おかず）",
  },
  royal: {
    night: '寝殿で宮女が灯りを消し、王族の一日が終わりました。王は寝る前にも各地からの報告書に目を通すことがありました。',
    wake: '寝殿で目を覚ましました。床下にオンドルの熱が通う部屋で、まわりでは宮女（宮廷で働く女性）が身支度を手伝う準備をしています。',
    dress: '絹の服に着がえました。王族の服には金箔の模様や鮮やかな色が使われ、身分の高さを表しました。王は赤い袞龍袍、王妃や王女は唐衣（タンイ）などを着ました。',
    meal: '朝いちばんに「初朝飯（チョジョバン）」として、お粥（粥）と数品のおかずを食べました。しっかりした食事「水剌」は、このあと朝10時ごろにとります。',
    mealName: 'お粥の初朝飯',
  },
  yangban: {
    night: '灯りの下で本を読み終え、布団に入りました。夜はオンドルのあたたかい床で眠ります。',
    wake: '屋敷の部屋で目を覚ましました。両班の家では、男性は舎廊채、女性と家族は안채と、暮らす建物が分かれていました。冬もオンドルで床が暖かく保たれます。',
    dress: '身なりを整えました。両班の男性は外出のとき道袍（トポ）を着て갓（カッ）をかぶり、女性はチョゴリとチマを着て、外出するときは長衣（チャンオッ）で顔を隠しました。',
    meal: '一人用のお膳「独床（トクサン）」で朝ご飯。白いご飯、汁物、キムチに、5品ほどのおかずを真鍮（ユギ）の器に盛りました。おかずの数で「〇楪（チョプ）飯床」と呼びます。',
    mealName: '五楪飯床（ご飯・汁・おかず5品）',
  },
  jungin: {
    night: '一日の仕事を終えて家に帰り、明日の準備をして眠りました。',
    wake: '都の瓦屋根の家で目を覚ましました。医官や訳官などの中人の多くは、都の中心の役所に近い所に住み、専門の仕事を家で受けついでいました。',
    dress: '出勤の服に着がえました。中人の男性も道袍に갓を身につけ、役所では身分と役職を示す官服を着ました。女性はチョゴリとチマを着ました。',
    meal: '朝ご飯はご飯と汁、キムチに3品ほどのおかず「三楪飯床」。磁器の器に盛りました。仕事に出る前に、しっかり食べます。',
    mealName: '三楪飯床（ご飯・汁・おかず3品）',
  },
  commoner: {
    night: '夜なべを終えて、早めに眠ります。明日も夜明け前から仕事です。',
    wake: '草ぶきの家（チョガ）で、夜明け前に目を覚ましました。台所のかまどで火をたくと、その熱が部屋の床下を通ってオンドルを暖めます。部屋は1〜2間ほどの小さな家です。',
    dress: '木綿や麻の白い服に着がえました。男性はパジとチョゴリ、女性はチマとチョゴリを着て、わらで編んだわらじ（チプシン）をはきます。',
    meal: '麦ご飯、みそ汁（テンジャンクク）、キムチ、ナムル。庶民は1日2食のことが多く、畑仕事の合間に軽い食事（セチャム）を食べました。',
    mealName: '麦ご飯・みそ汁・キムチ・ナムル',
  },
};
const ko = {
  ui: {
    dayEnd: '하루가 끝났어요', dayEndText: '아침에 일어나서 밤에 잘 때까지 이 신분의 하루를 체험했어요. 다른 신분의 하루도 비교해 봐요.', skip: '시간이 흘러요', next: '다음 할 일',
    goHome: '집에 가서 자기', sleep: '자기', goodNight: '잘 자요',
    title: '아침 준비', wake: '일어나기', dress: '옷 입기', eat: '아침밥', out: '밖으로 나가기',
    goMorning: '{step}을(를) 해요', allDone: '아침 준비를 마쳤어요. 문으로 나가 볼까요!', dawn: '날이 밝았어요',
    tagLive: '주', tagWear: '의', tagFood: '식',
  },
  royal_m: {
    meal: "「수라」라고 부르는 왕의 식사를 했어요. 밥과 국, 색색의 반찬이 놓여요. 전국에서 올라온 식재료를 썼어요.",
    mealName: "아침 수라(밥·국·반찬)",
  },
  royal: {
    night: '침전에서 궁녀가 불을 끄고 왕실의 하루가 끝났어요. 왕은 자기 전에도 각지의 보고서를 읽기도 했어요.',
    wake: '침전에서 눈을 떴어요. 온돌의 열이 바닥 아래로 흐르는 방이에요. 곁에서는 궁녀(궁궐에서 일하는 여성)들이 몸단장을 도울 준비를 하고 있어요.',
    dress: '비단옷으로 갈아입었어요. 왕실의 옷에는 금박 무늬와 화려한 색을 써서 높은 신분을 나타냈어요. 왕은 붉은 곤룡포, 왕비와 공주는 당의 등을 입었어요.',
    meal: '아침 일찍 「초조반」으로 죽과 몇 가지 반찬을 먹었어요. 제대로 된 식사인 「수라」는 오전 10시쯤에 들어요.',
    mealName: '죽 초조반',
  },
  yangban: {
    night: '등불 아래에서 책을 다 읽고 이불에 들었어요. 밤에는 온돌의 따뜻한 바닥에서 자요.',
    wake: '집 안의 방에서 눈을 떴어요. 양반 집에서는 남성은 사랑채, 여성과 가족은 안채로 사는 건물이 나뉘어 있었어요. 겨울에도 온돌로 바닥이 따뜻해요.',
    dress: '몸가짐을 바르게 했어요. 양반 남성은 외출할 때 도포를 입고 갓을 썼고, 여성은 저고리와 치마를 입고 외출할 때는 장옷으로 얼굴을 가렸어요.',
    meal: '혼자 먹는 상 「독상」으로 아침밥을 먹어요. 흰밥, 국, 김치에 반찬 다섯 가지 정도를 놋그릇(유기)에 담았어요. 반찬 수에 따라 「○첩 반상」이라고 불러요.',
    mealName: '오첩 반상(밥·국·반찬 5가지)',
  },
  jungin: {
    night: '하루 일을 마치고 집에 돌아와 내일을 준비하고 잤어요.',
    wake: '한양의 기와집에서 눈을 떴어요. 의관이나 역관 같은 중인의 많은 사람은 도성 한가운데 관청 가까이에 살며, 전문 일을 집안에서 이어받았어요.',
    dress: '출근할 옷으로 갈아입었어요. 중인 남성도 도포에 갓을 썼고, 관청에서는 신분과 직책을 나타내는 관복을 입었어요. 여성은 저고리와 치마를 입었어요.',
    meal: '아침은 밥과 국, 김치에 반찬 세 가지 정도인 「삼첩 반상」. 사기그릇에 담았어요. 일하러 가기 전에 든든히 먹어요.',
    mealName: '삼첩 반상(밥·국·반찬 3가지)',
  },
  commoner: {
    night: '밤일을 마치고 일찍 자요. 내일도 해 뜨기 전부터 일해요.',
    wake: '초가집에서 해 뜨기 전에 눈을 떴어요. 부엌 아궁이에 불을 때면 그 열이 방바닥 아래를 지나 온돌을 데워요. 방이 한두 칸인 작은 집이에요.',
    dress: '무명이나 삼베로 만든 흰옷으로 갈아입었어요. 남성은 바지저고리, 여성은 치마저고리를 입고, 짚으로 엮은 짚신을 신어요.',
    meal: '보리밥, 된장국, 김치, 나물. 백성은 하루 두 끼를 먹는 일이 많았고, 밭일 사이에 가벼운 새참을 먹었어요.',
    mealName: '보리밥·된장국·김치·나물',
  },
};
const en = {
  ui: {
    dayEnd: 'The day is over', dayEndText: 'You lived one whole day of this class, from waking to sleeping. Try another class and compare their days.', skip: 'Time moves on', next: 'Next task',
    goHome: 'Go home to sleep', sleep: 'Sleep', goodNight: 'Good night',
    title: 'Morning routine', wake: 'Wake up', dress: 'Get dressed', eat: 'Breakfast', out: 'Head outside',
    goMorning: 'Time to: {step}', allDone: 'You’re ready for the day. Go out through the door!', dawn: 'Dawn has come',
    tagLive: 'Home', tagWear: 'Clothes', tagFood: 'Food',
  },
  royal_m: {
    meal: "You ate the king’s meal, called sura: rice, soup and colorful side dishes, made with food sent from all over the country.",
    mealName: "Morning sura (rice, soup, side dishes)",
  },
  royal: {
    night: 'Court ladies put out the lamps in the sleeping hall. The royal day is over — though the king sometimes read reports before bed.',
    wake: 'You woke up in the royal sleeping hall. Ondol heat flows under the floor, and court ladies are getting ready to help you dress.',
    dress: 'You changed into silk. Royal clothes used gold-leaf patterns and bright colors to show high rank. The king wore a red dragon robe; queens and princesses wore the dangui jacket.',
    meal: 'First thing in the morning you ate chojobban: rice porridge with a few side dishes. The full meal, sura, comes later, around 10 a.m.',
    mealName: 'Porridge breakfast (chojobban)',
  },
  yangban: {
    night: 'You finished reading by lamplight and went to bed on the warm ondol floor.',
    wake: 'You woke up in your family’s house. In yangban homes, men lived in the sarangchae and women and family in the anchae. Ondol keeps the floor warm even in winter.',
    dress: 'You tidied your appearance. Yangban men wore the dopo robe and gat hat to go out; women wore jeogori and chima, and covered their faces with a jangot coat outside.',
    meal: 'Breakfast on a one-person table (doksang): white rice, soup and kimchi plus about five side dishes in brass bowls. The number of side dishes gave the table its name, “five-cheop bansang.”',
    mealName: 'Five-cheop table (rice, soup, 5 sides)',
  },
  jungin: {
    night: 'After the day’s work you came home, prepared for tomorrow and went to sleep.',
    wake: 'You woke up in a tile-roofed house in the capital. Many jungin, such as doctors and interpreters, lived near the central government offices and passed their profession down in the family.',
    dress: 'You changed for work. Jungin men also wore dopo and gat, and wore official uniforms at their offices showing rank and post. Women wore jeogori and chima.',
    meal: 'Breakfast was a “three-cheop table”: rice, soup, kimchi and about three side dishes in porcelain bowls — a good meal before work.',
    mealName: 'Three-cheop table (rice, soup, 3 sides)',
  },
  commoner: {
    night: 'You finished the night work and went to bed early — tomorrow starts before dawn again.',
    wake: 'You woke up before dawn in a thatched house (choga). The kitchen fire heats the ondol under the room’s floor. The house has just one or two rooms.',
    dress: 'You put on white clothes of cotton or hemp — baji and jeogori for men, chima and jeogori for women — and straw sandals (jipsin).',
    meal: 'Barley rice, soybean-paste soup, kimchi and namul. Commoners often ate two meals a day, with a light snack (saecham) during field work.',
    mealName: 'Barley rice, doenjang soup, kimchi, namul',
  },
};
const zh = {
  ui: {
    dayEnd: '一天结束了', dayEndText: '从早上起床到晚上睡觉，你体验了这个身份的一天。也来比较一下其他身份的一天吧。', skip: '时间流逝', next: '下一项工作',
    goHome: '回家睡觉', sleep: '睡觉', goodNight: '晚安',
    title: '早晨的准备', wake: '起床', dress: '穿衣', eat: '早饭', out: '出门',
    goMorning: '去{step}吧', allDone: '早晨的准备完成了。从门出去吧！', dawn: '天亮了',
    tagLive: '住', tagWear: '衣', tagFood: '食',
  },
  royal_m: {
    meal: "吃了称为“水剌”的国王膳食：米饭、汤和色彩丰富的小菜，食材来自全国各地。",
    mealName: "早膳水剌（米饭、汤、小菜）",
  },
  royal: {
    night: '宫女在寝殿熄灭了灯，王室的一天结束了。王在睡前有时也会阅读各地的报告。',
    wake: '在寝殿醒来。温突的热气在地板下流动，身边的宫女（在宫中工作的女性）正准备帮忙梳妆。',
    dress: '换上了丝绸衣服。王室的衣服用金箔花纹和鲜艳的颜色表示高贵的身份。王穿红色的衮龙袍，王妃和公主穿唐衣等。',
    meal: '清早先吃“初朝饭”：粥和几样小菜。正式的饭“水剌”要到上午10点左右才吃。',
    mealName: '粥的初朝饭',
  },
  yangban: {
    night: '在灯下读完书后钻进被子，晚上睡在温暖的温突地板上。',
    wake: '在宅子的房间里醒来。两班家中，男性住舍廊채，女性和家人住안채，建筑是分开的。冬天温突也让地板保持温暖。',
    dress: '整理好仪容。两班男性外出时穿道袍、戴笠（갓）；女性穿短袄和裙子，外出时用长衣遮住脸。',
    meal: '用一人一桌的“独床”吃早饭。白米饭、汤、泡菜加上五样左右的小菜，盛在黄铜器（鍮器）里。按小菜的数量叫“○楪饭床”。',
    mealName: '五楪饭床（饭·汤·5样小菜）',
  },
  jungin: {
    night: '结束一天的工作回到家，准备好明天的事后睡下了。',
    wake: '在都城的瓦房里醒来。医官、译官等中人很多住在都城中心的官署附近，家族世代继承专业工作。',
    dress: '换上上班的衣服。中人男性也穿道袍戴笠，在官署穿表示身份和职位的官服。女性穿短袄和裙子。',
    meal: '早饭是饭、汤、泡菜加三样左右小菜的“三楪饭床”，盛在瓷器里。上班前好好吃一顿。',
    mealName: '三楪饭床（饭·汤·3样小菜）',
  },
  commoner: {
    night: '做完夜活早早睡下。明天天亮前又要开始干活。',
    wake: '天亮前在草房里醒来。在厨房的灶里烧火，热气会经过房间地板下温暖温突。这是只有一两间房的小房子。',
    dress: '换上棉布或麻布做的白衣服。男性穿裤子和短袄，女性穿裙子和短袄，脚穿稻草编的草鞋。',
    meal: '麦饭、大酱汤、泡菜、野菜。百姓常常一天吃两顿，干农活时吃些简单的加餐（새참）。',
    mealName: '麦饭·大酱汤·泡菜·野菜',
  },
};
const vi = {
  ui: {
    dayEnd: 'Một ngày đã kết thúc', dayEndText: 'Bạn đã trải nghiệm trọn một ngày của tầng lớp này, từ lúc thức dậy đến khi đi ngủ. Hãy thử so sánh với ngày của tầng lớp khác.', skip: 'Thời gian trôi qua', next: 'Việc tiếp theo',
    goHome: 'Về nhà ngủ', sleep: 'Ngủ', goodNight: 'Chúc ngủ ngon',
    title: 'Chuẩn bị buổi sáng', wake: 'Thức dậy', dress: 'Mặc áo', eat: 'Bữa sáng', out: 'Ra ngoài',
    goMorning: 'Hãy {step}', allDone: 'Đã chuẩn bị xong buổi sáng. Ra cửa thôi!', dawn: 'Trời đã sáng',
    tagLive: 'Ở', tagWear: 'Mặc', tagFood: 'Ăn',
  },
  royal_m: {
    meal: "Bạn dùng bữa ăn của vua gọi là “sura”: cơm, canh và các món ăn kèm nhiều màu sắc, làm từ thực phẩm gửi về từ khắp cả nước.",
    mealName: "Bữa sura sáng (cơm, canh, món ăn kèm)",
  },
  royal: {
    night: 'Cung nữ tắt đèn trong tẩm điện, một ngày của hoàng tộc kết thúc. Có khi vua còn đọc tấu chương trước khi ngủ.',
    wake: 'Bạn thức dậy trong tẩm điện. Hơi nóng ondol chạy dưới sàn, và các cung nữ đang chuẩn bị giúp bạn sửa soạn.',
    dress: 'Bạn thay áo lụa. Y phục hoàng tộc có hoa văn dát vàng và màu rực rỡ, thể hiện thân phận cao. Vua mặc long bào đỏ; hoàng hậu và công chúa mặc áo dangui.',
    meal: 'Sáng sớm bạn ăn “sơ triêu phạn”: cháo và vài món phụ. Bữa chính “sura” sẽ ăn sau, khoảng 10 giờ sáng.',
    mealName: 'Bữa sáng bằng cháo',
  },
  yangban: {
    night: 'Đọc sách xong dưới ánh đèn, bạn đi ngủ trên sàn ondol ấm áp.',
    wake: 'Bạn thức dậy trong nhà. Ở nhà yangban, đàn ông ở sarangchae, phụ nữ và gia đình ở anchae. Ondol giữ sàn ấm cả mùa đông.',
    dress: 'Bạn chỉnh trang. Đàn ông yangban ra ngoài mặc áo dopo, đội mũ gat; phụ nữ mặc jeogori và chima, ra ngoài thì che mặt bằng áo jangot.',
    meal: 'Ăn sáng trên mâm riêng (doksang): cơm trắng, canh, kimchi và khoảng năm món phụ đựng trong bát đồng. Theo số món phụ mà gọi là “mâm năm món”.',
    mealName: 'Mâm năm món (cơm, canh, 5 món phụ)',
  },
  jungin: {
    night: 'Xong việc trong ngày, bạn về nhà chuẩn bị cho ngày mai rồi đi ngủ.',
    wake: 'Bạn thức dậy trong ngôi nhà mái ngói ở kinh thành. Nhiều trung nhân như y quan, dịch quan sống gần các nha môn và truyền nghề trong gia đình.',
    dress: 'Bạn thay đồ đi làm. Đàn ông trung nhân cũng mặc dopo, đội gat; ở nha môn thì mặc quan phục cho biết chức vụ. Phụ nữ mặc jeogori và chima.',
    meal: 'Bữa sáng là “mâm ba món”: cơm, canh, kimchi và khoảng ba món phụ trong bát sứ — ăn no trước khi đi làm.',
    mealName: 'Mâm ba món (cơm, canh, 3 món phụ)',
  },
  commoner: {
    night: 'Làm xong việc đêm, bạn ngủ sớm. Ngày mai lại làm việc từ trước bình minh.',
    wake: 'Bạn thức dậy trước bình minh trong ngôi nhà mái tranh (choga). Lửa bếp sưởi ấm ondol dưới sàn phòng. Nhà chỉ có một hai gian.',
    dress: 'Bạn mặc áo trắng bằng vải bông hoặc vải gai — đàn ông mặc baji và jeogori, phụ nữ mặc chima và jeogori — và đi dép rơm.',
    meal: 'Cơm lúa mạch, canh tương, kimchi và rau namul. Thường dân hay ăn hai bữa một ngày, giữa giờ làm ruộng thì ăn nhẹ (saecham).',
    mealName: 'Cơm lúa mạch, canh tương, kimchi, rau',
  },
};
const M = { ja, ko, en, zh, vi };
function mo(path, vars) {
  const get = (o) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  let s = get(M[getLang()] || M.ja);
  if (s == null) s = get(M.ja);
  if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}


export {
  mo,
};
