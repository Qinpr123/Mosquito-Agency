// ==== 灭蚊事务所 · 音频层（P1） ====
// 设计依据：v4 策划书 15.1「声音是核心系统」
//   - 拍击「啪」要在 80ms 内到位；空挥「嗖」是负反馈
//   - 空间化嗡嗡：按蚊子横坐标做左右声像
//   - 静音时刻：最后一只蚊死亡 → 全部声音收干 → 绝对静音 1.2s → 客户翻身呼气
// 本文件必须在 iteration.js 之后加载（它包裹 attack/die/end/reset/update）。

const SFX_BASE = 'assets/audio/sfx/';
const SFX_NAMES = ['hit', 'whiff', 'buzz_near', 'wrong', 'coin',
                   'combo', 'clear', 'exhale', 'win', 'lose', 'hand_hit'];

// 单文件分享版会把音频以 data URI 注入到 window.SFX_DATA，这里优先用它
function sfxSrc(name) {
  return (window.SFX_DATA && window.SFX_DATA[name]) || (SFX_BASE + name + '.mp3');
}

const SFX = {
  ctx: null, master: null, buf: {}, el: {}, muted: false, unlocked: false,
  lastAt: {},
};

function sfxCtx() {
  if (!SFX.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      SFX.ctx = new AC();
      SFX.master = SFX.ctx.createGain();
      try { SFX.master.gain.value = SFX._volume == null ? 0.9 : SFX._volume; } catch (e) {}
      SFX.master.connect(SFX.ctx.destination);
    } catch (e) { SFX.ctx = null; }
  }
  return SFX.ctx;
}

async function sfxLoad() {
  const ctx = sfxCtx();
  if (!ctx) return;
  await Promise.all(SFX_NAMES.map(async (n) => {
    try {
      const r = await fetch(sfxSrc(n));
      if (!r.ok) throw new Error('404');
      SFX.buf[n] = await ctx.decodeAudioData(await r.arrayBuffer());
    } catch (e) {
      // file:// 直接打开时 fetch 会被拦，退回 <audio> 标签
      const a = new Audio(sfxSrc(n));
      a.preload = 'auto';
      SFX.el[n] = a;
    }
  }));
}

// 首次用户手势后再解锁，符合移动端自动播放策略
function sfxUnlock() {
  const ctx = sfxCtx();
  if (!ctx) return;
  // iOS：默认音频会话会跟随静音键，设成 playback 才能出声
  try {
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
      navigator.audioSession.type = 'playback';
    }
  } catch (e) {}
  if (ctx.state === 'suspended') ctx.resume();
  if (!SFX.unlocked) { SFX.unlocked = true; sfxLoad(); }
}

// 每次点按都尝试恢复（切后台/来电后 iOS 会把 ctx 挂起）
window.addEventListener('pointerdown', () => {
  if (SFX.ctx && SFX.ctx.state === 'suspended' && sound) SFX.ctx.resume().catch(() => {});
}, { passive: true });

// 播放一个音效。opts: vol / rate / pan / loop
function sfx(name, opts = {}) {
  if (!sound || SFX.muted) return;         // sound 是主脚本里的全局开关
  const { vol = 1, rate = 1, pan = 0, loop = false } = opts;
  const ctx = SFX.ctx;
  const b = SFX.buf[name];

  if (ctx && b) {
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    src.loop = loop;
    const g = ctx.createGain();
    g.gain.value = vol;
    let node = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p); p.connect(SFX.master);
    } else {
      g.connect(SFX.master);
    }
    src.connect(g);
    src.start(0);
    return { src, g, stop: () => { try { src.stop(); } catch (e) {} } };
  }

  // 回退：<audio> 元素（无声像）
  const base = SFX.el[name];
  if (!base) return;
  const a = base.cloneNode(true);
  a.volume = Math.min(1, vol * (SFX._volume == null ? 0.9 : SFX._volume));
  a.playbackRate = rate;
  a.loop = loop;
  a.play().catch(() => {});
  return { stop: () => { try { a.pause(); } catch (e) {} } };
}

