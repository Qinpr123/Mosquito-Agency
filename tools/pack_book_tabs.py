from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root / 'assets/sources/ark/book-tabs.png'
dest = root / 'assets/art/ui/book'
dest.mkdir(parents=True, exist_ok=True)
with Image.open(source) as sheet:
    assert sheet.mode == 'RGBA' and sheet.width == sheet.height * 3
    size = sheet.height
    for index, name in enumerate(('lens','star','map')):
        x = size*index
        tile = sheet.crop((x,0,x+size,size))
        tile.resize((128,128),Image.Resampling.LANCZOS).save(dest / (name+'.png'),optimize=True)
