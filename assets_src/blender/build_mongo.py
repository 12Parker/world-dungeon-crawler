"""Build bespoke rigged Mongo (feathered teal Velociraptor) -> public/models/mongo.glb

Matches the Floor 1 mockup:
  - Sleek horizontal predatory raptor posture with S-curved neck
  - Vibrant teal-turquoise feathered scales + seafoam belly
  - Layered swept-back turquoise feather crest down head & neck
  - Snug fitted crimson leather spiked collar around neck base (NO floating torus!)
  - Articulated jaw with white teeth, bright amber slit eyes
  - Digitigrade hind legs with iconic raised sickle claw + tucked clawed forearms
  - Long tapered striped counterbalance tail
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

    m_scale = c.make_mat_tex("Mongo_Scale", "mongo_scales.png", roughness=0.56)
    m_crest = c.make_mat_solid("Mongo_Crest", (0.14, 0.62, 0.68, 1.0), roughness=0.72)
    m_belly = c.make_mat_solid("Mongo_Belly", (0.48, 0.78, 0.76, 1.0), roughness=0.68)
    m_claw = c.make_mat_solid("Mongo_Claw", (0.10, 0.11, 0.12, 1.0), roughness=0.35)
    m_eye = c.make_mat_solid("Mongo_Eye", (0.98, 0.74, 0.14, 1.0), roughness=0.10, emission=(0.65, 0.42, 0.04, 1.0), emission_strength=0.4)
    m_pupil = c.make_mat_solid("Mongo_Pupil", (0.04, 0.04, 0.04, 1.0), roughness=0.1)
    m_tooth = c.make_mat_solid("Mongo_Tooth", (0.94, 0.92, 0.86, 1.0), roughness=0.3)
    m_collar = c.make_mat_solid("Mongo_Collar", (0.76, 0.10, 0.14, 1.0), roughness=0.48)
    m_spike = c.make_mat_solid("Mongo_Spike", (0.82, 0.84, 0.88, 1.0), roughness=0.22, metallic=0.9)

    arm = c.build_armature(
        "Mongo_Rig",
        [
            ("Root", (0, 0, 0), (0, 0, 0.1), None),
            ("Body", (0, 0.05, 0.72), (0, -0.28, 0.80), "Root"),
            ("Neck", (0, -0.26, 0.80), (0, -0.50, 1.06), "Body"),
            ("Head", (0, -0.50, 1.06), (0, -0.86, 1.08), "Neck"),
            ("Jaw", (0, -0.56, 1.01), (0, -0.82, 0.96), "Head"),
            ("Tail1", (0, 0.24, 0.72), (0, 0.72, 0.78), "Body"),
            ("Tail2", (0, 0.72, 0.78), (0, 1.32, 0.84), "Tail1"),
            ("LegL", (0.14, 0.02, 0.72), (0.16, -0.06, 0.36), "Body"),
            ("ShinL", (0.16, -0.06, 0.36), (0.16, 0.04, 0.06), "LegL"),
            ("LegR", (-0.14, 0.02, 0.72), (-0.16, -0.06, 0.36), "Body"),
            ("ShinR", (-0.16, -0.06, 0.36), (-0.16, 0.04, 0.06), "LegR"),
            ("ArmL", (0.15, -0.22, 0.72), (0.18, -0.38, 0.56), "Body"),
            ("ArmR", (-0.15, -0.22, 0.72), (-0.18, -0.38, 0.56), "Body"),
        ],
    )

    objs = []

    def add(obj, bone: str, uv: str = "smart"):
        if uv == "smart":
            c.uv_smart(obj)
        c.skin_part_to_bone(obj, arm, bone)
        objs.append(obj)

    # --- MUSCULAR TORSO & PALE BELLY ---
    body = c.make_tube(
        "Torso",
        [(0, 0.32, 0.70), (0, 0.08, 0.72), (0, -0.18, 0.76), (0, -0.32, 0.82)],
        [0.145, 0.215, 0.195, 0.142],
        m_scale,
        sides=24,
        flatten_x=0.90,
        flatten_y=1.08,
    )
    c.apply_subsurf(body, 1)
    add(body, "Body")
    belly = c.make_sphere("Belly", (0, -0.02, 0.625), (0.135, 0.24, 0.095), m_belly, 16, 12)
    add(belly, "Body", uv="none")

    # --- S-CURVED NECK + SNUG FITTED CRIMSON SPIKED COLLAR ---
    neck = c.make_tube(
        "Neck",
        [(0, -0.28, 0.79), (0, -0.38, 0.90), (0, -0.46, 1.01), (0, -0.52, 1.09)],
        [0.138, 0.112, 0.095, 0.092],
        m_scale,
        sides=20,
    )
    c.apply_subsurf(neck, 1)
    add(neck, "Neck")

    # Collar wraps directly around the neck at (0, -0.38, 0.90) tilted perpendicular to neck tangent!
    collar_ring = c.make_torus(
        "Spiked_Collar",
        (0, -0.38, 0.90),
        0.114,
        0.022,
        m_collar,
        rot=(math.radians(48), 0, 0),
        major_seg=24,
        minor_seg=10,
    )
    add(collar_ring, "Neck", uv="none")
    for si in range(6):
        ang = (si / 6.0) * math.tau
        lx = math.cos(ang) * 0.136
        ly = math.sin(ang) * 0.136
        rx, rz = math.cos(math.radians(48)), math.sin(math.radians(48))
        sy = -0.38 + ly * rx
        sz = 0.90 + ly * rz
        spike = c.make_cyl(
            f"Collar_Spike_{si}",
            (lx, sy, sz),
            0.015,
            0.002,
            0.048,
            m_spike,
            verts=8,
            rot=(math.radians(48) + math.atan2(ly, 0.01), -math.atan2(lx, 0.01), 0),
        )
        add(spike, "Neck", uv="none")

    # --- HEAD, SNOUT, JAW, TEETH, AMBER EYES & FEATHER CREST ---
    cranium = c.make_sphere("Cranium", (0, -0.55, 1.09), (0.105, 0.135, 0.098), m_scale, 22, 16)
    add(cranium, "Head")
    snout = c.make_tube(
        "Snout",
        [(0, -0.60, 1.09), (0, -0.76, 1.06), (0, -0.90, 1.045)],
        [0.090, 0.068, 0.044],
        m_scale,
        sides=20,
        flatten_x=0.90,
        flatten_y=1.0,
    )
    c.apply_subsurf(snout, 1)
    add(snout, "Head")
    jaw = c.make_tube(
        "Lower_Jaw",
        [(0, -0.56, 1.01), (0, -0.74, 0.985), (0, -0.86, 0.985)],
        [0.062, 0.046, 0.028],
        m_belly,
        sides=16,
        flatten_x=0.92,
        flatten_y=0.68,
    )
    add(jaw, "Jaw", uv="none")
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        eye = c.make_sphere(f"Eye_{side}", (sgn * 0.072, -0.625, 1.128), (0.022, 0.028, 0.024), m_eye, 12, 10)
        add(eye, "Head", uv="none")
        pupil = c.make_sphere(f"Pupil_{side}", (sgn * 0.088, -0.630, 1.128), (0.008, 0.008, 0.020), m_pupil, 8, 6)
        add(pupil, "Head", uv="none")
        for ti in range(4):
            ty = -0.68 - ti * 0.048
            tooth = c.make_cyl(f"Tooth_{side}_{ti}", (sgn * (0.048 - ti * 0.006), ty, 1.018), 0.008, 0.001, 0.028, m_tooth, verts=6, rot=(math.pi, 0, 0))
            add(tooth, "Head", uv="none")

    # Swept-back feathered crest along crown & upper neck
    for fi in range(6):
        fy = -0.52 + fi * 0.055
        fz = 1.185 - fi * 0.032
        fh = 0.145 - fi * 0.012
        crest = c.make_box(
            f"Crest_{fi}",
            (0, fy, fz),
            (0.028, 0.068, fh),
            m_crest,
            rot=(math.radians(52 + fi * 4), 0, 0),
            bevel=0.010,
        )
        add(crest, "Head" if fi < 3 else "Neck", uv="none")

    # --- LONG TAPERED COUNTERBALANCE TAIL ---
    tail1 = c.make_tube(
        "Tail_1",
        [(0, 0.24, 0.70), (0, 0.54, 0.74), (0, 0.86, 0.78)],
        [0.142, 0.100, 0.068],
        m_scale,
        sides=20,
    )
    c.apply_subsurf(tail1, 1)
    add(tail1, "Tail1")
    tail2 = c.make_tube(
        "Tail_2",
        [(0, 0.82, 0.78), (0, 1.18, 0.82), (0, 1.48, 0.86)],
        [0.070, 0.044, 0.016],
        m_scale,
        sides=18,
    )
    c.apply_subsurf(tail2, 1)
    add(tail2, "Tail2")
    plume = c.make_sphere("Tail_Plume", (0, 1.38, 0.85), (0.048, 0.16, 0.032), m_crest, 14, 10)
    add(plume, "Tail2", uv="none")

    # --- DIGITIGRADE HIND LEGS + ICONIC SICKLE CLAW (flush on Z=0!) ---
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        thigh = c.make_tube(f"Thigh_{side}", [(sgn * 0.14, 0.04, 0.70), (sgn * 0.18, -0.02, 0.50), (sgn * 0.17, -0.09, 0.36)], [0.118, 0.105, 0.062], m_scale, sides=16)
        add(thigh, f"Leg{side}")
        shin = c.make_tube(f"Shin_{side}", [(sgn * 0.17, -0.09, 0.36), (sgn * 0.17, 0.05, 0.22), (sgn * 0.17, -0.01, 0.05)], [0.058, 0.050, 0.036], m_scale, sides=14)
        add(shin, f"Shin{side}")
        # 3 raptor toes on Z = 0
        for ti, tx_off in enumerate((-0.045, 0.0, 0.045)):
            toe = c.make_box(f"Toe_{side}_{ti}", (sgn * 0.17 + tx_off, -0.08, 0.022), (0.034, 0.14, 0.042), m_scale, bevel=0.012)
            add(toe, f"Shin{side}")
        # Raised curved inner sickle claw!
        sickle = c.make_cyl(
            f"SickleClaw_{side}",
            (sgn * 0.12, -0.14, 0.075),
            0.022,
            0.003,
            0.125,
            m_claw,
            verts=8,
            rot=(math.radians(-62), 0, 0),
        )
        add(sickle, f"Shin{side}", uv="none")

    # --- TUCKED FEATHERED FOREARMS ---
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        arm_m = c.make_tube(
            f"Arm_{side}",
            [(sgn * 0.145, -0.22, 0.72), (sgn * 0.18, -0.32, 0.61), (sgn * 0.17, -0.44, 0.56)],
            [0.052, 0.038, 0.028],
            m_scale,
            sides=12,
        )
        add(arm_m, f"Arm{side}")
        wing_f = c.make_sphere(f"ArmFeather_{side}", (sgn * 0.185, -0.34, 0.59), (0.022, 0.095, 0.052), m_crest, 10, 8)
        add(wing_f, f"Arm{side}", uv="none")
        for ci in (-0.015, 0.0, 0.015):
            cl = c.make_cyl(f"HandClaw_{side}_{ci:.2f}", (sgn * 0.17 + ci, -0.48, 0.535), 0.010, 0.002, 0.055, m_claw, verts=6, rot=(math.radians(120), 0, 0))
            add(cl, f"Arm{side}", uv="none")

    # --- ANIMATIONS ---
    c.add_action_euler(
        arm,
        "Idle",
        24,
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
        arm,
        "Walk",
        20,
        {
            "Body": [(0, (8, 0, 0)), (10, (12, 0, 0)), (20, (8, 0, 0))],
            "LegL": [(0, (-34, 0, 0)), (10, (28, 0, 0)), (20, (-34, 0, 0))],
            "LegR": [(0, (28, 0, 0)), (10, (-34, 0, 0)), (20, (28, 0, 0))],
            "Tail1": [(0, (0, 0, -8)), (10, (0, 0, 8)), (20, (0, 0, -8))],
            "Neck": [(0, (-8, 0, 0)), (10, (6, 0, 0)), (20, (-8, 0, 0))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (5, (0, 0, 0.055)), (10, (0, 0, 0)), (15, (0, 0, 0.055)), (20, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm,
        "Attack",
        16,
        {
            "Body": [(0, (0, 0, 0)), (5, (-16, 0, 0)), (10, (22, 0, 0)), (16, (0, 0, 0))],
            "Jaw": [(0, (0, 0, 0)), (6, (-26, 0, 0)), (10, (4, 0, 0)), (16, (0, 0, 0))],
            "Neck": [(0, (0, 0, 0)), (5, (-14, 0, 0)), (10, (20, 0, 0)), (16, (0, 0, 0))],
        },
        bone_locs={"Body": [(0, (0, 0, 0)), (8, (0, -0.18, 0.14)), (16, (0, 0, 0))]},
    )
    c.add_action_euler(
        arm,
        "Hit",
        12,
        {"Body": [(0, (0, 0, 0)), (4, (-16, 0, 0)), (12, (0, 0, 0))]},
    )

    c.ground_and_export_glb("mongo.glb", arm, objs)


if __name__ == "__main__":
    build()
