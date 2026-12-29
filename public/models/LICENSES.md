# 3D Asset Provenance & Licenses

## Studio-Grade Floor 1 Library (MakeHuman CC0 + Bespoke Blender 4.0 + Full PBR/AO)
Reproducible pipeline in `assets_src/` (`fetch_bases.py`, `gen_textures.py`, `blender/mh_loader.py`, `blender/common.py`, `blender/build_*.py`). Every model ships with embedded **albedo + OpenGL tangent-space normal + roughness maps** and **BVH-baked vertex Ambient Occlusion (`COLOR_0`)**:

### MakeHuman (CC0-1.0 Public Domain)
Source: `https://github.com/makehumancommunity/makehuman` (bundled CC0 mesh `base.obj`, smooth skinning weights `default_weights.mhw`, morph targets, and `low-poly.obj` eyes)
- `carl.glb` — Heroic muscular male base + shell-extracted open distressed brown leather jacket, red heart-patterned boxer shorts, riveted steel Sapper Gauntlets, swept-back voxel-fused hair (`Attack`, `Hit`, `Idle`, `Walk`).
- `goblin.glb` — Morphed feral goblin anatomy + shell-extracted leather loincloth/harness, iron scimitar, oak buckler shield (`Attack`, `Hit`, `Idle`, `Walk`).
- `mordecai.glb` — Compact scholar humanoid base + seamless voxel-remeshed rat-kin head, gold spectacles, shell-extracted burgundy waistcoat, quill, Guild Ledger (`Idle`).

### Bespoke Project Originals (Seamless Voxel-Remeshed & Hard-Surface Blender 4.0)
- `donut.glb` — Seamless voxel-remeshed fluffy ginger-orange Persian show cat with silky fur normal/roughness maps, emerald eyes, jeweled 5-point gold tiara, curled plume tail (`Attack`, `Idle`, `Walk`).
- `mongo.glb` — Seamless voxel-remeshed feathered teal Velociraptor with glossy diamond scale normal/roughness maps, feather crest, sickle claws, crimson spiked collar (`Attack`, `Hit`, `Idle`, `Walk`).
- `gobdozer_boss.glb` — Steampunk brushed riveted brass boiler with 3D bolt heads, brass pressure gauge, valve handwheel, glowing molten orange slatted firebox grille, tank treads, spiked steel plow (`Attack`, `Idle`, `Walk`).
- `prop_barrel.glb` — Crimson wooden stave barrel with 3D riveted iron hoops and white skull-and-crossbones emblem.

## CC0-1.0 Open-Source Assets (Floors 2–4 & Dungeon Dressing)
Verified **CC0-1.0 Universal (Public Domain)** — free for personal and commercial use.

### Quaternius (CC0-1.0)
Source mirror: `https://github.com/trebeljahr/quaternius-showcase` (original packs: `https://quaternius.com`)
- `meth_llama.glb`, `shock_chomper.glb`, `prop_torch.glb`, `prop_arch.glb`

### KayKit by Kay Lousberg (CC0-1.0)
Source repositories: `KayKit-Dungeon-Remastered-1.0`, `KayKit-Character-Pack-Adventures-1.0`, `KayKit-Character-Pack-Skeletons-1.0`
- `katia.glb`, `elle.glb`, `survivor.glb`, `bonker.glb`, `revup_cultist.glb`, `ruin_stalker.glb`, `magister_boss.glb`, `ghoul_minion.glb`
- `prop_keg.glb`, `prop_pillar.glb`, `prop_crates.glb`, `prop_rubble.glb`, `prop_chest.glb`, `prop_table.glb`, `prop_stairs.glb`
