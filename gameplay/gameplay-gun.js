// 夜视蚊枪：停电夜专属工具
// 常规视角初始夜视范围较小；会飞的蚊子偶尔自然飞过发声物旁，出保护圈才可打，圈内开火会误击发声物
// 隐身蚊静止拟态，常规视角只剩极淡折射雾晕与偶发微光，准星停留可识别、放大镜片看破拟态
// 按「射」一次放大，只有镜片内的小蚊清晰可见（复用已有素材）并看破拟态，再按「射」开火；放大耗电，耗尽自动冷却
// 最后一波有攻击型花蚊带红环预警扑向客户，需优先打掉；打偏会惊飞附近蚊子；本夜限时清光 12 只
(function () {
  const G = () => CONFIG.gun;
  const B = () => CONFIG.blackout || {};
  const gunMods = () => (window.__toolMods && window.__toolMods.gun) || { moveMul: 1, visionAdd: 0, hitRadiusAdd: 0, scareAdd: 0, scopeMaxAdd: 0 };
  const gunMaxEnergy = () => (G().scopeMax || 100) + (gunMods().scopeMaxAdd || 0);
  const isDark = (e) => !!(e && (e._dark || e.type === 8));
  const isAttacking = (e) => !!(e && e._attacker && e._atkMode && e._atkMode !== 'idle');
  const enemyMoving = (e) => (e.state !== 'hide' && !(e._gap && e.state === 'gap')) || !!e._moving || !!e._noise || !!e._roamObs || isAttacking(e) || (e._dark && e.type === 1);
  // 隐身蚊拟态期在常规夜视里几乎不可见（仅极淡折射疑点）；被惊飞/换位时短暂显形；放大镜片下始终清晰
  const stealthExposed = (e) => e.type !== 8 || !e._cloak || e._moving || e.state === 'startled';
  const ART_KEY = { 0: 'mosquito', 1: 'flower', 2: 'armor', 3: 'bomb' };
  const noiseGuardFor = (e) => {
    const pad = B().noiseGuard ?? 8;
    for (const n of (window.__noises || [])) {
      if (Math.hypot(e.x - n.x, e.y - n.y) <= n.r + pad) return n;
    }
    return null;
  };

  const TYPE_NAME = { 0: '家蚊', 1: '花蚊', 2: '装甲蚊', 3: '炸弹蚊', 8: '隐身蚊' };
  const TYPE_SCALE = { 0: 1.04, 1: 0.98, 2: 1.12, 3: 1.04, 8: 1.12 };
  const drawScale = (e) => TYPE_SCALE[e.type] || 1;
  const TYPE_STYLE = {
    0: { col: '#7fe4e8', hot: '#c5f7f4', glow: '90,220,230', hotGlow: '150,235,235', sc: 0.96 },
    1: { col: '#ffd6a6', hot: '#fff0d2', glow: '255,190,120', hotGlow: '255,214,160', sc: 0.9 },
    2: { col: '#ffe2a0', hot: '#fff4cc', glow: '255,214,130', hotGlow: '255,232,170', sc: 1.04 },
    3: { col: '#ffb29c', hot: '#ffd2c0', glow: '255,130,92', hotGlow: '255,170,130', sc: 0.98 },
    8: { col: '#8ff0c8', hot: '#c9ffe6', glow: '110,240,190', hotGlow: '170,250,220', sc: 0.96 },
  };
  const PALETTES = {
    0: {
      halo: ['rgba(110,232,240,.30)', 'rgba(70,190,210,.12)', 'rgba(40,150,180,0)'],
      wing: ['rgba(224,251,255,.72)', 'rgba(150,220,235,.25)'], wingStroke: 'rgba(190,246,252,.9)', wingVein: 'rgba(238,253,255,.62)',
      body: ['#6a7e8e', '#3d4d5c', '#25323d'], thorax: '#566979', head: '#2c3a47', rim: 'rgba(150,236,244,.55)', eye: '#ffd56b',
    },
    1: {
      halo: ['rgba(255,206,140,.26)', 'rgba(255,160,90,.11)', 'rgba(190,100,40,0)'],
      wing: ['rgba(255,244,228,.74)', 'rgba(255,190,130,.26)'], wingStroke: 'rgba(255,222,182,.92)', wingVein: 'rgba(255,250,236,.62)',
      body: ['#e09963', '#a55a33', '#5e3020'], thorax: '#c77a48', head: '#4a2a20', rim: 'rgba(255,206,150,.62)', eye: '#fff1c4',
    },
    2: {
      halo: ['rgba(255,224,150,.28)', 'rgba(210,170,90,.12)', 'rgba(140,100,40,0)'],
      wing: ['rgba(244,252,255,.66)', 'rgba(190,210,220,.22)'], wingStroke: 'rgba(228,242,246,.9)', wingVein: 'rgba(255,250,232,.55)',
      body: ['#a99a6c', '#6d6246', '#3c3528'], thorax: '#8e8158', head: '#3a3427', rim: 'rgba(255,226,156,.66)', eye: '#fff0b4',
    },
    3: {
      halo: ['rgba(255,140,100,.30)', 'rgba(210,80,50,.13)', 'rgba(140,40,20,0)'],
      wing: ['rgba(255,230,220,.66)', 'rgba(230,150,130,.22)'], wingStroke: 'rgba(255,208,190,.9)', wingVein: 'rgba(255,240,232,.55)',
      body: ['#d55c40', '#8c3225', '#4c1b16'], thorax: '#a83e2c', head: '#421914', rim: 'rgba(255,170,140,.66)', eye: '#ffe17a',
    },
    8: {
      halo: ['rgba(110,244,196,.34)', 'rgba(70,205,170,.13)', 'rgba(40,160,140,0)'],
      wing: ['rgba(224,255,240,.74)', 'rgba(140,228,198,.28)'], wingStroke: 'rgba(188,252,226,.92)', wingVein: 'rgba(238,253,255,.62)',
      body: ['#6ea890', '#35655a', '#1e3d38'], thorax: '#5c8f7e', head: '#294740', rim: 'rgba(170,250,216,.62)', eye: '#ffd56b',
    },
  };

  let scope = false;
  let cooldown = 0;
  let shotFlash = 0;
  let scopeFlash = 0;
  let swayPhase = 0;
  let timeLeft = 0;
  let timedOut = false;
  let shotKick = 0;
  let scopeEnergy = 100;   // 镜头电量：放大时持续消耗，耗尽强制退出并冷却
  let scopeLock = 0;       // 镜头冷却（电量耗尽后暂时不能放大）

  // 炸弹蚊局部闪光照明
  let localRevealUntil = 0;
  let localRevealX = 0, localRevealY = 0, localRevealR = 0;

  let gunAC = null, noiseBuf = null;

  let snapCanvas = null;
  function getSnap() {
    if (!snapCanvas) {
      snapCanvas = document.createElement('canvas');
      snapCanvas.width = 960;
      snapCanvas.height = 540;
    }
    return snapCanvas;
  }

  function swayOffsets() {
    const g = G();
    return {
      x: Math.sin(swayPhase * 2.3) * g.aimSway,
      y: Math.cos(swayPhase * 3.1) * g.aimSway * 0.8,
    };
  }

  // 实际瞄准点（世界坐标）：常规=准星，放大=带轻微摇晃的准星
  function aimWorld() {
    if (!scope) return { x: hand.x, y: hand.y };
    const s = swayOffsets();
    const z = G().aimZoom;
    return { x: hand.x + s.x / z, y: hand.y + s.y / z };
  }

  // ---------- 射击/发现音效（tone 已被音频层接管为空实现，这里用 WebAudio 合成） ----------
  function audioCtxForGun() {
    try {
      if (gunAC) return gunAC;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      gunAC = new AC();
      return gunAC;
    } catch (e) { return null; }
  }
  function gunTone(kind) {
    if (typeof sound !== 'undefined' && !sound) return;
    const c = audioCtxForGun();
    if (!c) return;
    try { if (c.state === 'suspended') c.resume(); } catch (e) {}
    try {
      const t0 = c.currentTime;
      const tone = (type, f0, f1, dur, vol, delay) => {
        const d0 = delay || 0;
        const o = c.createOscillator(), g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t0 + d0);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + d0 + dur);
        g.gain.setValueAtTime(0.0001, t0 + d0);
        g.gain.exponentialRampToValueAtTime(vol, t0 + d0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d0 + dur);
        o.connect(g); g.connect(c.destination);
        o.start(t0 + d0); o.stop(t0 + d0 + dur + 0.03);
      };
      if (kind === 'shot') {
        tone('triangle', 230, 58, 0.13, 0.095);
        tone('sawtooth', 900, 240, 0.05, 0.032);
        if (!noiseBuf && c.createBuffer) {
          noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.1), c.sampleRate);
          const d = noiseBuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
        }
        if (noiseBuf) {
          const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
          src.buffer = noiseBuf;
          f.type = 'highpass';
          f.frequency.setValueAtTime(520, t0);
          g.gain.setValueAtTime(0.07, t0);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
          src.connect(f); f.connect(g); g.connect(c.destination);
          src.start(t0);
        }
      } else if (kind === 'hit') {
        tone('sine', 760, 1240, 0.09, 0.05, 0.01);
        tone('triangle', 1240, 1720, 0.07, 0.022, 0.05);
      } else if (kind === 'break') {
        tone('square', 420, 180, 0.1, 0.032);
        tone('sine', 980, 700, 0.08, 0.028, 0.02);
      } else if (kind === 'discover') {
        tone('sine', 620, 940, 0.12, 0.038);
      } else if (kind === 'scanDone') {
        tone('sine', 820, 1120, 0.11, 0.045);
        tone('triangle', 1120, 1320, 0.08, 0.02, 0.07);
      } else if (kind === 'reveal') {
        tone('triangle', 360, 540, 0.3, 0.022);
        tone('sine', 720, 900, 0.2, 0.014, 0.08);
      } else if (kind === 'treasure') {
        tone('sine', 880, 1320, 0.12, 0.045);
        tone('sine', 1320, 1760, 0.16, 0.035, 0.09);
        tone('triangle', 1760, 2090, 0.14, 0.02, 0.17);
      } else if (kind === 'empty') {
        tone('square', 240, 150, 0.12, 0.03);
      } else if (kind === 'boom') {
        tone('sawtooth', 130, 42, 0.3, 0.085);
        tone('sine', 520, 140, 0.18, 0.036, 0.01);
      } else if (kind === 'miss') {
        tone('triangle', 150, 90, 0.08, 0.028);
      } else if (kind === 'alert') {
        tone('square', 880, 880, 0.09, 0.045);
        tone('square', 880, 880, 0.09, 0.045, 0.16);
      }
    } catch (e) {}
  }
  window.__gunAlertTone = () => gunTone('alert');

  function typeLabel(e) {
    if (e._attacker) {
      if (e._atkMode === 'warn') return '攻击型花蚊 · 要扑人!';
      if (e._atkMode === 'dive') return '攻击型花蚊 · 冲向客户!';
      if (e._atkMode === 'bite') return '攻击型花蚊 · 正在吸血!';
      return '攻击型花蚊 · 寻找目标';
    }
    const nm = TYPE_NAME[e.type] || '蚊子';
    if (e.type === 8) return nm + ' · 静止拟态';
    if (e.type === 2) return nm + (e.hp > 1 ? ' · 2 枪' : ' · 破甲');
    if (e.type === 1) return nm + ' · 乱窜';
    if (e.type === 3) return nm + ' · 闪光(近客户扣睡)';
    return nm;
  }

  function discover(e, how) {
    if (!e || e.dead || e._found) return;
    e._found = true;
    e._foundT = 1.6;
    window.__gunFound = (window.__gunFound || 0) + 1;
    window.__gunDiscoveries = (window.__gunDiscoveries || 0) + 1;
    const nm = TYPE_NAME[e.type] || '蚊子';
    fx.push({ x: e.x, y: e.y - 22, vx: 0, vy: -18, life: .82, maxLife: .82, popup: '发现 ' + nm + '!', cyan: true, small: true });
    fx.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: .38, maxLife: .38, ring: true, ringColor: '#8ef6dc' });
    gunTone(how === 'scan' ? 'scanDone' : 'discover');
    if (how === 'scan') say('识别成功：' + nm + '！');
  }

  function collectHidden(h) {
    if (!h || h.found) return;
    h.found = true;
    h._t = 0;
    const val = h.value || 2;
    window.__hiddenFound = (window.__hiddenFound || 0) + 1;
    window.__hiddenCoins = (window.__hiddenCoins || 0) + val;
    coins += val;
    const rc = window.__relicCollect ? window.__relicCollect(h.relic || h.kind) : null;
    const justDone = !!(rc && rc.first && rc.all);
    fx.push({ x: h.x, y: h.y - 18, vx: 0, vy: -26, life: justDone ? 1.25 : .95, maxLife: justDone ? 1.25 : .95, popup: justDone ? '旧物集齐！拼成「节拍诱蚊盒」' : '旧物 · ' + h.short + ' +' + val + ' 金币', cyan: justDone });
    fx.push({ x: h.x, y: h.y, vx: 0, vy: 0, life: .55, maxLife: .55, ring: true, ringColor: '#ffe3a0' });
    gunTone('treasure');
    if (justDone) say('三件旧物集齐，已拼成新工具「节拍诱蚊盒」！新委托人 · 音乐人「天台录音棚」已可接单');
    else if (rc && rc.first) say('找回' + h.name + '！金币 +' + val + ' · 旧镜零件 ' + rc.count + '/3 已入库');
    else say('找回' + h.name + '！金币 +' + val + (rc ? ' · 旧物 ' + rc.count + '/3' : ''));
  }

  function noiseHit(aim, hitR, forceNoise) {
    const nowSec = performance.now() / 1000;
    const list = forceNoise ? [forceNoise] : (window.__noises || []);
    for (const n of list) {
      if (!forceNoise && nowSec - (n.lastHit || -99) < 0.95) continue;
      if (!forceNoise && Math.hypot(aim.x - n.x, aim.y - n.y) >= n.r * 0.82 + hitR * 0.55) continue;
      if (forceNoise && nowSec - (n.lastHit || -99) < 0.95) {
        fx.push({ x: n.x, y: n.y - n.r - 6, vx: 0, vy: -16, life: .65, maxLife: .65, popup: '还在圈内!先别打', red: true, small: true });
        return true;
      }
      n.lastHit = nowSec;
      n.flashUntil = nowSec + 0.55;
      const loss = n.sleep || 6;
      sleep = Math.max(0, sleep - loss);
      combo = 0;
      window.__noiseHits = (window.__noiseHits || 0) + 1;
      window.__noiseSleepLost = (window.__noiseSleepLost || 0) + loss;
      fx.push({ x: n.x, y: n.y - n.r - 6, vx: 0, vy: 0, life: .9, maxLife: .9, popup: (forceNoise ? '误击发声物! 睡眠 -' : '噪音! 睡眠 -') + loss, red: true });
      fx.push({ x: n.x, y: n.y, vx: 0, vy: 0, life: .4, maxLife: .4, ring: true, ringColor: '#ff8d70' });
      try { navigator.vibrate?.(40); } catch (e) {}
      if (forceNoise) say('它还在' + n.name + '旁边！等它飞出发声物范围再打，睡眠 -' + loss);
      else say('打到了' + n.name + '！噪音吵醒了客户，睡眠 -' + loss);
      if (running && sleep <= 0) end(false);
      return true;
    }
    return false;
  }

  function fire() {
    const gun = G();
    const mod = gunMods();
    const hitR = gun.hitRadius + (mod.hitRadiusAdd || 0);
    const aim = aimWorld();

    // 开火后立刻回到常规视角
    scope = false;
    cooldown = gun.shootCooldown;
    cool = gun.shootCooldown;
    attackId++;
    shotFlash = 1;
    flash = 0.14;
    shotKick = 1;
    window.__gunShots = (window.__gunShots || 0) + 1;
    window.__hits = 0;
    window.__misjudged = false;
    gunTone('shot');

    // 1) 命中蚊子
    let hit = null, best = 1e9;
    for (const e of enemies) {
      if (e.dead || e._hooked) continue;
      const rr = hitR + (e.type === 2 ? 10 : 5);
      const d = Math.hypot(e.x - aim.x, e.y - aim.y);
      if (d <= rr && d < best) { best = d; hit = e; }
    }
    if (hit) {
      // 还在发声物保护圈内的蚊子不能打：这一枪会误击发声物并吓醒客户
      const guard = noiseGuardFor(hit);
      if (guard) {
        combo = 0;
        window.__guardBlocked = (window.__guardBlocked || 0) + 1;
        noiseHit(aim, hitR, guard);
        gunTone('miss');
        fx.push({ x: aim.x, y: aim.y, vx: 0, vy: 0, life: .28, maxLife: .28, ring: true, ringColor: '#ff8d70' });
        return;
      }
      const center = best <= (hitR + (hit.type === 2 ? 10 : 5)) * 0.42;
      window.__gunHits = (window.__gunHits || 0) + 1;
      window.__hits = 1;
      combo += 1;
      if (!hit._found) discover(hit, 'hit');
      const hx = hit.x, hy = hit.y;
      const isArmor = hit.hp > 1;
      const isBomb = hit.type === 3 && !hit._defused;
      if (typeof window.__addTrauma === 'function') window.__addTrauma(isArmor ? 0.34 : 0.46);
      hitStop = isArmor ? 0.06 : 0.085;
      impact = 0.65;
      fx.push({ x: aim.x, y: aim.y, vx: 0, vy: 0, life: .22, maxLife: .22, shot: true, hit: true, center: center });
      fx.push({ x: hx, y: hy, vx: 0, vy: 0, life: .38, maxLife: .38, ring: true, ringColor: isArmor ? '#ffd27a' : '#fff0b8' });
      for (let i = 0; i < (isArmor ? 5 : 9); i++) {
        const a = Math.random() * 6.2832, s = 60 + Math.random() * 150;
        fx.push({ x: hx, y: hy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .28 + Math.random() * .22, color: isArmor ? '#ffd784' : (isBomb ? '#ffb07a' : '#fff1c2'), spark: true });
      }
      if (isArmor) {
        hit.hp--;
        hit._flash = 0.6;
        gunTone('break');
        fx.push({ x: hx, y: hy, vx: 0, vy: -42, life: .7, maxLife: .7, popup: '破甲!', red: true });
        fx.push({ x: hx, y: hy - 14, vx: 0, vy: -30, life: .7, maxLife: .7, popup: '装甲蚊 · 还剩 1 枪', cyan: true, small: true });
        if (window.__startleMosquito) window.__startleMosquito(hit, aim.x, aim.y);
        say('装甲弹开了！它受惊换位——再补一枪');
      } else {
        const sleepBefore = sleep;
        die(hit);
        gunTone('hit');
        if (isBomb) {
          const b = B();
          localRevealUntil = t + (b.bombRevealTime || 1.5);
          localRevealX = hx; localRevealY = hy; localRevealR = b.bombRevealRadius || 285;
          fx.push({ x: hx, y: hy, vx: 0, vy: 0, life: .6, maxLife: .6, explode: true });
          gunTone('boom');
          if (sleep < sleepBefore) say('炸弹在客户旁边炸了！睡眠 -' + Math.round(sleepBefore - sleep) + '，爆炸闪光暂时照亮了暗处');
          else say((window.__hiddenItems || []).some(h => !h.found) ? '引爆闪光！照亮附近暗处与旧物' : '引爆闪光！照亮附近——趁机看清蚊群');
        } else {
          const wasAttacker = !!hit._attacker;
          say(wasAttacker ? '击落攻击型花蚊！客户安全了' : (center ? '正中目标！' : '命中！'));
        }
        fx.push({ x: hx, y: hy - 16, vx: 0, vy: -34, life: .72, maxLife: .72, popup: combo >= 3 ? '连中 x' + combo + '!' : (center ? '正中!' : '命中!'), cyan: combo >= 3, small: true });
      }
      if (combo >= 3 && combo % 3 === 0) {
        coins += 1;
        fx.push({ x: hx, y: hy + 16, vx: 0, vy: -24, life: .7, maxLife: .7, popup: '连中奖励 +1' });
      }
      enemies = enemies.filter(e => !e.dead);
      return;
    }

    // 落空：连击清零
    combo = 0;

    // 2) 误击发声物（比蚊子更近/同圈时也会触发，需主动避开）
    if (noiseHit(aim, hitR)) {
      gunTone('miss');
      fx.push({ x: aim.x, y: aim.y, vx: 0, vy: 0, life: .28, maxLife: .28, ring: true, ringColor: '#ff8d70' });
      return;
    }

    // 3) 纯打偏：惊飞附近蚊子换位置
    const sr = gun.scareRadius + (mod.scareAdd || 0);
    let scared = 0;
    for (const e of enemies) {
      if (e.dead || e._hooked) continue;
      if (Math.hypot(e.x - aim.x, e.y - aim.y) > sr) continue;
      if (window.__startleMosquito && window.__startleMosquito(e, aim.x, aim.y)) scared++;
    }
    window.__gunStartled = (window.__gunStartled || 0) + scared;
    gunTone('miss');
    if (typeof window.__addTrauma === 'function') window.__addTrauma(0.1);
    fx.push({ x: aim.x, y: aim.y, vx: 0, vy: 0, life: .3, maxLife: .3, ring: true, ringColor: '#9db6c2' });
    fx.push({ x: aim.x, y: aim.y, vx: 0, vy: -30, life: .75, maxLife: .75, popup: scared ? '惊飞 x' + scared : '打偏', cyan: true, small: true });
    say(scared ? ('打偏了！附近 ' + scared + ' 只蚊子惊飞换位') : '打偏了！');
  }

  // 两段式输入：放大 → 开火
  const prevOverride = window.__attackOverride;
  window.__attackOverride = function () {
    if (!window.__gunMode) return prevOverride ? prevOverride() : false;
    if (!running || paused) return true;
    if (cooldown > 0) return true;
    if (scopeLock > 0) {
      say('镜头冷却中 ' + scopeLock.toFixed(1) + 's，稍等再放大');
      gunTone('empty');
      return true;
    }
    if (!scope) {
      const gun = G();
      const minOpen = gun.scopeMinOpen || 12;
      if (scopeEnergy < minOpen) {
        say('镜头电量不足，等它回一点电');
        gunTone('empty');
        return true;
      }
      scope = true;
      scopeFlash = 1;
      flash = 0.08;
      gunTone('reveal');
      say('已放大瞄准 · 电量有限，镜片内清晰可见；再按「射」开火');
      return true;
    }
    fire();
    return true;
  };

  // 移动准星 + 状态递减 + 停电夜限时 + 找茬发现
  const _update = update;
  update = function (dt) {
    const gun = G();
    const mod = gunMods();
    const frozen = window.__gunMode && running && !paused && hitStop > 0;

    if (window.__gunMode && running && !paused && !frozen) {
      if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);
      if (scopeLock > 0) scopeLock = Math.max(0, scopeLock - dt);
      shotFlash = Math.max(0, shotFlash - dt * 6.5);
      scopeFlash = Math.max(0, scopeFlash - dt * 4);
      shotKick = Math.max(0, shotKick - dt * 7.5);
      swayPhase += dt;

      // 镜头电量：放大持续耗电，耗尽自动退出并进入冷却；关镜冷却结束后回电
      const eMax = gunMaxEnergy();
      if (scope) {
        scopeEnergy = Math.max(0, scopeEnergy - (gun.scopeDrain || 20) * dt);
        if (scopeEnergy <= 0) {
          scope = false;
          scopeLock = gun.scopeCooldown || 1;
          gunTone('empty');
          say('镜头电量耗尽，冷却 ' + scopeLock.toFixed(1) + ' 秒');
        }
      } else if (scopeLock <= 0) {
        scopeEnergy = Math.min(eMax, scopeEnergy + (gun.scopeRegen || 22) * dt);
      }
      window.__gunEnergy = scopeEnergy;
      window.__gunScopeLock = scopeLock;

      let a = 0, b = 0;
      if (keys.has('ArrowRight') || keys.has('d')) a += 1;
      if (keys.has('ArrowLeft') || keys.has('a')) a -= 1;
      if (keys.has('ArrowDown') || keys.has('s')) b += 1;
      if (keys.has('ArrowUp') || keys.has('w')) b -= 1;
      a += joy.x; b += joy.y;
      const n = Math.max(1, Math.hypot(a, b));
      a /= n; b /= n;
      if (a || b) {
        const mul = (mod.moveMul || 1) * (scope ? 0.58 : 1);
        const sp = gun.moveSpeed * mul * dt * (window.__playerDtScale || 1);
        hand.x = Math.max(30, Math.min(930, hand.x + a * sp));
        hand.y = Math.max(gun.minY, Math.min(468, hand.y + b * sp));
      }
    } else if (!window.__gunMode) {
      scope = false;
      cooldown = 0;
      shotFlash = 0;
      scopeFlash = 0;
      shotKick = 0;
      scopeLock = 0;
      scopeEnergy = gunMaxEnergy();
    }

    _update(dt);
    if (frozen) return;

    if (window.__gunMode && running && !paused) {
      const b = B();
      const vR = gun.visionRadius + (mod.visionAdd || 0);
      const lensR = b.lensRadius || 246;
      const zoom = gun.aimZoom;
      const sw = swayOffsets();
      const camX = hand.x, camY = hand.y;
      const retX = scope ? hand.x + sw.x : hand.x;
      const retY = scope ? hand.y + sw.y : hand.y;
      const scanR = b.scanRadius || 26;
      const scanTime = b.scanTime || 0.45;
      const sightTime = b.sightTime || 0.16;

      // —— 找茬发现：放大镜片内一眼认出；常规视角显形蚊进入夜视圈 / 准星停留识别拟态蚊 ——
      for (const e of enemies) {
        if (e.dead) continue;
        if (e._foundT > 0) e._foundT = Math.max(0, e._foundT - dt);
        const cloaked = !stealthExposed(e);
        const d = Math.hypot(e.x - retX, e.y - retY);
        if (scope) {
          const dx = (e.x - camX) * zoom;
          const dy = (e.y - camY) * zoom;
          if (Math.hypot(dx, dy) <= lensR + 6) { if (!e._found) discover(e, 'scope'); }
          e._scanT = 0;
        } else if (cloaked) {
          // 拟态隐身蚊只有准星贴近（scanRadius）并停留才逐渐识别，扫过不算
          if (d <= scanR) {
            e._scanT = (e._scanT || 0) + dt;
            if (e._scanT >= scanTime && !e._found) discover(e, 'scan');
          } else {
            e._scanT = Math.max(0, (e._scanT || 0) - dt * 2.5);
          }
        } else if (stealthExposed(e) && d <= vR) {
          // 显形小蚊需要准星停留确认：越靠近准星中心累积越快，快速扫过只会留淡影
          e._scanT = (e._scanT || 0) + dt * (0.65 + 0.85 * (1 - d / vR));
          if (e._scanT >= sightTime && !e._found) discover(e, 'sight');
        } else {
          e._scanT = Math.max(0, (e._scanT || 0) - dt * 3);
        }
      }

      // —— 隐藏物：放大镜片内对准并停留一小会儿才拾取，电量消耗形成取舍 ——
      const hiddenList = window.__hiddenItems || [];
      if (hiddenList.length) {
        const hiddenR = b.hiddenRadius || 30;
        const hiddenT = b.hiddenTime || 0.4;
        const aimP = aimWorld();
        for (const h of hiddenList) {
          if (h.found) continue;
          if (scope) {
            const hx = (h.x - camX) * zoom, hy = (h.y - camY) * zoom;
            const inLens = Math.hypot(hx, hy) <= lensR;
            if (inLens && Math.hypot(h.x - aimP.x, h.y - aimP.y) <= hiddenR) {
              h._t = (h._t || 0) + dt;
              if (h._t >= hiddenT) collectHidden(h);
            } else {
              h._t = Math.max(0, (h._t || 0) - dt * 2.5);
            }
          } else if (h._t) {
            h._t = 0;
          }
        }
      }

      // —— 停电夜限时清光 ——
      window.__gunLocalReveal = t < localRevealUntil;

      if ((window.__levelTimeLimit || 0) > 0 && !timedOut) {
        if (timeLeft > 0) {
          timeLeft = Math.max(0, timeLeft - dt);
          window.__gunTimeLeft = timeLeft;
          if (timeLeft <= 0 && running) {
            timedOut = true;
            window.__gunTimedOut = true;
            window.__endReason = 'timeout';
            say('时间到！还有蚊子没清完');
            gunTone('miss');
            end(false);
          }
        }
      } else {
        window.__gunTimeLeft = Math.max(0, timeLeft);
      }
    } else if (window.__gunMode) {
      window.__gunTimeLeft = Math.max(0, timeLeft);
    }
  };

  // ---------- 黑暗 + 夜视轮廓 + 声纹 + 小蚊清晰样式渲染 ----------
  // 常规视角：只画夜视轮廓（准星范围内）；不同蚊种用不同色调/特征区分
  function drawThermal(e, sx, sy, alpha, moving) {
    const st = TYPE_STYLE[e.type] || TYPE_STYLE[0];
    const col = moving ? st.hot : st.col;
    const glowBase = moving ? st.hotGlow : st.glow;
    x.save();
    x.translate(sx, sy);
    x.globalAlpha = alpha;
    const g = x.createRadialGradient(0, 0, 1, 0, 0, 17);
    g.addColorStop(0, 'rgba(' + glowBase + ',' + (0.52 * alpha) + ')');
    g.addColorStop(1, 'rgba(' + glowBase + ',0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(0, 0, 17, 0, 7); x.fill();

    x.save();
    x.scale(st.sc * 0.95, st.sc * 0.95);
    const ph = e.phase || 0;
    const flap = Math.sin(visualTime * (moving ? 30 : 10) + ph);
    x.strokeStyle = col;
    x.fillStyle = 'rgba(120,220,230,.28)';
    x.lineWidth = 1.35;
    x.lineCap = 'round';
    // 双翼
    x.beginPath(); x.ellipse(-7, -4, 9, 3.4 + Math.abs(flap), -0.45, 0, 7); x.stroke();
    x.beginPath(); x.ellipse(7, -4, 9, 3.4 + Math.abs(flap), 0.45, 0, 7); x.stroke();
    // 身体与头
    x.beginPath(); x.ellipse(0, 1, 4, 6.8, 0, 0, 7); x.fill(); x.stroke();
    x.beginPath(); x.arc(0, -6, 3.4, 0, 7); x.fill(); x.stroke();
    // 腿与口器
    x.beginPath();
    x.moveTo(-2, 5); x.lineTo(-8, 10);
    x.moveTo(2, 5); x.lineTo(8, 10);
    x.moveTo(0, 7); x.lineTo(0, 13);
    x.stroke();
    // 蚊种特征
    if (e.type === 2) {
      x.strokeStyle = 'rgba(255,228,160,.92)';
      x.lineWidth = 1.5;
      x.beginPath(); x.arc(0, 1, 9.2, -2.45, 2.45); x.stroke();
      x.beginPath(); x.arc(0, 1, 11.2, -1.9, 1.9); x.stroke();
    } else if (e.type === 3) {
      const pl = 0.5 + 0.5 * Math.sin(visualTime * 10 + ph);
      x.strokeStyle = 'rgba(255,138,100,' + (0.45 + 0.4 * pl) + ')';
      x.lineWidth = 1.3;
      x.beginPath(); x.arc(0, 1, 10.5 + pl * 1.5, 0, 7); x.stroke();
      x.fillStyle = 'rgba(255,176,120,' + (0.6 + 0.35 * pl) + ')';
      x.beginPath(); x.arc(0, 8.6, 1.8, 0, 7); x.fill();
    } else if (e.type === 1) {
      x.strokeStyle = 'rgba(255,238,210,.85)';
      x.lineWidth = 1.3;
      x.beginPath(); x.moveTo(-3.2, 0.5); x.lineTo(3.2, 0.5); x.stroke();
    }
    x.restore();
    x.restore();
  }

  // 静止隐身蚊的“视觉疑点”：没有蚊形轮廓，只有像背景被轻轻折射的一小团雾晕、断续波纹和偶发微光
  // 需要贴近/用准星停留识别，或开镜放大才能看清并看破拟态
  function drawCloakShimmer(e, sx, sy, strength) {
    const ph = e.phase || 0;
    const k = strength == null ? 1 : Math.max(0.2, Math.min(1, strength));
    const breath = 0.5 + 0.5 * Math.sin(visualTime * 2.1 + ph);
    const a = (0.055 + 0.055 * breath) * k;
    x.save();
    x.translate(sx, sy);
    // 折射雾晕：暗处隐约有一小团不对劲的空气
    const g = x.createRadialGradient(0, 0, 1, 0, 0, 17);
    g.addColorStop(0, 'rgba(130,236,200,' + (a * 1.25) + ')');
    g.addColorStop(0.55, 'rgba(100,214,180,' + (a * 0.55) + ')');
    g.addColorStop(1, 'rgba(70,190,160,0)');
    x.fillStyle = g;
    x.beginPath(); x.ellipse(0, 0, 18, 15, 0, 0, 7); x.fill();
    // 极淡的不规则折光波纹（不构成蚊形，只是两段错位的弧线轻轻抖动）
    const wob = Math.sin(visualTime * 1.9 + ph) * 1.3;
    x.strokeStyle = 'rgba(158,240,214,' + (a * 1.5) + ')';
    x.lineWidth = 1;
    x.lineCap = 'round';
    x.setLineDash([2, 4.5]);
    x.lineDashOffset = -visualTime * 4 + ph;
    x.beginPath(); x.ellipse(wob * 0.6, 1, 8.6 + breath * 1.2, 5.2, 0.42, 0.3, 2.35); x.stroke();
    x.beginPath(); x.ellipse(-wob * 0.5, -1, 9.4 + breath * 1.0, 6.0, -0.78, 3.35, 5.1); x.stroke();
    x.setLineDash([]);
    // 偶发微光：隔几秒才闪一下的小亮点，像空气里有东西折射了光
    const cyc = (visualTime * 0.42 + ph * 0.37) % 1;
    if (cyc < 0.13) {
      const q = cyc / 0.13;
      const sa = Math.sin(q * Math.PI) * k * 0.55;
      x.fillStyle = 'rgba(232,255,246,' + sa + ')';
      x.beginPath(); x.arc(2.2 + wob * 0.4, -1.5, 1.35, 0, 7); x.fill();
      x.strokeStyle = 'rgba(214,255,240,' + (sa * 0.7) + ')';
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(-1.5, -1.5); x.lineTo(5.5, -1.5); x.moveTo(2.2, -5); x.lineTo(2.2, 2); x.stroke();
    }
    // 状态切换瞬间(_glint)只多亮一圈很淡的光晕，不再整只显形
    if ((e._glint || 0) > 0) {
      const gp = 0.5 + 0.5 * Math.sin(visualTime * 18 + ph);
      x.strokeStyle = 'rgba(210,255,240,' + (0.14 + 0.14 * gp) * k + ')';
      x.lineWidth = 1.2;
      x.beginPath(); x.arc(0, 0, 12 + gp * 2, 0, 7); x.stroke();
    }
    x.restore();
  }

  // 放大下复用已有蚊子素材（家蚊/花蚊/装甲蚊/炸弹蚊）；素材未就绪返回 false 走矢量后备
  function drawArtMosquito(e, sx, sy, sc, alpha) {
    const key = ART_KEY[e.type];
    const img = key && typeof ART_IMAGES !== 'undefined' ? ART_IMAGES[key] : null;
    if (!img || !img.complete || !img.naturalWidth) return false;
    const ph = e.phase || 0;
    const moving = enemyMoving(e);
    const st = TYPE_STYLE[e.type] || TYPE_STYLE[0];
    const flap = Math.sin(visualTime * (moving ? 36 : 16) + ph);
    const bob = Math.sin(visualTime * (moving ? 14 : 3.4) + ph) * (moving ? 0.9 : 0.35);
    let rot = Math.sin((e.age || 0) * 0.8 + ph) * 0.14;
    if (e._attacker && e._atkMode === 'dive' && e._diveAng != null) rot = e._diveAng + Math.PI / 2;
    else if (e._attacker && e._atkMode === 'bite') rot = Math.sin(visualTime * 22 + ph) * 0.12;
    else if (e._moving && e._mvToX != null) rot = Math.atan2(e._mvToY - e._mvFromY, e._mvToX - e._mvFromX) + Math.PI / 2;
    else if (e.state === 'startled' && e._stToX != null) rot = Math.atan2(e._stToY - e._stY, e._stToX - e._stX) + Math.PI / 2;
    else if (e._noise) rot = Math.sin(visualTime * 1.6 + ph) * 0.24;
    else if (e._roamObs) rot = Math.sin(visualTime * 1.5 + ph) * 0.22;
    const size = 54 * sc;
    const aspect = img.naturalWidth / img.naturalHeight;
    const w = size * Math.sqrt(aspect), h = size / Math.sqrt(aspect);
    x.save();
    x.translate(sx, sy + bob);
    x.globalAlpha = alpha;
    x.rotate(rot);
    const halo = x.createRadialGradient(0, 0, 1, 0, 0, w * 0.72);
    halo.addColorStop(0, 'rgba(' + st.glow + ',.34)');
    halo.addColorStop(0.6, 'rgba(' + st.glow + ',.12)');
    halo.addColorStop(1, 'rgba(' + st.glow + ',0)');
    x.fillStyle = halo;
    x.beginPath(); x.arc(0, 0, w * 0.72, 0, 7); x.fill();
    // 扇翅/鼓动：整体轻微压缩拉伸
    x.save();
    x.scale(1 + flap * 0.05, 1 - flap * 0.045);
    x.drawImage(img, -w / 2, -h / 2, w, h);
    x.restore();
    if (e.type === 2) {
      x.strokeStyle = 'rgba(255,230,166,.86)';
      x.lineWidth = 1.5;
      x.beginPath(); x.arc(0, 0, w * 0.42, -2.45, 2.45); x.stroke();
      x.beginPath(); x.arc(0, 0, w * 0.52, -1.9, 1.9); x.stroke();
    } else if (e.type === 3) {
      const pl = 0.5 + 0.5 * Math.sin(visualTime * 12 + ph);
      x.strokeStyle = 'rgba(255,130,88,' + (0.3 + 0.38 * pl) + ')';
      x.lineWidth = 1.2;
      x.beginPath(); x.arc(0, 0, w * 0.56 + pl * 2, 0, 7); x.stroke();
    }
    if (e._flash > 0) {
      const fa = Math.min(0.85, e._flash * 1.8);
      const fg = x.createRadialGradient(0, 0, 0, 0, 0, w * 0.58);
      fg.addColorStop(0, 'rgba(255,255,255,' + (0.9 * fa) + ')');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = fg;
      x.beginPath(); x.arc(0, 0, w * 0.58, 0, 7); x.fill();
    }
    x.restore();
    return true;
  }

  // 放大瞄准：清晰的小蚊造型（优先复用已有蚊子素材；隐身蚊保留矢量拟态造型）
  function drawDetailedMosquito(e, sx, sy, sc, alpha) {
    if (e.type !== 8 && drawArtMosquito(e, sx, sy, sc, alpha)) return;
    const ph = e.phase || 0;
    const type = e.type;
    const moving = enemyMoving(e);
    const stealth = type === 8;
    const pal = PALETTES[type] || PALETTES[0];
    const flap = Math.sin(visualTime * (moving ? 42 : 20) + ph);
    const bob = Math.sin(visualTime * (moving ? 15 : 3.4) + ph) * (moving ? 0.9 : 0.35);
    let rot = Math.sin((e.age || 0) * 0.8 + ph) * 0.16;
    if (e._attacker && e._atkMode === 'dive' && e._diveAng != null) rot = e._diveAng + Math.PI / 2;
    else if (e._moving && e._mvToX != null) rot = Math.atan2(e._mvToY - e._mvFromY, e._mvToX - e._mvFromX) + Math.PI / 2;
    else if (e.state === 'startled' && e._stToX != null) rot = Math.atan2(e._stToY - e._stY, e._stToX - e._stX) + Math.PI / 2;

    x.save();
    x.translate(sx, sy + bob);
    x.globalAlpha = alpha;
    x.rotate(rot);
    x.scale(sc, sc);

    // 夜视微光（各蚊种色调略有区分）
    const halo = x.createRadialGradient(0, -1, 1, 0, -1, 24);
    halo.addColorStop(0, pal.halo[0]);
    halo.addColorStop(0.6, pal.halo[1]);
    halo.addColorStop(1, pal.halo[2]);
    x.fillStyle = halo;
    x.beginPath(); x.arc(0, -1, 24, 0, 7); x.fill();
    if (stealth && e._cloak) {
      x.save();
      x.globalAlpha = 0.42 + 0.24 * Math.sin(visualTime * 4 + ph);
      x.strokeStyle = '#96f3cf';
      x.lineWidth = 1.1;
      x.setLineDash([3, 4]);
      x.beginPath(); x.arc(0, -1, 22, 0, 7); x.stroke();
      x.restore();
    }

    // 六条腿
    x.strokeStyle = '#1e303c';
    x.lineWidth = 1.45;
    x.lineCap = 'round';
    const sw = Math.sin(visualTime * 5 + ph) * 0.7;
    x.beginPath();
    x.moveTo(-3, 2); x.quadraticCurveTo(-10, 4, -13, 9 + sw);
    x.moveTo(3, 2); x.quadraticCurveTo(10, 4, 13, 9 - sw);
    x.moveTo(-3, 5); x.quadraticCurveTo(-11, 8, -15, 15 - sw);
    x.moveTo(3, 5); x.quadraticCurveTo(11, 8, 15, 15 + sw);
    x.moveTo(-2, 8); x.quadraticCurveTo(-8, 13, -10, 20 + sw);
    x.moveTo(2, 8); x.quadraticCurveTo(8, 13, 10, 20 - sw);
    x.stroke();

    // 透明双翼（带翅脉）
    for (const side of [-1, 1]) {
      x.save();
      x.translate(side * 3, -4);
      x.rotate(side * (0.42 + flap * 0.11));
      const wg = x.createLinearGradient(0, -13, 0, 4);
      wg.addColorStop(0, pal.wing[0]);
      wg.addColorStop(1, pal.wing[1]);
      x.fillStyle = wg;
      x.strokeStyle = pal.wingStroke;
      x.lineWidth = 1;
      x.beginPath();
      x.ellipse(side * 6, -7, 14, 5.2 + Math.abs(flap) * 1.2, side * 0.35, 0, 7);
      x.fill(); x.stroke();
      x.strokeStyle = pal.wingVein;
      x.lineWidth = 0.8;
      x.beginPath(); x.moveTo(side * 2, -4); x.lineTo(side * 16, -10); x.stroke();
      x.restore();
    }

    // 腹部与条纹
    const ag = x.createLinearGradient(0, -2, 0, 19);
    ag.addColorStop(0, pal.body[0]);
    ag.addColorStop(0.55, pal.body[1]);
    ag.addColorStop(1, pal.body[2]);
    x.fillStyle = ag;
    x.strokeStyle = '#1b2832';
    x.lineWidth = 1.2;
    x.beginPath();
    x.ellipse(0, 9, 4.3, 10.5, 0, 0, 7);
    x.fill(); x.stroke();
    x.strokeStyle = 'rgba(16,26,34,.62)';
    x.lineWidth = 1.1;
    for (let i = 0; i < 3; i++) {
      x.beginPath();
      x.moveTo(-3.4, 5 + i * 4);
      x.quadraticCurveTo(0, 6.5 + i * 4, 3.4, 5 + i * 4);
      x.stroke();
    }

    // 装甲蚊：腹背金属甲片
    if (type === 2) {
      x.strokeStyle = 'rgba(255,236,180,.92)';
      x.fillStyle = 'rgba(214,190,122,.82)';
      x.lineWidth = 1.1;
      for (let i = 0; i < 3; i++) {
        x.beginPath();
        x.ellipse(0, 4 + i * 5, 5.2 - i * 0.4, 2.3, 0, 0, 7);
        x.fill(); x.stroke();
      }
    }
    // 炸弹蚊：尾部引信火花 + 危险环
    if (type === 3) {
      const pl = 0.55 + 0.45 * Math.sin(visualTime * 12 + ph);
      x.fillStyle = 'rgba(255,158,86,' + (0.55 + 0.4 * pl) + ')';
      x.beginPath(); x.arc(0, 19.5, 2.3 + pl, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,130,88,' + (0.28 + 0.36 * pl) + ')';
      x.lineWidth = 1.15;
      x.beginPath(); x.arc(0, 4, 15 + pl * 2, 0, 7); x.stroke();
    }

    // 胸部与高光
    x.fillStyle = pal.thorax;
    x.strokeStyle = '#1b2832';
    x.lineWidth = 1.2;
    x.beginPath(); x.ellipse(0, -1, 5.6, 6.4, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = 'rgba(224,246,250,.34)';
    x.beginPath(); x.ellipse(-1.8, -2.6, 1.8, 3.2, -0.3, 0, 7); x.fill();

    // 花蚊：胸背亮纹
    if (type === 1) {
      x.strokeStyle = '#fff0c5';
      x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(-3.2, -1); x.lineTo(3.2, -1); x.stroke();
      x.beginPath(); x.moveTo(-2.4, 9); x.lineTo(2.4, 9); x.stroke();
    }

    // 头、复眼与触角
    x.fillStyle = pal.head;
    x.strokeStyle = '#1b2832';
    x.lineWidth = 1.2;
    x.beginPath(); x.arc(0, -8.4, 4.3, 0, 7); x.fill(); x.stroke();
    x.fillStyle = pal.eye;
    x.beginPath(); x.arc(-2.1, -8.8, 1.5, 0, 7); x.fill();
    x.beginPath(); x.arc(2.1, -8.8, 1.5, 0, 7); x.fill();
    x.strokeStyle = '#2a3b48';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(-1.5, -12); x.quadraticCurveTo(-5, -17, -7, -18);
    x.moveTo(1.5, -12); x.quadraticCurveTo(5, -17, 7, -18);
    x.stroke();

    // 口器
    x.strokeStyle = '#152430';
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(0, -12); x.lineTo(0, -24);
    x.stroke();
    x.fillStyle = 'rgba(255,140,100,.9)';
    x.beginPath(); x.arc(0, -24, 1.2, 0, 7); x.fill();

    // 轮廓描边，暗处更醒目
    x.strokeStyle = pal.rim;
    x.lineWidth = 0.9;
    x.beginPath(); x.ellipse(0, 7, 5.8, 11, 0, 0, 7); x.stroke();
    x.restore();
  }

  // 声纹：蚊子偶尔挪位时发出的可视声音波纹
  function drawSoundRipple(e, sx, sy, scale) {
    if (!(e._ripple > 0)) return;
    const max = e._rippleMax || G().rippleTime || 0.82;
    const t = Math.max(0, Math.min(1, 1 - e._ripple / max));
    const env = Math.min(1, t * 5) * (1 - t);
    const k = scale || 1;
    x.save();
    x.translate(sx, sy);
    x.lineCap = 'round';
    const glow = x.createRadialGradient(0, 0, 2, 0, 0, 30 * k);
    glow.addColorStop(0, 'rgba(130,230,250,' + (0.22 * env) + ')');
    glow.addColorStop(1, 'rgba(130,230,250,0)');
    x.fillStyle = glow;
    x.beginPath(); x.arc(0, 0, 30 * k, 0, 7); x.fill();

    for (let i = 0; i < 3; i++) {
      const rr = (9 + i * 8 + t * 30) * k;
      const a = env * (0.82 - i * 0.2);
      if (a <= 0) continue;
      x.strokeStyle = 'rgba(160,240,255,' + a + ')';
      x.lineWidth = (1.9 - i * 0.35) * k;
      x.beginPath(); x.arc(0, 0, rr, Math.PI * 1.72, Math.PI * 2.28); x.stroke();
      x.beginPath(); x.arc(0, 0, rr, -Math.PI * 0.28, Math.PI * 0.28); x.stroke();
    }

    // 中央小波形（声纹）
    x.strokeStyle = 'rgba(220,251,255,' + (env * 0.95) + ')';
    x.lineWidth = 1.5 * k;
    x.beginPath();
    const half = (6 + t * 11) * k;
    for (let i = -4; i <= 4; i++) {
      const px = (i / 4) * half;
      const py = Math.sin(i * 1.8 + (e.phase || 0) + t * 6) * 3.2 * k * (1 - t * 0.3);
      if (i === -4) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    x.restore();
  }

  // 右上顶栏：限时 + 剩余 + 镜头电量/冷却；放在 HUD 顶栏空位，不遮挡下方寻找区
  function drawGunHud(localLit) {
    const gun = G();
    const hasTime = (window.__levelTimeLimit || 0) > 0;
    const leftT = Math.max(0, timeLeft);
    const lowT = hasTime && leftT <= 15;
    const pulse = lowT ? 0.72 + 0.28 * Math.sin(visualTime * 8) : 1;
    const total = (window.__LEVEL_TOTALS && window.__LEVEL_TOTALS[window.__currentChapter]) || 12;
    const remain = Math.max(0, total - kills);
    const found = window.__gunFound || 0;
    const hiddenList = window.__hiddenItems || [];
    const hiddenTotal = hiddenList.length;
    const hiddenFound = (window.__hiddenFound || 0);
    const atk = enemies.some(e => !e.dead && isAttacking(e));
    const maxE = gunMaxEnergy();
    const pct = Math.max(0, Math.min(1, scopeEnergy / maxE));
    const cooling = scopeLock > 0;
    const lowE = pct <= 0.25;
    const w = 222, h = 38;
    x.save();
    x.translate(832, 69);
    x.fillStyle = 'rgba(6,14,24,.84)';
    x.beginPath();
    const r = 10, x0 = -w / 2, y0 = -h / 2;
    x.moveTo(x0 + r, y0);
    x.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
    x.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
    x.arcTo(x0, y0 + h, x0, y0, r);
    x.arcTo(x0, y0, x0 + w, y0, r);
    x.closePath();
    x.fill();
    x.strokeStyle = atk ? 'rgba(255,108,88,' + (0.72 + 0.28 * Math.sin(visualTime * 10)) + ')' : cooling ? 'rgba(255,120,100,' + (0.7 + 0.3 * Math.sin(visualTime * 10)) + ')' : lowT ? 'rgba(255,112,92,' + pulse + ')' : localLit ? 'rgba(255,196,120,.95)' : lowE ? 'rgba(255,176,100,.75)' : 'rgba(255,214,148,.5)';
    x.lineWidth = atk || cooling || lowT || localLit ? 2.2 : 1.6;
    x.stroke();
    // 左右分隔线
    x.strokeStyle = 'rgba(255,255,255,.10)';
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(0, -13); x.lineTo(0, 13); x.stroke();

    // 左：限时 + 剩余/发现（或花蚊预警）
    x.textAlign = 'left';
    x.textBaseline = 'middle';
    const mm = Math.floor(leftT / 60), ss = Math.floor(leftT % 60);
    x.font = 'bold 16px "Microsoft YaHei",system-ui';
    x.fillStyle = lowT ? '#ff9c86' : '#ffe6ab';
    x.fillText(hasTime ? ('限时 ' + mm + ':' + String(ss).padStart(2, '0')) : '清光蚊群', -104, -6);
    x.font = 'bold 9.5px "Microsoft YaHei",system-ui';
    let sub, subCol;
    if (atk) { sub = '花蚊来袭!'; subCol = '#ff9c86'; }
    else if (localLit) { sub = '爆炸照亮'; subCol = '#ffd08c'; }
    else if (hiddenTotal > 0) {
      sub = '剩 ' + remain + ' · 旧物 ' + hiddenFound + '/' + hiddenTotal + (combo >= 2 ? ' · x' + combo : '');
      subCol = combo >= 2 ? '#ffe07a' : 'rgba(255,230,170,.9)';
    } else {
      sub = '剩 ' + remain + ' · 发现 ' + found + (combo >= 2 ? ' · x' + combo : '');
      subCol = combo >= 2 ? '#ffe07a' : 'rgba(207,234,240,.86)';
    }
    x.fillStyle = subCol;
    x.fillText(sub, -104, 11);

    // 右：镜头电量 / 冷却
    x.font = 'bold 9.5px "Microsoft YaHei",system-ui';
    x.fillStyle = cooling ? '#ffb29c' : lowE ? '#ffcf8a' : '#cfeeff';
    x.fillText(cooling ? '镜头冷却' : '镜头电量', 9, -6);
    x.textAlign = 'right';
    x.fillStyle = cooling ? '#ffd0c2' : lowE ? '#ffcf8a' : '#d9f6f7';
    x.fillText(cooling ? scopeLock.toFixed(1) + 's' : Math.round(pct * 100) + '%', 104, -6);
    x.textAlign = 'left';
    const bx = 9, bw = 95, bh = 6, by = 7, br = 3;
    x.fillStyle = 'rgba(255,255,255,.10)';
    x.beginPath();
    x.moveTo(bx + br, by); x.arcTo(bx + bw, by, bx + bw, by + bh, br);
    x.arcTo(bx + bw, by + bh, bx, by + bh, br); x.arcTo(bx, by + bh, bx, by, br);
    x.arcTo(bx, by, bx + bw, by, br); x.closePath(); x.fill();
    if (pct > 0.01) {
      const fw = Math.max(bh, bw * pct);
      x.fillStyle = lowE ? '#ff9c5c' : '#7fe6dc';
      x.beginPath();
      x.moveTo(bx + br, by); x.arcTo(bx + fw, by, bx + fw, by + bh, br);
      x.arcTo(bx + fw, by + bh, bx, by + bh, br); x.arcTo(bx, by + bh, bx, by, br);
      x.arcTo(bx, by, bx + fw, by, br); x.closePath(); x.fill();
    }
    x.textBaseline = 'alphabetic';
    x.restore();
  }

  function drawFxOver(w2s) {
    for (const f of fx) {
      const p = w2s ? w2s(f.x, f.y) : { x: f.x, y: f.y };
      if (f.line) {
        const pe = w2s ? w2s(f.ex, f.ey) : { x: f.ex, y: f.ey };
        x.globalAlpha = Math.min(1, f.life * 4);
        x.strokeStyle = '#b2fff2'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(p.x, p.y);
        x.quadraticCurveTo((p.x + pe.x) / 2 + 12, (p.y + pe.y) / 2 - 9, pe.x, pe.y);
        x.stroke(); x.globalAlpha = 1; continue;
      }
      if (f.explode) {
        const pr = Math.max(0, Math.min(1, 1 - f.life / (f.maxLife || .6)));
        const a = Math.max(0, 1 - pr);
        const rr = 30 + pr * 185;
        x.save();
        const g = x.createRadialGradient(p.x, p.y, 2, p.x, p.y, rr);
        g.addColorStop(0, 'rgba(255,250,220,' + (0.78 * a) + ')');
        g.addColorStop(0.35, 'rgba(255,190,90,' + (0.5 * a) + ')');
        g.addColorStop(0.7, 'rgba(255,110,60,' + (0.26 * a) + ')');
        g.addColorStop(1, 'rgba(255,70,30,0)');
        x.fillStyle = g;
        x.beginPath(); x.arc(p.x, p.y, rr, 0, 7); x.fill();
        x.strokeStyle = 'rgba(255,226,160,' + (0.8 * a) + ')';
        x.lineWidth = 3 * (1 - pr * .5);
        x.beginPath(); x.arc(p.x, p.y, 20 + pr * 170, 0, 7); x.stroke();
        x.restore();
        continue;
      }
      if (f.shot) {
        const pr = Math.max(0, Math.min(1, 1 - f.life / (f.maxLife || .22)));
        const a = Math.max(0, 1 - pr);
        x.save();
        x.globalAlpha = a;
        x.strokeStyle = f.center ? '#fff2c2' : '#ffd784';
        x.lineWidth = 2.6 * (1 - pr * 0.5);
        const r0 = 8 + pr * 16;
        x.beginPath(); x.arc(p.x, p.y, r0, 0, 7); x.stroke();
        for (let i = 0; i < 4; i++) {
          const an = Math.PI / 4 + i * Math.PI / 2;
          x.beginPath();
          x.moveTo(p.x + Math.cos(an) * (r0 + 4), p.y + Math.sin(an) * (r0 + 4));
          x.lineTo(p.x + Math.cos(an) * (r0 + 13), p.y + Math.sin(an) * (r0 + 13));
          x.stroke();
        }
        x.restore();
        continue;
      }
      if (f.ring) {
        const pr = 1 - f.life / (f.maxLife || .34);
        x.globalAlpha = Math.max(0, 1 - pr) * .85;
        x.strokeStyle = f.ringColor || '#ffe9a8'; x.lineWidth = 3.5 * (1 - pr * .6);
        x.beginPath(); x.arc(p.x, p.y, 8 + pr * 30, 0, 7); x.stroke();
        x.globalAlpha = 1; continue;
      }
      if (f.popup) {
        x.globalAlpha = Math.min(1, f.life * 2.4);
        x.fillStyle = f.red ? '#ff5a4a' : (f.cyan ? '#9df3e6' : '#ffe07a');
        const sz = f.small ? (f.red ? 17 : 14) : (f.red ? 22 : 18);
        x.font = 'bold ' + sz + 'px "Microsoft YaHei",system-ui';
        x.textAlign = 'center';
        x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = 'rgba(4,8,14,.85)';
        x.strokeText(f.popup, p.x, p.y);
        x.fillText(f.popup, p.x, p.y);
        x.textAlign = 'left'; x.globalAlpha = 1; continue;
      }
      x.globalAlpha = Math.min(1, f.life * 4);
      x.fillStyle = f.color || '#ffe7a1';
      x.beginPath(); x.arc(p.x, p.y, f.spark ? 2.2 : 3.2, 0, 7); x.fill();
      x.globalAlpha = 1;
    }
  }

  function drawBracket(sx, sy, color, radius) {
    const r = radius || 17;
    x.save();
    x.strokeStyle = color || '#9df3e6';
    x.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const sxDir = i === 0 || i === 3 ? 1 : -1;
      const syDir = i < 2 ? 1 : -1;
      const cx = sx + sxDir * r, cy = sy + syDir * r;
      x.beginPath();
      x.moveTo(cx - sxDir * 5, cy);
      x.lineTo(cx, cy);
      x.lineTo(cx, cy - syDir * 5);
      x.stroke();
    }
    x.restore();
  }

  function drawHiddenIcon(kind, sx, sy, size, alpha) {
    x.save();
    x.translate(sx, sy);
    x.globalAlpha = Math.max(0, Math.min(1, alpha));
    x.lineJoin = 'round';
    x.lineCap = 'round';
    if (kind === 'key') {
      x.strokeStyle = '#ffe3a0';
      x.lineWidth = Math.max(1.8, size * 0.16);
      x.beginPath(); x.arc(-size * 0.28, 0, size * 0.28, 0, 7); x.stroke();
      x.beginPath();
      x.moveTo(0, 0); x.lineTo(size * 0.75, 0);
      x.moveTo(size * 0.48, 0); x.lineTo(size * 0.48, size * 0.32);
      x.moveTo(size * 0.72, 0); x.lineTo(size * 0.72, size * 0.26);
      x.stroke();
    } else if (kind === 'gem') {
      x.fillStyle = '#ffe7a8';
      x.strokeStyle = '#fff3cf';
      x.lineWidth = Math.max(1.2, size * 0.1);
      x.beginPath();
      x.moveTo(0, -size * 0.62); x.lineTo(size * 0.5, -size * 0.1);
      x.lineTo(size * 0.32, size * 0.52); x.lineTo(-size * 0.32, size * 0.52);
      x.lineTo(-size * 0.5, -size * 0.1); x.closePath();
      x.fill(); x.stroke();
      x.strokeStyle = 'rgba(120,84,34,.55)';
      x.lineWidth = Math.max(1, size * 0.07);
      x.beginPath();
      x.moveTo(-size * 0.5, -size * 0.1); x.lineTo(size * 0.5, -size * 0.1);
      x.moveTo(0, -size * 0.62); x.lineTo(0, size * 0.52);
      x.stroke();
    } else {
      x.fillStyle = '#ffd768';
      x.strokeStyle = '#fff0b0';
      x.lineWidth = Math.max(1.2, size * 0.1);
      x.beginPath(); x.arc(0, 0, size * 0.52, 0, 7); x.fill(); x.stroke();
      x.strokeStyle = 'rgba(130,86,24,.62)';
      x.lineWidth = Math.max(1, size * 0.08);
      x.beginPath(); x.arc(0, 0, size * 0.3, 0, 7); x.stroke();
    }
    x.restore();
  }

  const _draw = draw;
  draw = function () {
    _draw();
    if (!window.__gunMode) return;

    const gun = G();
    const mod = gunMods();
    const b = B();
    const vR = gun.visionRadius + (mod.visionAdd || 0);
    const zoom = gun.aimZoom;
    const lensR = b.lensRadius || 246;
    const sw = swayOffsets();
    const camX = hand.x, camY = hand.y;
    const retX = scope ? hand.x + sw.x : hand.x;
    const retY = scope ? hand.y + sw.y : hand.y;

    // 先快照底层场景，放大时用它重绘（避免再次画暗层/准星）
    const snap = getSnap();
    const sctx = snap.getContext('2d');
    sctx.clearRect(0, 0, 960, 540);
    sctx.drawImage(c, 0, 0);

    const w2s = (wx, wy) => scope
      ? { x: (wx - camX) * zoom + camX, y: (wy - camY) * zoom + camY }
      : { x: wx, y: wy };

    // 1) 放大视图：把场景按倍率放大
    if (scope) {
      x.save();
      x.translate(camX, camY);
      x.scale(zoom, zoom);
      x.translate(-camX, -camY);
      x.drawImage(snap, 0, 0);
      x.restore();
    }

    // 2) 黑暗贴层（以准星/镜心为中心保留一块较清晰的热感知区）
    x.save();
    if (scope) {
      const g = x.createRadialGradient(camX, camY, 24, camX, camY, 300);
      g.addColorStop(0, 'rgba(4,9,16,.58)');
      g.addColorStop(0.62, 'rgba(4,9,16,.82)');
      g.addColorStop(1, 'rgba(2,5,10,.96)');
      x.fillStyle = g; x.fillRect(0, 0, 960, 540);
    } else {
      // 扫描光池：扫过的区域比暗处明显亮一点，方便一眼看出夜视范围
      const g = x.createRadialGradient(retX, retY, 0, retX, retY, vR * 1.55);
      g.addColorStop(0, 'rgba(6,13,23,.14)');
      g.addColorStop(0.4, 'rgba(4,10,18,.46)');
      g.addColorStop(0.75, 'rgba(3,8,15,.86)');
      g.addColorStop(1, 'rgba(2,5,10,.97)');
      x.fillStyle = g; x.fillRect(0, 0, 960, 540);
      const lg = x.createRadialGradient(retX, retY, 0, retX, retY, vR + 30);
      lg.addColorStop(0, 'rgba(158,216,242,.18)');
      lg.addColorStop(0.55, 'rgba(104,170,210,.08)');
      lg.addColorStop(1, 'rgba(70,130,180,0)');
      x.save();
      x.globalCompositeOperation = 'lighter';
      x.fillStyle = lg;
      x.beginPath(); x.arc(retX, retY, vR + 30, 0, 7); x.fill();
      x.restore();
      x.save();
      x.strokeStyle = 'rgba(154,222,246,.18)';
      x.lineWidth = 1.2;
      x.beginPath(); x.arc(retX, retY, vR, 0, 7); x.stroke();
      x.restore();
    }
    x.restore();

    // 2.5) 声纹：只有长距离换位/被惊飞的小蚊才发出，越过暗层可见
    if (!scope) {
      for (const e of enemies) {
        if (e.dead || !(e._ripple > 0)) continue;
        drawSoundRipple(e, e.x, e.y, 1);
      }
      // 2.6) 攻击型花蚊：预警/俯冲/吸血时越过暗层高亮，方便优先打掉
      for (const e of enemies) {
        if (e.dead || !isAttacking(e)) continue;
        const mode = e._atkMode;
        const p = w2s(e.x, e.y);
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * 18);
        drawThermal(e, p.x, p.y, mode === 'warn' ? 0.92 : 1, true);
        x.save();
        if (mode === 'warn') {
          const pr = e._atkWarnMax ? Math.max(0, Math.min(1, 1 - (e._atkWarn || 0) / e._atkWarnMax)) : 0;
          x.strokeStyle = 'rgba(255,118,86,' + (0.5 + 0.4 * pulse) + ')';
          x.lineWidth = 2.4;
          x.setLineDash([5, 4]);
          x.lineDashOffset = -visualTime * 14;
          x.beginPath(); x.arc(p.x, p.y, 27 + pulse * 4, 0, 7); x.stroke();
          x.setLineDash([]);
          x.strokeStyle = '#ffd48c';
          x.lineWidth = 3;
          x.beginPath(); x.arc(p.x, p.y, 27, -Math.PI / 2, -Math.PI / 2 + 6.2832 * pr); x.stroke();
        } else if (mode === 'dive') {
          const tx = e._atkTX != null ? e._atkTX : skin.x, ty = e._atkTY != null ? e._atkTY : skin.y;
          x.strokeStyle = 'rgba(255,132,92,.5)';
          x.lineWidth = 1.6;
          x.setLineDash([5, 5]);
          x.lineDashOffset = -visualTime * 30;
          x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(tx, ty); x.stroke();
          x.setLineDash([]);
          x.strokeStyle = 'rgba(255,110,80,' + (0.65 + 0.3 * pulse) + ')';
          x.lineWidth = 2.8;
          x.beginPath(); x.arc(p.x, p.y, 25 + pulse * 4, 0, 7); x.stroke();
        } else {
          x.strokeStyle = 'rgba(255,78,60,' + (0.68 + 0.3 * pulse) + ')';
          x.lineWidth = 3.2;
          x.beginPath(); x.arc(p.x, p.y, 21 + pulse * 5, 0, 7); x.stroke();
          x.strokeStyle = 'rgba(255,150,110,' + (0.42 + 0.26 * pulse) + ')';
          x.lineWidth = 1.8;
          x.beginPath(); x.arc(p.x, p.y, 31 + pulse * 4, 0, 7); x.stroke();
        }
        const lbl = mode === 'warn' ? '攻击预警!' : mode === 'dive' ? '冲向客户!' : '正在吸血!';
        x.font = 'bold 12px "Microsoft YaHei",system-ui';
        x.textAlign = 'center';
        x.lineJoin = 'round'; x.lineWidth = 3.5; x.strokeStyle = 'rgba(18,4,4,.9)';
        const ly = p.y - 33;
        x.strokeText(lbl, p.x, ly);
        x.fillStyle = mode === 'bite' ? '#ff8c74' : '#ffc48c';
        x.fillText(lbl, p.x, ly);
        x.restore();
      }
    }

    // 3) 发声物保护圈：只画单层虚线边界（避让规则上一关已学会，不再重复文字）
    {
      const nowSec = performance.now() / 1000;
      const pad = b.noiseGuard ?? 8;
      for (const n of (window.__noises || [])) {
        const p = w2s(n.x, n.y);
        const vis = scope
          ? Math.hypot(p.x - camX, p.y - camY) <= lensR
          : Math.hypot(n.x - retX, n.y - retY) <= vR + 42;
        if (!vis) continue;
        const rr = (n.r + pad) * (scope ? zoom : 1);
        const hitFlash = nowSec < (n.flashUntil || 0);
        x.save();
        x.globalAlpha = hitFlash ? 0.9 : (scope ? 0.5 : 0.3);
        x.strokeStyle = hitFlash ? '#ff7a5c' : '#ffb17a';
        x.lineWidth = hitFlash ? 2.2 : (scope ? 1.5 : 1.2);
        x.setLineDash([5, 5]);
        x.lineDashOffset = hitFlash ? 0 : -visualTime * 6;
        x.beginPath(); x.arc(p.x, p.y, rr, 0, 7); x.stroke();
        x.setLineDash([]);
        x.restore();
      }
    }

    // 3.5) 炸弹蚊闪光：短暂照出周围暗处蚊群
    const localLit = localRevealUntil > t && localRevealR > 0;
    if (!scope && localLit) {
      const total = b.bombRevealTime || 1.5;
      const leftT = Math.max(0, localRevealUntil - t);
      const k = Math.min(1, Math.max(0, Math.min((total - leftT) / 0.12 + 0.15, leftT / 0.35)));
      x.save();
      const rg = x.createRadialGradient(localRevealX, localRevealY, 8, localRevealX, localRevealY, localRevealR);
      rg.addColorStop(0, 'rgba(255,236,190,' + (0.32 * k) + ')');
      rg.addColorStop(0.55, 'rgba(255,186,100,' + (0.16 * k) + ')');
      rg.addColorStop(1, 'rgba(255,140,70,0)');
      x.fillStyle = rg;
      x.beginPath(); x.arc(localRevealX, localRevealY, localRevealR, 0, 7); x.fill();
      for (const e of enemies) {
        if (e.dead) continue;
        if (e._foundT > 0) drawBracket(e.x, e.y, '#ffe2a8');
        if (Math.hypot(e.x - localRevealX, e.y - localRevealY) > localRevealR) continue;
        const d = Math.hypot(e.x - retX, e.y - retY);
        if (d <= vR && stealthExposed(e)) continue;
        drawDetailedMosquito(e, e.x, e.y, drawScale(e) * 1.08, 0.72 * k);
      }
      x.restore();
    }

    // 3.8) 隐藏物：暗处只有间歇微弱反光；炸弹闪光照亮附近；镜片内清晰并标名
    const hiddenList = window.__hiddenItems || [];
    if (hiddenList.length) {
      const litK = (!scope && localRevealUntil > t && localRevealR > 0)
        ? Math.min(1, Math.max(0, (localRevealUntil - t) / 0.35)) : 0;
      for (const h of hiddenList) {
        if (h.found) continue;
        const p = w2s(h.x, h.y);
        const inLens = scope && Math.hypot(p.x - camX, p.y - camY) <= lensR - 4;
        if (inLens) {
          const pulse = 0.5 + 0.5 * Math.sin(visualTime * 4 + h.x * 0.05);
          const g = x.createRadialGradient(p.x, p.y, 1, p.x, p.y, 30);
          g.addColorStop(0, 'rgba(255,224,150,' + (0.26 + 0.08 * pulse) + ')');
          g.addColorStop(1, 'rgba(255,200,110,0)');
          x.save();
          x.fillStyle = g;
          x.beginPath(); x.arc(p.x, p.y, 30, 0, 7); x.fill();
          drawHiddenIcon(h.kind, p.x, p.y, 15, 0.95);
          x.font = 'bold 11px "Microsoft YaHei",system-ui';
          x.textAlign = 'center';
          x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(14,9,4,.9)';
          const lbl = '旧物 · ' + h.name;
          x.strokeText(lbl, p.x, p.y - 27);
          x.fillStyle = '#ffe6a6';
          x.fillText(lbl, p.x, p.y - 27);
          x.restore();
          if ((h._t || 0) > 0.02) {
            const k = Math.max(0, Math.min(1, h._t / (b.hiddenTime || 0.4)));
            x.save();
            x.strokeStyle = 'rgba(255,226,160,.28)'; x.lineWidth = 1.5;
            x.beginPath(); x.arc(p.x, p.y, 23, 0, 7); x.stroke();
            x.strokeStyle = '#ffe1a0'; x.lineWidth = 2.4;
            x.beginPath(); x.arc(p.x, p.y, 23, -Math.PI / 2, -Math.PI / 2 + 6.2832 * k); x.stroke();
            x.restore();
          }
          continue;
        }
        if (scope) continue;
        const lit = litK > 0 && Math.hypot(h.x - localRevealX, h.y - localRevealY) <= localRevealR * 0.9;
        if (lit) {
          drawHiddenIcon(h.kind, p.x, p.y, 13, 0.9 * litK);
          x.save();
          x.globalAlpha = 0.5 * litK;
          x.strokeStyle = '#ffe2a0'; x.lineWidth = 1.4;
          x.beginPath(); x.arc(p.x, p.y, 16, 0, 7); x.stroke();
          x.restore();
          continue;
        }
        // 暗处反光疑点：极淡暖色微光，隔几秒才闪一下，不直接标出；obvious 引导物的微光与反光更明显
        const obvious = !!h.obvious;
        const cyc = (visualTime * (obvious ? 0.52 : 0.34) + h.x * 0.0137 + h.y * 0.0091) % 1;
        const glow = (obvious ? 0.11 : 0.05) + (obvious ? 0.05 : 0.03) * Math.sin(visualTime * (obvious ? 2.2 : 1.6) + h.x * 0.03);
        const gr = obvious ? 18 : 12;
        x.save();
        const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
        g.addColorStop(0, 'rgba(255,226,160,' + glow + ')');
        g.addColorStop(1, 'rgba(255,200,120,0)');
        x.fillStyle = g;
        x.beginPath(); x.arc(p.x, p.y, gr, 0, 7); x.fill();
        const flashAt = obvious ? 0.22 : 0.14;
        if (cyc < flashAt) {
          const q = cyc / flashAt;
          const a = Math.sin(q * Math.PI) * (obvious ? 0.8 : 0.5);
          x.fillStyle = 'rgba(255,240,196,' + a + ')';
          x.beginPath(); x.arc(p.x, p.y, obvious ? 2.2 : 1.6, 0, 7); x.fill();
          x.strokeStyle = 'rgba(255,232,176,' + (a * 0.75) + ')';
          x.lineWidth = obvious ? 1.4 : 1;
          const cr = obvious ? 8 : 5;
          x.beginPath();
          x.moveTo(p.x - cr, p.y); x.lineTo(p.x + cr, p.y);
          x.moveTo(p.x, p.y - cr); x.lineTo(p.x, p.y + cr);
          x.stroke();
        }
        x.restore();
      }
    }

    // 4) 小蚊：常规视角只显示夜视范围内的显形轮廓（拟态中的隐身蚊仅留极淡鳞光）；
    //    放大后只有镜片内的小蚊清晰可见并看破拟态；各自带蚊种标签
    for (const e of enemies) {
      if (e.dead) continue;
      const moving = enemyMoving(e);
      const p = w2s(e.x, e.y);
      if (scope) {
        if (Math.hypot(p.x - camX, p.y - camY) > lensR) continue;
        drawDetailedMosquito(e, p.x, p.y, drawScale(e), 1);
        if (e._ripple > 0) drawSoundRipple(e, p.x, p.y, 0.85);
        // 镜片内蚊种标签
        const lbl = e.type === 8 && e._cloak ? '隐身蚊 · 镜片看破拟态' : typeLabel(e);
        const col = e.type === 8 ? (e._cloak ? '#9ff3d4' : '#d2fbee') : e.type === 2 ? '#ffe6a6' : e.type === 3 ? '#ffc0a4' : e.type === 1 ? '#ffe0b0' : '#c9f8f4';
        x.save();
        x.font = 'bold 11px "Microsoft YaHei",system-ui';
        x.textAlign = 'center';
        x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(4,10,16,.9)';
        x.strokeText(lbl, p.x, p.y - 34);
        x.fillStyle = col;
        x.fillText(lbl, p.x, p.y - 34);
        x.restore();
        if (e._foundT > 0) drawBracket(p.x, p.y, '#9df3e6', 24);
      } else {
        if (isAttacking(e)) continue;
        const dist = Math.hypot(e.x - retX, e.y - retY);
        if (!stealthExposed(e)) {
          if (e.type === 8 && dist <= vR + 42) {
            const k = Math.max(0.22, 1 - Math.max(0, dist - vR) / 42);
            drawCloakShimmer(e, e.x, e.y, k);
            // 已用准星识别过：只给一个小标记，不画蚊形轮廓
            if (e._found && dist <= vR) {
              drawBracket(e.x, e.y, 'rgba(159,243,212,.8)', 18);
              x.save();
              x.font = 'bold 11px "Microsoft YaHei",system-ui';
              x.textAlign = 'center';
              x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(4,10,16,.88)';
              x.strokeText('隐身蚊 · 已识破', e.x, e.y - 26);
              x.fillStyle = '#9ff3d4';
              x.fillText('隐身蚊 · 已识破', e.x, e.y - 26);
              x.restore();
            }
          }
          continue;
        }
        if (dist > vR) continue;
        // 轮廓按“准星停留时间”渐显：快速扫过只留很淡的残影，停住盯一会儿才清晰圈定
        const dwell = e._found ? 1 : Math.max(0, Math.min(1, (e._scanT || 0) / (b.sightTime || 0.5)));
        if (dwell <= 0.02) continue;
        const edge = 1 - (dist / vR) * 0.5;
        let alpha = (moving ? 0.88 : 0.8) * (e._found ? 1 : (0.12 + 0.88 * dwell) * edge);
        if (e.type === 8 && (e._glint || 0) > 0) alpha = 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(visualTime * 30 + (e.phase || 0)));
        drawThermal(e, p.x, p.y, alpha, moving);
        if (e._foundT > 0) {
          drawBracket(p.x, p.y, '#9df3e6', 18);
          const lbl = TYPE_NAME[e.type] || '蚊子';
          x.save();
          x.font = 'bold 11px "Microsoft YaHei",system-ui';
          x.textAlign = 'center';
          x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(4,10,16,.88)';
          x.strokeText(lbl, p.x, p.y - 30);
          x.fillStyle = '#bff7ee';
          x.fillText(lbl, p.x, p.y - 30);
          x.restore();
        }
      }
    }

    // 4.5) 常规视角：只在准星本身画一条极淡进度弧，不画目标大环也不出文字，避免直接暴露位置
    if (!scope) {
      let scanK = 0;
      for (const e of enemies) {
        if (e.dead || e._found) continue;
        if ((e._scanT || 0) <= 0.02) continue;
        const need = (e.type === 8 && e._cloak && !e._moving && e.state !== 'startled') ? (b.scanTime || 0.6) : (b.sightTime || 0.5);
        scanK = Math.max(scanK, Math.max(0, Math.min(1, e._scanT / need)));
      }
      if (scanK > 0.03) {
        x.save();
        x.strokeStyle = 'rgba(164,240,228,.26)'; x.lineWidth = 1.6;
        x.beginPath(); x.arc(retX, retY, 17, -Math.PI / 2, -Math.PI / 2 + 6.2832 * scanK); x.stroke();
        x.restore();
      }
    }

    // 5) 命中/击杀/弹字反馈画在暗层之上
    drawFxOver(w2s);

    // 6) 准星 / 瞄准镜
    if (scope) {
      const pulse = 0.5 + 0.5 * Math.sin(visualTime * 5);
      // 镜外压暗
      const vg = x.createRadialGradient(camX, camY, lensR - 96, camX, camY, lensR + 22);
      vg.addColorStop(0, 'rgba(2,6,12,0)');
      vg.addColorStop(0.76, 'rgba(2,6,12,.16)');
      vg.addColorStop(1, 'rgba(2,5,10,.95)');
      x.fillStyle = vg; x.fillRect(0, 0, 960, 540);
      // 镜框
      x.save();
      x.strokeStyle = 'rgba(126,226,232,.55)'; x.lineWidth = 2.2;
      x.beginPath(); x.arc(camX, camY, lensR + 12, 0, 7); x.stroke();
      x.strokeStyle = 'rgba(126,226,232,.2)'; x.lineWidth = 1.2;
      x.beginPath(); x.arc(camX, camY, lensR + 26, 0, 7); x.stroke();
      x.strokeStyle = 'rgba(160,240,244,.55)'; x.lineWidth = 1.5;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * 6.2832;
        const l1 = i % 6 === 0 ? 10 : 5;
        x.beginPath();
        x.moveTo(camX + Math.cos(a) * (lensR + 6), camY + Math.sin(a) * (lensR + 6));
        x.lineTo(camX + Math.cos(a) * (lensR + 6 - l1), camY + Math.sin(a) * (lensR + 6 - l1));
        x.stroke();
      }
      // 十字线（中心留空，不挡目标）
      x.strokeStyle = 'rgba(190,248,250,.7)'; x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(retX - 110, retY); x.lineTo(retX - 16, retY);
      x.moveTo(retX + 16, retY); x.lineTo(retX + 110, retY);
      x.moveTo(retX, retY - 100); x.lineTo(retX, retY - 16);
      x.moveTo(retX, retY + 16); x.lineTo(retX, retY + 100);
      x.stroke();
      // 中心命中圈
      x.strokeStyle = 'rgba(255,190,120,' + (0.55 + 0.25 * pulse) + ')'; x.lineWidth = 2;
      x.beginPath(); x.arc(retX, retY, (gun.hitRadius + (mod.hitRadiusAdd || 0)) * zoom * 0.52, 0, 7); x.stroke();
      x.fillStyle = '#ffe6c2';
      x.beginPath(); x.arc(retX, retY, 2.2, 0, 7); x.fill();
      // 首次放大的扩散提示环
      if (scopeFlash > 0) {
        const pr = 1 - scopeFlash;
        x.globalAlpha = Math.max(0, scopeFlash) * 0.7;
        x.strokeStyle = '#9deef2'; x.lineWidth = 3;
        x.beginPath(); x.arc(camX, camY, 60 + pr * 180, 0, 7); x.stroke();
        x.globalAlpha = 1;
      }
      // 提示文字（镜内上缘）
      x.font = 'bold 14px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = 'rgba(4,10,16,.9)';
      const tip = cooldown > 0 ? '枪口冷却中…' : (scopeEnergy <= 15 ? '电量偏低 · 再按「射」开火' : '瞄准中 · 再按「射」开火');
      x.strokeText(tip, camX, camY - Math.min(lensR - 26, 218));
      x.fillStyle = '#d9f6f7';
      x.fillText(tip, camX, camY - Math.min(lensR - 26, 218));
      x.textAlign = 'left';
      x.restore();
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(visualTime * 4);
      const hitR = gun.hitRadius + (mod.hitRadiusAdd || 0);
      const kick = shotKick * 6;
      x.save();
      // 热感知范围圈
      x.strokeStyle = 'rgba(126,226,232,' + (0.2 + 0.1 * pulse) + ')';
      x.lineWidth = 1.3; x.setLineDash([4, 6]);
      x.beginPath(); x.arc(retX, retY, vR, 0, 7); x.stroke();
      x.setLineDash([]);
      // 命中判定微圈
      x.strokeStyle = 'rgba(255,190,120,.35)'; x.lineWidth = 1;
      x.setLineDash([2, 4]);
      x.beginPath(); x.arc(retX, retY, hitR, 0, 7); x.stroke();
      x.setLineDash([]);
      // 准星十字（开火后回弹外扩再收拢）
      x.strokeStyle = shotKick > 0.15 ? '#fff0c2' : '#c9f4f6'; x.lineWidth = 2; x.lineCap = 'round';
      x.beginPath(); x.arc(retX, retY, 11 + kick, 0, 7); x.stroke();
      x.beginPath();
      x.moveTo(retX - 23 - kick, retY); x.lineTo(retX - 14 - kick * 0.5, retY);
      x.moveTo(retX + 14 + kick * 0.5, retY); x.lineTo(retX + 23 + kick, retY);
      x.moveTo(retX, retY - 23 - kick); x.lineTo(retX, retY - 14 - kick * 0.5);
      x.moveTo(retX, retY + 14 + kick * 0.5); x.lineTo(retX, retY + 23 + kick);
      x.stroke();
      x.fillStyle = '#e9fdff';
      x.beginPath(); x.arc(retX, retY, 2, 0, 7); x.fill();
      // 冷却弧
      if (cooldown > 0) {
        const frac = Math.max(0, Math.min(1, cooldown / gun.shootCooldown));
        x.strokeStyle = 'rgba(20,30,36,.6)'; x.lineWidth = 4;
        x.beginPath(); x.arc(retX, retY, 28 + kick, 0, 7); x.stroke();
        x.strokeStyle = '#ffb066'; x.lineWidth = 3.2;
        x.beginPath(); x.arc(retX, retY, 28 + kick, -Math.PI / 2, -Math.PI / 2 + 6.2832 * (1 - frac)); x.stroke();
      }
      // 小字提示
      x.font = 'bold 11px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(4,10,16,.85)';
      const label = scopeLock > 0 ? ('镜头冷却 ' + scopeLock.toFixed(1) + 's') : cooldown > 0 ? '装填中…' : (scopeEnergy < (gun.scopeMinOpen || 12) ? '镜头回电中…' : '按「射」放大瞄准');
      x.strokeText(label, retX, retY + 40 + kick * 0.5);
      x.fillStyle = 'rgba(214,240,242,.9)';
      x.fillText(label, retX, retY + 40 + kick * 0.5);
      x.textAlign = 'left';
      x.restore();
    }

    // 限时与镜头电量（固定在顶栏右侧，不随放大/黑暗层消失，也不遮挡寻找区）
    drawGunHud(localLit);

    // 开火瞬间白闪
    if (shotFlash > 0) {
      x.save();
      x.globalAlpha = Math.min(0.24, shotFlash * 0.24);
      x.fillStyle = '#f4feff';
      x.fillRect(0, 0, 960, 540);
      x.restore();
    }
  };

  // 重开时清空状态
  const _reset = reset;
  reset = function () {
    _reset();
    scope = false;
    cooldown = 0;
    shotFlash = 0;
    scopeFlash = 0;
    swayPhase = 0;
    shotKick = 0;
    timeLeft = window.__levelTimeLimit || 0;
    timedOut = false;
    scopeEnergy = gunMaxEnergy();
    scopeLock = 0;
    localRevealUntil = 0;
    localRevealX = 0; localRevealY = 0; localRevealR = 0;
    window.__gunShots = 0;
    window.__gunHits = 0;
    window.__gunStartled = 0;
    window.__gunFound = 0;
    window.__gunDiscoveries = 0;
    window.__gunLocalReveal = false;
    window.__gunTimeLeft = timeLeft;
    window.__gunTimedOut = false;
    window.__guardBlocked = 0;
    window.__gunEnergy = scopeEnergy;
    window.__gunScopeLock = 0;
    window.__hiddenFound = 0;
    window.__hiddenCoins = 0;
    if (window.__hiddenItems) window.__hiddenItems.forEach(h => { h.found = false; h._t = 0; });
    window.__endReason = '';
  };

  window.__gunState = function () {
    const aim = aimWorld();
    const total = (window.__LEVEL_TOTALS && window.__LEVEL_TOTALS[window.__currentChapter]) || 12;
    const pad = B().noiseGuard ?? 8;
    const noises = window.__noises || [];
    const inGuard = (e) => noises.some(n => Math.hypot(e.x - n.x, e.y - n.y) <= n.r + pad);
    const alive = enemies.filter(e => !e.dead);
    return {
      scope: scope,
      cooldown: cooldown,
      shots: window.__gunShots || 0,
      hits: window.__gunHits || 0,
      startled: window.__gunStartled || 0,
      found: window.__gunFound || 0,
      total,
      remain: Math.max(0, total - kills),
      orbiters: alive.filter(e => e._noise).length,
      freeFliers: alive.filter(e => e._dark && e.type !== 8 && !e._attacker && !e._noise).length,
      obstacleFliers: alive.filter(e => e._dark && e._roamObs).length,
      guardedNow: alive.filter(e => (e._noise || e._dark) && inGuard(e)).length,
      stationaryStealth: alive.filter(e => e.type === 8 && e._cloak && !e._moving).length,
      attackers: alive.filter(e => e._attacker).length,
      attackerMode: (alive.find(e => e._attacker) || {})._atkMode || '',
      noiseGuard: pad,
      guardBlocked: window.__guardBlocked || 0,
      localReveal: localRevealUntil > t,
      hiddenFound: window.__hiddenFound || 0,
      hiddenCoins: window.__hiddenCoins || 0,
      hiddenTotal: (window.__hiddenItems || []).length,
      hidden: (window.__hiddenItems || []).map(h => ({ name: h.name, kind: h.kind, relic: h.relic, obvious: !!h.obvious, x: h.x, y: h.y, value: h.value, found: !!h.found, t: h._t || 0 })),
      energy: window.__gunEnergy ?? scopeEnergy,
      scopeLock: window.__gunScopeLock ?? scopeLock,
      scopeMax: gunMaxEnergy(),
      scopeDrain: G().scopeDrain || 20,
      scopeRegen: G().scopeRegen || 22,
      scopeCooldown: G().scopeCooldown || 1,
      timeLeft: Math.max(0, timeLeft),
      zoom: G().aimZoom,
      vision: G().visionRadius + (gunMods().visionAdd || 0),
      lensRadius: B().lensRadius || 246,
      aim: { x: aim.x, y: aim.y },
    };
  };
})();
