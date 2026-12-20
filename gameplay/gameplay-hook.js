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
      { x0: 600, y0: 330, x1: 676, y1: 342, peak: 90 },
      { x0: 742, y0: 306, x1: 814, y1: 316, peak: 84 },
      { x0: 818, y0: 372, x1: 888, y1: 384, peak: 78 },
      { x0: 628, y0: 404, x1: 696, y1: 414, peak: 72 },
    ],
  };

  const state = {
    mode: false,
    phase: 'aim',        // aim | out | back | defuse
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
    defuseT: 0,          // 炸弹蚊原地拆解已按住时长
    holding: false,      // 「钩」当前是否按住
    defuseStarted: false,// 本次拆解是否已开始按住过
    beatFlash: 0,        // 吊钟蚊踩准中点的闪光
    idleT: 0,            // 拆弹/拉锯中「一直没操作」的计时
    frog: null,          // 最后一次钩中后正在绳上挣扎的青蛙
    catchGot: 0,         // 青蛙挣扎已拽稳的段数
    catchNeed: 0,        // 青蛙挣扎需要的段数
    catchIdle: 0,        // 青蛙挣扎中一直没按的计时
    frogLock: 0,         // 踩空后的短暂锁手，防乱按连点
  };
  window.__hookState = state;

  const fish = [];
  let fishNext = FISH.first;
  let fishSeq = 0;
  let fishMax = 0;        // 本关跳鱼总配额（按蚊种压力判定）
  let fishSpawned = 0;    // 本关已出现过的跳鱼数
  window.__fish = fish;
  window.__fishInfo = {
    reward: FISH.reward, warn: FISH.warn, air: FISH.air, spots: FISH.spots,
    get next() { return fishNext; },
    force() { return fishOn() && window.__hookMode ? spawnFish(true) : null; },
  };
  window.__hookReactions = REACT;

  // ================= 河边青蛙：抢蚊子吃（经济对手） =================
  // 仅在 newRiverFrog 关（window.__sceneKey === 'riverFrog'）生效。
  // 青蛙蹲在水边木桩/荷叶，鼓腮后伸舌卷走附近一只真蚊——被吃的不给金币、不计击杀，但离场推进清场。
  // 钩中青蛙不是拖回：它「呱」一声挣脱跳到别处继续吃；累计钩 hooksToTame 次才驯服，之后本局不再吃蚊。
  const FROG = CONFIG.frog;
  const frogs = [];
  let frogEaten = 0;
  let frogHookedTotal = 0;
  let frogTamed = false;
  let frogSeq = 0;
  const frogOn = () => window.__sceneKey === 'riverFrog' || window.__frogMode === true;
  window.__frogs = frogs;
  window.__frogInfo = {
    get eaten() { return frogEaten; },
    get hooked() { return frogHookedTotal; },
    get tamed() { return frogTamed; },
    toTame: FROG.hooksToTame,
    spawn(force) { return frogOn() && window.__hookMode ? spawnFrogs(force) : null; },
  };

  function pickFrogSpot(avoid) {
    const used = new Set(frogs.filter((f) => !f._fleeing).map((f) => f.spotIdx));
    let idx = -1;
    for (let k = 0; k < FROG.spots.length; k++) {
      const cand = (frogSeq + k) % FROG.spots.length;
      if (!used.has(cand) && cand !== avoid) { idx = cand; break; }
    }
    if (idx < 0) idx = (frogSeq++) % FROG.spots.length;
    else frogSeq++;
    return idx;
  }
  function newFrog(spotIdx) {
    const s = FROG.spots[spotIdx] || FROG.spots[0];
    return {
      x: s.x, y: s.y, sx: s.x, sy: s.y,
      tx: s.x, ty: s.y, spotIdx: spotIdx ?? 0,
      ph: 'idle',           // idle | windup | tongue | flee | tamed
      t: 0, cool: 1.0 + Math.random() * 1.6,
      tongue: 0,            // 0..1 舌头伸出进度
      target: null,         // 正在盯的蚊子
      _fleeing: false,
    };
  }
  function spawnFrogs(force) {
    if (!frogOn()) return null;
    if (!force && frogs.length) return frogs;
    frogs.length = 0; frogSeq = 0;
    const n = Math.min(FROG.count, FROG.spots.length);
    for (let i = 0; i < n; i++) frogs.push(newFrog(pickFrogSpot(-1)));
    return frogs;
  }
  // 挑一只离青蛙够近、正在飞的活蚊子（非伪装蚊/非钩中/非分裂子）
  function nearestEatable(f) {
    let best = null, bd = FROG.eatRadius;
    for (const e of enemies) {
      if (e.dead || e._hooked || e._staticDecoy) continue;
      if (e.type === 12) continue;                 // 假蚊不吃
      if (e._gap && e.state === 'gap') continue;   // 缝里的吃不到
      const d = Math.hypot(e.x - f.x, e.y - f.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function frogEat(f, e) {
    // 被青蛙吃掉：不给金币、不计击杀，但离场推进清场
    const i = enemies.indexOf(e);
    if (i >= 0) enemies.splice(i, 1);
    frogEaten++;
    window.__frogEaten = frogEaten;
    fx.push({ x: e.x, y: e.y, vx: 0, vy: -30, life: .8, maxLife: .8, popup: '被青蛙吃了', color: '#8fce6b' });
    for (let k = 0; k < 7; k++) {
      const a = Math.random() * 6.2832, sp = 40 + Math.random() * 70;
      fx.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 18, life: .3 + Math.random() * .22, color: '#a7d97e' });
    }
    try { hookTone('miss'); } catch (err) {}
    say('青蛙卷走了一只蚊子！金币少赚一份——钩它几次把它驯服');
  }
  function hookFrog(f) {
    frogHookedTotal++;
    window.__frogHooked = frogHookedTotal;
    f.ph = 'flee'; f._fleeing = true; f.tongue = 0; f.target = null; f.t = 0;
    f.sx = f.x; f.sy = f.y;
    try { hookTone('break'); } catch (e) {}
    try { sfx('wrong', { vol: 0.5, rate: 1.15 }); } catch (e) {}
    const left = FROG.hooksToTame - frogHookedTotal;
    // 找到别处跳去继续吃
    const avoid = f.spotIdx;
    const ni = pickFrogSpot(avoid);
    const s2 = FROG.spots[ni] || FROG.spots[0];
    f.spotIdx = ni; f.tx = s2.x; f.ty = s2.y;
    say('青蛙「呱」地挣脱，跳去别处接着吃！再钩 ' + left + ' 次就驯服');
  }
  // 最后一次钩中：青蛙挂在钩头上甩腿挣扎，要趁它摆到中间时按「钩」拽稳，拽满段数才捕获
  function startFrogCatch(f) {
    frogHookedTotal++;
    window.__frogHooked = frogHookedTotal;
    f.ph = 'caught'; f.tongue = 0; f.target = null; f.t = 0;
    f._fleeing = false;
    state.frog = f;
    state.catchGot = 0;
    state.catchNeed = FROG.catchSteps || 3;
    state.catchIdle = 0;
    state.frogLock = 0;
    state.shake = 0;
    state.catchFlash = 0.35;
    state.beatFlash = 0.3;
    impact = 0.5; flash = 0.12; hitStop = 0.045;
    try { hookTone('catch'); } catch (e) {}
    try { sfx('hook_latch', { vol: 0.8, rate: 0.9 }); } catch (e) {}
    fx.push({ x: f.x, y: f.y - 18, vx: 0, vy: -26, life: .8, maxLife: .8, popup: '钩住了！按住「钩」稳住' });
    say('钩住青蛙了！它挂在钩上拼命蹬腿——摆到中间稳住时按「钩」，拽稳 ' + state.catchNeed + ' 次就驯服它');
  }
  // 青蛙完全捕获：清场标记驯服
  function frogCaptureDone() {
    const f = state.frog;
    state.frog = null;
    state.catchGot = 0;
    frogTamed = true;
    window.__frogTamed = true;
    for (const fr of frogs) { fr.ph = 'tamed'; fr.target = null; fr.tongue = 0; fr.x = fr.tx || fr.x; fr.y = fr.ty || fr.y; }
    state.phase = 'back';
    state.grabbed = null;
    state.catchFlash = 0.4;
    impact = 0.7; flash = 0.16; hitStop = 0.06;
    try { sfx('hook_latch', { vol: 0.95, rate: 1.15 }); } catch (e) {}
    try { navigator.vibrate && navigator.vibrate([14, 30, 18]); } catch (e) {}
    const s = f || frogs[0];
    if (s) fx.push({ x: s.x, y: s.y - 20, vx: 0, vy: -34, life: 1.1, maxLife: 1.1, popup: '青蛙驯服了！', color: '#8fce6b' });
    say('稳住它了！青蛙被驯服，不再抢蚊子——收工后它就是事务所的宠物了');
  }
  // 挣扎中踩准/踩空
  function frogCatchPress() {
    const f = state.frog;
    if (!f) { state.phase = 'back'; return; }
    if (state.frogLock > 0) return;
    const hot = Math.abs(tugSwing(visualTime)) <= (FROG.catchWindow || 0.34);
    if (hot) {
      state.catchGot = Math.min(state.catchNeed, state.catchGot + 1);
      state.catchIdle = 0;
      state.frogLock = 0.16;
      state.shake += 2.4;
      state.beatFlash = 0.2;
      state.catchFlash = Math.max(state.catchFlash, 0.12);
      state.len = Math.max(40, state.len - 14);
      try { hookTone('catch'); } catch (e) {}
      try { sfx('hook_latch', { vol: 0.45, rate: 1.5 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(10); } catch (e) {}
      if (state.catchGot >= state.catchNeed) frogCaptureDone();
      else say('踩准了！拽稳 ' + state.catchGot + '/' + state.catchNeed + '，接着趁它摆到中间再按');
    } else {
      // 踩空：它正甩到一边，这一下白按还让它多蹬一下（短暂锁手，乱按没用）
      state.frogLock = 0.28;
      state.shake += 6;
      try { hookTone('break'); } catch (e) {}
      try { sfx('wrong', { vol: 0.5, rate: 1.1 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(22); } catch (e) {}
      fx.push({ x: f.x, y: f.y - 16, vx: 0, vy: -20, life: .8, maxLife: .8, popup: '它蹬开了!', red: true });
      say('没踩中，青蛙一蹬腿——等它摆回中间再按「钩」');
    }
  }
  function frogCatchEscape() {
    const f = state.frog;
    state.frog = null;
    state.phase = 'back';
    state.catchGot = 0;
    if (f) {
      f.ph = 'flee'; f._fleeing = true; f.t = 0;
      f.sx = f.x; f.sy = f.y;
      const ni = pickFrogSpot(f.spotIdx);
      const s2 = FROG.spots[ni] || FROG.spots[0];
      f.spotIdx = ni; f.tx = s2.x; f.ty = s2.y;
    }
    // 最后一下失手：次数回退 1 次，得再钩一次重新进入捕获
    if (frogHookedTotal > 0) frogHookedTotal--;
    window.__frogHooked = frogHookedTotal;
    try { hookTone('break'); } catch (e) {}
    try { sfx('wrong', { vol: 0.6, rate: 1.1 }); } catch (e) {}
    fx.push({ x: f ? f.x : state.hook.x, y: (f ? f.y : state.hook.y) - 16, vx: 0, vy: -24, life: .9, maxLife: .9, popup: '青蛙挣脱了!', red: true });
    say('没稳住，青蛙挣脱跳走了！再钩一次（还差 1 次捕获）');
  }
  function updateFrogs(dt) {
    if (!frogOn() || !window.__hookMode) { if (frogs.length) frogs.length = 0; return; }
    if (!frogs.length) spawnFrogs(false);
    for (const f of frogs) {
      if (f.ph === 'tamed' || f.ph === 'caught') { f.tongue = 0; continue; }
      if (f.ph === 'flee') {
        f.t += dt;
        const p = Math.min(1, f.t / FROG.relocateTime);
        // 走一条弧线跳过去
        f.x = f.sx + (f.tx - f.sx) * p;
        f.y = f.sy + (f.ty - f.sy) * p - Math.sin(p * Math.PI) * 46;
        if (p >= 1) { f.ph = 'idle'; f._fleeing = false; f.x = f.tx; f.y = f.ty; f.cool = 1.4; f.t = 0; }
        continue;
      }
      if (f.ph === 'windup') {
        f.t += dt;
        // 盯着的蚊子跑了/没了就放弃
        if (!f.target || f.target.dead || enemies.indexOf(f.target) < 0 ||
            Math.hypot(f.target.x - f.x, f.target.y - f.y) > FROG.eatRadius * 1.15) {
          f.ph = 'idle'; f.t = 0; f.cool = 1.0; f.target = null; continue;
        }
        if (f.t >= FROG.gulpTime) { f.ph = 'tongue'; f.t = 0; }
        continue;
      }
      if (f.ph === 'tongue') {
        f.t += dt;
        f.tongue = Math.min(1, f.t / FROG.tongueTime);
        if (f.t >= FROG.tongueTime) {
          if (f.target && !f.target.dead && enemies.indexOf(f.target) >= 0 &&
              Math.hypot(f.target.x - f.x, f.target.y - f.y) <= FROG.eatRadius * 1.15) {
            frogEat(f, f.target);
          }
          f.target = null; f.tongue = 0; f.ph = 'idle'; f.t = 0;
          f.cool = FROG.eatCooldown * (0.8 + Math.random() * 0.5);
        }
        continue;
      }
      // idle：刷新冷却、寻找猎物
      f.tongue = Math.max(0, f.tongue - dt * 3);
      f.cool -= dt;
      if (f.cool <= 0) {
        const e = nearestEatable(f);
        if (e) { f.target = e; f.ph = 'windup'; f.t = 0; }
        else f.cool = 0.5;
      }
    }
  }
  // 钩头扫描：命中青蛙身体（返回最近的一只）
  function frogSweep(prevLen, nextLen, dir) {
    if (!frogOn() || frogTamed) return null;
    let best = null;
    const rr = (FROG.grabRadius || 30) + hookMod().grabRadiusAdd;
    for (const f of frogs) {
      if (f.ph === 'flee' || f.ph === 'tamed' || f.ph === 'caught') continue;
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
      if (!best || hitLen < best.hitLen) best = { frog: f, hitLen };
    }
    return best;
  }
  const pondImages={};
  for(const [key,src] of Object.entries({
    fish:'assets/art/ui/pass05/fish.webp',
    frog:'assets/art/ui/pass05/frog.webp',
    leap:'assets/art/ui/pass05/leap.webp'
  })){
    const image=new Image();image.src=src;pondImages[key]=image;
  }
  function drawPond(key,size){
    const im=pondImages[key];
    if(!im.naturalWidth)return;
    const ratio=size/Math.max(im.naturalWidth,im.naturalHeight);
    const w=im.naturalWidth*ratio,h=im.naturalHeight*ratio;
    x.save();x.shadowColor='#040e1ed6';x.shadowBlur=3;x.shadowOffsetY=2;
    x.drawImage(im,-w/2,-h/2,w,h);x.restore();
  }
  function drawCaughtFrog(f) {
    // 挂在钩头上挣扎：身体被牵住，四腿乱蹬，嘴一张一合
    const hot = Math.abs(tugSwing(visualTime)) <= (FROG.catchWindow || 0.34);
    const kick = Math.sin(visualTime * 22) * 6;
    x.save();
    x.translate(f.x, f.y);
    x.rotate(Math.sin(visualTime * 14) * 0.12);
    drawPond('leap',48+kick*.4);
    x.restore();
    // 踩准提示圈
    if (hot) {
      x.save();
      x.globalAlpha = 0.6 + 0.3 * Math.sin(visualTime * 18);
      x.strokeStyle = '#8effc0'; x.lineWidth = 2.4;
      x.beginPath(); x.arc(f.x, f.y, 24, 0, 7); x.stroke();
      x.restore();
    }
  }
  function drawFrogs() {
    if (!frogOn()) return;
    for (const f of frogs) {
      if (f.ph === 'flee' && f.t < 0.02) continue;
      if (f.ph === 'caught') { drawCaughtFrog(f); continue; }
      x.save();
      x.translate(f.x, f.y);
      if(f.ph==='windup'){
        x.save();x.strokeStyle='#ffe295';x.lineWidth=2.5;
        x.beginPath();x.arc(0,0,24+Math.sin(f.t*17)*3,0,Math.PI*2);x.stroke();
        x.fillStyle='#ffdf83';x.font='bold 21px sans-serif';x.fillText('!',-3,-30);x.restore();
      }
      const gulp = f.ph === 'windup' ? 1 + 0.12 * Math.sin(f.t * 22) : 1;
      // 舌头：从青蛙嘴伸向猎物
      if (f.ph === 'tongue' && f.target) {
        const dx = f.target.x - f.x, dy = f.target.y - f.y;
        const L = Math.hypot(dx, dy) * f.tongue;
        x.strokeStyle = '#e46b8a'; x.lineWidth = 3.2; x.lineCap = 'round';
        x.beginPath(); x.moveTo(0, -4);
        x.lineTo(dx / (Math.hypot(dx, dy) || 1) * L, dy / (Math.hypot(dx, dy) || 1) * L - 4);
        x.stroke();
      }
      drawPond(f.ph==='flee'?'leap':'frog',47*gulp);
      if(f.ph==='windup'){
        const r=5+Math.sin(f.t*16)*1.6;
        x.fillStyle='#eddca7';x.beginPath();x.ellipse(-11,6,r,1.25*r,-.17,0,7);x.fill();
        x.lineWidth=1.2;x.strokeStyle='#735839';x.stroke();
      } else if(f.ph==='tamed'){
        x.translate(11,-18+Math.sin(visualTime*3)*1.4);
        x.fillStyle='#133c34';x.beginPath();x.arc(0,0,8,0,7);x.fill();
        x.strokeStyle='#9af1ae';x.lineWidth=2;x.beginPath();x.moveTo(-4,-1);x.lineTo(-1,3);x.lineTo(5,-4);x.stroke();
      }
      // 被盯上的猎物：头顶一个小标记
      if (f.ph === 'windup' && f.target) {
        x.strokeStyle = 'rgba(255,230,120,.9)'; x.lineWidth = 2;
        x.beginPath(); x.arc(f.target.x - f.x, f.target.y - f.y, 12, 0, 7); x.stroke();
      }
      x.restore();
    }
  }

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
    if(kind==='launch'||kind==='reel'){
      sfx(kind==='launch'?'cast_line':'reel_in',{vol:kind === 'launch' ? .88 : .58});
      return;
    }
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
      if (kind === 'catch') { mk('triangle', 880, 1320, 0.09, 0.065); mk('square', 440, 660, 0.06, 0.022); }
      else if (kind === 'miss') { mk('sine', 260, 160, 0.09, 0.035); }
      else if (kind === 'break') { mk('sawtooth', 330, 90, 0.2, 0.06); mk('square', 180, 60, 0.16, 0.03, 0.03); }
      else if (kind === 'fish') { mk('triangle', 660, 990, 0.12, 0.07); mk('sine', 330, 520, 0.14, 0.045, 0.03); }
      else if (kind === 'warn') { mk('sine', 520, 720, 0.1, 0.04); mk('sine', 520, 720, 0.1, 0.04, 0.16); }
    } catch (e) {}
  }

  // ---------- 出钩入口：拦截基础 attack（按键按下）----------
  window.__attackOverride = function () {
    if (!window.__hookMode) return false;
    if (!running || paused) return true;
    state.holding = true;
    // 炸弹蚊拆解中：按住不放，拆弹进度在 update 里推进
    if (state.phase === 'defuse') return true;
    // 青蛙捕获：按「钩」趁它摆到中间时拽稳
    if (state.frog) { frogCatchPress(); return true; }
    // 吊钟蚊拉锯：收线途中按「钩」，只有踩中摆动顶点才算拉稳
    if (state.phase === 'back' && state.grabbed && state.grabbed.type === 5 && state.tug > 0) {
      pendulumPress();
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
    state.defuseT = 0;
    state.defuseStarted = false;
    state.hook.x = anchor.x; state.hook.y = anchor.y;
    cool = H.releaseCooldown;
    attackId++;
    flash = 0.14;
    window.__hits = 0;
    window.__misjudged = false;
    state.reelPlayed = false;
    hookTone('launch');
    return true;
  };

  // ---------- 吊钟蚊节奏拉：只有它荡到「连线中点」时按下才算踩准 ----------
  // 可视摆荡 = swingOf()，sin(tw) 过 0 即荡回中线；踩拍窗口就用 |sin| 很小的时间段。
  function tugSwing(t) { return Math.sin(t * P.rhythmFreq); }
  function tugHot() { return Math.abs(tugSwing(visualTime)) <= P.rhythmWindow; }
  function pendulumPress() {
    const P2 = P;
    const atMid = tugHot();
    const g = state.grabbed;
    if (atMid) {
      // 踩准：削一格、立刻拉回一小节、线路抖动
      state.tug = Math.max(0, state.tug - P2.mashStep);
      if (g) g._tug = state.tug;
      state.len = Math.max(0, state.len - P2.pullSegment);
      state.idleT = 0;
      state.beatFlash = 0.2;
      state.catchFlash = Math.max(state.catchFlash, 0.12);
      hookTone('catch');
      try { sfx('hook_latch', { vol: 0.4, rate: 1.5 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(10); } catch (e) {}
      if (state.tug <= 0) say('踩准了！吊钟蚊被拉稳，收线恢复正常');
      else say('踩中中点，拉回一节！');
    } else {
      // 踩空：它正荡在半空，撞响铃铛，扣睡眠
      sleep = Math.max(0, sleep - P2.offBeatSleep);
      window.__waveHits = (window.__waveHits || 0) + 1;
      state.shake += 6;
      try { if (window.__bellTone) window.__bellTone(); } catch (e) {}
      try { hookTone('break'); } catch (e) {}
      try { sfx('wrong', { vol: 0.5, rate: 1.1 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(28); } catch (e) {}
      fx.push({ x: g ? g.x : state.hook.x, y: g ? g.y : state.hook.y, vx: 0, vy: -20, life: .9, maxLife: .9, popup: '铃响了! 睡眠 -' + P2.offBeatSleep, red: true });
      say('没踩到中点，铃铛被撞响了：睡眠 -' + P2.offBeatSleep + '（等它荡回连线中点再按）');
      if (running && sleep <= 0) end(false);
    }
  }

  // 「钩」松手：拆弹中途松手不立刻逃走，而是先在钩头上挣扎一小段再脱钩飞走（由 defuse 的 idleT 计时）
  window.__hookRelease = function () {
    if (!window.__hookMode) return;
    state.holding = false;
  };

  // ---------- 跳鱼 ----------
  function riverOn() { return window.__sceneId === 'river'; }
  // 河边「河湾初夏」只熟悉吊钟蚊与马灯，第 2 夜起才出现跳鱼
  function fishOn() { return riverOn() && window.__currentLevel !== 7; }
  // 跳鱼每关固定跳 2~3 次作为点缀，用尽即止，不再无限刷新。
  function computeFishMax() {
    return Math.random() < 0.5 ? 2 : 3;
  }
  function spawnFish(force) {
    if (!fishOn()) return null;
    if (!force) {
      if (fishMax === 0) { fishMax = computeFishMax(); fishSpawned = 0; }
      if (fishSpawned >= fishMax) return null;
      if (fish.length > 0 || fishNext > 0) return null;
    }
    const s = FISH.spots[fishSeq++ % FISH.spots.length];
    const f = {
      ph: 'warn', t: 0, x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, peak: s.peak,
      warn: FISH.warn, air: FISH.air,
      x: s.x0, y: s.y0, rot: 0, reward: FISH.reward, _fish: true,
    };
    fish.push(f);
    if (!force) {
      fishSpawned++;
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
          try { sfx('splash', { vol: 0.7, pan: panOf(f.x) }); } catch (e) {}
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
    state.defuseT = 0;
    state.defuseStarted = false;
    state.holding = false;
    state.beatFlash = 0;
    // 杂物/发声玩偶归位
    for (const cl of (window.__clutters || [])) {
      cl._grabbed = false;
      if (cl._origin) { cl.x = cl._origin.x; cl.y = cl._origin.y; }
      cl._removed = false;
    }
    fish.length = 0;
    fishNext = FISH.first;
    fishSeq = 0;
    fishMax = 0;
    fishSpawned = 0;
    window.__fishBonus = 0;
    window.__fishCaught = 0;
    frogs.length = 0; frogEaten = 0; frogHookedTotal = 0; frogTamed = false; frogSeq = 0;
    window.__frogEaten = 0; window.__frogHooked = 0; window.__frogTamed = false;
    state.frog = null; state.catchGot = 0; state.catchNeed = 0; state.catchIdle = 0; state.frogLock = 0;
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

  // 场景杂物（客厅钩爪关）：可被钩中拖回，但没用且重；发声玩偶拖回会吵醒客户
  function clutterSweep(prevLen, nextLen, dir) {
    const list = window.__clutters;
    if (!list || !list.length) return null;
    let best = null;
    for (const cl of list) {
      if (cl._grabbed || cl._removed) continue;
      const rr = H.grabRadius + (cl.r || 20) * 0.5 + hookMod().grabRadiusAdd;
      const ex = cl.x - anchor.x, ey = cl.y - anchor.y;
      const proj = ex * dir.x + ey * dir.y;
      const px = ex - dir.x * proj, py = ey - dir.y * proj;
      const perp2 = px * px + py * py;
      if (perp2 > rr * rr) continue;
      const half = Math.sqrt(Math.max(0, rr * rr - perp2));
      const s0 = proj - half;
      if (s0 > nextLen || proj + half < prevLen) continue;
      if (s0 > H.range || s0 <= 6) continue;
      const hitLen = Math.max(prevLen, Math.min(nextLen, Math.max(s0, 0)));
      if (!best || hitLen < best.hitLen) best = { clutter: cl, hitLen };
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
    try { sfx('glass_break', { vol: 0.9 }); } catch (e) {}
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
    try { sfx('glass_break', { vol: 0.9 }); } catch (e) {}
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
    try { sfx('hook_latch', { vol: 0.8, rate: 1.2 }); } catch (e) {}
    try { navigator.vibrate && navigator.vibrate(14); } catch (e) {}
    say('钩住跳鱼了！拖回来薪资 +' + f.reward);
  }

  // 炸弹蚊脱钩逃走：清掉钩子状态，让它受惊窜走（短挣脱动效后调用）
  function bombEscape(g, msg) {
    g._defused = false;
    g._hooked = false;
    g._tug = 0;
    g.bite = false;
    g._stX = g.x; g._stY = g.y; g._st = 0; g._stDur = H.defuseEscape;
    g._stToX = Math.max(60, Math.min(900, g.x + (g.x < anchor.x ? -1 : 1) * (70 + Math.random() * 60)));
    g._stToY = Math.max(96, Math.min(300, g.y - (40 + Math.random() * 50)));
    g.state = 'startled';
    state.grabbed = null;
    state.phase = 'back';
    state.tug = 0;
    state.defuseT = 0;
    state.defuseStarted = false;
    state.idleT = 0;
    state.shake += 3;
    combo = 0;
    try { hookTone('miss'); } catch (e) {}
    try { sfx('wrong', { vol: 0.5, rate: 1.2 }); } catch (e) {}
    say(msg);
  }

  function startBack(hit) {
    if (hit && hit._fish) { startBackFish(hit); return; }
    // 伪装蚊（假蚊）：钩中即被识破弹开，扣睡眠；不算击杀、不占目标
    if (hit && hit.type === 12 && hit._staticDecoy) {
      const pen = (H.decoySleep || 6);
      hit._reveal = 1.1;
      sleep = Math.max(0, sleep - pen);
      combo = 0;
      state.shake += 3;
      flash = 0.16;
      hitStop = 0.04;
      state.catchFlash = 0.3;
      window.__hits = 0;
      window.__misjudged = true;
      window.__decoyHooked = (window.__decoyHooked || 0) + 1;
      fx.push({ x: hit.x, y: hit.y - 16, vx: 0, vy: -26, life: .95, maxLife: .95, popup: '假蚊! 睡眠 -' + pen, red: true });
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * 6.2832, sp = 50 + Math.random() * 110;
        fx.push({ x: hit.x, y: hit.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.32 + Math.random() * 0.24, color: i % 2 ? '#cfd8e2' : '#9aa7b6' });
      }
      try { sfx('decoy_hit', { vol: 0.85 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(26); } catch (e) {}
      say('钩到一只伪装蚊——假的！看走眼了，睡眠 -' + pen + '（真蚊会飞，贴在陈设上一动不动的是假的）');
      // 假蚊同样拖回底座收走（像杂物一样），只是不算击杀、不赚金币
      state.phase = 'back';
      state.grabbed = hit;
      state.flockGrab = null;
      state.tug = 0;
      state.idleT = 0;
      state.shake = 0;
      state.hitFragile = false;
      hit._hooked = true;
      hit.bite = false;
      if (running && sleep <= 0) end(false);
      return;
    }
    const isClutter = !!(hit && hit._clutter);
    // 炸弹蚊：钩中不直接收线，进入原地拆解相位，需按住「钩」拆完
    if (hit && hit.type === 3 && !isClutter) {
      state.phase = 'defuse';
      state.grabbed = hit;
      state.flockGrab = null;
      state.tug = 0;
      state.shake = 0;
      state.hitFragile = false;
      state.defuseT = 0;
      state.defuseStarted = false;
      state.idleT = 0;
      state.hook.x = anchor.x + Math.cos(state.angle) * state.len;
      state.hook.y = anchor.y + Math.sin(state.angle) * state.len;
      state.catchFlash = 0.35;
      combo += 1;
      window.__hits = 1;
      window.__misjudged = false;
      impact = 0.5;
      flash = 0.12;
      hitStop = 0.045;
      fx.push({ x: hit.x, y: hit.y, vx: 0, vy: -34, life: 0.62, maxLife: 0.62, popup: '拆弹中!' });
      hookTone('catch');
      try { sfx('hook_latch', { vol: 0.85, rate: 1.05 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
      say('钩住炸弹蚊：按住「钩」原地拆解，拆完才收回——中途松手它会受惊飞走');
      return;
    }
    state.phase = 'back';
    state.grabbed = hit || null;
    state.flockGrab = null;
    state.tug = hit && hit.type === 5 ? P.tugSeconds : 0;
    state.idleT = 0;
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
      if (hit.type === 5) { hit.ringing = 0; hit.ringT = P.ringInterval + Math.random() * 1.5; }
      state.catchFlash = 0.35;
      combo += 1;
      window.__hits = 1;
      window.__misjudged = false;
      impact = 0.5;
      flash = 0.12;
      hitStop = 0.045;
      const pop = isClutter ? '钩到杂物!' : (R && R.pop) || (hit.type === 5 ? '挂住了!' : hit._hookFromGap ? '窄缝钩中!' : '钩中!');
      fx.push({ x: hit.x, y: hit.y, vx: 0, vy: -34, life: 0.62, maxLife: 0.62, popup: pop });
      hookTone('catch');
      try { sfx('hook_latch', { vol: 0.85, rate: hit.type === 5 ? 0.85 : hit.type === 6 ? 1.3 : 1.05 }); } catch (e) {}
      try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
      if (isClutter) say(hit._noise ? ('钩到' + hit.name + '（发声物），拖回会吵醒客户…') : ('钩到' + hit.name + '——杂物又重又没用，白拖一趟'));
      // 发声玩偶/陈设：钩中当下就出声（不再等拖回底座才响）
      if (isClutter && hit._noise) {
        if (hit.kind === 'remote') {
          hit._remoteOn = true;
          if (window.soundRemoteLoop) window.soundRemoteLoop(hit, true);
        } else {
          try { window.soundToy(hit); } catch (e) {}
        }
        if (window.__flashNoise) window.__flashNoise(hit);
      }
      else if (hit.type === 5) say('吊钟蚊上钩！它会吊在线上左右挣扎——荡回连线中点时按「钩」，踩准才拉回一节；踩空撞响铃铛');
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
    // 遥控器噪音：钩中后持续扣睡眠，直到拖回收走才停
    for (const c of (window.__clutters || [])) {
      if (c.kind !== 'remote' || !c._remoteOn) continue;
      sleep = Math.max(0, sleep - 2.4 * dt);
      if (window.__flashNoise) window.__flashNoise(c);
      if (sleep <= 0) { end(false); return; }
    }
    if (wasFrozen) return;

    updateFish(dt);
    updateFrogs(dt);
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
      const cHit = clutterSweep(prev, next, dir);
      const frHit = frogSweep(prev, next, dir);
      let limit = Math.min(eHit ? eHit.hitLen : next, fHit ? fHit.hitLen : next);
      if (cHit) limit = Math.min(limit, cHit.hitLen);
      if (frHit) limit = Math.min(limit, frHit.hitLen);
      const frag = nearestFragile(prev, limit, dir);
      if (frag) {
        state.len = frag.hitLen;
        state.hook.x = anchor.x + dir.x * state.len;
        state.hook.y = anchor.y + dir.y * state.len;
        breakFragile(frag);
        startBack(null);
      } else if (frHit && (!eHit || frHit.hitLen <= eHit.hitLen) && (!fHit || frHit.hitLen <= fHit.hitLen) && (!cHit || frHit.hitLen <= cHit.hitLen)) {
        // 钩青蛙：前两次原地挣脱跳走；最后一次挂上钩头进入挣扎捕获
        state.len = frHit.hitLen;
        state.hook.x = anchor.x + dir.x * state.len;
        state.hook.y = anchor.y + dir.y * state.len;
        const fg = frHit.frog;
        fg.x = state.hook.x; fg.y = state.hook.y;
        if (frogHookedTotal + 1 >= FROG.hooksToTame) {
          state.phase = 'back';
          state.grabbed = null;
          state.flockGrab = null;
          state.tug = 0;
          state.hitFragile = false;
          startFrogCatch(fg);
        } else {
          hookFrog(fg);
          startBack(null);
        }
      } else if (cHit && (!eHit || cHit.hitLen <= eHit.hitLen) && (!fHit || cHit.hitLen <= fHit.hitLen)) {
        state.len = cHit.hitLen;
        state.hook.x = anchor.x + dir.x * state.len;
        state.hook.y = anchor.y + dir.y * state.len;
        cHit.clutter._grabbed = true;
        startBack(cHit.clutter);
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
      // 青蛙捕获中：绳子不再自动收，全靠玩家趁它摆稳时按「钩」一段段拽稳
      if (state.frog) {
        const f = state.frog;
        if (state.frogLock > 0) state.frogLock = Math.max(0, state.frogLock - dt);
        state.catchIdle = (state.catchIdle || 0) + dt;
        if (state.catchIdle >= (FROG.catchIdleEscape || 4.5)) {
          frogCatchEscape();
          return;
        }
        // 青蛙挂在钩头下方左右甩腿：摆到中点时按「钩」才拽得稳
        state.hook.x = anchor.x + dir.x * state.len;
        state.hook.y = anchor.y + dir.y * state.len;
        const swing = tugSwing(visualTime);
        f.x = Math.max(40, Math.min(920, state.hook.x + swing * 16));
        f.y = Math.max(90, Math.min(500, state.hook.y + 18 + Math.cos(visualTime * 26) * 3));
        return;
      }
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
        if (g._clutter) mul *= H.clutterReelMul;            // 杂物：重而无用，拖回慢
        else if (g.type === 2) mul *= H.armorReelMul;       // 装甲蚊：模拟重物，拖得很慢
        if (g.type === 5 && state.tug > 0) {
          // 吊钟蚊拉锯：收线完全停住，只靠踩准中线一下一下「拉回一节」（阶段式）
          g._tug = state.tug;
          sp = 0;
          // 兜底：玩家一直不踩拍也会每隔 idlePull 被动拉回一节（铃响扣睡眠），保证一定能收回
          state.idleT = (state.idleT || 0) + dt;
          if (state.idleT >= P.idlePull) {
            state.idleT = 0;
            state.tug = Math.max(0, state.tug - P.mashStep);
            g._tug = state.tug;
            state.len = Math.max(0, state.len - P.pullSegment);
            state.shake += 4;
            sleep = Math.max(0, sleep - P.offBeatSleep);
            window.__waveHits = (window.__waveHits || 0) + 1;
            fx.push({ x: g.x, y: g.y - 14, vx: 0, vy: -22, life: .9, maxLife: .9, popup: '铃响！睡眠 -' + P.offBeatSleep, red: true });
            try { if (window.__bellTone) window.__bellTone(); } catch (e) {}
            try { hookTone('break'); } catch (e) {}
            say('它拖不动了、硬拽铃响：睡眠 -' + P.offBeatSleep + '（荡回中点时按「钩」可以不响）');
            if (running && sleep <= 0) end(false);
          }
        }
        sp *= mul;
      }
      if (sp > 0 && !state.reelPlayed) {
        hookTone('reel');
        state.reelPlayed = true;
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
          try { sfx('hook_latch', { vol: 0.9, rate: 1.25 }); } catch (e) {}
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
          try { sfx('hook_latch', { vol: 0.9, rate: 1.3 }); } catch (e) {}
          try { navigator.vibrate && navigator.vibrate([12, 26, 16]); } catch (e) {}
          if (rest > 0 && n > 1) say('拖回一小群！×' + n + '，剩下的群聚小蚊继续绕飞');
          else if (rest > 0) say('群聚小蚊到手！剩下的继续绕飞');
          else if (n > 1) say('拖回一小群！×' + n + '，这一群清完了');
          else say('群聚小蚊到手！');
        } else if (caught && caught.type === 12 && caught._staticDecoy) {
          // 伪装蚊被拖回底座：静默收走，不算击杀、不赚金币（惩罚在钩中当下已结算）
          caught._hooked = false;
          caught._removed = true;
          const di = enemies.indexOf(caught);
          if (di >= 0) enemies.splice(di, 1);
          state.catchFlash = 0.22;
          fx.push({ x: caught.x, y: caught.y - 14, vx: 0, vy: -16, life: .7, maxLife: .7, popup: '假蚊·收走', color: '#9aa7b6' });
          try { hookTone('miss'); } catch (e) {}
        } else if (caught && caught._clutter) {
          // 杂物/发声玩偶拖到底座后被收走，不再放回原位（发声物拖回时会吵醒客户）
          caught._hooked = false;
          caught._grabbed = false;
          caught._removed = true;
          state.catchFlash = 0.3;
          if (caught._noise) {
            if (caught._remoteOn || caught.kind === 'remote') {
              // 遥控器：噪音在钩中当下已开始循环、拖回途中一直扣睡眠；收走即停
              caught._remoteOn = false;
              if (window.soundRemoteLoop) window.soundRemoteLoop(caught, false);
              caught._flashT = 0;
              fx.push({ x: caught.x, y: caught.y - 20, vx: 0, vy: -22, life: .95, maxLife: .95, popup: '遥控器收走·噪音停', color: '#9aa7b6' });
              say('把' + caught.name + '收走了，持续的噪音终于停了');
              if (running && sleep <= 0) { end(false); }
            } else {
              const loss = caught.sleep || 6;
              sleep = Math.max(0, sleep - loss);
              window.__noiseHits = (window.__noiseHits || 0) + 1;
              window.__noiseSleepLost = (window.__noiseSleepLost || 0) + loss;
              combo = 0;
              if (window.__flashNoise) window.__flashNoise(caught);
              fx.push({ x: caught.x, y: caught.y - 20, vx: 0, vy: -22, life: .95, maxLife: .95, popup: '噪音! 睡眠 -' + loss, red: true });
              try { sfx('wrong', { vol: 0.8 }); } catch (e) {}
              try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
              say(caught.name + '被钩得发出噪音，已被收走：睡眠 -' + loss);
              if (running && sleep <= 0) { end(false); }
            }
          } else {
            impact = 0.35;
            fx.push({ x: caught.x, y: caught.y - 16, vx: 0, vy: -18, life: .8, maxLife: .8, popup: '杂物·收走', color: '#c9b28a' });
            try { hookTone('miss'); } catch (e) {}
            say(caught.name + '只是杂物，拖回来收走了——看准了再钩');
          }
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
    } else if (state.phase === 'defuse') {
      // 炸弹蚊原地拆解：必须持续按住「钩」，拆满后自动收线拖回；一直不按会挣脱逃走
      let g = state.grabbed;
      if (!g || g.dead) { state.grabbed = null; state.phase = 'back'; state.defuseT = 0; }
      else {
        g._hooked = true; g.bite = false;
        g._tug = 0;
        if (state.holding) {
          state.defuseStarted = true;
          state.idleT = 0;
          state.defuseT += dt;
          if (state.defuseT >= H.defuseSeconds) {
            // 拆满：标记已拆除，转入正常收线拖回（不再爆炸）
            g._defused = true;
            state.phase = 'back';
            state.tug = 0;
            state.catchFlash = 0.35;
            impact = 0.5; flash = 0.12; hitStop = 0.05;
            combo += 1;
            fx.push({ x: g.x, y: g.y, vx: 0, vy: -30, life: .7, maxLife: .7, popup: '拆弹完成!' });
            try { sfx('hook_latch', { vol: 0.8, rate: 1.3 }); } catch (e) {}
            try { navigator.vibrate && navigator.vibrate([14, 26, 14]); } catch (e) {}
            say('拆弹完成！炸弹蚊已安全解除，正在收回');
          }
        } else {
          // 没按住：先给一小段挣脱挣扎动效，撑过 defuseEscape 还没按就脱钩飞走
          state.idleT = (state.idleT || 0) + dt;
          if (state.idleT >= H.defuseEscape) {
            bombEscape(g, '炸弹蚊挣脱钩子飞走了！要立刻按住「钩」拆弹');
          }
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
    if ((state.phase === 'back' || state.phase === 'defuse') && state.grabbed) {
      const g = state.grabbed;
      if (state.phase === 'defuse') {
        // 拆解中：炸弹蚊贴在钩头处挣扎；没按住时甩得更凶，表示就要挣脱
        const rag = state.holding ? 2.2 : 6 + (state.idleT || 0) * 16;
        const ragY = state.holding ? 1.6 : 4 + (state.idleT || 0) * 10;
        g.x = Math.max(14, Math.min(946, state.hook.x + Math.sin(visualTime * 30) * rag));
        g.y = Math.max(30, Math.min(500, state.hook.y + Math.cos(visualTime * 26) * ragY));
      } else if (g._fish) {
        g.x = state.hook.x; g.y = state.hook.y;
        g._rot = Math.atan2(anchor.y - state.hook.y, anchor.x - state.hook.x);
      } else if (g._clutter) {
        // 杂物/发声玩偶随钩头拖回
        g.x = Math.max(14, Math.min(946, state.hook.x));
        g.y = Math.max(30, Math.min(500, state.hook.y));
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
          // 吊钟蚊挣扎：以钩头为中心，垂直于连线大幅左右摆荡；荡回连线中点时正是踩拍点
          const perpX = -dir.y, perpY = dir.x;
          const swingOff = tugSwing(visualTime) * 38;
          jx = perpX * swingOff + Math.sin(visualTime * 30) * 1.6;
          jy = perpY * swingOff + Math.cos(visualTime * 26) * 1.2;
        } else if (g.type === 5) {
          jx = Math.sin(visualTime * 36) * 2.4; jy = Math.cos(visualTime * 30) * 1.6;
        } else if (g.type === 6) {
          jx = Math.sin(visualTime * 40) * 1.2;
        }
        g.x = Math.max(14, Math.min(946, state.hook.x + jx));
        g.y = Math.max(30, Math.min(500, state.hook.y + jy));
      }
    }

    // 清理炸弹连锁等留下的已死亡个体，避免阻塞波次结算
    if (enemies.some((e) => e.dead)) enemies = enemies.filter((e) => !e.dead);

    // 发声玩偶被拉响后的闪光计时
    for (const cl of (window.__clutters || [])) if (cl._flashT > 0) cl._flashT = Math.max(0, cl._flashT - dt);

    hand.x = anchor.x; hand.y = anchor.y;
  };

  // ---------- 绘制 ----------
  const reelArt = new Image();
  reelArt.src = 'assets/art/ui/pass06/reel.webp';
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
          const rr = 26 + pp * 440;                // 声波圈扩得更大、波及更远
          x.globalAlpha = Math.max(0, (1 - pp) * 0.62);
          x.strokeStyle = k ? '#ffe6ab' : '#ffb45e';
          x.lineWidth = k ? 3 : 5;
          x.beginPath(); x.arc(e.x, e.y, rr, 0, 7); x.stroke();
        }
        x.restore();
      } else if ((e.ringT ?? 99) < 1.5 && !e._hooked) {
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * 12);
        x.save();
        x.globalAlpha = 0.32 + 0.36 * pulse;
        x.strokeStyle = '#ffb45e'; x.lineWidth = 2.5; x.setLineDash([6, 5]);
        x.beginPath(); x.arc(e.x, e.y, 42 + pulse * 5, 0, 7); x.stroke();
        x.setLineDash([]);
        x.restore();
      }
    }
  }

  function drawFishBody(fx, fy, rot, tailWag) {
    x.save();
    x.translate(fx, fy);
    x.save();x.lineWidth=1.5;x.strokeStyle='#b8ecffab';
    for(let j=0;j<3;j++){
      const s=(visualTime*2+j/3)%1;
      x.beginPath();x.arc(-19-14*s,5+10*Math.sin(j*3+s),3*(1-s),0,Math.PI*2);x.stroke();
    }
    x.restore();
    x.rotate(rot || 0);
    const wag = Math.sin(visualTime * 26) * 0.35;
    x.rotate(wag*.25);
    drawPond('fish',47);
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

  // 客厅钩爪关：可钩的杂物与发声玩偶。发声玩偶拖回会被拉响、再放回原位
  function drawClutters() {
    const list = window.__clutters;
    if (!list || !list.length || !window.__hookMode) return;
    for (const cl of list) {
      if (cl._removed) continue;   // 已被钩走的杂物不再绘制、不可再钩
      const held = cl._grabbed;
      const r = cl._noise ? (cl.name === '小熊玩偶' ? 34 : 30) : (cl.r || 20);
      x.save();
      x.translate(cl.x, cl.y);
      if (cl._noise) {
        // 发声玩偶：暖色虚线外圈 + 名称，提示「别钩·会响」
        const lit = cl._flashT && cl._flashT > 0;
        const pulse = 0.5 + 0.5 * Math.sin(visualTime * (lit ? 16 : 3));
        x.globalAlpha = lit ? 0.9 : 0.4 + 0.25 * pulse;
        x.strokeStyle = lit ? '#ff6b5e' : '#ffb17a';
        x.lineWidth = lit ? 3.2 : 2; x.setLineDash([5, 5]);
        x.beginPath(); x.arc(0, 0, r + 4, 0, 7); x.stroke();
        x.setLineDash([]);
        x.globalAlpha = 1;
      } else {
        // 普通杂物：暗灰虚线外圈
        x.globalAlpha = 0.4;
        x.strokeStyle = '#b9a98a'; x.lineWidth = 1.8; x.setLineDash([4, 5]);
        x.beginPath(); x.arc(0, 0, r + 3, 0, 7); x.stroke();
        x.setLineDash([]);
        x.globalAlpha = 1;
      }
      const drawn=window.drawNightProp(x,cl.name,0,0,r,held?Math.sin(visualTime*14)*.22:0);
      if(!drawn && cl._noise && held){
        x.fillStyle = cl.kind === 'remote' ? '#5a6b7e' : '#d9a05a';
        x.beginPath(); x.arc(0, 0, r * 0.62, 0, 7); x.fill();
        x.fillStyle = '#2c3644';
        x.beginPath(); x.arc(-r * 0.2, -r * 0.12, r * 0.1, 0, 7); x.fill();
        x.beginPath(); x.arc(r * 0.2, -r * 0.12, r * 0.1, 0, 7); x.fill();
      } else if(!drawn && !cl._noise){
        x.fillStyle = '#8c7f66';
        x.beginPath();
        if (x.roundRect) x.roundRect(-r * 0.6, -r * 0.6, r * 1.2, r * 1.2, 4); else x.rect(-r * 0.6, -r * 0.6, r * 1.2, r * 1.2);
        x.fill();
      }
      x.restore();
      // Match the five-second introduction on the living-room hand levels.
      if (t >= 5 || !cl._noise || held) continue;
      x.save();
      x.globalAlpha = (.7+.28*Math.cos(t*5))*Math.min(1,(5-t)*2);
      x.textAlign = 'center';
      x.font = 'bold 10px "Microsoft YaHei",system-ui';
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(8,12,18,.82)';
      const label = '会响 · 别钩';
      const labelY = cl.y + r + 14;
      x.strokeText(label, cl.x, labelY);
      x.fillStyle = cl._noise ? '#ffd2a0' : '#cbbfa2';
      x.fillText(label, cl.x, labelY);
      x.restore();
    }
  }

  function drawHook() {
    if (!state.mode) return;
    drawBellWaves();
    const ax = anchor.x, ay = anchor.y;
    const dir = { x: Math.cos(state.angle), y: Math.sin(state.angle) };
    const hx = state.hook.x, hy = state.hook.y;
    const grabbed = state.grabbed;
    const tugging = !!(grabbed && !grabbed._fish && grabbed.type === 5 && state.tug > 0 && state.phase === 'back');
    const defusing = !!(grabbed && grabbed.type === 3 && state.phase === 'defuse');

    // 瞄准引导虚线
    if (state.phase === 'aim') {
      const start = 26, end = H.range;
      x.save();
      const first=sweepHit(0,end,dir);
      const other=Math.min(clutterSweep(0,end,dir)?.hitLen ?? end,fishSweep(0,end,dir)?.hitLen ?? end,frogSweep(0,end,dir)?.hitLen ?? end);
      const hazard=nearestFragile(0,Math.min(first?.hitLen ?? end,other),dir);
      x.strokeStyle = hazard ? '#ff9e788c' : 'rgba(255,226,150,.42)';
      if(hazard){
        x.save();
        const f=hazard.f;
        x.lineWidth=2.3;x.strokeStyle='#ffa076';
        x.beginPath();x.arc(f.x,f.y,f.r+5,0,Math.PI*2);x.stroke();
        x.restore();
      }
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
      // 引导与钩爪共用扫掠和遮挡判断。
      if(window.__gaps?.length) for(const e of enemies){
        if(e.dead || e.state!=='gap' || !e._gap) continue;
        const aligned = first?.e===e && first.hitLen<=other && !hazard;
        x.save();
        x.translate(e.x,e.y);
        x.lineWidth=aligned?2.4:1.7;
        x.strokeStyle=aligned?'#96ffdc':'#ffe098';
        const radius=aligned?22:26+Math.sin(visualTime*5)*2;
        for(const a of [0,Math.PI]){
          x.beginPath();x.arc(0,0,radius,a-.65,a+.65);x.stroke();
        }
        if(aligned||e.age<1.8){
          x.font='13px NightPlay,sans-serif';x.textAlign='center';
          x.lineWidth=3;x.strokeStyle='#101c2c';x.fillStyle=aligned?'#96ffdc':'#ffe7ae';
          const label=aligned?'出钩':'对准缝口';
          x.strokeText(label,0,-33);x.fillText(label,0,-33);
        }
        x.restore();
      }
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
      if(state.phase==='out' || state.phase==='back'){
        x.save();x.lineWidth=1.25;x.strokeStyle='#fff1bc';
        x.setLineDash([5,17]);x.lineDashOffset=-state.len;
        x.beginPath();x.moveTo(ax,ay);x.lineTo(hx,hy);x.stroke();x.restore();
      }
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
    const spin = state.phase === 'aim' ? Math.sin(visualTime * 1.6) * 0.15
      : visualTime * (state.phase === 'out' ? 8 : -7);
    x.save(); x.rotate(spin);
    if(reelArt.naturalWidth)x.drawImage(reelArt,-23,-23,46,46);
    x.restore();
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
    if (state.frog) {
      // 青蛙捕获：钩头连着挣扎的青蛙；底座上方给拽稳进度 + 踩准提示
      const f = state.frog;
      x.save();
      x.strokeStyle = 'rgba(245,225,170,.8)'; x.lineWidth = 1.8;
      x.beginPath(); x.moveTo(hx, hy); x.lineTo(f.x, f.y - 6); x.stroke();
      x.fillStyle = 'rgba(255,236,180,.9)';
      x.beginPath(); x.arc(hx, hy, 2.4, 0, 7); x.fill();
      x.restore();
      const bw = 64, bx = ax - bw / 2, by = ay - 62;
      x.save();
      x.fillStyle = 'rgba(10,18,28,.8)';
      if (x.roundRect) { x.beginPath(); x.roundRect(bx - 3, by - 3, bw + 6, 16, 6); x.fill(); }
      else { x.fillRect(bx - 3, by - 3, bw + 6, 16); }
      const frac = Math.max(0, Math.min(1, state.catchGot / (state.catchNeed || 3)));
      x.fillStyle = '#8fce6b';
      if (x.roundRect) { x.beginPath(); x.roundRect(bx, by, Math.max(3, bw * frac), 10, 5); x.fill(); }
      else { x.fillRect(bx, by, Math.max(3, bw * frac), 10); }
      const hot = Math.abs(tugSwing(visualTime)) <= (FROG.catchWindow || 0.34);
      x.font = 'bold 11px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(6,18,30,.88)';
      const label = hot ? '现在按！' : '等它摆稳';
      x.strokeText(label, ax, by - 10);
      x.fillStyle = hot ? '#b6ffd4' : '#ffe6ab';
      x.fillText(label, ax, by - 10);
      x.strokeText(state.catchGot + '/' + (state.catchNeed || 3), ax, by + 22);
      x.fillStyle = '#cdeeb4';
      x.fillText(state.catchGot + '/' + (state.catchNeed || 3), ax, by + 22);
      x.textAlign = 'left';
      x.restore();
    }
    if (tugging) {
      // 吊钟蚊吊在钩头外侧左右挣扎：画一小段绳，让它看起来是被牵住的钟摆
      const g0 = state.grabbed;
      if (g0) {
        x.save();
        x.strokeStyle = 'rgba(245,225,170,.75)';
        x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(hx, hy); x.lineTo(g0.x, g0.y); x.stroke();
        x.fillStyle = 'rgba(255,236,180,.9)';
        x.beginPath(); x.arc(hx, hy, 2.4, 0, 7); x.fill();
        x.restore();
      }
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
      // 中点节拍指示：它荡回连线中点时高亮，提示此刻按「钩」
      const mid = Math.abs(tugSwing(visualTime));   // 0 中点 → 1 两端
      const hot = mid <= P.rhythmWindow;             // 与踩准判定一致
      const sbW = 60, sbX = anchor.x - sbW / 2, sbY = anchor.y + 34;
      x.fillStyle = 'rgba(10,18,28,.7)';
      if (x.roundRect) { x.beginPath(); x.roundRect(sbX - 2, sbY - 2, sbW + 4, 10, 5); x.fill(); }
      else { x.fillRect(sbX - 2, sbY - 2, sbW + 4, 10); }
      const pulseW = 10 + (1 - mid) * (sbW - 10);   // 越靠中点越宽
      x.globalAlpha = hot ? 1 : 0.55;
      x.fillStyle = hot ? '#8effc0' : '#6fae8c';
      if (x.roundRect) { x.beginPath(); x.roundRect(anchor.x - pulseW / 2, sbY, pulseW, 6, 3); x.fill(); }
      else { x.fillRect(anchor.x - pulseW / 2, sbY, pulseW, 6); }
      x.globalAlpha = 1;
      x.font = 'bold 11px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(6,18,30,.88)';
      x.strokeText(hot ? '现在按！' : '等荡回中点', ax, by - 10);
      x.fillStyle = hot ? '#b6ffd4' : '#ffe6ab';
      x.fillText(hot ? '现在按！' : '等荡回中点', ax, by - 10);
      x.textAlign = 'left';
      x.strokeStyle = 'rgba(255,230,160,.85)'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(ax - 6, ay - 43); x.lineTo(ax, ay - 50); x.lineTo(ax + 6, ay - 43); x.stroke();
      x.restore();
    }
    if (defusing) {
      const bw = 64, bx = ax - bw / 2, by = ay - 62;
      x.save();
      x.fillStyle = 'rgba(10,18,28,.8)';
      if (x.roundRect) { x.beginPath(); x.roundRect(bx - 3, by - 3, bw + 6, 16, 6); x.fill(); }
      else { x.fillRect(bx - 3, by - 3, bw + 6, 16); }
      const frac = Math.max(0, Math.min(1, state.defuseT / H.defuseSeconds));
      x.fillStyle = state.holding ? '#6fe0ff' : '#c98a3a';
      if (x.roundRect) { x.beginPath(); x.roundRect(bx, by, Math.max(3, bw * frac), 10, 5); x.fill(); }
      else { x.fillRect(bx, by, Math.max(3, bw * frac), 10); }
      x.font = 'bold 11px "Microsoft YaHei",system-ui';
      x.textAlign = 'center';
      x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = 'rgba(6,18,30,.88)';
      const label = state.defuseT >= H.defuseSeconds ? '拆弹完成' : (state.holding ? '按住拆弹…' : '按住「钩」别松！');
      x.strokeText(label, ax, by - 10);
      x.fillStyle = '#bff0ff';
      x.fillText(label, ax, by - 10);
      x.textAlign = 'left';
      x.restore();
    }
  }

  const _hookDraw = draw;
  draw = function () {
    _hookDraw();
    drawFish();
    drawFrogs();
    drawClutters();
    drawHook();
  };

  window.__hook = state;
  window.__hookResetVisual = function () {
    state.catchFlash = 0; state.shake = 0;
  };
})();
