export type CampaignFlagValue = boolean | number | string;

export interface CampaignClue {
  id: string;
  floor: 1 | 2 | 3 | 4;
  sourceNpc: string;
  title: string;
  summary: string;
  pinRoomId?: string;
  transitClue?: boolean;
}

export interface InterviewTranscriptEntry {
  floor: 2 | 3 | 4;
  stage: 'green_room' | 'on_air';
  speaker: string;
  text: string;
}

export interface CampaignStateSnapshot {
  flags: Record<string, CampaignFlagValue>;
  clues: CampaignClue[];
  discoveredRecipes: string[];
  failedCombos: string[];
  npcRapport: Record<string, number>;
  censorHeatTotal: number;
  interviewTranscripts: InterviewTranscriptEntry[];
  cookbookStealthIntact: boolean;
}
