const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(500);
await Promise.all([p.waitForNavigation(),p.click('[data-mode=normal]')]);await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(500);
for(const s of ['book','tools']){await p.click('.roof-'+s);await p.waitForTimeout(450);await p.screenshot({path:'review/nav-'+s+'.png'});await p.click('.roof-back');await p.waitForSelector('.demoHome.outside')}
}finally{await b.close()}})()
