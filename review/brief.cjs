const fs=require('fs'),sharp=require('sharp');
const path='gameplay/gameplay-levels.js';
let s=fs.readFileSync(path,'utf8');
function splice(a,b,v){const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)throw Error(a);s=s.slice(0,i)+v+s.slice(j)}
splice('        bubble.textContent=line;', '      }\n      speak();',`        const chars=Array.from(line);
        bubble.setAttribute('aria-label',line);
        bubble.replaceChildren(...chars.map(ch=>{
          const el=document.createElement('b');
          el.textContent=ch;
          el.style.visibility='hidden';
          return el;
        }));
        // Measure the final wrapped lines once so the bubble stays still as text appears.
        bubble.style.width='';
        const range=document.createRange();
        range.selectNodeContents(bubble);
        const rows=new Map();
        for(const r of range.getClientRects()){
          const y=Math.round(r.top);
          const bounds=rows.get(y)||[r.left,r.right];
          rows.set(y,[Math.min(bounds[0],r.left),Math.max(bounds[1],r.right)]);
        }
        const scale=bubble.getBoundingClientRect().width/bubble.offsetWidth;
        const width=Math.max(...Array.from(rows.values(),([l,r])=>r-l));
        if(scale && width)bubble.style.width=Math.ceil(width/scale+34)+'px';
        const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let n=0;
        function type(){
          if(!bubble.isConnected)return;
          do {bubble.children[n++].style.visibility='visible';} while(reduced && n<chars.length);
          if(n<chars.length)hintTimer=setTimeout(type,72);
          else hintTimer=setTimeout(()=>{
            hintIndex=(hintIndex+1)%lines.length;
            speak();
          },Math.max(1600,chars.length*125));
        }
        type();
`);
const names=['moon','bug','sleep','patch','bite','warn','bell','music'];
splice('    const bug=','    function display(no',`    const stamps = {
${names.map(n=>"      "+n+": 'assets/art/ui/book/"+n+"-stamp.webp',").join('\n')}
      lens:'assets/art/ui/book/lens.png'
    };
    const stamp=k=>'<img class="stamp" alt="" src="'+stamps[k]+'">';
    function goalArt(label){
      return stamp(/被咬|叮咬/.test(label)?'bite':/误伤|赔偿|易碎/.test(label)?'patch':
        /睡眠/.test(label)?'sleep':/守夜/.test(label)?'moon':/噪音|铃声/.test(label)?'bell':
        /拍|连击|节奏/.test(label)?'music':/旧物|收集/.test(label)?'lens':
        /击杀|蚊/.test(label)?'bug':'warn');
    }
`);
s=s.replace("i?icon('safe'):badge(lv.defaultTool)","i?stamp('warn'):badge(lv.defaultTool)");
splice('        <button class="dh-brief-go seal"', '      </div>`;','        ${view==="route"?`<button class="dh-brief-go seal" ${u.ok?"":"disabled"}><i aria-hidden="true">${stamp("bug")}${HAND_ICON}</i>${!u.ok?"未解锁":p.clears?"再守一夜":"出发"}</button>`:`<button class="brief-next seal" aria-label="${view==="info"?"查看目标":"查看详情"}"><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M4 12h30M24 3l10 9-10 9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`}</div>\n        ${u.ok?"":\'<div class="job-lock" tabindex="0">\'+u.reqText+\'</div>\'}\n        </div>\n        <div class="book-rings" aria-hidden="true"><i></i><i></i><i></i><i></i></div>\n');
s=s.replace("      veil.querySelector('.dh-brief-go').onclick", "      const nextPage=veil.querySelector('.brief-next');\n      if(nextPage)nextPage.onclick=()=>flip(no,view==='info'?'goals':'route');\n      else veil.querySelector('.dh-brief-go').onclick");
s=s.replace("b.onclick=()=>flip(lv.no,b.dataset.tab)","b.onclick=()=>{if(view!==b.dataset.tab)display(lv.no,b.dataset.tab)}");
s=s.replace("const previous=veil.querySelector('.book-leaf:not([inert])');","const previous=veil.querySelector('.book-leaf:not([inert])');").replace("previous.setAttribute('inert','');","previous.querySelectorAll('button').forEach(b=>b.disabled=true);\n        previous.setAttribute('inert','');");
fs.writeFileSync(path,s);
for(const f of ['tools/smoke.html','review/modes.cjs']){
const str=fs.readFileSync(f,'utf8');fs.writeFileSync(f,str.replace("click('.dh-brief-go');","click('[data-tab=goals]');click('[data-tab=route]');click('.dh-brief-go');"))}
(async()=>{for(let i=0;i<8;i++){
const raw=await sharp('assets/sources/ark/brief-icons.png').extract({left:i%3*682,top:Math.floor(i/3)*682,width:682,height:682}).png().toBuffer();
await sharp(raw).trim({threshold:20}).resize(120,120,{fit:'inside'}).webp({quality:94}).toFile('assets/art/ui/book/'+names[i]+'-stamp.webp')}})()
