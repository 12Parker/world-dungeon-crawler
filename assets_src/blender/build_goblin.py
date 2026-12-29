"""Build mischievous CARTOON Goblin Scrapper (Torchlight/WoW charm, arms-down combat rest pose!)
-> public/models/goblin.glb

NO MakeHuman uncanny human-goblin! Clean emerald-lime cartoon proportions with big pointed ears,
chunky glowing yellow eyes, silver-iron scimitar, and planked oak buckler shield.
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_skin = c.make_mat_tex("Goblin_Skin", "goblin_skin.png", roughness=0.58, normal_strength=0.0, use_vertex_ao=False)
    m_leather = c.make_mat_tex("Goblin_Leather", "carl_leather.png", roughness=0.72, normal_strength=0.35, use_vertex_ao=False)
    m_iron = c.make_mat_tex("Goblin_Iron", "steel_gauntlet.png", roughness=0.28, metallic=0.88, normal_strength=0.45)
    m_shield = c.make_mat_tex("Goblin_Shield", "goblin_shield.png", roughness=0.68, normal_strength=0.60, use_vertex_ao=False)
    m_eye = c.make_mat_solid("Goblin_Eye", (1.0, 0.88, 0.16, 1.0), roughness=0.08, emission=(0.82, 0.62, 0.06, 1.0), emission_strength=0.55)
    m_pupil = c.make_mat_solid("Goblin_Pupil", (0.04, 0.04, 0.05, 1.0), roughness=0.06)
    m_glint = c.make_mat_solid("Goblin_Glint", (1.0, 1.0, 1.0, 1.0), roughness=0.04, emission=(1.0, 1.0, 1.0, 1.0), emission_strength=1.4)
    m_tooth = c.make_mat_solid("Goblin_Tooth", (0.98, 0.94, 0.80, 1.0), roughness=0.36)

    # Arms built directly in combat guard at rest — ZERO sideways A-pose!
    arm = c.build_armature(
        "Goblin_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Spine", (0, 0.02, 0.44), (0, -0.05, 0.78), "Root"),
            ("Head", (0, -0.07, 0.78), (0, -0.12, 1.22), "Spine"),
            ("ArmL", (0.19, -0.02, 0.72), (0.27, -0.26, 0.56), "Spine"),
            ("ArmR", (-0.19, -0.02, 0.72), (-0.28, -0.28, 0.60), "Spine"),
            ("LegL", (0.12, 0.02, 0.44), (0.15, -0.02, 0.04), "Root"),
            ("LegR", (-0.12, 0.02, 0.44), (-0.15, 0.02, 0.04), "Root"),
        ],
    )
    objs = []

    def add(obj, bone: str, uv: str = "none"):
        if uv == "smart":
            c.uv_smart(obj)
        elif uv == "cyl":
            c.uv_cylindrical_z(obj)
        c.skin_part_to_bone(obj, arm, bone)
        objs.append(obj)

    torso = c.make_tube("G_Torso", [(0, 0.04, 0.44), (0, 0.0, 0.62), (0, -0.06, 0.78)], [0.145, 0.168, 0.150], m_skin, sides=20, flatten_x=1.12, flatten_y=0.86)
    c.apply_subsurf(torso, 1)
    add(torso, "Spine")
    loin = c.make_tube("Loincloth", [(0, 0.03, 0.34), (0, 0.02, 0.46), (0, 0.02, 0.52)], [0.168, 0.160, 0.154], m_leather, sides=20, flatten_x=1.12, flatten_y=0.90)
    add(loin, "Spine", uv="cyl")
    add(c.make_box("Strap", (0, -0.01, 0.65), (0.046, 0.24, 0.34), m_leather, rot=(math.radians(-14), math.radians(36), 0), bevel=0.010), "Spine", uv="smart")

    # Chunky smooth cartoon goblin head with long pointed ears & cheeky hooked nose
    h_parts = [
        c.make_sphere("GH_Main", (0, -0.10, 0.97), (0.175, 0.180, 0.165), m_skin, 22, 16),
        c.make_sphere("GH_Jaw", (0, -0.172, 0.875), (0.125, 0.108, 0.072), m_skin, 16, 12),
        c.make_tube("GH_Nose", [(0, -0.24, 0.962), (0, -0.32, 0.942), (0, -0.36, 0.908)], [0.044, 0.032, 0.018], m_skin, sides=12),
        c.make_tube("GH_EarL", [(0.145, -0.08, 0.99), (0.28, -0.04, 1.02), (0.42, 0.02, 1.055)], [0.058, 0.038, 0.012], m_skin, sides=12, flatten_x=0.65, flatten_y=1.18),
        c.make_tube("GH_EarR", [(-0.145, -0.08, 0.99), (-0.28, -0.04, 1.02), (-0.42, 0.02, 1.055)], [0.058, 0.038, 0.012], m_skin, sides=12, flatten_x=0.65, flatten_y=1.18),
    ]
    g_head = c.voxel_fuse(h_parts, "Goblin_Head", m_skin, voxel_size=0.012, smooth_iters=7, target_faces=3200)
    add(g_head, "Head")

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        add(c.make_sphere(f"GEye_{side}", (sgn * 0.072, -0.258, 0.985), (0.040, 0.024, 0.034), m_eye, 14, 10), "Head")
        add(c.make_sphere(f"GPup_{side}", (sgn * 0.072, -0.278, 0.985), (0.014, 0.009, 0.020), m_pupil, 10, 8), "Head")
        add(c.make_sphere(f"GGlint_{side}", (sgn * 0.062, -0.284, 0.996), (0.007, 0.004, 0.007), m_glint, 8, 6), "Head")
        add(c.make_box(f"GBrow_{side}", (sgn * 0.072, -0.256, 1.028), (0.074, 0.028, 0.022), m_skin, rot=(0, math.radians(sgn * -16), 0), bevel=0.008), "Head")
        add(c.make_cyl(f"Fang_{side}", (sgn * 0.056, -0.264, 0.888), 0.016, 0.003, 0.046, m_tooth, verts=6), "Head")

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        leg = c.make_tube(f"Leg_{side}", [(sgn * 0.11, 0.02, 0.42), (sgn * 0.14, -0.04, 0.24), (sgn * 0.15, 0.03, 0.05)], [0.068, 0.056, 0.042], m_skin, sides=16)
        add(leg, f"Leg{side}")
        add(c.make_box(f"Foot_{side}", (sgn * 0.15, -0.045, 0.032), (0.092, 0.168, 0.064), m_skin, rot=(0, 0, math.radians(-10 * sgn)), bevel=0.022), f"Leg{side}")

    # Left arm + oak buckler shield
    add(c.make_tube("Arm_L", [(0.17, -0.03, 0.72), (0.28, -0.11, 0.61), (0.27, -0.26, 0.56)], [0.056, 0.048, 0.040], m_skin, sides=14), "ArmL")
    add(c.make_sphere("Hand_L", (0.27, -0.28, 0.56), (0.046, 0.046, 0.042), m_skin, 12, 10), "ArmL")
    add(c.make_cyl("Buckler_Wood", (0.34, -0.29, 0.58), 0.245, 0.245, 0.042, m_shield, verts=24, rot=(math.radians(8), math.radians(78), math.radians(-18))), "ArmL", uv="smart")
    add(c.make_torus("Buckler_Rim", (0.34, -0.29, 0.58), 0.245, 0.024, m_iron, rot=(math.radians(8), math.radians(78), math.radians(-18)), major_seg=26, minor_seg=8), "ArmL")
    add(c.make_sphere("Buckler_Boss", (0.375, -0.30, 0.58), (0.065, 0.065, 0.065), m_iron, 14, 10), "ArmL")

    # Right arm + chunky stylized silver-iron scimitar
    add(c.make_tube("Arm_R", [(-0.17, -0.03, 0.72), (-0.28, -0.12, 0.63), (-0.28, -0.28, 0.60)], [0.056, 0.048, 0.040], m_skin, sides=14), "ArmR")
    add(c.make_sphere("Hand_R", (-0.28, -0.30, 0.60), (0.046, 0.046, 0.042), m_skin, 12, 10), "ArmR")
    add(c.make_cyl("Scimitar_Hilt", (-0.28, -0.31, 0.60), 0.020, 0.020, 0.20, m_leather, verts=10, rot=(math.radians(64), 0, math.radians(10))), "ArmR")
    add(c.make_box("Scimitar_Guard", (-0.29, -0.37, 0.64), (0.12, 0.028, 0.028), m_iron, rot=(math.radians(64), 0, math.radians(10)), bevel=0.005), "ArmR")
    add(c.make_tube("Scimitar_Blade", [(-0.29, -0.38, 0.64), (-0.32, -0.52, 0.72), (-0.34, -0.68, 0.84), (-0.31, -0.78, 0.96)], [0.040, 0.052, 0.060, 0.010], m_iron, sides=8, flatten_x=0.35, flatten_y=1.18), "ArmR")

    c.add_action_euler(
        arm, "Idle", 24,
        {
            "Spine": [(0, (4, 0, -4)), (12, (8, 0, 4)), (24, (4, 0, -4))],
            "Head": [(0, (-2, 0, 5)), (12, (4, 0, -5)), (24, (-2, 0, 5))],
            "ArmR": [(0, (0, 0, 0)), (12, (-12, 0, 0)), (24, (0, 0, 0))],
        },
    )
    c.add_action_euler(
        arm, "Walk", 20,
        {
            "LegL": [(0, (-30, 0, 0)), (10, (30, 0, 0)), (20, (-30, 0, 0))],
            "LegR": [(0, (30, 0, 0)), (10, (-30, 0, 0)), (20, (30, 0, 0))],
            "Spine": [(0, (12, 0, -6)), (10, (12, 0, 6)), (20, (12, 0, -6))],
            "ArmR": [(0, (16, 0, 0)), (10, (-18, 0, 0)), (20, (16, 0, 0))],
        },
    )
    c.add_action_euler(
        arm, "Attack", 16,
        {
            "ArmR": [(0, (0, 0, 0)), (6, (-68, 0, -24)), (11, (48, 0, 18)), (16, (0, 0, 0))],
            "Spine": [(0, (0, 0, 0)), (6, (-10, 0, -14)), (11, (16, 0, 18)), (16, (0, 0, 0))],
        },
    )
    c.add_action_euler(arm, "Hit", 12, {"Spine": [(0, (0, 0, 0)), (4, (-20, 0, -10)), (12, (0, 0, 0))]})

    c.ground_and_export_glb("goblin.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
