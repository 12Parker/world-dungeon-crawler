/**
 * QuestsAndNPCs — Books 1–3 (Floors 1–4) supporting survivor cast, Dark Circus questline,
 * Iron Tangle transit deduction clues, and Zev's coded 90s-sitcom censorship puzzles.
 * Zero Floor 5+ spoilers.
 */
import type { SurvivorId, ZevCipherPuzzle } from '../types/game';

export interface SurvivorLore {
  id: SurvivorId;
  name: string;
  role: string;
  floor: 1 | 2 | 3 | 4;
  rescueLine: string;
  assistName: string;
  assistEffect: string;
  safeRoomChat: string;
  goldBonus: number;
}

export const SURVIVOR_ROSTER: Record<SurvivorId, SurvivorLore> = {
  imani: {
    id: 'imani',
    name: 'Imani',
    role: 'Meadow Lark Caretaker & Scout',
    floor: 1,
    rescueLine: '“Thank god! Those goblins pinned me behind this dumpster. Get me to the Safe Room and I’ll have your back!”',
    assistName: 'Imani Blade-Cover',
    assistEffect: 'Heals +28 HP & slashes nearby mobs for heavy bleed damage.',
    safeRoomChat: 'Imani is checking everyone’s bandages in the Bopca Safe Room and sharing goblin patrol routes.',
    goldBonus: 35,
  },
  elle_f1: {
    id: 'elle_f1',
    name: 'Elle McGibbons',
    role: 'Meadow Lark Resident (Future Frost Maiden)',
    floor: 1,
    rescueLine: '“Oh, Carl! About time you showed up—I was starting to think I’d have to smack these llamas with my walker!”',
    assistName: 'Elle Frost Snap',
    assistEffect: 'Chills every enemy in the room and deals arcane frost damage.',
    safeRoomChat: 'Elle is already roasting the System AI’s narration over hot broth.',
    goldBonus: 40,
  },
  brandon_chris: {
    id: 'brandon_chris',
    name: 'Brandon & Chris',
    role: 'Meadow Lark Brothers & Heavy Brawlers',
    floor: 2,
    rescueLine: '“We held off three Rev-Up recruiters with a crowbar! Count us in when you need a shockwave assist.”',
    assistName: 'Brothers’ Tag-Team Slam',
    assistEffect: 'Triggers a staggering shockwave around Carl and boosts armor briefly.',
    safeRoomChat: 'Brandon & Chris are comparing Moonshine Vat layouts with Mordecai.',
    goldBonus: 50,
  },
  guild_mentor: {
    id: 'guild_mentor',
    name: 'Guild Master Vex',
    role: 'Floor 3 Class Guild Trainer',
    floor: 3,
    rescueLine: '“Most crawlers rush right past the Class Guilds. Take this training manual—every skill just got sharper!”',
    assistName: 'Guild Tactical Buff',
    assistEffect: 'Grants +25 Mana and bonus XP to all active skills.',
    safeRoomChat: 'Mentor Vex left annotated schematics for your Earth-Exclusive class build.',
    goldBonus: 55,
  },
  abyss_crawlers: {
    id: 'abyss_crawlers',
    name: 'Trapped Line-4 Crawlers',
    role: 'Stranded Iron Tangle Survivors',
    floor: 4,
    rescueLine: '“We missed the express transfer before Stop #436 dropped! You cracked the Pooka schedule—take our flare kit!”',
    assistName: 'Survivor Flare Barrage',
    assistEffect: 'Fires homing distraction flares and weakens the Province Amalgam.',
    safeRoomChat: 'The rescued subway crawlers are mapping safe transfers back to Station #83.',
    goldBonus: 70,
  },
};

export interface TransitDeductionOption {
  id: string;
  label: string;
  routeSummary: string;
  isCorrect: boolean;
  feedback: string;
}

export const IRON_TANGLE_DEDUCTION_OPTIONS: TransitDeductionOption[] = [
  {
    id: 'route_every_5_express',
    label: 'Yellow Line → Every 5th Stop (Pooka Vial Schedule) → Express Transfer → Stop #436',
    routeSummary: 'Matches the Pooka drug-drop intervals and Named Express transfer slip.',
    isCorrect: true,
    feedback: 'DEDUCTION SOLVED! Stop #436 bypass unlocked: +65g, +250k Viewers, and the Ghoul Amalgam’s armor drops by 25%!',
  },
  {
    id: 'route_random_local',
    label: 'Stay on Local Yellow Line past Stop #400 with no transfer',
    routeSummary: 'Ignores the Pooka timetable and misses the Abyss platform.',
    isCorrect: false,
    feedback: 'Not quite — Mordecai notes Local trains loop endlessly outside the Abyss. Check the “every 5th stop” Pooka vial clue!',
  },
  {
    id: 'route_reverse_end',
    label: 'Ride backwards from Station #83 without the Conductor’s Hat',
    routeSummary: 'Triggers Employee Portal security lockout.',
    isCorrect: false,
    feedback: 'Security lockout! You need the Express Transfer every 5th stop PLUS your Souvenir Conductor’s Hat.',
  },
];

