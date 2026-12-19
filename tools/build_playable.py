"""生成以选关预览为首页的单文件体验：预览页 + 同源内嵌游戏 + 全部素材与音轨。"""
import base64
import json
import re

from build_demo import MIME, ROOT, inline, read

OUTPUT = ROOT / "dist" / "灭蚊事务所-试玩整合版.html"


def data_uri(path):
    fp = ROOT / path
    raw = base64.b64encode(fp.read_bytes()).decode("ascii")
    return f"data:{MIME[fp.suffix.lower()]};base64,{raw}"


def pack_game():
    game, _ = inline(read("index.html"))
    # srcdoc 内 location.search 为空：用父页注入的查询串统一兜底（test / skipIntro / level）。
    shim = (
        "<script>(function(){var q='';try{q=(window.parent!==window&&window.parent.__previewQuery)||'';}"
        "catch(e){}window.__PREVIEW_QS=q;})();</script>"
    )
    if "<head>" not in game:
        raise ValueError("游戏入口缺少 <head>")
    game = game.replace("<head>", "<head>" + shim, 1)
    game = game.replace("location.search", "(window.__PREVIEW_QS||location.search)")
    # 内嵌页固定使用独立测试存档；游戏内切模式会整页跳转，改为由父页提示。
    pattern = re.compile(r"switchMode\(test\) \{.*?\n    \}", re.S)
    m = pattern.search(game)
    if not m:
        raise ValueError("game-save.js 模式切换代码有变化，请同步构建脚本")
    game = game[:m.start()] + (
        "switchMode(test) {\n"
        "      if (test === this.test) return;\n"
        "      if (window.parent !== window && window.parent.__previewModeHint) { window.parent.__previewModeHint(); return; }\n"
        "      try { localStorage.setItem(key, test ? '1' : '0'); }\n"
        "      catch { alert('请允许浏览器保存本地数据后再切换模式。'); return; }\n"
        "      location.reload();\n"
        "    }"
    ) + game[m.end():]
    return game


OPEN_GAME = """function openGame(no){
  const lv = LV[no], t = TOOL[lv.tool];
  window.__previewQuery = '?test&skipIntro&level=' + no;
  currentNo = no;
  playTitle.innerHTML = '顺序 <b>' + pad2(orderOf(no)) + '</b> · ' + lv.title +
    ' · 第' + lv.night + '夜 · ' + t.name;
  playEl.classList.add('on');
  switchPanel.classList.remove('on');
  switchBtn.classList.remove('on');
  buildSwitchPanel();
  if (!frameEl.dataset.loaded) {
    frameEl.dataset.loaded = '1';
    frameEl.onload = () => {
      try { frameEl.contentWindow.__startLevel(currentNo); } catch (e) {}
      setTimeout(focusGame, 30);
    };
    frameEl.srcdoc = window.__GAME_HTML;
  } else {
    try { frameEl.contentWindow.__startLevel(no); } catch (e) {}
  }
  setTimeout(focusGame, 60);
}

window.__previewModeHint = () => {
  const tip = document.createElement('div');
  tip.textContent = '试玩版固定使用独立测试存档，解锁与经营请进事务所首页体验。';
  tip.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99;padding:9px 16px;border-radius:999px;background:#1c2a23;color:#ffe6ab;border:1px solid #40544a;font:13px/1 ui-sans-serif,system-ui,sans-serif';
  document.body.appendChild(tip);
  setTimeout(() => tip.remove(), 2600);
};
"""


def build():
    game = pack_game()
    page = read("选关预览.html")

    def swap(m):
        path = m.group(1)
        if not (ROOT / path).exists():
            raise ValueError("选关页图片缺失: " + path)
        return data_uri(path)

    page = re.sub(r"((?:assets/art|local-assets)/[\w./-]+\.(?:webp|png|jpe?g|svg))", swap, page)
    # 缩略图路径是拼接出来的：THUMB 的键覆盖不了 night-1..16，直接补一张映射表。
    thumbs = {n: data_uri(f"assets/art/ui/home/night-{n}.webp") for n in range(1, 17)}
    thumb_map = "const NIGHT_THUMB = " + json.dumps(thumbs) + ";\n"
    if "const thumbOf = no =>" not in page:
        raise ValueError("选关预览缩略图逻辑有变化，请同步构建脚本")
    page = page.replace("const thumbOf = no =>", thumb_map + "const thumbOf = no =>")
    page = page.replace(
        "THUMB[no] || ('assets/art/ui/home/night-' + no + '.webp')",
        "THUMB[no] || NIGHT_THUMB[no]",
    )
    if re.search(r"['\"](?:assets/art|local-assets)/", page):
        raise ValueError("选关页仍有未内联的资源路径，请检查")

    start = page.index("function openGame(no){")
    end = page.index("// 点击游戏区域也把焦点还给游戏")
    page = page[:start] + OPEN_GAME + "\n" + page[end:]
    anchor = "frameEl.src = 'about:blank';"
    if anchor not in page:
        raise ValueError("选关预览关闭游戏代码有变化，请同步构建脚本")
    page = page.replace(
        anchor,
        "frameEl.dataset.loaded = ''; frameEl.onload = null; frameEl.removeAttribute('srcdoc');",
    )
    if "</body>" not in page:
        raise ValueError("选关预览缺少 </body>")
    payload = json.dumps(game, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "\\u003c!--")
    inject = (
        '<script id="game-payload" type="application/json">' + payload + "</script>\n"
        "<script>window.__GAME_HTML=JSON.parse(document.getElementById('game-payload').textContent);</script>\n"
    )
    page = page.replace("</body>", inject + "</body>", 1)

    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(page, encoding="utf-8", newline="\n")
    print(f"{OUTPUT.name}  {OUTPUT.stat().st_size / 1048576:.1f} MiB")


if __name__ == "__main__":
    build()
