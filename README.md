# 皇家马岗园林 / Shunde Explorer

![顺德校区林荫道，第三人称漫游实机画面](media/screenshots/roam.png)

在南方医科大学顺德校区，过一天自己的大学生活。去图书馆自习，给动漫社画四格漫画，或在景湖边被龙舟队临时拉去补位。故事随你的选择发生，没有固定主线。

**[下载离线游戏](https://github.com/fight76897-ctrl/huangjia-magang-yuanlin/raw/refs/heads/main/Shunde-Explorer.html)** · [下载 ZIP](https://github.com/fight76897-ctrl/huangjia-magang-yuanlin/raw/refs/heads/main/Shunde-Campus-Life.zip)

直接下载 HTML，或先解压 ZIP，再用支持 WebGL 2 的浏览器打开 `Shunde-Explorer.html`。两个入口提供相同的单文件游戏。ZIP 另附操作说明、版本校验值和授权声明。游戏进度保存在当前浏览器中，切换设备、浏览器或本地路径时请先确认存档。

## 逛校园

从北门出发，沿大道步行或骑车，过得月桥去看景湖。打开航拍视角找宿舍、图书馆和运动场，再回到地面走进教学楼。校园里的人流随时段和天气变化。你可以换装、认识同学、到如意坊购物，或在自习室度过一个下午。

![顺德校区航拍视角实机截图](media/screenshots/aerial.png)

![如意坊便利店实机截图](media/screenshots/shop.png)

![景湖龙舟队合练，游戏实拍](media/Campus-Life.webp)

## 操作

| 操作 | 键盘与鼠标 |
| --- | --- |
| 移动与跑步 | `WASD` 移动，`Shift + W` 跑步，`C` 快走 |
| 转动视角 | 拖动鼠标，滚轮调整距离，`V` 切换视角 |
| 互动与背包 | `E` 互动，`I` 背包，`J` 日记 |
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

非官方校园游戏。人物、剧情与作息为游戏设定。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。
