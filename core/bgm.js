// ==== 灭蚊事务所 · 背景音乐（BGM） ====
// 事务所/开场：office_theme 循环；点「接受委托」进入守夜后切到 night_loop。
// 与主脚本的 sound 开关联动；并处理浏览器“首次手势后才能播放”的限制。
(function () {
  const OFFICE = (window.BGM_DATA && window.BGM_DATA.office) || 'assets/audio/bgm/office_theme.mp3';
  const NIGHT = (window.BGM_DATA && window.BGM_DATA.night) || 'assets/audio/bgm/night_loop.mp3';
  let BASE = 0.5;                   // 目标音量（可在设置里调，持久化）
  try { const v = parseFloat(localStorage.getItem('mosq.bgmVol')); if (isFinite(v)) BASE = Math.max(0, Math.min(1, v)); } catch (e) {}

  function mk(src) {
    const a = new Audio();
    a.loop = true;
    a.preload = 'none';   // 首次手势前不占用带宽
    a.volume = 0;
    a._src = src;
    return a;
  }
  const tracks = { office: mk(OFFICE), night: mk(NIGHT) };
  function loadTrack(which) {
    const a = tracks[which];
    if (!a.src) {
      a.src = a._src;
      a.preload = 'auto';
      try { a.load(); } catch (e) {}
    }
    return a;
  }
  const fadeTok = new WeakMap();
  let cur = 'office';
  let enabled = true;
  let suppressed = false;

  function fadeTo(el, to, ms) {
    if (!el) return;
    const token = {};
    fadeTok.set(el, token);
    const from = el.volume;
    const t0 = performance.now();
    (function step() {
      if (fadeTok.get(el) !== token) return;
      const p = Math.min(1, (performance.now() - t0) / ms);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * p));
      if (p < 1) requestAnimationFrame(step);
    })();
  }

  function ensurePlay(el) {
    if (!el) return;
    try { const pr = el.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  }

  function play(which) {
    if (which !== 'office' && which !== 'night') return;
    cur = which;
    if (suppressed) return;
    const on = loadTrack(which);
    const off = tracks[which === 'night' ? 'office' : 'night'];
    if (!enabled) { try { if (on.src) on.pause(); } catch (e) {} return; }
    ensurePlay(on);
    fadeTo(on, BASE, 700);
    if (off.src) {
      fadeTo(off, 0, 380);
      setTimeout(() => {
        if (cur !== which) return;
        try { if (off.volume < 0.03) off.pause(); } catch (e) {}
      }, 420);
    }
  }

  function syncEnabled() {
    if (enabled && (suppressed || pausedForGame)) return;
    if (enabled) {
      const el = loadTrack(cur);
      ensurePlay(el);
      fadeTo(el, BASE, 400);
    } else {
      fadeTo(tracks.office, 0, 240);
      fadeTo(tracks.night, 0, 240);
      setTimeout(() => {
        if (enabled) return;
        try { if (tracks.office.src) tracks.office.pause(); if (tracks.night.src) tracks.night.pause(); } catch (e) {}
      }, 260);
    }
  }

  // 首次用户手势后解锁播放（iOS / Chrome 自动播放策略）
  function unlock() {
    // Each input type can arrive for the first time halfway through a song.
    if (!enabled || suppressed || pausedForGame) return;
    const el = loadTrack(cur);
    ensurePlay(el);
    if (enabled) fadeTo(el, BASE, 600);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, unlock, { once: true, passive: true }));

  window.__bgm = play;
  // 节拍关播放真实曲目时压掉环境 BGM，避免叠音
  window.__bgmSuppress = function (v) {
    suppressed = !!v;
    if (suppressed) {
      fadeTo(tracks.office, 0, 160);
      fadeTo(tracks.night, 0, 160);
      setTimeout(() => {
        if (!suppressed) return;
        try { if (tracks.office.src) tracks.office.pause(); if (tracks.night.src) tracks.night.pause(); } catch (e) {}
      }, 190);
    } else if (enabled) {
      play(cur);
    }
  };
  window.__bgmSetEnabled = function (v) { enabled = !!v; if (suppressed) return; syncEnabled(); };
  window.__bgmResetOffice = function () { play('office'); };
  // 暂停/设置时停 BGM：立即静音并暂停两条轨；恢复时按 enabled/suppressed 重新起播
  let pausedForGame = false;
  window.__bgmPause = function () {
    pausedForGame = true;
    try { if (tracks.office.src) { tracks.office.volume = 0; tracks.office.pause(); } } catch (e) {}
    try { if (tracks.night.src) { tracks.night.volume = 0; tracks.night.pause(); } } catch (e) {}
  };
  window.__bgmResume = function () {
    if (!pausedForGame) return;
    pausedForGame = false;
    if (!enabled || suppressed) return;
    play(cur);
  };
  window.__bgmSetVolume = function (v) {
    BASE = Math.max(0, Math.min(1, Number(v) || 0));
    try { localStorage.setItem('mosq.bgmVol', String(BASE)); } catch (e) {}
    if (enabled && !suppressed && !pausedForGame) fadeTo(tracks[cur], BASE, 120);
  };
  window.__bgmState = function () {
    return {
      cur: cur, enabled: enabled,
      office: { paused: tracks.office.paused, vol: +tracks.office.volume.toFixed(2) },
      night: { paused: tracks.night.paused, vol: +tracks.night.volume.toFixed(2) },
    };
  };

  // 与“声音：开/关”按钮联动（关闭时也停 BGM）
  const sb = document.querySelector('#sound');
  if (sb) {
    const base = sb.onclick;
    sb.onclick = function (ev) {
      if (base) base.call(sb, ev);
      let on = true;
      try { on = !!sound; } catch (e) {}
      enabled = on;
      syncEnabled();
    };
  }

  // 首次手势前不下载音频；手势回调触发后再载入当前曲目
  cur = 'office';
})();
