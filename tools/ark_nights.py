from ark_book_tabs import generate, source
from concurrent.futures import ThreadPoolExecutor
import json
root=source.parents[2]
def sheet(v):
    name,refs,details=v
    p=json.loads((source/'panel-bases.json').read_text('utf-8-sig'))
    p.pop('background',None)
    p.update(size='2048x1280',prompt='游戏关卡预览插画素材表，严格2行2列等分四张横版插画，铺满无边框无间隔，十字分界恰在正中，无文字无数字无界面。保持参考场景人物与原画色调，温馨南方小城夜景，按参考图手绘风格。每格中心大特写一个不同关键元素，确保缩小后可辨。按左上、右上、左下、右下顺序：'+details)
    (source/(name+'.json')).write_text(json.dumps(p,ensure_ascii=False,indent=2),'utf8')
    generate(name,[root/r for r in refs])
a='assets/art/scenes/'
b=a+'01-bedroom/background_after_turnover.webp'
with ThreadPoolExecutor(2) as pool:
    list(pool.map(sheet,[
    ('night-a',[a+'01-bedroom/background_final.webp',b],'①参考一，小孩安睡枕头上，床头灯；②参考二，翻身背对镜头，蓝白格被子和露出的小腿；③同卧室，黑色圆炸弹身体的蚊子带橙色火花引信，铜钩抓住它；④同卧室，蚊子吊着金色铜铃铛，铃声波纹。'),
    ('night-b',[a+'02-livingroom/background_final.webp',b,'local-assets/music-scene.webp'],'①参考一沙发边的玩偶熊与遥控器特写；②同一客厅停电，暗绿色夜视镜十字准星瞄准隐形蚊；③参考二卧室深夜窗台的旧黄铜镜片闪光；④参考三录音棚混音台前唯一一台黄铜喇叭音箱，蓝色声波与蚊子。'),
    ('night-c',[a+'scene5_river/background_final.webp'],'①钓鱼棚暖光马灯与铜钩；②金鱼从河面跃起溅水花，吊钩在上；③木板窄缝里飞出一群小蚊子，旁边旧收音机；④人类手掌追拍聚成一团的蚊子，背景马灯。'),
    ('night-d',['local-assets/music-scene.webp'],'①录音棚两台音箱一左一右，分裂蚊一分为二；②四只蚊子排成青色发光斜线飞向音箱；③特写炸弹蚊带点燃的引信和青色蓄力环；④音乐终章，金色黑胶唱片发光、红蓝紫舞台光束与飞舞音符。')]))
