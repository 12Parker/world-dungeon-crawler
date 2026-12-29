# Option A — Drop-In 3D Models (`.glb`)

`AssetLoader.ts` checks this folder once per rig key and seamlessly upgrades the built-in procedural PBR 3D rig whenever a matching `.glb` file is present (zero code changes needed).

Supported keys (Floors 1–4):
- `carl.glb` (replaces Carl body inside the live gear/Donut socket root)
- `mordecai.glb` (rat-kin mentor for safe rooms & over-the-shoulder dialogue)
- `goblin.glb`, `meth_llama.glb`, `revup_cultist.glb`, `bonker.glb`, `ruin_stalker.glb`, `shock_chomper.glb`
- `hoarder_miniboss.glb`, `juicer_miniboss.glb`, `circus_miniboss.glb`, `pooka_miniboss.glb`
- `gobdozer_boss.glb`, `krakaren_boss.glb`, `magister_boss.glb`, `ghoul_amalgam_boss.glb`

Recommended specs for fast browser loading:
- Draco or Meshopt compressed `.glb`, `< 1.5 MB` per character, `< 4 MB` per boss
- Faces `+Z` forward, feet planted at `Y = 0`
