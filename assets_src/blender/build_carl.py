"""Build bespoke rigged Carl (Floor 1 hero) -> public/models/carl.glb

Matches the Floor 1 mockup:
  - Muscular barefoot brawler in grounded fighting stance (NO T-pose, NO flip-flops, NO tank top)
  - Open distressed brown leather jacket exposing bare chest/abs
  - Vibrant red cotton boxer shorts with tiled crisp white hearts
  - Heavy riveted steel Sapper Gauntlets over forearms & clenched fists
  - Sculpted anatomical bare feet with 5 toes each
  - Swept-back brown hair, strong jaw, expressive brows/eyes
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

    m_skin = c.make_mat_tex("Carl_Skin", "carl_skin.png", roughness=0.58)
    m_boxers = c.make_mat_tex("Carl_Boxers", "carl_boxers.png", roughness=0.82)
    m_leather = c.make_mat_tex("Carl_Leather", "carl_leather.png", roughness=0.56, metallic=0.06)
    m_leather_dark = c.make_mat_solid("Carl_Leather_Dark", (0.14, 0.08, 0.05, 1.0), roughness=0.62)
    m_steel = c.make_mat_tex("Carl_Gauntlet", "steel_gauntlet.png", roughness=0.32, metallic=0.84)
    m_steel_trim = c.make_mat_solid("Carl_Steel_Trim", (0.58, 0.62, 0.68, 1.0), roughness=0.25, metallic=0.92)
    m_hair = c.make_mat_solid("Carl_Hair", (0.14, 0.08, 0.05, 1.0), roughness=0.72)
    m_eye_w = c.make_mat_solid("Carl_Eye_W", (0.94, 0.94, 0.96, 1.0), roughness=0.15)
    m_eye_p = c.make_mat_solid("Carl_Eye_P", (0.06, 0.09, 0.14, 1.0), roughness=0.12)
    m_lip = c.make_mat_solid("Carl_Lip", (0.58, 0.30, 0.24, 1.0), roughness=0.62)

    arm = c.build_armature(
        "Carl_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.15), None),
            ("Pelvis", (0, 0, 0.90), (0, 0, 1.05), "Root"),
            ("Spine", (0, 0, 1.05), (0, 0, 1.24), "Pelvis"),
            ("Chest", (0, 0, 1.24), (0, 0, 1.48), "Spine"),
            ("Neck", (0, -0.01, 1.48), (0, -0.02, 1.60), "Chest"),
            ("Head", (0, -0.02, 1.60), (0, -0.02, 1.88), "Neck"),
            ("UpperArm_L", (0.24, 0.01, 1.43), (0.38, -0.08, 1.20), "Chest"),
            ("Forearm_L", (0.38, -0.08, 1.20), (0.33, -0.34, 1.14), "UpperArm_L"),
            ("UpperArm_R", (-0.24, 0.01, 1.43), (-0.38, -0.09, 1.20), "Chest"),
            ("Forearm_R", (-0.38, -0.09, 1.20), (-0.31, -0.36, 1.20), "UpperArm_R"),
            ("Thigh_L", (0.14, 0.01, 0.92), (0.20, -0.04, 0.50), "Pelvis"),
            ("Shin_L", (0.20, -0.04, 0.50), (0.22, 0.04, 0.08), "Thigh_L"),
            ("Foot_L", (0.22, 0.04, 0.08), (0.24, -0.20, 0.04), "Shin_L"),
            ("Thigh_R", (-0.14, -0.01, 0.92), (-0.20, 0.05, 0.50), "Pelvis"),
            ("Shin_R", (-0.20, 0.05, 0.50), (-0.22, 0.14, 0.08), "Thigh_R"),
            ("Foot_R", (-0.22, 0.14, 0.08), (-0.24, -0.10, 0.04), "Shin_R"),
        ],
    )

    parts: list[tuple[object, str]] = []

    def add(obj, bone: str, uv: str = "smart"):
        if uv == "cyl":
            c.uv_cylindrical_z(obj)
        elif uv == "smart":
            c.uv_smart(obj)
        c.skin_part_to_bone(obj, arm, bone)
        parts.append((obj, bone))

    # --- PELVIS / HEART-PATTERNED BOXER SHORTS ---
    boxers = c.make_tube(
        "Boxers_Main",
        [(0, 0, 0.78), (0, 0, 0.87), (0, 0, 0.97), (0, 0, 1.03)],
        [0.195, 0.210, 0.195, 0.180],
        m_boxers,
        sides=28,
        flatten_x=1.08,
        flatten_y=0.76,
    )
    c.apply_subsurf(boxers, 1)
    c.uv_cylindrical_z(boxers, u_scale=1.0, v_scale=0.52)
    c.skin_part_to_bone(boxers, arm, "Pelvis")
    parts.append((boxers, "Pelvis"))

    for side, sgn, dy in (("L", 1.0, -0.02), ("R", -1.0, 0.02)):
        leg_hem = c.make_tube(
            f"Boxer_Leg_{side}",
            [(sgn * 0.125, dy * 0.2, 0.88), (sgn * 0.148, dy * 0.6, 0.73), (sgn * 0.162, dy * 0.8, 0.62)],
            [0.128, 0.122, 0.118],
            m_boxers,
            sides=24,
            flatten_x=1.02,
            flatten_y=0.92,
        )
        c.apply_subsurf(leg_hem, 1)
        c.uv_cylindrical_z(leg_hem, u_scale=0.55, v_scale=0.52)
        c.skin_part_to_bone(leg_hem, arm, f"Thigh_{side}")
        parts.append((leg_hem, f"Thigh_{side}"))

    # --- BARE MUSCULAR TORSO (clean athletic sculpt exposed through open jacket!) ---
    abs_torso = c.make_tube(
        "Torso_Skin",
        [(0, 0, 0.98), (0, -0.012, 1.14), (0, -0.016, 1.32), (0, -0.004, 1.48)],
        [0.168, 0.184, 0.222, 0.195],
        m_skin,
        sides=28,
        flatten_x=1.18,
        flatten_y=0.74,
    )
    c.apply_subsurf(abs_torso, 1)
    add(abs_torso, "Chest", uv="cyl")

    # Subtle blended pectoral definition (smooth flat ovals, NOT bumpy spheres)
    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        pec = c.make_sphere(f"Pec_{side}", (sgn * 0.088, -0.112, 1.335), (0.105, 0.056, 0.072), m_skin, 18, 12)
        add(pec, "Chest", uv="none")

    # --- OPEN BROWN LEATHER JACKET (curved sleek bomber/biker silhouette!) ---
    j_back = c.make_tube(
        "Jacket_Back",
        [(0, 0.052, 1.00), (0, 0.056, 1.18), (0, 0.048, 1.38), (0, 0.032, 1.495)],
        [0.186, 0.204, 0.236, 0.202],
        m_leather,
        sides=28,
        flatten_x=1.18,
        flatten_y=0.58,
    )
    c.apply_subsurf(j_back, 1)
    add(j_back, "Chest")

    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        panel = c.make_tube(
            f"Jacket_Panel_{side}",
            [(sgn * 0.148, -0.035, 1.01), (sgn * 0.165, -0.042, 1.22), (sgn * 0.158, -0.025, 1.46)],
            [0.088, 0.104, 0.092],
            m_leather,
            sides=20,
            flatten_x=0.95,
            flatten_y=1.12,
        )
        c.apply_subsurf(panel, 1)
        add(panel, "Chest")
        lapel = c.make_box(
            f"Jacket_Lapel_{side}",
            (sgn * 0.118, -0.128, 1.385),
            (0.058, 0.032, 0.19),
            m_leather,
            rot=(math.radians(-8), math.radians(sgn * 16), math.radians(sgn * -28)),
            bevel=0.012,
        )
        add(lapel, "Chest")
        sh_cap = c.make_sphere(f"Jacket_Shoulder_{side}", (sgn * 0.238, 0.01, 1.415), (0.098, 0.098, 0.088), m_leather, 18, 12)
        add(sh_cap, f"UpperArm_{side}")

    collar = c.make_torus("Jacket_Collar", (0, 0.03, 1.49), 0.126, 0.032, m_leather, rot=(math.radians(10), 0, 0), major_seg=24, minor_seg=10)
    add(collar, "Chest")

    # --- NECK & HEAD ---
    neck = c.make_tube("Neck", [(0, 0.0, 1.46), (0, -0.01, 1.54), (0, -0.02, 1.62)], [0.086, 0.076, 0.078], m_skin, sides=18)
    add(neck, "Neck", uv="none")

    head = c.make_sphere("Head_Main", (0, -0.02, 1.72), (0.118, 0.130, 0.142), m_skin, 26, 20)
    add(head, "Head", uv="none")
    jaw = c.make_sphere("Jaw", (0, -0.058, 1.650), (0.084, 0.078, 0.060), m_skin, 18, 12)
    add(jaw, "Head", uv="none")
    nose = c.make_box("Nose", (0, -0.146, 1.706), (0.028, 0.042, 0.044), m_skin, rot=(math.radians(-16), 0, 0), bevel=0.010)
    add(nose, "Head", uv="none")
    mouth = c.make_box("Mouth", (0, -0.134, 1.648), (0.052, 0.014, 0.012), m_lip, bevel=0.004)
    add(mouth, "Head", uv="none")

    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        ear = c.make_sphere(f"Ear_{side}", (sgn * 0.118, 0.002, 1.715), (0.022, 0.032, 0.040), m_skin, 12, 8)
        add(ear, "Head", uv="none")
        brow = c.make_box(f"Brow_{side}", (sgn * 0.046, -0.133, 1.762), (0.050, 0.016, 0.014), m_hair, rot=(0, math.radians(sgn * -8), 0), bevel=0.004)
        add(brow, "Head", uv="none")
        eye_w = c.make_sphere(f"EyeW_{side}", (sgn * 0.044, -0.131, 1.734), (0.019, 0.012, 0.014), m_eye_w, 12, 10)
        add(eye_w, "Head", uv="none")
        eye_p = c.make_sphere(f"EyeP_{side}", (sgn * 0.044, -0.140, 1.734), (0.009, 0.006, 0.010), m_eye_p, 10, 8)
        add(eye_p, "Head", uv="none")

    # Clean sculpted swept-back athletic hair (tight to temples, natural volume on top)
    hair_main = c.make_sphere("Hair_Base", (0, 0.012, 1.768), (0.124, 0.130, 0.116), m_hair, 24, 16)
    add(hair_main, "Head", uv="none")
    hair_quiff = c.make_sphere("Hair_Quiff", (0, -0.022, 1.842), (0.098, 0.118, 0.054), m_hair, 20, 14, rot=(math.radians(14), 0, 0))
    add(hair_quiff, "Head", uv="none")
    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        side_hair = c.make_sphere(f"Hair_Side_{side}", (sgn * 0.096, 0.002, 1.775), (0.036, 0.082, 0.056), m_hair, 14, 10)
        add(side_hair, "Head", uv="none")

    # --- ARMS (Leather Jacket Sleeves + Riveted Steel Sapper Gauntlets in Brawler Guard!) ---
    arm_specs = [
        ("L", (0.23, 0.01, 1.40), (0.33, -0.03, 1.29), (0.38, -0.08, 1.19), (0.36, -0.22, 1.15), (0.33, -0.35, 1.14)),
        ("R", (-0.23, 0.01, 1.40), (-0.33, -0.04, 1.29), (-0.38, -0.09, 1.19), (-0.35, -0.23, 1.18), (-0.30, -0.36, 1.21)),
    ]
    for side, p0, p1, p2, p3, p4 in arm_specs:
        sleeve = c.make_tube(f"Sleeve_{side}", [p0, p1, p2], [0.088, 0.080, 0.074], m_leather, sides=18)
        c.apply_subsurf(sleeve, 1)
        add(sleeve, f"UpperArm_{side}")
        cuff = c.make_sphere(f"Sleeve_Cuff_{side}", p2, (0.076, 0.076, 0.056), m_leather_dark, 14, 10)
        add(cuff, f"Forearm_{side}", uv="none")

        gauntlet = c.make_tube(f"Gauntlet_{side}", [p2, p3, p4], [0.082, 0.088, 0.078], m_steel, sides=18)
        add(gauntlet, f"Forearm_{side}", uv="cyl")
        g_ring = c.make_cyl(
            f"Gauntlet_Cuff_{side}",
            (p2[0] * 0.75 + p3[0] * 0.25, p2[1] * 0.75 + p3[1] * 0.25, p2[2] * 0.75 + p3[2] * 0.25),
            0.090,
            0.084,
            0.055,
            m_steel_trim,
            verts=20,
            rot=(math.radians(82), 0, math.radians(-12 if side == "L" else 14)),
            bevel=0.008,
        )
        add(g_ring, f"Forearm_{side}", uv="none")
        fist = c.make_sphere(f"Fist_{side}", p4, (0.078, 0.082, 0.078), m_steel, 18, 12)
        add(fist, f"Forearm_{side}")
        knuck = c.make_box(
            f"Knuckles_{side}",
            (p4[0], p4[1] - 0.068, p4[2]),
            (0.115, 0.036, 0.048),
            m_steel_trim,
            bevel=0.010,
        )
        add(knuck, f"Forearm_{side}", uv="none")

    # --- MUSCULAR BARE LEGS & ANATOMICAL 5-TOE BARE FEET (grounded flush at Z=0!) ---
    leg_specs = [
        ("L", 1.0, (0.15, -0.01, 0.72), (0.20, -0.04, 0.50), (0.21, -0.01, 0.28), (0.22, 0.04, 0.085), (0.23, -0.07, 0.042)),
        ("R", -1.0, (-0.15, 0.02, 0.72), (-0.20, 0.05, 0.50), (-0.21, 0.10, 0.28), (-0.22, 0.14, 0.085), (-0.23, 0.03, 0.042)),
    ]
    for side, sgn, t0, knee, calf, ankle, foot_mid in leg_specs:
        thigh = c.make_tube(f"Thigh_{side}", [t0, knee], [0.104, 0.078], m_skin, sides=20)
        c.apply_subsurf(thigh, 1)
        add(thigh, f"Thigh_{side}", uv="none")
        knee_cap = c.make_sphere(f"Knee_{side}", (knee[0], knee[1] - 0.010, knee[2]), (0.072, 0.074, 0.068), m_skin, 16, 12)
        add(knee_cap, f"Shin_{side}", uv="none")
        shin = c.make_tube(f"Shin_{side}", [knee, calf, ankle], [0.076, 0.082, 0.052], m_skin, sides=20)
        c.apply_subsurf(shin, 1)
        add(shin, f"Shin_{side}", uv="none")

        # Bare foot arch + heel + sole flush on Z = 0
        heel = c.make_sphere(f"Heel_{side}", (ankle[0], ankle[1] + 0.015, 0.044), (0.046, 0.056, 0.044), m_skin, 14, 10)
        add(heel, f"Foot_{side}")
        sole = c.make_box(
            f"Sole_{side}",
            (foot_mid[0], foot_mid[1] + 0.005, 0.036),
            (0.102, 0.195, 0.072),
            m_skin,
            rot=(0, 0, math.radians(-8 * sgn)),
            bevel=0.022,
        )
        add(sole, f"Foot_{side}")
        # 5 distinct sculpted toes!
        for ti in range(5):
            # Big toe on inner side (towards x=0)
            tx_off = (-0.038 + ti * 0.019) * sgn
            tr = 0.020 if ti == 0 else 0.015 - ti * 0.0012
            ty_off = -0.102 + (0.0 if ti == 0 else ti * 0.008)
            toe = c.make_sphere(
                f"Toe_{side}_{ti}",
                (foot_mid[0] + tx_off, foot_mid[1] + ty_off, tr + 0.001),
                (tr * 0.92, tr * 1.45, tr * 0.92),
                m_skin,
                10,
                8,
            )
            add(toe, f"Foot_{side}")

    # --- ANIMATIONS (Idle, Walk, Attack, Hit) ---
    c.add_action_euler(
        arm,
        "Idle",
        24,
        {
            "Chest": [(0, (2, 0, 0)), (12, (5, 0, 0)), (24, (2, 0, 0))],
            "Head": [(0, (-2, 0, 0)), (12, (1, 2, 0)), (24, (-2, 0, 0))],
            "Forearm_L": [(0, (0, 0, 0)), (12, (-6, 0, 0)), (24, (0, 0, 0))],
            "Forearm_R": [(0, (0, 0, 0)), (12, (-8, 0, 0)), (24, (0, 0, 0))],
        },
        bone_locs={"Pelvis": [(0, (0, 0, 0)), (12, (0, 0, -0.028)), (24, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm,
        "Walk",
        24,
        {
            "Thigh_L": [(0, (-26, 0, 0)), (12, (24, 0, 0)), (24, (-26, 0, 0))],
            "Shin_L": [(0, (12, 0, 0)), (6, (34, 0, 0)), (12, (8, 0, 0)), (24, (12, 0, 0))],
            "Thigh_R": [(0, (24, 0, 0)), (12, (-26, 0, 0)), (24, (24, 0, 0))],
            "Shin_R": [(0, (8, 0, 0)), (12, (12, 0, 0)), (18, (34, 0, 0)), (24, (8, 0, 0))],
            "UpperArm_L": [(0, (22, 0, 0)), (12, (-22, 0, 0)), (24, (22, 0, 0))],
            "UpperArm_R": [(0, (-22, 0, 0)), (12, (22, 0, 0)), (24, (-22, 0, 0))],
            "Chest": [(0, (8, 0, -5)), (12, (8, 0, 5)), (24, (8, 0, -5))],
        },
        bone_locs={"Pelvis": [(0, (0, 0, 0)), (6, (0, 0, 0.04)), (12, (0, 0, 0)), (18, (0, 0, 0.04)), (24, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm,
        "Attack",
        16,
        {
            "Chest": [(0, (0, 0, 0)), (5, (6, 0, -18)), (9, (12, 0, 26)), (16, (0, 0, 0))],
            "UpperArm_R": [(0, (0, 0, 0)), (5, (28, 0, -22)), (9, (-62, 0, 20)), (16, (0, 0, 0))],
            "Forearm_R": [(0, (0, 0, 0)), (5, (-12, 0, 0)), (9, (22, 0, 0)), (16, (0, 0, 0))],
            "UpperArm_L": [(0, (0, 0, 0)), (9, (18, 0, -12)), (16, (0, 0, 0))],
        },
    )
    c.add_action_euler(
        arm,
        "Hit",
        12,
        {
            "Chest": [(0, (0, 0, 0)), (4, (-18, 0, -8)), (12, (0, 0, 0))],
            "Head": [(0, (0, 0, 0)), (4, (-14, 0, 10)), (12, (0, 0, 0))],
        },
    )

    c.ground_and_export_glb("carl.glb", arm, [p[0] for p in parts])


if __name__ == "__main__":
    build()
