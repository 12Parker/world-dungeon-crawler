import { SystemAIDirector } from '../ai/SystemAIDirector';
import { soundEngine } from '../audio/SoundEngine';
import { FLOOR_INTRO_DIALOGUES, FLOOR_OBJECTIVES } from '../story/StorylineData';
import type {
  AchievementAlert,
  ClubTattoo,
  CrawlerStats,
  DialogueMessage,
  DoorDirection,
  FloorNumber,
  GearItem,
  KatiaMorphStance,
  LootBox,
  OdetteChoice,
  RoomNodeSummary,
  StasisBombSnapshot,
  TunnelChatLine,
} from '../types/game';
import {
  type BarrelDef,
  type FloorGraphBlueprint,
  generateFloorGraph,
  type JunkPickupDef,
  type RoomBlueprint,
} from './FloorGenerator';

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
}

interface RuntimeRoomState {
  blueprint: RoomBlueprint;
  visited: boolean;
  scouted: boolean;
  enemies: LiveEnemy[];
  junk: JunkPickupDef[];
  barrels: BarrelDef[];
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
}

export class GameSimulation {
  public ai = new SystemAIDirector();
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
    selectedRace: null,
    selectedClass: null,
    clubTattoo: 'none',
    bootsEquipped: false,
    conductorHatEquipped: false,
    cookbookUnlocked: false,
    personalSpaceLevel: 0,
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
        selectedRace: null,
        selectedClass: null,
        clubTattoo: 'none',
        bootsEquipped: false,
        conductorHatEquipped: false,
        cookbookUnlocked: false,
        personalSpaceLevel: 0,
      };
      this.stasisVault = [
        {
          id: 'starter-stasis',
          label: 'Goblin Fuse Stick (0.35s)',
          fuseRemainingMs: 350,
          blastRadius: 105,
          damage: 95,
        },
      ];
      this.lootBoxes = [
        this.ai.mintAdaptiveBox('Bronze', 'Awakened Pet Welcome Bonus', 'ROYAL_SHOWRUNNER'),
      ];
      this.equippedGear = [];
      this.achievements = [];
      this.viewers = 12400;
      this.favorites = 840;
      this.victoryComplete = false;
      this.gameOverReason = null;
    }

    this.floor = floor;
    this.pendingOdetteNextFloor = null;
    const spawnExtraBarrels = this.ai.scores.anarchistAffinity >= 35;
    this.graph = generateFloorGraph(floor, spawnExtraBarrels);
    this.collapseSeconds = FLOOR_OBJECTIVES[floor].collapseSecondsTotal;

    this.rooms.clear();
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
        })),
        junk: [...bp.junk],
        barrels: [...bp.barrels],
      });
    }

    this.enterRoom(this.graph.startRoomId, this.graph.playerStart.x, this.graph.playerStart.y);

    this.portalUnlockedOnF4 = false;
    this.doomsdaySpawnedOnF3 = false;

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

    if (floor === 3 && !this.stats.selectedClass) {
      this.floor3NeedsSelection = true;
    }

    this.dialogues = [...FLOOR_INTRO_DIALOGUES[floor]];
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
    this.doorCooldown = 0.55;
  }

  public cycleKatiaStance(): void {
    if (!this.katia.active) return;
    const order: KatiaMorphStance[] = ['SHIELD', 'RAM', 'ANCHOR'];
    const next = order[(order.indexOf(this.katia.stance) + 1) % order.length];
    this.katia.stance = next;
    this.ai.telemetry.katiaStanceSwaps = (this.ai.telemetry.katiaStanceSwaps ?? 0) + 1;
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

  public resolveOdetteChoice(choice: OdetteChoice, nextFloor: 2 | 3 | 4): void {
    this.viewers += choice.viewerBonus;
    this.favorites += choice.favoriteBonus;
    if (choice.affinityBoost === 'anarchist') this.ai.telemetry.stasisCaptures += 1;
    if (choice.affinityBoost === 'royal') this.ai.telemetry.donutMissileCasts += 3;
    if (choice.affinityBoost === 'foot') this.ai.telemetry.stompKills += 1;

    const sponsorBox = this.ai.mintAdaptiveBox('Fan-Voted', `Odette Talk Show (${choice.rewardArchetype})`, choice.rewardArchetype);
    this.lootBoxes.unshift(sponsorBox);
    this.evaluateAI();
    this.pushChat('ODETTE_TV', choice.odetteReaction, true);
    this.loadFloor(nextFloor, false);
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
    const dmg = Math.round(22 + this.stats.str * 1.45 + gearAtk);

    let hitAny = false;
    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - hitX, e.y - hitY) <= 58 + e.radius) {
        this.damageEnemy(e, dmg, 'gauntlet');
        hitAny = true;
      }
    }
    if (hitAny) {
      this.ai.telemetry.gauntletHits++;
      this.ai.telemetry.passiveIdleSeconds = 0;
    }
  }

  public triggerBarefootStomp(): void {
    if (this.stompCd > 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    this.stompCd = 1.05;
    this.player.stompAnim = 0.35;
    this.screenShake = 6;
    soundEngine.playStomp();

    this.ai.telemetry.stompAttempts++;
    this.ai.telemetry.passiveIdleSeconds = 0;

    const barefootBonus = !this.stats.bootsEquipped ? 1.38 : 0.85;
    const classBonus = this.stats.selectedClass === 'Shoeless Pit-Crusher' ? 1.45 : 1.0;
    const radius = Math.round(82 * classBonus);
    const baseDmg = Math.round((30 + this.stats.str * 1.6) * barefootBonus);

    this.blastRings.push({
      x: this.player.x,
      y: this.player.y,
      maxR: radius,
      life: 1,
      color: this.stats.bootsEquipped ? '#94a3b8' : '#f59e0b',
    });

    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= radius + e.radius) {
        const execMult = e.hp < e.maxHp * 0.35 ? 1.65 : 1.0;
        this.damageEnemy(e, Math.round(baseDmg * execMult), 'stomp');
      }
    }
    this.evaluateAI();
  }

  public triggerDonutMissiles(): void {
    if (this.missileCd > 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    const manaCost = this.stats.selectedClass === 'Compensated Anarchist' ? 18 : 14;
    if (this.stats.mana < manaCost) return;

    this.stats.mana -= manaCost;
    this.missileCd = 0.82;
    soundEngine.playMagicMissile();

    this.ai.telemetry.donutMissileCasts++;
    this.ai.telemetry.passiveIdleSeconds = 0;

    const gearExtra = this.equippedGear.reduce((s, g) => s + (g.extraMissiles ?? 0), 0);
    const posseExtra = this.ai.scores.royalStarPower >= 35 ? 1 : 0;
    const classExtra = this.stats.selectedClass === 'Royal Court Handler & Showman' ? 2 : 0;
    const count = 2 + gearExtra + posseExtra + classExtra;

    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.32;
      const baseAngle = Math.atan2(this.mouseWorld.y - this.player.y, this.mouseWorld.x - this.player.x) + spread;
      this.projectiles.push({
        id: `mm-${this.idSeq++}`,
        x: this.player.x,
        y: this.player.y - 12,
        vx: Math.cos(baseAngle) * 330,
        vy: Math.sin(baseAngle) * 330,
        damage: Math.round(19 + this.stats.cha * 0.9 + this.stats.int * 0.8),
        color: '#38bdf8',
        homing: true,
        life: 2.4,
      });
    }
    this.evaluateAI();
  }

  public triggerMongoPounce(): void {
    if (this.mongo.pounceCd > 0 || this.enemies.length === 0) return;
    const target = [...this.enemies].sort(
      (a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y)
    )[0];
    if (!target) return;

    this.mongo.pounceCd = this.stats.selectedClass === 'Royal Court Handler & Showman' ? 1.7 : 2.7;
    this.mongo.x = target.x - 12;
    this.mongo.y = target.y + 10;
    this.ai.telemetry.mongoPounces++;
    soundEngine.playPunch();
    this.floatingTexts.push({ x: target.x, y: target.y - 24, text: 'MONGO REND!', color: '#f59e0b', life: 0.9 });
    this.damageEnemy(target, Math.round(34 + this.stats.cha * 0.8), 'mongo');
    this.evaluateAI();
  }

  public lightDynamite(): void {
    if (this.bombCd > 0 || this.gameOverReason || this.victoryComplete || this.pendingOdetteNextFloor) return;
    this.bombCd = 0.65;
    this.ai.telemetry.bombsLit++;
    this.ai.telemetry.passiveIdleSeconds = 0;

    const angle = Math.atan2(this.mouseWorld.y - this.player.y, this.mouseWorld.x - this.player.x);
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
      blastRadius: 108 + gearRad,
      damage: Math.round(90 + this.stats.int * 1.8),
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
    if (this.liveBombs.length === 0) return;
    const sorted = [...this.liveBombs].sort(
      (a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y)
    );
    const target = sorted[0];
    if (Math.hypot(target.x - this.player.x, target.y - this.player.y) > 175) {
      this.floatingTexts.push({ x: this.player.x, y: this.player.y - 24, text: 'TOO FAR TO STASIS!', color: '#ef4444', life: 0.8 });
      return;
    }

    this.liveBombs = this.liveBombs.filter((b) => b.id !== target.id);
    soundEngine.playStasisSnap();

    const stasisBonus = this.ai.scores.anarchistAffinity >= 28 ? 1.35 : 1.15;
    this.stasisVault.unshift({
      id: target.id,
      label: `${target.isDoomsday ? '★ DOOMSDAY BLAST' : 'Stasis Dynamite'} (${(target.fuseMs / 1000).toFixed(2)}s)`,
      fuseRemainingMs: Math.max(80, Math.round(target.fuseMs)),
      blastRadius: Math.round(target.blastRadius * stasisBonus),
      damage: Math.round(target.damage * stasisBonus),
      isDoomsday: target.isDoomsday,
    });

    this.ai.telemetry.stasisCaptures++;
    if (target.fuseMs < this.ai.telemetry.closestFuseCaptureMs) {
      this.ai.telemetry.closestFuseCaptureMs = Math.round(target.fuseMs);
    }
    this.viewers += target.isDoomsday ? 950000 : 85000;
    this.favorites += target.isDoomsday ? 74000 : 6200;

    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y - 30,
      text: `FROZEN AT ${(target.fuseMs / 1000).toFixed(2)}s!`,
      color: '#22d3ee',
      life: 1.3,
    });
    this.evaluateAI();
    this.onStateSync();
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
    }
    this.evaluateAI();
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
    const finalDmg = Math.round(amount * primalMult * shrapnelMult);

    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.14;
    if (this.stats.selectedRace === 'Frost-Touched Elemental' && (source === 'donut' || source === 'ally')) {
      enemy.chillTimer = 2.5;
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

      if (enemy.kind === 'krakaren_boss' || enemy.kind === 'ghoul_amalgam_boss') {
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
        fuseMs: 4800,
        maxFuseMs: 4800,
        blastRadius: 340,
        damage: 780,
        isDoomsday: true,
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
      this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
      this.ai.telemetry.totalKills++;
      if (source === 'stomp') this.ai.telemetry.stompKills++;
      if (source === 'bomb') this.ai.telemetry.bombKills++;
      if (source === 'donut') this.ai.telemetry.donutKills++;
      if (source === 'mongo') this.ai.telemetry.mongoKills++;
      if (this.stats.hp < this.stats.maxHp * 0.4) this.ai.telemetry.closeCallKills++;

      this.viewers += enemy.isBoss ? 720000 : enemy.isMiniBoss ? 290000 : 28000;
      this.favorites += enemy.isBoss ? 56000 : enemy.isMiniBoss ? 22000 : 1900;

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
    this.mongo.pounceCd = Math.max(0, this.mongo.pounceCd - dt);
    this.katia.cd = Math.max(0, this.katia.cd - dt);
    this.elle.cd = Math.max(0, this.elle.cd - dt);
    this.player.attackAnim = Math.max(0, this.player.attackAnim - rawDt);
    this.player.stompAnim = Math.max(0, this.player.stompAnim - rawDt);
    this.screenShake = Math.max(0, this.screenShake - rawDt * 18);
    this.trainTrackScroll = (this.trainTrackScroll + dt * 520) % 80;

    this.stats.mana = Math.min(this.stats.maxMana, this.stats.mana + dt * (this.isInSafeRoom() ? 24 : 7.5));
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

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      const gearSpd = this.equippedGear.reduce((s, g) => s + (g.spdBonus ?? 0), 0);
      const barefootSpd = !this.stats.bootsEquipped && this.ai.scores.footFetishFavor >= 30 ? 26 : 0;
      const moveSpeed = 200 + this.stats.dex * 2.2 + gearSpd + barefootSpd;
      const playerDt = Math.min(0.05, rawDt) * (this.reflexActive ? 0.34 : 1.0);

      const nx = this.player.x + (mx / len) * moveSpeed * playerDt;
      const ny = this.player.y + (my / len) * moveSpeed * playerDt;
      if (!this.hitsWall(nx, this.player.y, this.player.radius)) {
        this.player.x = Math.max(18, Math.min(this.graph.width - 18, nx));
      }
      if (!this.hitsWall(this.player.x, ny, this.player.radius)) {
        this.player.y = Math.max(18, Math.min(this.graph.height - 18, ny));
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

    // Auto-pickup Junk
    const roomJunk = this.currentRoom.junk;
    for (let i = roomJunk.length - 1; i >= 0; i--) {
      const j = roomJunk[i];
      if (Math.hypot(j.x - this.player.x, j.y - this.player.y) < 32) {
        roomJunk.splice(i, 1);
        this.ai.telemetry.junkItemsLooted++;
        this.floatingTexts.push({ x: j.x, y: j.y - 16, text: `+LOOTED: ${j.name}`, color: '#cbd5e1', life: 0.9 });
        this.evaluateAI();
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

    // Mongo Companion AI
    this.mongo.x += (this.player.x - 26 - this.mongo.x) * Math.min(1, dt * 5.5);
    this.mongo.y += (this.player.y + 22 - this.mongo.y) * Math.min(1, dt * 5.5);
    if (this.mongo.pounceCd <= 0 && !this.isInSafeRoom() && this.enemies.length > 0) {
      const near = this.enemies.find((e) => !e.isRageElemental && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 175);
      if (near) this.triggerMongoPounce();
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
        this.katia.x += (tx - this.katia.x) * Math.min(1, dt * 9);
        this.katia.y += (ty - this.katia.y) * Math.min(1, dt * 9);
      } else if (this.katia.stance === 'RAM') {
        if (nearest && this.katia.cd <= 0 && !this.isInSafeRoom()) {
          this.katia.cd = 1.85;
          this.katia.x = nearest.x - 16;
          this.katia.y = nearest.y;
          soundEngine.playStomp();
          this.blastRings.push({ x: nearest.x, y: nearest.y, maxR: 54, life: 1, color: '#94a3b8' });
          this.damageEnemy(nearest, 48, 'katia_ram', true);
        } else {
          this.katia.x += (this.player.x + 28 - this.katia.x) * Math.min(1, dt * 5);
          this.katia.y += (this.player.y - 16 - this.katia.y) * Math.min(1, dt * 5);
        }
      } else if (this.katia.stance === 'ANCHOR') {
        // Braced artillery stance
        this.katia.x += (this.player.x + 36 - this.katia.x) * Math.min(1, dt * 2.5);
        this.katia.y += (this.player.y + 24 - this.katia.y) * Math.min(1, dt * 2.5);
        if (nearest && this.katia.cd <= 0 && !this.isInSafeRoom()) {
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
      this.elle.x += (this.player.x - 32 - this.elle.x) * Math.min(1, dt * 4.5);
      this.elle.y += (this.player.y - 26 - this.elle.y) * Math.min(1, dt * 4.5);
      if (this.elle.cd <= 0 && !this.isInSafeRoom() && this.enemies.length > 0) {
        const target = this.enemies.find((e) => !e.isRageElemental);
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
        this.detonateBlast(b.x, b.y, b.blastRadius, b.damage, Boolean(b.isDoomsday));
      }
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.homing && this.enemies.length > 0) {
        const target = [...this.enemies].sort(
          (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)
        )[0];
        if (target) {
          const desired = Math.atan2(target.y - p.y, target.x - p.x);
          const speed = Math.hypot(p.vx, p.vy);
          p.vx = p.vx * 0.86 + Math.cos(desired) * speed * 0.14;
          p.vy = p.vy * 0.86 + Math.sin(desired) * speed * 0.14;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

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
    const shieldMitigation = this.katia.active && this.katia.stance === 'SHIELD' ? 0.65 : 1.0;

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
    const gearDef = this.equippedGear.reduce((s, g) => s + (g.defBonus ?? 0), 0);
    const dmgReduction = Math.min(0.65, gearDef * 0.02);
    this.stats.hp -= rawAmount * (1 - dmgReduction);
    if (this.stats.hp <= 0) {
      this.stats.hp = 0;
      this.gameOverReason = `KILLED IN ACTION BY ${killerName.toUpperCase()}! Galactic viewers clipped your demise.`;
      soundEngine.playExplosion(true);
      this.onStateSync();
    }
  }

  private detonateBlast(x: number, y: number, radius: number, damage: number, isDoomsday: boolean): void {
    soundEngine.playExplosion(isDoomsday);
    this.screenShake = isDoomsday ? 18 : 10;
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

    const barrels = this.currentRoom.barrels;
    for (let i = barrels.length - 1; i >= 0; i--) {
      const br = barrels[i];
      if (Math.hypot(br.x - x, br.y - y) <= radius) {
        barrels.splice(i, 1);
        this.detonateBlast(br.x, br.y, 115, 115, false);
      }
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

  public getRoomSummaries(): RoomNodeSummary[] {
    return this.graph.rooms.map((bp) => {
      const rt = this.rooms.get(bp.id)!;
      return {
        id: bp.id,
        gx: bp.gx,
        gy: bp.gy,
        title: bp.title,
        kind: bp.kind,
        visited: rt.visited,
        scouted: rt.scouted,
        cleared: rt.enemies.length === 0,
        isCurrent: bp.id === this.currentRoomId,
        doors: bp.doors,
      };
    });
  }

  public getNearbyPrompt(): string | null {
    if (this.isInSafeRoom()) {
      return 'INSIDE SAFE ROOM: Press [E] to Unbox Loot & Use Restroom';
    }
    if (this.liveBombs.some((b) => Math.hypot(b.x - this.player.x, b.y - this.player.y) <= 175)) {
      return 'LIVE EXPLOSIVE NEARBY — Press [F] to Snap into Temporal Stasis!';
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

    // 1. Background
    if (theme === 'cinderblock' || theme === 'borough_mlm') {
      ctx.fillStyle = theme === 'cinderblock' ? '#14181f' : '#161b22';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else if (theme === 'overworld_sky') {
      ctx.fillStyle = '#101923';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      for (let i = 0; i < 28; i++) {
        ctx.beginPath();
        ctx.arc((i * 137) % width, (i * 89) % height, (i % 3) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'iron_tangle_train') {
      ctx.fillStyle = '#090c10';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      for (let x = -this.trainTrackScroll; x < width; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 18);
        ctx.lineTo(x, 78);
        ctx.moveTo(x, height - 78);
        ctx.lineTo(x, height - 18);
        ctx.stroke();
      }
      ctx.fillStyle = '#1b2028';
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 3;
      ctx.fillRect(24, 84, width - 48, height - 168);
      ctx.strokeRect(24, 84, width - 48, height - 168);
    }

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
    for (const w of bp.walls) {
      if (w.kind === 'train_pole') {
        ctx.beginPath();
        ctx.arc(w.x + w.w / 2, w.y + w.h / 2, w.w / 2, 0, Math.PI * 2);
        ctx.fillStyle = '#cbd5e1';
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = w.kind === 'moonshine_vat' ? '#3b2f26' : '#28303d';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }
    }

    // 8. Barrels & Junk
    for (const br of this.currentRoom.barrels) {
      ctx.beginPath();
      ctx.arc(br.x, br.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#b91c1c';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TNT', br.x, br.y + 3);
      ctx.textAlign = 'left';
    }

    for (const j of this.currentRoom.junk) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(j.x - 5, j.y - 5, 10, 10);
      ctx.fillStyle = 'rgba(226,232,240,0.7)';
      ctx.font = '10px monospace';
      ctx.fillText(j.name, j.x + 9, j.y + 3);
    }

    // 9. Katia & Elle Companions
    if (this.katia.active) {
      ctx.beginPath();
      ctx.arc(this.katia.x, this.katia.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = this.katia.stance === 'SHIELD' ? '#38bdf8' : this.katia.stance === 'RAM' ? '#f59e0b' : '#94a3b8';
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`KATIA [${this.katia.stance}]`, this.katia.x, this.katia.y - 18);
      ctx.textAlign = 'left';
    }

    if (this.elle.active) {
      ctx.beginPath();
      ctx.arc(this.elle.x, this.elle.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#67e8f9';
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ELLE', this.elle.x, this.elle.y - 17);
      ctx.textAlign = 'left';
    }

    // 10. Mongo
    ctx.beginPath();
    ctx.arc(this.mongo.x, this.mongo.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#14b8a6';
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#99f6e4';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MONGO', this.mongo.x, this.mongo.y - 15);

    // 11. Carl & Donut
    if (this.player.stompAnim > 0) {
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 36, 0, Math.PI * 2);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#27272a';
    ctx.fill();
    ctx.strokeStyle = this.stats.bootsEquipped ? '#64748b' : '#ef4444';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (this.player.attackAnim > 0) {
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 38, this.player.facingAngle - 0.65, this.player.facingAngle + 0.65);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    const dx = this.player.x + 11;
    const dy = this.player.y - 12;
    ctx.beginPath();
    ctx.arc(dx, dy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#d97706';
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(dx - 4, dy - 12, 8, 3);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CARL & DONUT', this.player.x, this.player.y + 30);

    // 12. Enemies
    for (const e of this.enemies) {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
      ctx.fill();
      ctx.strokeStyle = e.phase2Triggered ? '#ef4444' : e.isBoss || e.isMiniBoss ? '#f59e0b' : '#0f172a';
      ctx.lineWidth = e.isBoss || e.isMiniBoss || e.isRageElemental ? 3.5 : 2;
      ctx.stroke();

      const bw = Math.max(36, e.radius * 2);
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw, 6);
      ctx.fillStyle = e.phase2Triggered || e.isRageElemental ? '#ef4444' : e.isBoss || e.isMiniBoss ? '#f59e0b' : '#22c55e';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 14, bw * Math.max(0, e.hp / e.maxHp), 6);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = e.isBoss || e.isMiniBoss || e.isRageElemental ? 'bold 11px sans-serif' : '10px sans-serif';
      ctx.fillText(e.name, e.x, e.y - e.radius - 19);
    }

    // 13. Live Bombs
    for (const b of this.liveBombs) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.isDoomsday ? 22 : 10, 0, Math.PI * 2);
      ctx.fillStyle = b.isDoomsday ? '#06b6d4' : '#ef4444';
      ctx.fill();
      ctx.strokeStyle = '#fde047';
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
      ctx.fillText(`${(b.fuseMs / 1000).toFixed(2)}s [F]`, b.x, b.y - (b.isDoomsday ? 28 : 15));
    }

    // 14. Projectiles & Rings
    for (const p of this.projectiles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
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

    for (const ft of this.floatingTexts) {
      ctx.fillStyle = ft.color;
      ctx.globalAlpha = Math.min(1, ft.life * 1.3);
      ctx.font = 'bold 12px monospace';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';

    if (this.reflexActive) {
      ctx.fillStyle = 'rgba(14, 116, 144, 0.12)';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, width - 4, height - 4);
    }

    ctx.restore();
  }
}
