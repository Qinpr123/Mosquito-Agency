from ark_book_tabs import generate,source
from concurrent.futures import ThreadPoolExecutor
import json
def job(t):
 name,desc,size=t
 params=json.loads((source/'night-props.json').read_text('utf-8-sig'))
 params.update(prompt='透明底，精致手绘2D卡通休闲游戏独立素材，暖金色边光，深棕色清晰勾边，柔和厚涂，无字无框无底座无背景。'+desc,size=size)
 (source/(name+'.json')).write_text(json.dumps(params,ensure_ascii=False,indent=2),'utf-8')
 try: generate(name)
 except SystemExit as e:print(name,str(e)[:96])
with ThreadPoolExecutor(2) as pool:
 list(pool.map(job,[
 ('skills04','严格四列四行16枚同样大小抽象游戏技能徽记，等距对齐，每格正中单独完整一个图案，四周透明留空20%，轮廓粗大易读，黄橙色与青蓝、翠绿双色渐变，饱满立体高光，绝不是细线图标，不要实物。第一行从左向右：三道加速箭头、向外扩张的四箭头、护盾形勾、放射状冲击波；第二行：圆弧旋转箭头、两侧向内聚拢的箭头、成群三颗光点、发光虚线圈；第三行：扇形雷达光圈、十字准星、向外散开的波纹、对称沙漏形节拍菱形；第四行：月牙和星、半圆蓄力进度环、连击火焰、闪耀四芒星。','2560x2560'),
 ('mascot04','单个形象，横向构图，一只可爱橘白短毛猫咪，蓝绿色三角领巾，琥珀色眼睛，趴卧前爪平放，下巴轻贴前爪，正面偏右看，橘色尾巴在左侧微微翘起，整体低矮，完整轮廓，像绘本里的小助手。不要书，不要纸，不要地面，画面只有一只完整猫咪。','2304x1280'),
 ('chime04','单个游戏角色图标。一只飞行中的卡通蚊子，侧面朝左，黑棕细长腹部、长针状口器、六条细腿和两片透明浅蓝翅膀。两只脚下方用一根短细线悬挂金色小铃铛，铃铛小于身体，蚊子为主体占大部分，蚊子和铃铛是一个完整角色。','2048x2048')]))
