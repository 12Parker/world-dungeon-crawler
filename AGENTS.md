# AGENTS.md — World Dungeon: Earth

Guidance for local coding agents (OpenCode, Claude Code, Cline, etc.) working on **World Dungeon: Earth**, a browser RPG inspired by *Dungeon Crawler Carl* with a Three.js WebGL2 3D mode (BG3-style) and a 2D Classic fallback.

## Stack
- **Frontend:** React 19, TypeScript, Vite (`rolldownOptions` code splitting), vanilla CSS (`src/index.css`)
- **3D Rendering:** Three.js WebGL2 (`src/render3d/`) + GLB models in `public/models/`
- **Backend:** Plain Node.js 24 HTTP server (`server.js`) serving `dist/` plus `/healthz`, `POST /api/dialogue/interview`, and `POST /api/dialogue/npc`
- **Persistence & Auth:** Firebase Auth + Firestore (`src/firebase.ts`, `src/systems/CloudSaveService.ts`)
- **AI Dialogue Providers:** `GEMINI_API_KEY` (`gemini-2.5-flash`) → `OLLAMA_MODEL` (local Ollama `/api/chat`) → deterministic offline studio fallback

## Architecture Map
- `src/App.tsx` — Top-level shell, game loop, HUD bar, keyboard/gamepad wiring, modal mounting, and `window.__PLAYTEST__` QA API
- `src/engine/GameSimulation.ts` — Core simulation (~3,500 lines): rooms, combat, LOS (`hasLineOfSight`), companions (Donut, Mongo, Katia, Elle), loot, crafting, rescues, saves, and `UIStateSnapshot`
- `src/engine/FloorGenerator.ts` — Procedural/authored room graphs (`f1_r0`–`f4_r8`), `1520×920` rooms, walls, clues, POIs
- `src/render3d/` — `SceneManager.ts`, `FloorSceneBuilder.ts`, `CameraDirector.ts`, `AssetLoader.ts`, `TurntableStage.ts`, `DiceCheckOverlay.tsx`
- `src/story/CampaignStateStore.ts` — Persistent `f1_*`–`f4_*` flags, clue journal & minimap pins, discovered recipes, failed combos, NPC rapport, censor heat, interview logs
- `src/story/StorylineData.ts` & `QuestsAndNPCs.ts` — Floor objectives, Odette scripts, Zev 90s-sitcom ciphers, survivor roster, Iron Tangle deduction options
- `src/story/BarNpcData.ts` — All 16 Floor 1–4 Dungeon Bar NPCs, hotspot coordinates over `public/assets/scenes/dungeon_bar.jpg`, flag-reactive greetings, d20-gated clues, and `pinRoomId` / `transitClue` hooks
- `src/systems/ExperimentalCrafting.ts` — 3-slot + modifier tinkering bench, all 20 Floor 1–4 signature crafts, Patch v4.12 glass-flask compliance, fail-forward prototypes, safe fizzles
- `src/systems/CraftingAndMerchants.ts`, `InventorySystem.ts`, `SkillCheckSystem.ts`, `CloudSaveService.ts`
- `src/components/` — Flat-2D illustrated scene modals (`SafeRoomModal.tsx`, `OdetteTalkShowModal.tsx`, `InventorySkillsModal.tsx`, `DungeonBarScene.tsx`, `CraftingWorkbench.tsx`), `CookbookModal.tsx`, `TransitBoardModal.tsx`, `MinimapHUD.tsx`
- `src/ai/DialogueClient.ts` — Typed client wrappers for `/api/dialogue/interview` and `/api/dialogue/npc`
- `server.js` — Static file server + rate-limited structured-JSON dialogue APIs with Gemini, Ollama, and offline fallback
- `docs/STORYLINE_FLOORS_1_4.md` — Canonical storyline reference (room IDs, flags, NPCs, crafts, interview arcs)
- `assets_src/blender/optimize_assets.py` — Blender GLB optimization & verification script (`npm run verify-models`)
- `scripts/playtest.py` — Automated headless Chrome/Playwright WebGL2 + UI end-to-end playtester

## Guardrails (Read Before Editing)
1. **Strict Spoiler Boundary:** **Floors 1–4 (Books 1–3) ONLY.** Never add Floor 5+ spoilers to code, dialogue, prompts, clues, or docs. Check `docs/STORYLINE_FLOORS_1_4.md` before adding narrative content.
2. **Vanilla CSS Only:** Style changes belong in `src/index.css` (and existing inline styles). Do not introduce Tailwind or new CSS frameworks.
3. **Keep Both Renderers Working:** Never remove or break the `3D BG3 / 2D Classic` toggle.
4. **Security & Repo Hygiene:** Do **not** modify `firestore.rules`. Never commit `.env` files, API keys, or `playtest_shots/`.
5. **Scope Edits Carefully:** `src/engine/GameSimulation.ts` is large—read only the targeted line ranges you need, keep changes minimal, and commit after each self-contained feature.
6. **Input Guard:** When adding form elements (`input`, `textarea`, `select`), keep `App.tsx`'s `onKeyDown` guard intact so typing does not fire game hotkeys.

## Local Development on Mac (with Ollama)
1. Start Ollama with a 64K context window (recommended for coding agents and local dialogue):
   ```bash
   OLLAMA_CONTEXT_LENGTH=65536 ollama serve
   ```
   Verify with `ollama ps` that `RUNNER` shows `mlx` and `PROCESSOR` shows `100% GPU`.
2. **Frontend hot reload:**
   ```bash
   npm install
   npm run dev
   ```
3. **Full local server powered by your Ollama model (Odette, Zev, & all 16 Bar NPCs):**
   ```bash
   npm run build
   OLLAMA_MODEL=qwen3.8:27b npm start
   ```
   *(Optional: override the Ollama URL with `OLLAMA_HOST=http://127.0.0.1:11434`. If `GEMINI_API_KEY` is set, Gemini takes priority over Ollama. If neither is set or Ollama is offline, `server.js` falls back cleanly to the deterministic Studio Script engine.)*

## Verification Commands
Run after every change before committing:
```bash
npm run build && npm run lint
```
*(Expect `0` lint errors; 5 pre-existing React Compiler warnings in `src/App.tsx` are known.)*

When touching 3D models or scenes:
```bash
npm run verify-models
```
Full headless WebGL2 + UI playtest (requires Python Playwright + Chrome):
```bash
npm run playtest
```

## Notes for Local Coding Models
- Work on **one focused task per session**, commit, then start a fresh session to keep context clean.
- Use `rg` / targeted line reads instead of loading all of `src/engine/GameSimulation.ts` at once.
- When changing `server.js` dialogue handlers, keep JSON keys backward compatible with `src/ai/DialogueClient.ts` and preserve the Floors 1–4 spoiler guard in system prompts.
