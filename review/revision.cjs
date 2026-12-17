const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.setDefaultTimeout(4000);p.on('pageerror',e=>console.log(e.message));
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro',{timeout:60000});await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(500);
const pic=async k=>{await p.waitForTimeout(330);await p.screenshot({path:'review/rev-'+k+'.png'})},c=s=>p.click(s);
await pic('home');await c('.roof-book');
for(const {id,nights} of await p.evaluate(()=>window.__COMMISSIONS.map(({id,nights})=>({id,nights})))){
 await c('[data-client="'+id+'"]');assert.equal(await p.locator('.night-print').count(),nights.length);assert(await p.locator('.night-print').evaluateAll(a=>a.every(i=>i.naturalWidth>0)));if(id==='bedroom')await pic('book');await c('.dh-cback')}
await c('.roof-tools');await pic('tools');await c('.ws-btn.hand');await pic('hand');await c('.sk-close');await c('.estate-open');await pic('estate');await c('[data-part="1"]');await pic('door');assert(await p.locator('.estate-pay').isDisabled());await c('.estate-close');
await p.evaluate(()=>window.gameSave.setItem('mosq.coins','66'));await c('.estate-open');await c('[data-part="1"]');await c('.estate-pay');await pic('paid');
console.log(await p.evaluate(()=>['mosq.coins','mosq.rep','mosq.estate.v1'].map(k=>window.gameSave.getItem(k))))
}finally{await b.close()}})()
