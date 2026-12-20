// 夜视蚊枪：停电夜专属工具
// 双模式：摇杆=准星。点「瞄」开镜（放大清晰、辨真假/见极细小蚊、视野受限、耗能 17/秒，满电约 6 秒够看清找目标）；
// 再点退镜裸眼（准星小而抖、看不清真假、极细小蚊不可见不可打、视野只剩小圈轮廓）。
// 「射」连射（裸眼 17ms 间隔耗 5/发，开镜 13ms 间隔耗 6/发）；能量打空自动退镜并强制充能 1.2s，收镜回能 12/秒，击杀真蚊回 4。
// 伪装蚊（真假蚊外观一致，开镜后按布面缝线和纽扣眼辨认，钉在陈设上纹丝不动）打中=报警器尖叫扣睡眠+赔钱；极细小蚊只奖励额外金币，不攻击、必开镜才可见可打。
// 打空惊飞附近蚊子；炸弹蚊爆炸杀附近并照亮更大一片，蚊子短暂被光吸引；本夜限时清光
(function () {
  const G = () => CONFIG.gun;
  const B = () => CONFIG.blackout || {};
  const gunMods = () => (window.__toolMods && window.__toolMods.gun) || { moveMul: 1, visionAdd: 0, hitRadiusAdd: 0, scareAdd: 0, scopeMaxAdd: 0 };
  const gunMaxEnergy = () => (G().scopeMax || 100) + (gunMods().scopeMaxAdd || 0);
  const isDark = (e) => !!(e && e._dark);
  const isAttacking = (e) => !!(e && e._attacker && e._atkMode && e._atkMode !== 'idle');
  const isToy = (e) => !!(e && e.type === 12);   // 伪装蚊：真假蚊外观一致，静止贴在陈设上，开镜细看才辨真假
  const isTiny = (e) => !!(e && e.type === 13);  // 极细小蚊：裸眼几乎不可见，开镜才显形
  const enemyMoving = (e) => (e.state !== 'hide' && !(e._gap && e.state === 'gap')) || !!e._moving || !!e._noise || !!e._roamObs || isAttacking(e) || (e._dark && e.type === 1);
  // 极细小蚊在裸眼里几乎看不见：只有很淡的一点，且只有在视野圈内
  const tinyHipVisible = (e) => false;
  const ART_KEY = { 0: 'mosquito', 1: 'flower', 2: 'armor', 3: 'bomb', 4: 'split' };
  const noiseGuardFor = (e) => {
    const pad = B().noiseGuard ?? 8;
    for (const n of (window.__noises || [])) {
      if (Math.hypot(e.x - n.x, e.y - n.y) <= n.r + pad) return n;
    }
    return null;
  };

  const TYPE_NAME = { 0: '家蚊', 1: '花蚊', 2: '装甲蚊', 3: '炸弹蚊', 4: '分裂蚊', 6: '群聚小蚊', 12: '伪装蚊', 13: '极细小蚊' };
  // 所有尺寸都以家蚊为基准，开镜放大后也按同一倍率一起放大；极小蚊必须明显小于家蚊
  const TYPE_SCALE = { 0: 1.04, 1: 0.98, 2: 1.12, 3: 1.04, 4: 0.9, 12: 1.04, 13: 0.30 };
  const drawScale = (e) => {
    const t = fieldArt.typeOf(e);
    if (t === 4) {
      // 分裂蚊：母体略大于家蚊、子蚊明显更小（与普通模式 CONFIG.split 一致）
      const SPL = CONFIG.split || {};
      return (TYPE_SCALE[4] || 0.9) * (SPL.motherScale || 1.2) * (e._splitChild ? (SPL.childScale || 0.64) : 1);
    }
    return TYPE_SCALE[t] || 1;
  };
  const TYPE_STYLE = {
    0: { col: '#7fe4e8', hot: '#c5f7f4', glow: '90,220,230', hotGlow: '150,235,235', sc: 0.96 },
    1: { col: '#ffd6a6', hot: '#fff0d2', glow: '255,190,120', hotGlow: '255,214,160', sc: 0.9 },
    2: { col: '#ffe2a0', hot: '#fff4cc', glow: '255,214,130', hotGlow: '255,232,170', sc: 1.04 },
    3: { col: '#ffb29c', hot: '#ffd2c0', glow: '255,130,92', hotGlow: '255,170,130', sc: 0.98 },
    4: { col: '#ffb0d6', hot: '#ffd6ea', glow: '255,120,180', hotGlow: '255,180,210', sc: 0.9 },
    13: { col: '#b6f0ea', hot: '#e6fffb', glow: '120,230,220', hotGlow: '170,245,238', sc: 0.30 },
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
    12: {
      halo: ['rgba(255,224,170,.30)', 'rgba(220,180,120,.13)', 'rgba(150,110,60,0)'],
      wing: ['rgba(255,248,236,.5)', 'rgba(235,205,160,.18)'], wingStroke: 'rgba(240,215,175,.8)', wingVein: 'rgba(250,240,225,.4)',
      body: ['#cda678', '#8c6a48', '#4c3626'], thorax: '#a8825a', head: '#3e2e20', rim: 'rgba(255,222,170,.6)', eye: '#ffe6a0',
    },
    13: {
      halo: ['rgba(170,244,238,.30)', 'rgba(110,210,205,.12)', 'rgba(60,150,150,0)'],
      wing: ['rgba(230,255,252,.62)', 'rgba(150,225,220,.22)'], wingStroke: 'rgba(200,250,246,.9)', wingVein: 'rgba(240,255,253,.6)',
      body: ['#7fb0aa', '#4d7a74', '#2a4a46'], thorax: '#659590', head: '#28443f', rim: 'rgba(180,250,240,.6)', eye: '#ffffff',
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
  let scopeEnergy = 100;   // 单条能量预算：开镜与射击抢同一条
  let scopeLock = 0;       // 打空后的强制充能倒计时（期间不能开枪/开镜）
  // —— 输入状态：瞄键点击=切换开镜（点一次持续放大，再点退回裸眼）；射键按住=连射 ——
  let aimHeld = false;     // 当前是否处于「开镜」意图（切换态）
  let fireHeld = false;    // 「射」键是否按住（连射）
  let fireTimer = 0;       // 连射间隔计时
  let hipShakeT = 0;       // 裸眼抖动相位

  // 炸弹蚊局部闪光照明
  let localRevealUntil = 0;
  let localRevealX = 0, localRevealY = 0, localRevealR = 0;

  let gunAC = null;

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
  // 裸眼抖动：幅度更大、频率更快，明显发飘、瞄不准
  function hipOffsets() {
    const g = G();
    const amp = g.hipSway || 6;
    return {
      x: (Math.sin(hipShakeT * 5.3) + Math.sin(hipShakeT * 2.1) * 0.5) * amp * 0.6,
      y: (Math.cos(hipShakeT * 4.7) + Math.sin(hipShakeT * 7.9) * 0.4) * amp * 0.6,
    };
  }

  // 实际瞄准点（世界坐标）：裸眼=带明显抖动的准星；开镜=带极轻摇晃的准星
  function aimWorld() {
    if (!scope) {
      const h = hipOffsets();
      return { x: hand.x + h.x, y: hand.y + h.y };
    }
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
    if (SFX._volume === 0) return;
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
        g.gain.exponentialRampToValueAtTime(vol * (SFX._volume ?? .9), t0 + d0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d0 + dur);
        o.connect(g); g.connect(c.destination);
        o.start(t0 + d0); o.stop(t0 + d0 + dur + 0.03);
      };
      if (kind === 'shot') {
        sfx('crisp_shot',{vol:.66});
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
    if (e.type === 12) return '缝线玩具 · 别打';
    if (e.type === 13) return nm + ' · 额外金币';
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
    // 首次发现只闪标记，文字由镜内的短时标签负责。
    fx.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: .38, maxLife: .38, ring: true, ringColor: '#8ef6dc' });
    gunTone(how === 'scan' ? 'scanDone' : 'discover');
    if (how === 'scan' && !window.__scanTaught) { window.__scanTaught = true; say('开镜辨认成功：'+nm+'，真假蚊分清了'); }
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
    fx.push({ x: h.x, y: h.y - 18, vx: 0, vy: -26, life: justDone ? 1.25 : .95, maxLife: justDone ? 1.25 : .95, popup: justDone ? '唱片拼好了！3/3' : h.short + (rc?.first ? ' · 已收集' : ' · 已有') + '  金币 +' + val, cyan: justDone });
    fx.push({ x: h.x, y: h.y, vx: 0, vy: 0, life: .55, maxLife: .55, ring: true, ringColor: '#ffe3a0' });
    gunTone('treasure');
    if (rc?.first) say(rc.message);
    else say(h.short + ' 已收录 · 本局目标 +1，金币 +' + val);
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
      if (n.kind === 'remote') {
        // 遥控器：打中开始循环噪音（睡眠持续降），再打一下才关；不走一次性 lump
        if (!(window.remoteLoopOn && window.remoteLoopOn(n))) {
          n._remoteOn = true;
          if (window.soundRemoteLoop) window.soundRemoteLoop(n, true);
          fx.push({ x: n.x, y: n.y - n.r - 6, vx: 0, vy: 0, life: .9, maxLife: .9, popup: '遥控器响了! 再打一下关', red: true });
          fx.push({ x: n.x, y: n.y, vx: 0, vy: 0, life: .4, maxLife: .4, ring: true, ringColor: '#ff8d70' });
          say('打到了' + n.name + '！它开始一直响、睡眠持续下降——再打一下才能关掉');
        } else {
          n._remoteOn = false;
          if (window.soundRemoteLoop) window.soundRemoteLoop(n, false);
          fx.push({ x: n.x, y: n.y - n.r - 6, vx: 0, vy: 0, life: .8, maxLife: .8, popup: '关掉了' });
          say('又打了一下' + n.name + '，噪音停了');
        }
        try { navigator.vibrate?.(30); } catch (e) {}
        return true;
      }
      const loss = n.sleep || 6;
      sleep = Math.max(0, sleep - loss);
      combo = 0;
      window.__noiseHits = (window.__noiseHits || 0) + 1;
      window.soundToy(n);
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

  // 准星点是否落在委托人皮肤上（与手拍误伤判定一致：优先用像素蒙版）
  function onSkin(px, py) {
    const s = window.__skin;
    if (window.__maskActive !== false && s && s.ready) {
      const r = s.hit(px, py);
      if (r !== null) return !!r;
    }
    return Math.hypot(px - skin.x, py - skin.y) < skin.r || Math.hypot(px - arm.x, py - arm.y) < arm.r;
  }

  function fire() {
    const gun = G();
    const mod = gunMods();
    const scoped = scope;
    const hitR = scoped ? (gun.hitRadius + (mod.hitRadiusAdd || 0)) : (gun.hipHitRadius + (mod.hitRadiusAdd || 0) * 0.5);
    const aim = aimWorld();

    // 单条能量：每一枪都扣能；扣到 0 自动退镜并强制充能
    const cost = scoped ? (gun.scopeShotCost || 6) : (gun.hipShotCost || 5);
    if (scopeEnergy <= 0) return;
    scopeEnergy = Math.max(0, scopeEnergy - cost);
    if (scopeEnergy <= 0) {
      scope = false; aimHeld = false;
      scopeLock = gun.emptyCooldown || 1.2;
      gunTone('empty');
      say('能量打空！已退出开镜，强制充能 ' + scopeLock.toFixed(1) + ' 秒');
    }
    cooldown = scoped ? (gun.scopeShotInterval || 0.13) : (gun.hipShotInterval || 0.17);
    cool = cooldown;
    attackId++;
    shotFlash = scoped ? 1 : 0.55;
    flash = 0.14;
    shotKick = 1;
    window.__gunShots = (window.__gunShots || 0) + 1;
    window.__hits = 0;
    window.__misjudged = false;
    gunTone('shot');

    // 1) 命中：裸眼判定半径小且不含极细小蚊（看不见就打不中）
    let hit = null, best = 1e9;
    for (const e of enemies) {
      if (e.dead || e._hooked || e._hitDecoy) continue;
      if (!scoped && isTiny(e)) continue;            // 极细小蚊只有开镜才打得中
      const rr = hitR + (e.type === 2 ? 8 : 4);
      const d = Math.hypot(e.x - aim.x, e.y - aim.y);
      if (d <= rr && d < best) { best = d; hit = e; }
    }
    if (hit) {
      // 玩具蚊：开镜才能辨真假；打中=报警器尖叫，扣睡眠 + 赔钱，不算击杀
      if (isToy(hit)) {
        hit._revealed = true;
        const loss = gun.toySleep || 8;
        const comp = gun.toyCoins || 4;
        sleep = Math.max(0, sleep - loss);
        combo = 0;
        // 赔偿不在当下扣金币，记在结算里事后赔付
        window.__toyComp = (window.__toyComp || 0) + comp;
        window.__toyHits = (window.__toyHits || 0) + 1;
        try { sfx('decoy_hit', { vol: 0.9 }); } catch (e) {}
        if (typeof window.__addTrauma === 'function') window.__addTrauma(0.3);
        fx.push({ x: hit.x, y: hit.y, vx: 0, vy: 0, life: .5, maxLife: .5, ring: true, ringColor: '#ff5a4a' });
        fx.push({ x: hit.x, y: hit.y - 20, vx: 0, vy: -30, life: 1.0, maxLife: 1.0, popup: '打到伪装蚊·假的! 睡眠 -' + loss + ' 事后赔 ' + comp, red: true });
        // 伪装蚊被打中后留在原位（像坏掉的假蚊陈设），不再飞走，也不再算可反复误击的目标（已识破）
        hit._hitDecoy = true; hit._revealed = true;
        if (running && sleep <= 0) end(false);
        return;
      }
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
      const center = best <= (hitR + (hit.type === 2 ? 8 : 4)) * 0.42;
      // 打中正在吸血的蚊子：它贴在委托人皮肤上，只有「正中」才只打蚊不伤客户；打偏则连带误伤
      const biting = !!hit.bite || hit._atkMode === 'bite';
      if (biting && !center) {
        const bl = gun.biteShotSleep || 4;
        sleep = Math.max(0, sleep - bl);
        window.__biteShotHits = (window.__biteShotHits || 0) + 1;
        fx.push({ x: hit.x, y: hit.y - 20, vx: 0, vy: -26, life: .9, maxLife: .9, popup: '擦到客户! 睡眠 -' + bl + '（正中才不误伤）', red: true });
        if (running && sleep <= 0) { die(hit); enemies = enemies.filter(e => !e.dead); end(false); return; }
      } else if (biting && center) {
        window.__cleanBiteKills = (window.__cleanBiteKills || 0) + 1;
      }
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
        fx.push({ x: hx, y: hy - 34, vx: 0, vy: -42, life: .7, maxLife: .7, popup: '破甲! 补一枪', red: true });
        if (window.__startleMosquito) window.__startleMosquito(hit, aim.x, aim.y);
        if (!window.__armorTaught) { window.__armorTaught = true; say('装甲蚊弹开了！再补一枪'); }
      } else {
        const sleepBefore = sleep;
        const isTinyKill = isTiny(hit);
        const isFragKill = !!(isTinyKill && hit._frag);
        const tinyVal = isTinyKill ? (gun.tinyValue || 6) : 0;
        die(hit);   // 携带碎片的蚊子由 collectFrag 统一弹「唱片碎片」提示，避免与命中字叠加
        // 击杀真蚊回能（奖励准头）
        scopeEnergy = Math.min(gunMaxEnergy(), scopeEnergy + (gun.killRefund || 4));
        if (isTinyKill) {
          window.__tinyKills = (window.__tinyKills || 0) + 1;
          coins += tinyVal;
          if (!isFragKill) fx.push({ x: hx, y: hy - 22, vx: 0, vy: -30, life: .9, maxLife: .9, popup: '额外金币 +' + tinyVal, cyan: true });
        } else {
          fx.push({ x: hx, y: hy - 30, vx: 0, vy: -34, life: .72, maxLife: .72, popup: combo >= 3 ? '连中 x' + combo + '!' : (center ? '正中!' : '命中!'), cyan: combo >= 3 });
        }
        gunTone('hit');
        if (isBomb) {
          const b = B();
          // 炸弹照明：照亮比爆炸更大一片，并把附近蚊子短暂吸引到光里
          localRevealUntil = t + (b.bombRevealTime || 1.5);
          localRevealX = hx; localRevealY = hy; localRevealR = (b.bombRevealRadius || 285) * 1.25;
          fx.push({ x: hx, y: hy, vx: 0, vy: 0, life: .6, maxLife: .6, explode: true });
          gunTone('boom');
          let lured = 0;
          for (const e of enemies) {
            if (e.dead || e._hooked || isToy(e)) continue;
            if (Math.hypot(e.x - hx, e.y - hy) <= localRevealR) { e._lure = { x: hx, y: hy, t: 1.6 }; lured++; }
          }
          if (sleep < sleepBefore) say('炸弹在客户旁边炸了！睡眠 -' + Math.round(sleepBefore - sleep) + '，爆炸闪光暂时照亮了暗处');
          else say(lured ? ('引爆闪光！照亮一片，' + lured + ' 只蚊子被光吸引靠近') : '引爆闪光！照亮附近——趁机看清蚊群');
        } else {
          const wasAttacker = !!hit._attacker;
          say(wasAttacker ? '打掉了偷吸血的蚊子！客户安全了' : (center ? '正中目标！' : '命中！'));
        }
      }
      if (combo >= 3 && combo % 3 === 0) {
        coins += 1;
        scopeEnergy = Math.min(gunMaxEnergy(), scopeEnergy + 1);
      }
      enemies = enemies.filter(e => !e.dead);
      return;
    }

    // 落空：连击清零
    combo = 0;

    // 2a) 直接射中委托人：准星落在皮肤上，睡眠损失（先于发声物判定）
    if (onSkin(aim.x, aim.y)) {
      const sl = gun.skinShotSleep || 4;
      sleep = Math.max(0, sleep - sl);
      window.__skinShotHits = (window.__skinShotHits || 0) + 1;
      gunTone('break');
      if (typeof window.__addTrauma === 'function') window.__addTrauma(0.25);
      fx.push({ x: aim.x, y: aim.y, vx: 0, vy: 0, life: .45, maxLife: .45, ring: true, ringColor: '#ff6a52' });
      fx.push({ x: aim.x, y: aim.y - 18, vx: 0, vy: -28, life: .85, maxLife: .85, popup: '打到客户了! 睡眠 -' + sl, red: true });
      try { navigator.vibrate?.(36); } catch (e) {}
      say('这一枪打在了客户身上！睡眠 -' + sl + '（瞄准时避开躺在床上的委托人）');
      if (running && sleep <= 0) end(false);
      return;
    }

    // 2) 误击发声物（比蚊子更近/同圈时也会触发，需主动避开）
    if (noiseHit(aim, hitR)) {
      gunTone('miss');
      fx.push({ x: aim.x, y: aim.y, vx: 0, vy: 0, life: .28, maxLife: .28, ring: true, ringColor: '#ff8d70' });
      return;
    }

    // 3) 纯打空：惊飞附近蚊子换位置（裸眼打空更容易惊走——因为本来就瞄不准）
    const sr = (gun.scareRadius + (mod.scareAdd || 0)) * (scoped ? 1 : 1.15);
    let scared = 0;
    for (const e of enemies) {
      if (e.dead || e._hooked || e._hitDecoy) continue;
      if (isToy(e)) continue;   // 伪装蚊是静止摆设，打空不会惊飞它
      if (Math.hypot(e.x - aim.x, e.y - aim.y) > sr) continue;
      if (window.__startleMosquito && window.__startleMosquito(e, aim.x, aim.y)) scared++;
    }
    window.__gunStartled = (window.__gunStartled || 0) + scared;
    gunTone('miss');
    if (typeof window.__addTrauma === 'function') window.__addTrauma(0.1);
    fx.push({ x: aim.x, y: aim.y, vx: 0, vy: 0, life: .3, maxLife: .3, ring: true, ringColor: '#9db6c2' });
    fx.push({ x: aim.x, y: aim.y, vx: 0, vy: -30, life: .75, maxLife: .75, popup: scared ? '惊飞 x' + scared : '打空', cyan: true, small: true });
    say(scared ? ('打空了！附近 ' + scared + ' 只蚊子惊飞换位') : '打空了！');
  }

  // 松开镜头（能量打空或主动松手都会走这里）
  function closeScope() {
    if (scope) scopeFlash = Math.max(scopeFlash, 0.4);
    scope = false;
  }
  function tryOpenScope() {
    if (!window.__gunMode) return;
    if (scopeLock > 0) return;
    if (scopeEnergy < (G().scopeMinOpen || 10)) {
      say('能量不足，等它回一点再开镜'); gunTone('empty');
      return;
    }
    if (!scope) { scope = true; scopeFlash = 1; flash = 0.06; gunTone('reveal'); }
  }

  // 射键：按下=立即开一枪（若可），并进入连射保持；长按由 update 里的 fireTimer 连续开火
  const prevOverride = window.__attackOverride;
  window.__attackOverride = function () {
    if (!window.__gunMode) return prevOverride ? prevOverride() : false;
    if (!running || paused) return true;
    if (scopeLock > 0) { gunTone('empty'); return true; }
    fireHeld = true;
    if (cooldown <= 0 && scopeEnergy > 0) fire();
    return true;
  };

  // —— 「瞄」小按钮：点击切换开镜/闭镜（点一次持续放大，再点一次退回裸眼）——
  function installScopeButton() {
    const mainEl = document.querySelector('main');
    const hitBtn = document.querySelector('#hit');
    if (!mainEl || !hitBtn || document.getElementById('gunAimBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'gunAimBtn';
    btn.type = 'button';
    btn.innerHTML = '<svg viewBox="0 0 40 40" width="76%" height="76%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="20" cy="20" r="12"/><path d="M20 2v11m0 14v11M2 20h11m14 0h11"/><circle cx="20" cy="20" r="2" fill="currentColor" stroke="none"/></svg>';
    btn.setAttribute('aria-label', '点击切换开镜瞄准');
    mainEl.appendChild(btn);
    const toggle = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (!window.__gunMode || !running || paused) return;
      if (scope) {
        // 已开镜 → 退回裸眼
        aimHeld = false;
        closeScope();
      } else {
        // 未开镜 → 尝试开镜并保持
        aimHeld = true;
        tryOpenScope();
        if (!scope) aimHeld = false;   // 能量不足等开镜失败，回退
      }
    };
    btn.addEventListener('pointerdown', toggle);
    // 射键松手：停止连射
    hitBtn.addEventListener('pointerup', () => { fireHeld = false; });
    hitBtn.addEventListener('pointercancel', () => { fireHeld = false; });
    hitBtn.addEventListener('pointerleave', () => { fireHeld = false; });
  }
  function releaseTrigger(){fireHeld=false;}
  window.addEventListener('pointerup',releaseTrigger);
  window.addEventListener('keyup',e=>{if(e.code==='Space')releaseTrigger()},true);
  window.addEventListener('blur',releaseTrigger);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseTrigger()});

  installScopeButton();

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
      hipShakeT += dt;

      // 单条能量：开镜持续耗能（较慢，够看清找目标）；收镜被动回能；能量打空自动退镜并强制充能
      const eMax = gunMaxEnergy();
      if (scopeLock > 0) {
        // 强制充能期间缓慢回一点，充能结束才能继续开枪/开镜
        scopeEnergy = Math.min(eMax, scopeEnergy + (gun.regen || 12) * 0.5 * dt);
      } else if (scope) {
        scopeEnergy = Math.max(0, scopeEnergy - (gun.scopeDrain || 17) * dt);
        if (scopeEnergy <= 0) {
          scope = false; aimHeld = false;
          scopeLock = gun.emptyCooldown || 1.2;
          gunTone('empty');
          say('能量打空！已退出开镜，强制充能 ' + scopeLock.toFixed(1) + ' 秒');
        }
      } else {
        scopeEnergy = Math.min(eMax, scopeEnergy + (gun.regen || 12) * dt);
      }
      window.__gunEnergy = scopeEnergy;
      window.__gunScopeLock = scopeLock;

      // 按住射键 = 连射（受冷却/能量/充能限制）
      if (fireHeld) {
        fireTimer -= dt;
        if (fireTimer <= 0 && cooldown <= 0 && scopeLock <= 0 && scopeEnergy > 0) {
          fire();
          fireTimer = cooldown || (scope ? (gun.scopeShotInterval || 0.13) : (gun.hipShotInterval || 0.17));
        }
      } else {
        fireTimer = 0;
      }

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
      aimHeld = false; fireHeld = false; fireTimer = 0;
    }

    // 炸弹照明吸引：被光吸引的蚊子短暂靠近光心
    if (window.__gunMode && running && !paused) {
      for (const e of enemies) {
        if (e.dead || e._hooked || !e._lure) continue;
        e._lure.t -= dt;
        if (e._lure.t <= 0) { e._lure = null; continue; }
        const dx = e._lure.x - e.x, dy = e._lure.y - e.y, dd = Math.hypot(dx, dy) || 1;
        if (dd > 26) { const step = Math.min(dd - 20, 70 * dt); e.x += dx / dd * step; e.y += dy / dd * step; }
      }
    }

    _update(dt);
    if (frozen) return;

    // 遥控器噪音：打中后持续扣睡眠，直到再打一下关掉
    if (window.__gunMode && running && !paused) {
      for (const n of (window.__noises || [])) {
        if (n.kind !== 'remote' || !n._remoteOn) continue;
        sleep = Math.max(0, sleep - 2.4 * dt);
        if (sleep <= 0) { end(false); return; }
      }
    }

    if (window.__gunMode && running && !paused) {
      const b = B();
      const vR = gun.visionRadius + (mod.visionAdd || 0);
      const lensR = b.lensRadius || 246;
      const zoom = gun.aimZoom;
      const camX = hand.x, camY = hand.y;
      const aimP0 = aimWorld();
      const retX = aimP0.x;
      const retY = aimP0.y;
      const sightTime = b.sightTime || 0.16;

      // Keep identification text only for the first three seconds of each approach.
      function trackLabel(target) {
        const distance = Math.hypot(target.x - camX, target.y - camY) * zoom;
        if (!scope || distance > lensR * .87) target._labelAge = null;
        else if (distance < lensR * .72 || target._labelAge != null) target._labelAge = (target._labelAge || 0) + dt;
      }
      // —— 找茬发现：开镜镜片内一眼认出（含玩具真假/极小蚊显形）；裸眼需准星贴近停留才逐渐显形 ——
      for (const e of enemies) {
        if (e.dead || e._hitDecoy) continue;
        // Reset only after leaving the focus area, so small aim jitter cannot restart a label.
        trackLabel(e);
        if (e._foundT > 0) e._foundT = Math.max(0, e._foundT - dt);
        const d = Math.hypot(e.x - retX, e.y - retY);
        if (scope) {
          const dx = (e.x - camX) * zoom;
          const dy = (e.y - camY) * zoom;
          if (Math.hypot(dx, dy) <= lensR + 6) { if (!e._found) discover(e, 'scope'); }
          e._scanT = 0;
        } else if (isTiny(e)) {
          // 极细小蚊裸眼几乎不可见，也不会被裸眼显形识别（必须开镜）
          e._scanT = 0;
        } else if (d <= vR) {
          // 裸眼：显形小蚊需准星停留确认，越靠近越易识别；玩具蚊裸眼也像真蚊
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
          trackLabel(h);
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
  // Downsample the same sprites used by the scope, preserving shape but obscuring fine markings.
  const thermalImages = new Map();
  function drawThermal(e, sx, sy, alpha, moving) {
    const st = TYPE_STYLE[fieldArt.typeOf(e)] || TYPE_STYLE[0];
    const img = ART_IMAGES[ART_KEY[fieldArt.typeOf(e)] || 'mosquito'];
    if (!img?.naturalWidth) return;
    let sprite=thermalImages.get(fieldArt.typeOf(e));
    if (!sprite) {
      sprite=document.createElement('canvas');
      sprite.width=sprite.height=24;
      const c=sprite.getContext('2d');
      const ratio=Math.sqrt(img.naturalWidth/img.naturalHeight);
      const w=Math.min(21,17*ratio), h=Math.min(21,17/ratio);
      c.drawImage(img,12-w/2,12-h/2,w,h);
      c.globalCompositeOperation='source-in';
      c.fillStyle=st.col;
      c.fillRect(0,0,24,24);
      thermalImages.set(fieldArt.typeOf(e),sprite);
    }
    const phase=visualTime*(moving?21:9)+(e.phase||0);
    const size=(e.type===13 ? 28 : 58)*st.sc;
    x.save();
    x.translate(sx,sy);
    x.rotate(.12*Math.sin(phase*.26));
    x.scale(1,1+.06*Math.cos(phase));
    x.globalAlpha=alpha;
    x.shadowColor=st.col;
    x.shadowBlur=7;
    x.drawImage(sprite,-size/2,-size/2,size,size);
    x.restore();
  }

  // 放大下复用已有蚊子素材（家蚊/花蚊/装甲蚊/炸弹蚊）；素材未就绪返回 false 走矢量后备
  function drawArtMosquito(e, sx, sy, sc, alpha) {
    const key = ART_KEY[fieldArt.typeOf(e)];
    const img = key && typeof ART_IMAGES !== 'undefined' ? ART_IMAGES[key] : null;
    if (!img || !img.complete || !img.naturalWidth) return false;
    const ph = e.phase || 0;
    const moving = enemyMoving(e);
    const st = TYPE_STYLE[fieldArt.typeOf(e)] || TYPE_STYLE[0];
    const stat = e._staticDecoy;
    const flap = stat ? 0 : Math.sin(visualTime * (moving ? 36 : 16) + ph);
    const bob = stat ? 0 : Math.sin(visualTime * (moving ? 14 : 3.4) + ph) * (moving ? 0.9 : 0.35);
    // 朝向与普通模式一致：只做水平翻转（素材头朝左），不做整只旋转，避免倒着飞/躺着
    const _mvx = e.x - (e._px == null ? e.x : e._px), _mvy = e.y - (e._py == null ? e.y : e._py);
    e._px = e.x; e._py = e.y;
    let flip = (window.__mosqFaceFlip ? window.__mosqFaceFlip(e, _mvx, _mvy) : false);
    // 飞扑瞬间：朝向客户一侧
    if (e._attacker && e._atkMode === 'dive' && e._diveAng != null) flip = Math.cos(e._diveAng) < 0;
    // 轻微俯仰（不整只倒转）：平时微晃，俯冲时略低头
    let tilt = stat ? 0 : Math.sin((e.age || 0) * 0.8 + ph) * 0.12;
    if (e._attacker && e._atkMode === 'dive') tilt = 0.3;
    else if (e._attacker && e._atkMode === 'bite') tilt = Math.sin(visualTime * 22 + ph) * 0.1;
    const size = 54 * sc;
    const aspect = img.naturalWidth / img.naturalHeight;
    const w = size * Math.sqrt(aspect), h = size / Math.sqrt(aspect);
    x.save();
    x.translate(sx, sy + bob);
    x.globalAlpha = alpha;
    x.rotate(tilt);
    if (flip) x.scale(-1, 1);
    const halo = x.createRadialGradient(0, 0, 1, 0, 0, w * 0.72);
    halo.addColorStop(0, 'rgba(' + st.glow + ',.34)');
    halo.addColorStop(0.6, 'rgba(' + st.glow + ',.12)');
    halo.addColorStop(1, 'rgba(' + st.glow + ',0)');
    x.fillStyle = halo;
    x.beginPath(); x.arc(0, 0, w * 0.72, 0, 7); x.fill();
    // 扇翅/鼓动：整体轻微压缩拉伸
    x.save();
    x.scale(1 + flap * 0.05, 1 - flap * 0.045);
    const material = isToy(e) && (scope || e._hitDecoy) ? fieldArt.fabric(fieldArt.typeOf(e),img) : img;
    x.drawImage(material, -w / 2, -h / 2, w, h);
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

  // 放大瞄准：清晰的小蚊造型（优先复用已有蚊子素材；玩具蚊/极细小蚊走矢量后备）
  function drawDetailedMosquito(e, sx, sy, sc, alpha) {
    if (drawArtMosquito(e, sx, sy, sc, alpha)) return;
    const ph = e.phase || 0;
    const type = e.type;
    const moving = enemyMoving(e);
    void type;
    const pal = PALETTES[type] || PALETTES[0];
    const stat = e._staticDecoy;
    const flap = stat ? 0 : Math.sin(visualTime * (moving ? 42 : 20) + ph);
    const bob = stat ? 0 : Math.sin(visualTime * (moving ? 15 : 3.4) + ph) * (moving ? 0.9 : 0.35);
    // 与素材绘制一致：只水平翻转，不做整只旋转
    const _mvx2 = e.x - (e._px == null ? e.x : e._px), _mvy2 = e.y - (e._py == null ? e.y : e._py);
    let flip2 = (window.__mosqFaceFlip ? window.__mosqFaceFlip(e, _mvx2, _mvy2) : false);
    if (e._attacker && e._atkMode === 'dive' && e._diveAng != null) flip2 = Math.cos(e._diveAng) < 0;
    let tilt2 = stat ? 0 : Math.sin((e.age || 0) * 0.8 + ph) * 0.14;
    if (e._attacker && e._atkMode === 'dive') tilt2 = 0.3;

    x.save();
    x.translate(sx, sy + bob);
    x.globalAlpha = alpha;
    x.rotate(tilt2);
    x.scale(sc * (flip2 ? -1 : 1), sc);

    // 夜视微光（各蚊种色调略有区分）
    const halo = x.createRadialGradient(0, -1, 1, 0, -1, 24);
    halo.addColorStop(0, pal.halo[0]);
    halo.addColorStop(0.6, pal.halo[1]);
    halo.addColorStop(1, pal.halo[2]);
    x.fillStyle = halo;
    x.beginPath(); x.arc(0, -1, 24, 0, 7); x.fill();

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
    const total = (window.__LEVEL_REQUIRED && window.__LEVEL_REQUIRED[window.__currentChapter]) || (window.__LEVEL_TOTALS && window.__LEVEL_TOTALS[window.__currentChapter]) || 12;
    const remain = Math.max(0, total - (kills - (window.__bonusKills || 0)));
    const found = window.__gunFound || 0;
    const hiddenList = window.__hiddenItems || [];
    const hiddenTotal = hiddenList.length;
    const hiddenFound = (window.__hiddenFound || 0);
    const atk = enemies.some(e => !e.dead && e._atkMode === 'bite');
    const maxE = gunMaxEnergy();
    const pct = Math.max(0, Math.min(1, scopeEnergy / maxE));
    const cooling = scopeLock > 0;
    const lowE = pct <= 0.25;
    x.save();
    x.translate(881, 55);
    x.fillStyle = 'rgba(8,23,36,.84)';
    x.strokeStyle = atk || cooling || lowT ? '#ff9668' : 'rgba(255,221,158,.52)';
    x.lineWidth = 1;
    for (const [top,h] of [[0,25],[31,22],[59,34]]) {
      x.beginPath(); x.roundRect(-68,top,136,h,9); x.fill(); x.stroke();
    }

    // 左：限时 + 剩余/发现（或花蚊预警）
    x.textAlign = 'left';
    x.textBaseline = 'middle';
    const mm = Math.floor(leftT / 60), ss = Math.floor(leftT % 60);
    x.font = '12px NightPlay,sans-serif';
    x.fillStyle = lowT ? '#ff9c86' : '#ffe6ab';
    x.fillText(hasTime ? ('限时 ' + mm + ':' + String(ss).padStart(2, '0')) : '清光蚊群', -57, 13);
    x.font = '12px NightPlay,sans-serif';
    let sub, subCol;
    if (atk) { sub = '蚊来袭!'; subCol = '#ff9c86'; }
    else if (localLit) { sub = '爆炸照亮'; subCol = '#ffd08c'; }
    else if (hiddenTotal > 0) {
      sub = '剩 ' + remain + ' · 碎片 ' + hiddenFound + '/' + hiddenTotal + (combo >= 2 ? ' · x' + combo : '');
      subCol = combo >= 2 ? '#ffe07a' : 'rgba(255,230,170,.9)';
    } else {
      sub = '剩 ' + remain + ' · 发现 ' + found + (combo >= 2 ? ' · x' + combo : '');
      subCol = combo >= 2 ? '#ffe07a' : 'rgba(207,234,240,.86)';
    }
    x.fillStyle = subCol;
    x.fillText(sub, -57, 42, 114);

    // 右：能量 / 强制充能
    x.font = '12px NightPlay,sans-serif';
    x.fillStyle = cooling ? '#ffb29c' : lowE ? '#ffcf8a' : '#cfeeff';
    x.fillText(cooling ? '强制充能' : '能量', -57, 70);
    x.textAlign = 'right';
    x.fillStyle = cooling ? '#ffd0c2' : lowE ? '#ffcf8a' : '#d9f6f7';
    x.fillText(cooling ? scopeLock.toFixed(1) + 's' : Math.round(pct * 100) + '%', 57, 70);
    x.textAlign = 'left';
    const bx = -57, bw = 114, bh = 6, by = 80, br = 3;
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
        // 与全游戏弹字同一套字号（小字15 / 常规20），避免多比例叠字
        const sz = f.small ? 15 : 20;
        x.font = 'bold ' + sz + 'px "Microsoft YaHei",system-ui';
        x.textAlign = 'center';
        x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = 'rgba(4,8,14,.9)';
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

  function drawBrokenDecoy(e, p) {
    // 被打中的伪装蚊：留在原位的翻倒假蚊，翅膀耷拉、不再扑动
    if (!p) return;
    const sc = drawScale(e);
    x.save();
    x.translate(p.x, p.y);
    x.rotate(0.5);
    if (drawArtMosquito(e, 0, 0, sc * 0.92, 0.5)) { x.restore(); return; }
    x.globalAlpha = 0.5;
    x.fillStyle = '#6b6f64';
    x.beginPath(); x.ellipse(0, 0, 9 * sc, 6 * sc, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(150,158,140,.7)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(-6 * sc, -4 * sc); x.lineTo(-2 * sc, -10 * sc); x.stroke();
    x.beginPath(); x.moveTo(6 * sc, -4 * sc); x.lineTo(2 * sc, -10 * sc); x.stroke();
    x.restore();
    // 已识破的灰圈（轻）
    x.save();
    x.globalAlpha = 0.4;
    x.strokeStyle = '#9aa7b6'; x.lineWidth = 1.4; x.setLineDash([3, 4]);
    x.beginPath(); x.arc(p.x, p.y, 13, 0, 7); x.stroke();
    x.setLineDash([]);
    x.restore();
  }

  function drawHiddenIcon(kind, sx, sy, size, alpha, scoped) {
    if(kind==='vinyl'){
      if(!scoped){
        // 裸眼（含炸弹照亮）：只当作一片有质感的金属反光物，看不出是唱片
        x.save();x.translate(sx,sy);x.globalAlpha=alpha;
        const g=x.createRadialGradient(0,0,0,0,0,size*0.9);
        g.addColorStop(0,'rgba(255,250,224,.95)');g.addColorStop(.4,'rgba(255,214,120,.7)');g.addColorStop(1,'rgba(255,180,70,0)');
        x.fillStyle=g;x.beginPath();x.arc(0,0,size*0.9,0,7);x.fill();
        x.fillStyle='rgba(255,255,246,.95)';x.beginPath();x.arc(0,0,size*0.34,0,7);x.fill();
        x.strokeStyle='rgba(255,236,176,.9)';x.lineWidth=1.4;
        x.beginPath();x.moveTo(-size*0.7,0);x.lineTo(size*0.7,0);x.moveTo(0,-size*0.7);x.lineTo(0,size*0.7);x.stroke();
        x.restore();return;
      }
      x.save();x.translate(sx,sy);x.globalAlpha=alpha;
      x.rotate(-1.2+Math.sin(visualTime*2)*.12);
      x.fillStyle='#201929';x.strokeStyle='#ffc970';x.lineWidth=1.5;
      x.beginPath();x.moveTo(-6,0);x.arc(-6,0,size*1.4,-1.05,1.05);x.closePath();x.fill();x.stroke();
      for(const r of [.47,.76,1.06]){
        x.beginPath();x.arc(-6,0,r*size,-.97,.97);
        x.strokeStyle=r<.5?'#f47541':'#887087';x.lineWidth=r<.5?5:1;x.stroke();
      }
      x.restore();return;
    }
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

  // 蚊子下缀着的唱片碎片：裸眼只是一点有质感的金属反光，开镜放大才看得出是一小张唱片
  function drawFrag(e, sx, sy, scoped, zoom) {
    const z = scoped ? (zoom || 1) : 1;
    const ph = visualTime * 3.2 + (e.phase || 0);
    const sway = Math.sin(ph) * 2.2;
    const px = sx + sway;
    const py = sy + (scoped ? 24 * z : 12);
    x.save();
    if (scoped) {
      x.translate(px, py);
      x.scale(z, z);
      x.rotate(Math.sin(ph * 0.8) * 0.22);
      // 唱片：黑胶盘面 + 金色纹路 + 中心标签
      x.fillStyle = '#15131a';
      x.strokeStyle = '#ffd77a'; x.lineWidth = 1.6;
      x.beginPath(); x.arc(0, 0, 10, 0, 7); x.fill(); x.stroke();
      x.strokeStyle = 'rgba(255,205,110,.55)'; x.lineWidth = 0.8;
      for (const r of [3.4, 6.2, 8.2]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
      x.fillStyle = '#ffcf6a';
      x.beginPath(); x.arc(0, 0, 2.6, 0, 7); x.fill();
      // 高光扫过
      const gk = Math.max(0, Math.sin(ph * 0.9));
      x.strokeStyle = 'rgba(255,248,214,' + (0.55 * gk) + ')';
      x.lineWidth = 1.4;
      x.beginPath(); x.arc(0, 0, 7.2, -1.1, 0.2); x.stroke();
    } else {
      // 裸眼：仍能看出背上驮着唱片碎片（黑胶小盘 + 金边），配一点反光；确保玩家在暗处也能认出携带者
      const pulse = 0.72 + 0.28 * Math.sin(ph * 1.6);
      const g = x.createRadialGradient(px, py, 0, px, py, 9);
      g.addColorStop(0, 'rgba(255,244,214,' + (0.6 * pulse) + ')');
      g.addColorStop(1, 'rgba(255,206,120,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill();
      x.translate(px, py);
      x.rotate(Math.sin(ph * 0.5) * 0.16);
      x.fillStyle = '#17141c'; x.strokeStyle = '#ffd77a'; x.lineWidth = 1.2;
      x.beginPath(); x.arc(0, 0, 5, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#ffcf6a';
      x.beginPath(); x.arc(0, 0, 1.3, 0, 7); x.fill();
      const gk = Math.max(0, Math.sin(ph * 0.85));
      x.strokeStyle = 'rgba(255,248,214,' + (0.6 * gk) + ')'; x.lineWidth = 0.9;
      x.beginPath(); x.arc(0, 0, 3.6, -1.1, 0.2); x.stroke();
      x.translate(-px, -py);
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
    const aimP = aimWorld();
    const retX = aimP.x;
    const retY = aimP.y;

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
      // 复用裸眼的扫描亮光：镜心保留同样明亮的柔光池（越靠镜边越暗，镜外由步骤 6 的 vignette 收口）
      const g = x.createRadialGradient(camX, camY, 20, camX, camY, lensR);
      g.addColorStop(0, 'rgba(6,13,23,.11)');
      g.addColorStop(0.6, 'rgba(4,10,18,.42)');
      g.addColorStop(1, 'rgba(3,8,15,.9)');
      x.fillStyle = g; x.fillRect(0, 0, 960, 540);
      // 蓝白柔光池（与裸眼同一套观感）
      const lg = x.createRadialGradient(camX, camY, 0, camX, camY, lensR);
      lg.addColorStop(0, 'rgba(158,216,242,.18)');
      lg.addColorStop(0.55, 'rgba(104,170,210,.08)');
      lg.addColorStop(1, 'rgba(70,130,180,0)');
      x.save();
      x.globalCompositeOperation = 'lighter';
      x.fillStyle = lg;
      x.beginPath(); x.arc(camX, camY, lensR, 0, 7); x.fill();
      x.restore();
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
      // 2.6) 会叮人的蚊：裸眼不显示蚊型（没照到就只有声纹）；只有正咬在客户身上时亮红环
      for (const e of enemies) {
        if (e.dead || e._atkMode !== 'bite') continue;
        const p = w2s(e.x, e.y);
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * 18);
        x.save();
        x.strokeStyle = 'rgba(255,78,60,' + (0.72 + 0.26 * pulse) + ')';
        x.lineWidth = 3.2;
        x.beginPath(); x.arc(p.x, p.y, 18 + pulse * 4, 0, 7); x.stroke();
        x.strokeStyle = 'rgba(255,150,110,' + (0.4 + 0.24 * pulse) + ')';
        x.lineWidth = 1.6;
        x.beginPath(); x.arc(p.x, p.y, 26 + pulse * 3, 0, 7); x.stroke();
        x.restore();
      }
    }

    // 2.7) 发声玩偶（小熊/小兔/小鸭/遥控器…）：与伪装蚊同层，画在暗层之上
    //      裸眼：只在视野圈内显形，靠近圈边平滑淡出，圈外不画（避免圈外突兀亮起）；开镜：镜片内可见
    {
      const nowSec = performance.now() / 1000;
      for (const n of (window.__noises || [])) {
        const p = w2s(n.x, n.y);
        const dist = Math.hypot(n.x - retX, n.y - retY);
        let a;
        if (scope) {
          if (Math.hypot(p.x - camX, p.y - camY) > lensR) continue;
          a = 0.96;
        } else {
          const inner = vR * 0.5, edge = vR;   // 中心清晰，外半圈淡出到 0，圈外完全不显
          if (dist >= edge) continue;
          a = 0.72 * (dist <= inner ? 1 : (1 - (dist - inner) / (edge - inner)));
        }
        const lit = n.flashUntil && nowSec < n.flashUntil;
        if (typeof window.drawNightProp !== 'function') continue;
        x.save();
        x.globalAlpha = a;
        window.drawNightProp(x, n.name, p.x, p.y, n.r * (scope ? zoom : 1), lit ? Math.sin(visualTime * 42) * 0.16 : 0);
        x.restore();
      }
    }
    // 3) 发声物保护圈：只画单层虚线边界（避让规则上一关已学会，不再重复文字）
    //    同样只在视野圈内显示，靠近圈边淡出
    {
      const nowSec = performance.now() / 1000;
      const pad = b.noiseGuard ?? 8;
      for (const n of (window.__noises || [])) {
        const p = w2s(n.x, n.y);
        let fade;
        if (scope) {
          if (Math.hypot(p.x - camX, p.y - camY) > lensR) continue;
          fade = 1;
        } else {
          const dist = Math.hypot(n.x - retX, n.y - retY);
          const inner = vR * 0.5, edge = vR;
          if (dist >= edge) continue;
          fade = dist <= inner ? 1 : (1 - (dist - inner) / (edge - inner));
        }
        const rr = (n.r + pad) * (scope ? zoom : 1);
        const hitFlash = nowSec < (n.flashUntil || 0);
        x.save();
        x.globalAlpha = (hitFlash ? 0.9 : (scope ? 0.5 : 0.28)) * fade;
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
        if (e.dead || e._hitDecoy) continue;
        if (Math.hypot(e.x - localRevealX, e.y - localRevealY) > localRevealR) continue;
        const d = Math.hypot(e.x - retX, e.y - retY);
        if (d <= vR && !isTiny(e) && (e._found || (e._scanT || 0) > 0.02)) continue;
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
          drawHiddenIcon(h.relic?'vinyl':h.kind, p.x, p.y, 15, 0.95, true);
          x.globalAlpha = h._labelAge == null ? 0 : Math.max(0, Math.min(1, (3 - h._labelAge) / .55));
          x.font = '12px NightPlay,sans-serif';
          x.textAlign = 'center';
          x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(14,9,4,.9)';
          const lbl = h.relic?'唱片碎片':h.name;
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
          drawHiddenIcon(h.relic?'vinyl':h.kind, p.x, p.y, 13, 0.9 * litK, false);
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

    // 4) 小蚊渲染：开镜只有镜片内清晰可见（辨真假/见极小蚊）；裸眼只在大轮廓里隐约有形状，极小蚊几乎不可见
    for (const e of enemies) {
      if (e.dead) continue;
      // 已被打中的伪装蚊：留在原位（倾倒的假蚊）；裸眼只会被准星照到才隐约可见，不再浮在暗层上方
      if (e._hitDecoy) {
        const p = w2s(e.x, e.y);
        if (scope) {
          if (Math.hypot(p.x - camX, p.y - camY) <= lensR) drawBrokenDecoy(e, p);
        } else {
          const dist = Math.hypot(e.x - retX, e.y - retY);
          if (dist <= vR * 0.9) drawBrokenDecoy(e, p);
        }
        continue;
      }
      const moving = enemyMoving(e);
      const p = w2s(e.x, e.y);
      if (scope) {
        if (Math.hypot(p.x - camX, p.y - camY) > lensR) continue;
        drawDetailedMosquito(e, p.x, p.y, drawScale(e) * zoom, 1);
        if (e._ripple > 0) drawSoundRipple(e, p.x, p.y, 0.85);
        if (e._frag) drawFrag(e, p.x, p.y, true, zoom);
      } else {
        if (isAttacking(e) && !(e._attacker && e._atkMode === 'bite' && Math.hypot(e.x - retX, e.y - retY) <= vR)) continue;
        const dist = Math.hypot(e.x - retX, e.y - retY);
        if (isTiny(e)) {
          if (dist <= vR) {
            drawThermal(e,p.x,p.y,.30*(1-dist/vR),moving);
            // 极细小蚊本就难看清，但坠着的金属碎片反光会先暴露它的大致位置
            if (e._frag && dist <= vR * 0.95) drawFrag(e, p.x, p.y, false);
          }
          continue;
        }
        if (dist > vR) continue;
        // 轮廓按“准星停留时间”渐显：快速扫过只留很淡的残影，停住盯一会儿才清晰圈定
        const dwell = e._found ? 1 : Math.max(0, Math.min(1, (e._scanT || 0) / (b.sightTime || 0.5)));
        if (dwell <= 0.02) continue;
        const edge = 1 - (dist / vR) * 0.5;
        // 裸眼里玩具蚊和真蚊一样只有轮廓，看不出真假
        let alpha = (moving ? 0.88 : 0.8) * (e._found ? 1 : (0.12 + 0.88 * dwell) * edge);
        drawThermal(e, p.x, p.y, alpha, moving);
        if (e._frag) drawFrag(e, p.x, p.y, false);
      }
    }

    // 4.5) 常规视角：确认进度只在后台计时，不在准星处画进度弧（避免遮挡目标）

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
      // 镜头靠上时把操作提示放在下沿，避开波次和教学提示。
      const offset = Math.min(lensR - 26, 218);
      const tipY = camY - offset >= 160 ? camY - offset : Math.min(506, camY + offset);
      if (t < 10 && Math.abs(tipY - camY) > 128) {
        x.font = '12px NightPlay,sans-serif';
        x.textAlign = 'center';
        x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = 'rgba(4,10,16,.9)';
        x.globalAlpha *= (.65+.35*Math.cos(t*4))*Math.min(1,10-t);
        const tip = scopeLock > 0 ? ('充能中 ' + scopeLock.toFixed(1) + 's') : cooldown > 0 ? '枪口冷却中…' : (scopeEnergy <= 20 ? '能量偏低 · 退出即充能' : '点准星键退镜 · 按「射」射击');
        x.strokeText(tip, camX, tipY);
        x.fillStyle = '#d9f6f7';
        x.fillText(tip, camX, tipY);
      }
      x.textAlign = 'left';
      x.restore();
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(visualTime * 4);
      const hitR = gun.hipHitRadius + (mod.hitRadiusAdd || 0) * 0.5;
      const kick = shotKick * 6;
      x.save();
      // 热感知范围圈
      x.strokeStyle = 'rgba(126,226,232,' + (0.2 + 0.1 * pulse) + ')';
      x.lineWidth = 1.3; x.setLineDash([4, 6]);
      x.beginPath(); x.arc(retX, retY, vR, 0, 7); x.stroke();
      x.setLineDash([]);
      // 命中判定微圈（裸眼命中圈更小，准星发飘）
      x.strokeStyle = 'rgba(255,190,120,.28)'; x.lineWidth = 1;
      x.setLineDash([2, 4]);
      x.beginPath(); x.arc(retX, retY, hitR, 0, 7); x.stroke();
      x.setLineDash([]);
      // 准星十字（裸眼更小、更暗；开火后回弹外扩再收拢）
      x.strokeStyle = shotKick > 0.15 ? '#fff0c2' : 'rgba(176,206,214,.7)'; x.lineWidth = 1.6; x.lineCap = 'round';
      x.beginPath(); x.arc(retX, retY, 7 + kick, 0, 7); x.stroke();
      x.beginPath();
      x.moveTo(retX - 16 - kick, retY); x.lineTo(retX - 9 - kick * 0.5, retY);
      x.moveTo(retX + 9 + kick * 0.5, retY); x.lineTo(retX + 16 + kick, retY);
      x.moveTo(retX, retY - 16 - kick); x.lineTo(retX, retY - 9 - kick * 0.5);
      x.moveTo(retX, retY + 9 + kick * 0.5); x.lineTo(retX, retY + 16 + kick);
      x.stroke();
      x.fillStyle = 'rgba(233,253,255,.8)';
      x.beginPath(); x.arc(retX, retY, 1.6, 0, 7); x.fill();
      // 连射间隔只在后台计时，不在准星处画时间圈（避免遮挡目标）
      // 小字提示
      x.font = 'bold 11px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(4,10,16,.85)';
      if (t < 10) {
      x.globalAlpha *= (.65+.35*Math.cos(t*4))*Math.min(1,10-t);
      const label = scopeLock > 0 ? ('充能中 ' + scopeLock.toFixed(1) + 's') : scopeEnergy < (gun.scopeMinOpen || 10) ? '能量不足·回能中' : '点准星键开镜';
      x.strokeText(label, retX, retY + 40 + kick * 0.5);
      x.fillStyle = 'rgba(214,240,242,.9)';
      x.fillText(label, retX, retY + 40 + kick * 0.5);
      }
      x.textAlign = 'left';
      x.restore();
    }

    // 限时与镜头电量（固定在顶栏右侧，不随放大/黑暗层消失，也不遮挡寻找区）
    drawGunHud(localLit);

    // 准星外侧短促闪光，保持中心及 HUD 可见
    if (shotFlash > 0) {
      x.save();
      x.translate(retX,retY);
      x.globalAlpha=shotFlash;
      x.strokeStyle='#fff1bc';x.lineCap='round';x.lineWidth=2.5;
      const dist=20+16*(1-shotFlash);
      for(let j=0;j<4;j++){
        x.rotate(j?Math.PI/2:Math.PI/4);
        x.beginPath();x.moveTo(dist,0);x.lineTo(dist+10*shotFlash,0);x.stroke();
      }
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
    aimHeld = false; fireHeld = false; fireTimer = 0;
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
    window.__toyHits = 0;
    window.__toyComp = 0;
    window.__biteTaught = false;
    window.__armorTaught = false;
    window.__scanTaught = false;
    window.__gunEnergy = scopeEnergy;
    window.__gunScopeLock = 0;
    window.__hiddenFound = 0;
    window.__hiddenCoins = 0;
    if (window.__hiddenItems) window.__hiddenItems.forEach(h => { h.found = false; h._t = 0; });
    window.__endReason = '';
    window.__bonusKills = 0;
  };

  window.__gunState = function () {
    const aim = aimWorld();
    const total = (window.__LEVEL_REQUIRED && window.__LEVEL_REQUIRED[window.__currentChapter]) || (window.__LEVEL_TOTALS && window.__LEVEL_TOTALS[window.__currentChapter]) || 12;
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
      remain: Math.max(0, total - (kills - (window.__bonusKills || 0))),
      bonusKills: window.__bonusKills || 0,
      o2: alive.filter(e => e._dark && e._roamObs).length,
      toyCount: alive.filter(e => isToy(e)).length,
      tinyCount: alive.filter(e => isTiny(e)).length,
      tinyKills: window.__tinyKills || 0,
      toyHits: window.__toyHits || 0,
      attackers: alive.filter(e => e._attacker).length,
      attackerMode: (alive.find(e => e._attacker) || {})._atkMode || '',
      noiseGuard: pad,
      guardBlocked: window.__guardBlocked || 0,
      localReveal: localRevealUntil > t,
      localRevealR: localRevealR,
      hiddenFound: window.__hiddenFound || 0,
      hiddenCoins: window.__hiddenCoins || 0,
      hiddenTotal: (window.__hiddenItems || []).length,
      hidden: (window.__hiddenItems || []).map(h => ({ name: h.name, kind: h.kind, relic: h.relic, obvious: !!h.obvious, x: h.x, y: h.y, value: h.value, found: !!h.found, t: h._t || 0 })),
      energy: window.__gunEnergy ?? scopeEnergy,
      scopeLock: window.__gunScopeLock ?? scopeLock,
      scopeMax: gunMaxEnergy(),
      scopeDrain: G().scopeDrain || 25,
      hipShotCost: G().hipShotCost || 5,
      scopeShotCost: G().scopeShotCost || 6,
      killRefund: G().killRefund || 4,
      regen: G().regen || 12,
      emptyCooldown: G().emptyCooldown || 1.5,
      aimHeld: aimHeld,
      fireHeld: fireHeld,
      timeLeft: Math.max(0, timeLeft),
      zoom: G().aimZoom,
      vision: G().visionRadius + (gunMods().visionAdd || 0),
      lensRadius: B().lensRadius || 246,
      aim: { x: aim.x, y: aim.y },
    };
  };
})();
