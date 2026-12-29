"""Build bespoke rigged Mordecai (Floor 1 bipedal humanoid rat-kin guild manager) -> public/models/mordecai.glb

Replaces the giant quadrupedal sewer rat with an upright charismatic rat-kin scholar:
  - Standing upright in worn burgundy-brown guild waistcoat + belt with brass buckle
  - Whiskered snout, pink nose, rounded rat ears, gold-rimmed spectacles
  - Holding a thick leather & brass-cornered Guild Ledger cleanly in left hand
  - Long curved pink tail behind him
  - Baked Action: Idle
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_fur = c.make_mat_tex("Mordecai_Fur", "mordecai_fur.png", roughness=0.86)
    m_vest = c.make_mat_tex("Mordecai_Vest", "mordecai_vest.png", roughness=0.78)
    m_pants = c.make_mat_solid("Mordecai_Pants", (0.18, 0.16, 0.15, 1.0), roughness=0.88)
    m_pink = c.make_mat_solid("Mordecai_Pink", (0.82, 0.56, 0.58, 1.0), roughness=0.62)
    m_gold = c.make_mat_solid("Mordecai_Gold", (0.92, 0.72, 0.24, 1.0), roughness=0.22, metallic=0.92)
    m_eye = c.make_mat_solid("Mordecai_Eye", (0.08, 0.08, 0.10, 1.0), roughness=0.12)
    m_ledger = c.make_mat_solid("Mordecai_Ledger", (0.28, 0.14, 0.08, 1.0), roughness=0.55)
    m_page = c.make_mat_solid("Mordecai_Page", (0.92, 0.87, 0.74, 1.0), roughness=0.88)
    m_lens = c.make_mat_solid("Mordecai_Lens", (0.72, 0.88, 0.96, 1.0), roughness=0.08)

    arm = c.build_armature(
        "Mordecai_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Spine", (0, 0, 0.44), (0, 0, 0.86), "Root"),
            ("Head", (0, -0.02, 0.88), (0, -0.04, 1.24), "Spine"),
            ("ArmL", (0.20, 0.0, 0.82), (0.26, -0.22, 0.64), "Spine"),
            ("ArmR", (-0.20, 0.0, 0.82), (-0.24, -0.20, 0.64), "Spine"),
            ("Tail1", (0, 0.14, 0.42), (0, 0.36, 0.28), "Spine"),
            ("Tail2", (0, 0.36, 0.28), (0.14, 0.54, 0.12), "Tail1"),
        ],
    )

    objs = []

    def add(obj, bone: str, uv: str = "smart"):
        if uv == "smart":
            c.uv_smart(obj)
        c.skin_part_to_bone(obj, arm, bone)
        objs.append(obj)

    # --- UPRIGHT HUMANOID BODY + GUILD WAISTCOAT ---
    torso = c.make_tube(
        "Vest_Torso",
        [(0, 0.02, 0.42), (0, 0.0, 0.62), (0, -0.02, 0.84)],
        [0.195, 0.215, 0.175],
        m_vest,
        sides=20,
        flatten_x=1.08,
        flatten_y=0.88,
    )
    add(torso, "Spine", uv="cyl")
    belt = c.make_torus("Belt", (0, 0.0, 0.50), 0.174, 0.022, m_ledger, major_seg=24, minor_seg=8)
    add(belt, "Spine", uv="none")
    buckle = c.make_box("Buckle", (0, -0.184, 0.50), (0.062, 0.026, 0.052), m_gold, bevel=0.008)
    add(buckle, "Spine", uv="none")
    for bz in (0.60, 0.70, 0.79):
        btn = c.make_sphere(f"Button_{bz:.2f}", (0, -0.185, bz), (0.016, 0.012, 0.016), m_gold, 10, 8)
        add(btn, "Spine", uv="none")

    # Legs & clawed feet grounded flush at Z=0
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        leg = c.make_tube(f"Leg_{side}", [(sgn * 0.11, 0, 0.44), (sgn * 0.115, 0.01, 0.22), (sgn * 0.115, 0.02, 0.06)], [0.088, 0.068, 0.048], m_pants, sides=16)
        add(leg, "Spine", uv="none")
        foot = c.make_box(f"Foot_{side}", (sgn * 0.115, -0.045, 0.032), (0.082, 0.155, 0.064), m_pink, bevel=0.022)
        add(foot, "Spine", uv="none")

    # --- RAT-KIN HEAD + SPECTACLES + ROUNDED EARS ---
    skull = c.make_sphere("Head_Skull", (0, 0.0, 0.995), (0.145, 0.155, 0.135), m_fur, 22, 16)
    add(skull, "Head")
    snout = c.make_tube(
        "Snout",
        [(0, -0.09, 0.965), (0, -0.22, 0.955), (0, -0.32, 0.950)],
        [0.095, 0.062, 0.028],
        m_fur,
        sides=16,
    )
    add(snout, "Head")
    nose = c.make_sphere("Nose", (0, -0.33, 0.952), (0.028, 0.024, 0.022), m_pink, 12, 10)
    add(nose, "Head", uv="none")

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        ear = c.make_cyl(f"Ear_{side}", (sgn * 0.145, 0.045, 1.135), 0.085, 0.085, 0.024, m_fur, verts=18, rot=(math.radians(78), 0, math.radians(-22 * sgn)))
        add(ear, "Head")
        ear_in = c.make_cyl(f"EarIn_{side}", (sgn * 0.145, 0.030, 1.135), 0.060, 0.060, 0.016, m_pink, verts=16, rot=(math.radians(78), 0, math.radians(-22 * sgn)))
        add(ear_in, "Head", uv="none")
        eye = c.make_sphere(f"Eye_{side}", (sgn * 0.064, -0.142, 1.028), (0.022, 0.018, 0.022), m_eye, 12, 10)
        add(eye, "Head", uv="none")
        # Gold-rimmed spectacles perched on snout bridge!
        rim = c.make_torus(f"SpecRim_{side}", (sgn * 0.056, -0.185, 1.015), 0.036, 0.006, m_gold, rot=(math.radians(82), 0, 0), major_seg=20, minor_seg=8)
        add(rim, "Head", uv="none")
        lens = c.make_cyl(f"SpecLens_{side}", (sgn * 0.056, -0.185, 1.015), 0.032, 0.032, 0.006, m_lens, verts=16, rot=(math.radians(82), 0, 0))
        add(lens, "Head", uv="none")
    bridge = c.make_box("SpecBridge", (0, -0.19, 1.018), (0.044, 0.009, 0.009), m_gold, bevel=0.002)
    add(bridge, "Head", uv="none")

    # --- ARMS + BRASS-CORNERED GUILD LEDGER IN LEFT HAND ---
    arm_l = c.make_tube("Arm_L", [(0.19, 0.0, 0.80), (0.25, -0.09, 0.67), (0.21, -0.24, 0.65)], [0.062, 0.052, 0.042], m_fur, sides=14)
    add(arm_l, "ArmL")
    hand_l = c.make_sphere("Hand_L", (0.21, -0.26, 0.65), (0.038, 0.040, 0.034), m_pink, 12, 10)
    add(hand_l, "ArmL", uv="none")

    # Thick Guild Ledger cleanly gripped by left hand
    ledger = c.make_box("Guild_Ledger", (0.22, -0.29, 0.72), (0.19, 0.058, 0.25), m_ledger, rot=(math.radians(24), math.radians(-14), math.radians(18)), bevel=0.008)
    add(ledger, "ArmL", uv="none")
    pages = c.make_box("Ledger_Pages", (0.225, -0.292, 0.725), (0.172, 0.042, 0.232), m_page, rot=(math.radians(24), math.radians(-14), math.radians(18)), bevel=0.003)
    add(pages, "ArmL", uv="none")
    spine_g = c.make_box("Ledger_SpineGold", (0.135, -0.275, 0.715), (0.024, 0.064, 0.255), m_gold, rot=(math.radians(24), math.radians(-14), math.radians(18)), bevel=0.004)
    add(spine_g, "ArmL", uv="none")

    arm_r = c.make_tube("Arm_R", [(-0.19, 0.0, 0.80), (-0.26, -0.10, 0.69), (-0.21, -0.24, 0.74)], [0.062, 0.052, 0.042], m_fur, sides=14)
    add(arm_r, "ArmR")
    hand_r = c.make_sphere("Hand_R", (-0.21, -0.26, 0.75), (0.038, 0.040, 0.034), m_pink, 12, 10)
    add(hand_r, "ArmR", uv="none")
    # Quill pen in right hand!
    quill = c.make_cyl("Quill_Pen", (-0.19, -0.29, 0.82), 0.008, 0.002, 0.22, m_page, verts=8, rot=(math.radians(-22), math.radians(26), 0))
    add(quill, "ArmR", uv="none")

    # --- PINK RAT TAIL ---
    t1 = c.make_tube("Tail_1", [(0, 0.14, 0.44), (0, 0.28, 0.34), (0.05, 0.40, 0.20)], [0.036, 0.026, 0.018], m_pink, sides=12)
    add(t1, "Tail1", uv="none")
    t2 = c.make_tube("Tail_2", [(0.05, 0.39, 0.20), (0.14, 0.50, 0.10), (0.24, 0.52, 0.03)], [0.018, 0.013, 0.006], m_pink, sides=10)
    add(t2, "Tail2", uv="none")

    c.add_action_euler(
        arm,
        "Idle",
        32,
        {
            "Spine": [(0, (0, 0, 0)), (16, (3, 0, 0)), (32, (0, 0, 0))],
            "Head": [(0, (4, -6, 0)), (16, (-4, 8, 0)), (32, (4, -6, 0))],
            "ArmR": [(0, (0, 0, 0)), (16, (-10, 0, 6)), (32, (0, 0, 0))],
            "Tail1": [(0, (0, 0, -10)), (16, (0, 0, 10)), (32, (0, 0, -10))],
        },
    )

    c.ground_and_export_glb("mordecai.glb", arm, objs)


if __name__ == "__main__":
    build()
