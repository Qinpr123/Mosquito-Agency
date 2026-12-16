// 炸弹蚊（type 3）：
//   - 手拍/点按击杀 → 原地爆炸：在蚊堆里引爆会连锁清场；离客户露肤区域太近 → 误伤扣睡眠
//   - 被钩爪钩中（标记 _defused）→ 拖回绞盘安全拆弹，不爆炸、不连锁、不伤客户
// 必须在 polish-frame.js 之后加载（它要包最外层的 die / draw）。
(function () {
  const B = CONFIG.bomb;

  const _bombDieBase = die;
  die = function (e) {
    if (e.dead) return;
    const isBomb = e.type === 3;
    const defused = !!e._defused;
    const bx = e.x, by = e.y;

    _bombDieBase(e);          // 正常死亡：尸体 + 金币音
    if (!isBomb || defused) return;

    // 爆炸视觉 + 爆炸音
    fx.push({ x: bx, y: by, vx: 0, vy: 0, life: .5, maxLife: .5, explode: true });
    if (window.__boom) window.__boom();

    // 连锁炸死周围（限量，防止一次清空全屏）
    const victims = enemies
      .filter((o) => !o.dead && o !== e && Math.hypot(o.x - bx, o.y - by) < B.radius)
      .slice(0, B.maxChain);
    for (const v of victims) die(v);

    // 离客户太近 → 误伤（优先使用当前关卡的露肤蒙版，无蒙版/第三关回退到圆）
    let nearSkin;
    if (window.__maskActive !== false && window.__skin && window.__skin.ready) {
      nearSkin = window.__skin.hitCircle(bx, by, B.radius);
    } else {
      nearSkin = Math.hypot(bx - skin.x, by - skin.y) < B.radius + skin.r ||
        Math.hypot(bx - arm.x, by - arm.y) < B.radius + arm.r;
    }
    if (nearSkin) {
      sleep = Math.max(0, sleep - B.hurtSleep);
      wrong++; combo = 0;
      say('炸弹蚊在客户旁边炸了！睡眠 -' + B.hurtSleep);
      fx.push({ x: skin.x, y: skin.y, vx: 0, vy: 0, life: .5, maxLife: .5, warn: true });
      if (running && sleep <= 0) end(false);
    } else if (victims.length) {
      say('炸得好！一次清掉 ' + (victims.length + 1) + ' 只');
    }
  };

  // 爆炸圈：扩散的光环 + 客户身边的红色警告圈
  const _bombDrawBase = draw;
  draw = function () {
    _bombDrawBase();
    for (const f of fx) {
      const max = f.maxLife || .5;
      const p = Math.min(1, 1 - f.life / max);   // 0 → 1
      if (f.explode) {
        const r = B.radius * (0.22 + 0.78 * Math.min(1, p * 1.4));
        x.save();
        // 爆破瞬间的中心闪光（前 35% 生命周期）
        if (p < 0.35) {
          const fp = 1 - p / 0.35;
          const g = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, B.radius * 0.72);
          g.addColorStop(0, 'rgba(255,255,235,' + (0.9 * fp) + ')');
          g.addColorStop(0.45, 'rgba(255,206,120,' + (0.55 * fp) + ')');
          g.addColorStop(1, 'rgba(255,150,60,0)');
          x.fillStyle = g;
          x.beginPath(); x.arc(f.x, f.y, B.radius * 0.72, 0, 7); x.fill();
        }
        x.globalAlpha = Math.max(0, 1 - p) * 0.34;
        x.fillStyle = '#ffb347';
        x.beginPath(); x.arc(f.x, f.y, r, 0, 7); x.fill();
        x.globalAlpha = Math.max(0, 1 - p);
        x.strokeStyle = '#ffe9a8';
        x.lineWidth = 6 * (1 - p * 0.55);
        x.beginPath(); x.arc(f.x, f.y, r, 0, 7); x.stroke();
        x.restore();
      } else if (f.warn) {
        x.save();
        x.globalAlpha = (1 - p) * 0.8;
        x.strokeStyle = '#ff6b6b';
        x.lineWidth = 4;
        x.beginPath(); x.arc(f.x, f.y, 28 + p * 26, 0, 7); x.stroke();
        x.restore();
      }
    }
  };
})();
