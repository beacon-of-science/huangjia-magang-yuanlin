# Blender 工程

校園匯出工具與場景匯入工具共用 `../local/exports/campus/`。整理前的三份 GLB 保留在 `../local/exports/2026-12-18/campus/`，如需重現該版，先將整組複製至空的匯入目錄。日常建置無須匯出場景。`../media/index.html` 使用已選定的展示圖與影片，重新渲染後請先在 `../local/renders/campus/` 驗收，再更新 `../media/`。

可用 Blender 5.3.1 開啟 `art/characters/blender/StudentM.blend` 或 `StudentF.blend`。先檢查使用中的骨架、貼圖打包狀態及工作區變更，再決定是否需要編輯。完整檔案分類見[資源表](../architecture/asset-pipeline.md)。

角色生成器為 `tools/blender/characters/avatar.py` 的 `--toon` 模式。執行前備份兩份可編輯工程和 `src/actors/assets/hero-toon.glb`。貼圖重烘另需 Python、NumPy、Pillow 和 SciPy。校園場景的中間匯出位置為 `../local/exports/campus/`，渲染輸出為 `../local/renders/campus/`。日常遊戲建置使用現成資源。詳見[角色說明](../characters/Character-build.md)。
