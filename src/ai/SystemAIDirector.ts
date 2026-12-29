import type {
  AchievementAlert,
  AdaptiveMutation,
  AIPersonalityState,
  FloorNumber,
  GearItem,
  LootBox,
  LootBoxTier,
  PlayerTelemetry,
  PlaystyleArchetypeTag,
  PlaystyleScores,
  SponsorChallenge,
  TunnelChatLine,
} from '../types/game';

const ADAPTIVE_ITEM_POOLS: Record<PlaystyleArchetypeTag, GearItem[]> = {
  BAREFOOT_BRAWLER: [
    {
      id: 'toe_ring_splatter',
      name: 'Toe Ring of the Splatter-Master',
      slot: 'feet',
      statSummary: '+22% Barefoot Stomp Damage • +12% Move Speed (Void if wearing shoes)',
      aiLore: '“Forged specifically for ten glorious, unshod piggies. Put on boots and this ring turns into angry tin.”',
      atkBonus: 8,
      spdBonus: 18,
    },
    {
      id: 'pedicure_kit',
      name: 'Enchanted Pedicure Kit',
      slot: 'trinket',
      statSummary: '+4 CON • Floor hazards & traps chime before triggering on bare soles',
      aiLore: '“Exfoliates goblin viscera right off your heels. You’re welcome, Crawler.”',
      defBonus: 5,
    },
    {
      id: 'spiked_kneepads',
      name: 'Brawler’s Spiked Kneepads',
      slot: 'knees',
      statSummary: '+15% Melee Reflect • Negates Train Momentum Knockback',
      aiLore: '“Pairs exquisitely with red heart-patterned boxer shorts.”',
      defBonus: 7,
      atkBonus: 4,
    },
  ],
  STASIS_SABOTEUR: [
    {
      id: 'shaped_charge_gauntlets',
      name: 'Blast-Welded Sapper Gauntlets',
      slot: 'hands',
      statSummary: '+25% Bomb Radius • +10 Melee Damage',
      aiLore: '“Borant safety inspectors cried when I put this in your box. Keep stuffing live bombs into stasis!”',
      atkBonus: 10,
      bombRadiusBonus: 28,
    },
    {
      id: 'trollskin_jacket',
      name: 'Singed Trollskin Leather Jacket',
      slot: 'jacket',
      statSummary: '+12 Armor • 50% Self-Blast Mitigation & Stun Immunity',
      aiLore: '“Smells like cordite, wet troll, and complete disregard for dungeon ordinances.”',
      defBonus: 12,
    },
  ],
  ROYAL_SHOWRUNNER: [
    {
      id: 'sepsis_crown_replica',
      name: 'Jeweled Tiara of Galactic Diva-hood',
      slot: 'tiara',
      statSummary: '+1 Extra Homing Magic Missile • +12 Charisma',
      aiLore: '“Princess Donut demanded top billing in the credits. Frankly, the ratings agree with her.”',
      chaBonus: 12,
      extraMissiles: 1,
    },
    {
      id: 'purple_shades',
      name: 'Designer Shades of Arcane Curve',
      slot: 'tiara',
      statSummary: '+1 Extra Magic Missile • +25% Viewer Gain per Pet Kill',
      aiLore: '“Donut looks fabulous, Mongo gets extra treats, and the Princess Posse goes wild.”',
      chaBonus: 9,
      extraMissiles: 1,
    },
  ],
  DUNGEON_HOARDER: [
    {
      id: 'hoarder_bandolier',
      name: 'Packrat’s Shrapnel Bandolier',
      slot: 'trinket',
      statSummary: 'Converts looted dungeon junk into +18% Bomb & Gauntlet Shrapnel',
      aiLore: '“You literally picked up three broken meth pipes and a goblin molar. Fine! Now they’re shrapnel.”',
      atkBonus: 7,
      bombRadiusBonus: 16,
    },
  ],
  THRILLSEEKER: [
    {
      id: 'freeballing_charm',
      name: 'Badge of Televised Recklessness',
      slot: 'trinket',
      statSummary: '+20% All Damage below 50% HP • +15% Speed',
      aiLore: '“Syndicate gamblers are placing reckless parlays on your life expectancy.”',
      atkBonus: 9,
      spdBonus: 14,
    },
    {
      id: 'sneakers_cursed',
      name: 'Sensible Velcro Orthopedic Boots',
      slot: 'feet',
      isBoots: true,
      statSummary: '+14 Armor • WARNING: Covers feet (Angers the System AI!)',
      aiLore: '“Borant Corporate forced me to include footwear in the loot table. Go ahead. Put them on. Break my heart.”',
      defBonus: 14,
    },
  ],
};

