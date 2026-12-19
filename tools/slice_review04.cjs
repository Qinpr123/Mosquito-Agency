/* Run from repository root with sharp installed. Keep the full Ark sheets in assets/sources. */
const sharp = require('sharp'), fs = require('node:fs')
const out='assets/art/ui/field/'
fs.mkdirSync(out,{recursive:true})
const source=name=>sharp('assets/sources/ark/'+name+'04.png')
async function cut(name, input, width) {
  const png=await input.png().toBuffer()
  await sharp(png).trim({threshold:12}).resize({width}).webp({quality:92}).toFile(out+name+'.webp')
}
async function main(){
  await cut('mascot',source('mascot'),480)
  await cut('chime',source('chime').extract({left:100,top:180,width:1840,height:1640}),360)
  const keys='move range acc shock aim reel grab magnet vision hit scare timing calm hold tone star'.split(' ')
  // Pixel bounds measured on a 600px preview of the 4x4 sheet.
  const edges=[0,164,304,436,600], rows=[0,165,295,435,600]
  const px=x=>Math.round(x*2560/600)
  for(const [i,key] of keys.entries()){
    const x=i%4,y=i>>2,left=px(edges[x]),top=px(rows[y])
    await cut(key,source('skills').extract({left,top,width:px(edges[x+1])-left,height:px(i===15?565:rows[y+1])-top}),128)
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
