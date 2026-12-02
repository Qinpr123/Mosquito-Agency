// Iteration 01：精准摇杆 + 分波次按关卡设计（第 1 章 5 波难度曲线 + 波间商店）
const CFG={speed:CONFIG.joystick.speed,deadzone:CONFIG.joystick.deadzone,curve:CONFIG.joystick.curve,biteSeconds:CONFIG.biteSeconds,biteDamage:CONFIG.bitePerSec,escapeDelay:CONFIG.mosquito.escapeDelay,escapeSeconds:CONFIG.mosquito.escapeSeconds,escapeSpeed:CONFIG.mosquito.escapeSpeed,alertSeconds:CONFIG.mosquito.alertSeconds,senseRadius:CONFIG.mosquito.senseRadius,evadeDistance:CONFIG.mosquito.evadeDistance,houseSpeed:CONFIG.mosquito.houseSpeed,flowerSpeed:CONFIG.mosquito.flowerSpeed,evadeSpeed:CONFIG.mosquito.evadeSpeed};
let spawned=0;
const motion=()=>{let a=(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0)+joy.x,b=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0)+joy.y,n=Math.max(1,Math.hypot(a,b));return {x:a/n,y:b/n}};
let stickOX=null,stickOY=null;
move=function(e){const b=stick.getBoundingClientRect();const R=Math.max(16,b.width*(e.pointerType==='mouse'?0.19:0.265)),cx=b.left+b.width/2,cy=b.top+b.height/2;if(stickOX===null){stickOX=e.clientX;stickOY=e.clientY}const ox=stickOX-cx,oy=stickOY-cy,a=(e.clientX-stickOX)/R,d=(e.clientY-stickOY)/R,len=Math.hypot(a,d),m=Math.min(1,len);let strength=m<=CFG.deadzone?0:Math.pow((m-CFG.deadzone)/(1-CFG.deadzone),CFG.curve);joy={x:len?a/len*strength:0,y:len?d/len*strength:0};$('#knob').style.transform=`translate(${ox+(len?a/len*m*R:0)}px,${oy+(len?d/len*m*R:0)}px)`};
function stickRelease(e){if(pid!==e.pointerId)return;pid=null;stickOX=null;stickOY=null;joy={x:0,y:0};$('#knob').style.transform=''}
stick.onpointerdown=e=>{if(pid!==null)return;pid=e.pointerId;stickOX=e.clientX;stickOY=e.clientY;try{stick.setPointerCapture(pid)}catch(err){}move(e)};
stick.onpointermove=e=>{if(pid===e.pointerId)move(e)};
stick.onpointerup=stickRelease;stick.onpointercancel=stickRelease;

let prevHandX=null,prevHandY=null,toolMoving=false,handSpeed=0;
let turnoverDone=false,turnoverPlaying=false,videoEl=null;
// 波次状态机
let wi=0, waveSpawned=0, intermission=false, saidWaveTag=false;

// 第 1 章：5 波难度曲线。type 0 家蚊 1 花蚊 2 装甲蚊 3 炸弹蚊 4 分裂蚊
const WAVE_PLAN=[
  {n:9,  mix:[[0,1]], interval:2.25, biteR:6, tag:'零散的家蚊，先熟悉拍击'},
  {n:11, mix:[[0,0.5],[1,0.5]], interval:1.85, biteR:7, tag:'花蚊加入：更快、S型走位、反应更快'},
  {n:10, mix:[[2,0.6],[0,0.4]], interval:2.05, biteR:6, tag:'装甲蚊登场：血厚、笨拙、被击中会闪白'},
  {n:13, mix:[[1,0.3],[2,0.3],[0,0.25],[3,0.15]], interval:1.55, biteR:12, tag:'炸弹蚊初次出现：别在客户旁边点爆'},
  {n:12, mix:[[3,0.3],[1,0.3],[2,0.25],[0,0.15]], interval:1.65, biteR:16, tag:'蚊群混杂，炸弹蚊更多；稳住最后一波'},
];
const PLAN_TOTAL=WAVE_PLAN.reduce((a,w)=>a+w.n,0);
function planOf(){return window.__currentChapter===1?WAVE_PLAN:null;}
function pickType(mix){let r=Math.random(),acc=0;for(const m of mix){acc+=m[1];if(r<=acc)return m[0];}return mix[mix.length-1][0];}

