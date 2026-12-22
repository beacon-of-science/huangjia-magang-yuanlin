# 顺德校区自由漫游 · 深度更新

2026 年 12 月 18 日。打开 [单文件游戏](../../../MGCollege.html) 即可离线游玩。另附[操作说明](../guides/PLAY.txt)与上版备份（本機 `../local/archive/2026-12-18/html/Shunde-Explorer.before-deep-update.html`）。游戏不需要账户，校卡和银行金额仅在本机游戏中使用。

## 人物和操作

[Blender 源文件](../../art/characters/blender/legacy/avatar.blend)与 [GLB](../../src/actors/assets/avatar-campus.glb)包括男女角色、蒙皮和 21 段动作。原创建模沿用本项目的五官和服饰造型，未引入第三方游戏角色或动捕资源。通过 `tools/blender/characters/avatar-parts.mjs` 读取造型数据，使用 `blender --background --factory-startup --python-exit-code 1 --python tools/blender/characters/avatar.py` 再生成。GLB 由构建工具嵌入 HTML。步态由 AnimationMixer、转向混合、足部锁定和反向运动学共同驱动。速度和距离决定每步时长，只在局部地面有阶差时缩短步幅。平坦高台与楼梯中间的休息平台按平地处理。

| 行动 | 常速与极速，米每秒 | 最高速制停距离，米 | 正面、侧面与背面录像 |
| --- | --- | --- | --- |
| 步行与快走 | 1.7 / 2.0 | 0.20 | [步行](../../../media/deep/avatar-walk.mp4) |
| 跑步与冲刺 | 4.5 / 6.2 | 1.92 | [跑步](../../../media/deep/avatar-run.mp4) · [冲刺](../../../media/deep/avatar-sprint.mp4) |
| 滑板 | 3.4 / 6.8 | 5.14 | |
| 自行车 | 5.1 / 9 | 6.86 | |
| 小电驴 | 6.8 / 11.3 | 9.12 | |
| 小汽车 | 9 / 16 | 14.88 | |
| 划船 | 2 / 4 | 4.85 | |
| 游泳 | 1.24 / 2.1 | 1.10 | |

距离取自 `tests/integration/deep-audit.mjs` 的干燥路面或水面控制器测试，60 Hz 逐帧积分，步行和跑步使用松键减速。另检验 30 和 120 Hz。实际位移受路面与避障影响。步行、跑步和冲刺对应 125.93、174.76、193.85 步每分钟，见 `tests/actors/avatar-motion.mjs`。原有道具互动、坐姿、骑行、驾驶与摔倒继续使用可独立控制关节的角色，切换动作时外形会有些差异。

## 校道与人群

在春华堂北侧翰林路使用高画质和 1280 × 720 固定机位，距离按水平 60 米统计。可见数用人物 ID 和深度遮挡检测，画面至少有 12 个该角色的像素才计数。详细条件见[原始数据](../../../media/deep/crowd-metrics.json)。本组测试采用游戏模拟时刻，不能代表现实考勤或实际客流。

| 时段 | 60 米内 | 画面可见 |
| --- | ---: | ---: |
| [08:00](../../../media/deep/crowd-08.png) | 59 | 45 |
| [12:00](../../../media/deep/crowd-12.png) | 52 | 35 |
| [17:00](../../../media/deep/crowd-17.png) | 54 | 36 |
| [21:00](../../../media/deep/crowd-21.png) | 17 | 16 |
| [02:00](../../../media/deep/crowd-02.png) | 2 | 2 |
| [08:00 暴雨](../../../media/deep/crowd-rain.png) | 21 | 20 |

四档画质分别维护 112、224、448、896 名模拟学生。附近人群使用分批实例化、路段分区、分时活动、距离剔除及简化动画。暴雨场景新增人群中有 10 人撑伞、9 人避雨。调整时间后要给人流几秒钟疏散或入场。快捷菜单中可选自动调节画质、车速、界面比例和肩后视角。

96 个可用路边载具包括 53 辆汽车、23 辆单车、20 辆电动车。停车记录由 `smu:parking:1` 兼容读入 `smu:parking:2`。取车会撤除原位显示与碰撞体。`tests/vehicles/fleet-game.mjs` 在完整地图逐车检查上下车及再次骑乘，另验证离开、重载、颜色与位置。部分车型共用驾驶部件。

