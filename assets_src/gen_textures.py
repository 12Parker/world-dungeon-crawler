"""Generate clean, vibrant, stylized CARTOON hand-painted textures (Torchlight/Hades/Pixar charm)
plus subtle hard-surface normal/roughness maps ONLY for metal, leather & wood.

Uses Pillow (PIL) only. Outputs 512x512 PNGs into assets_src/textures/.
"""
from __future__ import annotations

import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textures")
SIZE = 512


def _clamp(v: float, lo: float = 0.0, hi: float = 255.0) -> int:
    return int(max(lo, min(hi, round(v))))


def _lerp_col(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        _clamp(c1[0] + (c2[0] - c1[0]) * t),
        _clamp(c1[1] + (c2[1] - c1[1]) * t),
        _clamp(c1[2] + (c2[2] - c1[2]) * t),
    )


def _save(img: Image.Image, name: str, mode: str = "RGB") -> None:
    path = os.path.join(OUT_DIR, name)
    img.convert(mode).save(path, "PNG", optimize=True)
    print(f"  wrote {name:34s} ({os.path.getsize(path) // 1024:3d} KB)")


def height_to_normal(height_img: Image.Image, strength: float = 2.0) -> Image.Image:
    h = height_img.convert("L")
    w, hh = h.size
    px = h.load()
    out = Image.new("RGB", (w, hh), (128, 128, 255))
    op = out.load()
    s = strength / 255.0
    for y in range(hh):
        ym, yp = (y - 1) % hh, (y + 1) % hh
        for x in range(w):
            xm, xp = (x - 1) % w, (x + 1) % w
            dx = (px[xp, y] - px[xm, y]) * s
            dy = (px[x, yp] - px[x, ym]) * s
            nx, ny, nz = -dx, dy, 1.0
            inv = 1.0 / math.sqrt(nx * nx + ny * ny + nz * nz)
            op[x, y] = (
                _clamp((nx * inv * 0.5 + 0.5) * 255.0),
                _clamp((ny * inv * 0.5 + 0.5) * 255.0),
                _clamp((nz * inv * 0.5 + 0.5) * 255.0),
            )
    return out


def height_to_roughness(height_img: Image.Image, r_low: float, r_high: float) -> Image.Image:
    h = height_img.convert("L")
    return h.point([_clamp((r_low + (r_high - r_low) * (1.0 - v / 255.0)) * 255.0) for v in range(256)])


def _soft_gradient_rgb(top: tuple[int, int, int], bot: tuple[int, int, int]) -> Image.Image:
    img = Image.new("RGB", (SIZE, SIZE), top)
    draw = ImageDraw.Draw(img)
    for y in range(SIZE):
        draw.line((0, y, SIZE, y), fill=_lerp_col(top, bot, y / (SIZE - 1)))
    return img


