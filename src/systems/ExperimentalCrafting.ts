/**
 * ExperimentalCrafting — book-faithful 3-slot + modifier tinkering & alchemy workbench
 * implementing all 20 Floor 1–4 Signature Crafts, Patch v4.12 glass-flask compliance,
 * fail-forward partial prototypes, and safe fizzles with material refunds.
 * Strictly Floors 1–4 / Books 1–3 — zero Floor 5+ spoilers.
 */
import type { FloorNumber, PotionEffect, StasisHazardKind } from '../types/game';

export type CasingId = 'empty_flask' | 'tin_can' | 'cinderblock_shard' | 'wax_capsule' | 'rail_housing';
export type PayloadId = 'goblin_powder' | 'bootleg_moonshine' | 'krakaren_gel' | 'soul_crystal_dust' | 'cryo_coolant' | 'chalk_dust';
export type TriggerId = 'cloth_rag' | 'nichrome_wire' | 'tape_strip' | 'stasis_fuse' | 'pooka_dropper' | 'magnesium_ribbon';
export type ModifierId = 'none' | 'patch_valve' | 'donut_glitter' | 'mordecai_salt' | 'cookbook_coil';

export interface WorkbenchPart<T extends string> {
  id: T;
  name: string;
  tag: string;
  flasksCost?: number;
  powderCost?: number;
  junkCost?: number;
  goldCost?: number;
  isLiquid?: boolean;
  requiresCookbook?: boolean;
}

export const CASING_PARTS: WorkbenchPart<CasingId>[] = [
  { id: 'empty_flask', name: 'Empty Glass Flask', tag: 'F1+ Liquid', flasksCost: 1 },
  { id: 'tin_can', name: 'Tin Can', tag: 'Light Shell', junkCost: 1 },
  { id: 'cinderblock_shard', name: 'Cinderblock Shard', tag: 'Heavy Shrapnel', junkCost: 1 },
  { id: 'wax_capsule', name: 'Wax Capsule', tag: 'Sealed Core', junkCost: 1 },
  { id: 'rail_housing', name: 'Subway Rail Housing', tag: 'F4 Armor', junkCost: 1 },
];

export const PAYLOAD_PARTS: WorkbenchPart<PayloadId>[] = [
  { id: 'goblin_powder', name: 'Goblin Blast Powder', tag: 'Explosive', powderCost: 1 },
  { id: 'bootleg_moonshine', name: 'Bootleg Moonshine', tag: 'Flammable Liquid', junkCost: 1, goldCost: 5, isLiquid: true },
  { id: 'krakaren_gel', name: 'Krakaren Sucker Gel', tag: 'Sticky Bio', junkCost: 1, goldCost: 10 },
  { id: 'soul_crystal_dust', name: 'Soul-Crystal Dust', tag: 'Arcane High-E', junkCost: 1, goldCost: 15 },
  { id: 'cryo_coolant', name: 'Cryo-Static Coolant', tag: 'Frost Liquid', junkCost: 1, goldCost: 15, isLiquid: true },
  { id: 'chalk_dust', name: 'Chalk Dust', tag: 'Flash / Cloud', junkCost: 1 },
];

export const TRIGGER_PARTS: WorkbenchPart<TriggerId>[] = [
  { id: 'cloth_rag', name: 'Cloth Rag', tag: 'Wick' },
  { id: 'nichrome_wire', name: 'Nichrome Wire', tag: 'Arc / Heat' },
  { id: 'tape_strip', name: 'Tape Strip', tag: 'Binder' },
  { id: 'stasis_fuse', name: 'Stasis Snap Fuse', tag: 'Timed', goldCost: 5 },
  { id: 'pooka_dropper', name: 'Pooka Vial Dropper', tag: 'Doser' },
  { id: 'magnesium_ribbon', name: 'Magnesium Ribbon', tag: 'Flash Burn' },
];

export const MODIFIER_PARTS: WorkbenchPart<ModifierId>[] = [
  { id: 'none', name: 'None', tag: 'Standard' },
  { id: 'patch_valve', name: 'Patch v4.12 Compliance Valve', tag: 'Legal Flask', goldCost: 5 },
  { id: 'donut_glitter', name: 'Donut Glitter Coating', tag: '+50k Viewers', goldCost: 5 },
  { id: 'mordecai_salt', name: 'Mordecai Stabilizer Salt', tag: 'Safer Fuse' },
  { id: 'cookbook_coil', name: 'Cookbook Double-Coil', tag: '+25% Blast', requiresCookbook: true },
];

