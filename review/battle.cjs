const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(e.message));
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro',{timeout:60000});
await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(500);
await p.evaluate(()=>{const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;window.seen={};proto.drawImage=function(img,...args){if(img instanceof Image && img.src.startsWith('data:image/webp') && (img.width===360||img.height===360)){const key=[img.width,img.height,args[0],args[1]].join(',');seen[key]=(seen[key]||0)+1}return draw.call(this,img,...args)}});
for(const no of [3,12,16]){
await p.evaluate(no=>{const j=document.querySelector('.mode-bar select');j.value=no;j.dispatchEvent(new Event('change'));document.querySelector('[data-tab=route]').click();document.querySelector('.dh-brief-go').click()},no);
await p.waitForTimeout(2200);if(no===3){await p.keyboard.press('Space');await p.waitForTimeout(220)}
await p.screenshot({path:'review/battle'+no+'.png'});console.log(no,await p.evaluate(()=>Object.entries(seen).filter(([k])=>k.includes('-262')||k.includes('-29,-33'))));await p.evaluate(()=>{document.querySelector('header b').click();window.seen={}})}
}finally{await b.close()}})()
