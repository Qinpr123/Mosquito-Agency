const sharp=require('sharp')
const src=name=>sharp('assets/sources/review08/'+name+'.png')
const write=(im,name,width)=>im.resize(width).webp({quality:93}).toFile('assets/art/ui/pass08/'+name+'.webp')
async function run(){
  for (let [id,state] of ['win','low','lose'].entries()){
    await write(src('portraits').extract({left:724*id+3,top:3,width:718,height:718}),'music-'+state,544)
  }
  for(const [name,width] of Object.entries({paper:1450,radio:1200,cat:212})){
    await write(name==='cat'?src(name).trim({threshold:8}):src(name),name,width)
  }
  const desks=[[38,65,700,423],[783,139,712,349],[39,573,696,386],[783,551,710,407]]
  for (const [i,[left,top,width,height]] of desks.entries()){
    await write(src('desk').extract({left,top,width,height}),'desk'+(i+1),320)
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
