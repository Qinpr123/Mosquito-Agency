// Run against a local demo with Playwright Chromium. Each run gets an isolated save.
const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const path = require('path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true,args:[
    '--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required'
  ]});
  try {
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const proto=HTMLMediaElement.prototype;
      const cursor=Object.getOwnPropertyDescriptor(proto,'currentTime');
      window.jumps=0;
      Object.defineProperty(proto,'currentTime',{...cursor,set(value){
        if (this.duration>30 && this.currentTime>0) window.jumps++;
        cursor.set.call(this,value);
      }});
      // Delay only the game's rendering loop. Let audio play at normal speed.
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>raf(time=>{
        if (window.slow && fn.name==='loop') setTimeout(()=>fn(performance.now()),52);
        else fn(time);
      });
    });
    const file=process.argv[2] || 'dist/灭蚊事务所-V2-美术整合.html';
    await page.goto(pathToFileURL(path.resolve(file)).href+'?skipIntro&test');
    await page.evaluate(()=>window.__bootReady);
    await page.waitForTimeout(700);
    await page.mouse.click(310,280);
    const read=()=>page.evaluate(()=>{
      const s=__beatState();
      return {t:s.songT,media:s.audio.t,delta:s.audio.t+s.audioOffset-s.songT,
        paused:s.audio.paused,jumps:window.jumps,err:s.audio.err,hits:s.hits};
    });
    for (const id of [12,13,14,15,16]){
      await page.evaluate(id=>{window.jumps=0;window.__startLevel(id)},id);
      await page.waitForFunction(()=>{const s=__beatState();return s.audio.started&&s.audio.t>.1&&s.audio.ready>=2&&!s.audio.paused},null,{timeout:9000});
      await page.waitForTimeout(300);
      const before=await read();
      assert.ok(before.media>0 && !before.paused);
      await page.evaluate(()=>{window.slow=true});
      await page.waitForTimeout(3400);
      const after=await read();
      assert.ok(after.media-before.media>3.15 && after.t-before.t>3.15,'音乐或谱面没有正常推进');
      assert.ok(Math.abs(after.delta)<.19,'低帧率下谱面偏离音乐');
      await page.evaluate(()=>{window.slow=false});
      await page.click('#setBtn');
      await page.waitForFunction(()=>__beatState().audio.paused);
      const frozen=await read();
      await page.waitForTimeout(300);
      assert.equal((await read()).media,frozen.media);
      await page.click('#mClose');
      await page.waitForTimeout(510);
      const resumed=await read();
      assert.ok(!resumed.paused && resumed.media-frozen.media>.2 && Math.abs(resumed.delta)<.15);
      assert.equal(resumed.jumps,0,'播放器发生意外跳转');
      assert.equal(resumed.err,0);
      console.log(id,'audio',(after.media-before.media).toFixed(3),'chart',(after.t-before.t).toFixed(3),'seeks',resumed.jumps,'resume OK');
      await page.click('header b');
      await page.waitForTimeout(170);
      assert.ok((await read()).paused);
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
