// 结算页（守夜完成 / 守夜失败）
// 结算资金/声望与解锁提示；易碎品赔偿从资金扣除；按钮为「再来一次 / 下一夜(已通关且下一夜已解锁时) / 回事务所」。
(function () {
  let maxCombo = 0;

  const _update = update;
  update = function (dt) {
    _update(dt);
    if (combo > maxCombo) maxCombo = combo;
  };

  const _reset = reset;
  reset = function () {
    maxCombo = 0;
    window.__bites = 0;
    window.__lastStars = null;
    window.__lastWin = null;
    window.__resultStats = null;
    window.__settled = false;
    document.querySelectorAll('body > .result2').forEach(function (e) { e.remove(); });
    const m = document.querySelector('main'); if (m) m.classList.remove('result-mode');
    _reset();
  };

  const LINES = {
    3: ['我梦见自己睡在云上，一只蚊子都没有。', '这一觉太香了，明晚还点你。', '孩子一觉到天亮，连翻身都没翻。', '师傅，你是不是把蚊子全家都端了？', '我睡得连梦都没做，太奢侈了。'],
    2: ['睡得还行，就是半夜好像听见嗡嗡声。', '比上次强多了，下回还找你。', '孩子没哭，这就够了。', '整体还行，就是有一阵特别吵。'],
    1: ['睡是睡了，就是睡得不踏实。', '半夜醒了两回，你看看办吧。', '行吧，至少没被咬成筛子。', '我感觉蚊子是越拍越多。'],
    0: ['蚊子没拍完，我倒是醒了。', '师傅，你这是来练手的吧？', '这一晚，我与蚊共眠。', '下回再来试试吧。'],
  };
  const RIVER_LINES = {
    3: ['这一觉比钓鱼还舒服，一宿没听见嗡嗡声。', '师傅，您这眼力，夜里也能看清鱼漂吧？', '明晚还点你，顺便帮我看看鱼漂。', '总算没被蚊子抬走，睡得香。'],
    2: ['还行，就是半夜听见几声铃响，跟渔铃似的。', '比上回强，耳朵边清净多了。', '睡是睡着了，就是有点吵。', '行吧，至少没被咬。'],
    1: ['半睡半醒，好像还碰倒了点什么。', '半夜响了好几回，你看看办吧。', '至少没被咬成筛子。', '明晚再来一趟吧。'],
    0: ['得，我这一宿净跟蚊子作伴了。', '师傅，你这是来河边练手的吧？', '今晚我与蚊共眠，鱼也没钓着。', '下回换个准头再来试试吧。'],
  };
  const LIVING_LINES = {
    3: ['这一觉睡得真沉，客厅连点动静都没有。', '师傅好身手，拍蚊子都没碰响我的玩偶。', '明晚还点你，顺便教教我怎么绕开那几只玩偶。', '加班回来能睡这么香，值了。'],
    2: ['还行，就是好像听见货架那边响了一下。', '比上回强，至少没被嗡嗡声吵醒。', '睡是睡着了，就是某个玩偶叫了两声。', '行吧，至少没被咬。'],
    1: ['半睡半醒，总听见玩具在响。', '半夜响了好几回，你是不是拍到遥控器了？', '至少没被咬成筛子。', '明晚再来一趟吧，手稳一点。'],
    0: ['好家伙，我这一宿净听玩偶开会了。', '师傅，你这是来客厅拆家的吧？', '今晚我与嗡嗡声共眠。', '下回看准了再拍吧。'],
  };
  const MUSIC_LINES = {
    3: ['这节拍太稳了，我一觉睡到天亮，梦里都在跟着摇。', '师傅，你这诱蚊盒比我的节拍器还准！', '一宿没听见一声蚊子叫，明晚的安眠曲还点你。', '耳朵边只有节拍声，睡得比录音棚还沉。'],
    2: ['整体挺助眠的，就是中途错了一两拍把我惊了一下。', '节拍还行，就是有一下抢拍了，我差点跟着惊醒。', '睡得不错，就是回放的时候听见一声漏拍。', '不错，再多踩准几拍就更好了。'],
    1: ['拍子是踩了，可漏拍的地方跟鼓点散了似的。', '错拍有点多，我耳朵比蚊子还先醒。', '半梦半醒跟着数拍子，越数越精神。', '明晚再来吧，把拍子稳住。'],
    0: ['这节奏全乱了，我是一宿没合眼。', '师傅，你是来给我打退堂鼓的吧？', '节拍全错，今晚我与鼓点共失眠。', '下回先跟上拍子再来吧。'],
  };
  function pick(n, isRiver, isLiving, isMusic) {
    const tier = n >= 4 ? 3 : n >= 2 ? 2 : n;
    const table = isMusic ? MUSIC_LINES : (isLiving ? LIVING_LINES : (isRiver ? RIVER_LINES : LINES));
    const arr = table[tier] || table[0];
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function starCount(win) {
    if (!win) return 0;
    const goals = window.__SERVICE_GOALS || [];
    const gs = {
      win: true, sleep: sleep, kills: kills, wrong: wrong, bites: window.__bites || 0,
      broke: window.__fragileBroken || 0, gapCaught: window.__gapCaught || 0,
      bombs: window.__bombsDefused || 0, waveHits: window.__waveHits || 0,
      fishCaught: window.__fishCaught || 0, noiseHits: window.__noiseHits || 0,
      noiseSleepLost: window.__noiseSleepLost || 0, fragileComp: window.__fragileComp || 0,
      hiddenFound: window.__hiddenFound || 0, hiddenCoins: window.__hiddenCoins || 0,
      decoyHooked: window.__decoyHooked || 0,
      frogEaten: window.__frogEaten || 0, frogHooked: window.__frogHooked || 0, frogTamed: window.__frogTamed === true,
      timeLeft: window.__gunTimeLeft || 0, timedOut: window.__gunTimedOut === true,
      beatHits: window.__beatHits || 0, beatPerfect: window.__beatPerfect || 0, beatMiss: window.__beatMiss || 0,
      beatComboMax: window.__beatComboMax || 0, beatHold: window.__beatHold || 0,
    };
    if (goals.length) return goals.filter((g) => g.ok(gs)).length;
    return 1 + Number(sleep >= 60) + Number(wrong === 0) +
      Number((window.__bites || 0) === 0) + Number(maxCombo >= 20);
  }

  const STAR_ON = 'assets/art/ui/star/star_on.webp';
  const STAR_OFF = 'assets/art/ui/star/star_off.webp';
  const PANEL_WIN = 'assets/art/ui/result/win_c.webp';
  const PANEL_LOSE = 'assets/art/ui/result/lose_c.webp';

  // 台词按 0 / 1 / 2–3 / 4–5 星分档，插画按失败 / 普通通关 / 高星通关分档。
  const portraits = {
    bedroom: {win: 'assets/art/ui/pass05/bedroom-win.webp', low: 'assets/art/ui/pass05/bedroom-low.webp', lose: 'assets/art/ui/pass05/bedroom-lose.webp'},
    livingroom: {win: 'assets/art/ui/pass05/livingroom-win.webp', low: 'assets/art/ui/pass05/livingroom-low.webp', lose: 'assets/art/ui/pass05/livingroom-lose.webp'},
    river: {win: 'assets/art/ui/pass05/river-win.webp', low: 'assets/art/ui/pass05/river-low.webp', lose: 'assets/art/ui/pass05/river-lose.webp'},
    music: {win: 'assets/art/ui/pass08/music-win.webp', low: 'assets/art/ui/pass08/music-low.webp', lose: 'assets/art/ui/pass08/music-lose.webp'},
  };

  const ICONS = {
    kill: 'assets/art/ui/combat/ic_kill.webp',
    coin: 'assets/art/props/coin/coin.webp',
    sleep: 'assets/art/ui/combat/ic_sleep.webp',
    wrong: 'assets/art/ui/combat/ic_wrong.webp',
    combo: 'assets/art/ui/combat/ic_combo.webp',
    fish: 'assets/art/ui/pass05/fish.webp',
    fund: 'assets/art/ui/home/icon_fund.webp',
    rep: 'assets/art/ui/home/icon_rep.webp',
  };
  const REP_TABLE = [0, 2, 5, 8, 12, 18];
  function readNum(key) {
    try { return parseInt(window.gameSave.getItem(key) || '0', 10) || 0; } catch (e) { return 0; }
  }
  function writeNum(key, v) {
    try { window.gameSave.setItem(key, String(v)); } catch (e) {}
  }

  function statCell(icon, label, value, cls, wide) {
    return '<div class="res-stat' + (wide ? ' wide' : '') + '">' +
      '<img class="rs-ic" src="' + icon + '" alt="">' +
      '<span class="rs-lb">' + label + '</span>' +
      '<b class="rs-v ' + (cls || '') + '">' + value + '</b></div>';
  }

  const _end = end;
  end = function (win) {
    if (window.__settled) return;
    window.__settled = true;
    _end(win);

    const sc = window.__prepScene || {};
    const lvNo = sc.no || window.__currentLevel || 1;
    const levels = window.__LEVELS || [];
    const curLv = levels.find((l) => l.no === lvNo) || {};
    const isRiver = curLv.commissionId === 'river' || window.__sceneId === 'river';
    const isLiving = curLv.commissionId === 'livingroom' || window.__sceneId === 'livingroom';
    const timedGun = curLv.blackout && curLv.timeLimit > 0;
    const isMusic = curLv.commissionId === 'music' || window.__sceneId === 'music';
    const beatHits = window.__beatHits || 0;
    const beatPerfect = window.__beatPerfect || 0;
    const beatMiss = window.__beatMiss || 0;
    const beatComboMax = window.__beatComboMax || 0;
    const n = starCount(win);
    const broke = window.__fragileBroken || 0;
    const fragileComp = window.__fragileComp || 0;
    const toyComp = window.__toyComp || 0;
    const gapCaught = window.__gapCaught || 0;
    const fishCaught = window.__fishCaught || 0;
    const fishBonus = window.__fishBonus || 0;
    const noiseHits = window.__noiseHits || 0;
    const noiseSleepLost = window.__noiseSleepLost || 0;
    const timedOut = window.__endReason === 'timeout' || window.__gunTimedOut === true;
    const timeLeft = Math.max(0, window.__gunTimeLeft || 0);
    const hiddenFound = window.__hiddenFound || 0;
    const hiddenTotal = (window.__hiddenItems || []).length || (curLv.treasures || []).length;
    const showLivingRelic = isLiving && hiddenTotal > 0;
    const isHook = window.__currentTool === 'hook' || (!!window.__hookMode && window.__currentTool !== 'hand');
    // 委托结算：资金 = 基础报酬 + 星级奖励 + 金币折算 + 跳鱼薪资 - 易碎品赔偿；声望由星级决定
    const baseFund = win ? 20 : 0;
    const starFund = n * 10;
    const coinConvert = Math.round(coins * 0.3);
    const fundGain = baseFund + starFund + coinConvert + fishBonus - fragileComp - toyComp;
    const repGain = win ? (REP_TABLE[n] || 0) : 0;
    const totalFund = Math.max(0, readNum('mosq.coins') + fundGain);
    const totalRep = readNum('mosq.rep') + repGain;
    writeNum('mosq.coins', totalFund);
    writeNum('mosq.rep', totalRep);
    window.__lastFundGain = fundGain;
    window.__lastRepGain = repGain;
    window.__lastStars = n;
    window.__lastWin = !!win;
    window.__resultStats = {
      win: !!win, sleep: sleep, kills: kills, wrong: wrong, bites: window.__bites || 0,
      broke: broke, gapCaught: gapCaught, fishCaught: fishCaught, fishBonus: fishBonus,
      bombs: window.__bombsDefused || 0, waveHits: window.__waveHits || 0,
      noiseHits: noiseHits, noiseSleepLost: noiseSleepLost, fragileComp: fragileComp, toyComp: toyComp,
      toyHits: window.__toyHits || 0,
      shots: window.__gunShots || 0, hits: window.__gunHits || 0, startled: window.__gunStartled || 0,
      hiddenFound: hiddenFound, hiddenCoins: window.__hiddenCoins || 0,
      relicCount: typeof window.__relicCount === 'function' ? window.__relicCount() : 0,
      relicAll: typeof window.__relicAll === 'function' ? window.__relicAll() : false,
      timeLeft: timeLeft, timedOut: timedOut,
      beatHits: beatHits, beatPerfect: beatPerfect, beatMiss: beatMiss, beatComboMax: beatComboMax,
      beatHold: window.__beatHold || 0,
    };
    const slp = Math.ceil(Math.max(0, Math.min(100, sleep)));
    const signed = (v) => (v >= 0 ? '+' : '') + v;

    const customer=isMusic?'music':isRiver?'river':isLiving?'livingroom':'bedroom';
    const outcome=!win?'lose':n>=4?'win':'low';
    const stateImg=portraits[customer][outcome];

    const order = window.__currentOrder || 0;
    const orderTxt = order > 1 ? ' · 第 ' + order + ' 次守夜' : '';
    const nightNo = sc.night || lvNo;
    const defaultToolName = sc.tool || (isHook ? '捕蚊钩' : '手拍');
    const chapterTxt = (sc.commission || sc.name || '老巷卧室') + ' · 第 ' + nightNo + ' 夜' + orderTxt + ' · ' + defaultToolName;
    const sceneBg = (typeof ART_IMAGES !== 'undefined' && ART_IMAGES.background && ART_IMAGES.background.src) || '';
    const bgAttr = sceneBg ? ' style="--res-bg:url(\'' + sceneBg + '\')"' : '';

    const starsHtml = [0, 1, 2, 3, 4].map((i) =>
      '<img class="' + (i < n ? 'on' : 'off') + '" src="' + (i < n ? STAR_ON : STAR_OFF) + '" alt="">').join('');

    const grid = isMusic
      ? statCell(ICONS.kill, '吞掉蚊子', kills, 'good') +
        statCell(ICONS.sleep, '剩余睡眠', slp + '<i class="rs-max">/100</i>', slp >= 60 ? 'good' : 'bad') +
        statCell('assets/art/ui/field/star.webp', '完美踩拍', beatPerfect, 'good') +
        statCell(ICONS.wrong, '错漏拍', beatMiss, beatMiss > 0 ? 'bad' : 'good') +
        statCell('assets/art/ui/field/tone.webp', '最高连击', 'x' + beatComboMax, 'good') +
        statCell(ICONS.coin, '本局金币', coins, 'gold')
      : statCell(ICONS.kill, '击杀', kills, 'good') +
        statCell(ICONS.sleep, '剩余睡眠', slp + '<i class="rs-max">/100</i>', slp >= 60 ? 'good' : 'bad') +
        (isRiver
          ? statCell(ICONS.wrong, '易碎损坏', broke, broke > 0 ? 'bad' : 'good')
          : isLiving
            ? statCell(ICONS.wrong, '噪音触发', noiseHits, noiseHits > 0 ? 'bad' : 'good')
            : hiddenTotal > 0
              ? statCell('assets/art/ui/book/music-stamp.webp', '本局碎片', hiddenFound + '/' + hiddenTotal, hiddenFound >= hiddenTotal ? 'good' : 'bad')
              : statCell(ICONS.wrong, '误伤', wrong, wrong > 0 ? 'bad' : 'good')) +
        (showLivingRelic
          ? statCell('assets/art/ui/book/music-stamp.webp', '本局碎片', hiddenFound + '/' + hiddenTotal, hiddenFound >= hiddenTotal ? 'good' : 'bad')
          : '') +
        (timedGun
          ? statCell(ICONS.combo, '限时剩余', Math.ceil(timeLeft) + 's', timeLeft >= 15 ? 'good' : 'bad')
          : statCell(ICONS.combo, '最高连击', 'x' + maxCombo, 'good')) +
        (isRiver && isHook
          ? statCell(ICONS.fish, '钩到跳鱼', fishCaught, 'good') +
            statCell(ICONS.coin, '本局金币', coins, 'gold')
          : statCell(ICONS.coin, '本局金币', coins, 'gold', !showLivingRelic));

    const record = window.__recordJourney(lvNo);
    const nextLv = typeof window.__nextOrderAfter === 'function'
      ? window.__nextOrderAfter(lvNo)
      : (levels.find((l) => l.no === lvNo + 1) || null);
    const isLast = !nextLv;
    const sceneName = (l) => l.commissionId === 'bedroom' ? '老巷卧室' : l.commissionId === 'livingroom' ? '对门客厅' : l.commissionId === 'music' ? '天台录音棚' : '河边钓鱼棚';
    let unlockTxt, nextTxt = '';
    if (!win) {
      unlockTxt = timedOut
        ? '时间到 · 还有蚊子没清完，本次未解锁新的夜晚，再试一次吧'
        : (isMusic ? '节拍乱了 · 本次未解锁新的夜晚，稳住拍子再试一次' : '守夜失败 · 本次未解锁新的夜晚，调整一下再试一次');
    } else if (isLast) {
      if (isMusic) {
        unlockTxt = '音乐人委托完结 · 天台录音棚的安眠夜告一段落，可回事务所工具间点亮「节拍诱蚊盒」技能树或复玩任意夜晚';
      } else {
        unlockTxt = '夜晚委托试玩完成 · 可回事务所工具间点亮手拍/捕蚊钩/夜视蚊枪/节拍诱蚊盒技能树，复玩任意夜晚仍生效';
      }
    } else {
      const nu = window.__levelUnlock ? window.__levelUnlock(nextLv.no, { assumeClear: lvNo }) : { ok: true, reqText: '' };
      const sameComm = nextLv.commissionId === curLv.commissionId;
      const nextTool = (window.__TOOLS && window.__TOOLS[nextLv.defaultTool] && window.__TOOLS[nextLv.defaultTool].name) || nextLv.tool || '指定工具';
      const nextLabel = sceneName(nextLv) + '「' + nextLv.title + '」';
      if (nu.ok) {
        if (nextLv.no === 11) {
          unlockTxt = '旧地回访已解锁 · ' + nextLabel + '，指定工具：' + nextTool;
          nextTxt = '回访委托 · ' + nextLabel + ' →';
        } else {
          unlockTxt = (sameComm
            ? '下一单已解锁 · ' + nextLabel
            : '新委托已送达 · ' + nextLabel) +
            '，指定工具：' + nextTool;
          nextTxt = (sameComm ? '下一单' : '新委托') + ' · ' + nextLabel + ' →';
        }
      } else if (!sameComm) {
        unlockTxt = '新委托 ' + nextLabel + ' 待解锁：' + nu.reqText;
      } else {
        unlockTxt = '下一单 ' + nextLabel + ' 待解锁：' + nu.reqText;
      }
    }
    // 首次集齐的来电优先于相邻关卡。委托详情负责引导购入出战工具。
    const awaitingRecord = nextLv?.no === record.rooftop && !record.ready;
    const remind = win && n > 0 && !record.ready && !isMusic &&
      (record.found || record.checkpoint || awaitingRecord);
    let briefTarget = null;
    let nextCaption = '下一单';
    if (record.arrived || (win && nextLv?.no === record.rooftop && record.ready)) {
      unlockTxt = '唱片已拼好 3/3 · ' + record.clue + ' · ' + record.equipment;
      briefTarget = record.rooftop;
      nextCaption = '天台试音';
    } else if (win && awaitingRecord) {
      unlockTxt = '拼好唱片，天台的音乐人就会来电。小猫在事务所等你。';
      if (window.__getTestAll()) nextCaption = '测试试玩';
      else nextTxt = '';
    } else if (record.found || hiddenTotal > 0) {
      const progress = '累计唱片碎片 ' + record.count + '/3 · ';
      unlockTxt = progress + (win ? unlockTxt : '收集进度已保存，' + record.clue);
    }
    if (briefTarget) nextTxt = '查看委托 · ' + levels.find(l => l.no === briefTarget).title;
    const rewardTitle = (win ? '基础报酬 ' + baseFund + ' + 星级奖励 ' + starFund : '基础报酬 0 + 星级奖励 0') +
      ' + 金币折算 ' + coinConvert + (fishBonus ? ' + 跳鱼薪资 ' + fishBonus : '') +
      (fragileComp ? ' - 易碎赔偿 ' + fragileComp : '') +
      (toyComp ? ' - 假蚊赔偿 ' + toyComp : '') +
      ' = 资金 ' + signed(fundGain) + '；声望 +' + repGain;

    // 和回所按钮做成同一张可点的便笺，不自动打断连续接单。
    const recordLine = remind && ({
      2: '昨晚楼顶的歌还没唱完，怎么就停了呀？',
      21: '刚才有只蚊子，背上闪得比鱼鳞还亮！',
      6: '明明停了电，客厅里怎么还一闪一闪的？',
      10: '你家小猫刚来过，嘴里还叼着张小纸条呢。',
      11: '小猫哼的歌，怎么每回都少一截呀？',
    })[lvNo];
    const officeNote = awaitingRecord ? '天台还在等唱片，<br>回去问问小猫吧！'
      : record.found ? (record.count === 1 ? '这是谁的唱片？<br>回所里拼拼看吧！' : '只差最后一片，<br>回所里听听线索！')
      : nextLv?.treasures?.length ? '小猫捎来了口信，<br>回去听听再出发？'
      : hiddenTotal ? '曲子还没接上，<br>回去问问小猫吧。' : '天台丢了张唱片，<br>回所里听听线索！';
    const reminder = remind
      ? '<span class="rs-record"><strong><i aria-hidden="true"></i>唱片碎片 ' + record.count + '/3</strong><span>' + officeNote + '</span></span>'
      : '';
    const btns =
      '<button class="res-btn again" id="rsAgain"><span class="b1"><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff1bc" stroke="#844116" stroke-width="2" stroke-linejoin="round" d="M8 6L4 2v13h13l-5-5a8 8 0 1 1-3 10l-6 1a14 14 0 1 0 5-15Z"/></svg>再来一次</span></button>' +
      (nextTxt ? '<button class="res-btn next" id="rsNext" title="' + nextTxt + '"><span class="b1"><svg viewBox="0 0 32 32" aria-hidden="true"><g stroke="#805019" stroke-width="1.8" stroke-linejoin="round"><rect x="2" y="6" width="28" height="20" rx="3" fill="#ffe3a3"/><path fill="#fff4d1" d="M3 8l13 11L29 8Z"/><circle cx="16" cy="18" r="4" fill="#ea6842"/></g></svg>' + nextCaption + '</span></button>' : '') +
      '<button class="res-btn home" id="rsHome">' + reminder + '<span class="b1"><img class="btn-ic" src="assets/art/ui/pass06/home.webp" alt="">回事务所</span></button>';

    const html =
      '<section class="result2"' + bgAttr + '>' +
        '<div class="res-topbar">' +
          '<button type="button" class="res-house" aria-label="回事务所" title="回事务所"><img src="assets/art/ui/pass06/home.webp" alt=""></button>' +
          '<span class="res-chapter">' + chapterTxt + '</span>' +
          '<span class="res-res" title="事务所累计资金"><img src="' + ICONS.fund + '" alt="资金"><em>' + totalFund + '</em></span>' +
          '<span class="res-res rep" title="事务所累计声望"><img src="' + ICONS.rep + '" alt="声望"><em>' + totalRep + '</em></span>' +
        '</div>' +
        '<div class="res-main">' +
          '<div class="res-panel ' + (win ? 'win' : 'lose') + '" style="background-image:url(' + (win ? PANEL_WIN : PANEL_LOSE) + ')">' +
            '<div class="res-inner">' +
              '<div class="res-body">' +
                '<div class="res-left">' +
                  '<div class="res-state" data-client-id="' + customer + '" data-outcome="' + outcome + '"><img src="' + stateImg + '" alt="客户反馈"></div>' +
                  '<div class="res-comment">“' + (timedOut ? '时间到了，还有蚊子没清完。' : recordLine || pick(n, isRiver, isLiving, isMusic)) + '”</div>' +
                '</div>' +
                '<div class="res-rightcol">' +
                  '<div class="res-stars">' + starsHtml + '</div>' +
                  '<div class="res-grid">' + grid + '</div>' +
                '</div>' +
              '</div>' +
              '<div class="res-reward" title="' + rewardTitle + '">' +
                '<div class="rr-title">本 单 结 算</div>' +
                '<div class="rr-items">' +
                  '<div class="rr-item"><img class="rr-ic" src="' + ICONS.fund + '" alt="资金">' +
                    '<b class="rr-num">' + signed(fundGain) + '</b></div>' +
                  (fragileComp
                    ? '<div class="rr-item"><img class="rr-ic" src="' + ICONS.wrong + '" alt="易碎赔偿">' +
                      '<b class="rr-num pen">-赔' + fragileComp + '</b></div>'
                    : '') +
                  (toyComp
                    ? '<div class="rr-item"><img class="rr-ic" src="' + ICONS.wrong + '" alt="假蚊赔偿">' +
                      '<b class="rr-num pen">-假蚊' + toyComp + '</b></div>'
                    : '') +
                  '<div class="rr-item"><img class="rr-ic" src="' + ICONS.rep + '" alt="声望">' +
                    '<b class="rr-num rep">+' + repGain + '</b></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="res-side">' + btns + '</div>' +
        '</div>' +
        '<div class="res-bottom"><span>' + unlockTxt + '</span></div>' +
      '</section>';

    const ov = document.querySelector('#overlay');
    if (!ov) return;
    ov.innerHTML = html;
    ov.style.display = 'grid';
    ov.classList.remove('home-mode');
    const mn = document.querySelector('main');
    if (mn) { mn.classList.remove('home-mode'); mn.classList.add('result-mode'); }

    document.querySelectorAll('body > .result2').forEach(function (e) { e.remove(); });
    const panel = ov.querySelector('.result2');
    if (!panel) return;
    document.body.appendChild(panel);
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      const counters=Array.from(panel.querySelectorAll('.rr-num:not(.pen)')).map(el=>({el,value:Number(el.textContent),end:el.textContent}));
      const start=performance.now();
      function countUp(now){
        if(!panel.isConnected)return;
        const fraction=Math.min(1,Math.max(0,(now-start)/680));
        for(const {el,value,end} of counters){
          if(Number.isFinite(value))el.textContent=fraction===1?end:signed(Math.round(value*(1-(1-fraction)**3)));
        }
        if(fraction<1)requestAnimationFrame(countUp);
      }
      requestAnimationFrame(countUp);
    }

    function syncPanel() {
      try {
        const cv = document.querySelector('canvas');
        const ref = cv || document.querySelector('main') || document.body;
        const r = ref.getBoundingClientRect();
        const s = r.width / 960;
        panel.style.left = Math.round(r.left) + 'px';
        panel.style.top = Math.round(r.top) + 'px';
        panel.style.width = '960px';
        panel.style.height = '540px';
        panel.style.transformOrigin = '0 0';
        panel.style.transform = 'scale(' + s.toFixed(5) + ')';
      } catch (e) {}
    }
    syncPanel();
    const onResize = () => { if (document.body.contains(panel)) syncPanel(); else window.removeEventListener('resize', onResize); };
    window.addEventListener('resize', onResize);

    const cleanup = () => { window.removeEventListener('resize',onResize); panel.remove(); const m = document.querySelector('main'); if (m) m.classList.remove('result-mode'); };
    panel.querySelector('#rsAgain').onclick = () => {
      cleanup();
      if (window.__startLevel) window.__startLevel(lvNo); else try { reset(); } catch (e) {}
    };
    const nextBtn = panel.querySelector('#rsNext');
    if (nextBtn) nextBtn.onclick = () => {
      cleanup();
      if (briefTarget) {
        window.__showHome();
        window.__openBrief(briefTarget);
        return;
      }
      if (window.__startLevel) window.__startLevel(nextLv.no); else if (window.__showHome) window.__showHome();
    };
    function backToOffice() {
      cleanup();
      window.__showHome();
    }
    panel.querySelector('.res-house').onclick = backToOffice;
    panel.querySelector('#rsHome').onclick = () => {
      backToOffice();
      if (remind) window.__showRecordStory();
    };
  };

  const style = document.createElement('style');
  style.textContent = `
  .result2{position:fixed;z-index:100001;display:flex;flex-direction:column;box-sizing:border-box;
    width:960px;height:540px;padding:6px 14px 12px;overflow:hidden;transform-origin:0 0;
    background:
      radial-gradient(120% 92% at 50% 46%, rgba(9,14,22,.12) 32%, rgba(9,14,22,.38) 74%, rgba(9,14,22,.58) 100%),
      var(--res-bg, url(assets/art/ui/home/office_skyline.webp)) center/cover no-repeat,
      #10161f;
    font-family:var(--font-ui)}

  .res-topbar{position:relative;flex:0 0 auto;height:48px;display:flex;align-items:center;gap:14px;
    padding:0 6px;border-bottom:1px solid rgba(255,214,150,.18)}
  .res-house{display:grid;place-items:center;width:44px;height:44px;flex:none;cursor:pointer;background:transparent;border:0;padding:1px}
  .res-house img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 3px #0009)}
  .res-house:hover{filter:brightness(1.18)}
  .result2 .res-bottom{display:flex;justify-content:center;align-items:center;text-align:center;
    flex:none;min-height:28px;font-size:14px;color:#f0dcae;letter-spacing:.02em;
    border-top:1px solid rgba(255,214,150,.18)}
  .res-topbar .archive-toast{position:static;transform:none;box-sizing:border-box;max-width:360px;flex-shrink:1;
    background:#ffe1a2;color:#562e17;border:2px solid #ae7337;border-radius:10px;
    font:15px/1.15 NightRound,GameCN,sans-serif;padding:6px 10px;text-align:center;box-shadow:0 2px 6px #040b1d99}
  .res-topbar .res-res em{font-style:normal;font-family:NightRound,GameCN,sans-serif}
  .result2 .res-comment,.result2 .rs-lb,.result2 .res-bottom{font-family:NightRound,GameCN,sans-serif}
  .res-chapter{font-size:17px;color:#ffe6ab;letter-spacing:.04em;white-space:nowrap;margin-right:auto;overflow:hidden;text-overflow:ellipsis}
  .res-res{position:relative;flex:0 0 auto;display:inline-flex;align-items:center;height:30px;box-sizing:border-box;
    padding:0 11px 0 25px;border-radius:999px;background:rgba(8,16,28,.62);border:1px solid rgba(255,222,160,.42);
    font-family:var(--font-display);font-size:15px;color:#ffe6ab;line-height:1;white-space:nowrap}
  .res-res img{position:absolute;left:-4px;top:50%;transform:translateY(-50%);height:26px;width:auto;max-width:none}
  .res-res.rep{padding-left:23px;color:#cfc4ff}
  .res-gear{flex:0 0 auto;width:36px;height:36px;border-radius:50%;padding:0;
    font-size:18px;line-height:1;color:#cfdcd0;background:rgba(20,40,60,.72);
    border:1px solid rgba(255,214,150,.35);cursor:pointer}

  .res-main{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;gap:14px;padding:2px 0}
  .res-panel{position:relative;container-type:size;width:710px;aspect-ratio:2081/1273;flex:0 0 auto;
    background-size:100% 100%;background-repeat:no-repeat;
    filter:drop-shadow(0 8px 20px rgba(0,0,0,.55))}
  .res-inner{position:absolute;inset:14.5% 5.5% 6.5% 5.5%;display:flex;flex-direction:column;
    gap:7px;overflow:hidden;box-sizing:border-box}

  .res-stars{grid-column:1 / -1;flex:0 0 auto;margin-top:0;display:flex;justify-content:center;align-items:center;gap:10px}
  .res-stars img{height:40px;width:auto;object-fit:contain;filter:drop-shadow(0 3px 3px rgba(90,50,10,.35))}
  .res-stars img.off{opacity:.85;filter:grayscale(.9) brightness(.7) drop-shadow(0 2px 2px rgba(88,54,18,.4))}
  .res-stars img.on{animation:rspop .45s cubic-bezier(.2,1.6,.4,1) both}
  .res-stars img.on:nth-child(2){animation-delay:.1s}.res-stars img.on:nth-child(3){animation-delay:.2s}
  .res-stars img.on:nth-child(4){animation-delay:.3s}.res-stars img.on:nth-child(5){animation-delay:.4s}
  @keyframes rspop{from{opacity:0;transform:scale(.4) rotate(-18deg)}to{opacity:1;transform:none}}

  .res-body{flex:1 1 auto;min-height:0;display:flex;align-items:flex-start;gap:16px;margin-top:24px}
  .res-rightcol{flex:1 1 auto;min-width:0;height:234px;align-self:flex-start;display:grid;grid-template-columns:1fr 1fr;
    grid-auto-rows:min-content;align-content:space-between;column-gap:10px;row-gap:0}
  .res-left{position:relative;flex:0 0 42%;height:234px;align-self:flex-start;max-height:100%;min-height:0;display:flex;flex-direction:column;
    background:#eddbb8;border:3px solid #fff3d9;border-radius:12px 9px 15px 8px;overflow:hidden;box-sizing:border-box;
    box-shadow:0 3px 6px #7d4c243d;transform:rotate(-.65deg)}
  .res-state{position:absolute;inset:0;border-radius:8px;overflow:hidden;
    display:flex;align-items:center;justify-content:center;background:#e8eef4}
  .res-state img{width:100%;height:100%;object-fit:cover;object-position:50% 42%;display:block}
  .res-comment{position:absolute;left:0;right:0;bottom:0;z-index:3;
    padding:12px 10px 8px;background:linear-gradient(12deg,#f5e3c1,#fff9ec 64%,#ffeac5);
    clip-path:polygon(0 7%,6% 10%,17% 6%,24% 10%,32% 5%,58% 9%,77% 4%,89% 10%,100% 5%,100% 100%,0 100%);
    font-size:var(--fs-sm);line-height:1.25;color:#5a3a18;
    font-family:var(--font-display);text-align:center;display:-webkit-box;-webkit-line-clamp:2;
    -webkit-box-orient:vertical;overflow:hidden}

  .res-grid{display:contents}
  .res-stat{position:relative;display:flex;align-items:center;gap:5px;background:linear-gradient(100deg,#f3d8a8a6,#fff7e6c9 31%,#fbeed3b5);
    box-shadow:0 2px 4px #93673520,inset 0 2px #fff9ec9c;
    border:0;border-bottom:1px dashed #b17c415e;border-radius:13px 7px 12px 6px;padding:0 9px;height:40px;align-self:center;
    min-width:0;box-sizing:border-box}
  .res-stat.wide{grid-column:1 / -1}
  .rs-ic{flex:0 0 auto;height:28px;width:28px;object-fit:contain}
  .rs-lb{font-size:var(--fs-sm);color:#5a3a18;white-space:nowrap;flex:0 0 auto}
  .rs-v{font-family:var(--font-display);font-size:22px;line-height:1;margin-left:auto;white-space:nowrap}
  .rs-max{font-style:normal;font-family:var(--font-ui);font-size:var(--fs-cap);opacity:.6;margin-left:1px}
  .rs-v.good{color:#e0892b;text-shadow:0 1px 0 #fff4d6}
  .rs-v.bad{color:#d24b3a}
  .rs-v.gold{color:#c8912a}

  .res-reward{flex:0 0 auto;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:22px;
    border-top:1px dashed #c79052;padding:6px 0 4px;margin-top:2px}
  .rr-title{flex:0 0 auto;font-family:var(--font-display);font-size:17px;color:#b4621c;letter-spacing:.14em;line-height:1}
  .rr-items{flex:0 0 auto;display:flex;align-items:center;gap:56px}
  .rr-item{display:flex;align-items:center;gap:10px}
  .rr-ic{height:30px;width:auto;object-fit:contain}
  .rr-num{font-family:var(--font-display);font-size:var(--fs-num);color:#e0892b;text-shadow:0 2px 0 #fff4d6}
  .rr-num.rep{color:#7d6bd6;text-shadow:0 2px 0 #efeaff}
  .rr-num.pen{color:#d24b3a;text-shadow:0 2px 0 #ffe3d6;font-size:22px}

  .res-side{flex:0 0 142px;display:flex;flex-direction:column;justify-content:center;gap:12px}
  .result2 .res-comment{font:14px/1.32 NightRound,GameCN,sans-serif;text-wrap:balance;line-break:strict}
  .res-btn{
    --rim:#96530d;--depth:#6c370f;--top:#ffe9a2;--low:#f6ae38;
    position:relative;min-height:54px;display:grid;place-items:center;cursor:pointer;
    border-radius:18px;padding:8px 6px;border:2px solid var(--rim);white-space:nowrap;
    color:#542e14;background:linear-gradient(var(--top),var(--low));
    box-shadow:inset 0 3px 1px #fff9,0 5px var(--depth),0 8px 8px #140f1577;
  }
  .res-stat:nth-child(even){border-radius:6px 14px 8px 11px}
  .res-btn{border-radius:18px 12px 17px 13px;box-shadow:0 4px var(--depth),0 6px 9px #190f0b66,inset 0 3px 4px #fff7db80}
  .res-btn:before{content:"";position:absolute;inset:4px;border:1px dashed #79421865;border-radius:12px}
  .res-btn .b1{font:18px/1 OfficeDisplay,NightRound,sans-serif;text-shadow:0 1px #fff7;display:inline-flex;align-items:center}
  .res-btn svg,.res-btn .btn-ic{width:23px;height:23px;object-fit:contain;filter:drop-shadow(0 1px 1px #48250855)}
  .res-btn.next{--top:#c7f4ac;--low:#77c476;--depth:#205136;--rim:#3f7a43;color:#153e27}
  .res-btn.home{--top:#477697;--low:#26435e;--rim:#dca968;--depth:#7f562b;color:#fff1c6}
  .res-btn.home .b1{text-shadow:0 2px #122538}
  .res-btn.home:before{border-color:#efce8999}
  .res-btn.home:has(.rs-record){padding:5px 5px 12px;gap:12px;margin-top:4px}
  .res-btn.home:has(.rs-record):before{inset:auto 4px 4px;height:36px;border-top:0;border-top-left-radius:0;border-top-right-radius:0}
  .rs-record{justify-self:stretch;position:relative;display:grid;gap:6px;padding:9px 3px 10px;
    border-radius:12px 7px 10px 5px;background:radial-gradient(ellipse at 35% 18%,#fff9de,#f5dfb3 90%);
    color:#573618;box-shadow:0 2px 2px #0c1d2899;font:14px/1.45 NightRound,GameCN,sans-serif;text-align:center;text-shadow:none}
  .rs-record strong{display:flex;align-items:center;justify-content:center;gap:5px;letter-spacing:.02em;
    padding:0 0 6px;margin:0 4px;border-bottom:1px dashed #9e673f88;font:16px/1.15 NightBold,GameCN,sans-serif;color:#9c471e}
  .rs-record i{width:22px;height:22px;border-radius:50%;box-shadow:0 1px 2px #613a18a6;
    background:radial-gradient(circle,#fff2b2 0 5%,#cb542a 7% 26%,#ebbf63 28%,transparent 32%),
      repeating-radial-gradient(transparent 0 1px,#b0cfec24 1px 2px),repeating-conic-gradient(#101525 0deg 55deg,#6b8491 91deg,#121628 125deg 180deg)}
  @media (prefers-reduced-motion:no-preference){
    .rs-record i{animation:rs-vinyl 3s linear 2}
    @keyframes rs-vinyl{to{transform:rotate(360deg)}}
  }
  .res-btn:hover{filter:brightness(1.07)}
  .res-btn:active{transform:translateY(3px);box-shadow:0 2px var(--depth)}

  main.result-mode header,main.result-mode #sleeprow,main.result-mode #sleepbar,
  main.result-mode #msg,main.result-mode #stick,main.result-mode #hit,main.result-mode nav,
  main.result-mode #serviceGoals,main.result-mode #hudStats{visibility:hidden!important}
  `;
  document.head.append(style);
})();
