// 蒲扇 / 平底锅
// 蒲扇（武器序号 3）：扇风驱离，不造成伤害、**不产生拍击误伤**；
//   把飞行蚊吹离、把落皮蚊中断吸血后吹走（不击杀）。
// 平底锅（武器序号 4）：大范围重击，伤害 3、间隔 1.25s、有 0.16s 前摇；
//   范围大 → 更容易压到皮肤造成误伤。
// 必须最后加载（在 gameplay-rules 之后）。
(function () {
  const FAN = { cooldown: 0.6, length: 170, halfAngle: 0.95, push: 100 };
  const PAN = { cooldown: 1.25, radius: 92, damage: 3, windup: 0.16 };

  let dir = { x: 1, y: 0 };
  let prevX = null, prevY = null;
  let fanFx = 0;                 // 风纹残影
  let panFx = 0;                 // 冲击波
  let panFxR = 0;
  let pending = [];              // 平底锅前摇待结算

  // ---------- 朝向 / 计时 ----------
  const _upd = update;
  update = function (dt) {
    _upd(dt);
    if (!running || paused) return;

    if (prevX !== null) {
      const dx = hand.x - prevX, dy = hand.y - prevY;
      const m = Math.hypot(dx, dy);
      if (m > 3) dir = { x: dx / m, y: dy / m };
    }
    prevX = hand.x; prevY = hand.y;
    if (fanFx > 0) fanFx = Math.max(0, fanFx - dt);
    if (panFx > 0) panFx = Math.max(0, panFx - dt);

    // 平底锅前摇结算
    for (let i = pending.length - 1; i >= 0; i--) {
      const p = pending[i];
      p.t -= dt;
      if (p.t <= 0) { pending.splice(i, 1); panImpact(p); }
    }
  };

  const _reset = reset;
  reset = function () {
    prevX = prevY = null; dir = { x: 1, y: 0 };
    fanFx = panFx = 0; pending = [];
    _reset();
  };

  // ---------- 音效 ----------
  let actx = null;
  function ctx() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    return actx;
  }
  function whoosh() {
    const c = ctx(); if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const t0 = c.currentTime;
      const n = Math.floor(c.sampleRate * 0.32);
      const buf = c.createBuffer(1, n, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) {
        const x = i / n;
        d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * x) * 0.9;
      }
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
      bp.frequency.setValueAtTime(420, t0);
      bp.frequency.exponentialRampToValueAtTime(1400, t0 + 0.22);
      const g = c.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.32, t0 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      src.connect(bp); bp.connect(g); g.connect(c.destination);
      src.start(t0); src.stop(t0 + 0.33);
    } catch (e) {}
  }
  function clang() {
    const c = ctx(); if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const t0 = c.currentTime;
      // 金属低频 + 噪声冲击
      const o = c.createOscillator(); o.type = 'square';
      o.frequency.setValueAtTime(420, t0);
      o.frequency.exponentialRampToValueAtTime(120, t0 + 0.18);
      const og = c.createGain();
      og.gain.setValueAtTime(0.24, t0);
      og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      o.connect(og); og.connect(c.destination); o.start(t0); o.stop(t0 + 0.23);

      const n = Math.floor(c.sampleRate * 0.22);
      const buf = c.createBuffer(1, n, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
      const src = c.createBufferSource(); src.buffer = buf;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const g = c.createGain(); g.gain.setValueAtTime(0.42, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      src.connect(hp); hp.connect(g); g.connect(c.destination);
      src.start(t0); src.stop(t0 + 0.23);
    } catch (e) {}
  }

  // ---------- 蒲扇 ----------
  function inCone(e) {
    const dx = e.x - hand.x, dy = e.y - hand.y;
    const d = Math.hypot(dx, dy);
    if (d < 4 || d > FAN.length) return false;
    const cos = (dx * dir.x + dy * dir.y) / d;
    return cos >= Math.cos(FAN.halfAngle);
  }

  function fanAttack() {
    cool = FAN.cooldown;
    attackId++; flash = 0.14; fanFx = 0.3; window.__hitWord = '呼!';
    let pushed = 0;
    for (const e of enemies) {
      if (e.dead || !inCone(e)) continue;
      const wasBiting = e.state === 'bite' || e.state === 'warn';
      e.state = 'evade';
      e.clock = 0;
      e.evadeX = Math.max(24, Math.min(936, e.x + dir.x * FAN.push));
      e.evadeY = Math.max(40, Math.min(500, e.y + dir.y * FAN.push));
      e.bite = false;
      pushed++;
      if (wasBiting) e._blown = true;
    }
    whoosh();
    try { impact = Math.max(impact || 0, 0.35); } catch (err) {}
    if (pushed) say('一阵风把 ' + pushed + ' 只蚊子吹开了');
    else say('扇风落空');
  }

  // ---------- 平底锅 ----------
  const _attack = attack;
  attack = function () {
    const wi = window.__weaponIndex;

    if (wi === 3) {                       // 蒲扇
      if (!running || paused || cool > 0) return;
      fanAttack();
      return;
    }

    if (wi === 4) {                       // 平底锅
      if (!running || paused || cool > 0) return;
      cool = PAN.cooldown;                // 前摇期间已进冷却，出手更“沉”
      attackId++; flash = 0.1;
      // 前摇：记录落点，稍后结算
      window.__hitWord = '哐!';
      pending.push({ t: PAN.windup, x: hand.x, y: hand.y, r: PAN.radius });
      if (typeof sfx === 'function' && typeof SFX !== 'undefined' && SFX.buf && SFX.buf.pan_hit) {
        try { sfx('pan_hit', { vol: 0.85 }); } catch (e) { clang(); }
      } else { clang(); }                 // 音效未就绪时退回合成声
      return;
    }

    return _attack();
  };

  function panImpact(p) {
    // 命中范围内敌人：总伤害 3
    let hits = 0;
    for (const e of enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) > p.r + 8) continue;
      hits++;
      e.hp -= PAN.damage;
      if (e.hp <= 0) die(e);
      else fx.push({ x: e.x, y: e.y, vx: 0, vy: -46, life: 0.7, maxLife: 0.7, popup: '-' + PAN.damage, red: true });
    }

    // 误伤：大范围更容易压到皮肤
    let mis = false;
    try {
      mis = window.__skin && window.__skin.ready
        ? window.__skin.hitCircle(p.x, p.y, p.r)
        : (Math.hypot(p.x - skin.x, p.y - skin.y) < p.r + skin.r ||
           Math.hypot(p.x - arm.x, p.y - arm.y) < p.r + arm.r);
    } catch (e) { mis = false; }
    if (mis) {
      window.__misjudged = true;
      sleep = Math.max(0, sleep - 8);
      wrong++; combo = 0;
      say('哐！锅沿压到皮肤了（睡眠 -8）');
    }

    panFx = 0.34; panFxR = p.r;
    try { impact = Math.max(impact || 0, 0.8); hitStop = Math.max(hitStop || 0, 0.06); } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(hits ? 26 : 12); } catch (e) {}
    if (hits) say('哐当！一锅 ' + hits + ' 只');
    enemies = enemies.filter((e) => !e.dead);
  }

  // ---------- 绘制 ----------
  const _draw = draw;
  draw = function () {
    _draw();
    const wi = window.__weaponIndex;

    // 蒲扇：风纹 + 常驻朝向箭头
    if (wi === 3) {
      const ang = Math.atan2(dir.y, dir.x);
      x.save();
      x.translate(hand.x, hand.y);
      x.rotate(ang);

      // 常驻提示箭头（很淡）
      x.globalAlpha = 0.22;
      x.strokeStyle = '#bfe9ff';
      x.lineWidth = 2;
      x.beginPath(); x.moveTo(38, 0); x.lineTo(58, 0); x.stroke();
      x.beginPath(); x.moveTo(50, -7); x.lineTo(60, 0); x.lineTo(50, 7); x.stroke();

      // 扇风残影
      if (fanFx > 0) {
        const k = fanFx / 0.3;
        x.globalAlpha = 0.55 * k;
        x.strokeStyle = '#d6f3ff';
        for (let i = 0; i < 3; i++) {
          const rr = 46 + i * 38 + (1 - k) * 34;
          x.lineWidth = 3 - i * 0.6;
          x.beginPath();
          x.arc(0, 0, rr, -FAN.halfAngle * 0.82, FAN.halfAngle * 0.82);
          x.stroke();
        }
      }
      x.restore();
      x.globalAlpha = 1;
    }

    // 平底锅：前摇警示 + 冲击波
    for (const p of pending) {
      const prog = 1 - Math.max(0, p.t) / PAN.windup;
      x.save();
      x.globalAlpha = 0.35 + prog * 0.35;
      x.strokeStyle = '#ffd08a';
      x.lineWidth = 3;
      x.setLineDash([8, 6]);
      x.beginPath(); x.arc(p.x, p.y, p.r, 0, Math.PI * 2); x.stroke();
      x.setLineDash([]);
      x.globalAlpha = 0.18 + prog * 0.22;
      x.fillStyle = '#ffcf86';
      x.beginPath(); x.arc(p.x, p.y, p.r * prog, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    if (panFx > 0) {
      const k = panFx / 0.34;
      const r = panFxR * (1.02 + (1 - k) * 0.22);
      x.save();
      x.globalAlpha = 0.75 * k;
      x.strokeStyle = '#fff0c2';
      x.lineWidth = 6 * k + 1;
      x.beginPath(); x.arc(hand.x, hand.y, r, 0, Math.PI * 2); x.stroke();
      x.globalAlpha = 0.35 * k;
      x.lineWidth = 2;
      x.beginPath(); x.arc(hand.x, hand.y, r * 0.72, 0, Math.PI * 2); x.stroke();
      x.restore();
    }
    x.globalAlpha = 1;
  };
})();
