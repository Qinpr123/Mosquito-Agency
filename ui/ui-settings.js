// 侧边悬浮按钮 + 暂停/设置二级弹窗（参考「羊了个羊」的两侧小按钮）
// 打开即暂停；可调摇杆位置 / 大小 / 透明度 / 声音。
// 必须最后加载。
(function () {
  const $ = (s) => document.querySelector(s);
  const main = $('main');
  const stick = $('#stick');

  const KEY = 'mosq.settings';
  const cfg = { scale: 1, alpha: 1, side: 'left', sound: true };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  if (!cfg.prefVersion) { cfg.side = 'left'; cfg.prefVersion = 2; }
  if (cfg.side !== 'left' && cfg.side !== 'right') cfg.side = 'left';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };

  // ---------- 侧边按钮 ----------
  const tools = document.createElement('div');
  tools.id = 'sideTools';
  tools.innerHTML =
    '<button id="pauseBtn" aria-label="暂停">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.2" y="4.4" width="4.4" height="15.2" rx="1.8"/><rect x="13.4" y="4.4" width="4.4" height="15.2" rx="1.8"/></svg>' +
    '</button>' +
    '<button id="setBtn" aria-label="设置"><img src="assets/art/ui/home/btn_gear.webp" alt=""></button>';
  // 放进顶栏，避免和睡眠条/武器栏重叠
  (document.querySelector('header') || main).appendChild(tools);

  // ---------- 弹窗 ----------
  const modal = document.createElement('div');
  modal.id = 'modal';
  modal.innerHTML =
    '<div class="mcard">' +
      '<div class="mhead"><b>暂停</b><button id="mClose">继续游戏</button></div>' +
      '<div class="msec">' +
        '<div class="mrow"><span>摇杆位置</span><div class="seg" id="segSide">' +
          '<button data-side="left">左</button><button data-side="right">右</button></div></div>' +
        '<div class="mrow"><span>摇杆大小</span><input id="rSize" type="range" min="80" max="135" value="100"></div>' +
        '<div class="mrow"><span>摇杆透明</span><input id="rAlpha" type="range" min="35" max="100" value="100"></div>' +
        '<div class="mrow"><span>声音</span><button id="soundToggle" type="button">声音：开</button></div>' +
        '<div class="mrow"><span>音乐音量</span><input id="rBgm" type="range" min="0" max="100" value="50"><span id="rBgmVal">50</span></div>' +
        '<div class="mrow"><span>音效音量</span><input id="rSfx" type="range" min="0" max="100" value="90"><span id="rSfxVal">90</span></div>' +
      '</div>' +
      '<div class="mfoot"><button id="backOffice" type="button">回到事务所</button></div>' +
    '</div>';
  main.appendChild(modal);
  const themes = ['帆布','电台','手账'];
  const themeRow = document.createElement('div');
  themeRow.className = 'card-themes';
  themeRow.setAttribute('role','group');
  themeRow.setAttribute('aria-label','设置卡样式');
  modal.querySelector('.mfoot').prepend(themeRow);
  function changeTheme(i) {
    modal.dataset.theme=String(i);
    Array.from(themeRow.children).forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
  }
  themes.forEach((name,i)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>{cfg.theme=i;changeTheme(i);save();};
    themeRow.appendChild(button);
  });
  changeTheme(themes[cfg.theme]?cfg.theme:0);
  modal.querySelectorAll('input[type=range]').forEach(input=>{
    input.setAttribute('aria-label',input.previousElementSibling.textContent);
    if (!input.nextElementSibling) input.insertAdjacentHTML('afterend','<span></span>');
    const paint=()=>{
      const p=(input.value-input.min)/(input.max-input.min);
      input.style.setProperty('--p',p*100+'%');
      input.nextElementSibling.textContent=input.value;
    };
    input.addEventListener('input',paint);
    queueMicrotask(paint);
  });

  // 旧的「灵敏度」辅助条与现代 UI 无关，整体移除（灵敏度已不再可调）
  const oldHelp = document.querySelector('input[aria-label="操作灵敏度"]');
  if (oldHelp) { const bar = oldHelp.closest('div'); if (bar) bar.remove(); }

  let open = false;
  let wasRunning = false;

  function applyStick() {
    // 尺寸走 CSS 变量（ui-stage 里 92px 基准 * scale），与拍键同基准
    main.style.setProperty('--stick-scale', String(cfg.scale));
    stick.style.opacity = cfg.alpha;
    main.classList.toggle('lefty', cfg.side === 'left');
    modal.querySelectorAll('#segSide button').forEach((b) =>
      b.classList.toggle('on', b.dataset.side === cfg.side));
  }

  function show() {
    if (open && modal.classList.contains('open')) return;
    open = true;
    wasRunning = running && !paused;
    if (running) paused = true;
    modal.querySelector('.mhead b').textContent = running ? '夜色暂停' : '设置';
    modal.querySelector('#mClose').textContent = running ? '继续游戏' : '完成';
    modal.classList.add('open');
  }
  function hide() {
    if (!open) return;
    open = false;
    modal.classList.remove('open');
    if (wasRunning) paused = false;
  }

  // 暂停：直接用画布上已有的「夜色暂停 · 点击继续」蒙版（polish.js 绘制），
  // 暂停键只切换 paused；点画布即继续。设置齿轮仍打开设置面板。
  $('#pauseBtn').onclick = () => { if (!running) { show(); return; } paused = !paused; };
  window.__showSettings = show;
  $('#setBtn').onclick = show;
  modal.querySelector('#mClose').onclick = hide;

  // 回到事务所：关闭面板交给主页逻辑接管（不再「继续游戏」），清干净残留音频
  modal.querySelector('#backOffice').onclick = () => {
    open = false;
    wasRunning = false;
    modal.classList.remove('open');
    // 先强制停掉局内长音/音效挂起，再恢复静音态，最后交回主页
    if (window.__sfxSetEnabled) {
      try { window.__sfxSetEnabled(false); } catch (e) {}
      try { window.__sfxSetEnabled(sound); } catch (e) {}
    }
    if (typeof window.__beatAudioStop === 'function') { try { window.__beatAudioStop(); } catch (e) {} }
    if (typeof window.__showHome === 'function') { try { window.__showHome(); } catch (e) {} }
  };

  // 摇杆位置
  modal.querySelectorAll('#segSide button').forEach((b) => {
    b.onclick = () => { cfg.side = b.dataset.side; save(); applyStick(); };
  });
  // 大小 / 透明
  const rSize = modal.querySelector('#rSize');
  const rAlpha = modal.querySelector('#rAlpha');
  rSize.value = String(Math.round(cfg.scale * 100));
  rAlpha.value = String(Math.round(cfg.alpha * 100));
  rSize.oninput = () => { cfg.scale = Number(rSize.value) / 100; save(); applyStick(); };
  rAlpha.oninput = () => { cfg.alpha = Number(rAlpha.value) / 100; save(); applyStick(); };

  // 音量：音乐（BGM）/ 音效（SFX）
  const rBgm = modal.querySelector('#rBgm');
  const rSfx = modal.querySelector('#rSfx');
  const rBgmVal = modal.querySelector('#rBgmVal');
  const rSfxVal = modal.querySelector('#rSfxVal');
  const readNum = (k, d) => { try { const v = parseFloat(localStorage.getItem(k)); return isFinite(v) ? Math.max(0, Math.min(1, v)) : d; } catch (e) { return d; } };
  const initBgm = readNum('mosq.bgmVol', 0.5);
  const initSfx = readNum('mosq.sfxVol', 0.9);
  rBgm.value = String(Math.round(initBgm * 100)); rBgmVal.textContent = rBgm.value;
  rSfx.value = String(Math.round(initSfx * 100)); rSfxVal.textContent = rSfx.value;
  rBgm.oninput = () => {
    const v = Number(rBgm.value) / 100; rBgmVal.textContent = rBgm.value;
    if (window.__bgmSetVolume) window.__bgmSetVolume(v);
  };
  rSfx.oninput = () => {
    const v = Number(rSfx.value) / 100; rSfxVal.textContent = rSfx.value;
    try { localStorage.setItem('mosq.sfxVol', String(v)); } catch (e) {}
    if (window.__sfxSetVolume) window.__sfxSetVolume(v);
  };
  try { if (window.__bgmSetVolume) window.__bgmSetVolume(initBgm); } catch (e) {}
  try { if (window.__sfxSetVolume) window.__sfxSetVolume(initSfx); } catch (e) {}

  const soundToggle = $('#sound');
  modal.querySelector('#soundToggle').replaceWith(soundToggle);
  sound = cfg.sound !== false;
  window.__bgmSetEnabled(sound);
  if (window.__sfxSetEnabled) { try { window.__sfxSetEnabled(sound); } catch (e) {} }
  if (soundToggle) {
    soundToggle.setAttribute('aria-pressed',String(sound));
    try { soundToggle.textContent = sound ? '声音：开' : '声音：关'; } catch (e) {}
    soundToggle.onclick = () => {
      cfg.sound = sound = !sound;
      soundToggle.setAttribute('aria-pressed',String(sound));
      save();
      if (sound) sfxUnlock();
      soundToggle.textContent = sound ? '声音：开' : '声音：关';
      if (window.__bgmSetEnabled) window.__bgmSetEnabled(sound);
      if (window.__sfxSetEnabled) window.__sfxSetEnabled(sound);
      if (sound && typeof sfx === 'function') sfx('coin', { vol: 0.35 });
    };
  }

  // 弹窗打开时，点画布不能误触「继续」或攻击
  const cv = document.querySelector('canvas');
  ['pointerdown', 'pointerup'].forEach((t) =>
    cv.addEventListener(t, (e) => {
      if (open) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true));

  // 键盘空格也拦一下
  window.addEventListener('keydown', (e) => {
    if (open && (e.code === 'Space' || e.key === 'Escape')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Escape') hide();
    }
  }, true);

  applyStick();

  // ---------- 样式 ----------
  const style = document.createElement('style');
  style.textContent = `
  /* 收进顶栏：不再绝对定位浮在画面上 */
  #sideTools{position:static;display:flex;gap:8px;align-items:center;margin-left:8px;pointer-events:auto}
  #sideTools button{
    pointer-events:auto;position:static;width:32px;height:32px;border-radius:50%;
    display:grid;place-items:center;padding:0;border:0;background:none;box-shadow:none;
    color:#ffe6ab;transition:transform .08s ease-out;
  }
  #sideTools button:active{transform:scale(.88)}
  #sideTools #pauseBtn svg{width:26px;height:26px;fill:currentColor;filter:drop-shadow(0 2px 0 rgba(0,0,0,.6))}
  #sideTools #setBtn img{width:100%;height:100%;object-fit:contain;display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))}

  #modal{
    position:absolute;inset:0;z-index:40;display:none;
    align-items:center;justify-content:center;padding:16px;
    background:rgba(6,10,18,.72);backdrop-filter:blur(3px);
  }
  #modal.open{display:flex}
  #modal .mcard{
    width:100%;max-width:540px;padding:8px 14px;
    border:34px solid transparent;border-radius:0;
    border-image:url(assets/art/ui/card/card_panel_wide.webp?v=2) 120 fill / 34px stretch;
    background:none;box-shadow:none;
  }
  #modal .mhead{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
  #modal .mhead b{font-family:var(--font-display);font-size:20px;color:var(--gold-2);letter-spacing:.06em}
  #mClose{
    padding:8px 14px;border-radius:10px;font-size:13px;font-family:var(--font-ui);
    background:linear-gradient(180deg,#fff2cf,#f0cf92);color:#16283a;
    border:3px solid var(--edge);box-shadow:0 3px 0 var(--edge);
  }
  #mClose:active{transform:translateY(3px);box-shadow:0 0 0 var(--edge)}
  #modal .msec{display:flex;flex-direction:column;gap:9px;margin-bottom:8px}
  #modal .mfoot{margin-top:6px;display:flex;justify-content:flex-end}
  #modal .mfoot #backOffice{
    padding:9px 16px;border-radius:10px;font-size:13px;font-family:var(--font-ui);
    background:linear-gradient(180deg,#456882,#3a5a72);color:#e9f0fb;
    border:3px solid var(--edge);box-shadow:0 4px 0 var(--edge);
  }
  #modal .mfoot #backOffice:active{transform:translateY(3px);box-shadow:0 1px 0 var(--edge)}
  #modal .mrow{display:flex;align-items:center;gap:10px;font-size:12px;color:#c4d3e6}
  #modal .mrow > span:first-child{flex:0 0 68px;color:var(--muted);font-size:12px}
  #modal .mrow > span:last-child{flex:0 0 auto;min-width:26px;text-align:right;color:#8fa0b8;font-size:11px}
  #modal .mrow input[type=range]{flex:1}
  #modal .seg{display:flex;gap:6px;flex:1}
  #modal .seg button{
    flex:1;padding:8px;border-radius:10px;font-size:13px;font-family:var(--font-ui);
    background:linear-gradient(180deg,#456882,#3a5a72);color:#c4d3e6;
    border:3px solid var(--edge);box-shadow:0 4px 0 var(--edge);
  }
  #modal .seg button:active{transform:translateY(3px);box-shadow:0 1px 0 var(--edge)}
  #modal .seg button.on{
    background:linear-gradient(180deg,#fff2cf,#f0cf92);color:#16283a;
    box-shadow:0 4px 0 var(--edge),0 0 14px rgba(242,214,147,.45);
  }

  #modal .mrow #sound{flex:1; width:auto; margin:0; padding:7px 10px; border-radius:9px; font-size:12px;
    background:linear-gradient(180deg,#456882,#3a5a72); color:#e9f0fb;
    border:2px solid var(--edge); box-shadow:0 3px 0 var(--edge)}
  #modal .mrow #sound:active{transform:translateY(2px);box-shadow:0 1px 0 var(--edge)}
  #modal #sound{width:100%;padding:11px;border-radius:11px;font-size:14px;font-family:var(--font-ui);
    background:linear-gradient(180deg,#456882,#3a5a72);color:#e9f0fb;
    border:3px solid var(--edge);box-shadow:0 4px 0 var(--edge);
  }
  #modal > .mcard > div:not(.mhead):not(.mhint):not(.msec){
    display:flex;align-items:center;gap:9px;flex-wrap:wrap;font-size:12px;color:var(--muted);
  }
  #modal input[type=range]{
    -webkit-appearance:none;appearance:none;height:12px;border-radius:7px;
    background:#1d3346;border:2px solid var(--edge);box-shadow:inset 0 2px 0 rgba(0,0,0,.55);
  }
  #modal input[type=range]::-webkit-slider-thumb{
    -webkit-appearance:none;width:24px;height:24px;border-radius:50%;
    background:radial-gradient(circle at 35% 30%,#fffaf0,#e3cb9a);
    border:3px solid var(--edge);box-shadow:0 2px 0 rgba(6,10,18,.7);
  }
  #modal .mcard{padding:16px 15px!important; max-height:100%; overflow:auto; touch-action:pan-y}
  #modal .mrow input[type=range]{min-width:0}
  #modal .mrow input{touch-action:auto}
  #modal .mhead b{font-size:22px}
  #modal .mrow > span:first-child{font-size:12px;letter-spacing:.02em}
  `;
  document.head.append(style);
})();
