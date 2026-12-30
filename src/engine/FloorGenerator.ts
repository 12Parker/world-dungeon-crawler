import type { DoorDirection, FloorNumber, RoomKind, SurvivorId } from '../types/game';

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'wall' | 'pillar' | 'train_pole' | 'moonshine_vat';
}

export interface EnemySpawnDef {
  kind:
    | 'goblin'
    | 'meth_llama'
    | 'hoarder_miniboss'
    | 'gobdozer_boss'
    | 'revup_cultist'
    | 'juicer_miniboss'
    | 'krakaren_boss'
    | 'ruin_stalker'
    | 'circus_miniboss'
    | 'magister_boss'
    | 'bonker'
    | 'shock_chomper'
    | 'pooka_miniboss'
    | 'ghoul_amalgam_boss';
  name: string;
  x: number;
  y: number;
  hp: number;
  speed: number;
  radius: number;
  damage: number;
  isBoss?: boolean;
  isMiniBoss?: boolean;
  telegraphPattern?: 'charge_lane' | 'tentacle_cross' | 'arcane_nova' | 'amalgam_leap';
  color: string;
}

export interface JunkPickupDef {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface BarrelDef {
  id: string;
  x: number;
  y: number;
}

export interface SurvivorSpawnDef {
  id: SurvivorId;
  name: string;
  role: string;
  x: number;
  y: number;
}

export interface ClueSpawnDef {
  id: string;
  label: string;
  kind: 'circus' | 'transit' | 'guild';
  text: string;
  x: number;
  y: number;
}

export interface GeneratorSpawnDef {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
}

export const ROOM_BASE_W = 1040;
export const ROOM_BASE_H = 620;
export const ROOM_WIDTH = 1520;
export const ROOM_HEIGHT = 920;

export type WorldInterestPointKind =
  | 'loot_chest'
  | 'supply_crates'
  | 'rubble_stash'
  | 'field_workbench'
  | 'broadcast_beacon'
  | 'moonshine_tap'
  | 'crawler_pack';

export interface WorldInterestPointDef {
  id: string;
  kind: WorldInterestPointKind;
  name: string;
  x: number;
  y: number;
  rot?: number;
  flavorText?: string;
  looted?: boolean;
}

export interface RoomBlueprint {
  id: string;
  gx: number;
  gy: number;
  title: string;
  kind: RoomKind;
  theme: 'cinderblock' | 'borough_mlm' | 'overworld_sky' | 'iron_tangle_train';
  doors: Partial<Record<DoorDirection, string>>;
  safeRoom?: { x: number; y: number; w: number; h: number; label: string };
  stairwell?: { x: number; y: number; radius: number; requiresPortalFirst?: boolean };
  employeePortal?: { x: number; y: number; radius: number };
  doomsdayCorePos?: { x: number; y: number };
  survivor?: SurvivorSpawnDef;
  clue?: ClueSpawnDef;
  generator?: GeneratorSpawnDef;
  walls: WallRect[];
  enemies: EnemySpawnDef[];
  junk: JunkPickupDef[];
  barrels: BarrelDef[];
  pois?: WorldInterestPointDef[];
}

export interface FloorGraphBlueprint {
  floor: FloorNumber;
  width: number;
  height: number;
  startRoomId: string;
  playerStart: { x: number; y: number };
  rooms: RoomBlueprint[];
}

export function generateFloorGraph(floor: FloorNumber, spawnExtraBarrels: boolean): FloorGraphBlueprint {
  return scaleAndEnrichFloor(generateBaseFloorGraph(floor, spawnExtraBarrels));
}

function generateBaseFloorGraph(floor: FloorNumber, spawnExtraBarrels: boolean): FloorGraphBlueprint {
  const width = ROOM_BASE_W;
  const height = ROOM_BASE_H;

  if (floor === 1) {
    return {
      floor: 1,
      width,
      height,
      startRoomId: 'f1_r0',
      playerStart: { x: 145, y: 155 },
      rooms: [
        {
          id: 'f1_r0',
          gx: 0,
          gy: 1,
          title: 'Collapsed Entry & Bopca Safe Room',
          kind: 'safe_hub',
          theme: 'cinderblock',
          doors: { E: 'f1_r1', S: 'f1_r5' },
          safeRoom: { x: 42, y: 42, w: 225, h: 170, label: 'BOPCA SAFE ROOM & WC' },
          walls: [{ x: 540, y: 150, w: 36, h: 290, kind: 'wall' }],
          enemies: [
            { kind: 'goblin', name: 'Tutorial Goblin Scout', x: 730, y: 310, hp: 52, speed: 78, radius: 16, damage: 8, color: '#6ea843' },
          ],
          junk: [{ id: 'f1_j0', name: 'Loose Cinderblock Brick', x: 430, y: 430 }],
          barrels: [{ id: 'f1_b0', x: 690, y: 210 }],
        },
        {
          id: 'f1_r1',
          gx: 1,
          gy: 1,
          title: 'Meth-Llama Crossroads',
          kind: 'combat',
          theme: 'cinderblock',
          doors: { W: 'f1_r0', N: 'f1_r2', E: 'f1_r3', S: 'f1_r6' },
          walls: [
            { x: 360, y: 190, w: 46, h: 46, kind: 'pillar' },
            { x: 640, y: 380, w: 46, h: 46, kind: 'pillar' },
          ],
          enemies: [
            { kind: 'goblin', name: 'Goblin Scrapper', x: 460, y: 230, hp: 62, speed: 84, radius: 16, damage: 10, color: '#6ea843' },
            { kind: 'meth_llama', name: 'Bad-Batch Meth Llama', x: 630, y: 270, hp: 105, speed: 96, radius: 20, damage: 14, color: '#d49b4b' },
            { kind: 'goblin', name: 'Goblin Torch-Bearer', x: 560, y: 450, hp: 62, speed: 84, radius: 16, damage: 10, color: '#6ea843' },
          ],
          junk: [
            { id: 'f1_j1', name: 'Cracked Llama Pipe', x: 520, y: 170 },
            { id: 'f1_j2', name: 'Goblin Gold Molar', x: 740, y: 460 },
          ],
          barrels: spawnExtraBarrels ? [{ id: 'f1_b1', x: 510, y: 315 }, { id: 'f1_b1x', x: 720, y: 210 }] : [{ id: 'f1_b1', x: 510, y: 315 }],
        },
        {
          id: 'f1_r2',
          gx: 1,
          gy: 0,
          title: 'The Hoarder’s Trash Den [Mini-Boss]',
          kind: 'miniboss',
          theme: 'cinderblock',
          doors: { S: 'f1_r1', E: 'f1_r7' },
          walls: [
            { x: 280, y: 240, w: 55, h: 120, kind: 'wall' },
            { x: 700, y: 240, w: 55, h: 120, kind: 'wall' },
          ],
          enemies: [
            {
              kind: 'hoarder_miniboss',
              name: 'The Neighborhood Hoarder [MINI-BOSS]',
              x: 520,
              y: 220,
              hp: 250,
              speed: 62,
              radius: 28,
              damage: 18,
              isMiniBoss: true,
              telegraphPattern: 'arcane_nova',
              color: '#a38252',
            },
            { kind: 'goblin', name: 'Trash-Pile Ratling', x: 420, y: 320, hp: 48, speed: 92, radius: 14, damage: 8, color: '#6ea843' },
          ],
          junk: [
            { id: 'f1_j3', name: 'Soggy Spanish Coupon Stack', x: 390, y: 165 },
            { id: 'f1_j4', name: 'Broken Toaster Coil', x: 640, y: 175 },
          ],
          barrels: [{ id: 'f1_b2', x: 520, y: 370 }],
        },
        {
          id: 'f1_r5',
          gx: 0,
          gy: 2,
          title: 'Imani’s Barricade (Meadow Lark Rescue)',
          kind: 'rescue',
          theme: 'cinderblock',
          doors: { N: 'f1_r0', E: 'f1_r6' },
          survivor: { id: 'imani', name: 'Imani', role: 'Meadow Lark Caretaker', x: 260, y: 470 },
          walls: [{ x: 380, y: 330, w: 48, h: 110, kind: 'wall' }],
          enemies: [
            { kind: 'goblin', name: 'Goblin Ambush Sapper', x: 580, y: 260, hp: 60, speed: 84, radius: 16, damage: 9, color: '#6ea843' },
            { kind: 'goblin', name: 'Goblin Crowbar Thug', x: 650, y: 430, hp: 64, speed: 82, radius: 16, damage: 10, color: '#6ea843' },
          ],
          junk: [{ id: 'f1_j5b', name: 'Bandage Tin Lid', x: 490, y: 480 }],
          barrels: [{ id: 'f1_b5b', x: 610, y: 340 }],
        },
        {
          id: 'f1_r6',
          gx: 1,
          gy: 2,
          title: 'Meadow Lark Wing (Elle Rescue)',
          kind: 'rescue',
          theme: 'cinderblock',
          doors: { W: 'f1_r5', N: 'f1_r1', E: 'f1_r4' },
          survivor: { id: 'elle_f1', name: 'Elle McGibbons', role: 'Meadow Lark Resident', x: 520, y: 485 },
          walls: [
            { x: 340, y: 260, w: 46, h: 46, kind: 'pillar' },
            { x: 680, y: 260, w: 46, h: 46, kind: 'pillar' },
          ],
          enemies: [
            { kind: 'meth_llama', name: 'Hallway Spit-Llama', x: 520, y: 240, hp: 102, speed: 95, radius: 20, damage: 13, color: '#d49b4b' },
            { kind: 'goblin', name: 'Goblin Orderly-Biter', x: 640, y: 380, hp: 60, speed: 86, radius: 16, damage: 9, color: '#6ea843' },
          ],
          junk: [{ id: 'f1_j6', name: 'Bent Chrome Walker Leg', x: 410, y: 420 }],
          barrels: [{ id: 'f1_b6', x: 520, y: 330 }],
        },
        {
          id: 'f1_r7',
          gx: 2,
          gy: 0,
          title: 'Goblin Powder Cache & Armory',
          kind: 'combat',
          theme: 'cinderblock',
          doors: { W: 'f1_r2', E: 'f1_r8', S: 'f1_r3' },
          walls: [{ x: 480, y: 260, w: 80, h: 46, kind: 'wall' }],
          enemies: [
            { kind: 'goblin', name: 'Powder-Keg Goblin', x: 420, y: 190, hp: 66, speed: 86, radius: 16, damage: 10, color: '#6ea843' },
            { kind: 'goblin', name: 'Goblin Pyromancer', x: 660, y: 400, hp: 72, speed: 84, radius: 16, damage: 12, color: '#6ea843' },
          ],
          junk: [{ id: 'f1_j7', name: 'Scorched Fuse Spool', x: 520, y: 460 }],
          barrels: [
            { id: 'f1_b7a', x: 350, y: 310 },
            { id: 'f1_b7b', x: 690, y: 220 },
          ],
        },
        {
          id: 'f1_r8',
          gx: 3,
          gy: 0,
          title: 'Collapsed Utility Bypass (Bonus Loot)',
          kind: 'combat',
          theme: 'cinderblock',
          doors: { W: 'f1_r7', S: 'f1_r3' },
          walls: [{ x: 500, y: 190, w: 46, h: 46, kind: 'pillar' }, { x: 500, y: 390, w: 46, h: 46, kind: 'pillar' }],
          enemies: [
            { kind: 'meth_llama', name: 'Irradiated Street Llama', x: 640, y: 260, hp: 112, speed: 96, radius: 20, damage: 14, color: '#d49b4b' },
            { kind: 'goblin', name: 'Tunnel Looter', x: 410, y: 380, hp: 62, speed: 88, radius: 15, damage: 9, color: '#6ea843' },
          ],
          junk: [
            { id: 'f1_j8a', name: 'Copper Conduit Scrap', x: 760, y: 180 },
            { id: 'f1_j8b', name: 'Crushed Energy Can', x: 760, y: 440 },
          ],
          barrels: [{ id: 'f1_b8', x: 520, y: 310 }],
        },
        {
          id: 'f1_r3',
          gx: 2,
          gy: 1,
          title: 'Goblin Engineer Staging Hall',
          kind: 'combat',
          theme: 'cinderblock',
          doors: { W: 'f1_r1', N: 'f1_r7', S: 'f1_r4' },
          walls: [{ x: 495, y: 225, w: 42, h: 170, kind: 'wall' }],
          enemies: [
            { kind: 'goblin', name: 'Goblin Wrench-Gremlin', x: 610, y: 220, hp: 68, speed: 86, radius: 16, damage: 11, color: '#6ea843' },
            { kind: 'meth_llama', name: 'Agitated Spit-Llama', x: 650, y: 390, hp: 110, speed: 96, radius: 20, damage: 15, color: '#d49b4b' },
          ],
          junk: [{ id: 'f1_j5', name: 'Rusty Dozer Sprocket', x: 775, y: 280 }],
          barrels: [{ id: 'f1_b3', x: 600, y: 310 }],
        },
        {
          id: 'f1_r4',
          gx: 2,
          gy: 2,
          title: 'Borough Boss: Gob-Dozer & Stairwell',
          kind: 'boss_stairs',
          theme: 'cinderblock',
          doors: { N: 'f1_r3', W: 'f1_r6' },
          stairwell: { x: 890, y: 495, radius: 42 },
          walls: [
            { x: 310, y: 280, w: 46, h: 46, kind: 'pillar' },
            { x: 680, y: 280, w: 46, h: 46, kind: 'pillar' },
          ],
          enemies: [
            {
              kind: 'gobdozer_boss',
              name: 'Gob-Dozer: Steam Death Machine',
              x: 560,
              y: 380,
              hp: 390,
              speed: 66,
              radius: 35,
              damage: 24,
              isBoss: true,
              telegraphPattern: 'charge_lane',
              color: '#d96528',
            },
          ],
          junk: [],
          barrels: [{ id: 'f1_b4', x: 420, y: 440 }, { id: 'f1_b5', x: 740, y: 190 }],
        },
      ],
    };
  }

  if (floor === 2) {
    return {
      floor: 2,
      width,
      height,
      startRoomId: 'f2_r0',
      playerStart: { x: 145, y: 155 },
      rooms: [
        {
          id: 'f2_r0',
          gx: 0,
          gy: 1,
          title: 'Safe Room • Rev-Up Free Zone',
          kind: 'safe_hub',
          theme: 'borough_mlm',
          doors: { E: 'f2_r1', N: 'f2_r5' },
          safeRoom: { x: 42, y: 42, w: 225, h: 170, label: 'SAFE ROOM • REV-UP FREE DINER' },
          walls: [{ x: 560, y: 180, w: 54, h: 54, kind: 'moonshine_vat' }],
          enemies: [
            { kind: 'revup_cultist', name: 'Rev-Up Flyer Distributor', x: 720, y: 320, hp: 82, speed: 86, radius: 17, damage: 12, color: '#45b5a8' },
          ],
          junk: [{ id: 'f2_j0', name: 'Glossy Pyramid Pamphlet', x: 470, y: 390 }],
          barrels: [{ id: 'f2_b0', x: 660, y: 240 }],
        },
        {
          id: 'f2_r5',
          gx: 0,
          gy: 0,
          title: 'Brandon & Chris Holdout (Rescue)',
          kind: 'rescue',
          theme: 'borough_mlm',
          doors: { S: 'f2_r0', E: 'f2_r6' },
          survivor: { id: 'brandon_chris', name: 'Brandon & Chris', role: 'Meadow Lark Brothers', x: 245, y: 175 },
          walls: [{ x: 480, y: 240, w: 54, h: 54, kind: 'moonshine_vat' }],
          enemies: [
            { kind: 'revup_cultist', name: 'Bronze-Tier Recruiter', x: 620, y: 210, hp: 96, speed: 88, radius: 17, damage: 13, color: '#45b5a8' },
            { kind: 'meth_llama', name: 'Cornered Spit-Llama', x: 640, y: 420, hp: 118, speed: 96, radius: 20, damage: 14, color: '#d49b4b' },
          ],
          junk: [{ id: 'f2_j5', name: 'Protein Powder Scoop', x: 430, y: 430 }],
          barrels: [{ id: 'f2_b5b', x: 560, y: 340 }],
        },
        {
          id: 'f2_r6',
          gx: 1,
          gy: 0,
          title: 'Rev-Up Distribution Hub',
          kind: 'combat',
          theme: 'borough_mlm',
          doors: { W: 'f2_r5', S: 'f2_r1', E: 'f2_r4' },
          walls: [
            { x: 350, y: 260, w: 56, h: 56, kind: 'moonshine_vat' },
            { x: 650, y: 260, w: 56, h: 56, kind: 'moonshine_vat' },
          ],
          enemies: [
            { kind: 'revup_cultist', name: 'Regional Coordinator', x: 520, y: 210, hp: 108, speed: 90, radius: 17, damage: 14, color: '#45b5a8' },
            { kind: 'revup_cultist', name: 'Silver-Tier Hustler', x: 520, y: 410, hp: 102, speed: 88, radius: 17, damage: 13, color: '#45b5a8' },
          ],
          junk: [{ id: 'f2_j6', name: 'Crushed Moonshine Can', x: 750, y: 185 }],
          barrels: [{ id: 'f2_b6', x: 520, y: 310 }],
        },
        {
          id: 'f2_r1',
          gx: 1,
          gy: 1,
          title: 'Bootleg Moonshine Vat Hall',
          kind: 'combat',
          theme: 'borough_mlm',
          doors: { W: 'f2_r0', N: 'f2_r6', S: 'f2_r2', E: 'f2_r3' },
          walls: [
            { x: 380, y: 195, w: 56, h: 56, kind: 'moonshine_vat' },
            { x: 620, y: 360, w: 56, h: 56, kind: 'moonshine_vat' },
          ],
          enemies: [
            { kind: 'revup_cultist', name: 'Rev-Up Downline Recruiter', x: 495, y: 240, hp: 92, speed: 88, radius: 17, damage: 13, color: '#45b5a8' },
            { kind: 'revup_cultist', name: 'Moonshine Chemist', x: 665, y: 250, hp: 92, speed: 88, radius: 17, damage: 13, color: '#45b5a8' },
            { kind: 'meth_llama', name: 'Moonshine Spit-Llama', x: 545, y: 450, hp: 118, speed: 96, radius: 20, damage: 15, color: '#d49b4b' },
          ],
          junk: [{ id: 'f2_j1', name: 'Empty Rev-Up Jug', x: 510, y: 150 }],
          barrels: spawnExtraBarrels ? [{ id: 'f2_b1', x: 515, y: 320 }, { id: 'f2_b1x', x: 760, y: 420 }] : [{ id: 'f2_b1', x: 515, y: 320 }],
        },
        {
          id: 'f2_r2',
          gx: 1,
          gy: 2,
          title: 'The Juicer’s Squat Rack [Mini-Boss]',
          kind: 'miniboss',
          theme: 'borough_mlm',
          doors: { N: 'f2_r1', E: 'f2_r7' },
          walls: [
            { x: 320, y: 270, w: 48, h: 48, kind: 'pillar' },
            { x: 670, y: 270, w: 48, h: 48, kind: 'pillar' },
          ],
          enemies: [
            {
              kind: 'juicer_miniboss',
              name: 'The Juicer: Roided Gym Boss [MINI-BOSS]',
              x: 520,
              y: 390,
              hp: 310,
              speed: 78,
              radius: 27,
              damage: 21,
              isMiniBoss: true,
              telegraphPattern: 'charge_lane',
              color: '#e07a38',
            },
          ],
          junk: [{ id: 'f2_j2', name: 'Crushed Electrolyte Tub', x: 440, y: 470 }],
          barrels: [{ id: 'f2_b2', x: 520, y: 250 }],
        },
        {
          id: 'f2_r7',
          gx: 2,
          gy: 2,
          title: 'Underground Speakeasy Cellar',
          kind: 'combat',
          theme: 'borough_mlm',
          doors: { W: 'f2_r2', N: 'f2_r3', E: 'f2_r8' },
          walls: [{ x: 495, y: 250, w: 58, h: 58, kind: 'moonshine_vat' }],
          enemies: [
            { kind: 'goblin', name: 'Speakeasy Bouncer Goblin', x: 430, y: 220, hp: 78, speed: 88, radius: 16, damage: 12, color: '#6ea843' },
            { kind: 'revup_cultist', name: 'Moonshine Smuggler', x: 680, y: 380, hp: 105, speed: 90, radius: 17, damage: 14, color: '#45b5a8' },
          ],
          junk: [{ id: 'f2_j7', name: 'Corked Hooch Bottle', x: 380, y: 430 }],
          barrels: [
            { id: 'f2_b7a', x: 610, y: 200 },
            { id: 'f2_b7b', x: 610, y: 420 },
          ],
        },
        {
          id: 'f2_r8',
          gx: 3,
          gy: 2,
          title: 'Borough Plaza (Collapse Rush Vault)',
          kind: 'combat',
          theme: 'borough_mlm',
          doors: { W: 'f2_r7', N: 'f2_r3' },
          walls: [{ x: 490, y: 280, w: 52, h: 52, kind: 'pillar' }],
          enemies: [
            { kind: 'meth_llama', name: 'Plaza Bull-Llama', x: 640, y: 230, hp: 125, speed: 98, radius: 21, damage: 16, color: '#d49b4b' },
            { kind: 'revup_cultist', name: 'Platinum-Tier Enforcer', x: 640, y: 400, hp: 118, speed: 92, radius: 18, damage: 15, color: '#45b5a8' },
          ],
          junk: [
            { id: 'f2_j8a', name: 'Bent Borough Street Sign', x: 760, y: 240 },
            { id: 'f2_j8b', name: 'Golden MLM Pin', x: 760, y: 400 },
          ],
          barrels: [{ id: 'f2_b8', x: 520, y: 170 }],
        },
        {
          id: 'f2_r3',
          gx: 2,
          gy: 1,
          title: 'Regional Diamond-Tier Lobby',
          kind: 'combat',
          theme: 'borough_mlm',
          doors: { W: 'f2_r1', S: 'f2_r7', N: 'f2_r4' },
          walls: [{ x: 495, y: 240, w: 58, h: 58, kind: 'moonshine_vat' }],
          enemies: [
            { kind: 'revup_cultist', name: 'Diamond-Tier Upliner', x: 620, y: 230, hp: 112, speed: 90, radius: 18, damage: 15, color: '#45b5a8' },
            { kind: 'revup_cultist', name: 'Emerald-Tier Enforcer', x: 620, y: 410, hp: 112, speed: 90, radius: 18, damage: 15, color: '#45b5a8' },
          ],
          junk: [{ id: 'f2_j3', name: 'Severed Krakaren Sucker', x: 760, y: 310 }],
          barrels: [{ id: 'f2_b3', x: 635, y: 315 }],
        },
        {
          id: 'f2_r4',
          gx: 2,
          gy: 0,
          title: 'Pyramid Apex: Krakaren Clone & Stairwell',
          kind: 'boss_stairs',
          theme: 'borough_mlm',
          doors: { S: 'f2_r3', W: 'f2_r6' },
          stairwell: { x: 890, y: 145, radius: 42 },
          walls: [
            { x: 330, y: 265, w: 52, h: 52, kind: 'moonshine_vat' },
            { x: 675, y: 265, w: 52, h: 52, kind: 'moonshine_vat' },
          ],
          enemies: [
            {
              kind: 'krakaren_boss',
              name: 'Krakaren MLM Clone (Borough Boss)',
              x: 525,
              y: 235,
              hp: 470,
              speed: 60,
              radius: 36,
              damage: 25,
              isBoss: true,
              telegraphPattern: 'tentacle_cross',
              color: '#e04f5f',
            },
          ],
          junk: [],
          barrels: [{ id: 'f2_b4', x: 430, y: 185 }, { id: 'f2_b5', x: 640, y: 410 }],
        },
      ],
    };
  }

  if (floor === 3) {
    return {
      floor: 3,
      width,
      height,
      startRoomId: 'f3_r0',
      playerStart: { x: 145, y: 310 },
      rooms: [
        {
          id: 'f3_r0',
          gx: 0,
          gy: 1,
          title: 'Mordecai’s Guild & Transformation Beds',
          kind: 'safe_hub',
          theme: 'overworld_sky',
          doors: { E: 'f3_r1', S: 'f3_r5' },
          safeRoom: { x: 42, y: 215, w: 215, h: 185, label: 'TUTORIAL GUILD & CLASS BEDS' },
          walls: [{ x: 560, y: 165, w: 48, h: 48, kind: 'pillar' }, { x: 560, y: 410, w: 48, h: 48, kind: 'pillar' }],
          enemies: [
            { kind: 'ruin_stalker', name: 'Nightgaunt Scout', x: 740, y: 310, hp: 120, speed: 96, radius: 18, damage: 15, color: '#5889c4' },
          ],
          junk: [{ id: 'f3_j0', name: 'Torn Circus Flyer', x: 460, y: 310 }],
          barrels: [{ id: 'f3_b0', x: 680, y: 235 }],
        },
        {
          id: 'f3_r5',
          gx: 0,
          gy: 2,
          title: 'Class Guild Mentor Sanctum',
          kind: 'guild',
          theme: 'overworld_sky',
          doors: { N: 'f3_r0', E: 'f3_r6' },
          survivor: { id: 'guild_mentor', name: 'Guild Master Vex', role: 'Class Guild Trainer', x: 255, y: 425 },
          clue: {
            id: 'clue_f3_guild',
            label: 'Guild Manual',
            kind: 'guild',
            text: 'Primal and Earth-Exclusive classes gain amplified scaling inside the Doomsday Reactor chamber.',
            x: 520,
            y: 310,
          },
          walls: [{ x: 380, y: 230, w: 46, h: 46, kind: 'pillar' }],
          enemies: [
            { kind: 'ruin_stalker', name: 'Guild Courtyard Gargoyle', x: 690, y: 270, hp: 132, speed: 96, radius: 18, damage: 16, color: '#5889c4' },
          ],
          junk: [{ id: 'f3_j5', name: 'Wax Guild Seal', x: 740, y: 440 }],
          barrels: [],
        },
        {
          id: 'f3_r6',
          gx: 1,
          gy: 2,
          title: 'Hall of Mirrors (Circus Clue 2)',
          kind: 'circus',
          theme: 'overworld_sky',
          doors: { W: 'f3_r5', N: 'f3_r1', E: 'f3_r7' },
          clue: {
            id: 'clue_f3_circus_2',
            label: 'Mirror Shard Ledger',
            kind: 'circus',
            text: 'Doomsday Core shares a resonance fuse with the Magister’s shield — shatter both clues for +2.0s fuse time!',
            x: 520,
            y: 195,
          },
          walls: [
            { x: 360, y: 260, w: 44, h: 110, kind: 'pillar' },
            { x: 660, y: 260, w: 44, h: 110, kind: 'pillar' },
          ],
          enemies: [
            { kind: 'ruin_stalker', name: 'Mirrored Nightgaunt', x: 520, y: 360, hp: 138, speed: 98, radius: 18, damage: 16, color: '#5889c4' },
            { kind: 'ruin_stalker', name: 'Clown-Mask Husk', x: 600, y: 220, hp: 135, speed: 96, radius: 18, damage: 15, color: '#5889c4' },
          ],
          junk: [{ id: 'f3_j6', name: 'Cracked Carnival Mirror', x: 430, y: 460 }],
          barrels: [{ id: 'f3_b6', x: 520, y: 420 }],
        },
        {
          id: 'f3_r7',
          gx: 2,
          gy: 2,
          title: 'Auxiliary Reactor Relay',
          kind: 'combat',
          theme: 'overworld_sky',
          doors: { W: 'f3_r6', N: 'f3_r3', E: 'f3_r8' },
          walls: [{ x: 480, y: 250, w: 50, h: 50, kind: 'pillar' }],
          enemies: [
            { kind: 'ruin_stalker', name: 'Relay Sentinel', x: 630, y: 230, hp: 142, speed: 98, radius: 19, damage: 17, color: '#5889c4' },
            { kind: 'ruin_stalker', name: 'Static Shade', x: 630, y: 420, hp: 142, speed: 98, radius: 19, damage: 17, color: '#5889c4' },
          ],
          junk: [{ id: 'f3_j7', name: 'Copper Soul Coil', x: 760, y: 310 }],
          barrels: [{ id: 'f3_b7', x: 520, y: 390 }],
        },
        {
          id: 'f3_r1',
          gx: 1,
          gy: 1,
          title: 'Illusory-Sky Ruined Courtyard',
          kind: 'combat',
          theme: 'overworld_sky',
          doors: { W: 'f3_r0', N: 'f3_r2', S: 'f3_r6', E: 'f3_r3' },
          walls: [
            { x: 390, y: 180, w: 48, h: 48, kind: 'pillar' },
            { x: 630, y: 390, w: 48, h: 48, kind: 'pillar' },
          ],
          enemies: [
            { kind: 'ruin_stalker', name: 'Nightgaunt Ruin Stalker', x: 495, y: 230, hp: 135, speed: 98, radius: 18, damage: 16, color: '#5889c4' },
            { kind: 'ruin_stalker', name: 'Nightgaunt Shade', x: 590, y: 420, hp: 135, speed: 98, radius: 18, damage: 16, color: '#5889c4' },
          ],
          junk: [{ id: 'f3_j1', name: 'Bent Enchanted Horseshoe', x: 520, y: 310 }],
          barrels: [{ id: 'f3_b1', x: 660, y: 230 }],
        },
        {
          id: 'f3_r2',
          gx: 1,
          gy: 0,
          title: 'Sinister Dark Circus Tent [Mini-Boss]',
          kind: 'miniboss',
          theme: 'overworld_sky',
          doors: { S: 'f3_r1', E: 'f3_r8' },
          clue: {
            id: 'clue_f3_circus_3',
            label: 'Ringmaster’s Rigged Fuse Note',
            kind: 'circus',
            text: 'Dark Circus rigged the Soul-Crystal fuses! Collecting this lowers Magister’s HP and adds +2s Doomsday fuse.',
            x: 780,
            y: 165,
          },
          walls: [
            { x: 310, y: 245, w: 46, h: 46, kind: 'pillar' },
            { x: 685, y: 245, w: 46, h: 46, kind: 'pillar' },
          ],
          enemies: [
            {
              kind: 'circus_miniboss',
              name: 'Cursed Ringmaster Strongman [MINI-BOSS]',
              x: 520,
              y: 220,
              hp: 360,
              speed: 74,
              radius: 28,
              damage: 22,
              isMiniBoss: true,
              telegraphPattern: 'charge_lane',
              color: '#c97b38',
            },
          ],
          junk: [{ id: 'f3_j2', name: 'Desperado Brass Token', x: 520, y: 140 }],
          barrels: [{ id: 'f3_b2', x: 430, y: 350 }],
        },
        {
          id: 'f3_r8',
          gx: 2,
          gy: 0,
          title: 'Circus Midway (Circus Clue 1)',
          kind: 'circus',
          theme: 'overworld_sky',
          doors: { W: 'f3_r2', S: 'f3_r3' },
          clue: {
            id: 'clue_f3_circus_1',
            label: 'Torn Midway Ticket',
            kind: 'circus',
            text: 'The Sinister Circus siphons soul energy toward the Reactor East of the conduit.',
            x: 520,
            y: 310,
          },
          walls: [{ x: 390, y: 210, w: 44, h: 44, kind: 'pillar' }, { x: 620, y: 370, w: 44, h: 44, kind: 'pillar' }],
          enemies: [
            { kind: 'ruin_stalker', name: 'Midway Barker Shade', x: 650, y: 210, hp: 138, speed: 96, radius: 18, damage: 16, color: '#5889c4' },
          ],
          junk: [{ id: 'f3_j8', name: 'Rusted Calliope Pipe', x: 440, y: 430 }],
          barrels: [{ id: 'f3_b8', x: 590, y: 300 }],
        },
        {
          id: 'f3_r3',
          gx: 2,
          gy: 1,
          title: 'Soul-Crystal Conduit Causeway',
          kind: 'combat',
          theme: 'overworld_sky',
          doors: { W: 'f3_r1', N: 'f3_r8', S: 'f3_r7', E: 'f3_r4' },
          walls: [{ x: 500, y: 265, w: 48, h: 90, kind: 'wall' }],
          enemies: [
            { kind: 'ruin_stalker', name: 'Crystal Sentinel', x: 635, y: 215, hp: 145, speed: 96, radius: 19, damage: 17, color: '#5889c4' },
            { kind: 'ruin_stalker', name: 'Arcane Husk', x: 635, y: 410, hp: 145, speed: 96, radius: 19, damage: 17, color: '#5889c4' },
          ],
          junk: [{ id: 'f3_j3', name: 'Cracked Soul Shard', x: 745, y: 310 }],
          barrels: [{ id: 'f3_b3', x: 610, y: 310 }],
        },
        {
          id: 'f3_r4',
          gx: 3,
          gy: 1,
          title: 'Doomsday Soul-Crystal Reactor & Stairwell',
          kind: 'boss_stairs',
          theme: 'overworld_sky',
          doors: { W: 'f3_r3' },
          stairwell: { x: 920, y: 310, radius: 42 },
          doomsdayCorePos: { x: 540, y: 310 },
          walls: [
            { x: 370, y: 135, w: 46, h: 46, kind: 'pillar' },
            { x: 370, y: 440, w: 46, h: 46, kind: 'pillar' },
          ],
          enemies: [
            {
              kind: 'magister_boss',
              name: 'Soul-Crystal Magister (Floor Boss)',
              x: 745,
              y: 310,
              hp: 530,
              speed: 68,
              radius: 33,
              damage: 26,
              isBoss: true,
              telegraphPattern: 'arcane_nova',
              color: '#e6a132',
            },
          ],
          junk: [],
          barrels: [{ id: 'f3_b4', x: 520, y: 175 }, { id: 'f3_b5', x: 520, y: 445 }],
        },
      ],
    };
  }

  // Floor 4: The Iron Tangle (9 Connected Subway Cars, Generators, Deduction Clues & Rescue!)
  return {
    floor: 4,
    width,
    height,
    startRoomId: 'f4_r0',
    playerStart: { x: 145, y: 310 },
    rooms: [
      {
        id: 'f4_r0',
        gx: 0,
        gy: 1,
        title: 'Station #83 Personal Space & Platform',
        kind: 'safe_hub',
        theme: 'iron_tangle_train',
        doors: { E: 'f4_r1', S: 'f4_r5' },
        safeRoom: { x: 42, y: 215, w: 205, h: 185, label: 'PERSONAL SPACE (STN #83)' },
        clue: {
          id: 'clue_f4_mordecai',
          label: 'Mordecai’s Map Note',
          kind: 'transit',
          text: 'Named Express transfers skip endless Local loops — watch for Pooka vial drops every 5th stop!',
          x: 340,
          y: 440,
        },
        walls: [
          { x: 480, y: 225, w: 22, h: 22, kind: 'train_pole' },
          { x: 480, y: 375, w: 22, h: 22, kind: 'train_pole' },
        ],
        enemies: [
          { kind: 'bonker', name: 'Cave Mudge Bonker (Lvl 19)', x: 690, y: 310, hp: 140, speed: 94, radius: 18, damage: 17, color: '#9c7853' },
        ],
        junk: [{ id: 'f4_j0', name: 'Yellow Line Rivet', x: 575, y: 205 }],
        barrels: [{ id: 'f4_b0', x: 630, y: 390 }],
      },
      {
        id: 'f4_r5',
        gx: 0,
        gy: 2,
        title: 'Ghoul Generator Car A [Destroy!]',
        kind: 'generator',
        theme: 'iron_tangle_train',
        doors: { N: 'f4_r0', E: 'f4_r6' },
        generator: { id: 'gen_a', name: 'Ghoul Generator A', x: 660, y: 310, hp: 220 },
        walls: [{ x: 410, y: 230, w: 22, h: 22, kind: 'train_pole' }],
        enemies: [
          { kind: 'bonker', name: 'Generator Guard Bonker', x: 540, y: 215, hp: 145, speed: 96, radius: 18, damage: 17, color: '#9c7853' },
        ],
        junk: [{ id: 'f4_j5', name: 'Fused Rail Relay', x: 760, y: 420 }],
        barrels: [{ id: 'f4_b5', x: 570, y: 360 }],
      },
      {
        id: 'f4_r6',
        gx: 1,
        gy: 2,
        title: 'Express Transfer Car (Transit Clue)',
        kind: 'combat',
        theme: 'iron_tangle_train',
        doors: { W: 'f4_r5', N: 'f4_r1', E: 'f4_r7' },
        clue: {
          id: 'clue_f4_express',
          label: 'Express Transfer Slip',
          kind: 'transit',
          text: 'Named Express connects Station #83 -> Stop #436 bypass ONLY when Conductor’s Hat is equipped.',
          x: 520,
          y: 310,
        },
        walls: [
          { x: 350, y: 220, w: 22, h: 22, kind: 'train_pole' },
          { x: 690, y: 380, w: 22, h: 22, kind: 'train_pole' },
        ],
        enemies: [
          { kind: 'shock_chomper', name: 'Transfer Chomper', x: 580, y: 205, hp: 155, speed: 105, radius: 17, damage: 19, color: '#38b6d6' },
          { kind: 'bonker', name: 'Express Platform Bonker', x: 480, y: 420, hp: 145, speed: 96, radius: 18, damage: 17, color: '#9c7853' },
        ],
        junk: [{ id: 'f4_j6', name: 'Stamped Transfer Ticket', x: 750, y: 205 }],
        barrels: [{ id: 'f4_b6', x: 640, y: 320 }],
      },
      {
        id: 'f4_r7',
        gx: 2,
        gy: 2,
        title: 'Ghoul Generator Car B [Destroy!]',
        kind: 'generator',
        theme: 'iron_tangle_train',
        doors: { W: 'f4_r6', N: 'f4_r2' },
        generator: { id: 'gen_b', name: 'Ghoul Generator B', x: 690, y: 310, hp: 240 },
        walls: [
          { x: 410, y: 215, w: 24, h: 24, kind: 'train_pole' },
          { x: 410, y: 385, w: 24, h: 24, kind: 'train_pole' },
        ],
        enemies: [
          { kind: 'shock_chomper', name: 'Arc-Relay Chomper', x: 540, y: 225, hp: 158, speed: 105, radius: 17, damage: 19, color: '#38b6d6' },
        ],
        junk: [{ id: 'f4_j7', name: 'Charred Generator Fuse', x: 780, y: 195 }],
        barrels: [{ id: 'f4_b7', x: 590, y: 375 }],
      },
      {
        id: 'f4_r1',
        gx: 1,
        gy: 1,
        title: 'Yellow Line Car #2 (Chokepoint Poles)',
        kind: 'combat',
        theme: 'iron_tangle_train',
        doors: { W: 'f4_r0', S: 'f4_r6', E: 'f4_r2' },
        walls: [
          { x: 350, y: 215, w: 22, h: 22, kind: 'train_pole' },
          { x: 350, y: 385, w: 22, h: 22, kind: 'train_pole' },
          { x: 530, y: 298, w: 24, h: 24, kind: 'train_pole' },
          { x: 700, y: 215, w: 22, h: 22, kind: 'train_pole' },
          { x: 700, y: 385, w: 22, h: 22, kind: 'train_pole' },
        ],
        enemies: [
          { kind: 'bonker', name: 'Cave Mudge Bonker', x: 470, y: 235, hp: 145, speed: 96, radius: 18, damage: 17, color: '#9c7853' },
          { kind: 'bonker', name: 'Cave Mudge Bonker', x: 470, y: 385, hp: 145, speed: 96, radius: 18, damage: 17, color: '#9c7853' },
          { kind: 'shock_chomper', name: 'Shock Chomper (Lvl 20)', x: 660, y: 310, hp: 160, speed: 105, radius: 17, damage: 19, color: '#38b6d6' },
        ],
        junk: [{ id: 'f4_j1', name: 'Chewed Subway Strap', x: 560, y: 440 }],
        barrels: [{ id: 'f4_b1', x: 530, y: 185 }],
      },
      {
        id: 'f4_r2',
        gx: 2,
        gy: 1,
        title: 'Engine Bulkhead & Pooka Dealer [Mini-Boss]',
        kind: 'miniboss',
        theme: 'iron_tangle_train',
        doors: { W: 'f4_r1', S: 'f4_r7', N: 'f4_r3' },
        clue: {
          id: 'clue_f4_pooka',
          label: 'Pooka Vial Schedule',
          kind: 'transit',
          text: 'Pooka dealers drop vials every 5th stop leading straight into Stop #436 (the Abyss).',
          x: 785,
          y: 205,
        },
        walls: [
          { x: 410, y: 225, w: 24, h: 24, kind: 'train_pole' },
          { x: 410, y: 375, w: 24, h: 24, kind: 'train_pole' },
        ],
        enemies: [
          {
            kind: 'pooka_miniboss',
            name: 'Vial-Dealing Pooka Engineer [MINI-BOSS]',
            x: 640,
            y: 310,
            hp: 380,
            speed: 82,
            radius: 26,
            damage: 22,
            isMiniBoss: true,
            telegraphPattern: 'arcane_nova',
            color: '#d97706',
          },
          { kind: 'shock_chomper', name: 'Shock Chomper', x: 560, y: 210, hp: 150, speed: 104, radius: 17, damage: 18, color: '#38b6d6' },
        ],
        junk: [{ id: 'f4_j2', name: 'Pooka Drug Vial (Empty)', x: 740, y: 390 }],
        barrels: [{ id: 'f4_b2', x: 530, y: 395 }],
      },
      {
        id: 'f4_r8',
        gx: 1,
        gy: 0,
        title: 'Abyss Siding (Crawler Rescue)',
        kind: 'rescue',
        theme: 'iron_tangle_train',
        doors: { E: 'f4_r3', S: 'f4_r1' },
        survivor: { id: 'abyss_crawlers', name: 'Trapped Line-4 Crawlers', role: 'Stranded Subway Party', x: 250, y: 310 },
        walls: [{ x: 480, y: 250, w: 24, h: 24, kind: 'train_pole' }],
        enemies: [
          { kind: 'shock_chomper', name: 'Siding Stalker Chomper', x: 640, y: 225, hp: 155, speed: 105, radius: 17, damage: 19, color: '#38b6d6' },
          { kind: 'bonker', name: 'Tunnel Brute Bonker', x: 640, y: 400, hp: 148, speed: 96, radius: 18, damage: 18, color: '#9c7853' },
        ],
        junk: [{ id: 'f4_j8', name: 'Crawler Distress Flare', x: 430, y: 430 }],
        barrels: [{ id: 'f4_b8', x: 560, y: 320 }],
      },
      {
        id: 'f4_r3',
        gx: 2,
        gy: 0,
        title: 'Stop #436: The Abyss & Employee Portal',
        kind: 'portal',
        theme: 'iron_tangle_train',
        doors: { W: 'f4_r8', S: 'f4_r2', E: 'f4_r4' },
        employeePortal: { x: 520, y: 255, radius: 38 },
        walls: [
          { x: 350, y: 250, w: 22, h: 22, kind: 'train_pole' },
          { x: 690, y: 250, w: 22, h: 22, kind: 'train_pole' },
        ],
        enemies: [
          { kind: 'shock_chomper', name: 'Abyssal Chomper', x: 520, y: 155, hp: 155, speed: 105, radius: 17, damage: 19, color: '#38b6d6' },
        ],
        junk: [{ id: 'f4_j3', name: 'Torn Conductor Timetable', x: 420, y: 180 }],
        barrels: [],
      },
      {
        id: 'f4_r4',
        gx: 3,
        gy: 0,
        title: 'Station #48: Ghoul Amalgam & Stairwell',
        kind: 'boss_stairs',
        theme: 'iron_tangle_train',
        doors: { W: 'f4_r3' },
        stairwell: { x: 915, y: 310, radius: 42, requiresPortalFirst: true },
        walls: [
          { x: 360, y: 215, w: 24, h: 24, kind: 'train_pole' },
          { x: 360, y: 385, w: 24, h: 24, kind: 'train_pole' },
        ],
        enemies: [
          {
            kind: 'ghoul_amalgam_boss',
            name: 'Station #48 Ghoul Amalgam (Province Boss)',
            x: 685,
            y: 310,
            hp: 680,
            speed: 64,
            radius: 38,
            damage: 30,
            isBoss: true,
            telegraphPattern: 'amalgam_leap',
            color: '#d94848',
          },
        ],
        junk: [],
        barrels: [{ id: 'f4_b3', x: 520, y: 185 }, { id: 'f4_b4', x: 520, y: 435 }],
      },
    ],
  };
}

const WORKBENCH_ROOM_IDS = new Set([
  'f1_r1',
  'f1_r2',
  'f2_r1',
  'f3_r1',
  'f3_r2',
  'f4_r1',
  'f4_r6',
]);

const CHEST_NAMES: Record<RoomBlueprint['theme'], string> = {
  cinderblock: 'Borough Contraband Chest',
  borough_mlm: 'Rev-Up Stash Lockbox',
  overworld_sky: 'Circus Prop Trunk',
  iron_tangle_train: 'Conductor Supply Trunk',
};

const CRAWLER_TIPS: Record<FloorNumber, string> = {
  1: 'Field Note: Unlit barrels chain-detonate near goblins — stomp or blast from across a pillar.',
  2: 'Field Note: Keep an Empty Glass Flask handy to bottle volatile hooch at moonshine taps.',
  3: 'Field Note: Pillars block enemy arcane bolts — snap incoming orbs with [F] in Tactical Reflex!',
  4: 'Field Note: Check your Transit Board [M] for Express transfer clues before entering Stop #436.',
};

function scaleAndEnrichFloor(graph: FloorGraphBlueprint): FloorGraphBlueprint {
  const sx = ROOM_WIDTH / ROOM_BASE_W;
  const sy = ROOM_HEIGHT / ROOM_BASE_H;

  const isClear = (
    room: RoomBlueprint,
    x: number,
    y: number,
    placed: WorldInterestPointDef[],
    pad = 72,
  ): boolean => {
    if (x < 92 || x > ROOM_WIDTH - 92 || y < 92 || y > ROOM_HEIGHT - 92) return false;
    // Door clearances
    if (room.doors.N && Math.hypot(x - ROOM_WIDTH / 2, y - 40) < 130) return false;
    if (room.doors.S && Math.hypot(x - ROOM_WIDTH / 2, y - (ROOM_HEIGHT - 40)) < 130) return false;
    if (room.doors.W && Math.hypot(x - 40, y - ROOM_HEIGHT / 2) < 130) return false;
    if (room.doors.E && Math.hypot(x - (ROOM_WIDTH - 40), y - ROOM_HEIGHT / 2) < 130) return false;
    // Safe room clearance
    if (room.safeRoom) {
      const sr = room.safeRoom;
      if (x > sr.x - pad && x < sr.x + sr.w + pad && y > sr.y - pad && y < sr.y + sr.h + pad) return false;
    }
    // Walls clearance
    for (const w of room.walls) {
      if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad) return false;
    }
    // Special pads
    if (room.stairwell && Math.hypot(x - room.stairwell.x, y - room.stairwell.y) < room.stairwell.radius + pad) return false;
    if (room.employeePortal && Math.hypot(x - room.employeePortal.x, y - room.employeePortal.y) < room.employeePortal.radius + pad) return false;
    if (room.survivor && Math.hypot(x - room.survivor.x, y - room.survivor.y) < 95) return false;
    if (room.clue && Math.hypot(x - room.clue.x, y - room.clue.y) < 88) return false;
    if (room.generator && Math.hypot(x - room.generator.x, y - room.generator.y) < 105) return false;
    for (const e of room.enemies) {
      if (Math.hypot(x - e.x, y - e.y) < e.radius + 72) return false;
    }
    for (const b of room.barrels) {
      if (Math.hypot(x - b.x, y - b.y) < 76) return false;
    }
    for (const p of placed) {
      if (Math.hypot(x - p.x, y - p.y) < 105) return false;
    }
    return true;
  };

