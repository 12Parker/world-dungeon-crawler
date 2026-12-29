import { useState } from 'react';
import type { UIStateSnapshot } from '../engine/GameSimulation';
import { IRON_TANGLE_DEDUCTION_OPTIONS } from '../story/QuestsAndNPCs';

interface Props {
  snap: UIStateSnapshot;
  onClose: () => void;
  onSolveDeduction: (optionId: string) => { ok: boolean; msg: string };
}

export function TransitBoardModal({ snap, onClose, onSolveDeduction }: Props) {
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const transitClues = snap.cluesCollected.filter((c) => c.kind === 'transit');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window" style={{ maxWidth: 760 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <span className="eyebrow-mono" style={{ color: 'var(--accent-cyan)' }}>
              FLOOR 4 // PERSONAL SPACE DEDUCTION BOARD
            </span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>
              Untangling the Iron Tangle — Route &amp; Generator Intel
            </h2>
          </div>
          <button id="btn-close-transit" className="btn-ghost" onClick={onClose}>
            Close [M / ESC]
          </button>
        </div>

        <div className="panel-box" style={{ background: 'var(--bg-inset)', marginBottom: 12 }}>
          <div className="panel-header">
            <span className="panel-title">Collected Transit Clues ({transitClues.length}/3)</span>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.73rem',
                color: snap.stats.conductorHatEquipped ? 'var(--accent-emerald)' : 'var(--accent-amber)',
              }}
            >
              Conductor Hat: {snap.stats.conductorHatEquipped ? 'EQUIPPED' : 'UNEQUIPPED'}
            </span>
          </div>
          {transitClues.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Explore Station #83, the Express Transfer Car, and the Pooka Dealer room to pin glowing intel scrolls onto the board!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {transitClues.map((c) => (
                <div
                  key={c.id}
                  style={{
                    padding: '7px 10px',
                    borderRadius: 6,
                    background: 'var(--bg-surface)',
                    borderLeft: '3px solid var(--accent-cyan)',
                    fontSize: '0.78rem',
                  }}
                >
                  <strong style={{ color: 'var(--accent-amber)' }}>{c.label}:</strong>{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>{c.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel-box" style={{ background: 'var(--bg-inset)', marginBottom: 12 }}>
          <div className="panel-header">
            <span className="panel-title">Ghoul Generators Destroyed</span>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.74rem',
                color: snap.generatorsDestroyed >= snap.generatorsTotal ? 'var(--accent-emerald)' : 'var(--accent-crimson)',
                fontWeight: 700,
              }}
            >
              {snap.generatorsDestroyed} / {snap.generatorsTotal} OFFLINE
            </span>
          </div>
          <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
            {snap.generatorsDestroyed >= snap.generatorsTotal
              ? 'Both bio-reactors shattered! Festering Ghouls can no longer merge or reinforce the Station #48 Amalgam.'
              : 'Destroy Ghoul Generator A (South of Station #83) and B (South of Engine Bulkhead) to prevent the Amalgam’s reinforcement wave!'}
          </div>
        </div>

        <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
          <div className="panel-header">
            <span className="panel-title">Deduce the Express Transfer Path to Abyss Stop #436</span>
            {snap.deductionSolved && (
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--accent-emerald)', fontWeight: 700 }}>
                ✓ SOLVED
              </span>
            )}
          </div>

          {feedback && (
            <div
              style={{
                marginBottom: 10,
                padding: '7px 10px',
                borderRadius: 6,
                fontSize: '0.76rem',
                fontFamily: 'var(--font-mono)',
                background: feedback.ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
                border: `1px solid ${feedback.ok ? 'var(--accent-emerald)' : 'var(--accent-crimson)'}`,
                color: feedback.ok ? '#a7f3d0' : '#fca5a5',
              }}
            >
              {feedback.msg}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {IRON_TANGLE_DEDUCTION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                className="choice-card"
                disabled={snap.deductionSolved && !opt.isCorrect}
                onClick={() => setFeedback(onSolveDeduction(opt.id))}
              >
                <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{opt.label}</div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: 2 }}>{opt.routeSummary}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