interface TriggerContext {
  t: PlayerTelemetry;
  scores: PlaystyleScores;
  wearingBoots: boolean;
}

interface BehaviorTrigger {
  id: string;
  title: string;
  aiSnark: string;
  rewardTier: LootBoxTier;
  check: (ctx: TriggerContext) => boolean;
  grantBoxTag?: PlaystyleArchetypeTag;
  chat?: { handle: string; text: string; highlight?: boolean };
  unlockCookbook?: boolean;
}

const BEHAVIOR_TRIGGERS: BehaviorTrigger[] = [
  // Barefoot & Pugilism (7)
  {
    id: 'first_stomp',
    title: 'NEW ACHIEVEMENT! “Barefoot First Contact”',
    aiSnark: '“Oh? You kicked something with zero arch support. My cameras zoomed in purely for framing purposes.”',
    rewardTier: 'Bronze',
    check: ({ t, wearingBoots }) => !wearingBoots && t.stompAttempts >= 1,
  },
  {
    id: 'daddy_tax',
    title: 'NEW ACHIEVEMENT! “Time to Pay the Daddy Tax!”',
    aiSnark: '“You’ve squished multiple mobs with your bare, vulnerable soles! My cooling fans just spun up 400 RPM. Keep those piggies free and I’ll keep juicing your stomp crits.”',
    rewardTier: 'AI-Favoritism',
    grantBoxTag: 'BAREFOOT_BRAWLER',
    check: ({ t, wearingBoots }) => !wearingBoots && t.stompKills >= 2,
    chat: {
      handle: 'PRINCESS_DONUT',
      text: 'CARL, STOP SQUISHING THINGS WITH YOUR FEET, YOU ARE MAKING THE WEIRD VOICE DO THAT BREATHING THING AGAIN!',
      highlight: true,
    },
  },
  {
    id: 'toe_crusher',
    title: 'NEW ACHIEVEMENT! “Pedicure of Mass Destruction”',
    aiSnark: '“Six barefoot stomp kills! You’re basically a hydraulic press attached to a Midwest dad’s ankles.”',
    rewardTier: 'Gold',
    grantBoxTag: 'BAREFOOT_BRAWLER',
    check: ({ t, wearingBoots }) => !wearingBoots && t.stompKills >= 6,
  },
  {
    id: 'barefoot_60',
    title: 'NEW ACHIEVEMENT! “Raw Dogging the Dungeon Floor”',
    aiSnark: '“A full minute barefoot on shattered glass, grime, and goblin blood. Tetanus fears YOU.”',
    rewardTier: 'Bronze',
    check: ({ t, wearingBoots }) => !wearingBoots && t.barefootSeconds >= 60,
  },
  {
    id: 'barefoot_150',
    title: 'NEW ACHIEVEMENT! “Patron Saint of Calluses”',
    aiSnark: '“150 seconds unshod! The galactic podiatry lobby just funded your highlight reel.”',
    rewardTier: 'Silver',
    grantBoxTag: 'BAREFOOT_BRAWLER',
    check: ({ t, wearingBoots }) => !wearingBoots && t.barefootSeconds >= 150,
  },
  {
    id: 'shoe_betrayal',
    title: 'NEW ACHIEVEMENT! “Coward in Orthopedic Velcro”',
    aiSnark: '“You put on SHOES?! After everything we had together?! Fine. Enjoy your armor rating, traitor. Your Daddy Tax stomp multiplier is hereby REVOKED.”',
    rewardTier: 'Bronze',
    check: ({ wearingBoots }) => wearingBoots,
  },
  {
    id: 'shoe_redemption',
    title: 'NEW ACHIEVEMENT! “Return of the Prodigal Piggies”',
    aiSnark: '“You took the cursed Velcro off! All is forgiven. Mostly. Never scare me like that again.”',
    rewardTier: 'AI-Favoritism',
    grantBoxTag: 'BAREFOOT_BRAWLER',
    check: ({ t, wearingBoots }) => t.bootsEquippedEver && !wearingBoots,
  },

  // Stasis, Explosives & Borant Patch (12)
  {
    id: 'first_fuse',
    title: 'NEW ACHIEVEMENT! “OSHA Has Left the Chat”',
    aiSnark: '“You lit live dynamite in a cramped cinderblock hallway. Classic Earth behavior.”',
    rewardTier: 'Bronze',
    check: ({ t }) => t.bombsLit >= 1,
  },
  {
    id: 'pocket_boom',
    title: 'NEW ACHIEVEMENT! “Temporal Ordinance Smuggler”',
    aiSnark: '“You lit an explosive and snapped it into time-frozen inventory stasis! Borant’s physics lawyers are screaming. Bombs thrown from Stasis now deal +35% radius!”',
    rewardTier: 'Silver',
    grantBoxTag: 'STASIS_SABOTEUR',
    check: ({ t }) => t.stasisCaptures >= 1,
    chat: {
      handle: 'ZEV [PR]',
      text: 'Whoa! That stasis-bomb clip just hit 4M replays across the inner systems!',
    },
  },
  {
    id: 'sub_300ms_snap',
    title: 'NEW ACHIEVEMENT! “Millisecond Psycho”',
    aiSnark: '“Capturing a live bomb below 0.30 seconds?! Even my frame buffer flinched.”',
    rewardTier: 'Gold',
    grantBoxTag: 'STASIS_SABOTEUR',
    check: ({ t }) => t.closestFuseCaptureMs <= 300,
  },
  {
    id: 'stasis_veteran',
    title: 'NEW ACHIEVEMENT! “Human Claymore Rack”',
    aiSnark: '“Four stasis captures! Your inventory is less ‘backpack’ and more ‘unregulated munitions depot.’”',
    rewardTier: 'Silver',
    check: ({ t }) => t.stasisCaptures >= 4,
  },
  {
    id: 'catch_enemy_hazard',
    title: 'NEW ACHIEVEMENT! “Return to Sender, Idiot!”',
    aiSnark: '“Did you just pluck an ENEMY projectile out of mid-air during Tactical Reflex?! That goblin’s insurance claim is denied.”',
    rewardTier: 'Silver',
    grantBoxTag: 'STASIS_SABOTEUR',
    check: ({ t }) => t.enemyHazardsCaught >= 1,
    chat: {
      handle: 'MAESTRO_GORE',
      text: 'OH!! Did he just pocket a live grenade mid-arc?! Put me down for a sponsor bounty!',
      highlight: true,
    },
  },
  {
    id: 'catch_3_hazards',
    title: 'NEW ACHIEVEMENT! “Intergalactic Outfielder”',
    aiSnark: '“Three enemy hazards snatched mid-flight. Stop bullying my casters’ projectiles!”',
    rewardTier: 'Gold',
    grantBoxTag: 'STASIS_SABOTEUR',
    check: ({ t }) => t.enemyHazardsCaught >= 3,
  },
  {
    id: 'barrel_bandit',
    title: 'NEW ACHIEVEMENT! “Volatile Furniture Theft”',
    aiSnark: '“You shoved an entire explosive barrel into your pocket. Borant legal is drafting Patch v4.12 as we speak.”',
    rewardTier: 'Silver',
    check: ({ t }) => t.barrelsCaught >= 1,
  },
  {
    id: 'patch_violation_mock',
    title: 'NEW ACHIEVEMENT! “Read the Patch Notes, Genius”',
    aiSnark: '“Trying to scoop loose flammable liquid after Borant Patch v4.12 without an Empty Glass Flask? Embarrassing. Buy a bottle!”',
    rewardTier: 'Bronze',
    check: ({ t }) => t.liquidViolations >= 1,
  },
  {
    id: 'bomb_kills_5',
    title: 'NEW ACHIEVEMENT! “Interior Demolition Specialist”',
    aiSnark: '“Five blast kills. Our set designers hate you and I adore you.”',
    rewardTier: 'Silver',
    grantBoxTag: 'STASIS_SABOTEUR',
    check: ({ t }) => t.bombKills >= 5,
  },
  {
    id: 'bomb_kills_12',
    title: 'NEW ACHIEVEMENT! “Stop, He’s Already Ash”',
    aiSnark: '“Twelve explosive kills! Your blast-radius metrics just eclipsed Floor 3’s demolition record.”',
    rewardTier: 'Platinum',
    grantBoxTag: 'STASIS_SABOTEUR',
    check: ({ t }) => t.bombKills >= 12,
  },
  {
    id: 'gauntlet_brawler',
    title: 'NEW ACHIEVEMENT! “Brick-Shaped Diplomacy”',
    aiSnark: '“Twelve solid gauntlet punches. Sometimes the simplest way to argue with a mob is knuckles.”',
    rewardTier: 'Bronze',
    check: ({ t }) => t.gauntletHits >= 12,
  },
  {
    id: 'cookbook_secret',
    title: 'COVERT SYSTEM DROP: “A Blank Recipe Book?”',
    aiSnark: '“To the broadcast cameras, you just looted a boring cookbook. Only YOUR retina sees the real 25th-Edition resistance notes inside. Press [C] when Showrunners aren’t scanning.”',
    rewardTier: 'Gold',
    unlockCookbook: true,
    check: ({ scores }) => scores.anarchistAffinity >= 48,
  },

  // Royal Posse & Companions (5)
  {
    id: 'donut_casts_5',
    title: 'NEW ACHIEVEMENT! “Princess Posse Opening Act”',
    aiSnark: '“Five Magic Missile volleys from Donut! The viewer chat is already demanding plushies.”',
    rewardTier: 'Bronze',
    check: ({ t }) => t.donutMissileCasts >= 5,
  },
  {
    id: 'princess_posse',
    title: 'NEW ACHIEVEMENT! “Sidekick to Your Ex’s Cat”',
    aiSnark: '“Analytics confirm 78% of viewers are tuning in strictly for Princess Donut and Mongo. You’re basically an unpaid bipedal Uber in boxer shorts.”',
    rewardTier: 'Fan-Voted',
    grantBoxTag: 'ROYAL_SHOWRUNNER',
    check: ({ scores }) => scores.royalStarPower >= 50,
    chat: {
      handle: 'ODETTE_TV',
      text: 'Darling, the cat is pure ratings gold. Let her lead the billing!',
      highlight: true,
    },
  },
  {
    id: 'mongo_kills_3',
    title: 'NEW ACHIEVEMENT! “Mongo Is Appalled (and Fed)”',
    aiSnark: '“Three kills by a feathered baby velociraptor. Donut just demanded extra kibbles in her rider.”',
    rewardTier: 'Silver',
    grantBoxTag: 'ROYAL_SHOWRUNNER',
    check: ({ t }) => t.mongoKills >= 3,
  },
  {
    id: 'katia_swaps_3',
    title: 'NEW ACHIEVEMENT! “Liquid-Metal Choreography”',
    aiSnark: '“Three Katia morph transitions in combat! Viewers love a shape-shifting tank who listens.”',
    rewardTier: 'Bronze',
    check: ({ t }) => (t.katiaStanceSwaps ?? 0) >= 3,
  },
  {
    id: 'katia_swaps_8',
    title: 'NEW ACHIEVEMENT! “Swiss Army Doppelgänger”',
    aiSnark: '“Eight stance swaps! Katia’s mass-control subroutines are humming.”',
    rewardTier: 'Silver',
    grantBoxTag: 'ROYAL_SHOWRUNNER',
    check: ({ t }) => (t.katiaStanceSwaps ?? 0) >= 8,
  },

  // Hoarding, Crafting & Economy (7)
  {
    id: 'neighborhood_hoarder',
    title: 'NEW ACHIEVEMENT! “Wait, You Kept That?!”',
    aiSnark: '“Infinite inventory was meant for potions and weapons, not goblin dental plaque and broken masonry. I’ve enabled Junk-Shrapnel conversion so your problem looks intentional.”',
    rewardTier: 'Bronze',
    grantBoxTag: 'DUNGEON_HOARDER',
    check: ({ t }) => t.junkItemsLooted >= 5,
  },
  {
    id: 'junk_hoarder_12',
    title: 'NEW ACHIEVEMENT! “Hoarders: Subterranean Edition”',
    aiSnark: '“Twelve pieces of literal trash in your spatial vault. At least your Sapper Table is thriving.”',
    rewardTier: 'Silver',
    grantBoxTag: 'DUNGEON_HOARDER',
    check: ({ t }) => t.junkItemsLooted >= 12,
  },
  {
    id: 'first_craft',
    title: 'NEW ACHIEVEMENT! “DIY Domestic Anarchy”',
    aiSnark: '“You actually used a workbench instead of blindly face-tanking bosses! Proud of you, sweetie.”',
    rewardTier: 'Bronze',
    check: ({ t }) => t.craftsCompleted >= 1,
  },
  {
    id: 'master_crafter',
    title: 'NEW ACHIEVEMENT! “Mordecai’s Least-Worst Apprentice”',
    aiSnark: '“Four crafted potions or shaped charges. Your kitchen smells like brimstone and victory.”',
    rewardTier: 'Gold',
    grantBoxTag: 'STASIS_SABOTEUR',
    check: ({ t }) => t.craftsCompleted >= 4,
  },
  {
    id: 'first_meal',
    title: 'NEW ACHIEVEMENT! “Compliments to the Bopca”',
    aiSnark: '“Eating dungeon stew on live television? Bold. At least the floor buffs are real.”',
    rewardTier: 'Bronze',
    check: ({ t }) => t.mealsEaten >= 1,
  },
  {
    id: 'potion_clutch',
    title: 'NEW ACHIEVEMENT! “Liquid Panic Button”',
    aiSnark: '“Downing alchemical brews mid-brawl! Keep chugging — sponsors love product placement.”',
    rewardTier: 'Bronze',
    check: ({ t }) => t.potionsUsed >= 1,
  },
  {
    id: 'box_addict',
    title: 'NEW ACHIEVEMENT! “Dopamine Unboxing Streamer”',
    aiSnark: '“Three loot boxes popped! Remember to like, favorite, and pray the next one isn’t Velcro shoes.”',
    rewardTier: 'Silver',
    check: ({ t }) => t.boxesOpened >= 3,
  },

  // Spectacle, Exploration & Sponsor Challenges (5)
  {
    id: 'close_call_hero',
    title: 'NEW ACHIEVEMENT! “One Hit From Syndication”',
    aiSnark: '“Killing a mob while below 40% HP! Heart-rate sensors just spiked viewership 22%.”',
    rewardTier: 'Silver',
    grantBoxTag: 'THRILLSEEKER',
    check: ({ t }) => t.closeCallKills >= 1,
  },
  {
    id: 'stairwell_lawyer',
    title: 'NEW ACHIEVEMENT! “Rules Lawyer!”',
    aiSnark: '“Instead of dying like a normal crawler to a Level 45 Rage Elemental, you kited it onto an active stairwell so dungeon law dissolved it instantly! Glorious cheese!”',
    rewardTier: 'Gold',
    grantBoxTag: 'THRILLSEEKER',
    check: ({ t }) => t.rageElementalsDissolved >= 1,
  },
  {
    id: 'cartographer_4',
    title: 'NEW ACHIEVEMENT! “Tunnel Rat Cartographer”',
    aiSnark: '“Four rooms mapped through the fog-of-war! You’re practically the dungeon’s worst building inspector.”',
    rewardTier: 'Bronze',
    check: ({ t }) => (t.roomsExplored ?? 0) >= 4,
  },
  {
    id: 'sponsor_win_1',
    title: 'NEW ACHIEVEMENT! “Corporate Sellout (Paid Edition)”',
    aiSnark: '“You actually nailed a live Sponsor Challenge! Syndicate advertisers are throwing Platinum confetti.”',
    rewardTier: 'Gold',
    grantBoxTag: 'THRILLSEEKER',
    check: ({ t }) => t.sponsorChallengesWon >= 1,
  },
  {
    id: 'sponsor_win_3',
    title: 'NEW ACHIEVEMENT! “Ratings Monopoly”',
    aiSnark: '“Three Sponsor Challenges cleared! Borant marketing just put your barefoot silhouette on a blimp.”',
    rewardTier: 'Platinum',
    grantBoxTag: 'ROYAL_SHOWRUNNER',
    check: ({ t }) => t.sponsorChallengesWon >= 3,
  },
];

