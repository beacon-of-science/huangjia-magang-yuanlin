# 事件和回憶

開場文案在 [index.html](../../index.html) 的 `.welcome`。固定人物的地點、背景與作息見 [named-profiles](../../src/narrative/characters/named-profiles.js)，場景內的人物生成與移動見 [named-campus](../../src/actors/npc/named-campus.js)。

[encounters](../../src/narrative/memories/encounters.js) 的 `available` 根據當前時段、天氣、移動模式和既有記錄判斷可用事件。`memories` 讀寫 `smu:encounters:v2`。事件內容與選項由 [medical-story](../../src/narrative/events/medical-story.js) 提供，玩家自行撰寫的日記另由 [UI](../../src/presentation/ui/ui.js) 保存。

維持自由選擇與退出。檢查[事件測試](../../tests/narrative/medical-story.mjs)的不同順序、重試與持久化，再用 `npm run test:offline` 核對日記、照片與活動。
