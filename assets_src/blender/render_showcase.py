"""Render Cycles studio preview images of all 7 bespoke Floor 1 GLBs for visual inspection."""
from __future__ import annotations

import math
import os
import bpy
from mathutils import Vector

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MODELS_DIR = os.path.join(REPO_ROOT, "public", "models")
OUT_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/19963b6e-32f9-47d8-85f8-36a1fde32f7e"


def reset_studio() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.45

    # Warm dark dungeon background world
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.04, 0.042, 0.052, 1.0)
    bg.inputs["Strength"].default_value = 0.9

    # Stone studio floor
    bpy.ops.mesh.primitive_plane_add(size=30.0, location=(0, 0, 0))
    fl = bpy.context.active_object
    mat = bpy.data.materials.new("StoneFloor")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.14, 0.135, 0.125, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.85
    fl.data.materials.append(mat)

    # Warm torchlit key + cool cyan rim + soft fill
    def add_area(name, loc, target, energy, color, size):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.size = size
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        direction = Vector(target) - Vector(loc)
        lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    add_area("Key", (4.5, -6.0, 5.2), (0, 0, 0.9), 460, (1.0, 0.86, 0.68), 3.2)
    add_area("Fill", (-5.5, -4.5, 3.2), (0, 0, 0.9), 190, (0.72, 0.84, 1.0), 4.0)
    add_area("Rim", (-2.0, 6.0, 4.5), (0, 0, 1.0), 300, (0.55, 0.82, 1.0), 3.0)


def import_glb(filename: str, loc: tuple[float, float, float], rot_z_deg: float = 0.0) -> bpy.types.Object:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS_DIR, filename))
    new_objs = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new_objs if o.parent is None]
    holder = bpy.data.objects.new(f"Holder_{filename}", None)
    bpy.context.collection.objects.link(holder)
    holder.location = loc
    holder.rotation_euler = (0, 0, math.radians(rot_z_deg))
    for r in roots:
        r.parent = holder
    # Pose armature to Idle action frame 6 so renders show real live combat/idle stances!
    for o in new_objs:
        if o.type == "ARMATURE" and o.animation_data:
            idle_act = next((a for a in bpy.data.actions if "Idle" in a.name and any(t.name == "Idle" for t in o.animation_data.nla_tracks)), None)
            if o.animation_data.nla_tracks:
                for tr in o.animation_data.nla_tracks:
                    tr.mute = ("Idle" not in tr.name)
            elif idle_act:
                o.animation_data.action = idle_act
    bpy.context.scene.frame_set(6)
    return holder


def set_camera(loc: tuple[float, float, float], target: tuple[float, float, float], lens: float = 42.0) -> None:
    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    co = bpy.data.objects.new("Cam", cd)
    bpy.context.collection.objects.link(co)
    co.location = loc
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co


def render_shot(name: str, res_x: int, res_y: int) -> None:
    scene = bpy.context.scene
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    out_path = os.path.join(OUT_DIR, name)
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED {out_path}")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)

    # 1. Full Floor 1 Lineup Shot
    reset_studio()
    import_glb("mongo.glb", (-3.1, 0.2, 0), rot_z_deg=-28)
    import_glb("donut.glb", (-2.0, -0.55, 0), rot_z_deg=-15)
    import_glb("carl.glb", (-1.15, 0.0, 0), rot_z_deg=-12)
    import_glb("mordecai.glb", (0.15, 0.35, 0), rot_z_deg=6)
    import_glb("goblin.glb", (1.25, -0.35, 0), rot_z_deg=24)
    import_glb("gobdozer_boss.glb", (3.05, 0.35, 0), rot_z_deg=34)
    import_glb("prop_barrel.glb", (1.95, 0.95, 0), rot_z_deg=0)
    set_camera((0.1, -8.8, 3.85), (0.05, 0.05, 0.95), lens=38)
    render_shot("floor1_asset_lineup.png", 1440, 810)

    # 2. Heroes Close-Up (Carl, Donut, Mongo, Mordecai)
    reset_studio()
    import_glb("mongo.glb", (-1.95, 0.25, 0), rot_z_deg=-32)
    import_glb("donut.glb", (-0.85, -0.45, 0), rot_z_deg=-12)
    import_glb("carl.glb", (0.05, 0.0, 0), rot_z_deg=-10)
    import_glb("mordecai.glb", (1.2, 0.15, 0), rot_z_deg=20)
    set_camera((-0.3, -5.2, 2.05), (-0.25, 0.0, 0.86), lens=44)
    render_shot("floor1_heroes_closeup.png", 1280, 720)

    # 3. Enemies & Boss Close-Up (Goblin, Gob-Dozer, TNT Barrel)
    reset_studio()
    import_glb("goblin.glb", (-1.45, -0.45, 0), rot_z_deg=-22)
    import_glb("gobdozer_boss.glb", (0.55, 0.2, 0), rot_z_deg=28)
    import_glb("prop_barrel.glb", (2.25, -0.55, 0), rot_z_deg=-15)
    set_camera((0.15, -5.8, 2.45), (0.25, 0.0, 0.95), lens=42)
    render_shot("floor1_enemies_closeup.png", 1280, 720)


if __name__ == "__main__":
    main()
