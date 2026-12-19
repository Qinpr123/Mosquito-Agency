const sharp=require('sharp'),fs=require('node:fs')
const dir='assets/art/ui/pass05/'
fs.mkdirSync(dir,{recursive:true})
const src=name=>sharp('assets/sources/ark/review05-'+name+'.png')
async function save(image,name,width,transparent=false){
  const input=sharp(await image.png().toBuffer())
  if(transparent)input.trim({threshold:10})
  await input.resize({width}).webp({quality:91}).toFile(dir+name+'.webp')
}
async function sheet(source,names,nx,ny,width,alpha=false,edges=null){
  const {width:w,height:h}=await src(source).metadata()
  console.log(source,w,h)
  for(const [i,name] of names.entries()){
    const col=i%nx,row=Math.floor(i/nx),pad=alpha?0:10
    const left=Math.round(w*(edges?.[col]??col/nx))+pad,top=Math.round(h*row/ny)+pad
    const right=Math.round(w*(edges?.[col+1]??(col+1)/nx))-pad
    await save(src(source).extract({left,top,width:right-left,height:Math.floor(h/ny)-2*pad}),name,width,alpha)
  }
}
async function run(){
  for(const [i,c] of ['bedroom','livingroom','river','music'].entries())
    await sheet('reactions'+i,['win','low','lose'].map(k=>c+'-'+k),3,1,496)
  await sheet('guide',['point','fix','lie'],3,1,256,true,[0,.33,.63,1])
  await sheet('pond',['fish','frog','leap'],3,1,216,true)
  await sheet('windows',['night-20','night-3','night-10','storybook'],2,2,384)
  await sheet('thumbs',['night-17','night-18','night-19','night-21'],2,2,384)
  await save(src('paper'),'journal',1760,true)
  await save(src('bank'),'river',1920)
  await save(src('bell'),'bell',340,true)
}
run().catch(e=>{console.error(e);process.exitCode=1})
