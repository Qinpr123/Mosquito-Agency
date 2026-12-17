from ark_book_tabs import generate,source
from concurrent.futures import ThreadPoolExecutor
import json
def run(spec):
    name,size,prompt=spec
    params=json.loads((source/'panel-bases.json').read_text('utf-8-sig'))
    params.update(size=size,prompt=prompt)
    (source/(name+'.json')).write_text(json.dumps(params,ensure_ascii=False,indent=2),'utf8')
    generate(name,[source.parent/'jimeng'/'G1.png'] if name=='old-bench' else [])
with ThreadPoolExecutor(2) as pool:
    list(pool.map(run,[
    ('old-bench','2048x1152','参考图右侧老修理台的材料和气氛。只生成一个横版16:9工具修理台空白底板透明PNG，正上方俯视，四边平行画面。饱满占满画幅，四周仅留2%透明边距。上世纪中国南方小城修理铺，用了三十年的斑驳深棕旧木板，油渍、磨损包铜角、磕碰、木纹裂痕、边角铁钉。上方左边约45%是略微歪斜有磨损撕口的墨绿色旧帆布工作垫，光从左上照亮；右半边约52%放一叠微微歪斜的泛黄空白维修纸，上端一只旧黄铜夹，纸心平整明亮。下方整行留出20%高度的裸木桌面。精致手绘游戏美术。内部全空白，绝对不要工具、图标、文字、按钮、格子、人物、背景场景。'),
    ('mod-parts','2048x2048','透明底PNG道具图集。严格四列四行共16个独立零件，隐形正方网格，每个物件中心对准格心，占单格70%，各不接触，四周留足透明空白。复古南方小城修理铺手绘游戏图标，旧黄铜、胡桃木、搪瓷绿，精致深色描边，温暖柔光。第一排：缠布木握柄，宽大网格拍头，软皮护边，金色弹簧。第二排：小黄铜齿轮，绕线轮，三爪钩，弧形银色单钩。第三排：小型转轴，绿色夜视镜片，十字准星，带孔消音管。第四排：木节拍器，蓝色软垫，机械发条，黄铜唱片。无文字无标记无底框无场景。')]))
