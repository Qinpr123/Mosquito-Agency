const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(e.message));p.setDefaultTimeout(12000);
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
const ready=async()=>{await p.evaluate(()=>window.__bootReady);await p.waitForSelector('.mode-bar');await p.waitForTimeout(450)};
await ready();await p.screenshot({path:'review/modes.png'});
await p.evaluate(()=>{window.gameSave.setItem('mosq.coins','66');const click=s=>document.querySelector(s).click();
for(const {no,defaultTool} of window.__ALL_LEVELS){const j=document.querySelector('.mode-bar select');j.value=no;j.dispatchEvent(new Event('change'));click('[data-tab=goals]');click('[data-tab=route]');click('.dh-brief-go');if(window.__currentLevel!==no||window.__currentTool!==defaultTool||window.__homeShowing)throw Error('level '+no);click('header b')}}); console.log('16 direct entries passed');
for(const mode of ['normal','test']){
await Promise.all([p.waitForNavigation(),p.click('[data-mode='+mode+']')]);await ready();
const state=await p.evaluate(()=>[window.__getTestAll(),window.gameSave.getItem('mosq.coins'),window.__visibleOrders().length]);
console.log(mode,state);assert.equal(state[0],mode==='test');assert.equal(state[1],mode==='test'?'66':null);if(mode==='normal'){assert(state[2]<16);await p.evaluate(()=>window.gameSave.setItem('mosq.coins','13'))}}
}finally{await b.close()}})()
