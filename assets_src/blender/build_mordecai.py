"""Build studio-grade Mordecai (upright rat-kin scholar) from MakeHuman CC0 body +
seamless Voxel-Remeshed rat-kin head + shell-extracted burgundy guild waistcoat + PBR + AO
-> public/models/mordecai.glb
"""
from __future__ import annotations

import math
import os
import sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402
import mh_loader as mh  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_fur = c.make_mat_tex("Mordecai_Fur", "mordecai_fur.png", roughness=0.76, normal_strength=0.95, use_vertex_ao=True)
    m_vest = c.make_mat_tex("Mordecai_Vest", "mordecai_vest.png", roughness=0.74, normal_strength=0.85, use_vertex_ao=True)
    m_pants = c.make_mat_solid("Mordecai_Pants", (0.14, 0.13, 0.13, 1.0), roughness=0.84)
    m_pink = c.make_mat_solid("Mordecai_Pink", (0.80, 0.54, 0.56, 1.0), roughness=0.56)
    m_gold = c.make_mat_solid("Mordecai_Gold", (0.94, 0.74, 0.24, 1.0), roughness=0.20, metallic=0.94)
    m_eye = c.make_mat_solid("Mordecai_Eye", (0.06, 0.06, 0.08, 1.0), roughness=0.08)
    m_ledger = c.make_mat_tex("Mordecai_Ledger", "carl_leather.png", roughness=0.50, normal_strength=0.85)
    m_page = c.make_mat_solid("Mordecai_Page", (0.93, 0.88, 0.75, 1.0), roughness=0.88)
    m_lens = c.make_mat_solid("Mordecai_Lens", (0.76, 0.90, 0.98, 1.0), roughness=0.06)

    # Compact humanoid scholar body (mask human head above neck base — replaced with seamless sculpted rat-kin head!)
    arm, body, joints = mh.load_mh_character(
        "Mordecai",
        target_height=1.34,
        morphs=[("caucasian-male-young.target", 0.5), ("universal-male-young-minmuscle-minweight.target", 0.35)],
        skin_mat=m_fur,
        face_filter=lambda pt, _g: pt.z < 1.13,
        decimate_ratio=0.52,
    )
    c.bake_vertex_ao(body, distance=0.20, floor_val=0.60)
    objs = [body]

    pelvis_z = joints["joint-pelvis"].z
    sp4_z = joints["joint-spine-4"].z
    sp1_z = joints["joint-spine-1"].z
    head_c = joints["joint-head"]

    # Shell-extracted burgundy guild waistcoat + dark tailored trousers
    vest = mh.extract_clothing_shell(
        body, arm, "Mordecai_Vest",
        lambda p, _n: (sp4_z - 0.02) <= p.z <= (sp1_z + 0.04) and abs(p.x) < 0.21,
        m_vest, offset=0.015, thickness=0.010, uv_mode="cyl",
    )
    c.bake_vertex_ao(vest, distance=0.18, floor_val=0.60)
    objs.append(vest)

    pants = mh.extract_clothing_shell(
        body, arm, "Mordecai_Pants",
        lambda p, _n: 0.14 <= p.z <= (sp4_z + 0.02) and abs(p.x) < 0.22,
        m_pants, offset=0.010, thickness=0.008, uv_mode="smart",
    )
    objs.append(pants)

    # Brass buttons down front of waistcoat
    for bz in (sp4_z + 0.07, sp4_z + 0.15, sp4_z + 0.23):
        btn = c.make_sphere(f"Btn_{bz:.2f}", (0, -0.132, bz), (0.011, 0.009, 0.011), m_gold, 10, 8)
        c.skin_part_to_bone(btn, arm, "Chest")
        objs.append(btn)

    # --- SEAMLESS VOXEL-REMESHED RAT-KIN HEAD ---
    hz = head_c.z + 0.055
    head_parts = [
        c.make_sphere("RH_Skull", (0, 0.005, hz), (0.112, 0.128, 0.106), m_fur, 22, 16),
        c.make_tube("RH_Snout", [(0, -0.06, hz - 0.02), (0, -0.185, hz - 0.028), (0, -0.265, hz - 0.032)], [0.078, 0.050, 0.024], m_fur, sides=16),
        c.make_sphere("RH_Jaw", (0, -0.11, hz - 0.056), (0.064, 0.088, 0.044), m_fur, 16, 10),
        c.make_sphere("RH_Neck", (0, 0.0, hz - 0.095), (0.064, 0.068, 0.068), m_fur, 16, 10),
    ]
    rat_head = c.voxel_fuse(head_parts, "Mordecai_RatHead", m_fur, voxel_size=0.007, smooth_iters=4, target_faces=3600)
    c.bake_vertex_ao(rat_head, distance=0.14, floor_val=0.60)
    c.skin_part_to_bone(rat_head, arm, "Head")
    objs.append(rat_head)

    nose = c.make_sphere("Mordecai_Nose", (0, -0.275, hz - 0.026), (0.022, 0.018, 0.018), m_pink, 12, 10)
    c.skin_part_to_bone(nose, arm, "Head")
    objs.append(nose)

    for side, sgn in (("L", 1.0), ("R", -1.0)):
        ear = c.make_cyl(f"MEar_{side}", (sgn * 0.115, 0.032, hz + 0.115), 0.074, 0.074, 0.020, m_fur, verts=20, rot=(math.radians(78), 0, math.radians(-24 * sgn)))
        ear_in = c.make_cyl(f"MEarIn_{side}", (sgn * 0.115, 0.020, hz + 0.115), 0.052, 0.052, 0.014, m_pink, verts=18, rot=(math.radians(78), 0, math.radians(-24 * sgn)))
        eye = c.make_sphere(f"MEye_{side}", (sgn * 0.052, -0.112, hz + 0.022), (0.018, 0.016, 0.018), m_eye, 12, 10)
        rim = c.make_torus(f"MSpecRim_{side}", (sgn * 0.048, -0.148, hz + 0.012), 0.029, 0.0045, m_gold, rot=(math.radians(82), 0, 0), major_seg=22, minor_seg=8)
        lens = c.make_cyl(f"MSpecLens_{side}", (sgn * 0.048, -0.148, hz + 0.012), 0.025, 0.025, 0.004, m_lens, verts=18, rot=(math.radians(82), 0, 0))
        for eo in (ear, ear_in, eye, rim, lens):
            c.skin_part_to_bone(eo, arm, "Head")
            objs.append(eo)
    bridge = c.make_box("MSpecBridge", (0, -0.152, hz + 0.015), (0.038, 0.007, 0.007), m_gold, bevel=0.002)
    c.skin_part_to_bone(bridge, arm, "Head")
    objs.append(bridge)

    # Guild Ledger in left hand + Quill in right hand
    hl = joints["joint-l-hand"]
    hr = joints["joint-r-hand"]
    ledger = c.make_box("Guild_Ledger", (hl.x, hl.y - 0.03, hl.z + 0.02), (0.16, 0.048, 0.22), m_ledger, rot=(math.radians(20), math.radians(-16), math.radians(18)), bevel=0.008)
    pages = c.make_box("Ledger_Pages", (hl.x + 0.004, hl.y - 0.032, hl.z + 0.024), (0.146, 0.034, 0.204), m_page, rot=(math.radians(20), math.radians(-16), math.radians(18)), bevel=0.003)
    spine_g = c.make_box("Ledger_Gold", (hl.x - 0.072, hl.y - 0.018, hl.z + 0.018), (0.020, 0.054, 0.226), m_gold, rot=(math.radians(20), math.radians(-16), math.radians(18)), bevel=0.004)
    for lo in (ledger, pages, spine_g):
        c.uv_smart(lo)
        c.skin_part_to_bone(lo, arm, "Hand_L")
        objs.append(lo)

    quill = c.make_cyl("Quill", (hr.x, hr.y - 0.05, hr.z + 0.07), 0.006, 0.002, 0.19, m_page, verts=8, rot=(math.radians(-26), math.radians(24), 0))
    c.skin_part_to_bone(quill, arm, "Hand_R")
    objs.append(quill)

    # Smooth curved pink rat tail
    tail = c.make_tube(
        "Mordecai_Tail",
        [(0, 0.09, pelvis_z - 0.04), (0, 0.25, pelvis_z - 0.14), (0.09, 0.42, pelvis_z - 0.30), (0.20, 0.48, 0.05)],
        [0.030, 0.022, 0.015, 0.006],
        m_pink, sides=14,
    )
    c.skin_part_to_bone(tail, arm, "Pelvis")
    objs.append(tail)

    c.add_action_euler(
        arm, "Idle", 32,
        {
            "Chest": [(0, (4, 0, 0)), (16, (7, 0, 0)), (32, (4, 0, 0))],
            "Head": [(0, (4, -8, 0)), (16, (-4, 8, 0)), (32, (4, -8, 0))],
            "UpperArm_L": [(0, (-34, 24, -18)), (16, (-38, 24, -18)), (32, (-34, 24, -18))],
            "Forearm_L": [(0, (-56, 0, 22)), (32, (-56, 0, 22))],
            "UpperArm_R": [(0, (-32, -24, 18)), (16, (-38, -24, 18)), (32, (-32, -24, 18))],
            "Forearm_R": [(0, (-52, 0, -22)), (16, (-62, 0, -18)), (32, (-52, 0, -22))],
        },
    )

    c.ground_and_export_glb("mordecai.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
