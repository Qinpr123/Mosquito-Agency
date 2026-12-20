// Hand-drawn presentation and event feedback for the local gameplay prototype.
const originalDraw=draw,originalAttack=attack;let impact=0,hitStop=0,visualTime=0;const originalUpdate=update;
// 武器呈现大小 / 攻击范围：以手掌原图为基准，其它按各自原图尺寸等比放大
function __imgGeo(im){return im&&im.naturalWidth?Math.sqrt(im.naturalWidth*im.naturalHeight):0;}
const __HAND_DISPLAY=80;          // 手掌在屏幕上的基准尺寸（几何平均）
const __radiusW=radius;radius=function(){const ims=window.__weaponImages||[];const hg=__imgGeo(ims[0])||100;const wi=Math.max(0,Math.min(4,window.__weaponIndex==null?0:window.__weaponIndex));const wg=__imgGeo(ims[wi])||hg;return __HAND_DISPLAY*(wg/hg)*0.42+extra+((window.__toolMods&&window.__toolMods.hand&&window.__toolMods.hand.radiusAdd)||0);};
// 打击范围：正圆（参考稿的红线圆），半径贴合手掌、略宽出手一点点
const RANGE_R=28;
// 捏图四周留白多，按肉色区放大到与手掌相当
const PINCH_BASE=__HAND_DISPLAY*1.62;
// 蚊子命中：落在范围圆内即算拍中，和画面红圈一致
window.__handHitTest=function(e){
  const rr=RANGE_R*(window.__rageInfo&&window.__rageInfo.active?1.5:1);
  return Math.hypot(e.x-hand.x,e.y-hand.y) <= rr;
};
// 范围圆是否压到客户皮肤（蒙版）；无蒙版时退回小圆
window.__handSkinHit=function(){
  const sk=window.__skin,useMask=window.__maskActive!==false&&sk&&sk.ready;
  const RR=RANGE_R*(window.__rageInfo&&window.__rageInfo.active?1.5:1);
  if(!useMask)return inSkinCircle(hand.x,hand.y,RR);
  const fr=[[0,0],[.55,0],[-.55,0],[0,.55],[0,-.55],[0,1],[0,-1],[.85,0],[-.85,0],[.6,.6],[.6,-.6],[-.6,.6],[-.6,-.6]];
  for(const [fx,fy] of fr){if(sk.hit(hand.x+fx*RR,hand.y+fy*RR))return true;}
  return false;
};
// 误伤红手印落点：取范围圆内最贴近手心的皮肤点（真正的接触点）
window.__handContact=function(){
  const sk=window.__skin,useMask=window.__maskActive!==false&&sk&&sk.ready;
  if(useMask){
    let best=null,bd=1e9;
    for(let iy=-1;iy<=1.001;iy+=0.15)for(let ix=-1;ix<=1.001;ix+=0.15){
      if(ix*ix+iy*iy>1)continue;
      const px=hand.x+ix*RANGE_R,py=hand.y+iy*RANGE_R;
      if(sk.hit(px,py)){const d=Math.hypot(px-hand.x,py-hand.y);if(d<bd){bd=d;best={x:px,y:py};}}
    }
    if(best)return best;
  }
  return {x:hand.x,y:hand.y};
};
// 捏图指尖（拇指食指交汇）在屏幕上的偏移，用于把蚊子挂到指尖带走
window.__pinchTip=function(){
  const im=window.__pinchImg;if(!im||!im.naturalWidth)return {x:0,y:0};
  const aspect=im.naturalWidth/im.naturalHeight,base=PINCH_BASE,w=base*Math.sqrt(aspect),s=w/im.naturalWidth;
  return {x:(119-im.naturalWidth/2)*s,y:(754-im.naturalHeight/2)*s};
};
let corpses=[];   // 击杀后短暂残留的尸体（会下沉并淡出）

// 每只蚊子的素材键：统一使用“原始形态”，不再区分吸血态图片
const MOSQ_FLY=['mosquito','flower','armor','bomb','split'];
const MOSQ_CORPSE=['houseCorpse','flowerCorpse','armorCorpse','bombCorpse','splitCorpse'];
// 每帧的抛光逻辑（visualTime / impact / hitStop / 尸体衰减）放在 polish-frame.js，
// 它在 iteration.js 之后加载——因为 iteration.js 会整体替换 update，写在这里的会被覆盖。
// 击杀 → 留下一具短暂尸体
const _polishDieBase=die;
die=function(e){const wasDead=e.dead;_polishDieBase(e);
  if(!wasDead&&e.dead)corpses.push({x:e.x,y:e.y,type:e.type||0,life:1.5,fall:0});};

