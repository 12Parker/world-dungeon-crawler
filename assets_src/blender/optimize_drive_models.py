"""[Legacy Batch 1 — see unified optimize_assets.py + assets_manifest.json]
Optimize, downscale textures, auto-rig, animate, and export Tripo GLBs from Google Drive.

Usage (headless Blender 4.0+):
    blender --background --python assets_src/blender/optimize_drive_models.py

Outputs:
    public/models/carl.glb      (~28k tris, 1024px textures, Idle/Walk/Attack/Hit)
    public/models/donut.glb     (~26k tris, 1024px textures, Idle/Walk/Attack)
    public/models/mordecai.glb  (~26k tris, 1024px textures, Idle)
"""

import json
import math
import os
import shutil
import struct
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

REPO_ROOT = "/home/antigravity/world-dungeon-crawler"
OUT_DIR = os.path.join(REPO_ROOT, "public", "models")
DRIVE_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/19963b6e-32f9-47d8-85f8-36a1fde32f7e/scratch/drive_glbs"
TEX_WORK = "/tmp/tripo_tex"

TARGETS = {
    "carl": {
        "src": os.path.join(DRIVE_DIR, "model3_e899667b.glb"),
        "height": 1.88,
        "tris": 28000,
    },
    "donut": {
        "src": os.path.join(DRIVE_DIR, "model2_d56e9edf.glb"),
        "height": 0.58,
        "tris": 26000,
    },
    "mordecai": {
        "src": os.path.join(DRIVE_DIR, "model1_a33fa807.glb"),
        "height": 1.55,
        "tris": 26000,
    },
}


# ---------------------------------------------------------------------------
# Step 1: Extract embedded GLB images & downscale to 1024x1024 via system PIL
# ---------------------------------------------------------------------------
def prepare_resized_textures(key: str, glb_path: str) -> dict:
    """Extracts GLB embedded textures and resizes them to 1024x1024 using system python3 + PIL."""
    out_dir = os.path.join(TEX_WORK, key)
    if os.path.isdir(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir, exist_ok=True)

    with open(glb_path, "rb") as f:
        magic, ver, length = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF":
            raise RuntimeError(f"Not a valid GLB: {glb_path}")
        j_len, j_type = struct.unpack("<I4s", f.read(8))
        gltf_json = json.loads(f.read(j_len).decode("utf-8"))
        b_len, b_type = struct.unpack("<I4s", f.read(8))
        bin_chunk = f.read(b_len)

    extracted = {}
    for im in gltf_json.get("images", []):
        name = im.get("name", "tex")
        bv = gltf_json["bufferViews"][im["bufferView"]]
        offset = bv.get("byteOffset", 0)
        data = bin_chunk[offset : offset + bv["byteLength"]]
        low = name.lower()
        if "basecolor" in low or "albedo" in low:
            role = "basecolor"
            raw_ext = ".jpg" if "jpeg" in im.get("mimeType", "") else ".png"
        elif "normal" in low:
            role = "normal"
            raw_ext = ".png" if "png" in im.get("mimeType", "") else ".jpg"
        elif "_rm" in low or "rough" in low or "metal" in low or "_orm" in low:
            role = "rm"
            raw_ext = ".jpg" if "jpeg" in im.get("mimeType", "") else ".png"
        else:
            continue

        raw_path = os.path.join(out_dir, f"raw_{role}{raw_ext}")
        with open(raw_path, "wb") as out_f:
            out_f.write(data)
        dst_ext = ".png" if role == "normal" else ".jpg"
        dst_path = os.path.join(out_dir, f"{key}_{role}{dst_ext}")
        extracted[role] = (raw_path, dst_path)

    # Call system python3 (which has Pillow 13.0.0) to resize cleanly
    py_code = """
import json, sys
from PIL import Image
items = json.loads(sys.argv[1])
for role, (src, dst) in items.items():
    im = Image.open(src).convert("RGB")
    orig = im.size
    if im.width > 1024 or im.height > 1024:
        im = im.resize((1024, 1024), Image.Resampling.LANCZOS)
    if role == "basecolor":
        im.save(dst, "JPEG", quality=88, optimize=True)
    elif role == "rm":
        im.save(dst, "JPEG", quality=90, optimize=True)
    elif role == "normal":
        im.save(dst, "PNG", optimize=True)
    import os
    print(f"  tex {role}: {orig} -> {im.size} ({os.path.getsize(dst)/1024:.1f} KB)")
"""
    subprocess.run(["python3", "-c", py_code, json.dumps(extracted)], check=True)
    return {role: dst for role, (_, dst) in extracted.items()}


