# 皇家马岗园林 / Shunde Explorer

**[下载单文件游戏](https://github.com/fight76897-ctrl/huangjia-magang-yuanlin/raw/refs/heads/main/Shunde-Explorer.html)** · [下载 ZIP](https://github.com/fight76897-ctrl/huangjia-magang-yuanlin/raw/refs/heads/main/Shunde-Campus-Life.zip) · [操作指南](docs/guides/PLAY.txt) · [更新记录](CHANGELOG.md) · [参与开发](.github/CONTRIBUTING.md)

在南方医科大学顺德校区，过一天自己的大学生活。傍晚去秋实堂找许欣怡排舞，或者骑车到景湖边，从石阶跃入水中，游向虹桥。路上遇到的人和事，会随时间、天气和你的选择变化。

![景湖西阶入水，远处是凌云塔和虹桥。游戏实机截图](media/screenshots/jing-lake.webp)

## 开始漫游

直接下载 HTML，或先解压 ZIP，再用支持 WebGL 2 的浏览器打开 `Shunde-Explorer.html`。两个入口提供相同的单文件游戏。ZIP 另附操作说明、版本校验值和授权声明。游戏进度保存在当前浏览器中，切换设备、浏览器或本地路径时请先确认存档。

## 校园生活

| 骑车穿过校园 | 秋实堂舞房 |
| --- | --- |
| ![校道骑行](media/screenshots/rider.webp) | ![街舞社对舞](media/screenshots/dance.webp) |
| ![校园航拍](media/screenshots/aerial.png) | ![便利店](media/screenshots/shop.png) |

**第一次来游戏里，可以试试这条路线。**

1. 上午到秋实堂四栋二楼局解实验室，找毕老师抽问。答错的题会留在医学题库里。
2. 午后去综合馆社团活动室找许欣怡，试着用 600 元办一场活动。到约好的场地跟负责人碰面，再决定是否参加。[查看地点与作息](docs/gameplay/README.md)。
3. 傍晚在景湖西阶找阿泽划龙舟，或者直接跳水自由游泳。回宿舍前，去如意坊找红阿姨吃碗 12 元的面。游戏里宿舍大门从午夜关到早上六点。

课间留意教学楼外的同学。有人停下招手，几个人凑到一起看手机，再各自去上课。饭点能遇到排队取餐的同学，雨天景湖边有人共撑一把伞。亭子里的读书小组只在部分时段出现。

## 操作

| 操作 | 键盘与鼠标 |
| --- | --- |
| 移动与跑步 | `WASD` 移动，`Shift + W` 跑步，`C` 快走 |
| 转动视角 | 拖动鼠标，滚轮调整距离，`V` 切换视角 |
| 互动与背包 | `E` 互动，`I` 背包，`J` 日记 |
| 景湖游泳 | 在临水石阶朝水面按空格，`WASD` 游泳，`E` 上岸或返回入水处 |
| 交通 | 短按 `B` 切换单车，长按 `B` 选择载具，空格刹车 |
| 地图与航拍 | `M` 地图，`G` 建筑目录，`H` 进入或退出航拍 |

手机可用摇杆和扇形菜单。右上角菜单可选性别、服装和学院。详见[完整操作指南](docs/guides/PLAY.txt)。

## 本地开发

游戏使用 Three.js 渲染场景，cannon-es 模拟碰撞，Vite 构建离线页。正式模型和贴图已随仓库提供。开发建议使用 Node.js 26 与 npm，浏览器回归需要本机 Chrome。美术制作另用 Blender 和 Python。

```sh
npm ci
npm run dev
```

从[功能索引](docs/architecture/module-index.md)查找代码、资源和对应测试。开发入口是 `index.html`，离线候选页是 `dist/index.html`。修改导入或资源引用后用 `npm run docs:dependencies` 更新[依赖清单](docs/architecture/dependencies.md)，再运行以下检查。

```sh
npm run check:repo
npm run build
npm test
npm run test:semester
npm run test:offline
```

`npm run build:offline` 与普通建置等价。确认待发布的源码范围后运行 `npm run release:offline`，该命令重新建置、离线验收并核对压缩包，成功后更新根目录的 HTML 和 ZIP。详见[建置与发布](docs/architecture/release.md)。

| 目录 | 用途 |
| --- | --- |
| `src/` | 游戏逻辑、场景、运行模型和贴图 |
| `art/`、`data/` | 可编辑模型、设计图、地图输入和资料清单 |
| `docs/`、`media/` | 工程文档、校园考证、正式展示截图与视频 |
| `tools/`、`tests/` | 生成与发布脚本、自动化测试 |
| `dist/`、`local/` | 可重建候选页、本地备份与开发输出，不提交 |

[文档目录](docs/README.md) · [项目结构](docs/architecture/overview.md) · [模型与素材](docs/architecture/asset-pipeline.md) · [更新记录](CHANGELOG.md) · [协作规范](AGENTS.md)

## 素材与声明

地图位置和建筑考证见[校园资料](docs/campus/Campus-evidence.md)与[校方来源清单](data/manifests/campus-references.json)。照片、图纸等权利归各自权利人所有，未经确认可再发布的原始材料仅在本地保存。角色局部几何采用 MakeHuman 社区 HM08 的 CC0 数据，详见[角色工程说明](docs/characters/Character-build.md)。第三方运行库授权见离线页和 ZIP 内 `LICENSES.txt`。

人物共用 43 段动画，其中 24 段整合了重定向后的 Mixamo 动作，包括步态、挥手、踩水、倒地与起身。[动画制作与素材范围](docs/characters/Mixamo.md)列有来源及处理流程。原始 FBX 和本地制作缓存不随仓库分发。仓库目前未指定统一开源许可证。

非官方校园游戏。人物、剧情与作息为游戏设定。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。
