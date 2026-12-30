/**
 * CraftingAndMerchants — Bopca Diner meals, neutral Borant vending, alignment-locked
 * Desperado Club / Club Vanquisher vendors, Mordecai's Alchemy Bench, and Carl's Sapper Table.
 */
import type { ClubTattoo, GearItem, MealBuff, PotionEffect, StasisHazardKind } from '../types/game';
import { EMPTY_FLASK_ID, GOBLIN_POWDER_ID } from './InventorySystem';

export interface BopcaMealDef extends MealBuff {
  costGold: number;
}

export interface ShopItemDef {
  id: string;
  name: string;
  costGold: number;
  vendorName: string;
  description: string;
  requiresClub?: Exclude<ClubTattoo, 'none' | 'goblin'>;
  unlockHint?: string;
  rewardKind: 'flask' | 'powder' | 'potion' | 'gear' | 'stasis_bomb' | 'grail_kit';
  potionEffect?: PotionEffect;
  gearItem?: GearItem;
  stasisBomb?: {
    label: string;
    kind: StasisHazardKind;
    fuseRemainingMs: number;
    blastRadius: number;
    damage: number;
    temperatureC: number;
  };
}

export interface AlchemyRecipeDef {
  id: string;
  name: string;
  description: string;
  flasksNeeded: number;
  junkNeeded: number;
  goldCost: number;
  potionEffect: PotionEffect;
}

export interface SapperRecipeDef {
  id: string;
  name: string;
  description: string;
  powderNeeded: number;
  junkNeeded: number;
  goldCost: number;
  kind: StasisHazardKind;
  fuseRemainingMs: number;
  damage: number;
  blastRadius: number;
  temperatureC: number;
}

export const BOPCA_MEALS: BopcaMealDef[] = [
  {
    id: 'bopca_stew',
    name: 'Bopca Protector Marrow Stew',
    costGold: 35,
    description: '+2 HP/s regen & +6 DEF for the rest of the floor.',
    atkBonus: 0,
    defBonus: 6,
    spdBonus: 0,
    regenPerSec: 2,
    manaBonus: 0,
  },
  {
    id: 'goblin_chili',
    name: 'Five-Alarm Goblin Chili',
    costGold: 45,
    description: '+10 ATK & +18 move speed for the rest of the floor.',
    atkBonus: 10,
    defBonus: 0,
    spdBonus: 18,
    regenPerSec: 0,
    manaBonus: 0,
  },
  {
    id: 'royal_salmon',
    name: "Donut's Glazed Court Salmon",
    costGold: 50,
    description: '+25 Max Mana, +4 ATK & +1.5 HP/s regen for the floor.',
    atkBonus: 4,
    defBonus: 0,
    spdBonus: 0,
    regenPerSec: 1.5,
    manaBonus: 25,
  },
];

export const SHOP_ITEMS: ShopItemDef[] = [
  {
    id: 'shop_flask',
    name: 'Empty Glass Flask',
    costGold: 15,
    vendorName: 'Borant Vending Kiosk',
    description: 'Patch-compliant vessel for bottling moonshine & brewing potions.',
    rewardKind: 'flask',
  },
  {
    id: 'shop_powder',
    name: 'Goblin Blast Powder',
    costGold: 20,
    vendorName: 'Borant Vending Kiosk',
    description: 'Standard-grade explosive dust for Carl’s Sapper Table.',
    rewardKind: 'powder',
  },
  {
    id: 'shop_phase_potion',
    name: 'Emergency Phase-Step Potion',
    costGold: 35,
    vendorName: 'Borant Vending Kiosk',
    description: 'Hotkey [1]: 2.2s brief invulnerability & +38% sprint speed.',
    rewardKind: 'potion',
    potionEffect: 'phase_step',
  },
  {
    id: 'shop_desperado_c4',
    name: 'Desperado C4 Brick',
    costGold: 55,
    vendorName: 'Desperado Club Black-Market',
    description: 'Pre-frozen 0.40s demolition brick (220 dmg, 150px blast).',
    requiresClub: 'desperado',
    unlockHint: 'Desperado Tattoo or Anarchist Affinity ≥ 45%',
    rewardKind: 'stasis_bomb',
    stasisBomb: {
      label: 'Desperado C4 Brick (0.40s)',
      kind: 'shaped_charge',
      fuseRemainingMs: 400,
      blastRadius: 150,
      damage: 220,
      temperatureC: 610,
    },
  },
  {
    id: 'shop_desperado_casing',
    name: 'Desperado Shaped Casing',
    costGold: 85,
    vendorName: 'Desperado Club Black-Market',
    description: 'Black-market gauntlets: +14 ATK & +32px bomb blast radius.',
    requiresClub: 'desperado',
    unlockHint: 'Desperado Tattoo or Anarchist Affinity ≥ 45%',
    rewardKind: 'gear',
    gearItem: {
      id: 'desperado_shaped_casing',
      name: 'Desperado Shaped Casing',
      slot: 'hands',
      statSummary: '+14 ATK • +32px Bomb Blast Radius',
      aiLore: '“Smuggled past three Borant customs drones inside a stuffed llama.”',
      atkBonus: 14,
      bombRadiusBonus: 32,
    },
  },
  {
    id: 'shop_vanquisher_charm',
    name: 'Sanctified Aura Charm',
    costGold: 85,
    vendorName: 'Club Vanquisher Quartermaster',
    description: 'Holy relic trinket: +12 DEF & +10 CHA for the party.',
    requiresClub: 'vanquisher',
    unlockHint: 'Vanquisher Tattoo or Royal Star Power ≥ 50%',
    rewardKind: 'gear',
    gearItem: {
      id: 'sanctified_aura_charm',
      name: 'Sanctified Aura Charm',
      slot: 'trinket',
      statSummary: '+12 DEF • +10 CHA (Party Spotlight)',
      aiLore: '“Blessed by three temple accountants and rated PG-13 for broadcast.”',
      defBonus: 12,
      chaBonus: 10,
    },
  },
  {
    id: 'shop_grail_kit',
    name: 'Holy Grail Flask Kit',
    costGold: 45,
    vendorName: 'Club Vanquisher Quartermaster',
    description: 'Adds +2 Empty Flasks and immediately restores full HP & Mana.',
    requiresClub: 'vanquisher',
    unlockHint: 'Vanquisher Tattoo or Royal Star Power ≥ 50%',
    rewardKind: 'grail_kit',
  },
];

