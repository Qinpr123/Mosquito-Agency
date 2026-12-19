"""Generate a self-contained review player from the game's sound files."""
from build_demo import ROOT, uri

effects = [
    ('老式电话铃', 'desk_ring'), ('猫叫一', 'mew0'), ('猫叫二', 'mew1'), ('猫叫三', 'mew2'),
    ('手拍', 'hand_hit'), ('抛钩放线', 'cast_line'), ('钩爪扣合', 'hook_latch'),
    ('绞盘收线', 'reel_in'),
    ('夜视蚊枪', 'air_shot'), ('节拍诱蚊盒', 'pulse_box')
]
songs = [('天台试音', '80'), ('左耳右耳', '86'), ('星光成串', '86 → 92'),
         ('屏住呼吸', '90 → 94'), ('天亮以前', '120')]


def button(title, path, detail=''):
    return f'<button data-src="{uri(path)}"><span>{title}</span><small>{detail}</small></button>'


def build():
    pads = ''.join(button(name, f'assets/audio/sfx/{key}.mp3') for name, key in effects)
    playlist = ''.join(button(f'{i}　{name}', f'assets/audio/bgm/stage{i}.mp3'
                              if i < 20 else 'The_Arcade_Swat.mp3', bpm+' BPM')
                       for i, (name, bpm) in enumerate(songs, 16))
    html = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>灭蚊事务所 · 声音试听</title>
<style>
@font-face{font-family:round;src:url(@FONT@)}
*{box-sizing:border-box}body{background:#0c1927;color:#ffecc5;font:17px round,sans-serif;margin:0}
main{width:min(96%,960px);margin:4vh auto}header{background:linear-gradient(90deg,#102339 4%,#0c1e31c9 44%,transparent 87%),url(@STUDIO@) center 44%/cover;
padding:28px;border:1px solid #947456;border-radius:18px;box-shadow:0 12px 32px #0005}
h1,h2{margin:0;font-weight:400}h1{font-size:clamp(24px,4vw,38px);letter-spacing:.04em}
h2{font-size:21px;margin:0 0 14px;color:#ffcc73}audio{display:block;width:min(100%,440px);height:40px}
output{display:block;color:#ffcf78;margin:13px 0}
article{display:grid;grid-template-columns:1.16fr 1fr;gap:32px;padding:26px 4px}
section>div{display:grid;gap:10px}.pads{grid-template-columns:repeat(2,1fr)}.pads button{height:50px;gap:12px;padding:0 14px}
button{font:inherit;display:flex;align-items:center;gap:14px;color:inherit;cursor:pointer;padding:0 16px;background:linear-gradient(#29445c,#1c3448);height:50px;border:1px solid #537086;border-radius:12px;box-shadow:0 3px #060d17}
button:before{content:"";border:6px solid transparent;border-right:0;border-left:10px solid #ffce77}
button:hover,button:focus-visible{border-color:#ffce77}
button.active{color:#412d14;background:#ffcf7b;border-color:#ffedaf}
button.active:before{border-left-color:#412d14}
small{margin-left:auto;font:600 13px system-ui;opacity:.84}small:empty{display:none}
footer,a{color:#a3b9cc;font:14px/1.7 system-ui}footer{border-top:1px solid #36526b;padding-top:14px}
@media(max-width:710px){main{margin:10px auto}article{grid-template-columns:1fr}.pads button{height:68px}button{font-size:15px}header{padding:16px}}
</style>
<main><header><h1>灭蚊事务所 · 声音试听</h1>
<output aria-live="polite">点选下方音效或曲目试听</output><audio controls></audio></header>
<article><section><h2>事务所与工具</h2><div class="pads">@PADS@</div></section>
<section><h2>天台录音棚</h2><div>@SONGS@</div></section></article>
<footer>06 版　按游戏原文件试听，实战时音量会随设置变化。第 16 至 19 关为新配乐，第 20 关沿用原曲。<br>
猫叫节选自 <a href="https://commons.wikimedia.org/wiki/File:Meow_of_a_pleading_cat.oga">Heismark 的公有领域录音</a>，已剪辑并调整音高。</footer></main>
<script>
const player=document.querySelector('audio'), title=document.querySelector('output')
player.volume=.65
for(const button of document.querySelectorAll('button'))button.onclick=()=>{
  document.querySelector('.active')?.classList.remove('active')
  button.classList.add('active')
  title.textContent=button.querySelector('span').textContent
  player.src=button.dataset.src
  player.play().catch(e=>{if(e.name!=='AbortError')title.textContent='请点击播放器的播放键'})
}
</script></html>"""
    out = ROOT / 'dist/reviews/06-声音试听.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html.replace('@FONT@', uri('assets/fonts/round.ttf'))
                   .replace('@STUDIO@', uri('assets/art/ui/pass06/studio.webp'))
                   .replace('@PADS@', pads).replace('@SONGS@', playlist), encoding='utf8')


if __name__ == '__main__':
    build()
