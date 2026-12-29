"""Generate painterly 512x512 stylized PBR textures for the Floor 1 bespoke 3D asset library.

Uses Pillow (PIL) only. Outputs PNGs into assets_src/textures/.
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


def _save(img: Image.Image, name: str) -> None:
    path = os.path.join(OUT_DIR, name)
    img.convert("RGB").save(path, "PNG", optimize=True)
    print(f"  wrote {path} ({os.path.getsize(path) // 1024} KB)")


def _draw_heart(draw: ImageDraw.ImageDraw, cx: float, cy: float, s: float, color: tuple[int, int, int]) -> None:
    pts: list[tuple[float, float]] = []
    for i in range(28):
        t = (i / 28.0) * math.tau
        x = 16 * (math.sin(t) ** 3)
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * s / 16.0, cy - y * s / 16.0))
    draw.polygon(pts, fill=color)


def _noisy_base(
    seed: int,
    base: tuple[int, int, int],
    var: int = 12,
    streak_dir: str | None = None,
    blur: float = 1.6,
) -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("RGB", (SIZE, SIZE), base)
    draw = ImageDraw.Draw(img)
    for _ in range(2200):
        x = rng.randint(0, SIZE - 1)
        y = rng.randint(0, SIZE - 1)
        dv = rng.randint(-var, var)
        col = (_clamp(base[0] + dv), _clamp(base[1] + dv), _clamp(base[2] + dv))
        if streak_dir == "v":
            draw.line((x, y, x + rng.randint(-2, 2), y + rng.randint(18, 54)), fill=col, width=rng.randint(1, 2))
        elif streak_dir == "h":
            draw.line((x, y, x + rng.randint(18, 58), y + rng.randint(-2, 2)), fill=col, width=rng.randint(1, 2))
        else:
            r = rng.randint(12, 34)
            draw.ellipse((x - r, y - r, x + r, y + r), fill=col)
    return img.filter(ImageFilter.GaussianBlur(radius=blur))


def make_carl_boxers() -> None:
    """Vibrant red cotton boxers with tiled crisp upright white hearts + dark waistband trim."""
    img = _noisy_base(101, (206, 26, 36), var=10, streak_dir="v", blur=1.2)
    draw = ImageDraw.Draw(img)

    # Subtle fabric weave lines
    for y in range(0, SIZE, 4):
        c = (188, 22, 32) if (y // 4) % 2 == 0 else (218, 34, 44)
        draw.line((0, y, SIZE, y), fill=c, width=1)

    # Staggered tiled crisp white hearts — slightly taller in image so cylindrical UV keeps them plump & upright!
    rng = random.Random(102)
    step_x, step_y = 64, 128
    for row, y in enumerate(range(64, SIZE, step_y)):
        off = 32 if row % 2 else 0
        for x in range(-32 + off, SIZE + 32, step_x):
            jx = rng.randint(-1, 1)
            jy = rng.randint(-2, 2)
            pts_sh = []
            pts_fg = []
            for i in range(28):
                t = (i / 28.0) * math.tau
                hx = 16 * (math.sin(t) ** 3) * (13.0 / 16.0)
                hy = (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * (26.0 / 16.0)
                pts_sh.append((x + jx + hx + 1, y + jy - hy + 3))
                pts_fg.append((x + jx + hx, y + jy - hy))
            draw.polygon(pts_sh, fill=(148, 16, 24))
            draw.polygon(pts_fg, fill=(252, 246, 246))

    # Dark elastic waistband trim near top
    draw.rectangle((0, 0, SIZE, 40), fill=(112, 14, 20))
    for x in range(0, SIZE, 8):
        draw.line((x, 2, x, 38), fill=(138, 24, 30), width=2)
    draw.rectangle((0, 40, SIZE, 46), fill=(78, 10, 14))

    _save(img, "carl_boxers.png")


def make_carl_leather() -> None:
    """Warm distressed chestnut-brown leather jacket with smooth patina and seam stitching."""
    img = _noisy_base(201, (108, 62, 36), var=14, blur=6.0)
    rng = random.Random(202)
    draw = ImageDraw.Draw(img)
    for _ in range(380):
        x = rng.randint(0, SIZE - 1)
        y = rng.randint(0, SIZE - 1)
        dx = rng.randint(-26, 26)
        dy = rng.randint(-18, 18)
        col = (132, 80, 48) if rng.random() > 0.45 else (78, 42, 24)
        draw.line((x, y, x + dx, y + dy), fill=col, width=1)
    for sx in (128, 384):
        draw.line((sx, 0, sx, SIZE), fill=(58, 30, 16), width=3)
        for y in range(6, SIZE, 16):
            draw.line((sx - 5, y, sx - 5, y + 7), fill=(176, 130, 82), width=2)
            draw.line((sx + 5, y, sx + 5, y + 7), fill=(176, 130, 82), width=2)
    _save(img.filter(ImageFilter.GaussianBlur(radius=0.8)), "carl_leather.png")


def make_carl_skin() -> None:
    """Smooth warm athletic skin tone with gentle tonal warmth."""
    img = _noisy_base(301, (220, 164, 128), var=6, blur=12.0)
    _save(img, "carl_skin.png")


def make_steel_gauntlet() -> None:
    """Brushed forged steel/iron with crisp scratches and subtle riveted plate seams."""
    img = _noisy_base(401, (108, 116, 130), var=14, streak_dir="h", blur=1.2)
    rng = random.Random(402)
    draw = ImageDraw.Draw(img)
    for _ in range(420):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        length = rng.randint(16, 80)
        ang = rng.uniform(-0.18, 0.18)
        col = (172, 182, 198) if rng.random() > 0.4 else (64, 70, 82)
        draw.line((x, y, x + math.cos(ang) * length, y + math.sin(ang) * length), fill=col, width=1)
    for ry in (42, 470):
        draw.line((0, ry, SIZE, ry), fill=(48, 54, 66), width=4)
        for rx in range(32, SIZE, 64):
            draw.ellipse((rx - 6, ry - 6, rx + 6, ry + 6), fill=(52, 58, 68))
            draw.ellipse((rx - 4, ry - 4, rx + 4, ry + 4), fill=(162, 170, 184))
    _save(img, "steel_gauntlet.png")


def make_donut_fur() -> None:
    """Plush golden-orange Persian show cat fur with fine directional strokes & soft cream bands."""
    img = _noisy_base(501, (226, 120, 42), var=12, streak_dir="v", blur=1.8)
    draw = ImageDraw.Draw(img)
    for y in range(0, SIZE):
        wave = 0.5 + 0.5 * math.sin(y * 0.048)
        if wave > 0.55:
            t = (wave - 0.55) / 0.45
            col = _lerp_col((226, 120, 42), (186, 82, 22), t * 0.35)
            draw.line((0, y, SIZE, y), fill=col, width=1)
    rng = random.Random(502)
    palette = [(248, 174, 88), (242, 146, 58), (206, 98, 28), (255, 212, 152)]
    for _ in range(4200):
        x = rng.randint(0, SIZE - 1)
        y = rng.randint(0, SIZE - 1)
        col = rng.choice(palette)
        draw.line((x, y, x + rng.randint(-3, 3), y + rng.randint(10, 26)), fill=col, width=rng.randint(1, 2))
    _save(img.filter(ImageFilter.GaussianBlur(radius=0.5)), "donut_fur.png")


def make_mongo_scales() -> None:
    """Vibrant teal-turquoise feathered Velociraptor scales with smooth dark dorsal stripes."""
    img = _noisy_base(601, (36, 156, 160), var=10, streak_dir="h", blur=1.6)
    draw = ImageDraw.Draw(img)
    for x in range(0, SIZE):
        s = math.sin(x * 0.055 + math.sin(x * 0.015) * 1.4)
        if s > 0.35:
            t = (s - 0.35) / 0.65
            col = _lerp_col((36, 156, 160), (16, 78, 88), t * 0.5)
            draw.line((x, 0, x, SIZE), fill=col, width=1)
    rng = random.Random(602)
    for _ in range(1800):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        col = (98, 210, 212) if rng.random() > 0.45 else (20, 102, 110)
        draw.line((x, y, x + rng.randint(10, 26), y + rng.randint(-2, 2)), fill=col, width=1)
    _save(img.filter(ImageFilter.GaussianBlur(radius=0.6)), "mongo_scales.png")


def make_mordecai_textures() -> None:
    """Warm grey-brown rat-kin fur + deep burgundy guild waistcoat."""
    fur = _noisy_base(701, (112, 102, 92), var=12, streak_dir="v", blur=1.6)
    rng = random.Random(702)
    draw = ImageDraw.Draw(fur)
    for _ in range(2800):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        col = rng.choice([(136, 126, 114), (92, 82, 74), (156, 146, 134)])
        draw.line((x, y, x + rng.randint(-3, 3), y + rng.randint(8, 20)), fill=col, width=1)
    _save(fur.filter(ImageFilter.GaussianBlur(radius=0.5)), "mordecai_fur.png")

    vest = _noisy_base(703, (108, 32, 34), var=10, blur=2.2)
    vd = ImageDraw.Draw(vest)
    for y in range(0, SIZE, 8):
        vd.line((0, y, SIZE, y), fill=(92, 24, 28), width=1)
    vd.rectangle((0, SIZE - 26, SIZE, SIZE), fill=(176, 136, 58))
    vd.rectangle((0, 0, SIZE, 22), fill=(176, 136, 58))
    _save(vest, "mordecai_vest.png")


def make_goblin_textures() -> None:
    """Smooth mottled olive-green goblin skin + weathered oak buckler shield."""
    skin = _noisy_base(801, (90, 142, 52), var=14, blur=9.0)
    rng = random.Random(802)
    draw = ImageDraw.Draw(skin)
    for _ in range(420):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        col = (118, 168, 68) if rng.random() > 0.5 else (68, 110, 38)
        draw.line((x, y, x + rng.randint(-8, 8), y + rng.randint(-8, 8)), fill=col, width=2)
    _save(skin.filter(ImageFilter.GaussianBlur(radius=1.8)), "goblin_skin.png")

    shield = _noisy_base(803, (112, 76, 44), var=12, streak_dir="v", blur=1.2)
    sd = ImageDraw.Draw(shield)
    for px in range(0, SIZE, 85):
        sd.rectangle((px, 0, px + 5, SIZE), fill=(52, 34, 20))
    for _ in range(220):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        sd.line((x, y, x + rng.randint(-6, 6), y + rng.randint(18, 56)), fill=(82, 52, 28), width=1)
    sd.ellipse((14, 14, SIZE - 14, SIZE - 14), outline=(72, 78, 86), width=32)
    sd.ellipse((30, 30, SIZE - 30, SIZE - 30), outline=(112, 118, 128), width=6)
    _save(shield, "goblin_shield.png")


def make_gobdozer_textures() -> None:
    """Clean brushed steampunk riveted brass, soot-stained forged steel (NO polka dots!), and glowing firebox."""
    # Smooth Brushed & Riveted Brass Boiler
    brass = _noisy_base(901, (166, 124, 58), var=14, streak_dir="h", blur=3.0)
    rng = random.Random(902)
    bd = ImageDraw.Draw(brass)
    # Soft vertical soot/patina gradient overlay
    for _ in range(180):
        x = rng.randint(0, SIZE - 1)
        y = rng.randint(0, SIZE - 1)
        r = rng.randint(24, 58)
        col = (188, 144, 72) if rng.random() > 0.5 else (112, 82, 38)
        bd.ellipse((x - r, y - r, x + r, y + r), fill=col)
    brass = brass.filter(ImageFilter.GaussianBlur(radius=14.0))
    bd = ImageDraw.Draw(brass)
    # Fine horizontal brushed grain
    for _ in range(900):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        col = (206, 164, 88) if rng.random() > 0.5 else (118, 86, 38)
        bd.line((x, y, x + rng.randint(24, 80), y), fill=col, width=1)
    # Crisp panel seams & rivets
    for sy in (128, 256, 384):
        bd.line((0, sy, SIZE, sy), fill=(58, 42, 22), width=5)
        bd.line((0, sy + 4, SIZE, sy + 4), fill=(214, 174, 102), width=2)
        for rx in range(22, SIZE, 46):
            for ry in (sy - 13, sy + 15):
                bd.ellipse((rx - 5, ry - 5, rx + 5, ry + 5), fill=(62, 44, 20))
                bd.ellipse((rx - 3, ry - 3, rx + 3, ry + 3), fill=(218, 176, 98))
    _save(brass, "gobdozer_brass.png")

    # Smooth Forged Gunmetal Steel + Subtle Edge Rust
    steel = _noisy_base(903, (74, 80, 90), var=14, streak_dir="h", blur=3.0)
    sd = ImageDraw.Draw(steel)
    for _ in range(140):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        r = rng.randint(26, 62)
        col = (108, 68, 40) if rng.random() > 0.72 else (52, 58, 66)
        sd.ellipse((x - r, y - r, x + r, y + r), fill=col)
    steel = steel.filter(ImageFilter.GaussianBlur(radius=16.0))
    sd = ImageDraw.Draw(steel)
    for _ in range(700):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        col = (142, 150, 164) if rng.random() > 0.45 else (42, 46, 54)
        sd.line((x, y, x + rng.randint(20, 90), y + rng.randint(-8, 8)), fill=col, width=1)
    _save(steel, "gobdozer_steel.png")

    # Glowing Furnace Firebox Core
    fire = Image.new("RGB", (SIZE, SIZE), (245, 118, 22))
    fd = ImageDraw.Draw(fire)
    cx, cy = SIZE // 2, SIZE // 2
    for r in range(256, 0, -4):
        t = 1.0 - (r / 256.0)
        if t < 0.5:
            col = _lerp_col((124, 34, 8), (245, 118, 18), t * 2.0)
        else:
            col = _lerp_col((245, 118, 18), (255, 246, 178), (t - 0.5) * 2.0)
        fd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)
    _save(fire, "gobdozer_firebox.png")


def make_barrel_tnt() -> None:
    """Crimson wooden TNT barrel with dark iron bands and skull-and-crossbones on front (-Y = u=0.5 = x=256)."""
    img = _noisy_base(1001, (148, 36, 30), var=14, streak_dir="v", blur=1.2)
    draw = ImageDraw.Draw(img)
    for x in range(0, SIZE, 42):
        draw.line((x, 0, x, SIZE), fill=(72, 18, 16), width=4)
        draw.line((x + 3, 0, x + 3, SIZE), fill=(176, 52, 42), width=2)
    for y0, y1 in ((52, 96), (416, 460)):
        draw.rectangle((0, y0, SIZE, y1), fill=(48, 52, 58))
        draw.line((0, y0 + 4, SIZE, y0 + 4), fill=(96, 102, 112), width=3)
        draw.line((0, y1 - 4, SIZE, y1 - 4), fill=(26, 28, 32), width=3)
        for rx in range(24, SIZE, 64):
            draw.ellipse((rx - 6, (y0 + y1) // 2 - 6, rx + 6, (y0 + y1) // 2 + 6), fill=(122, 128, 138))

    # Crisp white skull-and-crossbones on front (x=256) and side/back wraps (x=0, x=512)
    for cx in (256, 0, 512):
        cy = 256
        bone = (246, 242, 234)
        shad = (68, 16, 14)
        for dy in (4, 0):
            col = shad if dy else bone
            draw.line((cx - 56, cy + 52 + dy, cx + 56, cy - 18 + dy), fill=col, width=16)
            draw.line((cx - 56, cy - 18 + dy, cx + 56, cy + 52 + dy), fill=col, width=16)
            for bx, by in ((cx - 56, cy + 52), (cx + 56, cy - 18), (cx - 56, cy - 18), (cx + 56, cy + 52)):
                draw.ellipse((bx - 11, by - 11 + dy, bx + 11, by + 11 + dy), fill=col)
        draw.ellipse((cx - 42, cy - 62, cx + 42, cy + 16), fill=shad)
        draw.ellipse((cx - 40, cy - 66, cx + 40, cy + 12), fill=bone)
        draw.rounded_rectangle((cx - 24, cy - 4, cx + 24, cy + 28), radius=8, fill=bone)
        dark = (58, 14, 12)
        draw.ellipse((cx - 25, cy - 34, cx - 7, cy - 12), fill=dark)
        draw.ellipse((cx + 7, cy - 34, cx + 25, cy - 12), fill=dark)
        draw.polygon([(cx, cy - 14), (cx - 7, cy - 2), (cx + 7, cy - 2)], fill=dark)
        for tx in (cx - 12, cx - 4, cx + 4, cx + 12):
            draw.line((tx, cy + 10, tx, cy + 26), fill=dark, width=3)

    _save(img, "barrel_tnt.png")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"Generating painterly PBR textures into {OUT_DIR} ...")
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