# ---------------------------------------------------------------------------
# Step 2: Import, clean shaders, normalize, decimate
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_and_normalize(glb_path: str, target_height: float) -> bpy.types.Object:
    bpy.ops.import_scene.gltf(filepath=glb_path)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"No meshes in {glb_path}")

    # Apply transforms and detach parents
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
    obj.name = "CharacterMesh"

    # Remove non-mesh objects (empties)
    for o in list(bpy.data.objects):
        if o != obj:
            bpy.data.objects.remove(o, do_unlink=True)

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Normalize: min Z = 0, centered on X/Y, height = target_height
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    sz = mx - mn
    ctr = (mn + mx) * 0.5
    scale = target_height / max(0.001, sz.z)

    for v in obj.data.vertices:
        v.co = Vector(((v.co.x - ctr.x) * scale, (v.co.y - ctr.y) * scale, (v.co.z - mn.z) * scale))
    obj.data.update()
    return obj


def decimate_mesh(obj: bpy.types.Object, target_tris: int):
    # Count current triangles
    mesh = obj.data
    cur_tris = sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
    if cur_tris > target_tris:
        ratio = max(0.005, min(1.0, target_tris / float(cur_tris)))
        mod = obj.modifiers.new("Decimate", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = ratio
        mod.use_collapse_triangulate = False
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)

    # Merge tiny duplicate vertices & smooth shading
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0003)
    bpy.ops.object.mode_set(mode="OBJECT")

    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()

    final_tris = sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
    print(f"  mesh: {cur_tris:,} -> {final_tris:,} tris ({len(mesh.vertices):,} verts)")


def clean_materials_and_swap_textures(obj: bpy.types.Object, tex_paths: dict):
    """Swaps textures to 1024px versions and strips Volume/Transmission/Coat/Subsurface."""
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = None
        nmap = None
        for n in nt.nodes:
            if n.type == "BSDF_PRINCIPLED":
                bsdf = n
            elif n.type == "NORMAL_MAP":
                nmap = n
            elif n.type == "TEX_IMAGE" and n.image:
                low = n.image.name.lower()
                role = None
                if "basecolor" in low or "albedo" in low:
                    role = "basecolor"
                elif "normal" in low:
                    role = "normal"
                elif "_rm" in low or "rough" in low or "metal" in low or "_orm" in low:
                    role = "rm"
                if role and role in tex_paths:
                    new_img = bpy.data.images.load(tex_paths[role], check_existing=False)
                    new_img.name = os.path.basename(tex_paths[role])
                    new_img.colorspace_settings.name = "sRGB" if role == "basecolor" else "Non-Color"
                    new_img.pack()
                    n.image = new_img

        # Strip unused/problematic links on Principled BSDF so no KHR_materials_volume exports
        if bsdf:
            allowed = {"Base Color", "Metallic", "Roughness", "Normal"}
            for inp in bsdf.inputs:
                if inp.name not in allowed:
                    for lk in list(inp.links):
                        nt.links.remove(lk)
                    # Reset scalars that can trigger glTF extensions
                    if inp.name in ("Transmission Weight", "Coat Weight", "Sheen Weight", "Subsurface Weight", "Emission Strength"):
                        inp.default_value = 0.0
                    elif inp.name == "Alpha":
                        inp.default_value = 1.0
        if nmap:
            nmap.inputs["Strength"].default_value = 0.75

        # Remove any Volume link from Material Output
        for n in nt.nodes:
            if n.type == "OUTPUT_MATERIAL":
                vol_inp = n.inputs.get("Volume")
                if vol_inp:
                    for lk in list(vol_inp.links):
                        nt.links.remove(lk)

    # Remove orphaned images so large 4K raw images don't remain in blend
    for im in list(bpy.data.images):
        if im.users == 0:
            bpy.data.images.remove(im)


# ---------------------------------------------------------------------------
# Geometry & Rotation Helpers (roll-independent world-axis pose math)
# ---------------------------------------------------------------------------
def centroid_in(verts, pred, fallback):
    pts = [v.co for v in verts if pred(v.co)]
    if not pts:
        return Vector(fallback)
    s = Vector((0.0, 0.0, 0.0))
    for p in pts:
        s += p
    return s / len(pts)


def dist_point_to_segment(p: Vector, a: Vector, b: Vector) -> float:
    ab = b - a
    denom = ab.length_squared
    if denom < 1e-10:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / denom))
    return (p - (a + ab * t)).length


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def make_world_rot_matrix(dx_deg=0.0, dy_deg=0.0, dz_deg=0.0) -> Matrix:
    """World-axis delta rotation: X = pitch (-X moves -Z forward to -Y), Y = roll (+Y swings +X down inward), Z = yaw."""
    rx = Matrix.Rotation(math.radians(dx_deg), 3, "X")
    ry = Matrix.Rotation(math.radians(dy_deg), 3, "Y")
    rz = Matrix.Rotation(math.radians(dz_deg), 3, "Z")
    return rz @ ry @ rx


