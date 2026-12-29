"""Pure-Python MakeHuman CC0-1.0 anatomical base mesh loader, morph target applier,
22-bone game skeleton collapser, and weight-preserving clothing shell extractor.

All coordinates converted from MakeHuman (X, Y-up, +Z forward) to Blender (X, -Z forward, Y -> Z-up)
scaled to target_height meters with feet flush at Z = 0.
"""
from __future__ import annotations

import json
import os
from typing import Callable
import bpy
import bmesh
from mathutils import Vector

import common as c

BASE_DIR = os.path.join(c.REPO_ROOT, "assets_src", "cc0_bases")

# Map 139 MakeHuman bones -> clean 22-bone game skeleton
def map_mh_bone(mh_name: str) -> str:
    n = mh_name
    if n in ("root", "pelvis01"):
        return "Pelvis"
    if n in ("spine05", "spine04"):
        return "Pelvis"
    if n == "spine03":
        return "Spine"
    if n in ("spine02", "spine01", "breast.L", "breast.R"):
        return "Chest"
    if n in ("neck01", "neck02", "neck03"):
        return "Neck"
    if n == "head" or n.startswith(("jaw", "levator", "orbicularis", "temporalis", "oculi", "risorius", "tongue", "eye.", "special")):
        return "Head"
    for side in ("L", "R"):
        if n == f"clavicle.{side}":
            return f"Shoulder_{side}"
        if n in (f"upperarm01.{side}", f"upperarm02.{side}"):
            return f"UpperArm_{side}"
        if n in (f"lowerarm01.{side}", f"lowerarm02.{side}"):
            return f"Forearm_{side}"
        if n == f"wrist.{side}" or n.startswith(f"finger") and n.endswith(f".{side}") or n.startswith(f"metacarpal") and n.endswith(f".{side}"):
            return f"Hand_{side}"
        if n in (f"upperleg01.{side}", f"upperleg02.{side}"):
            return f"Thigh_{side}"
        if n in (f"lowerleg01.{side}", f"lowerleg02.{side}"):
            return f"Shin_{side}"
        if n in (f"foot.{side}",) or (n.startswith("toe") and n.endswith(f".{side}")):
            return f"Foot_{side}"
    return "Spine"


