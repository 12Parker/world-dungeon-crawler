"""Generate stylized PBR texture triplets (albedo + OpenGL tangent-space normal + roughness)
for the studio-grade Floor 1 3D asset library.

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


def height_to_normal(height_img: Image.Image, strength: float = 3.2) -> Image.Image:
    """Convert grayscale heightfield [0..255] to OpenGL tangent-space normal map (RGB)."""
    h = height_img.convert("L")
    w, hh = h.size
    px = h.load()
    out = Image.new("RGB", (w, hh), (128, 128, 255))
    op = out.load()
    s = strength / 255.0
    for y in range(hh):
        ym = (y - 1) % hh
        yp = (y + 1) % hh
        for x in range(w):
            xm = (x - 1) % w
            xp = (x + 1) % w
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


def height_to_roughness(height_img: Image.Image, r_low: float, r_high: float, invert: bool = True) -> Image.Image:
    """Map height [0..255] to roughness [r_low..r_high]; invert=True makes raised areas glossier."""
    h = height_img.convert("L")
    w, hh = h.size
    lut = []
    for v in range(256):
        t = v / 255.0
        if invert:
            t = 1.0 - t
        lut.append(_clamp((r_low + (r_high - r_low) * t) * 255.0))
    return h.point(lut)


def _noisy_field(seed: int, base: int = 128, var: int = 28, streak_dir: str | None = None, blur: float = 3.5) -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("L", (SIZE, SIZE), base)
    draw = ImageDraw.Draw(img)
    for _ in range(2200):
        x, y = rng.randint(0, SIZE - 1), rng.randint(0, SIZE - 1)
        val = _clamp(base + rng.randint(-var, var))
        if streak_dir == "v":
            draw.line((x, y, x + rng.randint(-2, 2), y + rng.randint(18, 56)), fill=val, width=rng.randint(1, 2))
        elif streak_dir == "h":
            draw.line((x, y, x + rng.randint(18, 62), y + rng.randint(-2, 2)), fill=val, width=rng.randint(1, 2))
        else:
            r = rng.randint(8, 28)
            draw.ellipse((x - r, y - r, x + r, y + r), fill=val)
    return img.filter(ImageFilter.GaussianBlur(radius=blur))


def _noisy_rgb(seed: int, base: tuple[int, int, int], var: int = 12, streak_dir: str | None = None, blur: float = 2.0) -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("RGB", (SIZE, SIZE), base)
    draw = ImageDraw.Draw(img)
    for _ in range(2200):
        x, y = rng.randint(0, SIZE - 1), rng.randint(0, SIZE - 1)
        dv = rng.randint(-var, var)
        col = (_clamp(base[0] + dv), _clamp(base[1] + dv), _clamp(base[2] + dv))
        if streak_dir == "v":
            draw.line((x, y, x + rng.randint(-2, 2), y + rng.randint(18, 54)), fill=col, width=rng.randint(1, 2))
        elif streak_dir == "h":
            draw.line((x, y, x + rng.randint(18, 60), y + rng.randint(-2, 2)), fill=col, width=rng.randint(1, 2))
        else:
            r = rng.randint(12, 34)
            draw.ellipse((x - r, y - r, x + r, y + r), fill=col)
    return img.filter(ImageFilter.GaussianBlur(radius=blur))


def make_carl_boxers() -> None:
    img = _noisy_rgb(101, (204, 24, 34), var=10, streak_dir="v", blur=1.2)
    h = _noisy_field(111, 136, 16, streak_dir="v", blur=1.2)
    draw = ImageDraw.Draw(img)
    hd = ImageDraw.Draw(h)

    for y in range(0, SIZE, 4):
        c = (186, 20, 30) if (y // 4) % 2 == 0 else (218, 34, 44)
        draw.line((0, y, SIZE, y), fill=c, width=1)
        hd.line((0, y, SIZE, y), fill=118 if (y // 4) % 2 == 0 else 156, width=1)

    # Crisp upright white hearts (plump aspect for cylindrical wrap around boxer shorts!)
    rng = random.Random(102)
    for row, y in enumerate(range(64, SIZE, 128)):
        off = 32 if row % 2 else 0
        for x in range(-32 + off, SIZE + 32, 64):
            jx, jy = rng.randint(-1, 1), rng.randint(-2, 2)
            pts_sh, pts_fg = [], []
            for i in range(28):
                t = (i / 28.0) * math.tau
                hx = 16 * (math.sin(t) ** 3) * (13.0 / 16.0)
                hy = (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) * (25.0 / 16.0)
                pts_sh.append((x + jx + hx + 1, y + jy - hy + 3))
                pts_fg.append((x + jx + hx, y + jy - hy))
            draw.polygon(pts_sh, fill=(142, 16, 24))
            draw.polygon(pts_fg, fill=(252, 246, 246))
            hd.polygon(pts_fg, fill=168)

    # Ribbed dark crimson waistband
    draw.rectangle((0, 0, SIZE, 42), fill=(112, 14, 20))
    hd.rectangle((0, 0, SIZE, 42), fill=190)
    for x in range(0, SIZE, 8):
        draw.line((x, 2, x, 40), fill=(138, 22, 30), width=2)
        hd.line((x, 2, x, 40), fill=220, width=2)
    draw.rectangle((0, 42, SIZE, 48), fill=(76, 10, 14))
    hd.rectangle((0, 42, SIZE, 48), fill=72)

    _save(img, "carl_boxers.png")
    _save(height_to_normal(h, 2.2), "carl_boxers_normal.png")
    _save(height_to_roughness(h, 0.72, 0.90), "carl_boxers_roughness.png", "L")


def make_carl_leather() -> None:
    """Rich espresso-chestnut worn biker leather with grain, creases, stitching, glossy-edge roughness."""
    img = _noisy_rgb(201, (104, 58, 34), var=14, blur=6.0)
    h = _noisy_field(211, 138, 26, blur=1.6)
    rng = random.Random(202)
    draw = ImageDraw.Draw(img)
    hd = ImageDraw.Draw(h)

    # Fine pebbled leather grain cells
    for _ in range(3600):
        x, y = rng.randint(0, SIZE - 1), rng.randint(0, SIZE - 1)
        r = rng.randint(1, 3)
        hd.ellipse((x - r, y - r, x + r, y + r), fill=rng.randint(145, 205))

    # Creases & worn lighter highlights
    for _ in range(420):
        x, y = rng.randint(0, SIZE - 1), rng.randint(0, SIZE - 1)
        dx, dy = rng.randint(-34, 34), rng.randint(-22, 22)
        if rng.random() > 0.45:
            draw.line((x, y, x + dx, y + dy), fill=(138, 84, 48), width=1)
            hd.line((x, y, x + dx, y + dy), fill=185, width=2)
        else:
            draw.line((x, y, x + dx, y + dy), fill=(62, 34, 18), width=1)
            hd.line((x, y, x + dx, y + dy), fill=82, width=2)

    # Panel seams + contrast saddle stitching
    for sx in (128, 256, 384):
        draw.line((sx, 0, sx, SIZE), fill=(48, 24, 14), width=4)
        hd.line((sx, 0, sx, SIZE), fill=38, width=5)
        for y in range(6, SIZE, 16):
            draw.line((sx - 6, y, sx - 6, y + 7), fill=(182, 134, 84), width=2)
            draw.line((sx + 6, y, sx + 6, y + 7), fill=(182, 134, 84), width=2)
            hd.line((sx - 6, y, sx - 6, y + 7), fill=232, width=2)
            hd.line((sx + 6, y, sx + 6, y + 7), fill=232, width=2)

    h = h.filter(ImageFilter.GaussianBlur(radius=0.5))
    _save(img.filter(ImageFilter.GaussianBlur(radius=0.5)), "carl_leather.png")
    _save(height_to_normal(h, 4.2), "carl_leather_normal.png")
    _save(height_to_roughness(h, 0.30, 0.68), "carl_leather_roughness.png", "L")


def make_carl_skin() -> None:
    """Warm athletic skin with subtle micro-pore normal & realistic satin sheen."""
    img = _noisy_rgb(301, (218, 162, 126), var=8, blur=12.0)
    h = _noisy_field(311, 128, 12, blur=1.2)
    rng = random.Random(302)
    hd = ImageDraw.Draw(h)
    for _ in range(3200):
        x, y = rng.randint(0, SIZE - 1), rng.randint(0, SIZE - 1)
        hd.point((x, y), fill=rng.randint(96, 158))
    _save(img, "carl_skin.png")
    _save(height_to_normal(h, 1.3), "carl_skin_normal.png")
    _save(height_to_roughness(h, 0.44, 0.60), "carl_skin_roughness.png", "L")


def make_steel_gauntlet() -> None:
    """Forged gunmetal gauntlets with brushed scratches, beveled seams & domed rivets."""
    img = _noisy_rgb(401, (108, 116, 130), var=14, streak_dir="h", blur=1.2)
    h = _noisy_field(411, 138, 16, streak_dir="h", blur=0.9)
    rng = random.Random(402)
    draw = ImageDraw.Draw(img)
    hd = ImageDraw.Draw(h)
    for _ in range(520):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        ln = rng.randint(18, 90)
        ang = rng.uniform(-0.22, 0.22)
        x2, y2 = x + math.cos(ang) * ln, y + math.sin(ang) * ln
        if rng.random() > 0.42:
            draw.line((x, y, x2, y2), fill=(184, 194, 210), width=1)
            hd.line((x, y, x2, y2), fill=165, width=1)
        else:
            draw.line((x, y, x2, y2), fill=(52, 58, 68), width=1)
            hd.line((x, y, x2, y2), fill=72, width=1)
    for ry in (42, 256, 470):
        draw.line((0, ry, SIZE, ry), fill=(44, 50, 60), width=4)
        hd.line((0, ry, SIZE, ry), fill=36, width=5)
        for rx in range(32, SIZE, 64):
            draw.ellipse((rx - 7, ry - 7, rx + 7, ry + 7), fill=(46, 52, 62))
            draw.ellipse((rx - 5, ry - 5, rx + 5, ry + 5), fill=(176, 184, 198))
            hd.ellipse((rx - 7, ry - 7, rx + 7, ry + 7), fill=42)
            hd.ellipse((rx - 5, ry - 5, rx + 5, ry + 5), fill=245)
    _save(img, "steel_gauntlet.png")
    _save(height_to_normal(h, 4.6), "steel_gauntlet_normal.png")
    _save(height_to_roughness(h, 0.18, 0.48), "steel_gauntlet_roughness.png", "L")


def make_donut_fur() -> None:
    """Silky plush ginger-orange Persian fur with directional hair strands & normal sheen."""
    img = _noisy_rgb(501, (226, 122, 42), var=12, streak_dir="v", blur=1.8)
    h = _noisy_field(511, 128, 18, streak_dir="v", blur=1.0)
    draw = ImageDraw.Draw(img)
    hd = ImageDraw.Draw(h)
    for y in range(0, SIZE):
        wave = 0.5 + 0.5 * math.sin(y * 0.048)
        if wave > 0.55:
            t = (wave - 0.55) / 0.45
            draw.line((0, y, SIZE, y), fill=_lerp_col((226, 122, 42), (186, 82, 22), t * 0.35), width=1)
    rng = random.Random(502)
    palette = [(248, 178, 92), (242, 146, 58), (206, 98, 28), (255, 218, 162)]
    for _ in range(5200):
        x, y = rng.randint(0, SIZE - 1), rng.randint(0, SIZE - 1)
        dx, dy = rng.randint(-3, 3), rng.randint(12, 28)
        draw.line((x, y, x + dx, y + dy), fill=rng.choice(palette), width=rng.randint(1, 2))
        hd.line((x, y, x + dx, y + dy), fill=rng.randint(135, 228), width=1)
    _save(img.filter(ImageFilter.GaussianBlur(radius=0.35)), "donut_fur.png")
    _save(height_to_normal(h.filter(ImageFilter.GaussianBlur(radius=0.4)), 4.0), "donut_fur_normal.png")
    _save(height_to_roughness(h, 0.56, 0.84), "donut_fur_roughness.png", "L")


def make_mongo_scales() -> None:
    """Crisp overlapping teal-turquoise reptilian scales with dark stripes & glossy scale highlights."""
    img = _noisy_rgb(601, (32, 152, 158), var=10, streak_dir="h", blur=1.6)
    h = Image.new("L", (SIZE, SIZE), 64)
    draw = ImageDraw.Draw(img)
    hd = ImageDraw.Draw(h)
    for x in range(0, SIZE):
        s = math.sin(x * 0.055 + math.sin(x * 0.015) * 1.4)
        if s > 0.35:
            t = (s - 0.35) / 0.65
            draw.line((x, 0, x, SIZE), fill=_lerp_col((32, 152, 158), (14, 72, 84), t * 0.55), width=1)
    rng = random.Random(602)
    # Crisp overlapping diamond/ovoid scales in heightmap AND subtle albedo modulation
    for row, y in enumerate(range(-8, SIZE + 16, 14)):
        off = 9 if row % 2 else 0
        for x in range(-9 + off, SIZE + 18, 18):
            dv = rng.randint(-12, 16)
            col = (_clamp(32 + dv), _clamp(152 + dv), _clamp(158 + dv))
            draw.ellipse((x - 9, y - 7, x + 9, y + 7), fill=col, outline=(16, 86, 96))
            hd.ellipse((x - 8, y - 6, x + 8, y + 6), fill=rng.randint(178, 232), outline=42)
    for _ in range(1200):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        draw.line((x, y, x + rng.randint(10, 24), y), fill=(98, 212, 214), width=1)
    h = h.filter(ImageFilter.GaussianBlur(radius=0.6))
    _save(img.filter(ImageFilter.GaussianBlur(radius=0.3)), "mongo_scales.png")
    _save(height_to_normal(h, 4.8), "mongo_scales_normal.png")
    _save(height_to_roughness(h, 0.28, 0.58), "mongo_scales_roughness.png", "L")


def make_mordecai_textures() -> None:
    fur = _noisy_rgb(701, (112, 102, 92), var=12, streak_dir="v", blur=1.6)
    fh = _noisy_field(711, 128, 20, streak_dir="v", blur=1.0)
    rng = random.Random(702)
    fd, fhd = ImageDraw.Draw(fur), ImageDraw.Draw(fh)
    for _ in range(3600):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        dx, dy = rng.randint(-3, 3), rng.randint(8, 22)
        fd.line((x, y, x + dx, y + dy), fill=rng.choice([(136, 126, 114), (90, 80, 72), (158, 148, 136)]), width=1)
        fhd.line((x, y, x + dx, y + dy), fill=rng.randint(135, 225), width=1)
    _save(fur.filter(ImageFilter.GaussianBlur(radius=0.35)), "mordecai_fur.png")
    _save(height_to_normal(fh, 3.6), "mordecai_fur_normal.png")
    _save(height_to_roughness(fh, 0.62, 0.86), "mordecai_fur_roughness.png", "L")

    vest = _noisy_rgb(703, (112, 30, 34), var=10, blur=2.2)
    vh = _noisy_field(713, 132, 14, blur=1.2)
    vd, vhd = ImageDraw.Draw(vest), ImageDraw.Draw(vh)
    for y in range(0, SIZE, 6):
        vd.line((0, y, SIZE, y), fill=(92, 22, 26), width=1)
        vhd.line((0, y, SIZE, y), fill=112 if (y // 6) % 2 else 156, width=1)
    for x in range(0, SIZE, 12):
        vhd.line((x, 0, x, SIZE), fill=148, width=1)
    vd.rectangle((0, SIZE - 26, SIZE, SIZE), fill=(178, 136, 56))
    vd.rectangle((0, 0, SIZE, 22), fill=(178, 136, 56))
    vhd.rectangle((0, SIZE - 26, SIZE, SIZE), fill=215)
    _save(vest, "mordecai_vest.png")
    _save(height_to_normal(vh, 2.8), "mordecai_vest_normal.png")
    _save(height_to_roughness(vh, 0.66, 0.88), "mordecai_vest_roughness.png", "L")


def make_goblin_textures() -> None:
    """Mottled olive-green leathery goblin skin with organic creases/normal relief."""
    skin = _noisy_rgb(801, (86, 136, 48), var=14, blur=8.0)
    sh = _noisy_field(811, 132, 22, blur=1.8)
    rng = random.Random(802)
    sd, shd = ImageDraw.Draw(skin), ImageDraw.Draw(sh)
    for _ in range(900):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        dx, dy = rng.randint(-12, 12), rng.randint(-10, 10)
        sd.line((x, y, x + dx, y + dy), fill=(116, 166, 64) if rng.random() > 0.5 else (62, 102, 34), width=2)
        shd.line((x, y, x + dx, y + dy), fill=rng.randint(85, 195), width=2)
    _save(skin.filter(ImageFilter.GaussianBlur(radius=1.0)), "goblin_skin.png")
    _save(height_to_normal(sh.filter(ImageFilter.GaussianBlur(radius=0.6)), 3.2), "goblin_skin_normal.png")
    _save(height_to_roughness(sh, 0.44, 0.68), "goblin_skin_roughness.png", "L")

    shield = _noisy_rgb(803, (112, 74, 42), var=12, streak_dir="v", blur=1.2)
    wh = _noisy_field(813, 140, 22, streak_dir="v", blur=0.9)
    wd, whd = ImageDraw.Draw(shield), ImageDraw.Draw(wh)
    for px in range(0, SIZE, 85):
        wd.rectangle((px, 0, px + 5, SIZE), fill=(48, 30, 18))
        whd.rectangle((px, 0, px + 5, SIZE), fill=38)
    wd.ellipse((14, 14, SIZE - 14, SIZE - 14), outline=(72, 78, 88), width=32)
    whd.ellipse((14, 14, SIZE - 14, SIZE - 14), outline=230, width=32)
    _save(shield, "goblin_shield.png")
    _save(height_to_normal(wh, 4.4), "goblin_shield_normal.png")
    _save(height_to_roughness(wh, 0.48, 0.82), "goblin_shield_roughness.png", "L")


def make_gobdozer_textures() -> None:
    """Clean brushed riveted brass + forged gunmetal steel PBR triplets + glowing firebox."""
    brass = _noisy_rgb(901, (168, 126, 58), var=14, streak_dir="h", blur=3.0)
    rng = random.Random(902)
    bd = ImageDraw.Draw(brass)
    for _ in range(180):
        x, y = rng.randint(0, SIZE - 1), rng.randint(0, SIZE - 1)
        r = rng.randint(24, 58)
        bd.ellipse((x - r, y - r, x + r, y + r), fill=(192, 148, 76) if rng.random() > 0.5 else (112, 82, 36))
    brass = brass.filter(ImageFilter.GaussianBlur(radius=14.0))
    bh = _noisy_field(911, 142, 14, streak_dir="h", blur=1.0)
    bd, bhd = ImageDraw.Draw(brass), ImageDraw.Draw(bh)
    for _ in range(1100):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        ln = rng.randint(24, 88)
        bd.line((x, y, x + ln, y), fill=(210, 168, 92) if rng.random() > 0.5 else (116, 84, 38), width=1)
        bhd.line((x, y, x + ln, y), fill=rng.randint(120, 178), width=1)
    for sy in (128, 256, 384):
        bd.line((0, sy, SIZE, sy), fill=(52, 36, 18), width=5)
        bhd.line((0, sy, SIZE, sy), fill=28, width=6)
        for rx in range(22, SIZE, 46):
            for ry in (sy - 13, sy + 15):
                bd.ellipse((rx - 6, ry - 6, rx + 6, ry + 6), fill=(56, 40, 20))
                bd.ellipse((rx - 4, ry - 4, rx + 4, ry + 4), fill=(224, 182, 104))
                bhd.ellipse((rx - 6, ry - 6, rx + 6, ry + 6), fill=32)
                bhd.ellipse((rx - 4, ry - 4, rx + 4, ry + 4), fill=252)
    _save(brass, "gobdozer_brass.png")
    _save(height_to_normal(bh, 5.2), "gobdozer_brass_normal.png")
    _save(height_to_roughness(bh, 0.20, 0.56), "gobdozer_brass_roughness.png", "L")

    steel = _noisy_rgb(903, (74, 80, 90), var=14, streak_dir="h", blur=3.0)
    sd = ImageDraw.Draw(steel)
    for _ in range(140):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        r = rng.randint(26, 62)
        sd.ellipse((x - r, y - r, x + r, y + r), fill=(112, 70, 40) if rng.random() > 0.70 else (50, 56, 64))
    steel = steel.filter(ImageFilter.GaussianBlur(radius=16.0))
    sh = _noisy_field(913, 134, 18, streak_dir="h", blur=1.0)
    sd, shd = ImageDraw.Draw(steel), ImageDraw.Draw(sh)
    for _ in range(800):
        x, y = rng.randint(0, SIZE), rng.randint(0, SIZE)
        ln = rng.randint(20, 92)
        dy = rng.randint(-8, 8)
        sd.line((x, y, x + ln, y + dy), fill=(152, 160, 174) if rng.random() > 0.45 else (40, 44, 52), width=1)
        shd.line((x, y, x + ln, y + dy), fill=rng.randint(80, 198), width=1)
    _save(steel, "gobdozer_steel.png")
    _save(height_to_normal(sh, 4.6), "gobdozer_steel_normal.png")
    _save(height_to_roughness(sh, 0.24, 0.62), "gobdozer_steel_roughness.png", "L")

    fire = Image.new("RGB", (SIZE, SIZE), (245, 118, 22))
    fd = ImageDraw.Draw(fire)
    cx, cy = SIZE // 2, SIZE // 2
    for r in range(256, 0, -4):
        t = 1.0 - (r / 256.0)
        col = _lerp_col((124, 34, 8), (245, 118, 18), t * 2.0) if t < 0.5 else _lerp_col((245, 118, 18), (255, 248, 192), (t - 0.5) * 2.0)
        fd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)
    _save(fire, "gobdozer_firebox.png")


def make_barrel_tnt() -> None:
    img = _noisy_rgb(1001, (148, 36, 30), var=14, streak_dir="v", blur=1.2)
    h = _noisy_field(1011, 140, 18, streak_dir="v", blur=0.9)
    draw, hd = ImageDraw.Draw(img), ImageDraw.Draw(h)
    for x in range(0, SIZE, 42):
        draw.line((x, 0, x, SIZE), fill=(68, 16, 14), width=4)
        hd.line((x, 0, x, SIZE), fill=36, width=5)
    for y0, y1 in ((52, 96), (416, 460)):
        draw.rectangle((0, y0, SIZE, y1), fill=(48, 52, 58))
        hd.rectangle((0, y0, SIZE, y1), fill=224)
        for rx in range(24, SIZE, 64):
            draw.ellipse((rx - 6, (y0 + y1) // 2 - 6, rx + 6, (y0 + y1) // 2 + 6), fill=(132, 138, 148))
            hd.ellipse((rx - 6, (y0 + y1) // 2 - 6, rx + 6, (y0 + y1) // 2 + 6), fill=255)
    for cx in (256, 0, 512):
        cy = 256
        bone, shad = (246, 242, 234), (68, 16, 14)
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
    _save(height_to_normal(h, 4.5), "barrel_tnt_normal.png")
    _save(height_to_roughness(h, 0.42, 0.80), "barrel_tnt_roughness.png", "L")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"Generating PBR triplets (albedo + normal + roughness) into {OUT_DIR} ...")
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
