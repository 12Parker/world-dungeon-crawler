"""Build studio-grade rigged Carl (MakeHuman CC0 heroic anatomy + tailored shell clothing + PBR + AO)
-> public/models/carl.glb

No clay spheres! Real 19k-vert anatomical base morphed for muscular male build, decimated cleanly,
with shell-extracted open chestnut leather jacket, red heart-patterned boxer shorts, and forged
steel Sapper Gauntlets inheriting exact smooth 22-bone skinning weights.
"""
from __future__ import annotations

import math
import os
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402
import mh_loader as mh  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_skin = c.make_mat_tex("Carl_Skin", "carl_skin.png", roughness=0.52, normal_strength=0.65, use_vertex_ao=True)
    m_boxers = c.make_mat_tex("Carl_Boxers", "carl_boxers.png", roughness=0.84, normal_strength=0.85, use_vertex_ao=True)
    m_leather = c.make_mat_tex("Carl_Leather", "carl_leather.png", roughness=0.48, metallic=0.05, normal_strength=1.05, use_vertex_ao=True)
    m_steel = c.make_mat_tex("Carl_Gauntlet", "steel_gauntlet.png", roughness=0.28, metallic=0.88, normal_strength=1.05, use_vertex_ao=True)
    m_steel_trim = c.make_mat_solid("Carl_Steel_Trim", (0.64, 0.68, 0.74, 1.0), roughness=0.22, metallic=0.94)
    m_hair = c.make_mat_solid("Carl_Hair", (0.14, 0.08, 0.045, 1.0), roughness=0.64)
    m_eye_w = c.make_mat_solid("Carl_Eye_W", (0.94, 0.94, 0.96, 1.0), roughness=0.10)
    m_eye_iris = c.make_mat_solid("Carl_Eye_Iris", (0.18, 0.34, 0.48, 1.0), roughness=0.08)
    m_eye_p = c.make_mat_solid("Carl_Eye_P", (0.04, 0.05, 0.06, 1.0), roughness=0.08)

    arm, body, joints = mh.load_mh_character(
        "Carl",
        target_height=1.88,
        morphs=[
            ("caucasian-male-young.target", 0.92),
            ("universal-male-young-maxmuscle-averageweight.target", 0.90),
        ],
        skin_mat=m_skin,
        decimate_ratio=0.58,
    )
    c.bake_vertex_ao(body, distance=0.24, floor_val=0.62)

    objs = [body]

    pelvis_z = joints["joint-pelvis"].z
    sp4_z = joints["joint-spine-4"].z
    sh_z = joints["joint-l-shoulder"].z
    head_c = joints["joint-head"]
    eye_l = joints["joint-l-eye"]
    eye_r = joints["joint-r-eye"]

    # Helper: distance from forearm/hand segment for gauntlet extraction
    def in_arm(p: Vector, side: str) -> bool:
        sl = "l" if side == "L" else "r"
        ua = joints[f"joint-{sl}-shoulder"]
        wr = joints[f"joint-{sl}-hand"]
        ab = wr - ua
        t = (p - ua).dot(ab) / max(1e-5, ab.length_squared)
        d = (p - (ua + ab * max(0.0, min(1.0, t)))).length
        return d < 0.14 and -0.05 < t < 0.62

    def in_gauntlet(p: Vector, side: str) -> bool:
        sl = "l" if side == "L" else "r"
        el = joints[f"joint-{sl}-elbow"]
        hd = joints[f"joint-{sl}-hand-2"]
        ab = hd - el
        t = (p - el).dot(ab) / max(1e-5, ab.length_squared)
        d = (p - (el + ab * max(0.0, min(1.25, t)))).length
        return d < 0.125 and t > 0.16

    # --- 1. TAILORED RED HEART-PATTERNED BOXER SHORTS ---
    waist_z = sp4_z + 0.03
    hem_z = pelvis_z - 0.25

    def boxer_pred(p: Vector, _n: Vector) -> bool:
        return hem_z <= p.z <= waist_z and abs(p.x) < 0.27

    def boxer_flare(p: Vector) -> Vector:
        t = max(0.0, min(1.0, (waist_z - p.z) / max(0.05, waist_z - hem_z)))
        leg_cx = 0.095 if p.x > 0 else -0.095
        dx = p.x - leg_cx
        return Vector((leg_cx + dx * (1.0 + t * 0.12), p.y * (1.0 + t * 0.10), p.z))

    boxers = mh.extract_clothing_shell(
        body, arm, "Carl_Boxers", boxer_pred, m_boxers,
        offset=0.014, thickness=0.006, flare_fn=boxer_flare, uv_mode="cyl",
    )
    c.bake_vertex_ao(boxers, distance=0.22, floor_val=0.65)
    objs.append(boxers)

    # --- 2. TAILORED OPEN BROWN LEATHER JACKET ---
    j_bot = sp4_z + 0.01
    j_top = joints["joint-spine-1"].z + 0.045

    def jacket_pred(p: Vector, _n: Vector) -> bool:
        if in_arm(p, "L") or in_arm(p, "R"):
            return True
        if j_bot <= p.z <= j_top and abs(p.x) < 0.28:
            if p.y < -0.015:
                open_half_w = 0.078 + max(0.0, p.z - j_bot) * 0.075
                if abs(p.x) < open_half_w:
                    return False
            return True
        return False

    jacket = mh.extract_clothing_shell(
        body, arm, "Carl_Jacket", jacket_pred, m_leather,
        offset=0.016, thickness=0.008, uv_mode="smart",
    )
    c.bake_vertex_ao(jacket, distance=0.25, floor_val=0.60)
    objs.append(jacket)

    # Raised bomber collar & open leather lapels locked to Chest bone
    collar = c.make_torus(
        "Jacket_Collar",
        (0, 0.025, j_top + 0.01),
        0.105,
        0.028,
        m_leather,
        rot=(math.radians(8), 0, 0),
        major_seg=24,
        minor_seg=10,
    )
    c.uv_smart(collar)
    c.skin_part_to_bone(collar, arm, "Chest")
    objs.append(collar)
    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        lapel = c.make_box(
            f"Jacket_Lapel_{side}",
            (sgn * 0.095, -0.118, j_top - 0.09),
            (0.046, 0.024, 0.165),
            m_leather,
            rot=(math.radians(-10), math.radians(sgn * 16), math.radians(sgn * -24)),
            bevel=0.008,
        )
        c.uv_smart(lapel)
        c.skin_part_to_bone(lapel, arm, "Chest")
        objs.append(lapel)

    # --- 3. FORGED STEEL SAPPER GAUNTLETS (shell-extracted cleanly with NO solidify spikes!) ---
    for side in ("L", "R"):
        g_mesh = mh.extract_clothing_shell(
            body, arm, f"Carl_Gauntlet_{side}",
            lambda p, _n, s=side: in_gauntlet(p, s),
            m_steel,
            offset=0.011, thickness=0.0, uv_mode="smart",
        )
        c.bake_vertex_ao(g_mesh, distance=0.18, floor_val=0.60)
        objs.append(g_mesh)

        sl = "l" if side == "L" else "r"
        el = joints[f"joint-{sl}-elbow"]
        wr = joints[f"joint-{sl}-hand"]
        mid = el.lerp(wr, 0.34)
        axis = (wr - el).normalized()
        rot_q = Vector((0, 0, 1)).rotation_difference(axis).to_euler()
        ring = c.make_cyl(
            f"Gauntlet_Cuff_{side}",
            (mid.x, mid.y, mid.z),
            0.068, 0.062, 0.042, m_steel_trim, verts=18, rot=(rot_q.x, rot_q.y, rot_q.z), bevel=0.006,
        )
        c.skin_part_to_bone(ring, arm, f"Forearm_{side}")
        objs.append(ring)

    # --- 4. REALISTIC EYES, BROWS & FULL SWEPT-BACK HAIR (anchored to eye landmarks!) ---
    eye_z = (eye_l.z + eye_r.z) * 0.5
    eye_y = (eye_l.y + eye_r.y) * 0.5
    for side, ep in (("L", eye_l), ("R", eye_r)):
        sgn = 1.0 if side == "L" else -1.0
        ew = c.make_sphere(f"EyeW_{side}", (ep.x, ep.y - 0.004, ep.z), (0.016, 0.015, 0.015), m_eye_w, 14, 10)
        ir = c.make_sphere(f"EyeI_{side}", (ep.x, ep.y - 0.016, ep.z), (0.0085, 0.005, 0.0085), m_eye_iris, 12, 8)
        pu = c.make_sphere(f"EyeP_{side}", (ep.x, ep.y - 0.019, ep.z), (0.0042, 0.003, 0.0045), m_eye_p, 10, 6)
        brow = c.make_box(f"Brow_{side}", (ep.x, ep.y - 0.022, ep.z + 0.028), (0.036, 0.012, 0.009), m_hair, rot=(0, math.radians(sgn * -6), 0), bevel=0.003)
        for eo in (ew, ir, pu, brow):
            c.skin_part_to_bone(eo, arm, "Head")
            objs.append(eo)

    # Full thick swept-back masculine hair covering forehead hairline, crown, temples & nape!
    hc_y = eye_y + 0.088
    hc_z = eye_z + 0.068
    hair_parts = [
        c.make_sphere("Hair_Crown", (0, hc_y, hc_z), (0.094, 0.114, 0.086), m_hair, 22, 16),
        c.make_sphere("Hair_Front", (0, eye_y + 0.028, eye_z + 0.086), (0.078, 0.072, 0.056), m_hair, 18, 12),
        c.make_sphere("Hair_Back", (0, hc_y + 0.048, eye_z + 0.020), (0.088, 0.076, 0.088), m_hair, 18, 12),
    ]
    for i, off_x in enumerate((-0.050, -0.025, 0.0, 0.025, 0.050)):
        h_lock = c.make_tube(
            f"Hair_Lock_{i}",
            [
                (off_x, eye_y - 0.016, eye_z + 0.090 - abs(off_x) * 0.25),
                (off_x * 1.12, hc_y - 0.010, eye_z + 0.145 - abs(off_x) * 0.22),
                (off_x * 1.05, hc_y + 0.088, eye_z + 0.095),
            ],
            [0.028, 0.038, 0.030],
            m_hair,
            sides=10,
            flatten_x=1.25,
            flatten_y=0.72,
        )
        hair_parts.append(h_lock)
    for sgn, side in ((1.0, "L"), (-1.0, "R")):
        hair_parts.append(c.make_sphere(f"Hair_Temple_{side}", (sgn * 0.082, hc_y - 0.012, eye_z + 0.038), (0.028, 0.072, 0.058), m_hair, 14, 10))
    hair_fused = c.voxel_fuse(hair_parts, "Carl_Hair", m_hair, voxel_size=0.0065, smooth_iters=3, target_faces=2400)
    c.skin_part_to_bone(hair_fused, arm, "Head")
    objs.append(hair_fused)

    # --- 5. GROUNDED BRAWLER ANIMATIONS (Arms raised cleanly in front, zero rib clipping!) ---
    c.add_action_euler(
        arm,
        "Idle",
        24,
        {
            "Chest": [(0, (5, 0, -4)), (12, (8, 0, -2)), (24, (5, 0, -4))],
            "Head": [(0, (-4, 0, 4)), (12, (-2, 0, 2)), (24, (-4, 0, 4))],
            "UpperArm_L": [(0, (-22, 10, -8)), (12, (-26, 12, -10)), (24, (-22, 10, -8))],
            "Forearm_L": [(0, (-62, 0, 12)), (12, (-68, 0, 14)), (24, (-62, 0, 12))],
            "UpperArm_R": [(0, (-34, -10, 10)), (12, (-38, -12, 12)), (24, (-34, -10, 10))],
            "Forearm_R": [(0, (-72, 0, -14)), (12, (-78, 0, -16)), (24, (-72, 0, -14))],
            "Thigh_L": [(0, (-8, 0, 4)), (12, (-10, 0, 4)), (24, (-8, 0, 4))],
            "Shin_L": [(0, (14, 0, 0)), (12, (16, 0, 0)), (24, (14, 0, 0))],
            "Thigh_R": [(0, (5, 0, -4)), (12, (7, 0, -4)), (24, (5, 0, -4))],
            "Shin_R": [(0, (7, 0, 0)), (12, (9, 0, 0)), (24, (7, 0, 0))],
        },
        bone_locs={"Pelvis": [(0, (0, 0, -0.025)), (12, (0, 0, -0.045)), (24, (0, 0, -0.025))]},
    )
    c.add_action_euler(
        arm,
        "Walk",
        24,
        {
            "Chest": [(0, (8, 0, -5)), (12, (8, 0, 5)), (24, (8, 0, -5))],
            "UpperArm_L": [(0, (16, 20, -28)), (12, (-28, 22, -26)), (24, (16, 20, -28))],
            "Forearm_L": [(0, (-58, 0, 16)), (12, (-68, 0, 18)), (24, (-58, 0, 16))],
            "UpperArm_R": [(0, (-28, -22, 26)), (12, (16, -20, 28)), (24, (-28, -22, 26))],
            "Forearm_R": [(0, (-68, 0, -18)), (12, (-58, 0, -16)), (24, (-68, 0, -18))],
            "Thigh_L": [(0, (-28, 0, 0)), (12, (24, 0, 0)), (24, (-28, 0, 0))],
            "Shin_L": [(0, (14, 0, 0)), (6, (34, 0, 0)), (12, (8, 0, 0)), (24, (14, 0, 0))],
            "Thigh_R": [(0, (24, 0, 0)), (12, (-28, 0, 0)), (24, (24, 0, 0))],
            "Shin_R": [(0, (8, 0, 0)), (12, (14, 0, 0)), (18, (34, 0, 0)), (24, (8, 0, 0))],
        },
        bone_locs={"Pelvis": [(0, (0, 0, -0.02)), (6, (0, 0, 0.025)), (12, (0, 0, -0.02)), (18, (0, 0, 0.025)), (24, (0, 0, -0.02))]},
    )
    c.add_action_euler(
        arm,
        "Attack",
        16,
        {
            "Chest": [(0, (5, 0, -4)), (5, (8, 0, -22)), (9, (14, 0, 28)), (16, (5, 0, -4))],
            "UpperArm_R": [(0, (-30, -22, 28)), (5, (14, -26, 20)), (9, (-76, -8, 12)), (16, (-30, -22, 28))],
            "Forearm_R": [(0, (-74, 0, -22)), (5, (-84, 0, -20)), (9, (-18, 0, -6)), (16, (-74, 0, -22))],
            "UpperArm_L": [(0, (-18, 22, -26)), (9, (12, 24, -28)), (16, (-18, 22, -26))],
            "Forearm_L": [(0, (-62, 0, 18)), (16, (-62, 0, 18))],
        },
    )
    c.add_action_euler(
        arm,
        "Hit",
        12,
        {
            "Chest": [(0, (5, 0, -4)), (4, (-18, 0, -10)), (12, (5, 0, -4))],
            "Head": [(0, (-4, 0, 4)), (4, (-14, 0, 10)), (12, (-4, 0, 4))],
        },
    )

    c.ground_and_export_glb("carl.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
