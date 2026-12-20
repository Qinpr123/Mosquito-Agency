// 波次与逐关蚊子逻辑：
//   第 1~10 关沿用原十关计划（老巷卧室 4 夜 + 对门客厅 2 夜 + 河边钓鱼棚 4 夜）
//   第 11 关 夜视蚊枪 · 老巷卧室回访·拾遗夜（暗处家蚊/炸弹蚊 + 旧物寻回）
//   第 12~16 关 节拍诱蚊盒 · 天台录音棚（由 gameplay-beat.js 独立驱动，本文件只保留基础计时与特效衰减）
// 去掉了商店/道具/波间选品，波次之间只做短暂休整。
const CFG={speed:CONFIG.joystick.speed,deadzone:CONFIG.joystick.deadzone,curve:CONFIG.joystick.curve,biteSeconds:CONFIG.biteSeconds,biteDamage:CONFIG.bitePerSec,flockBiteSeconds:CONFIG.flockBiteSeconds,flockBiteDmgK:CONFIG.flockBiteDmgK,escapeDelay:CONFIG.mosquito.escapeDelay,escapeSeconds:CONFIG.mosquito.escapeSeconds,escapeSpeed:CONFIG.mosquito.escapeSpeed,alertSeconds:CONFIG.mosquito.alertSeconds,senseRadius:CONFIG.mosquito.senseRadius,evadeDistance:CONFIG.mosquito.evadeDistance,houseSpeed:CONFIG.mosquito.houseSpeed,flowerSpeed:CONFIG.mosquito.flowerSpeed,flowerJuke:CONFIG.mosquito.flowerJuke,flowerJukeMin:CONFIG.mosquito.flowerJukeMin,flowerJukeMax:CONFIG.mosquito.flowerJukeMax,evadeSpeed:CONFIG.mosquito.evadeSpeed,fleeChance:CONFIG.mosquito.fleeChance,fleeSpeed:CONFIG.mosquito.fleeSpeed};
let spawned=0;
const motion=()=>{let a=(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0)+joy.x,b=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0)+joy.y,n=Math.max(1,Math.hypot(a,b));return {x:a/n,y:b/n}};
let stickOX=null,stickOY=null;
move=function(e){const b=stick.getBoundingClientRect();const R=Math.max(16,b.width*(e.pointerType==='mouse'?0.19:0.265)),cx=b.left+b.width/2,cy=b.top+b.height/2;if(stickOX===null){stickOX=e.clientX;stickOY=e.clientY}const ox=stickOX-cx,oy=stickOY-cy,a=(e.clientX-stickOX)/R,d=(e.clientY-stickOY)/R,len=Math.hypot(a,d),m=Math.min(1,len);let strength=m<=CFG.deadzone?0:Math.pow((m-CFG.deadzone)/(1-CFG.deadzone),CFG.curve);joy={x:len?a/len*strength:0,y:len?d/len*strength:0};$('#knob').style.transform=`translate(${ox+(len?a/len*m*R:0)}px,${oy+(len?d/len*m*R:0)}px)`};
function stickRelease(e){if(pid!==e.pointerId)return;pid=null;stickOX=null;stickOY=null;joy={x:0,y:0};$('#knob').style.transform=''}
stick.onpointerdown=e=>{if(pid!==null)return;pid=e.pointerId;stickOX=e.clientX;stickOY=e.clientY;try{stick.setPointerCapture(pid)}catch(err){}move(e)};
stick.onpointermove=e=>{if(pid===e.pointerId)move(e)};
stick.onpointerup=stickRelease;stick.onpointercancel=stickRelease;

let prevHandX=null,prevHandY=null,toolMoving=false,handSpeed=0;
let interTimer=null;
// 波次状态机
let wi=0, waveSpawned=0, intermission=false, saidWaveTag=false;
// 暴怒兜底：波次清空时若「杀红了眼」仍生效，正常补 2-3 只，清完再结算
let rageFill=0, rageFillT=0, rageFillSpawned=false;
let flocks=[];
let flyByWave=-1,flyByCount=0;
const FLOCK_SIZE=10;
let fragDropLeft=0;
function fragRoll(e){
  if(!running||!e||e._frag||e._staticDecoy||e._hooked||e._hitDecoy)return;
  if(!(window.__fragDrops&&fragDropLeft>0&&(window.__relicAll&&window.__relicAll()?false:true)))return;
  // 枪关若有场景隐藏物（唱片碎片陈设），就只用那套；否则碎片缀在少数蚊身上
  if(window.__gunMode&&(window.__hiddenItems||[]).length)return;
  // 碎片绑在更高阶、飞得快或更难命中的蚊种上（花蚊优先，其次炸弹蚊、极细小蚊）；低阶慢飞的家蚊/装甲蚊不携带
  const base=e.type===1?0.16:(e.type===3?0.11:(e.type===13?0.22:0));
  if(base<=0)return;
  // 保底：仅在复玩找碎片、且连续多只未出时小幅加成，避免频繁刷出
  const pity=(window.__fragPity||0)>=3?0.1:0;
  if(Math.random()<base+pity){
    fragDropLeft--;e._frag=true;if(window.__gunMode)e._fragT=1e9;else e._fragT=4.2+Math.random()*1.4;window.__fragPity=0;return;
  }
  window.__fragPity=(window.__fragPity||0)+1;
}
function collectFrag(e){
  const st=window.__relicState||{ring:false,key:false,lens:false};
  const nextId=['ring','key','lens'].find(id=>!st[id]);
  const rc=nextId&&window.__relicCollect?window.__relicCollect(nextId):null;
  if(!rc?.first)return;
  window.__fragRun=(window.__fragRun||0)+1;
  fx.push({x:e.x,y:e.y-16,vx:0,vy:-30,life:1.05,maxLife:1.05,popup:'唱片碎片到手 +1',cyan:true});
  fx.push({x:e.x,y:e.y,vx:0,vy:0,life:.5,maxLife:.5,ring:true,ringColor:'#8ef6dc'});
  try{ if(window.__sfx)window.__sfx('coin',{vol:.5}); else if(typeof tone==='function')tone(720); }catch(err){}
  say(rc.message);
}
const baseDie=die;die=function(e){
  if(e&&e._bonus&&!e.dead)window.__bonusKills=(window.__bonusKills||0)+1;
  if(e&&e._frag)collectFrag(e);
  // 群聚小蚊：打死任意一只，整群一惊四散飞出，过一会儿才重新聚拢
  if(e&&e._flock&&!e._flock._scatterT){
    const F=e._flock;F._scatterT=0.9;
    for(const m of F.members){
      if(m===e||m.dead)continue;
      const a=Math.atan2(m.y-e.y,m.x-e.x)+(Math.random()-.5)*0.9;
      const d=60+Math.random()*70;
      m._scFromX=m.x;m._scFromY=m.y;
      m._scToX=Math.max(40,Math.min(920,m.x+Math.cos(a)*d));
      m._scToY=Math.max(66,Math.min(430,m.y+Math.sin(a)*d*0.8));
      m._scT=0;m._scDone=false;
    }
  }
  baseDie(e);
};

