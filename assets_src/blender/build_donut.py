"""Build charming CARTOON Princess Donut (velvety smooth plush Persian show cat, ZERO bumpy noise!)
-> public/models/donut.glb
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_fur = c.make_mat_tex("Donut_Fur", "donut_fur.png", roughness=0.72, normal_strength=0.0, use_vertex_ao=False)
    m_cream = c.make_mat_solid("Donut_Cream", (0.99, 0.88, 0.68, 1.0), roughness=0.80)
    m_pink = c.make_mat_solid("Donut_Pink", (0.96, 0.56, 0.62, 1.0), roughness=0.38)
    m_emerald = c.make_mat_solid("Donut_Emerald", (0.12, 0.88, 0.50, 1.0), roughness=0.05, emission=(0.06, 0.52, 0.28, 1.0), emission_strength=0.45)
    m_pupil = c.make_mat_solid("Donut_Pupil", (0.04, 0.05, 0.08, 1.0), roughness=0.05)
    m_glint = c.make_mat_solid("Donut_Glint", (1.0, 1.0, 1.0, 1.0), roughness=0.04, emission=(1.0, 1.0, 1.0, 1.0), emission_strength=1.6)
    m_gold = c.make_mat_solid("Donut_Gold", (1.0, 0.82, 0.20, 1.0), roughness=0.14, metallic=0.95)
    m_gem = c.make_mat_solid("Donut_Gem", (0.98, 0.22, 0.56, 1.0), roughness=0.08, emission=(0.90, 0.14, 0.46, 1.0), emission_strength=1.1)

    arm = c.build_armature(
        "Donut_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Body", (0, 0.04, 0.24), (0, -0.14, 0.26), "Root"),
            ("Head", (0, -0.15, 0.31), (0, -0.22, 0.47), "Body"),
            ("Tail1", (0, 0.20, 0.25), (0, 0.30, 0.40), "Body"),
            ("Tail2", (0, 0.30, 0.40), (0, 0.22, 0.56), "Tail1"),
            ("LegFL", (0.095, -0.115, 0.20), (0.095, -0.115, 0.02), "Body"),
            ("LegFR", (-0.095, -0.115, 0.20), (-0.095, -0.115, 0.02), "Body"),
            ("LegBL", (0.105, 0.125, 0.20), (0.105, 0.125, 0.02), "Body"),
            ("LegBR", (-0.105, 0.125, 0.20), (-0.105, 0.125, 0.02), "Body"),
        ],
    )

    parts = [
        c.make_sphere("D_Torso", (0, 0.02, 0.25), (0.175, 0.24, 0.16), m_fur, 22, 16),
        c.make_sphere("D_Haunch", (0, 0.13, 0.24), (0.165, 0.14, 0.15), m_fur, 18, 12),
        c.make_sphere("D_Ruff", (0, -0.13, 0.265), (0.185, 0.128, 0.15), m_fur, 20, 14),
        c.make_sphere("D_Head", (0, -0.18, 0.395), (0.168, 0.148, 0.142), m_fur, 22, 16),
        c.make_sphere("D_CheekL", (0.104, -0.225, 0.348), (0.082, 0.064, 0.066), m_fur, 16, 10),
        c.make_sphere("D_CheekR", (-0.104, -0.225, 0.348), (0.082, 0.064, 0.066), m_fur, 16, 10),
        c.make_sphere("D_Muzzle", (0, -0.298, 0.352), (0.066, 0.046, 0.042), m_fur, 16, 10),
        c.make_cyl("D_EarL", (0.116, -0.158, 0.515), 0.056, 0.010, 0.112, m_fur, verts=14, rot=(math.radians(-6), math.radians(-24), 0)),
        c.make_cyl("D_EarR", (-0.116, -0.158, 0.515), 0.056, 0.010, 0.112, m_fur, verts=14, rot=(math.radians(-6), math.radians(24), 0)),
        c.make_tube("D_Tail", [(0, 0.20, 0.25), (0, 0.29, 0.33), (0, 0.32, 0.44), (0, 0.27, 0.54), (0, 0.18, 0.57)], [0.066, 0.088, 0.104, 0.098, 0.062], m_fur, sides=16),
    ]
    for lx, ly in ((0.095, -0.115), (-0.095, -0.115), (0.105, 0.125), (-0.105, 0.125)):
        parts.append(c.make_tube(f"D_Leg_{lx:.2f}_{ly:.2f}", [(lx, ly, 0.20), (lx, ly, 0.08), (lx, ly - 0.02, 0.036)], [0.066, 0.054, 0.052], m_fur, sides=14))
        parts.append(c.make_sphere(f"D_Paw_{lx:.2f}_{ly:.2f}", (lx, ly - 0.036, 0.034), (0.056, 0.072, 0.036), m_fur, 14, 10))

    fused = c.voxel_fuse(parts, "Donut_Seamless", m_fur, voxel_size=0.009, smooth_iters=8, target_faces=5800)
    c.skin_by_distance(fused, arm, k=3, sharpness=4.5)
    objs = [fused]

    # Velvet cream chest bib & cute pink nose
    ruff_front = c.make_sphere("Chest_Fluff_Soft", (0, -0.222, 0.236), (0.122, 0.058, 0.095), m_cream, 16, 12)
    c.skin_part_to_bone(ruff_front, arm, "Body")
    objs.append(ruff_front)
    nose = c.make_sphere("Nose", (0, -0.348, 0.365), (0.022, 0.015, 0.015), m_pink, 12, 10)
    c.skin_part_to_bone(nose, arm, "Head")
    objs.append(nose)

    # Big adorable expressive cartoon emerald eyes + dual catchlights!
    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        ein = c.make_cyl(f"EarIn_{side}", (sgn * 0.114, -0.184, 0.510), 0.032, 0.006, 0.074, m_pink, verts=12, rot=(math.radians(-8), math.radians(sgn * -24), 0))
        eye = c.make_sphere(f"Eye_{side}", (sgn * 0.066, -0.320, 0.410), (0.044, 0.026, 0.042), m_emerald, 16, 12)
        pup = c.make_sphere(f"Pupil_{side}", (sgn * 0.066, -0.342, 0.410), (0.018, 0.010, 0.030), m_pupil, 12, 10)
        gl1 = c.make_sphere(f"Glint1_{side}", (sgn * 0.052, -0.350, 0.426), (0.012, 0.007, 0.012), m_glint, 10, 8)
        gl2 = c.make_sphere(f"Glint2_{side}", (sgn * 0.075, -0.348, 0.396), (0.006, 0.004, 0.006), m_glint, 8, 6)
        for fo in (ein, eye, pup, gl1, gl2):
            c.skin_part_to_bone(fo, arm, "Head")
            objs.append(fo)

    tiara_band = c.make_torus("Tiara_Band", (0, -0.178, 0.522), 0.088, 0.013, m_gold, rot=(math.radians(-12), 0, 0), major_seg=26, minor_seg=10)
    c.skin_part_to_bone(tiara_band, arm, "Head")
    objs.append(tiara_band)
    for idx in range(-2, 3):
        ang = idx * 0.44
        h = 0.095 if idx == 0 else (0.068 if abs(idx) == 1 else 0.046)
        sx, sy = math.sin(ang) * 0.084, -0.178 - math.cos(ang) * 0.084
        sp = c.make_cyl(f"Tiara_Spike_{idx}", (sx, sy, 0.525 + h * 0.45), 0.018, 0.004, h, m_gold, verts=8)
        c.skin_part_to_bone(sp, arm, "Head")
        objs.append(sp)
        if idx == 0:
            tip = c.make_sphere("Tiara_Tip_C", (sx, sy, 0.525 + h * 0.94), (0.012, 0.012, 0.012), m_gold, 10, 8)
            c.skin_part_to_bone(tip, arm, "Head")
            objs.append(tip)
    gem = c.make_sphere("Tiara_Gem", (0, -0.268, 0.556), (0.022, 0.014, 0.026), m_gem, 10, 8)
    c.skin_part_to_bone(gem, arm, "Head")
    objs.append(gem)

    c.add_action_euler(
        arm, "Idle", 24,
        {
            "Head": [(0, (0, 0, 0)), (12, (4, 0, 4)), (24, (0, 0, 0))],
            "Tail1": [(0, (0, 0, -10)), (12, (0, 0, 10)), (24, (0, 0, -10))],
            "Tail2": [(0, (0, 0, -14)), (12, (0, 0, 14)), (24, (0, 0, -14))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (12, (0, 0, 0.014)), (24, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm, "Walk", 20,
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
        arm, "Attack", 16,
        {
            "Body": [(0, (0, 0, 0)), (6, (-14, 0, 0)), (11, (6, 0, 0)), (16, (0, 0, 0))],
            "Head": [(0, (0, 0, 0)), (6, (-18, 0, 0)), (16, (0, 0, 0))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (6, (0, 0, 0.08)), (16, (0, 0, 0))]},
    )

    c.ground_and_export_glb("donut.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
