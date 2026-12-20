// 分裂蚊（type 4）：被击中不死，而是分裂成两只更小的分裂蚊（子蚊自身不再分裂）。
// 策划 7.2：分裂蚊被击中后分裂，增加处理压力；适合范围攻击一起清。
// 必须最后加载：包最外层 die。
(function () {
  const S = CONFIG.split;

  const _dieBase = die;
  die = function (e) {
    if (e.dead) return;
    const isSplit = e.type === 4;
    if (isSplit && !e.hp) e.hp = 1;   // 确保它有血可扣
    const hpBefore = e.hp;

    _dieBase(e);

    // 只有母体（非子蚊）被拍碎才分裂；子蚊 hp 扣光即真正死亡
    if (isSplit && e.dead && hpBefore > 0 && !e._splitChild) {
      // 母体死亡 → 分裂成两只更小的分裂蚊，先向上惊飞一下再转向攻击目标
      const dark = !!e._dark;   // 停电夜：子蚊也潜伏在暗处，接着往客户身上贴
      for (let i = 0; i < S.splits; i++) {
        const side = i === 0 ? -1 : 1;
        const bx = Math.max(20, Math.min(940, e.x + side * S.childOffset));
        const by = Math.max(70, Math.min(500, e.y));
        const child = {
          x: bx, y: by,
          type: 4, hp: 1, maxHp: 1, age: 0, phase: Math.random() * 8,
          state: dark ? 'hide' : 'startled',  // 惊飞：不再沿用母体（吸血/预警等）行为
          speed: S.childSpeed, waveIdx: e.waveIdx, br: e.br,
          bite: false, rest: 0, sense: 0,
          _splitChild: true,  // 子蚊，被拍碎不再分裂
          _stDur: S.startledDur, _st: 0,
          _stX: bx, _stY: by,
          _stToX: Math.max(24, Math.min(936, bx + side * (26 + Math.random() * 22))),
          _stToY: Math.max(64, Math.min(by - 30, by - (48 + Math.random() * 40))),
          jukeDir: Math.random() < 0.5 ? -1 : 1, jukeT: 0.2 + Math.random() * 0.35,
        };
        if (dark) {
          Object.assign(child, {
            _dark: true, hideX: bx, hideY: by,
            _localT: 0, _dAmp: 1.3, _dSpd: 1.5, _cloak: false, _glint: 0,
            moveT: (CONFIG.stealth.moveMin) + Math.random() * 3,
            _moving: false, _mv: 0, _mvDur: 0.6, _mvFromX: bx, _mvFromY: by, _mvToX: bx, _mvToY: by,
            _ripple: 0, _rippleMax: CONFIG.gun.rippleTime, _noise: null, _roamObs: null, _roamCool: 1e9,
          });
          if (e._attacker) Object.assign(child, { _attacker: true, _atkMode: 'idle', _atkBiteT: 0 });
        }
        enemies.push(child);
      }
      fx.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.3, maxLife: 0.3, split: true });
      say(dark ? (e._attacker ? '分裂蚊裂开了！两只小分裂蚊贴着暗处继续扑向客户' : '分裂蚊裂开了！两只小分裂蚊贴着暗处躲了起来') : '分裂蚊裂开了！变成两只向上惊飞的小分裂蚊');
    }
  };

  // 分裂视觉：白色小星点迸开
  const _drawBase = draw;
  draw = function () {
    _drawBase();
    for (const f of fx) {
      if (!f.split) continue;
      const p = 1 - f.life / (f.maxLife || 0.3);
      x.save();
      x.globalAlpha = Math.max(0, 1 - p);
      x.fillStyle = '#ffe9a8';
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2;
        const r = 6 + p * 22;
        x.beginPath();
        x.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 2, 0, 7);
        x.fill();
      }
      x.restore();
    }
  };
})();