def load_mh_character(
    name: str,
    target_height: float,
    morphs: list[tuple[str, float]],
    skin_mat: bpy.types.Material,
    deform_fn: Callable[[list[list[float]]], None] | None = None,
    face_filter: Callable[[Vector, str], bool] | None = None,
    decimate_ratio: float = 0.62,
) -> tuple[bpy.types.Object, bpy.types.Object, dict[str, Vector]]:
    """Load MakeHuman CC0 base.obj + morphs + weights.

    Returns (armature_obj, body_mesh_obj, joint_centers_dict).
    """
    obj_path = os.path.join(BASE_DIR, "base.obj")
    verts: list[list[float]] = []
    uvs: list[tuple[float, float]] = []
    body_faces: list[tuple[list[int], list[int]]] = []
    group_verts: dict[str, set[int]] = {}
    cur_group = ""

    with open(obj_path, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if line.startswith("v "):
                p = line.split()
                verts.append([float(p[1]), float(p[2]), float(p[3])])
            elif line.startswith("vt "):
                p = line.split()
                uvs.append((float(p[1]), float(p[2])))
            elif line.startswith("g "):
                cur_group = line.split()[1]
                group_verts.setdefault(cur_group, set())
            elif line.startswith("f "):
                toks = line.split()[1:]
                vis, vtis = [], []
                for tk in toks:
                    sp = tk.split("/")
                    vi = int(sp[0]) - 1
                    vti = int(sp[1]) - 1 if len(sp) > 1 and sp[1] else -1
                    vis.append(vi)
                    vtis.append(vti)
                    if cur_group:
                        group_verts[cur_group].add(vi)
                if cur_group == "body":
                    body_faces.append((vis, vtis))

    # Apply MakeHuman .target morphs on original 0-based vertex indices
    for fname, weight in morphs:
        tpath = os.path.join(BASE_DIR, fname)
        if not os.path.exists(tpath) or abs(weight) < 1e-4:
            continue
        with open(tpath, "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                s = line.strip()
                if not s or s.startswith("#"):
                    continue
                p = s.split()
                if len(p) >= 4:
                    vid = int(p[0])
                    if 0 <= vid < len(verts):
                        verts[vid][0] += float(p[1]) * weight
                        verts[vid][1] += float(p[2]) * weight
                        verts[vid][2] += float(p[3]) * weight

    if deform_fn is not None:
        deform_fn(verts)

    # Measure body vertices ONLY for exact height grounding
    body_vids = sorted(group_verts.get("body", set()))
    mh_ys = [verts[i][1] for i in body_vids]
    min_y, max_y = min(mh_ys), max(mh_ys)
    scale = target_height / max(1e-4, max_y - min_y)

    # Convert MH (x, y-up, +z-fwd) -> Blender (x, -z-fwd, y-up) grounded at Z=0
    bl_verts = [Vector((v[0] * scale, -v[2] * scale, (v[1] - min_y) * scale)) for v in verts]

    # Compute joint centroids in Blender coords
    joints: dict[str, Vector] = {}
    for gname, vids in group_verts.items():
        if gname.startswith("joint-") and vids:
            acc = Vector((0.0, 0.0, 0.0))
            for vi in vids:
                acc += bl_verts[vi]
            joints[gname] = acc / len(vids)

    def jpt(jname: str, fallback: tuple[float, float, float]) -> tuple[float, float, float]:
        p = joints.get(jname)
        return (p.x, p.y, p.z) if p is not None else fallback

    pelvis = jpt("joint-pelvis", (0, 0, target_height * 0.50))
    sp4 = jpt("joint-spine-4", (0, 0, target_height * 0.57))
    sp3 = jpt("joint-spine-3", (0, 0, target_height * 0.65))
    sp2 = jpt("joint-spine-2", (0, 0, target_height * 0.74))
    sp1 = jpt("joint-spine-1", (0, 0, target_height * 0.81))
    neck_h = sp1
    head_h = jpt("joint-head", (0, 0, target_height * 0.87))
    head_t = (head_h[0], head_h[1], target_height * 1.00)

    bone_defs: list[tuple[str, tuple[float, float, float], tuple[float, float, float], str | None]] = [
        ("Root", (0, 0, 0), (0, 0, 0.12), None),
        ("Pelvis", pelvis, sp4, "Root"),
        ("Spine", sp4, sp3, "Pelvis"),
        ("Chest", sp3, sp1, "Spine"),
        ("Neck", neck_h, head_h, "Chest"),
        ("Head", head_h, head_t, "Neck"),
    ]
    for side, sl in (("L", "l"), ("R", "r")):
        sgn = 1.0 if side == "L" else -1.0
        clav = jpt(f"joint-{sl}-clavicle", (sgn * 0.06, 0, target_height * 0.80))
        uarm = jpt(f"joint-{sl}-shoulder", (sgn * 0.18, 0, target_height * 0.78))
        elbow = jpt(f"joint-{sl}-elbow", (sgn * 0.34, 0, target_height * 0.66))
        wrist = jpt(f"joint-{sl}-hand", (sgn * 0.48, 0, target_height * 0.54))
        hand_end = jpt(f"joint-{sl}-hand-2", (sgn * 0.56, 0, target_height * 0.49))
        hip = jpt(f"joint-{sl}-upper-leg", (sgn * 0.09, 0, target_height * 0.49))
        knee = jpt(f"joint-{sl}-knee", (sgn * 0.11, 0, target_height * 0.27))
        ankle = jpt(f"joint-{sl}-ankle", (sgn * 0.12, 0.02, target_height * 0.05))
        toe = jpt(f"joint-{sl}-toe-2-1", (sgn * 0.12, -0.14, 0.02))
        bone_defs.extend([
            (f"Shoulder_{side}", clav, uarm, "Chest"),
            (f"UpperArm_{side}", uarm, elbow, f"Shoulder_{side}"),
            (f"Forearm_{side}", elbow, wrist, f"UpperArm_{side}"),
            (f"Hand_{side}", wrist, hand_end, f"Forearm_{side}"),
            (f"Thigh_{side}", hip, knee, "Pelvis"),
            (f"Shin_{side}", knee, ankle, f"Thigh_{side}"),
            (f"Foot_{side}", ankle, toe, f"Shin_{side}"),
        ])

    arm_obj = c.build_armature(f"{name}_Rig", bone_defs)

    # Build clean body mesh preserving exact UVs & compact vertex remap
    old_to_new: dict[int, int] = {}
    new_verts: list[tuple[float, float, float]] = []
    new_faces: list[list[int]] = []
    new_uvs: list[list[tuple[float, float]]] = []

    for vis, vtis in body_faces:
        if face_filter is not None:
            center = sum((bl_verts[i] for i in vis), Vector((0, 0, 0))) / len(vis)
            if not face_filter(center, "body"):
                continue
        f_idx = []
        f_uv = []
        for vi, vti in zip(vis, vtis):
            if vi not in old_to_new:
                old_to_new[vi] = len(new_verts)
                v = bl_verts[vi]
                new_verts.append((v.x, v.y, v.z))
            f_idx.append(old_to_new[vi])
            f_uv.append(uvs[vti] if 0 <= vti < len(uvs) else (0.0, 0.0))
        new_faces.append(f_idx)
        new_uvs.append(f_uv)

    mesh = bpy.data.meshes.new(f"{name}_Body")
    mesh.from_pydata(new_verts, [], new_faces)
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly, f_uv in zip(mesh.polygons, new_uvs):
        for li, uv in zip(poly.loop_indices, f_uv):
            uv_layer.data[li].uv = uv
    mesh.update()

    body_obj = bpy.data.objects.new(f"{name}_Body", mesh)
    bpy.context.collection.objects.link(body_obj)
    c.smooth_obj(body_obj)
    c.assign_mat(body_obj, skin_mat)

    # Collapse MakeHuman 139 smooth weights -> 22 game bones!
    with open(os.path.join(BASE_DIR, "default_weights.mhw"), "r", encoding="utf-8") as f:
        wdata = json.load(f)["weights"]

    collapsed: dict[int, dict[str, float]] = {}
    for mh_bone, pairs in wdata.items():
        gb = map_mh_bone(mh_bone)
        for old_vid, wt in pairs:
            new_vid = old_to_new.get(old_vid)
            if new_vid is not None and wt > 1e-4:
                d = collapsed.setdefault(new_vid, {})
                d[gb] = d.get(gb, 0.0) + wt

    vgs = {b.name: body_obj.vertex_groups.new(name=b.name) for b in arm_obj.data.bones if b.name != "Root"}
    for nvid, wmap in collapsed.items():
        top = sorted(wmap.items(), key=lambda x: -x[1])[:4]
        tot = sum(w for _, w in top)
        if tot > 1e-5:
            for bname, w in top:
                vgs[bname].add([nvid], w / tot, "REPLACE")

    # Fallback weight for any unweighted vertex (e.g. if face_filter kept an edge)
    pelvis_vg = vgs["Pelvis"]
    for v in mesh.vertices:
        if v.index not in collapsed:
            pelvis_vg.add([v.index], 1.0, "REPLACE")

    # Optional UV/weight-preserving decimate before parenting
    if decimate_ratio < 0.99:
        c.select_only([body_obj])
        dec = body_obj.modifiers.new(name="Decimate", type="DECIMATE")
        dec.ratio = decimate_ratio
        bpy.ops.object.modifier_apply(modifier=dec.name)
        c.smooth_obj(body_obj)

    body_obj.parent = arm_obj
    amod = body_obj.modifiers.new(name="Armature", type="ARMATURE")
    amod.object = arm_obj
    amod.use_vertex_groups = True

    return arm_obj, body_obj, joints


def extract_clothing_shell(
    body_obj: bpy.types.Object,
    arm_obj: bpy.types.Object,
    name: str,
    face_predicate: Callable[[Vector, Vector], bool],
    mat: bpy.types.Material,
    offset: float = 0.015,
    thickness: float = 0.010,
    flare_fn: Callable[[Vector], Vector] | None = None,
    uv_mode: str = "smart",
) -> bpy.types.Object:
    """Duplicate matching anatomical quads from body_obj, preserving smooth skeletal weights exactly!"""
    c.ensure_object_mode()
    # Copy body mesh data cleanly (with weights intact!)
    dup = body_obj.copy()
    dup.data = body_obj.data.copy()
    dup.name = name
    dup.modifiers.clear()
    bpy.context.collection.objects.link(dup)

    c.select_only([dup])
    bm = bmesh.new()
    bm.from_mesh(dup.data)
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    to_del = [f for f in bm.faces if not face_predicate(f.calc_center_median(), f.normal)]
    bmesh.ops.delete(bm, geom=to_del, context="FACES")

    # Clean orphan vertices
    orphan_verts = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=orphan_verts, context="VERTS")
    bm.normal_update()

    # Smooth outward push along vertex normal (+ optional flare, e.g. baggy boxers!)
    for v in bm.verts:
        n = v.normal.normalized() if v.normal.length > 1e-5 else Vector((0, 0, 0))
        p = v.co + n * offset
        if flare_fn is not None:
            p = flare_fn(p)
        v.co = p

    bm.to_mesh(dup.data)
    bm.free()

    # Solidify cleanly WITHOUT use_even_offset (even_offset shoots acute decimated corners to infinity!)
    if thickness > 0:
        c.select_only([dup])
        sol = dup.modifiers.new(name="Solidify", type="SOLIDIFY")
        sol.thickness = thickness
        sol.offset = 1.0
        sol.use_even_offset = False
        sol.use_rim = True
        bpy.ops.object.modifier_apply(modifier=sol.name)

    c.smooth_obj(dup)
    c.assign_mat(dup, mat)
    if uv_mode == "cyl":
        c.uv_cylindrical_z(dup, u_scale=1.0, v_scale=0.52)
    elif uv_mode == "smart":
        c.uv_smart(dup)

    dup.parent = arm_obj
    amod = dup.modifiers.new(name="Armature", type="ARMATURE")
    amod.object = arm_obj
    amod.use_vertex_groups = True
    return dup
