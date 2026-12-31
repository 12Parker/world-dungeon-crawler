/**
 * SkillCheckSystem — computes DCs and live modifier chips for high-stakes Syndicate d20 checks
 * during dialogue, Odette/Zev censor bypasses, Iron Tangle deduction overrides, and Safe Room haggling.
 * Never interrupts real-time Tactical Reflex combat!
 */
import type { UIStateSnapshot } from '../engine/GameSimulation';

export interface ModifierChip {
  label: string;
  value: number;
  color: string;
}

export interface SkillCheckRequest {
  id: string;
  title: string;
  abilityLabel: string;
  dc: number;
  modifiers: ModifierChip[];
  onResolve: (result: SkillCheckResult) => void;
}

export interface SkillCheckResult {
  naturalRoll: number;
  total: number;
  dc: number;
  success: boolean;
  criticalSuccess: boolean;
  criticalFail: boolean;
}

export function abilityMod(statValue: number): number {
  return Math.floor((statValue - 10) / 2);
}

export function buildPersuasionCheck(
  snap: UIStateSnapshot,
  title: string,
  dc: number,
  onResolve: (result: SkillCheckResult) => void,
): SkillCheckRequest {
  const crowdSkill = snap.skills.find((s) => s.id === 'crowd_work')?.level ?? 1;
  const mods: ModifierChip[] = [
    { label: 'CHA', value: abilityMod(snap.stats.cha), color: '#38bdf8' },
    { label: 'Crowd Work', value: Math.floor(crowdSkill / 3) + 1, color: '#facc15' },
  ];
  if (snap.aiDirector.scores.royalStarPower >= 35) {
    mods.push({ label: 'Princess Posse', value: 2, color: '#f472b6' });
  }
  if (!snap.stats.bootsEquipped && snap.aiDirector.scores.footFetishFavor >= 30) {
    mods.push({ label: 'Barefoot Favor', value: 2, color: '#f59e0b' });
  }
  return { id: `chk-${Date.now()}`, title, abilityLabel: 'CHARISMA (PERSUASION)', dc, modifiers: mods, onResolve };
}

export function buildTrapLogicCheck(
  snap: UIStateSnapshot,
  title: string,
  dc: number,
  onResolve: (result: SkillCheckResult) => void,
): SkillCheckRequest {
  const trapSkill = snap.skills.find((s) => s.id === 'trap_disarming')?.level ?? 1;
  const mods: ModifierChip[] = [
    { label: 'INT', value: abilityMod(snap.stats.int), color: '#38bdf8' },
    { label: 'Trap Disarm', value: Math.floor(trapSkill / 2) + 1, color: '#22d3ee' },
  ];
  if (snap.aiDirector.scores.anarchistAffinity >= 30) {
    mods.push({ label: 'Anarchist Instinct', value: 2, color: '#f97316' });
  }
  return { id: `chk-${Date.now()}`, title, abilityLabel: 'INTELLIGENCE (DISARM)', dc, modifiers: mods, onResolve };
}

export function buildHaggleCheck(
  snap: UIStateSnapshot,
  onResolve: (result: SkillCheckResult) => void,
): SkillCheckRequest {
  return buildPersuasionCheck(snap, 'Haggle with Safe Room Merchant (25% Discount)', 12, onResolve);
}

export function buildBarNpcCheck(
  snap: UIStateSnapshot,
  npcId: string,
  npcName: string,
  ability: 'CHA' | 'INT' | 'DEX',
  dc: number,
  title: string,
  onResolve: (result: SkillCheckResult) => void,
): SkillCheckRequest {
  const rapport = snap.campaign.npcRapport[npcId] ?? 0;
  const mods: ModifierChip[] = [];
  let abilityLabel = 'CHARISMA (PERSUASION)';

  if (ability === 'CHA') {
    const crowdSkill = snap.skills.find((s) => s.id === 'crowd_work')?.level ?? 1;
    mods.push(
      { label: 'CHA', value: abilityMod(snap.stats.cha), color: '#38bdf8' },
      { label: 'Crowd Work', value: Math.floor(crowdSkill / 3) + 1, color: '#facc15' },
    );
    if (snap.aiDirector.scores.royalStarPower >= 35) {
      mods.push({ label: 'Princess Posse', value: 2, color: '#f472b6' });
    }
  } else if (ability === 'INT') {
    const trapSkill = snap.skills.find((s) => s.id === 'trap_disarming')?.level ?? 1;
    abilityLabel = 'INTELLIGENCE (INVESTIGATION)';
    mods.push(
      { label: 'INT', value: abilityMod(snap.stats.int), color: '#38bdf8' },
      { label: 'Trap Disarm', value: Math.floor(trapSkill / 2) + 1, color: '#22d3ee' },
    );
  } else {
    const trapSkill = snap.skills.find((s) => s.id === 'trap_disarming')?.level ?? 1;
    abilityLabel = 'DEXTERITY (SLEIGHT OF HAND)';
    mods.push(
      { label: 'DEX', value: abilityMod(snap.stats.dex), color: '#38bdf8' },
      { label: 'Quick Hands', value: Math.floor(trapSkill / 3) + 1, color: '#34d399' },
    );
  }

  if (rapport !== 0) {
    mods.push({
      label: `Rapport (${npcName.split(' ')[0]})`,
      value: rapport,
      color: rapport > 0 ? '#34d399' : '#f87171',
    });
  }

  return {
    id: `bar-chk-${Date.now()}`,
    title,
    abilityLabel,
    dc,
    modifiers: mods,
    onResolve,
  };
}