// type 0 家蚊 · 1 花蚊 · 2 装甲蚊 · 3 炸弹蚊 · 4 分裂蚊（客厅专属，一拍裂成两只） · 5 吊钟蚊（捕蚊钩专属） · 6 群聚小蚊（河边、客厅俯冲） · 11 停电夜攻击型花蚊（seq 专用编码） · 12 玩具蚊（停电夜，和真蚊一样，开镜才分得清） · 13 极细小蚊（停电夜，裸眼只剩一个小脏点，开镜才显形可打）
// 波次曲线：每夜固定配置，复玩不追加新蚊种；每夜先零星家蚊热身，再少量引入新蚊种，最后混合加量。
const LEVEL_PLANS={
  1:[
    {n:6, mix:[[0,1]], seq:[0,0,0,0,0,0], interval:1.9, biteR:6, tag:'零星家蚊，慢而直，先熟悉手拍节奏'},
    {n:7, mix:[[0,0.72],[1,0.28]], seq:[0,0,1,0,0,1,0], interval:1.65, biteR:8, tag:'少量花蚊混进来——更快、左右乱窜，等它歇一下再拍'},
    {n:9, mix:[[0,0.67],[1,0.33]], seq:[0,1,0,0,1,0,0,1,0], interval:1.35, biteR:10, tag:'家蚊花蚊一起上，数量稍多些，连拍攒「杀红了眼」清场'},
  ],
  2:[
    {n:6, mix:[[0,0.7],[1,0.3]], seq:[0,0,1,0,1,0], interval:1.7, biteR:8, tag:'先巩固手拍——零星家蚊和少量花蚊，守好翻身后的腿'},
    {n:8, mix:[[0,0.5],[1,0.25],[2,0.17],[3,0.08]], seq:[0,1,0,2,1,0,0,3], interval:1.5, biteR:10, tag:'新蚊种少量登场——装甲蚊要拍两下；炸弹蚊少见但手拍会引爆，别在客户身边拍'},
    {n:11, mix:[[0,0.4],[1,0.24],[2,0.26],[3,0.1]], seq:[0,1,2,0,2,1,3,0,2,1,0], interval:1.3, biteR:12, tag:'蚊群混合加压——花蚊更快会乱窜，看准装甲蚊再连拍，炸弹蚊离客户远些再引爆'},
  ],
  3:[
    {n:5, mix:[[0,1]], seq:[0,0,0,0,0], interval:2.2, biteR:6, tag:'钩爪第二夜：先钩几只家蚊热身——摇杆调角度、出钩收线已熟些'},
    {n:6, mix:[[2,0.5],[0,0.5]], seq:[0,2,0,2,0,2], interval:2.0, biteR:8, tag:'装甲蚊登场：像重物拖得极慢，被钩住要多收一会儿线'},
    {n:8, mix:[[0,0.4],[2,0.3],[3,0.3]], seq:[0,2,3,0,2,3,0,3], interval:1.9, biteR:9, tag:'装甲蚊与炸弹蚊混编——炸弹蚊钩中按住「钩」原地拆弹，别慌'},
  ],
  5:[
    {n:6, mix:[[0,1]], seq:[0,0,0,0,0,0], interval:2.0, biteR:6, tag:'对门邻居在沙发睡着了——先清家蚊，别拍到货架上的发声玩偶和遥控器'},
    {n:6, mix:[[0,0.8],[1,0.2]], seq:[0,0,1,0,0,0], interval:1.8, biteR:8, tag:'一只花蚊来探路——拍击时绕开玩偶和遥控器，拍到会发出噪音扣睡眠'},
    {n:6, mix:[[0,0.7],[1,0.3]], seq:[0,1,0,0,1,0], interval:1.6, biteR:9, tag:'家蚊花蚊一起上，发声玩偶和遥控器都别碰'},
  ],
  6:[
    {n:3, mix:[[0,0.4],[13,0.3],[12,0.3]], seq:[0,13,12], interval:2.8, biteR:7, tag:'全城熄灯先找 3 只：裸眼轻扫只留淡影，停住确认；极细小蚊是个小脏点，开镜才看得见；伪装蚊和真蚊一个样、贴在沙发货架上'},
    {n:5, mix:[[1,0.4],[3,0.2],[13,0.2],[12,0.2]], seq:[1,3,13,0,12], interval:2.5, biteR:8, tag:'5 只混编：点准星开镜辨真假再开火；伪装蚊是假的别打；炸弹蚊不咬人，离客户和发声物远再引爆，闪光能照亮一大片'},
    {n:6, mix:[[11,0.34],[1,0.16],[3,0.16],[11,0.17],[2,0.17]], seq:[11,1,3,11,2,0], interval:2.3, biteR:9, tag:'末波：两三只会叮人的花蚊先发声纹再飞扑，趁扑来前打掉；装甲蚊要补一枪，趁它受惊换位前跟上'},
  ],
  7:[
    {n:5, mix:[[0,1]], seq:[0,0,0,0,0], interval:2.4, biteR:6, tag:'钓鱼棚手拍夜：先拍几只慢飞的家蚊热身，桌上的马灯别碰倒'},
    {n:6, mix:[[0,0.6],[1,0.2],[5,0.2]], seq:[0,1,0,5,0,0], interval:2.2, biteR:8, tag:'花蚊来探路，第一只吊钟蚊悬在灯边晃铃——短拍会把铃拍响扣睡眠，长按住别松手把它稳住'},
    {n:6, mix:[[0,0.5],[1,0.17],[5,0.33]], seq:[0,5,0,1,0,5], interval:2.0, biteR:9, tag:'两只吊钟蚊：贴上去长按约 1 秒随它晃动，稳住了才收服；别用短拍去拍铃'},
  ],
  8:[
    {n:6, mix:[[0,0.67],[5,0.33]], seq:[0,5,0,0,5,0], interval:2.2, biteR:8, tag:'钩爪钓鱼棚：吊钟蚊晃铃要抢在声波扩散前钩中它打断；水面马上有鱼要跳'},
    {n:6, mix:[[0,0.5],[2,0.17],[5,0.33]], seq:[0,2,5,0,5,0], interval:2.0, biteR:9, tag:'装甲蚊混进来拖得极慢，钩中多收一会儿；水面跳鱼看到水花就提前对准'},
    {n:5, mix:[[0,0.4],[2,0.2],[5,0.4]], seq:[5,0,2,5,0], interval:1.9, biteR:9, tag:'最后两只吊钟蚊 + 装甲蚊；跳鱼出水停很久，钩中拖回加薪资，马灯水瓶别碰倒'},
  ],
  9:[
    {n:6, gapSlot:1, mix:[[0,0.6],[5,0.2],[6,0.2]], seq:[0,5,0,6,0,0], interval:2.2, biteR:8, tag:'一小群群聚小蚊登场——一钩只拖回几只，分几次清；吊钟蚊仍要抢在铃响前钩中'},
    {n:6, gapSlot:4, mix:[[0,0.5],[5,0.17],[6,0.33]], seq:[0,6,5,0,6,0], interval:2.0, biteR:9, tag:'吊钟蚊 + 群聚小蚊：别碰倒易碎品，也别漏了跳鱼'},
    {n:6, gapSlot:4, mix:[[0,0.34],[1,0.16],[5,0.17],[6,0.33]], seq:[0,6,5,1,0,6], interval:1.9, biteR:10, tag:'最后一波：花蚊、吊钟蚊、群聚小蚊一起上，手稳一点，钩中吊钟立刻连按拉稳'},
  ],
  10:[
    {n:4, mix:[[0,1]], seq:[0,0,0,0], interval:2.6, biteR:7, tag:'河边射击夜：黑黢黢一片，先点准星开镜看清暗处的家蚊再点射，别浪费能量'},
    {n:5, mix:[[0,0.5],[1,0.5]], seq:[0,1,0,1,0], interval:2.3, biteR:8, tag:'花蚊也来了，开镜辨清再打；打空不但伤能量还会惊飞附近的蚊子'},
    {n:6, mix:[[1,0.34],[0,0.33],[6,0.33]], seq:[1,6,0,6,1,0], interval:2.1, biteR:9, tag:'末波：一小群群聚小蚊俯冲扑向水面顾客会带走睡眠，趁整群下冲时连射'},
  ],
  11:[
    {n:2, mix:[[0,1]], seq:[0,0], interval:3.0, biteR:7, tag:'豆豆刚睡着，先赶走耳边的家蚊，留点电量看看那道微光'},
    {n:3, mix:[[3,0.67],[0,0.33]], seq:[3,0,3], interval:2.9, biteR:8, tag:'等炸弹蚊飞远了再打，借着闪光，看看暗处有什么'},
    {n:2, mix:[[3,0.5],[0,0.5]], seq:[3,0], interval:3.0, biteR:9, tag:'还剩两只，不用急。再替豆豆看一眼，那点光还在吗？'},
  ],
  19:[
    {n:4, mix:[[0,0.3],[13,0.4],[12,0.3]], seq:[13,0,12,13], interval:2.6, biteR:8, tag:'凌晨两点：这屋伪装蚊和小脏点更多了——裸眼几乎看不见极小蚊，先开镜扫一圈定位'},
    {n:6, mix:[[1,0.3],[2,0.2],[4,0.34],[13,0.16]], seq:[1,2,13,4,0,12], interval:2.3, biteR:9, tag:'装甲蚊要补一枪；分裂蚊打碎会裂成两只更爱贴人的小蚊，先看清再打'},
    {n:6, mix:[[11,0.34],[3,0.16],[11,0.17],[2,0.17],[0,0.16]], seq:[11,3,11,2,0,11], interval:2.2, biteR:10, tag:'最后 3 只会叮人的蚊先发声纹再飞扑，趁扑来前打掉；炸弹蚊不咬人，引爆的光会吸引蚊群——但别在客户或发声物旁边炸'},
  ],
  17:[
    {n:6, mix:[[0,0.83],[4,0.17]], seq:[0,0,0,0,0,0], interval:1.9, biteR:7, tag:'再回对门客厅：先清几只家蚊热身——这一夜有分裂蚊出没，拍碎了会一分为二'},
    {n:6, mix:[[0,0.5],[4,0.5]], seq:[0,4,0,4,0,4], interval:1.8, biteR:8, tag:'分裂蚊混进来：拍一下裂成两只更快的小家蚊，别急着连拍，等它们飞散再一个个收'},
    {n:5, mix:[[0,0.4],[1,0.2],[4,0.4]], seq:[4,0,4,1,4], interval:1.7, biteR:9, tag:'最后一波：花蚊也来凑热闹——优先拍碎分裂蚊，趁小蚊还没散开一起扫掉'},
  ],
  18:[
    {n:6, mix:[[0,1]], seq:[0,0,0,0,0,0], interval:2.2, biteR:6, tag:'客厅钩爪夜：先钩几只家蚊熟悉手感——纸箱杂志是杂物，别钩发声玩偶'},
    {n:6, mix:[[0,0.6],[1,0.2],[3,0.2]], seq:[0,1,0,3,0,1], interval:2.1, biteR:8, tag:'花蚊、炸弹蚊混进来——炸弹蚊钩中后按住「钩」原地拆解，别碰发声玩偶'},
    {n:6, mix:[[0,0.4],[1,0.2],[3,0.4]], seq:[0,3,1,0,3,3], interval:2.0, biteR:9, tag:'炸弹蚊变多——钩中按住「钩」拆弹，中途松手会飞走；贴陈设一动不动的多半是伪装蚊'},
  ],
  20:[
    {n:6, mix:[[0,1]], seq:[0,0,0,0,0,0], interval:2.4, biteR:6, tag:'窗帘轻扬：先钩几只家蚊，熟悉摇杆调角度、出钩与收线'},
    {n:6, mix:[[0,0.6],[1,0.4]], seq:[0,1,0,0,1,0], interval:2.2, biteR:8, tag:'花蚊也来了——它更快，钩中后照常拖回'},
    {n:7, mix:[[0,0.4],[1,0.3],[2,0.3]], seq:[0,1,2,0,1,2,0], interval:2.0, biteR:9, tag:'装甲蚊登场——像重物一样拖得极慢，看准再出钩，耐心收线'},
  ],
  21:[
    {n:5, gapSlot:1, mix:[[0,0.6],[5,0.4]], seq:[0,5,0,5,0], interval:2.2, biteR:8, tag:'芦苇里的客人：水桩上的青蛙会伸舌卷走飞着的蚊子、害你少赚金币——钩它几次驯服它；吊钟蚊抢在铃响前钩中'},
    {n:6, gapSlot:4, mix:[[0,0.34],[5,0.33],[6,0.33]], seq:[0,6,5,0,6,0], interval:2.0, biteR:9, tag:'群聚小蚊分几次钩；吊钟蚊抢在铃响前钩中、连按拉稳；水面有跳鱼跳；青蛙还在抢食'},
    {n:5, gapSlot:3, mix:[[5,0.4],[6,0.4],[1,0.2]], seq:[5,6,1,5,6], interval:1.9, biteR:9, tag:'最后一波：吊钟蚊、群聚、花蚊一起上，快速清完别让青蛙再抢走'},
  ],
};
// LEVEL_TOTALS=计划总数；LEVEL_REQUIRED=扣除炸弹蚊后的硬指标（炸弹蚊是额外补充量，不打也能清场）
const LEVEL_TOTALS={},LEVEL_REQUIRED={};
for(const k of Object.keys(LEVEL_PLANS)){
  let tot=0,req=0;
  for(const w of LEVEL_PLANS[k]){
    tot+=w.n;
    const seq=(w.seq&&w.seq.length)?w.seq:null;
    for(let i=0;i<w.n;i++){
      const rt=seq?seq[Math.min(i,seq.length-1)]:null;
      if(rt===3)continue;
      req++;
    }
  }
  LEVEL_TOTALS[k]=tot;LEVEL_REQUIRED[k]=req;
}
window.__LEVEL_PLANS=LEVEL_PLANS;window.__LEVEL_TOTALS=LEVEL_TOTALS;window.__LEVEL_REQUIRED=LEVEL_REQUIRED;

function planOf(){return window.__activePlan||LEVEL_PLANS[window.__currentChapter]||LEVEL_PLANS[1];}
function pickType(mix){let r=Math.random(),acc=0;for(const m of mix){acc+=m[1];if(r<=acc)return m[0];}return mix[mix.length-1][0];}

// 所有蚊子都从舞台外的边缘飞入，不在画面里凭空闪现。
// 按场景限定入场边：卧室只走窗户侧（上方/右侧），不从客户所在的下方冒出；
// 客厅沙发在下方、客户被咬点偏右下，允许上/左/右三边；河边从水面与夜空侧（右/右上/右下）进入。
function edgePoint(pad){
  const sid=window.__sceneId||'bedroom';
  const r=Math.random();
  const yMin=92,yMax=426;
  if(sid==='livingroom'){
    if(r<0.34)return {x:-pad,y:yMin+Math.random()*(yMax-yMin),side:'left'};
    if(r<0.68)return {x:960+pad,y:yMin+Math.random()*(yMax-yMin),side:'right'};
    return {x:120+Math.random()*720,y:-pad,side:'top'};
  }
  if(sid==='river'){
    if(r<0.38)return {x:520+Math.random()*440,y:-pad,side:'sky'};
    if(r<0.74)return {x:1016,y:120+Math.random()*280,side:'right'};
    return {x:600+Math.random()*360,y:540+pad,side:'water'};
  }
  // 卧室（含回访）：只从窗户侧飞入——上方偏右或右侧，不从下方靠近客户的方向出现
  if(r<0.58)return {x:340+Math.random()*620,y:-pad,side:'top'};
  return {x:960+pad,y:yMin+Math.random()*(yMax-yMin),side:'right'};
}

