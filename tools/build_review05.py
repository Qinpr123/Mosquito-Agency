"""Build an offline contact sheet from the current playable order and game art."""
import re
from html import escape
from build_demo import ROOT, uri

source = (ROOT / 'gameplay/gameplay-levels.js').read_text('utf-8')
order = list(map(int, re.search(r'const ORDER_CHAIN = \[([^\]]+)\]', source)[1].split(',')))
levels = {int(i): (scene, title) for i, scene, title in re.findall(
    r"^      no: (\d+),.*?commissionId: '([^']+)'.*?title: '([^']+)'", source, re.M | re.S)}
photos = [''] + re.findall(r"'([^']+\.webp)'", source.split('const nightArt=[null,')[1].split('];')[0])
assert len(order) == len({photos[i] for i in order}) == 20
clients = {'bedroom':('林豆豆','老巷卧室'), 'livingroom':('许知夏','对门客厅'),
           'river':('老钓客','河边钓鱼棚'), 'music':('唐节拍','天台录音棚')}
html = """<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>灭蚊事务所 · 第五轮美术对照</title>
<style>
@font-face{font-family:night;src:url(FONT)}
*{box-sizing:border-box}body{margin:0;background:#142537;color:#ffefcf;font:17px/1.5 night,sans-serif}
main{max-width:1120px;margin:auto;padding:24px 3vw 56px}header,section{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
h1,h2{margin:0;color:#ffd284}h1{font-size:28px}h2{font-size:20px}p,small{color:#b9cddd}
article{margin-top:28px;border-top:1px solid #a3adc54a;padding-top:16px}
div{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;margin-top:14px}
.faces{grid-template-columns:repeat(3,minmax(0,1fr))}
button{background:#faeacb;padding:6px;border:0;color:#412c1b;font:inherit;border-radius:4px;cursor:zoom-in}
button:hover,button:focus-visible{outline:3px solid #ffbf57}img{display:block;width:100%;aspect-ratio:1.84;object-fit:cover;margin-bottom:5px}
.faces img{aspect-ratio:1.72;object-position:center 33%}
dialog{background:#fff2d7;border:none;padding:8px;color:#49311f;text-align:center;cursor:zoom-out}
dialog::backdrop{background:#030d19df}dialog img{max-height:82vh;aspect-ratio:auto;object-fit:contain;max-width:86vw}
@media(max-width:680px){div{grid-template-columns:repeat(2,1fr);gap:8px}body{font-size:14px}button{padding:3px}.faces img{aspect-ratio:1}}
</style><main><header><h1>灭蚊事务所 · 美术对照</h1><small>验收 05　/　点击图片看原图</small></header>
<p>每位客户有三种结算表情。下排按场景列出五晚委托，数字对应首页「20 关直达」。</p>
""".replace('FONT', uri('assets/fonts/round.ttf'))


def tile(path, caption):
    return f'<button><img src="{uri(path)}" alt="">{escape(caption)}</button>'


for key, (name, scene) in clients.items():
    html += f'<article><section><h2>{name}</h2><small>{scene}</small></section><div class="faces">'
    for kind, label in [('lose', '失败'), ('low', '通关 · 不足四星'), ('win', '四星及以上')]:
        html += tile(f'assets/art/ui/pass05/{key}-{kind}.webp', label)
    html += '</div><div>'
    for pos, i in enumerate(order, 1):
        owner, title = levels[i]
        if owner == key:
            html += tile(photos[i], f'{pos:02d}　{title}')
    html += '</div></article>'
html += """</main><dialog aria-label="原图，点击关闭"><img alt=""><span></span></dialog>
<script>
const zoom=document.querySelector('dialog')
document.querySelectorAll('button').forEach(b=>b.onclick=()=>{
 zoom.querySelector('img').src=b.firstChild.src
 zoom.querySelector('span').textContent=b.textContent
 zoom.showModal()
})
zoom.onclick=()=>zoom.close()
</script></html>"""
out = ROOT / 'dist/reviews/05-美术对照.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
