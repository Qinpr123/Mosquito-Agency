const sharp=require('sharp'),fs=require('node:fs')
const out='assets/art/ui/pass07/'
fs.mkdirSync(out,{recursive:true})
async function run(){
 // Flatten the nested SVG once so skewed sign crops always use the same source pixels.
 const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true})
 try {
   const page=await browser.newPage({viewport:{width:1920,height:1080}})
   await page.goto(require('url').pathToFileURL(require('path').resolve('assets/art/ui/home/estate-4-center.svg')).href)
   await sharp(await page.screenshot()).webp({quality:96}).toFile(out+'office4.webp')
 } finally {await browser.close()}
 for(const [name,w] of Object.entries({card0:1200,card1:1200,card2:1200,room:1920,duck:190,bear:190,rabbit:190,spanner:110})){
   const im=sharp('assets/sources/ark/review07-'+name+'.png')
   if(w<=190)im.trim({threshold:7})
   await im.resize({width:w}).webp({quality:92}).toFile(out+name+'.webp')
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
