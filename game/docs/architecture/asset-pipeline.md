# 美術與資料資產

美術按題材整理，腳本按工序整理。先讀 [art 規範](../../art/AGENTS.md)與 [tools 規範](../../tools/AGENTS.md)。人物製作另看[動畫流程](animation-pipeline.md)。日常建置直接讀取 `src/` 內資源。

| 類別 | 位置 | 取得方式 |
| --- | --- | --- |
| 遊戲模型 | `src/actors/assets/hero-toon.glb`、`src/actors/assets/felines.glb`、`src/actors/assets/herd.glb`、`src/world/interiors/residence-night.glb` | Git 內的實體 GLB，建置時內嵌。`src/actors/assets/avatar-campus.glb` 供舊版使用。 |
| 校園植被 | [樹冠與灌叢](../../src/world/vegetation/crown-shapes.json)、[地被網格與貼圖](../../src/world/vegetation/ground-plants.json) | 本機來源在 `../local/treeandflower/`，正式頁只內嵌精簡資料。 |
| 材質與照片 | `src/actors/assets/textiles/`、`src/world/map/photos/`、[來源](../../data/manifests/sources.json) | 修改圖檔時同步核對 Vite 資產模式、照片鍵和說明頁。 |
| 可編輯人物 | [StudentM](../../art/characters/blender/StudentM.blend)、[StudentF](../../art/characters/blender/StudentF.blend) | 兩份均包含完整骨架和衣櫃，初始可見模板不同。早期模型見 `art/characters/blender/legacy/`。 |
| 設計圖 | [TOON](../../art/characters/references/TOON.png)、[頭模](../../art/characters/references/01-Face-Sculpt.png)、[控制](../../art/characters/references/02-Head-Modules.png) | 其餘角色、服裝和動作圖位於同一目錄。 |
| 校園與其他可編輯來源 | `art/campus/blender/`、`art/animals/blender/` | 僅本機。正式離線遊戲及日常建置無需載入這些工程。 |
| 測繪輸入 | `data/maps/shunde-osm.json`、`data/maps/master-full.jpg` | 僅本機，分別供 `tools/world/project.mjs` 和 `tools/world/register-plan.py` 使用。生成結果留在 `src/`。 |
| 校方資料 | `data/surveys/`、`data/manifests/field-references.json`、`art/campus/references/field/` | 僅本機。`tools/world/field_refs.py` 收集資料，`tools/world/field-register.mjs` 產生分類和[來源索引](../../data/manifests/campus-references.json)。 |
| 展示與歷史 | `../media/`、`local/renders/`、`../local/archive/`、`../local/exports/` | 版本庫保留正式展示資料。原尺寸渲染、專用影片與場景導出保留在本機。 |

`tools/blender/characters/`、`tools/blender/animals/`、`tools/blender/campus/` 對應各題材來源。匯出入口是 `tools/export/model.mjs`，場景中間檔放在 `../local/exports/campus/`。先備份會被覆寫的檔案，再檢查外部貼圖、相對路徑與模型 SHA-256。`tools/build/offline-game.mjs` 的 `modelPaths` 統一列出正式內嵌模型位置。

地圖資料 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，使用 ODbL 1.0。校方與攝影者的圖片、圖紙及影片各有權利歸屬，來源記錄不代表取得重發授權。新原始資料先存本機。未確認可公開的素材不加入 Git。

角色局部幾何採用 MakeHuman 社群 HM08 的 CC0 資料。動作授權與處理流程見 [Mixamo 說明](../characters/Mixamo.md)。第三方執行庫的授權見離線頁和 ZIP 內的 `LICENSES.txt`。倉庫未指定統一開源授權。

## 校園植被

本機素材來自 Quaternius 的 Stylized Nature MegaKit 和 Poly Haven 的 `island_tree_01`、`jacaranda_tree`，均按隨附的 CC0 1.0 說明使用。四款樹冠及灌木取自 glTF 葉片空間分布，樹幹、枝條、花量與栽植位置依校園景觀調整。樹形僅作美術參考。地被保留原始草、花、蕨類和闊葉植物的網格和 UV，與花瓣變體共用精簡貼圖。

從工程根目錄執行 `node tools/world/tree-crowns.mjs --check` 和 `node tools/world/ground-plants.mjs --check` 比對本機來源與輸出。要重建時移除 `--check`，再執行 `node tests/world/garden-art.mjs`、`node tests/world/ground-plants.mjs` 和 `node tests/world/groundcover.mjs`。一般遊戲建置無需原始素材。

現有必要資源以一般 Git 保存，無需額外 LFS 下載步驟。大型可編輯工程若需協作，可在確認授權、配額和團隊環境後評估 Git LFS。歷史玩家包可評估以版本標籤搭配 GitHub Releases 發布，保留現有兩個下載路徑。本次不改寫歷史。
