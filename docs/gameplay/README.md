# 校園玩法

從[功能索引](../architecture/module-index.md)查找入口。`src/core/main.js` 的 `proximity` 將附近互動交給 UI，活動結束後要恢復行走與視角控制。

| 玩法 | 實作 | 回歸 |
| --- | --- | --- |
| 商品、銀行、背包 | [商品](../../src/gameplay/shopping/commerce-catalog.js)與[錢包](../../src/gameplay/economy/commerce-wallet.js) | [結帳與存檔](../../tests/gameplay/commerce-wallet.mjs) |
| 宿舍、教室與自習 | [宿舍](../../src/gameplay/dormitory/dorm.js)、[教室](../../src/gameplay/study/classroom.js)、[自習](../../src/gameplay/study/study.js) | `npm run test:study`、`npm run test:offline` |
| 運動、社交、攝影 | [運動](../../src/gameplay/sports/)、[社交](../../src/gameplay/social/)、[攝影](../../src/gameplay/photography/) | [自由探索](../../tests/integration/free-roam.mjs)、[相冊](../../tests/gameplay/album.mjs) |
| 景湖跳水與游泳 | [兩岸與橋墩判定](../../src/physics/movement/lake-entry.js) | [岸線](../../tests/physics/lake-entry.mjs)、[實機](../../tests/integration/jing-lake.mjs) |
| 校園日記中的地標翻牌、花雨節拍與校園拼影 | [小遊戲](../../src/gameplay/social/campus-arcade.js) | [計分、重玩、存檔與觸控](../../tests/gameplay/campus-arcade.mjs) |
| 社團邀約與學生會 | [比賽](../../src/gameplay/sports/club-games.js)、[策劃](../../src/gameplay/social/student-union.js) | [勝負和重賽](../../tests/gameplay/club-games.mjs)、[現場對話](../../tests/integration/semester.mjs) |
| 醫學複習 | [五科題庫](../../src/gameplay/study/medical-cards.js) | [畢老師與錯題複習](../../tests/integration/semester.mjs) |

## 到哪裡碰面

以下為遊戲內時間。開啟人群顯示，步行到對方身邊，按 `E` 或點交談。活動開始前可以婉拒，提前退出不計成績。接下學生會的申請後，仍要找對應負責人赴約。

| 地點 | 人物 | 常見時段 | 可參與的活動 |
| --- | --- | --- | --- |
| 綜合館社團活動室 | 許欣怡 | 12:00 至 15:00 | 學生會策劃、宣傳與後勤 |
| 秋實堂一棟一樓舞房 | 許欣怡 | 15:00 至 21:30 | 雙人合練、街舞挑戰 |
| 綜合館主球場 | 陳宇航 | 14:00 至 16:30 | 半場籃球單挑 |
| 綜合館社團活動室 | 周予安 | 16:00 至 18:00 | 乒乓球擂台 |
| 綜合館羽毛球室 | 梁嘉文 | 18:30 至 21:30 | 羽毛球單打 |
| 田徑場西入口或西直道 | 黃子軒 | 晴天 15:00 至 19:30 | 定向越野 |
| 景湖西階 | 鼓手阿澤 | 天氣合適時 07:00 至 19:00 | 龍舟隊、游泳競速 |
| 秋實堂四棟二樓局解實驗室 | 畢老師 | 全天 | 解剖隨堂問答 |

景湖自由游泳不受比賽、時段或人群密度限制。從東階或西階走向兩艘長艇之間的水道，走過最後一級便會自動游泳。也可在靠水的最後兩級跳下。上岸時靠近開闊岸段或石階，遠離岸邊時可返回原入水處。橋面保留普通跳躍。

跨活動的完成條件和個人記錄見[事件和回憶](../narrative/README.md)。
