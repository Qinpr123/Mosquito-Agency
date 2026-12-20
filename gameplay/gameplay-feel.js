// 打击感五件套 + 连击/怒气（策划 6.6 / 6.2）
//   6.6：hit-stop 70–90ms（每一拍）、屏震 2px/连击递增（≤4px）、
//        粒子 12–18 片彩色爆浆 + 冲击波环、金币数字弹射、声音三层叠加、空拍微尘
//   6.2：每次命中 +1 combo、落空清零、倍率 min(1+combo*0.05, 3.0)
//        combo ≥ 5 进入「杀红了眼」5 秒：手速与冷却 1.6×、范围 +50%、金币 ×2、一击破甲；
//        大招期间蚊子保持正常速度；结束后连击从 0 重新计算，并有 5 秒冷却
// 必须最后加载：要包最外层的 attack / update / draw。
(function () {
  const FEEL = {
    hitStop: 0.075,      // 70–90ms 取中值
    shakeMax: 4,         // 屏幕位移上限（px）
    rageCombo: 5,        // 进入杀红了眼的连击数
    rageSeconds: 5,
    rageCooldown: 5,     // 大招结束后的冷却秒数
    ragePlayerMul: 1.6,  // 大招期间手移动与冷却倍速（蚊子不减速）
    rageRangeMul: 1.5,
    rageCoinMul: 2,
    comboWindow: 4.0,   // 连击时限：距上次命中超过该秒数，连击从头算（需大于最长出蚊间隔，否则永远攒不起连击）
  };

  let comboLastHitAt = -1e9;   // 上次命中时的 realTime

  let trauma = 0;          // 屏震强度 0..1
  let rage = 0;            // 杀红了眼剩余秒数
  let rageCd = 0;          // 大招结束后的剩余冷却秒数
  let rageFade = 0;        // 结束后残影淡出
  let rageAnnounce = 0;    // 开场大字倒计时
  let rageFxAcc = 0;
  let realTime = 0;
  let rageTrail = [];      // 手掌残影
  let lastRageAt = 0;      // 上次触发大招时的连击数（用增量阈值，不靠清零实现）
  window.__rageInfo = { active: false, left: 0, cooldown: 0 };
  window.__rageOneShot = () => rage > 0;
  window.__addTrauma = (v) => { trauma = Math.min(1, trauma + Math.max(0, Number(v) || 0)); };
  window.__getTrauma = () => trauma;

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
  function rageRoar() {
    const c = audioCtx(); if (!c || !sound) return;
    const t0 = c.currentTime;
    const mk = (type, f0, f1, dur, vol) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    };
    mk('sawtooth', 180, 62, 0.42, 0.075);
    mk('triangle', 520, 820, 0.22, 0.045);
    mk('sine', 70, 42, 0.5, 0.09);
  }

  function setRageClass(on) {
    const m = document.querySelector('main');
    if (m) m.classList.toggle('rage', !!on);
  }

  // ---------- 攻击：命中 → 冻结 + 屏震 + 连击 ----------
  const _attack = attack;
  attack = function () {
    // 钩爪关：发射/抓取/回收的反馈由 gameplay-hook.js 接管，避免出钩就被判空挥清连击
    if (window.__hookMode || window.__gunMode || window.__beatMode) { _attack(); return; }
    const hitsBefore = window.__hits || 0;
    const coolBefore = cool;
    _attack();

    // 没真打出去（冷却中）就什么也不做
    if (cool === coolBefore) return;

    const hits = window.__hits || 0;

    if (hits > 0) {
      // 连击时限：超过 comboWindow 没打中，连击从头算（隔很久补一只不算连击）
      if (realTime - comboLastHitAt > FEEL.comboWindow) combo = 0;
      comboLastHitAt = realTime;
      // 只要打中蚊子就加连击，误伤时只要也打中了照常累加
      combo += hits;
      if (combo < lastRageAt) lastRageAt = combo;

      // 6.6：每一拍命中都要有 hit-stop
      hitStop = rageActive() ? FEEL.hitStop * 1.12 : FEEL.hitStop;
      // 6.6：屏震，连击越高越强，但封顶 4px；暴怒中再猛一点
      trauma = Math.min(1, (rageActive() ? 0.56 : 0.34) + Math.min(combo, 20) * 0.025);

      thump(rageActive() ? 1.25 : 1);
      wetTail((rageActive() ? 1.35 : 1) + Math.min(combo, 10) * 0.05);

      // 技能「震荡·震波掌」：拍中蚊子时向四周扩散震波，短暂定住附近蚊子
      const sm = window.__toolMods && window.__toolMods.hand;
      if (!window.__hookMode && !window.__gunMode && !window.__beatMode && sm && sm.shockSeconds > 0) {
        const sr = (sm.shockRadius || 0) * (rageActive() ? 1.25 : 1);
        let stunned = 0;
        for (const e of enemies) {
          if (e.dead || e._hooked) continue;
          if (Math.hypot(e.x - hand.x, e.y - hand.y) <= sr + 8) {
            e._stun = Math.max(e._stun || 0, sm.shockSeconds);
            e._flash = Math.max(e._flash || 0, 0.22);
            stunned++;
          }
        }
        if (stunned > 0) fx.push({ x: hand.x, y: hand.y, vx: 0, vy: 0, life: .3, maxLife: .3, ring: true });
      }

      // 暴怒命中：额外冲击波与爆裂火星，爽感拉满
      if (rageActive()) {
        fx.push({ x: hand.x, y: hand.y, vx: 0, vy: 0, life: .32, maxLife: .32, ring: true });
        fx.push({ x: hand.x, y: hand.y, vx: 0, vy: 0, life: .2, maxLife: .2, ring: true });
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * 6.2832, sp = 90 + Math.random() * 170;
          fx.push({
            x: hand.x, y: hand.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
            life: 0.25 + Math.random() * 0.22, color: i % 2 ? '#ff7a45' : '#ffe08a',
          });
        }
        impact = 0.72;
      }

      // 连击达到阈值 → 杀红了眼。用「相对上次触发的增量」判定，连击本身不清零、继续累加；
      // 冷却与是否可再次触发都在后台判断
      if (combo - lastRageAt >= FEEL.rageCombo && rage <= 0 && rageCd <= 0) enterRage();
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
    rageCd = 0;
    rageFade = 0;
    rageAnnounce = 1.15;
    rageTrail = [];
    rageFxAcc = 0;
    lastRageAt = combo;      // 以当前连击为基准，下一轮再攒够 rageCombo 才会触发
    // 触发大招不再清零连击：连击照常累加，冷却在后台计时
    window.__rageInfo.active = true;
    window.__rageInfo.left = rage;
    window.__rageInfo.cooldown = 0;
    syncCoinMul();
    window.__playerDtScale = FEEL.ragePlayerMul;
    setRageClass(true);
    say('杀红了眼！五秒内手更快、范围更广、金币翻倍，还能一击破甲');
    trauma = 1;
    impact = 0.95;
    flash = 0.24;
    rageRoar();
    // 开场爆裂圈 + 火星 + 金币迸射
    fx.push({ x: hand.x, y: hand.y, vx: 0, vy: 0, life: .5, maxLife: .5, ring: true });
    fx.push({ x: hand.x, y: hand.y, vx: 0, vy: 0, life: .34, maxLife: .34, ring: true });
    fx.push({ x: hand.x, y: hand.y, vx: 0, vy: 0, life: .22, maxLife: .22, burst: true, big: true });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.2832, sp = 140 + Math.random() * 190;
      fx.push({
        x: hand.x, y: hand.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: .42 + Math.random() * .3, color: i % 2 ? '#ff5a3a' : '#ffd166',
      });
    }
    try { navigator.vibrate && navigator.vibrate([24, 36, 42]); } catch (e) {}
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

  // ---------- 时间流速 / 震屏衰减 / 暴怒粒子 ----------
  const _update = update;
  update = function (dt) {
    realTime += dt;
    const wasRage = rage > 0;
    if (rage > 0) rage = Math.max(0, rage - dt);
    if (!wasRage && rage === 0 && rageFade > 0) rageFade = Math.max(0, rageFade - dt);
    if (wasRage && rage <= 0) {
      rageFade = 0.45;
      rageCd = FEEL.rageCooldown;
      setRageClass(false);
      say('杀红了眼结束，冷却 ' + FEEL.rageCooldown + ' 秒');
    }
    if (rage <= 0 && rageCd > 0) {
      rageCd = Math.max(0, rageCd - dt);
      if (rageCd <= 0) say('杀红了眼冷却结束，重新攒连击！');
    }
    if (rageAnnounce > 0) rageAnnounce = Math.max(0, rageAnnounce - dt);
    // 连击超时：手拍模式超过窗口没命中就归零显示，不要挂着旧 x 值等下一拍才变
    if (!window.__hookMode && !window.__gunMode && !window.__beatMode
        && combo > 0 && realTime - comboLastHitAt > FEEL.comboWindow) combo = 0;
    // 连击被清零（落空/误伤/其他工具清连击）时，触发基准跟着归零，保证下一轮重新攒够即可触发
    if (combo < lastRageAt) lastRageAt = combo;
    syncCoinMul();
    window.__rageInfo.active = rage > 0;
    window.__rageInfo.left = rage;
    window.__rageInfo.cooldown = rageCd;
    // 震屏按真实时间衰减，命中冻结时也在恢复
    if (trauma > 0) trauma = Math.max(0, trauma - dt * 3.2);
    if (rage > 0) {
      // 手掌残影轨迹
      rageTrail.push({ x: hand.x, y: hand.y, t: realTime });
      if (rageTrail.length > 14) rageTrail.shift();
      // 持续飘火星
      rageFxAcc += dt;
      while (rageFxAcc > 0.045) {
        rageFxAcc -= 0.045;
        const a = Math.random() * 6.2832, d = 12 + Math.random() * 26;
        fx.push({
          x: hand.x + Math.cos(a) * d, y: hand.y + Math.sin(a) * d,
          vx: Math.cos(a) * 22 + (Math.random() - .5) * 30,
          vy: -34 - Math.random() * 46,
          life: 0.32 + Math.random() * 0.28,
          color: Math.random() < 0.5 ? '#ff6a3a' : '#ffd166',
        });
      }
    } else {
      rageTrail.length = 0;
    }
    // 6.2：怒气期间蚊子/世界保持正常流速；只加快玩家手速与攻击冷却
    window.__playerDtScale = rageActive() ? FEEL.ragePlayerMul : 1;
    _update(dt);
  };

  // ---------- 暴怒画面：暗角 + 速度线 + 手掌红焰 + 倒计时 ----------
  function drawRage(ox, oy) {
    const on = rage > 0, k = on ? 1 : Math.max(0, rageFade / 0.45);
    if (k <= 0) return;
    const pulse = 0.5 + 0.5 * Math.sin(realTime * 14);
    const hx = hand.x + ox, hy = hand.y + oy;
    const rr = Math.max(46, radius() * 0.92);

    x.save();
    // 1) 四周红焰暗角
    const vg = x.createRadialGradient(480, 280, 150, 480, 280, 560);
    vg.addColorStop(0, 'rgba(255,60,30,0)');
    vg.addColorStop(0.62, 'rgba(255,50,26,' + (0.10 * k + 0.05 * pulse * k) + ')');
    vg.addColorStop(1, 'rgba(210,20,10,' + (0.42 * k + 0.10 * pulse * k) + ')');
    x.fillStyle = vg;
    x.fillRect(0, 0, 960, 540);

    // 2) 向心速度线
    x.save();
    x.translate(480, 280);
    x.strokeStyle = 'rgba(255,116,70,' + (0.28 * k) + ')';
    x.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a = i * 0.241 + Math.sin(realTime * 2 + i) * 0.05;
      const sp = 0.6 + ((i * 37) % 11) / 11;
      const rr0 = 330 + ((realTime * 420 * sp + i * 53) % 190);
      const rr1 = rr0 + 46 + ((i * 17) % 36);
      x.lineWidth = 1.5 + ((i * 7) % 3) * 0.8;
      x.globalAlpha = Math.max(0, 1 - rr0 / 540) * k;
      x.beginPath();
      x.moveTo(Math.cos(a) * rr0, Math.sin(a) * rr0 * 0.68);
      x.lineTo(Math.cos(a) * rr1, Math.sin(a) * rr1 * 0.68);
      x.stroke();
    }
    x.restore();

    // 3) 手掌残影
    for (let i = 0; i < rageTrail.length; i++) {
      const p = rageTrail[i];
      const age = realTime - p.t;
      if (age > 0.28) continue;
      const a = (1 - age / 0.28) * 0.28 * k;
      x.globalAlpha = a;
      x.fillStyle = '#ff5a32';
      x.beginPath();
      x.arc(p.x + ox, p.y + oy, 22 - age * 40, 0, 7);
      x.fill();
    }
    x.globalAlpha = 1;

    // 4) 手掌火焰光环（旋转火舌 + 爆裂光环）
    x.save();
    x.translate(hx, hy);
    x.globalCompositeOperation = 'lighter';
    const glow = x.createRadialGradient(0, 0, 4, 0, 0, rr * 1.55);
    glow.addColorStop(0, 'rgba(255,226,140,' + (0.40 * k) + ')');
    glow.addColorStop(0.4, 'rgba(255,110,50,' + (0.34 * k) + ')');
    glow.addColorStop(1, 'rgba(255,40,20,0)');
    x.fillStyle = glow;
    x.beginPath(); x.arc(0, 0, rr * 1.55, 0, 7); x.fill();

    // 火舌
    x.rotate(realTime * 3.4);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.2832;
      const ln = rr * (0.95 + 0.22 * Math.sin(realTime * 17 + i * 1.9));
      const w = 0.12 + 0.05 * Math.sin(realTime * 12 + i);
      x.beginPath();
      x.moveTo(Math.cos(a - w) * rr * 0.62, Math.sin(a - w) * rr * 0.62);
      x.lineTo(Math.cos(a) * ln, Math.sin(a) * ln);
      x.lineTo(Math.cos(a + w) * rr * 0.62, Math.sin(a + w) * rr * 0.62);
      x.closePath();
      x.fillStyle = i % 2 ? 'rgba(255,90,45,' + (0.34 * k) + ')' : 'rgba(255,196,90,' + (0.30 * k) + ')';
      x.fill();
    }
    // 旋转断环
    x.rotate(-realTime * 5.2);
    x.strokeStyle = 'rgba(255,214,140,' + (0.72 * k) + ')';
    x.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const a0 = i * Math.PI / 2 + 0.2;
      x.beginPath();
      x.arc(0, 0, rr * 0.86 + pulse * 3, a0, a0 + 0.85);
      x.stroke();
    }
    x.restore();

    // 5) 倒计时环 + 文字
    if (on) {
      const frac = Math.max(0, Math.min(1, rage / FEEL.rageSeconds));
      x.save();
      x.translate(hx, hy);
      x.strokeStyle = 'rgba(30,8,4,.55)';
      x.lineWidth = 5;
      x.beginPath(); x.arc(0, 0, rr + 13, 0, 6.2832); x.stroke();
      x.strokeStyle = '#ffb347';
      x.lineWidth = 4;
      x.beginPath(); x.arc(0, 0, rr + 13, -Math.PI / 2, -Math.PI / 2 + 6.2832 * frac); x.stroke();
      x.restore();
      x.font = 'bold 13px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = 'rgba(30,8,4,.88)';
      const label = '杀红了眼 ' + rage.toFixed(1) + 's';
      x.strokeText(label, hx, hy - rr - 22);
      x.fillStyle = '#ffd166';
      x.fillText(label, hx, hy - rr - 22);
      x.textAlign = 'left';
    }

    // 6) 触发瞬间大字
    if (rageAnnounce > 0) {
      const p = 1 - rageAnnounce / 1.15;
      const sc = 0.7 + Math.min(1, p * 4) * 0.42 - p * 0.12;
      const alpha = Math.min(1, rageAnnounce / 0.28);
      x.save();
      x.translate(480, 168);
      x.scale(sc, sc);
      x.globalAlpha = alpha;
      x.textAlign = 'center';
      x.font = 'bold 54px "Microsoft YaHei",system-ui';
      x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = 'rgba(48,6,2,.95)';
      x.strokeText('杀红了眼！', 0, 0);
      const grad = x.createLinearGradient(0, -44, 0, 16);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.48, '#ffb347');
      grad.addColorStop(1, '#ff3d22');
      x.fillStyle = grad;
      x.fillText('杀红了眼！', 0, 0);
      x.font = 'bold 17px "Microsoft YaHei",system-ui';
      x.lineWidth = 5; x.strokeStyle = 'rgba(48,6,2,.9)';
      x.strokeText('手更快 · 范围 +50% · 金币 ×2 · 一击破甲', 0, 28);
      x.fillStyle = '#ffe6ab';
      x.fillText('手更快 · 范围 +50% · 金币 ×2 · 一击破甲', 0, 28);
      x.restore();
      x.textAlign = 'left';
    }
  }

  // ---------- 屏震：整体位移（只动画面，不动判定） ----------
  const _draw = draw;
  draw = function () {
    let ox = 0, oy = 0;
    if (trauma > 0) {
      const s = trauma * trauma * FEEL.shakeMax;
      ox = Math.sin(realTime * 61) * s;
      oy = Math.sin(realTime * 47 + 1.7) * s * 0.8;
    }
    if (ox || oy) {
      x.save();
      x.translate(ox, oy);
      _draw();
      x.restore();
    } else {
      _draw();
    }
    if (rage > 0 || rageFade > 0) drawRage(ox, oy);
  };

  // 重开时清空
  const _reset = reset;
  reset = function () {
    trauma = 0; rage = 0; rageCd = 0; rageFade = 0; rageAnnounce = 0; combo = 0; lastRageAt = 0; comboLastHitAt = -1e9;
    rageTrail = []; rageFxAcc = 0;
    setRageClass(false);
    window.__coinMul = 1;
    window.__playerDtScale = 1;
    window.__rageInfo.active = false;
    window.__rageInfo.left = 0;
    window.__rageInfo.cooldown = 0;
    _reset();
  };

  // 暴怒 UI 高亮
  const st = document.createElement('style');
  st.textContent = `
  main.rage #hit{box-shadow:0 5px 0 rgba(6,10,18,.55),0 0 0 4px rgba(255,96,60,.35),0 0 28px rgba(255,86,40,.95)!important;animation:ragePulse .42s ease-in-out infinite alternate}
  main.rage #hit::after{background:conic-gradient(#ff7a4a calc(var(--cd,0) * 360deg), rgba(255,130,90,.22) 0)!important}
  main.rage #hudStats .hs.combo{background:rgba(118,22,10,.82)!important;border-color:#ff9a6a!important;box-shadow:0 0 14px rgba(255,96,52,.8)!important}
  main.rage #hudStats .hs.combo b{color:#ffd166!important}
  @keyframes ragePulse{from{filter:brightness(1)}to{filter:brightness(1.2) drop-shadow(0 0 10px #ff6a3a)}}
  `;
  document.head.appendChild(st);
})();
