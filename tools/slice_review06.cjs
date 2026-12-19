const sharp=require("sharp"),fs=require("node:fs")
const out="assets/art/ui/pass06/"
fs.mkdirSync(out,{recursive:true})
async function run(){
  for(const [key,w] of Object.entries({studio:1920,journal:1800,blue:1800,home:160,reel:240})){
    const im=sharp("assets/sources/ark/review06-"+key+".png")
    if(key!=="studio")im.trim({threshold:9})
    const {width,height}=await im.resize({width:w}).webp({quality:93}).toFile(out+key+".webp")
    console.log(key,width,height)
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
