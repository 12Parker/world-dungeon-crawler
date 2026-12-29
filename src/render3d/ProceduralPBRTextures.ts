/**
 * ProceduralPBRTextures — generates lightweight tileable CanvasTextures (albedo + bump)
 * for all 4 dungeon floors, heart-patterned boxers, and brushed steel/concrete surfaces.
 * Zero external texture downloads required.
 */
import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function finalizeTexture(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface PBRSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export class ProceduralPBRTextures {
  private cache = new Map<string, PBRSet>();
  private boxerTex: THREE.CanvasTexture | null = null;

  public getFloorSet(theme: 'cinderblock' | 'borough_mlm' | 'overworld_sky' | 'iron_tangle_train', isCircus = false): PBRSet {
    const key = isCircus ? 'circus' : theme;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const [a, ag] = makeCanvas(256);
    const [b, bg] = makeCanvas(256);

    if (key === 'circus') {
      // Big-top sawdust + radial red/cream stripes
      ag.fillStyle = '#3b2416';
      ag.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 8; i++) {
        ag.fillStyle = i % 2 ? '#7f1d1d' : '#d6c39c';
        ag.fillRect(i * 32, 0, 32, 256);
        bg.fillStyle = i % 2 ? '#888' : '#aaa';
        bg.fillRect(i * 32, 0, 32, 256);
      }
      ag.fillStyle = 'rgba(20,10,5,0.28)';
      ag.fillRect(0, 0, 256, 256);
    } else if (theme === 'cinderblock') {
      // 512x512 warm beveled dungeon flagstones matching the Floor 1 mockup
      a.width = 512; a.height = 512;
      b.width = 512; b.height = 512;
      ag.fillStyle = '#1b1815';
      ag.fillRect(0, 0, 512, 512);
      bg.fillStyle = '#1c1c1c';
      bg.fillRect(0, 0, 512, 512);

      const rows = 4;
      const rh = 512 / rows;
      for (let ry = 0; ry < rows; ry++) {
        const y0 = ry * rh;
        const off = (ry % 2) * 64;
        const cols = 4;
        const cw = 512 / cols;
        for (let cx = -1; cx <= cols; cx++) {
          const x0 = cx * cw + off;
          const seed = Math.abs(cx * 37 + ry * 91 + 13);
          const v = 74 + (seed % 26);
          const warm = (seed % 11) - 4;
          const pad = 5;
          // Dark mortar bevel base
          ag.fillStyle = `rgb(${v - 18},${v - 20},${v - 24})`;
          ag.fillRect(x0 + pad, y0 + pad, cw - pad * 2, rh - pad * 2);
          // Main warm stone slab face
          ag.fillStyle = `rgb(${v + warm},${v - 2 + warm * 0.6},${v - 6})`;
          ag.fillRect(x0 + pad + 4, y0 + pad + 4, cw - pad * 2 - 8, rh - pad * 2 - 8);
          // Subtle top-left bevel highlight
          ag.fillStyle = `rgba(255,244,224,0.10)`;
          ag.fillRect(x0 + pad + 4, y0 + pad + 4, cw - pad * 2 - 8, 5);
          ag.fillRect(x0 + pad + 4, y0 + pad + 4, 5, rh - pad * 2 - 8);
          // Bump stone height
          const bv = 175 + (seed % 45);
          bg.fillStyle = `rgb(${bv},${bv},${bv})`;
          bg.fillRect(x0 + pad + 2, y0 + pad + 2, cw - pad * 2 - 4, rh - pad * 2 - 4);
          // Occasional hairline crack
          if (seed % 3 === 0) {
            ag.strokeStyle = 'rgba(20,18,16,0.42)';
            ag.lineWidth = 2;
            ag.beginPath();
            ag.moveTo(x0 + 22, y0 + 20 + (seed % 40));
            ag.lineTo(x0 + cw * 0.55, y0 + rh * 0.5);
            ag.lineTo(x0 + cw * 0.78, y0 + rh - 24);
            ag.stroke();
          }
        }
      }
      // Fine stone grain, dust & scattered pebbles
      for (let i = 0; i < 1600; i++) {
        const gx = (i * 97 + 17) % 512;
        const gy = (i * 193 + 41) % 512;
        ag.fillStyle = i % 5 === 0 ? 'rgba(18,15,12,0.32)' : i % 7 === 0 ? 'rgba(196,178,148,0.14)' : 'rgba(98,90,82,0.18)';
        ag.fillRect(gx, gy, i % 9 === 0 ? 4 : 2, 2);
      }
    } else if (theme === 'borough_mlm') {
      ag.fillStyle = '#25262a';
      ag.fillRect(0, 0, 256, 256);
      bg.fillStyle = '#707070';
      bg.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        const gx = (i * 97) % 256;
        const gy = (i * 53) % 256;
        const c = 36 + (i % 24);
        ag.fillStyle = `rgb(${c},${c},${c + 4})`;
        ag.fillRect(gx, gy, 2, 2);
        const bv = 90 + (i % 100);
        bg.fillStyle = `rgb(${bv},${bv},${bv})`;
        bg.fillRect(gx, gy, 2, 2);
      }
      // Faded street divider stripe + flyers
      ag.fillStyle = 'rgba(234,179,8,0.28)';
      ag.fillRect(0, 122, 110, 12);
      ag.fillRect(146, 122, 110, 12);
      ag.fillStyle = 'rgba(69,181,168,0.45)';
      ag.save();
      ag.translate(72, 60);
      ag.rotate(0.25);
      ag.fillRect(-10, -14, 20, 28);
      ag.restore();
    } else if (theme === 'overworld_sky') {
      ag.fillStyle = '#263044';
      ag.fillRect(0, 0, 256, 256);
      bg.fillStyle = '#222';
      bg.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          const v = 46 + (((x + y) * 3) & 15);
          ag.fillStyle = `rgb(${v - 4},${v + 2},${v + 16})`;
          ag.fillRect(x + 3, y + 3, 58, 58);
          bg.fillStyle = '#d4d4d4';
          bg.fillRect(x + 3, y + 3, 58, 58);
          if (((x * 7 + y * 13) % 5) === 0) {
            ag.fillStyle = 'rgba(34,197,94,0.28)'; // moss
            ag.beginPath();
            ag.arc(x + 20, y + 42, 14, 0, Math.PI * 2);
            ag.fill();
          }
        }
      }
    } else {
      // Iron Tangle subway floor: ribbed rubber metal decking
      ag.fillStyle = '#202630';
      ag.fillRect(0, 0, 256, 256);
      bg.fillStyle = '#404040';
      bg.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        ag.fillStyle = '#2c3442';
        ag.fillRect(x, 0, 6, 256);
        bg.fillStyle = '#dedede';
        bg.fillRect(x, 0, 6, 256);
      }
      ag.fillStyle = 'rgba(234,179,8,0.45)';
      ag.fillRect(0, 240, 256, 10);
    }

    const repX = theme === 'iron_tangle_train' ? 10 : theme === 'cinderblock' ? 5 : 6;
    const repY = theme === 'iron_tangle_train' ? 4 : theme === 'cinderblock' ? 3 : 4;
    const set: PBRSet = {
      map: finalizeTexture(a, repX, repY, true),
      bumpMap: finalizeTexture(b, repX, repY, false),
    };
    this.cache.set(key, set);
    return set;
  }

  public getWallSet(theme: 'cinderblock' | 'borough_mlm' | 'overworld_sky' | 'iron_tangle_train'): PBRSet {
    const key = `wall_${theme}`;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const size = theme === 'cinderblock' ? 512 : 128;
    const [a, ag] = makeCanvas(size);
    const [b, bg] = makeCanvas(size);

    if (theme === 'cinderblock') {
      // Weathered warm ashlar stone masonry matching the Floor 1 mockup!
      ag.fillStyle = '#221e1a';
      ag.fillRect(0, 0, size, size);
      bg.fillStyle = '#202020';
      bg.fillRect(0, 0, size, size);
      const rows = 6;
      const rh = size / rows;
      const cols = 4;
      const cw = size / cols;
      for (let ry = 0; ry < rows; ry++) {
        const y0 = ry * rh;
        const off = (ry % 2) * (cw / 2);
        for (let cx = -1; cx <= cols; cx++) {
          const x0 = cx * cw + off;
          const seed = Math.abs(cx * 53 + ry * 79 + 7);
          const v = 90 + (seed % 26);
          const warm = (seed % 9) - 3;
          const pad = 4;
          ag.fillStyle = `rgb(${v + warm},${v - 4 + warm * 0.5},${v - 12})`;
          ag.fillRect(x0 + pad, y0 + pad, cw - pad * 2, rh - pad * 2);
          ag.fillStyle = 'rgba(255,244,220,0.09)';
          ag.fillRect(x0 + pad, y0 + pad, cw - pad * 2, 5);
          ag.fillStyle = 'rgba(0,0,0,0.22)';
          ag.fillRect(x0 + pad, y0 + rh - pad - 5, cw - pad * 2, 5);
          const bv = 170 + (seed % 45);
          bg.fillStyle = `rgb(${bv},${bv},${bv})`;
          bg.fillRect(x0 + pad, y0 + pad, cw - pad * 2, rh - pad * 2);
        }
      }
      // Subtle soot / age gradient near floor base
      const grad = ag.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, 'rgba(18,16,14,0.28)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(14,12,10,0.45)');
      ag.fillStyle = grad;
      ag.fillRect(0, 0, size, size);
      for (let i = 0; i < 1200; i++) {
        ag.fillStyle = i % 3 === 0 ? 'rgba(20,18,14,0.25)' : 'rgba(220,204,178,0.09)';
        ag.fillRect((i * 83) % size, (i * 151) % size, 3, 2);
      }
      const set: PBRSet = {
        map: finalizeTexture(a, 5, 1, true),
        bumpMap: finalizeTexture(b, 5, 1, false),
      };
      this.cache.set(key, set);
      return set;
    }

    const baseCol =
      theme === 'borough_mlm'
        ? '#524439'
        : theme === 'overworld_sky'
        ? '#4e5d7e'
        : '#3b424d';
    ag.fillStyle = baseCol;
    ag.fillRect(0, 0, 128, 128);
    bg.fillStyle = '#383838';
    bg.fillRect(0, 0, 128, 128);

    for (let y = 0; y < 128; y += 24) {
      const off = ((y / 24) % 2) * 24;
      for (let x = -48; x < 176; x += 48) {
        ag.fillStyle = 'rgba(255,255,255,0.06)';
        ag.fillRect(x + off + 2, y + 2, 44, 20);
        ag.strokeStyle = 'rgba(0,0,0,0.4)';
        ag.strokeRect(x + off + 1, y + 1, 46, 22);
        bg.fillStyle = '#c8c8c8';
        bg.fillRect(x + off + 2, y + 2, 44, 20);
      }
    }

    const set: PBRSet = {
      map: finalizeTexture(a, 1.5, 1, true),
      bumpMap: finalizeTexture(b, 1.5, 1, false),
    };
    this.cache.set(key, set);
    return set;
  }

  /** Iconic red heart-patterned boxer shorts texture for Carl's 3D rig. */
  public getBoxersTexture(): THREE.CanvasTexture {
    if (this.boxerTex) return this.boxerTex;
    const [c, g] = makeCanvas(128);
    g.fillStyle = '#b91c1c';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#fde047';
    for (let y = 16; y < 128; y += 32) {
      const off = ((y / 32) % 2) * 16;
      for (let x = 16; x < 128; x += 32) {
        const hx = x + off;
        const hy = y;
        g.beginPath();
        g.arc(hx - 4, hy - 2, 4, 0, Math.PI * 2);
        g.arc(hx + 4, hy - 2, 4, 0, Math.PI * 2);
        g.moveTo(hx - 8, hy);
        g.lineTo(hx, hy + 10);
        g.lineTo(hx + 8, hy);
        g.fill();
      }
    }
    this.boxerTex = finalizeTexture(c, 1, 1, true);
    return this.boxerTex;
  }
}
