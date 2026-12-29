import type {
  ClassOption,
  CookbookEntry,
  DialogueMessage,
  FloorNumber,
  FloorObjective,
  OdetteShowEpisode,
  RaceOption,
} from '../types/game';

export const FLOOR_OBJECTIVES: Record<FloorNumber, FloorObjective> = {
  1: {
    floor: 1,
    title: 'Floor 1: Seattle Cinderblock Borough (5-Room Maze)',
    subtitle: 'Classless Street-Gear Survival • Fog-of-War Exploration',
    collapseSecondsTotal: 320,
    bossName: 'Gob-Dozer: Steam-Powered Death Machine',
    mechanicHint:
      'Explore glowing Breach Doors to uncover the Borough! Clear The Hoarder’s Den for Silver loot, dodge Gob-Dozer red charge lanes, and unbox in the green Safe Room [E].',
  },
  2: {
    floor: 2,
    title: 'Floor 2: The Rev-Up Moonshine Network',
    subtitle: 'Accelerated Six-Day Timer • Multi-Phase Krakaren Boss',
    collapseSecondsTotal: 320,
    bossName: 'Krakaren MLM Clone (Rev-Up Pyramid Boss)',
    mechanicHint:
      'Watch red Tentacle Slam telegraphs! If a LVL 45 Rage Elemental spawns from hallway sanitation violations, kite it back to the Boss Room’s Stairwell pad to dissolve it!',
  },
  3: {
    floor: 3,
    title: 'Floor 3: Overworld Ruins, Dark Circus & Doomsday Core',
    subtitle: 'Katia Joins Party! Cycle Katia Stances [V]: Shield / Ram / Anchor',
    collapseSecondsTotal: 340,
    bossName: 'Soul-Crystal Magister & Runaway Doomsday Core',
    mechanicHint:
      'Use Katia’s [V] RAM stance to stagger boss telegraphs! When the Doomsday Core destabilizes in the final chamber, hold [SHIFT] Reflex and snap it into Stasis [F]!',
  },
  4: {
    floor: 4,
    title: 'Floor 4: The Iron Tangle (Station #83 -> Abyss #436 -> Stn #48)',
    subtitle: 'Connected Subway Cars + Katia & Frost Maiden Elle Squad',
    collapseSecondsTotal: 360,
    bossName: 'Station #48 Festering Ghoul Amalgam',
    mechanicHint:
      'Fight forward car-by-car! Wear the Souvenir Conductor’s Hat into the Stop #436 Employee Portal room to unlock the reverse route to Stairwell Station #48!',
  },
};