  const findSpot = (
    room: RoomBlueprint,
    anchors: [number, number][],
    placed: WorldInterestPointDef[],
  ): [number, number] | null => {
    for (const [ax, ay] of anchors) {
      if (isClear(room, ax, ay, placed, 72)) return [ax, ay];
      for (let r = 68; r <= 204; r += 68) {
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          const cx = Math.round(ax + Math.cos(ang) * r);
          const cy = Math.round(ay + Math.sin(ang) * r);
          if (isClear(room, cx, cy, placed, 66)) return [cx, cy];
        }
      }
    }
    return null;
  };

  const rooms = graph.rooms.map((raw): RoomBlueprint => {
    const safeRoom = raw.safeRoom
      ? {
          ...raw.safeRoom,
          x: Math.round(raw.safeRoom.x * sx),
          y: Math.round(raw.safeRoom.y * sy),
          w: Math.min(285, Math.round(raw.safeRoom.w * 1.18)),
          h: Math.min(215, Math.round(raw.safeRoom.h * 1.18)),
        }
      : undefined;

    const walls: WallRect[] = raw.walls.map((w) => {
      if (w.kind === 'wall') {
        const vertical = w.h > w.w;
        const nw = vertical ? Math.max(38, Math.min(56, Math.round(w.w * 1.1))) : Math.round(w.w * sx);
        const nh = vertical ? Math.round(w.h * sy) : Math.max(38, Math.min(56, Math.round(w.h * 1.1)));
        const cx = (w.x + w.w / 2) * sx;
        const cy = (w.y + w.h / 2) * sy;
        return { ...w, x: Math.round(cx - nw / 2), y: Math.round(cy - nh / 2), w: nw, h: nh };
      }
      const nw = Math.round(w.w * 1.15);
      const nh = Math.round(w.h * 1.15);
      const cx = (w.x + w.w / 2) * sx;
      const cy = (w.y + w.h / 2) * sy;
      return { ...w, x: Math.round(cx - nw / 2), y: Math.round(cy - nh / 2), w: nw, h: nh };
    });

    const room: RoomBlueprint = {
      ...raw,
      safeRoom,
      stairwell: raw.stairwell
        ? { ...raw.stairwell, x: Math.round(raw.stairwell.x * sx), y: Math.round(raw.stairwell.y * sy) }
        : undefined,
      employeePortal: raw.employeePortal
        ? { ...raw.employeePortal, x: Math.round(raw.employeePortal.x * sx), y: Math.round(raw.employeePortal.y * sy) }
        : undefined,
      doomsdayCorePos: raw.doomsdayCorePos
        ? { x: Math.round(raw.doomsdayCorePos.x * sx), y: Math.round(raw.doomsdayCorePos.y * sy) }
        : undefined,
      survivor: raw.survivor
        ? { ...raw.survivor, x: Math.round(raw.survivor.x * sx), y: Math.round(raw.survivor.y * sy) }
        : undefined,
      clue: raw.clue
        ? { ...raw.clue, x: Math.round(raw.clue.x * sx), y: Math.round(raw.clue.y * sy) }
        : undefined,
      generator: raw.generator
        ? { ...raw.generator, x: Math.round(raw.generator.x * sx), y: Math.round(raw.generator.y * sy) }
        : undefined,
      walls,
      enemies: raw.enemies.map((e) => ({ ...e, x: Math.round(e.x * sx), y: Math.round(e.y * sy) })),
      junk: raw.junk.map((j) => ({ ...j, x: Math.round(j.x * sx), y: Math.round(j.y * sy) })),
      barrels: raw.barrels.map((b) => ({ ...b, x: Math.round(b.x * sx), y: Math.round(b.y * sy) })),
      pois: [],
    };

    const placed: WorldInterestPointDef[] = [];
    let pIdx = 0;
    const addPoi = (
      kind: WorldInterestPointKind,
      name: string,
      anchors: [number, number][],
      rot = 0,
      flavorText?: string,
    ) => {
      const spot = findSpot(room, anchors, placed);
      if (!spot) return;
      placed.push({
        id: `${room.id}_poi_${pIdx++}`,
        kind,
        name,
        x: spot[0],
        y: spot[1],
        rot,
        flavorText,
        looted: false,
      });
    };

    const cornerNE: [number, number] = [ROOM_WIDTH - 145, 145];
    const cornerNW: [number, number] = [145, 145];
    const cornerSE: [number, number] = [ROOM_WIDTH - 145, ROOM_HEIGHT - 145];
    const cornerSW: [number, number] = [145, ROOM_HEIGHT - 145];
    const midN: [number, number] = [Math.round(ROOM_WIDTH * 0.34), 150];
    const midS: [number, number] = [Math.round(ROOM_WIDTH * 0.66), ROOM_HEIGHT - 150];

    if (room.theme !== 'iron_tangle_train') {
      addPoi('loot_chest', CHEST_NAMES[room.theme], [cornerSE, cornerNE, cornerSW], -0.45);
      if ((room.gx + room.gy) % 2 === 0) {
        addPoi('supply_crates', 'Iron-Banded Ration Crates', [cornerNW, cornerSW, cornerNE], 0.3);
      } else {
        addPoi('rubble_stash', 'Collapsed Supply Rubble', [cornerSW, cornerNW, cornerSE], 1.1);
      }
    } else {
      addPoi('supply_crates', 'Transit Maintenance Crates', [cornerNE, cornerSE], 0.2);
    }

    if (WORKBENCH_ROOM_IDS.has(room.id)) {
      addPoi('field_workbench', 'Abandoned Sapper & Alchemy Bench', [midN, cornerNW, midS], 0);
    }

    const hasVat = room.walls.some((w) => w.kind === 'moonshine_vat');
    if (hasVat && room.theme === 'borough_mlm') {
      addPoi('moonshine_tap', 'Volatile Moonshine Tap', [midS, [ROOM_WIDTH * 0.72, ROOM_HEIGHT * 0.56], cornerNE], 0);
    } else if ((room.gx + room.gy) % 2 === 1 && room.kind !== 'safe_hub') {
      addPoi('broadcast_beacon', 'Syndicate Camera Beacon', [cornerNE, midN, cornerNW], 0);
    }

    if (room.kind === 'safe_hub' || room.kind === 'combat' || room.kind === 'rescue') {
      addPoi(
        'crawler_pack',
        'Fallen Crawler Pack',
        [midS, cornerSW, [Math.round(ROOM_WIDTH * 0.26), ROOM_HEIGHT - 165]],
        0.5,
        CRAWLER_TIPS[graph.floor],
      );
    }

    room.pois = placed;
    return room;
  });

  return {
    ...graph,
    width: ROOM_WIDTH,
    height: ROOM_HEIGHT,
    playerStart: {
      x: Math.round(graph.playerStart.x * sx),
      y: Math.round(graph.playerStart.y * sy),
    },
    rooms,
  };
}
