"""Bundle runtime assets and inventory the complete source archive. Python 3.10+."""
import argparse
import base64
from hashlib import sha256
from pathlib import Path
import re
import subprocess
import zipfile

from build_demo import ROOT, OUTPUT

RUNTIME = ('assets/art', 'assets/fonts', 'assets/audio', 'local-assets', '音游关卡',
           'The_Arcade_Swat.mp3')
SOURCES = 'assets/sources'
TARGET = OUTPUT.with_name('Mosquito-Assets.zip')
MANIFEST = ROOT / 'ASSETS.sha256'


def inventory():
    # Restrict the package to tracked files. GitHub "Download ZIP" has no .git.
    if (ROOT / '.git').exists():
        data = subprocess.check_output(
            ['git', 'ls-files', '-z', '--', *RUNTIME, SOURCES], cwd=ROOT)
        return sorted(set(data.decode('utf8').strip('\0').split('\0')))
    return sorted(line.split('  ', 1)[1] for line in MANIFEST.read_text('utf8').splitlines())


def read_asset(name):
    p = ROOT / name
    if not p.resolve().is_relative_to(ROOT) or p.is_symlink():
        raise ValueError(f'Outside project or symlink: {name}')
    data = p.read_bytes()
    if not data or data.startswith(b'version https://git-lfs.github.com/spec/'):
        raise ValueError(f'Missing asset bytes: {name}')
    return data


def verify_demo(expected):
    html = OUTPUT.read_text('utf8')
    embedded = {sha256(base64.b64decode(m[1], validate=True)).hexdigest()
                for m in re.finditer(r'data:[\w.+/-]+;base64,([a-zA-Z0-9+/=]+)', html)}
    if not embedded or embedded - set(expected.values()):
        raise ValueError('Embedded assets absent from runtime files. Stage assets and rebuild demo.')
    for name, digest in expected.items():
        if name.startswith(('assets/audio/sfx/', '音游关卡/')) and name.endswith('.mp3'):
            if digest not in embedded:
                raise ValueError(f'Audio missing from demo: {name}')
    return len(embedded)


def verify_zip(path, expected):
    with zipfile.ZipFile(path) as archive:
        if sorted(archive.namelist()) != sorted(expected):
            raise ValueError('ZIP paths differ from the game asset list')
        for name, digest in expected.items():
            if sha256(archive.read(name)).hexdigest() != digest:
                raise ValueError(f'Stale or damaged ZIP entry: {name}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify without rewriting')
    args = parser.parse_args()
    files = {name: sha256(read_asset(name)).hexdigest() for name in inventory()}
    manifest = ''.join(f'{digest}  {name}\n' for name, digest in files.items())
    runtime = {k: v for k, v in files.items() if not k.startswith(SOURCES + '/')}
    count = verify_demo(runtime)
    if args.check:
        previous = MANIFEST.read_text('utf8')
        if manifest != previous:
            changed = set(previous.splitlines()) ^ set(manifest.splitlines())
            raise ValueError('Inventory differs: ' + ', '.join(sorted({s[66:] for s in changed})[:12]))
        verify_zip(TARGET, runtime)
    else:
        temp = TARGET.with_suffix('.zip.tmp')
        with zipfile.ZipFile(temp, 'w') as archive:
            for name in runtime:
                # Stable entry order, timestamp and attributes across clean checkouts.
                info = zipfile.ZipInfo(name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, read_asset(name), compress_type=zipfile.ZIP_DEFLATED)
        verify_zip(temp, runtime)
        temp.replace(TARGET)
        MANIFEST.write_text(manifest, encoding='utf8', newline='\n')
    print(f'{len(runtime)} runtime files, {len(files)-len(runtime)} source files, '
          f'{count} unique embedded assets verified.')


if __name__ == '__main__':
    main()
