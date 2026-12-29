/**
 * CharacterRig — procedural, layered "paper-doll" vector sprites for the canvas renderer.
 *
 * Every character is drawn from primitive layers so equipped gear is visible on-body
 * (Carl's boxers, jacket, gauntlets, kneepads, bare feet vs. boots). No external sprite
 * sheets required, so the bundle stays small and every frame animates procedurally.
 */
import type { KatiaMorphStance } from '../types/game';

export interface CarlRigOptions {
  x: number;
  y: number;
  facing: number;
  t: number;
  moving: boolean;
  attackAnim: number;
  stompAnim: number;
  boots: boolean;
  jacket: boolean;
  gauntlets: boolean;
  kneepads: boolean;
  conductorHat: boolean;
  tiara: boolean;
  hurtFlash: number;
}

export interface EnemyRigInput {
  kind: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  hitFlash: number;
  isBoss?: boolean;
  isMiniBoss?: boolean;
  isRageElemental?: boolean;
  phase2Triggered: boolean;
  chillTimer: number;
}

const TAU = Math.PI * 2;

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string, lw = 2): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ellipse(ctx, x, y + r * 0.85, r * 1.05, r * 0.38, 'rgba(0,0,0,0.38)');
}

/** Carl: top-down 3/4 paper-doll. Rotates torso toward facing, legs swing when moving. */
export function drawCarl(ctx: CanvasRenderingContext2D, o: CarlRigOptions): void {
  drawShadow(ctx, o.x, o.y, 16);
  const swing = o.moving ? Math.sin(o.t * 14) * 5 : 0;
  const bob = o.moving ? Math.abs(Math.sin(o.t * 14)) * 1.5 : 0;

  ctx.save();
  ctx.translate(o.x, o.y - bob);

  // Legs + feet (drawn unrotated so they read as "down" in 3/4 view)
  const skin = o.hurtFlash > 0 ? '#ffffff' : '#e9b48f';
  for (const side of [-1, 1]) {
    const lx = side * 6;
    const ly = 8 + swing * side * 0.6;
    ctx.fillStyle = skin;
    ctx.fillRect(lx - 3, ly, 6, 10);
    if (o.kneepads) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(lx - 4, ly + 2, 8, 4);
    }
    if (o.boots) {
      ellipse(ctx, lx, ly + 12, 5, 3.4, '#3f3a36');
    } else {
      // Bare feet — the crowd loves it. Little toes included.
      ellipse(ctx, lx, ly + 12, 4.6, 3.2, skin);
      ctx.fillStyle = '#c98a6a';
      for (let k = -1; k <= 1; k++) ctx.fillRect(lx + k * 2 - 0.5, ly + 14, 1.2, 1.2);
    }
  }

  // Stomp shockwave dust
  if (o.stompAnim > 0) {
    const p = 1 - o.stompAnim / 0.35;
    ctx.beginPath();
    ctx.arc(0, 18, 14 + p * 30, 0, TAU);
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.9 - p * 0.9})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.rotate(o.facing + Math.PI / 2);

  // Torso: bare chest + heart boxers, or the leather jacket
  ellipse(ctx, 0, 4, 11, 7, o.hurtFlash > 0 ? '#ffffff' : '#d4a07e');
  // Boxers (always): red with yellow hearts
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-10, 5, 20, 7);
  ctx.fillStyle = '#fde047';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(i * 6, 8.5, 1.4, 0, TAU);
    ctx.fill();
  }
  if (o.jacket) {
    ellipse(ctx, 0, 0, 12.5, 8, '#3b2a1f');
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.stroke();
  }

  // Arms / fists — punch extends the leading arm
  const punch = o.attackAnim > 0 ? Math.sin((o.attackAnim / 0.18) * Math.PI) * 12 : 0;
  for (const side of [-1, 1]) {
    const ax = side * 12;
    const ay = -4 - (side === 1 ? punch : 0);
    ctx.strokeStyle = o.jacket ? '#3b2a1f' : skin;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 9, 0);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    circle(ctx, ax, ay - 1, o.gauntlets ? 4.6 : 3.6, o.gauntlets ? '#a3a3a3' : skin, o.gauntlets ? '#525252' : undefined, 1.5);
  }

  // Head
  circle(ctx, 0, -6, 7, skin, '#7c4a2d', 1.2);
  ctx.fillStyle = '#5b3a1e';
  ctx.beginPath();
  ctx.arc(0, -4, 7, Math.PI, TAU);
  ctx.fill();
  if (o.conductorHat) {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(-7, -12, 14, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-2, -11, 4, 2);
  }
  ctx.restore();

  // Donut rides on Carl's shoulder (stays upright regardless of facing)
  drawDonut(ctx, o.x + 11, o.y - 15 - bob, o.t, o.tiara);
}

