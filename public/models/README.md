# CC0-1.0 3D Models (`.glb`)

All **25** models in this folder (~11 MB total) are verified **CC0-1.0 (Public Domain)** assets from **KayKit** and **Quaternius** — see [`LICENSES.md`](./LICENSES.md) for full provenance.

Rigged KayKit character GLBs have been losslessly animation-pruned to the 9 gameplay clips (`Idle`, `Walking_A`, `Running_A`, `Unarmed_Melee_Attack_Punch_A`, `1H_Melee_Attack_Chop`, `Block`, `Spellcast_Shoot`, `Hit_A`, `Death_A`) so initial browser loads stay fast.

## Bundled Assets

### Party, Mentor & Survivors
- `carl.glb` — Quaternius `Beach.glb` barefoot base (heart-patterned boxer shorts texture applied at runtime in `CharacterMeshFactory.ts`, plus live gear/hat sockets)
- `mongo.glb` — Quaternius `Velociraptor.glb` (6 anims)
- `katia.glb` — KayKit rigged knight/warrior (9 anims + runtime `SHIELD` / `RAM` / `ANCHOR` stance props)
- `elle.glb` — KayKit rigged mage (9 anims + orbiting ice shards)
- `mordecai.glb` — Quaternius `Rat.glb` (6 anims + brass ledger prop)
- `survivor.glb` — KayKit rigged NPC (9 anims, used for Meadow Lark rescues & mini-boss variants)

*(Princess Donut uses a bespoke sculpted 3D Persian show cat in `CharacterMeshFactory.ts` with mane ruff, emerald eyes, catchlights, 5-point jeweled tiara, and animated plume tail.)*

### Enemies & Bosses (Floors 1–4)
- `goblin.glb`, `bonker.glb`, `revup_cultist.glb`, `ruin_stalker.glb`, `ghoul_minion.glb` (KayKit, 9 anims each)
- `meth_llama.glb` (Quaternius `Alpaca.glb`, 13 anims)
- `shock_chomper.glb` (Quaternius `Spider.glb`, 5 anims)
- `gobdozer_boss.glb` (Quaternius `Tank2.glb`, 4 anims + steel bulldozer blade)
- `magister_boss.glb` (KayKit, 9 anims + 6 orbiting soul crystals)

*(Krakaren & Rage Elemental use bespoke procedural 3D sculpts; Ghoul Amalgam fuses 3× `SkeletonUtils`-cloned `ghoul_minion.glb` meshes around a glowing crimson core.)*

### Environment Props
- `prop_arch.glb`, `prop_barrel.glb`, `prop_chest.glb`, `prop_crates.glb`, `prop_keg.glb`, `prop_pillar.glb`, `prop_rubble.glb`, `prop_stairs.glb`, `prop_table.glb`, `prop_torch.glb`

## Overriding Models

Drop any replacement `.glb` with a matching filename into this folder to override the bundled asset with zero code changes (`AssetLoader.ts` automatically normalizes height, grounds feet at `Y = 0`, and binds matching skeletal clips).
