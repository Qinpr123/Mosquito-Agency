// 开场序章：交代背景故事 → 逐字弹出的招牌 Logo。可跳过。
// 覆盖在出诊准备面板之上；播完自动移除。
(function () {
  const main = document.querySelector('main');
  // 迭代美术时可以直接刷新到委托簿，不改存档或解锁状态。
  if (new URLSearchParams(location.search).has('skipIntro')) return;
  const LINES = [
    '六月的雨下不透，闷得人睡不着。',
    '老陈把开了二十年的「灭蚊事务所」留给了你。',
    '今晚，隔壁王阿姨打来电话——',
    '她孙子被咬得整宿哭。',
    '守住他，直到天亮。',
  ];
  const PER_LINE = 1500;
  const LOGO_MS = 2400;
  const TOTAL = LINES.length * PER_LINE + LOGO_MS;
  const TITLE = '灭蚊事务所';

  const el = document.createElement('div');
  el.id = 'intro';
  el.innerHTML =
    '<div class="ibg"></div><div class="iscrim"></div>' +
    '<div class="ibox">' +
      '<p class="iline"></p>' +
      '<div class="ilogo">' +
        '<img class="ilogoimg" src="assets/art/ui/logo/logo.webp" alt="灭蚊事务所">' +
        '<i class="isub">NIGHT SHIFT · 守夜</i>' +
      '</div>' +
    '</div>' +
    '<button id="skipIntro">跳过</button>' +
    '<div class="ibar"><i></i></div>';
  main.appendChild(el);

  const lineEl = el.querySelector('.iline');
  const logoEl = el.querySelector('.ilogo');
  const bar = el.querySelector('.ibar i');
  bar.style.transition = 'width ' + TOTAL + 'ms linear';

  let idx = -1;
  let timer = null;
  let done = false;

  function next() {
    idx++;
    if (idx >= LINES.length) { showLogo(); return; }
    lineEl.classList.remove('show');
    requestAnimationFrame(() => {
      lineEl.textContent = LINES[idx];
      lineEl.classList.add('show');
    });
    timer = setTimeout(next, PER_LINE);
  }

  function showLogo() {
    lineEl.classList.remove('show');
    logoEl.classList.add('show');
    timer = setTimeout(finish, LOGO_MS);
  }

  function finish() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    el.classList.add('gone');
    window.homeSound?.('incoming');
    setTimeout(() => el.remove(), 420);
  }

  el.querySelector('#skipIntro').onclick = finish;

  // 等首屏资源就绪后再开演，避免遮罩揭开时剧情已经播掉一半
  const ready = window.__bootReady || Promise.resolve();
  const fallback = new Promise((r) => setTimeout(r, 9000));
  Promise.race([ready, fallback]).then(() => {
    requestAnimationFrame(() => {
      if (done) return;
      bar.style.width = '100%';
      next();
    });
  });

  const style = document.createElement('style');
  style.textContent = `
  #intro{position:absolute;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;
    overflow:hidden;transition:opacity .4s ease-out;background:#05080f}
  #intro.gone{opacity:0;pointer-events:none}
  #intro .ibg{position:absolute;inset:0;
    background:url(assets/art/scenes/01-bedroom/background_light.webp) center/cover no-repeat;
    filter:brightness(.5) saturate(.85);transform:scale(1.04);
    animation:introZoom 10s ease-out forwards}
  @keyframes introZoom{from{transform:scale(1.04)}to{transform:scale(1.12)}}
  #intro .iscrim{position:absolute;inset:0;
    background:linear-gradient(180deg,rgba(5,8,15,.72) 0%,rgba(5,8,15,.55) 45%,rgba(5,8,15,.92) 100%)}
  #intro .ibox{position:relative;padding:0 26px;text-align:center;max-width:660px;margin-bottom:0}
  #intro .iline{
    margin:0;font-family:var(--font-display);font-size:26px;line-height:1.75;
    color:#f4ead2;letter-spacing:.04em;
    text-shadow:0 3px 0 rgba(0,0,0,.7);
    opacity:0;transform:translateY(10px);
    transition:opacity .45s ease-out,transform .45s ease-out;
  }
  #intro .iline.show{opacity:1;transform:translateY(0)}

  /* 招牌 Logo：逐字弹出 */
  #intro .ilogo{display:none;flex-direction:column;align-items:center;gap:12px}
  #intro .ilogo.show{display:flex}
  #intro .ilogoimg{
    width:84%;max-width:420px;display:block;
    opacity:0;transform:translateY(-34px) scale(.62) rotate(-7deg);
    animation:logoIn .72s cubic-bezier(.18,1.6,.42,1) forwards;
    filter:drop-shadow(0 10px 18px rgba(0,0,0,.65));
  }
  @keyframes logoIn{
    0%{opacity:0;transform:translateY(-34px) scale(.62) rotate(-7deg)}
    62%{opacity:1;transform:translateY(5px) scale(1.07) rotate(1.5deg)}
    100%{opacity:1;transform:translateY(0) scale(1) rotate(-1deg)}
  }
  #intro .ilogo b{
    display:inline-block;font-family:var(--font-display);font-weight:400;
    font-size:46px;line-height:1;
    color:#ffe0a0;
    -webkit-text-stroke:3.5px #2b1a0a;paint-order:stroke fill;
    text-shadow:0 5px 0 #2b1a0a,0 10px 16px rgba(0,0,0,.55);
    opacity:0;transform:translateY(-46px) scale(.35) rotate(-14deg);
    animation:popIn .52s cubic-bezier(.18,1.7,.42,1) forwards;
  }
  #intro .iword b:nth-child(odd){--tilt:-3deg}
  #intro .iword b:nth-child(even){--tilt:2.5deg}
  @keyframes popIn{
    0%{opacity:0;transform:translateY(-46px) scale(.35) rotate(-14deg)}
    62%{opacity:1;transform:translateY(6px) scale(1.16) rotate(var(--tilt,0))}
    100%{opacity:1;transform:translateY(0) scale(1) rotate(var(--tilt,0))}
  }
  #intro .ilogo .isub{
    font-style:normal;font-size:12px;letter-spacing:.34em;color:#c8a86f;
    opacity:0;animation:fadeUp .6s ease-out 1s forwards;
  }
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:.95;transform:none}}

  #skipIntro{
    position:absolute;right:16px;bottom:34px;z-index:2;
    padding:8px 16px;border-radius:10px;font-size:13px;font-family:var(--font-ui);
    background:rgba(28,42,68,.85);color:#c4d3e6;
    border:2px solid var(--edge,#060a12);box-shadow:0 3px 0 var(--edge,#060a12);
  }
  #intro .ibar{position:absolute;left:26px;right:26px;bottom:16px;height:4px;border-radius:2px;
    background:rgba(255,255,255,.12);overflow:hidden}
  #intro .ibar i{display:block;height:100%;width:0;border-radius:2px;
    background:linear-gradient(90deg,#e2a94e,#ffeec2)}
  @media(prefers-reduced-motion:reduce){
    #intro .ilogo b{animation-duration:.01s}
  }
  `;
  document.head.append(style);
})();