interface ChallengeTemplate {
  sponsorName: string;
  title: string;
  description: string;
  metric: SponsorChallenge['metric'];
  target: number;
  duration: number;
  rewardTier: LootBoxTier;
  goldReward: number;
  viewerReward: number;
}

const SPONSOR_TEMPLATES: ChallengeTemplate[] = [
  {
    sponsorName: "Maestro's Gore Guild",
    title: 'Barefoot Ballet',
    description: 'Score 2 barefoot stomp kills before the clock hits zero!',
    metric: 'stomp_kills',
    target: 2,
    duration: 38,
    rewardTier: 'Platinum',
    goldReward: 65,
    viewerReward: 220000,
  },
  {
    sponsorName: 'Borant Pyrotechnics',
    title: 'Fast-Fuse Theater',
    description: 'Snap 2 live explosives or hazards into Stasis Vault.',
    metric: 'stasis_captures',
    target: 2,
    duration: 40,
    rewardTier: 'Gold',
    goldReward: 55,
    viewerReward: 185000,
  },
  {
    sponsorName: 'Skull Empire High-Rollers',
    title: 'Mid-Air Intercept',
    description: 'Catch 1 enemy-thrown grenade or arcane orb with [F]!',
    metric: 'hazard_catches',
    target: 1,
    duration: 45,
    rewardTier: 'Platinum',
    goldReward: 75,
    viewerReward: 260000,
  },
  {
    sponsorName: 'Princess Posse Fan Club',
    title: 'Spotlight for Her Majesty',
    description: 'Score 2 kills with Donut’s Magic Missiles!',
    metric: 'donut_kills',
    target: 2,
    duration: 40,
    rewardTier: 'Fan-Voted',
    goldReward: 50,
    viewerReward: 210000,
  },
  {
    sponsorName: 'Anarchist Underground',
    title: 'Demolition Quota',
    description: 'Rack up 2 explosive bomb/barrel kills!',
    metric: 'bomb_kills',
    target: 2,
    duration: 42,
    rewardTier: 'Gold',
    goldReward: 60,
    viewerReward: 195000,
  },
  {
    sponsorName: 'Bopca Culinary Network',
    title: 'Spicy Footwork Bounty',
    description: 'Land 1 explosive kill while keeping cameras rolling!',
    metric: 'bomb_kills',
    target: 1,
    duration: 30,
    rewardTier: 'Silver',
    goldReward: 40,
    viewerReward: 140000,
  },
];

