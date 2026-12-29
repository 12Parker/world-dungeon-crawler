/**
 * SkillTreeSystem — usage-based LitRPG skill leveling (Levels 1–15, or up to 20 for Primals).
 *
 * Performing actions levels individual skills organically and unlocks milestone mutations
 * at Levels 5, 10, 15, and the catastrophic Level 20 Primal capstones.
 */
import type { SkillId, SkillProgress } from '../types/game';

export interface SkillGrantResult {
  leveledUp: boolean;
  newLevel: number;
  skillName: string;
  milestoneText?: string;
  hitPrimal20?: boolean;
}

export interface SkillBonuses {
  bombRadiusMult: number;
  bombDamageMult: number;
  selfBlastGuard: number;
  stasisFuseCushionMs: number;
  stompRadiusMult: number;
  stompStunSec: number;
  meleeCritMult: number;
  doubleStompWave: boolean;
  missileManaDiscount: number;
  extraMissiles: number;
  missileDmgMult: number;
  stasisGrabBonusPx: number;
  hazardCaptureMana: number;
  hazardCaptureDmgMult: number;
  hazardCaptureHeal: number;
  extraDmgReduction: number;
  katiaShieldMitigation: number;
  katiaRamDmgMult: number;
  primalJuggernaut: boolean;
  viewerAndGoldMult: number;
  challengeBonusSec: number;
  chaScaleMult: number;
}

const DEFAULT_SKILLS: Omit<SkillProgress, 'level' | 'xp' | 'xpToNext' | 'maxCap'>[] = [
  {
    id: 'explosives_handling',
    name: 'Explosives Handling',
    milestone5: '+20% Blast Radius & Damage',
    milestone10: '+40% Self-Blast Guard',
    milestone15: '+120ms Stasis Fuse Cushion',
    milestone20: 'PRIMAL: +35% Catastrophic Yield',
  },
  {
    id: 'foot_pugilism',
    name: 'Foot-to-Face Pugilism',
    milestone5: '+18% Stomp AoE Radius',
    milestone10: 'Stomps Stagger & Chill (0.8s)',
    milestone15: '+25% Barefoot Crit Multiplier',
    milestone20: 'PRIMAL: Double Shockwave Stomp',
  },
  {
    id: 'magic_missile',
    name: 'Magic Missile',
    milestone5: '-20% Donut Mana Cost',
    milestone10: '+1 Homing Missile Volley',
    milestone15: '+30% Arcane Missile Damage',
    milestone20: 'PRIMAL: +2 Extra Royal Missiles',
  },
  {
    id: 'trap_disarming',
    name: 'Trap Disarming',
    milestone5: '+45px Stasis Capture Reach',
    milestone10: 'Catching Hazards Restores +14 Mana',
    milestone15: '+25% Caught-Hazard Blast Damage',
    milestone20: 'PRIMAL: Captures Heal +18 HP',
  },
  {
    id: 'armor_mass_control',
    name: 'Armor Mass Control',
    milestone5: '+6% Base Damage Reduction',
    milestone10: 'Katia SHIELD Blocks +10% More',
    milestone15: '+35% Katia RAM Impact Damage',
    milestone20: 'PRIMAL: Juggernaut +10% Mitigation',
  },
  {
    id: 'crowd_work',
    name: 'Crowd Work',
    milestone5: '+18% Viewer & Gold Payouts',
    milestone10: '+8s Sponsor Challenge Timer',
    milestone15: '+25% CHA Scaling on Allies',
    milestone20: 'PRIMAL: +35% Ratings Multiplier',
  },
];

