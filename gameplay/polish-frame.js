// 每帧抛光层。必须最后加载（在 audio.js 之后）：
//   iteration.js 会整体替换 update，所以 timing / 冻结 只能包在最外层才生效。
// 负责：visualTime（呼吸/脉动动画）、impact（命中"啪"字）、hitStop（命中冻结）、尸体衰减。
(function () {
  const innerUpdate = update;   // audio.js 包装过的那一层

  update = function (dt) {
    visualTime += dt;
    impact = Math.max(0, impact - dt * 5);

    // 尸体：下落 → 淡出
    for (const c of corpses) {
      c.fall = Math.min(1, (c.fall || 0) + dt * 3.2);
      c.life -= dt;
    }
    // 装甲蚊击中闪白衰减
    for(const e of enemies){if(e._flash>0)e._flash=Math.max(0,e._flash-dt);}
    if (corpses.some((c) => c.life <= 0)) {
      corpses = corpses.filter((c) => c.life > 0);
    }

    // 命中冻结：暂停模拟，但冻结时长按真实时间走
    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - dt);
      return;
    }
    innerUpdate(dt);
  };
})();
