# 工程概覽

倉庫根目錄的 `MGCollege.html` 和 `MGCollege.zip` 是玩家下載檔，`media/` 保存宣傳片與截圖。開發工程在 `game/`，下文的相對路徑與命令從該目錄開始。初次使用請看[開發環境](../guides/development.md)。

[開發入口](../../index.html)載入[主循環](../../src/core/main.js)。`boot()` 建立 Three.js 場景和渲染器，準備交通、建築、主角和動物，再連接輸入、存檔、攝影機和 UI。`frame()` 逐幀更新模擬與畫面。遊戲保留按地點雜湊開啟和直接離線遊玩的入口。

從[功能索引](module-index.md)定位八個功能模組及 `shared`，用[依賴表](dependencies.md)追查呼叫端。製作資源見[資源流程](asset-pipeline.md)與[動畫流程](animation-pipeline.md)。開發、驗收和玩家包依[發布步驟](release.md)操作。

| 責任 | 主要模組 | 驗證 |
| --- | --- | --- |
| 地形、建築與室內 | `layout.js`、`official-plan.js`、`architecture.js`、`interior.js` | `tests/world/geography.mjs`、`tests/integration/offline-explorer.mjs` |
| 人物和人流 | `people.js`、`avatar-runtime.js`、`crowds.js`、`named-campus.js` | `tests/actors/toon-rig.mjs`、`tests/physics/named-flight.mjs` |
| 碰撞和交通 | `life.js`、`npc-flight.js`、`impact-rig.js`、`traffic.js`、`rides.js` | `tests/physics/impact-physics.mjs`、`tests/vehicles/vehicle-motion.mjs` |
| 介面與活動 | `ui.js`、`encounters.js`、`medical-story.js`、`commerce-rooms.js` | `npm test`、`tests/actors/npc-offline.mjs` |

## 來源與驗收

`art/` 保存可編輯來源，`data/` 保存地圖與考證，`src/` 只取用執行期需要的資料。`tools/` 按製作工序分類，`tests/` 按功能分類，跨模組和離線測試在 `tests/integration/`。`../media/` 保留正式展示。建置只需已導出的模型，不必重建場景。

資料夾分工參考 [Sketchbook](https://github.com/swift502/Sketchbook) 的程式與工具分離、[folio-2019](https://github.com/brunosimon/folio-2019) 的來源素材與執行資源分工、[Phaser Vite 範本](https://github.com/phaserjs/template-vite) 的開發入口與建置配置。遊戲繼續沿用現有 Three.js 和 Vite 流程。
