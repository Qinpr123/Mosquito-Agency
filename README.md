# 灭蚊事务所 · 20 关美术整合版

**交接分支 `art/v2-integration` · 验收 15**　4 位委托人，每人 5 夜，逻辑画布 960 × 540，横屏操作。当前关卡、教学和谱面以本分支实际加载的代码为准。

[改动和关卡编号对照](CHANGELOG.md) · [美术核对单，下载后打开](dist/reviews/12-美术查漏.html) · [素材逐文件校验值](ASSETS.sha256)

## 先试玩

- **只试玩**　[下载单文件 HTML](https://github.com/Qinpr123/Mosquito-Agency/raw/refs/heads/art/v2-integration/dist/灭蚊事务所-V2-美术整合.html)，保存到电脑后用 Chrome 或 Edge 打开。包括片头、图片、游戏字体、音效和完整曲目。首次点击后浏览器才能播放声音。GitHub 网页无法直接预览这个大文件。
- **继续开发**　拉取下方分支。也可以在本分支选择 Code → Download ZIP，解压完整目录。双击根目录的 [双击试玩灭蚊事务所.html](双击试玩灭蚊事务所.html) 会跳过片头并打开 dist 中的游戏。单独复制这个快捷入口无法运行。
- **只拿素材**　[下载 Mosquito-Assets.zip](https://github.com/Qinpr123/Mosquito-Agency/raw/refs/heads/art/v2-integration/dist/Mosquito-Assets.zip) 保留运行目录结构。可编辑的 PNG 原稿、生成参数、源录音另存于 [assets/sources](assets/sources/)，完整克隆或下载分支 ZIP 会一起拿到。已有仓库无需重复解压素材包。

### 新电脑获取代码

```bash
git clone --branch art/v2-integration --single-branch --depth 1 https://github.com/Qinpr123/Mosquito-Agency.git Mosquito-Agency-art
cd Mosquito-Agency-art
python -X utf8 tools/pack_assets.py --check
```

要保留全部历史可去掉 `--depth 1`。已有本地美术分支的同学先保存自己的修改，在仓库里执行下面三条命令。若两端都改过，最后一步会停止，请保留双方提交并检查差异。

```bash
git switch art/v2-integration
git fetch origin art/v2-integration
git merge --ff-only FETCH_HEAD
```

队友在另一条玩法分支上开发时，建议单独检出这一版对照。之前的 `playable` 快照已按功能整合到本分支，两边提交历史独立。直接整目录覆盖会丢掉后续改动。重点对照 [改动记录](CHANGELOG.md) 中的共用文件。

## 唱片与天台来电

在「正常体验」中，天台首关「天台试音」随第三块不同的唱片碎片即时开放。可以在第 15 关之前接到来电。后四夜逐关开放。

- **听小猫捎话**　唱片没拼好时，小猫会说起街坊的麻烦，提到场景和适合的工具。翻开委托簿，由玩家自己选一夜。
- **找碎片**　部分手拍和钩子关中，击落带金光的蚊子可获得缺少的碎片。夜视蚊枪也能发现散落的碎片。重复拾取计入本局目标，累计进度最多 3/3。
- **结算提醒**　唱片尚未拼好时，首次通关第 2、11、12、14 关，或本局拾到新碎片并通关，在「回事务所」上会看到唱片便笺。第 15 关完成时若仍不齐，持续提供回所线索。点便笺回到事务所读小猫的口信，也可继续已开放的下一单。
- **接委托**　拾取时保存，守夜失败也保留。首次集齐后结算会显示音乐人来电。事务所招牌下的唱片按钮可以查看线索或重看邀请。
- **备工具**　节拍诱蚊盒售价 70 资金，可提前购买。天台委托已开放而尚未购入时，点「去购买」，购入后返回原委托。旧档保留已拥有的工具。测试全开允许借用，验证关卡条件请切回正常体验。

## 启动源码

在仓库根目录使用 Python 3.10 或以上版本，以下预览和打包命令只需标准库。

```bash
python -m http.server 8767 --bind 127.0.0.1
```

- [完整开场](http://127.0.0.1:8767/) · [跳过片头](http://127.0.0.1:8767/?skipIntro) · [独立测试档](http://127.0.0.1:8767/?skipIntro&test) · [源码和离线包自动检查](http://127.0.0.1:8767/tools/smoke.html)
- 新浏览器默认测试全开，可直达 20 关。测试解锁、经济和结算时，在首页切到「正常体验」。两种模式分开存档，`?test` 使用独立预览档。存档位于当前浏览器，换目录、协议、端口或电脑都可能读到不同进度。
- 编辑时通过本地服务打开 `index.html`。直接双击源码入口可能受浏览器本地文件限制，特别是音频和遮罩像素读取。编辑源码不会自动更新离线包。

| 工具 | 操作 |
| --- | --- |
| 手拍 | 摇杆移手，点「拍」。遇到吊钟蚊，贴住后长按捏稳。 |
| 捕蚊钩 | 转动摇杆瞄准，按「钩」出钩。钩住炸弹后长按拆弹。遇到来回摆动的目标，在中点点按。 |
| 夜视蚊枪 | 点准星切换开镜，点「射」单发，按住连射。开镜与射击共用能量。 |
| 节拍诱蚊盒 | 推摇杆切换到亮起的盒子，收缩环到位时按拍。连线出现几只就拍几下，引信蚊按到青环蓄满。 |

桌面用方向键或 WASD 移动，空格出手。局内左上角小屋返回，设置里可换摇杆位置、大小、透明度及音量。

## 从哪里改

| 内容 | 文件或目录 |
| --- | --- |
| 启动链与共享配置 | [index.html](index.html) 决定实际加载顺序。[core/config.js](core/config.js) 管理工具、判定和节拍盒位置。 |
| 关卡、委托簿、图鉴、教学、解锁、谱面 | [gameplay/gameplay-levels.js](gameplay/gameplay-levels.js) 中的 ORDER_CHAIN、COMMISSIONS、LEVELS、agentHints、species 和 beatData。显示序号与内部 ID 不同。 |
| 关内逻辑和绘制 | [gameplay](gameplay/) 下的 iteration、polish、field-art、gameplay-skin、gameplay-pinch、gameplay-hook、gameplay-gun 和 gameplay-beat。 |
| 界面、装修、设置、结算 | [ui/art.css](ui/art.css)、[ui/estate.js](ui/estate.js)、[ui/ui-settings.js](ui/ui-settings.js)、[gameplay/gameplay-result.js](gameplay/gameplay-result.js)。 |
| 贴图、道具和命中区 | [assets/art](assets/art/)、[local-assets](local-assets/)。换人物或场景时一起核对遮罩、可交互物件和工具按钮的位置。 |
| 音频 | [core/audio.js](core/audio.js)、[core/bgm.js](core/bgm.js)、[assets/audio](assets/audio/)、[音游关卡](音游关卡/)。曲名中的序号、空格和大小写需保持一致。 |
| 历次反馈与试听 | [dist/reviews](dist/reviews/) 和 [review](review/)。早期截图、设计简报、旧关卡数及工具备份仅作追溯。 |

## 美术、音频和字体

- [本轮提交海报及河边补图](assets/sources/review13/) 包含三张 1920 × 1080 PNG 和一张判定叠图。白色区域可咬。实际运行使用 [river.webp](assets/art/ui/pass05/river.webp) 与 [river.svg](local-assets/masks/river.svg)，按整幅缩放，避免裁边导致脚踝错位。

- [方舟](assets/sources/ark/) 含 48 张原图或参考图和 45 份参数记录。[即梦](assets/sources/jimeng/) 含 58 张设计原图及独立校验表。[基础美术 PNG](assets/sources/demo2/art/) 完整保留原项目 157 张图，其中 149 张在运行美术目录有同名 WebP，另有 8 张底稿或备选图。
- [第 08 批](assets/sources/review08/) 含设置、猫咪、报纸等素材及提示词。[第 09 批](assets/sources/review09/README.md) 包括即梦三位玩偶的源配音、钱袋、枪声、室内装修原图、台词和音效来源。猫叫原录音及署名见 [cat-source.txt](assets/audio/sfx/cat-source.txt)。剪辑后的文件在 [sfx](assets/audio/sfx/)。
- [项目字体](assets/fonts/) 共 8 个字体文件。当前离线版内嵌 GameCN、OfficeNews、NightPlay、NightBold、NightRound、OfficeDisplay、OfficeCat 对应的 7 个文件。另保留 ma-shan-zheng.woff2 备用。系统回退字体由设备提供。标题和猫咪用 jinzhuan-game.ttf、miaowu-game.ttf 项目字形子集，新增文字注意缺字。现存许可文件随字体一并提交，正式发行前请核实腾祥金砖黑简、方正喵呜体及其他素材的授权范围。
- 试玩和重新打包都无需登录生成平台，无需 API 密钥。只有重新设计或剪辑时才需要对应工具。切图脚本可能用 Pillow、sharp 或 Playwright。音效制作脚本用 NumPy 和 FFmpeg。部分早期脚本会覆盖新版同名文件，先看脚本输出路径。

## 改完后重新交付

先用 `git add` 添加本次使用的新素材，尤其是新增的图片、字体、原稿和音频。打包器从 Git 已跟踪路径取清单。在不带 Git 的下载版里，它按已有 ASSETS.sha256 查找资源。

```bash
python -X utf8 tools/build_demo.py
python -X utf8 tools/pack_assets.py
python -X utf8 tools/pack_assets.py --check
```

第二步重建运行素材 ZIP 和 SHA-256 清单。最后一步只读复核全部原稿、游戏资源、离线内嵌内容与 ZIP。新资源路径若通过字符串动态拼接，检查 [打包脚本](tools/build_demo.py) 是否已识别。连同源码和素材一起提交更新后的 `dist/灭蚊事务所-V2-美术整合.html`、`dist/Mosquito-Assets.zip` 和 `ASSETS.sha256`。

在本地服务打开 [smoke.html](http://127.0.0.1:8767/tools/smoke.html) 即可检查 20 关。另有三项可选深度检查，需要 Node.js、可被 require 加载的 playwright 包和 Chrome。

```bash
node tools/check_handoff.cjs
node tools/check_beat_sync.cjs
node tools/check_record_story.cjs
node tools/check_record_story.cjs dist/灭蚊事务所-V2-美术整合.html
```

这三项依次检查双入口与内嵌媒体、五首音乐的时钟同步、唱片收集与节拍盒购买。唱片检查使用隔离的浏览器存档，分别运行源码与离线版。通关难度、整曲听感和手机多指操作仍需人工试玩。