export const FLOOR_INTRO_DIALOGUES: Record<FloorNumber, DialogueMessage[]> = {
  1: [
    {
      id: 'f1_1',
      speaker: 'SYSTEM AI',
      roleTag: 'DUNGEON BROADCAST',
      portrait: 'system_ai',
      text: 'Welcome to the First Floor! Explore the connected Borough corridors via glowing doorways, check your Fog-of-War Minimap, and try not to get flattened by goblin construction equipment.',
    },
    {
      id: 'f1_2',
      speaker: 'MORDECAI (RAT-KIN FORM)',
      roleTag: 'TUTORIAL GAME GUIDE',
      portrait: 'mordecai',
      text: 'Each Borough has side chambers—including Neighborhood Mini-Bosses like The Hoarder—plus a Borough Boss guarding the stairwell. Step through the East doorway when you’re ready.',
    },
    {
      id: 'f1_3',
      speaker: 'PRINCESS DONUT',
      roleTag: 'AWAKENED PERSIAN DIVA',
      portrait: 'carl_donut',
      text: 'CARL! I CAN TALK! AND WHY ARE YOU WEARING HEART-PATTERNED UNDERWEAR ON INTERGALACTIC TELEVISION?!',
    },
  ],
  2: [
    {
      id: 'f2_1',
      speaker: 'ZEV',
      roleTag: 'BORANT KUA-TIN PR HANDLER',
      portrait: 'zev',
      text: 'Great job on Odette’s show! Floor 2’s rooms are crawling with Rev-Up moonshine recruiters, and The Juicer’s underground gym is hiding south of the central vat hall.',
    },
    {
      id: 'f2_2',
      speaker: 'MORDECAI',
      roleTag: 'CHANGELING GUIDE',
      portrait: 'mordecai',
      text: 'Watch the Krakaren Clone’s ground telegraphs—when she drops below half health, she’ll summon downline grunts and slam tentacles in cross-patterns!',
    },
  ],
  3: [
    {
      id: 'f3_1',
      speaker: 'MORDECAI',
      roleTag: 'TUTORIAL GUILD TRANSFIGURATION',
      portrait: 'mordecai',
      text: 'Welcome to Floor 3! Katia has joined your party as a Doppelgänger Vanguard—press [V] anytime to morph her mass between Riot Shield, Battering Ram, and Rail-Spike Anchor!',
    },
    {
      id: 'f3_2',
      speaker: 'PRINCESS DONUT',
      roleTag: 'ROYAL PARTY LEADER',
      portrait: 'carl_donut',
      text: 'FINALLY, ANOTHER LADY IN THE PARTY! KATIA, TELL CARL THAT SHOES ARE OPTIONAL BUT TIARAS ARE MANDATORY.',
    },
  ],
  4: [
    {
      id: 'f4_1',
      speaker: 'MORDECAI',
      roleTag: 'STATION #83 PERSONAL SPACE',
      portrait: 'mordecai',
      text: 'Welcome to the Iron Tangle! Fight east through the speeding Yellow Line train cars with Katia and Frost Maiden Elle, take the north Employee Portal at Stop #436, and breach Station #48!',
    },
  ],
};

