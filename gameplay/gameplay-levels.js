// 夜晚委托逐单解锁：新客户、新工具、老客户的新委托随守夜推进陆续出现。
// 老巷卧室：第 1、2 夜手拍；购入捕蚊钩后解锁第 3 夜（拆弹），随后第 4 夜（吊钟蚊）
// 对门客厅：完成卧室第 2 夜后出现「沙发守夜」第 1 夜（手拍，避开发声玩偶与遥控器）；购入夜视蚊枪后出现第 2 夜「停电夜」
// 河边钓鱼棚：完成卧室与客厅前置后解锁，第 1~3 夜捕蚊钩逐步引入吊钟蚊、跳鱼、群聚小蚊与窄缝；第 4 夜手拍收尾
// 所有夜晚都是固定关卡配置：复玩沿用原始蚊种与波次，不追加新蚊种；新内容做成新关卡。
(function () {
  const $ = (s) => document.querySelector(s);
  const main = $('main');
  const overlay = $('#overlay');

  // 武器贴图（手拍关）与冷却上限，补上原版由商店/改造模块提供的全局量
  const handImg = new Image();
  handImg.src = 'assets/art/ui/combat/hand.webp';
  window.__weaponImages = [handImg];
  window.__weaponIndex = 0;
  window.__cdMax = function () {
    if (window.__beatMode) return 0.12;
    if (window.__hookMode) return CONFIG.hook.releaseCooldown;
    if (window.__gunMode) return (CONFIG.gun.shootCooldown || 0.38);
    return CONFIG.cooldownHand * ((window.__toolMods && window.__toolMods.hand && window.__toolMods.hand.cdMul) || 1);
  };
  window.__coinMul = 1;

  const IMG = {
    bedroomInit: 'assets/art/scenes/01-bedroom/background_final.webp',
    bedroomTurn: 'assets/art/scenes/01-bedroom/background_after_turnover.webp',
    livingroom: 'assets/art/scenes/02-livingroom/background_final.webp',
    river: 'assets/art/scenes/scene5_river/background_final.webp',
    music: 'local-assets/music-scene.webp',
  };
  const sceneImg = {};
  for (const k of Object.keys(IMG)) {
    sceneImg[k] = new Image();
    sceneImg[k].src = IMG[k];
  }

  const HAND_ICON = '<img src="assets/art/ui/combat/hand.webp" alt="">';
  const HOOK_ICON = '<img alt="" src="assets/art/ui/home/kit-hook.webp">';
  const GUN_ICON = '<img alt="" src="assets/art/ui/home/kit-gun.webp">';
  const BEAT_ICON = '<img alt="" src="assets/art/ui/home/kit-beat.webp">';
  const TOOLS = {
    hand: {
      key: 'hand', name: '手拍', short: '手拍', icon: HAND_ICON,
      desc: '摇杆移手，按「拍」拍击；小心别拍到客户皮肤。',
      how: '摇杆移手 · 拍键出掌',
    },
    hook: {
      key: 'hook', name: '捕蚊钩', short: '捕蚊钩', icon: HOOK_ICON,
      desc: '摇杆限速调角度，按「钩」伸出抓回；收线偏慢，看准再出钩。',
      how: '摇杆调角 · 钩键发射',
    },
    gun: {
      key: 'gun', name: '夜视蚊枪', short: '夜视蚊枪', icon: GUN_ICON,
      desc: '移动准星找暗处小蚊；按「射」放大看清蚊种再开火，放大耗电、耗尽要冷却回电；拟态隐身蚊只剩微弱折射疑点，准星停留可识别、放大看破；带红环预警扑人的是攻击型花蚊。',
      how: '移动准星 · 射键放大/开火',
    },
    beat: {
      key: 'beat', name: '节拍诱蚊盒', short: '诱蚊盒', icon: BEAT_ICON,
      desc: '三件旧物拼成的音律诱蚊装置：单键「拍」自动锁定最近拍点、不用选装置；各蚊型对应固定节奏动机，踩准拍点把蚊子吞掉。错拍、漏拍会吵醒听节拍入睡的音乐人。',
      how: '单键拍键 · 自动锁定最近拍点',
    },
  };

  const TOOL_KEYS = ['hand', 'hook', 'gun', 'beat'];
  // 工具技能树：每个工具 4 条分支，每条分支 3 级（逐级点亮）；效果全局生效、跨场景通用
  // 同一分支的高等级数值是最终值（不叠加），refreshToolMods 取该分支当前最高一级的 effect
  const SKILL_TREE = {
    hand: {
      purchase: 0,
      branches: [
        {
          id: 'move', short: '移动速度', name: '移动速度', desc: '手掌移动更快，走位更跟手',
          levels: [
            { cost: 18, text: '移动速度 +10%', effect: { moveMul: 1.10 } },
            { cost: 32, text: '移动速度 +22%', effect: { moveMul: 1.22 } },
            { cost: 52, text: '移动速度 +35%', effect: { moveMul: 1.35 } },
          ],
        },
        {
          id: 'range', short: '攻击范围', name: '攻击范围', desc: '扩大手拍拍击范围，更容易扫到蚊子',
          levels: [
            { cost: 20, text: '拍击范围 +4', effect: { radiusAdd: 4 } },
            { cost: 36, text: '拍击范围 +9', effect: { radiusAdd: 9 } },
            { cost: 58, text: '拍击范围 +15', effect: { radiusAdd: 15 } },
          ],
        },
        {
          id: 'acc', short: '防误伤', name: '防误伤', desc: '缩小误伤判定范围，并减少误伤扣掉的睡眠值',
          levels: [
            { cost: 22, text: '误伤范围 -8% · 扣睡 -20%', effect: { accMul: 0.92, wrongMul: 0.8 } },
            { cost: 38, text: '误伤范围 -16% · 扣睡 -40%', effect: { accMul: 0.84, wrongMul: 0.6 } },
            { cost: 60, text: '误伤范围 -25% · 扣睡 -60%', effect: { accMul: 0.75, wrongMul: 0.4 } },
          ],
        },
        {
          id: 'shock', short: '震荡', name: '震荡', desc: '拍中蚊子时震住附近其他蚊子，给下一拍争取时间',
          levels: [
            { cost: 30, text: '震住附近 0.6 秒 · 范围 48', effect: { shockRadius: 48, shockSeconds: 0.6 } },
            { cost: 52, text: '震住附近 0.85 秒 · 范围 64', effect: { shockRadius: 64, shockSeconds: 0.85 } },
            { cost: 82, text: '震住附近 1.1 秒 · 范围 82', effect: { shockRadius: 82, shockSeconds: 1.1 } },
          ],
        },
      ],
    },
    hook: {
      purchase: 50,
      branches: [
        {
          id: 'aim', short: '转动速度', name: '转动速度', desc: '提高钩爪瞄准时的摇杆转动速度上限',
          levels: [
            { cost: 18, text: '转动速度 +12%', effect: { aimMul: 1.12 } },
            { cost: 32, text: '转动速度 +24%', effect: { aimMul: 1.24 } },
            { cost: 52, text: '转动速度 +38%', effect: { aimMul: 1.38 } },
          ],
        },
        {
          id: 'reel', short: '收线速度', name: '收线速度', desc: '收线和拖回更快，抓取更从容',
          levels: [
            { cost: 20, text: '收线速度 +12%', effect: { reelMul: 1.12 } },
            { cost: 36, text: '收线速度 +26%', effect: { reelMul: 1.26 } },
            { cost: 58, text: '收线速度 +42%', effect: { reelMul: 1.42 } },
          ],
        },
        {
          id: 'grab', short: '群聚数量', name: '群聚数量', desc: '一钩拖回的群聚小蚊更多',
          levels: [
            { cost: 26, text: '群聚一钩 4 只', effect: { bonusGrab: 1 } },
            { cost: 44, text: '群聚一钩 5 只', effect: { bonusGrab: 2 } },
            { cost: 68, text: '群聚一钩 6 只', effect: { bonusGrab: 3 } },
          ],
        },
        {
          id: 'magnet', short: '抓取范围', name: '抓取范围', desc: '扩大捕蚊钩抓取判定范围，更容易钩中',
          levels: [
            { cost: 22, text: '抓取判定 +4', effect: { grabRadiusAdd: 4 } },
            { cost: 38, text: '抓取判定 +8', effect: { grabRadiusAdd: 8 } },
            { cost: 60, text: '抓取判定 +13', effect: { grabRadiusAdd: 13 } },
          ],
        },
      ],
    },
    gun: {
      purchase: 60,
      branches: [
        {
          id: 'move', short: '移动速度', name: '移动速度', desc: '准星移动更快，更容易跟上暗处的蚊子',
          levels: [
            { cost: 18, text: '准星移速 +10%', effect: { moveMul: 1.10 } },
            { cost: 32, text: '准星移速 +22%', effect: { moveMul: 1.22 } },
            { cost: 52, text: '准星移速 +35%', effect: { moveMul: 1.35 } },
          ],
        },
        {
          id: 'vision', short: '感知范围', name: '感知范围', desc: '扩大常规视角的初始夜视轮廓范围',
          levels: [
            { cost: 20, text: '感知范围 +14', effect: { visionAdd: 14 } },
            { cost: 36, text: '感知范围 +28', effect: { visionAdd: 28 } },
            { cost: 58, text: '感知范围 +44', effect: { visionAdd: 44 } },
          ],
        },
        {
          id: 'hit', short: '命中判定', name: '命中判定', desc: '扩大射击命中判定，更容易打中移动中的蚊子',
          levels: [
            { cost: 22, text: '命中判定 +5', effect: { hitRadiusAdd: 5 } },
            { cost: 38, text: '命中判定 +10', effect: { hitRadiusAdd: 10 } },
            { cost: 60, text: '命中判定 +16', effect: { hitRadiusAdd: 16 } },
          ],
        },
        {
          id: 'scare', short: '惊飞范围', name: '惊飞范围', desc: '打偏时惊飞更大范围内的蚊子，让蚊群换位后再找机会',
          levels: [
            { cost: 26, text: '惊飞范围 +18', effect: { scareAdd: 18 } },
            { cost: 44, text: '惊飞范围 +36', effect: { scareAdd: 36 } },
            { cost: 68, text: '惊飞范围 +58', effect: { scareAdd: 58 } },
          ],
        },
      ],
    },
    beat: {
      purchase: 0,
      branches: [
        {
          id: 'timing', short: '节拍容错', name: '节拍容错', desc: '放宽完美/合格判定窗口，拍得更随意也不易吵醒音乐人',
          levels: [
            { cost: 18, text: '判定窗口 +15%', effect: { windowMul: 1.15 } },
            { cost: 32, text: '判定窗口 +30%', effect: { windowMul: 1.30 } },
            { cost: 52, text: '判定窗口 +45%', effect: { windowMul: 1.45 } },
          ],
        },
        {
          id: 'calm', short: '稳睡', name: '稳睡', desc: '错拍、漏拍时少扣睡眠值',
          levels: [
            { cost: 20, text: '错拍扣睡 -15%', effect: { sleepMul: 0.85 } },
            { cost: 36, text: '错拍扣睡 -30%', effect: { sleepMul: 0.70 } },
            { cost: 58, text: '错拍扣睡 -45%', effect: { sleepMul: 0.55 } },
          ],
        },
        {
          id: 'hold', short: '长按稳定', name: '长按稳定', desc: '长按蚊所需按住时间缩短，提前松手也更宽容',
          levels: [
            { cost: 22, text: '长按需求 -12%', effect: { holdMul: 0.88 } },
            { cost: 38, text: '长按需求 -24%', effect: { holdMul: 0.76 } },
            { cost: 60, text: '长按需求 -36%', effect: { holdMul: 0.64 } },
          ],
        },
        {
          id: 'tone', short: '音律收益', name: '音律收益', desc: '连击吞蚊获得更多金币',
          levels: [
            { cost: 26, text: '吞蚊金币 +15%', effect: { coinMul: 1.15 } },
            { cost: 44, text: '吞蚊金币 +30%', effect: { coinMul: 1.30 } },
            { cost: 68, text: '吞蚊金币 +50%', effect: { coinMul: 1.50 } },
          ],
        },
      ],
    },
  };
  const UNLOCK_REP = { 7: 20 };
  // 订单出现/推进顺序：卧室 1→2，对门客厅沙发守夜插入，购入捕蚊钩/夜视蚊枪后老客户追加拆弹、吊钟、停电夜委托，再到河边，回访老卧室集齐旧物拼成节拍诱蚊盒，最后音乐人天台委托
  const ORDER_CHAIN = [1, 2, 5, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

  const LEVELS = [
    {
      no: 1,
      night: 1,
      commissionId: 'bedroom',
      key: 'hand',
      sceneId: 'bedroom',
      defaultTool: 'hand',
      client: '老巷住户 · 孩子',
      name: '老巷卧室',
      title: '初夜守夜',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '孩子刚睡着。摇杆移手、按「拍」拍击；花蚊更快、左右乱窜、躲手更灵；红环预警后会吸血，别拍到孩子的皮肤。',
      metaL: '3 波 · 21 只',
      metaR: '家蚊 / 花蚊',
      intro: '第1夜：孩子刚睡着，先拿家蚊和花蚊练练手',
      brief: ['摇杆移手，按「拍」拍蚊子', '红环是吸血预警；别拍到孩子露出的皮肤'],
      bgKey: 'bedroomInit',
      mask: 'init',
      maskActive: true,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 17 只以上', ok: (g) => g.kills >= 17 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '误伤不超过 2 次', ok: (g) => g.wrong <= 2 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 2,
      night: 2,
      commissionId: 'bedroom',
      key: 'turn',
      sceneId: 'bedroom',
      defaultTool: 'hand',
      client: '老巷住户 · 孩子（翻身后）',
      name: '老巷卧室 · 翻身后',
      title: '翻身后守夜',
      short: '翻身后',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '孩子一翻身露出小腿，蚊子也升级了：装甲蚊要拍两下，炸弹蚊手拍会引爆，离客户太近扣睡眠。',
      metaL: '3 波 · 25 只',
      metaR: '装甲蚊 / 炸弹蚊',
      intro: '第2夜：孩子翻了个身，露出小腿——蚊子升级了，装甲蚊和炸弹蚊登场',
      brief: ['装甲蚊要拍两下；炸弹蚊手拍会引爆', '别在客户皮肤附近拍爆，也别拍到露肤处'],
      bgKey: 'bedroomTurn',
      mask: 'leg',
      maskActive: true,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 21 只以上', ok: (g) => g.kills >= 21 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '误伤不超过 2 次', ok: (g) => g.wrong <= 2 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 3,
      night: 3,
      commissionId: 'bedroom',
      key: 'hookBomb',
      sceneId: 'bedroom',
      defaultTool: 'hook',
      client: '老巷住户 · 孩子（翻身后）',
      name: '老巷卧室 · 翻身后',
      title: '炸弹蚊夜袭',
      short: '拆弹夜',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '昨晚手拍的炸弹蚊会引爆伤人；今晚改指定捕蚊钩：摇杆慢调角度、按「钩」抓回，钩中的炸弹蚊会被安全拆弹。初级捕蚊钩收线慢，蚊子先给少量。',
      metaL: '3 波 · 20 只',
      metaR: '家蚊 / 花蚊 / 炸弹蚊',
      intro: '第3夜：昨晚炸弹蚊手拍会引爆——今晚换捕蚊钩，钩中它就是安全拆弹；收线较慢，蚊子不多，慢慢瞄准',
      brief: ['捕蚊钩：摇杆调角度，按「钩」伸出抓回', '钩中炸弹蚊=安全拆弹；别碰易碎品'],
      bgKey: 'bedroomTurn',
      mask: 'leg',
      maskActive: true,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 17 只以上', ok: (g) => g.kills >= 17 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
        { label: '安全拆弹 3 只以上', ok: (g) => g.bombs >= 3 },
      ],
    },
    {
      no: 4,
      night: 4,
      commissionId: 'bedroom',
      key: 'hookBell',
      sceneId: 'bedroom',
      defaultTool: 'hook',
      client: '老巷住户 · 孩子（翻身后）',
      name: '老巷卧室 · 翻身后',
      title: '吊钟夜袭',
      short: '吊钟夜',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '吊钟蚊悬在床头高处轻轻晃铃（摆幅小、数量少），不叮人，但铃响声波会吵醒孩子。作为河边钓鱼棚的前置学习：摇杆调角度，在铃声扩散前钩中它打断；钩中后要连按「钩」把晃铃的它拉稳，收线才会恢复正常速度。花蚊也混在蚊群里乱窜。',
      metaL: '3 波 · 21 只',
      metaR: '吊钟蚊 / 花蚊 / 家蚊',
      intro: '第4夜：吊钟蚊在高处轻轻晃铃，数量不多——听铃响提前瞄准，钩中后连按「钩」拉稳收线',
      brief: ['吊钟蚊晃铃时，用捕蚊钩在声波扩散前钩中它打断', '钩中后连按「钩」把拉锯进度拉满，收线才恢复正常；铃响没打断会扣睡眠'],
      bgKey: 'bedroomTurn',
      mask: 'leg',
      maskActive: true,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 18 只以上', ok: (g) => g.kills >= 18 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
        { label: '被铃声吵到不超过 2 次', ok: (g) => g.waveHits <= 2 },
      ],
    },
    {
      no: 5,
      night: 1,
      commissionId: 'livingroom',
      key: 'livingA',
      sceneId: 'livingroom',
      defaultTool: 'hand',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '沙发守夜',
      short: '客厅',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '对门邻居加班回来在沙发上睡着了。货架上的小熊、兔子、小鸭玩偶和沙发旁的遥控器都不能拍到——一拍到就会发出噪音吵醒客户、扣睡眠值；摇杆移手，按「拍」清蚊，拍击时绕开它们。',
      metaL: '3 波 · 18 只',
      metaR: '家蚊 / 花蚊 / 发声玩偶',
      intro: '客厅第1夜：对门邻居在沙发上睡着了——清蚊时绕开货架上的发声玩偶和手边的遥控器，拍到会发出噪音扣睡眠',
      brief: ['手拍清蚊，绕开玩偶和遥控器', '拍到发声物会发出噪音、扣睡眠'],
      bgKey: 'livingroom',
      mask: 'none',
      maskActive: false,
      skin: { x: 605, y: 372, r: 40 },
      arm: { x: 392, y: 449, r: 26 },
      noises: [
        { name: '小熊玩偶', x: 333, y: 156, r: 34, sleep: 6, kind: 'toy' },
        { name: '兔子玩偶', x: 462, y: 206, r: 30, sleep: 6, kind: 'toy' },
        { name: '小鸭玩偶', x: 572, y: 168, r: 30, sleep: 6, kind: 'toy' },
        { name: '遥控器', x: 713, y: 388, r: 30, sleep: 8, kind: 'remote' },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 14 只以上', ok: (g) => g.kills >= 14 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '噪音触发不超过 1 次', ok: (g) => (g.noiseHits || 0) <= 1 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 6,
      night: 2,
      commissionId: 'livingroom',
      key: 'livingBlackout',
      sceneId: 'livingroom',
      defaultTool: 'gun',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '停电夜',
      short: '停电夜',
      tool: '夜视蚊枪',
      toolHtml: GUN_ICON,
      desc: '停电客厅一片漆黑：90 秒清光 12 只暗处小蚊。按「射」放大看清蚊种再开火，放大耗电、耗尽要冷却回电；隐身蚊静止时只剩微弱折射疑点，准星停留可识别、放大看破拟态；末波有 1 只带红环声纹的攻击型花蚊，扑人前会先出声纹预警。书架暗格下沿留着前夜拍落的旧镜圈，镜片里找到它可开启旧物收集，集齐三件旧物将拼成新工具「节拍诱蚊盒」；炸弹蚊离客户远打爆可闪光照亮暗处，贴近客户爆炸会扣睡眠。',
      metaL: '3 波 · 12 只 · 限时 90 秒',
      metaR: '夜视找茬 / 隐身蚊 / 炸弹闪光',
      intro: '停电夜客厅漆黑：90 秒清光 12 只；按「射」放大找蚊；镜片里留意前夜拍落的旧镜圈；炸弹离客户远打爆会闪光',
      brief: ['90 秒清光 12 只 · 按「射」放大看清蚊种，耗电耗尽会冷却；炸弹远离客户打爆可照亮暗处、贴近客户会扣睡眠', '隐身蚊只剩微弱折射；红环攻击型花蚊扑人前先出声纹；书架暗格下沿有前夜拍落的旧镜圈反光'],
      bgKey: 'livingroom',
      mask: 'none',
      maskActive: false,
      blackout: true,
      noBite: true,
      timeLimit: 90,
      skin: { x: 605, y: 372, r: 40 },
      arm: { x: 392, y: 449, r: 26 },
      noises: [
        { name: '小熊玩偶', x: 333, y: 156, r: 34, sleep: 6, kind: 'toy' },
        { name: '兔子玩偶', x: 462, y: 206, r: 30, sleep: 6, kind: 'toy' },
        { name: '小鸭玩偶', x: 572, y: 168, r: 30, sleep: 6, kind: 'toy' },
        { name: '遥控器', x: 713, y: 388, r: 30, sleep: 8, kind: 'remote' },
      ],
      obstacles: [
        { name: '台灯旁', x: 108, y: 262, r: 26 },
        { name: '书架暗格', x: 650, y: 252, r: 28 },
        { name: '窗帘边', x: 838, y: 300, r: 28 },
      ],
      treasures: [
        { name: '前夜拍落的黄铜镜圈', short: '镜圈', kind: 'coin', relic: 'ring', x: 600, y: 284, value: 3, obvious: true },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '找回旧物 1 件', ok: (g) => (g.hiddenFound || 0) >= 1 },
        { label: '睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '零噪音', ok: (g) => (g.noiseHits || 0) === 0 },
        { label: '零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 7,
      night: 1,
      commissionId: 'river',
      key: 'riverBell',
      sceneId: 'river',
      defaultTool: 'hook',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '钓鱼棚初夜',
      short: '初夜',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '河边钓鱼棚第一夜：捕蚊钩只面对零星家蚊和少量吊钟蚊，先把节奏放慢。桌上只有一盏易碎的马灯——捕蚊钩碰倒不扣睡眠，但结算时要赔钱。收线速度已经调快。',
      metaL: '3 波 · 17 只',
      metaR: '家蚊 / 吊钟蚊 / 马灯',
      intro: '第1夜：河边钓鱼棚——先认吊钟蚊和马灯，捕蚊钩收线已经调快，慢慢瞄准',
      brief: ['捕蚊钩：摇杆调角度，按「钩」发射抓回', '吊钟蚊响铃要在声波扩散前钩中，钩中后连按「钩」拉稳；别碰倒马灯'],
      bgKey: 'river',
      mask: 'none',
      maskActive: false,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 14 只以上', ok: (g) => g.kills >= 14 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '被铃声吵到不超过 1 次', ok: (g) => g.waveHits <= 1 },
        { label: '易碎品全部完好', ok: (g) => g.broke === 0 },
      ],
    },
    {
      no: 8,
      night: 2,
      commissionId: 'river',
      key: 'riverFish',
      sceneId: 'river',
      defaultTool: 'hook',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '鱼跃之夜',
      short: '跳鱼夜',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '第二夜：吊钟蚊仍只有寥寥几只，水面开始有鱼跳出来。看到水花预兆和虚线轨迹就把捕蚊钩提前对准它——等鱼真正出水后看准鱼身出钩，钩中拖回加薪资。马灯和水瓶是易碎品，碰倒不扣睡眠，结算时赔钱。',
      metaL: '3 波 · 17 只 + 跳鱼',
      metaR: '家蚊 / 吊钟蚊 / 跳鱼 / 易碎品',
      intro: '第2夜：水面有跳鱼了——看到水花预兆和虚线圈，提前把捕蚊钩对准它',
      brief: ['看到水花和虚线轨迹就提前对准，等鱼出水后看准鱼身再出钩', '马灯、水瓶碰倒只赔钱不扣睡眠'],
      bgKey: 'river',
      mask: 'none',
      maskActive: false,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
        { name: '水瓶', x: 511, y: 292, r: 18, penalty: 5 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 14 只以上', ok: (g) => g.kills >= 14 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '钩到跳鱼 1 条以上', ok: (g) => g.fishCaught >= 1 },
        { label: '易碎品全部完好', ok: (g) => g.broke === 0 },
      ],
    },
    {
      no: 9,
      night: 3,
      commissionId: 'river',
      key: 'riverFlock',
      sceneId: 'river',
      defaultTool: 'hook',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '群蚊夜袭',
      short: '群聚夜',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '第三夜：群聚小蚊会一小群一小群出现，一钩只能拖回几只，分几次清完；木棚两处窄缝里也藏了蚊子，要正对角缝口才钩得到。吊钟蚊、跳鱼依旧在，易碎品多了收音机——碰倒只赔钱不扣睡眠。',
      metaL: '3 波 · 18 只 + 群聚',
      metaR: '群聚小蚊 / 窄缝 / 跳鱼 / 易碎品',
      intro: '第3夜：群聚小蚊和窄缝登场——一小群分几次钩，缝里的蚊子要正对角缝口',
      brief: ['群聚小蚊分几次钩；窄缝要正对角缝口才钩得到', '吊钟蚊、跳鱼和易碎品都还在'],
      bgKey: 'river',
      mask: 'none',
      maskActive: false,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      gaps: [
        { name: '帐缝', x: 430, y: 182, w: 64, h: 18, tol: 0.12 },
        { name: '芦苇缝', x: 628, y: 232, w: 70, h: 18, tol: 0.12 },
      ],
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
        { name: '水瓶', x: 511, y: 292, r: 18, penalty: 5 },
        { name: '收音机', x: 86, y: 452, r: 20, penalty: 6 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 20 只以上', ok: (g) => g.kills >= 20 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '易碎品全部完好', ok: (g) => g.broke === 0 },
        { label: '窄缝钩出 2 只以上', ok: (g) => g.gapCaught >= 2 },
      ],
    },
    {
      no: 10,
      night: 4,
      commissionId: 'river',
      key: 'riverHand',
      sceneId: 'river',
      defaultTool: 'hand',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '手拍收尾夜',
      short: '手拍夜',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '捕蚊钩忙了三夜，最后一夜老钓客让你直接上手拍：只剩零星家蚊、花蚊和两小群群聚小蚊，一拍能同时扫到好几只。棚里的马灯、水瓶、收音机还在——手拍拍倒不扣睡眠，但结算时照样赔钱。这一夜不安排跳鱼和窄缝。',
      metaL: '3 波 · 18 只 + 群聚',
      metaR: '群聚小蚊 / 花蚊 / 易碎品',
      intro: '第4夜：河边收尾——最后一晚改用手拍，小心别拍倒棚里的易碎品',
      brief: ['手拍收尾：一拍能扫到好几只', '别拍倒棚里的马灯、水瓶和收音机（结算赔钱）'],
      bgKey: 'river',
      mask: 'none',
      maskActive: false,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
        { name: '水瓶', x: 511, y: 292, r: 18, penalty: 5 },
        { name: '收音机', x: 86, y: 452, r: 20, penalty: 6 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 22 只以上', ok: (g) => g.kills >= 22 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '易碎品全部完好', ok: (g) => g.broke === 0 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 11,
      night: 5,
      commissionId: 'bedroom',
      key: 'bedroomRevisit',
      sceneId: 'bedroom',
      defaultTool: 'gun',
      client: '老巷住户 · 回访',
      name: '老巷卧室',
      title: '回访·拾遗夜',
      short: '拾遗夜',
      tool: '夜视蚊枪',
      toolHtml: GUN_ICON,
      desc: '完成河边委托后的老宅回访：卧室再次停电，改用夜视蚊枪在 70 秒内清光 7 只家蚊与炸弹蚊。这一夜不堆蚊群，重点是用镜片找回前几夜守夜时碰落、滚进暗角的两件旧镜零件——窗台缝、衣柜角各有一点反光疑点；炸弹离客户远打爆可闪光照亮附近藏物，贴近客户炸会扣睡眠。连同停电夜找回的黄铜镜圈共三件，拼成新工具「节拍诱蚊盒」：按节拍吸引、吞掉蚊子，去天台录音棚接音乐人的委托。',
      metaL: '2 种蚊 · 3 波 7 只 · 限时 70 秒',
      metaR: '旧物寻回 / 炸弹闪光 / 拼装新工具',
      intro: '回访老巷卧室：70 秒清光 7 只；镜片找回前几夜碰落的两件旧镜零件，集齐三件拼成新工具「节拍诱蚊盒」',
      brief: ['70 秒清光 7 只 · 家蚊与炸弹蚊；炸弹远离客户打爆可闪光照明，贴近客户会扣睡眠', '镜片找前几夜滚进窗台缝与衣柜角的调节钥匙、旧镜片；连同停电夜镜圈共 3 件，拼成节拍诱蚊盒'],
      bgKey: 'bedroomTurn',
      mask: 'none',
      maskActive: false,
      blackout: true,
      noBite: true,
      timeLimit: 70,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      obstacles: [
        { name: '床头灯', x: 334, y: 282, r: 26 },
        { name: '窗帘边', x: 460, y: 238, r: 28 },
        { name: '衣柜角', x: 886, y: 350, r: 26 },
      ],
      treasures: [
        { name: '前几夜滚进窗台缝的调节钥匙', short: '钥匙', kind: 'key', relic: 'key', x: 746, y: 300, value: 4 },
        { name: '守夜碰落到衣柜角的旧镜片', short: '镜片', kind: 'gem', relic: 'lens', x: 852, y: 316, value: 5 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '找回旧物 2 件', ok: (g) => (g.hiddenFound || 0) >= 2 },
        { label: '睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '限时剩余 ≥ 15 秒', ok: (g) => (g.timeLeft || 0) >= 15 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 12,
      night: 1,
      commissionId: 'music',
      key: 'musicA',
      sceneId: 'music',
      defaultTool: 'beat',
      client: '天台录音棚 · 音乐人',
      name: '天台录音棚',
      title: '节拍初夜',
      short: '节拍初夜',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '第四个委托人——天台录音棚的音乐人，要听着节拍才能入睡。三件旧物拼成的节拍诱蚊盒会发出声波把蚊子从夜空引来：蚊群从夜空飞入、绕盒盘旋，临近拍点沿螺旋收拢到盒口上方，目标圈亮起时按「拍」——单键自动锁定最近的拍点，不用选装置。这一夜只有混音台一台装置，先认熟三种节奏动机：单蚊稀疏一拍、装甲蚊连拍两下「咚 · 咚」、四只群聚蚊连拍三下「哒哒哒」逐只吞掉。结尾还会以单台预告一次分裂蚊的「一 + 二」：拍一下分成两只，再连拍两下——明晚双轨再正式换位。空拍、漏拍会让蚊子扑向音乐人，扣睡眠值。',
      metaL: '单乐段 · 18 只 · 80 BPM',
      metaR: '单蚊 / 装甲二连 / 群聚三连 / 分裂预告',
      intro: '天台录音棚第1夜：单键「拍」自动命中最近拍点；先练单蚊一拍、装甲二连、群聚三连，结尾预告分裂「一 + 二」',
      brief: ['目标圈亮起、收缩环落到圈上时按「拍」，单键自动命中最近拍点', '装甲蚊连拍两下「咚 · 咚」；群聚蚊聚成一团后连拍三下「哒哒哒」逐只吞掉', '结尾分裂蚊预告：拍一下分成两只，再连拍两下「一 + 二」；漏拍、空拍会吵醒音乐人'],
      bgKey: 'music',
      mask: 'none',
      maskActive: false,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        waves: [
          {
            name: '单拍 · 装甲', theme: 'intro', devices: 1, bpm: 80, energy: 0.4,
            phrases: [
              { t: 'single', b: 2, d: 0 }, { t: 'single', b: 4, d: 0 }, { t: 'single', b: 6, d: 0 },
              { t: 'armor', b: 8, d: 0 }, { t: 'single', b: 11, d: 0 }, { t: 'cluster', b: 13, d: 0, n: 4 },
              { t: 'single', b: 16, d: 0 }, { t: 'armor', b: 18, d: 0 }, { t: 'cluster', b: 21, d: 0, n: 4 },
              { t: 'split', b: 24, d: 0, to: 0 }
            ],
          },
        ],
      },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '剩余睡眠 ≥ 75', ok: (g) => g.sleep >= 75 },
        { label: '错拍/漏拍不超过 2 次', ok: (g) => (g.beatMiss || 0) <= 2 },
        { label: '最高连击 ≥ 10', ok: (g) => (g.beatComboMax || 0) >= 10 },
        { label: '完美踩拍 ≥ 9 次', ok: (g) => (g.beatPerfect || 0) >= 9 },
      ],
    },
    {
      no: 13,
      night: 2,
      commissionId: 'music',
      key: 'musicB',
      sceneId: 'music',
      defaultTool: 'beat',
      client: '天台录音棚 · 音乐人',
      name: '天台录音棚',
      title: '双轨换位',
      short: '双轨换位',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的第二夜：沙发靠背亮起第二台诱蚊盒，双轨一左一右来回应答。单键「拍」会自动命中最近的可拍装置，视觉焦点也跟着跳到那一台，不用再拿摇杆选位。分裂蚊正式登场：先在昨晚的单台预告里练过「一 + 二」，今晚先在一侧拍一下，它一分为二沿弧线飞向另一台装置，到位后再跟拍两下。单蚊稀疏一拍、装甲二连、群聚三连与分裂「一 + 二」混在同一段里，留白与成串交替，节拍 86 BPM。',
      metaL: '单乐段 · 16 只 · 86 BPM',
      metaR: '双轨应答 / 分裂蚊 / 群聚',
      intro: '天台录音棚第2夜：双轨交替，按「拍」自动命中最近拍点；分裂蚊拍一下后飞到另一台再跟拍两下',
      brief: ['单键自动命中最近拍点，两台装置不用手动切换', '分裂蚊：拍一下 → 小蚊沿弧线飞向另一台 → 到位后跟拍两下', '单蚊、装甲、群聚、分裂混编，听留白与成串拍'],
      bgKey: 'music',
      mask: 'none',
      maskActive: false,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        waves: [
          {
            name: '双轨 · 分裂', theme: 'verse', devices: 2, bpm: 86, energy: 0.55,
            phrases: [
              { t: 'single', b: 2, d: 0 }, { t: 'single', b: 4, d: 1 }, { t: 'cluster', b: 6, d: 0, n: 4 },
              { t: 'split', b: 9, d: 1, to: 0 }, { t: 'single', b: 13, d: 0 }, { t: 'armor', b: 15, d: 1 },
              { t: 'split', b: 18, d: 0, to: 1 }, { t: 'single', b: 22, d: 1 }, { t: 'cluster', b: 24, d: 0, n: 4 },
              { t: 'single', b: 27, d: 1 }
            ],
          },
        ],
      },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '剩余睡眠 ≥ 75', ok: (g) => g.sleep >= 75 },
        { label: '错拍/漏拍不超过 2 次', ok: (g) => (g.beatMiss || 0) <= 2 },
        { label: '最高连击 ≥ 12', ok: (g) => (g.beatComboMax || 0) >= 12 },
        { label: '完美踩拍 ≥ 11 次', ok: (g) => (g.beatPerfect || 0) >= 11 },
      ],
    },
    {
      no: 14,
      night: 3,
      commissionId: 'music',
      key: 'musicC',
      sceneId: 'music',
      defaultTool: 'beat',
      client: '天台录音棚 · 音乐人',
      name: '天台录音棚',
      title: '连线合奏',
      short: '连线合奏',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的第三夜：先双轨连线，再升到四台诱蚊盒齐奏。新蚊型连线蚊：四只花蚊从夜空排成一条斜线，拍点一到整排滑到盒口，沿连线逐只连拍四下，每拍吞掉一只。四轨段里单蚊、装甲、分裂、群聚和连线在四台装置之间来回应答，节拍从 86 提到 92 BPM；按「拍」依旧自动命中最近的拍点，视觉焦点自动跟随，不用选装置。',
      metaL: '双乐章 · 33 只 · 86→92 BPM',
      metaR: '连线四连拍 / 四轨应答 / 提速',
      intro: '天台录音棚第3夜：连线花蚊排成一排后依次连拍四下；第二乐章四台齐奏、提速到 92 BPM',
      brief: ['连线蚊：四只花蚊沿斜线排开，拍点起沿连线逐只连拍四下带走', '第二乐章四台齐奏、86→92 BPM，视觉焦点自动跟到最近的亮环', '单键「拍」自动命中最近拍点，不用摇杆选装置；别抢拍也别漏拍'],
      bgKey: 'music',
      mask: 'none',
      maskActive: false,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        waves: [
          {
            name: '连线 · 双轨', theme: 'verse', devices: 2, bpm: 86, energy: 0.55,
            phrases: [
              { t: 'line', b: 2, d: 0, n: 4 }, { t: 'single', b: 7, d: 1 }, { t: 'armor', b: 9, d: 0 },
              { t: 'cluster', b: 12, d: 1, n: 4 }, { t: 'line', b: 15, d: 0, n: 4 }, { t: 'single', b: 20, d: 1 }
            ],
          },
          {
            name: '四轨 · 合奏', theme: 'drop', devices: 4, bpm: 92, energy: 0.8,
            phrases: [
              { t: 'single', b: 2, d: 0 }, { t: 'armor', b: 4, d: 1 }, { t: 'cluster', b: 7, d: 2, n: 4 },
              { t: 'split', b: 10, d: 3, to: 1 }, { t: 'line', b: 14, d: 0, n: 4 }, { t: 'single', b: 19, d: 2 },
              { t: 'armor', b: 21, d: 3 }, { t: 'cluster', b: 24, d: 1, n: 4 }, { t: 'split', b: 27, d: 2, to: 0 }
            ],
          },
        ],
      },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '错拍/漏拍不超过 2 次', ok: (g) => (g.beatMiss || 0) <= 2 },
        { label: '最高连击 ≥ 16', ok: (g) => (g.beatComboMax || 0) >= 16 },
        { label: '完美踩拍 ≥ 15 次', ok: (g) => (g.beatPerfect || 0) >= 15 },
      ],
    },
    {
      no: 15,
      night: 4,
      commissionId: 'music',
      key: 'musicD',
      sceneId: 'music',
      defaultTool: 'beat',
      client: '天台录音棚 · 音乐人',
      name: '天台录音棚',
      title: '引信长按',
      short: '引信长按',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的第四夜：绑着引信的炸弹蚊登场，要按住「拍」不放，直到蚊群身上的青色蓄力环走满一圈，提前松手会断按扣睡眠。长按蚊按住两拍，期间不会夹别的拍点；其余蚊型按节奏动机轮流上场：单蚊一拍、装甲二连、群聚三连、分裂「一 + 二」、连线四连拍。前半段双轨找手感，后半段四轨同时亮起，BPM 从 90 升到 94；单键自动命中最近的拍点，不用选装置。',
      metaL: '双乐章 · 29 只 · 90→94 BPM',
      metaR: '长按蓄力 / 蚊型动机 / 四轨',
      intro: '天台录音棚第4夜：长按蚊按住「拍」不放直到青色蓄力环走满；各蚊型动机更完整',
      brief: ['长按蚊按住「拍」不放直到蓄力环绕满一圈，提前松手会断按', '各蚊型节奏动机：单蚊一拍、装甲「咚 · 咚」、群聚「哒哒哒」、连线四连拍', '第二乐章四台齐奏、90→94 BPM；按「拍」自动命中最近拍点'],
      bgKey: 'music',
      mask: 'none',
      maskActive: false,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        waves: [
          {
            name: '长按 · 动机', theme: 'break', devices: 2, bpm: 90, energy: 0.45,
            phrases: [
              { t: 'hold', b: 2, d: 0, hold: 2 }, { t: 'single', b: 6, d: 1 }, { t: 'armor', b: 8, d: 0 },
              { t: 'cluster', b: 11, d: 1, n: 4 }, { t: 'hold', b: 14, d: 0, hold: 2 }, { t: 'single', b: 18, d: 1 },
              { t: 'split', b: 20, d: 0, to: 1 }, { t: 'single', b: 24, d: 1 }
            ],
          },
          {
            name: '长按 · 四轨', theme: 'drop2', devices: 4, bpm: 94, energy: 0.8,
            phrases: [
              { t: 'hold', b: 2, d: 1, hold: 2 }, { t: 'single', b: 6, d: 0 }, { t: 'cluster', b: 8, d: 3, n: 4 },
              { t: 'split', b: 11, d: 1, to: 2 }, { t: 'armor', b: 14, d: 0 }, { t: 'line', b: 17, d: 3, n: 4 },
              { t: 'hold', b: 22, d: 2, hold: 2 }, { t: 'cluster', b: 26, d: 1, n: 4 }, { t: 'single', b: 29, d: 3 }
            ],
          },
        ],
      },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '错拍/漏拍不超过 1 次', ok: (g) => (g.beatMiss || 0) <= 1 },
        { label: '最高连击 ≥ 15', ok: (g) => (g.beatComboMax || 0) >= 15 },
        { label: '完美踩拍 ≥ 15 次', ok: (g) => (g.beatPerfect || 0) >= 15 },
      ],
    },
    {
      no: 16,
      night: 5,
      commissionId: 'music',
      key: 'musicE',
      sceneId: 'music',
      defaultTool: 'beat',
      client: '天台录音棚 · 音乐人',
      name: '天台录音棚',
      title: '安眠终章',
      short: '安眠终章',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的终章，也是整首真实曲目《The Arcade Swat》的完整演出：保持原曲 120 BPM、127 秒、11 个乐段，按真实鼓点逐拍落谱，只把谱面密度降下来，让每一处鼓点都听得清、看得见。单键「拍」自动命中最近拍点，彻底不用摇杆选位；合成节拍音全部关闭，耳朵里只有原曲。同一种鼓点固定对应同一种蚊型：孤立底鼓是单蚊，连续两拍重击是装甲蚊，三到四拍连续底鼓是连线蚊，三个连续八分是群聚蚊，重拍接后半拍双击是分裂蚊，军鼓/镲滚奏是长按蚊；只有旋律与沙锤、没有鼓点的前奏、断拍、呼吸与留白里不出蚊。前奏入夜先听；引子底鼓登场；霓虹拍点降下四轨齐鸣；月光断拍、云隙呼吸、静夜留白随鼓点起落稀疏出手；星浪主歌与变奏层层加码；蓄势过门用滚奏长按推进；终曲安眠四轨全开；尾奏一拍道晚安。舞台夜色、灯光、均衡器、镜头摇摆与烟花随乐段切换：霓虹粉、星浪橙、极光青、月光蓝……',
      metaL: '全曲 127 秒 · 120 BPM · 11 乐段',
      metaR: 'The Arcade Swat / 真实鼓点落谱',
      intro: '天台录音棚第5夜终章：The Arcade Swat 全曲（120 BPM · 11 乐段），鼓点对应蚊型、安静段落不出蚊，单键「拍」跟着音乐稳稳拍完整首',
      brief: ['同一种鼓点固定对应同一种蚊型：孤立底鼓=单蚊 / 二连重击=装甲 / 三或四连底鼓=连线 / 三连八分=群聚 / 重拍接后半拍双击=分裂 / 军鼓滚奏=长按', '前奏、月光断拍、云隙呼吸与静夜留白里只有旋律与沙锤时不出蚊——安静时不出手，有鼓点再打', '单键「拍」自动锁定最近拍点，不用摇杆选位；只保留原曲，没有额外命中音；11 乐段舞台主题随音乐切换'],
      bgKey: 'music',
      mask: 'none',
      maskActive: false,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        audio: 'The_Arcade_Swat.mp3',
        audioOffset: 0,
        waves: [
          {
            name: '前奏 · 入夜', theme: 'intro', devices: 1, bpm: 120, startBeat: 0.1, beats: 16, energy: 0.22,
            phrases: [],
          },
          {
            name: '引子 · 底鼓登场', theme: 'verse', devices: 2, bpm: 120, startBeat: 16.1, beats: 16, energy: 0.5,
            phrases: [
              { t: 'line', b: 0, d: 0, n: 4 },
              { t: 'line', b: 4, d: 1, n: 4 },
              { t: 'armor', b: 8, d: 0 },
              { t: 'split', b: 10, d: 1, to: 0 },
              { t: 'cluster', b: 12, d: 1 },
              { t: 'armor', b: 14, d: 0 },
            ],
          },
          {
            name: '霓虹 · 拍点降下', theme: 'drop', devices: 4, bpm: 120, startBeat: 32.1, beats: 32, energy: 0.86,
            phrases: [
              { t: 'line', b: 0, d: 0, n: 3 },
              { t: 'cluster', b: 5, d: 1 },
              { t: 'cluster', b: 9, d: 2 },
              { t: 'cluster', b: 14, d: 3 },
              { t: 'line', b: 16, d: 2, n: 3 },
              { t: 'cluster', b: 21, d: 0 },
              { t: 'cluster', b: 25, d: 1 },
              { t: 'armor', b: 30, d: 3 },
            ],
          },
          {
            name: '月光 · 断拍', theme: 'break', devices: 2, bpm: 120, startBeat: 64.1, beats: 16, energy: 0.32,
            phrases: [
              { t: 'single', b: 0, d: 0 },
              { t: 'line', b: 8, d: 1, n: 4 },
              { t: 'cluster', b: 12, d: 0 },
              { t: 'cluster', b: 13.5, d: 1 },
            ],
          },
          {
            name: '星浪 · 主歌', theme: 'drop2', devices: 4, bpm: 120, startBeat: 80.1, beats: 32, energy: 0.88,
            phrases: [
              { t: 'armor', b: 0, d: 0 },
              { t: 'single', b: 3, d: 2 },
              { t: 'line', b: 4, d: 1, n: 3 },
              { t: 'single', b: 8, d: 3 },
              { t: 'armor', b: 13, d: 0 },
              { t: 'armor', b: 16, d: 1 },
              { t: 'single', b: 19, d: 3 },
              { t: 'line', b: 20, d: 2, n: 3 },
              { t: 'single', b: 24, d: 0 },
            ],
          },
          {
            name: '星浪 · 变奏', theme: 'drop2', devices: 4, bpm: 120, startBeat: 112.1, beats: 32, energy: 0.9,
            phrases: [
              { t: 'armor', b: 0, d: 0 },
              { t: 'single', b: 3, d: 2 },
              { t: 'single', b: 4, d: 1 },
              { t: 'single', b: 6, d: 3 },
              { t: 'armor', b: 8, d: 1 },
              { t: 'single', b: 11, d: 0 },
              { t: 'single', b: 12, d: 2 },
              { t: 'single', b: 14, d: 3 },
              { t: 'armor', b: 16, d: 2 },
              { t: 'single', b: 19, d: 0 },
              { t: 'single', b: 20, d: 1 },
              { t: 'single', b: 22, d: 3 },
              { t: 'armor', b: 24, d: 3 },
              { t: 'single', b: 27, d: 1 },
              { t: 'single', b: 28, d: 0 },
              { t: 'single', b: 30, d: 2 },
            ],
          },
          {
            name: '云隙 · 呼吸', theme: 'break', devices: 2, bpm: 120, startBeat: 144.1, beats: 32, energy: 0.32,
            phrases: [
              { t: 'single', b: 0, d: 0 },
              { t: 'single', b: 5.5, d: 1 },
              { t: 'single', b: 6.5, d: 0 },
              { t: 'single', b: 8, d: 1 },
              { t: 'single', b: 11.5, d: 0 },
              { t: 'single', b: 12.5, d: 1 },
              { t: 'single', b: 13.5, d: 0 },
              { t: 'single', b: 16, d: 1 },
              { t: 'single', b: 21.5, d: 0 },
              { t: 'single', b: 22.5, d: 1 },
              { t: 'single', b: 24, d: 0 },
              { t: 'single', b: 27.5, d: 1 },
              { t: 'single', b: 28.5, d: 0 },
              { t: 'single', b: 29.5, d: 1 },
              { t: 'single', b: 31, d: 0 },
            ],
          },
          {
            name: '静夜 · 留白', theme: 'intro', devices: 2, bpm: 120, startBeat: 176.1, beats: 32, energy: 0.2,
            phrases: [
              { t: 'single', b: 0, d: 0 },
              { t: 'single', b: 2.5, d: 0 },
              { t: 'single', b: 3, d: 1 },
              { t: 'single', b: 10.5, d: 0 },
              { t: 'single', b: 11, d: 1 },
              { t: 'single', b: 18.5, d: 0 },
            ],
          },
          {
            name: '蓄势 · 过门', theme: 'build', devices: 4, bpm: 120, startBeat: 208.1, beats: 16, energy: 0.82,
            phrases: [
              { t: 'armor', b: 2.5, d: 0 },
              { t: 'hold', b: 4, d: 3, hold: 2.5 },
              { t: 'armor', b: 8, d: 1 },
              { t: 'cluster', b: 10, d: 2 },
              { t: 'cluster', b: 12, d: 0 },
              { t: 'cluster', b: 13.5, d: 3 },
            ],
          },
          {
            name: '终曲 · 安眠', theme: 'finale', devices: 4, bpm: 120, startBeat: 224.1, beats: 24, energy: 0.98,
            phrases: [
              { t: 'armor', b: 0, d: 0 },
              { t: 'single', b: 3, d: 2 },
              { t: 'line', b: 4, d: 1, n: 3 },
              { t: 'single', b: 8, d: 3 },
              { t: 'armor', b: 13, d: 2 },
              { t: 'armor', b: 16, d: 3 },
              { t: 'single', b: 19, d: 1 },
              { t: 'line', b: 20, d: 0, n: 3 },
            ],
          },
          {
            name: '尾奏 · 晚安', theme: 'outro', devices: 2, bpm: 120, startBeat: 248.1, beats: 6, energy: 0.2,
            phrases: [
              { t: 'single', b: 0, d: 0 },
            ],
          },
        ],
      },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '剩余睡眠 ≥ 65', ok: (g) => g.sleep >= 65 },
        { label: '错拍/漏拍不超过 2 次', ok: (g) => (g.beatMiss || 0) <= 2 },
        { label: '最高连击 ≥ 30', ok: (g) => (g.beatComboMax || 0) >= 30 },
        { label: '完美踩拍 ≥ 50 次', ok: (g) => (g.beatPerfect || 0) >= 50 },
      ],
    },
  ];

  // 委托单按「委托人 + 场景」收纳，每张单包含若干个夜晚关卡
  const COMMISSIONS = [
    {
      id: 'bedroom',
      sceneId: 'bedroom',
      client: '老巷住户 · 孩子',
      name: '老巷卧室',
      title: '老巷住户的守夜委托',
      bgKey: 'bedroomInit',
      desc: '同一间卧室、同一个孩子：第 1、2 夜用手拍守夜（露头→翻身后），第 2 夜手拍炸弹蚊会引爆伤人；第 3 夜改指定较慢的捕蚊钩，钩中炸弹蚊可安全拆弹；第 4 夜吊钟蚊夜闹，继续用捕蚊钩在声波扩散前打断它。完成河边委托后追加第 5 夜「回访·拾遗夜」：老宅再次停电，改用夜视蚊枪清光少量家蚊与炸弹蚊，借镜片找回前几夜碰落、滚进窗台缝与衣柜角的两件旧镜零件，连同停电夜找到的黄铜镜圈共三件，拼成新工具「节拍诱蚊盒」。',
      nights: [1, 2, 3, 4, 11],
    },
    {
      id: 'livingroom',
      sceneId: 'livingroom',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '对门邻居的守夜委托',
      bgKey: 'livingroom',
      desc: '卧室第 2 夜之后出现的新委托：对门邻居加班回来在沙发上睡着了。第 1 夜「沙发守夜」指定手拍，拍到发声玩偶和遥控器会发出噪音扣睡眠；第 2 夜「停电夜」改用夜视蚊枪，90 秒清光 12 只暗处小蚊。按「射」放大看清蚊种再开火，放大耗电、耗尽要冷却回电；隐身蚊静止时只剩微弱折射疑点，放大看破拟态；末波有 1 只带红环声纹的攻击型花蚊，扑人前先出声纹预警。书架暗格下沿留着前夜拍落的黄铜镜圈作寻物引导；炸弹蚊离客户远打爆可闪光照亮暗处，贴近客户爆炸会扣睡眠。发声物的避让规则沿用上一夜。',
      nights: [5, 6],
    },
    {
      id: 'river',
      sceneId: 'river',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '河边老钓客的守夜委托',
      bgKey: 'river',
      desc: '新委托人、新场景的高阶委托，共四夜、逐步加料：第 1 夜只引入家蚊、少量吊钟蚊和一盏易碎马灯；第 2 夜加入跳鱼与水盆；第 3 夜再加入群聚小蚊、窄缝与收音机；第 4 夜改用手拍收尾，清掉剩余花蚊和群聚小蚊。易碎品碰倒不扣睡眠，但结算时要赔钱。',
      nights: [7, 8, 9, 10],
    },
    {
      id: 'music',
      sceneId: 'music',
      client: '天台录音棚 · 音乐人',
      name: '天台录音棚',
      title: '天台音乐人的节拍委托',
      bgKey: 'music',
      desc: '集齐三件旧镜零件拼成新工具「节拍诱蚊盒」后出现的新委托人：天台录音棚的音乐人只有听着节拍才能入睡。诱蚊盒发出声波把蚊子从夜空引进录音棚，蚊群从夜空飞入、绕盒盘旋，临近拍点沿螺旋收拢；按「拍」单键自动锁定最近拍点，彻底放弃摇杆选位，目标环与指示游标会告诉你何时该拍：单蚊一拍、装甲蚊二连「咚·咚」、分裂蚊拍一下后飞向另一台再跟拍两下、群聚蚊三连「哒哒哒」逐只吞掉、连线蚊四连拍沿排吞噬、长按蚊按住蓄满；漏拍、断按会有蚊子扑向音乐人。共五夜：第 1 夜「节拍初夜」混音台单台 80 BPM 的三种基础动机；第 2 夜「双轨换位」86 BPM 双轨应答与分裂蚊；第 3 夜「连线合奏」连线蚊登场，双乐章 86→92 BPM 升到四台齐奏；第 4 夜「引信长按」长按蚊与各蚊型完整动机，双乐章 90→94 BPM；第 5 夜「安眠终章」改用整首真实曲目《The Arcade Swat》：保持 120 BPM、127 秒、11 个乐段（前奏·入夜→引子·底鼓登场→霓虹·拍点降下→月光·断拍→星浪·主歌→星浪·变奏→云隙·呼吸→静夜·留白→蓄势·过门→终曲·安眠→尾奏·晚安），按真实鼓点逐拍落谱（79 组动机、139 拍），同一种鼓点固定对应同一种蚊型：孤立底鼓=单蚊、连续两拍重击=装甲、三/四拍底鼓=连线、三连八分=群聚、重拍接后半拍双击=分裂、军鼓滚奏=长按；只有旋律与沙锤、没有鼓点的安静段落不出蚊。关闭合成命中音只留原曲，舞台夜色、灯光、均衡器、镜头摇摆与烟花随乐段切换。',
      nights: [12, 13, 14, 15, 16],
    },
  ];

  // ---------- 进度：{ stars, clears, tools:[...], lastTool }；兼容旧的纯数字星级 ----------
  const PROGRESS_KEY = 'mosq.demo3.progress';
  let progress = {};
  try { progress = JSON.parse(window.gameSave.getItem(PROGRESS_KEY) || '{}') || {}; } catch (e) { progress = {}; }
  if (!progress || typeof progress !== 'object') progress = {};
  const saveProgress = () => { try { window.gameSave.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (e) {} };
  // 旧版存档迁移：旧三关的 3=河边，旧五关的 5=河边 → 河边初夜（新 7）；新 5、6 是客厅，不继承旧河边记录
  if (progress._v !== 3) {
    const legRiver = progress._v === 2 ? progress[5] : progress[3];
    if (legRiver && !progress[7]) progress[7] = legRiver;
    delete progress[3];
    delete progress[4];
    delete progress[5];
    progress._v = 3;
    saveProgress();
  }
  function getProg(no) {
    const raw = progress[no];
    if (typeof raw === 'number') {
      const lv = levelOf(no);
      return { stars: raw, clears: raw > 0 ? 1 : 0, tools: raw > 0 ? [lv.defaultTool] : [], lastTool: lv.defaultTool };
    }
    if (raw && typeof raw === 'object') {
      return { stars: raw.stars || 0, clears: raw.clears || 0, tools: Array.isArray(raw.tools) ? raw.tools.slice() : [], lastTool: raw.lastTool || '' };
    }
    return { stars: 0, clears: 0, tools: [], lastTool: '' };
  }
  function setProg(no, p) {
    progress[no] = { stars: p.stars || 0, clears: p.clears || 0, tools: p.tools || [], lastTool: p.lastTool || '' };
    saveProgress();
  }
  function fundNow() { try { return parseInt(window.gameSave.getItem('mosq.coins') || '0', 10) || 0; } catch (e) { return 0; } }
  function repNow() { try { return parseInt(window.gameSave.getItem('mosq.rep') || '0', 10) || 0; } catch (e) { return 0; } }
  function writeNum(key, v) { try { window.gameSave.setItem(key, String(v)); } catch (e) {} }

  // ---------- 工具持有 / 技能树进度 ----------
  const TOOLS_KEY = 'mosq.demo3.tools';
  const toolState = { owned: ['hand'], lv: { hand: 0, hook: 0, gun: 0, beat: 0 }, skills: { hand: {}, hook: {}, gun: {}, beat: {} } };
  // 停电夜与回访夜三件旧镜零件：跨局永久保存，集齐拼成新工具「节拍诱蚊盒」
  const RELICS_KEY = 'mosq.demo3.relics';
  const RELIC_IDS = ['ring', 'key', 'lens'];
  const relicState = { ring: false, key: false, lens: false };
  try {
    const rawR = JSON.parse(window.gameSave.getItem(RELICS_KEY) || 'null');
    if (rawR && typeof rawR === 'object') RELIC_IDS.forEach((id) => { relicState[id] = !!rawR[id]; });
  } catch (e) {}
  function relicCount() { return RELIC_IDS.filter((id) => relicState[id]).length; }
  function relicAll() { return relicCount() === RELIC_IDS.length; }
  function saveRelics() { try { window.gameSave.setItem(RELICS_KEY, JSON.stringify(relicState)); } catch (e) {} }
  window.__relicState = relicState;
  window.__relicCount = relicCount;
  window.__relicAll = relicAll;
  window.__relicCollect = function (id) {
    if (!RELIC_IDS.includes(id) || relicState[id]) return { first: false, all: relicAll(), count: relicCount(), unlocked: toolOwned('beat') };
    relicState[id] = true;
    saveRelics();
    const wasOwned = toolOwned('beat');
    if (relicAll()) unlockBeatTool();
    refreshToolMods();
    return { first: true, all: relicAll(), count: relicCount(), unlocked: toolOwned('beat') && !wasOwned };
  };
  // 测试开关：默认全关卡开放，方便直接体验每个夜晚；可在首页左上角手动关掉
  const testAll = window.gameSave.test;
  function normSkills(key, raw) {
    const out = {};
    for (const br of SKILL_TREE[key].branches) {
      const n = Math.max(0, Math.min(br.levels.length, parseInt(raw && raw[br.id], 10) || 0));
      if (n > 0) out[br.id] = n;
    }
    return out;
  }
  try {
    const rawT = JSON.parse(window.gameSave.getItem(TOOLS_KEY) || 'null');
    if (rawT && typeof rawT === 'object') {
      if (Array.isArray(rawT.owned)) {
        toolState.owned = TOOL_KEYS.filter((k) => k === 'hand' || rawT.owned.includes(k));
      }
      const hasSkills = rawT.skills && typeof rawT.skills === 'object';
      TOOL_KEYS.forEach((k) => { toolState.skills[k] = normSkills(k, hasSkills ? rawT.skills[k] : null); });
      // 旧线性升级存档迁移：每 1 级旧改造 → 按分支顺序各点亮一级
      if (!hasSkills && rawT.lv && typeof rawT.lv === 'object') {
        TOOL_KEYS.forEach((k) => {
          const oldLv = Math.max(0, Math.min(3, parseInt(rawT.lv[k], 10) || 0));
          for (let i = 0; i < oldLv; i++) {
            const br = SKILL_TREE[k].branches[i];
            toolState.skills[k][br.id] = 1;
          }
        });
      }
    }
  } catch (e) {}
  // 旧进度兼容：曾经用过钩爪或通关过钩爪关（旧第 3 / 5 夜 → 现第 7 夜）的玩家直接视为已拥有钩爪
  if (!toolState.owned.includes('hook')) {
    let hadHook = false;
    try {
      Object.keys(progress || {}).forEach((no) => {
        if (no === '_v') return;
        const raw = progress[no];
        if (raw && typeof raw === 'object' && Array.isArray(raw.tools) && raw.tools.includes('hook')) hadHook = true;
        if ((no === '3' || no === '5' || no === '7') && raw) {
          const clears = typeof raw === 'number' ? (raw > 0 ? 1 : 0) : (raw.clears || 0);
          if (clears > 0) hadHook = true;
        }
      });
    } catch (e) {}
    if (hadHook) toolState.owned.push('hook');
  }
  const saveTools = () => { try { window.gameSave.setItem(TOOLS_KEY, JSON.stringify(toolState)); } catch (e) {} };
  function unlockBeatTool() {
    if (!toolOwned('beat')) {
      toolState.owned.push('beat');
      saveTools();
    }
  }
  // 三件旧物集齐自动拼成节拍诱蚊盒；旧存档若已集齐也自动补发
  if (relicAll()) unlockBeatTool();
  function toolOwned(key) { return toolState.owned.includes(key); }
  function skillLv(key, branchId) { return (toolState.skills[key] && toolState.skills[key][branchId]) || 0; }
  function skillTotal(key) { return SKILL_TREE[key].branches.reduce((a, b) => a + b.levels.length, 0); }
  function toolLv(key) {
    return SKILL_TREE[key].branches.reduce((a, br) => a + skillLv(key, br.id), 0);
  }
  function syncToolLv() { TOOL_KEYS.forEach((k) => { toolState.lv[k] = toolLv(k); }); }
  function computeToolMods(key) {
    const base = key === 'hand'
      ? { radiusAdd: 0, cdMul: 1, moveMul: 1, accMul: 1, wrongMul: 1, shockRadius: 0, shockSeconds: 0 }
      : key === 'gun'
        ? { moveMul: 1, visionAdd: 0, hitRadiusAdd: 0, scareAdd: 0, scopeMaxAdd: 0 }
        : key === 'beat'
          ? { windowMul: 1, sleepMul: 1, holdMul: 1, coinMul: 1 }
          : { grabRadiusAdd: 0, reelMul: 1, aimMul: 1, bonusGrab: 0 };
    for (const br of SKILL_TREE[key].branches) {
      const n = Math.min(br.levels.length, skillLv(key, br.id));
      if (n > 0) Object.assign(base, br.levels[n - 1].effect);
    }
    return base;
  }
  function refreshToolMods() {
    syncToolLv();
    window.__toolMods = {
      hand: computeToolMods('hand'),
      hook: computeToolMods('hook'),
      gun: computeToolMods('gun'),
      beat: computeToolMods('beat'),
    };
  }
  function toolBuildText(key) {
    if (!toolOwned(key)) return key === 'beat' ? ('旧物 ' + relicCount() + '/3 · 未拼装') : '未购买';
    return '已点亮 ' + toolLv(key) + '/' + skillTotal(key) + ' 项';
  }
  function toolEffectText(key) {
    const m = computeToolMods(key);
    if (key === 'hand') {
      const p = [];
      if (m.moveMul > 1) p.push('移动速度 +' + Math.round((m.moveMul - 1) * 100) + '%');
      if (m.radiusAdd > 0) p.push('拍击范围 +' + m.radiusAdd);
      if (m.accMul < 1) p.push('误伤范围 -' + Math.round((1 - m.accMul) * 100) + '%');
      if (m.wrongMul < 1) p.push('误伤扣睡 -' + Math.round((1 - m.wrongMul) * 100) + '%');
      if (m.shockSeconds > 0) p.push('震荡 ' + m.shockSeconds + '秒 · 范围 ' + m.shockRadius);
      return p.length ? p.join(' · ') : '尚未点亮技能（移动速度 / 攻击范围 / 防误伤 / 震荡）';
    }
    if (key === 'gun') {
      const p = [];
      if (m.moveMul > 1) p.push('准星移速 +' + Math.round((m.moveMul - 1) * 100) + '%');
      if (m.visionAdd > 0) p.push('感知范围 +' + m.visionAdd);
      if (m.hitRadiusAdd > 0) p.push('命中判定 +' + m.hitRadiusAdd);
      if (m.scareAdd > 0) p.push('惊飞范围 +' + m.scareAdd);
      return p.length ? p.join(' · ') : '尚未点亮技能（移动速度 / 感知范围 / 命中判定 / 惊飞范围）';
    }
    if (key === 'beat') {
      const p = [];
      if (m.windowMul > 1) p.push('判定窗口 +' + Math.round((m.windowMul - 1) * 100) + '%');
      if (m.sleepMul < 1) p.push('错拍扣睡 -' + Math.round((1 - m.sleepMul) * 100) + '%');
      if (m.holdMul < 1) p.push('长按需求 -' + Math.round((1 - m.holdMul) * 100) + '%');
      if (m.coinMul > 1) p.push('吞蚊金币 +' + Math.round((m.coinMul - 1) * 100) + '%');
      return p.length ? p.join(' · ') : '尚未点亮技能（节拍容错 / 稳睡 / 长按稳定 / 音律收益）';
    }
    const p = [];
    if (m.aimMul > 1) p.push('转动速度 +' + Math.round((m.aimMul - 1) * 100) + '%');
    if (m.reelMul > 1) p.push('收线速度 +' + Math.round((m.reelMul - 1) * 100) + '%');
    if (m.grabRadiusAdd > 0) p.push('抓取判定 +' + m.grabRadiusAdd);
    if (m.bonusGrab > 0) p.push('群聚一钩 ' + (3 + m.bonusGrab) + ' 只');
    return p.length ? p.join(' · ') : '尚未点亮技能（转动速度 / 收线速度 / 群聚数量 / 抓取范围）';
  }
  function orderLabel(no) {
    const lv = levelOf(no);
    const scene = lv.commissionId === 'bedroom' ? '老巷卧室' : lv.commissionId === 'livingroom' ? '对门客厅' : lv.commissionId === 'music' ? '天台录音棚' : '河边钓鱼棚';
    return scene + '「' + lv.title + '」';
  }
  function levelUnlock(no, opts) {
    const lv = levelOf(no);
    if (lv.hidden) return { ok: false, reqText: '暂未开放' };
    if (testAll && !(opts && opts.ignoreTest)) return { ok: true, reqText: '测试模式：全关卡开放' };
    const assumeClear = opts && opts.assumeClear;
    const cleared = (n) => getProg(n).clears > 0 || (Number(assumeClear) === Number(n));
    if (lv.no === 1) return { ok: true, reqText: '初始委托' };
    if (lv.no === 2) {
      const done = cleared(1);
      return { ok: done, reqText: done ? '已完成老巷卧室「初夜守夜」' : '需先完成老巷卧室「初夜守夜」' };
    }
    if (lv.no === 5) {
      // 新委托人：完成老巷卧室第 2 夜后，对门邻居的新委托送上门
      const done = cleared(2);
      return { ok: done, reqText: done ? '已完成老巷卧室第 2 夜' : '完成老巷卧室第 2 夜「翻身后守夜」后出现' };
    }
    if (lv.no === 3) {
      const done = cleared(2);
      const owned = toolOwned('hook');
      if (!done && !owned) return { ok: false, reqText: '需先完成老巷卧室第 2 夜，并在工具间购入捕蚊钩' };
      if (!done) return { ok: false, reqText: '需先完成老巷卧室第 2 夜「翻身后守夜」' };
      if (!owned) return { ok: false, reqText: '老客户新委托：需在工具间购入捕蚊钩' };
      return { ok: true, reqText: '已完成老巷卧室第 2 夜 · 已购捕蚊钩' };
    }
    if (lv.no === 4) {
      const done = cleared(3);
      return { ok: done, reqText: done ? '已完成老巷卧室「炸弹蚊夜袭」' : '需先完成老巷卧室「炸弹蚊夜袭」' };
    }
    if (lv.no === 6) {
      const done = cleared(5);
      const owned = toolOwned('gun');
      if (!done && !owned) return { ok: false, reqText: '需先完成对门客厅「沙发守夜」，并在工具间购入夜视蚊枪' };
      if (!done) return { ok: false, reqText: '需先完成对门客厅「沙发守夜」' };
      if (!owned) return { ok: false, reqText: '老客户新委托：需在工具间购入夜视蚊枪' };
      return { ok: true, reqText: '已完成对门客厅「沙发守夜」 · 已购夜视蚊枪' };
    }
    if (lv.no === 7) {
      const done4 = cleared(4);
      const done5 = cleared(5);
      const done6 = cleared(6);
      const rep = repNow();
      const need = UNLOCK_REP[7] || 0;
      const owned = toolOwned('hook');
      const req = [];
      if (!done4) req.push('需先完成老巷卧室「吊钟夜袭」');
      if (!done5) req.push('需先完成对门客厅「沙发守夜」');
      if (!done6) req.push('需先完成对门客厅「停电夜」');
      req.push('声望 ' + Math.min(rep, need) + '/' + need);
      req.push(owned ? '已购捕蚊钩' : '需购捕蚊钩');
      return { ok: done4 && done5 && done6 && rep >= need && owned, reqText: req.join(' · ') };
    }
    if (lv.no === 11) {
      const done = cleared(10);
      const owned = toolOwned('gun');
      const req = [];
      if (!done) req.push('需先完成河边钓鱼棚「手拍收尾夜」');
      req.push(owned ? '已购夜视蚊枪' : '需购夜视蚊枪');
      return { ok: done && owned, reqText: req.join(' · ') };
    }
    if (lv.no === 12) {
      const done = cleared(11);
      const owned = toolOwned('beat');
      const req = [];
      if (!done) req.push('需先完成老巷卧室「回访·拾遗夜」');
      req.push(owned ? '已拼成节拍诱蚊盒' : '需集齐 3 件旧物拼成节拍诱蚊盒');
      return { ok: done && owned, reqText: req.join(' · ') };
    }
    if (lv.no >= 13 && lv.no <= 16) {
      const prevNo = ORDER_CHAIN[Math.max(0, ORDER_CHAIN.indexOf(lv.no) - 1)];
      const done = cleared(prevNo);
      return { ok: done, reqText: done ? '已完成' + orderLabel(prevNo) : '需先完成' + orderLabel(prevNo) };
    }
    const prevNo = ORDER_CHAIN[Math.max(0, ORDER_CHAIN.indexOf(lv.no) - 1)];
    const done = cleared(prevNo);
    return { ok: done, reqText: done ? '已完成' + orderLabel(prevNo) : '需先完成' + orderLabel(prevNo) };
  }
  function nextOrderAfter(no) {
    const i = ORDER_CHAIN.indexOf(Number(no));
    if (i < 0 || i >= ORDER_CHAIN.length - 1) return null;
    return levelOf(ORDER_CHAIN[i + 1]);
  }
  function visibleOrders() {
    // 只展示已经送到的委托（可接取或已守过），不把整条场景 1-x 一次性摊开
    return ORDER_CHAIN.map(levelOf).filter((lv) => !lv.hidden && (levelUnlock(lv.no).ok || getProg(lv.no).clears > 0));
  }
  function commissionOf(arg) {
    const key = typeof arg === 'string' ? arg : (levelOf(arg).commissionId);
    return COMMISSIONS.find((c) => c.id === key) || COMMISSIONS[0];
  }
  function commissionUnlock(c) {
    const first = levelOf(c.nights[0]);
    const u = levelUnlock(first.no);
    return u.ok ? { ok: true, reqText: '' } : { ok: false, reqText: u.reqText };
  }
  function buyTool(key) {
    if (!SKILL_TREE[key] || key === 'hand' || key === 'beat' || toolOwned(key)) return false;
    const cost = SKILL_TREE[key].purchase;
    const fund = fundNow();
    if (fund < cost) {
      setHomeNotice('资金不足：购买「' + TOOLS[key].name + '」还差 ' + (cost - fund) + ' 资金（当前 ' + fund + '/' + cost + '）');
      return false;
    }
    writeNum('mosq.coins', fund - cost);
    toolState.owned.push(key);
    saveTools();
    refreshToolMods();
    let tip;
    if (key === 'hook') {
      const l2done = getProg(2).clears > 0;
      tip = l2done ? '老客户新委托「炸弹蚊夜袭」已可接取，点开捕蚊钩技能树点亮分支' : '完成老巷卧室第 2 夜后可接取捕蚊钩委托；点开捕蚊钩技能树点亮分支';
    } else {
      const l5done = getProg(5).clears > 0;
      tip = l5done ? '老客户新委托「停电夜」已可接取，点开夜视蚊枪技能树点亮分支' : '完成对门客厅「沙发守夜」后可接取停电夜；点开夜视蚊枪技能树点亮分支';
    }
    setHomeNotice('已购入「' + TOOLS[key].name + '」！' + tip, 4600);
    return true;
  }
  function learnSkill(key, branchId) {
    if (!SKILL_TREE[key] || !toolOwned(key)) return false;
    const def = SKILL_TREE[key];
    let br = def.branches.find((b) => b.id === branchId);
    if (!br) br = def.branches.find((b) => skillLv(key, b.id) < b.levels.length);
    if (!br) {
      setHomeNotice(TOOLS[key].name + '的技能树已全部点亮');
      return false;
    }
    const cur = skillLv(key, br.id);
    if (cur >= br.levels.length) {
      setHomeNotice(br.short + ' 已点到最高级');
      return false;
    }
    const node = br.levels[cur];
    const fund = fundNow();
    if (fund < node.cost) {
      setHomeNotice('资金不足：点亮「' + br.short + ' · ' + node.text + '」还差 ' + (node.cost - fund) + ' 资金（当前 ' + fund + '/' + node.cost + '）');
      return false;
    }
    writeNum('mosq.coins', fund - node.cost);
    toolState.skills[key][br.id] = cur + 1;
    saveTools();
    refreshToolMods();
    setHomeNotice(TOOLS[key].name + ' · ' + br.short + ' 升到 Lv.' + (cur + 1) + '：' + node.text, 4600);
    return true;
  }
  // 兼容旧调试接口：不带 branchId 时自动点亮下一条可点分支
  function upgradeTool(key, branchId) { return learnSkill(key, branchId || null); }
  refreshToolMods();

  let homeNotice = '';
  let homeNoticeTimer = null;
  let briefTimer = null;
  const TEST_SUB = '测试模式已开启：全关卡可直接体验（不改动原有解锁进度）';
  const DEFAULT_SUB = '选一位委托人查看关卡 ｜ 工具间可点亮手拍 / 捕蚊钩 / 夜视蚊枪 / 节拍诱蚊盒技能树';
  function setHomeNotice(msg, ms) {
    homeNotice = msg;
    if (homeNoticeTimer) clearTimeout(homeNoticeTimer);
    homeNoticeTimer = setTimeout(() => {
      homeNotice = '';
      const el = document.querySelector('#dhSub');
      if (el && window.__homeShowing) { el.textContent = testAll ? TEST_SUB : DEFAULT_SUB; el.classList.remove('notice'); }
      document.querySelectorAll('.sk-notice').forEach((n) => n.remove());
    }, ms || 3200);
  }
  function setTestAll(v) {
    window.gameSave.switchMode(!!v);
  }
  // 关卡开始时的居中短提示：只留 2~3 行关键操作，自动淡出，不依赖底部小字
  function showCenterBrief(lv) {
    const old = document.querySelector('.center-brief');
    if (old) old.remove();
    if (briefTimer) clearTimeout(briefTimer);
    const T = TOOLS[lv.defaultTool];
    const keyLabel = lv.defaultTool === 'gun' ? '射' : lv.defaultTool === 'hook' ? '钩' : '拍';
    const lines = (lv.brief && lv.brief.length) ? lv.brief : [lv.intro];
    const el = document.createElement('div');
    el.className = 'center-brief';
    el.innerHTML =
      '<div class="cb-head"><span class="cb-ic">' + T.icon + '</span><b>' + lv.title + '</b><em>' + T.name + ' · 按「' + keyLabel + '」</em></div>' +
      lines.map((s) => '<p>' + s + '</p>').join('');
    main.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    briefTimer = setTimeout(() => {
      el.classList.remove('on');
      setTimeout(() => { if (el.parentElement) el.remove(); }, 380);
    }, 3600);
  }

  // 场景切换：按关卡切背景、蒙版、皮肤回退圆、窄缝与易碎品
  function applyScene(lv) {
    ART_IMAGES.background = sceneImg[lv.bgKey] || sceneImg.bedroomInit;
    ART_IMAGES.customer = null;
    window.__fullArt = true;
    window.__bedFlip = false;
    window.__custRect = { L: 0, T: 0, W: 960, H: 540 };
    const s = lv.skin || { x: 259, y: 383, r: 38 };
    skin.x = s.x; skin.y = s.y; skin.r = s.r;
    const a = lv.arm || { x: 298, y: 405, r: 26 };
    arm.x = a.x; arm.y = a.y; arm.r = a.r;
    const maskMode = lv.mask === 'leg' ? 'leg' : 'init';
    window.__sceneMask = maskMode;
    window.__maskActive = lv.maskActive !== false;
    window.__sceneId = lv.sceneId || (lv.commissionId === 'river' ? 'river' : 'bedroom');
    window.__sceneKey = lv.key;
    window.__blackout = !!lv.blackout;
    window.__noBiteLevel = !!lv.noBite;
    window.__levelTimeLimit = lv.timeLimit || 0;
    if (window.__skinSetMode) window.__skinSetMode(maskMode);
    window.__gaps = (lv.gaps || []).map((g) => {
      const angle = Math.atan2(g.y - CONFIG.hook.anchorY, g.x - CONFIG.hook.anchorX);
      return { name: g.name, x: g.x, y: g.y, w: g.w, h: g.h, tol: g.tol || 0.12, angle, rot: angle + Math.PI / 2 };
    });
    window.__fragiles = (lv.fragiles || []).map((f) => ({
      name: f.name, x: f.x, y: f.y, r: f.r, penalty: f.penalty, broken: false,
    }));
    window.__noises = (lv.noises || []).map((n) => ({
      name: n.name, x: n.x, y: n.y, r: n.r, sleep: n.sleep, kind: n.kind || 'toy', lastHit: -99, flashUntil: 0,
    }));
    window.__roomObstacles = (lv.obstacles || []).map((o) => ({ name: o.name, x: o.x, y: o.y, r: o.r }));
    window.__obstacles = (window.__noises || []).concat(window.__fragiles || []).concat(window.__roomObstacles).map((o) => ({
      name: o.name, x: o.x, y: o.y, r: o.r,
    }));
    window.__hiddenItems = (lv.treasures || []).map((h) => ({
      name: h.name, short: h.short || h.name, kind: h.kind || 'coin', relic: h.relic || h.kind,
      x: h.x, y: h.y, value: h.value || 2, obvious: !!h.obvious,
      found: false, _t: 0,
    }));
    window.__gapSeq = 0; window.__gapCaught = 0; window.__fragileBroken = 0;
    window.__waveHits = 0; window.__bombsDefused = 0;
    window.__fragileComp = 0; window.__noiseHits = 0; window.__noiseSleepLost = 0;
    window.__hiddenFound = 0; window.__hiddenCoins = 0;
    return lv;
  }
  function levelOf(no) { return LEVELS.find((l) => l.no === Number(no)) || LEVELS[0]; }

  // ---------- 固定波次：每夜使用自身原始配置，复玩不追加新蚊种或额外权重 ----------
  function buildPlan(lvNo) {
    const base = (window.__LEVEL_PLANS && window.__LEVEL_PLANS[lvNo]) || [];
    return base.map((w) => ({ ...w, mix: w.mix.map((m) => [m[0], m[1]]) }));
  }
  function introFor(lv) {
    return lv.intro;
  }

  // ---------- 场景装饰：窄缝暗槽 + 易碎品提示 + 客厅发声物（画在敌人之下） ----------
  window.__drawStageDecor = function (c, vt) {
    if (window.__beatMode) return;
    const nowSec = performance.now() / 1000;
    for (const n of (window.__gunMode ? [] : (window.__noises || []))) {
      const lit = n.flashUntil && nowSec < n.flashUntil;
      const pulse = 0.5 + 0.5 * Math.sin(vt * (lit ? 16 : 3.2) + n.x * 0.03);
      c.save();
      c.textAlign = 'center';
      c.globalAlpha = lit ? 1 : 0.28 + 0.22 * pulse;
      c.strokeStyle = lit ? '#ff6b5e' : (n.kind === 'remote' ? '#ff9d6d' : '#ffb17a');
      c.lineWidth = lit ? 3.5 : 2;
      c.setLineDash(lit ? [] : [5, 5]);
      c.beginPath(); c.arc(n.x, n.y, n.r + 6, 0, 7); c.stroke();
      c.setLineDash([]);
      if (lit) {
        c.globalAlpha = 0.22;
        c.fillStyle = '#ff7a66';
        c.beginPath(); c.arc(n.x, n.y, n.r + 6, 0, 7); c.fill();
      }
      c.globalAlpha = 0.96;
      const ty = n.y - n.r - 11;
      c.font = 'bold 10.5px "Microsoft YaHei",system-ui';
      c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
      c.strokeText('别拍·' + n.name, n.x, ty);
      c.fillStyle = lit ? '#ff9a8a' : '#ffd2a0';
      c.fillText('别拍·' + n.name, n.x, ty);
      c.font = '9px "Microsoft YaHei",system-ui';
      c.strokeText('发声物·睡眠 -' + n.sleep, n.x, ty + 12);
      c.fillStyle = lit ? '#ffc1b4' : 'rgba(255,218,176,.88)';
      c.fillText('发声物·睡眠 -' + n.sleep, n.x, ty + 12);
      c.restore();
    }
    for (const g of (window.__gaps || [])) {
      const w = g.w, h = g.h;
      c.save();
      c.translate(g.x, g.y);
      c.rotate(g.rot);
      c.fillStyle = 'rgba(7,11,18,.86)';
      c.beginPath();
      if (c.roundRect) c.roundRect(-w / 2, -h / 2, w, h, h / 2); else c.rect(-w / 2, -h / 2, w, h);
      c.fill();
      c.strokeStyle = 'rgba(255,214,150,.6)'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(255,238,190,.28)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-w / 2 + 7, -h / 2 + 2.5); c.lineTo(w / 2 - 7, -h / 2 + 2.5); c.stroke();
      c.restore();
      c.save();
      c.font = 'bold 11px "Microsoft YaHei",system-ui'; c.textAlign = 'center';
      c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
      c.strokeText('窄缝·' + g.name, g.x, g.y - 24);
      c.fillStyle = 'rgba(255,233,180,.97)';
      c.fillText('窄缝·' + g.name, g.x, g.y - 24);
      c.restore();
    }
    for (const f of (window.__fragiles || [])) {
      c.save();
      c.textAlign = 'center';
      c.font = 'bold 11px "Microsoft YaHei",system-ui';
      c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
      if (!f.broken) {
        const pulse = 0.5 + 0.5 * Math.sin(vt * 3 + f.x * 0.05);
        c.globalAlpha = 0.22 + 0.22 * pulse;
        c.strokeStyle = '#ffd98a'; c.lineWidth = 2; c.setLineDash([4, 5]);
        c.beginPath(); c.arc(f.x, f.y, f.r + 7, 0, 7); c.stroke();
        c.setLineDash([]);
        c.globalAlpha = 0.95;
        c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
        c.strokeText('易碎·' + f.name, f.x, f.y - f.r - 11);
        c.fillStyle = '#ffe6ab';
        c.fillText('易碎·' + f.name, f.x, f.y - f.r - 11);
      } else {
        c.globalAlpha = 0.92;
        c.strokeStyle = '#ff8a70'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(f.x - 9, f.y - 9); c.lineTo(f.x + 9, f.y + 9);
        c.moveTo(f.x + 9, f.y - 9); c.lineTo(f.x - 9, f.y + 9); c.stroke();
        c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
        c.strokeText('已碎·' + f.name, f.x, f.y - f.r - 11);
        c.fillStyle = '#ffad9a';
        c.fillText('已碎·' + f.name, f.x, f.y - f.r - 11);
      }
      c.restore();
    }
  };

  // 手拍结算后：检查是否拍倒易碎品 / 拍到客厅发声物（由 index.html 基础 attack 调用）
  window.__afterHandAttack = function () {
    if (window.__hookMode || window.__gunMode || window.__beatMode) return;
    const r = radius();
    const nowSec = performance.now() / 1000;
    for (const f of (window.__fragiles || [])) {
      if (f.broken) continue;
      if (Math.hypot(hand.x - f.x, hand.y - f.y) < r * 0.8 + f.r * 0.8) {
        if (typeof window.__breakFragileByHand === 'function') window.__breakFragileByHand(f);
      }
    }
    let hitAny = false;
    for (const n of (window.__noises || [])) {
      if (nowSec - (n.lastHit || -99) < 0.95) continue;
      if (Math.hypot(hand.x - n.x, hand.y - n.y) >= r * 0.74 + n.r * 0.78) continue;
      n.lastHit = nowSec;
      n.flashUntil = nowSec + 0.55;
      const loss = n.sleep || 6;
      sleep = Math.max(0, sleep - loss);
      window.__noiseHits = (window.__noiseHits || 0) + 1;
      window.__noiseSleepLost = (window.__noiseSleepLost || 0) + loss;
      combo = 0;
      hitAny = true;
      fx.push({ x: n.x, y: n.y - n.r - 6, vx: 0, vy: 0, life: .9, maxLife: .9, popup: '噪音! 睡眠 -' + loss, red: true });
      fx.push({ x: n.x, y: n.y, vx: 0, vy: 0, life: .4, maxLife: .4, ring: true });
      try { if (typeof tone === 'function') tone(120); } catch (e) {}
      try { navigator.vibrate?.(40); } catch (e) {}
      say('拍到了' + n.name + '！发出的噪音吵醒了客户，睡眠 -' + loss);
      if (running && sleep <= 0) { end(false); return; }
    }
    if (hitAny) { flash = 0.16; impact = 0.5; hitStop = 0.04; }
  };

  // ---------- 服务目标面板 ----------
  const goalsEl = document.createElement('div');
  goalsEl.id = 'serviceGoals';
  main.appendChild(goalsEl);

  function currentStats() {
    return {
      win: window.__lastWin === true, sleep: sleep, kills: kills, wrong: wrong, bites: window.__bites || 0,
      broke: window.__fragileBroken || 0, gapCaught: window.__gapCaught || 0,
      bombs: window.__bombsDefused || 0, waveHits: window.__waveHits || 0,
      fishCaught: window.__fishCaught || 0, noiseHits: window.__noiseHits || 0,
      noiseSleepLost: window.__noiseSleepLost || 0, fragileComp: window.__fragileComp || 0,
      hiddenFound: window.__hiddenFound || 0, hiddenCoins: window.__hiddenCoins || 0,
      shots: window.__gunShots || 0, hits: window.__gunHits || 0, startled: window.__gunStartled || 0,
      timeLeft: window.__gunTimeLeft || 0, timedOut: window.__gunTimedOut === true,
      beatHits: window.__beatHits || 0, beatPerfect: window.__beatPerfect || 0,
      beatMiss: window.__beatMiss || 0, beatComboMax: window.__beatComboMax || 0,
      beatHold: window.__beatHold || 0,
    };
  }
  function renderGoals(gs) {
    const goals = window.__SERVICE_GOALS || [];
    if (!goals.length) { goalsEl.innerHTML = ''; return; }
    const gs2 = gs || currentStats();
    const met = goals.map((g) => !!g.ok(gs2));
    const stars = met.map((ok) => '<img src="' + (ok ? 'assets/art/ui/star/star_on.webp' : 'assets/art/ui/star/star_off.webp') + '" alt="">').join('');
    const lines = goals.map((g, i) => (met[i] ? '✓ ' : '○ ') + g.label).join('\n');
    const title = '目标' + (window.__currentOrder > 1 ? ' · 第' + window.__currentOrder + '次' : '');
    const html = '<b>' + title + '</b><div class="goal-stars">' + stars + '</div><div class="goal-lines">' + lines + '</div>';
    if (goalsEl._html !== html) { goalsEl._html = html; goalsEl.innerHTML = html; }
  }

  // ---------- 首页 ----------
  function starsHtml(n) {
    let h = '';
    for (let i = 0; i < 5; i++) h += '<img src="' + (i < n ? 'assets/art/ui/star/star_on.webp' : 'assets/art/ui/star/star_off.webp') + '" alt="">';
    return h;
  }
  function portraitFor(comm) {
    if (comm.id === 'river') return 'assets/art/customers/cust5_angler/customer_close.webp';
    if (comm.id === 'livingroom') return 'assets/art/customers/cust3_student/customer_close.webp';
    if (comm.id === 'music') return 'local-assets/music-customer.webp';
    return 'assets/art/customers/01-child/customer_close.webp';
  }
  // 委托簿以客户为入口，关卡编号按实际路线显示。
  function progressLocked(no) {
    return !getProg(no).clears && !levelUnlock(no).ok;
  }
  function clientCardHtml(c) {
    const done = c.nights.filter(n => getProg(n).clears).length;
    const ready = c.nights.some(n => !getProg(n).clears && levelUnlock(n).ok);
    const label = done === c.nights.length ? '结案' : ready ? '待接' : '待解锁';
    const mark = label==='结案' ? '<path d="M5 12l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>'
      : `<path d="${ready?'M13 11V6a4.5 4.5 0 0 1 9 0v1':'M7 11V7a5 5 0 0 1 10 0v4'}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
         <rect x="4" y="10" width="16" height="12" rx="3" fill="currentColor"/>
         <path d="M12 14v4" stroke="#392819" stroke-width="3" stroke-linecap="round"/>`;
    return `<button class="dh-client ${c.nights.every(progressLocked)?'dim':''}" data-client="${c.id}">
      <img alt="" src="${IMG[c.bgKey]}"><i class="${ready?'hot':''}" role="img" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${mark}</svg></i>
      <b>${c.name}</b><small>已守 ${done} / ${c.nights.length} 夜</small></button>`;
  }
  // 顺序沿用实际守夜路线（含跨客户、回访），不要把内部关卡 id 当作顺序。
  const jobNumber = no => String(ORDER_CHAIN.indexOf(no)+1).padStart(2,'0');
  const callNotes = {
    1:'孩子刚睡着，蚊子又来了。', 2:'孩子翻了个身，别惊醒他。', 5:'沙发旁有会响的玩偶。', 3:'小心，蚊群里藏着炸弹蚊。',
    4:'吊钟蚊要响了，快拦住它！', 6:'整条街停了电，屋里一片黑。', 7:'今晚的钓鱼棚来了不速之客。', 8:'鱼跳出了水面，当心误伤。',
    9:'一大群蚊子正往棚里飞！',10:'最后一夜，守好钓鱼棚。',11:'再回老巷，找回失落的零件。',12:'录音棚开灯了，跟着节拍拍。',
    13:'两个声道，两个方向。',14:'听好连拍，别漏了下一只。',15:'听到长音，记得按住。',16:'最后一曲，守到天亮！'
  };
  const nightArt=[null,
    'assets/art/ui/home/night-1.webp',
    'assets/art/ui/home/night-2.webp',
    'assets/art/ui/home/night-3.webp',
    'assets/art/ui/home/night-4.webp',
    'assets/art/ui/home/night-5.webp',
    'assets/art/ui/home/night-6.webp',
    'assets/art/ui/home/night-7.webp',
    'assets/art/ui/home/night-8.webp',
    'assets/art/ui/home/night-9.webp',
    'assets/art/ui/home/night-10.webp',
    'assets/art/ui/home/night-11.webp',
    'assets/art/ui/home/night-12.webp',
    'assets/art/ui/home/night-13.webp',
    'assets/art/ui/home/night-14.webp',
    'assets/art/ui/home/night-15.webp',
    'assets/art/ui/home/night-16.webp'
  ];
  function nightRowHtml(lv) {
    const p=getProg(lv.no), u=levelUnlock(lv.no);
    const state=p.clears?'已完成':u.ok?'已解锁':'未解锁';
    return `<button class="dh-oc ${p.clears?'done':u.ok?'ready':'locked'}" data-lv="${lv.no}">
      <img class="night-print" alt="" src="${nightArt[lv.no]}"><i><em>${jobNumber(lv.no)}</em>第 ${lv.night} 夜</i><b>${lv.title}</b>
      <small aria-label="${state}">${p.clears?starsHtml(p.stars):'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="'+(u.ok?'M13 11V6a4 4 0 0 1 8 0v1':'M7 11V7a5 5 0 0 1 10 0v4')+'"/><rect x="4" y="11" width="15" height="11" rx="3"/><path d="M11.5 15v4"/></svg>'}</small></button>`;
  }
  // Indexed by internal level number, not the order shown in the book.
  const agentHints = {
    1:['孩子刚睡着，下手轻点喵！','摇杆移手，按「拍」打蚊子。','花蚊跑得快，瞄准它的前方！','红圈一冒，蚊子就要吸血啦！','小心，别拍到孩子的皮肤。'],
    2:['装甲蚊皮厚，得拍两下！','炸弹蚊一拍就炸。','等它飞远再拍，别吵醒孩子！'],
    3:['慢慢转摇杆，对准了再出钩。','钩住炸弹蚊，就能安全拆弹！','收线有点慢，先挑最危险的。'],
    4:['听，床头有吊钟蚊！','铃声传开前，快出钩打断它。','钩住后连按「钩」，稳住再收线！'],
    5:['邻居刚下班，别吵醒他喵。','小熊、兔子和小鸭都拍不得！','沙发旁的遥控器也会响哦。'],
    6:['90 秒内找出 12 只蚊子！','按「射」放大，注意剩余电量。','哪里有折射，就把准星停在哪儿。','看到红环声纹，先拦住花蚊！','用镜片瞧瞧书架暗格的下沿。','集齐三件旧物，能拼出新工具！'],
    7:['吊钟蚊刚晃铃就出钩！','小心桌上的马灯。','碰倒了不扣睡眠，但要赔钱喵。'],
    8:['水花冒出来了，先瞄准虚线。','等鱼跃出水面，再对准鱼身出钩！','拖回跳鱼有额外报酬。','马灯和水瓶碰倒了都要赔哦。'],
    9:['一钩抓不完，分几次清掉蚊群。','木棚有两处窄缝，正对缝口出钩。','别让吊钟蚊响起来！','当心马灯、水瓶和收音机。'],
    10:['今晚换手拍，一拍能扫掉好几只！','等小蚊子聚在一起再拍。','避开马灯、水瓶和收音机喵。'],
    11:['70 秒，找齐 7 只蚊子！','窗台缝和衣柜角都有反光。','用镜片找回两件旧零件吧。','等炸弹蚊远离孩子，再引爆照明。','三件旧物能拼成节拍诱蚊盒！'],
    12:['盯住盒口，目标圈亮了就按「拍」。','单蚊拍一下，装甲蚊拍两下！','群聚蚊跟着鼓点连拍三下。','拍点会自动锁定，不用摇杆。'],
    13:['两台盒子轮流亮，跟着拍就好！','分裂蚊先拍一下，等它飞到对面。','到位后，再跟拍两下！'],
    14:['连线蚊排成一列，准备好喵！','沿着连线，跟节奏连拍四下。','四台盒子自动切换，不用选位置。'],
    15:['看到引信，按住「拍」两拍！','青色环走满一圈再松手。','松得太早，会扣睡眠哦。','分裂蚊先一后二，连线蚊拍四下。'],
    16:['最后一首，跟着原曲的鼓点走！','不用摇杆，听准节拍再出手。','装甲拍两下，群聚拍三下。','分裂先一后二，连线拍四下。','看到引信就按住，等青环走满！']
  };
  const residents=[
    ['孩子',26,72,'抱着旧兔子入睡，床头总留一盏小夜灯。','翻身后，先看清露在被子外的小腿。'],
    ['加班族',64,74,'忙了一整天，靠在沙发上睡着了。','遥控器和玩偶会发声，落手要避开。'],
    ['老钓客',16,42,'钓竿还在水边，人已经靠着椅子打盹。','钩鱼时留意马灯和水瓶。'],
    ['音乐人',78,36,'录音棚的灯还亮着，窗外已经升起月亮。','看准收缩环，跟着鼓点落拍。']
  ];
  const species={
    house:['家蚊','assets/art/mosquitoes/house/house_big.webp','飞得慢，路线比较直。','等它进入出手范围，再对准落点。'],
    flower:['花蚊','assets/art/mosquitoes/flower/flower_big.webp','飞得快，喜欢左右变向。','等它短暂停住，别追着尾巴拍。'],
    armor:['装甲蚊','assets/art/mosquitoes/armor/armor_big.webp','厚甲能挡住第一次拍击。','先破甲，再补一下。节拍关听二连拍。'],
    bomb:['炸弹蚊','assets/art/mosquitoes/bomb/bomb_big.webp','被拍中时爆炸，会惊动附近的客户。','远离客户再引爆，捕蚊钩能安全拆弹。'],
    bell:['吊钟蚊','assets/art/mosquitoes/house/house_big.webp','声音会打扰客户睡眠。','留意扩散的声波，及时出钩。'],
    cluster:['群聚蚊','assets/art/mosquitoes/house/house_big.webp','成群飞行，单只很小。','等它们聚拢再出手。节拍关连续拍三下。'],
    shadow:['隐身蚊','assets/art/mosquitoes/flower/flower_big.webp','暗处只有一丝折射。','放大观察，停稳准星再开火。'],
    split:['分裂蚊','assets/art/mosquitoes/split/split_big.webp','在两台诱蚊盒之间转移。','先拍一下，再去另一台连拍两下。'],
    line:['连线蚊','assets/art/mosquitoes/flower/flower_big.webp','排成一列，沿轨道移动。','跟着节奏连拍四下。'],
    hold:['引信蚊','assets/art/mosquitoes/bomb/bomb_big.webp','出现持续的蓄力环。','按住两拍，等环走满再松开。']
  };
  const bugKey=t=>({0:'house',1:'flower',2:'armor',3:'bomb',5:'bell',6:'cluster',8:'shadow',11:'flower',single:'house'})[t]||t;
  function nightBugs(n){
    const waves=levelOf(n).beatData?.waves||buildPlan(n);
    return [...new Set(waves.flatMap(w=>w.phrases?w.phrases.map(p=>p.t):w.seq||[]).map(bugKey).filter(k=>species[k]))];
  }
  const seen=new Set(),fresh=new Set();
  try{
    const saved=window.gameSave.getItem('atlas.v1');
    if(saved)for(const k of JSON.parse(saved))seen.add(k);
    else{
      for(const n of ORDER_CHAIN)if(getProg(n).clears)nightBugs(n).forEach(k=>seen.add(k));
      window.gameSave.setItem('atlas.v1',JSON.stringify([...seen]));
    }
  }catch{}
  window.recordNightBug=t=>{
    const k=bugKey(t);
    if(!species[k]||seen.has(k))return;
    seen.add(k);fresh.add(k);
    try{window.gameSave.setItem('atlas.v1',JSON.stringify([...seen]))}catch{}
  };
  const known=k=>testAll||seen.has(k);
  const met=c=>c.nights.some(n=>!progressLocked(n));
  function portrait(c){
    const [name,x,y]=residents[COMMISSIONS.indexOf(c)];
    return `<i class="profile-face ${met(c)?'':'unknown'}" style="background-image:url(${IMG[c.bgKey]});background-position:${x}% ${y}%"></i>`;
  }
  const specimen=k=>`<i class="specimen ${k} ${known(k)?'':'unknown'}"><img alt="" src="${species[k][1]}"></i>`;
  function tabs(page){
    return '<div class="archive-tabs">'+['关卡地图','客户档案','蚊种图鉴'].map((v,i)=>`<button data-library="${i}" aria-pressed="${page===i}">${v}</button>`).join('')+'</div>';
  }
  function library(host,focusPage=1,focusKey){
    const prev=document.activeElement;
    const modal=document.createElement('div');
    modal.className='archive-modal';
    host.append(modal);
    const close=()=>{modal.remove();prev?.focus({preventScroll:true})};
    function draw(page,key){
      const people=page===1;
      const keys=people?COMMISSIONS.map(c=>c.id):Object.keys(species);
      const visible=k=>people?met(commissionOf(k)):known(k);
      key=key||keys.find(visible)||keys[0];
      const unlocked=visible(key),c=commissionOf(key);
      const label=k=>!visible(k)?'未发现':people?residents[COMMISSIONS.indexOf(commissionOf(k))][0]:species[k][0];
      const art=k=>people?portrait(commissionOf(k)):specimen(k);
      const notes=people?residents[COMMISSIONS.indexOf(c)].slice(3):species[key].slice(2);
      const nights=people?c.nights:ORDER_CHAIN.filter(n=>nightBugs(n).includes(key)&&!progressLocked(n));
      modal.innerHTML=`<div class="map-spread archive-book" role="dialog" aria-modal="true" aria-label="${people?'客户档案':'蚊种图鉴'}">
        ${tabs(page)}<button class="dh-brief-back">‹ 返回</button>
        <div class="archive-left"><strong>${label(key)}</strong>${art(key)}
        <div class="archive-list">${keys.map(k=>`<button data-record="${k}" aria-label="${label(k)}" aria-pressed="${key===k}">${art(k)}</button>`).join('')}</div></div>
        <div class="archive-right">${unlocked?`<strong>${people?c.name:'辨认与应对'}</strong><p>${notes[0]}</p><p>${notes[1]}</p>
        <b>${people?'历史委托 · 已守 '+nights.filter(n=>getProg(n).clears).length+'/'+nights.length+' 夜':'出没关卡 · 已开放'}</b>
        <div class="archive-history">${nights.map(n=>`<button data-visit="${n}" ${progressLocked(n)?'disabled':''}><img src="${nightArt[n]}" alt="">${levelOf(n).title}<small>${progressLocked(n)?'未解锁':getProg(n).clears?getProg(n).stars+' ★':'可接单'}</small></button>`).join('')||'暂无开放关卡'}</div>`:`<strong>待收录</strong><p>${people?'解锁对应场景后，客户会出现在这里。':'守夜时遇见这种蚊子，就能点亮它的图鉴。'}</p>`}</div>
        <div class="map-binding"></div></div>`;
      modal.querySelector('.dh-brief-back').onclick=close;
      modal.querySelectorAll('[data-record]').forEach(b=>b.onclick=()=>draw(page,b.dataset.record));
      modal.querySelectorAll('[data-library]').forEach(b=>b.onclick=()=>{
        const next=+b.dataset.library;
        if(next)draw(next);else{close();showHome(null,true)}
      });
      modal.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>{
        const n=+b.dataset.visit;
        close();
        openBrief(n,()=>{showHome(null,true);library(overlay.querySelector('.demoHome'),page,key)});
      });
      focusDialog(modal);
      modal.onkeydown=((handler)=>e=>{e.stopPropagation();handler(e)})(modal.onkeydown);
    }
    draw(focusPage,focusKey);
  }
  function bindArchive(host,scene){
    host.querySelector('[data-profile]').onclick=()=>library(host,1,scene.id);
    host.querySelectorAll('[data-bug]').forEach(b=>b.onclick=()=>library(host,2,b.dataset.bug));
  }

  function openNightMap(scene, selected) {
    const root=overlay.querySelector('.demoHome');
    const veil=document.createElement('div');
    veil.className='dh-veil call-veil night-map';
    const nights=scene.nights;
    const points={
      2:[[190,222],[600,135]],
      4:[[90,237],[265,115],[515,230],[710,128]],
      5:[[85,240],[226,140],[331,245],[530,136],[705,232]]
    }[nights.length];
    const current=nights.find(n=>!getProg(n).clears && levelUnlock(n).ok);
    const trail=points.map(([x,y],i)=>{
      if(!i)return 'M'+x+' '+y;
      const [px,py]=points[i-1],mid=(x+px)/2;
      return 'C'+mid+' '+py+' '+mid+' '+y+' '+x+' '+y;
    }).join(' ');
    const stops=nights.map((n,i)=>{
      const p=getProg(n),locked=progressLocked(n),[x,y]=points[i];
      const state=locked?'未解锁':p.clears?p.stars+' 星':current===n?'当前':'可接单';
      return `<button data-map-night="${n}" class="map-pin ${locked?'locked':p.clears?'done':n===current?'current':''}" style="left:${x}px;top:${y}px" aria-label="第${i+1}夜 ${levelOf(n).title} ${state}">
        <b>${String(i+1).padStart(2,'0')}</b><span>${levelOf(n).title}</span>
        <small>${locked?'<i></i>未解锁':p.clears?starsHtml(p.stars):state}</small></button>`;
    }).join('');
    veil.innerHTML=`<div class="map-spread" role="dialog" aria-modal="true" aria-label="${scene.name}选夜">
      <div class="map-head"><button class="dh-brief-back">‹ 委托簿</button><strong>${scene.name}</strong><button data-profile aria-label="客户档案">${portrait(scene)}</button><span>已守 ${nights.filter(n=>getProg(n).clears).length} / ${nights.length} 夜</span></div>
      <div class="map-field" style="background-image:url(${IMG[scene.bgKey]})">
        <svg viewBox="0 0 790 355" aria-hidden="true"><path transform="translate(0 -27)" d="${trail}" fill="none" stroke="#ffda82" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 8"/></svg>
        ${stops}
      </div><div class="map-binding"></div><footer role="status">选择夜晚，查看玩法和目标</footer>
    </div>`;
    root.append(veil);
    bindArchive(veil,scene);
    const close=()=>{veil.remove();root.querySelector('[data-client="'+scene.id+'"]')?.focus({preventScroll:true});};
    veil.querySelector('.dh-brief-back').onclick=close;
    veil.onclick=e=>{if(e.target===veil)close();};
    veil.querySelectorAll('[data-map-night]').forEach(btn=>btn.onclick=()=>{
      const n=Number(btn.dataset.mapNight);
      if(progressLocked(n)){
        veil.querySelector('footer').textContent=levelUnlock(n).reqText;
        return;
      }
      openBrief(n,()=>openNightMap(scene,n));
    });
    focusDialog(veil);
    veil.querySelector('[data-map-night="'+(selected||current||nights[0])+'"]').focus({preventScroll:true});
  }
  function openBrief(lvNo,returnToMap) {
    const root=overlay.querySelector('.demoHome');
    if (!root) return;
    root.querySelector('.dh-veil')?.remove();
    const prev=document.activeElement, fromHome=root.classList.contains('outside');
    const veil=document.createElement('div');
    veil.className='dh-veil call-veil';
    root.appendChild(veil);
    let hintTimer, hintLevel, hintIndex=0;
    function stopHints(){clearTimeout(hintTimer);veil.remove();}
    function close(){stopHints();if(returnToMap)return returnToMap();prev?.focus({preventScroll:true});}
    function showHints(no){
      clearTimeout(hintTimer);
      if(hintLevel!==no){hintLevel=no;hintIndex=0;}
      const lines=agentHints[no];
      const bubble=veil.querySelector('.agent-line');
      function speak(){
        if(!bubble.isConnected)return;
        const line=lines[hintIndex];
        const chars=Array.from(line);
        bubble.setAttribute('aria-label',line);
        bubble.replaceChildren(...chars.map(ch=>{
          const el=document.createElement('b');
          el.textContent=ch;
          el.style.visibility='hidden';
          return el;
        }));
        // Measure the final wrapped lines once so the bubble stays still as text appears.
        bubble.style.width='';
        const range=document.createRange();
        range.selectNodeContents(bubble);
        const rows=new Map();
        for(const r of range.getClientRects()){
          const y=Math.round(r.top);
          const bounds=rows.get(y)||[r.left,r.right];
          rows.set(y,[Math.min(bounds[0],r.left),Math.max(bounds[1],r.right)]);
        }
        const scale=bubble.getBoundingClientRect().width/bubble.offsetWidth;
        const width=Math.max(...Array.from(rows.values(),([l,r])=>r-l));
        if(scale && width)bubble.style.width=Math.ceil(width/scale+34)+'px';
        const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let n=0;
        function type(){
          if(!bubble.isConnected)return;
          do {bubble.children[n++].style.visibility='visible';} while(reduced && n<chars.length);
          if(n<chars.length)hintTimer=setTimeout(type,72);
          else hintTimer=setTimeout(()=>{
            hintIndex=(hintIndex+1)%lines.length;
            speak();
          },Math.max(1600,chars.length*125));
        }
        type();
      }
      speak();
    }
    const symbols={
      lens:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
      star:'<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
      map:'<path d="M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15"/>',
      moon:'<path d="M11 3a9 9 0 1 0 10 11A8 8 0 0 1 11 3Z"/>',
      check:'<circle cx="12" cy="12" r="10"/><path d="m6 12 4 4 8-9"/>',
      lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/>',
      noise:'<path d="M2 9h4l6-5v16l-6-5H2zM16 9q3 3 0 6M19 5q6 7 0 14"/>',
      note:'<path d="M8 17V5l12-2v12M8 9l12-2"/><ellipse cx="5" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
      safe:'<path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6"/>',
      next:'<path d="M4 12h16m-7-7 7 7-7 7"/>'
    };
    const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${symbols[k]}</svg>`;
    const stamps = {
      moon: 'assets/art/ui/book/moon-stamp.webp',
      bug: 'assets/art/ui/book/bug-stamp.webp',
      sleep: 'assets/art/ui/book/sleep-stamp.webp',
      patch: 'assets/art/ui/book/patch-stamp.webp',
      bite: 'assets/art/ui/book/bite-stamp.webp',
      warn: 'assets/art/ui/book/warn-stamp.webp',
      bell: 'assets/art/ui/book/bell-stamp.webp',
      music: 'assets/art/ui/book/music-stamp.webp',
      lens:'assets/art/ui/book/lens.png'
    };
    const stamp=k=>'<img class="stamp" alt="" src="'+stamps[k]+'">';
    function goalArt(label){
      return stamp(/被咬|叮咬/.test(label)?'bite':/误伤|赔偿|易碎/.test(label)?'patch':
        /睡眠/.test(label)?'sleep':/守夜/.test(label)?'moon':/噪音|铃声/.test(label)?'bell':
        /拍|连击|节奏/.test(label)?'music':/旧物|收集/.test(label)?'lens':
        /击杀|蚊/.test(label)?'bug':'warn');
    }
    function display(no){
      const lv=levelOf(no), comm=commissionOf(lv.no), p=getProg(lv.no);
      const u=levelUnlock(lv.no), tool=TOOLS[lv.defaultTool];
      const scene=IMG[lv.bgKey]||IMG[comm.bgKey];
      const tips = {
        1:['摇杆移手，按「拍」打蚊子','红环预警吸血，避开孩子的皮肤'],
        2:['装甲蚊要连拍两下','炸弹蚊远离孩子后再拍'],
        3:['摇杆瞄准，按「钩」抓回','钩住炸弹蚊可安全拆弹'],
        4:['铃声扩散前钩住吊钟蚊','连按「钩」拉满进度，稳住收线'],
        5:['摇杆移手，按「拍」清蚊','避开玩偶和遥控器，以免吵醒客人'],
        6:['按「射」放大，90 秒内清掉 12 只','放大耗电，远离客人再引爆照明'],
        7:['摇杆瞄准，按「钩」抓回','打断铃声，别碰倒马灯'],
        8:['瞄准虚线，鱼出水后出钩','钩鱼有奖金，碰倒易碎品要赔钱'],
        9:['群聚蚊分批钩，藏蚊要对准缝口','打断铃声，避开易碎品'],
        10:['等蚊群聚拢，一拍打掉多只','别拍到马灯、水瓶和收音机'],
        11:['70 秒内清掉 7 只蚊子','用镜片搜寻窗台缝和衣柜角'],
        12:['收缩环落到目标圈时按「拍」','单蚊拍一下，装甲两下，群聚三下'],
        13:['跟着两台盒子的亮圈按「拍」','分裂蚊先拍一下，到对面再拍两下'],
        14:['跟着拍点走，自动切换装置','连线蚊排成一列，按节奏连拍四下'],
        15:['引信蚊出现时，按住「拍」两拍','等青色蓄力环走满再松手'],
        16:['听原曲鼓点按「拍」，自动锁定','看清蚊型，分辨单拍、连拍和长按']
      }[no];
      const pages={
        goals:'<div class="targets">'+lv.goals.map(g=>`<div>${goalArt(g.label)}<span>${g.label}</span>${icon('star')}</div>`).join('')+'</div>',
        info:'<div class="job-scroll">'+tips.map((text,i)=>`<div class="book-tip">${i?stamp('warn'):badge(lv.defaultTool)}<span>${text}</span></div>`).join('')+'</div>'
      };
      veil.innerHTML=`<div class="job-sheet spread-job" role="dialog" aria-modal="true" aria-label="委托详情">
        <div class="book-leaf">
          <div class="job-head"><button class="dh-brief-back">‹ ${returnToMap?'地图':fromHome?'天台':'返回'}</button><strong>${lv.title}</strong><span>${jobNumber(lv.no)}/16</span></div>
          <div class="book-photo"><img alt="${comm.name} 第${lv.night}夜" src="${scene}">
            ${lv.no===5?'<i class="shelf-risk">玩偶</i><i class="remote-risk">遥控器</i>':''}
            <small>${lv.metaL}</small>
            <div class="archive-links"><button data-profile aria-label="客户档案">${portrait(comm)}</button>${nightBugs(no).map(k=>`<button data-bug="${k}" aria-label="${known(k)?species[k][0]:'未发现'}">${specimen(k)}</button>`).join('')}</div>
          </div>
          <div class="book-content">${pages.info}</div><div class="goal-page"><strong>守夜目标</strong>${pages.goals}</div>
        <div class="job-actions"><div class="job-tool">${badge(lv.defaultTool)}<div>${tool.name}<small>${toolOwned(lv.defaultTool)?toolBuildText(lv.defaultTool):testAll?'测试借用':'未购入'}</small></div></div>
        <button class="dh-brief-go seal" ${u.ok?"":"disabled"}><i aria-hidden="true" data-tool="${lv.defaultTool}">${stamp("bug")}${badge(lv.defaultTool)}</i>${!u.ok?"未解锁":p.clears?"再守一夜":"出发"}</button></div>
        ${u.ok?"":'<div class="job-lock" tabindex="0">'+u.reqText+'</div>'}
        </div>
        <div class="book-rings" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      </div>`;
      {
        const agent=document.createElement('div');
        agent.className='office-cat brief-agent';
        agent.innerHTML='<i class="art-cut"></i><span class="agent-line"></span>';
        veil.appendChild(agent);
        showHints(no);
      }
      bindArchive(veil,comm);
      veil.querySelector('.dh-brief-back').onclick=close;
      veil.querySelector('.dh-brief-go').onclick=()=>{if(u.ok){stopHints();startLevel(lv.no);}};
      focusDialog(veil);
    }
    veil.onclick=e=>{if(e.target===veil)close();};
    display(lvNo);
  }
  function focusDialog(veil) {
    const items=Array.from(veil.querySelectorAll('button:not(:disabled),summary,[tabindex="0"]'));
    items[0]?.focus({preventScroll:true});
    veil.onkeydown=e=>{
      if(e.key==='Escape'){e.stopPropagation();veil.querySelector('.dh-brief-back,.sk-close').click();}
      if(e.key!=='Tab')return;
      const i=items.indexOf(document.activeElement);
      if(e.shiftKey&&i===0){e.preventDefault();items.at(-1).focus();}
      else if(!e.shiftKey&&i===items.length-1){e.preventDefault();items[0].focus();}
    };
  }

  // 挂板只负责选工具。购买或升级在打开的手册中单独确认。
  // 工具挂板的彩绘徽章；战斗 HUD 仍用原有的单色符号。
  function badge(key){return TOOLS[key].icon;}
  let branchIndex=0;
  const shelfArt = {
    hand: 'assets/art/ui/combat/hand.webp',
    hook: 'assets/art/ui/home/kit-hook.webp',
    gun: 'assets/art/ui/home/kit-gun.webp',
    beat: 'assets/art/ui/home/kit-beat.webp'
  };
  const toolPrice = amount => '<span class="fund-price"><img src="assets/art/ui/home/icon_fund.webp" alt="资金">'+amount+'</span>';
  function toolShelfCard(key) {
    const T=TOOLS[key], owned=toolOwned(key);
    const note=owned?'升级 '+toolLv(key)+' / '+skillTotal(key):key==='beat'?'零件 '+relicCount()+' / 3':'购入 '+toolPrice(SKILL_TREE[key].purchase);
    return `<button class="ws-btn ${key} ${owned?'open':''}" data-tool="${key}">
      <i><img alt="" src="${shelfArt[key]}"></i><b>${T.name}</b><small>${note}</small></button>`;
  }
  // Pictograms: motion, spread, protection, impact; swivel, reel, cluster, reach;
  // aim, night sight, crosshair, quiet; beat window, rest, hold, sound income.
  const skillMarks={
    hand:['M3 7h8M2 12h7M4 17h7M12 5l7 7-7 7M17 5l6 7-6 7','M5 19L2 8Q12 0 22 8L19 19Q12 14 5 19Z M12 18v-7M9 14l3-3 3 3','M12 2L3 6v6q1 7 9 10 8-3 9-10V6Z M8 12l3 3 5-6','M9 6Q2 12 9 18M15 6q7 6 0 12M6 3Q-2 12 6 21M18 3q8 9 0 18M12 11v2'],
    hook:['M3 12a9 9 0 1 1 9 9M3 6v6h6M12 8v6q4 5 5 0','M2 6h20M2 18h20M6 6v12M18 6v12M7 10h10M7 14h10M10 3h4','M12 2v12q-2 7-7 1l-2-4m18 0-2 4q-5 6-7-1M5 5h1m12 0h1','M2 8V4h5M17 4h5v4M2 16v4h5M17 20h5v-4M12 5v8q-5 8-6 0'],
    gun:['M2 6h9M2 12h6M3 18h8M21 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M16 3v5M16 16v5','M2 12Q12-2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0','M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v7M12 16v7M1 12h7M16 12h7M12 12h.1','M3 9h4l6-5v16l-6-5H3ZM16 9l6 6M22 9l-6 6'],
    beat:['M2 12h4l3-9 5 18 4-9h4','M14 3Q3 15 21 16A10 10 0 1 1 14 3ZM17 4v5M15 6h5','M12 2a10 10 0 1 1-9 6M12 7v6l4 3M2 3l1 5 5-1','M8 16V5l12-3v10M8 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M14 19h8M18 16v6']
  };
  function palmPreview(){
    const m=computeToolMods('hand');
    const style=[
      '--cycle:'+ (3/m.moveMul)+'s',
      '--reach:'+(68+m.radiusAdd*2)+'px',
      '--guard:'+(1-m.wrongMul),
      '--safe-zone:'+(72*m.accMul)+'px',
      '--pulse:'+m.shockRadius*2+'px',
      '--stun:'+m.shockSeconds+'s'
    ].join(';');
    return `<div class="preview-action demo-hand" aria-hidden="true" style="${style}">
      <div class="palm-radius"></div>
      ${m.wrongMul<1?'<div class="palm-guard">✚</div>':''}
      ${m.shockRadius?'<div class="palm-pulse"></div><img alt="" class="stunned-bug" src="assets/art/ui/book/bug-stamp.webp">':''}
      <img class="demo-bug" alt="" src="assets/art/ui/book/bug-stamp.webp">
      <img class="display-tool" alt="" src="${shelfArt.hand}">
    </div>`;
  }
  function toolTreeHtml(key) {
    const T=TOOLS[key],def=SKILL_TREE[key],owned=toolOwned(key);
    const br=def.branches[branchIndex],count=skillLv(key,br.id),next=br.levels[count];
    const diagram=def.branches.map((b,i)=>{
      const n=skillLv(key,b.id);
      return `<button class="branch" data-index="${i}" aria-pressed="${i===branchIndex}">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${skillMarks[key][i]}"/></svg><span>${b.short}<small>${!owned?"未解锁":n===3?"已满级":n?"已改装":"未改装"}</small><span class="grade" aria-label="${n}级">${b.levels.map((_,j)=>j<n?"<b></b>":"<i></i>").join("")}</span></span></button>`;
    }).join('');
    const price=owned?next?.cost:def.purchase;
    const locked=!owned&&key==='beat';
    const action=locked?'收集零件 '+relicCount()+'/3':owned&&!next?'已达最高级':
      fundNow()<price?'请支付 '+toolPrice(price):(owned?'升级 ':'购入 ')+toolPrice(price);
    return `<div class="dh-veil sk-veil"><div class="bench" role="dialog" aria-modal="false" aria-label="工具改装">
      <div class="felt"><div class="bench-top"><strong>${T.name}</strong><button class="sk-close">↶ 返回工具间</button><small>${owned?'已升级 '+toolLv(key)+' / '+skillTotal(key):'未解锁'}</small></div>
      <div class="bench-how">${T.how}</div>
      ${key==="hand"?palmPreview():`<div class="preview-action demo-${key}" aria-hidden="true"><img class="demo-bug" alt="" src="assets/art/ui/book/bug-stamp.webp"><img class="display-tool" alt="" src="${shelfArt[key]}"><i></i></div>`}
      </div>
      <div class="repair"><div class="bench-top"><strong>${br.short}</strong></div>

      <div class="skill-copy">${br.desc}</div>
      <ol>${br.levels.map((n,i)=>`<li class="${i<count?'lit':i===count?'upcoming':''}"><i>${i<count?'✓':''}</i>${n.text}</li>`).join('')}</ol>
      <div class="bench-top bench-pay"><small>${locked?'停电夜、回访夜收集旧镜零件':!owned?'购入后可改装':next?'下一阶 · '+(count+1)+'/3':'此项已满级'}</small><button class="sk-node next seal" data-tool="${key}" data-branch="${br.id}" ${locked||!price||price>fundNow()?'disabled':''}>${action}</button></div>
      </div><div class="bench-rack" aria-label="当前工具的改装路线">${diagram}</div></div></div>`;
  }

  let selectedComm = '';
  let openToolPanel = null;
  function mountExterior(root) {
    const nights = ORDER_CHAIN.filter(no => !levelOf(no).hidden);
    const pending = nights.map(levelOf).filter(l => !getProg(l.no).clears);
    const task = pending.find(l => levelUnlock(l.no,{ignoreTest:true}).ok && toolOwned(l.defaultTool));
    const home = document.createElement('div');
    home.className = 'roof';
    let current = task || pending[0] || levelOf(nights[nights.length-1]);
    home.innerHTML = `
      <img class="agency-mark" src="assets/art/ui/logo/logo.webp" alt="灭蚊事务所">
      <div class="roof-menu">
        <div class="night-card"></div>
        <div class="night-strip"></div>
      </div>
      <div class="roof-nav">
        <button class="roof-book"><i class="art-cut"></i><span>委托</span></button>
        <button class="roof-tools"><i class="art-cut"></i><span>工具</span></button>
      </div>
      <button class="office-cat"><i class="art-cut"></i><span>可以翻新啦！</span></button>
      <aside class="news-slip"><div class="news-head"><b>小城晚报</b><small>夜班快讯</small></div><div class="news-lead"></div></aside>`;
    function renderNight() {
      const lv = current, client = commissionOf(lv.no), index = nights.indexOf(lv.no);
      const first = Math.max(0, Math.min(index - 2, nights.length - 5));
      const [place,who] = client.client.split(' · ');
      const card = home.querySelector('.night-card');
      const strip = home.querySelector('.night-strip');
      const allowed = levelUnlock(lv.no).ok;
      const needsTool = !testAll && allowed && !toolOwned(lv.defaultTool);
      const label = !allowed ? '查看解锁条件' : needsTool ? '查看工具' : '向右滑动接听';
      const arrow = '<svg viewBox="0 0 32 36" aria-hidden="true"><path d="M22 4L8 18l14 14" fill="none" stroke="#643e23" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 3L8 17l14 14" fill="none" stroke="#ffcf66" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 1L7 16" stroke="#fff1b6" stroke-width="2.5" stroke-linecap="round"/></svg>';
      const neighbor = dir => nights[index+dir];
      function preview(dir) {
        const no = neighbor(dir);
        if (no == null) return '';
        const item = levelOf(no);
        return `<button class="paper-side ${dir<0?'left':'right'} ${progressLocked(no)?'dim':''}"
          data-step="${dir}" aria-label="${dir<0?'上一夜':'下一夜'} · ${item.title}">
          <b>第${item.night}夜</b>
          <img alt="" draggable="false" src="${nightArt[no]}">
          <span>${item.title}</span></button>`;
      }
      card.innerHTML = `
        ${preview(-1)}${preview(1)}
        <div class="paper-front">
        <div class="night-title">${place}<b>${who || client.name}</b></div>
        <div class="night-art ${progressLocked(lv.no)?'dim':''}" style="background-image:linear-gradient(0deg,#07131f50,#07131f99 21%,transparent 54%),url(${nightArt[lv.no]})">
          <div class="call-status">
            <svg width="17" height="16" viewBox="0 0 18 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <circle cx="3" cy="8" r="1" fill="currentColor"/><path d="M7 5q3 3 0 6M10 3q5 5 0 10M13 1q7 7 0 14"/>
            </svg>
            <span>夜班来电</span><time datetime="23:59">23:59</time>
            <svg class="call-reception" width="76" height="16" viewBox="0 0 76 16" aria-hidden="true" fill="currentColor">
              <rect x="1" y="11" width="3" height="4" rx="1"/><rect x="5.5" y="8" width="3" height="7" rx="1"/><rect x="10" y="5" width="3" height="10" rx="1"/><rect x="14.5" y="2" width="3" height="13" rx="1"/>
              <path d="M26 5Q35 0 44 5M29 8Q35 4.5 41 8M32 11Q35 9 38 11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><circle cx="35" cy="14" r="1.45"/>
              <rect x="53" y="3" width="19" height="10.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="55" y="5" width="12" height="6.5" rx="1"/><rect x="74" y="6" width="2" height="4.5" rx="1"/>
            </svg>
          </div>
          <strong>第${lv.night}夜</strong><div class="night-stars">${starsHtml(getProg(lv.no).stars)}</div>
          <div class="night-meta"><b>${lv.tool}</b>　${lv.metaL}</div>
          <button class="roof-call" aria-label="${label}"><i aria-hidden="true"><img alt="" src="assets/art/ui/home/phone.webp"></i>${label}<b>»</b></button>
        </div>
        </div>
        <button class="night-prev" aria-label="上一关" ${index===0?'disabled':''}>${arrow}</button><button class="night-next" aria-label="下一关" ${index===nights.length-1?'disabled':''}>${arrow}</button>`;
      strip.innerHTML = nights.slice(first,first+5).map(no=>{
        const item=levelOf(no), locked=progressLocked(no);
        return `<button data-night="${no}" aria-label="第${jobNumber(no)}关 ${item.title}${locked?' 未解锁':''}" aria-pressed="${no===lv.no}" class="${locked?'dim':''}" style="--scene:url(${nightArt[no]})">${locked?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></svg>':''}<span>${item.title}</span></button>`;
      }).join('');
      const front=card.querySelector('.paper-front');
      const motion=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      function choose(no,dir=Math.sign(nights.indexOf(no)-index)){
        if(no==null || no===current.no)return;
        const old=front.style.transform || 'none';
        current=levelOf(no);
        renderNight();
        if(!motion || !card.animate)return;
        const timing={duration:330,easing:'cubic-bezier(.22,.72,.28,1)'};
        const incoming=card.querySelector('.paper-front');
        const outgoing=card.querySelector(dir>0?'.left':'.right');
        incoming.animate([
          {transform:'translateX('+dir*62+'px) scale(.84) rotate('+dir*6+'deg)',filter:'brightness(.78)'},
          {transform:'translateX('+dir*42+'px) scale(.97) rotate('+dir*3+'deg)',offset:.42},
          {transform:'none',filter:'brightness(1)'}],timing);
        outgoing.animate([{transform:old,opacity:1},{transform:'translateX('+(-dir*85)+'px) rotate('+(-dir*10)+'deg) scale(.94)',offset:.5},
          {transform:getComputedStyle(outgoing).transform}],timing);
      }
      strip.onclick=e=>{const btn=e.target.closest('[data-night]');if(btn)choose(+btn.dataset.night)};
      const turn=dir=>choose(neighbor(dir),dir);
      card.querySelector('.night-prev').onclick=()=>turn(-1);
      card.querySelector('.night-next').onclick=()=>turn(1);
      card.querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>turn(+btn.dataset.step));
      let swipe=null;
      front.onpointerdown=e=>{
        if(!e.isPrimary || e.button!==0 || e.target.closest('button'))return;
        swipe={x:e.clientX,w:front.getBoundingClientRect().width};
        front.setPointerCapture(e.pointerId);
      };
      front.onpointermove=e=>{
        if(!swipe || !motion)return;
        const dx=Math.max(-.24,Math.min(.24,(e.clientX-swipe.x)/swipe.w));
        front.style.transform='translateX('+dx*100+'%) rotate('+dx*21+'deg)';
      };
      function resetSwipe(){
        swipe=null;
        const old=front.style.transform;
        front.style.transform='';
        if(motion && old && front.animate)front.animate([{transform:old},{transform:'none'}],160);
      }
      front.onlostpointercapture=front.onpointercancel=resetSwipe;
      front.onpointerup=e=>{
        if(!swipe)return;
        const dx=(e.clientX-swipe.x)/swipe.w;
        if(Math.abs(dx)<.13)return resetSwipe();
        swipe=null;
        const dir=dx<0?1:-1;
        if(neighbor(dir)==null)return resetSwipe();
        turn(dir);
      };
      const call=card.querySelector('.roof-call');
      const accept=()=>needsTool ? desk('tools') : openBrief(lv.no);
      let start=null, dragged=false;
      call.onpointerdown=e=>{
        if(!e.isPrimary || e.button!==0)return;
        start=e.clientX;dragged=false;call.setPointerCapture(e.pointerId);
      };
      function fraction(e){return Math.max(0,Math.min(1,(e.clientX-start)/call.getBoundingClientRect().width/.82))}
      call.onpointermove=e=>{
        if(start===null)return;
        if(Math.abs(e.clientX-start)>5)dragged=true;
        call.style.setProperty('--slide',fraction(e)*82+'%');
      };
      call.onpointerup=e=>{
        if(start===null)return;
        const ok=fraction(e)>.8;
        start=null;call.style.removeProperty('--slide');
        if(ok){dragged=true;accept()}
      };
      call.onpointercancel=()=>{start=null;call.style.removeProperty('--slide')};
      call.onclick=e=>{if(!dragged||!e.detail)accept()};
      home.querySelector('.news-lead').textContent=callNotes[lv.no]||lv.title;

    }
    renderNight();
    root.appendChild(home);
    window.OfficeEstate.mount(home, fundNow);
    const guide = document.createElement('div');
    guide.className = 'office-cat brief-agent book-agent';
    const lead = selectedComm ? commissionOf(selectedComm) : commissionOf(current.no);
    const suggestion = lead.nights.find(n => !getProg(n).clears && levelUnlock(n).ok);
    const tip = selectedComm
      ? suggestion ? '选「'+levelOf(suggestion).title+'」，我来讲讲怎么玩！' : '挑一夜看看吧，喵！'
      : !pending.length ? '每家都守过啦，想回访哪一家？'
      : '先去「'+lead.name+'」吧！';
    guide.innerHTML = '<i class="art-cut"></i><span class="agent-line"></span>';
    guide.querySelector('span').textContent = tip;
    root.appendChild(guide);
    const back = document.createElement('button');
    back.className = 'roof-back';
    back.innerHTML = '<svg aria-hidden="true" viewBox="0 0 28 24"><path fill="currentColor" d="M13 1 1 11l12 10v-6c7 0 11 3 14 8 0-11-5-15-14-16Z"/></svg><span>返回事务所</span>';
    root.appendChild(back);
    function desk(page) {
      if (!root.classList.contains('outside') || home.querySelector('.renovating')) {
        showHome(null,page==='tools'?'tools':true);
        return;
      }
      root.classList.remove('outside');
      root.classList.toggle('tool-focus', page === 'tools');
      root.querySelector(page === 'tools' ? '.ws-btn' : '.dh-client')?.focus({preventScroll:true});
    }
    home.querySelector('.roof-book').onclick = () => desk('book');
    home.querySelector('.roof-tools').onclick = () => desk('tools');
    home.querySelector('.office-cat').onclick = () => home.querySelector('.estate-open')?.click();
    back.onclick = () => {
      const focus = root.classList.contains('tool-focus') ? '.roof-tools' : '.roof-book';
      showHome();
      overlay.querySelector(focus)?.focus({preventScroll:true});
    };
    root.onkeydown = e => {
      if (e.key !== 'Escape' || root.querySelector('.dh-veil')) return;
      if(root.classList.contains('outside')) { root.querySelector('.estate-close')?.click(); return; }
      if (selectedComm) root.querySelector('.dh-cback')?.click();
      else back.click();
    };
  }
  function showHome(selectComm, desk = false) {
    if (!desk && !selectComm) { selectedComm = ""; openToolPanel = null; }
    running = false; paused = false;
    window.__homeShowing = true;
    window.__currentOrder = 0;
    if (selectComm) selectedComm = commissionOf(selectComm).id;
    if (!COMMISSIONS.some((c) => c.id === selectedComm)) selectedComm = '';
    if (desk !== 'tools') openToolPanel = null;
    if (window.__beatAudioStop) window.__beatAudioStop();
    if (typeof window.__bgm === 'function') window.__bgm('office');
    document.querySelectorAll('body > .result2').forEach((e) => e.remove());
    document.querySelectorAll('.center-brief').forEach((e) => e.remove());
    if (briefTimer) { clearTimeout(briefTimer); briefTimer = null; }
    main.classList.remove('home-mode', 'result-mode', 'hook-mode', 'gun-mode', 'beat-mode', 'playing', 'rage');
    main.classList.add('home-mode');
    overlay.classList.add('home-mode');
    overlay.style.display = 'grid';
    const curComm = selectedComm ? commissionOf(selectedComm) : null;
    const dispatchBody = curComm
      ? '<div class="dh-cnights">' + curComm.nights.map((no) => nightRowHtml(levelOf(no), curComm)).join('') + '</div>'
      : '<div class="dh-clients">' + COMMISSIONS.map(clientCardHtml).join('') + '</div>';
    const dispatchHead = curComm
      ? '<button class="dh-cback">‹ 委托簿</button><strong>'+curComm.name+'</strong>'
      : '<strong>委托簿</strong><span>'+(testAll?'全关开放':'按进度解锁')+'</span>';
    overlay.innerHTML = `<div class="demoHome ${testAll?'test-all':''}">
      <div class="mode-bar" role="group" aria-label="游戏模式，存档独立">
        <button data-mode="normal" aria-pressed="${!testAll}">正常体验</button>
        <button data-mode="test" aria-pressed="${testAll}">测试全开</button>
        ${testAll?`<select aria-label="全关卡直达"><option value="">16 关直达</option>${ORDER_CHAIN.map((no,i)=>`<option value="${no}">${i+1} · ${commissionOf(no).name} · ${levelOf(no).title}</option>`).join('')}</select>`:''}
      </div>
      <div class="dh-wallet">
        <span class="dw-pill" title="事务所资金"><img src="assets/art/ui/home/icon_fund.webp" alt="资金"><em>${fundNow()}</em></span>
        <span class="dw-pill rep" title="声望"><img src="assets/art/ui/home/icon_rep.webp" alt="声望"><em>${repNow()}</em></span>
      </div>
      <button class="dh-gear" id="dhGear" aria-label="设置"><img alt="" src="assets/art/ui/home/btn_gear.webp"></button>
      <div id="dhSub" role="status" class="${homeNotice?'notice':''}">${homeNotice}</div>
      <div class="dh-dispatch plank" aria-label="委托簿">
        ${tabs(0)}<div class="dh-disp-head">${dispatchHead}</div>${dispatchBody}
      </div>
      <aside class="dh-workshop plank">
        <div class="ws-head"><strong>工具间</strong><span>挑一件看看</span></div>
        <div class="ws-list">${TOOL_KEYS.map(toolShelfCard).join('')}</div>
      </aside>
      ${openToolPanel?toolTreeHtml(openToolPanel):''}
    </div>`;
    const root = overlay.querySelector('.demoHome');
    mountExterior(root);
    root.querySelectorAll('.dh-dispatch [data-library]').forEach(b=>b.onclick=()=>{
      if(+b.dataset.library)library(root,+b.dataset.library);
      else if(selectedComm){selectedComm='';showHome(null,true)}
    });
    if (!desk && !selectComm) root.classList.add('outside');
    else if (desk === 'tools') root.classList.add('tool-focus');
    const gear = overlay.querySelector('#dhGear');
    if (gear) gear.onclick = () => { if (window.__showSettings) window.__showSettings(); };
    root.querySelectorAll('[data-mode]').forEach(btn=>{
      btn.onclick=()=>setTestAll(btn.dataset.mode==='test');
    });
    const jump=root.querySelector('.mode-bar select');
    if(jump) jump.onchange=()=>{
      const no=Number(jump.value);
      jump.value='';
      if(testAll && ORDER_CHAIN.includes(no)) openBrief(no);
    };
    const backBtn = overlay.querySelector('.dh-cback');
    if (backBtn) backBtn.onclick = (e) => { e.stopPropagation(); selectedComm = ''; showHome(null, true); };
    overlay.querySelectorAll('.dh-client').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const scene = commissionOf(btn.dataset.client);
        openNightMap(scene);

      };
    });
    overlay.querySelectorAll('.ws-btn').forEach(btn => {
      btn.onclick = () => {
        openToolPanel = btn.dataset.tool;
        branchIndex = 0;
        showHome(null,'tools');
      };
    });
    root.querySelectorAll('.branch').forEach(btn => {
      btn.onclick = () => {
        branchIndex = Number(btn.dataset.index);
        showHome(null,'tools');
        overlay.querySelector('.branch[aria-pressed="true"]')?.focus({preventScroll:true});
      };
    });
    const pay=root.querySelector('.sk-node.next');
    if(pay) pay.onclick=()=>{
      if (!pay.isConnected || pay.disabled) return;
      const key=pay.dataset.tool;
      if(toolOwned(key)) learnSkill(key,pay.dataset.branch);
      else buyTool(key);
      showHome(null,'tools');
    };
    overlay.querySelectorAll('.dh-oc').forEach((btn) => {
      btn.onclick = (e) => { e.stopPropagation(); openBrief(Number(btn.dataset.lv)); };
    });
    const skVeil = overlay.querySelector('.sk-veil');
    if (skVeil) {
      function closeManual() {
        const key=openToolPanel;
        openToolPanel=null;
        showHome(null,'tools');
        overlay.querySelector('.ws-btn.'+key)?.focus({preventScroll:true});
      }
      const officeBack=root.querySelector('.roof-back');
      officeBack.hidden=true;
      officeBack.onclick=closeManual;
      skVeil.onclick = e => { if (e.target === skVeil) closeManual(); };
      skVeil.querySelector('.sk-close').onclick = closeManual;
      root.querySelector('.roof-tools').onclick=closeManual;
      root.querySelector('.roof-book').onclick=()=>{selectedComm='';showHome(null,true);};
      root.querySelector('.estate-open').onclick=()=>{
        showHome();
        overlay.querySelector('.estate-open').click();
      };
      root.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();closeManual();}};
      skVeil.querySelector('.sk-close').focus({preventScroll:true});
    }
  }

  // ---------- 委托簿：点开夜晚委托单查看详情后，再决定是否接单 ----------
  function showCommission(noOrComm) {
    showHome(commissionOf(noOrComm).id);
  }

  function startLevel(no) {
    const lv = levelOf(no);
    const u = levelUnlock(lv.no);
    if (!u.ok) {
      setHomeNotice((lv.hidden ? '该委托暂未开放' : '「' + lv.title + '」尚未解锁：' + u.reqText));
      showHome();
      return false;
    }
    const toolKey = lv.defaultTool;
    if (!testAll && (!TOOLS[toolKey] || !toolOwned(toolKey))) {
      setHomeNotice('尚未拥有本夜指定工具「' + (TOOLS[toolKey] ? TOOLS[toolKey].name : toolKey) + '」');
      showHome();
      return false;
    }
    refreshToolMods();
    window.__currentToolLv = toolLv(toolKey);
    const p = getProg(lv.no);
    const order = p.clears + 1;
    const isHook = toolKey === 'hook';
    const isGun = toolKey === 'gun';
    const isBeat = toolKey === 'beat';
    const comm = commissionOf(lv.no);
    window.__homeShowing = false;
    fresh.clear();
    window.__currentLevel = lv.no;
    window.__currentChapter = lv.no;
    window.__currentTool = toolKey;
    window.__currentOrder = order;
    window.__hookMode = isHook;
    window.__gunMode = isGun;
    window.__beatMode = isBeat;
    window.__beatData = isBeat ? lv.beatData : null;
    window.__prepScene = {
      no: lv.no, name: lv.name, title: lv.title, tool: TOOLS[toolKey].name, toolKey: toolKey,
      order: order, night: lv.night, commission: comm.name, client: comm.client, chapters: 3,
    };
    window.__SERVICE_GOALS = lv.goals;
    applyScene(lv);
    window.__activePlan = buildPlan(lv.no, { order: order });
    if (typeof window.__bgm === 'function') window.__bgm('night');
    overlay.classList.remove('home-mode');
    overlay.innerHTML = '';
    overlay.style.display = 'none';
    main.classList.remove('home-mode', 'result-mode');
    main.classList.toggle('hook-mode', isHook);
    main.classList.toggle('gun-mode', isGun);
    main.classList.toggle('beat-mode', isBeat);
    const hitBtnNow = $('#hit');
    if (hitBtnNow) {
      const lb = isGun ? '射' : isHook ? '钩' : '拍';
      hitBtnNow.dataset.label = lb;
      hitBtnNow.textContent = lb;
    }
    if (window.__hookResetVisual) window.__hookResetVisual();
    lastGoalKey = ''; lastWaveHtml = '';
    reset();
    if (typeof say === 'function') say(lv.title + ' · ' + TOOLS[toolKey].name);
    showCenterBrief(lv);
    return true;
  }
  window.__startLevel = startLevel;
  window.__showHome = showHome;
  window.__showCommission = showCommission;
  window.__openBrief = openBrief;
  window.__LEVELS = LEVELS.filter((l) => !l.hidden);
  window.__ALL_LEVELS = LEVELS;
  window.__ORDER_CHAIN = ORDER_CHAIN.slice();
  window.__nextOrderAfter = nextOrderAfter;
  window.__visibleOrders = visibleOrders;
  window.__COMMISSIONS = COMMISSIONS;
  window.__commissionOf = commissionOf;
  window.__TOOLS = TOOLS;
  window.__SKILL_TREE = SKILL_TREE;
  window.__TOOL_UPGRADE = SKILL_TREE;
  window.__UNLOCK_REP = UNLOCK_REP;
  window.__buildPlan = buildPlan;
  window.__getProg = getProg;
  window.__getToolState = () => ({
    owned: toolState.owned.slice(), lv: Object.assign({}, toolState.lv),
    skills: JSON.parse(JSON.stringify(toolState.skills)), mods: JSON.parse(JSON.stringify(window.__toolMods)),
  });
  window.__toolOwned = toolOwned;
  window.__setTestAll = setTestAll;
  window.__getTestAll = () => testAll;
  window.__showBrief = showCenterBrief;
  window.__toolLv = toolLv;
  window.__skillLv = skillLv;
  window.__toolBuildText = toolBuildText;
  window.__levelUnlock = levelUnlock;
  window.__buyTool = buyTool;
  window.__learnSkill = learnSkill;
  window.__upgradeTool = upgradeTool;
  window.__toolEffectText = toolEffectText;

  // ---------- 记录进度：星级 + 通关次数 + 已用工具 ----------
  const _end = end;
  end = function (win) {
    _end(win);
    const lvNo = window.__currentLevel || window.__currentChapter || 1;
    const toolKey = window.__currentTool || 'hand';
    const first=win && window.__lastStars>0 && !commissionOf(lvNo).nights.some(n=>getProg(n).clears);
    const panel=document.querySelector('body > .result2');
    if(panel && (first||fresh.size)){
      const note=document.createElement('div');
      note.className='archive-toast';
      note.setAttribute('role','status');
      note.textContent=[first?'客户档案已更新':'',fresh.size?'图鉴新收录 · '+[...fresh].map(k=>species[k][0]).join('、'):''].filter(Boolean).join('　');
      panel.append(note);
      setTimeout(()=>note.remove(),3600);
    }
    fresh.clear();
    if (win && window.__lastStars > 0) {
      const p = getProg(lvNo);
      p.stars = Math.max(p.stars || 0, window.__lastStars);
      p.clears = (p.clears || 0) + 1;
      if (!p.tools.includes(toolKey)) p.tools.push(toolKey);
      p.lastTool = toolKey;
      setProg(lvNo, p);
    }
  };

  // ---------- 每帧 HUD ----------
  let lastWaveHtml = '';
  let lastGoalKey = '';
  function updateHud() {
    // 波次胶囊
    const wd = document.querySelector('.wavedots');
    if (wd) {
      if (window.__beatMode) {
        const total = 8;
        const prog = Math.max(0, Math.min(1, window.__beatProgress || 0));
        const cur = Math.min(total, Math.floor(prog * total + 0.001));
        let bars = '';
        for (let i = 0; i < total; i++) bars += '<i class="' + (i < cur ? 'fill' : '') + '"></i>';
        const bh = window.__beatHud || { sec: 1, sections: 1, name: '' };
        const label = bh.sections > 1 ? '♪ 乐章 ' + bh.sec + '/' + bh.sections : '♪ 节拍守夜';
        const html = '<div class="wavebar">' + bars + '</div><span class="wavelabel">' + label + '</span>';
        if (html !== lastWaveHtml) { lastWaveHtml = html; wd.innerHTML = html; }
      } else {
        const total = window.__waveTotal || 3;
        const cur = Math.max(1, Math.min(total, wave || 1));
        let bars = '';
        for (let i = 0; i < total; i++) bars += '<i class="' + (i < cur ? 'fill' : '') + '"></i>';
        const html = '<div class="wavebar">' + bars + '</div><span class="wavelabel">第 ' + cur + ' / ' + total + ' 波</span>';
        if (html !== lastWaveHtml) { lastWaveHtml = html; wd.innerHTML = html; }
      }
    }
    // 服务目标
    const gs = currentStats();
    const key = [gs.sleep | 0, gs.kills, gs.wrong, gs.bites, gs.broke, gs.gapCaught, gs.bombs, gs.waveHits, gs.fishCaught, gs.noiseHits, gs.hiddenFound, gs.timeLeft | 0, wave, window.__currentChapter, window.__currentOrder].join('|');
    if (key !== lastGoalKey) {
      lastGoalKey = key;
      renderGoals(gs);
      if (window.__lastStars != null && !running) renderGoals(window.__resultStats || gs);
    }
    // 工具键文案：手拍「拍」；捕蚊钩「钩」；夜视蚊枪「射」
    const hitBtn = $('#hit');
    if (hitBtn) {
      const label = window.__gunMode ? '射' : window.__hookMode ? '钩' : '拍';
      if (hitBtn.dataset.label !== label) {
        hitBtn.dataset.label = label;
        hitBtn.textContent = label;
      }
    }
  }
  const _draw = draw;
  draw = function () {
    _draw();
    updateHud();
  };

  // 把睡眠条放进顶栏第一行（ui-stage 的网格布局会把它对齐到顶栏）
  const sleepRow = document.querySelector('#sleeprow');
  const header = document.querySelector('header');
  if (sleepRow && header && sleepRow.parentElement !== header) {
    header.insertBefore(sleepRow, header.querySelector('#hudright'));
  }
  // 顶栏 logo 点击回首页
  const logoEl = header && header.querySelector('b');
  if (logoEl) {
    logoEl.title = '返回事务所首页';
    logoEl.addEventListener('click', () => {
      if (running) { running = false; paused = false; showHome(); }
    });
  }

  // ---------- 样式 ----------
  const style = document.createElement('style');
  style.textContent = `
  /* ---------- 首页 ---------- */
  #overlay.home-mode{
    inset:0!important;padding:0!important;background:#0a0f18!important;
    place-items:stretch!important;align-content:stretch!important;
    overflow:hidden!important;backdrop-filter:none!important;border-radius:0!important;
  }
  main.home-mode header,main.home-mode #sleeprow,main.home-mode #sleepbar,main.home-mode #hudStats,
  main.home-mode #msg,main.home-mode #stick,main.home-mode #hit,main.home-mode nav,
  main.home-mode #serviceGoals,main.home-mode #sideTools{display:none!important}
  /* ---------- 局内 HUD ---------- */
  main nav{display:none!important}
  #serviceGoals{display:none}
  main.playing #serviceGoals{display:block;position:absolute;left:10px;top:78px;z-index:36;width:max-content;max-width:190px;box-sizing:border-box;
    padding:5px 7px;border:1px solid rgba(202,169,107,.55);border-radius:8px;background:rgba(10,18,30,.42);color:#ffe7b0;
    font-family:var(--font-display);white-space:pre;pointer-events:none}
  main.playing #serviceGoals>b{display:block;font-family:var(--font-display);font-weight:400;font-size:11px;line-height:1.2;color:#ffe6ab;margin-bottom:2px;opacity:.92}
  main.playing #serviceGoals .goal-stars{display:flex;gap:0;margin:1px 0 2px}
  main.playing #serviceGoals .goal-stars img{width:11px;height:11px;object-fit:contain;display:block}
  main.playing #serviceGoals .goal-lines{font-family:var(--font-ui);font-size:9.5px;line-height:1.35;color:#dce5d6;opacity:.92}

  /* 拍/钩键外观（位置由 ui-stage 统一与摇杆对齐） */
  main.playing #hit{display:grid!important;place-items:center!important;
    color:#3f2a10!important;text-shadow:0 2px 0 rgba(255,246,214,.7)!important}

  /* 非战斗时收起战斗 HUD */
  main:not(.playing) #serviceGoals,main:not(.playing) #hudStats{display:none!important}
  main.home-mode #msg,main.result-mode #serviceGoals{display:none!important}

  /* ---------- 关卡开场居中短提示 ---------- */
  .center-brief{position:absolute;left:50%;top:44%;z-index:60;transform:translate(-50%,-50%) scale(.95);max-width:540px;box-sizing:border-box;
    padding:9px 18px 10px;border-radius:12px;text-align:center;pointer-events:none;
    background:linear-gradient(180deg,rgba(14,26,42,.88),rgba(8,16,28,.90));border:2px solid rgba(255,222,160,.5);
    box-shadow:0 5px 0 rgba(5,10,18,.6),0 12px 26px rgba(0,0,0,.42);
    opacity:0;transition:opacity .22s ease,transform .22s ease;font-family:var(--font-ui)}
  .center-brief.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
  .center-brief .cb-head{display:flex;align-items:center;justify-content:center;gap:7px;margin-bottom:4px}
  .center-brief .cb-ic{display:grid;place-items:center;width:24px;height:24px;border-radius:7px;background:rgba(30,44,60,.9);border:1.5px solid rgba(255,222,160,.4)}
  .center-brief .cb-ic img,.center-brief .cb-ic svg{width:17px;height:17px;object-fit:contain;display:block}
  .center-brief .cb-head b{font-family:var(--font-display);font-weight:400;font-size:19px;line-height:1.1;color:#ffe6ab;letter-spacing:.04em;text-shadow:0 2px 0 rgba(0,0,0,.6)}
  .center-brief .cb-head em{font-style:normal;font-family:var(--font-ui);font-size:10.5px;line-height:1.2;color:#cfeaff;padding:2px 7px;border-radius:999px;background:rgba(120,180,220,.16);border:1px solid rgba(150,214,255,.38);white-space:nowrap}
  .center-brief p{margin:2px 0 0!important;font-family:var(--font-ui);font-size:13px;line-height:1.42;color:#fff4da;text-shadow:0 2px 3px rgba(0,0,0,.75);letter-spacing:.02em}
  `;
  document.head.append(style);

  // 启动时只展示天台和当前来电
  applyScene(LEVELS[0]);
  window.__SERVICE_GOALS = LEVELS[0].goals;
  showHome();
})();
