const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files','--disable-gpu'],headless:true});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.setDefaultTimeout(60000);
for(const [key,sel] of Object.entries({album:'.roof-book',case:'.roof-tools',rack:'.estate-open'})){
console.log(key);await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
await p.evaluate(()=>window.__bootReady);await p.waitForTimeout(500);await p.locator(sel).evaluate(e=>e.click());await p.waitForTimeout(500);
await p.screenshot({path:'review/'+key+'.png',clip:{x:500,y:0,width:460,height:540}})}
} finally{await b.close()}})()
