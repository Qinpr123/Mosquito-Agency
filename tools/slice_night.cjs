const sharp=require("sharp"), fs=require("fs");
(async()=>{
const dir="local-assets/night/";
fs.mkdirSync(dir,{recursive:true});
const src="assets/sources/ark/";
const stage=await sharp(src+"studio-v3.png").resize(1920,1080).png().toBuffer();
await sharp("local-assets/music-scene.webp").resize(1920,1080).blur(15).modulate({brightness:.45}).composite([{input:stage}]).webp({quality:89}).toFile(dir+"studio.webp");
const file=src+"night-props.png";
const {width:w,height:h}=await sharp(file).metadata();
const names=["lantern","bottle","radio","remote","parcel","magazines","soda","cushion"];
for(let i=0;i<8;i++){
 const tile=await sharp(file).extract({left:i%4*w/4,top:i>3?h/2:0,width:w/4,height:h/2}).png().toBuffer();
 await sharp(tile).trim({threshold:18}).resize(176,176,{fit:'inside'}).webp({quality:91}).toFile(dir+names[i]+'.webp');
}
})()
