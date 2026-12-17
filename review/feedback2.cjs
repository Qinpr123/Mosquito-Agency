const fs=require('fs'),f='ui/estate.js';let s=fs.readFileSync(f,'utf8');
s=s.replace('      html+=patch(door,rects[door][1],dst[1]);',`      if(door===1 && wall===0){
        // Keep the railing and its checked cloth outside the doorway.
        html+=patch(1,[180,120,110,65],[256,137,43,82],
          '0 0,100% 2%,98% 36%,86% 39%,86% 51%,98% 49%,95% 97%,0 100%,0 78%,18% 78%,18% 66%,0 64%,0 44%,30% 39%,30% 27%,0 32%');
      }else html+=patch(door,rects[door][1],dst[1],'2% 1%,98% 1%,99% 94%,3% 99%');`);
s=s.replace('  function purchase',`  const reputation = cost => Math.max(1,Math.round(cost/20));
  const requests = [
    '招牌都褪色啦，换块新的好招揽生意！','风从门缝钻进来啦，换扇门吧！',
    '账本快摞不下了，添张新桌吧！','楼梯又吱呀响了，修一修吧！','雨季快到了，给外墙挡挡雨吧！'
  ];
  function purchase`);
s=s.replace("      window.gameSave.setItem(key,JSON.stringify(next));",`      const rep=Number(window.gameSave.getItem('mosq.rep'))||0;
      window.gameSave.setItem(key,JSON.stringify(next));`).replace("String(funds-price)); }","String(funds-price));window.gameSave.setItem('mosq.rep',String(rep+reputation(price))); }").replace('catch(e) { window.gameSave.setItem(key,JSON.stringify(levels));','catch(e) { window.gameSave.setItem(key,JSON.stringify(levels));window.gameSave.setItem("mosq.coins",String(funds));');
let a=s.indexOf("      panel.innerHTML='<div class=\"estate-head"),b=s.indexOf("      panel.querySelector('.estate-close')",a);
s=s.slice(0,a)+`      const cat=home.querySelector('.office-cat span');
      const suggest=max?-1:levels.findIndex(v=>v===t);
      const hint=max?'全都修好啦，辛苦喵！':t===0?requests[suggest]:'再添个'+catalog[t+1][suggest]+'，街坊一定喜欢！';
      cat.textContent=msg||(selected<0?hint+(funds<(costs[t]?.[suggest]||0)?' 去接单攒钱吧！':''):
        '请支付 '+price+' 资金，声誉 +'+reputation(price)+(funds<price?'。先去接单吧！':'。'));
      panel.innerHTML='<div class="stage-sign"><small>Lv.'+(t+1)+'</small><strong>'+titles[t]+'</strong><b>'+(max?5:5-remaining)+'/5</b></div>'+
        '<button class="estate-close">↶ 返回事务所</button>'+
        '<div class="estate-list">'+options+'</div>'+
        '<button class="estate-pay seal" '+(selected<0||funds<price?'disabled':'')+'>'+
        '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#ece0c4" stroke="#653715" stroke-width="2" d="M28 11a8 8 0 0 1-10 8L8 29a4 4 0 0 1-5-5l11-10A8 8 0 0 1 24 4l-6 6 4 5 6-6Z"/></svg>'+
        (max?'已满级':selected<0?'确认':funds<price?'请支付 '+cash(price):'确认 '+cash(price))+'</button>';
      if(msg)panel.querySelector('.estate-pay').classList.add('turned');
`+s.slice(b);
s=s.replace("draw(true,-1,ok?(remaining===1?'升级完成 · '+titles[t+1]:'已换装 · '+catalog[t+1][selected]):'未扣款，请检查存档和余额');",`home.parentNode.querySelector('.dw-pill.rep em').textContent=Number(window.gameSave.getItem('mosq.rep'))||0;
        draw(true,-1,ok?'花了 '+price+' 资金，声誉 +'+reputation(price)+'！':'未扣款，请检查余额。');
        const receipt=home.querySelector('.office-cat span');
        const text=receipt.textContent;
        setTimeout(()=>{if(panel.isConnected&&!panel.hidden&&receipt.textContent===text&&!panel.querySelector('.chosen'))draw(true)},2400);`);
s=s.replace("    const menu=home.querySelector('.roof-menu');","    const menu=home.querySelector('.roof-menu');\n    home.querySelector('.office-cat').addEventListener('click',e=>{if(!panel.hidden){e.stopImmediatePropagation();const first=panel.querySelector('[data-part]:not(:disabled)');if(first)first.click()}},true);");
fs.writeFileSync(f,s)
