# 物理系統

先讀[功能索引](../../docs/architecture/module-index.md)。`movement/motion.js` 負責速度與地面，`collision/life.js` 負責掃掠和接觸，`impact/npc-flight.js` 分級，`ragdoll/impact-rig.js` 處理約束。

- 保留速度單位、相對法向速度、分離後才能再次觸發的條件，以及固定步長。兼顧低速接觸、追尾、逆向、高速穿越、倒地和起身。
- 維持 `impact`、`contactImpact`、`npcFlight` 和 `knockdown` 的參數及返回值。視覺修改不調整物理數值或地形。主角、行人、固定 NPC 和交通騎手都要驗證。
- 從根目錄執行 `node tests/physics/impact-physics.mjs`、`node tests/physics/named-flight.mjs`、`node tests/vehicles/vehicle-motion.mjs`。改變步態時加跑 `node tests/actors/avatar-motion.mjs`。
