"""Unified manifest-driven 3D asset optimizer, rigger, verifier, and QA renderer.

Works in BOTH plain Python 3 (for --list / --verify) and headless Blender 4.0+:
    python3 assets_src/blender/optimize_assets.py --list
    python3 assets_src/blender/optimize_assets.py --verify [key ...]
    blender --background --python assets_src/blender/optimize_assets.py -- --auto-dir /tmp/drive_batch4
    blender --background --python assets_src/blender/optimize_assets.py -- --only meth_llama prop_wall --src-dir /tmp/batch3 --out-dir /tmp/out
    blender --background --python assets_src/blender/optimize_assets.py -- --qa-render /tmp/qa.png meth_llama prop_wall
"""

import argparse
import glob
import json
import math
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import zipfile

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
DEFAULT_MANIFEST = os.path.join(SCRIPT_DIR, "assets_manifest.json")
TEX_WORK = "/tmp/wde_tex_work"
MODEL_EXTS = (".glb", ".gltf", ".fbx", ".zip")


# ---------------------------------------------------------------------------
# Shared pure-Python helpers (--list & --verify run without Blender)
# ---------------------------------------------------------------------------
def load_manifest(path: str) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def normalize_stem(filename: str) -> str:
    stem = os.path.splitext(os.path.basename(filename))[0].lower().strip()
    return re.sub(r"[\s\-]+", "_", stem)


def resolve_out_dir(manifest: dict, override: str | None) -> str:
    if override:
        return os.path.abspath(override)
    raw = manifest.get("out_dir", "public/models")
    return raw if os.path.isabs(raw) else os.path.join(REPO_ROOT, raw)


def inspect_glb(glb_path: str, forbidden: set[str]) -> dict:
    size = os.path.getsize(glb_path)
    with open(glb_path, "rb") as f:
        header = f.read(12)
        if len(header) < 12:
            return {"ok": False, "error": "truncated header", "size": size}
        magic, ver, length = struct.unpack("<4sII", header)
        if magic != b"glTF" or ver != 2:
            return {"ok": False, "error": f"invalid magic/ver {magic!r}/{ver}", "size": size}
        j_len, j_type = struct.unpack("<I4s", f.read(8))
        if j_type != b"JSON":
            return {"ok": False, "error": "missing JSON chunk", "size": size}
        g = json.loads(f.read(j_len).decode("utf-8"))
    exts = g.get("extensionsUsed", [])
    bad = [e for e in exts if e in forbidden]
    anims = [a.get("name", "") for a in g.get("animations", [])]
    return {
        "ok": len(bad) == 0 and len(g.get("meshes", [])) > 0,
        "size": size,
        "meshes": len(g.get("meshes", [])),
        "skins": len(g.get("skins", [])),
        "anims": anims,
        "images": len(g.get("images", [])),
        "exts": exts,
        "bad": bad,
    }


def cmd_list(manifest: dict, out_dir: str) -> int:
    assets = manifest["assets"]
    print(f"{'KEY':20s} {'STATUS':10s} {'RIG':16s} {'H(m)':>5s} {'TRIS':>6s} {'ON DISK':>10s}  NOTES")
    print("-" * 105)
    for key, cfg in assets.items():
        status = f"B{cfg['batch']}" if cfg.get("batch") else f"W{cfg.get('wave', '?')} plan"
        p = os.path.join(out_dir, f"{key}.glb")
        disk = f"{os.path.getsize(p)/1e6:.2f} MB" if os.path.isfile(p) else "—"
        print(f"{key:20s} {status:10s} {cfg.get('rig','static'):16s} {cfg['h']:5.2f} {cfg['tris']:6d} {disk:>10s}  {cfg.get('notes','')}")
    print(f"\nTotal manifest keys: {len(assets)}  |  Output dir: {out_dir}")
    return 0


def cmd_verify(manifest: dict, out_dir: str, keys: list[str]) -> int:
    forbidden = set(manifest.get("forbidden_extensions", ["KHR_materials_volume", "FB_ngon_encoding"]))
    if keys:
        paths = [os.path.join(out_dir, f"{k}.glb") for k in keys]
    else:
        paths = sorted(glob.glob(os.path.join(out_dir, "*.glb")))
    if not paths:
        print(f"No .glb files found in {out_dir}", file=sys.stderr)
        return 1

    failures = 0
    for p in paths:
        name = os.path.basename(p)
        if not os.path.isfile(p):
            print(f"  FAIL  {name:22s} missing file")
            failures += 1
            continue
        info = inspect_glb(p, forbidden)
        if info["ok"]:
            print(
                f"  PASS  {name:22s} {info['size']/1e6:5.2f}MB  "
                f"meshes={info['meshes']} skins={info['skins']} imgs={info['images']} anims={info['anims']}"
            )
        else:
            print(f"  FAIL  {name:22s} {info.get('error') or ('forbidden exts: ' + str(info['bad']))}")
            failures += 1

    print(f"\nVerified {len(paths)} GLB(s): {len(paths) - failures} passed, {failures} failed.")
    return 1 if failures else 0


# ---------------------------------------------------------------------------
# Blender-only pipeline helpers (imported lazily when running inside Blender)
# ---------------------------------------------------------------------------
def _require_blender():
    import bmesh
    import bpy
    from mathutils import Matrix, Vector
    return bpy, bmesh, Matrix, Vector


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def _detect_tex_role(name: str) -> str | None:
    """Detect PBR role safely: check 'normal' BEFORE '_orm'/'orm'."""
    low = name.lower()
    if "basecolor" in low or "albedo" in low or "color" in low:
        if "normal" in low:
            return "normal"
        return "basecolor"
    if "normal" in low:
        return "normal"
    if "_rm" in low or "rough" in low or "metal" in low or "_orm" in low:
        return "rm"
    return None


def _prepare_glb_textures(key: str, glb_path: str) -> dict:
    """Extract embedded GLB images and downscale to 1024x1024 via system python3 + Pillow."""
    out_dir = os.path.join(TEX_WORK, key)
    if os.path.isdir(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir, exist_ok=True)

    with open(glb_path, "rb") as f:
        magic, ver, _ = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF":
            raise RuntimeError(f"Not a valid GLB: {glb_path}")
        j_len, _ = struct.unpack("<I4s", f.read(8))
        gltf_json = json.loads(f.read(j_len).decode("utf-8"))
        f.read(8)
        bin_chunk = f.read()

    extracted = {}
    for im in gltf_json.get("images", []):
        role = _detect_tex_role(im.get("name", ""))
        if not role:
            continue
        bv = gltf_json["bufferViews"][im["bufferView"]]
        offset = bv.get("byteOffset", 0)
        data = bin_chunk[offset : offset + bv["byteLength"]]
        mime = im.get("mimeType", "")
        raw_ext = ".png" if "png" in mime else ".jpg"
        raw_path = os.path.join(out_dir, f"raw_{role}{raw_ext}")
        with open(raw_path, "wb") as out_f:
            out_f.write(data)
        dst_ext = ".png" if role == "normal" else ".jpg"
        extracted[role] = (raw_path, os.path.join(out_dir, f"{key}_{role}{dst_ext}"))

    if not extracted:
        return {}

    py_code = """
import json, os, sys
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
    else:
        im.save(dst, "PNG", optimize=True)
    print(f"  tex {role}: {orig} -> {im.size} ({os.path.getsize(dst)/1024:.1f} KB)")
"""
    subprocess.run(["python3", "-c", py_code, json.dumps(extracted)], check=True)
    return {role: dst for role, (_, dst) in extracted.items()}