export const ODETTE_INTERVIEWS: Record<2 | 3 | 4, OdetteShowEpisode> = {
  2: {
    nextFloor: 2,
    showTitle: 'OUT-OF-DUNGEON BROADCAST // ODETTE’S TUNNEL LIVE',
    greenRoomSpeaker: 'ODETTE (OFF-AIR IN THE GREEN ROOM)',
    greenRoomSecret:
      'Listen quickly while our mics are muted, Carl: Floor 2 has an accelerated six-day timer and a multi-phase Krakaren MLM Clone. Watch the floor for red tentacle slam warnings—and if an idiot spawns a Level 45 Rage Elemental, lure it onto an unlocked Stairwell pad!',
    onAirQuestion:
      '“Welcome back, trillions of Syndicate viewers! My guests tonight entered the dungeon in heart-patterned boxer shorts and a cat carrier—yet just demolished a Goblin Murder-Dozer! Carl, Donut, what is your message to the galaxy?”',
    choices: [
      {
        id: 'od2_rebel',
        label: '1. Defiant Glare: “We aren’t your circus animals. You will not break us.”',
        responseQuote: '“Earth isn’t here for Borant’s highlight reel. Every floor you throw at us, we’re burning it down.”',
        odetteReaction: '“Ooh, chills in the studio! Borant’s censors are sweating, folks—and the underdog betting markets just exploded!”',
        viewerBonus: 540000,
        favoriteBonus: 62000,
        rewardArchetype: 'STASIS_SABOTEUR',
        affinityBoost: 'anarchist',
      },
      {
        id: 'od2_donut',
        label: '2. Let Princess Donut Take the Mic: “THANK YOU, ODETTE, I DO ALL THE WORK!”',
        responseQuote: '“HONESTLY ODETTE, WITHOUT MY MAGIC MISSILES CARL WOULD STILL BE PUNCHING RATS IN HIS UNDERWEAR!”',
        odetteReaction: '“Hahaha! Give it up for Princess Donut! The Princess Posse fan club just crashed three sector relays with gift boxes!”',
        viewerBonus: 980000,
        favoriteBonus: 95000,
        rewardArchetype: 'ROYAL_SHOWRUNNER',
        affinityBoost: 'royal',
      },
      {
        id: 'od2_feet',
        label: '3. Wiggle Bare Toes at Camera: “Apparently the System AI pays extra if I skip boots.”',
        responseQuote: '“Look, if crushing goblins barefoot keeps the shiny loot boxes dropping, the shoes stay off.”',
        odetteReaction: '“Oh dear—the System AI just pinned a 4K zoom of Carl’s ankles to the top of the feed. Enjoy your weird sponsor box!”',
        viewerBonus: 720000,
        favoriteBonus: 74000,
        rewardArchetype: 'BAREFOOT_BRAWLER',
        affinityBoost: 'foot',
      },
    ],
  },
  3: {
    nextFloor: 3,
    showTitle: 'SYNDICATE PRIME-TIME // ODETTE’S THIRD-FLOOR PREVIEW',
    greenRoomSpeaker: 'ZEV & ODETTE (ENCRYPTED GREEN-ROOM WHISPER)',
    greenRoomSecret:
      'Off-camera tip before Floor 3 Race & Class selection: Primal gives -1 base stats now, so rookies skip it—but it unlocks uncapped Level 20 mastery and Earth-exclusive classes! Also, Doppelgänger Katia is joining your squad: cycle her [V] RAM stance to interrupt boss charge telegraphs!',
    onAirQuestion:
      '“Only a fraction of Earth’s crawlers survived to the Third Floor! You’re about to undergo cellular transfiguration and face the Overworld Ruins. Who really calls the shots in the Royal Court of Princess Donut?”',
    choices: [
      {
        id: 'od3_anarchist',
        label: '1. “Whoever holds the detonator calls the shots—and my stasis pockets are full.”',
        responseQuote: '“Borant built the rules, so we’re going to use their own physics engine to blow the doors off Floor 3.”',
        odetteReaction: '“Bold talk with Borant’s legal liaisons sitting in the front row! Saboteur sponsors are loving every second!”',
        viewerBonus: 1100000,
        favoriteBonus: 105000,
        rewardArchetype: 'STASIS_SABOTEUR',
        affinityBoost: 'anarchist',
      },
      {
        id: 'od3_royal',
        label: '2. Donut Adjusts Sunglasses: “IT’S IN THE PARTY NAME, ODETTE. ROYAL COURT.”',
        responseQuote: '“CARL IS VERY GOOD AT CARRYING ME AND LIGHTING THINGS ON FIRE, ODETTE, HE’S BASICALLY A MUSCULAR ROOMBA.”',
        odetteReaction: '“A muscular Roomba! Merchandise pre-orders just hit eight figures in the inner systems!”',
        viewerBonus: 1550000,
        favoriteBonus: 142000,
        rewardArchetype: 'ROYAL_SHOWRUNNER',
        affinityBoost: 'royal',
      },
      {
        id: 'od3_barefoot',
        label: '3. “No matter what race I pick on Floor 3, the piggies stay unshod.”',
        responseQuote: '“Mordecai begged me to wear armor greaves. Not happening. My heels have a reputation to uphold.”',
        odetteReaction: '“I think I just heard the dungeon’s central processor sigh happily through my earpiece!”',
        viewerBonus: 1220000,
        favoriteBonus: 115000,
        rewardArchetype: 'BAREFOOT_BRAWLER',
        affinityBoost: 'foot',
      },
    ],
  },
  4: {
    nextFloor: 4,
    showTitle: 'EMERGENCY RATINGS SPECIAL // BEFORE THE IRON TANGLE',
    greenRoomSpeaker: 'ODETTE (PRIVATE DRESSING-ROOM FEED)',
    greenRoomSecret:
      'Carl, listen carefully: Floor 4 is The Iron Tangle. Every train spawns past Station 80 and only moves UPWARD toward the Abyss at Stop #436, while the Stairwells are locked behind you at Station #48! Do NOT toss the silly Souvenir Conductor’s Hat—wear it into the Stop #436 Employee Portal to loop behind the Ghoul Amalgam!',
    onAirQuestion:
      '“That Third Floor finale nearly broke the dungeon’s containment grid! Next up is Floor 4: The Iron Tangle, notorious for wiping out entire crawler guilds. How do you plan to survive the rails?”',
    choices: [
      {
        id: 'od4_anarchist',
        label: '1. “If a train tracks the wrong direction, we’ll reshape the tracks with high explosives.”',
        responseQuote: '“Every crawler left down there is family now. If Borant locks the engine doors, we breach them.”',
        odetteReaction: '“Solidarity?! In Dungeon Crawler World?! Watch yourself, Carl—that’s dangerous television!”',
        viewerBonus: 1850000,
        favoriteBonus: 180000,
        rewardArchetype: 'STASIS_SABOTEUR',
        affinityBoost: 'anarchist',
      },
      {
        id: 'od4_royal',
        label: '2. Donut Waves Tiara: “MONGO LOVES TRAINS! WE ALREADY HAVE MATCHING HATS!”',
        responseQuote: '“KATIA, ELLE, CARL AND I ARE GOING TO TURN THAT SUBWAY CAR INTO A VIP LOUNGE, ODETTE!”',
        odetteReaction: '“The Royal Court rides the rails! Over 20 million live viewers will be watching your arrival at Station #83!”',
        viewerBonus: 2400000,
        favoriteBonus: 225000,
        rewardArchetype: 'ROYAL_SHOWRUNNER',
        affinityBoost: 'royal',
      },
      {
        id: 'od4_barefoot',
        label: '3. “Barefoot on a dirty subway floor. Honestly, that’s scarier than the ghouls.”',
        responseQuote: '“If I step on chewed gum in the Iron Tangle, I’m filing a formal complaint with the System AI.”',
        odetteReaction: '“Oh, trust me, darling—the System AI has already queued up another pedicure box just for that image!”',
        viewerBonus: 1950000,
        favoriteBonus: 190000,
        rewardArchetype: 'BAREFOOT_BRAWLER',
        affinityBoost: 'foot',
      },
    ],
  },
};

