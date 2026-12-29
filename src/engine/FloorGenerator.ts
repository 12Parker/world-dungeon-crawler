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
  const width = 1040;
  const height = 620;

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