## 实景与游戏设定

- [室内考证](../campus/Indoor-evidence.md)与[如意坊考证](../campus/Commerce-evidence.md)区分顺德和广州校本部。依据门面照片和历史资料，如意坊采用自助银行，未把人工网点当成已确认设施。可玛特和 7-Eleven 为跨年份校园记忆。ATM、装修、货架、20 款商品和价格为游戏设计。
- [导览与园林底稿](../campus/Guide-evidence.md)记录湿地、植树、黄花风铃林、景湖和桥亭证据。四季色调、草叶、飞鸟、白鹭、鱼群和蝴蝶的具体分布为美术布置。八只校猫有独立花纹、活动范围和可保存的名字，使用 Three.js 关节模型。未制作 Blender 毛发模拟。天气、声音和作息为本地模拟。
- [北门岗亭](../../../media/deep/guard-0.jpg)从模型点 (11,21) 调整到 (12.6,17.1)。[生活区岗亭](../../../media/deep/guard-1.jpg)从游戏水道内的 (393,-337) 调整到 (403,-335.5)。位置根据平地、水域、道路和门前空间选取，未经实地测绘。
- 上帝视角可以点选楼栋、查看目录或确认安全落点。室外可启动无人机自由飞行，或选定地标环绕拍摄。退出后保留原角色位置。天台和景湖游泳仅为虚拟体验。

## 检查和边界

- [地形和碰撞记录](../../../media/deep/audit.json)覆盖 6030 个位置或采样点，包括 3473 棵树、两个岗亭及站位、303 个巡逻点、45 个入口、52 张长椅、路边车、路灯、路牌、井盖和新街道设施。已登记的检测项未报告异常。桥亭和复杂装饰仍需分场景人工核图，不能由取样结果推断所有细节都无穿插。
- 使用 cannon-es 在较重碰撞时启用 11 个刚体和关节约束，按相对速度与方向施加冲量。5 档速度的正面、侧面共 10 组受控测试均可起身并恢复行走。详见[腾空](../../../media/deep/impact-air.jpg)、[落地](../../../media/deep/impact-land.jpg)、[恢复](../../../media/deep/impact-up.jpg)。近身碰撞仍是近似模型，支撑面按骨盆下方地形采样。批量人群使用简化倒地动画。骑车受撞会脱离并停放，未对整车做完整翻滚和悬架求解。
- 通过 `tests/world/room-directory.mjs` 的 45 个地点、979 个场景案例和 6672 个互动位置检查，并抽检桌面和手机视口。含按层生成的宿舍和大厅。按需载入房间，保留门口切换。几何检查不代表每间均有独立实拍。
- `tests/gameplay/commerce-offline.mjs` 直接在断网的 Chrome 打开根目录 HTML，完成取现 500、存入 257、查看记录、在可玛特买矿泉水和篮球、现金结账、饮用和装备、重开背包、在便利店电子支付及食用。初始银行余额 100000、现金 1000，可自由补充。没有发出 HTTP 请求或控制台错误。图见[自助银行](../../../media/deep/commerce-offline-bank.png)、[超市](../../../media/deep/commerce-offline-komart.png)、[结账](../../../media/deep/commerce-offline-scan.png)。
- `npm test` 和 `tests/integration/offline-explorer.mjs` 检查校园与互动、手机触控视口、存档、楼梯、照片、相册和日记。另有 `tests/presentation/hud.mjs`、`tests/presentation/overview.mjs`、`tests/gameplay/study.mjs`、`tests/world/teaching.mjs`、`tests/integration/campus-life.mjs`、`tests/actors/wildcats.mjs` 等。图片与录像集中在 renders/deep（本機 `local/renders/deep/`）。
- 性能取自开发测试版 Chrome 在生活区岗亭的短时采样，显卡为 RTX 5060，具体采样见 JSON。JS 堆占用不含显存。性能随浏览器、后台负载、画质和场景变化。未进行实体手机、平板长时间热稳定性测试，不能保证全设备 60 或 30 FPS。模型使用共享网格、材质和动画，未另加 Draco 解码器。
