const fs=require('fs'),f='gameplay/gameplay-levels.js';
let s=fs.readFileSync(f,'utf8').replace('<i>关卡 ${jobNumber(lv.no)}　·　第 ${lv.night} 夜</i>', '<img class="night-print" alt="" src="${IMG[lv.bgKey]||IMG[commissionOf(lv.no).bgKey]}"><i>第 ${lv.night} 夜 · ${jobNumber(lv.no)}</i>');
let a=s.indexOf('    return `<div class="dh-veil sk-veil"'),b=s.indexOf('  }\n',a);
s=s.slice(0,a)+`    const rack=TOOL_KEYS.map(k=>{
      const state=toolOwned(k)?'已拥有 · '+toolLv(k)+'/12':k==='beat'?'零件 '+relicCount()+'/3':toolPrice(SKILL_TREE[k].purchase);
      return \`<button class="bench-pick" data-pick="\${k}" aria-pressed="\${k===key}"><img alt="" src="\${shelfArt[k]}"><span>\${TOOLS[k].name}<small>\${state}</small></span></button>\`;
    }).join('');
    return \`<div class="dh-veil sk-veil"><div class="bench" role="dialog" aria-modal="true" aria-label="工具改装">
      <section class="felt"><div class="bench-top"><button class="sk-close">‹ 回工具间</button><small>\${owned?'已升级 '+toolLv(key)+' / '+skillTotal(key):'未解锁'}</small></div>
      <strong>\${T.name}</strong><div>\${T.how}</div>
      <img class="display-tool" alt="\${T.name}" src="\${shelfArt[key]}">
      <span class="bench-stamp">灭蚊事务所</span></section>
      <section class="repair"><header class="bench-top"><strong>改装工单</strong>\${toolPrice(fundNow())}</header>
      <div class="tracks">\${diagram}</div>
      <p>\${br.desc}</p>
      <ol>\${br.levels.map((n,i)=>\`<li class="\${i<count?'lit':i===count?'upcoming':''}"><i>\${i<count?'✓':i+1}</i>\${n.text}</li>\`).join('')}</ol>
      <footer class="bench-top"><small>\${locked?'停电夜、回访夜收集旧镜零件':!owned?'购入后可改装':next?'仅提升所选能力':'此项已满级'}</small><button class="sk-node next seal" data-tool="\${key}" data-branch="\${br.id}" \${locked||!price||price>fundNow()?'disabled':''}>\${action}</button></footer>
      </section><nav class="bench-rack" aria-label="工具解锁状态">\${rack}</nav></div></div>\`;
`+s.slice(b);
s=s.replace("    root.querySelectorAll('.branch').forEach",`    root.querySelectorAll('[data-pick]').forEach(btn=>btn.onclick=()=>{
      openToolPanel=btn.dataset.pick;
      branchIndex=0;
      showHome(null,'tools');
      overlay.querySelector('.bench-pick[aria-pressed=true]').focus({preventScroll:true});
    });
    root.querySelectorAll('.branch').forEach`);
fs.writeFileSync(f,s);
