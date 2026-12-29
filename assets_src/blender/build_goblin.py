"""Build bespoke rigged Goblin Scrapper (Floor 1 enemy) -> public/models/goblin.glb

Matches the Floor 1 mockup:
  - Hunched wiry green-skinned goblin with oversized scowling head
  - Long horizontal pointed ears, hooked nose, glowing yellow eyes, toothy grin
  - Tattered brown leather loincloth, belt, and shoulder strap
  - Curved notched iron scimitar in right hand
  - Round planked oak buckler shield with iron rim & boss on left forearm
  - Baked Actions: Idle, Walk, Attack, Hit
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_skin = c.make_mat_tex("Goblin_Skin", "goblin_skin.png", roughness=0.68)
    m_leather = c.make_mat_tex("Goblin_Leather", "carl_leather.png", roughness=0.80)
    m_iron = c.make_mat_solid("Goblin_Iron", (0.44, 0.48, 0.54, 1.0), roughness=0.34, metallic=0.86)
    m_shield = c.make_mat_tex("Goblin_Shield", "goblin_shield.png", roughness=0.78)
    m_eye = c.make_mat_solid("Goblin_Eye", (0.98, 0.84, 0.14, 1.0), roughness=0.14, emission=(0.75, 0.56, 0.06, 1.0), emission_strength=0.45)
    m_pupil = c.make_mat_solid("Goblin_Pupil", (0.04, 0.04, 0.04, 1.0), roughness=0.10)
    m_tooth = c.make_mat_solid("Goblin_Tooth", (0.92, 0.89, 0.72, 1.0), roughness=0.45)

    arm = c.build_armature(
        "Goblin_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Spine", (0, 0.02, 0.46), (0, -0.06, 0.80), "Root"),
            ("Head", (0, -0.08, 0.80), (0, -0.14, 1.20), "Spine"),
            ("ArmL", (0.20, -0.02, 0.74), (0.30, -0.20, 0.56), "Spine"),
            ("ArmR", (-0.20, -0.02, 0.74), (-0.30, -0.22, 0.58), "Spine"),
            ("LegL", (0.12, 0.02, 0.46), (0.15, -0.02, 0.04), "Root"),
            ("LegR", (-0.12, 0.02, 0.46), (-0.15, 0.02, 0.04), "Root"),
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

    # --- HUNCHED WIRY TORSO + LOINCLOTH ---
    torso = c.make_tube(
        "Goblin_Torso",
        [(0, 0.04, 0.44), (0, 0.0, 0.62), (0, -0.06, 0.80)],
        [0.145, 0.170, 0.150],
        m_skin,
        sides=18,
        flatten_x=1.12,
        flatten_y=0.86,
    )
    add(torso, "Spine")

    loin = c.make_tube("Loincloth", [(0, 0.03, 0.34), (0, 0.02, 0.46), (0, 0.02, 0.52)], [0.165, 0.158, 0.152], m_leather, sides=18, flatten_x=1.12, flatten_y=0.90)
    add(loin, "Spine", uv="cyl")
    strap = c.make_box("Shoulder_Strap", (0, -0.02, 0.66), (0.048, 0.25, 0.36), m_leather, rot=(math.radians(-16), math.radians(38), 0), bevel=0.008)
    add(strap, "Spine")

    # --- OVERSIZED SCOWLING GOBLIN HEAD ---
    head = c.make_sphere("Head", (0, -0.10, 0.96), (0.165, 0.175, 0.160), m_skin, 22, 16)
    add(head, "Head")
    brow_ridge = c.make_box("Brow_Ridge", (0, -0.245, 1.005), (0.21, 0.065, 0.048), m_skin, rot=(math.radians(12), 0, 0), bevel=0.016)
    add(brow_ridge, "Head")
    jaw = c.make_sphere("Jaw", (0, -0.175, 0.865), (0.118, 0.105, 0.068), m_skin, 16, 12)
    add(jaw, "Head")
    # Hooked goblin nose
    nose = c.make_tube("Nose", [(0, -0.24, 0.955), (0, -0.32, 0.935), (0, -0.355, 0.90)], [0.042, 0.030, 0.016], m_skin, sides=12)
    add(nose, "Head")

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        # Long horizontal pointed ears!
        ear = c.make_tube(
            f"Ear_{side}",
            [(sgn * 0.14, -0.08, 0.985), (sgn * 0.26, -0.04, 1.005), (sgn * 0.40, 0.03, 1.035)],
            [0.056, 0.038, 0.010],
            m_skin,
            sides=12,
            flatten_x=0.65,
            flatten_y=1.18,
        )
        add(ear, "Head")
        eye = c.make_sphere(f"Eye_{side}", (sgn * 0.066, -0.252, 0.972), (0.034, 0.020, 0.028), m_eye, 12, 10)
        add(eye, "Head", uv="none")
        pupil = c.make_sphere(f"Pupil_{side}", (sgn * 0.066, -0.268, 0.972), (0.010, 0.008, 0.018), m_pupil, 8, 6)
        add(pupil, "Head", uv="none")
        fang = c.make_cyl(f"Fang_{side}", (sgn * 0.052, -0.258, 0.878), 0.014, 0.002, 0.044, m_tooth, verts=6)
        add(fang, "Head", uv="none")

    # --- WIRY LEGS & CLAWED FEET (flush on Z=0!) ---
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        leg = c.make_tube(f"Leg_{side}", [(sgn * 0.11, 0.02, 0.42), (sgn * 0.14, -0.04, 0.24), (sgn * 0.15, 0.03, 0.05)], [0.066, 0.054, 0.040], m_skin, sides=14)
        add(leg, f"Leg{side}")
        foot = c.make_box(f"Foot_{side}", (sgn * 0.15, -0.045, 0.030), (0.088, 0.165, 0.060), m_skin, rot=(0, 0, math.radians(-10 * sgn)), bevel=0.020)
        add(foot, f"Leg{side}")

    # --- LEFT ARM + ROUND OAK BUCKLER SHIELD ---
    arm_l = c.make_tube("Arm_L", [(0.17, -0.03, 0.74), (0.28, -0.11, 0.62), (0.27, -0.26, 0.56)], [0.054, 0.046, 0.038], m_skin, sides=14)
    add(arm_l, "ArmL")
    hand_l = c.make_sphere("Hand_L", (0.27, -0.28, 0.56), (0.044, 0.044, 0.040), m_skin, 12, 10)
    add(hand_l, "ArmL")

    shield = c.make_cyl("Buckler_Wood", (0.34, -0.29, 0.58), 0.245, 0.245, 0.042, m_shield, verts=22, rot=(math.radians(8), math.radians(78), math.radians(-18)))
    add(shield, "ArmL", uv="smart")
    sh_rim = c.make_torus("Buckler_Rim", (0.34, -0.29, 0.58), 0.245, 0.024, m_iron, rot=(math.radians(8), math.radians(78), math.radians(-18)), major_seg=24, minor_seg=8)
    add(sh_rim, "ArmL", uv="none")
    sh_boss = c.make_sphere("Buckler_Boss", (0.375, -0.30, 0.58), (0.065, 0.065, 0.065), m_iron, 14, 10)
    add(sh_boss, "ArmL", uv="none")

    # --- RIGHT ARM + CURVED NOTCHED IRON SCIMITAR ---
    arm_r = c.make_tube("Arm_R", [(-0.17, -0.03, 0.74), (-0.28, -0.12, 0.64), (-0.28, -0.28, 0.60)], [0.054, 0.046, 0.038], m_skin, sides=14)
    add(arm_r, "ArmR")
    hand_r = c.make_sphere("Hand_R", (-0.28, -0.30, 0.60), (0.044, 0.044, 0.040), m_skin, 12, 10)
    add(hand_r, "ArmR")

    hilt = c.make_cyl("Scimitar_Hilt", (-0.28, -0.31, 0.60), 0.020, 0.020, 0.20, m_leather, verts=10, rot=(math.radians(64), 0, math.radians(10)))
    add(hilt, "ArmR", uv="none")
    guard = c.make_box("Scimitar_Guard", (-0.29, -0.37, 0.64), (0.12, 0.028, 0.028), m_iron, rot=(math.radians(64), 0, math.radians(10)), bevel=0.005)
    add(guard, "ArmR", uv="none")
    blade = c.make_tube(
        "Scimitar_Blade",
        [(-0.29, -0.38, 0.64), (-0.32, -0.52, 0.72), (-0.34, -0.68, 0.84), (-0.31, -0.78, 0.96)],
        [0.038, 0.048, 0.056, 0.008],
        m_iron,
        sides=8,
        flatten_x=0.35,
        flatten_y=1.18,
    )
    add(blade, "ArmR", uv="none")

    # --- ANIMATIONS ---
    c.add_action_euler(
        arm,
        "Idle",
        24,
        {
            "Spine": [(0, (4, 0, -4)), (12, (8, 0, 4)), (24, (4, 0, -4))],
            "Head": [(0, (-2, 0, 5)), (12, (4, 0, -5)), (24, (-2, 0, 5))],
            "ArmR": [(0, (0, 0, 0)), (12, (-12, 0, 0)), (24, (0, 0, 0))],
        },
    )
    c.add_action_euler(
        arm,
        "Walk",
        20,
        {
            "LegL": [(0, (-30, 0, 0)), (10, (30, 0, 0)), (20, (-30, 0, 0))],
            "LegR": [(0, (30, 0, 0)), (10, (-30, 0, 0)), (20, (30, 0, 0))],
            "Spine": [(0, (12, 0, -6)), (10, (12, 0, 6)), (20, (12, 0, -6))],
            "ArmR": [(0, (16, 0, 0)), (10, (-18, 0, 0)), (20, (16, 0, 0))],
        },
    )
    c.add_action_euler(
        arm,
        "Attack",
        16,
        {
            "ArmR": [(0, (0, 0, 0)), (6, (-68, 0, -24)), (11, (48, 0, 18)), (16, (0, 0, 0))],
            "Spine": [(0, (0, 0, 0)), (6, (-10, 0, -14)), (11, (16, 0, 18)), (16, (0, 0, 0))],
        },
    )
    c.add_action_euler(
        arm,
        "Hit",
        12,
        {"Spine": [(0, (0, 0, 0)), (4, (-20, 0, -10)), (12, (0, 0, 0))]},
    )

    c.ground_and_export_glb("goblin.glb", arm, objs)


if __name__ == "__main__":
    build()
