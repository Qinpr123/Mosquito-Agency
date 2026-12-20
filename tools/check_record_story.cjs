const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

(async () => {
  const url = pathToFileURL(path.resolve(__dirname, '..', process.argv[2] || 'index.html')).href + '?skipIntro';
  const browser = await chromium.launch({channel:'chrome', headless:true,
    args:['--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']});
  const errors = [];
  async function office(stages, ids, {fund=170, owned=false, test=false, width=960, height=540}={}) {
    const p = await browser.newPage({viewport:{width,height}});
    p.setDefaultTimeout(12000);
    p.on('pageerror', error => errors.push(error.message.slice(0,180)));
    await p.addInitScript(({stages, ids, fund, owned, test}) => {
      if (localStorage.getItem('mosq.demo3.testAll') !== null) return;
      const chain = [1,2,5,17,20,3,18,7,8,9,21,6,19,10,11,12,13,14,15,16];
      localStorage.setItem('mosq.demo3.testAll',test ? '1':'0');
      localStorage.setItem('mosq.coins',String(fund));
      localStorage.setItem('mosq.demo3.progress',JSON.stringify({_v:3,...Object.fromEntries(chain.slice(0,stages).map(id=>[id,3]))}));
      localStorage.setItem('mosq.demo3.tools',JSON.stringify({owned:['hand','gun','hook',...(owned?['beat']:[])]}));
      localStorage.setItem('mosq.demo3.relics',JSON.stringify(Object.fromEntries(ids.map(s=>[s,true]))));
    },{stages,ids,fund,owned,test});
    await p.goto(url);
    await p.evaluate(()=>window.__bootReady);
    await p.locator('.roof-call').waitFor();
    return p;
  }
  async function check(p, count, owned, unlocked) {
    assert.deepEqual(await p.evaluate(()=>[__relicCount(), __toolOwned('beat'), __levelUnlock(12,{ignoreTest:true}).ok]),
      [count,owned,unlocked]);
  }
  async function aim(p, id) {
    const scoped = await p.evaluate(id => {
      const s=__gunState(), item=s.hidden.find(h=>h.relic===id);
      hand.x=item.x; hand.y=item.y;
      return s.scope;
    },id);
    if (!scoped) await p.locator('#gunAimBtn').click();
    await p.waitForFunction(id=>__gunState().hidden.some(h=>h.relic===id && h.found), id);
  }
  const fund = p => p.evaluate(()=>Number(gameSave.getItem('mosq.coins')));
  const snap = async (p,name) => {
    if (!process.env.RECORD_SHOTS) return;
    await p.waitForTimeout(750);
    await p.screenshot({path:path.join(process.env.RECORD_SHOTS,name+'.jpg'),quality:92});
  };
  async function followRumor(p, scene, tool, name) {
    const panel = p.locator('.record-story[open]');
    const copy = await panel.innerText();
    assert.doesNotMatch(copy,/第\s*\d+\s*关|抽屉深处|全城熄灯|窗台缝|衣柜角|书架暗格|停留片刻|去找碎片|开镜|还差|集齐三块/);
    assert.match(copy, tool);
    assert.ok(copy.includes(scene));
    assert.equal(await panel.locator('[data-visit]').innerText(),'翻开委托簿');
    await snap(p,name);
    await panel.locator('[data-visit]').click();
    await p.locator('.dh-client').first().waitFor();
    assert.equal(await p.locator('.dh-client').count(),4);
    assert.equal(await p.locator('.job-head').count(),0);
  }
  try {
    // 连续接单，一块都没有。模拟过关结果，点游戏实际的“下一单”按钮。
    const chain = await office(0,[],{width:1200,height:675});
    const firstFifteen=[1,2,5,17,20,3,18,7,8,9,21,6,19,10,11];
    await chain.evaluate(()=>__startLevel(1));
    for (const [i,no] of firstFifteen.entries()) {
      assert.equal(await chain.evaluate(()=>__currentLevel),no);
      await chain.evaluate(()=>end(true));
      const checkpoint = [2,11,12,14,15].includes(i+1);
      assert.equal(await chain.locator('.rs-record').count(),checkpoint?1:0,'checkpoint '+(i+1));
      if (checkpoint) {
        assert.match(await chain.locator('#rsHome').innerText(),/唱片碎片 0\/3[\s\S]*回事务所/);
        await snap(chain,'stop'+(i+1));
      }
      if (i<14) await chain.locator('#rsNext').click();
    }
    await chain.locator('#rsHome').click();
    await chain.locator('.record-story[open]').waitFor();
    assert.match(await chain.locator('.record-letter').innerText(),/天台录音棚/);
    await chain.locator('[data-dismiss]').click();
    await chain.locator('.record-link').waitFor();
    await chain.evaluate(()=>{__startLevel(2);end(true)});
    assert.equal(await chain.locator('.rs-record').count(),0);
    await chain.locator('#rsAgain').click();
    await chain.evaluate(()=>{collectFrag({x:415,y:300});end(false)});
    assert.equal(await chain.locator('.rs-record').count(),0);
    await chain.locator('#rsAgain').click();
    await chain.evaluate(()=>{collectFrag({x:415,y:300});end(true)});
    assert.match(await chain.locator('.rs-record').innerText(),/唱片碎片 2\/3/);
    await snap(chain,'picked');
    await chain.close();
    console.log('OK 15 sequential settlements with empty collection, no repeat or loss nag, successful new pickup');
    const p = await office(4,['ring','key'],{width:1280,height:720});
    await p.evaluate(()=>__startLevel(20));
    await p.evaluate(()=>collectFrag({x:520,y:230}));
    await check(p,3,false,true);
    assert.equal(await p.evaluate(()=>__levelUnlock(13).ok),false);
    await p.evaluate(()=>end(true));
    await p.locator('.record-story[open]').waitFor();
    assert.match(await p.locator('.record-hint').innerText(),/天台试音.*已解锁[\s\S]*70/);
    await p.locator('.record-story img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
    await snap(p,'call');
    await p.locator('.record-story [data-visit]').click();
    assert.equal(await p.locator('.job-head strong').innerText(),'天台试音');
    assert.equal(await p.locator('.dh-brief-go').innerText(),'去购买');
    await snap(p,'need');
    await p.locator('.dh-brief-go').click();
    const before = await fund(p);
    assert.match(await p.locator('.sk-node.next').innerText(),/70/);
    await snap(p,'buy');
    await p.locator('.sk-node.next').click();
    assert.equal(await fund(p),before-70);
    await check(p,3,true,true);
    assert.equal(await p.evaluate(()=>__buyTool('beat')),false);
    assert.equal(await fund(p),before-70);
    assert.equal(await p.locator('.dh-brief-go').innerText(),'出发');
    await p.locator('.dh-brief-go').click();
    await p.waitForFunction(()=>window.__beatMode && window.__currentLevel===12);
    await p.evaluate(()=>end(true));
    assert.equal(await p.evaluate(()=>__levelUnlock(13).ok),true);
    assert.equal(await p.evaluate(()=>__levelUnlock(14).ok),false);
    assert.equal(await p.locator('.record-story').count(),0);
    await p.reload();
    await p.locator('.record-link').waitFor();
    await check(p,3,true,true);
    await p.close();
    console.log('OK early collection, purchase once, return to brief, release only next music stage, persist');
    const q = await office(14,['key','lens'],{width:844,height:390});
    await q.evaluate(()=>__startLevel(11));
    await q.evaluate(()=>end(true));
    await check(q,2,false,false);
    assert.equal(await q.locator('#rsNext').count(),0);
    assert.match(await q.locator('.rs-record').innerText(),/唱片碎片 2\/3/);
    assert.doesNotMatch(await q.locator('.res-bottom').innerText(),/暗格|全城熄灯|第12关/);
    assert.doesNotMatch(await q.locator('.res-grid').innerText(),/限时剩余/);
    await snap(q,'missing');
    await q.locator('#rsHome').click();
    await followRumor(q,'对门',/夜视蚊枪/,'neighbor');
    await q.locator('[data-client="livingroom"]').click();
    await q.locator('[data-map-night="6"]').click();
    assert.equal(await q.locator('.job-head strong').innerText(),'全城熄灯');
    assert.doesNotMatch(await q.locator('.job-sheet').innerText(),/书架暗格/);
    await q.locator('.dh-brief-go').click();
    await aim(q,'ring');
    await check(q,3,false,true);
    await q.evaluate(()=>end(false));
    await q.locator('.record-story[open]').waitFor();
    const box = await q.locator('.record-story').boundingBox();
    assert.ok(box.x>=0 && box.y>=0 && box.x+box.width<=844 && box.y+box.height<=390);
    await q.keyboard.press('Escape');
    await q.locator('.record-story').waitFor({state:'hidden'});
    assert.equal(await q.locator('#rsNext').innerText(),'天台试音');
    await q.locator('#rsNext').click();
    assert.equal(await q.locator('.job-head strong').innerText(),'天台试音');
    await q.reload();
    await q.locator('.record-link').click();
    await check(q,3,false,true);
    await snap(q,'replay');
    await q.locator('[data-dismiss]').click();
    await snap(q,'home');
    assert.equal(await q.evaluate(()=>__startLevel(12)),false);
    await q.close();
    console.log('OK missing A after stage 15, revisit 12, scope, save despite loss, unlock, reopen call, cannot fight for free');

    const r = await office(14,['ring'],{fund:70});
    await r.locator('.roof-tools').click();
    await r.locator('.ws-btn.beat').click();
    await r.locator('.sk-node.next').click();
    await check(r,1,true,false);
    assert.equal(await fund(r),0);
    await r.reload();
    await r.locator('.record-link').click();
    await followRumor(r,'老巷',/夜视蚊枪/,'clue');
    await r.locator('[data-client="bedroom"]').click();
    await r.locator('[data-map-night="11"]').click();
    assert.doesNotMatch(await r.locator('.job-sheet').innerText(),/衣柜角|窗台缝/);
    assert.equal(await r.locator('.job-head strong').innerText(),'抽屉深处');
    await r.locator('.dh-brief-go').click();
    await aim(r,'key');
    await check(r,2,true,false);
    await aim(r,'lens');
    await check(r,3,true,true);
    await r.evaluate(()=>end(true));
    await snap(r,'owned');
    assert.doesNotMatch(await r.locator('.record-hint').innerText(),/购入/);
    await r.locator('[data-dismiss]').click();
    await r.locator('#rsAgain').click();
    await aim(r,'key');
    await aim(r,'lens');
    await check(r,3,true,true);
    await r.evaluate(()=>end(true));
    assert.equal(await r.locator('.record-story').count(),0);
    await r.close();
    console.log('OK independent tool purchase, pickup B+C with scope, repeated pickups count for local goals only');

    const s = await office(0,['ring','key','lens'],{fund:69});
    await check(s,3,false,true);
    assert.equal(await s.evaluate(()=>__buyTool('beat')),false);
    assert.equal(await fund(s),69);
    await s.locator('.record-link').click();
    await s.locator('.record-story [data-visit]').click();
    await s.locator('.dh-brief-go').click();
    assert.ok(await s.locator('.sk-node.next').isDisabled());
    assert.match(await s.locator('.bench-pay').innerText(),/还差 1 资金/);
    await s.close();
    const t = await office(0,[],{test:true});
    await check(t,0,false,false);
    assert.equal(await t.evaluate(()=>__levelUnlock(12).ok),true);
    await t.evaluate(()=>__startLevel(12));
    await t.waitForFunction(()=>window.__beatMode);
    await check(t,0,false,false);
    await t.close();
    console.log('OK insufficient funds, separate test-mode loan');
    const v = await office(4,['ring','key','lens'],{owned:true, fund:11});
    await v.locator('.record-link').click();
    await v.locator('.record-story [data-visit]').click();
    assert.equal(await v.locator('.dh-brief-go').innerText(),'出发');
    assert.equal(await fund(v),11);
    await v.close();
    console.log('OK pre-existing ownership preserved without a second charge');
    for (const [stages,scene,tool,name] of [[0,'老巷',/手拍/,'hand'],[3,'对门',/手拍/,'living'],[5,'老巷',/捕蚊钩/,'hook'],[6,'对门',/捕蚊钩/,'shelf'],[8,'河湾',/手拍/,'river'],[10,'河边',/捕蚊钩/,'fishing']]) {
      const a=await office(stages,['ring']);
      await a.locator('.news-slip').click();
      assert.doesNotMatch(await a.locator('.record-press').innerText(),/第\d+关|衣柜角|暗格|窗台缝/);
      await a.locator('.night-paper .dh-brief-back').click();
      await a.locator('.record-link').click();
      await followRumor(a,scene,tool,name);
      await a.close();
    }
    console.log('OK story leads across available scenes and tools, player chooses the night');
    assert.deepEqual(errors,[]);
  } finally {
    if (errors.length) console.error(errors);
    await browser.close();
  }
})().catch(error=>{ console.error(String(error.stack||error).slice(0,1150)); process.exitCode=1; });