function spawnCluster(waveIdx,plan,w){
  // 一群 10 只小蚊共用一个群体中心：从画面外飞入，聚在天上绕飞，偶尔分两只俯冲或整群下冲
  const river=window.__sceneId==='river';
  let start,tx,ty;
  if(river){
    // 钓鱼棚：蚊群只从右侧水面、右下水际或上方夜空出现，不从左侧营地/左下角横穿
    const roll=Math.random();
    if(roll<0.34)start={x:540+Math.random()*380,y:-96,side:'sky'};
    else if(roll<0.68)start={x:1016,y:230+Math.random()*170,side:'water'};
    else start={x:580+Math.random()*200,y:636,side:'water'};
    tx=430+Math.random()*380;ty=168+Math.random()*72;
  }else{
    start=edgePoint(96);
    tx=195+Math.random()*570;ty=130+Math.random()*78;
  }
  const dist=Math.hypot(tx-start.x,ty-start.y)||1;
  const enterSpd=river?128:175;
  const F={cx:start.x,cy:start.y,ang:Math.random()*6.2832,
    spin:(Math.random()<0.5?-1:1)*(0.9+Math.random()*0.4),tx:tx,ty:ty,wayT:0,orbitR:36,
    diveT:2.4+Math.random()*2.0,mode:'enter',swoopT:0,
    fromX:start.x,fromY:start.y,toX:tx,toY:ty,enterT:0,enterDur:Math.max(1.2,dist/enterSpd),members:[]};
  for(let i=0;i<FLOCK_SIZE;i++){
    const e={x:F.cx,y:F.cy,type:6,hp:1,age:Math.random()*2,phase:Math.random()*6.2832,
      state:'flock',rest:0,sense:0,senseR:CFG.senseRadius*0.55,escDelay:CFG.escapeDelay*0.8,
      escSpeed:CFG.escapeSpeed*1.15,evadeDist:CFG.evadeDistance*0.7,br:w.biteR,waveIdx,
      speed:CFG.flowerSpeed,jukeDir:1,jukeT:0,_flock:F,
      slot:(i/FLOCK_SIZE)*6.2832+(Math.random()-.5)*0.35,rad:0.68+Math.random()*0.5,bob:Math.random()*6.2832};
    F.members.push(e);enemies.push(e);
  }
  flocks.push(F);
}

// 战斗 HUD 安全区：顶栏、左上目标面板、左右下角摇杆/射击键（兼容左右手布局）
function gunUiBlocked(x,y){
  if(y<132)return true;
  if(x<152&&y<220)return true;
  if(Math.hypot(x-103,y-433)<97)return true;
  if(Math.hypot(x-857,y-433)<93)return true;
  return false;
}
function gunSafePoint(x,y){
  let px=Math.max(62,Math.min(898,x)),py=Math.max(136,Math.min(438,y));
  if(px<152&&py<220){if(152-px<=220-py)px=152;else py=220;}
  for(let i=0;i<2;i++){
    for(const c of [[103,433,97],[857,433,93]]){
      const dx=px-c[0],dy=py-c[1],d=Math.hypot(dx,dy);
      if(d<c[2]){
        const ux=d>0.001?dx/d:1,uy=d>0.001?dy/d:.6;
        px=Math.max(62,Math.min(898,c[0]+ux*c[2]));
        py=Math.max(136,Math.min(438,c[1]+uy*c[2]));
      }
    }
    if(px<152&&py<220){if(152-px<=220-py)px=152;else py=220;}
  }
  return {x:px,y:py};
}

// 停电夜暗处小蚊的落脚点：避开 UI、皮肤、发声物保护圈，并和其他暗处小蚊保持间距，避免扎堆
function stealthHideSpot(ax,ay,minSep,self){
  const near=ax!=null&&ay!=null;
  const sep=minSep==null?118:minSep;
  const noises=window.__noises||[];
  const others=enemies.filter(o=>o&&!o.dead&&o!==self&&o._dark);
  const tryOnce=(minD)=>{
    for(let i=0;i<56;i++){
      let x,y;
      if(near){const a=Math.random()*6.2832,d=70+Math.random()*150;x=ax+Math.cos(a)*d;y=ay+Math.sin(a)*d*0.7;}
      else{x=92+Math.random()*744;y=156+Math.random()*236;}
      x=Math.max(78,Math.min(884,x));y=Math.max(148,Math.min(408,y));
      if(gunUiBlocked(x,y))continue;
      if(Math.hypot(x-skin.x,y-skin.y)<skin.r+52||Math.hypot(x-arm.x,y-arm.y)<arm.r+46)continue;
      let bad=false;
      for(const n of noises)if(Math.hypot(x-n.x,y-n.y)<n.r+44){bad=true;break;}
      if(bad)continue;
      if(near&&Math.hypot(x-ax,y-ay)<48)continue;
      for(const o of others){const ox=o.hideX!=null?o.hideX:o.x,oy=o.hideY!=null?o.hideY:o.y;if(Math.hypot(x-ox,y-oy)<minD){bad=true;break;}}
      if(bad)continue;
      return {x,y};
    }
    return null;
  };
  return tryOnce(sep)||tryOnce(sep*0.58)||gunSafePoint(230+Math.random()*260,230+Math.random()*120);
}
function stealthMoveTarget(e){
  const S=CONFIG.stealth;
  const dMin=S.moveDistMin||115,dMax=S.moveDistMax||190;
  for(let i=0;i<24;i++){
    const a=Math.random()*6.2832,d=dMin+Math.random()*(dMax-dMin);
    let x=Math.max(88,Math.min(874,e.hideX+Math.cos(a)*d));
    let y=Math.max(156,Math.min(404,e.hideY+Math.sin(a)*d*0.78));
    if(gunUiBlocked(x,y))continue;
    if(Math.hypot(x-skin.x,y-skin.y)<skin.r+56||Math.hypot(x-arm.x,y-arm.y)<arm.r+50)continue;
    let bad=false;
    for(const n of (window.__noises||[]))if(Math.hypot(x-n.x,y-n.y)<n.r+44){bad=true;break;}
    if(bad)continue;
    for(const o of enemies){if(o===e||o.dead||!o._dark)continue;const ox=o.hideX!=null?o.hideX:o.x,oy=o.hideY!=null?o.hideY:o.y;if(Math.hypot(x-ox,y-oy)<92){bad=true;break;}}
    if(bad)continue;
    if(Math.hypot(x-e.hideX,y-e.hideY)<dMin*0.72)continue;
    return {x,y};
  }
  return {x:e.hideX,y:e.hideY};
}
function stealthPulse(e,dur){
  const T=dur||CONFIG.gun.rippleTime;
  e._ripple=T;e._rippleMax=T;
}
// 原位小范围活动：两条不同频率的波形叠加，起始偏移为 0 保证换位结束后衔接不跳变
function stealthDrift(e,lt){
  const S=CONFIG.stealth,ax=S.driftX*(e._dAmp||1),ay=S.driftY*(e._dAmp||1),sp=e._dSpd||1;
  const fx=(S.driftFreqX||1.35)*sp,fy=(S.driftFreqY||1.65)*sp,w=S.driftWobble||0.28;
  const dx=(Math.sin(lt*fx+e.phase)-Math.sin(e.phase))*ax+(Math.sin(lt*fx*2.1+e.phase*1.7)-Math.sin(e.phase*1.7))*ax*w;
  const dy=(Math.cos(lt*fy+e.phase*1.3)-Math.cos(e.phase*1.3))*ay+(Math.cos(lt*fy*2.3+e.phase*0.6)-Math.cos(e.phase*0.6))*ay*w;
  return {x:dx,y:dy};
}
function stealthSetCloak(e,cloak){
  const S=CONFIG.stealth;
  e._cloak=!!cloak;
  e._glint=S.glintTime||0.5;
  e._cloakT=cloak?(S.cloakMin+Math.random()*(S.cloakMax-S.cloakMin)):(S.showMin+Math.random()*(S.showMax-S.showMin));
}
// 给飞蚊分配发声物：每波只让 1 只飞蚊与发声物发生关系，其他自由巡飞，避免一窝蜂挤在发声物旁
function pickNoiseForBug(){
  const noises=window.__noises||[];
  if(!noises.length)return null;
  const cur=(wi|0)+1;
  if(cur!==flyByWave){flyByWave=cur;flyByCount=0;}
  flyByCount++;
  if(flyByCount!==1)return null;
  const counts=noises.map(n=>enemies.reduce((c,o)=>c+(o&&!o.dead&&o._noise===n?1:0),0));
  const min=Math.min(...counts);
  if(min>=2)return null;
  const pool=noises.filter((n,i)=>counts[i]===min);
  return pool[Math.floor(Math.random()*pool.length)]||null;
}
// 自然飞过发声物：平时在房间各处巡飞，偶尔从远处斜穿发声物旁并继续飞远
function flyByRoomPoint(n,minD,avoidX,avoidY){
  for(let i=0;i<24;i++){
    const x=90+Math.random()*780,y=140+Math.random()*280;
    if(gunUiBlocked(x,y))continue;
    if(Math.hypot(x-n.x,y-n.y)<minD)continue;
    if(avoidX!=null&&Math.hypot(x-avoidX,y-avoidY)<90)continue;
    return {x,y};
  }
  return gunSafePoint(240+Math.random()*320,200+Math.random()*150);
}
function flyByTarget(e,pass){
  const n=e._noise,S=CONFIG.stealth,pad=CONFIG.blackout.noiseGuard??8;
  const guard=n.r+pad;
  if(pass){
    // 沿当前位置→发声物的方向穿过去，越过保护圈一段距离才停，轨迹是斜穿而不是绕圈
    const dx=n.x-e.x,dy=n.y-e.y,d=Math.hypot(dx,dy)||1;
    const ux=dx/d,uy=dy/d;
    const side=Math.random()<0.5?-1:1;
    const lateral=side*n.r*(0.2+Math.random()*0.35);
    const beyond=guard+70+Math.random()*110;
    const px=Math.max(70,Math.min(890,n.x+ux*beyond-uy*lateral));
    const py=Math.max(132,Math.min(432,n.y+uy*beyond+ux*lateral));
    return gunSafePoint(px,py);
  }
  const minD=guard+60+Math.random()*50;
  return flyByRoomPoint(n,minD,e.x,e.y);
}
function initFlyBy(e){
  const S=CONFIG.stealth,n=e._noise,guard=n.r+(CONFIG.blackout.noiseGuard??8);
  const lo=S.flyBySpeedMin??26,hi=S.flyBySpeedMax??40;
  e._flySpeed=lo+Math.random()*(hi-lo);
  e._flyWait=0.2+Math.random()*0.5;
  e._flyCool=(S.flyByPassCoolMin??14)*(0.7+Math.random()*0.5);
  e._flyT=0;
  const p=flyByRoomPoint(n,guard+(S.flyByPad??18));
  e.x=p.x;e.y=p.y;e.hideX=p.x;e.hideY=p.y;
  const q=flyByRoomPoint(n,guard+70,e.x,e.y);
  e._ftx=q.x;e._fty=q.y;
}
function updateFlyBy(e,dt){
  const S=CONFIG.stealth;
  e._flyCool=Math.max(0,(e._flyCool||0)-dt);
  if(e._flyWait>0){
    e._flyWait-=dt;
    e.x=e.hideX+Math.sin(e.age*4.6+e.phase)*1.4;
    e.y=e.hideY+Math.cos(e.age*3.9+e.phase)*1.1;
    return;
  }
  const dx=(e._ftx??e.x)-e.x,dy=(e._fty??e.y)-e.y,d=Math.hypot(dx,dy);
  e._flyT=(e._flyT||0)+dt;
  if(d<10||e._flyT>18){
    e.hideX=e.x;e.hideY=e.y;
    e._flyWait=0.4+Math.random()*0.8;
    const pass=(e._flyCool||0)<=0&&Math.random()<0.8;
    if(pass)e._flyCool=(S.flyByPassCoolMin??14)+Math.random()*((S.flyByPassCoolMax??24)-(S.flyByPassCoolMin??14));
    const p=flyByTarget(e,pass);
    e._ftx=p.x;e._fty=p.y;e._flyT=0;
    return;
  }
  const ux=dx/d,uy=dy/d;
  const wig=Math.sin(e.age*5.4+e.phase)*0.22;
  const spd=(e._flySpeed||32)+(d>80?6:0);
  e.x+=(ux-uy*wig)*spd*dt;
  e.y+=(uy+ux*wig)*spd*dt;
  const sf=gunSafePoint(e.x,e.y);
  e.x=sf.x;e.y=sf.y;
  e.hideX=e.x;e.hideY=e.y;
}
// 家具障碍物旁自由巡飞：不是标准圆轨，半径/方向/速度会慢慢变化，逗留一阵后离开并进入冷却
function attachObstacleRoam(e){
  const obs=window.__roomObstacles||[];
  if(!obs.length)return false;
  const S=CONFIG.stealth;
  const counts=obs.map(o=>enemies.reduce((c,q)=>c+(q&&!q.dead&&q._roamObs===o?1:0),0));
  const min=Math.min(...counts);
  if(min>=2)return false;
  const pool=obs.filter((o,i)=>counts[i]===min);
  const ob=pool[Math.floor(Math.random()*pool.length)];
  if(!ob)return false;
  e._roamObs=ob;
  e._roamAng=Math.atan2(e.y-ob.y,e.x-ob.x);
  e._roamDir=Math.random()<0.5?-1:1;
  e._roamR=ob.r+24+Math.random()*42;
  e._roamRPhase=Math.random()*6.2832;
  e._roamT=S.roamTimeMin+Math.random()*(S.roamTimeMax-S.roamTimeMin);
  e._roamSpd=S.roamSpeedMin+Math.random()*(S.roamSpeedMax-S.roamSpeedMin);
  e._roamTurn=0.6+Math.random()*1.1;
  e._roamCool=0;
  e.phase=e.age;
  return true;
}
function updateObstacleRoam(e,dt){
  const ob=e._roamObs,S=CONFIG.stealth;
  e._roamTurn=(e._roamTurn||0)-dt;
  if(e._roamTurn<=0){
    e._roamTurn=0.7+Math.random()*1.5;
    if(Math.random()<0.42)e._roamDir=-(e._roamDir||1);
    e._roamR=ob.r+20+Math.random()*46;
    e._roamSpd=S.roamSpeedMin+Math.random()*(S.roamSpeedMax-S.roamSpeedMin);
  }
  const rr=e._roamR||ob.r+38;
  e._roamAng=(e._roamAng||0)+(e._roamDir||1)*((e._roamSpd||32)/Math.max(30,rr))*dt;
  const wob=Math.sin(e.age*1.7+(e._roamRPhase||0))*9;
  const tx0=Math.max(62,Math.min(898,ob.x+Math.cos(e._roamAng)*(rr+wob)));
  const ty0=Math.max(136,Math.min(438,ob.y+Math.sin(e._roamAng)*(rr+wob)*0.82));
  const tp=gunSafePoint(tx0,ty0),tx=tp.x,ty=tp.y;
  const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy)||1;
  const spd=Math.min((e._roamSpd||32)*1.3,d/Math.max(dt,1e-3));
  e.x+=dx/d*spd*dt;e.y+=dy/d*spd*dt;
  e.hideX=e.x;e.hideY=e.y;
}

