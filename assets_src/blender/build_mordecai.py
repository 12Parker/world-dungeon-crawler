"""Build charming CARTOON Mordecai (upright rat-kin guild scholar, arms naturally holding Ledger!)
-> public/models/mordecai.glb
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_fur = c.make_mat_tex("Mordecai_Fur", "mordecai_fur.png", roughness=0.72, normal_strength=0.0, use_vertex_ao=False)
    m_vest = c.make_mat_tex("Mordecai_Vest", "mordecai_vest.png", roughness=0.68, normal_strength=0.0, use_vertex_ao=False)
    m_pants = c.make_mat_solid("Mordecai_Pants", (0.20, 0.19, 0.22, 1.0), roughness=0.80)
    m_pink = c.make_mat_solid("Mordecai_Pink", (0.90, 0.62, 0.64, 1.0), roughness=0.52)
    m_gold = c.make_mat_solid("Mordecai_Gold", (0.98, 0.78, 0.22, 1.0), roughness=0.18, metallic=0.92)
    m_eye = c.make_mat_solid("Mordecai_Eye", (0.06, 0.06, 0.09, 1.0), roughness=0.06)
    m_glint = c.make_mat_solid("Mordecai_Glint", (1.0, 1.0, 1.0, 1.0), roughness=0.04, emission=(1.0, 1.0, 1.0, 1.0), emission_strength=1.5)
    m_ledger = c.make_mat_tex("Mordecai_Ledger", "carl_leather.png", roughness=0.52, normal_strength=0.35)
    m_page = c.make_mat_solid("Mordecai_Page", (0.96, 0.92, 0.80, 1.0), roughness=0.82)
    m_lens = c.make_mat_solid("Mordecai_Lens", (0.78, 0.92, 1.0, 1.0), roughness=0.06)

    # Arms built naturally IN FRONT holding Ledger & Quill — ZERO sideways A-pose!
    arm = c.build_armature(
        "Mordecai_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Spine", (0, 0, 0.44), (0, 0, 0.86), "Root"),
            ("Head", (0, -0.02, 0.88), (0, -0.04, 1.24), "Spine"),
            ("ArmL", (0.19, 0.0, 0.80), (0.22, -0.24, 0.64), "Spine"),
            ("ArmR", (-0.19, 0.0, 0.80), (-0.21, -0.24, 0.72), "Spine"),
            ("Tail1", (0, 0.14, 0.42), (0, 0.36, 0.28), "Spine"),
            ("Tail2", (0, 0.36, 0.28), (0.14, 0.54, 0.12), "Tail1"),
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

    torso = c.make_tube("Vest_Torso", [(0, 0.02, 0.42), (0, 0.0, 0.62), (0, -0.02, 0.84)], [0.195, 0.212, 0.172], m_vest, sides=24, flatten_x=1.08, flatten_y=0.88)
    c.apply_subsurf(torso, 1)
    add(torso, "Spine", uv="cyl")
    add(c.make_torus("Belt", (0, 0.0, 0.50), 0.184, 0.022, m_ledger, major_seg=24, minor_seg=8), "Spine")
    add(c.make_box("Buckle", (0, -0.196, 0.50), (0.062, 0.024, 0.052), m_gold, bevel=0.008), "Spine")
    for bz in (0.60, 0.70, 0.79):
        add(c.make_sphere(f"Button_{bz:.2f}", (0, -0.186, bz), (0.015, 0.011, 0.015), m_gold, 10, 8), "Spine")

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        leg = c.make_tube(f"Leg_{side}", [(sgn * 0.11, 0, 0.44), (sgn * 0.115, 0.01, 0.22), (sgn * 0.115, 0.02, 0.06)], [0.088, 0.068, 0.050], m_pants, sides=16)
        add(leg, "Spine")
        add(c.make_box(f"Foot_{side}", (sgn * 0.115, -0.045, 0.032), (0.084, 0.155, 0.064), m_pink, bevel=0.024), "Spine")

    head_parts = [
        c.make_sphere("H_Skull", (0, 0.0, 1.01), (0.148, 0.155, 0.138), m_fur, 22, 16),
        c.make_tube("H_Snout", [(0, -0.09, 0.975), (0, -0.22, 0.962), (0, -0.32, 0.955)], [0.096, 0.064, 0.032], m_fur, sides=16),
    ]
    rat_head = c.voxel_fuse(head_parts, "Mordecai_Head", m_fur, voxel_size=0.010, smooth_iters=7, target_faces=2800)
    add(rat_head, "Head")
    add(c.make_sphere("Nose", (0, -0.332, 0.960), (0.030, 0.024, 0.022), m_pink, 12, 10), "Head")

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        add(c.make_cyl(f"Ear_{side}", (sgn * 0.148, 0.042, 1.152), 0.088, 0.088, 0.024, m_fur, verts=20, rot=(math.radians(78), 0, math.radians(-22 * sgn))), "Head")
        add(c.make_cyl(f"EarIn_{side}", (sgn * 0.148, 0.026, 1.152), 0.062, 0.062, 0.016, m_pink, verts=18, rot=(math.radians(78), 0, math.radians(-22 * sgn))), "Head")
        add(c.make_sphere(f"Eye_{side}", (sgn * 0.064, -0.142, 1.042), (0.026, 0.020, 0.026), m_eye, 12, 10), "Head")
        add(c.make_sphere(f"Glint_{side}", (sgn * 0.058, -0.158, 1.050), (0.008, 0.005, 0.008), m_glint, 8, 6), "Head")
        add(c.make_torus(f"SpecRim_{side}", (sgn * 0.058, -0.188, 1.032), 0.038, 0.006, m_gold, rot=(math.radians(82), 0, 0), major_seg=22, minor_seg=8), "Head")
        add(c.make_cyl(f"SpecLens_{side}", (sgn * 0.058, -0.188, 1.032), 0.033, 0.033, 0.005, m_lens, verts=18, rot=(math.radians(82), 0, 0)), "Head")
    add(c.make_box("SpecBridge", (0, -0.192, 1.035), (0.044, 0.009, 0.009), m_gold, bevel=0.002), "Head")

    arm_l = c.make_tube("Arm_L", [(0.19, 0.0, 0.80), (0.24, -0.10, 0.67), (0.20, -0.24, 0.65)], [0.062, 0.052, 0.042], m_fur, sides=14)
    add(arm_l, "ArmL")
    add(c.make_sphere("Hand_L", (0.20, -0.26, 0.65), (0.040, 0.042, 0.036), m_pink, 12, 10), "ArmL")
    add(c.make_box("Guild_Ledger", (0.21, -0.29, 0.72), (0.19, 0.058, 0.25), m_ledger, rot=(math.radians(24), math.radians(-14), math.radians(18)), bevel=0.008), "ArmL", uv="smart")
    add(c.make_box("Ledger_Pages", (0.215, -0.292, 0.725), (0.172, 0.042, 0.232), m_page, rot=(math.radians(24), math.radians(-14), math.radians(18)), bevel=0.003), "ArmL")
    add(c.make_box("Ledger_Gold", (0.125, -0.275, 0.715), (0.024, 0.064, 0.255), m_gold, rot=(math.radians(24), math.radians(-14), math.radians(18)), bevel=0.004), "ArmL")

    arm_r = c.make_tube("Arm_R", [(-0.19, 0.0, 0.80), (-0.25, -0.10, 0.69), (-0.20, -0.24, 0.74)], [0.062, 0.052, 0.042], m_fur, sides=14)
    add(arm_r, "ArmR")
    add(c.make_sphere("Hand_R", (-0.20, -0.26, 0.75), (0.040, 0.042, 0.036), m_pink, 12, 10), "ArmR")
    add(c.make_cyl("Quill", (-0.18, -0.29, 0.82), 0.008, 0.002, 0.22, m_page, verts=8, rot=(math.radians(-22), math.radians(26), 0)), "ArmR")

    t1 = c.make_tube("Tail_1", [(0, 0.14, 0.44), (0, 0.28, 0.34), (0.05, 0.40, 0.20)], [0.036, 0.026, 0.018], m_pink, sides=12)
    add(t1, "Tail1")
    t2 = c.make_tube("Tail_2", [(0.05, 0.39, 0.20), (0.14, 0.50, 0.10), (0.24, 0.52, 0.03)], [0.018, 0.013, 0.006], m_pink, sides=10)
    add(t2, "Tail2")

    c.add_action_euler(
        arm, "Idle", 32,
        {
            "Spine": [(0, (0, 0, 0)), (16, (3, 0, 0)), (32, (0, 0, 0))],
            "Head": [(0, (4, -6, 0)), (16, (-4, 8, 0)), (32, (4, -6, 0))],
            "ArmR": [(0, (0, 0, 0)), (16, (-10, 0, 6)), (32, (0, 0, 0))],
            "Tail1": [(0, (0, 0, -10)), (16, (0, 0, 10)), (32, (0, 0, -10))],
        },
    )

    c.ground_and_export_glb("mordecai.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
