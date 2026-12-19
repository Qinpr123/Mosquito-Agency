"""Generate an offline settings comparison with the actual game's audio and controls."""
from build_demo import ROOT, uri, OUTPUT
from pathlib import Path
import subprocess
import tempfile

def settings_cards(folder):
    subprocess.run(['node', '-e', """
const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
   const page=await browser.newPage({viewport:{width:1440,height:810}})
   await page.goto(process.argv[1]+'?skipIntro&test')
   await page.locator('#dhGear').click({timeout:8000})
   for(let i=0;i<3;i++){
     await page.locator('.card-themes button').nth(i).click()
     await page.waitForTimeout(350)
     await page.locator('#modal .mcard').screenshot({path:process.argv[2]+'/'+i+'.jpg',quality:95})
   }
 }finally{await browser.close()}
})()
""", OUTPUT.as_uri(), str(folder)], check=True)
    cards = []
    for i, title in enumerate(['帆布工具包','复古电台','月牙手账']):
        cards.append(f'<button class="card"><img alt="{title}" src="{uri(folder/f"{i}.jpg")}"><strong>0{i+1}　{title}</strong></button>')
    return ''.join(cards)

def build():
    with tempfile.TemporaryDirectory() as folder:
        cards = settings_cards(Path(folder))
    toys = ''
    for key, name in [('bear','小熊'),('rabbit','兔子'),('duck','小鸭')]:
        toys += f'<section><img alt="" src="{uri(f"assets/art/ui/pass07/{key}.webp")}"><b>{name}</b>'
        for suffix, label in [('_talk','说话'),('','短音效')]:
            audio = uri(f'assets/audio/sfx/toy_{key}{suffix}.mp3')
            toys += f'<button class="voice" data-src="{audio}">▶ {label}</button>'
        toys += '</section>'
    songs = ''
    for i, file in enumerate(sorted((ROOT/'音游关卡').glob('*.mp3'))):
        name = file.stem[2:].replace('_',' ')
        songs += f'<label><b>{i+16}　{name}</b><audio controls preload="metadata" src="{uri(file)}"></audio></label>'
    html = """<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>灭蚊事务所 · 设置卡与声音试听</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:32px clamp(16px,4vw,70px) 56px;max-width:1560px;background:linear-gradient(145deg,#233953,#0e1c30 62%);color:#f9ebd2;font:16px/1.55 "Microsoft YaHei",sans-serif}
h1,h2{margin:5px 0;color:#ffe4a4}h2{margin-top:28px;font-size:21px}small{letter-spacing:3px;color:#d1a76d}p{margin:4px 0 16px;color:#c7d6e8}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}button{font:inherit;border:none;cursor:pointer;color:inherit}
.card,section,label{background:#293e57;border-radius:16px;border:1px solid #f3d19944;padding:10px;box-shadow:0 6px 12px #06111e4d}
.card img{display:block;width:100%;border-radius:10px;margin-bottom:9px}button:hover,button.on{filter:brightness(1.15);outline:2px solid #ffca71}
section,label{display:flex;align-items:center;gap:10px;flex-wrap:wrap}section img{width:52px;height:55px;object-fit:contain}
section b,label b{margin-right:auto}.voice{background:#ffda84;color:#482c18;border-radius:18px;font-weight:bold;padding:6px 12px;font-size:14px}
label{margin-top:9px;padding:10px 20px}audio{width:min(680px,65%);height:35px}dialog{padding:0;border:none;background:none;cursor:zoom-out}dialog img{display:block;max-width:90vw;max-height:88vh}dialog::backdrop{background:#060f20dc}
@media(max-width:1050px){.grid{grid-template-columns:1fr}.card{max-width:600px;margin:auto}audio{width:100%}}
</style><small>灭蚊事务所　 /　试玩 07</small><h1>设置卡与声音试听</h1>
<p>点击图片放大。在游戏设置左下角点「帆布」「电台」或「手账」就能换样式。</p>
<div class="grid">@CARDS@</div><h2>对门客厅 · 玩偶</h2><p>误击同一只玩偶时，先说话，再响一声，依次轮换。</p>
<div class="grid">@TOYS@</div><h2>天台录音棚 · 五首原曲</h2><p>这里可以听全曲。游戏中前四关从鼓点清晰的段落切入，时长跟随谱面。</p>@SONGS@
<dialog><img alt="设置卡放大预览"></dialog>
<script>
const popup=document.querySelector('dialog'),voice=new Audio()
for(const el of document.querySelectorAll('.card'))el.onclick=()=>{popup.firstElementChild.src=el.querySelector('img').src;popup.showModal()}
popup.onclick=()=>popup.close()
function stopExcept(a){for(const x of [voice,...document.querySelectorAll('audio')])if(x!==a)x.pause()}
for(const el of document.querySelectorAll('audio'))el.onplay=()=>stopExcept(el)
const clear=()=>document.querySelectorAll('.on').forEach(el=>el.classList.remove('on'))
voice.onpause=clear
for(const el of document.querySelectorAll('.voice'))el.onclick=()=>{stopExcept(voice);voice.src=el.dataset.src;voice.play().then(()=>{clear();el.classList.add('on')})}
</script></html>"""
    target = ROOT/'dist/reviews/07-设置卡与试听.html'
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text(html.replace('@CARDS@',cards).replace('@TOYS@',toys).replace('@SONGS@',songs), encoding='utf8')

if __name__ == '__main__':
    build()
