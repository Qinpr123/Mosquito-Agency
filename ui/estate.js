/* 天台装修。坐标按 700 × 394 原画标定，顺序为招牌、门窗、桌台、楼梯、外墙。 */
(function () {
  'use strict';
  const art = [
    'assets/art/ui/home/estate-1.webp',
    'assets/art/ui/home/office_skyline.webp',
    'assets/art/ui/home/estate-3.webp',
    'assets/art/ui/pass07/office4.webp',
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
  const models = [
    ['assets/art/ui/home/mini-1-0.webp', 'assets/art/ui/home/mini-1-1.webp', 'assets/art/ui/home/mini-1-2.webp', 'assets/art/ui/home/mini-1-3.webp', 'assets/art/ui/home/mini-1-4.webp'],
    ['assets/art/ui/home/mini-2-0.webp', 'assets/art/ui/home/mini-2-1.webp', 'assets/art/ui/home/mini-2-2.webp', 'assets/art/ui/home/mini-2-3.webp', 'assets/art/ui/home/mini-2-4.webp'],
    ['assets/art/ui/home/mini-3-0.webp', 'assets/art/ui/home/mini-3-1.webp', 'assets/art/ui/home/mini-3-2.webp', 'assets/art/ui/home/mini-3-3.webp', 'assets/art/ui/home/mini-3-4.webp'],
    ['assets/art/ui/home/mini-4-0.webp', 'assets/art/ui/home/mini-4-1.webp', 'assets/art/ui/home/mini-4-2.webp', 'assets/art/ui/home/mini-4-3.webp', 'assets/art/ui/home/mini-4-4.webp']
  ];
  // Full renovations cost 160 / 200 / 240 / 300. A 66-fund start buys at most two parts.
  const costs = [[24,32,28,36,40],[30,40,35,45,50],[36,48,42,54,60],[45,60,50,65,80]];
  const cash = amount => '<span class="fund-price"><img src="assets/art/ui/home/icon_fund.webp" alt="资金">'+amount+'</span>';
  const key = 'mosq.estate.v1';
  const rects = [
    [[240,101,88,34],[165,137,145,88],[256,182,42,34],[180,229,189,165]],
    [[174,42,140,52],[177,119,118,78],[205,163,73,23],[175,229,190,165]],
    [[182,46,110,46],[166,127,133,69],[215,164,47,27],[175,229,190,165]],
    [[210,44,138,53],[160,110,184,84],[179,160,77,29],[175,229,190,165]],
    [[251,79,129,43],[211,138,176,114],[218,214,96,36],[264,245,189,149]]
  ];
  const windows = [[39,145,43,43],[47,115,45,40],[49,113,71,57],[18,105,94,83],[105,133,85,116]];
  // 视口裁切仅作用于跨档部件。整档直接展示原画，不叠画补丁。
  function patch(stage, src, dst, shape, extraClass='') {
    const [x,y,w,h]=dst, [u,v,a,b]=src;
    return '<i class="blend-part'+extraClass+'" style="left:'+x/7+'%;top:'+y/3.94+'%;width:'+w/7+'%;height:'+h/3.94+
      '%;background-image:url('+art[stage]+');background-size:'+70000/a+'% '+39400/b+
      '%;background-position:'+100*u/(700-a)+'% '+100*v/(394-b)+'%;'+(shape?'clip-path:polygon('+shape+')':'')+'"></i>';
  }
  // 招牌左上点、宽、顶沿落差、高。先消除源图透视斜率，再贴合当前墙面的招牌底座。
  const faces = [[241,103,85,1,31],[176,42,136,16,40],[184,47,106,14,34],
                 [211,44,134,19,41],[255,80,123,14,35]];
  function shopSign(from, to) {
    const [x,y,w,dy,h]=faces[to], [u,v,a,d,b]=faces[from];
    const ow=w+4, oh=h+3, sw=a-4, sh=from===4 ? b : b-6;
    const ox=u+2, oy=v+1;
    const angle=Math.atan(dy/w), undo=Math.atan(-d/a*sw/sh*oh/ow);
    return `<i class="shop-sign" style="left:${(x-2)/7}%;top:${(y-2)/3.94}%;width:${ow/7}%;height:${oh/3.94}%;transform:skewY(${angle}rad)">
      <i style="width:${70000/sw}%;height:${39400/sh}%;left:${-100*ox/sw}%;top:${-100*oy/sh}%;
        transform-origin:${ox/7}% ${oy/3.94}%;transform:skewY(${undo}rad);background-image:url(${art[from]})"></i>
      </i>`;
  }
  // Each reachable door/desk pair is painted together, including the glass in front.
  // A uniform tier uses the original room except for the dual monitors in tier 3.
  const rooms = {
    '01':'assets/art/ui/pass09/room01.webp', '10':'assets/art/ui/pass09/room10.webp',
    '12':'assets/art/ui/pass09/room12.webp', '21':'assets/art/ui/pass09/room21.webp',
    '23':'assets/art/ui/pass09/room23.webp', '32':'assets/art/ui/pass09/room32.webp',
    '33':'assets/art/ui/pass09/room33.webp', '34':'assets/art/ui/pass09/room34.webp',
    '43':'assets/art/ui/pass09/room43.webp'
  };
  const origins = [[155,120],[145,100],[145,100],[152,94],[198,130]];
  function room(door,desk,src,dst,shape) {
    const scene=rooms[String(door)+desk];
    if(!scene) return patch(door,src,dst,shape);
    const [left,top]=origins[door];
    const [x,y,w,h]=dst,[u,v,a,b]=src;
    const style='left:'+x/7+'%;top:'+y/3.94+'%;width:'+w/7+'%;height:'+h/3.94+'%;'+
      'background-image:url('+scene+');background-size:'+19200/a+'% '+12800/b+'%;'+
      'background-position:'+100*(u-left)/(192-a)+'% '+100*(v-top)/(128-b)+'%;';
    return '<i class="blend-part" style="'+style+(shape?'clip-path:polygon('+shape+')':'')+'"></i>';
  }
  function render(levels) {
    const [sign,door,desk,stairs,wall]=levels;
    const dst=rects[wall];
    let html='<i style="background-image:url('+art[wall]+')"></i>';
    if(sign!==wall) html+=shopSign(sign,wall);
    if(door===wall){
      if(rooms[String(door)+desk]){
        const bounds=[[249,142,55,79],[174,116,122,88],[209,143,82,68],
          [159,122,115,81],[212,189,105,68]][door];
        html+=room(door,desk,bounds,bounds);
      }
    }else{
      if(door===1 && wall===0){
        html+=room(door,desk,[213,120,54,67],[256,137,43,82],
          '0 0,100% 2%,98% 36%,86% 39%,86% 51%,98% 49%,95% 97%,0 100%,0 78%,18% 78%,18% 66%,0 64%,0 44%,30% 39%,30% 27%,0 32%');
      }else if(door===3 && wall===4) {
        html+=room(door,desk,[160,103,183,100],[211,125,176,133],'0 0,99% 9%,99% 90%,2% 100%');
      }else if(door===4 && wall===3){
        html+=room(door,desk,[211,145,176,112],[160,110,185,105],'0 0,100% 4%,99% 91%,79% 94%,78% 73%,0 93%');
      }else if(door===2 && wall===3){
        html+=room(door,desk,[166,128,133,67],[160,110,184,98],'1% 0,99% 2%,99% 98%,78% 99%,77% 76%,1% 96%');
      }else html+=room(door,desk,rects[door][1],dst[1],'2% 1%,98% 1%,99% 94%,3% 99%');
      html+=patch(door,windows[door],windows[wall]);
    }
    if(stairs!==wall) {
      // Feather across both sloped edges, keeping the original landing and railing.
      html+=patch(stairs,rects[stairs][3],dst[3],'0 100%,63% 0,100% 0,55% 100%',' stair-flight');
    }
    return html;
  }
  function read() {
    try {
      const v=JSON.parse(window.gameSave.getItem(key));
      if(Array.isArray(v)&&v.length===5&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=4)&&Math.max(...v)-Math.min(...v)<=1) return v;
    } catch {}
    return [0,0,0,0,0];
  }
  const reputation = cost => Math.max(1,Math.round(cost/20));
  const requests = [
    '招牌都褪色啦，换块新的好招揽生意！','风从门缝钻进来啦，换扇门吧！',
    '账本快摞不下了，添张新桌吧！','楼梯又吱呀响了，修一修吧！','雨季快到了，给外墙挡挡雨吧！'
  ];
  function purchase(levels,i,funds) {
    const t=Math.min(...levels);
    if(t>=4 || levels[i]!==t || !Number.isInteger(i) || i<0 || i>=5) return false;
    const price=costs[t][i];
    if(funds<price || read().join()!==levels.join()) return false;
    const next=levels.slice(); next[i]++;
    try {
      if((Number(window.gameSave.getItem('mosq.coins'))||0)!==funds) return false;
      const rep=Number(window.gameSave.getItem('mosq.rep'))||0;
      window.gameSave.setItem(key,JSON.stringify(next));
      try { window.gameSave.setItem('mosq.coins',String(funds-price));window.gameSave.setItem('mosq.rep',String(rep+reputation(price))); }
      catch(e) { window.gameSave.setItem(key,JSON.stringify(levels));window.gameSave.setItem("mosq.coins",String(funds)); throw e; }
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
    entry.innerHTML='<i class="art-cut"></i><span>装修</span>';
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
    home.querySelector('.office-cat').addEventListener('click',e=>{if(!panel.hidden){e.stopImmediatePropagation();const first=panel.querySelector('[data-part]:not(:disabled)');if(first)first.click()}},true);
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
        return '<button data-part="'+i+'" '+(owned?'disabled':'')+' class="'+(selected===i?'chosen':'')+'"><img alt="'+name+'" src="'+models[Math.min(t,3)][i]+'"><b>'+
          catalog[Math.min(4,t+1)][i]+'</b><em>'+(owned?'已装':cash(costs[t][i]))+'</em></button>';
      }).join('');
      const price=selected>=0 ? costs[t][selected] : 0;
      const cat=home.querySelector('.office-cat span');
      const suggest=max?-1:levels.findIndex(v=>v===t);
      const hint=max?'全都修好啦，辛苦喵！':t===0?requests[suggest]:'再添个'+catalog[t+1][suggest]+'，街坊一定喜欢！';
      cat.textContent=msg||(selected<0?hint+(funds<(costs[t]?.[suggest]||0)?' 去接单攒钱吧！':''):
        '花 '+price+' 资金，声誉 +'+reputation(price)+(funds<price?'。先去接单吧！':'。'));
      panel.innerHTML='<div class="stage-sign"><small>Lv.'+(t+1)+'</small><strong>'+titles[t]+'</strong><b>'+(max?5:5-remaining)+'/5</b></div>'+
        '<button class="estate-close">↶ 返回事务所</button>'+
        '<div class="estate-list">'+options+'</div>'+
        '<button class="estate-pay seal" '+(selected<0||funds<price?'disabled':'')+'>'+
        '<img class="pay-tool" src="assets/art/ui/pass07/spanner.webp" alt="">'+
        (max?'已满级':selected<0?'确认':funds<price?'请支付 '+cash(price):'确认 '+cash(price))+'</button>';
      if(msg)panel.querySelector('.estate-pay').classList.add('turned');
      panel.querySelector('.estate-close').onclick=()=>{draw();entry.focus({preventScroll:true});};
      panel.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>draw(true,Number(b.dataset.part)===selected?-1:Number(b.dataset.part)));
      panel.querySelector('.estate-pay').onclick=()=>{
        if(selected<0) return;
        const ok=purchase(levels,selected,funds);
        if(ok)window.soundPurchase();
        home.parentNode.querySelector('.dw-pill em').textContent=fundNow();
        home.parentNode.querySelector('.dw-pill.rep em').textContent=Number(window.gameSave.getItem('mosq.rep'))||0;
        draw(true,-1,ok?'花了 '+price+' 资金，声誉 +'+reputation(price)+'！':'未扣款，请检查余额。');
        const receipt=home.querySelector('.office-cat span');
        const text=receipt.textContent;
        setTimeout(()=>{if(panel.isConnected&&!panel.hidden&&receipt.textContent===text&&!panel.querySelector('.chosen'))draw(true)},2400);
      };
    }
    draw();
  }
  window.OfficeEstate={mount,render,titles};
})();
