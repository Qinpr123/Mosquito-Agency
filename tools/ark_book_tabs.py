"""Generate a 3:1 transparent sheet. Keep the original PNG and request together."""
from pathlib import Path
import json
import base64
import urllib.request
from urllib.error import HTTPError
from ark_home import ROOT, api_key

source = ROOT / "assets/sources/ark"


def generate(name="book-tabs", refs=()):
    original=source / (name+".png")
    request_file=source / (name+".json")
    if original.exists():
        print("Source already saved. No new generation.")
        return
    key = api_key()
    params=json.loads(request_file.read_text("utf-8-sig"))
    if refs:
        params["image"]=["data:image/png;base64,"+base64.b64encode(path.read_bytes()).decode() for path in refs]
    payload=json.dumps(params).encode()
    req = urllib.request.Request("https://ark.cn-beijing.volces.com/api/v3/images/generations",
        data=payload, headers={"Content-Type":"application/json","Authorization":"Bearer "+key})
    try:
        with urllib.request.urlopen(req, timeout=240) as response:
            item = json.load(response)["data"][0]
        if not item.get("url", "").startswith("https://"):
            raise SystemExit("No HTTPS result returned")
        with urllib.request.urlopen(item["url"], timeout=90) as response:
            data = response.read()
    except HTTPError as err:
        detail=json.loads(err.read()).get("error",{}) if err.code==400 else {}
        raise SystemExit(f"HTTP {err.code} "+str(detail.get("message",""))[:220].replace(key,"***")) from None
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise SystemExit("Expected PNG")
    with original.open("xb") as f:
        f.write(data)
    print("Saved", original.name)


if __name__ == "__main__":
    generate()
