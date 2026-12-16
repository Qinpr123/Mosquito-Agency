/* 天台装修。坐标按 700 × 394 原画标定，顺序为招牌、门窗、桌台、楼梯、外墙。 */
(function () {
  'use strict';
  const art = [
    'assets/art/ui/home/estate-1.webp',
    'assets/art/ui/home/office_skyline.webp',
    'assets/art/ui/home/estate-3.webp',
    'assets/art/ui/home/estate-4-center.svg',
    'assets/art/ui/home/estate-5.webp'
  ];
  const titles = ['临时窝棚','天台小屋','街坊门店','专业事务所','玻璃总部'];
  const parts = ['招牌','门窗','办公桌','外楼梯','外墙'];
  const catalog = [
    ['木板手写牌','糊纸木窗','纸箱工作台','旧木梯','拼板木墙'],
    ['木框店招','敞开式木门','木质书桌','水泥楼梯','铁皮屋顶'],
    ['搪瓷招牌','青漆格窗','实木柜台','红砖台阶','红砖青瓦'],
    ['发光灯箱','铝框玻璃门','双屏工作台','石阶钢扶手','石材立面'],
    ['鎏金大字','全景落地窗','大理石前台','灯带玻璃梯','玻璃幕墙']
  ];
  const drafts=[
    'M3 7H29V23H3Z M7 11H25V19H7Z M9 4V7 M23 4V7 M9 23V28 M23 23V28',
    'M5 28V4H27V28Z M16 4V28 M5 14H27 M11 4V14 M21 4V14 M12 19V21 M20 19V21',
    'M3 13H29V16H3Z M5 16V28 M27 16V28 M17 16V25H27 M17 20H27 M8 13V8L14 4L18 8 M15 10L20 6 M22 13V9H26V13',
    'M3 28V23H10V18H17V13H24V8H30 M3 18L25 2 M5 18V22 M14 11V17 M23 5V12',
    'M3 6H29V26H3Z M3 13H29 M3 20H29 M11 6V13 M21 6V13 M16 13V20 M11 20V26 M21 20V26'
  ].map(d=>'<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>');
  const costs = [[4,7,5,8,10],[8,12,10,14,16],[12,18,14,20,24],[18,26,22,30,36]];
  const key = 'mosq.estate.v1';
  const rects = [
    [[240,101,88,34],[165,137,145,88],[256,182,42,34],[180,229,189,165]],
    [[174,42,140,52],[177,119,118,78],[205,163,73,23],[175,229,190,165]],
    [[182,46,110,46],[166,127,133,69],[215,164,47,27],[175,229,190,165]],
    [[210,44,138,53],[160,109,184,85],[179,160,77,29],[175,229,190,165]],
    [[251,79,129,43],[211,129,176,123],[218,214,96,36],[264,245,189,149]]
  ];
  const windows = [[39,145,43,43],[47,115,45,40],[49,113,71,57],[18,105,94,83],[105,133,85,116]];
  // 视口裁切仅作用于跨档部件。整档直接展示原画，不叠画补丁。
  function patch(stage, src, dst, shape) {
    const [x,y,w,h]=dst, [u,v,a,b]=src;
    return '<i style="left:'+x/7+'%;top:'+y/3.94+'%;width:'+w/7+'%;height:'+h/3.94+
      '%;background-image:url('+art[stage]+');background-size:'+70000/a+'% '+39400/b+
      '%;background-position:'+100*u/(700-a)+'% '+100*v/(394-b)+'%;'+(shape?'clip-path:polygon('+shape+')':'')+'"></i>';
  }
  function render(levels) {
    const [sign,door,desk,stairs,wall]=levels;
    const dst=rects[wall];
    let html='<i style="background-image:url('+art[wall]+')"></i>';
    if(sign!==wall) html+=patch(sign,rects[sign][0],dst[0]);
    if(door!==wall) {
      html+=patch(door,rects[door][1],dst[1]);
      html+=patch(door,windows[door],windows[wall]);
    }
    if(desk!==door) {
      const [x,y,w,h]=rects[door][1], [sx,sy,sw,sh]=rects[door][2], [a,b,c,d]=dst[1];
      html+=patch(desk,rects[desk][2],[a+(sx-x)*c/w,b+(sy-y)*d/h,sw*c/w,sh*d/h]);
    }
    if(stairs!==wall) html+=patch(stairs,rects[stairs][3],dst[3],
      '0 100%,69% 0,100% 0,54% 100%');
    return html;
  }
  function read() {
    try {
      const v=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(v)&&v.length===5&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=4)&&Math.max(...v)-Math.min(...v)<=1) return v;
    } catch {}
    return [0,0,0,0,0];
  }
  function purchase(levels,i,funds) {
    const t=Math.min(...levels);
    if(t>=4 || levels[i]!==t || !Number.isInteger(i) || i<0 || i>=5) return false;
    const price=costs[t][i];
    if(funds<price || read().join()!==levels.join()) return false;
    const next=levels.slice(); next[i]++;
    try {
      if((Number(localStorage.getItem('mosq.coins'))||0)!==funds) return false;
      localStorage.setItem(key,JSON.stringify(next));
      try { localStorage.setItem('mosq.coins',String(funds-price)); }
      catch(e) { localStorage.setItem(key,JSON.stringify(levels)); throw e; }
      return true;
    } catch { return false; }
  }
  function mount(home, fundNow) {
    const layer=document.createElement('div');
    layer.className='estate-view';
    const panel=document.createElement('div');
    panel.className='estate-panel plank';
    home.append(layer,panel);
    const entry=document.createElement('button');
    entry.className='estate-open';
    entry.innerHTML='<i class="art-cut"></i>';
    (home.querySelector('.roof-nav') || home).appendChild(entry);
    entry.onclick=()=>{
      const root=home.parentNode;
      if(root.classList.contains('demoHome')){
        root.classList.add('outside');
        root.classList.remove('tool-focus');
      }
      const open=!panel.classList.contains('renovating');
      draw(open);
      (open ? panel.querySelector('.estate-close') : entry).focus({preventScroll:true});
    };
    const menu=home.querySelector('.roof-menu');
    function draw(open=false,selected=-1,msg='') {
      const levels=read(), t=Math.min(...levels), max=t===4;
      const remaining=levels.filter(x=>x===t).length;
      const funds=fundNow();
      const trial=levels.slice();
      if(selected>=0) trial[selected]++;
      layer.innerHTML=render(trial);
      menu.hidden=open;
      panel.classList.toggle('renovating',open);
      const title='Lv.'+(t+1)+'　'+titles[t];
      entry.setAttribute('aria-label','翻新事务所 '+title);
      entry.setAttribute('aria-expanded',String(open));
      panel.hidden=!open;
      if(!open){
        panel.replaceChildren();
        const bubble=home.querySelector('.office-cat span');
        if(bubble)bubble.textContent=max?'翻新完成啦！':funds>=Math.min(...costs[t].filter((_,i)=>levels[i]===t))?'可以翻新啦！':'接单攒钱吧！';
        return;
      }
      const options=parts.map((name,i)=>{
        const owned=max||levels[i]>t;
        return '<button data-part="'+i+'" '+(owned?'disabled':'')+' class="'+(selected===i?'chosen':'')+'">'+drafts[i]+'<span>'+name+'</span><b>'+
          catalog[Math.min(4,t+1)][i]+'</b><em>'+(owned?'已装':costs[t][i]+' 金')+'</em></button>';
      }).join('');
      const price=selected>=0 ? costs[t][selected] : 0;
      panel.innerHTML='<div class="estate-head"><strong>'+title+'</strong><button class="estate-close">返回</button></div>'+
        '<div class="estate-goal">'+(max?'已完成全部翻新':'再换 '+remaining+' 件 → '+titles[t+1])+'</div>'+
        '<div class="estate-list">'+options+'<div class="plan-mark"><b>'+(max?5:5-remaining)+'/5</b>已翻新</div></div><div class="estate-note" role="status">'+
        (msg||(max?'五项均已满级':selected<0?'任选一项预览，确认后扣款':'预览中 · '+catalog[t+1][selected]))+'</div>'+
        '<button class="estate-pay seal" '+(selected<0||funds<price?'disabled':'')+'>'+
        (max?'已满级':selected<0?'选择装修项目':funds<price?'还差 '+(price-funds)+' 资金':'确认兑换 · '+price+' 资金')+'</button>';
      panel.querySelector('.estate-close').onclick=()=>{draw();entry.focus({preventScroll:true});};
      panel.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>draw(true,Number(b.dataset.part)===selected?-1:Number(b.dataset.part)));
      panel.querySelector('.estate-pay').onclick=()=>{
        if(selected<0) return;
        const ok=purchase(levels,selected,funds);
        home.parentNode.querySelector('.dw-pill em').textContent=fundNow();
        draw(true,-1,ok?(remaining===1?'升级完成 · '+titles[t+1]:'已换装 · '+catalog[t+1][selected]):'未扣款，请检查存档和余额');
      };
    }
    draw();
  }
  window.OfficeEstate={mount,render,titles};
})();