def make_carl_boxers() -> None:
    """Vibrant cherry-red cartoon cotton boxers with big crisp plump white hearts."""
    img = _soft_gradient_rgb((224, 34, 46), (192, 22, 34))
    draw = ImageDraw.Draw(img)
    for row, y in enumerate(range(64, SIZE, 128)):
        off = 32 if row % 2 else 0
        for x in range(-32 + off, SIZE + 32, 64):
            pts_sh, pts_fg = [], []
            for i in range(28):
                t = (i / 28.0) * math.tau
                hx = 17 * (math.sin(t) ** 3) * (14.0 / 16.0)
                hy = (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * (25.0 / 16.0)
                pts_sh.append((x + hx + 1, y - hy + 3))
                pts_fg.append((x + hx, y - hy))
            draw.polygon(pts_sh, fill=(146, 16, 26))
            draw.polygon(pts_fg, fill=(255, 250, 250))
    # Dark crimson ribbed elastic waistband
    draw.rectangle((0, 0, SIZE, 44), fill=(122, 16, 24))
    for x in range(0, SIZE, 10):
        draw.line((x, 2, x, 42), fill=(148, 24, 34), width=2)
    draw.rectangle((0, 44, SIZE, 50), fill=(86, 10, 16))
    _save(img, "carl_boxers.png")


def make_carl_leather() -> None:
    """Clean warm caramel-chestnut stylized cartoon biker leather with bold saddle-stitching."""
    img = _soft_gradient_rgb((152, 86, 46), (112, 58, 30))
    h = Image.new("L", (SIZE, SIZE), 140)
    draw, hd = ImageDraw.Draw(img), ImageDraw.Draw(h)
    rng = random.Random(201)
    for _ in range(120):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        r = rng.randint(24, 58)
        draw.ellipse((x - r, y - r, x + r, y + r), fill=(166, 98, 54) if rng.random() > 0.5 else (104, 54, 28))
    img = img.filter(ImageFilter.GaussianBlur(radius=16.0))
    draw = ImageDraw.Draw(img)
    for sx in (128, 384):
        draw.line((sx, 0, sx, SIZE), fill=(72, 36, 18), width=4)
        hd.line((sx, 0, sx, SIZE), fill=65, width=4)
        for y in range(10, SIZE, 20):
            draw.line((sx - 7, y, sx - 7, y + 8), fill=(214, 166, 108), width=2)
            draw.line((sx + 7, y, sx + 7, y + 8), fill=(214, 166, 108), width=2)
    _save(img, "carl_leather.png")
    _save(height_to_normal(h.filter(ImageFilter.GaussianBlur(radius=0.8)), 2.2), "carl_leather_normal.png")
    _save(height_to_roughness(h, 0.40, 0.62), "carl_leather_roughness.png", "L")


def make_carl_skin() -> None:
    """Clean smooth warm sun-kissed hero skin (ZERO pore noise!)."""
    img = _soft_gradient_rgb((240, 186, 146), (222, 164, 126))
    _save(img, "carl_skin.png")


def make_steel_gauntlet() -> None:
    """Clean gleaming stylized cartoon steel with bold seam lines & gleaming rivets."""
    img = _soft_gradient_rgb((152, 164, 184), (108, 118, 136))
    h = Image.new("L", (SIZE, SIZE), 140)
    draw, hd = ImageDraw.Draw(img), ImageDraw.Draw(h)
    rng = random.Random(402)
    for _ in range(90):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        ln = rng.randint(40, 120)
        draw.line((x, y, x + ln, y), fill=(186, 198, 218), width=1)
    for ry in (48, 256, 464):
        draw.line((0, ry, SIZE, ry), fill=(58, 66, 80), width=5)
        hd.line((0, ry, SIZE, ry), fill=62, width=5)
        for rx in range(32, SIZE, 64):
            draw.ellipse((rx - 7, ry - 7, rx + 7, ry + 7), fill=(62, 70, 84))
            draw.ellipse((rx - 5, ry - 5, rx + 5, ry + 5), fill=(214, 224, 240))
            hd.ellipse((rx - 6, ry - 6, rx + 6, ry + 6), fill=232)
    _save(img, "steel_gauntlet.png")
    _save(height_to_normal(h, 2.4), "steel_gauntlet_normal.png")
    _save(height_to_roughness(h, 0.22, 0.42), "steel_gauntlet_roughness.png", "L")


def make_donut_fur() -> None:
    """Bright cheerful tangerine-ginger cartoon Persian fur with soft warm tabby bands."""
    img = _soft_gradient_rgb((248, 152, 58), (228, 118, 36))
    draw = ImageDraw.Draw(img)
    for y in range(SIZE):
        wave = 0.5 + 0.5 * math.sin(y * 0.042)
        if wave > 0.55:
            t = (wave - 0.55) / 0.45
            draw.line((0, y, SIZE, y), fill=_lerp_col((244, 140, 48), (206, 94, 26), t * 0.45), width=1)
    rng = random.Random(502)
    for _ in range(900):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        draw.line((x, y, x + rng.randint(-2, 2), y + rng.randint(16, 36)), fill=(255, 198, 118) if rng.random() > 0.45 else (218, 108, 32), width=2)
    _save(img.filter(ImageFilter.GaussianBlur(radius=1.2)), "donut_fur.png")


def make_mongo_scales() -> None:
    """Sleek vibrant cartoon turquoise-teal Velociraptor with bold clean dark-teal dorsal stripes."""
    img = _soft_gradient_rgb((46, 188, 192), (24, 148, 158))
    draw = ImageDraw.Draw(img)
    for x in range(SIZE):
        s = math.sin(x * 0.048 + math.sin(x * 0.015) * 1.1)
        if s > 0.42:
            t = (s - 0.42) / 0.58
            draw.line((x, 0, x, SIZE), fill=_lerp_col((32, 168, 174), (16, 86, 98), t * 0.72), width=1)
    rng = random.Random(602)
    for _ in range(360):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        draw.line((x, y, x + rng.randint(20, 48), y), fill=(112, 232, 232), width=2)
    _save(img.filter(ImageFilter.GaussianBlur(radius=1.6)), "mongo_scales.png")


def make_mordecai_textures() -> None:
    fur = _soft_gradient_rgb((134, 124, 114), (108, 98, 88))
    draw = ImageDraw.Draw(fur)
    rng = random.Random(702)
    for _ in range(600):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        draw.line((x, y, x, y + rng.randint(14, 30)), fill=(154, 144, 134), width=2)
    _save(fur.filter(ImageFilter.GaussianBlur(radius=1.4)), "mordecai_fur.png")

    vest = _soft_gradient_rgb((142, 38, 46), (108, 26, 32))
    vd = ImageDraw.Draw(vest)
    vd.rectangle((0, SIZE - 32, SIZE, SIZE), fill=(214, 168, 64))
    vd.rectangle((0, 0, SIZE, 24), fill=(214, 168, 64))
    _save(vest, "mordecai_vest.png")


def make_goblin_textures() -> None:
    """Vibrant cheerful cartoon emerald-lime goblin skin (zero creepy realism)."""
    skin = _soft_gradient_rgb((116, 188, 64), (78, 142, 42))
    rng = random.Random(802)
    draw = ImageDraw.Draw(skin)
    for _ in range(80):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        r = rng.randint(16, 44)
        draw.ellipse((x - r, y - r, x + r, y + r), fill=(134, 202, 74) if rng.random() > 0.5 else (68, 128, 36))
    _save(skin.filter(ImageFilter.GaussianBlur(radius=14.0)), "goblin_skin.png")

    shield = _soft_gradient_rgb((148, 98, 52), (106, 68, 36))
    wh = Image.new("L", (SIZE, SIZE), 140)
    wd, whd = ImageDraw.Draw(shield), ImageDraw.Draw(wh)
    for px in range(0, SIZE, 85):
        wd.rectangle((px, 0, px + 6, SIZE), fill=(58, 36, 20))
        whd.rectangle((px, 0, px + 6, SIZE), fill=62)
    wd.ellipse((14, 14, SIZE - 14, SIZE - 14), outline=(88, 96, 110), width=32)
    whd.ellipse((14, 14, SIZE - 14, SIZE - 14), outline=218, width=32)
    _save(shield, "goblin_shield.png")
    _save(height_to_normal(wh, 2.8), "goblin_shield_normal.png")
    _save(height_to_roughness(wh, 0.45, 0.72), "goblin_shield_roughness.png", "L")


def make_gobdozer_textures() -> None:
    """Slightly brighter clean brushed steampunk brass & steel matching cartoon hero palette."""
    brass = _soft_gradient_rgb((204, 156, 72), (156, 114, 48))
    bh = Image.new("L", (SIZE, SIZE), 142)
    bd, bhd = ImageDraw.Draw(brass), ImageDraw.Draw(bh)
    rng = random.Random(902)
    for _ in range(420):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        ln = rng.randint(28, 86)
        bd.line((x, y, x + ln, y), fill=(224, 180, 96) if rng.random() > 0.5 else (138, 98, 42), width=1)
    for sy in (128, 256, 384):
        bd.line((0, sy, SIZE, sy), fill=(68, 46, 20), width=5)
        bhd.line((0, sy, SIZE, sy), fill=58, width=5)
        for rx in range(24, SIZE, 48):
            for ry in (sy - 13, sy + 15):
                bd.ellipse((rx - 5, ry - 5, rx + 5, ry + 5), fill=(72, 48, 20))
                bd.ellipse((rx - 3, ry - 3, rx + 3, ry + 3), fill=(238, 198, 112))
                bhd.ellipse((rx - 4, ry - 4, rx + 4, ry + 4), fill=240)
    _save(brass, "gobdozer_brass.png")
    _save(height_to_normal(bh, 3.0), "gobdozer_brass_normal.png")
    _save(height_to_roughness(bh, 0.24, 0.50), "gobdozer_brass_roughness.png", "L")

    steel = _soft_gradient_rgb((98, 106, 120), (68, 74, 86))
    sh = Image.new("L", (SIZE, SIZE), 140)
    sd, shd = ImageDraw.Draw(steel), ImageDraw.Draw(sh)
    for _ in range(380):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        ln = rng.randint(24, 84)
        dy = rng.randint(-5, 5)
        sd.line((x, y, x + ln, y + dy), fill=(158, 168, 184) if rng.random() > 0.45 else (50, 56, 66), width=1)
        shd.line((x, y, x + ln, y + dy), fill=172, width=1)
    _save(steel, "gobdozer_steel.png")
    _save(height_to_normal(sh, 2.6), "gobdozer_steel_normal.png")
    _save(height_to_roughness(sh, 0.28, 0.54), "gobdozer_steel_roughness.png", "L")

    fire = Image.new("RGB", (SIZE, SIZE), (255, 134, 28))
    fd = ImageDraw.Draw(fire)
    cx, cy = SIZE // 2, SIZE // 2
    for r in range(256, 0, -4):
        t = 1.0 - (r / 256.0)
        col = _lerp_col((162, 42, 10), (255, 136, 22), t * 2.0) if t < 0.5 else _lerp_col((255, 136, 22), (255, 250, 200), (t - 0.5) * 2.0)
        fd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)
    _save(fire, "gobdozer_firebox.png")