function spawnMosquito(waveIdx,plan){
  const w=plan[waveIdx];const t=pickType(w.mix);
  let hp=1,speed=CFG.houseSpeed,senseR=CFG.senseRadius,escDelay=CFG.escapeDelay,escSpeed=CFG.escapeSpeed,evadeDist=CFG.evadeDistance,br=w.biteR;
  if(t===1){speed=CFG.flowerSpeed;senseR=CFG.senseRadius*1.45;escDelay=CFG.escapeDelay*0.5;escSpeed=CFG.escapeSpeed*1.15;}
  else if(t===2){hp=2;speed=CFG.houseSpeed*0.78;senseR=CFG.senseRadius*0.62;escDelay=CFG.escapeDelay*2.4;escSpeed=CFG.escapeSpeed*0.72;evadeDist=CFG.evadeDistance*0.55;}
  else if(t===3){speed=CFG.houseSpeed*1.0;}
  else if(t===4){hp=2;speed=CFG.houseSpeed*1.05;}
  enemies.push({x:35+Math.random()*890,y:88,type:t,hp,age:0,phase:Math.random()*8,state:'approach',rest:0,sense:0,senseR,escDelay,escSpeed,evadeDist,br});
}

// 黑白判定：白色区域=露肤区，既是蚊子目的地也是误伤范围。无蒙版时回退到圆形皮肤/手臂。
function inSkin(px,py){const s=window.__skin;if(s&&s.ready){const r=s.hit(px,py);if(r!==null)return r;}return Math.hypot(px-skin.x,py-skin.y)<skin.r||Math.hypot(px-arm.x,py-arm.y)<arm.r;}
function inSkinCircle(px,py,r){const s=window.__skin;if(s&&s.ready&&s.hit(px,py)!==null)return s.hitCircle(px,py,r);return Math.hypot(px-skin.x,py-skin.y)<skin.r+r||Math.hypot(px-arm.x,py-arm.y)<arm.r+r;}
function skinSample(){const s=window.__skin;const p=s&&s.sample();return p||skin;}

// 波次间：清空后进入无蚊子的“商店倒计时”阶段，结束后才开始下一波
function beginIntermission(finishedWi,plan){
  if(intermission)return;
  intermission=true;wave=finishedWi+1;
  const go=()=>{
    wi=finishedWi+1;waveSpawned=0;intermission=false;spawn=plan[wi].interval;wave=wi+1;saidWaveTag=false;
  };
  const enterShop=()=>{ if(window.__enterShopPhase) window.__enterShopPhase(8,go); else setTimeout(go,8000); };
  if(finishedWi===2){ startTurnover(enterShop); }   // 第三波清空后先播翻身视频
  else { say('第'+(finishedWi+1)+'波清空！补给一下，下一波即将到来'); enterShop(); }
}

function startTurnover(done){
  if(turnoverPlaying)return;
  turnoverPlaying=true;window.__turnover='play';
  const host=document.querySelector('main');
  videoEl=document.createElement('video');
  videoEl.src='assets/art/scenes/01-bedroom/turnover.mp4';
  videoEl.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:70;background:#000';
  videoEl.playsInline=true;videoEl.muted=true;videoEl.preload='auto';videoEl.setAttribute('disablepictureinpicture','');
  const finish=()=>{ if(!turnoverPlaying)return; turnoverDone=true;turnoverPlaying=false;window.__turnover='done';try{videoEl.remove()}catch(e){}videoEl=null;const im=new Image();im.src='assets/art/scenes/01-bedroom/background_after_turnover.webp';ART_IMAGES.background=im;if(window.__skinSetMode)window.__skinSetMode('leg');say('客户翻了个身，露出小腿，继续守夜！');if(typeof done==='function')done(); };
  videoEl.onended=finish;
  videoEl.onerror=finish;
  host.appendChild(videoEl);
  videoEl.play().catch(()=>{ setTimeout(finish,1500); });
}

const baseReset=reset;reset=function(){baseReset();hitStop=0;impact=0;pid=null;stickOX=null;stickOY=null;spawned=0;toolMoving=false;prevHandX=null;prevHandY=null;turnoverDone=false;turnoverPlaying=false;wi=0;waveSpawned=0;intermission=false;saidWaveTag=false;if(videoEl){try{videoEl.remove()}catch(e){}videoEl=null}if(window.__skinSetMode)window.__skinSetMode('init');$('#knob').style.transform='';say('微推慢移，推满快移；红环预警后才会吸血')};
const baseAttack=attack;attack=function(){baseAttack();if(running&&sleep<=0)end(false);if(running){const r=radius();for(const e of enemies){if(!e.dead&&e.type===2&&Math.hypot(e.x-hand.x,e.y-hand.y)<r+8){e._flash=.55;}} }};

