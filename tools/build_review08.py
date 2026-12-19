"""Offline listening sheet for the sound effects used by the demo."""
import json
from build_demo import ROOT, uri

output = ROOT / 'dist/reviews/08-音效试听.html'
output.parent.mkdir(parents=True, exist_ok=True)

def pad(key, name):
    clips[key] = uri('assets/audio/sfx/' + key + '.mp3')
    return f'<button data-key="{key}">{name}</button>'

clips = {}
toys = ''
for toy, label in [('bear','小熊'), ('rabbit','垂耳兔'), ('duck','小黄鸭')]:
    img = uri(f'assets/art/ui/pass07/{toy}.webp')
    key = 'plush_' + toy
    toys += f'<article><img alt="" src="{img}"><h3>{label}</h3>{pad(key+"_talk","台词")}{pad(key,"短音")}</article>'
pads = ''.join(pad('beat_'+key, f'<kbd>{k}</kbd>{label}') for k,key,label in
               zip('ASDFG', ('kick','back','tom','lift','hat'), ('底鼓','军鼓','嗵鼓','切分','踩镲')))
gun = pad('air_shot','07 旧版') + pad('night_shot','08 夜视枪')
ui = ''.join(pad(key, label) for key,label in [('ui_tap','设置'), ('ui_depart','出发'), ('ui_home','回家'), ('coin_shower','支付')])
page = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>灭蚊事务所 · 08 音效试听</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at top,#254961,#101e30 71%);color:#fff2ce;min-height:100vh;font:16px/1.5 "Microsoft YaHei",sans-serif}
main{width:min(92%,800px);margin:auto;padding:4vh 0}
header,section,.row{display:flex;align-items:center;justify-content:space-between;gap:10px}
small{color:#8edfd8;letter-spacing:3px}h1{margin:2px 0;font-size:28px}h2{font-size:18px;margin:0 auto 0 0}
h3{margin:1px 0 10px}article,.row{border-radius:18px;background:#152f43;border:1px solid #426074;padding:16px}
article{flex:1;text-align:center;background:linear-gradient(#305669,#162e42)}
section,.row{margin-top:15px}
img{height:102px;width:100%;object-fit:contain;filter:drop-shadow(0 5px 4px #09172395)}
button{cursor:pointer;color:#fef0d0;background:#274862;font:inherit;font-weight:bold;border-radius:11px;border:1px solid #598098;padding:8px 13px;box-shadow:0 3px #081625;touch-action:manipulation}
article button+button{margin-left:6px}
button:hover,button:focus-visible{border-color:#f4c980}
button.on,button:active{color:#452701;background:#ffd481;transform:translateY(2px);box-shadow:0 1px #4a2f17}
kbd{color:#95f1e3;margin-right:7px}.on kbd{color:inherit}
p{font-size:14px;color:#c2d8dd}
@media(max-width:700px){section,.row{flex-wrap:wrap}h2{width:100%}article{padding:10px 3px}img{height:75px}button{padding:7px;font-size:14px}article button{display:block;width:86%;margin:6px auto!important}.row{justify-content:start;gap:7px}kbd{display:none}h1{font-size:24px}}
</style>
<main><header><div><small>灭蚊事务所  /  08</small><h1>夜班音效试听</h1></div><button id="stop">停止播放</button></header>
<section>TOYS</section>
<div class="row"><h2>夜视枪对比</h2>GUN</div>
<div class="row" id="pads"><h2>节拍诱蚊盒</h2>PADS</div>
<div class="row"><h2>事务所</h2>OFFICE</div>
<p>点按钮试听，或按 A S D F G 敲鼓。游戏里首次误拍玩偶会听到台词，再次误拍会听到短音。这里仅播放音效，方便单独听清细节。</p></main>
<script>
const clips=DATA, live=new Set(), pads=[...document.querySelectorAll('#pads button')];
function stopAll(){for(const a of live){a.pause();a.cleanup()}}
document.querySelector('#stop').onclick=stopAll;
document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{
  if(!pads.includes(b))stopAll();
  const a=new Audio(clips[b.dataset.key]); a.volume=.72; live.add(a);
  b.classList.add('on'); b.playing=a;
  a.cleanup=a.onended=a.onerror=()=>{live.delete(a);if(b.playing===a){b.playing=null;b.classList.remove('on')}};
  a.play().catch(a.cleanup);
});
addEventListener('keydown',e=>{if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)pads['asdfg'.indexOf(e.key.toLowerCase())]?.click()});
</script></html>"""
output.write_text(page.replace('TOYS',toys).replace('GUN',gun).replace('PADS',pads)
                  .replace('OFFICE',ui).replace('DATA',json.dumps(clips)),encoding='utf8')
