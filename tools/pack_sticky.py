from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
sheet=Image.open(root/'assets/sources/ark/sticky-tabs.png')
for name,x,r in [('info',0,202),('goals',202,392),('route',392,600)]:
    tile=sheet.crop(tuple(round(k*sheet.width/600) for k in (x,0,r,175)))
    tile=tile.crop(tile.getchannel('A').point(lambda a:255 if a>30 else 0).getbbox())
    tile.thumbnail((400,300),Image.Resampling.LANCZOS)
    tile.save(root/f'assets/art/ui/book/sticky-{name}.png')
