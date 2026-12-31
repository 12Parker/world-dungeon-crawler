import { SystemAIDirector } from '../ai/SystemAIDirector';
import { soundEngine } from '../audio/SoundEngine';
import { drawCarl, drawElle, drawEnemy, drawKatia, drawMongo } from '../graphics/CharacterRig';
import { LightingEngine, type PointLight } from '../graphics/LightingEngine';
import { TileRenderer } from '../graphics/TileRenderer';
import { getBarNpcsForFloor } from '../story/BarNpcData';
import { CampaignStateStore } from '../story/CampaignStateStore';
import { FLOOR_CIRCUS_QUEST_STEPS, IRON_TANGLE_DEDUCTION_OPTIONS, SURVIVOR_ROSTER } from '../story/QuestsAndNPCs';
import { FLOOR_INTRO_DIALOGUES, FLOOR_OBJECTIVES } from '../story/StorylineData';
import type { CampaignClue, CampaignStateSnapshot } from '../types/story';
import {
  ALCHEMY_RECIPES,
  BOPCA_MEALS,
  EMPTY_FLASK_ID,
  FIELD_BANDAGE_RECIPE,
  GOBLIN_POWDER_ID,
  isShopItemUnlocked,
  SAPPER_RECIPES,
  SHOP_ITEMS,
} from '../systems/CraftingAndMerchants';
import {
  evaluateExperiment,
  type ExperimentOutcome,
  type ExperimentSelection,
} from '../systems/ExperimentalCrafting';
import { consumeMemorialBoxLocal, loadHeirloomLocal, type CloudSavePayload } from '../systems/CloudSaveService';
import { InventorySystem } from '../systems/InventorySystem';
import { SkillTreeSystem } from '../systems/SkillTreeSystem';
import type {
  AchievementAlert,
  ClubTattoo,
  CrawlerStats,
  DialogueMessage,
  DoorDirection,
  FloorHighlightReel,
  FloorNumber,
  GearItem,
  InventoryEntry,
  KatiaMorphStance,
  LootBox,
  OdetteChoice,
  PotionEffect,
  RoomNodeSummary,
  SkillId,
  SkillProgress,
  SponsorChallenge,
  StasisBombSnapshot,
  StasisHazardKind,
  SurvivorId,
  TunnelChatLine,
} from '../types/game';
import {
  type BarrelDef,
  type ClueSpawnDef,
  type FloorGraphBlueprint,
  generateFloorGraph,
  type JunkPickupDef,
  type RoomBlueprint,
  type WorldInterestPointDef,
} from './FloorGenerator';

export type GroundLootKind = 'gold' | 'powder' | 'flask' | 'potion' | 'reagent' | 'junk';

export interface GroundLootItem {
  id: string;
  name: string;
  kind: GroundLootKind;
  amount: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  potionEffect?: PotionEffect;
  description?: string;
  color: string;
}

interface BossTelegraphState {
  pattern: 'charge_lane' | 'tentacle_cross' | 'arcane_nova' | 'amalgam_leap';
  elapsed: number;
  duration: number;
  targetX: number;
  targetY: number;
  angle: number;
}

interface LiveEnemy {
  id: string;
  kind: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  damage: number;
  isBoss?: boolean;
  isMiniBoss?: boolean;
  isRageElemental?: boolean;
  telegraphPattern?: 'charge_lane' | 'tentacle_cross' | 'arcane_nova' | 'amalgam_leap';
  telegraphCd: number;
  activeTelegraph: BossTelegraphState | null;
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  phase2Triggered: boolean;
  color: string;
  hitFlash: number;
  chillTimer: number;
  throwCd: number;
}

interface RuntimeRoomState {
  blueprint: RoomBlueprint;
  visited: boolean;
  scouted: boolean;
  enemies: LiveEnemy[];
  junk: JunkPickupDef[];
  barrels: BarrelDef[];
  pois: WorldInterestPointDef[];
  groundLoot: GroundLootItem[];
  survivorRescued: boolean;
  clueCollected: boolean;
  generatorHp: number;
  generatorMaxHp: number;
}

interface LiveBomb {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuseMs: number;
  maxFuseMs: number;
  blastRadius: number;
  damage: number;
  isDoomsday?: boolean;
  kind?: StasisHazardKind;
  isEnemyThrown?: boolean;
  temperatureC?: number;
}

interface Projectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  homing: boolean;
  life: number;
  fromEnemy?: boolean;
  capturable?: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface BlastRing {
  x: number;
  y: number;
  maxR: number;
  life: number;
  color: string;
}

export interface UIStateSnapshot {
  floor: FloorNumber;
  floorTitle: string;
  floorSubtitle: string;
  currentRoomTitle: string;
  mechanicHint: string;
  collapseSeconds: number;
  viewers: number;
  favorites: number;
  reflexActive: boolean;
  inSafeRoom: boolean;
  portalUnlockedOnF4: boolean;
  stairwellOpen: boolean;
  katiaUnlocked: boolean;
  katiaStance: KatiaMorphStance;
  roomSummaries: RoomNodeSummary[];
  stats: CrawlerStats;
  stasisVault: StasisBombSnapshot[];
  lootBoxes: LootBox[];
  equippedGear: GearItem[];
  achievements: AchievementAlert[];
  dialogues: DialogueMessage[];
  chatFeed: TunnelChatLine[];
  aiDirector: SystemAIDirector;
  nearbyPrompt: string | null;
  floor3NeedsSelection: boolean;
  pendingOdetteNextFloor: (2 | 3 | 4) | null;
  victoryComplete: boolean;
  gameOverReason: string | null;
  showrunnerScanning: boolean;
  skills: SkillProgress[];
  inventory: InventoryEntry[];
  activeChallenge: SponsorChallenge | null;
  corporatePatchNotice: string | null;
  rescuedSurvivors: SurvivorId[];
  assistCooldown: number;
  collapseRushActive: boolean;
  cluesCollected: ClueSpawnDef[];
  circusCluesFound: number;
  deductionSolved: boolean;
  generatorsDestroyed: number;
  generatorsTotal: number;
  floorHighlight: FloorHighlightReel | null;
  campaign: CampaignStateSnapshot;
}

export class GameSimulation {
  public ai = new SystemAIDirector();
  public skills = new SkillTreeSystem();
  public inventory = new InventorySystem();
  public campaign = new CampaignStateStore();
  public corporatePatchNotice: string | null = null;
  public rescuedSurvivors = new Set<SurvivorId>();
  public assistCooldown = 0;
  public collapseRushActive = false;
  public collapseRushWon = false;
  public cluesCollected: ClueSpawnDef[] = [];
  public circusCluesFound = 0;
  public deductionSolved = false;
  public floorHighlight: FloorHighlightReel | null = null;
  private ceilingDebrisTimer = 0;
  private gamepadMove = { x: 0, y: 0 };
  public floor: FloorNumber = 1;
  public graph: FloorGraphBlueprint = generateFloorGraph(1, false);
  public rooms = new Map<string, RuntimeRoomState>();
  public currentRoomId = 'f1_r0';

  public player = { x: 145, y: 155, vx: 0, vy: 0, radius: 16, facingAngle: 0, attackAnim: 0, stompAnim: 0 };
  public mongo = { x: 165, y: 175, pounceCd: 0 };
  public katia = { active: false, stance: 'SHIELD' as KatiaMorphStance, x: 180, y: 155, cd: 0 };
  public elle = { active: false, x: 120, y: 195, cd: 0 };

  public stats: CrawlerStats = {
    level: 1,
    xp: 0,
    xpToNext: 100,
    unspentPoints: 0,
    str: 10,
    dex: 10,
    con: 10,
    int: 10,
    cha: 14,
    hp: 175,
    maxHp: 175,
    mana: 85,
    maxMana: 85,
    bladderPct: 16,
    gold: 60,
    selectedRace: null,
    selectedClass: null,
    clubTattoo: 'none',
    bootsEquipped: false,
    conductorHatEquipped: false,
    cookbookUnlocked: false,
    personalSpaceLevel: 0,
    liquidPatchApplied: false,
    activeMealBuff: null,
    phaseStepTimer: 0,
    trollRegenTimer: 0,
  };

  public collapseSeconds = 320;
  public viewers = 12400;
  public favorites = 840;
  public reflexActive = false;

  public liveBombs: LiveBomb[] = [];
  public projectiles: Projectile[] = [];
  public stasisVault: StasisBombSnapshot[] = [];
  public lootBoxes: LootBox[] = [];
  public equippedGear: GearItem[] = [];
  public achievements: AchievementAlert[] = [];
  public dialogues: DialogueMessage[] = [];
  public chatFeed: TunnelChatLine[] = [
    { id: 'init-1', handle: 'BORANT_FEED', text: 'Welcome to Dungeon Crawler World: Earth! Explore rooms & survive!' },
  ];

  public floor3NeedsSelection = false;
  public pendingOdetteNextFloor: (2 | 3 | 4) | null = null;
  public portalUnlockedOnF4 = false;
  public doomsdaySpawnedOnF3 = false;
  public victoryComplete = false;
  public gameOverReason: string | null = null;
  public showrunnerScanning = false;

  private floatingTexts: FloatingText[] = [];
  private blastRings: BlastRing[] = [];
  private keys = new Set<string>();
  private mouseWorld = { x: 450, y: 300 };
  private punchCd = 0;
  private stompCd = 0;
  private missileCd = 0;
  private bombCd = 0;
  private doorCooldown = 0;
  private screenShake = 0;
  private trainTrackScroll = 0;
  private idSeq = 1;
  private scanTimer = 0;
  private onStateSync: () => void;

  // Phase 3 presentation layer
  private tiles = new TileRenderer();
  private fx = new LightingEngine();
  private animTime = 0;
  private mongoFacing = 0;
  private lastPlayerPos = { x: 0, y: 0 };
  private playerMoving = false;
  private playerHurtFlash = 0;

  constructor(onStateSync: () => void) {
    this.onStateSync = onStateSync;
    this.loadFloor(1, true);
  }

  public get currentRoom(): RuntimeRoomState {
    return this.rooms.get(this.currentRoomId)!;
  }

  public get enemies(): LiveEnemy[] {
    return this.currentRoom.enemies;
  }

  public set enemies(next: LiveEnemy[]) {
    this.currentRoom.enemies = next;
  }

  public loadFloor(floor: FloorNumber, fullReset = false): void {
    if (fullReset) {
      this.ai.reset();
      this.skills.reset();
      this.inventory.reset();
      this.campaign.reset();
      this.corporatePatchNotice = null;
      this.rescuedSurvivors.clear();
      this.assistCooldown = 0;
      this.collapseRushActive = false;
      this.collapseRushWon = false;
      this.cluesCollected = [];
      this.circusCluesFound = 0;
      this.deductionSolved = false;
      this.floorHighlight = null;
      this.stats = {
        level: 1,
        xp: 0,
        xpToNext: 100,
        unspentPoints: 0,
        str: 10,
        dex: 10,
        con: 10,
        int: 10,
        cha: 14,
        hp: 175,
        maxHp: 175,
        mana: 85,
        maxMana: 85,
        bladderPct: 16,
        gold: 60,
        selectedRace: null,
        selectedClass: null,
        clubTattoo: 'none',
        bootsEquipped: false,
        conductorHatEquipped: false,
        cookbookUnlocked: false,
        personalSpaceLevel: 0,
        liquidPatchApplied: false,
        activeMealBuff: null,
        phaseStepTimer: 0,
        trollRegenTimer: 0,
      };
      this.stasisVault = [
        {
          id: 'starter-stasis',
          label: 'Goblin Fuse Stick (0.35s)',
          fuseRemainingMs: 350,
          blastRadius: 105,
          damage: 95,
          kind: 'dynamite',
          temperatureC: 410,
        },
      ];
      this.lootBoxes = [
        this.ai.mintAdaptiveBox('Bronze', 'Awakened Pet Welcome Bonus', 'ROYAL_SHOWRUNNER'),
      ];
      const heirloom = loadHeirloomLocal();
      if (heirloom.cookbookInherited) {
        this.stats.cookbookUnlocked = true;
      }
      if (heirloom.memorialBoxReady) {
        this.lootBoxes.unshift(this.ai.mintAdaptiveBox('Silver', 'Heirloom Memorial Box (Past Crawler)', 'STASIS_SABOTEUR'));
        consumeMemorialBoxLocal();
      }
      this.equippedGear = [];
      this.achievements = [];
      this.viewers = 12400;
      this.favorites = 840;
      this.victoryComplete = false;
      this.gameOverReason = null;
    }

    this.floor = floor;
    this.pendingOdetteNextFloor = null;
    this.floor3NeedsSelection = false;
    if (!fullReset && this.stats.activeMealBuff) {
      if (this.stats.activeMealBuff.manaBonus > 0) {
        this.stats.maxMana = Math.max(85, this.stats.maxMana - this.stats.activeMealBuff.manaBonus);
        this.stats.mana = Math.min(this.stats.mana, this.stats.maxMana);
      }
      this.stats.activeMealBuff = null;
    }
    const spawnExtraBarrels = this.ai.scores.anarchistAffinity >= 35;
    this.graph = generateFloorGraph(floor, spawnExtraBarrels);
    this.collapseSeconds = FLOOR_OBJECTIVES[floor].collapseSecondsTotal;

    this.rooms.clear();
    this.tiles.clear();
    for (const bp of this.graph.rooms) {
      this.rooms.set(bp.id, {
        blueprint: bp,
        visited: false,
        scouted: false,
        enemies: bp.enemies.map((e) => ({
          ...e,
          id: `enemy-${this.idSeq++}`,
          maxHp: e.hp,
          telegraphCd: 3.2,
          activeTelegraph: null,
          dashTimer: 0,
          dashVx: 0,
          dashVy: 0,
          phase2Triggered: false,
          hitFlash: 0,
          chillTimer: 0,
          throwCd: 2.8 + Math.random() * 2.4,
        })),
        junk: [],
        barrels: [...bp.barrels],
        pois: (bp.pois ?? []).map((p) => ({ ...p, looted: Boolean(p.looted) })),
        groundLoot: bp.junk.map((j) => ({
          id: j.id,
          name: j.name,
          kind: 'junk',
          amount: 1,
          x: j.x,
          y: j.y,
          vx: 0,
          vy: 0,
          description: 'Hoarded dungeon debris. Converts to shrapnel & crafting parts.',
          color: '#cbd5e1',
        })),
        survivorRescued: bp.survivor ? this.rescuedSurvivors.has(bp.survivor.id) : true,
        clueCollected: bp.clue ? this.cluesCollected.some((c) => c.id === bp.clue!.id) : true,
        generatorHp: bp.generator?.hp ?? 0,
        generatorMaxHp: bp.generator?.hp ?? 0,
      });
    }

    this.enterRoom(this.graph.startRoomId, this.graph.playerStart.x, this.graph.playerStart.y);

    this.portalUnlockedOnF4 = false;
    this.doomsdaySpawnedOnF3 = false;
    this.collapseRushActive = false;
    this.collapseRushWon = false;

    // Katia joins on Floor 3+; Elle joins on Floor 4!
    this.katia.active = floor >= 3;
    this.elle.active = floor >= 4;
    this.katia.x = this.player.x + 28;
    this.katia.y = this.player.y;
    this.elle.x = this.player.x - 24;
    this.elle.y = this.player.y + 24;

    if (floor === 4) {
      this.stats.conductorHatEquipped = true;
      this.pushChat('SYSTEM', 'Received [Train Conductor’s Souvenir Hat]! Auto-equipped for Stop #436 Portal.', true);
    }

    if (floor >= 3 && !this.stats.liquidPatchApplied) {
      this.stats.liquidPatchApplied = true;
      this.corporatePatchNotice =
        'BORANT CORPORATE PATCH v4.12: Loose unbottled flammable liquids can no longer be snapped into infinite inventory stasis! Acquire Empty Glass Flasks to store volatile moonshine barrels.';
      this.pushChat('BORANT_LEGAL', 'PATCH v4.12 LIVE: Unbottled liquid stasis exploit disabled! Bring Empty Glass Flasks.', true);
    }

    if (floor === 3 && !this.stats.selectedClass) {
      this.floor3NeedsSelection = true;
    }

    this.dialogues = [...FLOOR_INTRO_DIALOGUES[floor]];
    if (floor === 3 && this.corporatePatchNotice) {
      this.dialogues.unshift({
        id: 'patch-v412',
        speaker: 'SYSTEM AI',
        roleTag: 'BORANT PATCH v4.12',
        portrait: 'system_ai',
        text: this.corporatePatchNotice,
      });
    }
    this.onStateSync();
  }

  private enterRoom(roomId: string, spawnX: number, spawnY: number): void {
    const target = this.rooms.get(roomId);
    if (!target) return;
    const firstVisit = !target.visited;
    this.currentRoomId = roomId;
    target.visited = true;
    target.scouted = true;

    if (firstVisit) {
      this.ai.telemetry.roomsExplored = (this.ai.telemetry.roomsExplored ?? 0) + 1;
      this.viewers += 14500;
    }

    // Reveal adjacent rooms as scouted in Fog-of-War!
    for (const adjId of Object.values(target.blueprint.doors)) {
      if (adjId) {
        const adj = this.rooms.get(adjId);
        if (adj) adj.scouted = true;
      }
    }

    this.player.x = spawnX;
    this.player.y = spawnY;
    this.mongo.x = spawnX - 22;
    this.mongo.y = spawnY + 18;
    this.katia.x = spawnX + 24;
    this.katia.y = spawnY - 12;
    this.elle.x = spawnX - 24;
    this.elle.y = spawnY - 18;
    this.liveBombs = [];
    this.projectiles = [];
    this.blastRings = [];
    this.fx.resetRoom();
    this.doorCooldown = 0.55;
  }

  /** Playtester helper: jump directly to any room on the current floor at a safe open coordinate. */
  public debugGotoRoom(roomId: string, overrideX?: number, overrideY?: number): boolean {
    const target = this.rooms.get(roomId);
    if (!target) return false;
    const bp = target.blueprint;
    // Choose a safe open spawn coordinate avoiding interior walls/vats and not on top of enemies
    let sx = overrideX ?? 340;
    let sy = overrideY ?? 460;
    if (overrideX === undefined && overrideY === undefined) {
      if (bp.safeRoom) {
        sx = bp.safeRoom.x + Math.min(165, bp.safeRoom.w * 0.6);
        sy = bp.safeRoom.y + bp.safeRoom.h * 0.55;
      } else if (bp.walls.some((w) => sx > w.x - 36 && sx < w.x + w.w + 36 && sy > w.y - 36 && sy < w.y + w.h + 36)) {
        sx = 240;
        sy = 460;
      }
    }
    this.enterRoom(roomId, sx, sy);
    this.player.facingAngle = 0;
    this.onStateSync();
    return true;
  }

  /** Playtester helper: activate Katia & Elle flanking Carl so all 5 party members render together. */
  public debugEnableAllCompanions(): void {
    this.katia.active = true;
    this.elle.active = true;
    this.katia.x = this.player.x + 48;
    this.katia.y = this.player.y - 34;
    this.elle.x = this.player.x - 42;
    this.elle.y = this.player.y - 38;
    this.mongo.x = this.player.x - 38;
    this.mongo.y = this.player.y + 34;
    this.onStateSync();
  }

