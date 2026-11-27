// 结算页（委托完成 / 委托失败）
// 结构按参考图：顶栏（logo+章节+声望+资金+设置）→ 左客户反应 / 中面板（星+2列统计+收益）/ 右竖排按钮 → 底部解锁提示
// 必须最后加载：包最外层的 end / update / reset。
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
    window.__fundGain = 0;
    window.__repGain = 0;
    document.querySelectorAll('body > .result2').forEach(function (e) { e.remove(); });
    const __m = document.querySelector('main'); if (__m) __m.classList.remove('result-mode');
    _reset();
  };

  const LINES = {
    3: ['我梦见自己睡在云上，一只蚊子都没有。', '这钱花得值，明晚还点你。', '孩子一觉到天亮，连翻身都没翻。', '师傅，你是不是把蚊子全家都端了？', '我睡得连梦都没做，太奢侈了。'],
    2: ['睡得还行，就是半夜好像听见嗡嗡声。', '比上次强多了，下回还找你。', '孩子没哭，这就够了。', '整体还行，就是有一阵特别吵。'],
    1: ['睡是睡了，就是睡得不踏实。', '半夜醒了两回，你看看办吧。', '行吧，至少没被咬成筛子。', '我感觉蚊子是越拍越多。'],
    0: ['蚊子没拍完，我倒是醒了。', '师傅，你这是来练手的吧？', '下次别来了。', '这一晚，我与蚊共眠。'],
  };
  function pick(n) {
    const tier = n >= 4 ? 3 : n >= 2 ? 2 : n;
    const arr = LINES[tier] || LINES[0];
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function starCount(win) {
    if (!win) return 0;
    const goals = window.__SERVICE_GOALS || [];
    const gs = { sleep: sleep, kills: kills, wrong: wrong, bites: window.__bites || 0 };
    if (goals.length) return goals.filter((g) => g.ok(gs)).length;
    return 1 + Number(sleep >= 60) + Number(wrong === 0) +
      Number((window.__bites || 0) === 0) + Number(maxCombo >= 30);
  }

  const STAR_ON = '../assets/art/ui/star/star_on.webp';
  const STAR_OFF = '../assets/art/ui/star/star_off.webp';

  // 客户状态插画：高星 / 低星 / 失败
  const STATE = {
    win: '../assets/art/ui/result/state_win.webp',
    low: '../assets/art/ui/result/state_low.webp',
    lose: '../assets/art/ui/result/state_lose.webp',
  };

  // 统计图标与战斗页共用一套美术
  const ICONS = {
    kill: '../assets/art/ui/combat/ic_kill.webp',
    coin: '../assets/art/props/coin/coin.webp',
    sleep: '../assets/art/ui/combat/ic_sleep.webp',
    wrong: '../assets/art/ui/combat/ic_wrong.webp',
    combo: '../assets/art/ui/combat/ic_combo.webp',
  };
  const VIDEO_ICON = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#fff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'>" +
    "<rect x='2.6' y='4.8' width='18.8' height='14.4' rx='3.2'/><path d='M10.2 9.2 15 12l-4.8 2.8Z' fill='#fff' stroke='none'/></svg>");

  function statCell(icon, label, value, cls, wide) {
    return '<div class="res-stat' + (wide ? ' wide' : '') + '">' +
      '<img class="rs-ic" src="' + icon + '" alt="">' +
      '<span class="rs-lb">' + label + '</span>' +
      '<b class="rs-v ' + (cls || '') + '">' + value + '</b></div>';
  }

  const _end = end;
  end = function (win) {
    _end(win);

    const sc = window.__prepScene || {};
    const n = starCount(win);
    window.__lastStars = n;
    const slp = Math.ceil(Math.max(0, Math.min(100, sleep)));

    const baseFund = win ? 30 : 0;
    const starFund = n * 15;
    const coinConvert = Math.round(coins * 0.1);
    const fundGain = baseFund + starFund + coinConvert;
    const repGain = win ? ([0, 2, 5, 8, 12, 18][Math.min(5, n)] || 0) : 0;
    window.__fundGain = fundGain;
    window.__repGain = repGain;

    // 客户插画：按结果与星级三态
    const stateImg = !win ? STATE.lose : (n >= 4 ? STATE.win : STATE.low);

    // 顶栏数据
    let fundNow = 0, repNow = 0;
    try { fundNow = parseInt(localStorage.getItem('mosq.coins') || '0', 10) || 0; } catch (e) {}
    try { repNow = parseInt(localStorage.getItem('mosq.rep') || '0', 10) || 0; } catch (e) {}
    const chapterTxt = '第 ' + (sc.no || 1) + ' 章 · ' + (sc.name || '老巷卧室');
    // 结算背景沿用本关战斗页的场景图
    const sceneBg = (typeof ART_IMAGES !== 'undefined' && ART_IMAGES.background && ART_IMAGES.background.src) || sc.bg || '';
    const bgAttr = sceneBg ? ' style="--res-bg:url(\'' + sceneBg + '\')"' : '';

    const starsHtml = [0, 1, 2, 3, 4].map((i) =>
      '<img class="' + (i < n ? 'on' : 'off') + '" src="' + (i < n ? STAR_ON : STAR_OFF) + '" alt="">').join('');

    const grid =
      statCell(ICONS.kill, '击杀', kills, 'good') +
      statCell(ICONS.sleep, '剩余睡眠', slp + '<i class="rs-max">/100</i>', slp >= 60 ? 'good' : 'bad') +
      statCell(ICONS.wrong, '误伤', wrong, wrong > 0 ? 'bad' : 'good') +
      statCell(ICONS.combo, '最高连击', 'x' + maxCombo, 'good') +
      statCell(ICONS.coin, '本局金币', coins, 'gold', true);

    const unlockTxt = win
      ? (n >= 3 ? '下一委托已解锁 · 继续加油' : '再得 ' + (3 - n) + ' 星即可解锁下一场景')
      : '委托失败 · 本次不获得星级';

    const btns =
      '<button class="res-btn video" id="rsVideo"><span class="b1"><img class="btn-ic" src="' + VIDEO_ICON + '" alt="">观看视频</span><span class="b2">双倍资金 ×2</span></button>' +
      '<button class="res-btn again" id="rsAgain"><span class="b1">↻ 再来一单</span></button>' +
      (win ? '<button class="res-btn next" id="rsNext"><span class="b1">下一委托 →</span></button>' : '') +
      '<button class="res-btn home" id="rsHome"><span class="b1"><img class="btn-ic" src="../assets/art/ui/result/ic_home.webp" alt="">回事务所</span></button>';

    const html =
      '<section class="result2"' + bgAttr + '>' +
        '<div class="res-topbar">' +
          '<img class="res-logo" src="../assets/art/ui/logo/logo.webp" alt="灭蚊事务所">' +
          '<span class="res-chapter">' + chapterTxt + '</span>' +
          '<span class="res-res"><img src="../assets/art/ui/home/icon_fund.webp" alt=""><em>' + fundNow + '</em></span>' +
          '<span class="res-res"><img src="../assets/art/ui/home/icon_rep.webp" alt=""><em>' + repNow + '</em></span>' +
          '<button class="res-gear" id="rsGear" aria-label="设置"><img src="../assets/art/ui/home/btn_gear.webp" alt=""></button>' +
        '</div>' +
        '<div class="res-main">' +
          '<div class="res-panel ' + (win ? 'win' : 'lose') + '" style="background-image:url(../assets/art/ui/result/' + (win ? 'win_c' : 'lose_c') + '.webp)">' +
            '<div class="res-inner">' +
              '<div class="res-body">' +
                '<div class="res-left">' +
                  '<div class="res-state"><img src="' + stateImg + '" alt="客户"></div>' +
                  '<div class="res-comment">“' + pick(n) + '”</div>' +
                '</div>' +
                '<div class="res-rightcol">' +
                  '<div class="res-stars">' + starsHtml + '</div>' +
                  '<div class="res-grid">' + grid + '</div>' +
                '</div>' +
              '</div>' +
              '<div class="res-reward">' +
                '<div class="rr-title">收 益</div>' +
                '<div class="rr-items">' +
                  '<div class="rr-item"><img class="rr-ic" src="../assets/art/ui/home/icon_fund.webp" alt="资金">' +
                    '<b class="rr-num">+' + fundGain + '</b></div>' +
                  '<div class="rr-item"><img class="rr-ic" src="../assets/art/ui/home/icon_rep.webp" alt="声望">' +
                    '<b class="rr-num rep">+' + repGain + '</b></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="res-side">' + btns + '</div>' +
        '</div>' +
        '<div class="res-bottom">' + unlockTxt + '</div>' +
      '</section>';

    const ov = document.querySelector('#overlay');
    if (!ov) return;
    ov.innerHTML = html;
    ov.style.display = 'grid';
    ov.classList.remove('home-mode');
    const __mn = document.querySelector('main'); if (__mn) { __mn.classList.remove('home-mode'); __mn.classList.add('result-mode'); }

    document.querySelectorAll('body > .result2').forEach(function (e) { e.remove(); });
    const panel = ov.querySelector('.result2');
    if (!panel) return;
    document.body.appendChild(panel);

    // 与固定舞台同一坐标系：960×540 设计稿 + 整体缩放，字号与其它界面完全一致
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

    const videoBtn = panel.querySelector('#rsVideo');
    if (videoBtn) videoBtn.onclick = () => {
      try {
        const cur = parseInt(localStorage.getItem('mosq.coins') || '0', 10) || 0;
        localStorage.setItem('mosq.coins', String(cur + fundGain));
      } catch (e) {}
      const num = panel.querySelector('.rr-num');
      if (num) num.textContent = '+' + (fundGain * 2);
      videoBtn.disabled = true;
      videoBtn.innerHTML = '<span class="b1">✓ 已领双倍</span>';
      try { sfx('coin', { vol: 0.7 }); } catch (e) {}
    };
    const gearBtn = panel.querySelector('#rsGear');
    if (gearBtn) gearBtn.onclick = () => { try { window.__showSettings && window.__showSettings(); } catch (e) {} };

    const cleanup = () => { panel.remove(); const m = document.querySelector('main'); if (m) m.classList.remove('result-mode'); };
    panel.querySelector('#rsAgain').onclick = () => { cleanup(); try { reset(); } catch (e) {} };
    const nextBtn = panel.querySelector('#rsNext');
    if (nextBtn) nextBtn.onclick = () => { cleanup(); if (window.__showHome) window.__showHome(); };
    panel.querySelector('#rsHome').onclick = () => { cleanup(); if (window.__showHome) window.__showHome(); };
  };

  const style = document.createElement('style');
  style.textContent = `
  .result2{position:fixed;z-index:100001;display:flex;flex-direction:column;box-sizing:border-box;
    width:960px;height:540px;padding:6px 14px 12px;overflow:hidden;transform-origin:0 0;
    background:
      radial-gradient(120% 92% at 50% 46%, rgba(9,14,22,.12) 32%, rgba(9,14,22,.38) 74%, rgba(9,14,22,.58) 100%),
      var(--res-bg, url(../assets/art/ui/home/office_skyline.webp)) center/cover no-repeat,
      #10161f;
    font-family:var(--font-ui)}

  /* ---- 顶栏 ---- */
  .res-topbar{position:relative;flex:0 0 auto;height:48px;display:flex;align-items:center;gap:14px;
    padding:0 6px;border-bottom:1px solid rgba(255,214,150,.18)}
  .res-logo{height:40px;width:auto;object-fit:contain;filter:drop-shadow(0 2px 3px #0009)}
  .res-chapter{font-size:17px;color:#ffe6ab;letter-spacing:.04em;white-space:nowrap}
  .res-res{margin-left:auto;display:inline-flex;align-items:center;gap:7px;
    padding:4px 13px;border-radius:999px;background:rgba(20,40,60,.72);
    border:1px solid rgba(255,214,150,.35)}
  .res-res img{height:18px;width:auto;object-fit:contain}
  .res-res em{font-style:normal;font-family:var(--font-display);font-size:18px;color:#ffd98a}
  .res-res + .res-res{margin-left:8px}
  .res-gear{flex:0 0 auto;width:36px;height:36px;border-radius:50%;padding:0;
    font-size:18px;line-height:1;color:#cfdcd0;background:rgba(20,40,60,.72);
    border:1px solid rgba(255,214,150,.35);cursor:pointer}

  /* ---- 主区：面板 + 右侧按钮 ---- */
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

  /* 左右两栏：客户反应 / 2 列统计 */
  .res-body{flex:1 1 auto;min-height:0;display:flex;align-items:flex-start;gap:16px;margin-top:24px}
  .res-rightcol{flex:1 1 auto;min-width:0;height:234px;align-self:flex-start;display:grid;grid-template-columns:1fr 1fr;
    grid-auto-rows:min-content;align-content:space-between;column-gap:10px;row-gap:0}
  .res-left{position:relative;flex:0 0 42%;height:234px;align-self:flex-start;max-height:100%;min-height:0;display:flex;flex-direction:column;
    background:#e8eef4;border:1px solid #b7834a;border-radius:9px;overflow:hidden;box-sizing:border-box}
  .res-state{position:absolute;inset:0;border-radius:8px;overflow:hidden;
    display:flex;align-items:center;justify-content:center;background:#e8eef4}
  .res-state img{width:100%;height:100%;object-fit:cover;object-position:50% 42%;display:block}
  .res-comment{position:absolute;left:0;right:0;bottom:0;z-index:3;
    padding:18px 10px 7px;background:linear-gradient(180deg,rgba(255,250,238,0),rgba(255,250,238,.94) 45%);
    font-size:var(--fs-sm);line-height:1.25;color:#5a3a18;
    font-family:var(--font-display);text-align:center;display:-webkit-box;-webkit-line-clamp:2;
    -webkit-box-orient:vertical;overflow:hidden}

  .res-grid{display:contents}
  .res-stat{position:relative;display:flex;align-items:center;gap:5px;background:rgba(255,250,238,.62);
    border:1px solid #c9a06a;border-radius:999px;padding:0 9px;height:40px;align-self:center;
    min-width:0;box-sizing:border-box}
  .res-stat.wide{grid-column:1 / -1}
  .rs-ic{flex:0 0 auto;height:28px;width:28px;object-fit:contain}
  .rs-lb{font-size:var(--fs-sm);color:#5a3a18;white-space:nowrap;flex:0 0 auto}
  .rs-v{font-family:var(--font-display);font-size:22px;line-height:1;margin-left:auto;white-space:nowrap}
  .rs-max{font-style:normal;font-family:var(--font-ui);font-size:var(--fs-cap);opacity:.6;margin-left:1px}
  .rs-v.good{color:#e0892b;text-shadow:0 1px 0 #fff4d6}
  .rs-v.bad{color:#d24b3a}
  .rs-v.gold{color:#c8912a}

  /* 收益：标题与数值并排居中 */
  .res-reward{flex:0 0 auto;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:22px;
    border-top:1px dashed #c79052;padding:6px 0 4px;margin-top:2px}
  .rr-title{flex:0 0 auto;font-family:var(--font-display);font-size:17px;color:#b4621c;letter-spacing:.14em;line-height:1}
  .rr-items{flex:0 0 auto;display:flex;align-items:center;gap:56px}
  .rr-item{display:flex;align-items:center;gap:10px}
  .rr-ic{height:30px;width:auto;object-fit:contain}
  .rr-txt{display:flex;flex-direction:column;line-height:1.05}
  .rr-txt em{font-style:normal;font-size:var(--fs-cap);color:#7a5426}
  .rr-num{font-family:var(--font-display);font-size:var(--fs-num);color:#e0892b;text-shadow:0 2px 0 #fff4d6}
  .rr-num.rep{color:#7d6bd6;text-shadow:0 2px 0 #efeaff}

  /* 右侧竖排按钮 */
  .res-side{flex:0 0 142px;display:flex;flex-direction:column;justify-content:center;gap:12px}
  .res-btn{font-family:var(--font-display);font-weight:700;border-radius:12px;
    padding:10px 8px;font-size:18px;line-height:1.15;display:flex;flex-direction:column;min-height:56px;justify-content:center;
    align-items:center;gap:3px;
    border:2px solid #8a4a12;color:#5a2e08;background:linear-gradient(180deg,#fff0c0,#f7c94f);
    box-shadow:0 5px 0 #6f430f,inset 0 1px 0 rgba(255,255,255,.6);cursor:pointer;white-space:nowrap}
  .res-btn:active{transform:translateY(1px);box-shadow:0 2px 0 #6f430f}
  .res-btn .b1{display:inline-flex;align-items:center;gap:6px}
  .res-btn .btn-ic{width:19px;height:19px;object-fit:contain;flex:0 0 auto}
  .res-btn.home .btn-ic{width:21px;height:21px}
  .res-btn .b2{font-size:var(--fs-sm);opacity:.9}
  .res-btn.video{color:#fff;background:linear-gradient(180deg,#ff8a63,#dc4326);border-color:#8f1f14;
    box-shadow:0 5px 0 #6e150d,inset 0 1px 0 rgba(255,255,255,.35)}
  .res-btn.next{background:linear-gradient(180deg,#bfe6a0,#69c24a);border-color:#3f7a26;color:#22400f;
    box-shadow:0 5px 0 #2f5a1a,inset 0 1px 0 rgba(255,255,255,.5)}
  .res-btn.home{background:linear-gradient(180deg,#efe6d0,#cdbb98);border-color:#8a7550;color:#3a2c14;
    box-shadow:0 4px 0 #6b5a3a,inset 0 1px 0 rgba(255,255,255,.5)}
  .res-btn:disabled{filter:grayscale(.4);opacity:.75}

  /* 底部解锁提示 */
  .res-bottom{flex:0 0 auto;height:28px;display:flex;align-items:center;justify-content:center;
    font-size:var(--fs-sm);color:#f0dcae;letter-spacing:.04em;
    border-top:1px solid rgba(255,214,150,.18)}

  /* 结算时隐藏战斗 HUD 与字幕，只留游戏画面作背景 */
  main.result-mode header,main.result-mode #sleeprow,main.result-mode #sleepbar,
  main.result-mode #msg,main.result-mode #stick,main.result-mode #hit,main.result-mode nav,
  main.result-mode #serviceGoals,main.result-mode #pinchBtn{visibility:hidden!important}
  `;
  document.head.append(style);
})();
