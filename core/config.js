// 所有可调数值集中在这里。改这里，不要改散落在各文件里的数字。
// 数值依据：精简策划案 P0 起始假设（误伤-8、吸血-2.5/秒、冷却0.4、吸血最多4秒）。
const CONFIG = {
  // —— 睡眠与胜负 ——
  sleep: 100,          // 初始睡眠值，归零立即失败（不设误伤保底）
  wrong: 8,            // 每次误伤扣除睡眠值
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
    speed: 470,     // 工具移动速度（像素/秒）——横屏 960 宽，等比放大保持「2 秒横穿全屏」手感
    deadzone: 0.18, // 中心死区，轻推不误动
    curve: 1.65,    // 响应曲线：>1 轻推慢、推满快
    min: 240,       // 灵敏度滑块下限
    max: 640,       // 灵敏度滑块上限
  },

  // —— 蚊子行为 ——
  mosquito: {
    houseSpeed: 34,     // 家蚊飞行速度
    flowerSpeed: 52,    // 花蚊飞行速度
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
    damage: 8,      // 与攻击误伤同值
  },

  // —— 炸弹蚊 ——
  bomb: {
    radius: 95,       // 爆炸波及范围
    maxChain: 6,      // 一次最多连锁炸死几只，防止全屏清空
    hurtSleep: 8,     // 在客户身边引爆的误伤扣分
  },

  // —— 分裂蚊（type 4）——
  split: {
    splits: 2,        // 被击中后分裂成几只
    childSpeed: 44,   // 子蚊速度（比普通家蚊略快）
    childOffset: 16,  // 子蚊从母体分裂后的初始偏移
  },

  // —— 对具槽 ——
  slots: {
    max: 2,                 // 出诊前最多带几件（策划：初始 2 格）
    placeSpeed: 0.25,       // 放置类道具预览时的游戏速度倍率
  },
  items: {
    lamp: { cost: 8,  life: 5 },    // 诱蚊灯：放置 5 秒，强光聚怪（太长会太简单）
    milk: { cost: 10, sleepGain: 15 }, // 热牛奶：即时，客户安神（睡眠 +15）
  },

  // —— 工具改造（策划 6.3：三刻度 + 一质变）——
  upgrade: {
    tracks: {
      range: {
        name: '范围', desc: '命中圈变大',
        steps: [{ cost: 6, add: 5 }, { cost: 12, add: 5 }, { cost: 20, add: 6 }],
      },
      speed: {
        name: '攻速', desc: '冷却缩短',
        steps: [{ cost: 8, mult: 0.85 }, { cost: 16, mult: 0.85 }],
      },
      damage: {
        name: '伤害', desc: '多打一段',
        steps: [{ cost: 10, add: 1 }, { cost: 22, add: 1 }],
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
