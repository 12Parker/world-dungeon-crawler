"""Build bespoke rigged Princess Donut (Persian show cat) -> public/models/donut.glb

Matches the Floor 1 mockup:
  - Plush fluffy golden-orange Persian show cat standing proudly on 4 paws
  - Lush layered chest ruff & chubby cheek tufts
  - Glossy emerald eyes with dark vertical pupils & bright white catchlights
  - Tufted ears with soft pink interiors & flat tiny pink Persian nose
  - 5-point gleaming gold tiara with center ruby-pink octagon jewel
  - Thick curled orange plume tail raised high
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

    m_fur = c.make_mat_tex("Donut_Fur", "donut_fur.png", roughness=0.90)
    m_cream = c.make_mat_solid("Donut_Cream", (0.96, 0.78, 0.54, 1.0), roughness=0.94)
    m_pink = c.make_mat_solid("Donut_Pink", (0.92, 0.50, 0.56, 1.0), roughness=0.45)
    m_emerald = c.make_mat_solid(
        "Donut_Emerald",
        (0.12, 0.82, 0.48, 1.0),
        roughness=0.10,
        emission=(0.06, 0.48, 0.25, 1.0),
        emission_strength=0.45,
    )
    m_pupil = c.make_mat_solid("Donut_Pupil", (0.04, 0.06, 0.08, 1.0), roughness=0.08)
    m_glint = c.make_mat_solid("Donut_Glint", (1.0, 1.0, 1.0, 1.0), roughness=0.05, emission=(1.0, 1.0, 1.0, 1.0), emission_strength=1.4)
    m_gold = c.make_mat_solid("Donut_Gold", (0.98, 0.78, 0.20, 1.0), roughness=0.18, metallic=0.94)
    m_gem = c.make_mat_solid(
        "Donut_Gem",
        (0.95, 0.22, 0.52, 1.0),
        roughness=0.12,
        emission=(0.86, 0.14, 0.44, 1.0),
        emission_strength=0.95,
    )

    arm = c.build_armature(
        "Donut_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Body", (0, 0.02, 0.24), (0, -0.10, 0.26), "Root"),
            ("Head", (0, -0.14, 0.30), (0, -0.20, 0.46), "Body"),
            ("Tail1", (0, 0.18, 0.25), (0, 0.29, 0.38), "Body"),
            ("Tail2", (0, 0.29, 0.38), (0, 0.30, 0.52), "Tail1"),
            ("LegFL", (0.095, -0.11, 0.20), (0.095, -0.11, 0.02), "Body"),
            ("LegFR", (-0.095, -0.11, 0.20), (-0.095, -0.11, 0.02), "Body"),
            ("LegBL", (0.10, 0.12, 0.20), (0.10, 0.12, 0.02), "Body"),
            ("LegBR", (-0.10, 0.12, 0.20), (-0.10, 0.12, 0.02), "Body"),
        ],
    )

    objs = []

    def add(obj, bone: str, uv: str = "smart"):
        if uv == "smart":
            c.uv_smart(obj)
        c.skin_part_to_bone(obj, arm, bone)
        objs.append(obj)

    # --- PLUSH PERSIAN BODY ---
    torso = c.make_sphere("Body_Torso", (0, 0.02, 0.255), (0.182, 0.245, 0.165), m_fur, 24, 18)
    add(torso, "Body")
    haunch = c.make_sphere("Body_Haunch", (0, 0.13, 0.245), (0.172, 0.145, 0.155), m_fur, 20, 14)
    add(haunch, "Body")
    # Fluffy layered chest ruff / Persian lion mane
    ruff_main = c.make_sphere("Chest_Ruff", (0, -0.13, 0.26), (0.195, 0.132, 0.155), m_cream, 22, 16)
    add(ruff_main, "Body", uv="none")
    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        ruff_tuft = c.make_sphere(f"Ruff_Tuft_{side}", (sgn * 0.135, -0.15, 0.24), (0.092, 0.088, 0.105), m_cream, 14, 10)
        add(ruff_tuft, "Body", uv="none")

    # --- 4 STUBBY FLUFFY LEGS & PAWS (grounded flush at Z=0!) ---
    for bone, lx, ly in (("LegFL", 0.095, -0.115), ("LegFR", -0.095, -0.115), ("LegBL", 0.105, 0.125), ("LegBR", -0.105, 0.125)):
        leg = c.make_tube(f"{bone}_Leg", [(lx, ly, 0.20), (lx, ly, 0.08), (lx, ly - 0.015, 0.036)], [0.068, 0.056, 0.052], m_fur, sides=16)
        add(leg, bone)
        paw = c.make_sphere(f"{bone}_Paw", (lx, ly - 0.034, 0.036), (0.056, 0.070, 0.036), m_cream, 14, 10)
        add(paw, bone, uv="none")

    # --- ROUND CHUBBY PERSIAN HEAD ---
    head = c.make_sphere("Head_Main", (0, -0.175, 0.395), (0.170, 0.152, 0.145), m_fur, 24, 18)
    add(head, "Head")
    muzzle = c.make_sphere("Muzzle", (0, -0.30, 0.352), (0.068, 0.048, 0.042), m_cream, 16, 12)
    add(muzzle, "Head", uv="none")
    nose = c.make_sphere("Nose", (0, -0.338, 0.368), (0.022, 0.014, 0.015), m_pink, 12, 10)
    add(nose, "Head", uv="none")

    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        # Plush cheek fluff tufts
        cheek = c.make_sphere(f"Cheek_{side}", (sgn * 0.115, -0.228, 0.350), (0.090, 0.072, 0.072), m_cream, 14, 10)
        add(cheek, "Head", uv="none")
        # Tufted ears + pink inner ear
        ear = c.make_cyl(
            f"Ear_{side}",
            (sgn * 0.116, -0.155, 0.518),
            0.056,
            0.008,
            0.115,
            m_fur,
            verts=14,
            rot=(math.radians(-6), math.radians(sgn * -24), 0),
        )
        add(ear, "Head")
        ear_in = c.make_cyl(
            f"EarIn_{side}",
            (sgn * 0.114, -0.176, 0.512),
            0.032,
            0.005,
            0.078,
            m_pink,
            verts=10,
            rot=(math.radians(-8), math.radians(sgn * -24), 0),
        )
        add(ear_in, "Head", uv="none")
        # Glossy emerald eyes + dark vertical pupils + crisp catchlights
        eye = c.make_sphere(f"Eye_{side}", (sgn * 0.068, -0.295, 0.408), (0.040, 0.024, 0.038), m_emerald, 16, 12)
        add(eye, "Head", uv="none")
        pupil = c.make_sphere(f"Pupil_{side}", (sgn * 0.068, -0.313, 0.408), (0.015, 0.010, 0.028), m_pupil, 12, 10)
        add(pupil, "Head", uv="none")
        glint = c.make_sphere(f"Glint_{side}", (sgn * 0.056, -0.320, 0.422), (0.010, 0.006, 0.010), m_glint, 10, 8)
        add(glint, "Head", uv="none")

    # --- 5-POINT JEWELED GOLD TIARA ---
    tiara_band = c.make_torus("Tiara_Band", (0, -0.178, 0.522), 0.088, 0.014, m_gold, rot=(math.radians(-12), 0, 0), major_seg=24, minor_seg=10)
    add(tiara_band, "Head", uv="none")
    for idx in range(-2, 3):
        ang = idx * 0.44
        h = 0.095 if idx == 0 else (0.068 if abs(idx) == 1 else 0.046)
        sx = math.sin(ang) * 0.084
        sy = -0.178 - math.cos(ang) * 0.084
        spike = c.make_cyl(f"Tiara_Spike_{idx}", (sx, sy, 0.525 + h * 0.45), 0.019, 0.004, h, m_gold, verts=8)
        add(spike, "Head", uv="none")
        if idx == 0:
            add(c.make_sphere("Tiara_Tip_C", (sx, sy, 0.525 + h * 0.94), (0.012, 0.012, 0.012), m_gold, 10, 8), "Head", uv="none")
    # Center pink-ruby jewel
    gem = c.make_sphere("Tiara_Gem", (0, -0.268, 0.556), (0.022, 0.014, 0.026), m_gem, 8, 6)
    add(gem, "Head", uv="none")

    # --- LUSH CURLED PLUME TAIL ---
    tail1 = c.make_tube(
        "Tail_Base",
        [(0, 0.21, 0.25), (0, 0.28, 0.31), (0, 0.32, 0.40)],
        [0.068, 0.084, 0.098],
        m_fur,
        sides=16,
    )
    add(tail1, "Tail1")
    tail2 = c.make_tube(
        "Tail_Plume",
        [(0, 0.32, 0.39), (0, 0.30, 0.50), (0, 0.22, 0.575), (0, 0.14, 0.55)],
        [0.098, 0.105, 0.086, 0.048],
        m_fur,
        sides=16,
    )
    add(tail2, "Tail2")
    tail_tip = c.make_sphere("Tail_Tip", (0, 0.12, 0.542), (0.056, 0.062, 0.054), m_cream, 14, 10)
    add(tail_tip, "Tail2", uv="none")

    # --- ANIMATIONS ---
    c.add_action_euler(
        arm,
        "Idle",
        24,
        {
            "Head": [(0, (0, 0, 0)), (12, (4, 0, 4)), (24, (0, 0, 0))],
            "Tail1": [(0, (0, 0, -10)), (12, (0, 0, 10)), (24, (0, 0, -10))],
            "Tail2": [(0, (0, 0, -16)), (12, (0, 0, 16)), (24, (0, 0, -16))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (12, (0, 0, 0.014)), (24, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm,
        "Walk",
        20,
        {
            "LegFL": [(0, (-22, 0, 0)), (10, (22, 0, 0)), (20, (-22, 0, 0))],
            "LegBR": [(0, (-22, 0, 0)), (10, (22, 0, 0)), (20, (-22, 0, 0))],
            "LegFR": [(0, (22, 0, 0)), (10, (-22, 0, 0)), (20, (22, 0, 0))],
            "LegBL": [(0, (22, 0, 0)), (10, (-22, 0, 0)), (20, (22, 0, 0))],
            "Tail1": [(0, (0, 0, -12)), (10, (0, 0, 12)), (20, (0, 0, -12))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (5, (0, 0, 0.025)), (10, (0, 0, 0)), (15, (0, 0, 0.025)), (20, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm,
        "Attack",
        16,
        {
            "Body": [(0, (0, 0, 0)), (6, (-14, 0, 0)), (11, (6, 0, 0)), (16, (0, 0, 0))],
            "Head": [(0, (0, 0, 0)), (6, (-18, 0, 0)), (16, (0, 0, 0))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (6, (0, 0, 0.08)), (16, (0, 0, 0))]},
    )

    c.ground_and_export_glb("donut.glb", arm, objs)


if __name__ == "__main__":
    build()