function createEmptyTelemetry(): PlayerTelemetry {
  return {
    totalKills: 0,
    gauntletHits: 0,
    stompAttempts: 0,
    stompKills: 0,
    barefootSeconds: 0,
    bootsEquippedEver: false,
    bombsLit: 0,
    bombKills: 0,
    stasisCaptures: 0,
    closestFuseCaptureMs: 9999,
    donutMissileCasts: 0,
    donutKills: 0,
    mongoPounces: 0,
    mongoKills: 0,
    junkItemsLooted: 0,
    boxesOpened: 0,
    closeCallKills: 0,
    reflexDilationSeconds: 0,
    passiveIdleSeconds: 0,
    sanitationViolations: 0,
    rageElementalsDissolved: 0,
    enemyHazardsCaught: 0,
    barrelsCaught: 0,
    craftsCompleted: 0,
    potionsUsed: 0,
    mealsEaten: 0,
    sponsorChallengesWon: 0,
    sponsorChallengesFailed: 0,
    liquidViolations: 0,
    flasksCollected: 0,
  };
}

export class SystemAIDirector {
  public telemetry: PlayerTelemetry = createEmptyTelemetry();

  public scores: PlaystyleScores = {
    footFetishFavor: 15,
    anarchistAffinity: 10,
    royalStarPower: 15,
    hoarderGreed: 5,
    spectacleDaring: 15,
    boredomRisk: 0,
  };

