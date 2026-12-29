import { useState } from 'react';
import { ZEV_CIPHER_PUZZLES } from '../story/QuestsAndNPCs';
import { ODETTE_INTERVIEWS } from '../story/StorylineData';
import type { FloorHighlightReel, OdetteChoice, ZevCipherOption } from '../types/game';
import { PortraitAvatar } from './PortraitAvatar';

interface Props {
  nextFloor: 2 | 3 | 4;
  highlightReel: FloorHighlightReel | null;
  onCompleteChoice: (choice: OdetteChoice, nextFloor: 2 | 3 | 4, zevBonus?: { gold: number; viewers: number }) => void;
}

export function OdetteTalkShowModal({ nextFloor, highlightReel, onCompleteChoice }: Props) {
  const episode = ODETTE_INTERVIEWS[nextFloor];
  const cipher = ZEV_CIPHER_PUZZLES[nextFloor];
  const [stage, setStage] = useState<'highlight' | 'green_room' | 'on_air'>('highlight');
  const [zevPicked, setZevPicked] = useState<ZevCipherOption | null>(null);
  const [picked, setPicked] = useState<OdetteChoice | null>(null);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window" style={{ maxWidth: 760 }}>
        <span className="eyebrow-mono" style={{ color: 'var(--accent-cyan)' }}>
          {episode.showTitle}
        </span>
        <h2 style={{ margin: '4px 0 12px', fontSize: '1.35rem' }}>
          {stage === 'highlight'
            ? `Part 1: Floor ${nextFloor - 1} Broadcast Highlight Reel`
            : stage === 'green_room'
            ? 'Part 2: Coded Green Room Chat with Zev (90s Sitcom Cipher)'
            : 'Part 3: Live Before Trillions of Syndicate Viewers'}
        </h2>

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

            <button className="btn-primary" onClick={() => setStage('green_room')}>
              Head to the Green Room (Coded Zev Whisper) →
            </button>
          </div>
        )}

        {stage === 'green_room' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              className="panel-box"
              style={{
                background: 'var(--bg-inset)',
                borderLeft: '3px solid var(--accent-emerald)',
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
              }}
            >
              <PortraitAvatar id="zev" />
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: 'var(--accent-emerald)', fontWeight: 700, marginBottom: 4 }}>
                  {episode.greenRoomSpeaker} // {cipher.censorAlert}
                </div>
                <p style={{ margin: '0 0 6px', fontSize: '0.86rem', lineHeight: 1.5, color: 'var(--text-primary)' }}>
                  “{episode.greenRoomSecret}”
                </p>
                <div style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)' }}>
                  Hint: {cipher.hint}
                </div>
              </div>
            </div>

            {!zevPicked ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cipher.options.map((opt) => (
                  <button key={opt.id} className="choice-card" onClick={() => setZevPicked(opt)}>
                    <div style={{ fontSize: '0.84rem', fontStyle: 'italic' }}>{opt.quote}</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="panel-box" style={{ background: 'var(--bg-inset)', borderColor: zevPicked.decodesCorrectly ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                <div style={{ fontSize: '0.85rem', color: zevPicked.decodesCorrectly ? '#a7f3d0' : 'var(--accent-amber)', marginBottom: 6 }}>
                  <strong>ZEV:</strong> {zevPicked.zevReply}
                </div>
                <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                  Coded Bonus: +{zevPicked.bonusGold}g • +{zevPicked.bonusViewers.toLocaleString()} Viewers
                </div>
              </div>
            )}

            {zevPicked && (
              <button id="btn-step-on-air" className="btn-primary" onClick={() => setStage('on_air')}>
                Step Onto Odette’s Live Soundstage →
              </button>
            )}
          </div>
        )}

        {stage === 'on_air' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--accent-amber)', marginBottom: 4 }}>
                ● ON AIR — ODETTE (HOST)
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>{episode.onAirQuestion}</p>
            </div>

            {!picked ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {episode.choices.map((c) => (
                  <button key={c.id} className="choice-card" onClick={() => setPicked(c)}>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 3 }}>{c.label}</div>
                    <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                      +{c.viewerBonus.toLocaleString()} Viewers • +{c.favoriteBonus.toLocaleString()} Favorites •{' '}
                      {c.rewardArchetype.replace('_', ' ')} Sponsor Box
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                    <PortraitAvatar id="carl_donut" />
                    <div style={{ fontSize: '0.85rem', fontStyle: 'italic' }}>{picked.responseQuote}</div>
                  </div>
                  <div style={{ borderTop: '1px solid var(--line-subtle)', paddingTop: 8, fontSize: '0.84rem', color: 'var(--accent-amber)' }}>
                    <strong>ODETTE:</strong> {picked.odetteReaction}
                  </div>
                </div>

                <button
                  id="btn-descend-next-floor"
                  className="btn-primary"
                  onClick={() =>
                    onCompleteChoice(
                      picked,
                      nextFloor,
                      zevPicked ? { gold: zevPicked.bonusGold, viewers: zevPicked.bonusViewers } : undefined,
                    )
                  }
                >
                  Teleport Back to Dungeon — Enter Floor {nextFloor}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
