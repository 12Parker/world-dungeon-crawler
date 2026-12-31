import { useEffect, useRef, useState } from 'react';
import { sendInterviewTurn, type DialogueTurnHistoryItem } from '../ai/DialogueClient';
import { ZEV_CIPHER_PUZZLES } from '../story/QuestsAndNPCs';
import { ODETTE_INTERVIEWS } from '../story/StorylineData';
import type { FloorHighlightReel, OdetteChoice } from '../types/game';
import type { CampaignFlagValue, InterviewTranscriptEntry } from '../types/story';
import { PortraitAvatar } from './PortraitAvatar';

interface ChatBubble {
  id: string;
  role: 'user' | 'host';
  speaker: string;
  text: string;
  mood?: string;
}

interface SessionPayload {
  nextFloor: 2 | 3 | 4;
  viewerBonus: number;
  favoriteBonus: number;
  goldBonus: number;
  affinity: 'anarchist' | 'royal' | 'foot';
  censorHeatDelta: number;
  unlockedFlags: string[];
  closingLine: string;
  transcript: InterviewTranscriptEntry[];
}

interface Props {
  nextFloor: 2 | 3 | 4;
  highlightReel: FloorHighlightReel | null;
  viewers?: number;
  campaignFlags?: Record<string, CampaignFlagValue>;
  onCompleteSession?: (payload: SessionPayload) => void;
  onCompleteChoice: (choice: OdetteChoice, nextFloor: 2 | 3 | 4, zevBonus?: { gold: number; viewers: number }) => void;
}