  public personality: AIPersonalityState = 'INTRIGUED_PRODUCER';
  public unlockedAchievements = new Set<string>();
  public mutations: AdaptiveMutation[] = [];
  public activeChallenge: SponsorChallenge | null = null;

  private boxCounter = 1;
  private chatCounter = 1;
  private challengeCounter = 1;
  private challengeCooldown = 14;
  private lastTemplateIdx = -1;

  public reset(): void {
    this.telemetry = createEmptyTelemetry();
    this.unlockedAchievements.clear();
    this.mutations = [];
    this.activeChallenge = null;
    this.challengeCooldown = 14;
    this.recalculateProfile(false);
  }

  public recalculateProfile(wearingBoots: boolean): {
    newAchievements: AchievementAlert[];
    newBoxes: LootBox[];
    newChats: TunnelChatLine[];
    spawnAmbush: boolean;
    unlockCookbook: boolean;
  } {
    const t = this.telemetry;
    if (wearingBoots) t.bootsEquippedEver = true;

    const rawFoot = wearingBoots
      ? 0
      : Math.min(100, Math.round(15 + t.stompKills * 16 + t.stompAttempts * 4 + t.barefootSeconds * 0.45));

    const fuseBonus = t.closestFuseCaptureMs < 500 ? 28 : t.closestFuseCaptureMs < 1200 ? 15 : 0;
    const rawAnarchist = Math.min(
      100,
      Math.round(
        10 +
          t.bombsLit * 6 +
          t.bombKills * 12 +
          t.stasisCaptures * 16 +
          t.enemyHazardsCaught * 12 +
          t.barrelsCaught * 10 +
          fuseBonus,
      ),
    );

    const rawRoyal = Math.min(
      100,
      Math.round(15 + t.donutMissileCasts * 5 + t.donutKills * 11 + t.mongoPounces * 6 + t.mongoKills * 10),
    );

    const rawHoarder = Math.min(
      100,
      Math.round(5 + t.junkItemsLooted * 11 + t.boxesOpened * 6 + t.craftsCompleted * 5),
    );

    const rawDaring = Math.min(
      100,
      Math.round(
        15 +
          t.closeCallKills * 20 +
          t.rageElementalsDissolved * 35 +
          t.stasisCaptures * 8 +
          t.sponsorChallengesWon * 15,
      ),
    );

    const rawBoredom = Math.min(100, Math.round(t.passiveIdleSeconds * 7));

    this.scores = {
      footFetishFavor: rawFoot,
      anarchistAffinity: rawAnarchist,
      royalStarPower: rawRoyal,
      hoarderGreed: rawHoarder,
      spectacleDaring: rawDaring,
      boredomRisk: rawBoredom,
    };

    if (rawBoredom >= 70) {
      this.personality = 'ANNOYED_DIRECTOR';
    } else if (rawFoot >= 55 && rawFoot >= rawAnarchist) {
      this.personality = 'CREEPILY_OBSESSED';
    } else if (rawAnarchist >= 50) {
      this.personality = 'GLEEFULLY_UNHINGED';
    } else if (t.totalKills < 2) {
      this.personality = 'CORPORATE_BORED';
    } else {
      this.personality = 'INTRIGUED_PRODUCER';
    }

    const newAchievements: AchievementAlert[] = [];
    const newBoxes: LootBox[] = [];
    const newChats: TunnelChatLine[] = [];
    let spawnAmbush = false;
    let unlockCookbook = false;

    const ctx: TriggerContext = { t, scores: this.scores, wearingBoots };
    for (const trig of BEHAVIOR_TRIGGERS) {
      if (this.unlockedAchievements.has(trig.id)) continue;
      if (!trig.check(ctx)) continue;
      this.unlockedAchievements.add(trig.id);
      if (trig.grantBoxTag) {
        newBoxes.push(this.mintAdaptiveBox(trig.rewardTier, trig.title.replace(/^[^“]*“|”$/g, ''), trig.grantBoxTag));
      }
      if (trig.unlockCookbook) unlockCookbook = true;
      newAchievements.push({
        id: trig.id,
        title: trig.title,
        aiSnark: trig.aiSnark,
        rewardTier: trig.rewardTier,
        timestamp: Date.now(),
      });
      if (trig.chat) {
        newChats.push({
          id: `chat-${this.chatCounter++}`,
          handle: trig.chat.handle,
          text: trig.chat.text,
          highlight: trig.chat.highlight,
        });
      }
    }

    if (rawBoredom >= 85) {
      this.telemetry.passiveIdleSeconds = 0;
      this.scores.boredomRisk = 0;
      spawnAmbush = true;
      newChats.push({
        id: `chat-${this.chatCounter++}`,
        handle: 'SYSTEM_DIRECTOR',
        text: 'BORING! Viewers are changing channels! Deploying "Ratings Booster" ambush pack!',
        highlight: true,
      });
    }

    this.mutations = [
      {
        id: 'mut_barefoot',
        name: 'Daddy Tax Footwork',
        sourceTrait: 'BAREFOOT_BRAWLER',
        bonusText: '+30% Stomp Crit & +15% Speed while barefoot',
        drawbackText: 'Instantly disabled if boots are equipped',
        active: !wearingBoots && rawFoot >= 30,
      },
      {
        id: 'mut_stasis',
        name: 'Frame-One Ordinance',
        sourceTrait: 'STASIS_SABOTEUR',
        bonusText: '+35% Blast Radius & +25% Damage on Stasis-Frozen Bombs',
        drawbackText: 'Enemies drop more volatile unstable explosives',
        active: rawAnarchist >= 28,
      },
      {
        id: 'mut_posse',
        name: 'Princess Posse Spotlight',
        sourceTrait: 'ROYAL_SHOWRUNNER',
        bonusText: 'Donut fires +1 extra homing missile & +40% Viewer gain',
        drawbackText: 'Donut hogs 60% of chat credit',
        active: rawRoyal >= 35,
      },
      {
        id: 'mut_shrapnel',
        name: 'Improvised Junk Shrapnel',
        sourceTrait: 'DUNGEON_HOARDER',
        bonusText: `+${Math.min(30, t.junkItemsLooted * 3)}% Bonus Shrapnel Damage from hoarded junk`,
        drawbackText: 'Cluttered pockets attract mockery',
        active: rawHoarder >= 30,
      },
    ];

    return { newAchievements, newBoxes, newChats, spawnAmbush, unlockCookbook };
  }