export const FLOOR3_RACES: RaceOption[] = [
  {
    id: 'primal',
    name: 'Primal',
    tagline: 'Ancient progenitors of galactic consciousness (Unchanged human appearance)',
    statMods: { str: -1, dex: -1, con: -1, int: -1, cha: -1 },
    perk: 'Uncapped Skill Ceiling (Level 20 max) & unlocks Earth-Exclusive Classes + +15% All Damage scaling',
    drawback: '-1 initial penalty to all base stats at transfiguration',
    affinityKey: 'anarchistAffinity',
  },
  {
    id: 'human_purist',
    name: 'Syndicate Standard Human',
    tagline: 'Refuse cellular alien remodeling; stay stubbornly barefoot Earthborn',
    statMods: { str: 2, con: 2, cha: 2 },
    perk: '+20% Stomp Impact & +25% Crowd Underdog Viewer Multiplier',
    drawback: 'Standard Level 15 skill ceiling',
    affinityKey: 'footFetishFavor',
  },
  {
    id: 'doppelganger',
    name: 'Doppelgänger Mass-Shifter',
    tagline: 'Malleable cellular matrix capable of absorbing metallic armor mass',
    statMods: { str: 4, con: 4, dex: -1 },
    perk: '+35 Max HP & +30% Knockback/Train-Sway Resistance via heavy limb morphing',
    drawback: 'Slightly slower base sprint startup while armored',
    affinityKey: 'hoarderGreed',
  },
  {
    id: 'frost_kin',
    name: 'Frost-Touched Elemental',
    tagline: 'Shed frail human joints for hovering cryomantic resonance',
    statMods: { int: 5, cha: 3, con: -1 },
    perk: 'Hovering movement (+15% Speed) & Arcane/Missile attacks chill enemies by 35%',
    drawback: '-10 Max HP physical glass-cannon frame',
    affinityKey: 'royalStarPower',
  },
];

