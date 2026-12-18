# 校園玩法

從[功能索引](../architecture/module-index.md)查找入口。`src/core/main.js` 的 `proximity` 將附近互動交給 UI，活動結束後要恢復行走與視角控制。

| 玩法 | 實作 | 回歸 |
| --- | --- | --- |
| 商品、銀行、背包 | [商品](../../src/gameplay/shopping/commerce-catalog.js)與[錢包](../../src/gameplay/economy/commerce-wallet.js) | [結帳與存檔](../../tests/gameplay/commerce-wallet.mjs) |
| 宿舍、教室與自習 | [宿舍](../../src/gameplay/dormitory/dorm.js)、[教室](../../src/gameplay/study/classroom.js)、[自習](../../src/gameplay/study/study.js) | `npm run test:study`、`npm run test:offline` |
| 運動、社交、攝影 | [運動](../../src/gameplay/sports/)、[社交](../../src/gameplay/social/)、[攝影](../../src/gameplay/photography/) | [自由探索](../../tests/integration/free-roam.mjs)、[相冊](../../tests/gameplay/album.mjs) |

跨活動的完成條件和個人記錄見[事件和回憶](../narrative/README.md)。