update=function(dt){if(!running||paused||turnoverPlaying)return;const pdt=dt*(window.__playerDtScale||1);visualTime+=dt;impact=Math.max(0,impact-dt*5);let v=motion();hand.x=Math.max(24,Math.min(936,hand.x+v.x*CFG.speed*pdt));hand.y=Math.max(88,Math.min(470,hand.y+v.y*CFG.speed*pdt));
if(prevHandX!==null){handSpeed=Math.hypot(hand.x-prevHandX,hand.y-prevHandY)/Math.max(dt,1e-4);toolMoving=handSpeed>CFG.evadeSpeed;}prevHandX=hand.x;prevHandY=hand.y;cool=Math.max(0,cool-pdt);flash=Math.max(0,flash-pdt);if(hitStop>0){hitStop=Math.max(0,hitStop-dt);return}t+=dt;
if(lamp){lamp.life-=dt;if(lamp.life<=0){lamp=null;say('诱蚊灯熄灭了');}}
const plan=planOf();
if(plan&&CONFIG.waves.total!==PLAN_TOTAL)CONFIG.waves.total=PLAN_TOTAL;
if(plan){
  if(!saidWaveTag){saidWaveTag=true;say('第'+(wi+1)+'波：'+plan[wi].tag);}
  if(!intermission){
    if(waveSpawned<plan[wi].n){spawn-=dt;if(spawn<=0&&enemies.length<CONFIG.waves.maxAlive){spawn=plan[wi].interval;waveSpawned++;spawnMosquito(wi,plan);}}
    else if(enemies.length===0){ if(wi>=plan.length-1){end(true);} else {beginIntermission(wi,plan);} }
  }
}else{
  // 其它章节：沿用按总量连续生成
  const nw=Math.min(CONFIG.waves.count,1+Math.floor(spawned/CONFIG.waves.perWave));if(nw!==wave){wave=nw;say('第'+wave+'波');}
  spawn-=dt;if(spawned<CONFIG.waves.total&&spawn<=0&&enemies.length<CONFIG.waves.maxAlive){spawn=CONFIG.waves.spawnInterval[wave-1];spawned++;let type=0,r=Math.random();if(wave===2){type=r<.35?1:0}else if(wave>=3){type=r<.16?4:r<.36?3:r<.56?2:r<.78?1:0}enemies.push({x:35+Math.random()*890,y:88,type,hp:type===2?2:1,age:0,phase:Math.random()*8,state:'approach'})}
}
const frozen=t<(window.__freezeUntil||0);const netted=t<(window.__netUntil||0);
for(const e of enemies){if(frozen)continue;if(e._stuck>0){e._stuck-=dt;continue;}const __nets=window.__nets;if(__nets&&__nets.length){for(const n of __nets){const nd=Math.hypot(e.x-n.x,e.y-n.y);if(nd<n.r){const a=Math.atan2(e.y-n.y,e.x-n.x)||0;e.x=n.x+Math.cos(a)*(n.r+2);e.y=n.y+Math.sin(a)*(n.r+2);e.rest=Math.max(e.rest||0,0.6);}}}e.age+=dt;e.state??='approach';e.clock=(e.clock||0)+dt;e.rest=Math.max(0,(e.rest||0)-dt);e.bite=false;if(!lamp){if(!e.tgt||(e._tgtAge||0)>7){e.tgt=skinSample();e._tgtAge=0;}e._tgtAge=(e._tgtAge||0)+dt;}const target=lamp||e.tgt||skin;let dx=target.x-e.x,dy=target.y-e.y,d=Math.hypot(dx,dy)||1;const fly=(tx,ty,speed)=>{let xx=tx-e.x,yy=ty-e.y,dd=Math.hypot(xx,yy)||1;e.x+=xx/dd*speed*dt;e.y+=yy/dd*speed*dt;};
const spd=e.speed||(e.type===1?CFG.flowerSpeed:CFG.houseSpeed);const senseR=e.senseR||CFG.senseRadius;const escDelay=e.escDelay||CFG.escapeDelay;const escSpeed=e.escSpeed||CFG.escapeSpeed;const evd=e.evadeDist||CFG.evadeDistance;const br=(e.br==null?6:e.br);
if(e.state==='leave'){fly(e.exitX,e.exitY,85);if(Math.hypot(e.exitX-e.x,e.exitY-e.y)<8||e.clock>2){e.state='approach';e.clock=0;e.rest=2}continue}
if(lamp&&(e.state==='bite'||e.state==='warn')){e.state='approach';e.clock=0}
if(e.state==='bite'){e.bite=true;if(!netted)sleep-=CFG.biteDamage*dt;if(e.clock>=CFG.biteSeconds){e.state='leave';e.clock=0;e.exitX=Math.max(35,Math.min(925,e.x-90+(Math.random()-.5)*110));e.exitY=Math.max(100,e.y-125)}continue}
if(e.state==='warn'){if(!netted&&e.clock>=CFG.alertSeconds&&e.age>=1.2){e.state='bite';e.clock=0;window.__bites=(window.__bites||0)+1}continue}
if(e.state==='evade'){fly(e.evadeX,e.evadeY,escSpeed);if(e.clock>=CFG.escapeSeconds){e.state='approach';e.clock=0;e.rest=2.2}continue}
if(!lamp&&t<(window.__coilUntil||0)){const hd0=Math.hypot(e.x-hand.x,e.y-hand.y)||1;if(hd0<190){e.state='evade';e.clock=0;const ux=(e.x-hand.x)/hd0,uy=(e.y-hand.y)/hd0;e.evadeX=Math.max(24,Math.min(936,e.x+ux*160));e.evadeY=Math.max(88,Math.min(480,e.y+uy*160));continue;}}
let hd=Math.hypot(e.x-hand.x,e.y-hand.y);if(!lamp&&toolMoving&&hd<senseR&&e.rest<=0){const rush=Math.min(3,Math.max(1,handSpeed/Math.max(1,CFG.evadeSpeed)));e.sense=(e.sense||0)+dt*rush;if(e.sense>=escDelay){e.state='evade';e.clock=0;e.sense=0;let ux=(e.x-hand.x)/(hd||1),uy=(e.y-hand.y)/(hd||1);e.evadeX=Math.max(24,Math.min(936,e.x+ux*evd));e.evadeY=Math.max(88,Math.min(480,e.y+uy*evd));continue}}else e.sense=0;
if(!lamp&&!netted&&e.rest<=0&&inSkin(e.x,e.y)){e.state='warn';e.clock=0;continue}
if(d>18)fly(target.x+(e.rest>0?-70:0),target.y+(e.rest>0?-80:0),spd);
if(e.type===1){e.x=Math.max(20,Math.min(940,e.x+Math.sin(e.age*10+e.phase)*62*dt));e.y=Math.max(55,Math.min(470,e.y+Math.cos(e.age*9+e.phase)*16*dt));}}
for(const f of fx){f.life-=dt;if(!f.line){f.x+=f.vx*dt;f.y+=f.vy*dt}}fx=fx.filter(f=>f.life>0);
if(sleep<=0)end(false);
$('#stats').textContent='第'+wave+'波 · 睡眠 '+Math.max(0,Math.ceil(sleep));const cn=document.querySelector('#coinNum');if(cn&&cn.textContent!==String(coins))cn.textContent=coins;$('#lure').disabled=coins<8;$('#upgrade').disabled=coins<12||extra>=16;window.__enemyN=enemies.length;window.__wave=wave;};

