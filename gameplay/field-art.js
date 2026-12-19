// 局内美术共用层。所有绘制点与关卡共用 960 × 540 场景坐标。
window.fieldArt = (() => {
  const typeOf = e => e.type === 12 ? (e.toyType ?? 0) : e.type;
  // 以原图 alpha 作版型，局部坐标按 230 × 230 归一。只烘焙一次。
  const patterns = [
    [69,122, 'M38 28 Q76 53 94 82 M116 89 Q164 46 218 35', 'M106 106 Q165 120 220 149', '#5d96a6'],
    [61,107, 'M107 86 Q140 38 153 24 M115 91 Q177 43 222 36 M119 100 L197 107', 'M95 101 Q144 122 188 180', '#db804a'],
    [66,102, 'M116 76 Q132 44 152 29 M132 88 Q180 53 229 47', 'M112 100 Q173 112 201 164', '#84a179'],
    [64,130, 'M68 17 Q86 67 103 103 M119 106 Q177 39 234 28', 'M125 128 Q179 132 211 174', '#537498'],
  ];
  const plush = new Map();
  function fabric(type, img) {
    if (plush.has(type)) return plush.get(type);
    if (!img?.naturalWidth) return img;
    const [ex,ey,wings,belly,dye] = patterns[type];
    const cv=document.createElement('canvas');
    cv.width=cv.height=230;
    const c=cv.getContext('2d');
    c.drawImage(img,0,0,230,230);
    c.globalCompositeOperation='source-atop';
    c.fillStyle=dye+'55'; c.fillRect(0,0,230,230);
    c.fillStyle='rgba(255,224,174,.34)'; c.fillRect(0,0,230,80);
    c.lineWidth=1.6; c.strokeStyle='#fff5cd58';
    c.beginPath();
    for(let y=0;y<230;y+=6)for(let j=y%12;j<230;j+=10){
      c.moveTo(j,y);c.lineTo(j+3,y+2);
    }
    c.stroke();
    c.lineCap='round';
    for(const [d,line,thread] of [[wings,'#633d30','#ffe2a9'],[belly,'#402421','#fff2b9']]){
      const p=new Path2D(d);
      c.lineWidth=8;c.strokeStyle=line;c.stroke(p);
      c.setLineDash([6,9]);c.lineWidth=4;c.strokeStyle=thread;c.stroke(p);c.setLineDash([]);
    }
    c.globalCompositeOperation='source-over';
    // 包边纽扣与交叉线脚
    const r=type===2?23:15;
    for(const [size,col] of [[r+2,'#49261b'],[r,'#ffcf87'],[r-3,'#773d2c']]){
      c.fillStyle=col;c.beginPath();c.arc(ex,ey,size,0,7);c.fill();
    }
    c.strokeStyle='#fff4cd';c.lineWidth=4;
    const l=r*.44;c.beginPath();
    c.moveTo(ex-l,ey-l);c.lineTo(ex+l,ey+l);
    c.moveTo(ex-l,ey+l);c.lineTo(ex+l,ey-l);c.stroke();
    plush.set(type,cv);
    return cv;
  }
  // 后排植被与前景叶片共用同一阵风，缝口是关卡给定的实际位置。
  function gap(c,g,vt,front,occupant) {
    c.save();
    c.translate(g.x,g.y);
    const breeze=Math.sin(vt*1.7+g.x)*4+Math.sin(vt*2.6);
    const pulse=occupant ? Math.sin(vt*10)*2 : 0;
    if(g.name==='帐缝'){
      c.rotate(-.12);
      const seam = new Path2D('M1 -30 Q-5 -7 -4 25 Q2 29 8 31 Q9 0 1 -30');
      if(!front){
        c.fillStyle='#181824';c.fill(seam);
        c.strokeStyle='#130f16';c.lineWidth=2;c.stroke(seam);
      } else {
        c.translate(breeze*.27+pulse,0);
        const flap=new Path2D('M1 -30 Q0 -1 6 31 L15 33 Q8 3 1 -30');
        c.fillStyle='#374353';c.fill(flap);
        c.strokeStyle='#191b24';c.lineWidth=1.7;c.stroke(flap);
        c.setLineDash([3,3]);c.strokeStyle='#c39669';c.lineWidth=1;
        c.beginPath();c.moveTo(2,-18);c.quadraticCurveTo(4,-3,9,29);c.stroke();
      }
    } else {
      if(!front){
        c.fillStyle='#101d2d9c';c.beginPath();c.ellipse(-2,35,55,6,0,0,7);c.fill();
        c.strokeStyle='#6a9aa877';c.lineWidth=1.4;
        c.beginPath();c.ellipse(-5,37,60+breeze,7,0,.05,2.8);c.stroke();
      }
      const count=front?17:25;
      for(let i=0;i<count;i++){
        const seed=i*37+(front?11:4);
        const root=(i/(count-1)-.5)*86+3*Math.sin(seed*2);
        const spread=Math.sign(root||1);
        const ax=root+spread*(6+seed%19)+breeze+pulse+11*Math.sin(seed);
        const top=front?17-(seed%23):-(seed%46)-4;
        const w=2.2+(seed%4)*.85;
        const foot=34+5*Math.cos(i*3.74)-.1*Math.abs(root);
        const bend=(root+ax)/2-spread*5+6*Math.cos(seed);
        c.beginPath();c.moveTo(root-w/2,foot);
        c.quadraticCurveTo(bend-w,top+12,ax,top);
        c.quadraticCurveTo(bend+w,top+13,root+w/2,foot);
        c.fillStyle=(front?['#304b49','#20383b','#415956']:['#162b39','#233947','#192e38'])[i%3];c.fill();
        c.strokeStyle='#111e2c';c.lineWidth=.8;c.stroke();
        c.beginPath();c.moveTo(root-1,foot-4);c.quadraticCurveTo(bend-w*.7,top+10,ax,top);
        c.strokeStyle=front?'#a4a47350':'#7ea3a639';c.stroke();
        if(!front && i%8===1){
          c.beginPath();c.moveTo(root,foot);c.quadraticCurveTo(ax-10,top+6,ax,top-11);
          c.lineWidth=1.7;c.strokeStyle='#18252f';c.stroke();
          c.beginPath();c.ellipse(ax+3,top-16,3.4,10,.48,0,7);
          c.fillStyle='#76503b';c.fill();c.stroke();
          c.beginPath();c.ellipse(ax+1,top-17,1,6,.48,0,7);c.fillStyle='#cc9b60';c.fill();
        }
      }
    }
    c.restore();
  }

  function broken(c,f,vt,draw) {
    f.breakTime ??= vt;
    const age=Math.max(0,vt-f.breakTime),k=Math.min(age/.35,1);
    const lamp=f.name==='马灯', water=f.name==='水瓶';
    const r=f.r;
    const tilt=lamp ? .42*Math.cos(12*age)*Math.exp(-age*2)-.26:(water?1.43:-.47)*k;
    if(lamp){
      c.strokeStyle='#3a2d27';c.lineWidth=1.7;c.beginPath();c.moveTo(273,50);c.lineTo(f.x-5,f.y-r+7);c.stroke();
    }
    c.translate(f.x,f.y);
    if(water){
      c.fillStyle='#629ab588';c.beginPath();c.ellipse(-11,16,5+22*k,5,-.08,0,7);c.fill();
      c.strokeStyle='#a7ddeb';c.beginPath();c.ellipse(-16,16,14*k,3,-.08,.65,2.1);c.stroke();
    }
    c.save();c.translate(0,water?6*k:0);c.rotate(tilt);
    c.globalAlpha=.8;
    draw(c,f.name,0,0,r);
    c.globalAlpha=1;
    if(lamp){
      c.fillStyle='#30292d';c.beginPath();c.ellipse(0,4,10,9,0,0,7);c.fill();
    }
    const crack=new Path2D('M-5 -9 L2 -4 -2 1 6 5 3 11 M-2 1 L-9 3');
    c.strokeStyle='#1d1c25';c.lineWidth=3.4;c.stroke(crack);
    c.lineWidth=1.1;c.strokeStyle='#f0dbc5';c.stroke(crack);
    c.restore();
    for(let j=0;j<6;j++){
      c.save();
      c.translate((j%2?1:-1)*(7+j*4)*k,r*k-34*Math.sin(k*Math.PI)*(1-j*.09));
      c.rotate(j*3.7*k);
      c.fillStyle=water?'#ade0f6':lamp?'#ffd584':'#a15e39';
      c.strokeStyle='#241822';c.lineWidth=.85;
      const shard=new Path2D('M-4 -2 L4 0 0 4 Z');c.fill(shard);c.stroke(shard);c.restore();
    }
  }
  function speakerBase(c,i,x,y,k) {
    // 第一台放在调音台上。右台使用悬吊板，下排落在毯面。
    c.save();
    c.translate(x,y+24);
    c.globalAlpha*=k;
    c.lineCap='round';
    if (i===1) {
      for(const side of [-1,1]){
        const edge=side*37;
        for(const [ink,w] of [['#171220cc',3],['#bc92677d',1]]){
          c.lineWidth=w;c.strokeStyle=ink;
          c.beginPath();c.moveTo(edge,1);c.lineTo(edge+side*5,-300);c.stroke();
        }
        c.fillStyle='#bd824c';c.fillRect(edge-2,-7,4,8);
        c.fillStyle='#f2cc87';c.fillRect(edge-2,-6,4,1);
      }
    } else {
      c.fillStyle='#140e1c99';
      c.beginPath();c.ellipse(-4,7,50,8,-.06,0,Math.PI*2);c.fill();
      if(i>1){
        c.strokeStyle='#211725';c.lineWidth=3;
        c.beginPath();c.moveTo(-22,4);c.bezierCurveTo(-116,-1,-41,46,-124,16);c.stroke();
        c.strokeStyle='#85583f';c.lineWidth=.8;c.stroke();
      }
    }
    c.scale(k,k);
    const rail=new Path2D('M-41 1 L-33 -7 34 -7 41 1 41 6 -41 6 Z');
    const wood=c.createLinearGradient(0,-7,0,6);
    wood.addColorStop(0,'#62412d');wood.addColorStop(.6,'#b47c51');
    wood.addColorStop(.7,'#543126');wood.addColorStop(1,'#2c1e25');
    c.fillStyle=wood;c.fill(rail);c.strokeStyle='#241723';c.lineWidth=1.4;c.stroke(rail);
    c.fillStyle='#e4b56e';c.fillRect(-40,1,80,1);
    for (const edge of [-37,37]) c.fillRect(edge,3,1.5,1.5);
    c.restore();
  }

  // 材质与开镜共用，避免图鉴提前显示别的造型。
  let example;
  function specimenImage(img,fallback) {
    if(!example && img?.naturalWidth) {
      try { example=fabric(0,img).toDataURL(); } catch { return fallback; }
    }
    return example || fallback;
  }
  return {typeOf,fabric,gap,broken,speakerBase,specimenImage};
})();
