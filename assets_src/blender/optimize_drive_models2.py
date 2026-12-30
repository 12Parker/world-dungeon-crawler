"""[Legacy Batch 2 — see unified optimize_assets.py + assets_manifest.json]
Batch 2: optimize + rig the second set of Drive Tripo3D models.

Usage (headless Blender 4.0+):
    blender --background --python assets_src/blender/optimize_drive_models2.py [-- key key ...]

Outputs into public/models/:
    elle.glb           (ice mage companion, rigid 3-bone rig)
    katia.glb          (armoured knight companion, rigid 3-bone rig)
    magister_boss.glb  (skeleton mage boss, rigid 3-bone rig)
    mongo.glb          (raptor, Root/Body/Head/Tail1/Tail2 rig)
    gobdozer_boss.glb  (steam bulldozer, Root/Body/Plow rig)
    prop_arch.glb, prop_pillar.glb, prop_table.glb  (static props)
"""

import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import optimize_drive_models as base  # noqa: E402

DRIVE2 = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/19963b6e-32f9-47d8-85f8-36a1fde32f7e/scratch/drive_glbs2"
OUT_DIR = base.OUT_DIR
sm = base.smoothstep

JOBS = {
    "elle": dict(src="ice_mage", h=1.72, tris=28000, kind="humanoid", neck=0.50, r0=0.19, r1=0.25),
    "katia": dict(src="female_knight", h=1.86, tris=28000, kind="humanoid", neck=0.74, r0=0.11, r1=0.16),
    "magister_boss": dict(src="skeleton_mage", h=2.48, tris=26000, kind="humanoid", neck=0.74, r0=0.10, r1=0.14),
    "mongo": dict(src="raptor", h=1.28, tris=30000, kind="raptor"),
    "gobdozer_boss": dict(src="steam_tank", h=2.0, tris=34000, kind="tank"),
    "prop_arch": dict(src="archway", h=2.65, tris=24000, kind="static"),
    "prop_pillar": dict(src="pillars", h=2.75, tris=12000, kind="static", crop=(0.0, 0.27)),
    "prop_table": dict(src="chest_table", h=0.92, tris=30000, kind="static"),
}


