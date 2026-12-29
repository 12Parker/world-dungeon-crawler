"""Build bespoke crimson skull-and-crossbones TNT barrel -> public/models/prop_barrel.glb."""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_wood = c.make_mat_tex("Barrel_TNT", "barrel_tnt.png", roughness=0.72)
    m_iron = c.make_mat_solid("Barrel_Iron", (0.18, 0.19, 0.22, 1.0), roughness=0.45, metallic=0.80)
    m_lid = c.make_mat_solid("Barrel_Lid", (0.42, 0.14, 0.12, 1.0), roughness=0.78)

    arm = c.build_armature("Barrel_Rig", [("Root", (0, 0, 0), (0, 0, 0.2), None)])
    objs = []

    # Curved stave barrel profile resting flush on Z = 0
    stations = [
        (0.0, 0.0, 0.00),
        (0.0, 0.0, 0.22),
        (0.0, 0.0, 0.50),
        (0.0, 0.0, 0.78),
        (0.0, 0.0, 0.98),
    ]
    radii = [0.32, 0.38, 0.41, 0.38, 0.32]
    body = c.make_tube("Barrel_Body", stations, radii, m_wood, sides=26, cap_start=True, cap_end=True)
    c.uv_cylindrical_z(body)
    c.skin_part_to_bone(body, arm, "Root")
    objs.append(body)

    # Raised top & bottom rims + dark recessed lid
    for hz, hr in ((0.14, 0.372), (0.84, 0.372)):
        hoop = c.make_torus(f"Hoop_{hz:.2f}", (0, 0, hz), hr, 0.022, m_iron, major_seg=28, minor_seg=10)
        c.skin_part_to_bone(hoop, arm, "Root")
        objs.append(hoop)
    rim_top = c.make_torus("Rim_Top", (0, 0, 0.96), 0.325, 0.024, m_iron, major_seg=28, minor_seg=10)
    c.skin_part_to_bone(rim_top, arm, "Root")
    objs.append(rim_top)
    lid = c.make_cyl("Barrel_Lid", (0, 0, 0.955), 0.305, 0.305, 0.04, m_lid, verts=24)
    c.skin_part_to_bone(lid, arm, "Root")
    objs.append(lid)

    c.ground_and_export_glb("prop_barrel.glb", arm, objs)


if __name__ == "__main__":
    build()
