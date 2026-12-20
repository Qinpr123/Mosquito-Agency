// 夜晚委托逐单解锁：新客户、新工具、老客户的新委托随守夜推进陆续出现。
// 老巷卧室：第 1、2 夜手拍；购入捕蚊钩后解锁第 3 夜（拆弹），随后第 4 夜（吊钟蚊）
// 对门客厅：完成卧室第 2 夜后出现「末班车后」第 1 夜（手拍，避开发声玩偶与遥控器）；河边「水面来信」后回来，第 3 夜「隔墙有声」（捕蚊钩）与第 4 夜「全城熄灯」（夜视蚊枪）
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
    if (window.__gunMode) return (CONFIG.gun.hipShotInterval || 0.17);
    return CONFIG.cooldownHand * ((window.__toolMods && window.__toolMods.hand && window.__toolMods.hand.cdMul) || 1);
  };
  window.__coinMul = 1;

  const IMG = {
    bedroomInit: 'assets/art/scenes/01-bedroom/background_final.webp',
    bedroomTurn: 'assets/art/scenes/01-bedroom/background_after_turnover.webp',
    livingroom: 'assets/art/scenes/02-livingroom/background_final.webp',
    river: 'assets/art/ui/pass05/river.webp',
    music: 'assets/art/ui/pass06/studio.webp',
  };
  const sceneImg = {};
  for (const k of Object.keys(IMG)) {
    sceneImg[k] = new Image();
    sceneImg[k].src = k === 'livingroom' ? 'assets/art/ui/pass07/room.webp' : IMG[k];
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
      desc: '移动准星找暗处小蚊。点准星键开镜：看清蚊种、分得清真假蚊、看得到极细小蚊，但持续耗能、视野也收窄；松「瞄」裸眼可连射却瞄不准。打中玩具蚊会报警扣睡眠；打空会惊飞附近蚊子；炸弹蚊引爆会照亮更大一片暗处。开镜与射击共用一条能量：杀真蚊回能，打空后强制充能一小会儿。',
      how: '移动准星 · 点准星开镜 · 按住射键连射',
    },
    beat: {
      key: 'beat', name: '节拍诱蚊盒', short: '诱蚊盒', icon: BEAT_ICON,
      desc: '在工具间购入的音律诱蚊装置：摇杆/方向键在装置间选位，选中装置的目标圈亮起时按「拍」；各蚊型对应固定节奏动机，踩准拍点把蚊子吞掉。拍错装置、错拍、漏拍会吵醒听节拍入睡的音乐人。',
      how: '摇杆选位 · 拍键落拍',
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
      purchase: 70,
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
  // 订单推进顺序：卧室手拍基础 → 客厅手拍(沙发/分裂) → 卧室钩爪(初夜/进阶) → 客厅钩爪避障
  //   → 河边钓鱼棚(手拍捏吊钟 → 钩爪两夜 → 钩爪终夜) → 「全城熄灯」/夜半回访 → 河边射击 → 卧室放松(凑唱片) → 天台音乐人(节拍)
  const ORDER_CHAIN = [1, 2, 5, 17, 20, 3, 18, 7, 8, 9, 21, 6, 19, 10, 11, 12, 13, 14, 15, 16];

  const LEVELS = [
    {
      no: 1,
      night: 1,
      commissionId: 'bedroom',
      key: 'hand',
      fragDrops: true,
      sceneId: 'bedroom',
      defaultTool: 'hand',
      client: '老巷住户 · 孩子',
      name: '老巷卧室',
      title: '枕边微光',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '孩子刚睡着。摇杆移手、按「拍」拍击；花蚊更快、左右乱窜、躲手更灵；红环预警后会吸血，别拍到孩子的皮肤。',
      metaL: '3 波 · 22 只',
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
      fragDrops: true,
      sceneId: 'bedroom',
      defaultTool: 'hand',
      client: '老巷住户 · 孩子（翻身后）',
      name: '老巷卧室 · 翻身后',
      title: '被角的风',
      short: '被角的风',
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
      night: 4,
      commissionId: 'bedroom',
      key: 'hookBomb',
      fragDrops: true,
      sceneId: 'bedroom',
      defaultTool: 'hook',
      client: '老巷住户 · 孩子（翻身后）',
      name: '老巷卧室 · 翻身后',
      title: '兔子没睡',
      short: '兔子没睡',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '钩爪第二课：在钩爪入门的基础上加压——装甲蚊像重物一样拖得极慢，被钩住要多收一会儿线；炸弹蚊混进蚊群，钩中它后要按住「钩」原地拆弹，别慌，拆完才收线。摇杆慢调角度、按「钩」伸出抓回，看准再出钩。',
      metaL: '3 波 · 19 只',
      metaR: '家蚊 / 装甲蚊 / 炸弹蚊',
      intro: '钩爪第3夜：装甲蚊拖得极慢、炸弹蚊钩中按住拆弹——先把这两类特殊蚊练熟',
      brief: ['捕蚊钩：摇杆调角度，按「钩」伸出抓回', '装甲蚊拖得极慢，耐心多收线；炸弹蚊钩中按住「钩」原地拆弹'],
      bgKey: 'bedroomTurn',
      mask: 'leg',
      maskActive: true,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 16 只以上', ok: (g) => g.kills >= 16 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
        { label: '安全拆弹 2 只以上', ok: (g) => g.bombs >= 2 },
      ],
    },
    {
      no: 4,
      night: 4,
      hidden: true,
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
      fragDrops: true,
      sceneId: 'livingroom',
      defaultTool: 'hand',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '末班车后',
      short: '末班车后',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '对门邻居加班回来在沙发上睡着了。货架上的小熊、兔子、小鸭玩偶和沙发旁的遥控器都不能拍到——一拍到就会发出噪音吵醒客户、扣睡眠值；摇杆移手，按「拍」清蚊，拍击时绕开它们。',
      metaL: '3 波 · 18 只',
      metaR: '家蚊 / 花蚊 / 发声玩偶',
      intro: '客厅第1夜：对门邻居在沙发上睡着了——清蚊时绕开货架上的发声玩偶和手边的遥控器，拍到会发出噪音扣睡眠',
      brief: ['手拍清蚊，绕开玩偶和遥控器', '拍到发声物会发出噪音、扣睡眠'],
      bgKey: 'livingroom',
      mask: 'livingroom',
      maskActive: true,
      skin: { x: 605, y: 372, r: 40 },
      arm: { x: 392, y: 449, r: 26 },
      noises: [
        { name: '小熊玩偶', x: 333, y: 156, r: 34, sleep: 6, kind: 'toy' },
        { name: '兔子玩偶', x: 462, y: 206, r: 30, sleep: 6, kind: 'toy' },
        { name: '小鸭玩偶', x: 593, y: 159, r: 30, sleep: 6, kind: 'toy' },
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
      no: 17,
      night: 2,
      commissionId: 'livingroom',
      key: 'livingSplit',
      fragDrops: true,
      sceneId: 'livingroom',
      defaultTool: 'hand',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '午夜重播',
      short: '午夜重播',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '邻居又加班到深夜。这一夜蚊群里混进了分裂蚊：一拍打碎，它会当场裂成两只更小的分裂蚊——它们会先向上惊飞一下，再扑向客户。别硬连拍，等它们散开、绕开玩偶和遥控器，再逐个收掉。家蚊、花蚊与分裂蚊混成一团，先拍碎母体再清小蚊更稳。',
      metaL: '3 波 · 17 只',
      metaR: '家蚊 / 花蚊 / 分裂蚊',
      intro: '客厅第2夜：分裂蚊登场——拍一下会裂成两只向上惊飞的小分裂蚊，别在客户身边硬拍，等它们散开再收',
      brief: ['分裂蚊一拍裂成两只小分裂蚊，会先向上惊飞', '小蚊更快，绕开玩偶和遥控器再逐个清'],
      bgKey: 'livingroom',
      mask: 'livingroom',
      maskActive: true,
      skin: { x: 605, y: 372, r: 40 },
      arm: { x: 392, y: 449, r: 26 },
      noises: [
        { name: '小熊玩偶', x: 333, y: 156, r: 34, sleep: 6, kind: 'toy' },
        { name: '兔子玩偶', x: 462, y: 206, r: 30, sleep: 6, kind: 'toy' },
        { name: '小鸭玩偶', x: 593, y: 159, r: 30, sleep: 6, kind: 'toy' },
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
      night: 4,
      commissionId: 'livingroom',
      key: 'livingBlackout',
      sceneId: 'livingroom',
      defaultTool: 'gun',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '全城熄灯',
      short: '全城熄灯',
      tool: '夜视蚊枪',
      toolHtml: GUN_ICON,
      desc: '停电客厅一片漆黑：90 秒清光 14 只暗处小蚊。裸眼只能靠小范围夜视轮廓和声纹摸索，戳中玩具蚊会报警扣睡眠；点准星键开镜才能看清蚊种、辨真假蚊、也才看得见极细小蚊——但开镜持续耗能、视野收窄，看不清有没有蚊子在攻击。开镜与射击共用一条能量：杀真蚊回能，打空不但不划算还会惊飞附近蚊子；能量打空要强制充能一会儿。末波会来一只要补枪的装甲蚊和 1 只带红环声纹的攻击型花蚊。炸弹蚊离客户远打爆会照亮更大一片暗处、并把附近蚊子短暂吸引过去；停电后，客厅深处偶尔会闪过一道微光。',
      metaL: '3 波 · 14 只 · 限时 90 秒',
      metaR: '裸眼/开镜 双模式 / 伪装蚊 / 极细小蚊',
      intro: '全城熄灯，客厅漆黑：90 秒清光 14 只；裸眼摸索、点准星键开镜看清再射；伪装蚊、小脏点都要开镜辨；炸弹离客户远打爆可照明',
      brief: ['点准星键开镜：看清真假蚊/极细小蚊，但耗能且视野窄；松「瞄」裸眼连射但瞄不准，打空会惊飞附近蚊子', '伪装蚊（假的）别打，会扣睡眠还得结算赔钱、打烂的假蚊留在原地；裸眼只能看见模糊轮廓、蚊型要开镜辨；红环攻击型花蚊扑人前先出声纹；装甲蚊要补一枪；客厅里似乎有东西在反光'],
      bgKey: 'livingroom',
      mask: 'livingroom',
      maskActive: true,
      blackout: true,
      noBite: true,
      timeLimit: 90,
      skin: { x: 605, y: 372, r: 40 },
      arm: { x: 392, y: 449, r: 26 },
      noises: [
        { name: '小熊玩偶', x: 333, y: 156, r: 34, sleep: 6, kind: 'toy' },
        { name: '兔子玩偶', x: 462, y: 206, r: 30, sleep: 6, kind: 'toy' },
        { name: '小鸭玩偶', x: 593, y: 159, r: 30, sleep: 6, kind: 'toy' },
        { name: '遥控器', x: 713, y: 388, r: 30, sleep: 8, kind: 'remote' },
      ],
      obstacles: [
        { name: '台灯旁', x: 108, y: 262, r: 26 },
        { name: '书架暗格', x: 650, y: 252, r: 28 },
        { name: '窗帘边', x: 838, y: 300, r: 28 },
      ],
      // 伪装蚊落点：静止贴在沙发靠背 / 沙发后货架层板上，冒充真蚊（数量克制，别铺太满）
      decoySpots: [
        { x: 250, y: 306, toyType: 0 }, { x: 606, y: 244, toyType: 1 },
      ],
      treasures: [
        { name: '前夜拍落的唱片碎片', short: '碎片A', kind: 'coin', relic: 'ring', x: 600, y: 284, value: 3, obvious: true },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '找回唱片碎片 1 块', ok: (g) => (g.hiddenFound || 0) >= 1 },
        { label: '睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '零噪音', ok: (g) => (g.noiseHits || 0) === 0 },
        { label: '零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 19,
      night: 5,
      commissionId: 'livingroom',
      key: 'livingBlackout2',
      sceneId: 'livingroom',
      defaultTool: 'gun',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '凌晨两点',
      short: '凌晨两点',
      tool: '夜视蚊枪',
      toolHtml: GUN_ICON,
      desc: '「全城熄灯」之后的又一次回访：客厅重新陷入黑暗，110 秒清光 15 只。这一夜玩具蚊和极细小蚊都变多了——裸眼几乎看不见小脏点，玩具蚊又和真蚊一个样，得先点准星键开镜扫一圈定位、辨真假，再决定开火。装甲蚊要补一枪；末波混入会悄悄吸血的花蚊/分裂蚊和炸弹蚊，炸弹蚊引爆的光会把附近的蚊子短暂吸引过去，正好当作诱饵一齐清——但它爆炸不炸伪装蚊，冲击波会震响发声装置，别在客户或玩偶旁边引爆。能量依旧只有一条：开镜和射击共用，杀真蚊回能、打空惊飞附近并强制充能。',
      metaL: '3 波 · 15 只 · 限时 110 秒',
      metaR: '伪装蚊/极小蚊更多 / 装甲补枪 / 炸弹诱光',
      intro: '凌晨两点，回到客厅：110 秒清光 15 只；伪装蚊和小脏点变多，先开镜扫一圈再射；装甲蚊要补一枪；炸弹蚊不咬人，别在客户或发声物旁引爆',
      brief: ['点准星键开镜辨真假蚊、看极细小蚊；裸眼只能看见模糊轮廓，打空会惊飞附近蚊子', '伪装蚊别打，扣睡眠还要结算赔钱；装甲蚊补一枪；会叮人的花蚊/分裂蚊先发声纹再飞扑，趁扑来前打掉，咬上了要正中才不误伤；炸弹蚊不咬人，爆炸不炸伪装蚊但会震响发声装置，离客户和玩偶远点再引爆，诱光能把附近蚊子吸引过去'],
      bgKey: 'livingroom',
      mask: 'livingroom',
      maskActive: true,
      blackout: true,
      noBite: true,
      timeLimit: 110,
      skin: { x: 605, y: 372, r: 40 },
      arm: { x: 392, y: 449, r: 26 },
      noises: [
        { name: '小熊玩偶', x: 333, y: 156, r: 34, sleep: 6, kind: 'toy' },
        { name: '兔子玩偶', x: 462, y: 206, r: 30, sleep: 6, kind: 'toy' },
        { name: '遥控器', x: 713, y: 388, r: 30, sleep: 8, kind: 'remote' },
      ],
      obstacles: [
        { name: '台灯旁', x: 108, y: 262, r: 26 },
        { name: '书架暗格', x: 650, y: 252, r: 28 },
        { name: '窗帘边', x: 838, y: 300, r: 28 },
      ],
      // 伪装蚊落点：换到与「全城熄灯」不同的陈设上，别和上一夜雷同（略多一只，仍克制）
      decoySpots: [
        { x: 158, y: 330, toyType: 3 }, { x: 700, y: 300, toyType: 1 }, { x: 380, y: 170, toyType: 2 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 15 只', ok: (g) => g.kills >= 15 },
        { label: '睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '限时剩余 ≥ 15 秒', ok: (g) => (g.timeLeft || 0) >= 15 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 7,
      night: 1,
      commissionId: 'river',
      key: 'riverPinch',
      fragDrops: true,
      sceneId: 'river',
      defaultTool: 'hand',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '河湾初夏',
      short: '河湾初夏',
      tool: '手拍',
      toolHtml: HAND_ICON,
      desc: '河边钓鱼棚第一夜，先用手拍。棚里除了慢飞的家蚊、花蚊，还悬着会晃铃的吊钟蚊——它不叮人，但铃一响就会吵得钓客睡不安稳。跟别的手拍关不同：对吊钟蚊短拍会把铃拍响、扣睡眠；要贴上去按住不放，跟着它轻轻晃约 1 秒、稳住它，才把它收服。马灯是易碎品，碰倒不扣睡眠但结算赔钱。',
      metaL: '3 波 · 17 只',
      metaR: '家蚊 / 花蚊 / 吊钟蚊 / 马灯',
      intro: '钓鱼棚第1夜：吊钟蚊会晃铃——别用短拍去拍铃，贴上去长按约 1 秒跟着它稳住它',
      brief: ['手拍清蚊；别用短拍拍吊钟蚊——会把铃拍响扣睡眠', '对吊钟蚊贴上去按住不放，跟着它晃约 1 秒稳住才收服', '马灯是易碎品，碰倒结算赔钱'],
      bgKey: 'river',
      mask: 'river',
      maskActive: true,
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
      fragDrops: true,
      sceneId: 'river',
      defaultTool: 'hook',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '水面来信',
      short: '水面来信',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '第二夜改用捕蚊钩：吊钟蚊悬在灯边晃铃，要抢在声波扩散前钩中它打断；钩中后连按「钩」把晃铃的它拉稳。水面开始有鱼跳出来——看到水花预兆和虚线轨迹就把捕蚊钩提前对准它，等鱼真正出水后看准鱼身出钩，钩中拖回加薪资。装甲蚊像重物一样拖得极慢。马灯和水瓶是易碎品，碰倒不扣睡眠，结算时赔钱。',
      metaL: '3 波 · 17 只 + 跳鱼',
      metaR: '家蚊 / 装甲蚊 / 吊钟蚊 / 跳鱼',
      intro: '钓鱼棚第2夜：换捕蚊钩——吊钟蚊抢在铃响前钩中，水面跳鱼看到水花就提前对准',
      brief: ['吊钟蚊晃铃时，用捕蚊钩在声波扩散前钩中它打断，钩中连按拉稳收线', '看到水花和虚线轨迹就提前对准，等鱼出水后看准鱼身再出钩加薪资', '装甲蚊拖得极慢；马灯、水瓶碰倒只赔钱不扣睡眠'],
      bgKey: 'river',
      mask: 'river',
      maskActive: true,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
        { name: '水瓶', x: 509, y: 307, r: 18, penalty: 5 },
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
      fragDrops: true,
      sceneId: 'river',
      defaultTool: 'hook',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '旧收音机',
      short: '旧收音机',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '第三夜加压：群聚小蚊会一小群一小群出现，一钩只能拖回几只、分几次清完；吊钟蚊依旧悬着晃铃要抢在铃响前钩中，花蚊乱窜，水面还有跳鱼。易碎品多了收音机——碰倒只赔钱不扣睡眠。',
      metaL: '3 波 · 18 只 + 群聚',
      metaR: '吊钟蚊 / 家蚊 / 花蚊 / 群聚小蚊 / 跳鱼',
      intro: '钓鱼棚第3夜：群聚小蚊一钩只拖几只、分几次清；吊钟蚊、花蚊、跳鱼一起上，易碎品别碰倒',
      brief: ['群聚小蚊分几次钩；吊钟蚊抢在铃响前钩中、连按拉稳', '花蚊乱窜、跳鱼看水花提前对准', '收音机等易碎品碰倒只赔钱不扣睡眠'],
      bgKey: 'river',
      mask: 'river',
      maskActive: true,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      gaps: [
        { name: '芦苇缝', x: 573, y: 233, w: 58, h: 18, tol: 0.09 },
        { name: '帐缝', x: 443, y: 175, w: 31, h: 18, tol: 0.08 },
      ],
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
        { name: '水瓶', x: 509, y: 307, r: 18, penalty: 5 },
        { name: '收音机', x: 302, y: 246, r: 20, penalty: 6 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 18 只以上', ok: (g) => g.kills >= 18 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '易碎品全部完好', ok: (g) => g.broke === 0 },
        { label: '钩到跳鱼 1 条以上', ok: (g) => g.fishCaught >= 1 },
      ],
    },
    {
      no: 21,
      night: 4,
      commissionId: 'river',
      key: 'riverFrog',
      fragDrops: true,
      sceneId: 'river',
      defaultTool: 'hook',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '芦苇里的客人',
      short: '芦苇里的客人',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '河边钓鱼棚的麻烦一夜：水面蹲着一只馋嘴青蛙，鼓腮后伸舌就把附近飞着的蚊子卷走——被吃掉的蚊子不给金币、也不算你的击杀，一晚下来白忙活，赚钱变少。青蛙不是威胁，是抢你生意的对手。用捕蚊钩对准「呱呱」蹲在水桩上的青蛙出钩：前两次它都会挣脱跳去别处接着吃，第三次钩住后要趁它挂在钩头摆稳时按「钩」一段段拽稳，挣扎踩准几次才真正驯服，驯服后它就不再抢蚊子、收工后留在事务所当宠物。吊钟蚊照旧抢在铃响前钩中、连按拉稳；群聚小蚊分几次清；水面跳鱼看水花提前对准。马灯、水瓶、收音机碰倒只赔钱。',
      metaL: '3 波 · 16 只 + 群聚 + 青蛙抢食',
      metaR: '家蚊 / 吊钟蚊 / 群聚小蚊 / 跳鱼 / 青蛙',
      intro: '钓鱼棚青蛙夜：青蛙会伸舌抢走飞着的蚊子、害你少赚钱——钩它在水桩上蹲着的身影，挣脱几次后驯服它；吊钟蚊抢在铃响前钩中、跳鱼看水花',
      brief: ['青蛙会鼓腮后伸舌卷走附近飞着的蚊子，被吃的蚊子不给金币——钩它几次把它驯服', '前两次钩中青蛙会「呱」地挣脱跳走；第三次钩住后趁它摆到中间按「钩」拽稳几次，踩空它会蹬开', '驯服后本局不再抢蚊子；吊钟蚊抢在铃响前钩中、连按拉稳；群聚小蚊分几次清；跳鱼看水花提前对准'],
      bgKey: 'river',
      mask: 'river',
      maskActive: true,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      gaps: [
        { name: '芦苇缝', x: 573, y: 233, w: 58, h: 18, tol: 0.09 },
        { name: '帐缝', x: 443, y: 175, w: 31, h: 18, tol: 0.08 },
      ],
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
        { name: '水瓶', x: 509, y: 307, r: 18, penalty: 5 },
        { name: '收音机', x: 302, y: 246, r: 20, penalty: 6 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 12 只以上', ok: (g) => g.kills >= 12 },
        { label: '驯服青蛙（钩中并拽稳）', ok: (g) => g.frogTamed === true },
        { label: '青蛙少吃（抢食 ≤ 3 只）', ok: (g) => (g.frogEaten || 0) <= 3 },
        { label: '易碎品全部完好', ok: (g) => g.broke === 0 },
      ],
    },
    {
      no: 10,
      night: 5,
      commissionId: 'river',
      key: 'riverGun',
      sceneId: 'river',
      defaultTool: 'gun',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '月落时分',
      short: '月落时分',
      tool: '夜视蚊枪',
      toolHtml: GUN_ICON,
      desc: '河边最后一夜，钓客把棚里的夜视蚊枪借给你：黑黢黢的河面和水棚里藏着家蚊、花蚊，还有一小群会俯冲的群聚小蚊。点准星键开镜才能看清暗处的蚊子并点射，但开镜耗能、视野收窄；打空不但伤能量还会惊飞附近的蚊子。群聚小蚊整群俯冲扑向打盹的顾客会带走睡眠——趁它们整群下冲、聚成一团时连射最划算。马灯、水瓶别碰倒，结算时赔钱。',
      metaL: '3 波 · 15 只 + 群聚 · 限时 100 秒',
      metaR: '家蚊 / 花蚊 / 群聚小蚊 / 开镜辨蚊',
      intro: '河边射击夜：100 秒清光暗处蚊群——点准星键开镜看清再点射；群聚小蚊整群俯冲时连射；别碰倒易碎品',
      brief: ['点准星键开镜看清暗处再点射，开镜耗能、视野窄；打空会惊飞附近蚊子', '群聚小蚊整群俯冲扑向顾客会带走睡眠，趁下冲聚成一团时连射', '别碰倒马灯、水瓶（结算赔钱）'],
      bgKey: 'river',
      mask: 'river',
      maskActive: true,
      blackout: true,
      noBite: true,
      timeLimit: 100,
      skin: { x: 148, y: 232, r: 30 },
      arm: { x: 232, y: 316, r: 24 },
      fragiles: [
        { name: '马灯', x: 288, y: 142, r: 30, penalty: 6 },
        { name: '水瓶', x: 509, y: 307, r: 18, penalty: 5 },
      ],
      obstacles: [
        { name: '马灯旁', x: 288, y: 142, r: 24 },
        { name: '水桶边', x: 469, y: 302, r: 22 },
        { name: '竿架', x: 760, y: 236, r: 24 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 12 只以上', ok: (g) => g.kills >= 12 },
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
      title: '抽屉深处',
      short: '抽屉深处',
      tool: '夜视蚊枪',
      toolHtml: GUN_ICON,
      desc: '老巷的夜灯又亮了。豆豆说，有几只蚊子总围着一点微光打转。带上夜视蚊枪，趁他睡着去看一眼。这里没有时限，等炸弹蚊远离豆豆再开枪。',
      metaL: '2 种蚊 · 3 波 7 只 · 无时限',
      metaR: '唱片碎片 / 炸弹诱光 / 开镜拾取',
      intro: '老巷的夜灯又亮了。豆豆说，屋里有点光，蚊子总绕着它飞。带上夜视蚊枪，轻轻地找找看。',
      brief: ['点准星键开镜，留意微弱的反光', '等炸弹蚊离孩子远了再打', '这晚没有时限，慢慢来'],
      bgKey: 'bedroomTurn',
      mask: 'leg',
      maskActive: true,
      blackout: true,
      noBite: true,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      obstacles: [
        { name: '床头灯', x: 334, y: 282, r: 26 },
        { name: '窗帘边', x: 460, y: 238, r: 28 },
        { name: '衣柜角', x: 886, y: 350, r: 26 },
      ],
      treasures: [
        { name: '滚进窗台缝的唱片碎片', short: '碎片B', kind: 'key', relic: 'key', x: 746, y: 300, value: 4 },
        { name: '掉到衣柜角的唱片碎片', short: '碎片C', kind: 'gem', relic: 'lens', x: 852, y: 316, value: 5 },
      ],
      goals: [
        { label: '顺利收尾', ok: (g) => g.win },
        { label: '找回唱片碎片 2 块', ok: (g) => (g.hiddenFound || 0) >= 2 },
        { label: '睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
        { label: '误击发声物不超过 1 次', ok: (g) => (g.noiseHits || 0) <= 1 },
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
      title: '天台试音',
      short: '天台试音',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '第四个委托人——天台录音棚的音乐人，要听着节拍才能入睡。三块唱片碎片拼成的一张唱片放进节拍诱蚊盒，会放出节拍声波把蚊子从夜空引来：蚊群从夜空飞入、绕盒盘旋，临近拍点沿螺旋收拢到盒口上方，目标圈亮起时按「拍」。这一夜先用混音台一台装置练基础：从单蚊一拍「哒」起步，加入花蚊摆荡、装甲蚊连拍两下「咚 · 咚」，再把半拍的蚊子、连线蚊、群聚蚊一拍四下、长按蓄力依次铺开——四拍子里「哒-哒-哒-哒-空」这样的节奏，空的那一下不收手就行。末段要小心分裂蚊：一拍打中后它会裂成两只，盯准裂开的位置补拍。',
      metaL: '六乐段 · 83 只 · 90 BPM',
      metaR: '单蚊 / 花蚊 / 装甲 / 半拍 / 连线 / 群聚 / 长按',
      intro: '天台录音棚第1夜：删减后的曲目一（约 111 秒），从单蚊一拍起步，逐步铺开花蚊、装甲二连、半拍、连线、群聚、长按；末段小心分裂蚊，一拍打中后会裂成两只',
      brief: ['目标圈亮起、收缩环落到圈上时按「拍」；半拍的蚊子落在后半拍上，跟着「哒-哒」的手感出手', '末段小心分裂蚊：一拍打中后它会裂成两只，盯准裂开的位置补拍，别让它们飞向音乐人', '整夜把节拍铺满：单蚊、花蚊、装甲二连、群聚、长按依次跟上'],
      bgKey: 'music',
      mask: 'music',
      maskActive: true,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        audio: '音游关卡/曲目1裁剪.MP3', audioCue: 0.067,
        waves: [
          { name: 'intro · 单拍', theme: 'intro', devices: 1, bpm: 90, startBeat: 0, beats: 8, energy: 0.32, phrases: [ { t: 'single', b: 1, d: 0 }, { t: 'single', b: 3, d: 0 }, { t: 'single', b: 5, d: 0 }, { t: 'flower', b: 7, d: 0 } ] },
          { name: '渐入', theme: 'verse', devices: 2, bpm: 90, startBeat: 8, beats: 15, energy: 0.6, phrases: [ { t: 'flower', b: 1.5, d: 0 }, { t: 'flower', b: 3.5, d: 1 }, { t: 'flower', b: 5.5, d: 0 }, { t: 'flower', b: 7.5, d: 1 }, { t: 'flower', b: 9.5, d: 0 }, { t: 'armor', b: 12, d: 0 } ] },
          { name: '活泼', theme: 'verse', devices: 1, bpm: 90, startBeat: 23, beats: 18, energy: 0.6, phrases: [ { t: 'armor', b: 1, d: 0 }, { t: 'single', b: 2.5, d: 0 }, { t: 'single', b: 4, d: 0 }, { t: 'armor', b: 5.5, d: 0 }, { t: 'flower', b: 6.5, d: 0 }, { t: 'flower', b: 8, d: 0 }, { t: 'armor', b: 9.5, d: 0 }, { t: 'single', b: 10.5, d: 0 }, { t: 'single', b: 12.5, d: 0 }, { t: 'armor', b: 13.5, d: 0 }, { t: 'single', b: 14.5, d: 0 }, { t: 'cluster', b: 16.5, d: 0, n: 4 } ] },
          { name: '新段落', theme: 'verse', devices: 2, bpm: 90, startBeat: 40.5, beats: 32, energy: 0.6, phrases: [ { t: 'flower', b: 1, d: 1 }, { t: 'flower', b: 3, d: 1 }, { t: 'armor', b: 4, d: 1 }, { t: 'single', b: 5, d: 1 }, { t: 'single', b: 7, d: 1 }, { t: 'armor', b: 8, d: 0 }, { t: 'single', b: 9, d: 0 }, { t: 'armor', b: 10, d: 0 }, { t: 'single', b: 11, d: 0 }, { t: 'armor', b: 12, d: 0 }, { t: 'single', b: 13, d: 0 }, { t: 'flower', b: 15, d: 0 }, { t: 'flower', b: 17, d: 1 }, { t: 'flower', b: 19, d: 0 }, { t: 'single', b: 21, d: 1 }, { t: 'single', b: 23, d: 0 }, { t: 'armor', b: 24, d: 0 }, { t: 'line', b: 25, d: 0, n: 3 }, { t: 'line', b: 28, d: 1, n: 2 } ] },
          { name: '沙沙声', theme: 'verse', devices: 1, bpm: 90, startBeat: 72, beats: 56, energy: 0.6, phrases: [ { t: 'hold', b: 0.5, d: 0, hold: 2 }, { t: 'single', b: 3.5, d: 0 }, { t: 'hold', b: 4.5, d: 0, hold: 2 }, { t: 'single', b: 7.5, d: 0 }, { t: 'hold', b: 8.5, d: 0, hold: 2 }, { t: 'single', b: 11.5, d: 0 }, { t: 'hold', b: 12.5, d: 0, hold: 2 }, { t: 'cluster', b: 15.5, d: 0, n: 4 }, { t: 'armor', b: 17.5, d: 0 }, { t: 'single', b: 19.5, d: 0 }, { t: 'armor', b: 20.5, d: 0 }, { t: 'flower', b: 22.5, d: 0 }, { t: 'armor', b: 24.5, d: 0 }, { t: 'single', b: 25.5, d: 0 }, { t: 'armor', b: 26.5, d: 0 }, { t: 'single', b: 27.5, d: 0 }, { t: 'hold', b: 28.5, d: 0, hold: 2 }, { t: 'armor', b: 31, d: 0 }, { t: 'single', b: 32.5, d: 0 }, { t: 'line', b: 34, d: 0, n: 3 }, { t: 'single', b: 38, d: 0 }, { t: 'single', b: 39, d: 0 }, { t: 'line', b: 40, d: 0, n: 4 }, { t: 'line', b: 44, d: 0, n: 4 }, { t: 'armor', b: 48, d: 0 } ] },
          { name: '新段落', theme: 'verse', devices: 2, bpm: 90, startBeat: 128, beats: 39, energy: 0.6, phrases: [ { t: 'split', b: 0, d: 0, to: 1 }, { t: 'single', b: 3, d: 1 }, { t: 'single', b: 4, d: 1 }, { t: 'split', b: 8.5, d: 0, to: 1 }, { t: 'single', b: 11, d: 1 }, { t: 'single', b: 12, d: 1 }, { t: 'cluster', b: 15.5, d: 0, n: 4 }, { t: 'split', b: 16.5, d: 0, to: 1 }, { t: 'single', b: 19, d: 0 }, { t: 'single', b: 20, d: 0 }, { t: 'armor', b: 24.5, d: 1 }, { t: 'armor', b: 25.5, d: 1 }, { t: 'armor', b: 26.5, d: 0 }, { t: 'armor', b: 27.5, d: 0 }, { t: 'single', b: 28.5, d: 0 }, { t: 'flower', b: 30.5, d: 1 }, { t: 'cluster', b: 33, d: 1, n: 4 } ] },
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
      title: '左耳右耳',
      short: '左耳右耳',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的第二夜：沙发靠背亮起第二台诱蚊盒，双轨一左一右。这一夜先把「变位」练熟——单蚊在两台装置间轮流亮起，推摇杆切到亮起的那台再按「拍」，跟着节奏左右应答；稳住之后再叠加装甲二连。全程只有单蚊、装甲两种，单蚊一拍一下，装甲蚊连拍两下，段落内顺序固定，不临时换花样。',
      metaL: '三乐段 · 90 BPM',
      metaR: '双轨变位 / 装甲二连',
      intro: '天台录音棚第2夜：双轨间练变位，再叠装甲二连，90 BPM',
      brief: ['推摇杆切到亮起的那台装置，再按「拍」——先练左右应答的变位', '装甲蚊连拍两下「咚 · 咚」；单蚊一拍一下', '别在老装置上多拍：拍错装置、抢拍、漏拍都会扣睡眠'],
      bgKey: 'music',
      mask: 'music',
      maskActive: true,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        audio: '音游关卡/曲目2 删减.MP3', audioCue: 0.116,
        waves: [
          { name: 'intro · 变位', theme: 'intro', devices: 2, bpm: 90, startBeat: 0, beats: 24, energy: 0.32, phrases: [{ t: 'single', b: 0, d: 0 }, { t: 'single', b: 2, d: 1 }, { t: 'single', b: 4, d: 0 }, { t: 'single', b: 6, d: 1 }, { t: 'single', b: 8, d: 0 }, { t: 'single', b: 10, d: 1 }, { t: 'single', b: 12, d: 0 }, { t: 'single', b: 14, d: 1 }, { t: 'single', b: 16, d: 0 }, { t: 'single', b: 18, d: 1 }, { t: 'single', b: 19, d: 0 }, { t: 'single', b: 21, d: 1 }] },
          { name: 'verse · 变位与装甲', theme: 'verse', devices: 2, bpm: 90, startBeat: 24, beats: 72, energy: 0.55, phrases: [{ t: 'single', b: 0, d: 0 }, { t: 'armor', b: 2, d: 1 }, { t: 'single', b: 5, d: 0 }, { t: 'single', b: 6, d: 1 }, { t: 'single', b: 8, d: 0 }, { t: 'armor', b: 10, d: 1 }, { t: 'single', b: 13, d: 0 }, { t: 'single', b: 14, d: 1 }, { t: 'single', b: 16, d: 0 }, { t: 'armor', b: 18, d: 1 }, { t: 'single', b: 21, d: 0 }, { t: 'single', b: 22, d: 1 }, { t: 'single', b: 24, d: 0 }, { t: 'armor', b: 26, d: 1 }, { t: 'single', b: 29, d: 0 }, { t: 'single', b: 30, d: 1 }, { t: 'single', b: 32, d: 0 }, { t: 'armor', b: 34, d: 1 }, { t: 'single', b: 37, d: 0 }, { t: 'single', b: 38, d: 1 }, { t: 'single', b: 40, d: 0 }, { t: 'armor', b: 42, d: 1 }, { t: 'single', b: 45, d: 0 }, { t: 'single', b: 46, d: 1 }, { t: 'single', b: 48, d: 0 }, { t: 'armor', b: 50, d: 1 }, { t: 'single', b: 53, d: 0 }, { t: 'single', b: 54, d: 1 }, { t: 'single', b: 56, d: 0 }, { t: 'armor', b: 58, d: 1 }, { t: 'single', b: 61, d: 0 }, { t: 'single', b: 62, d: 1 }, { t: 'single', b: 64, d: 0 }, { t: 'armor', b: 66, d: 1 }, { t: 'single', b: 69, d: 0 }, { t: 'single', b: 70.5, d: 1 }] },
          { name: 'chorus · 加密', theme: 'drop', devices: 2, bpm: 90, startBeat: 96, beats: 44, energy: 0.8, phrases: [{ t: 'single', b: 0, d: 0 }, { t: 'single', b: 1, d: 1 }, { t: 'armor', b: 3, d: 0 }, { t: 'single', b: 5, d: 1 }, { t: 'armor', b: 6, d: 0 }, { t: 'single', b: 8, d: 0 }, { t: 'single', b: 9, d: 1 }, { t: 'armor', b: 11, d: 0 }, { t: 'single', b: 13, d: 1 }, { t: 'armor', b: 14, d: 0 }, { t: 'single', b: 16, d: 0 }, { t: 'single', b: 17, d: 1 }, { t: 'armor', b: 19, d: 0 }, { t: 'single', b: 21, d: 1 }, { t: 'armor', b: 22, d: 0 }, { t: 'single', b: 24, d: 0 }, { t: 'single', b: 25, d: 1 }, { t: 'armor', b: 27, d: 0 }, { t: 'single', b: 29, d: 1 }, { t: 'armor', b: 30, d: 0 }, { t: 'single', b: 32, d: 0 }, { t: 'single', b: 33, d: 1 }, { t: 'armor', b: 35, d: 0 }, { t: 'single', b: 37, d: 1 }, { t: 'armor', b: 37.5, d: 0 }, { t: 'single', b: 40, d: 0 }, { t: 'single', b: 41, d: 1 }] },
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
      title: '星光成串',
      short: '星光成串',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的第三夜：先在双轨热身，再升到三台诱蚊盒齐奏。这一夜的新东西只有一种——连线蚊：几只花蚊从夜空排成一条斜线，拍点一到整排滑到盒口，沿连线逐只连拍，每拍吞掉一只。其余都是练过的单蚊、装甲，在三台装置之间来回轮转，推摇杆选位再落拍，跟着 105 BPM 的鼓点；未选中的装置收缩环会暗一档，提示你该切到哪台。段落内蚊种顺序固定，不堆新花样。',
      metaL: '五乐段 · 162 只 · 105 BPM',
      metaR: '连线整排 / 三轨轮转 / 装甲',
      intro: '天台录音棚第3夜：连线花蚊排成一排后依次连拍；三台齐奏、推摇杆选位，105 BPM',
      brief: ['连线蚊：几只花蚊沿斜线排开，拍点起沿连线逐只连拍带走', '单蚊、装甲在三台间轮转，亮环落在哪台就推摇杆切过去', '拍错装置、抢拍、漏拍都会扣睡眠；别在老装置上多拍'],
      bgKey: 'music',
      mask: 'music',
      maskActive: true,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        audio: '音游关卡/3_Tumbao_Crossing.mp3', audioCue: 0.105,
        waves: [
          { name: 'intro · 三台轮转', theme: 'intro', devices: 3, bpm: 105, startBeat: 0, beats: 64, energy: 0.35, phrases: [{ t: 'single', b: 0, d: 0 }, { t: 'single', b: 1.5, d: 1 }, { t: 'armor', b: 4, d: 2 }, { t: 'single', b: 5.5, d: 0 }, { t: 'single', b: 8, d: 1 }, { t: 'single', b: 10, d: 2 }, { t: 'armor', b: 12, d: 0 }, { t: 'single', b: 14, d: 1 }, { t: 'single', b: 16, d: 2 }, { t: 'single', b: 17.5, d: 0 }, { t: 'armor', b: 20, d: 1 }, { t: 'single', b: 22, d: 2 }, { t: 'single', b: 24, d: 0 }, { t: 'single', b: 26, d: 1 }, { t: 'armor', b: 28, d: 2 }, { t: 'single', b: 30, d: 0 }, { t: 'single', b: 32, d: 1 }, { t: 'single', b: 34, d: 2 }, { t: 'armor', b: 36, d: 0 }, { t: 'single', b: 38, d: 1 }, { t: 'single', b: 40, d: 2 }, { t: 'single', b: 42, d: 0 }, { t: 'armor', b: 44, d: 1 }, { t: 'single', b: 46, d: 2 }, { t: 'single', b: 48, d: 0 }, { t: 'single', b: 50, d: 1 }, { t: 'armor', b: 52, d: 2 }, { t: 'single', b: 54, d: 0 }, { t: 'single', b: 56, d: 1 }, { t: 'single', b: 58, d: 2 }, { t: 'armor', b: 60, d: 0 }, { t: 'single', b: 62, d: 1 }] },
          { name: 'verse · 连线整排', theme: 'verse', devices: 3, bpm: 105, startBeat: 64, beats: 52, energy: 0.55, phrases: [{ t: 'line', b: 0, d: 0, n: 4 }, { t: 'single', b: 5, d: 1 }, { t: 'line', b: 8, d: 2, n: 4 }, { t: 'single', b: 13, d: 0 }, { t: 'line', b: 16, d: 1, n: 4 }, { t: 'single', b: 21, d: 2 }, { t: 'line', b: 24, d: 0, n: 4 }, { t: 'single', b: 29, d: 1 }, { t: 'line', b: 32, d: 2, n: 4 }, { t: 'single', b: 37, d: 0 }, { t: 'line', b: 40, d: 1, n: 4 }, { t: 'single', b: 45, d: 2 }, { t: 'line', b: 48, d: 0, n: 4 }] },
          { name: 'break · 呼吸', theme: 'break', devices: 3, bpm: 105, startBeat: 116, beats: 16, energy: 0.18, phrases: [{ t: 'single', b: 0, d: 0 }, { t: 'single', b: 3.5, d: 1 }, { t: 'single', b: 8, d: 2 }, { t: 'single', b: 11.5, d: 0 }] },
          { name: 'drop · 连线与单拍', theme: 'drop', devices: 3, bpm: 105, startBeat: 132, beats: 92, energy: 0.78, phrases: [{ t: 'line', b: 0, d: 0, n: 4 }, { t: 'single', b: 4, d: 1 }, { t: 'single', b: 5, d: 2 }, { t: 'line', b: 8, d: 0, n: 4 }, { t: 'single', b: 12, d: 1 }, { t: 'single', b: 13, d: 2 }, { t: 'line', b: 16, d: 0, n: 4 }, { t: 'single', b: 20, d: 1 }, { t: 'single', b: 21, d: 2 }, { t: 'line', b: 24, d: 0, n: 4 }, { t: 'single', b: 28, d: 1 }, { t: 'single', b: 29, d: 2 }, { t: 'line', b: 32, d: 0, n: 4 }, { t: 'single', b: 36, d: 1 }, { t: 'single', b: 37, d: 2 }, { t: 'line', b: 40, d: 0, n: 4 }, { t: 'single', b: 44, d: 1 }, { t: 'single', b: 45, d: 2 }, { t: 'line', b: 48, d: 0, n: 4 }, { t: 'single', b: 52, d: 1 }, { t: 'single', b: 53, d: 2 }, { t: 'line', b: 56, d: 0, n: 4 }, { t: 'single', b: 60, d: 1 }, { t: 'single', b: 61, d: 2 }, { t: 'line', b: 64, d: 0, n: 4 }, { t: 'single', b: 68, d: 1 }, { t: 'single', b: 69, d: 2 }, { t: 'line', b: 72, d: 0, n: 4 }, { t: 'single', b: 76, d: 1 }, { t: 'single', b: 77, d: 2 }, { t: 'line', b: 80, d: 0, n: 4 }, { t: 'single', b: 84, d: 1 }, { t: 'single', b: 85, d: 2 }, { t: 'line', b: 88, d: 0, n: 4 }] },
          { name: 'finale · 合奏', theme: 'finale', devices: 3, bpm: 105, startBeat: 224, beats: 28, energy: 0.9, phrases: [{ t: 'line', b: 0, d: 0, n: 4 }, { t: 'armor', b: 5, d: 1 }, { t: 'single', b: 6, d: 2 }, { t: 'line', b: 8, d: 0, n: 4 }, { t: 'armor', b: 13, d: 1 }, { t: 'single', b: 14, d: 2 }, { t: 'line', b: 16, d: 0, n: 4 }, { t: 'armor', b: 21, d: 1 }, { t: 'single', b: 22, d: 2 }, { t: 'line', b: 24, d: 0, n: 4 }] },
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
      title: '屏住呼吸',
      short: '屏住呼吸',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的第四夜，也是这套曲子的终点：绑着引信的炸弹蚊登场，要按住「拍」不放，直到蚊群身上的青色蓄力环走满一圈，提前松手会断按扣睡眠。长按蚊按住两拍，期间不会夹别的拍点；其余都是练过的单蚊、装甲、分裂、连线。全曲压轴的高潮段里，群聚蚊终于登场——只在最强的重拍上炸出一团，聚拢后连拍三下「哒哒哒」逐只吞掉，作为高潮的重击点；它不会出现在普通拍上。前半段双轨找手感，后半段三台齐鸣，跟着 100 BPM 的鼓点。',
      metaL: '五乐段 · 150 只 · 100 BPM',
      metaR: '长按蓄力 / 群聚高潮重击 / 三轨',
      intro: '天台录音棚第4夜：长按蚊按住「拍」蓄满；压轴高潮的强拍上群聚连按三下，三轨推摇杆选位',
      brief: ['长按蚊按住「拍」不放直到蓄力环绕满一圈，提前松手会断按', '群聚蚊只在压轴高潮的重拍登场：聚成一团后连拍三下「哒哒哒」逐只吞掉', '其余为单蚊、装甲、分裂、连线；后半段三台齐奏、100 BPM'],
      bgKey: 'music',
      mask: 'music',
      maskActive: true,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        audio: '音游关卡/4_The_Midnight_Corte.mp3', audioCue: 0.5,
        waves: [
          { name: 'intro · 长按入门', theme: 'break', devices: 2, bpm: 100, startBeat: 0, beats: 32, energy: 0.3, phrases: [{ t: 'hold', b: 0, d: 0, hold: 2 }, { t: 'single', b: 4, d: 1 }, { t: 'hold', b: 8, d: 0, hold: 2 }, { t: 'single', b: 12, d: 1 }, { t: 'hold', b: 16, d: 0, hold: 2 }, { t: 'single', b: 20, d: 1 }, { t: 'hold', b: 24, d: 0, hold: 2 }, { t: 'single', b: 28, d: 1 }] },
          { name: 'verse · 三角动机', theme: 'verse', devices: 3, bpm: 100, startBeat: 32, beats: 80, energy: 0.58, phrases: [{ t: 'single', b: 0, d: 0 }, { t: 'armor', b: 2, d: 1 }, { t: 'hold', b: 4, d: 2, hold: 2 }, { t: 'single', b: 6.5, d: 0 }, { t: 'single', b: 8, d: 1 }, { t: 'armor', b: 10, d: 2 }, { t: 'hold', b: 12, d: 0, hold: 2 }, { t: 'single', b: 14.5, d: 1 }, { t: 'single', b: 16, d: 2 }, { t: 'armor', b: 18, d: 0 }, { t: 'hold', b: 20, d: 1, hold: 2 }, { t: 'single', b: 22.5, d: 2 }, { t: 'single', b: 24, d: 0 }, { t: 'armor', b: 26, d: 1 }, { t: 'hold', b: 28, d: 2, hold: 2 }, { t: 'single', b: 30.5, d: 0 }, { t: 'single', b: 32, d: 1 }, { t: 'armor', b: 34, d: 2 }, { t: 'hold', b: 36, d: 0, hold: 2 }, { t: 'single', b: 38.5, d: 1 }, { t: 'single', b: 40, d: 2 }, { t: 'armor', b: 42, d: 0 }, { t: 'hold', b: 44, d: 1, hold: 2 }, { t: 'single', b: 46.5, d: 2 }, { t: 'single', b: 48, d: 0 }, { t: 'armor', b: 50, d: 1 }, { t: 'hold', b: 52, d: 2, hold: 2 }, { t: 'single', b: 55.5, d: 0 }, { t: 'single', b: 56, d: 1 }, { t: 'armor', b: 58, d: 2 }, { t: 'hold', b: 60, d: 0, hold: 2 }, { t: 'single', b: 62, d: 1 }, { t: 'single', b: 64, d: 2 }, { t: 'armor', b: 66, d: 0 }, { t: 'hold', b: 68, d: 1, hold: 2 }, { t: 'single', b: 71, d: 2 }, { t: 'single', b: 72, d: 0 }, { t: 'armor', b: 74, d: 1 }, { t: 'hold', b: 76, d: 2, hold: 2 }, { t: 'single', b: 78, d: 0 }] },
          { name: 'lift · 蓄势', theme: 'build', devices: 3, bpm: 100, startBeat: 112, beats: 56, energy: 0.7, phrases: [{ t: 'line', b: 0, d: 0, n: 4 }, { t: 'single', b: 4, d: 1 }, { t: 'single', b: 6, d: 2 }, { t: 'line', b: 8, d: 0, n: 4 }, { t: 'single', b: 12, d: 1 }, { t: 'single', b: 14, d: 2 }, { t: 'line', b: 16, d: 0, n: 4 }, { t: 'single', b: 20, d: 1 }, { t: 'single', b: 22, d: 2 }, { t: 'line', b: 24, d: 0, n: 4 }, { t: 'single', b: 28, d: 1 }, { t: 'single', b: 29.5, d: 2 }, { t: 'line', b: 32, d: 0, n: 4 }, { t: 'single', b: 36, d: 1 }, { t: 'single', b: 38, d: 2 }, { t: 'line', b: 40, d: 0, n: 4 }, { t: 'single', b: 44, d: 1 }, { t: 'single', b: 45.5, d: 2 }, { t: 'line', b: 47.5, d: 0, n: 4 }, { t: 'single', b: 52.5, d: 1 }, { t: 'single', b: 53.5, d: 2 }] },
          { name: 'drop · 最终高潮', theme: 'drop', devices: 3, bpm: 100, startBeat: 168, beats: 56, energy: 0.92, phrases: [{ t: 'single', b: 1.5, d: 0 }, { t: 'cluster', b: 4, d: 2, n: 4 }, { t: 'single', b: 4.5, d: 1 }, { t: 'single', b: 9.5, d: 2 }, { t: 'single', b: 12.5, d: 0 }, { t: 'single', b: 17.5, d: 1 }, { t: 'cluster', b: 20, d: 0, n: 4 }, { t: 'single', b: 20.5, d: 2 }, { t: 'single', b: 25.5, d: 0 }, { t: 'single', b: 29, d: 1 }, { t: 'single', b: 33.5, d: 2 }, { t: 'cluster', b: 36, d: 1, n: 4 }, { t: 'single', b: 37, d: 0 }, { t: 'single', b: 41.5, d: 1 }, { t: 'single', b: 45, d: 2 }, { t: 'single', b: 49.5, d: 0 }, { t: 'single', b: 53, d: 1 }] },
          { name: 'finale · 合奏', theme: 'finale', devices: 3, bpm: 100, startBeat: 224, beats: 40, energy: 0.88, phrases: [{ t: 'line', b: 0, d: 0, n: 4 }, { t: 'split', b: 3.5, d: 1, to: 2 }, { t: 'single', b: 7.5, d: 2 }, { t: 'line', b: 7.5, d: 0, n: 4 }, { t: 'split', b: 11.5, d: 1, to: 2 }, { t: 'single', b: 14.5, d: 2 }, { t: 'line', b: 16, d: 0, n: 4 }, { t: 'split', b: 19.5, d: 1, to: 2 }, { t: 'single', b: 23, d: 2 }, { t: 'line', b: 24, d: 0, n: 4 }, { t: 'split', b: 28.5, d: 1, to: 2 }, { t: 'single', b: 30.5, d: 2 }, { t: 'line', b: 32, d: 0, n: 4 }, { t: 'split', b: 36.5, d: 1, to: 2 }, { t: 'single', b: 39, d: 2 }] },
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
      title: '天亮以前',
      short: '天亮以前',
      tool: '节拍诱蚊盒',
      toolHtml: BEAT_ICON,
      desc: '音乐人的终章，也是整首真实曲目《Before the First Light·天亮以前》的完整演出：约 163 秒、103 BPM、六段结构，按真实鼓点逐拍落谱，只把谱面密度降下来，让每一处鼓点都听得清、看得见。多盒齐鸣时推摇杆在装置间选位，再按「拍」落拍；合成节拍音全部关闭，耳朵里只有原曲。同一种鼓点固定对应同一种蚊型：孤立底鼓是家蚊，同拍后紧跟半拍重击是装甲蚊（一拍双击），连续三到四个八分是群聚蚊，整小节均匀下拍是连线蚊，重拍接后半拍双击是分裂蚊，低音厚而长的重音是炸弹蚊（按住蓄满）；花蚊只在个别单拍里登场，只摆动不换判。只有旋律与沙锤、没有鼓点的前奏、断拍、呼吸与留白里不出蚊——安静时收手。前奏入夜只剩零星底鼓；星浪主歌稳稳推进；断拍呼吸与云隙留白随鼓点起落稀疏出手；霓虹高潮群聚与连线密集加码；蓄势终曲四轨收束一拍道晚安。舞台夜色、灯光、均衡器、镜头摇摆与烟花随乐段切换：霓虹粉、星浪橙、极光青、月光蓝……',
      metaL: '全曲 163 秒 · 103 BPM · 六段',
      metaR: 'Before the First Light / 真实鼓点落谱',
      intro: '天台录音棚第5夜终章：Before the First Light 全曲（103 BPM · 六段），鼓点对应蚊型、安静段落不出蚊，推摇杆选位跟着音乐稳稳拍完整首',
      brief: ['同一种鼓点固定对应同一种蚊型：孤立底鼓=家蚊 / 同拍二连=装甲 / 三四个连续八分=群聚 / 整小节均匀下拍=连线 / 低音厚长重音=炸弹（按住）/ 个别单拍=花蚊（摆荡）', '前奏、断拍、呼吸与留白里只有旋律与沙锤时不出蚊——安静时不出手，有鼓点再打', '多盒齐鸣时推摇杆选到亮起的装置再落拍，拍错装置或漏拍会吵醒音乐人；只保留原曲，没有额外命中音'],
      bgKey: 'music',
      mask: 'music',
      maskActive: true,
      skin: { x: 800, y: 322, r: 38 },
      arm: { x: 760, y: 372, r: 24 },
      beatData: {
        audio: '音游关卡/5_Before_the_First_Light.mp3',
        audioCue: 2.624,
        waves: [
          { name: '前奏 · 入夜', theme: 'intro', devices: 1, bpm: 103.36, startBeat: 0, beats: 28, energy: 0.22, phrases: [
            { t: 'single', b: 0, d: 0 }, { t: 'single', b: 6, d: 0 }, { t: 'single', b: 15.5, d: 0 }, { t: 'single', b: 20, d: 0 }, { t: 'single', b: 26.5, d: 0 }
          ] },
          { name: '星浪 · 主歌', theme: 'verse', devices: 2, bpm: 103.36, startBeat: 28, beats: 64, energy: 0.55, phrases: [
            { t: 'single', b: 0, d: 0 }, { t: 'single', b: 7.5, d: 1 }, { t: 'single', b: 10.5, d: 0 }, { t: 'armor', b: 13, d: 1 }, { t: 'flower', b: 15.5, d: 0 }, { t: 'single', b: 18.5, d: 1 }, { t: 'single', b: 23.5, d: 0 }, { t: 'single', b: 27.5, d: 1 }, { t: 'flower', b: 31.5, d: 0 }, { t: 'single', b: 34.5, d: 1 }, { t: 'single', b: 39.5, d: 0 }, { t: 'flower', b: 42.5, d: 1 }, { t: 'armor', b: 45, d: 0 }, { t: 'single', b: 47.5, d: 1 }, { t: 'single', b: 50.5, d: 0 }, { t: 'single', b: 55, d: 1 }, { t: 'armor', b: 58, d: 0 }, { t: 'single', b: 61, d: 1 }
          ] },
          { name: '断拍 · 呼吸', theme: 'break', devices: 2, bpm: 103.36, startBeat: 92, beats: 36, energy: 0.3, phrases: [
            { t: 'single', b: 2.5, d: 0 }, { t: 'single', b: 6.5, d: 1 }, { t: 'single', b: 10.5, d: 0 }, { t: 'single', b: 15, d: 1 }, { t: 'single', b: 19, d: 0 }, { t: 'single', b: 23, d: 1 }, { t: 'single', b: 31, d: 0 }, { t: 'single', b: 35, d: 1 }
          ] },
          { name: '霓虹 · 高潮', theme: 'drop', devices: 3, bpm: 103.36, startBeat: 128, beats: 92, energy: 0.85, phrases: [
            { t: 'cluster', b: 1.5, d: 0, n: 4 }, { t: 'single', b: 4.5, d: 1 }, { t: 'armor', b: 7, d: 2 }, { t: 'flower', b: 11, d: 0 }, { t: 'armor', b: 15, d: 1 }, { t: 'flower', b: 18.5, d: 2 }, { t: 'single', b: 23.5, d: 0 }, { t: 'cluster', b: 25.5, d: 1, n: 3 }, { t: 'line', b: 28, d: 2, n: 4 }, { t: 'cluster', b: 33.5, d: 0, n: 3 }, { t: 'cluster', b: 37.5, d: 1, n: 3 }, { t: 'cluster', b: 40, d: 2, n: 4 }, { t: 'single', b: 44, d: 0 }, { t: 'armor', b: 48, d: 1 }, { t: 'flower', b: 54.5, d: 2 }, { t: 'single', b: 57.5, d: 0 }, { t: 'flower', b: 60.5, d: 1 }, { t: 'single', b: 62.5, d: 2 }, { t: 'single', b: 64.5, d: 0 }, { t: 'flower', b: 66.5, d: 1 }, { t: 'single', b: 68.5, d: 2 }, { t: 'single', b: 70.5, d: 0 }, { t: 'single', b: 72.5, d: 1 }, { t: 'single', b: 78.5, d: 2 }, { t: 'flower', b: 83.5, d: 0 }, { t: 'armor', b: 87, d: 1 }
          ] },
          { name: '云隙 · 留白', theme: 'break', devices: 2, bpm: 103.36, startBeat: 220, beats: 28, energy: 0.25, phrases: [
            { t: 'single', b: 0, d: 0 }, { t: 'single', b: 4, d: 1 }, { t: 'single', b: 8, d: 0 }, { t: 'single', b: 12, d: 1 }, { t: 'single', b: 19.5, d: 0 }, { t: 'single', b: 23.5, d: 1 }, { t: 'single', b: 27.5, d: 0 }
          ] },
          { name: '蓄势 · 终曲', theme: 'finale', devices: 3, bpm: 103.36, startBeat: 248, beats: 20, energy: 0.9, phrases: [
            { t: 'cluster', b: 0.5, d: 0, n: 4 }, { t: 'hold', b: 3.5, d: 1, hold: 2 }, { t: 'single', b: 5.5, d: 2 }, { t: 'cluster', b: 8.5, d: 0, n: 3 }, { t: 'armor', b: 11, d: 1 }, { t: 'cluster', b: 14.5, d: 2, n: 3 }, { t: 'single', b: 16.5, d: 0 }
          ] },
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
    {
      no: 18,
      night: 3,
      commissionId: 'livingroom',
      key: 'livingHook',
      fragDrops: true,
      sceneId: 'livingroom',
      defaultTool: 'hook',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '隔墙有声',
      short: '隔墙有声',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '邻居加班回来又睡在沙发上。这一夜改用捕蚊钩：摇杆慢调角度、按「钩」抓回。客厅里散落着纸箱、旧杂志、汽水罐这些杂物——能钩，但又重又没用，白拖一趟还会耽误清蚊；货架上的发声玩偶和遥控器一旦被钩中拖回，会当场拉响吵醒客户。炸弹蚊钩中后要按住「钩」原地拆解、拆完才收线，中途松手它会受惊飞走。还有些伪装蚊贴在陈设上一动不动、长得和真蚊一模一样——真蚊会飞会晃，钩到假蚊会看走眼，扣睡眠。',
      metaL: '3 波 · 18 只',
      metaR: '家蚊 / 花蚊 / 炸弹蚊 / 伪装蚊 / 杂物',
      intro: '客厅钩爪夜：摇杆调角度按「钩」抓回；发声玩偶别钩、会拉响，装甲蚊拖得慢，炸弹蚊按住拆弹；贴着一动不动的「蚊子」多半是假的',
      brief: ['捕蚊钩：摇杆调角度，按「钩」伸出抓回；杂物又重又没用', '发声玩偶拖回会拉响、扣睡眠；装甲蚊拖得很慢；一动不动贴陈设的「蚊子」是伪装蚊，钩中扣睡眠', '炸弹蚊钩中后按住「钩」原地拆解，拆完才收线，中途松手会飞走'],
      bgKey: 'livingroom',
      mask: 'livingroom',
      maskActive: true,
      skin: { x: 605, y: 372, r: 40 },
      arm: { x: 392, y: 449, r: 26 },
      clutters: [
        // 发声玩偶：钩中拖回会被拉响、然后放回原位
        { name: '小熊玩偶', x: 333, y: 156, r: 20, noise: true, sleep: 6, kind: 'toy' },
        { name: '兔子玩偶', x: 462, y: 206, r: 18, noise: true, sleep: 6, kind: 'toy' },
        { name: '小鸭玩偶', x: 593, y: 159, r: 18, noise: true, sleep: 6, kind: 'toy' },
        { name: '遥控器', x: 713, y: 388, r: 16, noise: true, sleep: 8, kind: 'remote' },
        // 普通杂物：能钩，但没用、又重
        { name: '纸箱', x: 250, y: 432, r: 22 },
        { name: '旧杂志', x: 443, y: 283, r: 16 },
        { name: '汽水罐', x: 533, y: 273, r: 13 },
        { name: '靠垫', x: 349, y: 372, r: 29 },
      ],
      // 钩爪关的伪装蚊：贴在陈设上装真蚊，一动不动；钩中即识破，扣睡眠
      decoySpots: [
        { x: 300, y: 250 },
        { x: 600, y: 230, toyType: 1 },
        { x: 677, y: 356, toyType: 3 },
      ],
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 14 只以上', ok: (g) => g.kills >= 14 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '拉响发声物不超过 1 次', ok: (g) => (g.noiseHits || 0) <= 1 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
      ],
    },
    {
      no: 20,
      night: 3,
      commissionId: 'bedroom',
      key: 'hookIntro',
      fragDrops: true,
      sceneId: 'bedroom',
      defaultTool: 'hook',
      client: '老巷住户 · 孩子（翻身后）',
      name: '老巷卧室 · 翻身后',
      title: '窗帘轻扬',
      short: '窗帘轻扬',
      tool: '捕蚊钩',
      toolHtml: HOOK_ICON,
      desc: '购入捕蚊钩后的第一课：卧室里都是最基础的家蚊、花蚊，和一只拖得极慢的装甲蚊——先把摇杆调角度、出钩、收线的节奏练熟。摇杆慢调角度，按「钩」伸出抓回；收线偏慢，看准再出钩。这一夜不混入别的蚊种，专心熟悉新工具。',
      metaL: '3 波 · 19 只',
      metaR: '家蚊 / 花蚊 / 装甲蚊',
      intro: '钩爪第1夜：先熟悉捕蚊钩——摇杆调角度、按「钩」抓回；装甲蚊像重物拖得慢，看准再出钩',
      brief: ['捕蚊钩：摇杆慢调角度，按「钩」伸出抓回', '收线偏慢，看准再出钩；装甲蚊拖得极慢，耐心收线'],
      bgKey: 'bedroomTurn',
      mask: 'leg',
      maskActive: true,
      skin: { x: 259, y: 383, r: 38 },
      arm: { x: 298, y: 405, r: 26 },
      goals: [
        { label: '顺利守夜', ok: (g) => g.win },
        { label: '击杀 15 只以上', ok: (g) => g.kills >= 15 },
        { label: '剩余睡眠 ≥ 70', ok: (g) => g.sleep >= 70 },
        { label: '全程零被咬', ok: (g) => g.bites === 0 },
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
      desc: '同一间卧室、同一个孩子：第 1、2 夜用手拍守夜（露头→翻身后）；之后改用较慢的捕蚊钩，先在「窗帘轻扬」熟悉手感，再到「兔子没睡」——家蚊、装甲蚊、炸弹蚊齐上，钩中炸弹蚊可安全拆弹。完成河边委托后追加「抽屉深处」：老宅的灯还亮着，改用夜视蚊枪清光家蚊与炸弹蚊，顺便替豆豆弄明白，屋里那点微光是怎么回事。',
      nights: [1, 2, 20, 3, 11],
    },
    {
      id: 'livingroom',
      sceneId: 'livingroom',
      client: '对门邻居 · 加班族',
      name: '对门客厅',
      title: '对门邻居的守夜委托',
      bgKey: 'livingroom',
      desc: '卧室之后出现的新委托：对门邻居加班回来在沙发上睡着了。第 1 夜「末班车后」指定手拍，拍到发声玩偶和遥控器会发出噪音扣睡眠；第 2 夜「午夜重播」仍是手拍，混入一拍即裂成两只小蚊的分裂蚊。之后接卧室钩爪两夜（初夜/进阶）回到客厅：第 3 夜「隔墙有声」改用捕蚊钩——纸箱、旧杂志、汽水罐这些杂物能钩但白费力气，货架上的发声玩偶和遥控器一拖回就拉响吵醒客户，还混着静止在陈设上的伪装蚊，出钩绕开它们，炸弹蚊要按住「钩」原地拆解、中途松手会受惊飞走；第 4 夜「全城熄灯」改用夜视蚊枪，90 秒清光 14 只暗处小蚊：裸眼只能靠小范围夜视轮廓与声纹摸索，点准星键开镜才能辨真假、看极细小蚊，开镜与射击共用一条能量。另有第 5 夜「凌晨两点」：伪装蚊与极细小蚊更多，炸弹蚊引爆的光会把附近蚊子吸引过去当诱饵。发声物的避让规则沿用前几夜。',
      nights: [5, 17, 18, 6, 19],
    },
    {
      id: 'river',
      sceneId: 'river',
      client: '河边钓鱼棚 · 老钓客',
      name: '河边钓鱼棚',
      title: '河边老钓客的守夜委托',
      bgKey: 'river',
      desc: '新委托人、新场景的高阶委托，共五夜、逐步加料：第 1 夜「河湾初夏」指定手拍，混着吊钟蚊——短拍惊响马灯、长按能稳稳捏住吊钟蚊；第 2 夜「水面来信」改用捕蚊钩，加入会蹦出水面的跳鱼，钩住它额外加金币；第 3 夜「旧收音机」仍是捕蚊钩，混入整群俯冲的群聚小蚊和跳鱼；第 4 夜「芦苇里的客人」还是捕蚊钩，水面蹲着馋嘴青蛙会伸舌抢走飞着的蚊子、害你少赚钱，钩它几次、第三次钩住后趁它摆稳按「钩」拽稳才驯服；第 5 夜「月落时分」改用夜视蚊枪，100 秒清光暗处蚊群，群聚小蚊整群俯冲时要连射。易碎品碰倒不扣睡眠，但结算时要赔钱。',
      nights: [7, 8, 9, 21, 10],
    },
    {
      id: 'music',
      sceneId: 'music',
      client: '天台录音棚 · 音乐人',
      name: '天台录音棚',
      title: '天台音乐人的节拍委托',
      bgKey: 'music',
      desc: '集齐三块唱片碎片拼成一张唱片后点亮的新委托人：天台录音棚的音乐人只有听着节拍才能入睡。唱片放出的声波把蚊子从夜空引进录音棚，蚊群从夜空飞入、绕盒盘旋，临近拍点沿螺旋收拢；推摇杆在装置间选位、目标圈亮起时按「拍」，目标环与指示游标会告诉你何时该拍：单蚊一拍、装甲蚊二连「咚·咚」、分裂蚊拍一下后飞向另一台再跟拍两下、群聚蚊三连「哒哒哒」逐只吞掉、连线蚊四连拍沿排吞噬、长按蚊按住蓄满；拍错装置、漏拍、断按会有蚊子扑向音乐人。共五夜：第 1 夜「天台试音」混音台单台 90 BPM 的三种基础动机；第 2 夜「左耳右耳」90 BPM 双轨应答与分裂蚊；第 3 夜「星光成串」连线蚊登场，105 BPM 升到三台齐奏；第 4 夜「屏住呼吸」长按蚊与各蚊型完整动机，100 BPM 三台齐奏；第 5 夜「天亮以前」改用整首真实曲目《Before the First Light》：约 163 秒、103 BPM、六段（前奏·入夜→星浪·主歌→断拍·呼吸→霓虹·高潮→云隙·留白→蓄势·终曲），按真实鼓点逐拍落谱（71 处动机），同一种鼓点固定对应同一种蚊型：孤立底鼓=家蚊、同拍二连=装甲、三/四连八分=群聚、整小节均匀下拍=连线、低音厚长重音=炸弹（按住）、个别单拍=花蚊（摆荡）；只有旋律与沙锤、没有鼓点的安静段落不出蚊。关闭合成命中音只留原曲，舞台夜色、灯光、均衡器、镜头摇摆与烟花随乐段切换。',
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
  // 击落携带碎片的蚊子或开镜拾取，都会写入同一份永久唱片进度。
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
    if (!RELIC_IDS.includes(id) || relicState[id]) return { first: false, all: relicAll(), count: relicCount(), unlocked: false };
    relicState[id] = true;
    saveRelics();
    const count = relicCount(), all = relicAll();
    const message = all ? '唱片拼好了！天台来电 · 已解锁「天台试音」' : '唱片碎片 ' + count + '/3 · 已保存';
    return { first:true, all, count, unlocked:all, message };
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
  // 唱片只开启委托。保留旧档已有工具，拾取和读档都不新增工具。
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
    if (!toolOwned(key)) return '未购买';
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
      return { ok: done, reqText: done ? '已完成老巷卧室「枕边微光」' : '需先完成老巷卧室「枕边微光」' };
    }
    if (lv.no === 20) {
      const done = cleared(17);
      const owned = toolOwned('hook');
      if (!done && !owned) return { ok: false, reqText: '需先完成对门客厅「午夜重播」，并在工具间购入捕蚊钩' };
      if (!done) return { ok: false, reqText: '需先完成对门客厅「午夜重播」' };
      if (!owned) return { ok: false, reqText: '需在工具间购入捕蚊钩' };
      return { ok: true, reqText: '已完成对门客厅「午夜重播」 · 已购捕蚊钩' };
    }
    if (lv.no === 3) {
      const done = cleared(20);
      return { ok: done, reqText: done ? '已完成老巷卧室「窗帘轻扬」' : '需先完成老巷卧室「窗帘轻扬」' };
    }
    if (lv.no === 5) {
      const done = cleared(2);
      return { ok: done, reqText: done ? '已完成老巷卧室「被角的风」' : '完成老巷卧室「被角的风」后出现' };
    }
    if (lv.no === 17) {
      const done = cleared(5);
      return { ok: done, reqText: done ? '已完成对门客厅「末班车后」' : '需先完成对门客厅「末班车后」' };
    }
    if (lv.no === 18) {
      const done = cleared(3);
      const owned = toolOwned('hook');
      const req = [];
      if (!done) req.push('需先完成老巷卧室「兔子没睡」');
      req.push(owned ? '已购捕蚊钩' : '需购捕蚊钩');
      return { ok: done && owned, reqText: req.join(' · ') };
    }
    if (lv.no === 7) {
      const done = cleared(18);
      const owned = toolOwned('hook');
      const req = [];
      if (!done) req.push('需先完成对门客厅「隔墙有声」');
      req.push(owned ? '已购捕蚊钩' : '需购捕蚊钩');
      return { ok: done && owned, reqText: req.join(' · ') };
    }
    if (lv.no === 6) {
      const done = cleared(21);
      const owned = toolOwned('gun');
      if (!done && !owned) return { ok: false, reqText: '需先完成河边钓鱼棚「芦苇里的客人」，并在工具间购入夜视蚊枪' };
      if (!done) return { ok: false, reqText: '需先完成河边钓鱼棚「芦苇里的客人」' };
      if (!owned) return { ok: false, reqText: '老客户新委托：需在工具间购入夜视蚊枪' };
      return { ok: true, reqText: '已完成河边钓鱼棚「芦苇里的客人」 · 已购夜视蚊枪' };
    }
    if (lv.no === 19) {
      const done = cleared(6);
      const owned = toolOwned('gun');
      if (!done && !owned) return { ok: false, reqText: '需先完成对门客厅「全城熄灯」，并在工具间购入夜视蚊枪' };
      if (!done) return { ok: false, reqText: '需先完成对门客厅「全城熄灯」' };
      if (!owned) return { ok: false, reqText: '老客户新委托：需在工具间购入夜视蚊枪' };
      return { ok: true, reqText: '已完成对门客厅「全城熄灯」 · 已购夜视蚊枪' };
    }
    if (lv.no === 11) {
      const done = cleared(10);
      const owned = toolOwned('gun');
      const req = [];
      if (!done) req.push('需先完成河边钓鱼棚「月落时分」');
      req.push(owned ? '已购夜视蚊枪' : '需购夜视蚊枪');
      return { ok: done && owned, reqText: req.join(' · ') };
    }
    // 天台是唱片支线。工具只影响能否出战，购买本身不授予关卡。
    if (lv.commissionId === 'music') {
      if (!relicAll()) return { ok:false, reqText:'唱片碎片 ' + relicCount() + '/3 · 集齐三片开启天台委托' };
      if (lv.no === ROOFTOP) return { ok:true, reqText:'唱片已拼好' };
    }
    const prevNo = ORDER_CHAIN[Math.max(0, ORDER_CHAIN.indexOf(lv.no) - 1)];
    const done = cleared(prevNo);
    return { ok: done, reqText: done ? '已完成' + orderLabel(prevNo) : '需先完成' + orderLabel(prevNo) };
  }
  const BLACKOUT = 6, DRAWER = 11, ROOFTOP = 12;
  let recordCountAtStart = relicCount();
  // 只提街坊和工具，不指定夜晚。早期从有携带蚊的已开放委托中取一条消息。
  const recordRumors = {
    bedroom: {
      hand: ['老巷的夜灯', '豆豆刚睡着，几只花蚊就绕着夜灯跳起了舞。带上手拍，轻点儿，别把他吵醒。'],
      hook: ['老巷的夜灯', '豆豆说，窗帘一动，蚊子就往床边钻。借你的捕蚊钩，把这群捣蛋鬼请出去吧。'],
      gun: ['老巷又亮灯了', '豆豆说，关了灯，屋里还有一点光，蚊子都围着它转。带上夜视蚊枪，替他瞧瞧吧。'],
    },
    livingroom: {
      hand: ['对门的梦话', '知夏累得在沙发上睡着了，花蚊还在她耳边唱个不停。带上手拍，轻些，别碰响玩偶。'],
      hook: ['隔墙传来的嗡嗡声', '对门的知夏刚合眼，蚊子就躲进玩偶堆里。用捕蚊钩把它们悄悄拎出来，好吗？'],
      gun: ['对门停电了', '知夏说，客厅一黑，就有东西在蚊群里一闪一闪的。夜视蚊枪带上了吗？别让她再熬一夜。'],
    },
    river: {
      hand: ['河湾的铃声', '老钓客才打了个盹，马灯边又响起小铃铛。带上手拍，替他捏住那只摇铃的蚊子吧。'],
      hook: ['河边的夜曲', '老钓客关了收音机，耳旁还响着同一段调子。带上捕蚊钩，瞧瞧是哪群蚊子在伴奏。'],
    },
  };
  const recordStory = [
    '昨晚，楼顶那支曲子忽然停了。小猫只捡到一个空唱片套，上面写着“天台录音棚”。几只蚊子飞过，背上闪着金光。',
    '小猫把碎片翻了个面，黑亮的纹路闪了一下。“咦？昨晚从楼顶飞下来的蚊子，背上也闪着这样的光。”',
    '两片一合，纸签上露出半行字——“天台录音……”小猫用尾巴打着拍子，到了缺口那儿，忽然停了。',
  ];
  function recordRumor() {
    const fixed = !relicState.ring ? BLACKOUT : DRAWER;
    if (levelUnlock(fixed).ok) return recordRumors[levelOf(fixed).commissionId].gun;
    for (const no of [...ORDER_CHAIN].reverse()) {
      const lv = levelOf(no);
      if (!lv.fragDrops || !levelUnlock(no).ok || (!testAll && !toolOwned(lv.defaultTool))) continue;
      const carries = buildPlan(no).some(w => w.seq?.some(type => type === 1 || type === 3));
      if (carries) return recordRumors[lv.commissionId][lv.defaultTool];
    }
    return recordRumors.bedroom.hand;
  }
  // 先在老巷引出唱片，再在夜视寻物委托前后提醒。按实际委托顺序判断，不依赖显示编号。
  const recordStops = ORDER_CHAIN.filter(no =>
    no === 2 || levelOf(no).treasures?.length || nextOrderAfter(no)?.treasures?.length);
  function recordJourney(settlingNo) {
    const count = relicCount(), ready = relicAll();
    const [clue, rumor] = ready
      ? ['第' + jobNumber(ROOFTOP) + '关「' + levelOf(ROOFTOP).title + '」已解锁', '']
      : recordRumor();
    const equipment = toolOwned('beat') ? '带上节拍诱蚊盒，跟着鼓点收蚊。' : testAll
      ? '测试模式可借用节拍诱蚊盒。' : '出发前需购入节拍诱蚊盒（' + SKILL_TREE.beat.purchase + ' 资金）。';
    const found = count > recordCountAtStart;
    const introduced = count > 0 || toolOwned('beat') || recordStops.some(no => getProg(no).clears);
    const checkpoint = recordStops.includes(settlingNo) && !getProg(settlingNo).clears;
    return { count, ready, clue, rumor, equipment, found, introduced, checkpoint, arrived:ready && found, rooftop:ROOFTOP };
  }
  window.__recordJourney = recordJourney;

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
    if (!SKILL_TREE[key] || key === 'hand' || toolOwned(key)) return false;
    const cost = SKILL_TREE[key].purchase;
    const fund = fundNow();
    if (fund < cost) {
      setHomeNotice('资金不足：购买「' + TOOLS[key].name + '」还差 ' + (cost - fund) + ' 资金（当前 ' + fund + '/' + cost + '）');
      return false;
    }
    writeNum('mosq.coins', fund - cost);
    window.soundPurchase();
    toolState.owned.push(key);
    saveTools();
    refreshToolMods();
    let tip;
    if (key === 'hook') {
      const l2done = getProg(2).clears > 0;
      tip = l2done ? '「窗帘轻扬」已可接取，点开捕蚊钩技能树点亮分支' : '完成老巷卧室「被角的风」后可接取「窗帘轻扬」；点开捕蚊钩技能树点亮分支';
    } else if (key === 'beat') {
      tip = relicAll() ? '带上它去天台录音棚试音吧！'
        : '唱片碎片 ' + relicCount() + '/3 · 集齐三片开启天台委托';
    } else {
      const l9done = getProg(21).clears > 0;
      tip = l9done ? '新委托「月落时分」已可接取，点开夜视蚊枪技能树点亮分支' : '完成河边钓鱼棚「芦苇里的客人」后可接取「月落时分」；点开夜视蚊枪技能树点亮分支';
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
    window.soundPurchase();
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
    if (window.stopAllRemoteLoops) window.stopAllRemoteLoops();
    ART_IMAGES.background = sceneImg[lv.bgKey] || sceneImg.bedroomInit;
    ART_IMAGES.customer = null;
    window.__fullArt = true;
    window.__bedFlip = false;
    window.__custRect = { L: 0, T: 0, W: 960, H: 540 };
    const s = lv.skin || { x: 259, y: 383, r: 38 };
    skin.x = s.x; skin.y = s.y; skin.r = s.r;
    const a = lv.arm || { x: 298, y: 405, r: 26 };
    arm.x = a.x; arm.y = a.y; arm.r = a.r;
    const maskMode = lv.mask || 'init';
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
    // 伪装蚊静态落点（沙发 / 沙发后货架等陈设）；没有配置时回退到发声物位置（也在陈设上）
    window.__decoySpots = (lv.decoySpots && lv.decoySpots.length ? lv.decoySpots : (lv.noises || [])).map((p) => ({ x: p.x, y: p.y, toyType: p.toyType ?? 0 }));
    window.__decoySeq = 0;
    // 客厅钩爪关：可钩的杂物与发声玩偶（拖回后被拉响、再放回原位）
    window.__clutters = (lv.clutters || []).map((c) => ({
      name: c.name, x: c.x, y: c.y, r: c.r || 20, _clutter: true,
      _noise: !!c.noise, sleep: c.sleep || (c.noise ? 6 : 0), kind: c.kind || 'toy',
      _origin: { x: c.x, y: c.y }, _grabbed: false, _hooked: false, _flashT: 0,
    }));
    window.__flashNoise = function (cl) { if (cl) cl._flashT = 0.6; };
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
    // 碎片携带：非枪关用手/钩的关卡，击杀时小概率掉落「唱片碎片」，集齐3块拼成唱片解锁天台节拍委托
    window.__fragDrops = !!lv.fragDrops;
    window.__fragRun = 0; window.__fragPity = 0;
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

  // Props are drawn in game coordinates; hit areas stay in the level data.
  const nightProps={};
  for(const [key,url] of Object.entries({
    小熊玩偶:'assets/art/ui/pass07/bear.webp',兔子玩偶:'assets/art/ui/pass07/rabbit.webp',小鸭玩偶:'assets/art/ui/pass07/duck.webp',
    马灯:'local-assets/night/lantern.webp',水瓶:'local-assets/night/bottle.webp',
    收音机:'local-assets/night/radio.webp',遥控器:'local-assets/night/remote.webp',
    纸箱:'local-assets/night/parcel.webp',旧杂志:'local-assets/night/magazines.webp',
    汽水罐:'local-assets/night/soda.webp',靠垫:'local-assets/night/cushion.webp'
  })){
    const image=new Image();image.src=url;nightProps[key]=image;
  }
  window.drawNightProp=(ctx,name,x,y,r,angle=0)=>{
    const im=nightProps[name];
    if(!im?.naturalWidth)return false;
    const scale=2*r/Math.max(im.naturalWidth,im.naturalHeight);
    const w=im.naturalWidth*scale,h=im.naturalHeight*scale;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.shadowColor='#080611a8';ctx.shadowOffsetY=3;ctx.shadowBlur=4;
    ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();return true;
  };
  // ---------- 场景装饰：窄缝暗槽 + 易碎品提示 + 客厅发声物（画在敌人之下） ----------
  window.__drawStageDecor = function (c, vt) {
    if (window.__beatMode) return;
    // 同一坐标系内进行照明，保留皮肤和交互物的命中范围
    const no=window.__currentLevel;
    if(no===6 || no===19 || no===10 || no===11){
      c.save();
      const light=c.createRadialGradient(700,125,28,700,125,750);
      light.addColorStop(0,'rgba(71,104,153,.12)');
      light.addColorStop(1,'rgba(4,14,42,.46)');
      c.fillStyle=light;c.fillRect(0,0,960,540);c.restore();
    }
    if(no===7 || no===8 || no===9 || no===21){
      c.save();c.strokeStyle='rgba(174,222,255,.26)';c.lineWidth=1.5;
      for(let i=0;i<18;i++){
        const px=645+(i*97)%295+Math.sin(vt+i)*7,py=140+(i*53)%78;
        c.beginPath();c.moveTo(px,py);c.lineTo(px+9+Math.cos(vt*2+i)*7,py);c.stroke();
      }
      c.restore();
    }
    const nowSec = performance.now() / 1000;
    for (const n of (window.__noises || [])) {
      const lit = n.flashUntil && nowSec < n.flashUntil;
      const pulse = 0.5 + 0.5 * Math.sin(vt * (lit ? 16 : 3.2) + n.x * 0.03);
      c.save();
      c.textAlign = 'center';
      const hint = t < 5 && !window.__gunMode ? (.66+.31*Math.cos(t*5))*Math.min(1,(5-t)*2) : 0;
      c.globalAlpha = lit ? 1 : window.__gunMode ? 0 : .42 + .23*Math.cos(t*3.8);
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
      // 枪关：发声玩偶改到暗层之上由枪渲染层统一绘制（与伪装蚊同层可见），底层不再画，避免被黑暗幕布盖住
      if (!window.__gunMode) window.drawNightProp(c,n.name,n.x,n.y,n.r,lit?Math.sin(vt*42)*.16:0);
      if (!hint) { c.restore(); continue; }
      c.globalAlpha = hint;
      const ty = n.kind === 'remote' ? n.y - n.r - 11 : n.y + n.r + 15;
      const warning = '别拍 · 睡眠 −' + n.sleep;
      c.font = '12px OfficeNews,"Microsoft YaHei",system-ui';
      c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
      c.strokeText(warning, n.x, ty);
      c.fillStyle = lit ? '#ff9a8a' : '#ffd2a0';
      c.fillText(warning, n.x, ty);
      c.restore();
    }
    for (const g of window.__gaps || []) fieldArt.gap(c,g,vt,false);
    for (const f of (window.__fragiles || [])) {
      c.save();
      c.textAlign = 'center';
      c.font = 'bold 11px "Microsoft YaHei",system-ui';
      c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
      if (!f.broken) {
        if(f.name==='马灯'){
          c.save();
          c.strokeStyle='#53371e'; c.lineWidth=1.6;
          c.beginPath();c.moveTo(273,50);c.lineTo(f.x,f.y-f.r+2);c.stroke();
          const glow=c.createRadialGradient(f.x,f.y,8,f.x,f.y,99);
          glow.addColorStop(0,'#ffca68a8');glow.addColorStop(1,'#f8993500');
          c.fillStyle=glow;c.fillRect(f.x-100,f.y-100,200,200);c.restore();
        }else{
          c.fillStyle='#10132673';c.beginPath();c.ellipse(f.x+1,f.y+f.r-1,16,4,0,0,7);c.fill();
        }
        window.drawNightProp(c,f.name,f.x,f.y,f.r);
        const pulse = 0.5 + 0.5 * Math.sin(vt * 3 + f.x * 0.05);
        c.globalAlpha = 0.22 + 0.22 * pulse;
        c.strokeStyle = '#ffd98a'; c.lineWidth = 2; c.setLineDash([4, 5]);
        c.beginPath(); c.arc(f.x, f.y, f.r + 7, 0, 7); c.stroke();
        c.setLineDash([]);
        c.globalAlpha = t < 5 ? (.68+.29*Math.cos(t*5))*Math.min(1,(5-t)*2) : 0;
        c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,12,18,.82)';
        c.strokeText('易碎·' + f.name, f.x, f.y - f.r - 11);
        c.fillStyle = '#ffe6ab';
        c.fillText('易碎·' + f.name, f.x, f.y - f.r - 11);
      } else {
        fieldArt.broken(c,f,vt,window.drawNightProp);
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
      // 遥控器：碰一次开始循环噪音（睡眠持续下降），再碰一次才关掉
      if (n.kind === 'remote') {
        const turningOn = !(window.remoteLoopOn && window.remoteLoopOn(n));
        if (turningOn) {
          n._remoteOn = true;
          if (window.soundRemoteLoop) window.soundRemoteLoop(n, true);
          fx.push({ x: n.x, y: n.y - n.r - 6, vx: 0, vy: 0, life: .9, maxLife: .9, popup: '遥控器响了！再碰一下才关', red: true });
          say('碰到遥控器了！它开始一直响、睡眠持续下降——再拍一下它才能关掉');
        } else {
          n._remoteOn = false;
          if (window.soundRemoteLoop) window.soundRemoteLoop(n, false);
          fx.push({ x: n.x, y: n.y - n.r - 6, vx: 0, vy: 0, life: .8, maxLife: .8, popup: '关掉了' });
          say('又碰了一下遥控器，噪音终于停了');
        }
        fx.push({ x: n.x, y: n.y, vx: 0, vy: 0, life: .4, maxLife: .4, ring: true });
        hitAny = true;
        continue;
      }
      // 玩偶：只响一声
      const loss = n.sleep || 6;
      sleep = Math.max(0, sleep - loss);
      window.__noiseHits = (window.__noiseHits || 0) + 1;
      window.soundToy(n);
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

  // 遥控器持续噪音：开着时每帧扣睡眠，直到再碰一次关掉（其它玩偶不参与）
  const REMOTE_DRAIN_PER_SEC = 2.4;      // 睡眠/秒
  const REMOTE_NOISE_HIT_EVERY = 0.5;    // 每 0.5s 计一次噪音记录（评估用）
  const _levelsUpdate = update;
  update = function (dt) {
    _levelsUpdate(dt);
    if (!running || paused) return;
    if (window.__hookMode || window.__gunMode || window.__beatMode) return;
    const nowSec = performance.now() / 1000;
    let anyOn = false;
    for (const n of (window.__noises || [])) {
      if (n.kind !== 'remote' || !n._remoteOn) continue;
      anyOn = true;
      sleep = Math.max(0, sleep - REMOTE_DRAIN_PER_SEC * dt);
      n.flashUntil = nowSec + 0.2;
      if (nowSec - (n._remoteTick || 0) >= REMOTE_NOISE_HIT_EVERY) {
        n._remoteTick = nowSec;
        window.__noiseHits = (window.__noiseHits || 0) + 1;
        const acc = REMOTE_DRAIN_PER_SEC * REMOTE_NOISE_HIT_EVERY;
        window.__noiseSleepLost = (window.__noiseSleepLost || 0) + acc;
      }
      if (sleep <= 0) { end(false); return; }
    }
    window.__remoteActive = anyOn;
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
      decoyHooked: window.__decoyHooked || 0,
      frogEaten: window.__frogEaten || 0, frogHooked: window.__frogHooked || 0, frogTamed: window.__frogTamed === true,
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
    const lines = goals.map((g, i) => (met[i] ? '✓ ' : '○ ') + g.label.replace('不超过', ' ≤ ')).join('\n');
    const title = '守夜目标　' + met.filter(Boolean).length + '/' + goals.length;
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
    9:'一大群蚊子正往棚里飞！',10:'夜里的河边，黑黢黢一片。',11:'豆豆说，老巷的蚊子正围着一点光打转。',12:'录音棚开灯了，跟着节拍拍。',
    13:'两个声道，两个方向。',14:'听好连拍，别漏了下一只。',15:'听到长音，记得按住。',16:'最后一曲，守到天亮！',
    17:'沙发上方，好像有两道影子。',18:'客厅的玩偶别钩，会拉响。',19:'夜半又回来了，暗处更多家伙。',20:'新入手捕蚊钩，先练练手。',
    21:'青蛙抢蚊子吃，钩它几次驯服。'
  };
  // 按内部 ID 查图，接单顺序仍由 ORDER_CHAIN 决定。4 号是停用关。
  const nightArt=[null,
    'assets/art/ui/home/night-1.webp',
    'assets/art/ui/home/night-2.webp',
    'assets/art/ui/pass05/night-3.webp',
    'assets/art/ui/home/night-4.webp',
    'assets/art/ui/home/night-5.webp',
    'assets/art/ui/home/night-6.webp',
    'assets/art/ui/home/night-7.webp',
    'assets/art/ui/home/night-8.webp',
    'assets/art/ui/home/night-9.webp',
    'assets/art/ui/pass05/night-10.webp',
    'assets/art/ui/home/night-11.webp',
    'assets/art/ui/pass06/studio.webp',
    'assets/art/ui/home/night-13.webp',
    'assets/art/ui/home/night-14.webp',
    'assets/art/ui/home/night-15.webp',
    'assets/art/ui/home/night-16.webp',
    'assets/art/ui/pass05/night-17.webp',
    'assets/art/ui/pass05/night-18.webp',
    'assets/art/ui/pass05/night-19.webp',
    'assets/art/ui/pass05/night-20.webp',
    'assets/art/ui/pass05/night-21.webp'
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
    3:['慢慢转摇杆，对准了再出钩。','钩住炸弹蚊后按住不放，等青环走满！','收线有点慢，先挑最危险的。'],
    4:['听，床头有吊钟蚊！','铃声传开前，快出钩打断它。','钩住后连按「钩」，稳住再收线！'],
    5:['邻居刚下班，别吵醒他喵。','小熊、兔子和小鸭都拍不得！','沙发旁的遥控器也会响哦。'],
    6:['90 秒内找出 14 只蚊子！','点准星键放大，注意剩余电量。','哪里有折射，就把准星停在哪儿。','看到红环声纹，先拦住花蚊！','停电了，怎么还有一点光呢？'],
    7:['捏稳吊钟蚊，别让铃响！','小心桌上的马灯。','碰倒了不扣睡眠，但要赔钱喵。'],
    8:['水花冒出来了，先瞄准虚线。','等鱼跃出水面，再对准鱼身出钩！','拖回跳鱼有额外报酬。','马灯和水瓶碰倒了都要赔哦。'],
    9:['一钩抓不完，分几次清掉蚊群。','木棚有两处窄缝，正对缝口出钩。','别让吊钟蚊响起来！','当心马灯、水瓶和收音机。'],
    10:['河畔射击夜：100 秒清光暗处蚊群！','点准星键开镜看清再点射。','群聚小蚊整群俯冲时连射！','打空会惊飞附近的蚊子。'],
    11:['没有时限，慢慢来喵。','豆豆说，那点光跟星星一样。','开镜时别急着挪开，仔细瞧一眼。','等炸弹蚊远离孩子，再引爆照明。'],
    12:['盯住盒口，目标圈亮了就按「拍」。','单蚊拍一下，装甲蚊拍两下！','群聚蚊一拍连拍四下「哒哒哒哒」。','末段小心分裂蚊，一拍打中会裂成两只。'],
    13:['两台盒子轮流亮，推摇杆切到亮的那台！','分裂蚊先拍一下，趁它飞过去时把摇杆推过去。','到位后，再跟拍两下！'],
    14:['连线蚊排成一列，准备好喵！','沿着连线，跟节奏连拍四下。','四台盒子轮着亮，推摇杆选到亮起的那台。'],
    15:['看到引信，按住「拍」两拍！','青色环走满一圈再松手。','松得太早，会扣睡眠哦。','分裂蚊先一后二，连线蚊拍四下。'],
    16:['最后一首，跟着原曲的鼓点走！','四轨齐鸣时推摇杆切到亮起的那台。','装甲拍两下，群聚拍三下。','分裂先一后二，连线拍四下。','看到引信就按住，等青环走满！'],
    17:['分裂蚊拍碎了会一分为二！','等小蚊飞散再一个个收。','花蚊也来凑热闹，别急着连拍。'],
    18:['摇杆慢慢转，对准了再出钩。','小熊、兔子钩回来会响，别碰！','炸弹蚊按住「钩」原地拆，青环走满再松。'],
    19:['110 秒，暗处的家伙更多了！','先开镜扫一圈定位，再点射。','装甲蚊要补一枪；极小蚊开镜才看得见。','炸弹蚊的光会把附近蚊子吸过来。'],
    20:['买了捕蚊钩，先练手感喵。','摇杆慢调角度，按「钩」抓回。','收线偏慢，看准再出钩。','装甲蚊像重物，拖得特别慢。'],
    21:['青蛙会伸舌抢走飞着的蚊子，害你少赚钱！','钩水桩上蹲着的青蛙，前两次它挣脱后会跳走。','第三次钩住后，趁它摆到中间按「钩」拽稳几次，才驯服青蛙。','吊钟蚊抢在铃响前钩中，跳鱼看水花提前对准。']
  };
  const residents=[
    ['孩子',26,72,'抱着旧兔子入睡，床头总留一盏小夜灯。','翻身后，先看清露在被子外的小腿。'],
    ['加班族',64,74,'明早有场早会，今晚想多睡一会儿。','遥控器和玩偶会发声，落手要避开。'],
    ['老钓客',16,42,'钓竿还在水边，人已经靠着椅子打盹。','钩鱼时留意马灯和水瓶。'],
    ['音乐人',78,36,'录音棚的灯还亮着，窗外已经升起月亮。','看准收缩环，跟着鼓点落拍。']
  ];
  // 旧画像的姓名与年龄仅作档案文案，不改变关卡规则。老钓客尚未登记。
  const profiles=[
    ['林豆豆','8 岁','小夜灯、旧兔子玩偶','浅眠，常翻身踢被子','老巷住户 · 孩子'],
    ['许知夏','26 岁','加班后在沙发上小憩','刚入睡，容易被杂音惊醒','广告策划 · 加班族'],
    ['老钓客','年龄未登记','点马灯，守着钓竿夜钓','靠椅打盹，怕铃声打扰','河边老钓客 · 姓名未登记'],
    ['唐节拍','31 岁','戴耳机，听节拍器入睡','随节拍入睡，怕节奏中断','驻唱歌手']
  ];
  const species={
    decoy:['伪装蚊','assets/art/mosquitoes/house/house_big.webp','停在陈设上的假蚊，打错会惊动客户。','贴在陈设上不动，镜中有缝线和纽扣眼。'],
    tiny:['极细小蚊','assets/art/mosquitoes/house/house_big.webp','裸眼只能看见一个小点。','点准星开镜，确认轮廓再开火。'],
    house:['家蚊','assets/art/mosquitoes/house/house_big.webp','飞得慢，路线比较直。','等它进入出手范围，再对准落点。'],
    flower:['花蚊','assets/art/mosquitoes/flower/flower_big.webp','飞得快，喜欢左右变向。','等它短暂停住，别追着尾巴拍。'],
    armor:['装甲蚊','assets/art/mosquitoes/armor/armor_big.webp','厚甲能挡住第一次拍击。','先破甲，再补一下。节拍关听二连拍。'],
    bomb:['炸弹蚊','assets/art/mosquitoes/bomb/bomb_big.webp','被拍中时爆炸，会惊动附近的客户。','远离客户再引爆，捕蚊钩能安全拆弹。'],
    bell:['吊钟蚊','assets/art/ui/pass05/bell.webp','脚下悬着大铜铃，铃声会惊醒客户。','留意扩散的声波，及时出钩。'],
    cluster:['群聚蚊','assets/art/mosquitoes/house/house_big.webp','成群飞行，单只很小。','等它们聚拢再出手。节拍关按亮点数量连拍。'],
    split:['分裂蚊','assets/art/mosquitoes/split/split_big.webp','拍中后分裂，节拍关会换位。','手拍时追小蚊，节拍关换位再拍两下。']
  };
  const bugKey=t=>({0:'house',1:'flower',2:'armor',3:'bomb',4:'split',12:'decoy',13:'tiny',5:'bell',6:'cluster',8:'shadow',11:'flower',single:'house'})[t]||t;
  function nightBugs(n){
    const waves=levelOf(n).beatData?.waves||buildPlan(n);
    const lv=levelOf(n);
    const types=waves.flatMap(w=>w.phrases?w.phrases.map(p=>p.t):w.seq?.length?w.seq:w.mix.map(m=>m[0]));
    if(lv.decoySpots?.length)types.push(12);
    return [...new Set(types.map(bugKey).filter(k=>species[k]))];
  }
  const seen=new Set(),fresh=new Set();
  function fieldHint(text){
    say('猫老师　'+text,true);
  }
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
    if(!window.__beatMode && k!=='house'){
      const tip=k==='bell' && window.__currentTool==='hand'?'捏住吊钟蚊，等它安静下来。':species[k][3];
      if(k==='decoy') fieldHint(window.__hookMode?'贴着家具一动不动的，别钩。':'点准星开镜，有缝线的别打。');
      else fieldHint(tip);
    }
    try{window.gameSave.setItem('atlas.v1',JSON.stringify([...seen]))}catch{}
  };
  const known=k=>testAll||seen.has(k);
  const met=c=>c.nights.some(n=>!progressLocked(n));
  function portrait(c){
    const [name,x,y]=residents[COMMISSIONS.indexOf(c)];
    return `<i class="profile-face ${met(c)?'':'unknown'}" style="background-image:url(${IMG[c.bgKey]});background-position:${x}% ${y}%"></i>`;
  }
  const specimen=k=>`<i class="specimen ${k} ${known(k)?'':'unknown'}"><img alt="" src="${k==='decoy'?fieldArt.specimenImage(ART_IMAGES.mosquito,species[k][1]):species[k][1]}"></i>`;
  function tabs(page){
    const marks=['assets/art/ui/book/map.png','assets/art/ui/pass05/bedroom-win.webp','assets/art/ui/book/bug-stamp.webp'];
    return '<div class="archive-tabs">'+['关卡地图','客户档案','蚊种图鉴'].map((v,i)=>`<button data-library="${i}" aria-pressed="${page===i}"><img src="${marks[i]}" alt="">${v}</button>`).join('')+'</div>';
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
      const profile=people&&unlocked?profiles[COMMISSIONS.indexOf(c)]:null;
      const identity=profile?`<strong>${profile[0]} <small>${profile[1]}</small></strong>${art(key)}
        <dl class="resident-notes"><dt>身份</dt><dd>${profile[4]}</dd>
        <dt>偏好</dt><dd>${profile[2]}</dd><dt>睡眠</dt><dd>${profile[3]}</dd></dl>`:`<strong>${label(key)}</strong>${art(key)}`;
      modal.innerHTML=`<div class="map-spread archive-book" role="dialog" aria-modal="true" aria-label="${people?'客户档案':'蚊种图鉴'}">
        ${tabs(page)}<button class="dh-brief-back">‹ 返回</button>
        <div class="archive-left">${identity}
        <div class="archive-list">${keys.map(k=>`<button data-record="${k}" aria-label="${label(k)}" aria-pressed="${key===k}">${art(k)}</button>`).join('')}</div></div>
        <div class="archive-right ${people?'resident-page':''}">${unlocked?`<strong>${people?c.name:'辨认与应对'}</strong><p>${notes[0]}</p><p>${notes[1]}</p>
        ${people?`<b>历史委托 · 已守 ${nights.filter(n=>getProg(n).clears).length}/${nights.length} 夜</b>
        <div class="archive-history">${nights.map(n=>`<button data-visit="${n}" ${progressLocked(n)?'disabled':''}><img src="${nightArt[n]}" alt="">${levelOf(n).title}<small>${progressLocked(n)?'未解锁':getProg(n).clears?getProg(n).stars+' ★':'可接单'}</small></button>`).join('')||'暂无开放关卡'}</div>`:
        `<b>出没关卡</b><div class="sightings">${nights.map(n=>`<figure><img src="${nightArt[n]}" alt=""><figcaption>${levelOf(n).title}</figcaption></figure>`).join('')||'尚无记录'}</div>`}`:`<strong>待收录</strong><p>${people?'解锁对应场景后，客户会出现在这里。':'守夜时遇见这种蚊子，就能点亮它的图鉴。'}</p>`}</div>
        <div class="map-binding"></div></div>`;
      modal.querySelector('.dh-brief-back').onclick=close;
      modal.querySelectorAll('[data-record]').forEach(b=>b.onclick=()=>draw(page,b.dataset.record));
      modal.querySelectorAll('[data-library]').forEach(b=>b.onclick=()=>{
        const next=+b.dataset.library;
        if(next)draw(next);
        else{
          close();
          if(!host.classList.contains('night-map'))showHome(null,true);
        }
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
      ${tabs(0)}
      <div class="map-head"><button class="dh-brief-back">‹ 委托簿</button><strong>${scene.name}</strong><button data-profile aria-label="客户档案">${portrait(scene)}</button><span>已守 ${nights.filter(n=>getProg(n).clears).length} / ${nights.length} 夜</span></div>
      <div class="map-field" style="--print:url(&quot;${new URL(IMG[scene.bgKey],location.href).href}&quot;)">
        <svg viewBox="0 0 790 355" aria-hidden="true"><path transform="translate(0 -27)" d="${trail}" fill="none" stroke="#ffda82" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 8"/></svg>
        ${stops}
      </div><div class="map-binding"></div><footer role="status">选择夜晚，查看玩法和目标</footer>
    </div>`;
    root.append(veil);
    bindArchive(veil,scene);
    veil.querySelectorAll('[data-library]').forEach(btn=>btn.onclick=()=>{
      const tab=Number(btn.dataset.library);
      if(tab===1)library(veil,1,scene.id);
      if(tab===2)library(veil,2,nights.flatMap(nightBugs).find(known));
    });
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
    window.stopOfficeRing?.();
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
      const lines=agentHints[no]||[levelOf(no).intro];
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
      const mark=/错拍|漏拍/.test(label)?'timing':/连击/.test(label)?'tone':/完美/.test(label)?'star':null;
      if(mark)return `<img class="stamp" alt="" src="${skillArt[mark]}">`;
      return stamp(/被咬|叮咬/.test(label)?'bite':/误伤|赔偿|易碎/.test(label)?'patch':
        /睡眠/.test(label)?'sleep':/守夜/.test(label)?'moon':/噪音|铃声/.test(label)?'bell':
        /拍|连击|节奏/.test(label)?'music':/碎片|旧物|收集/.test(label)?'lens':
        /击杀|蚊/.test(label)?'bug':'warn');
    }
    function display(no){
      const lv=levelOf(no), comm=commissionOf(lv.no), p=getProg(lv.no);
      const u=levelUnlock(lv.no), tool=TOOLS[lv.defaultTool];
      const needPurchase = u.ok && !testAll && !toolOwned(lv.defaultTool);
      const scene=IMG[lv.bgKey]||IMG[comm.bgKey];
      const tips = {
        1:['摇杆移手，按「拍」打蚊子','红环预警吸血，避开孩子的皮肤'],
        2:['装甲蚊要连拍两下','炸弹蚊远离孩子后再拍'],
        3:['摇杆瞄准，按「钩」抓回','钩住炸弹蚊，按住等青环走满'],
        4:['铃声扩散前钩住吊钟蚊','连按「钩」拉满进度，稳住收线'],
        5:['摇杆移手，按「拍」清蚊','避开玩偶和遥控器，以免吵醒客人'],
        17:['分裂蚊一拍裂成两只更快的小蚊','等它们飞散再逐个拍，别碰玩偶和遥控器'],
        6:['点准星开镜，再点一次关闭','镜里有微光时，多看一会儿'],
        7:['按住手指捏稳吊钟蚊','别让铃声吵醒钓客'],
        8:['瞄准虚线，鱼出水后出钩','钩鱼有奖金，碰倒易碎品要赔钱'],
        9:['芦苇在晃，瞄准露出的翅膀出钩','看清窄缝出口，避开易碎品'],
        10:['开镜找蚊，瞄准再射击','避开马灯和水瓶再射击'],
        11:['用夜视蚊枪守着熟睡的豆豆','看见反光，稳住镜头瞧一瞧'],
        12:['收缩环落到目标圈时按「拍」','单蚊一拍、装甲两下、群聚四下；末段小心分裂蚊'],
        13:['推摇杆切到亮起的盒子按「拍」','分裂蚊先拍一下，推到对面再拍两下'],
        14:['四台轮着亮，推摇杆选到亮的那台','连线蚊排成一列，按节奏连拍四下'],
        15:['引信蚊出现时，按住「拍」两拍','等青色蓄力环走满再松手'],
        16:['推摇杆选到亮起的装置再落拍','看清蚊型，分辨单拍、连拍和长按'],
        20:['摇杆瞄准蚊子，按「钩」出爪','钩住后稳住，把蚊子拉回来'],
        18:['贴在陈设上不动的是玩具，别钩','杂物会拖慢收线，玩偶拉响会扣睡眠'],
        21:['青蛙会抢走你钩中的蚊子','连续钩中三次，把它驯服'],
        19:['点准星开镜，有缝线的是玩具','极细小蚊开镜才看得清']
      }[no] || ['先看清蚊型，再决定怎么出手','红环预警出现就快打断它'];
      const pages={
        goals:'<div class="targets">'+lv.goals.map(g=>`<div>${goalArt(g.label)}<span>${g.label}</span>${icon('star')}</div>`).join('')+'</div>',
        info:'<div class="job-scroll">'+tips.map((text,i)=>`<div class="book-tip">${i?stamp('warn'):badge(lv.defaultTool)}<span>${text}</span></div>`).join('')+'</div>'
      };
      veil.innerHTML=`<div class="job-sheet spread-job" role="dialog" aria-modal="true" aria-label="委托详情">
        <div class="book-leaf">
          <div class="job-head"><button class="dh-brief-back">‹ ${returnToMap?'地图':fromHome?'事务所':'返回'}</button><strong>${lv.title}</strong><span>${jobNumber(lv.no)}/${ORDER_CHAIN.length}</span></div>
          <div class="book-photo"><img alt="${comm.name} 第${lv.night}夜" src="${scene}">
            ${(lv.no===5||lv.no===17)?'<i class="shelf-risk">玩偶</i><i class="remote-risk">遥控器</i>':''}
            <small>${lv.metaL}</small>
            <div class="archive-links"><button data-profile aria-label="客户档案">${portrait(comm)}</button>${nightBugs(no).map(k=>`<button data-bug="${k}" aria-label="${known(k)?species[k][0]:'未发现'}">${specimen(k)}</button>`).join('')}</div>
          </div>
          <div class="book-content">${pages.info}</div><div class="goal-page"><strong>守夜目标</strong>${pages.goals}</div>
        <div class="job-actions"><div class="job-tool">${badge(lv.defaultTool)}<div>${tool.name}<small>${toolOwned(lv.defaultTool)?toolBuildText(lv.defaultTool):testAll?'测试借用':needPurchase?'未购入 · '+SKILL_TREE[lv.defaultTool].purchase+' 资金':'未购入'}</small></div></div>
        <button class="dh-brief-go seal" ${u.ok?"":"disabled"}><i aria-hidden="true" data-tool="${lv.defaultTool}">${stamp("bug")}${badge(lv.defaultTool)}</i>${!u.ok?"未解锁":needPurchase?"去购买":p.clears?"再守一夜":"出发"}</button></div>
        ${u.ok?"":'<div class="job-lock" tabindex="0">'+u.reqText+'</div>'}
        </div>
        <div class="book-rings" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      </div>`;
      {
        const agent=document.createElement('div');
        agent.className='office-cat brief-agent';
        agent.innerHTML='<button type="button" class="art-cut pet-cat" aria-label="摸摸小猫"></button><span class="agent-line"></span>';
        veil.appendChild(agent);
        showHints(no);
      }
      if(lv.treasures?.some(h=>h.relic)||lv.no===ROOFTOP){
        const tag=document.createElement('span');tag.className='vinyl-tag';
        tag.textContent=relicAll()?'唱片已拼好 3/3':'唱片碎片 '+relicCount()+'/3';
        veil.querySelector('.book-photo').append(tag);
      }
      bindArchive(veil,comm);
      veil.querySelector('.dh-brief-back').onclick=close;
      veil.querySelector('.dh-brief-go').onclick=()=>{
        if (!u.ok) return;
        stopHints();
        if (needPurchase) {
          openToolPanel = lv.defaultTool;
          branchIndex = 0;
          showHome(null, 'tools', lv.no);
        } else startLevel(lv.no);
      };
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
    const note=owned?'升级 '+toolLv(key)+' / '+skillTotal(key):'购入 '+toolPrice(SKILL_TREE[key].purchase);
    return `<button class="ws-btn ${key} ${owned?'open':''}" data-tool="${key}">
      <i><img alt="" src="${shelfArt[key]}"></i><b>${T.name}</b><small>${note}</small></button>`;
  }
  // Pictograms: motion, spread, protection, impact; swivel, reel, cluster, reach;
  // aim, night sight, crosshair, quiet; beat window, rest, hold, sound income.
  const skillArt={
    move: 'assets/art/ui/field/move.webp',
    range: 'assets/art/ui/field/range.webp',
    acc: 'assets/art/ui/field/acc.webp',
    shock: 'assets/art/ui/field/shock.webp',
    aim: 'assets/art/ui/field/aim.webp',
    reel: 'assets/art/ui/field/reel.webp',
    grab: 'assets/art/ui/field/grab.webp',
    magnet: 'assets/art/ui/field/magnet.webp',
    vision: 'assets/art/ui/field/vision.webp',
    hit: 'assets/art/ui/field/hit.webp',
    scare: 'assets/art/ui/field/scare.webp',
    timing: 'assets/art/ui/field/timing.webp',
    calm: 'assets/art/ui/field/calm.webp',
    hold: 'assets/art/ui/field/hold.webp',
    tone: 'assets/art/ui/field/tone.webp',
    star: 'assets/art/ui/field/star.webp',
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
        <img class="skill-glyph" src="${skillArt[b.id]}" alt=""><span>${b.short}<small>${!owned?"未购入":n===3?"已满级":n?"已改装":"未改装"}</small><span class="grade" aria-label="${n}级">${b.levels.map((_,j)=>j<n?"<b></b>":"<i></i>").join("")}</span></span></button>`;
    }).join('');
    const price=owned?next?.cost:def.purchase;
    const shortfall = price - fundNow();
    const action = owned && !next ? '已达最高级' : (owned?'升级 ':'购入 ')+toolPrice(price);
    const paymentHint = shortfall > 0 ? '还差 '+shortfall+' 资金'
      : key==='beat' && !owned && !relicAll() ? '集齐三片开启天台' : !owned ? '购入后可改装'
      : next ? '下一阶 · '+(count+1)+'/3' : '此项已满级';
    return `<div class="dh-veil sk-veil"><div class="bench" role="dialog" aria-modal="true" aria-label="工具改装">
      <div class="felt"><div class="bench-top"><strong>${T.name}</strong><button class="sk-close">↶ 返回工具间</button><small>${owned?'已升级 '+toolLv(key)+' / '+skillTotal(key):'未购入'}</small></div>
      <div class="bench-how">${T.how}</div>
      ${key==="hand"?palmPreview():`<div class="preview-action demo-${key}" aria-hidden="true"><img class="demo-bug" alt="" src="assets/art/ui/book/bug-stamp.webp"><img class="display-tool" alt="" src="${shelfArt[key]}"><i></i></div>`}
      </div>
      <div class="repair"><div class="bench-top"><strong>${br.short}</strong></div>

      <div class="skill-copy">${br.desc}</div>
      <ol>${br.levels.map((n,i)=>`<li class="${i<count?'lit':i===count?'upcoming':''}"><i>${i<count?'✓':''}</i>${n.text}</li>`).join('')}</ol>
      <div class="bench-top bench-pay"><small>${paymentHint}</small><button class="sk-node next seal" data-tool="${key}" data-branch="${br.id}" ${!price||shortfall>0?'disabled':''}>${action}</button></div>
      </div><div class="bench-rack" aria-label="当前工具的改装路线">${diagram}</div></div></div>`;
  }

  let selectedComm = '';
  let openToolPanel = null;
  const toolTip='点工具看改装，选技能再升级！';
  // 唱片卡只在取得新进展的结算弹出。已有存档可在事务所随时重看。
  function showRecordStory(fromResult = false) {
    if (document.querySelector('.record-story')) return;
    const {count, ready, clue, rumor, equipment} = recordJourney();
    const action = ready ? '查看委托' : '翻开委托簿';
    const title = ready ? '天台来的电话' : '散落的唱片';
    const text = ready ? '“原来是你找回了我的唱片！可唱针一落，蚊子也跟着鼓点飞进来了。今晚，能来天台帮帮我吗？”'
      : recordStory[count];
    const dlg = document.createElement('dialog');
    dlg.className = 'record-story';
    dlg.setAttribute('aria-labelledby','record-title');
    dlg.innerHTML = `<div class="record-layout">
      <div class="record-cover" aria-hidden="true">
        <img class="record-scene" src="${nightArt[ROOFTOP]}" alt="">
        <div class="record-platter ${ready?'assembled':''}" style="--filled:${count*120}deg"></div>
        <img class="record-prop" src="${ready?'assets/art/ui/home/phone.webp':'assets/art/ui/pass08/cat.webp'}" alt="">
        <span>唱片碎片　${count} / 3</span>
      </div>
      <div class="record-letter">
        <div class="record-by">${ready?'天台录音棚　·　音乐人':'事务所　·　小猫捎话'}</div>
        <h2 id="record-title">${title}</h2><p>${text}</p>
        <div class="record-hint"><strong>${clue}</strong>${ready?equipment:rumor}</div>
        <div class="record-actions">
          <button type="button" data-dismiss>${fromResult?'查看结算':'收起'}</button>
          <button type="button" data-visit>${action}</button>
        </div>
      </div></div>`;
    window.stopOfficeRing?.();
    window.homeSound?.(ready?'answer':'page');
    document.body.append(dlg);
    dlg.onclose = () => dlg.remove();
    dlg.querySelector('[data-dismiss]').onclick = () => dlg.close();
    dlg.querySelector('[data-visit]').onclick = () => {
      dlg.close();
      if (fromResult) document.getElementById('rsHome').click();
      if (ready) openBrief(ROOFTOP);
      else overlay.querySelector('.roof-book').click();
    };
    dlg.showModal();
  }

  window.__showRecordStory = showRecordStory;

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
    const journey = recordJourney();
    if (journey.introduced) {
      const record = document.createElement('button');
      record.type = 'button';
      record.className = 'record-link';
      const caption = journey.ready ? (getProg(ROOFTOP).clears?'天台唱片':'天台来电')
        : '唱片线索';
      record.innerHTML = `<i aria-hidden="true"></i><span>${caption}</span><b>${journey.count}/3</b>`;
      record.setAttribute('aria-haspopup','dialog');
      record.onclick = () => showRecordStory();
      home.append(record);
    }
    const newsLink=home.querySelector('.news-slip');
    newsLink.setAttribute('role','button');
    newsLink.tabIndex=0;
    newsLink.setAttribute('aria-label','展开小城晚报');
    newsLink.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();newsLink.click()}
    };
    newsLink.onclick=()=>{
      if(root.querySelector('.dh-veil'))return;
      root.scrollTop=0;
      const veil=document.createElement('div');
      veil.className='dh-veil call-veil news-veil';
      const done=nights.filter(n=>getProg(n).clears).length;
      const lv=progressLocked(current.no)?task||levelOf(1):current;
      const caption=commissionOf(lv.no).name;
      const item=nightBugs(lv.no).find(k=>known(k)&&k!=='house')||nightBugs(lv.no).find(known);
      const column=recordJourney().ready?'天台的唱针又落下了。街坊说，今夜连路灯都在打拍子。':
        done>=7?'河边钓客挂起了马灯。听说水里那条大鱼，专挑人打盹的时候上钩。':
        done>=2?'隔壁的电视关了，沙发上还有一点响动。遥控器又被谁压住了？':
        '老巷的小夜灯亮了。居民托人带话，经过窗前请把脚步放轻。';
      veil.innerHTML=`<div class="night-paper" role="dialog" aria-modal="true" aria-label="小城晚报">
        <div class="edition-line"><span>夜班特刊　第 ${String(done+1).padStart(2,'0')} 期</span><strong>小城晚报</strong><button class="dh-brief-back">收起 ×</button></div>
        <div class="edition-grid"><article><img alt="" src="${IMG[lv.bgKey]}"><b>今夜头条　${caption}</b><p>${callNotes[lv.no]||lv.title}</p>
        <b>街坊短讯</b><p>${column}</p></article><article>
        <b>蚊情预报</b><p>${item?species[item][0]+'　'+species[item][2]+species[item][3]:'暂未收录本区蚊种，守夜时留意红圈。'}</p>
        <b>事务所公告</b><p>已守 ${done} / ${nights.length} 夜　声望 ${repNow()}</p>
        <div class="record-press"><i style="--turn:${relicCount()*120}deg"></i><div>唱片碎片　${relicCount()} / 3<br>${recordJourney().clue}</div></div>
        </article></div></div>`;
      const close=()=>{veil.remove();newsLink.focus({preventScroll:true})};
      veil.querySelector('button').onclick=close;
      veil.onclick=e=>{if(e.target===veil)close()};
      root.append(veil);focusDialog(veil);
    };
    function renderNight() {
      const lv = current, client = commissionOf(lv.no), index = nights.indexOf(lv.no);
      const first = Math.max(0, Math.min(index - 2, nights.length - 5));
      const [place,who] = client.client.split(' · ');
      const card = home.querySelector('.night-card');
      const strip = home.querySelector('.night-strip');
      const allowed = levelUnlock(lv.no).ok;
      const needsTool = !testAll && allowed && !toolOwned(lv.defaultTool);
      const label = !allowed ? '查看解锁条件' : needsTool ? '查看委托' : '向右滑动接听';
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
        // Chrome 会把自定义属性里的相对 url() 按 ui/art.css 目录解析，这里先转成绝对地址
        const sceneUrl = new URL(nightArt[no], location.href).href;
        return `<button data-night="${no}" aria-label="第${jobNumber(no)}关 ${item.title}${locked?' 未解锁':''}" aria-pressed="${no===lv.no}" class="${locked?'dim':''}" style="--scene:url(&quot;${sceneUrl}&quot;)">${locked?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></svg>':''}<span>${item.title}</span></button>`;
      }).join('');
      const front=card.querySelector('.paper-front');
      const motion=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      function choose(no,dir=Math.sign(nights.indexOf(no)-index)){
        if(no==null || no===current.no)return;
        const old=front.style.transform || 'none';
        window.homeSound?.("card");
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
      const accept=()=>{window.homeSound?.('answer');openBrief(lv.no)};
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
    guide.innerHTML = '<button type="button" class="art-cut pet-cat" aria-label="摸摸小猫"></button><span class="agent-line"></span>';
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
      guide.querySelector('span').textContent=page==='tools'?toolTip:tip;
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
  function showHome(selectComm, desk = false, purchaseFor = null) {
    if (!desk && !selectComm) { selectedComm = ""; openToolPanel = null; }
    running = false; paused = false;
    clearBattleHint();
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
        ${testAll?`<select aria-label="全关卡直达"><option value="">${ORDER_CHAIN.length} 关直达</option>${ORDER_CHAIN.map((no,i)=>`<option value="${no}">${i+1} · ${commissionOf(no).name} · ${levelOf(no).title}</option>`).join('')}</select>`:''}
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
    if (!desk && !selectComm) {root.classList.add('outside');window.homeSound?.('incoming')}
    else if (desk === 'tools') {
      root.classList.add('tool-focus');
      root.querySelector('.book-agent span').textContent=toolTip;
    }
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
        showHome(null,'tools',purchaseFor);
        overlay.querySelector('.branch[aria-pressed="true"]')?.focus({preventScroll:true});
      };
    });
    const pay=root.querySelector('.sk-node.next');
    if(pay) pay.onclick=()=>{
      if (!pay.isConnected || pay.disabled) return;
      const key=pay.dataset.tool;
      if(toolOwned(key)) learnSkill(key,pay.dataset.branch);
      else if (buyTool(key) && purchaseFor && levelOf(purchaseFor).defaultTool === key) {
        showHome();
        openBrief(purchaseFor);
        return;
      }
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
      focusDialog(skVeil);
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
    recordCountAtStart = relicCount();
    const order = p.clears + 1;
    const isHook = toolKey === 'hook';
    const isGun = toolKey === 'gun';
    const isBeat = toolKey === 'beat';
    const comm = commissionOf(lv.no);
    window.__homeShowing = false;
    fresh.clear();
    clearBattleHint();
    main.classList.remove('enter-night');void main.offsetWidth;main.classList.add('enter-night');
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
    // Leave the rabbit and its opening warning unobscured by the player's hand.
    if (toolKey === 'hand' && lv.noises?.length) { hand.x = 530; hand.y = 291; }
    if (typeof say === 'function') say(lv.title + ' · ' + TOOLS[toolKey].name);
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
    if (window.__settled) return;
    _end(win);
    const lvNo = window.__currentLevel || window.__currentChapter || 1;
    const toolKey = window.__currentTool || 'hand';
    clearBattleHint();
    const first=win && window.__lastStars>0 && !commissionOf(lvNo).nights.some(n=>getProg(n).clears);
    const panel=document.querySelector('body > .result2');
    if(panel && (first||fresh.size)){
      const note=document.createElement('div');
      note.className='archive-toast';
      note.setAttribute('role','status');
      note.textContent=[first?'客户档案已更新':'',fresh.size?'图鉴新收录 · '+[...fresh].map(k=>species[k][0]).join('、'):''].filter(Boolean).join('　');
      panel.querySelector('.res-topbar').insertBefore(note,panel.querySelector('.res-res'));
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
    if (panel && recordJourney().arrived) showRecordStory(true);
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
  // 关内统一使用小屋返回事务所
  const logoEl = header && header.querySelector('b');
  if (logoEl) {
    logoEl.title = '回事务所';
    logoEl.setAttribute('role','button');
    logoEl.setAttribute('aria-label','回事务所');
    logoEl.tabIndex=0;
    logoEl.textContent='回事务所';
    logoEl.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();logoEl.click()}
    };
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
  // 选关预览页直达：?level=N（配合 ?test 全开），仅用于关卡设计快速切换
  try {
    const _lvp = parseInt(new URLSearchParams(location.search).get('level'), 10);
    if (_lvp && levelOf(_lvp)) {
      setTimeout(function () { try { startLevel(_lvp); } catch (e) {} }, 60);
    }
  } catch (e) {}
})();
