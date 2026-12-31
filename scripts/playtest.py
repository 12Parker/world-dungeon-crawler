#!/usr/bin/env python3
"""Automated WebGL2 Play Tester for World Dungeon: Earth.

Launches headless Google Chrome (SwiftShader WebGL2) via Playwright, walks
through Floors 1-4, party close-ups, combat, bosses, moonshine kegs,
Inventory 3D turntable, and Mordecai dialogue close-up, capturing numbered
screenshots + telemetry JSON so every visual change can be verified in-game.

Usage:
    python3 scripts/playtest.py [--url https://...] [--port 4179] [--out playtest_shots]
"""

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

CHROME_PATH = "/usr/bin/google-chrome"
WEBGL_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--no-sandbox",
    "--disable-dev-shm-usage",
]


def wait_for_server(url: str, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2.0) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Server did not become ready at {url} within {timeout}s")


def wait_for_assets(page, timeout_ms: int = 25000) -> dict:
    page.evaluate(f"() => window.__PLAYTEST__?.waitForAssets({timeout_ms})")
    page.wait_for_timeout(450)
    return page.evaluate("() => window.__PLAYTEST__?.getTelemetry()")


def snap_cam(page, yaw: float, pitch: float, distance: float) -> None:
    page.evaluate(
        "([y, p, d]) => window.__PLAYTEST__?.setCamera({ yaw: y, pitch: p, distance: d, snap: true })",
        [yaw, pitch, distance],
    )
    page.wait_for_timeout(350)


def check_stage_brightness(img_path: Path) -> tuple[float, float]:
    im = Image.open(img_path).convert("RGB").crop((20, 190, 1260, 700))
    stat = ImageStat.Stat(im)
    mean_rgb = sum(stat.mean) / 3.0
    std_rgb = sum(stat.stddev) / 3.0
    return round(mean_rgb, 2), round(std_rgb, 2)