window.__sfxSetVolume = function (v) {
  const n = Math.max(0, Math.min(1, Number(v) || 0));
  const ctx = sfxCtx();
  if (SFX.master) SFX.master.gain.value = n;
  SFX._volume = n;
};

window.__sfxSetEnabled = function (v) {
  if (v) { SFX.muted = false; return; }
  SFX.muted = true;
  if (biteLoop) { biteLoop.stop(); biteLoop = null; }
  if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
  try { if (SFX.ctx && SFX.ctx.state === 'running') SFX.ctx.suspend(); } catch (e) {}
};

function sfxThrottle(name, ms) {
  const now = performance.now();
  if (now - (SFX.lastAt[name] || 0) < ms) return false;
  SFX.lastAt[name] = now;
  return true;
}

// ---------------------------------------------------------------- 长音层
let biteLoop = null;     // 吸血持续音
let buzzTrack = null;    // 当前正在响的嗡嗡

function panOf(worldX) { return Math.max(-1, Math.min(1, (worldX / 960) * 2 - 1)); }

function updateBiteLoop() {
  // 吸血时用 buzz_near 循环播放（不再使用 bite 音频）；被捏住/钩住/打死/开始逃跑就停
  const biting = enemies.find((e) => !e.dead && !e._hooked && e.state === 'bite');
  if (biting) {
    if (!biteLoop) {
      biteLoop = sfx('buzz_near', { vol: 0.5, loop: true, pan: panOf(biting.x) });
    } else if (biteLoop.g && SFX.ctx) {
      try { biteLoop.g.gain.value = 0.5; } catch (e) {}
    }
  } else if (biteLoop) {
    biteLoop.stop();
    biteLoop = null;
  }
}

function updateBuzz() {
  const ctx = SFX.ctx;
  if (!ctx || !sound) { if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; } return; }
  // 已有吸血循环嗡嗡在响时不叠加（避免两条 buzz_near 重复）
  if (biteLoop) { if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; } return; }
  // 找最近的、进入落地预警的蚊子
  let target = null, best = 1e9;
  for (const e of enemies) {
    if (e.dead || e._hooked) continue;
    if (e.state !== 'warn' && e.state !== 'bite') continue;
    const d = Math.hypot(e.x - (hand ? hand.x : 220), e.y - (hand ? hand.y : 300));
    if (d < best) { best = d; target = e; }
  }
  if (!target) {
    if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
    return;
  }
  const pan = panOf(target.x);
  if (!buzzTrack) {
    if (!sfxThrottle('buzz', 1400)) return;
    buzzTrack = sfx('buzz_near', { vol: 0.4, pan });
    if (buzzTrack && buzzTrack.src) {
      buzzTrack.src.onended = () => { buzzTrack = null; };
    }
  } else if (buzzTrack && SFX.ctx) {
    // 已有嗡嗡在响：只更新声像，避免叠加成噪音
    buzzTrack.panNode && (buzzTrack.panNode.pan.value = pan);
  }
}

// ---------------------------------------------------------------- 事件接管
const _attackBase = attack;
attack = function () {
  const beforeKills = kills;
  const beforeSleep = sleep;
  const beforeId = attackId;
  _attackBase();
  if (attackId === beforeId) return;   // 冷却中，没真打出去

  const hits = window.__hits || 0;
  if (hits > 0) {
    // 只要有命中（含装甲蚊没打死）都发击中声，不发挥空声
    sfx('hit', { vol: 0.95, rate: 1 + Math.min(combo, 12) * 0.035 });
    if (combo >= 3) sfx('combo', { vol: 0.55, rate: 1 + Math.min(combo, 16) * 0.05 });
  } else {
    sfx('whiff', { vol: 0.7, rate: 0.95 + Math.random() * 0.12 });
  }
  if (sleep < beforeSleep) sfx('wrong', { vol: 0.9 });
};