  /** Playtester helper: expose room geometry, enemy HP, mongo position, POIs, and ground loot for assertions. */
  public getDebugRoomState() {
    return {
      width: this.graph.width,
      height: this.graph.height,
      mongo: { x: this.mongo.x, y: this.mongo.y, pounceCd: this.mongo.pounceCd },
      walls: this.currentRoom.blueprint.walls.map((w) => ({ ...w })),
      enemies: this.enemies.map((e) => ({ id: e.id, kind: e.kind, name: e.name, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp })),
      pois: this.currentRoom.pois.map((p) => ({ id: p.id, kind: p.kind, name: p.name, x: p.x, y: p.y, looted: Boolean(p.looted) })),
      groundLoot: this.currentRoom.groundLoot.map((g) => ({ id: g.id, kind: g.kind, name: g.name, amount: g.amount, x: g.x, y: g.y })),
      gold: this.stats.gold,
      inventoryTotal: this.inventory.getEntries().reduce((s, e) => s + e.count, 0),
    };
  }

  public cycleKatiaStance(): void {
    if (!this.katia.active) return;
    const order: KatiaMorphStance[] = ['SHIELD', 'RAM', 'ANCHOR'];
    const next = order[(order.indexOf(this.katia.stance) + 1) % order.length];
    this.katia.stance = next;
    this.ai.telemetry.katiaStanceSwaps = (this.ai.telemetry.katiaStanceSwaps ?? 0) + 1;
    this.grantSkillXp('armor_mass_control', 14);
    soundEngine.playStasisSnap();
    this.floatingTexts.push({
      x: this.katia.x,
      y: this.katia.y - 24,
      text: `KATIA MORPH: ${next}!`,
      color: '#38bdf8',
      life: 1.0,
    });
    this.onStateSync();
  }

  public resolveOdetteChoice(choice: OdetteChoice, nextFloor: 2 | 3 | 4, zevBonus?: { gold: number; viewers: number }): void {
    this.viewers += choice.viewerBonus + (zevBonus?.viewers ?? 0);
    this.favorites += choice.favoriteBonus;
    if (zevBonus?.gold) this.stats.gold += zevBonus.gold;
    if (choice.affinityBoost === 'anarchist') this.ai.telemetry.stasisCaptures += 1;
    if (choice.affinityBoost === 'royal') this.ai.telemetry.donutMissileCasts += 3;
    if (choice.affinityBoost === 'foot') this.ai.telemetry.stompKills += 1;

    const sponsorBox = this.ai.mintAdaptiveBox('Fan-Voted', `Odette Talk Show (${choice.rewardArchetype})`, choice.rewardArchetype);
    this.lootBoxes.unshift(sponsorBox);
    this.evaluateAI();
    this.grantSkillXp('crowd_work', 32);
    this.pushChat('ODETTE_TV', choice.odetteReaction, true);
    this.loadFloor(nextFloor, false);
  }

  public resolveOdetteSession(params: {
    nextFloor: 2 | 3 | 4;
    viewerBonus: number;
    favoriteBonus: number;
    goldBonus: number;
    affinity: 'anarchist' | 'royal' | 'foot';
    censorHeatDelta: number;
    unlockedFlags: string[];
    closingLine: string;
    transcript: Array<{ floor: 2 | 3 | 4; stage: 'green_room' | 'on_air'; speaker: string; text: string }>;
  }): void {
    this.viewers += Math.max(0, Math.round(params.viewerBonus));
    this.favorites += Math.max(0, Math.round(params.favoriteBonus));
    if (params.goldBonus > 0) this.stats.gold += Math.round(params.goldBonus);
    if (params.affinity === 'anarchist') this.ai.telemetry.stasisCaptures += 1;
    if (params.affinity === 'royal') this.ai.telemetry.donutMissileCasts += 3;
    if (params.affinity === 'foot') this.ai.telemetry.stompKills += 1;

    const archetype =
      params.affinity === 'anarchist'
        ? 'STASIS_SABOTEUR'
        : params.affinity === 'royal'
        ? 'ROYAL_SHOWRUNNER'
        : 'BAREFOOT_BRAWLER';
    const sponsorBox = this.ai.mintAdaptiveBox('Fan-Voted', `Odette Talk Show (${archetype})`, archetype);
    this.lootBoxes.unshift(sponsorBox);

    this.campaign.addCensorHeat(params.censorHeatDelta);
    for (const fl of params.unlockedFlags) {
      if (fl) this.campaign.setFlag(fl, true);
    }
    for (const entry of params.transcript) {
      this.campaign.appendInterviewTurn(entry);
    }

    this.evaluateAI();
    this.grantSkillXp('crowd_work', 38);
    this.pushChat('ODETTE_TV', params.closingLine, true);
    this.loadFloor(params.nextFloor, false);
  }

  public setKey(code: string, down: boolean): void {
    const k = code.toLowerCase();
    if (down) {
      this.keys.add(k);
      if (k === 'shiftleft' || k === 'shiftright' || k === 'tab') this.toggleReflex(true);
      if (k === 'space') this.triggerBarefootStomp();
      if (k === 'keyq') this.triggerDonutMissiles();
      if (k === 'keyg') this.lightDynamite();
      if (k === 'keyf') this.captureNearestBombToStasis();
      if (k === 'keyt') this.throwStasisBomb();
      if (k === 'keyv') this.cycleKatiaStance();
      if (k === 'keyx') this.violateHallwaySanitation();
      if (k === 'digit1') this.usePotion('phase_step');
      if (k === 'digit2') this.usePotion('troll_blood');
      if (k === 'digit3') this.usePotion('mana_surge');
      if (k === 'keyr') this.triggerAllyAssist();
    } else {
      this.keys.delete(k);
      if (k === 'shiftleft' || k === 'shiftright') this.toggleReflex(false);
    }
  }

  public toggleReflex(force?: boolean): void {
    const next = force !== undefined ? force : !this.reflexActive;
    if (next !== this.reflexActive) {
      this.reflexActive = next;
      soundEngine.playReflexToggle(next);
      this.onStateSync();
    }
  }

  public setMouseWorld(x: number, y: number): void {
    this.mouseWorld.x = x;
    this.mouseWorld.y = y;
  }

  public isInSafeRoom(x = this.player.x, y = this.player.y): boolean {
    const sr = this.currentRoom.blueprint.safeRoom;
    if (!sr) return false;
    return x >= sr.x && x <= sr.x + sr.w && y >= sr.y && y <= sr.y + sr.h;
  }

  public isFloorBossCleared(): boolean {
    for (const r of this.rooms.values()) {
      if (r.enemies.some((e) => e.isBoss)) return false;
    }
    return true;
  }

  public isStairwellUnlocked(): boolean {
    if (this.floor === 4 && !this.portalUnlockedOnF4) return false;
    return this.isFloorBossCleared();
  }

  public triggerGauntletAttack(): void {
    if (this.punchCd > 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    this.punchCd = 0.28;
    this.player.attackAnim = 0.2;
    soundEngine.playPunch();

    const angle = Math.atan2(this.mouseWorld.y - this.player.y, this.mouseWorld.x - this.player.x);
    this.player.facingAngle = angle;
    const hitX = this.player.x + Math.cos(angle) * 32;
    const hitY = this.player.y + Math.sin(angle) * 32;

    const gearAtk = this.equippedGear.reduce((s, g) => s + (g.atkBonus ?? 0), 0);
    const mealAtk = this.stats.activeMealBuff?.atkBonus ?? 0;
    const skillBon = this.skills.getBonuses();
    const dmg = Math.round((22 + this.stats.str * 1.45 + gearAtk + mealAtk) * skillBon.meleeCritMult);

    let hitAny = false;
    for (const e of [...this.enemies]) {
      if (
        Math.hypot(e.x - hitX, e.y - hitY) <= 58 + e.radius &&
        this.hasLineOfSight(this.player.x, this.player.y, e.x, e.y, 2)
      ) {
        this.damageEnemy(e, dmg, 'gauntlet');
        hitAny = true;
      }
    }
    if (this.smashCratesInRadius(hitX, hitY, 64)) hitAny = true;
    if (this.damageCurrentGenerator(hitX, hitY, 64, dmg)) hitAny = true;
    if (hitAny) {
      this.ai.telemetry.gauntletHits++;
      this.ai.telemetry.passiveIdleSeconds = 0;
      this.grantSkillXp('foot_pugilism', this.stats.bootsEquipped ? 5 : 10);
    }
  }

  public triggerBarefootStomp(): void {
    if (this.stompCd > 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    this.stompCd = 1.05;
    this.player.stompAnim = 0.35;
    this.fx.spawnStomp(this.player.x, this.player.y);
    this.screenShake = 6;
    soundEngine.playStomp();

    this.ai.telemetry.stompAttempts++;
    this.ai.telemetry.passiveIdleSeconds = 0;

    const skillBon = this.skills.getBonuses();
    const barefootBonus = !this.stats.bootsEquipped ? 1.38 : 0.85;
    const classBonus = this.stats.selectedClass === 'Shoeless Pit-Crusher' ? 1.45 : 1.0;
    const mealAtk = this.stats.activeMealBuff?.atkBonus ?? 0;
    const radius = Math.round(82 * classBonus * skillBon.stompRadiusMult);
    const baseDmg = Math.round((30 + this.stats.str * 1.6 + mealAtk) * barefootBonus * skillBon.meleeCritMult);

    this.blastRings.push({
      x: this.player.x,
      y: this.player.y,
      maxR: radius,
      life: 1,
      color: this.stats.bootsEquipped ? '#94a3b8' : '#f59e0b',
    });
    if (skillBon.doubleStompWave) {
      this.blastRings.push({
        x: this.player.x,
        y: this.player.y,
        maxR: Math.round(radius * 1.35),
        life: 1,
        color: '#fde047',
      });
    }

    let stompHits = 0;
    for (const e of [...this.enemies]) {
      if (
        Math.hypot(e.x - this.player.x, e.y - this.player.y) <= radius + e.radius &&
        this.hasLineOfSight(this.player.x, this.player.y, e.x, e.y, 2)
      ) {
        const execMult = e.hp < e.maxHp * 0.35 ? 1.65 : 1.0;
        const waveMult = skillBon.doubleStompWave ? 1.45 : 1.0;
        this.damageEnemy(e, Math.round(baseDmg * execMult * waveMult), 'stomp');
        if (skillBon.stompStunSec > 0 && !e.isRageElemental) {
          e.chillTimer = Math.max(e.chillTimer, skillBon.stompStunSec);
        }
        stompHits++;
      }
    }
    this.smashCratesInRadius(this.player.x, this.player.y, radius + 16);
    this.damageCurrentGenerator(this.player.x, this.player.y, radius + 24, baseDmg);
    this.grantSkillXp('foot_pugilism', (this.stats.bootsEquipped ? 6 : 12) + stompHits * 6);
    this.evaluateAI();
  }

  public triggerDonutMissiles(): void {
    if (this.missileCd > 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    const skillBon = this.skills.getBonuses();
    const baseMana = this.stats.selectedClass === 'Compensated Anarchist' ? 18 : 14;
    const manaCost = Math.max(6, Math.round(baseMana * (1 - skillBon.missileManaDiscount)));
    if (this.stats.mana < manaCost) return;

    this.stats.mana -= manaCost;
    this.missileCd = 0.82;
    soundEngine.playMagicMissile();

    this.ai.telemetry.donutMissileCasts++;
    this.ai.telemetry.passiveIdleSeconds = 0;
    this.grantSkillXp('magic_missile', 11);

    const gearExtra = this.equippedGear.reduce((s, g) => s + (g.extraMissiles ?? 0), 0);
    const posseExtra = this.ai.scores.royalStarPower >= 35 ? 1 : 0;
    const classExtra = this.stats.selectedClass === 'Royal Court Handler & Showman' ? 2 : 0;
    const count = 2 + gearExtra + posseExtra + classExtra + skillBon.extraMissiles;
    const dmg = Math.round((19 + this.stats.cha * 0.9 * skillBon.chaScaleMult + this.stats.int * 0.8) * skillBon.missileDmgMult);

    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.32;
      const baseAngle = Math.atan2(this.mouseWorld.y - this.player.y, this.mouseWorld.x - this.player.x) + spread;
      this.projectiles.push({
        id: `mm-${this.idSeq++}`,
        x: this.player.x,
        y: this.player.y - 12,
        vx: Math.cos(baseAngle) * 330,
        vy: Math.sin(baseAngle) * 330,
        damage: dmg,
        color: '#38bdf8',
        homing: true,
        life: 2.4,
      });
    }
    this.evaluateAI();
  }

  public triggerMongoPounce(manual = false): void {
    if (this.mongo.pounceCd > 0 || this.enemies.length === 0) return;
    const pounceReach = 230;
    const validTargets = this.enemies
      .filter((e) => {
        if (e.isRageElemental) return false;
        const dPlayer = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        const dMongo = Math.hypot(e.x - this.mongo.x, e.y - this.mongo.y);
        if (dPlayer > pounceReach && dMongo > pounceReach) return false;
        return (
          this.hasLineOfSight(this.mongo.x, this.mongo.y, e.x, e.y, 8) &&
          this.hasLineOfSight(this.player.x, this.player.y, e.x, e.y, 6)
        );
      })
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.mongo.x, a.y - this.mongo.y) - Math.hypot(b.x - this.mongo.x, b.y - this.mongo.y),
      );

    const target = validTargets[0];
    if (!target) {
      if (
        manual &&
        this.enemies.some(
          (e) =>
            !e.isRageElemental &&
            (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= pounceReach * 1.45 ||
              Math.hypot(e.x - this.mongo.x, e.y - this.mongo.y) <= pounceReach * 1.45),
        )
      ) {
        this.floatingTexts.push({
          x: this.mongo.x,
          y: this.mongo.y - 24,
          text: 'MONGO BLOCKED BY WALL!',
          color: '#94a3b8',
          life: 0.9,
        });
      }
      return;
    }

    const dx = this.mongo.x - target.x;
    const dy = this.mongo.y - target.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const standOff = target.radius + 14;
    let lx = target.x + ux * standOff;
    let ly = target.y + uy * standOff;
    if (this.hitsWall(lx, ly, 12)) {
      // Back up along clear ray toward Mongo so Mongo never lands inside a wall
      for (const frac of [0.25, 0.5, 0.75, 1.0]) {
        const cx = target.x + dx * frac;
        const cy = target.y + dy * frac;
        if (!this.hitsWall(cx, cy, 12)) {
          lx = cx;
          ly = cy;
          break;
        }
      }
    }

    this.mongo.pounceCd = this.stats.selectedClass === 'Royal Court Handler & Showman' ? 1.7 : 2.7;
    this.mongo.x = Math.max(18, Math.min(this.graph.width - 18, lx));
    this.mongo.y = Math.max(18, Math.min(this.graph.height - 18, ly));
    this.mongoFacing = Math.atan2(target.y - this.mongo.y, target.x - this.mongo.x);
    this.ai.telemetry.mongoPounces++;
    soundEngine.playPunch();
    this.floatingTexts.push({ x: target.x, y: target.y - 24, text: 'MONGO REND!', color: '#f59e0b', life: 0.9 });
    this.grantSkillXp('crowd_work', 9);
    this.damageEnemy(target, Math.round(34 + this.stats.cha * 0.8 * this.skills.getBonuses().chaScaleMult), 'mongo');
    this.evaluateAI();
  }

