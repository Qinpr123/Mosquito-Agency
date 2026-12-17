const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu']});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(e.message));
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
for(let mode of ['test','normal']){
await p.waitForSelector('.night-art');
if(await p.evaluate(()=>window.__getTestAll())!==(mode==='test'))await Promise.all([p.waitForNavigation(),p.click('[data-mode='+mode+']')]);
await p.waitForSelector('.night-art');
for(let i=1;i<=16;i++){if(i===7||i===12){await p.waitForTimeout(450);console.log(await p.locator('.night-title').innerText());await p.locator('.night-card').screenshot({path:'review/client'+i+'.png'})}await p.evaluate(()=>document.querySelector('.night-next').click())}break}
}finally{await b.close()}})()
