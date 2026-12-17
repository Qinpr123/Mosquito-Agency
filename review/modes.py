from pathlib import Path
def edit(f,old,new):
 p=Path(f);s=p.read_text('utf8');assert old in s,old;p.write_text(s.replace(old,new),'utf8')
edit('index.html','<script src="core/font-cn','<script src="core/game-save.js"></script>\n<script src="core/font-cn')
f='gameplay/gameplay-levels.js'
for file in [f,'ui/estate.js','gameplay/gameplay-result.js']:
 edit(file,'localStorage.','window.gameSave.')
p=Path(f);s=p.read_text('utf8')
a=s.index('  const TEST_KEY');b=s.index('\n',s.index('catch (e) { testAll = true;',a))
s=s[:a]+'  const testAll = window.gameSave.test;'+s[b:]
a=s.index('  function setTestAll');b=s.index('\n  }',a)
s=s[:a]+'  function setTestAll(v) {\n    window.gameSave.switchMode(!!v);'+s[b:]
s=s.replace('!levelUnlock(no,{ignoreTest:true}).ok','!levelUnlock(no).ok')
a=s.index("      : '<strong>委托簿</strong>");b=s.index('      <div class="dh-wallet">',a)
s=s[:a]+'''      : '<strong>委托簿</strong><span>'+(testAll?'全关开放':'按进度解锁')+'</span>';
    overlay.innerHTML = `<div class="demoHome ${testAll?'test-all':''}">
      <div class="mode-bar" role="group" aria-label="游戏模式，存档独立">
        <button data-mode="normal" aria-pressed="${!testAll}">正常体验</button>
        <button data-mode="test" aria-pressed="${testAll}">测试全开</button>
        ${testAll?`<select aria-label="全关卡直达"><option value="">16 关直达</option>${ORDER_CHAIN.map((no,i)=>`<option value="${no}">${i+1} · ${commissionOf(no).name} · ${levelOf(no).title}</option>`).join('')}</select>`:''}
      </div>
'''+s[b:]
a=s.index('    const testBtn =');b=s.index('    const backBtn',a)
s=s[:a]+'''    root.querySelectorAll('[data-mode]').forEach(btn=>{
      btn.onclick=()=>setTestAll(btn.dataset.mode==='test');
    });
    const jump=root.querySelector('.mode-bar select');
    if(jump) jump.onchange=()=>{
      const no=Number(jump.value);
      jump.value='';
      if(testAll && ORDER_CHAIN.includes(no)) openBrief(no);
    };
'''+s[b:]
p.write_text(s,'utf8')
