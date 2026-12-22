# 劇情與校園回憶

先讀[功能索引](../../docs/architecture/module-index.md)。維持自由探索、可退出的獨立事件與碎片化回憶。

- `characters/named-profiles.js` 存放人物、地點與作息，行走和渲染在 `../actors/`。`events/medical-story.js` 管理事件內容，`memories/encounters.js` 管理觸發和記錄。開場文字在根目錄 `index.html`，日記介面在 `../presentation/ui/ui.js`。
- 保留事件鍵和 `smu:encounters:v2`、`smu:diary:1` 的資料語義。修改時檢查天氣、時段、前置記錄、不同完成順序、重試和載入。未獲要求時不新增劇情或強制任務。
- 從根目錄執行 `node tests/narrative/medical-story.mjs` 和 `node tests/integration/free-roam.mjs`，涉及持久化時重建並執行 `npm run test:offline`。
