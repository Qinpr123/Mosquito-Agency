# 灭蚊事务所 · V2 横屏整合版

12 月 17 日交接版的 4 位委托人、16 关、4 套工具，沿用仓库根目录结构与第一版开场。逻辑画布 960×540。测试模式默认全开，委托簿上可切换为正常解锁。游戏存档在当前浏览器内，域名、端口或文件位置改变时存档可能不同。

## 直接试玩

换电脑后可双击根目录的「双击试玩灭蚊事务所.html」跳过片头。打开「review/index.html」浏览本地素材。review 还保存了 12 月 17 日的试玩快照、选稿、反馈截图、即梦回执与分阶段调试脚本。历史脚本中有一次性源码修改操作，请勿批量运行。验收以 tools/smoke.html 为准，后续构建以 dist 为准。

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

## 12 月 17 日跨设备交接

分支为 `art/v2-integration`。克隆后可直接打开已打包的 HTML，运行游戏不需要方舟密钥。浏览器存档不会随 Git 同步。

- 已接入天台、来电、活页簿、三个入口的打开状态和装修预览。首页样式在 `ui/art.css`，装修在 `ui/estate.js`，接单和翻页在 `gameplay/gameplay-levels.js`。
- 已接入 C1 委托簿、D1 工具箱、E2 装修架和 H3 改装页。接听卡按主线跨场景翻页，底栏固定五张。委托簿选场景后直接进入玩法、目标、详情，猫咪按关卡提示。正常体验和测试全开分别存档。查看 `assets/sources/jimeng/` 中 C1 铜环相册、C2 索引册、D1 翻盖木匣、D2 抽屉木匣、E1 样品柜、E2 脚手架。改装页参考 H3，装修架使用 carpenter-rack.svg。[即梦画布](https://jimeng.jianying.com/ai-tool/ai-canvas/388874d3-2d5d-4fd2-8b53-2e657f1b8b46)
- 方舟原图和请求参数在 `assets/sources/ark/`，已切分图片在 `assets/art/ui/`，字体及许可在 `assets/fonts/`。重新切图按脚本使用 Pillow 或 Node.js 的 sharp，调用方舟另需在新电脑配置 ARK_API_KEY。不要把密钥提交到仓库。
首页标题和猫咪气泡分别使用腾祥金砖黑简、方正喵呜体的项目字形子集（assets/fonts/*-game.ttf）。新增文案缺字时会回退到其他字体。未核实这两款字体的发行许可，正式发行前需确认。

## 游戏资产库

[下载资产包](https://github.com/Qinpr123/Mosquito-Agency/raw/refs/heads/art/v2-integration/dist/Mosquito-Assets.zip)。按原路径收录美术、音频、项目字体、local-assets 及根目录音乐。完整克隆已包含这些文件，不需重复解压。即梦和方舟设计原稿单独保存在 [assets/sources](assets/sources)。系统自带字体不随包分发。

更新资产时先用 Git 添加新素材，再依次执行 `python tools/build_demo.py` 和 `python tools/pack_assets.py`，核验通过后将两个 dist 文件一起提交。
