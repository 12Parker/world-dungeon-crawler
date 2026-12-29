import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { addDoc, collection, limit, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { soundEngine } from './audio/SoundEngine';
import { voiceSynth } from './audio/VoiceSynth';
import { MinimapHUD } from './components/MinimapHUD';
import { PortraitAvatar } from './components/PortraitAvatar';
import { TitlePrologue } from './components/TitlePrologue';
import { TouchControlsOverlay } from './components/TouchControlsOverlay';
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
  const [cookbookOpen, setCookbookOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [transitOpen, setTransitOpen] = useState(false);
  const [touchMode, setTouchMode] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches,
  );
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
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

  if (!simRef.current) {
    simRef.current = new GameSimulation(() => {
      if (simRef.current) setSnap(simRef.current.getSnapshot());
    });
  }

  useEffect(() => {
    setSnap(simRef.current!.getSnapshot());
  }, []);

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
    let last = performance.now();
    let uiTick = 0;

    const frame = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const sim = simRef.current!;

      if (!safeRoomOpen && !cookbookOpen && !bagOpen && !transitOpen) {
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

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) sim.render(ctx);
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
  }, [started, safeRoomOpen, cookbookOpen, bagOpen, transitOpen]);

  useEffect(() => {
    if (!started) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const sim = simRef.current!;

      if (e.code === 'Escape') {
        setSafeRoomOpen(false);
        setCookbookOpen(false);
        setBagOpen(false);
        setTransitOpen(false);
        return;
      }
      if (e.code === 'KeyM' && sim.floor === 4) {
        setTransitOpen((v) => !v);
        return;
      }
      if (e.code === 'KeyI') {
        setBagOpen((v) => !v);
        return;
      }
      if (e.code === 'KeyE') {
        if (sim.isInSafeRoom()) {
          setSafeRoomOpen((v) => !v);
        } else {
          sim.triggerMongoPounce();
        }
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
  const currentDialogue = snap.dialogues[0];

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
            onClick={() => setSafeRoomOpen(true)}
          >
            Safe Room ({snap.lootBoxes.length} Boxes) [E]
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

      <div className="main-stage">
        <div className="viewport-column">
          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              width={sim.graph.width}
              height={sim.graph.height}
              className="game-canvas"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const scaleX = sim.graph.width / rect.width;
                const scaleY = sim.graph.height / rect.height;
                sim.setMouseWorld((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
              }}
              onMouseDown={(e) => {
                if (e.button === 0) sim.triggerGauntletAttack();
                if (e.button === 2) sim.triggerDonutMissiles();
              }}
              onContextMenu={(e) => e.preventDefault()}
            />

            {snap.collapseRushActive && (
              <div
                style={{
                  position: 'absolute',
                  top: 10,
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
                  pointerEvents: 'none',
                  zIndex: 4,
                }}
              >
                ⚠ COLLAPSE RUSH! Final 60s Gamble — Hit Stairwell for +2 Stat Pts &amp; Platinum Box!
              </div>
            )}

            {snap.activeChallenge && (
              <div
                style={{
                  position: 'absolute',
                  top: 12,
                  left: 12,
                  maxWidth: 290,
                  background: 'rgba(10, 14, 22, 0.88)',
                  border: '1px solid var(--accent-amber)',
                  borderRadius: 8,
                  padding: '8px 11px',
                  pointerEvents: 'none',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: 'var(--accent-amber)', fontWeight: 700 }}>
                  <span>SPONSOR: {snap.activeChallenge.sponsorName.toUpperCase()}</span>
                  <span>{Math.ceil(snap.activeChallenge.timeRemaining)}s</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.82rem', margin: '2px 0' }}>{snap.activeChallenge.title}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginBottom: 5 }}>
                  {snap.activeChallenge.description}
                </div>
                <div className="bar-track" style={{ marginBottom: 4 }}>
                  <div
                    className="bar-fill"
                    style={{
                      width: `${Math.min(100, (snap.activeChallenge.progress / snap.activeChallenge.target) * 100)}%`,
                      background: 'var(--accent-amber)',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: 'var(--accent-emerald)' }}>
                  <span>Progress: {snap.activeChallenge.progress}/{snap.activeChallenge.target}</span>
                  <span>+{snap.activeChallenge.goldReward}g • {snap.activeChallenge.rewardTier} Box</span>
                </div>
              </div>
            )}

            {snap.corporatePatchNotice && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 14,
                  left: 14,
                  right: 14,
                  background: 'rgba(69, 10, 10, 0.94)',
                  border: '1px solid var(--accent-crimson)',
                  borderRadius: 8,
                  padding: '9px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  zIndex: 4,
                }}
              >
                <span style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: '#fecaca' }}>
                  {snap.corporatePatchNotice}
                </span>
                <button
                  className="btn-ghost"
                  style={{ padding: '3px 9px', fontSize: '0.7rem', flexShrink: 0 }}
                  onClick={() => sim.dismissPatchNotice()}
                >
                  Acknowledge
                </button>
              </div>
            )}

            {activeToast && (
              <div className="achievement-overlay">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--accent-amber)' }}>
                  <span>★ SYSTEM AI BROADCAST</span>
                  <span>+{activeToast.rewardTier.toUpperCase()} BOX</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', margin: '2px 0 4px' }}>{activeToast.title}</div>
                <div style={{ fontSize: '0.78rem', fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                  {activeToast.aiSnark}
                </div>
              </div>
            )}

            {snap.nearbyPrompt && <div className="prompt-toast">{snap.nearbyPrompt}</div>}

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
                  overflowY: 'auto',
                }}
              >
                <span className="eyebrow-mono">
                  {snap.victoryComplete ? 'STAIRWELL TO FLOOR 5 REACHED!' : 'CRAWLER TERMINATED'}
                </span>
                <h2 style={{ margin: 0, fontSize: '1.5rem' }}>
                  {snap.victoryComplete
                    ? 'You Survived Floors 1–4 (The Iron Tangle Cleared!)'
                    : snap.gameOverReason}
                </h2>
                <p style={{ maxWidth: 520, color: 'var(--text-secondary)', fontSize: '0.86rem', margin: 0 }}>
                  Final AI Profile: <strong>{snap.aiDirector.getDominantArchetype().replace('_', ' ')}</strong> • Peak
                  Viewers: <strong>{snap.viewers.toLocaleString()}</strong>
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
                  <button
                    id="btn-save-hall-record"
                    className="btn-primary"
                    disabled={runSaved}
                    onClick={handleSaveRunRecord}
                  >
                    {runSaved
                      ? 'Recorded in Syndicate Hall of Records ✓'
                      : user
                      ? 'Publish Crawl to Hall of Records'
                      : 'Sign in with Google & Record Crawl'}
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={() => {
                      setRunSaved(false);
                      sim.loadFloor(snap.floor, false);
                    }}
                  >
                    Retry Floor {snap.floor}
                  </button>
                  <button className="btn-ghost" onClick={() => setStarted(false)}>
                    Back to Title / Floor Select
                  </button>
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

                {hallRecords.length > 0 && (
                  <div className="panel-box" style={{ maxWidth: 460, width: '100%', textAlign: 'left', marginTop: 6 }}>
                    <div className="panel-title" style={{ marginBottom: 6 }}>
                      Galactic Hall of Records (Top Broadcast Crawlers)
                    </div>
                    {hallRecords.slice(0, 4).map((r) => (
                      <div
                        key={r.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.74rem',
                          fontFamily: 'var(--font-mono)',
                          padding: '3px 0',
                        }}
                      >
                        <span>
                          {r.crawlerName} (F{r.floorReached} {r.victory ? '★' : ''})
                        </span>
                        <span style={{ color: 'var(--accent-cyan)' }}>{r.peakViewers.toLocaleString()} views</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Clickable Tactical Action Hotbar */}
          <div className="action-hotbar">
            <button className="hotbar-btn" onClick={() => sim.triggerGauntletAttack()}>
              <span className="hotbar-key">[L-CLICK] MELEE</span>
              <span className="hotbar-name">Gauntlet Jab</span>
            </button>

            <button className="hotbar-btn" onClick={() => sim.triggerBarefootStomp()}>
              <span className="hotbar-key">[SPACE] BAREFOOT</span>
              <span className="hotbar-name">Smush Stomp AoE</span>
            </button>

            <button className="hotbar-btn" onClick={() => sim.triggerDonutMissiles()}>
              <span className="hotbar-key">[Q / R-CLICK] DONUT</span>
              <span className="hotbar-name">Magic Missiles</span>
            </button>

            <button
              className={`hotbar-btn ${snap.reflexActive ? 'active-reflex' : ''}`}
              onClick={() => sim.toggleReflex()}
            >
              <span className="hotbar-key">[SHIFT / TAB] 0.08x</span>
              <span className="hotbar-name">{snap.reflexActive ? 'Reflex: ACTIVE' : 'Tactical Reflex'}</span>
            </button>

            <button className="hotbar-btn" onClick={() => sim.lightDynamite()}>
              <span className="hotbar-key">[G] 2.2s FUSE</span>
              <span className="hotbar-name">Light Dynamite</span>
            </button>

            <button className="hotbar-btn" onClick={() => sim.captureNearestBombToStasis()}>
              <span className="hotbar-key">[F] FREEZE FUSE</span>
              <span className="hotbar-name">Snap to Stasis</span>
            </button>

            <button
              className="hotbar-btn"
              disabled={snap.stasisVault.length === 0}
              onClick={() => sim.throwStasisBomb()}
            >
              <span className="hotbar-key">[T] STASIS ({snap.stasisVault.length})</span>
              <span className="hotbar-name">
                {snap.stasisVault[0] ? snap.stasisVault[0].label.slice(0, 18) : 'Vault Empty'}
              </span>
            </button>

            {snap.katiaUnlocked ? (
              <button className="hotbar-btn" onClick={() => sim.cycleKatiaStance()}>
                <span className="hotbar-key" style={{ color: 'var(--accent-cyan)' }}>
                  [V] KATIA MORPH
                </span>
                <span className="hotbar-name">Stance: {snap.katiaStance}</span>
              </button>
            ) : (
              <button className="hotbar-btn" onClick={() => sim.violateHallwaySanitation()}>
                <span className="hotbar-key" style={{ color: 'var(--accent-crimson)' }}>
                  [X] SANITATION
                </span>
                <span className="hotbar-name">Break WC Rule (!)</span>
              </button>
            )}
          </div>

          {touchMode && <TouchControlsOverlay sim={sim} reflexActive={snap.reflexActive} />}

          {currentDialogue && (
            <div className="dialogue-bar">
              <PortraitAvatar id={currentDialogue.portrait} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.73rem', fontFamily: 'var(--font-mono)' }}>
                  <strong style={{ color: 'var(--accent-amber)' }}>{currentDialogue.speaker}</strong>
                  <span style={{ color: 'var(--text-muted)' }}>// {currentDialogue.roleTag}</span>
                </div>
                <p style={{ margin: '3px 0 0', fontSize: '0.83rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>
                  {currentDialogue.text}
                </p>
              </div>
              {snap.dialogues.length > 1 && (
                <button
                  className="btn-ghost"
                  onClick={() => {
                    sim.dialogues.shift();
                    setSnap(sim.getSnapshot());
                  }}
                >
                  Next ({snap.dialogues.length - 1})
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Minimap + Party Vitals + Live AI Behavioral Observer */}
        <aside className="side-panel">
          <MinimapHUD rooms={snap.roomSummaries} currentRoomTitle={snap.currentRoomTitle} />

          <div className="panel-box">
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}>
              <PortraitAvatar id="carl_donut" />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  Carl &amp; Donut (Lvl {snap.stats.level})
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                  {snap.stats.selectedClass
                    ? `${snap.stats.selectedRace} • ${snap.stats.selectedClass}`
                    : 'Classless Tutorial Survivor (Unlocks F3)'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.74rem', fontFamily: 'var(--font-mono)' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                  <span>HP</span>
                  <span>
                    {Math.round(snap.stats.hp)} / {snap.stats.maxHp}
                  </span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${Math.max(0, (snap.stats.hp / snap.stats.maxHp) * 100)}%`,
                      background: 'var(--accent-emerald)',
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                  <span>DONUT MANA</span>
                  <span>
                    {Math.round(snap.stats.mana)} / {snap.stats.maxMana}
                  </span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${Math.max(0, (snap.stats.mana / snap.stats.maxMana) * 100)}%`,
                      background: 'var(--accent-cyan)',
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                  <span style={{ color: snap.stats.bladderPct > 75 ? 'var(--accent-crimson)' : undefined }}>
                    SANITATION / BLADDER
                  </span>
                  <span>{Math.round(snap.stats.bladderPct)}%</span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${snap.stats.bladderPct}%`,
                      background: snap.stats.bladderPct > 75 ? 'var(--accent-crimson)' : 'var(--accent-amber)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Hotkey Potion Belt + Active Meal Buff */}
            <div style={{ marginTop: 9, paddingTop: 8, borderTop: '1px solid var(--line-subtle)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {(
                  [
                    ['phase_step', '[1] Phase', 'potion_phase_step'],
                    ['troll_blood', '[2] Regen', 'potion_troll_blood'],
                    ['mana_surge', '[3] Mana', 'potion_mana_surge'],
                  ] as const
                ).map(([effect, label, itemId]) => {
                  const count = snap.inventory.find((i) => i.id === itemId)?.count ?? 0;
                  return (
                    <button
                      key={effect}
                      className="btn-ghost"
                      disabled={count <= 0}
                      style={{ padding: '4px 3px', fontSize: '0.67rem', fontFamily: 'var(--font-mono)' }}
                      onClick={() => sim.usePotion(effect)}
                    >
                      {label} ({count})
                    </button>
                  );
                })}
              </div>
              {snap.stats.activeMealBuff && (
                <div style={{ marginTop: 5, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)' }}>
                  Meal: {snap.stats.activeMealBuff.name}
                </div>
              )}
              {snap.stats.phaseStepTimer > 0 && (
                <div style={{ marginTop: 2, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                  Phase-Step: {snap.stats.phaseStepTimer.toFixed(1)}s
                </div>
              )}
              {snap.stats.trollRegenTimer > 0 && (
                <div style={{ marginTop: 2, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-emerald)' }}>
                  Troll-Blood: {snap.stats.trollRegenTimer.toFixed(1)}s
                </div>
              )}
            </div>

            {/* Phase 5: Rescued Survivors Party Assist + Floor Set-Piece Status */}
            {(snap.rescuedSurvivors.length > 0 || snap.floor === 3 || snap.floor === 4) && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line-subtle)', fontSize: '0.72rem', display: 'flex', flexDirection: 'column', gap: 5 }}>
                {snap.rescuedSurvivors.length > 0 && (
                  <button
                    className="btn-ghost"
                    disabled={snap.assistCooldown > 0}
                    style={{ padding: '4px 8px', fontSize: '0.7rem', borderColor: 'var(--accent-emerald)', color: 'var(--accent-emerald)' }}
                    onClick={() => sim.triggerAllyAssist()}
                  >
                    {snap.assistCooldown > 0
                      ? `Party Assist [R] (${Math.ceil(snap.assistCooldown)}s)`
                      : `Call Party Assist [R] (${snap.rescuedSurvivors.length} Saved)`}
                  </button>
                )}
                {snap.floor === 3 && (
                  <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)', fontSize: '0.68rem' }}>
                    Dark Circus Clues: {snap.circusCluesFound}/3 {snap.circusCluesFound >= 2 ? '• Doomsday +2s!' : ''}
                  </div>
                )}
                {snap.floor === 4 && (
                  <div style={{ fontFamily: 'var(--font-mono)', color: snap.generatorsDestroyed >= snap.generatorsTotal ? 'var(--accent-emerald)' : 'var(--accent-cyan)', fontSize: '0.68rem' }}>
                    Generators: {snap.generatorsDestroyed}/{snap.generatorsTotal} • Board: {snap.deductionSolved ? 'SOLVED' : 'Press [M]'}
                  </div>
                )}
              </div>
            )}

            {snap.katiaUnlocked && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line-subtle)', fontSize: '0.73rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>
                    <strong>Katia Morph:</strong> {snap.katiaStance}
                  </span>
                  <button className="btn-ghost" style={{ padding: '3px 8px', fontSize: '0.7rem' }} onClick={() => sim.cycleKatiaStance()}>
                    Cycle [V]
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 5, marginTop: 10, flexWrap: 'wrap' }}>
              {([1, 2, 3, 4] as FloorNumber[]).map((f) => (
                <button
                  key={f}
                  className="btn-ghost"
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.72rem',
                    borderColor: snap.floor === f ? 'var(--accent-amber)' : undefined,
                  }}
                  onClick={() => {
                    setRunSaved(false);
                    sim.loadFloor(f, false);
                  }}
                >
                  F{f}
                </button>
              ))}
            </div>
          </div>

          <div className="panel-box">
            <div className="panel-header">
              <span className="panel-title">System AI Behavioral Observer</span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.68rem',
                  color: 'var(--accent-amber)',
                  fontWeight: 700,
                }}
              >
                {snap.aiDirector.personality.replace('_', ' ')}
              </span>
            </div>

            {(
              [
                ['Barefoot Fetish Favor', scores.footFetishFavor, 'var(--accent-amber)'],
                ['Anarchist / Stasis Exploit', scores.anarchistAffinity, 'var(--accent-crimson)'],
                ['Princess Posse Star Power', scores.royalStarPower, 'var(--accent-cyan)'],
                ['Packrat Hoarder Greed', scores.hoarderGreed, 'var(--accent-emerald)'],
              ] as const
            ).map(([label, val, col]) => (
              <div className="ai-meter-row" key={label}>
                <div className="ai-meter-labels">
                  <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{val}%</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${val}%`, background: col }} />
                </div>
              </div>
            ))}

            <div style={{ marginTop: 8 }}>
              <span className="panel-title" style={{ display: 'block', marginBottom: 4 }}>
                Live AI Playstyle Mutations
              </span>
              {snap.aiDirector.mutations.filter((m) => m.active).length === 0 ? (
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                  Observing your habits across rooms...
                </div>
              ) : (
                snap.aiDirector.mutations
                  .filter((m) => m.active)
                  .map((m) => (
                    <div key={m.id} className="mutation-tag">
                      <div style={{ fontWeight: 700, color: 'var(--accent-amber)' }}>{m.name}</div>
                      <div style={{ color: 'var(--accent-emerald)' }}>{m.bonusText}</div>
                    </div>
                  ))
              )}
            </div>
          </div>

          <div className="panel-box">
            <div className="panel-header">
              <span className="panel-title">Galactic Tunnel Feed</span>
              <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                ZEV ONLINE
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 110, overflowY: 'auto', fontSize: '0.72rem', fontFamily: 'var(--font-mono)' }}>
              {snap.chatFeed.slice(0, 6).map((c) => (
                <div key={c.id} style={{ color: c.highlight ? 'var(--accent-amber)' : 'var(--text-secondary)' }}>
                  <strong>[{c.handle}]:</strong> {c.text}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <Suspense fallback={null}>
      {safeRoomOpen && (
        <SafeRoomModal
          snap={snap}
          onClose={() => setSafeRoomOpen(false)}
          onOpenBox={(id) => sim.openLootBox(id)}
          onUseRestroom={() => sim.useSafeRoomRestroom()}
          onToggleEquip={(item) => sim.equipItem(item)}
          onAllocateStat={(st) => sim.allocateStat(st)}
          onUpgradeSpace={() => sim.upgradePersonalSpace()}
          onToggleConductorHat={() => {
            sim.stats.conductorHatEquipped = !sim.stats.conductorHatEquipped;
            setSnap(sim.getSnapshot());
          }}
          onBuyMeal={(id) => sim.buyMeal(id)}
          onBuyShopItem={(id) => sim.buyShopItem(id)}
          onCraftAlchemy={(id) => sim.craftAlchemy(id)}
          onCraftSapper={(id) => sim.craftSapper(id)}
        />
      )}

      {snap.pendingOdetteNextFloor && (
        <OdetteTalkShowModal
          nextFloor={snap.pendingOdetteNextFloor}
          highlightReel={snap.floorHighlight}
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
          onClose={() => setBagOpen(false)}
          onUsePotion={(eff) => sim.usePotion(eff)}
          onPrioritizeBomb={(id) => sim.prioritizeStasisBomb(id)}
        />
      )}

      {cookbookOpen && (
        <CookbookModal showrunnerScanning={snap.showrunnerScanning} onClose={() => setCookbookOpen(false)} />
      )}
      </Suspense>
    </div>
  );
}
