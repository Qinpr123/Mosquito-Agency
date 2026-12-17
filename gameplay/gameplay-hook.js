// 捕蚊钩工具：摇杆/方向键限速瞄准，按「钩」/空格伸出并抓回；空钩也会收回并进入短冷却。
// 可在任意场景使用（卧室 / 河边）；普通蚊种被钩中后统一正常收线，只保留核心机制差异：
//   炸弹蚊：拖回安全拆弹（不引爆）；吊钟蚊：拉锯减速，要连按「钩」把拉锯进度拉满才恢复收线；群聚小蚊：一钩只拖回一小群 3 只，剩下的继续绕飞。
// 河边场景还会周期出现跳鱼：水面先给水花/轨迹预兆，鱼出水后才可钩中（判定收紧），拖回加薪资。
(function () {
  const H = CONFIG.hook;
  const P = CONFIG.pendulum;
  const anchor = { x: H.anchorX, y: H.anchorY };
  const LIM = 0.055; // 水平方向最小仰角，避免钩到地面（Canvas 中向上为负角度）
  const hookMod = () => (window.__toolMods && window.__toolMods.hook) || { grabRadiusAdd: 0, reelMul: 1, aimMul: 1, bonusGrab: 0 };

  const FLOCK_HOOK_BASE = 3; // 群聚小蚊：基础一钩拖回 3 只，技能「群钩·连珠」每级再 +1
  const flockHookN = () => FLOCK_HOOK_BASE + ((hookMod().bonusGrab) || 0);
  const REACT = {
    0: { pop: '钩中!' },
    1: { pop: '钩中!' },
    2: { pop: '钩中!' },
    3: { pop: '拆弹中!', msg: '钩住炸弹蚊：拖回来安全拆弹，不会引爆' },
    5: { pop: '挂住了!' },
    6: { reel: 1.55, pop: '钩住一小群!' },
  };

  // 跳鱼：预兆只提示落点与轨迹，出水后判定收紧（半径 30），拖回加薪资
  const FISH = {
    reward: 5,
    warn: 2.0,
    air: 2.6,
    first: 2.6,
    gapMin: 3.4,
    gapMax: 5.0,
    grabRadius: 30,
    spots: [
      { x0: 632, y0: 360, x1: 706, y1: 374, peak: 132 },
      { x0: 738, y0: 428, x1: 808, y1: 414, peak: 140 },
      { x0: 590, y0: 430, x1: 658, y1: 444, peak: 116 },
      { x0: 804, y0: 320, x1: 860, y1: 336, peak: 108 },
    ],
  };

  const state = {
    mode: false,
    phase: 'aim',        // aim | out | back
    len: 0,
    angle: -Math.PI / 2,
    targetAngle: -Math.PI / 2,
    hook: { x: anchor.x, y: anchor.y },
    grabbed: null,
    flockGrab: null,
    tug: 0,
    shake: 0,
    catchFlash: 0,
    lastPhase: 'aim',
    hitFragile: false,
  };

  const fish = [];
  let fishNext = FISH.first;
  let fishSeq = 0;
  window.__fish = fish;
  window.__fishInfo = {
    reward: FISH.reward, warn: FISH.warn, air: FISH.air, spots: FISH.spots,
    get next() { return fishNext; },
    force() { return fishOn() && window.__hookMode ? spawnFish(true) : null; },
  };
  window.__hookReactions = REACT;

  function clampAim(a) {
    a = Math.atan2(Math.sin(a), Math.cos(a)); // (-PI, PI]
    const lo = -Math.PI + LIM;                // 左上极限
    const hi = -LIM;                          // 右上极限
    if (a >= 0) return a <= Math.PI / 2 ? hi : lo;
    return Math.max(lo, Math.min(hi, a));
  }
  function shortestDelta(from, to) {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
  }

  function hookTone(kind) {
    if (!sound) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const t0 = audio.currentTime;
      const mk = (type, f0, f1, dur, vol, delay = 0) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t0 + delay);
        o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + delay + dur);
        g.gain.setValueAtTime(0.0001, t0 + delay);
        g.gain.exponentialRampToValueAtTime(vol, t0 + delay + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + delay + dur);
        o.connect(g); g.connect(audio.destination);
        o.start(t0 + delay); o.stop(t0 + delay + dur + 0.04);
      };
      if (kind === 'launch') { mk('sawtooth', 560, 210, 0.16, 0.055); mk('triangle', 920, 640, 0.12, 0.03); }
      else if (kind === 'catch') { mk('triangle', 880, 1320, 0.09, 0.065); mk('square', 440, 660, 0.06, 0.022); }
      else if (kind === 'reel') { mk('sine', 220, 80, 0.13, 0.07); mk('triangle', 520, 360, 0.08, 0.03, 0.02); }
      else if (kind === 'miss') { mk('sine', 260, 160, 0.09, 0.035); }
      else if (kind === 'break') { mk('sawtooth', 330, 90, 0.2, 0.06); mk('square', 180, 60, 0.16, 0.03, 0.03); }
      else if (kind === 'fish') { mk('triangle', 660, 990, 0.12, 0.07); mk('sine', 330, 520, 0.14, 0.045, 0.03); }
      else if (kind === 'warn') { mk('sine', 520, 720, 0.1, 0.04); mk('sine', 520, 720, 0.1, 0.04, 0.16); }
    } catch (e) {}
  }

  // ---------- 出钩入口：拦截基础 attack ----------
  window.__attackOverride = function () {
    if (!window.__hookMode) return false;
    if (!running || paused) return true;
    // 吊钟蚊拉锯：收线途中连按「钩」削掉拉锯量
    if (state.phase === 'back' && state.grabbed && state.grabbed.type === 5 && state.tug > 0) {
      state.tug = Math.max(0, state.tug - P.mashStep);
      state.grabbed._tug = state.tug;
      state.shake += 2.4;
      state.catchFlash = Math.max(state.catchFlash, 0.12);
      hookTone('reel');
      try { sfx('hit', { vol: 0.36, rate: 1.45 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(8); } catch (e) {}
      if (state.tug <= 0) say('吊钟蚊被拉稳了！收线恢复正常');
      return true;
    }
    if (state.phase !== 'aim') return true;
    if (cool > 0) return true;
    state.phase = 'out';
    state.len = 0;
    state.grabbed = null;
    state.tug = 0;
    state.shake = 0;
    state.hitFragile = false;
    state.hook.x = anchor.x; state.hook.y = anchor.y;
    cool = H.releaseCooldown;
    attackId++;
    flash = 0.14;
    window.__hits = 0;
    window.__misjudged = false;
    hookTone('launch');
    return true;
  };

  // ---------- 跳鱼 ----------
  function riverOn() { return window.__sceneId === 'river'; }
  // 河边第 1 夜（L7）只熟悉吊钟蚊与马灯，第 2 夜起才出现跳鱼
  function fishOn() { return riverOn() && window.__currentLevel !== 7; }
  function spawnFish(force) {
    if (!fishOn()) return null;
    if (!force && (fish.length > 0 || fishNext > 0)) return null;
    const s = FISH.spots[fishSeq++ % FISH.spots.length];
    const f = {
      ph: 'warn', t: 0, x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, peak: s.peak,
      warn: FISH.warn, air: FISH.air,
      x: s.x0, y: s.y0, rot: 0, reward: FISH.reward, _fish: true,
    };
    fish.push(f);
    if (!force) {
      fishNext = FISH.gapMin + Math.random() * (FISH.gapMax - FISH.gapMin);
      say(state.mode ? '水面冒泡了——鱼要跳起来！把捕蚊钩对准水花' : '水面冒泡了——有鱼要跳（用钩爪才能钩住加薪资）');
      hookTone('warn');
    }
    return f;
  }
  function updateFish(dt) {
    if (!fishOn() || !window.__hookMode) { if (fish.length) fish.length = 0; fishNext = FISH.first; return; }
    if (fish.length === 0) {
      fishNext -= dt;
      if (fishNext <= 0) spawnFish(false);
    }
    for (let i = fish.length - 1; i >= 0; i--) {
      const f = fish[i];
      f.t += dt;
      if (f.ph === 'warn') {
        f.x = f.x0; f.y = f.y0;
        if (f.t >= f.warn) {
          f.ph = 'air'; f.t = 0;
          say(state.mode ? ('跳鱼出水！用捕蚊钩钩住它，拖回薪资 +' + f.reward) : '跳鱼出水！这次带的是手拍，只有捕蚊钩才能钩鱼加薪资');
          try { tone(520); } catch (e) {}
        }
      } else if (f.ph === 'air') {
        const p = Math.min(1, f.t / FISH.air);
        const px = f.x, py = f.y;
        f.x = f.x0 + (f.x1 - f.x0) * p;
        f.y = f.y0 + (f.y1 - f.y0) * p - 4 * f.peak * p * (1 - p);
        f.rot = Math.atan2(f.y - py, f.x - px);
        if (p >= 1) {
          fish.splice(i, 1);
          for (let k = 0; k < 9; k++) {
            const a = Math.random() * 3.1416, sp = 40 + Math.random() * 90;
            fx.push({ x: f.x1, y: f.y1, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp, life: 0.35 + Math.random() * 0.2, color: '#bfe8ff' });
          }
        }
      }
    }
  }
  function fishSweep(prevLen, nextLen, dir) {
    let best = null;
    for (const f of fish) {
      // 只有鱼真正出水后才能钩中；水花/虚线预兆只提示出水位置，供提前瞄准
      if (f.ph !== 'air') continue;
      const rr = FISH.grabRadius + hookMod().grabRadiusAdd;
      const ex = f.x - anchor.x, ey = f.y - anchor.y;
      const proj = ex * dir.x + ey * dir.y;
      const px = ex - dir.x * proj, py = ey - dir.y * proj;
      const perp2 = px * px + py * py;
      if (perp2 > rr * rr) continue;
      const half = Math.sqrt(Math.max(0, rr * rr - perp2));
      const s0 = proj - half, s1 = proj + half;
      if (s1 < prevLen || s0 > nextLen) continue;
      if (s0 > H.range) continue;
      const hitLen = Math.max(prevLen, Math.min(nextLen, s0));
      if (!best || hitLen < best.hitLen) best = { fish: f, hitLen };
    }
    return best;
  }

  // ---------- 状态重置 ----------
  const _hookReset = reset;
  reset = function () {
    state.mode = !!window.__hookMode;
    state.phase = 'aim';
    state.len = 0;
    state.angle = -Math.PI / 2;
    state.targetAngle = -Math.PI / 2;
    state.hook.x = anchor.x; state.hook.y = anchor.y;
    state.grabbed = null;
    state.flockGrab = null;
    state.tug = 0;
    state.shake = 0;
    state.catchFlash = 0;
    state.hitFragile = false;
    fish.length = 0;
    fishNext = FISH.first;
    fishSeq = 0;
    window.__fishBonus = 0;
    window.__fishCaught = 0;
    _hookReset();
    if (state.mode) {
      // 底座固定在画面下方中央，捕蚊钩关不移动手掌
      hand.x = anchor.x; hand.y = anchor.y;
      cool = 0;
    }
  };

  // ---------- 每帧模拟 ----------
  function sweepHit(prevLen, nextLen, dir) {
    let best = null;
    const aimAng = Math.atan2(dir.y, dir.x);
    for (const e of enemies) {
      if (e.dead || e._hooked) continue;
      // 窄缝里的蚊子：只有瞄准方向正对角缝口才钩得到
      if (e._gap && e.state === 'gap') {
        const gAng = e._gap.angle != null ? e._gap.angle : Math.atan2(e._gap.y - anchor.y, e._gap.x - anchor.x);
        if (Math.abs(shortestDelta(aimAng, gAng)) > (e._gap.tol || 0.12)) continue;
      }
      const rr = H.grabRadius + hookMod().grabRadiusAdd + (e.type === 5 ? 7 : 0) + (e.type === 6 ? 4 : 0);
      const ex = e.x - anchor.x, ey = e.y - anchor.y;
      const proj = ex * dir.x + ey * dir.y;            // 沿瞄准方向的投影长度
      const px = ex - dir.x * proj, py = ey - dir.y * proj;
      const perp2 = px * px + py * py;
      if (perp2 > rr * rr) continue;
      const half = Math.sqrt(Math.max(0, rr * rr - perp2));
      const s0 = proj - half, s1 = proj + half;
      if (s1 < prevLen || s0 > nextLen) continue;      // 与本次扫过的线段不相交
      if (s0 > H.range) continue;
      const hitLen = Math.max(prevLen, Math.min(nextLen, s0));
      if (!best || hitLen < best.hitLen) best = { e, hitLen };
    }
    return best;
  }

  // 出钩线段先撞到未碎的易碎品（取最近的一个）
  function nearestFragile(prevLen, limit, dir) {
    const list = window.__fragiles;
    if (!list || !list.length) return null;
    let best = null;
    for (const f of list) {
      if (f.broken) continue;
      const ex = f.x - anchor.x, ey = f.y - anchor.y;
      const proj = ex * dir.x + ey * dir.y;
      const px = ex - dir.x * proj, py = ey - dir.y * proj;
      const rr = f.r;
      const perp2 = px * px + py * py;
      if (perp2 > rr * rr) continue;
      const half = Math.sqrt(Math.max(0, rr * rr - perp2));
      const s0 = proj - half, s1 = proj + half;
      if (s1 < prevLen || s0 > limit) continue;
      if (s0 <= 12 || s0 > H.range) continue;
      const hitLen = Math.max(prevLen, Math.min(limit, s0));
      if (!best || hitLen < best.hitLen) best = { f, hitLen };
    }
    return best;
  }

  function breakFragile(hit) {
    const f = hit.f;
    const pen = f.penalty || 5;
    f.broken = true;
    window.__fragileBroken = (window.__fragileBroken || 0) + 1;
    window.__fragileComp = (window.__fragileComp || 0) + pen;
    combo = 0;
    state.hitFragile = true;
    impact = 0.5;
    flash = 0.12;
    hitStop = 0.035;
    fx.push({ x: f.x, y: f.y - 4, vx: 0, vy: -28, life: 0.9, maxLife: 0.9, popup: '事后赔 -' + pen, red: true });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.2832, sp = 55 + Math.random() * 130;
      fx.push({ x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.4 + Math.random() * 0.3, color: i % 2 ? '#ffe6ab' : '#d9b26a' });
    }
    hookTone('break');
    try { sfx('wrong', { vol: 0.85 }); } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(22); } catch (e) {}
    say('捕蚊钩碰倒了' + f.name + '！不扣睡眠，结算时赔付 ' + pen + ' 资金');
  }
  window.__breakFragileByHand = function (f) {
    const pen = f.penalty || 5;
    f.broken = true;
    window.__fragileBroken = (window.__fragileBroken || 0) + 1;
    window.__fragileComp = (window.__fragileComp || 0) + pen;
    combo = 0;
    impact = 0.5;
    flash = 0.12;
    hitStop = 0.03;
    fx.push({ x: f.x, y: f.y - 4, vx: 0, vy: -28, life: 0.9, maxLife: 0.9, popup: '事后赔 -' + pen, red: true });
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.2832, sp = 55 + Math.random() * 130;
      fx.push({ x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.4 + Math.random() * 0.3, color: i % 2 ? '#ffe6ab' : '#d9b26a' });
    }
    hookTone('break');
    try { sfx('wrong', { vol: 0.85 }); } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(22); } catch (e) {}
    say('手掌拍倒了' + f.name + '！不扣睡眠，结算时赔付 ' + pen + ' 资金');
  };

  function startBackFish(f) {
    state.phase = 'back';
    state.grabbed = f;
    state.tug = 0;
    state.shake = 0;
    state.hitFragile = false;
    state.catchFlash = 0.35;
    const idx = fish.indexOf(f);
    if (idx >= 0) fish.splice(idx, 1);
    f.ph = 'hooked';
    f._hooked = true;
    f._rot = Math.atan2(anchor.y - f.y, anchor.x - f.x);
    combo += 1;
    window.__hits = 1;
    window.__misjudged = false;
    impact = 0.5;
    flash = 0.12;
    hitStop = 0.045;
    fx.push({ x: f.x, y: f.y, vx: 0, vy: -34, life: 0.62, maxLife: 0.62, popup: '跳鱼上钩!' });
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * 6.2832, sp = 50 + Math.random() * 100;
      fx.push({ x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.3 + Math.random() * 0.2, color: '#bfe8ff' });
    }
    hookTone('fish');
    try { sfx('hit', { vol: 0.8, rate: 1.2 }); } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(14); } catch (e) {}
    say('钩住跳鱼了！拖回来薪资 +' + f.reward);
  }

  function startBack(hit) {
    if (hit && hit._fish) { startBackFish(hit); return; }
    state.phase = 'back';
    state.grabbed = hit || null;
    state.flockGrab = null;
    state.tug = hit && hit.type === 5 ? P.tugSeconds : 0;
    state.shake = 0;
    if (hit) {
      state.hitFragile = false;
      hit._hookFromGap = !!(hit._gap && hit.state === 'gap');
      hit._gap = null;
      hit._hooked = true;
      hit._tug = hit.type === 5 ? P.tugSeconds : 0;
      hit.bite = false;
      // 群聚小蚊：只拖回离钩中点最近的一小群（含被钩中的一只），其余继续绕飞
      if (hit.type === 6 && hit._flock) {
        const others = hit._flock.members
          .filter((m) => !m.dead && !m._hooked && m !== hit)
          .sort((a, b) => Math.hypot(a.x - hit.x, a.y - hit.y) - Math.hypot(b.x - hit.x, b.y - hit.y));
        state.flockGrab = [hit].concat(others.slice(0, flockHookN() - 1));
        for (const m of state.flockGrab) { m._hooked = true; m.bite = false; m._gap = null; }
      }
      const R = REACT[hit.type] || {};
      if (hit.type === 3) hit._defused = true;   // 捕蚊钩钩中炸弹蚊 = 安全拆弹
      if (hit.type === 5) { hit.ringing = 0; hit.ringT = P.ringInterval + Math.random() * 1.5; }
      state.catchFlash = 0.35;
      combo += 1;
      window.__hits = 1;
      window.__misjudged = false;
      impact = 0.5;
      flash = 0.12;
      hitStop = 0.045;
      const pop = (R && R.pop) || (hit.type === 5 ? '挂住了!' : hit._hookFromGap ? '窄缝钩中!' : '钩中!');
      fx.push({ x: hit.x, y: hit.y, vx: 0, vy: -34, life: 0.62, maxLife: 0.62, popup: pop });
      hookTone('catch');
      try { sfx('hit', { vol: 0.85, rate: hit.type === 5 ? 0.85 : hit.type === 6 ? 1.3 : 1.05 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
      if (hit.type === 5) say('吊钟蚊上钩！连按「钩」把它拉稳，再收回绞盘');
      else if (hit.type === 3) say('钩住炸弹蚊：拖回来安全拆弹，不会引爆');
      else if (hit.type === 6) say('群聚小蚊：一钩拖回 ' + (state.flockGrab ? state.flockGrab.length : 1) + ' 只，剩下的继续绕飞' + (hit._hookFromGap ? '（从窄缝钩出）' : ''));
      else if (R && R.msg) say(R.msg + (hit._hookFromGap ? '（从窄缝钩出）' : ''));
      else if (hit._hookFromGap) say('钩中窄缝里的蚊子，正往外拖…');
    } else {
      state.tug = 0;
      hookTone('miss');
    }
  }

  const _hookUpdate = update;
  update = function (dt) {
    const wasFrozen = hitStop > 0;
    _hookUpdate(dt);
    if (!running || paused) return;
    if (wasFrozen) return;

    updateFish(dt);
    if (!state.mode) return;

    if (state.catchFlash > 0) state.catchFlash = Math.max(0, state.catchFlash - dt);

    // 瞄准输入：摇杆 + WASD/方向键，共用限速（键盘不再瞬转，摇杆轻推更慢）
    if (state.phase === 'aim') {
      let ax = joy.x, ay = joy.y;
      let kx = 0, ky = 0;
      if (keys.has('ArrowRight') || keys.has('d')) kx += 1;
      if (keys.has('ArrowLeft') || keys.has('a')) kx -= 1;
      if (keys.has('ArrowDown') || keys.has('s')) ky += 1;
      if (keys.has('ArrowUp') || keys.has('w')) ky -= 1;
      if (kx || ky) { ax += kx; ay += ky; }
      const mag = Math.hypot(ax, ay);
      if (mag > 0.22) {
        const target = clampAim(Math.atan2(ay, ax));
        const isKey = !!(kx || ky);
        const strength = Math.min(1, isKey ? 1 : mag);
        const scale = isKey ? 1 : (H.aimMinScale + (1 - H.aimMinScale) * strength);
        const maxStep = H.aimSpeed * hookMod().aimMul * scale * dt;
        const d = shortestDelta(state.angle, target);
        if (Math.abs(d) <= maxStep) state.angle = target;
        else state.angle += Math.sign(d) * maxStep;
        state.angle = clampAim(state.angle);
        state.targetAngle = target;
      }
    }

    const dir = { x: Math.cos(state.angle), y: Math.sin(state.angle) };

    if (state.phase === 'out') {
      const prev = state.len;
      const next = Math.min(H.range, prev + H.speedOut * dt);
      const eHit = sweepHit(prev, next, dir);
      const fHit = fishSweep(prev, next, dir);
      const limit = Math.min(eHit ? eHit.hitLen : next, fHit ? fHit.hitLen : next);
      const frag = nearestFragile(prev, limit, dir);
      if (frag) {
        state.len = frag.hitLen;
        state.hook.x = anchor.x + dir.x * state.len;
        state.hook.y = anchor.y + dir.y * state.len;
        breakFragile(frag);
        startBack(null);
      } else if (fHit && (!eHit || fHit.hitLen <= eHit.hitLen)) {
        state.len = fHit.hitLen;
        state.hook.x = anchor.x + dir.x * state.len;
        state.hook.y = anchor.y + dir.y * state.len;
        startBackFish(fHit.fish);
      } else if (eHit) {
        state.len = eHit.hitLen;
        state.hook.x = anchor.x + dir.x * state.len;
        state.hook.y = anchor.y + dir.y * state.len;
        startBack(eHit.e);
      } else if (next >= H.range) {
        state.len = H.range;
        startBack(null);
      } else {
        state.len = next;
      }
    } else if (state.phase === 'back') {
      let g = state.grabbed;
      if (g && !g._fish && g.dead) { g._hooked = false; g._tug = 0; state.grabbed = null; g = null; }
      const hm = hookMod();
      let sp = g ? H.speedBackCarry * hm.reelMul : H.speedBack * hm.reelMul;
      if (g && g._fish) {
        // 跳鱼：轻快拖回
        sp = H.speedBackCarry * 1.15 * hm.reelMul;
      } else if (g) {
        const R = REACT[g.type] || {};
        let mul = R.reel || 1;
        if (g.type === 5 && state.tug > 0) {
          // 吊钟蚊拉锯：拉锯量只靠连按「钩」削掉，拉满前收线变慢
          g._tug = state.tug;
          const f = state.tug / P.tugSeconds;
          mul *= P.tugMinMul + (1 - P.tugMinMul) * (1 - f);
          state.shake += dt;
        }
        sp *= mul;
      }
      state.len = Math.max(0, state.len - sp * dt);
      if (g) {
        g.age = (g.age || 0) + dt;
        g.bite = false;
      }
      if (state.len <= 0) {
        const caught = state.grabbed;
        state.grabbed = null;
        state.phase = 'aim';
        state.len = 0;
        state.tug = 0;
        state.shake = 0;
        state.hook.x = anchor.x; state.hook.y = anchor.y;
        cool = Math.max(cool, H.releaseCooldown);
        if (caught && caught._fish) {
          const reward = caught.reward || FISH.reward;
          window.__fishBonus = (window.__fishBonus || 0) + reward;
          window.__fishCaught = (window.__fishCaught || 0) + 1;
          state.catchFlash = 0.35;
          impact = 0.62;
          hitStop = 0.05;
          fx.push({ x: anchor.x, y: anchor.y - 34, vx: 0, vy: -40, life: 0.95, maxLife: 0.95, popup: '薪资 +' + reward });
          for (let i = 0; i < 12; i++) {
            const a = Math.random() * 6.2832, s2 = 50 + Math.random() * 120;
            fx.push({ x: anchor.x, y: anchor.y - 10, vx: Math.cos(a) * s2, vy: Math.sin(a) * s2 - 30, life: 0.35 + Math.random() * 0.25, color: i % 2 ? '#bfe8ff' : '#ffe6ab' });
          }
          hookTone('fish');
          try { sfx('hit', { vol: 0.9, rate: 1.25 }); } catch (e) {}
          try { navigator.vibrate && navigator.vibrate([12, 30, 16]); } catch (e) {}
          say('钩到一条跳鱼！薪资 +' + reward);
          fishNext = Math.max(fishNext, 2.4);
        } else if (caught && caught.type === 6 && state.flockGrab && state.flockGrab.length) {
          const list = state.flockGrab;
          state.flockGrab = null;
          const flockRef = list[0] && list[0]._flock;
          let n = 0;
          for (const m of list) {
            if (m.dead) continue;
            m._hooked = false; m._flock = null;
            die(m); n++;
          }
          const rest = flockRef ? flockRef.members.filter((m) => !m.dead).length : 0;
          state.catchFlash = 0.35;
          impact = 0.66; flash = 0.12; hitStop = 0.055;
          fx.push({ x: anchor.x, y: anchor.y - 34, vx: 0, vy: -36, life: .85, maxLife: .85, popup: '小群 +' + n });
          hookTone('reel');
          try { sfx('hit', { vol: 0.9, rate: 1.3 }); } catch (e) {}
          try { navigator.vibrate && navigator.vibrate([12, 26, 16]); } catch (e) {}
          if (rest > 0 && n > 1) say('拖回一小群！×' + n + '，剩下的群聚小蚊继续绕飞');
          else if (rest > 0) say('群聚小蚊到手！剩下的继续绕飞');
          else if (n > 1) say('拖回一小群！×' + n + '，这一群清完了');
          else say('群聚小蚊到手！');
        } else if (caught) {
          caught._hooked = false;
          caught._tug = 0;
          caught.x = anchor.x;
          caught.y = anchor.y - 10;
          const idx = enemies.indexOf(caught);
          if (idx >= 0) enemies.splice(idx, 1);
          state.catchFlash = 0.35;
          impact = 0.6;
          hitStop = 0.05;
          die(caught);
          hookTone('reel');
          try { navigator.vibrate && navigator.vibrate(18); } catch (e) {}
          if (caught.type === 5) say('吊钟蚊到手！赏金 +' + P.reward);
          else if (caught.type === 3) {
            window.__bombsDefused = (window.__bombsDefused || 0) + 1;
            say('安全拆弹！炸弹蚊没有引爆');
          }
          else if (caught.type === 6) say('群聚小蚊到手！');
          else if (caught._hookFromGap) {
            window.__gapCaught = (window.__gapCaught || 0) + 1;
            say('从窄缝里钩出来了！');
          }
        } else {
          combo = 0;
          if (state.hitFragile) state.hitFragile = false;
          else say('空钩了，等钩子收回来再甩');
        }
      }
    } else {
      // aim：钩头停在绞盘上
      state.hook.x = anchor.x;
      state.hook.y = anchor.y;
    }

    // 钩头坐标始终跟随当前长度
    if (state.phase !== 'aim') {
      state.hook.x = anchor.x + dir.x * state.len;
      state.hook.y = anchor.y + dir.y * state.len;
    } else {
      state.hook.x = anchor.x;
      state.hook.y = anchor.y;
    }

    // 被钩目标跟随钩头，不同蚊种有不同挣扎抖动
    if (state.phase === 'back' && state.grabbed) {
      const g = state.grabbed;
      if (g._fish) {
        g.x = state.hook.x; g.y = state.hook.y;
        g._rot = Math.atan2(anchor.y - state.hook.y, anchor.x - state.hook.x);
      } else if (g.type === 6 && state.flockGrab && state.flockGrab.length > 1) {
        // 这一小群挂在钩头附近一起拖回，其余的仍在天上绕飞
        let k = 0;
        for (const m of state.flockGrab) {
          if (m.dead) continue;
          const a = k * 1.9 + 0.4, rr = 5 + (k % 3) * 5;
          m.x = Math.max(14, Math.min(946, state.hook.x + Math.cos(a) * rr));
          m.y = Math.max(30, Math.min(500, state.hook.y + Math.sin(a) * rr + Math.sin(visualTime * 40 + k) * 1.2));
          m._hooked = true; m.bite = false; k++;
        }
      } else {
        let jx = 0, jy = 0;
        if (g.type === 5 && state.tug > 0) {
          jx = Math.sin(visualTime * 44) * 3.2; jy = Math.cos(visualTime * 38) * 1.8;
        } else if (g.type === 6) {
          jx = Math.sin(visualTime * 40) * 1.2;
        }
        g.x = Math.max(14, Math.min(946, state.hook.x + jx));
        g.y = Math.max(30, Math.min(500, state.hook.y + jy));
      }
    }

    // 清理炸弹连锁等留下的已死亡个体，避免阻塞波次结算
    if (enemies.some((e) => e.dead)) enemies = enemies.filter((e) => !e.dead);

    hand.x = anchor.x; hand.y = anchor.y;
  };

  // ---------- 绘制 ----------
  const hookArt = new Image();
  hookArt.src = 'assets/art/ui/home/kit-hook.webp';
  function drawHookHead(hx, hy, angle, closed) {
    x.save();
    x.translate(hx, hy);
    x.rotate(angle);
    if (hookArt.naturalWidth) {
      // Keep the opening centered on the original grab point, not the sprite center.
      x.scale(.16, closed ? .105 : .16);
      x.rotate(.82);
      x.drawImage(hookArt, -262, -83);
      x.restore();
      return;
    }
    // 连接杆
    x.lineCap = 'round';
    x.strokeStyle = '#12202c'; x.lineWidth = 6.5;
    x.beginPath(); x.moveTo(-20, 0); x.lineTo(5, 0); x.stroke();
    x.strokeStyle = '#dfe8ef'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(-20, 0); x.lineTo(6, 0); x.stroke();
    // 双爪
    const out = closed ? 0.62 : 1;
    for (const pass of [0, 1]) {
      for (const sgn of [-1, 1]) {
        x.beginPath();
        x.moveTo(3, 0);
        x.quadraticCurveTo(17, sgn * 11 * out, 11, sgn * 18 * out);
        if (pass === 0) { x.strokeStyle = '#12202c'; x.lineWidth = 6; }
        else { x.strokeStyle = '#f1cf86'; x.lineWidth = 2.8; }
        x.stroke();
      }
    }
    // 中心铆钉与高光
    x.fillStyle = '#fff3cf';
    x.beginPath(); x.arc(6 + Math.sin(visualTime * 6) * 1.1, 0, 2.2, 0, 7); x.fill();
    x.restore();
  }

  function drawBellWaves() {
    if (!window.__hookMode) return;
    for (const e of enemies) {
      if (e.type !== 5 || e.dead) continue;
      if (e.ringing > 0) {
        const p = 1 - e.ringing / P.ringWindup;   // 0 → 1
        x.save();
        for (let k = 0; k < 2; k++) {
          const pp = Math.max(0, Math.min(1, p - k * 0.18));
          const rr = 22 + pp * 300;
          x.globalAlpha = Math.max(0, (1 - pp) * 0.62);
          x.strokeStyle = k ? '#ffe6ab' : '#ffb45e';
          x.lineWidth = k ? 2 : 3.5;
          x.beginPath(); x.arc(e.x, e.y, rr, 0, 7); x.stroke();
        }
        x.restore();
      } else if ((e.ringT ?? 99) < 1.5 && !e._hooked) {
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * 12);
        x.save();
        x.globalAlpha = 0.32 + 0.36 * pulse;
        x.strokeStyle = '#ffb45e'; x.lineWidth = 2; x.setLineDash([6, 5]);
        x.beginPath(); x.arc(e.x, e.y, 30 + pulse * 4, 0, 7); x.stroke();
        x.setLineDash([]);
        x.restore();
      }
    }
  }

  function drawFishBody(fx, fy, rot, tailWag) {
    x.save();
    x.translate(fx, fy);
    x.rotate(rot || 0);
    const wag = Math.sin(visualTime * 26) * 0.35;
    // 尾鳍
    x.save();
    x.translate(-13, 0);
    x.rotate(wag * 0.5);
    x.fillStyle = '#7fb0d4';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(-11, -7); x.lineTo(-8, 0); x.lineTo(-11, 7); x.closePath(); x.fill();
    x.strokeStyle = '#23425e'; x.lineWidth = 1.5; x.stroke();
    x.restore();
    // 背鳍
    x.fillStyle = '#e8a04c';
    x.beginPath(); x.moveTo(-3, -5); x.lineTo(3, -12); x.lineTo(8, -4); x.closePath(); x.fill();
    // 身体
    const g = x.createLinearGradient(0, -8, 0, 8);
    g.addColorStop(0, '#dff3ff');
    g.addColorStop(0.45, '#9cc8e8');
    g.addColorStop(1, '#f2b260');
    x.fillStyle = g;
    x.beginPath(); x.ellipse(0, 0, 15, 7.2, 0, 0, 7); x.fill();
    x.strokeStyle = '#1c354f'; x.lineWidth = 1.8; x.stroke();
    // 侧线高光
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.4;
    x.beginPath(); x.arc(-1, -0.5, 10, -2.4, -0.7); x.stroke();
    // 眼睛
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(8, -1.8, 2.4, 0, 7); x.fill();
    x.fillStyle = '#142a3c';
    x.beginPath(); x.arc(8.6, -1.8, 1.25, 0, 7); x.fill();
    x.restore();
  }

  function drawFish() {
    if (!fishOn()) return;
    for (const f of fish) {
      if (f.ph === 'warn') {
        const p = Math.min(1, f.t / f.warn);
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * 10);
        x.save();
        // 水面水花涟漪（前置提示）
        for (let k = 0; k < 3; k++) {
          const pp = (p + k * 0.27) % 1;
          x.globalAlpha = (1 - pp) * 0.75;
          x.strokeStyle = '#bfeaff';
          x.lineWidth = 2.4;
          x.beginPath();
          x.ellipse(f.x0, f.y0, 10 + pp * 42, 4 + pp * 14, 0, 0, 7);
          x.stroke();
        }
        // 预警虚线弧：显示鱼跃轨迹
        x.globalAlpha = 0.42 + 0.24 * pulse;
        x.strokeStyle = '#8fe0ff';
        x.lineWidth = 2;
        x.setLineDash([6, 7]);
        x.beginPath();
        for (let i = 0; i <= 16; i++) {
          const q = i / 16;
          const qx = f.x0 + (f.x1 - f.x0) * q;
          const qy = f.y0 + (f.y1 - f.y0) * q - 4 * f.peak * q * (1 - q);
          if (i === 0) x.moveTo(qx, qy); else x.lineTo(qx, qy);
        }
        x.stroke();
        x.setLineDash([]);
        // 倒计时提示环
        x.globalAlpha = 0.95;
        x.strokeStyle = 'rgba(10,26,40,.75)'; x.lineWidth = 5;
        x.beginPath(); x.arc(f.x0, f.y0 - 34, 14, 0, 7); x.stroke();
        x.strokeStyle = '#8fe0ff'; x.lineWidth = 3.5;
        x.beginPath(); x.arc(f.x0, f.y0 - 34, 14, -Math.PI / 2, -Math.PI / 2 + 6.2832 * p); x.stroke();
        // 判定圈只在出水阶段出现（真实可钩范围），预兆阶段只提示落点
        x.globalAlpha = 0.95;
        x.font = 'bold 11px "Microsoft YaHei",system-ui';
        x.textAlign = 'center';
        x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(6,18,30,.88)';
        x.strokeText('鱼跃预兆 · 提前瞄准', f.x0, f.y0 - 56);
        x.fillStyle = '#9fe6ff';
        x.fillText('鱼跃预兆 · 提前瞄准', f.x0, f.y0 - 56);
        x.textAlign = 'left';
        x.restore();
      } else if (f.ph === 'air') {
        x.save();
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * 12);
        x.globalAlpha = 0.36 + 0.28 * pulse;
        x.strokeStyle = '#bfeaff';
        x.lineWidth = 2.4;
        x.setLineDash([6, 6]);
        x.beginPath();
        x.arc(f.x, f.y, FISH.grabRadius + hookMod().grabRadiusAdd, 0, 7);
        x.stroke();
        x.setLineDash([]);
        x.restore();
        drawFishBody(f.x, f.y, f.rot, f.t / FISH.air);
      }
    }
    // 被钩住的跳鱼跟随钩头
    const g = state.grabbed;
    if (g && g._fish) drawFishBody(g.x, g.y, g._rot || 0, 0.5);
  }

  function drawHook() {
    if (!state.mode) return;
    drawBellWaves();
    const ax = anchor.x, ay = anchor.y;
    const dir = { x: Math.cos(state.angle), y: Math.sin(state.angle) };
    const hx = state.hook.x, hy = state.hook.y;
    const grabbed = state.grabbed;
    const tugging = !!(grabbed && !grabbed._fish && grabbed.type === 5 && state.tug > 0 && state.phase === 'back');

    // 瞄准引导虚线
    if (state.phase === 'aim') {
      const start = 26, end = H.range;
      x.save();
      x.strokeStyle = 'rgba(255,226,150,.42)';
      x.lineWidth = 2;
      x.setLineDash([7, 9]);
      x.lineDashOffset = -visualTime * 34;
      x.beginPath();
      x.moveTo(ax + dir.x * start, ay + dir.y * start);
      x.lineTo(ax + dir.x * end, ay + dir.y * end);
      x.stroke();
      x.setLineDash([]);
      // 射程末端圆点
      const ex = ax + dir.x * end, ey = ay + dir.y * end;
      x.globalAlpha = 0.65;
      x.strokeStyle = '#ffe6ab'; x.lineWidth = 2;
      x.beginPath(); x.arc(ex, ey, 7, 0, 7); x.stroke();
      x.beginPath(); x.arc(ex, ey, 2, 0, 7); x.fillStyle = '#ffe6ab'; x.fill();
      // 角度小箭头（底座外侧）
      const px = ax + dir.x * 44, py = ay + dir.y * 44;
      x.globalAlpha = 0.9;
      x.save(); x.translate(px, py); x.rotate(state.angle);
      x.fillStyle = '#ffe6ab';
      x.beginPath(); x.moveTo(8, 0); x.lineTo(-4, -5); x.lineTo(-4, 5); x.closePath(); x.fill();
      x.restore();
      x.restore();
    }

    // 绳索
    if (state.len > 1) {
      x.save();
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(8,16,26,.88)';
      x.lineWidth = 6.5;
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(hx, hy); x.stroke();
      x.strokeStyle = tugging ? (Math.sin(visualTime * 44) > 0 ? '#ffb45e' : '#ffe6ab') : '#c99a55';
      x.lineWidth = tugging ? 3.4 : 2.8;
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(hx, hy); x.stroke();
      if (tugging) {
        x.strokeStyle = 'rgba(255,236,180,.9)';
        x.lineWidth = 1.5;
        for (let i = 1; i <= 3; i++) {
          const t = i / 4;
          const rx = ax + (hx - ax) * t, ry = ay + (hy - ay) * t;
          const off = Math.sin(visualTime * 42 + i * 1.7) * 7;
          x.beginPath(); x.moveTo(rx + dir.y * off - dir.x * 4, ry - dir.x * off - dir.y * 4);
          x.lineTo(rx + dir.y * off + dir.x * 4, ry - dir.x * off + dir.y * 4); x.stroke();
        }
      }
      x.restore();
    }

    // 绞盘底座
    x.save();
    x.translate(ax, ay);
    x.fillStyle = 'rgba(6,12,20,.55)';
    x.beginPath(); x.ellipse(0, 9, 30, 12, 0, 0, 7); x.fill();
    x.fillStyle = '#2b3b4d'; x.strokeStyle = '#0d1721'; x.lineWidth = 3;
    x.beginPath(); x.arc(0, 0, 21, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#b98b45'; x.strokeStyle = '#6a4a1b'; x.lineWidth = 2;
    x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fill(); x.stroke();
    const spin = state.phase === 'aim' ? Math.sin(visualTime * 1.6) * 0.15
      : visualTime * (state.phase === 'out' ? 8 : -7);
    x.save(); x.rotate(spin);
    x.strokeStyle = '#5d3f16'; x.lineWidth = 2.4; x.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      x.beginPath(); x.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); x.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); x.stroke();
    }
    x.restore();
    x.fillStyle = '#ffe6ab'; x.strokeStyle = '#6a4a1b'; x.lineWidth = 1.5;
    x.beginPath(); x.arc(0, 0, 4.4, 0, 7); x.fill(); x.stroke();
    // 可发射时的脉动环
    if (state.phase === 'aim' && cool <= 0 && running) {
      const pulse = 0.5 + 0.5 * Math.sin(visualTime * 5);
      x.globalAlpha = 0.3 + 0.28 * pulse;
      x.strokeStyle = '#ffe6ab'; x.lineWidth = 2; x.setLineDash([5, 6]);
      x.beginPath(); x.arc(0, 0, 27 + pulse * 3, 0, 7); x.stroke();
      x.setLineDash([]);
      x.globalAlpha = 1;
    }
    x.restore();

    // 钩头（始终画在绞盘上方；收在底座时也可见）
    drawHookHead(hx, hy, state.angle, !!state.grabbed || state.phase === 'back');

    // 抓中闪光 / 拉锯提示
    if (state.catchFlash > 0) {
      const p = 1 - state.catchFlash / 0.35;
      x.save();
      x.globalAlpha = Math.max(0, 1 - p);
      x.strokeStyle = '#ffe6ab'; x.lineWidth = 4 * (1 - p * 0.6);
      x.beginPath(); x.arc(ax, ay, 22 + p * 34, 0, 7); x.stroke();
      x.restore();
    }
    if (tugging) {
      const bw = 46, bx = ax - bw / 2, by = ay - 58;
      x.save();
      x.fillStyle = 'rgba(10,18,28,.75)';
      x.beginPath(); x.roundRect ? x.roundRect(bx - 3, by - 3, bw + 6, 14, 6) : x.rect(bx - 3, by - 3, bw + 6, 14);
      x.fill();
      const frac = Math.max(0, Math.min(1, 1 - state.tug / P.tugSeconds));
      x.fillStyle = '#ffb45e';
      x.beginPath();
      if (x.roundRect) x.roundRect(bx, by, Math.max(4, bw * frac), 8, 4); else x.rect(bx, by, Math.max(4, bw * frac), 8);
      x.fill();
      x.font = 'bold 11px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(6,18,30,.88)';
      x.strokeText('连按「钩」', ax, by - 10);
      x.fillStyle = '#ffe6ab';
      x.fillText('连按「钩」', ax, by - 10);
      x.textAlign = 'left';
      x.strokeStyle = 'rgba(255,230,160,.85)'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(ax - 6, ay - 43); x.lineTo(ax, ay - 50); x.lineTo(ax + 6, ay - 43); x.stroke();
      x.restore();
    }
  }

  const _hookDraw = draw;
  draw = function () {
    _hookDraw();
    drawFish();
    drawHook();
  };

  window.__hook = state;
  window.__hookResetVisual = function () {
    state.catchFlash = 0; state.shake = 0;
  };
})();
