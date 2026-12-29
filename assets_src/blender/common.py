"""Shared Blender 4.0 utilities for building, PBR texturing (albedo + normal + roughness),
vertex-AO darkening, Voxel-Remesh fusing, rigging, animating, and exporting GLBs.

Coordinate convention:
  - Build facing -Y forward in Blender, feet resting flush on Z = 0.
  - Exporting with export_yup=True maps Blender -Y -> glTF/Three.js +Z forward, Z -> Y up.
  - Blender 4.0 Principled BSDF sockets only: Base Color, Metallic, Roughness, Emission Color, Emission Strength, Normal.
"""
from __future__ import annotations

import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
TEX_DIR = os.path.join(REPO_ROOT, "assets_src", "textures")
OUT_MODELS_DIR = os.path.join(REPO_ROOT, "public", "models")


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24


def ensure_object_mode() -> None:
    if bpy.context.active_object and bpy.context.active_object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")


def select_only(objs: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]


def make_mat_solid(
    name: str,
    color: tuple[float, float, float, float],
    roughness: float = 0.65,
    metallic: float = 0.0,
    emission: tuple[float, float, float, float] | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_mat_tex(
    name: str,
    tex_filename: str,
    roughness: float = 0.65,
    metallic: float = 0.0,
    normal_strength: float = 0.9,
    emissive: bool = False,
    emission_strength: float = 0.0,
    use_vertex_ao: bool = False,
) -> bpy.types.Material:
    """Create a full PBR material wiring albedo + optional normal map + optional roughness map (+ optional vertex AO)."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    # Albedo
    tex_path = os.path.join(TEX_DIR, tex_filename)
    img = bpy.data.images.load(tex_path, check_existing=True)
    img.pack()
    alb = nt.nodes.new("ShaderNodeTexImage")
    alb.image = img
    alb.location = (-560, 320)

    if use_vertex_ao:
        vc = nt.nodes.new("ShaderNodeVertexColor")
        vc.layer_name = "AO"
        vc.location = (-560, 60)
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 0.72
        mix.location = (-260, 260)
        nt.links.new(alb.outputs["Color"], mix.inputs[6])  # A
        nt.links.new(vc.outputs["Color"], mix.inputs[7])   # B
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    else:
        nt.links.new(alb.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive and emission_strength > 0:
        nt.links.new(alb.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    stem = os.path.splitext(tex_filename)[0]
    norm_path = os.path.join(TEX_DIR, f"{stem}_normal.png")
    if os.path.exists(norm_path) and normal_strength > 0:
        nimg = bpy.data.images.load(norm_path, check_existing=True)
        nimg.colorspace_settings.name = "Non-Color"
        nimg.pack()
        ntex = nt.nodes.new("ShaderNodeTexImage")
        ntex.image = nimg
        ntex.location = (-560, -240)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nmap.location = (-260, -240)
        nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    rough_path = os.path.join(TEX_DIR, f"{stem}_roughness.png")
    if os.path.exists(rough_path):
        rimg = bpy.data.images.load(rough_path, check_existing=True)
        rimg.colorspace_settings.name = "Non-Color"
        rimg.pack()
        rtex = nt.nodes.new("ShaderNodeTexImage")
        rtex.image = rimg
        rtex.location = (-560, -520)
        nt.links.new(rtex.outputs["Color"], bsdf.inputs["Roughness"])

    return mat


def bake_vertex_ao(mesh_obj: bpy.types.Object, distance: float = 0.28, floor_val: float = 0.56) -> None:
    """Fast local hemisphere BVH Ambient Occlusion baked directly into BYTE_COLOR attribute 'AO'."""
    if mesh_obj.type != "MESH" or len(mesh_obj.data.polygons) == 0:
        return
    from mathutils.bvhtree import BVHTree

    mesh = mesh_obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    bvh = BVHTree.FromBMesh(bm, epsilon=1e-4)

    # 12 golden-spiral hemisphere sample directions
    dirs = []
    n_samples = 12
    phi = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(n_samples):
        z = 0.12 + 0.85 * (i + 0.5) / n_samples
        r = math.sqrt(max(0.0, 1.0 - z * z))
        theta = phi * i
        dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)).normalized())

    ao_vals = [1.0] * len(bm.verts)
    for v in bm.verts:
        n = v.normal
        if n.length < 1e-5:
            continue
        up = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
        t = n.cross(up).normalized()
        b = n.cross(t).normalized()
        origin = v.co + n * 0.004
        occ = 0.0
        for d in dirs:
            wd = t * d.x + b * d.y + n * d.z
            hit_loc, _hn, _hi, hit_dist = bvh.ray_cast(origin, wd, distance)
            if hit_loc is not None and hit_dist is not None:
                occ += 1.0 - (hit_dist / distance)
        ao_vals[v.index] = max(floor_val, 1.0 - (occ / n_samples) * 0.82)

    bm.free()

    if "AO" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["AO"])
    col_attr = mesh.color_attributes.new(name="AO", type="BYTE_COLOR", domain="CORNER")
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            v = ao_vals[vi]
            col_attr.data[li].color = (v, v, v, 1.0)


def smooth_obj(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def apply_subsurf(obj: bpy.types.Object, levels: int = 1) -> None:
    select_only([obj])
    mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.ops.object.modifier_apply(modifier=mod.name)
    smooth_obj(obj)


def apply_bevel(obj: bpy.types.Object, width: float = 0.02, segments: int = 2) -> None:
    select_only([obj])
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    bpy.ops.object.modifier_apply(modifier=mod.name)
    smooth_obj(obj)


def voxel_fuse(
    objs: list[bpy.types.Object],
    name: str,
    mat: bpy.types.Material,
    voxel_size: float = 0.014,
    smooth_iters: int = 5,
    target_faces: int = 7500,
) -> bpy.types.Object:
    """Fuse multiple organic parts into ONE seamless watertight mesh via Voxel Remesh + Smooth + Decimate."""
    select_only(objs)
    bpy.ops.object.join()
    fused = bpy.context.active_object
    fused.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    rem = fused.modifiers.new(name="Voxel", type="REMESH")
    rem.mode = "VOXEL"
    rem.voxel_size = voxel_size
    rem.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=rem.name)

    sm = fused.modifiers.new(name="Smooth", type="SMOOTH")
    sm.factor = 0.55
    sm.iterations = smooth_iters
    bpy.ops.object.modifier_apply(modifier=sm.name)

    cur_faces = len(fused.data.polygons)
    if cur_faces > target_faces:
        dec = fused.modifiers.new(name="Decimate", type="DECIMATE")
        dec.ratio = max(0.08, target_faces / cur_faces)
        bpy.ops.object.modifier_apply(modifier=dec.name)

    smooth_obj(fused)
    assign_mat(fused, mat)
    uv_smart(fused)
    return fused


def uv_smart(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    select_only([obj])
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.015, correct_aspect=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def uv_cylindrical_z(obj: bpy.types.Object, u_scale: float = 1.0, v_scale: float = 1.0) -> None:
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    zs = [v.co.z for v in mesh.vertices]
    z_min, z_max = min(zs), max(zs)
    dz = max(1e-5, z_max - z_min)
    for poly in mesh.polygons:
        angles = []
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            ang = math.atan2(v.x, -v.y)
            u = ((ang + math.pi) / math.tau) * u_scale
            angles.append(u)
        u_span = max(angles) - min(angles)
        for idx, li in enumerate(poly.loop_indices):
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            u = angles[idx]
            if u_span > 0.5 * u_scale and u < 0.5 * u_scale:
                u += u_scale
            vv = ((v.z - z_min) / dz) * v_scale
            uv_layer[li].uv = (u, vv)


def assign_mat(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def make_sphere(
    name: str,
    loc: tuple[float, float, float],
    scale: tuple[float, float, float],
    mat: bpy.types.Material,
    segments: int = 20,
    rings: int = 14,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    select_only([obj])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    smooth_obj(obj)
    assign_mat(obj, mat)
    return obj


def make_tube(
    name: str,
    points: list[tuple[float, float, float]],
    radii: list[float],
    mat: bpy.types.Material,
    sides: int = 14,
    cap_start: bool = True,
    cap_end: bool = True,
    flatten_x: float = 1.0,
    flatten_y: float = 1.0,
) -> bpy.types.Object:
    assert len(points) == len(radii) and len(points) >= 2
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    pts = [Vector(p) for p in points]

    prev_up = Vector((0, 0, 1))
    prev_t = (pts[1] - pts[0]).normalized()
    if abs(prev_t.dot(prev_up)) > 0.94:
        prev_up = Vector((0, 1, 0))
    right = prev_t.cross(prev_up).normalized()
    up = right.cross(prev_t).normalized()

    for i, p in enumerate(pts):
        if i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[i + 1] - pts[i - 1]).normalized()
        axis = prev_t.cross(tangent)
        if axis.length > 1e-6:
            angle = prev_t.angle(tangent)
            rot_m = Matrix.Rotation(angle, 3, axis.normalized())
            right = (rot_m @ right).normalized()
            up = tangent.cross(right).normalized()
        prev_t = tangent
        r = radii[i]
        rings.append([bm.verts.new(p + right * (math.cos(s / sides * math.tau) * r * flatten_x) + up * (math.sin(s / sides * math.tau) * r * flatten_y)) for s in range(sides)])

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    if cap_start:
        c0 = bm.verts.new(pts[0])
        for s in range(sides):
            bm.faces.new((rings[0][(s + 1) % sides], rings[0][s], c0))
    if cap_end:
        c1 = bm.verts.new(pts[-1])
        for s in range(sides):
            bm.faces.new((rings[-1][s], rings[-1][(s + 1) % sides], c1))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    smooth_obj(obj)
    assign_mat(obj, mat)
    return obj


def make_box(
    name: str,
    loc: tuple[float, float, float],
    size: tuple[float, float, float],
    mat: bpy.types.Material,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.015,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    select_only([obj])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        apply_bevel(obj, width=bevel, segments=2)
    assign_mat(obj, mat)
    return obj


def make_cyl(
    name: str,
    loc: tuple[float, float, float],
    r1: float,
    r2: float,
    depth: float,
    mat: bpy.types.Material,
    verts: int = 20,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    bevel: float = 0.0,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if bevel > 0:
        apply_bevel(obj, width=bevel, segments=2)
    else:
        smooth_obj(obj)
    assign_mat(obj, mat)
    return obj


def make_torus(
    name: str,
    loc: tuple[float, float, float],
    major_r: float,
    minor_r: float,
    mat: bpy.types.Material,
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    major_seg: int = 28,
    minor_seg: int = 12,
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_torus_add(
        location=loc, rotation=rot, major_radius=major_r, minor_radius=minor_r,
        major_segments=major_seg, minor_segments=minor_seg,
    )
    obj = bpy.context.active_object
    obj.name = name
    smooth_obj(obj)
    assign_mat(obj, mat)
    return obj


def build_armature(
    name: str,
    bone_defs: list[tuple[str, tuple[float, float, float], tuple[float, float, float], str | None]],
) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new(name)
    arm_obj = bpy.data.objects.new(name, arm_data)
    bpy.context.collection.objects.link(arm_obj)
    select_only([arm_obj])
    bpy.ops.object.mode_set(mode="EDIT")
    created: dict[str, bpy.types.EditBone] = {}
    for bname, head, tail, parent in bone_defs:
        eb = arm_data.edit_bones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if parent and parent in created:
            eb.parent = created[parent]
            eb.use_connect = False
        created[bname] = eb
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def skin_part_to_bone(obj: bpy.types.Object, arm_obj: bpy.types.Object, bone_name: str) -> None:
    select_only([obj])
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
    all_idx = [v.index for v in obj.data.vertices]
    if all_idx:
        vg.add(all_idx, 1.0, "REPLACE")
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    mod.use_vertex_groups = True


def skin_by_distance(obj: bpy.types.Object, arm_obj: bpy.types.Object, k: int = 3, sharpness: float = 4.0) -> None:
    """Smooth distance-based vertex skinning across bone segments (ideal for voxel-fused creatures like Mongo & Donut!)."""
    select_only([obj])
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    segs: list[tuple[str, Vector, Vector]] = []
    for b in arm_obj.data.bones:
        if b.name == "Root":
            continue
        segs.append((b.name, b.head_local.copy(), b.tail_local.copy()))

    vgs = {name: (obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)) for name, _, _ in segs}

    def pt_seg_dist(p: Vector, a: Vector, b: Vector) -> float:
        ab = b - a
        l2 = ab.length_squared
        if l2 < 1e-8:
            return (p - a).length
        t = max(0.0, min(1.0, (p - a).dot(ab) / l2))
        return (p - (a + ab * t)).length

    for v in obj.data.vertices:
        dists = sorted(((pt_seg_dist(v.co, a, b), name) for name, a, b in segs), key=lambda x: x[0])[:k]
        raw = [(1.0 / max(0.015, d) ** sharpness, name) for d, name in dists]
        tot = sum(w for w, _ in raw)
        for w, name in raw:
            nw = w / tot
            if nw > 0.01:
                vgs[name].add([v.index], nw, "REPLACE")

    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    mod.use_vertex_groups = True


def add_action_euler(
    arm_obj: bpy.types.Object,
    action_name: str,
    frame_end: int,
    bone_keys: dict[str, list[tuple[int, tuple[float, float, float]]]],
    bone_locs: dict[str, list[tuple[int, tuple[float, float, float]]]] | None = None,
) -> bpy.types.Action:
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    act = bpy.data.actions.new(name=action_name)
    act.use_fake_user = True
    arm_obj.animation_data.action = act

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)

    for bname, kfs in bone_keys.items():
        pb = arm_obj.pose.bones.get(bname)
        if not pb:
            continue
        pb.rotation_mode = "XYZ"
        for frame, deg_xyz in kfs:
            pb.rotation_euler = Euler(
                (math.radians(deg_xyz[0]), math.radians(deg_xyz[1]), math.radians(deg_xyz[2])),
                "XYZ",
            )
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)

    if bone_locs:
        for bname, kfs in bone_locs.items():
            pb = arm_obj.pose.bones.get(bname)
            if not pb:
                continue
            for frame, xyz in kfs:
                pb.location = Vector(xyz)
                pb.keyframe_insert(data_path="location", frame=frame)

    track = arm_obj.animation_data.nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(action_name, 0, act)
    strip.action_frame_start = 0
    strip.action_frame_end = frame_end
    arm_obj.animation_data.action = None
    return act


def ground_and_export_glb(filename: str, arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object], image_format: str = "JPEG") -> None:
    ensure_object_mode()
    os.makedirs(OUT_MODELS_DIR, exist_ok=True)
    out_path = os.path.join(OUT_MODELS_DIR, filename)

    if arm_obj.type == "ARMATURE":
        for pb in arm_obj.pose.bones:
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.location = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    objs = [arm_obj] + mesh_objs
    select_only(objs)

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_nla_strips=True,
        export_force_sampling=True,
        export_image_format=image_format,
        export_def_bones=False,
    )
    print(f"EXPORTED {out_path} ({os.path.getsize(out_path) / 1024.0:.1f} KB)")
