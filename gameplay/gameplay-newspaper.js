// 报纸卷：窄长重击（策划 3.2.1 / 首关数值）
//   伤害 2、间隔约 0.9s、窄长范围、无连锁；挥空有惩罚感；专属「啪」纸声。
// 做法：先让底座按「手」结算（mode 0 无连锁），再在窄长扫掠区内补足到 2 点伤害，
//       并单独绘制扫掠、播放纸拍音。这样其余反馈（顿帧/掌印/粒子）都能沿用。
// 必须最后加载。
(function () {
  const NP = { cooldown: 0.9, damage: 2, length: 168, halfWidth: 30 };
  let dir = { x: 1, y: 0 };     // 工具朝向（跟随最近一次移动）
  let prevX = null, prevY = null;
  let sweepT = 0;                // 扫掠残影计时

  // ---------- 朝向跟踪 ----------
  const _upd = update;
  update = function (dt) {
    _upd(dt);
    if (!running || paused) return;
    if (prevX !== null) {
      const dx = hand.x - prevX, dy = hand.y - prevY;
      const m = Math.hypot(dx, dy);
      if (m > 3) { dir = { x: dx / m, y: dy / m }; }
    }
    prevX = hand.x; prevY = hand.y;
    if (sweepT > 0) sweepT = Math.max(0, sweepT - dt);
  };

  const _reset = reset;
  reset = function () { prevX = null; prevY = null; dir = { x: 1, y: 0 }; sweepT = 0; _reset(); };

  // ---------- 音效：纸拍「啪」 ----------
  let actx = null;
  function paperSlap(hit) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const c = actx;
      if (c.state === 'suspended') c.resume();
      const t0 = c.currentTime;

      // 噪声爆点（纸被拍扁的脆响）
      const n = Math.floor(c.sampleRate * 0.14);
      const buf = c.createBuffer(1, n, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.7);
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(hit ? 2600 : 1500, t0);
      bp.frequency.exponentialRampToValueAtTime(hit ? 700 : 420, t0 + 0.12);
      const g = c.createGain();
      g.gain.setValueAtTime(hit ? 0.5 : 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      src.connect(bp); bp.connect(g); g.connect(c.destination);
      src.start(t0); src.stop(t0 + 0.15);

      // 低一点的手感补充
      if (hit) {
        const o = c.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(220, t0);
        o.frequency.exponentialRampToValueAtTime(90, t0 + 0.1);
        const og = c.createGain();
        og.gain.setValueAtTime(0.18, t0);
        og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        o.connect(og); og.connect(c.destination); o.start(t0); o.stop(t0 + 0.12);
      }
    } catch (e) {}
  }

  // ---------- 形状判定：以手为起点的窄长胶囊 ----------
  function inSweep(e) {
    const dx = e.x - hand.x, dy = e.y - hand.y;
    const along = dx * dir.x + dy * dir.y;               // 沿朝向的投影
    if (along < -NP.halfWidth || along > NP.length) return false;
    const lat = Math.abs(dx * -dir.y + dy * dir.x);      // 横向偏移
    return lat <= NP.halfWidth;
  }

  // ---------- 攻击接管 ----------
  const _attack = attack;
  attack = function () {
    // 只有「报纸卷」走专属逻辑（武器序号 1）
    if (window.__weaponIndex !== 1) return _attack();
    if (!running || paused || cool > 0) return;

    // 1) 让底座按「手」结算：mode 0 → 无连锁；但半径仍取报纸图，保持视觉一致
    const _hh = window.__handHit;
    window.__handHit = null;                 // 抑制底座播手拍音，稍后播纸声
    const before = new Map();
    for (const e of enemies) if (!e.dead) before.set(e, e.hp);
    _attack();
    window.__handHit = _hh;

    // 2) 补足伤害：扫掠区内每只总伤害 2
    let sweepHits = 0;
    for (const e of enemies) {
      if (e.dead) continue;
      if (!inSweep(e)) continue;
      sweepHits++;
      const wasHit = before.has(e) && e.hp < before.get(e);
      e.hp -= wasHit ? (NP.damage - 1) : NP.damage;
      if (e.hp <= 0) { die(e); }
      else {
        fx.push({ x: e.x, y: e.y, vx: 0, vy: -44, life: .7, maxLife: .7, popup: '-1', red: true });
      }
    }

    // 3) 冷却统一为报纸节奏
    if (cool > 0) cool = NP.cooldown;

    // 4) 扫掠残影 + 纸拍音
    sweepT = 0.14;
    paperSlap((window.__hits > 0) || sweepHits > 0);
    if ((window.__hits > 0) || sweepHits > 0) {
      try { impact = Math.max(impact || 0, 0.5); hitStop = Math.max(hitStop || 0, 0.05); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(14); } catch (e) {}
    }
  };

  // ---------- 绘制扫掠 ----------
  const _draw = draw;
  draw = function () {
    _draw();
    if (sweepT <= 0 || window.__weaponIndex !== 1) return;
    const k = sweepT / 0.14;
    const ang = Math.atan2(dir.y, dir.x);
    x.save();
    x.translate(hand.x, hand.y);
    x.rotate(ang);
    x.globalAlpha = 0.8 * k;
    const g = x.createLinearGradient(0, 0, NP.length, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,250,224,0.98)');
    g.addColorStop(1, 'rgba(255,206,120,0.15)');
    x.fillStyle = g;
    const h = NP.halfWidth * (0.55 + 0.45 * k);
    x.beginPath();
    x.moveTo(6, -h * 0.5);
    x.lineTo(NP.length, -h);
    x.lineTo(NP.length, h);
    x.lineTo(6, h * 0.5);
    x.closePath();
    x.fill();
    x.strokeStyle = 'rgba(255,236,180,' + (0.85 * k) + ')';
    x.lineWidth = 2.5;
    x.beginPath(); x.moveTo(NP.length - 6, -h * 0.82); x.lineTo(NP.length + 8, 0); x.lineTo(NP.length - 6, h * 0.82); x.stroke();
    x.restore();
    x.globalAlpha = 1;
  };

  // 调试钩子（便于截图/自测）
  window.__np = { sweep: (v) => { sweepT = v; }, get sweepT() { return sweepT; }, dir: (x, y) => { dir = { x, y }; } };

  // ---------- 主工具整局固定：战斗内不再循环切换 ----------
  try {
    const tb = document.querySelector('#tool');
    if (tb) tb.onclick = () => { try { say('主工具本局固定，出勤前再换'); } catch (e) {} };
  } catch (e) {}
})();
