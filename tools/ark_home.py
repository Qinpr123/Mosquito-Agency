"""Generate the homepage props with Ark. No API keys stored in the project."""
import base64
import getpass
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = ROOT / "assets/art/ui/home"


def api_key():
    key = os.getenv("ARK_API_KEY")
    if not key and os.name == "nt":
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as env:
                key = winreg.QueryValueEx(env, "ARK_API_KEY")[0]
        except OSError:
            pass
    if not key and sys.stdin.isatty():
        key = getpass.getpass("Ark API key (hidden): ")
    if not key:
        raise SystemExit("ARK_API_KEY missing")
    return key.strip()


def main():
    out = HOME / "ark-home.png"
    if out.exists():
        raise SystemExit("ark-home.png already exists")
    key = api_key()
    payload = dict(model="doubao-seedream-5-5-261028", size="2K",
        image="data:image/png;base64," + base64.b64encode((HOME / "home-sprites.png").read_bytes()).decode(),
        prompt="参照图中角色和道具，生成透明底正方形游戏素材表，2行2列等分，每格中央一个完整道具，四周留白15%。左上蓝色活页委托簿金扣，右上橙色金属手提工具箱，左下小木屋与铁锤，右下系蓝领巾拿白纸条的橘白猫。精致手绘2D游戏厚涂，轮廓完整，绝不画文字、界面、背景和格线。",
        response_format="url", output_format="png", background="transparent",
        stream=False, watermark=True)
    req = urllib.request.Request("https://ark.cn-beijing.volces.com/api/v3/images/generations",
        data=json.dumps(payload).encode(), headers={"Content-Type":"application/json","Authorization":"Bearer "+key})
    with urllib.request.urlopen(req, timeout=240) as response:
        url=json.load(response)["data"][0]["url"]
    if not url.startswith("https://"):
        raise ValueError("Expected HTTPS")
    with urllib.request.urlopen(url,timeout=90) as response:
        data=response.read()
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError("Expected PNG")
    out.write_bytes(data)


if __name__ == "__main__":
    main()
