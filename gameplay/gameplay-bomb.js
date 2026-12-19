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

    // 连锁炸死周围：只要蚊子身体的边挨到爆炸圈就算被波及（按各自体型半径放宽）
    const chainR = Math.max(40, B.radius - 10);
    const bodyR = (o) => o.type === 2 ? 30 : o.type === 1 ? 25 : o.type === 4 ? 26 : 23;
    const victims = enemies
      .filter((o) => !o.dead && o !== e && Math.hypot(o.x - bx, o.y - by) < chainR + bodyR(o))
      .slice(0, B.maxChain);
    for (const v of victims) die(v);

    // 离客户太近 → 误伤。皮肤要落在爆炸波核心范围内（半径 90%）才算，
    // 波沿只擦到一点不算
    const HURT_FRAC = 0.90;
    const hurtR = B.radius * HURT_FRAC;
    let nearSkin, hurtPt = null;
    if (window.__maskActive !== false && window.__skin && window.__skin.ready) {
      nearSkin = window.__skin.hitCircle(bx, by, hurtR);
      if (nearSkin && window.__skin.contact) hurtPt = window.__skin.contact(bx, by, hurtR);
    } else {
      const ds = Math.hypot(bx - skin.x, by - skin.y);
      const da = Math.hypot(bx - arm.x, by - arm.y);
      nearSkin = ds < hurtR + skin.r * 0.5 || da < hurtR + arm.r * 0.5;
      if (nearSkin) {
        const pick = ds - skin.r <= da - arm.r ? skin : arm;
        const d = Math.hypot(pick.x - bx, pick.y - by) || 1;
        const k = Math.min(1, hurtR / d);
        hurtPt = { x: bx + (pick.x - bx) * k, y: by + (pick.y - by) * k };
      }
    }
    if (nearSkin) {
      const hx = hurtPt ? hurtPt.x : bx, hy = hurtPt ? hurtPt.y : by;
      sleep = Math.max(0, sleep - B.hurtSleep);
      wrong++; combo = 0;
      say('炸弹蚊在客户旁边炸了！睡眠 -' + B.hurtSleep);
      // 误伤标记落在真正被波及到的皮肤位置，而不是统一画在脸中间
      fx.push({ x: hx, y: hy, vx: 0, vy: 0, life: .55, maxLife: .55, warn: true });
      fx.push({ x: hx, y: hy, vx: 0, vy: -22, life: .9, maxLife: .9, popup: '睡眠 -' + B.hurtSleep, red: true, small: true });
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
        // 爆炸波迅速扩到完整半径并保持清晰，让画面上的波及圈和实际击杀范围一致
        const reach = Math.min(1, p * 3.2);
        const r = B.radius * (0.22 + 0.78 * (1 - (1 - reach) * (1 - reach)));
        const fade = Math.max(0, 1 - p);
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
        x.globalAlpha = Math.min(1, fade * 1.6) * 0.34;
        x.fillStyle = '#ffb347';
        x.beginPath(); x.arc(f.x, f.y, r, 0, 7); x.fill();
        x.globalAlpha = Math.min(1, fade * 2.2);
        x.strokeStyle = '#ffe9a8';
        x.lineWidth = 6 * (1 - p * 0.5);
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