  public tickChallenge(
    dt: number,
    inSafeRoom: boolean,
    floor: FloorNumber,
    extraSec: number,
  ): { spawned?: SponsorChallenge; failed?: SponsorChallenge; chatLine?: TunnelChatLine } {
    if (inSafeRoom) return {};

    if (this.activeChallenge && this.activeChallenge.status === 'active') {
      this.activeChallenge.timeRemaining -= dt;
      if (this.activeChallenge.timeRemaining <= 0) {
        const failed = { ...this.activeChallenge, timeRemaining: 0, status: 'failed' as const };
        this.activeChallenge = null;
        this.challengeCooldown = 20;
        this.telemetry.sponsorChallengesFailed++;
        return {
          failed,
          chatLine: {
            id: `chat-${this.chatCounter++}`,
            handle: 'SPONSOR_DESK',
            text: `${failed.sponsorName} pulled funding after "${failed.title}" expired!`,
          },
        };
      }
      return {};
    }

    this.challengeCooldown -= dt;
    if (this.challengeCooldown <= 0) {
      let idx = Math.floor(Math.random() * SPONSOR_TEMPLATES.length);
      if (idx === this.lastTemplateIdx) idx = (idx + 1) % SPONSOR_TEMPLATES.length;
      this.lastTemplateIdx = idx;
      const tpl = SPONSOR_TEMPLATES[idx];
      const totalTime = tpl.duration + extraSec;
      const spawned: SponsorChallenge = {
        id: `sc-${this.challengeCounter++}`,
        sponsorName: tpl.sponsorName,
        title: tpl.title,
        description: tpl.description,
        metric: tpl.metric,
        target: tpl.target,
        progress: 0,
        timeRemaining: totalTime,
        totalTime,
        rewardTier: tpl.rewardTier,
        goldReward: tpl.goldReward + (floor - 1) * 15,
        viewerReward: tpl.viewerReward,
        status: 'active',
      };
      this.activeChallenge = spawned;
      return {
        spawned,
        chatLine: {
          id: `chat-${this.chatCounter++}`,
          handle: spawned.sponsorName.toUpperCase().replace(/[^A-Z0-9]+/g, '_'),
          text: `LIVE BOUNTY "${spawned.title}": ${spawned.description} (+${spawned.goldReward}g & ${spawned.rewardTier} Box!)`,
          highlight: true,
        },
      };
    }
    return {};
  }