// 停电夜暗处小蚊：复用家蚊(0)/花蚊(1)/装甲蚊(2)/炸弹蚊(3)/极细小蚊(13)；伪装蚊(12)改为开局静态布置，不在此生成。
// 大多潜伏或游荡，少数（攻击型花蚊）会扑人；移动大了才出声纹，可循声追踪。
function spawnDarkBug(w,t,attacker){
  const S=CONFIG.stealth;
  let type=[0,1,2,3,4,12,13].includes(t)?t:0;
  if(type===12){type=0;t=0;}   // 伪装蚊改为开局静态布置，波次里的 12 用家蚊顶替，保证真蚊数量与目标一致
  let hp=1,dAmp=0.82+Math.random()*0.42,dSpd=0.82+Math.random()*0.45;
  let mvDur=0.85+Math.random()*0.35,firstMul=1;
  if(type===0){dAmp=0.78+Math.random()*0.32;dSpd=0.9+Math.random()*0.28;}
  else if(type===1){dAmp=1.42+Math.random()*0.58;dSpd=1.48+Math.random()*0.52;mvDur=0.5+Math.random()*0.22;firstMul=0.82;}
  else if(type===4){dAmp=1.3+Math.random()*0.4;dSpd=1.4+Math.random()*0.45;mvDur=0.55+Math.random()*0.2;firstMul=0.8;}
  else if(type===2){hp=2;dAmp=0.58+Math.random()*0.24;dSpd=0.68+Math.random()*0.2;mvDur=1.08+Math.random()*0.32;firstMul=1.2;}
  else if(type===3){dAmp=0.76+Math.random()*0.3;dSpd=0.92+Math.random()*0.26;}
  else if(type===12){dAmp=0.5+Math.random()*0.2;dSpd=0.5+Math.random()*0.2;firstMul=2.2;}   // 玩具蚊：几乎不动，静静蹲在暗处冒充真蚊
  else if(type===13){dAmp=0.9+Math.random()*0.35;dSpd=1.05+Math.random()*0.3;mvDur=0.55+Math.random()*0.2;firstMul=0.7;} // 极细小蚊：飘忽游荡、常换位
  let noise=null;
  if(attacker)noise=null;
  else if(type===12||type===13)noise=null;   // 玩具/极小蚊不靠近发声物，免得混淆
  else noise=pickNoiseForBug();
  const h=stealthHideSpot();
  const e={x:h.x,y:h.y,type,hp,age:Math.random()*2.2,phase:Math.random()*6.2832,
    state:'hide',clock:0,rest:0,sense:0,senseR:0,escDelay:99,escSpeed:0,evadeDist:0,br:w.biteR,speed:0,
    hideX:h.x,hideY:h.y,_dark:true,
    _localT:0,_dAmp:dAmp,_dSpd:dSpd,
    _cloak:false,_glint:0,
    moveT:(S.firstMoveMin+Math.random()*(S.firstMoveMax-S.firstMoveMin))*firstMul,
    _moving:false,_mv:0,_mvDur:mvDur,_mvFromX:h.x,_mvFromY:h.y,_mvToX:h.x,_mvToY:h.y,
    _ripple:0,_rippleMax:CONFIG.gun.rippleTime,
    _noise:noise,_roamObs:null,_roamCool:0,
    jukeDir:1,jukeT:0,bite:false};
  if(noise)initFlyBy(e);
  else if(!attacker&&(type===0||type===1||type===2||type===3||type===4)&&(window.__roomObstacles||[]).length){
    if(Math.random()<0.72)attachObstacleRoam(e);
    else e._roamCool=2.5+Math.random()*4.5;
  }
  if(attacker){
    e._attacker=true;e._atkMode='idle';e._atkWarnT=4.5+Math.random()*2.5;
  }
  // 停电夜炸弹蚊：不咬人、不占杀蚊硬指标，算额外补充量（不打也能过关）
  if(type===3&&window.__gunMode){e._bonus=true;}
  enemies.push(e);
}

// 有障碍物的关卡：部分普通蚊子会把障碍物当作中途落脚点，靠近并绕着它飞一会儿再去叮咬
function attachObstacleTrip(e){
  const obs=window.__obstacles||[];
  if(!obs.length||Math.random()>0.7)return;
  const ob=obs[Math.floor(Math.random()*obs.length)];
  if(!ob||!isFinite(ob.x)||!isFinite(ob.y))return;
  e._obs=ob;
  e._obsR=(ob.r||24)+20+Math.random()*12;
  e._obsA=Math.atan2(e.y-ob.y,e.x-ob.x);
  e._obsDir=Math.random()<0.5?-1:1;
  e._obsT=1.7+Math.random()*1.3;
  e._obsNear=false;
  e._obsPh=Math.random()*6.2832;
}
function updateObstacleTrip(e,dt,spd){
  const ob=e._obs;
  if(!ob||e.state!=='approach')return false;
  const cx=v=>Math.max(56,Math.min(904,v)),cy=v=>Math.max(96,Math.min(460,v));
  let tx,ty;
  if(!e._obsNear){
    const a=Math.atan2(e.y-ob.y,e.x-ob.x);
    tx=cx(ob.x+Math.cos(a)*e._obsR);
    ty=cy(ob.y+Math.sin(a)*e._obsR*0.85);
    e._obsA=a;
    const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy)||1,st=Math.min(d,spd*1.7*dt);
    e.x+=dx/d*st;e.y+=dy/d*st;
    if(d<=16)e._obsNear=true;
    return true;
  }
  e._obsT-=dt;
  const a=(e._obsA||0)+e._obsDir*dt*(1.25+0.22*Math.sin(e.age*2.2+(e._obsPh||0)));
  e._obsA=a;
  tx=cx(ob.x+Math.cos(a)*e._obsR);
  ty=cy(ob.y+Math.sin(a)*e._obsR*0.85);
  const dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy)||1,st=Math.min(d,spd*1.45*dt);
  e.x+=dx/d*st;e.y+=dy/d*st;
  if(e._obsT<=0)e._obs=null;
  return true;
}
function spawnMosquito(waveIdx,plan,forceT){
  const w=plan[waveIdx];
  const rawT=forceT!=null?forceT:((w.seq&&w.seq.length)?w.seq[Math.min(Math.max(0,waveSpawned-1),w.seq.length-1)]:pickType(w.mix));
  window.recordNightBug?.(rawT===12?0:(rawT===11?1:rawT));
  // seq 里的 11 只是「会主动扑人叮咬」的标记：实际复用已有的花蚊/分裂蚊，不新增蚊种
  const attacker=rawT===11;
  const t=attacker?(Math.random()<0.6?1:4):rawT;
  if(t===6){spawnCluster(waveIdx,plan,w);return;}
  if(window.__gunMode&&(window.__noBiteLevel||window.__blackout)){spawnDarkBug(w,t,attacker);return;}
  let hp=1,speed=CFG.houseSpeed,senseR=CFG.senseRadius,escDelay=CFG.escapeDelay,escSpeed=CFG.escapeSpeed,evadeDist=CFG.evadeDistance,br=w.biteR;
  if(t===1){
    speed=CFG.flowerSpeed;
    senseR=CFG.senseRadius*1.65;
    escDelay=CFG.escapeDelay*0.34;
    escSpeed=CFG.escapeSpeed*1.35;   // 躲避冲刺(约155，略低于手掌170)：有明显闪开感，但仍能收网追上
    evadeDist=CFG.evadeDistance*1.15;
  }
  else if(t===2){hp=2;speed=CFG.houseSpeed*0.78;senseR=CFG.senseRadius*0.62;escDelay=CFG.escapeDelay*2.4;escSpeed=CFG.escapeSpeed*0.72;evadeDist=CFG.evadeDistance*0.55;}
  else if(t===3){speed=CFG.houseSpeed*1.0;}
  else if(t===5){hp=1;speed=CFG.houseSpeed*0.9;senseR=CFG.senseRadius;escDelay=9;escSpeed=CFG.houseSpeed;evadeDist=8;}
  const start=edgePoint(56);
  const e={x:start.x,y:start.y,type:t,hp,maxHp:hp,age:0,phase:Math.random()*8,state:'enter',rest:0,sense:0,senseR,escDelay,escSpeed,evadeDist,br,waveIdx,speed,jukeDir:Math.random()<0.5?-1:1,jukeT:0.2+Math.random()*0.35};

  if(t===5){
    // 吊钟蚊：从上方画面外飞入，之后悬在高处小幅轻晃；不飞向客户、不叮人，靠定时响铃放声波扣睡眠
    const P=CONFIG.pendulum;
    e.state='enter';
    e._enterNext='swing';
    const bdP=window.__sceneId==='bedroom';
    e.baseX=bdP?210+Math.random()*570:185+Math.random()*590;   // 左右留出摆幅
    e.baseY=bdP?152+Math.random()*110:112+Math.random()*120;   // 卧室避开顶部 HUD 遮挡区
    if(bdP){e.x=start.x;e.y=start.y;}
    else{e.x=start.side==='top'?start.x:e.baseX;e.y=start.side==='top'?start.y:-(56+Math.random()*24);}
    e._enterToX=e.baseX;e._enterToY=e.baseY;
    e._enterSpeed=195+Math.random()*35;
    e.ringing=0;
    e._ringStart=P.firstRing+Math.random()*2.2;
    e.ringT=e._ringStart;
    e.phase=0;
  } else if(forceT==null && w.gapSlot===waveSpawned && window.__gaps?.length && (t===0 || t===1)){
    // 窄缝埋伏：先从最近的画面外飞进缝里休息几秒，之后才飞出来
    const gaps=window.__gaps;
    const gi=waveIdx%gaps.length;
    const g=gaps[gi];
    const rot=g.rot!=null?g.rot:Math.atan2(g.y-CONFIG.hook.anchorY,g.x-CONFIG.hook.anchorX)+Math.PI/2;
    const off=(Math.random()*2-1)*g.w*0.15;
    e._gap=g;e.state='enter';
    e._enterNext='gap';
    e._gapRest=3.4+Math.random()*2.8;
    e._gapBaseX=g.x+Math.cos(rot)*off;
    e._gapBaseY=g.y+Math.sin(rot)*off;
    if(g.x<480&&window.__sceneId!=='river'){e.x=-56;e.y=Math.max(56,Math.min(380,e._gapBaseY+(Math.random()-.5)*60));}
    else{e.x=1016;e.y=Math.max(56,Math.min(380,e._gapBaseY+(Math.random()-.5)*60));}
    e._enterToX=e._gapBaseX;e._enterToY=e._gapBaseY;
    e._enterSpeed=210+Math.random()*40;
    e.phase=Math.random()*6.2832;
    if(t===1||t===3){e._fragEligible=true;fragRoll(e);}
  } else {
    // 普通蚊：从四面任意边缘飞入，进入可活动区域后再开始正常飞向客户
    e.state='enter';
    e._enterToX=90+Math.random()*780;
    e._enterToY=158+Math.random()*200;
    e._enterSpeed=Math.min(230,Math.max(150,speed*2.2));
    // 有障碍物的关卡：多数蚊子会先绕去障碍物附近停留一会儿，再飞向客户
    attachObstacleTrip(e);
    if(t===1||t===3){e._fragEligible=true;fragRoll(e);}
  }
  enemies.push(e);
}