def _prepare_fbx_textures(key: str, fbm_dir: str) -> dict:
    """Find Color/Normal/Roughness/Metallic inside .fbm dir and pack 1024px ORM for glTF."""
    if not fbm_dir or not os.path.isdir(fbm_dir):
        return {}
    files = sorted(
        os.path.join(fbm_dir, fn)
        for fn in os.listdir(fbm_dir)
        if fn.lower().endswith((".jpg", ".jpeg", ".png"))
    )
    color_src = normal_src = rough_src = metal_src = None
    for p in files:
        low = os.path.basename(p).lower()
        if "normal" in low:
            normal_src = p
        elif "rough" in low:
            rough_src = p
        elif "metal" in low:
            metal_src = p
        elif "color" in low or "albedo" in low or "diffuse" in low:
            color_src = p

    out_dir = os.path.join(TEX_WORK, key)
    if os.path.isdir(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir, exist_ok=True)
    cfg = {
        "color": color_src,
        "normal": normal_src,
        "rough": rough_src,
        "metal": metal_src,
        "color_dst": os.path.join(out_dir, f"{key}_basecolor.jpg"),
        "normal_dst": os.path.join(out_dir, f"{key}_normal.png"),
        "rm_dst": os.path.join(out_dir, f"{key}_rm.jpg"),
    }
    py_code = """
import json, os, sys
from PIL import Image
cfg = json.loads(sys.argv[1])
def load_r(p, mode="RGB"):
    im = Image.open(p).convert(mode)
    if im.width > 1024 or im.height > 1024:
        im = im.resize((1024, 1024), Image.Resampling.LANCZOS)
    return im
out = {}
if cfg["color"]:
    im = load_r(cfg["color"], "RGB")
    im.save(cfg["color_dst"], "JPEG", quality=88, optimize=True)
    out["basecolor"] = cfg["color_dst"]
    print(f"  tex basecolor: {im.size} ({os.path.getsize(cfg['color_dst'])/1024:.1f} KB)")
if cfg["normal"]:
    im = load_r(cfg["normal"], "RGB")
    im.save(cfg["normal_dst"], "PNG", optimize=True)
    out["normal"] = cfg["normal_dst"]
    print(f"  tex normal: {im.size} ({os.path.getsize(cfg['normal_dst'])/1024:.1f} KB)")
if cfg["rough"] or cfg["metal"]:
    ao = Image.new("L", (1024, 1024), 255)
    r = load_r(cfg["rough"], "L") if cfg["rough"] else Image.new("L", (1024, 1024), 200)
    m = load_r(cfg["metal"], "L") if cfg["metal"] else Image.new("L", (1024, 1024), 0)
    orm = Image.merge("RGB", (ao, r, m))
    orm.save(cfg["rm_dst"], "JPEG", quality=90, optimize=True)
    out["rm"] = cfg["rm_dst"]
    print(f"  tex rm (packed ORM): {orm.size} ({os.path.getsize(cfg['rm_dst'])/1024:.1f} KB)")
print("JSON:" + json.dumps(out))
"""
    res = subprocess.run(["python3", "-c", py_code, json.dumps(cfg)], check=True, capture_output=True, text=True)
    for line in res.stdout.splitlines():
        if line.startswith("JSON:"):
            return json.loads(line[5:])
        print(line)
    return {}


def _find_fbm_dir(fbx_path: str) -> str | None:
    stem = os.path.splitext(fbx_path)[0]
    if os.path.isdir(stem + ".fbm"):
        return stem + ".fbm"
    parent = os.path.dirname(fbx_path)
    for name in os.listdir(parent):
        p = os.path.join(parent, name)
        if os.path.isdir(p) and name.lower().endswith(".fbm"):
            return p
    return None


def _unpack_input(src_path: str) -> tuple[str, str, str | None]:
    """Return (kind, model_path, temp_dir_to_cleanup)."""
    low = src_path.lower()
    if low.endswith(".zip"):
        tmp = tempfile.mkdtemp(prefix="wde_zip_")
        with zipfile.ZipFile(src_path, "r") as zf:
            zf.extractall(tmp)
        for root, _, files in os.walk(tmp):
            for fn in sorted(files):
                if fn.lower().endswith((".glb", ".gltf")):
                    return "glb", os.path.join(root, fn), tmp
        for root, _, files in os.walk(tmp):
            for fn in sorted(files):
                if fn.lower().endswith(".fbx"):
                    return "fbx", os.path.join(root, fn), tmp
        shutil.rmtree(tmp, ignore_errors=True)
        raise RuntimeError(f"No .glb/.gltf/.fbx found inside {src_path}")
    if low.endswith(".fbx"):
        return "fbx", src_path, None
    return "glb", src_path, None


