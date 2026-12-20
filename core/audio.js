// ==== 灭蚊事务所 · 音频层（P1） ====
// 设计依据：v4 策划书 15.1「声音是核心系统」
//   - 拍击「啪」要在 80ms 内到位；空挥「嗖」是负反馈
//   - 空间化嗡嗡：按蚊子横坐标做左右声像
//   - 静音时刻：最后一只蚊死亡 → 全部声音收干 → 绝对静音 1.2s → 客户翻身呼气
// 本文件必须在 iteration.js 之后加载（它包裹 attack/die/end/reset/update）。

const SFX_BASE = 'assets/audio/sfx/';
const SFX_NAMES = ['hit', 'whiff', 'buzz_near', 'wrong', 'coin',
                   'combo', 'clear', 'exhale', 'win', 'lose', 'hand_hit',
                   'voice_bear_short','voice_bear','voice_rabbit_short','voice_rabbit','voice_duck_short','voice_duck',
                   'desk_ring','mew0','mew1','mew2','cast_line','hook_latch','reel_in','crisp_shot','coin_pouch',
                   'beat_kick','beat_back','beat_tom','beat_lift','beat_hat',
                   'glass_break','splash','decoy_hit','remote_noise','bell'];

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
  if (!paused && SFX.ctx && SFX.ctx.state === 'suspended' && sound) SFX.ctx.resume().catch(() => {});
}, { passive: true });

// 播放一个音效。opts: vol / rate / pan / loop
// Only real noise penalties trigger a toy. Let each character speak on its first hit.
const toyVoices = {'小熊玩偶':'voice_bear','兔子玩偶':'voice_rabbit','小鸭玩偶':'voice_duck'};
let toyVoice;
window.soundToy = function(item) {
  const key = toyVoices[item.name];
  if (!key || !sound || SFX.muted) return;
  toyVoice?.stop();
  item.talkNext = !item.talkNext;
  toyVoice = sfx(key + (item.talkNext ? '' : '_short'), {vol:.86,pan:panOf(item.x)});
};
// 遥控器：碰到一次开始循环噪音（睡眠持续流失），再碰一次才关掉。其它玩偶只响一声。
const remoteLoops = new Map();
const activeRemotes = new Set();
function startRemoteAudio(item) {
  const cur = remoteLoops.get(item);
  if (cur) return;
  if (!sound || SFX.muted) return;
  remoteLoops.set(item, sfx('remote_noise', { vol: .82, loop: true, pan: panOf(item.x) }));
}
window.soundRemoteLoop = function(item, on) {
  if (!item) return;
  if (on) {
    activeRemotes.add(item);
    startRemoteAudio(item);
  } else {
    activeRemotes.delete(item);
    const cur = remoteLoops.get(item);
    if (cur) { try { cur.stop(); } catch (e) {} remoteLoops.delete(item); }
  }
};
window.remoteLoopOn = (item) => activeRemotes.has(item);
window.stopAllRemoteLoops = function() {
  activeRemotes.clear();
  for (const h of remoteLoops.values()) { try { h.stop(); } catch (e) {} }
  remoteLoops.clear();
};
// 暂停恢复后重新拉起仍在响的遥控器噪音
window.hushRemoteLoops = function() {
  for (const h of remoteLoops.values()) { try { h.stop(); } catch (e) {} }
  remoteLoops.clear();
};
window.resyncRemoteLoops = function() {
  remoteLoops.forEach((h) => { try { h.stop(); } catch (e) {} });
  remoteLoops.clear();
  for (const item of activeRemotes) startRemoteAudio(item);
};
window.soundPurchase = () => sfx('coin_pouch',{vol:.87});

