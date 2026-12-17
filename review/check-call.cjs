const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu']});try{
const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');await p.waitForSelector('.night-art');
for(const n of [0,2,6,11]){
if(n){await p.evaluate(n=>gameSave.setItem('mosq.demo3.progress',JSON.stringify({_v:3,...Object.fromEntries(__ORDER_CHAIN.slice(0,n).map(i=>[i,3]))})),n);await p.reload();await p.waitForSelector('.night-art')}
console.log(await p.evaluate(()=>{let a=[...document.querySelectorAll('[data-night]')];for(const el of a){document.querySelectorAll("[data-night]")[a.indexOf(el)].click();let img=document.querySelector('[aria-pressed=true][data-night]').style.getPropertyValue('--scene');if(!document.querySelector('.night-art').style.backgroundImage.includes(img.slice(6,-3)))throw Error('image mismatch')}return a.map(i=>i.dataset.night)}));
if(!n){await p.click('[data-night="3"]');await p.waitForTimeout(480);await p.screenshot({path:'review/call-fixed.png'})}
}
}finally{await b.close()}})()
