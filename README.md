# 皇家马岗园林

以南方医科大学顺德校区为背景的非官方 3D 自由探索游戏。可以从北门骑车到春华堂，沿架空连廊走进相邻教学楼，在图书馆选座读书，也可以在景湖划船、到春风园看宿舍。

**[下载单文件离线版](https://github.com/fight76897-ctrl/huangjia-magang-yuanlin/raw/refs/heads/main/Shunde-Explorer.html)** · [逐栋建模依据](Campus-evidence.md) · [教学区楼层与门牌](Teaching-sources.md) · [图书馆](Library-evidence.md) · [春风园](Chunfeng-evidence.md)

请先登录有权访问此私有仓库的 GitHub 账号。用支持 WebGL 2 的浏览器打开下载的 `Shunde-Explorer.html`，无需安装依赖或启动服务器。探索足迹保存在本机浏览器里。

![Blender Cycles 渲染的凌云塔、文化广场与珠江大道](renders/campus-preview.webp)

## 快速开始

源码版在项目根目录运行 `npm ci` 和 `npm run build`，再打开 `dist/index.html`。开发时可用 `npm run dev`。每次构建只在 `dist` 输出一个游戏文件，同步更新根目录的离线版。以下地点链接在本地浏览器中共用这个文件。[实景对照图库](renders/campus.html)列出 76 个 Blender 机位，优先显示高清 PNG，缺图时尝试加载对应的 WebP 预览。大型 Blender 工程、高清原图、原始视频和中间模型保留在本地。

## 教学区

[春华堂](Shunde-Explorer.html#chunhua) · [秋实堂](Shunde-Explorer.html#qiushi) · [二层连廊](Shunde-Explorer.html#walkway) · [4102 教室](Shunde-Explorer.html#lecture) · [机房](Shunde-Explorer.html#computer) · [物理实验室](Shunde-Explorer.html#lab) · [局解教学陈列](Shunde-Explorer.html#anatomy) · [舞房](Shunde-Explorer.html#dance)

| 春华堂 | 秋实堂 |
| --- | --- |
| ![春华堂主立面渲染](renders/previews/Shunde-chunhua.webp) | ![秋实堂主立面渲染](renders/previews/Shunde-qiushi.webp) |
| ![春华堂 4102 教室渲染](renders/previews/Shunde-lecture.webp) | ![秋实堂一楼舞房渲染](renders/previews/Shunde-dance.webp) |

按 `G` 搜索楼名、房号或用途，可在楼群内切换栋号和楼层。两组各五栋，合计 48 个目录条目，另有两座塔楼。楼层待核的条目只列在「全部」中。秋实堂一栋二、三楼可进入计算机实验室，四栋二、三楼分别为局解、系解教学空间。校报提到秋实堂舞房，游戏按玩家回忆将它设在一楼，五栋的目录通往同一场景。尚未核实具体栋号和门牌。

在有连廊的楼栋选「二层连廊」可来到室外廊道。沿栏杆走到另一端，按 `E` 进入对面楼栋的二楼大堂。七段连廊下方的地面步道独立通行。秋实堂五栋的侧门也能进出。连廊开放状态、廊面高度、柱距和门洞尺寸均为游戏设定。通过「探索足迹」打开春华堂，可以翻看校方外观、走廊与 4102 课堂照片并进入相应场景。

外观与配准记录见[春华堂](Chunhua-evidence.md)和[秋实堂](Qiushi-evidence.md)。游戏采用独立室内场景，室内门厅、座位和器材位置尚缺逐层实测图。

## 学习与生活

- 从[图书馆前阶](Shunde-Explorer.html#library)沿三道台阶进入二楼大堂。通过选座机或 `G` 选择[自习室](Shunde-Explorer.html#study)、[单人学习舱](Shunde-Explorer.html#pods)、研讨室或书库。在座位上可以翻页、打开不超过 2 MB 的本机 TXT、记笔记、计时和离座。阅读进度与笔记保存在当前浏览器。重新打开本机讲义时需要再次选择文件。
- [春霖园东门](Shunde-Explorer.html#chunlinGate)设在两栋楼之间，[陶然轩南门](Shunde-Explorer.html#taoran)面向门前街道。从[春霖园往外走](Shunde-Explorer.html#chunlin)可以到如意坊楼下的[便利店](Shunde-Explorer.html#seven)和红阿姨交谈。16 号湿地公园的[许愿树](Shunde-Explorer.html#wish)旁可以挂上、修改和取下个人许愿牌。山丘和店面的准确坐标尚待核实。
- [田径场](Shunde-Explorer.html#track)西侧的两段[看台](Shunde-Explorer.html#stands)共有九条可上行的楼梯。另有篮球、网球、羽毛球、排球等场地与[综合馆](Shunde-Explorer.html#arena)。[运动区](Sports-evidence.md)、[康复楼及医工楼](Faculty-evidence.md)、[凌云塔与文化广场](Tower-evidence.md)分别记录了资料支持范围。

## 校图对照

按 `M` 打开[游戏地图](Shunde-Explorer.html#map)，在「校图地标 46」和「楼栋 45」之间切换。前者对应管委会[导览图](Guide-evidence.md)的 43 个编号，其中 16、28、29 各有东、西两处。后者按游戏中的 45 个建筑入口列出楼名。可搜索编号或名称，点标记直接到达，点列表中的导航图标规划步行路线。「校方原图」可点击红色编号，距离由米制模型计算。

鸟瞰时用「地标名称」开关显示或隐藏标签，放大后优先显示楼名。叠加总平面图时只标校图导览点。户外漫游另有「隐藏附近楼名／显示附近楼名」开关，默认开启，按距离和视线遮挡最多同时显示 4 个楼名。进楼后自动隐藏。

打开[总平面图](Shunde-Explorer.html#plan)或在鸟瞰模式点图层图标。选择区域后可叠加[后勤保障部 2019 年 5 月 6 日发布的总平面规划图](https://portal.smu.edu.cn/hqbzb/info/1721/16181.htm)，调节透明度、切换轮廓、缩放和平移。点「前往」落到对应的实机场景。

点尺子图标，在校图上选两点即可查看模型中的水平直线距离。拖动或缩放地图会保留测量结果。选第三点可重新起测，也可以撤销上一点或清空测量。切换区域、返回全景或关闭校图会清除选点。

「自由测距」菜单还提供四组地标。模型中凌云塔塔心至文化广场标点约 38.3 米，广场标点至倚水居门诊部推定入口约 77.8 米，塔心至该入口约 115.4 米，北门轮廓中心至照壁中心约 **58.4 米**。进校先跨过珠江大道，再到独立照壁。门诊入口和照壁位置为估计值。读数保留一位小数，仅用于核对模型比例，现场距离仍待实测。

总平面图原稿标注 1:2000。原图像素为 9627 × 6996。使用 17 个楼体中心拟合仿射变换，另留 9 个中心比较校方图面与初始公开地图。留出点平面偏差中位数为 1.57 米、均方根为 2.37 米、最大为 5.10 米。它们描述两份地图之间的差异，不能用来推断模型相对实地的精度。

配准记录中有 26 组建筑标记为已调整。行政楼、图书馆、陶然轩及运动区附楼按图面折角重绘，另绘图书馆中心楼。春风园三座均保留天井。凌云塔定位、运动场西侧看台、南方大道两侧步道和绿地另作校准。总图上标为「十七孔桥」的位置对应游戏中的虹桥，拱高、孔宽和船只净空按游戏估计。

可在 [plan.json](src/plan.json) 查看每个图面框、原始中心、校准矩阵、地图来源与校验值。将该文件 `original` 所指的原图放在 `test-output/master-full.jpg`，使用装有 Pillow 与 NumPy 的 Python 运行 `python tools/register-plan.py` 即可重新生成底图和参数。`npm run test:plan` 检查校图对照和分区跳转。

## 校门、紫荆坛与凌云塔

[从北门走进校园](Shunde-Explorer.html#north) · [紫荆坛前阶](Shunde-Explorer.html#zijing) · [从学生文化广场出发](Shunde-Explorer.html#lingyun) · [76 个机位和取景参照](renders/campus.html) · [逐栋依据](Campus-evidence.md)

按 `G` 可在「户外取景」中选择 32 个取景点。「照壁」和「顺德新园记」分别看照壁的校名面和碑文面。从「凌云塔下」沿起始朝向往前，穿过广场及珠江大道后可抵达门诊部。搜索「医务室」也能打开倚水居门诊部。`B` 切换单车，`E` 进门。

紫荆坛位于行政楼和图书馆之间。选校图 12 号或「紫荆坛前阶」，从图书馆一侧沿南面两段楼梯上行，经过中间平台，到上层平台靠近圆厅门口按 `E`。总图提供圆台和两段楼梯的位置，模型采用下段 12 级、上段 10 级，实际级数与高差待核。

本版采用地图位置和校方图像作参考。广场边线、门洞净宽、旗台坐标、护栏开口及门诊部外观尚缺实测。`npm run test:field` 运行骑行、碰撞、视线与对照页测试。`python tools/field_refs.py` 可取得校方公开数据，`node tools/field-register.mjs` 产生逐栋索引及本地参照图。两个工具依赖 Python 的 Pillow、BeautifulSoup，以及 Windows 上的 curl.exe 和 Node。

## 春风园与 Blender

- [从春风园出发](Shunde-Explorer.html#chunfeng)可直接到北侧入口前的步道。按住 `W` 走到门前，出现「进入春风园」时按 `E`，进大堂后按 `G` 选座别、三楼和 303 宿舍。手机可用摇杆及画面上的交互按钮。名录也能搜索「德风书院」「春风原」。
- [实景比对](renders/index.html)左边是校方照片，右边是同一比例画框的 Cycles 渲染。拖动分界线可核对门洞、檐口和匾额。旁边两页收录十二个机位和[八秒骑乘视频](renders/Cycling.mp4)。[建模依据](Chunfeng-evidence.md)列出各项数据与限制。
- [Blender 工程](Shunde-Campus.blend)以米为单位，[重建脚本](tools/blender_scene.py)设置 76 个机位，76 号从图书馆方向看紫荆坛南侧台阶。`Shunde campus - North Gate to Lingyun` 包含室外模型、宿舍、教学楼群与骑车角色。集合 `22 SMU master plan` 默认隐藏，在材质预览中开启后可通过 25 号正交相机核对地图。`Campus - interior studies` 有 20 组独立室内场景，排列位置仅用于编辑。
- 浏览器用 Three.js 实时绘制，春风园三座建筑使用 Blender Cycles 烘焙的顶点环境遮蔽，保留动态时间、天气和阴影。`renders/` 的静态图及视频原帧由 Blender Cycles 离线渲染。

## 校园模型

开场为校区鸟瞰。拖动可以旋转，滚轮或双指缩放。选「俯视」可检查用地、建筑外墙和内院、道路中心线与水域边界。地图图标可打开校方示意图或秋实堂教室分布图。选地标会到达该处的观景位置，右上方可展开实景照片。「进入漫游」会回到角色所在位置。`H` 可切换鸟瞰。

本地 `Shunde-Walk.mp4` 为约 57 秒的实机漫游，依次经过北门、照壁、运动场馆、教学区、医工楼与康复楼、中轴线、宿舍食堂和景湖。`renders/Cycling.mp4` 保留早期演示。当前角色的骑行动作可在游戏内按 `B` 后用 `V` 切换至侧面观察，Blender 工程的 05、07、08 号机位也可查看同一动作。

按 `G` 搜索楼名、教室或部门，选「步行路线」可从目前位置沿校园路网前往。小地图会显示路线，画面箭头指向下一个转弯。无法接入路网时改为标出直线距离。游戏路线包含推定的连接步道，实际到校请依现场标示。

搜索 `S1-12` 可进入医工楼南塔一楼学术报告厅。门牌依据见[医工楼记录](Faculty-evidence.md)，室内布置为推定。核对模型时可参考[入口方向与楼间距](Campus-evidence.md#入口方向与楼间距)，表中尺寸由游戏轮廓计算。

`Shunde-Campus.glb` 是室外静态模型，包含建筑、道路、水系、运动场与示意景观，单位为米。可在 Blender 以 glTF 2.0 导入。选取外墙网格可查找自定义属性 `osmId`。独立估算的医工楼用 `modelId` 标识。室内另存为 `Chunfeng-Rooms.glb`。

### 地图数据

平面几何使用 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的公开数据。`src/campus.json` 为衍生地理数据，依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。使用 WGS84 原点东经 113.2237155°、北纬 22.793°，X 朝西、Z 朝北、Y 朝上。`tools/project.mjs` 将经纬度换算成原点附近的局部米制平面。未为行走时间另行缩放。

采用校界 202121397、北门 1580039819、行政楼 1234356433、图书馆 22070478、景湖 22069852。公开地图提供 48 组建筑和连廊轮廓、75 段道路及步道（含 16 段桥）、38 处场地及泳池。另有医工楼、第二食堂、教职工周转房、学生宿舍四组估算轮廓，东区四块估算球场和游戏步道。北门至行政楼、图书馆的外接矩形中心直线距离分别约为 397 米与 560 米。距离用来核对比例，步行路线长度会随道路走向而变化。

可用 [地图 API](https://api.openstreetmap.org/api/0.6/map.json?bbox=113.2156,22.7845,113.2285,22.7936) 取得同一范围的公开原始数据，运行 `node tools/project.mjs 地图文件名.json` 可重新投影。地图持续更新，对象识别码及几何可能改变。游戏运行只需已投影的 `src/campus.json`。

### 精度限制

公开地图反映制图时已收录的对象，校方总图还含有规划项目。场景以平地为主，湿地许愿树山丘、冬岭和香山的起伏按估值建模。楼高、外立面、屋顶、树木、步道宽度、门口、部分广场连接线与码头经过简化。工程表提供建筑类别层数，未提供各翼实测高度。凌云塔外形参照工作区视频 BV1Sm41197KE 的 78 至 86 秒片段推估。

游戏有 45 个建筑入口，覆盖 43 组楼体和凌云塔，学术厅暂与图书馆东翼共用轮廓、分设入口。另有 9 组轮廓为连接体。图书馆穿廊、阶梯数、紫荆坛屋顶曲线、观景台位置和街道设施均为近似设计。北门[门匾贴图](src/gate-inscription.png)取自工作区视频 BV1Sm41197KE 第 218 秒的留帧，从左上角坐标 `(368, 222)` 起裁出 1136 × 146 像素，再以色差提取笔迹。照壁两面的文字另取自校方图版。

[建筑配色](Building-colors.md)按 45 个入口记录照片依据和推定范围。行政楼和紫荆坛采用金橙瓦、红墙，宿舍多按组团照片推定蓝灰瓦和红砖墙。色值是渲染目标，缺少现场色卡校准。[宿舍门向依据](Residence-evidence.md)区分玩家提供的春霖园东门、陶然轩南门朝向与其他推定门位。春风园北、中、南座均为游戏方位暂称。

秋实堂参照校方两年新生指南的分布图，依照翰林路一侧从西向东一、五、四栋，清辉路一侧二、三栋配对。公开图层把 1347352450 和 1347352454 都标成春华堂 4 栋，后者暂配二栋。春华堂的教室清单只收录部分门牌，没有完整的楼层平面图。部分书院及道康苑位置尚待核对。五栋没有可靠楼名的宿舍以 A、B、C、E、G 为游戏代号。模型保留了地图原始数据，游戏中的名称配对单独存放在 `src/layout.js` 和 `src/places.js`。

## 先去看宿舍

按 `G` 或点楼房图标，选春草园、三楼、303 宿舍。按 `V` 换成第一人称。沿中央走道走到阳台，面向右侧卫浴门按 `E`。房间目录中的「宿舍实景」收录了两张学生处照片。

想去划船，按 `G` 后选「景湖码头」，按 `E` 登船。游戏中的船可穿过虹桥中央拱洞，靠近桥下时会自动切换到船上视角，按 `E` 返回码头。选「凌云塔」里的「观景台」能从塔上即时眺望校区，拖曳转向，滚轮调整视野。

## 操作

| 操作 | 键盘与鼠标 |
| --- | --- |
| 移动、加速、跳跃 | `W A S D`、按住 `Shift`、`Space` |
| 转动视角、拉近拉远 | 拖曳或方向键、滚轮 |
| 切换视角 | `V`，步行时切换第一与第三人称，骑车时依次切换侧视、第一人称和第三人称 |
| 进楼、交谈、登船与靠岸 | `E` 或点画面中的交互按钮 |
| 骑车或下车 | `B` |
| 建筑名录与选房 | `G`，室内可用左边的出口按钮返回 |
| 地图、探索足迹 | `M`、`J` |
| 时段、天气、拍照 | `T`、`R`、`P` |
| 暂停或关闭面板 | `Esc` |

手机和平板用左侧摇杆移动，拖曳场景转动视角。晴天、多云、阵雨与薄雾可手动切换。游戏每秒推进一分钟。

## 取景与改编

室内采用分场景切换。学生宿舍依模型层数开放选房，住宿层每层八间，共用四人房基础模型。四个书院所在园区的一楼安排阅览室、学生厨房、健身房等共享空间。每张标准床垫按 1.90 × 0.90 米设置。四人间、上床下桌、空调、阳台、洗漱台、饮水机及独立卫浴有校方数据佐证。34 名室外角色按游戏设计的路线活动，与真实人员无关。

现有材料缺少逐栋平面图和精确门牌。房间编排、走道宽度、卫浴位置、楼层、部门位置、NPC 对话及划船活动均为游戏设计。校园实际通行和水上活动以校方规定为准。

| 来源 | 用途 |
| --- | --- |
| [校区管委会平面图](https://portal.smu.edu.cn/sdgwh/xqgk/xqpmdt.htm)与[校区简介](https://portal.smu.edu.cn/sdgwh/xqgk/xqjj.htm) | 中轴、校园环路、景湖和分区 |
| [后勤保障部《顺德校区首期工程建设项目》](https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm) | 首期教学楼 6 层、实验楼 7 层、行政楼 5 层、图书馆 7 层、凌云塔 10 层 |
| [后勤保障部《顺德校区首期工程建设项目》鸟瞰图及平面示意图](https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm) | 可对照首期规划，后续增建以现况为准 |
| [学生处《南医生活指南》](https://news.smu.edu.cn/info/1014/95716.htm) | 宿舍照片、标准床尺寸、书院、教学楼与食堂 |
| [2023 年新生生活指南](https://www.smu.edu.cn/info/1139/25439.htm) | 秋实堂分布图、陶然轩、如意坊及书院功能房 |
| [校园风光](https://www.smu.edu.cn/xygk/xyfg.htm)与[学生处校园游记](https://portal.smu.edu.cn/xsc/info/1002/1689.htm) | 建筑外观、学生活动路线和校景实拍 |

`sources.json` 可对照 23 张照片和两张地图，图片位于 `src/photos/`。[宿舍天井](Guide-evidence.md#宿舍天井)记录了七处院落的内框与门厅取景。原图与视频权利归相应校方及作者，本地原型保留来源，公开发行前需核对素材授权。未取得可确认各房间格局的微信公众号原文。游戏不包含宿舍住户数据。

## 开发与测试

`npm ci` 安装依赖，`npm run dev` 启动本机开发环境。`npm run build` 同步生成 `dist/index.html` 和根目录的 `Shunde-Explorer.html`。`npm test` 先通过 `pretest` 运行 `node tests/geography.mjs`，再用本机 Chrome 运行 `tests/explore.mjs`。下列专项检查需单独运行。`npm run test:plan` 在断网环境检查单文件一致性、校图测距、分区跳转与宿舍入口。测试截图位于 `test-output/`。`tools/sources.ps1` 可用 PowerShell 7 补齐遗失的校方素材。

| 专项命令 | 检查范围 |
| --- | --- |
| `npm run test:guide` | 46 个校图落点和同页跳转 |
| `node tests/building-labels.mjs` | 45 个建筑入口与 46 个导览点的标注、搜索、鸟瞰和漫游开关、楼梯落点与遮挡 |
| `node tests/building-colors.mjs` | 45 个入口的配色参数、依据分级和关键色值 |
| `npm run test:field` | 桌面与手机视口的 32 个户外取景点、骑行、碰撞及视线。检测到本地总图渲染和参照图时另核对 76 个机位的图库 |
| `npm run test:teaching`、`node tests/teaching-orientation.mjs`、`npm run test:walkway` | 分别检查教学室内空间、教学楼朝向与二层连廊 |
| `npm run test:avatar`、`npm run test:study`、`npm run test:life` | 分别检查角色动作、图书馆和校园生活 |

`node tests/geography.mjs` 核对北门、道路和照壁的顺序、紫荆坛逐级高度、桥面与桥孔通行及北门至 45 个入口的路网。`npm run model` 导出 GLB 后以 Three.js 重载并比对全部 52 组轮廓的水平边界。测试只核对模型数据与程序行为，实地精度仍需现场量测。`npm run preview:video` 会用本机 Chrome 和 FFmpeg 重新输出实机预览。

### 重建 Blender 工程

在项目根目录使用 PowerShell 运行。以下第一个 Blender 命令会依三份 GLB 重建同名工程，已有手工修改时可直接用 `reopen` 从现有工程渲染。视频合成需要 FFmpeg 及 ffprobe。

```powershell
$blender = 'E:\tools\blender\blender.exe'
npm.cmd run model
& $blender --background --factory-startup --python-exit-code 1 --python tools/blender_scene.py -- bake match 01 02 03 04 05 06 07 08 09 10 11 12
& $blender --background --factory-startup --python-exit-code 1 --python tools/blender_scene.py -- reopen 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28
& $blender --background --factory-startup --python-exit-code 1 --python tools/blender_scene.py -- reopen (29..56)
& $blender --background --factory-startup --python-exit-code 1 --python tools/blender_scene.py -- reopen (57..76)
& $blender --background Shunde-Campus.blend --python-exit-code 1 --python tests/blender-framing.py
node tools/gallery-previews.mjs
& $blender --background --factory-startup --python-exit-code 1 --python tools/blender_scene.py -- reopen motion
npm.cmd run cycling:video
npm.cmd run build
npm.cmd test
```

`bake` 以 64 采样、1.2 米距离烘焙三座建筑的环境遮蔽。`src/chunfeng-ao.json` 含模型矩阵指纹，几何变更后游戏会略过失配的烘焙并发出提示。`match` 产生 1600 × 1066 的入口比对图。`01` 至 `76` 可以按需指定，`reopen preview 57` 可低采样预览春华堂。室外、骑车动画与室内可分别从 `Shunde-Campus.glb`、`Rider.glb`、`Chunfeng-Rooms.glb` 导入其他软件。

骑行时以实际移动距离推进曲柄，轮半径 0.356 米，曲柄长 0.17 米，齿比 3.5。双脚相差半圈，膝踝关节由鞋底接触点反解。`Rider.glb` 是原地循环，Blender 里的 `Cycling path in metres` 负责向前平移。视频依次播放侧视、半速踏板特写与前侧跟拍。三个机位均取同一段两秒动画，视频全长八秒。
