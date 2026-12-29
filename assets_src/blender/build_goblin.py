"""Build studio-grade Goblin Scrapper from morphed MakeHuman CC0 anatomy + PBR + AO
-> public/models/goblin.glb
"""
from __future__ import annotations

import math
import os
import sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402
import mh_loader as mh  # noqa: E402


def goblin_deform(verts: list[list[float]]) -> None:
    """Compact feral goblin proportions: bigger scowling head, hunched shoulders, sinewy limbs."""
    for v in verts:
        x, y, z = v[0], v[1], v[2]
        # MakeHuman coords: y is vertical [-8.45..8.50], z is forward [+z]
        if y > 5.4:
            # Scale head up 1.38x and push slightly forward for hunched goblin look
            cy = 6.2
            v[0] = x * 1.34
            v[1] = cy + (y - cy) * 1.30 - 0.55
            v[2] = z * 1.32 + 0.85
        elif y > 1.5:
            # Hunched lean torso
            t = (y - 1.5) / 4.0
            v[0] = x * (0.94 + t * 0.08)
            v[1] = y - t * 0.35
            v[2] = z + t * 0.65
        else:
            # Shortened wiry legs & wide stance
            v[0] = x * 1.12
            v[1] = y * 0.94


def build() -> None:
    c.reset_scene()

    m_skin = c.make_mat_tex("Goblin_Skin", "goblin_skin.png", roughness=0.58, normal_strength=0.95, use_vertex_ao=True)
    m_leather = c.make_mat_tex("Goblin_Leather", "carl_leather.png", roughness=0.68, normal_strength=0.95, use_vertex_ao=True)
    m_iron = c.make_mat_tex("Goblin_Iron", "steel_gauntlet.png", roughness=0.30, metallic=0.88, normal_strength=0.85)
    m_shield = c.make_mat_tex("Goblin_Shield", "goblin_shield.png", roughness=0.72, normal_strength=1.10, use_vertex_ao=True)
    m_eye = c.make_mat_solid("Goblin_Eye", (0.98, 0.84, 0.14, 1.0), roughness=0.10, emission=(0.82, 0.62, 0.06, 1.0), emission_strength=0.65)
    m_pupil = c.make_mat_solid("Goblin_Pupil", (0.04, 0.04, 0.04, 1.0), roughness=0.08)
    m_tooth = c.make_mat_solid("Goblin_Tooth", (0.92, 0.88, 0.72, 1.0), roughness=0.40)

    arm, body, joints = mh.load_mh_character(
        "Goblin",
        target_height=1.24,
        morphs=[
            ("universal-male-young-minmuscle-minweight.target", 0.78),
            ("l-ear-shape-pointed.target", 1.8),
            ("r-ear-shape-pointed.target", 1.8),
            ("l-ear-scale-incr.target", 2.0),
            ("r-ear-scale-incr.target", 2.0),
            ("l-ear-flap-incr.target", 1.8),
            ("r-ear-flap-incr.target", 1.8),
            ("nose-hump-incr.target", 1.6),
            ("nose-point-down.target", 1.7),
            ("head-scale-horiz-incr.target", 0.65),
        ],
        skin_mat=m_skin,
        deform_fn=goblin_deform,
        decimate_ratio=0.52,
    )
    c.bake_vertex_ao(body, distance=0.20, floor_val=0.58)
    objs = [body]

    pelvis_z = joints["joint-pelvis"].z
    sp4_z = joints["joint-spine-4"].z
    sp1_z = joints["joint-spine-1"].z
    eye_l = joints["joint-l-eye"]
    eye_r = joints["joint-r-eye"]

    # Shell-extracted tattered leather loincloth
    loin = mh.extract_clothing_shell(
        body, arm, "Goblin_Loincloth",
        lambda p, _n: (pelvis_z - 0.16) <= p.z <= (sp4_z + 0.04) and abs(p.x) < 0.22,
        m_leather, offset=0.012, thickness=0.009, uv_mode="cyl",
    )
    c.bake_vertex_ao(loin, distance=0.16, floor_val=0.58)
    objs.append(loin)

    # Diagonal leather shoulder harness
    strap = mh.extract_clothing_shell(
        body, arm, "Goblin_Strap",
        lambda p, _n: sp4_z <= p.z <= sp1_z + 0.04 and abs((p.x * 1.1) - (p.z - sp4_z - 0.10)) < 0.055 and abs(p.x) < 0.19,
        m_leather, offset=0.014, thickness=0.008, uv_mode="smart",
    )
    objs.append(strap)

    # Eyes & fangs inside real anatomical sockets
    for side, ep in (("L", eye_l), ("R", eye_r)):
        ew = c.make_sphere(f"GEye_{side}", (ep.x, ep.y - 0.004, ep.z), (0.017, 0.015, 0.015), m_eye, 12, 10)
        pu = c.make_sphere(f"GPup_{side}", (ep.x, ep.y - 0.016, ep.z), (0.005, 0.004, 0.011), m_pupil, 8, 6)
        c.skin_part_to_bone(ew, arm, "Head")
        c.skin_part_to_bone(pu, arm, "Head")
        objs.extend([ew, pu])

    # Curved notched iron scimitar attached cleanly to right Hand_R
    hr = joints["joint-r-hand"]
    hilt = c.make_cyl("Scimitar_Hilt", (hr.x, hr.y - 0.03, hr.z), 0.014, 0.014, 0.14, m_leather, verts=10, rot=(math.radians(78), 0, 0))
    guard = c.make_box("Scimitar_Guard", (hr.x, hr.y - 0.09, hr.z + 0.015), (0.09, 0.022, 0.022), m_iron, rot=(math.radians(78), 0, 0), bevel=0.004)
    blade = c.make_tube(
        "Scimitar_Blade",
        [(hr.x, hr.y - 0.10, hr.z + 0.015), (hr.x - 0.02, hr.y - 0.25, hr.z + 0.065), (hr.x - 0.03, hr.y - 0.41, hr.z + 0.16), (hr.x, hr.y - 0.50, hr.z + 0.27)],
        [0.028, 0.038, 0.044, 0.006],
        m_iron, sides=8, flatten_x=0.30, flatten_y=1.18,
    )
    for w in (hilt, guard, blade):
        c.uv_smart(w)
        c.skin_part_to_bone(w, arm, "Hand_R")
        objs.append(w)

    # Round oak buckler shield with iron rim & boss on left Forearm_L
    fl = joints["joint-l-hand"].lerp(joints["joint-l-elbow"], 0.35)
    shield = c.make_cyl("Buckler_Wood", (fl.x + 0.06, fl.y - 0.03, fl.z), 0.22, 0.22, 0.036, m_shield, verts=24, rot=(math.radians(12), math.radians(78), math.radians(-16)))
    rim = c.make_torus("Buckler_Rim", (fl.x + 0.06, fl.y - 0.03, fl.z), 0.22, 0.022, m_iron, rot=(math.radians(12), math.radians(78), math.radians(-16)), major_seg=26, minor_seg=8)
    boss = c.make_sphere("Buckler_Boss", (fl.x + 0.095, fl.y - 0.04, fl.z), (0.056, 0.056, 0.056), m_iron, 14, 10)
    for s in (shield, rim, boss):
        c.uv_smart(s)
        c.skin_part_to_bone(s, arm, "Forearm_L")
        objs.append(s)

    c.add_action_euler(
        arm, "Idle", 24,
        {
            "Chest": [(0, (14, 0, -4)), (12, (18, 0, 4)), (24, (14, 0, -4))],
            "Head": [(0, (-12, 0, 4)), (12, (-8, 0, -4)), (24, (-12, 0, 4))],
            "UpperArm_L": [(0, (-26, 22, -22)), (12, (-30, 24, -22)), (24, (-26, 22, -22))],
            "Forearm_L": [(0, (-56, 0, 22)), (12, (-60, 0, 22)), (24, (-56, 0, 22))],
            "UpperArm_R": [(0, (-34, -22, 26)), (12, (-40, -24, 28)), (24, (-34, -22, 26))],
            "Forearm_R": [(0, (-52, 0, -18)), (12, (-58, 0, -18)), (24, (-52, 0, -18))],
            "Thigh_L": [(0, (-14, 0, 6)), (24, (-14, 0, 6))],
            "Shin_L": [(0, (22, 0, 0)), (24, (22, 0, 0))],
            "Thigh_R": [(0, (-14, 0, -6)), (24, (-14, 0, -6))],
            "Shin_R": [(0, (22, 0, 0)), (24, (22, 0, 0))],
        },
        bone_locs={"Pelvis": [(0, (0, 0, -0.04)), (12, (0, 0, -0.055)), (24, (0, 0, -0.04))]},
    )
    c.add_action_euler(
        arm, "Walk", 20,
        {
            "Chest": [(0, (18, 0, -6)), (10, (18, 0, 6)), (20, (18, 0, -6))],
            "UpperArm_L": [(0, (-24, 22, -22)), (10, (-36, 22, -22)), (20, (-24, 22, -22))],
            "Forearm_L": [(0, (-56, 0, 22)), (20, (-56, 0, 22))],
            "UpperArm_R": [(0, (-14, -22, 24)), (10, (-48, -22, 26)), (20, (-14, -22, 24))],
            "Forearm_R": [(0, (-52, 0, -18)), (20, (-52, 0, -18))],
            "Thigh_L": [(0, (-30, 0, 0)), (10, (26, 0, 0)), (20, (-30, 0, 0))],
            "Thigh_R": [(0, (26, 0, 0)), (10, (-30, 0, 0)), (20, (26, 0, 0))],
        },
    )
    c.add_action_euler(
        arm, "Attack", 16,
        {
            "Chest": [(0, (14, 0, -4)), (6, (6, 0, -22)), (11, (22, 0, 24)), (16, (14, 0, -4))],
            "UpperArm_R": [(0, (-34, -22, 26)), (6, (-82, -16, 26)), (11, (18, -12, 16)), (16, (-34, -22, 26))],
            "Forearm_R": [(0, (-52, 0, -18)), (6, (-30, 0, -12)), (11, (-18, 0, 0)), (16, (-52, 0, -18))],
        },
    )
    c.add_action_euler(arm, "Hit", 12, {"Chest": [(0, (14, 0, 0)), (4, (-16, 0, -10)), (12, (14, 0, 0))]})

    c.ground_and_export_glb("goblin.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
