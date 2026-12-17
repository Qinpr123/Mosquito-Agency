const sharp=require('sharp');
(async()=>{
const output='assets/art/ui/home/';
await sharp('assets/sources/ark/old-bench.png').resize(1500).webp({quality:94}).toFile(output+'old-bench.webp');
const parts=await sharp('assets/sources/ark/mod-parts.png').resize(1920).png().toBuffer();
for(let i=0;i<15;i++){
const col=i%4,row=i>>2,x=[0,170,322,470,640],y=[0,170,314,469,640];
const tile=await sharp(parts).extract({left:x[col]*3,top:y[row]*3,width:(x[col+1]-x[col])*3,height:(y[row+1]-y[row])*3}).png().toBuffer();
await sharp(tile).trim({threshold:24}).resize(154,154,{fit:'inside'}).webp({quality:94}).toFile(output+'part-'+i+'.webp')
}
})()
