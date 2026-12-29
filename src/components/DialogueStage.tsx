/**
 * DialogueStage — BG3-inspired cinematic over-the-shoulder dialogue bar with shallow bokeh vignette,
 * numbered affinity-tagged choices, and inline Syndicate d20 Persuasion / Disarm skill checks.
 */
import type { UIStateSnapshot } from '../engine/GameSimulation';
import { buildPersuasionCheck, buildTrapLogicCheck, type SkillCheckRequest } from '../systems/SkillCheckSystem';
import { PortraitAvatar } from './PortraitAvatar';

interface Props {
  snap: UIStateSnapshot;
  onClose: () => void;
  onNextLine: () => void;
  onTriggerCheck: (req: SkillCheckRequest) => void;
  onGrantBonus: (gold: number, viewers: number, msg: string) => void;
}

export function DialogueStage({ snap, onClose, onNextLine, onTriggerCheck, onGrantBonus }: Props) {
  const line = snap.dialogues[0];
  if (!line) return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        background: 'radial-gradient(ellipse at center, transparent 42%, rgba(4, 7, 13, 0.78) 100%)',
        padding: '18px 24px 20px',
        zIndex: 18,
      }}
    >
      <div
        className="bg3-dialogue-panel"
        style={{
          pointerEvents: 'auto',
          maxWidth: 760,
          width: '100%',
          margin: '0 auto',
          background: 'rgba(11, 15, 23, 0.92)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(245, 158, 11, 0.48)',
          borderRadius: 12,
          padding: '14px 18px',
          boxShadow: '0 18px 48px rgba(0, 0, 0, 0.72)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
          <PortraitAvatar id={line.portrait} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                <strong style={{ color: 'var(--accent-amber)', letterSpacing: '0.04em' }}>{line.speaker}</strong>{' '}
                <span style={{ color: 'var(--text-muted)' }}>// {line.roleTag}</span>
              </div>
              <button className="btn-ghost" style={{ padding: '3px 9px', fontSize: '0.7rem' }} onClick={onClose}>
                Return to Overhead [ESC]
              </button>
            </div>
            <p style={{ margin: '5px 0 0', fontSize: '0.94rem', lineHeight: 1.5, color: 'var(--text-primary)' }}>
              “{line.text}”
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--line-subtle)', paddingTop: 10 }}>
          <button className="bg3-choice-row" onClick={onNextLine}>
            <span className="choice-num">1.</span>
            <span>{snap.dialogues.length > 1 ? `Continue listening (${snap.dialogues.length - 1} more)` : 'Got it — back to the crawl.'}</span>
          </button>

          <button
            className="bg3-choice-row"
            onClick={() =>
              onTriggerCheck(
                buildTrapLogicCheck(snap, 'Inspect Floor Traps & Boss Fuse Timing', 13, (res) => {
                  if (res.success) {
                    onGrantBonus(res.criticalSuccess ? 55 : 25, 110000, 'Tactical insight logged! Bonus gold & viewers awarded.');
                  } else {
                    onGrantBonus(0, 25000, 'The System AI laughs at your guess — viewers still tuned in.');
                  }
                }),
              )
            }
          >
            <span className="choice-num">2.</span>
            <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>[STASIS / INT • DC 13]</span>
            <span>Show the frozen bomb &amp; probe for boss weaknesses</span>
          </button>

          <button
            className="bg3-choice-row"
            onClick={() =>
              onTriggerCheck(
                buildPersuasionCheck(snap, 'Let Princess Donut Pitch for Viewer Tips', 12, (res) => {
                  if (res.success) {
                    onGrantBonus(res.criticalSuccess ? 65 : 35, res.criticalSuccess ? 260000 : 145000, 'Princess Posse showers your account in sponsor gold!');
                  } else {
                    onGrantBonus(0, 35000, 'Donut offended a producer — mildly entertaining though.');
                  }
                }),
              )
            }
          >
            <span className="choice-num">3.</span>
            <span style={{ color: '#f472b6', fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>[PRINCESS POSSE / CHA • DC 12]</span>
            <span>Let Donut answer for extra sponsor tips</span>
          </button>
        </div>
      </div>
    </div>
  );
}