export interface ExperimentSelection {
  casing: CasingId;
  payload: PayloadId;
  trigger: TriggerId;
  modifier: ModifierId;
}

export interface SignatureCraftDef {
  id: string;
  floor: FloorNumber;
  name: string;
  casing: CasingId;
  payload: PayloadId;
  trigger: TriggerId;
  preferredModifier?: ModifierId;
  category: 'stasis_bomb' | 'potion' | 'heal_buff';
  volatility: 'LOW' | 'MOD' | 'HIGH' | 'CHAOS';
  cookbookWorthy: boolean;
  description: string;
  stasisBomb?: {
    kind: StasisHazardKind;
    fuseRemainingMs: number;
    blastRadius: number;
    damage: number;
    temperatureC: number;
  };
  potionEffect?: PotionEffect;
  healHp?: number;
  manaBoost?: number;
  viewerBonus: number;
}

export const SIGNATURE_CRAFTS: SignatureCraftDef[] = [
  // Floor 1 — Seattle Cinderblock Borough
  {
    id: 'sig_f1_cinderblock_claymore',
    floor: 1,
    name: 'Cinderblock Claymore',
    casing: 'cinderblock_shard',
    payload: 'goblin_powder',
    trigger: 'tape_strip',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Taped masonry directional blast that turns hallway rubble into goblin shrapnel.',
    stasisBomb: { kind: 'shaped_charge', fuseRemainingMs: 360, blastRadius: 150, damage: 195, temperatureC: 510 },
    viewerBonus: 75000,
  },
  {
    id: 'sig_f1_llama_banger',
    floor: 1,
    name: 'Bad-Batch Llama Glass-Banger',
    casing: 'empty_flask',
    payload: 'goblin_powder',
    trigger: 'cloth_rag',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Crude glass-shard popper cobbled together after surviving Meth-Llama Crossroads.',
    stasisBomb: { kind: 'shrapnel_mine', fuseRemainingMs: 420, blastRadius: 145, damage: 175, temperatureC: 480 },
    viewerBonus: 65000,
  },
  {
    id: 'sig_f1_toaster_mine',
    floor: 1,
    name: "Hoarder's Arc-Toaster Taser Mine",
    casing: 'tin_can',
    payload: 'goblin_powder',
    trigger: 'nichrome_wire',
    category: 'stasis_bomb',
    volatility: 'MOD',
    cookbookWorthy: false,
    description: 'Coiled heating filament spikes arc heat across tin shrapnel on detonation.',
    stasisBomb: { kind: 'shrapnel_mine', fuseRemainingMs: 480, blastRadius: 155, damage: 185, temperatureC: 620 },
    viewerBonus: 60000,
  },
  {
    id: 'sig_f1_desperation_molotov',
    floor: 1,
    name: "Mordecai's Desperation Molotov",
    casing: 'empty_flask',
    payload: 'bootleg_moonshine',
    trigger: 'cloth_rag',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Classic flaming bottle—simple, illegal after Patch v4.12, and wildly photogenic.',
    stasisBomb: { kind: 'moonshine_barrel', fuseRemainingMs: 450, blastRadius: 165, damage: 190, temperatureC: 760 },
    viewerBonus: 70000,
  },
  {
    id: 'sig_f1_pocket_popper',
    floor: 1,
    name: 'Nichrome Hair-Trigger Pocket Popper',
    casing: 'wax_capsule',
    payload: 'goblin_powder',
    trigger: 'nichrome_wire',
    category: 'stasis_bomb',
    volatility: 'CHAOS',
    cookbookWorthy: true,
    description: 'Ultra-fast 0.18s pocket charge calibrated for Tactical Reflex stasis throws.',
    stasisBomb: { kind: 'tripwire_charge', fuseRemainingMs: 180, blastRadius: 128, damage: 225, temperatureC: 690 },
    viewerBonus: 80000,
  },

  // Floor 2 — The Rev-Up Moonshine Network
  {
    id: 'sig_f2_bootleg_napalm',
    floor: 2,
    name: 'Bootleg Napalm Molotov',
    casing: 'empty_flask',
    payload: 'bootleg_moonshine',
    trigger: 'tape_strip',
    category: 'stasis_bomb',
    volatility: 'CHAOS',
    cookbookWorthy: true,
    description: 'Thickened bootleg accelerant that clings to cultists and boils Vat Hall puddles.',
    stasisBomb: { kind: 'moonshine_barrel', fuseRemainingMs: 380, blastRadius: 175, damage: 235, temperatureC: 840 },
    viewerBonus: 95000,
  },
  {
    id: 'sig_f2_chalk_flashbang',
    floor: 2,
    name: "Juicer's Chalk-Dust Flashbang",
    casing: 'tin_can',
    payload: 'chalk_dust',
    trigger: 'magnesium_ribbon',
    category: 'stasis_bomb',
    volatility: 'MOD',
    cookbookWorthy: false,
    description: 'Blinding gym-chalk deflagration stolen straight from The Juicer’s squat rack.',
    stasisBomb: { kind: 'goblin_grenade', fuseRemainingMs: 320, blastRadius: 185, damage: 160, temperatureC: 910 },
    viewerBonus: 85000,
  },
  {
    id: 'sig_f2_turbo_tonic',
    floor: 2,
    name: 'Spiked Rev-Up Turbo-Tonic',
    casing: 'empty_flask',
    payload: 'bootleg_moonshine',
    trigger: 'pooka_dropper',
    category: 'potion',
    volatility: 'MOD',
    cookbookWorthy: false,
    description: 'Micro-dosed moonshine stimulant bottled as a Phase-Step rush potion.',
    potionEffect: 'phase_step',
    viewerBonus: 65000,
  },
  {
    id: 'sig_f2_krakaren_sticky',
    floor: 2,
    name: 'Krakaren Sucker Sticky-Mine',
    casing: 'cinderblock_shard',
    payload: 'krakaren_gel',
    trigger: 'stasis_fuse',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Bio-adhesive tentacle resin packs a heavy concussive punch against boss armor.',
    stasisBomb: { kind: 'shaped_charge', fuseRemainingMs: 340, blastRadius: 160, damage: 255, temperatureC: 580 },
    viewerBonus: 105000,
  },
  {
    id: 'sig_f2_septic_bomb',
    floor: 2,
    name: 'Sanitation-Grade Septic Bomb',
    casing: 'wax_capsule',
    payload: 'chalk_dust',
    trigger: 'tape_strip',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Violates at least three hallway hygiene bylaws for a huge crowd-pop cloud.',
    stasisBomb: { kind: 'shrapnel_mine', fuseRemainingMs: 440, blastRadius: 190, damage: 205, temperatureC: 420 },
    viewerBonus: 90000,
  },

  // Floor 3 — Overworld Ruins & Dark Circus
  {
    id: 'sig_f3_patch_molotov',
    floor: 3,
    name: 'Patch-Compliant Bottled Moonshine Molotov',
    casing: 'empty_flask',
    payload: 'bootleg_moonshine',
    trigger: 'cloth_rag',
    preferredModifier: 'patch_valve',
    category: 'stasis_bomb',
    volatility: 'MOD',
    cookbookWorthy: false,
    description: 'Fitted with Borant’s silly compliance valve—zero scan heat, clean legal burn.',
    stasisBomb: { kind: 'moonshine_barrel', fuseRemainingMs: 410, blastRadius: 155, damage: 205, temperatureC: 720 },
    viewerBonus: 110000,
  },
  {
    id: 'sig_f3_harmonic_resonator',
    floor: 3,
    name: 'Soul-Crystal Harmonic Resonator',
    casing: 'wax_capsule',
    payload: 'soul_crystal_dust',
    trigger: 'nichrome_wire',
    category: 'stasis_bomb',
    volatility: 'CHAOS',
    cookbookWorthy: true,
    description: 'Tuned crystal dust shears right through Magister and Dark Circus shielding.',
    stasisBomb: { kind: 'arcane_orb', fuseRemainingMs: 280, blastRadius: 175, damage: 285, temperatureC: 980 },
    viewerBonus: 130000,
  },
  {
    id: 'sig_f3_katia_sabot',
    floor: 3,
    name: 'Katia Mass-Shrapnel Sabot Shell',
    casing: 'cinderblock_shard',
    payload: 'soul_crystal_dust',
    trigger: 'tape_strip',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Dense armor-piercing sabot designed to follow up Katia’s [V] RAM interrupt.',
    stasisBomb: { kind: 'shaped_charge', fuseRemainingMs: 290, blastRadius: 158, damage: 300, temperatureC: 880 },
    viewerBonus: 125000,
  },
  {
    id: 'sig_f3_circus_canister',
    floor: 3,
    name: 'Circus Flash-Powder Magnesium Canister',
    casing: 'tin_can',
    payload: 'chalk_dust',
    trigger: 'magnesium_ribbon',
    preferredModifier: 'donut_glitter',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: false,
    description: 'Show-stopping glitter flare that dazzles crowds and melts stalker packs.',
    stasisBomb: { kind: 'goblin_grenade', fuseRemainingMs: 310, blastRadius: 195, damage: 225, temperatureC: 1020 },
    viewerBonus: 155000,
  },
  {
    id: 'sig_f3_wax_stasis',
    floor: 3,
    name: 'Wax-Sealed Hair-Trigger Stasis Charge',
    casing: 'wax_capsule',
    payload: 'goblin_powder',
    trigger: 'stasis_fuse',
    category: 'stasis_bomb',
    volatility: 'CHAOS',
    cookbookWorthy: true,
    description: 'Precision 0.14s stasis fuse modeled on Porthus’s 2nd-Edition Cookbook notes.',
    stasisBomb: { kind: 'tripwire_charge', fuseRemainingMs: 140, blastRadius: 155, damage: 295, temperatureC: 760 },
    viewerBonus: 140000,
  },

  // Floor 4 — The Iron Tangle
  {
    id: 'sig_f4_third_rail_mine',
    floor: 4,
    name: 'Third-Rail Arc Mine',
    casing: 'rail_housing',
    payload: 'goblin_powder',
    trigger: 'nichrome_wire',
    category: 'stasis_bomb',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Salvaged subway bracket dumps raw third-rail arc blast down train aisles.',
    stasisBomb: { kind: 'shrapnel_mine', fuseRemainingMs: 330, blastRadius: 175, damage: 310, temperatureC: 1100 },
    viewerBonus: 165000,
  },
  {
    id: 'sig_f4_abyssal_flare',
    floor: 4,
    name: 'Abyssal Flare Decoy Charge',
    casing: 'tin_can',
    payload: 'cryo_coolant',
    trigger: 'magnesium_ribbon',
    category: 'stasis_bomb',
    volatility: 'MOD',
    cookbookWorthy: false,
    description: 'Cold-burning subway beacon engineered to pull ghouls off Stop #436 tracks.',
    stasisBomb: { kind: 'goblin_grenade', fuseRemainingMs: 420, blastRadius: 195, damage: 240, temperatureC: 640 },
    viewerBonus: 145000,
  },
  {
    id: 'sig_f4_amalgam_thermite',
    floor: 4,
    name: 'Amalgam Armor-Cracker Thermite',
    casing: 'rail_housing',
    payload: 'soul_crystal_dust',
    trigger: 'magnesium_ribbon',
    category: 'stasis_bomb',
    volatility: 'CHAOS',
    cookbookWorthy: true,
    description: 'Molten steel-and-crystal lance built specifically to peel the Ghoul Amalgam.',
    stasisBomb: { kind: 'shaped_charge', fuseRemainingMs: 260, blastRadius: 165, damage: 365, temperatureC: 1420 },
    viewerBonus: 195000,
  },
  {
    id: 'sig_f4_pooka_adrenaline',
    floor: 4,
    name: 'Overclocked Pooka Adrenaline Draught',
    casing: 'empty_flask',
    payload: 'cryo_coolant',
    trigger: 'pooka_dropper',
    category: 'heal_buff',
    volatility: 'HIGH',
    cookbookWorthy: true,
    description: 'Ice-cold subway stim: instant +85 HP & +45 Mana surge (keep away from Zev).',
    healHp: 85,
    manaBoost: 45,
    viewerBonus: 150000,
  },
  {
    id: 'sig_f4_cryo_coolant_flask',
    floor: 4,
    name: 'Cryo-Static Coolant Flask',
    casing: 'empty_flask',
    payload: 'cryo_coolant',
    trigger: 'cloth_rag',
    preferredModifier: 'mordecai_salt',
    category: 'potion',
    volatility: 'LOW',
    cookbookWorthy: false,
    description: 'Stabilized frost-mana draught bottled cleanly for Elle & Donut combos.',
    potionEffect: 'mana_surge',
    viewerBonus: 120000,
  },
];

