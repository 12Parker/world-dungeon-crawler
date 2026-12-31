/**
 * CampaignStateStore — centralized reactive store for Floors 1–4 narrative flags,
 * clue journal & minimap pins, discovered crafting recipes, NPC rapport,
 * Borant censor heat, and Odette/Zev interview transcripts.
 * Strictly Floors 1–4 / Books 1–3 only.
 */
import type {
  CampaignClue,
  CampaignFlagValue,
  CampaignStateSnapshot,
  InterviewTranscriptEntry,
} from '../types/story';

const MAX_INTERVIEW_ENTRIES = 40;

export class CampaignStateStore {
  private flags = new Map<string, CampaignFlagValue>();
  private clues = new Map<string, CampaignClue>();
  private discoveredRecipes = new Set<string>();
  private failedCombos = new Set<string>();
  private npcRapport = new Map<string, number>();
  private censorHeatTotal = 0;
  private interviewTranscripts: InterviewTranscriptEntry[] = [];
  private cookbookStealthIntact = true;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.flags.clear();
    this.clues.clear();
    this.discoveredRecipes.clear();
    this.failedCombos.clear();
    this.npcRapport.clear();
    this.censorHeatTotal = 0;
    this.interviewTranscripts = [];
    this.cookbookStealthIntact = true;

    this.flags.set('f1_footwear_stance', 'barefoot');
    this.flags.set('f3_circus_sabotage_tier', 0);
  }

  public setFlag(key: string, value: CampaignFlagValue): void {
    this.flags.set(key, value);
    if (key === 'f3_cookbook_stealth_intact' && value === false) {
      this.cookbookStealthIntact = false;
    }
  }

  public getFlag(key: string): CampaignFlagValue | undefined {
    return this.flags.get(key);
  }

  public addClue(clue: CampaignClue): boolean {
    if (this.clues.has(clue.id)) return false;
    this.clues.set(clue.id, { ...clue });
    return true;
  }

  public hasClue(id: string): boolean {
    return this.clues.has(id);
  }

  public getPinnedRoomClues(): Map<string, CampaignClue> {
    const out = new Map<string, CampaignClue>();
    for (const clue of this.clues.values()) {
      if (clue.pinRoomId) {
        out.set(clue.pinRoomId, clue);
      }
    }
    return out;
  }

  public recordRecipe(recipeId: string): boolean {
    if (this.discoveredRecipes.has(recipeId)) return false;
    this.discoveredRecipes.add(recipeId);
    return true;
  }

  public recordFailedCombo(comboKey: string): void {
    this.failedCombos.add(comboKey);
  }

  public hasFailedCombo(comboKey: string): boolean {
    return this.failedCombos.has(comboKey);
  }

  public adjustRapport(npcId: string, delta: number): number {
    const next = Math.max(-2, Math.min(3, (this.npcRapport.get(npcId) ?? 0) + delta));
    this.npcRapport.set(npcId, next);
    return next;
  }

  public getRapport(npcId: string): number {
    return this.npcRapport.get(npcId) ?? 0;
  }

  public addCensorHeat(delta: number): number {
    this.censorHeatTotal = Math.max(0, this.censorHeatTotal + Math.round(delta));
    return this.censorHeatTotal;
  }

  public appendInterviewTurn(entry: InterviewTranscriptEntry): void {
    this.interviewTranscripts.push({ ...entry });
    if (this.interviewTranscripts.length > MAX_INTERVIEW_ENTRIES) {
      this.interviewTranscripts = this.interviewTranscripts.slice(-MAX_INTERVIEW_ENTRIES);
    }
  }

  public getSnapshot(): CampaignStateSnapshot {
    const flagsObj: Record<string, CampaignFlagValue> = {};
    for (const [k, v] of this.flags.entries()) flagsObj[k] = v;

    const rapportObj: Record<string, number> = {};
    for (const [k, v] of this.npcRapport.entries()) rapportObj[k] = v;

    return {
      flags: flagsObj,
      clues: Array.from(this.clues.values()).map((c) => ({ ...c })),
      discoveredRecipes: Array.from(this.discoveredRecipes),
      failedCombos: Array.from(this.failedCombos),
      npcRapport: rapportObj,
      censorHeatTotal: this.censorHeatTotal,
      interviewTranscripts: this.interviewTranscripts.map((t) => ({ ...t })),
      cookbookStealthIntact: this.cookbookStealthIntact,
    };
  }

  public hydrate(data?: Partial<CampaignStateSnapshot>): void {
    this.reset();
    if (!data || typeof data !== 'object') return;

    if (data.flags && typeof data.flags === 'object') {
      for (const [k, v] of Object.entries(data.flags)) {
        if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
          this.flags.set(k, v);
        }
      }
    }
    if (Array.isArray(data.clues)) {
      for (const c of data.clues) {
        if (c && typeof c.id === 'string' && typeof c.title === 'string') {
          this.clues.set(c.id, { ...c });
        }
      }
    }
    if (Array.isArray(data.discoveredRecipes)) {
      for (const r of data.discoveredRecipes) {
        if (typeof r === 'string') this.discoveredRecipes.add(r);
      }
    }
    if (Array.isArray(data.failedCombos)) {
      for (const f of data.failedCombos) {
        if (typeof f === 'string') this.failedCombos.add(f);
      }
    }
    if (data.npcRapport && typeof data.npcRapport === 'object') {
      for (const [k, v] of Object.entries(data.npcRapport)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          this.npcRapport.set(k, Math.max(-2, Math.min(3, Math.round(v))));
        }
      }
    }
    if (typeof data.censorHeatTotal === 'number' && Number.isFinite(data.censorHeatTotal)) {
      this.censorHeatTotal = Math.max(0, Math.round(data.censorHeatTotal));
    }
    if (Array.isArray(data.interviewTranscripts)) {
      this.interviewTranscripts = data.interviewTranscripts
        .slice(-MAX_INTERVIEW_ENTRIES)
        .map((t) => ({ ...t }));
    }
    if (typeof data.cookbookStealthIntact === 'boolean') {
      this.cookbookStealthIntact = data.cookbookStealthIntact;
    }
  }
}
