# 朝鮮タイムスリップ

朝鮮時代の街を3Dで歩き、身分ごとの文化を体験しながら学ぶ、中学生・高校生向けの教育サイトです。
韓国語・日本語・英語・中国語・ベトナム語に対応しています。

## 遊ぶ

- **1人で:** `index.html` をブラウザで開きます。
- **みんなで:** Node.js 18 以上で `node server.js` を実行し、表示された URL を開きます（`npm install` は不要）。同じ「部屋コード」を入れた人が同じ街に入ります。
- **違う Wi-Fi の人とも:** `node server.js --public`
- **Render に置く:** `render.yaml` の設定がそのまま使えます。

GitHub Pages でも公開できますが、サーバーが動かないため1人用になります。

## 直す

ルートの `index.html` は自動で作られるファイルなので、直接編集しません。

1. `src/` の中のファイルを編集する
2. `npm run build` で `index.html` を作り直す
3. `src/` と `index.html` を両方コミットする（`npm run check` で一致を確認できます）

| 直したいもの | ファイル |
| --- | --- |
| 画面の文章（5言語） | `src/js/i18n.js`, `src/js/*-text.js`, `src/js/glossary.js` |
| 色・レイアウト | `src/css/style.css` |
| 画面の部品（HTML） | `src/index.html` |
| 身分・住民・建物のデータ | `src/js/data.js` |
| 街の3D | `src/js/world.js` |
| いつもの視点（南がわの斜め上から見る固定カメラ。角度・距離・場面ごとの寄り方） | `src/js/view.js` の `OUT`（外）`IN`（部屋）。建物のかげの人物を丸く透かすのは `src/js/clay.js` の `seeThrough` |
| 左上のミッション・上の1日の予定・右上のメニュー | `src/js/main.js` の `updateGoal` `updateDay` `menu`、絵は `src/js/hud-icons.js`、言葉は `src/js/extra-text.js` |
| 粘土の質感と色の落ち着き（木・石・布・瓦・土・わら・肌など、材質ごとの強さ） | `src/js/clay.js` の `KINDS`（新しく作った立体にも自動で入る。種類を選ぶときは `clay(材質, 'wood')`） |
| すき間の影・遠くのぼけ・四すみの暗さ | `src/js/clay-post.js`（重いときは自動で切れる） |
| 湯気と煙 | `src/js/steam.js`（室内の場所は `ROOM_STEAM`） |
| 建物の中・食事 | `src/js/interiors.js`, `src/js/meals.js` |
| 人物の見た目と動き | `src/js/character.js` |
| 王女（王族・女の子）の動き・歩く速さ | `src/js/princess.js`（`WALK_CYCLE` が2歩にかかる秒数。問安・読書・食事・就寝・礼は Blender の動作を場面として再生する） |
| 王女の3Dデータ | `src/js/princess-data.js`（Blender から自動で作ったファイル。直接編集しない） |
| 両班男性（両班・男の子）の動き・歩く速さ・表情 | `src/js/yangban-man.js`（`WALK_CYCLE` `RUN_CYCLE` が2歩にかかる秒数。祖先への礼・勉強・詩文・客人・土地・食事・就寝は Blender の動作を場面として再生する） |
| 両班男性の3Dデータ | `src/js/yangban-man-data.js`（Blender から自動で作ったファイル。直接編集しない） |
| 両班男性の仕事の道具（机・お膳・茶器・布団など）の置き場所 | `src/js/man-sets.js`（場所と時間は `src/js/daily.js` の `yangban_m`） |
| 農民（小作人）の動き | `src/js/yangban-man.js` の `buildFarmer` / `poseFarmer` |
| 中人男性（通訳官）の動き・表情・場面・帽子の決まり | `src/js/chungin-man.js`（部屋の中で帽子をぬぐのは `bareIndoors`） |
| 中人男性の3Dデータ | `src/js/chungin-man-data.js`（Blender から自動で作ったファイル。直接編集しない） |
| 中人男性の仕事の道具（机・使節の席・市場の店など）の置き場所 | `src/js/man-sets.js`（場所と時間は `src/js/daily.js` の `jungin_m`、部屋は `src/js/interiors.js` の `interp`） |
| 王（男の子の王族）の動きと寝巻き・布団 | `src/js/king.js`（形と動きのデータは `src/js/king-data.js`。Blender から作るので直接は編集しない） |
| 王の仕事の場所・時間・カメラ | `src/js/daily.js` の `royal_m`（まわりの人の置き場所は `src/js/man-sets.js`） |
| 両班男性と中人男性に共通の仕組み | `src/js/man-model.js` |
| 身分を選ぶ画面での笠の大きさ | `src/js/yangban-man.js` の `HAT_SMALL` |
| 王宮と木 | `src/js/palace.js`（外観・部屋・当たり判定） |
| 王宮の3Dデータ | `src/js/palace-data.js`（Blender から自動で作ったファイル。直接編集しない） |
| 市場（通り・屋台・屋敷の門・当たり判定） | `src/js/market.js`（屋台の場所と売り物の種類、売り手の立つ所は `src/js/data.js` の `MARKET_STALLS`、品物は `src/js/daily.js` の `ITEMS`） |
| 市場の3Dデータ | `src/js/market-data.js`（Blender から自動で作ったファイル。直接編集しない） |
| 体験ミッションとクイズ | `src/js/missions.js`, `src/js/missions-text.js` |
| 1日の予定とお金 | `src/js/daily.js`, `src/js/life-text.js` |
| ゲームの進行と操作 | `src/js/game.js`, `src/js/main.js` |
| 同時参加 | `src/js/multiplayer.js`, `server.js` |

## 使用ライブラリ

`src/lib/` に [three.js](https://threejs.org/) r160（MIT License）を同梱しています。