const _dieBase = die;
die = function (e) {
  const had = enemies.length;
  _dieBase(e);
  if (enemies.length < had && sfxThrottle('coin', 45)) {
    sfx('coin', { vol: 0.45, rate: 0.96 + Math.random() * 0.1 });
  }
};

const _endBase = end;
end = function (win) {
  const wasCleared = enemies.length === 0 && kills > 0;
  _endBase(win);
  if (biteLoop) { biteLoop.stop(); biteLoop = null; }
  if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
  if (win) {
    // 静音时刻：先收干，再 1.2 秒绝对静音，然后客户翻身呼气
    SFX.muted = true;
    setTimeout(() => {
      SFX.muted = false;
      sfx('exhale', { vol: 0.75 });
    }, 1200);
    setTimeout(() => sfx('win', { vol: 0.7 }), 2100);
  } else {
    setTimeout(() => sfx('lose', { vol: 0.75 }), 260);
  }
};

const _resetBase = reset;
reset = function () {
  _resetBase();
  if (biteLoop) { biteLoop.stop(); biteLoop = null; }
  if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
  SFX.muted = false;
  sfxUnlock();
};

const _updateBase = update;
let _audioPaused = false;
update = function (dt) {
  _updateBase(dt);
  // 暂停（含设置面板、切后台、失焦）时静音：停长音、挂起音效、暂停环境 BGM；
  // 节拍关的曲目由 gameplay-beat.js 在 paused 分支里自行暂停。恢复时再拉起。
  if (paused) {
    if (!_audioPaused) {
      _audioPaused = true;
      if (biteLoop) { biteLoop.stop(); biteLoop = null; }
      if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
      try { if (SFX.ctx && SFX.ctx.state === 'running') SFX.ctx.suspend(); } catch (e) {}
      if (window.__bgmPause) { try { window.__bgmPause(); } catch (e) {} }
    }
    return;
  }
  if (_audioPaused) {
    _audioPaused = false;
    try { if (sound && SFX.ctx && SFX.ctx.state === 'suspended') SFX.ctx.resume(); } catch (e) {}
    if (window.__bgmResume) { try { window.__bgmResume(); } catch (e) {} }
  }
  if (!running) return;
  updateBiteLoop();
  updateBuzz();
  // 本波清空 → 清场音
  if (enemies.length === 0 && kills > 0 && !SFX._cleared) {
    SFX._cleared = true;
    sfx('clear', { vol: 0.6 });
  } else if (enemies.length > 0) {
    SFX._cleared = false;
  }
};

// ---------------------------------------------------------------- 接线
(function wire() {
  // 关掉主脚本里的占位 beep
  try { tone = function () {}; } catch (e) {}

  const startBtn = document.querySelector('#start');
  if (startBtn) {
    const base = startBtn.onclick;
    startBtn.onclick = (ev) => {
      try { sound = JSON.parse(localStorage.getItem('mosq.settings') || '{}').sound !== false; } catch (e) {}
      const sw = document.querySelector('#sound');
      if (sw) sw.textContent = sound ? '声音：开' : '声音：关';
      sfxUnlock();
      base && base.call(startBtn, ev);
    };
  }

  const soundBtn = document.querySelector('#sound');
  if (soundBtn) {
    const base = soundBtn.onclick;
    soundBtn.onclick = (ev) => {
      base && base.call(soundBtn, ev);
      if (sound) { sfxUnlock(); sfx('coin', { vol: 0.5 }); }
      else {
        if (biteLoop) { biteLoop.stop(); biteLoop = null; }
        if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
      }
    };
  }

  // 声音开关与音量由 ui-settings.js 接管

  // 任意首次点击都尝试解锁音频
  window.addEventListener('pointerdown', () => sfxUnlock(), { once: true });
})();
