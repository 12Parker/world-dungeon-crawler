/**
 * LightingEngine — particles, persistent decals, and a radial darkness mask with
 * additive point lights. Uses one reusable offscreen canvas for the light map so the
 * per-frame cost is a handful of gradient fills + one composite.
 */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
  gravity: number;
  kind: 'spark' | 'smoke' | 'shrapnel' | 'blood' | 'ice' | 'confetti';
  rot: number;
  vr: number;
}

interface Decal {
  x: number;
  y: number;
  r: number;
  rot: number;
  color: string;
  kind: 'scorch' | 'splatter' | 'frost';
  alpha: number;
}

export interface PointLight {
  x: number;
  y: number;
  radius: number;
  color: string; // "r,g,b"
  intensity: number;
}

const MAX_PARTICLES = 700;
const MAX_DECALS = 80;

export class LightingEngine {
  private particles: Particle[] = [];
  private decals: Decal[] = [];
  private flashes: (PointLight & { life: number; maxLife: number })[] = [];
  private lightCanvas: HTMLCanvasElement | null = null;
  private lightCtx: CanvasRenderingContext2D | null = null;

  /** Room transitions wipe the floor clean (the System's janitors are very efficient). */
  public resetRoom(): void {
    this.particles = [];
    this.decals = [];
    this.flashes = [];
  }

