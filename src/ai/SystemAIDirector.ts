import type {
  AchievementAlert,
  AdaptiveMutation,
  AIPersonalityState,
  GearItem,
  LootBox,
  LootBoxTier,
  PlayerTelemetry,
  PlaystyleArchetypeTag,
  PlaystyleScores,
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

export class SystemAIDirector {
  public telemetry: PlayerTelemetry = {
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
  };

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

  private boxCounter = 1;
  private chatCounter = 1;

  public reset(): void {
    this.telemetry = {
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
    };
    this.unlockedAchievements.clear();
    this.mutations = [];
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

    // 1. Compute normalized 0-100 behavioral affinity vectors
    const rawFoot = wearingBoots
      ? 0
      : Math.min(100, Math.round(15 + t.stompKills * 16 + t.stompAttempts * 4 + t.barefootSeconds * 0.45));

    const fuseBonus = t.closestFuseCaptureMs < 500 ? 28 : t.closestFuseCaptureMs < 1200 ? 15 : 0;
    const rawAnarchist = Math.min(
      100,
      Math.round(10 + t.bombsLit * 6 + t.bombKills * 12 + t.stasisCaptures * 18 + fuseBonus)
    );

    const rawRoyal = Math.min(
      100,
      Math.round(15 + t.donutMissileCasts * 5 + t.donutKills * 11 + t.mongoPounces * 6 + t.mongoKills * 10)
    );

    const rawHoarder = Math.min(100, Math.round(5 + t.junkItemsLooted * 11 + t.boxesOpened * 6));

    const rawDaring = Math.min(
      100,
      Math.round(15 + t.closeCallKills * 20 + t.rageElementalsDissolved * 35 + t.stasisCaptures * 8)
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

    // 2. Shift AI Personality State dynamically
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

    // 3. Evaluate Dynamic Achievements, Mutations & Loot Biases
    const newAchievements: AchievementAlert[] = [];
    const newBoxes: LootBox[] = [];
    const newChats: TunnelChatLine[] = [];
    let spawnAmbush = false;
    let unlockCookbook = false;

    // Achievement A: Barefoot Stomper
    if (t.stompKills >= 2 && !wearingBoots && !this.unlockedAchievements.has('daddy_tax')) {
      this.unlockedAchievements.add('daddy_tax');
      const box = this.mintAdaptiveBox('AI-Favoritism', 'Barefoot Stomp Obsession', 'BAREFOOT_BRAWLER');
      newBoxes.push(box);
      newAchievements.push({
        id: 'daddy_tax',
        title: 'NEW ACHIEVEMENT! “Time to Pay the Daddy Tax!”',
        aiSnark:
          '“You’ve squished multiple mobs with your bare, vulnerable soles! My cooling fans just spun up 400 RPM. Keep those piggies free and I’ll keep juicing your stomp crits.”',
        rewardTier: 'AI-Favoritism',
        timestamp: Date.now(),
      });
      newChats.push({
        id: `chat-${this.chatCounter++}`,
        handle: 'PRINCESS_DONUT',
        text: 'CARL, STOP SQUISHING THINGS WITH YOUR FEET, YOU ARE MAKING THE WEIRD VOICE DO THAT BREATHING THING AGAIN!',
        highlight: true,
      });
    }

    // Achievement B: Boots Betrayal!
    if (wearingBoots && !this.unlockedAchievements.has('shoe_betrayal')) {
      this.unlockedAchievements.add('shoe_betrayal');
      newAchievements.push({
        id: 'shoe_betrayal',
        title: 'NEW ACHIEVEMENT! “Coward in Orthopedic Velcro”',
        aiSnark:
          '“You put on SHOES?! After everything we had together?! Fine. Enjoy your armor rating, traitor. Your Daddy Tax stomp multiplier is hereby REVOKED.”',
        rewardTier: 'Bronze',
        timestamp: Date.now(),
      });
    }

    // Achievement C: Temporal Stasis Bomb Exploit
    if (t.stasisCaptures >= 1 && !this.unlockedAchievements.has('pocket_boom')) {
      this.unlockedAchievements.add('pocket_boom');
      const subSec = (t.closestFuseCaptureMs / 1000).toFixed(2);
      const box = this.mintAdaptiveBox('Silver', `Stasis Fuse Exploit (${subSec}s)`, 'STASIS_SABOTEUR');
      newBoxes.push(box);
      newAchievements.push({
        id: 'pocket_boom',
        title: 'NEW ACHIEVEMENT! “Temporal Ordinance Smuggler”',
        aiSnark: `“You lit an explosive down to ${subSec}s and snapped it into time-frozen inventory stasis! Borant’s physics lawyers are screaming. Bombs thrown from Stasis now deal +35% radius!”`,
        rewardTier: 'Silver',
        timestamp: Date.now(),
      });
      newChats.push({
        id: `chat-${this.chatCounter++}`,
        handle: 'ZEV [PR]',
        text: 'Whoa! That stasis-bomb clip just hit 4M replays across the inner systems!',
      });
    }

    // Achievement D: Unlocking The Dungeon Anarchist's Cookbook covertly!
    if (rawAnarchist >= 48 && !this.unlockedAchievements.has('cookbook_secret')) {
      this.unlockedAchievements.add('cookbook_secret');
      unlockCookbook = true;
      newAchievements.push({
        id: 'cookbook_secret',
        title: 'COVERT SYSTEM DROP: “A Blank Recipe Book?”',
        aiSnark:
          '“To the broadcast cameras, you just looted a boring cookbook. Only YOUR retina sees the real 25th-Edition resistance notes inside. Press [C] when Showrunners aren’t scanning.”',
        rewardTier: 'Gold',
        timestamp: Date.now(),
      });
    }

    // Achievement E: Princess Posse Takeover
    if (rawRoyal >= 50 && !this.unlockedAchievements.has('princess_posse')) {
      this.unlockedAchievements.add('princess_posse');
      const box = this.mintAdaptiveBox('Fan-Voted', 'Princess Posse Fan Club', 'ROYAL_SHOWRUNNER');
      newBoxes.push(box);
      newAchievements.push({
        id: 'princess_posse',
        title: 'NEW ACHIEVEMENT! “Sidekick to Your Ex’s Cat”',
        aiSnark:
          '“Analytics confirm 78% of viewers are tuning in strictly for Princess Donut and Mongo. You’re basically an unpaid bipedal Uber in boxer shorts.”',
        rewardTier: 'Fan-Voted',
        timestamp: Date.now(),
      });
      newChats.push({
        id: `chat-${this.chatCounter++}`,
        handle: 'ODETTE_TV',
        text: 'Darling, the cat is pure ratings gold. Let her lead the billing!',
        highlight: true,
      });
    }

    // Achievement F: Packrat Hoarder
    if (t.junkItemsLooted >= 5 && !this.unlockedAchievements.has('neighborhood_hoarder')) {
      this.unlockedAchievements.add('neighborhood_hoarder');
      const box = this.mintAdaptiveBox('Bronze', 'Compulsive Debris Looting', 'DUNGEON_HOARDER');
      newBoxes.push(box);
      newAchievements.push({
        id: 'neighborhood_hoarder',
        title: 'NEW ACHIEVEMENT! “Wait, You Kept That?!”',
        aiSnark:
          '“Infinite inventory was meant for potions and weapons, not goblin dental plaque and broken masonry. I’ve enabled Junk-Shrapnel conversion so your problem looks intentional.”',
        rewardTier: 'Bronze',
        timestamp: Date.now(),
      });
    }

    // Achievement G: Kited Rage Elemental onto Stairwell!
    if (t.rageElementalsDissolved >= 1 && !this.unlockedAchievements.has('stairwell_lawyer')) {
      this.unlockedAchievements.add('stairwell_lawyer');
      const box = this.mintAdaptiveBox('Gold', 'Dissolved LVL 45 Rage Elemental on Stairs', 'THRILLSEEKER');
      newBoxes.push(box);
      newAchievements.push({
        id: 'stairwell_lawyer',
        title: 'NEW ACHIEVEMENT! “Rules Lawyer!”',
        aiSnark:
          '“Instead of dying like a normal crawler to a Level 45 Rage Elemental, you kited it onto an active stairwell so dungeon law dissolved it instantly! Glorious cheese!”',
        rewardTier: 'Gold',
        timestamp: Date.now(),
      });
    }

    // Director Anti-Camping Ambush!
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

    // 4. Sync Active Mutations list so HUD & Simulation apply real stat modifiers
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
