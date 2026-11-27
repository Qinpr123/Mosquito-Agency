// 每章专属规则（策划 §10：每一章的规则只改一件事，但改的是"该用哪种手感"）
//   1 老巷出租屋  基础
//   2 王阿姨家    基础（家具多的感觉靠场景本身表达）
//   3 城中村天台  风大 —— 周期性阵风把蚊群吹散
//   4 夜市大排档  油烟 —— 上半屏油烟遮挡，雾里的蚊子看不清
//   5 河边钓鱼棚  持续繁殖 —— 不按总数结束，撑满时间才算赢
//   6 老宅阁楼    停电 —— 只有工具周围有光，其余一片黑
//   7 酒店房间    蚊少但精 —— 数量减少，速度更快
//   8 你自己家    全蚊种混编（由波次表自然产生）
// 必须最后加载。
(function () {
  // 首版 4 场景：1 老巷卧室(基础) / 2 家庭客厅 / 3 城中村天台(阵风) / 4 河边钓鱼棚
  // 注：客厅开关、河边源点尚未实现，先留空，避免误套旧 8 章的油烟/无尽/停电规则
  const RULE = { 1: null, 2: null, 3: 'wind', 4: null };

  const BASE = {
    houseSpeed: CONFIG.mosquito.houseSpeed,
    flowerSpeed: CONFIG.mosquito.flowerSpeed,
  };

  let rule = null;         // 当前规则
  let elapsed = 0;         // 本局已过时间（不受怒气减速影响，按真实秒计）
  let windAt = 0;          // 下一次阵风开始
  let windDur = 0;         // 阵风剩余
  let windDir = 1;         // 风向：+1 向右 / -1 向左
  let windWarn = 0;        // 起风预告剩余（秒）
  let smokePhase = 0;
  const ENDLESS_SECONDS = 80;

  // ---------- 进入关卡时读取规则 ----------
  const _reset = reset;
  reset = function () {
    const no = window.__currentChapter || 1;
    rule = RULE[no] || null;
    elapsed = 0;
    windAt = 6; windDur = 0; windDir = 1; windWarn = 0;
    smokePhase = 0;

    // 先恢复基础速度，再按规则调整
    CFG.houseSpeed = BASE.houseSpeed;
    CFG.flowerSpeed = BASE.flowerSpeed;

    if (rule === 'precise') {
      // 蚊少但精：数量打六折，速度 +35%
      CONFIG.waves.perWave = Math.max(4, Math.round(CONFIG.waves.perWave * 0.6));
      CONFIG.waves.total = CONFIG.waves.perWave * CONFIG.waves.count;
      CFG.houseSpeed = Math.round(BASE.houseSpeed * 1.35);
      CFG.flowerSpeed = Math.round(BASE.flowerSpeed * 1.35);
    }
    if (rule === 'endless') {
      // 持续繁殖：总数放开，靠时间结束
      CONFIG.waves.total = 9999;
    }

    _reset();
    if (rule === 'endless') say('撑住 ' + ENDLESS_SECONDS + ' 秒，蚊子会一直来');
    else if (rule === 'wind') say('今晚风大，蚊群会被吹散');
    else if (rule === 'smoke') say('油烟大，雾里的蚊子看不清');
    else if (rule === 'dark') say('停电了，只能借手电的光');
    else if (rule === 'precise') say('客人挑剔，蚊子少但很精');
  };

  // ---------- 每帧 ----------
  const _update = update;
  update = function (dt) {
    _update(dt);
    if (!running || paused) return;

    elapsed += dt;

    // 阵风（策划 3.1.2）：只影响飞行中的蚊，按预告方向平滑偏移；不吹落皮蚊、不击杀
    if (rule === 'wind') {
      if (windDur > 0) {
        windDur -= dt;
        for (const e of enemies) {
          if (e.dead) continue;
          if (e.state === 'bite' || e.state === 'warn') continue;   // 落皮/预警中的不吹
          e.x = Math.max(24, Math.min(936, e.x + windDir * 60 * dt));
        }
      } else if (windWarn > 0) {
        windWarn -= dt;
        if (windWarn <= 0) { windDur = 2; say('一阵风把飞行中的蚊子吹偏了'); }
      } else {
        windAt -= dt;
        if (windAt <= 0) {
          windAt = 7 + Math.random() * 3;
          windWarn = 0.8;
          windDir = Math.random() < 0.5 ? -1 : 1;
          say('起风了……');
        }
      }
    }

    // 持续繁殖：撑满时间即胜
    if (rule === 'endless' && elapsed >= ENDLESS_SECONDS) {
      enemies.forEach((e) => { if (!e.dead) { e.dead = true; } });
      enemies = [];
      end(true);
    }
  };

  // ---------- 绘制 ----------
  const _draw = draw;
  draw = function () {
    _draw();

    // 停电：只留工具周围的光圈
    if (rule === 'dark') {
      const g = x.createRadialGradient(hand.x, hand.y, 34, hand.x, hand.y, 160);
      g.addColorStop(0, 'rgba(2,4,10,0)');
      g.addColorStop(0.55, 'rgba(2,4,10,.55)');
      g.addColorStop(1, 'rgba(2,4,10,.93)');
      x.fillStyle = g;
      x.fillRect(0, 0, 960, 540);
      x.fillStyle = '#7f6a4a';
      x.font = '11px system-ui';
      x.textAlign = 'center';
      x.fillText('停电 · 借手电的光', 480, 520);
      x.textAlign = 'left';
    }

    // 油烟：上半屏一层浮雾，雾里的蚊子自然看不清
    if (rule === 'smoke') {
      smokePhase += 0.016;
      const g = x.createLinearGradient(0, 0, 0, 300);
      g.addColorStop(0, 'rgba(150,120,80,.42)');
      g.addColorStop(0.6, 'rgba(150,120,80,.22)');
      g.addColorStop(1, 'rgba(150,120,80,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 960, 300);
      for (let i = 0; i < 3; i++) {
        const cx = 200 + i * 240 + Math.sin(smokePhase * 0.5 + i) * 26;
        const cy = 60 + i * 40 + Math.cos(smokePhase * 0.7 + i) * 12;
        const rg = x.createRadialGradient(cx, cy, 0, cx, cy, 90);
        rg.addColorStop(0, 'rgba(190,160,120,.16)');
        rg.addColorStop(1, 'rgba(190,160,120,0)');
        x.fillStyle = rg;
        x.beginPath(); x.arc(cx, cy, 90, 0, 7); x.fill();
      }
    }

    // 阵风：横向速度线
    if (rule === 'wind' && (windDur > 0 || windWarn > 0)) {
      const gusting = windDur > 0;
      x.save();
      x.globalAlpha = gusting ? Math.min(1, windDur) * 0.5 : (1 - windWarn / 0.8) * 0.26;
      x.strokeStyle = '#cfe3ea';
      x.lineWidth = gusting ? 2 : 1.4;
      x.setLineDash(gusting ? [] : [10, 8]);
      for (let i = 0; i < 9; i++) {
        const y = 70 + i * 45 + Math.sin(i * 2.1) * 12;
        const len = 60 + (i % 3) * 40;
        const base = 40 + (i * 47) % 700;
        const dir = gusting ? windDir : windDir;
        x.beginPath();
        x.moveTo(base, y);
        x.lineTo(base + dir * len, y - 6);
        x.stroke();
      }
      x.setLineDash([]);
      // 风向箭头（起风前 + 刮风中都显示）
      const ax = windDir > 0 ? 900 : 60, ay = 96;
      x.globalAlpha = gusting ? 0.55 : 0.35;
      x.strokeStyle = '#bfe9ff';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(ax, ay); x.lineTo(ax + windDir * 42, ay);
      x.moveTo(ax + windDir * 30, ay - 9); x.lineTo(ax + windDir * 44, ay); x.lineTo(ax + windDir * 30, ay + 9);
      x.stroke();
      x.restore();
    }

    // 持续繁殖 / 风场：顶部提示
    if (rule === 'endless') {
      const left = Math.max(0, Math.ceil(ENDLESS_SECONDS - elapsed));
      x.fillStyle = 'rgba(6,10,18,.72)';
      x.fillRect(420, 8, 120, 22);
      x.fillStyle = '#f2d693';
      x.font = 'bold 13px system-ui';
      x.textAlign = 'center';
      x.fillText('撑住 ' + left + 's', 480, 24);
      x.textAlign = 'left';
    }
  };

  // ---------- 战斗 HUD 最终校正（最后加载，覆盖前面各层） ----------
  // 把睡眠条并入顶栏一行，避免与波次、金币重叠
  const _sr = document.querySelector('#sleeprow');
  const _hdr = document.querySelector('header');
  if (_sr && _hdr && _sr.parentElement !== _hdr) _hdr.insertBefore(_sr, _hdr.querySelector('#hudright'));

  const HIT_R = '30px';                        // 拍键距边
  const HIT_W = '102px';                       // 拍键直径
  const HIT_B = '34px';                        // 拍键距底

  const hudStyle = document.createElement('style');
  hudStyle.textContent = `
  /* 顶栏：单行流式布局，招牌 / 波次 / 睡眠 / 金币 / 暂停 / 设置，互不重叠 */
  main.playing header{display:flex!important;align-items:center;flex-wrap:nowrap!important;gap:clamp(6px,1.1cqw,14px)!important;height:auto!important;min-height:clamp(46px,8cqh,60px);padding:5px clamp(8px,1.6cqw,16px)!important}
  main.playing header > b{flex:0 0 auto}
  main.playing .wavedots{flex:0 0 auto;display:flex;align-items:center;gap:clamp(3px,.5cqw,6px)!important;margin-left:2px}
  main.playing #sleeprow{position:static!important;left:auto!important;top:auto!important;right:auto!important;transform:none!important;
    display:flex!important;align-items:center;gap:6px!important;flex:1 1 clamp(120px,22cqw,260px)!important;min-width:0!important;
    width:auto!important;padding:0!important;background:none!important;border:0!important}
  main.playing #sleeprow .lbl{flex:0 0 auto;font-size:clamp(9px,1.6cqh,12px);letter-spacing:.06em}
  main.playing #sleepbar{flex:1 1 auto!important;min-width:0!important;height:clamp(13px,2.4cqh,18px)!important;border-radius:999px!important;background:#132536!important;box-shadow:inset 0 2px 3px rgba(0,0,0,.6),0 0 0 2px var(--edge),0 0 10px rgba(242,214,147,.35)!important}
  main.playing #sleeprow .lbl{color:#ffe6ab!important;font-family:var(--font-display,inherit)!important}
  main.playing #killcnt{flex:0 0 auto;min-width:auto!important;font-size:clamp(10px,1.7cqh,13px)}
  main.playing #hudright{margin-left:auto!important;flex:0 0 auto}
  main.playing #sideTools{flex:0 0 auto}

  /* 波次胶囊：与睡眠条同一套圆角语言 */
  .wavebar{gap:clamp(4px,.7cqw,7px)!important;align-items:center}
  .wavebar i{width:clamp(9px,1.7cqh,13px)!important;height:clamp(9px,1.7cqh,13px)!important;border-radius:50%!important;background:rgba(255,255,255,.16)!important;border:1.5px solid var(--edge)!important;box-sizing:border-box!important}
  .wavebar i.fill{background:linear-gradient(180deg,#ffe6ab,#e7b555)!important;box-shadow:0 0 7px rgba(242,214,147,.75)!important}
  .wavelabel{margin-left:6px;font-size:clamp(9px,1.6cqh,12px);color:#ffe6ab;font-family:var(--font-display,inherit);white-space:nowrap;text-shadow:0 1px 2px #000}

  /* 服务目标：上移，紧贴顶栏下方，不与标题重叠 */
  main.playing #serviceGoals{top:clamp(60px,11cqh,86px)!important;left:clamp(8px,2cqw,20px)!important;width:clamp(108px,13.5cqw,158px)!important;
    background:rgba(17,29,44,.16)!important;border:1px solid rgba(202,169,107,.7)!important;border-radius:8px!important;padding:5px 8px!important;box-shadow:none!important}

  /* 拍键：可随左右手设置换边（默认右下，lefty 时在右下；非 lefty 在左下） */
  main.playing #hit{left:auto!important;right:${HIT_R}!important;bottom:${HIT_B}!important;width:${HIT_W}!important;height:${HIT_W}!important;font-size:clamp(20px,3.4cqh,30px)!important}
  main:not(.lefty).playing #hit{right:auto!important;left:${HIT_R}!important}

  /* 轻捏：位于拍键正上方并与拍键右对齐（拍键在左时镜像为左对齐） */
  main.playing #pinchBtn{right:${HIT_R}!important;left:auto!important;bottom:calc(${HIT_B} + ${HIT_W} + 10px)!important;
    width:82px!important;height:82px!important}
  main:not(.lefty).playing #pinchBtn{left:${HIT_R}!important;right:auto!important}

  /* 道具槽：只有一个，紧贴拍键内侧（拍键右→槽在其左；拍键左→槽在其右） */
  main.playing #slots{position:absolute!important;top:auto!important;bottom:${HIT_B}!important;
    left:auto!important;right:calc(${HIT_R} + ${HIT_W} + clamp(8px,1.6cqw,14px))!important;transform:none!important;
    flex-direction:row!important;align-items:flex-end!important;gap:0!important;width:auto!important;pointer-events:auto!important}
  main:not(.lefty).playing #slots{right:auto!important;left:calc(${HIT_R} + ${HIT_W} + clamp(8px,1.6cqw,14px))!important}
  main.playing #slots .slotbtn{min-width:clamp(52px,8.4cqh,70px)!important;height:clamp(52px,8.4cqh,70px)!important;overflow:hidden}
  /* 道具槽以图像为中心放大，底部少量文字（名字 + 作用特性），不显示价格 */
  main.playing #slots .slotbtn img{width:clamp(26px,4.8cqh,40px)!important;height:clamp(26px,4.8cqh,40px)!important;transform:translate(-50%,-60%)!important}
  main.playing #slots .slotbtn span{position:absolute;left:2px;right:2px;bottom:clamp(13px,2.4cqh,18px);text-align:center;
    font-size:clamp(8px,1.3cqh,10px)!important;color:#ffe6ab!important;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  main.playing #slots .slotbtn em{position:absolute;left:2px;right:2px;bottom:clamp(3px,.8cqh,6px);text-align:center;
    font-style:normal;font-size:clamp(7px,1.1cqh,9px)!important;color:#cfe0ee!important;line-height:1}
  `;
  document.head.append(hudStyle);
})();
