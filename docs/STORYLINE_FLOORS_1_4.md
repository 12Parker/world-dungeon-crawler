# Storyline Bible — Floors 1–4 (Books 1–3)

In-repo reference mirror for `CampaignStateStore`, AI-driven Odette/Zev interviews, interactive Dungeon Bar NPCs, and the Experimental Crafting Workbench.
Strictly **Floors 1–4 / Books 1–3** — zero Floor 5+ spoilers.

## Floor Room Mapping
- **Floor 1 (Seattle Cinderblock Borough):** `f1_r0` Safe Room, `f1_r1` Meth-Llama Crossroads, `f1_r2` Hoarder's Trash Den [Mini-Boss], `f1_r3` Goblin Engineer Staging Hall, `f1_r4` Gob-Dozer & Stairwell [Boss], `f1_r5` Imani's Barricade, `f1_r6` Meadow Lark Wing (Elle), `f1_r7` Goblin Powder Cache, `f1_r8` Collapsed Utility Bypass.
- **Floor 2 (The Rev-Up Moonshine Network):** `f2_r0` Safe Room, `f2_r1` Moonshine Vat Hall, `f2_r2` Juicer's Squat Rack [Mini-Boss], `f2_r3` Diamond-Tier Lobby, `f2_r4` Krakaren Clone & Stairwell [Boss], `f2_r5` Brandon & Chris Holdout, `f2_r6` Distribution Hub, `f2_r7` Underground Speakeasy Cellar, `f2_r8` Borough Plaza (Collapse Rush Vault).
- **Floor 3 (Overworld Ruins & Dark Circus):** `f3_r0` Guild & Transformation Beds, `f3_r1` Ruined Courtyard, `f3_r2` Dark Circus Tent [Mini-Boss], `f3_r3` Soul-Crystal Conduit Causeway, `f3_r4` Doomsday Reactor & Stairwell [Boss], `f3_r5` Mentor Sanctum (Vex), `f3_r6` Hall of Mirrors (Clue 2), `f3_r7` Auxiliary Reactor Relay, `f3_r8` Circus Midway (Clue 1).
- **Floor 4 (The Iron Tangle):** `f4_r0` Station #83, `f4_r1` Yellow Line Car #2, `f4_r2` Engine Bulkhead & Pooka Dealer [Mini-Boss], `f4_r3` Stop #436 Abyss & Employee Portal, `f4_r4` Station #48 Ghoul Amalgam & Stairwell [Boss], `f4_r5` Ghoul Generator Car A, `f4_r6` Express Transfer Car (Transit Clue), `f4_r7` Ghoul Generator Car B, `f4_r8` Abyss Siding (Crawler Rescue).

## Core Campaign Flags (`f1_*`–`f4_*`)
- **F1:** `f1_meadow_lark_rescued`, `f1_hoarder_keepsakes`, `f1_footwear_stance`, `f1_sapper_cache`, `f1_goblin_engineers`, `f1_donuts_spotlight`
- **F2:** `f2_vat_policy`, `f2_juicer_dare`, `f2_downline_ledger`, `f2_brandon_chris_rescued`, `f2_rage_elemental_dissolved`, `f2_club_allegiance_tilt`, `f2_plaza_vault_rush`
- **F3:** `f3_transfig_build`, `f3_club_allegiance`, `f3_vex_rescued`, `f3_circus_sabotage_tier` (`0..3`), `f3_patch_v412_stance`, `f3_cookbook_25th_unlocked`, `f3_cookbook_stealth_intact`, `f3_doomsday_resolution`
- **F4:** `f4_pooka_route`, `f4_conductor_hat`, `f4_generators_state`, `f4_abyss_crawlers`, `f4_pooka_vial_choice`, `f4_cookbook_rail_note`, `f4_finale_broadcast_stance`

## Bar / Hub NPC Cast (16 NPCs across 4 Floors)
- **F1:** Mordecai (Rat-Kin), Bopca Custodian #412 "Squeaks", Imani, Elle McGibbons
- **F2:** Barnaby the Bopca Barkeep, "Silver-Tier" Salome, Mordecai & Meadow Lark Booth (Brandon & Chris), Vexxil "Double-Clip" Thorne
- **F3:** Katia Grim, Bram "Calliope" Vance, Dagger-Tooth Sal (Desperado) & Stewardess Aurelia (Vanquisher), Guild Master Vex
- **F4:** Conductor Barnaby "Whistle-Stop" Vance, Frost Maiden Elle & Katia Grim, Slick-Ear Pip (Pooka Informant), Mordecai

## Experimental Crafting Signatures (20 Crafts)
- **F1:** Cinderblock Claymore, Bad-Batch Llama Glass-Banger, Hoarder's Arc-Toaster Taser Mine, Mordecai's Desperation Molotov, Nichrome Hair-Trigger Pocket Popper
- **F2:** Bootleg Napalm Molotov, Juicer's Chalk-Dust Flashbang, Spiked Rev-Up Turbo-Tonic, Krakaren Sucker Sticky-Mine, Sanitation-Grade Septic Bomb
- **F3:** Patch-Compliant Bottled Moonshine Molotov, Soul-Crystal Harmonic Resonator, Katia Mass-Shrapnel Sabot Shell, Circus Flash-Powder Magnesium Canister, Wax-Sealed Hair-Trigger Stasis Charge
- **F4:** Third-Rail Arc Mine, Abyssal Flare Decoy Charge, Amalgam Armor-Cracker Thermite, Overclocked Pooka Adrenaline Draught, Cryo-Static Coolant Flask

## Interview & Green Room Arcs
- **Odette Ep 1 (`ODETTE_INTERVIEWS[2]`):** Zev *Seinfeld* cipher (`zev_ep2_seinfeld_ok`) → 4-beat Gob-Dozer/Meadow Lark interview.
- **Odette Ep 2 (`ODETTE_INTERVIEWS[3]`):** High audio sweep (`censorHeat`) → 4-beat Krakaren/Rage Elemental/Transfiguration preview.
- **Odette Ep 3 (`ODETTE_INTERVIEWS[4]`):** *Fresh Prince* cipher → Emergency ratings special & anti-revolutionary steering before Iron Tangle.
- **Act I Epilogue (`f4_r4`):** *Friends* cipher → Dynamic F1–F4 ledger recap + closing stance (`anarchist_solidarity` / `royal_spectacle` / `barefoot_menace`).