export const ZEV_CIPHER_PUZZLES: Record<2 | 3 | 4, ZevCipherPuzzle> = {
  2: {
    nextFloor: 3,
    censorAlert: 'BORANT CENSOR DRONE: 82% Audio Sweep Active',
    hint: 'Pick the 90s sitcom reference Zev understands so Borant censors think it’s harmless trivia.',
    options: [
      {
        id: 'zev2_ok',
        quote: '“Tell the viewers it feels like a show about nothing—just stay in the soup line before the timer hits zero!”',
        decodesCorrectly: true,
        zevReply: '“Haha, got it! *No soup for you!* (Coded: I logged the Floor 3 Dark Circus safe path and slipped you +45g!)”',
        bonusGold: 45,
        bonusViewers: 160000,
      },
      {
        id: 'zev2_bad',
        quote: '“We are secretly building a rebellion against the Borant Syndicate right now!”',
        decodesCorrectly: false,
        zevReply: '“SHH! *Censor static buzz* — You can’t say that out loud! Next time hide it in sitcom talk!”',
        bonusGold: 0,
        bonusViewers: 40000,
      },
      {
        id: 'zev2_meh',
        quote: '“Tell Odette my boxer shorts are 100% cotton.”',
        decodesCorrectly: false,
        zevReply: '“Weird flex, Carl! The viewers loved it, but I didn’t get a usable tactic from that.”',
        bonusGold: 15,
        bonusViewers: 95000,
      },
    ],
  },
  3: {
    nextFloor: 4,
    censorAlert: 'BORANT CENSOR DRONE: High-Risk Interview Flag',
    hint: 'Reference a famous 90s theme song to warn Zev about Floor 4’s train traps.',
    options: [
      {
        id: 'zev3_ok',
        quote: '“In West Philadelphia, born and raised, I definitely know how to take a cab to the right train stop!”',
        decodesCorrectly: true,
        zevReply: '“Oh! *Fresh Prince!* (Coded: Floor 4 Pooka vials drop every 5th stop — check your Transit Board [M]!)”',
        bonusGold: 60,
        bonusViewers: 210000,
      },
      {
        id: 'zev3_bad',
        quote: '“How do we hack the Iron Tangle subway map to break Floor 4?”',
        decodesCorrectly: false,
        zevReply: '“AUDIO MUTED BY SHOWRUNNER! Keep it coded, Carl!”',
        bonusGold: 0,
        bonusViewers: 45000,
      },
      {
        id: 'zev3_meh',
        quote: '“Donut says hello to the Princess Posse.”',
        decodesCorrectly: false,
        zevReply: '“Aww, adorable—the Posse tipped a little, though no intel got through.”',
        bonusGold: 20,
        bonusViewers: 110000,
      },
    ],
  },
  4: {
    nextFloor: 4,
    censorAlert: 'BORANT CENSOR DRONE: Maximum Broadcast Lock',
    hint: 'Slip a coded reminder about saving crawlers on the subway line.',
    options: [
      {
        id: 'zev4_ok',
        quote: '“So no one told you Floor 4 was gonna be this way—clap four times and we’ll be there for you!”',
        decodesCorrectly: true,
        zevReply: '“*I’ll be there for you!* (Coded: Destroy both Ghoul Generators before engaging the Amalgam!)”',
        bonusGold: 75,
        bonusViewers: 240000,
      },
      {
        id: 'zev4_bad',
        quote: '“Tell every crawler where the hidden employee portal is!”',
        decodesCorrectly: false,
        zevReply: '“CENSORED! That got bleeped across three star systems!”',
        bonusGold: 0,
        bonusViewers: 50000,
      },
      {
        id: 'zev4_meh',
        quote: '“Mongo is appalled by these train delays.”',
        decodesCorrectly: false,
        zevReply: '“Ha! True, though it didn’t beat the censor filter with a real clue.”',
        bonusGold: 20,
        bonusViewers: 100000,
      },
    ],
  },
};

export const FLOOR_CIRCUS_QUEST_STEPS = [
  'Circus Midway Clue: Ringmaster rigged the tent pillars with Soul-Crystal feedback fuses.',
  'Hall of Mirrors Clue: The Doomsday Core shares a resonance circuit with the Magister’s shield.',
  'Dark Circus Finale Clue: Destroyed the Ringmaster’s ledger! Doomsday Fuse extended +2.0s & Magister weakened!',
];