  private push(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  private addDecal(d: Decal): void {
    if (this.decals.length >= MAX_DECALS) this.decals.shift();
    this.decals.push(d);
  }

  public spawnExplosion(x: number, y: number, radius: number, doomsday: boolean): void {
    const count = Math.min(140, 40 + radius * 0.5);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * radius * 3.2;
      this.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.4 + Math.random() * 0.5,
        maxLife: 0.9,
        size: 1.5 + Math.random() * 3,
        color: doomsday ? (Math.random() < 0.5 ? '#67e8f9' : '#e0f2fe') : Math.random() < 0.5 ? '#fb923c' : '#fde047',
        drag: 3.2,
        gravity: 0,
        kind: 'spark',
        rot: 0,
        vr: 0,
      });
    }
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 220 + Math.random() * 260;
      this.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.7 + Math.random() * 0.4,
        maxLife: 1.1,
        size: 3 + Math.random() * 3,
        color: '#57534e',
        drag: 2.2,
        gravity: 0,
        kind: 'shrapnel',
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 20,
      });
    }
    for (let i = 0; i < 14; i++) {
      this.push({
        x: x + (Math.random() - 0.5) * radius * 0.6,
        y: y + (Math.random() - 0.5) * radius * 0.6,
        vx: (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 30,
        life: 1.2 + Math.random() * 0.8,
        maxLife: 2,
        size: 12 + Math.random() * 18,
        color: doomsday ? '30,64,80' : '60,56,52',
        drag: 0.6,
        gravity: 0,
        kind: 'smoke',
        rot: 0,
        vr: 0,
      });
    }
    this.addDecal({ x, y, r: radius * 0.55, rot: Math.random() * 6, color: doomsday ? '8,47,73' : '12,10,8', kind: 'scorch', alpha: 0.65 });
    this.flash(x, y, radius * 2.4, doomsday ? '103,232,249' : '251,146,60', 1.0, 0.45);
  }

  public spawnHit(x: number, y: number, color = '#f8fafc'): void {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 120;
      this.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25, maxLife: 0.25, size: 2, color, drag: 6, gravity: 0, kind: 'spark', rot: 0, vr: 0 });
    }
  }

  public spawnDeath(x: number, y: number, color: string, big: boolean): void {
    const n = big ? 60 : 22;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * (big ? 260 : 160);
      this.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4, maxLife: 0.9, size: 2 + Math.random() * 3, color, drag: 4, gravity: 0, kind: 'blood', rot: 0, vr: 0 });
    }
    if (big) {
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 120 + Math.random() * 240;
        const palette = ['#f472b6', '#facc15', '#22d3ee', '#a78bfa', '#34d399'];
        this.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 120,
          life: 1.6,
          maxLife: 1.6,
          size: 3,
          color: palette[i % palette.length],
          drag: 1.4,
          gravity: 220,
          kind: 'confetti',
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 14,
        });
      }
    }
    this.addDecal({ x, y, r: big ? 34 : 14, rot: Math.random() * 6, color: hexToRgb(color), kind: 'splatter', alpha: 0.5 });
  }

  public spawnStomp(x: number, y: number): void {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      this.push({ x, y: y + 14, vx: Math.cos(a) * 180, vy: Math.sin(a) * 90, life: 0.45, maxLife: 0.45, size: 6 + Math.random() * 6, color: '120,105,85', drag: 4, gravity: 0, kind: 'smoke', rot: 0, vr: 0 });
    }
  }

  public spawnFrost(x: number, y: number): void {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      this.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, maxLife: 0.6, size: 3, color: '#a5f3fc', drag: 3, gravity: 0, kind: 'ice', rot: Math.random() * 6, vr: 6 });
    }
    this.addDecal({ x, y, r: 22, rot: 0, color: '165,243,252', kind: 'frost', alpha: 0.35 });
  }

  public spawnMissileTrail(x: number, y: number): void {
    this.push({ x, y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.3, maxLife: 0.3, size: 2.5, color: '#f0abfc', drag: 2, gravity: 0, kind: 'spark', rot: 0, vr: 0 });
  }

  public flash(x: number, y: number, radius: number, color: string, intensity: number, life: number): void {
    this.flashes.push({ x, y, radius, color, intensity, life, maxLife: life });
  }

  public update(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'smoke') p.size += dt * 14;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter((f) => f.life > 0);
    for (const dc of this.decals) dc.alpha = Math.max(0.12, dc.alpha - dt * 0.004);
  }

  /** Ground layer — drawn right after the floor tiles, under everything else. */
  public drawDecals(ctx: CanvasRenderingContext2D): void {
    for (const d of this.decals) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      if (d.kind === 'scorch') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.r);
        g.addColorStop(0, `rgba(${d.color},${d.alpha})`);
        g.addColorStop(0.7, `rgba(${d.color},${d.alpha * 0.6})`);
        g.addColorStop(1, `rgba(${d.color},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, d.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${d.color},${d.alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, d.r, d.r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + d.r;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d.r * 1.2, Math.sin(a) * d.r * 0.9, d.r * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  public drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(${p.color},${a * 0.35})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'shrapnel' || p.kind === 'confetti' || p.kind === 'ice') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Darkness mask: fill with ambient darkness, then punch holes with lights using
   * destination-out, then add colored glow with "lighter" on the main canvas.
   */
  public drawLighting(ctx: CanvasRenderingContext2D, w: number, h: number, darkness: number, lights: PointLight[]): void {
    const all = [...lights, ...this.flashes.map((f) => ({ ...f, intensity: f.intensity * (f.life / f.maxLife) }))];
    if (darkness > 0.01) {
      if (!this.lightCanvas || this.lightCanvas.width !== w || this.lightCanvas.height !== h) {
        this.lightCanvas = document.createElement('canvas');
        this.lightCanvas.width = w;
        this.lightCanvas.height = h;
        this.lightCtx = this.lightCanvas.getContext('2d');
      }
      const lc = this.lightCtx!;
      lc.globalCompositeOperation = 'source-over';
      lc.clearRect(0, 0, w, h);
      lc.fillStyle = `rgba(2, 4, 10, ${darkness})`;
      lc.fillRect(0, 0, w, h);
      lc.globalCompositeOperation = 'destination-out';
      for (const l of all) {
        const g = lc.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius);
        g.addColorStop(0, `rgba(0,0,0,${Math.min(1, l.intensity)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lc.fillStyle = g;
        lc.beginPath();
        lc.arc(l.x, l.y, l.radius, 0, Math.PI * 2);
        lc.fill();
      }
      ctx.drawImage(this.lightCanvas, 0, 0);
    }
    // Colored additive glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of all) {
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.radius * 0.6);
      g.addColorStop(0, `rgba(${l.color},${0.18 * l.intensity})`);
      g.addColorStop(1, `rgba(${l.color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.radius * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Tactical Reflex overlay: cyan tint + rolling scanlines + chromatic edge. */
  public drawReflexOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
    ctx.fillStyle = 'rgba(14, 116, 144, 0.14)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.06)';
    const roll = (t * 60) % 4;
    for (let y = roll; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    const bandY = (t * 140) % (h + 80) - 40;
    ctx.fillStyle = 'rgba(103, 232, 249, 0.07)';
    ctx.fillRect(0, bandY, w, 40);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.85)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('TACTICAL REFLEX // TIME x0.08', 16, 22);
  }
}

function hexToRgb(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return '80,20,20';
  // Darken a bit so splatters read as stains rather than paint
  return [m[1], m[2], m[3]].map((c) => Math.floor(parseInt(c, 16) * 0.55)).join(',');
}
