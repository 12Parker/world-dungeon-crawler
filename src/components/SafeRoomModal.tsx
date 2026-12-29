import { useState } from 'react';
import type { GearItem, LootBox } from '../types/game';
import type { UIStateSnapshot } from '../engine/GameSimulation';

interface Props {
  snap: UIStateSnapshot;
  onClose: () => void;
  onOpenBox: (id: string) => GearItem | null;
  onUseRestroom: () => void;
  onToggleEquip: (item: GearItem) => void;
  onAllocateStat: (stat: 'str' | 'dex' | 'con' | 'int' | 'cha') => void;
  onUpgradeSpace: () => void;
  onToggleConductorHat: () => void;
}

export function SafeRoomModal({
  snap,
  onClose,
  onOpenBox,
  onUseRestroom,
  onToggleEquip,
  onAllocateStat,
  onUpgradeSpace,
  onToggleConductorHat,
}: Props) {
  const [lastUnboxed, setLastUnboxed] = useState<GearItem | null>(null);

  const handleOpen = (b: LootBox) => {
    const item = onOpenBox(b.id);
    if (item) setLastUnboxed(item);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <span className="eyebrow-mono" style={{ color: 'var(--accent-emerald)' }}>
              SANCTUARY ZONE // BOPCA PROTECTOR DINER
            </span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>
              {snap.floor === 4 ? 'Personal Space & Crafting Den (Station #83)' : 'Safe Room, Restroom & Loot Unboxer'}
            </h2>
          </div>
          <button id="btn-close-saferoom" className="btn-ghost" onClick={onClose}>
            Return to Dungeon [ESC]
          </button>
        </div>

        {/* Restroom & Floor 4 Housing Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <button id="btn-use-restroom" className="btn-primary" onClick={onUseRestroom}>
            Use Safe Room WC &amp; Heal (Bladder: {Math.round(snap.stats.bladderPct)}% → 0%)
          </button>

          {snap.floor === 4 && (
            <>
              <button
                id="btn-upgrade-space"
                className="btn-ghost"
                disabled={snap.stats.personalSpaceLevel >= 2}
                onClick={onUpgradeSpace}
              >
                {snap.stats.personalSpaceLevel === 0
                  ? 'Redeem Housing Voucher: Rapid-Rest Bed (+35 Max HP)'
                  : snap.stats.personalSpaceLevel === 1
                  ? 'Build Mordecai Alchemy & Shaped-Charge Bench'
                  : 'Personal Space Fully Upgraded'}
              </button>

              <button id="btn-toggle-hat" className="btn-ghost" onClick={onToggleConductorHat}>
                Souvenir Conductor’s Hat: {snap.stats.conductorHatEquipped ? 'EQUIPPED (Portal Ready)' : 'UNEQUIPPED'}
              </button>
            </>
          )}
        </div>

        {/* Unallocated Stat Points */}
        {snap.stats.unspentPoints > 0 && (
          <div className="panel-box" style={{ marginBottom: 14, background: 'var(--bg-inset)' }}>
            <div className="panel-header">
              <span className="panel-title">
                Allocate Banked Crawler Stat Points ({snap.stats.unspentPoints} Available)
              </span>
              {snap.floor < 3 && (
                <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                  (Tip: In the books, points unlock full scaling on Floor 3, or spend early now!)
                </span>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(['str', 'dex', 'con', 'int', 'cha'] as const).map((st) => (
                <button
                  key={st}
                  id={`btn-stat-${st}`}
                  className="btn-ghost"
                  onClick={() => onAllocateStat(st)}
                >
                  {st.toUpperCase()} ({snap.stats[st]}) +1
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Adaptive Loot Box Queue */}
        <div className="panel-box" style={{ marginBottom: 14 }}>
          <div className="panel-header">
            <span className="panel-title">Safe Room Loot Box Queue ({snap.lootBoxes.length})</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              Biased toward: <strong>{snap.aiDirector.getDominantArchetype().replace('_', ' ')}</strong>
            </span>
          </div>

          {snap.lootBoxes.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              No unopened boxes. Pull off barefoot stomps, stasis-bomb freezes, or boss kills to earn AI-tailored drops!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {snap.lootBoxes.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'var(--bg-inset)',
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--line-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--accent-amber)' }}>
                      {b.tier} Loot Box
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Earned: {b.reason}</div>
                  </div>
                  <button className="btn-primary" style={{ padding: '7px 14px' }} onClick={() => handleOpen(b)}>
                    Unbox
                  </button>
                </div>
              ))}
            </div>
          )}

          {lastUnboxed && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                borderRadius: 8,
                background: 'var(--accent-amber-soft)',
                border: '1px solid var(--accent-amber)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>UNBOXED: {lastUnboxed.name}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--accent-emerald)', margin: '4px 0' }}>
                {lastUnboxed.statSummary}
              </div>
              <div style={{ fontSize: '0.78rem', fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                {lastUnboxed.aiLore}
              </div>
            </div>
          )}
        </div>

        {/* Equipped Gear & Optional Shoe Betrayal Toggle */}
        <div className="panel-box">
          <div className="panel-header">
            <span className="panel-title">Crawler Gear &amp; Footwear Status</span>
            <span style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: snap.stats.bootsEquipped ? 'var(--accent-crimson)' : 'var(--accent-emerald)' }}>
              {snap.stats.bootsEquipped ? 'WEARING BOOTS (AI DISPLEASED)' : 'BAREFOOT (AI FAVOR ACTIVE)'}
            </span>
          </div>
          {snap.equippedGear.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
              Heart-patterned boxer shorts, leather jacket, and bare feet. Open boxes above to gear up!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {snap.equippedGear.map((g) => (
                <div
                  key={g.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.78rem',
                    padding: '6px 10px',
                    background: 'var(--bg-inset)',
                    borderRadius: 6,
                  }}
                >
                  <div>
                    <strong>{g.name}</strong> — <span style={{ color: 'var(--text-secondary)' }}>{g.statSummary}</span>
                  </div>
                  {g.isBoots && (
                    <button className="btn-ghost" onClick={() => onToggleEquip(g)}>
                      {snap.stats.bootsEquipped ? 'Take Off Boots' : 'Put On Boots (Betray AI)'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
