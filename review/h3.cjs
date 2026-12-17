const fs=require('fs'),f='gameplay/gameplay-levels.js';
let s=fs.readFileSync(f,'utf8');
s=s.replace('<button class="sk-close">‹ 回工具间</button>','<strong>${T.name}</strong><button class="sk-close">‹ 回工具间</button>').replace('<strong>${T.name}</strong><div>${T.how}</div>','<div class="bench-how">${T.how}</div>').replace('<strong>${br.short}</strong>${toolPrice(fundNow())}','<strong>${br.short}</strong>').replace('<i>${i<count?\'✓\':i+1}</i>','<i>${i<count?\'✓\':\'\'}</i>').replace('n?"已改装 "+n+"/3":"未改装"}</small>','n?"已改装":"未改装"}</small><span class="grade" aria-label="${n}级">${b.levels.map((_,j)=>j<n?"<b></b>":"<i></i>").join("")}</span>');
fs.writeFileSync(f,s);
const css='ui/art.css';s=fs.readFileSync(css,'utf8').split('\n').filter(l=>!/^((\.bench |\.bench-rack|\.bench\{|\.felt|\.repair|\.demoHome \.sk-veil|#overlay \.bench |\.bench-pay|\.bench-top))/.test(l)).join('\n');
fs.writeFileSync(css,s)
