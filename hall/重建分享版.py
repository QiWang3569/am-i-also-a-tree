"""在本机把展厅入口、脚本和《一棵树》游戏合并为离线分享页。只用 Python 标准库。"""
from pathlib import Path
import base64
import re

folder = Path(__file__).resolve().parent / "展厅三维模型"
page = (folder / "index.html").read_text(encoding="utf-8-sig")
target = folder / "我也是一棵树吗_单文件分享版.html"
game = folder / "tree-game.html"


def embed(m):
    path = folder / m.group(1)
    script = path.read_text(encoding="utf-8-sig")
    if "</script" in script.lower():
        raise ValueError(f"请先转义 {path.name} 中的脚本闭合标签")
    return "<script>\n" + script + "\n</script>"


if "TREE_GAME_B64=" in page:
    raise ValueError("index.html 已包含内嵌游戏数据，请从源码重新生成")
page, n = re.subn(r'<script src="([^"]+\.js)"></script>', embed, page)
if n < 1 or '<script src=' in page:
    raise ValueError("请检查 index.html 中的外部脚本标签")
data = base64.b64encode(game.read_bytes()).decode("ascii")
page = page.replace("</body>", f'<script>window.TREE_GAME_B64="{data}";</script>\n</body>', 1)
target.write_text(page, encoding="utf-8")
print(f"已内嵌 {n} 个脚本和 {game.name}，输出 {target.name}")
