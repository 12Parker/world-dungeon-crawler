export type FloorNumber = 1 | 2 | 3 | 4;

export type AIPersonalityState =
  | 'CORPORATE_BORED'
  | 'INTRIGUED_PRODUCER'
  | 'CREEPILY_OBSESSED'
  | 'GLEEFULLY_UNHINGED'
  | 'ANNOYED_DIRECTOR';

export type PlaystyleArchetypeTag =
  | 'BAREFOOT_BRAWLER'
  | 'STASIS_SABOTEUR'
  | 'ROYAL_SHOWRUNNER'
  | 'DUNGEON_HOARDER'
  | 'THRILLSEEKER';

export type KatiaMorphStance = 'SHIELD' | 'RAM' | 'ANCHOR';

export type DoorDirection = 'N' | 'S' | 'E' | 'W';

export type RoomKind = 'safe_hub' | 'combat' | 'miniboss' | 'portal' | 'boss_stairs';

export interface RoomNodeSummary {
  id: string;
  gx: number;
  gy: number;
  title: string;
  kind: RoomKind;
  visited: boolean;
  scouted: boolean;
  cleared: boolean;
  isCurrent: boolean;
  doors: Partial<Record<DoorDirection, string>>;
}

export interface PlayerTelemetry {
  totalKills: number;
  gauntletHits: number;
  stompAttempts: number;
  stompKills: number;
  barefootSeconds: number;
  bootsEquippedEver: boolean;
  bombsLit: number;
  bombKills: number;
  stasisCaptures: number;
  closestFuseCaptureMs: number;
  donutMissileCasts: number;
  donutKills: number;
  mongoPounces: number;
  mongoKills: number;
  junkItemsLooted: number;
  boxesOpened: number;
  closeCallKills: number;
  reflexDilationSeconds: number;
  passiveIdleSeconds: number;
  sanitationViolations: number;
  rageElementalsDissolved: number;
  katiaStanceSwaps?: number;
  roomsExplored?: number;
}

export interface PlaystyleScores {
  footFetishFavor: number;
  anarchistAffinity: number;
  royalStarPower: number;
  hoarderGreed: number;
  spectacleDaring: number;
  boredomRisk: number;
}

export interface AdaptiveMutation {
  id: string;
  name: string;
  sourceTrait: PlaystyleArchetypeTag;
  bonusText: string;
  drawbackText: string;
  active: boolean;
}

export interface AchievementAlert {
  id: string;
  title: string;
  aiSnark: string;
  rewardTier: LootBoxTier;
  timestamp: number;
}

export type LootBoxTier = 'Bronze' | 'Silver' | 'Gold' | 'Fan-Voted' | 'AI-Favoritism';

export interface GearItem {
  id: string;
  name: string;
  slot: 'feet' | 'hands' | 'jacket' | 'knees' | 'tiara' | 'trinket' | 'consumable';
  statSummary: string;
  aiLore: string;
  isBoots?: boolean;
  atkBonus?: number;
  defBonus?: number;
  spdBonus?: number;
  chaBonus?: number;
  bombRadiusBonus?: number;
  extraMissiles?: number;
}

export interface LootBox {
  id: string;
  tier: LootBoxTier;
  reason: string;
  item: GearItem;
}

export interface StasisBombSnapshot {
  id: string;
  label: string;
  fuseRemainingMs: number;
  blastRadius: number;
  damage: number;
  isDoomsday?: boolean;
}

export type ClubTattoo = 'none' | 'desperado' | 'vanquisher' | 'goblin';

export interface CrawlerStats {
  level: number;
  xp: number;
  xpToNext: number;
  unspentPoints: number;
  str: number;
  dex: number;
  con: number;
  int: number;
  cha: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  bladderPct: number;
  selectedRace: string | null;
  selectedClass: string | null;
  clubTattoo: ClubTattoo;
  bootsEquipped: boolean;
  conductorHatEquipped: boolean;
  cookbookUnlocked: boolean;
  personalSpaceLevel: number;
}

export type PortraitId = 'carl_donut' | 'mordecai' | 'zev' | 'gobdozer' | 'rage_elemental' | 'system_ai';

export interface DialogueMessage {
  id: string;
  speaker: string;
  roleTag: string;
  portrait: PortraitId;
  text: string;
}

export interface TunnelChatLine {
  id: string;
  handle: string;
  text: string;
  highlight?: boolean;
}

export interface FloorObjective {
  floor: FloorNumber;
  title: string;
  subtitle: string;
  collapseSecondsTotal: number;
  bossName: string;
  mechanicHint: string;
}

export interface RaceOption {
  id: string;
  name: string;
  tagline: string;
  statMods: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'cha', number>>;
  perk: string;
  drawback: string;
  affinityKey: keyof PlaystyleScores;
}

export interface ClassOption {
  id: string;
  name: string;
  earthExclusive?: boolean;
  requiresTattooNot?: ClubTattoo;
  tagline: string;
  perk: string;
  drawback: string;
  affinityKey: keyof PlaystyleScores;
}

export interface CookbookEntry {
  id: string;
  ownerId?: string;
  authorCrawler: string;
  edition: string;
  title: string;
  body: string;
  isPublic?: boolean;
  isPlayerNote?: boolean;
}

export interface OdetteChoice {
  id: string;
  label: string;
  responseQuote: string;
  odetteReaction: string;
  viewerBonus: number;
  favoriteBonus: number;
  rewardArchetype: PlaystyleArchetypeTag;
  affinityBoost: 'foot' | 'anarchist' | 'royal';
}

export interface OdetteShowEpisode {
  nextFloor: FloorNumber;
  showTitle: string;
  greenRoomSpeaker: string;
  greenRoomSecret: string;
  onAirQuestion: string;
  choices: OdetteChoice[];
}
