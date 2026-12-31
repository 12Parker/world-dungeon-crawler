import { useState } from 'react';
import type { UIStateSnapshot } from '../engine/GameSimulation';
import {
  CASING_PARTS,
  MODIFIER_PARTS,
  PAYLOAD_PARTS,
  previewExperiment,
  SIGNATURE_CRAFTS,
  TRIGGER_PARTS,
  type CasingId,
  type ExperimentOutcome,
  type ExperimentSelection,
  type ModifierId,
  type PayloadId,
  type TriggerId,
} from '../systems/ExperimentalCrafting';
import { EMPTY_FLASK_ID, GOBLIN_POWDER_ID } from '../systems/InventorySystem';

interface Props {
  snap: UIStateSnapshot;
  onExperiment: (sel: ExperimentSelection) => ExperimentOutcome;
}

const VOL_COLOR: Record<'LOW' | 'MOD' | 'HIGH' | 'CHAOS', string> = {
  LOW: 'var(--accent-emerald)',
  MOD: 'var(--accent-cyan)',
  HIGH: 'var(--accent-amber)',
  CHAOS: 'var(--accent-crimson)',
};

export function CraftingWorkbench({ snap, onExperiment }: Props) {
  const [casing, setCasing] = useState<CasingId>('cinderblock_shard');
  const [payload, setPayload] = useState<PayloadId>('goblin_powder');
  const [trigger, setTrigger] = useState<TriggerId>('tape_strip');
  const [modifier, setModifier] = useState<ModifierId>('none');
  const [result, setResult] = useState<ExperimentOutcome | null>(null);
  const [showCodex, setShowCodex] = useState(false);

  const flaskCount = snap.inventory.find((i) => i.id === EMPTY_FLASK_ID)?.count ?? 0;
  const powderCount = snap.inventory.find((i) => i.id === GOBLIN_POWDER_ID)?.count ?? 0;
  const junkCount = snap.inventory.filter((i) => i.category === 'junk').reduce((s, i) => s + i.count, 0);

  const sel: ExperimentSelection = { casing, payload, trigger, modifier };
  const preview = previewExperiment(sel, {
    floor: snap.floor,
    liquidPatchApplied: snap.stats.liquidPatchApplied,
    cookbookUnlocked: snap.stats.cookbookUnlocked,
    flasks: flaskCount,
    powder: powderCount,
    junk: junkCount,
    gold: snap.stats.gold,
    discoveredRecipes: snap.campaign.discoveredRecipes,
    failedCombos: snap.campaign.failedCombos,
  });

  const handleCombine = () => {
    setResult(onExperiment(sel));
  };

  return (
    <div
      className="panel-box"
      style={{
        background: 'var(--bg-inset)',
        borderColor: 'rgba(217, 164, 65, 0.45)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div className="panel-header" style={{ marginBottom: 0 }}>
        <span className="panel-title" style={{ color: 'var(--accent-amber)' }}>
          Experimental Tinkering &amp; Alchemy Workbench
        </span>
        <button
          className="btn-ghost"
          style={{ padding: '3px 9px', fontSize: '0.68rem' }}
          onClick={() => setShowCodex((v) => !v)}
        >
          Codex ({snap.campaign.discoveredRecipes.length}/{SIGNATURE_CRAFTS.length}) {showCodex ? '▲' : '▼'}
        </button>
      </div>

      {/* 3 Core Slot Selectors */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
          1. VESSEL / CASING
          <select
            id="wb-select-casing"
            className="chat-input"
            value={casing}
            onChange={(e) => setCasing(e.target.value as CasingId)}
          >
            {CASING_PARTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.tag})
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
          2. ACTIVE PAYLOAD
          <select
            id="wb-select-payload"
            className="chat-input"
            value={payload}
            onChange={(e) => setPayload(e.target.value as PayloadId)}
          >
            {PAYLOAD_PARTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.tag})
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
          3. TRIGGER / BINDER
          <select
            id="wb-select-trigger"
            className="chat-input"
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as TriggerId)}
          >
            {TRIGGER_PARTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.tag})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Optional Modifier Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <span style={{ fontSize: '0.67rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginRight: 2 }}>
          MOD:
        </span>
        {MODIFIER_PARTS.map((m) => {
          const locked = Boolean(m.requiresCookbook && !snap.stats.cookbookUnlocked);
          return (
            <button
              key={m.id}
              type="button"
              className={modifier === m.id ? 'btn-primary' : 'btn-ghost'}
              disabled={locked}
              style={{ padding: '3px 8px', fontSize: '0.68rem' }}
              onClick={() => setModifier(m.id)}
              title={locked ? 'Requires Anarchist’s Cookbook [C]' : m.tag}
            >
              {m.name}
            </button>
          );
        })}
      </div>

      {/* Live Preview Telemetry Strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          padding: '8px 10px',
          borderRadius: 7,
          background: 'var(--bg-surface)',
          border: `1px solid ${preview.patchWarning ? 'var(--accent-crimson)' : 'var(--line-subtle)'}`,
          fontSize: '0.73rem',
          fontFamily: 'var(--font-mono)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <span>
            VOLATILITY: <strong style={{ color: VOL_COLOR[preview.volatility] }}>{preview.volatility}</strong>
          </span>
          <span style={{ color: 'var(--text-secondary)' }}>{preview.categoryHint}</span>
          <span style={{ color: 'var(--accent-amber)' }}>Cost: {preview.costSummary}</span>
          {preview.knownRecipe && (
            <span style={{ color: 'var(--accent-emerald)' }}>✓ Known: {preview.knownRecipe.name}</span>
          )}
          {!preview.knownRecipe && preview.previouslyFizzled && (
            <span style={{ color: '#fca5a5' }}>✖ Fizzled Before</span>
          )}
        </div>

        <button
          id="btn-test-combine"
          className="btn-primary"
          disabled={!preview.canAfford}
          style={{ padding: '6px 14px', fontSize: '0.78rem' }}
          onClick={handleCombine}
        >
          {preview.canAfford ? 'Test Combine' : preview.missingReason}
        </button>
      </div>

      {preview.patchWarning && (
        <div
          style={{
            padding: '6px 10px',
            borderRadius: 6,
            background: 'rgba(239,68,68,0.14)',
            border: '1px solid var(--accent-crimson)',
            color: '#fca5a5',
            fontSize: '0.72rem',
            fontFamily: 'var(--font-mono)',
          }}
        >
          ⚠ BORANT PATCH v4.12 ALERT: Bottling liquid in glass without a Compliance Valve counts as a Bootleg Variant (+20% blast, +12 Showrunner heat)!
        </div>
      )}

      {result && (
        <div
          id="wb-outcome-banner"
          style={{
            padding: '8px 11px',
            borderRadius: 7,
            background:
              result.outcome === 'signature'
                ? 'rgba(16,185,129,0.16)'
                : result.outcome === 'prototype'
                ? 'rgba(34,211,238,0.14)'
                : 'rgba(245,158,11,0.14)',
            border: `1px solid ${
              result.outcome === 'signature'
                ? 'var(--accent-emerald)'
                : result.outcome === 'prototype'
                ? 'var(--accent-cyan)'
                : 'var(--accent-amber)'
            }`,
            fontSize: '0.78rem',
          }}
        >
          <strong
            style={{
              color:
                result.outcome === 'signature'
                  ? '#a7f3d0'
                  : result.outcome === 'prototype'
                  ? '#a5f3fc'
                  : '#fde68a',
            }}
          >
            {result.title}
          </strong>
          {result.viewerBonus > 0 && (
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--accent-cyan)', marginLeft: 8 }}>
              +{result.viewerBonus.toLocaleString()} Viewers
            </span>
          )}
          <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{result.msg}</div>
        </div>
      )}

      {showCodex && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: 6,
            maxHeight: 190,
            overflowY: 'auto',
            paddingTop: 4,
          }}
        >
          {SIGNATURE_CRAFTS.map((r) => {
            const known = snap.campaign.discoveredRecipes.includes(r.id);
            return (
              <div
                key={r.id}
                style={{
                  padding: '6px 8px',
                  borderRadius: 6,
                  background: 'var(--bg-surface)',
                  border: `1px solid ${known ? 'var(--accent-emerald)' : 'var(--line-subtle)'}`,
                  fontSize: '0.71rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                  <strong style={{ color: known ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {known ? r.name : `F${r.floor} Secret Schematic`}
                  </strong>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.64rem', color: VOL_COLOR[r.volatility] }}>
                    F{r.floor}
                  </span>
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.66rem' }}>
                  {known ? `${r.casing} + ${r.payload} + ${r.trigger}` : `Hint: ${r.category.replace('_', ' ')}`}
                </div>
                {known && (
                  <button
                    className="btn-ghost"
                    style={{ padding: '2px 7px', fontSize: '0.64rem', alignSelf: 'flex-start' }}
                    onClick={() => {
                      setCasing(r.casing);
                      setPayload(r.payload);
                      setTrigger(r.trigger);
                      setModifier(r.preferredModifier ?? 'none');
                    }}
                  >
                    Load Slots
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
