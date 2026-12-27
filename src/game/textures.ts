import * as THREE from 'three';

export type WoodSpecies = 'maple' | 'walnut' | 'birch' | 'cherry' | 'table-oak' | 'ebony';

interface WoodConfig {
  base: string;
  grainDark: string;
  grainLight: string;
  fiberDensity: number;
  drift: number;
  plankLines?: number;
}

const WOOD_CONFIGS: Record<WoodSpecies, WoodConfig> = {
  maple: {
    base: '#d9b168',
    grainDark: '#b6873b',
    grainLight: '#ecd08f',
    fiberDensity: 46,
    drift: 0.012,
  },
  walnut: {
    base: '#2b2b29',
    grainDark: '#141413',
    grainLight: '#454441',
    fiberDensity: 62,
    drift: 0.008,
  },
  birch: {
    base: '#e2c57f',
    grainDark: '#bfa059',
    grainLight: '#f1d99c',
    fiberDensity: 42,
    drift: 0.01,
  },
  cherry: {
    base: '#6f2e22',
    grainDark: '#4a1b13',
    grainLight: '#8d4130',
    fiberDensity: 48,
    drift: 0.014,
  },
  'table-oak': {
    base: '#2b2018',
    grainDark: '#1b130e',
    grainLight: '#3c2d21',
    fiberDensity: 46,
    drift: 0.012,
    plankLines: 6,
  },
  ebony: {
    base: '#261a14',
    grainDark: '#140c09',
    grainLight: '#3d2a20',
    fiberDensity: 54,
    drift: 0.009,
  },
};

// Deterministic pseudo-noise hash for crisp straight quarter-sawn wood grain
function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function hexToRgb(hex: string): [number, number, number] {
  const num = parseInt(hex.replace('#', ''), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * c),
    Math.round(a[1] + (b[1] - a[1]) * c),
    Math.round(a[2] + (b[2] - a[2]) * c),
  ];
}

/**
 * Shared procedural CanvasTexture cache — enforces strict texture reuse.
 * Generates straight, quarter-sawn linear wood grain (no swirls or bullseye rings).
 */
export class ProceduralTextureCache {
  private cache = new Map<string, THREE.CanvasTexture>();
  private maxAnisotropy = 4;
  private isMobile = false;

  public configure(maxAnisotropy: number, isMobile: boolean): void {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.isMobile = isMobile;
  }

  public getWoodColorMap(
    species: WoodSpecies,
    seed = 1,
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture {
    const key = `wood-straight:${species}:${seed}:${repeatX}:${repeatY}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const cfg = WOOD_CONFIGS[species];
    const size = this.isMobile ? 256 : 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const data = img.data;

    const baseRgb = hexToRgb(cfg.base);
    const darkRgb = hexToRgb(cfg.grainDark);
    const lightRgb = hexToRgb(cfg.grainLight);

    const inv = 1 / size;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = x * inv;
        const ny = y * inv;

        // Ultra-straight quarter-sawn grain with minimal organic fiber drift
        const tinyDrift = (smoothNoise(nx * 1.4, ny * 6.0, seed) - 0.5) * cfg.drift;
        const yy = ny + tinyDrift;

        // Layered parallel linear bands (broad + medium + hairline fibers)
        const bandBroad = smoothNoise(nx * 0.9, yy * 14.0, seed + 3);
        const bandMed = smoothNoise(nx * 1.6, yy * cfg.fiberDensity, seed + 11);
        const bandFine = smoothNoise(nx * 2.5, yy * (cfg.fiberDensity * 2.6), seed + 23);
        const pore = smoothNoise(nx * 14.0, yy * 185.0, seed + 37);

        let rgb = mixRgb(darkRgb, baseRgb, 0.25 + bandBroad * 0.75);
        rgb = mixRgb(rgb, darkRgb, Math.max(0, 0.52 - bandMed) * 0.55);
        rgb = mixRgb(rgb, lightRgb, Math.max(0, bandFine - 0.45) * 0.48);

        // Delicate elongated straight wood pores
        if (pore > 0.8) {
          rgb = mixRgb(rgb, darkRgb, 0.24);
        }

        const idx = (y * size + x) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = this.maxAnisotropy;
    texture.needsUpdate = true;

    this.cache.set(key, texture);
    return texture;
  }

  public getWoodRoughnessMap(seed = 1, baseRoughness = 0.88): THREE.CanvasTexture {
    const key = `wood-rough-straight:${seed}:${baseRoughness.toFixed(2)}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const size = this.isMobile ? 256 : 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const inv = 1 / size;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = x * inv;
        const ny = y * inv;
        // Matching straight linear roughness variation along fibers
        const fiber = smoothNoise(nx * 1.6, ny * 48.0, seed + 41);
        const pore = smoothNoise(nx * 14.0, ny * 180.0, seed + 59);
        let r = baseRoughness + (fiber - 0.5) * 0.1 + (pore > 0.8 ? 0.08 : 0);
        r = Math.max(0.68, Math.min(0.98, r));
        const byte = Math.round(r * 255);
        const idx = (y * size + x) * 4;
        data[idx] = byte;
        data[idx + 1] = byte;
        data[idx + 2] = byte;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = this.maxAnisotropy;
    texture.needsUpdate = true;

    this.cache.set(key, texture);
    return texture;
  }

  public getCoordinateLabelTexture(
    label: string,
    style: 'wood' | 'floral' | 'trunks' | boolean = 'wood'
  ): THREE.CanvasTexture {
    const resolved: 'wood' | 'floral' | 'trunks' =
      typeof style === 'boolean' ? (style ? 'floral' : 'wood') : style;
    const key = `coord:${label}:${resolved}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    ctx.font = '700 112px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    if (resolved === 'floral') {
      // Distinctive crisp sunlit cream with deep forest outline for flower/garden bed modes
      ctx.lineWidth = 24;
      ctx.strokeStyle = 'rgba(18, 36, 22, 0.94)';
      ctx.strokeText(label, size / 2, size / 2 + 4);
      ctx.fillStyle = '#fff6d1';
      ctx.fillText(label, size / 2, size / 2 + 4);
    } else if (resolved === 'trunks') {
      // Distinctive warm amber-gold with bold dark bark outline for tree-trunk board mode
      ctx.lineWidth = 26;
      ctx.strokeStyle = 'rgba(24, 13, 5, 0.96)';
      ctx.strokeText(label, size / 2, size / 2 + 4);
      ctx.fillStyle = '#ffd97a';
      ctx.fillText(label, size / 2, size / 2 + 4);
    } else {
      // Crisp engraved ivory-parchment lettering sitting directly on the dark walnut outer frame rail
      ctx.lineWidth = 18;
      ctx.strokeStyle = 'rgba(20, 12, 6, 0.88)';
      ctx.strokeText(label, size / 2, size / 2 + 4);
      ctx.fillStyle = '#f6e4ba';
      ctx.fillText(label, size / 2, size / 2 + 4);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.needsUpdate = true;
    this.cache.set(key, texture);
    return texture;
  }

  public disposeAll(): void {
    this.cache.forEach((tex) => tex.dispose());
    this.cache.clear();
  }
}

export const textureCache = new ProceduralTextureCache();