export interface ExperimentContext {
  floor: FloorNumber;
  liquidPatchApplied: boolean;
  cookbookUnlocked: boolean;
  flasks: number;
  powder: number;
  junk: number;
  gold: number;
  discoveredRecipes: string[];
  failedCombos: string[];
}

export interface ExperimentPreview {
  comboKey: string;
  volatility: 'LOW' | 'MOD' | 'HIGH' | 'CHAOS';
  categoryHint: string;
  flasksCost: number;
  powderCost: number;
  junkCost: number;
  goldCost: number;
  costSummary: string;
  canAfford: boolean;
  missingReason?: string;
  patchWarning: boolean;
  knownRecipe?: SignatureCraftDef;
  previouslyFizzled: boolean;
}

export interface ExperimentOutcome {
  ok: boolean;
  outcome: 'signature' | 'prototype' | 'fizzle';
  title: string;
  msg: string;
  comboKey: string;
  recipe?: SignatureCraftDef;
  isNewDiscovery?: boolean;
  bootlegViolation?: boolean;
  compliantPatch?: boolean;
  censorHeatDelta: number;
  viewerBonus: number;
  flasksSpent: number;
  powderSpent: number;
  junkSpent: number;
  goldSpent: number;
  stasisBomb?: {
    label: string;
    kind: StasisHazardKind;
    fuseRemainingMs: number;
    blastRadius: number;
    damage: number;
    temperatureC: number;
  };
  potionEffect?: PotionEffect;
  healHp?: number;
  manaBoost?: number;
}

