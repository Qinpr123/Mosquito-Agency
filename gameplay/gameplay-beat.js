// 节拍诱蚊盒（第 12~16 关 · 天台录音棚）—— 摇杆选位 · 动机节奏版
// 每关一首连贯的安眠曲（1~3 个乐章），没有波次打断：声波从屋顶扩散引来蚊群，
// 蚊子从夜空飞入、绕盒盘旋，临近拍点沿螺旋收拢，正好在拍点落到目标环。
// 摇杆/方向键在装置间选位，选中装置的拍点亮起时按「拍」；漏拍真蚊子才扣睡眠，空拍不扣睡眠、不断连击。
// 每种蚊型有固定节奏动机：单蚊一拍；装甲蚊二连「咚·咚」；分裂蚊拍一下后飞向另一台再跟拍两下；
// 群聚蚊一拍四下「哒哒哒哒」逐只吞掉；连线蚊沿斜线排成排依次连拍四下；长按蚊按住蓄满。
// 有真实曲目时静音全部合成节拍/命中音，只保留原曲；只有漏拍、长按提前松手扣睡眠并打断连击。
(function () {
  const B = CONFIG.beat;
  const DEFAULT_MODS = { windowMul: 1, sleepMul: 1, holdMul: 1, coinMul: 1 };
  function modsNow() {
    const m = window.__toolMods && window.__toolMods.beat;
    return m ? m : DEFAULT_MODS;
  }
  function clamp(v, a, b) {
    if (a == null) a = 0;
    if (b == null) b = 1;
    return v < a ? a : v > b ? b : v;
  }
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function hexA(hex, a) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  // ---------- 调色 / 提示 ----------
  const TYPE_COLOR = {
    single: '#ffd98a', armor: '#bfe6ff', split: '#ff9ad0',
    cluster: '#cfe36b', line: '#ffb3a0', hold: '#9fffe6', decoy: '#c9a0ff', flower: '#ffcf6e',
  };
  const TYPE_HINT = {
    single: '家蚊：单拍单击「哒」',
    flower: '花蚊：单拍单击，飞行轨迹左右摆荡',
    armor: '装甲蚊：一拍内双击「咚咚」',
    split: '分裂蚊：拍一下，它飞向另一台后再跟拍两下「一 + 二」',
    cluster: '群聚蚊：聚成一团后连续连按「哒哒哒哒」',
    line: '连线蚊：排成一排后依次连拍（一拍一只）',
    hold: '炸弹蚊：按住「拍」蓄力，直到光环蓄满再松',
    decoy: '伪装蚊：落在空拍里——别拍！收住手',
  };
  // 仅定位受击动画，谱面时钟与扣分不依赖这次采样。
  let hurtPoint;
  function nextHurtPoint() {
    const mask = window.__skin;
    return mask?.mode === 'music' && mask.sample() || { x: 751, y: 208 };
  }
  const LIGHTS = [[101, 73], [142, 54], [180, 45], [225, 31], [285, 20], [330, 9], [548, 38], [566, 66], [619, 90], [668, 88], [690, 132], [705, 96]];
  const NOTE_COLORS = ['#ffd166', '#ff9ad0', '#9fffe6', '#fff2c4'];
  const CALL_MOTIFS = {
    single: [[660, 0], [880, 0.085]],
    armor: [[330, 0], [247, 0.07], [330, 0.14]],
    split: [[587, 0], [784, 0.07], [587, 0.14]],
    cluster: [[523, 0], [659, 0.06], [784, 0.12]],
    line: [[494, 0], [587, 0.07], [740, 0.14], [880, 0.21]],
    hold: [[392, 0], [523, 0.13], [392, 0.26]],
    decoy: [[300, 0], [520, 0.16]],
    flower: [[740, 0], [988, 0.06], [740, 0.13]],
  };

  // ---------- 舞台主题：随乐章切换夜色、灯束、均衡器与镜头 ----------
  const THEMES = {
    intro:  { glow: '#7fa8ff', accent: '#cfe0ff', eqA: '#6f8fff', eqB: '#b8d0ff', top: '#050816', bot: '#17224a', zoom: 0.000, star: 0.35, beam: 0.05, energy: 0.30, confetti: 0 },
    verse:  { glow: '#b28cff', accent: '#ffd6f0', eqA: '#a47cff', eqB: '#ffb3d9', top: '#0a0820', bot: '#2a1848', zoom: 0.010, star: 0.60, beam: 0.25, energy: 0.45, confetti: 0 },
    drop:   { glow: '#ff6fc8', accent: '#8ff4ff', eqA: '#ff62c4', eqB: '#6ff0ff', top: '#12062a', bot: '#3a0f4e', zoom: 0.034, star: 1.25, beam: 0.55, energy: 0.85, confetti: 0.25 },
    drop2:  { glow: '#ff9a4d', accent: '#ffd86e', eqA: '#ff8a3d', eqB: '#ffd86e', top: '#1a0b18', bot: '#4a1a3a', zoom: 0.038, star: 1.35, beam: 0.60, energy: 0.90, confetti: 0.35 },
    drop3:  { glow: '#4dffd0', accent: '#8fb8ff', eqA: '#3dffd0', eqB: '#7fa8ff', top: '#041620', bot: '#0a3a48', zoom: 0.042, star: 1.45, beam: 0.60, energy: 0.92, confetti: 0.40 },
    break:  { glow: '#7fc4ff', accent: '#e8f4ff', eqA: '#78b8ff', eqB: '#d8ecff', top: '#061226', bot: '#152a4a', zoom: 0.000, star: 0.35, beam: 0.15, energy: 0.30, confetti: 0 },
    build:  { glow: '#ff8a4d', accent: '#ffe08a', eqA: '#ff6a4a', eqB: '#ffd06a', top: '#1a0610', bot: '#4a1020', zoom: 0.018, star: 1.80, beam: 0.45, energy: 0.80, confetti: 0 },
    finale: { glow: '#ffd86e', accent: '#ff9ad8', eqA: '#ffd86e', eqB: '#ff7ac8', top: '#1a0a24', bot: '#5a1a4a', zoom: 0.050, star: 1.80, beam: 0.70, energy: 1.00, confetti: 1 },
    outro:  { glow: '#8fb0ff', accent: '#e6eeff', eqA: '#7f9bff', eqB: '#ffe6c0', top: '#040814', bot: '#101c3a', zoom: 0.000, star: 0.30, beam: 0.08, energy: 0.22, confetti: 0 },
  };
  const THEME_KEYS = ['glow', 'accent', 'eqA', 'eqB', 'top', 'bot'];
  const THEME_NUM = ['zoom', 'star', 'beam', 'energy', 'confetti'];
  const HEX_CACHE = {};
  function hexRGB(hex) {
    let v = HEX_CACHE[hex];
    if (!v) {
      const h = String(hex || '#ffffff').replace('#', '');
      const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
      const n = parseInt(full, 16) || 0xffffff;
      v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      HEX_CACHE[hex] = v;
    }
    return v;
  }
  function mixRGB(a, b, k) {
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  function rgba(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')';
  }

  // ---------- 状态 ----------
  let on = false;
  let sections = [];
  let phrases = [];
  let clicks = [];
  let clickIdx = -1;
  let curSecIdx = 0;
  let T = 0;              // 曲目时间（秒）；负数 = 起拍倒数
  let songEndT = 0;
  let devices = 1;
  let layout = [];
  let layoutBase = [];
  let layoutTarget = [];   // 换段时装置数的目标落点，layout 平滑靠拢过去
  const SLOTS = layoutFor(4);
  let selected = 0;
  let holding = null;     // { step, phrase, startT, endT, perfect }
  let finished = false;
  let finishT = 0;
  let joyLatch = false;
  let hintedTypes = {};
  let devShow = [], devPulse = [], devFlash = [], devRot = [], devOff = [];
  let lastClick = null, lastClickT = 0, lastClickLen = 0.75, clickDisp = -1, beatGlow = 0;
  let errShake = 0, errFlash = 0, warmFlash = 0, hurtAt = -99, hurtDur = 0.55;
  let banner = null;
  let parts = [], rings = [], sonar = [], pops = [], motes = [], attackers = [], escapes = [];
  let actx = null;
  // 真实曲目 / 段落演出
  let hasMusic = false, musicSrc = '', musicOffset = 0;
  let musicAudio = null, musicStarted = false, musicFailed = false, bgmHeld = false;
  let musicBlocked = false, playRequest = 0;
  let trackVolume = .8;
  let themeKey = 'verse', prevThemeKey = 'verse', themeMix = 1, themeFlash = 0;
  let stageKick = 0;
  let STAGE_BURSTS = [];
  let STARS = [];

  // ---------- 声音 ----------
  function audioCtx() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function soundOn() { return typeof sound === 'undefined' ? true : !!sound; }
  function beep(freq, dur, vol, type, slideTo, delay) {
    if (!soundOn()) return;
    // Keep timing feedback audible under the score.
    vol *= (SFX._volume ?? .9);
    if (vol <= 0) return;
    if (hasMusic && !musicFailed && T >= 0) vol *= 0.48;
    const c = audioCtx();
    if (!c) return;
    try {
      const t0 = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  function clickBeat(accent) {
    beep(accent ? 900 : 640, 0.055, accent ? 0.07 : 0.042, 'sine', accent ? 660 : 480);
  }
  function callTone(type) {
    if (hasMusic && !musicFailed) return;
    const seq = CALL_MOTIFS[type] || CALL_MOTIFS.single;
    for (const n of seq) beep(n[0], 0.11, 0.03, 'triangle', null, n[1]);
  }
  // 命中垫音：小音量柔和铺底音，随连击在五声音阶上轻抬，不喧宾夺主也不复读鼓点。
  function drumHit(st, perfect) {
    if (!soundOn()) return;
    const root = [261.63, 293.66, 329.63, 392.0][st.dev & 3] || 261.63;
    const steps = [0, 2, 4, 7, 9, 12, 14, 16];
    const idx = Math.min(steps.length - 1, Math.floor((combo || 0) / 2));
    const f = root * Math.pow(2, steps[idx] / 12);
    beep(f, 0.18, perfect ? 0.052 : 0.04, 'sine');
    beep(f * 2, 0.10, perfect ? 0.02 : 0.013, 'triangle', null, 0.012);
  }
  function toneHoldDone() {
    beep(523.25, 0.14, 0.05, 'sine');
    beep(783.99, 0.20, 0.045, 'triangle', null, 0.05);
  }
  function toneJoin() {
    beep(523, 0.1, 0.042, 'triangle');
    beep(659, 0.1, 0.042, 'triangle', null, 0.09);
    beep(784, 0.16, 0.048, 'triangle', null, 0.18);
  }
  function toneSwitch() { beep(440, 0.045, 0.032, 'triangle', 520); }
  function toneErr() {
    beep(170, 0.17, 0.07, 'sawtooth', 90);
    beep(120, 0.16, 0.045, 'triangle', 70, 0.02);
  }
  function toneBuzz() { beep(235, 0.2, 0.042, 'sawtooth', 85); }
  function toneWhoosh() { beep(300, 0.15, 0.026, 'sine', 660); }

  // 原曲是主时钟。只在入场定位一次，渲染掉帧不应打断音频。
  function musicVolume() {
    let v = 0.8;
    try {
      const s = parseFloat(localStorage.getItem('mosq.bgmVol'));
      if (isFinite(s)) v = Math.min(1, Math.max(0, s * 1.4));
    } catch (e) {}
    return v;
  }
  function stopBeatMusic(releaseBgm) {
    pauseMusic();
    musicStarted = false;
    musicBlocked = false;
    if (releaseBgm && bgmHeld) {
      bgmHeld = false;
      if (typeof window.__bgmSuppress === 'function') { try { window.__bgmSuppress(false); } catch (e) {} }
    }
  }
  function ensureMusicEl() {
    if (!hasMusic || !musicSrc || musicFailed) return null;
    if (!musicAudio) {
      try {
        const a = new Audio();
        a.preload = 'auto';
        a.loop = false;
        a.src = musicSrc;
        a.addEventListener('error', function () { if(musicAudio===a){musicFailed=true;musicStarted=false;} });
        musicAudio = a;
      } catch (e) { musicAudio = null; musicFailed = true; }
    }
    return musicAudio;
  }
  function pauseMusic() {
    playRequest++;
    if (musicAudio && !musicAudio.paused) musicAudio.pause();
  }
  function playBeatMusic() {
    const a = ensureMusicEl();
    if (!a || musicBlocked || (a.ended && musicStarted)) return;
    const request = ++playRequest;
    try {
      // 倒计时可从歌曲中间开始。暂停续播直接使用暂停位置。
      if (!musicStarted) {
        const cue = Math.max(0, T - musicOffset);
        if (cue || a.currentTime) a.currentTime = cue;
      }
      trackVolume = musicVolume();
      a.volume = trackVolume;
      a.muted = !soundOn();
      musicStarted = true;
      const p = a.play();
      if (p) p.catch(function (err) {
        if (request !== playRequest || a !== musicAudio) return;
        musicStarted = false;
        if (err.name === 'NotAllowedError') musicBlocked = true;
        else musicFailed = true;
      });
    } catch (e) { musicFailed = true; musicStarted = false; }
  }
  function unlockBeatMusic() {
    if (!window.__beatMode || !hasMusic || !running || paused || !on) return;
    musicBlocked = false;
    if (T >= musicOffset && !musicStarted) playBeatMusic();
  }
  // 后台标签页可能收不到下一帧，立即停在当前位置。
  window.addEventListener('blur', pauseMusic);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseMusic(); });

  function readMusicClock() {
    const a = musicAudio;
    if (musicStarted && !musicFailed && a && !a.paused && !a.seeking && a.readyState >= 2) {
      T = Math.max(T, a.currentTime + musicOffset);
    }
  }
  function advanceSong(dt) {
    const a = musicAudio;
    if (!a || !hasMusic || musicFailed || musicBlocked || (musicStarted && a.ended)) {
      // 无音轨、播放受限或曲终后的结算尾拍仍可推进。
      T += dt;
      return;
    }
    if (T < musicOffset) {
      T = Math.min(musicOffset, T + dt);
      if (T < musicOffset) return;
    }
    if (!musicStarted || a.paused) playBeatMusic();
    // 加载或缓冲时谱面与音乐一起等待。静音时保留播放进度。
    readMusicClock();
    const muted = !soundOn();
    if (a.muted !== muted) a.muted = muted;
    const gain = musicOffset < 0 ? clamp((songEndT - T) / .8) : 1;
    if (a.volume !== trackVolume * gain) a.volume = trackVolume * gain;
  }
  function themeOf(sec, si) {
    if (sec && sec.theme && THEMES[sec.theme]) return sec.theme;
    if (!sec) return 'verse';
    const e = sec.energy != null ? sec.energy : (((sec.devices || 1) - 1) * 0.16 + Math.max(0, (sec.bpm || 84) - 80) / 120);
    if (e >= 0.72) return 'drop';
    if (e <= 0.32) return sections.length > 1 && si === sections.length - 1 ? 'outro' : 'intro';
    return 'verse';
  }
  function setTheme(key, si) {
    const k = THEMES[key] ? key : themeOf(sections[si], si);
    if (k !== themeKey) {
      prevThemeKey = themeKey;
      themeKey = k;
      themeMix = 0;
    }
  }
  function stagePalette() {
    const curT = THEMES[themeKey] || THEMES.verse;
    const prevT = THEMES[prevThemeKey] || curT;
    const k = clamp(themeMix);
    const e = k * k * (3 - 2 * k);
    const out = {};
    for (const key of THEME_KEYS) out[key] = mixRGB(hexRGB(prevT[key]), hexRGB(curT[key]), e);
    for (const key of THEME_NUM) out[key] = prevT[key] + (curT[key] - prevT[key]) * e;
    return out;
  }
  function initStars() {
    if (STARS.length) return;
    const r = rng(20261215);
    for (let i = 0; i < 64; i++) {
      STARS.push({
        x: 26 + r() * 640, y: 8 + r() * 236, s: 0.6 + r() * 1.7,
        ph: r() * 6.28, sp: 0.6 + r() * 1.8, tw: 0.4 + r() * 0.7,
      });
    }
  }
  function spawnStageBursts(sec, si, nOverride) {
    const th = THEMES[themeKey] || THEMES.verse;
    const cols = [hexRGB(th.glow), hexRGB(th.accent), hexRGB(th.eqB)];
    const e = sec && sec.energy != null ? sec.energy : 0.6;
    const n = nOverride != null ? nOverride : (e > 0.7 ? 4 : 2);
    const spots = [[210, 108], [468, 78], [650, 132], [120, 200], [540, 162], [330, 180]];
    for (let i = 0; i < n; i++) {
      const spt = spots[(i + si) % spots.length];
      STAGE_BURSTS.push({
        x: spt[0], y: spt[1], t0: T + i * 0.07, dur: 0.95 + (i % 2) * 0.22,
        colors: cols, n: 14 + Math.round(e * 10), power: 40 + e * 44, rot: i * 1.3 + si,
      });
    }
    if (STAGE_BURSTS.length > 16) STAGE_BURSTS.splice(0, STAGE_BURSTS.length - 16);
  }

  // ---------- 装备位置 ----------
  function layoutFor(n) {
    const lay = B.layouts[n] || B.layouts[1];
    return lay.map(function (p) { return { x: p[0], y: p[1] }; });
  }
  function gpt(d) {
    const p = layout[d] || SLOTS[d] || SLOTS[0];
    return { x: p.x, y: p.y - 42 }; // 盒口上方汇聚点：蚊群悬在盒顶外侧，不钻进盒里
  }

  // ---------- 曲目时间轴 ----------
  function preparePhrase(ph) {
    const r = rng(ph.seed);
    const home = gpt(ph.d);
    ph.lineAng = -0.55;
    ph.ax = Math.cos(ph.lineAng); ph.ay = Math.sin(ph.lineAng);
    ph.ents = [];
    const entryFor = function (k) {
      const ex = 110 + (((ph.seed >> 3) + k * 71) % 480); // 屋顶外的夜空
      const ey = -26 - ((k + ph.idx) % 3) * 12;
      return { ex: ex, ey: ey, curve: (r() - 0.5) * 90 };
    };
    // 等待区都在汇聚点外围（收缩环 25~65px 之外），且高于盒顶，不落在盒体/判定圈内
    if (ph.type === 'cluster') {
      ph.n = Math.max(3, ph.n | 0 || 4);
      for (let k = 0; k < ph.n; k++) {
        const a = k * 1.5708 + r() * 0.6;
        const rx = 76 + r() * 10, ry = 36 + r() * 6;
        const en = entryFor(k);
        ph.ents.push({
          kind: 'mosquito', size: 25, phase: r() * 6.28, flapSpeed: 42 + r() * 8,
          sx: Math.cos(a) * rx, sy: Math.sin(a) * ry, rx: rx, ry: ry,
          ang: a, sp: 0.8 + r() * 0.5, wob: 0, ex: en.ex, ey: en.ey, curve: en.curve,
        });
      }
    } else if (ph.type === 'line') {
      ph.n = Math.max(2, (ph.n | 0) || 4);
      const dirX = home.x > 500 ? -1 : 1;
      const cx = dirX * (44 + r() * 10);
      const cy = -(14 + r() * 16);
      for (let k = 0; k < ph.n; k++) {
        const off = k - (ph.n - 1) / 2;
        const en = entryFor(k);
        ph.ents.push({
          kind: 'flower', size: 37, phase: r() * 6.28, flapSpeed: 30 + r() * 6,
          sx: cx + Math.cos(ph.lineAng) * off * 20 + (r() - 0.5) * 8,
          sy: cy + Math.sin(ph.lineAng) * off * 20 + (r() - 0.5) * 6,
          off: off, ex: en.ex - off * 16, ey: en.ey - Math.abs(off) * 4, curve: en.curve * 0.5,
          sp: 1.4, wob: 3,
        });
      }
    } else if (ph.type === 'split') {
      const en = entryFor(0);
      const a = Math.PI + 0.15 + r() * (Math.PI - 0.3);
      const rx = 78 + r() * 10, ry = 40 + r() * 8;
      ph.ents.push({
        kind: 'split', size: 46, phase: r() * 6.28, flapSpeed: 38,
        sx: Math.cos(a) * rx, sy: Math.sin(a) * ry, ex: en.ex, ey: en.ey, curve: en.curve,
        sp: 1.2, wob: 4,
      });
      for (let k = 0; k < 2; k++) {
        const en2 = entryFor(k + 1);
        ph.ents.push({
          kind: 'split', size: 29, phase: r() * 6.28, flapSpeed: 46,
          sx: 0, sy: 0, ex: en2.ex, ey: en2.ey, curve: 0, sp: 0, wob: 0,
        });
      }
    } else if (ph.type === 'hold') {
      const en = entryFor(0);
      const a2 = Math.PI + 0.15 + r() * (Math.PI - 0.3);
      const rx = 80 + r() * 8, ry = 40 + r() * 8;
      ph.ents.push({
        kind: 'bomb', size: 48, phase: r() * 6.28, flapSpeed: 26,
        sx: Math.cos(a2) * rx, sy: Math.sin(a2) * ry, ex: en.ex, ey: en.ey, curve: en.curve,
        sp: 0.9, wob: 6,
      });
    } else if (ph.type === 'decoy') {
      // 伪装蚊：一只慢悠悠的假蚊悬在空拍上，诱你出手；不拍则自己飞走
      const en = entryFor(0);
      const a2 = Math.PI + 0.15 + r() * (Math.PI - 0.3);
      const rx = 70 + r() * 8, ry = 36 + r() * 8;
      ph.ents.push({
        kind: 'mosquito', size: 40, phase: r() * 6.28, flapSpeed: 20,
        sx: Math.cos(a2) * rx, sy: Math.sin(a2) * ry, ex: en.ex, ey: en.ey, curve: en.curve,
        sp: 0.5, wob: 7,
      });
    } else if (ph.type === 'flower') {
      // 花蚊：单拍，用花蚊贴图，飞行轨迹左右大幅摆荡
      const en = entryFor(0);
      const a4 = Math.PI + 0.15 + r() * (Math.PI - 0.3);
      const rx = 82 + r() * 10, ry = 42 + r() * 8;
      ph.ents.push({
        kind: 'flower', size: 40, phase: r() * 6.28, flapSpeed: 34 + r() * 6,
        sx: Math.cos(a4) * rx, sy: Math.sin(a4) * ry,
        ex: en.ex, ey: en.ey, curve: en.curve,
        sp: 1.05, wob: 8,
      });
    } else {
      const en = entryFor(0);
      const a3 = Math.PI + 0.15 + r() * (Math.PI - 0.3);
      const heavy = ph.type === 'armor';
      const rx = (heavy ? 76 : 78) + r() * 10, ry = 40 + r() * 8;
      ph.ents.push({
        kind: heavy ? 'armor' : 'mosquito', size: heavy ? 55 : 43,
        phase: r() * 6.28, flapSpeed: heavy ? 22 : 36,
        sx: Math.cos(a3) * rx, sy: Math.sin(a3) * ry,
        ex: en.ex, ey: en.ey, curve: en.curve,
        sp: heavy ? 0.7 : 1.15, wob: heavy ? 4 : 5,
      });
    }
  }

  function buildSong(data) {
    sections = []; phrases = []; clicks = []; clickIdx = -1;
    const raw = (data.waves || data.sections || []).slice();
    if (!raw.length) return false;
    hasMusic = !!(data.audio && String(data.audio).length);
    const nextSource = hasMusic ? String(data.audio) : '';
    if (musicAudio && musicAudio.getAttribute('src') !== nextSource) {
      musicAudio.pause();
      musicAudio = null;
    }
    musicSrc = nextSource;
    // A cue aligns the scored downbeat with a strong bar inside the original recording.
    musicOffset = hasMusic ? (Number(data.audioOffset) || 0) - (Number(data.audioCue) || 0) : 0;
    musicFailed = false;
    const pre = B.preBeats || 4;
    for (let i = 0; i < raw.length; i++) {
      const w = raw[i];
      const dev = Math.max(1, Math.min(4, w.devices || 1));
      const bpm = w.bpm || B.bpm || 84;
      const bl = 60 / bpm;
      let maxBeat = 0;
      for (const p of (w.phrases || [])) {
        const b = Number(p.b) || 0, type = p.t || 'single';
        let e = b;
        if (type === 'armor') e = b + 0.5;
        else if (type === 'split') e = b + 1.5;
        else if (type === 'cluster') e = b + (Math.max(3, p.n | 0 || 4) - 1) * 0.25; // 群聚蚊：一拍内连按（4 下占 1 拍，每下 1/4 拍）
        else if (type === 'line') e = b + Math.max(1, (p.n | 0) || 4) - 1;
        else if (type === 'hold') e = b + (p.hold || 2);
        if (e > maxBeat) maxBeat = e;
      }
      const absBeat = w.startBeat != null ? Math.max(0, Number(w.startBeat) || 0) : null;
      const durBeats = w.beats != null ? Math.max(1, Number(w.beats) || 1) : (maxBeat + 2);
      sections.push({
        idx: i, devices: dev, bpm: bpm, beatLen: bl, durBeats: durBeats,
        absBeat: absBeat, startT: 0, endT: 0, maxBeat: maxBeat, raw: w.phrases || [], phrases: [],
        name: w.name || '', theme: w.theme || '', energy: w.energy == null ? 0.5 : Number(w.energy),
      });
    }
    let tt = 0;
    let absMode = false;
    for (const s of sections) { if (s.absBeat != null) absMode = true; }
    if (absMode) {
      // 绝对拍点模式：所有段共用一个节拍网格（与真实曲目 120 BPM 对齐）
      const g0 = sections[0].beatLen;
      for (const s of sections) {
        const ab = s.absBeat != null ? s.absBeat : Math.round(tt / g0);
        s.startT = ab * g0;
        s.endT = s.startT + s.durBeats * s.beatLen;
      }
      songEndT = 0;
      for (const s of sections) { if (s.endT > songEndT) songEndT = s.endT; }
    } else {
      for (let i = 0; i < sections.length; i++) {
        const s = sections[i];
        s.startT = tt;
        s.endT = tt + s.durBeats * s.beatLen;
        tt = s.endT + (i < sections.length - 1 ? 2 * sections[i + 1].beatLen : 0);
      }
      songEndT = sections[sections.length - 1].endT;
    }
    let gidx = 0;
    for (const s of sections) {
      for (const p of s.raw) {
        const type = p.t || 'single';
        const b = Number(p.b) || 0;
        const d = Math.max(0, Math.min(s.devices - 1, p.d | 0));
        const to = p.to == null ? d : Math.max(0, Math.min(s.devices - 1, p.to | 0));
        const id = gidx++;
        const ph = {
          type: type, sec: s.idx, beat: b, d: d, to: to,
          n: Math.max(2, p.n || 4), hold: p.hold || 2,
          status: 'pending', idx: id, seed: id * 97 + 14,
          steps: [], at0: 0, atEnd: 0, appearT: 0, gatherT: 0, snapT: 0,
          failT: 0, doneT: 0, splitDone: false, splitT: 0,
          eaten: 0, consumes: [], eatsFrom: 0, eatsTo: 0, shiftT: -9, shiftK: 1,
          pulse: 0, hinted: false, warned: false, snapped: false,
        };
        const mk = function (bb, dev, kind, extra) {
          const st = { phrase: ph, beat: bb, at: s.startT + bb * s.beatLen, dev: dev, kind: kind, state: 'pending', judge: null };
          if (extra) Object.assign(st, extra);
          return st;
        };
        if (type === 'armor') {
          // 装甲蚊：一拍内双击「咚咚」（同一拍两个判定，相隔 0.22 拍）
          ph.steps.push(mk(b, d, 'armor1'));
          ph.steps.push(mk(b + 0.22, d, 'armor2'));
        } else if (type === 'split') {
          ph.steps.push(mk(b, d, 'splitA'));
          ph.steps.push(mk(b + 1, to, 'splitB1'));
          ph.steps.push(mk(b + 1.5, to, 'splitB2'));
        } else if (type === 'cluster') {
          ph.n = Math.max(3, p.n | 0 || 4);
          for (let k = 0; k < ph.n; k++) ph.steps.push(mk(b + k * 0.25, d, 'cluster' + (k + 1))); // 一拍四下：每下 1/4 拍
        } else if (type === 'line') {
          ph.n = Math.max(2, p.n | 0 || 4);
          for (let k = 0; k < ph.n; k++) ph.steps.push(mk(b + k, d, 'line' + (k + 1)));
        } else if (type === 'hold') {
          // 吊钟蚊/炸弹蚊：按住 hold 拍后松手
          ph.steps.push(mk(b, d, 'hold', { holdBeats: ph.hold }));
        } else if (type === 'decoy') {
          // 伪装蚊：落在空拍里，不出手；不推入任何判定 step（仅视觉诱饵，到点自动结算）
        } else {
          ph.steps.push(mk(b, d, 'single'));
        }
        if (type === 'decoy') {
          ph.at0 = ph.atEnd = s.startT + b * s.beatLen;
        } else {
          ph.at0 = ph.steps[0].at;
          ph.atEnd = ph.steps[ph.steps.length - 1].at + (type === 'hold' ? ph.hold * s.beatLen : 0);
        }
        // 提前 3 拍从夜空入场，绕盒盘旋；临近拍点沿螺旋旋入，正好在拍点归位
        const b0 = sections[0].beatLen;
        ph.appearT = Math.max(ph.at0 - 3.0 * s.beatLen, -pre * b0 + 0.4 * b0);
        ph.gatherT = ph.at0 - 1.55 * s.beatLen;   // 声波预警
        ph.snapT = ph.at0 - 1.15 * s.beatLen;     // 开始螺旋收拢
        ph.snapEndT = ph.at0 - 0.03 * s.beatLen;  // 落拍瞬间正好归位
        preparePhrase(ph);
        s.phrases.push(ph);
        phrases.push(ph);
      }
    }
    // 节拍器时间表（起拍倒数 + 每段网格）
    const b0 = sections[0].beatLen;
    for (let b = -pre; b < 0; b++) clicks.push({ t: b * b0, accent: false, pre: true, sec: 0, beat: b });
    for (const s of sections) {
      const beats = Math.ceil(s.durBeats);
      for (let b = 0; b <= beats; b++) {
        clicks.push({ t: s.startT + b * s.beatLen, accent: b % 4 === 0, pre: false, sec: s.idx, beat: b });
      }
    }
    clicks.sort(function (a, b) { return a.t - b.t; });
    const uniq = [];
    for (const c of clicks) {
      const last = uniq[uniq.length - 1];
      if (last && Math.abs(last.t - c.t) < 0.004) {
        if (c.accent) last.accent = true;
        continue;
      }
      uniq.push(c);
    }
    clicks = uniq;
    return true;
  }

  function secIndexAt(t) {
    let si = 0;
    for (let i = 1; i < sections.length; i++) {
      if (t >= sections[i].startT - 2 * sections[i].beatLen) si = i;
    }
    return si;
  }

  // ---------- 入场重置 ----------
  function initSong() {
    const data = window.__beatData || {};
    stopBeatMusic(true);
    if (!buildSong(data)) return;
    curSecIdx = 0;
    devices = sections[0].devices;
    layout = layoutFor(devices);
    layoutTarget = layout.map(function (p) { return { x: p.x, y: p.y }; });
    layoutBase = layout.map(function (p) { return { x: p.x, y: p.y }; });
    selected = 0;
    T = -(B.preBeats || 4) * sections[0].beatLen;
    finished = false; finishT = 0;
    holding = null;
    joyLatch = false;
    hintedTypes = {};
    errShake = 0; errFlash = 0; warmFlash = 0; hurtAt = -99;
    banner = null;
    devShow = []; devPulse = []; devFlash = [];
    for (let i = 0; i < 4; i++) { devShow.push(0); devPulse.push(0); devFlash.push(0); }
    parts = []; rings = []; sonar = []; pops = []; motes = []; attackers = []; escapes = [];
    lastClick = null; lastClickT = T - sections[0].beatLen; clickDisp = -1; beatGlow = 0;
    themeKey = themeOf(sections[0], 0);
    prevThemeKey = themeKey;
    themeMix = 1;
    themeFlash = 0.55;
    stageKick = 0;
    STAGE_BURSTS = [];
    initStars();
    musicStarted = false;
    if (hasMusic) {
      window.__bgmSuppress && window.__bgmSuppress(true);
      bgmHeld = true;
      ensureMusicEl();
    }
    window.__beatProgress = 0;
    window.__wave = 1;
    window.__waveTotal = sections.length;
    window.__beatHud = { sec: 1, sections: sections.length, name: sections[0].name || '', theme: themeKey };
    say('先推摇杆选到亮起的装置，收缩环落到目标圈、亮起时按「拍」');
  }

  // ---------- 装置选择 ----------
  function selectDevice(i) {
    if (i < 0 || i >= devices || i === selected) return;
    selected = i;
    toneSwitch();
    const p = layout[selected];
    if (p) {
      addRing(p.x, p.y - 2, '#ffe6ab', 22, 36, 0.24, 2, 0.6);
    }
  }
  function switchDevice(dx, dy) {
    if (devices <= 1 || !layout.length) return;
    const cur = layout[selected];
    let best = -1, bestScore = -1e9;
    for (let i = 0; i < devices; i++) {
      if (i === selected) continue;
      const p = layout[i];
      const vx = p.x - cur.x, vy = p.y - cur.y;
      const dist = Math.hypot(vx, vy) || 1;
      const dot = (vx / dist) * dx + (vy / dist) * dy;
      if (dot < 0.2) continue;
      const score = dot * 2 - dist / 500;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    // 方向不符时不切换（避免推左反而跳到右边装置）
    if (best >= 0 && best !== selected) selectDevice(best);
  }

  // ---------- 判定辅助 ----------
  function nextPendingStepForDev(i) {
    let best = null;
    for (const ph of phrases) {
      if (ph.status === 'done' || ph.status === 'failed') continue;
      for (const st of ph.steps) {
        if (st.state !== 'pending' || st.dev !== i) continue;
        if (!best || st.at < best.at) best = st;
      }
    }
    return best;
  }
  function stepReady(ph, st) {
    const idx = ph.steps.indexOf(st);
    if (idx > 0 && ph.steps[idx - 1].state !== 'done') return false;
    if ((st.kind === 'splitB1' || st.kind === 'splitB2') && !ph.splitDone) return false;
    if (st.kind === 'armor2' && ph.steps[0].state !== 'done') return false;
    return true;
  }
  function nextRingStep(i) {
    let best = null;
    for (const ph of phrases) {
      if (ph.status === 'done' || ph.status === 'failed') continue;
      for (const st of ph.steps) {
        if (st.state !== 'pending' || st.dev !== i) continue;
        if (!stepReady(ph, st)) continue;
        if (!best || st.at < best.at) best = st;
      }
    }
    return best;
  }
  function decoyNear(i, win) {
    // 该装置附近有伪装蚊的诱饵拍点处于可拍窗口 → 这一拍其实是空拍
    for (const ph of phrases) {
      if (ph.type !== 'decoy' || ph.status === 'done' || ph.status === 'failed') continue;
      if (ph.d !== i) continue;
      if (Math.abs(T - ph.at0) <= (win || 0.2)) return true;
    }
    return false;
  }
  function lurePhraseForDev(i, t) {
    let best = null;
    for (const ph of phrases) {
      if (ph.status === 'done' || ph.status === 'failed') continue;
      if (t < ph.appearT) continue;
      if (ph.d !== i && ph.to !== i) continue;
      if (!best || ph.at0 < best.at0) best = ph;
    }
    return best;
  }
  function stepLead(st) {
    const sec = sections[st.phrase.sec];
    const ph = st.phrase;
    const isFollow = ph.steps.indexOf(st) > 0;
    // 摇杆选位需要反应时间：加长收缩环前摇
    const lb = isFollow ? 1.05 : 2.1;
    let lead = lb * sec.beatLen;
    // 同一装置紧跟着上一拍时，缩短前摇让每个收缩环都从外圈完整起步
    let prevAt = -1e9;
    for (const ph2 of phrases) {
      if (ph2.sec !== ph.sec) continue;
      for (const s2 of ph2.steps) {
        if (s2 === st || s2.dev !== st.dev || s2.phrase === ph) continue;
        if (s2.at < st.at && s2.at > prevAt) prevAt = s2.at;
      }
    }
    if (prevAt > -1e8) {
      const gap = st.at - prevAt;
      if (gap < lead) lead = Math.max(0.16, gap * 0.85);
    }
    return Math.max(0.16, lead);
  }
  function ringBase(ph) {
    if (ph.type === 'line') return 40;
    if (ph.type === 'armor') return 31;
    if (ph.type === 'hold') return 29;
    if (ph.type === 'cluster') return 26;
    if (ph.type === 'split') return ph.splitDone ? 26 : 27;
    return 24;
  }
  function holdingCharge() {
    if (!holding) return 0;
    return clamp((T - holding.startT) / Math.max(0.08, holding.endT - holding.startT));
  }

  function press() {
    if (!window.__beatMode || !running || paused) return;
    audioCtx();
    readMusicClock();
    if (holding) return;
    if (T < -0.08) return; // 起拍倒数内不惩罚误触
    const mods = modsNow();
    const good = Math.max(B.goodWindow || 0.18, 0.20) * mods.windowMul;
    const perfect = Math.max(B.perfectWindow || 0.09, 0.10) * mods.windowMul;
    // 摇杆选位：只命中当前选中装置上的可用 pending step
    const st = nextRingStep(selected);
    if (st && Math.abs(T - st.at) <= good) {
      hitStep(st, Math.abs(T - st.at) <= perfect);
      return;
    }
    // 伪装蚊：空拍里亮着的诱饵，拍下去就是空拍（空拍不扣睡眠），要收手
    if (decoyNear(selected, good)) { penalize('empty', '空拍（伪装蚊）', selected); return; }
    // 其它装置上正有拍点临近：拍错装置
    let elsewhere = false;
    for (let i = 0; i < devices; i++) {
      if (i === selected) continue;
      const os = nextRingStep(i);
      if (os && Math.abs(T - os.at) <= good) { elsewhere = true; break; }
    }
    penalize('empty', elsewhere ? '拍错装置' : '空拍', selected);
  }

  function release() {
    if (!window.__beatMode || !running || paused) return;
    if (!holding) return;
    readMusicClock();
    const h = holding;
    const mods = modsNow();
    if (T >= h.endT - B.holdWindow * mods.windowMul) {
      holding = null;
      finishHold(h);
    } else {
      holding = null;
      failPhrase(h.phrase, 'holdBreak', h.step.dev);
    }
  }

  function hitStep(st, perfect) {
    drumHit(st,perfect);
    const ph = st.phrase;
    const mods = modsNow();
    const sec = sections[ph.sec];
    devFlash[st.dev] = 1;
    ph.pulse = 1;
    stageKick = Math.max(stageKick, perfect ? 1 : 0.62);
    const p = layout[st.dev] || layout[0] || { x: 480, y: 300 };
    const col = TYPE_COLOR[ph.type] || '#ffd98a';
    if (st.kind === 'hold') {
      st.state = 'holding';
      st.judge = perfect ? 'perfect' : 'good';
      holding = {
        step: st, phrase: ph, startT: T, perfect: !!perfect,
        endT: st.at + (st.holdBeats || 2) * sec.beatLen * mods.holdMul,
      };
      ph.status = 'active';
      pop(p.x, p.y - 126, '按住', '#9fffe6', 0.7);
      addRing(p.x, p.y - 42, col, 14, 46, 0.32, 3.2, 0.9);
      burstAt(p.x, p.y - 44, 6, col, false);
      spawnMote(p.x, p.y - 76, col, '♪', 15);
      say('按住「拍」不要松手，带着引信的炸弹蚊绕圈蓄力');
      return;
    }
    st.state = 'done';
    st.judge = perfect ? 'perfect' : 'good';
    if (perfect) window.__beatPerfect = (window.__beatPerfect || 0) + 1;
    window.__beatHits = (window.__beatHits || 0) + 1;
    combo = (combo || 0) + 1;
    if (combo > (window.__beatComboMax || 0)) window.__beatComboMax = combo;

    // 装甲第一拍：只裂甲，不吃掉本体
    if (ph.type === 'armor' && st.kind === 'armor1') {
      ph.status = 'active';
      ph.firstDone = true;
      pop(p.x, p.y - 126, '装甲裂开', '#bfe6ff', 0.62);
      addRing(p.x, p.y - 42, col, 14, 48, 0.3, 3.4, 0.9);
      burstAt(p.x, p.y - 44, 9, '#bfe6ff', false);
      spawnMote(p.x, p.y - 76, col, '♪', 14);
      say('装甲蚊裂开了！下一拍再拍一下');
      return;
    }

    const isLast = ph.steps[ph.steps.length - 1] === st;
    // 非最后一拍：吞掉一只实体（分裂母体 / 群聚一只 / 连线一只）
    if (!isLast) {
      const pos = entPos(ph, ph.eaten, T);
      if (pos) {
        ph.consumes.push({ t0: T, dev: st.dev, items: [itemOf(ph, ph.eaten, pos)] });
        if (ph.consumes.length > 8) ph.consumes.shift();
      }
      if (ph.type === 'line') {
        ph.eatsFrom = ph.eaten;
        ph.eatsTo = ph.eaten + 1;
        ph.shiftT = T; ph.shiftK = 0;
      }
      ph.eaten++;
      ph.status = 'active';
      if (ph.type === 'split' && st.kind === 'splitA') {
        ph.splitDone = true;
        ph.splitT = T;
        const tp = layout[ph.to] || p;
        pop(p.x, p.y - 126, '分裂 · 飞向另一台', '#ff9ad0', 0.72);
        addRing(p.x, p.y - 42, col, 12, 46, 0.28, 3, 0.85);
        addRing(tp.x, tp.y - 42, col, 12, 46, 0.34, 3, 0.85, 0.14);
        burstAt(p.x, p.y - 44, 8, '#ff9ad0', false);
        burstAt(tp.x, tp.y - 44, 8, '#ff9ad0', false);
        spawnMote(tp.x, tp.y - 76, '#ff9ad0', '♫', 15);
        say('分裂蚊一分为二飞向另一台！准备跟拍两下');
        return;
      }
      pop(p.x, p.y - 126, perfect ? '★ 完美' : '合格', perfect ? '#ffe08a' : '#c8f6d0', 0.5);
      addRing(p.x, p.y - 42, col, 12, 40, 0.26, 2.6, 0.8);
      burstAt(p.x + 4, p.y - 46, 5, col, false);
      spawnMote(p.x, p.y - 72, col, '♪', 12);
      return;
    }
    completePhrase(ph, st.dev, perfect ? 'perfect' : 'good', false);
  }

  function finishHold(h) {
    const st = h.step, ph = h.phrase;
    st.state = 'done';
    st.judge = h.perfect ? 'perfect' : 'good';
    if (h.perfect) window.__beatPerfect = (window.__beatPerfect || 0) + 1;
    window.__beatHits = (window.__beatHits || 0) + 1;
    window.__beatHold = (window.__beatHold || 0) + 1;
    combo = (combo || 0) + 1;
    if (combo > (window.__beatComboMax || 0)) window.__beatComboMax = combo;
    toneHoldDone();
    stageKick = Math.max(stageKick, h.perfect ? 1 : 0.7);
    completePhrase(ph, st.dev, h.perfect ? 'perfect' : 'good', true);
  }

  function itemOf(ph, k, pos) {
    const e = ph.ents[k];
    let flip = e.sx < 0;
    try {
      const m = entMotion(ph, k, T);
      if (m) flip = m.vx > 12 ? true : m.vx < -12 ? false : flip;
    } catch (err) {}
    return { kind: e.kind, size: e.size, x: pos.x, y: pos.y, phase: e.phase, flip: flip };
  }

  function completePhrase(ph, dev, judge, isHold) {
    if (ph.status === 'done' || ph.status === 'failed') return;
    const mods = modsNow();
    const perfect = judge === 'perfect';
    const sec = sections[ph.sec];
    const p = layout[dev] || layout[0] || { x: 480, y: 300 };
    const col = TYPE_COLOR[ph.type] || '#ffd98a';
    // 吞噬演出的起点
    const items = [];
    for (let k = ph.eaten; k < ph.ents.length; k++) {
      const pos = entPos(ph, k, T);
      if (pos) items.push(itemOf(ph, k, pos));
    }
    if (items.length) {
      ph.consumes.push({ t0: T, dev: dev, items: items });
      if (ph.consumes.length > 8) ph.consumes.shift();
    }
    ph.eaten = ph.ents.length;
    ph.status = 'done';
    ph.doneT = T;
    stageKick = Math.max(stageKick, perfect ? 1 : 0.6);
    const count = phraseCount(ph);
    kills += count;
    const gain = Math.max(1, Math.round(count * (B.coinBase || 1) * mods.coinMul));
    coins += gain;
    const txt = count > 1 ? (perfect ? '完美群吞' : '群吞') : (perfect ? '★ 完美' : '合格');
    pop(p.x, p.y - 126, txt, perfect ? '#ffe08a' : '#c8f6d0', 0.64);
    addRing(p.x, p.y - 42, col, 14, 56, 0.4, 3.6, 0.95);
    addRing(p.x, p.y - 42, '#fff3d0', 8, 32, 0.26, 2.2, 0.8);
    burstAt(p.x, p.y - 44, count > 1 ? 18 : 12, NOTE_COLORS[ph.idx % NOTE_COLORS.length], false);
    burstAt(p.x, p.y - 44, 4, col, false);
    spawnMote(p.x, p.y - 76, col, '♪', 16);
    if (count > 1) spawnMote(p.x + 10, p.y - 70, col, '♫', 13);
    // 深睡：连击进入更暖的流光状态
    if (combo > 0 && combo % 8 === 0 && running) {
      warmFlash = 1;
      if (combo === 8 || combo === 16) {
        banner = {
          t0: T, text: combo >= 16 ? '♫ 深睡 · 蚊声渐远' : '♪ 深睡 · 越拍越稳',
          color: '#ffe6b0',
        };
      }
      for (let i = 0; i < 6; i++) {
        spawnMote(140 + Math.random() * 620, 330 + Math.random() * 120, '#ffdca0', Math.random() < 0.5 ? '♪' : '♫', 12 + Math.random() * 5);
      }
      spawnStageBursts(sections[curSecIdx || 0], curSecIdx || 0, 2);
    }
  }

  function phraseCount(ph) {
    if (ph.type === 'cluster' || ph.type === 'line') return Math.max(1, ph.ents.length || ph.n | 0 || 4);
    return 1;
  }

  function penalize(kind, text, dev, ph) {
    const mods = modsNow();
    const di = Math.max(0, Math.min(layout.length - 1, dev == null ? selected : dev));
    const p = layout[di] || { x: 480, y: 300 };
    // 空拍（含拍错装置）：不扣睡眠、不计入漏拍、不断连击，只轻轻提示一声
    if (kind === 'empty') {
      pop(p.x, p.y - 126, text, '#c7b596', 0.8);
      say('空拍——这里没有蚊子，不用拍');
      return;
    }
    const base = kind === 'holdBreak' ? B.holdBreakSleep : B.missSleep;
    const loss = Math.max(1, Math.round(base * mods.sleepMul));
    sleep = Math.max(0, sleep - loss);
    wrong++;
    window.__beatMiss = (window.__beatMiss || 0) + 1;
    combo = 0;
    errShake = 1;
    errFlash = 0.6;
    stageKick = 0;
    toneErr();
    pop(p.x, p.y - 126, text + '  睡眠-' + loss, '#ff8a72', 0.95);
    addRing(p.x, p.y - 42, '#ff7a6a', 14, 50, 0.36, 3.4, 0.9);
    burstAt(p.x, p.y - 44, 10, '#ff8a70', true);
    // 漏拍 / 断按：逃走的蚊子扑向音乐人
    if (kind === 'miss' || kind === 'holdBreak') {
      spawnAttack(ph, di);
    } else {
      hurtPoint = nextHurtPoint();
      hurtAt = T + 0.12;
      hurtDur = 0.42;
      addRing(hurtPoint.x, hurtPoint.y, '#ff8a70', 6, 26, 0.34, 2, 0.55, 0.12);
    }
    say(kind === 'holdBreak' ? '提前松手，长按节拍断了！睡眠 -' + loss
      : '漏拍！蚊子扑向音乐人，睡眠 -' + loss);
    if (sleep <= 0 && running) end(false);
  }

  function failPhrase(ph, reason, dev) {
    if (!ph || ph.status === 'done' || ph.status === 'failed') return;
    if (holding && holding.phrase === ph) holding = null;
    for (const st of ph.steps) {
      if (st.state === 'pending' || st.state === 'holding') st.state = 'missed';
    }
    ph.status = 'failed';
    ph.failT = T;
    ph.consumes = [];
    penalize(reason, reason === 'holdBreak' ? '断按' : '漏拍', dev == null ? ph.d : dev, ph);
  }

  // ---------- 特效对象 ----------
  function addRing(px, py, color, r0, r1, dur, lw, alpha, delay) {
    rings.push({
      x: px, y: py, t0: T + (delay || 0), dur: dur || 0.36,
      r0: r0 == null ? 10 : r0, r1: r1 == null ? 44 : r1,
      color: color || '#ffe9a8', lw: lw || 3, alpha: alpha == null ? 0.85 : alpha,
    });
    if (rings.length > 48) rings.shift();
  }
  function pop(px, py, text, color, dur) {
    pops.push({ x: px, y: py, t0: T, dur: dur || 0.62, text: text, color: color || '#ffe08a' });
    if (pops.length > 14) pops.shift();
  }
  function burstAt(cx, cy, n, color, red) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, sp = 50 + Math.random() * 130;
      parts.push({
        x: cx + Math.cos(a) * 12, y: cy + Math.sin(a) * 12,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
        life: 0.32 + Math.random() * 0.28, max: 0.6,
        color: red ? (i % 2 ? '#ff6a5a' : '#ffb09a') : color,
        size: 2 + Math.random() * 2.6,
      });
    }
    if (parts.length > 200) parts.splice(0, parts.length - 200);
  }
  function spawnMote(px, py, color, glyph, size) {
    motes.push({
      x: px + (Math.random() * 18 - 9), y: py, t0: T,
      dur: 1.1 + Math.random() * 0.6,
      glyph: glyph || (Math.random() < 0.5 ? '♪' : '♫'),
      color: color || '#ffe0a8', size: size || (12 + Math.random() * 4),
      drift: Math.random() * 24 - 12, phase: Math.random() * 6.28,
    });
    if (motes.length > 40) motes.shift();
  }
  function emitSonar(ph) {
    const sec = sections[ph.sec];
    const p = layout[ph.d]; if (!p) return;
    const col = TYPE_COLOR[ph.type] || '#ffd98a';
    sonar.push({
      x: p.x, y: p.y - 22, t0: T, dur: Math.max(0.55, sec.beatLen * 1.15),
      color: col, r0: 16, r1: 122, n: 3,
    });
    if (sonar.length > 16) sonar.shift();
    devPulse[ph.d] = Math.max(devPulse[ph.d] || 0, 1);
    callTone(ph.type);
  }
  function spawnAttack(ph, dev) {
    const p = layout[dev] || { x: 480, y: 300 };
    const type = ph ? ph.type : 'single';
    const kind = type === 'armor' ? 'armor' : type === 'split' ? 'split' : type === 'line' ? 'flower' : type === 'hold' ? 'bomb' : type === 'flower' ? 'flower' : 'mosquito';
    const size = type === 'armor' || type === 'hold' ? 50 : type === 'split' ? 44 : type === 'line' ? 37 : 40;
    hurtPoint = nextHurtPoint();
    // 让盒里真实的蚊群（按当下位置/蚊种）从盒中飞出扑向音乐人：漏拍时「出盒」与判定同步
    spawnEscape(ph, dev, hurtPoint, kind, size);
    if (attackers.length > 8) attackers.shift();
    toneBuzz();
    hurtAt = T + 0.3;
    hurtDur = 0.55;
    addRing(hurtPoint.x, hurtPoint.y, '#ff7a6a', 8, 38, 0.5, 3, 0.9, 0.28);
    addRing(hurtPoint.x, hurtPoint.y, '#ffb09a', 4, 22, 0.36, 2, 0.6, 0.36);
  }
  // 漏拍出盒：按剩余蚊子当下的真实位置生成「飞向音乐人」的逃跑实体（多只则散开、依次冲出）
  function spawnEscape(ph, dev, to, kind, size) {
    const di = dev == null ? (ph ? ph.d : 0) : dev;
    const from0 = gpt(di);
    to = to || nextHurtPoint();
    const ents = (ph && ph.ents && ph.ents.length) ? ph.ents : [null];
    const remain = (ph && ph.type !== 'decoy')
      ? ents.map(function (_, k) { return k; }).filter(function (k) { return k >= (ph.eaten || 0); })
      : [0];
    const list = remain.length ? remain : [0];
    const col = TYPE_COLOR[ph ? ph.type : 'single'] || '#ffd98a';
    const baseAng = Math.atan2(to.y - from0.y, to.x - from0.x);
    const n = list.length;
    for (let j = 0; j < n; j++) {
      const k = list[j];
      const ek = (ph && ph.ents && ph.ents[k]) ? ph.ents[k] : null;
      let fp = from0;
      if (ek) { const ep = entPos(ph, k, T); if (ep && !ep.popping) fp = ep; }
      escapes.push({
        t0: T + j * 0.03, dur: 0.46 + Math.random() * 0.08,
        from: { x: fp.x, y: fp.y },
        to: { x: to.x, y: to.y },
        a: baseAng + (j - (n - 1) / 2) * 0.32,
        spread: 22 + Math.random() * 14,
        kind: (ek && ek.kind) || kind, size: (ek && ek.size) ? ek.size * 0.92 : (size || 40),
        phase: Math.random() * 6.28, col: col,
      });
    }
    if (escapes.length > 24) escapes.splice(0, escapes.length - 24);
  }
  function hintFor(ph) {
    if (ph.type === 'single') return;
    const key = ph.type === 'line' ? 'line' + ((ph.n | 0) || 4) : ph.type;
    if (hintedTypes[key]) return;
    hintedTypes[key] = true;
    if (ph.type === 'line') say('连线蚊：排成一排后依次连拍' + (((ph.n | 0) || 4) === 3 ? '三' : '四') + '下');
    else if (ph.type === 'split' && ph.to === ph.d) say('分裂蚊：拍一下分成两只，再连拍两下「一 + 二」');
    else say(TYPE_HINT[ph.type]);
  }

  // ---------- 每帧更新 ----------
  function beatUpdate(dt) {
    if (!window.__beatMode || !on) return;
    if (!paused) {
      errShake = Math.max(0, errShake - dt * 2.8);
      errFlash = Math.max(0, errFlash - dt * 2.4);
      warmFlash = Math.max(0, warmFlash - dt * 2.2);
      for (let i = 0; i < 4; i++) {
        devPulse[i] = Math.max(0, (devPulse[i] || 0) - dt * 3.4);
        devFlash[i] = Math.max(0, (devFlash[i] || 0) - dt * 4.2);
        if (i < devices && devShow[i] < 1) devShow[i] = Math.min(1, devShow[i] + dt * 3.2);
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        q.life -= dt;
        if (q.life <= 0) { parts.splice(i, 1); continue; }
        q.x += q.vx * dt; q.y += q.vy * dt;
        q.vx *= Math.pow(0.12, dt);
        q.vy = q.vy * Math.pow(0.12, dt) + 46 * dt;
      }
    }
    if (paused) {
      if (musicAudio && !musicAudio.paused) pauseMusic();
      return;
    }
    if (!running) {
      if (hasMusic) stopBeatMusic(false);
      return;
    }
    if (!sections.length) return;
    const mods = modsNow();
    const missWin = B.missWindow * mods.windowMul;
    advanceSong(dt);
    themeMix = Math.min(1, themeMix + dt / 0.9);
    themeFlash = Math.max(0, themeFlash - dt * 1.3);
    stageKick = Math.max(0, stageKick - dt * 3.4);
    if (STAGE_BURSTS.length) STAGE_BURSTS = STAGE_BURSTS.filter(function (b) { return T - b.t0 < b.dur + 0.1; });

    // 乐段切换：新装置加入 / 换段提示
    const si = secIndexAt(T);
    if (si !== curSecIdx) {
      const prevBpm = sections[curSecIdx].bpm;
      curSecIdx = si;
      const ns = sections[si];
      const nd = ns.devices;
      const nm = ns.name || '';
      if (nd > devices) {
        for (let i = devices; i < nd; i++) { devShow[i] = 0; devPulse[i] = 0.85; devFlash[i] = 0.4; }
        toneJoin();
        say(nm ? (nm + '：新装置亮起，推摇杆切过去') : (nd === 2 ? '沙发边亮起第二台诱蚊盒：摇杆在两台间切换' : '四台诱蚊盒全部亮起：摇杆选装置，跟着光环按「拍」'));
      } else {
        if (ns.bpm > prevBpm) say('节奏加快到 ' + ns.bpm + ' BPM，盯紧收缩光环');
      }
      const oldDev = devices;
      devices = nd;
      const newLay = layoutFor(devices);
      // 已有装置保留当前坐标并平滑过渡到新落点；新装置直接出现在目标位（devShow 淡入）
      for (let i = 0; i < devices; i++) {
        if (i < oldDev && layout[i]) {
          // keep current x/y, tween toward newLay target
        } else {
          layout[i] = { x: newLay[i].x, y: newLay[i].y };
        }
      }
      layout.length = devices;
      layoutTarget = newLay.map(function (p) { return { x: p.x, y: p.y }; });
      layoutBase = newLay.map(function (p) { return { x: p.x, y: p.y }; });
      devRot = []; devOff = [];
      if (selected >= devices) selected = 0;
      window.__wave = si + 1;
      window.__waveTotal = sections.length;
      window.__beatHud = { sec: si + 1, sections: sections.length, name: nm, theme: themeKey };
      const nk = themeOf(ns, si);
      if (nk !== themeKey) {
        setTheme(nk, si);
        themeFlash = 1;
        stageKick = 1;
        spawnStageBursts(ns, si);
      }
    }

    // 装置落点平滑过渡（换段增减装置时，已有盒子滑到新位置，不瞬移）
    if (layoutTarget.length) {
      const kL = 1 - Math.exp(-dt * 9);
      for (let i = 0; i < devices; i++) {
        const tgt = layoutTarget[i]; if (!tgt || !layout[i]) continue;
        layout[i].x += (tgt.x - layout[i].x) * kL;
        layout[i].y += (tgt.y - layout[i].y) * kL;
      }
    }

    // 摇杆 / 方向键：多台时切换选位；单台且节拍单调时，摇杆直接推动盒子在台面上小范围移动
    let jx = 0, jy = 0;
    try { if (typeof joy !== 'undefined' && joy) { jx = joy.x || 0; jy = joy.y || 0; } } catch (e) {}
    try {
      if (typeof keys !== 'undefined' && keys) {
        if (keys.has('ArrowLeft') || keys.has('a')) jx -= 1;
        if (keys.has('ArrowRight') || keys.has('d')) jx += 1;
        if (keys.has('ArrowUp') || keys.has('w')) jy -= 1;
        if (keys.has('ArrowDown') || keys.has('s')) jy += 1;
      }
    } catch (e) {}
    const jmag = Math.hypot(jx, jy);
    if (devices > 1) {
      if (jmag >= 0.55 && !joyLatch) { joyLatch = true; switchDevice(jx / jmag, jy / jmag); }
      else if (jmag < 0.3) joyLatch = false;
    } else if (layout[0] && layoutBase[0]) {
      // 单台：摇杆推动盒子，带一点弹簧回中；移动/旋转只做演出，判定仍按时间
      const b = layoutBase[0];
      const maxOff = 66, k = 1 - Math.exp(-dt * 7);
      const tx = b.x + clamp(jx, -1, 1) * maxOff;
      const ty = b.y + clamp(jy, -1, 1) * maxOff * 0.6;
      layout[0].x += (tx - layout[0].x) * k;
      layout[0].y += (ty - layout[0].y) * k;
      devOff[0] = layout[0].x - b.x;
      const targetRot = clamp(devOff[0] / maxOff, -1, 1) * 0.26;
      devRot[0] = (devRot[0] || 0) + (targetRot - (devRot[0] || 0)) * k;
    }
    if (jmag < 0.3) joyLatch = false;

    // 节拍器：咔哒声、装置脉动、环境音符
    while (clickIdx + 1 < clicks.length && clicks[clickIdx + 1].t <= T + 1e-4) {
      clickIdx++;
      const ck = clicks[clickIdx];
      const cbl = sections[ck.sec].beatLen;
      if (T - ck.t <= Math.max(0.14, cbl * 0.55)) {
        if (!hasMusic || musicFailed || T<0) clickBeat(ck.accent);
        for (let i = 0; i < devices; i++) devPulse[i] = Math.max(devPulse[i] || 0, ck.accent ? 0.9 : 0.55);
        lastClick = ck;
        lastClickT = ck.t;
        lastClickLen = cbl;
        const pre = B.preBeats || 4;
        clickDisp = ck.pre ? (ck.beat + pre) : (((ck.beat % 4) + 4) % 4);
        if (!ck.pre && Math.random() < 0.5) {
          const di = Math.floor(Math.random() * devices);
          const p = layout[di];
          if (p) spawnMote(p.x, p.y - 30, '#ffdca0', Math.random() < 0.5 ? '♪' : '♫', 10 + Math.random() * 4);
        }
      }
    }
    beatGlow = lastClick ? Math.pow(clamp(1 - (T - lastClickT) / Math.max(0.2, lastClickLen)), 1.6) : 0;

    // 长按蓄满自动完成
    if (holding && T >= holding.endT) {
      const h = holding;
      holding = null;
      finishHold(h);
    }

    // 聚拢焦点：每台装置同一时刻只让「下一个要拍的」蚊群收拢到盒口，
    // 后续排队的蚊群留在外围等待轨道、半透明，避免快拍时叠在一起互相遮挡
    const focusPh = new Set();
    for (let i = 0; i < devices; i++) {
      let best = null;
      for (const ph of phrases) {
        if (ph.status === 'done' || ph.status === 'failed') continue;
        for (const st of ph.steps) {
          if (st.state !== 'pending' || st.dev !== i) continue;
          if (!stepReady(ph, st)) continue;
          if (!best || st.at < best.at) best = st;
        }
      }
      if (best && best.phrase) focusPh.add(best.phrase);
    }
    for (const ph of phrases) {
      if (ph.status === 'done' || ph.status === 'failed') continue;
      const target = (ph.type === 'decoy' || focusPh.has(ph)) ? 1 : 0.14;
      // 平滑过渡，避免排队蚊群轮到自己时从外圈瞬间弹到盒口（造成「突然出现」）
      if (ph._gcap == null) ph._gcap = target;
      ph._gcap += (target - ph._gcap) * Math.min(1, dt * 12);
    }

    // 入场、声波预警、汇聚、漏拍判定
    for (const ph of phrases) {
      if (ph.status === 'done' || ph.status === 'failed') continue;
      if (!ph.hinted && T >= ph.appearT) { ph.hinted = true; window.recordNightBug?.(ph.type); hintFor(ph); }
      if (!ph.warned && T >= ph.gatherT - 0.05) { ph.warned = true; emitSonar(ph); }
      if (!ph.snapped && T >= ph.snapT) {
        ph.snapped = true;
        const gp = gpt(ph.d);
        addRing(gp.x, gp.y, TYPE_COLOR[ph.type] || '#ffd98a', 16, 36, 0.28, 2.4, 0.6);
        toneWhoosh();
      }
      for (const st of ph.steps) {
        if (st.state !== 'pending') continue;
        if (T > st.at + missWin) { failPhrase(ph, 'miss', st.dev); break; }
      }
      // 伪装蚊：空拍点到、玩家没出手 → 判定成功（它自己飞走），不扣睡眠
      if (ph.type === 'decoy' && ph.status !== 'done' && ph.status !== 'failed' && T >= ph.at0 + missWin) {
        const dp = gpt(ph.d);
        pop(dp.x, dp.y - 126, '收手 ✓', '#c9a0ff', 0.6);
        addRing(dp.x, dp.y - 42, TYPE_COLOR.decoy, 12, 40, 0.3, 2.6, 0.8);
        ph.status = 'done'; ph.doneT = T;
        window.__beatDecoy = (window.__beatDecoy || 0) + 1;
      }
      if (!running) break;
    }

    // 曲终收尾
    if (running && phrases.length && phrases.every(function (ph) { return ph.status === 'done' || ph.status === 'failed'; })) {
      if (!finished) { finished = true; finishT = T; }
      const tail = sections[sections.length - 1].beatLen;
      let endAt = finishT + tail * 1.1;
      if (hasMusic && !musicFailed) endAt = Math.max(endAt, songEndT - tail * 1.1);
      if (T >= endAt) end(true);
    }
    if (sleep <= 0 && running) end(false);

    // 过期特效清理
    if (pops.length) pops = pops.filter(function (q) { return T - q.t0 < q.dur; });
    if (motes.length) motes = motes.filter(function (m) { return T - m.t0 < m.dur; });
    if (rings.length) rings = rings.filter(function (r) { return T - r.t0 < r.dur; });
    if (sonar.length) sonar = sonar.filter(function (w) { return T - w.t0 < w.dur; });
    if (attackers.length) attackers = attackers.filter(function (a) { return T - a.t0 < a.dur + 0.25; });
    if (escapes.length) escapes = escapes.filter(function (e) { return T - e.t0 < e.dur + 0.08; });
    for (const ph of phrases) {
      while (ph.consumes.length && T - ph.consumes[0].t0 > 0.42) ph.consumes.shift();
      if (ph.shiftK < 1) ph.shiftK = Math.min(1, ph.shiftK + dt / 0.18);
      if (ph.pulse > 0) ph.pulse = Math.max(0, ph.pulse - dt * 3.0);
    }
    window.__beatProgress = clamp(T / Math.max(0.5, songEndT));
  }

  // ---------- 蚊群轨迹 ----------
  function entScatter(ph, k, t) {
    const home = gpt(ph.d), e = ph.ents[k], vt = visualTime;
    let px, py;
    if (ph.type === 'cluster') {
      const a = e.ang + vt * e.sp;
      const wob = 1 + 0.12 * Math.sin(vt * 2.4 + e.phase);
      px = home.x + Math.cos(a) * e.rx * wob;
      py = home.y - 24 + Math.sin(a) * e.ry * wob;
    } else if (ph.type === 'line') {
      const drift = Math.sin(vt * 1.5 + e.phase) * 5;
      px = home.x + e.sx + drift;
      py = home.y + e.sy + Math.sin(vt * 2.1 + e.phase) * 3.5;
    } else {
      const wob = e.wob || 0;
      const ph0 = e.phase;
      if (ph.type === 'armor') {
        // 重甲：低空缓慢沉浮，左右小摆
        px = home.x + e.sx + Math.sin(vt * 0.9 + ph0) * (wob + 3);
        py = home.y + e.sy + Math.sin(vt * 1.15 + ph0) * 5 + Math.sin(vt * 0.5) * 2;
      } else if (ph.type === 'hold') {
        // 炸弹蚊：缓慢上下悬浮，幅度更大
        px = home.x + e.sx + Math.cos(vt * 0.8 + ph0) * (wob + 2);
        py = home.y + e.sy + Math.sin(vt * 1.0 + ph0) * 9;
      } else if (ph.type === 'split') {
        // 分裂蚊：急而紧凑的小圈，显得躁动
        px = home.x + e.sx + Math.cos(vt * 3.4 + ph0) * (wob + 2);
        py = home.y + e.sy + Math.sin(vt * 3.4 + ph0) * (wob + 2) * 0.7;
      } else if (ph.type === 'flower') {
        // 花蚊：左右大幅摆荡的单拍
        px = home.x + e.sx + Math.sin(vt * 1.7 + ph0) * (wob + 10);
        py = home.y + e.sy + Math.cos(vt * 2.3 + ph0) * 4;
      } else {
        // 单蚊：八字急飞 + 高频抖动，飘忽难捉
        px = home.x + e.sx + Math.cos(vt * e.sp + ph0) * wob + Math.sin(vt * 5.3 + ph0) * 3;
        py = home.y + e.sy + Math.sin(vt * e.sp * 1.25 + ph0) * wob * 0.8 + Math.cos(vt * 4.1 + ph0) * 3;
      }
    }
    return { x: clamp(px, 36, 740), y: clamp(py, 92, 470) };
  }
  function lineEatenAnim(ph) {
    if (ph.shiftK >= 1 || ph.eatsTo <= ph.eatsFrom) return ph.eaten;
    const k = ph.shiftK;
    const e = k * k * (3 - 2 * k);
    return ph.eatsFrom + (ph.eatsTo - ph.eatsFrom) * e;
  }
  function lineSlot(ph, k, t) {
    const home = gpt(ph.d);
    const ax = ph.ax || Math.cos(ph.lineAng || -0.55), ay = ph.ay || Math.sin(ph.lineAng || -0.55);
    const eat = lineEatenAnim(ph);
    const off = (k - eat) * 36;
    const wave = Math.sin(visualTime * 3.2 + k * 1.15) * 4;
    const px = home.x + ax * off - ay * wave;
    const py = home.y + ay * off + ax * wave + Math.sin(visualTime * 2.4 + k) * 2.5;
    return { x: px, y: py };
  }
  function entGather(ph, k, t) {
    const home = gpt(ph.d), vt = visualTime;
    if (ph.type === 'cluster') {
      const rem = Math.max(1, ph.ents.length - ph.eaten);
      const a = ((k - ph.eaten) / rem) * 6.2832 + vt * 3.2;
      const rad = 8 + rem * 1.8;
      return { x: home.x + Math.cos(a) * rad, y: home.y + Math.sin(a) * rad * 0.82 + Math.sin(vt * 6 + k) * 1.2 };
    }
    if (ph.type === 'line') {
      return lineSlot(ph, k, t);
    }
    if (ph.type === 'split' && k > 0) {
      const to = gpt(ph.to);
      const a = (k === 1 ? -0.9 : 0.9) + Math.sin(vt * 3 + k) * 0.35;
      return { x: to.x + Math.cos(a) * 11, y: to.y + Math.sin(a) * 11 * 0.7 };
    }
    return { x: home.x, y: home.y + Math.sin(vt * 5 + (ph.ents[k].phase || 0)) * 1.6 };
  }
  function gatherFrac(ph, t) {
    const t0 = ph.snapT, t1 = ph.snapEndT;
    let gf;
    if (t <= t0) gf = 0;
    else if (t >= t1) gf = 1;
    else {
      const k = (t - t0) / Math.max(0.08, t1 - t0);
      gf = k * k * (3 - 2 * k);
    }
    // 非当前目标句：不收拢到盒口，留在外围等待轨道上，避免与正在打的蚊群叠在一起互相遮挡
    if (ph._gcap != null && gf > ph._gcap) gf = ph._gcap;
    return gf;
  }
  function entPos(ph, k, t) {
    const e = ph.ents[k];
    if (!e || t < ph.appearT) return null;
    if (k < ph.eaten) return null;
    const home0 = gpt(ph.d);
    // 分裂出的小蚊：从原装置沿弧线冲向目标装置，在 B1 前抵达
    if (ph.type === 'split' && k > 0) {
      if (!ph.splitDone) return null;
      const stT = ph.splitT + (k - 1) * 0.05;
      if (t < stT) return null;
      const target = entGather(ph, k, t);
      const from = gpt(ph.d);
      const b1At = ph.steps[1] ? ph.steps[1].at : stT + 0.45;
      const flyDur = clamp((b1At - stT) * 0.7, 0.24, 0.6);
      const kd = clamp((t - stT) / flyDur);
      const ek = 1 - Math.pow(1 - kd, 2.2);
      const mx = (from.x + target.x) / 2, my = Math.min(from.y, target.y) - 34;
      const u = 1 - ek;
      const bx = u * u * from.x + 2 * u * ek * mx + ek * ek * target.x;
      const by = u * u * from.y + 2 * u * ek * my + ek * ek * target.y;
      return { x: bx, y: by, gather: kd >= 1 ? 1 : 0 };
    }
    // 母体分裂后的瞬间爆散
    if (ph.type === 'split' && k === 0 && ph.splitDone) {
      const age = t - ph.splitT;
      if (age > 0.14) return null;
      const gp = gpt(ph.d);
      return { x: gp.x, y: gp.y, fade: 1 - age / 0.14, popping: true };
    }
    const sp = entScatter(ph, k, t);
    // 1) 从夜空飞入并落到外围轨道
    const inDur = Math.max(0.32, Math.min(1.1, (ph.gatherT - ph.appearT) * 0.85));
    const ki = clamp((t - ph.appearT) / inDur);
    let px, py;
    if (ki < 1) {
      const ek = 1 - Math.pow(1 - ki, 3);
      const mx = e.ex + (sp.x - e.ex) * 0.35 + (e.curve || 0);
      const my = (e.ey + sp.y) / 2 - 22;
      const u = 1 - ek;
      px = u * u * e.ex + 2 * u * ek * mx + ek * ek * sp.x;
      py = u * u * e.ey + 2 * u * ek * my + ek * ek * sp.y;
    } else {
      px = sp.x; py = sp.y;
    }
    // 2) 临近拍点：连线整排滑入站位，其余蚊型螺旋收拢到盒口
    const gf = gatherFrac(ph, t);
    if (gf > 0) {
      const gp = entGather(ph, k, t);
      if (ph.type === 'line') {
        px = px + (gp.x - px) * gf;
        py = py + (gp.y - py) * gf;
      } else {
        const dx0 = px - home0.x, dy0 = py - home0.y;
        const r0 = Math.hypot(dx0, dy0), a0 = Math.atan2(dy0, dx0);
        const spin = (ph.idx % 2 ? 1 : -1) * 3.2 * gf;
        const r1 = r0 * (1 - gf) + 2.2 * gf;
        const ang = a0 + spin;
        px = home0.x + Math.cos(ang) * r1 + (gp.x - home0.x) * gf;
        py = home0.y + Math.sin(ang) * r1 + (gp.y - home0.y) * gf;
      }
    }
    return { x: px, y: py, gather: gf };
  }
  function entMotion(ph, k, t) {
    const p = entPos(ph, k, t);
    if (!p) return null;
    const q = entPos(ph, k, t - 0.045);
    let vx = 0, vy = 0;
    if (q) { vx = (p.x - q.x) / 0.045; vy = (p.y - q.y) / 0.045; }
    return { p: p, vx: vx, vy: vy };
  }

  // ---------- 绘制：基础 ----------
  function rr(c, px, py, w, h, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(px, py, w, h, r);
    else c.rect(px, py, w, h);
  }
  function drawBug(kind, px, py, size, opt) {
    opt = opt || {};
    const img = ART_IMAGES[kind];
    const vt = visualTime;
    const flap = Math.sin(vt * (opt.flapSpeed || 34) + (opt.phase || 0));
    x.save();
    x.translate(px, py + (opt.noBob ? 0 : Math.sin(vt * 6.5 + (opt.phase || 0)) * 1.5));
    x.rotate(opt.rot || 0);
    x.scale(opt.flip ? -1 : 1, 1);
    x.scale(1 + flap * 0.05, 1 - flap * 0.04);
    if (opt.alpha != null) x.globalAlpha *= opt.alpha;
    if (img && img.complete && img.naturalWidth) {
      x.drawImage(img, -size / 2, -size / 2, size, size);
    } else {
      x.fillStyle = opt.color || '#ffd98a';
      x.beginPath(); x.ellipse(0, 0, size * 0.26, size * 0.18, 0, 0, 6.2832); x.fill();
      x.beginPath(); x.arc(-size * 0.22, -size * 0.04, size * 0.11, 0, 6.2832); x.fill();
    }
    x.restore();
  }
  // ---------- 绘制：场景随拍氛围 ----------
  function drawStageAmbient(t) {
    const vt = visualTime;
    const pulse = beatGlow;
    const deep = combo >= 8 ? Math.min(1, (combo - 7) / 10) : 0;
    x.save();
    x.globalCompositeOperation = 'lighter';
    const g = x.createRadialGradient(470, 290, 60, 470, 290, 560);
    g.addColorStop(0, 'rgba(255,176,96,' + (0.03 + pulse * 0.05 + deep * 0.03) + ')');
    g.addColorStop(1, 'rgba(255,176,96,0)');
    x.fillStyle = g; x.fillRect(0, 0, 960, 540);
    // 灯串随拍
    for (let i = 0; i < LIGHTS.length; i++) {
      const lt = LIGHTS[i];
      const tw = 0.5 + 0.5 * Math.sin(vt * 2.2 + i * 1.7);
      const a = 0.045 + pulse * 0.2 + tw * 0.045 + deep * 0.07;
      const rad = 9 + pulse * 7 + deep * 3;
      const lg = x.createRadialGradient(lt[0], lt[1], 1, lt[0], lt[1], rad);
      lg.addColorStop(0, 'rgba(255,214,140,' + a + ')');
      lg.addColorStop(1, 'rgba(255,214,140,0)');
      x.fillStyle = lg; x.beginPath(); x.arc(lt[0], lt[1], rad, 0, 6.2832); x.fill();
    }
    // 台灯暖光
    const lr = 92 + pulse * 14;
    const lampG = x.createRadialGradient(812, 175, 4, 812, 175, lr);
    lampG.addColorStop(0, 'rgba(255,190,110,' + (0.09 + pulse * 0.12 + deep * 0.06) + ')');
    lampG.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = lampG; x.beginPath(); x.arc(812, 175, lr, 0, 6.2832); x.fill();
    x.restore();
    // 深睡暖光边缘
    if (deep > 0.02) {
      x.save();
      const dg = x.createRadialGradient(480, 290, 240, 480, 290, 620);
      dg.addColorStop(0, 'rgba(255,190,120,0)');
      dg.addColorStop(1, 'rgba(255,190,120,' + (0.10 * deep + 0.03 * pulse) + ')');
      x.fillStyle = dg; x.fillRect(0, 0, 960, 540);
      x.restore();
    }
    // 低睡眠：红色暗角警告
    if (sleep <= 35) {
      x.save();
      const a = 0.09 + 0.06 * Math.sin(vt * 4.2) + Math.max(0, 35 - sleep) / 35 * 0.10;
      const rg = x.createRadialGradient(480, 280, 140, 480, 280, 560);
      rg.addColorStop(0, 'rgba(255,60,50,0)');
      rg.addColorStop(0.72, 'rgba(255,60,50,' + (a * 0.45) + ')');
      rg.addColorStop(1, 'rgba(255,46,40,' + Math.max(0, a) + ')');
      x.fillStyle = rg; x.fillRect(0, 0, 960, 540);
      x.restore();
    }
  }

  function drawSonar(t) {
    for (const w of sonar) {
      const age = t - w.t0;
      if (age < 0 || age > w.dur) continue;
      const k = age / w.dur;
      x.save();
      x.globalCompositeOperation = 'lighter';
      x.strokeStyle = w.color;
      x.lineCap = 'round';
      for (let j = 0; j < w.n; j++) {
        const kj = clamp(k * 1.25 - j * 0.18);
        if (kj <= 0) continue;
        const rad = w.r0 + (w.r1 - w.r0) * (1 - Math.pow(1 - kj, 2));
        const a = (1 - kj) * (1 - k) * 0.85;
        if (a <= 0.01) continue;
        x.globalAlpha = a;
        x.lineWidth = 2.6 * (1 - kj * 0.5);
        x.beginPath();
        x.arc(w.x, w.y, rad, Math.PI * 1.08, Math.PI * 1.92);
        x.stroke();
      }
      x.restore();
    }
  }

  // ---------- 绘制：融合场景的复古木盒 ----------
  const boxArt = new Image();
  boxArt.src = 'assets/art/ui/home/kit-beat.webp';
  function drawDevice(i, t) {
    const p = layout[i]; if (!p) return;
    if (devShow[i] != null && devShow[i] <= 0.01) return;
    const vt = visualTime;
    const showK = devShow[i] == null ? 1 : devShow[i];
    const back = 1 + 0.26 * Math.pow(1 - showK, 2) * Math.sin(showK * Math.PI);
    const pulse = devPulse[i] || 0;
    const fb = devFlash[i] || 0;
    const sc = Math.max(0.05, showK) * back * (1 + pulse * 0.05 + fb * 0.055);
    const sel = i === selected;
    const cx = p.x, cy = p.y;

    // 诱蚊光束
    const lure = lurePhraseForDev(i, t);
    if (lure) {
      const col = TYPE_COLOR[lure.type] || '#ffd98a';
      const lp = 0.55 + 0.45 * Math.sin(vt * 4 + i);
      x.save();
      x.globalCompositeOperation = 'lighter';
      const bg = x.createLinearGradient(0, cy - 16, 0, cy - 126);
      bg.addColorStop(0, hexA(col, 0.22 + 0.1 * pulse));
      bg.addColorStop(1, hexA(col, 0));
      x.fillStyle = bg;
      x.beginPath();
      x.moveTo(cx - 11, cy - 14);
      x.lineTo(cx - 44 - lp * 6, cy - 126);
      x.lineTo(cx + 44 + lp * 6, cy - 126);
      x.lineTo(cx + 11, cy - 14);
      x.closePath(); x.fill();
      x.restore();
    }
    fieldArt.speakerBase(x,i,cx,cy,showK);
    // 接触阴影 + 暖光光池
    x.save();
    x.globalAlpha = 0.55 * showK;
    x.fillStyle = 'rgba(8,5,12,.8)';
    x.beginPath(); x.ellipse(cx, cy + 28, 30 * showK, 8 * showK, 0, 0, 6.2832); x.fill();
    x.restore();
    // 选中色底座：选中=暖金，未选中=冷青——用颜色区分摇杆当前作用在哪台，而非只靠大小/明暗
    if (devices > 1) {
      x.save();
      x.globalAlpha = 0.85 * showK;
      const basin = x.createRadialGradient(cx, cy + 30, 2, cx, cy + 30, 34 * showK);
      if (sel) { basin.addColorStop(0, 'rgba(255,208,120,.55)'); basin.addColorStop(1, 'rgba(255,180,90,0)'); }
      else { basin.addColorStop(0, 'rgba(120,220,226,.32)'); basin.addColorStop(1, 'rgba(90,180,200,0)'); }
      x.fillStyle = basin;
      x.beginPath(); x.ellipse(cx, cy + 30, 34 * showK, 12 * showK, 0, 0, 6.2832); x.fill();
      x.restore();
    }
    x.save();
    x.globalCompositeOperation = 'lighter';
    const glowR = 60 + pulse * 14 + fb * 20 + (sel ? 9 : 0);
    const cc = sel ? '255,200,124' : '150,200,220';
    const gg = x.createRadialGradient(cx, cy + 2, 4, cx, cy + 2, glowR);
    gg.addColorStop(0, 'rgba(' + cc + ',' + (0.22 + 0.16 * pulse + 0.22 * fb + (sel ? 0.1 : 0)) + ')');
    gg.addColorStop(0.55, 'rgba(' + cc + ',' + (0.07 + 0.08 * pulse) + ')');
    gg.addColorStop(1, 'rgba(' + cc + ',0)');
    x.fillStyle = gg;
    x.beginPath(); x.arc(cx, cy + 2, glowR, 0, 6.2832); x.fill();
    x.restore();

    // 本体
    x.save();
    // 选中的盒子更大更亮，未选中的缩小压暗——不止靠外圈，一眼分清摇杆当前选的是哪台
    if (!sel && devices > 1) x.globalAlpha *= 0.72;
    x.translate(cx, cy);
    if (devRot[i]) x.rotate(devRot[i]);
    const sizeK = devices > 1 ? (sel ? 1.16 : 0.9) : 1;
    x.scale(sc * sizeK, sc * sizeK);
    const ringCol = sel ? '#ffd98a' : '#7fc7d0';
    if (boxArt.naturalWidth) {
      // The speaker cone is offset within the three-quarter view of the box.
      x.drawImage(boxArt,-34,-38,72,66);
      // 振膜亮边随拍点收放，判定圈仍画在装置上方。
      if(pulse+fb>.06){
        x.save();x.globalAlpha*=Math.min(.92,pulse+fb);
        x.lineWidth=1.8;x.strokeStyle=sel?'#ffe595':'#b1d8e4';
        x.beginPath();x.ellipse(-10,-3,12+pulse*3,14+pulse*3,-.2,0,Math.PI*2);x.stroke();x.restore();
      }
      x.save();
      x.strokeStyle=sel?'#fff0a2':'#75dedb';x.lineWidth=sel?2.5:1.3;
      for(let j=-2;j<=2;j++){
        const h=3+(pulse+fb)*5+Math.sin(vt*6+j)*2;
        x.beginPath();x.moveTo(j*5,30);x.lineTo(j*5,30-h);x.stroke();
      }
      x.restore();
      x.fillStyle = sel ? '#fff3bc' : '#ffb6dc';
      x.globalAlpha *= Math.min(1, .35 + pulse + fb);
      x.beginPath(); x.arc(-10, -3, 3 + pulse * 2, 0, Math.PI * 2); x.fill();
      x.restore();
    } else {
    // 木箱
    const wood = x.createLinearGradient(0, -25, 0, 25);
    wood.addColorStop(0, '#70432b');
    wood.addColorStop(0.5, '#4d2b1c');
    wood.addColorStop(1, '#2a1710');
    x.fillStyle = wood;
    rr(x, -27, -25, 54, 50, 9); x.fill();
    // 木纹
    x.save();
    x.globalAlpha = 0.22;
    x.strokeStyle = '#c98b55'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(-24, -19); x.quadraticCurveTo(-8, -21.5, -16, -15); x.stroke();
    x.beginPath(); x.moveTo(8, -21); x.quadraticCurveTo(24, -18, 16, -14); x.stroke();
    x.beginPath(); x.moveTo(-24, 21); x.quadraticCurveTo(-6, 18.5, -18, 15); x.stroke();
    x.beginPath(); x.moveTo(10, 19); x.quadraticCurveTo(24, 21, 18, 15); x.stroke();
    x.restore();
    // 外框
    x.strokeStyle = sel ? '#ffd98a' : '#b8804a';
    x.lineWidth = sel ? 2.4 : 1.6;
    rr(x, -27, -25, 54, 50, 9); x.stroke();
    // 顶部木沿高光
    x.fillStyle = 'rgba(255,214,156,.12)';
    rr(x, -23, -22.5, 46, 6.5, 3.5); x.fill();
    // 黄铜喇叭圈
    x.fillStyle = '#1d100b';
    x.beginPath(); x.arc(0, 0, 17.2, 0, 6.2832); x.fill();
    const cone = x.createRadialGradient(-2, -2, 1.5, 0, 0, 15);
    cone.addColorStop(0, '#3c2519');
    cone.addColorStop(1, '#130b08');
    x.fillStyle = cone;
    x.beginPath(); x.arc(0, 0, 14.4, 0, 6.2832); x.fill();
    // 喇叭网纹
    x.save();
    x.strokeStyle = 'rgba(217,164,90,.24)'; x.lineWidth = 1;
    for (let rad = 5; rad <= 12.5; rad += 3.6) {
      x.beginPath(); x.arc(0, 0, rad, 0, 6.2832); x.stroke();
    }
    x.restore();
    // 旧镜灯芯
    const lensCol = pulse > 0.05 || fb > 0.05 ? '#fff3c8' : (sel ? '#ffd98a' : '#8ad8e0');
    const lensA = Math.min(1, 0.55 + pulse * 0.45 + fb * 0.4);
    x.save();
    x.globalAlpha = lensA;
    x.fillStyle = lensCol;
    x.beginPath(); x.arc(0, 0, 4.6 + pulse * 1.5, 0, 6.2832); x.fill();
    x.restore();
    x.fillStyle = 'rgba(255,255,255,.85)';
    x.beginPath(); x.arc(-1.4, -1.4, 1.2, 0, 6.2832); x.fill();
    // 黄铜圈高光弧
    x.strokeStyle = ringCol; x.lineWidth = 2.6;
    x.beginPath(); x.arc(0, 0, 17, -2.6, -0.55); x.stroke();
    // 底部指示灯
    for (let d = 0; d < 3; d++) {
      const on = (pulse > 0.22 || fb > 0.2) && d <= Math.round(pulse * 2);
      x.beginPath(); x.arc(-8 + d * 8, 20.5, 1.6, 0, 6.2832);
      x.fillStyle = on ? '#ffe6ab' : 'rgba(255,214,160,.22)';
      x.fill();
    }
    // 顶部旋转发条钥匙
    x.save();
    x.translate(-16, -24);
    x.rotate(pulse * 1.5 + Math.sin(vt * 1.2 + i) * 0.08);
    x.strokeStyle = ringCol; x.lineWidth = 2; x.lineCap = 'round';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -6); x.stroke();
    x.beginPath(); x.arc(-3.2, -8, 3.4, 0, 6.2832); x.stroke();
    x.beginPath(); x.arc(3.2, -8, 3.4, 0, 6.2832); x.stroke();
    x.restore();
    // 脚垫
    x.fillStyle = '#180e0a';
    rr(x, -21, 24, 9, 4, 2); x.fill();
    rr(x, 12, 24, 9, 4, 2); x.fill();
    x.restore();
    }

    // 选中提示：旋转弧环（长按蓄力环画在盒顶蚊群上）
    if (sel) {
      x.save();
      const rot = vt * 0.5;
      x.strokeStyle = 'rgba(255,217,138,.75)';
      x.lineWidth = 2; x.lineCap = 'round';
      for (let d = 0; d < 2; d++) {
        x.beginPath();
        x.arc(cx, cy - 2, 38, rot + d * Math.PI, rot + d * Math.PI + 1.15);
        x.stroke();
      }
      x.restore();
    }

    // 装置编号徽章
    x.save();
    x.translate(cx, cy + 34);
    x.fillStyle = sel ? '#3a2413' : 'rgba(24,14,10,.82)';
    x.beginPath(); x.arc(0, 0, 8.6, 0, 6.2832); x.fill();
    x.strokeStyle = ringCol; x.lineWidth = 1.5;
    x.beginPath(); x.arc(0, 0, 8.6, 0, 6.2832); x.stroke();
    x.fillStyle = sel ? '#ffe6ab' : '#e9c58e';
    x.font = 'bold 10.5px "Microsoft YaHei",system-ui';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(i + 1), 0, 0.5);
    x.restore();
  }

  // ---------- 绘制：收缩拍点环（套在盒顶汇聚的蚊群本体上） ----------
  function drawPromptPill(cx, cy, text, col, warn, hot) {
    x.save();
    x.font = 'bold 12px "Microsoft YaHei",system-ui';
    const tw = x.measureText(text).width;
    const w = Math.max(26, tw + 16), h = 19;
    const px = clamp(cx - w / 2, 6, 954 - w), py = cy - h / 2;
    if (hot) {
      x.translate(cx, cy); x.scale(1.08, 1.08); x.translate(-cx, -cy);
    }
    x.fillStyle = 'rgba(18,10,24,.9)';
    rr(x, px, py, w, h, h / 2); x.fill();
    x.strokeStyle = warn ? '#ffb056' : (hot ? '#fff3d0' : col);
    x.lineWidth = warn || hot ? 1.9 : 1.5;
    rr(x, px, py, w, h, h / 2); x.stroke();
    x.fillStyle = warn ? '#ffe0b8' : '#fff4d6';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, cx, cy + 0.5);
    x.restore();
  }
  function drawApproachRings(t) {
    const mods = modsNow();
    const good = B.goodWindow * mods.windowMul;
    const perf = B.perfectWindow * mods.windowMul;
    const vt = visualTime;
    for (let i = 0; i < devices; i++) {
      const p = layout[i]; if (!p) continue;
      if (devShow[i] != null && devShow[i] < 0.8) continue;
      const st = nextRingStep(i);
      if (!st) continue;
      const left = st.at - t;
      const lead = stepLead(st);
      if (left > lead + 0.06 || left < -0.16) continue;
      const ph = st.phrase;
      const col = TYPE_COLOR[ph.type] || '#ffd98a';
      const k = clamp(1 - left / lead, 0, 1.14);
      const kk = Math.min(1, Math.max(0, k));
      const inGood = Math.abs(left) <= good;
      const inPerf = Math.abs(left) <= perf;
      const cx = p.x, cy = p.y - 42;
      const base = ringBase(ph);

      // 只把收缩环画在选中装置上更亮，其它台稍暗，提示该切到哪台
      x.save();
      if (i !== selected) x.globalAlpha = 0.78;
      if(i===selected){
        x.save(); x.translate(cx,cy);
        x.fillStyle=inPerf?'#ffdc68':inGood?'#97ffe1':'#fff8d5';
        x.shadowColor='#182336';x.shadowBlur=4;
        const edge=base+16+Math.sin(vt*7)*2;
        for(let k=0;k<2;k++){
          x.beginPath();x.moveTo(edge,0);x.lineTo(edge+9,-6);x.lineTo(edge+9,6);x.fill();x.rotate(Math.PI);
        }
        x.restore();
      }

      // 蚊群下方暗晕，让亮环在场景上更清楚
      x.save();
      const halo = x.createRadialGradient(cx, cy, base * 0.25, cx, cy, base + 26);
      halo.addColorStop(0, 'rgba(10,6,16,.4)');
      halo.addColorStop(1, 'rgba(10,6,16,0)');
      x.fillStyle = halo;
      x.beginPath(); x.arc(cx, cy, base + 26, 0, 6.2832); x.fill();
      x.restore();

      // 固定目标环 + 8 向刻度（判定落点）
      x.save();
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(12,7,18,.66)';
      x.lineWidth = 5.6;
      x.beginPath(); x.arc(cx, cy, base, 0, 6.2832); x.stroke();
      x.strokeStyle = inPerf ? '#ffda51' : inGood ? '#90ffdf' : hexA(col, 0.72 + 0.24 * Math.sin(vt * 7 + i));
      x.lineWidth = inPerf ? 5 : inGood ? 3.6 : 2.4;
      if (inGood) { x.shadowColor = col; x.shadowBlur = 12; }
      x.beginPath(); x.arc(cx, cy, base, 0, 6.2832); x.stroke();
      x.shadowBlur = 0;
      x.strokeStyle = 'rgba(255,236,200,.78)';
      x.lineWidth = 2;
      for (let d = 0; d < 8; d++) {
        const a = d * 0.7854 + 0.3927;
        const r0 = base + (d % 2 ? 4 : 5.5), r1 = base + (d % 2 ? 10 : 12);
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        x.stroke();
      }
      x.restore();

      // 收缩环：从 base+40 落到目标环，落点变白发光
      const rad = (base + 40) - kk * 40;
      const lw = inPerf ? 4.4 : inGood ? 3.8 : 2.4 + kk * 1.4;
      x.save();
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(12,7,18,.74)';
      x.lineWidth = lw + 4.4;
      x.beginPath(); x.arc(cx, cy, rad, 0, 6.2832); x.stroke();
      x.globalAlpha = 0.55 + kk * 0.45;
      x.strokeStyle = inPerf ? '#ffffff' : inGood ? '#fff1c4' : col;
      x.lineWidth = lw;
      if (inGood) { x.shadowColor = inPerf ? '#fff6d8' : col; x.shadowBlur = 14; }
      x.beginPath(); x.arc(cx, cy, rad, 0, 6.2832); x.stroke();
      x.restore();

      // 指示游标：每拍绕目标环一周，落拍瞬间正好停在顶端
      const secA = sections[ph.sec] || sections[0];
      const bl2 = secA ? secA.beatLen : 0.5;
      const beadA = -Math.PI / 2 - (left / bl2) * 6.2832;
      x.save();
      x.lineCap = 'round';
      x.strokeStyle = hexA(col, 0.6);
      x.lineWidth = 3.2;
      x.beginPath(); x.arc(cx, cy, base, beadA - 0.5, beadA); x.stroke();
      x.fillStyle = inGood ? '#ffffff' : '#fff3d0';
      x.shadowColor = col; x.shadowBlur = 10;
      x.beginPath(); x.arc(cx + Math.cos(beadA) * base, cy + Math.sin(beadA) * base, inGood ? 4.8 : 3.6, 0, 6.2832); x.fill();
      x.restore();

      // 多拍动机进度点：实心=已拍，亮闪=当前，空心=待拍
      if (ph.steps.length > 1) {
        const n = ph.steps.length;
        const curIdx = ph.steps.indexOf(st);
        for (let d = 0; d < n; d++) {
          const dxx = cx + (d - (n - 1) / 2) * 11;
          const dyy = cy + base + 13;
          x.save();
          if (d < curIdx) {
            x.fillStyle = col;
            x.beginPath(); x.arc(dxx, dyy, 3.1, 0, 6.2832); x.fill();
          } else if (d === curIdx) {
            x.fillStyle = inPerf ? '#ffffff' : '#fff1c4';
            x.shadowColor = col; x.shadowBlur = 8;
            x.beginPath(); x.arc(dxx, dyy, 3.1 + 0.9 * Math.sin(vt * 10), 0, 6.2832); x.fill();
          } else {
            x.strokeStyle = 'rgba(255,240,210,.6)'; x.lineWidth = 1.4;
            x.beginPath(); x.arc(dxx, dyy, 3.1, 0, 6.2832); x.stroke();
          }
          x.restore();
        }
      }

      // 落点提示胶囊
      if (left <= lead * 0.82 && left > -0.1) {
        const fa = clamp((lead * 0.82 - left) / 0.1) * clamp((left + 0.1) / 0.1);
        const curIdx = ph.steps.indexOf(st);
        const isFollow = curIdx > 0;
        const label = st.kind === 'hold' ? '长按'
          : isFollow ? '再拍' : '拍';
        x.save();
        x.globalAlpha = clamp(fa);
        // 提示胶囊放到盒子下方，与判定文字同一横带（时间上错开：拍前显示、拍后换判定），提示不再和上方蚊群/收缩环挤在一起
        drawPromptPill(cx, cy + 98, label, col, false, inGood);
        x.restore();
      }
      x.restore();

    }
  }

  // ---------- 绘制：蚊群演出 ----------
  function escapePos(e, t) {
    const age = t - e.t0;
    const dur = e.dur || 0.5;
    const k = clamp(age / dur);
    const ek = k * k * (3 - 2 * k);
    const sweep = Math.sin(k * Math.PI) * e.spread;
    const px = e.from.x + (e.to.x - e.from.x) * ek + Math.cos(e.a + 1.5708) * sweep;
    const py = e.from.y + (e.to.y - e.from.y) * ek + Math.sin(e.a + 1.5708) * sweep;
    const flap = Math.sin(visualTime * 30 + e.phase) * 1.6;
    return { x: px, y: py + flap, fade: age > dur * 0.6 ? Math.max(0, 1 - (age - dur * 0.6) / (dur * 0.4)) : 1, vx: (e.to.x - e.from.x), vy: (e.to.y - e.from.y) };
  }
  function drawEscape(t) {
    for (const e of escapes) {
      const age = t - e.t0;
      if (age < 0 || age > (e.dur || 0.5) + 0.05) continue;
      const p = escapePos(e, t);
      const flip = p.vx > 0;
      // 出盒拉出的速度残影
      if (age < 0.16) {
        x.save();
        x.globalAlpha = (1 - age / 0.16) * 0.5;
        x.strokeStyle = e.col; x.lineWidth = 3; x.lineCap = 'round';
        x.beginPath(); x.moveTo(e.from.x, e.from.y); x.lineTo(p.x, p.y); x.stroke();
        x.restore();
      }
      drawBug(e.kind, p.x, p.y, e.size, {
        phase: e.phase, flapSpeed: 54, flip: flip, alpha: p.fade * 0.96,
        rot: clamp(Math.atan2(p.vy, Math.abs(p.vx) + 30) * 0.5, -0.5, 0.5) * (flip ? -1 : 1),
      });
    }
  }
  function drawPhrases(t) {
    // 绘制顺序：排队蚊群先画（在后），当前聚焦要拍的蚊群最后画（在上），避免互相遮挡看不清
    const order = phrases.slice().sort(function (a, b) {
      const ca = (a._gcap != null ? a._gcap : 1), cb = (b._gcap != null ? b._gcap : 1);
      return ca - cb;
    });
    for (const ph of order) {
      if (ph.status === 'done' || ph.status === 'failed') continue;
      if (t < ph.appearT) continue;
      const col = TYPE_COLOR[ph.type] || '#ffd98a';
      const home = gpt(ph.d);
      const gp = gatherFrac(ph, t);
      // 非聚焦的排队蚊群：留在外围等待轨道、略压暗，让当前要拍的蚊群更醒目且不被遮挡
      if (ph._gcap != null && ph._gcap < 0.5) { x.save(); x.globalAlpha = 0.82; }
      // 汇聚后的蚊群底部柔光
      if (gp > 0.5) {
        x.save();
        x.globalCompositeOperation = 'lighter';
        const hg = x.createRadialGradient(home.x, home.y, 2, home.x, home.y, 44);
        hg.addColorStop(0, hexA(col, 0.24 * (gp - 0.5) * 2));
        hg.addColorStop(1, hexA(col, 0));
        x.fillStyle = hg;
        x.beginPath(); x.arc(home.x, home.y, 44, 0, 6.2832); x.fill();
        x.restore();
      }
      // 连线蚊整排之间的流动光线（随吞噬逐只前移）
      if (ph.type === 'line' && ph.ents.length - ph.eaten > 1) {
        const a = entPos(ph, ph.eaten, t), b = entPos(ph, ph.ents.length - 1, t);
        const vis = clamp(gp * 1.4);
        if (a && b && vis > 0.02) {
          x.save();
          x.globalAlpha = vis * (0.55 + 0.25 * Math.sin(visualTime * 10));
          x.strokeStyle = col; x.lineWidth = 2.5; x.lineCap = 'round';
          x.shadowColor = col; x.shadowBlur = 10;
          x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
          x.setLineDash([4, 9]); x.lineDashOffset = -visualTime * 60;
          x.strokeStyle = '#fff6dc'; x.lineWidth = 1.6; x.globalAlpha *= 0.8;
          x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
          x.setLineDash([]);
          x.restore();
        }
      }
      // 分裂换位虚线
      if (ph.type === 'split' && ph.splitDone && t - ph.splitT < 0.55) {
        const to = gpt(ph.to);
        const k = (t - ph.splitT) / 0.55;
        x.save();
        x.globalAlpha = Math.max(0, (1 - k) * 0.8);
        x.strokeStyle = col; x.lineWidth = 2.5;
        x.setLineDash([7, 8]); x.lineDashOffset = -visualTime * 30;
        x.beginPath();
        x.moveTo(home.x, home.y);
        x.quadraticCurveTo((home.x + to.x) / 2, Math.min(home.y, to.y) - 46, to.x, to.y);
        x.stroke();
        x.setLineDash([]);
        x.restore();
      }
      const n = ph.ents.length;
      for (let k = 0; k < n; k++) {
        if (k < ph.eaten) continue;
        if (ph.type === 'split' && k > 0 && !ph.splitDone) continue;
        const m = entMotion(ph, k, t);
        if (!m) continue;
        const e = ph.ents[k];
        const pos = m.p;
        // 高速拖尾
        const speed = Math.hypot(m.vx, m.vy);
        if (speed > 150) {
          const a = Math.atan2(m.vy, m.vx);
          const len = Math.min(34, speed * 0.03 + 14);
          x.save();
          x.globalAlpha = Math.min(0.5, speed / 900);
          const tg = x.createLinearGradient(pos.x, pos.y, pos.x - Math.cos(a) * len, pos.y - Math.sin(a) * len);
          tg.addColorStop(0, col);
          tg.addColorStop(1, 'rgba(0,0,0,0)');
          x.strokeStyle = tg; x.lineWidth = 5; x.lineCap = 'round';
          x.beginPath(); x.moveTo(pos.x, pos.y);
          x.lineTo(pos.x - Math.cos(a) * len, pos.y - Math.sin(a) * len); x.stroke();
          x.restore();
        }
        // 引信火花（类型特征环交给收缩拍点环，避免多层圆环叠加看不清）
        if (ph.type === 'hold' && !pos.popping) {
          x.save();
          x.globalCompositeOperation = 'lighter';
          const fx = pos.x - 13, fy = pos.y - 16;
          const fg = x.createRadialGradient(fx, fy, 0.5, fx, fy, 7 + Math.sin(visualTime * 22) * 2);
          fg.addColorStop(0, 'rgba(255,236,170,.9)');
          fg.addColorStop(1, 'rgba(255,170,90,0)');
          x.fillStyle = fg; x.beginPath(); x.arc(fx, fy, 9, 0, 6.2832); x.fill();
          x.restore();
        }
        // 本体
        const flip = m.vx > 12 ? true : m.vx < -12 ? false : (e.sx < 0);
        if (pos.popping) {
          const fade = pos.fade == null ? 0 : pos.fade;
          drawBug(e.kind, pos.x, pos.y, e.size * (1 + (1 - fade) * 1.1), {
            phase: e.phase, flapSpeed: 52, flip: flip, alpha: fade, rot: 0,
          });
        } else {
          drawBug(e.kind, pos.x, pos.y, e.size, {
            phase: e.phase, flapSpeed: e.flapSpeed, flip: flip,
            rot: clamp(m.vy * 0.0007, -0.22, 0.22) * (flip ? -1 : 1),
          });
        }
      }
      // 装甲两拍刻度
      if (ph.type === 'armor') {
        const cur = entPos(ph, 0, t);
        if (cur) {
          const firstDone = ph.steps[0].state === 'done';
          for (let i = 0; i < 2; i++) {
            x.save();
            x.beginPath(); x.arc(cur.x - 6 + i * 12, cur.y - 39, 3.2, 0, 6.2832);
            if (i === 0 && firstDone) {
              x.fillStyle = '#bfe6ff'; x.shadowColor = '#bfe6ff'; x.shadowBlur = 6; x.fill();
            } else if (i === 0) {
              x.fillStyle = '#bfe6ff'; x.fill();
            } else {
              x.strokeStyle = '#bfe6ff'; x.lineWidth = 1.6; x.stroke();
            }
            x.restore();
          }
        }
      }
      // 长按蓄力环（跟随盒顶的炸弹蚊）+ 按住提示
      if (ph.type === 'hold' && holding && holding.phrase === ph) {
        const cur = entPos(ph, 0, t);
        const hk = holdingCharge();
        if (cur) {
          const rad = 30;
          x.save();
          x.lineCap = 'round';
          x.strokeStyle = 'rgba(12,7,18,.66)'; x.lineWidth = 9;
          x.beginPath(); x.arc(cur.x, cur.y, rad, 0, 6.2832); x.stroke();
          x.strokeStyle = 'rgba(159,255,230,.3)'; x.lineWidth = 4.6;
          x.beginPath(); x.arc(cur.x, cur.y, rad, 0, 6.2832); x.stroke();
          x.strokeStyle = '#9fffe6'; x.lineWidth = 4.6;
          x.shadowColor = '#9fffe6'; x.shadowBlur = 12;
          x.beginPath(); x.arc(cur.x, cur.y, rad, -Math.PI / 2, -Math.PI / 2 + 6.2832 * hk); x.stroke();
          x.shadowBlur = 0;
          const ea = -Math.PI / 2 + 6.2832 * hk;
          x.fillStyle = '#f2fffb';
          x.beginPath(); x.arc(cur.x + Math.cos(ea) * rad, cur.y + Math.sin(ea) * rad, 3.4, 0, 6.2832); x.fill();
          x.restore();
          x.save();
          x.globalAlpha = 0.9 + 0.1 * Math.sin(visualTime * 10);
          drawPromptPill(cur.x, cur.y - rad - 24, '按住不放', '#9fffe6', false, true);
          x.restore();
        }
      }
      if (ph._gcap != null && ph._gcap < 0.5) x.restore();
    }
  }

  // ---------- 绘制：吞噬 / 攻击 / 粒子 / 文字 ----------
  function drawSwallows(t) {
    for (const ph of phrases) {
      if (!ph.consumes || !ph.consumes.length) continue;
      for (const c of ph.consumes) {
        const age = t - c.t0;
        if (age < 0 || age > 0.3) continue;
        const dev = layout[c.dev] || { x: 480, y: 300 };
        const mx = dev.x, my = dev.y - 2;
        for (const it of c.items) {
          const kk = clamp((age - (it.delay || 0)) / 0.22);
          if (kk <= 0) {
            drawBug(it.kind, it.x, it.y, it.size, { phase: it.phase, flapSpeed: 48, flip: it.flip, rot: it.rot });
            continue;
          }
          if (kk >= 1) continue;
          const ek = kk * kk;
          const a = Math.atan2(it.y - my, it.x - mx);
          const swirl = Math.sin(kk * Math.PI) * 16;
          const px = it.x + (mx - it.x) * ek + Math.cos(a + Math.PI / 2) * swirl;
          const py = it.y + (my - it.y) * ek + Math.sin(a + Math.PI / 2) * swirl;
          drawBug(it.kind, px, py, it.size * (1 - kk * 0.75), {
            phase: it.phase, flapSpeed: 60, flip: it.flip, rot: kk * 0.8, alpha: 1 - kk * 0.35,
          });
        }
        // 吞噬旋涡
        if (age < 0.26) {
          const sk = age / 0.26;
          x.save();
          x.globalAlpha = (1 - sk) * 0.55;
          x.strokeStyle = TYPE_COLOR[ph.type] || '#ffd98a';
          x.lineWidth = 2.2;
          const sa = visualTime * 9 + sk * 3;
          x.beginPath(); x.arc(mx, my, 8 + sk * 24, sa, sa + 4.2 - sk * 2); x.stroke();
          x.restore();
        }
      }
    }
  }

  function drawRings(t) {
    for (const r of rings) {
      const k = (t - r.t0) / r.dur;
      if (k < 0 || k >= 1) continue;
      const ek = 1 - Math.pow(1 - k, 2.2);
      x.save();
      x.globalAlpha = clamp((1 - k) * r.alpha);
      x.strokeStyle = r.color;
      x.lineWidth = r.lw * (1 - k * 0.55);
      x.beginPath(); x.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * ek, 0, 6.2832); x.stroke();
      x.restore();
    }
  }

  function drawAttackers(t) {
    const vt = visualTime;
    for (const a of attackers) {
      const age = t - a.t0;
      if (age < 0 || age > a.dur + 0.18) continue;
      const k = clamp(age / a.dur);
      const mx = (a.from.x + a.to.x) / 2, my = Math.min(a.from.y, a.to.y) - 46;
      const posAt = function (kk) {
        const e = kk * kk * (3 - 2 * kk);
        const u = 1 - e;
        return {
          x: u * u * a.from.x + 2 * u * e * mx + e * e * a.to.x,
          y: u * u * a.from.y + 2 * u * e * my + e * e * a.to.y + Math.sin(vt * 26 + a.phase) * 3,
        };
      };
      const cur = posAt(k);
      const prev = posAt(Math.max(0, k - 0.09));
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      // 红色尾迹
      x.save();
      x.globalAlpha = 0.55 * (1 - k * 0.4);
      x.strokeStyle = 'rgba(255,104,88,.8)';
      x.lineWidth = 4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cur.x, cur.y);
      x.lineTo(cur.x - dx * 3.6, cur.y - dy * 3.6); x.stroke();
      x.restore();
      const fade = age > a.dur ? Math.max(0, 1 - (age - a.dur) / 0.18) : 1;
      drawBug(a.kind, cur.x, cur.y, a.size * (1 - k * 0.15), {
        phase: a.phase, flapSpeed: 54, flip: dx > 0,
        rot: clamp(Math.atan2(dy, Math.abs(dx) + 30) * 0.4, -0.4, 0.4),
        alpha: fade * 0.95,
      });
    }
  }

  function drawMusicianHurt(t) {
    const age = t - hurtAt;
    if (!hurtPoint || age < 0 || age >= hurtDur) return;
    const k = age / hurtDur;
    x.save();
    x.translate(hurtPoint.x, hurtPoint.y);
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = '#ff8a70';
    x.globalAlpha = (1 - k) * 0.85; x.lineWidth = 3;
    x.beginPath(); x.arc(0, 0, 8 + k * 30, 0, 6.2832); x.stroke();
    x.globalAlpha = (1 - k) * 0.4;
    x.beginPath(); x.arc(0, 0, 4 + k * 20, 0, 6.2832); x.stroke();
    x.restore();
    // 小牙印
    x.save();
    x.globalAlpha = (1 - k) * 0.9;
    x.fillStyle = '#ffd0c0';
    x.beginPath();
    x.moveTo(hurtPoint.x - 4, hurtPoint.y);
    x.lineTo(hurtPoint.x - 1, hurtPoint.y + 7);
    x.lineTo(hurtPoint.x + 2, hurtPoint.y);
    x.closePath(); x.fill();
    x.restore();
  }

  function drawParts() {
    for (const q of parts) {
      x.save();
      x.globalAlpha = clamp(q.life * 4);
      x.fillStyle = q.color;
      x.beginPath(); x.arc(q.x, q.y, q.size, 0, 6.2832); x.fill();
      x.restore();
    }
  }

  function drawMotes(t) {
    const vt = visualTime;
    for (const m of motes) {
      const age = t - m.t0;
      if (age < 0 || age >= m.dur) continue;
      const k = age / m.dur;
      const a = k < 0.16 ? k / 0.16 : (1 - k) / 0.84;
      x.save();
      x.globalAlpha = clamp(a * 0.75);
      x.fillStyle = m.color;
      x.font = 'bold ' + m.size + 'px "Microsoft YaHei",system-ui';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(m.glyph, m.x + Math.sin(vt * 3 + m.phase) * 6 + m.drift * k, m.y - 34 * k - 10 * k * k);
      x.restore();
    }
  }

  function drawPops(t) {
    for (const q of pops) {
      const age = t - q.t0;
      if (age < 0 || age >= q.dur) continue;
      const k = age / q.dur;
      const alpha = k < 0.1 ? k / 0.1 : k > 0.68 ? (1 - k) / 0.32 : 1;
      const sc = k < 0.16 ? 0.84 + 0.3 * (k / 0.16) : 1.14 - 0.14 * clamp((k - 0.16) / 0.24);
      // 判定文字（漏拍/合格/完美…）回到盒子上方、收缩环外缘之上，向上轻飘淡出
      const yy = q.y - 14 * (1 - Math.pow(1 - k, 2.2));
      x.save();
      x.globalAlpha = clamp(alpha);
      x.translate(q.x, yy);
      x.scale(sc, sc);
      if(/完美|合格|漏拍|断按|空拍/.test(q.text)){
        const miss=/漏拍|断按|空拍/.test(q.text);
        if(miss)x.translate(4*Math.sin(k*30),0);
        const width=22+q.text.length*15;
        x.fillStyle=miss?'#8c3029ed':q.text.includes('完美')?'#7c4817ec':'#124753ed';
        rr(x,-width/2,-13,width,26,12);x.fill();
      }
      x.font = 'bold 15px "Microsoft YaHei",system-ui';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.lineWidth = 4.5; x.strokeStyle = 'rgba(14,7,16,.9)';
      x.strokeText(q.text, 0, 0);
      x.fillStyle = q.color || '#ffe08a';
      x.fillText(q.text, 0, 0);
      x.restore();
    }
  }

  function drawFlashes() {
    if (errFlash > 0.01) {
      x.save();
      const a = Math.min(0.5, errFlash * 0.55);
      const g = x.createRadialGradient(480, 280, 160, 480, 280, 560);
      g.addColorStop(0, 'rgba(255,60,50,0)');
      g.addColorStop(1, 'rgba(255,48,42,' + a + ')');
      x.fillStyle = g; x.fillRect(0, 0, 960, 540);
      x.restore();
    }
    if (warmFlash > 0.01) {
      x.save();
      x.globalCompositeOperation = 'lighter';
      const a = Math.min(0.32, warmFlash * 0.3);
      const g = x.createRadialGradient(480, 280, 140, 480, 280, 560);
      g.addColorStop(0, 'rgba(255,200,130,0)');
      g.addColorStop(1, 'rgba(255,196,120,' + a + ')');
      x.fillStyle = g; x.fillRect(0, 0, 960, 540);
      x.restore();
    }
  }

  function drawBanner(t) {
    if (!banner) return;
    const age = t - banner.t0;
    if (age < 0 || age > 1.9) return;
    const k = age / 1.9;
    const a = k < 0.12 ? k / 0.12 : k > 0.7 ? (1 - k) / 0.3 : 1;
    const sc = 0.9 + 0.12 * Math.min(1, age / 0.22);
    x.save();
    x.globalAlpha = clamp(a);
    x.translate(480, 152);
    x.scale(sc, sc);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.font = 'bold 20px "Microsoft YaHei",system-ui';
    x.lineWidth = 5; x.strokeStyle = 'rgba(16,8,20,.85)';
    x.strokeText(banner.text, 0, 0);
    x.fillStyle = banner.color || '#ffe6ab';
    x.fillText(banner.text, 0, 0);
    x.restore();
  }

  function drawCountIn(t) {
    if (!sections.length || !running) return;
    const b0 = sections[0].beatLen;
    if (t < 0) {
      const pre = B.preBeats || 4;
      const n = Math.max(1, Math.min(pre, Math.ceil(-t / b0 - 1e-6)));
      const frac = 1 - clamp((-t - (n - 1) * b0) / b0);
      const sc = 1.26 - 0.3 * frac;
      const a = 0.35 + 0.65 * frac;
      x.save();
      x.translate(480, 176);
      x.scale(sc, sc);
      x.globalAlpha = a;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.font = 'bold 56px "Microsoft YaHei",system-ui';
      x.lineWidth = 8; x.strokeStyle = 'rgba(16,8,20,.85)';
      x.strokeText(String(n), 0, 0);
      x.fillStyle = '#fff0cf';
      x.fillText(String(n), 0, 0);
      x.font = 'bold 14px "Microsoft YaHei",system-ui';
      x.lineWidth = 4;
      const subTxt = '跟着收缩光环 · 亮环落点按「拍」';
      x.strokeText(subTxt, 0, 48);
      x.fillStyle = '#ffe2b4';
      x.fillText(subTxt, 0, 48);
      x.restore();
      return;
    }
    if (t < b0 * 0.85) {
      const k = t / (b0 * 0.85);
      x.save();
      x.globalAlpha = (1 - k) * 0.95;
      x.translate(480, 150);
      x.scale(0.8 + 0.35 * k, 0.8 + 0.35 * k);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.font = 'bold 30px "Microsoft YaHei",system-ui';
      x.lineWidth = 6; x.strokeStyle = 'rgba(16,8,20,.85)';
      x.strokeText('起拍', 0, 0);
      x.fillStyle = '#ffe6ab';
      x.fillText('起拍', 0, 0);
      x.restore();
    }
  }

  // ---------- 动态舞台：镜头 / 夜空 / 光束 / 均衡器 / 爆花 ----------
  function camProgress() {
    const sec = sections[curSecIdx] || sections[0];
    if (!sec) return 0;
    return clamp((T - sec.startT) / Math.max(0.1, sec.endT - sec.startT));
  }
  function cameraNow(t) {
    const pal = stagePalette();
    const si = curSecIdx;
    const pulse = beatGlow;
    const bprog = camProgress();
    const e = pal.energy;
    let zoom = 1.035 + pal.zoom + e * 0.012;
    zoom += pulse * (0.008 + e * 0.010);
    zoom += stageKick * 0.012;
    zoom += themeFlash * 0.022 * (0.5 + 0.5 * Math.sin(t * 30));
    if (themeKey === 'build') zoom += bprog * 0.045;
    const lk = layout[selected] || { x: 480, y: 270 };
    const panX = Math.sin(t * 0.16 + si * 1.1) * (7 + e * 9) + Math.sin(t * 0.47) * 2 - (lk.x - 480) * 0.028;
    const panY = Math.cos(t * 0.13 + si * 0.8) * (4 + e * 5) - (lk.y - 270) * 0.022;
    // 节奏医生式「故意扭曲」：镜头随乐句缓慢摇摆倾斜，重拍/过门时更明显，但判定环仍可读
    let tilt = Math.sin(t * (1.5 + e * 1.1) + si * 1.3) * (0.005 + e * 0.016);
    tilt += Math.sin(t * 2.7 + si * 0.7) * 0.004 * e;
    tilt += beatGlow * 0.004 * (0.4 + e);
    tilt += stageKick * 0.007 * Math.sin(t * 9.0);
    if (themeKey === 'build') tilt += Math.sin(t * 5.2) * 0.012 * (0.4 + bprog);
    return { zoom: zoom, panX: panX, panY: panY, tilt: tilt };
  }

  function drawStageWorld(t) {
    const pal = stagePalette();
    const e = pal.energy;
    const pulse = beatGlow;
    const cam = cameraNow(t);
    const sc = cam.zoom;
    const bg = (typeof ART_IMAGES !== 'undefined') ? ART_IMAGES.background : null;
    x.save();
    x.fillStyle = rgba(pal.top, 1);
    x.fillRect(0, 0, 960, 540);
    x.translate(480 + cam.panX, 270 + cam.panY);
    x.scale(sc, sc);
    if (bg && bg.complete && bg.naturalWidth) {
      try { x.drawImage(bg, -480, -270, 960, 540); } catch (err) {}
    } else {
      const g = x.createLinearGradient(0, -270, 0, 270);
      g.addColorStop(0, rgba(pal.top, 1)); g.addColorStop(1, rgba(pal.bot, 1));
      x.fillStyle = g; x.fillRect(-480, -270, 960, 540);
    }
    // 主题调色：随乐章变化的夜景氛围
    x.save();
    const tg = x.createLinearGradient(0, -270, 0, 270);
    tg.addColorStop(0, rgba(pal.top, 0.24 + e * 0.12));
    tg.addColorStop(0.55, rgba(pal.top, 0.02));
    tg.addColorStop(1, rgba(pal.bot, 0.28 + e * 0.10));
    x.fillStyle = tg; x.fillRect(-480, -270, 960, 540);
    const rg = x.createRadialGradient(480, 120, 80, 480, 140, 560);
    rg.addColorStop(0, rgba(pal.glow, 0.05 + e * 0.08 + pulse * 0.07));
    rg.addColorStop(0.55, rgba(pal.glow, 0.015 + e * 0.025));
    rg.addColorStop(1, rgba(pal.bot, 0.10));
    x.fillStyle = rg; x.fillRect(-480, -270, 960, 540);
    x.restore();
    x.restore();
    drawSkyLayer(t, pal, e, pulse);
    drawStageBeams(t, pal, e, pulse);
    drawStageEqualizer(t, pal, e, pulse);
    drawStageBursts(t, pal, e);
  }

  function drawSkyLayer(t, pal, e, pulse) {
    const vt = visualTime;
    const si = curSecIdx;
    const skyA = 0.20 + pal.star * 0.42;
    x.save();
    x.globalCompositeOperation = 'lighter';
    // 高能乐段的极光带
    if (pal.star > 0.8) {
      const auroraK = Math.min(1, (pal.star - 0.8) * 2.5 + 0.3);
      for (let b = 0; b < 3; b++) {
        const a = (0.045 + 0.03 * Math.sin(vt * 0.7 + b * 1.9)) * auroraK;
        const y0 = 40 + b * 38 + Math.sin(vt * 0.35 + b * 1.3) * 14;
        x.beginPath();
        for (let i = 0; i <= 16; i++) {
          const px = 20 + i * 42;
          const py = y0 + Math.sin(i * 0.55 + vt * 0.8 + b * 1.7) * 16 + Math.sin(i * 0.21 - vt * 0.4 + b) * 10;
          if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
        }
        for (let i = 16; i >= 0; i--) {
          const px = 20 + i * 42;
          const py = y0 + 34 + Math.sin(i * 0.55 + vt * 0.8 + b * 1.7) * 16;
          x.lineTo(px, py);
        }
        x.closePath();
        x.fillStyle = rgba(b % 2 ? pal.glow : pal.eqA, a);
        x.fill();
      }
    }
    // 月亮光晕随拍呼吸
    const mPulse = 0.35 + pulse * 0.65;
    const mg = x.createRadialGradient(600, 86, 6, 600, 86, 88 + mPulse * 26);
    mg.addColorStop(0, rgba(pal.accent, 0.16 + 0.14 * mPulse));
    mg.addColorStop(0.35, rgba(pal.glow, 0.07 + 0.07 * mPulse));
    mg.addColorStop(1, rgba(pal.glow, 0));
    x.fillStyle = mg; x.beginPath(); x.arc(600, 86, 130, 0, 6.2832); x.fill();
    if (pulse > 0.05) {
      x.strokeStyle = rgba(pal.accent, pulse * 0.28);
      x.lineWidth = 1.5;
      x.beginPath(); x.arc(600, 86, 34 + (1 - pulse) * 40, 0, 6.2832); x.stroke();
    }
    // 星空
    initStars();
    const bprog = camProgress();
    for (const st of STARS) {
      let px = st.x + Math.sin(vt * 0.22 * st.sp + st.ph) * 6;
      let py = st.y + Math.cos(vt * 0.18 * st.sp + st.ph) * 4;
      if (themeKey === 'build') {
        const k = bprog * 0.55;
        px += (600 - px) * k; py += (86 - py) * k;
      }
      const tw = 0.45 + 0.55 * Math.sin(vt * st.tw * 2.2 + st.ph);
      const a = Math.min(0.85, (0.16 + tw * 0.5) * skyA);
      if (a <= 0.02) continue;
      x.fillStyle = rgba(st.s % 3 < 1 ? pal.accent : pal.eqB, a);
      const sz = st.s * (0.85 + tw * 0.5 + pulse * 0.4);
      x.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    }
    // 换段流星
    if (themeFlash > 0.55) {
      const k = (1 - themeFlash) / 0.45;
      const sx0 = 160 + k * 380, sy0 = 20 + k * 110;
      const sg = x.createLinearGradient(sx0, sy0, sx0 + 56, sy0 + 30);
      sg.addColorStop(0, rgba(pal.accent, 0));
      sg.addColorStop(1, rgba(pal.accent, (1 - k) * 0.7));
      x.strokeStyle = sg; x.lineWidth = 2;
      x.beginPath(); x.moveTo(sx0, sy0); x.lineTo(sx0 + 56, sy0 + 30); x.stroke();
    }
    // 高能段飘起的音符
    if (e > 0.6) {
      x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i < 5; i++) {
        const fx = 130 + ((i * 137 + si * 53) % 520);
        const rise = (vt * (16 + i * 3) + i * 61) % 210;
        const fy = 232 - rise;
        const fa = Math.sin(Math.PI * (rise / 210)) * 0.16 * e;
        if (fa <= 0.01) continue;
        x.font = 'bold ' + (13 + (i % 2) * 4) + 'px "Microsoft YaHei",system-ui';
        x.fillStyle = rgba(i % 2 ? pal.accent : pal.glow, fa);
        x.fillText(i % 2 ? '♪' : '♫', fx + Math.sin(vt * 0.9 + i) * 10, fy);
      }
    }
    x.restore();
  }

  function drawStageBeams(t, pal, e, pulse) {
    const vt = visualTime;
    const si = curSecIdx;
    const strength = pal.beam + e * 0.30;
    if (strength <= 0.06) return;
    x.save();
    x.globalCompositeOperation = 'lighter';
    const anchors = [-0.35, 0.42, 0.12];
    for (let i = 0; i < 3; i++) {
      const ax = 60 + ((i * 310 + si * 47) % 840);
      const ang = anchors[i] + Math.sin(vt * 0.55 + i * 1.9 + si) * 0.35;
      const dx = Math.sin(ang), dy = Math.cos(ang);
      const len = 540;
      const x2 = ax + dx * len, y2 = -20 + dy * len;
      const nx = Math.cos(ang), ny = -Math.sin(ang);
      const w0 = 12, w1 = 96 + e * 70;
      const a = Math.min(0.20, (0.05 + strength * 0.10 + pulse * 0.08)) * (0.85 + 0.15 * Math.sin(vt * 2 + i));
      const grad = x.createLinearGradient(ax, -20, x2, y2);
      grad.addColorStop(0, rgba(i === 1 ? pal.accent : pal.glow, a));
      grad.addColorStop(1, rgba(pal.glow, 0));
      x.fillStyle = grad;
      x.beginPath();
      x.moveTo(ax - nx * w0, -20 - ny * w0);
      x.lineTo(ax + nx * w0, -20 + ny * w0);
      x.lineTo(x2 + nx * w1, y2 + ny * w1);
      x.lineTo(x2 - nx * w1, y2 - ny * w1);
      x.closePath();
      x.fill();
    }
    x.restore();
  }

  function drawStageEqualizer(t, pal, e, pulse) {
    const vt = visualTime;
    const si = curSecIdx;
    const baseY = 540;
    const bars = 40;
    const bw = 20, gap = 4;
    const total = bars * (bw + gap) - gap;
    const x0 = (960 - total) / 2;
    x.save();
    const maxH = 14 + e * 32 + pulse * 12;
    for (let i = 0; i < bars; i++) {
      const wave = 0.5 + 0.5 * Math.sin(vt * (2.6 + e * 2.4) + i * 0.98 + si * 1.7);
      const wave2 = 0.5 + 0.5 * Math.sin(vt * 1.1 + i * 0.31 + si);
      const env = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(i * 0.33 + 1.2)), 1.2);
      const h = 4 + maxH * env * (wave * 0.55 + wave2 * 0.35 + pulse * 0.35);
      const bx = x0 + i * (bw + gap);
      const a = 0.18 + e * 0.24 + pulse * 0.15;
      const g = x.createLinearGradient(0, baseY, 0, baseY - h);
      g.addColorStop(0, rgba(pal.eqA, a * 0.9));
      g.addColorStop(1, rgba(pal.eqB, a * 0.25));
      x.fillStyle = g;
      rr(x, bx, baseY - h - 2, bw, h + 14, 4); x.fill();
    }
    // 天际线窗灯随拍起伏
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const bx2 = 46 + i * 34;
      const hh = 5 + (0.5 + 0.5 * Math.sin(vt * (2.2 + e * 1.8) + i * 0.9 + si)) * (8 + e * 12) + pulse * 6 * ((i % 3) ? 0.6 : 1);
      x.fillStyle = rgba(i % 2 ? pal.eqB : pal.glow, 0.10 + e * 0.14 + pulse * 0.10);
      x.fillRect(bx2, 266 - hh, 16, hh + 2);
    }
    x.restore();
  }

  function drawStageBursts(t, pal, e) {
    const vt = visualTime;
    if (STAGE_BURSTS.length) {
      x.save();
      x.globalCompositeOperation = 'lighter';
      for (const b of STAGE_BURSTS) {
        const age = t - b.t0;
        if (age < 0 || age > b.dur) continue;
        const k = age / b.dur;
        const ease = 1 - Math.pow(1 - k, 2.4);
        const alpha = Math.pow(1 - k, 1.3);
        if (k < 0.22) {
          const fa = (1 - k / 0.22) * 0.45;
          const fg = x.createRadialGradient(b.x, b.y, 1, b.x, b.y, 18 + k * 120);
          fg.addColorStop(0, rgba(b.colors[0], fa));
          fg.addColorStop(0.5, rgba(b.colors[1], fa * 0.4));
          fg.addColorStop(1, rgba(b.colors[0], 0));
          x.fillStyle = fg; x.beginPath(); x.arc(b.x, b.y, 22 + k * 120, 0, 6.2832); x.fill();
        }
        for (let i = 0; i < b.n; i++) {
          const a = (i / b.n) * 6.2832 + b.rot;
          const ring = i % 2 ? 1 : 0.62;
          const dist = b.power * ring * ease;
          const px = b.x + Math.cos(a) * dist;
          const py = b.y + Math.sin(a) * dist * 0.82 + k * k * 26;
          const sz = (1.6 + (i % 3) * 0.9) * (1 - k * 0.6);
          x.fillStyle = rgba(b.colors[i % b.colors.length], alpha * 0.85);
          x.beginPath(); x.arc(px, py, sz, 0, 6.2832); x.fill();
          if (i % 4 === 0) {
            x.strokeStyle = rgba(b.colors[(i + 1) % b.colors.length], alpha * 0.5);
            x.lineWidth = 1.2;
            x.beginPath(); x.moveTo(px, py); x.lineTo(px - Math.cos(a) * sz * 4.5, py - Math.sin(a) * sz * 4.5); x.stroke();
          }
        }
      }
      x.restore();
    }
    const cf = pal.confetti;
    if (cf > 0.05) {
      const n = Math.round(10 + cf * 26);
      x.save();
      for (let i = 0; i < n; i++) {
        const sp = 26 + (i % 5) * 9;
        const px = ((i * 137.5 + i * i * 3.1) % 980) - 10 + Math.sin(vt * 0.8 + i) * 14;
        const py = ((vt * sp + i * 67) % 580) - 20;
        const w = 4 + (i % 3) * 2.2, h2 = 2 + (i % 2) * 1.6;
        x.save();
        x.translate(px, py);
        x.rotate(vt * (1.2 + (i % 4) * 0.5) + i);
        x.fillStyle = rgba(i % 2 ? pal.accent : (i % 3 ? pal.glow : pal.eqB), 0.16 + cf * 0.34);
        x.fillRect(-w / 2, -h2 / 2, w, h2);
        x.restore();
      }
      x.restore();
    }
  }

  function drawStageForeground(t) {
    const pal = stagePalette();
    x.save();
    const vg = x.createRadialGradient(480, 280, 230, 480, 290, 600);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.72, rgba(pal.top, 0.10));
    vg.addColorStop(1, rgba(pal.top, 0.42));
    x.fillStyle = vg; x.fillRect(0, 0, 960, 540);
    const eg = x.createLinearGradient(0, 380, 0, 540);
    eg.addColorStop(0, rgba(pal.bot, 0));
    eg.addColorStop(1, rgba(pal.bot, 0.30));
    x.fillStyle = eg; x.fillRect(0, 380, 960, 160);
    x.restore();
    // 换段闪光与扩散环
    if (themeFlash > 0.01) {
      const k = themeFlash;
      x.save();
      x.globalCompositeOperation = 'lighter';
      const fg = x.createRadialGradient(480, 170, 10, 480, 170, 620);
      fg.addColorStop(0, rgba(pal.accent, 0.28 * k * k));
      fg.addColorStop(0.45, rgba(pal.glow, 0.13 * k));
      fg.addColorStop(1, rgba(pal.glow, 0));
      x.fillStyle = fg; x.fillRect(0, 0, 960, 540);
      const rk = 1 - k;
      x.strokeStyle = rgba(pal.accent, 0.32 * k);
      x.lineWidth = 2 + 5 * k;
      x.beginPath(); x.arc(480, 170, 60 + rk * 520, 0, 6.2832); x.stroke();
      x.restore();
    }
    // 过门乐段：两侧压边与上升光条
    if (themeKey === 'build') {
      const pr = camProgress();
      const vt = visualTime;
      const a = 0.10 + pr * 0.22 + beatGlow * 0.16;
      x.save();
      x.globalCompositeOperation = 'lighter';
      const bw2 = 24 + pr * 22;
      const lg = x.createLinearGradient(0, 0, bw2, 0);
      lg.addColorStop(0, rgba(pal.glow, a)); lg.addColorStop(1, rgba(pal.glow, 0));
      x.fillStyle = lg; x.fillRect(0, 0, bw2, 540);
      const rg = x.createLinearGradient(960, 0, 960 - bw2, 0);
      rg.addColorStop(0, rgba(pal.glow, a)); rg.addColorStop(1, rgba(pal.glow, 0));
      x.fillStyle = rg; x.fillRect(960 - bw2, 0, bw2, 540);
      for (let i = 0; i < 7; i++) {
        const sx = 60 + ((i * 149 + curSecIdx * 31) % 840);
        const sy = 520 - ((vt * (180 + i * 42) + i * 73) % 560);
        const len = 26 + pr * 60;
        x.strokeStyle = rgba(i % 2 ? pal.accent : pal.glow, (0.08 + pr * 0.16) * (0.5 + 0.5 * beatGlow));
        x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx, sy - len); x.stroke();
      }
      x.restore();
    }
  }

  // ---------- 音乐人随拍律动（叠加在场景位图上的程序化演出层） ----------
  function drawConductor(t) {
    const vt = visualTime;
    const pal = stagePalette();
    const e = pal.energy;
    const pulse = beatGlow;
    const tx = 770, ty = 246;
    x.save();
    x.globalCompositeOperation = 'lighter';
    // 音乐人随拍呼吸的声波弧
    const bl3 = Math.max(0.35, lastClickLen);
    for (let i = 0; i < 2; i++) {
      const age = ((t + i * bl3 * 0.5) % bl3 + bl3) % bl3;
      const k = age / bl3;
      const rad = 18 + k * (54 + e * 46);
      x.strokeStyle = rgba(pal.accent, (1 - k) * (0.12 + e * 0.14 + pulse * 0.10));
      x.lineWidth = 2.4 - k * 1.3;
      x.beginPath(); x.arc(tx, ty, rad, -0.9, 0.9); x.stroke();
    }
    // 头顶小均衡器随拍跳动
    for (let i = 0; i < 5; i++) {
      const bh = 4 + (0.4 + 0.6 * Math.abs(Math.sin(vt * (3 + e * 2) + i * 1.1))) * (10 + e * 14) * (0.45 + pulse * 0.75);
      x.fillStyle = rgba(i % 2 ? pal.glow : pal.accent, 0.26 + e * 0.24 + pulse * 0.2);
      rr(x, tx - 16 + i * 7, ty - 58 - bh, 4, bh, 2); x.fill();
    }
    // 拍点甩出的音符
    if (pulse > 0.28) {
      const k = 1 - pulse;
      for (let i = 0; i < 2; i++) {
        const ang = -2.2 + i * 0.9 + Math.sin(vt * 1.5 + i) * 0.3;
        const px = tx + Math.cos(ang) * (20 + k * 42 + i * 10);
        const py = ty - 30 + Math.sin(ang) * (16 + k * 30) - k * 18;
        x.globalAlpha = clamp(pulse * 0.8);
        x.fillStyle = rgba(i % 2 ? pal.accent : pal.glow, 0.9);
        x.font = 'bold ' + (12 + i * 3) + 'px "Microsoft YaHei",system-ui';
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(i ? '♫' : '♪', px, py);
      }
    }
    x.restore();
  }

  // ---------- 绘制：初期引导箭头（提示推摇杆切到要拍的那台盒子） ----------
  function drawTeachingArrow(t) {
    if (devices < 2) return;
    if (t > 46) return; // 只在开头这段时间给引导，避免全程碍事
    // 全场最早要拍、且不在当前选中盒上的那一拍
    let best = null;
    for (let i = 0; i < devices; i++) {
      if (i === selected) continue;
      const st = nextRingStep(i);
      if (st && (!best || st.at < best.at)) best = st;
    }
    if (!best || best.dev === selected) return;
    // 当前盒上若已有同样早的目标，就不用提示切换
    const self = nextRingStep(selected);
    if (self && self.at <= best.at + 0.02) return;
    const from = layout[selected], to = layout[best.dev];
    if (!from || !to) return;
    const lead = stepLead(best);
    const left = best.at - t;
    if (left > lead * 1.2 || left < -0.06) return;
    const a = clamp(Math.min((lead * 1.2 - left) / 0.2, (left + 0.06) / 0.12));
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    const pulse = beatGlow || 0;
    const dist = 48 + 6 * Math.sin(visualTime * 6) + pulse * 6;
    const bx = from.x + Math.cos(ang) * dist;
    const by = from.y + Math.sin(ang) * dist - 2;
    x.save();
    x.globalAlpha = clamp(a) * (0.72 + 0.28 * Math.sin(visualTime * 9));
    x.translate(bx, by); x.rotate(ang);
    const s = 1 + 0.06 * pulse;
    x.scale(s, s);
    x.fillStyle = '#ffe089';
    x.strokeStyle = 'rgba(40,22,10,.72)'; x.lineWidth = 1.4; x.lineJoin = 'round';
    // 箭头（指向目标盒）：粗杆 + 三角头
    x.beginPath();
    x.moveTo(13, 0); x.lineTo(-1, -9); x.lineTo(-1, -3.4);
    x.lineTo(-15, -3.4); x.lineTo(-15, 3.4); x.lineTo(-1, 3.4); x.lineTo(-1, 9);
    x.closePath(); x.fill(); x.stroke();
    // 内侧再补一枚小箭头，强化「往这推」的方向感
    x.globalAlpha *= 0.55;
    x.translate(-22, 0);
    x.beginPath();
    x.moveTo(7, 0); x.lineTo(-4, -5.5); x.lineTo(-4, 5.5); x.closePath();
    x.fill();
    x.restore();
  }

  // ---------- 总绘制 ----------
  function drawBeat() {
    if (!on || !sections.length) return;
    const t = T;
    const vt = visualTime;
    initStars();
    drawStageWorld(t);
    const cam = cameraNow(t);
    x.save();
    x.translate(480 + cam.panX, 270 + cam.panY);
    x.rotate(cam.tilt || 0);
    x.scale(cam.zoom, cam.zoom);
    x.translate(-480, -270);
    if (errShake > 0.01) {
      const s2 = errShake * errShake;
      x.translate(Math.sin(vt * 61) * 9 * s2, Math.cos(vt * 73) * 6 * s2);
    }
    drawSonar(t);
    for (let i = 0; i < devices; i++) drawDevice(i, t);
    drawTeachingArrow(t);
    drawApproachRings(t);
    drawPhrases(t);
    drawEscape(t);
    drawSwallows(t);
    drawMotes(t);
    drawAttackers(t);
    drawMusicianHurt(t);
    drawRings(t);
    drawParts();
    drawPops(t);
    x.restore();
    drawStageAmbient(t);
    drawConductor(t);
    drawStageForeground(t);
    drawFlashes();
    drawBanner(t);
    drawCountIn(t);
  }

  // ---------- 输入接线 ----------
  const prevOverride = window.__attackOverride;
  window.__attackOverride = function () {
    if (!window.__beatMode) return prevOverride ? prevOverride() : false;
    press();
    return true;
  };
  window.addEventListener('pointerup', function (e) {
    if (!window.__beatMode) return;
    // 摇杆松手只停选位，不算「拍」键松手，避免打断长按
    const tg = e.target;
    if (tg && tg.closest && tg.closest('#stick')) return;
    release();
  });
  window.addEventListener('pointercancel', function () {
    if (window.__beatMode) release();
  });
  window.addEventListener('keydown', function (e) {
    if (!window.__beatMode) return;
    audioCtx(); unlockBeatMusic();
  });

  window.addEventListener('keyup', function (e) {
    if (e.code === 'Space' && window.__beatMode) release();
  });
  window.addEventListener('pointerdown', function () {
    if (window.__beatMode) { audioCtx(); unlockBeatMusic(); }
  });

  // ---------- 包装 update / reset / draw ----------
  const _update = update;
  update = function (dt) {
    _update(dt);
    beatUpdate(dt);
  };

  const _reset = reset;
  reset = function () {
    _reset();
    on = !!window.__beatMode;
    stopBeatMusic(true);
    sections = [];
    phrases = [];
    clicks = [];
    clickIdx = -1;
    curSecIdx = 0;
    T = 0;
    songEndT = 0;
    holding = null;
    finished = false;
    finishT = 0;
    joyLatch = false;
    hintedTypes = {};
    devShow = []; devPulse = []; devFlash = [];
    parts = []; rings = []; sonar = []; pops = []; motes = []; attackers = []; escapes = [];
    errShake = 0; errFlash = 0; warmFlash = 0; hurtAt = -99; hurtDur = 0.55;
    banner = null;
    lastClick = null; lastClickT = 0; lastClickLen = 0.75; clickDisp = -1; beatGlow = 0;
    devices = 1;
    selected = 0;
    layout = [];
    layoutBase = [];
    layoutTarget = [];
    devRot = []; devOff = [];
    hasMusic = false; musicSrc = ''; musicOffset = 0;
    musicStarted = false; musicFailed = false;
    themeKey = 'verse'; prevThemeKey = 'verse'; themeMix = 1; themeFlash = 0; stageKick = 0;
    STAGE_BURSTS = []; STARS = [];
    window.__beatHits = 0;
    window.__beatPerfect = 0;
    window.__beatMiss = 0;
    window.__beatComboMax = 0;
    window.__beatHold = 0;
    window.__beatProgress = 0;
    window.__beatHurt = 0;
    if (!on) return;
    initSong();
  };

  const _draw = draw;
  draw = function () {
    _draw();
    if (window.__beatMode && on) drawBeat();
  };

  window.__beatAudioStop = function () { stopBeatMusic(true); };
  window.__beatSelect = selectDevice;
  window.__beatTimeline = function () {
    return sections.map(function (s) {
      return {
        idx: s.idx, startT: s.startT, endT: s.endT, devices: s.devices,
        bpm: s.bpm, beatLen: s.beatLen, durBeats: s.durBeats, phrases: s.phrases.length,
      };
    });
  };
  window.__beatState = function () {
    const sec = sections[curSecIdx] || sections[0];
    return {
      on: on, mode: !!window.__beatMode, running: running, paused: paused,
      // 兼容旧字段：wave* 现在映射到「乐段」
      wave: curSecIdx + 1, waveIdx: curSecIdx, waveTotal: sections.length,
      section: curSecIdx, sections: sections.length,
      songT: T, progress: window.__beatProgress || 0, songEndT: songEndT,
      finished: finished,
      theme: themeKey, prevTheme: prevThemeKey, themeMix: themeMix, themeFlash: themeFlash,
      hasMusic: hasMusic, audioOffset: musicOffset, musicFailed: musicFailed,
      audio: musicAudio ? {
        paused: musicAudio.paused, t: +musicAudio.currentTime.toFixed(3),
        src: musicSrc, ready: musicAudio.readyState, vol: +musicAudio.volume.toFixed(2),
        started: musicStarted, err: musicAudio.error ? musicAudio.error.code : 0,
      } : null,
      bpm: sec ? sec.bpm : 0, beatLen: sec ? sec.beatLen : 0,
      beatT: T, beat: sec ? (T - sec.startT) / sec.beatLen : 0,
      devices: devices, selected: selected,
      layout: layout.map(function (p) { return { x: p.x, y: p.y }; }),
      sleep: sleep, combo: combo, coins: coins, kills: kills, wrong: wrong,
      hits: window.__beatHits || 0, perfect: window.__beatPerfect || 0,
      miss: window.__beatMiss || 0, comboMax: window.__beatComboMax || 0, hold: window.__beatHold || 0,
      holding: holding ? { dev: holding.step.dev, startT: holding.startT, endT: holding.endT, remain: holding.endT - T } : null,
      phrases: phrases.map(function (ph) {
        return {
          type: ph.type, sec: ph.sec, beat: ph.beat, d: ph.d, to: ph.to,
          status: ph.status, splitDone: ph.splitDone, eaten: ph.eaten, total: ph.ents.length,
          at0: ph.at0, atEnd: ph.atEnd, appearT: ph.appearT, gatherT: ph.gatherT,
          steps: ph.steps.map(function (s) {
            return { kind: s.kind, beat: s.beat, at: s.at, dev: s.dev, state: s.state, judge: s.judge };
          }),
        };
      }),
    };
  };
})();
