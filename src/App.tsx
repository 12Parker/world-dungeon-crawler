import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { addDoc, collection, limit, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { soundEngine } from './audio/SoundEngine';
import { voiceSynth } from './audio/VoiceSynth';
import { MinimapHUD } from './components/MinimapHUD';
import { PortraitAvatar } from './components/PortraitAvatar';
import { TitlePrologue } from './components/TitlePrologue';
import { DialogueStage } from './components/DialogueStage';
import { TouchControlsOverlay } from './components/TouchControlsOverlay';
import { sharedAssetLoader } from './render3d/AssetLoader';
import { isWebGL2Available, SceneManager } from './render3d/SceneManager';
import { buildHaggleCheck, type SkillCheckRequest } from './systems/SkillCheckSystem';
import { GamepadController } from './input/GamepadController';
import {
  loadCampaignFromCloud,
  recordHeirloomOnRunEnd,
  saveCampaignToCloud,
} from './systems/CloudSaveService';

const CookbookModal = lazy(() => import('./components/CookbookModal').then((m) => ({ default: m.CookbookModal })));
const Floor3ClassModal = lazy(() => import('./components/Floor3ClassModal').then((m) => ({ default: m.Floor3ClassModal })));
const InventorySkillsModal = lazy(() => import('./components/InventorySkillsModal').then((m) => ({ default: m.InventorySkillsModal })));
const OdetteTalkShowModal = lazy(() => import('./components/OdetteTalkShowModal').then((m) => ({ default: m.OdetteTalkShowModal })));
const SafeRoomModal = lazy(() => import('./components/SafeRoomModal').then((m) => ({ default: m.SafeRoomModal })));
const TransitBoardModal = lazy(() => import('./components/TransitBoardModal').then((m) => ({ default: m.TransitBoardModal })));
const DiceCheckOverlay = lazy(() => import('./render3d/DiceCheckOverlay').then((m) => ({ default: m.DiceCheckOverlay })));
import { ROOM_HEIGHT, ROOM_WIDTH } from './engine/FloorGenerator';
import { GameSimulation, type UIStateSnapshot } from './engine/GameSimulation';
import {
  auth,
  db,
  ensureGoogleSignedIn,
  getStandaloneBrowserUrl,
  handleFirestoreError,
  isEmbeddedIframe,
  OperationType,
} from './firebase';
import type { FloorNumber } from './types/game';

interface HallRecord {
  id: string;
  crawlerName: string;
  floorReached: number;
  dominantArchetype: string;
  peakViewers: number;
  victory: boolean;
}

export default function App() {
  const [started, setStarted] = useState(false);
  const [safeRoomOpen, setSafeRoomOpen] = useState(false);
  const [safeRoomInitialTab, setSafeRoomInitialTab] = useState<'sanctuary' | 'diner' | 'crafting'>('sanctuary');
  const [cookbookOpen, setCookbookOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagInitialTab, setBagInitialTab] = useState<'inventory' | 'skills' | 'crafting'>('inventory');
  const [transitOpen, setTransitOpen] = useState(false);
  const [touchMode, setTouchMode] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches,
  );
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [render3D, setRender3D] = useState<boolean>(() => isWebGL2Available());
  const [dialogueOpen, setDialogueOpen] = useState(false);
  const [activeCheck, setActiveCheck] = useState<SkillCheckRequest | null>(null);
  const [haggleWon, setHaggleWon] = useState(false);
  const canvas3DRef = useRef<HTMLCanvasElement | null>(null);
  const sceneMgrRef = useRef<SceneManager | null>(null);
  const orbitDragRef = useRef<{ active: boolean; moved: boolean; lastX: number; lastY: number; btn: number }>({
    active: false, moved: false, lastX: 0, lastY: 0, btn: -1,
  });
  const gamepadRef = useRef<GamepadController | null>(null);
  if (!gamepadRef.current) gamepadRef.current = new GamepadController();
  const [muted, setMuted] = useState(false);
  const [activeToastId, setActiveToastId] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [hallRecords, setHallRecords] = useState<HallRecord[]>([]);
  const [runSaved, setRunSaved] = useState(false);
  const [runSaveError, setRunSaveError] = useState<string | null>(null);

  const simRef = useRef<GameSimulation | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [snap, setSnap] = useState<UIStateSnapshot | null>(null);
  const [playtestMode] = useState<boolean>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('playtest') === '1',
  );

  if (!simRef.current) {
    simRef.current = new GameSimulation(() => {
      if (simRef.current) setSnap(simRef.current.getSnapshot());
    });
  }

  useEffect(() => {
    setSnap(simRef.current!.getSnapshot());
  }, []);

  // Expose lightweight QA/playtest API for automated Playwright visual inspection & ?playtest=1 toolbar
  useEffect(() => {
    type PlaytestAction =
      | 'attack'
      | 'stomp'
      | 'missiles'
      | 'pounce'
      | 'interact'
      | 'katiaStance'
      | 'openBag'
      | 'openCrafting'
      | 'openDialogue'
      | 'openSafeRoom'
      | 'openBar'
      | 'openOdette'
      | 'closeModals';
    const api = {
      startFloor: (f: FloorNumber) => {
        const sim = simRef.current!;
        sim.loadFloor(f, true);
        setRunSaved(false);
        setRunSaveError(null);
        setSafeRoomOpen(false);
        setCookbookOpen(false);
        setBagOpen(false);
        setTransitOpen(false);
        setDialogueOpen(false);
        setSnap(sim.getSnapshot());
        setStarted(true);
      },
      gotoRoom: (roomId: string, x?: number, y?: number) => {
        const ok = simRef.current!.debugGotoRoom(roomId, x, y);
        if (ok) setSnap(simRef.current!.getSnapshot());
        return ok;
      },
      enableAllCompanions: () => {
        simRef.current!.debugEnableAllCompanions();
        setSnap(simRef.current!.getSnapshot());
      },
      setCamera: (opts: { yaw?: number; pitch?: number; distance?: number; snap?: boolean }) => {
        sceneMgrRef.current?.director.setOrbit(opts.yaw, opts.pitch, opts.distance, Boolean(opts.snap));
      },
      triggerAction: (action: PlaytestAction) => {
        const sim = simRef.current!;
        if (action === 'attack') sim.triggerGauntletAttack();
        else if (action === 'stomp') sim.triggerBarefootStomp();
        else if (action === 'missiles') sim.triggerDonutMissiles();
        else if (action === 'pounce') sim.triggerMongoPounce(true);
        else if (action === 'interact') {
          const res = sim.interactNearby();
          if (res.openedCrafting) {
            setBagInitialTab('crafting');
            setBagOpen(true);
          }
        }
        else if (action === 'katiaStance') sim.cycleKatiaStance();
        else if (action === 'openBag') {
          setBagInitialTab('inventory');
          setBagOpen(true);
        }
        else if (action === 'openCrafting') {
          setBagInitialTab('crafting');
          setBagOpen(true);
        }
        else if (action === 'openDialogue') setDialogueOpen(true);
        else if (action === 'openSafeRoom') {
          setSafeRoomInitialTab('sanctuary');
          setSafeRoomOpen(true);
        }
        else if (action === 'openBar') {
          setSafeRoomInitialTab('diner');
          setSafeRoomOpen(true);
        }
        else if (action === 'openOdette') {
          sim.pendingOdetteNextFloor = 2;
        }
        else if (action === 'closeModals') {
          sim.floor3NeedsSelection = false;
          sim.pendingOdetteNextFloor = null;
          setSafeRoomOpen(false);
          setCookbookOpen(false);
          setBagOpen(false);
          setTransitOpen(false);
          setDialogueOpen(false);
        }
        setSnap(sim.getSnapshot());
      },
      walkFrames: async (codes: string[], frames = 18) => {
        const sim = simRef.current!;
        for (const c of codes) sim.setKey(c, true);
        for (let i = 0; i < frames; i++) {
          sim.update(0.032);
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
        for (const c of codes) sim.setKey(c, false);
        setSnap(sim.getSnapshot());
      },
      waitForAssets: async (timeoutMs = 15000) => {
        await sharedAssetLoader.waitForIdle(timeoutMs);
        for (let i = 0; i < 4; i++) {
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
      },
      getTelemetry: () => {
        const sim = simRef.current!;
        const s = sim.getSnapshot();
        return {
          started: Boolean(sceneMgrRef.current) || !render3D,
          render3D,
          floor: s.floor,
          roomId: sim.currentRoomId,
          roomTitle: s.currentRoomTitle,
          player: { x: sim.player.x, y: sim.player.y, facingAngle: sim.player.facingAngle },
          assets: sharedAssetLoader.getStats(),
          scene: sceneMgrRef.current?.getDebugState() ?? null,
          room: sim.getDebugRoomState(),
        };
      },
    };
    (window as unknown as { __PLAYTEST__?: typeof api }).__PLAYTEST__ = api;
    return () => {
      delete (window as unknown as { __PLAYTEST__?: typeof api }).__PLAYTEST__;
    };
  }, [render3D]);

  // Scoped Firestore Hall of Records listener gated inside onAuthStateChanged
  useEffect(() => {
    let unsubRuns: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      unsubRuns?.();
      unsubRuns = null;
      setUser(nextUser);
      if (!nextUser) {
        setHallRecords([]);
        return;
      }

      const runsQuery = query(
        collection(db, 'crawler_runs'),
        where('isPublic', '==', true),
        limit(10)
      );
      unsubRuns = onSnapshot(
        runsQuery,
        (snapshot) => {
          const list = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              crawlerName: String(data.crawlerName ?? 'Crawler'),
              floorReached: Number(data.floorReached ?? 1),
              dominantArchetype: String(data.dominantArchetype ?? 'SURVIVOR'),
              peakViewers: Number(data.peakViewers ?? 0),
              victory: Boolean(data.victory),
            };
          });
          list.sort((a, b) => b.peakViewers - a.peakViewers);
          setHallRecords(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'crawler_runs')
      );
    });

    return () => {
      unsubRuns?.();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!started || !render3D || !canvas3DRef.current) return;
    const canvas = canvas3DRef.current;
    const mgr = new SceneManager(canvas);
    const applySize = () => mgr.resize(canvas.clientWidth || 1040, canvas.clientHeight || 620);
    applySize();
    window.addEventListener('resize', applySize);
    sceneMgrRef.current = mgr;
    return () => {
      window.removeEventListener('resize', applySize);
      mgr.dispose();
      sceneMgrRef.current = null;
    };
  }, [started, render3D]);

  useEffect(() => {
    const mgr = sceneMgrRef.current;
    const sim = simRef.current;
    if (!mgr || !sim) return;
    if (dialogueOpen) {
      const rs = sim.getRenderState();
      const speakerPos = mgr.getMordecaiWorldPos();
      const px = (rs.player.x - 520) / 36;
      const pz = (rs.player.y - 310) / 36;
      const target = speakerPos.lengthSq() > 0.01 && rs.blueprint.safeRoom
        ? speakerPos
        : speakerPos.set(px + 2.4, 0, pz - 1.2);
      mgr.director.setDialogueFocus(
        speakerPos.clone().set(px, 0, pz),
        target,
      );
    } else {
      mgr.director.setOverheadMode();
    }
  }, [dialogueOpen]);

  const runEnded = Boolean(snap?.gameOverReason || snap?.victoryComplete);
  const runEndedCookbook = Boolean(snap?.stats.cookbookUnlocked);
  useEffect(() => {
    if (runEnded) recordHeirloomOnRunEnd(runEndedCookbook);
  }, [runEnded, runEndedCookbook]);

  const newestAchId = snap?.achievements[0]?.id ?? null;
  useEffect(() => {
    if (!newestAchId) return;
    setActiveToastId(newestAchId);
    const t = setTimeout(() => {
      setActiveToastId((curr) => (curr === newestAchId ? null : curr));
    }, 5800);
    return () => clearTimeout(t);
  }, [newestAchId]);

  useEffect(() => {
    if (!started) return;
    let raf = 0;
    let last: number | null = null;
    let uiTick = 0;

    const frame = (now: number) => {
      const dt = last === null ? 0.016 : Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const sim = simRef.current!;

      if (!safeRoomOpen && !cookbookOpen && !bagOpen && !transitOpen && !dialogueOpen && !activeCheck) {
        gamepadRef.current?.poll({
          onMove: (mx, my) => sim.setGamepadMove(mx, my),
          onPunch: () => sim.triggerGauntletAttack(),
          onStomp: () => sim.triggerBarefootStomp(),
          onMissiles: () => sim.triggerDonutMissiles(),
          onStasisCapture: () => sim.captureNearestBombToStasis(),
          onThrowStasis: () => sim.throwStasisBomb(),
          onLightBomb: () => sim.lightDynamite(),
          onReflexChange: (active) => sim.toggleReflex(active),
          onToggleBag: () => setBagOpen((v) => !v),
          onToggleSafeRoom: () => {
            if (sim.isInSafeRoom()) setSafeRoomOpen((v) => !v);
          },
          onAssist: () => sim.triggerAllyAssist(),
        });
        sim.update(dt);
      }

      if (render3D && sceneMgrRef.current) {
        sceneMgrRef.current.syncAndRender(sim, dt);
      } else {
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) sim.render(ctx);
        }
      }

      uiTick += dt;
      if (uiTick >= 0.14) {
        uiTick = 0;
        setSnap(sim.getSnapshot());
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [started, render3D, safeRoomOpen, cookbookOpen, bagOpen, transitOpen, dialogueOpen, activeCheck]);

  const handleWorldInteract = () => {
    const sim = simRef.current;
    if (!sim) return;
    const res = sim.interactNearby();
    if (res.openedCrafting) {
      setBagInitialTab('crafting');
      setBagOpen(true);
      setSnap(sim.getSnapshot());
      return;
    }
    if (res.acted) {
      setSnap(sim.getSnapshot());
      return;
    }
    if (sim.isInSafeRoom()) {
      setSafeRoomInitialTab('sanctuary');
      setSafeRoomOpen((v) => !v);
      return;
    }
    sim.triggerMongoPounce(true);
    setSnap(sim.getSnapshot());
  };

  useEffect(() => {
    if (!started) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const sim = simRef.current!;

      if (e.code === 'Escape') {
        setSafeRoomOpen(false);
        setCookbookOpen(false);
        setBagOpen(false);
        setTransitOpen(false);
        setDialogueOpen(false);
        return;
      }
      if (e.code === 'BracketLeft' || e.code === 'KeyZ') {
        sceneMgrRef.current?.director.orbitBy(-0.22);
        return;
      }
      if (e.code === 'BracketRight' || e.code === 'KeyU') {
        sceneMgrRef.current?.director.orbitBy(0.22);
        return;
      }
      if (e.code === 'Home') {
        sceneMgrRef.current?.director.resetOrbit();
        return;
      }
      if (e.code === 'KeyM' && sim.floor === 4) {
        setTransitOpen((v) => !v);
        return;
      }
      if (e.code === 'KeyI') {
        setBagInitialTab('inventory');
        setBagOpen((v) => !v);
        return;
      }
      if (e.code === 'KeyE') {
        handleWorldInteract();
        return;
      }
      if (e.code === 'KeyC' && sim.stats.cookbookUnlocked) {
        setCookbookOpen((v) => !v);
        return;
      }
      if (e.code === 'Space' || e.code === 'Tab') {
        e.preventDefault();
      }
      sim.setKey(e.code, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current?.setKey(e.code, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [started]);

  const startOnFloor = (f: FloorNumber) => {
    const sim = simRef.current!;
    sim.loadFloor(f, true);
    setRunSaved(false);
    setRunSaveError(null);
    setSnap(sim.getSnapshot());
    setStarted(true);
  };

  const handleCloudSave = async () => {
    setCloudStatus('Saving...');
    try {
      const activeUser = await ensureGoogleSignedIn();
      if (!activeUser || !simRef.current) return;
      await saveCampaignToCloud(activeUser.uid, simRef.current.exportCloudSave());
      setCloudStatus('Saved ✓');
      setTimeout(() => setCloudStatus(null), 2800);
    } catch {
      setCloudStatus('Sign in in tab');
      setTimeout(() => setCloudStatus(null), 3200);
    }
  };

  const handleCloudLoad = async () => {
    setCloudStatus('Loading...');
    try {
      const activeUser = await ensureGoogleSignedIn();
      if (!activeUser || !simRef.current) return;
      const loaded = await loadCampaignFromCloud(activeUser.uid);
      if (!loaded) {
        setCloudStatus('No save yet');
      } else {
        simRef.current.applyCloudSave(loaded.payload);
        setCloudStatus(`Loaded F${loaded.payload.floor}`);
      }
      setTimeout(() => setCloudStatus(null), 2800);
    } catch {
      setCloudStatus('Sign in in tab');
      setTimeout(() => setCloudStatus(null), 3200);
    }
  };

  const handleSaveRunRecord = async () => {
    if (!snap || runSaved) return;
    setRunSaveError(null);
    try {
      const activeUser = await ensureGoogleSignedIn();
      if (!activeUser) return;
      const crawlerName = (activeUser.displayName || 'Crawler Carl').slice(0, 80);
      try {
        await addDoc(collection(db, 'crawler_runs'), {
          ownerId: activeUser.uid,
          crawlerName,
          floorReached: snap.floor,
          dominantArchetype: snap.aiDirector.getDominantArchetype().slice(0, 60),
          peakViewers: Math.min(1000000000, Math.max(0, Math.round(snap.viewers))),
          victory: Boolean(snap.victoryComplete),
          isPublic: true,
          createdAt: serverTimestamp(),
        });
        setRunSaved(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'crawler_runs');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setRunSaveError(
        msg.includes('popup') || msg.includes('unauthorized-domain')
          ? 'Open in a full browser tab to sign in and publish your Crawl rating.'
          : msg
      );
    }
  };

  // Phase 3 audio: speak each new dialogue line with the speaker's voice blips,
  // and swap the ambient bed whenever the floor changes.
  const dialogueHead = snap?.dialogues[0];
  useEffect(() => {
    if (!started || !dialogueHead) return;
    voiceSynth.speak(dialogueHead.speaker, dialogueHead.text);
  }, [started, dialogueHead?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const floorForAmbient = snap?.floor;
  useEffect(() => {
    if (!started || !floorForAmbient) return;
    voiceSynth.playAmbient(floorForAmbient);
  }, [started, floorForAmbient]);

  useEffect(() => () => voiceSynth.stopAmbient(), []);

  if (!started || !snap) {
    return <TitlePrologue onStartFloor={startOnFloor} />;
  }

  const sim = simRef.current!;
  const mins = String(Math.floor(snap.collapseSeconds / 60)).padStart(2, '0');
  const secs = String(Math.floor(snap.collapseSeconds % 60)).padStart(2, '0');
  const scores = snap.aiDirector.scores;
  const activeToast = snap.achievements.find((a) => a.id === activeToastId);

  return (
    <div className="game-shell">
      <header className="top-bar">
        <div className="floor-heading">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                background: 'var(--accent-crimson)',
                color: '#fff',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.66rem',
                fontWeight: 700,
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              ● LIVE TUNNEL
            </span>
            <h1>{snap.floorTitle}</h1>
          </div>
          <p>{snap.mechanicHint}</p>
        </div>

        <div className="telemetry-strip">
          <div className="metric-chip">
            <span className="lbl">LIVE VIEWERS</span>
            <span className="val" style={{ color: 'var(--accent-cyan)' }}>
              {snap.viewers.toLocaleString()}
            </span>
          </div>
          <div className="metric-chip">
            <span className="lbl">FAVORITES</span>
            <span className="val" style={{ color: 'var(--accent-emerald)' }}>
              {snap.favorites.toLocaleString()}
            </span>
          </div>
          <div className="metric-chip">
            <span className="lbl">GOLD</span>
            <span className="val" style={{ color: 'var(--accent-amber)' }}>
              {snap.stats.gold}g
            </span>
          </div>
          <div className="metric-chip">
            <span className="lbl">FLOOR COLLAPSE</span>
            <span className="val" style={{ color: snap.collapseSeconds < 45 ? 'var(--accent-crimson)' : 'var(--accent-amber)' }}>
              {mins}:{secs}
            </span>
          </div>

          <button id="btn-open-bag" className="btn-ghost" onClick={() => setBagOpen(true)}>
            Bag &amp; Skills [I]
          </button>

          {snap.floor === 4 && (
            <button
              id="btn-open-transit"
              className="btn-ghost"
              style={{ borderColor: snap.deductionSolved ? 'var(--accent-emerald)' : 'var(--accent-cyan)', color: snap.deductionSolved ? 'var(--accent-emerald)' : 'var(--accent-cyan)' }}
              onClick={() => setTransitOpen(true)}
            >
              Transit Board [M]
            </button>
          )}

          <button
            id="btn-open-saferoom"
            className="btn-ghost"
            style={{
              borderColor: snap.inSafeRoom ? 'var(--accent-emerald)' : undefined,
              color: snap.inSafeRoom ? 'var(--accent-emerald)' : undefined,
            }}
            disabled={!snap.inSafeRoom}
            onClick={() => {
              setSafeRoomInitialTab('sanctuary');
              setSafeRoomOpen(true);
            }}
          >
            Safe Room ({snap.lootBoxes.length} Boxes) [E]
          </button>

          <button
            id="btn-open-bar"
            className="btn-ghost"
            style={{
              borderColor: snap.inSafeRoom ? 'var(--accent-cyan)' : undefined,
              color: snap.inSafeRoom ? 'var(--accent-cyan)' : undefined,
            }}
            disabled={!snap.inSafeRoom}
            onClick={() => {
              setSafeRoomInitialTab('diner');
              setSafeRoomOpen(true);
            }}
          >
            Bar
          </button>

          {snap.stats.cookbookUnlocked && (
            <button
              id="btn-open-cookbook"
              className="btn-ghost"
              style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }}
              onClick={() => setCookbookOpen(true)}
            >
              Cookbook [C]
            </button>
          )}

          <button
            id="btn-toggle-3d"
            className="btn-ghost"
            style={{ borderColor: render3D ? 'var(--accent-amber)' : undefined, color: render3D ? 'var(--accent-amber)' : undefined }}
            onClick={() => {
              if (!render3D && !isWebGL2Available()) return;
              setRender3D((v) => !v);
            }}
          >
            {render3D ? '3D BG3 ✓' : '2D Classic'}
          </button>
          <button
            id="btn-open-dialogue"
            className="btn-ghost"
            onClick={() => setDialogueOpen(true)}
            disabled={!snap.dialogues[0]}
          >
            Talk
          </button>
          <button id="btn-cloud-save" className="btn-ghost" onClick={handleCloudSave}>
            {cloudStatus || 'Save Cloud'}
          </button>
          <button id="btn-cloud-load" className="btn-ghost" onClick={handleCloudLoad}>
            Load
          </button>
          <button id="btn-toggle-touch" className="btn-ghost" onClick={() => setTouchMode((v) => !v)}>
            {touchMode ? 'Touch: On' : 'Touch'}
          </button>

          <button
            id="btn-toggle-mute"
            className="btn-ghost"
            onClick={() => {
              soundEngine.muted = !muted;
              voiceSynth.setMuted(!muted);
              if (muted && snap) voiceSynth.playAmbient(snap.floor);
              setMuted(!muted);
            }}
          >
            {muted ? 'Audio: Off' : 'Audio: On'}
          </button>
        </div>
      </header>

      {hallRecords.length > 0 && (
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.9)',
            borderBottom: '1px solid var(--line-subtle)',
            padding: '4px 16px',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.69rem',
            color: 'var(--accent-cyan)',
            display: 'flex',
            gap: 18,
            overflowX: 'auto',
            whiteSpace: 'nowrap',
          }}
        >
          <strong style={{ color: 'var(--accent-amber)' }}>LIVE GALACTIC TICKER:</strong>
          {hallRecords.slice(0, 5).map((r) => (
            <span key={r.id}>
              {r.crawlerName} reached F{r.floorReached} ({r.peakViewers.toLocaleString()} views{r.victory ? ' ★' : ''})
            </span>
          ))}
        </div>
      )}

      <div className={render3D ? 'bg3-stage-wrap' : 'main-stage'}>
        {render3D ? (
          <>
            <canvas
              ref={canvas3DRef}
              className="bg3-canvas"
              onWheel={(e) => {
                e.preventDefault();
                sceneMgrRef.current?.director.zoomBy(e.deltaY * 0.012);
              }}
              onPointerMove={(e) => {
                const drag = orbitDragRef.current;
                if (drag.active && sceneMgrRef.current) {
                  const dx = e.clientX - drag.lastX;
                  const dy = e.clientY - drag.lastY;
                  if (Math.hypot(dx, dy) > 2) drag.moved = true;
                  drag.lastX = e.clientX;
                  drag.lastY = e.clientY;
                  sceneMgrRef.current.director.orbitBy(-dx * 0.0085, dy * 0.006);
                  return;
                }
                if (sceneMgrRef.current) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pt = sceneMgrRef.current.screenToSimXY(e.clientX, e.clientY, rect);
                  sim.setMouseWorld(pt.x, pt.y);
                }
              }}
              onPointerDown={(e) => {
                if (e.button === 1 || e.button === 2) {
                  orbitDragRef.current = { active: true, moved: false, lastX: e.clientX, lastY: e.clientY, btn: e.button };
                  return;
                }
                if (e.button === 0 && !dialogueOpen) {
                  if (sceneMgrRef.current) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pt = sceneMgrRef.current.screenToSimXY(e.clientX, e.clientY, rect);
                    sim.setMouseWorld(pt.x, pt.y);
                    const hit = sim.tryInteractAtPoint(pt.x, pt.y);
                    if (hit.openedCrafting) {
                      setBagInitialTab('crafting');
                      setBagOpen(true);
                      setSnap(sim.getSnapshot());
                      return;
                    }
                    if (hit.acted) {
                      setSnap(sim.getSnapshot());
                      return;
                    }
                  }
                  sim.triggerGauntletAttack();
                }
              }}
              onPointerUp={() => {
                const drag = orbitDragRef.current;
                if (drag.active && drag.btn === 2 && !drag.moved && !dialogueOpen) {
                  sim.triggerDonutMissiles();
                }
                orbitDragRef.current = { active: false, moved: false, lastX: 0, lastY: 0, btn: -1 };
              }}
              onPointerLeave={() => {
                orbitDragRef.current.active = false;
              }}
              onContextMenu={(e) => e.preventDefault()}
            />

            {snap.reflexActive && <div className="bg3-reflex-scan" />}

            {/* Top-Right Circular BG3 Compass Minimap */}
            <MinimapHUD rooms={snap.roomSummaries} currentRoomTitle={snap.currentRoomTitle} compact />

            {/* Subtle Orbit Controls Hint */}
            <div
              style={{
                position: 'absolute',
                top: 12,
                left: 12,
                fontFamily: 'var(--font-mono)',
                fontSize: '0.64rem',
                color: 'rgba(226,232,240,0.75)',
                background: 'rgba(9,13,22,0.78)',
                border: '1px solid rgba(217,164,65,0.32)',
                borderRadius: 999,
                padding: '4px 10px',
                pointerEvents: 'none',
                zIndex: 5,
              }}
            >
              [E]: Loot/Use • Drag R-Click / M-Click / [Z][U]: Orbit • Scroll: Zoom • [Home]: Reset
            </div>

            {playtestMode && (
              <div
                id="playtest-toolbar"
                style={{
                  position: 'absolute',
                  top: 42,
                  left: 12,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 4,
                  maxWidth: 660,
                  padding: '5px 7px',
                  background: 'rgba(9,13,22,0.88)',
                  border: '1px solid rgba(217,164,65,0.55)',
                  borderRadius: 8,
                  zIndex: 12,
                }}
              >
                {([1, 2, 3, 4] as FloorNumber[]).map((f) => (
                  <button
                    key={f}
                    className="btn-ghost"
                    style={{ padding: '2px 7px', fontSize: '0.64rem', borderColor: snap.floor === f ? 'var(--accent-amber)' : undefined }}
                    onClick={() => { sim.loadFloor(f, false); setSnap(sim.getSnapshot()); }}
                  >
                    F{f}
                  </button>
                ))}
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => { sim.loadFloor(1, false); sim.debugGotoRoom('f1_r0'); setSnap(sim.getSnapshot()); }}>Safe</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => { sim.loadFloor(1, false); sim.debugGotoRoom('f1_r1'); setSnap(sim.getSnapshot()); }}>Llama</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => { sim.loadFloor(1, false); sim.debugGotoRoom('f1_r4'); setSnap(sim.getSnapshot()); }}>Gob-Dozer</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => { sim.loadFloor(2, false); sim.debugGotoRoom('f2_r1'); setSnap(sim.getSnapshot()); }}>Vats</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => { sim.loadFloor(3, false); sim.debugGotoRoom('f3_r4'); setSnap(sim.getSnapshot()); }}>Magister</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => { sim.loadFloor(4, false); sim.debugGotoRoom('f4_r0'); setSnap(sim.getSnapshot()); }}>Tangle</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem', color: 'var(--accent-cyan)' }} onClick={() => { sim.debugEnableAllCompanions(); setSnap(sim.getSnapshot()); }}>Full Party</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => sceneMgrRef.current?.director.setOrbit(0.32, 0.44, 6.8, true)}>Close-Up</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => sceneMgrRef.current?.director.setOrbit(0, 0.86, 16.5, true)}>Wide</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => setBagOpen(true)}>Bag 3D</button>
                <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.64rem' }} onClick={() => setDialogueOpen(true)}>Talk</button>
              </div>
            )}

            {snap.collapseRushActive && (
              <div
                style={{
                  position: 'absolute',
                  top: 40,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'rgba(127, 29, 29, 0.92)',
                  border: '1px solid #f59e0b',
                  borderRadius: 999,
                  padding: '5px 14px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.73rem',
                  color: '#fef08a',
                  fontWeight: 700,
                  zIndex: 6,
                }}
              >
                ⚠ COLLAPSE RUSH! Final 60s — Hit Stairwell for +2 Stat Pts &amp; Platinum Box!
              </div>
            )}

            {snap.activeChallenge && (
              <div
                style={{
                  position: 'absolute',
                  top: 44,
                  left: 12,
                  maxWidth: 270,
                  background: 'rgba(10, 14, 22, 0.88)',
                  border: '1px solid var(--accent-amber)',
                  borderRadius: 8,
                  padding: '8px 10px',
                  pointerEvents: 'none',
                  zIndex: 5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.64rem', color: 'var(--accent-amber)', fontWeight: 700 }}>
                  <span>{snap.activeChallenge.sponsorName.toUpperCase()}</span>
                  <span>{Math.ceil(snap.activeChallenge.timeRemaining)}s</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.8rem', margin: '2px 0' }}>{snap.activeChallenge.title}</div>
                <div className="bar-track" style={{ marginBottom: 4 }}>
                  <div className="bar-fill" style={{ width: `${Math.min(100, (snap.activeChallenge.progress / snap.activeChallenge.target) * 100)}%`, background: 'var(--accent-amber)' }} />
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.64rem', color: 'var(--accent-emerald)' }}>
                  {snap.activeChallenge.progress}/{snap.activeChallenge.target} • +{snap.activeChallenge.goldReward}g
                </div>
              </div>
            )}

            {activeToast && (
              <div className="achievement-overlay" style={{ zIndex: 9 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--accent-amber)' }}>
                  <span>★ SYSTEM AI BROADCAST</span>
                  <span>+{activeToast.rewardTier.toUpperCase()} BOX</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', margin: '2px 0 4px' }}>{activeToast.title}</div>
                <div style={{ fontSize: '0.78rem', fontStyle: 'italic', color: 'var(--text-secondary)' }}>{activeToast.aiSnark}</div>
              </div>
            )}

            {snap.nearbyPrompt && !dialogueOpen && <div className="prompt-toast" style={{ bottom: 108, zIndex: 6 }}>{snap.nearbyPrompt}</div>}

            {/* Bottom-Left Vertical Party Portrait Rail */}
            {!dialogueOpen && (
              <div className="bg3-party-rail">
                <div className="bg3-portrait-card" style={{ cursor: 'pointer' }} onClick={() => { setBagInitialTab('inventory'); setBagOpen(true); }}>
                  <PortraitAvatar id="carl_donut" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700 }}>Carl &amp; Donut (L{snap.stats.level})</div>
                    <div className="bar-track" style={{ marginTop: 3 }}>
                      <div className="bar-fill" style={{ width: `${Math.max(0, (snap.stats.hp / snap.stats.maxHp) * 100)}%`, background: 'var(--accent-emerald)' }} />
                    </div>
                    <div className="bar-track" style={{ marginTop: 3 }}>
                      <div className="bar-fill" style={{ width: `${Math.max(0, (snap.stats.mana / snap.stats.maxMana) * 100)}%`, background: 'var(--accent-cyan)' }} />
                    </div>
                    <div style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: 2 }}>
                      HP {Math.round(snap.stats.hp)} • WC {Math.round(snap.stats.bladderPct)}%
                    </div>
                  </div>
                </div>
                {snap.katiaUnlocked && (
                  <div className="bg3-portrait-card" style={{ padding: '4px 8px', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>Katia [{snap.katiaStance}]</span>
                    <button className="btn-ghost" style={{ padding: '2px 6px', fontSize: '0.64rem' }} onClick={() => sim.cycleKatiaStance()}>[V]</button>
                  </div>
                )}
                {snap.rescuedSurvivors.length > 0 && (
                  <button
                    className="btn-ghost"
                    disabled={snap.assistCooldown > 0}
                    style={{ fontSize: '0.68rem', padding: '5px 8px', borderColor: 'var(--accent-emerald)', color: 'var(--accent-emerald)', background: 'rgba(11,15,23,0.9)' }}
                    onClick={() => sim.triggerAllyAssist()}
                  >
                    {snap.assistCooldown > 0 ? `Assist [R] ${Math.ceil(snap.assistCooldown)}s` : `Party Assist [R] (${snap.rescuedSurvivors.length})`}
                  </button>
                )}
              </div>
            )}

            {/* Bottom-Center Ornate BG3 Tactical Action Tray */}
            {!dialogueOpen && (
              <div className="bg3-action-tray">
                <div className="bg3-tray-row">
                  <button className="bg3-slot-btn" onClick={handleWorldInteract}>
                    <span className="bg3-slot-key" style={{ color: 'var(--accent-amber)' }}>E</span>
                    <span>Loot/Use</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.triggerGauntletAttack()}>
                    <span className="bg3-slot-key">L-CLK</span>
                    <span>Jab</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.triggerBarefootStomp()}>
                    <span className="bg3-slot-key">SPC</span>
                    <span>Stomp</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.triggerDonutMissiles()}>
                    <span className="bg3-slot-key">Q/R-CLK</span>
                    <span>Missiles</span>
                  </button>
                  <button className={`bg3-slot-btn ${snap.reflexActive ? 'active-reflex' : ''}`} onClick={() => sim.toggleReflex()}>
                    <span className="bg3-slot-key" style={{ color: 'var(--accent-cyan)' }}>SHIFT</span>
                    <span>Reflex</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.lightDynamite()}>
                    <span className="bg3-slot-key">G</span>
                    <span>Bomb</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.captureNearestBombToStasis()}>
                    <span className="bg3-slot-key">F</span>
                    <span>Snap</span>
                  </button>
                  <button className="bg3-slot-btn" disabled={snap.stasisVault.length === 0} onClick={() => sim.throwStasisBomb()}>
                    <span className="bg3-slot-key">T ({snap.stasisVault.length})</span>
                    <span>Throw</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.usePotion('phase_step')}>
                    <span className="bg3-slot-key">[1]</span>
                    <span>Phase</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.usePotion('troll_blood')}>
                    <span className="bg3-slot-key">[2]</span>
                    <span>Regen</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => sim.usePotion('mana_surge')}>
                    <span className="bg3-slot-key">[3]</span>
                    <span>Mana</span>
                  </button>
                  <button className="bg3-slot-btn" onClick={() => setDialogueOpen(true)}>
                    <span className="bg3-slot-key">TALK</span>
                    <span>NPC</span>
                  </button>
                </div>
              </div>
            )}

            {/* Over-the-Shoulder Cinematic Dialogue Stage */}
            {dialogueOpen && (
              <DialogueStage
                snap={snap}
                onClose={() => setDialogueOpen(false)}
                onNextLine={() => {
                  if (sim.dialogues.length > 1) {
                    sim.dialogues.shift();
                    setSnap(sim.getSnapshot());
                  } else {
                    setDialogueOpen(false);
                  }
                }}
                onTriggerCheck={(req) => setActiveCheck(req)}
                onGrantBonus={(gold, viewers, msg) => {
                  sim.stats.gold += gold;
                  sim.viewers += viewers;
                  sim.chatFeed.unshift({ id: `dlgchk-${Date.now()}`, handle: 'SYNDICATE_CHECK', text: msg, highlight: true });
                  setSnap(sim.getSnapshot());
                }}
              />
            )}

            {touchMode && (
              <div style={{ position: 'absolute', left: 12, right: 12, bottom: 78, zIndex: 8 }}>
                <TouchControlsOverlay sim={sim} reflexActive={snap.reflexActive} />
              </div>
            )}

            {(snap.victoryComplete || snap.gameOverReason) && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(8, 11, 16, 0.92)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 24,
                  textAlign: 'center',
                  gap: 12,
                  zIndex: 20,
                }}
              >
                <span className="eyebrow-mono">{snap.victoryComplete ? 'STAIRWELL TO FLOOR 5 REACHED!' : 'CRAWLER TERMINATED'}</span>
                <h2 style={{ margin: 0, fontSize: '1.5rem' }}>
                  {snap.victoryComplete ? 'You Survived Floors 1–4 (The Iron Tangle Cleared!)' : snap.gameOverReason}
                </h2>
                <p style={{ maxWidth: 520, color: 'var(--text-secondary)', fontSize: '0.86rem', margin: 0 }}>
                  Final AI Profile: <strong>{snap.aiDirector.getDominantArchetype().replace('_', ' ')}</strong> • Peak Viewers: <strong>{snap.viewers.toLocaleString()}</strong>
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
                  <button id="btn-save-hall-record" className="btn-primary" disabled={runSaved} onClick={handleSaveRunRecord}>
                    {runSaved ? 'Recorded ✓' : user ? 'Publish Crawl to Hall of Records' : 'Sign in with Google & Record'}
                  </button>
                  <button className="btn-ghost" onClick={() => { setRunSaved(false); sim.loadFloor(snap.floor, false); }}>
                    Retry Floor {snap.floor}
                  </button>
                  <button className="btn-ghost" onClick={() => setStarted(false)}>Back to Title</button>
                </div>
                {(runSaveError || (isEmbeddedIframe() && !user)) && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    {runSaveError}{' '}
                    <a
                      href={getStandaloneBrowserUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--accent-amber)', textDecoration: 'underline', fontWeight: 700 }}
                    >
                      Open in Browser to Sign In
                    </a>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* Classic 2D Canvas Fallback */
          <>
            <div className="viewport-column">
              <div className="canvas-frame">
                <canvas
                  ref={canvasRef}
                  width={ROOM_WIDTH}
                  height={ROOM_HEIGHT}
                  className="game-canvas"
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    sim.setMouseWorld(
                      (e.clientX - rect.left) * (sim.graph.width / rect.width),
                      (e.clientY - rect.top) * (sim.graph.height / rect.height),
                    );
                  }}
                  onMouseDown={(e) => {
                    if (e.button === 0) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const wx = (e.clientX - rect.left) * (sim.graph.width / rect.width);
                      const wy = (e.clientY - rect.top) * (sim.graph.height / rect.height);
                      sim.setMouseWorld(wx, wy);
                      const hit = sim.tryInteractAtPoint(wx, wy);
                      if (hit.openedCrafting) {
                        setBagInitialTab('crafting');
                        setBagOpen(true);
                        setSnap(sim.getSnapshot());
                        return;
                      }
                      if (hit.acted) {
                        setSnap(sim.getSnapshot());
                        return;
                      }
                      sim.triggerGauntletAttack();
                    }
                    if (e.button === 2) sim.triggerDonutMissiles();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                />
                {snap.nearbyPrompt && <div className="prompt-toast">{snap.nearbyPrompt}</div>}
              </div>
              {touchMode && <TouchControlsOverlay sim={sim} reflexActive={snap.reflexActive} />}
            </div>
            <aside className="side-panel">
              <MinimapHUD rooms={snap.roomSummaries} currentRoomTitle={snap.currentRoomTitle} />
              <div className="panel-box">
                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 6 }}>Carl &amp; Donut (Lvl {snap.stats.level})</div>
                <div className="bar-track" style={{ marginBottom: 4 }}>
                  <div className="bar-fill" style={{ width: `${(snap.stats.hp / snap.stats.maxHp) * 100}%`, background: 'var(--accent-emerald)' }} />
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${(snap.stats.mana / snap.stats.maxMana) * 100}%`, background: 'var(--accent-cyan)' }} />
                </div>
                <div style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
                  {([1, 2, 3, 4] as FloorNumber[]).map((f) => (
                    <button key={f} className="btn-ghost" style={{ padding: '4px 8px', fontSize: '0.72rem' }} onClick={() => sim.loadFloor(f, false)}>F{f}</button>
                  ))}
                </div>
              </div>
            </aside>
          </>
        )}
      </div>

      <Suspense fallback={null}>
      {safeRoomOpen && (
        <SafeRoomModal
          key={safeRoomInitialTab}
          initialTab={safeRoomInitialTab}
          snap={snap}
          onClose={() => setSafeRoomOpen(false)}
          onOpenBox={(id) => sim.openLootBox(id)}
          onUseRestroom={() => sim.useSafeRoomRestroom()}
          onToggleEquip={(item) => sim.equipItem(item)}
          onAllocateStat={(st) => sim.allocateStat(st)}
          onUpgradeSpace={() => sim.upgradePersonalSpace()}
          onToggleConductorHat={() => sim.toggleConductorHat()}
          onBuyMeal={(id) => sim.buyMeal(id)}
          onBuyShopItem={(id) => sim.buyShopItem(id)}
          onCraftAlchemy={(id) => sim.craftAlchemy(id)}
          onCraftSapper={(id) => sim.craftSapper(id)}
          onExperiment={(sel) => sim.runExperimentalCraft(sel)}
          onUnlockClue={(clue) => sim.unlockCampaignClue(clue)}
          onNpcRapportChange={(npcId, delta) => sim.adjustNpcRapport(npcId, delta)}
          onTriggerSkillCheck={(req) => setActiveCheck(req)}
          haggleActive={haggleWon}
          onHaggle={() =>
            setActiveCheck(
              buildHaggleCheck(snap, (res) => {
                if (res.success) {
                  setHaggleWon(true);
                  sim.stats.gold += res.criticalSuccess ? 50 : 25;
                  setSnap(sim.getSnapshot());
                }
              }),
            )
          }
        />
      )}

      {snap.pendingOdetteNextFloor && (
        <OdetteTalkShowModal
          nextFloor={snap.pendingOdetteNextFloor}
          highlightReel={snap.floorHighlight}
          viewers={snap.viewers}
          campaignFlags={snap.campaign.flags}
          onCompleteSession={(payload) => sim.resolveOdetteSession(payload)}
          onCompleteChoice={(choice, nf, zevBonus) => sim.resolveOdetteChoice(choice, nf, zevBonus)}
        />
      )}

      {transitOpen && (
        <TransitBoardModal
          snap={snap}
          onClose={() => setTransitOpen(false)}
          onSolveDeduction={(id) => sim.solveTransitDeduction(id)}
        />
      )}

      {snap.floor3NeedsSelection && !snap.pendingOdetteNextFloor && (
        <Floor3ClassModal
          scores={scores}
          onConfirm={(race, cls, tat) => sim.completeFloor3Selection(race, cls, tat)}
        />
      )}

      {bagOpen && (
        <InventorySkillsModal
          snap={snap}
          initialTab={bagInitialTab}
          onClose={() => setBagOpen(false)}
          onUsePotion={(eff) => sim.usePotion(eff)}
          onPrioritizeBomb={(id) => sim.prioritizeStasisBomb(id)}
          onCraftBandage={() => sim.craftFieldBandage()}
          onCraftAlchemy={(id) => sim.craftAlchemy(id)}
          onCraftSapper={(id) => sim.craftSapper(id)}
          onExperiment={(sel) => sim.runExperimentalCraft(sel)}
        />
      )}

      {cookbookOpen && (
        <CookbookModal
          showrunnerScanning={snap.showrunnerScanning}
          discoveredRecipeIds={snap.campaign.discoveredRecipes}
          onClose={() => setCookbookOpen(false)}
        />
      )}

      {activeCheck && (
        <DiceCheckOverlay request={activeCheck} onClose={() => setActiveCheck(null)} />
      )}
      </Suspense>
    </div>
  );
}