def apply_world_poses(arm_obj, bone_order, deltas, root_loc=None):
    """Applies roll-independent world-axis rotations in topological order.

    deltas: dict of bone_name -> (dx_deg, dy_deg, dz_deg)
    """
    world_rots = {}
    for bname in bone_order:
        pb = arm_obj.pose.bones[bname]
        pb.rotation_mode = "QUATERNION"
        rest_rot = pb.bone.matrix_local.to_3x3()
        dx, dy, dz = deltas.get(bname, (0.0, 0.0, 0.0))
        d_rot = make_world_rot_matrix(dx, dy, dz)

        par = pb.parent
        if par is None:
            target_rot = d_rot @ rest_rot
            local_rot = rest_rot.inverted() @ target_rot
            if root_loc is not None:
                pb.location = rest_rot.inverted() @ Vector(root_loc)
        else:
            par_rest_rot = par.bone.matrix_local.to_3x3()
            par_world_rot = world_rots[par.name]
            # Inherit parent rotation, then apply delta in world axes
            target_rot = d_rot @ (par_world_rot @ par_rest_rot.inverted() @ rest_rot)
            local_rot = (par_world_rot @ par_rest_rot.inverted() @ rest_rot).inverted() @ target_rot

        world_rots[bname] = target_rot
        pb.rotation_quaternion = local_rot.to_quaternion()


def keyframe_pose(arm_obj, bone_order, frame, include_loc_bone=None):
    for bname in bone_order:
        pb = arm_obj.pose.bones[bname]
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        if include_loc_bone == bname:
            pb.keyframe_insert(data_path="location", frame=frame)


def finalize_action_to_nla(arm_obj, name: str, start_frame: int, end_frame: int):
    act = arm_obj.animation_data.action
    act.name = name
    act.use_fake_user = True
    # Ensure smooth looping / clean interpolation
    for fc in act.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, start_frame, act)
    strip.action_frame_start = start_frame
    strip.action_frame_end = end_frame
    arm_obj.animation_data.action = None


