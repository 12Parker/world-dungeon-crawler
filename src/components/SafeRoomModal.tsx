import { useState } from 'react';
import type { UIStateSnapshot } from '../engine/GameSimulation';
import {
  ALCHEMY_RECIPES,
  BOPCA_MEALS,
  EMPTY_FLASK_ID,
  GOBLIN_POWDER_ID,
  isShopItemUnlocked,
  SAPPER_RECIPES,
  SHOP_ITEMS,
} from '../systems/CraftingAndMerchants';
import type { GearItem, LootBox } from '../types/game';
import type { ExperimentOutcome, ExperimentSelection } from '../systems/ExperimentalCrafting';
import type { SkillCheckRequest } from '../systems/SkillCheckSystem';
import type { CampaignClue } from '../types/story';
import { CraftingWorkbench } from './CraftingWorkbench';
import { BarSeatHotspots, DungeonBarDrawer } from './DungeonBarScene';

interface Props {
  snap: UIStateSnapshot;
  initialTab?: 'sanctuary' | 'diner' | 'crafting';
  onClose: () => void;
  onOpenBox: (id: string) => GearItem | null;
  onUseRestroom: () => void;
  onToggleEquip: (item: GearItem) => void;
  onAllocateStat: (stat: 'str' | 'dex' | 'con' | 'int' | 'cha') => void;
  onUpgradeSpace: () => void;
  onToggleConductorHat: () => void;
  onBuyMeal: (mealId: string) => { ok: boolean; msg: string };
  onBuyShopItem: (itemId: string) => { ok: boolean; msg: string };
  onCraftAlchemy: (recipeId: string) => { ok: boolean; msg: string };
  onCraftSapper: (recipeId: string) => { ok: boolean; msg: string };
  onExperiment?: (sel: ExperimentSelection) => ExperimentOutcome;
  onUnlockClue?: (clue: CampaignClue) => { added: boolean; msg: string };
  onNpcRapportChange?: (npcId: string, delta: number) => void;
  onTriggerSkillCheck?: (req: SkillCheckRequest) => void;
  onHaggle?: () => void;
  haggleActive?: boolean;
}

