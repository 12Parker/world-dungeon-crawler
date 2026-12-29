"""Build bespoke rigged Gob-Dozer Boss (steampunk brass & iron Goblin Killdozer) -> public/models/gobdozer_boss.glb

Matches the Floor 1 mockup:
  - Heavy armored left & right crawler tank tread pods with cogged sprocket wheels & bogie rollers
  - Massive horizontal riveted brass boiler drum mounted on steel chassis
  - Glowing molten orange slatted furnace firebox grille on the front face!
  - Twin smokestacks, brass steam dome, side exhaust pipes
  - Heavy angled curved steel bulldozer plow blade with 5 forged iron ramming spikes
  - Baked Actions: Idle, Walk, Attack
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_brass = c.make_mat_tex("Gobdozer_Brass", "gobdozer_brass.png", roughness=0.36, metallic=0.82)
    m_steel = c.make_mat_tex("Gobdozer_Steel", "gobdozer_steel.png", roughness=0.44, metallic=0.78)
    m_dark_iron = c.make_mat_solid("Gobdozer_DarkIron", (0.14, 0.15, 0.17, 1.0), roughness=0.58, metallic=0.74)
    m_tread = c.make_mat_solid("Gobdozer_Tread", (0.10, 0.10, 0.11, 1.0), roughness=0.84, metallic=0.25)
    m_fire = c.make_mat_tex("Gobdozer_Fire", "gobdozer_firebox.png", roughness=0.2, emissive=True, emission_strength=3.4)
    m_copper = c.make_mat_solid("Gobdozer_Copper", (0.72, 0.36, 0.18, 1.0), roughness=0.34, metallic=0.85)

    arm = c.build_armature(
        "Gobdozer_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.2), None),
            ("Chassis", (0, 0, 0.50), (0, -0.2, 0.70), "Root"),
            ("Boiler", (0, 0.05, 1.25), (0, -0.5, 1.35), "Chassis"),
            ("Plow", (0, -0.95, 0.52), (0, -1.35, 0.52), "Chassis"),
            ("StackL", (0.36, 0.65, 1.72), (0.36, 0.65, 2.38), "Boiler"),
            ("StackR", (-0.36, 0.65, 1.72), (-0.36, 0.65, 2.38), "Boiler"),
        ],
    )

    objs = []

    def add(obj, bone: str, uv: str = "smart"):
        if uv == "smart":
            c.uv_smart(obj)
        elif uv == "cyl":
            c.uv_cylindrical_z(obj)
        c.skin_part_to_bone(obj, arm, bone)
        objs.append(obj)

    # --- ARMORED CHASSIS & CRAWLER TRACK PODS (flush on Z=0!) ---
    chassis = c.make_box("Chassis_Main", (0, 0.12, 0.58), (1.32, 1.98, 0.52), m_dark_iron, bevel=0.04)
    add(chassis, "Chassis")

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        tx = sgn * 0.88
        # Outer armored track frame
        track_hull = c.make_box(f"TrackHull_{side}", (tx, 0.12, 0.42), (0.44, 2.15, 0.62), m_steel, bevel=0.08)
        add(track_hull, "Chassis")
        # Heavy rubber/steel tread band wrapping top/bottom/front/back
        tread_belt = c.make_box(f"TreadBelt_{side}", (tx, 0.12, 0.36), (0.48, 2.32, 0.72), m_tread, bevel=0.22)
        add(tread_belt, "Chassis", uv="none")
        # Individual raised tread cleat bars along top & front arc
        for ci in range(8):
            cy = -0.82 + ci * 0.27
            cleat_t = c.make_box(f"CleatT_{side}_{ci}", (tx, cy, 0.73), (0.50, 0.08, 0.05), m_dark_iron, bevel=0.008)
            add(cleat_t, "Chassis", uv="none")
            cleat_b = c.make_box(f"CleatB_{side}_{ci}", (tx, cy, 0.025), (0.50, 0.08, 0.05), m_dark_iron, bevel=0.008)
            add(cleat_b, "Chassis", uv="none")
        # Front/rear sprocket wheels & 3 lower bogie rollers
        for wi, (wy, wz, wr) in enumerate(((-0.82, 0.38, 0.30), (1.06, 0.38, 0.30), (-0.32, 0.24, 0.18), (0.12, 0.24, 0.18), (0.56, 0.24, 0.18))):
            wh = c.make_cyl(f"Wheel_{side}_{wi}", (tx + sgn * 0.22, wy, wz), wr, wr, 0.14, m_brass if wi < 2 else m_steel, verts=16, rot=(0, math.pi / 2, 0))
            add(wh, "Chassis", uv="none")
            hub = c.make_cyl(f"Hub_{side}_{wi}", (tx + sgn * 0.28, wy, wz), wr * 0.38, wr * 0.38, 0.08, m_dark_iron, verts=10, rot=(0, math.pi / 2, 0))
            add(hub, "Chassis", uv="none")

    # --- MASSIVE HORIZONTAL RIVETED BRASS BOILER DRUM ---
    boiler = c.make_cyl("Boiler_Drum", (0, 0.08, 1.32), 0.72, 0.72, 1.88, m_brass, verts=28, rot=(math.pi / 2, 0, 0), bevel=0.04)
    add(boiler, "Boiler")
    # Decorative bolted iron bands around boiler
    for by in (-0.72, -0.18, 0.38, 0.88):
        band = c.make_torus(f"BoilerBand_{by:.2f}", (0, by, 1.32), 0.725, 0.042, m_dark_iron, rot=(math.pi / 2, 0, 0), major_seg=28, minor_seg=10)
        add(band, "Boiler", uv="none")

    # --- FRONT GLOWING ORANGE SLATTED FIREBOX GRILLE ---
    fire_ring = c.make_torus("Firebox_Rim", (0, -0.88, 1.32), 0.56, 0.068, m_steel, rot=(math.pi / 2, 0, 0), major_seg=26, minor_seg=10)
    add(fire_ring, "Boiler", uv="none")
    fire_core = c.make_cyl("Firebox_Glow", (0, -0.86, 1.32), 0.52, 0.52, 0.08, m_fire, verts=24, rot=(math.pi / 2, 0, 0))
    add(fire_core, "Boiler", uv="smart")
    # Vertical iron furnace grate bars across glowing core
    for gx in (-0.34, -0.17, 0.0, 0.17, 0.34):
        bar_h = 0.92 if abs(gx) < 0.25 else 0.74
        bar = c.make_box(f"GrateBar_{gx:.2f}", (gx, -0.92, 1.32), (0.046, 0.055, bar_h), m_dark_iron, bevel=0.008)
        add(bar, "Boiler", uv="none")

    # Rear cab armor plate + brass steam dome + copper exhaust pipes
    cab = c.make_box("Cab_Rear", (0, 0.86, 1.48), (1.36, 0.42, 0.96), m_steel, bevel=0.04)
    add(cab, "Boiler")
    dome = c.make_sphere("Steam_Dome", (0, -0.22, 2.02), (0.28, 0.28, 0.24), m_brass, 18, 12)
    add(dome, "Boiler")
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        pipe = c.make_tube(
            f"ExhaustPipe_{side}",
            [(sgn * 0.72, -0.45, 1.34), (sgn * 0.92, -0.15, 1.34), (sgn * 0.92, 0.55, 1.30), (sgn * 0.65, 0.76, 1.15)],
            [0.095, 0.095, 0.095, 0.085],
            m_copper,
            sides=14,
        )
        add(pipe, "Boiler", uv="none")

    # --- TWIN SMOKESTACKS ---
    for side, sgn, bname in (("L", 1.0, "StackL"), ("R", -1.0, "StackR")):
        stack = c.make_cyl(f"SmokeStack_{side}", (sgn * 0.36, 0.64, 2.04), 0.125, 0.105, 0.68, m_dark_iron, verts=16)
        add(stack, bname, uv="none")
        flare = c.make_cyl(f"StackCap_{side}", (sgn * 0.36, 0.64, 2.38), 0.105, 0.165, 0.12, m_brass, verts=16)
        add(flare, bname, uv="none")

    # --- HEAVY CURVED STEEL BULLDOZER PLOW BLADE + 5 SPIKES ---
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        arm_p = c.make_box(f"PlowArm_{side}", (sgn * 0.62, -1.02, 0.42), (0.16, 0.72, 0.18), m_dark_iron, rot=(math.radians(8), 0, 0), bevel=0.015)
        add(arm_p, "Plow", uv="none")
    # Curved multi-panel plow blade
    plow_mid = c.make_box("Plow_Blade_Mid", (0, -1.36, 0.48), (2.46, 0.16, 0.78), m_steel, rot=(math.radians(22), 0, 0), bevel=0.03)
    add(plow_mid, "Plow")
    plow_top = c.make_box("Plow_Lip_Top", (0, -1.24, 0.86), (2.48, 0.14, 0.24), m_brass, rot=(math.radians(-18), 0, 0), bevel=0.02)
    add(plow_top, "Plow")
    plow_bot = c.make_box("Plow_Lip_Bot", (0, -1.52, 0.14), (2.48, 0.20, 0.14), m_dark_iron, bevel=0.015)
    add(plow_bot, "Plow", uv="none")
    # 5 heavy forged iron ramming spikes across lower blade!
    for si in range(-2, 3):
        sx = si * 0.48
        sp = c.make_cyl(f"PlowSpike_{si}", (sx, -1.72, 0.14), 0.11, 0.015, 0.42, m_steel, verts=8, rot=(math.radians(90), 0, 0))
        add(sp, "Plow")

    # --- ANIMATIONS ---
    c.add_action_euler(
        arm,
        "Idle",
        24,
        {
            "Boiler": [(0, (0, 0, 0)), (6, (1.2, 0, 0.6)), (12, (0, 0, -0.6)), (18, (-1.0, 0, 0.5)), (24, (0, 0, 0))],
            "StackL": [(0, (0, 0, 0)), (12, (-3, 2, 0)), (24, (0, 0, 0))],
            "StackR": [(0, (0, 0, 0)), (12, (3, -2, 0)), (24, (0, 0, 0))],
        },
        bone_locs={"Boiler": [(0, (0, 0, 0)), (6, (0, 0, 0.02)), (12, (0, 0, 0)), (18, (0, 0, 0.02)), (24, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm,
        "Walk",
        16,
        {
            "Chassis": [(0, (1.5, 0, 0)), (8, (-1.5, 0, 0)), (16, (1.5, 0, 0))],
            "Boiler": [(0, (2, 0, -1)), (8, (-2, 0, 1)), (16, (2, 0, -1))],
            "Plow": [(0, (-3, 0, 0)), (8, (3, 0, 0)), (16, (-3, 0, 0))],
        },
    )
    c.add_action_euler(
        arm,
        "Attack",
        16,
        {
            "Plow": [(0, (0, 0, 0)), (6, (-14, 0, 0)), (11, (10, 0, 0)), (16, (0, 0, 0))],
            "Chassis": [(0, (0, 0, 0)), (6, (-4, 0, 0)), (11, (6, 0, 0)), (16, (0, 0, 0))],
        },
        bone_locs={"Plow": [(0, (0, 0, 0)), (10, (0, -0.22, -0.05)), (16, (0, 0, 0))]},
    )

    c.ground_and_export_glb("gobdozer_boss.glb", arm, objs)


if __name__ == "__main__":
    build()
