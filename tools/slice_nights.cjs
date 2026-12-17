const sharp=require('sharp');
(async()=>{
for(const [letter,ids] of Object.entries({a:[1,2,3,4],b:[5,6,11,12],c:[7,8,9,10],d:[13,14,15,16]})){
const file='assets/sources/ark/night-'+letter+'.png',m=await sharp(file).metadata();
for(const [i,id] of ids.entries()){
await sharp(file).extract({left:i%2*m.width/2+8,top:(i>>1)*m.height/2+8,width:m.width/2-16,height:m.height/2-16}).resize(480,300).webp({quality:91}).toFile('assets/art/ui/home/night-'+id+'.webp')
}}
const rack=await sharp('assets/sources/ark/rack-short.png').trim().png().toBuffer();
await sharp(rack).resize(850).webp({quality:93}).toFile('assets/art/ui/home/rack-short.webp');
await sharp(rack).resize(320).toFile('review/rack-new.png')
})()