export function getComboKey(sel: ExperimentSelection): string {
  return `${sel.casing}|${sel.payload}|${sel.trigger}`;
}

function getCosts(sel: ExperimentSelection) {
  const c = CASING_PARTS.find((x) => x.id === sel.casing)!;
  const p = PAYLOAD_PARTS.find((x) => x.id === sel.payload)!;
  const t = TRIGGER_PARTS.find((x) => x.id === sel.trigger)!;
  const m = MODIFIER_PARTS.find((x) => x.id === sel.modifier)!;
  return {
    casing: c,
    payload: p,
    trigger: t,
    modifier: m,
    flasksCost: (c.flasksCost ?? 0) + (p.flasksCost ?? 0),
    powderCost: (c.powderCost ?? 0) + (p.powderCost ?? 0),
    junkCost: (c.junkCost ?? 0) + (p.junkCost ?? 0),
    goldCost: (c.goldCost ?? 0) + (p.goldCost ?? 0) + (t.goldCost ?? 0) + (m.goldCost ?? 0),
  };
}

export function findExactRecipe(sel: ExperimentSelection): SignatureCraftDef | undefined {
  const candidates = SIGNATURE_CRAFTS.filter(
    (r) => r.casing === sel.casing && r.payload === sel.payload && r.trigger === sel.trigger,
  );
  if (candidates.length === 0) return undefined;
  const pref = candidates.find((r) => r.preferredModifier && r.preferredModifier === sel.modifier);
  return pref ?? candidates[0];
}