// 黑白判定：白色区域=露肤区，既是蚊子目的地也是误伤范围。无蒙版时回退到圆形皮肤/手臂。
function maskOn(){return window.__maskActive!==false;}
function inSkin(px,py){const s=window.__skin;if(maskOn()&&s&&s.ready){const r=s.hit(px,py);if(r!==null)return r;}return Math.hypot(px-skin.x,py-skin.y)<skin.r||Math.hypot(px-arm.x,py-arm.y)<arm.r;}
function inSkinCircle(px,py,r){const s=window.__skin;if(maskOn()&&s&&s.ready&&s.hit(px,py)!==null)return s.hitCircle(px,py,r);return Math.hypot(px-skin.x,py-skin.y)<skin.r+r||Math.hypot(px-arm.x,py-arm.y)<arm.r+r;}
function skinSample(){
  if(maskOn() && window.__skin?.ready){
    // 河边垂手在大摇杆旁。保留完整误伤轮廓，避开控件下的落点。
    for(let i=0;i<10;i++){
      const p=window.__skin.sample();
      if(!p)break;
      if(window.__sceneMask!=='river' || p.x>210 || p.y<350)return p;
    }
  }
  // 无蒙版回退：头和手臂都是落点，避免只叮头
  const c=Math.random()<0.42?arm:skin;
  const a=Math.random()*6.2832,d=Math.random()*Math.max(4,c.r*0.55);
  return {x:c.x+Math.cos(a)*d,y:c.y+Math.sin(a)*d};
}

// 群聚小蚊群体调度：中心在天上缓慢巡游绕飞；定时派 2 只俯冲攻击，有时整群一起下冲再拉升。
function updateFlocks(dt){
  let activeDivers=0;
  for(const F of flocks)for(const m of F.members)if(!m.dead&&m._flockDive)activeDivers++;
  for(let fi=flocks.length-1;fi>=0;fi--){
    const F=flocks[fi];
      F.members=F.members.filter(m=>!m.dead);
    if(!F.members.length){flocks.splice(fi,1);continue;}
    if(F._scatterT>0)F._scatterT=Math.max(0,F._scatterT-dt);
    F.ang+=F.spin*dt*(F.mode==='swoop'?2.3:1);
    if(F.mode==='enter'){
      F.enterT+=dt;
      const k=Math.min(1,F.enterT/F.enterDur);
      const ease=k*k*(3-2*k);
      F.cx=F.fromX+(F.toX-F.fromX)*ease;
      F.cy=F.fromY+(F.toY-F.fromY)*ease;
      if(k>=1){F.mode='orbit';F.tx=F.toX;F.ty=F.toY;F.wayT=1.4+Math.random()*1.4;F.diveT=2.6+Math.random()*2.0;}
      continue;
    }
    if(F.mode==='swoop'){
      F.swoopT+=dt;
      const HALF=0.85,DUR=2.0;
      const k=F.swoopT<HALF?F.swoopT/HALF:Math.max(0,1-(F.swoopT-HALF)/(DUR-HALF));
      const ease=k*k*(3-2*k);
      F.cx=F.fromX+(F.toX-F.fromX)*ease;
      F.cy=F.fromY+(F.toY-F.fromY)*ease;
      // 整群急速俯冲到客户近旁：掠过时带走一点睡眠（每段俯冲只结算一次）
      if(!F._swoopHit&&F.swoopT>=HALF*0.82){
        F._swoopHit=true;
        const near=Math.hypot(F.cx-skin.x,F.cy-skin.y)<230;
        if(near&&sleep>0){
          const loss=2;
          sleep=Math.max(0,sleep-loss);
          window.__flockSleepLost=(window.__flockSleepLost||0)+loss;
          fx.push({x:F.cx,y:F.cy,vx:0,vy:-18,life:.8,maxLife:.8,popup:'蚊群俯冲 睡眠 -'+loss,red:true,small:true});
        }
      }
      if(F.swoopT>=DUR){F.mode='orbit';F.tx=F.fromX;F.ty=F.fromY;F.wayT=1.2+Math.random()*1.6;}
    }else{
      F.wayT-=dt;
      if(F.wayT<=0||Math.hypot(F.tx-F.cx,F.ty-F.cy)<12){
        F.tx=window.__sceneId==='river'?380+Math.random()*460:150+Math.random()*660;
        F.ty=window.__sceneId==='river'?168+Math.random()*72:112+Math.random()*100;
        F.wayT=1.8+Math.random()*2.2;
      }
      const dx=F.tx-F.cx,dy=F.ty-F.cy,d=Math.hypot(dx,dy)||1,step=18*dt;
      F.cx+=dx/d*Math.min(step,d);F.cy+=dy/d*Math.min(step,d);
      F.diveT-=dt;
      const orbiters=F.members.filter(m=>!m._hooked&&m.state==='flock');
      if(F.diveT<=0){
        if(activeDivers>0){F.diveT=0.7+Math.random()*0.6;}
        else if(orbiters.length>=4){
          F.diveT=3.2+Math.random()*2.0;
          const divers=orbiters.slice().sort(()=>Math.random()-.5).slice(0,2);
          for(const m of divers){
            m.state='approach';m.clock=0;m.rest=0;m.sense=0;m._flockDive=true;
            m.tgt=skinSample();m._tgtAge=0;
          }
          activeDivers+=divers.length;
          if(Math.random()<0.5){
            F.mode='swoop';F.swoopT=0;F._swoopHit=false;F.fromX=F.cx;F.fromY=F.cy;
            const aim=(divers[0]&&divers[0].tgt)||skinSample();
            F.toX=Math.max(140,Math.min(820,aim.x));
            F.toY=Math.max(235,Math.min(335,aim.y-78));
          }
        }
      }
    }
  }
}

// 波次切换：每波清空后固定休整 1.3 秒，不做任何暴怒期特殊补怪。
function beginIntermission(finishedWi,plan){
  if(intermission)return;
  intermission=true;wave=finishedWi+1;
  say('第'+(finishedWi+1)+'波清空！稍作休整，下一波即将到来');
  interTimer=setTimeout(()=>{
    interTimer=null;
    if(!running){intermission=false;return}
    wi=finishedWi+1;waveSpawned=0;intermission=false;
    spawn=plan[wi].interval;
    wave=wi+1;saidWaveTag=false;
    rageFillSpawned=false;
  },1300);
}

const baseReset=reset;reset=function(){
  baseReset();hitStop=0;impact=0;pid=null;stickOX=null;stickOY=null;spawned=0;toolMoving=false;prevHandX=null;prevHandY=null;
  clearTimeout(interTimer);interTimer=null;
  wi=0;wave=1;waveSpawned=0;intermission=false;saidWaveTag=false;flocks=[];flyByWave=-1;flyByCount=0;
  rageFill=0;rageFillT=0;rageFillSpawned=false;
  window.__gapSeq=0;window.__gapCaught=0;window.__fragileBroken=0;window.__fragileComp=0;window.__waveHits=0;window.__bombsDefused=0;
  window.__noiseHits=0;window.__noiseSleepLost=0;window.__rippleGateUntil=0;window.__atkGateUntil=0;
  window.__decoyHooked=0;
  if(window.__fragiles)window.__fragiles.forEach(f=>{f.broken=false;});
  if(window.__noises)window.__noises.forEach(n=>{n.lastHit=-99;n.flashUntil=0;});
  if(window.__hiddenItems)window.__hiddenItems.forEach(h=>{h.found=false;h._t=0;});
  fragDropLeft=(window.__fragDrops?1:0);   // 每次通关（成功或失败）带走的碎片；复玩可继续攒
  if(window.__skinSetMode)window.__skinSetMode(window.__sceneMask||'init');
  const knob=$('#knob');if(knob)knob.style.transform='';
  // 停电夜：开局就在沙发/货架上布置静止的伪装蚊（真假蚊外观一致、不算击杀目标，不占波次配额）
  window.__decoySeq=0;
  if((window.__gunMode&&window.__blackout)||window.__hookMode){
    const spots=window.__decoySpots||[];
    for(const s of spots){ if(!isFinite(s.x))continue;
      const dark=!!window.__gunMode;
      window.recordNightBug?.(12);
      enemies.push({x:s.x,y:s.y,type:12,hp:1,age:Math.random()*3,phase:Math.random()*6.2832,
        state:dark?'hide':'static',clock:0,rest:0,sense:0,senseR:0,escDelay:99,escSpeed:0,evadeDist:0,br:6,speed:0,
        hideX:s.x,hideY:s.y,_dark:dark,_staticDecoy:true,toyType:s.toyType??0,_localT:0,_dAmp:0,_dSpd:0,_cloak:false,_glint:0,
        moveT:1e9,_moving:false,_mv:0,_mvDur:1,_ripple:0,_rippleMax:CONFIG.gun.rippleTime,_noise:null,_roamObs:null,_roamCool:1e9,jukeDir:1,jukeT:0,bite:false});
    }
  }
  const gunLimit=window.__levelTimeLimit||90;
  const gunTotal=(window.__LEVEL_REQUIRED&&window.__LEVEL_REQUIRED[window.__currentChapter])||(window.__LEVEL_TOTALS&&window.__LEVEL_TOTALS[window.__currentChapter])||12;
  window.__bonusKills=0;
  const gunChapter=window.__currentChapter||window.__currentLevel;
  const gunSay=(gunChapter===11)
    ?'老巷的夜灯又亮了 · 豆豆说，关了灯，还有一点光在陪他捉迷藏'
    :(gunChapter===10
      ?'河畔射击夜：'+gunLimit+' 秒清光 '+gunTotal+' 只 · 点准星开镜看清暗处的蚊子再点射；群聚小蚊整群俯冲时连射'
      :(gunChapter===19
        ?'凌晨两点：'+gunLimit+' 秒清光 '+gunTotal+' 只 · 伪装蚊和小脏点更多了，先开镜扫一圈定位；装甲蚊要补一枪'
        :'全城熄灯：'+gunLimit+' 秒清光 '+gunTotal+' 只 · 点「瞄」开镜辨真假、看细小蚊（耗能）· 打空会惊飞附近蚊子；炸弹蚊不咬人，别在客户或发声物旁引爆'));
  const beatSay='推摇杆选亮起的装置 · 收缩环落圈时按「拍」· 拍错或漏拍会吵醒音乐人';
  say(window.__beatMode?beatSay:window.__gunMode?gunSay:window.__hookMode?'摇杆慢调捕蚊钩角度，按「钩」伸出；钩中自动拖回，别碰易碎品':'微推慢移，推满快移；红环预警后才会吸血');
};
const baseAttack=attack;attack=function(){
  baseAttack();
  if(running&&sleep<=0)end(false);
  if(running&&!window.__hookMode&&!window.__gunMode&&!window.__beatMode){const r=radius();for(const e of enemies){if(!e.dead&&e.type===2&&Math.hypot(e.x-hand.x,e.y-hand.y)<r+8){e._flash=.55;}}}
};

