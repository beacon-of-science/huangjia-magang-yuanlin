# 美術與資料資產

| 類別 | 位置 | 取得方式 |
| --- | --- | --- |
| 遊戲模型 | `src/hero-toon.glb`、`src/felines.glb`、`src/herd.glb`、`src/residence-night.glb` | Git 內的實體 GLB，建置時內嵌。`src/avatar-campus.glb` 供舊版使用。 |
| 材質與照片 | `src/textiles/`、`src/photos/`、[來源](../../sources.json) | 保留執行路徑。 |
| 可編輯人物 | [StudentM](../../art/blender/characters/StudentM.blend)、[StudentF](../../art/blender/characters/StudentF.blend) | 兩份均包含完整骨架和衣櫃，初始可見模板不同。早期模型見 `art/blender/characters/legacy/`。 |
| 設計圖 | [TOON](../../art/references/characters/TOON.png)、[頭模](../../art/references/characters/01-Face-Sculpt.png)、[控制](../../art/references/characters/02-Head-Modules.png) | 其餘角色、服裝和動作圖位於同一目錄。 |
| 校園與其他可編輯來源 | `art/blender/campus/`、`art/blender/animals/` | 僅本機。正式離線遊戲及日常建置無需載入這些工程。 |
| 測繪輸入 | `data/maps/shunde-osm.json`、`data/maps/master-full.jpg` | 僅本機，分別供 `tools/project.mjs` 和 `tools/register-plan.py` 使用。生成結果留在 `src/`。 |
| 校方資料 | `data/surveys/`、`data/manifests/field-references.json`、`art/references/campus/field/` | 僅本機。`tools/field_refs.py` 收集資料，`tools/field-register.mjs` 產生分類和[來源索引](../../data/manifests/campus-references.json)。 |
| 展示與歷史 | `media/`、`local/renders/`、`local/archive/`、`local/exports/` | 版本庫保留正式展示資料。原尺寸渲染、專用影片與場景導出保留在本機。 |

地圖資料 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，使用 ODbL 1.0。校方與攝影者的圖片、圖紙及影片各有權利歸屬，來源記錄不代表取得重發授權。新原始資料先存本機。未確認可公開的素材不加入 Git。

現有必要資源以一般 Git 保存，無需額外 LFS 下載步驟。大型可編輯工程若需協作，可在確認授權、配額和團隊環境後評估 Git LFS。歷史玩家包可評估以版本標籤搭配 GitHub Releases 發布，保留現有兩個下載路徑。本次不改寫歷史。
