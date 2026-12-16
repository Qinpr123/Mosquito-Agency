// 所有可调数值集中在这里。改这里，不要改散落在各文件里的数字。
// 数值依据：精简策划案 P0 起始假设（误伤-4、吸血-2.5/秒、冷却0.4、吸血最多4秒）。
const CONFIG = {
  // —— 睡眠与胜负 ——
  sleep: 100,          // 初始睡眠值，归零立即失败（不设误伤保底）
  wrong: 4,            // 每次误伤扣除睡眠值
  bitePerSec: 2.5,     // 每只蚊吸血每秒扣除睡眠值
  biteSeconds: 4,      // 蚊子落到皮肤后吸血多久起飞

  // —— 攻击 ——
  cooldownHand: 0.4,    // 手拍冷却（文档 0.4 秒）
  cooldownRacket: 0.48, // 电蚊拍冷却（P1 再调）
  cooldownSlipper: 0.75,// 拖鞋冷却（投掷类，略长）
  handRadius: 19,       // 手拍命中半径（逻辑像素）
  racketRadius: 47,     // 电蚊拍命中半径
  slipperRadius: 36,    // 拖鞋落点命中半径

  // —— 拖鞋投掷（六种攻击原型之「投掷」）——
  slipper: {
    speed: 900,     // 飞行速度（像素/秒）
    range: 240,     // 最远投掷距离
    damage: 2,      // 落地伤害（装甲蚊也一下能砸死，投掷是高风险高回报）
  },

  // —— 摇杆 ——
  joystick: {
    speed: 170,     // 满推速度（像素/秒）——比旧版 145 稍快，依旧便于微调站位
    deadzone: 0.14, // 中心死区：避免手指微抖导致漂移
    curve: 0.527,   // 15px 推程约 105，推满 170
    min: 120,       // 灵敏度滑块下限
    max: 640,       // 灵敏度滑块上限
  },

  // —— 蚊子行为 ——
  mosquito: {
    houseSpeed: 34,     // 家蚊飞行速度
    flowerSpeed: 64,    // 花蚊飞行速度（明显快于家蚊）
    flowerJuke: 46,     // 花蚊左右乱窜的横向速度
    flowerJukeMin: 0.26,// 花蚊变向间隔下限（秒）
    flowerJukeMax: 0.56,// 花蚊变向间隔上限（秒）
    alertSeconds: 0.65, // 落地前预警时长（红环出现到开始吸血）
    senseRadius: 65,    // 察觉工具的距离
    escapeDelay: 0.32,  // 察觉后的反应延迟
    escapeSeconds: 0.42,// 躲避持续时长
    escapeSpeed: 115,   // 躲避速度
    evadeDistance: 55,  // 躲避位移距离
    evadeSpeed: 55,     // 只有工具在「动」时蚊子才躲；静止的手不该变成隐形盾牌
  },

  // —— 波次与生成 ——
  waves: {
    perWave: 8,                      // 每波生成多少只（按生成数推进波次，保证三波都跑到）
    count: 3,                        // 一共几波
    total: 24,                       // = perWave × count；生成完且清空 = 胜利
    spawnInterval: [1.8, 1.35, 1.0], // 第 1/2/3 波每只的生成间隔（秒）
    maxAlive: 24,                    // 同时在场蚊子上限
  },

  // —— 静止压皮肤 ——（防止把手停在客户脸上当无敌盾）
  hover: {
    seconds: 0.9,   // 攻击圈持续压在皮肤上多久算「碰到人」
    damage: 4,      // 与攻击误伤同值
  },

  // —— 炸弹蚊 ——
  bomb: {
    radius: 95,       // 爆炸波及范围
    maxChain: 6,      // 一次最多连锁炸死几只，防止全屏清空
    hurtSleep: 8,     // 在客户身边引爆的误伤扣分
  },

  // —— 捕蚊钩（摇杆调角度，按「钩」发射并抓回）——
  hook: {
    anchorX: 480,        // 绞盘锚点
    anchorY: 478,
    range: 540,          // 最远伸出距离
    speedOut: 440,       // 伸出速度（像素/秒，放慢便于瞄准与读招）
    speedBack: 450,      // 空钩收回速度
    speedBackCarry: 410, // 抓中后收回速度（基础收线调快，避免手忙脚乱）
    grabRadius: 28,      // 钩头抓取判定半径
    releaseCooldown: 0.22, // 收钩后的短暂冷却
    aimSpeed: 1.6,       // 最大瞄准角速度（弧度/秒，键盘与摇杆共用上限）
    aimMinScale: 0.35,   // 摇杆轻推时的最低角速度比例
  },

  // —— 夜视蚊枪（对门客厅第2夜停电夜）：无光源，靠夜视轮廓找蚊子，限时清光 ——
  // 常规视角初始夜视范围较小，需要移动准星寻找；第一次按「射」放大瞄准，第二次按「射」开火。
  gun: {
    moveSpeed: 175,       // 准星移动速度（像素/秒）
    visionRadius: 64,     // 常规视角初始夜视轮廓半径（范围小，难度放在寻找上）
    aimZoom: 1.55,        // 放大瞄准倍率
    aimSway: 2.0,         // 瞄准时准星轻微晃动（像素）
    hitRadius: 21,        // 射击命中判定半径（小蚊也留一点容错）
    shootCooldown: 0.32,  // 射击后的冷却（缩短一点，连射更爽）
    scareRadius: 132,     // 打偏时惊飞附近蚊子的半径
    scareDuration: 0.36,  // 惊飞后换位躲藏耗时
    minY: 104,            // 准星可达最高点（避开顶栏）
    rippleTime: 0.82,     // 声纹持续时间（秒）
    scopeMax: 100,        // 镜头电量上限
    scopeDrain: 20,       // 放大时每秒耗电（满电约 5 秒）
    scopeRegen: 22,       // 关镜后每秒回电（约 4.5 秒回满）
    scopeCooldown: 1.0,   // 电量耗尽后的强制冷却（秒），期间不能放大
    scopeMinOpen: 12,     // 电量低于此值不能再次放大
  },

  // —— 停电夜找茬与射击反馈 ——
  blackout: {
    lensRadius: 246,      // 放大镜片半径（屏幕像素）：只有镜片里的蚊子清晰可见
    scanRadius: 26,       // 常规视角准星贴近拟态隐身蚊的识别范围
    scanTime: 0.6,        // 准星贴近并停留识别拟态蚊子所需时间（秒）
    sightTime: 0.5,       // 显形小蚊在夜视扫描圈内持续停留确认所需时间（秒），快速扫过只会留下淡影
    bombRevealTime: 1.5,  // 炸弹蚊引爆闪光持续（秒）
    bombRevealRadius: 285,// 炸弹闪光照明半径
    noiseGuard: 8,        // 发声物保护圈外扩（像素）：蚊子在此圈内时开火会误击发声物
    hiddenRadius: 30,     // 镜片对准隐藏物时的拾取判定半径（世界坐标）
    hiddenTime: 0.4,      // 镜片对准隐藏物停留多久拾取（秒）
  },

  // —— 隐身蚊（type 8）：停电夜客厅专属，不咬人；静止拟态 ——
  // 只有偶尔长距离换位才发出声纹；静止时只留极淡折射雾晕与偶发微光，开镜放大才看得清。
  stealth: {
    driftX: 13,          // 原位小范围活动横向幅度
    driftY: 9,           // 原位小范围活动纵向幅度
    driftFreqX: 1.35,    // 横向活动频率
    driftFreqY: 1.65,    // 纵向活动频率
    driftWobble: 0.28,   // 叠加高频小幅摆动比例
    showMin: 1.6,        // 解除拟态、可被夜视轮廓看到的时长下限（秒）
    showMax: 2.6,
    cloakMin: 2.4,       // 拟态隐身时长下限
    cloakMax: 3.8,
    glintTime: 0.5,      // 开始/结束拟态时的短暂变色显形
    moveMin: 13,         // 下一次长距离换位间隔下限（秒）
    moveMax: 24,
    moveDistMin: 115,    // 长距离换位最短距离（只有长距离移动才发声纹）
    moveDistMax: 190,
    rippleGap: 3.2,      // 两次声纹之间的全局静默间隔，避免一直提示位置
    firstMoveMin: 4.5,   // 第一波长距离换位准备时间
    firstMoveMax: 9.5,
    flyByPad: 18,        // 自然飞过发声物时，外圈航点距保护圈额外留出的像素
    flyByOuter: 34,      // 外圈航点向外扩散的范围（像素）
    flyBySpeedMin: 32,   // 飞过航点的速度下限（像素/秒）
    flyBySpeedMax: 50,
    flyByPassCoolMin: 14, // 两次贴近发声物擦过的间隔下限（秒）
    flyByPassCoolMax: 24,
    roamSpeedMin: 26,    // 自由飞蚊绕家具障碍物巡飞的速度下限（像素/秒）
    roamSpeedMax: 42,
    roamTimeMin: 3.4,    // 在一个障碍物旁逗留的时长下限（秒）
    roamTimeMax: 5.8,
    roamCoolMin: 7,      // 离开障碍物后再次靠过去的间隔下限（秒）
    roamCoolMax: 13,
  },

  // —— 吊钟蚊（type 5）：捕蚊钩专属新蚊型 ——
  // 不叮人，悬在上方小幅轻晃；每隔几秒响铃放出一次声波，不打断就扣睡眠值。
  // 钩中后进入拉锯减速，要连按「钩」把拉锯进度拉满，收线才恢复正常速度。
  pendulum: {
    swayRange: 46,       // 钟摆横向摆幅（像素）
    swayFreq: 1.15,      // 摆频（弧度/秒，约 5.5 秒一个周期，方便新手判断出钩时机）
    firstRing: 5.6,      // 第一次响铃前的准备时间（秒）
    ringInterval: 11.0,  // 之后每次响铃间隔（秒）
    ringWindup: 1.35,    // 声波扩散到命中客户的时长（秒）
    waveSleep: 5,        // 声波命中扣除的睡眠值
    tugSeconds: 1.35,    // 被钩中后的拉锯总量（连按「钩」逐步耗掉）
    mashStep: 0.21,      // 每次连按削掉的拉锯量（约 7 下拉稳）
    tugMinMul: 0.72,     // 拉锯期收线速度下限
    reward: 3,           // 击杀金币
  },

  // —— 分裂蚊（type 4）——
  split: {
    splits: 2,        // 被击中后分裂成几只
    childSpeed: 44,   // 子蚊速度（比普通家蚊略快）
    childOffset: 16,  // 子蚊从母体分裂后的初始偏移
  },

  // —— 节拍诱蚊盒（音乐人委托专属工具）——
  // 三件旧镜零件拼成：节拍响时在选中装置上按「拍」吞蚊；错拍/漏拍/拍错装置会吵醒音乐人。
  beat: {
    bpm: 84,             // 默认速度（每拍间隔 = 60/bpm）
    preBeats: 4,         // 曲目开头起拍倒数的预备拍数
    waveGapBeats: 2,     // 乐段之间的休止拍数
    perfectWindow: 0.10, // 完美判定窗口（秒，乘以技能容错）
    goodWindow: 0.20,    // 合格判定窗口（秒）
    missWindow: 0.34,    // 超过此偏差仍没拍中即算漏拍（秒）
    perfectSleep: 0,     // 完美不扣睡眠
    missSleep: 6,        // 漏拍扣睡眠
    wrongSleep: 4,       // 空拍/拍错装置扣睡眠
    holdBreakSleep: 4,   // 长按蚊子提前松手扣睡眠
    holdWindow: 0.22,    // 长按提前松开/过晚开始按下的容错（秒）
    coinBase: 1,         // 普通蚊子基础金币（沿用 die）
    // 装置落点：放在天台录音棚的真实陈设上（混音台顶 / 沙发靠背 / 地毯前缘）
    // 1/2/3/4 台的前缀保持一致，乐段增加装置时原有盒不挪位
    layouts: {
      1: [[405, 252]],
      2: [[405, 252], [642, 238]],
      3: [[405, 252], [642, 238], [520, 428]],
      4: [[405, 252], [642, 238], [300, 430], [560, 425]],
    },
  },

  // —— 对具槽 ——
  slots: {
    max: 2,                 // 出诊前最多带几件（策划：初始 2 格）
    placeSpeed: 0.25,       // 放置类道具预览时的游戏速度倍率
  },
  items: {
    lamp: { cost: 12,  life: 5 },    // 诱蚊灯：放置 5 秒，强光聚怪（太长会太简单）
    milk: { cost: 15, sleepGain: 15 }, // 热牛奶：即时，客户安神（睡眠 +15）
  },

  // —— 工具改造（策划 6.3：三刻度 + 一质变）——
  upgrade: {
    tracks: {
      range: {
        name: '范围', desc: '命中圈变大',
        steps: [{ cost: 9, add: 5 }, { cost: 18, add: 5 }, { cost: 30, add: 6 }],
      },
      speed: {
        name: '攻速', desc: '冷却缩短',
        steps: [{ cost: 12, mult: 0.85 }, { cost: 24, mult: 0.85 }],
      },
      damage: {
        name: '伤害', desc: '多打一段',
        steps: [{ cost: 15, add: 1 }, { cost: 33, add: 1 }],
      },
    },
    // 每件工具一个二选一质变，一局内只能选一个方向
    mutations: {
      hand: [
        { id: 'wide', name: '沉掌', desc: '范围 +35%，也更容易误伤' },
        { id: 'swift', name: '快拍', desc: '冷却 -25%' },
      ],
      racket: [
        { id: 'chain', name: '连锁 +2', desc: '电弧多连两只' },
        { id: 'volt', name: '单体高压', desc: '伤害 +1' },
      ],
      slipper: [
        { id: 'heavy', name: '重投', desc: '落点范围 +50%' },
        { id: 'quick', name: '快扔', desc: '冷却 -28%' },
      ],
    },
  },
};
