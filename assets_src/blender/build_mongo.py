"""Build sleek stylized CARTOON Mongo (Pixar/Spyro feathered turquoise Velociraptor, ZERO bumpy noise!)
-> public/models/mongo.glb
"""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_scale = c.make_mat_tex("Mongo_Scale", "mongo_scales.png", roughness=0.42, normal_strength=0.0, use_vertex_ao=False)
    m_crest = c.make_mat_solid("Mongo_Crest", (0.14, 0.78, 0.84, 1.0), roughness=0.48)
    m_claw = c.make_mat_solid("Mongo_Claw", (0.10, 0.12, 0.15, 1.0), roughness=0.22)
    m_eye = c.make_mat_solid("Mongo_Eye", (1.0, 0.78, 0.14, 1.0), roughness=0.06, emission=(0.72, 0.48, 0.04, 1.0), emission_strength=0.45)
    m_pupil = c.make_mat_solid("Mongo_Pupil", (0.04, 0.04, 0.05, 1.0), roughness=0.06)
    m_glint = c.make_mat_solid("Mongo_Glint", (1.0, 1.0, 1.0, 1.0), roughness=0.04, emission=(1.0, 1.0, 1.0, 1.0), emission_strength=1.5)
    m_tooth = c.make_mat_solid("Mongo_Tooth", (0.98, 0.96, 0.90, 1.0), roughness=0.25)
    m_collar = c.make_mat_solid("Mongo_Collar", (0.86, 0.12, 0.16, 1.0), roughness=0.40)
    m_spike = c.make_mat_solid("Mongo_Spike", (0.90, 0.92, 0.96, 1.0), roughness=0.16, metallic=0.94)

    arm = c.build_armature(
        "Mongo_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Body", (0, 0.06, 0.72), (0, -0.28, 0.80), "Root"),
            ("Neck", (0, -0.26, 0.80), (0, -0.50, 1.06), "Body"),
            ("Head", (0, -0.50, 1.06), (0, -0.88, 1.07), "Neck"),
            ("Jaw", (0, -0.56, 1.00), (0, -0.84, 0.96), "Head"),
            ("Tail1", (0, 0.24, 0.72), (0, 0.76, 0.78), "Body"),
            ("Tail2", (0, 0.76, 0.78), (0, 1.46, 0.86), "Tail1"),
            ("LegL", (0.14, 0.04, 0.70), (0.17, -0.08, 0.36), "Body"),
            ("ShinL", (0.17, -0.08, 0.36), (0.17, 0.02, 0.05), "LegL"),
            ("LegR", (-0.14, 0.04, 0.70), (-0.17, -0.08, 0.36), "Body"),
            ("ShinR", (-0.17, -0.08, 0.36), (-0.17, 0.02, 0.05), "LegR"),
            ("ArmL", (0.15, -0.22, 0.72), (0.18, -0.40, 0.56), "Body"),
            ("ArmR", (-0.15, -0.22, 0.72), (-0.18, -0.40, 0.56), "Body"),
        ],
    )

    parts = [
        c.make_tube("M_Torso", [(0, 0.32, 0.70), (0, 0.08, 0.72), (0, -0.18, 0.76), (0, -0.32, 0.82)], [0.155, 0.215, 0.195, 0.145], m_scale, sides=20, flatten_x=0.88, flatten_y=1.08),
        c.make_tube("M_Neck", [(0, -0.28, 0.79), (0, -0.38, 0.90), (0, -0.46, 1.01), (0, -0.52, 1.09)], [0.142, 0.114, 0.098, 0.096], m_scale, sides=18),
        c.make_sphere("M_Cranium", (0, -0.55, 1.09), (0.114, 0.142, 0.106), m_scale, 20, 14),
        c.make_tube("M_Snout", [(0, -0.60, 1.09), (0, -0.76, 1.06), (0, -0.92, 1.045)], [0.096, 0.072, 0.048], m_scale, sides=18, flatten_x=0.90, flatten_y=1.02),
        c.make_tube("M_Tail", [(0, 0.24, 0.70), (0, 0.58, 0.74), (0, 0.96, 0.79), (0, 1.48, 0.86)], [0.148, 0.104, 0.066, 0.024], m_scale, sides=18),
    ]
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        parts.append(c.make_tube(f"M_Thigh_{side}", [(sgn * 0.13, 0.05, 0.70), (sgn * 0.18, -0.02, 0.50), (sgn * 0.17, -0.09, 0.36)], [0.125, 0.108, 0.066], m_scale, sides=16))
        parts.append(c.make_tube(f"M_Shin_{side}", [(sgn * 0.17, -0.09, 0.36), (sgn * 0.17, 0.05, 0.22), (sgn * 0.17, -0.01, 0.05)], [0.062, 0.054, 0.040], m_scale, sides=14))
        parts.append(c.make_tube(f"M_Arm_{side}", [(sgn * 0.14, -0.22, 0.72), (sgn * 0.18, -0.32, 0.61), (sgn * 0.17, -0.44, 0.56)], [0.056, 0.042, 0.030], m_scale, sides=12))
        for tx_off in (-0.045, 0.0, 0.045):
            parts.append(c.make_box(f"M_Toe_{side}_{tx_off:.2f}", (sgn * 0.17 + tx_off, -0.08, 0.022), (0.036, 0.14, 0.044), m_scale, bevel=0.014))

    fused = c.voxel_fuse(parts, "Mongo_Seamless", m_scale, voxel_size=0.014, smooth_iters=8, target_faces=6200)
    c.skin_by_distance(fused, arm, k=3, sharpness=4.2)
    objs = [fused]

    jaw = c.make_tube("Lower_Jaw", [(0, -0.56, 1.01), (0, -0.74, 0.985), (0, -0.87, 0.985)], [0.064, 0.048, 0.028], m_scale, sides=14, flatten_x=0.92, flatten_y=0.68)
    c.uv_smart(jaw)
    c.skin_part_to_bone(jaw, arm, "Jaw")
    objs.append(jaw)

    collar_ring = c.make_torus("Spiked_Collar", (0, -0.38, 0.90), 0.118, 0.024, m_collar, rot=(math.radians(48), 0, 0), major_seg=26, minor_seg=10)
    c.skin_part_to_bone(collar_ring, arm, "Neck")
    objs.append(collar_ring)
    for si in range(6):
        ang = (si / 6.0) * math.tau
        lx, ly = math.cos(ang) * 0.140, math.sin(ang) * 0.140
        rx, rz = math.cos(math.radians(48)), math.sin(math.radians(48))
        spike = c.make_cyl(f"Collar_Spike_{si}", (lx, -0.38 + ly * rx, 0.90 + ly * rz), 0.015, 0.002, 0.048, m_spike, verts=8, rot=(math.radians(48) + math.atan2(ly, 0.01), -math.atan2(lx, 0.01), 0))
        c.skin_part_to_bone(spike, arm, "Neck")
        objs.append(spike)

    for fi in range(6):
        fy, fz, fh = -0.52 + fi * 0.056, 1.195 - fi * 0.028, 0.16 - fi * 0.014
        blade = c.make_cyl(f"Crest_{fi}", (0, fy, fz), 0.032, 0.006, fh, m_crest, verts=8, rot=(math.radians(52 + fi * 4), 0, 0))
        c.skin_part_to_bone(blade, arm, "Head" if fi < 3 else "Neck")
        objs.append(blade)

    for sgn in (-1, 1):
        fan = c.make_sphere(f"Tail_Fan_{sgn}", (sgn * 0.038, 1.38, 0.855), (0.046, 0.18, 0.018), m_crest, 12, 8, rot=(0, 0, math.radians(-12 * sgn)))
        c.skin_part_to_bone(fan, arm, "Tail2")
        objs.append(fan)

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        eye = c.make_sphere(f"Eye_{side}", (sgn * 0.078, -0.625, 1.128), (0.028, 0.034, 0.030), m_eye, 14, 10)
        pup = c.make_sphere(f"Pupil_{side}", (sgn * 0.098, -0.632, 1.128), (0.010, 0.011, 0.022), m_pupil, 10, 8)
        gl = c.make_sphere(f"Glint_{side}", (sgn * 0.104, -0.639, 1.138), (0.005, 0.006, 0.006), m_glint, 8, 6)
        sickle = c.make_cyl(f"SickleClaw_{side}", (sgn * 0.12, -0.14, 0.075), 0.022, 0.003, 0.125, m_claw, verts=8, rot=(math.radians(-62), 0, 0))
        for eo in (eye, pup, gl):
            c.skin_part_to_bone(eo, arm, "Head")
            objs.append(eo)
        c.skin_part_to_bone(sickle, arm, f"Shin{side}")
        objs.append(sickle)
        for ti in range(4):
            t_m = c.make_cyl(f"Tooth_{side}_{ti}", (sgn * (0.052 - ti * 0.006), -0.68 - ti * 0.048, 1.018), 0.010, 0.002, 0.030, m_tooth, verts=6, rot=(math.pi, 0, 0))
            c.skin_part_to_bone(t_m, arm, "Head")
            objs.append(t_m)
        for ci in (-0.015, 0.0, 0.015):
            cl = c.make_cyl(f"HandClaw_{side}_{ci:.2f}", (sgn * 0.17 + ci, -0.48, 0.535), 0.010, 0.002, 0.055, m_claw, verts=6, rot=(math.radians(120), 0, 0))
            c.skin_part_to_bone(cl, arm, f"Arm{side}")
            objs.append(cl)

    c.add_action_euler(
        arm, "Idle", 24,
        {
            "Neck": [(0, (0, 0, 0)), (12, (6, 0, 0)), (24, (0, 0, 0))],
            "Head": [(0, (0, 0, 0)), (12, (-5, 4, 0)), (24, (0, 0, 0))],
            "Jaw": [(0, (0, 0, 0)), (12, (-8, 0, 0)), (24, (0, 0, 0))],
            "Tail1": [(0, (0, 0, -6)), (12, (0, 0, 6)), (24, (0, 0, -6))],
            "Tail2": [(0, (0, 0, -10)), (12, (0, 0, 10)), (24, (0, 0, -10))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (12, (0, 0, -0.025)), (24, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm, "Walk", 20,
        {
            "Body": [(0, (8, 0, 0)), (10, (12, 0, 0)), (20, (8, 0, 0))],
            "LegL": [(0, (-34, 0, 0)), (10, (28, 0, 0)), (20, (-34, 0, 0))],
            "LegR": [(0, (28, 0, 0)), (10, (-34, 0, 0)), (20, (28, 0, 0))],
            "Tail1": [(0, (0, 0, -8)), (10, (0, 0, 8)), (20, (0, 0, -8))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (5, (0, 0, 0.055)), (10, (0, 0, 0)), (15, (0, 0, 0.055)), (20, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm, "Attack", 16,
        {
            "Body": [(0, (0, 0, 0)), (5, (-16, 0, 0)), (10, (22, 0, 0)), (16, (0, 0, 0))],
            "Jaw": [(0, (0, 0, 0)), (6, (-26, 0, 0)), (10, (4, 0, 0)), (16, (0, 0, 0))],
        },
    )
    c.add_action_euler(arm, "Hit", 12, {"Body": [(0, (0, 0, 0)), (4, (-16, 0, 0)), (12, (0, 0, 0))]})

    c.ground_and_export_glb("mongo.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
