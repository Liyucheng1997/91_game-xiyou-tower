"""从源图重新抠像、打包 v3 使用的高清精灵图集（webp + json），并压缩剧情图。
用法：python tools/pack-assets.py   → 写入 src/gen/
"""
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
A = ROOT / "assets"
OUT = ROOT / "src/gen"
OUT.mkdir(parents=True, exist_ok=True)


def key_out(path: Path) -> np.ndarray:
    """从画布边缘向内漫水抠洋红，角色身上的紫色不受影响。"""
    rgb = np.array(Image.open(path).convert("RGB")).astype(np.int32)
    bg = np.median(np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]), axis=0)
    dist = np.sqrt(((rgb - bg) ** 2).sum(-1))
    near = (dist < 95).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(near, connectivity=4)
    mask = np.zeros(near.shape, bool)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    for i in range(1, n):
        sel = lab == i
        if i in edge or (stats[i, 4] >= 6 and dist[sel].mean() < 45):
            mask |= sel
    alpha = np.where(mask, 0, 255).astype(np.uint8)
    # 去边：贴着透明区、且仍明显偏洋红的像素直接剔除，其余削掉溢色
    for _ in range(2):
        touching = cv2.dilate((alpha == 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        magenta = np.minimum(r, b) - g
        alpha[touching & (alpha > 0) & (magenta > 95) & (dist < 190)] = 0
    touching = cv2.dilate((alpha == 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    spill = touching & (alpha > 0) & (np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] > 40)
    out = rgb.copy()
    out[spill] = (out[spill] * 0.45).astype(np.int32)
    return np.dstack([out.clip(0, 255).astype(np.uint8), alpha])


def split(rgba, band, boxes):
    y0, y1 = band
    sub = rgba[y0:y1].copy()
    a = (sub[..., 3] > 0).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(a, connectivity=8)
    res = [np.zeros_like(sub) for _ in boxes]
    for i in range(1, n):
        if stats[i, 4] < 5:
            continue
        sel = lab == i
        xs = np.nonzero(sel)[1]
        share = np.array([((xs >= b0) & (xs < b1)).mean() for b0, b1 in boxes])
        if share.max() > 0.8:
            res[int(share.argmax())][sel] = sub[sel]
        else:
            for k, (b0, b1) in enumerate(boxes):
                m = sel.copy()
                m[:, :b0] = False
                m[:, b1:] = False
                res[k][m] = sub[m]
    return res


def trim(arr, scale=1.0):
    im = Image.fromarray(arr, "RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    if scale != 1:
        im = im.resize((round(im.width * scale), round(im.height * scale)), Image.Resampling.LANCZOS)
        a = np.array(im)
        a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
        im = Image.fromarray(a, "RGBA")
    return im


frames = {}
char = key_out(A / "character-atlas-source-v2.png")
ROWS = [
    ((60, 300), {"wukong": [(0, 128), (128, 300)], "wolf": [(300, 397), (397, 522)], "tiger": [(522, 638), (638, 770)], "bear": [(770, 893), (893, 1040)],
                 "snake": [(1040, 1120), (1120, 1224)], "wind": [(1224, 1332), (1332, 1450)], "water": [(1450, 1542), (1542, 1662)]}),
    ((330, 580), {"fire": [(0, 106), (106, 233)], "scorpion": [(233, 361), (361, 492)], "lion": [(492, 604), (604, 744)], "spider": [(744, 857), (857, 960)],
                  "dragon": [(960, 1062), (1062, 1205)], "yin": [(1205, 1291), (1291, 1434)], "blackbear": [(1434, 1541), (1541, 1662)]}),
    ((620, 880), {"yellowking": [(0, 113), (113, 278)], "shaseng": [(278, 371), (371, 510)], "redboy": [(510, 603), (603, 731)], "scorpionqueen": [(731, 836), (836, 940)],
                  "peng": [(940, 1062), (1062, 1190)], "hundredeye": [(1180, 1297), (1297, 1428)], "buddha": [(1428, 1524), (1524, 1662)]}),
]
for band, chars in ROWS:
    boxes = [b for v in chars.values() for b in v]
    parts = split(char, band, boxes)
    k = 0
    for name, v in chars.items():
        for f in range(2):
            frames[f"{name}{f}"] = trim(parts[k])
            k += 1


def bodice(im: Image.Image, box):
    """给蛛精补一件暗紫软甲。"""
    a = np.array(im)
    x0, y0, x1, y1 = [int(v) for v in box]
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, al = a[y, x].astype(int)
            lum = (r + g + b) / 3
            if al and lum > 105 and b > g:
                t = (y - y0) / max(1, y1 - y0)
                c = np.array([58, 26, 84]) * (0.75 + lum / 420)
                if t < 0.12 or t > 0.9 or (x + y) % 9 == 0:
                    c = np.array([196, 150, 70])
                a[y, x, :3] = c.clip(0, 255)
    return Image.fromarray(a, "RGBA")


npc = key_out(A / "npc-atlas-source-v1.png")
W = npc.shape[1]
for band, names, boxes in [
    ((40, 490), ["bajie", "shasengn", "bailong"], [(0, 262), (262, 545), (545, 775), (775, 995), (995, 1265), (1265, 1536)]),
    ((510, 960), ["taibai", "tangseng", "landgod"], [(0, 254), (254, 556), (556, 762), (762, 960), (960, 1262), (1262, 1536)]),
]:
    parts = split(npc, band, boxes)
    for i, n in enumerate(names):
        for f in range(2):
            frames[f"{n}{f}"] = trim(parts[i * 2 + f], 0.5)

story = np.array(Image.open(A / "story-atlas-source-v1.png").convert("RGB"))
Image.fromarray(story[812:1020, 4:766]).save(OUT / "_six.png")
six = key_out(OUT / "_six.png")
(OUT / "_six.png").unlink()
p = split(six, (0, six.shape[0]), [(0, 330), (330, 762)])
frames["sixear0"], frames["sixear1"] = trim(p[0]), trim(p[1])
Image.fromarray(story[812:1020, 772:1532]).save(OUT / "_heart.png")
heart = key_out(OUT / "_heart.png")
(OUT / "_heart.png").unlink()
frames["heart-shard"] = trim(heart, 0.5)

for n in ["bodhi", "guanyin"]:
    im = Image.open(A / f"npcs/{n}.png").convert("RGBA")
    for f in range(2):
        c = im.crop((f * 96, 0, f * 96 + 96, 96))
        c = c.crop(c.getchannel("A").getbbox())
        frames[f"{n}{f}"] = c.resize((c.width * 2, c.height * 2), Image.Resampling.LANCZOS)

for pth in sorted((A / "items").glob("*.png")):
    if pth.stem in frames:
        continue
    im = Image.open(pth).convert("RGBA")
    frames[pth.stem] = im.crop(im.getchannel("A").getbbox())

for f, box in [("spider0", (0.36, 0.33, 0.68, 0.60)), ("spider1", (0.30, 0.52, 0.66, 0.72))]:
    im = frames[f]
    frames[f] = bodice(im, (box[0] * im.width, box[1] * im.height, box[2] * im.width, box[3] * im.height))

# 被轮廓围住的洋红残留：佛光圈改成金辉，其余角色直接挖空（紫色系角色除外）
for name, im in frames.items():
    if name[:-1] in {"scorpion", "spider", "scorpionqueen", "sixear"} or not name[-1].isdigit():
        continue
    a = np.array(im).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (a[..., 3] > 0) & (np.minimum(r, b) - g > 70) & (r > 120) & (b > 110)
    if name.startswith("buddha"):
        m = (a[..., 3] > 0) & (np.minimum(r, b) - g > 28) & (b > 90) & (np.arange(a.shape[0])[:, None] < a.shape[0] * 0.45)
        yy = np.arange(a.shape[0])[:, None]
        t = (np.minimum(r, b)[m] / 255.0)[:, None]
        a[m, :3] = np.array([255, 196, 92]) * (0.55 + 0.35 * t)
    else:
        a[m, 3] = 0
    frames[name] = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")

# 终局用：放下金箍棒之后的悟空
w = np.array(frames["wukong0"])
hh, ww = w.shape[:2]
yy, xx = np.mgrid[0:hh, 0:ww]
x0, y0, x1, y1 = 5, 4, 73, hh - 6
L = np.hypot(x1 - x0, y1 - y0)
near = np.abs((y1 - y0) * xx - (x1 - x0) * yy + x1 * y0 - y1 * x0) / L < 7.5
hand = (np.abs(yy - hh * 0.56) < 9)
for y in range(hh):
    band = np.nonzero(near[y] & (w[y, :, 3] > 0))[0]
    if not len(band) or hand[y, 0]:
        continue
    a, b = band.min(), band.max()
    left, right = w[y, max(0, a - 3)], w[y, min(ww - 1, b + 3)]
    inside = left[3] > 0 and right[3] > 0
    for x in band:
        w[y, x] = (left if x - a < b - x else right) if inside else 0
frames["wukongx0"] = Image.fromarray(w, "RGBA")

# ---- 装箱 ----
SIZE = 2048
atlas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
x = y = row = 0
meta = {}
PAD = 3
for name, im in sorted(frames.items(), key=lambda kv: -kv[1].height):
    if x + im.width + PAD * 2 > SIZE:
        x, y, row = 0, y + row, 0
    atlas.alpha_composite(im, (x + PAD, y + PAD))
    a = np.array(im.getchannel("A")) > 60
    foot = a[int(im.height * 0.8):]
    xs = np.nonzero(foot)[1]
    anchor = float(np.median(xs)) if len(xs) else im.width / 2
    meta[name] = [x + PAD, y + PAD, im.width, im.height, round(anchor, 1)]
    x += im.width + PAD * 2
    row = max(row, im.height + PAD * 2)
used = y + row
H = 1024 if used <= 1024 else 2048
assert used <= H, used
# 透明像素填充邻近颜色，避免 mipmap 黑边
arr = np.array(atlas.crop((0, 0, SIZE, H)))
solid = arr[..., 3] > 0
fill = arr[..., :3].copy()
for _ in range(3):
    m = solid.astype(np.uint8)
    d = cv2.dilate(fill * m[..., None], np.ones((3, 3), np.uint8))
    grow = (cv2.dilate(m, np.ones((3, 3), np.uint8)) > 0) & ~solid
    fill[grow] = d[grow]
    solid |= grow
arr[..., :3] = fill
Image.fromarray(arr, "RGBA").save(OUT / "atlas.webp", quality=92, method=6, exact=True, alpha_quality=100)
(OUT / "atlas.json").write_text(json.dumps({"w": SIZE, "h": H, "frames": meta}))

panels = {"mind": (0, 0, 768, 316), "wu": (770, 0, 1536, 316), "zhan": (0, 319, 768, 591), "mi": (770, 319, 1536, 591),
          "reveal": (0, 594, 768, 807), "camel": (770, 594, 1536, 807)}
for k, b in panels.items():
    im = Image.fromarray(story).crop((b[0] + 4, b[1] + 4, b[2] - 4, b[3] - 4))
    im.save(OUT / f"story-{k}.webp", quality=86, method=6)
print("atlas", SIZE, H, "used", used, len(meta), "frames")
sheet = Image.new("RGB", (SIZE, H), (70, 90, 80))
sheet.paste(Image.fromarray(arr, "RGBA"), (0, 0), Image.fromarray(arr, "RGBA"))
import sys
if len(sys.argv) > 1:
    sheet.save(sys.argv[1])