export const ALCHEMY_RECIPES: AlchemyRecipeDef[] = [
  {
    id: 'alc_phase_step',
    name: 'Emergency Phase-Step Potion',
    description: 'Brief invulnerability (2.2s) & +38% sprint speed. Hotkey [1].',
    flasksNeeded: 1,
    junkNeeded: 1,
    goldCost: 15,
    potionEffect: 'phase_step',
  },
  {
    id: 'alc_troll_blood',
    name: 'Troll-Blood Regen Vial',
    description: 'Restores +18 HP/sec for 8 seconds. Hotkey [2].',
    flasksNeeded: 1,
    junkNeeded: 2,
    goldCost: 20,
    potionEffect: 'troll_blood',
  },
  {
    id: 'alc_mana_surge',
    name: "Donut's Arcane Cream Elixir",
    description: 'Instant +65 Mana burst & removes chill. Hotkey [3].',
    flasksNeeded: 1,
    junkNeeded: 0,
    goldCost: 15,
    potionEffect: 'mana_surge',
  },
];

export const FIELD_BANDAGE_RECIPE = {
  id: 'field_bandage',
  name: 'Improvised Bandage Roll',
  description: 'Instant +45 HP field heal crafted from scavenged dungeon cloth & junk. Zero gold cost.',
  junkNeeded: 2,
  healAmount: 45,
};

export const SAPPER_RECIPES: SapperRecipeDef[] = [
  {
    id: 'sap_pipe_bomb',
    name: 'Scrap Pipe Bomb',
    description: '0.40s stasis fuse • 150 dmg • 135px blast • 460°C. Cheap field explosive.',
    powderNeeded: 1,
    junkNeeded: 1,
    goldCost: 0,
    kind: 'shaped_charge',
    fuseRemainingMs: 400,
    damage: 150,
    blastRadius: 135,
    temperatureC: 460,
  },
  {
    id: 'sap_shaped_charge',
    name: 'Sticky Directional Shaped Charge',
    description: '0.25s stasis fuse • 215 dmg • 145px blast • 540°C.',
    powderNeeded: 2,
    junkNeeded: 1,
    goldCost: 0,
    kind: 'shaped_charge',
    fuseRemainingMs: 250,
    damage: 215,
    blastRadius: 145,
    temperatureC: 540,
  },
  {
    id: 'sap_shrapnel_mine',
    name: 'Packrat Shrapnel Mine',
    description: '0.55s stasis fuse • 175 dmg • 165px wide blast • 380°C.',
    powderNeeded: 1,
    junkNeeded: 2,
    goldCost: 0,
    kind: 'shrapnel_mine',
    fuseRemainingMs: 550,
    damage: 175,
    blastRadius: 165,
    temperatureC: 380,
  },
  {
    id: 'sap_tripwire',
    name: 'Hobgoblin Tripwire Bundle',
    description: '0.15s hair-trigger fuse • 265 dmg • 155px blast • 720°C.',
    powderNeeded: 2,
    junkNeeded: 2,
    goldCost: 0,
    kind: 'tripwire_charge',
    fuseRemainingMs: 150,
    damage: 265,
    blastRadius: 155,
    temperatureC: 720,
  },
];

export function isShopItemUnlocked(
  item: ShopItemDef,
  clubTattoo: ClubTattoo,
  anarchistAffinity: number,
  royalStarPower: number,
): boolean {
  if (!item.requiresClub) return true;
  if (item.requiresClub === 'desperado') {
    return clubTattoo === 'desperado' || anarchistAffinity >= 45;
  }
  if (item.requiresClub === 'vanquisher') {
    return clubTattoo === 'vanquisher' || royalStarPower >= 50;
  }
  return false;
}

export { EMPTY_FLASK_ID, GOBLIN_POWDER_ID };
