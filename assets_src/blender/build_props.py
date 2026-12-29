"""Build bespoke crimson skull-and-crossbones TNT barrel -> public/models/prop_barrel.glb."""
from __future__ import annotations

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as c  # noqa: E402


def build() -> None:
    c.reset_scene()

    m_wood = c.make_mat_tex("Barrel_TNT", "barrel_tnt.png", roughness=0.66, normal_strength=0.55, use_vertex_ao=False)
    m_iron = c.make_mat_solid("Barrel_Iron", (0.16, 0.17, 0.20, 1.0), roughness=0.38, metallic=0.86)
    m_lid = c.make_mat_solid("Barrel_Lid", (0.42, 0.14, 0.12, 1.0), roughness=0.76)

    arm = c.build_armature("Barrel_Rig", [("Root", (0, 0, 0), (0, 0, 0.2), None)])
    objs = []

    stations = [(0.0, 0.0, 0.00), (0.0, 0.0, 0.22), (0.0, 0.0, 0.50), (0.0, 0.0, 0.78), (0.0, 0.0, 0.98)]
    radii = [0.32, 0.38, 0.41, 0.38, 0.32]
    body = c.make_tube("Barrel_Body", stations, radii, m_wood, sides=28, cap_start=True, cap_end=True)
    c.uv_cylindrical_z(body)
    c.bake_vertex_ao(body, distance=0.22, floor_val=0.62)
    c.skin_part_to_bone(body, arm, "Root")
    objs.append(body)

    for hz, hr in ((0.14, 0.372), (0.84, 0.372)):
        hoop = c.make_torus(f"Hoop_{hz:.2f}", (0, 0, hz), hr, 0.022, m_iron, major_seg=30, minor_seg=10)
        c.skin_part_to_bone(hoop, arm, "Root")
        objs.append(hoop)
        for ri in range(8):
            a = (ri / 8.0) * math.tau
            rv = c.make_sphere(f"BRivet_{hz:.2f}_{ri}", (math.cos(a) * (hr + 0.020), math.sin(a) * (hr + 0.020), hz), (0.012, 0.012, 0.012), m_iron, 8, 6)
            c.skin_part_to_bone(rv, arm, "Root")
            objs.append(rv)
    rim_top = c.make_torus("Rim_Top", (0, 0, 0.96), 0.325, 0.024, m_iron, major_seg=28, minor_seg=10)
    c.skin_part_to_bone(rim_top, arm, "Root")
    objs.append(rim_top)
    lid = c.make_cyl("Barrel_Lid", (0, 0, 0.955), 0.305, 0.305, 0.04, m_lid, verts=24)
    c.skin_part_to_bone(lid, arm, "Root")
    objs.append(lid)

    c.ground_and_export_glb("prop_barrel.glb", arm, objs, image_format="JPEG")


if __name__ == "__main__":
    build()