  public lightDynamite(): void {
    if (this.bombCd > 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    this.bombCd = 0.65;
    this.ai.telemetry.bombsLit++;
    this.ai.telemetry.passiveIdleSeconds = 0;

    const angle = Math.atan2(this.mouseWorld.y - this.player.y, this.mouseWorld.x - this.player.x);
    const skillBon = this.skills.getBonuses();
    this.grantSkillXp('explosives_handling', 10);
    const gearRad = this.equippedGear.reduce((s, g) => s + (g.bombRadiusBonus ?? 0), 0);
    this.liveBombs.push({
      id: `bomb-${this.idSeq++}`,
      label: 'Lit Goblin Dynamite',
      x: this.player.x + Math.cos(angle) * 24,
      y: this.player.y + Math.sin(angle) * 24,
      vx: Math.cos(angle) * 95,
      vy: Math.sin(angle) * 95,
      fuseMs: 2200,
      maxFuseMs: 2200,
      blastRadius: Math.round((108 + gearRad) * skillBon.bombRadiusMult),
      damage: Math.round((90 + this.stats.int * 1.8) * skillBon.bombDamageMult),
      kind: 'dynamite',
      temperatureC: 420,
    });
    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y - 26,
      text: 'FUSE LIT (2.2s)! [F] STASIS',
      color: '#fbbf24',
      life: 1.1,
    });
  }

  public captureNearestBombToStasis(): void {
    const skillBon = this.skills.getBonuses();
    const reach = 175 + skillBon.stasisGrabBonusPx;

    // 1. Live bombs (including enemy-thrown goblin grenades & Doomsday Core)
    const nearbyBombs = [...this.liveBombs]
      .filter((b) => Math.hypot(b.x - this.player.x, b.y - this.player.y) <= reach)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y));

    if (nearbyBombs.length > 0) {
      const target = nearbyBombs[0];
      this.liveBombs = this.liveBombs.filter((b) => b.id !== target.id);
      soundEngine.playStasisSnap();

      const stasisBonus = this.ai.scores.anarchistAffinity >= 28 ? 1.35 : 1.15;
      const caughtDmgMult = target.isEnemyThrown ? skillBon.hazardCaptureDmgMult : 1;
      const preservedFuse = Math.max(80, Math.round(target.fuseMs + skillBon.stasisFuseCushionMs));
      const baseLabel = target.isDoomsday
        ? '★ DOOMSDAY BLAST'
        : target.isEnemyThrown
        ? 'Caught Goblin Grenade'
        : target.label || 'Stasis Dynamite';

      this.stasisVault.unshift({
        id: target.id,
        label: `${baseLabel} (${(target.fuseMs / 1000).toFixed(2)}s)`,
        fuseRemainingMs: preservedFuse,
        blastRadius: Math.round(target.blastRadius * stasisBonus),
        damage: Math.round(target.damage * stasisBonus * caughtDmgMult * (target.isEnemyThrown ? 2.4 : 1)),
        isDoomsday: target.isDoomsday,
        kind: target.kind ?? (target.isDoomsday ? 'doomsday' : target.isEnemyThrown ? 'goblin_grenade' : 'dynamite'),
        capturedFromEnemy: Boolean(target.isEnemyThrown),
        temperatureC: target.temperatureC ?? (target.isDoomsday ? 1850 : 440),
        preservedVx: Math.round(target.vx),
        preservedVy: Math.round(target.vy),
      });

      this.ai.telemetry.stasisCaptures++;
      if (target.fuseMs < this.ai.telemetry.closestFuseCaptureMs) {
        this.ai.telemetry.closestFuseCaptureMs = Math.round(target.fuseMs);
      }
      this.grantSkillXp('trap_disarming', target.isEnemyThrown ? 28 : 16);
      this.grantSkillXp('explosives_handling', 10);
      if (skillBon.hazardCaptureMana > 0) this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + skillBon.hazardCaptureMana);
      if (skillBon.hazardCaptureHeal > 0) this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + skillBon.hazardCaptureHeal);

      this.bumpChallenge('stasis_captures', 1);
      if (target.isEnemyThrown) {
        this.ai.telemetry.enemyHazardsCaught++;
        this.bumpChallenge('hazard_catches', 1);
      }

      const mult = skillBon.viewerAndGoldMult;
      this.viewers += Math.round((target.isDoomsday ? 950000 : target.isEnemyThrown ? 145000 : 85000) * mult);
      this.favorites += Math.round((target.isDoomsday ? 74000 : 6200) * mult);

      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 30,
        text: target.isEnemyThrown ? `CAUGHT GRENADE @ ${(target.fuseMs / 1000).toFixed(2)}s!` : `FROZEN AT ${(target.fuseMs / 1000).toFixed(2)}s!`,
        color: '#22d3ee',
        life: 1.3,
      });
      this.evaluateAI();
      this.onStateSync();
      return;
    }

    // 2. Capturable enemy arcane orbs mid-flight!
    const nearbyOrbs = this.projectiles
      .filter((p) => p.fromEnemy && p.capturable && Math.hypot(p.x - this.player.x, p.y - this.player.y) <= reach)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y));

    if (nearbyOrbs.length > 0) {
      const orb = nearbyOrbs[0];
      this.projectiles = this.projectiles.filter((p) => p.id !== orb.id);
      soundEngine.playStasisSnap();
      this.stasisVault.unshift({
        id: orb.id,
        label: 'Caught Arcane Orb (0.45s)',
        fuseRemainingMs: 450 + skillBon.stasisFuseCushionMs,
        blastRadius: 120,
        damage: Math.round(145 * skillBon.hazardCaptureDmgMult),
        kind: 'arcane_orb',
        capturedFromEnemy: true,
        temperatureC: 640,
        preservedVx: Math.round(orb.vx),
        preservedVy: Math.round(orb.vy),
      });
      this.ai.telemetry.stasisCaptures++;
      this.ai.telemetry.enemyHazardsCaught++;
      this.grantSkillXp('trap_disarming', 26);
      if (skillBon.hazardCaptureMana > 0) this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + skillBon.hazardCaptureMana);
      if (skillBon.hazardCaptureHeal > 0) this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + skillBon.hazardCaptureHeal);
      this.bumpChallenge('stasis_captures', 1);
      this.bumpChallenge('hazard_catches', 1);
      this.viewers += Math.round(130000 * skillBon.viewerAndGoldMult);
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 30,
        text: 'ARCANE ORB POCKETED!',
        color: '#c084fc',
        life: 1.3,
      });
      this.evaluateAI();
      this.onStateSync();
      return;
    }

    // 3. Volatile moonshine/TNT barrels (subject to Borant Patch v4.12 on Floor 3+!)
    const barrels = this.currentRoom.barrels;
    let bestIdx = -1;
    let bestDist = reach;
    for (let i = 0; i < barrels.length; i++) {
      const d = Math.hypot(barrels[i].x - this.player.x, barrels[i].y - this.player.y);
      if (d <= bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const perm = this.inventory.canStoreLiquidHazard(this.stats.liquidPatchApplied);
      if (!perm.allowed) {
        this.ai.telemetry.liquidViolations++;
        soundEngine.playAlarm();
        this.floatingTexts.push({
          x: this.player.x,
          y: this.player.y - 28,
          text: 'BORANT PATCH: NEED EMPTY FLASK!',
          color: '#ef4444',
          life: 1.5,
        });
        this.evaluateAI();
        this.onStateSync();
        return;
      }
      const [br] = barrels.splice(bestIdx, 1);
      soundEngine.playStasisSnap();
      this.stasisVault.unshift({
        id: `barrel-${br.id}-${this.idSeq++}`,
        label: perm.usedFlask ? 'Bottled Moonshine Molotov (0.38s)' : 'Pocketed TNT Barrel (0.38s)',
        fuseRemainingMs: 380 + skillBon.stasisFuseCushionMs,
        blastRadius: Math.round(145 * skillBon.bombRadiusMult),
        damage: Math.round(185 * skillBon.bombDamageMult),
        kind: 'moonshine_barrel',
        temperatureC: 310,
      });
      this.ai.telemetry.barrelsCaught++;
      this.ai.telemetry.stasisCaptures++;
      this.grantSkillXp('trap_disarming', 20);
      this.bumpChallenge('stasis_captures', 1);
      this.floatingTexts.push({
        x: br.x,
        y: br.y - 20,
        text: perm.usedFlask ? 'BOTTLED IN FLASK!' : 'BARREL STASHED!',
        color: '#22d3ee',
        life: 1.2,
      });
      this.evaluateAI();
      this.onStateSync();
      return;
    }

    this.floatingTexts.push({ x: this.player.x, y: this.player.y - 24, text: 'NO HAZARD IN STASIS REACH!', color: '#ef4444', life: 0.8 });
  }

  public throwStasisBomb(): void {
    if (this.stasisVault.length === 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    const snap = this.stasisVault.shift()!;
    const angle = Math.atan2(this.mouseWorld.y - this.player.y, this.mouseWorld.x - this.player.x);
    const dist = Math.min(240, Math.hypot(this.mouseWorld.x - this.player.x, this.mouseWorld.y - this.player.y));

    this.liveBombs.push({
      id: snap.id,
      label: snap.label,
      x: this.player.x + Math.cos(angle) * 26,
      y: this.player.y + Math.sin(angle) * 26,
      vx: Math.cos(angle) * (dist * 2.8),
      vy: Math.sin(angle) * (dist * 2.8),
      fuseMs: snap.fuseRemainingMs,
      maxFuseMs: snap.fuseRemainingMs,
      blastRadius: snap.blastRadius,
      damage: snap.damage,
      isDoomsday: snap.isDoomsday,
      kind: snap.kind,
      temperatureC: snap.temperatureC,
    });
    this.onStateSync();
  }

  public violateHallwaySanitation(): void {
    if (this.isInSafeRoom()) {
      this.useSafeRoomRestroom();
      return;
    }
    this.stats.bladderPct = 0;
    this.ai.telemetry.sanitationViolations++;
    soundEngine.playAlarm();
    this.viewers += 450000;

    // If not in the stairwell room, remind player they can lure or spawn it near stairs!
    const hasStairsHere = Boolean(this.currentRoom.blueprint.stairwell);
    this.enemies.push({
      id: `rage-${this.idSeq++}`,
      kind: 'rage_elemental',
      name: hasStairsHere ? 'LVL 45 RAGE ELEMENTAL (LURE ONTO STAIRS!)' : 'LVL 45 RAGE ELEMENTAL (FLEE THROUGH DOORS!)',
      x: Math.min(this.graph.width - 90, this.player.x + 175),
      y: Math.max(90, this.player.y - 50),
      hp: 9999,
      maxHp: 9999,
      speed: 104,
      radius: 30,
      damage: 34,
      isRageElemental: true,
      telegraphCd: 99,
      activeTelegraph: null,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      phase2Triggered: false,
      color: '#ff3b1d',
      hitFlash: 0,
      chillTimer: 0,
      throwCd: 99,
    });

    this.dialogues.unshift({
      id: `dlg-rage-${Date.now()}`,
      speaker: 'MORDECAI',
      roleTag: 'SANITATION EMERGENCY',
      portrait: 'rage_elemental',
      text: hasStairsHere
        ? 'A Level 45 Rage Elemental materialized! Kite it directly onto this room’s Stairwell pad to dissolve it!'
        : 'A Level 45 Rage Elemental materialized! Escape through a Breach Doorway or trigger this inside the Boss Stairwell room to dissolve it!',
    });
    this.onStateSync();
  }

  public useSafeRoomRestroom(): void {
    this.stats.bladderPct = 0;
    this.stats.hp = this.stats.maxHp;
    this.stats.mana = this.stats.maxMana;
    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y - 26,
      text: 'RESTROOM USED & FULL RESTORE!',
      color: '#10b981',
      life: 1.2,
    });
    this.onStateSync();
  }

  public openLootBox(boxId: string): GearItem | null {
    const idx = this.lootBoxes.findIndex((b) => b.id === boxId);
    if (idx === -1) return null;
    const [box] = this.lootBoxes.splice(idx, 1);
    this.ai.telemetry.boxesOpened++;
    soundEngine.playAchievement();

    if (!box.item.isBoots) {
      this.equipItem(box.item);
    } else {
      this.equippedGear.push({ ...box.item, name: `${box.item.name} (In Bag - Click to Equip)` });
    }
    this.evaluateAI();
    this.onStateSync();
    return box.item;
  }

  public equipItem(item: GearItem): void {
    const cleanName = item.name.replace(' (In Bag - Click to Equip)', '');
    const existingIdx = this.equippedGear.findIndex((g) => g.id === item.id);
    const cleanItem = { ...item, name: cleanName };
    if (existingIdx >= 0) {
      this.equippedGear[existingIdx] = cleanItem;
    } else {
      this.equippedGear.unshift(cleanItem);
    }
    if (item.isBoots) {
      this.stats.bootsEquipped = !this.stats.bootsEquipped;
      this.campaign.setFlag('f1_footwear_stance', this.stats.bootsEquipped ? 'boots' : 'barefoot');
    }
    this.evaluateAI();
    this.onStateSync();
  }

  public toggleConductorHat(): void {
    this.stats.conductorHatEquipped = !this.stats.conductorHatEquipped;
    this.campaign.setFlag('f4_conductor_hat', this.stats.conductorHatEquipped);
    this.onStateSync();
  }

  public upgradePersonalSpace(): void {
    if (this.stats.personalSpaceLevel >= 2) return;
    this.stats.personalSpaceLevel++;
    this.stats.maxHp += 35;
    this.stats.hp = this.stats.maxHp;
    this.stats.maxMana += 25;
    this.stats.mana = this.stats.maxMana;
    if (this.stats.personalSpaceLevel === 2) {
      this.stasisVault.unshift({
        id: `crafted-shaped-${Date.now()}`,
        label: 'Mordecai Shaped-Charge (0.18s)',
        fuseRemainingMs: 180,
        blastRadius: 160,
        damage: 225,
      });
    }
    soundEngine.playAchievement();
    this.onStateSync();
  }

  public completeFloor3Selection(raceName: string, className: string, tattoo: ClubTattoo): void {
    this.stats.selectedRace = raceName;
    this.stats.selectedClass = className;
    this.stats.clubTattoo = tattoo;
    this.floor3NeedsSelection = false;

    if (className === 'Compensated Anarchist') {
      this.stats.cookbookUnlocked = true;
      this.lootBoxes.unshift(this.ai.mintAdaptiveBox('Silver', 'Silver Earth Class Bonus', 'STASIS_SABOTEUR'));
    }
    this.campaign.setFlag('f3_transfig_build', `${raceName} / ${className}`);
    this.campaign.setFlag('f3_club_allegiance', tattoo);
    this.campaign.setFlag('f3_cookbook_25th_unlocked', this.stats.cookbookUnlocked);
    this.skills.syncRaceCap(raceName);
    if (raceName === 'Doppelgänger Mass-Shifter') {
      this.stats.maxHp += 35;
      this.stats.hp += 35;
    }
    soundEngine.playAchievement();
    this.pushChat('SYSTEM', `Transfiguration Complete: ${raceName} • ${className}!`, true);
    this.onStateSync();
  }

  public allocateStat(key: 'str' | 'dex' | 'con' | 'int' | 'cha'): void {
    if (this.stats.unspentPoints <= 0) return;
    this.stats.unspentPoints--;
    this.stats[key] += 1;
    if (key === 'con') {
      this.stats.maxHp += 10;
      this.stats.hp += 10;
    }
    if (key === 'int') {
      this.stats.maxMana += 8;
      this.stats.mana += 8;
    }
    this.onStateSync();
  }

  private pushChat(handle: string, text: string, highlight = false): void {
    this.chatFeed.unshift({ id: `c-${this.idSeq++}`, handle, text, highlight });
    if (this.chatFeed.length > 14) this.chatFeed.pop();
  }

  private evaluateAI(): void {
    const res = this.ai.recalculateProfile(this.stats.bootsEquipped);
    if (res.newAchievements.length > 0) {
      soundEngine.playAchievement();
      this.achievements.unshift(...res.newAchievements);
    }
    if (res.newBoxes.length > 0) {
      this.lootBoxes.unshift(...res.newBoxes);
    }
    for (const c of res.newChats) {
      this.chatFeed.unshift(c);
    }
    if (this.chatFeed.length > 14) this.chatFeed.length = 14;

    if (res.unlockCookbook && !this.stats.cookbookUnlocked) {
      this.stats.cookbookUnlocked = true;
    }

    if (res.spawnAmbush && !this.isInSafeRoom()) {
      this.enemies.push({
        id: `ambush-${this.idSeq++}`,
        kind: 'goblin',
        name: 'Ratings-Booster Ambush Mob',
        x: Math.max(260, this.player.x - 140),
        y: Math.min(this.graph.height - 85, this.player.y + 100),
        hp: 75,
        maxHp: 75,
        speed: 102,
        radius: 16,
        damage: 12,
        telegraphCd: 99,
        activeTelegraph: null,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        phase2Triggered: false,
        color: '#f97316',
        hitFlash: 0,
        chillTimer: 0,
        throwCd: 4.0,
      });
    }
  }

  private damageEnemy(
    enemy: LiveEnemy,
    amount: number,
    source: 'gauntlet' | 'stomp' | 'bomb' | 'donut' | 'mongo' | 'katia_ram' | 'ally',
    interruptTelegraph = false
  ): void {
    if (enemy.isRageElemental) {
      this.floatingTexts.push({ x: enemy.x, y: enemy.y - 22, text: 'IMMUNE! KITE TO STAIRS!', color: '#ef4444', life: 0.9 });
      return;
    }

    if ((interruptTelegraph || source === 'bomb' || source === 'katia_ram') && enemy.activeTelegraph) {
      enemy.activeTelegraph = null;
      enemy.telegraphCd = 3.2;
      this.grantSkillXp('trap_disarming', 18);
      this.floatingTexts.push({
        x: enemy.x,
        y: enemy.y - 34,
        text: 'BOSS TELEGRAPH STAGGERED!',
        color: '#22d3ee',
        life: 1.1,
      });
    }

    const primalMult = this.stats.selectedRace === 'Primal' ? 1.15 : 1.0;
    const shrapnelMult = this.ai.scores.hoarderGreed >= 30 ? 1 + Math.min(0.3, this.ai.telemetry.junkItemsLooted * 0.03) : 1.0;
    const circusBonus = enemy.kind === 'magister_boss' && this.circusCluesFound >= 2 ? 1.2 : 1.0;
    const deducBonus = enemy.kind === 'ghoul_amalgam_boss' && this.deductionSolved ? 1.25 : 1.0;
    const finalDmg = Math.round(amount * primalMult * shrapnelMult * circusBonus * deducBonus);

    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.14;
    this.fx.spawnHit(enemy.x, enemy.y, source === 'bomb' ? '#fb923c' : '#f8fafc');
    if (this.stats.selectedRace === 'Frost-Touched Elemental' && (source === 'donut' || source === 'ally')) {
      enemy.chillTimer = 2.5;
      this.fx.spawnFrost(enemy.x, enemy.y);
    }

    this.floatingTexts.push({
      x: enemy.x + (Math.random() - 0.5) * 16,
      y: enemy.y - 18,
      text: `-${finalDmg}`,
      color: source === 'stomp' ? '#fbbf24' : source === 'donut' ? '#38bdf8' : '#f8fafc',
      life: 0.75,
    });

    // Multi-Phase Boss Phase 2 Enrage (< 55% HP)!
    if ((enemy.isBoss || enemy.isMiniBoss) && !enemy.phase2Triggered && enemy.hp > 0 && enemy.hp < enemy.maxHp * 0.55) {
      enemy.phase2Triggered = true;
      enemy.speed *= 1.22;
      enemy.telegraphCd = 0.4;
      soundEngine.playAlarm();
      this.floatingTexts.push({
        x: enemy.x,
        y: enemy.y - 40,
        text: '⚠ PHASE 2 OVERDRIVE!',
        color: '#ef4444',
        life: 1.5,
      });

      const gensAlive = this.getGeneratorProgress().total - this.getGeneratorProgress().destroyed;
      if (enemy.kind === 'krakaren_boss' || (enemy.kind === 'ghoul_amalgam_boss' && gensAlive > 0)) {
        const addName = enemy.kind === 'krakaren_boss' ? 'Frenzied Downline Recruit' : 'Split Festering Ghoul';
        for (const offset of [-65, 65]) {
          this.enemies.push({
            id: `add-${this.idSeq++}`,
            kind: 'goblin',
            name: addName,
            x: Math.max(90, Math.min(this.graph.width - 90, enemy.x + offset)),
            y: Math.max(90, Math.min(this.graph.height - 90, enemy.y + 50)),
            hp: 75,
            maxHp: 75,
            speed: 98,
            radius: 15,
            damage: 12,
            telegraphCd: 99,
            activeTelegraph: null,
            dashTimer: 0,
            dashVx: 0,
            dashVy: 0,
            phase2Triggered: false,
            color: '#f43f5e',
            hitFlash: 0,
            chillTimer: 0,
            throwCd: 5.0,
          });
        }
      }
    }

    // Floor 3 Doomsday trigger when Magister drops below 65% HP!
    if (this.floor === 3 && enemy.isBoss && !this.doomsdaySpawnedOnF3 && enemy.hp < enemy.maxHp * 0.65) {
      this.doomsdaySpawnedOnF3 = true;
      const core = this.currentRoom.blueprint.doomsdayCorePos ?? { x: 540, y: 310 };
      soundEngine.playAlarm();
      this.liveBombs.push({
        id: `doomsday-${Date.now()}`,
        label: '★ ARCANE DOOMSDAY CORE',
        x: core.x,
        y: core.y,
        vx: 0,
        vy: 0,
        fuseMs: this.circusCluesFound >= 2 ? 6800 : 4800,
        maxFuseMs: this.circusCluesFound >= 2 ? 6800 : 4800,
        blastRadius: 340,
        damage: 780,
        isDoomsday: true,
        kind: 'doomsday',
        temperatureC: 1850,
      });
      this.dialogues.unshift({
        id: 'doomsday-warn',
        speaker: 'MORDECAI',
        roleTag: 'CATACLYSM MELTDOWN',
        portrait: 'mordecai',
        text: 'THE SOUL-CRYSTAL REACTOR IS GOING CRITICAL! Hold [SHIFT] Reflex, sprint to the cyan core, and press [F] to freeze the blast in your Stasis Inventory before 0.0s!',
      });
    }

    if (enemy.hp <= 0) {
      this.fx.spawnDeath(enemy.x, enemy.y, enemy.color, !!(enemy.isBoss || enemy.isMiniBoss));
      this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
      this.ai.telemetry.totalKills++;
      if (source === 'stomp') this.ai.telemetry.stompKills++;
      if (source === 'bomb') this.ai.telemetry.bombKills++;
      if (source === 'donut') this.ai.telemetry.donutKills++;
      if (source === 'mongo') this.ai.telemetry.mongoKills++;
      if (this.stats.hp < this.stats.maxHp * 0.4) this.ai.telemetry.closeCallKills++;

      const crwMult = this.skills.getBonuses().viewerAndGoldMult;
      this.viewers += Math.round((enemy.isBoss ? 720000 : enemy.isMiniBoss ? 290000 : 28000) * crwMult);
      this.favorites += Math.round((enemy.isBoss ? 56000 : enemy.isMiniBoss ? 22000 : 1900) * crwMult);
      const goldDrop = Math.round(
        (enemy.isBoss ? 110 : enemy.isMiniBoss ? 55 : 12 + Math.floor(Math.random() * 14)) * crwMult,
      );
      this.spawnGroundLoot(enemy.x, enemy.y, {
        name: `${goldDrop}g Coin Pile`,
        kind: 'gold',
        amount: goldDrop,
        color: '#facc15',
        description: 'Syndicate gold coins.',
      });
      if (Math.random() < (enemy.isBoss || enemy.isMiniBoss ? 1.0 : 0.65)) {
        const roll = Math.random();
        if (roll < 0.42) {
          this.spawnGroundLoot(enemy.x, enemy.y, {
            name: 'Goblin Blast Powder',
            kind: 'powder',
            amount: 1,
            color: '#f97316',
            description: 'Coarse unstable propellant used at Carl’s Sapper Table.',
          });
        } else if (roll < 0.74) {
          this.spawnGroundLoot(enemy.x, enemy.y, {
            name: 'Empty Glass Flask',
            kind: 'flask',
            amount: 1,
            color: '#38bdf8',
            description: 'Required for alchemy potions & bottling volatile liquids.',
          });
        } else {
          const mobTrophy = this.getMobTrophyDrop(enemy.kind);
          this.spawnGroundLoot(enemy.x, enemy.y, {
            name: mobTrophy,
            kind: 'reagent',
            amount: 1,
            color: '#e2e8f0',
            description: 'Salvaged monster part. Counts as crafting parts & shrapnel.',
          });
        }
      }
      if (enemy.isBoss || enemy.isMiniBoss) {
        const potOptions: { effect: PotionEffect; name: string; color: string }[] = [
          { effect: 'troll_blood', name: 'Troll-Blood Regen Vial', color: '#34d399' },
          { effect: 'phase_step', name: 'Emergency Phase-Step Potion', color: '#22d3ee' },
          { effect: 'mana_surge', name: "Donut's Arcane Cream Elixir", color: '#c084fc' },
        ];
        const pPick = potOptions[Math.floor(Math.random() * potOptions.length)];
        this.spawnGroundLoot(enemy.x, enemy.y, {
          name: pPick.name,
          kind: 'potion',
          amount: 1,
          potionEffect: pPick.effect,
          color: pPick.color,
          description: 'Consumable vial. Press [1]/[2]/[3] or drink in Bag [I].',
        });
      }
      if (source === 'stomp') this.bumpChallenge('stomp_kills', 1);
      if (source === 'bomb') this.bumpChallenge('bomb_kills', 1);
      if (source === 'donut') this.bumpChallenge('donut_kills', 1);

      this.stats.xp += enemy.isBoss ? 130 : enemy.isMiniBoss ? 85 : 38;
      while (this.stats.xp >= this.stats.xpToNext) {
        this.stats.xp -= this.stats.xpToNext;
        this.stats.level++;
        this.stats.unspentPoints += 3;
        this.stats.xpToNext = Math.round(this.stats.xpToNext * 1.28);
        this.stats.maxHp += 14;
        this.stats.hp = this.stats.maxHp;
        this.floatingTexts.push({
          x: this.player.x,
          y: this.player.y - 38,
          text: `LEVEL ${this.stats.level}! (+3 STAT PTS)`,
          color: '#34d399',
          life: 1.4,
        });
      }

      if (enemy.isMiniBoss) {
        this.lootBoxes.unshift(this.ai.mintAdaptiveBox('Silver', `Cleared ${enemy.name}`));
        this.pushChat('ZEV [PR]', `Neighborhood Mini-Boss down! Silver Loot Box queued for your next Safe Room visit!`, true);
      }
      if (enemy.isBoss) {
        this.lootBoxes.unshift(this.ai.mintAdaptiveBox('Gold', `Defeated ${enemy.name}`));
        this.pushChat('ZEV [PR]', `FLOOR BOSS DOWN! Step onto the Stairwell—Odette wants you live in the studio!`, true);
      }

      this.evaluateAI();
      this.onStateSync();
    }
  }

  private getDoorPads(): { dir: DoorDirection; targetId: string; x: number; y: number; w: number; h: number }[] {
    const { width, height } = this.graph;
    const doors = this.currentRoom.blueprint.doors;
    const pads: { dir: DoorDirection; targetId: string; x: number; y: number; w: number; h: number }[] = [];
    if (doors.N) pads.push({ dir: 'N', targetId: doors.N, x: width / 2 - 48, y: 4, w: 96, h: 28 });
    if (doors.S) pads.push({ dir: 'S', targetId: doors.S, x: width / 2 - 48, y: height - 32, w: 96, h: 28 });
    if (doors.W) pads.push({ dir: 'W', targetId: doors.W, x: 4, y: height / 2 - 48, w: 28, h: 96 });
    if (doors.E) pads.push({ dir: 'E', targetId: doors.E, x: width - 32, y: height / 2 - 48, w: 28, h: 96 });
    return pads;
  }

  public update(rawDt: number): void {
    if (this.gameOverReason || this.victoryComplete || this.floor3NeedsSelection || this.pendingOdetteNextFloor) return;

    const timeScale = this.reflexActive ? 0.08 : 1.0;
    const dt = Math.min(0.05, rawDt) * timeScale;

    if (this.reflexActive) this.ai.telemetry.reflexDilationSeconds += rawDt;

    this.scanTimer += rawDt;
    if (this.scanTimer > 26) {
      this.showrunnerScanning = this.scanTimer < 30;
      if (this.scanTimer >= 30) this.scanTimer = 0;
    }

    this.collapseSeconds = Math.max(0, this.collapseSeconds - dt);
    if ((this.floor === 1 || this.floor === 2) && this.collapseSeconds <= 60 && !this.collapseRushActive && !this.isInSafeRoom()) {
      this.collapseRushActive = true;
      soundEngine.playAlarm();
      this.pushChat('SYSTEM_AI', '⚠ COLLAPSE RUSH! Final 60s! Stay for a Platinum Box & +2 Stat Pts or hit the Stairs!', true);
      this.onStateSync();
    }
    if (this.collapseRushActive && !this.isInSafeRoom()) {
      this.ceilingDebrisTimer -= rawDt;
      if (this.ceilingDebrisTimer <= 0) {
        this.ceilingDebrisTimer = 1.6;
        this.screenShake = Math.max(this.screenShake, 7);
        const dx = 120 + Math.random() * (this.graph.width - 240);
        const dy = 90 + Math.random() * (this.graph.height - 180);
        this.fx.spawnExplosion(dx, dy, 48, false);
      }
    }
    if (this.collapseSeconds <= 0) {
      this.gameOverReason = 'FLOOR COLLAPSED! Every crawler still on the level was crushed instantly.';
      soundEngine.playExplosion(true);
      this.onStateSync();
      return;
    }

    this.punchCd = Math.max(0, this.punchCd - rawDt * (this.reflexActive ? 0.35 : 1));
    this.stompCd = Math.max(0, this.stompCd - dt);
    this.missileCd = Math.max(0, this.missileCd - dt);
    this.bombCd = Math.max(0, this.bombCd - dt);
    this.doorCooldown = Math.max(0, this.doorCooldown - rawDt);
    this.assistCooldown = Math.max(0, this.assistCooldown - rawDt);
    this.mongo.pounceCd = Math.max(0, this.mongo.pounceCd - dt);
    this.katia.cd = Math.max(0, this.katia.cd - dt);
    this.elle.cd = Math.max(0, this.elle.cd - dt);
    this.player.attackAnim = Math.max(0, this.player.attackAnim - rawDt);
    this.player.stompAnim = Math.max(0, this.player.stompAnim - rawDt);
    this.screenShake = Math.max(0, this.screenShake - rawDt * 18);
    this.trainTrackScroll = (this.trainTrackScroll + dt * 520) % 80;
    this.animTime += dt;
    this.playerHurtFlash = Math.max(0, this.playerHurtFlash - rawDt);
    this.fx.update(dt);
    const pdx = this.player.x - this.lastPlayerPos.x;
    const pdy = this.player.y - this.lastPlayerPos.y;
    this.playerMoving = Math.hypot(pdx, pdy) > 0.05;
    this.lastPlayerPos = { x: this.player.x, y: this.player.y };
    const mdx = this.player.x - this.mongo.x;
    const mdy = this.player.y - this.mongo.y;
    if (Math.hypot(mdx, mdy) > 2) this.mongoFacing = Math.atan2(mdy, mdx);

    this.stats.phaseStepTimer = Math.max(0, this.stats.phaseStepTimer - rawDt);
    this.stats.trollRegenTimer = Math.max(0, this.stats.trollRegenTimer - rawDt);
    if (this.stats.trollRegenTimer > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + rawDt * 18);
    }
    if (this.stats.activeMealBuff && this.stats.activeMealBuff.regenPerSec > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + dt * this.stats.activeMealBuff.regenPerSec);
    }
    this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + dt * (this.isInSafeRoom() ? 24 : 7.5));
    const chTick = this.ai.tickChallenge(dt, this.isInSafeRoom(), this.floor, this.skills.getBonuses().challengeBonusSec);
    if (chTick.chatLine) {
      this.chatFeed.unshift(chTick.chatLine);
      if (this.chatFeed.length > 14) this.chatFeed.length = 14;
      this.onStateSync();
    }
    if (this.isInSafeRoom()) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + dt * 18);
    } else {
      if (!this.stats.bootsEquipped) this.ai.telemetry.barefootSeconds += dt;
      this.ai.telemetry.passiveIdleSeconds += dt;
      this.stats.bladderPct = Math.min(100, this.stats.bladderPct + dt * 0.85);
      if (this.stats.bladderPct >= 100) this.violateHallwaySanitation();
    }

    // Player Movement
    let mx = 0;
    let my = 0;
    if (this.keys.has('keyw') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('keys') || this.keys.has('arrowdown')) my += 1;
    if (this.keys.has('keya') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('keyd') || this.keys.has('arrowright')) mx += 1;
    if (mx === 0 && my === 0) { mx = this.gamepadMove.x; my = this.gamepadMove.y; }

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      const gearSpd = this.equippedGear.reduce((s, g) => s + (g.spdBonus ?? 0), 0);
      const mealSpd = this.stats.activeMealBuff?.spdBonus ?? 0;
      const barefootSpd = !this.stats.bootsEquipped && this.ai.scores.footFetishFavor >= 30 ? 26 : 0;
      const phaseMult = this.stats.phaseStepTimer > 0 ? 1.38 : 1.0;
      const moveSpeed = (200 + this.stats.dex * 2.2 + gearSpd + mealSpd + barefootSpd) * phaseMult;
      const playerDt = Math.min(0.05, rawDt) * (this.reflexActive ? 0.34 : 1.0);

      const nx = this.player.x + (mx / len) * moveSpeed * playerDt;
      const ny = this.player.y + (my / len) * moveSpeed * playerDt;
      if (!this.hitsWall(nx, this.player.y, this.player.radius)) {
        this.player.x = Math.max(18, Math.min(this.graph.width - 18, nx));
      }
      if (!this.hitsWall(this.player.x, ny, this.player.radius)) {
        this.player.y = Math.max(18, Math.min(this.graph.height - 18, ny));
      }
      if (this.player.attackAnim <= 0) {
        this.player.facingAngle = Math.atan2(my, mx);
      }
    }

    // Check Multi-Room Doorway Transitions!
    if (this.doorCooldown <= 0) {
      for (const pad of this.getDoorPads()) {
        if (
          this.player.x >= pad.x &&
          this.player.x <= pad.x + pad.w &&
          this.player.y >= pad.y &&
          this.player.y <= pad.y + pad.h
        ) {
          const { width, height } = this.graph;
          const entryPos =
            pad.dir === 'E'
              ? { x: 64, y: height / 2 }
              : pad.dir === 'W'
              ? { x: width - 64, y: height / 2 }
              : pad.dir === 'N'
              ? { x: width / 2, y: height - 64 }
              : { x: width / 2, y: 64 };
          soundEngine.playStasisSnap();
          this.enterRoom(pad.targetId, entryPos.x, entryPos.y);
          this.onStateSync();
          return;
        }
      }
    }

    // Auto-pickup Phase 5 Clues (Dark Circus / Class Guild / Iron Tangle Transit)
    const roomClue = this.currentRoom.blueprint.clue;
    if (roomClue && !this.currentRoom.clueCollected) {
      if (Math.hypot(roomClue.x - this.player.x, roomClue.y - this.player.y) < 38) {
        this.currentRoom.clueCollected = true;
        this.cluesCollected.push(roomClue);
        this.stats.gold += 25;
        soundEngine.playStasisSnap();
        if (roomClue.kind === 'circus') {
          this.circusCluesFound++;
          this.campaign.setFlag('f3_circus_sabotage_tier', Math.min(3, this.circusCluesFound));
          const note = FLOOR_CIRCUS_QUEST_STEPS[Math.min(FLOOR_CIRCUS_QUEST_STEPS.length - 1, this.circusCluesFound - 1)];
          this.pushChat('CIRCUS_QUEST', note, true);
        } else if (roomClue.kind === 'transit') {
          this.pushChat('TRANSIT_BOARD', `PINNED CLUE: ${roomClue.label} — press [M] to inspect!`, true);
        }
        this.floatingTexts.push({ x: roomClue.x, y: roomClue.y - 18, text: `CLUE: ${roomClue.label}! (+25g)`, color: '#facc15', life: 1.5 });
        this.onStateSync();
      }
    }

    // Auto-rescue Meadow Lark / Guild / Abyss Survivors once player approaches
    const roomSurv = this.currentRoom.blueprint.survivor;
    if (roomSurv && !this.currentRoom.survivorRescued) {
      if (Math.hypot(roomSurv.x - this.player.x, roomSurv.y - this.player.y) < 52 && this.enemies.length === 0) {
        this.rescueSurvivor(roomSurv.id, roomSurv.x, roomSurv.y);
      }
    }

    // Ground Loot scatter physics + tight gold coin walk-over auto-pickup
    const roomLoot = this.currentRoom.groundLoot;
    const lootDamp = Math.pow(0.02, Math.min(0.05, rawDt));
    for (let i = roomLoot.length - 1; i >= 0; i--) {
      const g = roomLoot[i];
      if (Math.hypot(g.vx, g.vy) > 1.5) {
        const nx = g.x + g.vx * Math.min(0.05, rawDt);
        const ny = g.y + g.vy * Math.min(0.05, rawDt);
        if (!this.hitsWall(nx, g.y, 10)) g.x = Math.max(26, Math.min(this.graph.width - 26, nx));
        else g.vx *= -0.4;
        if (!this.hitsWall(g.x, ny, 10)) g.y = Math.max(26, Math.min(this.graph.height - 26, ny));
        else g.vy *= -0.4;
        g.vx *= lootDamp;
        g.vy *= lootDamp;
      } else {
        g.vx = 0;
        g.vy = 0;
      }
      if (g.kind === 'gold' && Math.hypot(g.x - this.player.x, g.y - this.player.y) < 30) {
        roomLoot.splice(i, 1);
        this.collectGroundLoot(g);
      }
    }

    // Floor 4 Employee Portal
    const ep = this.currentRoom.blueprint.employeePortal;
    if (this.floor === 4 && ep && !this.portalUnlockedOnF4) {
      if (Math.hypot(this.player.x - ep.x, this.player.y - ep.y) < ep.radius + 16) {
        if (this.stats.conductorHatEquipped) {
          this.portalUnlockedOnF4 = true;
          soundEngine.playAchievement();
          this.floatingTexts.push({
            x: ep.x,
            y: ep.y - 26,
            text: 'CONDUCTOR HAT ACCEPTED -> STN #48 UNLOCKED!',
            color: '#22d3ee',
            life: 1.5,
          });
          this.pushChat('MORDECAI', 'Employee Portal activated! Head East into Station #48 and crush the Amalgam!', true);
        }
      }
    }

    // Stairwell Descent (Triggers Odette's Talk Show between Floors 1->2, 2->3, 3->4!) & Rage Elemental Dissolution
    const st = this.currentRoom.blueprint.stairwell;
    if (st) {
      const stairOpen = this.isStairwellUnlocked() || this.enemies.some((e) => e.isRageElemental);
      if (stairOpen) {
        for (const e of [...this.enemies]) {
          if (e.isRageElemental && Math.hypot(e.x - st.x, e.y - st.y) <= st.radius + e.radius) {
            this.enemies = this.enemies.filter((x) => x.id !== e.id);
            this.ai.telemetry.rageElementalsDissolved++;
            this.campaign.setFlag('f2_rage_elemental_dissolved', true);
            soundEngine.playExplosion(true);
            this.blastRings.push({ x: st.x, y: st.y, maxR: 130, life: 1, color: '#fbbf24' });
            this.floatingTexts.push({
              x: st.x,
              y: st.y - 32,
              text: 'DUNGEON LAW: ELEMENTAL DISSOLVED!',
              color: '#fbbf24',
              life: 1.6,
            });
            this.evaluateAI();
          }
        }

        if (this.isStairwellUnlocked() && Math.hypot(this.player.x - st.x, this.player.y - st.y) <= st.radius) {
          soundEngine.playAchievement();
          if ((this.floor === 1 || this.floor === 2) && this.collapseRushActive && !this.collapseRushWon) {
            this.collapseRushWon = true;
            this.stats.unspentPoints += 2;
            this.stats.gold += 65;
            this.viewers += 250000;
            this.lootBoxes.unshift(this.ai.mintAdaptiveBox('Platinum', '6-Hour Stairwell Gamble (Collapse Rush!)'));
            this.pushChat('SYSTEM_AI', 'COLLAPSE RUSH SURVIVOR! +2 Stat Pts, +65g & Platinum Box for next floor!', true);
          }
          this.floorHighlight = {
            completedFloor: this.floor,
            totalKills: this.ai.telemetry.totalKills,
            stompKills: this.ai.telemetry.stompKills,
            bombKills: this.ai.telemetry.bombKills,
            enemyHazardsCaught: this.ai.telemetry.enemyHazardsCaught,
            closestFuseMs: this.ai.telemetry.closestFuseCaptureMs,
            survivorsRescued: this.rescuedSurvivors.size,
            roomsVisited: Array.from(this.rooms.values()).filter((r) => r.visited).length,
            collapseRushWon: this.collapseRushWon,
            dominantArchetype: this.ai.getDominantArchetype(),
          };
          if (this.floor < 4) {
            this.pendingOdetteNextFloor = (this.floor + 1) as 2 | 3 | 4;
            this.onStateSync();
            return;
          } else {
            this.victoryComplete = true;
            this.onStateSync();
            return;
          }
        }
      }
    }

    // Mongo Companion AI (wall-safe follow + LOS-gated pounce!)
    this.moveTowardAvoidingWalls(this.mongo, this.player.x - 28, this.player.y + 24, Math.min(1, dt * 5.5), 12);
    if (this.mongo.pounceCd <= 0 && !this.isInSafeRoom() && this.enemies.length > 0) {
      const near = this.enemies.find(
        (e) =>
          !e.isRageElemental &&
          (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 210 ||
            Math.hypot(e.x - this.mongo.x, e.y - this.mongo.y) <= 210) &&
          this.hasLineOfSight(this.mongo.x, this.mongo.y, e.x, e.y, 8) &&
          this.hasLineOfSight(this.player.x, this.player.y, e.x, e.y, 6),
      );
      if (near) this.triggerMongoPounce(false);
    }

    // Katia Manual Morph Stance AI!
    if (this.katia.active) {
      const nearest = [...this.enemies]
        .filter((e) => !e.isRageElemental)
        .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];

      if (this.katia.stance === 'SHIELD') {
        // Interpose between Carl and nearest enemy
        const ang = nearest ? Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x) : this.player.facingAngle;
        const tx = this.player.x + Math.cos(ang) * 32;
        const ty = this.player.y + Math.sin(ang) * 32;
        this.moveTowardAvoidingWalls(this.katia, tx, ty, Math.min(1, dt * 9), 13);
      } else if (this.katia.stance === 'RAM') {
        const canRam =
          nearest &&
          this.katia.cd <= 0 &&
          !this.isInSafeRoom() &&
          this.hasLineOfSight(this.katia.x, this.katia.y, nearest.x, nearest.y, 8);
        if (canRam && nearest) {
          this.katia.cd = 1.85;
          const dx = this.katia.x - nearest.x;
          const dy = this.katia.y - nearest.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          const rx = nearest.x + (dx / d) * (nearest.radius + 16);
          const ry = nearest.y + (dy / d) * (nearest.radius + 16);
          if (!this.hitsWall(rx, ry, 13)) {
            this.katia.x = Math.max(18, Math.min(this.graph.width - 18, rx));
            this.katia.y = Math.max(18, Math.min(this.graph.height - 18, ry));
          }
          soundEngine.playStomp();
          this.blastRings.push({ x: nearest.x, y: nearest.y, maxR: 54, life: 1, color: '#94a3b8' });
          this.grantSkillXp('armor_mass_control', 8);
          this.damageEnemy(nearest, Math.round(48 * this.skills.getBonuses().katiaRamDmgMult), 'katia_ram', true);
        } else {
          this.moveTowardAvoidingWalls(this.katia, this.player.x + 28, this.player.y - 16, Math.min(1, dt * 5), 13);
        }
      } else if (this.katia.stance === 'ANCHOR') {
        // Braced artillery stance
        this.moveTowardAvoidingWalls(this.katia, this.player.x + 36, this.player.y + 24, Math.min(1, dt * 2.5), 13);
        if (nearest && this.katia.cd <= 0 && !this.isInSafeRoom() && this.hasLineOfSight(this.katia.x, this.katia.y, nearest.x, nearest.y, 4)) {
          this.katia.cd = 1.05;
          const d = Math.max(1, Math.hypot(nearest.x - this.katia.x, nearest.y - this.katia.y));
          this.projectiles.push({
            id: `katia-bolt-${this.idSeq++}`,
            x: this.katia.x,
            y: this.katia.y,
            vx: ((nearest.x - this.katia.x) / d) * 380,
            vy: ((nearest.y - this.katia.y) / d) * 380,
            damage: 26,
            color: '#cbd5e1',
            homing: false,
            life: 1.8,
          });
        }
      }
    }

    // Frost Maiden Elle Companion AI (Floor 4)
    if (this.elle.active) {
      this.moveTowardAvoidingWalls(this.elle, this.player.x - 32, this.player.y - 26, Math.min(1, dt * 4.5), 12);
      if (this.elle.cd <= 0 && !this.isInSafeRoom() && this.enemies.length > 0) {
        const target = this.enemies.find(
          (e) => !e.isRageElemental && this.hasLineOfSight(this.elle.x, this.elle.y, e.x, e.y, 4),
        );
        if (target) {
          this.elle.cd = 1.9;
          const d = Math.max(1, Math.hypot(target.x - this.elle.x, target.y - this.elle.y));
          this.projectiles.push({
            id: `elle-${this.idSeq++}`,
            x: this.elle.x,
            y: this.elle.y,
            vx: ((target.x - this.elle.x) / d) * 300,
            vy: ((target.y - this.elle.y) / d) * 300,
            damage: 24,
            color: '#67e8f9',
            homing: true,
            life: 2.0,
          });
        }
      }
    }

    // Live Bombs
    for (let i = this.liveBombs.length - 1; i >= 0; i--) {
      const b = this.liveBombs[i];
      b.x = Math.max(30, Math.min(this.graph.width - 30, b.x + b.vx * dt));
      b.y = Math.max(30, Math.min(this.graph.height - 30, b.y + b.vy * dt));
      b.vx *= Math.pow(0.08, dt);
      b.vy *= Math.pow(0.08, dt);
      b.fuseMs -= dt * 1000;
      if (b.fuseMs <= 0) {
        this.liveBombs.splice(i, 1);
        this.detonateBlast(b.x, b.y, b.blastRadius, b.damage, Boolean(b.isDoomsday), Boolean(b.isEnemyThrown));
      }
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.fromEnemy) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (this.hitsWall(p.x, p.y, 4)) {
          this.blastRings.push({ x: p.x, y: p.y, maxR: 18, life: 0.45, color: p.color });
          this.projectiles.splice(i, 1);
          continue;
        }
        if (!this.isInSafeRoom() && Math.hypot(this.player.x - p.x, this.player.y - p.y) <= this.player.radius + 9) {
          this.applyPlayerDamage(p.damage, 'Arcane Orb');
          this.projectiles.splice(i, 1);
          continue;
        }
        if (p.life <= 0) this.projectiles.splice(i, 1);
        continue;
      }
      if (p.homing && this.enemies.length > 0) {
        const target = [...this.enemies]
          .filter((e) => this.hasLineOfSight(p.x, p.y, e.x, e.y, 2))
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        if (target) {
          const desired = Math.atan2(target.y - p.y, target.x - p.x);
          const speed = Math.hypot(p.vx, p.vy);
          p.vx = p.vx * 0.86 + Math.cos(desired) * speed * 0.14;
          p.vy = p.vy * 0.86 + Math.sin(desired) * speed * 0.14;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (this.hitsWall(p.x, p.y, 4)) {
        this.blastRings.push({ x: p.x, y: p.y, maxR: 16, life: 0.4, color: p.color });
        this.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 8) {
          this.damageEnemy(e, p.damage, 'donut');
          hit = true;
          break;
        }
      }
      if (hit || p.life <= 0) this.projectiles.splice(i, 1);
    }

    // Enemies & Multi-Phase Boss Attack Telegraphs!
    const playerSafe = this.isInSafeRoom();
    const shieldMitigation = this.katia.active && this.katia.stance === 'SHIELD' ? Math.max(0.45, 0.65 - this.skills.getBonuses().katiaShieldMitigation) : 1.0;

    for (const e of this.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - rawDt);
      e.chillTimer = Math.max(0, e.chillTimer - dt);

      if (playerSafe) continue;

      // Active Boss Dash execution
      if (e.dashTimer > 0) {
        e.dashTimer -= dt;
        const nx = Math.max(40, Math.min(this.graph.width - 40, e.x + e.dashVx * dt));
        const ny = Math.max(40, Math.min(this.graph.height - 40, e.y + e.dashVy * dt));
        if (!this.isInSafeRoom(nx, ny)) {
          e.x = nx;
          e.y = ny;
        }
      } else if (e.activeTelegraph) {
        // Progress Boss Telegraph!
        e.activeTelegraph.elapsed += dt;
        if (e.activeTelegraph.elapsed >= e.activeTelegraph.duration) {
          const tel = e.activeTelegraph;
          e.activeTelegraph = null;
          e.telegraphCd = e.phase2Triggered ? 2.4 : 3.6;

          if (tel.pattern === 'charge_lane') {
            soundEngine.playStomp();
            e.dashTimer = 0.55;
            e.dashVx = Math.cos(tel.angle) * 430;
            e.dashVy = Math.sin(tel.angle) * 430;
          } else if (tel.pattern === 'tentacle_cross' || tel.pattern === 'arcane_nova') {
            soundEngine.playExplosion(false);
            const blastR = tel.pattern === 'tentacle_cross' ? 145 : 135;
            this.blastRings.push({ x: e.x, y: e.y, maxR: blastR, life: 1, color: '#ef4444' });
            if (Math.hypot(this.player.x - e.x, this.player.y - e.y) <= blastR) {
              this.applyPlayerDamage(e.damage * 1.45 * shieldMitigation, e.name);
            }
          } else if (tel.pattern === 'amalgam_leap') {
            soundEngine.playExplosion(false);
            e.x = tel.targetX;
            e.y = tel.targetY;
            this.blastRings.push({ x: e.x, y: e.y, maxR: 125, life: 1, color: '#ef4444' });
            if (Math.hypot(this.player.x - e.x, this.player.y - e.y) <= 125) {
              this.applyPlayerDamage(e.damage * 1.5 * shieldMitigation, e.name);
            }
          }
        }
      } else {
        // Normal Chase + Telegraph Cooldown Check
        const dist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
        if (e.telegraphPattern && dist < 440) {
          e.telegraphCd -= dt;
          if (e.telegraphCd <= 0) {
            e.activeTelegraph = {
              pattern: e.telegraphPattern,
              elapsed: 0,
              duration: e.phase2Triggered ? 1.15 : 1.45,
              targetX: this.player.x,
              targetY: this.player.y,
              angle: Math.atan2(this.player.y - e.y, this.player.x - e.x),
            };
          }
        }

        if (dist < 520 || e.isRageElemental) {
          const spd = e.speed * (e.chillTimer > 0 ? 0.6 : 1.0);
          const nx = e.x + ((this.player.x - e.x) / Math.max(1, dist)) * spd * dt;
          const ny = e.y + ((this.player.y - e.y) / Math.max(1, dist)) * spd * dt;
          if (!this.isInSafeRoom(nx, ny)) {
            if (!this.hitsWall(nx, e.y, e.radius * 0.7)) e.x = nx;
            if (!this.hitsWall(e.x, ny, e.radius * 0.7)) e.y = ny;
          }
        }
      }

      // Enemy-Thrown Hazards (Goblin Grenades & Capturable Arcane Orbs!)
      const eDist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (eDist < 420 && !e.activeTelegraph && !e.isRageElemental) {
        e.throwCd -= dt;
        if (e.throwCd <= 0) {
          const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
          if (e.kind === 'goblin' || e.kind === 'gobdozer_boss' || e.kind === 'hoarder_miniboss') {
            e.throwCd = 4.6 + Math.random() * 2.0;
            this.liveBombs.push({
              id: `egren-${this.idSeq++}`,
              label: 'Goblin Grenade',
              x: e.x + Math.cos(ang) * 18,
              y: e.y + Math.sin(ang) * 18,
              vx: Math.cos(ang) * Math.min(260, eDist * 1.45),
              vy: Math.sin(ang) * Math.min(260, eDist * 1.45),
              fuseMs: 1850,
              maxFuseMs: 1850,
              blastRadius: 85,
              damage: 24 + this.floor * 5,
              kind: 'goblin_grenade',
              isEnemyThrown: true,
              temperatureC: 460,
            });
          } else if (e.kind === 'revup_cultist' || e.kind === 'magister_boss' || e.kind === 'ruin_stalker') {
            e.throwCd = 4.2 + Math.random() * 1.8;
            this.projectiles.push({
              id: `eorb-${this.idSeq++}`,
              x: e.x + Math.cos(ang) * 18,
              y: e.y + Math.sin(ang) * 18,
              vx: Math.cos(ang) * 165,
              vy: Math.sin(ang) * 165,
              damage: 16 + this.floor * 3,
              color: '#c084fc',
              homing: false,
              life: 3.4,
              fromEnemy: true,
              capturable: true,
            });
          } else {
            e.throwCd = 9;
          }
        }
      }

      // Melee Contact Damage
      if (Math.hypot(this.player.x - e.x, this.player.y - e.y) <= e.radius + this.player.radius) {
        const hitMult = e.dashTimer > 0 ? 2.1 : 1.45;
        this.applyPlayerDamage(e.damage * dt * hitMult * shieldMitigation, e.name);
        if (this.gameOverReason) return;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].y -= rawDt * 28;
      this.floatingTexts[i].life -= rawDt;
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.blastRings.length - 1; i >= 0; i--) {
      this.blastRings[i].life -= rawDt * 2.4;
      if (this.blastRings[i].life <= 0) this.blastRings.splice(i, 1);
    }
  }

  private applyPlayerDamage(rawAmount: number, killerName: string): void {
    if (this.stats.phaseStepTimer > 0) return;
    const gearDef = this.equippedGear.reduce((s, g) => s + (g.defBonus ?? 0), 0);
    const mealDef = this.stats.activeMealBuff?.defBonus ?? 0;
    const skillRed = this.skills.getBonuses().extraDmgReduction;
    const dmgReduction = Math.min(0.75, (gearDef + mealDef) * 0.02 + skillRed);
    this.stats.hp -= rawAmount * (1 - dmgReduction);
    if (rawAmount > 0.5) this.grantSkillXp('armor_mass_control', 4);
    this.playerHurtFlash = 0.12;
    if (this.stats.hp <= 0) {
      this.stats.hp = 0;
      this.gameOverReason = `KILLED IN ACTION BY ${killerName.toUpperCase()}! Galactic viewers clipped your demise.`;
      soundEngine.playExplosion(true);
      this.onStateSync();
    }
  }

  private detonateBlast(x: number, y: number, radius: number, damage: number, isDoomsday: boolean, isEnemyThrown = false): void {
    soundEngine.playExplosion(isDoomsday);
    this.screenShake = isDoomsday ? 18 : 10;
    this.fx.spawnExplosion(x, y, radius, isDoomsday);
    this.blastRings.push({
      x,
      y,
      maxR: radius,
      life: 1,
      color: isDoomsday ? '#22d3ee' : '#f97316',
    });

    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this.damageEnemy(e, damage, 'bomb', true);
      }
    }
    this.damageCurrentGenerator(x, y, radius + 26, damage);

    const barrels = this.currentRoom.barrels;
    for (let i = barrels.length - 1; i >= 0; i--) {
      const br = barrels[i];
      if (Math.hypot(br.x - x, br.y - y) <= radius) {
        barrels.splice(i, 1);
        this.detonateBlast(br.x, br.y, 115, 115, false);
      }
    }
    this.smashCratesInRadius(x, y, radius);

    if (isEnemyThrown && !this.isInSafeRoom() && Math.hypot(this.player.x - x, this.player.y - y) < radius) {
      const guard = 1 - this.skills.getBonuses().selfBlastGuard;
      this.applyPlayerDamage(damage * guard, 'Goblin Grenade');
    }

    if (isDoomsday && !this.isInSafeRoom() && Math.hypot(this.player.x - x, this.player.y - y) < radius) {
      const hasJacket = this.equippedGear.some((g) => g.id === 'trollskin_jacket');
      if (!hasJacket && this.enemies.some((e) => e.isBoss)) {
        this.stats.hp = Math.max(12, this.stats.hp - 75);
      }
    }
  }

  private hitsWall(x: number, y: number, r: number): boolean {
    for (const w of this.currentRoom.blueprint.walls) {
      const cx = Math.max(w.x, Math.min(x, w.x + w.w));
      const cy = Math.max(w.y, Math.min(y, w.y + w.h));
      if (Math.hypot(x - cx, y - cy) < r) return true;
    }
    return false;
  }

  /** Liang-Barsky segment-vs-AABB intersection check against all interior walls in the active room. */
  public hasLineOfSight(x1: number, y1: number, x2: number, y2: number, pad = 6): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    for (const w of this.currentRoom.blueprint.walls) {
      const minX = w.x - pad;
      const maxX = w.x + w.w + pad;
      const minY = w.y - pad;
      const maxY = w.y + w.h + pad;
      let t0 = 0;
      let t1 = 1;
      const checks: [number, number][] = [
        [-dx, x1 - minX],
        [dx, maxX - x1],
        [-dy, y1 - minY],
        [dy, maxY - y1],
      ];
      let blocked = true;
      for (const [p, q] of checks) {
        if (Math.abs(p) < 1e-6) {
          if (q < 0) {
            blocked = false;
            break;
          }
        } else {
          const r = q / p;
          if (p < 0) {
            if (r > t1) {
              blocked = false;
              break;
            }
            if (r > t0) t0 = r;
          } else {
            if (r < t0) {
              blocked = false;
              break;
            }
            if (r < t1) t1 = r;
          }
        }
      }
      if (blocked && t0 <= t1) return false;
    }
    return true;
  }

  /** Wall-safe companion follow stepper with X/Y sliding and far-distance leash snap. */
  private moveTowardAvoidingWalls(
    pos: { x: number; y: number },
    tx: number,
    ty: number,
    lerpFactor: number,
    radius = 12,
  ): void {
    const dist = Math.hypot(tx - pos.x, ty - pos.y);
    if (dist > 460 && !this.hitsWall(tx, ty, radius)) {
      pos.x = Math.max(18, Math.min(this.graph.width - 18, tx));
      pos.y = Math.max(18, Math.min(this.graph.height - 18, ty));
      return;
    }
    const nx = pos.x + (tx - pos.x) * lerpFactor;
    const ny = pos.y + (ty - pos.y) * lerpFactor;
    if (!this.hitsWall(nx, pos.y, radius)) {
      pos.x = Math.max(18, Math.min(this.graph.width - 18, nx));
    }
    if (!this.hitsWall(pos.x, ny, radius)) {
      pos.y = Math.max(18, Math.min(this.graph.height - 18, ny));
    }
  }

  private getMobTrophyDrop(kind: string): string {
    if (kind === 'goblin' || kind === 'gobdozer_boss' || kind === 'hoarder_miniboss') return 'Goblin Fuse Coil';
    if (kind === 'meth_llama') return 'Llama Wool Tuft';
    if (kind === 'revup_cultist' || kind === 'juicer_miniboss' || kind === 'krakaren_boss') return 'Moonshine Distillate';
    if (kind === 'magister_boss' || kind === 'ruin_stalker' || kind === 'circus_miniboss') return 'Soul-Crystal Shard';
    return 'Clockwork Scrap Gear';
  }

  private spawnGroundLoot(
    x: number,
    y: number,
    spec: Omit<GroundLootItem, 'id' | 'x' | 'y' | 'vx' | 'vy'>,
  ): void {
    const ang = Math.random() * Math.PI * 2;
    const spd = 85 + Math.random() * 105;
    const sx = Math.max(28, Math.min(this.graph.width - 28, x));
    const sy = Math.max(28, Math.min(this.graph.height - 28, y));
    this.currentRoom.groundLoot.push({
      ...spec,
      id: `loot-${this.idSeq++}`,
      x: sx,
      y: sy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
    });
  }

  private collectGroundLoot(item: GroundLootItem): void {
    if (item.kind === 'gold') {
      this.stats.gold += item.amount;
      this.floatingTexts.push({ x: item.x, y: item.y - 16, text: `+${item.amount}g`, color: '#facc15', life: 0.95 });
    } else if (item.kind === 'powder') {
      this.inventory.addItem({
        id: GOBLIN_POWDER_ID,
        name: 'Goblin Blast Powder',
        category: 'reagent',
        count: item.amount,
        description: item.description ?? 'Coarse unstable propellant used at Carl’s Sapper Table.',
      });
      this.floatingTexts.push({
        x: item.x,
        y: item.y - 18,
        text: `+${item.amount} Blast Powder (Craft)`,
        color: '#fb923c',
        life: 1.15,
      });
    } else if (item.kind === 'flask') {
      this.inventory.addItem({
        id: EMPTY_FLASK_ID,
        name: 'Empty Glass Flask',
        category: 'flask',
        count: item.amount,
        description: item.description ?? 'Required to bottle volatile liquids & brew potions.',
      });
      this.ai.telemetry.flasksCollected += item.amount;
      this.floatingTexts.push({
        x: item.x,
        y: item.y - 18,
        text: `+${item.amount} Empty Flask (Craft)`,
        color: '#38bdf8',
        life: 1.15,
      });
    } else if (item.kind === 'potion' && item.potionEffect) {
      this.inventory.addPotion(item.potionEffect, item.amount);
      const key = item.potionEffect === 'phase_step' ? '1' : item.potionEffect === 'troll_blood' ? '2' : '3';
      this.floatingTexts.push({
        x: item.x,
        y: item.y - 18,
        text: `+${item.amount} ${item.name} [${key}]`,
        color: item.color,
        life: 1.25,
      });
    } else {
      // 'junk' or 'reagent' trophy both fuel Dungeon Junk crafting & hoarder shrapnel
      this.ai.telemetry.junkItemsLooted += item.amount;
      this.inventory.addJunkPickup(item.name);
      this.floatingTexts.push({
        x: item.x,
        y: item.y - 18,
        text: `+LOOTED: ${item.name}`,
        color: '#cbd5e1',
        life: 1.1,
      });
    }
    this.evaluateAI();
  }

  private smashCratesInRadius(x: number, y: number, radius: number): boolean {
    let smashedAny = false;
    for (const poi of this.currentRoom.pois) {
      if (poi.kind !== 'supply_crates' || poi.looted) continue;
      if (Math.hypot(poi.x - x, poi.y - y) <= radius + 24) {
        this.openPoi(poi);
        smashedAny = true;
      }
    }
    return smashedAny;
  }

  private openPoi(poi: WorldInterestPointDef): { acted: boolean; openedCrafting?: boolean } {
    if (poi.kind === 'field_workbench') {
      this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: 'OPENING CRAFTING BENCH', color: '#38bdf8', life: 0.9 });
      return { acted: true, openedCrafting: true };
    }
    if (poi.looted) return { acted: false };

    poi.looted = true;
    soundEngine.playStasisSnap();
    this.blastRings.push({ x: poi.x, y: poi.y, maxR: 42, life: 0.65, color: '#facc15' });

    if (poi.kind === 'loot_chest') {
      const gAmt = 22 + this.floor * 12 + Math.floor(Math.random() * 18);
      const isPowder = Math.random() < 0.55;
      this.spawnGroundLoot(poi.x, poi.y, { name: `${gAmt}g Chest Coins`, kind: 'gold', amount: gAmt, color: '#facc15' });
      this.spawnGroundLoot(poi.x, poi.y, {
        name: isPowder ? 'Goblin Blast Powder' : 'Empty Glass Flask',
        kind: isPowder ? 'powder' : 'flask',
        amount: 1,
        color: isPowder ? '#f97316' : '#38bdf8',
      });
      if (Math.random() < 0.4) {
        this.spawnGroundLoot(poi.x, poi.y, {
          name: 'Troll-Blood Regen Vial',
          kind: 'potion',
          amount: 1,
          potionEffect: 'troll_blood',
          color: '#34d399',
        });
      }
      if (Math.random() < 0.3) {
        soundEngine.playAchievement();
        this.lootBoxes.unshift(this.ai.mintAdaptiveBox('Bronze', `Opened ${poi.name}`));
        this.pushChat('SYSTEM_AI', `Opened [${poi.name}]! Bonus Bronze Sponsor Box queued in Safe Room.`, true);
      }
      this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: `OPENED: ${poi.name}!`, color: '#facc15', life: 1.25 });
    } else if (poi.kind === 'supply_crates') {
      const gAmt = 10 + this.floor * 5;
      const isFlask = Math.random() < 0.5;
      this.spawnGroundLoot(poi.x, poi.y, { name: `${gAmt}g Ration Coins`, kind: 'gold', amount: gAmt, color: '#facc15' });
      this.spawnGroundLoot(poi.x, poi.y, {
        name: isFlask ? 'Empty Glass Flask' : 'Iron Crate Splinter',
        kind: isFlask ? 'flask' : 'junk',
        amount: 1,
        color: isFlask ? '#38bdf8' : '#cbd5e1',
      });
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 12);
      this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: 'CRATE SMASHED! (+12 HP)', color: '#34d399', life: 1.15 });
    } else if (poi.kind === 'rubble_stash') {
      this.spawnGroundLoot(poi.x, poi.y, { name: 'Goblin Blast Powder', kind: 'powder', amount: 1, color: '#f97316' });
      this.spawnGroundLoot(poi.x, poi.y, { name: 'Crushed Brick Rebar', kind: 'junk', amount: 1, color: '#cbd5e1' });
      this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: 'RUBBLE SCAVENGED!', color: '#cbd5e1', life: 1.1 });
      this.pushChat('SYSTEM_AI', 'Digging through literal trash again, Carl? Charming.', false);
    } else if (poi.kind === 'broadcast_beacon') {
      this.viewers += 35000;
      this.favorites += 2800;
      this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + 25);
      this.spawnGroundLoot(poi.x, poi.y, { name: 'Sponsor Signal Fuse', kind: 'powder', amount: 1, color: '#22d3ee' });
      this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: 'LIVE POSE! +35K VIEWERS +25 MANA', color: '#22d3ee', life: 1.4 });
      this.pushChat('ZEV [PR]', 'Beacon hit! Audience clipped that angle — +35k Viewers & sponsor powder dropped!', true);
    } else if (poi.kind === 'moonshine_tap') {
      if (this.inventory.getCount(EMPTY_FLASK_ID) > 0) {
        this.inventory.consumeItem(EMPTY_FLASK_ID, 1);
        this.stasisVault.unshift({
          id: `hooch-${this.idSeq++}`,
          label: 'Bootleg Moonshine Bomb (0.45s)',
          fuseRemainingMs: 450,
          blastRadius: 155,
          damage: 195,
          kind: 'moonshine_barrel',
          temperatureC: 510,
        });
        this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: 'BOTTLED MOONSHINE BOMB -> [T]!', color: '#a3e635', life: 1.4 });
        this.pushChat('SYSTEM_AI', 'Bottled 195-dmg Moonshine Bomb straight into your Stasis Vault!', true);
      } else {
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 20);
        this.spawnGroundLoot(poi.x, poi.y, { name: '15g Tap Coins', kind: 'gold', amount: 15, color: '#facc15' });
        this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: '+20 HP (Need Empty Flask for Bomb)', color: '#a3e635', life: 1.35 });
      }
    } else if (poi.kind === 'crawler_pack') {
      const isPowder = Math.random() < 0.5;
      this.spawnGroundLoot(poi.x, poi.y, { name: '20g Lost Coins', kind: 'gold', amount: 20, color: '#facc15' });
      this.spawnGroundLoot(poi.x, poi.y, {
        name: isPowder ? 'Goblin Blast Powder' : 'Empty Glass Flask',
        kind: isPowder ? 'powder' : 'flask',
        amount: 1,
        color: isPowder ? '#f97316' : '#38bdf8',
      });
      if (poi.flavorText) this.pushChat('FIELD_NOTE', poi.flavorText, true);
      this.floatingTexts.push({ x: poi.x, y: poi.y - 24, text: 'PACK LOOTED! (+NOTE)', color: '#facc15', life: 1.3 });
    }

    this.evaluateAI();
    this.onStateSync();
    return { acted: true };
  }

  /** Sweep nearby ground loot OR interact with the nearest unlooted Point of Interest / Workbench. */
  public interactNearby(): { acted: boolean; openedCrafting?: boolean } {
    const lootReach = 115;
    let pickedAny = false;
    const roomLoot = this.currentRoom.groundLoot;
    for (let i = roomLoot.length - 1; i >= 0; i--) {
      const g = roomLoot[i];
      if (Math.hypot(g.x - this.player.x, g.y - this.player.y) <= lootReach) {
        roomLoot.splice(i, 1);
        this.collectGroundLoot(g);
        pickedAny = true;
      }
    }
    if (pickedAny) {
      soundEngine.playStasisSnap();
      this.onStateSync();
      return { acted: true };
    }

    const poi = this.currentRoom.pois
      .filter((p) => (p.kind === 'field_workbench' || !p.looted) && Math.hypot(p.x - this.player.x, p.y - this.player.y) <= 110)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];
    if (poi) return this.openPoi(poi);

    return { acted: false };
  }

  /** Left-click world interaction on a nearby ground loot item or POI. */
  public tryInteractAtPoint(wx: number, wy: number): { acted: boolean; openedCrafting?: boolean } {
    const clickReach = 165;
    const roomLoot = this.currentRoom.groundLoot;
    for (let i = roomLoot.length - 1; i >= 0; i--) {
      const g = roomLoot[i];
      if (Math.hypot(g.x - wx, g.y - wy) <= 44 && Math.hypot(g.x - this.player.x, g.y - this.player.y) <= clickReach) {
        roomLoot.splice(i, 1);
        this.collectGroundLoot(g);
        soundEngine.playStasisSnap();
        this.onStateSync();
        return { acted: true };
      }
    }
    const poi = this.currentRoom.pois.find(
      (p) =>
        (p.kind === 'field_workbench' || !p.looted) &&
        Math.hypot(p.x - wx, p.y - wy) <= 58 &&
        Math.hypot(p.x - this.player.x, p.y - this.player.y) <= clickReach,
    );
    if (poi) return this.openPoi(poi);
    return { acted: false };
  }

  public getRoomSummaries(): RoomNodeSummary[] {
    const pinned = this.campaign.getPinnedRoomClues();
    return this.graph.rooms.map((bp) => {
      const rt = this.rooms.get(bp.id)!;
      const clue = pinned.get(bp.id);
      return {
        id: bp.id,
        gx: bp.gx,
        gy: bp.gy,
        title: bp.title,
        kind: bp.kind,
        visited: rt.visited,
        scouted: rt.scouted || Boolean(clue),
        cleared: rt.enemies.length === 0,
        isCurrent: bp.id === this.currentRoomId,
        doors: bp.doors,
        pinnedClue: clue?.title,
      };
    });
  }

  public getNearbyPrompt(): string | null {
    const nearLoot = this.currentRoom.groundLoot.filter((g) => Math.hypot(g.x - this.player.x, g.y - this.player.y) <= 115);
    if (nearLoot.length > 0) {
      const names = nearLoot
        .slice(0, 2)
        .map((g) => g.name)
        .join(', ');
      const extra = nearLoot.length > 2 ? ` +${nearLoot.length - 2} more` : '';
      return `LOOT (${nearLoot.length}): ${names}${extra} — Press [E] or Click to Pick Up`;
    }
    const nearPoi = this.currentRoom.pois
      .filter((p) => (p.kind === 'field_workbench' || !p.looted) && Math.hypot(p.x - this.player.x, p.y - this.player.y) <= 110)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];
    if (nearPoi) {
      if (nearPoi.kind === 'field_workbench') return `CRAFT: ${nearPoi.name} — Press [E] to Craft Potions & Bombs`;
      if (nearPoi.kind === 'supply_crates') return `LOOT / SMASH: ${nearPoi.name} — Press [E] or Hit to Break Open`;
      if (nearPoi.kind === 'broadcast_beacon') return `POSE: ${nearPoi.name} — Press [E] for +35K Viewers & Reagent`;
      if (nearPoi.kind === 'moonshine_tap') return `BOTTLE: ${nearPoi.name} — Press [E] (Uses 1 Flask -> Stasis Bomb)`;
      return `OPEN: ${nearPoi.name} — Press [E] to Loot`;
    }
    if (this.currentRoom.blueprint.survivor && !this.currentRoom.survivorRescued) {
      return this.enemies.length > 0
        ? `CLEAR ENEMIES TO RESCUE ${this.currentRoom.blueprint.survivor.name.toUpperCase()}!`
        : `WALK UP TO ${this.currentRoom.blueprint.survivor.name.toUpperCase()} TO RESCUE!`;
    }
    if (this.isInSafeRoom()) {
      return 'INSIDE SAFE ROOM: Press [E] to Unbox Loot & Use Restroom';
    }
    const reach = 175 + this.skills.getBonuses().stasisGrabBonusPx;
    if (this.liveBombs.some((b) => Math.hypot(b.x - this.player.x, b.y - this.player.y) <= reach)) {
      return 'LIVE EXPLOSIVE NEARBY — Press [F] to Snap into Temporal Stasis!';
    }
    if (this.projectiles.some((p) => p.fromEnemy && p.capturable && Math.hypot(p.x - this.player.x, p.y - this.player.y) <= reach)) {
      return 'INCOMING ARCANE ORB — Press [F] to Catch Mid-Flight!';
    }
    if (this.floor === 4 && !this.portalUnlockedOnF4 && this.currentRoom.blueprint.employeePortal) {
      return 'STEP INTO CYAN EMPLOYEE PORTAL (Conductor Hat Equipped) to Unlock Station #48!';
    }
    if (this.currentRoom.blueprint.stairwell && this.isStairwellUnlocked()) {
      return 'STAIRWELL UNLOCKED — Walk onto Golden Stairwell Pad for Odette’s Studio & Next Floor!';
    }
    if (this.enemies.length === 0 && Object.keys(this.currentRoom.blueprint.doors).length > 0) {
      return 'CHAMBER CLEAR — Walk into a Glowing Cyan Breach Doorway to Explore Adjacent Rooms!';
    }
    return null;
  }

  private grantSkillXp(id: SkillId, amount: number): void {
    const res = this.skills.grantXp(id, amount, this.stats.selectedRace);
    if (res.leveledUp) {
      soundEngine.playAchievement();
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 46,
        text: res.milestoneText ? `${res.skillName.toUpperCase()} LVL ${res.newLevel}! ★` : `${res.skillName} LVL ${res.newLevel}!`,
        color: res.hitPrimal20 ? '#f472b6' : '#facc15',
        life: 1.5,
      });
      if (res.milestoneText) {
        this.pushChat('SYSTEM', `SKILL MILESTONE — ${res.skillName} Lvl ${res.newLevel}: ${res.milestoneText}`, true);
      }
    }
  }

  private bumpChallenge(metric: SponsorChallenge['metric'], amount = 1): void {
    const res = this.ai.recordChallengeProgress(metric, amount);
    if (res.completed && res.rewardBox) {
      soundEngine.playAchievement();
      this.lootBoxes.unshift(res.rewardBox);
      this.stats.gold += res.goldReward ?? 0;
      this.viewers += Math.round((res.viewerReward ?? 0) * this.skills.getBonuses().viewerAndGoldMult);
      this.grantSkillXp('crowd_work', 30);
      if (res.chatLine) this.chatFeed.unshift(res.chatLine);
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 54,
        text: `BOUNTY CLEARED! +${res.goldReward ?? 0}g`,
        color: '#facc15',
        life: 1.8,
      });
      this.evaluateAI();
      this.onStateSync();
    }
  }

  public usePotion(effect: PotionEffect): boolean {
    if (this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return false;
    if (!this.inventory.consumePotion(effect)) return false;
    this.ai.telemetry.potionsUsed++;
    soundEngine.playStasisSnap();
    if (effect === 'phase_step') {
      this.stats.phaseStepTimer = 2.2;
      this.floatingTexts.push({ x: this.player.x, y: this.player.y - 30, text: 'PHASE-STEP ACTIVE (2.2s)!', color: '#22d3ee', life: 1.2 });
    } else if (effect === 'troll_blood') {
      this.stats.trollRegenTimer = 8.0;
      this.floatingTexts.push({ x: this.player.x, y: this.player.y - 30, text: 'TROLL-BLOOD REGEN (+18/s)!', color: '#34d399', life: 1.2 });
    } else {
      this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + 65);
      this.floatingTexts.push({ x: this.player.x, y: this.player.y - 30, text: '+65 ARCANE MANA!', color: '#38bdf8', life: 1.2 });
    }
    this.evaluateAI();
    this.onStateSync();
    return true;
  }

  public prioritizeStasisBomb(id: string): void {
    const idx = this.stasisVault.findIndex((b) => b.id === id);
    if (idx <= 0) return;
    const [picked] = this.stasisVault.splice(idx, 1);
    this.stasisVault.unshift(picked);
    soundEngine.playStasisSnap();
    this.onStateSync();
  }

  public buyMeal(mealId: string): { ok: boolean; msg: string } {
    const meal = BOPCA_MEALS.find((m) => m.id === mealId);
    if (!meal) return { ok: false, msg: 'Meal not found.' };
    if (this.stats.gold < meal.costGold) return { ok: false, msg: `Need ${meal.costGold}g.` };
    this.stats.gold -= meal.costGold;
    if (this.stats.activeMealBuff?.manaBonus) {
      this.stats.maxMana = Math.max(85, this.stats.maxMana - this.stats.activeMealBuff.manaBonus);
    }
    this.stats.activeMealBuff = {
      id: meal.id,
      name: meal.name,
      description: meal.description,
      atkBonus: meal.atkBonus,
      defBonus: meal.defBonus,
      spdBonus: meal.spdBonus,
      regenPerSec: meal.regenPerSec,
      manaBonus: meal.manaBonus,
    };
    if (meal.manaBonus > 0) {
      this.stats.maxMana += meal.manaBonus;
      this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + meal.manaBonus);
    }
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 25);
    this.ai.telemetry.mealsEaten++;
    for (const npc of getBarNpcsForFloor(this.floor)) {
      if (!npc.requiresRescued || this.rescuedSurvivors.has(npc.requiresRescued)) {
        this.campaign.adjustRapport(npc.id, 1);
      }
    }
    soundEngine.playAchievement();
    this.evaluateAI();
    this.onStateSync();
    return { ok: true, msg: `Ate ${meal.name}! Buff active for Floor ${this.floor} & Bar rapport +1!` };
  }

  public adjustNpcRapport(npcId: string, delta: number): void {
    this.campaign.adjustRapport(npcId, delta);
    this.onStateSync();
  }

  public buyShopItem(itemId: string): { ok: boolean; msg: string } {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return { ok: false, msg: 'Item not found.' };
    if (!isShopItemUnlocked(item, this.stats.clubTattoo, this.ai.scores.anarchistAffinity, this.ai.scores.royalStarPower)) {
      return { ok: false, msg: item.unlockHint ?? 'Vendor locked.' };
    }
    if (this.stats.gold < item.costGold) return { ok: false, msg: `Need ${item.costGold}g.` };
    this.stats.gold -= item.costGold;

    if (item.rewardKind === 'flask') {
      this.inventory.addItem({
        id: EMPTY_FLASK_ID,
        name: 'Empty Glass Flask',
        category: 'flask',
        count: 1,
        description: 'Required to bottle volatile liquids after Borant Patch v4.12 (Floor 3+).',
      });
      this.ai.telemetry.flasksCollected++;
    } else if (item.rewardKind === 'powder') {
      this.inventory.addItem({
        id: GOBLIN_POWDER_ID,
        name: 'Goblin Blast Powder',
        category: 'reagent',
        count: 1,
        description: 'Coarse unstable propellant used at Carl’s Sapper Table.',
      });
    } else if (item.rewardKind === 'potion' && item.potionEffect) {
      this.inventory.addPotion(item.potionEffect, 1);
    } else if (item.rewardKind === 'gear' && item.gearItem) {
      this.equipItem(item.gearItem);
    } else if (item.rewardKind === 'stasis_bomb' && item.stasisBomb) {
      this.stasisVault.unshift({
        id: `shop-bomb-${this.idSeq++}`,
        ...item.stasisBomb,
      });
    } else if (item.rewardKind === 'grail_kit') {
      this.inventory.addItem({
        id: EMPTY_FLASK_ID,
        name: 'Empty Glass Flask',
        category: 'flask',
        count: 2,
        description: 'Required to bottle volatile liquids after Borant Patch v4.12 (Floor 3+).',
      });
      this.stats.hp = this.stats.maxHp;
      this.stats.mana = this.stats.maxMana;
    }

    soundEngine.playAchievement();
    this.evaluateAI();
    this.onStateSync();
    return { ok: true, msg: `Purchased ${item.name}!` };
  }

  public craftAlchemy(recipeId: string): { ok: boolean; msg: string } {
    const r = ALCHEMY_RECIPES.find((x) => x.id === recipeId);
    if (!r) return { ok: false, msg: 'Recipe missing.' };
    if (this.stats.gold < r.goldCost) return { ok: false, msg: `Need ${r.goldCost}g.` };
    if (this.inventory.getCount(EMPTY_FLASK_ID) < r.flasksNeeded) return { ok: false, msg: `Need ${r.flasksNeeded} Empty Glass Flask.` };
    if (this.inventory.getTotalJunkCount() < r.junkNeeded) return { ok: false, msg: `Need ${r.junkNeeded} Dungeon Junk.` };

    this.stats.gold -= r.goldCost;
    this.inventory.consumeItem(EMPTY_FLASK_ID, r.flasksNeeded);
    if (r.junkNeeded > 0) this.inventory.consumeAnyJunk(r.junkNeeded);
    this.inventory.addPotion(r.potionEffect, 1);
    this.ai.telemetry.craftsCompleted++;
    this.grantSkillXp('trap_disarming', 14);
    soundEngine.playAchievement();
    this.evaluateAI();
    this.onStateSync();
    return { ok: true, msg: `Brewed 1x ${r.name}!` };
  }

  public craftSapper(recipeId: string): { ok: boolean; msg: string } {
    const r = SAPPER_RECIPES.find((x) => x.id === recipeId);
    if (!r) return { ok: false, msg: 'Recipe missing.' };
    if (this.stats.gold < r.goldCost) return { ok: false, msg: `Need ${r.goldCost}g.` };
    if (this.inventory.getCount(GOBLIN_POWDER_ID) < r.powderNeeded) return { ok: false, msg: `Need ${r.powderNeeded} Goblin Blast Powder.` };
    if (this.inventory.getTotalJunkCount() < r.junkNeeded) return { ok: false, msg: `Need ${r.junkNeeded} Dungeon Junk.` };

    this.stats.gold -= r.goldCost;
    this.inventory.consumeItem(GOBLIN_POWDER_ID, r.powderNeeded);
    if (r.junkNeeded > 0) this.inventory.consumeAnyJunk(r.junkNeeded);
    const skillBon = this.skills.getBonuses();
    this.stasisVault.unshift({
      id: `craft-${r.id}-${this.idSeq++}`,
      label: `${r.name} (${(r.fuseRemainingMs / 1000).toFixed(2)}s)`,
      fuseRemainingMs: r.fuseRemainingMs + skillBon.stasisFuseCushionMs,
      blastRadius: Math.round(r.blastRadius * skillBon.bombRadiusMult),
      damage: Math.round(r.damage * skillBon.bombDamageMult),
      kind: r.kind,
      temperatureC: r.temperatureC,
    });
    this.ai.telemetry.craftsCompleted++;
    this.grantSkillXp('explosives_handling', 24);
    soundEngine.playAchievement();
    this.evaluateAI();
    this.onStateSync();
    return { ok: true, msg: `Crafted ${r.name} straight into Stasis Vault!` };
  }

  public craftFieldBandage(): { ok: boolean; msg: string } {
    if (this.inventory.getTotalJunkCount() < FIELD_BANDAGE_RECIPE.junkNeeded) {
      return { ok: false, msg: `Need ${FIELD_BANDAGE_RECIPE.junkNeeded} Dungeon Junk / Salvage.` };
    }
    this.inventory.consumeAnyJunk(FIELD_BANDAGE_RECIPE.junkNeeded);
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + FIELD_BANDAGE_RECIPE.healAmount);
    this.ai.telemetry.craftsCompleted++;
    this.grantSkillXp('trap_disarming', 10);
    soundEngine.playStasisSnap();
    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y - 26,
      text: `+${FIELD_BANDAGE_RECIPE.healAmount} HP (Bandage)`,
      color: '#34d399',
      life: 1.15,
    });
    this.evaluateAI();
    this.onStateSync();
    return { ok: true, msg: `Applied ${FIELD_BANDAGE_RECIPE.name} (+${FIELD_BANDAGE_RECIPE.healAmount} HP)!` };
  }

  public runExperimentalCraft(sel: ExperimentSelection): ExperimentOutcome {
    const camp = this.campaign.getSnapshot();
    const out = evaluateExperiment(sel, {
      floor: this.floor,
      liquidPatchApplied: this.stats.liquidPatchApplied,
      cookbookUnlocked: this.stats.cookbookUnlocked,
      flasks: this.inventory.getCount(EMPTY_FLASK_ID),
      powder: this.inventory.getCount(GOBLIN_POWDER_ID),
      junk: this.inventory.getTotalJunkCount(),
      gold: this.stats.gold,
      discoveredRecipes: camp.discoveredRecipes,
      failedCombos: camp.failedCombos,
    });
    if (!out.ok) return out;

    if (out.goldSpent > 0) this.stats.gold = Math.max(0, this.stats.gold - out.goldSpent);
    if (out.flasksSpent > 0) this.inventory.consumeItem(EMPTY_FLASK_ID, out.flasksSpent);
    if (out.powderSpent > 0) this.inventory.consumeItem(GOBLIN_POWDER_ID, out.powderSpent);
    if (out.junkSpent > 0) this.inventory.consumeAnyJunk(out.junkSpent);

    if (out.outcome === 'signature' && out.recipe) {
      const newlyDiscovered = this.campaign.recordRecipe(out.recipe.id);
      if (newlyDiscovered) {
        this.pushChat('WORKBENCH', `NEW SCHEMATIC LOGGED: ${out.recipe.name}!`, true);
      }
      if (out.bootlegViolation) {
        this.campaign.setFlag('f3_patch_v412_stance', 'bootleg_exploiter');
        this.campaign.addCensorHeat(out.censorHeatDelta);
        this.showrunnerScanning = true;
      } else if (out.compliantPatch) {
        this.campaign.setFlag('f3_patch_v412_stance', 'compliant');
      }
      this.grantSkillXp(out.recipe.category === 'stasis_bomb' ? 'explosives_handling' : 'trap_disarming', newlyDiscovered ? 32 : 16);
      soundEngine.playAchievement();
    } else if (out.outcome === 'prototype') {
      this.grantSkillXp('trap_disarming', 14);
      soundEngine.playStasisSnap();
    } else {
      this.campaign.recordFailedCombo(out.comboKey);
      this.pushChat('SYSTEM_AI', out.msg, false);
      soundEngine.playAlarm();
    }

    if (out.stasisBomb) {
      const skillBon = this.skills.getBonuses();
      this.stasisVault.unshift({
        id: `exp-${out.outcome}-${this.idSeq++}`,
        label: out.stasisBomb.label,
        fuseRemainingMs: out.stasisBomb.fuseRemainingMs + skillBon.stasisFuseCushionMs,
        blastRadius: Math.round(out.stasisBomb.blastRadius * skillBon.bombRadiusMult),
        damage: Math.round(out.stasisBomb.damage * skillBon.bombDamageMult),
        kind: out.stasisBomb.kind,
        temperatureC: out.stasisBomb.temperatureC,
      });
    }
    if (out.potionEffect) {
      this.inventory.addPotion(out.potionEffect, 1);
    }
    if (out.healHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + out.healHp);
    }
    if (out.manaBoost) {
      this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + out.manaBoost);
    }
    if (out.viewerBonus > 0) {
      this.viewers += out.viewerBonus;
    }

    this.ai.telemetry.craftsCompleted++;
    this.evaluateAI();
    this.onStateSync();
    return out;
  }

  public dismissPatchNotice(): void {
    this.corporatePatchNotice = null;
    this.onStateSync();
  }

  private getGeneratorProgress(): { destroyed: number; total: number } {
    let total = 0;
    let destroyed = 0;
    for (const r of this.rooms.values()) {
      if (r.blueprint.generator) {
        total++;
        if (r.generatorHp <= 0) destroyed++;
      }
    }
    return { destroyed, total };
  }

  private damageCurrentGenerator(x: number, y: number, reach: number, dmg: number): boolean {
    const gen = this.currentRoom.blueprint.generator;
    if (!gen || this.currentRoom.generatorHp <= 0) return false;
    if (Math.hypot(gen.x - x, gen.y - y) > reach + 32) return false;
    this.currentRoom.generatorHp = Math.max(0, this.currentRoom.generatorHp - dmg);
    this.fx.spawnHit(gen.x, gen.y, '#4ade80');
    this.floatingTexts.push({ x: gen.x, y: gen.y - 28, text: `-${dmg} GEN`, color: '#4ade80', life: 0.75 });
    if (this.currentRoom.generatorHp <= 0) {
      this.fx.spawnExplosion(gen.x, gen.y, 120, false);
      soundEngine.playExplosion(true);
      this.stats.gold += 55;
      this.viewers += 180000;
      const prog = this.getGeneratorProgress();
      this.campaign.setFlag('f4_generators_state', prog.destroyed >= prog.total ? 'both_destroyed' : 'partial');
      this.pushChat(
        'MORDECAI',
        prog.destroyed >= prog.total
          ? 'BOTH GHOUL GENERATORS DOWN! The Station #48 Amalgam cannot split or summon reinforcements!'
          : `${gen.name} destroyed! (${prog.destroyed}/${prog.total}) Destroy the other one!`,
        true,
      );
      this.onStateSync();
    }
    return true;
  }

  private rescueSurvivor(id: SurvivorId, x: number, y: number): void {
    const lore = SURVIVOR_ROSTER[id];
    this.currentRoom.survivorRescued = true;
    this.rescuedSurvivors.add(id);
    if (id === 'imani' || id === 'elle_f1') this.campaign.setFlag('f1_meadow_lark_rescued', true);
    if (id === 'brandon_chris') this.campaign.setFlag('f2_brandon_chris_rescued', true);
    if (id === 'guild_mentor') this.campaign.setFlag('f3_vex_rescued', true);
    if (id === 'abyss_crawlers') this.campaign.setFlag('f4_abyss_crawlers', true);
    this.stats.gold += lore.goldBonus;
    this.viewers += 165000;
    this.grantSkillXp('crowd_work', 24);
    soundEngine.playAchievement();
    this.floatingTexts.push({ x, y: y - 34, text: `RESCUED ${lore.name.toUpperCase()}! (+${lore.goldBonus}g)`, color: '#34d399', life: 1.7 });
    this.pushChat('SAFE_ROOM', lore.safeRoomChat, true);
    this.dialogues.unshift({
      id: `rescue-${id}`,
      speaker: lore.name.toUpperCase(),
      roleTag: lore.role.toUpperCase(),
      portrait: 'mordecai',
      text: lore.rescueLine,
    });
    this.onStateSync();
  }

  public unlockCampaignClue(clue: CampaignClue): { added: boolean; msg: string } {
    const added = this.campaign.addClue(clue);
    if (!added) {
      return { added: false, msg: `Already logged: ${clue.title}` };
    }
    if (clue.transitClue && !this.cluesCollected.some((c) => c.id === clue.id)) {
      this.cluesCollected.push({
        id: clue.id,
        kind: 'transit',
        label: clue.title,
        text: clue.summary,
        x: 0,
        y: 0,
      });
    }
    this.stats.gold += 15;
    this.viewers += 45000;
    soundEngine.playAchievement();
    this.pushChat(
      'CLUE_BOARD',
      `PINNED: ${clue.title}${clue.pinRoomId ? ' — marked on Minimap [?]' : ''}${clue.transitClue ? ' & Transit Board [M]' : ''}!`,
      true,
    );
    this.onStateSync();
    return {
      added: true,
      msg: `Clue pinned: ${clue.title} (+15g, +45k viewers)${clue.pinRoomId ? ' — look for gold [?] on your Minimap!' : ''}`,
    };
  }

  public triggerAllyAssist(): void {
    if (this.rescuedSurvivors.size === 0 || this.assistCooldown > 0 || this.gameOverReason || this.victoryComplete) return;
    this.assistCooldown = 16;
    soundEngine.playMagicMissile();
    const heal = 22 + this.rescuedSurvivors.size * 6;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
    this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + 18);
    this.fx.spawnFrost(this.player.x, this.player.y);
    this.blastRings.push({ x: this.player.x, y: this.player.y, maxR: 260, life: 1, color: '#34d399' });
    for (const e of [...this.enemies]) {
      if (!e.isRageElemental && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 270) {
        this.damageEnemy(e, 48 + this.rescuedSurvivors.size * 18, 'ally', true);
        e.chillTimer = Math.max(e.chillTimer, 2.2);
      }
    }
    this.floatingTexts.push({ x: this.player.x, y: this.player.y - 38, text: `PARTY ASSIST! (+${heal} HP)`, color: '#34d399', life: 1.4 });
    this.pushChat('PARTY_CALLIN', `Rescued survivors (${this.rescuedSurvivors.size}) answered the flare! +${heal} HP & shockwave!`, true);
    this.onStateSync();
  }

  public solveTransitDeduction(optionId: string): { ok: boolean; msg: string } {
    const opt = IRON_TANGLE_DEDUCTION_OPTIONS.find((o) => o.id === optionId);
    if (!opt) return { ok: false, msg: 'Unknown route option.' };
    if (!opt.isCorrect) return { ok: false, msg: opt.feedback };
    if (!this.deductionSolved) {
      this.deductionSolved = true;
      this.campaign.setFlag('f4_pooka_route', true);
      this.stats.gold += 65;
      this.viewers += 250000;
      this.grantSkillXp('crowd_work', 28);
      soundEngine.playAchievement();
      this.pushChat('MORDECAI', 'Express Deduction verified! Stop #436 bypass mapped and Amalgam armor exposed!', true);
      this.onStateSync();
    }
    return { ok: true, msg: opt.feedback };
  }

  public setGamepadMove(mx: number, my: number): void {
    this.gamepadMove.x = mx;
    this.gamepadMove.y = my;
  }

  public exportCloudSave(): CloudSavePayload {
    return {
      floor: this.floor,
      gold: this.stats.gold,
      level: this.stats.level,
      unspentPoints: this.stats.unspentPoints,
      str: this.stats.str,
      dex: this.stats.dex,
      con: this.stats.con,
      int: this.stats.int,
      cha: this.stats.cha,
      selectedRace: this.stats.selectedRace,
      selectedClass: this.stats.selectedClass,
      clubTattoo: this.stats.clubTattoo,
      cookbookUnlocked: this.stats.cookbookUnlocked,
      bootsEquipped: this.stats.bootsEquipped,
      conductorHatEquipped: this.stats.conductorHatEquipped,
      rescuedSurvivors: Array.from(this.rescuedSurvivors),
      equippedGear: this.equippedGear.slice(0, 12),
      heirloomUnlocked: this.stats.cookbookUnlocked || loadHeirloomLocal().cookbookInherited,
      campaignState: this.campaign.getSnapshot(),
    };
  }

  public applyCloudSave(payload: CloudSavePayload): void {
    this.loadFloor(payload.floor ?? 1, true);
    this.stats.gold = Number(payload.gold ?? 60);
    this.stats.level = Number(payload.level ?? 1);
    this.stats.unspentPoints = Number(payload.unspentPoints ?? 0);
    this.stats.str = Number(payload.str ?? 10);
    this.stats.dex = Number(payload.dex ?? 10);
    this.stats.con = Number(payload.con ?? 10);
    this.stats.int = Number(payload.int ?? 10);
    this.stats.cha = Number(payload.cha ?? 14);
    this.stats.selectedRace = payload.selectedRace ?? null;
    this.stats.selectedClass = payload.selectedClass ?? null;
    this.stats.clubTattoo = payload.clubTattoo ?? 'none';
    this.stats.cookbookUnlocked = Boolean(payload.cookbookUnlocked);
    this.stats.bootsEquipped = Boolean(payload.bootsEquipped);
    this.stats.conductorHatEquipped = Boolean(payload.conductorHatEquipped);
    this.skills.syncRaceCap(this.stats.selectedRace);
    this.equippedGear = Array.isArray(payload.equippedGear) ? payload.equippedGear : [];
    this.rescuedSurvivors = new Set(Array.isArray(payload.rescuedSurvivors) ? payload.rescuedSurvivors : []);
    this.campaign.hydrate(payload.campaignState);
    this.floor3NeedsSelection = this.floor === 3 && !this.stats.selectedClass;
    this.pushChat('CLOUD_SAVE', `Restored save: Floor ${this.floor} • Lvl ${this.stats.level} • ${this.stats.gold}g`, true);
    this.onStateSync();
  }

  public getRenderState() {
    return {
      floor: this.floor,
      roomId: this.currentRoomId,
      blueprint: this.currentRoom.blueprint,
      stairwellOpen: this.isStairwellUnlocked(),
      portalUnlocked: this.portalUnlockedOnF4,
      reflexActive: this.reflexActive,
      screenShake: this.screenShake,
      animTime: this.animTime,
      player: { ...this.player, moving: this.playerMoving, hurtFlash: this.playerHurtFlash },
      mongo: { ...this.mongo, facing: this.mongoFacing },
      katia: { ...this.katia },
      elle: { ...this.elle },
      stats: this.stats,
      equippedSlots: new Set(this.equippedGear.map((g) => g.slot)),
      enemies: this.enemies,
      barrels: this.currentRoom.barrels,
      junk: this.currentRoom.junk,
      pois: this.currentRoom.pois,
      groundLoot: this.currentRoom.groundLoot,
      bombs: this.liveBombs,
      projectiles: this.projectiles,
      blastRings: this.blastRings,
      survivorRescued: this.currentRoom.survivorRescued,
      clueCollected: this.currentRoom.clueCollected,
      generatorHp: this.currentRoom.generatorHp,
      generatorMaxHp: this.currentRoom.generatorMaxHp,
      inSafeRoom: this.isInSafeRoom(),
    };
  }

  public getSnapshot(): UIStateSnapshot {
    const obj = FLOOR_OBJECTIVES[this.floor];
    return {
      floor: this.floor,
      floorTitle: obj.title,
      floorSubtitle: obj.subtitle,
      currentRoomTitle: this.currentRoom.blueprint.title,
      mechanicHint: obj.mechanicHint,
      collapseSeconds: this.collapseSeconds,
      viewers: this.viewers,
      favorites: this.favorites,
      reflexActive: this.reflexActive,
      inSafeRoom: this.isInSafeRoom(),
      portalUnlockedOnF4: this.portalUnlockedOnF4,
      stairwellOpen: this.isStairwellUnlocked(),
      katiaUnlocked: this.katia.active,
      katiaStance: this.katia.stance,
      roomSummaries: this.getRoomSummaries(),
      stats: { ...this.stats },
      stasisVault: [...this.stasisVault],
      lootBoxes: [...this.lootBoxes],
      equippedGear: [...this.equippedGear],
      achievements: [...this.achievements],
      dialogues: [...this.dialogues],
      chatFeed: [...this.chatFeed],
      aiDirector: this.ai,
      nearbyPrompt: this.getNearbyPrompt(),
      floor3NeedsSelection: this.floor3NeedsSelection,
      pendingOdetteNextFloor: this.pendingOdetteNextFloor,
      victoryComplete: this.victoryComplete,
      gameOverReason: this.gameOverReason,
      showrunnerScanning: this.showrunnerScanning,
      skills: this.skills.getSnapshot(),
      inventory: this.inventory.getEntries(),
      activeChallenge: this.ai.activeChallenge ? { ...this.ai.activeChallenge } : null,
      corporatePatchNotice: this.corporatePatchNotice,
      rescuedSurvivors: Array.from(this.rescuedSurvivors),
      assistCooldown: this.assistCooldown,
      collapseRushActive: this.collapseRushActive,
      cluesCollected: [...this.cluesCollected],
      circusCluesFound: this.circusCluesFound,
      deductionSolved: this.deductionSolved,
      generatorsDestroyed: this.getGeneratorProgress().destroyed,
      generatorsTotal: this.getGeneratorProgress().total,
      floorHighlight: this.floorHighlight,
      campaign: this.campaign.getSnapshot(),
    };
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const { width, height } = this.graph;
    const bp = this.currentRoom.blueprint;
    const theme = bp.theme;
    ctx.save();

    if (this.screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
    }

    // 1. Background — procedural per-floor tileset + ground decals
    this.tiles.drawFloor(ctx, bp, width, height, this.animTime, this.player.x, this.player.y, this.trainTrackScroll);
    this.fx.drawDecals(ctx);
    void theme;

    // Room Label Watermark
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`SECTOR: ${bp.title.toUpperCase()}`, 44, height - 16);

    // 2. Multi-Room Breach Doorways!
    for (const pad of this.getDoorPads()) {
      const adj = this.rooms.get(pad.targetId);
      ctx.fillStyle = adj?.visited ? 'rgba(16, 185, 129, 0.28)' : 'rgba(34, 211, 238, 0.28)';
      ctx.strokeStyle = adj?.visited ? '#10b981' : '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.fillRect(pad.x, pad.y, pad.w, pad.h);
      ctx.strokeRect(pad.x, pad.y, pad.w, pad.h);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`DOOR ${pad.dir}`, pad.x + pad.w / 2, pad.y + pad.h / 2 + 3);
      ctx.textAlign = 'left';
    }

    // 3. Safe Room
    if (bp.safeRoom) {
      const sr = bp.safeRoom;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.fillRect(sr.x, sr.y, sr.w, sr.h);
      ctx.strokeRect(sr.x, sr.y, sr.w, sr.h);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(sr.label, sr.x + 10, sr.y + 20);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '10px monospace';
      ctx.fillText('NO AGGRO • PRESS [E] TO UNBOX & WC', sr.x + 10, sr.y + 36);
    }

    // 4. Employee Portal
    if (bp.employeePortal) {
      const ep = bp.employeePortal;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.radius, 0, Math.PI * 2);
      ctx.fillStyle = this.portalUnlockedOnF4 ? 'rgba(16, 185, 129, 0.25)' : 'rgba(34, 211, 238, 0.25)';
      ctx.fill();
      ctx.strokeStyle = this.portalUnlockedOnF4 ? '#10b981' : '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.portalUnlockedOnF4 ? 'STN #48 UNLOCKED!' : 'STOP #436 PORTAL', ep.x, ep.y + 4);
      ctx.textAlign = 'left';
    }

    // 5. Stairwell
    if (bp.stairwell) {
      const st = bp.stairwell;
      const stairOpen = this.isStairwellUnlocked();
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.radius, 0, Math.PI * 2);
      ctx.fillStyle = stairOpen ? 'rgba(245, 158, 11, 0.28)' : 'rgba(100, 116, 139, 0.16)';
      ctx.fill();
      ctx.strokeStyle = stairOpen ? '#f59e0b' : '#475569';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = stairOpen ? '#fde68a' : '#94a3b8';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(stairOpen ? 'STAIRWELL OPEN' : 'STAIRS LOCKED', st.x, st.y - 2);
      ctx.font = '10px monospace';
      ctx.fillText(stairOpen ? 'STEP TO DESCEND' : this.floor === 4 && !this.portalUnlockedOnF4 ? 'USE PORTAL FIRST' : 'CLEAR BOSS', st.x, st.y + 13);
      ctx.textAlign = 'left';
    }

    // 6. Boss Attack Telegraphs (Rendered on ground underneath characters!)
    for (const e of this.enemies) {
      if (!e.activeTelegraph) continue;
      const tel = e.activeTelegraph;
      const pct = Math.min(1, tel.elapsed / tel.duration);

      ctx.save();
      if (tel.pattern === 'charge_lane') {
        ctx.translate(e.x, e.y);
        ctx.rotate(tel.angle);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + pct * 0.28})`;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.fillRect(0, -34, 280, 68);
        ctx.strokeRect(0, -34, 280, 68);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.fillRect(0, -34, 280 * pct, 68);
      } else if (tel.pattern === 'tentacle_cross' || tel.pattern === 'arcane_nova') {
        const maxR = tel.pattern === 'tentacle_cross' ? 145 : 135;
        ctx.beginPath();
        ctx.arc(e.x, e.y, maxR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(e.x, e.y, maxR * pct, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.26)';
        ctx.fill();
      } else if (tel.pattern === 'amalgam_leap') {
        ctx.beginPath();
        ctx.arc(tel.targetX, tel.targetY, 125, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(tel.targetX, tel.targetY, 125 * pct, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. Walls & Subway Poles
    for (const w of bp.walls) this.tiles.drawWall(ctx, w, theme, this.animTime);

    // 8. Barrels, Interactive POIs & Ground Loot
    for (const br of this.currentRoom.barrels) this.tiles.drawBarrel(ctx, br.x, br.y, this.animTime);

    for (const poi of this.currentRoom.pois) {
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 4 + poi.x * 0.05);
      const active = poi.kind === 'field_workbench' || !poi.looted;
      ctx.save();
      ctx.translate(poi.x, poi.y);
      if (active) {
        ctx.beginPath();
        ctx.arc(0, 0, 22 + pulse * 4, 0, Math.PI * 2);
        ctx.strokeStyle = poi.kind === 'field_workbench' ? 'rgba(56,189,248,0.85)' : poi.kind === 'broadcast_beacon' ? 'rgba(34,211,238,0.85)' : 'rgba(250,204,21,0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      const pColor =
        poi.kind === 'loot_chest'
          ? poi.looted ? '#475569' : '#d97706'
          : poi.kind === 'field_workbench'
          ? '#0284c7'
          : poi.kind === 'supply_crates'
          ? poi.looted ? '#334155' : '#92400e'
          : poi.kind === 'moonshine_tap'
          ? '#65a30d'
          : poi.kind === 'broadcast_beacon'
          ? '#06b6d4'
          : '#64748b';
      ctx.fillStyle = pColor;
      ctx.fillRect(-12, -10, 24, 20);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-12, -10, 24, 20);
      if (active) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(poi.kind === 'field_workbench' ? 'CRAFT [E]' : '[E]', 0, -16);
      }
      ctx.restore();
    }

    for (const g of this.currentRoom.groundLoot) {
      const bob = Math.sin(this.animTime * 4 + g.x * 0.1) * 3;
      ctx.save();
      ctx.translate(g.x, g.y + bob);
      ctx.beginPath();
      ctx.arc(0, 0, g.kind === 'gold' ? 6 : 8, 0, Math.PI * 2);
      ctx.fillStyle = g.color;
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      if (g.kind !== 'gold' || g.amount >= 20) {
        ctx.fillStyle = 'rgba(248,250,252,0.86)';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(g.name, g.x, g.y + 18);
      }
    }

    // 8b. Phase 5 Survivors, Clues & Ghoul Generators
    const surv = bp.survivor;
    if (surv && !this.currentRoom.survivorRescued) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(surv.x, surv.y, 26 + Math.sin(this.animTime * 5) * 4, 0, Math.PI * 2);
      ctx.strokeStyle = this.enemies.length === 0 ? '#34d399' : '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(surv.x, surv.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`RESCUE: ${surv.name.toUpperCase()}`, surv.x, surv.y - 22);
      ctx.restore();
    }

    const clue = bp.clue;
    if (clue && !this.currentRoom.clueCollected) {
      ctx.save();
      ctx.translate(clue.x, clue.y + Math.sin(this.animTime * 4) * 3);
      ctx.fillStyle = clue.kind === 'circus' ? '#e879f9' : '#facc15';
      ctx.fillRect(-9, -11, 18, 22);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-9, -11, 18, 22);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`CLUE: ${clue.label}`, 0, -18);
      ctx.restore();
    }

    const gen = bp.generator;
    if (gen && this.currentRoom.generatorHp > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(gen.x, gen.y, 30, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#14532d';
      ctx.fillRect(gen.x - 20, gen.y - 20, 40, 40);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(gen.x - 10, gen.y - 10, 20, 20);
      const pct = this.currentRoom.generatorHp / Math.max(1, this.currentRoom.generatorMaxHp);
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(gen.x - 30, gen.y - 38, 60, 6);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(gen.x - 30, gen.y - 38, 60 * pct, 6);
      ctx.fillStyle = '#dcfce7';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`⚡ ${gen.name}`, gen.x, gen.y - 44);
      ctx.restore();
    }

    // 9. Companions — Katia (stance silhouettes) & Elle (ice shards)
    ctx.textAlign = 'center';
    if (this.katia.active) {
      drawKatia(ctx, this.katia.x, this.katia.y, this.animTime, this.katia.stance);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`KATIA [${this.katia.stance}]`, this.katia.x, this.katia.y - 24);
    }
    if (this.elle.active) {
      drawElle(ctx, this.elle.x, this.elle.y, this.animTime);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('ELLE', this.elle.x, this.elle.y - 24);
    }

    // 10. Mongo
    drawMongo(ctx, this.mongo.x, this.mongo.y, this.animTime, this.mongoFacing, this.mongo.pounceCd > 1.2);

    // 11. Carl (paper-doll gear) & Donut on his shoulder
    const gearSlots = new Set(this.equippedGear.map((g) => g.slot));
    drawCarl(ctx, {
      x: this.player.x,
      y: this.player.y,
      facing: this.player.facingAngle,
      t: this.animTime,
      moving: this.playerMoving,
      attackAnim: this.player.attackAnim,
      stompAnim: this.player.stompAnim,
      boots: this.stats.bootsEquipped,
      jacket: gearSlots.has('jacket'),
      gauntlets: gearSlots.has('hands'),
      kneepads: gearSlots.has('knees'),
      conductorHat: this.stats.conductorHatEquipped,
      tiara: true,
      hurtFlash: this.playerHurtFlash,
    });
    if (this.player.attackAnim > 0) {
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 38, this.player.facingAngle - 0.65, this.player.facingAngle + 0.65);
      ctx.strokeStyle = `rgba(248, 250, 252, ${Math.min(1, this.player.attackAnim * 6)})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    if (this.stats.phaseStepTimer > 0) {
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 26 + Math.sin(this.animTime * 14) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (this.stats.trollRegenTimer > 0) {
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 24, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('CARL & DONUT', this.player.x, this.player.y + 36);

    // 12. Enemies — unique silhouettes per monster kind + boss set-pieces
    for (const e of this.enemies) {
      drawEnemy(ctx, e, this.animTime);
      const bw = Math.max(36, e.radius * 2);
      const barY = e.y - e.radius - (e.isBoss ? 22 : 14);
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(e.x - bw / 2, barY, bw, 6);
      ctx.fillStyle = e.phase2Triggered || e.isRageElemental ? '#ef4444' : e.isBoss || e.isMiniBoss ? '#f59e0b' : '#22c55e';
      ctx.fillRect(e.x - bw / 2, barY, bw * Math.max(0, e.hp / e.maxHp), 6);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = e.isBoss || e.isMiniBoss || e.isRageElemental ? 'bold 11px sans-serif' : '10px sans-serif';
      ctx.fillText(e.name, e.x, barY - 5);
    }

    // 13. Live Bombs
    for (const b of this.liveBombs) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.isDoomsday ? 22 : 10, 0, Math.PI * 2);
      ctx.fillStyle = b.isDoomsday ? '#06b6d4' : b.isEnemyThrown ? '#a21caf' : '#ef4444';
      ctx.fill();
      ctx.strokeStyle = b.isEnemyThrown ? '#f0abfc' : '#fde047';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      if (this.reflexActive || b.isDoomsday) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.blastRadius, 0, Math.PI * 2);
        ctx.strokeStyle = b.isDoomsday ? 'rgba(34, 211, 238, 0.35)' : 'rgba(249, 115, 22, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`${b.isEnemyThrown ? 'CATCH ' : ''}${(b.fuseMs / 1000).toFixed(2)}s [F]`, b.x, b.y - (b.isDoomsday ? 28 : 15));
    }

    // 14. Projectiles & Rings
    for (const p of this.projectiles) {
      if (p.homing && !this.reflexActive) this.fx.spawnMissileTrail(p.x, p.y);
      const pr = p.fromEnemy && p.capturable ? 10 : 5;
      if (p.fromEnemy && p.capturable) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 15 + Math.sin(this.animTime * 12) * 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, pr, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, pr * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      if (p.fromEnemy && p.capturable && (this.reflexActive || Math.hypot(p.x - this.player.x, p.y - this.player.y) <= 185)) {
        ctx.fillStyle = '#f0abfc';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('[F] CATCH', p.x, p.y - 18);
      }
    }

    for (const r of this.blastRings) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.maxR * (1 - r.life * 0.5), 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.life);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    this.fx.drawParticles(ctx);

    // 15. Lighting pass — darkness mask with point lights
    this.fx.drawLighting(ctx, width, height, this.ambientDarkness(), this.collectLights());

    // 16. Text overlays stay readable above the darkness
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.fillStyle = ft.color;
      ctx.globalAlpha = Math.min(1, ft.life * 1.3);
      ctx.font = 'bold 12px monospace';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';

    if (this.reflexActive) this.fx.drawReflexOverlay(ctx, width, height, performance.now() / 1000);

    ctx.restore();
  }

  private ambientDarkness(): number {
    const base: Record<FloorNumber, number> = { 1: 0.5, 2: 0.32, 3: 0.18, 4: 0.38 };
    return base[this.floor] ?? 0.3;
  }

  private collectLights(): PointLight[] {
    const lights: PointLight[] = [
      { x: this.player.x, y: this.player.y, radius: 250, color: '253,230,138', intensity: 1 },
      { x: this.mongo.x, y: this.mongo.y, radius: 70, color: '45,212,191', intensity: 0.4 },
    ];
    const bp = this.currentRoom.blueprint;
    if (this.katia.active) lights.push({ x: this.katia.x, y: this.katia.y, radius: 90, color: '56,189,248', intensity: 0.5 });
    if (this.elle.active) lights.push({ x: this.elle.x, y: this.elle.y, radius: 120, color: '103,232,249', intensity: 0.7 });
    if (bp.safeRoom) {
      const sr = bp.safeRoom;
      lights.push({ x: sr.x + sr.w / 2, y: sr.y + sr.h / 2, radius: Math.max(sr.w, sr.h), color: '52,211,153', intensity: 0.8 });
    }
    if (bp.stairwell) {
      const open = this.isStairwellUnlocked();
      lights.push({ x: bp.stairwell.x, y: bp.stairwell.y, radius: open ? 170 : 90, color: open ? '245,158,11' : '100,116,139', intensity: open ? 0.9 : 0.4 });
    }
    if (bp.employeePortal) {
      lights.push({ x: bp.employeePortal.x, y: bp.employeePortal.y, radius: 140, color: '34,211,238', intensity: 0.7 + 0.2 * Math.sin(this.animTime * 3) });
    }
    for (const pad of this.getDoorPads()) {
      lights.push({ x: pad.x + pad.w / 2, y: pad.y + pad.h / 2, radius: 80, color: '34,211,238', intensity: 0.45 });
    }
    for (const b of this.liveBombs) {
      const urgency = 1 - b.fuseMs / Math.max(1, b.maxFuseMs);
      lights.push({ x: b.x, y: b.y, radius: b.isDoomsday ? 200 : 70 + urgency * 60, color: b.isDoomsday ? '34,211,238' : '239,68,68', intensity: 0.6 + 0.4 * Math.abs(Math.sin(this.animTime * (6 + urgency * 20))) });
    }
    for (const p of this.projectiles) lights.push({ x: p.x, y: p.y, radius: 46, color: '240,171,252', intensity: 0.6 });
    for (const e of this.enemies) {
      if (e.isBoss || e.isRageElemental) lights.push({ x: e.x, y: e.y, radius: e.radius * 3, color: e.isRageElemental ? '220,38,38' : '251,191,36', intensity: 0.45 });
      if (e.kind === 'shock_chomper') lights.push({ x: e.x, y: e.y, radius: 60, color: '253,224,71', intensity: 0.5 });
    }
    return lights;
  }
}
