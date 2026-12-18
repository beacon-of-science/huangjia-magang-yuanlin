# 人物動畫流程

## 來源與候選

目前男女模板見 [StudentM](../../art/characters/blender/StudentM.blend) 和 [StudentF](../../art/characters/blender/StudentF.blend)。先核對場景比例、綁定姿勢、骨名和衣櫃，再從副本製作候選。保留原始工程、手工修正和[角色製作說明](../characters/Character-build.md)。

Mixamo 的取得、授權、轉換和實測紀錄位置為 `docs/characters/Mixamo.md`。相關工具位於 `tools/animation/`。這兩處由動畫製作流程維護。只以實際取得並驗收的檔案判定接入狀態。

`local/mixamo/` 是本機工作區。`characters/` 與 `animations/` 分開保存原始角色和片段，`previews/` 保存比較畫面，`converted/` 保存轉換候選，`license/` 和 `manifests/` 保存授權記錄與來源、設定、雜湊清單。禁止公開原始 FBX、未加工動畫、下載快取或帳號資料。

## 運行與驗收

1. 從 [hero-toon.glb](../../src/actors/assets/hero-toon.glb) 追到 [avatar-runtime](../../src/actors/avatar/avatar-runtime.js) 的 `prepareAvatar`，核對骨序、權重、材質、動作名稱與循環。明確區分根運動和控制器的世界位移。
2. [主角](../../src/actors/player/people.js)和 [NPC](../../src/actors/animation/npc-motion.js) 共用相容骨架。步長與相位見 [avatar-gait](../../src/actors/animation/avatar-gait.js)，載具接觸見 [avatar-contacts](../../src/actors/rig/avatar-contacts.js)。檢查轉身、上下樓、切換載具與碰撞恢復。
3. 從根目錄執行以下回歸，對照實際模型的片段、骨骼、腳掌漂移、穿插和載具接觸。歷史比較只使用真實舊版。

```sh
node tests/actors/toon-rig.mjs
node tests/actors/avatar-motion.mjs
node tests/actors/crowds.mjs
node tests/vehicles/vehicle-motion.mjs
node tests/physics/impact-physics.mjs
npm run build:offline
node tests/actors/character-delivery.mjs
npm run test:offline
```

換裝另看[服飾檢查](../../tests/actors/garment-fit.mjs)。建置時 [offline-game](../../tools/build/offline-game.mjs) 核對內嵌位元組和來源雜湊，交付依[發布步驟](release.md)進行。
