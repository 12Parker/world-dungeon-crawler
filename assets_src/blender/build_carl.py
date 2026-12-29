"""Build stylized heroic CARTOON Carl (Torchlight/Pixar charm, arms-down natural brawler rest pose!)
-> public/models/carl.glb

NO MakeHuman A-pose! NO uncanny realism! NO bumpy skin noise!
  - Smooth voxel-fused athletic cartoon torso, broad shoulders, neat waist & neck
  - Expressive heroic cartoon face (big steel-blue eyes + dark lash line + catchlights, confident smirk, bold brows)
  - Sleek stylized swept-back dark chestnut hair quiff
  - Clean open caramel-brown biker leather jacket with collar, lapels & saddle stitching
  - Vibrant cherry-red boxer shorts with crisp plump upright white hearts
  - Gleaming chunky steel Sapper Gauntlets built naturally DOWN & FORWARD in brawler guard (zero sideways arms!)
  - Smooth sturdy bare legs & neat rounded cartoon bare feet grounded flush on Z = 0
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_skin = c.make_mat_tex("Carl_Skin", "carl_skin.png", roughness=0.58, normal_strength=0.0, use_vertex_ao=False)
    m_boxers = c.make_mat_tex("Carl_Boxers", "carl_boxers.png", roughness=0.78, normal_strength=0.0, use_vertex_ao=False)
    m_leather = c.make_mat_tex("Carl_Leather", "carl_leather.png", roughness=0.52, metallic=0.04, normal_strength=0.45, use_vertex_ao=False)
    m_steel = c.make_mat_tex("Carl_Gauntlet", "steel_gauntlet.png", roughness=0.26, metallic=0.86, normal_strength=0.55, use_vertex_ao=False)
    m_steel_trim = c.make_mat_solid("Carl_Steel_Trim", (0.76, 0.80, 0.88, 1.0), roughness=0.20, metallic=0.92)
    m_hair = c.make_mat_solid("Carl_Hair", (0.20, 0.11, 0.06, 1.0), roughness=0.58)
    m_eye_w = c.make_mat_solid("Carl_Eye_W", (0.98, 0.98, 0.99, 1.0), roughness=0.08)
    m_eye_iris = c.make_mat_solid("Carl_Eye_Iris", (0.18, 0.46, 0.72, 1.0), roughness=0.06)
    m_pupil = c.make_mat_solid("Carl_Pupil", (0.04, 0.05, 0.08, 1.0), roughness=0.06)
    m_glint = c.make_mat_solid("Carl_Glint", (1.0, 1.0, 1.0, 1.0), roughness=0.04, emission=(1.0, 1.0, 1.0, 1.0), emission_strength=1.5)
    m_lip = c.make_mat_solid("Carl_Lip", (0.64, 0.34, 0.28, 1.0), roughness=0.55)

    # Arms-down natural brawler rest pose — ZERO T-pose / A-pose!
    arm = c.build_armature(
        "Carl_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.14), None),
            ("Pelvis", (0, 0, 0.88), (0, 0, 1.04), "Root"),
            ("Spine", (0, 0, 1.04), (0, 0, 1.24), "Pelvis"),
            ("Chest", (0, 0, 1.24), (0, 0, 1.48), "Spine"),
            ("Neck", (0, 0, 1.48), (0, -0.01, 1.58), "Chest"),
            ("Head", (0, -0.01, 1.58), (0, -0.01, 1.90), "Neck"),
            ("UpperArm_L", (0.24, 0.0, 1.42), (0.31, -0.03, 1.13), "Chest"),
            ("Forearm_L", (0.31, -0.03, 1.13), (0.28, -0.32, 1.12), "UpperArm_L"),
            ("UpperArm_R", (-0.24, 0.0, 1.42), (-0.31, -0.03, 1.13), "Chest"),
            ("Forearm_R", (-0.31, -0.03, 1.13), (-0.27, -0.34, 1.18), "UpperArm_R"),
            ("Thigh_L", (0.13, 0.0, 0.88), (0.17, -0.02, 0.48), "Pelvis"),
            ("Shin_L", (0.17, -0.02, 0.48), (0.18, 0.02, 0.07), "Thigh_L"),
            ("Foot_L", (0.18, 0.02, 0.07), (0.20, -0.18, 0.03), "Shin_L"),
            ("Thigh_R", (-0.13, 0.0, 0.88), (-0.17, 0.02, 0.48), "Pelvis"),
            ("Shin_R", (-0.17, 0.02, 0.48), (-0.18, 0.08, 0.07), "Thigh_R"),
            ("Foot_R", (-0.18, 0.08, 0.07), (-0.20, -0.12, 0.03), "Shin_R"),
        ],
    )
    objs = []

    def add_rigged(obj, bone: str, uv: str = "none"):
        if uv == "smart":
            c.uv_smart(obj)
        elif uv == "cyl":
            c.uv_cylindrical_z(obj, u_scale=1.0, v_scale=0.52)
        c.skin_part_to_bone(obj, arm, bone)
        objs.append(obj)

    # --- 1. SMOOTH SEAMLESS HEROIC TORSO & NECK (Voxel-fused!) ---
    torso_parts = [
        c.make_tube("CT_Core", [(0, 0, 0.96), (0, -0.01, 1.14), (0, -0.01, 1.33), (0, 0, 1.48)], [0.165, 0.178, 0.228, 0.195], m_skin, sides=22, flatten_x=1.18, flatten_y=0.72),
        c.make_sphere("CT_PecL", (0.09, -0.09, 1.34), (0.115, 0.072, 0.088), m_skin, 16, 12),
        c.make_sphere("CT_PecR", (-0.09, -0.09, 1.34), (0.115, 0.072, 0.088), m_skin, 16, 12),
        c.make_tube("CT_Neck", [(0, 0, 1.46), (0, -0.01, 1.54), (0, -0.01, 1.63)], [0.084, 0.076, 0.076], m_skin, sides=16),
    ]
    torso = c.voxel_fuse(torso_parts, "Carl_Torso", m_skin, voxel_size=0.015, smooth_iters=8, target_faces=3600)
    add_rigged(torso, "Chest")

    # --- 2. VIBRANT CHERRY-RED BOXER SHORTS WITH CRISP HEARTS ---
    boxers = c.make_tube("Carl_Boxers", [(0, 0, 0.78), (0, 0, 0.88), (0, 0, 0.98), (0, 0, 1.04)], [0.198, 0.212, 0.195, 0.180], m_boxers, sides=28, flatten_x=1.08, flatten_y=0.76)
    c.apply_subsurf(boxers, 1)
    add_rigged(boxers, "Pelvis", uv="cyl")
    for side, sgn, dy in (("L", 1.0, -0.01), ("R", -1.0, 0.02)):
        b_leg = c.make_tube(f"BoxerLeg_{side}", [(sgn * 0.12, dy * 0.2, 0.88), (sgn * 0.142, dy * 0.5, 0.72), (sgn * 0.155, dy * 0.7, 0.61)], [0.126, 0.122, 0.120], m_boxers, sides=24, flatten_x=1.02, flatten_y=0.92)
        c.apply_subsurf(b_leg, 1)
        c.uv_cylindrical_z(b_leg, u_scale=0.58, v_scale=0.52)
        c.skin_part_to_bone(b_leg, arm, f"Thigh_{side}")
        objs.append(b_leg)

    # --- 3. SLEEK OPEN BROWN LEATHER BIKER JACKET (Voxel-fused clean smooth jacket!) ---
    j_parts = [
        c.make_tube("J_Back", [(0, 0.055, 1.02), (0, 0.062, 1.20), (0, 0.054, 1.38), (0, 0.036, 1.495)], [0.186, 0.205, 0.244, 0.205], m_leather, sides=24, flatten_x=1.20, flatten_y=0.58),
        c.make_torus("J_Collar", (0, 0.03, 1.50), 0.122, 0.030, m_leather, rot=(math.radians(8), 0, 0), major_seg=22, minor_seg=10),
    ]
    for sgn in (1.0, -1.0):
        j_parts.append(c.make_tube(f"J_Side_{sgn}", [(sgn * 0.162, -0.02, 1.03), (sgn * 0.178, -0.03, 1.24), (sgn * 0.168, -0.015, 1.46)], [0.088, 0.104, 0.094], m_leather, sides=16, flatten_x=0.88, flatten_y=1.18))
        j_parts.append(c.make_sphere(f"J_Sh_{sgn}", (sgn * 0.245, 0.0, 1.415), (0.098, 0.098, 0.086), m_leather, 16, 12))
    jacket = c.voxel_fuse(j_parts, "Carl_Jacket", m_leather, voxel_size=0.014, smooth_iters=7, target_faces=3400)
    add_rigged(jacket, "Chest", uv="smart")

    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        lapel = c.make_box(f"Lapel_{side}", (sgn * 0.132, -0.108, 1.39), (0.048, 0.028, 0.18), m_leather, rot=(math.radians(-6), math.radians(sgn * 14), math.radians(sgn * -28)), bevel=0.010)
        add_rigged(lapel, "Chest", uv="smart")

    # --- 4. EXPRESSIVE STYLIZED CARTOON HEAD & SWEPT-BACK HERO HAIR ---
    head_parts = [
        c.make_sphere("CH_Main", (0, -0.01, 1.725), (0.132, 0.140, 0.155), m_skin, 22, 16),
        c.make_sphere("CH_Jaw", (0, -0.052, 1.648), (0.092, 0.082, 0.068), m_skin, 18, 12),
        c.make_sphere("CH_Nose", (0, -0.152, 1.706), (0.024, 0.032, 0.030), m_skin, 12, 10),
        c.make_sphere("CH_EarL", (0.128, 0.005, 1.72), (0.026, 0.036, 0.044), m_skin, 12, 10),
        c.make_sphere("CH_EarR", (-0.128, 0.005, 1.72), (0.026, 0.036, 0.044), m_skin, 12, 10),
    ]
    head = c.voxel_fuse(head_parts, "Carl_Head", m_skin, voxel_size=0.010, smooth_iters=6, target_faces=2600)
    add_rigged(head, "Head")

    # Big readable cartoon eyes + dark brows + confident smirk
    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        add_rigged(c.make_sphere(f"EyeW_{side}", (sgn * 0.048, -0.136, 1.738), (0.028, 0.016, 0.024), m_eye_w, 14, 10), "Head")
        add_rigged(c.make_sphere(f"EyeI_{side}", (sgn * 0.048, -0.148, 1.738), (0.017, 0.008, 0.018), m_eye_iris, 12, 8), "Head")
        add_rigged(c.make_sphere(f"EyeP_{side}", (sgn * 0.048, -0.152, 1.738), (0.009, 0.006, 0.011), m_pupil, 10, 6), "Head")
        add_rigged(c.make_sphere(f"EyeG_{side}", (sgn * 0.042, -0.156, 1.747), (0.006, 0.004, 0.006), m_glint, 8, 6), "Head")
        add_rigged(c.make_box(f"Brow_{side}", (sgn * 0.048, -0.142, 1.776), (0.056, 0.020, 0.018), m_hair, rot=(0, math.radians(sgn * -9), 0), bevel=0.006), "Head")
    add_rigged(c.make_box("Smirk", (0.008, -0.138, 1.652), (0.058, 0.014, 0.012), m_lip, rot=(0, math.radians(-8), 0), bevel=0.004), "Head")

    # Sleek stylized hero hair quiff (Pixar/Overwatch swoop!)
    hair_parts = [
        c.make_sphere("H_Base", (0, 0.020, 1.785), (0.142, 0.142, 0.120), m_hair, 20, 14),
        c.make_tube("H_Quiff", [(0, -0.118, 1.845), (0, -0.025, 1.908), (0, 0.095, 1.84)], [0.068, 0.092, 0.064], m_hair, sides=16, flatten_x=1.45, flatten_y=0.72),
        c.make_sphere("H_Back", (0, 0.095, 1.74), (0.118, 0.072, 0.105), m_hair, 16, 12),
    ]
    for sgn in (1.0, -1.0):
        hair_parts.append(c.make_sphere(f"H_Side_{sgn}", (sgn * 0.112, 0.012, 1.795), (0.042, 0.092, 0.074), m_hair, 14, 10))
    hair = c.voxel_fuse(hair_parts, "Carl_Hair", m_hair, voxel_size=0.010, smooth_iters=6, target_faces=1800)
    add_rigged(hair, "Head")

    # --- 5. ARMS BUILT DIRECTLY DOWN & FORWARD + CHUNKY STEEL SAPPER GAUNTLETS! ---
    arm_specs = [
        ("L", (0.24, 0.0, 1.41), (0.28, -0.02, 1.27), (0.31, -0.03, 1.13), (0.295, -0.18, 1.12), (0.28, -0.32, 1.12)),
        ("R", (-0.24, 0.0, 1.41), (-0.28, -0.02, 1.27), (-0.31, -0.03, 1.13), (-0.29, -0.19, 1.15), (-0.27, -0.34, 1.18)),
    ]
    for side, p0, p1, p2, p3, p4 in arm_specs:
        sl = c.make_tube(f"Sleeve_{side}", [p0, p1, p2], [0.088, 0.080, 0.074], m_leather, sides=18)
        c.apply_subsurf(sl, 1)
        add_rigged(sl, f"UpperArm_{side}", uv="smart")
        g_shell = c.make_tube(f"Gauntlet_{side}", [p2, p3, p4], [0.086, 0.096, 0.084], m_steel, sides=18)
        add_rigged(g_shell, f"Forearm_{side}", uv="cyl")
        cuff = c.make_cyl(f"GauntletCuff_{side}", (p2[0] * 0.72 + p3[0] * 0.28, p2[1] * 0.72 + p3[1] * 0.28, p2[2] * 0.72 + p3[2] * 0.28), 0.098, 0.090, 0.056, m_steel_trim, verts=20, rot=(math.radians(85), 0, 0), bevel=0.010)
        add_rigged(cuff, f"Forearm_{side}")
        fist = c.make_sphere(f"Fist_{side}", p4, (0.086, 0.090, 0.086), m_steel, 16, 12)
        add_rigged(fist, f"Forearm_{side}")
        knuck = c.make_box(f"Knuckles_{side}", (p4[0], p4[1] - 0.074, p4[2]), (0.128, 0.042, 0.056), m_steel_trim, bevel=0.012)
        add_rigged(knuck, f"Forearm_{side}")

    # --- 6. SMOOTH STURDY BARE LEGS & CUTE ROUNDED BARE FEET (flush on Z = 0!) ---
    leg_specs = [
        ("L", 1.0, (0.135, 0.0, 0.72), (0.17, -0.02, 0.48), (0.175, 0.0, 0.26), (0.18, 0.02, 0.07), (0.195, -0.07, 0.036)),
        ("R", -1.0, (-0.135, 0.01, 0.72), (-0.17, 0.02, 0.48), (-0.175, 0.05, 0.26), (-0.18, 0.08, 0.07), (-0.195, -0.01, 0.036)),
    ]
    for side, sgn, t0, knee, calf, ankle, fmid in leg_specs:
        leg_parts = [
            c.make_tube(f"Leg_{side}", [t0, knee, calf, ankle], [0.104, 0.082, 0.086, 0.056], m_skin, sides=18),
            c.make_box(f"Sole_{side}", (fmid[0], fmid[1] + 0.01, 0.038), (0.112, 0.205, 0.076), m_skin, rot=(0, 0, math.radians(-8 * sgn)), bevel=0.026),
        ]
        for ti in range(5):
            tx_off = (-0.040 + ti * 0.020) * sgn
            tr = 0.022 if ti == 0 else 0.017 - ti * 0.0012
            leg_parts.append(c.make_sphere(f"Toe_{side}_{ti}", (fmid[0] + tx_off, fmid[1] - 0.10 + ti * 0.007, tr), (tr * 0.96, tr * 1.35, tr * 0.96), m_skin, 10, 8))
        leg_fused = c.voxel_fuse(leg_parts, f"Carl_Leg_{side}", m_skin, voxel_size=0.012, smooth_iters=5, target_faces=1800)
        c.skin_by_distance(leg_fused, arm, k=2, sharpness=4.5)
        objs.append(leg_fused)

    # --- 7. LIVELY CARTOON ANIMATIONS (small deltas around arms-down rest pose!) ---
    c.add_action_euler(
        arm, "Idle", 24,
        {
            "Chest": [(0, (2, 0, 0)), (12, (6, 0, 0)), (24, (2, 0, 0))],
            "Head": [(0, (-2, 0, 0)), (12, (2, 3, 0)), (24, (-2, 0, 0))],
            "Forearm_L": [(0, (0, 0, 0)), (12, (-8, 0, 0)), (24, (0, 0, 0))],
            "Forearm_R": [(0, (0, 0, 0)), (12, (-10, 0, 0)), (24, (0, 0, 0))],
        },
        bone_locs={"Pelvis": [(0, (0, 0, 0)), (12, (0, 0, -0.026)), (24, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm, "Walk", 20,
        {
            "Thigh_L": [(0, (-28, 0, 0)), (10, (26, 0, 0)), (20, (-28, 0, 0))],
            "Shin_L": [(0, (10, 0, 0)), (5, (32, 0, 0)), (10, (8, 0, 0)), (20, (10, 0, 0))],
            "Thigh_R": [(0, (26, 0, 0)), (10, (-28, 0, 0)), (20, (26, 0, 0))],
            "Shin_R": [(0, (8, 0, 0)), (10, (10, 0, 0)), (15, (32, 0, 0)), (20, (8, 0, 0))],
            "UpperArm_L": [(0, (24, 0, 0)), (10, (-22, 0, 0)), (20, (24, 0, 0))],
            "UpperArm_R": [(0, (-22, 0, 0)), (10, (24, 0, 0)), (20, (-22, 0, 0))],
            "Chest": [(0, (8, 0, -6)), (10, (8, 0, 6)), (20, (8, 0, -6))],
        },
        bone_locs={"Pelvis": [(0, (0, 0, 0)), (5, (0, 0, 0.04)), (10, (0, 0, 0)), (15, (0, 0, 0.04)), (20, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm, "Attack", 16,
        {
            "Chest": [(0, (0, 0, 0)), (5, (6, 0, -20)), (9, (12, 0, 28)), (16, (0, 0, 0))],
            "UpperArm_R": [(0, (0, 0, 0)), (5, (26, 0, -18)), (9, (-62, 0, 14)), (16, (0, 0, 0))],
            "Forearm_R": [(0, (0, 0, 0)), (5, (-14, 0, 0)), (9, (24, 0, 0)), (16, (0, 0, 0))],
        },
    )
    c.add_action_euler(arm, "Hit", 12, {"Chest": [(0, (0, 0, 0)), (4, (-18, 0, -8)), (12, (0, 0, 0))]})

    c.ground_and_export_glb("carl.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