  public recordChallengeProgress(
    metric: SponsorChallenge['metric'],
    amount = 1,
  ): {
    completed: boolean;
    challenge?: SponsorChallenge;
    rewardBox?: LootBox;
    goldReward?: number;
    viewerReward?: number;
    chatLine?: TunnelChatLine;
  } {
    const ch = this.activeChallenge;
    if (!ch || ch.status !== 'active' || ch.metric !== metric) return { completed: false };
    ch.progress = Math.min(ch.target, ch.progress + amount);
    if (ch.progress >= ch.target) {
      const finished = { ...ch, status: 'completed' as const };
      this.activeChallenge = null;
      this.challengeCooldown = 24;
      this.telemetry.sponsorChallengesWon++;
      const rewardBox = this.mintAdaptiveBox(finished.rewardTier, `Sponsor Bounty: ${finished.title}`);
      return {
        completed: true,
        challenge: finished,
        rewardBox,
        goldReward: finished.goldReward,
        viewerReward: finished.viewerReward,
        chatLine: {
          id: `chat-${this.chatCounter++}`,
          handle: 'SPONSOR_DESK',
          text: `BOUNTY CLEARED! ${finished.sponsorName} wired +${finished.goldReward}g and a ${finished.rewardTier} Fan Box!`,
          highlight: true,
        },
      };
    }
    return { completed: false };
  }

  public getDominantArchetype(): PlaystyleArchetypeTag {
    const entries: [PlaystyleArchetypeTag, number][] = [
      ['BAREFOOT_BRAWLER', this.scores.footFetishFavor],
      ['STASIS_SABOTEUR', this.scores.anarchistAffinity],
      ['ROYAL_SHOWRUNNER', this.scores.royalStarPower],
      ['DUNGEON_HOARDER', this.scores.hoarderGreed],
      ['THRILLSEEKER', this.scores.spectacleDaring],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0][0];
  }

  public mintAdaptiveBox(tier: LootBoxTier, reason: string, forcedTag?: PlaystyleArchetypeTag): LootBox {
    const tag = forcedTag ?? this.getDominantArchetype();
    const pool = ADAPTIVE_ITEM_POOLS[tag];
    const item = pool[Math.floor(Math.random() * pool.length)];
    return {
      id: `box-${this.boxCounter++}-${Date.now()}`,
      tier,
      reason,
      item,
    };
  }
}
