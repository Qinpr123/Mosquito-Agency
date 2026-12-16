// 误伤留痕（策划 2026-11-17：「被我们打了的印子也能留着，这样被误伤可以有视觉上的反馈」）
// 攻击圈压到客户裸露皮肤时，在皮肤上留下一个红掌印，2.2 秒淡出。
// 必须在 index.html 定义 attack 之后加载。
(function () {
  const marks = [];   // 误伤红掌印（短时）
  const bites = [];   // 蚊子叮咬的红包（整局保留）
  const LIFE = 2.2;

  // 蚊子第一次落到皮肤上 → 留一个红包（脸或手，位置随机一点）
  const _updateBite = update;
  update = function (dt) {
    _updateBite(dt);
    if (!running || paused) return;
    for (const e of enemies) {
      if (e.state === 'bite' && !e._bitMark) {
        e._bitMark = true;
        const p = Math.random() < 0.55 ? skin : arm;
        const a = Math.random() * 6.2832, d = Math.random() * p.r * 0.65;
        bites.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, life: 999 });
      }
    }
  };

  const _attack = attack;
  attack = function () {
    const before = wrong;
    _attack();
    if (wrong > before && !window.__beatMode) {
      // 巴掌印就显示在拍下去的那个位置（手的位置）
      marks.push({
        x: hand.x,
        y: hand.y,
        life: LIFE,
        max: LIFE,
      });
    }
  };

  const _update = update;
  update = function (dt) {
    _update(dt);
    if (!running || paused) return;
    for (let i = marks.length - 1; i >= 0; i--) {
      marks[i].life -= dt;
      if (marks[i].life <= 0) marks.splice(i, 1);
    }
  };

  const _draw = draw;
  draw = function () {
    _draw();
    // 被蚊子吸血后暂不显示 bite_mark（按需求暂时关闭红包显示）
    // for (const b of bites) { ... 原红包绘制 ... }
    for (const m of marks) {
      const t = 1 - m.life / m.max;                 // 0 → 1
      const fadeIn = m.life > m.max - 0.18 ? (m.max - m.life) / 0.18 : 1;
      const fadeOut = Math.min(1, m.life * 1.6);
      const s = 66 + Math.sin(t * Math.PI) * 12;    // 轻微鼓胀
      x.save();
      x.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut)) * 0.88;
      x.translate(m.x, m.y);
      x.rotate(-0.22);
      if (!drawArt('hitMark', -s / 2, -s / 2, s, s)) {
        x.fillStyle = 'rgba(222,74,62,.55)';
        x.beginPath(); x.arc(0, 0, s / 3, 0, 7); x.fill();
      }
      x.restore();
    }
    x.globalAlpha = 1;
  };

  const _reset = reset;
  reset = function () {
    _reset();
    marks.length = 0;
    bites.length = 0;
  };
})();
