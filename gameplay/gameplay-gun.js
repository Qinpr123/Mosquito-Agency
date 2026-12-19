// 夜视蚊枪：停电夜专属工具
// 双模式：摇杆=准星。点「瞄」开镜（放大清晰、辨真假/见极细小蚊、视野受限、耗能 17/秒，满电约 6 秒够看清找目标）；
// 再点退镜裸眼（准星小而抖、看不清真假、极细小蚊不可见不可打、视野只剩小圈轮廓）。
// 「射」连射（裸眼 17ms 间隔耗 5/发，开镜 13ms 间隔耗 6/发）；能量打空自动退镜并强制充能 1.2s，收镜回能 12/秒，击杀真蚊回 4。
// 伪装蚊（真假蚊外观一致，仅开镜可见一圈白色描边区分，钉在陈设上纹丝不动）打中=报警器尖叫扣睡眠+赔钱；极细小蚊只携碎片不攻击、必开镜才可见可打。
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
  const ART_KEY = { 0: 'mosquito', 1: 'flower', 2: 'armor', 3: 'bomb', 12: 'mosquito' };   // 伪装蚊复用家蚊素材，仅多一圈白描边

  // 伪装蚊辨识：在蚊子轮廓外描一圈白（基于像素 alpha，不描到透明区域内侧）。仅在首次构建时读一次像素，之后缓存复用。
  let _decoyOutline = undefined;   // undefined=未构建；null=素材未就绪待重建；对象=已缓存
  function buildDecoyOutline() {
    const img = (typeof ART_IMAGES !== 'undefined') ? ART_IMAGES['mosquito'] : null;
    if (!img || !img.complete || !img.naturalWidth) return null;
    try {
      const aspect = img.naturalWidth / img.naturalHeight;
      const W0 = 120, H0 = Math.round(W0 / aspect), pad = 10;
      const cw = W0 + pad * 2, ch = H0 + pad * 2;
      const oc = document.createElement('canvas'); oc.width = cw; oc.height = ch;
      const og = oc.getContext('2d', { willReadFrequently: true });
      og.drawImage(img, pad, pad, W0, H0);
      const d = og.getImageData(0, 0, cw, ch);
      const a = d.data, N = cw * ch;
      const mask = new Uint8Array(N), ring = new Uint8Array(N);
      for (let i = 0; i < N; i++) mask[i] = a[i * 4 + 3] > 96 ? 1 : 0;   // 仅不透明像素作为轮廓主体
      const R = 3;
      for (let y = 0; y < ch; y++) for (let xx = 0; xx < cw; xx++) {
        const i = y * cw + xx; if (mask[i]) continue;
        let hit = false;
        for (let yy = -R; yy <= R && !hit; yy++) for (let xxx = -R; xxx <= R; xxx++) {
          if (xxx * xxx + yy * yy > R * R) continue;
          const nx2 = xx + xxx, ny2 = y + yy; if (nx2 < 0 || ny2 < 0 || nx2 >= cw || ny2 >= ch) continue;
          if (mask[ny2 * cw + nx2]) { hit = true; break; }
        }
        if (hit) ring[i] = 1;
      }
      const id = og.createImageData(cw, ch), od = id.data;
      for (let i = 0; i < N; i++) { if (ring[i]) { const p = i * 4; od[p] = 255; od[p + 1] = 255; od[p + 2] = 255; od[p + 3] = 235; } }
      og.putImageData(id, 0, 0);
      return { canvas: oc, cw, ch, W0, H0 };
    } catch (err) { return null; }
  }
  function strokeDecoyOutline(cx, cy, w, h) {
    if (_decoyOutline === undefined || _decoyOutline === null) _decoyOutline = buildDecoyOutline();
    const c = _decoyOutline; if (!c) return;
    const dw = w * (c.cw / c.W0), dh = h * (c.ch / c.H0);
    x.save(); x.globalAlpha = 0.92;
    x.drawImage(c.canvas, cx - dw / 2, cy - dh / 2, dw, dh);
    x.restore();
  }
  const noiseGuardFor = (e) => {
    const pad = B().noiseGuard ?? 8;
    for (const n of (window.__noises || [])) {
      if (Math.hypot(e.x - n.x, e.y - n.y) <= n.r + pad) return n;
    }
    return null;
  };

  const TYPE_NAME = { 0: '家蚊', 1: '花蚊', 2: '装甲蚊', 3: '炸弹蚊', 12: '伪装蚊', 13: '极细小蚊' };
  const TYPE_SCALE = { 0: 1.04, 1: 0.98, 2: 1.12, 3: 1.04, 12: 1.04, 13: 0.62 };   // 伪装蚊与家蚊同尺寸
  const drawScale = (e) => TYPE_SCALE[e.type] || 1;
  const TYPE_STYLE = {
    0: { col: '#7fe4e8', hot: '#c5f7f4', glow: '90,220,230', hotGlow: '150,235,235', sc: 0.96 },
    1: { col: '#ffd6a6', hot: '#fff0d2', glow: '255,190,120', hotGlow: '255,214,160', sc: 0.9 },
    2: { col: '#ffe2a0', hot: '#fff4cc', glow: '255,214,130', hotGlow: '255,232,170', sc: 1.04 },
    3: { col: '#ffb29c', hot: '#ffd2c0', glow: '255,130,92', hotGlow: '255,170,130', sc: 0.98 },
    // 玩具蚊裸眼轮廓与家蚊同色同形，只有开镜露出塑料反光才可辨真假
    12: { col: '#7fe4e8', hot: '#c5f7f4', glow: '90,220,230', hotGlow: '150,235,235', sc: 0.96 },
    13: { col: '#b6f0ea', hot: '#e6fffb', glow: '120,230,220', hotGlow: '170,245,238', sc: 0.62 },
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
    if (e.type === 12) return '伪装蚊 · 假的!别打';
    if (e.type === 13) return nm + ' · 极小 · 携碎片';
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
    // 裸眼发现一律只报「蚊子」：蚊型要靠开镜才认得出来
    const showNm = (how === 'scope' || how === 'scan') ? nm : '蚊子';
    fx.push({ x: e.x, y: e.y - 22, vx: 0, vy: -18, life: .82, maxLife: .82, popup: '发现 ' + showNm + '!', cyan: true, small: true });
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
    fx.push({ x: h.x, y: h.y - 18, vx: 0, vy: -26, life: justDone ? 1.25 : .95, maxLife: justDone ? 1.25 : .95, popup: justDone ? '唱片集齐！解锁天台节拍委托' : '唱片碎片 · ' + h.short + ' +' + val + ' 金币', cyan: justDone });
    fx.push({ x: h.x, y: h.y, vx: 0, vy: 0, life: .55, maxLife: .55, ring: true, ringColor: '#ffe3a0' });
    gunTone('treasure');
    if (justDone) say('三块唱片碎片集齐，拼成一张唱片！天台录音棚音乐人的节拍委托已点亮');
    else if (rc && rc.first) say('找回' + h.name + '！金币 +' + val + ' · 唱片碎片 ' + rc.count + '/3');
    else say('找回' + h.name + '！金币 +' + val + (rc ? ' · 唱片碎片 ' + rc.count + '/3' : ''));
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
        gunTone('break');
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
      // 打中正在吸血的蚊子：它就贴在委托人皮肤上，这一枪同时伤到了客户
      const biting = !!hit.bite || hit._atkMode === 'bite';
      if (biting) {
        const bl = gun.biteShotSleep || 4;
        sleep = Math.max(0, sleep - bl);
        window.__biteShotHits = (window.__biteShotHits || 0) + 1;
        fx.push({ x: hit.x, y: hit.y - 20, vx: 0, vy: -26, life: .9, maxLife: .9, popup: '误伤客户! 睡眠 -' + bl, red: true });
        if (running && sleep <= 0) { die(hit); enemies = enemies.filter(e => !e.dead); end(false); return; }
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
        fx.push({ x: hx, y: hy, vx: 0, vy: -42, life: .7, maxLife: .7, popup: '破甲!', red: true });
        fx.push({ x: hx, y: hy - 14, vx: 0, vy: -30, life: .7, maxLife: .7, popup: '装甲蚊 · 还剩 1 枪', cyan: true, small: true });
        if (window.__startleMosquito) window.__startleMosquito(hit, aim.x, aim.y);
        say('装甲弹开了！它受惊换位——再补一枪');
      } else {
        const sleepBefore = sleep;
        const isTinyKill = isTiny(hit);
        const tinyVal = isTinyKill ? (gun.tinyValue || 6) : 0;
        die(hit);
        // 击杀真蚊回能（奖励准头）
        scopeEnergy = Math.min(gunMaxEnergy(), scopeEnergy + (gun.killRefund || 4));
        if (isTinyKill) {
          window.__tinyKills = (window.__tinyKills || 0) + 1;
          coins += tinyVal;
          fx.push({ x: hx, y: hy - 22, vx: 0, vy: -30, life: .9, maxLife: .9, popup: '碎片到手 +' + tinyVal, cyan: true });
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
          say(wasAttacker ? '击落攻击型花蚊！客户安全了' : (center ? '正中目标！' : '命中！'));
        }
        fx.push({ x: hx, y: hy - 16, vx: 0, vy: -34, life: .72, maxLife: .72, popup: combo >= 3 ? '连中 x' + combo + '!' : (center ? '正中!' : '命中!'), cyan: combo >= 3, small: true });
      }
      if (combo >= 3 && combo % 3 === 0) {
        coins += 1;
        scopeEnergy = Math.min(gunMaxEnergy(), scopeEnergy + 1);
        fx.push({ x: hx, y: hy + 16, vx: 0, vy: -24, life: .7, maxLife: .7, popup: '连中奖励 +1' });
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
    btn.textContent = '瞄';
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
  window.addEventListener('pointerup', () => { fireHeld = false; });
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

      // —— 找茬发现：开镜镜片内一眼认出（含玩具真假/极小蚊显形）；裸眼需准星贴近停留才逐渐显形 ——
      for (const e of enemies) {
        if (e.dead || e._hitDecoy) continue;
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

  // 放大下复用已有蚊子素材（家蚊/花蚊/装甲蚊/炸弹蚊）；素材未就绪返回 false 走矢量后备
  function drawArtMosquito(e, sx, sy, sc, alpha) {
    const key = ART_KEY[e.type];
    const img = key && typeof ART_IMAGES !== 'undefined' ? ART_IMAGES[key] : null;
    if (!img || !img.complete || !img.naturalWidth) return false;
    const ph = e.phase || 0;
    const moving = enemyMoving(e);
    const st = TYPE_STYLE[e.type] || TYPE_STYLE[0];
    const stat = e._staticDecoy;
    const flap = stat ? 0 : Math.sin(visualTime * (moving ? 36 : 16) + ph);
    const bob = stat ? 0 : Math.sin(visualTime * (moving ? 14 : 3.4) + ph) * (moving ? 0.9 : 0.35);
    let rot = stat ? 0 : Math.sin((e.age || 0) * 0.8 + ph) * 0.14;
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
    // 伪装蚊：在蚊子轮廓外侧描一圈白（基于 alpha，不描到透明像素内侧）
    if (isToy(e)) strokeDecoyOutline(sx, sy + bob, w * 1.08, h * 1.08);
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
    let rot = stat ? 0 : Math.sin((e.age || 0) * 0.8 + ph) * 0.16;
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
    // 伪装蚊：矢量绘制后按 alpha 轮廓描一圈白，和真家蚊一样的外形只多这圈白
    if (isToy(e)) strokeDecoyOutline(sx, sy + bob, 46 * sc, 62 * sc);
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
      sub = '剩 ' + remain + ' · 碎片 ' + hiddenFound + '/' + hiddenTotal + (combo >= 2 ? ' · x' + combo : '');
      subCol = combo >= 2 ? '#ffe07a' : 'rgba(255,230,170,.9)';
    } else {
      sub = '剩 ' + remain + ' · 发现 ' + found + (combo >= 2 ? ' · x' + combo : '');
      subCol = combo >= 2 ? '#ffe07a' : 'rgba(207,234,240,.86)';
    }
    x.fillStyle = subCol;
    x.fillText(sub, -104, 11);

    // 右：能量 / 强制充能
    x.font = 'bold 9.5px "Microsoft YaHei",system-ui';
    x.fillStyle = cooling ? '#ffb29c' : lowE ? '#ffcf8a' : '#cfeeff';
    x.fillText(cooling ? '强制充能' : '能量', 9, -6);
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
    if(kind==='vinyl'){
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
          drawHiddenIcon(h.relic?'vinyl':h.kind, p.x, p.y, 15, 0.95);
          x.font = 'bold 11px "Microsoft YaHei",system-ui';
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
          drawHiddenIcon(h.relic?'vinyl':h.kind, p.x, p.y, 13, 0.9 * litK);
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
      // 已被打中的伪装蚊：留在原位（倾倒的假蚊），不飞走；只渲染、不再参与判定
      if (e._hitDecoy) { drawBrokenDecoy(e, w2s(e.x, e.y)); continue; }
      const moving = enemyMoving(e);
      const p = w2s(e.x, e.y);
      if (scope) {
        if (Math.hypot(p.x - camX, p.y - camY) > lensR) continue;
        drawDetailedMosquito(e, p.x, p.y, drawScale(e), 1);
        if (e._ripple > 0) drawSoundRipple(e, p.x, p.y, 0.85);
        // 镜片内蚊种标签；玩具蚊标出塑料反光/无翅膜
        const lbl = typeLabel(e);
        const col = isToy(e) ? '#ffd9a0' : isTiny(e) ? '#c8fff8' : e.type === 2 ? '#ffe6a6' : e.type === 3 ? '#ffc0a4' : e.type === 1 ? '#ffe0b0' : '#c9f8f4';
        x.save();
        x.font = 'bold 11px "Microsoft YaHei",system-ui';
        x.textAlign = 'center';
        x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(4,10,16,.9)';
        x.strokeText(lbl, p.x, p.y - 34);
        x.fillStyle = col;
        x.fillText(lbl, p.x, p.y - 34);
        x.restore();
        if (isToy(e)) {
          // 开镜辨识：伪装蚊外画一圈静止虚线圈 + 白描边，提示别打（静止不动）
          x.save();
          x.globalAlpha = 0.8;
          x.fillStyle='#402518';x.beginPath();x.arc(p.x+16,p.y-16,8,0,7);x.fill();
          x.strokeStyle='#ffcd83';x.lineWidth=2;
          x.beginPath();x.arc(p.x+16,p.y-16,7,0,7);x.moveTo(p.x+11,p.y-21);x.lineTo(p.x+21,p.y-11);x.stroke();
          x.strokeStyle = '#ffcf8a'; x.lineWidth = 1.4; x.setLineDash([3, 3]);
          x.beginPath(); x.arc(p.x, p.y, 22, 0, 7); x.stroke(); x.setLineDash([]);
          x.restore();
        }
        if (isTiny(e))drawBracket(p.x,p.y,'#c3fff3',12);
        if (e._foundT > 0) drawBracket(p.x, p.y, isToy(e) ? '#ffd9a0' : '#9df3e6', 24);
      } else {
        if (isAttacking(e)) continue;
        // 极细小蚊裸眼几乎看不见：只在视野圈内留一个几乎忽略的小脏点
        if (isTiny(e)) {
          const dist = Math.hypot(e.x - retX, e.y - retY);
          if (dist <= vR) {
            x.save();
            x.globalAlpha = 0.16 + 0.05 * Math.sin(visualTime * 2 + (e.phase || 0));
            x.fillStyle = '#9fb8b4';
            x.beginPath(); x.arc(p.x, p.y, 1.2, 0, 7); x.fill();
            x.restore();
          }
          continue;
        }
        const dist = Math.hypot(e.x - retX, e.y - retY);
        if (dist > vR) continue;
        // 轮廓按“准星停留时间”渐显：快速扫过只留很淡的残影，停住盯一会儿才清晰圈定
        const dwell = e._found ? 1 : Math.max(0, Math.min(1, (e._scanT || 0) / (b.sightTime || 0.5)));
        if (dwell <= 0.02) continue;
        const edge = 1 - (dist / vR) * 0.5;
        // 裸眼里玩具蚊和真蚊一样只有轮廓，看不出真假
        let alpha = (moving ? 0.88 : 0.8) * (e._found ? 1 : (0.12 + 0.88 * dwell) * edge);
        drawThermal(e, p.x, p.y, alpha, moving);
        if (e._foundT > 0) {
          drawBracket(p.x, p.y, '#9df3e6', 18);
          // 裸眼只认出"蚊子"，蚊型要开镜才分得清
          const lbl = '蚊子';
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
      // 提示文字（镜内上缘）
      x.font = 'bold 14px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = 'rgba(4,10,16,.9)';
      const tip = scopeLock > 0 ? ('充能中 ' + scopeLock.toFixed(1) + 's') : cooldown > 0 ? '枪口冷却中…' : (scopeEnergy <= 20 ? '能量偏低 · 退出即充能' : '凝视中 · 再点「瞄」退镜 / 按「射」射击');
      x.strokeText(tip, camX, camY - Math.min(lensR - 26, 218));
      x.fillStyle = '#d9f6f7';
      x.fillText(tip, camX, camY - Math.min(lensR - 26, 218));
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
      const label = scopeLock > 0 ? ('充能中 ' + scopeLock.toFixed(1) + 's') : scopeEnergy < (gun.scopeMinOpen || 10) ? '能量不足·回能中' : '点「瞄」开镜看清';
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
