"""Ark sheets for pass 06, saved with their generation parameters."""
import sys, json
from concurrent.futures import ThreadPoolExecutor
from ark_book_tabs import generate, source

root = source.parents[2]
jobs = {
    'journal': ('2560x1408', True, '游戏界面透明底立绘，单独一本摊开的深海军蓝色皮面委托簿，左右两页等宽，画面正中垂直装订缝，宽高比1.86：1，严格正交俯视，横平竖直，四边完整。整齐厚实的象牙奶油纸完全空白，暖色柔和细腻纸张纤维，略微泛黄的边缘，边线自然微曲，圆润四角，边缘仅两三处极轻微磨旧小折痕。无破损、无撕裂、无污点、无散页。四周均匀露出约3%厚度的深靛蓝皮质封皮，低调缝线，四角有细巧黄铜包角。中间大面积平整干净，适合排版。细腻卡通游戏手绘2D赛璐璐，夜晚温暖灯光，无任何文字、无图案、无笔、无书签无其他物品，透明背景。', []),
    'home': ('2048x2048', True, '一枚精美卡通游戏UI图标，透明底，回到首页 Home 符号。正面平视，极简五边形小房子剪影，金黄色柔和高光的厚屋顶，暖奶油色房身，中央一个深海军蓝色拱形门洞，深巧克力色粗轮廓，轻微立体倒角，圆润的角。缩小到32px仍一目了然。无窗无工具无锤子无烟囱无地面无背景无圆形底无文字，居中一个图标。', []),
    'reel': ('2048x2048', True, '透明背景，单体游戏道具立绘。按参考捕蚊钩的手绘卡通笔触、材质和色板，制作配套的圆形黄铜绕线绞盘底座。只画一个正圆形渔线轮，正面完全正对镜头，中央铜制圆铆钉，三辐镂空金属轮毂，内圈细细缠绕的浅米色钓鱼线，中蓝灰色金属外圈带四颗铜钉，边缘琥珀色高光，暗棕描边。只要一个圆盘，无钩子无把手，无突出零件，无方向箭头，无文字无背景。', ['assets/art/ui/home/kit-hook.webp']),
    'studio': ('2560x1440', False, '以给定图为分镜参考重新绘制完整横版16:9游戏场景背景原画。精细手绘二维日系动画赛璐璐，深蓝星空暖黄照明，夜晚楼顶露台临时录音棚，保持参考图构图、灯光色调和人物同样的形象、姿势、位置，黑发年轻男乐手戴黑色耳机穿棕色连帽卫衣在右边绿色单人沙发上安睡，左侧原木吉他和唱机，地毯，前方线缆。中景左侧桌上是调音台，正中保留整片深蓝色天空留给游戏操作，远处城市灯火和月亮，天棚顶部一串小灯。画面自然干净，不添加任何UI、角标、字符、文字、logo、标识和边框。', ['local-assets/night/studio.webp']),
}
jobs['blue'] = ('2560x1408', True,
    '请重绘参考图的游戏空白书本素材，只改三个地方。首先外圈露出的皮革封皮改为鲜明的海蓝色，饱和宝石蓝，像明亮的蓝色牛仔布，绝不能是黑色、褐色或紫色，保留包角黄铜和浅棕缝线。其次书本要正交俯视，两页外边缘严格垂直，顶端与底部的宽度相同，纸张面积占满整本封皮的94%，左右各露出约3%的蓝色皮边。最后米白纸张微微做旧，细小的纸纤维、纸边轻微泛黄柔和磨损，有一处浅浅的小折角，禁止破损与撕裂，中央空白。保持图中左右页面等宽，书脊竖直居中，宽高比1.9:1，卡通手绘赛璐璐，空白无字，完整书本居中，透明背景，无任何其他物品。', ['assets/sources/ark/review06-journal.png'])
def run(name):
    size,alpha,prompt,refs=jobs[name]
    target='review06-'+name
    if (source/(target+'.png')).exists(): return
    params=json.loads((source/'night-a.json').read_text(encoding='utf-8-sig'))
    params.update(prompt=prompt,size=size,watermark=False)
    if alpha: params['background']='transparent'
    (source/(target+'.json')).write_text(json.dumps(params,ensure_ascii=False,indent=2),'utf8')
    generate(target,[root/r for r in refs])

if __name__=='__main__':
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(run,sys.argv[1:] or jobs))
