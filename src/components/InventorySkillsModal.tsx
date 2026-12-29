import { useEffect, useRef, useState } from 'react';
import type { UIStateSnapshot } from '../engine/GameSimulation';
import { isWebGL2Available } from '../render3d/SceneManager';
import { TurntableStage } from '../render3d/TurntableStage';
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<TurntableStage | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const webglOk = isWebGL2Available();

  const gearSlots = new Set(snap.equippedGear.map((g) => g.slot));

  useEffect(() => {
    if (tab !== 'inventory' || !webglOk || !canvasRef.current) return;
    const stage = new TurntableStage(canvasRef.current);
    stage.resize(260, 340);
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, [tab, webglOk]);

  useEffect(() => {
    stageRef.current?.syncGear({
      boots: snap.stats.bootsEquipped,
      jacket: gearSlots.has('jacket') || snap.stats.level >= 1,
      gauntlets: gearSlots.has('hands') || snap.stats.level >= 1,
      kneepads: gearSlots.has('knees'),
      conductorHat: snap.stats.conductorHatEquipped,
    });
  }, [snap.stats.bootsEquipped, snap.stats.conductorHatEquipped, snap.stats.level, snap.equippedGear.length]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const equippedSlotRow = (slotLabel: string, value: string, highlight = false) => (
    <div
      key={slotLabel}
      style={{
        padding: '6px 9px',
        borderRadius: 7,
        background: highlight ? 'rgba(245, 158, 11, 0.14)' : 'rgba(15, 23, 42, 0.72)',
        border: `1px solid ${highlight ? 'var(--accent-amber)' : 'var(--line-subtle)'}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      <span style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', color: highlight ? 'var(--accent-amber)' : 'var(--text-muted)' }}>
        {slotLabel}
      </span>
      <strong style={{ fontSize: '0.75rem', color: highlight ? '#fde68a' : 'var(--text-primary)' }}>{value}</strong>
    </div>
  );

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-window" style={{ maxWidth: 1080, border: '1px solid rgba(217, 164, 65, 0.48)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow-mono" style={{ color: 'var(--accent-amber)' }}>
              CRAWLER DOSSIER // 3D PEDESTAL &amp; STASIS VAULT
            </span>
            <h2 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>
              {tab === 'inventory'
                ? 'Carl & Donut — Equipment, Bag & Temporal Stasis'
                : `Usage-Based Skills (Lvl 1–${cap}${cap === 20 ? ' PRIMAL' : ''})`}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--accent-amber)', fontWeight: 700 }}>
              {snap.stats.gold}g
            </span>
            <button id="btn-close-bag" className="btn-ghost" onClick={onClose}>
              Close [I / ESC]
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button className={tab === 'inventory' ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab('inventory')}>
            Equipment &amp; Spatial Vault ({snap.stasisVault.length})
          </button>
          <button className={tab === 'skills' ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab('skills')}>
            Skills (Lvl 1–{cap})
          </button>
        </div>

        {tab === 'inventory' ? (
          <div className="bg3-sheet-grid">
            {/* LEFT: Ornate Equipment Slots + 5-Stat DCC Readout */}
            <div className="panel-box" style={{ background: 'var(--bg-inset)', display: 'flex', flexDirection: 'column', gap: 7 }}>
              <span className="panel-title">Equipped Sockets</span>
              {equippedSlotRow('TORSO', snap.equippedGear.find((g) => g.slot === 'jacket')?.name ?? 'Leather Jacket')}
              {equippedSlotRow('HANDS', snap.equippedGear.find((g) => g.slot === 'hands')?.name ?? 'Sapper Gauntlets')}
              {equippedSlotRow('KNEES', snap.equippedGear.find((g) => g.slot === 'knees')?.name ?? 'None Equipped')}
              {equippedSlotRow('HEAD / DONUT', snap.stats.conductorHatEquipped ? 'Souvenir Conductor Hat' : 'Tiara (Donut)')}
              {equippedSlotRow(
                snap.stats.bootsEquipped ? 'FEET (PENALTY)' : 'UNARMORED FEET ★',
                snap.stats.bootsEquipped ? 'Velcro Boots (AI Displeased)' : 'Bare Feet (+Daddy Tax Favor)',
                !snap.stats.bootsEquipped,
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, marginTop: 8 }}>
                {(['str', 'dex', 'con', 'int', 'cha'] as const).map((st) => (
                  <div
                    key={st}
                    style={{
                      textAlign: 'center',
                      padding: '5px 2px',
                      borderRadius: 6,
                      background: 'rgba(15,23,42,0.85)',
                      border: '1px solid var(--line-subtle)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{st.toUpperCase()}</div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--accent-amber)' }}>{snap.stats[st]}</div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', marginTop: 4 }}>
                {snap.stats.selectedClass ? `${snap.stats.selectedRace} • ${snap.stats.selectedClass}` : 'Classless Survivor (F3)'}
              </div>
            </div>

            {/* CENTER: Interactive 3D Pedestal Turntable (Carl & Donut!) */}
            <div
              className="panel-box"
              style={{
                background: 'radial-gradient(circle at 50% 35%, rgba(30,41,59,0.9), rgba(6,9,16,0.98))',
                border: '1px solid rgba(217, 164, 65, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 10,
              }}
            >
              {webglOk ? (
                <canvas
                  ref={canvasRef}
                  width={260}
                  height={340}
                  style={{ width: 260, height: 340, cursor: 'grab', touchAction: 'none' }}
                  onPointerDown={(e) => {
                    dragRef.current = { active: true, lastX: e.clientX };
                  }}
                  onPointerMove={(e) => {
                    if (!dragRef.current.active) return;
                    const dx = e.clientX - dragRef.current.lastX;
                    dragRef.current.lastX = e.clientX;
                    stageRef.current?.rotateBy(dx * 0.015);
                  }}
                  onPointerUp={() => {
                    dragRef.current.active = false;
                  }}
                  onPointerLeave={() => {
                    dragRef.current.active = false;
                  }}
                />
              ) : (
                <img src="/assets/carl_donut.jpg" alt="Carl and Donut" style={{ width: 220, height: 220, borderRadius: 12, objectFit: 'cover' }} />
              )}
              <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: 4 }}>
                Drag horizontally to spin 3D pedestal 360°
              </span>
            </div>

            {/* RIGHT: Spatial Grid Bag + Cyan Stasis Vault */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Search bag or stasis..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  style={{
                    flex: '1 1 160px',
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--line-subtle)',
                    color: 'var(--text-primary)',
                    padding: '6px 9px',
                    borderRadius: 6,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.75rem',
                  }}
                />
                {(['all', 'potion', 'flask', 'reagent', 'junk'] as const).map((cat) => (
                  <button
                    key={cat}
                    className={category === cat ? 'btn-primary' : 'btn-ghost'}
                    style={{ padding: '4px 8px', fontSize: '0.68rem' }}
                    onClick={() => setCategory(cat)}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              <div className="panel-box" style={{ background: 'var(--bg-inset)', maxHeight: 165, overflowY: 'auto' }}>
                <div className="panel-header" style={{ marginBottom: 6 }}>
                  <span className="panel-title">Spatial Grid ({filteredItems.length})</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 6,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--line-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 4,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, fontSize: '0.74rem' }}>
                        <strong>{item.name}</strong>
                        <span style={{ color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>x{item.count}</span>
                      </div>
                      {item.potionEffect && (
                        <button
                          className="btn-primary"
                          style={{ padding: '3px 7px', fontSize: '0.68rem', alignSelf: 'flex-start' }}
                          onClick={() => onUsePotion(item.potionEffect!)}
                        >
                          Drink
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel-box" style={{ background: 'rgba(8, 30, 44, 0.55)', borderColor: 'var(--accent-cyan)', maxHeight: 165, overflowY: 'auto' }}>
                <div className="panel-header" style={{ marginBottom: 6 }}>
                  <span className="panel-title" style={{ color: 'var(--accent-cyan)' }}>Stasis Vault ({filteredBombs.length})</span>
                  <span style={{ fontSize: '0.66rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>Slot #1 = [T]</span>
                </div>
                {filteredBombs.length === 0 ? (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>No frozen hazards stored yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {filteredBombs.map((b, idx) => (
                      <div
                        key={b.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '5px 8px',
                          borderRadius: 6,
                          background: 'rgba(9,13,22,0.85)',
                          border: `1px solid ${idx === 0 ? 'var(--accent-cyan)' : 'var(--line-subtle)'}`,
                          gap: 6,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.76rem', fontWeight: 700 }}>{b.label}</div>
                          <div style={{ fontSize: '0.66rem', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                            {b.fuseRemainingMs}ms • {b.damage} DMG • {b.temperatureC ?? 410}°C {b.capturedFromEnemy ? '• CAUGHT' : ''}
                          </div>
                        </div>
                        {idx > 0 && (
                          <button className="btn-ghost" style={{ padding: '2px 7px', fontSize: '0.66rem' }} onClick={() => onPrioritizeBomb(b.id)}>
                            Next [T]
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 10 }}>
            {snap.skills.map((sk) => {
              const pct = Math.min(100, (sk.xp / Math.max(1, sk.xpToNext)) * 100);
              return (
                <div key={sk.id} className="panel-box" style={{ background: 'var(--bg-inset)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.88rem' }}>{sk.name}</strong>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.73rem', color: sk.level >= 20 ? '#f472b6' : 'var(--accent-cyan)', fontWeight: 700 }}>
                      Lvl {sk.level} / {sk.maxCap}
                    </span>
                  </div>
                  <div className="bar-track" style={{ marginBottom: 8 }}>
                    <div className="bar-fill" style={{ width: `${pct}%`, background: sk.level >= 20 ? '#f472b6' : 'var(--accent-cyan)' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {[
                      [5, sk.milestone5],
                      [10, sk.milestone10],
                      [15, sk.milestone15],
                      [20, sk.milestone20],
                    ].map(([lvl, text]) => {
                      const unlocked = sk.level >= Number(lvl);
                      return (
                        <div
                          key={String(lvl)}
                          style={{
                            fontSize: '0.7rem',
                            fontFamily: 'var(--font-mono)',
                            padding: '3px 6px',
                            borderRadius: 4,
                            background: unlocked ? 'rgba(16,185,129,0.16)' : 'rgba(15,23,42,0.45)',
                            color: unlocked ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                          }}
                        >
                          [{unlocked ? '✓' : `L${lvl}`}] {text}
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
