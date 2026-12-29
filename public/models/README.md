# World Dungeon: Earth — 3D Asset Library (`.glb`)

This folder holds **27** browser-ready `.glb` assets: **15 custom user-provided Tripo3D models** (optimized, 1024px PBR textured, and rigged across Batches 1–3), **1 bespoke Blender 4.0 cartoon model** (`goblin.glb`), and **11 verified CC0-1.0 KayKit & Quaternius models** for Floors 2–4 and dungeon dressing.

See [`LICENSES.md`](./LICENSES.md) for provenance.

## Custom Tripo3D Models (User-Provided)

### Batch 1 — Hero Trio (`assets_src/blender/optimize_drive_models.py`)
- `carl.glb` (2.5 MB) — Barefoot brawler Carl in leather jacket, red heart boxers, conductor hat, riveted steel Sapper Gauntlets, and spiked kneepads (`31.3 MB → 2.5 MB`, `~28k` tris, 15 bones, `Idle`, `Walk`, `Attack`, `Hit`).
- `donut.glb` (2.5 MB) — Fluffy ginger-tortoiseshell Persian show cat Princess Donut with emerald eyes, whiskers, curled tail, and jeweled gold tiara (`38.3 MB → 2.5 MB`, `~26k` tris, 5 bones, `Idle`, `Walk`, `Attack`).
- `mordecai.glb` (2.3 MB) — Rat-kin guild manager Mordecai in tweed waistcoat with spectacles, pocket watch chain, and Guild Ledger (`31.8 MB → 2.3 MB`, `~26k` tris, 4 bones, `Idle`).

### Batch 2 — Cast, Bosses & Dungeon Props (`assets_src/blender/optimize_drive_models2.py`)
- `elle.glb` (2.5 MB) — Chibi ice mage companion with crystal staff (`Idle`, `Walk`, `Attack`, `Hit`, rigid 3-bone rig).
- `katia.glb` (2.6 MB) — Armoured knight companion with glowing teal shield (`Idle`, `Walk`, `Attack`, `Hit`, rigid 3-bone rig).
- `magister_boss.glb` (2.3 MB) — Hooded skeleton mage boss with purple-crystal staff (`Idle`, `Walk`, `Attack`, `Hit`, rigid 3-bone rig).
- `mongo.glb` (2.9 MB) — Feathered teal Velociraptor with red/orange crest and crimson spiked collar (`Idle`, `Walk`, `Attack`, `Hit`, 5-bone rig with tail).
- `gobdozer_boss.glb` (2.9 MB) — Steampunk bulldozer tank with spiked plow (`Idle`, `Walk`, `Attack`, `Hit`, 3-bone rig with animated plow).
- `prop_arch.glb` (2.0 MB) — Stone doorway archway with two lit wall torches (static).
- `prop_pillar.glb` (1.5 MB) — Cropped plain stone pillar (`12k` tris, static).
- `prop_table.glb` (2.0 MB) — Safe Room table, mug, candle, gold chest, and wooden chest set (static).

### Batch 3 — Enemies & Modular Environment (`assets_src/blender/optimize_drive_models3.py`)
- `meth_llama.glb` (2.7 MB) — Wide-eyed fluffy llama enemy (`34.8 MB → 2.7 MB`, `630k → 26k` tris, 5-bone `LlamaRig`, `Idle`, `Walk`, `Attack`, `Hit`).
- `prop_barrel.glb` (1.8 MB) — Red-banded TNT barrel with top fuse, cropped cleanly from the 3-barrel Drive pack (`14k` tris, static).
- `prop_keg.glb` (1.7 MB) — Horizontal spigot keg on wooden cradle, cropped cleanly from the 3-barrel Drive pack (`14k` tris, static).
- `prop_wall.glb` (1.4 MB) — Stylized beveled stone brick wall panel from FBX (`10.7k` tris, 1024px Color + Normal + packed ORM, tiled along perimeter & interior walls, static).

*Unused Drive uploads:* `anthropomorphic mouse 3d model.glb` (duplicate of Mordecai) and `Tripo Demo Model.glb` (horned steampunk robot, unassigned).

## Bespoke Blender 4.0 Stylized Cartoon Model (`assets_src/blender/build_goblin.py`)
- `goblin.glb` (579 KB) — Vibrant emerald-lime Goblin Scrapper with pointed ears, oak buckler shield, and curved notched iron scimitar (`Idle`, `Walk`, `Attack`, `Hit`).

## CC0-1.0 Open-Source Models (KayKit & Quaternius — 11 models)
- Companions/NPCs: `survivor.glb`
- Enemies/Bosses: `bonker.glb`, `revup_cultist.glb`, `ruin_stalker.glb`, `shock_chomper.glb`, `ghoul_minion.glb`
- Environment Props: `prop_chest.glb`, `prop_crates.glb`, `prop_rubble.glb`, `prop_stairs.glb`, `prop_torch.glb`

## Overriding Models
Drop any replacement `.glb` with a matching filename into this folder to override the asset with zero code changes (`AssetLoader.ts` automatically grounds feet at `Y = 0` and binds matching skeletal clips).