export function previewExperiment(sel: ExperimentSelection, ctx: ExperimentContext): ExperimentPreview {
  const costs = getCosts(sel);
  const comboKey = getComboKey(sel);
  const exact = findExactRecipe(sel);
  const knownRecipe = exact && ctx.discoveredRecipes.includes(exact.id) ? exact : undefined;
  const previouslyFizzled = ctx.failedCombos.includes(comboKey);

  const patchWarning =
    (ctx.floor >= 3 || ctx.liquidPatchApplied) &&
    sel.casing === 'empty_flask' &&
    Boolean(costs.payload.isLiquid) &&
    sel.modifier !== 'patch_valve';

  let missingReason: string | undefined;
  if (costs.modifier.requiresCookbook && !ctx.cookbookUnlocked) missingReason = 'Requires Anarchist’s Cookbook [C]';
  else if (ctx.flasks < costs.flasksCost) missingReason = `Need ${costs.flasksCost} Empty Flask`;
  else if (ctx.powder < costs.powderCost) missingReason = `Need ${costs.powderCost} Blast Powder`;
  else if (ctx.junk < costs.junkCost) missingReason = `Need ${costs.junkCost} Salvage/Junk`;
  else if (ctx.gold < costs.goldCost) missingReason = `Need ${costs.goldCost}g`;

  const costParts: string[] = [];
  if (costs.flasksCost) costParts.push(`${costs.flasksCost} Flask`);
  if (costs.powderCost) costParts.push(`${costs.powderCost} Powder`);
  if (costs.junkCost) costParts.push(`${costs.junkCost} Junk`);
  if (costs.goldCost) costParts.push(`${costs.goldCost}g`);

  let volatility: 'LOW' | 'MOD' | 'HIGH' | 'CHAOS' = 'MOD';
  if (exact) {
    volatility = exact.volatility;
  } else if (sel.payload === 'soul_crystal_dust' || sel.trigger === 'magnesium_ribbon') {
    volatility = 'CHAOS';
  } else if (sel.payload === 'goblin_powder' || sel.payload === 'bootleg_moonshine') {
    volatility = 'HIGH';
  } else if (sel.payload === 'cryo_coolant') {
    volatility = 'LOW';
  }
  if (sel.modifier === 'mordecai_salt' && volatility !== 'LOW') {
    volatility = volatility === 'CHAOS' ? 'HIGH' : volatility === 'HIGH' ? 'MOD' : 'LOW';
  }

  const categoryHint =
    sel.payload === 'cryo_coolant' && sel.trigger === 'pooka_dropper'
      ? 'Field Stimulant / Draught'
      : sel.trigger === 'pooka_dropper'
      ? 'Alchemy Tonic'
      : sel.payload === 'chalk_dust'
      ? 'Flash / Cloud Device'
      : 'Improvised Explosive';

  return {
    comboKey,
    volatility,
    categoryHint,
    flasksCost: costs.flasksCost,
    powderCost: costs.powderCost,
    junkCost: costs.junkCost,
    goldCost: costs.goldCost,
    costSummary: costParts.length > 0 ? costParts.join(' + ') : 'Free test',
    canAfford: !missingReason,
    missingReason,
    patchWarning,
    knownRecipe,
    previouslyFizzled,
  };
}

