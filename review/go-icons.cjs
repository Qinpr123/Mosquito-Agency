const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(e.message));p.setDefaultTimeout(12000);
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
const ready=async()=>{await p.evaluate(()=>window.__bootReady);await p.waitForSelector('.mode-bar');await p.waitForTimeout(450)};
await ready();await p.screenshot({path:'review/modes.png'});
await p.evaluate(()=>{window.gameSave.setItem('mosq.coins','66');const click=s=>document.querySelector(s).click();
for(const {no,defaultTool} of window.__ALL_LEVELS){const j=document.querySelector('.mode-bar select');j.value=no;j.dispatchEvent(new Event('change'));click('[data-tab=goals]');click('[data-tab=route]');if(document.querySelector('.job-tool img').src!==document.querySelector('.dh-brief-go i img:last-child').src||document.querySelector('.dh-brief-go i').dataset.tool!==defaultTool)throw Error('icon '+no);click('.dh-brief-go');if(window.__currentLevel!==no||window.__currentTool!==defaultTool||window.__homeShowing)throw Error('level '+no);click('header b')}}); console.log('16 direct entries passed');
await ready();await p.selectOption('.mode-bar select','7');await p.click('[data-tab=route]');await p.waitForTimeout(600);await p.screenshot({path:'review/go-hook.png'});
}finally{await b.close()}})()
