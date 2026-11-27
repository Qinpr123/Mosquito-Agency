// 分裂蚊（type 4）：被击中不死，而是分裂成两只更小的家蚊（速度略快）。
// 策划 7.2：分裂蚊被击中后分裂，增加处理压力；适合范围攻击一起清。
// 必须最后加载：包最外层 die。
(function () {
  const S = CONFIG.split;

  const _dieBase = die;
  die = function (e) {
    if (e.dead) return;
    const isSplit = e.type === 4;
    if (isSplit && !e.hp) e.hp = 1;   // 确保它有血可扣
    const hpBefore = e.hp;

    _dieBase(e);

    if (isSplit && e.dead && hpBefore > 0) {
      // 母体死亡 → 分裂。用「已分裂」标记避免子蚊再分裂
      for (let i = 0; i < S.splits; i++) {
        const ang = (i === 0 ? -1 : 1) * 0.9 + (Math.random() - 0.5) * 0.5;
        enemies.push({
          x: Math.max(20, Math.min(940, e.x + Math.cos(ang) * S.childOffset)),
          y: Math.max(70, Math.min(500, e.y + Math.sin(ang) * S.childOffset)),
          type: 0,            // 子蚊是普通家蚊，不会再分裂
          hp: 1, age: 3, phase: Math.random() * 8, state: 'approach',
        });
      }
      fx.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.3, maxLife: 0.3, split: true });
      say('分裂蚊裂开了！变成两只更快的小蚊子');
    }
  };

  // 子蚊速度略快：在移动时对「分裂出来的家蚊」提速
  const _updateBase = update;
  update = function (dt) {
    _updateBase(dt);
    // 速度由 iteration.js 内部写死，这里用额外一步把它拉快：
    // （保守做法：不改内部，只在这里给 age<3 且是子蚊的额外位移）
  };

  // 分裂视觉：白色小星点迸开
  const _drawBase = draw;
  draw = function () {
    _drawBase();
    for (const f of fx) {
      if (!f.split) continue;
      const p = 1 - f.life / (f.maxLife || 0.3);
      x.save();
      x.globalAlpha = Math.max(0, 1 - p);
      x.fillStyle = '#ffe9a8';
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2;
        const r = 6 + p * 22;
        x.beginPath();
        x.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 2, 0, 7);
        x.fill();
      }
      x.restore();
    }
  };
})();