def _bounds(obj, Vector):
    vs = obj.data.vertices
    mn = Vector((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
    mx = Vector((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
    return mn, mx


def _renormalize(obj, height: float, Vector):
    mn, mx = _bounds(obj, Vector)
    c = (mn + mx) * 0.5
    s = height / max(0.001, mx.z - mn.z)
    for v in obj.data.vertices:
        v.co = Vector(((v.co.x - c.x) * s, (v.co.y - c.y) * s, (v.co.z - mn.z) * s))
    obj.data.update()


def _crop_faces(obj, keep_fn, bmesh):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    kill = [f for f in bm.faces if not keep_fn(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def _clean_materials_and_swap_textures(obj, tex_paths: dict, build_fresh: bool = False):
    bpy, _, _, _ = _require_blender()
    if build_fresh and tex_paths:
        mat = bpy.data.materials.new(name="OptimizedPBR")
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        if "basecolor" in tex_paths:
            img = bpy.data.images.load(tex_paths["basecolor"], check_existing=False)
            img.colorspace_settings.name = "sRGB"
            t = nt.nodes.new("ShaderNodeTexImage")
            t.image = img
            nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        if "rm" in tex_paths:
            img = bpy.data.images.load(tex_paths["rm"], check_existing=False)
            img.colorspace_settings.name = "Non-Color"
            t = nt.nodes.new("ShaderNodeTexImage")
            t.image = img
            sep = nt.nodes.new("ShaderNodeSeparateColor")
            nt.links.new(t.outputs["Color"], sep.inputs["Color"])
            nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
            nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        if "normal" in tex_paths:
            img = bpy.data.images.load(tex_paths["normal"], check_existing=False)
            img.colorspace_settings.name = "Non-Color"
            t = nt.nodes.new("ShaderNodeTexImage")
            t.image = img
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nt.links.new(t.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        return

    allowed = {"Base Color", "Metallic", "Roughness", "Normal"}
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = nmap = None
        for n in nt.nodes:
            if n.type == "BSDF_PRINCIPLED":
                bsdf = n
            elif n.type == "NORMAL_MAP":
                nmap = n
            elif n.type == "TEX_IMAGE" and n.image:
                role = _detect_tex_role(n.image.name)
                if role and role in tex_paths:
                    new_img = bpy.data.images.load(tex_paths[role], check_existing=False)
                    new_img.name = os.path.basename(tex_paths[role])
                    new_img.colorspace_settings.name = "sRGB" if role == "basecolor" else "Non-Color"
                    new_img.pack()
                    n.image = new_img
        if bsdf:
            for inp in bsdf.inputs:
                if inp.name not in allowed:
                    for lk in list(inp.links):
                        nt.links.remove(lk)
                    if inp.name in ("Transmission Weight", "Coat Weight", "Sheen Weight", "Subsurface Weight", "Emission Strength"):
                        inp.default_value = 0.0
                    elif inp.name == "Alpha":
                        inp.default_value = 1.0
        if nmap:
            nmap.inputs["Strength"].default_value = 0.75
        for n in nt.nodes:
            if n.type == "OUTPUT_MATERIAL":
                vol_inp = n.inputs.get("Volume")
                if vol_inp:
                    for lk in list(vol_inp.links):
                        nt.links.remove(lk)
    for im in list(bpy.data.images):
        if im.users == 0:
            bpy.data.images.remove(im)


def _apply_world_poses(arm_obj, bone_order, deltas, root_loc, Matrix, Vector, loc_bone="Root"):
    world_rots = {}
    for bname in bone_order:
        pb = arm_obj.pose.bones[bname]
        pb.rotation_mode = "QUATERNION"
        rest_rot = pb.bone.matrix_local.to_3x3()
        dx, dy, dz = deltas.get(bname, (0.0, 0.0, 0.0))
        d_rot = Matrix.Rotation(math.radians(dz), 3, "Z") @ Matrix.Rotation(math.radians(dy), 3, "Y") @ Matrix.Rotation(math.radians(dx), 3, "X")
        par = pb.parent
        if par is None:
            target_rot = d_rot @ rest_rot
            local_rot = rest_rot.inverted() @ target_rot
            if root_loc is not None and bname == loc_bone:
                pb.location = rest_rot.inverted() @ Vector(root_loc)
        else:
            par_rest_rot = par.bone.matrix_local.to_3x3()
            par_world_rot = world_rots[par.name]
            base_rot = par_world_rot @ par_rest_rot.inverted() @ rest_rot
            target_rot = d_rot @ base_rot
            local_rot = base_rot.inverted() @ target_rot
        world_rots[bname] = target_rot
        pb.rotation_quaternion = local_rot.to_quaternion()


def _bake_clips(arm, order, clips, loc_bone="Root"):
    bpy, _, Matrix, Vector = _require_blender()
    arm.animation_data_create()
    bpy.context.scene.render.fps = 24
    for name, n, fn in clips:
        act = bpy.data.actions.new(name)
        arm.animation_data.action = act
        frames = list(range(1, n + 1, 2))
        if frames[-1] != n:
            frames.append(n)
        for f in frames:
            d, loc = fn(f, n)
            _apply_world_poses(arm, order, d, loc, Matrix, Vector, loc_bone=loc_bone)
            for bname in order:
                pb = arm.pose.bones[bname]
                pb.keyframe_insert(data_path="rotation_quaternion", frame=f)
                if bname == loc_bone:
                    pb.keyframe_insert(data_path="location", frame=f)
        act.use_fake_user = True
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = n
        arm.animation_data.action = None
    _apply_world_poses(arm, order, {}, (0, 0, 0), Matrix, Vector, loc_bone=loc_bone)


def _create_weighted_rig(mesh_obj, rig_name, bone_defs, weight_fn):
    bpy, _, _, Vector = _require_blender()
    data = bpy.data.armatures.new(rig_name)
    arm = bpy.data.objects.new(rig_name, data)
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
    fallback_bone = bone_defs[1][0]
    for v in mesh_obj.data.vertices:
        w = weight_fn(v.co)
        tot = sum(w.values())
        if tot < 1e-4:
            w, tot = {fallback_bone: 1.0}, 1.0
        for bn, wt in w.items():
            if wt / tot > 0.001:
                vgs[bn].add([v.index], wt / tot, "REPLACE")
    return arm


# ---------------------------------------------------------------------------
# Rig Presets
# ---------------------------------------------------------------------------
def _apply_rig(mesh_obj, cfg: dict):
    rig = cfg.get("rig", "static")
    if rig == "static":
        return
    bpy, _, Matrix, Vector = _require_blender()
    mn, mx = _bounds(mesh_obj, Vector)
    H, L, y0, z0 = mx.z - mn.z, mx.y - mn.y, mn.y, mn.z
    sm = _smoothstep

    if rig == "idle_npc":
        bones = [
            ("Root", (0, 0, 0), (0, 0, 0.1 * H), None, False),
            ("Hips", (0, 0, 0.35 * H), (0, 0, 0.50 * H), "Root", False),
            ("Spine", (0, 0, 0.50 * H), (0, 0, 0.72 * H), "Hips", True),
            ("Head", (0, 0, 0.72 * H), (0, 0, H), "Spine", True),
        ]
        def wfn(p):
            sp = sm(0.42 * H, 0.58 * H, p.z - z0)
            hd = sm(0.68 * H, 0.78 * H, p.z - z0)
            return {"Hips": 1.0 - sp, "Spine": max(0.0, sp - hd), "Head": hd}
        arm = _create_weighted_rig(mesh_obj, "NpcRig", bones, wfn)
        order = ["Root", "Hips", "Spine", "Head"]
        def idle(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Spine": (math.sin(t) * 1.5, 0, math.sin(t * 0.5) * 2.0), "Head": (-math.sin(t) * 1.2, 0, math.sin(t * 0.5) * 5.0)}, (0, 0, math.sin(t) * 0.005 * H)
        _bake_clips(arm, order, [("Idle", 48, idle)])
        return

    if rig == "humanoid_rigid":
        neck = cfg.get("neck", 0.72) * H
        band = sorted(v.co.x for v in mesh_obj.data.vertices if neck + 0.05 * H < v.co.z < neck + 0.20 * H)
        cx = band[len(band) // 2] if band else 0.0
        r0, r1 = cfg.get("r0", 0.12) * H, cfg.get("r1", 0.18) * H
        bones = [
            ("Root", (cx, 0, 0), (cx, 0, 0.1 * H), None, False),
            ("Body", (cx, 0, 0.1 * H), (cx, 0, neck), "Root", True),
            ("Head", (cx, 0, neck), (cx, 0, H), "Body", True),
        ]
        def wfn(p):
            hw = sm(neck - 0.04 * H, neck + 0.05 * H, p.z) * (1.0 - sm(r0, r1, abs(p.x - cx)))
            return {"Body": 1.0 - hw, "Head": hw}
        arm = _create_weighted_rig(mesh_obj, "HumanoidRig", bones, wfn)
        order = ["Root", "Body", "Head"]
        def idle(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Body": (math.sin(t) * 1.4, 0, math.sin(t * 0.5) * 1.6), "Head": (-math.sin(t) * 1.4, math.sin(t * 0.5) * 1.5, math.sin(t * 0.5) * 3.0)}, (0, 0, math.sin(t) * 0.006 * H)
        def walk(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Body": (4.0, math.cos(t) * 4.0, math.sin(t) * 5.0), "Head": (-2.0, -math.cos(t) * 2.0, -math.sin(t) * 4.0)}, (0, 0, abs(math.sin(t)) * 0.03 * H)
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
        _bake_clips(arm, order, [("Idle", 48, idle), ("Walk", 24, walk), ("Attack", 20, attack), ("Hit", 18, hit)])
        return

    if rig == "quadruped":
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
            front_mask = 1.0 - sm(0.32, 0.46, yf)
            neck_raw = front_mask * sm(0.42, 0.54, zf)
            head_raw = neck_raw * sm(0.68, 0.79, zf)
            neck_w = neck_raw - head_raw
            tail_w = sm(0.80, 0.90, yf) * sm(0.36, 0.48, zf) * (1.0 - neck_raw)
            return {"Body": max(0.0, 1.0 - head_raw - neck_w - tail_w), "Neck": neck_w, "Head": head_raw, "Tail": tail_w}
        arm = _create_weighted_rig(mesh_obj, "QuadRig", bones, wfn)
        order = ["Root", "Body", "Neck", "Head", "Tail"]
        def idle(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Body": (math.sin(t) * 1.2, 0, math.sin(t * 0.5) * 1.4), "Neck": (math.sin(t) * 2.5, math.sin(t * 2) * 1.5, math.sin(t * 0.5) * 4.0), "Head": (math.sin(t * 3) * 2.2, math.sin(t * 2) * 3.0, math.sin(t) * 6.5), "Tail": (math.sin(t * 2) * 4.0, 0, math.sin(t * 2) * 10.0)}, (0, 0, math.sin(t) * 0.006 * H)
        def walk(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Body": (3.0 + math.sin(t * 2) * 2.2, math.cos(t) * 4.5, math.sin(t) * 4.0), "Neck": (math.sin(t * 2) * 6.0, -math.cos(t) * 3.0, -math.sin(t) * 4.0), "Head": (-math.sin(t * 2) * 5.0, math.cos(t) * 3.0, math.sin(t) * 5.0), "Tail": (math.sin(t * 2) * 8.0, 0, math.sin(t * 2) * 16.0)}, (0, 0, abs(math.sin(t)) * 0.042 * H)
        def attack(f, n):
            u = (f - 1) / (n - 1)
            if u < 0.35:
                k = sm(0, 0.35, u)
                return {"Body": (-5 * k, 0, 0), "Neck": (-18 * k, 0, 0), "Head": (-22 * k, 0, 0), "Tail": (12 * k, 0, 0)}, (0, 0.04 * H * k, 0.02 * H * k)
            if u < 0.58:
                k = sm(0.35, 0.58, u)
                return {"Body": (-5 + 18 * k, 0, 0), "Neck": (-18 + 46 * k, 0, 0), "Head": (-22 + 52 * k, 0, 0), "Tail": (12 - 22 * k, 0, 0)}, (0, 0.04 * H - 0.16 * H * k, 0)
            k = 1.0 - sm(0.58, 1.0, u)
            return {"Body": (13 * k, 0, 0), "Neck": (28 * k, 0, 0), "Head": (30 * k, 0, 0), "Tail": (-10 * k, 0, 0)}, (0, -0.12 * H * k, 0)
        def hit(f, n):
            k = math.sin((f - 1) / (n - 1) * math.pi)
            return {"Body": (-10 * k, 0, -4 * k), "Neck": (-16 * k, 0, 6 * k), "Head": (-14 * k, 0, -8 * k), "Tail": (14 * k, 0, 0)}, (0, 0.05 * H * k, 0)
        _bake_clips(arm, order, [("Idle", 48, idle), ("Walk", 24, walk), ("Attack", 20, attack), ("Hit", 18, hit)])
        return

    if rig == "raptor":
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
            hd = (1.0 - sm(0.18 * L, 0.34 * L, y)) * sm(0.50 * H, 0.62 * H, p.z - z0)
            return {"Head": hd, "Tail1": t * (1 - s2) * (1 - hd), "Tail2": t * s2 * (1 - hd), "Body": max(0.0, 1.0 - hd - t)}
        arm = _create_weighted_rig(mesh_obj, "RaptorRig", bones, wfn)
        order = ["Root", "Body", "Head", "Tail1", "Tail2"]
        def idle(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Body": (math.sin(t) * 1.5, 0, 0), "Head": (-math.sin(t) * 2.0, 0, math.sin(t * 0.5) * 6.0), "Tail1": (0, 0, math.sin(t) * 7.0), "Tail2": (0, 0, math.sin(t - 0.7) * 10.0)}, (0, 0, math.sin(t) * 0.005 * H)
        def walk(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Body": (3.0, math.cos(t) * 4.0, math.sin(t) * 3.0), "Head": (-3.0, 0, -math.sin(t) * 4.0), "Tail1": (-3.0, 0, math.sin(t) * 10.0), "Tail2": (0, 0, math.sin(t - 0.6) * 14.0)}, (0, 0, abs(math.sin(t)) * 0.04 * H)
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
        _bake_clips(arm, order, [("Idle", 48, idle), ("Walk", 24, walk), ("Attack", 20, attack), ("Hit", 18, hit)])
        return

    if rig == "tank":
        bones = [
            ("Root", (0, 0, 0), (0, 0, 0.1 * H), None, False),
            ("Body", (0, 0, 0.3 * H), (0, 0, 0.8 * H), "Root", False),
            ("Plow", (0, y0 + 0.12 * L, 0.3 * H), (0, y0, 0.2 * H), "Body", False),
        ]
        def wfn(p):
            pw = (1.0 - sm(0.12 * L, 0.22 * L, p.y - y0)) * (1.0 - sm(0.55 * H, 0.70 * H, p.z - z0))
            return {"Plow": pw, "Body": 1.0 - pw}
        arm = _create_weighted_rig(mesh_obj, "TankRig", bones, wfn)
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
        _bake_clips(arm, order, [("Idle", 36, idle), ("Walk", 24, walk), ("Attack", 24, attack), ("Hit", 18, hit)])
        return

    if rig == "tentacle_boss":
        W = max(0.001, mx.x - mn.x)
        bones = [
            ("Root", (0, 0, 0), (0, 0, 0.08 * H), None, False),
            ("Body", (0, 0, 0.20 * H), (0, 0, 0.50 * H), "Root", False),
            ("Dome", (0, 0, 0.50 * H), (0, 0, H), "Body", True),
            ("TentacleL", (0.28 * W, 0, 0.25 * H), (0.48 * W, -0.05 * L, 0.12 * H), "Body", False),
            ("TentacleR", (-0.28 * W, 0, 0.25 * H), (-0.48 * W, -0.05 * L, 0.12 * H), "Body", False),
        ]
        def wfn(p):
            zf = (p.z - z0) / max(0.001, H)
            dome = sm(0.45, 0.62, zf)
            low = 1.0 - sm(0.32, 0.48, zf)
            tl = low * sm(0.14 * W, 0.30 * W, p.x)
            tr = low * sm(0.14 * W, 0.30 * W, -p.x)
            return {"Dome": dome, "TentacleL": tl, "TentacleR": tr, "Body": max(0.0, 1.0 - dome - tl - tr)}
        arm = _create_weighted_rig(mesh_obj, "BossRig", bones, wfn)
        order = ["Root", "Body", "Dome", "TentacleL", "TentacleR"]
        def idle(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Dome": (math.sin(t) * 2.5, math.sin(t * 0.5) * 2.5, math.sin(t * 0.5) * 3.5), "TentacleL": (math.sin(t) * 6, 0, math.cos(t) * 8), "TentacleR": (-math.sin(t) * 6, 0, math.cos(t) * 8)}, (0, 0, math.sin(t) * 0.015 * H)
        def walk(f, n):
            t = (f - 1) / n * 2 * math.pi
            return {"Body": (3.0, math.cos(t) * 4.0, math.sin(t) * 4.0), "Dome": (-2.0, 0, -math.sin(t) * 4.0), "TentacleL": (math.sin(t) * 14, 0, math.cos(t) * 12), "TentacleR": (-math.sin(t) * 14, 0, -math.cos(t) * 12)}, (0, 0, abs(math.sin(t)) * 0.03 * H)
        def attack(f, n):
            u = (f - 1) / (n - 1)
            if u < 0.35:
                k = sm(0, 0.35, u)
                return {"Body": (-8 * k, 0, 0), "Dome": (-10 * k, 0, 0), "TentacleL": (-20 * k, 0, -14 * k), "TentacleR": (-20 * k, 0, 14 * k)}, (0, 0.03 * H * k, 0.04 * H * k)
            if u < 0.58:
                k = sm(0.35, 0.58, u)
                return {"Body": (-8 + 26 * k, 0, 0), "Dome": (-10 + 24 * k, 0, 0), "TentacleL": (-20 + 48 * k, 0, -14 + 28 * k), "TentacleR": (-20 + 48 * k, 0, 14 - 28 * k)}, (0, -0.14 * H * k, 0)
            k = 1.0 - sm(0.58, 1.0, u)
            return {"Body": (18 * k, 0, 0), "Dome": (14 * k, 0, 0), "TentacleL": (28 * k, 0, 14 * k), "TentacleR": (28 * k, 0, -14 * k)}, (0, -0.11 * H * k, 0)
        def hit(f, n):
            k = math.sin((f - 1) / (n - 1) * math.pi)
            return {"Body": (-12 * k, 0, 0), "Dome": (-14 * k, 0, 6 * k), "TentacleL": (12 * k, 0, 0), "TentacleR": (12 * k, 0, 0)}, (0, 0.05 * H * k, 0)
        _bake_clips(arm, order, [("Idle", 48, idle), ("Walk", 24, walk), ("Attack", 22, attack), ("Hit", 18, hit)])
        return

    if rig == "humanoid_limbed":
        verts = mesh_obj.data.vertices
        def c_in(pred, fb):
            pts = [v.co for v in verts if pred(v.co)]
            return sum(pts, Vector((0, 0, 0))) / len(pts) if pts else Vector(fb)
        s = H / 1.88
        hips_c = c_in(lambda p: 0.425 * H < p.z < 0.50 * H and abs(p.x) < 0.15 * H, (0, 0, 0.468 * H))
        spine_c = c_in(lambda p: 0.53 * H < p.z < 0.60 * H and abs(p.x) < 0.14 * H, (0, 0, 0.564 * H))
        chest_c = c_in(lambda p: 0.66 * H < p.z < 0.73 * H and abs(p.x) < 0.16 * H, (0, 0, 0.697 * H))
        neck_c = c_in(lambda p: 0.765 * H < p.z < 0.82 * H and abs(p.x) < 0.085 * H, (0, 0, 0.793 * H))
        head_c = c_in(lambda p: 0.86 * H < p.z < 0.99 * H and abs(p.x) < 0.095 * H, (0, 0, 0.925 * H))
        sh_l = c_in(lambda p: 0.68 * H < p.z < 0.765 * H and 0.138 * H < p.x < 0.207 * H, (0.165 * H, 0, 0.723 * H))
        el_l = c_in(lambda p: 0.52 * H < p.z < 0.595 * H and 0.19 * H < p.x < 0.30 * H, (0.25 * H, -0.01 * H, 0.558 * H))
        ha_l = c_in(lambda p: 0.36 * H < p.z < 0.447 * H and 0.24 * H < p.x < 0.38 * H, (0.32 * H, -0.02 * H, 0.404 * H))
        sh_r = c_in(lambda p: 0.68 * H < p.z < 0.765 * H and -0.207 * H < p.x < -0.138 * H, (-0.165 * H, 0, 0.723 * H))
        el_r = c_in(lambda p: 0.52 * H < p.z < 0.595 * H and -0.30 * H < p.x < -0.19 * H, (-0.25 * H, -0.01 * H, 0.558 * H))
        ha_r = c_in(lambda p: 0.36 * H < p.z < 0.447 * H and -0.38 * H < p.x < -0.24 * H, (-0.32 * H, -0.02 * H, 0.404 * H))
        hip_l = c_in(lambda p: 0.38 * H < p.z < 0.447 * H and 0.02 * H < p.x < 0.16 * H, (0.085 * H, 0, 0.42 * H))
        knee_l = c_in(lambda p: 0.22 * H < p.z < 0.287 * H and 0.02 * H < p.x < 0.16 * H, (0.095 * H, -0.01 * H, 0.255 * H))
        ank_l = c_in(lambda p: 0.04 * H < p.z < 0.085 * H and 0.02 * H < p.x < 0.16 * H, (0.10 * H, 0, 0.058 * H))
        hip_r = c_in(lambda p: 0.38 * H < p.z < 0.447 * H and -0.16 * H < p.x < -0.02 * H, (-0.085 * H, 0, 0.42 * H))
        knee_r = c_in(lambda p: 0.22 * H < p.z < 0.287 * H and -0.16 * H < p.x < -0.02 * H, (-0.095 * H, -0.01 * H, 0.255 * H))
        ank_r = c_in(lambda p: 0.04 * H < p.z < 0.085 * H and -0.16 * H < p.x < -0.02 * H, (-0.10 * H, 0, 0.058 * H))
        ang_l = math.degrees(math.atan2((el_l - sh_l).x, -(el_l - sh_l).z))
        ang_r = math.degrees(math.atan2(-(el_r - sh_r).x, -(el_r - sh_r).z))
        arm_in_l = max(14.0, ang_l - 8.0)
        arm_in_r = -max(14.0, ang_r - 8.0)

        arm_data = bpy.data.armatures.new("LimbedRig")
        arm = bpy.data.objects.new("LimbedRig", arm_data)
        bpy.context.collection.objects.link(arm)
        bpy.ops.object.select_all(action="DESELECT")
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="EDIT")
        eb = arm_data.edit_bones
        def add_b(name, h_pt, t_pt, par=None, conn=False):
            b = eb.new(name)
            b.head, b.tail = Vector(h_pt), Vector(t_pt)
            if par:
                b.parent = eb[par]
                b.use_connect = conn
        add_b("Hips", (0, hips_c.y, hips_c.z), (0, spine_c.y, spine_c.z))
        add_b("Spine", (0, spine_c.y, spine_c.z), (0, chest_c.y, chest_c.z), "Hips", True)
        add_b("Chest", (0, chest_c.y, chest_c.z), (0, neck_c.y, neck_c.z), "Spine", True)
        add_b("Neck", (0, neck_c.y, neck_c.z), (0, head_c.y, 0.83 * H), "Chest", True)
        add_b("Head", (0, head_c.y, 0.83 * H), (0, head_c.y, 0.99 * H), "Neck", True)
        add_b("UpperArm.L", sh_l, el_l, "Chest", False)
        add_b("Forearm.L", el_l, ha_l, "UpperArm.L", True)
        add_b("UpperArm.R", sh_r, el_r, "Chest", False)
        add_b("Forearm.R", el_r, ha_r, "UpperArm.R", True)
        add_b("Thigh.L", hip_l, knee_l, "Hips", False)
        add_b("Shin.L", knee_l, ank_l, "Thigh.L", True)
        add_b("Foot.L", ank_l, (ank_l.x, ank_l.y - 0.085 * H, 0.02 * H), "Shin.L", True)
        add_b("Thigh.R", hip_r, knee_r, "Hips", False)
        add_b("Shin.R", knee_r, ank_r, "Thigh.R", True)
        add_b("Foot.R", ank_r, (ank_r.x, ank_r.y - 0.085 * H, 0.02 * H), "Shin.R", True)
        bpy.ops.object.mode_set(mode="OBJECT")

        bpy.ops.object.select_all(action="DESELECT")
        mesh_obj.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.parent_set(type="ARMATURE_AUTO")
        # Repair any unweighted verts to nearest bone segment
        vgs = {vg.name: vg for vg in mesh_obj.vertex_groups}
        for b in arm_data.bones:
            if b.name not in vgs:
                vgs[b.name] = mesh_obj.vertex_groups.new(name=b.name)
        segs = [(b.name, b.head_local.copy(), b.tail_local.copy()) for b in arm_data.bones]
        def seg_d(p, a, b):
            ab = b - a
            dn = ab.length_squared
            if dn < 1e-10:
                return (p - a).length
            t = max(0.0, min(1.0, (p - a).dot(ab) / dn))
            return (p - (a + ab * t)).length
        for v in mesh_obj.data.vertices:
            if sum(g.weight for g in v.groups) < 1e-4:
                best = min(segs, key=lambda sg: seg_d(v.co, sg[1], sg[2]))[0]
                vgs[best].add([v.index], 1.0, "REPLACE")

        order = ["Hips", "Spine", "Chest", "Neck", "Head", "UpperArm.L", "Forearm.L", "UpperArm.R", "Forearm.R", "Thigh.L", "Shin.L", "Foot.L", "Thigh.R", "Shin.R", "Foot.R"]
        def idle(f, n):
            t = (f - 1) / n * 2 * math.pi
            br, sw = math.sin(t), math.sin(t * 0.5)
            return {"Spine": (br * 1.6, 0, sw * 1.5), "Chest": (br * 1.8, 0, sw * 1.5), "Head": (-br * 1.4, sw * 1.5, -sw * 2.5), "UpperArm.L": (-10 + br * 2, arm_in_l, 0), "Forearm.L": (-26 + br * 2, 0, 0), "UpperArm.R": (-14 + br * 2, arm_in_r, 0), "Forearm.R": (-30 + br * 2, 0, 0)}, (0, 0, br * 0.012 * s)
        def walk(f, n):
            t = (f - 1) / n * 2 * math.pi
            sn, cs = math.sin(t), math.cos(t)
            return {"Hips": (-4, cs * 2.5, sn * 5), "Spine": (-3, 0, -sn * 4), "Chest": (-2, 0, -sn * 4.5), "Head": (4, 0, sn * 3), "Thigh.L": (-sn * 28, 0, 0), "Shin.L": (max(0, sn * 32) + max(0, -cs * 14), 0, 0), "Foot.L": (-sn * 8, 0, 0), "Thigh.R": (sn * 28, 0, 0), "Shin.R": (max(0, -sn * 32) + max(0, cs * 14), 0, 0), "Foot.R": (sn * 8, 0, 0), "UpperArm.L": (sn * 22 - 8, arm_in_l, 0), "Forearm.L": (-24 - max(0, -sn * 18), 0, 0), "UpperArm.R": (-sn * 22 - 8, arm_in_r, 0), "Forearm.R": (-24 - max(0, sn * 18), 0, 0)}, (0, 0, abs(sn) * 0.045 * s)
        def attack(f, n):
            u = (f - 1) / float(n - 1)
            if u < 0.25:
                k = sm(0, 0.25, u)
                return {"Hips": (-4 * k, 0, -10 * k), "Chest": (-6 * k, 0, -18 * k), "Head": (4 * k, 0, 14 * k), "UpperArm.R": (10 * k - 14, arm_in_r, 0), "Forearm.R": (-42 * k - 30, 0, 0), "UpperArm.L": (-20 * k - 10, arm_in_l, 0), "Forearm.L": (-28 * k - 26, 0, 0)}, (0, 0.03 * s * k, -0.02 * s * k)
            if u < 0.50:
                k = sm(0.25, 0.44, u)
                return {"Hips": (-4 - 6 * k, 0, -10 + 26 * k), "Chest": (-6 - 10 * k, 0, -18 + 44 * k), "Head": (4 + 4 * k, 0, 14 - 30 * k), "UpperArm.R": (-4 - 62 * k, arm_in_r * (1 - 0.55 * k), 0), "Forearm.R": (-72 + 64 * k, 0, 0), "UpperArm.L": (-30 + 20 * k, arm_in_l, 0), "Forearm.L": (-54 + 14 * k, 0, 0)}, (0, (0.03 - 0.14 * k) * s, -0.02 * s)
            k = 1.0 - sm(0.50, 1.0, u)
            return {"Hips": (-10 * k, 0, 16 * k), "Chest": (-16 * k, 0, 26 * k), "Head": (8 * k, 0, -16 * k), "UpperArm.R": (-14 - 52 * k, arm_in_r * (1 - 0.55 * k), 0), "Forearm.R": (-30 + 22 * k, 0, 0), "UpperArm.L": (-10, arm_in_l, 0), "Forearm.L": (-26 - 14 * k, 0, 0)}, (0, -0.11 * s * k, -0.02 * s * k)
        def hit(f, n):
            k = math.sin((f - 1) / float(n - 1) * math.pi)
            return {"Hips": (6 * k, 0, -4 * k), "Spine": (10 * k, 0, 0), "Chest": (12 * k, 0, 4 * k), "Head": (12 * k, 0, -5 * k), "UpperArm.L": (-10 + 18 * k, arm_in_l, 0), "Forearm.L": (-26 - 12 * k, 0, 0), "UpperArm.R": (-14 + 18 * k, arm_in_r, 0), "Forearm.R": (-30 - 12 * k, 0, 0)}, (0, 0.07 * s * k, 0)
        _bake_clips(arm, order, [("Idle", 48, idle), ("Walk", 32, walk), ("Attack", 24, attack), ("Hit", 18, hit)], loc_bone="Hips")
        d0, r0 = idle(1, 48)
        _apply_world_poses(arm, order, d0, r0, Matrix, Vector, loc_bone="Hips")
        return

    raise ValueError(f"Unknown rig preset: {rig}")


def process_asset(key: str, cfg: dict, src_path: str, out_dir: str) -> str:
    bpy, bmesh, _, Vector = _require_blender()
    print(f"\n=== {key} <- {os.path.basename(src_path)} (rig={cfg.get('rig','static')}, h={cfg['h']}m, tris={cfg['tris']}) ===")
    kind, model_path, tmp_dir = _unpack_input(src_path)
    try:
        tex = _prepare_fbx_textures(key, _find_fbm_dir(model_path)) if kind == "fbx" else _prepare_glb_textures(key, model_path)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if kind == "fbx":
            bpy.ops.import_scene.fbx(filepath=model_path)
        else:
            bpy.ops.import_scene.gltf(filepath=model_path)

        meshes = [o for o in bpy.data.objects if o.type == "MESH"]
        if not meshes:
            raise RuntimeError(f"No meshes in {src_path}")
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
        obj.name = "AssetMesh"
        for o in list(bpy.data.objects):
            if o != obj:
                bpy.data.objects.remove(o, do_unlink=True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        if cfg.get("yaw_deg"):
            obj.rotation_euler.z = math.radians(cfg["yaw_deg"])
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        if cfg.get("align_longest_x"):
            mn, mx = _bounds(obj, Vector)
            if (mx.y - mn.y) > (mx.x - mn.x):
                obj.rotation_euler.z = math.pi * 0.5
                bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

        # Optional coordinate crops for multi-prop packs (before decimation!)
        if "voronoi" in cfg:
            vc = cfg["voronoi"]
            _renormalize(obj, 1.0, Vector)
            mn, mx = _bounds(obj, Vector)
            x0, x1 = mn.x, mx.x
            scale_xy = x1 - x0
            cx, cy = (x0 + x1) * 0.5, (mn.y + mx.y) * 0.5
            tx, ty = vc["target"]
            ex, ey = vc["exclude"]
            x_max = vc.get("x_max_frac", 1.0)
            _crop_faces(
                obj,
                lambda p: ((p.x - x0) / max(0.001, scale_xy) < x_max)
                and (((p.x - cx) / scale_xy - tx) ** 2 + ((p.y - cy) / scale_xy - ty) ** 2)
                < (((p.x - cx) / scale_xy - ex) ** 2 + ((p.y - cy) / scale_xy - ey) ** 2),
                bmesh,
            )
            print(f"  voronoi crop kept {len(obj.data.polygons):,} polys")
        elif "crop_x" in cfg:
            mn, mx = _bounds(obj, Vector)
            x0, x1 = mn.x, mx.x
            lo = x0 + (x1 - x0) * cfg["crop_x"][0]
            hi = x0 + (x1 - x0) * cfg["crop_x"][1]
            _crop_faces(obj, lambda p: lo <= p.x <= hi, bmesh)
            print(f"  crop_x kept {len(obj.data.polygons):,} polys")
        elif "crop_xy" in cfg:
            mn, mx = _bounds(obj, Vector)
            x0, x1, y0, y1 = mn.x, mx.x, mn.y, mx.y
            xa, xb, ya, yb = cfg["crop_xy"]
            _crop_faces(
                obj,
                lambda p: (x0 + (x1 - x0) * xa <= p.x <= x0 + (x1 - x0) * xb)
                and (y0 + (y1 - y0) * ya <= p.y <= y0 + (y1 - y0) * yb),
                bmesh,
            )
            print(f"  crop_xy kept {len(obj.data.polygons):,} polys")

        _renormalize(obj, float(cfg["h"]), Vector)

        # Weld split UV-island boundary vertices BEFORE decimating (critical for Tripo 1K GLBs!)
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bnd_before = sum(1 for e in bm.edges if e.is_boundary)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
        bnd_after = sum(1 for e in bm.edges if e.is_boundary)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
        if bnd_before > 0:
            print(f"  weld: boundary edges {bnd_before:,} -> {bnd_after:,}")

        # Decimate & clean shading
        cur_tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
        target_tris = int(cfg["tris"])
        if cur_tris > target_tris:
            mod = obj.modifiers.new("Decimate", "DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = max(0.001, min(1.0, target_tris / float(cur_tris)))
            mod.use_collapse_triangulate = False
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)

        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
        obj.data.update()
        final_tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
        print(f"  mesh: {cur_tris:,} -> {final_tris:,} tris ({len(obj.data.vertices):,} verts)")

        _clean_materials_and_swap_textures(obj, tex, build_fresh=(kind == "fbx"))
        _apply_rig(obj, cfg)

        os.makedirs(out_dir, exist_ok=True)
        out_path = os.path.join(out_dir, f"{key}.glb")
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            export_apply=False,
            export_texcoords=True,
            export_normals=True,
            export_materials="EXPORT",
            export_image_format="AUTO",
            export_skins=True,
            export_animations=True,
            export_nla_strips=True,
            export_force_sampling=True,
            export_yup=True,
        )
        print(f"  EXPORTED {out_path} ({os.path.getsize(out_path)/1e6:.2f} MB)")
        return out_path
    finally:
        if tmp_dir and os.path.isdir(tmp_dir):
            shutil.rmtree(tmp_dir, ignore_errors=True)


def cmd_qa_render(out_png: str, out_dir: str, keys: list[str]) -> int:
    bpy, _, _, Vector = _require_blender()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    x = 0.0
    for key in keys:
        path = os.path.join(out_dir, f"{key}.glb")
        if not os.path.isfile(path):
            print(f"  SKIP missing {path}")
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == "MESH"]
        pts = [m.matrix_world @ Vector(c) for m in meshes for c in m.bound_box]
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        max_dim = max(0.001, mx.x - mn.x, mx.y - mn.y, mx.z - mn.z)
        s = 1.8 / max_dim
        for r in [o for o in new if o.parent is None]:
            r.scale = r.scale * s
            r.location = Vector((x - (mn.x + mx.x) * 0.5 * s, -(mn.y + mx.y) * 0.5 * s, -mn.z * s))
        x += 2.6
    bpy.ops.object.light_add(type="SUN", location=(0, -6, 8))
    bpy.context.object.data.energy = 3.2
    bpy.context.object.rotation_euler = (0.75, 0, 0.4)
    bpy.ops.object.light_add(type="SUN", location=(0, 6, 4))
    bpy.context.object.data.energy = 1.4
    bpy.context.object.rotation_euler = (-0.8, 0, -0.4)
    bpy.context.scene.world = bpy.data.worlds.new("w")
    bpy.context.scene.world.color = (0.42, 0.42, 0.46)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    bpy.context.collection.objects.link(cam)
    cx = max(0.0, (x - 2.6) * 0.5)
    dist = max(7.0, len(keys) * 2.95)
    cam.location = (cx + 1.4, -dist, 2.5)
    cam.rotation_euler = (Vector((cx, 0, 0.8)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 36
    bpy.context.scene.camera = cam
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 8
    sc.render.resolution_x = min(2400, max(960, len(keys) * 420))
    sc.render.resolution_y = 540
    sc.render.filepath = os.path.abspath(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"QA_RENDER SAVED: {os.path.abspath(out_png)}")
    return 0


def build_alias_map(manifest: dict) -> dict[str, str]:
    aliases: dict[str, str] = {}
    for key, cfg in manifest["assets"].items():
        aliases[normalize_stem(key)] = key
        if cfg.get("src"):
            aliases[normalize_stem(cfg["src"])] = key
        for a in cfg.get("aliases", []):
            aliases[normalize_stem(a)] = key
    return aliases


def main(argv: list[str]) -> int:
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    ap = argparse.ArgumentParser(description="Unified World Dungeon 3D asset optimizer & verifier")
    ap.add_argument("--manifest", default=DEFAULT_MANIFEST, help="Path to assets_manifest.json")
    ap.add_argument("--out-dir", default=None, help="Output GLB directory (default: public/models)")
    ap.add_argument("--src-dir", default=None, help="Source directory for --only")
    ap.add_argument("--list", action="store_true", help="List all manifest keys and disk status")
    ap.add_argument("--verify", nargs="*", default=None, help="Verify GLB headers (optional key filter)")
    ap.add_argument("--only", nargs="+", default=None, help="Optimize specific manifest keys")
    ap.add_argument("--auto-dir", default=None, help="Auto-match and optimize files in directory by key/alias")
    ap.add_argument("--qa-render", nargs="+", default=None, help="<out.png> <key1> [key2 ...] EEVEE QA sheet")
    args = ap.parse_args(argv)

    manifest = load_manifest(args.manifest)
    out_dir = resolve_out_dir(manifest, args.out_dir)

    if args.list:
        return cmd_list(manifest, out_dir)
    if args.verify is not None:
        return cmd_verify(manifest, out_dir, args.verify)
    if args.qa_render:
        if len(args.qa_render) < 2:
            print("Usage: --qa-render <out.png> <key1> [key2 ...]", file=sys.stderr)
            return 2
        return cmd_qa_render(args.qa_render[0], out_dir, args.qa_render[1:])

    aliases = build_alias_map(manifest)
    jobs: list[tuple[str, str]] = []

    if args.auto_dir:
        src_dir = os.path.abspath(args.auto_dir)
        for fn in sorted(os.listdir(src_dir)):
            if not fn.lower().endswith(MODEL_EXTS):
                continue
            key = aliases.get(normalize_stem(fn))
            if key:
                jobs.append((key, os.path.join(src_dir, fn)))
            else:
                print(f"  [SKIP] Unmatched file: {fn}")
    elif args.only:
        if not args.src_dir:
            print("--only requires --src-dir <dir>", file=sys.stderr)
            return 2
        src_dir = os.path.abspath(args.src_dir)
        for key in args.only:
            if key not in manifest["assets"]:
                print(f"Unknown manifest key: {key}", file=sys.stderr)
                return 2
            cfg = manifest["assets"][key]
            candidates = [cfg.get("src", "")] + [f"{key}{ext}" for ext in MODEL_EXTS] + [f"{a}{ext}" for a in cfg.get("aliases", []) for ext in MODEL_EXTS]
            hit = next((os.path.join(src_dir, c) for c in candidates if c and os.path.isfile(os.path.join(src_dir, c))), None)
            if not hit:
                print(f"Source file not found in {src_dir} for key '{key}'", file=sys.stderr)
                return 2
            jobs.append((key, hit))
    else:
        ap.print_help()
        return 0

    if not jobs:
        print("No matching source files to process.")
        return 0

    done_keys = []
    for key, src_path in jobs:
        process_asset(key, manifest["assets"][key], src_path, out_dir)
        done_keys.append(key)
    print("\n--- Post-export verification ---")
    return cmd_verify(manifest, out_dir, done_keys)


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