/** Princess Donut — Persian show cat, tiara, sunglasses at the ready. */
export function drawDonut(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, tiara = true): void {
  const tail = Math.sin(t * 4) * 0.5;
  ctx.save();
  ctx.translate(x, y);
  // Tail
  ctx.strokeStyle = '#c2410c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-5, 3);
  ctx.quadraticCurveTo(-12, 0, -11 + tail * 4, -8);
  ctx.stroke();
  // Fluffy body
  ellipse(ctx, 0, 3, 7.5, 5.5, '#ea580c');
  ellipse(ctx, 0, 4, 5, 3.4, '#fdba74');
  // Head + ears
  circle(ctx, 2, -3, 5.6, '#f97316');
  ctx.fillStyle = '#f97316';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(2 + s * 2, -7);
    ctx.lineTo(2 + s * 5.5, -11);
    ctx.lineTo(2 + s * 5.5, -5);
    ctx.fill();
  }
  // Squished Persian face
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(-0.5, -4, 1.6, 1.6);
  ctx.fillRect(3.4, -4, 1.6, 1.6);
  ctx.fillStyle = '#fda4af';
  ctx.fillRect(1.6, -2, 1.4, 1);
  if (tiara) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-2, -8);
    ctx.lineTo(0, -12);
    ctx.lineTo(2, -9);
    ctx.lineTo(4, -13);
    ctx.lineTo(6, -8);
    ctx.closePath();
    ctx.fill();
    circle(ctx, 4, -11.5, 1, '#f472b6');
  }
  ctx.restore();
}

/** Mongo — baby velociraptor in a spiked collar. */
export function drawMongo(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, facing: number, pounce: boolean): void {
  drawShadow(ctx, x, y, 10);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  const step = Math.sin(t * 16) * 2;
  // Tail
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.lineTo(-20, Math.sin(t * 6) * 3);
  ctx.lineTo(-6, 3);
  ctx.fill();
  // Body
  ellipse(ctx, 0, 0, 10, 6, '#14b8a6');
  // Stripes
  ctx.strokeStyle = '#0d9488';
  ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 4, -5);
    ctx.lineTo(i * 4 + 1, 5);
    ctx.stroke();
  }
  // Legs
  ctx.fillStyle = '#115e59';
  ctx.fillRect(-2 + step, -8, 3, 3);
  ctx.fillRect(-2 - step, 5, 3, 3);
  // Collar + head
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(7, -4, 2.5, 8);
  ellipse(ctx, 13, 0, 5.5, 4, '#2dd4bf');
  ctx.fillStyle = pounce ? '#fef08a' : '#1c1917';
  ctx.fillRect(14, -2.5, 1.6, 1.6);
  ctx.fillRect(14, 1, 1.6, 1.6);
  ctx.restore();
}

