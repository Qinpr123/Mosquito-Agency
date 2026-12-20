// 固定舞台：整场游戏按 1280×720 设计稿等比缩放，任何屏幕比例下界面完全一致。
// 竖屏时盖一层旋转引导；旋转期间自动暂停，转回横屏后恢复。
// 必须最后加载（所有 UI 与玩法脚本之后）。
(function () {
  const W = 960, H = 540;
  const html = document.documentElement;
  const main = document.querySelector('main');

  const style = document.createElement('style');
  style.textContent = `
  html,body{height:100%!important;overflow:hidden!important}
  body{display:block!important;min-height:0!important}
  main{
    position:fixed!important;left:50%!important;top:50%!important;
    width:${W}px!important;height:${H}px!important;aspect-ratio:auto!important;
    margin:0!important;transform-origin:center center;
    container-type:size;
    will-change:transform;
  }

  /* 统一字号体系：所有界面按同一套层级取字号（舞台固定 960×540，直接用 px） */
  :root{
    --fs-cap:13px;   /* 辅助小字：说明、加成、徽章数字 */
    --fs-sm:14px;    /* 次要文字：要求、提示、行标签 */
    --fs-md:16px;    /* 正文：章节名、按钮、卡片名 */
    --fs-lg:19px;    /* 小标题：面板标题、强调按钮 */
    --fs-xl:24px;    /* 大标题 */
    --fs-num:30px;   /* 结算/收益大数字 */
  }

  /* 首页 */
  #overlay.home-mode .home2 .res{font-size:var(--fs-sm)!important}
  #overlay.home-mode .home2 .res em{font-size:var(--fs-sm)!important}
  #overlay.home-mode .home2 .hstat{font-size:var(--fs-cap)!important}
  #overlay.home-mode .home2 .hname{font-size:18px!important}
  #overlay.home-mode .home2 .hwho,
  #overlay.home-mode .home2 .hmech em,
  #overlay.home-mode .home2 .hirow2{font-size:var(--fs-cap)!important}
  #overlay.home-mode .home2 .hstars img{width:22px!important;height:22px!important}
  #overlay.home-mode .home2 .heroimg .hero-stars img{width:26px!important;height:26px!important}
  #overlay.home-mode .home2 .h2go{font-size:18px!important}
  #overlay.home-mode .home2 .h2func button,
  #overlay.home-mode .home2 .h2func button em{font-size:var(--fs-cap)!important}
  #overlay.home-mode .home2 .sname{font-size:var(--fs-md)!important}
  #overlay.home-mode .home2 .sstat{font-size:var(--fs-sm)!important}
  #overlay.home-mode .home2 .sstars{font-size:var(--fs-md)!important}
  #overlay.home-mode .home2 .smech{font-size:var(--fs-cap)!important}

  /* 战斗 HUD */
  .wavelabel{font-size:var(--fs-sm)!important}
  main.playing #sleeprow .lbl{font-size:15px!important}
  main.playing #killcnt{font-size:15px!important}
  main.playing #coinhud em{font-size:var(--fs-md)!important}
  main.playing #serviceGoals>b{font-size:11px!important}
  main.playing #serviceGoals .goal-lines{font-size:9.5px!important;line-height:1.35}
  main.playing #serviceGoals .goal-stars img{width:11px!important}
  main.playing #slots .slotbtn{font-size:var(--fs-cap)!important}
  main.playing #slots .slotbtn em{font-size:12px!important}
  main.playing #msg{font-size:var(--fs-sm)!important}

  /* 设置弹层 */
  #modal .mhead b{font-size:22px!important}
  #mClose{font-size:var(--fs-md)!important}
  #modal .mrow,
  #modal .mrow > span:first-child{font-size:var(--fs-sm)!important}
  #modal .mrow > span:last-child{font-size:var(--fs-cap)!important}
  #modal .seg button{font-size:var(--fs-md)!important}
  #modal .mrow #sound,
  #modal #sound{font-size:var(--fs-md)!important}
  #modal > .mcard > div:not(.mhead):not(.mhint):not(.msec){font-size:var(--fs-cap)!important}

  /* 局内升级 / 商店 / 工具升级弹层 */
  #upgPanel .sh b{font-size:22px!important}
  #upgClose,#upgPanel .coin,.upgLabel{font-size:var(--fs-sm)!important}
  #upgPanel .coin b{font-size:17px!important}
  .tcard b,.mut b{font-size:var(--fs-md)!important}
  .tcard em,.mut em{font-size:var(--fs-cap)!important}
  .buy{font-size:var(--fs-sm)!important}
  #toolUpModal .tu-head b{font-size:22px!important}
  #toolUpModal .tu-fund{font-size:var(--fs-sm)!important}
  #toolUpModal .tu-close,#toolUpModal .tu-buy{font-size:var(--fs-sm)!important}
  #toolUpModal .tu-n b{font-size:17px!important}
  #toolUpModal .tu-n em,#toolUpModal .tu-ok{font-size:var(--fs-cap)!important}
  #waveShop .ws-head b{font-size:23px!important}
  #waveShop .ws-fund,#waveShop .ws-item b,#waveShop .ws-item em{font-size:15px!important}
  #waveShop .ws-desc,#waveShop .ws-item small{font-size:12px!important}
  #waveShop .ws-go{font-size:18px!important}
  #waveShop .ws-hint{font-size:14px!important}
  .itemcard b{font-size:var(--fs-sm)!important}
  .itemcard em{font-size:17px!important}
  .itemcard small{font-size:var(--fs-cap)!important}

  /* 开场 */
  #skipIntro{font-size:15px!important}
  #intro .ilogo .isub{font-size:var(--fs-cap)!important}

  /* ===== 全站顶栏统一规格 ===== */
  :root{
    --hud-logo-h:46px;   /* 左上 logo 统一高度 */
    --hud-pill-h:32px;   /* 资源胶囊统一高度 */
    --hud-icon:24px;     /* 胶囊内图标 */
    --hud-pill-fs:16px;  /* 胶囊内数字 */
    --hud-gap:10px;      /* 胶囊/按钮间距 */
    --hud-btn:32px;      /* 顶栏圆形按钮 */
  }

  /* 首页顶栏 */
  #overlay.home-mode .home2 .h2banner{width:auto!important;height:var(--hud-logo-h)!important;left:14px!important;top:10px!important}
  #overlay.home-mode .home2 .h2ui{padding:10px 14px!important}
  #overlay.home-mode .home2 .h2top{display:flex!important;width:auto!important;grid-template-columns:none!important;
    justify-content:flex-end!important;align-items:center!important;gap:var(--hud-gap)!important;
    margin-left:auto!important;transform:translateX(-14px)!important}
  #overlay.home-mode .home2 .res{position:relative!important;width:auto!important;min-width:0!important;height:var(--hud-pill-h)!important;
    box-sizing:border-box!important;display:inline-flex!important;align-items:center!important;justify-content:flex-start!important;
    padding:0 12px 0 24px!important;gap:6px!important;font-size:var(--hud-pill-fs)!important}
  #overlay.home-mode .home2 .res .res-i{position:absolute!important;left:-8px!important;top:50%!important;transform:translateY(-50%)!important;
    height:var(--hud-icon)!important;width:auto!important;max-width:none!important;margin:0!important}
  #overlay.home-mode .home2 .res em{font-size:var(--hud-pill-fs)!important;line-height:1!important;overflow:visible!important;
    min-width:1ch;text-align:center}
  #overlay.home-mode .home2 .res + .res{margin-left:0!important;width:auto!important}
  /* 图标宽度不同（钞票宽、勋章窄），按图标宽度给左内边距，保证图标到数字的间距一致 */
  #overlay.home-mode .home2 .res:nth-of-type(1){padding-left:35px!important}
  #overlay.home-mode .home2 .res:nth-of-type(2){padding-left:22px!important}
  #overlay.home-mode .home2 .h2tbtn{width:var(--hud-btn)!important;height:var(--hud-btn)!important}
  #overlay.home-mode .home2 .h2tbtn img{height:var(--hud-btn)!important;max-height:var(--hud-btn)!important}

  /* 工具选择页顶栏 */
  #overlay section.prep2 .prep2-top{height:54px!important}
  #overlay section.prep2 .prep2-banner{width:auto!important;height:var(--hud-logo-h)!important}
  #overlay section.prep2 .prep2-chapter{font-size:17px!important;min-width:230px!important}
  #overlay section.prep2 .prep2-topright{gap:var(--hud-gap)!important}
  #overlay section.prep2 .pres{position:relative!important;height:var(--hud-pill-h)!important;min-width:0!important;box-sizing:border-box!important;
    padding:0 12px 0 24px!important;gap:6px!important;font-size:var(--hud-pill-fs)!important}
  #overlay section.prep2 .pres img{position:absolute!important;left:-8px!important;top:50%!important;transform:translateY(-50%)!important;
    height:var(--hud-icon)!important;width:auto!important;max-width:none!important;filter:drop-shadow(0 1px 2px #000a)}
  #overlay section.prep2 .pres em{font-size:var(--hud-pill-fs)!important;overflow:visible!important}
  #overlay section.prep2 .pres:nth-of-type(1){padding-left:35px!important}
  #overlay section.prep2 .pres:nth-of-type(2){padding-left:22px!important}
  #overlay section.prep2 .prep2-gear{height:var(--hud-btn)!important;width:var(--hud-btn)!important}

  /* 战斗顶栏（参考图二）：波次胶囊 / 睡眠胶囊 / 金币 / 按钮，第二行状态药丸 */
  main.playing header{
    display:grid!important;grid-template-columns:auto auto minmax(0,1fr) auto auto!important;
    grid-template-areas:"lg wv sl cn tl" "st st st st st"!important;
    align-items:center!important;column-gap:11px!important;row-gap:4px!important;
    height:auto!important;min-height:0!important;padding:5px 14px 6px!important;
    background:none!important;border-bottom:0!important
  }
  main.playing header > b[role=button]{grid-area:lg;width:46px!important;height:44px!important;
    background:transparent url(assets/art/ui/pass06/home.webp) center/contain no-repeat!important;
    font-size:0!important;cursor:pointer;filter:drop-shadow(0 2px 2px #14182488);transition:transform .08s ease-out,filter .12s ease-out}
  main.playing header > b:focus-visible{outline:2px solid #ffda86;border-radius:6px}
  main.playing header > b:active{transform:scale(.94);filter:brightness(1.1)}
  main.playing .wavedots{grid-area:wv;display:flex!important;flex-direction:column-reverse!important;align-items:center!important;justify-content:center!important;
    gap:3px!important;height:42px!important;padding:2px 11px!important;box-sizing:border-box!important;border-radius:13px!important;
    background:rgba(7,14,26,.72)!important;border:1px solid rgba(202,169,107,.42)!important}
  main.playing .wavebar{display:flex!important;align-items:center!important;gap:5px!important}
  main.playing .wavebar i{width:10.5px!important;height:10.5px!important;border-radius:50%!important;
    border-color:rgba(202,169,107,.6)!important;background:rgba(255,255,255,.2)!important}
  main.playing .wavebar i.fill{background:linear-gradient(180deg,#ffe6ab,#e7b555)!important;border-color:rgba(255,230,171,.85)!important}
  main.playing .wavelabel{font-size:12px!important;margin:0!important;color:#ffe6ab!important;line-height:1!important}
  main.playing #sleeprow{grid-area:sl;position:relative!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;transform:none!important;
    display:flex!important;align-items:center!important;gap:8px!important;width:100%!important;min-width:0!important;
    height:42px!important;box-sizing:border-box!important;padding:0 12px 0 26px!important;
    border-radius:999px!important;background:rgba(7,14,26,.72)!important;border:1px solid rgba(202,169,107,.45)!important}
  main.playing #sleeprow .s-moon{position:absolute!important;left:-8px!important;top:50%!important;transform:translateY(-50%)!important;
    width:36px!important;height:36px!important;border-radius:0!important;box-shadow:none!important;
    background:url(assets/art/ui/combat/ic_sleep.webp) center/contain no-repeat!important;
    filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))}
  main.playing #sleepbar{flex:1 1 auto!important;min-width:0!important;height:22px!important;border-radius:999px!important;
    background:#132536!important;border:1.5px solid rgba(202,169,107,.55)!important;
    box-shadow:inset 0 2px 4px rgba(0,0,0,.55)!important;overflow:hidden!important}
  main.playing #sleepbar i{height:100%!important;border-radius:999px 0 0 999px!important;
    background:linear-gradient(180deg,#8fe36b,#4fae37)!important}
  main.playing #sleepbar i.low{background:linear-gradient(180deg,#ff9b85,#e0553f)!important}
  main.playing #sleepval{font-size:13px!important;letter-spacing:.04em!important}
  main.playing #hudright{grid-area:cn;display:flex!important;align-items:center!important;justify-content:flex-end!important;margin:0!important}
  main.playing #sideTools{grid-area:tl;display:flex!important;align-items:center!important;gap:8px!important;margin:0!important}
  main.playing #coinhud{position:relative!important;height:36px!important;box-sizing:border-box!important;gap:7px!important;
    padding:0 13px!important}
  main.playing #coinhud img{position:static!important;left:auto!important;top:auto!important;transform:none!important;
    height:24px!important;width:24px!important;max-width:none!important;object-fit:contain!important;flex:0 0 auto!important}
  main.playing #coinhud em{font-size:18px!important;min-width:1ch!important}
  main.playing #hudStats{grid-area:st;display:flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;padding-left:0!important}
  main.playing #hudStats .hs{height:30px!important;padding:0 12px 0 29px!important;gap:6px!important}
  main.playing #hudStats .hs b{font-size:15px!important}
  main.playing #hudStats .hs img{width:30px!important;height:30px!important;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))}
  #sideTools{gap:8px!important}
  #sideTools button{width:34px!important;height:34px!important;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;border-radius:0!important}

  /* 摇杆：比拍键略大，靠上并向内收，拇指自然落点；大小滑条仍用 --stick-scale */
  main.playing #stick{width:calc(116px * var(--stick-scale,1))!important;height:calc(116px * var(--stick-scale,1))!important;bottom:56px!important}
  main.playing.lefty #stick{left:48px!important;right:auto!important;bottom:48px!important}
  main.playing:not(.lefty) #stick{right:48px!important;left:auto!important;bottom:48px!important}
  main.playing #knob{width:calc(54px * var(--stick-scale,1))!important;height:calc(54px * var(--stick-scale,1))!important}
  /* 拍/钩键与摇杆同一水平线（中心对齐：摇杆 bottom 48 + 116/2 = 106；按键 bottom 54 + 104/2 = 106） */
  main.playing #hit{width:104px!important;height:104px!important;bottom:54px!important;top:auto!important;font-size:34px!important}
  main.playing.lefty #hit{left:auto!important;right:48px!important}
  main.playing:not(.lefty) #hit{right:auto!important;left:48px!important}

  /* 夜视蚊枪「瞄」小按钮：贴在射键右上方、右边界与射键对齐，仅枪战关卡显示；点击切换开镜/闭镜 */
  #gunAimBtn{position:absolute;z-index:40;display:none;place-items:center;
    width:54px;height:54px;border-radius:50%;box-sizing:border-box;padding:0;
    border:2.5px solid rgba(126,226,232,.85);
    background:radial-gradient(circle at 50% 38%,rgba(42,74,88,.94),rgba(10,20,30,.9));
    color:#c9f8f4;font:700 21px/1 system-ui;letter-spacing:0;
    box-shadow:0 3px 0 rgba(6,10,18,.55),0 0 14px rgba(90,200,214,.28);
    -webkit-tap-highlight-color:transparent;touch-action:none;cursor:pointer}
  #gunAimBtn:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(6,10,18,.55),0 0 18px rgba(140,240,244,.5);
    background:radial-gradient(circle at 50% 38%,rgba(74,126,140,.96),rgba(16,30,40,.92));color:#eafffd}
  main.playing.gun-mode #gunAimBtn{display:grid}
  /* 暂停时收起瞄按钮，避免它压在暂停蒙版之上 */
  main.is-paused #gunAimBtn{visibility:hidden!important}
  /* 射键 playing 态：宽104、bottom54；瞄按钮放在射键正上方、右边缘与射键右边界对齐，互不重叠 */
  main.playing.gun-mode:not(.lefty) #gunAimBtn{left:calc(48px + 50px);bottom:calc(54px + 104px + 10px);right:auto}
  main.playing.gun-mode.lefty #gunAimBtn{right:48px;bottom:calc(54px + 104px + 10px);left:auto}

  /* 道具槽：固定方块，图标在上、名称/特性在下，长字截断不重叠；空槽虚线占位 */
  main.playing #slots{flex-direction:row!important;align-items:flex-end!important;gap:8px!important;width:auto!important;min-width:0!important;pointer-events:auto!important}
  main.playing #slots .slotbtn{position:relative!important;flex:0 0 auto!important;box-sizing:border-box!important;
    width:74px!important;min-width:74px!important;max-width:74px!important;
    height:74px!important;min-height:74px!important;max-height:74px!important;
    padding:4px 5px 3px!important;display:flex!important;flex-direction:column!important;align-items:center!important;
    justify-content:flex-start!important;gap:1px!important;border-radius:13px!important;overflow:hidden!important;
    border:2px solid rgba(198,158,92,.92)!important;background:rgba(10,18,30,.8)!important;
    box-shadow:0 3px 0 rgba(6,10,18,.55)!important}
  main.playing #slots .slotbtn img{position:static!important;transform:none!important;display:block!important;
    width:31px!important;height:31px!important;min-width:0!important;max-width:31px!important;
    object-fit:contain!important;margin-top:1px!important;flex:0 0 auto!important}
  main.playing #slots .slotbtn .i{position:static!important;transform:none!important;flex:0 0 auto!important;
    font-size:22px!important;line-height:27px!important}
  main.playing #slots .slotbtn span{position:static!important;left:auto!important;right:auto!important;bottom:auto!important;
    width:100%!important;flex:0 0 auto!important;font-size:11.5px!important;line-height:1.2!important;text-align:center!important;
    color:#ffe6ab!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
  main.playing #slots .slotbtn em{position:static!important;left:auto!important;right:auto!important;bottom:auto!important;
    width:100%!important;flex:0 0 auto!important;font-style:normal!important;font-size:9.5px!important;line-height:1.15!important;
    text-align:center!important;color:#a9c2d6!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
  main.playing #slots .slotbtn.placing{border-color:#ffe9a8!important;box-shadow:0 3px 0 rgba(6,10,18,.55),0 0 14px rgba(255,233,168,.6)!important}
  main.playing #slots .slotbtn.empty{justify-content:center!important;pointer-events:none!important;
    background:rgba(10,18,30,.4)!important;border:2px dashed rgba(198,158,92,.55)!important;box-shadow:none!important}
  main.playing #slots .slotbtn.empty::before{content:'+';font-family:var(--font-display,inherit);font-size:24px;line-height:1;color:rgba(255,230,171,.5)}

  /* 结算顶栏 */
  .result2 .res-topbar{height:54px!important;gap:var(--hud-gap)!important;padding:0 6px!important}

  .result2 .res-chapter{font-size:17px!important;margin-right:auto!important}
  .result2 .res-res{position:relative!important;height:var(--hud-pill-h)!important;box-sizing:border-box!important;margin-left:0!important;
    padding:0 12px 0 24px!important;gap:6px!important}
  .result2 .res-res img{position:absolute!important;left:-8px!important;top:50%!important;transform:translateY(-50%)!important;
    height:var(--hud-icon)!important;width:auto!important;max-width:none!important}
  .result2 .res-res em{font-size:var(--hud-pill-fs)!important}
  .result2 .res-res + .res-res{margin-left:0!important}
  /* 结算页两枚胶囊是最后一个/倒数第二个 span，用 nth-last-of-type 才能正确命中 */
  .result2 .res-res:nth-last-of-type(2){padding-left:35px!important}
  .result2 .res-res:last-of-type{padding-left:22px!important}
  .result2 .res-gear{width:var(--hud-btn)!important;height:var(--hud-btn)!important;background:none!important;border:0!important;
    padding:0!important;box-shadow:none!important;font-size:0!important}
  .result2 .res-gear img{width:100%;height:100%;object-fit:contain;display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))}

  /* 结算主区：按钮单独成列，与纸面留出间距。 */
  .result2 .res-main{padding:5px 0 2px!important;align-items:center!important;gap:14px!important}
  .result2 .res-panel{width:690px!important;flex:0 0 auto!important}
  .result2 .res-inner{inset:14.5% 6% 5.5% 6%!important;gap:9px!important}
  .result2 .res-stars{transform:none!important}
  .result2 .res-reward{padding-top:8px!important;padding-bottom:5px!important;margin-top:2px!important;gap:22px!important;justify-content:center!important}
  .result2 .rr-items{flex:0 0 auto!important;padding-right:0!important;gap:28px!important}
  .result2 .res-left{flex:0 0 42%!important;height:234px!important;align-self:flex-start!important;padding:0!important;overflow:hidden!important;background:#e8eef4!important}
  .result2 .res-state{position:absolute!important;inset:0!important;border-radius:8px!important}
  .result2 .res-state img{object-fit:cover!important;object-position:50% 42%!important}
  .result2 .res-comment{position:absolute!important;left:0!important;right:0!important;bottom:0!important;z-index:3!important;
    padding:18px 10px 7px!important;
    background:linear-gradient(180deg,rgba(255,250,238,0),rgba(255,250,238,.94) 45%)!important}
  .result2 .res-stat{height:40px!important;padding:0 9px!important;gap:5px!important;
    background:rgba(255,250,238,.62)!important;align-self:center!important}
  .result2 .res-stat.wide{height:44px!important}
  .result2 .rs-ic{position:static!important;width:28px!important;height:28px!important;transform:none!important}
  .result2 .rs-max{font-size:10px!important}
  .result2 .res-side{flex:0 0 141px!important;margin-left:0!important;gap:12px!important;position:relative!important;z-index:2!important}
  .result2 .res-btn{min-height:54px!important}
  .result2 .res-btn .b1{display:inline-flex!important;align-items:center!important;gap:6px!important}
  .result2 .res-btn .btn-ic{width:19px!important;height:19px!important;object-fit:contain!important;flex:0 0 auto!important}
  .result2 .res-btn.home .btn-ic{width:21px!important;height:21px!important}
  .result2 .rs-lb{font-size:11.5px!important}
  .result2 .res-rightcol{grid-template-columns:repeat(2,minmax(0,1fr))}
  .result2 .rs-v{font-size:20px!important}
  .result2 .rs-max{font-size:11px!important}

  /* 战斗服务目标：小号半透明紧凑面板，不挡画面 */
  main.playing #serviceGoals{top:78px!important;left:10px!important;width:max-content!important;max-width:190px!important;
    box-sizing:border-box!important;padding:5px 7px!important;border-radius:8px!important;background:rgba(10,18,30,.42)!important;
    white-space:nowrap!important;overflow:hidden!important}
  main.playing #serviceGoals>b{display:block!important;font-size:11px!important;line-height:1.2!important;margin-bottom:2px!important;opacity:.92}
  main.playing #serviceGoals .goal-stars{display:flex!important;gap:0!important;margin:1px 0 2px!important}
  main.playing #serviceGoals .goal-stars img{width:11px!important;height:11px!important}
  main.playing #serviceGoals .goal-lines{font-size:9.5px!important;line-height:1.35!important;
    white-space:pre!important;overflow-wrap:normal!important;opacity:.92}

  /* 夜色暂停蒙版：盖住战斗画面，但顶栏与服务目标保持可见 */
  main.playing header{z-index:36!important}
  main.playing #serviceGoals{z-index:36!important}
  #pauseVeil{position:absolute;inset:0;z-index:35;display:none;place-items:center;
    background:rgba(10,20,32,.74);backdrop-filter:blur(2px);cursor:pointer}
  #pauseVeil.on{display:grid}
  #pauseVeil .pv-box{text-align:center;color:#ffe6ab;text-shadow:0 2px 0 rgba(0,0,0,.7)}
  #pauseVeil b{display:block;font-family:var(--font-display);font-size:26px;font-weight:400;letter-spacing:.12em}
  #pauseVeil span{display:block;margin-top:8px;font-size:14px;color:#cfe0ee;letter-spacing:.08em}

  #rotateGate{
    position:fixed;inset:0;z-index:9999;display:none;place-items:center;
    padding:max(24px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom));
    background:radial-gradient(ellipse 120% 70% at 50% 30%,#243c50 0%,#0b1220 70%,#05080f 100%);
    color:#ffe6ab;text-align:center;user-select:none;
  }
  html.portrait #rotateGate{display:grid}
  #rotateGate .rg-box{display:flex;flex-direction:column;align-items:center;gap:13px}
  #rotateGate .rg-ic{
    width:92px;height:92px;color:#f2d693;display:block;
    filter:drop-shadow(0 4px 0 rgba(0,0,0,.5));
    animation:rgTilt 2.8s ease-in-out infinite;
  }
  #rotateGate b{
    font-family:var(--font-display,'GameCN','PingFang SC','Microsoft YaHei',sans-serif);
    font-size:23px;font-weight:400;letter-spacing:.08em;line-height:1.3;
    text-shadow:0 2px 0 rgba(0,0,0,.55);
  }
  #rotateGate span{font-size:13px;color:#93a4bd;letter-spacing:.06em}
  @keyframes rgTilt{0%,28%{transform:rotate(0)}62%,100%{transform:rotate(-90deg)}}
  @media(prefers-reduced-motion:reduce){#rotateGate .rg-ic{animation:none}}
  `;
  document.head.append(style);

  const gate = document.createElement('div');
  gate.id = 'rotateGate';
  gate.setAttribute('aria-live', 'polite');
  gate.innerHTML =
    '<div class="rg-box">' +
      '<svg class="rg-ic" viewBox="0 0 64 64" fill="none" stroke="currentColor" ' +
        'stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="24" y="10" width="16" height="32" rx="4"/>' +
        '<path d="M29.5 37.5h5"/>' +
      '</svg>' +
      '<b>请横屏游玩</b>' +
      '<span>把手机横过来，守夜更顺手</span>' +
    '</div>';
  document.body.appendChild(gate);

  let gatePaused = false;

  // ---------- 夜色暂停蒙版（DOM 层，盖住战斗控件） ----------
  const pauseVeil = document.createElement('div');
  pauseVeil.id = 'pauseVeil';
  pauseVeil.innerHTML = '<div class="pv-box"><b>夜色暂停</b><span>点击继续</span></div>';
  main.appendChild(pauseVeil);
  pauseVeil.addEventListener('click', () => {
    if (typeof running !== 'undefined' && running) paused = false;
  });
  (function syncPauseVeil() {
    const on = typeof running !== 'undefined' && running && paused === true;
    pauseVeil.classList.toggle('on', on);
    main.classList.toggle('is-paused', on);
    requestAnimationFrame(syncPauseVeil);
  })();

  // ---------- 首屏遮罩：字体与首屏关键图就绪后再揭开，避免旧结构闪一下 ----------
  const boot = document.getElementById('bootVeil');
  if (boot) {
    const BOOT_ART = [
      'assets/art/ui/logo/logo.webp',
      'assets/art/scenes/01-bedroom/background_final.webp',
      'assets/art/scenes/01-bedroom/background_after_turnover.webp',
      'assets/art/scenes/01-bedroom/skin_mask_leg.webp',
      'assets/art/scenes/scene5_river/background_final.webp',
      'assets/art/ui/home/office_skyline.webp',
      'assets/art/ui/star/star_on.webp',
      'assets/art/ui/star/star_off.webp',
      'assets/art/props/coin/coin.webp',
      'assets/art/ui/combat/ic_kill.webp',
      'assets/art/ui/combat/ic_sleep.webp',
      'assets/art/ui/combat/ic_wrong.webp',
      'assets/art/ui/combat/ic_combo.webp',
      'assets/art/ui/combat/hand.webp',
      'assets/art/ui/result/win_c.webp',
      'assets/art/ui/result/lose_c.webp',
      'assets/art/ui/result/ic_home.webp',
      'assets/art/ui/card/card_panel_wide.webp',
      'assets/art/scenes/01-bedroom/skin_mask_init.webp',
      'assets/art/ui/pass06/music-scene.webp',
      'assets/art/customers/cust6_musician/customer_close.webp',
    ];
    let loaded = 0;
    const count = () => {
      loaded++;
      const label = boot.querySelector('span');
      if (label) label.textContent = '正在准备今晚的委托… ' + Math.round((loaded / BOOT_ART.length) * 100) + '%';
    };
    const each = (src) => new Promise((resolve) => {
      const im = new Image();
      im.onload = () => { count(); resolve(); };
      im.onerror = () => { count(); resolve(); };
      im.src = src;
    });
    const fontsReady = (document.fonts && document.fonts.load)
      ? document.fonts.load('900 20px GameCN', '灭蚊事务所 今晚，睡个好觉')
      : Promise.resolve();
    const finish = () => {
      if (window.__bootResolve) { window.__bootResolve(); window.__bootResolve = null; }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        boot.classList.add('gone');
        setTimeout(() => boot.remove(), 420);
      }));
    };
    Promise.race([
      Promise.all([fontsReady, Promise.all(BOOT_ART.map(each))]),
      new Promise((r) => setTimeout(r, 8000)),
    ]).then(finish);
  }

  function fit() {
    const vw = html.clientWidth || window.innerWidth;
    const vh = html.clientHeight || window.innerHeight;
    const s = Math.min(vw / W, vh / H);
    main.style.transform = 'translate(-50%,-50%) scale(' + s.toFixed(5) + ')';
    window.__stageScale = s;

    const portrait = vh > vw;
    html.classList.toggle('portrait', portrait);
    if (portrait) {
      if (typeof running !== 'undefined' && running && !paused) {
        paused = true;
        gatePaused = true;
      }
      if (typeof keys !== 'undefined') keys.clear();
      if (typeof joy !== 'undefined') joy = { x: 0, y: 0 };
    } else if (gatePaused) {
      gatePaused = false;
      paused = false;
    }
  }

  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 160));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  fit();
})();
