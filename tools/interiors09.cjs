// Keep the door, glass, light and furniture in a single perspective.
const sharp=require('sharp');
const src='assets/sources/review09/',art='assets/art/ui/';
const buildings=['home/estate-1','home/office_skyline','home/estate-3','pass07/office4','home/estate-5'];
const windows=[[155,120],[145,100],[145,100],[152,94],[198,130]];
const pairs=['01','10','12','21','23','32','33','34','43'];
const w=768,h=512;
async function run(){
  let tiles=[];
  for(const [i,pair] of pairs.entries()){
    const door=+pair[0], [x,y]=windows[door], scale=4, left=i%3*w, top=Math.floor(i/3)*h;
    if(process.argv.includes('--input')){
      const input=await sharp(art+buildings[door]+'.webp').resize(700*scale,394*scale,{fit:'fill'}).extract({left:x*scale,top:y*scale,width:w,height:h}).png().toBuffer();
      tiles.push({input,left,top});
    }else{
      await sharp(src+'interiors.png').extract({left,top,width:w,height:h}).resize(576).webp({quality:94}).toFile(art+'pass09/room'+pair+'.webp');
    }
  }
  if(tiles.length)await sharp({create:{width:3*w,height:3*h,channels:3,background:'#111'}}).composite(tiles).png().toFile(src+'input.png')
  await sharp(src+(tiles.length?'input.png':'interiors.png')).resize(1050).jpeg({quality:94}).toFile('../'+(tiles.length?'input09':'out09')+'.jpg')
}
run().catch(e=>{console.error(e);process.exitCode=1})