/** Katia — Doppelganger crawler: three stance silhouettes. */
export function drawKatia(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, stance: KatiaMorphStance): void {
  drawShadow(ctx, x, y, stance === 'ANCHOR' ? 17 : 14);
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.5 + Math.sin(t * 3) * 0.5;
  if (stance === 'SHIELD') {
    // Broad slab with a projected tower shield
    ellipse(ctx, 0, 0, 12, 14, '#0c4a6e');
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-15, -12);
    ctx.lineTo(15, -12);
    ctx.lineTo(13, 6);
    ctx.lineTo(0, 16);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.globalAlpha = 0.55 + pulse * 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (stance === 'RAM') {
    // Leaning horned wedge
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(13, 10);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 4, -12);
      ctx.quadraticCurveTo(s * 14, -20, s * 10, -6);
      ctx.stroke();
    }
  } else {
    // ANCHOR: squat, heavy, rooted with stone tendrils
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + t * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 12 + 6);
      ctx.stroke();
    }
    ellipse(ctx, 0, 2, 16, 12, '#475569');
    ellipse(ctx, 0, -2, 10, 8, '#94a3b8');
  }
  // Face plate (Katia keeps a recognisable human face in every form)
  circle(ctx, 0, -4, 4.5, '#f1d3bd');
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(-4.5, -9, 9, 2.6);
  ctx.restore();
}