# ---------------------------------------------------------------------------
# Rig 1: Carl (Humanoid Brawler, A-pose mesh → arms-down boxer guard in ALL clips)
# ---------------------------------------------------------------------------
def build_carl_rig(mesh_obj: bpy.types.Object) -> bpy.types.Object:
    verts = mesh_obj.data.vertices

    # Dynamically measure torso, arms (+X left, -X right), and legs inside normalized 1.88m mesh
    hips_c = centroid_in(verts, lambda p: 0.80 < p.z < 0.94 and abs(p.x) < 0.28, (0, 0, 0.88))
    spine_c = centroid_in(verts, lambda p: 1.00 < p.z < 1.12 and abs(p.x) < 0.26, (0, 0, 1.06))
    chest_c = centroid_in(verts, lambda p: 1.24 < p.z < 1.38 and abs(p.x) < 0.30, (0, 0, 1.31))
    neck_c = centroid_in(verts, lambda p: 1.44 < p.z < 1.54 and abs(p.x) < 0.16, (0, 0, 1.49))
    head_c = centroid_in(verts, lambda p: 1.62 < p.z < 1.86 and abs(p.x) < 0.18, (0, 0, 1.74))

    # Measure arm segments from Carl's actual A-pose slices
    sh_l = centroid_in(verts, lambda p: 1.28 < p.z < 1.44 and 0.26 < p.x < 0.39, (0.31, 0.0, 1.36))
    el_l = centroid_in(verts, lambda p: 0.98 < p.z < 1.12 and 0.36 < p.x < 0.56, (0.47, -0.02, 1.05))
    ha_l = centroid_in(verts, lambda p: 0.68 < p.z < 0.84 and 0.45 < p.x < 0.72, (0.60, -0.04, 0.76))

    sh_r = centroid_in(verts, lambda p: 1.28 < p.z < 1.44 and -0.39 < p.x < -0.26, (-0.31, 0.0, 1.36))
    el_r = centroid_in(verts, lambda p: 0.98 < p.z < 1.12 and -0.56 < p.x < -0.36, (-0.47, -0.02, 1.05))
    ha_r = centroid_in(verts, lambda p: 0.68 < p.z < 0.84 and -0.72 < p.x < -0.45, (-0.60, -0.04, 0.76))

    # Compute exact A-pose outward angle of each upper arm so we know precisely how much inward rotation brings it straight down
    vec_l = el_l - sh_l
    vec_r = el_r - sh_r
    ang_l = math.degrees(math.atan2(vec_l.x, -vec_l.z))  # positive deg outward (+X)
    ang_r = math.degrees(math.atan2(-vec_r.x, -vec_r.z))  # positive deg outward (-X)
    print(f"  carl arm rest angles: L={ang_l:.1f}° R={ang_r:.1f}° | sh_l={tuple(round(v,3) for v in sh_l)} el_l={tuple(round(v,3) for v in el_l)} ha_l={tuple(round(v,3) for v in ha_l)}")

    # Measure legs (+X left, -X right)
    hip_l = centroid_in(verts, lambda p: 0.72 < p.z < 0.84 and 0.04 < p.x < 0.30, (0.16, 0.0, 0.79))
    knee_l = centroid_in(verts, lambda p: 0.42 < p.z < 0.54 and 0.04 < p.x < 0.30, (0.18, -0.02, 0.48))
    ank_l = centroid_in(verts, lambda p: 0.08 < p.z < 0.16 and 0.04 < p.x < 0.30, (0.19, 0.0, 0.11))
    toe_l = Vector((ank_l.x, ank_l.y - 0.16, 0.04))

    hip_r = centroid_in(verts, lambda p: 0.72 < p.z < 0.84 and -0.30 < p.x < -0.04, (-0.16, 0.0, 0.79))
    knee_r = centroid_in(verts, lambda p: 0.42 < p.z < 0.54 and -0.30 < p.x < -0.04, (-0.18, -0.02, 0.48))
    ank_r = centroid_in(verts, lambda p: 0.08 < p.z < 0.16 and -0.30 < p.x < -0.04, (-0.19, 0.0, 0.11))
    toe_r = Vector((ank_r.x, ank_r.y - 0.16, 0.04))

    # Build Armature
    arm_data = bpy.data.armatures.new("CarlRig")
    arm_obj = bpy.data.objects.new("CarlRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    add_bone("Hips", (0.0, hips_c.y, hips_c.z), (0.0, spine_c.y, spine_c.z))
    add_bone("Spine", (0.0, spine_c.y, spine_c.z), (0.0, chest_c.y, chest_c.z), "Hips", True)
    add_bone("Chest", (0.0, chest_c.y, chest_c.z), (0.0, neck_c.y, neck_c.z), "Spine", True)
    add_bone("Neck", (0.0, neck_c.y, neck_c.z), (0.0, head_c.y, 1.56), "Chest", True)
    add_bone("Head", (0.0, head_c.y, 1.56), (0.0, head_c.y, 1.86), "Neck", True)

    add_bone("UpperArm.L", sh_l, el_l, "Chest", False)
    add_bone("Forearm.L", el_l, ha_l, "UpperArm.L", True)
    add_bone("UpperArm.R", sh_r, el_r, "Chest", False)
    add_bone("Forearm.R", el_r, ha_r, "UpperArm.R", True)

    add_bone("Thigh.L", hip_l, knee_l, "Hips", False)
    add_bone("Shin.L", knee_l, ank_l, "Thigh.L", True)
    add_bone("Foot.L", ank_l, toe_l, "Shin.L", True)
    add_bone("Thigh.R", hip_r, knee_r, "Hips", False)
    add_bone("Shin.R", knee_r, ank_r, "Thigh.R", True)
    add_bone("Foot.R", ank_r, toe_r, "Shin.R", True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Bind with ARMATURE_AUTO
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    # Verify weights & repair any unweighted vertices using nearest bone segment
    vgs = {vg.name: vg for vg in mesh_obj.vertex_groups}
    for b in arm_data.bones:
        if b.name not in vgs:
            vgs[b.name] = mesh_obj.vertex_groups.new(name=b.name)

    segs = [(b.name, b.head_local.copy(), b.tail_local.copy()) for b in arm_data.bones]
    unweighted = 0
    for v in mesh_obj.data.vertices:
        total_w = sum(g.weight for g in v.groups)
        if total_w < 1e-4:
            unweighted += 1
            best_b = min(segs, key=lambda s: dist_point_to_segment(v.co, s[1], s[2]))[0]
            vgs[best_b].add([v.index], 1.0, "REPLACE")
    pct_auto = 100.0 * (len(verts) - unweighted) / max(1, len(verts))
    print(f"  carl bone weights: {pct_auto:.2f}% auto-weighted ({unweighted} repaired)")

    # Topological bone order
    bone_order = [
        "Hips", "Spine", "Chest", "Neck", "Head",
        "UpperArm.L", "Forearm.L", "UpperArm.R", "Forearm.R",
        "Thigh.L", "Shin.L", "Foot.L", "Thigh.R", "Shin.R", "Foot.R",
    ]

    # Bring A-pose arms comfortably down alongside torso (leave tiny clearance so gauntlets don't clip jacket/hips)
    # Remember: +dy moves left arm (+X, -Z) inward toward torso; -dy moves right arm (-X, -Z) inward toward torso!
    # Also -dx swings forearm/arm forward toward -Y!
    arm_in_l = max(14.0, ang_l - 8.0)   # positive dy
    arm_in_r = -max(14.0, ang_r - 8.0)  # negative dy

    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = 24

    def bake_clip(name, total_frames, fn):
        bpy.context.scene.frame_start = 1
        bpy.context.scene.frame_end = total_frames
        act = bpy.data.actions.new(name)
        arm_obj.animation_data.action = act
        for f in range(1, total_frames + 1, 2):
            deltas, rloc = fn(f, total_frames)
            apply_world_poses(arm_obj, bone_order, deltas, root_loc=rloc)
            keyframe_pose(arm_obj, bone_order, f, include_loc_bone="Hips")
        # Ensure exact final frame
        deltas, rloc = fn(total_frames, total_frames)
        apply_world_poses(arm_obj, bone_order, deltas, root_loc=rloc)
        keyframe_pose(arm_obj, bone_order, total_frames, include_loc_bone="Hips")
        finalize_action_to_nla(arm_obj, name, 1, total_frames)

    # 1. Idle (48 frames): arms-down relaxed boxer guard, subtle breathing & sway
    def idle_fn(f, n):
        t = (f - 1) / float(n) * 2.0 * math.pi
        br = math.sin(t)
        sw = math.sin(t * 0.5)
        d = {
            "Spine": (br * 1.6, 0, sw * 1.5),
            "Chest": (br * 1.8, 0, sw * 1.5),
            "Head": (-br * 1.4, sw * 1.5, -sw * 2.5),
            "UpperArm.L": (-10 + br * 2.0, arm_in_l, 0),
            "Forearm.L": (-26 + br * 2.0, 0, 0),
            "UpperArm.R": (-14 + br * 2.0, arm_in_r, 0),
            "Forearm.R": (-30 + br * 2.0, 0, 0),
        }
        return d, (0.0, 0.0, br * 0.012)

    # 2. Walk (32 frames): alternating stride, natural arms-down swing
    def walk_fn(f, n):
        t = (f - 1) / float(n) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        bob = abs(s) * 0.045
        d = {
            "Hips": (-4, c * 2.5, s * 5.0),
            "Spine": (-3, 0, -s * 4.0),
            "Chest": (-2, 0, -s * 4.5),
            "Head": (4, 0, s * 3.0),
            "Thigh.L": (-s * 28, 0, 0),
            "Shin.L": (max(0.0, s * 32) + max(0.0, -c * 14), 0, 0),
            "Foot.L": (-s * 8, 0, 0),
            "Thigh.R": (s * 28, 0, 0),
            "Shin.R": (max(0.0, -s * 32) + max(0.0, c * 14), 0, 0),
            "Foot.R": (s * 8, 0, 0),
            # Opposite arm swing, always kept DOWN at Carl's sides!
            "UpperArm.L": (s * 22 - 8, arm_in_l, 0),
            "Forearm.L": (-24 - max(0.0, -s * 18), 0, 0),
            "UpperArm.R": (-s * 22 - 8, arm_in_r, 0),
            "Forearm.R": (-24 - max(0.0, s * 18), 0, 0),
        }
        return d, (0.0, 0.0, bob)

    # 3. Attack (24 frames): crisp right Sapper Gauntlet jab forward (-Y)
    def attack_fn(f, n):
        u = (f - 1) / float(n - 1)
        if u < 0.25:
            # Windup
            k = smoothstep(0.0, 0.25, u)
            d = {
                "Hips": (-4 * k, 0, -10 * k),
                "Chest": (-6 * k, 0, -18 * k),
                "Head": (4 * k, 0, 14 * k),
                "UpperArm.R": (10 * k - 14, arm_in_r, 0),
                "Forearm.R": (-42 * k - 30, 0, 0),
                "UpperArm.L": (-20 * k - 10, arm_in_l, 0),
                "Forearm.L": (-28 * k - 26, 0, 0),
            }
            return d, (0.0, 0.03 * k, -0.02 * k)
        elif u < 0.50:
            # Punch extension straight forward (-Y)!
            k = smoothstep(0.25, 0.44, u)
            d = {
                "Hips": (-4 - 6 * k, 0, -10 + 26 * k),
                "Chest": (-6 - 10 * k, 0, -18 + 44 * k),
                "Head": (4 + 4 * k, 0, 14 - 30 * k),
                "UpperArm.R": (-4 - 62 * k, arm_in_r * (1.0 - 0.55 * k), 0),
                "Forearm.R": (-72 + 64 * k, 0, 0),
                "UpperArm.L": (-30 + 20 * k, arm_in_l, 0),
                "Forearm.L": (-54 + 14 * k, 0, 0),
            }
            return d, (0.0, 0.03 - 0.14 * k, -0.02)
        else:
            # Return smoothly to boxer guard
            k = 1.0 - smoothstep(0.50, 1.0, u)
            d = {
                "Hips": (-10 * k, 0, 16 * k),
                "Chest": (-16 * k, 0, 26 * k),
                "Head": (8 * k, 0, -16 * k),
                "UpperArm.R": (-14 - 52 * k, arm_in_r * (1.0 - 0.55 * k), 0),
                "Forearm.R": (-30 + 22 * k, 0, 0),
                "UpperArm.L": (-10, arm_in_l, 0),
                "Forearm.L": (-26 - 14 * k, 0, 0),
            }
            return d, (0.0, -0.11 * k, -0.02 * k)

    # 4. Hit (18 frames): brief recoil & recover
    def hit_fn(f, n):
        u = (f - 1) / float(n - 1)
        k = math.sin(u * math.pi)
        d = {
            "Hips": (6 * k, 0, -4 * k),
            "Spine": (10 * k, 0, 0),
            "Chest": (12 * k, 0, 4 * k),
            "Head": (12 * k, 0, -5 * k),
            "UpperArm.L": (-10 + 18 * k, arm_in_l, 0),
            "Forearm.L": (-26 - 12 * k, 0, 0),
            "UpperArm.R": (-14 + 18 * k, arm_in_r, 0),
            "Forearm.R": (-30 - 12 * k, 0, 0),
        }
        return d, (0.0, 0.07 * k, 0.0)

    bake_clip("Idle", 48, idle_fn)
    bake_clip("Walk", 32, walk_fn)
    bake_clip("Attack", 24, attack_fn)
    bake_clip("Hit", 18, hit_fn)

    # Leave pose at Idle frame 1 so default mesh preview also has arms down!
    d0, r0 = idle_fn(1, 48)
    apply_world_poses(arm_obj, bone_order, d0, root_loc=r0)
    return arm_obj


# ---------------------------------------------------------------------------
# Rig 2: Princess Donut (Fluffy Persian Cat — gentle rigid-head/tail rig so whiskers & tiara stay intact)
# ---------------------------------------------------------------------------
def build_donut_rig(mesh_obj: bpy.types.Object) -> bpy.types.Object:
    verts = mesh_obj.data.vertices
    mn = Vector((min(v.co.x for v in verts), min(v.co.y for v in verts), min(v.co.z for v in verts)))
    mx = Vector((max(v.co.x for v in verts), max(v.co.y for v in verts), max(v.co.z for v in verts)))
    print(f"  donut bounds: min={tuple(round(v,3) for v in mn)} max={tuple(round(v,3) for v in mx)}")

    # Find tail base & tip (+Y is back in Blender)
    tail_pts = [v.co for v in verts if v.co.y > mx.y * 0.35 and v.co.z > 0.14]
    tail_tip = max(tail_pts, key=lambda p: p.y + p.z * 0.5) if tail_pts else Vector((0.0, mx.y * 0.85, 0.42))
    tail_base = Vector((tail_tip.x * 0.35, mx.y * 0.28, 0.18))
    tail_mid = (tail_base + tail_tip) * 0.5
    head_base = Vector((0.0, -0.06, 0.30))
    head_top = Vector((0.0, -0.06, 0.56))

    arm_data = bpy.data.armatures.new("DonutRig")
    arm_obj = bpy.data.objects.new("DonutRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect

    add_bone("Root", (0, 0, 0), (0, 0, 0.12))
    add_bone("Body", (0, 0.0, 0.12), head_base, "Root", True)
    add_bone("Head", head_base, head_top, "Body", True)
    add_bone("Tail1", tail_base, tail_mid, "Body", False)
    add_bone("Tail2", tail_mid, tail_tip, "Tail1", True)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Smooth analytical weights (protects delicate whiskers & jeweled tiara 100%)
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in ["Root", "Body", "Head", "Tail1", "Tail2"]}
    for v in verts:
        p = v.co
        # Tail detection (back +Y region above ground)
        d_tail = min(
            dist_point_to_segment(p, tail_base, tail_mid),
            dist_point_to_segment(p, tail_mid, tail_tip),
        )
        tail_w = smoothstep(0.14, mx.y * 0.45, p.y) * (1.0 - smoothstep(0.05, 0.16, d_tail)) * smoothstep(0.10, 0.22, p.z)
        if p.y > mx.y * 0.48 and p.z > 0.14:
            tail_w = max(tail_w, smoothstep(mx.y * 0.42, mx.y * 0.62, p.y))

        # Head detection (front/upper zone — tiara & whiskers stay rigid on Head!)
        head_w = smoothstep(0.28, 0.37, p.z) * (1.0 - smoothstep(0.08, 0.20, p.y))
        head_w = max(0.0, min(1.0, head_w * (1.0 - tail_w)))
        body_w = max(0.0, 1.0 - head_w - tail_w)

        if tail_w > 0.001:
            t_prog = smoothstep(tail_base.y, tail_tip.y, p.y + (p.z - tail_base.z) * 0.5)
            w2 = tail_w * t_prog
            w1 = tail_w * (1.0 - t_prog)
            if w1 > 0.001:
                vgs["Tail1"].add([v.index], w1, "REPLACE")
            if w2 > 0.001:
                vgs["Tail2"].add([v.index], w2, "REPLACE")
        if head_w > 0.001:
            vgs["Head"].add([v.index], head_w, "REPLACE")
        if body_w > 0.001:
            vgs["Body"].add([v.index], body_w, "REPLACE")

    bone_order = ["Root", "Body", "Head", "Tail1", "Tail2"]
    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = 24

    def bake_clip(name, total_frames, fn):
        act = bpy.data.actions.new(name)
        arm_obj.animation_data.action = act
        for f in range(1, total_frames + 1, 2):
            deltas, rloc = fn(f, total_frames)
            apply_world_poses(arm_obj, bone_order, deltas, root_loc=rloc)
            keyframe_pose(arm_obj, bone_order, f, include_loc_bone="Root")
        deltas, rloc = fn(total_frames, total_frames)
        apply_world_poses(arm_obj, bone_order, deltas, root_loc=rloc)
        keyframe_pose(arm_obj, bone_order, total_frames, include_loc_bone="Root")
        finalize_action_to_nla(arm_obj, name, 1, total_frames)

    def idle_fn(f, n):
        t = (f - 1) / float(n) * 2.0 * math.pi
        return {
            "Body": (math.sin(t) * 2.2, 0, 0),
            "Head": (-math.sin(t) * 2.0, math.sin(t * 0.5) * 4.0, math.sin(t * 0.5) * 5.0),
            "Tail1": (0, math.sin(t) * 10.0, math.sin(t) * 12.0),
            "Tail2": (0, math.sin(t - 0.6) * 14.0, math.sin(t - 0.6) * 16.0),
        }, (0.0, 0.0, math.sin(t) * 0.008)

    def walk_fn(f, n):
        t = (f - 1) / float(n) * 2.0 * math.pi
        hop = abs(math.sin(t)) * 0.055
        return {
            "Body": (-math.sin(t) * 6.0, math.cos(t) * 4.0, math.cos(t) * 3.0),
            "Head": (math.sin(t) * 4.0, 0, -math.cos(t) * 4.0),
            "Tail1": (-6, math.sin(t) * 16.0, math.sin(t) * 18.0),
            "Tail2": (0, math.sin(t - 0.5) * 18.0, math.sin(t - 0.5) * 20.0),
        }, (0.0, 0.0, hop)

    def attack_fn(f, n):
        u = (f - 1) / float(n - 1)
        k = math.sin(u * math.pi)
        return {
            "Body": (-14 * k, 0, 0),
            "Head": (-10 * k, 0, 0),
            "Tail1": (-16 * k, 0, 0),
            "Tail2": (-10 * k, 0, 0),
        }, (0.0, -0.10 * k, 0.06 * k)

    bake_clip("Idle", 48, idle_fn)
    bake_clip("Walk", 24, walk_fn)
    bake_clip("Attack", 20, attack_fn)

    d0, r0 = idle_fn(1, 48)
    apply_world_poses(arm_obj, bone_order, d0, root_loc=r0)
    return arm_obj


# ---------------------------------------------------------------------------
# Rig 3: Mordecai (Rat-kin Guild Manager — keeps Guild Ledger & waistcoat crisp!)
# ---------------------------------------------------------------------------
def build_mordecai_rig(mesh_obj: bpy.types.Object) -> bpy.types.Object:
    verts = mesh_obj.data.vertices
    mn = Vector((min(v.co.x for v in verts), min(v.co.y for v in verts), min(v.co.z for v in verts)))
    mx = Vector((max(v.co.x for v in verts), max(v.co.y for v in verts), max(v.co.z for v in verts)))
    print(f"  mordecai bounds: min={tuple(round(v,3) for v in mn)} max={tuple(round(v,3) for v in mx)}")

    head_base = Vector((0.0, -0.02, 1.02))
    head_top = Vector((0.0, -0.02, 1.50))
    tail_base = Vector((0.0, 0.14, 0.34))
    tail_tip = Vector((0.25, mx.y * 0.90, 0.12))

    arm_data = bpy.data.armatures.new("MordecaiRig")
    arm_obj = bpy.data.objects.new("MordecaiRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect

    add_bone("Root", (0, 0, 0), (0, 0, 0.45))
    add_bone("Body", (0, 0, 0.45), head_base, "Root", True)
    add_bone("Head", head_base, head_top, "Body", True)
    add_bone("Tail", tail_base, tail_tip, "Body", False)
    bpy.ops.object.mode_set(mode="OBJECT")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    vgs = {n: mesh_obj.vertex_groups.new(name=n) for n in ["Root", "Body", "Head", "Tail"]}

    for v in verts:
        p = v.co
        # Tail sits behind torso (+Y > 0.16) and low (Z < 0.45)
        tail_w = smoothstep(0.14, 0.28, p.y) * (1.0 - smoothstep(0.32, 0.48, p.z))
        # Head starts cleanly above collar/shoulders so ledger & hands stay solidly on Body
        head_w = smoothstep(0.98, 1.12, p.z) * (1.0 - tail_w)
        body_w = max(0.0, 1.0 - head_w - tail_w)

        if tail_w > 0.001:
            vgs["Tail"].add([v.index], tail_w, "REPLACE")
        if head_w > 0.001:
            vgs["Head"].add([v.index], head_w, "REPLACE")
        if body_w > 0.001:
            vgs["Body"].add([v.index], body_w, "REPLACE")

    bone_order = ["Root", "Body", "Head", "Tail"]
    arm_obj.animation_data_create()
    bpy.context.scene.render.fps = 24

    act = bpy.data.actions.new("Idle")
    arm_obj.animation_data.action = act
    total = 60
    for f in range(1, total + 1, 2):
        t = (f - 1) / float(total) * 2.0 * math.pi
        deltas = {
            "Body": (math.sin(t) * 1.4, 0, math.sin(t * 0.5) * 1.8),
            "Head": (math.sin(t) * 2.0 + math.sin(t * 0.5) * 3.0, math.sin(t * 0.5) * 2.0, math.sin(t * 0.5) * 6.0),
            "Tail": (0, math.sin(t) * 6.0, math.sin(t) * 9.0),
        }
        apply_world_poses(arm_obj, bone_order, deltas, root_loc=(0.0, 0.0, math.sin(t) * 0.008))
        keyframe_pose(arm_obj, bone_order, f, include_loc_bone="Root")
    deltas_end = {
        "Body": (0, 0, 0),
        "Head": (0, 0, 0),
        "Tail": (0, 0, 0),
    }
    apply_world_poses(arm_obj, bone_order, deltas_end, root_loc=(0.0, 0.0, 0.0))
    keyframe_pose(arm_obj, bone_order, total, include_loc_bone="Root")
    finalize_action_to_nla(arm_obj, "Idle", 1, total)

    apply_world_poses(arm_obj, bone_order, deltas_end, root_loc=(0.0, 0.0, 0.0))
    return arm_obj


def export_glb(out_path: str):
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_skins=True,
        export_animations=True,
        export_nla_strips=True,
        export_force_sampling=True,
    )
    print(f"  EXPORTED {out_path} ({os.path.getsize(out_path)/1048576:.2f} MB)")


def process_one(key: str):
    cfg = TARGETS[key]
    print(f"\n=== Processing {key} from {os.path.basename(cfg['src'])} ===")
    tex_paths = prepare_resized_textures(key, cfg["src"])
    clear_scene()
    mesh_obj = import_and_normalize(cfg["src"], cfg["height"])
    decimate_mesh(mesh_obj, cfg["tris"])
    clean_materials_and_swap_textures(mesh_obj, tex_paths)

    if key == "carl":
        build_carl_rig(mesh_obj)
    elif key == "donut":
        build_donut_rig(mesh_obj)
    elif key == "mordecai":
        build_mordecai_rig(mesh_obj)

    out_path = os.path.join(OUT_DIR, f"{key}.glb")
    export_glb(out_path)


if __name__ == "__main__":
    only = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else list(TARGETS.keys())
    for k in only:
        process_one(k)
    print("\nALL DONE")
