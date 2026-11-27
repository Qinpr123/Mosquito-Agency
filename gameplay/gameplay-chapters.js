// 章节 / 街坊委托首页（横屏新框架 · 响应式）
// 首版 4 场景；解锁用「前序场景累计星数 ≥ unlockAt」；数据拆成 场景表（首版场景:客户 = 1:1）。
// 布局：顶栏 + 右侧「街坊委托」纸板（内含 4 条委托 + 前往 + 底部 4 个功能按钮）。
// 响应式：所有尺寸用容器查询单位 cqw/cqh（相对游戏画面），随画幅等比缩放；面板不喧宾夺主、以画面为主。
// 选择器统一提权到 #overlay.home-mode .home2 .xxx，压过 ui-skin 的 #overlay button 全局样式。
// 必须最后加载。
(function () {
  const $ = (s) => document.querySelector(s);
  const overlay = $('#overlay');
  const mainEl = document.querySelector('main');

  // 客户贴图统一摆位：贴图矩形与判定圈的归一化比例（横屏近景版，居中偏下）
  const RECT = { L: 165, T: 182, W: 672, H: 355 };
  const FACE = { nx: 0.20, ny: 0.44, r: 38 };
  const HAND = { nx: 0.58, ny: 0.56, r: 26 };

  const ART = 'assets/art';
  const MAXSTAR = 5;

  // 统一的服务目标：关卡委托与局内目标共用同一套文案/判定，结算星级也据此计算
  window.__SERVICE_GOALS = [
    { text: '顺利守夜 · 睡眠值 > 0', ok: (s) => s.sleep > 0 },
    { text: '击杀 25 只以上', ok: (s) => s.kills >= 25 },
    { text: '剩余睡眠值 ≥ 70', ok: (s) => s.sleep >= 70 },
    { text: '误伤不超过 1 次', ok: (s) => s.wrong <= 1 },
    { text: '零伤害 · 90 秒内清场', ok: (s) => (s.bites || 0) === 0 },
  ];

  // 首版四场景。【unlockAt】= 需要"前序场景累计星数"达到多少才解锁（可调）。
  const SCENES = [
    {
      no: 1, name: '老巷卧室', who: '熟睡的孩子',
      mech: { icon: '✋', label: '露肤判定' }, rule: '学会拍击与误伤预警',
      bg: ART + '/scenes/01-bedroom/background_final.webp',
      thumb: ART + '/scenes/01-bedroom/background_final.webp',
      fullArt: true,
      // 成品整图已含床与孩子：判定圈按画布比例标到「脸 / 手」上（露肤判定用）
      custRect: { L: 0, T: 0, W: 960, H: 540 },
      face: [0.27, 0.71], hand: [0.31, 0.75],
      waves: { perWave: 10, count: 3 }, unlockAt: 0,
    },
    {
      no: 2, name: '家庭客厅', who: '下班的白领',
      mech: { img: ART + '/ui/home/mech_plush.webp', label: '发声玩偶' }, rule: '别误触发声玩偶',
      bg: ART + '/scenes/01-bedroom/background_light.webp',
      thumb: ART + '/scenes/01-bedroom/background_min.webp',
      finalBg: ART + '/scenes/02-livingroom/background_final.webp',
      bedHead: 'right', cust: ART + '/customers/01-child/customer_iso.webp',
      awake: ART + '/customers/01-child/customer_awake.webp',
      waves: { perWave: 13, count: 3 }, unlockAt: 3,
    },
    {
      no: 3, name: '城中村天台', who: '写论文的研究生',
      mech: { img: ART + '/ui/home/mech_wind.webp', label: '阵风' }, rule: '阵风把蚊群吹散',
      bg: ART + '/scenes/scene3_rooftop/background_light.webp',
      thumb: ART + '/scenes/scene3_rooftop/background_min.webp',
      finalBg: ART + '/scenes/scene3_rooftop/background_final.webp',
      bedHead: 'right', cust: ART + '/customers/cust3_student/customer_iso.webp',
      waves: { perWave: 13, count: 3 }, unlockAt: 5,
    },
    {
      no: 4, name: '河边钓鱼棚', who: '钓鱼佬',
      mech: { img: ART + '/ui/home/mech_water.webp', label: '水边群出' }, rule: '水面源点成群来袭',
      bg: ART + '/scenes/scene5_river/background_light.webp',
      thumb: ART + '/scenes/scene5_river/background_min.webp',
      finalBg: ART + '/scenes/scene5_river/background_final.webp',
      bedHead: 'right', cust: ART + '/customers/cust5_angler/customer_iso.webp',
      waves: { perWave: 14, count: 3 }, unlockAt: 7,
    },
  ];

  // ---------- 进度 ----------
  const KEY = 'mosq.progress';
  let progress = {};
  try { progress = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  const saveProgress = () => { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch (e) {} };
  const starsOf = (no) => Math.min(MAXSTAR, (progress[no] && progress[no].stars) || 0);
  const cleared = (no) => starsOf(no) > 0;
  const totalBefore = (no) => SCENES.filter((s) => s.no < no).reduce((n, s) => n + starsOf(s.no), 0);
  const unlocked = (no) => {
    const s = SCENES.find((x) => x.no === no);
    return !s || s.unlockAt === 0 || totalBefore(no) >= s.unlockAt;
  };
  const totalStars = () => SCENES.reduce((n, s) => n + starsOf(s.no), 0);
  const fundOf = () => { try { return parseInt(localStorage.getItem('mosq.coins') || '0', 10) || 0; } catch (e) { return 0; } };
  const repOf = () => { try { return parseInt(localStorage.getItem('mosq.rep') || '0', 10) || 0; } catch (e) { return 0; } };

  // ---------- 签到（每日一次） ----------
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function signedToday() { try { return localStorage.getItem('mosq.signDate') === todayStr(); } catch (e) { return false; } }

  let current = 1;    // 正在打的场景
  let selected = 1;   // 首页选中的场景

  // ---------- 素材按需预载：首屏只加载当前选中的章节，其余在选中/进入时加载 ----------
  const imgs = {};
  const finalReady = {};   // 某场景的 background_final.webp 是否可用（存在则自动用成品整图）
  function ensureScene(no) {
    const c = SCENES.find((x) => x.no === no);
    if (!c) return;
    [['bg', c.bg], ['cust', c.cust], ['awake', c.awake], ['final', c.finalBg]].forEach(([k, p]) => {
      if (!p || imgs[c.no + ':' + k]) return;
      const im = new Image();
      if (k === 'final') {
        im.onload = () => {
          if (!im.naturalWidth) return;
          finalReady[c.no] = true;
          if (overlay.classList.contains('home-mode') && !window.__prepOpen) showHome();
        };
        im.onerror = () => { finalReady[c.no] = false; };
      }
      im.src = p;
      imgs[c.no + ':' + k] = im;
    });
  }
  ensureScene(selected);

  function applyChapter(no) {
    const c = SCENES.find((x) => x.no === no) || SCENES[0];
    current = c.no;
    window.__currentChapter = c.no;   // 供 gameplay-rules 读取

    const useFinal = !!(c.finalBg && finalReady[c.no]);
    const fullArt = useFinal || !!c.fullArt;
    const bg = useFinal ? imgs[c.no + ':final'] : imgs[c.no + ':bg'];
    const cu = imgs[c.no + ':cust'];
    if (bg) ART_IMAGES.background = bg;
    // 成品整图（客户已烘进背景）：清空客户贴图，避免重复叠加
    if (fullArt) ART_IMAGES.customer = null;
    else if (cu) ART_IMAGES.customer = cu;
    ART_IMAGES.customerAwake = imgs[c.no + ':awake'] || null;

    // 判定圈跟着贴图矩形走；成品整图跳过客户贴图/占位；床头在左则镜像
    window.__fullArt = fullArt;
    window.__bedFlip = (c.bedHead === 'left');
    const R = c.custRect || RECT;
    window.__custRect = R;
    const f = c.face || [FACE.nx, FACE.ny];
    const h = c.hand || [HAND.nx, HAND.ny];
    const fx = window.__bedFlip ? 1 - f[0] : f[0];
    const hx = window.__bedFlip ? 1 - h[0] : h[0];
    skin.x = Math.round(R.L + fx * R.W);
    skin.y = Math.round(R.T + f[1] * R.H);
    skin.r = Math.round(FACE.r * (R.W / RECT.W));
    arm.x = Math.round(R.L + hx * R.W);
    arm.y = Math.round(R.T + h[1] * R.H);
    arm.r = Math.round(HAND.r * (R.W / RECT.W));

    CONFIG.waves.perWave = c.waves.perWave;
    CONFIG.waves.count = c.waves.count;
    CONFIG.waves.total = c.waves.perWave * c.waves.count;
  }

  // ---------- 小提示 ----------
  let toastEl = null;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'h2toast'; mainEl.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 1400);
  }

  // ---------- 首页 ----------
  function starRow(n) {
    let h = '';
    for (let i = 0; i < MAXSTAR; i++) {
      h += '<img class="st' + (i < n ? ' on' : ' off') + '" src="' + ART + '/ui/star/star_' +
        (i < n ? 'on' : 'off') + '.webp" alt="">';
    }
    return h;
  }

  function statusOf(s) {
    if (!unlocked(s.no)) return '🔒 未解锁';
    return selected === s.no ? '当前委托' : '已解锁';
  }

  // 单个大卡：图像作为视觉中心，信息条在下方
  function heroCard(s) {
    const lock = !unlocked(s.no);
    const thumb = (s.finalBg && finalReady[s.no]) ? s.finalBg : s.thumb;
    const ic = s.mech.img
      ? '<img class="mech-icon" src="' + s.mech.img + '" alt="">'
      : (s.no === 1
        ? '<img class="mech-icon" src="' + ART + '/ui/home/mech_skin.webp" alt="">'
        : '<i>' + s.mech.icon + '</i>');
    return '<div class="hero' + (lock ? ' lock' : '') + '">' +
      '<div class="heroimg" style="background-image:url(\'' + thumb + '\')">' +
        '<span class="hstat">' + statusOf(s) + '</span>' +
        '<span class="hstars hero-stars" aria-label="' + starsOf(s.no) + ' 星">' +
        starRow(starsOf(s.no)) +
      '</span>' +
        '<button class="h2nav prev" data-nav="-1" title="上一个">‹</button>' +
        '<button class="h2nav next" data-nav="1" title="下一个">›</button>' +
      '</div>' +
      '<div class="heroinfo">' +
        '<div class="hirow"><em class="hname">' + s.name + '</em></div>' +
        '<div class="hirow2"><span class="hwho">' + (s.who || '') + '</span><span class="hmech"><span class="hmechicon">' + ic + '</span><em>' + s.mech.label + '</em></span></div>' +
      '</div>' +
    '</div>';
  }

  function dotsRow() {
    let h = '<div class="h2dots">';
    SCENES.forEach((s) => {
      const lock = !unlocked(s.no);
      h += '<button class="dot' + (selected === s.no ? ' on' : '') + (lock ? ' lock' : '') +
        '" data-dot="' + s.no + '" title="' + s.name + '"></button>';
    });
    return h + '</div>';
  }

  // 让「顶部四图标」与「街坊委托面板」等宽、随画幅等比缩放；面板高度主导、按底图比例(1221:1797)定宽
  function layoutRail() {
    const sec = overlay.querySelector('.home2');
    const mainBox = overlay.querySelector('.h2main');
    if (!sec || !mainBox) return;
    const ratio = 1776 / 2368;
    const viewportW = sec.clientWidth || window.innerWidth;
    let w = Math.min((mainBox.clientHeight || 0) * ratio, viewportW * 0.45);
    w = Math.max(100, Math.min(470, w) * 0.98);   // 街坊委托面板再放大，内部字号/排布保持不动
    sec.style.setProperty('--railW', w + 'px');
    sec.style.setProperty('--railH', (w / ratio) + 'px');
  }

  function showHome() {
    window.__prepOpen = false;
    if (window.__closeWaveShop) window.__closeWaveShop();
    if (window.__bgm) window.__bgm('office');
    ensureScene(selected);
    const sel = SCENES.find((s) => s.no === selected) || SCENES[0];
    overlay.style.display = 'grid';
    overlay.classList.add('home-mode');
    mainEl.classList.add('home-mode');
    overlay.innerHTML =
      '<section class="home2">' +
        '<div class="h2bg"></div>' +
        '<img class="h2banner" src="' + ART + '/ui/logo/logo.webp" alt="灭蚊事务所">' +
        '<div class="h2ui">' +
          '<div class="h2top">' +
            '<span class="res" title="事务所资金"><img class="res-i" src="' + ART + '/ui/home/icon_fund.webp" alt=""><em>' + fundOf() + '</em></span>' +
            '<span class="res" title="声望"><img class="res-i" src="' + ART + '/ui/home/icon_rep.webp" alt=""><em>' + repOf() + '</em></span>' +
            '<button class="h2tbtn" id="h2sign" title="签到"><img src="' + ART + '/ui/home/btn_sign.webp" alt="签到"></button>' +
            '<button class="h2tbtn" id="h2gear" title="设置"><img src="' + ART + '/ui/home/btn_gear.webp" alt="设置"></button>' +
          '</div>' +
          '<div class="h2main">' +
            '<div class="h2panel">' +
              '<div class="h2list">' + heroCard(sel) + dotsRow() + '</div>' +
              '<button class="h2go" id="h2go"' + (unlocked(sel.no) ? '' : ' disabled') + '>' +
                '<img src="' + ART + '/ui/home/btn_go.webp" alt="">' +
                (unlocked(sel.no) ? '接受委托 · 前往' + sel.name : '尚未解锁') +
              '</button>' +
              '<div class="h2func">' +
        '<button data-f="tool"><img src="' + ART + '/ui/home/fn_tool.webp" alt=""><em>工具升级</em></button>' +
                '<button data-f="item"><img src="' + ART + '/ui/home/fn_shop.webp" alt=""><em>道具商店</em></button>' +
                '<button data-f="moss"><img src="' + ART + '/ui/home/fn_moss.webp" alt=""><em>蚊种图鉴</em></button>' +
                '<button data-f="file"><img src="' + ART + '/ui/home/fn_file.webp" alt=""><em>客户档案</em></button>' +
              '</div>' +
            '</div>' +
          '</div>' +
      '</div>' +
      '</section>';

    // 切换场景：左右箭头 / 圆点
    const moveSel = (dir) => {
      const i = SCENES.findIndex((x) => x.no === selected);
      const n = (i + dir + SCENES.length) % SCENES.length;
      selected = SCENES[n].no;
      showHome();
    };
    overlay.querySelectorAll('.h2nav').forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); moveSel(Number(b.dataset.nav)); };
    });
    overlay.querySelectorAll('.dot').forEach((b) => {
      b.onclick = () => { selected = Number(b.dataset.dot); showHome(); };
    });
    // 接受委托 → 进入守夜（切夜晚 BGM）
    overlay.querySelector('#h2go').onclick = () => {
      const sc = SCENES.find((s) => s.no === selected);
      if (!sc || !unlocked(sc.no)) return;
      if (window.__bgm) window.__bgm('night');
      window.__prepScene = sc;
      ensureScene(sc.no);
      exitHomeMode();
      applyChapter(sc.no);
      if (window.__showPrep) window.__showPrep(); else reset();
    };
    // 设置
    overlay.querySelector('#h2gear').onclick = () => window.__showSettings();
    // 签到（每日一次）
    const signBtn = overlay.querySelector('#h2sign');
    if (signedToday()) signBtn.classList.add('signed');
    signBtn.onclick = () => {
      if (signedToday()) { toast('今天已经签过啦，明天再来~'); return; }
      try { localStorage.setItem('mosq.coins', String(fundOf() + 20)); } catch (e) {}
      try { localStorage.setItem('mosq.signDate', todayStr()); } catch (e) {}
      showHome();
      toast('签到成功 · 事务所资金 +20');
    };
    // 底部功能栏
    const names = { tool: '工具升级', item: '道具图鉴', moss: '蚊种图鉴', file: '客户档案' };
    overlay.querySelectorAll('.h2func button').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.f === 'tool' && window.__openToolUpgrade) { window.__openToolUpgrade(); return; }
        toast(names[b.dataset.f] + ' · 建设中');
      };
    });

    layoutRail();
    requestAnimationFrame(layoutRail);
  }

  window.__showHome = showHome;

  // 战斗页点左上角招牌：放弃本局，回到事务所首页
  const logoEl = document.querySelector('header b');
  if (logoEl) {
    logoEl.title = '返回事务所';
    logoEl.addEventListener('click', () => {
      if (!running) return;
      running = false;
      paused = false;
      showHome();
    });
  }

  function exitHomeMode() {
    overlay.classList.remove('home-mode');
    mainEl.classList.remove('home-mode');
  }

  // ---------- 局内金币：每局从 0 开始，结算时折算成资金 ----------
  const COIN_KEY = 'mosq.coins';
  const _resetCoins = reset;
  reset = function () {
    _resetCoins();
    coins = 0;   // 局内金币每局清零
  };

  // ---------- 结算：记录星级 + 资金 + 声望 ----------
  const _endStars = end;
  end = function (win) {
    _endStars(win);
    const st = window.__lastStars || 0;
    // 资金：把本局折算收益（结算页预算好）写入资金
    const fundGain = Math.max(0, Math.round(window.__fundGain || 0));
    if (fundGain > 0) { try { localStorage.setItem(COIN_KEY, String(fundOf() + fundGain)); } catch (e) {} }
    // 声望
    const repGain = Math.max(0, (window.__repGain != null) ? window.__repGain : (win ? ([0, 2, 5, 8, 12, 18][Math.min(MAXSTAR, st)] || 0) : 0));
    if (repGain > 0) { try { localStorage.setItem('mosq.rep', String(repOf() + repGain)); } catch (e) {} }
    // 星级进度
    if (win && st > 0) {
      const old = starsOf(current);
      if (st > old) { progress[current] = { stars: st }; saveProgress(); }
    }
    // 结算页按钮由 gameplay-result 自绘，这里不再覆盖
  };

  const pinchBtn = document.createElement('button');
  pinchBtn.id = 'pinchBtn';
  pinchBtn.setAttribute('aria-label', '轻捏攻击');
  pinchBtn.innerHTML = '<img src="assets/art/ui/combat/pinch_btn.webp" alt="轻捏">';
  mainEl.appendChild(pinchBtn);
  // 轻捏按键保持原样；点击时把「画面中可移动的工具」临时换成轻捏图并捏死一只
  pinchBtn.onclick = () => {
    if (!running || paused) return;
    if (visualTime < (window.__pinchReady || 0)) return;   // 轻捏独立冷却，不影响拍键
    window.__pinchReady = visualTime + CONFIG.cooldownHand;
    window.__pinchFlash = visualTime + 0.4;
    const pinchR = CONFIG.handRadius - 2;   // 比手拍判定略小，强调精准
    const target = enemies.filter(e => !e.dead && Math.hypot(e.x-hand.x,e.y-hand.y) <= pinchR)
      .sort((a,b) => Math.hypot(a.x-hand.x,a.y-hand.y)-Math.hypot(b.x-hand.x,b.y-hand.y))[0];
    if (!target) { say('轻捏落空'); return; }
    target.hp--;                          // 每捏一下只掉一滴血
    if (window.__squish) window.__squish();
    if (target.hp <= 0) {
      die(target);
      const idx = enemies.indexOf(target);  // 就地移除，避免重赋值问题
      if (idx >= 0) enemies.splice(idx, 1);
      if (target.type !== 3) say('轻捏命中');   // 炸弹蚊保留爆炸提示
    } else {
      say('装甲裂开了，再捏几下');
    }
  };
  const goals = document.createElement('aside');
  goals.id = 'serviceGoals';
  goals.innerHTML = '<b>服务目标</b><div class="goal-lines"></div>';
  mainEl.appendChild(goals);
  const waveHud = document.querySelector('.wavedots');
  const previousDraw = draw;
  let goalState = '';
  draw = function () {
    previousDraw();
    if (!running) return;
    const state = [wave, kills, Math.round(sleep), wrong, window.__bites || 0].join(':');
    if (state === goalState) return;
    goalState = state;
    // 顶部五段波次：与真实波次相连，当前处于第几波就点亮几段
    const totalWaves = window.__currentChapter === 1 ? 5 : CONFIG.waves.count;
    const filled = Math.min(5, Math.max(0, wave));
    waveHud.innerHTML = '<div class="wavebar">' + Array(totalWaves).fill(0).map((_, i) => '<i class="' + (i < filled ? 'fill' : '') + '"></i>').join('') + '</div>' +
      '<span class="wavelabel">第 ' + wave + ' / ' + totalWaves + ' 波</span>';
    const __bx = window.__bites || 0;
    // 完成委托不再一开始就打钩；能明确判定失败的（误伤/被咬/失败）直接打叉
    const gState = { sleep: sleep, kills: kills, wrong: wrong, bites: __bx };
    goals.querySelector('.goal-lines').textContent =
      (window.__SERVICE_GOALS || []).map((g) => (g.ok(gState) ? '☑ ' : '□ ') + g.text).join('\n');
  };

  // ---------- 启动 ----------
  applyChapter(1);
  // 默认选中：最靠后的"已解锁但未满星"场景，否则最后一个已解锁场景
  const cand = SCENES.find((s) => unlocked(s.no) && starsOf(s.no) < MAXSTAR);
  selected = cand ? cand.no : (SCENES.filter((s) => unlocked(s.no)).pop() || SCENES[0]).no;
  showHome();

  // 画幅变化时重算右侧栏宽度（保证顶栏与面板等宽、面板不变形）
  if (window.ResizeObserver) {
    new ResizeObserver(() => { if (overlay.classList.contains('home-mode')) layoutRail(); }).observe(mainEl);
  }
  window.addEventListener('resize', () => { if (overlay.classList.contains('home-mode')) layoutRail(); });

  // ---------- 样式 ----------
  const style = document.createElement('style');
  style.textContent = `
  /* 首页全屏化：覆盖 ui-skin 的卡片外框 */
  #overlay.home-mode{
    inset:0!important; padding:0!important; background:#0a0f18!important;
    place-items:stretch!important; align-content:stretch!important;
    overflow:hidden!important; backdrop-filter:none!important;
  }
  main.home-mode header,
  main.home-mode #sleeprow,
  main.home-mode #sleepbar,
  main.home-mode #msg,
  main.home-mode #stick,
  main.home-mode #hit,
  main.home-mode nav{display:none!important}
  #overlay section.home2{
    position:absolute!important; inset:0!important; width:100%!important; height:100%!important;
    max-width:none!important; margin:0!important; padding:0!important; border:0!important; border-image:none!important;
    background:none!important; box-shadow:none!important; border-radius:0!important;
    display:block!important; overflow:hidden; box-sizing:border-box; container-type:size;
  }
  /* 抵消 ui-skin 的 #overlay section>div 通用规则 */
  #overlay.home-mode section.home2 > div{
    letter-spacing:normal!important; color:inherit!important; font-size:initial!important;
  }

  #overlay.home-mode .home2 .h2bg{position:absolute; inset:0;
    background:url(assets/art/ui/home/office_skyline.webp) center/cover no-repeat}
  #overlay.home-mode .home2 .h2bg::after{content:''; position:absolute; inset:0;
    background:linear-gradient(90deg,rgba(6,10,18,0) 40%,rgba(6,10,18,.55) 100%)}
  /* 左上角事务所招牌（复用开场 Logo） */
  #overlay.home-mode .home2 .h2banner{position:absolute; left:clamp(8px,1.5cqw,20px); top:clamp(6px,1.2cqh,14px);
    width:clamp(92px,16cqw,200px); height:auto; z-index:3; pointer-events:none;
    filter:drop-shadow(0 6px 14px rgba(0,0,0,.55))}

  /* 弹性 UI 容器：顶栏 + 右侧纸板 */
  #overlay.home-mode .home2 .h2ui{position:absolute; inset:0; z-index:2; box-sizing:border-box;
    display:flex; flex-direction:column; gap:clamp(4px,1.2cqh,10px); font-family:var(--font-display);
    padding:clamp(8px,1.8cqh,18px) clamp(10px,2cqw,26px)}

  /* 顶栏资源（右对齐） */
  #overlay.home-mode .home2 .h2top{flex:0 0 auto; display:grid; grid-template-columns:minmax(0,72px) minmax(0,64px) auto auto; justify-content:end; align-items:center;
    width:var(--railW, auto); margin-left:auto; gap:clamp(1px,.25cqw,3px); overflow:visible}
  #overlay.home-mode .home2 .h2top > *{min-width:0; justify-self:stretch}
  #overlay.home-mode .home2 .res{display:flex; align-items:center; justify-content:center; gap:clamp(1px,.25cqw,3px);
    position:relative; width:100%; min-width:0; overflow:visible; box-sizing:border-box;
    padding:clamp(2px,.4cqh,4px) clamp(3px,.55cqw,7px) clamp(2px,.4cqh,4px) clamp(12px,2.3cqw,22px);
    border-radius:999px; background:rgba(30,22,12,.55); border:2px solid rgba(122,86,42,.92);
    box-shadow:0 2px 0 rgba(60,40,18,.55), inset 0 1px 0 rgba(255,236,190,.18);
    color:#ffe9a8!important; font-family:var(--font-display); font-size:clamp(9px,1.5cqh,13px)!important}
  #overlay.home-mode .home2 .res .res-i{position:absolute; left:clamp(-9px,-1.1cqw,-4px); top:50%; transform:translateY(-50%);
    height:clamp(22px,4.2cqh,34px); width:auto; display:block; flex:0 0 auto; margin:0;
    filter:drop-shadow(0 2px 2px rgba(0,0,0,.6)); z-index:2}
  /* 给第二枚徽章的外挑部分单独留位，不拉开签到、设置。 */
  #overlay.home-mode .home2 .res + .res{margin-left:12px;width:calc(100% - 12px)}
  #overlay.home-mode .home2 .res em{font-style:normal; min-width:0; text-align:center; overflow:hidden;
    font-variant-numeric:tabular-nums; text-shadow:0 1px 0 rgba(0,0,0,.5)}
  #overlay.home-mode .home2 .h2tbtn{width:clamp(23px,4.6cqh,36px); height:auto; aspect-ratio:1; padding:0!important; min-width:0;
    display:grid; place-items:center; background:none!important; border:0!important; box-shadow:none!important}
  #overlay.home-mode .home2 .h2tbtn img{height:clamp(21px,4.3cqh,34px); width:auto; display:block; max-width:100%;
    filter:drop-shadow(0 2px 2px rgba(0,0,0,.45)); transition:transform .08s}
  #overlay.home-mode .home2 .h2tbtn:active{transform:translateY(2px)}
  #overlay.home-mode .home2 .h2tbtn.signed{filter:grayscale(.6); opacity:.65}

  /* 右侧「街坊委托」纸板：含列表 + 前往 + 底部功能按钮 */
  #overlay.home-mode .home2 .h2main{flex:1 1 auto; min-height:0; display:flex; justify-content:flex-end}
  #overlay.home-mode .home2 .h2panel{width:var(--railW, clamp(150px,38cqw,420px)); height:var(--railH,100%); box-sizing:border-box; min-height:0; position:relative;
    display:flex; flex-direction:column; gap:clamp(3px,.8cqh,7px);
    /* 底图自带透明边缘；内容只占中间的纸面，而不是整张 PNG。 */
    padding:calc(var(--railH) * .18) calc(var(--railW) * .18) calc(var(--railH) * .145);
    border:0; border-radius:0;
    background:url(assets/art/ui/home/panel_board.webp) center/100% 100% no-repeat;
    filter:drop-shadow(0 10px 20px rgba(0,0,0,.45))}
  #overlay.home-mode .home2 .h2list{flex:1 1 auto; min-height:0; display:flex; flex-direction:column;
    gap:clamp(3px,1cqh,8px); overflow:hidden}

  /* 单张大卡：图像为视觉中心 */
  #overlay.home-mode .home2 .hero{flex:1 1 auto; min-height:0; display:flex; flex-direction:column;
    border-radius:clamp(9px,1.6cqh,14px); overflow:hidden; background:#fffaf0;
    border:2px solid #b89b6e; box-shadow:0 2px 0 #c9b088, inset 0 0 0 1px rgba(255,255,255,.55)}
  #overlay.home-mode .home2 .heroimg{position:relative; flex:1 1 auto; min-height:0;
    background-size:cover; background-position:center; background-color:#2a2116}
  #overlay.home-mode .home2 .hero-stars{position:absolute; left:50%; bottom:clamp(6px,1.4cqh,13px); z-index:2;
    transform:translateX(-50%); display:flex; align-items:center; gap:0; padding:0;
    background:none; border:0; border-radius:0; filter:drop-shadow(0 2px 3px rgba(0,0,0,.72))}
  #overlay.home-mode .home2 .heroimg .hero-stars img{width:clamp(10.2px,2.16cqw,19.2px); height:auto; aspect-ratio:1; object-fit:contain; display:block}
  #overlay.home-mode .home2 .hero-stars img.off,
  #overlay.home-mode .home2 .hstars img.off,
  #serviceGoals img.off{opacity:.5}
  #overlay.home-mode .home2 .hstars{display:flex; align-items:center; gap:1px; line-height:1; flex:0 0 auto}
  #overlay.home-mode .home2 .hstars img{width:clamp(9px,1.4cqw,15px); height:auto; aspect-ratio:1; object-fit:contain; display:block}
  #overlay.home-mode .home2 .hero.lock .heroimg{filter:grayscale(.6) brightness(.9)}
  #overlay.home-mode .home2 .hstat{position:absolute; top:clamp(4px,.8cqh,8px); left:clamp(4px,.8cqh,8px);
    padding:1px 8px; border-radius:999px; font-size:clamp(9px,1.7cqh,11px); color:#5a3208;
    background:rgba(255,236,190,.94); border:2px solid #7a4a12; box-shadow:0 2px 0 rgba(0,0,0,.3)}
  #overlay.home-mode .home2 .h2nav{position:absolute; top:50%; transform:translateY(-50%);
    width:clamp(24px,4.6cqh,34px); height:clamp(24px,4.6cqh,34px); border-radius:999px;
    display:grid; place-items:center; padding:0!important; line-height:1;
    background:rgba(20,14,8,.5)!important; border:2px solid rgba(255,236,190,.5)!important;
    color:#ffe9a8!important; font-size:clamp(15px,3cqh,22px); box-shadow:none!important}
  #overlay.home-mode .home2 .h2nav.prev{left:clamp(4px,.8cqh,8px)}
  #overlay.home-mode .home2 .h2nav.next{right:clamp(4px,.8cqh,8px)}
  #overlay.home-mode .home2 .h2nav:active{transform:translateY(-50%) scale(.9)}
  #overlay.home-mode .home2 .heroinfo{flex:0 0 auto; padding:clamp(4px,1cqh,9px) clamp(6px,1.4cqw,12px);
    display:flex; flex-direction:column; gap:1px; background:#fffaf0; border-top:2px solid #e2cfa6}
  #overlay.home-mode .home2 .hirow{display:flex; align-items:center; justify-content:space-between; gap:6px}
  #overlay.home-mode .home2 .hname{font-style:normal; font-family:var(--font-display); font-size:clamp(9px,2.4cqw,17px); color:#5b3d22;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0}
  #overlay.home-mode .home2 .hstars{display:flex; gap:1px; font-size:clamp(17px,3.6cqw,32px); line-height:1; flex:0 0 auto}
  #overlay.home-mode .home2 .hstars .st{color:#cdbb98}
  #overlay.home-mode .home2 .hstars .st.on{color:#f2b43a; text-shadow:0 1px 0 #a06a1e}
  #overlay.home-mode .home2 .hirow2{display:flex; align-items:center; justify-content:space-between; gap:6px;
    font-size:clamp(9px,1.7cqh,12px); color:#8a6a48; font-family:var(--font-display)}
  #overlay.home-mode .home2 .hwho{white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0}
  #overlay.home-mode .home2 .hmech{display:flex; align-items:center; gap:clamp(3px,.6cqw,7px); flex:0 0 auto; white-space:nowrap}
  #overlay.home-mode .home2 .hmechicon{width:clamp(22px,4.4cqw,34px); height:clamp(22px,4.4cqw,34px); display:grid; place-items:center; flex:0 0 auto}
  #overlay.home-mode .home2 .hmechicon img{width:100%; height:100%; object-fit:contain}
  #overlay.home-mode .home2 .hmech em{font-style:normal; font-size:clamp(8px,1.8cqw,12px); color:#7a5c3a; line-height:1.05}
  #overlay.home-mode .home2 .hmech .smech-i{height:100%; width:auto}
  #overlay.home-mode .home2 .hmech i{font-style:normal; font-size:clamp(19px,4.2cqh,31px); line-height:1}
  #overlay.home-mode .home2 .heroimg .hstat{font-size:clamp(8px,1.7cqw,11px)}
  #overlay.home-mode .home2 .hname{font-size:clamp(9px,2.2cqw,16px)}
  #overlay.home-mode .home2 .hwho{font-size:clamp(8px,1.7cqw,12px)}
  #overlay.home-mode .home2 .hmech{gap:clamp(2px,.45cqw,5px)}
  #overlay.home-mode .home2 .hmech em{font-size:clamp(8px,1.8cqw,12px)}
  #overlay.home-mode .home2 .hmech img.mech-icon{width:clamp(21px,4.5cqw,32px); height:clamp(21px,4.5cqw,32px)}
  #overlay.home-mode .home2 .h2dots{display:flex; justify-content:center; flex:0 0 auto; gap:6px; padding:2px 0}
  #overlay.home-mode .home2 .dot{width:clamp(9px,1.9cqh,12px); height:clamp(9px,1.9cqh,12px); border-radius:999px;
    padding:0!important; min-width:0; flex:0 0 auto;
    background:rgba(90,60,30,.35)!important; border:2px solid rgba(122,86,42,.85)!important; box-shadow:none!important}
  #overlay.home-mode .home2 .dot.on{background:#e8b85a!important; border-color:#7a4a12!important;
    box-shadow:0 0 6px rgba(232,184,90,.85)!important}
  #overlay.home-mode .home2 .dot.lock{background:rgba(90,60,30,.18)!important; border-style:dashed!important}

  #overlay.home-mode .home2 .srow{display:flex; align-items:center; gap:clamp(5px,1cqw,10px); width:100%; box-sizing:border-box;
    padding:clamp(3px,.7cqh,6px) clamp(6px,1cqw,10px)!important; border-radius:12px; text-align:left;
    background:#fffaf0!important; border:2px solid #d8c39b!important; box-shadow:0 2px 0 #c9b088!important;
    color:#4a3418!important; transition:transform .08s; font:inherit}
  #overlay.home-mode .home2 .srow:active{transform:translateY(2px)}
  #overlay.home-mode .home2 .srow.sel{background:#fff4d8!important; border-color:#e0a94e!important;
    box-shadow:0 2px 0 #cf9a3e,0 0 0 3px rgba(242,214,147,.5)!important}
  #overlay.home-mode .home2 .srow.lock{filter:grayscale(.5); opacity:.78}
  #overlay.home-mode .home2 .sthumb{width:clamp(28px,7cqh,50px); height:clamp(20px,5.4cqh,34px); border-radius:7px; flex:0 0 auto;
    background-size:cover; background-position:center; border:2px solid #b89b6e}
  #overlay.home-mode .home2 .sbody{display:flex; flex-direction:column; gap:1px; flex:1 1 auto; min-width:0; overflow:hidden}
  #overlay.home-mode .home2 .stop{display:flex; align-items:center; justify-content:space-between; gap:6px}
  #overlay.home-mode .home2 .sname{font-style:normal; font-family:var(--font-display); font-size:clamp(9px,2.4cqh,15px); color:#5b3d22;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; min-width:0}
  #overlay.home-mode .home2 .sstat{flex:0 0 auto; font-family:var(--font-display); font-size:clamp(8px,1.9cqh,12px); color:#cf9a3e}
  #overlay.home-mode .home2 .srow.lock .sstat{color:#9a8a72}
  #overlay.home-mode .home2 .smeta{display:flex; align-items:center; gap:clamp(4px,1cqw,8px); overflow:hidden}
  #overlay.home-mode .home2 .sstars{display:flex; gap:1px; font-size:clamp(8px,1.7cqh,12px); line-height:1; flex:0 0 auto}
  #overlay.home-mode .home2 .sstars .st{color:#cdbb98}
  #overlay.home-mode .home2 .sstars .st.on{color:#f2b43a; text-shadow:0 1px 0 #a06a1e}
  #overlay.home-mode .home2 .smech{display:flex; align-items:center; gap:3px; font-size:clamp(8px,1.6cqh,11px); color:#8a6a48;
    font-family:var(--font-display); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0}
  #overlay.home-mode .home2 .smech i{font-style:normal; flex:0 0 auto}
  #overlay.home-mode .home2 .smech-i{height:clamp(11px,2.1cqh,16px); width:auto; display:block; flex:0 0 auto}

  /* 前往按钮 */
  #overlay.home-mode .home2 .h2go{flex:0 0 auto; margin-top:clamp(2px,.8cqh,5px); width:100%!important; box-sizing:border-box;
    padding:clamp(6px,1.6cqh,12px) 8px!important; border-radius:clamp(9px,1.6cqh,14px);
    font-family:var(--font-display); font-size:clamp(11px,2.5cqh,18px); font-weight:400; color:#5a3208!important;
    background:linear-gradient(180deg,#fff2c8,#f7c94f)!important; border:3px solid #b06a1e!important;
    box-shadow:0 4px 0 #6f430f,inset 0 3px 0 rgba(255,255,255,.6),inset 0 -6px 10px rgba(150,90,20,.3);
    display:flex; align-items:center; justify-content:center; gap:clamp(3px,.7cqw,7px);
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
  #overlay.home-mode .home2 .h2go img{width:clamp(23px,4.6cqh,35px); height:clamp(18px,3.5cqh,28px); object-fit:contain; flex:0 0 auto}
  #overlay.home-mode .home2 .h2go:active{transform:translateY(3px); box-shadow:0 1px 0 #6f430f}
  #overlay.home-mode .home2 .h2go:disabled{filter:grayscale(.6); opacity:.6}

  /* 底部功能按钮（并入纸板） */
  #overlay.home-mode .home2 .h2func{flex:0 0 auto; width:100%; box-sizing:border-box;
    display:grid; grid-template-columns:repeat(4,1fr); gap:clamp(3px,.8cqw,7px);
    margin-top:clamp(6px,2.4cqh,16px)}
  #overlay.home-mode .home2 .h2func button{position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:clamp(1px,.25cqh,3px);
    min-width:0; box-sizing:border-box;
    padding:clamp(2px,.7cqh,6px) 1px!important; border-radius:clamp(8px,1.4cqh,12px); background:rgba(245,234,209,.96)!important;
    border:2px solid #6b4a2a!important; box-shadow:0 2px 0 rgba(0,0,0,.3)!important; color:#5b3d22!important;
    font-family:var(--font-display); font-size:11px}
  #overlay.home-mode .home2 .h2func button:active{transform:translateY(2px)}
  #overlay.home-mode .home2 .h2func button img{width:clamp(23px,4.3cqh,33px); height:clamp(22px,4cqh,31px); object-fit:contain; display:block}
  @container (max-width:520px){
    #overlay.home-mode .home2 .h2top{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto auto}
    #overlay.home-mode .home2 .h2tbtn{width:22px}
    #overlay.home-mode .home2 .h2tbtn img{height:20px}
    #overlay.home-mode .home2 .res{padding-left:11px;font-size:8px!important}
    #overlay.home-mode .home2 .res .res-i{height:21px}
    #overlay.home-mode .home2 .h2func button img{width:20px;height:19px}
    #overlay.home-mode .home2 .h2func button em{font-size:7px}
    #overlay.home-mode .home2 .h2go{font-size:clamp(9px,2.2cqh,13px)}
    #overlay.home-mode .home2 .h2go img{width:20px;height:17px}
  }
  #overlay.home-mode .home2 .h2func button em{font-style:normal; font-size:clamp(7px,1.15cqw,10px); font-family:var(--font-display);
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%}

  /* toast */
  #h2toast{position:absolute; left:50%; bottom:12%; z-index:50;
    transform:translateX(-50%) translateY(10px); opacity:0; transition:.25s; pointer-events:none;
    padding:10px 18px; border-radius:12px; background:rgba(12,20,34,.92); color:#ffe9a8; font-size:14px;
    border:2px solid #16283a}
  #h2toast.show{opacity:1; transform:translateX(-50%) translateY(0)}

  #serviceGoals{display:none}
  main.playing #serviceGoals{display:block;position:absolute;left:clamp(8px,2cqw,24px);top:clamp(62px,11cqh,92px);z-index:12;width:max-content;max-width:min(72cqw,340px);box-sizing:border-box;padding:8px 10px;border:2px solid #caa96b;border-radius:12px;background:rgba(17,29,44,.78);color:#ffe7b0;font-family:var(--font-display);white-space:pre;pointer-events:none}
  main.playing #serviceGoals>b{font-size:clamp(10px,1.8cqh,15px)}
  main.playing #serviceGoals .goal-stars{display:flex;gap:0;margin:3px 0}
  main.playing #serviceGoals .goal-stars img{width:clamp(16px,2.7cqh,25px);height:auto}
  main.playing #serviceGoals .goal-lines{font-size:clamp(8px,1.4cqh,11px);line-height:1.6;color:#dce5d6}

  /* 战斗 HUD：摇杆左下、捏击右侧、拍击右下，道具槽悬浮在底部。 */
  #pinchBtn{display:none}
  main.playing #pinchBtn{display:block;position:absolute;right:clamp(12px,3cqw,34px);bottom:clamp(118px,20cqh,178px);z-index:12;
    width:clamp(58px,10cqh,92px);height:clamp(58px,10cqh,92px);padding:0;border:0;background:transparent;box-shadow:none;
    outline:none!important;-webkit-tap-highlight-color:transparent!important;border-radius:50%!important}
  main.playing #pinchBtn:focus,main.playing #pinchBtn:active,#pinchBtn:focus,#pinchBtn:active{outline:none!important;box-shadow:none!important;border:0!important;background:transparent!important;transform:none!important}
  main.playing #pinchBtn img{width:100%;height:100%;object-fit:contain;display:block}
  main.playing #hit{left:auto!important;right:clamp(8px,1.8cqw,22px)!important;bottom:clamp(10px,2cqh,20px)!important;
    width:clamp(104px,18cqh,156px)!important;height:clamp(104px,18cqh,156px)!important;border-radius:50%!important;
    padding:0!important;font-size:clamp(24px,4.5cqh,40px)!important}
  main.playing.lefty #stick{left:clamp(10px,2cqw,24px)!important;right:auto!important;bottom:clamp(10px,2cqh,20px)!important}
  main.playing #slots{position:absolute;left:50%;bottom:clamp(12px,2cqh,22px);transform:translateX(-50%);z-index:12;
    display:flex;gap:clamp(5px,1cqw,12px);width:min(34%,340px);pointer-events:auto}
  main.playing #slots .slotbtn{min-height:clamp(66px,12cqh,102px);border-radius:12px;background:rgba(22,38,51,.88);border:2px solid #c69e5c;
    color:#ffe7b0;box-shadow:0 3px 0 #563a22;font-size:clamp(9px,1.5cqh,12px)}
  main.playing #slots .slotbtn img{width:clamp(27px,4.8cqh,42px);height:clamp(27px,4.8cqh,42px)}
  main.playing nav{position:absolute;inset:auto 0 0;z-index:11;pointer-events:none;background:transparent!important;padding:0!important}
  main.playing nav>#tool,main.playing nav>#upgrade,main.playing nav>#lure{display:none!important}
  main.playing #sleepbar{height:12px;border-radius:10px}
  main.playing #sleeprow{position:absolute;top:8px;left:50%;transform:translateX(-50%);width:min(42%,410px);z-index:10}
  main.playing header{position:absolute;inset:0 0 auto;z-index:10;height:52px;padding:6px 14px;background:rgba(10,20,38,.55)!important}
  main.playing header > b{font-size:clamp(13px,2.4cqh,22px)}
  main.playing #hudright{margin-left:auto}
  main.playing #pauseBtn,main.playing #setBtn{pointer-events:auto}
  main.playing #coinhud{padding:4px 12px;border-radius:999px;background:rgba(20,24,40,.68);border:1px solid #c49b53}
  main.playing #hit::after{content:'拍';display:block;font-family:var(--font-display);font-size:clamp(22px,4.2cqh,38px);color:#fff0c9}
  main.playing #hit{font-size:0!important}
  #overlay.home-mode .home2 .h2panel{width:var(--railW,clamp(150px,36cqw,420px));overflow:hidden;gap:clamp(2px,.5cqh,5px);padding:calc(var(--railH) * .12) calc(var(--railW) * .12) calc(var(--railH) * .095);margin-top:clamp(2px,.7cqh,5px)}
  /* 面板整体收窄后，内容改用满宽，避免按钮文字/功能键被裁掉 */
  #overlay.home-mode .home2 .h2list,#overlay.home-mode .home2 .h2go,#overlay.home-mode .home2 .h2func{width:100%!important;margin-left:0!important;margin-right:0!important}
  /* 面板内所有组件整体下移一点（上内边距加大、下内边距缩小）。 */
  #overlay.home-mode .home2 .h2panel{padding-top:calc(var(--railH) * .128)!important;padding-bottom:calc(var(--railH) * .058)!important}
  /* 主标题单独下移一点、靠近副标题，但副标题不动，二者仍留小空隙。 */
  #overlay.home-mode .home2 .hname{transform:translateY(clamp(1px,.5cqh,4px))}
  #overlay.home-mode .home2 .heroinfo{min-height:clamp(31px,7cqh,54px);padding:clamp(3px,.6cqh,7px) clamp(4px,.7cqw,8px)}
  #overlay.home-mode .home2 .hwho{font-size:clamp(7px,1.3cqw,10px)!important;line-height:1.05}
  #overlay.home-mode .home2 .hmechicon{width:clamp(19px,4cqw,31px)!important;height:clamp(19px,4cqw,31px)!important;transform:translate(-2px,-2px)}
  #overlay.home-mode .home2 .hmech em{font-size:clamp(7px,1.3cqw,10px)!important;line-height:1.05}
  /* 顶栏右侧四个组件整体往左下轻移 */
  #overlay.home-mode .home2 .h2top{transform:translate(clamp(-12px,-1.6cqw,-5px),clamp(3px,.9cqh,7px))}
  #overlay.home-mode .home2 .hero{min-width:0}
  /* 图像占据卡面主体，信息条按内容自适应，字体随画幅缩小不溢出 */
  #overlay.home-mode .home2 .heroimg{flex:1 1 auto;min-height:clamp(52px,19cqh,150px)}
  #overlay.home-mode .home2 .heroinfo{flex:0 0 auto;min-height:0;padding:clamp(2px,.4cqh,5px) clamp(4px,.7cqw,8px);gap:0;overflow:hidden}
  #overlay.home-mode .home2 .hirow{margin:0}
  #overlay.home-mode .home2 .hirow2{font-size:clamp(7px,1.3cqw,10px);margin:0}
  #overlay.home-mode .home2 .hname{font-size:clamp(8px,1.75cqw,13px);line-height:1.1}
  #overlay.home-mode .home2 .hmechicon{width:clamp(15px,3cqw,24px);height:clamp(15px,3cqw,24px)}
  #overlay.home-mode .home2 .hmech em{font-size:clamp(7px,1.3cqw,10px)}
  #overlay.home-mode .home2 .h2func{gap:clamp(2px,.45cqw,4px);margin-top:clamp(3px,1.2cqh,9px)}
  #overlay.home-mode .home2 .h2func button{padding-left:0!important;padding-right:0!important}
  #overlay.home-mode .home2 .h2go{font-size:clamp(9px,1.7cqw,13px);margin-top:clamp(2px,.6cqh,5px);padding-left:4px!important;padding-right:4px!important}
  @container (max-width:680px){
    main.playing #slots{width:38%;left:50%;gap:3px}
    main.playing #slots .slotbtn{padding:3px 1px!important}
    main.playing #hit{width:92px!important;height:92px!important}
    main.playing #pinchBtn{width:54px;height:54px;bottom:108px}
  }
  `;
  document.head.append(style);
})();
