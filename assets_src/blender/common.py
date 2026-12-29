"""Shared Blender 4.0 utilities for building, texturing, rigging, animating, and exporting GLBs.

Coordinate convention:
  - Build facing -Y forward in Blender, feet resting flush on Z = 0.
  - Exporting with export_yup=True maps Blender -Y -> glTF/Three.js +Z forward, Z -> Y up.
  - Only use Blender 4.0 Principled BSDF sockets: Base Color, Metallic, Roughness, Emission Color, Emission Strength.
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
    scene = bpy.context.scene
    scene.render.fps = 24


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
    roughness: float = 0.72,
    metallic: float = 0.0,
    emissive: bool = False,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex_path = os.path.join(TEX_DIR, tex_filename)
    img = bpy.data.images.load(tex_path, check_existing=True)
    img.pack()
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    node.location = (-360, 260)
    nt.links.new(node.outputs["Color"], bsdf.inputs["Base Color"])
    if emissive and emission_strength > 0:
        nt.links.new(node.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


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


def uv_smart(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    select_only([obj])
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02, correct_aspect=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def uv_cylindrical_z(obj: bpy.types.Object, u_scale: float = 1.0, v_scale: float = 1.0) -> None:
    """Assign clean cylindrical UVs around the object's local Z axis (great for boxers, barrels)."""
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
            ang = math.atan2(v.x, -v.y)  # front (-Y) at angle 0
            u = ((ang + math.pi) / math.tau) * u_scale
            angles.append(u)
        # Fix seam wrap across polygon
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
    """Create a smooth organic lofted tube following 3D control points with per-station radius."""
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
        # Parallel transport frame to prevent twisting
        axis = prev_t.cross(tangent)
        if axis.length > 1e-6:
            angle = prev_t.angle(tangent)
            rot_m = Matrix.Rotation(angle, 3, axis.normalized())
            right = (rot_m @ right).normalized()
            up = tangent.cross(right).normalized()
        prev_t = tangent

        r = radii[i]
        ring_verts = []
        for s in range(sides):
            a = (s / sides) * math.tau
            offset = right * (math.cos(a) * r * flatten_x) + up * (math.sin(a) * r * flatten_y)
            ring_verts.append(bm.verts.new(p + offset))
        rings.append(ring_verts)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if cap_start:
        c0 = bm.verts.new(pts[0])
        r0 = rings[0]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[sn], r0[s], c0))
    if cap_end:
        c1 = bm.verts.new(pts[-1])
        r1 = rings[-1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r1[s], r1[sn], c1))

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
        location=loc,
        rotation=rot,
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=major_seg,
        minor_segments=minor_seg,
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
    """Create an Armature from (bone_name, head, tail, parent_name) tuples."""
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
    """Assign 100% weight of all vertices of obj to bone_name and bind Armature modifier."""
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


def add_action_euler(
    arm_obj: bpy.types.Object,
    action_name: str,
    frame_end: int,
    bone_keys: dict[str, list[tuple[int, tuple[float, float, float]]]],
    bone_locs: dict[str, list[tuple[int, tuple[float, float, float]]]] | None = None,
) -> bpy.types.Action:
    """Create a named Action with XYZ Euler rotation & optional location keyframes and push to NLA."""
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

    # Set linear/smooth bezier interpolation & push to NLA strip so glTF exports EVERY named action
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(action_name, 0, act)
    strip.action_frame_start = 0
    strip.action_frame_end = frame_end
    arm_obj.animation_data.action = None
    return act


def ground_and_export_glb(filename: str, arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> None:
    """Export armature + skinned meshes to public/models/<filename> with animations and embedded textures."""
    ensure_object_mode()
    os.makedirs(OUT_MODELS_DIR, exist_ok=True)
    out_path = os.path.join(OUT_MODELS_DIR, filename)

    # Reset pose before export so rest pose matches bounding box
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
        export_image_format="AUTO",
        export_def_bones=False,
    )
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"EXPORTED {out_path} ({size_kb:.1f} KB)")
