# 灭蚊事务所 09 原始素材与制作记录

## 配音

[即梦画布](https://jimeng.jianying.com/ai-tool/ai-canvas/58309916-4793-4dd3-923c-8c813553be2d) 保存了三条 Seed TTS 配音。下表中的文件前缀对应原音。短音直接截取首句，长句保留语气并缩短停顿。

|玩偶|音色|台词|原音前缀|
|---|---|---|---|
|小熊|憨萌福娃|唔……我还想再睡一小会儿。|dreamina-3cb|
|兔兔|糯音女孩|嘘！轻一点儿，兔兔在做梦呢！|dreamina-b8f|
|小鸭|搞怪鸭子嗓|嘎嘎！谁碰我的小尾巴啦？|dreamina-b41|

## 音效来源

以下录音在 Freesound 标注为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，使用高质量 MP3 预览。剪辑、均衡、变速、混音和气泡按钮音的制作参数保存在 `tools/sound09.py`。

- [Money Bag · PhilSavlem](https://freesound.org/people/PhilSavlem/sounds/338260/) — bag338.mp3
- [Gold Coins, Handling or Rummaging Through_01 · The_Frisbee_of_Peace](https://freesound.org/people/The_Frisbee_of_Peace/sounds/575566/) — bag575.mp3
- [Coin drop · MPTSound](https://freesound.org/people/MPTSound/sounds/552453/) — drop552.mp3
- [Single Gunshot · freemusicpromo](https://freesound.org/people/freemusicpromo/sounds/512942/) — shot512.mp3
- [Weapons_Handun_Shot · unfa](https://freesound.org/people/unfa/sounds/565130/) — shot565.mp3
- [Shaking coin bundle · theoratkin](https://freesound.org/people/theoratkin/sounds/583993/) — pouch.mp3，仅作试听备选

## 室内装修

用 `node tools/interiors09.cjs --input` 从原有场景裁出门窗参考区域并组合为 input.png。方舟 Seedream 5.5 根据 interiors.json 中的参数生成 interiors.png。运行 `node tools/interiors09.cjs` 切分九种室内组合。输出文件名的两位数字依次表示门窗和工作台档位，从 0 开始计数。