def main() -> int:
    ap = argparse.ArgumentParser(description="Automated WebGL2 Play Tester")
    ap.add_argument("--url", default=None, help="Existing server URL (skips spawning node server.js)")
    ap.add_argument("--port", type=int, default=4179, help="Local port when spawning node server.js")
    ap.add_argument("--out", default="playtest_shots", help="Output directory for screenshots & report.json")
    args = ap.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    server_proc = None
    target_url = args.url
    if not target_url:
        target_url = f"http://127.0.0.1:{args.port}"
        env = os.environ.copy()
        env["PORT"] = str(args.port)
        server_proc = subprocess.Popen(
            ["node", "server.js"],
            cwd=str(repo_root),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )
        wait_for_server(f"{target_url}/healthz")

    console_errors: list[str] = []
    page_errors: list[str] = []
    http_errors: list[dict] = []
    blank_shots: list[str] = []
    shots: list[dict] = []

    def record_shot(page, filename: str, label: str, extra: dict | None = None) -> dict:
        tel = wait_for_assets(page)
        dest = out_dir / filename
        page.screenshot(path=str(dest))
        mean_rgb, std_rgb = check_stage_brightness(dest)
        is_blank = mean_rgb < 12.0 or std_rgb < 6.0
        if is_blank:
            blank_shots.append(f"{filename} (mean={mean_rgb}, std={std_rgb})")
        entry = {"file": filename, "label": label, "meanRGB": mean_rgb, "stdRGB": std_rgb, "telemetry": tel}
        if extra:
            entry.update(extra)
        shots.append(entry)
        loaded_n = len((tel or {}).get("assets", {}).get("loaded", []))
        failed = (tel or {}).get("assets", {}).get("failed", [])
        status = "BLANK!" if is_blank else f"rgb={mean_rgb}/{std_rgb}"
        print(f"  [SHOT] {filename:32s} | {label:28s} | {status:16s} | loaded={loaded_n} failed={failed}", flush=True)
        return tel

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=CHROME_PATH,
                headless=True,
                args=WEBGL_ARGS,
            )
            context = browser.new_context(viewport={"width": 1280, "height": 720})
            page = context.new_page()

            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
            )

            def on_response(resp):
                if resp.status >= 400 and ("/models/" in resp.url or "/assets/" in resp.url):
                    http_errors.append({"url": resp.url, "status": resp.status})

            page.on("response", on_response)

            print(f"[PLAYTEST] Navigating to {target_url}", flush=True)
            page.goto(target_url, wait_until="networkidle", timeout=30000)
            page.wait_for_selector("#btn-enter-dungeon-f1", timeout=15000)
            page.wait_for_function("() => Boolean(window.__PLAYTEST__)", timeout=10000)

            # 01: Title Prologue
            page.screenshot(path=str(out_dir / "01_title_prologue.png"))
            print("  [SHOT] 01_title_prologue.png            | Title Prologue", flush=True)

            # 02: Floor 1 Safe Room wide (verify WebGL2 + Carl GLB)
            page.click("#btn-enter-dungeon-f1")
            page.wait_for_function("() => window.__PLAYTEST__?.getTelemetry()?.started === true", timeout=15000)
            tel_f1 = record_shot(page, "02_f1_saferoom_wide.png", "Floor 1 Safe Room Wide")

            # 03: Walk/turn test + close-up of heroes (Carl, Donut, Mongo, Mordecai, Safe Room table)
            before_pos = dict(tel_f1["player"])
            page.evaluate("() => window.__PLAYTEST__.walkFrames(['KeyD', 'KeyS'], 14)")
            snap_cam(page, 0.35, 0.44, 7.2)
            tel_cu = record_shot(page, "03_f1_heroes_closeup.png", "Floor 1 Heroes Close-Up")
            after_pos = dict(tel_cu["player"])
            moved_dist = ((after_pos["x"] - before_pos["x"]) ** 2 + (after_pos["y"] - before_pos["y"]) ** 2) ** 0.5
            print(f"  [MOVE] Carl moved {moved_dist:.1f}px, facing={after_pos['facingAngle']:.2f} rad", flush=True)

            # 03b: Automated Mongo Wall-LOS Test (in f1_r0 across the central vertical wall)
            wall_info = page.evaluate("() => window.__PLAYTEST__.getTelemetry().room")
            vwall = wall_info["walls"][0]
            gob_before = wall_info["enemies"][0]
            assert gob_before["x"] > vwall["x"] + vwall["w"], f"Expected goblin on right side of wall: {gob_before} vs {vwall}"
            test_x = vwall["x"] - 75
            test_y = vwall["y"] + vwall["h"] / 2
            page.evaluate("([x, y]) => { window.__PLAYTEST__.gotoRoom('f1_r0', x, y); }", [test_x, test_y])
            page.evaluate("() => window.__PLAYTEST__.triggerAction('pounce')")
            after_wall = page.evaluate("() => window.__PLAYTEST__.getTelemetry().room")
            gob_after = next(e for e in after_wall["enemies"] if e["id"] == gob_before["id"])
            assert gob_after["hp"] == gob_before["hp"], f"FAIL: Mongo attacked through wall! hp {gob_before['hp']} -> {gob_after['hp']}"
            assert after_wall["mongo"]["x"] < vwall["x"], f"FAIL: Mongo crossed wall! mongo.x={after_wall['mongo']['x']} wall.x={vwall['x']}"
            print(f"  [LOS]  PASS — Mongo blocked by wall (goblin HP stayed {gob_after['hp']}, mongo.x={after_wall['mongo']['x']:.1f} < wall.x={vwall['x']})", flush=True)

            # 04: Floor 1 Meth-Llama Crossroads (new llama + goblins + pillars + TNT barrel + brick walls)
            page.evaluate("() => window.__PLAYTEST__.gotoRoom('f1_r1')")
            wait_for_assets(page)
            page.evaluate("() => window.__PLAYTEST__.triggerAction('attack')")
            snap_cam(page, 0.25, 0.60, 14.5)
            record_shot(page, "04_f1_meth_llama_combat.png", "Floor 1 Meth Llama Combat")

            # 15: Automated POI + Ground Loot Test in f1_r1
            r1_state = page.evaluate("() => window.__PLAYTEST__.getTelemetry().room")
            target_poi = next((p for p in r1_state["pois"] if p["kind"] != "field_workbench" and not p["looted"]), None)
            assert target_poi is not None, "Expected at least one unlooted POI in f1_r1"
            page.evaluate("([x, y]) => window.__PLAYTEST__.gotoRoom('f1_r1', x, y)", [target_poi["x"] - 48, target_poi["y"]])
            wait_for_assets(page)
            snap_cam(page, 0.25, 0.56, 11.2)
            record_shot(page, "15_f1_poi_loot_room.png", "Floor 1 Interactive POI & Loot")
            loot_cnt_before = len(r1_state["groundLoot"])
            gold_before = r1_state["gold"]
            inv_before = r1_state["inventoryTotal"]
            page.evaluate("() => window.__PLAYTEST__.triggerAction('interact')")
            r1_after_open = page.evaluate("() => window.__PLAYTEST__.getTelemetry().room")
            poi_after = next(p for p in r1_after_open["pois"] if p["id"] == target_poi["id"])
            assert poi_after["looted"] is True, f"FAIL: POI {target_poi['id']} did not open!"
            assert len(r1_after_open["groundLoot"]) > loot_cnt_before, f"FAIL: Opening POI spawned no groundLoot!"
            page.evaluate("() => window.__PLAYTEST__.triggerAction('interact')")
            r1_after_loot = page.evaluate("() => window.__PLAYTEST__.getTelemetry().room")
            gained = (r1_after_loot["gold"] > gold_before) or (r1_after_loot["inventoryTotal"] > inv_before)
            assert gained, f"FAIL: Looting dropped items did not increase gold/inventory! ({gold_before}->{r1_after_loot['gold']}, {inv_before}->{r1_after_loot['inventoryTotal']})"
            print(f"  [LOOT] PASS — Opened {target_poi['name']} -> spawned drops -> picked up (gold {gold_before}->{r1_after_loot['gold']}, inv {inv_before}->{r1_after_loot['inventoryTotal']})", flush=True)

            # 05: Floor 1 Gob-Dozer Boss
            page.evaluate("() => window.__PLAYTEST__.gotoRoom('f1_r4')")
            wait_for_assets(page)
            snap_cam(page, -0.25, 0.60, 16.0)
            record_shot(page, "05_f1_gobdozer_boss.png", "Floor 1 Gob-Dozer Boss")

            # 06: Floor 2 Bootleg Moonshine Vat Hall (new horizontal spigot kegs!)
            page.evaluate("() => { window.__PLAYTEST__.startFloor(2); window.__PLAYTEST__.gotoRoom('f2_r1'); }")
            wait_for_assets(page)
            snap_cam(page, 0.20, 0.64, 15.0)
            record_shot(page, "06_f2_moonshine_kegs.png", "Floor 2 Moonshine Kegs")

            # 07: Floor 3 Full Party (Carl, Donut, Mongo, Katia, Elle) vs Magister Boss
            page.evaluate("() => { window.__PLAYTEST__.startFloor(3); window.__PLAYTEST__.triggerAction('closeModals'); window.__PLAYTEST__.gotoRoom('f3_r4', 760, 460); window.__PLAYTEST__.enableAllCompanions(); }")
            wait_for_assets(page)
            snap_cam(page, 0.15, 0.56, 16.5)
            record_shot(page, "07_f3_party_magister.png", "Floor 3 Party vs Magister")

            # 08: Floor 4 Iron Tangle Subway Car
            page.evaluate("() => { window.__PLAYTEST__.startFloor(4); window.__PLAYTEST__.gotoRoom('f4_r0'); }")
            wait_for_assets(page)
            snap_cam(page, 0.15, 0.72, 16.5)
            record_shot(page, "08_f4_iron_tangle.png", "Floor 4 Iron Tangle")

            # 09: Inventory 3D Turntable Pedestal
            page.evaluate("() => window.__PLAYTEST__.triggerAction('openBag')")
            page.wait_for_timeout(900)
            record_shot(page, "09_inventory_turntable.png", "Inventory 3D Turntable")

            # 10: Dialogue Over-the-Shoulder Close-Up with Mordecai (Floor 1 Safe Room)
            page.evaluate("() => { window.__PLAYTEST__.triggerAction('closeModals'); window.__PLAYTEST__.startFloor(1); window.__PLAYTEST__.gotoRoom('f1_r0'); }")
            wait_for_assets(page)
            page.evaluate("() => window.__PLAYTEST__.triggerAction('openDialogue')")
            page.wait_for_timeout(1200)
            record_shot(page, "10_dialogue_closeup.png", "Dialogue Close-Up (Mordecai)")

            # 11: Floor 1 Hoarder Mini-Boss (close dialogue first)
            page.evaluate("() => { window.__PLAYTEST__.triggerAction('closeModals'); window.__PLAYTEST__.gotoRoom('f1_r2', 610, 460); }")
            wait_for_assets(page)
            snap_cam(page, 0.22, 0.56, 14.8)
            record_shot(page, "11_f1_hoarder_miniboss.png", "Floor 1 Hoarder Mini-Boss")

            # 12: Floor 2 Juicer Mini-Boss + Rev-Up Cultist
            page.evaluate("() => { window.__PLAYTEST__.startFloor(2); window.__PLAYTEST__.gotoRoom('f2_r2', 610, 460); }")
            wait_for_assets(page)
            snap_cam(page, 0.20, 0.58, 15.0)
            record_shot(page, "12_f2_juicer_miniboss.png", "Floor 2 Juicer Mini-Boss")

            # 13: Floor 2 Krakaren Boss + Stairs
            page.evaluate("() => { window.__PLAYTEST__.gotoRoom('f2_r4', 640, 460); }")
            wait_for_assets(page)
            snap_cam(page, 0.18, 0.56, 16.0)
            record_shot(page, "13_f2_krakaren_boss.png", "Floor 2 Krakaren Boss")

            # 14: Floor 3 Circus Mini-Boss + Ruin Stalkers
            page.evaluate("() => { window.__PLAYTEST__.startFloor(3); window.__PLAYTEST__.triggerAction('closeModals'); window.__PLAYTEST__.gotoRoom('f3_r2', 610, 460); }")
            wait_for_assets(page)
            snap_cam(page, 0.20, 0.56, 15.2)
            record_shot(page, "14_f3_circus_stalkers.png", "Floor 3 Circus & Stalkers")

            # 16-19: Illustrated Flat-2D Scene Modals (Safe Room, Bar, Crafting, Odette)
            page.evaluate("() => { window.__PLAYTEST__.startFloor(1); window.__PLAYTEST__.gotoRoom('f1_r0'); }")
            wait_for_assets(page)

            page.evaluate("() => window.__PLAYTEST__.triggerAction('openSafeRoom')")
            page.wait_for_timeout(500)
            record_shot(page, "16_scene_saferoom.png", "2D Scene: Safe Room")

            page.evaluate("() => { window.__PLAYTEST__.triggerAction('closeModals'); window.__PLAYTEST__.triggerAction('openBar'); }")
            page.wait_for_selector('[data-bar-npc="squeaks_f1"]', timeout=10000)
            page.click('[data-bar-npc="squeaks_f1"]')
            page.fill('#input-bar-chat', 'Heard anything about powder crates?')
            page.click('#btn-send-bar-chat')
            page.wait_for_selector('#bar-clue-notice', timeout=10000)
            clue_txt = page.inner_text('#bar-clue-notice')
            assert 'Goblin Powder Cache' in clue_txt, f"FAIL: Expected clue unlock from Squeaks, got: {clue_txt}"
            print(f"  [BAR]  PASS — {clue_txt.strip()}", flush=True)
            record_shot(page, "17_scene_bar.png", "2D Scene: Dungeon Bar (AI Clue)")

            page.evaluate("() => { window.__PLAYTEST__.triggerAction('closeModals'); window.__PLAYTEST__.triggerAction('openCrafting'); }")
            page.wait_for_selector('#wb-select-casing', timeout=10000)
            page.select_option('#wb-select-casing', 'cinderblock_shard')
            page.select_option('#wb-select-payload', 'goblin_powder')
            page.select_option('#wb-select-trigger', 'tape_strip')
            page.click('#btn-test-combine')
            page.wait_for_selector('#wb-outcome-banner', timeout=10000)
            wb_txt = page.inner_text('#wb-outcome-banner')
            assert 'Cinderblock Claymore' in wb_txt, f"FAIL: Expected Cinderblock Claymore discovery, got: {wb_txt}"
            print(f"  [CRAFT] PASS — {wb_txt.splitlines()[0].strip()}", flush=True)
            record_shot(page, "18_scene_crafting.png", "2D Scene: Crafting (Discovery)")

            page.evaluate("() => { window.__PLAYTEST__.triggerAction('closeModals'); window.__PLAYTEST__.triggerAction('openOdette'); }")
            page.wait_for_selector('#btn-goto-green-room', timeout=10000)
            page.click('#btn-goto-green-room')
            page.wait_for_selector('#input-interview-chat', timeout=10000)
            page.fill('#input-interview-chat', 'It is a show about nothing, no soup for you!')
            page.click('#btn-send-interview')
            page.wait_for_function(
                "() => (document.querySelector('#interview-chat-log')?.innerText || '').toLowerCase().includes('no soup')",
                timeout=10000,
            )
            page.click('#btn-step-on-air')
            page.wait_for_selector('#input-interview-chat', timeout=10000)
            page.fill('#input-interview-chat', 'We are not your circus animals and we will not break!')
            page.click('#btn-send-interview')
            page.wait_for_function(
                "() => (document.querySelector('#interview-chat-log')?.innerText || '').includes('ODETTE •')",
                timeout=10000,
            )
            print("  [TALK] PASS — Zev Seinfeld cipher decoded -> Odette On-Air reply received", flush=True)
            record_shot(page, "19_scene_odette.png", "2D Scene: Odette (AI Chat)")

            # 19b: Verify all 5 /assets/scenes/*.jpg + both /api/dialogue/* POST endpoints return HTTP 200
            scene_checks = page.evaluate("""async () => {
                const names = ['safe_room.jpg', 'dungeon_bar.jpg', 'crafting_bench.jpg', 'odette_stage.jpg', 'green_room_zev.jpg'];
                const out = {};
                for (const n of names) {
                    const r = await fetch('/assets/scenes/' + n);
                    out[n] = r.status;
                }
                return out;
            }""")
            for sname, sstatus in scene_checks.items():
                if sstatus != 200:
                    http_errors.append({"url": f"/assets/scenes/{sname}", "status": sstatus})
            print(f"  [SCENES] HTTP statuses: {scene_checks}", flush=True)

            api_checks = page.evaluate("""async () => {
                const r1 = await fetch('/api/dialogue/interview', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ floor: 2, stage: 'on_air', beatIndex: 0, playerMessage: 'Hi Odette!' }),
                });
                const r2 = await fetch('/api/dialogue/npc', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ floor: 1, npcId: 'squeaks_f1', npcName: 'Squeaks', npcRole: 'Barkeep', playerMessage: 'Any rumors?' }),
                });
                const j1 = await r1.json().catch(() => null);
                const j2 = await r2.json().catch(() => null);
                return {
                    interview: { status: r1.status, hasReply: Boolean(j1 && j1.reply) },
                    npc: { status: r2.status, hasReply: Boolean(j2 && j2.reply) },
                };
            }""")
            for k, v in api_checks.items():
                if v["status"] != 200 or not v["hasReply"]:
                    http_errors.append({"url": f"/api/dialogue/{k}", "status": v["status"], "hasReply": v["hasReply"]})
            print(f"  [APIS] Dialogue checks: {api_checks}", flush=True)

            final_tel = page.evaluate("() => window.__PLAYTEST__?.getTelemetry()")
            browser.close()

        loaded_all = (final_tel or {}).get("assets", {}).get("loaded", [])
        failed_all = (final_tel or {}).get("assets", {}).get("failed", [])
        carl_ok = bool((tel_f1.get("scene") or {}).get("carlHasGLB"))
        render3d_ok = bool(tel_f1.get("render3D"))

        report = {
            "targetUrl": target_url,
            "render3D": render3d_ok,
            "carlHasGLB": carl_ok,
            "carlMovedPx": round(moved_dist, 2),
            "loadedModels": loaded_all,
            "failedModels": failed_all,
            "blankShots": blank_shots,
            "httpErrors": http_errors,
            "consoleErrors": console_errors,
            "pageErrors": page_errors,
            "shots": shots,
        }
        report_path = out_dir / "report.json"
        report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

        critical_failures = []
        if not render3d_ok:
            critical_failures.append("render3D is false (WebGL2 unavailable)")
        if not carl_ok:
            critical_failures.append("carl.glb failed to load into SceneManager")
        if failed_all:
            critical_failures.append(f"Failed GLBs: {failed_all}")
        if blank_shots:
            critical_failures.append(f"Blank canvas shots: {blank_shots}")
        if http_errors:
            critical_failures.append(f"HTTP errors: {http_errors}")
        if page_errors:
            critical_failures.append(f"Uncaught page errors: {page_errors}")

        print(f"\n[PLAYTEST] Report saved: {report_path}", flush=True)
        print(f"[PLAYTEST] Loaded models ({len(loaded_all)}): {', '.join(loaded_all)}", flush=True)
        if console_errors:
            print(f"[PLAYTEST] Console errors ({len(console_errors)}): {console_errors}", flush=True)
        if critical_failures:
            print(f"[PLAYTEST] FAILED: {critical_failures}", file=sys.stderr, flush=True)
            return 1
        print("[PLAYTEST] PASS — 0 critical errors!", flush=True)
        return 0
    finally:
        if server_proc is not None:
            server_proc.terminate()
            try:
                server_proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server_proc.kill()


if __name__ == "__main__":
    raise SystemExit(main())