export function evaluateExperiment(sel: ExperimentSelection, ctx: ExperimentContext): ExperimentOutcome {
  const prev = previewExperiment(sel, ctx);
  if (!prev.canAfford) {
    return {
      ok: false,
      outcome: 'fizzle',
      title: 'Missing Components',
      msg: prev.missingReason ?? 'Cannot afford experiment.',
      comboKey: prev.comboKey,
      censorHeatDelta: 0,
      viewerBonus: 0,
      flasksSpent: 0,
      powderSpent: 0,
      junkSpent: 0,
      goldSpent: 0,
    };
  }

  const exact = findExactRecipe(sel);
  const glitterBonus = sel.modifier === 'donut_glitter' ? 50000 : 0;
  const coilMult = sel.modifier === 'cookbook_coil' && ctx.cookbookUnlocked ? 1.25 : 1;
  const saltFuseBonus = sel.modifier === 'mordecai_salt' ? 120 : 0;
  const bootlegViolation = prev.patchWarning;
  const compliantPatch =
    (ctx.floor >= 3 || ctx.liquidPatchApplied) &&
    sel.casing === 'empty_flask' &&
    Boolean(PAYLOAD_PARTS.find((x) => x.id === sel.payload)?.isLiquid) &&
    sel.modifier === 'patch_valve';
  const bootlegMult = bootlegViolation ? 1.2 : 1;

  if (exact) {
    const isNew = !ctx.discoveredRecipes.includes(exact.id);
    const out: ExperimentOutcome = {
      ok: true,
      outcome: 'signature',
      title: isNew ? `NEW DISCOVERY: ${exact.name}!` : `Crafted: ${exact.name}`,
      msg: `${exact.description}${bootlegViolation ? ' (BOOTLEG PATCH VIOLATION: +20% blast, +12 Showrunner heat!)' : compliantPatch ? ' (Patch v4.12 Compliant ✓)' : ''}`,
      comboKey: prev.comboKey,
      recipe: exact,
      isNewDiscovery: isNew,
      bootlegViolation,
      compliantPatch,
      censorHeatDelta: bootlegViolation ? 12 : 0,
      viewerBonus: (isNew ? exact.viewerBonus : Math.round(exact.viewerBonus * 0.25)) + glitterBonus,
      flasksSpent: prev.flasksCost,
      powderSpent: prev.powderCost,
      junkSpent: prev.junkCost,
      goldSpent: prev.goldCost,
    };
    if (exact.stasisBomb) {
      out.stasisBomb = {
        label: `${exact.name}${bootlegViolation ? ' [BOOTLEG]' : ''} (${((exact.stasisBomb.fuseRemainingMs + saltFuseBonus) / 1000).toFixed(2)}s)`,
        kind: exact.stasisBomb.kind,
        fuseRemainingMs: exact.stasisBomb.fuseRemainingMs + saltFuseBonus,
        blastRadius: Math.round(exact.stasisBomb.blastRadius * (sel.modifier === 'cookbook_coil' ? 1.12 : 1)),
        damage: Math.round(exact.stasisBomb.damage * coilMult * bootlegMult),
        temperatureC: exact.stasisBomb.temperatureC,
      };
    }
    if (exact.potionEffect) out.potionEffect = exact.potionEffect;
    if (exact.healHp) out.healHp = exact.healHp;
    if (exact.manaBoost) out.manaBoost = exact.manaBoost;
    return out;
  }

  // Partial 2-of-3 match -> fail-forward usable prototype with diagnostic clue
  let bestHint: { recipe: SignatureCraftDef; mismatched: 'casing' | 'payload' | 'trigger' } | null = null;
  for (const r of SIGNATURE_CRAFTS) {
    const sameC = r.casing === sel.casing;
    const sameP = r.payload === sel.payload;
    const sameT = r.trigger === sel.trigger;
    const score = Number(sameC) + Number(sameP) + Number(sameT);
    if (score === 2) {
      const mismatched = !sameC ? 'casing' : !sameP ? 'payload' : 'trigger';
      bestHint = { recipe: r, mismatched };
      break;
    }
  }

  if (bestHint) {
    const slotLabel =
      bestHint.mismatched === 'casing' ? 'Vessel/Casing' : bestHint.mismatched === 'payload' ? 'Active Payload' : 'Trigger/Binder';
    const isDrink = sel.payload === 'cryo_coolant' || sel.trigger === 'pooka_dropper';
    return {
      ok: true,
      outcome: 'prototype',
      title: isDrink ? 'Unstable Improvised Fizz-Brew' : 'Unstable Improvised Popper',
      msg: `Partial synergy! Almost cracked a signature schematic—try swapping the ${slotLabel}.`,
      comboKey: prev.comboKey,
      bootlegViolation,
      compliantPatch,
      censorHeatDelta: bootlegViolation ? 8 : 0,
      viewerBonus: 18000 + glitterBonus,
      flasksSpent: prev.flasksCost,
      powderSpent: prev.powderCost,
      junkSpent: prev.junkCost,
      goldSpent: prev.goldCost,
      ...(isDrink
        ? { healHp: 35, manaBoost: 25 }
        : {
            stasisBomb: {
              label: `Improvised Prototype (${((540 + saltFuseBonus) / 1000).toFixed(2)}s)`,
              kind: 'shaped_charge',
              fuseRemainingMs: 540 + saltFuseBonus,
              blastRadius: 125,
              damage: Math.round(135 * coilMult * bootlegMult),
              temperatureC: 440,
            },
          }),
    };
  }

  // Safe fizzle: 50% material refund (never destroys rare flasks or blast powder!)
  const snarks = [
    'POOF! Purple soot covers Carl’s eyebrows. System AI laughs and refunds your flask & powder.',
    'That hissed like a wet llama and fell apart. At least half your junk is still usable.',
    'Mordecai ducks under the desk: “Yeah, maybe don’t wire those together again.”',
  ];
  const snark = snarks[(sel.casing.length + sel.payload.length + sel.trigger.length) % snarks.length];
  return {
    ok: true,
    outcome: 'fizzle',
    title: 'Safe Fizzle — Materials Salvaged!',
    msg: `${snark} (50% refund: flasks & powder spared; only 1 salvage consumed.)`,
    comboKey: prev.comboKey,
    censorHeatDelta: 0,
    viewerBonus: 8000,
    flasksSpent: 0,
    powderSpent: 0,
    junkSpent: ctx.junk > 0 ? 1 : 0,
    goldSpent: 0,
  };
}