/** Elle — elderly Frost Maiden on a hover-scooter, orbiting ice shards. */
export function drawElle(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  drawShadow(ctx, x, y + 4, 12);
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3) * 2);
  // Hover glow
  ellipse(ctx, 0, 10, 13, 4, 'rgba(103, 232, 249, 0.35)');
  ellipse(ctx, 0, 2, 10, 9, '#a5f3fc');
  circle(ctx, 0, -8, 6, '#e0f2fe', '#67e8f9', 1.5);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, -10, 6.5, Math.PI, TAU);
  ctx.fill();
  // Orbiting ice shards
  for (let i = 0; i < 3; i++) {
    const a = t * 2.2 + (i * TAU) / 3;
    const sx = Math.cos(a) * 18;
    const sy = Math.sin(a) * 10;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a);
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(2.5, 0);
    ctx.lineTo(0, 5);
    ctx.lineTo(-2.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Monster bestiary — one silhouette per kind, plus boss set-pieces. */
export function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyRigInput, t: number): void {
  const flash = e.hitFlash > 0;
  const base = flash ? '#ffffff' : e.chillTimer > 0 ? '#a5f3fc' : e.color;
  const r = e.radius;
  drawShadow(ctx, e.x, e.y, r);
  ctx.save();
  ctx.translate(e.x, e.y);
  const wob = Math.sin(t * 6 + e.x * 0.01);

  switch (e.kind) {
    case 'goblin': {
      ellipse(ctx, 0, 2, r * 0.75, r * 0.85, base);
      // Big ears
      ctx.fillStyle = base;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.5, -r * 0.3);
        ctx.lineTo(s * r * 1.25, -r * 0.75 + wob);
        ctx.lineTo(s * r * 0.6, r * 0.1);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-5, -4, 3, 3);
      ctx.fillRect(2, -4, 3, 3);
      // Rusty shiv
      ctx.strokeStyle = '#a8a29e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.7, 2);
      ctx.lineTo(r * 1.2, -6 + wob * 2);
      ctx.stroke();
      break;
    }
    case 'meth_llama': {
      ellipse(ctx, 0, 4, r * 0.95, r * 0.65, base);
      // Long neck + head, twitchy
      ctx.strokeStyle = base;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(r * 0.4, 0);
      ctx.lineTo(r * 0.6 + wob * 2, -r * 0.9);
      ctx.stroke();
      ellipse(ctx, r * 0.7 + wob * 2, -r * 1.0, 6, 4.5, base);
      // Bloodshot eyes
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(r * 0.7 + wob * 2, -r * 1.1, 2, 2);
      // Spit drip
      ellipse(ctx, r * 0.95 + wob * 2, -r * 0.85, 1.5, 2.5, '#bef264');
      break;
    }
    case 'revup_cultist': {
      // Robed MLM hustler holding a jug
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.85, r * 0.8);
      ctx.lineTo(-r * 0.85, r * 0.8);
      ctx.closePath();
      ctx.fill();
      circle(ctx, 0, -r * 0.6, r * 0.38, '#e7c3a4');
      ctx.fillStyle = '#facc15';
      ctx.fillRect(r * 0.5, -2, 7, 9);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('REV', r * 0.5 + 3.5, 5);
      break;
    }
    case 'bonker': {
      // Hulking cave mudge with a club
      ellipse(ctx, 0, 0, r, r * 0.9, base);
      ellipse(ctx, 0, -r * 0.25, r * 0.6, r * 0.45, '#7a5c3e');
      ctx.fillStyle = '#fcd34d';
      ctx.fillRect(-5, -r * 0.35, 3, 3);
      ctx.fillRect(2, -r * 0.35, 3, 3);
      ctx.save();
      ctx.rotate(-0.6 + wob * 0.3);
      ctx.fillStyle = '#57534e';
      ctx.fillRect(r * 0.7, -r * 1.1, 6, r * 1.2);
      ctx.restore();
      break;
    }
    case 'ruin_stalker': {
      // Gaunt winged shade
      ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.quadraticCurveTo(s * r * 1.6, -r * (1 + wob * 0.2), s * r * 1.4, r * 0.6);
        ctx.lineTo(0, 4);
        ctx.fill();
      }
      ellipse(ctx, 0, 0, r * 0.5, r * 0.85, base);
      ctx.fillStyle = '#e0e7ff';
      ctx.beginPath();
      ctx.arc(0, -r * 0.45, 2.4, 0, TAU);
      ctx.fill();
      break;
    }
    case 'shock_chomper': {
      // Mouth-on-legs with arcing electricity
      circle(ctx, 0, 0, r, base);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, 0);
      ctx.lineTo(r * 0.8, 0);
      ctx.lineTo(0, r * (0.35 + Math.abs(wob) * 0.3));
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      for (let i = -3; i <= 3; i++) ctx.fillRect(i * 3 - 1, 0, 2, 3);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * TAU;
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6) + (Math.random() - 0.5) * 6);
      }
      ctx.stroke();
      break;
    }
    case 'gobdozer_boss':
      drawGobDozer(ctx, r, base, t, e.phase2Triggered);
      break;
    case 'krakaren_boss':
      drawKrakaren(ctx, r, base, t, e.phase2Triggered);
      break;
    case 'magister_boss':
      drawMagister(ctx, r, base, t, e.phase2Triggered);
      break;
    case 'ghoul_amalgam_boss':
      drawAmalgam(ctx, r, base, t, e.phase2Triggered);
      break;
    default: {
      if (e.isRageElemental) {
        drawRageElemental(ctx, r, t, flash);
        break;
      }
      // Mini-bosses & misc: armored blob with crown spikes
      circle(ctx, 0, 0, r, base, e.isMiniBoss ? '#f59e0b' : '#0f172a', e.isMiniBoss ? 3 : 2);
      if (e.isMiniBoss) {
        ctx.fillStyle = '#f59e0b';
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.35;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r);
          ctx.lineTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8));
          ctx.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(-r * 0.35, -r * 0.2, 4, 4);
      ctx.fillRect(r * 0.2, -r * 0.2, 4, 4);
    }
  }

  if (e.phase2Triggered) {
    ctx.beginPath();
    ctx.arc(0, 0, r + 6 + Math.sin(t * 10) * 2, 0, TAU);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawGobDozer(ctx: CanvasRenderingContext2D, r: number, base: string, t: number, enraged: boolean): void {
  // Steam-punk bulldozer with a goblin driver
  ctx.fillStyle = '#292524';
  ctx.fillRect(-r, -r * 0.75, r * 0.35, r * 1.5);
  ctx.fillRect(r * 0.65, -r * 0.75, r * 0.35, r * 1.5);
  ctx.fillStyle = '#57534e';
  for (let i = 0; i < 6; i++) {
    const ty = -r * 0.75 + ((i * r * 0.28 + t * 40) % (r * 1.5));
    ctx.fillRect(-r, ty, r * 0.35, 2);
    ctx.fillRect(r * 0.65, ty, r * 0.35, 2);
  }
  ctx.fillStyle = enraged ? '#7f1d1d' : base;
  ctx.fillRect(-r * 0.65, -r * 0.6, r * 1.3, r * 1.2);
  // Blade
  ctx.fillStyle = '#a8a29e';
  ctx.fillRect(-r * 1.05, r * 0.6, r * 2.1, r * 0.25);
  // Smokestack puffs
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.8 + i / 3) % 1;
    circle(ctx, -r * 0.3, -r * 0.7 - p * r, 4 + p * 8, `rgba(148,163,184,${0.6 - p * 0.6})`);
  }
  circle(ctx, r * 0.1, -r * 0.1, r * 0.25, '#6ea843');
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(r * 0.02, -r * 0.18, 3, 3);
  ctx.fillRect(r * 0.15, -r * 0.18, 3, 3);
}

