const sharp=require('sharp'),fs=require('fs'),dir='assets/art/ui/home/';
async function cut(name,xs,ys,names,w){
 const file='assets/sources/ark/'+name+'.png',m=await sharp(file).metadata();
 console.log(name,m.width,m.height,m.hasAlpha);
 const X=xs.map(x=>Math.round(x*m.width/700)),Y=ys.map(y=>Math.round(y*m.height/ys.at(-1)));
 for(let i=0;i<names.length;i++){
 const x=i%(X.length-1),y=Math.floor(i/(X.length-1));
 await sharp(await sharp(file).extract({left:X[x],top:Y[y],width:X[x+1]-X[x],height:Y[y+1]-Y[y]}).png().toBuffer()).trim({threshold:16}).resize(w,w,{fit:'inside'}).webp({quality:92}).toFile(dir+names[i]+'.webp')
 }}
(async()=>{
await cut('estate-models',[0,148,278,414,550,700],[0,145,278,414,560],Array.from({length:20},(_,i)=>'mini-'+(1+Math.floor(i/5))+'-'+i%5),240);
await cut('workshop-items',[0,228,460,700],[0,230,467],['tool-hand','tool-hook','tool-gun','tool-beat'],260);
if(fs.existsSync('assets/sources/ark/tool-slot.png'))await cut('tool-slot',[0,700],[0,700],['tool-slot'],420);
})()
