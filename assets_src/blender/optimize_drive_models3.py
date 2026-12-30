"""[Legacy Batch 3 — see unified optimize_assets.py + assets_manifest.json]
Batch 3: optimize + rig the third set of Drive Tripo3D models.

Usage (headless Blender 4.0+):
    blender --background --python assets_src/blender/optimize_drive_models3.py [-- key key ...]

Outputs into public/models/:
    meth_llama.glb   (funny llama enemy, Root/Body/Neck/Head/Tail rig, Idle/Walk/Attack/Hit)
    prop_barrel.glb  (red-banded TNT fuse barrel cropped from wooden_barrels.glb, static)
    prop_keg.glb     (horizontal spigot keg on cradle cropped from wooden_barrels.glb, static)
    prop_wall.glb    (stylized stone brick wall panel from untitled_9 FBX, static)
"""

import json
import math
import os
import shutil
import subprocess
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import optimize_drive_models as base  # noqa: E402
import optimize_drive_models2 as b2  # noqa: E402

DRIVE3 = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/19963b6e-32f9-47d8-85f8-36a1fde32f7e/scratch/drive_glbs3"
OUT_DIR = base.OUT_DIR
sm = base.smoothstep

# Verified XY centroids inside wooden_barrels.glb normalized space (X=[-0.5,0.5], Y=[-0.4691,0.4691])
TNT_CENTER = (-0.2943, -0.2805)
BACK_CENTER = (-0.1143, 0.1666)
KEG_X_MIN_FRAC = 0.615


# ---------------------------------------------------------------- helpers
def crop_faces_fn(obj, keep_fn):
    """Keep only faces whose median center satisfies keep_fn(co), removing orphan verts."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    kill = [f for f in bm.faces if not keep_fn(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def prepare_fbx_textures(key: str, fbm_dir: str) -> dict:
    """Resize Color/Normal and pack Roughness(G)+Metallic(B) into 1024px ORM for glTF export."""
    out_dir = os.path.join(base.TEX_WORK, key)
    if os.path.isdir(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir, exist_ok=True)

    color_src = os.path.join(fbm_dir, "Color.jpg")
    normal_src = os.path.join(fbm_dir, "Normal.jpg")
    rough_src = os.path.join(fbm_dir, "Untitled_#9_roughness.jpg")
    metal_src = os.path.join(fbm_dir, "Untitled_#9_metallic.jpg")

    color_dst = os.path.join(out_dir, f"{key}_basecolor.jpg")
    normal_dst = os.path.join(out_dir, f"{key}_normal.png")
    rm_dst = os.path.join(out_dir, f"{key}_rm.jpg")

    py_code = """
import json, os, sys
from PIL import Image
cfg = json.loads(sys.argv[1])
def load_resize(p, mode="RGB"):
    im = Image.open(p).convert(mode)
    orig = im.size
    if im.width != 1024 or im.height != 1024:
        im = im.resize((1024, 1024), Image.Resampling.LANCZOS)
    return im, orig

c, co = load_resize(cfg["color"], "RGB")
c.save(cfg["color_dst"], "JPEG", quality=88, optimize=True)
print(f"  tex basecolor: {co} -> {c.size} ({os.path.getsize(cfg['color_dst'])/1024:.1f} KB)")

n, no = load_resize(cfg["normal"], "RGB")
n.save(cfg["normal_dst"], "PNG", optimize=True)
print(f"  tex normal: {no} -> {n.size} ({os.path.getsize(cfg['normal_dst'])/1024:.1f} KB)")