// 重开时清空尸体
const _polishResetBase=reset;
reset=function(){_polishResetBase();corpses=[];};
attack=function(){let before=attackId,count=kills;originalAttack();if(attackId!==before){window.__lastAttackHit=(window.__hits||0)>0;impact=.55;if(kills>count){try{navigator.vibrate?.(18)}catch{}}}};
function ellipse(cx,cy,rx,ry,color){x.beginPath();x.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);x.fillStyle=color;x.fill()}
function line(points,color,width=2){x.beginPath();points.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.strokeStyle=color;x.lineWidth=width;x.lineCap='round';x.stroke()}
// 统一朝向：蚊子素材原始朝向是「头朝左」。朝向要「懒」——只有净横向移动持续同向约 0.6 秒才翻转，
// 短促左右乱窜（花蚊 juke 每 0.26~0.56 秒切向）一律保持原朝向，允许蚊子短暂倒飞。
// 无有效横向运动时沿用上次朝向。供 polish / gun / beat 共用。
function mosqFaceFlip(e, vx, vy){
  const dir=e._faceDir||-1;
  if(!isFinite(vx)||!isFinite(vy))return dir>0;
  const adx=Math.abs(vx),ady=Math.abs(vy);
  if(adx>ady*0.5&&adx>0.08){                 // 以横向为主才算「转向意图」
    const sd=vx<0?-1:1;
    e._candT=(e._cand===sd)?(e._candT||0)+1:1; // 同向累计帧数，换向即重置
    e._cand=sd;
    // 同向需持续约 36 帧(≈0.6s) 才翻转；花蚊乱窜周期短于此，不会触发
    if(e._candT>=36&&sd!==dir&&!(e._faceCool>0)){e._faceDir=sd;e._candT=0;e._faceCool=18;}
  }else{
    e._candT=Math.max(0,(e._candT||0)-0.5);   // 纵向为主/近乎不动：缓慢遗忘
  }
  if(e._faceCool>0)e._faceCool--;
  return (e._faceDir||-1)>0;
}
window.__mosqFaceFlip = mosqFaceFlip;
const chimeImage=new Image();
chimeImage.src='assets/art/ui/pass05/bell.webp';
function mosquito(e){const isBiting=e.state==='bite'||e.bite;const model=fieldArt.typeOf(e);const key=MOSQ_FLY[model];const SPL=CONFIG.split;const size=model===2?60:model===1?51:e.type===4?Math.round(52*SPL.motherScale*(e._splitChild?SPL.childScale:1)):46;
const _mvx=e.x-(e._px==null?e.x:e._px),_mvy=e.y-(e._py==null?e.y:e._py);e._px=e.x;e._py=e.y;const flipX=mosqFaceFlip(e,_mvx,_mvy);
// 花蚊（type 1）：暖色光晕 + 略大，和灰蓝家蚊一眼区分
if(e.type===1){x.save();const g=x.createRadialGradient(e.x,e.y,4,e.x,e.y,30);g.addColorStop(0,'rgba(255,172,108,.30)');g.addColorStop(0.6,'rgba(255,150,90,.10)');g.addColorStop(1,'rgba(255,150,90,0)');x.fillStyle=g;x.beginPath();x.arc(e.x,e.y,30,0,7);x.fill();x.restore();}
// 吊钟蚊（type 5）：金钟腹部 + 吊线 + 小幅轻晃，钩爪关专属新蚊型
if(e.type===5){
  const ph=e.phase||0, swing=Math.sin((e.age||0)*CONFIG.pendulum.swayFreq+ph);
  const tug=!!(e._tug>0&&e._hooked);
  x.save();x.translate(e.x,e.y);x.rotate(swing*0.32+(tug?Math.sin(visualTime*46)*0.16:0));
  if(chimeImage.naturalWidth){
    x.save();
    if(flipX)x.scale(-1,1);
    x.drawImage(chimeImage,-25,-34,50,62);
    x.restore();
  }else{
    const flap=Math.sin(visualTime*28+ph);
    x.save();x.globalAlpha=.78;x.fillStyle='#e9f4ef';
    x.beginPath();x.ellipse(-11,-10,15,6+Math.abs(flap)*2.5,-0.35,0,7);x.fill();
    x.beginPath();x.ellipse(11,-10,15,6+Math.abs(flap)*2.5,0.35,0,7);x.fill();
    x.restore();
    x.strokeStyle='rgba(245,225,170,.78)';x.lineWidth=1.6;x.lineCap='round';
    x.beginPath();x.moveTo(3,12);x.quadraticCurveTo(10+swing*8,26,5+swing*13,38);x.stroke();
    ellipse(0,-2,9,13,'#6a5030');
    ellipse(0,-9,8,7,'#3a2d20');
    ellipse(-2,-17,6,5,'#2b241c');
    circle(-4,-18,1.7,'#ffd56b');
    line([[-6,-17],[-19+swing*2,-11]],'#2b241c',2);
    x.save();x.translate(0,10);x.rotate(swing*0.12);
    const g=x.createLinearGradient(-9,-8,9,15);
    g.addColorStop(0,'#ffe6a4');g.addColorStop(.5,'#e3ac45');g.addColorStop(1,'#9c6524');
    x.fillStyle=g;x.beginPath();
    x.moveTo(-6,-9);x.quadraticCurveTo(-11,1,-10,9);x.quadraticCurveTo(0,16,10,9);x.quadraticCurveTo(11,1,6,-9);x.closePath();x.fill();
    x.strokeStyle='#5d3b14';x.lineWidth=2;x.stroke();
    ellipse(-3,1,2.2,5.2,'#fff0b8');
    circle(0,15,2.6,'#6b4519');
    x.restore();
  }
  if(!window.__hookMode && !e._hooked && e.state==='swing' && e.ringT<1.5 && !e.ringing){
    x.strokeStyle='#ffb660';x.lineWidth=2.5;
    x.beginPath();x.arc(0,0,31,-Math.PI/2,-Math.PI/2+2*Math.PI*(1-e.ringT/1.5));x.stroke();
  }
  if(tug||isBiting||e.ringing>0){
    x.save();x.strokeStyle='#ffe393';x.lineWidth=2;
    for(let dir of [-1,1]){
      x.scale(dir,1);
      for(let r of [17,23]){x.beginPath();x.arc(0,7,r+Math.sin(visualTime*17)*2,-.6,.6);x.stroke()}
    }
    x.restore();
  }
  if(isBiting){const pulse=.5+.5*Math.sin(visualTime*6);x.strokeStyle='rgba(255,110,90,'+(.6+.4*pulse)+')';x.lineWidth=2.5;x.beginPath();x.arc(0,0,22+pulse*3,0,7);x.stroke()}
  if(e._hooked){x.strokeStyle='rgba(255,224,150,.9)';x.lineWidth=2;x.setLineDash([4,4]);x.beginPath();x.arc(0,0,25,0,7);x.stroke();x.setLineDash([])}
  x.restore();return;
}
// 群聚小蚊（type 6）：每只是一只迷你小蚊，十只共用群体绕飞
if(e.type===6){
  x.save();x.translate(e.x,e.y);
  const ph=e.phase||0, flap=Math.sin(visualTime*46+ph);
  if(e._hooked){x.strokeStyle='rgba(255,224,150,.9)';x.lineWidth=2;x.setLineDash([3,4]);x.beginPath();x.arc(0,0,15,0,7);x.stroke();x.setLineDash([])}
  x.rotate(Math.sin((e.age||0)*3+ph)*0.3);
  x.save();x.globalAlpha=.82;x.fillStyle='#e6f6f2';
  x.beginPath();x.ellipse(-3.2,-3.0+flap*0.5,4.5,1.9,-0.5-flap*0.25,0,7);x.fill();
  x.beginPath();x.ellipse(3.2,-3.0-flap*0.5,4.5,1.9,0.5+flap*0.25,0,7);x.fill();
  x.restore();
  x.fillStyle=e._flockDive?'#5a4a3c':'#3d4a5c';
  x.beginPath();x.ellipse(0,0,2.8,4.5,0,0,7);x.fill();
  x.fillStyle='#1f2a34';x.beginPath();x.arc(0,-3.7,2.2,0,7);x.fill();
  x.strokeStyle='#1c303b';x.lineWidth=1;x.beginPath();x.moveTo(0,4);x.lineTo(0,8.5);x.stroke();
  x.fillStyle='#ffd56b';x.beginPath();x.arc(0.7,-4.1,.8,0,7);x.fill();
  if(isBiting){const pulse=.5+.5*Math.sin(visualTime*6);x.strokeStyle='rgba(255,110,90,'+(.6+.4*pulse)+')';x.lineWidth=2.5;x.beginPath();x.arc(0,0,16+pulse*3,0,7);x.stroke()}
  x.restore();return;
}
// 以原始形态吸血：飞行/吸血都用同一张原始图，吸血时加高亮环
if(key&&ART_IMAGES[key]&&ART_IMAGES[key].complete){const decoyHook=e.type===12&&!window.__gunMode&&e._staticDecoy;const ph=e.phase||0;const flap=decoyHook?0:Math.sin(visualTime*30+ph);const bob=decoyHook?0:Math.sin(visualTime*15+ph)*1.6;x.save();x.translate(e.x,e.y+bob);if(flipX)x.scale(-1,1);x.scale(1+flap*0.08,1-flap*0.06);if(decoyHook && e._reveal>0){
  x.drawImage(fieldArt.fabric(model,ART_IMAGES[key]),-size/2,-size/2,size,size);
}else drawArt(key,-size/2,-size/2,size,size);
x.restore();
// 被击中：非装甲蚊整只闪白 + 白环；装甲蚊不显示白圈（靠头顶血格反馈）
if(e._flash>0&&e.type!==2){const a=Math.min(.9,e._flash*2.2);x.save();x.globalAlpha=a;
  x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=2.5;x.beginPath();x.arc(e.x,e.y,size*0.36,0,7);x.stroke();
  x.fillStyle='rgba(255,255,255,'+(0.5*a)+')';x.beginPath();x.arc(e.x,e.y,size*0.18,0,7);x.fill();
  x.restore()}
// 装甲蚊头顶分段血格：几格=还能扛几下（未满血才显示）
if(e.type===2&&e.hp>=1&&(e.maxHp||0)>1&&e.hp<e.maxHp){
  x.save();x.translate(e.x,e.y);if(flipX)x.scale(-1,1);
  x.beginPath();x.moveTo(11,-3);x.lineTo(7,4);x.lineTo(13,5);x.lineTo(9,13);
  x.lineWidth=3;x.strokeStyle='#212124';x.stroke();
  x.lineWidth=1.2;x.strokeStyle='#ffdb88';x.stroke();x.restore();
  const n=e.maxHp,gap=3,pw=10,ph2=5,tot=n*pw+(n-1)*gap,bx0=e.x-tot/2,by0=e.y-size*0.42-11;x.save();
  for(let i=0;i<n;i++){const last=i===e.hp;x.fillStyle=i<e.hp?(last?'#fff6c8':'#ffd85a'):'rgba(120,140,160,.30)';const yy=by0-(last&&e._flash>0?1.5:0);const hh2=ph2+(last&&e._flash>0?3:0);x.fillRect(bx0+i*(pw+gap),yy,pw,hh2)}
  x.strokeStyle='rgba(20,30,40,.6)';x.lineWidth=1;x.strokeRect(bx0-1,by0-1,tot+2,ph2+2);x.restore()}
if(isBiting){const pulse=.5+.5*Math.sin(visualTime*6);x.strokeStyle='rgba(255,110,90,'+(.62+.4*pulse)+')';x.lineWidth=2.5;x.beginPath();x.arc(e.x,e.y,16+pulse*3,0,7);x.stroke()}return}
let flap=Math.sin(visualTime*32+e.phase)*3;ellipse(e.x-8,e.y-5,9,4+Math.abs(flap),'#d9f0edb0');ellipse(e.x+8,e.y-5,9,4+Math.abs(flap),'#d9f0edb0');line([[e.x-2,e.y+2],[e.x-11,e.y+8],[e.x-15,e.y+6]],'#1c303b');line([[e.x+2,e.y+2],[e.x+11,e.y+8],[e.x+15,e.y+6]],'#1c303b');ellipse(e.x,e.y,5,e.type===2?11:8,e.type===2?'#c9b779':e.type===1?'#ed9a6e':'#344652');circle(e.x,e.y-5,5,'#233340');circle(e.x+2,e.y-6,1.5,'#fff3c7');line([[e.x+2,e.y-2],[e.x+4,e.y+12]],'#1c303b',1.5);if(e.type===1)line([[e.x-3,e.y+1],[e.x+3,e.y+1]],'#fff0c5',2);if(e.bite){x.strokeStyle='#e0553f';x.lineWidth=2;x.beginPath();x.arc(e.x,e.y,16,0,7);x.stroke()}}
draw=function(){x.clearRect(0,0,960,540);let bg=x.createLinearGradient(0,0,0,540);bg.addColorStop(0,'#233b48');bg.addColorStop(1,'#45645f');x.fillStyle=bg;x.fillRect(0,0,960,540);
// Plaster, wall seams, moonlit window and paper decorations.
x.save();x.filter='blur(0.8px)';const bgDrawn=drawArt('background',0,0,960,540);x.restore();
if(!bgDrawn){for(let i=0;i<70;i++){x.fillStyle=i%2?'#ffffff06':'#00000006';x.fillRect((i*83)%960,(i*137)%540,2,2)}line([[0,300],[960,300]],'#182f38',5);x.fillStyle='#152e3d';x.fillRect(28,54,128,173);x.fillStyle='#718d88';x.fillRect(24,50,136,7);x.fillRect(24,224,136,9);circle(123,89,20,'#f9df9d');circle(115,83,19,'#152e3d');for(let i=0;i<13;i++)circle(40+(i*29)%106,70+(i*37)%140,1,'#bad5d4');line([[91,56],[91,223]],'#6f8986',5);line([[30,143],[156,143]],'#6f8986',4);x.fillStyle='#677d72';x.beginPath();x.moveTo(15,48);x.quadraticCurveTo(67,118,31,235);x.lineTo(15,235);x.fill();x.fillStyle='#bba978';x.fillRect(343,70,49,60);x.fillStyle='#e8d6a5';x.fillRect(347,74,41,52);x.fillStyle='#796d50';x.font='12px system-ui';x.fillText('好梦',355,105);line([[365,64],[351,70]],'#a0b1a1',1);
// Floor, bedside table, slippers.
x.fillStyle='#334c4b';x.fillRect(0,482,960,58);for(let i=0;i<5;i++)line([[0,492+i*12],[960,492+i*12]],'#70807822',1);x.fillStyle='#765f48';x.fillRect(40,330,90,120);x.fillStyle='#b79561';x.fillRect(34,324,102,12);line([[56,372],[116,372]],'#4a483c',2);circle(82,352,4,'#d2b47c');ellipse(70,498,28,10,'#c5a16e');ellipse(140,504,28,10,'#c5a16e');
}
// 第三关场景装饰（窄缝暗槽 / 易碎品提示）画在背景之上、蚊子之下
if(window.__drawStageDecor)window.__drawStageDecor(x,visualTime);
// Bed and sleeping child: geometry matches gameplay skin circles.
// 成品整图（window.__fullArt）已含客户：跳过贴图与占位，避免重复
if(!window.__fullArt && !(function(){
  const R = window.__custRect || { L: 160, T: 165, W: 720, H: 380 };
  x.save();x.translate(R.L + R.W/2, R.T + R.H/2);
  // 呼吸：极轻微上下起伏；每 14 秒「痒」一下——不切图，只用同一个人轻微扭动 + 晃动
  const ph=(visualTime%14), itch=ph>12.3&&ph<13.9;
  const wig=itch?Math.sin((ph-12.3)*9)*0.02:0;      // 痒时轻轻扭
  const sway=itch?Math.sin((ph-12.3)*9)*4:0;        // 痒时身体左右轻晃
  x.translate(sway,0);
  x.rotate(-0.02+wig);
  if(window.__bedFlip) x.scale(-1,1);   // 床头在左的关卡：客户镜像，头朝床头
  const br=Math.sin(visualTime*1.55)*0.011;
  x.scale(1,1+br);
  const ok=drawArt('customer',-R.W/2,-R.H/2,R.W,R.H);x.restore();
  if(ok&&itch){                       // 痒：脸旁冒三个小弧线（表示"痒"）
    const t=ph-12.3, a=Math.min(1,t*3)*Math.max(0,1-(t-1.0)*2.5);
    x.save();x.globalAlpha=a;x.strokeStyle='#ffd98a';x.lineWidth=2;x.lineCap='round';
    for(let i=0;i<3;i++){const ang=-0.7+i*0.7;
      x.beginPath();x.arc(skin.x+Math.cos(ang)*42,skin.y-30+Math.sin(ang)*18,7,0.3,2.4);x.stroke();}
    x.restore();
  }
  return ok})()){x.fillStyle='#876f53';x.fillRect(132,453,286,68);line([[145,517],[145,546]],'#b49b72',10);line([[401,517],[401,546]],'#b49b72',10);ellipse(301,426,75,34,'#e9d8b7');ellipse(301,429,68,28,'#f6e6c7');ellipse(220,463,104,43,'#82aa96');x.save();x.beginPath();x.ellipse(220,463,104,43,0,0,7);x.clip();for(let i=0;i<8;i++)line([[125+i*26,425],[155+i*26,510]],'#bdd0aa55',10);x.restore();ellipse(278,445,32,23,'#e8b387');circle(skin.x,skin.y,skin.r,'#efc398');ellipse(305,383,30,16,'#343c3a');circle(282,393,12,'#343c3a');ellipse(337,410,6,8,'#e8b68d');circle(arm.x,arm.y,arm.r,'#efc398');line([[319,401],[326,404],[333,401]],'#675342',2.5);line([[303,420],[312,422]],'#ba8165',1.5);ellipse(329,414,7,3,'#e69c7c77');x.fillStyle='#d4e4cc';x.font='18px serif';x.fillText('z',365,372+Math.sin(visualTime)*3);x.font='23px serif';x.fillText('Z',383,352+Math.sin(visualTime)*3);
}
// Minimal in-world labels and night progress.
// 顶部只留一层极淡的压暗；文字信息全部交给 HTML 顶栏，不再压在美术上
const vg=x.createLinearGradient(0,0,0,30);vg.addColorStop(0,'#08161c66');vg.addColorStop(1,'#08161c00');x.fillStyle=vg;x.fillRect(0,0,960,30);
if(lamp){const frac=Math.max(0,Math.min(1,lamp.life/(CONFIG.items.lamp.life||5)));x.save();x.globalAlpha=.22;x.strokeStyle='#ffe096';x.lineWidth=3.5;x.beginPath();x.arc(lamp.x,lamp.y,32,0,7);x.stroke();x.globalAlpha=1;x.strokeStyle='rgba(255,224,150,.95)';x.beginPath();x.arc(lamp.x,lamp.y,32,-Math.PI/2,-Math.PI/2+Math.PI*2*frac);x.stroke();x.fillStyle='#ffe9b8';x.font='bold 11px system-ui';x.textAlign='center';x.fillText(Math.ceil(lamp.life)+'s',lamp.x,lamp.y-42);x.textAlign='left';x.restore()}
if(lamp&&!drawArt('lamp',lamp.x-24,lamp.y-26,48,52)){let g=x.createRadialGradient(lamp.x,lamp.y,0,lamp.x,lamp.y,105);g.addColorStop(0,'#ffe6a655');g.addColorStop(1,'#ffe6a600');x.fillStyle=g;x.fillRect(lamp.x-105,lamp.y-105,210,210);ellipse(lamp.x,lamp.y+12,17,5,'#213c3e');x.fillStyle='#cfb16e';x.fillRect(lamp.x-9,lamp.y-14,18,26);line([[lamp.x-6,lamp.y-10],[lamp.x-6,lamp.y+9],[lamp.x+6,lamp.y+9],[lamp.x+6,lamp.y-10]],'#fff3b7',3);}
// 尸体：击杀后短暂下沉淡出，留下"打过"的痕迹
for(const c of corpses){if(window.__gunMode)continue;const t=c.fall||0,drop=t*t*26,a=Math.min(1,c.life*1.6),sz=c.type===2?38:32,key=MOSQ_CORPSE[c.type];
  x.globalAlpha=a;
  if(c.type===5){x.save();x.translate(c.x,c.y+drop);x.rotate(.55);if(chimeImage.naturalWidth)x.drawImage(chimeImage,-21,-26,42,52);x.restore();x.globalAlpha=1;continue;}
  if(c.type===6){x.save();x.translate(c.x,c.y+drop);x.rotate(.5);ellipse(0,0,2.8,4.2,'#3d4a5c');ellipse(-3,-3,4.4,1.8,'#e6f6f2aa');x.restore();x.globalAlpha=1;continue;}
  if(!(key&&drawArt(key,c.x-sz/2,c.y+drop-sz/2,sz,sz))){x.fillStyle='#3c4b4a';x.beginPath();x.ellipse(c.x,c.y+drop,6,4,0,0,7);x.fill();}
  x.globalAlpha=1;}
if(!window.__gunMode){
  // 只让正在藏身的蚊子被前排叶片遮住，正常飞行的目标不遮挡。
  for(const g of window.__gaps || []){
    const hidden=enemies.find(e=>!e.dead && e._gap===g && e.state==='gap');
    if(hidden) mosquito(hidden);
    fieldArt.gap(x,g,visualTime,true,hidden);
  }
  for(const e of enemies)if(!e.dead && !(e._gap && e.state==='gap'))mosquito(e);
}
if(!window.__hookMode&&!window.__gunMode&&!window.__beatMode){
  const danger=window.__handSkinHit?window.__handSkinHit():false;
  const rageOn2=!!(window.__rageInfo&&window.__rageInfo.active);
  const r=RANGE_R*(rageOn2?1.5:1);
  const pinchOn=window.__pinchActive&&window.__pinchImg&&window.__pinchImg.complete&&window.__pinchImg.naturalWidth;
  // 范围圈：捏住时不显示；平时淡黄/淡青虚线；危险时改由掌上红色提示（下方绘制）
  if(!pinchOn && !danger){
    circle(hand.x,hand.y,r,'#d5f3cd12');
    x.setLineDash(flash?[]:[3,4]);x.strokeStyle=tool?'#b0eee2':'#ead8a7';x.lineWidth=flash?4:1.5;
    x.beginPath();x.arc(hand.x,hand.y,r+(flash?8:0),0,7);x.stroke();x.setLineDash([]);
  }
  // 危险暖红：填充红圈（画在手图层之下），虚线描边，范围圈大小，脉动
  if(danger && !pinchOn){
    const pr=0.5+0.5*Math.sin(performance.now()/48);
    x.save();
    x.beginPath();x.arc(hand.x,hand.y,r,0,7);x.fillStyle='rgba(255,60,46,'+(0.28+0.16*pr)+')';x.fill();
    x.setLineDash([5,4]);x.strokeStyle='rgba(255,64,48,'+(0.8+0.2*pr)+')';x.lineWidth=2.4;x.stroke();x.setLineDash([]);
    x.restore();
  }
  x.save();
  x.translate(hand.x,hand.y);
  if(!pinchOn && flash>0){
    const u=1-Math.min(1,flash/.14);
    const hit=Math.sin(Math.PI*Math.sqrt(u));
    x.save();x.globalAlpha=1-u;x.strokeStyle='#ffe2a4';x.lineWidth=2.4;
    for(let i=0;i<6;i++){
      x.rotate(Math.PI/3);
      x.beginPath();x.moveTo(46+12*u,0);x.lineTo(52+20*u,0);x.stroke();
    }
    x.restore();
    x.rotate(-.35-.5*hit);x.scale(1+.1*hit,1-.18*hit);
  } else x.rotate(pinchOn?0:-.35);
  if(pinchOn){
    const im=window.__pinchImg,aspect=im.naturalWidth/im.naturalHeight,base=PINCH_BASE;
    const h=base/Math.sqrt(aspect),w=base*Math.sqrt(aspect);
    const tp=window.__pinchTip?window.__pinchTip():{x:0,y:0};
    x.drawImage(im,-tp.x-w/2,-tp.y-h/2,w,h);   // 捏图指尖对齐到打蚊子处
  }else{
  const __ims=window.__weaponImages||[];const __hg=__imgGeo(__ims[0])||100;
  const weapon=__ims[0];
  if(weapon&&weapon.complete&&weapon.naturalWidth){const aspect=weapon.naturalWidth/weapon.naturalHeight;const base=__HAND_DISPLAY*(__imgGeo(weapon)/__hg);const h=base/Math.sqrt(aspect),w=base*Math.sqrt(aspect);x.drawImage(weapon,-w/2,-h/2,w,h)}
  else{ellipse(0,6,13,18,'#efc398');for(let i=0;i<4;i++)line([[-9+i*6,-2],[-9+i*6,-22+(i===0||i===3?5:0)]],'#efc398',5);line([[-9,8],[-20,-1]],'#efc398',6);line([[0,20],[2,38]],'#efc398',14)}
  }
  x.restore();
}
for(const f of fx){if(window.__gunMode)break;if(f.line){x.globalAlpha=Math.min(1,f.life*4);line([[f.x,f.y],[(f.x+f.ex)/2+12,(f.y+f.ey)/2-9],[f.ex,f.ey]],'#b2fff2',3);x.globalAlpha=1;continue}if(f.ring){const pr=1-f.life/(f.maxLife||.34);x.globalAlpha=Math.max(0,1-pr)*.85;x.strokeStyle='#ffe9a8';x.lineWidth=3.5*(1-pr*.6);x.beginPath();x.arc(f.x,f.y,8+pr*30,0,7);x.stroke();x.globalAlpha=1;continue}if(f.burst){const pr=1-f.life/(f.maxLife||.18);x.save();x.globalAlpha=Math.max(0,1-pr)*.95;const br=f.big?30:22;const g=x.createRadialGradient(f.x,f.y,0,f.x,f.y,br);g.addColorStop(0,'rgba(255,255,255,.98)');g.addColorStop(.5,'rgba(255,238,180,.75)');g.addColorStop(1,'rgba(255,220,120,0)');x.fillStyle=g;x.beginPath();x.arc(f.x,f.y,br*(0.5+pr*0.7),0,7);x.fill();x.restore();x.globalAlpha=1;continue}if(f.popup){if(window.__beatMode)continue;x.globalAlpha=Math.min(1,f.life*2.4);const fs=(f.big?30:f.small?15:20);let py=f.y;if(py<54&&f.x>740)py=64;x.font='bold '+fs+'px "Microsoft YaHei",system-ui';x.textAlign='center';x.lineJoin='round';x.lineWidth=5;x.strokeStyle='rgba(20,10,6,.9)';x.strokeText(f.popup,f.x,py);x.fillStyle=f.color?f.color:(f.red?'#ff5a4a':f.cyan?'#8fe6ff':'#ffe07a');x.fillText(f.popup,f.x,py);x.textAlign='left';x.globalAlpha=1;continue}x.globalAlpha=Math.min(1,f.life*4);circle(f.x,f.y,3.6,f.color||'#ffe7a1');x.globalAlpha=1}
if(!window.__hookMode&&!window.__gunMode&&!window.__beatMode&&flash&&impact>0&&window.__lastAttackHit!==false){x.fillStyle='#fff0bc';x.font='bold 22px system-ui';x.fillText(window.__hitWord||'啪!',hand.x+26,hand.y-25)}};
const style=document.createElement('style');style.textContent=`body{background:radial-gradient(ellipse at 50% 30%,#34483f,#12272c 75%);font-family:"Microsoft YaHei",sans-serif}main{box-shadow:0 30px 100px #0006;border:1px solid #79908344;border-radius:20px;overflow:hidden;background:#203d40}header{background:#193439;padding:17px 18px;border-bottom:1px solid #adc1a522;align-items:center}header>b{letter-spacing:3px;color:#edcf8c}#stats{font-size:12px;color:#c6d9c8}nav{background:#203b3d;padding:12px;gap:8px;display:grid;grid-template-columns:1fr 1fr}button{background:#d8bf86;border:1px solid #ffe4ab55;border-bottom:3px solid #967d50;border-radius:9px;color:#233c3d;transition:transform .1s,filter .15s}button:active{transform:translateY(2px)}button:disabled{opacity:.42;cursor:default}#stick{bottom:220px;border-color:#c7dbb755;background:#102d3344;box-shadow:inset 0 0 25px #0002}main.lefty #stick{right:auto;left:22px}main.lefty #hit{left:auto;right:30px}#knob{background:radial-gradient(circle at 35% 30%,#caddb7,#809d8b);box-shadow:0 4px 12px #0004}#hit{bottom:230px;background:#e4c78a;box-shadow:0 0 0 7px #ebd19a12,0 6px 15px #0004}#msg{padding:8px 12px;color:#d8cfad;background:#193438;font-size:12px}main>p{margin:0;padding:10px 15px 14px;background:#193438;color:#91aea8;font-size:11px}#overlay{inset:55px 0 0;background:linear-gradient(#172f36cc,#172f36f5);z-index:5}#overlay section{width:100%;border:1px solid #c6b27b66;padding:35px 15px;background:#213d3ad9;border-radius:4px}#overlay section>div{letter-spacing:4px;color:#b8c9a6;font-size:12px}#overlay h1{font-family:serif;font-size:29px;color:#f0dba7;letter-spacing:2px;line-height:1.35}#overlay p{font-size:13px;line-height:2;color:#c2d1b6;margin:20px 0}#overlay button{padding:15px 24px}#hudright{display:inline-flex;align-items:center;gap:10px}#coinhud{display:inline-flex;align-items:center;gap:3px}#coinhud img{width:17px;height:17px;display:block}#coinhud em{font-style:normal;font-weight:700;color:#f4d994;font-size:13px;min-width:16px;text-align:right}.endpic{display:block;width:88%;max-height:150px;object-fit:contain;margin:0 auto 16px;filter:drop-shadow(0 10px 22px #000a)}@container (max-height:850px){nav button{padding:9px;font-size:12px}}`;document.head.append(style);