const paint=draw;draw=function(){paint();for(const e of enemies){if(e.state==='warn'){x.strokeStyle='#ffbe78';x.lineWidth=2;x.beginPath();x.arc(e.x,e.y,19,0,Math.PI*2*Math.min(1,e.clock/CFG.alertSeconds));x.stroke()}if(e.state==='leave'){x.fillStyle='#edcf8c';x.font='10px system-ui';x.fillText('吃饱溜走',e.x-22,e.y-19)}}};
const help=document.createElement('div');help.style.cssText='padding:7px 12px;background:#193438;color:#c9d6bd;font-size:11px;display:flex;align-items:center;gap:8px;flex-wrap:wrap';help.innerHTML='<span>灵敏度</span><input aria-label="操作灵敏度" type="range" min="'+CONFIG.joystick.min+'" max="'+CONFIG.joystick.max+'" value="'+CONFIG.joystick.speed+'" style="width:92px;touch-action:pan-x"><span>标准</span><button id="handBtn" style="padding:4px 9px;font-size:11px;border-radius:6px;border-bottom-width:2px">右手：摇杆在右</button>';document.querySelector('nav').after(help);help.querySelector('input').oninput=e=>{CFG.speed=Number(e.target.value);try{const p=JSON.parse(localStorage.getItem('mosq.settings')||'{}');p.sensitivity=CFG.speed;localStorage.setItem('mosq.settings',JSON.stringify(p))}catch(err){}help.querySelector('span').textContent=CFG.speed<350?'精细':CFG.speed>540?'快速':'标准'};
(function(){const btn=help.querySelector('#handBtn'),mn=document.querySelector('main');const apply=(lefty)=>{mn.classList.toggle('lefty',lefty);btn.textContent=lefty?'左手：摇杆在左':'右手：摇杆在右'};let init=false;try{init=localStorage.getItem('mosq.lefty')==='1'}catch(e){}apply(init);btn.onclick=()=>{const lefty=!mn.classList.contains('lefty');apply(lefty);try{localStorage.setItem('mosq.lefty',lefty?'1':'0')}catch(e){}}})();
