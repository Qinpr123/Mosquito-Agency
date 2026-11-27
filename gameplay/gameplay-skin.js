// 黑白判定蒙版：白色区域既是蚊子移动目的地，也是拍击误伤的区域界定范围。
// 初始 → 场景一-初始黑白判定；翻身露腿后 → 场景一-露腿后黑白判定。
// 坐标统一到 960×540 的游戏逻辑空间。
(function () {
  const W = 960, H = 540;
  const images = {
    init: 'assets/art/scenes/01-bedroom/skin_mask_init.webp',
    leg: 'assets/art/scenes/01-bedroom/skin_mask_leg.webp',
  };
  const data = { init: null, leg: null };     // { px:Uint8ClampedArray, w, h }
  const points = { init: [], leg: [] };       // 白色区域采样点（960×540 坐标）
  let mode = 'init';
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d', { willReadFrequently: true });

  function build(key) {
    const im = new Image();
    im.onload = () => {
      const w = im.naturalWidth, h = im.naturalHeight;
      cv.width = w; cv.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(im, 0, 0);
      let d;
      try { d = ctx.getImageData(0, 0, w, h).data; } catch (e) { return; }
      data[key] = { px: d, w, h };
      // 采样白色像素作为蚊子落脚点 / 目的地
      const pts = [];
      const step = Math.max(3, Math.floor(Math.min(w, h) / 120));
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const i = (y * w + x) * 4;
          if (d[i] > 128 && d[i + 3] > 40) pts.push({ x: x / w * W, y: y / h * H });
        }
      }
      points[key] = pts;
    };
    im.src = images[key];
  }
  build('init'); build('leg');

  function cur() { return mode === 'leg' && data.leg ? 'leg' : (data.init ? 'init' : (data.leg ? 'leg' : null)); }

  // 单点是否落在白色（暴露皮肤）区域
  function hit(px, py) {
    const k = cur();
    if (!k) return null;
    const d = data[k];
    const ix = Math.floor(px / W * d.w), iy = Math.floor(py / H * d.h);
    if (ix < 0 || iy < 0 || ix >= d.w || iy >= d.h) return false;
    const i = (iy * d.w + ix) * 4;
    return d.px[i] > 128;
  }

  // 圆形（工具拍面）是否压到白色区域：采样中心 + 若干外圈点
  function hitCircle(px, py, r) {
    if (hit(px, py) === null) return false;
    if (hit(px, py)) return true;
    const rings = [0.55, 1];
    for (const f of rings) {
      for (let a = 0; a < 12; a++) {
        const ang = a / 12 * Math.PI * 2;
        if (hit(px + Math.cos(ang) * r * f, py + Math.sin(ang) * r * f)) return true;
      }
    }
    return false;
  }

  // 取一个白色区域内的随机点（蚊子目的地）
  function sample() {
    const k = cur();
    const arr = k ? points[k] : null;
    if (arr && arr.length) return arr[(Math.random() * arr.length) | 0];
    return null;
  }
  function setMode(m) { mode = m; }

  window.__skin = { hit, hitCircle, sample, setMode, get ready() { return data.init || data.leg; } };
  window.__skinSetMode = setMode;

  // 轻捏工具图（点击轻捏按钮时临时切换显示）
  try { window.__pinchImage = new Image(); window.__pinchImage.src = 'assets/art/ui/combat/pinch.webp'; } catch (e) {}

  // 手掌击中音效：用一组预加载的 <audio> 轮流复用，命中即时发声且可靠
  const hhPool = [];
  try {
    for (let i = 0; i < 4; i++) {
      const a = new Audio('assets/audio/sfx/hand_hit.mp3');
      a.preload = 'auto'; a.volume = 0.4;     // 音量调低
      hhPool.push(a);
    }
  } catch (e) {}
  let hhTurn = 0;
  window.__handHit = function () {
    // 优先走统一音效层（打包后是内嵌 data URI，file:// 也能响）
    try {
      if (typeof sfx === 'function' && typeof SFX !== 'undefined' && SFX.buf && SFX.buf.hand_hit) {
        sfx('hand_hit', { vol: 0.42, rate: 0.96 + Math.random() * 0.08 });
        return;
      }
    } catch (e) {}
    if (!hhPool.length) return;
    const a = hhPool[hhTurn]; hhTurn = (hhTurn + 1) % hhPool.length;
    try { a.currentTime = 0; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  };

  // ---------- 代码合成的音效：爆浆 / 爆炸 ----------
  let sctx = null;
  function sAC() {
    if (!sctx) { try { sctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    return sctx;
  }
  function noiseBuf(c, dur) {
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    return buf;
  }
  // 爆浆：优先播放录制音效；缓冲未就绪时退回合成声
  window.__squish = function () {
    try {
      if (typeof sfx === 'function' && typeof SFX !== 'undefined' && ((SFX.buf && SFX.buf.pinch_squish) || (SFX.el && SFX.el.pinch_squish))) {
        sfx('pinch_squish', { vol: 0.85, rate: 0.96 + Math.random() * 0.08 });
        return;
      }
    } catch (e) {}
    const c = sAC(); if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const t = c.currentTime;
      const src = c.createBufferSource(); src.buffer = noiseBuf(c, 0.16);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
      f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(320, t + 0.14);
      const g = c.createGain(); g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(f); f.connect(g); g.connect(c.destination); src.start(t); src.stop(t + 0.17);
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(430, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.12);
      const og = c.createGain(); og.gain.setValueAtTime(0.22, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.14);
    } catch (e) {}
  };
  // 爆炸：低频轰鸣 + 噪声冲击
  window.__boom = function () {
    const c = sAC(); if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const t = c.currentTime;
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.45);
      const og = c.createGain(); og.gain.setValueAtTime(0.6, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.5);
      const src = c.createBufferSource(); src.buffer = noiseBuf(c, 0.42);
      const f = c.createBiquadFilter(); f.type = 'lowpass';
      f.frequency.setValueAtTime(1900, t); f.frequency.exponentialRampToValueAtTime(220, t + 0.4);
      const g = c.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      src.connect(f); f.connect(g); g.connect(c.destination); src.start(t); src.stop(t + 0.44);
    } catch (e) {}
  };
})();
