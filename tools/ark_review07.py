"""Rebuild the living-room and repair sprites with the same Seedream settings as pass 06."""
import json
from concurrent.futures import ThreadPoolExecutor
from ark_book_tabs import source, generate
room = source.parents[2] / 'assets/art/scenes/02-livingroom/background_final.webp'
jobs = {
    'room': '编辑参考图。只移除架子上的小熊玩偶、兔子玩偶、黄色鸭子玩偶和沙发靠枕上的黑色电视遥控器。填补成空无一物的深色木格子和空靠枕。其他像素保持原样，保留原镜头、所有物体的位置比例、柜子布局、夜灯阴影和睡在沙发上的成年女性，16比9，无字无水印。',
    'bear':'正面坐姿的焦糖棕色毛绒小熊玩偶，奶油色嘴巴和脚掌，红色领结，缝线，温柔可爱，饱满圆润。',
    'rabbit':'正面坐姿的象牙白色布偶兔，长长的粉内耳一只微弯，黑色亮眼，手缝线，胸前一小块浅青色领巾。',
    'duck':'一只可爱的浴室橡胶小黄鸭，亮金黄饱满肚子，侧面朝左，橙色嘴，黑色亮眼，翘起小尾巴。',
    'spanner':'游戏装修确认按钮上的单个大号开口扳手图标，黄铜色厚重金属，靛蓝防滑握柄，奶油色高光和巧克力色深描边，从左下到右上斜放。清晰简洁轮廓。'
}
def run(key):
    target='review07-'+key
    params=json.loads((source/'night-a.json').read_text('utf-8-sig'))
    prompt=jobs[key]
    if key!='room':
        prompt='透明背景，单独一件居中且完整的道具立绘，精致卡通手游手绘赛璐璐，清晰深棕描边，左侧暖灯金色轮廓光，右侧深蓝环境阴影，材质细腻，'+prompt+'只画单个道具，无文字，无白边无底座无背景无地面无投影，无水印。'
        params['background']='transparent'
    params.update(size='2560x1440' if key=='room' else '2048x2048',watermark=False,prompt=prompt)
    (source/(target+'.json')).write_text(json.dumps(params,ensure_ascii=False,indent=2),'utf8')
    generate(target,[room] if key=='room' else [])
if __name__=='__main__':
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(run,jobs))
