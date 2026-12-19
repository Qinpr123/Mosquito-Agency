"""在仓库任意位置运行，生成无需服务器的单文件 Demo，保留原图字节。"""
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist" / "灭蚊事务所-V2-美术整合.html"
MIME = {".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".mp3": "audio/mpeg",
        ".ttf": "font/ttf", ".woff2": "font/woff2"}


def uri(path):
    path = ROOT / path
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{MIME[path.suffix.lower()]};base64,{data}"


def read(path):
    return (ROOT / path).read_text(encoding="utf-8-sig")


def script(match):
    name = match[1]
    code = read(name)
    if "</script" in code.lower():
        raise ValueError(f"需转义脚本结束标签 {name}")
    return f"<script>\n/* {name} */\n{code}\n</script>"


def inline(html, extra_images=()):
    """内联脚本、样式、图片、字体与音视频，返回可脱离服务器运行的单文件 HTML。"""
    html = re.sub(r'<link rel="preload" href="assets/fonts/[^"]+"[^>]*>', "", html)
    html = re.sub(r'<script src="([^"?]+)(?:\?[^"]*)?"></script>', script, html)
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">',
                  lambda m: "<style>\n" + read(m[1]) + "\n</style>", html)
    # CSS 内相对 ui/ 的 ../assets 和脚本内相对根目录的 assets 同时支持。
    images = re.compile(r'(?:\.\./)?((?:assets/art|local-assets)/[\w./-]+\.(?:webp|png|jpe?g|svg))(?:\?v=[\w.-]+)?')
    cache = {p: uri(p) for p in set(images.findall(html)) | set(extra_images)}
    html = images.sub(lambda m: cache[m[1]], html)
    for p, data in cache.items():
        if p in extra_images:
            html = html.replace(p, data)
    # 样式里的展示字单独打包，附带字体许可。
    for font in sorted(set(re.findall(r"\.\./assets/fonts/([\w-]+\.(?:ttf|woff2))", html))):
        html = html.replace("../assets/fonts/" + font, uri("assets/fonts/" + font))
        if font in ("jinzhuan-game.ttf", "miaowu-game.ttf"):
            continue
        notice = read("assets/fonts/" + Path(font).stem + "-LICENSE.txt")
        html = html.replace("</head>", "<!-- " + notice.replace("--", "—") + " -->\n</head>", 1)
    song = "The_Arcade_Swat.mp3"
    if song not in html:
        raise ValueError("找不到终章音乐引用，请核对关卡配置")
    html = html.replace(song, uri(song))
    audio = ROOT / "assets/audio"
    values = {
        "SFX_DATA": {p.stem: uri(p) for p in sorted((audio / "sfx").glob("*.mp3"))},
        "BGM_DATA": {"office": uri(audio / "bgm/office_theme.mp3"),
                     "night": uri(audio / "bgm/night_loop.mp3")},
        "FONT_CN_DATA": uri("assets/fonts/noto900.woff2"),
    }
    data = "\n".join(f"window.{k}={json.dumps(v)};" for k, v in values.items())
    html = html.replace("</head>", f"<script>{data}</script>\n</head>", 1)
    if "<script src=" in html or '<link rel="stylesheet"' in html or "</head>" not in html:
        raise ValueError("入口格式有变化，请核对脚本、样式和资源是否内嵌")
    return html, len(cache)


def build():
    html, count = inline(read("index.html"))
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(html, encoding="utf-8", newline="\n")
    print(f"{OUTPUT.name}  {OUTPUT.stat().st_size / 1048576:.1f} MiB  {count} 张图片")


if __name__ == "__main__":
    build()