export function OdetteTalkShowModal({
  nextFloor,
  highlightReel,
  viewers,
  campaignFlags = {},
  onCompleteSession,
  onCompleteChoice,
}: Props) {
  const episode = ODETTE_INTERVIEWS[nextFloor];
  const cipher = ZEV_CIPHER_PUZZLES[nextFloor];

  const [stage, setStage] = useState<'highlight' | 'green_room' | 'on_air'>('highlight');
  const [beatIndex, setBeatIndex] = useState(0);
  const [censorHeat, setCensorHeat] = useState(14);
  const [viewerTotal, setViewerTotal] = useState(0);
  const [favoriteTotal, setFavoriteTotal] = useState(0);
  const [goldTotal, setGoldTotal] = useState(0);
  const [affinityCounts, setAffinityCounts] = useState({ anarchist: 0, royal: 0, foot: 0 });
  const [unlockedFlags, setUnlockedFlags] = useState<string[]>([]);
  const [lastMode, setLastMode] = useState<'gemini' | 'ollama' | 'offline_scripted'>('offline_scripted');
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [greenTurns, setGreenTurns] = useState(0);
  const [onAirTurns, setOnAirTurns] = useState(0);
  const [transcript, setTranscript] = useState<InterviewTranscriptEntry[]>([]);
  const seqRef = useRef(0);
  const logRef = useRef<HTMLDivElement | null>(null);

  const [greenLog, setGreenLog] = useState<ChatBubble[]>([
    {
      id: 'zev-open',
      role: 'host',
      speaker: episode.greenRoomSpeaker,
      text: `“${episode.greenRoomSecret}”`,
      mood: 'whisper',
    },
  ]);
  const [greenChips, setGreenChips] = useState<string[]>(cipher.options.map((o) => o.quote));

  const [onAirLog, setOnAirLog] = useState<ChatBubble[]>([
    {
      id: 'od-open',
      role: 'host',
      speaker: 'ODETTE (ON AIR)',
      text: episode.onAirQuestion,
      mood: 'on_script',
    },
  ]);
  const [onAirChips, setOnAirChips] = useState<string[]>(episode.choices.map((c) => c.label.replace(/^\d+\.\s*/, '')));

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [greenLog.length, onAirLog.length, stage]);

  const stageImg = stage === 'green_room' ? '/assets/scenes/green_room_zev.jpg' : '/assets/scenes/odette_stage.jpg';
  const stageTitle =
    stage === 'highlight'
      ? `Part 1: Floor ${nextFloor - 1} Broadcast Highlight Reel`
      : stage === 'green_room'
      ? 'Part 2: Green Room — Coded Chat with Zev'
      : 'Part 3: Live On-Air with Odette';

  const dominantAffinity = (): 'anarchist' | 'royal' | 'foot' => {
    if (affinityCounts.royal >= affinityCounts.anarchist && affinityCounts.royal >= affinityCounts.foot) {
      return 'royal';
    }
    if (affinityCounts.foot >= affinityCounts.anarchist) return 'foot';
    return 'anarchist';
  };

  const handleSend = async (textOverride?: string) => {
    const raw = (textOverride ?? draft).trim().slice(0, 280);
    if (!raw || sending || (stage !== 'green_room' && stage !== 'on_air')) return;
    setDraft('');
    setSending(true);

    const activeStage = stage;
    const activeLog = activeStage === 'green_room' ? greenLog : onAirLog;
    const userId = `u-${++seqRef.current}`;
    const userBubble: ChatBubble = { id: userId, role: 'user', speaker: 'CARL & DONUT', text: raw };
    if (activeStage === 'green_room') {
      setGreenLog((prev) => [...prev, userBubble]);
    } else {
      setOnAirLog((prev) => [...prev, userBubble]);
    }

    const history: DialogueTurnHistoryItem[] = activeLog.slice(-6).map((b) => ({
      role: b.role,
      text: b.text,
    }));

    const res = await sendInterviewTurn({
      floor: nextFloor,
      stage: activeStage,
      beatIndex,
      playerMessage: raw,
      highlightReel,
      campaignFlags,
      history,
    });

    setLastMode(res.mode);
    setCensorHeat((h) => Math.max(0, Math.min(100, h + res.censorHeatDelta)));
    setViewerTotal((v) => Math.max(0, v + res.viewerDelta));
    setFavoriteTotal((f) => Math.max(0, f + res.favoriteDelta));

    if (res.affinityShift) {
      const key = res.affinityShift;
      setAffinityCounts((prev) => ({ ...prev, [key]: prev[key] + 1 }));
    }
    if (res.unlockedFlag) {
      const fl = res.unlockedFlag;
      setUnlockedFlags((prev) => (prev.includes(fl) ? prev : [...prev, fl]));
      if (activeStage === 'green_room' && fl.includes('zev_')) {
        setGoldTotal((g) => g + (nextFloor === 2 ? 45 : nextFloor === 3 ? 60 : 75));
      }
    }

    const hostSpeaker = activeStage === 'green_room' ? 'ZEV' : 'ODETTE';
    const hostBubble: ChatBubble = {
      id: `h-${++seqRef.current}`,
      role: 'host',
      speaker: hostSpeaker,
      text: res.reply,
      mood: res.speakerMood,
    };

    if (activeStage === 'green_room') {
      setGreenLog((prev) => [...prev, hostBubble]);
      setGreenChips(res.suggestedReplies);
      setGreenTurns((t) => t + 1);
    } else {
      setOnAirLog((prev) => [...prev, hostBubble]);
      setOnAirChips(res.suggestedReplies);
      setOnAirTurns((t) => t + 1);
      if (res.onScriptBeatAdvance) {
        setBeatIndex((b) => Math.min(4, b + 1));
      }
    }

    setTranscript((prev) => [
      ...prev,
      { floor: nextFloor, stage: activeStage, speaker: 'CARL & DONUT', text: raw },
      { floor: nextFloor, stage: activeStage, speaker: hostSpeaker, text: res.reply },
    ]);
    setSending(false);
  };

  const handleFinish = () => {
    const aff = dominantAffinity();
    const lastHost = onAirLog[onAirLog.length - 1]?.text ?? '“Best of luck downstairs!”';
    if (onCompleteSession) {
      onCompleteSession({
        nextFloor,
        viewerBonus: Math.max(250000, viewerTotal),
        favoriteBonus: Math.max(25000, favoriteTotal),
        goldBonus: goldTotal,
        affinity: aff,
        censorHeatDelta: Math.max(0, censorHeat - 14),
        unlockedFlags,
        closingLine: lastHost,
        transcript,
      });
      return;
    }
    const fallbackChoice = episode.choices[0];
    onCompleteChoice(fallbackChoice, nextFloor, { gold: goldTotal, viewers: viewerTotal });
  };

  const liveViewerDisplay = (viewers ?? 0) + viewerTotal;
  const heatColor = censorHeat >= 70 ? 'var(--accent-crimson)' : censorHeat >= 40 ? 'var(--accent-amber)' : 'var(--accent-emerald)';
  const activeLog = stage === 'green_room' ? greenLog : onAirLog;
  const activeChips = stage === 'green_room' ? greenChips : onAirChips;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="scene-modal-window">
        <div className="scene-hero-stage tall">
          <img src={stageImg} alt={stageTitle} className="scene-hero-img" />
          <div className="scene-hero-vignette" />
          <div className="scene-hero-top">
            <span className="scene-hero-pill" style={{ color: stage === 'green_room' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
              {episode.showTitle}
            </span>
            {stage === 'green_room' ? (
              <span className={`scene-live-pill ${censorHeat >= 50 ? 'alert' : ''}`}>
                ● CENSOR HEAT {censorHeat}%
              </span>
            ) : (
              <span className="scene-live-pill">
                ● LIVE{liveViewerDisplay > 0 ? `: ${liveViewerDisplay >= 1_000_000 ? `${(liveViewerDisplay / 1_000_000).toFixed(2)}M` : liveViewerDisplay.toLocaleString()} VIEWERS` : ' BROADCAST'}
              </span>
            )}
          </div>
          <div className="scene-hero-caption">
            <h2>{stageTitle}</h2>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
              {stage === 'highlight'
                ? 'SYNDICATE CHANNEL 1'
                : lastMode === 'gemini'
                ? 'AI LIVE STUDIO'
                : lastMode === 'ollama'
                ? 'LOCAL OLLAMA AI'
                : 'STUDIO SCRIPT MODE'}
            </span>
          </div>
        </div>

        <div className="scene-body">
          {stage === 'highlight' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--accent-amber)', marginBottom: 8 }}>
                  ● SYNDICATE REPLAY DESK — FLOOR {highlightReel?.completedFloor ?? nextFloor - 1} STATS
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
                  {[
                    ['Total Kills', highlightReel?.totalKills ?? 0, 'var(--accent-emerald)'],
                    ['Barefoot Stomps', highlightReel?.stompKills ?? 0, 'var(--accent-amber)'],
                    ['Blast Kills', highlightReel?.bombKills ?? 0, 'var(--accent-crimson)'],
                    ['Hazards Caught', highlightReel?.enemyHazardsCaught ?? 0, 'var(--accent-cyan)'],
                    ['Closest Fuse', highlightReel && highlightReel.closestFuseMs < 9000 ? `${(highlightReel.closestFuseMs / 1000).toFixed(2)}s` : '—', '#f0abfc'],
                    ['Survivors Saved', highlightReel?.survivorsRescued ?? 0, 'var(--accent-emerald)'],
                    ['Sectors Mapped', highlightReel?.roomsVisited ?? 0, 'var(--accent-cyan)'],
                    ['Collapse Rush', highlightReel?.collapseRushWon ? 'SURVIVED!' : 'Early Exit', highlightReel?.collapseRushWon ? 'var(--accent-amber)' : 'var(--text-muted)'],
                  ].map(([label, val, color]) => (
                    <div
                      key={String(label)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--line-subtle)',
                      }}
                    >
                      <div style={{ fontSize: '0.67rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        {label}
                      </div>
                      <div style={{ fontSize: '1.05rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: String(color) }}>
                        {val}
                      </div>
                    </div>
                  ))}
                </div>
                {highlightReel && (
                  <div style={{ marginTop: 10, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    Audience Tag: <strong style={{ color: 'var(--accent-amber)' }}>{highlightReel.dominantArchetype.replace('_', ' ')}</strong>
                  </div>
                )}
              </div>

              <button id="btn-goto-green-room" className="btn-primary" onClick={() => setStage('green_room')}>
                Head to the Green Room (Coded Zev Whisper) →
              </button>
            </div>
          )}

          {(stage === 'green_room' || stage === 'on_air') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Beat tracker + censor heat strip */}
              <div className="dialogue-status-row">
                {stage === 'on_air' ? (
                  <div className="beat-tracker">
                    <span style={{ color: 'var(--accent-amber)', marginRight: 4 }}>ON-SCRIPT BEAT {Math.min(4, beatIndex)}/4</span>
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={`beat-dot ${i < beatIndex ? 'done' : i === beatIndex ? 'active' : ''}`}
                      />
                    ))}
                  </div>
                ) : (
                  <span style={{ color: 'var(--accent-emerald)' }}>
                    {cipher.censorAlert} • Hint: {cipher.hint}
                  </span>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: heatColor }}>
                    HEAT {censorHeat}%{' '}
                    <span className="heat-track">
                      <span className="heat-fill" style={{ width: `${censorHeat}%`, background: heatColor }} />
                    </span>
                  </span>
                  <span style={{ color: 'var(--accent-cyan)' }}>+{viewerTotal.toLocaleString()}V</span>
                  {goldTotal > 0 && <span style={{ color: 'var(--accent-amber)' }}>+{goldTotal}g</span>}
                </div>
              </div>

              {/* Scrollable chat log */}
              <div ref={logRef} className="chat-log" id="interview-chat-log">
                {activeLog.map((b) => (
                  <div
                    key={b.id}
                    className={`chat-bubble ${b.role === 'user' ? 'user' : stage === 'green_room' ? 'zev' : 'host'}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                      {b.role === 'host' && stage === 'green_room' && <PortraitAvatar id="zev" />}
                      {b.role === 'user' && <PortraitAvatar id="carl_donut" />}
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.66rem', fontWeight: 700, color: b.role === 'user' ? 'var(--accent-cyan)' : stage === 'green_room' ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                        {b.speaker}
                        {b.mood && b.role === 'host' ? ` • ${b.mood.toUpperCase()}` : ''}
                      </span>
                    </div>
                    <div>{b.text}</div>
                  </div>
                ))}
                {sending && (
                  <div className={`chat-bubble ${stage === 'green_room' ? 'zev' : 'host'}`} style={{ opacity: 0.72, fontStyle: 'italic' }}>
                    {stage === 'green_room' ? 'Zev glances at the censor drone...' : 'Odette checks the studio teleprompter...'}
                  </div>
                )}
              </div>

              {/* Suggested quick-reply chips */}
              <div className="chip-row">
                {activeChips.map((chip, idx) => (
                  <button
                    key={`${stage}-${beatIndex}-${idx}`}
                    className="reply-chip"
                    disabled={sending}
                    onClick={() => handleSend(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Free-form compose bar */}
              <form
                className="chat-compose-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
              >
                <input
                  id="input-interview-chat"
                  className="chat-input"
                  type="text"
                  maxLength={280}
                  value={draft}
                  disabled={sending}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    stage === 'green_room'
                      ? 'Whisper in 90s sitcom code to Zev...'
                      : 'Say anything to Odette (or let Donut interrupt)...'
                  }
                />
                <button id="btn-send-interview" type="submit" className="btn-primary" disabled={sending || !draft.trim()}>
                  Send
                </button>
              </form>

              {/* Unlocked flags & advance footer */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 2 }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  Tone: <strong style={{ color: 'var(--accent-amber)' }}>{dominantAffinity().toUpperCase()}</strong>
                  {unlockedFlags.length > 0 && (
                    <span style={{ color: 'var(--accent-emerald)', marginLeft: 8 }}>
                      ✓ {unlockedFlags.length} broadcast flag{unlockedFlags.length > 1 ? 's' : ''} logged
                    </span>
                  )}
                </div>

                {stage === 'green_room' ? (
                  <button
                    id="btn-step-on-air"
                    className={greenTurns > 0 ? 'btn-primary' : 'btn-ghost'}
                    onClick={() => setStage('on_air')}
                  >
                    Step Onto Odette’s Live Soundstage →
                  </button>
                ) : (
                  <button
                    id="btn-descend-next-floor"
                    className={beatIndex >= 4 || onAirTurns > 0 ? 'btn-primary' : 'btn-ghost'}
                    disabled={sending}
                    onClick={handleFinish}
                  >
                    {beatIndex >= 4
                      ? `Wrap Segment & Enter Floor ${nextFloor} →`
                      : `Finish Early & Enter Floor ${nextFloor} (${onAirTurns} turn${onAirTurns === 1 ? '' : 's'})`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
