const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(e.message));p.setDefaultTimeout(9000);
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro',{timeout:60000});await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(400);
await p.selectOption('.mode-bar select','1');
for(const name of ['info','goals','route']){
await p.waitForTimeout(1300);await p.screenshot({path:'review/'+name+'.png'});
await p.click(name==='route'?'.dh-brief-go':'.brief-next')}
console.log(await p.evaluate(()=>window.__currentLevel))
}finally{await b.close()}})()
