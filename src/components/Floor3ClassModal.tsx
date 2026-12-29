import { useState } from 'react';
import { FLOOR3_CLASSES, FLOOR3_RACES } from '../story/StorylineData';
import type { ClubTattoo, PlaystyleScores } from '../types/game';

interface Props {
  scores: PlaystyleScores;
  onConfirm: (raceName: string, className: string, tattoo: ClubTattoo) => void;
}

export function Floor3ClassModal({ scores, onConfirm }: Props) {
  // Rank races and classes dynamically by the player's actual Floor 1-2 telemetry!
  const rankedRaces = [...FLOOR3_RACES].sort((a, b) => scores[b.affinityKey] - scores[a.affinityKey]);
  const rankedClasses = [...FLOOR3_CLASSES].sort((a, b) => scores[b.affinityKey] - scores[a.affinityKey]);

  const [selectedRace, setSelectedRace] = useState(rankedRaces[0].id);
  const [tattoo, setTattoo] = useState<ClubTattoo>('desperado');
  const [selectedClass, setSelectedClass] = useState(rankedClasses[0].id);

  const activeRace = FLOOR3_RACES.find((r) => r.id === selectedRace) ?? rankedRaces[0];
  const activeClass = FLOOR3_CLASSES.find((c) => c.id === selectedClass) ?? rankedClasses[0];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window" style={{ maxWidth: 860 }}>
        <img
          src="/assets/archetypes.jpg"
          alt="Floor 3 Playable Crawler Archetypes"
          style={{ width: '100%', height: 165, objectFit: 'cover', borderRadius: 8, marginBottom: 14 }}
        />

        <span className="eyebrow-mono">FLOOR 3 TUTORIAL GUILD // CELLULAR TRANSFIGURATION BED</span>
        <h2 style={{ margin: '4px 0 6px', fontSize: '1.3rem' }}>
          Mordecai’s Race, Class &amp; Club Pass Selection
        </h2>
        <p style={{ margin: '0 0 14px', fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
          The System AI analyzed how you played Floors 1–2 and ranked recommendations matching your highest behavioral
          affinities below. Note: Holding an outlaw <strong>Desperado Club Pass</strong> permanently locks out Holy
          Paladin classes!
        </p>

        {/* Step 1: Club Tattoo */}
        <div style={{ marginBottom: 14 }}>
          <div className="panel-title" style={{ marginBottom: 6 }}>1. Select Dungeon Alignment Tattoo</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(
              [
                ['desperado', 'Desperado Club Pass (Outlaw Bar Access • Locks Paladin)'],
                ['vanquisher', 'Club Vanquisher Pass (Lawful Guild • Unlocks Paladin)'],
                ['goblin', 'Goblin Pass Tattoo (Goblin Neutrality • +20% Fae Vulnerability)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                className="btn-ghost"
                style={{
                  borderColor: tattoo === val ? 'var(--accent-amber)' : undefined,
                  background: tattoo === val ? 'var(--accent-amber-soft)' : undefined,
                }}
                onClick={() => {
                  setTattoo(val);
                  if (val === 'desperado' && selectedClass === 'holy_vanquisher') {
                    setSelectedClass('compensated_anarchist');
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Step 2: Race */}
        <div style={{ marginBottom: 14 }}>
          <div className="panel-title" style={{ marginBottom: 6 }}>2. Choose Cellular Race (AI-Ranked by Your Playstyle)</div>
          <div className="option-grid">
            {rankedRaces.map((r, idx) => (
              <button
                key={r.id}
                className={`choice-card ${selectedRace === r.id ? 'selected' : ''}`}
                onClick={() => setSelectedRace(r.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', fontFamily: 'var(--font-mono)' }}>
                  <span style={{ color: idx === 0 ? 'var(--accent-amber)' : 'var(--text-muted)' }}>
                    {idx === 0 ? '★ AI TOP PICK' : `MATCH ${scores[r.affinityKey]}%`}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', margin: '3px 0' }}>{r.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--accent-emerald)', marginBottom: 3 }}>{r.perk}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{r.drawback}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Step 3: Class */}
        <div style={{ marginBottom: 18 }}>
          <div className="panel-title" style={{ marginBottom: 6 }}>3. Choose Floor 3 Class</div>
          <div className="option-grid">
            {rankedClasses.map((c, idx) => {
              const locked = c.requiresTattooNot === tattoo;
              return (
                <button
                  key={c.id}
                  disabled={locked}
                  className={`choice-card ${selectedClass === c.id ? 'selected' : ''}`}
                  style={{ opacity: locked ? 0.42 : 1 }}
                  onClick={() => setSelectedClass(c.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', fontFamily: 'var(--font-mono)' }}>
                    <span style={{ color: idx === 0 ? 'var(--accent-amber)' : 'var(--accent-cyan)' }}>
                      {locked ? '✖ LOCKED BY DESPERADO' : idx === 0 ? '★ AI TOP PICK' : c.earthExclusive ? 'EARTH EXCLUSIVE' : 'AVAILABLE'}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', margin: '3px 0' }}>{c.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent-emerald)', marginBottom: 3 }}>{c.perk}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{c.drawback}</div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          id="btn-confirm-transfiguration"
          className="btn-primary"
          style={{ width: '100%' }}
          onClick={() => onConfirm(activeRace.name, activeClass.name, tattoo)}
        >
          Begin Cellular Transfiguration: {activeRace.name} — {activeClass.name}
        </button>
      </div>
    </div>
  );
}
