/**
 * BarNpcData — all 16 Floor 1–4 Dungeon Bar & Safe Room NPCs with clickable seat hotspots,
 * flag-reactive greetings, d20 skill-check intel, and Minimap / Transit Board clue pins.
 * Strictly Floors 1–4 / Books 1–3 — zero Floor 5+ spoilers.
 */
import type { FloorNumber, SurvivorId } from '../types/game';
import type { CampaignFlagValue } from '../types/story';

export interface BarNpcClueDef {
  id: string;
  floor: FloorNumber;
  title: string;
  summary: string;
  pinRoomId: string;
  transitClue?: boolean;
  requiresRapport?: number;
  checkAbility?: 'CHA' | 'INT' | 'DEX';
  checkDc?: number;
  checkPrompt?: string;
}

export interface BarNpcDef {
  id: string;
  floor: FloorNumber;
  name: string;
  role: string;
  seatLabel: string;
  xPct: number;
  yPct: number;
  requiresRescued?: SurvivorId;
  greeting: string;
  flagReactions?: Array<{ flag: string; equals?: CampaignFlagValue; line: string }>;
  suggestedTopics: string[];
  clues: BarNpcClueDef[];
}

export const BAR_NPCS: BarNpcDef[] = [
  // Floor 1 — Seattle Cinderblock Borough
  {
    id: 'mordecai_f1',
    floor: 1,
    name: 'Mordecai',
    role: 'Rat-Kin Tutorial Guide',
    seatLabel: 'Left Stool',
    xPct: 17,
    yPct: 58,
    greeting: '“Sit down before you bleed on my ledger, Carl. Every corridor east hides either scrap you can wire together or a goblin trying to flatten you.”',
    flagReactions: [
      { flag: 'f1_footwear_stance', equals: 'barefoot', line: '“Still barefoot? Crazy as it sounds, the System AI loves it—don’t break a good streak.”' },
      { flag: 'f1_footwear_stance', equals: 'boots', line: '“You put boots ON? Good luck dodging the AI’s petty mood swings.”' },
    ],
    suggestedTopics: ['How do I beat the Gob-Dozer?', 'Where should we scout first?', 'Any crafting tricks?'],
    clues: [
      {
        id: 'clue_f1_mordecai_dozer',
        floor: 1,
        title: 'Gob-Dozer Charge Lanes',
        summary: 'Gob-Dozer telegraphs its steam-ram straight east/west in f1_r4—bait it into hitting pillars or drop a Cinderblock Claymore in its path.',
        pinRoomId: 'f1_r4',
      },
      {
        id: 'clue_f1_mordecai_staging',
        floor: 1,
        title: 'Engineer Staging Bypass',
        summary: 'Clearing the Goblin Engineer Staging Hall (f1_r3) strips extra reinforcement spam right before the Borough Boss.',
        pinRoomId: 'f1_r3',
        checkAbility: 'INT',
        checkDc: 11,
        checkPrompt: 'Cross-check Mordecai’s floor diagram',
      },
    ],
  },
  {
    id: 'squeaks_f1',
    floor: 1,
    name: 'Bopca #412 "Squeaks"',
    role: 'Taproom Custodian & Barkeep',
    seatLabel: 'Taproom Counter',
    xPct: 76,
    yPct: 48,
    greeting: '“Welcome to the Bopca Taproom! Four arms mean faster broth, cleaner mugs, and plenty of gossip slipped from the maintenance vents.”',
    suggestedTopics: ['Any hidden loot stashes?', 'Heard anything about powder crates?', 'How’s the goblin traffic?'],
    clues: [
      {
        id: 'clue_f1_squeaks_powder',
        floor: 1,
        title: 'Goblin Powder Cache',
        summary: 'The goblins stashed blast powder and salvage crates inside the Powder Cache & Armory (f1_r7).',
        pinRoomId: 'f1_r7',
      },
      {
        id: 'clue_f1_squeaks_bypass',
        floor: 1,
        title: 'Utility Bypass Stash',
        summary: 'A collapsed service hallway (f1_r8) hides untouched bonus loot behind cracked cinderblock rubble.',
        pinRoomId: 'f1_r8',
        checkAbility: 'CHA',
        checkDc: 10,
        checkPrompt: 'Sweet-talk Squeaks for vent rumors',
      },
    ],
  },
  {
    id: 'imani_f1',
    floor: 1,
    name: 'Imani',
    role: 'Meadow Lark Caretaker & Scout',
    seatLabel: 'Center Booth',
    xPct: 42,
    yPct: 58,
    requiresRescued: 'imani',
    greeting: '“Thanks again for pulling me off that barricade. I’ve been logging every patrol pattern I can spot from the doorway.”',
    suggestedTopics: ['Watch out for The Hoarder?', 'Is Elle safe nearby?', 'Any patrol blind spots?'],
    clues: [
      {
        id: 'clue_f1_imani_hoarder',
        floor: 1,
        title: 'Hoarder’s Trash Den Weakness',
        summary: 'The Hoarder mini-boss (f1_r2) packs heavy scrap armor, but keeps explosives right beside her junk piles.',
        pinRoomId: 'f1_r2',
      },
      {
        id: 'clue_f1_imani_elle',
        floor: 1,
        title: 'Meadow Lark Wing Location',
        summary: 'Elle McGibbons is still holding out in the Meadow Lark Wing (f1_r6)—bring bandages and clear the llamas fast.',
        pinRoomId: 'f1_r6',
        checkAbility: 'CHA',
        checkDc: 10,
        checkPrompt: 'Ask Imani about hidden Wing doors',
      },
    ],
  },
  {
    id: 'elle_f1',
    floor: 1,
    name: 'Elle McGibbons',
    role: 'Meadow Lark Resident',
    seatLabel: 'Back Alcove',
    xPct: 56,
    yPct: 56,
    requiresRescued: 'elle_f1',
    greeting: '“Well, this beats bingo night at Meadow Lark—barely. Hand me a hot broth and I’ll tell you where the noisy rats keep their fuses.”',
    suggestedTopics: ['What did you hear in the vents?', 'Mock the System AI with me', 'Any advice on llamas?'],
    clues: [
      {
        id: 'clue_f1_elle_crossroads',
        floor: 1,
        title: 'Llama Crossroads Sightline',
        summary: 'Don’t stand in open lanes at Meth-Llama Crossroads (f1_r1)—use the central rubble cover to dodge spit attacks.',
        pinRoomId: 'f1_r1',
      },
      {
        id: 'clue_f1_elle_stash',
        floor: 1,
        title: 'Hidden Tin-Can Wire Cache',
        summary: 'Goblin engineers dropped extra nichrome wire near f1_r3—great for crafting Arc-Toaster Mines on the bench.',
        pinRoomId: 'f1_r3',
        checkAbility: 'INT',
        checkDc: 11,
        checkPrompt: 'Decode Elle’s dry engineering hunch',
      },
    ],
  },

  // Floor 2 — The Rev-Up Moonshine Network
  {
    id: 'barnaby_f2',
    floor: 2,
    name: 'Barnaby the Bopca',
    role: 'Floor 2 Barkeep',
    seatLabel: 'Taproom Counter',
    xPct: 76,
    yPct: 48,
    greeting: '“Rev-Up syrup is banned on my taps—real moonshine only! What do you want to know about the cultist pipes?”',
    suggestedTopics: ['Where are the moonshine vats?', 'Any rush vaults worth hitting?', 'What about Rage Elementals?'],
    clues: [
      {
        id: 'clue_f2_barnaby_vats',
        floor: 2,
        title: 'Moonshine Vat Hall Layout',
        summary: 'Keg clusters in f2_r1 chain-detonate—snap one with Tactical Reflex [SHIFT]+[F] to wipe a whole cultist pack.',
        pinRoomId: 'f2_r1',
      },
      {
        id: 'clue_f2_barnaby_vault',
        floor: 2,
        title: 'Collapse Rush Plaza Vault',
        summary: 'Borough Plaza (f2_r8) holds high-tier salvage if you dare brave the final 60-second Collapse Rush.',
        pinRoomId: 'f2_r8',
        checkAbility: 'CHA',
        checkDc: 11,
        checkPrompt: 'Buy Barnaby’s ear for vault rumors',
      },
    ],
  },
  {
    id: 'salome_f2',
    floor: 2,
    name: '"Silver-Tier" Salome',
    role: 'Jaded MLM Recruiter',
    seatLabel: 'Left Stool',
    xPct: 17,
    yPct: 58,
    greeting: '“Don’t pitch me a downline, sweetie. I bought forty crates of Rev-Up glitter and all I got was a bad liver and floor keys.”',
    suggestedTopics: ['Where is the downline ledger?', 'How do we hurt the Krakaren?', 'What happened to the recruiters?'],
    clues: [
      {
        id: 'clue_f2_salome_ledger',
        floor: 2,
        title: 'Rev-Up Distribution Ledger',
        summary: 'The Distribution Hub (f2_r6) hides the downline ledger—pinching it exposes Krakaren recruitment routes.',
        pinRoomId: 'f2_r6',
        checkAbility: 'CHA',
        checkDc: 12,
        checkPrompt: 'Flatter Salome to spill the ledger room',
      },
      {
        id: 'clue_f2_salome_krakaren',
        floor: 2,
        title: 'Krakaren Cross-Slam Pattern',
        summary: 'In the Pyramid Apex (f2_r4), tentacles slam in a cross—and unlocked stairwell pads dissolve Rage Elementals!',
        pinRoomId: 'f2_r4',
      },
    ],
  },
  {
    id: 'meadow_lark_f2',
    floor: 2,
    name: 'Mordecai & Meadow Lark',
    role: 'Safe-Zone Booth Crew',
    seatLabel: 'Center Booth',
    xPct: 42,
    yPct: 58,
    greeting: '“Pull up a chair. Between Brandon & Chris swinging crowbars and The Juicer flexing downstairs, Floor 2 is chaos.”',
    flagReactions: [
      { flag: 'f1_meadow_lark_rescued', equals: true, line: '“Imani and Elle already put in a good word—Brandon & Chris are counting on you.”' },
    ],
    suggestedTopics: ['Where are Brandon & Chris?', 'How tough is The Juicer?', 'Any alchemy combos?'],
    clues: [
      {
        id: 'clue_f2_ml_brothers',
        floor: 2,
        title: 'Brandon & Chris Holdout',
        summary: 'Find the brothers pinned down in f2_r5 to unlock their heavy Tag-Team Slam assist ([R]).',
        pinRoomId: 'f2_r5',
      },
      {
        id: 'clue_f2_ml_juicer',
        floor: 2,
        title: 'The Juicer’s Squat Rack',
        summary: 'South of the Vat Hall (f2_r2), The Juicer telegraphs heavy overhead slams—Chalk-Dust Flashbangs ruin his rhythm.',
        pinRoomId: 'f2_r2',
        checkAbility: 'INT',
        checkDc: 11,
        checkPrompt: 'Review Juicer weakness schematics',
      },
    ],
  },
  {
    id: 'vexxil_f2',
    floor: 2,
    name: 'Vexxil "Double-Clip" Thorne',
    role: 'Speakeasy Fixer',
    seatLabel: 'Back Alcove',
    xPct: 56,
    yPct: 56,
    greeting: '“Desperado Club wants wreckers. Club Vanquisher wants choirboys. Either way, smart crawlers scout Floor 2’s cellar first.”',
    suggestedTopics: ['Tell me about the Speakeasy Cellar', 'Desperado vs. Vanquisher perks?', 'Got any contraband intel?'],
    clues: [
      {
        id: 'clue_f2_vexxil_cellar',
        floor: 2,
        title: 'Underground Speakeasy Cellar',
        summary: 'A quiet side cellar (f2_r7) holds alignment faction clues before Floor 3’s permanent club tattoo choice.',
        pinRoomId: 'f2_r7',
      },
      {
        id: 'clue_f2_vexxil_lobby',
        floor: 2,
        title: 'Diamond-Tier Lobby Ambush',
        summary: 'Expect cross-firing recruiters in f2_r3—bring a sticky mine or Phase-Step Potion before breaching.',
        pinRoomId: 'f2_r3',
        checkAbility: 'DEX',
        checkDc: 12,
        checkPrompt: 'Spot the hidden sketch on Vexxil’s cuff',
      },
    ],
  },

  // Floor 3 — Overworld Ruins, Class Guilds & Dark Circus
  {
    id: 'katia_f3',
    floor: 3,
    name: 'Katia Grim',
    role: 'Doppelgänger Vanguard',
    seatLabel: 'Left Stool',
    xPct: 17,
    yPct: 58,
    greeting: '“I’m still getting used to shifting mass like liquid steel, Carl—just call the stance [V] and I’ll slam straight through their shield.”',
    suggestedTopics: ['Best combo with your RAM stance?', 'Where is the Ruined Courtyard?', 'Feeling okay after transfiguration?'],
    clues: [
      {
        id: 'clue_f3_katia_courtyard',
        floor: 3,
        title: 'Illusory-Sky Courtyard Cover',
        summary: 'The Ruined Courtyard (f3_r1) looks bright and open, so use Katia’s SHIELD stance against Ruin Stalkers.',
        pinRoomId: 'f3_r1',
      },
      {
        id: 'clue_f3_katia_relay',
        floor: 3,
        title: 'Auxiliary Reactor Relay',
        summary: 'Hitting f3_r7 disrupts backup power to the Soul-Crystal Conduit before the Doomsday Reactor.',
        pinRoomId: 'f3_r7',
        checkAbility: 'INT',
        checkDc: 12,
        checkPrompt: 'Map Katia’s armor-mass breach line',
      },
    ],
  },
  {
    id: 'bram_f3',
    floor: 3,
    name: 'Bram "Calliope" Vance',
    role: 'Defected Circus Stagehand',
    seatLabel: 'Center Booth',
    xPct: 42,
    yPct: 58,
    greeting: '“Don’t trust the laughing mirrors or the calliope music. The Ringmaster wired Soul-Crystal feedback right into the tent poles.”',
    suggestedTopics: ['Where are the Circus clues?', 'How do we weaken the Magister?', 'Why did you defect?'],
    clues: [
      {
        id: 'clue_f3_bram_midway',
        floor: 3,
        title: 'Circus Midway Fuse Clue',
        summary: 'Search the Circus Midway (f3_r8) for Clue 1 explaining how the tent fuses link to the Doomsday Core.',
        pinRoomId: 'f3_r8',
      },
      {
        id: 'clue_f3_bram_mirrors',
        floor: 3,
        title: 'Hall of Mirrors Resonance',
        summary: 'The Hall of Mirrors (f3_r6) holds Clue 2—collecting both clues extends the Doomsday fuse by +2.0s and weakens the Magister!',
        pinRoomId: 'f3_r6',
        checkAbility: 'INT',
        checkDc: 12,
        checkPrompt: 'Decode Bram’s scribbled mirror circuit',
      },
    ],
  },
  {
    id: 'club_envoys_f3',
    floor: 3,
    name: 'Sal & Aurelia',
    role: 'Desperado & Vanquisher Envoys',
    seatLabel: 'Taproom Counter',
    xPct: 76,
    yPct: 48,
    greeting: '“One taproom, two rival club passes. Grab a drink, mind your Patch v4.12 glass flasks, and choose who gets your loyalty.”',
    suggestedTopics: ['Warn me about Patch v4.12', 'Desperado vs. Vanquisher lockout?', 'Any boss conduit tips?'],
    clues: [
      {
        id: 'clue_f3_envoys_conduit',
        floor: 3,
        title: 'Soul-Crystal Conduit Causeway',
        summary: 'Heavy arcane fire lines f3_r3—save a Patch-Compliant Molotov or Stasis Snap [F] for the breach.',
        pinRoomId: 'f3_r3',
      },
      {
        id: 'clue_f3_envoys_tent',
        floor: 3,
        title: 'Dark Circus Ringmaster Ledger',
        summary: 'Toppling the Dark Circus Tent mini-boss (f3_r2) strips extra Magister shielding inside the Reactor.',
        pinRoomId: 'f3_r2',
        checkAbility: 'CHA',
        checkDc: 12,
        checkPrompt: 'Play Sal and Aurelia against each other',
      },
    ],
  },
  {
    id: 'vex_f3',
    floor: 3,
    name: 'Guild Master Vex',
    role: 'Class Guild Trainer',
    seatLabel: 'Back Alcove',
    xPct: 56,
    yPct: 56,
    requiresRescued: 'guild_mentor',
    greeting: '“Good instincts coming back to the Sanctum. The Doomsday Core isn’t a bomb you dodge—it’s a fuse you catch.”',
    suggestedTopics: ['How do we survive the Doomsday Core?', 'Check my class build synergy', 'Any Cookbook tips?'],
    clues: [
      {
        id: 'clue_f3_vex_doomsday',
        floor: 3,
        title: 'Doomsday Core Stasis Capture',
        summary: 'In f3_r4, hold [SHIFT] Tactical Reflex when the Core destabilizes and press [F] to snap it into Stasis!',
        pinRoomId: 'f3_r4',
      },
      {
        id: 'clue_f3_vex_harmonic',
        floor: 3,
        title: 'Harmonic Resonator Formula',
        summary: 'Pair a Wax Capsule + Soul-Crystal Dust + Nichrome Wire at the Workbench to pierce Magister shields.',
        pinRoomId: 'f3_r4',
        checkAbility: 'INT',
        checkDc: 13,
        checkPrompt: 'Inspect Vex’s crystal resonance equations',
      },
    ],
  },

  // Floor 4 — The Iron Tangle
  {
    id: 'whistlestop_f4',
    floor: 4,
    name: 'Conductor Barnaby Vance',
    role: 'Station #83 Rail Veteran',
    seatLabel: 'Taproom Counter',
    xPct: 76,
    yPct: 48,
    greeting: '“Coffee’s burnt, lines only run forward past Station #80, and nobody reads the fine print on the Souvenir Conductor’s Hat.”',
    suggestedTopics: ['How does the Employee Portal work?', 'Where are the Ghoul Generators?', 'Any map clues?'],
    clues: [
      {
        id: 'clue_f4_vance_portal',
        floor: 4,
        title: 'Stop #436 Employee Portal Rule',
        summary: 'Wear the Souvenir Conductor’s Hat into Stop #436 (f4_r3) to unlock the reverse Employee Portal behind Station #48!',
        pinRoomId: 'f4_r3',
        transitClue: true,
      },
      {
        id: 'clue_f4_vance_gen_a',
        floor: 4,
        title: 'Ghoul Generator Car A',
        summary: 'One bio-reactor sits right off Station #83 in f4_r5—wreck it early to thin out Station #48 ghouls.',
        pinRoomId: 'f4_r5',
        checkAbility: 'CHA',
        checkDc: 11,
        checkPrompt: 'Swap rail stories for Generator A intel',
      },
    ],
  },
  {
    id: 'squad_f4',
    floor: 4,
    name: 'Elle & Katia',
    role: 'Iron Tangle Squad Booth',
    seatLabel: 'Left Stool',
    xPct: 17,
    yPct: 58,
    greeting: '“Don’t look down between the cars. One wrong step on the third rail and Donut’s going to write a scathing obituary.”',
    flagReactions: [
      { flag: 'f1_meadow_lark_rescued', equals: true, line: '“Elle smirks: ‘Still glad you ditched my walker back on Floor 1, Carl—frost magic rides much faster.’”' },
    ],
    suggestedTopics: ['Check on trapped Line-4 crawlers', 'How do we prep for the Amalgam?', 'Yellow Line chokepoints?'],
    clues: [
      {
        id: 'clue_f4_squad_abyss',
        floor: 4,
        title: 'Abyss Siding Survivor Rescue',
        summary: 'Trapped Line-4 crawlers are pinned on Abyss Siding (f4_r8)—free them for the Survivor Flare Barrage ([R])!',
        pinRoomId: 'f4_r8',
      },
      {
        id: 'clue_f4_squad_gen_b',
        floor: 4,
        title: 'Ghoul Generator Car B',
        summary: 'The second Ghoul Generator hides south of Engine Bulkhead in f4_r7. Kill both before hitting Station #48.',
        pinRoomId: 'f4_r7',
        checkAbility: 'INT',
        checkDc: 12,
        checkPrompt: 'Trace train vibration lines with Katia',
      },
    ],
  },
  {
    id: 'pip_f4',
    floor: 4,
    name: 'Slick-Ear Pip',
    role: 'Pooka Timetable Informant',
    seatLabel: 'Center Booth',
    xPct: 42,
    yPct: 58,
    greeting: '“Easy, easy—I’m not dealing, I’m drinking! Everybody knows the Yellow Line drops follow a timetable if you pay attention.”',
    suggestedTopics: ['What’s the Pooka vial interval?', 'Which express car holds the slip?', 'Where’s the Pooka Dealer?'],
    clues: [
      {
        id: 'clue_f4_pip_schedule',
        floor: 4,
        title: 'Every 5th Stop Pooka Schedule',
        summary: 'Pooka vials drop on every 5th stop along the Yellow Line—match that pattern on Transit Board [M] to crack Stop #436!',
        pinRoomId: 'f4_r2',
        transitClue: true,
      },
      {
        id: 'clue_f4_pip_express',
        floor: 4,
        title: 'Express Transfer Car Slip',
        summary: 'Grab the Named Express Transfer slip inside f4_r6 to cut 25% off the Station #48 Ghoul Amalgam’s armor.',
        pinRoomId: 'f4_r6',
        transitClue: true,
        checkAbility: 'DEX',
        checkDc: 11,
        checkPrompt: 'Palm Pip’s folded transfer schedule',
      },
    ],
  },
  {
    id: 'mordecai_f4',
    floor: 4,
    name: 'Mordecai',
    role: 'Station #83 Strategist',
    seatLabel: 'Back Alcove',
    xPct: 56,
    yPct: 56,
    greeting: '“This is the big Act I hurdle, Carl. Generators down, Transit Board solved, Conductor’s Hat strapped on—then Station #48.”',
    flagReactions: [
      { flag: 'f3_cookbook_25th_unlocked', equals: true, line: '“Mordecai lowers his voice: ‘And keep that book shut whenever the showrunner audit flashes.’”' },
    ],
    suggestedTopics: ['Final checklist for Station #48', 'Amalgam armor counter?', 'Yellow Line Car #2 strategy?'],
    clues: [
      {
        id: 'clue_f4_mordecai_amalgam',
        floor: 4,
        title: 'Station #48 Amalgam Counter',
        summary: 'Destroy both Generators and crack Transit Board [M] before breaching f4_r4—Thermite charges peel its armor fast.',
        pinRoomId: 'f4_r4',
      },
      {
        id: 'clue_f4_mordecai_chokepoint',
        floor: 4,
        title: 'Yellow Line Car #2 Poles',
        summary: 'Use the grab-poles inside f4_r1 to break ghouls into narrow lanes for Third-Rail Arc Mines.',
        pinRoomId: 'f4_r1',
        checkAbility: 'INT',
        checkDc: 12,
        checkPrompt: 'Review Mordecai’s final F4 briefing',
      },
    ],
  },
];

export function getBarNpcsForFloor(floor: FloorNumber): BarNpcDef[] {
  return BAR_NPCS.filter((n) => n.floor === floor);
}

export function getNpcGreetingWithFlags(npc: BarNpcDef, flags: Record<string, CampaignFlagValue>): string {
  const extra = (npc.flagReactions ?? [])
    .filter((r) => (r.equals !== undefined ? flags[r.flag] === r.equals : Boolean(flags[r.flag])))
    .map((r) => r.line);
  return extra.length > 0 ? `${npc.greeting} ${extra[0]}` : npc.greeting;
}
