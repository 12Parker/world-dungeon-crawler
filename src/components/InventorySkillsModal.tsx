import { useState } from 'react';
import type { UIStateSnapshot } from '../engine/GameSimulation';
import type { InventoryCategory, PotionEffect } from '../types/game';

interface Props {
  snap: UIStateSnapshot;
  onClose: () => void;
  onUsePotion: (effect: PotionEffect) => void;
  onPrioritizeBomb: (id: string) => void;
}

const CATEGORY_LABELS: Record<'all' | InventoryCategory, string> = {
  all: 'All',
  potion: 'Potions',
  flask: 'Flasks',
  reagent: 'Reagents',
  junk: 'Junk',
};

export function InventorySkillsModal({ snap, onClose, onUsePotion, onPrioritizeBomb }: Props) {
  const [tab, setTab] = useState<'inventory' | 'skills'>('inventory');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | InventoryCategory>('all');

  const cap = snap.stats.selectedRace === 'Primal' ? 20 : 15;
  const q = query.trim().toLowerCase();

  const filteredItems = snap.inventory.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
  });

  const filteredBombs = snap.stasisVault.filter((b) => {
    if (!q) return true;
    return b.label.toLowerCase().includes(q) || (b.kind ?? '').toLowerCase().includes(q);
  });

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window" style={{ maxWidth: 820 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <span className="eyebrow-mono" style={{ color: 'var(--accent-cyan)' }}>
              SPATIAL STASIS VAULT &amp; LITRPG PROGRESSION
            </span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>
              {tab === 'inventory'
                ? 'Spatial Inventory & Temporal Stasis Physics 2.0'
                : `Usage-Based Skills (Lvl 1–${cap}${cap === 20 ? ' PRIMAL' : ''})`}
            </h2>
          </div>
          <button id="btn-close-bag" className="btn-ghost" onClick={onClose}>
            Close [I / ESC]
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            className={tab === 'inventory' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setTab('inventory')}
          >
            Inventory &amp; Stasis ({snap.stasisVault.length} Frozen)
          </button>
          <button
            className={tab === 'skills' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setTab('skills')}
          >
            Skills (Lvl 1–{cap})
          </button>
          <div style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--accent-amber)', alignSelf: 'center' }}>
            GOLD: {snap.stats.gold}g
          </div>
        </div>

        {tab === 'inventory' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Search items, hazards, or reagents..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{
                  flex: '1 1 220px',
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--line-subtle)',
                  color: 'var(--text-primary)',
                  padding: '7px 10px',
                  borderRadius: 6,
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                }}
              />
              {(['all', 'potion', 'flask', 'reagent', 'junk'] as const).map((cat) => (
                <button
                  key={cat}
                  className={category === cat ? 'btn-primary' : 'btn-ghost'}
                  style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                  onClick={() => setCategory(cat)}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            {snap.stats.liquidPatchApplied && (
              <div
                style={{
                  fontSize: '0.76rem',
                  fontFamily: 'var(--font-mono)',
                  padding: '7px 10px',
                  borderRadius: 6,
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid var(--accent-crimson)',
                  color: '#fca5a5',
                }}
              >
                BORANT PATCH v4.12 ACTIVE: Loose flammable liquids require an Empty Glass Flask to store in Stasis!
              </div>
            )}

            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div className="panel-header">
                <span className="panel-title">Frozen Stasis Hazards ({filteredBombs.length})</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  Slot #1 fires on [T]
                </span>
              </div>
              {filteredBombs.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Vault empty. Hold [SHIFT] Reflex and press [F] near live bombs, incoming grenades, arcane orbs, or TNT barrels!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 190, overflowY: 'auto' }}>
                  {filteredBombs.map((b, idx) => (
                    <div
                      key={b.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: '7px 10px',
                        borderRadius: 6,
                        background: 'var(--bg-surface)',
                        border: `1px solid ${idx === 0 ? 'var(--accent-cyan)' : 'var(--line-subtle)'}`,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.82rem', color: b.isDoomsday ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
                            {b.label}
                          </strong>
                          {idx === 0 && (
                            <span style={{ fontSize: '0.64rem', fontFamily: 'var(--font-mono)', padding: '1px 5px', borderRadius: 4, background: 'rgba(34,211,238,0.18)', color: 'var(--accent-cyan)' }}>
                              NEXT [T]
                            </span>
                          )}
                          {b.capturedFromEnemy && (
                            <span style={{ fontSize: '0.64rem', fontFamily: 'var(--font-mono)', padding: '1px 5px', borderRadius: 4, background: 'rgba(192,132,252,0.2)', color: '#e9d5ff' }}>
                              ENEMY CAUGHT
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.71rem', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginTop: 2 }}>
                          Fuse: {b.fuseRemainingMs}ms • {b.damage} DMG • {b.blastRadius}px Blast • Temp: {b.temperatureC ?? 410}°C
                          {b.preservedVx !== undefined ? ` • Vec(${b.preservedVx},${b.preservedVy})` : ''}
                        </div>
                      </div>
                      {idx > 0 && (
                        <button
                          className="btn-ghost"
                          style={{ padding: '4px 10px', fontSize: '0.72rem', flexShrink: 0 }}
                          onClick={() => onPrioritizeBomb(b.id)}
                        >
                          Load Next [T]
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div className="panel-header">
                <span className="panel-title">Potions, Reagents, Flasks &amp; Hoarded Junk ({filteredItems.length} Stacks)</span>
              </div>
              {filteredItems.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>No matching items.</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 6,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--line-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                          <strong style={{ fontSize: '0.8rem' }}>{item.name}</strong>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--accent-amber)' }}>
                            x{item.count}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 2 }}>{item.description}</div>
                      </div>
                      {item.potionEffect && (
                        <button
                          className="btn-primary"
                          style={{ padding: '4px 10px', fontSize: '0.72rem', alignSelf: 'flex-start' }}
                          onClick={() => onUsePotion(item.potionEffect!)}
                        >
                          Drink
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 10 }}>
            {snap.skills.map((sk) => {
              const pct = Math.min(100, (sk.xp / Math.max(1, sk.xpToNext)) * 100);
              const milestones = [
                { lvl: 5, text: sk.milestone5 },
                { lvl: 10, text: sk.milestone10 },
                { lvl: 15, text: sk.milestone15 },
                { lvl: 20, text: sk.milestone20 },
              ];
              return (
                <div key={sk.id} className="panel-box" style={{ background: 'var(--bg-inset)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.88rem' }}>{sk.name}</strong>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.73rem',
                        color: sk.level >= 20 ? '#f472b6' : sk.level >= 15 ? 'var(--accent-amber)' : 'var(--accent-cyan)',
                        fontWeight: 700,
                      }}
                    >
                      Lvl {sk.level} / {sk.maxCap}
                    </span>
                  </div>
                  <div className="bar-track" style={{ marginBottom: 8 }}>
                    <div
                      className="bar-fill"
                      style={{
                        width: `${pct}%`,
                        background: sk.level >= 20 ? '#f472b6' : 'var(--accent-cyan)',
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {milestones.map((m) => {
                      const unlocked = sk.level >= m.lvl;
                      const lockedByRace = m.lvl === 20 && sk.maxCap < 20;
                      return (
                        <div
                          key={m.lvl}
                          style={{
                            fontSize: '0.7rem',
                            fontFamily: 'var(--font-mono)',
                            padding: '3px 6px',
                            borderRadius: 4,
                            background: unlocked ? 'rgba(16,185,129,0.16)' : 'rgba(15,23,42,0.45)',
                            color: unlocked ? 'var(--accent-emerald)' : lockedByRace ? 'var(--text-muted)' : 'var(--text-secondary)',
                            border: `1px solid ${unlocked ? 'rgba(16,185,129,0.4)' : 'transparent'}`,
                          }}
                        >
                          [{unlocked ? '✓' : `L${m.lvl}`}] {m.text}
                          {lockedByRace ? ' (Primal Only)' : ''}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
