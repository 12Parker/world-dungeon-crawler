"""Download verified CC0-1.0 anatomical base meshes & morph targets into assets_src/cc0_bases/.

Sources:
  - MakeHuman CC0 bundled assets (https://github.com/makehumancommunity/makehuman)
  - Vuena CC0 animated cat (https://github.com/Vuena/free-low-poly-animals-cc0)
"""
from __future__ import annotations

import json
import os
import struct
import urllib.error
import urllib.request

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cc0_bases")
MH_BASE = "https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data"
VUENA_BASE = "https://raw.githubusercontent.com/Vuena/free-low-poly-animals-cc0/main/GLB"

FILES: list[tuple[str, str, bool]] = [
    # Core MakeHuman CC0 mesh, skeleton weights & low-poly eyes
    (f"{MH_BASE}/3dobjs/base.obj", "base.obj", True),
    (f"{MH_BASE}/rigs/default_weights.mhw", "default_weights.mhw", True),
    (f"{MH_BASE}/eyes/low-poly/low-poly.obj", "eyes_lowpoly.obj", False),
    # Carl & Goblin / Mordecai morph targets
    (f"{MH_BASE}/targets/macrodetails/caucasian-male-young.target", "caucasian-male-young.target", True),
    (f"{MH_BASE}/targets/macrodetails/universal-male-young-maxmuscle-averageweight.target", "universal-male-young-maxmuscle-averageweight.target", True),
    (f"{MH_BASE}/targets/macrodetails/universal-male-young-minmuscle-minweight.target", "universal-male-young-minmuscle-minweight.target", True),
    (f"{MH_BASE}/targets/ears/l-ear-shape-pointed.target", "l-ear-shape-pointed.target", False),
    (f"{MH_BASE}/targets/ears/r-ear-shape-pointed.target", "r-ear-shape-pointed.target", False),
    (f"{MH_BASE}/targets/ears/l-ear-scale-incr.target", "l-ear-scale-incr.target", False),
    (f"{MH_BASE}/targets/ears/r-ear-scale-incr.target", "r-ear-scale-incr.target", False),
    (f"{MH_BASE}/targets/ears/l-ear-flap-incr.target", "l-ear-flap-incr.target", False),
    (f"{MH_BASE}/targets/ears/r-ear-flap-incr.target", "r-ear-flap-incr.target", False),
    (f"{MH_BASE}/targets/nose/nose-hump-incr.target", "nose-hump-incr.target", False),
    (f"{MH_BASE}/targets/nose/nose-point-down.target", "nose-point-down.target", False),
    (f"{MH_BASE}/targets/nose/nose-point-width-decr.target", "nose-point-width-decr.target", False),
    (f"{MH_BASE}/targets/head/head-scale-horiz-incr.target", "head-scale-horiz-incr.target", False),
    # Vuena CC0 cat GLB for inspection
    (f"{VUENA_BASE}/animal_cat.glb", "animal_cat.glb", False),
]


def download(url: str, dest: str, required: bool) -> bool:
    if os.path.exists(dest) and os.path.getsize(dest) > 100:
        print(f"  cached {os.path.basename(dest)} ({os.path.getsize(dest) // 1024} KB)")
        return True
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "world-dungeon-asset-fetcher"})
        with urllib.request.urlopen(req, timeout=25) as r:
            data = r.read()
        with open(dest, "wb") as f:
            f.write(data)
        print(f"  fetched {os.path.basename(dest)} ({len(data) // 1024} KB)")
        return True
    except urllib.error.HTTPError as e:
        if required:
            raise
        print(f"  optional miss ({e.code}): {os.path.basename(dest)}")
        return False


def inspect_base_obj(path: str) -> None:
    verts = []
    groups: dict[str, int] = {}
    cur = "none"
    body_faces = 0
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if line.startswith("v "):
                parts = line.split()
                verts.append((float(parts[1]), float(parts[2]), float(parts[3])))
            elif line.startswith("g "):
                cur = line.split()[1]
                groups.setdefault(cur, 0)
            elif line.startswith("f "):
                groups[cur] = groups.get(cur, 0) + 1
                if cur == "body":
                    body_faces += 1
    xs = [v[0] for v in verts]
    ys = [v[1] for v in verts]
    zs = [v[2] for v in verts]
    print(f"base.obj: {len(verts)} verts, body_faces={body_faces}, groups={len(groups)}")
    print(f"  X=[{min(xs):.2f}, {max(xs):.2f}] Y=[{min(ys):.2f}, {max(ys):.2f}] Z=[{min(zs):.2f}, {max(zs):.2f}]")


def inspect_cat_glb(path: str) -> None:
    if not os.path.exists(path):
        return
    with open(path, "rb") as f:
        magic, ver, length = struct.unpack("<III", f.read(12))
        clen, ctype = struct.unpack("<II", f.read(8))
        gltf = json.loads(f.read(clen).decode("utf-8"))
    anims = [a.get("name", "?") for a in gltf.get("animations", [])]
    prims = sum(len(m.get("primitives", [])) for m in gltf.get("meshes", []))
    acc_counts = []
    for m in gltf.get("meshes", []):
        for p in m.get("primitives", []):
            if "indices" in p:
                acc_counts.append(gltf["accessors"][p["indices"]]["count"] // 3)
    print(f"animal_cat.glb: {length/1024:.1f}KB meshes={len(gltf.get('meshes',[]))} prims={prims} tris={sum(acc_counts)} anims={anims}")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"Fetching CC0 bases into {OUT_DIR} ...")
    for url, fname, req in FILES:
        download(url, os.path.join(OUT_DIR, fname), req)
    inspect_base_obj(os.path.join(OUT_DIR, "base.obj"))
    inspect_cat_glb(os.path.join(OUT_DIR, "animal_cat.glb"))
    with open(os.path.join(OUT_DIR, "default_weights.mhw"), "r", encoding="utf-8") as f:
        w = json.load(f)
    print(f"default_weights.mhw: {len(w['weights'])} bones, sample={list(w['weights'].keys())[:10]}")


if __name__ == "__main__":
    main()
