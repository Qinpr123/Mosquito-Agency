"""Archive game resources and check the embedded demo against them."""
import base64
import hashlib
from pathlib import Path
import re
import subprocess
import zipfile
from build_demo import ROOT, OUTPUT

paths = ['assets/art', 'assets/fonts', 'assets/audio', 'local-assets', '音游关卡', 'The_Arcade_Swat.mp3']
names = subprocess.check_output(['git', 'ls-files', '-z', '--', *paths], cwd=ROOT).decode().split('\0')
target = OUTPUT.with_name('Mosquito-Assets.zip')
temp = target.with_suffix('.zip.tmp')
html = OUTPUT.read_text('utf8')
embedded = {hashlib.sha256(base64.b64decode(m[1], validate=True)).digest()
            for m in re.finditer(r'data:[\w.+/-]+;base64,([a-zA-Z0-9+/=]+)', html)}
if not embedded:
    raise ValueError('No embedded assets')
with zipfile.ZipFile(temp, 'w', zipfile.ZIP_DEFLATED) as archive:
    for name in filter(None, names):
        archive.write(ROOT / name, name)
with zipfile.ZipFile(temp) as archive:
    contents = {hashlib.sha256(archive.read(n)).digest() for n in archive.namelist()}
    if embedded - contents:
        raise ValueError('Missing embedded assets in ZIP. Check tracked files and rebuild demo.')
    print(len(archive.namelist()), 'files,', len(embedded), 'unique embedded assets verified')
temp.replace(target)
