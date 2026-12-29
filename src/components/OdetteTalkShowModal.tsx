import { useState } from 'react';
import { ODETTE_INTERVIEWS } from '../story/StorylineData';
import type { OdetteChoice } from '../types/game';
import { PortraitAvatar } from './PortraitAvatar';

interface Props {
  nextFloor: 2 | 3 | 4;
  onCompleteChoice: (choice: OdetteChoice, nextFloor: 2 | 3 | 4) => void;
}

export function OdetteTalkShowModal({ nextFloor, onCompleteChoice }: Props) {
  const episode = ODETTE_INTERVIEWS[nextFloor];
  const [stage, setStage] = useState<'green_room' | 'on_air'>('green_room');
  const [picked, setPicked] = useState<OdetteChoice | null>(null);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window" style={{ maxWidth: 740 }}>
        <span className="eyebrow-mono" style={{ color: 'var(--accent-cyan)' }}>
          {episode.showTitle}
        </span>
        <h2 style={{ margin: '4px 0 12px', fontSize: '1.35rem' }}>
          {stage === 'green_room'
            ? 'Part 1: Off-Air Green Room Whisper'
            : 'Part 2: Live Before Trillions of Syndicate Viewers'}
        </h2>

        {stage === 'green_room' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.73rem',
                    color: 'var(--accent-emerald)',
                    fontWeight: 700,
                    marginBottom: 4,
                  }}
                >
                  {episode.greenRoomSpeaker} // MICS MUTED
                </div>
                <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: 'var(--text-primary)' }}>
                  “{episode.greenRoomSecret}”
                </p>
              </div>
            </div>

            <button
              id="btn-step-on-air"
              className="btn-primary"
              onClick={() => setStage('on_air')}
            >
              Step Onto Odette’s Live Soundstage →
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  color: 'var(--accent-amber)',
                  marginBottom: 4,
                }}
              >
                ● ON AIR — ODETTE (HOST)
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>{episode.onAirQuestion}</p>
            </div>

            {!picked ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {episode.choices.map((c) => (
                  <button
                    key={c.id}
                    className="choice-card"
                    onClick={() => setPicked(c)}
                  >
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
                  <div
                    style={{
                      borderTop: '1px solid var(--line-subtle)',
                      paddingTop: 8,
                      fontSize: '0.84rem',
                      color: 'var(--accent-amber)',
                    }}
                  >
                    <strong>ODETTE:</strong> {picked.odetteReaction}
                  </div>
                </div>

                <button
                  id="btn-descend-next-floor"
                  className="btn-primary"
                  onClick={() => onCompleteChoice(picked, nextFloor)}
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
