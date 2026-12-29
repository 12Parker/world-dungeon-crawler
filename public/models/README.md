# World Dungeon: Earth — 3D Asset Library (`.glb`)

This folder holds **26** browser-ready `.glb` assets: **3 custom user-provided Tripo3D hero models** (decimated, 1024px PBR textured, rigged & animated via `assets_src/blender/optimize_drive_models.py`), **4 bespoke Blender 4.0 cartoon models** for the rest of Floor 1, plus **19 verified CC0-1.0 KayKit & Quaternius models** for Floors 2–4 and dungeon dressing.

See [`LICENSES.md`](./LICENSES.md) for provenance.

## Batch 1 — Floor 1 Hero & Core Cast
### Custom Tripo3D Hero Trio (Optimized & Rigged via `assets_src/blender/optimize_drive_models.py`)
- `carl.glb` — Barefoot brawler Carl in leather jacket, red heart boxers, conductor hat, riveted steel Sapper Gauntlets, and spiked kneepads (`31.3 MB → 2.45 MB`, `~28k` tris, 15 bones, `Idle`, `Walk`, `Attack`, `Hit`).
- `donut.glb` — Fluffy ginger-tortoiseshell Persian show cat Princess Donut with emerald eyes, whiskers, curled tail, and jeweled gold tiara (`38.3 MB → 2.42 MB`, `~26k` tris, 5 bones, `Idle`, `Walk`, `Attack`).
- `mordecai.glb` — Rat-kin guild manager Mordecai in tweed waistcoat with spectacles, pocket watch chain, and Guild Ledger (`31.8 MB → 2.30 MB`, `~26k` tris, 4 bones, `Idle`).
- Batch 2 (user-supplied Tripo3D, decimated to ~12–34k tris, 1024px textures, rigid Root/Body/Head rigs with Idle/Walk/Attack/Hit): `elle.glb` (ice mage), `katia.glb` (shield knight), `magister_boss.glb` (skeleton mage), `mongo.glb` (raptor), `gobdozer_boss.glb` (steam tank + plow), `prop_arch.glb`, `prop_pillar.glb`, `prop_table.glb` (chest/table set). Source: `assets_src/blender/optimize_drive_models2.py`. Unused: duplicate mouse model and horned robot demo.

### Bespoke Blender 4.0 Stylized Cartoon Models (`assets_src/gen_textures.py` + `assets_src/blender/build_*.py`)
- `mongo.glb` — Feathered teal-turquoise Velociraptor with S-curved neck, swept feather crest, sickle claws, and snug crimson spiked collar (`Idle`, `Walk`, `Attack`, `Hit`).
- `goblin.glb` — Hunched green Goblin Scrapper with long pointed ears, oak buckler shield, and curved notched iron scimitar (`Idle`, `Walk`, `Attack`, `Hit`).
- `gobdozer_boss.glb` — Steampunk brass-and-iron Goblin Killdozer with crawler tank treads, riveted boiler, glowing molten orange slatted firebox grille, twin smokestacks, and spiked steel plow blade (`Idle`, `Walk`, `Attack`).
- `prop_barrel.glb` — Crimson wooden TNT barrel with dark iron hoops and crisp white skull-and-crossbones stencil.

## CC0-1.0 Floors 2–4 & Environment Models (KayKit & Quaternius)
- Companions/NPCs: `katia.glb`, `elle.glb`, `survivor.glb`
- Enemies/Bosses: `meth_llama.glb`, `revup_cultist.glb`, `bonker.glb`, `ruin_stalker.glb`, `shock_chomper.glb`, `ghoul_minion.glb`, `magister_boss.glb`
- Environment Props: `prop_arch.glb`, `prop_chest.glb`, `prop_crates.glb`, `prop_keg.glb`, `prop_pillar.glb`, `prop_rubble.glb`, `prop_stairs.glb`, `prop_table.glb`, `prop_torch.glb`

## Overriding Models
Drop any replacement `.glb` with a matching filename into this folder to override the asset with zero code changes (`AssetLoader.ts` automatically grounds feet at `Y = 0` and binds matching skeletal clips).
