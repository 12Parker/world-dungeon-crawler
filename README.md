# World Dungeon: Earth (Floors 1–4)

A browser-based **Tactical Reflex** action RPG inspired by *Dungeon Crawler Carl* (strictly scoped to **Floors 1–4 / Books 1–3** with zero Floor 5+ spoilers).

**Live Demo:** https://world-dungeon-earth-472441097428.us-west2.run.app

## Features Implemented (Phases 1–4)

- **Tactical Reflex Combat (Hybrid Real-Time + 0.08x Slow-Motion):** Hold `Shift` or `Tab` to dilate time, dodge telegraphed boss attacks, line up barefoot stomps, and snatch incoming hazards mid-flight.
- **Multi-Room Fog-of-War & Boss Set-Pieces:** 5 interconnected rooms per floor across Floor 1 (Tutorial Dungeon), Floor 2 (The Borough & MLM Cult), Floor 3 (Overworld Ruins, Dark Circus & Doomsday Core), and Floor 4 (Iron Tangle Subway & Employee Portal).
- **Companions & Talk Shows:** Shoulder-mounted Princess Donut, velociraptor Mongo, morphing Katia (`SHIELD` / `RAM` / `ANCHOR` stances via `[V]`), Frost Maiden Elle, and inter-floor Odette talk show broadcasts.
- **Graphics & Procedural Audio (Phase 3):** Layered paper-doll rigs showing equipped gear (and bare feet vs. boots), per-floor baked tilesets with parallax star dome and subway tracks, radial darkness lighting with point lights/particles/decals, per-speaker voice-blip synth, and ambient floor loops.
- **Stasis Physics 2.0 & Borant Patch v4.12 (Phase 4):** Catch enemy-thrown goblin grenades, capturable arcane orbs, and explosive barrels with `[F]`, preserving fuse ms, temperature, and vector. Starting Floor 3, Borant Patch v4.12 requires Empty Glass Flasks to bottle volatile liquids.
- **Usage-Based Skills (Lvl 1–15 / Primal Lvl 20):** Six organic skills (*Explosives Handling*, *Foot-to-Face Pugilism*, *Magic Missile*, *Trap Disarming*, *Armor Mass Control*, *Crowd Work*) with milestone mutations at Levels 5, 10, 15, and Primal-only Level 20 capstones.
- **Bopca Diner, Vendors & Crafting Benches:** Spend Gold on floor-duration Bopca meals, neutral Borant vending, alignment-unlocked **Desperado Club** / **Club Vanquisher** merchants, **Mordecai's Alchemy Bench**, and **Carl's Sapper Table**.
- **System AI Director 2.0:** 36 behavioral achievement triggers, adaptive loot boxes, dynamic playstyle mutations, anti-camping ambushes, covert *Dungeon Anarchist's Cookbook*, and live mid-combat **Sponsor Challenges**.
- **Branching Quests, 9-Room Floors & Iron Tangle Puzzle (Phase 5):** All 4 floors now feature 9-room 4x3 fog-of-war maps with **Meadow Lark survivor rescues** (Imani, Elle, Brandon & Chris, Guild Master Vex, Abyss Line-4 Crawlers) unlocking `[R]` cooperative assists; the **6-Hour Stairwell Gamble / Collapse Rush** on Floors 1–2; a 3-clue **Dark Circus** chain extending the Floor 3 Doomsday fuse; **Ghoul Generators** and an interactive **Transit Line Deduction Board** (`[M]`) on Floor 4; plus **Odette Highlight Reels** and **coded 90s-sitcom Zev cipher chats**.
- **Cloud Saves, Heirloom Mode, Community Voting & Polish (Phase 6):** Owner-only cloud campaign saves (`crawler_saves/{uid}`), **Roguelite Heirloom Mode** (inheriting *Cookbook* access + a Memorial Box after a run ends), atomic `.toSet()` UID-verified *Cookbook* upvoting, **Live Galactic Broadcast Ticker**, hardened **5/5 Firestore rules**, lazy-loaded modal code-splitting, **HTML5 Gamepad API** support, and toggleable mobile/tablet touch controls.
- **v2.0 BG3-Style 3D Edition (Phases 7–11):** Unified **Three.js WebGL2** PBR 3D dungeon world extruded directly from our 9-room blueprints with **free-orbit camera** (Middle/Right drag, `[Z]`/`[U]`, Scroll zoom, `[Home]` reset), **25 bundled CC0-1.0 KayKit & Quaternius `.glb` assets** (11 MB total in `public/models/`, pruned to 9 core skeletal clips each with live `AnimationMixer` playback), **bespoke sculpted 3D Princess Donut**, **Carl's heart-patterned boxers & live gear sockets**, **BG3 circular compass minimap + vertical party portraits + ornate bottom action tray**, **3D drag-to-spin pedestal Character Sheet** (`[I]`), **over-the-shoulder cinematic 3D dialogue stage** (`Talk`), and **true 20-face engraved obsidian-and-gold 3D Syndicate d20 skill checks** (opposing faces sum to 21; dialogue, puzzles & merchant haggling — keeping combat pure Tactical Reflex!). Includes a `3D BG3 / 2D Classic` fallback toggle.
- **Cloud Persistence:** Firebase Auth (Google Sign-In) + Firestore (`cookbook_notes`, `crawler_runs`, `crawler_saves`), served from Google Cloud Run.

## Controls

| Action | Key / Mouse |
| --- | --- |
| Move | `WASD` / Arrow Keys |
| Free-Orbit 3D Camera (BG3 Style) | Drag Middle/Right Click or `[Z]`/`[U]` / `[`/`]` |
| Camera Zoom / Reset Orbit | Mouse Wheel / `Home` |
| Gauntlet Jab | Left Click |
| Barefoot Smush Stomp AoE | `Space` |
| Donut Magic Missiles | `Q` / Short Right Click |
| Mongo Pounce / Open Safe Room | `E` |
| Tactical Reflex (0.08x Time) | Hold `Shift` / `Tab` |
| Light Dynamite (2.2s fuse) | `G` |
| Capture Hazard to Stasis | `F` |
| Throw Next Stasis Hazard | `T` |
| Cycle Katia Stance (F3+) | `V` |
| Call Rescued Party Assist | `R` |
| Transit Line Deduction Board (F4) | `M` |
| Sanitation Violation (F1–F2) | `X` |
| Potion Belt (Phase / Regen / Mana) | `1` / `2` / `3` |
| 3D Character Sheet, Bag & Skills | `I` |
| Over-the-Shoulder NPC Dialogue | `Talk` button |
| Anarchist's Cookbook (once unlocked) | `C` |

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, HTML5 Canvas 2D, Web Audio API, Vanilla CSS
- **Backend / Hosting:** Node.js static server (`server.js`), Google Cloud Run, Firebase Auth, Cloud Firestore

## Local Development

```bash
npm install
npm run dev      # Start Vite dev server
npm run build    # Type-check & build production bundle
npm run lint     # Run oxlint
npm start        # Serve ./dist on PORT (default 8080)
```
