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
  const HOOK_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4v15" stroke="#ffe6ab" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M9 13c0 8 3.4 12 7 13 3.6-1 7-5 7-13" stroke="#ffe6ab" stroke-width="3.2" stroke-linecap="round" fill="none"/><circle cx="16" cy="4.5" r="2.6" fill="#ffe6ab"/></svg>';
  const GUN_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" fill="none" stroke="#ffe6ab" stroke-width="2.4"/><circle cx="16" cy="16" r="2.2" fill="#ffe6ab"/><path d="M16 3v6M16 23v6M3 16h6M23 16h6" stroke="#ffe6ab" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const BEAT_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="7" y="9" width="18" height="16" rx="4" fill="none" stroke="#ffe6ab" stroke-width="2.4"/><circle cx="12.5" cy="17" r="2.2" fill="#ffe6ab"/><circle cx="19.5" cy="17" r="2.2" fill="#ffe6ab"/><path d="M15 19v-8l6-1.6v4.2" fill="none" stroke="#ffe6ab" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 4l1.4 3.1L20.5 8.5l-3.1 1.4L16 13l-1.4-3.1L11.5 8.5l3.1-1.4z" fill="#ffe6ab"/></svg>';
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
      client: '新委托人 · 河边老钓客',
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
      client: '新委托人 · 河边老钓客',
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
      client: '新委托人 · 河边老钓客',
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
      client: '新委托人 · 河边老钓客',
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
      client: '新委托人 · 音乐人',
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
      client: '新委托人 · 音乐人',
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
      client: '新委托人 · 音乐人',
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
      client: '新委托人 · 音乐人',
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
      client: '新委托人 · 音乐人',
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
      client: '新委托人 · 河边老钓客',
      name: '河边钓鱼棚',
      title: '河边老钓客的守夜委托',
      bgKey: 'river',
      desc: '新委托人、新场景的高阶委托，共四夜、逐步加料：第 1 夜只引入家蚊、少量吊钟蚊和一盏易碎马灯；第 2 夜加入跳鱼与水盆；第 3 夜再加入群聚小蚊、窄缝与收音机；第 4 夜改用手拍收尾，清掉剩余花蚊和群聚小蚊。易碎品碰倒不扣睡眠，但结算时要赔钱。',
      nights: [7, 8, 9, 10],
    },
    {
      id: 'music',
      sceneId: 'music',
      client: '新委托人 · 音乐人',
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
  try { progress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {}; } catch (e) { progress = {}; }
  if (!progress || typeof progress !== 'object') progress = {};
  const saveProgress = () => { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (e) {} };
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
  function fundNow() { try { return parseInt(localStorage.getItem('mosq.coins') || '0', 10) || 0; } catch (e) { return 0; } }
  function repNow() { try { return parseInt(localStorage.getItem('mosq.rep') || '0', 10) || 0; } catch (e) { return 0; } }
  function writeNum(key, v) { try { localStorage.setItem(key, String(v)); } catch (e) {} }

  // ---------- 工具持有 / 技能树进度 ----------
  const TOOLS_KEY = 'mosq.demo3.tools';
  const toolState = { owned: ['hand'], lv: { hand: 0, hook: 0, gun: 0, beat: 0 }, skills: { hand: {}, hook: {}, gun: {}, beat: {} } };
  // 停电夜与回访夜三件旧镜零件：跨局永久保存，集齐拼成新工具「节拍诱蚊盒」
  const RELICS_KEY = 'mosq.demo3.relics';
  const RELIC_IDS = ['ring', 'key', 'lens'];
  const relicState = { ring: false, key: false, lens: false };
  try {
    const rawR = JSON.parse(localStorage.getItem(RELICS_KEY) || 'null');
    if (rawR && typeof rawR === 'object') RELIC_IDS.forEach((id) => { relicState[id] = !!rawR[id]; });
  } catch (e) {}
  function relicCount() { return RELIC_IDS.filter((id) => relicState[id]).length; }
  function relicAll() { return relicCount() === RELIC_IDS.length; }
  function saveRelics() { try { localStorage.setItem(RELICS_KEY, JSON.stringify(relicState)); } catch (e) {} }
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
  const TEST_KEY = 'mosq.demo3.testAll';
  let testAll = true;
  try { testAll = localStorage.getItem(TEST_KEY) !== '0'; } catch (e) { testAll = true; }
  function normSkills(key, raw) {
    const out = {};
    for (const br of SKILL_TREE[key].branches) {
      const n = Math.max(0, Math.min(br.levels.length, parseInt(raw && raw[br.id], 10) || 0));
      if (n > 0) out[br.id] = n;
    }
    return out;
  }
  try {
    const rawT = JSON.parse(localStorage.getItem(TOOLS_KEY) || 'null');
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
  const saveTools = () => { try { localStorage.setItem(TOOLS_KEY, JSON.stringify(toolState)); } catch (e) {} };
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
  const DEFAULT_SUB = '点委托人查看其全部委托单 ｜ 工具间可点亮手拍 / 捕蚊钩 / 夜视蚊枪 / 节拍诱蚊盒技能树';
  function setHomeNotice(msg, ms) {
    homeNotice = msg;
    if (homeNoticeTimer) clearTimeout(homeNoticeTimer);
    homeNoticeTimer = setTimeout(() => {
      homeNotice = '';
      const el = document.querySelector('#dhSub');
      if (el && window.__homeShowing) el.textContent = testAll ? TEST_SUB : DEFAULT_SUB;
      document.querySelectorAll('.sk-notice').forEach((n) => n.remove());
    }, ms || 3200);
  }
  function setTestAll(v) {
    testAll = !!v;
    try { localStorage.setItem(TEST_KEY, testAll ? '1' : '0'); } catch (e) {}
    refreshToolMods();
    showHome();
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
  function clientCardHtml(c) {
    const nights = c.nights.map(levelOf);
    const clearedCount = nights.filter((lv) => getProg(lv.no).clears > 0).length;
    const firstAvail = (() => {
      const u = levelUnlock(nights[0].no, { ignoreTest: true });
      return getProg(nights[0].no).clears > 0 || u.ok;
    })();
    const anyNew = testAll
      ? nights.some((lv) => getProg(lv.no).clears === 0)
      : nights.some((lv) => getProg(lv.no).clears === 0 && levelUnlock(lv.no).ok);
    let badge;
    if (clearedCount === 0 && !firstAvail && !testAll) badge = '<span class="dh-cbadge lock">未送达</span>';
    else if (clearedCount === 0 && c.id !== 'bedroom') badge = '<span class="dh-cbadge new">新委托人</span>';
    else if (clearedCount === 0) badge = '<span class="dh-cbadge new">初始委托</span>';
    else if (anyNew) badge = '<span class="dh-cbadge new">老客户 · 新委托</span>';
    else if (clearedCount === nights.length) badge = '<span class="dh-cbadge done">已全部完成</span>';
    else badge = '<span class="dh-cbadge wait">等待新委托</span>';
    const bg = IMG[c.bgKey] || '';
    const nightPills = nights.map((lv) => {
      const p = getProg(lv.no);
      const ok = testAll || levelUnlock(lv.no).ok;
      const cls = p.clears > 0 ? 'done' : ok ? 'ready' : 'locked';
      return '<span class="dcn-pill ' + cls + '">第' + lv.night + '夜 · ' + lv.title + '</span>';
    }).join('');
    const toolCls = c.id === 'bedroom' ? 'hand' : c.id === 'livingroom' ? 'gun' : c.id === 'music' ? 'beat' : 'hook';
    return '<button type="button" class="dh-client ' + toolCls + '" data-client="' + c.id + '">' +
      '<span class="dh-client-bg" style="background-image:url(' + bg + ')"></span>' +
      '<img class="dh-client-portrait" src="' + portraitFor(c) + '" alt="">' +
      '<span class="dh-client-info">' +
        '<em>' + c.client + ' · ' + c.name + '</em>' +
        '<strong>' + c.title + '</strong>' +
        '<span class="dh-client-nights">' + nightPills + '</span>' +
      '</span>' +
      '<span class="dh-client-side">' + badge + '<small>已守 ' + clearedCount + '/' + nights.length + ' 夜</small></span>' +
    '</button>';
  }
  function nightRowHtml(lv, comm) {
    const p = getProg(lv.no);
    const T = TOOLS[lv.defaultTool];
    const u = levelUnlock(lv.no);
    const owned = toolOwned(lv.defaultTool);
    const toolReady = owned || testAll;
    const done = p.clears > 0;
    const locked = !u.ok;
    const stateHtml = done
      ? '<span class="dh-oc-state done"><span class="dh-stars">' + starsHtml(p.stars) + '</span>已守 ' + p.clears + ' 次</span>'
      : locked
        ? '<span class="dh-oc-state lock">未解锁</span>'
        : '<span class="dh-oc-state ready">可接取</span>';
    const bg = IMG[comm.bgKey] || IMG[lv.bgKey] || '';
    return '<button type="button" class="dh-oc ' + (done ? 'done' : 'fresh') + (lv.defaultTool !== 'hand' ? ' ' + lv.defaultTool : '') + (locked ? ' locked' : '') + '" data-lv="' + lv.no + '" title="' + (locked ? u.reqText : '') + '">' +
      '<span class="dh-oc-thumb" style="background-image:url(' + bg + ')"><i>' + comm.name + '</i></span>' +
      '<span class="dh-oc-info">' +
        '<em>' + comm.client + ' · 第 ' + lv.night + ' 夜</em>' +
        '<strong>' + lv.title + '</strong>' +
        '<small><span class="dh-oc-tool' + (toolReady ? '' : ' off') + '">' + T.icon + T.short + (toolReady ? (owned ? '' : ' · 测试借用') : ' · 未购') + '</span>' + lv.metaL + '</small>' +
        (locked ? '<span class="dh-oc-req">' + u.reqText + '</span>' : '') +
      '</span>' +
      stateHtml +
    '</button>';
  }
  function openBrief(lvNo) {
    const lv = levelOf(lvNo);
    const comm = commissionOf(lv.no);
    const p = getProg(lv.no);
    const u = levelUnlock(lv.no);
    const order = p.clears + 1;
    const T = TOOLS[lv.defaultTool];
    const owned = toolOwned(lv.defaultTool);
    const locked = !u.ok;
    const toolTxt = owned ? toolBuildText(lv.defaultTool) : (testAll ? '测试借用' : '未购买');
    const goalsHtml = lv.goals.map((g) => '<span>' + g.label + '</span>').join('');
    const old = overlay.querySelector('.demoHome > .dh-veil');
    if (old) old.remove();
    let lockNote = '';
    if (locked) lockNote = '接单条件：' + u.reqText;
    const veil = document.createElement('div');
    veil.className = 'dh-veil';
    veil.innerHTML =
      '<div class="dh-brief" role="dialog" aria-modal="true">' +
        '<div class="dh-brief-head">' +
          '<img class="dh-brief-portrait" src="' + portraitFor(comm) + '" alt="">' +
          '<div class="dh-brief-title">' +
            '<span>' + comm.name + ' · 第 ' + lv.night + ' 夜' + (order > 1 ? ' · 第 ' + order + ' 次守夜' : '') + '</span>' +
            '<h2>' + lv.title + '</h2>' +
          '</div>' +
        '</div>' +
        '<div class="dh-brief-tools">' +
          '<span class="dh-brief-tool' + (owned || testAll ? '' : ' off') + '">' + T.icon + '<em>指定工具 · ' + T.name + ' · ' + toolTxt + '</em></span>' +
          '<span class="dh-brief-meta">' + lv.metaL + ' · ' + lv.metaR + '</span>' +
        '</div>' +
        '<p class="dh-brief-desc">' + lv.desc + '</p>' +
        '<div class="dh-brief-goals">' + goalsHtml + '</div>' +
        (lockNote ? '<div class="dh-brief-lock">' + lockNote + '</div>' : '') +
        '<div class="dh-brief-actions">' +
          '<button type="button" class="dh-brief-back">返回委托簿</button>' +
          '<button type="button" class="dh-brief-go"' + (locked ? ' disabled' : '') + '>' + (locked ? '暂未解锁' : (p.clears > 0 ? '复玩接单 →' : '接单出发 →')) + '</button>' +
        '</div>' +
      '</div>';
    const root = overlay.querySelector('.demoHome');
    if (!root) return;
    root.appendChild(veil);
    veil.onclick = (e) => { if (e.target === veil) veil.remove(); };
    veil.querySelector('.dh-brief-back').onclick = () => veil.remove();
    veil.querySelector('.dh-brief-go').onclick = () => {
      if (locked) return;
      veil.remove();
      startLevel(lv.no);
    };
  }
  function toolShelfCard(key) {
    const T = TOOLS[key], def = SKILL_TREE[key];
    const owned = toolOwned(key);
    if (!owned && key === 'beat') {
      const rc = relicCount();
      const canTest = testAll;
      return '<div class="ws-tool beat unowned">' +
        '<div class="ws-top">' +
          '<span class="ws-ic">' + T.icon + '</span>' +
          '<div class="ws-name"><b>' + T.name + '</b><em>' + T.how + '</em></div>' +
          '<span class="ws-lv off">' + (canTest ? '旧物 ' + rc + '/3' : '未拼装') + '</span>' +
        '</div>' +
        '<div class="ws-desc">三件旧镜零件拼成的节拍诱蚊装置：单键「拍」自动锁定最近拍点吞蚊，错拍会吵醒音乐人。</div>' +
        '<div class="ws-next">旧物零件 ' + rc + '/3：停电夜与回访·拾遗夜用镜片找齐黄铜镜圈、调节钥匙、旧镜片，自动拼装解锁第四位委托人音乐人</div>' +
      '</div>';
    }
    if (!owned) {
      const cost = def.purchase, poor = fundNow() < cost;
      const l2done = getProg(2).clears > 0;
      const l5done = getProg(5).clears > 0;
      const note = key === 'hook'
        ? (l2done ? '购入后可接取老客户新委托「炸弹蚊夜袭」，并开放 4 条技能分支' : '购买后可接取捕蚊钩委托，并开放 4 条技能分支')
        : (l5done ? '购入后可接取老客户新委托「停电夜」，并开放 4 条技能分支' : '购买后可接取夜视蚊枪委托，并开放 4 条技能分支');
      return '<div class="ws-tool ' + key + ' unowned">' +
        '<div class="ws-top">' +
          '<span class="ws-ic">' + T.icon + '</span>' +
          '<div class="ws-name"><b>' + T.name + '</b><em>' + T.how + '</em></div>' +
          '<span class="ws-lv off">' + (testAll ? '测试可借' : '未购买') + '</span>' +
        '</div>' +
        '<div class="ws-desc">' + T.desc + '</div>' +
        '<div class="ws-next">' + note + '</div>' +
        '<button class="ws-btn' + (poor ? ' poor' : '') + '" data-tool="' + key + '" data-act="buy">购买 · 资金 ' + cost + '</button>' +
      '</div>';
    }
    const total = skillTotal(key), lit = toolLv(key);
    const eff = toolEffectText(key);
    const nextTxt = key === 'beat'
      ? '旧物拼装完成：节拍诱蚊盒已可接音乐人天台委托 · 点开工具点亮分支'
      : '点开工具，在技能树面板里选择分支逐级点亮';
    return '<div class="ws-tool ' + key + ' owned">' +
      '<div class="ws-top">' +
        '<span class="ws-ic">' + T.icon + '</span>' +
        '<div class="ws-name"><b>' + T.name + '</b><em>' + T.how + '</em></div>' +
        '<span class="ws-lv">已点亮 ' + lit + '/' + total + '</span>' +
      '</div>' +
      '<div class="ws-desc ws-eff">' + eff + '</div>' +
      '<div class="ws-next">' + nextTxt + '</div>' +
      '<button class="ws-btn open" data-tool="' + key + '" data-act="open">打开技能树</button>' +
    '</div>';
  }
  // 技能树二级面板：顶部基础节点 → 4 条分支连线 → 每条分支 3 级节点
  function toolTreeHtml(key) {
    const T = TOOLS[key], def = SKILL_TREE[key];
    const cxs = [108, 296, 484, 672];
    const litColor = key === 'hand' ? '#ffd36b' : key === 'gun' ? '#8ef0c8' : key === 'beat' ? '#ff9ad0' : '#8fd0f5';
    const baseColor = 'rgba(255,235,196,.22)';
    const treeH = 318;
    let paths = '';
    def.branches.forEach((br, i) => {
      const cx = cxs[i], lvN = skillLv(key, br.id);
      const segs = [
        { d: 'M390 46 C390 62 ' + cx + ' 52 ' + cx + ' 70', lit: lvN >= 1 },
        { d: 'M' + cx + ' 92 L' + cx + ' 104', lit: lvN >= 1 },
        { d: 'M' + cx + ' 160 L' + cx + ' 178', lit: lvN >= 2 },
        { d: 'M' + cx + ' 234 L' + cx + ' 252', lit: lvN >= 3 },
      ];
      paths += segs.map((s) => '<path d="' + s.d + '" stroke="' + (s.lit ? litColor : baseColor) + '" stroke-width="' + (s.lit ? 3 : 2) + '" fill="none" stroke-linecap="round"/>').join('');
    });
    let cols = '';
    def.branches.forEach((br, i) => {
      const cx = cxs[i], lvN = skillLv(key, br.id);
      let nodes = '';
      br.levels.forEach((node, idx) => {
        const top = 104 + idx * 74;
        const tip = br.short + ' Lv.' + (idx + 1) + '：' + node.text + '（' + node.cost + ' 资金）';
        const style = 'left:' + (cx - 80) + 'px;top:' + top + 'px';
        if (idx < lvN) {
          nodes += '<button type="button" class="sk-node lit" disabled style="' + style + '" title="' + tip + '">' +
            '<span>Lv.' + (idx + 1) + ' 已点亮</span><strong>' + node.text + '</strong></button>';
        } else if (idx === lvN) {
          const poor = fundNow() < node.cost;
          nodes += '<button type="button" class="sk-node next' + (poor ? ' poor' : '') + '" data-tool="' + key + '" data-branch="' + br.id + '" style="' + style + '" title="' + tip + '">' +
            '<span>Lv.' + (idx + 1) + ' · 点亮 -' + node.cost + '</span><strong>' + node.text + '</strong></button>';
        } else {
          nodes += '<button type="button" class="sk-node locked" disabled style="' + style + '" title="' + tip + '">' +
            '<span>Lv.' + (idx + 1) + '</span><strong>' + node.text + '</strong></button>';
        }
      });
      const pillCls = lvN > 0 ? ' lit' : '';
      cols += '<div class="sk-pill' + pillCls + '" style="left:' + (cx - 75) + 'px" title="' + br.desc + '">' + br.short + '<i>' + lvN + '/' + br.levels.length + '</i></div>' + nodes;
    });
    const eff = toolEffectText(key);
    return '<div class="dh-veil sk-veil">' +
      '<div class="sk-panel ' + key + '" role="dialog" aria-modal="true">' +
        '<div class="sk-phead">' +
          '<span class="ws-ic">' + T.icon + '</span>' +
          '<div class="sk-ptitle"><span>工具技能树</span><h2>' + T.name + '</h2></div>' +
          '<span class="sk-prog">已点亮 ' + toolLv(key) + '/' + skillTotal(key) + '</span>' +
          '<span class="dw-pill sk-wallet" title="事务所资金"><img src="assets/art/ui/home/icon_fund.webp" alt=""><em>' + fundNow() + '</em></span>' +
        '</div>' +
        (homeNotice ? '<div class="sk-notice">' + homeNotice + '</div>' : '') +
        '<div class="sk-canvas">' +
          '<svg class="sk-lines" width="780" height="' + treeH + '" viewBox="0 0 780 ' + treeH + '">' + paths + '</svg>' +
          '<div class="sk-root" style="left:300px;top:8px"><span>' + T.icon + '</span><b>基础能力</b></div>' +
          cols +
        '</div>' +
        '<div class="sk-pfoot">' +
          '<div class="sk-sum"><b>当前效果</b><span>' + eff + '</span></div>' +
          '<button type="button" class="sk-close">返回事务所</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  const GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="6.4" fill="none" stroke="currentColor" stroke-width="1.8" opacity=".55"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.9 1.9M16.7 16.7l1.9 1.9M18.6 5.4l-1.9 1.9M7.3 16.7l-1.9 1.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  let selectedComm = '';
  let openToolPanel = null;
  function showHome(selectComm) {
    running = false; paused = false;
    window.__homeShowing = true;
    window.__currentOrder = 0;
    if (selectComm) selectedComm = commissionOf(selectComm).id;
    if (!COMMISSIONS.some((c) => c.id === selectedComm)) selectedComm = '';
    if (openToolPanel && !toolOwned(openToolPanel) && !(openToolPanel === 'beat' && testAll)) openToolPanel = null;
    const orders = visibleOrders();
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
      ? '<div class="dh-disp-head">' +
          '<button type="button" class="dh-cback">← 全部委托人</button>' +
          '<div class="dh-crumb"><strong>' + curComm.client + '</strong><span>' + curComm.name + ' · 共 ' + curComm.nights.length + ' 夜</span></div>' +
          '<button type="button" class="dh-testbtn' + (testAll ? ' on' : '') + '" id="dhTest">' + (testAll ? '测试：全关卡开放' : '测试：按进度解锁') + '</button>' +
        '</div>'
      : '<div class="dh-disp-head">' +
          '<div class="dh-crumb"><strong>委托簿 · 委托人</strong><span>点委托人查看其全部委托单</span></div>' +
          '<button type="button" class="dh-testbtn' + (testAll ? ' on' : '') + '" id="dhTest">' + (testAll ? '测试：全关卡开放' : '测试：按进度解锁') + '</button>' +
        '</div>';
    overlay.innerHTML =
      '<div class="demoHome' + (testAll ? ' test-all' : '') + '">' +
        '<div class="dh-bg"></div>' +
        '<img class="dh-logo" src="assets/art/ui/logo/logo.webp" alt="灭蚊事务所">' +
        '<div class="dh-wallet">' +
          '<span class="dw-pill" title="事务所资金"><img src="assets/art/ui/home/icon_fund.webp" alt=""><em>' + fundNow() + '</em></span>' +
          '<span class="dw-pill rep" title="声望"><img src="assets/art/ui/home/icon_rep.webp" alt=""><em>' + repNow() + '</em></span>' +
        '</div>' +
        '<button class="dh-gear" id="dhGear" aria-label="设置">' + GEAR_SVG + '</button>' +
        '<div class="dh-head"><h1>今晚守哪一单？</h1><p id="dhSub" class="' + (homeNotice ? 'notice' : (testAll ? 'teston' : '')) + '">' + (homeNotice || (testAll ? '测试模式已开启：全关卡可直接体验（不改动原有解锁进度）' : DEFAULT_SUB)) + '</p></div>' +
        '<section class="dh-dispatch" aria-label="委托簿">' +
          dispatchHead +
          dispatchBody +
        '</section>' +
        '<aside class="dh-workshop">' +
          '<div class="ws-head"><b>事务所工具间</b><span>点开工具看技能树</span></div>' +
          '<div class="ws-list">' + TOOL_KEYS.map(toolShelfCard).join('') + '</div>' +
        '</aside>' +
        '<div class="dh-tip">点委托看详情再接单 ｜ 工具间点「打开技能树」进入分支图 ｜ 技能永久生效、跨场景通用</div>' +
        (openToolPanel ? toolTreeHtml(openToolPanel) : '') +
      '</div>';
    const gear = overlay.querySelector('#dhGear');
    if (gear) gear.onclick = () => { if (window.__showSettings) window.__showSettings(); };
    const testBtn = overlay.querySelector('#dhTest');
    if (testBtn) testBtn.onclick = (e) => { e.stopPropagation(); setTestAll(!testAll); };
    const backBtn = overlay.querySelector('.dh-cback');
    if (backBtn) backBtn.onclick = (e) => { e.stopPropagation(); selectedComm = ''; showHome(); };
    overlay.querySelectorAll('.dh-client').forEach((btn) => {
      btn.onclick = (e) => { e.stopPropagation(); selectedComm = btn.dataset.client; showHome(); };
    });
    overlay.querySelectorAll('.ws-btn').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const key = btn.dataset.tool;
        if (btn.dataset.act === 'buy') {
          if (buyTool(key)) openToolPanel = key;
        } else {
          openToolPanel = key;
        }
        showHome();
      };
    });
    overlay.querySelectorAll('.sk-node.next').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        learnSkill(btn.dataset.tool, btn.dataset.branch);
        showHome();
      };
    });
    overlay.querySelectorAll('.dh-oc').forEach((btn) => {
      btn.onclick = (e) => { e.stopPropagation(); openBrief(Number(btn.dataset.lv)); };
    });
    const skVeil = overlay.querySelector('.sk-veil');
    if (skVeil) {
      skVeil.onclick = (e) => { if (e.target === skVeil) { openToolPanel = null; showHome(); } };
      const skClose = skVeil.querySelector('.sk-close');
      if (skClose) skClose.onclick = () => { openToolPanel = null; showHome(); };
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
  .demoHome{position:absolute;inset:0;overflow:hidden;font-family:var(--font-display);color:#ffe9b8;text-align:left}
  .demoHome .dh-bg{position:absolute;inset:0;background:url(assets/art/ui/home/office_skyline.webp) center/cover no-repeat;filter:brightness(.6) saturate(.9)}
  .demoHome .dh-bg::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 80% 80% at 50% 42%,rgba(8,14,26,.18),rgba(6,10,18,.68))}
  .demoHome .dh-logo{position:absolute;left:20px;top:12px;height:48px;width:auto;z-index:3;filter:drop-shadow(0 4px 8px rgba(0,0,0,.65))}
  .demoHome .dh-wallet{position:absolute;right:68px;top:15px;z-index:4;display:flex;align-items:center;gap:7px}
  .demoHome .dw-pill{position:relative;display:inline-flex;align-items:center;height:30px;box-sizing:border-box;padding:0 11px 0 28px;border-radius:999px;
    background:rgba(8,16,28,.62);border:1px solid rgba(255,222,160,.45);box-shadow:0 2px 0 rgba(6,10,18,.7)}
  .demoHome .dw-pill img{position:absolute;left:-4px;top:50%;transform:translateY(-50%);height:24px;width:auto;max-width:none}
  .demoHome .dw-pill em{font-style:normal;font-size:14px;color:#ffe6ab;line-height:1}
  .demoHome .dw-pill.rep{padding-left:23px}
  .demoHome .dw-pill.rep em{color:#cfc4ff}
  #overlay .demoHome button.dh-gear{position:absolute;right:18px;top:14px;width:40px;height:40px;padding:0!important;z-index:4;
    display:grid;place-items:center;cursor:pointer;color:#ffe6ab;
    background:rgba(8,16,28,.55)!important;border:2px solid rgba(255,222,160,.55)!important;border-radius:11px!important;
    box-shadow:0 3px 0 rgba(8,14,24,.85),0 4px 10px rgba(0,0,0,.4)!important}
  .demoHome .dh-gear svg,.demoComm .dh-gear svg{width:24px;height:24px;display:block;filter:drop-shadow(0 2px 0 rgba(0,0,0,.55))}
  #overlay .demoHome button.dh-gear:active,#overlay .demoComm button.dh-gear:active{transform:scale(.92)}
  .demoHome .dh-head{position:absolute;left:24px;right:24px;top:60px;text-align:left;z-index:3}
  #overlay .demoHome .dh-head h1{margin:0!important;font-family:var(--font-display)!important;font-weight:400!important;font-size:24px!important;line-height:1.1!important;color:#ffecbe!important;letter-spacing:.04em;text-shadow:0 3px 0 rgba(6,10,18,.9)}
  #overlay .demoHome .dh-head p{margin:4px 0 0!important;font-size:11px!important;line-height:1.2!important;color:#c8dbec!important;letter-spacing:.06em;text-shadow:0 1px 2px rgba(0,0,0,.7)}
  #overlay .demoHome .dh-head p.notice{color:#ffd27e!important;text-shadow:0 0 10px rgba(255,150,60,.55),0 1px 2px rgba(0,0,0,.8)}
  .demoHome .dh-cards{position:absolute;left:20px;top:116px;width:654px;height:392px;display:flex;flex-direction:column;gap:9px;z-index:3}
  .demoHome .dh-card{flex:1 1 0;min-height:0;border-radius:14px;overflow:hidden;display:flex;flex-direction:row;cursor:pointer;
    background:linear-gradient(180deg,#fdf6e3,#f1e0bd);border:2.5px solid #33200e;
    box-shadow:0 5px 0 #101c2c,0 12px 20px rgba(0,0,0,.45);color:#4a3218;transition:transform .1s ease-out}
  .demoHome .dh-card:active{transform:translateY(2px)}
  .demoHome .dh-card.turn{background:linear-gradient(180deg,#fff7e8,#efd8b4)}
  .demoHome .dh-card.hook{background:linear-gradient(180deg,#f4f9ff,#dcebf7)}
  .demoHome .dh-card.locked{filter:saturate(.5) brightness(.84)}
  .demoHome .dh-art{position:relative;width:154px;flex:0 0 154px;height:100%;background-size:cover;background-position:center 58%;border-right:2.5px solid #33200e}
  .demoHome .dh-card.turn .dh-art{background-position:center 55%}
  .demoHome .dh-card.hook .dh-art{background-position:center 46%}
  .demoHome .dh-art::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,12,22,.04) 30%,rgba(6,12,22,.78) 100%)}
  .demoHome .dh-no{position:absolute;left:8px;top:7px;z-index:2;padding:2px 8px;border-radius:999px;background:#ffe6ab;border:2px solid #33200e;color:#3a2410;font-family:var(--font-display);font-size:11.5px;line-height:1.2;box-shadow:0 2px 0 #16283a}
  .demoHome .dh-card.turn .dh-no{background:#ffd3a6}
  .demoHome .dh-card.hook .dh-no{background:#cfeaff}
  .demoHome .dh-lock{position:absolute;right:7px;top:7px;z-index:2;padding:2px 7px;border-radius:999px;background:#3a4350;border:1.5px solid #101820;color:#dfe6ee;font-family:var(--font-ui);font-size:10px;line-height:1.3}
  .demoHome .dh-tool{position:absolute;left:8px;bottom:7px;z-index:2;display:flex;align-items:center;gap:4px;padding:3px 7px 3px 5px;border-radius:8px;
    background:rgba(8,16,28,.74);border:1px solid rgba(255,222,160,.45);color:#ffeec2;font-family:var(--font-ui);font-size:10.5px;line-height:1;text-shadow:0 2px 0 rgba(0,0,0,.7)}
  .demoHome .dh-tool img,.demoHome .dh-tool svg{width:16px;height:16px;object-fit:contain;display:block;flex:0 0 auto}
  .demoHome .dh-info{flex:1 1 auto;min-width:0;height:100%;box-sizing:border-box;padding:7px 11px 8px;display:flex;flex-direction:column;gap:3px;overflow:hidden}
  .demoHome .dh-title{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .demoHome .dh-title b{font-family:var(--font-display);font-weight:400;font-size:18px;line-height:1.05;color:#46290f;letter-spacing:.02em;white-space:nowrap}
  .demoHome .dh-stars{display:flex;align-items:center;gap:0;flex:0 0 auto}
  .demoHome .dh-stars img{width:15px;height:15px;object-fit:contain;display:block}
  #overlay .demoHome .dh-desc{margin:0!important;font-family:var(--font-ui);font-size:10.5px!important;line-height:1.38!important;color:#654725!important;min-height:0!important;
    display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .demoHome .dh-meta{display:flex;align-items:center;gap:7px;padding-top:3px;border-top:1px dashed #c39a63;
    font-family:var(--font-ui);font-size:9.5px;color:#87653c;white-space:nowrap;overflow:hidden}
  .demoHome .dh-order{flex:0 0 auto;padding:1px 6px;border-radius:999px;background:rgba(10,18,28,.78);color:#ffe6ab;font-family:var(--font-ui);font-size:9.5px;line-height:1.35;white-space:nowrap}
  .demoHome .dh-order.repeat{background:linear-gradient(180deg,#a53b22,#7a2414);color:#fff0c8;box-shadow:0 0 8px rgba(255,120,60,.5)}
  .demoHome .dh-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto}
  .demoHome .dh-client{flex:1 1 auto;min-width:0;font-family:var(--font-ui);font-size:9.5px;line-height:1.2;color:#7a5630;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #overlay .demoHome button.dh-go{flex:0 0 auto;margin-top:0;width:auto;padding:6px 12px!important;border-radius:10px;cursor:pointer;
    font-family:var(--font-display)!important;font-weight:400!important;font-size:13.5px!important;line-height:1.1;color:#4a2608!important;white-space:nowrap;
    background:linear-gradient(180deg,#fff2c8,#f7c94f)!important;border:2.5px solid #8a4a12!important;
    box-shadow:0 4px 0 #6f430f,inset 0 2px 0 rgba(255,255,255,.55)!important;transition:transform .07s;text-shadow:none!important}
  #overlay .demoHome button.dh-go:active{transform:translateY(2px);box-shadow:0 2px 0 #6f430f!important}
  #overlay .demoHome .dh-card.turn button.dh-go{background:linear-gradient(180deg,#fff0d4,#f3b46b)!important;border-color:#8a4a12!important;color:#4a2608!important;box-shadow:0 4px 0 #7a4514,inset 0 2px 0 rgba(255,255,255,.55)!important}
  #overlay .demoHome .dh-card.turn button.dh-go:active{box-shadow:0 2px 0 #7a4514!important}
  #overlay .demoHome .dh-card.hook button.dh-go{background:linear-gradient(180deg,#e2f4ff,#7fc4ef)!important;border-color:#1e5682!important;color:#0c2a42!important;box-shadow:0 4px 0 #143a5a,inset 0 2px 0 rgba(255,255,255,.55)!important}
  #overlay .demoHome .dh-card.hook button.dh-go:active{box-shadow:0 2px 0 #143a5a!important}
  #overlay .demoHome button.dh-go.locked{background:linear-gradient(180deg,#cfd5dc,#9ba7b3)!important;border-color:#4b5663!important;color:#2c3744!important;box-shadow:0 3px 0 #3a4552!important;
    font-family:var(--font-ui)!important;font-size:10.5px!important;font-weight:700!important;padding:7px 10px!important}
  #overlay .demoHome button.dh-go.locked:active{box-shadow:0 1px 0 #3a4552!important}
  .demoHome .dh-workshop{position:absolute;right:20px;top:116px;width:266px;height:392px;box-sizing:border-box;z-index:3;
    display:flex;flex-direction:column;padding:9px 10px 10px;border-radius:14px;
    background:linear-gradient(180deg,rgba(16,28,44,.93),rgba(9,16,28,.95));border:2px solid rgba(255,222,160,.38);
    box-shadow:0 5px 0 rgba(6,10,18,.8),0 12px 22px rgba(0,0,0,.45)}
  .demoHome .ws-head{display:flex;align-items:baseline;justify-content:space-between;gap:6px;padding:0 2px 6px;border-bottom:1px dashed rgba(255,222,160,.28)}
  .demoHome .ws-head b{font-family:var(--font-display);font-weight:400;font-size:17px;color:#ffe6ab;line-height:1}
  .demoHome .ws-head span{font-family:var(--font-ui);font-size:9.5px;color:#9fb4c9}
  .demoHome .ws-list{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;padding-top:8px}
  .demoHome .ws-tool{flex:1 1 0;min-height:0;display:flex;flex-direction:column;gap:3px;padding:7px 8px;border-radius:11px;
    background:linear-gradient(180deg,rgba(255,246,225,.10),rgba(255,246,225,.04));border:1.5px solid rgba(255,222,160,.25)}
  .demoHome .ws-tool.hook{border-color:rgba(150,214,255,.34)}
  .demoHome .ws-tool.unowned{background:rgba(120,140,160,.07)}
  .demoHome .ws-top{display:flex;align-items:center;gap:7px}
  .demoHome .ws-ic{flex:0 0 34px;width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:rgba(30,44,60,.9);border:1.5px solid #16283a}
  .demoHome .ws-ic img,.demoHome .ws-ic svg{width:24px;height:24px;object-fit:contain;display:block}
  .demoHome .ws-name{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px;font-family:var(--font-ui)}
  .demoHome .ws-name b{font-family:var(--font-display);font-weight:400;font-size:15px;line-height:1.05;color:#ffeec2}
  .demoHome .ws-name em{font-style:normal;font-size:9px;line-height:1.2;color:#9fb4c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .ws-lv{flex:0 0 auto;padding:2px 6px;border-radius:999px;background:#a15412;border:1px solid #ffd58f;color:#fff0c8;font-family:var(--font-ui);font-size:9px;line-height:1.35;white-space:nowrap}
  .demoHome .ws-tool.hook .ws-lv{background:#1e5682;border-color:#bfe4ff}
  .demoHome .ws-lv.off{background:#4b5563;border-color:#8b97a6;color:#dfe6ee}
  .demoHome .ws-desc{font-family:var(--font-ui);font-size:9.5px;line-height:1.35;color:#ffe0a6;min-height:26px}
  .demoHome .ws-next{font-family:var(--font-ui);font-size:9px;line-height:1.3;color:#9fb4c9;min-height:24px}
  #overlay .demoHome button.ws-btn{margin-top:auto;width:100%;padding:5px 6px!important;border-radius:9px!important;cursor:pointer;
    font-family:var(--font-display)!important;font-weight:400!important;font-size:12.5px!important;line-height:1.15;color:#4a2608!important;
    background:linear-gradient(180deg,#fff2c8,#f7c94f)!important;border:2px solid #8a4a12!important;box-shadow:0 3px 0 #6f430f!important;transition:transform .07s;text-shadow:none!important}
  #overlay .demoHome button.ws-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #6f430f!important}
  #overlay .demoHome .ws-tool.hook button.ws-btn{background:linear-gradient(180deg,#e2f4ff,#7fc4ef)!important;border-color:#1e5682!important;color:#0c2a42!important;box-shadow:0 3px 0 #143a5a!important}
  #overlay .demoHome .ws-tool.hook button.ws-btn:active{box-shadow:0 1px 0 #143a5a!important}
  #overlay .demoHome button.ws-btn.poor,#overlay .demoHome .ws-tool.hook button.ws-btn.poor{background:linear-gradient(180deg,#d9d2bd,#b3a57f)!important;border-color:#6f623f!important;color:#50431f!important;box-shadow:0 3px 0 #554a2d!important}
  #overlay .demoHome button.ws-btn.max,#overlay .demoHome .ws-tool.hook button.ws-btn.max{background:linear-gradient(180deg,#7a8a78,#566553)!important;border-color:#2e3a2c!important;color:#e8f0dc!important;box-shadow:0 3px 0 #263022!important}
  .demoHome .ws-desc.ws-eff{min-height:28px;font-size:9.4px;line-height:1.4;color:#ffe0a6;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
  .demoHome .ws-tool.hook .ws-desc.ws-eff{color:#cfeaff}
  /* 委托逐单列表 */
  .demoHome .dh-orders{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:51px;gap:4px 7px;margin-top:6px;overflow-y:auto;align-content:start}
  #overlay .demoHome button.dh-oc{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:6px;width:100%;height:51px;margin:0;padding:3px 7px 3px 3px!important;border-radius:8px!important;cursor:pointer;text-align:left;overflow:hidden;
    background:#faf0dd!important;border:1.5px solid #d6c3a8!important;color:#273139!important;box-shadow:none!important;text-shadow:none!important}
  #overlay .demoHome button.dh-oc:hover{background:#fff7e9!important;border-color:#5f7279!important}
  #overlay .demoHome button.dh-oc.fresh{border-left:4px solid #ad6d37!important;padding-left:1px!important;background:#fff5e2!important}
  #overlay .demoHome button.dh-oc.hook.fresh{border-left-color:#2f6f9c!important}
  #overlay .demoHome button.dh-oc.done{background:#f1e4cf!important;opacity:.9}
  .demoHome .dh-oc-thumb{position:relative;width:44px;height:43px;border-radius:6px;background-size:cover;background-position:center 55%;border:1px solid rgba(80,60,40,.35);overflow:hidden}
  .demoHome .dh-oc-thumb::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,14,22,.02) 35%,rgba(8,14,22,.78) 100%)}
  .demoHome .dh-oc-thumb i{position:absolute;left:0;right:0;bottom:0;z-index:1;font-style:normal;font-family:var(--font-ui);font-size:7px;line-height:1.45;text-align:center;color:#ffe6ab;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-oc-info{min-width:0;display:flex;flex-direction:column;gap:0}
  .demoHome .dh-oc-info em{font-style:normal;font-family:var(--font-ui);font-size:7.6px;line-height:1.15;color:#8a6a44;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-oc-info strong{font-family:var(--font-display);font-weight:400;font-size:14px;line-height:1.05;color:#2f2418;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-oc-info small{display:flex;align-items:center;gap:4px;font-family:var(--font-ui);font-size:7.8px;line-height:1.2;color:#6b6052;white-space:nowrap;overflow:hidden}
  .demoHome .dh-oc-tool{display:inline-flex;align-items:center;gap:1px;padding:0 4px 0 2px;border-radius:4px;background:rgba(70,50,24,.12);color:#513c22;font-size:8px;line-height:1.45;flex:0 0 auto}
  .demoHome .dh-oc-tool img,.demoHome .dh-oc-tool svg{width:11px;height:11px;object-fit:contain;display:block}
  .demoHome .dh-oc-state{font-family:var(--font-ui);font-size:10px;font-weight:700;white-space:nowrap;color:#83451d;display:flex;align-items:center;gap:4px}
  .demoHome .dh-oc-state.ready{padding:2px 6px;border-radius:999px;background:#f0b25a;border:1px solid #8a4a12;color:#3d2108}
  .demoHome .dh-oc-state.done{flex-direction:column;gap:1px;align-items:flex-end;font-size:8.5px;color:#396250}
  /* 工具技能树二级面板 */
  .demoHome .sk-veil{z-index:10}
  .demoHome .sk-panel{width:820px;box-sizing:border-box;padding:12px 20px 12px;border-radius:16px;color:#ffe9b8;font-family:var(--font-ui);
    background:linear-gradient(180deg,rgba(18,32,48,.985),rgba(9,16,28,.985));border:2.5px solid rgba(255,222,160,.5);
    box-shadow:0 8px 0 rgba(6,10,18,.85),0 22px 40px rgba(0,0,0,.6)}
  .demoHome .sk-panel.hook{border-color:rgba(150,214,255,.55)}
  .demoHome .sk-phead{display:flex;align-items:center;gap:10px;height:44px}
  .demoHome .sk-ptitle{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}
  .demoHome .sk-ptitle span{font-size:10px;line-height:1.1;color:#9fb4c9;letter-spacing:.08em}
  #overlay .demoHome .sk-ptitle h2{margin:0!important;font-family:var(--font-display)!important;font-weight:400!important;font-size:21px!important;line-height:1.1!important;color:#ffe6ab!important;text-shadow:none!important}
  .demoHome .sk-panel.hook .sk-ptitle h2{color:#cfeaff!important}
  .demoHome .sk-prog{padding:3px 9px;border-radius:999px;background:rgba(255,222,160,.14);border:1px solid rgba(255,222,160,.35);font-size:11px;color:#ffe6ab;white-space:nowrap}
  .demoHome .sk-wallet{position:relative;flex:0 0 auto}
  .demoHome .sk-notice{padding:4px 9px;margin-bottom:5px;border-radius:7px;background:rgba(255,190,100,.16);border:1px solid rgba(255,190,100,.45);color:#ffe0a6;font-size:11px;line-height:1.3}
  .demoHome .sk-canvas{position:relative;width:780px;height:318px;margin:0 auto;border-radius:12px;background:rgba(4,9,16,.42);border:1px solid rgba(255,222,160,.16);overflow:hidden}
  .demoHome .sk-panel.hook .sk-canvas{border-color:rgba(150,214,255,.22)}
  .demoHome .sk-lines{position:absolute;inset:0;width:780px;height:318px;pointer-events:none}
  .demoHome .sk-root{position:absolute;width:180px;height:38px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:7px;border-radius:10px;
    background:linear-gradient(180deg,#4a3a22,#2b2215);border:1.5px solid rgba(255,222,160,.6);box-shadow:0 3px 0 rgba(0,0,0,.45);color:#ffe6ab;font-family:var(--font-display);font-size:15px}
  .demoHome .sk-root span{display:grid;place-items:center;width:26px;height:26px;border-radius:7px;background:rgba(8,16,28,.55);border:1px solid rgba(255,222,160,.35)}
  .demoHome .sk-root img,.demoHome .sk-root svg{width:20px;height:20px;object-fit:contain;display:block}
  .demoHome .sk-root b{font-weight:400}
  .demoHome .sk-panel.hook .sk-root{background:linear-gradient(180deg,#23455e,#152d40);border-color:rgba(165,220,255,.6);color:#cfeaff}
  .demoHome .sk-pill{position:absolute;top:68px;width:150px;height:24px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:5px;border-radius:999px;
    background:rgba(24,38,54,.95);border:1.5px solid rgba(255,222,160,.28);color:#c9b68e;font-size:11px;line-height:1;white-space:nowrap}
  .demoHome .sk-pill i{font-style:normal;font-size:9.5px;color:#8ea3b8}
  .demoHome .sk-pill.lit{background:linear-gradient(180deg,#f7c94f,#d7942e);border-color:#ffe4ab;color:#40240a;font-weight:700}
  .demoHome .sk-pill.lit i{color:#5a360d}
  .demoHome .sk-panel.hook .sk-pill.lit{background:linear-gradient(180deg,#bfe4ff,#5a9fcb);border-color:#e2f4ff;color:#0c2a42}
  .demoHome .sk-panel.hook .sk-pill.lit i{color:#164262}
  #overlay .demoHome button.sk-node{position:absolute;width:160px;height:56px;box-sizing:border-box;margin:0;padding:4px 6px!important;border-radius:9px!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
    font-family:var(--font-ui)!important;line-height:1.15!important;text-shadow:none!important;white-space:normal;cursor:default;border:1.5px solid rgba(255,222,160,.22);background:rgba(10,18,30,.72);color:#8b9cb0}
  #overlay .demoHome button.sk-node span{font-size:8.8px;line-height:1;opacity:.9;white-space:nowrap}
  #overlay .demoHome button.sk-node strong{font-size:11.2px;font-weight:700;line-height:1.2;text-align:center}
  #overlay .demoHome button.sk-node.lit{background:linear-gradient(180deg,#f7c94f,#dc9a32);border-color:#ffe4ab;color:#3d2308;box-shadow:0 2px 0 rgba(112,66,12,.7)!important;opacity:1}
  .demoHome .sk-panel.hook button.sk-node.lit{background:linear-gradient(180deg,#bfe4ff,#5a9fcb);border-color:#e2f4ff;color:#0c2a42;box-shadow:0 2px 0 rgba(13,48,72,.7)!important}
  #overlay .demoHome button.sk-node.locked{opacity:.55}
  #overlay .demoHome button.sk-node.next{cursor:pointer;background:linear-gradient(180deg,#33584e,#203d36);border-color:#a5e0cd;color:#eafff6;box-shadow:0 3px 0 #142824!important}
  #overlay .demoHome .sk-panel.hook button.sk-node.next{background:linear-gradient(180deg,#2a536d,#18364b);border-color:#a9dcff;color:#e9f6ff;box-shadow:0 3px 0 #0e2636!important}
  #overlay .demoHome button.sk-node.next:hover{border-color:#fff2c8;filter:brightness(1.08)}
  #overlay .demoHome button.sk-node.next:active{transform:translateY(1px);box-shadow:none!important}
  #overlay .demoHome button.sk-node.next.poor{background:#464741;border-color:#8a7f60;color:#c9bd9f;box-shadow:0 3px 0 #262720!important}
  .demoHome .sk-pfoot{display:flex;align-items:center;gap:12px;margin-top:8px;min-height:38px}
  .demoHome .sk-sum{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:7px;font-size:10.5px;line-height:1.35;color:#d9e4ef}
  .demoHome .sk-sum b{flex:0 0 auto;font-family:var(--font-display);font-weight:400;font-size:13px;color:#ffe6ab}
  .demoHome .sk-panel.hook .sk-sum b{color:#cfeaff}
  #overlay .demoHome button.sk-close{flex:0 0 auto;padding:7px 16px!important;border-radius:9px!important;cursor:pointer;
    font-family:var(--font-ui)!important;font-size:12px!important;font-weight:700!important;line-height:1.15;color:#3a2c14!important;
    background:linear-gradient(180deg,#efe6d0,#cdbb98)!important;border:2px solid #8a7550!important;box-shadow:0 3px 0 #6b5a3a!important;text-shadow:none!important}
  #overlay .demoHome button.sk-close:active{transform:translateY(2px);box-shadow:0 1px 0 #6b5a3a!important}
  .demoHome .dh-tip{position:absolute;left:20px;right:20px;bottom:5px;z-index:3;text-align:center;font-family:var(--font-ui);font-size:9.5px;color:#b6c9dd;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.7)}

  /* ---------- 委托单（复玩工具选择） ---------- */
  .demoComm{position:absolute;inset:0;overflow:hidden;font-family:var(--font-display);color:#ffe9b8;display:flex;align-items:center;justify-content:center}
  .demoComm .dc-shade{position:absolute;inset:0;background:var(--comm-bg) center/cover no-repeat;filter:brightness(.42) saturate(.85)}
  .demoComm .dc-shade::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 80% 80% at 50% 45%,rgba(8,14,26,.25),rgba(5,9,16,.78))}
  .demoComm .dc-logo{position:absolute;left:22px;top:14px;height:52px;width:auto;z-index:3;filter:drop-shadow(0 4px 8px rgba(0,0,0,.65))}
  #overlay .demoComm button.dh-gear{position:absolute;right:20px;top:16px;width:42px;height:42px;padding:0!important;z-index:4;
    display:grid;place-items:center;cursor:pointer;color:#ffe6ab;
    background:rgba(8,16,28,.55)!important;border:2px solid rgba(255,222,160,.55)!important;border-radius:12px!important;
    box-shadow:0 3px 0 rgba(8,14,24,.85),0 4px 10px rgba(0,0,0,.4)!important}
  .demoComm .dc-sheet{position:relative;z-index:2;width:640px;max-width:92%;box-sizing:border-box;padding:14px 20px 14px;
    border-radius:16px;background:linear-gradient(180deg,#fdf6e3,#f0dfbc);border:3px solid #33200e;
    box-shadow:0 8px 0 #101c2c,0 20px 34px rgba(0,0,0,.55);color:#4a3218;margin-top:14px}
  .demoComm .dc-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .demoComm .dc-order{display:inline-block;padding:3px 11px;border-radius:999px;background:#7a2414;color:#fff0c8;font-size:13px;line-height:1.3;border:2px solid #33200e;box-shadow:0 2px 0 #16283a}
  .demoComm .dc-lv{font-family:var(--font-ui);font-size:12px;color:#7a5630}
  .demoComm .dc-title{font-size:25px;line-height:1.1;color:#46290f;margin:6px 0 2px;letter-spacing:.03em}
  #overlay .demoComm .dc-desc{margin:4px 0 5px!important;font-family:var(--font-ui);font-size:12px!important;line-height:1.45!important;color:#654725!important}
  .demoComm .dc-revisit{display:flex;align-items:flex-start;gap:8px;padding:6px 10px;margin:4px 0 5px;border-radius:9px;
    background:linear-gradient(180deg,#ffe6c4,#ffd3a0);border:2px solid #b4501c;color:#5a2408;font-family:var(--font-ui);font-size:11.5px;line-height:1.4}
  .demoComm .dc-revisit b{flex:0 0 auto;font-family:var(--font-display);font-size:12px;padding:1px 7px;border-radius:6px;background:#a53b22;color:#fff0c8;line-height:1.4}
  .demoComm .dc-toolhead{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:4px 0 5px}
  .demoComm .dc-toolhead b{font-size:15px;color:#5a2e08}
  .demoComm .dc-toolhead span{font-family:var(--font-ui);font-size:10.5px;color:#87653c;text-align:right;line-height:1.3}
  .demoComm .dc-tools{display:flex;gap:10px}
  #overlay .demoComm button.dc-tool{position:relative;flex:1 1 0;min-width:0;display:flex;align-items:center;gap:9px;padding:8px 9px!important;border-radius:12px!important;
    background:linear-gradient(180deg,#fffdf5,#f3e6c8)!important;border:2.5px solid #b9935f!important;color:#4a3218!important;font-size:12px!important;
    box-shadow:0 3px 0 #b9935f66!important;cursor:pointer;text-align:left;transition:transform .08s,box-shadow .1s,border-color .1s;text-shadow:none!important}
  #overlay .demoComm button.dc-tool.on{background:linear-gradient(180deg,#fff3cf,#ffd98a)!important;border-color:#a15412!important;box-shadow:0 4px 0 #8a4a12,0 0 16px rgba(255,180,80,.55)!important}
  #overlay .demoComm button.dc-tool.locked{opacity:.58;filter:grayscale(.55);cursor:not-allowed}
  .demoComm .dc-tool-ic{flex:0 0 42px;width:42px;height:42px;border-radius:10px;display:grid;place-items:center;background:rgba(30,44,60,.88);border:2px solid #16283a}
  .demoComm .dc-tool-ic img,.demoComm .dc-tool-ic svg{width:30px;height:30px;object-fit:contain;display:block}
  .demoComm .dc-tool-info{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px;font-family:var(--font-ui)}
  .demoComm .dc-tool-info b{font-family:var(--font-display);font-weight:400;font-size:16px;color:#46290f;line-height:1.15}
  .demoComm .dc-tool-info em{font-style:normal;font-size:10.5px;color:#8a5a28;line-height:1.25}
  .demoComm .dc-tool-info small{font-size:10px;color:#6b5132;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .demoComm .dc-tool-info .dc-tool-mod{margin-top:2px;padding:1px 5px;border-radius:5px;font-family:var(--font-ui);font-size:9.5px;line-height:1.35;color:#1f5c34;
    background:rgba(90,150,90,.14);border:1px solid rgba(70,130,80,.30);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoComm .dc-tool.locked .dc-tool-mod{color:#5c6470;background:rgba(90,100,110,.12);border-color:rgba(90,100,110,.25)}
  .demoComm .dc-badge{position:absolute;right:7px;top:-8px;padding:1px 7px;border-radius:999px;background:#3a5a72;color:#ffe6ab;font-family:var(--font-ui);font-size:9.5px;line-height:1.45;border:1.5px solid #16283a;white-space:nowrap}
  .demoComm .dc-badge.alt{background:#a53b22;color:#fff0c8}
  .demoComm .dc-badge.main{background:#1f6b3a;color:#eaffd8}
  .demoComm .dc-tool.locked .dc-badge{background:#5c6470;color:#dfe4ea}
  .demoComm .dc-fish{margin:5px 0 0;font-family:var(--font-ui);font-size:10.5px;line-height:1.4;color:#7a5630;text-align:center}
  .demoComm .dc-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px}
  #overlay .demoComm button.dc-back{padding:8px 14px!important;font-family:var(--font-ui)!important;font-size:13px!important;border-radius:10px!important;line-height:1.2!important;
    background:linear-gradient(180deg,#efe6d0,#cdbb98)!important;border:2px solid #8a7550!important;color:#3a2c14!important;box-shadow:0 3px 0 #6b5a3a!important;cursor:pointer;text-shadow:none!important}
  #overlay .demoComm button.dc-start{padding:9px 24px!important;font-family:var(--font-display)!important;font-size:18px!important;border-radius:11px!important;line-height:1.15!important;
    background:linear-gradient(180deg,#fff2c8,#f7c94f)!important;border:3px solid #8a4a12!important;color:#4a2608!important;
    box-shadow:0 5px 0 #6f430f!important;cursor:pointer;text-shadow:none!important}
  #overlay .demoComm button.dc-start:active,#overlay .demoComm button.dc-back:active{transform:translateY(2px)}

  /* ---------- 夜晚委托单（多夜列表，工具写在委托单上） ---------- */
  .demoHome .dh-title b{font-size:17px}
  .demoHome .dh-prog{flex:0 0 auto;padding:2px 8px;border-radius:999px;background:rgba(10,18,28,.78);color:#ffe6ab;font-family:var(--font-ui);font-size:9.5px;line-height:1.35;white-space:nowrap}
  .demoHome .dh-nights{display:flex;flex-wrap:wrap;gap:5px;margin-top:1px}
  .demoHome .dh-night{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:8px;background:rgba(120,80,30,.08);border:1px solid #c9a06a;
    font-family:var(--font-ui);font-size:9.5px;line-height:1.25;color:#5a3a18;white-space:nowrap}
  .demoHome .dh-night i{font-style:normal;padding:0 4px;border-radius:5px;background:#7a2414;color:#fff0c8;font-size:9px;line-height:1.35}
  .demoHome .dh-night .dhn-t{font-size:10px;font-weight:700}
  .demoHome .dh-night .dhn-tool{display:inline-flex;align-items:center;gap:2px;font-style:normal;color:#8a5a28}
  .demoHome .dh-night .dhn-tool img,.demoHome .dh-night .dhn-tool svg{width:12px;height:12px;object-fit:contain;display:block}
  .demoHome .dh-night .dhn-stars{display:inline-flex;align-items:center;gap:0}
  .demoHome .dh-night .dhn-stars img{width:10px;height:10px;object-fit:contain;display:block}
  .demoHome .dh-night .dhn-st{font-size:9px;color:#8a5a28}
  .demoHome .dh-night.cur{border-color:#a15412;background:linear-gradient(180deg,#fff3cf,#ffd98a)}
  .demoHome .dh-night.done{background:rgba(90,150,90,.16);border-color:#7fa56f}
  .demoHome .dh-night.locked{opacity:.62;filter:grayscale(.35)}

  .demoComm .dc-sheet{width:700px;max-width:94%;max-height:520px;overflow-y:auto}
  .demoComm .dc-nights{display:flex;flex-direction:column;gap:8px;margin-top:4px}
  .demoComm .dc-night{padding:7px 10px;border-radius:12px;background:linear-gradient(180deg,#fffdf5,#f3e6c8);border:2px solid #b9935f;box-shadow:0 2px 0 rgba(185,147,95,.35)}
  .demoComm .dc-night.locked{opacity:.78;filter:saturate(.72)}
  .demoComm .dcn-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
  .demoComm .dcn-no{flex:0 0 auto;padding:1px 8px;border-radius:999px;background:#7a2414;color:#fff0c8;border:1.5px solid #33200e;font-family:var(--font-display);font-size:13px;line-height:1.3}
  .demoComm .dcn-title{font-family:var(--font-display);font-weight:400;font-size:19px;line-height:1.05;color:#46290f;letter-spacing:.02em}
  .demoComm .dcn-tool{display:inline-flex;align-items:center;gap:4px;padding:2px 8px 2px 5px;border-radius:999px;background:rgba(10,18,28,.82);border:1.5px solid #16283a;
    color:#ffeec2;font-family:var(--font-ui);font-size:10px;line-height:1.4;white-space:nowrap}
  .demoComm .dcn-tool em{font-style:normal}
  .demoComm .dcn-tool img,.demoComm .dcn-tool svg{width:17px;height:17px;object-fit:contain;display:block;flex:0 0 auto}
  .demoComm .dcn-tool.unowned{background:#3a4350;border-color:#101820;color:#dfe6ee}
  .demoComm .dcn-stars{display:inline-flex;align-items:center;gap:0;margin-left:auto}
  .demoComm .dcn-stars img{width:14px;height:14px;object-fit:contain;display:block}
  #overlay .demoComm .dcn-desc{margin:3px 0 4px!important;font-family:var(--font-ui);font-size:11px!important;line-height:1.38!important;color:#654725!important;
    display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .demoComm .dcn-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .demoComm .dcn-meta{flex:1 1 auto;min-width:0;display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-family:var(--font-ui);font-size:10px;color:#87653c}
  .demoComm .dcn-meta span{white-space:nowrap}
  .demoComm .dcn-order{padding:1px 6px;border-radius:999px;background:linear-gradient(180deg,#a53b22,#7a2414);color:#fff0c8;font-size:9.5px;line-height:1.4;box-shadow:0 0 8px rgba(255,120,60,.35)}
  #overlay .demoComm button.dcn-go{flex:0 0 auto;margin-left:auto;padding:6px 15px!important;font-family:var(--font-display)!important;font-size:15px!important;line-height:1.15;border-radius:10px!important;
    background:linear-gradient(180deg,#fff2c8,#f7c94f)!important;border:2.5px solid #8a4a12!important;color:#4a2608!important;
    box-shadow:0 3px 0 #6f430f!important;cursor:pointer;text-shadow:none!important;white-space:nowrap}
  #overlay .demoComm button.dcn-go:active{transform:translateY(2px);box-shadow:0 1px 0 #6f430f!important}
  #overlay .demoComm button.dcn-go.locked{background:linear-gradient(180deg,#cfd5dc,#9ba7b3)!important;border-color:#4b5663!important;color:#2c3744!important;
    box-shadow:0 3px 0 #3a4552!important;font-family:var(--font-ui)!important;font-size:10.5px!important;font-weight:700!important;padding:6px 10px!important;cursor:not-allowed}
  .demoComm .dcn-revisit{display:flex;align-items:flex-start;gap:6px;margin-top:5px;padding:3px 7px;border-radius:7px;background:linear-gradient(180deg,#ffe6c4,#ffd3a0);
    border:1.5px solid #b4501c;color:#5a2408;font-family:var(--font-ui);font-size:10px;line-height:1.35}
  .demoComm .dcn-revisit b{flex:0 0 auto;font-family:var(--font-display);font-weight:400;font-size:10px;padding:0 5px;border-radius:5px;background:#a53b22;color:#fff0c8;line-height:1.4}
  .demoComm .dc-hint{font-family:var(--font-ui);font-size:10px;color:#87653c;text-align:right;line-height:1.3}

  /* ---------- 新委托簿（列表 → 详情 → 接单） ---------- */
  .demoHome .dh-dispatch{position:absolute;left:20px;top:108px;width:654px;height:404px;box-sizing:border-box;z-index:3;
    display:flex;flex-direction:column;padding:9px 13px 8px;border-radius:14px;
    background:linear-gradient(180deg,rgba(247,235,211,.97),rgba(232,214,180,.97));border:2.5px solid #33200e;
    box-shadow:0 5px 0 #101c2c,0 12px 22px rgba(0,0,0,.45);color:#3c2a16}
  .demoHome .dh-disp-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-bottom:4px;border-bottom:1px solid rgba(75,59,40,.25)}
  #overlay .demoHome .dh-disp-head h2{margin:0!important;font-family:var(--font-display)!important;font-weight:400!important;font-size:20px!important;line-height:1.1!important;color:#46290f!important;letter-spacing:.05em;text-shadow:none!important}
  .demoHome .dh-disp-head span{font-family:var(--font-ui);font-size:10px;color:#7a5c3a}
  .demoHome .dh-places{display:flex;gap:8px;margin-top:8px}
  #overlay .demoHome button.dh-place{position:relative;flex:1 1 0;min-width:0;height:64px;margin:0;padding:7px 10px 6px!important;border-radius:9px!important;cursor:pointer;text-align:left;overflow:hidden;
    background:#233741 var(--place-bg) center 55%/cover no-repeat!important;border:2px solid #7b5c3c!important;color:#fff4e1!important;
    box-shadow:0 2px 0 rgba(60,40,20,.45)!important;display:flex;flex-direction:column;justify-content:flex-end;gap:1px;text-shadow:0 2px 3px rgba(0,0,0,.85)!important}
  #overlay .demoHome button.dh-place::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(19,28,38,.16),rgba(15,21,28,.82));z-index:0}
  .demoHome .dh-place strong,.demoHome .dh-place small,.demoHome .dh-place-badge{position:relative;z-index:1}
  .demoHome .dh-place strong{display:block;font-family:var(--font-display);font-weight:400;font-size:17px;line-height:1.05}
  .demoHome .dh-place small{display:block;font-family:var(--font-ui);font-size:10px;color:#ecdcc2;line-height:1.15}
  #overlay .demoHome button.dh-place.on{border-color:#fff2d4!important;outline:2px solid #a15412;outline-offset:-3px;box-shadow:0 0 0 2px #a36e47,0 2px 0 rgba(60,40,20,.45)!important}
  #overlay .demoHome button.dh-place.locked{filter:saturate(.55) brightness(.85)}
  .demoHome .dh-place-badge{position:absolute;right:6px;top:6px;padding:1px 6px;border-radius:5px;background:#ebcb96;color:#3b291a;font-family:var(--font-ui);font-size:9.5px;line-height:1.45;font-weight:700;text-shadow:none}
  .demoHome .dh-place.locked .dh-place-badge{background:#1b2630;color:#dfe6ee}
  .demoHome .dh-region{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-top:6px;padding:0 1px 2px;font-family:var(--font-ui);font-size:10px;color:#6f5940}
  .demoHome .dh-region strong{font-family:var(--font-display);font-weight:400;font-size:15px;color:#49382b}
  .demoHome .dh-case-list{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:4px;overflow:auto}
  #overlay .demoHome button.dh-case{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:8px;width:100%;min-height:42px;margin:0;padding:3px 9px 3px 3px!important;border-radius:7px!important;cursor:pointer;text-align:left;
    background:#faf0dd!important;border:1px solid #d6c3a8!important;color:#273139!important;box-shadow:none!important;text-shadow:none!important}
  #overlay .demoHome button.dh-case:hover{background:#fff7e9!important;border-color:#5f7279!important}
  #overlay .demoHome button.dh-case.ready{border-left:4px solid #ad6d37!important;padding-left:0!important}
  #overlay .demoHome button.dh-case.locked{background:#e8dac5!important;filter:saturate(.7)}
  .demoHome .dh-case-thumb{position:relative;width:34px;height:34px;border-radius:6px;background-size:cover;background-position:center 22%;border:1px solid rgba(80,60,40,.35);overflow:hidden}
  .demoHome .dh-case-thumb i{position:absolute;left:0;right:0;bottom:0;font-style:normal;font-family:var(--font-ui);font-size:7.5px;line-height:1.4;text-align:center;background:rgba(16,24,34,.78);color:#ffe6ab}
  .demoHome .dh-case-info{min-width:0;display:flex;flex-direction:column;gap:1px}
  .demoHome .dh-case-info strong{font-family:var(--font-display);font-weight:400;font-size:15px;line-height:1.05;color:#2f2418;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-case-info small{font-family:var(--font-ui);font-size:9.5px;line-height:1.2;color:#665c50;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-case-state{font-family:var(--font-ui);font-size:11px;font-weight:700;white-space:nowrap;color:#5d5a54;display:flex;align-items:center;gap:5px}
  .demoHome .dh-case-state.ready{color:#83451d}
  .demoHome .dh-case-state.done{color:#396250;flex-direction:column;gap:1px;align-items:flex-end;font-size:9.5px}
  .demoHome .dh-stars{display:inline-flex;align-items:center;gap:0}
  .demoHome .dh-stars img{width:11px;height:11px;object-fit:contain;display:block}
  .demoHome .dh-workshop{top:108px!important;height:404px!important}
  .demoHome .dh-veil{position:absolute;inset:0;z-index:9;display:grid;place-items:center;background:rgba(5,10,18,.62);backdrop-filter:blur(2px)}
  .demoHome .dh-brief{width:610px;max-width:88%;box-sizing:border-box;padding:16px 20px 14px;border-radius:14px;background:linear-gradient(180deg,#fdf6e3,#efdfbc);border:3px solid #33200e;box-shadow:0 8px 0 #101c2c,0 18px 34px rgba(0,0,0,.55);color:#3c2a16;font-family:var(--font-ui)}
  .demoHome .dh-brief-head{display:flex;align-items:center;gap:13px}
  .demoHome .dh-brief-portrait{width:78px;height:78px;object-fit:cover;object-position:center 22%;border-radius:9px;border:2px solid #33200e;background:#d5c3a4;flex:0 0 auto}
  .demoHome .dh-brief-title{min-width:0}
  .demoHome .dh-brief-title span{display:block;font-size:11.5px;color:#7a5630;letter-spacing:.04em}
  #overlay .demoHome .dh-brief-title h2{margin:2px 0 0!important;font-family:var(--font-display)!important;font-weight:400!important;font-size:27px!important;line-height:1.08!important;color:#46290f!important;letter-spacing:.03em;text-shadow:none!important}
  .demoHome .dh-brief-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}
  .demoHome .dh-brief-tool{display:inline-flex;align-items:center;gap:4px;padding:3px 9px 3px 5px;border-radius:999px;background:rgba(10,18,28,.86);border:1.5px solid #16283a;color:#ffeec2;font-size:10.5px;line-height:1.4;white-space:nowrap}
  .demoHome .dh-brief-tool em{font-style:normal}
  .demoHome .dh-brief-tool img,.demoHome .dh-brief-tool svg{width:17px;height:17px;object-fit:contain;display:block}
  .demoHome .dh-brief-tool.off{background:#4b5663;border-color:#2a323c;color:#e4e9ef}
  .demoHome .dh-brief-meta{font-size:10.5px;color:#7a5630}
  #overlay .demoHome .dh-brief-desc{margin:8px 0 0!important;font-family:var(--font-ui)!important;font-size:12.5px!important;line-height:1.55!important;color:#4f3b24!important}
  .demoHome .dh-brief-goals{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px;padding:8px 9px;border-radius:8px;background:rgba(180,140,90,.14);border:1px dashed rgba(140,100,50,.45)}
  .demoHome .dh-brief-goals span{font-size:10px;line-height:1.3;color:#5d4528;padding:1px 7px;border-radius:999px;background:rgba(255,248,230,.75);border:1px solid rgba(160,125,80,.45);white-space:nowrap}
  .demoHome .dh-brief-revisit{margin-top:8px;padding:6px 9px;border-radius:8px;background:linear-gradient(180deg,#ffe6c4,#ffd3a0);border:1.5px solid #b4501c;color:#5a2408;font-size:10.5px;line-height:1.4}
  .demoHome .dh-brief-revisit b{display:inline-block;margin-right:5px;padding:0 6px;border-radius:5px;background:#a53b22;color:#fff0c8;font-family:var(--font-display);font-weight:400;font-size:10px;line-height:1.5}
  .demoHome .dh-brief-lock{margin-top:8px;padding:6px 9px;border-radius:8px;background:rgba(90,100,112,.14);border:1px solid rgba(90,100,112,.4);font-size:11px;line-height:1.4;color:#3f4a57}
  .demoHome .dh-brief-actions{display:flex;align-items:center;justify-content:flex-end;gap:9px;margin-top:12px}
  #overlay .demoHome button.dh-brief-back{padding:8px 15px!important;font-family:var(--font-ui)!important;font-size:12.5px!important;border-radius:9px!important;line-height:1.2!important;
    background:linear-gradient(180deg,#efe6d0,#cdbb98)!important;border:2px solid #8a7550!important;color:#3a2c14!important;box-shadow:0 3px 0 #6b5a3a!important;cursor:pointer;text-shadow:none!important}
  #overlay .demoHome button.dh-brief-go{padding:8px 22px!important;font-family:var(--font-display)!important;font-size:16px!important;border-radius:10px!important;line-height:1.15!important;
    background:linear-gradient(180deg,#fff2c8,#f7c94f)!important;border:2.5px solid #8a4a12!important;color:#4a2608!important;box-shadow:0 4px 0 #6f430f!important;cursor:pointer;text-shadow:none!important}
  #overlay .demoHome button.dh-brief-go:active,#overlay .demoHome button.dh-brief-back:active{transform:translateY(2px)}
  #overlay .demoHome button.dh-brief-go:disabled{background:linear-gradient(180deg,#cfd5dc,#9ba7b3)!important;border-color:#4b5663!important;color:#2c3744!important;box-shadow:0 3px 0 #3a4552!important;cursor:not-allowed;font-family:var(--font-ui)!important;font-size:12px!important;font-weight:700!important}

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

  /* ---------- 按委托人分类的委托簿 ---------- */
  .demoHome .dh-disp-head{align-items:center}
  #overlay .demoHome button.dh-cback{padding:4px 9px!important;border-radius:999px!important;font-family:var(--font-ui)!important;font-size:10px!important;font-weight:700!important;line-height:1.2!important;cursor:pointer;
    background:linear-gradient(180deg,#efe6d0,#d8c8a6)!important;border:1.5px solid #8a7550!important;color:#3a2c14!important;box-shadow:0 2px 0 #6b5a3a!important;white-space:nowrap;text-shadow:none!important}
  #overlay .demoHome button.dh-cback:active{transform:translateY(1px)}
  .demoHome .dh-crumb{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}
  .demoHome .dh-crumb strong{font-family:var(--font-display);font-weight:400;font-size:16px;line-height:1.05;color:#46290f;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-crumb span{font-family:var(--font-ui);font-size:9.5px;line-height:1.15;color:#7a5c3a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #overlay .demoHome button.dh-testbtn{padding:4px 9px!important;border-radius:999px!important;font-family:var(--font-ui)!important;font-size:9.5px!important;font-weight:700!important;line-height:1.2!important;cursor:pointer;white-space:nowrap;text-shadow:none!important;
    background:linear-gradient(180deg,#e4dccb,#c9bfa8)!important;border:1.5px solid #7d725e!important;color:#3f3628!important;box-shadow:0 2px 0 #5d5442!important}
  #overlay .demoHome button.dh-testbtn.on{background:linear-gradient(180deg,#c8f3dd,#6fd4ae)!important;border-color:#1f6b54!important;color:#0b3227!important;box-shadow:0 2px 0 #154a3a!important}
  #overlay .demoHome button.dh-testbtn:active{transform:translateY(1px)}
  .demoHome .dh-clients{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;margin-top:8px;overflow:hidden}
  #overlay .demoHome button.dh-client{position:relative;flex:1 1 0;min-height:0;width:100%;margin:0;padding:0!important;border-radius:12px!important;overflow:hidden;cursor:pointer;text-align:left;display:flex;align-items:center;gap:0;
    background:linear-gradient(180deg,#fdf6e3,#f1e0bd)!important;border:2px solid #b9935f!important;color:#3c2a16!important;box-shadow:0 3px 0 rgba(120,90,50,.45)!important;transition:transform .08s,filter .12s;text-shadow:none!important}
  #overlay .demoHome button.dh-client:hover{filter:brightness(1.04);border-color:#8d6a3c!important}
  #overlay .demoHome button.dh-client:active{transform:translateY(2px)}
  #overlay .demoHome button.dh-client.gun{border-color:#7fb9a6!important}
  .demoHome .dh-client-bg{position:absolute;inset:0;z-index:0;background-size:cover;background-position:center 55%;opacity:.26;filter:saturate(.9)}
  .demoHome .dh-client::after{content:'';position:absolute;inset:0;z-index:0;background:linear-gradient(90deg,rgba(253,246,227,.94) 34%,rgba(253,246,227,.58) 66%,rgba(253,246,227,.78))}
  .demoHome .dh-client.gun::after{background:linear-gradient(90deg,rgba(240,250,247,.94) 34%,rgba(240,250,247,.56) 66%,rgba(240,250,247,.78))}
  .demoHome .dh-client-portrait{position:relative;z-index:1;flex:0 0 82px;width:82px;height:calc(100% - 12px);margin:6px 10px 6px 6px;object-fit:cover;object-position:center 20%;border-radius:9px;border:2px solid #33200e;background:#d5c3a4;box-sizing:border-box}
  .demoHome .dh-client-info{position:relative;z-index:1;flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px;padding:6px 0}
  .demoHome .dh-client-info em{font-style:normal;font-family:var(--font-ui);font-size:10px;line-height:1.15;color:#7a5630;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-client-info strong{font-family:var(--font-display);font-weight:400;font-size:22px;line-height:1.05;color:#3c2a16;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-client-nights{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px}
  .demoHome .dcn-pill{padding:1px 7px;border-radius:999px;font-family:var(--font-ui);font-size:9px;line-height:1.45;white-space:nowrap;border:1px solid #c9a06a;background:rgba(120,80,30,.08);color:#5a3a18}
  .demoHome .dcn-pill.ready{border-color:#a15412;background:linear-gradient(180deg,#fff3cf,#ffd98a);color:#5a300c}
  .demoHome .dcn-pill.done{border-color:#7fa56f;background:rgba(90,150,90,.18);color:#33573a}
  .demoHome .dcn-pill.locked{opacity:.62;color:#6b6458}
  .demoHome .dh-client-side{position:relative;z-index:1;flex:0 0 auto;display:flex;flex-direction:column;align-items:flex-end;gap:6px;padding:0 11px 0 4px}
  .demoHome .dh-client-side small{font-family:var(--font-ui);font-size:9px;line-height:1.2;color:#7a5c3a;white-space:nowrap}
  .demoHome .dh-cbadge{padding:2px 8px;border-radius:999px;font-family:var(--font-ui);font-size:10px;font-weight:700;line-height:1.35;white-space:nowrap;border:1.5px solid transparent}
  .demoHome .dh-cbadge.new{background:linear-gradient(180deg,#ffd27e,#f0a23f);border-color:#8a4a12;color:#4a2608;box-shadow:0 2px 0 rgba(110,60,15,.5)}
  .demoHome .dh-cbadge.lock{background:#677280;border-color:#3a4450;color:#eef2f6}
  .demoHome .dh-cbadge.done{background:#9fc89a;border-color:#3f6b45;color:#1c3a22}
  .demoHome .dh-cbadge.wait{background:#8fb3c9;border-color:#3f6177;color:#12303f}
  .demoHome .dh-cnights{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:6px;margin-top:7px;overflow-y:auto}
  .demoHome .dh-cnights .dh-oc{flex:1 1 0;min-height:66px;max-height:92px;height:auto!important}
  .demoHome .dh-oc.gun.fresh{border-left-color:#2f8f78!important}
  #overlay .demoHome button.dh-oc.locked{opacity:.86;filter:saturate(.6)}
  .demoHome .dh-oc-req{font-family:var(--font-ui);font-size:8.5px;line-height:1.2;color:#9a3a2a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .demoHome .dh-oc-state.lock{font-size:9.5px;color:#6a7078}

  /* ---------- 工具间三卡压缩与夜视蚊枪配色 ---------- */
  .demoHome .ws-list{gap:6px;padding-top:6px}
  .demoHome .ws-tool{padding:6px 8px;gap:2px}
  .demoHome .ws-top{gap:6px}
  .demoHome .ws-ic{flex:0 0 28px;width:28px;height:28px;border-radius:8px}
  .demoHome .ws-ic img,.demoHome .ws-ic svg{width:20px;height:20px}
  .demoHome .ws-name b{font-size:14px}
  .demoHome .ws-name em{font-size:8.5px;line-height:1.15}
  .demoHome .ws-desc{min-height:0;font-size:9px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
  .demoHome .ws-desc.ws-eff{min-height:0;font-size:9px;line-height:1.32;-webkit-line-clamp:2}
  .demoHome .ws-next{min-height:0;font-size:8.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #overlay .demoHome button.ws-btn{padding:4px 6px!important;font-size:11.5px!important;line-height:1.15!important}
  .demoHome .ws-tool.gun{border-color:rgba(142,240,200,.38)}
  .demoHome .ws-tool.gun .ws-lv{background:#1c6b58;border-color:#b8f5df}
  .demoHome .ws-tool.gun .ws-desc.ws-eff{color:#c8f5e6}
  #overlay .demoHome .ws-tool.gun button.ws-btn{background:linear-gradient(180deg,#d6fff3,#7fe0c0)!important;border-color:#1c6b58!important;color:#0b342a!important;box-shadow:0 3px 0 #0d4a3b!important}
  #overlay .demoHome .ws-tool.gun button.ws-btn:active{box-shadow:0 1px 0 #0d4a3b!important}
  .demoHome .sk-panel.gun{border-color:rgba(142,240,200,.55)}
  .demoHome .sk-panel.gun .sk-ptitle h2{color:#c8f5e6!important}
  .demoHome .sk-panel.gun .sk-canvas{border-color:rgba(142,240,200,.22)}
  .demoHome .sk-panel.gun .sk-root{background:linear-gradient(180deg,#1f5248,#12332d);border-color:rgba(170,246,220,.6);color:#c8f5e6}
  .demoHome .sk-panel.gun .sk-pill.lit{background:linear-gradient(180deg,#9ef0d3,#4fbf9c);border-color:#dcfff4;color:#083026}
  .demoHome .sk-panel.gun .sk-pill.lit i{color:#0d463a}
  .demoHome .sk-panel.gun button.sk-node.lit{background:linear-gradient(180deg,#9ef0d3,#4fbf9c);border-color:#dcfff4;color:#083026;box-shadow:0 2px 0 rgba(10,58,46,.7)!important}
  .demoHome .sk-panel.gun button.sk-node.next{background:linear-gradient(180deg,#28695a,#174238);border-color:#a5f0d7;color:#eafff8;box-shadow:0 3px 0 #0d2b25!important}
  .demoHome .sk-panel.gun .sk-sum b{color:#c8f5e6}

  /* ---------- 第四委托人音乐人 / 节拍诱蚊盒配色 + 四卡压缩 ---------- */
  .demoHome .dh-clients{gap:6px;margin-top:6px}
  #overlay .demoHome button.dh-client{flex:1 1 0}
  .demoHome .dh-client-portrait{flex:0 0 72px;width:72px;margin:4px 8px 4px 4px}
  .demoHome .dh-client-info{gap:2px;padding:4px 0}
  .demoHome .dh-client-info em{font-size:9.5px}
  .demoHome .dh-client-info strong{font-size:20px}
  .demoHome .dh-client-nights{gap:3px;margin-top:1px}
  .demoHome .dcn-pill{font-size:8.6px;padding:0 6px;line-height:1.5}
  .demoHome .dh-client-side{gap:4px;padding:0 9px 0 4px}
  #overlay .demoHome button.dh-client.beat{border-color:#d98ab4!important}
  .demoHome .dh-client.beat::after{background:linear-gradient(90deg,rgba(253,238,247,.94) 34%,rgba(253,238,247,.56) 66%,rgba(253,238,247,.78))}
  #overlay .demoHome button.dh-oc.beat.fresh{border-left-color:#b8478f!important}
  .demoHome .dh-workshop{padding:7px 8px 8px!important}
  .demoHome .ws-head{padding-bottom:4px!important}
  .demoHome .ws-list{gap:4px!important;padding-top:4px!important}
  .demoHome .ws-tool{padding:4px 7px!important;gap:1px!important}
  .demoHome .ws-ic{flex:0 0 24px!important;width:24px!important;height:24px!important;border-radius:7px!important}
  .demoHome .ws-ic img,.demoHome .ws-ic svg{width:18px!important;height:18px!important}
  .demoHome .ws-name b{font-size:13px!important}
  .demoHome .ws-name em{font-size:8px!important}
  .demoHome .ws-desc,.demoHome .ws-desc.ws-eff{font-size:8.6px!important;line-height:1.26!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;display:-webkit-box;overflow:hidden}
  .demoHome .ws-next{font-size:8.2px!important;line-height:1.2!important}
  #overlay .demoHome button.ws-btn{padding:3px 6px!important;font-size:11px!important;line-height:1.1!important}
  .demoHome .ws-tool.beat{border-color:rgba(255,150,210,.38)}
  .demoHome .ws-tool.beat .ws-lv{background:#8a2f6b;border-color:#ffc6e6}
  .demoHome .ws-tool.beat .ws-desc.ws-eff{color:#ffd4ec}
  .demoHome .ws-tool.beat.unowned .ws-next{white-space:normal!important;display:-webkit-box!important;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
  #overlay .demoHome .ws-tool.beat button.ws-btn{background:linear-gradient(180deg,#ffe0f2,#f59bd4)!important;border-color:#8a2f6b!important;color:#3c0a2c!important;box-shadow:0 3px 0 #5e1c47!important}
  #overlay .demoHome .ws-tool.beat button.ws-btn:active{box-shadow:0 1px 0 #5e1c47!important}
  .demoHome .sk-panel.beat{border-color:rgba(255,150,210,.55)}
  .demoHome .sk-panel.beat .sk-ptitle h2{color:#ffd4ec!important}
  .demoHome .sk-panel.beat .sk-canvas{border-color:rgba(255,150,210,.22)}
  .demoHome .sk-panel.beat .sk-root{background:linear-gradient(180deg,#5c2450,#35122d);border-color:rgba(255,180,225,.6);color:#ffd4ec}
  .demoHome .sk-panel.beat .sk-pill.lit{background:linear-gradient(180deg,#ffb4e0,#d968b4);border-color:#ffe2f3;color:#3c0a2c}
  .demoHome .sk-panel.beat .sk-pill.lit i{color:#5e1c47}
  #overlay .demoHome .sk-panel.beat button.sk-node.lit{background:linear-gradient(180deg,#ffb4e0,#d968b4)!important;border-color:#ffe2f3!important;color:#3c0a2c!important;box-shadow:0 2px 0 rgba(70,14,52,.7)!important}
  #overlay .demoHome .sk-panel.beat button.sk-node.next{background:linear-gradient(180deg,#74305f,#481d3c)!important;border-color:#ffb4e0!important;color:#fff0fa!important;box-shadow:0 3px 0 #2e0f26!important}
  #overlay .demoHome .sk-panel.beat button.sk-node.next:hover{border-color:#fff2f8!important;filter:brightness(1.1)}
  #overlay .demoHome .sk-panel.beat button.sk-node.next.poor{background:#4a3a44!important;border-color:#8a6f80!important;color:#d9c2cf!important}
  .demoHome .sk-panel.beat .sk-sum b{color:#ffd4ec}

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

  // 启动即展示首页委托簿
  applyScene(LEVELS[0]);
  window.__SERVICE_GOALS = LEVELS[0].goals;
  showHome();
})();
