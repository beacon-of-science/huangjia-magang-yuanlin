# 校園世界

遵守[根規範](../../../AGENTS.md)與[功能索引](../../docs/architecture/module-index.md)。考證先看[校園記錄](../../docs/campus/Campus-evidence.md)。

- `map/layout.js` 和 `map/official-plan.js` 定義可行走區、座標和配準。區分導覽編號、入口 ID 與地標鍵，保留建築門向、道路、水位、橋面及無障礙通路。
- 外觀、室內、道路、植被與水岸分別改 `buildings/`、`interiors/`、`roads/`、`vegetation/`、`water/`。調整外觀時勿改動碰撞輪廓和出入口。
- `map/campus.json`、`map/plan.json`、`buildings/chunfeng-ao.json` 是已驗收資料。目錄搬移不重算測繪或烘焙。原始調查資料與未授權參考圖保留在本機。
- 從根目錄執行 `node tests/world/geography.mjs` 和相關專項測試。涉及實際通行、進出建築或樓梯時另跑 `npm run test:offline`。
