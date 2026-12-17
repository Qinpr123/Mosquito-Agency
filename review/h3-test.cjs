const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.setDefaultTimeout(4500);p.on('pageerror',e=>console.log(e.message));
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro',{timeout:60000});
await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(450);
const pic=async k=>{await p.waitForTimeout(300);await p.screenshot({path:'review/'+k+'.png'})};
await p.click('.roof-book');await p.click('[data-client=bedroom]');await pic('nights');await p.click('.roof-back');
await p.evaluate(()=>window.gameSave.setItem('mosq.coins','366'));await p.click('.roof-tools');for(const exit of ['escape','blank','button']){
 await p.click('.ws-btn.hand');assert(!await p.locator('.roof-back').isVisible());
 if(exit==='escape')await p.keyboard.press('Escape');
 if(exit==='blank')await p.mouse.click(850,350);
 if(exit==='button')await p.click('.sk-close');
 await p.waitForSelector('.ws-btn.hand');assert(await p.locator('.roof-back').isVisible());
}
await p.click('.roof-back');await p.waitForSelector('.demoHome.outside');await p.click('.roof-tools');
for(const k of ['hand','hook','gun','beat']){
if(k==='hand')await pic('palm-box');await p.click('.ws-btn.'+k);await pic('work-'+k);
for(let i=0;i<4;i++){await p.click('.branch[data-index="'+i+'"]');assert.equal(await p.locator('.repair li').count(),3)}
if(k==='hand'){for(let j=0;j<4;j++){await p.locator('.branch').nth(j).click();await p.click('.sk-node.next')}await pic('palm-up');console.log(await p.locator('.demo-hand').getAttribute('style'))}await p.click('.sk-close')}
await p.click('.ws-btn.hook');await p.click('.sk-node.next');await p.click('.sk-node.next');console.log(await p.evaluate(()=>window.gameSave.getItem('mosq.coins')));await pic('work-up');for(const [sel,target] of [['.roof-tools','.ws-btn.hand'],['.roof-book','.dh-client'],['.estate-open','.estate-pay']]){
 await p.click(sel);await p.waitForSelector(target);console.log(sel,'ok');
 if(sel!=='.estate-open'){if(sel!=='.roof-tools')await p.click('.roof-tools');await p.click('.ws-btn.hand')}
}
}finally{await b.close()}})()
