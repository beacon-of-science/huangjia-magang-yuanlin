# 人物與生命

先讀[功能索引](../../docs/architecture/module-index.md)與[動畫流程](../../docs/architecture/animation-pipeline.md)。

- `player/people.js` 組裝角色，`avatar/avatar-runtime.js` 準備模型和動作，`animation/` 管理步態和姿勢，`rig/` 解算接觸，`wardrobe/` 保存外觀對應。主角和 NPC 共用相容骨架，勿改變骨序、綁定姿勢或舊存檔的 ID 意義。
- 移動距離與速度來自 `physics/movement/`。避免根運動重複位移。檢查停步、轉身、上下樓、車把、腳踏、倒地與恢復。保留鍵鼠和觸控操作。
- `assets/hero-toon.glb` 是正式人物，`avatar-campus.glb` 為歷史資源。換模前讀 [art 規範](../../art/AGENTS.md)，保護本機來源和兩份 Student 工程。
- 從根目錄執行 `node tests/actors/toon-rig.mjs`、`node tests/actors/avatar-motion.mjs`、`node tests/actors/crowds.mjs`。重建後執行 `node tests/actors/character-delivery.mjs`。涉及接觸或碰撞時依 [physics 規範](../physics/AGENTS.md)加測。