// 夜视蚊枪打偏：惊飞附近蚊子换位置躲藏
window.__startleMosquito=function(e,sx,sy){
  if(!e||e.dead||e._hooked)return false;
  if(e.type===5||e.type===6)return false;
  for(let i=0;i<16;i++){
    const away=Math.atan2(e.y-sy,e.x-sx);
    const a=away+(Math.random()-.5)*1.9, d=130+Math.random()*120;
    let x=Math.max(78,Math.min(884,e.x+Math.cos(a)*d));
    let y=Math.max(150,Math.min(408,e.y+Math.sin(a)*d*0.8));
    if(gunUiBlocked(x,y))continue;
    if(Math.hypot(x-sx,y-sy)<96)continue;
    if(Math.hypot(x-skin.x,y-skin.y)<skin.r+46||Math.hypot(x-arm.x,y-arm.y)<arm.r+42)continue;
    let bad=false;
    for(const n of (window.__noises||[]))if(Math.hypot(x-n.x,y-n.y)<n.r+44){bad=true;break;}
    if(bad)continue;
    for(const o of enemies){if(o===e||o.dead||!o._dark)continue;const ox=o.hideX!=null?o.hideX:o.x,oy=o.hideY!=null?o.hideY:o.y;if(Math.hypot(x-ox,y-oy)<84){bad=true;break;}}
    if(bad)continue;
    if(e._dark){
      const S=CONFIG.stealth;
      e.state='startled';e._st=0;e._stDur=CONFIG.gun.scareDuration+Math.random()*0.12;
      e._stX=e.x;e._stY=e.y;e._stToX=x;e._stToY=y;
      e.hideX=x;e.hideY=y;e.tgt=null;e.bite=false;e.clock=0;
      e._moving=false;e._mv=0;e._glint=S.glintTime||0.5;
      e._noise=null;e._roamObs=null;e._roamCool=S.roamCoolMin+Math.random()*(S.roamCoolMax-S.roamCoolMin);
      if(e._attacker){e._atkMode='idle';e._atkWarnT=5+Math.random()*3;}
      stealthPulse(e,Math.max(CONFIG.gun.rippleTime,e._stDur+0.12));
    }else{
      e.state='evade';e.clock=0;e.sense=0;e.evadeX=x;e.evadeY=y;e.tgt=null;e._gap=null;
    }
    return true;
  }
  return false;
};

