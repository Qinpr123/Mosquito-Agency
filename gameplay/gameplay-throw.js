// 拖鞋投掷（六种攻击原型之「投掷」）
// 策划 5.4：按住攻击键期间绘制弹道预测虚线（带落点圆圈），松开后沿虚线投出。
// 我们这套操控是「摇杆驱工具」，所以瞄准方向取自摇杆当前方向；没推摇杆时沿用上次方向。
// 落地 = 一次范围判定：砸中范围内的蚊；如果落点圈压到客户皮肤，也算一次误伤。
// 必须最后加载（在 ui-skin.js 之后），才能包到最外层的 attack / draw。
(function () {
  const CFG = CONFIG.slipper;
  const TOOL_NAMES = ['手', '电蚊拍', '平底锅', '报纸', '蒲扇'];
  const toolEl = document.querySelector('#tool');
  const hitEl = document.querySelector('#hit');

  let aiming = false;
  let aim = { x: 0, y: -1 };      // 单位方向
  let shots = [];                  // 飞行中的拖鞋

  // ---------- 工具循环：手拍 → 电蚊拍 → 拖鞋 ----------
  function syncToolUI() {
    toolEl.textContent = TOOL_NAMES[tool] || TOOL_NAMES[0];
    toolEl.classList.toggle('is-racket', tool === 1);
    hitEl.textContent = tool === 2 ? '扔' : '拍';
  }
  toolEl.onclick = () => {
    tool = (tool + 1) % TOOL_NAMES.length;
    aiming = false;
    syncToolUI();
  };
  const _baseReset = reset;
  reset = function () { _baseReset(); aiming = false; shots = []; syncToolUI(); };

  // 命中半径随工具变化
  const _baseRadius = radius;
  radius = function () {
    const base = tool === 2 ? CONFIG.slipperRadius
      : tool === 1 ? CONFIG.racketRadius
        : CONFIG.handRadius;
    return base + extra;
  };

  // ---------- 按下 / 松开 ----------
  // ---------- 瞄准：方向 = 摇杆角度，距离 = 摇杆力度 ----------
  // 轻推近投、推满远投；松手不停留时取中距离。这样一根摇杆就能同时控制方向和落点。
  function aimTarget() {
    const m = Math.hypot(joy.x, joy.y);
    if (m > 0.15) aim = { x: joy.x / m, y: joy.y / m };
    const kx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
    const ky = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
    if (kx || ky) { const n = Math.hypot(kx, ky); aim = { x: kx / n, y: ky / n }; }

    const power = m > 0.15 ? Math.min(1, Math.max(0.3, m)) : 0.75;
    const dist = CFG.range * power;
    return {
      tx: Math.max(20, Math.min(940, hand.x + aim.x * dist)),
      ty: Math.max(88, Math.min(480, hand.y + aim.y * dist)),
      dist,
    };
  }

  function release() {
    if (!aiming) return;
    aiming = false;
    throwSlipper();
  }

  function throwSlipper() {
    if (!running || paused || cool > 0) return;
    cool = CONFIG.cooldownSlipper;
    flash = 0.12;
    const a = aimTarget();
    const sx = hand.x, sy = hand.y;
    shots.push({ x: sx, y: sy, tx: a.tx, ty: a.ty, t: 0, dur: Math.max(0.12, Math.hypot(a.tx - sx, a.ty - sy) / CFG.speed) });
    try { sfx('whiff', { vol: 0.6, rate: 0.9 }); } catch (e) {}
  }

  // ---------- 接管 attack：拖鞋是「按住瞄准、松开投出」 ----------
  const _baseAttack = attack;
  attack = function () {
    if (tool !== 2) { _baseAttack(); return; }
    if (!running || paused) { _baseAttack(); return; }
    if (cool > 0) return;
    if (!aiming) { aiming = true; }
    else { aiming = false; throwSlipper(); }   // 连点也能直接扔
  };

  // 松开 = 投出。pointerup 覆盖触屏与鼠标，keyup 覆盖空格。
  // 注意：松摇杆不算「松手投出」，否则瞄方向时会误扔。
  function onPointerUp(e) {
    if (!aiming) return;
    const t = e.target;
    if (t && t.closest && t.closest('#stick')) return;
    release();
  }
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', () => { aiming = false; });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') release(); });

  // ---------- 飞行与落地 ----------
  function impact(s) {
    const R = CONFIG.slipperRadius;
    const hit = enemies.filter((e) => !e.dead && Math.hypot(e.x - s.tx, e.y - s.ty) < R + 6);
    for (const e of hit) {
      e.hp -= CFG.damage;
      if (e.hp <= 0) die(e);
    }
    // 落点压到客户皮肤 = 误伤（与近身攻击同一套判定）
    const nearSkin = Math.hypot(s.tx - skin.x, s.ty - skin.y) < R + skin.r;
    const nearArm = Math.hypot(s.tx - arm.x, s.ty - arm.y) < R + arm.r;
    if (nearSkin || nearArm) {
      sleep = Math.max(0, sleep - CONFIG.wrong);
      wrong++; combo = 0;
      say('拖鞋砸到客户了！睡眠 -' + CONFIG.wrong);
      if (running && sleep <= 0) end(false);
    } else if (hit.length) {
      say(hit.length >= 2 ? '一鞋砸中 ' + hit.length + ' 只！' : '砸中了');
    }
    fx.push({ x: s.tx, y: s.ty, vx: 0, vy: 0, life: 0.28, maxLife: 0.28, splat: true });
  }

  // ---------- 渲染 ----------
  const _baseDraw = draw;
  draw = function () {
    _baseDraw();

    // 瞄准：弹道虚线 + 落点圈
    if (aiming && tool === 2) {
      const a = aimTarget();
      const sx = hand.x, sy = hand.y, tx = a.tx, ty = a.ty;
      const R = CONFIG.slipperRadius;
      const danger = Math.hypot(tx - skin.x, ty - skin.y) < R + skin.r
        || Math.hypot(tx - arm.x, ty - arm.y) < R + arm.r;

      x.save();
      x.setLineDash([7, 7]);
      x.lineWidth = 2;
      x.strokeStyle = danger ? 'rgba(255,143,122,.85)' : 'rgba(233,201,138,.7)';
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(tx, ty); x.stroke();
      x.setLineDash([]);

      x.fillStyle = danger ? 'rgba(255,143,122,.16)' : 'rgba(233,201,138,.12)';
      x.beginPath(); x.arc(tx, ty, R, 0, 7); x.fill();
      x.strokeStyle = danger ? 'rgba(255,143,122,.9)' : 'rgba(233,201,138,.85)';
      x.lineWidth = 2;
      x.beginPath(); x.arc(tx, ty, R, 0, 7); x.stroke();

      if (ART_IMAGES.slipper && ART_IMAGES.slipper.complete) {
        x.globalAlpha = 0.92;
        x.drawImage(ART_IMAGES.slipper, tx - 16, ty - 16, 32, 32);
        x.globalAlpha = 1;
      }
      x.fillStyle = danger ? '#ffb3a1' : '#f0dcae';
      x.font = '11px system-ui';
      x.textAlign = 'center';
      x.fillText('松手投出', tx, ty - R - 8);
      x.textAlign = 'left';
      x.restore();
    }

    // 空中的拖鞋：抛物线 + 旋转
    for (const s of shots) {
      const p = Math.min(1, s.t / s.dur);
      const px = s.x + (s.tx - s.x) * p;
      const lift = Math.sin(p * Math.PI) * 26;          // 中间抬高，像抛出去
      const py = s.y + (s.ty - s.y) * p - lift;
      if (ART_IMAGES.slipper && ART_IMAGES.slipper.complete) {
        x.save();
        x.translate(px, py);
        x.rotate(p * 9);
        x.drawImage(ART_IMAGES.slipper, -15, -15, 30, 30);
        x.restore();
      }
    }

    // 落地的小烟尘
    for (const f of fx) {
      if (!f.splat) continue;
      const p = 1 - f.life / (f.maxLife || .28);
      x.save();
      x.globalAlpha = Math.max(0, 1 - p) * 0.6;
      x.strokeStyle = '#ffe9a8';
      x.lineWidth = 3 * (1 - p);
      x.beginPath(); x.arc(f.x, f.y, CONFIG.slipperRadius * (0.5 + p * 0.7), 0, 7); x.stroke();
      x.restore();
    }
  };

  // 飞行推进放在最外层 update，避免被 iteration 的替换覆盖
  let lastTool = tool;
  const _baseUpdate = update;
  update = function (dt) {
    // 瞄准时冻结工具位移：摇杆只用来定方向和力度，手不要跟着飘
    const freeze = aiming && tool === 2;
    const hx = hand.x, hy = hand.y;
    _baseUpdate(dt);
    if (freeze) { hand.x = hx; hand.y = hy; }
    if (tool !== lastTool) { lastTool = tool; syncToolUI(); }
    if (!shots.length) return;
    for (const s of shots) s.t += dt;
    const done = shots.filter((s) => s.t >= s.dur);
    shots = shots.filter((s) => s.t < s.dur);
    for (const s of done) impact(s);
  };

  syncToolUI();
})();
