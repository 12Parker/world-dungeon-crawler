# World Dungeon: Earth — 3D Asset Library (`.glb`)

This folder holds **32** browser-ready `.glb` assets (`64 MB` total): **27 custom user-provided Tripo3D models** (optimized, welded before decimation, 1024px PBR textured, and rigged across Batches 1–4) and **5 remaining verified CC0-1.0 KayKit & Quaternius models**.

See [`LICENSES.md`](./LICENSES.md) for provenance.

## Custom Tripo3D Models (User-Provided — 27 models)

### Batch 1 — Hero Trio (`assets_src/blender/optimize_drive_models.py`)
- `carl.glb` (2.57 MB) — Barefoot brawler Carl in leather jacket, red heart boxers, conductor hat, riveted steel Sapper Gauntlets, and spiked kneepads (`31.3 MB → 2.57 MB`, `~28k` tris, 15 bones, `Idle`, `Walk`, `Attack`, `Hit`).
- `donut.glb` (2.54 MB) — Fluffy ginger-tortoiseshell Persian show cat Princess Donut with emerald eyes, whiskers, curled tail, and jeweled gold tiara (`38.3 MB → 2.54 MB`, `~26k` tris, 5 bones, `Idle`, `Walk`, `Attack`).
- `mordecai.glb` (2.41 MB) — Rat-kin guild manager Mordecai in tweed waistcoat with spectacles, pocket watch chain, and Guild Ledger (`31.8 MB → 2.41 MB`, `~26k` tris, 4 bones, `Idle`).

### Batch 2 — Cast, Bosses & Dungeon Props (`assets_src/blender/optimize_drive_models2.py`)
- `elle.glb` (2.55 MB) — Chibi ice mage companion with crystal staff (`Idle`, `Walk`, `Attack`, `Hit`, rigid 3-bone rig).
- `katia.glb` (2.63 MB) — Armoured knight companion with glowing teal shield (`Idle`, `Walk`, `Attack`, `Hit`, rigid 3-bone rig).
- `magister_boss.glb` (2.32 MB) — Hooded skeleton mage boss with purple-crystal staff (`Idle`, `Walk`, `Attack`, `Hit`, rigid 3-bone rig).
- `mongo.glb` (3.00 MB) — Feathered teal Velociraptor with red/orange crest and crimson spiked collar (`Idle`, `Walk`, `Attack`, `Hit`, 5-bone rig with tail).
- `gobdozer_boss.glb` (3.04 MB) — Steampunk bulldozer tank with spiked plow (`Idle`, `Walk`, `Attack`, `Hit`, 3-bone rig with animated plow).
- `prop_arch.glb` (2.01 MB) — Stone doorway archway with two lit wall torches (static).
- `prop_pillar.glb` (1.52 MB) — Cropped plain stone pillar (`12k` tris, static).
- `prop_table.glb` (2.01 MB) — Safe Room table, mug, candle, gold chest, and wooden chest set (static).

### Batch 3 — Enemies & Modular Environment (`assets_src/blender/optimize_drive_models3.py`)
- `meth_llama.glb` (2.78 MB) — Wide-eyed fluffy llama enemy (`34.8 MB → 2.78 MB`, `630k → 26k` tris, 5-bone `LlamaRig`, `Idle`, `Walk`, `Attack`, `Hit`).
- `prop_barrel.glb` (1.81 MB) — Red-banded TNT barrel with top fuse, cropped cleanly from the 3-barrel Drive pack (`14k` tris, static).
- `prop_keg.glb` (1.76 MB) — Horizontal spigot keg on wooden cradle, cropped cleanly from the 3-barrel Drive pack (`14k` tris, static).
- `prop_wall.glb` (1.37 MB) — Stylized beveled stone brick wall panel from FBX (`10.7k` tris, 1024px Color + Normal + packed ORM, tiled along perimeter & interior walls, static).

### Batch 4 — Waves 1 & 2 via Unified Manifest (`assets_src/blender/optimize_assets.py`)
All 11 decimated Tripo 1K GLBs were processed with vertex welding (`bmesh.ops.remove_doubles` at `0.0005`) *before* `DECIMATE` to eliminate split UV-island seam cracks, plus undecimated `prop_floor.glb`:
- `goblin.glb` (2.92 MB) — Stylized green Goblin Scrapper in clean A-pose (`1.35M → 24k` tris, `187,774 → 1,998` boundary edges, `humanoid_rigid`).
- `revup_cultist.glb` (2.64 MB) — Floor 2 teal-robed Rev-Up cultist with glowing cyan orb staff (`837k → 26k` tris, `humanoid_rigid`).
- `krakaren_boss.glb` (2.91 MB) — Floor 2 Krakaren cosmic octopus boss with glowing cyan markings (`1.25M → 30k` tris, `120,544 → 8` boundary edges, `tentacle_boss`).
- `hoarder_miniboss.glb` (3.24 MB) — Floor 1 Hoarder trash-ogre mini-boss with spiked club (`2.57M → 28k` tris, `277,250 → 172` boundary edges, `humanoid_rigid`).
- `juicer_miniboss.glb` (3.10 MB) — Floor 2 Juicer jacked gym brute mini-boss with dumbbell (`1.56M → 28k` tris, `humanoid_rigid`).
- `ruin_stalker.glb` (2.66 MB) — Floor 3 winged horned gargoyle Nightgaunt (`471k → 26k` tris, `72,438 → 4` boundary edges, `humanoid_rigid`).
- `circus_miniboss.glb` (2.71 MB) — Floor 3 Dark Circus Ringmaster mini-boss in crimson coat & top hat (`863k → 28k` tris, `humanoid_rigid`).
- `prop_chest.glb` (1.91 MB) — Wood, iron & brass dungeon loot chest (`570k → 12k` tris, static).
- `prop_rubble.glb` (2.02 MB) — Collapsed cinderblock & splintered timber rubble pile (`2.30M → 10k` tris, static).
- `prop_stairs.glb` (1.85 MB) — Stone stairwell opening with iron railings & descending archway (`862k → 16k` tris, static).
- `prop_torch.glb` (1.83 MB) — Standing wrought-iron tripod brazier torch (`346k → 10k` tris, static).
- `prop_floor.glb` (1.33 MB) — Sculpted moss-trimmed stone flagstone slab (`StoneFloor.zip` FBX + 4 PBR maps, `6,113` polys undecimated, rendered via a single `5×3` `THREE.InstancedMesh` draw call on Floor 1).

*Skipped / unused Drive uploads:* `StoneWall.zip` (duplicate of `prop_wall.glb`), `anthropomorphic mouse 3d model.glb` (duplicate of `mordecai.glb`), and `Tripo Demo Model.glb` (horned steampunk robot, unassigned).

*Pending uploads:* `prop_crates.glb` (still using CC0 placeholder) and Wave 3 assets.

## CC0-1.0 Open-Source Models (KayKit & Quaternius — 5 remaining)
- Companions/NPCs: `survivor.glb`
- Enemies/Bosses: `bonker.glb`, `shock_chomper.glb`, `ghoul_minion.glb`
- Environment Props: `prop_crates.glb`

## Overriding Models
Drop any replacement `.glb` with a matching filename into this folder to override the asset with zero code changes (`AssetLoader.ts` automatically grounds feet at `Y = 0` and binds matching skeletal clips).
