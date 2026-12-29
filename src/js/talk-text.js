// 住民の会話（話しかけるたびに変わる）。覚えたい歴史用語が会話の中に自然に出てくる（5言語）
import { getLang } from './i18n.js';

const ja = {
  official: ['朝は正殿の前で「朝参」があります。品階石の前に、位の順に並ぶのです。', '私は文班なので東側に立ちます。武班は西側です。両班という言葉はここから来ました。'],
  cook: ['王様のお食事は「水剌」と呼びます。水剌床には12品のおかずが並びますよ。', '尚宮が先に味見をして、毒や傷みがないか確かめてから王様にお出しします。'],
  courtlady: ['宮女は小さいころから宮廷に入り、仕事や礼儀を学びます。', '寝殿のオンドルの火を絶やさないようにするのも大切な仕事です。'],
  guard: ['正門は王族と官僚のための門です。勝手に入ってはいけません。', '夜は交代で門を守ります。都の門は夜になると閉まるのです。'],
  scholar: ['科挙の文科に合格すると官僚になれます。最後の殿試は王様の前で行われるのです。', '舎廊채では友と儒学を語り、詩を作ります。'],
  lady: ['안채は女性と家族が暮らす場所。家の切り盛りは私の仕事です。', '장독대の醤油やみその甕は、天気のよい日にふたを開けて日に当てます。'],
  teacher: ['書堂では『千字文』から漢字を学びます。最初は「天地玄黄」です。', '訓長の私は、子どもたちが声に出して読むのを聞いています。'],
  child: ['書堂で文字を習っているよ。文房四宝は筆・墨・硯・紙！', '訓民正音は世宗大王が作った文字なんだって。'],
  doctor: ['恵民署では、庶民の病気を安く治しています。', '薬草を干して、気味（味と性質）を確かめてから調合します。'],
  heojun: ['私は許浚。王の命を受けて、医学の本『東医宝鑑』をまとめました。', '庶民でも手に入る身近な薬草で病気を治せるよう、薬の名をハングルでも書きました。'],
  interp: ['私は訳官。司訳院で中国語や日本語を学びました。', '使節について外国へ行き、文書を訳します。貿易にもかかわりますよ。'],
  junginwoman: ['医女として、女性の患者の脈をみることもあります。', '薬草はよく干さないと、薬の力が落ちてしまうのです。'],
  merchant: ['市場は5日ごとに開く場市。遠くから褓負商も品物を運んできます。', 'お代は常平通宝で。真ん中に四角い穴が開いた銅銭ですよ。'],
  villager: ['常民は田畑を耕し、租税を納めます。布で納めることもあるのよ。', '今日は場市の日。作った布を売りに行きます。'],
  farmer: ['田植えの時期は村じゅうで助け合うんだ。', '畑仕事の合間に食べる「セチャム」がいちばんの楽しみさ。'],
};
const ko = {
  official: ['아침에는 정전 앞에서 「조참」이 있어요. 품계석 앞에 품계 순서대로 서지요.', '저는 문반이라 동쪽에 서요. 무반은 서쪽이고요. 양반이라는 말은 여기서 왔어요.'],
  cook: ['임금님의 식사는 「수라」라고 불러요. 수라상에는 반찬 12가지가 올라가요.', '상궁이 먼저 맛을 보고 독이나 상한 데가 없는지 확인한 뒤 올려요.'],
  courtlady: ['궁녀는 어릴 때 궁에 들어와 일과 예절을 배워요.', '침전의 온돌 불을 꺼뜨리지 않는 것도 중요한 일이에요.'],
  guard: ['정문은 왕실과 관리를 위한 문이에요. 함부로 들어오면 안 돼요.', '밤에는 교대로 문을 지켜요. 도성의 문은 밤이 되면 닫혀요.'],
  scholar: ['과거의 문과에 합격하면 관리가 될 수 있어요. 마지막 전시는 임금님 앞에서 치러요.', '사랑채에서 벗과 유학을 이야기하고 시를 지어요.'],
  lady: ['안채는 여성과 가족이 사는 곳이에요. 집안 살림은 제 몫이지요.', '장독대의 간장과 된장 독은 날씨 좋은 날 뚜껑을 열어 햇볕을 쬐어요.'],
  teacher: ['서당에서는 『천자문』으로 한자를 배워요. 처음은 「천지현황」이에요.', '훈장인 나는 아이들이 소리 내어 읽는 것을 들어요.'],
  child: ['서당에서 글을 배워요. 문방사우는 붓·먹·벼루·종이!', '훈민정음은 세종대왕이 만든 글자래요.'],
  doctor: ['혜민서에서는 백성의 병을 싸게 고쳐 줘요.', '약초를 말리고 기미(맛과 성질)를 살핀 뒤 조제해요.'],
  heojun: ['나는 허준이오. 왕명을 받아 의서 『동의보감』을 엮었소.', '백성도 구하기 쉬운 약초로 병을 고칠 수 있도록 약 이름을 한글로도 적었소.'],
  interp: ['저는 역관이에요. 사역원에서 중국어와 일본어를 배웠어요.', '사신을 따라 외국에 가서 문서를 번역해요. 무역에도 관여해요.'],
  junginwoman: ['의녀로서 여성 환자의 맥을 짚기도 해요.', '약초를 잘 말리지 않으면 약효가 떨어져요.'],
  merchant: ['시장은 5일마다 열리는 장시예요. 먼 곳에서 보부상도 물건을 가져와요.', '값은 상평통보로 내요. 가운데 네모난 구멍이 뚫린 동전이에요.'],
  villager: ['상민은 논밭을 갈고 조세를 내요. 베로 내기도 해요.', '오늘은 장날이에요. 짠 베를 팔러 가요.'],
  farmer: ['모내기 때는 온 마을이 서로 도와요.', '밭일 사이에 먹는 새참이 제일 즐거워요.'],
};
const en = {
  official: ['Each morning there is a court assembly before the throne hall. We line up by rank at the pumgyeseok stones.', 'I am a civil official, so I stand on the east; military officials stand on the west. That is where the word yangban comes from.'],
  cook: ['The king’s meal is called sura. The surasang table holds twelve side dishes.', 'A court lady tastes the food first to check for poison or spoilage before it goes to the king.'],
  courtlady: ['Court ladies enter the palace young and learn their duties and manners.', 'Keeping the ondol fire in the sleeping hall burning is an important job.'],
  guard: ['The main gate is for the royal family and officials. No one may enter freely.', 'We guard the gate in shifts at night. The capital’s gates close after dark.'],
  scholar: ['Pass the civil exam of the gwageo and you become an official. The final round is held before the king.', 'In the sarangchae I discuss Confucian learning with friends and write poems.'],
  lady: ['The anchae is where women and the family live. Running the household is my job.', 'On sunny days we open the soy sauce and bean paste jars at the jangdokdae to let the sun in.'],
  teacher: ['At the seodang children learn characters from the Thousand Character Classic, starting with “heaven and earth, dark and yellow.”', 'As the hunjang, I listen as the children read aloud.'],
  child: ['I learn letters at the seodang. The Four Treasures of the Study are brush, ink, inkstone and paper!', 'They say King Sejong created the Hunminjeongeum letters.'],
  doctor: ['At the Hyeminseo we treat ordinary people’s illnesses cheaply.', 'We dry the herbs and check their gimi — taste and nature — before mixing medicine.'],
  heojun: ['I am Heo Jun. By royal order I compiled the medical book Dongui Bogam.', 'I also wrote medicine names in Hangul so that common people could heal themselves with herbs close at hand.'],
  interp: ['I am an interpreter. I studied Chinese and Japanese at the Sayeogwon.', 'I travel abroad with envoys and translate documents. I am involved in trade, too.'],
  junginwoman: ['As an uinyeo, I sometimes take the pulse of women patients.', 'If herbs are not dried well, the medicine loses its strength.'],
  merchant: ['This is a jangsi market that opens every five days. Bobusang peddlers bring goods from far away.', 'Please pay with Sangpyeong Tongbo — the copper coin with a square hole in the middle.'],
  villager: ['Commoners farm the fields and pay taxes — sometimes in cloth.', 'Today is market day. I am going to sell the cloth I wove.'],
  farmer: ['At rice-planting time the whole village helps each other.', 'The saecham snack during field work is the best part of the day.'],
};
const zh = {
  official: ['早上在正殿前有“朝参”。大家按品阶站在品阶石前。', '我是文班，所以站在东边；武班站在西边。“两班”这个词就是从这里来的。'],
  cook: ['王的饭叫“水剌”。水剌床上摆着12样小菜。', '尚宫先尝一尝，确认没有毒、没有变质，再端给王。'],
  courtlady: ['宫女从小进宫，学习工作和礼仪。', '让寝殿温突的火不熄灭，也是重要的工作。'],
  guard: ['正门是王室和官员走的门，不能随便进去。', '晚上轮流守门。都城的城门到了晚上就会关闭。'],
  scholar: ['科举的文科考中了就能当官。最后的殿试在王的面前举行。', '我在舍廊채和朋友谈论儒学、作诗。'],
  lady: ['안채是女性和家人生活的地方，持家是我的工作。', '天气好的时候，打开酱缸台上酱油和大酱缸的盖子晒太阳。'],
  teacher: ['在书堂用《千字文》学汉字，开头是“天地玄黄”。', '我是训长，听孩子们出声朗读。'],
  child: ['我在书堂学写字。文房四宝是笔、墨、砚、纸！', '听说训民正音是世宗大王创造的文字。'],
  doctor: ['在惠民署，我们便宜地为百姓治病。', '把药草晒干，确认它的气味（味道和性质）后再配药。'],
  heojun: ['我是许浚。奉王命编写了医书《东医宝鉴》。', '为了让百姓用身边的药草也能治病，我把药名也用韩文写了下来。'],
  interp: ['我是译官，在司译院学了汉语和日语。', '我随使节出国翻译文书，也参与贸易。'],
  junginwoman: ['作为医女，有时也为女病人诊脉。', '药草如果没晒好，药效就会变差。'],
  merchant: ['这是每五天开一次的场市，褓负商也从远方运来货物。', '请用常平通宝付钱——中间有方孔的铜钱。'],
  villager: ['常民耕种田地、缴纳租税，有时用布来缴。', '今天是赶集的日子，我去卖自己织的布。'],
  farmer: ['插秧的时候，全村人互相帮忙。', '干农活间隙吃的“새참”是最开心的事。'],
};
const vi = {
  official: ['Mỗi sáng có buổi chầu trước chính điện. Chúng tôi đứng theo thứ bậc trước phẩm giai thạch.', 'Tôi là quan văn nên đứng phía đông; quan võ đứng phía tây. Từ yangban bắt nguồn từ đây.'],
  cook: ['Bữa ăn của vua gọi là sura. Mâm surasang có 12 món phụ.', 'Thượng cung nếm trước để xem có độc hay hỏng không rồi mới dâng vua.'],
  courtlady: ['Cung nữ vào cung từ nhỏ để học việc và lễ nghi.', 'Giữ lửa ondol trong tẩm điện không tắt cũng là việc quan trọng.'],
  guard: ['Cổng chính dành cho hoàng tộc và quan lại. Không được tự ý vào.', 'Ban đêm chúng tôi thay phiên canh cổng. Cổng kinh thành đóng khi trời tối.'],
  scholar: ['Đỗ văn khoa trong khoa cử là được làm quan. Vòng cuối điện thí diễn ra trước mặt vua.', 'Ở sarangchae tôi cùng bạn bàn Nho học và làm thơ.'],
  lady: ['Anchae là nơi phụ nữ và gia đình sống. Quán xuyến nhà cửa là việc của tôi.', 'Ngày nắng, chúng tôi mở nắp chum xì dầu và tương ở chỗ đặt chum cho phơi nắng.'],
  teacher: ['Ở seodang trẻ học chữ Hán từ Thiên tự văn, bắt đầu bằng “thiên địa huyền hoàng”.', 'Là hunjang, tôi nghe các em đọc to.'],
  child: ['Em học chữ ở seodang. Văn phòng tứ bảo là bút, mực, nghiên, giấy!', 'Nghe nói vua Sejong đã tạo ra chữ Huấn dân chính âm.'],
  doctor: ['Ở Huệ dân thự, chúng tôi chữa bệnh rẻ cho dân thường.', 'Chúng tôi phơi dược thảo, xem tính vị rồi mới bốc thuốc.'],
  heojun: ['Ta là Heo Jun. Theo lệnh vua, ta biên soạn sách y học Đông y bảo giám.', 'Ta còn ghi tên thuốc bằng chữ Hangul để dân thường cũng chữa bệnh được bằng thảo dược gần nhà.'],
  interp: ['Tôi là dịch quan, đã học tiếng Trung và tiếng Nhật ở Tư dịch viện.', 'Tôi theo sứ đoàn ra nước ngoài, dịch văn thư và cũng tham gia buôn bán.'],
  junginwoman: ['Là y nữ, đôi khi tôi bắt mạch cho bệnh nhân nữ.', 'Dược thảo phơi không kỹ thì thuốc sẽ kém hiệu quả.'],
  merchant: ['Đây là chợ phiên họp năm ngày một lần. Bobusang mang hàng từ xa tới.', 'Trả bằng Thường Bình Thông Bảo nhé — đồng xu đồng có lỗ vuông ở giữa.'],
  villager: ['Thường dân cày ruộng và nộp thuế, có khi nộp bằng vải.', 'Hôm nay là ngày chợ. Tôi đi bán vải mình dệt.'],
  farmer: ['Mùa cấy cả làng giúp nhau.', 'Bữa ăn nhẹ saecham giữa giờ làm ruộng là vui nhất.'],
};
const T = { ja, ko, en, zh, vi };
// 役割ごとの会話の一覧（なければ空）
function talkLines(role) { return (T[getLang()] || T.ja)[role] || T.ja[role] || []; }


export {
  talkLines,
};
