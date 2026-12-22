# 可編輯來源

先讀[資源表](../docs/architecture/asset-pipeline.md)與[動畫流程](../docs/architecture/animation-pipeline.md)。

- `characters/blender/` 保留 StudentM、StudentF 和歷史來源，設計圖放 `characters/references/`。`campus/blender/`、`campus/references/` 及 `animals/blender/` 保留本地忽略狀態。
- 先確認工程、貼圖和 GLB 可由 Git 或已驗證的基準恢復。搬移前核對外部引用、圖片打包、連結庫及 SHA-256。避免生成器覆寫手工修正，建置遊戲無須啟動 Blender。
- 原始 Mixamo 資料只放 `../local/mixamo/`。授權未明的素材、個人資料、下載快取不進版本庫或 ZIP。動畫候選先在本地檢查尺寸、骨序、權重、材質、接地和動作，再按角色回歸驗收。
