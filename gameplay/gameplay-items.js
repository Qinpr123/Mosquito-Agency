// 道具槽系统（策划 6.2）：
//   波间商店购买后放进有限槽位 → 局内小图标常驻，购买后可直接使用（不再二次扣币）
//   放置类（诱蚊灯）：点击后游戏减速，半透明预览跟着工具走，再点一次确认放下
//   即时类（热牛奶）：点击立刻生效
// 必须最后加载：它要包最外层的 update / attack / draw。
(function () {
  const S = CONFIG.slots;
  const ICON = (svg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#e9c98a' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'>" + svg + "</svg>");
  const ITEMS = {
    lamp: {
      name: '诱蚊灯', kind: 'place',
      cost: CONFIG.items.lamp.cost,
      desc: '强光把附近蚊子聚成一团',
      icon: 'assets/art/props/lamp/lamp.webp',
    },
    milk: {
      name: '热牛奶', kind: 'instant',
      cost: CONFIG.items.milk.cost,
      desc: '客户安神，睡眠 +' + CONFIG.items.milk.sleepGain,
      icon: 'assets/art/props/item/item_milk.webp',
    },
    // —— 策划 6.2 道具表补齐 ——
    spray: {
      name: '花露水', kind: 'place',
      cost: 12,
      desc: '毒雾，范围内蚊子持续掉血',
      icon: 'assets/art/props/item/item_spray.webp',
    },
    net: {
      name: '蚊帐结界', kind: 'place',
      cost: 14,
      desc: '放一个结界圈，圈内蚊子进不来（持续 10s）',
      icon: 'assets/art/props/item/item_net.webp',
    },
    freeze: {
      name: '时间冻结', kind: 'instant',
      cost: 16,
      desc: '全场蚊子定住 4 秒',
      icon: 'assets/art/props/item/item_freeze.webp',
    },
    coil: {
      name: '蚊香', kind: 'instant',
      cost: 10,
      desc: '驱散身边蚊子 5 秒',
      icon: 'assets/art/props/item/item_coil.webp',
    },
    board: {
      name: '粘虫板', kind: 'place',
      cost: 9,
      desc: '放下后附近蚊子被粘住',
      icon: 'assets/art/props/item/item_board.webp',
    },
  };

  // 道具槽里显示的简短特性（不显示价格）
  const EFF = {
    lamp: '10s·聚蚊', milk: '安神睡眠+' + CONFIG.items.milk.sleepGain,
    spray: '8s·毒雾', net: '6s·护体', freeze: '4s·定蚊', coil: '5s·驱散', board: '10s·粘蚊',
  };

  // 局内效果状态
  let netUntil = 0;      // 蚊帐结界
  let freezeUntil = 0;   // 时间冻结
  let coilUntil = 0;     // 蚊香
  let mist = [];         // 花露水毒雾 {x,y,life,r}
  let boards = [];       // 粘虫板 {x,y,life,r}
  let nets = [];         // 蚊帐结界圈 {x,y,life,r}：圈挡蚊子

  let chosen = [];                  // 最开始没有道具，波间商店再购买
  let slotCap = 1;                  // 最开始只有 1 个槽位
  let firstShopFree = true;         // 每局第一次补给商店：首单免费送一件
  let placing = null;
  // 顺序固定：手掌、报纸、电蚊拍、蒲扇、平底锅。mode 对应局内 tool 行为。
  // range/speed: 0~5 段；gold: 单杀收益；risk: 误伤风险；tag: 附加说明
  const TOOLS = [
    { id: 'hand', name: '手掌', file: 'hand.webp', mode: 0, cost: 0, coinMul: 1.0, diff: '易', reward: '基础手感', range: 2, speed: 3, gold: 5, risk: '低', tag: '' },
    { id: 'newspaper', name: '报纸卷', file: 'newspaper.webp', mode: 0, cost: 40, coinMul: 1.15, diff: '易', reward: '攻速略快', range: 2, speed: 4, gold: 8, risk: '低', tag: '' },
    { id: 'racket', name: '电蚊拍', file: 'racket.webp', mode: 1, cost: 80, coinMul: 1.25, diff: '中', reward: '范围大', range: 4, speed: 3, gold: 12, risk: '中', tag: '撞伤2' },
    { id: 'fan', name: '蒲扇', file: 'fan.webp', mode: 0, cost: 120, coinMul: 1.3, diff: '中', reward: '范围大', range: 4, speed: 2, gold: 6, risk: '高', tag: '附带击退' },
    { id: 'pan', name: '平底锅', file: 'pan.webp', mode: 0, cost: 160, coinMul: 1.5, diff: '难', reward: '投掷', range: 3, speed: 1, gold: 20, risk: '极高', tag: '最强' },
  ];
  const TLOCK_KEY = 'mosq.tools';
  let toolUnlocked = { hand: true };
  try { Object.assign(toolUnlocked, JSON.parse(localStorage.getItem(TLOCK_KEY) || '{}')); } catch (e) {}
  toolUnlocked.hand = true;
  const saveToolUnlock = () => { try { localStorage.setItem(TLOCK_KEY, JSON.stringify(toolUnlocked)); } catch (e) {} };
  const fundRead = () => { try { return parseInt(localStorage.getItem('mosq.coins') || '0', 10) || 0; } catch (e) { return 0; } };
  const fundWrite = (v) => { try { localStorage.setItem('mosq.coins', String(Math.max(0, v))); } catch (e) {} };
  const repRead = () => { try { return parseInt(localStorage.getItem('mosq.rep') || '0', 10) || 0; } catch (e) { return 0; } };

  let toolIndex = TOOLS.findIndex((t) => t.id === (localStorage.getItem('mosq.toolId') || 'hand'));
  if (toolIndex < 0) toolIndex = 0;
  if (!toolUnlocked[TOOLS[toolIndex].id]) toolIndex = 0;
  window.__weaponImages = TOOLS.map((t) => {
    const im = new Image();
    im.src = 'assets/art/ui/combat/' + t.file;
    return im;
  });
  function syncWeaponGlobal() {
    window.__weaponIndex = toolIndex;
    window.__coinMul = TOOLS[toolIndex].coinMul;
  }
  syncWeaponGlobal();

  function starRow5(n) {
    let h = '';
    for (let i = 0; i < 5; i++) {
      h += '<img class="' + (i < n ? 'on' : 'off') + '" src="assets/art/ui/star/star_' + (i < n ? 'on' : 'off') + '.webp" alt="">';
    }
    return h;
  }

  // 首页「工具升级」：花资金解锁工具
  function openToolUpgrade() {
    let wrap = document.getElementById('toolUpModal');
    if (wrap) wrap.remove();
    wrap = document.createElement('div');
    wrap.id = 'toolUpModal';
    const render = () => {
      const fund = fundRead();
      wrap.innerHTML =
        '<div class="tu-box"><div class="tu-head"><b>工具升级</b>' +
          '<span class="tu-fund">资金 ' + fund + '</span>' +
          '<button class="tu-close">关闭</button></div><div class="tu-list">' +
          TOOLS.map((t, i) => {
            const lock = !toolUnlocked[t.id];
            return '<div class="tu-row"><img src="assets/art/ui/combat/prep/' + t.file + '" alt="">' +
              '<div class="tu-n"><b>' + t.name + '</b><em>' + t.diff + ' · ' + t.reward + '</em></div>' +
              (lock
                ? '<button class="tu-buy" data-buy="' + i + '"' + (fund >= t.cost ? '' : ' disabled') + '>解锁 ' + t.cost + '</button>'
                : '<span class="tu-ok">已解锁</span>') +
              '</div>';
          }).join('') + '</div></div>';
      wrap.querySelector('.tu-close').onclick = () => wrap.remove();
      wrap.querySelectorAll('.tu-buy').forEach((b) => {
        b.onclick = () => {
          const i = Number(b.dataset.buy), t = TOOLS[i];
          if (fundRead() < t.cost) return;
          fundWrite(fundRead() - t.cost);
          toolUnlocked[t.id] = true; saveToolUnlock();
          try { sfx('coin', { vol: 0.7 }); } catch (e) {}
          render();
          if (window.__refreshHome) window.__refreshHome();
        };
      });
    };
    render();
    (document.querySelector('main') || document.body).appendChild(wrap);
  }
  window.__openToolUpgrade = openToolUpgrade;

  // ---------------- 出诊准备界面 ----------------
  const overlay = document.querySelector('#overlay');

  function cardHtml(id) {
    const it = ITEMS[id];
    const icon = it.icon
      ? '<img src="' + it.icon + '" alt="" onerror="this.replaceWith(document.createTextNode(\'' + (it.emoji || '•') + '\'))">'
      : '<span class="emo">' + it.emoji + '</span>';
    return '<button class="itemcard" data-id="' + id + '">' + icon +
      '<b>' + it.name + '</b><em>' + it.cost + ' 币</em><small>' + it.desc + '</small></button>';
  }

  // 每个场景按操作难度与客人喜好，给各工具的收益加成（顺序同 TOOLS：手掌、报纸、电蚊拍、蒲扇、平底锅）
  // 操作由难到易：蒲扇 > 手掌 > 报纸 > 电蚊拍 > 平底锅。越难操作收益加成越高。
  // 顺序同 TOOLS：手掌、报纸、电蚊拍、蒲扇、平底锅
  // 手掌为基准（基础收益）；比它好操作的（报纸/电蚊拍/平底锅）收益为负，比它难操作的（蒲扇）为正。
  // 顺序同 TOOLS：手掌、报纸、电蚊拍、蒲扇、平底锅
  const SCENE_BONUS = {
    1: [0, -10, -20, 50, -30],
    2: [0, -8, -24, 46, -34],
    3: [0, -12, -18, 55, -28],
    4: [0, -10, -22, 48, -32],
  };
  function toolBonus(sc, i) {
    const tbl = SCENE_BONUS[(sc && sc.no) || 1];
    if (tbl && tbl[i] != null) return tbl[i];
    return Math.round((TOOLS[i].coinMul - 1) * 100);
  }

  function showPrep() {
    placing = null;
    window.__prepOpen = true;
    overlay.classList.remove('home-mode');
    document.querySelector('main').classList.remove('home-mode');
    overlay.style.display = 'grid';
    const sc = window.__prepScene || null;
    const bgImg = sc ? ((sc.finalBg) ? sc.finalBg : sc.thumb) : 'assets/art/ui/home/office_skyline.webp';
    const mechImg = sc ? (sc.mech.img || (sc.no === 1 ? 'assets/art/ui/home/mech_skin.webp' : '')) : '';
    const avatar = sc ? (sc.cust || mechImg) : '';
    const traitList = sc ? [
      '😴  睡眠浅 · 易惊醒',
      '🔄  ' + (sc.mech.label || '露肤判定'),
      '⚠  ' + (sc.rule || '靠近小心误伤'),
    ] : [];
    const reqRules = (window.__SERVICE_GOALS || []).map((g) => g.text);
    if (!reqRules.length) reqRules.push('顺利守夜 · 睡眠值 > 0', '击杀 25 只以上', '剩余睡眠值 ≥ 70', '误伤不超过 1 次', '零伤害 · 90 秒内清场');
    // 第一部分右：服务要求五条（每行行首一个星）
    const reqLines = '<div class="pp-reqs">' +
      reqRules.map((r) => '<div class="pp-req"><img class="pp-reqstar" src="assets/art/ui/star/star_off.webp" alt="">' +
        '<span class="pp-ruletext">' + r + '</span></div>').join('') + '</div>';
    // 第二部分：本场出场蚊种（图案 + 小字），固定含炸弹蚊
    const species = [
      { img: 'assets/art/mosquitoes/house/house_big.webp', name: '家蚊' },
      { img: 'assets/art/mosquitoes/flower/flower_big.webp', name: '花蚊' },
      { img: 'assets/art/mosquitoes/armor/armor_big.webp', name: '装甲蚊' },
      { img: 'assets/art/mosquitoes/bomb/bomb_big.webp', name: '炸弹蚊' },
    ];
    // 第三部分：基本收益 / 声望（随所选工具在括号里写增加值，排成一排）
    const curBonus = toolBonus(sc, toolIndex);
    const baseFund = 40, baseRep = 15;
    const dFund = Math.round(baseFund * curBonus / 100);
    const dRep = Math.round(baseRep * curBonus / 100);
    const payItem = (icon, label, base, d) =>
      '<div class="pp-pay"><img class="pp-pay-ic" src="' + icon + '" alt="">' +
        '<span>' + label + '</span><b>' + base + '</b><em>(' + (d >= 0 ? '+' : '') + d + ')</em></div>';
    const sec1 = '<div class="psec psec1">' +
        '<div class="pp-cardcol"><div class="psec-sub">委托人介绍</div>' +
          '<div class="pp-cardimg"><img src="assets/art/ui/prep/cust_card.webp" alt="客户"></div>' +
        '</div>' +
        '<div class="pp-rcol">' +
          '<div class="pp-reqcol"><div class="psec-sub">服务要求</div>' + reqLines + '</div>' +
          '<div class="pp-speciesblock"><div class="psec-title">本次出场蚊种</div><div class="pp-species">' +
            species.map((s) => '<div class="pp-spec"><img src="' + s.img + '" alt=""><span>' + s.name + '</span></div>').join('') +
          '</div></div>' +
        '</div>' +
      '</div>';
    const sec2 = '';
    // 底部独立板块：大标题「收益」+ 资金/声望图标
    const payoff = '<div class="pp-payoff">' +
        '<div class="pp-pay-title">收 益</div>' +
        '<div class="pp-pay-row">' +
          payItem('assets/art/ui/home/icon_fund.webp', '资金', baseFund, dFund) +
          payItem('assets/art/ui/home/icon_rep.webp', '声望', baseRep, dRep) +
        '</div>' +
      '</div>';
    const leftPanel = '<div class="pp-left pp-panel pp-info">' +
        '<div class="pp-banner"><img src="assets/art/ui/prep/titlebar.webp" alt=""><span>委托情报</span></div>' +
        '<div class="pp-pbody">' + sec1 + sec2 + '</div>' + payoff +
      '</div>';
    const toolsHtml = TOOLS.map((t, i) => {
      const on = i === toolIndex, lock = !toolUnlocked[t.id];
      const bonus = toolBonus(sc, i);
      const bonusText = bonus > 0 ? '收益 +' + bonus + '%' : (bonus < 0 ? '收益 ' + bonus + '%' : '基础收益');
      return '<button class="pp-tool' + (on ? ' on' : '') + (lock ? ' lock' : '') + '" data-tool="' + i + '"' + (lock ? ' disabled' : '') + '>' +
        '<div class="pp-imgwrap"><img src="assets/art/ui/combat/prep/' + t.file + '" alt="">' + (lock ? '<span class="lock-icon">🔒</span>' : '') + '</div>' +
        '<div class="pp-tinfo"><b class="tname">' + t.name + '</b>' +
          '<span class="tgain">' + bonusText + '</span>' +
        '</div>' +
      '</button>';

    }).join('');
    overlay.innerHTML =
      '<section class="prep2" style="--prep-bg:url(\'' + bgImg + '\')">' +
        '<div class="prep2-mask"></div>' +
        '<div class="prep2-inner">' +
          '<div class="prep2-top">' +
            '<img class="prep2-banner" src="assets/art/ui/logo/logo.webp" alt="灭蚊事务所">' +
            '<div class="prep2-chapter">' + (sc ? '第 ' + sc.no + ' 章 · ' + sc.name : '工具选择') + '</div>' +
            '<div class="prep2-topright">' +
              '<span class="pres"><img src="assets/art/ui/home/icon_fund.webp" alt=""><em>' + fundRead() + '</em></span>' +
              '<span class="pres"><img src="assets/art/ui/home/icon_rep.webp" alt=""><em>' + repRead() + '</em></span>' +
              '<img class="prep2-gear" src="assets/art/ui/home/btn_gear.webp" alt="设置">' +
            '</div>' +
          '</div>' +
          '<div class="prep2-cols">' +
            leftPanel +
            '<div class="pp-right pp-panel pp-toolspanel"><div class="pp-ptitle">工具选择</div>' +
              '<div class="pp-pbody"><div class="pp-tools">' + toolsHtml + '</div></div>' +
            '</div>' +
          '</div>' +
          '<div class="prep2-actions">' +
            '<button id="prepBack" class="pp-back">回事务所</button>' +
            '<button id="go" class="pp-go">开始守夜</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    overlay.querySelector('.prep2-gear').onclick = () => window.__showSettings && window.__showSettings();

    overlay.querySelectorAll('.pp-tool').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.tool);
        if (!toolUnlocked[TOOLS[i].id]) { say('该工具尚未解锁，去首页「工具升级」解锁'); return; }
        toolIndex = i;
        try { localStorage.setItem('mosq.toolId', TOOLS[i].id); } catch (e) {}
        syncWeaponGlobal();
        showPrep();
      };
    });
    overlay.querySelector('#prepBack').onclick = () => { window.__prepOpen = false; if (window.__showHome) window.__showHome(); };
    overlay.querySelector('#go').onclick = () => {
      window.__prepOpen = false;
      tool = TOOLS[toolIndex].mode;
      const toolBtn = document.querySelector('#tool');
      if (toolBtn) toolBtn.dataset.tool = String(tool);
      try {
        sound = true;
        const sw = document.querySelector('#soundToggle') || document.querySelector('#sound');
        if (sw) sw.textContent = '声音：开';
        sfxUnlock();
      } catch (e) {}
      reset();
      const prepStart = document.createElement('div');
      prepStart.className = 'prep-start-overlay';
      overlay.replaceChildren(prepStart);
      overlay.style.display = 'none';   // 清掉工具选择页，避免 :has(.prep2) 一直隐藏战斗 UI
      tool = TOOLS[toolIndex].mode;
      document.querySelector('#hit').style.setProperty('--weapon-icon', 'url(assets/art/ui/combat/prep/' + TOOLS[toolIndex].file + ')');
    };
  }

  // ---------------- 局内槽位 HUD ----------------
  const nav = document.querySelector('nav');
  const slotsEl = document.createElement('div');
  slotsEl.id = 'slots';
  nav.insertBefore(slotsEl, nav.querySelector('#lure'));
  const lureBtn = nav.querySelector('#lure');
  if (lureBtn) lureBtn.style.display = 'none';

  function renderSlots() {
    const filled = chosen.map((id) => {
      const it = ITEMS[id];
      const icon = it.icon
        ? '<img src="' + it.icon + '" alt="" onerror="this.remove()">'
        : '<span class="i">' + it.emoji + '</span>';
      return '<button class="slotbtn" data-id="' + id + '" title="' + it.name + ' · ' + (EFF[id] || it.desc) + '">' + icon +
        '<span>' + it.name + '</span><em>' + (EFF[id] || '') + '</em></button>';
    });
    const empty = [];
    for (let i = chosen.length; i < slotCap; i++) empty.push('<div class="slotbtn empty" aria-label="空道具槽"></div>');
    slotsEl.innerHTML = filled.join('') + empty.join('');
    slotsEl.querySelectorAll('.slotbtn[data-id]').forEach((b) => {
      b.onclick = () => useItem(b.dataset.id);
    });
    updateSlots();
  }

  function updateSlots() {
    slotsEl.querySelectorAll('.slotbtn[data-id]').forEach((b) => {
      const active = placing === b.dataset.id;
      b.classList.remove('off');
      b.classList.toggle('placing', active);
      b.disabled = !running;
    });
  }

  function useItem(id) {
    if (!running || paused) return;
    const it = ITEMS[id];
    if (placing === id) { placing = null; say('已取消放置'); updateSlots(); return; }  // 再点一次 = 取消
    if (placing) return;                       // 正在放别的

    if (it.kind === 'place') {
      placing = id;
      say('移动工具选位置，点「拍」放下，再点道具可取消');
      updateSlots();
      return;
    }
    // 即时类（购买时已付费，直接生效）
    if (id === 'milk') {
      sleep = Math.min(CONFIG.sleep, sleep + CONFIG.items.milk.sleepGain);
      say('喝了热牛奶，客户睡得更沉了（睡眠 +' + CONFIG.items.milk.sleepGain + '）');
    } else if (id === 'net') {
      netUntil = t + 6; window.__netUntil = netUntil;
      say('蚊帐结界撑起来了，6 秒内客户安全');
    } else if (id === 'freeze') {
      freezeUntil = t + 4; window.__freezeUntil = freezeUntil;
      say('时间冻结！蚊子定住 4 秒（你仍可自由移动）');
    } else if (id === 'coil') {
      coilUntil = t + 5; window.__coilUntil = coilUntil;
      for (const e of enemies) {
        if (!e.dead) {
          const ang = Math.atan2(e.y - hand.y, e.x - hand.x) || 0;
          e.state = 'evade'; e.clock = 0;
          e.evadeX = Math.max(24, Math.min(936, hand.x + Math.cos(ang) * 220));
          e.evadeY = Math.max(88, Math.min(480, hand.y + Math.sin(ang) * 220));
        }
      }
      // 可见的驱蚊烟圈
      for (let i = 0; i < 3; i++) fx.push({ x: hand.x, y: hand.y, vx: 0, vy: 0, life: 0.6 + i * 0.12, maxLife: 0.6 + i * 0.12, ring: true });
      say('蚊香点燃，蚊子被熏跑了');
    }
    chosen = chosen.filter((x) => x !== id);   // 用掉后腾出槽位
    renderSlots();
  }

  function confirmPlacement() {
    if (!placing) return false;
    if (placing === 'lamp') {
      lamp = { x: hand.x, y: hand.y, life: CONFIG.items.lamp.life };
      say('诱蚊灯放好了，蚊子会被聚过去');
    } else if (placing === 'spray') {
      mist.push({ x: hand.x, y: hand.y, life: 8, r: 90 });
      say('花露水喷出一片毒雾，雾里蚊子会掉血');
    } else if (placing === 'board') {
      boards.push({ x: hand.x, y: hand.y, life: 10, r: 70 });
      say('粘虫板放好了，靠近的蚊子会被粘住');
    } else if (placing === 'net') {
      nets.push({ x: hand.x, y: hand.y, life: 10, r: 110 });
      say('蚊帐结界撑开了，圈外的蚊子进不来');
    }
    chosen = chosen.filter((x) => x !== placing);   // 放下后腾出槽位
    placing = null;
    renderSlots();
    return true;
  }

  // ---------------- 波间商店 ----------------
  // 波次清空后：无蚊子状态下出现「进入商店」按钮，外圈一圈随时间收短的倒计时线；
  // 倒计时内点击进入商店，从随机 3 件商品里选购（不同标价），槽位满则装不下。
  const mainEl2 = document.querySelector('main');
  const shopBtn = document.createElement('button');
  shopBtn.id = 'shopBtn';
  shopBtn.style.display = 'none';
  shopBtn.innerHTML = '<svg class="ring"><rect class="track"></rect><rect class="bar"></rect></svg><span class="lab">进入商店</span>';
  mainEl2.appendChild(shopBtn);

  const waveShop = document.createElement('div');
  waveShop.id = 'waveShop';
  waveShop.innerHTML = '<div class="ws-card"><div class="ws-head"><b>补给商店</b><span class="ws-fund">资金 <em>0</em></span></div>' +
    '<div class="ws-hint">首单免费送一件 · 当前 1 个道具槽，需用掉才能再装</div>' +
    '<div class="ws-grid"></div><button class="ws-go">出发 →</button></div>';
  mainEl2.appendChild(waveShop);

  let shopRAF = null, shopEndAt = 0, shopDuration = 8000, shopDoneCb = null;
  window.__slotCap = slotCap;

  function finishShopPhase() {
    if (shopRAF) { cancelAnimationFrame(shopRAF); shopRAF = null; }
    shopBtn.style.display = 'none';
    waveShop.classList.remove('open');
    const cb = shopDoneCb; shopDoneCb = null;
    if (cb) cb();
  }

  // 中途回事务所：关掉商店并清空倒计时，不触发下一波回调
  window.__closeWaveShop = function () {
    if (shopRAF) { cancelAnimationFrame(shopRAF); shopRAF = null; }
    shopBtn.style.display = 'none';
    waveShop.classList.remove('open');
    shopDoneCb = null;
  };

  function openWaveShop() {
    // 进入商店后不再倒计时：停表、隐藏倒计时按钮
    if (shopRAF) { cancelAnimationFrame(shopRAF); shopRAF = null; }
    shopBtn.style.display = 'none';
    // 随机 3 件商品
    const all = Object.keys(ITEMS);
    const picks = [];
    while (picks.length < 3 && picks.length < all.length) {
      const id = all[Math.floor(Math.random() * all.length)];
      if (!picks.includes(id)) picks.push(id);
    }
    const grid = waveShop.querySelector('.ws-grid');
    const fundEl = waveShop.querySelector('.ws-fund em');
    const renderShop = () => {
      fundEl.textContent = coins;
      const free = firstShopFree && chosen.length < slotCap;
      grid.innerHTML = picks.map((id) => {
        const it = ITEMS[id];
        const full = chosen.length >= slotCap;
        const canBuy = (free || coins >= it.cost) && !full;
        const owned = chosen.filter((x) => x === id).length;
        return '<button class="ws-item' + (canBuy ? '' : ' off') + '" data-id="' + id + '"' + (canBuy ? '' : ' disabled') + '>' +
          '<img src="' + (it.icon || '') + '" alt=""><b>' + it.name + '</b>' +
          '<span class="ws-desc">' + (it.desc || EFF[id] || '') + '</span>' +
          '<em>' + (free ? '免费' : '◉ ' + it.cost) + '</em>' + (owned ? '<small>已购 ' + owned + '</small>' : '') + '</button>';
      }).join('');
      grid.querySelectorAll('.ws-item').forEach((b) => {
        b.onclick = () => {
          const it = ITEMS[b.dataset.id];
          if (chosen.length >= slotCap) { say('槽位已满，用掉道具才能再装'); return; }
          const isFree = firstShopFree;
          if (!isFree && coins < it.cost) { say('硬币不够'); return; }
          if (isFree) { firstShopFree = false; say('首单免费，送你一件：' + it.name); }
          else { coins -= it.cost; }
          chosen.push(b.dataset.id); renderSlots(); renderShop();
        };
      });
    };
    renderShop();
    waveShop.classList.add('open');
  }

  waveShop.querySelector('.ws-go').onclick = () => finishShopPhase();

  // 倒计时环：贴合药丸按钮本身的轮廓（圆角矩形描边），等粗、匀速收短
  function layoutRing() {
    const svg = shopBtn.querySelector('.ring');
    const w = shopBtn.offsetWidth, h = shopBtn.offsetHeight;
    const pad = 6;
    const W = w + pad * 2, H = h + pad * 2;
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.style.left = (-pad) + 'px'; svg.style.top = (-pad) + 'px';
    const rx = Math.max(4, (H - pad * 2) / 2);
    const x1 = pad, y1 = pad, rw = W - pad * 2, rh = H - pad * 2;
    svg.querySelectorAll('.track,.bar').forEach((el) => {
      el.setAttribute('x', x1); el.setAttribute('y', y1);
      el.setAttribute('width', rw); el.setAttribute('height', rh);
      el.setAttribute('rx', rx); el.setAttribute('ry', rx);
    });
    const P = 2 * (rw - 2 * rx) + 2 * (rh - 2 * rx) + 2 * Math.PI * rx;
    return { bar: svg.querySelector('.bar'), P };
  }

  // 对外：进入商店倒计时阶段（道具槽固定只有 1 个）
  // 不再叠加外圈倒计时线，只用按钮上的秒数文字显示剩余时间
  window.__enterShopPhase = function (seconds, onDone) {
    slotCap = 1;
    window.__slotCap = slotCap;
    shopDoneCb = onDone || null;
    shopDuration = Math.max(1, seconds || 8) * 1000;
    shopBtn.style.display = 'flex';
    waveShop.classList.remove('open');
    const ring = shopBtn.querySelector('.ring');
    if (ring) ring.style.display = 'none';
    const lab = shopBtn.querySelector('.lab');
    if (shopRAF) cancelAnimationFrame(shopRAF);
    shopRAF = requestAnimationFrame(() => {
      shopEndAt = performance.now() + shopDuration;
      let lastNow = performance.now();
      const tick = () => {
        const now = performance.now();
        const dtms = now - lastNow; lastNow = now;
        if (paused) shopEndAt += dtms;              // 暂停时冻结倒计时
        const left = Math.max(0, shopEndAt - now);
        lab.textContent = '进入商店 ' + Math.ceil(left / 1000) + 's';
        if (left <= 0) { finishShopPhase(); return; }
        shopRAF = requestAnimationFrame(tick);
      };
      shopRAF = requestAnimationFrame(tick);
    });
  };
  shopBtn.onclick = () => openWaveShop();

  // ---------------- 接管 update / attack / draw ----------------
  const _itemUpdateBase = update;
  update = function (dt) {
    // 时间冻结只作用于蚊子（在 iteration 里按 window.__freezeUntil 跳过蚊群逻辑），
    // 玩家移速不受影响，所以这里不再缩放 dt。
    window.__freezeUntil = freezeUntil;
    window.__netUntil = netUntil;
    // 放置模式：轻微减速，给玩家从容选位置
    _itemUpdateBase(placing ? dt * S.placeSpeed : dt);
    if (running && !paused) {
      updateSlots();

      // 蚊帐结界：护住客户，暂停被咬与误伤
      const netted = t < netUntil;

      // 花露水毒雾：范围内蚊子持续掉血
      for (const m of mist) {
        m.life -= dt;
        for (const e of enemies) {
          if (!e.dead && Math.hypot(e.x - m.x, e.y - m.y) < m.r) {
            e.hp -= dt * 1.6;
            if (e.hp <= 0) die(e);
          }
        }
      }
      mist = mist.filter((m) => m.life > 0);

      // 粘虫板：靠近的蚊子被粘住（定在原地）
      for (const b of boards) {
        b.life -= dt;
        for (const e of enemies) {
          if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < b.r) {
            e._stuck = 0.6;
          }
        }
      }
      boards = boards.filter((b) => b.life > 0);

      // 蚊帐结界：到期消失，圈信息交给 iteration 挡蚊子
      for (const n of nets) n.life -= dt;
      nets = nets.filter((n) => n.life > 0);
      window.__nets = nets;

      // 结界期间抵消误伤：把刚扣的睡眠补回来
      if (netted && window.__netGuard !== false) {
        window.__netGuard = true;
      } else if (!netted) {
        window.__netGuard = false;
      }
    }
  };

  const _itemAttackBase = attack;
  attack = function () {
    if (placing) { confirmPlacement(); return; }   // 放置模式下「拍」= 确认放下
    const netted = t < (window.__netUntil || 0);
    const w0 = wrong;
    _itemAttackBase();
    if (netted && wrong > w0) wrong = w0;          // 结界期间不计误伤
  };

  const _itemDrawBase = draw;
  draw = function () {
    _itemDrawBase();
    // 蚊帐结界圈
    for (const n of nets) {
      x.save();
      x.globalAlpha = Math.min(1, n.life / 1.2) * 0.85;
      x.strokeStyle = '#9fe0ff'; x.lineWidth = 3;
      x.setLineDash([10, 8]);
      x.beginPath(); x.arc(n.x, n.y, n.r, 0, Math.PI * 2); x.stroke();
      x.setLineDash([]);
      x.globalAlpha *= 0.12; x.fillStyle = '#bfeeff';
      x.beginPath(); x.arc(n.x, n.y, n.r, 0, Math.PI * 2); x.fill();
      x.restore();
    }

    // 花露水毒雾
    for (const m of mist) {
      const a = Math.min(1, m.life / 1.2) * 0.5;
      x.save();
      const g = x.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, 'rgba(150,220,150,' + (a * 0.75) + ')');
      g.addColorStop(0.7, 'rgba(120,200,140,' + (a * 0.35) + ')');
      g.addColorStop(1, 'rgba(120,200,140,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(m.x, m.y, m.r, 0, 7); x.fill();
      x.restore();
    }

    // 粘虫板
    for (const b of boards) {
      x.save();
      x.globalAlpha = Math.min(1, b.life / 1.5) * 0.9;
      x.fillStyle = 'rgba(230,200,120,.55)';
      x.strokeStyle = '#8a6b32'; x.lineWidth = 3;
      x.beginPath(); x.roundRect ? x.roundRect(b.x - 34, b.y - 24, 68, 48, 6) : x.rect(b.x - 34, b.y - 24, 68, 48);
      x.fill(); x.stroke();
      x.strokeStyle = 'rgba(138,107,50,.6)'; x.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        x.beginPath(); x.moveTo(b.x - 30, b.y - 16 + i * 16); x.lineTo(b.x + 30, b.y - 16 + i * 16); x.stroke();
      }
      x.restore();
    }

    // 蚊帐结界：客户周围一圈淡蓝罩子
    if (t < netUntil) {
      x.save();
      const pulse = 0.5 + 0.5 * Math.sin(visualTime * 5);
      x.strokeStyle = 'rgba(170,225,255,' + (0.45 + pulse * 0.35) + ')';
      x.lineWidth = 3;
      x.setLineDash([10, 7]);
      x.beginPath(); x.arc(skin.x - 40, skin.y + 40, 190, 0, 7); x.stroke();
      x.setLineDash([]);
      x.restore();
    }

    // 时间冻结：四周结霜
    if (t < freezeUntil) {
      x.save();
      const g = x.createRadialGradient(480, 270, 120, 480, 270, 620);
      g.addColorStop(0, 'rgba(170,225,255,0)');
      g.addColorStop(1, 'rgba(170,225,255,.22)');
      x.fillStyle = g;
      x.fillRect(0, 0, 960, 540);
      x.restore();
    }

    if (placing) {
      // 半透明预览圈：跟着工具走，告诉玩家灯会放在哪
      const px = hand.x, py = hand.y;
      const R = 105;   // 与 polish.js 里诱蚊灯光圈半径一致
      x.save();
      x.globalAlpha = 0.55;
      const g = x.createRadialGradient(px, py, 0, px, py, R);
      g.addColorStop(0, 'rgba(255,225,140,.55)');
      g.addColorStop(1, 'rgba(255,225,140,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, R, 0, 7); x.fill();
      x.globalAlpha = 1;
      x.strokeStyle = '#ffe9a8';
      x.lineWidth = 2;
      x.setLineDash([6, 5]);
      x.beginPath(); x.arc(px, py, R, 0, 7); x.stroke();
      x.setLineDash([]);
      x.fillStyle = '#ffe9a8';
      x.font = 'bold 13px system-ui';
      x.textAlign = 'center';
      x.fillText('点「拍」放下', px, py - R - 8);
      x.textAlign = 'left';
      x.restore();
    }
  };

  // 重开时清掉放置状态
  const _itemResetBase = reset;
  reset = function () {
    placing = null;
    netUntil = 0; freezeUntil = 0; coilUntil = 0;
    mist = []; boards = []; nets = [];
    window.__nets = nets; window.__coilUntil = 0;
    chosen = [];          // 开局不带道具
    slotCap = 1;          // 开局 1 个槽位
    firstShopFree = true; // 每局首次商店首单免费
    window.__slotCap = slotCap;
    window.__coinsBanked = false;
    window.__netUntil = 0; window.__freezeUntil = 0;
    _itemResetBase();
    renderSlots();
  };

  // 一局结束后，回到出诊准备，让玩家能换道具再出发
  const _itemEndBase = end;
  end = function (win) {
    _itemEndBase(win);
    // 局内金币不实时累计，一局结束时一次性折算成资金
    if (!window.__coinsBanked) {
      window.__coinsBanked = true;
      const gain = Math.max(0, Math.round(coins));
      if (gain > 0) fundWrite(fundRead() + gain);
    }
    const b = overlay.querySelector('button');
    if (b) {
      b.textContent = '再出诊一次';
      b.onclick = () => showPrep();
    }
  };

  // ---------------- 启动 ----------------
  const style = document.createElement('style');
  style.textContent = `
    #slots{display:flex;gap:6px}
    #slots .slotbtn{flex:1;min-width:0;padding:6px 2px;font-size:10px;display:flex;flex-direction:column;align-items:center;gap:1px;line-height:1.15}
    #slots .slotbtn img{width:26px;height:26px;object-fit:contain;display:block}
    #slots .slotbtn .i{font-size:20px;line-height:1.1}
    #slots .slotbtn em{font-style:normal;font-size:9px;opacity:.75}
    #slots .slotbtn.off{opacity:.42;filter:grayscale(.7)}
    #slots .slotbtn.placing{box-shadow:0 0 0 2px #ffe9a8 inset,0 0 12px #ffe9a880}
    /* 波间商店：进入按钮 + 环形倒计时 */
    #shopBtn{position:absolute;left:50%;bottom:clamp(90px,16cqh,150px);transform:translateX(-50%);z-index:24;display:none;align-items:center;justify-content:center;gap:10px;
      padding:15px 32px;border:2px solid var(--edge,#16283a);border-radius:999px;background:linear-gradient(180deg,#fff2cf,#f0cf92);color:#5a3208;
      font-family:var(--font-display,inherit);font-size:clamp(18px,3.4cqh,23px);cursor:pointer;box-shadow:0 4px 0 #16283a}
    #shopBtn .ring{position:absolute;left:-6px;top:-6px;pointer-events:none;overflow:visible}
    #shopBtn .ring .track{fill:none;stroke:rgba(255,255,255,.18);stroke-width:5}
    #shopBtn .ring .bar{fill:none;stroke:#ffd98a;stroke-width:5;stroke-linecap:round}
    #shopBtn:active{transform:translateX(-50%) translateY(2px);box-shadow:0 1px 0 #16283a}
    #waveShop{position:absolute;inset:0;z-index:34;display:none;align-items:flex-end;justify-content:center;padding:16px 0 clamp(56px,calc(8.5cqh + 18px),82px);background:rgba(6,10,18,.72);backdrop-filter:blur(3px)}
    #waveShop.open{display:flex}
    #waveShop .ws-card{width:min(94%,570px);max-height:100%;overflow:auto;padding:20px 22px;border-radius:22px;color:#e9f0fb;
      background:linear-gradient(180deg,rgba(48,75,96,.98),rgba(38,60,78,.98));border:3px solid #16283a;box-shadow:0 8px 0 #16283a}
    #waveShop .ws-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
    #waveShop .ws-head b{font-family:var(--font-display,inherit);font-size:23px;color:#ffe6ab}
    #waveShop .ws-fund{font-size:16px;color:#ffe6ab}
    #waveShop .ws-hint{font-size:14px;color:#ffd0a0;margin:-2px 0 12px;line-height:1.45}
    #waveShop .ws-desc{font-size:12px;color:#a9c2d6;line-height:1.35;text-align:center;min-height:2.6em}
    #waveShop .ws-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}
    #waveShop .ws-item{display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 8px;border-radius:14px;cursor:pointer;
      background:linear-gradient(180deg,#3d5f78,#304b60);border:2px solid #16283a;box-shadow:0 3px 0 #16283a;color:#cfe0ee}
    #waveShop .ws-item img{width:48px;height:48px;object-fit:contain}
    #waveShop .ws-item b{font-size:15px;color:#ffe6ab}
    #waveShop .ws-item em{font-style:normal;font-size:15px;color:#ffd98a}
    #waveShop .ws-item small{font-size:11px;color:#8fd18a}
    #waveShop .ws-item.off{opacity:.5;filter:grayscale(.5);cursor:default}
    #waveShop .ws-item:active:not(.off){transform:translateY(2px);box-shadow:0 1px 0 #16283a}
    #waveShop .ws-go{width:100%;padding:13px;border-radius:12px;border:2px solid #16283a;background:linear-gradient(180deg,#ffe9a8,#e8b85a);color:#5a3208;font-family:var(--font-display,inherit);font-size:18px;box-shadow:0 4px 0 #16283a}
    #waveShop .ws-go:active{transform:translateY(3px);box-shadow:0 1px 0 #16283a}
    /* 工具选择页不显示战斗顶栏和战斗控件，并覆盖 overlay 自带的暗底/内边距/inset，消除“半透明底布”与向下偏移 */
    main:has(#overlay .prep2) header, main:has(#overlay .prep2) #sleeprow, main:has(#overlay .prep2) nav, main:has(#overlay .prep2) #hit, main:has(#overlay .prep2) #stick, main:has(#overlay .prep2) #msg, main:has(#overlay .prep2) #serviceGoals, main:has(#overlay .prep2) #pinchBtn{display:none!important}
    main.playing .prep-start-overlay{display:none}
    #overlay:has(.prep2){inset:0!important;padding:0!important;background:transparent!important;backdrop-filter:none!important;display:block!important;overflow:hidden!important}
    #overlay section.prep2{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;border-image:none!important;border-radius:0!important;box-shadow:none!important;background-color:#0e0906!important;background-image:var(--prep-bg)!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important;display:block!important;overflow:hidden}
    .prep2-inner{position:absolute;inset:0;display:flex;flex-direction:column;gap:clamp(3px,.6cqh,6px);padding:clamp(4px,.8cqh,8px) clamp(10px,2cqw,24px);box-sizing:border-box}

    /* 顶栏：复用首页样式——左侧横幅Logo、中间场景标题、右侧资金/声望/签到/设置 */
    .prep2-top{position:relative;height:clamp(44px,8cqh,66px);flex:0 0 auto}
    .prep2-banner{position:absolute;left:0;top:50%;transform:translateY(-50%);height:clamp(40px,7.5cqh,64px);width:auto;object-fit:contain;filter:drop-shadow(0 3px 4px #0008);pointer-events:none;z-index:2}
    .prep2-chapter{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:clamp(200px,26cqw,340px);padding:clamp(3px,.7cqh,6px) clamp(16px,2cqw,30px);text-align:center;color:#ffe7ad;font-family:var(--font-display);font-size:clamp(15px,2.6cqh,22px);font-weight:700;text-shadow:0 2px 2px #000a;white-space:nowrap;overflow:hidden}
    .prep2-topright{position:absolute;right:0;top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:clamp(5px,.8cqw,8px);z-index:2}
    .pres{position:relative;display:inline-flex;align-items:center;min-width:2em;padding:clamp(3px,.6cqh,6px) clamp(11px,1.3cqw,16px) clamp(3px,.6cqh,6px) clamp(30px,3.6cqw,46px);border-radius:999px;background:rgba(26,18,10,.62);border:2px solid #7a562a;color:#ffe9a8!important;font-size:clamp(11px,2cqh,15px)!important;text-shadow:0 1px 1px #000a}
    .pres img{position:absolute;left:clamp(-9px,-1.1cqw,-5px);top:50%;transform:translateY(-50%);height:clamp(22px,4cqh,32px);width:auto;display:block;filter:drop-shadow(0 1px 2px #000a);z-index:1}
    .pres em{font-style:normal;font-family:var(--font-display);font-variant-numeric:tabular-nums;line-height:1}
    .prep2-gear{height:clamp(22px,4cqh,32px);width:auto;display:block;object-fit:contain;cursor:pointer;filter:drop-shadow(0 1px 2px #0008);transition:transform .08s}
    .prep2-gear:active{transform:scale(.9)}

    /* 两栏：各自独立的矩形框（带边框），内容各自受限，彼此不重叠 */
    .prep2-cols{flex:1 1 auto;min-height:0;width:100%;max-width:min(100%,860px);margin:0 auto;display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:clamp(6px,1.4cqw,14px)}
    .prep2-cols{padding:clamp(6px,1.4cqh,14px) 0}
    /* 面板：情报=纸面板.webp，工具选择=card_panel_wide.webp（50%透明）；无标题框素材，标题直接写在板上 */
    .pp-left,.pp-right,.pp-panel{position:relative;min-height:0;box-sizing:border-box;border-radius:clamp(8px,1.2cqh,14px);
      padding:clamp(8px,1.6cqh,16px) clamp(10px,1.4cqw,18px);border:0;text-shadow:none;overflow:hidden;
      display:flex;flex-direction:column;gap:clamp(4px,.8cqh,8px)}
    .pp-panel::before{content:'';position:absolute;inset:0;background-position:center;background-size:100% 100%;
      background-repeat:no-repeat;border-radius:inherit;z-index:0;pointer-events:none;box-shadow:0 6px 16px rgba(0,0,0,.35)}
    .pp-info{color:#3a2410}
    .pp-info::before{background-image:url(assets/art/ui/prep/panel.webp);opacity:1}
    .pp-toolspanel{color:#e7eef7}
    .pp-toolspanel::before{background-image:url(assets/art/ui/card/card_panel_wide.webp);opacity:.5}
    .pp-ptitle{position:relative;z-index:1;font-family:var(--font-display);font-weight:700;letter-spacing:.1em;
      font-size:clamp(13px,2.4cqh,20px);text-align:center;margin:0 0 clamp(2px,.4cqh,5px)}
    .pp-info .pp-ptitle{color:#6e4020;border-bottom:2px solid rgba(160,110,60,.4);padding-bottom:clamp(2px,.4cqh,5px)}
    .pp-toolspanel .pp-ptitle{color:#ffe7ad;text-shadow:0 2px 2px #000a}
    .pp-pbody{position:relative;z-index:1;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;
      gap:clamp(5px,1cqh,10px);overflow:hidden}
    .psec{box-sizing:border-box}
    .psec1{display:flex;align-items:flex-start;gap:clamp(8px,1.4cqw,16px);flex:0 0 auto}
    .pp-cardcol{flex:0 0 34%;max-width:170px;display:flex;flex-direction:column;gap:3px}
    .pp-cardimg img{width:100%;height:auto;display:block;border-radius:clamp(8px,1.4cqh,14px);
      border:2px solid #b98a4f;box-shadow:0 3px 6px rgba(0,0,0,.25);background:#f3e6cf}
    .pp-reqcol{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}
    .psec-sub{font-family:var(--font-display);font-size:clamp(9px,1.5cqh,12px);color:#8a5a24;margin-bottom:1px}
    .pp-reqs{display:flex;flex-direction:column;gap:clamp(2px,.5cqh,5px)}
    .pp-req{display:flex;align-items:flex-start;gap:5px}
    .pp-reqstar{width:clamp(11px,1.9cqh,15px);height:clamp(11px,1.9cqh,15px);flex:0 0 auto;object-fit:contain;margin-top:1px}
    .pp-ruletext{color:#3a2410;font-size:clamp(8px,1.2cqh,10px);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .psec-title{font-family:var(--font-display);color:#8a5a24;font-size:clamp(9px,1.5cqh,12px);margin-bottom:4px}
    .psec2{flex:0 0 auto;border-top:1.5px dashed #caa06a;padding-top:clamp(4px,.8cqh,8px)}
    .pp-species{display:flex;gap:clamp(8px,2cqw,18px);align-items:center;flex-wrap:wrap;justify-content:center}
    .pp-spec{display:flex;flex-direction:column;align-items:center;gap:1px}
    .pp-spec img{width:clamp(24px,4.2cqh,38px);height:clamp(24px,4.2cqh,38px);object-fit:contain;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
    .pp-spec span{font-size:clamp(8px,1.2cqh,10px);color:#3a2410}
    .psec3{flex:0 0 auto;border-top:1.5px dashed #caa06a;padding-top:clamp(4px,.8cqh,8px);
      display:flex;flex-direction:row;gap:clamp(12px,3cqw,28px);align-items:baseline;justify-content:center}
    .pp-reward{display:flex;align-items:baseline;gap:5px;font-size:clamp(9px,1.5cqh,12px);color:#3a2410}
    .pp-reward b{font-family:var(--font-display);color:#7a3d10;font-size:clamp(11px,2cqh,16px)}
    .pp-reward em{font-style:normal;color:#c0392b;font-size:clamp(9px,1.5cqh,12px)}
    .pp-title{font-family:var(--font-display);color:#ffe7ad;font-size:clamp(13px,2.2cqh,18px);margin:0 0 6px;padding-bottom:4px;border-bottom:2px solid #b57a3e;text-shadow:0 1px 2px #000a}
    /* 第一部分：图左 + 左对齐特性文字右 */
    .pp-intro{display:flex;align-items:flex-start;gap:clamp(8px,1.2cqw,14px);flex:0 0 auto}
    .pp-portrait{flex:0 0 auto}
    .pp-avatar{width:clamp(42px,7cqh,66px);height:clamp(42px,7cqh,66px);border-radius:50%;object-fit:cover;background:#fff3d2;border:2px solid #b57a3e;box-shadow:0 2px 0 #6b3e1c;flex:0 0 auto;display:block}
    .pp-avatar.ph{font-size:clamp(20px,4cqh,32px);line-height:1;color:#c69b5f;display:grid;place-items:center}
    .pp-introtext{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}
    .pp-custlabel{font-family:var(--font-display);color:#ffe7ad;font-size:clamp(11px,1.9cqh,15px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px #000a}
    .pp-traits{list-style:none;margin:2px 0 0;padding:0;color:#e6d5b8;font-size:clamp(8.5px,1.5cqh,11px);line-height:1.4;text-shadow:0 1px 2px #000a}
    .pp-traits li{margin:1px 0}
    .pp-wave{margin-top:6px;padding-top:6px;border-top:2px solid #c48d42;color:#e6d5b8;font-size:clamp(8.5px,1.5cqh,11px);font-family:var(--font-display);text-shadow:0 1px 2px #000a}
    .pp-section{margin-top:2px}
    /* 第二部分：五星服务要求，5行，每行一个未点亮的星 + 左对齐规则 */
    .pp-reqs{display:flex;flex-direction:column;gap:clamp(2px,.4cqh,5px)}
    .pp-req{display:flex;align-items:flex-start;gap:clamp(6px,.9cqw,8px);flex:0 0 auto}
    .pp-reqstar{width:clamp(11px,1.9cqh,15px);height:clamp(11px,1.9cqh,15px);flex:0 0 auto;object-fit:contain;margin-top:1px;filter:none}
    .pp-ruletext{color:#3a2410;font-size:clamp(8px,1.2cqh,10px);line-height:1.3;text-shadow:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pp-warning{margin-top:6px;padding:5px 7px;border-radius:7px;background:rgba(244,178,96,.2);border:1px solid #c48d42;color:#8c4d31;font-size:clamp(8px,1.4cqh,10px);line-height:1.3;text-shadow:0 1px 2px #000a}
    .pp-warning img{width:clamp(14px,2.4cqh,18px);height:auto;margin-right:6px;vertical-align:-1px;filter:drop-shadow(0 1px 1px #0004)}
    .pp-warning b{font-family:var(--font-display);color:#6e4020}

    /* 右栏工具：以图像为主，放大，只写收益 */
    .pp-right{display:flex;flex-direction:column;gap:clamp(3px,.5cqh,6px)}
    .pp-tools{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(2,1fr);gap:clamp(5px,.8cqw,12px);flex:1 1 auto;min-height:0}
    #overlay section.prep2 .pp-tools .pp-tool{position:relative;display:flex;flex-direction:column;align-items:center;gap:clamp(2px,.4cqh,5px);width:100%;box-sizing:border-box;
      padding:clamp(4px,.7cqh,7px) clamp(2px,.4cqw,4px)!important;border-radius:clamp(10px,1.4cqh,16px);color:#5e3214!important;text-shadow:none;
      background:rgba(255,251,240,.88)!important;border:3px solid #a06a35!important;box-shadow:0 4px 0 #5a3a1a!important;min-height:0;flex:1 1 0;overflow:hidden}
    #overlay section.prep2 .pp-tools .pp-tool img{width:clamp(54px,9.5cqh,116px);height:clamp(54px,9.5cqh,116px);object-fit:contain;flex:0 0 auto;margin-bottom:clamp(2px,.4cqh,4px)}
    #overlay section.prep2 .pp-tools .pp-tool .pp-tinfo{display:flex;flex-direction:column;align-items:center;gap:clamp(1px,.2cqh,2px);min-width:0;width:100%}
    #overlay section.prep2 .pp-tools .pp-tool .tname{font-family:var(--font-display);color:#5e3214;font-size:clamp(9px,1.6cqh,12px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1}
    #overlay section.prep2 .pp-tools .pp-tool .tgain{font-family:var(--font-display);color:#8c6d3f;font-size:clamp(7px,1.2cqh,9px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1;margin-top:1px}
    #overlay section.prep2 .pp-tools .pp-tool .lock-icon{position:absolute;right:4px;top:4px;width:clamp(18px,3cqh,24px);height:clamp(18px,3cqh,24px);background:rgba(0,0,0,.72);border-radius:50%;font-size:11px;color:#ffe9a8;line-height:1;display:grid;place-items:center;text-shadow:0 1px 1px #000}
    #overlay section.prep2 .pp-tools .pp-tool.on{background:linear-gradient(180deg,#a8702f,#7a4d1a)!important;border-color:#5a3413!important;
      box-shadow:inset 0 5px 12px rgba(0,0,0,.5),inset 0 -1px 0 rgba(255,255,255,.12)!important;transform:translateY(1px)}
    #overlay section.prep2 .pp-tools .pp-tool.on .tname{color:#ffedc8!important}
    #overlay section.prep2 .pp-tools .pp-tool.on .tgain{color:#f0d9a8!important}
    #overlay section.prep2 .pp-tools .pp-tool.lock{opacity:.72;filter:grayscale(.55);background:rgba(206,188,160,.55)!important;border-color:#6b5540!important;box-shadow:none!important}
    #overlay section.prep2 .pp-tools .pp-tool.lock .tname{color:#998b77!important}
    #overlay section.prep2 .pp-tools .pp-tool.lock .tgain{color:#8c6d3f!important}
    #overlay section.prep2 .pp-tools .pp-tool:active{transform:translateY(2px)}
    .prep2-actions{flex:0 0 auto;display:flex;justify-content:space-between;align-items:center;gap:clamp(10px,2.5cqw,30px);width:100%;max-width:min(100%,860px);margin:0 auto clamp(10px,3.2cqh,20px)}
    #overlay section.prep2 .prep2-actions .pp-back,#overlay section.prep2 .prep2-actions .pp-go{font-family:var(--font-display);font-size:clamp(11px,2cqh,15px);padding:clamp(7px,1.5cqh,12px) clamp(18px,4cqw,40px)!important;border-radius:10px;border:2px solid #5a3413!important;box-shadow:0 4px 0 #3e2112!important}
    #overlay section.prep2 .prep2-actions .pp-back{background:linear-gradient(180deg,#e7c089,#c99a5e)!important;color:#4e2b14!important}
    #overlay section.prep2 .prep2-actions .pp-go{background:linear-gradient(180deg,#ffd98a,#e8892f)!important;color:#5a2e08!important;border-color:#7a3d10!important}
    .pp-back:active,.pp-go:active{transform:translateY(3px);box-shadow:0 2px 0 #3e2112}
    /* 首页工具升级解锁弹窗 */
    #toolUpModal{position:absolute;inset:0;z-index:60;display:grid;place-items:center;background:rgba(6,10,18,.6)}
    #toolUpModal .tu-box{width:min(92%,440px);max-height:86%;overflow:auto;padding:16px;border-radius:16px;color:#e9f0fb;
      background:linear-gradient(180deg,rgba(48,75,96,.98),rgba(38,60,78,.98));border:2px solid #16283a;box-shadow:0 8px 0 #16283a}
    .tu-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}
    .tu-head b{font-family:var(--font-display);color:#ffe6ab;font-size:18px}
    .tu-fund{margin-left:auto;color:#ffe6ab;font-size:12px}
    .tu-close{padding:5px 12px!important;border-radius:8px;font-size:12px;background:linear-gradient(180deg,#fff2cf,#f0cf92)!important;color:#16283a!important;border:2px solid #16283a}
    .tu-list{display:flex;flex-direction:column;gap:8px}
    .tu-row{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;background:rgba(20,40,56,.6);border:2px solid #16283a}
    .tu-row img{width:40px;height:40px;object-fit:contain;flex:0 0 auto}
    .tu-n{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1}
    .tu-n b{font-family:var(--font-display);color:#ffe6ab;font-size:15px}
    .tu-n em{font-style:normal;color:#a9c2d6;font-size:11px}
    .tu-buy{padding:6px 12px!important;border-radius:8px;font-size:12px;background:linear-gradient(180deg,#ffe9a8,#e8b85a)!important;color:#5a3208!important;border:2px solid #16283a;box-shadow:0 2px 0 #16283a}
    .tu-buy:disabled{opacity:.5;filter:grayscale(.4)}
    .tu-ok{color:#8fd18a;font-size:12px;white-space:nowrap}
    @container (max-width:720px){.prep2-cols{grid-template-columns:minmax(170px,.72fr) minmax(0,1.3fr);gap:6px}.pp-box{padding:5px}#overlay section.prep2 .pp-tools .pp-tool{gap:4px}#overlay section.prep2 .pp-tools .pp-tool img{width:clamp(42px,8cqh,64px);height:clamp(42px,8cqh,64px)}#overlay section.prep2 .pp-tools .pp-tool .tname{font-size:clamp(9px,1.8cqh,13px)}#overlay section.prep2 .pp-tools .pp-tool .tgain{font-size:clamp(7px,1.35cqh,10px)}}
@container (max-width:560px){.prep2-cols{grid-template-columns:1fr;grid-auto-rows:minmax(0,1fr)}.pp-left{display:none}}
    .itemgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0 0 16px;
      max-height:300px;overflow-y:auto;padding:2px}
    .itemcard{display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 4px;
      background:#304b60;border:2px solid #16283a;border-radius:10px;color:#cfe0ee;cursor:pointer;
      box-shadow:0 3px 0 #16283a}
    .itemcard:active{transform:translateY(2px);box-shadow:0 1px 0 #16283a}
    .itemcard img{width:32px;height:32px;object-fit:contain}
    .itemcard .emo{font-size:24px;line-height:1.2}
    .itemcard b{font-size:12px;color:#ffe6ab}
    .itemcard em{font-style:normal;font-size:15px;color:#ffd98a;font-family:var(--font-display);
      text-shadow:0 2px 0 #16283a}
    .itemcard small{font-size:9px;line-height:1.3;color:#93b3c9;text-align:center}
    .itemcard.on{border-color:#ffe9a8;box-shadow:0 3px 0 #16283a,0 0 14px rgba(255,233,168,.45);
      background:#3d5f78}
    .itemcard.on::after{content:'✓';font-size:11px;color:#ffe9a8;font-weight:700}

    /* ===== 委托情报面板修正 ===== */
    .pp-info{overflow:visible!important;padding-top:clamp(18px,3.4cqh,30px)!important}
    .pp-banner{position:absolute;left:50%;top:0;transform:translate(-50%,-50%);width:clamp(120px,46%,210px);
      aspect-ratio:1485/479;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:3}
    .pp-banner img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill}
    .pp-banner span{position:relative;color:#ffe7ad;font-family:var(--font-display);font-weight:700;
      font-size:clamp(12px,2.2cqh,18px);letter-spacing:.06em;text-shadow:0 2px 2px #000a;white-space:nowrap}
    /* 除小标题外，内容整体右移一点 */
    .pp-cardimg{margin-left:clamp(6px,1.6cqw,14px)}
    .pp-reqs{margin-left:clamp(6px,1.6cqw,14px)}

    /* ===== 工具选择：去掉面板，重设计按键 ===== */
    .pp-toolspanel{padding-left:0!important;padding-right:0!important}
    .pp-toolspanel::before{display:none!important}
    #overlay section.prep2 .pp-tools .pp-tool{
      background:#fbf3e2!important;border:2.5px solid #c79a63!important;box-shadow:0 4px 0 #8a6034,0 2px 6px rgba(0,0,0,.25)!important;
      border-radius:clamp(10px,1.4cqh,16px)!important;transition:transform .08s,box-shadow .12s,filter .12s}
    #overlay section.prep2 .pp-tools .pp-tool:active{transform:translateY(2px)!important;box-shadow:0 1px 0 #8a6034!important}
    #overlay section.prep2 .pp-tools .pp-tool.on{
      background:linear-gradient(180deg,#fff6df,#ffe6ad)!important;border-color:#f0a93a!important;
      box-shadow:0 4px 0 #b06a1e,0 0 16px rgba(255,196,90,.7),inset 0 0 0 2px rgba(255,255,255,.7)!important;transform:none}
    #overlay section.prep2 .pp-tools .pp-tool.on::after{
      content:'✓';position:absolute;top:clamp(2px,.5cqh,5px);right:clamp(2px,.5cqh,5px);
      width:clamp(16px,2.8cqh,22px);height:clamp(16px,2.8cqh,22px);border-radius:50%;
      background:#3aa657;color:#fff;font-size:clamp(10px,1.8cqh,14px);font-weight:700;line-height:1;
      display:grid;place-items:center;box-shadow:0 1px 3px rgba(0,0,0,.4);z-index:3}
    #overlay section.prep2 .pp-tools .pp-tool.lock{opacity:.55!important;filter:grayscale(.7)!important;background:#ece4d2!important;border-color:#9c9484!important;box-shadow:0 4px 0 #7d7568!important}
    /* 选中后文字颜色不要变浅 */
    #overlay section.prep2 .pp-tools .pp-tool.on .tname{color:#5e3214!important}
    #overlay section.prep2 .pp-tools .pp-tool.on .tgain{color:#8c6d3f!important}
    /* 委托情报内容整体下移一点 */
    .pp-info .pp-pbody{margin-top:clamp(3px,1cqh,9px)}
    /* 开始守夜：程序生成按钮（底色更亮、文字与原版一致） */
    #overlay section.prep2 .prep2-actions .pp-go{
      background:linear-gradient(180deg,#ffe7a0,#f3bd4a)!important;
      color:#5a2e08!important;-webkit-text-stroke:0;text-shadow:none!important;
      border:2.5px solid #b06a1e!important;box-shadow:0 4px 0 #6f430f,inset 0 2px 0 rgba(255,255,255,.6)!important;
      padding:clamp(7px,1.6cqh,12px) clamp(18px,4cqw,40px)!important;font-weight:700!important;font-family:var(--font-display)!important;
    }
    #overlay section.prep2 .prep2-actions .pp-go:active{transform:translateY(2px);box-shadow:0 1px 0 #6f430f!important}
    /* 回事务所：次级按钮（更小、黑色文字、返回纯色小图标） */
    #overlay section.prep2 .prep2-actions .pp-back{
      background:linear-gradient(180deg,#efe6d0,#cdbb98)!important;color:#14181f!important;
      border:2px solid #8a7550!important;box-shadow:0 3px 0 #6b5a3a!important;font-weight:700!important;
      padding:clamp(5px,1.1cqh,9px) clamp(12px,2.4cqw,22px)!important;font-size:clamp(10px,1.7cqh,13px)!important;
      min-height:0!important;height:auto!important;align-self:center!important;
      display:inline-flex!important;align-items:center;gap:6px}
    #overlay section.prep2 .prep2-actions .pp-back::before{
      content:'';width:0;height:0;border-style:solid;border-width:5px 8px 5px 0;
      border-color:transparent #14181f transparent transparent;display:inline-block}
    /* 委托情报：内容不裁切、占满高度 */
    .pp-info .pp-pbody,.pp-pbody{overflow:visible!important}
    .pp-info{padding-bottom:clamp(4px,.8cqh,8px)!important}
    /* 人物卡上移；二、三部分上移；服务要求正文下移；多处右移 */
    .pp-cardimg{margin-top:clamp(6px,1.6cqh,14px)!important;margin-left:clamp(12px,3cqw,26px)!important}
    .pp-cardcol .psec-sub{margin-left:clamp(10px,2.4cqw,22px)}
    .psec2{margin-top:clamp(3px,1cqh,9px)!important}
    .psec3{margin-top:clamp(3px,1cqh,9px)!important}
    .pp-reqs{margin-top:clamp(4px,1.2cqh,10px)!important;margin-left:clamp(12px,3cqw,26px)!important;gap:clamp(5px,1.1cqh,10px)!important}
    .pp-ruletext{font-size:clamp(9px,1.45cqh,12px)!important}
    /* 两个标题字号一致且略小 */
    .pp-banner span{font-size:clamp(12px,2cqh,16px)!important}
    .pp-ptitle{font-size:clamp(12px,2cqh,16px)!important}
    /* 顶部/底部收紧，给面板更多竖向空间露出靠下组件 */
    .prep2-top{height:clamp(40px,7cqh,56px)!important}
    .prep2-inner{gap:clamp(2px,.4cqh,4px)!important;padding-bottom:clamp(2px,.6cqh,8px)!important}
    .prep2-actions{padding-top:clamp(2px,.6cqh,6px)!important}
    /* 工具选择：card_panel_wide 作底（不透明），卡片更小、图标更大、适配窄画幅 */
    .pp-toolspanel::before{display:block!important;background:url(assets/art/ui/card/card_panel_wide.webp) center/100% 100% no-repeat!important;opacity:1!important;border-radius:inherit}
    .pp-toolspanel{padding:clamp(18px,3.8cqh,40px) clamp(22px,4.2cqw,50px)!important;gap:clamp(2px,.5cqh,6px)!important}
    .pp-toolspanel .pp-ptitle{margin-bottom:clamp(2px,.5cqh,5px)!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools{gap:clamp(7px,1.4cqw,14px)!important;align-content:center!important;justify-content:center!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool{padding:clamp(2px,.5cqh,5px) clamp(2px,.6cqw,6px)!important;gap:0!important;flex:0 1 auto!important;min-height:0!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool img{width:clamp(52px,10cqh,112px)!important;height:clamp(52px,10cqh,112px)!important;margin-bottom:0!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .tname{font-size:clamp(7px,1.2cqh,10px)!important;line-height:1.02!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .tgain{font-size:clamp(6px,1cqh,8px)!important;margin-top:0!important}

    /* ===== 选工具页：统一字号 + 工具大图重构 ===== */
    .prep2-inner{gap:6px!important;padding:8px 22px!important}
    .prep2-top{height:52px!important}
    .prep2-banner{height:48px!important}
    .prep2-chapter{font-size:17px!important;min-width:240px!important;padding:5px 24px!important}
    .pres{font-size:14px!important}
    .prep2-cols{max-width:916px!important;grid-template-columns:minmax(0,387px) minmax(0,513px)!important;gap:16px!important;padding:10px 0 6px!important}
    .pp-left,.pp-right,.pp-panel{border-radius:14px!important}
    .pp-left{padding:20px 20px 16px!important}
    .pp-info .pp-pbody{justify-content:space-between!important;gap:8px!important;margin-top:4px!important}
    .pp-banner{width:210px!important}
    .pp-banner span{font-size:17px!important}
    .pp-cardcol{flex:0 0 33%!important;max-width:150px!important}
    .pp-cardimg{margin-top:8px!important;margin-left:6px!important}
    .pp-cardimg img{border-radius:12px!important}
    .psec-sub,.psec-title{font-size:13px!important}
    .pp-ruletext{font-size:13.5px!important;line-height:1.35!important}
    .pp-reqstar{width:14px!important;height:14px!important}
    .pp-reqs{gap:5px!important;margin-top:6px!important;margin-left:8px!important}
    .pp-species{gap:16px!important}
    .pp-spec img{width:42px!important;height:42px!important}
    .pp-spec span{font-size:12.5px!important}
    .psec2,.psec3{padding-top:7px!important;margin-top:6px!important}
    .pp-reward{font-size:14px!important}
    .pp-reward b{font-size:19px!important}
    .pp-reward em{font-size:13px!important}
    /* 右栏：5 件工具排成「上 3 下 2」，图标放大近一倍 */
    .pp-toolspanel{padding:16px 20px 14px!important;gap:6px!important}
    .pp-toolspanel .pp-ptitle{font-size:19px!important;margin-bottom:2px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools{grid-template-columns:repeat(6,1fr)!important;
      grid-template-rows:repeat(2,minmax(0,1fr))!important;gap:12px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool{grid-column:span 2!important;
      padding:6px!important;gap:1px!important;justify-content:center!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool:nth-child(4),
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool:nth-child(5){grid-column:span 3!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool img{width:100px!important;height:100px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool:nth-child(4) img,
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool:nth-child(5) img{width:106px!important;height:106px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .tname{font-size:16.5px!important;line-height:1.1!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .tgain{font-size:12.5px!important;margin-top:1px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .lock-icon{width:24px!important;height:24px!important;font-size:13px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool.lock{opacity:.72!important;filter:grayscale(.45)!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool.lock .tname{color:#7a6750!important}
    #overlay section.prep2 .prep2-actions .pp-go{font-size:19px!important;padding:10px 34px!important}
    #overlay section.prep2 .prep2-actions .pp-back{font-size:15px!important;padding:7px 18px!important}
    .prep2-actions{padding-top:4px!important}

    /* ===== 顶栏统一后的版式微调：情报内容收紧居中，工具元素缩小留白 ===== */
    .pp-left{margin-bottom:-8px!important;padding:26px 28px 28px!important}
    .pp-info .pp-pbody{flex:0 1 auto!important;justify-content:center!important;gap:10px!important;margin:auto 0!important}
    /* 委托人图再放大；服务要求与出场蚊种内容缩小，右侧上下同宽、底部与画像对齐 */
    .pp-cardcol{flex:0 0 44%!important;max-width:160px!important;align-self:stretch!important}
    .pp-cardimg{flex:1 1 auto!important;display:flex!important;align-items:flex-start!important;
      margin:4px 0 0 0!important;min-height:0!important}
    .pp-cardimg img{width:100%!important;height:auto!important}
    .pp-cardcol .psec-sub{margin-left:0!important}
    .psec1{align-items:stretch!important;gap:14px!important}
    .pp-rcol{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:8px;justify-content:space-between}
    .pp-rcol .pp-reqs{margin:4px 0 0 0!important;gap:4px!important}
    .pp-reqstar{width:14px!important;height:14px!important}
    .pp-speciesblock{border-top:1.5px dashed #caa06a;padding-top:5px;min-width:0}
    .pp-speciesblock .psec-title{margin-bottom:2px}
    .pp-species{gap:6px!important;justify-content:space-between!important;flex-wrap:nowrap!important}
    .pp-spec img{width:28px!important;height:28px!important}
    .pp-spec span{font-size:10px!important}
    .pp-ruletext{font-size:12px!important;line-height:1.3!important}
    .psec3{padding-top:6px!important;margin-top:4px!important}
    .pp-reward{font-size:13px!important}
    .pp-reward b{font-size:18px!important}
    .pp-reward em{font-size:12px!important}
    .pp-toolspanel{padding:22px 42px 20px!important;gap:7px!important}
    .pp-toolspanel .pp-ptitle{font-size:17px!important;margin-bottom:5px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools{gap:12px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool{padding:6px!important;gap:1px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool img{width:79px!important;height:79px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool:nth-child(4) img,
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool:nth-child(5) img{width:83px!important;height:83px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .tname{font-size:14px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .tgain{font-size:11px!important;margin-top:1px!important}
    #overlay section.prep2 .pp-toolspanel .pp-tools .pp-tool .lock-icon{width:20px!important;height:20px!important;font-size:11px!important}

    /* ===== 委托情报：底部收益独立板块（大标题 + 资金/声望图标） ===== */
    .pp-payoff{position:relative;z-index:1;flex:0 0 auto;margin:6px -6px 0;padding:7px 10px 6px;border-radius:12px;
      background:linear-gradient(180deg,rgba(255,249,233,.82),rgba(244,226,192,.62));
      border:1.5px solid rgba(160,110,60,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 2px 6px rgba(120,80,30,.14)}
    .pp-pay-title{font-family:var(--font-display);font-weight:700;font-size:16px;line-height:1.1;text-align:center;
      color:#8a4a18;letter-spacing:.34em;text-indent:.34em;margin-bottom:4px}
    .pp-pay-row{display:flex;justify-content:center;align-items:center;gap:26px}
    .pp-pay{display:flex;align-items:center;gap:6px;font-size:13px;color:#3a2410;white-space:nowrap}
    .pp-pay-ic{width:24px;height:24px;object-fit:contain;flex:0 0 auto;filter:drop-shadow(0 1px 1px rgba(0,0,0,.22))}
    .pp-pay b{font-family:var(--font-display);font-size:19px;color:#7a3d10}
    .pp-pay em{font-style:normal;font-size:12px;color:#c0392b}
  `;
  document.head.append(style);

  showPrep();
  window.__showPrep = showPrep;   // 供选关页调用
})();
