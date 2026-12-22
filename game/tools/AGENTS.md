# 工具與工作區

先讀[依賴檢查](../docs/architecture/dependencies.md)和[建置發布](../docs/architecture/release.md)。所有範例命令以工程目錄 `game/` 為起點。玩家包與 `media/` 在上一層 Git 根目錄。

- `build/` 管理單檔、壓縮、發布和清理，`validation/` 管理檢查與報告，`export/` 匯出場景和影片，`world/` 管理測繪，`blender/` 按題材分類。動畫轉換工具使用 `animation/`。
- 工具搬移時核對 `import.meta.url`、`__file__`、`$PSScriptRoot`、npm、Vite、CI 和測試注入程式。資源引用要核對大小寫、查詢字串、目錄深度和乾淨副本是否具備輸入。
- 遵循根規範的單一工作區要求。生成器執行前確認覆寫目標可恢復，保護外部連結、歷史基準和本地素材。普通建置只產生 `dist/index.html`。正式發布經過離線測試、ZIP 解壓和位元組比較後才替換正式檔。
- 修改檢查器或清理工具時執行 `node --test tests/integration/repo-tools.mjs`、`npm run check:repo` 及清理預覽。保留防連結、越界與覆蓋保護。
