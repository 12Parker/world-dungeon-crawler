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

export type RoomKind =
  | 'safe_hub'
  | 'combat'
  | 'miniboss'
  | 'portal'
  | 'boss_stairs'
  | 'rescue'
  | 'guild'
  | 'generator'
  | 'circus';

export type SurvivorId = 'imani' | 'elle_f1' | 'brandon_chris' | 'guild_mentor' | 'abyss_crawlers';

export interface FloorHighlightReel {
  completedFloor: FloorNumber;
  totalKills: number;
  stompKills: number;
  bombKills: number;
  enemyHazardsCaught: number;
  closestFuseMs: number;
  survivorsRescued: number;
  roomsVisited: number;
  collapseRushWon: boolean;
  dominantArchetype: PlaystyleArchetypeTag;
}

export interface ZevCipherOption {
  id: string;
  quote: string;
  decodesCorrectly: boolean;
  zevReply: string;
  bonusGold: number;
  bonusViewers: number;
}

export interface ZevCipherPuzzle {
  nextFloor: 2 | 3 | 4;
  censorAlert: string;
  hint: string;
  options: ZevCipherOption[];
}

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
  pinnedClue?: string;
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
  enemyHazardsCaught: number;
  barrelsCaught: number;
  craftsCompleted: number;
  potionsUsed: number;
  mealsEaten: number;
  sponsorChallengesWon: number;
  sponsorChallengesFailed: number;
  liquidViolations: number;
  flasksCollected: number;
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

export type LootBoxTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Fan-Voted' | 'AI-Favoritism';

export type SkillId =
  | 'explosives_handling'
  | 'foot_pugilism'
  | 'magic_missile'
  | 'trap_disarming'
  | 'armor_mass_control'
  | 'crowd_work';

export interface SkillProgress {
  id: SkillId;
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  maxCap: number;
  milestone5: string;
  milestone10: string;
  milestone15: string;
  milestone20: string;
}

export type StasisHazardKind =
  | 'dynamite'
  | 'doomsday'
  | 'goblin_grenade'
  | 'moonshine_barrel'
  | 'arcane_orb'
  | 'shaped_charge'
  | 'shrapnel_mine'
  | 'tripwire_charge';

export type InventoryCategory = 'junk' | 'reagent' | 'flask' | 'potion';

export type PotionEffect = 'phase_step' | 'troll_blood' | 'mana_surge';

export interface InventoryEntry {
  id: string;
  name: string;
  category: InventoryCategory;
  count: number;
  description: string;
  potionEffect?: PotionEffect;
}

export interface MealBuff {
  id: string;
  name: string;
  description: string;
  atkBonus: number;
  defBonus: number;
  spdBonus: number;
  regenPerSec: number;
  manaBonus: number;
}

export interface SponsorChallenge {
  id: string;
  sponsorName: string;
  title: string;
  description: string;
  metric: 'stomp_kills' | 'stasis_captures' | 'hazard_catches' | 'donut_kills' | 'bomb_kills';
  target: number;
  progress: number;
  timeRemaining: number;
  totalTime: number;
  rewardTier: LootBoxTier;
  goldReward: number;
  viewerReward: number;
  status: 'active' | 'completed' | 'failed';
}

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
  kind?: StasisHazardKind;
  capturedFromEnemy?: boolean;
  temperatureC?: number;
  preservedVx?: number;
  preservedVy?: number;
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
  gold: number;
  selectedRace: string | null;
  selectedClass: string | null;
  clubTattoo: ClubTattoo;
  bootsEquipped: boolean;
  conductorHatEquipped: boolean;
  cookbookUnlocked: boolean;
  personalSpaceLevel: number;
  liquidPatchApplied: boolean;
  activeMealBuff: MealBuff | null;
  phaseStepTimer: number;
  trollRegenTimer: number;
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
  upvotedBy?: string[];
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
