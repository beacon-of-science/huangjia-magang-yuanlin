# 南方医科大学顺德校区建筑配色

[配色模块](../../src/world/buildings/building-palette.js)按游戏入口 `siteId` 取值，覆盖 0 至 44。墙面与收边均为无现场阴影的 sRGB 材质目标色。照片缺少标准色卡和统一曝光，数值为估计，无法确定原厂色号。`confirmed` 只确认主要色系，`type-based` 表示同组或局部有实景可参考，`unconfirmed` 表示屋面和墙面均暂用替代值。

## 实景依据

- [校方报道《南方医科大学顺德校区：古朴典雅 景色秀丽》](https://www.smu.edu.cn/info/1142/14864.htm)的[第 3 张航拍](https://www.smu.edu.cn/__local/0/97/05/21D24F4F18EC49D94663BA9FFE9_6697378B_95705.jpg)给出红墙蓝瓦的整体关系。[第 4 张中轴航拍](https://www.smu.edu.cn/__local/D/E8/3B/3944C39CC7500540CDC01A60AB3_696B540F_74271.jpg)的黄色描述对应行政楼醒目的屋面。结合[校区全景](https://www.smu.edu.cn/__local/4/F3/79/ACCF7679742FF9BB000C576CB20_58518D4F_7CE54.jpg?e=.jpg)、[紫荆坛临水照](https://www.smu.edu.cn/__local/E/94/B7/FF14273CE6C8EDEFFBF105DDF27_FA20258A_6B3A2.jpg?e=.jpg)和[升旗现场](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/flag-00.jpeg`），两栋均取金橙瓦、红墙。第 3 张、全景和临水照分别与本地 `local/test-output/residence-14864-A.jpg`、`src/world/map/photos/overview.jpg`、`src/world/map/photos/plaza.jpg` 逐字节一致。
- [四书院入口](https://www.smu.edu.cn/info/1139/25439.htm)可核对[春草](../../src/world/map/photos/chuncao.jpg)、[春风](../../src/world/map/photos/chunfeng.jpg)、[春晖](../../src/world/map/photos/chunhui.jpg)、[春霖](../../../media/reference-chunlin.jpg)的红砖和浅色竖带。宿舍屋面按航拍组团取蓝灰。春风园等长楼两端的人字山墙由屋顶建模处理，照片无法确认每栋的端部细节。
- [学生处生活指南](https://news.smu.edu.cn/info/1014/95716.htm)中的[陶然轩外观](https://news.smu.edu.cn/__local/1/84/43/E5F327D1D99C497851131B0092F_82D92519_E318.jpeg)可确认深色雨棚、红砖与浅色拱框。第二食堂仅按[管委会导览图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)区分位置，沿用陶然轩色系待核。
- [图书馆](../../src/world/map/photos/library.jpg)、[综合馆](../../src/world/map/photos/arena.jpg)、[春华堂](../../src/world/map/photos/spring.jpg)和[秋实堂](../../src/world/map/photos/autumn.jpg)各自参照校方相册。康复楼和医工楼分别参考[康复楼工程页](https://portal.smu.edu.cn/hqbzb/info/1731/16881.htm)与[医工楼工程页](https://portal.smu.edu.cn/hqbzb/info/1731/16811.htm)。[凌云塔与虹桥](../../src/world/map/photos/tower.png)及[公开航拍 01:18 至 01:22](https://www.bilibili.com/video/BV1Sm41197KE/?t=78)中塔檐逆光，暂取深灰。规划图和[宿舍效果图](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`）只辅助辨认类型。

## 取样与校正

下表坐标为原图左上角起算的 `x,y,宽,高`，取方框内各 RGB 通道的中位数。照片读数只用于判断色相和曝光差。以同图浅色竖带判断遮蔽程度，结合多处入口的较亮砖面调整墙色，保留浅色收边与红砖的明度差。玻璃、栏杆、门洞、倒影及金色高光不作墙面底色。

| 原图局部 | 取样框 | 照片读数 | 材质目标 |
| --- | --- | --- | --- |
| 春风园左门砖 | `243,185,48,44` | `#93706A` | `#B77466` |
| 春风园右门砖 | `557,187,33,76` | `#856057` | `#B77466` |
| 春风园浅色竖带 | `219,171,9,70` | `#B5B6B3` | `#E7DFD1` |
| [陶然轩](../../../media/reference-taoran.jpeg)上部蓝灰色区 | `135,34,61,29` | `#435067` | `#41516A` |

## 全校色表

所有组的 `trim` 暂用暖白 `#E7DFD1`，用于浅色柱线、拱边与压顶。下列编号按 [places.js](../../src/world/map/places.js) 的入口顺序排列，与导览图红色编号分开。

| siteId | 建筑或组别 | roof / roofColor | wall | 证据范围 |
| --- | --- | --- | --- | --- |
| 0, 35 | 行政楼、紫荆坛 | terra `#DE9335` | `#B6513C` | 实景确认 |
| 1, 36 | 图书馆、中心楼 | slate `#465872` | `#AB5D50` | 实景确认 |
| 44 | 学术厅 | slate `#465872` | `#AB5D50` | 共用图书馆东翼，独立立面待核 |
| 2, 5, 16, 17, 18, 33 | 春华堂及塔楼 | slate `#465872` | `#BD6045` | 楼群可辨，逐栋推定 |
| 3, 4, 19, 20, 21, 34 | 秋实堂及塔楼 | slate `#465872` | `#B46250` | 楼群可辨，逐栋推定 |
| 6, 39 | 技能培训中心、东区教学楼 | slate `#465872` | `#B46250` | 两项待核，借教学组 |
| 7 | 综合馆 | slate `#465872` | `#C27961` | 主馆实景确认 |
| 8, 9, 11, 12, 29, 31 | 四园及春风园中、南座 | slate `#465872` | `#B77466` | 门砖和组团可辨，三座共用 |
| 13, 26, 27, 28, 30, 32 | 春语园及学生公寓 | slate `#465872` | `#B77466` | 按宿舍组推定 |
| 10, 15, 25 | 倚云居、道康苑、倚水居门诊部 | slate `#465872` | `#B77466` | 两项待核，借住宿组 |
| 14 | 陶然轩 | slate `#41516A` | `#AE6655` | 入口可辨，主屋面推定 |
| 22 | 凌云塔 | slate `#414957` | `#9D4939` | 暗檐可辨，色相推定 |
| 23 | 康复楼 | slate `#465872` | `#B56F62` | 工程图版推定 |
| 24 | 如意坊 | slate `#465872` | `#B46250` | 两项待核，店招另计 |
| 37, 38 | 综合馆西侧楼、泳池附楼 | slate `#465872` | `#C27961` | 两项待核，借综合馆 |
| 40 | 医工楼 | slate `#465872` | `#C37359` | 上层砖色参考工程图版，屋面推定 |
| 41 | 第二食堂 | slate `#41516A` | `#AE6655` | 两项待核，借陶然轩 |
| 42 | 教职工周转房 | flat `#ABA9A2` | `#B77466` | 两项待核，平顶沿用模型主顶板 |
| 43 | 学生宿舍 | slate `#465872` | `#B77466` | 两项待核，借住宿组 |

## 接入

使用 `const p = buildingPalette(siteId)`。`p.roof` 选择材质族，`p.roofColor` 指定主屋面颜色。`terra` 在此仅用于两座金橙瓦屋面。`p.wall` 供主墙或砖纹底色使用，`p.trim` 供浅色饰面使用。已有彩色贴图时改绘底色，避免再用同色乘整张贴图。AO、檐下遮蔽与光照交给渲染阶段，窗玻璃和夜间发光保留独立通道。

`p.confidence`、`p.evidence` 和 `p.uncertainty` 记录依据和局限。遍历 `footprints` 时单独处理 `site === -1` 的连接体。22 为独立塔，44 借用 1 的外壳。运行 `node tests/world/building-colors.mjs` 检查 45 个编号及关键材质。
