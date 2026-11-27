// 工具改造（策划 6.3）：三刻度 + 一质变。
//   三刻度：范围 / 攻速 / 伤害，用局内硬币逐级买，对所有工具通用。
//   质变：每件工具二选一，一局内选定一个方向。
// 硬币的两条去向（策划 6.1）：点亮道具槽 或 改造工具 —— 这里承担后者。
// 必须最后加载：要包最外层的 attack / radius / update。
(function () {
  const U = CONFIG.upgrade;
  const state = { range: 0, speed: 0, damage: 0, mut: {} };   // mut: {hand:'wide', ...}
  const TOOL_KEY = ['hand', 'racket', 'slipper'];

  // ---------- 数值 ----------
  function sumAdd(track) {
    return U.tracks[track].steps.slice(0, state[track]).reduce((s, x) => s + x.add, 0);
  }
  function speedMul() {
    return U.tracks.speed.steps.slice(0, state.speed).reduce((m, x) => m * x.mult, 1);
  }
  function cdMax() {
    const base = tool === 2 ? CONFIG.cooldownSlipper
      : tool === 1 ? CONFIG.cooldownRacket
        : CONFIG.cooldownHand;
    let m = speedMul();
    const k = TOOL_KEY[tool];
    if (k === 'hand' && state.mut.hand === 'swift') m *= 0.75;
    if (k === 'slipper' && state.mut.slipper === 'quick') m *= 0.72;
    return base * m;
  }
  window.__cdMax = cdMax;   // 给 ui-skin 的冷却环用

  // 命中半径：三刻度的「范围」+ 质变加成
  const _radiusBase = radius;
  radius = function () {
    let r = _radiusBase() + sumAdd('range');
    const k = TOOL_KEY[tool];
    if (k === 'hand' && state.mut.hand === 'wide') r *= 1.35;
    if (k === 'slipper' && state.mut.slipper === 'heavy') r *= 1.5;
    return r;
  };

  // ---------- 攻击拦截：伤害 / 连锁 ----------
  const _attackBase = attack;
  attack = function () {
    const snap = new Map(enemies.map((e) => [e, e.hp]));
    const prevCool = cool;
    const killsBefore = kills;

    _attackBase();

    // 冷却按改造后的值来
    if (cool !== prevCool && cool > 0) cool = cdMax();

    // 伤害刻度：对"打中但没死"的目标补刀
    let extra = sumAdd('damage');
    if (TOOL_KEY[tool] === 'racket' && state.mut.racket === 'volt') extra += 1;
    if (extra > 0) {
      for (const [e, hp] of snap) {
        if (!e.dead && e.hp < hp) {
          e.hp -= extra;
          if (e.hp <= 0) die(e);
        }
      }
    }

    // 电蚊拍「连锁 +2」：命中后从工具位置再拉两只
    if (TOOL_KEY[tool] === 'racket' && state.mut.racket === 'chain' && kills > killsBefore) {
      const near = enemies
        .filter((e) => !e.dead && Math.hypot(e.x - hand.x, e.y - hand.y) < 115)
        .slice(0, 2);
      for (const e of near) {
        fx.push({ x: hand.x, y: hand.y, ex: e.x, ey: e.y, life: 0.22, line: true });
        die(e);
      }
    }
  };

  // ---------- 面板 ----------
  const btn = document.querySelector('#upgrade');
  const host = document.querySelector('main');
  btn.textContent = '改造';

  const panel = document.createElement('div');
  panel.id = 'upgPanel';
  panel.innerHTML = '<div class="sh"><b>工具改造</b><button id="upgClose">完成</button></div><div id="upgBody"></div>';
  host.appendChild(panel);
  panel.querySelector('#upgClose').onclick = () => panel.classList.remove('open');

  function trackHtml(key) {
    const t = U.tracks[key];
    const lv = state[key];
    const max = t.steps.length;
    const next = t.steps[lv];
    const dots = Array.from({ length: max }, (_, i) => '<i class="' + (i < lv ? 'on' : '') + '"></i>').join('');
    const canBuy = next && coins >= next.cost;
    return '<div class="tcard">' +
      '<b>' + t.name + '</b>' +
      '<span class="dots">' + dots + '</span>' +
      '<em>' + t.desc + '</em>' +
      (next
        ? '<button class="buy" data-track="' + key + '"' + (canBuy ? '' : ' disabled') + '>' + next.cost + '</button>'
        : '<button class="buy" disabled>满级</button>') +
      '</div>';
  }

  function mutHtml() {
    const k = TOOL_KEY[tool];
    const list = U.mutations[k] || [];
    const chosen = state.mut[k];
    return '<div class="upgLabel">质变 · 二选一，选定不可改</div>' +
      '<div class="row2">' + list.map((m) => {
        const on = chosen === m.id;
        return '<button class="mut' + (on ? ' on' : '') + '" data-mut="' + m.id + '"' +
          (chosen ? ' disabled' : '') + '><b>' + m.name + '</b><em>' + m.desc + '</em></button>';
      }).join('') + '</div>';
  }

  function render() {
    panel.querySelector('#upgBody').innerHTML =
      '<div class="coin">硬币 <b>' + coins + '</b></div>' +
      '<div class="upgLabel">工具</div>' +
      '<div class="toolpick">' +
        [0, 1, 2].map((i) =>
          '<button data-toolsel="' + i + '"' + (tool === i ? ' class="on"' : '') + '></button>'
        ).join('') +
      '</div>' +
      '<div class="upgLabel">改造</div>' +
      '<div class="row3">' + ['range', 'speed', 'damage'].map(trackHtml).join('') + '</div>' +
      mutHtml();
    panel.querySelectorAll('[data-toolsel]').forEach((b) => {
      b.onclick = () => {
        tool = Number(b.dataset.toolsel);
        const tb = document.querySelector('#tool');
        if (tb) tb.dataset.tool = String(tool);
        say('换成「' + ['手拍', '电蚊拍', '拖鞋'][tool] + '」');
        render();
      };
    });
    panel.querySelectorAll('.buy').forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.track;
        const next = U.tracks[key].steps[state[key]];
        if (!next || coins < next.cost) return;
        coins -= next.cost;
        state[key]++;
        try { sfx('coin', { vol: 0.7 }); } catch (e) {}
        render();
      };
    });
    panel.querySelectorAll('.mut').forEach((b) => {
      b.onclick = () => {
        const k = TOOL_KEY[tool];
        if (state.mut[k]) return;
        state.mut[k] = b.dataset.mut;
        try { sfx('clear', { vol: 0.7 }); } catch (e) {}
        say('选了「' + b.querySelector('b').textContent + '」，这一局就靠它了');
        render();
      };
    });
  }

  btn.onclick = () => {
    if (!running) return;
    render();
    panel.classList.add('open');
  };
  // 点「工具」图标也直接滑出同一个格栅（策划 2026-11-18：点工具自动出现格栅）
  document.querySelector('#tool').onclick = btn.onclick;

  // 每帧：保持按钮可用（iteration.js 会按旧逻辑禁用），并在面板打开时刷新
  let lastCoins = -1;
  const _upd = update;
  update = function (dt) {
    _upd(dt);
    if (btn.disabled) btn.disabled = false;
    if (panel.classList.contains('open') && coins !== lastCoins) { lastCoins = coins; render(); }
  };

  const _reset = reset;
  reset = function () {
    state.range = 0; state.speed = 0; state.damage = 0; state.mut = {};
    _reset();
    panel.classList.remove('open');
  };

  // ---------- 样式 ----------
  const style = document.createElement('style');
  style.textContent = `
  /* 木板风面板：居中弹出，横向小格子，无滚动条 */
  #upgPanel{
    position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
    width:min(700px,90%);z-index:31;display:none;
    border:40px solid transparent;border-radius:0;
    border-image:url(../assets/art/ui/card/card_panel_wide.webp?v=2) 120 fill / 40px stretch;
    background:none;box-shadow:none;padding:0;
  }
  #upgPanel.open{display:block}
  #upgPanel .sh{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
  #upgPanel .sh b{font-family:var(--font-display);font-size:18px;color:#ffe6ab;letter-spacing:.04em}
  #upgClose{
    padding:6px 14px;font-size:12px;border-radius:9px;font-family:var(--font-ui);
    background:linear-gradient(180deg,#fff2cf,#f0cf92);color:#16283a;
    border:2px solid var(--edge,#16283a);box-shadow:0 3px 0 var(--edge,#16283a);
  }
  #upgClose:active{transform:translateY(2px);box-shadow:0 1px 0 var(--edge,#16283a)}
  #upgPanel .coin{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#cfe0ee;
    padding:3px 10px;margin:0 0 8px;border-radius:999px;
    background:rgba(20,48,64,.55);border:2px solid var(--edge,#16283a)}
  #upgPanel .coin b{color:var(--gold);font-size:15px;font-family:var(--font-display)}
  .upgLabel{font-size:11px;color:#9fbccf;margin:6px 0 5px;letter-spacing:.08em}

  /* 工具三选一 */
  .toolpick{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:4px}
  .toolpick button{
    height:52px;padding:0;border-radius:11px;font-size:0;
    background-color:rgba(20,48,64,.55);background-repeat:no-repeat;background-position:center;
    background-size:34px 34px;
    border:2px solid var(--edge,#16283a);box-shadow:0 3px 0 var(--edge,#16283a);
  }
  .toolpick button[data-toolsel="0"]{background-image:url(../assets/art/ui/weapon_icon/icon_hand.webp)}
  .toolpick button[data-toolsel="1"]{background-image:url(../assets/art/ui/weapon_icon/icon_racket.webp)}
  .toolpick button[data-toolsel="2"]{background-image:url(../assets/art/ui/weapon_icon/icon_slipper.webp)}
  .toolpick button:active{transform:translateY(2px);box-shadow:0 1px 0 var(--edge,#16283a)}
  .toolpick button.on{border-color:var(--gold);box-shadow:0 3px 0 var(--edge,#16283a),0 0 12px rgba(242,214,147,.5)}

  /* 改造：横向三个小卡 */
  .row3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  .tcard{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 6px;
    border-radius:11px;background:rgba(20,48,64,.55);
    border:2px solid var(--edge,#16283a);box-shadow:0 3px 0 var(--edge,#16283a)}
  .tcard b{font-size:13px;color:#ffe6ab;font-family:var(--font-display);font-weight:400}
  .tcard em{font-style:normal;font-size:10px;color:#9fbccf;line-height:1.3;text-align:center}
  .tcard .dots{display:flex;gap:4px;margin:1px 0}
  .tcard .dots i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.16);
    border:2px solid var(--edge,#16283a)}
  .tcard .dots i.on{background:var(--gold);box-shadow:0 0 7px rgba(242,214,147,.7)}
  .buy{
    width:100%;padding:5px 4px;font-size:12px;border-radius:8px;font-family:var(--font-ui);
    background:linear-gradient(180deg,#fff2cf,#f0cf92);color:#16283a;
    border:2px solid var(--edge,#16283a);box-shadow:0 2px 0 var(--edge,#16283a);
  }
  .buy:active{transform:translateY(2px);box-shadow:0 1px 0 var(--edge,#16283a)}
  .buy:disabled{
    background:rgba(30,60,78,.8);color:#8fa8ba;
    box-shadow:0 2px 0 var(--edge,#16283a);opacity:.8;
  }

  /* 质变：横向两张 */
  .row2{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
  .mut{
    display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 8px;
    border-radius:11px;background:rgba(20,48,64,.55);
    border:2px solid var(--edge,#16283a);box-shadow:0 3px 0 var(--edge,#16283a);
    color:#dce7f6;
  }
  .mut:active{transform:translateY(2px);box-shadow:0 1px 0 var(--edge,#16283a)}
  .mut b{font-size:13px;color:#ffe6ab;font-family:var(--font-display);font-weight:400}
  .mut em{font-style:normal;font-size:10px;color:#9fbccf}
  .mut.on{
    background:rgba(88,66,30,.75);border-color:var(--gold) !important;
    box-shadow:0 3px 0 var(--edge,#16283a),0 0 14px rgba(242,214,147,.4);
  }
  .mut:disabled{opacity:.6}
  .mut.on:disabled{opacity:1}
  `;
  document.head.append(style);
})();
