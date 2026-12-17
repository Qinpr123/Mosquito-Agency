const sharp=require('sharp');
(async()=>{
 const file='assets/sources/ark/hand-drawn-kit.png';
 const m=await sharp(file).metadata();
 for(const [i,name] of ['hook','gun','beat'].entries()){
  const cell=await sharp(file).extract({left:i*m.width/3,top:0,width:m.width/3,height:Math.floor(m.height*.91)}).png().toBuffer();
  const path='assets/art/ui/home/kit-'+name+'.webp';
  await sharp(cell).trim({threshold:12}).resize(360,360,{fit:'inside'}).webp({quality:95,alphaQuality:100}).toFile(path);
  const alpha=(await sharp(path).stats()).channels[3]; console.log(name,alpha.min,alpha.max);
 }
})()
