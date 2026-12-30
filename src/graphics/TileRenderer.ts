/**
 * TileRenderer — per-floor procedural tilesets, cached per room on an offscreen canvas,
 * plus cheap animated overlays (flickering fluorescents, parallax star dome, subway windows).
 *
 * Floor 1: cinderblock dungeon tiles under buzzing fluorescent tubes.
 * Floor 2: "Borough" — cracked asphalt, moonshine vats, MLM flyers stapled everywhere.
 * Floor 3: overworld ruins under a starry dome; the circus room gets a big-top tent floor.
 * Floor 4: Iron Tangle subway car interior with poles, seats, and track parallax.
 */
import { ROOM_HEIGHT, ROOM_WIDTH, type RoomBlueprint, type WallRect } from '../engine/FloorGenerator';

type Theme = RoomBlueprint['theme'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class TileRenderer {
  private cache = new Map<string, HTMLCanvasElement>();
  private stars: { x: number; y: number; r: number; tw: number; depth: number }[] = [];

  constructor() {
    const rnd = mulberry32(1337);
    for (let i = 0; i < 180; i++) {
      this.stars.push({ x: rnd() * ROOM_WIDTH, y: rnd() * ROOM_HEIGHT, r: rnd() * 1.6 + 0.3, tw: rnd() * 6, depth: rnd() * 0.8 + 0.2 });
    }
  }

  public clear(): void {
    this.cache.clear();
  }

  private isCircus(bp: RoomBlueprint): boolean {
    return bp.enemies.some((e) => e.kind === 'circus_miniboss') || /circus|big top/i.test(bp.title);
  }

  /** Static floor art for the room, baked once. */
  private bake(bp: RoomBlueprint, w: number, h: number): HTMLCanvasElement {
    const key = `${bp.id}:${w}x${h}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const rnd = mulberry32(hashString(bp.id));

    switch (bp.theme) {
      case 'cinderblock':
        this.bakeCinderblock(g, w, h, rnd);
        break;
      case 'borough_mlm':
        this.bakeBorough(g, w, h, rnd);
        break;
      case 'overworld_sky':
        if (this.isCircus(bp)) this.bakeCircus(g, w, h);
        else this.bakeRuins(g, w, h, rnd);
        break;
      case 'iron_tangle_train':
        this.bakeSubway(g, w, h, rnd);
        break;
    }
    this.cache.set(key, c);
    return c;
  }

  private bakeCinderblock(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number): void {
    g.fillStyle = '#15191f';
    g.fillRect(0, 0, w, h);
    const tw = 48;
    const th = 24;
    for (let y = 0; y < h; y += th) {
      const off = (y / th) % 2 ? tw / 2 : 0;
      for (let x = -tw; x < w + tw; x += tw) {
        const shade = 22 + Math.floor(rnd() * 10);
        g.fillStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
        g.fillRect(x + off + 1, y + 1, tw - 2, th - 2);
        if (rnd() < 0.08) {
          // Cracks
          g.strokeStyle = 'rgba(0,0,0,0.45)';
          g.lineWidth = 1;
          g.beginPath();
          const cx = x + off + rnd() * tw;
          g.moveTo(cx, y + 2);
          g.lineTo(cx + (rnd() - 0.5) * 14, y + th / 2);
          g.lineTo(cx + (rnd() - 0.5) * 18, y + th - 2);
          g.stroke();
        }
      }
    }
    // Grime puddles + stains
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(${rnd() < 0.3 ? '60,40,20' : '10,12,16'},${0.15 + rnd() * 0.25})`;
      g.beginPath();
      g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 40, 6 + rnd() * 18, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    this.vignetteEdges(g, w, h, '#0b0d11');
  }

  private bakeBorough(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number): void {
    // Asphalt
    g.fillStyle = '#1a1d22';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      const v = 30 + Math.floor(rnd() * 25);
      g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
    // Faded road paint
    g.strokeStyle = 'rgba(234, 179, 8, 0.22)';
    g.lineWidth = 6;
    g.setLineDash([36, 26]);
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
    g.setLineDash([]);
    // Stapled Rev-Up flyers & pyramid scheme pamphlets
    for (let i = 0; i < 18; i++) {
      g.save();
      g.translate(rnd() * w, rnd() * h);
      g.rotate((rnd() - 0.5) * 1.2);
      g.fillStyle = rnd() < 0.5 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(69, 181, 168, 0.5)';
      g.fillRect(-9, -12, 18, 24);
      g.fillStyle = 'rgba(15, 23, 42, 0.7)';
      g.beginPath();
      g.moveTo(0, -7);
      g.lineTo(6, 5);
      g.lineTo(-6, 5);
      g.closePath();
      g.fill();
      g.restore();
    }
    // Moonshine spills
    for (let i = 0; i < 8; i++) {
      g.fillStyle = 'rgba(190, 242, 100, 0.07)';
      g.beginPath();
      g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 40, 10 + rnd() * 20, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    this.vignetteEdges(g, w, h, '#0d0f12');
  }

  private bakeRuins(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number): void {
    // Transparent-ish ground so parallax stars show through the gaps
    g.clearRect(0, 0, w, h);
    const size = 52;
    for (let y = 0; y < h; y += size) {
      for (let x = 0; x < w; x += size) {
        if (rnd() < 0.12) continue; // broken flagstones reveal the void
        const v = 34 + Math.floor(rnd() * 16);
        g.fillStyle = `rgb(${v - 6},${v},${v + 14})`;
        const inset = 2 + rnd() * 3;
        g.fillRect(x + inset, y + inset, size - inset * 2, size - inset * 2);
        if (rnd() < 0.25) {
          g.fillStyle = 'rgba(34, 197, 94, 0.18)'; // moss
          g.beginPath();
          g.arc(x + rnd() * size, y + rnd() * size, 6 + rnd() * 10, 0, Math.PI * 2);
          g.fill();
        }
        if (rnd() < 0.06) {
          g.fillStyle = 'rgba(167, 139, 250, 0.35)'; // embedded soul-crystal shard
          g.beginPath();
          const cx = x + size / 2;
          const cy = y + size / 2;
          g.moveTo(cx, cy - 8);
          g.lineTo(cx + 5, cy);
          g.lineTo(cx, cy + 8);
          g.lineTo(cx - 5, cy);
          g.fill();
        }
      }
    }
  }

  private bakeCircus(g: CanvasRenderingContext2D, w: number, h: number): void {
    // Big-top canvas floor: radial red/cream stripes + sawdust ring
    const cx = w / 2;
    const cy = h / 2;
    const n = 24;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? '#7f1d1d' : '#e7d8b8';
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, Math.hypot(w, h), (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(20, 10, 5, 0.55)';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#a16207';
    g.beginPath();
    g.ellipse(cx, cy, 230, 170, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ca8a04';
    g.beginPath();
    g.ellipse(cx, cy, 214, 156, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fde047';
    g.lineWidth = 3;
    g.stroke();
  }

  private bakeSubway(g: CanvasRenderingContext2D, w: number, h: number, rnd: () => number): void {
    g.fillStyle = '#090c10';
    g.fillRect(0, 0, w, h);
    // Car body
    const top = 84;
    const bot = h - 84;
    g.fillStyle = '#1e232b';
    g.fillRect(24, top, w - 48, bot - top);
    // Ribbed rubber floor
    g.strokeStyle = 'rgba(255,255,255,0.035)';
    g.lineWidth = 2;
    for (let x = 30; x < w - 30; x += 10) {
      g.beginPath();
      g.moveTo(x, top + 34);
      g.lineTo(x, bot - 34);
      g.stroke();
    }
    // Bench seats along both walls
    for (let x = 60; x < w - 80; x += 150) {
      g.fillStyle = '#1d4ed8';
      g.fillRect(x, top + 4, 110, 22);
      g.fillRect(x, bot - 26, 110, 22);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let s = 0; s < 4; s++) {
        g.fillRect(x + s * 28 + 2, top + 6, 24, 18);
        g.fillRect(x + s * 28 + 2, bot - 24, 24, 18);
      }
    }
    // Gum, grime, and a ghoul-gnawed transit map
    for (let i = 0; i < 24; i++) {
      g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.3})`;
      g.beginPath();
      g.arc(40 + rnd() * (w - 80), top + 40 + rnd() * (bot - top - 80), 1.5 + rnd() * 2.5, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#eab308';
    g.lineWidth = 3;
    g.strokeRect(24, top, w - 48, bot - top);
    // Yellow safety stripe
    g.fillStyle = 'rgba(234, 179, 8, 0.4)';
    g.fillRect(24, top + 28, w - 48, 3);
    g.fillRect(24, bot - 31, w - 48, 3);
  }

  private vignetteEdges(g: CanvasRenderingContext2D, w: number, h: number, color: string): void {
    g.strokeStyle = color;
    g.lineWidth = 18;
    g.strokeRect(0, 0, w, h);
  }

  /** Background pass: parallax + baked floor + animated set dressing. */
  public drawFloor(ctx: CanvasRenderingContext2D, bp: RoomBlueprint, w: number, h: number, t: number, px: number, py: number, trackScroll: number): void {
    const theme: Theme = bp.theme;

    if (theme === 'overworld_sky') {
      // Floor 3 starry dome with mild parallax relative to the player
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#060b1a');
      grad.addColorStop(1, '#141a33');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (const s of this.stars) {
        const ox = ((s.x - (px - w / 2) * s.depth * 0.08) % w + w) % w;
        const oy = ((s.y - (py - h / 2) * s.depth * 0.08) % h + h) % h;
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.2 + s.tw));
        ctx.fillStyle = s.depth > 0.7 ? '#e0f2fe' : '#93c5fd';
        ctx.fillRect(ox, oy, s.r, s.r);
      }
      ctx.globalAlpha = 1;
    }

    if (theme === 'iron_tangle_train') {
      ctx.drawImage(this.bake(bp, w, h), 0, 0);
      // Tunnel track parallax above and below the car
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, 84);
      ctx.rect(0, h - 84, w, 84);
      ctx.clip();
      ctx.fillStyle = '#05070a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 6;
      for (let x = -trackScroll; x < w; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 14);
        ctx.lineTo(x, 74);
        ctx.moveTo(x, h - 74);
        ctx.lineTo(x, h - 14);
        ctx.stroke();
      }
      ctx.strokeStyle = '#71717a';
      ctx.lineWidth = 3;
      for (const y of [30, 58, h - 58, h - 30]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Passing tunnel lights streak by
      const lightX = w - ((t * 900) % (w + 400));
      ctx.fillStyle = 'rgba(253, 224, 71, 0.5)';
      ctx.fillRect(lightX, 4, 120, 4);
      ctx.fillRect(lightX + 200, h - 8, 120, 4);
      ctx.restore();
      // Windows reflecting the tunnel strobe
      const strobe = 0.08 + 0.1 * Math.max(0, Math.sin(t * 9));
      ctx.fillStyle = `rgba(148, 163, 184, ${strobe})`;
      for (let x = 70; x < w - 80; x += 150) {
        ctx.fillRect(x, 84, 90, 3);
        ctx.fillRect(x, h - 87, 90, 3);
      }
      return;
    }

    ctx.drawImage(this.bake(bp, w, h), 0, 0);

    if (theme === 'cinderblock') {
      // Fluorescent tube light pools with occasional flicker
      for (let i = 0; i < 3; i++) {
        const lx = (w / 4) * (i + 1);
        const flicker = Math.sin(t * 37 + i * 11) > 0.97 ? 0.02 : 0.07;
        const grd = ctx.createRadialGradient(lx, h / 2, 10, lx, h / 2, 260);
        grd.addColorStop(0, `rgba(209, 250, 229, ${flicker})`);
        grd.addColorStop(1, 'rgba(209, 250, 229, 0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }

  /** Walls / props with depth (top face + front face). */
  public drawWall(ctx: CanvasRenderingContext2D, wl: WallRect, theme: Theme, t: number): void {
    if (wl.kind === 'train_pole') {
      const cx = wl.x + wl.w / 2;
      const cy = wl.y + wl.h / 2;
      const grd = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, wl.w / 2);
      grd.addColorStop(0, '#f8fafc');
      grd.addColorStop(1, '#64748b');
      ctx.beginPath();
      ctx.arc(cx, cy, wl.w / 2, 0, Math.PI * 2);
      ctx.fillStyle = grd;
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      return;
    }
    if (wl.kind === 'moonshine_vat') {
      const cx = wl.x + wl.w / 2;
      const cy = wl.y + wl.h / 2;
      const r = Math.min(wl.w, wl.h) / 2;
      ctx.fillStyle = '#3b2f26';
      ctx.fillRect(wl.x, wl.y, wl.w, wl.h);
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.9, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#78350f';
      ctx.fill();
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Bubbling hooch
      ctx.fillStyle = 'rgba(190, 242, 100, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.65, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.9 + i / 3) % 1;
        ctx.fillStyle = `rgba(236, 252, 203, ${1 - p})`;
        ctx.beginPath();
        ctx.arc(cx + Math.sin(i * 2.1) * r * 0.35, cy - p * 6, 2 + p * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    const palette: Record<Theme, [string, string, string]> = {
      cinderblock: ['#3a4250', '#252b35', '#4b5563'],
      borough_mlm: ['#4a3f35', '#2d2620', '#6b5b4b'],
      overworld_sky: ['#4c5a78', '#2a3349', '#7083a8'],
      iron_tangle_train: ['#3f4651', '#262b33', '#64748b'],
    };
    const [top, front, edge] = palette[theme];
    const depth = Math.min(10, wl.h * 0.3);
    ctx.fillStyle = front;
    ctx.fillRect(wl.x, wl.y + wl.h - depth, wl.w, depth);
    ctx.fillStyle = top;
    ctx.fillRect(wl.x, wl.y, wl.w, wl.h - depth);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wl.x + 0.5, wl.y + 0.5, wl.w - 1, wl.h - 1);
    if (wl.kind === 'pillar' && theme === 'overworld_sky') {
      // Ancient rune glow on ruin pillars
      ctx.fillStyle = `rgba(167, 139, 250, ${0.3 + 0.25 * Math.sin(t * 2 + wl.x)})`;
      ctx.fillRect(wl.x + wl.w / 2 - 2, wl.y + 4, 4, Math.max(4, wl.h - depth - 8));
    }
  }

  /** TNT barrel with a hand-painted stencil. */
  public drawBarrel(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(x - 12, y - 12, 24, 24);
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.ellipse(x, y - 12, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#44403c';
    ctx.fillRect(x - 12, y - 5, 24, 2);
    ctx.fillRect(x - 12, y + 5, 24, 2);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TNT', x, y + 3);
    // Fuse sparkle
    if (Math.sin(t * 8 + x) > 0.6) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x + 4, y - 18, 2, 2);
    }
    ctx.textAlign = 'left';
  }
}
