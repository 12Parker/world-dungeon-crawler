/**
 * DialogueClient — typed fetch wrappers for AI-driven Odette/Zev interviews
 * and Dungeon Bar NPC conversations with resilient client-side fallbacks.
 */
import type { FloorHighlightReel, FloorNumber } from '../types/game';
import type { CampaignFlagValue } from '../types/story';

export interface DialogueTurnHistoryItem {
  role: 'user' | 'host' | 'npc';
  text: string;
}

export interface InterviewTurnRequest {
  floor: 2 | 3 | 4;
  stage: 'green_room' | 'on_air';
  beatIndex: number;
  playerMessage: string;
  highlightReel: FloorHighlightReel | null;
  campaignFlags: Record<string, CampaignFlagValue>;
  history: DialogueTurnHistoryItem[];
}

export interface InterviewTurnResponse {
  reply: string;
  speakerMood: 'amused' | 'shocked' | 'sympathetic' | 'panicked_censor' | 'on_script';
  onScriptBeatAdvance: boolean;
  suggestedReplies: string[];
  censorHeatDelta: number;
  viewerDelta: number;
  favoriteDelta: number;
  affinityShift: 'anarchist' | 'royal' | 'foot' | null;
  unlockedFlag: string | null;
  mode: 'gemini' | 'ollama' | 'offline_scripted';
}

export interface NpcAvailableClueRef {
  id: string;
  title: string;
  summary: string;
  requiresRapport?: number;
  requiresCheck?: boolean;
}

export interface NpcChatRequest {
  floor: FloorNumber;
  npcId: string;
  npcName: string;
  npcRole: string;
  playerMessage: string;
  rapport: number;
  campaignFlags: Record<string, CampaignFlagValue>;
  unlockedClueIds: string[];
  availableClues: NpcAvailableClueRef[];
  history: DialogueTurnHistoryItem[];
}

export interface NpcChatResponse {
  reply: string;
  mood: 'friendly' | 'wary' | 'amused' | 'impressed' | 'grim';
  suggestedTopics: string[];
  revealClueId: string | null;
  rapportDelta: number;
  mode: 'gemini' | 'ollama' | 'offline_scripted';
}

export async function sendInterviewTurn(req: InterviewTurnRequest): Promise<InterviewTurnResponse> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5500);
  try {
    const resp = await fetch('/api/dialogue/interview', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return (await resp.json()) as InterviewTurnResponse;
  } catch {
    const lower = req.playerMessage.toLowerCase();
    const isGreen = req.stage === 'green_room';
    const isRoyal = /donut|princess|tiara|mongo/i.test(lower);
    const isFeet = /barefoot|feet|toes|shoe|boot/i.test(lower);
    const isCipher = /seinfeld|soup|nothing|fresh prince|philadelphia|friends|clap|there for you/i.test(lower);
    return {
      reply: isGreen
        ? isCipher
          ? '“Haha, loud and clear! Coded note logged past the Borant censor drone—I slipped a bonus into your Safe Room locker!”'
          : '“Careful—the censor sweep is hot! Try hiding your message in a 90s sitcom reference before stepping onstage.”'
        : isRoyal
        ? '“Princess Donut steals the spotlight again! Back to my next producer card—what awaits you on the floor ahead?”'
        : isFeet
        ? '“The System AI just zoomed in on your ankles in 4K! Let’s keep rolling before the producers lose their minds.”'
        : '“Crowd’s eating that up in the outer systems! Now tell the viewers what you’re planning next down there.”',
      speakerMood: isGreen && isCipher ? 'amused' : isRoyal ? 'amused' : isFeet ? 'shocked' : 'on_script',
      onScriptBeatAdvance: true,
      suggestedReplies: isGreen
        ? ['“Let’s head onstage and put on a show.”', '“Tell Donut to behave near the boom mic.”', '“Watch the ratings explode downstairs.”']
        : ['“We won’t break—Earth sticks together.”', '“Donut demands more glitter sponsor boxes!”', '“If the System AI likes bare feet, fine.”'],
      censorHeatDelta: /rebel|overthrow|hack/i.test(lower) ? 20 : 0,
      viewerDelta: isRoyal ? 210000 : 135000,
      favoriteDelta: 15000,
      affinityShift: isRoyal ? 'royal' : isFeet ? 'foot' : isCipher ? 'anarchist' : null,
      unlockedFlag: isGreen && isCipher ? `zev_ep${req.floor}_cipher_ok` : null,
      mode: 'offline_scripted',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendNpcChat(req: NpcChatRequest): Promise<NpcChatResponse> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5500);
  try {
    const resp = await fetch('/api/dialogue/npc', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return (await resp.json()) as NpcChatResponse;
  } catch {
    const eligible = req.availableClues.find(
      (c) => !req.unlockedClueIds.includes(c.id) && !c.requiresCheck && req.rapport >= (c.requiresRapport ?? 0),
    );
    return {
      reply: eligible
        ? `“Keep your voice down, crawler. ${eligible.summary}”`
        : `“${req.npcName} nods over a battered mug. Buy a hot meal from the diner or press them with a skill check if you want deeper floor secrets.”`,
      mood: eligible ? 'friendly' : 'wary',
      suggestedTopics: ['Ask about the floor boss', 'Ask for secret loot or shortcuts', 'Check on recent crawler rumors'],
      revealClueId: eligible ? eligible.id : null,
      rapportDelta: 0,
      mode: 'offline_scripted',
    };
  } finally {
    clearTimeout(timer);
  }
}