def make_barrel_tnt() -> None:
    img = _soft_gradient_rgb((178, 42, 34), (138, 30, 26))
    h = Image.new("L", (SIZE, SIZE), 140)
    draw, hd = ImageDraw.Draw(img), ImageDraw.Draw(h)
    for x in range(0, SIZE, 42):
        draw.line((x, 0, x, SIZE), fill=(86, 20, 16), width=4)
        hd.line((x, 0, x, SIZE), fill=58, width=4)
    for y0, y1 in ((52, 96), (416, 460)):
        draw.rectangle((0, y0, SIZE, y1), fill=(58, 62, 72))
        hd.rectangle((0, y0, SIZE, y1), fill=216)
        for rx in range(24, SIZE, 64):
            draw.ellipse((rx - 6, (y0 + y1) // 2 - 6, rx + 6, (y0 + y1) // 2 + 6), fill=(152, 160, 174))
            hd.ellipse((rx - 6, (y0 + y1) // 2 - 6, rx + 6, (y0 + y1) // 2 + 6), fill=248)
    for cx in (256, 0, 512):
        cy = 256
        bone, shad = (252, 248, 240), (74, 16, 14)
        for dy in (4, 0):
            col = shad if dy else bone
            draw.line((cx - 56, cy + 52 + dy, cx + 56, cy - 18 + dy), fill=col, width=16)
            draw.line((cx - 56, cy - 18 + dy, cx + 56, cy + 52 + dy), fill=col, width=16)
            for bx, by in ((cx - 56, cy + 52), (cx + 56, cy - 18), (cx - 56, cy - 18), (cx + 56, cy + 52)):
                draw.ellipse((bx - 11, by - 11 + dy, bx + 11, by + 11 + dy), fill=col)
        draw.ellipse((cx - 42, cy - 62, cx + 42, cy + 16), fill=shad)
        draw.ellipse((cx - 40, cy - 66, cx + 40, cy + 12), fill=bone)
        draw.rounded_rectangle((cx - 24, cy - 4, cx + 24, cy + 28), radius=8, fill=bone)
        dark = (62, 14, 12)
        draw.ellipse((cx - 25, cy - 34, cx - 7, cy - 12), fill=dark)
        draw.ellipse((cx + 7, cy - 34, cx + 25, cy - 12), fill=dark)
        draw.polygon([(cx, cy - 14), (cx - 7, cy - 2), (cx + 7, cy - 2)], fill=dark)
        for tx in (cx - 12, cx - 4, cx + 4, cx + 12):
            draw.line((tx, cy + 10, tx, cy + 26), fill=dark, width=3)
    _save(img, "barrel_tnt.png")
    _save(height_to_normal(h, 2.8), "barrel_tnt_normal.png")
    _save(height_to_roughness(h, 0.42, 0.72), "barrel_tnt_roughness.png", "L")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    # Remove stale organic normal/roughness maps so common.py never accidentally picks them up
    for stale in (
        "carl_skin_normal.png", "carl_skin_roughness.png",
        "carl_boxers_normal.png", "carl_boxers_roughness.png",
        "donut_fur_normal.png", "donut_fur_roughness.png",
        "mongo_scales_normal.png", "mongo_scales_roughness.png",
        "mordecai_fur_normal.png", "mordecai_fur_roughness.png",
        "mordecai_vest_normal.png", "mordecai_vest_roughness.png",
        "goblin_skin_normal.png", "goblin_skin_roughness.png",
    ):
        sp = os.path.join(OUT_DIR, stale)
        if os.path.exists(sp):
            os.remove(sp)
    print(f"Generating clean stylized cartoon textures into {OUT_DIR} ...")
    make_carl_boxers()
    make_carl_leather()
    make_carl_skin()
    make_steel_gauntlet()
    make_donut_fur()
    make_mongo_scales()
    make_mordecai_textures()
    make_goblin_textures()
    make_gobdozer_textures()
    make_barrel_tnt()
    print("Done.")


if __name__ == "__main__":
    main()