export class SkillTreeSystem {
  private skills = new Map<SkillId, SkillProgress>();

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.skills.clear();
    for (const def of DEFAULT_SKILLS) {
      this.skills.set(def.id, {
        ...def,
        level: 1,
        xp: 0,
        xpToNext: 45,
        maxCap: 15,
      });
    }
  }

  public syncRaceCap(selectedRace: string | null): void {
    const cap = selectedRace === 'Primal' ? 20 : 15;
    for (const s of this.skills.values()) {
      s.maxCap = cap;
    }
  }

  public grantXp(id: SkillId, amount: number, selectedRace: string | null): SkillGrantResult {
    this.syncRaceCap(selectedRace);
    const s = this.skills.get(id);
    if (!s || amount <= 0) {
      return { leveledUp: false, newLevel: s?.level ?? 1, skillName: s?.name ?? id };
    }
    if (s.level >= s.maxCap) {
      s.xp = s.xpToNext;
      return { leveledUp: false, newLevel: s.level, skillName: s.name };
    }

    s.xp += amount;
    let leveledUp = false;
    let milestoneText: string | undefined;
    let hitPrimal20 = false;

    while (s.xp >= s.xpToNext && s.level < s.maxCap) {
      s.xp -= s.xpToNext;
      s.level += 1;
      s.xpToNext = Math.round(s.xpToNext * 1.28);
      leveledUp = true;

      if (s.level === 5) milestoneText = s.milestone5;
      else if (s.level === 10) milestoneText = s.milestone10;
      else if (s.level === 15) milestoneText = s.milestone15;
      else if (s.level === 20) {
        milestoneText = s.milestone20;
        hitPrimal20 = true;
      }
    }

    if (s.level >= s.maxCap) s.xp = s.xpToNext;

    return {
      leveledUp,
      newLevel: s.level,
      skillName: s.name,
      milestoneText,
      hitPrimal20,
    };
  }

  public getLevel(id: SkillId): number {
    return this.skills.get(id)?.level ?? 1;
  }

  public getBonuses(): SkillBonuses {
    const exp = this.getLevel('explosives_handling');
    const foot = this.getLevel('foot_pugilism');
    const mm = this.getLevel('magic_missile');
    const trap = this.getLevel('trap_disarming');
    const arm = this.getLevel('armor_mass_control');
    const crw = this.getLevel('crowd_work');

    return {
      bombRadiusMult: 1 + (exp >= 5 ? 0.2 : 0) + (exp - 1) * 0.015,
      bombDamageMult: 1 + (exp >= 5 ? 0.2 : 0) + (exp >= 20 ? 0.35 : 0) + (exp - 1) * 0.025,
      selfBlastGuard: exp >= 10 ? 0.4 : 0,
      stasisFuseCushionMs: exp >= 15 ? 120 : 0,

      stompRadiusMult: 1 + (foot >= 5 ? 0.18 : 0) + (foot - 1) * 0.012,
      stompStunSec: foot >= 10 ? 0.8 : 0,
      meleeCritMult: 1 + (foot >= 15 ? 0.25 : 0) + (foot - 1) * 0.02,
      doubleStompWave: foot >= 20,

      missileManaDiscount: mm >= 5 ? 0.2 : 0,
      extraMissiles: (mm >= 10 ? 1 : 0) + (mm >= 20 ? 2 : 0),
      missileDmgMult: 1 + (mm >= 15 ? 0.3 : 0) + (mm - 1) * 0.025,

      stasisGrabBonusPx: trap >= 5 ? 45 : 0,
      hazardCaptureMana: trap >= 10 ? 14 : 0,
      hazardCaptureDmgMult: trap >= 15 ? 1.25 : 1,
      hazardCaptureHeal: trap >= 20 ? 18 : 0,

      extraDmgReduction: (arm >= 5 ? 0.06 : 0) + (arm >= 20 ? 0.1 : 0) + (arm - 1) * 0.004,
      katiaShieldMitigation: arm >= 10 ? 0.1 : 0,
      katiaRamDmgMult: arm >= 15 ? 1.35 : 1,
      primalJuggernaut: arm >= 20,

      viewerAndGoldMult: 1 + (crw >= 5 ? 0.18 : 0) + (crw >= 20 ? 0.35 : 0) + (crw - 1) * 0.02,
      challengeBonusSec: crw >= 10 ? 8 : 0,
      chaScaleMult: crw >= 15 ? 1.25 : 1,
    };
  }

  public getSnapshot(): SkillProgress[] {
    return Array.from(this.skills.values()).map((s) => ({ ...s }));
  }
}
