from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
sheet = Image.open(root / 'assets/sources/ark/home-open.png')
width = sheet.width // 3
for index, name in enumerate(('book', 'tools', 'house')):
    tile = sheet.crop((index*width, 0, (index+1)*width, int(sheet.height*.89)))
    tile = tile.crop(tile.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox())
    tile.thumbnail((192,192), Image.Resampling.LANCZOS)
    tile.save(root / f'assets/art/ui/home/open-{name}.png')
