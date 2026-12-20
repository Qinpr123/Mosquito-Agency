// 手拍「长按 = 捏」原型 + 窗外金色奖励蚊
// 需求：手拍模式下对所有蚊子长按 → 捏住拖离；按住减血；进度条与挣扎动效；炸弹蚊被捏死安全不炸。
// 交互：按下先不出手（显示「按住中」圆环）→ 0.2s 内松开 = 普通点拍；按住够久 = 转入捏。
// 不作用于钩/枪/节拍模式。
// 窗外金蚊：卧室窗外小小一只不可打，偶尔飞进室内变大才可打，打中给金币。
// 必须在 gameplay-bomb.js 之后加载（要包最外层 attack / update / draw / reset）。
(function () {
  if (window.__pinchInstalled) return;
  window.__pinchInstalled = true;

  const P = { longPress: 0.16, lift: 0.32, drainPerHp: 0.55, pendulumHold: 0.6, pendLift: 1.0, pendMiss: 0.3 };
  // 与手拍可见范围圈（polish.js RANGE_R=28）一致：手不在圈内就不算"捏着"
  const PINCH_R = (typeof RANGE_R === 'number' ? RANGE_R : 28);
  const st = { armed: false, target: null, t: 0, lifted: false, dmgT: 0, hp0: 1, pend: false, steadyT: 0, steady: 0, charge: 0, _near: true };
  let held = false, pending = null, pressT = 0;
  // 吊钟蚊响铃的声波视觉（以铃为中心扩散的环）
  const bells = [];

  const pinchImg = new Image();
  pinchImg.src = 'assets/art/ui/combat/pinch.webp';
  window.__pinchImg = pinchImg;
  window.__pinchState = () => st;

  const handMode = () => !window.__hookMode && !window.__gunMode && !window.__beatMode;

  // 手形范围内任意一只蚊子都可作为长按候选（与画面范围圈一致）
  function nearestPinchable() {
    let best = null, bd = 1e9;
    const useEll = typeof window.__handHitTest === 'function';
    const r = radius() + 8;
    for (const e of enemies) {
      if (e.dead || e._hooked) continue;
      if (e._gap && e.state === 'gap') continue;
      const d = Math.hypot(e.x - hand.x, e.y - hand.y);
      if (e.type === 5) {
        // 吊钟蚊摆得快，起手给一圈半的宽容度；真正「捏住」仍要手贴在范围圈里跟着它
        if (d > PINCH_R + 20) continue;
      } else {
        if (useEll && !window.__handHitTest(e)) continue;
        if (!useEll && d > r) continue;
      }
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function startPinch(e) {
    st.armed = true; st.target = e; st.t = 0; st.lifted = false; st.dmgT = 0;
    st.hp0 = e.hp || 1;
    e._hooked = true; e._pinchStruggle = 0.5;
    st.pend = e.type === 5;
    st.steadyT = 0; st.steady = 0; st.charge = 0; st._near = true; st._missT = 0;
    if (st.pend) {
      e.ringing = 0;                     // 捏住时铃舌被按住，铃不再响
      e._pinchStruggle = 0;              // 还没到时间，先不挣扎
      e._pendT = e.age || 0;             // 接管摆荡的相位基准
      say('跟着铃铛移动，按住「拍」到圆环走满');
    } else {
      say('捏住了！按住不放把它带离委托人');
    }
  }
  function clearPinch() {
    st.armed = false; st.target = null; st.t = 0; st.lifted = false; st.dmgT = 0; st.pend = false;
    st.steadyT = 0; st.steady = 0; st.charge = 0; st._near = true; st._missT = 0;
    window.__pinchLift = false; window.__pinchActive = false;
  }
  // 吊钟蚊惩罚：撞响铃铛，扣睡眠（并扩散一圈声波）
  function pendRing(e, hint) {
    const pen = (CONFIG.pendulum && CONFIG.pendulum.offBeatSleep) || 3;
    if (e) { e.ringing = 0; e.ringT = ((CONFIG.pendulum && CONFIG.pendulum.ringInterval) || 11) + Math.random() * 1.5; }
    sleep = Math.max(0, sleep - pen);
    window.__waveHits = (window.__waveHits || 0) + 1;
    fx.push({ x: skin.x, y: skin.y, vx: 0, vy: -20, life: .9, maxLife: .9, popup: '睡眠 -' + pen, red: true });
    // 声波：以铃为中心向四周扩散的环
    const bx = e ? e.x : hand.x, by = e ? e.y : hand.y - 18;
    bells.push({ x: bx, y: by, t: 0, life: 0.7 });
    try { if (window.__bellTone) window.__bellTone(); } catch (err) {}
    say(hint || ('短拍会撞响铃！贴住长按约 1 秒　睡眠 -' + pen));
    try { if (typeof tone === 'function') tone(180); } catch (err) {}
  }
  function dropTarget(flee) {
    const e = st.target;
    if (e && !e.dead) {
      e._hooked = false;
      if (flee) {
        e.state = 'evade'; e.clock = 0; e.sense = 0; e.tgt = null;
        const dx = e.x - skin.x, dy = e.y - skin.y, dd = Math.hypot(dx, dy) || 1;
        e.evadeX = Math.max(24, Math.min(936, e.x + dx / dd * 130));
        e.evadeY = Math.max(120, Math.min(460, e.y + dy / dd * 130));
      }
    }
  }

  // ---- 包裹 attack：手压在蚊子上先挂起（短按=拍 / 长按=捏）；否则照旧手拍 ----
  const _attack = attack;
  attack = function () {
    if (!running || paused) return _attack();
    if (!handMode()) return _attack();
    if (st.armed || pending) return;
    const tgt = nearestPinchable();
    if (tgt) { pending = tgt; pressT = 0; return; }
    _attack();                                // 无蚊子：普通手拍（保即时手感）
    collectGold();
  };

  // ---- 输入：只观测按住/松开，不替换原监听 ----
  // Releasing a second finger on the joystick must not release the pinch.
  const presses = new Set();
  function setPress(key, active) {
    if (active) presses.add(key);
    else presses.delete(key);
    held = presses.size > 0;
  }
  for (const el of document.querySelectorAll('#hit, canvas')) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); setPress(e.pointerId,true); });
  }
  for (const event of ['pointerup','pointercancel']) {
    window.addEventListener(event,e=>setPress(e.pointerId,false));
  }
  window.addEventListener('blur',()=>{presses.clear();held=false;});
  window.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat)setPress('space',true);});
  window.addEventListener('keyup',e=>{if(e.code==='Space')setPress('space',false);});

  // ---- 包裹 update：长按判定 → 捏的进度 / 拖离 / 减血；驱动金蚊 ----
  const _update = update;
  update = function (dt) {
    _update(dt);
    if (!running || paused) return;

    // 长按判定阶段
    if (pending && !st.armed) {
      if (pending.dead) {
        pending = null; pressT = 0;
      } else if (!held) {
        // 短按松开 → 吊钟蚊：撞响铃铛扣睡眠；其余：普通点拍
        const pendTgt = pending && pending.type === 5 ? pending : null;
        pending = null; pressT = 0;
        if (pendTgt) pendRing(pendTgt);
        else { _attack(); collectGold(); }
      } else {
        pressT += dt;
        if (pressT >= P.longPress) {
          const tg = pending; pending = null; pressT = 0;
          // 复核：长按期间它若已飞出掌心，就退化成普通手拍。
          // 吊钟蚊在摆荡，只给比可见圈略宽的起手容忍；真正「捏住」仍要手贴上去跟着它。
          const still = tg && !tg.dead && (tg.type === 5
            ? Math.hypot(tg.x - hand.x, tg.y - hand.y) <= PINCH_R + 24
            : (typeof window.__handHitTest === 'function' ? window.__handHitTest(tg) : Math.hypot(tg.x - hand.x, tg.y - hand.y) <= radius() + 12));
          if (still) startPinch(tg);
          else if (tg && tg.type === 5) { /* 吊钟蚊真的飞远了：不误杀 */ }
          else { _attack(); collectGold(); }
        }
      }
    }

    if (st.armed) {
      const e = st.target;
      if (!e || e.dead) {
        clearPinch();
      } else if (st.pend) {
        // ── 吊钟蚊：先捏住蓄力（小圈满了才算真捏住）→ 吸附跟随手中心稳住 ≈0.6s → 收服；中途松手铃响 ──
        if (!held) {
          const pen = (CONFIG.pendulum && CONFIG.pendulum.offBeatSleep) || 3;
          pendRing(e, (st.lifted ? '没捏牢松手——铃又响了！睡眠 -' : '还没捏稳就松手了！铃响，睡眠 -') + pen);
          e._hooked = false;
          // 蓄力阶段 _hooked 冻结了 e.age（主循环跳过了它的摆荡），松手后若不把相位对齐到 _pendT，
          // 主循环会用冻结的旧 age 重算位置，吊钟蚊就"跳回"起手那一刻（看起来像自动吸回手心）
          if (e._pendT != null) e.age = e._pendT;
          e.ringT = (CONFIG.pendulum && CONFIG.pendulum.ringInterval) || 11;
          clearPinch();
        } else {
          st.t += dt;
          if (!st.lifted) {
            // 蓄力阶段：主循环因 _hooked 跳过了吊钟蚊的摆荡，这里手动驱动它继续摆——玩家手要贴着它一起晃
            const Pn = CONFIG.pendulum || {};            if (e._pendT == null) e._pendT = e.age || 0;
            e._pendT += dt;
            const fq = Pn.swayFreq || 1.05;
            const sw = Math.sin(e._pendT * fq + (e.phase || 0));
            const bx = e.baseX ?? e.x, by = e.baseY ?? e.y;
            e.x = Math.max(50, Math.min(910, bx + sw * (Pn.swayRange || 100)));
            e.y = by + Math.cos(e._pendT * fq * 0.8 + (e.phase || 0)) * 12;
            // 跟随判定：手要贴着摆动的蚊子（与可见范围圈一致）蓄力才累积；
            // 一脱离就短暂宽限后迅速清零——必须真的跟着它走，手停在原地攒不起来
            const followR = PINCH_R;
            const near = Math.hypot(e.x - hand.x, e.y - hand.y) <= followR;
            st._near = near;
            if (near) { st._missT = 0; st.charge = Math.min(P.pendLift, st.charge + dt); }
            else {
              st._missT = (st._missT || 0) + dt;
              if (st._missT > P.pendMiss) st.charge = Math.max(0, st.charge - dt * 6);
            }
            e._pinchStruggle = 0;             // 还没真捏住，不显示挣扎
            if (st.charge >= P.pendLift) { st.lifted = true; st.steadyT = 0; }
          } else {
            // 真捏住了：吸附到手中心跟随，开始累计稳住时长、显示挣扎
            st.steadyT += dt;
            e.bite = false; e._hooked = true;
            const struggle = 0.5 + 0.5 * Math.min(1, st.steadyT / P.pendulumHold);
            e._pinchStruggle = struggle;
            const jx = Math.sin(st.steadyT * 40) * 2.6 * struggle;
            const jy = Math.cos(st.steadyT * 33 + 1) * 2.6 * struggle;
            e.x = Math.max(20, Math.min(940, hand.x + jx));
            e.y = Math.max(60, Math.min(500, hand.y + jy));
            if (st.steadyT >= P.pendulumHold) {
              die(e);
              const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
              say('稳住了！吊钟蚊被收服');
              clearPinch();
            }
          }
        }
      } else if (!held) {
        if (st.lifted) { dropTarget(true); say('没捏牢，它挣脱跑了'); }
        else { dropTarget(false); }               // 蓄力未完成松手：直接松脱，不逃
        clearPinch();
      } else {
        st.t += dt;
        if (!st.lifted && st.t >= P.lift) { st.lifted = true; e.clock = 0; }
        if (st.lifted) {
          const hpMax = Math.max(1, st.hp0), hp = Math.max(0, e.hp || 0);
          const struggle = 0.4 + 0.6 * (1 - hp / hpMax);
          e._pinchStruggle = struggle;
          // 捏图指尖已对齐到打蚊子处（手中心），蚊子就挂在手中心
          const jx = Math.sin(st.t * 46) * 3.2 * struggle;
          const jy = Math.cos(st.t * 39 + 1) * 3.2 * struggle;
          e.x = Math.max(20, Math.min(940, hand.x + jx));
          e.y = Math.max(60, Math.min(500, hand.y + jy));
          e.bite = false; e._hooked = true;
          st.dmgT += dt;
          if (st.dmgT >= P.drainPerHp) {
            st.dmgT -= P.drainPerHp;
            e.hp = (e.hp || 1) - 1;
            e._flash = Math.max(e._flash || 0, 0.2);
            if (e.hp <= 0) {
              die(e);                          // 炸弹蚊捏死也照常爆炸（连锁 + 波及误伤）
              const i = enemies.indexOf(e); if (i >= 0) enemies.splice(i, 1);
              say(e.type === 3 ? '捏碎了炸弹蚊——轰！' : '捏死了！');
              clearPinch();
            }
          }
        }
      }
    }
    window.__pinchLift = !!(st.armed && st.lifted);
    // 吊钟蚊蓄力阶段还不算真捏住：保持普通手掌+范围圈，玩家才能看着圈跟着它摆；蓄力满了才换捏手图
    window.__pinchActive = !!(st.armed && (!st.pend || st.lifted));
    updateGolds(dt);
    for (let i = bells.length - 1; i >= 0; i--) { bells[i].t += dt; if (bells[i].t >= bells[i].life) bells.splice(i, 1); }
  };

  // ================= 窗外金色奖励蚊 =================
  const golds = [];
  let goldTimer = 5;                 // 首只 5 秒后出现，方便试
  const goldOK = () => false;   // 暂时关卡内不出现金蚊

  function spawnGold() {
    const ax = 74 + Math.random() * 110, ay = 84 + Math.random() * 120;   // 窗边区域（左上方）
    golds.push({ state: 'hover', x: ax, y: ay, hx: ax, hy: ay, t: 0,
      life: 2.6 + Math.random() * 1.8, scale: 0.34, sx: ax, sy: ay, tx: 0, ty: 0, enterT: 0 });
  }
  function updateGolds(dt) {
    if (goldOK()) {
      goldTimer -= dt;
      if (goldTimer <= 0 && !golds.length) { spawnGold(); goldTimer = 10 + Math.random() * 8; }
    }
    for (let i = golds.length - 1; i >= 0; i--) {
      const g = golds[i]; g.t += dt;
      if (g.state === 'hover') {
        g.x = g.hx + Math.sin(g.t * 3) * 4; g.y = g.hy + Math.cos(g.t * 2.4) * 3;
        if (g.t >= g.life) {
          g.state = 'enter'; g.enterT = 0; g.sx = g.x; g.sy = g.y;
          g.tx = 300 + Math.random() * 360; g.ty = 190 + Math.random() * 190;
        }
      } else if (g.state === 'enter') {
        g.enterT += dt; const p = Math.min(1, g.enterT / 0.7);
        g.x = g.sx + (g.tx - g.sx) * p; g.y = g.sy + (g.ty - g.sy) * p;
        g.scale = 0.34 + (1 - 0.34) * p;
        if (p >= 1) { g.state = 'inside'; g.t = 0; g.life = 3.4; }
      } else if (g.state === 'inside') {
        g.x = g.tx + Math.sin(g.t * 6) * 6; g.y = g.ty + Math.cos(g.t * 5) * 5;
        if (g.t >= g.life) { g.state = 'leave'; g.enterT = 0; g.sx = g.x; g.sy = g.y; }
      } else if (g.state === 'leave') {
        g.enterT += dt; const p = Math.min(1, g.enterT / 0.6);
        g.x = g.sx + (g.hx - g.sx) * p; g.y = g.sy + (g.hy - g.sy) * p;
        g.scale = 1 - (1 - 0.34) * p;
        if (p >= 1) golds.splice(i, 1);
      }
    }
  }
  function collectGold() {
    const rr = radius() + 34;
    for (let i = golds.length - 1; i >= 0; i--) {
      const g = golds[i];
      if (g.state !== 'inside') continue;
      if (Math.hypot(g.x - hand.x, g.y - hand.y) <= rr) {
        coins += 5;
        golds.splice(i, 1);
        fx.push({ x: g.x, y: g.y, vx: 0, vy: -52, life: .85, maxLife: .85, popup: '+5 金' });
        for (let k = 0; k < 12; k++) {
          const a = Math.random() * 6.2832, s = 80 + Math.random() * 160;
          fx.push({ x: g.x, y: g.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .3 + Math.random() * .2, color: '#ffdf7a' });
        }
        say('金蚊！+5 金币');
      }
    }
  }
  function drawGoldBody(cx, cy, rad) {
    x.save();
    x.globalAlpha = 0.8; x.fillStyle = '#fff3c0';
    x.beginPath(); x.ellipse(cx - rad * 0.7, cy - rad * 0.4, rad * 0.7, rad * 0.35, -0.5, 0, 7); x.fill();
    x.beginPath(); x.ellipse(cx + rad * 0.7, cy - rad * 0.4, rad * 0.7, rad * 0.35, 0.5, 0, 7); x.fill();
    x.globalAlpha = 1;
    const bg = x.createLinearGradient(cx, cy - rad, cx, cy + rad);
    bg.addColorStop(0, '#ffe89a'); bg.addColorStop(1, '#d89a2a');
    x.fillStyle = bg; x.beginPath(); x.ellipse(cx, cy, rad * 0.42, rad * 0.75, 0, 0, 7); x.fill();
    x.fillStyle = '#b07a1c'; x.beginPath(); x.arc(cx, cy - rad * 0.72, rad * 0.28, 0, 7); x.fill();
    x.restore();
  }
  function drawGolds() {
    for (const g of golds) {
      const s = g.scale || 1;
      if (g.state === 'hover' || g.state === 'leave') {
        x.save(); x.globalAlpha = 0.55; drawGoldBody(g.x, g.y, 13 * s); x.restore();
      } else {
        x.save();
        const gr = x.createRadialGradient(g.x, g.y, 2, g.x, g.y, 26 * s);
        gr.addColorStop(0, 'rgba(255,225,120,.55)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(g.x, g.y, 26 * s, 0, 7); x.fill(); x.restore();
        drawGoldBody(g.x, g.y, 15 * s);
        if (g.state === 'inside') {
          const pl = .5 + .5 * Math.sin(g.t * 8);
          x.save(); x.strokeStyle = 'rgba(255,225,120,' + (.4 + .4 * pl) + ')'; x.lineWidth = 2;
          x.beginPath(); x.arc(g.x, g.y, (20 + pl * 4) * s, 0, 7); x.stroke(); x.restore();
        }
      }
    }
  }

  function ringAt(cx, cy, rad, color, lw) {
    x.save(); x.strokeStyle = color; x.lineWidth = lw || 4;
    x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.stroke(); x.restore();
  }
  function arcAt(cx, cy, rad, frac, color) {
    x.save(); x.strokeStyle = color; x.lineWidth = 4; x.lineCap = 'round';
    x.beginPath(); x.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); x.stroke(); x.restore();
  }
  // 铃响声波：几圈由内向外扩散、逐渐淡出的金色波纹
  function drawBells() {
    for (let i = bells.length - 1; i >= 0; i--) {
      const b = bells[i];
      const k = b.t / b.life;                   // 0..1
      x.save();
      for (let ring = 0; ring < 3; ring++) {
        const p = k - ring * 0.16;
        if (p < 0 || p > 1) continue;
        x.globalAlpha = (1 - p) * 0.8;
        x.strokeStyle = ring % 2 ? 'rgba(255,214,110,.9)' : 'rgba(255,150,120,.85)';
        x.lineWidth = 3;
        x.beginPath(); x.arc(b.x, b.y, 12 + p * 150, 0, 7); x.stroke();
      }
      x.restore();
    }
  }

  // ---- 包裹 draw：捏住蓄力圈 / 血条+挣扎 + 金蚊（短拍阶段不画任何提示）----
  const _draw = draw;
  draw = function () {
    _draw();
    drawGolds();
    drawBells();

    if (st.armed && st.target && !st.target.dead) {
      const e = st.target;
      if (st.pend) {
        if (!st.lifted) {
          // 蓄力阶段：还没真捏住——画「捏住」小圈，蚊子仍在摆荡，玩家要跟着它
          const frac = Math.min(1, st.charge / P.pendLift);
          const near = st._near !== false;
          ringAt(e.x, e.y, 24, near ? 'rgba(255,224,150,.22)' : 'rgba(255,120,110,.20)', 4);
          arcAt(e.x, e.y, 24, frac, near ? 'rgba(255,214,110,.95)' : 'rgba(255,130,110,.9)');
          x.fillStyle = near ? '#ffe6a4' : '#ffb0a0'; x.font = 'bold 13px system-ui'; x.textAlign = 'center';
          x.fillText(near ? '按住别松' : '跟着它', e.x, e.y - 32); x.textAlign = 'left';
        } else {
          // 真捏住后：吸附跟随，画「稳住」进度环 + 挣扎
          const frac = Math.min(1, st.steadyT / P.pendulumHold);
          ringAt(e.x, e.y, 26, 'rgba(255,224,150,.22)', 4);
          arcAt(e.x, e.y, 26, frac, 'rgba(255,214,110,.95)');
          x.fillStyle = '#ffe6a4'; x.font = 'bold 13px system-ui'; x.textAlign = 'center';
          x.fillText('继续按住', e.x, e.y - 34); x.textAlign = 'left';
          const stg = e._pinchStruggle || 0;
          x.save();
          for (let k = 0; k < 3; k++) {
            if (Math.random() < 0.5 * stg) {
              const a = Math.random() * 6.2832, r = 15 + Math.random() * 9;
              x.fillStyle = 'rgba(255,242,205,.92)';
              x.beginPath(); x.arc(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 1.5, 0, 7); x.fill();
            }
          }
          x.restore();
        }
      } else if (!st.lifted) {
        const frac = Math.min(1, st.t / P.lift);
        ringAt(e.x, e.y, 24, 'rgba(120,230,220,.25)', 4);
        arcAt(e.x, e.y, 24, frac, 'rgba(120,230,220,.95)');
        x.fillStyle = '#bffef6'; x.font = 'bold 13px system-ui'; x.textAlign = 'center';
        x.fillText('捏住', e.x, e.y - 32); x.textAlign = 'left';
      } else {
        // 挣扎碎屑：只做轻微挤出反馈，不显示血量条
        const stg = e._pinchStruggle || 0.5;
        x.save();
        for (let k = 0; k < 3; k++) {
          if (Math.random() < 0.5 * stg) {
            const a = Math.random() * 6.2832, r = 15 + Math.random() * 9;
            x.fillStyle = 'rgba(255,242,205,.92)';
            x.beginPath(); x.arc(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 1.5, 0, 7); x.fill();
          }
        }
        x.restore();
      }
    }
  };

  // ---- 重置 ----
  const _reset = reset;
  reset = function () {
    _reset();
    clearPinch(); presses.clear(); held = false; pending = null; pressT = 0;
    golds.length = 0; goldTimer = 5; bells.length = 0;
  };
})();
