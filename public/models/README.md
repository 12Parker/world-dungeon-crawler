# World Dungeon: Earth — 3D Asset Library (`.glb`)

This folder holds **26** browser-ready `.glb` assets: **7 bespoke Blender 4.0 original models** for the Floor 1 core cast (with custom hand-painted PBR textures & baked skeletal animations) plus **19 verified CC0-1.0 KayKit & Quaternius models** for Floors 2–4 and dungeon dressing.

See [`LICENSES.md`](./LICENSES.md) for provenance.

## Batch 1 — Bespoke Blender 4.0 Floor 1 Library (Reproducible via `assets_src/`)
Built with `assets_src/gen_textures.py` + `assets_src/blender/build_*.py`:
- `carl.glb` — Barefoot muscular brawler Carl in open distressed brown leather jacket, red heart-patterned boxer shorts, and heavy riveted steel Sapper Gauntlets (`Idle`, `Walk`, `Attack`, `Hit`).
- `donut.glb` — Fluffy ginger-orange Persian show cat Princess Donut with cream chest ruff, glossy emerald eyes, 5-point jeweled gold tiara, and curled plume tail (`Idle`, `Walk`, `Attack`).
- `mongo.glb` — Feathered teal-turquoise Velociraptor with S-curved neck, swept feather crest, sickle claws, and snug crimson spiked collar (`Idle`, `Walk`, `Attack`, `Hit`).
- `mordecai.glb` — Upright bipedal rat-kin guild manager in burgundy waistcoat with gold-rimmed spectacles, quill, and Guild Ledger (`Idle`).
- `goblin.glb` — Hunched green Goblin Scrapper with long pointed ears, oak buckler shield, and curved notched iron scimitar (`Idle`, `Walk`, `Attack`, `Hit`).
- `gobdozer_boss.glb` — Steampunk brass-and-iron Goblin Killdozer with crawler tank treads, riveted boiler, glowing molten orange slatted firebox grille, twin smokestacks, and spiked steel plow blade (`Idle`, `Walk`, `Attack`).
- `prop_barrel.glb` — Crimson wooden TNT barrel with dark iron hoops and crisp white skull-and-crossbones stencil.

## CC0-1.0 Floors 2–4 & Environment Models (KayKit & Quaternius)
- Companions/NPCs: `katia.glb`, `elle.glb`, `survivor.glb`
- Enemies/Bosses: `meth_llama.glb`, `revup_cultist.glb`, `bonker.glb`, `ruin_stalker.glb`, `shock_chomper.glb`, `ghoul_minion.glb`, `magister_boss.glb`
- Environment Props: `prop_arch.glb`, `prop_chest.glb`, `prop_crates.glb`, `prop_keg.glb`, `prop_pillar.glb`, `prop_rubble.glb`, `prop_stairs.glb`, `prop_table.glb`, `prop_torch.glb`

## Overriding Models
Drop any replacement `.glb` with a matching filename into this folder to override the asset with zero code changes (`AssetLoader.ts` automatically grounds feet at `Y = 0` and binds matching skeletal clips).