# ---------------------------------------------------------------- helpers
def crop_x(obj, frac_a, frac_b):
    """Keep only faces whose centre X lies inside [frac_a, frac_b] of the bbox width."""
    xs = [v.co.x for v in obj.data.vertices]
    x0, x1 = min(xs), max(xs)
    lo, hi = x0 + (x1 - x0) * frac_a, x0 + (x1 - x0) * frac_b
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    kill = [f for f in bm.faces if not (lo <= f.calc_center_median().x <= hi)]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def renormalize(obj, height):
    vs = obj.data.vertices
    mn = Vector((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
    mx = Vector((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
    c = (mn + mx) * 0.5
    s = height / max(0.001, mx.z - mn.z)
    for v in vs:
        v.co = Vector(((v.co.x - c.x) * s, (v.co.y - c.y) * s, (v.co.z - mn.z) * s))
    obj.data.update()


def bounds(obj):
    vs = obj.data.vertices
    mn = Vector((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
    mx = Vector((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
    return mn, mx


def rigid_rig(mesh_obj, name, bone_defs, weight_fn):
    data = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(arm)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, head, tail, parent, connect in bone_defs:
        b = data.edit_bones.new(bname)
        b.head, b.tail = Vector(head), Vector(tail)
        if parent:
            b.parent = data.edit_bones[parent]
            b.use_connect = connect
    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    vgs = {b[0]: mesh_obj.vertex_groups.new(name=b[0]) for b in bone_defs}
    first = bone_defs[1][0]
    for v in mesh_obj.data.vertices:
        w = weight_fn(v.co)
        tot = sum(w.values())
        if tot < 1e-4:
            w, tot = {first: 1.0}, 1.0
        for bn, wt in w.items():
            if wt / tot > 0.001:
                vgs[bn].add([v.index], wt / tot, "REPLACE")
    return arm


def bake(arm, order, name, n, fn):
    arm.animation_data_create()
    bpy.context.scene.render.fps = 24
    arm.animation_data.action = bpy.data.actions.new(name)
    frames = list(range(1, n + 1, 2))
    if frames[-1] != n:
        frames.append(n)
    for f in frames:
        d, loc = fn(f, n)
        base.apply_world_poses(arm, order, d, root_loc=loc)
        base.keyframe_pose(arm, order, f, include_loc_bone="Root")
    base.finalize_action_to_nla(arm, name, 1, n)


def rest(arm, order):
    base.apply_world_poses(arm, order, {}, root_loc=(0, 0, 0))


# ---------------------------------------------------------------- humanoid (rigid)
def humanoid(mesh_obj, cfg):
    mn, mx = bounds(mesh_obj)
    H = mx.z - mn.z
    neck = cfg["neck"] * H
    band = sorted(v.co.x for v in mesh_obj.data.vertices if neck + 0.05 * H < v.co.z < neck + 0.20 * H)
    cx = band[len(band) // 2] if band else 0.0
    r0, r1 = cfg["r0"] * H, cfg["r1"] * H

    bones = [
        ("Root", (cx, 0, 0), (cx, 0, 0.1 * H), None, False),
        ("Body", (cx, 0, 0.1 * H), (cx, 0, neck), "Root", True),
        ("Head", (cx, 0, neck), (cx, 0, H), "Body", True),
    ]

    def wfn(p):
        hw = sm(neck - 0.04 * H, neck + 0.05 * H, p.z) * (1.0 - sm(r0, r1, abs(p.x - cx)))
        return {"Body": 1.0 - hw, "Head": hw}

    arm = rigid_rig(mesh_obj, "HumanoidRig", bones, wfn)
    order = ["Root", "Body", "Head"]

    def idle(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {"Body": (math.sin(t) * 1.4, 0, math.sin(t * 0.5) * 1.6),
                "Head": (-math.sin(t) * 1.4, math.sin(t * 0.5) * 1.5, math.sin(t * 0.5) * 3.0)}, (0, 0, math.sin(t) * 0.006 * H)

    def walk(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {"Body": (4.0, math.cos(t) * 4.0, math.sin(t) * 5.0),
                "Head": (-2.0, -math.cos(t) * 2.0, -math.sin(t) * 4.0)}, (0, 0, abs(math.sin(t)) * 0.03 * H)

    def attack(f, n):
        u = (f - 1) / (n - 1)
        if u < 0.3:
            k = sm(0, 0.3, u)
            return {"Body": (-8 * k, 0, 10 * k), "Head": (-3 * k, 0, -4 * k)}, (0, 0.02 * H * k, 0)
        if u < 0.55:
            k = sm(0.3, 0.55, u)
            return {"Body": (-8 + 30 * k, 0, 10 - 24 * k), "Head": (-3 + 11 * k, 0, -4 + 4 * k)}, (0, 0.02 * H - 0.16 * H * k, 0)
        k = 1.0 - sm(0.55, 1.0, u)
        return {"Body": (22 * k, 0, -14 * k), "Head": (8 * k, 0, 0)}, (0, -0.14 * H * k, 0)

    def hit(f, n):
        k = math.sin((f - 1) / (n - 1) * math.pi)
        return {"Body": (-12 * k, 0, -5 * k), "Head": (-8 * k, 0, 4 * k)}, (0, 0.05 * H * k, 0)

    bake(arm, order, "Idle", 48, idle)
    bake(arm, order, "Walk", 24, walk)
    bake(arm, order, "Attack", 20, attack)
    bake(arm, order, "Hit", 18, hit)
    rest(arm, order)


# ---------------------------------------------------------------- raptor (Mongo)
def raptor(mesh_obj, cfg):
    mn, mx = bounds(mesh_obj)
    H, L, y0 = mx.z - mn.z, mx.y - mn.y, mn.y
    bones = [
        ("Root", (0, 0, 0), (0, 0, 0.1 * H), None, False),
        ("Body", (0, y0 + 0.5 * L, 0.5 * H), (0, y0 + 0.4 * L, 0.55 * H), "Root", False),
        ("Head", (0, y0 + 0.3 * L, 0.62 * H), (0, y0 + 0.05 * L, 0.80 * H), "Body", False),
        ("Tail1", (0, y0 + 0.62 * L, 0.5 * H), (0, y0 + 0.80 * L, 0.5 * H), "Body", False),
        ("Tail2", (0, y0 + 0.80 * L, 0.5 * H), (0, mx.y, 0.45 * H), "Tail1", True),
    ]

    def wfn(p):
        y = p.y - y0
        t = sm(0.58 * L, 0.78 * L, y)
        s2 = sm(0.78 * L, 0.92 * L, y)
        hd = (1.0 - sm(0.18 * L, 0.34 * L, y)) * sm(0.50 * H, 0.62 * H, p.z - mn.z)
        t1, t2 = t * (1 - s2), t * s2
        return {"Head": hd, "Tail1": t1 * (1 - hd), "Tail2": t2 * (1 - hd), "Body": max(0.0, 1.0 - hd - t)}

    arm = rigid_rig(mesh_obj, "RaptorRig", bones, wfn)
    order = ["Root", "Body", "Head", "Tail1", "Tail2"]

    def idle(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {"Body": (math.sin(t) * 1.5, 0, 0),
                "Head": (-math.sin(t) * 2.0, 0, math.sin(t * 0.5) * 6.0),
                "Tail1": (0, 0, math.sin(t) * 7.0), "Tail2": (0, 0, math.sin(t - 0.7) * 10.0)}, (0, 0, math.sin(t) * 0.005 * H)

    def walk(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {"Body": (3.0, math.cos(t) * 4.0, math.sin(t) * 3.0),
                "Head": (-3.0, 0, -math.sin(t) * 4.0),
                "Tail1": (-3.0, 0, math.sin(t) * 10.0), "Tail2": (0, 0, math.sin(t - 0.6) * 14.0)}, (0, 0, abs(math.sin(t)) * 0.04 * H)

    def attack(f, n):
        u = (f - 1) / (n - 1)
        if u < 0.3:
            k = sm(0, 0.3, u)
            return {"Body": (-6 * k, 0, 0), "Head": (-14 * k, 0, 0), "Tail1": (6 * k, 0, 0)}, (0, 0.03 * H * k, 0)
        if u < 0.55:
            k = sm(0.3, 0.55, u)
            return {"Body": (-6 + 22 * k, 0, 0), "Head": (-14 + 36 * k, 0, 0), "Tail1": (6 - 16 * k, 0, 0)}, (0, 0.03 * H - 0.18 * H * k, 0)
        k = 1.0 - sm(0.55, 1.0, u)
        return {"Body": (16 * k, 0, 0), "Head": (22 * k, 0, 0), "Tail1": (-10 * k, 0, 0)}, (0, -0.15 * H * k, 0)

    def hit(f, n):
        k = math.sin((f - 1) / (n - 1) * math.pi)
        return {"Body": (-10 * k, 0, 0), "Head": (-14 * k, 0, 5 * k), "Tail1": (6 * k, 0, 0)}, (0, 0.06 * H * k, 0)

    bake(arm, order, "Idle", 48, idle)
    bake(arm, order, "Walk", 24, walk)
    bake(arm, order, "Attack", 20, attack)
    bake(arm, order, "Hit", 18, hit)
    rest(arm, order)


# ---------------------------------------------------------------- tank (Gob-Dozer)
def tank(mesh_obj, cfg):
    mn, mx = bounds(mesh_obj)
    H, L, y0 = mx.z - mn.z, mx.y - mn.y, mn.y
    bones = [
        ("Root", (0, 0, 0), (0, 0, 0.1 * H), None, False),
        ("Body", (0, 0, 0.3 * H), (0, 0, 0.8 * H), "Root", False),
        ("Plow", (0, y0 + 0.12 * L, 0.3 * H), (0, y0, 0.2 * H), "Body", False),
    ]

    def wfn(p):
        pw = (1.0 - sm(0.12 * L, 0.22 * L, p.y - y0)) * (1.0 - sm(0.55 * H, 0.70 * H, p.z - mn.z))
        return {"Plow": pw, "Body": 1.0 - pw}

    arm = rigid_rig(mesh_obj, "TankRig", bones, wfn)
    order = ["Root", "Body", "Plow"]

    def idle(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {"Body": (math.sin(t * 2) * 0.6, 0, 0)}, (0, 0, math.sin(t * 6) * 0.004 * H)

    def walk(f, n):
        t = (f - 1) / n * 2 * math.pi
        return {"Body": (math.sin(t * 2) * 1.4, math.cos(t * 2) * 0.9, 0), "Plow": (math.sin(t * 2) * 2.0, 0, 0)}, (0, 0, abs(math.sin(t * 2)) * 0.012 * H)

    def attack(f, n):
        u = (f - 1) / (n - 1)
        if u < 0.35:
            k = sm(0, 0.35, u)
            return {"Body": (-3 * k, 0, 0), "Plow": (-12 * k, 0, 0)}, (0, 0.04 * H * k, 0)
        if u < 0.6:
            k = sm(0.35, 0.6, u)
            return {"Body": (-3 + 8 * k, 0, 0), "Plow": (-12 + 28 * k, 0, 0)}, (0, 0.04 * H - 0.2 * H * k, 0)
        k = 1.0 - sm(0.6, 1.0, u)
        return {"Body": (5 * k, 0, 0), "Plow": (16 * k, 0, 0)}, (0, -0.16 * H * k, 0)

    def hit(f, n):
        k = math.sin((f - 1) / (n - 1) * math.pi)
        return {"Body": (-4 * k, 0, 0)}, (0, 0.05 * H * k, 0)

    bake(arm, order, "Idle", 36, idle)
    bake(arm, order, "Walk", 24, walk)
    bake(arm, order, "Attack", 24, attack)
    bake(arm, order, "Hit", 18, hit)
    rest(arm, order)


def process(key):
    cfg = JOBS[key]
    src = os.path.join(DRIVE2, cfg["src"] + ".glb")
    print(f"\n=== {key} <- {cfg['src']}.glb ===")
    tex = base.prepare_resized_textures(key, src)
    base.clear_scene()
    obj = base.import_and_normalize(src, cfg["h"])
    if "crop" in cfg:
        crop_x(obj, *cfg["crop"])
        renormalize(obj, cfg["h"])
    base.decimate_mesh(obj, cfg["tris"])
    base.clean_materials_and_swap_textures(obj, tex)
    {"humanoid": humanoid, "raptor": raptor, "tank": tank}.get(cfg["kind"], lambda *_: None)(obj, cfg)
    base.export_glb(os.path.join(OUT_DIR, f"{key}.glb"))


if __name__ == "__main__":
    only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(JOBS)
    for k in only:
        process(k)
    print("\nALL DONE")
