# 工程概覽

`index.html` 載入 `src/main.js`。遊戲啟動時準備角色與場景，建立輸入、存檔、攝影機和 UI，再進入逐幀更新。地理資料與運行資源保留原相對位置，避免影響離線內嵌、測試探針和生成器。

| 責任 | 主要模組 | 驗證 |
| --- | --- | --- |
| 地形、建築與室內 | `layout.js`、`official-plan.js`、`architecture.js`、`interior.js` | `tests/geography.mjs`、`tests/offline-explorer.mjs` |
| 人物和人流 | `people.js`、`avatar-runtime.js`、`crowds.js`、`named-campus.js` | `tests/toon-rig.mjs`、`tests/named-flight.mjs` |
| 碰撞和交通 | `life.js`、`npc-flight.js`、`impact-rig.js`、`traffic.js`、`rides.js` | `tests/impact-physics.mjs`、`tests/vehicle-motion.mjs` |
| 介面與活動 | `ui.js`、`encounters.js`、`medical-story.js`、`commerce-rooms.js` | `npm test`、`tests/npc-offline.mjs` |

## 分階段整理

先查閱[靜態依賴](dependencies.json)。清單列出字面量匯入、相對 URL 和資產模式，動態名稱與測試注入仍需人工核對。後續先處理單一用途、只讀的工具與資料，再按功能整理 UI 或活動。地圖、建築、角色、交通及物理保留原位，待呼叫端和測試覆蓋清楚後逐批搬移，每批都重建並驗證資產與關鍵互動。

資料夾分工參考 [Sketchbook](https://github.com/swift502/Sketchbook) 的程式與工具分離、[folio-2019](https://github.com/brunosimon/folio-2019) 的來源素材與執行資源分工、[Phaser Vite 範本](https://github.com/phaserjs/template-vite) 的開發入口與建置配置。遊戲繼續沿用現有 Three.js 和 Vite 流程。
