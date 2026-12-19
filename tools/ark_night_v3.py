from ark_book_tabs import source,generate,ROOT
import json
from concurrent.futures import ThreadPoolExecutor
def run(task):
 name,size,desc,ref=task
 params=json.loads((source/'workshop-items.json').read_text('utf-8-sig'))
 params.update(size=size,prompt=desc)
 (source/(name+'.json')).write_text(json.dumps(params,ensure_ascii=False,indent=2),'utf-8')
 if ref:
  from PIL import Image
  refout=source/(name+'-ref.png')
  Image.open(ROOT/ref).save(refout)
  generate(name,[refout])
 else: generate(name)
with ThreadPoolExecutor(2) as pool:
 list(pool.map(run,[
 ('night-instruments','2560x1280','透明底2D手绘卡通游戏素材图集，两行每行四个图标，等距排列，彩色，无框无文字，物体居中留白。温暖夜灯氛围，清晰勾边，柔和厚涂。第一行依次为：带翼金色黄铜小铃铛，复古木头蓝绿音响带金色扬声器，黑胶唱片红色圆心，三分之一圆的黑胶唱片碎片。第二行依次为：侧身绿色小青蛙，鼓腮绿色小青蛙，向左跃起的金色鲤鱼，水花。',None),
 ('night-props','2560x1280','透明底2D手绘卡通游戏素材图集，严格4列2行均匀网格，8枚分离的彩色小图标，每格一个居中完整物品，占格子70%，透明留白。深棕色轮廓、暖黄高光、柔和厚涂，形状简洁清晰，无文字无边框无底座。上排左至右：点亮的老式煤油马灯，蓝色玻璃水瓶，红色收音机，黑色遥控器。下排左至右：牛皮纸箱，摞在一起的两本杂志，红色汽水罐，蓝色沙发方抱枕。',None),
 ('studio-v3','2560x1440','按参考图精修横屏16:9的2D手绘卡通游戏场景，严格保持原构图透视、人物位置和大小、城市夜色和暖黄台灯，少年戴耳机盖被子在右侧睡觉。上方远景城市天际线留空。中间混音台干净平整，前景地毯留开阔空间放游戏道具，增加天台录音棚氛围，左侧吉他、音响、暖色串灯和小型舞台灯架，靛蓝夜色、月亮和暖橙色边缘光，精致手绘厚涂，细腻但不杂乱。无文字无蚊子无UI无图标。','local-assets/music-scene.webp')]))