update=function(dt){
  if(!running||paused)return;
  const pdt=dt*(window.__playerDtScale||1);
  const v=motion();
  if(!window.__hookMode&&!window.__gunMode&&!window.__beatMode){
    const moveMul=(window.__toolMods&&window.__toolMods.hand&&window.__toolMods.hand.moveMul)||1;
    hand.x=Math.max(24,Math.min(936,hand.x+v.x*CFG.speed*moveMul*pdt));
    hand.y=Math.max(112,Math.min(470,hand.y+v.y*CFG.speed*moveMul*pdt));
    if(prevHandX!==null){handSpeed=Math.hypot(hand.x-prevHandX,hand.y-prevHandY)/Math.max(dt,1e-4);toolMoving=handSpeed>CFG.evadeSpeed;}
    prevHandX=hand.x;prevHandY=hand.y;
  }else{
    toolMoving=false;handSpeed=0;prevHandX=null;prevHandY=null;
  }
  cool=Math.max(0,cool-pdt);flash=Math.max(0,flash-pdt);
  t+=dt;
  updateFlocks(dt);
  const plan=window.__beatMode?null:planOf();
  if(!window.__beatMode)window.__waveTotal=plan.length;
  if(plan){
    if(!saidWaveTag){saidWaveTag=true;say('第'+(wi+1)+'波：'+plan[wi].tag);}
    if(!intermission){
      const w=plan[wi];
      const cap=w.maxAlive||CONFIG.waves.maxAlive;
      const liveN=enemies.reduce((n,e)=>n+(e.dead||e._staticDecoy||e._bonus?0:1),0);   // 伪装蚊/额外补充的炸弹蚊不算存活目标，避免卡住清场
      if(waveSpawned<w.n){
        spawn-=dt;
        if(spawn<=0&&liveN<cap){spawn=w.interval;waveSpawned++;spawnMosquito(wi,plan);}
      }else if(liveN===0){
        // 暴怒兜底：清空时还在「杀红了眼」，正常补 2-3 只从边缘飞入，不突现、不成群（每波只兜一次）
        if(!rageFillSpawned&&!rageFill&&window.__rageInfo&&window.__rageInfo.active){
          rageFillSpawned=true;
          rageFill=2+(Math.random()<0.5?0:1);
          rageFillT=0.2;
          say('再守一下——还有几只顺着味道飞进来');
        }
        if(rageFill>0){
          rageFillT-=dt;
          if(rageFillT<=0){
            rageFillT=0.4+Math.random()*0.3;rageFill--;
            const pref=[0,1,2].filter(t=>w.mix.some(m=>m[0]===t));
            spawnMosquito(wi,plan,pref.length?pref[(Math.random()*pref.length)|0]:0);
          }
        }else if(wi>=plan.length-1){end(true);} else {beginIntermission(wi,plan);}
      }
    }
  }
  const frozen=t<(window.__freezeUntil||0);const netted=t<(window.__netUntil||0);
  for(const e of enemies){
    if(e.dead)continue;
    if(frozen)continue;
    if(e._hooked){e.bite=false;continue;}
    if(e._staticDecoy&&!e._dark){e.bite=false;e.x=e.hideX;e.y=e.hideY;if(e._reveal>0)e._reveal=Math.max(0,e._reveal-dt);continue;}   // 钩爪关伪装蚊：钉死在陈设上装真蚊，不动
    if(e._stun>0){e._stun=Math.max(0,e._stun-dt);e.bite=false;if(e.state==='bite'){e.state='approach';e.clock=0;}continue;}
    if(e._stuck>0){e._stuck-=dt;continue;}

    // —— 群聚小蚊：群体绕飞状态；只有被派去俯冲的个体才走普通飞行/吸血流程 ——
    if(e.type===6&&e._flock&&e._flock._scatterT>0&&e._scT!=null&&!e._scDone){
      // 被同伴之死惊散：沿各自方向四散飞出，短暂后才重新归群
      const F=e._flock;
      e.age+=dt;e.bite=false;e.clock=0;e._scT=(e._scT||0)+dt;
      const k=Math.min(1,e._scT/0.55),ease=k*k*(3-2*k);
      e.x=e._scFromX+(e._scToX-e._scFromX)*ease;
      e.y=e._scFromY+(e._scToY-e._scFromY)*ease;
      if(k>=1){
        e._scDone=true;
        if(e.state!=='flock'){e.state='flock';e._flockDive=false;}
        e._rejoinT=e._rejoinDur||0.5;e._rejoinFrom={x:e.x,y:e.y};
      }
      continue;
    }
    if(e.type===6&&e.state==='flock'&&e._flock){
      const F=e._flock;
      e.age+=dt;e.bite=false;e.clock=0;e.rest=0;e.sense=0;
      const ang=F.ang+e.slot+Math.sin(e.age*1.5+e.phase)*0.16;
      const RR=F.orbitR*e.rad*(F.mode==='swoop'?0.6:1)+Math.sin(e.age*3.1+e.bob)*3.5;
      const px=F.cx+Math.cos(ang)*RR+Math.sin(e.age*13+e.phase)*2.6;
      const py=F.cy+Math.sin(ang)*RR*0.68+Math.cos(e.age*11+e.phase)*2.6;
      if(e._rejoinT>0){
        // 刚叮完飞回蚊群：从叮咬点平滑滑到编队位置，滑行途中不参与编队（避免瞬移）
        const k=1-Math.max(0,e._rejoinT)/(e._rejoinDur||0.5);
        const ease=k*k*(3-2*k);
        e.x=e._rejoinFrom.x+(px-e._rejoinFrom.x)*ease;
        e.y=e._rejoinFrom.y+(py-e._rejoinFrom.y)*ease;
        e._rejoinT=Math.max(0,e._rejoinT-dt);
      }else if(F.mode==='enter'){e.x=px;e.y=py;}
      else{e.x=Math.max(24,Math.min(936,px));e.y=Math.max(58,Math.min(420,py));}
      continue;
    }

    // —— 进场：从画面外飞入，到达目标后再进入各自状态 ——
    if(e.state==='enter'){
      e.age+=dt;e.bite=false;e.clock=0;e.rest=0;e.sense=0;
      const tx=e._enterToX??e.x, ty=e._enterToY??e.y;
      const dx=tx-e.x,dy=ty-e.y,dd=Math.hypot(dx,dy)||1;
      const step=Math.min(dd,(e._enterSpeed||180)*dt);
      e.x+=dx/dd*step;e.y+=dy/dd*step;
      const reached=dd<=(e._enterNext==='gap'?step:16);
      const inside=e.x>=24&&e.x<=936&&e.y>=126&&e.y<=462;
      if(e._enterNext==='swing'){
        if(reached){e.state='swing';e.age=0;e.ringT=e._ringStart??CONFIG.pendulum.firstRing;}
      }else if(e._enterNext==='gap'){
        if(reached){e.x=tx;e.y=ty;e.state='gap';e.age=0;}
      }else if(reached||inside){
        // 对门客厅：部分蚊子偶尔先停在发声物上歇一会，再起飞去叮咬
        const perches=(window.__sceneKey==='livingA'||window.__sceneKey==='livingSplit')?window.__noises:null;
        if(perches&&perches.length&&Math.random()<CONFIG.perch.chance){
          const busy=perches.filter(n=>enemies.some(o=>o!==e&&!o.dead&&o.state==='perch'&&o._perch===n));
          const free=perches.filter(n=>!busy.includes(n));
          if(free.length&&busy.length<CONFIG.perch.max){
            e._perch=free[Math.floor(Math.random()*free.length)];
            e.state='perch';e.clock=0;e.age=0;e.sense=0;e._perchLanded=false;
            e._perchT=CONFIG.perch.restMin+Math.random()*(CONFIG.perch.restMax-CONFIG.perch.restMin);
            continue;
          }
        }
        e.state='approach';e.clock=0;e.rest=0;e.sense=0;
      }
      continue;
    }

    // —— 吊钟蚊：只在高处摆荡 + 定时响铃，不索敌不叮咬 ——
    if(e.type===5){
      e.bite=false;
      e.age+=dt;
      const P=CONFIG.pendulum;
      const sw=Math.sin(e.age*P.swayFreq+e.phase);
      e.x=Math.max(50,Math.min(910,(e.baseX??e.x)+sw*P.swayRange));
      e.y=(e.baseY??e.y)+Math.cos(e.age*P.swayFreq*0.8+e.phase)*12;
      if(e.ringing>0){
        e.ringing=Math.max(0,e.ringing-dt);
        if(e.ringing<=0){
          e.ringing=0;
          e.ringT=P.ringInterval+Math.random()*1.5;
          sleep=Math.max(0,sleep-P.waveSleep);
          window.__waveHits=(window.__waveHits||0)+1;
          say('吊钟蚊的铃声响了！客户被吵到：睡眠 -'+P.waveSleep);
          fx.push({x:skin.x,y:skin.y,vx:0,vy:-20,life:.9,maxLife:.9,popup:'睡眠 -'+P.waveSleep,red:true});
          fx.push({x:skin.x,y:skin.y,vx:0,vy:0,life:.55,maxLife:.55,warn:true});
          try{ if(typeof tone==='function')tone(180); }catch(err){}
        }
      }else{
        e.ringT=(e.ringT??P.firstRing)-dt;
        if(e.ringT<=0){
          e.ringing=P.ringWindup;
          try{ if(window.__bellTone)window.__bellTone(); }catch(err){}
          say('吊钟蚊开始晃铃！在声波扩散前钩中它可以打断');
        }
      }
      continue;
    }

    // —— 窄缝里的蚊子：先在缝中休息，过几秒才飞出来 ——
    if(e._gap&&e.state==='gap'){
      e.age+=dt;e.bite=false;
      e._gapRest=(e._gapRest??0)-dt;
      e.x=e._gapBaseX+Math.sin(e.age*2.6+e.phase)*3;
      e.y=e._gapBaseY+Math.cos(e.age*2.1+e.phase)*2;
      if(e._gapRest<=0){e.state='approach';e._gap=null;e.sense=0;e.clock=0;}
      continue;
    }

    // —— 停在不能拍的物品上的蚊子（对门客厅）：先平滑飞落到物品上，停一会再飞走 ——
    if(e.state==='perch'&&e._perch){
      e.age+=dt;e.bite=false;e.clock=0;e.rest=0;e.sense=0;
      const ob=e._perch;
      if(!e._perchLanded){
        // 平滑飞向落点：不瞬移，避免「突然被吸附」的突兀感
        const dx=ob.x-e.x,dy=ob.y-e.y,dd=Math.hypot(dx,dy)||1,st=Math.min(dd,180*dt);
        e.x+=dx/dd*st;e.y+=dy/dd*st;
        if(dd<=6){e._perchLanded=true;e.age=0;}
      }else{
        e.x=ob.x+Math.sin(e.age*2.2+e.phase)*2;
        e.y=ob.y+Math.cos(e.age*1.7+e.phase)*1.5;
        e._perchT=(e._perchT||0)-dt;
        if(e._perchT<=0){
          e._perch=null;e._perchLanded=false;e.state='approach';e.clock=0;e.rest=0.2;e.tgt=null;
          const a=Math.random()*6.2832,sp=70;
          fx.push({x:e.x,y:e.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:.3,maxLife:.3,color:'#cfe0d3'});
        }
      }
      continue;
    }

    // —— 被打偏的枪声惊飞：短促换位到新的躲藏点 ——
    if(e.state==='startled'){
      e.age+=dt;e.bite=false;e.clock=0;
      if(e._ripple>0)e._ripple=Math.max(0,e._ripple-dt);
      e._st=(e._st||0)+dt;
      const k=Math.min(1,e._st/(e._stDur||CONFIG.gun.scareDuration));
      const ease=k*k*(3-2*k);
      e.x=e._stX+(e._stToX-e._stX)*ease;
      e.y=e._stY+(e._stToY-e._stY)*ease;
      if(k>=1){
        e._st=0;
        if(e._dark){
          const S=CONFIG.stealth;
          e.hideX=e._stToX;e.hideY=e._stToY;e.x=e.hideX;e.y=e.hideY;
          e.state='hide';e._localT=0;e.tgt=null;
          e._moving=false;e._mv=0;e.moveT=S.moveMin+Math.random()*(S.moveMax-S.moveMin);
          if(e.type===1)e.moveT*=0.72;else if(e.type===2)e.moveT*=1.25;
          e._glint=S.glintTime||0.5;
        }else{
          e.state='approach';e.clock=0;e.rest=0.35;e.tgt=null;
        }
      }
      continue;
    }

    // —— 停电夜暗处小蚊：会飞的偶尔飞过发声物（出圈才可打）；大多潜伏游荡；攻击型花蚊预警后扑人 ——
    if(e._dark&&e.state==='hide'){
      e.age+=dt;e.bite=false;e.clock=0;e.rest=0;e.sense=0;
      const S=CONFIG.stealth;
      if(e._ripple>0)e._ripple=Math.max(0,e._ripple-dt);
      if(e._glint>0)e._glint=Math.max(0,e._glint-dt);
      // 会叮人的蚊（花蚊/分裂蚊复用原关卡吸血行为）：在黑暗里先响起声纹预警，再飞扑上去叮咬，
      // 让玩家能顺着声纹提前锁定、在它咬到客户前打掉；真咬上了就得冒误伤风险
      if(e._attacker){
        if(e._atkMode==='warn'){
          e.bite=false;e._warnT=(e._warnT||0)-dt;
          e._glint=Math.max(e._glint,0.12);
          if(e._warnT<=0){
            e._atkMode='dive';e._diveT=0;
            // 落点：头和手臂都可能，别只叮头
            const tgt=(Math.random()<0.42)?arm:skin;
            e._diveAng=Math.atan2(tgt.y-e.y,tgt.x-e.x);
            e._diveFromX=e.x;e._diveFromY=e.y;
            e._diveToX=tgt.x+Math.cos(e._diveAng)*tgt.r*0.6;
            e._diveToY=tgt.y+Math.sin(e._diveAng)*tgt.r*0.6;
          }
          continue;
        }
        if(e._atkMode==='dive'){
          e.bite=false;e._diveT=(e._diveT||0)+dt;
          const k=Math.min(1,e._diveT/0.36), ease=k*Math.sqrt(k);
          e.x=e._diveFromX+(e._diveToX-e._diveFromX)*ease;
          e.y=e._diveFromY+(e._diveToY-e._diveFromY)*ease;
          if(k>=1){
            e._atkMode='bite';e._atkBiteT=0;e.bite=true;e.hideX=e.x;e.hideY=e.y;
            e._biteRipT=0;
            window.__bites=(window.__bites||0)+1;
            if(!window.__biteTaught){window.__biteTaught=true;say('它咬上了！看到红圈就开枪——正中才不会误伤客户');}
          }
          continue;
        }
        if(e._atkMode==='bite'){
          e.bite=true;e._atkBiteT=(e._atkBiteT||0)+dt;
          // 咬在身上时持续发声纹（声音），配合红环提示位置
          e._biteRipT=(e._biteRipT||0)-dt;
          if(e._biteRipT<=0){stealthPulse(e,0.7);e._biteRipT=0.6;}
          const kidBite=e.type===4&&e._splitChild;
          const SPd=CONFIG.split||{};
          const atkSec=kidBite?(SPd.childBiteSeconds||1.4):CFG.biteSeconds;
          const atkDmg=kidBite?CFG.biteDamage*(SPd.childBiteDmgK||0.5):CFG.biteDamage;
          if(!netted&&!frozen)sleep-=atkDmg*dt;
          if(e._atkBiteT>=atkSec||sleep<=0){
            e._atkMode='idle';e._atkBiteT=0;e.bite=false;e._glint=S.glintTime||0.5;
            e._atkWarnT=5+Math.random()*3;
            const h=stealthHideSpot(e.x,e.y);
            e._mvFromX=e.x;e._mvFromY=e.y;e._mvToX=h.x;e._mvToY=h.y;e._mv=0;
            e._mvDur=Math.min(1.7,Math.max(0.7,Math.hypot(h.x-e.x,h.y-e.y)/170));
            e._moving=true;e._localT=0;
            e.moveT=S.moveMin+Math.random()*(S.moveMax-S.moveMin);
            stealthPulse(e,e._mvDur+0.12);
          }
          continue;
        }
        // idle：潜伏等待，到点后只响起一声声纹（不再有 alert 音/文字）
        if(e._atkMode==='idle'){
          e._atkWarnT=(e._atkWarnT==null?4.5+Math.random()*2.5:e._atkWarnT)-dt;
          if(e._atkWarnT<=0&&!(t<(window.__atkGateUntil||0))){
            e._atkMode='warn';e._warnT=1.3;e.bite=false;
            window.__atkGateUntil=t+1.3+2.0;
            stealthPulse(e,1.35);
            continue;
          }
        }
      }
      if(e.type===12&&!e._moving){
        // 玩具蚊：几乎不漂移也不换位，静静蹲在暗处冒充真蚊（只有开镜细看才分得清）
        e.x=e.hideX;e.y=e.hideY;
      }else if(e._moving){
        e._mv=(e._mv||0)+dt;
        const k=Math.min(1,e._mv/(e._mvDur||1));
        const ease=k*k*(3-2*k);
        e.x=e._mvFromX+(e._mvToX-e._mvFromX)*ease;
        e.y=e._mvFromY+(e._mvToY-e._mvFromY)*ease;
        if(k>=1){
          e._moving=false;e._mv=0;e.x=e._mvToX;e.y=e._mvToY;
          e.hideX=e._mvToX;e.hideY=e._mvToY;e._localT=0;
          e.moveT=S.moveMin+Math.random()*(S.moveMax-S.moveMin);
          if(e.type===1)e.moveT*=0.72;else if(e.type===2)e.moveT*=1.25;
        }
      }else if(e._noise){
        // 自然飞过发声物：平时房间各处巡飞，偶尔斜穿发声物旁并继续飞走
        e._localT=(e._localT||0)+dt;
        updateFlyBy(e,dt);
      }else{
        e._localT=(e._localT||0)+dt;
        e._roamCool=Math.max(0,(e._roamCool||0)-dt);
        if(e._roamObs){
          if(e._roamT==null)e._roamT=S.roamTimeMin;
          e._roamT-=dt;
          updateObstacleRoam(e,dt);
          if(e._roamT<=0){
            e._roamObs=null;
            e._roamCool=S.roamCoolMin+Math.random()*(S.roamCoolMax-S.roamCoolMin);
            e.hideX=e.x;e.hideY=e.y;e._localT=0;e.phase=e.age;
          }
          continue;
        }
        if(!e._attacker&&e._roamCool<=0&&(window.__roomObstacles||[]).length&&Math.random()<dt*1.1){
          if(attachObstacleRoam(e))continue;
        }
        const off=stealthDrift(e,e._localT);
        e.x=e.hideX+off.x;e.y=e.hideY+off.y;
        e.moveT=(e.moveT??S.moveMin)-dt;
        if(e.moveT<=0){
          if(e.type===12){e.moveT=18+Math.random()*16;continue;}   // 玩具蚊极少挪窝，保持「像真蚊在歇息」
          const busy=enemies.some(o=>o!==e&&o._ripple>0)||t<(window.__rippleGateUntil||0);
          if(busy){
            e.moveT=0.8+Math.random()*1.4;
          }else{
            const np=stealthMoveTarget(e);
            const dist=Math.hypot(np.x-e.x,np.y-e.y);
            if(dist<S.moveDistMin*0.72){
              e.moveT=1.4+Math.random()*2.0;
            }else{
              e._mvFromX=e.x;e._mvFromY=e.y;e._mvToX=np.x;e._mvToY=np.y;
              e._mv=0;
              e._mvDur=e.type===1?0.5+Math.random()*0.22:e.type===2?1.08+Math.random()*0.32:0.85+Math.random()*0.35;
              e._moving=true;
              stealthPulse(e,Math.max(CONFIG.gun.rippleTime,e._mvDur+0.12));
              window.__rippleGateUntil=t+e._mvDur+(S.rippleGap||3.2);
            }
          }
        }
      }
      continue;
    }

    e.age+=dt;e.state??='approach';e.clock=(e.clock||0)+dt;e.rest=Math.max(0,(e.rest||0)-dt);e.bite=false;
    if(!e.tgt||(e._tgtAge||0)>7){e.tgt=skinSample();e._tgtAge=0;}
    e._tgtAge=(e._tgtAge||0)+dt;
    const target=e.tgt||skin;let dx=target.x-e.x,dy=target.y-e.y,d=Math.hypot(dx,dy)||1;
    const fly=(tx,ty,speed)=>{let xx=tx-e.x,yy=ty-e.y,dd=Math.hypot(xx,yy)||1;e.x+=xx/dd*speed*dt;e.y+=yy/dd*speed*dt;};
    const spd=e.speed||(e.type===1?CFG.flowerSpeed:CFG.houseSpeed);
    const senseR=e.senseR||CFG.senseRadius;const escDelay=e.escDelay||CFG.escapeDelay;const escSpeed=e.escSpeed||CFG.escapeSpeed;const evd=e.evadeDist||CFG.evadeDistance;
    if(e.state==='bite'){e.bite=true;
      // 群聚小蚊（type 6 本体）：只做一下短促轻叮（快速掠过），不长时间趴着吸血。
      // 按 type 判定而非 _flock 是否存在——否则某只小蚊短暂脱离群的引用（惊散/残群）时会掉进 4 秒满吸
      const flock=e.type===6;
      // 分裂子蚊：体型小，也只做短促叮咬，不再趴满 4 秒满吸红圈
      const splitKid=e.type===4&&e._splitChild;
      const SP=CONFIG.split||{};
      const bSec=flock?(CFG.flockBiteSeconds||0.8):splitKid?(SP.childBiteSeconds||1.4):CFG.biteSeconds;
      const bDmg=flock?(CFG.biteDamage*(CFG.flockBiteDmgK||0.25)):splitKid?(CFG.biteDamage*(SP.childBiteDmgK||0.5)):CFG.biteDamage;
      if(!netted)sleep-=bDmg*dt;
      if(e.clock>=bSec){
      e.clock=0;e.tgt=null;e._tgtAge=99;
      if(splitKid){
        // 子蚊叮完短促一口就飞散，不长期盘旋吸血
        e.state='approach';e.rest=1.0;
      }
      else if(e.type===6&&e._flock){
        // 飞回蚊群：开始一段可见的归队滑行，避免瞬间弹回像"消失"
        e.state='flock';e.rest=0;e.sense=0;e._flockDive=false;
        e._rejoinFrom={x:e.x,y:e.y};e._rejoinT=0.5;e._rejoinDur=0.5;
      }
      else if(flock){
        // 群聚小蚊但已不在群中（残群）：短叮完再盘旋补一口，仍不做长时满吸
        e.state='approach';e.rest=1.4;
      }
      else if(Math.random()<CFG.fleeChance){
        // 吸饱后直冲画面外逃走：朝远离客户的方向平滑飞走，不再回到场中
        const away=Math.atan2(e.y-(e.tgt?e.tgt.y:skin.y),e.x-(e.tgt?e.tgt.x:skin.x))+(Math.random()-.5)*0.9;
        e._fvx=Math.cos(away);e._fvy=Math.sin(away)*0.8;
        e.state='flee';e.age=0;e.bite=false;
        fx.push({x:e.x,y:e.y-10,vx:0,vy:-26,life:.9,maxLife:.9,popup:'吸饱溜走了',color:'#c9b7a2',small:true});
      }else{e.state='approach';e.rest=1.2;}
      continue}
      // 吸血未完成：原地继续吸血，别落入下面的移动/入肤判定（否则会被反复打回 warn，永远咬不满）
      continue
    }
    if(e.state==='warn'){if(!netted&&e.clock>=CFG.alertSeconds&&e.age>=1.2){e.state='bite';e.clock=0;window.__bites=(window.__bites||0)+1}continue}
    if(e.state==='evade'){fly(e.evadeX,e.evadeY,escSpeed);if(e.clock>=CFG.escapeSeconds){e.state='approach';e.clock=0;e.rest=e.type===1?0.5:2.2}continue}
    if(e.state==='flee'){e.bite=false;e.age+=dt;e.x+=e._fvx*CFG.fleeSpeed*dt;e.y+=e._fvy*CFG.fleeSpeed*dt;if(e.x<-70||e.x>1030||e.y<-70||e.y>600){e.dead=true;}
      // 尾巴一点挣扎摆动，飞出时看起来像在振翅远走
      e.x+=Math.sin(e.age*14+e.phase)*0.8;
      continue}
    let hd=Math.hypot(e.x-hand.x,e.y-hand.y);
    const reacts=!window.__gunMode&&!e._dark&&(e.type===1?handSpeed>CFG.evadeSpeed*0.5:toolMoving);
    if(!window.__hookMode&&!window.__gunMode&&reacts&&hd<senseR&&e.rest<=0){const rush=Math.min(3,Math.max(1,handSpeed/Math.max(1,CFG.evadeSpeed)));e.sense=(e.sense||0)+dt*rush;if(e.sense>=escDelay){e.state='evade';e.clock=0;e.sense=0;e._obs=null;let ux=(e.x-hand.x)/(hd||1),uy=(e.y-hand.y)/(hd||1);e.evadeX=Math.max(24,Math.min(936,e.x+ux*evd));e.evadeY=Math.max(88,Math.min(480,e.y+uy*evd));
      if(e.type===1){const perp=(Math.random()<0.5?-1:1)*(22+Math.random()*24);e.evadeX=Math.max(24,Math.min(936,e.evadeX-uy*perp));e.evadeY=Math.max(88,Math.min(480,e.evadeY+ux*perp));}
      continue}}else e.sense=0;
    if(!netted&&e.rest<=0&&inSkin(e.x,e.y)){e.state='warn';e.clock=0;e._obs=null;continue}
    if(updateObstacleTrip(e,dt,spd))continue;
    if(d>18)fly(target.x+(e.rest>0?-70:0),target.y+(e.rest>0?-80:0),spd);
    if(e.type===1){
      // 花蚊：随机时间切换左右，折线乱窜（不是固定正弦），叠加高频摆动——左右幅度做大，考验预判
      e.jukeT=(e.jukeT??0)-dt;
      if(e.jukeT<=0){e.jukeDir=Math.random()<0.5?-1:1;e.jukeT=CFG.flowerJukeMin+Math.random()*(CFG.flowerJukeMax-CFG.flowerJukeMin);}
      const nx=-dy/d,ny=dx/d;
      e.x+=(nx*e.jukeDir*CFG.flowerJuke+Math.sin(e.age*11+e.phase)*40)*dt;
      e.y+=(ny*e.jukeDir*CFG.flowerJuke+Math.cos(e.age*9+e.phase)*20)*dt;
      e.x=Math.max(20,Math.min(940,e.x));e.y=Math.max(55,Math.min(470,e.y));
    }
    if(e.type===6){e._flockDive=true;}
  }
  // 携带唱片碎片的蚊子：飞入停留一小会若还没被拍中，就顺着合理轨迹振翅飞出画面（不瞬移消失）
  for(let fi=enemies.length-1;fi>=0;fi--){const fe=enemies[fi];if(!fe._frag||fe.dead||fe.state==='flee')continue;fe._fragT-=dt;
    if(fe._fragT<=0&&fe.state!=='flee'){
      // 选离当前位置最近的画面边缘作为飞出方向，保持振翅远走的连贯感
      const dl=fe.x,dr=960-fe.x,dtp=fe.y,db=540-fe.y,min=Math.min(dl,dr,dtp,db);
      let vx,vy;
      if(min===dl){vx=-1;vy=(Math.random()-.5)*0.5;}
      else if(min===dr){vx=1;vy=(Math.random()-.5)*0.5;}
      else if(min===dtp){vx=(Math.random()-.5)*0.5;vy=-1;}
      else{vx=(Math.random()-.5)*0.5;vy=1;}
      fe._fvx=vx;fe._fvy=vy;fe.state='flee';fe.age=0;fe.bite=false;
    }
  }
  for(const f of fx){f.life-=dt;if(!f.line){f.x+=f.vx*dt;f.y+=f.vy*dt}}fx=fx.filter(f=>f.life>0);
  if(enemies.some(e=>e.dead))enemies=enemies.filter(e=>!e.dead);
  if(sleep<=0)end(false);
  if(!window.__beatMode){const st=$('#stats');if(st)st.textContent='第'+wave+'波 · 睡眠 '+Math.max(0,Math.ceil(sleep));}
  const cn=document.querySelector('#coinNum');if(cn&&cn.textContent!==String(coins))cn.textContent=coins;
  window.__enemyN=enemies.length;window.__wave=wave;
};