r, ro = load_resize(cfg["rough"], "L")
m, mo = load_resize(cfg["metal"], "L")
ao = Image.new("L", (1024, 1024), 255)
orm = Image.merge("RGB", (ao, r, m))
orm.save(cfg["rm_dst"], "JPEG", quality=90, optimize=True)
print(f"  tex rm (packed AO=255,R=rough,B=metal): {ro}/{mo} -> {orm.size} ({os.path.getsize(cfg['rm_dst'])/1024:.1f} KB)")
"""
    cfg = {
        "color": color_src,
        "normal": normal_src,
        "rough": rough_src,
        "metal": metal_src,
        "color_dst": color_dst,
        "normal_dst": normal_dst,
        "rm_dst": rm_dst,
    }
    subprocess.run(["python3", "-c", py_code, json.dumps(cfg)], check=True)
    return {"basecolor": color_dst, "normal": normal_dst, "rm": rm_dst}


def build_pbr_material(obj, name: str, tex: dict):
    """Assign a single clean glTF-2.0-friendly Principled BSDF material."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if "basecolor" in tex:
        img = bpy.data.images.load(tex["basecolor"], check_existing=False)
        img.colorspace_settings.name = "sRGB"
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        t.location = (-350, 260)
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])

    if "rm" in tex:
        img = bpy.data.images.load(tex["rm"], check_existing=False)
        img.colorspace_settings.name = "Non-Color"
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        t.location = (-550, -20)
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        sep.location = (-250, -20)
        nt.links.new(t.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    if "normal" in tex:
        img = bpy.data.images.load(tex["normal"], check_existing=False)
        img.colorspace_settings.name = "Non-Color"
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        t.location = (-550, -320)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-250, -320)
        nt.links.new(t.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    obj.data.materials.clear()
    obj.data.materials.append(mat)


# ---------------------------------------------------------------- meth_llama rig
def rig_llama(mesh_obj):
    mn, mx = b2.bounds(mesh_obj)
    H = mx.z - mn.z
    L = mx.y - mn.y
    y0, z0 = mn.y, mn.z

    bones = [
        ("Root", (0, 0, 0), (0, 0, 0.08 * H), None, False),
        ("Body", (0, y0 + 0.50 * L, 0.36 * H), (0, y0 + 0.34 * L, 0.46 * H), "Root", False),
        ("Neck", (0, y0 + 0.30 * L, 0.46 * H), (0, y0 + 0.22 * L, 0.72 * H), "Body", False),
        ("Head", (0, y0 + 0.22 * L, 0.72 * H), (0, y0 + 0.04 * L, 0.92 * H), "Neck", True),
        ("Tail", (0, y0 + 0.84 * L, 0.44 * H), (0, mx.y, 0.52 * H), "Body", False),
    ]

    def wfn(p):
        yf = (p.y - y0) / max(0.001, L)
        zf = (p.z - z0) / max(0.001, H)
        # Neck + head only influence the tall front column so front legs stay rooted to Body
        front_mask = 1.0 - sm(0.32, 0.46, yf)
        neck_raw = front_mask * sm(0.42, 0.54, zf)
        head_raw = neck_raw * sm(0.68, 0.79, zf)
        neck_w = neck_raw - head_raw
        tail_w = sm(0.80, 0.90, yf) * sm(0.36, 0.48, zf) * (1.0 - neck_raw)
        body_w = max(0.0, 1.0 - head_raw - neck_w - tail_w)
        return {"Body": body_w, "Neck": neck_w, "Head": head_raw, "Tail": tail_w}

    arm = b2.rigid_rig(mesh_obj, "LlamaRig", bones, wfn)
    order = ["Root", "Body", "Neck", "Head", "Tail"]

    def idle(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {
            "Body": (math.sin(t) * 1.2, 0, math.sin(t * 0.5) * 1.4),
            "Neck": (math.sin(t) * 2.5, math.sin(t * 2) * 1.5, math.sin(t * 0.5) * 4.0),
            "Head": (math.sin(t * 3) * 2.2, math.sin(t * 2) * 3.0, math.sin(t) * 6.5),
            "Tail": (math.sin(t * 2) * 4.0, 0, math.sin(t * 2) * 10.0),
        }, (0, 0, math.sin(t) * 0.006 * H)

    def walk(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {
            "Body": (3.0 + math.sin(t * 2) * 2.2, math.cos(t) * 4.5, math.sin(t) * 4.0),
            "Neck": (math.sin(t * 2) * 6.0, -math.cos(t) * 3.0, -math.sin(t) * 4.0),
            "Head": (-math.sin(t * 2) * 5.0, math.cos(t) * 3.0, math.sin(t) * 5.0),
            "Tail": (math.sin(t * 2) * 8.0, 0, math.sin(t * 2) * 16.0),
        }, (0, 0, abs(math.sin(t)) * 0.042 * H)

    def attack(f, n):
        # Wind up neck/head back, then rapid spit-lunge forward toward -Y
        u = (f - 1) / (n - 1)
        if u < 0.35:
            k = sm(0, 0.35, u)
            return {
                "Body": (-5 * k, 0, 0),
                "Neck": (-18 * k, 0, 0),
                "Head": (-22 * k, 0, 0),
                "Tail": (12 * k, 0, 0),
            }, (0, 0.04 * H * k, 0.02 * H * k)
        if u < 0.58:
            k = sm(0.35, 0.58, u)
            return {
                "Body": (-5 + 18 * k, 0, 0),
                "Neck": (-18 + 46 * k, 0, 0),
                "Head": (-22 + 52 * k, 0, 0),
                "Tail": (12 - 22 * k, 0, 0),
            }, (0, 0.04 * H - 0.16 * H * k, 0)
        k = 1.0 - sm(0.58, 1.0, u)
        return {
            "Body": (13 * k, 0, 0),
            "Neck": (28 * k, 0, 0),
            "Head": (30 * k, 0, 0),
            "Tail": (-10 * k, 0, 0),
        }, (0, -0.12 * H * k, 0)

    def hit(f, n):
        k = math.sin((f - 1) / (n - 1) * math.pi)
        return {
            "Body": (-10 * k, 0, -4 * k),
            "Neck": (-16 * k, 0, 6 * k),
            "Head": (-14 * k, 0, -8 * k),
            "Tail": (14 * k, 0, 0),
        }, (0, 0.05 * H * k, 0)

    b2.bake(arm, order, "Idle", 48, idle)
    b2.bake(arm, order, "Walk", 24, walk)
    b2.bake(arm, order, "Attack", 20, attack)
    b2.bake(arm, order, "Hit", 18, hit)
    b2.rest(arm, order)


# ---------------------------------------------------------------- jobs
def build_meth_llama():
    src = os.path.join(DRIVE3, "funny_llama.glb")
    print("\n=== meth_llama <- funny_llama.glb ===")
    tex = base.prepare_resized_textures("meth_llama", src)
    base.clear_scene()
    obj = base.import_and_normalize(src, 1.65)
    base.decimate_mesh(obj, 26000)
    base.clean_materials_and_swap_textures(obj, tex)
    rig_llama(obj)
    base.export_glb(os.path.join(OUT_DIR, "meth_llama.glb"))


def build_barrel_crop(key: str, height: float, tris: int, keep_fn):
    src = os.path.join(DRIVE3, "wooden_barrels.glb")
    print(f"\n=== {key} <- wooden_barrels.glb ===")
    tex = base.prepare_resized_textures(key, src)
    base.clear_scene()
    obj = base.import_and_normalize(src, 1.0)
    mn, mx = b2.bounds(obj)
    x0, x1 = mn.x, mx.x
    y0, y1 = mn.y, mx.y
    crop_faces_fn(obj, lambda p: keep_fn(p, x0, x1, y0, y1))
    print(f"  after crop: {len(obj.data.polygons):,} polys")
    b2.renormalize(obj, height)
    base.decimate_mesh(obj, tris)
    base.clean_materials_and_swap_textures(obj, tex)
    base.export_glb(os.path.join(OUT_DIR, f"{key}.glb"))


def keep_tnt_barrel(p, x0, x1, y0, y1):
    # Scale normalized centroids back into current bbox space (import_and_normalize scaled by ~1/0.5539)
    s = (x1 - x0) / 1.0
    cx = (x0 + x1) * 0.5
    cy = (y0 + y1) * 0.5
    px = (p.x - cx) / s
    py = (p.y - cy) / s
    # Must be left of spigot keg and closer to TNT centroid than BACK centroid
    if (p.x - x0) / (x1 - x0) >= 0.55:
        return False
    dt = (px - TNT_CENTER[0]) ** 2 + (py - TNT_CENTER[1]) ** 2
    db = (px - BACK_CENTER[0]) ** 2 + (py - BACK_CENTER[1]) ** 2
    return dt < db


def keep_spigot_keg(p, x0, x1, y0, y1):
    xf = (p.x - x0) / (x1 - x0)
    return xf >= KEG_X_MIN_FRAC


def build_prop_wall():
    fbx_path = os.path.join(DRIVE3, "untitled_9", "tripo_convert_1825c672-fb3b-45e9-9169-64c5d0d02787.fbx")
    fbm_dir = os.path.join(DRIVE3, "untitled_9", "tripo_convert_1825c672-fb3b-45e9-9169-64c5d0d02787.fbm")
    print("\n=== prop_wall <- untitled_9 FBX ===")
    tex = prepare_fbx_textures("prop_wall", fbm_dir)
    base.clear_scene()
    bpy.ops.import_scene.fbx(filepath=fbx_path)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for m in meshes:
        mw = m.matrix_world.copy()
        m.parent = None
        m.matrix_world = mw
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = "WallMesh"
    for o in list(bpy.data.objects):
        if o != obj:
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Ensure wall width runs along X and thin thickness runs along Y
    mn, mx = b2.bounds(obj)
    if (mx.y - mn.y) > (mx.x - mn.x):
        obj.rotation_euler.z = math.pi * 0.5
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    b2.renormalize(obj, 2.3)
    base.decimate_mesh(obj, 16000)
    build_pbr_material(obj, "StoneBrickWall", tex)
    mn, mx = b2.bounds(obj)
    print(f"  wall bounds: W={mx.x-mn.x:.3f}m D={mx.y-mn.y:.3f}m H={mx.z-mn.z:.3f}m")
    base.export_glb(os.path.join(OUT_DIR, "prop_wall.glb"))


JOBS = {
    "meth_llama": build_meth_llama,
    "prop_barrel": lambda: build_barrel_crop("prop_barrel", 1.0, 14000, keep_tnt_barrel),
    "prop_keg": lambda: build_barrel_crop("prop_keg", 1.25, 14000, keep_spigot_keg),
    "prop_wall": build_prop_wall,
}

if __name__ == "__main__":
    only = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else list(JOBS)
    for k in only:
        JOBS[k]()
    print("\nALL DONE")
