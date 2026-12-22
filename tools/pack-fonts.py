"""按源码里实际出现的汉字裁剪字体：标题用马善政楷体，正文用霞鹜文楷（均为 OFL 许可）。
新增文案后重新运行：python tools/pack-fonts.py
"""
import re
from io import BytesIO
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
from fontTools import subset

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/gen"
text = "".join(p.read_text("utf8") for p in [*ROOT.glob("src/**/*.js"), *ROOT.glob("src/**/*.css"), ROOT / "src/index.html"] if "gen" not in p.parts)
chars = {c for c in text if ord(c) > 32} | {chr(c) for c in range(32, 127)} | set("，。！？：；“”‘’「」『』（）《》—…·、×→↑↓")


def ranges(css):
    for block in re.findall(r"@font-face\s*{(.*?)}", css, re.S):
        url = re.search(r"url\(['\"]?([^)'\"]+\.woff2)", block)
        ur = re.search(r"unicode-range:\s*([^;]+)", block)
        if not url or not ur:
            continue
        s = set()
        for part in ur.group(1).split(","):
            a, _, b = part.strip()[2:].partition("-")
            s |= set(range(int(a, 16), int(b or a, 16) + 1))
        yield url.group(1), s


def build(css_path, name, want):
    css = Path(css_path).read_text("utf8")
    base = Path(css_path).parent
    tmp, left = [], {ord(c) for c in want}
    for url, cover in ranges(css):
        hit = left & cover
        if not hit:
            continue
        f = TTFont(base / url)
        hit &= set(f.getBestCmap())
        if not hit:
            continue
        left -= hit
        opt = subset.Options()
        opt.layout_features = []
        opt.hinting = False
        opt.name_IDs = [1, 2]
        opt.notdef_outline = True
        opt.drop_tables += ["GSUB", "GPOS", "GDEF", "vhea", "vmtx", "VORG", "BASE", "DSIG", "meta", "STAT", "FFTM", "feat", "morx"]
        s = subset.Subsetter(opt)
        s.populate(unicodes=hit)
        s.subset(f)
        f.flavor = None
        p = OUT / f"_{name}{len(tmp)}.ttf"
        f.save(p)
        tmp.append(p)
    m = Merger().merge([str(p) for p in tmp])
    m.flavor = "woff2"
    m.save(OUT / f"{name}.woff2")
    for p in tmp:
        p.unlink()
    print(name, len(tmp), "slices", (OUT / f"{name}.woff2").stat().st_size // 1024, "KB; missing:", "".join(chr(c) for c in sorted(left))[:80])


NM = ROOT / "node_modules"
build(NM / "lxgw-wenkai-webfont/lxgwwenkai-regular.css", "body", chars)
han = {c for c in chars if "\u4e00" <= c <= "\u9fff"} | set("0123456789·，。！？—…「」")
msz = NM / "@fontsource/ma-shan-zheng"
css = next(p for p in [msz / "400.css", msz / "index.css"] if p.exists())
build(css, "title", han)
