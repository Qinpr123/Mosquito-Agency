const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(e.message));p.setDefaultTimeout(12000);
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
const ready=async()=>{await p.evaluate(()=>window.__bootReady);await p.waitForSelector('.mode-bar');await p.waitForTimeout(450)};
await ready();
const check=async s=>{await p.waitForTimeout(350);assert.equal(await p.locator('.office-cat:visible').count(),1);console.log(s,await p.locator('.office-cat:visible span').textContent())};
await p.click('.roof-book');await check('book');await p.screenshot({path:'review/agent-book.png'});
for(const id of ['bedroom','livingroom','river','music']){
await p.click('[data-client='+id+']');await check(id);for(let tab of ['goals','route']){await p.click('[data-tab='+tab+']');await check(tab)}
if(id==='music'){await p.click('[data-route="13"]');await check('changed');await p.screenshot({path:'review/agent-route.png'})}
await p.click('.dh-brief-back');await check('back')}
await p.click('.roof-back');await p.click('.roof-call');await check('home')
}finally{await b.close()}})()
