const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--disable-gpu']});try{
const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(e.message));
await p.goto(require('url').pathToFileURL(__dirname+'/panels.html').href+'?skipIntro');
for(let mode of ['test','normal']){
await p.waitForSelector('.night-art');
if(await p.evaluate(()=>window.__getTestAll())!==(mode==='test'))await Promise.all([p.waitForNavigation(),p.click('[data-mode='+mode+']')]);
await p.waitForSelector('.night-art');
console.log(mode,await p.evaluate(()=>{
const q=s=>document.querySelector(s),chain=window.__ORDER_CHAIN;
for(let i=0;i<16;i++){
const no=chain[i],start=Math.min(11,Math.max(i-2,0)),btn=q('[data-night][aria-pressed=true]');
if([...document.querySelectorAll('[data-night]')].map(x=>+x.dataset.night).join()!=chain.slice(start,start+5).join()||+btn.dataset.night!==no||!q('.night-title').textContent.includes(window.__commissionOf(no).client.split(' · ')[0])||!q('.night-art').style.backgroundImage.includes(btn.style.getPropertyValue('--scene').slice(6,-3))||!!btn.querySelector('svg')!==(!window.__getTestAll()&&i>0))throw Error('card '+i);
q('.night-next').click()}
if(!q('.night-next').disabled)throw Error('end');
for(let i=15;i>0;i--)q('.night-prev').click();if(!q('.night-prev').disabled)throw Error('start');
q('[data-night="5"]').click();return q('.night-title').textContent}));
await p.waitForTimeout(550);await p.screenshot({path:'review/cards-'+mode+'.png'});
if(mode==='test'){await p.click('.roof-call');await p.click('[data-tab=goals]');await p.click('[data-tab=route]');await p.click('.dh-brief-go');console.log('entered',await p.evaluate(()=>window.__currentLevel));await p.click('header b')}
}
}finally{await b.close()}})()