export const FLOOR3_CLASSES: ClassOption[] = [
  {
    id: 'compensated_anarchist',
    name: 'Compensated Anarchist',
    earthExclusive: true,
    tagline: 'Earth Exclusive • Includes Bonus Silver Earth Box & Covert Resistance Affinity',
    perk: '+35% Explosive & Stasis-Bomb Power, faster fuse crafting, and immediate Anarchist’s Cookbook access',
    drawback: '+25% Mana cost on direct spellcasting',
    affinityKey: 'anarchistAffinity',
  },
  {
    id: 'barefoot_pugilist',
    name: 'Shoeless Pit-Crusher',
    earthExclusive: true,
    tagline: 'AI-Sponsored Specialty • Weaponizes raw gauntlet & barefoot shockwaves',
    perk: '+45% Barefoot Stomp Shockwave Radius & Gauntlet hits restore 4 HP on crit',
    drawback: 'Permanently locks footwear slot',
    affinityKey: 'footFetishFavor',
  },
  {
    id: 'royal_bodyguard_bard',
    name: 'Royal Court Handler & Showman',
    tagline: 'Maximizes Donut’s shoulder-turret Magic Missiles & Mongo’s raptor frenzy',
    perk: 'Donut fires +2 Homing Magic Missiles per volley & Mongo pounce cooldown -35%',
    drawback: '-10% personal melee gauntlet damage',
    affinityKey: 'royalStarPower',
  },
  {
    id: 'holy_vanquisher',
    name: 'Radiant Vanquisher Paladin',
    requiresTattooNot: 'desperado',
    tagline: 'Club Vanquisher Exclusive • Lawful front-line smiter',
    perk: '+30 Max HP & passive HP regeneration outside Safe Rooms',
    drawback: 'LOCKED OUT if holding a Desperado Club Outlaw Pass!',
    affinityKey: 'spectacleDaring',
  },
];

export const INITIAL_COOKBOOK_ENTRIES: CookbookEntry[] = [
  {
    id: 'cb_1',
    authorCrawler: 'Crawler Drakea (22nd Edition)',
    edition: 'Entry #14 — Eyes Only',
    title: 'They Cannot See These Pages',
    body: 'If you can read this ink, the System AI judged that you hate the Showrunners as much as we did. Sign in below to read and inscribe shared 25th-Edition notes across crawlers—and close this window whenever a Showrunner HUD audit fires.',
  },
  {
    id: 'cb_2',
    authorCrawler: 'Crawler Porthus (2nd Edition)',
    edition: 'Entry #41 — Temporal Stasis Fuse Trick',
    title: 'Frame-One Pocket Detonations',
    body: 'Unstable goblin charges detonate 2.2 seconds after ignition. Hold [SHIFT] for Tactical Reflex, wait until the fuse drops under 0.35s, and press [F] to snap it into Stasis. When thrown with [T], the remaining milliseconds expire on impact.',
  },
  {
    id: 'cb_3',
    authorCrawler: 'Crawler Coolie (19th Edition)',
    edition: 'Entry #88 — Stairwell Dissolution Law',
    title: 'Killing Unkillable Enforcers (Rage Elementals)',
    body: 'Dungeon mobs—including Level 45 Rage Elementals spawned by hallway sanitation violations—are forbidden from descending stairwells. Lure an Elemental through the Borough doors onto the Boss Chamber’s Stairwell pad to vaporize it instantly.',
  },
  {
    id: 'cb_4',
    authorCrawler: 'Crawler Rosetta (20th Edition)',
    edition: 'Entry #109 — Iron Tangle Employee Portals',
    title: 'Why Everyone Gets a Stupid Conductor Hat',
    body: 'On Transit Floors like the Iron Tangle, colored lines only move away from the low-numbered stairwell stations. Fight forward to Stop #436 and step into the Employee Portal wearing the Souvenir Conductor’s Hat to jump straight to Station #48.',
  },
];
