const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(550);
const click=s=>p.locator(s).evaluate(e=>e.click());
const snap=async key=>{await p.waitForTimeout(300);await p.screenshot({path:'review/'+key+'.png',clip:{x:500,y:0,width:460,height:540}})};
for(let t=0;t<=4;t++){
await p.evaluate(t=>{localStorage.setItem('mosq.estate.v1',JSON.stringify(Array(5).fill(t)));localStorage.setItem('mosq.coins',t?'999':'66')},t);
await p.evaluate(()=>document.querySelector('.dw-pill em').textContent=localStorage.getItem('mosq.coins'));await click('.estate-open');await snap(t?'tier'+t:'rack');
assert(await p.locator('[data-part]>img').evaluateAll(a=>a.length===5&&a.every(e=>e.naturalWidth>0)));
if(t===4)assert.equal(await p.locator('[data-part]:disabled').count(),5);
else {await click('[data-part="2"]');assert.equal(await p.locator('.estate-pay').isDisabled(),false);
if(!t){
 await snap('funds66');await click('.estate-pay');
 assert.equal(await p.evaluate(()=>localStorage.getItem('mosq.coins')),'38');
 await click('[data-part="0"]');await click('.estate-pay');
 assert.equal(await p.evaluate(()=>localStorage.getItem('mosq.coins')),'14');
 await click('[data-part="1"]');assert(await p.locator('.estate-pay').isDisabled());
 await snap('funds14');assert.equal(await p.evaluate(()=>localStorage.getItem('mosq.estate.v1')),'[1,0,1,0,0]');
}else{await click('.estate-pay');assert(await p.locator('[data-part="2"]').isDisabled())}}
await click('.estate-close'); console.log('stage',t,'ok')}
}finally{await b.close()}})()
