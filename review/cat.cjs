const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.setDefaultTimeout(8000);
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro',{timeout:60000});
await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(550);
for(let i=1;i<=16;i++){
await p.selectOption('.mode-bar select',String(i));const line=p.locator('.agent-line');let first=await line.textContent();
if(i===1){await p.waitForTimeout(400);await p.screenshot({path:'review/cat.png'});await p.waitForFunction(s=>document.querySelector('.agent-line').textContent!==s,first);console.log(first,await line.textContent())}
const over=await p.locator('.job-scroll').evaluate(e=>e.scrollHeight-e.clientHeight);if(over)console.log(i,over);
await p.locator('.dh-brief-back').evaluate(e=>e.click());assert.equal(await line.count(),0)}
console.log('16 ok')
}finally{await b.close()}})()
