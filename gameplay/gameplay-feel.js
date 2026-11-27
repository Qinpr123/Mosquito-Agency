// 打击感五件套 + 连击/怒气（策划 6.6 / 6.2）
//   6.6：hit-stop 70–90ms（每一拍）、屏震 2px/连击递增（≤4px）、
//        粒子 12–18 片彩色爆浆 + 冲击波环、金币数字弹射、声音三层叠加、空拍微尘
//   6.2：每次命中 +1 combo、落空清零、倍率 min(1+combo*0.05, 3.0)
//        combo ≥ 10 进入「杀红了眼」5 秒：时间 0.6×、范围 +50%、金币 ×2
// 必须最后加载：要包最外层的 attack / update / draw。
(function () {
  const FEEL = {
    hitStop: 0.075,      // 70–90ms 取中值
    shakeMax: 4,         // 屏幕位移上限（px）
    rageCombo: 10,       // 进入杀红了眼的连击数
    rageSeconds: 5,
    rageCdMul: 0.6,      // 时间流速
    rageRangeMul: 1.5,
    rageCoinMul: 2,
  };

  let trauma = 0;          // 屏震强度 0..1
  let rage = 0;            // 杀红了眼剩余秒数
  let realTime = 0;

  // ---------- 声音：三层叠加（低频咚 + 高频啪 + 湿润尾巴）----------
  let ac = null, noiseBuf = null;
  function audioCtx() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    return ac;
  }
  function thump(vol) {
    const c = audioCtx(); if (!c || !sound) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(52, c.currentTime + 0.11);
    g.gain.setValueAtTime(0.22 * vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.16);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + 0.17);
  }
  function wetTail(vol) {
    const c = audioCtx(); if (!c || !sound) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 0.12, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    }
    const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    src.buffer = noiseBuf;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1500, c.currentTime);
    f.frequency.exponentialRampToValueAtTime(380, c.currentTime + 0.1);
    g.gain.setValueAtTime(0.14 * vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.12);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start();
  }

  // ---------- 攻击：命中 → 冻结 + 屏震 + 连击 ----------
  const _attack = attack;
  attack = function () {
    const hitsBefore = window.__hits || 0;
    const coolBefore = cool;
    _attack();

    // 没真打出去（冷却中）就什么也不做
    if (cool === coolBefore) return;

    const hits = window.__hits || 0;

    if (hits > 0) {
      // 6.2：每次命中 +1 combo
      if (!window.__misjudged) combo += hits;

      // 6.6：每一拍命中都要有 hit-stop
      hitStop = FEEL.hitStop;
      // 6.6：屏震，连击越高越强，但封顶 4px
      trauma = Math.min(1, 0.34 + Math.min(combo, 20) * 0.025);

      thump(1);
      wetTail(1 + Math.min(combo, 10) * 0.05);

      // 连击到时 → 杀红了眼
      if (combo >= FEEL.rageCombo && rage <= 0) enterRage();
    } else {
      // 落空清零 + 空拍微尘
      combo = 0;
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * 6.2832;
        fx.push({
          x: hand.x, y: hand.y + 10,
          vx: Math.cos(a) * 40, vy: Math.sin(a) * 30 - 10,
          life: 0.25, color: '#9aa7a0',
        });
      }
    }
  };

  // ---------- 杀红了眼 ----------
  function enterRage() {
    rage = FEEL.rageSeconds;
    say('杀红了眼！五秒内手更快、范围更广、金币翻倍');
    try { navigator.vibrate && navigator.vibrate([20, 40, 20]); } catch (e) {}
  }
  function rageActive() { return rage > 0; }

  // 范围 +50%
  const _radius = radius;
  radius = function () {
    let r = _radius();
    if (rageActive()) r *= FEEL.rageRangeMul;
    return r;
  };

  // 金币 ×2
  function syncCoinMul() {
    window.__coinMul = rageActive() ? FEEL.rageCoinMul : 1;
  }

  // ---------- 时间流速 / 震屏衰减 ----------
  const _update = update;
  update = function (dt) {
    realTime += dt;
    if (rage > 0) rage = Math.max(0, rage - dt);
    syncCoinMul();
    // 震屏按真实时间衰减，命中冻结时也在恢复
    if (trauma > 0) trauma = Math.max(0, trauma - dt * 3.2);
    // 6.2：怒气期间蚊子/世界流速 0.6×，但玩家手速与冷却保持真实时间
    window.__playerDtScale = rageActive() ? 1 / FEEL.rageCdMul : 1;
    _update(rageActive() ? dt * FEEL.rageCdMul : dt);
  };

  // ---------- 屏震：整体位移（只动画面，不动判定）----------
  const _draw = draw;
  draw = function () {
    if (trauma <= 0) { _draw(); return; }
    const s = trauma * trauma * FEEL.shakeMax;
    const ox = Math.sin(realTime * 61) * s;
    const oy = Math.sin(realTime * 47 + 1.7) * s * 0.8;
    x.save();
    x.translate(ox, oy);
    _draw();
    x.restore();
  };

  // 重开时清空
  const _reset = reset;
  reset = function () {
    trauma = 0; rage = 0; combo = 0;
    window.__coinMul = 1;
    window.__playerDtScale = 1;
    _reset();
  };
})();
