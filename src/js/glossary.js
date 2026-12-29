// 歴史用語の意味（赤い文字を押すと出る）。各行：[ja, ko, zh, en, vi] の用語名 と、各言語の短い説明
import { getLang } from './i18n.js';

const G = [
  [['両班', '양반', '两班', 'yangban', 'yangban'], ['朝鮮の支配層の身分。もとは文班と武班の2つの列のことで、学問をして科挙に合格し官僚になる家柄。', '조선의 지배층 신분. 원래 문반과 무반의 두 반을 뜻하며, 학문을 닦아 과거에 합격해 관리가 되는 집안.', 'The ruling class of Joseon. Originally the two lines of civil and military officials; families who studied and became officials through the gwageo exam.', '朝鲜的统治阶层。原指文班和武班两列，是读书、考中科举当官的家族。', 'Tầng lớp thống trị thời Joseon; vốn chỉ hai ban văn và võ, là những gia đình học hành, thi đỗ khoa cử để làm quan.']],
  [['中人', '중인', '中人', 'jungin', 'trung nhân'], ['両班と常民のあいだの身分。医官・訳官など専門の技術を受けつぐ人々。', '양반과 상민 사이의 신분. 의관·역관 등 전문 기술을 이어받은 사람들.', 'The middle class between yangban and commoners: doctors, interpreters and other specialists.', '介于两班和常民之间的身份，是医官、译官等继承专业技术的人。', 'Tầng lớp giữa yangban và thường dân, gồm y quan, dịch quan và người làm chuyên môn.']],
  [['常民', '상민', '常民', 'commoners', 'thường dân'], ['農民・職人・商人など、ふつうの人々。租税を納め、兵役もつとめた。', '농민·수공업자·상인 등 보통 사람들. 조세를 내고 군역을 졌다.', 'Ordinary people—farmers, craftsmen, merchants—who paid taxes and served in the army.', '农民、工匠、商人等普通百姓，要缴纳租税、服兵役。', 'Người bình thường như nông dân, thợ thủ công, thương nhân; nộp thuế và đi lính.']],
  [['賤民', '천민', '贱民', 'cheonmin', 'tiện dân'], ['いちばん低い身分。奴婢などがふくまれた。', '가장 낮은 신분. 노비 등이 속했다.', 'The lowest status, including slaves (nobi).', '最低的身份，包括奴婢等。', 'Tầng lớp thấp nhất, gồm nô tì.']],
  [['科挙', '과거', '科举', 'gwageo', 'khoa cử'], ['官僚を選ぶ国の試験。文科・武科・雑科があった。', '관리를 뽑는 나라의 시험. 문과·무과·잡과가 있었다.', 'The state exam for choosing officials, with civil, military and technical (japgwa) tracks.', '选拔官员的国家考试，有文科、武科、杂科。', 'Kỳ thi nhà nước chọn quan lại, gồm văn khoa, võ khoa và tạp khoa.']],
  [['文科', '문과', '文科', 'civil exam', 'văn khoa'], ['儒学の力をためす科挙。合格者は文官になった。', '유학 실력을 시험하는 과거. 합격하면 문관이 되었다.', 'The gwageo exam on Confucian learning; those who passed became civil officials.', '考儒学的科举，考中者成为文官。', 'Kỳ thi khoa cử về Nho học; người đỗ làm quan văn.']],
  [['武科', '무과', '武科', 'military exam', 'võ khoa'], ['弓や馬などの武芸をためす科挙。', '활쏘기·말타기 등 무예를 시험하는 과거.', 'The gwageo exam on martial skills such as archery and riding.', '考弓马等武艺的科举。', 'Kỳ thi về võ nghệ như bắn cung, cưỡi ngựa.']],
  [['雑科', '잡과', '杂科', 'japgwa', 'tạp khoa'], ['医学・外国語などの専門家を選ぶ科挙。おもに中人が受けた。', '의학·외국어 등 전문가를 뽑는 과거. 주로 중인이 응시했다.', 'The technical exam for doctors, interpreters and other specialists, taken mostly by jungin.', '选拔医学、外语等专家的科举，主要由中人参加。', 'Kỳ thi chọn chuyên gia y học, ngoại ngữ; chủ yếu trung nhân dự thi.']],
  [['殿試', '전시', '殿试', 'final exam before the king', 'điện thí'], ['科挙の最後の試験。王の前で行われ、順位が決まった。', '과거의 마지막 시험. 임금 앞에서 치러 순위를 정했다.', 'The final round of the gwageo, held before the king to decide rankings.', '科举的最后一场考试，在王面前举行并决定名次。', 'Vòng thi cuối cùng của khoa cử, tổ chức trước mặt vua.']],
  [['品階', '품계', '品阶', 'rank', 'phẩm giai'], ['官僚の位。正一品から従九品まで18段階あった。', '관리의 등급. 정1품부터 종9품까지 18단계.', 'Official ranks—18 grades from senior first to junior ninth.', '官员的等级，从正一品到从九品共18级。', 'Thứ bậc quan lại, gồm 18 bậc.']],
  [['品階石', '품계석', '品阶石', 'pumgyeseok', 'phẩm giai thạch'], ['正殿の前庭に並ぶ石。官僚は自分の位の石の前に立った。', '정전 앞마당에 늘어선 돌. 관리는 자기 품계의 돌 앞에 섰다.', 'Rank stones in the throne hall courtyard; officials stood by the stone of their rank.', '正殿前庭排列的石头，官员站在自己品阶的石前。', 'Những tảng đá ở sân chính điện; quan đứng trước tảng đá ghi phẩm của mình.']],
  [['文班', '문반', '文班', 'munban', 'văn ban'], ['学問で仕える文官。儀式では東側に並んだ。', '학문으로 나라를 섬기는 문관. 의식에서 동쪽에 섰다.', 'Civil officials; they stood on the east side in ceremonies.', '以学问为官的文官，仪式中站在东侧。', 'Quan văn; trong nghi lễ đứng phía đông.']],
  [['武班', '무반', '武班', 'muban', 'võ ban'], ['軍事を担う武官。儀式では西側に並んだ。', '군사를 맡은 무관. 의식에서 서쪽에 섰다.', 'Military officials; they stood on the west side in ceremonies.', '负责军事的武官，仪式中站在西侧。', 'Quan võ; trong nghi lễ đứng phía tây.']],
  [['朝参', '조참', '朝参', 'court assembly', 'buổi chầu'], ['官僚が正殿の前に集まり、王にあいさつする朝の儀式。', '관리들이 정전 앞에 모여 임금께 인사하는 아침 의식.', 'Morning ceremony where officials gathered before the throne hall to greet the king.', '官员聚集在正殿前向王行礼的早晨仪式。', 'Nghi lễ buổi sáng, quan lại tập trung trước chính điện chào vua.']],
  [['経筵', '경연', '经筵', 'gyeongyeon', 'kinh diên'], ['王が学者の官僚から儒学を学び、政治を話し合う場。', '임금이 학자 관리에게 유학을 배우고 정치를 논의하던 자리.', 'Lectures where scholar-officials taught the king Confucian classics and discussed politics.', '王向学者官员学习儒学、讨论政治的场合。', 'Buổi vua học Nho học với các quan học giả và bàn chính sự.']],
  [['問安', '문안', '问安', 'munan', 'vấn an'], ['目上の人に朝夕のごきげんをうかがうあいさつ。', '웃어른께 아침저녁으로 안부를 여쭙는 인사.', 'Greeting elders morning and evening to ask after their health.', '早晚向长辈请安的问候。', 'Lời chào hỏi sức khỏe người trên vào sáng và tối.']],
  [['水剌', '수라', '水剌', 'sura', 'sura'], ['王の食事のよび名。', '임금의 식사를 이르는 말.', 'The word for the king’s meal.', '王的饭食的称呼。', 'Cách gọi bữa ăn của vua.']],
  [['水剌床', '수라상', '水剌床', 'surasang', 'surasang'], ['王の食事のお膳。朝鮮後期には12品のおかずが並んだと伝わる。', '임금의 밥상. 조선 후기에는 반찬 12가지가 올랐다고 전한다.', 'The king’s meal table, said to have twelve side dishes in late Joseon.', '王的饭桌，据说朝鲜后期摆12样菜。', 'Mâm cơm của vua, cuối thời Joseon có 12 món phụ.']],
  [['初朝飯', '초조반', '初朝饭', 'chojobban', 'sơ triêu phạn'], ['王族が朝いちばんに食べる、お粥などの軽い食事。', '왕실에서 아침 일찍 먹던 죽 등의 가벼운 식사.', 'A light early-morning meal such as porridge eaten by the royal family.', '王室清晨吃的粥等简单饭食。', 'Bữa nhẹ sáng sớm như cháo của hoàng tộc.']],
  [['寝殿', '침전', '寝殿', 'sleeping hall', 'tẩm điện'], ['王や王妃が寝起きする宮殿の建物。', '임금과 왕비가 잠자고 생활하던 궁궐 건물.', 'The palace building where the king and queen slept and lived.', '王和王妃起居的宫殿建筑。', 'Cung điện nơi vua và hoàng hậu ngủ nghỉ.']],
  [['宮女', '궁녀', '宫女', 'court ladies', 'cung nữ'], ['宮殿で働く女性。食事・衣服・身のまわりの仕事を受けもった。', '궁궐에서 일하던 여성. 음식·옷·시중 등을 맡았다.', 'Women who worked in the palace, handling food, clothing and daily care.', '在宫中工作的女性，负责饮食、衣物和侍奉。', 'Phụ nữ làm việc trong cung, lo ăn uống, y phục và hầu hạ.']],
  [['景福宮', '경복궁', '景福宫', 'Gyeongbokgung', 'Gyeongbokgung'], ['朝鮮の最初の正宮（1395年）。', '조선의 첫 번째 정궁(1395년).', 'The first main palace of Joseon (1395).', '朝鲜的第一座正宫（1395年）。', 'Cung điện chính đầu tiên của Joseon (1395).']],
  [['勤政殿', '근정전', '勤政殿', 'Geunjeongjeon', 'Geunjeongjeon'], ['景福宮の正殿。大きな儀式が行われた。', '경복궁의 정전. 큰 의식이 열렸다.', 'The throne hall of Gyeongbokgung, used for great ceremonies.', '景福宫的正殿，举行重要仪式。', 'Chính điện của Gyeongbokgung, nơi cử hành đại lễ.']],
  [['丹青', '단청', '丹青', 'dancheong', 'dancheong'], ['木の建物にぬる青・赤・緑などの模様。建物を守り、美しく見せる。', '목조 건물에 칠한 청·적·녹 등의 무늬. 건물을 보호하고 아름답게 한다.', 'Colorful painted patterns on wooden buildings that protect and decorate them.', '木建筑上的青红绿等彩绘，保护建筑并使之美观。', 'Hoa văn sơn nhiều màu trên nhà gỗ để bảo vệ và trang trí.']],
  [['舎廊채', '사랑채', '舍廊채', 'sarangchae', 'sarangchae'], ['両班の家で男性が暮らし、学問をし、客を迎える建物。', '양반 집에서 남성이 생활하며 학문하고 손님을 맞던 건물.', 'The men’s building in a yangban house for study and receiving guests.', '两班家中男性生活、读书、待客的建筑。', 'Gian nhà của đàn ông trong nhà yangban, để học và tiếp khách.']],
  [['안채', '안채', '안채', 'anchae', 'anchae'], ['家のいちばん奥にある、女性と家族が暮らす建物。食事・家事・子育ての場。', '집 가장 안쪽의 여성과 가족이 사는 건물. 식사·집안일·육아의 공간.', 'The innermost building where women and the family lived, cooked and raised children.', '住宅最里面，女性和家人生活、做饭、育儿的建筑。', 'Gian trong cùng, nơi phụ nữ và gia đình ăn ở, làm việc nhà, nuôi con.']],
  [['行廊채', '행랑채', '行廊채', 'haengnangchae', 'haengnangchae'], ['大門の両わきの建物。使用人が住んだ。', '대문 양옆의 건물. 하인들이 살았다.', 'Buildings beside the main gate where servants lived.', '大门两侧的建筑，仆人居住。', 'Dãy nhà hai bên cổng, nơi người hầu ở.']],
  [['祠堂', '사당', '祠堂', 'sadang', 'từ đường'], ['祖先の位牌をまつる建物。', '조상의 신주를 모신 건물.', 'A shrine building for ancestral tablets.', '供奉祖先牌位的建筑。', 'Nhà thờ bài vị tổ tiên.']],
  [['장독대', '장독대', '酱缸台', 'jangdokdae', 'chỗ đặt chum'], ['醤油・みそ・コチュジャンの甕を並べる台。日当たりのよい所に置いた。', '간장·된장·고추장 독을 늘어놓는 곳. 볕이 잘 드는 곳에 두었다.', 'A platform of jars for soy sauce and pastes, set in a sunny spot.', '摆放酱油、大酱缸的台子，放在向阳处。', 'Nơi đặt chum tương, xì dầu ở chỗ nhiều nắng.']],
  [['オンドル', '온돌', '温突', 'ondol', 'ondol'], ['かまどの熱を床下に通して部屋を暖める仕組み。', '아궁이의 열을 방바닥 아래로 보내 방을 데우는 난방.', 'Floor heating that sends kitchen-fire heat under the room.', '把灶火的热气导入地板下取暖的方式。', 'Hệ thống sưởi dẫn hơi nóng bếp xuống dưới sàn.']],
  [['書堂', '서당', '书堂', 'seodang', 'seodang'], ['村の子どもが漢字や漢文を学んだ学校。', '마을 아이들이 한자와 한문을 배우던 학교.', 'Village schools where children learned Chinese characters.', '村里孩子学习汉字、汉文的学校。', 'Trường làng nơi trẻ học chữ Hán.']],
  [['訓長', '훈장', '训长', 'hunjang', 'hunjang'], ['書堂の先生。', '서당의 선생님.', 'The teacher of a seodang.', '书堂的老师。', 'Thầy dạy ở seodang.']],
  [['千字文', '천자문', '千字文', 'Thousand Character Classic', 'Thiên tự văn'], ['1000字の漢字でできた入門書。「天地玄黄」から始まる。', '1000자의 한자로 된 입문서. 「천지현황」으로 시작한다.', 'A primer of 1,000 characters beginning “heaven and earth, dark and yellow.”', '由1000个汉字组成的入门书，以“天地玄黄”开头。', 'Sách nhập môn 1000 chữ Hán, mở đầu “thiên địa huyền hoàng”.']],
  [['文房四宝', '문방사우', '文房四宝', 'Four Treasures of the Study', 'văn phòng tứ bảo'], ['筆・墨・硯・紙の4つの文房具。', '붓·먹·벼루·종이의 네 가지 문방구.', 'Brush, ink stick, inkstone and paper.', '笔、墨、砚、纸四种文具。', 'Bút, mực, nghiên, giấy.']],
  [['儒教', '유교', '儒教', 'Confucianism', 'Nho giáo'], ['孔子の教え。親や目上を敬い、礼儀を大切にする。朝鮮の国の考えの中心。', '공자의 가르침. 부모와 웃어른을 공경하고 예를 중시한다. 조선의 중심 사상.', 'The teachings of Confucius, stressing respect for parents and elders; the core ideology of Joseon.', '孔子的教诲，重视孝敬和礼仪，是朝鲜的核心思想。', 'Học thuyết Khổng Tử, đề cao hiếu kính và lễ nghĩa; tư tưởng chủ đạo của Joseon.']],
  [['儒学', '유학', '儒学', 'Confucian', 'Nho học'], ['儒教の学問。科挙の中心だった。', '유교의 학문. 과거의 중심이었다.', 'The study of Confucian classics, central to the gwageo.', '儒教的学问，是科举的中心。', 'Môn học Nho giáo, trọng tâm của khoa cử.']],
  [['東医宝鑑', '동의보감', '东医宝鉴', 'Dongui Bogam', 'Đông y bảo giám'], ['許浚がまとめた医学の本（1610年）。ユネスコ「世界の記憶」。', '허준이 엮은 의서(1610년). 유네스코 세계기록유산.', 'Medical encyclopedia compiled by Heo Jun (1610); UNESCO Memory of the World.', '许浚编写的医书（1610年），联合国教科文组织世界记忆名录。', 'Bộ sách y học do Heo Jun biên soạn (1610), Di sản Tư liệu Thế giới.']],
  [['許浚', '허준', '许浚', 'Heo Jun', 'Heo Jun'], ['王の主治医（御医）。『東医宝鑑』をまとめた。', '임금의 주치의(어의). 『동의보감』을 엮었다.', 'Royal physician who compiled the Dongui Bogam.', '王的御医，编写了《东医宝鉴》。', 'Ngự y đã biên soạn Đông y bảo giám.']],
  [['恵民署', '혜민서', '惠民署', 'Hyeminseo', 'Huệ dân thự'], ['庶民の病気を治し、薬を売った役所。', '백성의 병을 고치고 약을 팔던 관청.', 'Government office that treated ordinary people and sold medicine.', '为百姓治病、卖药的官署。', 'Cơ quan chữa bệnh và bán thuốc cho dân.']],
  [['典医監', '전의감', '典医监', 'Jeonuigam', 'Điển y giám'], ['宮中の医療と医官の教育を受けもった役所。', '궁중 의료와 의관 교육을 맡은 관청.', 'Office for palace medicine and training physicians.', '负责宫中医疗和医官教育的官署。', 'Cơ quan y tế cung đình và đào tạo y quan.']],
  [['医女', '의녀', '医女', 'uinyeo', 'y nữ'], ['女性の病人を診るために育てられた女性の医療者。', '여성 환자를 돌보기 위해 길러진 여성 의료인.', 'Women trained to treat female patients.', '为诊治女性病人而培养的女医者。', 'Nữ y được đào tạo để chữa bệnh cho phụ nữ.']],
  [['気味', '기미', '气味', 'gimi', 'tính vị'], ['薬の味と性質。毒見のこともいう。', '약의 맛과 성질. 음식의 독을 살피는 일도 이른다.', 'The taste and nature of medicine; also tasting food for poison.', '药的味道和性质，也指试毒。', 'Vị và tính của thuốc; cũng chỉ việc nếm thử độc.']],
  [['司訳院', '사역원', '司译院', 'Sayeogwon', 'Tư dịch viện'], ['通訳を育て、外国語を教えた役所。', '통역관을 기르고 외국어를 가르친 관청.', 'Office that trained interpreters and taught foreign languages.', '培养翻译、教授外语的官署。', 'Cơ quan đào tạo phiên dịch, dạy ngoại ngữ.']],
  [['訳官', '역관', '译官', 'interpreter', 'dịch quan'], ['外国語の通訳をした中人の官僚。', '외국어 통역을 맡은 중인 관리.', 'Jungin officials who served as interpreters.', '担任外语翻译的中人官员。', 'Quan trung nhân làm phiên dịch.']],
  [['場市', '장시', '场市', 'jangsi', 'chợ phiên'], ['地方で5日ごとに開かれた市場。', '지방에서 5일마다 열린 시장.', 'Local markets held every five days.', '地方上每五天开一次的集市。', 'Chợ địa phương họp năm ngày một lần.']],
  [['褓負商', '보부상', '褓负商', 'bobusang', 'bobusang'], ['品物を背負ったり包んだりして市場をまわった行商人。', '물건을 지거나 싸서 장을 돌던 행상.', 'Peddlers who carried goods on their backs from market to market.', '背着或包着货物走街串市的行商。', 'Người bán rong mang hàng đi khắp các chợ.']],
  [['常平通宝', '상평통보', '常平通宝', 'Sangpyeong Tongbo', 'Thường Bình Thông Bảo'], ['朝鮮後期に広く使われた銅銭。丸く、真ん中に四角い穴がある。', '조선 후기에 널리 쓰인 동전. 둥글고 가운데에 네모난 구멍이 있다.', 'Copper coin widely used in late Joseon, round with a square hole.', '朝鲜后期广泛使用的铜钱，圆形中间有方孔。', 'Đồng xu đồng phổ biến cuối Joseon, tròn có lỗ vuông.']],
  [['租税', '조세', '租税', 'jose', 'thuế'], ['田畑から取れた作物などを国に納める税。', '논밭에서 거둔 곡식 등을 나라에 내던 세금.', 'Taxes paid to the state, mainly from crops.', '向国家缴纳的以农作物为主的税。', 'Thuế nộp cho nhà nước, chủ yếu bằng nông sản.']],
  [['貢納', '공납', '贡纳', 'gongnap', 'cống nạp'], ['地方の特産物を国に納めること。', '지방의 특산물을 나라에 바치던 일.', 'Paying local specialty products to the state.', '向国家缴纳地方特产。', 'Nộp sản vật địa phương cho nhà nước.']],
  [['小作人', '소작인', '佃农', 'tenant farmers', 'tá điền'], ['地主の土地を借りて耕し、作物の一部を納めた農民。', '지주의 땅을 빌려 농사짓고 수확의 일부를 바친 농민.', 'Farmers who worked a landowner’s fields and paid part of the harvest.', '租种地主土地、交出部分收成的农民。', 'Nông dân thuê ruộng địa chủ, nộp một phần thu hoạch.']],
  [['訓民正音', '훈민정음', '训民正音', 'Hunminjeongeum', 'Huấn dân chính âm'], ['世宗が作り、1446年に公布した文字（今のハングル）。', '세종이 만들어 1446년에 반포한 글자(지금의 한글).', 'The alphabet created by King Sejong and proclaimed in 1446 (today’s Hangul).', '世宗创制、1446年颁布的文字（今天的韩文）。', 'Bảng chữ do vua Sejong tạo, ban bố năm 1446 (Hangul ngày nay).']],
  [['世宗', '세종', '世宗', 'Sejong', 'Sejong'], ['朝鮮の第4代の王。訓民正音を作った。', '조선의 제4대 임금. 훈민정음을 만들었다.', 'The fourth king of Joseon, who created Hunminjeongeum.', '朝鲜第四代王，创制训民正音。', 'Vị vua thứ tư của Joseon, người tạo Huấn dân chính âm.']],
  [['卯仕酉罷', '묘사유파', '卯仕酉罢', 'myosa yupa', 'mão sĩ dậu bãi'], ['卯の刻（朝6時ごろ）に出勤し、酉の刻（夕方6時ごろ）に帰る役人の勤務時間。', '묘시(아침 6시쯤)에 출근해 유시(저녁 6시쯤)에 퇴근하던 관리의 근무 시간.', 'Officials’ hours: in at about 6 a.m., out at about 6 p.m.', '官员卯时上班、酉时下班的作息。', 'Giờ làm của quan: vào khoảng 6 giờ sáng, về khoảng 6 giờ chiều.']],
  [['十二時辰', '12시진', '十二时辰', 'twelve double-hours', 'mười hai canh giờ'], ['1日を2時間ずつ12に分け、子・丑・寅…と名前をつけた時刻の表し方。', '하루를 2시간씩 12로 나누어 자·축·인… 이름을 붙인 시각.', 'Dividing the day into twelve two-hour periods named after the zodiac animals.', '把一天分为12个两小时、以子丑寅命名的计时法。', 'Chia ngày thành 12 canh giờ, mỗi canh 2 tiếng.']],
  [['道袍', '도포', '道袍', 'dopo', 'dopo'], ['両班の男性が外出のときに着た長い上着。', '양반 남성이 외출할 때 입던 긴 겉옷.', 'Long outer robe worn by yangban men when going out.', '两班男性外出时穿的长袍。', 'Áo choàng dài đàn ông yangban mặc khi ra ngoài.']],
  [['独床', '독상', '独床', 'doksang', 'doksang'], ['一人ずつ別にした食事のお膳。', '한 사람씩 따로 차린 밥상.', 'An individual meal table for one person.', '一人一桌的饭桌。', 'Mâm cơm dành cho một người.']],
  [['草家', '초가', '草家', 'choga', 'choga'], ['わらぶき屋根の家。庶民の住まい。', '짚으로 지붕을 이은 집. 서민의 집.', 'A thatched-roof house where commoners lived.', '稻草屋顶的房子，百姓的住所。', 'Nhà mái tranh của thường dân.']],
  [['世界の記憶', '세계기록유산', '世界记忆名录', 'Memory of the World', 'Di sản Tư liệu Thế giới'], ['ユネスコが守るべき大切な記録に選んだもの。', '유네스코가 지켜야 할 소중한 기록으로 지정한 것.', 'UNESCO’s list of important documentary heritage.', '联合国教科文组织选定的珍贵文献遗产。', 'Danh sách di sản tư liệu quan trọng của UNESCO.']],
  [['詩社', '시사', '诗社', 'sisa', 'thi xã'], ['詩を作るために集まった仲間の会。中人も多く参加した。', '시를 짓기 위해 모인 모임. 중인도 많이 참여했다.', 'Poetry clubs where people gathered to write poems; many jungin took part.', '为作诗而聚会的团体，很多中人也参加。', 'Hội làm thơ; nhiều trung nhân tham gia.']],
  [['粛宗', '숙종', '肃宗', 'Sukjong', 'Sukjong'], ['朝鮮の第19代の王。常平通宝を全国に広めた。', '조선의 제19대 임금. 상평통보를 전국에 유통시켰다.', 'The 19th king of Joseon, who spread Sangpyeong Tongbo coins nationwide.', '朝鲜第十九代王，在全国推行常平通宝。', 'Vua thứ 19 của Joseon, cho lưu hành Thường Bình Thông Bảo.']],
  [['飯床', '반상', '饭床', 'bansang', 'mâm cơm'], ['ご飯・汁・キムチに、おかずを並べた日常の食事のお膳。おかずの数で「〇楪飯床」とよぶ。', '밥·국·김치에 반찬을 차린 일상의 밥상. 반찬 수에 따라 ○첩 반상이라 한다.', 'An everyday meal table of rice, soup and kimchi with side dishes, named by the number of sides.', '摆着饭、汤、泡菜和小菜的日常饭桌，按小菜数量称“○楪饭床”。', 'Mâm cơm hằng ngày gồm cơm, canh, kimchi và món phụ.']],
];
const LI = { ja: 0, ko: 1, zh: 2, en: 3, vi: 4 };
const DI = { ja: 0, ko: 1, en: 2, zh: 3, vi: 4 };
// 押された用語（今の言語の表記）から意味を探す
function meaning(term) {
  const lang = getLang();
  const t = String(term).trim().toLowerCase();
  const row = G.find(([names]) => names.some((n) => n.toLowerCase() === t)) ||
    G.find(([names]) => names.some((n) => t.includes(n.toLowerCase()) || n.toLowerCase().includes(t)));
  if (!row) return null;
  return { name: row[0][LI[lang] ?? 0], text: row[1][DI[lang] ?? 0] };
}


export {
  meaning,
};
