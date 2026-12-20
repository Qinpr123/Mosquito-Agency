// 黑白判定蒙版：白色区域既是蚊子移动目的地，也是拍击误伤的区域界定范围。
// 卧室两种睡姿、客厅、河边与天台各用一张，坐标统一为 960 × 540。
(function () {
  const W = 960, H = 540;
  const SRCS = {
    livingroom: 'local-assets/masks/livingroom.svg',
    river: 'local-assets/masks/river.png',
    music: 'local-assets/masks/music.svg',
    init: 'assets/art/scenes/01-bedroom/skin_mask_init.webp',
    leg: 'assets/art/scenes/01-bedroom/skin_mask_leg.webp',
  };
  const data = { init: null, leg: null };   // { px:Uint8ClampedArray, w, h }
  const points = { init: [], leg: [] };     // 白色区域采样点（960×540 坐标）
  let mode = 'init';

  function load(key) {
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const im = new Image();
    im.onload = () => {
      // 矢量蒙版按逻辑像素采样，避免多占三块双倍分辨率画布。
      const w = key === 'init' || key === 'leg' ? im.naturalWidth : W;
      const h = key === 'init' || key === 'leg' ? im.naturalHeight : H;
      cv.width = w; cv.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(im, 0, 0, w, h);
      let d;
      try { d = ctx.getImageData(0, 0, w, h).data; } catch (e) { return; }
      data[key] = { px: d, w, h };
      const pts = [];
      const step = Math.max(3, Math.floor(Math.min(w, h) / 120));
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const i = (y * w + x) * 4;
          if (d[i] > 128 && d[i + 3] > 40) pts.push({ x: (x + .5) / w * W, y: (y + .5) / h * H });
        }
      }
      points[key] = pts;
      cv.width = 0;
    };
    im.src = SRCS[key];
  }
  Object.keys(SRCS).forEach(load);

  // 单点是否落在白色（暴露皮肤）区域
  function hit(px, py) {
    const d = data[mode];
    if (!d) return null;
    const ix = Math.floor(px / W * d.w), iy = Math.floor(py / H * d.h);
    if (ix < 0 || iy < 0 || ix >= d.w || iy >= d.h) return false;
    const i = (iy * d.w + ix) * 4;
    return d.px[i] > 128;
  }

  // 圆形（工具拍面/爆炸范围）是否压到白色区域：采样中心 + 若干外圈点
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

  // 取圆内距离 (px,py) 最近的暴露皮肤点（爆炸误伤时用来标记真正被波及的位置）
  function contact(px, py, r) {
    const d = data[mode];
    if (!d) return null;
    if (hit(px, py)) return { x: px, y: py };
    let best = null, bd = 1e9;
    const step = Math.max(2, r / 14);
    for (let yy = py - r; yy <= py + r; yy += step) {
      for (let xx = px - r; xx <= px + r; xx += step) {
        const dist = Math.hypot(xx - px, yy - py);
        if (dist > r) continue;
        if (hit(xx, yy) && dist < bd) { bd = dist; best = { x: xx, y: yy }; }
      }
    }
    return best;
  }

  // 取一个白色区域内的随机点（蚊子目的地）
  function sample() {
    const pts = points[mode];
    if (pts && pts.length) return pts[(Math.random() * pts.length) | 0];
    return null;
  }

  function setMode(m) {
    if (Object.hasOwn(SRCS, m)) mode = m;
  }

  window.__skin = { hit, hitCircle, contact, sample, setMode, get ready() { return !!data[mode]; }, get mode() { return mode; } };
  window.__skinSetMode = setMode;

  // 手掌击中音效：用一组预加载的 <audio> 轮流复用，命中即时发声且可靠
  const hhPool = [];
  try {
    for (let i = 0; i < 4; i++) {
      const a = new Audio((window.SFX_DATA && window.SFX_DATA.hand_hit) || 'assets/audio/sfx/hand_hit.mp3');
      a.preload = 'auto'; a.volume = 0.4;
      hhPool.push(a);
    }
  } catch (e) {}
  let hhTurn = 0;
  window.__handHit = function () {
    try {
      if (typeof sfx === 'function' && typeof SFX !== 'undefined' && SFX.buf && SFX.buf.hand_hit) {
        sfx('hand_hit', { vol: 0.42, rate: 0.96 + Math.random() * 0.08 });
        return;
      }
    } catch (e) {}
    if (!hhPool.length) return;
    if (typeof sound !== 'undefined' && !sound) return;
    const a = hhPool[hhTurn]; hhTurn = (hhTurn + 1) % hhPool.length;
    try { a.currentTime = 0; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  };

  // ---------- 代码合成的音效：炸弹蚊爆炸 / 吊钟蚊响铃 ----------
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
  window.__boom = function () {
    if (typeof sound !== 'undefined' && !sound) return;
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
  window.__bellTone = function () {
    if (typeof sound !== 'undefined' && !sound) return;
    // 优先播放正式钟声素材；音频未就绪时退回下方的合成铃音
    try {
      if (typeof sfx === 'function' && typeof SFX !== 'undefined' && SFX.buf && SFX.buf.bell) {
        sfx('bell', { vol: 0.7, rate: 0.98 + Math.random() * 0.06 });
        return;
      }
    } catch (e) {}
    const c = sAC(); if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      const t = c.currentTime;
      [[880, 0.0], [1320, 0.12]].forEach(function (p, i) {
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(p[0], t + p[1]);
        o.frequency.exponentialRampToValueAtTime(p[0] * 0.72, t + p[1] + 0.55);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t + p[1]);
        g.gain.exponentialRampToValueAtTime(0.16, t + p[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + p[1] + 0.62);
        o.connect(g); g.connect(c.destination); o.start(t + p[1]); o.stop(t + p[1] + 0.65);
      });
    } catch (e) {}
  };
})();
