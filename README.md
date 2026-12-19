# 灭蚊事务所 · V2 横屏整合版

## 试玩分支 playable（2026 年 12 月 19 日）

本分支是给评审与试玩用的完整整合：策划案（`策划案/现行/`）、美术需求简报（`美术交接/`）、选关预览页 `选关预览.html`、单文件体验 `dist/灭蚊事务所-试玩整合版.html`（以选关预览为首页，游戏与全部素材内嵌，双击即玩）。体验入口与选关都走 `选关预览.html`，`双击试玩灭蚊事务所.html` 已改为跳转到它。日常开发继续在 `art/v2-integration` 分支，玩法改动会按补丁重放到本分支。

## 2026 年 12 月 17 日交接｜换电脑先看这里

**继续使用 `art/v2-integration` 分支。** 今天已完成界面接入，4 位委托人、16 关、4 套工具都能试玩。逻辑画布为 960×540。代码和交付包见 [d484827](https://github.com/Qinpr123/Mosquito-Agency/commit/d4848273a8fd327feb9641c0d8907b4e5af68002)，设计过程稿、素材浏览页和快捷入口见 [b317c55](https://github.com/Qinpr123/Mosquito-Agency/commit/b317c55579d569d91b01f475697d94588fe0fa34)。

1. 拉取分支后，双击根目录的 **双击试玩灭蚊事务所.html** 直接进事务所。要看完整片头，打开 `dist/灭蚊事务所-V2-美术整合.html`。试玩无需 API 密钥。
2. 新浏览器默认「测试全开」，首页顶部可直达 16 关。**测经济和解锁节奏请切到「正常体验」**。两种模式独立存档，浏览器进度不会随 Git 同步，换端口或文件位置也可能读到不同存档。
3. 接着改代码时，从根目录启动下文的本地服务器。修改源码后刷新本地网页，重新打包后双击入口才会更新。`review/panels.html` 是今天的快照。

### 今天改了什么

| 位置 | 当前行为和已定方案 | 主要文件 |
| --- | --- | --- |
| 首页接听卡 | 按主线跨场景翻页，底部固定五张，首尾补足。大图、侧卡、缩略图使用同一夜的专属图。正常版可预览上锁关卡。河边钓鱼棚显示「老钓客」，天台录音棚显示「音乐人」。 | `gameplay/gameplay-levels.js`、`ui/art.css` |
| 委托簿 C1 | 猫咪先推荐场景。选场景后直接进入「玩法 → 目标 → 详情」，前两页用箭头翻页，详情页才出发。两个入口共用逐字轮播提示，换关后台词、出发图标和动效跟着武器切换。 | `gameplay/gameplay-levels.js` |
| 工具箱 D1、改装页 H3 | 工具箱选四件工具之一，改装页只展示当前工具，底部四格是升级路线。金色为选中，蓝灰色为未选中。返回先回工具箱，也能从左侧直接去委托或装修。 | `gameplay/gameplay-levels.js`、`ui/art.css` |
| 关卡武器 | 手拍是手掌。捕蚊钩、节拍诱蚊盒与工具间共用贴图，夜视蚊枪保留第一人称瞄准镜。换图保留原操作和命中判定。 | `gameplay/gameplay-hook.js`、`gameplay/gameplay-beat.js` |
| 装修 E2、经济 | 木背板、双层搁板、浅黄等级牌。钞票代表资金，徽章代表声誉。每轮装齐五件依次需要 160、200、240、300 资金。首轮即使有 66 资金也最多装两件。 | `ui/estate.js`、`assets/art/ui/home/carpenter-rack.svg`、`core/game-save.js` |

### 下一台电脑先验收什么

- **测试全开**：从老巷第 2 夜向右翻，应到对门客厅第 1 夜。再从委托簿选河边钓鱼棚，检查猫咪全程可见，详情页出发图标与左侧工具一致。主线顺序由 `ORDER_CHAIN` 定义，内部关卡 ID 和显示顺序不同。
- **正常体验**：建议优先记录每关结算后的余额、第一次买工具和装齐五件的时点，确认装修不会过早跳级。今天已验证源码和离线版的 16 关接单、进入与返回，尚未逐关实玩验证经济平衡、触屏手感和节拍同步。
- **继续做美术**：UI 方案用即梦，独立素材用方舟。保留温暖的南方小城旧物风格。需要生成新图时再登录即梦 CLI、配置 `ARK_API_KEY`。原稿和切图位置见下方「美术原稿与生成环境」。

## 直接试玩

打开「review/index.html」浏览本地素材。review 还保存了 12 月 17 日的试玩快照、选稿、反馈截图、即梦回执与分阶段调试脚本。历史脚本中有一次性源码修改操作，请勿批量运行。验收以 tools/smoke.html 为准，后续构建以 dist 为准。

[下载单文件 Demo](https://github.com/Qinpr123/Mosquito-Agency/raw/refs/heads/art/v2-integration/dist/灭蚊事务所-V2-美术整合.html)。保存后用浏览器打开，无需安装 Python。已克隆项目时双击 `dist/灭蚊事务所-V2-美术整合.html` 即可。

## 两台电脑接续开发

首次拉取使用 `git clone --branch art/v2-integration https://github.com/Qinpr123/Mosquito-Agency.git`。换回已有仓库的电脑时，先确认工作区干净，执行 `git switch art/v2-integration` 和 `git pull --ff-only origin art/v2-integration`。修改源码后重新打包，把代码、素材和新版 HTML 一起提交并推送到同一分支。

## 本地运行

在仓库根目录用 Python 3.10 或以上版本执行以下命令。第一条打包，第二条预览源码。

```bash
python tools/build_demo.py
python -m http.server 8767 --bind 127.0.0.1
```

打开 <http://127.0.0.1:8767/>，调界面时用 <http://127.0.0.1:8767/?skipIntro> 跳过片头。改源码后刷新预览，交付前重新打包。直接双击 `dist/灭蚊事务所-V2-美术整合.html` 即可试玩。dist 中同时维护离线 Demo 和资产包。

全开模式访问 <http://127.0.0.1:8767/tools/smoke.html>，自动检查源码和单文件的首页、接单、各关工具、返回及离线资源。此检查不覆盖每关胜负、触屏手感或节拍同步。

## 操作

- 手拍、捕蚊钩、夜视关用左摇杆移动或瞄准，右侧按钮出手。节拍盒自动锁定拍点，只需点按、连拍或长按。
- 桌面端用 WASD 或方向键移动，空格出手。战斗中点左上角招牌返回。

## 两人协作

1. 共同起点是 4fd0455 上的 V2 接入提交 c3975f3。后一个提交另加片头、样式和测试。两人从同一整合版本分支，玩法侧改关卡，美术侧改界面和素材。只交换 HTML 无法保留源码历史。
2. 美术从 `ui/art.css` 开始，样式最后加载。修改已有图音优先保留名称和尺寸。新增贴图放 `local-assets/` 或 `assets/art/`，在加载的 JS 中使用完整的项目相对路径，CSS 使用相对 ui 的路径。打包脚本识别静态图片路径和 assets/audio/sfx 下的 MP3，动态拼接的新路径需同步修改脚本。
3. `gameplay/gameplay-levels.js` 同时含委托界面与关卡配置，工具脚本也混有绘制代码。涉及这些文件时按功能单独提交，合入前核对差异。背景替换要同步验证蒙版与交互点。第一版未加载的旧脚本仍在仓库，以 index.html 引入顺序为准。
4. 若使用离线 Git 包，同学可在已有原仓库且包含 4fd0455 的本地副本中导入。先保存手头工作，在仓库根目录放置交接包后执行以下两条命令。会创建本地玩法分支并切换过去，原分支不动。已有新玩法提交需再单独比对接入。

```bash
git fetch ./mosquito-v2.bundle refs/heads/art/v2-integration
git switch -c gameplay/v2-local FETCH_HEAD
```

## 目录

```
index.html          入口与 DOM 骨架
core/               配置、素材表、音频、字体
gameplay/           核心循环、蚊 AI、波次、结算、levels、hook、gun、beat
ui/                 art.css、顶栏皮肤、设置、开场
local-assets/       V2 音乐人与录音棚
The_Arcade_Swat.mp3 终章曲目
tools/              打包、检查、节拍编辑器和谱面备份
assets/art/         场景、客户、蚊子、道具、UI 美术
assets/audio/       音效、首页与守夜背景音乐
assets/fonts/       中文显示字体
```

> 美术与音频为运行所需素材，请保留 `assets/` 目录。

## 美术原稿与生成环境

- 查看 `assets/sources/jimeng/` 中 C1 铜环相册、C2 索引册、D1 翻盖木匣、D2 抽屉木匣、E1 样品柜、E2 脚手架。改装页参考 H3，装修架使用 carpenter-rack.svg。[即梦画布](https://jimeng.jianying.com/ai-tool/ai-canvas/388874d3-2d5d-4fd2-8b53-2e657f1b8b46)
- 方舟原图和请求参数在 `assets/sources/ark/`，已切分图片在 `assets/art/ui/`，字体及许可在 `assets/fonts/`。重新切图按脚本使用 Pillow 或 Node.js 的 sharp，调用方舟另需在新电脑配置 ARK_API_KEY。不要把密钥提交到仓库。
首页标题和猫咪气泡分别使用腾祥金砖黑简、方正喵呜体的项目字形子集（assets/fonts/*-game.ttf）。新增文案缺字时会回退到其他字体。未核实这两款字体的发行许可，正式发行前需确认。

## 游戏资产库

[下载资产包](https://github.com/Qinpr123/Mosquito-Agency/raw/refs/heads/art/v2-integration/dist/Mosquito-Assets.zip)。按原路径收录美术、音频、项目字体、local-assets 及根目录音乐。完整克隆已包含这些文件，不需重复解压。即梦和方舟设计原稿单独保存在 [assets/sources](assets/sources)。系统自带字体不随包分发。

更新资产时先用 Git 添加新素材，再依次执行 `python tools/build_demo.py` 和 `python tools/pack_assets.py`，核验通过后将两个 dist 文件一起提交。