function drawKrakaren(ctx: CanvasRenderingContext2D, r: number, base: string, t: number, enraged: boolean): void {
  // Tentacled mass in a lanyard — the MLM borough boss
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.sin(t * 1.5 + i) * 0.2;
    ctx.strokeStyle = enraged ? '#be123c' : '#0e7490';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
    ctx.quadraticCurveTo(
      Math.cos(a + 0.4) * r * 1.2,
      Math.sin(a + 0.4) * r * 1.2,
      Math.cos(a + Math.sin(t * 2 + i) * 0.5) * r * 1.6,
      Math.sin(a + Math.sin(t * 2 + i) * 0.5) * r * 1.6,
    );
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  circle(ctx, 0, 0, r * 0.8, base, '#164e63', 3);
  circle(ctx, -r * 0.25, -r * 0.15, r * 0.18, '#fef9c3');
  circle(ctx, r * 0.25, -r * 0.15, r * 0.18, '#fef9c3');
  circle(ctx, -r * 0.25, -r * 0.15, r * 0.08, '#0f172a');
  circle(ctx, r * 0.25, -r * 0.15, r * 0.08, '#0f172a');
  // Name-badge lanyard
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-7, r * 0.3, 14, 9);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-7, r * 0.3, 14, 3);
}

function drawMagister(ctx: CanvasRenderingContext2D, r: number, base: string, t: number, enraged: boolean): void {
  // Floating robed caster ringed with soul crystals
  const hover = Math.sin(t * 2) * 3;
  ctx.translate(0, hover);
  for (let i = 0; i < 6; i++) {
    const a = t * (enraged ? 2.4 : 1.2) + (i * TAU) / 6;
    const cx = Math.cos(a) * r * 1.35;
    const cy = Math.sin(a) * r * 0.8;
    ctx.fillStyle = enraged ? '#f472b6' : '#a78bfa';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 7);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.8, r * 0.9);
  ctx.lineTo(-r * 0.8, r * 0.9);
  ctx.closePath();
  ctx.fill();
  circle(ctx, 0, -r * 0.55, r * 0.3, '#1e1b4b');
  circle(ctx, -4, -r * 0.58, 2, '#c4b5fd');
  circle(ctx, 4, -r * 0.58, 2, '#c4b5fd');
}

function drawAmalgam(ctx: CanvasRenderingContext2D, r: number, base: string, t: number, enraged: boolean): void {
  // A lumpy fusion of ghouls — several heads, many arms
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const lr = r * (0.55 + Math.sin(t * 3 + i * 1.7) * 0.08);
    circle(ctx, Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, lr, enraged ? '#4d7c0f' : base);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + t * 0.4;
    const hx = Math.cos(a) * r * 0.6;
    const hy = Math.sin(a) * r * 0.6;
    circle(ctx, hx, hy, r * 0.2, '#d9f99d', '#365314', 1.5);
    ctx.fillStyle = '#1a2e05';
    ctx.fillRect(hx - 3, hy - 1, 2, 2);
    ctx.fillRect(hx + 1, hy - 1, 2, 2);
  }
}

function drawRageElemental(ctx: CanvasRenderingContext2D, r: number, t: number, flash: boolean): void {
  // Roiling red storm cloud — immune to damage, must be kited to the stairwell
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + t * 1.6;
    const rr = r * (0.5 + 0.15 * Math.sin(t * 7 + i));
    circle(ctx, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, rr, flash ? '#ffffff' : i % 2 ? '#991b1b' : '#dc2626');
  }
  circle(ctx, 0, 0, r * 0.55, '#7f1d1d');
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-2, -1);
  ctx.moveTo(6, -4);
  ctx.lineTo(2, -1);
  ctx.stroke();
}