const paint=draw;draw=function(){paint();for(const e of enemies){if(e.state==='warn'){x.strokeStyle='#ffbe78';x.lineWidth=2;x.beginPath();x.arc(e.x,e.y,19,0,Math.PI*2*Math.min(1,e.clock/CFG.alertSeconds));x.stroke()}}
  // 携带唱片碎片的蚊子：背上驮着一小张黑胶唱片碎片（金色纹路 + 金色托框 + 细挂钩），一眼能认出是携带者
  // 夜视蚊枪关由 gameplay-gun.js 单独绘制，这里跳过避免重影
  if(!window.__gunMode)for(const e of enemies){if(e.dead||!e._frag)continue;
    const ph=visualTime*3+(e.phase||0);
    const bob=Math.sin(ph)*1.5;
    const px=e.x,py=e.y-14+bob;   // 碎片驮在背上方
    x.save();
    // 细挂钩：蚊背到碎片
    x.strokeStyle='rgba(255,226,150,.85)';x.lineWidth=1;x.beginPath();x.moveTo(e.x,e.y-5);x.lineTo(px,py+5);x.stroke();
    // 金色托框光晕
    const gl=x.createRadialGradient(px,py,1,px,py,10);gl.addColorStop(0,'rgba(255,226,150,.75)');gl.addColorStop(1,'rgba(255,200,110,0)');
    x.fillStyle=gl;x.beginPath();x.arc(px,py,10,0,7);x.fill();
    // 唱片碎片：黑胶盘面 + 金边
    x.translate(px,py);x.rotate(Math.sin(ph*0.5)*0.18);
    x.fillStyle='#17141c';x.strokeStyle='#ffd77a';x.lineWidth=1.4;
    x.beginPath();x.arc(0,0,6.5,0,7);x.fill();x.stroke();
    x.strokeStyle='rgba(255,206,110,.7)';x.lineWidth=0.7;
    for(const r of [2.4,4.3]){x.beginPath();x.arc(0,0,r,0,7);x.stroke();}
    x.fillStyle='#ffcf6a';x.beginPath();x.arc(0,0,1.5,0,7);x.fill();
    // 反光扫过
    const gk=Math.max(0,Math.sin(ph*0.8));
    x.strokeStyle='rgba(255,248,214,'+(0.6*gk)+')';x.lineWidth=1;
    x.beginPath();x.arc(0,0,5,-1.1,0.2);x.stroke();
    x.restore();}
};
