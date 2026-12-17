from ark_book_tabs import generate,source
from concurrent.futures import ThreadPoolExecutor
import json
def run(spec):
    name,ref,size,prompt=spec
    params=json.loads((source/'panel-bases.json').read_text('utf-8-sig'))
    params.update(size=size,prompt='制作游戏道具透明PNG精灵图，仅参考图中右侧面板道具的手绘厚涂风格，暖金边缘光，深色清晰轮廓，手游小尺寸可辨，三分之四视角，物件各自独立。严格等宽等高隐形网格，每格主体居中且占格宽高约76%，四周透明留白，绝不跨格。禁止文字数字、场景背景、标签、格线。'+prompt)
    (source/(name+'.json')).write_text(json.dumps(params,ensure_ascii=False,indent=2),'utf8')
    generate(name,[source.parent/'jimeng'/(ref+'.png')])
with ThreadPoolExecutor(2) as pool:
    list(pool.map(run,[
    ('workshop-items','D1a','1920x1280','严格三列两行共六个。上排从左到右：斜放的蜂蜜棕木柄网孔苍蝇拍；弯曲银钢单钩带黄铜握把的捕蚊钩；斜放的黑色夜视灭蚊枪带翠绿发光瞄准镜。下排从左到右：木盒上双金色喇叭的复古留声机；正视图方形深棕木匣凹槽，深色丝绒内衬，内凹阴影，细黄铜包边四角铆钉，内部完全空白；小巧的金铜挂锁。'),
    ('estate-models','E2a','2560x2048','严格五列四行，共20件不同的迷你建筑沙盘模型，均带薄木底座，朝向一致，每行严格五个，从左到右依次是招牌、门窗、桌子、楼梯、墙体。第一行：木框空白店招、敞开木门、木质书桌台灯、水泥楼梯、铁皮屋顶木墙。第二行：搪瓷招牌、青漆格窗、实木柜台、红砖台阶、红砖青瓦墙。第三行：发光灯箱、铝框玻璃门、双屏工作台、石阶钢扶手、石材立面。第四行：黑金招牌带金色星徽、全景落地窗、大理石前台、灯带玻璃梯、蓝色玻璃幕墙。每一格只有一个完整模型，颜色逐行从暖木色升级到现代蓝金色。')]))