export function SafeRoomModal({
  snap,
  initialTab = 'sanctuary',
  onClose,
  onOpenBox,
  onUseRestroom,
  onToggleEquip,
  onAllocateStat,
  onUpgradeSpace,
  onToggleConductorHat,
  onBuyMeal,
  onBuyShopItem,
  onCraftAlchemy,
  onCraftSapper,
  onExperiment,
  onUnlockClue,
  onNpcRapportChange,
  onTriggerSkillCheck,
  onHaggle,
  haggleActive,
}: Props) {
  const [tab, setTab] = useState<'sanctuary' | 'diner' | 'crafting'>(initialTab);
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [lastUnboxed, setLastUnboxed] = useState<GearItem | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleOpen = (b: LootBox) => {
    const item = onOpenBox(b.id);
    if (item) setLastUnboxed(item);
  };

  const flaskCount = snap.inventory.find((i) => i.id === EMPTY_FLASK_ID)?.count ?? 0;
  const powderCount = snap.inventory.find((i) => i.id === GOBLIN_POWDER_ID)?.count ?? 0;
  const junkCount = snap.inventory.filter((i) => i.category === 'junk').reduce((sum, i) => sum + i.count, 0);

  const heroMeta =
    tab === 'diner'
      ? {
          img: '/assets/scenes/dungeon_bar.jpg',
          pill: 'BOPCA TAPROOM // CLICK AN NPC TO CHAT',
          title: 'Diner, Bar & Club Vendors',
          sub: `Floor ${snap.floor} Hangout`,
        }
      : tab === 'crafting'
      ? {
          img: '/assets/scenes/crafting_bench.jpg',
          pill: 'WORKBENCH // ALCHEMY & SAPPER TABLE',
          title: 'Carl’s Sapper & Mordecai’s Alchemy Bench',
          sub: `${flaskCount}F • ${powderCount}P • ${junkCount}J`,
        }
      : {
          img: '/assets/scenes/safe_room.jpg',
          pill: 'SANCTUARY ZONE // BOPCA PROTECTOR HAVEN',
          title: snap.floor === 4 ? 'Personal Space Sanctuary (Station #83)' : 'Bopca Safe Room Sanctuary',
          sub: `${snap.lootBoxes.length} Unopened Boxes`,
        };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="scene-modal-window">
        <div className="scene-hero-stage">
          <img src={heroMeta.img} alt={heroMeta.title} className="scene-hero-img" />
          <div className="scene-hero-vignette" />
          {tab === 'diner' && (
            <BarSeatHotspots
              snap={snap}
              selectedNpcId={selectedNpcId}
              onSelectNpc={(id) => setSelectedNpcId(id)}
            />
          )}
          <div className="scene-hero-top">
            <span className="scene-hero-pill" style={{ color: tab === 'diner' ? 'var(--accent-cyan)' : 'var(--accent-emerald)' }}>
              {heroMeta.pill}
            </span>
            <button id="btn-close-saferoom" className="btn-ghost" style={{ background: 'rgba(9,13,22,0.85)' }} onClick={onClose}>
              Return to Dungeon [ESC]
            </button>
          </div>
          <div className="scene-hero-caption">
            <h2>{heroMeta.title}</h2>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--accent-amber)', fontWeight: 700 }}>
              {heroMeta.sub} • {snap.stats.gold}g
            </span>
          </div>
        </div>

        <div className="scene-body">
        {/* Navigation Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 4, alignItems: 'center' }}>
          <button
            className={tab === 'sanctuary' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setTab('sanctuary')}
          >
            Sanctuary &amp; Loot ({snap.lootBoxes.length})
          </button>
          <button
            className={tab === 'diner' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setTab('diner')}
          >
            Diner, Bar &amp; Vendors
          </button>
          <button
            className={tab === 'crafting' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => setTab('crafting')}
          >
            Alchemy &amp; Sapper Benches
          </button>
          <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--accent-amber)', fontWeight: 700 }}>
            GOLD: {snap.stats.gold}g
          </span>
        </div>

        {notice && (
          <div
            style={{
              marginBottom: 12,
              padding: '7px 10px',
              borderRadius: 6,
              fontSize: '0.78rem',
              fontFamily: 'var(--font-mono)',
              background: notice.ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
              border: `1px solid ${notice.ok ? 'var(--accent-emerald)' : 'var(--accent-crimson)'}`,
              color: notice.ok ? '#a7f3d0' : '#fca5a5',
            }}
          >
            {notice.msg}
          </div>
        )}

        {tab === 'sanctuary' && (
          <>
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

            {snap.stats.unspentPoints > 0 && (
              <div className="panel-box" style={{ marginBottom: 14, background: 'var(--bg-inset)' }}>
                <div className="panel-header">
                  <span className="panel-title">
                    Allocate Banked Crawler Stat Points ({snap.stats.unspentPoints} Available)
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {(['str', 'dex', 'con', 'int', 'cha'] as const).map((st) => (
                    <button key={st} id={`btn-stat-${st}`} className="btn-ghost" onClick={() => onAllocateStat(st)}>
                      {st.toUpperCase()} ({snap.stats[st]}) +1
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="panel-box" style={{ marginBottom: 14 }}>
              <div className="panel-header">
                <span className="panel-title">Safe Room Loot Box Queue ({snap.lootBoxes.length})</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  Biased toward: <strong>{snap.aiDirector.getDominantArchetype().replace('_', ' ')}</strong>
                </span>
              </div>

              {snap.lootBoxes.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                  No unopened boxes. Pull off barefoot stomps, stasis-bomb freezes, Sponsor Challenges, or boss kills!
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
          </>
        )}

        {tab === 'diner' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {onUnlockClue && onNpcRapportChange && (
              <DungeonBarDrawer
                snap={snap}
                selectedNpcId={selectedNpcId}
                onSelectNpc={(id) => setSelectedNpcId(id)}
                onUnlockClue={onUnlockClue}
                onRapportChange={onNpcRapportChange}
                onTriggerSkillCheck={onTriggerSkillCheck}
              />
            )}

            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div className="panel-header">
                <span className="panel-title">Bopca Diner — Floor-Duration Meals</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--accent-emerald)', fontFamily: 'var(--font-mono)' }}>
                  {snap.stats.activeMealBuff ? `ACTIVE: ${snap.stats.activeMealBuff.name}` : 'No Active Meal Buff'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                {BOPCA_MEALS.map((meal) => (
                  <div
                    key={meal.id}
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      background: 'var(--bg-surface)',
                      border: `1px solid ${snap.stats.activeMealBuff?.id === meal.id ? 'var(--accent-emerald)' : 'var(--line-subtle)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{meal.name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: 3 }}>{meal.description}</div>
                    </div>
                    <button
                      className="btn-primary"
                      disabled={snap.stats.gold < meal.costGold}
                      style={{ padding: '6px 10px', fontSize: '0.75rem' }}
                      onClick={() => setNotice(onBuyMeal(meal.id))}
                    >
                      Order ({meal.costGold}g)
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div className="panel-header">
                <span className="panel-title">Borant Vending &amp; Alignment Club Merchants</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {onHaggle && (
                    <button
                      className="btn-ghost"
                      disabled={haggleActive}
                      style={{ padding: '3px 9px', fontSize: '0.68rem', borderColor: haggleActive ? 'var(--accent-emerald)' : 'var(--accent-amber)', color: haggleActive ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}
                      onClick={onHaggle}
                    >
                      {haggleActive ? 'Haggle Won! (-25% Cashback ✓)' : '🎲 Haggle [CHA DC 12]'}
                    </button>
                  )}
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    Tattoo: {snap.stats.clubTattoo.toUpperCase()}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {SHOP_ITEMS.map((item) => {
                  const unlocked = isShopItemUnlocked(
                    item,
                    snap.stats.clubTattoo,
                    snap.aiDirector.scores.anarchistAffinity,
                    snap.aiDirector.scores.royalStarPower,
                  );
                  return (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 6,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--line-subtle)',
                        opacity: unlocked ? 1 : 0.65,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                          {item.name}{' '}
                          <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: item.requiresClub === 'desperado' ? 'var(--accent-crimson)' : item.requiresClub === 'vanquisher' ? 'var(--accent-cyan)' : 'var(--text-muted)' }}>
                            [{item.vendorName}]
                          </span>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {unlocked ? item.description : `LOCKED — ${item.unlockHint}`}
                        </div>
                      </div>
                      <button
                        className="btn-primary"
                        disabled={!unlocked || snap.stats.gold < item.costGold}
                        style={{ padding: '5px 12px', fontSize: '0.74rem', flexShrink: 0 }}
                        onClick={() => setNotice(onBuyShopItem(item.id))}
                      >
                        {unlocked ? `Buy (${item.costGold}g)` : 'Locked'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'crafting' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
              <span>Empty Glass Flasks: <strong style={{ color: 'var(--accent-cyan)' }}>{flaskCount}</strong></span>
              <span>Goblin Blast Powder: <strong style={{ color: 'var(--accent-amber)' }}>{powderCount}</strong></span>
              <span>Hoarded Junk: <strong style={{ color: 'var(--accent-emerald)' }}>{junkCount}</strong></span>
            </div>

            {onExperiment && <CraftingWorkbench snap={snap} onExperiment={onExperiment} />}

            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div className="panel-header">
                <span className="panel-title">Mordecai’s Alchemy Bench</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {ALCHEMY_RECIPES.map((r) => {
                  const canCraft = flaskCount >= r.flasksNeeded && junkCount >= r.junkNeeded && snap.stats.gold >= r.goldCost;
                  return (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        background: 'var(--bg-surface)',
                        borderRadius: 6,
                        border: '1px solid var(--line-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{r.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{r.description}</div>
                        <div style={{ fontSize: '0.69rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: 2 }}>
                          Cost: {r.flasksNeeded} Flask{r.junkNeeded > 0 ? ` + ${r.junkNeeded} Junk` : ''} + {r.goldCost}g
                        </div>
                      </div>
                      <button
                        className="btn-primary"
                        disabled={!canCraft}
                        style={{ padding: '5px 12px', fontSize: '0.74rem' }}
                        onClick={() => setNotice(onCraftAlchemy(r.id))}
                      >
                        Brew
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel-box" style={{ background: 'var(--bg-inset)' }}>
              <div className="panel-header">
                <span className="panel-title">Carl’s Sapper Table (Outputs Directly to Stasis Vault)</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {SAPPER_RECIPES.map((r) => {
                  const canCraft = powderCount >= r.powderNeeded && junkCount >= r.junkNeeded && snap.stats.gold >= r.goldCost;
                  return (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        background: 'var(--bg-surface)',
                        borderRadius: 6,
                        border: '1px solid var(--line-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{r.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{r.description}</div>
                        <div style={{ fontSize: '0.69rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: 2 }}>
                          Cost: {r.powderNeeded} Blast Powder + {r.junkNeeded} Junk
                        </div>
                      </div>
                      <button
                        className="btn-primary"
                        disabled={!canCraft}
                        style={{ padding: '5px 12px', fontSize: '0.74rem' }}
                        onClick={() => setNotice(onCraftSapper(r.id))}
                      >
                        Craft
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
