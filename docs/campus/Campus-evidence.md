# 顺德校区建筑定位与实景依据

十处实景建模（本機 `docs/campus/Reconstruction-evidence.md`） · [取景对照](../../media/campus.html) · [北大门](../../Shunde-Explorer.html#north) · [塔前广场](../../Shunde-Explorer.html#lingyun) · Blender（本機 `art/campus/blender/Shunde-Campus.blend`）

## 塔、广场与医务室

塔心按[校方总平面规划图](https://portal.smu.edu.cn/hqbzb/info/1721/16181.htm)的内八角形中心估算（原图像素 4259、3776），与原始地图中塔的点位相差 4.7 米。文化广场沿用地图标点 11456207124，门诊部轮廓 1347453885 按总图校准。按模型平面直线距离，塔心至广场标点 45.5 米，广场标点至门诊部推定门口 77.8 米，塔心至门口 122.2 米。从塔前平台经广场、珠江大道过街处至门诊的步道水平长度为 115.1 米。门诊入口、路口位置和广场形状仍待实测。详见[双图对照](../../Shunde-Explorer.html#marked)和[实拍记录](Tower-evidence.md)。

[首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[塔前文化广场](https://news.smu.edu.cn/info/1014/24886.htm)、[倚水居一楼](https://m.sohu.com/a/917093177_121124526/)。另见 [plan-01](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/plan-01.jpg`） 和 [designland-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/designland-06.jpg`）。后者是塔的设计效果图，医务室的一楼位置来自新生指南，缺少能核实外墙招牌的正面照片。

## 北门、旗台、运动场

- 北大门使用地图轮廓 1580039819、校方正面照、中拱和侧门的像素比例，以及工作区视频 BV1Sm41197KE 第 218 秒。[北大门](https://www.smu.edu.cn/info/1033/1043.htm)、[顺德新园记](https://portal.smu.edu.cn/nydw/info/1012/1015.htm)。照壁正面校名和侧画取自场景 02，背面碑文采用校方图版。照壁距离、瓦件和柱础尺寸尚待测量。另见 [design-12](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-12.jpg`）、[project-11](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/project-11.jpg`）。
- 行政楼前广场结合中轴、场景 03 和 10、DJI_0846 及[升旗仪式](https://news.smu.edu.cn/info/1012/132966.htm)估算。旗台位于广场靠教学区一端，清辉路在广场两侧接入。旗杆、旗面尺寸和台阶层数是模型参数。参考 [flag-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/flag-00.jpeg`）。
- 运动场依球场 1580045776 的中心和朝向，配合[校运会](https://www.smu.edu.cn/info/1139/56699.htm)。栏杆依用户现场描述补入。八道跑道、栏高、杆距和八个开口是可通行的近似设计。参考 [track-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/track-00.png`）。

## 入口方向与楼间距

以下按游戏入口编号排列，与校图红色编号分开。朝向是从门内朝外看，以模型正北为 0°，向东顺时针增加。角度、小数位和楼间距均来自模型，便于复算。照片不能证实的部分仍需到现场核查。北门中心至照壁中心约 58.4 米，沿入校方向先过珠江大道。详见[校图记录](Guide-evidence.md)、[建筑配色](Building-colors.md)与[宿舍门位](Residence-evidence.md)。

外框按东西、南北方向量取，斜楼的外框会大于楼体本身。最近间距采用 43 组楼体平面轮廓间的最短距离，计入内院边界，排除连廊、独立门楼、屋檐、台阶与道路。共墙或相交记为零。春草、春风、春霖和春晖列园门方向，尺寸仍按所配楼体计算。

综合馆与西侧楼在总图上沿一段折线相接。两条描边只隔约两个图像像素，表中的极小间距不能用于判定墙体间是否有通道。康复楼、医工楼的斜向墙长另见[分区记录](Faculty-evidence.md)。

| 编号 | 建筑 | 朝向 | 门位依据 | 外框（米） | 最近楼体与间距（米） | 主色依据 |
| ---: | --- | --- | --- | --- | --- | --- |
| 0 | 行政楼 | 北 359.8° | 门位推定 | 124.2 × 22.3 | 紫荆坛 19.9 | 色系可辨 |
| 1 | 图书馆 | 北 359.8° | 门位推定 | 103.6 × 68.7 | 图书馆中心楼 5.3 | 色系可辨 |
| 2 | 春华堂一栋 | 北 0.5° | 门位推定 | 49.5 × 22.5 | 春华堂塔楼 11.2 | 局部或同类推定 |
| 3 | 秋实堂一栋 | 东 90.8° | 门位推定 | 66.2 × 24.9 | 秋实堂塔楼 11.6 | 局部或同类推定 |
| 4 | 秋实堂二栋 | 西 269.8° | 门位推定 | 48.6 × 23.2 | 秋实堂三栋 16.2 | 局部或同类推定 |
| 5 | 春华堂二栋 | 南 179.8° | 门位推定 | 57.0 × 24.1 | 春华堂三栋 11.1 | 局部或同类推定 |
| 6 | 教室及教学技能培训中心 | 北 0.0° | 门位推定 | 167.7 × 177.2 | 医工楼 49.2 | 待核 |
| 7 | 综合馆 | 东 89.7° | 门位推定 | 72.9 × 62.4 | 综合馆西侧楼 0.2 | 色系可辨 |
| 8 | 春草园 | 东 89.7° | 玩家标点与楼间门廊 | 64.6 × 23.4 | 学生公寓 A 31.0 | 局部或同类推定 |
| 9 | 春风园北座 | 西 269.7° | 玩家标点与楼间门廊 | 64.6 × 23.4 | 学生公寓 A 16.8 | 局部或同类推定 |
| 10 | 倚云居 | 北 0.1° | 门位推定 | 54.9 × 23.4 | 第二食堂 13.1 | 待核 |
| 11 | 春霖园 | 东 89.7° | 玩家标点与楼间门廊 | 50.3 × 23.3 | 学生公寓 C 29.9 | 局部或同类推定 |
| 12 | 春晖园 | 东 89.7° | 总图楼间入口推定 | 50.3 × 23.3 | 学生公寓 E 29.9 | 局部或同类推定 |
| 13 | 春语园 | 北 359.6° | 门位推定 | 75.5 × 34.4 | 学生公寓 G 12.8 | 局部或同类推定 |
| 14 | 陶然轩 | 南 179.8° | 玩家指认 | 78.9 × 68.3 | 如意坊 9.9 | 局部或同类推定 |
| 15 | 道康苑 | 西 287.4° | 按玩家更正朝珠江大道，具体开间推定 | 71.4 × 58.2 | 东区教学楼 15.5 | 待核 |
| 16 | 春华堂三栋 | 北 0.1° | 门位推定 | 41.8 × 23.4 | 春华堂二栋 11.1 | 局部或同类推定 |
| 17 | 春华堂四栋 | 西 269.3° | 门位推定 | 49.6 × 21.7 | 春华堂五栋 20.1 | 局部或同类推定 |
| 18 | 春华堂五栋 | 东 89.8° | 门位推定 | 49.5 × 21.9 | 春华堂一栋 19.7 | 局部或同类推定 |
| 19 | 秋实堂三栋 | 东 89.9° | 门位推定 | 58.0 × 22.6 | 秋实堂二栋 16.2 | 局部或同类推定 |
| 20 | 秋实堂四栋 | 东 90.5° | 门位推定 | 47.1 × 22.0 | 秋实堂五栋 10.3 | 局部或同类推定 |
| 21 | 秋实堂五栋 | 西 270.7° | 门位推定 | 57.4 × 23.8 | 秋实堂四栋 10.3 | 局部或同类推定 |
| 22 | 凌云塔 | 西南 211.0° | 朝文化广场 | 塔身另建 | 不单列 | 局部或同类推定 |
| 23 | 康复楼 | 西 287.4° | 按玩家更正朝珠江大道，具体开间推定 | 95.3 × 95.2 | 东区教学楼 25.7 | 局部或同类推定 |
| 24 | 如意坊 | 南 179.8° | 门位推定 | 85.1 × 47.1 | 陶然轩 9.9 | 待核 |
| 25 | 倚水居门诊部 | 北 0.6° | 门位推定 | 35.8 × 24.6 | 第二食堂 36.4 | 待核 |
| 26 | 学生公寓 A | 北 359.8° | 门位推定 | 50.3 × 23.3 | 春风园北座 16.8 | 局部或同类推定 |
| 27 | 学生公寓 B | 北 359.8° | 门位推定 | 64.6 × 23.4 | 春霖园 30.5 | 局部或同类推定 |
| 28 | 学生公寓 C | 北 359.8° | 门位推定 | 50.3 × 23.3 | 春霖园 29.9 | 局部或同类推定 |
| 29 | 春风园中座 | 北 359.8° | 门位推定 | 64.6 × 23.4 | 春风园南座 30.3 | 局部或同类推定 |
| 30 | 学生公寓 E | 北 359.8° | 门位推定 | 50.3 × 23.3 | 如意坊 10.6 | 局部或同类推定 |
| 31 | 春风园南座 | 北 359.8° | 门位推定 | 50.1 × 23.3 | 春风园中座 30.3 | 局部或同类推定 |
| 32 | 学生公寓 G | 北 0.4° | 门位推定 | 77.5 × 36.1 | 春语园 12.8 | 局部或同类推定 |
| 33 | 春华堂塔楼 | 北 359.8° | 门位推定 | 12.0 × 12.1 | 春华堂一栋 11.2 | 局部或同类推定 |
| 34 | 秋实堂塔楼 | 北 359.8° | 门位推定 | 10.4 × 10.2 | 秋实堂一栋 11.6 | 局部或同类推定 |
| 35 | 紫荆坛 | 南 179.7° | 总图南阶及实景侧阶 | 21.7 × 21.7 | 行政楼 19.9 | 色系可辨 |
| 36 | 图书馆中心楼 | 北 359.8° | 门位推定 | 41.3 × 20.3 | 图书馆 5.3 | 色系可辨 |
| 37 | 综合馆西侧楼 | 南 179.8° | 门位推定 | 30.5 × 59.1 | 综合馆 0.2 | 待核 |
| 38 | 泳池附楼 | 北 0.4° | 门位推定 | 60.6 × 97.8 | 综合馆西侧楼 38.0 | 待核 |
| 39 | 东区教学楼 | 西 287.4° | 按玩家更正朝珠江大道，具体开间推定 | 62.7 × 31.4 | 道康苑 15.5 | 待核 |
| 40 | 医工楼 | 西 287.8° | 按玩家更正朝珠江大道，具体开间推定 | 71.8 × 104.2 | 教室及教学技能培训中心 49.2 | 局部或同类推定 |
| 41 | 第二食堂 | 北 0.0° | 轮廓及门位估算 | 41.0 × 24.0 | 倚云居 13.1 | 待核 |
| 42 | 教职工周转房 | 北 0.0° | 轮廓及门位估算 | 75.0 × 25.0 | 学生宿舍 165.8 | 待核 |
| 43 | 学生宿舍 | 北 0.0° | 轮廓及门位估算 | 54.0 × 24.0 | 学生公寓 G 17.5 | 待核 |
| 44 | 学术厅 | 北 0.0° | 东翼推定 | 共用图书馆 | 不单列 | 局部或同类推定 |

## 逐栋清单

以下 52 组包括 39 组已有楼体、9 组连接体和 4 组估算轮廓（医工楼、第二食堂、教职工周转房、学生宿舍）。学术厅暂与图书馆东翼共用轮廓。门楼与凌云塔另列于上方。最长边是轮廓一段直线边的投影长度。工程表可确认建筑类别，部分层数仅能对应到楼群。design 为设计方案，project 为工程页配图，均不可直接认定为当前实景。校图 43 个编号见[导览图核对](Guide-evidence.md)。

| 游戏配对 | OSM 轮廓 | 最长边（米） | 层数 | 依据 | 仍待核实 |
| --- | --- | ---: | --- | --- | --- |
| 行政楼 | [1234356433](https://www.openstreetmap.org/way/1234356433) | 29.2 | 5（类型或地图） | [总图](../../src/world/map/plan.json)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[升旗仪式](https://news.smu.edu.cn/info/1012/132966.htm)、[学生处校园游记](https://portal.smu.edu.cn/xsc/info/1002/1689.htm)、[design-01](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-01.jpg`） | 升旗台坐标、阶数及窗格 |
| 图书馆 | [22070478](https://www.openstreetmap.org/relation/22070478) | 96.0 | 7（类型或地图） | [总图](../../src/world/map/plan.json)、[图书馆](https://www.smu.edu.cn/info/1033/1033.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[图书馆资源与服务导览（第 69 至 71 页）](https://fxxjy.smu.edu.cn/userfiles/files/2022/2d02b2de41974e2.pdf#page=69)、[design-02](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-02.jpg`） | 拱高、台阶数及楼层布局未实测 |
| 春华堂一栋 | [1347352446](https://www.openstreetmap.org/way/1347352446) | 48.9 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[春华堂](https://www.smu.edu.cn/info/1033/1041.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[design-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-00.jpg`） | 楼群实景，逐栋门窗未核实 |
| 秋实堂一栋 | [1580039809](https://www.openstreetmap.org/way/1580039809) | 65.8 | 7（类型或地图） | [总图](../../src/world/map/plan.json)、[秋实堂](https://www.smu.edu.cn/info/1033/1031.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 按分布图配对，窗列和入口估计 |
| 秋实堂二栋 | [1580039807](https://www.openstreetmap.org/way/1580039807) | 48.5 | 7（类型或地图） | [总图](../../src/world/map/plan.json)、[秋实堂](https://www.smu.edu.cn/info/1033/1031.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 按分布图配对，窗列和入口估计 |
| 春华堂二栋 | [1347352454](https://www.openstreetmap.org/way/1347352454) | 56.2 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[春华堂](https://www.smu.edu.cn/info/1033/1041.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[design-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-00.jpg`） | 原图层重复标第四栋，暂配二栋 |
| 教室及教学技能培训中心 | [1234356431](https://www.openstreetmap.org/way/1234356431) | 162.1 | 4（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-10](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-10.jpg`） | 导览图 03 配对，原公开地图名称为学术会议中心，立面待核 |
| 综合馆 | [1234356429](https://www.openstreetmap.org/way/1234356429) | 41.7 | 3（类型或地图） | [总图](../../src/world/map/plan.json)、[综合馆](https://www.smu.edu.cn/info/1033/1027.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 总图东侧凹口与场馆前道路推定入口，屋架细节待核 |
| 春草园 | [1347205831](https://www.openstreetmap.org/way/1347205831) | 64.5 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 书院园区配对，未确定实际楼号 |
| 春风园北座 | [1347352441](https://www.openstreetmap.org/way/1347352441) | 64.5 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[宿舍家具标注图](https://news.smu.edu.cn/__local/8/D5/A0/284BA30391DE0A976FEB5E1F849_9EC2BBCB_8965.jpeg)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 北中南为方位标示，同一张入口照片无法证实三座门面 |
| 倚云居 | [1347453886](https://www.openstreetmap.org/way/1347453886) | 54.7 | 8（类型或地图） | [总图](../../src/world/map/plan.json)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[design-08](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-08.jpg`） | 教工宿舍类型对照，阳台开间待核 |
| 春霖园 | [1347352438](https://www.openstreetmap.org/way/1347352438) | 50.2 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 据玩家反馈将东门设于两栋之间，楼栋配对和门楼尺度待核 |
| 春晖园 | [1347352440](https://www.openstreetmap.org/way/1347352440) | 50.2 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 书院园区配对，未确定实际楼号 |
| 春语园 | [1347205841](https://www.openstreetmap.org/way/1347205841) | 75.3 | 7（类型或地图） | [南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 地图楼名，逐窗外观待核 |
| 陶然轩 | [1234356435](https://www.openstreetmap.org/way/1234356435) | 59.7 | 3（类型或地图） | [总图](../../src/world/map/plan.json)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-05](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-05.jpg`） | 据玩家反馈将大门设于南立面，门廊尺度待核 |
| 道康苑 | [1580069563](https://www.openstreetmap.org/way/1580069563) | 62.0 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 地图楼名，逐窗外观待核 |
| 春华堂三栋 | [1347352453](https://www.openstreetmap.org/way/1347352453) | 41.7 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[春华堂](https://www.smu.edu.cn/info/1033/1041.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[design-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-00.jpg`） | 楼群实景，逐栋门窗未核实 |
| 春华堂四栋 | [1347352450](https://www.openstreetmap.org/way/1347352450) | 49.4 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[春华堂](https://www.smu.edu.cn/info/1033/1041.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[design-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-00.jpg`） | 楼群实景，逐栋门窗未核实 |
| 春华堂五栋 | [1347352448](https://www.openstreetmap.org/way/1347352448) | 49.5 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[春华堂](https://www.smu.edu.cn/info/1033/1041.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[design-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-00.jpg`） | 楼群实景，逐栋门窗未核实 |
| 秋实堂三栋 | [1580039808](https://www.openstreetmap.org/way/1580039808) | 57.9 | 7（类型或地图） | [总图](../../src/world/map/plan.json)、[秋实堂](https://www.smu.edu.cn/info/1033/1031.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 按分布图配对，窗列和入口估计 |
| 秋实堂四栋 | [1580039811](https://www.openstreetmap.org/way/1580039811) | 46.9 | 7（类型或地图） | [总图](../../src/world/map/plan.json)、[秋实堂](https://www.smu.edu.cn/info/1033/1031.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 按分布图配对，窗列和入口估计 |
| 秋实堂五栋 | [1580039810](https://www.openstreetmap.org/way/1580039810) | 56.7 | 7（类型或地图） | [总图](../../src/world/map/plan.json)、[秋实堂](https://www.smu.edu.cn/info/1033/1031.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 按分布图配对，窗列和入口估计 |
| 康复楼 | [22070477](https://www.openstreetmap.org/relation/22070477) | 76.3 | 5（推估） | [总图](../../src/world/map/plan.json)、[康复楼图版](https://portal.smu.edu.cn/__local/7/D9/DD/D671CBD5E102229766476D8BC90_187E0D09_1AF0B.jpg)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 门廊、竖窗及塔楼高度按图估计 |
| 如意坊 | [1347205996](https://www.openstreetmap.org/way/1347205996) | 60.8 | 3（地图） | [总图](../../src/world/map/plan.json)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 南侧沿街开门，入口和便利店开间为推估 |
| 倚水居门诊部 | [1347453885](https://www.openstreetmap.org/way/1347453885) | 35.5 | 4（推估） | [总图](../../src/world/map/plan.json)、[首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[倚水居一楼](https://m.sohu.com/a/917093177_121124526/) | 确认一楼用途，招牌、入口、楼高和后立面待核 |
| 学生公寓 A | [1347352436](https://www.openstreetmap.org/way/1347352436) | 50.2 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 仅有公寓类型和轮廓，字母代号为游戏暂称 |
| 学生公寓 B | [1347352437](https://www.openstreetmap.org/way/1347352437) | 64.5 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 仅有公寓类型和轮廓，字母代号为游戏暂称 |
| 学生公寓 C | [1347352439](https://www.openstreetmap.org/way/1347352439) | 50.2 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 仅有公寓类型和轮廓，字母代号为游戏暂称 |
| 春风园中座 | [1347352442](https://www.openstreetmap.org/way/1347352442) | 64.5 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[宿舍家具标注图](https://news.smu.edu.cn/__local/8/D5/A0/284BA30391DE0A976FEB5E1F849_9EC2BBCB_8965.jpeg)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 北中南为方位标示，同一张入口照片无法证实三座门面 |
| 学生公寓 E | [1347352443](https://www.openstreetmap.org/way/1347352443) | 50.2 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 仅有公寓类型和轮廓，字母代号为游戏暂称 |
| 春风园南座 | [1347352444](https://www.openstreetmap.org/way/1347352444) | 50.0 | 6（类型或地图） | [总图](../../src/world/map/plan.json)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[宿舍家具标注图](https://news.smu.edu.cn/__local/8/D5/A0/284BA30391DE0A976FEB5E1F849_9EC2BBCB_8965.jpeg)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 北中南为方位标示，同一张入口照片无法证实三座门面 |
| 学生公寓 G | [1347352445](https://www.openstreetmap.org/way/1347352445) | 77.3 | 6（类型或地图） | [首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[design-06](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-06.jpg`） | 仅有公寓类型和轮廓，字母代号为游戏暂称 |
| 春华堂塔楼 | [1347352451](https://www.openstreetmap.org/way/1347352451) | 12.0 | 4（推估） | [总图](../../src/world/map/plan.json)、[春华堂](https://www.smu.edu.cn/info/1033/1041.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[南医生活指南](https://news.smu.edu.cn/info/1014/95716.htm)、[design-00](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-00.jpg`） | 楼群实景，逐栋门窗未核实 |
| 秋实堂塔楼 | [1580039812](https://www.openstreetmap.org/way/1580039812) | 10.4 | 4（推估） | [总图](../../src/world/map/plan.json)、[秋实堂](https://www.smu.edu.cn/info/1033/1031.htm)、[四书院与楼栋示意图](https://www.smu.edu.cn/info/1139/25439.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 按分布图配对，窗列和入口估计 |
| 紫荆坛 | [1580039823](https://www.openstreetmap.org/way/1580039823) | 0.9 | 4（推估） | [总图](../../src/world/map/plan.json)、[紫荆坛](https://www.smu.edu.cn/info/1033/1036.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 总图两段台阶和圆台定位，级数、栏杆分段与高程推估 |
| 图书馆中心楼 | [1580069533](https://www.openstreetmap.org/way/1580069533) | 35.7 | 7（类型或地图） | [总图](../../src/world/map/plan.json)、[图书馆](https://www.smu.edu.cn/info/1033/1033.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm)、[图书馆资源与服务导览（第 69 至 71 页）](https://fxxjy.smu.edu.cn/userfiles/files/2022/2d02b2de41974e2.pdf#page=69)、[design-02](../../data/manifests/campus-references.json)（本機 `art/campus/references/field/design-02.jpg`） | 拱高、台阶数及楼层布局未实测 |
| 综合馆西侧楼 | [1580069559](https://www.openstreetmap.org/way/1580069559) | 42.6 | 4（推估） | [总图](../../src/world/map/plan.json)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 地图有轮廓，独立楼名及楼高未核实 |
| 泳池附楼 | [1580069560](https://www.openstreetmap.org/way/1580069560) | 59.4 | 4（推估） | [校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[首期工程表与竣工图](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 地图有轮廓，独立楼名及楼高未核实 |
| 东区教学楼 | [1580069561](https://www.openstreetmap.org/way/1580069561) | 61.5 | 4（推估） | [总图](../../src/world/map/plan.json)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)、[首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm) | 用地轮廓，当前各楼层用途待核 |
| 医工楼 | 独立估算 | 95.0 | 6（推估） | [医工楼图版](https://portal.smu.edu.cn/__local/E/4C/CC/2C8CC9320D2C6020FCB445B72FC_EB169061_57852.png)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 独立估算轮廓，坐标、中庭、立面尺寸待核 |
| 第二食堂 | 独立估算 | 41.0 | 2（推估） | [校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 导览图 21，位置、尺度与层数为估算 |
| 教职工周转房 | 独立估算 | 61.0 | 7（推估） | [校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 导览图 36，位置、尺度与层数为估算 |
| 学生宿舍 | 独立估算 | 40.0 | 7（推估） | [校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 导览图 34，位置、楼栋数量、尺度与层数为估算 |
| 春华堂连接体 | [1347352447](https://www.openstreetmap.org/way/1347352447) | 26.6 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 春华堂连接体 | [1347352449](https://www.openstreetmap.org/way/1347352449) | 15.0 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 春华堂连接体 | [1347352452](https://www.openstreetmap.org/way/1347352452) | 18.6 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 春华堂连接体 | [1347352455](https://www.openstreetmap.org/way/1347352455) | 51.6 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 秋实堂连接体 | [1580039813](https://www.openstreetmap.org/way/1580039813) | 12.4 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 秋实堂连接体 | [1580039814](https://www.openstreetmap.org/way/1580039814) | 28.7 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 秋实堂连接体 | [1580039815](https://www.openstreetmap.org/way/1580039815) | 42.1 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 行政楼至紫荆坛连接体 | [1580039824](https://www.openstreetmap.org/way/1580039824) | 20.4 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |
| 东区连接体 | [1580069562](https://www.openstreetmap.org/way/1580069562) | 10.6 | 2（推估） | [首期规划](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm)、[校方平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm) | 轮廓可定位，架空高度和开放程度待核 |

## 素材索引

共 87 个校方数据附件，其中包括设计图、工程相册、示意图与校园活动报道，并非同样数量的独立立面实拍。详见 [原始页面与图片地址](../../data/manifests/campus-references.json)。原始图像由校方及拍摄者保留权利，仅作本地取景参考。地图数据来自 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，使用 ODbL 1.0。
