# Blender 工程

可用 Blender 5.3.1 開啟 `art/blender/characters/StudentM.blend` 或 `StudentF.blend`。先檢查使用中的骨架、貼圖打包狀態及工作區變更，再決定是否需要編輯。完整檔案分類見[資源表](../architecture/assets.md)。

角色生成器為 `tools/avatar.py` 的 `--toon` 模式。執行前備份兩份可編輯工程和 `src/hero-toon.glb`。貼圖重烘另需 Python、NumPy、Pillow 和 SciPy。校園場景的中間匯出位置為 `local/exports/campus/`，渲染輸出為 `local/renders/campus/`。日常遊戲建置使用現成資源。詳見[角色說明](../characters/Character-build.md)。