// UI sounds must continue while the battle AudioContext is suspended.
const uiClips = new Map(['tap','home','depart'].map(name=>{
  const clip=new Audio(sfxSrc({tap:'ui_pop',home:'ui_return',depart:'ui_go'}[name]));
  clip.preload='auto';
  return [name,clip];
}));
function uiFeedback(kind='tap', rate=1) {
  if (!sound || SFX.muted || SFX._volume===0 || document.hidden) return;
  const clip=uiClips.get(kind);
  clip.volume=(SFX._volume ?? .9)*(kind==='tap' ? .36 : .45);
  clip.playbackRate=rate;
  clip.currentTime=0;
  clip.play().catch(()=>{});
}
document.addEventListener('click',e=>{
  const el=e.target.closest('button,header b');
  if(!el || el.disabled) return;
  if(el.matches('header b,#backOffice,.res-house,#rsHome')) uiFeedback('home');
  else if(el.matches('.dh-brief-go,#rsNext,#rsAgain')) uiFeedback('depart');
  else if(el.matches('#dhGear,#setBtn,#pauseBtn,#mClose,#segSide button,#sound,.mode-bar button,.estate-close,.ws-btn,.branch,.sk-close,.roof-back,.night-paper button')) uiFeedback();
},true);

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
  window.stopOfficeRing?.();
  SFX.muted = true;
  if (biteLoop) { biteLoop.stop(); biteLoop = null; }
  if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
  window.stopAllRemoteLoops?.();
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
  const beforeNoise = window.__noiseHits;
  _attackBase();
  if (window.__noiseHits > beforeNoise) return;
  if (window.__hookMode || window.__gunMode || window.__beatMode) return;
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
  window.stopAllRemoteLoops?.();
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
  window.stopAllRemoteLoops?.();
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
      window.hushRemoteLoops?.();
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
    window.resyncRemoteLoops?.();
    if (window.__bgmResume) { try { window.__bgmResume(); } catch (e) {} }
  }
  if (!running) {
    // 离开关卡（回到事务所）：running 变 false 后 updateBiteLoop 不再执行，需在此停下残留的吸血/嗡嗡长音
    if (biteLoop) { biteLoop.stop(); biteLoop = null; }
    if (buzzTrack) { buzzTrack.stop(); buzzTrack = null; }
    return;
  }
  updateBiteLoop();
  updateBuzz();
  // 本波清空 → 清场音
  if (!window.__beatMode && enemies.length === 0 && kills > 0 && !SFX._cleared) {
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
// 天台交互音。所有声音经过同一个音效总线，单文件和离线环境都可用。
(function officeAudio(){
  let ringTimer, ringBus, meowIndex=0, noiseBuffer;
  function stopRing(){
    clearTimeout(ringTimer);
    if(ringBus){ringBus.stop();ringBus=null;}
  }
  function atPhone(){
    return window.__homeShowing && !document.hidden &&
      document.querySelector('.demoHome.outside .roof-call') &&
      !document.querySelector('#intro:not(.gone),#modal.open,.demoHome :is(.renovating,.dh-veil,.archive-modal)');
  }
  function queueRing(delay){
    clearTimeout(ringTimer);
    ringTimer=setTimeout(()=>{if(atPhone())play('ring')},delay);
  }
  function play(kind){
    if(kind!=='meow')stopRing();
    if(!sound||SFX.muted||SFX._volume===0||document.hidden)return;
    if(kind==='incoming'){
      if(SFX.unlocked)queueRing(400);
      return;
    }
    sfxUnlock();
    const ctx=SFX.ctx;
    if(!ctx||!SFX.master)return;
    const now=ctx.currentTime;
    let output=SFX.master;
    function envelope(node,t,duration,peak,attack){
      const g=ctx.createGain();
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(peak,t+attack);
      g.gain.exponentialRampToValueAtTime(.0001,t+duration);
      node.connect(g);g.connect(output);
    }
    function note(hz,end,delay,duration,peak,type='sine'){
      const t=now+delay, o=ctx.createOscillator();
      o.type=type;
      o.frequency.setValueAtTime(hz,t);
      o.frequency.exponentialRampToValueAtTime(end,t+duration);
      envelope(o,t,duration,peak,.005);
      o.start(t);o.stop(t+duration);
    }
    function rustle(hz,delay,duration,peak){
      if(!noiseBuffer){
        noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const samples=noiseBuffer.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      const t=now+delay,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      src.buffer=noiseBuffer;src.connect(filter);filter.type='bandpass';
      filter.frequency.setValueAtTime(hz,t);filter.frequency.exponentialRampToValueAtTime(hz*.38,t+duration);
      envelope(filter,t,duration,peak,duration*.25);
      src.start(t,Math.random()*.3,duration);
    }
    function meow(delay){
      if(!sfxThrottle('meow',650))return;
      const key='mew'+(meowIndex++%3);
      setTimeout(()=>{if(window.__homeShowing&&!document.hidden)sfx(key,{vol:.69})},delay*1000);
    }
    switch(kind){
      case 'ring':
        ringBus=sfx('desk_ring',{vol:.63});
        // The initial gesture also starts decoding. Retry only while the call is visible.
        if(!ringBus)ringTimer=setTimeout(()=>{
          if(atPhone())ringBus=sfx('desk_ring',{vol:.63});
        },300);
        break;
      case 'answer':
        rustle(1750,0,.06,.34);note(380,125,0,.11,.24,'triangle');
        note(660,660,.065,.16,.1);note(990,990,.14,.23,.075);break;
      case 'card':
        rustle(3000,0,.19,.37);note(490,240,.11,.12,.12,'triangle');queueRing(440);break;
      case 'page':case 'book':
        rustle(3500,0,.15,.30);rustle(1700,.056,.22,.36);
        note(240,95,.15,.14,.15,'triangle');
        if(kind==='book')meow(.23);break;
      case 'box':
        uiFeedback('tap',.82);rustle(1250,0,.095,.16);meow(.28);break;
      case 'wood':case 'build':
        for(const delay of kind==='build'?[0,.12,.26]:[0,.09]){
          rustle(1300,delay,.09,.33);note(330-delay*520,130,delay,.17,.24,'triangle');
        }
        if(kind==='build')note(1050,1300,.31,.26,.1);break;
      case 'meow':meow(0);break;
    }
  }
  // Sync to the actual animation cycle, including the adjusted palm speed.
  function demoSound(event){
    const tool=event.target;
    if(!tool.matches('.preview-action .display-tool'))return;
    const ms=parseFloat(getComputedStyle(tool).animationDuration)*1000;
    const cues={
      'palm-strike':[[.42,'hand_hit']],
      'bench-cast':[[.26,'cast_line'],[.51,'reel_in']],
      'bench-shot':[[.41,'crisp_shot']],
      'bench-bounce':[[.40,'beat_kick'],[.70,'beat_back']]
    };
    for(const [beat,name] of cues[event.animationName]||[]){
      setTimeout(()=>{
        if(tool.isConnected&&tool.offsetWidth&&!document.hidden&&window.__homeShowing&&!document.querySelector('#modal.open')){
          sfx(name,{vol:.43,rate:1});
        }
      },ms*beat);
    }
  }
  document.addEventListener('animationstart',demoSound);
  document.addEventListener('animationiteration',demoSound);
  window.homeSound=play;
  window.stopOfficeRing=stopRing;
  const actions=[
    ['.office-cat','meow'],['.roof-book','book'],['.roof-tools','box'],
    ['.estate-open,[data-part]','wood'],
    ['.dh-client,[data-library],[data-record],[data-bug],[data-profile],[data-visit],.map-pin,.dh-brief-back,.news-slip,.dh-cback','page']
  ];
  document.addEventListener('click',e=>{
    if(!e.target.closest('.demoHome')||e.target.closest('button:disabled'))return;
    if(e.target.closest('#dhGear,.mode-bar,.ws-btn,.branch,.sk-close,.estate-close,.roof-back'))stopRing();
    const action=actions.find(([s])=>e.target.closest(s));
    if(action)play(action[1]);
  },true);
  document.addEventListener('visibilitychange',stopRing);
  function firstGesture(){
    window.removeEventListener('pointerdown',firstGesture);
    window.removeEventListener('keydown',firstGesture);
    if(atPhone())play('ring');
  }
  window.addEventListener('pointerdown',firstGesture);
  window.addEventListener('keydown',firstGesture);
})();
