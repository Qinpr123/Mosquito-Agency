const fs=require('fs'),base='assets/art/ui/home/';
const svg=(s)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke="#3e291f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+s+'</svg>';
const tools={
hook:'<g transform="rotate(40 50 50)"><path d="M45 37h10v48H45z" fill="#e4eaea"/><path d="M50 43Q11 32 21 10Q22 30 50 32Q78 30 79 10Q89 32 50 43" fill="#ffd780"/><circle cx="50" cy="38" r="8" fill="#ffdf96"/><rect x="41" y="65" width="18" height="28" rx="6" fill="#bb6440"/><path stroke="#fbc979" d="M45 73h10m-10 7h10"/></g>',
gun:'<g transform="rotate(-21 50 50)"><path fill="#c27b48" d="M23 47h21l-9 34H17z"/><rect x="11" y="34" width="69" height="23" rx="8" fill="#598587"/><rect x="65" y="30" width="22" height="31" rx="8" fill="#f3c277"/><ellipse cx="85" cy="45" rx="8" ry="14" fill="#354947"/><ellipse cx="86" cy="44" rx="4" ry="9" fill="#8df3c3" stroke="none"/><rect x="26" y="19" width="33" height="15" rx="7" fill="#425b64"/><rect x="49" y="16" width="13" height="20" rx="4" fill="#efb96e"/><path stroke="#c6e4da" d="M20 41h16m7 0h6"/></g>',
beat:'<rect x="10" y="13" width="80" height="76" rx="13" fill="#593724"/><rect x="13" y="15" width="74" height="69" rx="10" fill="#955635" stroke="#efb768"/><path d="M21 23h56M23 76h51" stroke="#c07e45"/><circle cx="50" cy="50" r="27" fill="#312022" stroke="#ffcf77" stroke-width="4"/><circle cx="50" cy="50" r="19" fill="#563527" stroke="#a37849"/><circle cx="50" cy="50" r="12" fill="#251d1a" stroke="#ab7444"/><circle cx="50" cy="50" r="6" fill="#f9bd61"/><path stroke="#ffe7a4" d="M20 22h1m58 0h1M20 77h1m58 0h1"/>'
};
for(const [k,v]of Object.entries(tools))fs.writeFileSync(base+'kit-'+k+'.svg',svg(v));
const f='gameplay/gameplay-levels.js';let s=fs.readFileSync(f,'utf8');
function sub(a,b,t){let i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)throw Error(a);s=s.slice(0,i)+t+s.slice(j)}
for(const k of Object.keys(tools)){let c='  const '+k.toUpperCase()+'_ICON = ';sub(c,'\n',c+"'<img alt=\"\" src=\"assets/art/ui/home/kit-"+k+".svg\">';");s=s.replace('home/tool-'+k+'.webp','home/kit-'+k+'.svg')}
sub('  function badge(key)', '  let branchIndex', '  function badge(key){return TOOLS[key].icon;}\n');
s=s.replace('  function nightRowHtml(lv) {','  const nightArt=[null,\n'+Array.from({length:16},(_,i)=>"    'assets/art/ui/home/night-"+(i+1)+".webp'").join(',\n')+'\n  ];\n  function nightRowHtml(lv) {');
sub('    return `<button class="dh-oc ', '  // Indexed by internal',`    const state=p.clears?'已完成':u.ok?'已解锁':'未解锁';
    return \`<button class="dh-oc \${p.clears?'done':u.ok?'ready':'locked'}" data-lv="\${lv.no}">
      <img class="night-print" alt="" src="\${nightArt[lv.no]}"><i><em>\${jobNumber(lv.no)}</em>第 \${lv.night} 夜</i><b>\${lv.title}</b>
      <small aria-label="\${state}">\${p.clears?starsHtml(p.stars):'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="'+(u.ok?'M13 11V6a4 4 0 0 1 8 0v1':'M7 11V7a5 5 0 0 1 10 0v4')+'"/><rect x="4" y="11" width="15" height="11" rx="3"/><path d="M11.5 15v4"/></svg>'}</small></button>\`;
  }
`);
sub('        const thumb = client.id', '        return `<button data-night','');
s=s.replace('${IMG[item.bgKey]||IMG[client.bgKey]});${thumb}','${nightArt[no]})').replace('${IMG[item.bgKey]||IMG[commissionOf(n).bgKey]}','${nightArt[n]}');
s=s.replace('class="sk-close">‹ 回工具间','class="sk-close">↶ 返回工具间');
sub('  const partArt =','  function palmPreview',`  // Pictograms: motion, spread, protection, impact; swivel, reel, cluster, reach;
  // aim, night sight, crosshair, quiet; beat window, rest, hold, sound income.
  const skillMarks={
    hand:['M3 7h8M2 12h7M4 17h7M12 5l7 7-7 7M17 5l6 7-6 7','M5 19L2 8Q12 0 22 8L19 19Q12 14 5 19Z M12 18v-7M9 14l3-3 3 3','M12 2L3 6v6q1 7 9 10 8-3 9-10V6Z M8 12l3 3 5-6','M9 6Q2 12 9 18M15 6q7 6 0 12M6 3Q-2 12 6 21M18 3q8 9 0 18M12 11v2'],
    hook:['M3 12a9 9 0 1 1 9 9M3 6v6h6M12 8v6q4 5 5 0','M2 6h20M2 18h20M6 6v12M18 6v12M7 10h10M7 14h10M10 3h4','M12 2v12q-2 7-7 1l-2-4m18 0-2 4q-5 6-7-1M5 5h1m12 0h1','M2 8V4h5M17 4h5v4M2 16v4h5M17 20h5v-4M12 5v8q-5 8-6 0'],
    gun:['M2 6h9M2 12h6M3 18h8M21 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M16 3v5M16 16v5','M2 12Q12-2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0','M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v7M12 16v7M1 12h7M16 12h7M12 12h.1','M3 9h4l6-5v16l-6-5H3ZM16 9l6 6M22 9l-6 6'],
    beat:['M2 12h4l3-9 5 18 4-9h4','M14 3Q3 15 21 16A10 10 0 1 1 14 3ZM17 4v5M15 6h5','M12 2a10 10 0 1 1-9 6M12 7v6l4 3M2 3l1 5 5-1','M8 16V5l12-3v10M8 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M14 19h8M18 16v6']
  };
`);
s=s.replace('<img alt="" src="${partArt[key][i]}">','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${skillMarks[key][i]}"/></svg>');
fs.writeFileSync(f,s)
