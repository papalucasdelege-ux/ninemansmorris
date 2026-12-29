import * as THREE from 'three';
import { BIRD_FLIGHTS, sampleWindGust } from './forestAmbienceEvents.ts';

const GROUND_Y = -0.068;
const FIREFLY_COUNT = 44;
const CHIMNEY_SMOKE_COUNT = 9;

interface SmokeWisp {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  age: number;
  life: number;
  phase: number;
  driftX: number;
  driftZ: number;
  rotSpeed: number;
}

type CritterKind = 'bird' | 'butterfly' | 'bee';

interface CritterAgent {
  kind: CritterKind;
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  mode: 'rest' | 'flight';
  nextFlightAt: number;
  flightStart: number;
  flightDur: number;
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  p2: THREE.Vector3;
  p3: THREE.Vector3;
  flapFreq: number;
  bobAmp: number;
  phase: number;
  overBoard: boolean;
}

/** Deterministic PRNG so the woodland clearing is artistically balanced on every load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pure imperative Three.js fairy-tale woodland environment crafted in the exact same
 * matte sculpted storybook style as Snow White and the Seven Dwarfs.
 *
 * All tall trees, boulders, hills, cottage, wishing well, and lanterns sit strictly
 * outside the board, piece reserves, dwarf lineup, chase oval, and camera sightlines
 * so nothing ever obscures the game pieces, board, dwarfs, or Snow White.
 */
export class FairyTaleForestDirector {
  private readonly group = new THREE.Group();
  private readonly isMobile: boolean;
  private readonly enableShadows: boolean;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private visible = false;
  private disposed = false;

  // Animated fairy-tale elements
  private lanternGlowMats: Array<THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = [];
  private windowGlowMats: Array<THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = [];
  private fireflyGeo: THREE.BufferGeometry | null = null;
  private fireflyPosArr = new Float32Array(FIREFLY_COUNT * 3);
  private fireflyBase = new Float32Array(FIREFLY_COUNT * 3);
  private fireflyPhase = new Float32Array(FIREFLY_COUNT);
  private smokeWisps: SmokeWisp[] = [];
  private chimneyOrigin = new THREE.Vector3(-8.4, 3.85, -11.4);
  private swayingBoughs: Array<{ obj: THREE.Object3D; baseRotZ: number; baseRotX: number; phase: number; amp: number }> = [];
  private introTimeProvider: (() => number | null) | null = null;
  private currentGust = 0.22;
  private readonly windUniforms = {
    uWindTime: { value: 0 },
    uWindGust: { value: 0.22 },
  };
  private readonly _syncP0 = new THREE.Vector3();
  private readonly _syncP1 = new THREE.Vector3();
  private readonly _syncP2 = new THREE.Vector3();
  private readonly _syncP3 = new THREE.Vector3();
  private cottageDoorPivot: THREE.Group | null = null;
  private cottageDoorTarget = 0;
  private cottageDoorCurrent = 0;
  private doorInteriorMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;
  private cottageDoorRoute = {
    approachPos: new THREE.Vector3(-6.4, GROUND_Y, -8.5),
    thresholdPos: new THREE.Vector3(-7.45, GROUND_Y, -9.1),
    insidePos: new THREE.Vector3(-8.35, GROUND_Y, -10.3),
    doorFacingY: 0.56,
  };
  private outhouseDoorPivot: THREE.Group | null = null;
  private outhouseDoorTarget = 0;
  private outhouseDoorCurrent = 0;
  private outhouseInteriorMat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;
  private outhouseDoorRoute = {
    approachPos: new THREE.Vector3(4.5, GROUND_Y, -8.0),
    thresholdPos: new THREE.Vector3(4.9, GROUND_Y, -9.2),
    insidePos: new THREE.Vector3(5.35, GROUND_Y, -10.35),
    doorFacingY: -0.38,
  };
  private critters: CritterAgent[] = [];
  private nestBirds: Array<{
    root: THREE.Group;
    head: THREE.Group;
    leftWing: THREE.Group;
    rightWing: THREE.Group;
    baseY: number;
    baseYaw: number;
    phase: number;
    isChick: boolean;
  }> = [];
  private critterRand = mulberry32(20260717);
  private readonly _critterPos = new THREE.Vector3();
  private readonly _critterNext = new THREE.Vector3();
  private readonly _critterTangent = new THREE.Vector3();

  // Shared cached procedural texture sets (created once, disposed in dispose())
  private meadowTexPair!: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
  private hillTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private rockTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  private barkTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private foliageTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private pineNeedleTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private oakLeafTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private birchLeafTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private bushLeafTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private pineSprayTex!: THREE.CanvasTexture;
  private oakSprayTex!: THREE.CanvasTexture;
  private birchSprayTex!: THREE.CanvasTexture;
  private bushSprayTex!: THREE.CanvasTexture;
  private pineConeTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private thatchTexPair!: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private plasterBump!: THREE.CanvasTexture;

  private dewMaterials: Array<{
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    baseRoughness: number;
    baseSheen: number;
    baseClearcoat: number;
  }> = [];
  private dewAnchorPts: number[] = [];
  private dewLayers: Array<{
    points: THREE.Points;
    mat: THREE.PointsMaterial;
    baseSize: number;
    phase: number;
    speed: number;
  }> = [];
  private dewStrength = 0;
  private dewAppliedStrength = -1;
  private nextDewClockCheckAt = 0;

  constructor(scene: THREE.Scene, isMobile: boolean, enableShadows: boolean) {
    this.isMobile = isMobile;
    this.enableShadows = enableShadows;
    this.group.name = 'FairyTaleForest';
    this.group.visible = false;

    this.meadowTexPair = this.createMeadowTextures();
    this.hillTexPair = this.createHillTextures();
    this.rockTexPair = this.createRockTextures();
    this.barkTexPair = this.createBarkTextures();
    this.foliageTexPair = this.createFoliageTextures();
    this.pineNeedleTexPair = this.createLeafVariantTextures('pine');
    this.oakLeafTexPair = this.createLeafVariantTextures('oak');
    this.birchLeafTexPair = this.createLeafVariantTextures('birch');
    this.bushLeafTexPair = this.createLeafVariantTextures('bush');
    this.pineSprayTex = this.createLeafSprayTexture('pine');
    this.oakSprayTex = this.createLeafSprayTexture('oak');
    this.birchSprayTex = this.createLeafSprayTexture('birch');
    this.bushSprayTex = this.createLeafSprayTexture('bush');
    this.pineConeTexPair = this.createPineConeTextures();
    this.thatchTexPair = this.createThatchTextures();
    this.plasterBump = this.createPlasterBumpTexture();

    this.buildGroundAndHills();
    this.buildCobblePath();
    this.buildDwarfCottage();
    this.buildWishingWell();
    this.buildOuthouse();
    this.buildSplitRailFences();
    this.buildLanternPosts();
    this.buildInstancedWoodland();
    this.buildFramingTrees();
    this.buildFireflies();
    this.buildMorningDew();
    this.buildChimneySmoke();
    this.buildWoodlandCritters();

    scene.add(this.group);
  }

  private trackDewMat<T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(m: T): T {
    const isPhys = m instanceof THREE.MeshPhysicalMaterial;
    this.dewMaterials.push({
      mat: m,
      baseRoughness: m.roughness,
      baseSheen: isPhys ? m.sheen : 0,
      baseClearcoat: isPhys ? m.clearcoat : 0,
    });
    return m;
  }

  /**
   * Injects coherent world-space wind sway into a PBR material via onBeforeCompile.
   * Uses height above GROUND_Y so roots and fallen pine cones stay firmly grounded
   * while trunks, branches, crowns, sprays, cones, and blossoms sway together as one.
   */
  private applyWindSway<T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(
    m: T,
    amp: number,
    heightScale: number,
    freq = 1.0
  ): T {
    const uniforms = this.windUniforms;
    const cacheKey = `forest_wind_${amp.toFixed(4)}_${heightScale.toFixed(4)}_${freq.toFixed(3)}`;
    m.customProgramCacheKey = () => cacheKey;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = uniforms.uWindTime;
      shader.uniforms.uWindGust = uniforms.uWindGust;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindGust;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  mat4 _wm = modelMatrix * instanceMatrix;
  mat3 _im = mat3(instanceMatrix);
#else
  mat4 _wm = modelMatrix;
  mat3 _im = mat3(1.0);
#endif
vec3 _wp = (_wm * vec4(transformed, 1.0)).xyz;
float _wh = clamp((_wp.y - (${GROUND_Y.toFixed(3)})) * ${heightScale.toFixed(4)}, 0.0, 2.0);
float _wf = _wh * _wh * ${amp.toFixed(4)};
float _wphase = _wp.x * 0.24 + _wp.z * 0.19;
float _wbreeze = sin(uWindTime * ${(0.85 * freq).toFixed(3)} + _wphase) * 0.65
               + sin(uWindTime * ${(1.95 * freq).toFixed(3)} + _wphase * 2.1 + _wp.y * 0.45) * 0.35;
float _wg = 0.28 + uWindGust * 1.15;
float _wx = (_wbreeze * _wg + uWindGust * 0.44) * _wf;
float _wz = (cos(uWindTime * ${(0.68 * freq).toFixed(3)} + _wphase * 1.3) * 0.55 * _wg + uWindGust * 0.15) * _wf;
vec3 _wd = vec3(_wx, 0.0, _wz);
transformed += vec3(
  dot(_im[0], _wd) / max(0.0001, dot(_im[0], _im[0])),
  dot(_im[1], _wd) / max(0.0001, dot(_im[1], _im[1])),
  dot(_im[2], _wd) / max(0.0001, dot(_im[2], _im[2]))
);`
      );
    };
    return m;
  }

  private pushDewAnchor(x: number, y: number, z: number): void {
    const maxPts = this.isMobile ? 220 : 520;
    if (this.dewAnchorPts.length >= maxPts * 3) return;
    this.dewAnchorPts.push(x, y, z);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private mat(
    color: number,
    roughness: number,
    opts?: {
      metalness?: number;
      emissive?: number;
      emissiveIntensity?: number;
      map?: THREE.Texture | null;
      bumpMap?: THREE.Texture | null;
      bumpScale?: number;
      normalMap?: THREE.Texture | null;
      normalScale?: THREE.Vector2;
      roughnessMap?: THREE.Texture | null;
      vertexColors?: boolean;
      sheen?: number;
      sheenColor?: number;
      side?: THREE.Side;
      alphaTest?: number;
    }
  ): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
    const base: THREE.MeshStandardMaterialParameters = {
      color,
      roughness,
      metalness: opts?.metalness ?? 0.0,
      map: opts?.map ?? null,
      bumpMap: opts?.bumpMap ?? null,
      bumpScale: opts?.bumpScale ?? (opts?.bumpMap ? 0.14 : 0),
      normalMap: opts?.normalMap ?? null,
      normalScale: opts?.normalScale ?? new THREE.Vector2(1, 1),
      roughnessMap: opts?.roughnessMap ?? null,
      vertexColors: opts?.vertexColors ?? false,
      emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts?.emissiveIntensity ?? 0.0,
      side: opts?.side ?? THREE.FrontSide,
      alphaTest: opts?.alphaTest ?? 0,
    };
    const m = this.isMobile
      ? new THREE.MeshStandardMaterial(base)
      : new THREE.MeshPhysicalMaterial({
          ...base,
          clearcoat: 0.0,
          reflectivity: opts?.metalness && opts.metalness > 0.3 ? 0.5 : 0.08,
          sheen: opts?.sheen ?? 0.0,
          sheenColor: new THREE.Color(opts?.sheenColor ?? 0x8ea36f),
        });
    this.materials.push(m);
    return m;
  }

  private shadowObj<T extends THREE.Object3D>(obj: T, cast = true, receive = true): T {
    if (this.enableShadows) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
    return obj;
  }

  /** Strict exclusion zones so no tall prop ever hides pieces, board, dwarfs, Snow White, or camera views. */
  private isBlockedForTallProps(x: number, z: number, pad = 0): boolean {
    // Board + left/right piece reserves + captured clusters
    if (Math.abs(x) < 7.5 + pad && z > -6.3 - pad && z < 5.2 + pad) return true;
    // Dwarfs lineup + Snow White + rear chase oval
    if (Math.abs(x) < 5.9 + pad && z > -8.9 - pad && z <= -5.0 + pad) return true;
    // Front camera sightline cone (perspective, low, side cameras stay 100% open)
    if (z >= 4.2 - pad && Math.abs(x) < 9.8 + pad) return true;
    // Extra clearance around side preset camera (9.6, 7.6, 6.8)
    if (x > 6.2 - pad && z > 2.2 - pad) return true;
    // Hero cottage footprint (-8.4, -11.4)
    if (Math.hypot(x + 8.4, z + 11.4) < 3.45 + pad) return true;
    // Hero wishing well footprint (8.4, -10.8)
    if (Math.hypot(x - 8.4, z + 10.8) < 2.35 + pad) return true;
    // Wooden outhouse shed footprint (5.35, -10.35) + approach lane
    if (Math.hypot(x - 5.35, z + 10.35) < 2.15 + pad) return true;
    return false;
  }

  private isBlockedForGroundCover(x: number, z: number): boolean {
    // Board outer frame ends at ±4.5; allow lush grasses & ferns to hug the frame closely!
    if (Math.abs(x) < 4.68 && Math.abs(z) < 4.68) return true;
    // Piece reserve lanes (keep pieces clear and readable)
    if (Math.abs(x) >= 4.45 && Math.abs(x) < 6.45 && z > -5.1 && z < 4.9) return true;
    // Dwarf lineup, Snow White, and chase oval
    if (Math.abs(x) < 4.95 && z > -8.15 && z < -4.4) return true;
    // Wooden garden bench behind upper edge of board
    if (Math.abs(x) < 1.75 && z > -8.85 && z < -7.1) return true;
    // Cottage interior
    if (Math.hypot(x + 8.4, z + 11.4) < 2.45) return true;
    // Wishing well base
    if (Math.hypot(x - 8.4, z + 10.8) < 1.25) return true;
    // Outhouse shed base
    if (Math.hypot(x - 5.35, z + 10.35) < 1.3) return true;
    return false;
  }

  private configureTex(canvas: HTMLCanvasElement, isColor: boolean, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (repeatX > 1 || repeatY > 1) tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.isMobile ? 4 : 8;
    this.textures.push(tex);
    return tex;
  }

  /**
   * High-density seamless tileable meadow grass texture suite:
   * crisp layered blades, mossy cushions, humus hollows, clover/grit,
   * paired with a Sobel tangent-space normalMap for deep bumpy relief.
   */
  private createMeadowTextures(): {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const size = this.isMobile ? 512 : 768;
    const repeat = 20;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    const cRgh = document.createElement('canvas');
    const cNrm = document.createElement('canvas');
    cCol.width = cBmp.width = cRgh.width = cNrm.width = size;
    cCol.height = cBmp.height = cRgh.height = cNrm.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    const rCtx = cRgh.getContext('2d');
    const nCtx = cNrm.getContext('2d');

    if (ctx && bCtx && rCtx && nCtx) {
      const rand = mulberry32(4211);
      const scale = size / 512;

      const wrapOffsets = (x: number, y: number, pad: number): Array<[number, number]> => {
        const xs = [x];
        const ys = [y];
        if (x < pad) xs.push(x + size);
        if (x > size - pad) xs.push(x - size);
        if (y < pad) ys.push(y + size);
        if (y > size - pad) ys.push(y - size);
        const out: Array<[number, number]> = [];
        for (const ox of xs) {
          for (const oy of ys) out.push([ox, oy]);
        }
        return out;
      };

      // Seamless periodic grass-coverage field: ~80% mossy grass turf, ~20% exposed woodland loam & stones
      const grassCoverageAt = (px: number, py: number): number => {
        const u = (px / size) * Math.PI * 2;
        const v = (py / size) * Math.PI * 2;
        return (
          0.42 * Math.sin(u * 2 + 0.7) * Math.cos(v * 2 - 0.4) +
          0.31 * Math.cos(u * 3 - v * 2 + 1.5) +
          0.19 * Math.sin(u * 5 + v * 3 - 0.9) +
          0.14 * Math.cos(v * 4 - u + 2.2) +
          0.29
        );
      };

      // Warm woodland soil / humus base peeking through ~20% of the clearing
      ctx.fillStyle = '#53432e';
      ctx.fillRect(0, 0, size, size);

      bCtx.fillStyle = '#4f4f4f';
      bCtx.fillRect(0, 0, size, size);

      rCtx.fillStyle = '#f2f2f2';
      rCtx.fillRect(0, 0, size, size);

      // 0. Mottled earthy soil & fine gravel variation across the bare ground base
      const soilCount = this.isMobile ? 160 : 280;
      for (let i = 0; i < soilCount; i++) {
        const px = rand() * size;
        const py = rand() * size;
        const r = scale * (10 + rand() * 30);
        const pick = rand();
        const col =
          pick < 0.45
            ? `rgba(68, 52, 34, ${0.26 + rand() * 0.2})`
            : pick < 0.78
              ? `rgba(104, 86, 62, ${0.2 + rand() * 0.16})`
              : `rgba(88, 78, 58, ${0.24 + rand() * 0.18})`;
        const bmpVal = 40 + Math.floor(rand() * 48);
        const pts = wrapOffsets(px, py, r + 2);
        for (const [ox, oy] of pts) {
          const g = ctx.createRadialGradient(ox, oy, 1, ox, oy, r);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.fill();

          const bg = bCtx.createRadialGradient(ox, oy, 1, ox, oy, r);
          bg.addColorStop(0, `rgba(${bmpVal},${bmpVal},${bmpVal},0.48)`);
          bg.addColorStop(1, 'rgba(79,79,79,0)');
          bCtx.fillStyle = bg;
          bCtx.beginPath();
          bCtx.arc(ox, oy, r, 0, Math.PI * 2);
          bCtx.fill();
        }
      }

      // 1. Seamless grass-turf pillows covering ~80% of the tile so ~20% stays bare soil
      const moundCount = this.isMobile ? 280 : 460;
      for (let i = 0; i < moundCount; i++) {
        const px = rand() * size;
        const py = rand() * size;
        if (grassCoverageAt(px, py) < 0) continue;
        const r = scale * (12 + rand() * 34);
        const pick = rand();
        let col: string;
        let bmpVal: number;
        let bmpAlpha: number;
        let rghVal: number;
        if (pick < 0.36) {
          // Raised sunlit moss & spring grass cushion
          col = `rgba(92, 130, 52, ${0.46 + rand() * 0.24})`;
          bmpVal = 198 + Math.floor(rand() * 48);
          bmpAlpha = 0.68;
          rghVal = 202;
        } else if (pick < 0.7) {
          // Deep shaded mossy turf patch
          col = `rgba(38, 70, 28, ${0.48 + rand() * 0.24})`;
          bmpVal = 128 + Math.floor(rand() * 46);
          bmpAlpha = 0.6;
          rghVal = 228;
        } else {
          // Warm olive-ochre meadow turf tuft
          col = `rgba(96, 114, 46, ${0.4 + rand() * 0.22})`;
          bmpVal = 166 + Math.floor(rand() * 42);
          bmpAlpha = 0.56;
          rghVal = 220;
        }

        const pts = wrapOffsets(px, py, r + 2);
        for (const [ox, oy] of pts) {
          const g = ctx.createRadialGradient(ox, oy, 1, ox, oy, r);
          g.addColorStop(0, col);
          g.addColorStop(0.65, col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.fill();

          const bg = bCtx.createRadialGradient(ox, oy, 1, ox, oy, r);
          bg.addColorStop(0, `rgba(${bmpVal},${bmpVal},${bmpVal},${bmpAlpha})`);
          bg.addColorStop(1, 'rgba(110,110,110,0)');
          bCtx.fillStyle = bg;
          bCtx.beginPath();
          bCtx.arc(ox, oy, r, 0, Math.PI * 2);
          bCtx.fill();

          const rg = rCtx.createRadialGradient(ox, oy, 1, ox, oy, r);
          rg.addColorStop(0, `rgba(${rghVal},${rghVal},${rghVal},0.5)`);
          rg.addColorStop(1, 'rgba(242,242,242,0)');
          rCtx.fillStyle = rg;
          rCtx.beginPath();
          rCtx.arc(ox, oy, r, 0, Math.PI * 2);
          rCtx.fill();
        }
      }

      // 2. Layered radiating grass tuft clusters inside the ~80% turf zones
      const clusterCount = this.isMobile ? 620 : 1200;
      ctx.lineCap = 'round';
      bCtx.lineCap = 'round';
      rCtx.lineCap = 'round';
      for (let c = 0; c < clusterCount; c++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const cov = grassCoverageAt(cx, cy);
        if (cov < 0 || (cov < 0.08 && rand() < 0.45)) continue;
        const bladesInCluster = 3 + Math.floor(rand() * 4);
        const maxLen = scale * (5 + rand() * 10.5);
        const pts = wrapOffsets(cx, cy, maxLen + 3);

        for (let b = 0; b < bladesInCluster; b++) {
          const ang = (b / bladesInCluster) * Math.PI * 2 + (rand() - 0.5) * 0.9;
          const len = maxLen * (0.52 + rand() * 0.56);
          const dx = Math.cos(ang) * len;
          const dy = Math.sin(ang) * len;
          const lw = scale * (0.85 + rand() * 1.4);
          const shade = rand();
          const alpha = 0.48 + rand() * 0.42;

          let strokeColor: string;
          let bmpStroke: number;
          let rghStroke: number;
          if (shade > 0.78) {
            strokeColor = `rgba(154, 186, 78, ${alpha})`;
            bmpStroke = 238;
            rghStroke = 180;
          } else if (shade > 0.48) {
            strokeColor = `rgba(92, 134, 48, ${alpha})`;
            bmpStroke = 204;
            rghStroke = 200;
          } else if (shade > 0.2) {
            strokeColor = `rgba(48, 84, 30, ${alpha})`;
            bmpStroke = 152;
            rghStroke = 224;
          } else {
            strokeColor = `rgba(22, 46, 18, ${alpha})`;
            bmpStroke = 56;
            rghStroke = 246;
          }

          for (const [ox, oy] of pts) {
            if (b === 0) {
              bCtx.fillStyle = 'rgba(20,20,20,0.45)';
              bCtx.beginPath();
              bCtx.arc(ox, oy, scale * 1.6, 0, Math.PI * 2);
              bCtx.fill();
            }
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.lineTo(ox + dx, oy + dy);
            ctx.stroke();

            bCtx.strokeStyle = `rgba(${bmpStroke},${bmpStroke},${bmpStroke},0.85)`;
            bCtx.lineWidth = lw * 1.25;
            bCtx.beginPath();
            bCtx.moveTo(ox, oy);
            bCtx.lineTo(ox + dx, oy + dy);
            bCtx.stroke();

            rCtx.strokeStyle = `rgba(${rghStroke},${rghStroke},${rghStroke},0.6)`;
            rCtx.lineWidth = lw;
            rCtx.beginPath();
            rCtx.moveTo(ox, oy);
            rCtx.lineTo(ox + dx, oy + dy);
            rCtx.stroke();
          }
        }
      }

      // 3. Crisp fine micro-blade pass restricted to grass zones (~80% density)
      const fineCount = this.isMobile ? 3200 : 6800;
      for (let i = 0; i < fineCount; i++) {
        const px = rand() * size;
        const py = rand() * size;
        const cov = grassCoverageAt(px, py);
        if (cov < -0.02 || (cov < 0.08 && rand() < 0.5)) continue;
        const len = scale * (2.6 + rand() * 7.0);
        const ang = rand() * Math.PI * 2;
        const dx = Math.cos(ang) * len;
        const dy = Math.sin(ang) * len;
        const light = rand();
        const alpha = 0.42 + rand() * 0.38;
        const lw = scale * (0.55 + rand() * 0.9);
        if (light > 0.74) {
          ctx.strokeStyle = `rgba(162, 194, 86, ${alpha})`;
        } else if (light > 0.4) {
          ctx.strokeStyle = `rgba(76, 120, 42, ${alpha})`;
        } else if (light > 0.14) {
          ctx.strokeStyle = `rgba(28, 56, 22, ${alpha})`;
        } else {
          ctx.strokeStyle = `rgba(136, 124, 62, ${alpha * 0.85})`;
        }
        const bVal = light > 0.5 ? 228 + Math.floor(rand() * 27) : 44 + Math.floor(rand() * 44);
        const pts = wrapOffsets(px, py, len + 2);
        for (const [ox, oy] of pts) {
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + dx, oy + dy);
          ctx.stroke();

          bCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},0.72)`;
          bCtx.lineWidth = lw * 1.15;
          bCtx.beginPath();
          bCtx.moveTo(ox, oy);
          bCtx.lineTo(ox + dx, oy + dy);
          bCtx.stroke();
        }
      }

      // 4. Scattered small stones, pebbles & clover flecks (especially inside bare loam patches!)
      const speckCount = this.isMobile ? 540 : 980;
      for (let i = 0; i < speckCount; i++) {
        const px = rand() * size;
        const py = rand() * size;
        const bare = grassCoverageAt(px, py) < 0.04;
        const isPebble = bare ? rand() < 0.86 : rand() > 0.52;
        const pr = isPebble
          ? scale * (1.2 + rand() * (bare ? 3.8 : 2.6))
          : scale * (0.9 + rand() * 2.0);
        const pts = wrapOffsets(px, py, pr + 2);
        for (const [ox, oy] of pts) {
          if (isPebble) {
            const g = 104 + Math.floor(rand() * 68);
            const warm = rand() > 0.5 ? 6 : -4;
            ctx.fillStyle = `rgba(${g + warm}, ${g}, ${g - 10 - warm}, ${0.46 + rand() * 0.34})`;
            bCtx.fillStyle = 'rgba(252, 252, 252, 0.9)';
            rCtx.fillStyle = 'rgba(138, 138, 138, 0.78)';
            rCtx.beginPath();
            rCtx.arc(ox, oy, pr, 0, Math.PI * 2);
            rCtx.fill();
          } else {
            ctx.fillStyle = `rgba(148, 178, 72, ${0.34 + rand() * 0.28})`;
            bCtx.fillStyle = 'rgba(218, 218, 218, 0.72)';
          }
          ctx.beginPath();
          ctx.arc(ox, oy, pr, 0, Math.PI * 2);
          ctx.fill();
          bCtx.beginPath();
          bCtx.arc(ox, oy, pr, 0, Math.PI * 2);
          bCtx.fill();
        }
      }

      // 5. Convert seamless heightfield (cBmp) into crisp tangent-space Normal Map via Sobel
      const srcData = bCtx.getImageData(0, 0, size, size).data;
      const nrmImg = nCtx.createImageData(size, size);
      const dst = nrmImg.data;
      const strength = this.isMobile ? 4.2 : 4.8;
      const hAt = (x: number, y: number): number => {
        const wx = ((x % size) + size) % size;
        const wy = ((y % size) + size) % size;
        return srcData[(wy * size + wx) * 4] / 255;
      };
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const tl = hAt(x - 1, y - 1);
          const t = hAt(x, y - 1);
          const tr = hAt(x + 1, y - 1);
          const l = hAt(x - 1, y);
          const r = hAt(x + 1, y);
          const bl = hAt(x - 1, y + 1);
          const b = hAt(x, y + 1);
          const br = hAt(x + 1, y + 1);
          const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
          const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
          const nx = -dX;
          const ny = -dY;
          const nz = 1.0;
          const invLen = 1.0 / Math.hypot(nx, ny, nz);
          const idx = (y * size + x) * 4;
          dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
          dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
          dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
          dst[idx + 3] = 255;
        }
      }
      nCtx.putImageData(nrmImg, 0, 0);
    }

    return {
      map: this.configureTex(cCol, true, repeat, repeat),
      normalMap: this.configureTex(cNrm, false, repeat, repeat),
      roughnessMap: this.configureTex(cRgh, false, repeat, repeat),
    };
  }

  /** Seamless tiled mossy turf & heather texture pair for the rolling hills. */
  private createHillTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const size = 256;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    cCol.width = cBmp.width = size;
    cCol.height = cBmp.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    if (ctx && bCtx) {
      const rand = mulberry32(3187);
      ctx.fillStyle = '#2d4724';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#7e7e7e';
      bCtx.fillRect(0, 0, size, size);

      for (let i = 0; i < 240; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 8 + rand() * 24;
        const warm = rand() > 0.45;
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            if (x + ox < -r || x + ox > size + r || y + oy < -r || y + oy > size + r) continue;
            ctx.fillStyle = warm ? 'rgba(92, 124, 58, 0.22)' : 'rgba(26, 46, 22, 0.26)';
            ctx.beginPath();
            ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
            ctx.fill();
            const bv = warm ? 182 : 76;
            bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.32)`;
            bCtx.beginPath();
            bCtx.arc(x + ox, y + oy, r * 0.9, 0, Math.PI * 2);
            bCtx.fill();
          }
        }
      }
      // Fine mossy stipple & grass blades
      for (let i = 0; i < 2200; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 2 + rand() * 4.5;
        const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.6;
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(116,148,74,0.34)' : 'rgba(24,42,20,0.36)';
        ctx.lineWidth = 0.8 + rand() * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();

        const bv = rand() > 0.48 ? 225 : 52;
        bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.48)`;
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(x, y);
        bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        bCtx.stroke();
      }
    }
    return {
      map: this.configureTex(cCol, true, 4, 2),
      bumpMap: this.configureTex(cBmp, false, 4, 2),
    };
  }

  /** High-detail weathered granite rock texture pair with fissures, mineral flecks & moss patches. */
  private createRockTextures(): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const size = 256;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    const cRgh = document.createElement('canvas');
    cCol.width = cBmp.width = cRgh.width = size;
    cCol.height = cBmp.height = cRgh.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    const rCtx = cRgh.getContext('2d');
    if (ctx && bCtx && rCtx) {
      const rand = mulberry32(6547);
      ctx.fillStyle = '#8b887e';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#dcdcdc';
      rCtx.fillRect(0, 0, size, size);

      // Broad mineral strata & weathered tone variation
      for (let i = 0; i < 240; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 8 + rand() * 32;
        const v = 96 + Math.floor(rand() * 76);
        const warm = rand() > 0.5 ? 6 : -4;
        ctx.fillStyle = `rgba(${v + warm}, ${v}, ${v - warm}, 0.24)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();

        const bv = Math.floor(70 + rand() * 145);
        bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
        bCtx.beginPath();
        bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
        bCtx.fill();
      }

      // Jagged granite fracture cracks & crevices
      for (let c = 0; c < 34; c++) {
        let x = rand() * size;
        let y = rand() * size;
        let ang = rand() * Math.PI * 2;
        const steps = 6 + Math.floor(rand() * 8);
        ctx.strokeStyle = `rgba(38, 36, 32, ${0.38 + rand() * 0.35})`;
        ctx.lineWidth = 0.8 + rand() * 1.9;
        bCtx.strokeStyle = 'rgba(18, 18, 18, 0.88)';
        bCtx.lineWidth = ctx.lineWidth + 0.8;
        ctx.beginPath();
        bCtx.beginPath();
        ctx.moveTo(x, y);
        bCtx.moveTo(x, y);
        for (let s = 0; s < steps; s++) {
          ang += (rand() - 0.5) * 1.15;
          x += Math.cos(ang) * (8 + rand() * 14);
          y += Math.sin(ang) * (8 + rand() * 14);
          ctx.lineTo(x, y);
          bCtx.lineTo(x, y);
        }
        ctx.stroke();
        bCtx.stroke();
      }

      // Velvety olive moss & pale lichen clinging to stone pores
      for (let m = 0; m < 64; m++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 4 + rand() * 14;
        const isLichen = rand() > 0.65;
        ctx.fillStyle = isLichen ? 'rgba(168, 178, 146, 0.28)' : 'rgba(72, 102, 48, 0.34)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        bCtx.fillStyle = 'rgba(196, 196, 196, 0.36)';
        bCtx.beginPath();
        bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
        bCtx.fill();
        rCtx.fillStyle = 'rgba(250, 250, 250, 0.55)';
        rCtx.beginPath();
        rCtx.arc(x, y, r, 0, Math.PI * 2);
        rCtx.fill();
      }

      // Crisp quartz/mica grit & pitted stone grain
      for (let i = 0; i < 3600; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const p = rand();
        const sz = 0.8 + rand() * 1.7;
        if (p > 0.72) {
          ctx.fillStyle = 'rgba(218, 214, 202, 0.34)';
          bCtx.fillStyle = 'rgba(244, 244, 244, 0.55)';
          rCtx.fillStyle = 'rgba(128, 128, 128, 0.4)';
          rCtx.fillRect(x, y, sz, sz);
        } else if (p < 0.28) {
          ctx.fillStyle = 'rgba(42, 40, 38, 0.36)';
          bCtx.fillStyle = 'rgba(28, 28, 28, 0.58)';
        } else {
          ctx.fillStyle = 'rgba(116, 112, 102, 0.25)';
          bCtx.fillStyle = 'rgba(138, 138, 138, 0.3)';
        }
        ctx.fillRect(x, y, sz, sz);
        bCtx.fillRect(x, y, sz, sz);
      }
    }
    return {
      map: this.configureTex(cCol, true, 1, 1),
      bumpMap: this.configureTex(cBmp, false, 1, 1),
      roughnessMap: this.configureTex(cRgh, false, 1, 1),
    };
  }

  /** Deeply furrowed storybook oak/pine bark with knot ridges, crevices & pale lichen flecks. */
  private createBarkTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const size = 256;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    cCol.width = cBmp.width = size;
    cCol.height = cBmp.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    if (ctx && bCtx) {
      const rand = mulberry32(9901);
      ctx.fillStyle = '#5c412d';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, size, size);

      // Wavy vertical bark plates & deep dark fissures
      for (let i = 0; i < 120; i++) {
        const bx = rand() * size;
        const w = 2 + rand() * 7;
        const isRidge = rand() > 0.44;
        ctx.strokeStyle = isRidge
          ? `rgba(${104 + Math.floor(rand() * 28)}, ${74 + Math.floor(rand() * 18)}, ${48 + Math.floor(rand() * 12)}, 0.72)`
          : `rgba(${42 + Math.floor(rand() * 18)}, ${26 + Math.floor(rand() * 12)}, ${16 + Math.floor(rand() * 8)}, 0.8)`;
        ctx.lineWidth = w;
        const bVal = isRidge ? 195 + Math.floor(rand() * 55) : 22 + Math.floor(rand() * 34);
        bCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},0.8)`;
        bCtx.lineWidth = w;
        const freq = 0.03 + rand() * 0.04;
        const amp = 2 + rand() * 4.5;
        const ph = rand() * Math.PI * 2;
        ctx.beginPath();
        bCtx.beginPath();
        for (let y = 0; y <= size; y += 16) {
          const x = bx + Math.sin(y * freq + ph) * amp;
          if (y === 0) {
            ctx.moveTo(x, y);
            bCtx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
            bCtx.lineTo(x, y);
          }
        }
        ctx.stroke();
        bCtx.stroke();
      }
      // Subtle mossy/lichen streaks on bark
      for (let i = 0; i < 36; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 3 + rand() * 9;
        ctx.fillStyle = rand() > 0.4 ? 'rgba(84, 108, 56, 0.32)' : 'rgba(154, 162, 134, 0.22)';
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.7, r * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return {
      map: this.configureTex(cCol, true, 2, 3),
      bumpMap: this.configureTex(cBmp, false, 2, 3),
    };
  }

  /** Dappled layered leaf/needle canopy texture pair so trees read lush & tactile instead of smooth cones/balls. */
  private createFoliageTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const size = 256;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    cCol.width = cBmp.width = size;
    cCol.height = cBmp.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    if (ctx && bCtx) {
      const rand = mulberry32(5521);
      ctx.fillStyle = '#c8c8c0';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#707070';
      bCtx.fillRect(0, 0, size, size);

      for (let i = 0; i < 950; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rx = 3 + rand() * 7;
        const ry = 2 + rand() * 5;
        const ang = rand() * Math.PI;
        const bright = rand();
        const shade = bright > 0.65 ? 235 : bright > 0.28 ? 186 : 114;
        ctx.fillStyle = `rgba(${shade - 6}, ${shade}, ${shade - 12}, 0.68)`;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const bv = bright > 0.5 ? 232 : 46;
        bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.62)`;
        bCtx.save();
        bCtx.translate(x, y);
        bCtx.rotate(ang);
        bCtx.beginPath();
        bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.restore();
      }
    }
    return {
      map: this.configureTex(cCol, true, 2, 2),
      bumpMap: this.configureTex(cBmp, false, 2, 2),
    };
  }

  /**
   * Four distinct tileable botanical foliage textures (color + bump):
   *  - 'pine' : feathery radiating conifer needle whorls & twiglets
   *  - 'oak'  : scalloped lobed oak leaves with central midribs & deep pockets
   *  - 'birch': crisp pointed-oval birch/beech leaves with lighter spring-tone edges
   *  - 'bush' : dense tiny rounded hazel/bramble leaves with deep micro-shadows
   * Albedo stays near neutral bright grayscale so material/instance colors control exact hues cleanly.
   */
  private createLeafVariantTextures(kind: 'pine' | 'oak' | 'birch' | 'bush'): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
  } {
    const size = this.isMobile ? 256 : 512;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    cCol.width = cBmp.width = size;
    cCol.height = cBmp.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    const unit = size / 256;

    if (ctx && bCtx) {
      const seedMap = { pine: 7103, oak: 7211, birch: 7331, bush: 7457 };
      const rand = mulberry32(seedMap[kind]);

      // Deep shaded interior under-layer + soft mottled depth pockets so masses never look flat
      ctx.fillStyle = kind === 'pine' ? '#363d34' : kind === 'oak' ? '#3b3e33' : kind === 'birch' ? '#464b3c' : '#353a30';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#222222';
      bCtx.fillRect(0, 0, size, size);

      for (let p = 0; p < 26; p++) {
        const px = rand() * size;
        const py = rand() * size;
        const pr = (18 + rand() * 32) * unit;
        const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
        g.addColorStop(0, 'rgba(18, 22, 14, 0.58)');
        g.addColorStop(1, 'rgba(18, 22, 14, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle slender dark-bark inner twigs glimpsed between leaf clusters
      const twigCount = kind === 'pine' ? 14 : 18;
      ctx.lineCap = 'round';
      for (let tw = 0; tw < twigCount; tw++) {
        const x0 = rand() * size;
        const y0 = rand() * size;
        const a = rand() * Math.PI * 2;
        const tl = (28 + rand() * 44) * unit;
        const x1 = x0 + Math.cos(a) * tl;
        const y1 = y0 + Math.sin(a) * tl;
        ctx.strokeStyle = rand() > 0.45 ? 'rgba(62, 46, 30, 0.72)' : 'rgba(84, 62, 40, 0.62)';
        ctx.lineWidth = (1.6 + rand() * 1.9) * unit;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(
          (x0 + x1) * 0.5 + (rand() - 0.5) * 14 * unit,
          (y0 + y1) * 0.5 + (rand() - 0.5) * 14 * unit,
          x1,
          y1
        );
        ctx.stroke();
        // Tiny forked twiglet
        const fa = a + (rand() > 0.5 ? 1 : -1) * (0.45 + rand() * 0.45);
        const fl = tl * (0.35 + rand() * 0.25);
        const mx = (x0 + x1) * 0.5;
        const my = (y0 + y1) * 0.5;
        ctx.lineWidth = (0.9 + rand() * 0.9) * unit;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(fa) * fl, my + Math.sin(fa) * fl);
        ctx.stroke();
      }

      const drawWrapped = (fn: (ox: number, oy: number) => void, x: number, y: number, pad: number) => {
        const xs = [x];
        const ys = [y];
        if (x < pad) xs.push(x + size);
        if (x > size - pad) xs.push(x - size);
        if (y < pad) ys.push(y + size);
        if (y > size - pad) ys.push(y - size);
        for (const ox of xs) {
          for (const oy of ys) fn(ox, oy);
        }
      };

      if (kind === 'pine') {
        // Layered radiating spruce/pine needle fans with warm twig cores & cool/olive hue variation
        const fanCount = this.isMobile ? 250 : 420;
        for (let i = 0; i < fanCount; i++) {
          const cx = rand() * size;
          const cy = rand() * size;
          const baseAng = rand() * Math.PI * 2;
          const len = (9 + rand() * 14) * unit;
          const layer = i / fanCount;
          const shade = Math.round(78 + layer * 160 + (rand() - 0.5) * 34);
          const warm = rand() > 0.58 ? 14 : -10;
          const blueShift = rand() > 0.65 ? 10 : -4;
          const col = `rgb(${Math.min(255, Math.max(34, shade - 10 + warm))},${Math.min(255, Math.max(40, shade + 6))},${Math.min(255, Math.max(32, shade - 16 + blueShift))})`;
          const bv = Math.round(46 + layer * 204);
          drawWrapped(
            (ox, oy) => {
              ctx.strokeStyle = 'rgba(66, 50, 34, 0.72)';
              ctx.lineWidth = 1.65 * unit;
              ctx.beginPath();
              ctx.moveTo(ox, oy);
              ctx.lineTo(ox + Math.cos(baseAng) * len * 0.72, oy + Math.sin(baseAng) * len * 0.72);
              ctx.stroke();

              ctx.strokeStyle = col;
              bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
              ctx.lineWidth = 1.45 * unit;
              bCtx.lineWidth = 1.7 * unit;
              for (let n = -4; n <= 4; n++) {
                const na = baseAng + n * 0.21 + (rand() - 0.5) * 0.08;
                const nl = len * (0.64 + (1 - Math.abs(n) / 5) * 0.45);
                ctx.beginPath();
                ctx.moveTo(ox, oy);
                ctx.lineTo(ox + Math.cos(na) * nl, oy + Math.sin(na) * nl);
                ctx.stroke();

                bCtx.beginPath();
                bCtx.moveTo(ox, oy);
                bCtx.lineTo(ox + Math.cos(na) * nl, oy + Math.sin(na) * nl);
                bCtx.stroke();
              }
            },
            cx,
            cy,
            len + 4 * unit
          );
        }
      } else if (kind === 'oak') {
        // Distinct scalloped lobed oak leaves with real lobed bump maps, lateral veins & varied hues
        const count = this.isMobile ? 250 : 440;
        for (let i = 0; i < count; i++) {
          const cx = rand() * size;
          const cy = rand() * size;
          const ang = rand() * Math.PI * 2;
          const sc = (6.8 + rand() * 8.4) * unit;
          const layer = i / count;
          const shade = Math.round(78 + layer * 168 + (rand() - 0.5) * 34);
          const huePick = rand();
          const rOff = huePick < 0.16 ? 26 : huePick < 0.45 ? 12 : -6;
          const gOff = huePick < 0.16 ? 8 : huePick < 0.45 ? 10 : 6;
          const bOff = huePick < 0.16 ? -28 : huePick > 0.78 ? 8 : -20;
          const col = `rgb(${Math.min(255, Math.max(36, shade + rOff))},${Math.min(255, Math.max(40, shade + gOff))},${Math.min(255, Math.max(28, shade + bOff))})`;
          const veinCol = `rgba(${Math.max(20, shade - 62)},${Math.max(22, shade - 54)},${Math.max(16, shade - 68)},0.68)`;
          const edgeCol = `rgba(${Math.max(18, shade - 78)},${Math.max(20, shade - 68)},${Math.max(14, shade - 82)},0.42)`;
          const bv = Math.round(48 + layer * 204);
          const traceOakLobe = (target: CanvasRenderingContext2D) => {
            target.beginPath();
            target.moveTo(-sc, 0);
            target.bezierCurveTo(-sc * 0.65, -sc * 0.52, -sc * 0.3, -sc * 0.16, -sc * 0.1, -sc * 0.6);
            target.bezierCurveTo(sc * 0.18, -sc * 0.85, sc * 0.36, -sc * 0.25, sc * 0.58, -sc * 0.56);
            target.bezierCurveTo(sc * 0.85, -sc * 0.45, sc * 1.15, -sc * 0.18, sc * 1.18, 0);
            target.bezierCurveTo(sc * 1.15, sc * 0.18, sc * 0.85, sc * 0.45, sc * 0.58, sc * 0.56);
            target.bezierCurveTo(sc * 0.36, sc * 0.25, sc * 0.18, sc * 0.85, -sc * 0.1, sc * 0.6);
            target.bezierCurveTo(-sc * 0.3, sc * 0.16, -sc * 0.65, sc * 0.52, -sc, 0);
            target.closePath();
          };
          drawWrapped(
            (ox, oy) => {
              ctx.save();
              ctx.translate(ox, oy);
              ctx.rotate(ang);
              ctx.fillStyle = col;
              traceOakLobe(ctx);
              ctx.fill();
              ctx.strokeStyle = edgeCol;
              ctx.lineWidth = 0.7 * unit;
              ctx.stroke();
              // Central midrib + 3 lateral vein pairs
              ctx.strokeStyle = veinCol;
              ctx.lineWidth = 0.85 * unit;
              ctx.beginPath();
              ctx.moveTo(-sc * 0.96, 0);
              ctx.lineTo(sc * 0.96, 0);
              for (const vx of [-0.36, 0.08, 0.5]) {
                ctx.moveTo(sc * vx, 0);
                ctx.lineTo(sc * (vx + 0.26), -sc * 0.36);
                ctx.moveTo(sc * vx, 0);
                ctx.lineTo(sc * (vx + 0.26), sc * 0.36);
              }
              ctx.stroke();
              ctx.restore();

              bCtx.save();
              bCtx.translate(ox, oy);
              bCtx.rotate(ang);
              bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
              traceOakLobe(bCtx);
              bCtx.fill();
              bCtx.restore();
            },
            cx,
            cy,
            sc * 1.3
          );
        }
      } else if (kind === 'birch') {
        // Pointed ovate birch/beech leaves with crisp lateral veins, serrated feel & bright sunlit tips
        const count = this.isMobile ? 310 : 540;
        for (let i = 0; i < count; i++) {
          const cx = rand() * size;
          const cy = rand() * size;
          const ang = rand() * Math.PI * 2;
          const len = (6.8 + rand() * 8.2) * unit;
          const wid = len * (0.46 + rand() * 0.2);
          const layer = i / count;
          const shade = Math.round(92 + layer * 158 + (rand() - 0.5) * 32);
          const gold = rand() < 0.24 ? 24 : rand() > 0.72 ? -8 : 8;
          const col = `rgb(${Math.min(255, Math.max(46, shade + gold))},${Math.min(255, Math.max(48, shade + 12))},${Math.max(36, shade - 16)})`;
          const bv = Math.round(52 + layer * 198);
          drawWrapped(
            (ox, oy) => {
              ctx.save();
              ctx.translate(ox, oy);
              ctx.rotate(ang);
              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.moveTo(-len * 0.85, 0);
              ctx.quadraticCurveTo(-len * 0.1, -wid * 1.15, len * 0.95, 0);
              ctx.quadraticCurveTo(-len * 0.1, wid * 1.15, -len * 0.85, 0);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = `rgba(${Math.max(30, shade - 58)},${Math.max(32, shade - 50)},${Math.max(22, shade - 66)},0.6)`;
              ctx.lineWidth = 0.75 * unit;
              ctx.beginPath();
              ctx.moveTo(-len * 0.78, 0);
              ctx.lineTo(len * 0.74, 0);
              for (const vx of [-0.28, 0.14]) {
                ctx.moveTo(len * vx, 0);
                ctx.lineTo(len * (vx + 0.25), -wid * 0.52);
                ctx.moveTo(len * vx, 0);
                ctx.lineTo(len * (vx + 0.25), wid * 0.52);
              }
              ctx.stroke();
              ctx.restore();

              bCtx.save();
              bCtx.translate(ox, oy);
              bCtx.rotate(ang);
              bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
              bCtx.beginPath();
              bCtx.moveTo(-len * 0.85, 0);
              bCtx.quadraticCurveTo(-len * 0.1, -wid, len * 0.95, 0);
              bCtx.quadraticCurveTo(-len * 0.1, wid, -len * 0.85, 0);
              bCtx.closePath();
              bCtx.fill();
              bCtx.restore();
            },
            cx,
            cy,
            len + 3 * unit
          );
        }
      } else {
        // Tight clusters of tiny rounded hazel/bramble leaves with deep shadow cavities & warm/cool variation
        const count = this.isMobile ? 460 : 780;
        for (let i = 0; i < count; i++) {
          const cx = rand() * size;
          const cy = rand() * size;
          const ang = rand() * Math.PI * 2;
          const rx = (3.0 + rand() * 5.0) * unit;
          const ry = (2.4 + rand() * 3.6) * unit;
          const layer = i / count;
          const shade = Math.round(74 + layer * 174 + (rand() - 0.5) * 38);
          const warm = rand() < 0.2 ? 16 : rand() > 0.75 ? -10 : 0;
          const col = `rgb(${Math.min(255, Math.max(32, shade + warm))},${Math.min(255, Math.max(38, shade + 8))},${Math.max(26, shade - 20)})`;
          const bv = Math.round(44 + layer * 206);
          drawWrapped(
            (ox, oy) => {
              ctx.save();
              ctx.translate(ox, oy);
              ctx.rotate(ang);
              ctx.fillStyle = col;
              ctx.beginPath();
              ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = `rgba(${Math.max(18, shade - 66)},${Math.max(22, shade - 56)},${Math.max(16, shade - 72)},0.58)`;
              ctx.lineWidth = 0.7 * unit;
              ctx.stroke();
              ctx.restore();

              bCtx.save();
              bCtx.translate(ox, oy);
              bCtx.rotate(ang);
              bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
              bCtx.beginPath();
              bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
              bCtx.fill();
              bCtx.restore();
            },
            cx,
            cy,
            rx + 3 * unit
          );
        }
      }
    }
    const rep = kind === 'bush' ? 2.4 : 2.8;
    return {
      map: this.configureTex(cCol, true, rep, rep),
      bumpMap: this.configureTex(cBmp, false, rep, rep),
    };
  }

  /**
   * Alpha-cutout branchlet spray texture (twig + painted leaves/needles) used on curved edge cards
   * around tree crowns, pine boughs, and shrubs to break up solid geometry silhouettes organically.
   */
  private createLeafSprayTexture(kind: 'pine' | 'oak' | 'birch' | 'bush'): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      const rand = mulberry32(kind === 'pine' ? 8803 : kind === 'oak' ? 8819 : kind === 'birch' ? 8837 : 8861);

      // Visible slender woody stem rising from bottom center and forking into primary & fine tertiary twiglets
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#533822';
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.99);
      ctx.quadraticCurveTo(size * 0.47, size * 0.62, size * 0.52, size * 0.18);
      ctx.stroke();
      // Subtle bark highlight down the sunlit side of the stem
      ctx.strokeStyle = 'rgba(138, 102, 68, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(size * 0.51, size * 0.96);
      ctx.quadraticCurveTo(size * 0.485, size * 0.62, size * 0.53, size * 0.22);
      ctx.stroke();

      const sideTwigs: Array<[number, number, number, number]> = [
        [size * 0.49, size * 0.74, size * 0.2, size * 0.48],
        [size * 0.51, size * 0.68, size * 0.82, size * 0.44],
        [size * 0.5, size * 0.48, size * 0.25, size * 0.22],
        [size * 0.52, size * 0.44, size * 0.78, size * 0.2],
        // Fine tertiary branchlets visible through airy leaf gaps
        [size * 0.34, size * 0.6, size * 0.14, size * 0.64],
        [size * 0.66, size * 0.56, size * 0.88, size * 0.62],
        [size * 0.38, size * 0.34, size * 0.16, size * 0.36],
        [size * 0.65, size * 0.32, size * 0.87, size * 0.34],
      ];
      sideTwigs.forEach(([x0, y0, x1, y1], ti) => {
        ctx.strokeStyle = ti < 4 ? '#5a3f26' : '#4a331e';
        ctx.lineWidth = ti < 4 ? 4.4 : 2.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      });

      if (kind === 'pine') {
        // Feathery conifer needles radiating along main stem and all side twiglets
        const drawNeedleFan = (bx: number, by: number, tx: number, ty: number, count: number, len: number) => {
          const ang = Math.atan2(ty - by, tx - bx);
          for (let i = 0; i < count; i++) {
            const u = i / Math.max(1, count - 1);
            const px = THREE.MathUtils.lerp(bx, tx, u);
            const py = THREE.MathUtils.lerp(by, ty, u);
            for (const s of [-1, 1]) {
              const na = ang + s * (0.48 + rand() * 0.42);
              const nl = len * (0.68 + rand() * 0.46) * (1 - u * 0.32);
              const shade = Math.round(154 + u * 86 + (rand() - 0.5) * 34);
              const warm = rand() > 0.6 ? 12 : -8;
              ctx.strokeStyle = `rgb(${Math.min(255, Math.max(70, shade - 10 + warm))},${Math.min(255, shade + 6)},${Math.max(66, shade - 22)})`;
              ctx.lineWidth = 4.2;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl);
              ctx.stroke();
            }
          }
        };
        drawNeedleFan(size * 0.5, size * 0.88, size * 0.52, size * 0.08, 22, 46);
        sideTwigs.forEach(([x0, y0, x1, y1], ti) => {
          drawNeedleFan(x0, y0, x1, y1, ti < 4 ? 12 : 7, ti < 4 ? 32 : 22);
        });
      } else {
        // Airy leaf clusters leaving woody twiglets & sky gaps clearly visible
        const anchors: Array<[number, number, number]> = [
          [size * 0.52, size * 0.19, 32],
          [size * 0.2, size * 0.48, 28],
          [size * 0.82, size * 0.44, 28],
          [size * 0.25, size * 0.22, 26],
          [size * 0.78, size * 0.2, 26],
          [size * 0.15, size * 0.64, 18],
          [size * 0.88, size * 0.62, 18],
          [size * 0.16, size * 0.36, 18],
          [size * 0.87, size * 0.34, 18],
        ];
        const leavesPerAnchor = kind === 'oak' ? 4 : kind === 'birch' ? 5 : 7;
        for (const [ax, ay, spread] of anchors) {
          for (let i = 0; i < leavesPerAnchor; i++) {
            const ang = (i / leavesPerAnchor) * Math.PI * 2 + (rand() - 0.5) * 0.72;
            const d = (0.25 + rand() * 0.68) * spread;
            const lx = ax + Math.cos(ang) * d;
            const ly = ay + Math.sin(ang) * d;
            const shade = Math.round(148 + (1 - ly / size) * 90 + (rand() - 0.5) * 38);
            const warm = rand() < 0.22 ? 20 : rand() > 0.75 ? -10 : 4;
            const col = `rgb(${Math.min(255, Math.max(76, shade + warm))},${Math.min(255, shade + 8)},${Math.max(66, shade - 22)})`;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(ang);
            ctx.fillStyle = col;
            if (kind === 'oak') {
              const sc = 18 + rand() * 11;
              ctx.beginPath();
              ctx.moveTo(-sc * 0.6, 0);
              ctx.bezierCurveTo(-sc * 0.3, -sc * 0.5, -sc * 0.1, -sc * 0.18, sc * 0.05, -sc * 0.58);
              ctx.bezierCurveTo(sc * 0.3, -sc * 0.72, sc * 0.45, -sc * 0.24, sc * 0.68, -sc * 0.5);
              ctx.bezierCurveTo(sc * 0.92, -sc * 0.32, sc * 1.12, -sc * 0.12, sc * 1.14, 0);
              ctx.bezierCurveTo(sc * 1.12, sc * 0.12, sc * 0.92, sc * 0.32, sc * 0.68, sc * 0.5);
              ctx.bezierCurveTo(sc * 0.45, sc * 0.24, sc * 0.3, sc * 0.72, sc * 0.05, sc * 0.58);
              ctx.bezierCurveTo(-sc * 0.1, sc * 0.18, -sc * 0.3, sc * 0.5, -sc * 0.6, 0);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = `rgba(${Math.max(24, shade - 82)},${Math.max(28, shade - 72)},${Math.max(18, shade - 88)},0.65)`;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(-sc * 0.55, 0);
              ctx.lineTo(sc * 0.9, 0);
              ctx.stroke();
            } else if (kind === 'birch') {
              const len = 18 + rand() * 11;
              const wid = len * 0.54;
              ctx.beginPath();
              ctx.moveTo(-len * 0.6, 0);
              ctx.quadraticCurveTo(0, -wid, len, 0);
              ctx.quadraticCurveTo(0, wid, -len * 0.6, 0);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = `rgba(${Math.max(26, shade - 78)},${Math.max(30, shade - 68)},${Math.max(20, shade - 82)},0.58)`;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(-len * 0.5, 0);
              ctx.lineTo(len * 0.78, 0);
              ctx.stroke();
            } else {
              const rx = 12 + rand() * 8;
              const ry = 9 + rand() * 6;
              ctx.beginPath();
              ctx.ellipse(rx * 0.35, 0, rx, ry, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }
    }
    return this.configureTex(canvas, true, 1, 1);
  }

  /** Lightweight local merger for static BufferGeometries with position/normal/uv attributes. */
  private mergeSimpleGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
    let totalVerts = 0;
    const expanded = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of expanded) totalVerts += (g.attributes.position as THREE.BufferAttribute).count;

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    let offset = 0;

    for (const g of expanded) {
      const pAttr = g.attributes.position as THREE.BufferAttribute;
      if (!g.attributes.normal) g.computeVertexNormals();
      const nAttr = g.attributes.normal as THREE.BufferAttribute;
      const uvAttr = g.attributes.uv as THREE.BufferAttribute | undefined;
      for (let i = 0; i < pAttr.count; i++) {
        const dst3 = (offset + i) * 3;
        positions[dst3] = pAttr.getX(i);
        positions[dst3 + 1] = pAttr.getY(i);
        positions[dst3 + 2] = pAttr.getZ(i);
        normals[dst3] = nAttr.getX(i);
        normals[dst3 + 1] = nAttr.getY(i);
        normals[dst3 + 2] = nAttr.getZ(i);
        const dst2 = (offset + i) * 2;
        if (uvAttr) {
          uvs[dst2] = uvAttr.getX(i);
          uvs[dst2 + 1] = uvAttr.getY(i);
        }
      }
      offset += pAttr.count;
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    // Dispose temporary expanded copies (originals are either transient or tracked separately)
    for (let i = 0; i < expanded.length; i++) {
      if (expanded[i] !== geos[i]) expanded[i].dispose();
    }
    return this.trackGeo(merged);
  }

  /**
   * Sculpted multi-whorl drooping conifer tier with deep scalloped bough notches
   * and baked neutral grayscale AO (darker inner pockets, brighter sunlit outer bough tips).
   */
  private createPineTierGeometry(radius: number, height: number, lobes: number, seed: number): THREE.BufferGeometry {
    const radialSegs = this.isMobile ? 20 : 28;
    const heightSegs = 6;
    const geo = new THREE.ConeGeometry(radius, height, radialSegs, heightSegs, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    const halfH = height * 0.5;

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const u = THREE.MathUtils.clamp((halfH - v.y) / height, 0, 1); // 0 = apex, 1 = bottom skirt
      const rHoriz = Math.hypot(v.x, v.z);
      const ang = Math.atan2(v.z, v.x);
      let ao = 0.72 + (1 - u) * 0.24;

      if (rHoriz > 0.01) {
        // Scalloped drooping bough lobes around the circumference
        const primaryWave = Math.sin(ang * lobes + seed);
        const secondaryWave = Math.cos(ang * (lobes * 2 - 1) - seed * 1.4) * 0.34;
        const lobe = (primaryWave + secondaryWave) * 0.5;
        const boughFlare = Math.pow(u, 0.85);
        const radialMul = 1.0 + boughFlare * (0.26 * lobe + 0.09);
        const sag = boughFlare * (-0.18 * (0.5 + 0.5 * lobe) + Math.sin(ang * lobes * 2 + seed) * 0.04) * height;
        // Slight concave swoop down the skirt so boughs flare gracefully outward
        const flareCurve = 1.0 + Math.sin(u * Math.PI) * 0.12;
        v.x *= radialMul * flareCurve;
        v.z *= radialMul * flareCurve;
        v.y += sag;
        // Bake soft crevice darkening between boughs & underneath skirt
        ao = THREE.MathUtils.clamp(0.62 + (lobe * 0.18 + 0.22) * (1 - u * 0.32), 0.54, 1.0);
      } else if (v.y < 0) {
        // Bottom cap center sits deeply shaded underneath
        ao = 0.48;
      }

      pos.setXYZ(i, v.x, v.y, v.z);
      colors[i * 3] = ao;
      colors[i * 3 + 1] = ao;
      colors[i * 3 + 2] = ao;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  /**
   * Sculpted multi-lobed billowing foliage crown (oak / birch / bush) replacing plain spheres/boulders.
   * Deep concave crevices create natural sunlit sub-clusters and shaded pockets via vertex AO.
   */
  private createOrganicCrownGeometry(
    seed: number,
    detail = 2,
    flattenBottom = true
  ): THREE.BufferGeometry {
    const geo = new THREE.IcosahedronGeometry(1, detail);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const nx = v.x;
      const ny = v.y;
      const nz = v.z;

      // Sharper asymmetric leaf-tuft ridges & deeper shaded hollows so masses read organic, not blobby
      const n1 = Math.abs(Math.sin(nx * 2.9 + seed) * Math.cos(nz * 2.8 - seed * 0.85));
      const n2 = Math.sin(nx * 5.6 - ny * 4.7 + seed * 1.35) * Math.cos(nz * 5.3 + ny * 4.1);
      const n3 = Math.cos((nx - nz * 0.8) * 8.4 - seed * 2.1) * 0.085;
      const n4 = Math.sin(ny * 6.8 + nx * 3.1 + seed * 0.4) * 0.055;
      const puff = 0.72 + Math.pow(n1, 0.85) * 0.36 + n2 * 0.14 + n3 + n4;

      v.multiplyScalar(puff);
      if (flattenBottom && v.y < -0.25) {
        v.y = -0.25 + (v.y + 0.25) * 0.42;
      }

      const upShade = THREE.MathUtils.clamp((ny + 0.85) / 1.85, 0, 1);
      const crevice = THREE.MathUtils.clamp(0.36 + (puff - 0.62) * 1.18, 0.36, 1.0);
      const ao = THREE.MathUtils.clamp(0.38 + upShade * 0.32 + (crevice - 0.36) * 0.56, 0.36, 1.0);

      pos.setXYZ(i, v.x, v.y, v.z);
      colors[i * 3] = ao;
      colors[i * 3 + 1] = ao;
      colors[i * 3 + 2] = ao;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  /** Crossed slightly-arched alpha-cutout leaf spray card cluster (2 curved planes, bottom-anchored). */
  private createLeafSprayCardGeometry(width = 0.85, height = 0.9): THREE.BufferGeometry {
    const planes: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 2; k++) {
      const p = new THREE.PlaneGeometry(width, height, 2, 2);
      const pos = p.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const bend = -((px / (width * 0.5)) ** 2) * 0.08 - ((py + height * 0.5) / height) * 0.09;
        pos.setZ(i, bend);
      }
      p.translate(0, height * 0.42, 0);
      if (k === 1) p.rotateY(Math.PI * 0.5);
      p.computeVertexNormals();
      planes.push(p);
    }
    const merged = this.mergeSimpleGeos(planes);
    planes.forEach((p) => p.dispose());
    return merged;
  }

  /** Merged woody inner-branch scaffold for instanced pines, deciduous trees, or bushes (1 draw call!). */
  private createBranchClusterGeometry(
    specs: Array<{ pts: Array<[number, number, number]>; r0: number; r1: number }>
  ): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    for (const sp of specs) {
      const g = this.createTaperedBranchGeometry(
        sp.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        sp.r0,
        sp.r1,
        6,
        5
      );
      parts.push(g);
    }
    const merged = this.mergeSimpleGeos(parts);
    // Remove individual temp parts from tracked list since merge copied them into merged
    for (const g of parts) {
      const idx = this.geometries.indexOf(g);
      if (idx >= 0) this.geometries.splice(idx, 1);
      g.dispose();
    }
    return merged;
  }

  /** Overlapping diamond woody scale texture pair for hanging & fallen pine cones. */
  private createPineConeTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const size = 128;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    cCol.width = cBmp.width = size;
    cCol.height = cBmp.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');

    if (ctx && bCtx) {
      // Deep inner shadow between woody cone scales
      ctx.fillStyle = '#3b2415';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#262626';
      bCtx.fillRect(0, 0, size, size);

      const rows = 9;
      const cols = 7;
      const rowH = size / rows;
      const colW = size / cols;
      for (let r = -1; r <= rows; r++) {
        const stagger = (r & 1) * (colW * 0.5);
        for (let c = -1; c <= cols + 1; c++) {
          const cx = c * colW + stagger;
          const cy = r * rowH;
          const rx = colW * 0.54;
          const ry = rowH * 0.72;

          // Warm russet-brown bract scale fading lighter at its rounded tip
          const grad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
          grad.addColorStop(0, '#54331d');
          grad.addColorStop(0.65, '#8f5b33');
          grad.addColorStop(1, '#c48f5a');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, cy - ry * 0.9);
          ctx.quadraticCurveTo(cx + rx, cy - ry * 0.1, cx + rx * 0.78, cy + ry * 0.6);
          ctx.quadraticCurveTo(cx, cy + ry, cx - rx * 0.78, cy + ry * 0.6);
          ctx.quadraticCurveTo(cx - rx, cy - ry * 0.1, cx, cy - ry * 0.9);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(38, 22, 12, 0.72)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          const bGrad = bCtx.createLinearGradient(cx, cy - ry, cx, cy + ry);
          bGrad.addColorStop(0, '#444444');
          bGrad.addColorStop(0.7, '#bdbdbd');
          bGrad.addColorStop(1, '#f5f5f5');
          bCtx.fillStyle = bGrad;
          bCtx.beginPath();
          bCtx.moveTo(cx, cy - ry * 0.9);
          bCtx.quadraticCurveTo(cx + rx, cy - ry * 0.1, cx + rx * 0.78, cy + ry * 0.6);
          bCtx.quadraticCurveTo(cx, cy + ry, cx - rx * 0.78, cy + ry * 0.6);
          bCtx.quadraticCurveTo(cx - rx, cy - ry * 0.1, cx, cy - ry * 0.9);
          bCtx.closePath();
          bCtx.fill();
        }
      }
    }
    return {
      map: this.configureTex(cCol, true, 1, 1),
      bumpMap: this.configureTex(cBmp, false, 1, 1),
    };
  }

  /** Sculpted teardrop pine cone geometry anchored at its top stem (y = 0) with ridged woody scale whorls. */
  private createPineConeGeometry(): THREE.BufferGeometry {
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.036, -0.025),
      new THREE.Vector2(0.068, -0.062),
      new THREE.Vector2(0.056, -0.088),
      new THREE.Vector2(0.086, -0.128),
      new THREE.Vector2(0.068, -0.156),
      new THREE.Vector2(0.082, -0.198),
      new THREE.Vector2(0.058, -0.232),
      new THREE.Vector2(0.044, -0.268),
      new THREE.Vector2(0.022, -0.295),
      new THREE.Vector2(0.002, -0.31),
    ];
    const geo = new THREE.LatheGeometry(profile, this.isMobile ? 8 : 10);
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  /**
   * 3-flower storybook blossom cluster opening mostly toward +Y:
   *  - petalGeo : merged cupped 5-petal corollas (white base tinted via material/instanceColor)
   *  - centerGeo: matching warm golden pollen domes
   */
  private createBlossomClusterGeometries(): {
    petalGeo: THREE.BufferGeometry;
    centerGeo: THREE.BufferGeometry;
  } {
    const petalParts: THREE.BufferGeometry[] = [];
    const centerParts: THREE.BufferGeometry[] = [];
    const flowerSpecs: Array<{ x: number; y: number; z: number; rx: number; rz: number; s: number; yaw: number }> = [
      { x: 0.0, y: 0.03, z: 0.0, rx: 0.12, rz: -0.08, s: 1.0, yaw: 0.2 },
      { x: 0.11, y: 0.0, z: 0.07, rx: 0.42, rz: -0.35, s: 0.84, yaw: 1.1 },
      { x: -0.095, y: 0.005, z: -0.075, rx: -0.36, rz: 0.34, s: 0.8, yaw: 2.3 },
    ];
    const dummyM = new THREE.Matrix4();
    const rotE = new THREE.Euler();
    const quat = new THREE.Quaternion();
    const posV = new THREE.Vector3();
    const scaleV = new THREE.Vector3();

    for (const f of flowerSpecs) {
      rotE.set(f.rx, f.yaw, f.rz);
      quat.setFromEuler(rotE);
      posV.set(f.x, f.y, f.z);
      scaleV.setScalar(f.s);
      dummyM.compose(posV, quat, scaleV);

      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2;
        const petal = new THREE.SphereGeometry(0.056, this.isMobile ? 5 : 6, 4);
        petal.scale(0.82, 0.28, 1.28);
        petal.rotateX(-0.24);
        petal.translate(0, 0.014, 0.068);
        petal.rotateY(ang);
        petal.applyMatrix4(dummyM);
        petalParts.push(petal);
      }

      const center = new THREE.SphereGeometry(0.034, 5, 4);
      center.scale(1.0, 0.72, 1.0);
      center.translate(0, 0.018, 0);
      center.applyMatrix4(dummyM);
      centerParts.push(center);
    }

    const petalGeo = this.mergeSimpleGeos(petalParts);
    const centerGeo = this.mergeSimpleGeos(centerParts);
    petalParts.forEach((g) => g.dispose());
    centerParts.forEach((g) => g.dispose());
    return { petalGeo, centerGeo };
  }

  /** Combed storybook thatch & shingle texture pair for the cottage roof & wishing well. */
  private createThatchTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
    const size = 256;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    cCol.width = cBmp.width = size;
    cCol.height = cBmp.height = size;
    const ctx = cCol.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    if (ctx && bCtx) {
      const rand = mulberry32(8123);
      ctx.fillStyle = '#60452b';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#787878';
      bCtx.fillRect(0, 0, size, size);

      for (let i = 0; i < 1600; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 10 + rand() * 18;
        const light = rand();
        ctx.strokeStyle = light > 0.65 ? '#84623d' : light > 0.25 ? '#593e25' : '#3d2817';
        ctx.lineWidth = 1.1 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 4, y + len);
        ctx.stroke();

        const bv = light > 0.5 ? 215 : 42;
        bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.65)`;
        bCtx.lineWidth = ctx.lineWidth;
        bCtx.beginPath();
        bCtx.moveTo(x, y);
        bCtx.lineTo(x + (rand() - 0.5) * 4, y + len);
        bCtx.stroke();
      }
      // Subtle thatched course shadows
      for (let row = 0; row < 6; row++) {
        const y = (row + 0.5) * (size / 6);
        ctx.fillStyle = 'rgba(28, 18, 10, 0.25)';
        ctx.fillRect(0, y, size, 4);
        bCtx.fillStyle = 'rgba(25, 25, 25, 0.55)';
        bCtx.fillRect(0, y, size, 5);
      }
    }
    return {
      map: this.configureTex(cCol, true, 2, 1),
      bumpMap: this.configureTex(cBmp, false, 2, 1),
    };
  }

  /** Soft hand-troweled lime plaster bump map for cottage walls. */
  private createPlasterBumpTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const rand = mulberry32(1319);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 400; i++) {
        const v = 96 + Math.floor(rand() * 80);
        ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
        ctx.beginPath();
        ctx.arc(rand() * size, rand() * size, 3 + rand() * 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return this.configureTex(canvas, false, 2, 2);
  }

  /** Organic sculpted boulder geometry with deterministic multi-frequency rocky displacement. */
  private createBoulderGeometry(seed: number): THREE.BufferGeometry {
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n1 = Math.sin(v.x * 2.6 + seed) * Math.cos(v.y * 2.4 - seed * 0.7) * Math.sin(v.z * 2.2 + seed * 1.1);
      const n2 = Math.cos(v.x * 5.2 - v.z * 4.7 + seed * 2.1) * Math.sin(v.y * 4.9 + seed * 1.3);
      const flattenTop = v.y > 0.35 ? -0.14 * (v.y - 0.35) : 0;
      const r = 1.0 + n1 * 0.22 + n2 * 0.08 + flattenTop;
      v.multiplyScalar(r);
      // Slight flat seating along bottom
      if (v.y < -0.52) v.y = -0.52 + (v.y + 0.52) * 0.25;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  /** Multi-blade curved storybook grass clump (6 fanning arched blades per instance). */
  private createGrassTuftGeometry(): THREE.BufferGeometry {
    const blades = 6;
    const segs = 3;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const rand = mulberry32(4409);

    let vertOffset = 0;
    for (let b = 0; b < blades; b++) {
      const ang = (b / blades) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const perpX = -sin;
      const perpZ = cos;
      const h = 0.28 + rand() * 0.22;
      const baseW = 0.036 + rand() * 0.014;
      const lean = 0.14 + rand() * 0.14;
      const baseRad = 0.04 + rand() * 0.045;

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const w = baseW * (1 - t * 0.94);
        const reach = baseRad + lean * t * t;
        const cx = cos * reach;
        const cz = sin * reach;
        const cy = h * t;
        const nx = cos * 0.42;
        const ny = 0.85;
        const nz = sin * 0.42;

        if (s < segs) {
          positions.push(cx - perpX * w, cy, cz - perpZ * w);
          positions.push(cx + perpX * w, cy, cz + perpZ * w);
          normals.push(nx, ny, nz, nx, ny, nz);
          uvs.push(0, t, 1, t);
        } else {
          positions.push(cx, cy, cz);
          normals.push(nx, ny, nz);
          uvs.push(0.5, 1);
        }
      }
      for (let s = 0; s < segs - 1; s++) {
        const i0 = vertOffset + s * 2;
        indices.push(i0, i0 + 1, i0 + 2);
        indices.push(i0 + 1, i0 + 3, i0 + 2);
      }
      const lastRow = vertOffset + (segs - 1) * 2;
      indices.push(lastRow, lastRow + 1, lastRow + 2);
      vertOffset += segs * 2 + 1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  /** Broad arching woodland fern rosette (7 drooping pointed fronds per instance). */
  private createFernRosetteGeometry(): THREE.BufferGeometry {
    const fronds = 7;
    const segs = 4;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const rand = mulberry32(9193);

    let vertOffset = 0;
    for (let f = 0; f < fronds; f++) {
      const ang = (f / fronds) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const perpX = -sin;
      const perpZ = cos;
      const length = 0.55 + rand() * 0.22;
      const maxH = 0.26 + rand() * 0.14;

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.11;
        const reach = length * t;
        const cy = Math.sin(t * Math.PI * 0.85) * maxH + 0.02;
        const cx = cos * reach;
        const cz = sin * reach;

        if (s < segs) {
          positions.push(cx - perpX * w, cy, cz - perpZ * w);
          positions.push(cx + perpX * w, cy, cz + perpZ * w);
          normals.push(0, 1, 0, 0, 1, 0);
          uvs.push(0, t, 1, t);
        } else {
          positions.push(cx, cy - 0.02, cz);
          normals.push(0, 1, 0);
          uvs.push(0.5, 1);
        }
      }
      for (let s = 0; s < segs - 1; s++) {
        const i0 = vertOffset + s * 2;
        indices.push(i0, i0 + 1, i0 + 2);
        indices.push(i0 + 1, i0 + 3, i0 + 2);
      }
      const lastRow = vertOffset + (segs - 1) * 2;
      indices.push(lastRow, lastRow + 1, lastRow + 2);
      vertOffset += segs * 2 + 1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  /** Tapered curved branch tube along a 3D Catmull-Rom curve for sculptural framing trees. */
  private createTaperedBranchGeometry(
    points: THREE.Vector3[],
    rStart: number,
    rEnd: number,
    tubularSegments = 16,
    radialSegments = 8
  ): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(points);
    const frames = curve.computeFrenetFrames(tubularSegments, false);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const p = new THREE.Vector3();
    const vertex = new THREE.Vector3();

    for (let i = 0; i <= tubularSegments; i++) {
      const u = i / tubularSegments;
      curve.getPointAt(u, p);
      const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.82));
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j <= radialSegments; j++) {
        const v = (j / radialSegments) * Math.PI * 2;
        const sin = Math.sin(v);
        const cos = -Math.cos(v);
        vertex.x = p.x + r * (cos * N.x + sin * B.x);
        vertex.y = p.y + r * (cos * N.y + sin * B.y);
        vertex.z = p.z + r * (cos * N.z + sin * B.z);
        positions.push(vertex.x, vertex.y, vertex.z);
        uvs.push(j / radialSegments, u * 2.5);
      }
    }
    const stride = radialSegments + 1;
    for (let i = 0; i < tubularSegments; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + j + 1;
        const d = i * stride + j + 1;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  /** Sculpted 6-petal slightly cupped 3D wildflower corolla facing upward (+Y). */
  private createFlowerCorollaGeometry(): THREE.BufferGeometry {
    const petals = 6;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vertOffset = 0;

    for (let p = 0; p < petals; p++) {
      const ang = (p / petals) * Math.PI * 2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const px = -sin;
      const pz = cos;

      // 4-ring petal ribbon radiating outward with soft upward cup and rounded tip
      const r0 = 0.025;
      const r1 = 0.075;
      const r2 = 0.13;
      const r3 = 0.165;
      const w1 = 0.044;
      const w2 = 0.036;

      positions.push(
        cos * r0, 0.008, sin * r0,
        cos * r1 - px * w1, 0.036, sin * r1 - pz * w1,
        cos * r1 + px * w1, 0.036, sin * r1 + pz * w1,
        cos * r2 - px * w2, 0.048, sin * r2 - pz * w2,
        cos * r2 + px * w2, 0.048, sin * r2 + pz * w2,
        cos * r3, 0.032, sin * r3
      );
      for (let k = 0; k < 6; k++) {
        normals.push(cos * 0.25, 0.96, sin * 0.25);
        uvs.push(k % 2, k / 5);
      }
      indices.push(
        vertOffset, vertOffset + 1, vertOffset + 2,
        vertOffset + 1, vertOffset + 3, vertOffset + 2,
        vertOffset + 2, vertOffset + 3, vertOffset + 4,
        vertOffset + 3, vertOffset + 5, vertOffset + 4
      );
      vertOffset += 6;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  private createWindowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 38);
      g.addColorStop(0, '#fff4be');
      g.addColorStop(0.65, '#ffd06b');
      g.addColorStop(1, '#d18e35');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = '#472c1a';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 60, 60);
      // Diamond lead mullions
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.lineTo(32, 64);
      ctx.moveTo(0, 32);
      ctx.lineTo(64, 32);
      ctx.moveTo(0, 0);
      ctx.lineTo(64, 64);
      ctx.moveTo(64, 0);
      ctx.lineTo(0, 64);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }

  private createSoftSmokeTexture(): THREE.CanvasTexture {
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size * 0.48);
      g.addColorStop(0, 'rgba(238, 232, 224, 0.55)');
      g.addColorStop(0.55, 'rgba(205, 202, 198, 0.22)');
      g.addColorStop(1, 'rgba(205, 202, 198, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }

  private buildGroundAndHills(): void {
    // Subdivided clearing disc with smooth radial sunlit-clearing vertex-color vignette
    // and subtle organic micro-undulation strictly outside the board/character clear zone
    const segs = this.isMobile ? 48 : 80;
    const groundGeo = this.trackGeo(new THREE.PlaneGeometry(96, 96, segs, segs));
    groundGeo.rotateX(-Math.PI / 2);

    const pos = groundGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cCenter = new THREE.Color(0xc8d09f);
    const cMid = new THREE.Color(0x98ab78);
    const cWood = new THREE.Color(0x4c6841);
    const cEdge = new THREE.Color(0x233627);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);

      // Gentle circular falloff matching the original sunlit clearing vignette
      const t = Math.min(1, r / 44);
      if (t < 0.24) {
        tmp.copy(cCenter).lerp(cMid, t / 0.24);
      } else if (t < 0.56) {
        tmp.copy(cMid).lerp(cWood, (t - 0.24) / 0.32);
      } else {
        tmp.copy(cWood).lerp(cEdge, (t - 0.56) / 0.44);
      }
      // Subtle organic tonal patchiness so tiled turf feels 100% natural at all distances
      const patch =
        0.92 +
        0.08 *
          Math.sin(x * 0.31 + Math.cos(z * 0.27) * 1.4) *
          Math.cos(z * 0.29 - x * 0.14);
      colors[i * 3] = Math.min(1, tmp.r * patch);
      colors[i * 3 + 1] = Math.min(1, tmp.g * patch);
      colors[i * 3 + 2] = Math.min(1, tmp.b * patch);

      // Real gentle turf ripple strictly outside the board, reserves, dwarfs & cottages
      const boardBox = Math.max(Math.abs(x) - 6.8, Math.abs(z) - 6.6);
      const nearDwarfs = x > -6.2 && x < 6.2 && z > -9.2 && z < -4.8;
      if (boardBox > 0 && !nearDwarfs) {
        const ramp = Math.min(1, boardBox / 4.0);
        const smooth = ramp * ramp * (3 - 2 * ramp);
        const bump =
          (Math.sin(x * 0.65 + z * 0.42) * 0.032 +
            Math.cos(x * 0.38 - z * 0.72) * 0.028 +
            Math.sin(x * 1.45) * Math.cos(z * 1.38) * 0.014) *
          smooth;
        pos.setY(i, bump);
      }
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();

    const groundMat = this.trackDewMat(
      this.mat(0xffffff, 0.94, {
        map: this.meadowTexPair.map,
        normalMap: this.meadowTexPair.normalMap,
        normalScale: new THREE.Vector2(this.isMobile ? 1.85 : 2.2, this.isMobile ? 1.85 : 2.2),
        roughnessMap: this.meadowTexPair.roughnessMap,
        vertexColors: true,
      })
    );
    const ground = this.shadowObj(new THREE.Mesh(groundGeo, groundMat), false, true);
    ground.position.y = GROUND_Y;
    this.group.add(ground);

    // Gentle storybook mossy rolling hills framing the back and flanks
    const hillMat = this.trackDewMat(
      this.mat(0xffffff, 0.96, {
        map: this.hillTexPair.map,
        bumpMap: this.hillTexPair.bumpMap,
        bumpScale: 0.24,
        sheen: 0.14,
        sheenColor: 0x5c7d48,
      })
    );
    const hillSpecs: Array<[number, number, number, number, number]> = [
      [-15.5, -18.5, 9.5, 3.1, 7.5],
      [-4.2, -22.5, 11.5, 3.9, 8.2],
      [7.8, -21.0, 10.5, 3.5, 7.8],
      [18.0, -14.5, 8.5, 2.7, 7.5],
      [-20.5, -6.5, 8.2, 2.4, 8.0],
      [21.0, -2.8, 7.5, 2.1, 7.2],
      [-18.8, 4.5, 6.8, 1.5, 5.8],
    ];
    const hillGeo = this.trackGeo(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5));
    for (const [x, z, sx, sy, sz] of hillSpecs) {
      const m = this.shadowObj(new THREE.Mesh(hillGeo, hillMat), false, true);
      m.position.set(x, GROUND_Y - 0.1, z);
      m.scale.set(sx, sy, sz);
      this.group.add(m);
    }
  }

  private buildCobblePath(): void {
    const stoneMat = this.mat(0x9b968a, 0.92, {
      map: this.rockTexPair.map,
      bumpMap: this.rockTexPair.bumpMap,
      bumpScale: 0.18,
      roughnessMap: this.rockTexPair.roughnessMap,
    });
    const stoneAltMat = this.mat(0x7c796e, 0.94, {
      map: this.rockTexPair.map,
      bumpMap: this.rockTexPair.bumpMap,
      bumpScale: 0.2,
      roughnessMap: this.rockTexPair.roughnessMap,
    });
    const stoneGeo = this.createBoulderGeometry(88);
    const pts: Array<[number, number, number, number]> = [
      [-4.95, -7.85, 0.44, 0.36],
      [-5.55, -8.25, 0.5, 0.4],
      [-6.15, -8.68, 0.46, 0.38],
      [-6.78, -9.12, 0.54, 0.42],
      [-7.32, -9.52, 0.46, 0.38],
      // Gentle path fork toward the wishing well
      [4.95, -8.5, 0.42, 0.36],
      [5.75, -8.92, 0.49, 0.39],
      [6.55, -9.38, 0.44, 0.36],
      [7.35, -9.85, 0.48, 0.39],
      // Little cobble spur to the wooden outhouse doorstep
      [4.88, -9.05, 0.42, 0.35],
    ];
    pts.forEach(([x, z, sx, sz], i) => {
      const s = this.shadowObj(new THREE.Mesh(stoneGeo, i % 2 === 0 ? stoneMat : stoneAltMat), false, true);
      s.position.set(x, GROUND_Y + 0.005, z);
      s.rotation.y = i * 0.8;
      s.scale.set(sx, 0.085, sz);
      this.group.add(s);
    });
  }

  /** Cozy storybook half-timbered dwarf cottage nestled behind-left of the board. */
  private buildDwarfCottage(): void {
    const cottage = new THREE.Group();
    cottage.position.set(-8.4, GROUND_Y, -11.4);
    cottage.rotation.y = 0.56;

    const stoneMat = this.mat(0x858074, 0.94, {
      map: this.rockTexPair.map,
      bumpMap: this.rockTexPair.bumpMap,
      bumpScale: 0.22,
      roughnessMap: this.rockTexPair.roughnessMap,
    });
    const plasterMat = this.mat(0xe7dac0, 0.92, {
      bumpMap: this.plasterBump,
      bumpScale: 0.09,
    });
    const beamMat = this.mat(0x4c3220, 0.9, {
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.14,
    });
    const thatchMat = this.mat(0xffffff, 0.96, {
      map: this.thatchTexPair.map,
      bumpMap: this.thatchTexPair.bumpMap,
      bumpScale: 0.26,
      sheen: 0.16,
      sheenColor: 0x8f7446,
    });
    const mossCapMat = this.mat(0x52723c, 0.95, {
      map: this.foliageTexPair.map,
      bumpMap: this.foliageTexPair.bumpMap,
      bumpScale: 0.2,
      sheen: 0.18,
      sheenColor: 0x7da157,
    });
    const doorMat = this.mat(0x744726, 0.86, {
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.12,
    });
    const brassMat = this.mat(0xd7ae58, 0.36, { metalness: 0.82 });
    const winTex = this.createWindowTexture();
    const winMat = this.mat(0xffffff, 0.35, {
      map: winTex,
      emissive: 0xffc668,
      emissiveIntensity: 0.78,
    });
    this.windowGlowMats.push(winMat);

    // Stone foundation plinth
    const plinth = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.85, 0.42, 3.0)), stoneMat));
    plinth.position.y = 0.21;
    cottage.add(plinth);

    // Warm cream plaster walls
    const walls = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.55, 1.85, 2.7)), plasterMat));
    walls.position.y = 1.32;
    cottage.add(walls);

    // Triangular front/back plaster gables
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.35, 0);
    gableShape.lineTo(1.35, 0);
    gableShape.lineTo(0, 1.55);
    gableShape.closePath();
    const gableGeo = this.trackGeo(new THREE.ExtrudeGeometry(gableShape, { depth: 3.56, bevelEnabled: false }));
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-1.78, 2.24, 0);
    cottage.add(this.shadowObj(new THREE.Mesh(gableGeo, plasterMat)));

    // Half-timbered corner posts & cross beams
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 1.92, 0.16));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, beamMat);
        post.position.set(sx * 1.76, 1.32, sz * 1.34);
        cottage.add(post);
      }
    }
    const beltBeam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.66, 0.14, 2.82)), beamMat);
    beltBeam.position.y = 2.24;
    cottage.add(beltBeam);

    // Pitched cozy storybook roof slopes + moss patch
    const slopeGeo = this.trackGeo(new THREE.BoxGeometry(4.28, 0.24, 2.38));
    for (const sz of [-1, 1]) {
      const slope = this.shadowObj(new THREE.Mesh(slopeGeo, thatchMat));
      slope.position.set(0, 2.94, sz * 0.9);
      slope.rotation.x = sz * 0.78;
      cottage.add(slope);
    }
    // Thick mossy thatch ridge cap
    const ridge = this.shadowObj(
      new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 4.38, 10)), mossCapMat)
    );
    ridge.rotation.z = Math.PI / 2;
    ridge.position.y = 3.74;
    cottage.add(ridge);

    // Cobblestone chimney
    const chimney = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 1.85, 0.62)), stoneMat));
    chimney.position.set(1.15, 3.55, -0.58);
    const chimCap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.78, 0.18, 0.78)), stoneMat);
    chimCap.position.set(1.15, 4.5, -0.58);
    cottage.add(chimney, chimCap);
    // Compute exact world chimney tip for smoke wisps
    cottage.updateMatrixWorld(true);
    this.chimneyOrigin.set(1.15, 4.66, -0.58).applyMatrix4(cottage.matrixWorld);

    // Arched oak front door (hinged on left edge so it swings outward to reveal warm glowing hearth inside!)
    const doorInteriorMat = this.mat(0xffe19c, 0.6, {
      emissive: 0xffa73b,
      emissiveIntensity: 0.4,
    });
    this.doorInteriorMat = doorInteriorMat;
    const ironMat = this.mat(0x2a2622, 0.48, { metalness: 0.72 });

    // Glowing recessed interior doorway plane sitting flush just outside the plaster wall
    const interiorRect = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.76, 1.24)), doorInteriorMat);
    interiorRect.position.set(-0.55, 1.04, 1.362);
    const interiorArch = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.38, 12, 0, Math.PI)),
      doorInteriorMat
    );
    interiorArch.position.set(-0.55, 1.66, 1.362);
    // Cozy stone doorstep + dark oak door frame jambs
    const step = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.06, 0.14, 0.46)), stoneMat));
    step.position.set(-0.55, 0.07, 1.56);
    const jambGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 1.32, 0.14));
    const jambL = new THREE.Mesh(jambGeo, beamMat);
    jambL.position.set(-0.97, 1.04, 1.39);
    const jambR = new THREE.Mesh(jambGeo, beamMat);
    jambR.position.set(-0.13, 1.04, 1.39);
    cottage.add(interiorRect, interiorArch, step, jambL, jambR);

    // Hinged door pivot at left jamb edge (-0.94, 1.04, 1.41)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.94, 1.04, 1.41);
    const door = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.78, 1.24, 0.085)), doorMat);
    door.position.set(0.39, 0, 0);
    const doorArch = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.39, 0.39, 0.085, 12, 1, false, 0, Math.PI)),
      doorMat
    );
    doorArch.rotation.z = Math.PI / 2;
    doorArch.rotation.y = Math.PI / 2;
    doorArch.position.set(0.39, 0.62, 0);
    const knobOut = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), brassMat);
    knobOut.position.set(0.66, -0.02, 0.072);
    const knobIn = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.05, 8, 8)), brassMat);
    knobIn.position.set(0.66, -0.02, -0.068);
    // Decorative wrought-iron strap hinges
    const strapGeo = this.trackGeo(new THREE.BoxGeometry(0.36, 0.055, 0.02));
    const strapTop = new THREE.Mesh(strapGeo, ironMat);
    strapTop.position.set(0.18, 0.34, 0.048);
    const strapBot = new THREE.Mesh(strapGeo, ironMat);
    strapBot.position.set(0.18, -0.34, 0.048);
    doorPivot.add(door, doorArch, knobOut, knobIn, strapTop, strapBot);
    this.cottageDoorPivot = doorPivot;

    const awning = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.18, 0.12, 0.68)), thatchMat));
    awning.position.set(-0.55, 2.08, 1.68);
    awning.rotation.x = 0.35;
    cottage.add(doorPivot, awning);

    // Precompute exact world doorway route coordinates from cottage matrix
    cottage.updateMatrixWorld(true);
    this.cottageDoorRoute.insidePos.set(-0.55, 0, 0.72).applyMatrix4(cottage.matrixWorld);
    this.cottageDoorRoute.thresholdPos.set(-0.55, 0, 2.04).applyMatrix4(cottage.matrixWorld);
    this.cottageDoorRoute.approachPos.set(-0.55, 0, 3.1).applyMatrix4(cottage.matrixWorld);
    this.cottageDoorRoute.doorFacingY = cottage.rotation.y;

    // Warm glowing diamond-mullioned windows + little flower boxes
    const winGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.68, 0.08));
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(0.78, 0.16, 0.24));
    const blossomMat = this.mat(0xe07e91, 0.85);
    const blossomGeo = this.trackGeo(new THREE.SphereGeometry(0.08, 7, 6));

    const frontWins: Array<[number, number, number, number]> = [
      [0.82, 1.38, 1.37, 0],
      [-0.55, 2.86, 1.36, 0],
      [1.79, 1.38, 0.0, Math.PI / 2],
    ];
    for (const [wx, wy, wz, ry] of frontWins) {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, wy, wz);
      wGroup.rotation.y = ry;
      wGroup.add(new THREE.Mesh(winGeo, winMat));
      if (wy < 2.0) {
        const fBox = new THREE.Mesh(boxGeo, beamMat);
        fBox.position.set(0, -0.4, 0.12);
        wGroup.add(fBox);
        for (const fx of [-0.22, 0, 0.22]) {
          const fl = new THREE.Mesh(blossomGeo, blossomMat);
          fl.position.set(fx, -0.28, 0.12);
          wGroup.add(fl);
        }
      }
      cottage.add(wGroup);
    }

    this.group.add(cottage);
  }

  /** Charming mossy cobblestone wishing well balancing the upper-right clearing. */
  private buildWishingWell(): void {
    const well = new THREE.Group();
    well.position.set(8.4, GROUND_Y, -10.8);
    well.rotation.y = -0.58;

    const stoneMat = this.mat(0x888477, 0.94, {
      map: this.rockTexPair.map,
      bumpMap: this.rockTexPair.bumpMap,
      bumpScale: 0.24,
      roughnessMap: this.rockTexPair.roughnessMap,
    });
    const rimMat = this.mat(0x5b7642, 0.94, {
      map: this.foliageTexPair.map,
      bumpMap: this.foliageTexPair.bumpMap,
      bumpScale: 0.18,
    });
    const woodMat = this.mat(0x5a3c24, 0.9, {
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.15,
    });
    const shingleMat = this.mat(0xc9bca4, 0.95, {
      map: this.thatchTexPair.map,
      bumpMap: this.thatchTexPair.bumpMap,
      bumpScale: 0.22,
    });
    const waterMat = this.mat(0x285a7a, 0.18, { metalness: 0.22 });
    const ropeMat = this.mat(0x9a835a, 0.95);

    const wall = this.shadowObj(
      new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.95, 1.02, 0.88, 16)), stoneMat)
    );
    wall.position.y = 0.44;
    const capRim = this.shadowObj(
      new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.88, 0.12, 8, 16)), rimMat)
    );
    capRim.rotation.x = Math.PI / 2;
    capRim.position.y = 0.88;
    const water = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.76, 16)), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.72;
    well.add(wall, capRim, water);

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 1.72, 8));
    for (const sx of [-1, 1]) {
      const post = this.shadowObj(new THREE.Mesh(postGeo, woodMat));
      post.position.set(sx * 0.86, 1.54, 0);
      well.add(post);
    }

    // Little pitched shingle rooflet
    const slopeGeo = this.trackGeo(new THREE.BoxGeometry(2.15, 0.12, 1.18));
    for (const sz of [-1, 1]) {
      const sl = this.shadowObj(new THREE.Mesh(slopeGeo, shingleMat));
      sl.position.set(0, 2.52, sz * 0.44);
      sl.rotation.x = sz * 0.68;
      well.add(sl);
    }

    // Winding axle + hanging wooden bucket
    const axle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.92, 8)), woodMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.y = 1.88;
    const rope = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6)), ropeMat);
    rope.position.y = 1.52;
    const bucket = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.26, 10)), woodMat);
    bucket.position.y = 1.12;
    well.add(axle, rope, bucket);

    this.group.add(well);
  }

  /** Old-fashioned weathered wooden outhouse shed with a pierced heart cut-out in its hinged door. */
  private buildOuthouse(): void {
    const shed = new THREE.Group();
    shed.position.set(5.35, GROUND_Y, -10.35);
    shed.rotation.y = -0.38;

    const plankMat = this.mat(0x826245, 0.94, {
      map: this.barkTexPair.map,
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.24,
    });
    const darkWoodMat = this.mat(0x4c3422, 0.92, {
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.16,
    });
    const roofMat = this.mat(0xb8aa92, 0.96, {
      map: this.thatchTexPair.map,
      bumpMap: this.thatchTexPair.bumpMap,
      bumpScale: 0.24,
    });
    const stoneMat = this.mat(0x868176, 0.94, {
      map: this.rockTexPair.map,
      bumpMap: this.rockTexPair.bumpMap,
      bumpScale: 0.2,
    });
    const ironMat = this.mat(0x2a2622, 0.5, { metalness: 0.72 });
    const interiorMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.materials.push(interiorMat);
    this.outhouseInteriorMat = interiorMat;

    // Stone base plinth & little step flagstone
    const base = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.36, 0.16, 1.32)), stoneMat));
    base.position.y = 0.08;
    const step = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.96, 0.1, 0.42)), stoneMat));
    step.position.set(0, 0.05, 0.82);
    shed.add(base, step);

    // Timber side, back walls + dark timber corner posts
    const wallSideGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 2.02, 1.18));
    const wallL = this.shadowObj(new THREE.Mesh(wallSideGeo, plankMat));
    wallL.position.set(-0.56, 1.16, -0.02);
    const wallR = this.shadowObj(new THREE.Mesh(wallSideGeo, plankMat));
    wallR.position.set(0.56, 1.16, -0.02);
    const wallBack = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.22, 1.88, 0.09)), plankMat));
    wallBack.position.set(0, 1.09, -0.58);
    // Pitch-black unlit interior plane visible behind the open doorway and heart cut-out
    const innerPlane = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.04, 1.88)), interiorMat);
    innerPlane.position.set(0, 1.08, 0.52);
    shed.add(wallL, wallR, wallBack, innerPlane);

    // Front lintel beam & side jambs framing the doorway
    const lintel = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.24, 0.34, 0.12)), darkWoodMat));
    lintel.position.set(0, 2.04, 0.56);
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 2.08, 0.14));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(postGeo, darkWoodMat);
        p.position.set(sx * 0.56, sz > 0 ? 1.18 : 1.04, sz * 0.56);
        shed.add(p);
      }
    }
    // Slight front upper filler between door frame & slanted roof
    const doorTopTrim = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.96, 0.14, 0.11)), plankMat));
    doorTopTrim.position.set(0, 1.84, 0.55);
    shed.add(lintel, doorTopTrim);

    // Slanted rustic shingle shed roof overhanging forward
    const roof = this.shadowObj(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.62, 0.13, 1.72)), roofMat));
    roof.position.set(0, 2.18, 0.04);
    roof.rotation.x = -0.18;
    const mossPatch = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.85, 0.07, 0.55)),
      this.mat(0x52723c, 0.95, { map: this.foliageTexPair.map, bumpMap: this.foliageTexPair.bumpMap, bumpScale: 0.18 })
    );
    mossPatch.position.set(-0.24, 2.25, -0.22);
    mossPatch.rotation.x = -0.18;
    shed.add(roof, mossPatch);

    // Hinged vertical-plank door with a genuine pierced heart cut-out!
    const doorW = 0.86;
    const doorH = 1.62;
    const doorShape = new THREE.Shape();
    doorShape.moveTo(-doorW, -doorH * 0.5);
    doorShape.lineTo(0, -doorH * 0.5);
    doorShape.lineTo(0, doorH * 0.5);
    doorShape.lineTo(-doorW, doorH * 0.5);
    doorShape.closePath();

    // Heart cutout hole centered near upper third of door (local X = -doorW/2, Y = +0.34)
    const hx = -doorW * 0.5;
    const hy = 0.3;
    const hs = 0.175;
    const heart = new THREE.Path();
    heart.moveTo(hx, hy - hs * 0.95);
    heart.bezierCurveTo(hx + hs * 1.45, hy - hs * 0.12, hx + hs * 1.15, hy + hs * 1.25, hx, hy + hs * 0.42);
    heart.bezierCurveTo(hx - hs * 1.15, hy + hs * 1.25, hx - hs * 1.45, hy - hs * 0.12, hx, hy - hs * 0.95);
    doorShape.holes.push(heart);

    const doorGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(doorShape, {
        depth: 0.075,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 1,
      })
    );
    // Shift so right hinge edge sits cleanly at x = 0, centered in z
    doorGeo.translate(0, 0, -0.0375);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(doorW * 0.5, 0.97, 0.57);
    const doorMesh = this.shadowObj(new THREE.Mesh(doorGeo, plankMat));
    // Vertical plank grooves / thin trim strips flanking the heart
    const battenGeo = this.trackGeo(new THREE.BoxGeometry(0.03, doorH - 0.1, 0.02));
    for (const bx of [-0.18, -0.68]) {
      const bt = new THREE.Mesh(battenGeo, darkWoodMat);
      bt.position.set(bx, 0, 0.042);
      doorPivot.add(bt);
    }
    // Wrought-iron strap hinges on right edge & wooden latch handle on left edge
    const strapGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.05, 0.02));
    const strapTop = new THREE.Mesh(strapGeo, ironMat);
    strapTop.position.set(-0.14, 0.48, 0.046);
    const strapBot = new THREE.Mesh(strapGeo, ironMat);
    strapBot.position.set(-0.14, -0.48, 0.046);
    const handleOut = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.18, 0.065)), darkWoodMat);
    handleOut.position.set(-0.74, -0.04, 0.058);
    const handleIn = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.045, 0.14, 0.05)), darkWoodMat);
    handleIn.position.set(-0.74, -0.04, -0.055);
    doorPivot.add(doorMesh, strapTop, strapBot, handleOut, handleIn);
    this.outhouseDoorPivot = doorPivot;
    shed.add(doorPivot);

    // Precompute exact world outhouse doorway route from shed matrix
    shed.updateMatrixWorld(true);
    this.outhouseDoorRoute.insidePos.set(0, 0, -0.08).applyMatrix4(shed.matrixWorld);
    this.outhouseDoorRoute.thresholdPos.set(0, 0, 1.18).applyMatrix4(shed.matrixWorld);
    this.outhouseDoorRoute.approachPos.set(0, 0, 2.25).applyMatrix4(shed.matrixWorld);
    this.outhouseDoorRoute.doorFacingY = shed.rotation.y;

    this.group.add(shed);
  }

  private buildSplitRailFences(): void {
    const woodMat = this.mat(0x63452d, 0.94, {
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.16,
    });
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.82, 7));
    const railGeo = this.trackGeo(new THREE.BoxGeometry(2.15, 0.085, 0.065));

    const segments: Array<[number, number, number]> = [
      [-5.6, -10.8, 0.34],
      [-10.8, -8.8, 1.15],
      [3.15, -11.35, 0.12],
      [10.8, -8.4, -1.08],
    ];
    for (const [x, z, ry] of segments) {
      const f = new THREE.Group();
      f.position.set(x, GROUND_Y, z);
      f.rotation.y = ry;
      for (const px of [-1.0, 1.0]) {
        const p = this.shadowObj(new THREE.Mesh(postGeo, woodMat));
        p.position.set(px, 0.41, 0);
        f.add(p);
      }
      for (const py of [0.3, 0.62]) {
        const r = this.shadowObj(new THREE.Mesh(railGeo, woodMat));
        r.position.set(0, py, 0);
        f.add(r);
      }
      this.group.add(f);
    }
  }

  /** Warm storybook wooden lantern posts echoing Doc's brass lantern around the clearing. */
  private buildLanternPosts(): void {
    const woodMat = this.mat(0x4f3522, 0.92, {
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.15,
    });
    const brassMat = this.mat(0xd7ae58, 0.38, { metalness: 0.78 });
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.085, 2.2, 8));
    const armGeo = this.trackGeo(new THREE.BoxGeometry(0.54, 0.075, 0.075));
    const glassGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6));
    const capGeo = this.trackGeo(new THREE.ConeGeometry(0.16, 0.11, 6));

    const spots: Array<[number, number, number]> = [
      [-6.55, -8.4, 0.65],
      [6.55, -8.4, Math.PI - 0.65],
      [-7.9, -2.5, 0.1],
      [8.6, -2.6, Math.PI - 0.1],
    ];
    for (const [x, z, ry] of spots) {
      const grp = new THREE.Group();
      grp.position.set(x, GROUND_Y, z);
      grp.rotation.y = ry;

      const post = this.shadowObj(new THREE.Mesh(postGeo, woodMat));
      post.position.y = 1.1;
      const arm = this.shadowObj(new THREE.Mesh(armGeo, woodMat));
      arm.position.set(0.24, 2.12, 0);

      const glowMat = this.mat(0xffe18d, 0.38, {
        emissive: 0xffbf48,
        emissiveIntensity: 0.95,
      });
      this.lanternGlowMats.push(glowMat);

      const lamp = new THREE.Mesh(glassGeo, glowMat);
      lamp.position.set(0.42, 1.88, 0);
      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(0.42, 2.04, 0);
      const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.12, 0.13, 0.04, 6)), brassMat);
      base.position.set(0.42, 1.74, 0);

      grp.add(post, arm, lamp, cap, base);
      this.group.add(grp);
    }
  }

  /**
   * Builds all repetitive static forest flora using THREE.InstancedMesh for crisp mobile
   * and desktop frame rates while matching the rounded storybook craft of the characters.
   */
  private buildInstancedWoodland(): void {
    const rand = mulberry32(20261227);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    const trunkMat = this.applyWindSway(
      this.mat(0xffffff, 0.94, {
        map: this.barkTexPair.map,
        bumpMap: this.barkTexPair.bumpMap,
        bumpScale: 0.26,
      }),
      0.075,
      0.26,
      1.0
    );
    const pineMat = this.applyWindSway(
      this.mat(0xffffff, 0.9, {
        map: this.pineNeedleTexPair.map,
        bumpMap: this.pineNeedleTexPair.bumpMap,
        bumpScale: 0.28,
        vertexColors: true,
        sheen: 0.14,
        sheenColor: 0x6e915c,
      }),
      0.075,
      0.26,
      1.0
    );
    const pineSprayMat = this.applyWindSway(
      this.mat(0xffffff, 0.88, {
        map: this.pineSprayTex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
      }),
      0.075,
      0.26,
      1.0
    );
    const oakLeafMat = this.applyWindSway(
      this.mat(0xffffff, 0.9, {
        map: this.oakLeafTexPair.map,
        bumpMap: this.oakLeafTexPair.bumpMap,
        bumpScale: 0.3,
        vertexColors: true,
        sheen: 0.18,
        sheenColor: 0x99b368,
      }),
      0.075,
      0.26,
      1.0
    );
    const birchLeafMat = this.applyWindSway(
      this.mat(0xffffff, 0.88, {
        map: this.birchLeafTexPair.map,
        bumpMap: this.birchLeafTexPair.bumpMap,
        bumpScale: 0.26,
        vertexColors: true,
        sheen: 0.2,
        sheenColor: 0xb0c86d,
      }),
      0.075,
      0.26,
      1.0
    );
    const oakSprayMat = this.applyWindSway(
      this.mat(0xffffff, 0.88, {
        map: this.oakSprayTex,
        alphaTest: 0.46,
        side: THREE.DoubleSide,
      }),
      0.075,
      0.26,
      1.0
    );
    const birchSprayMat = this.applyWindSway(
      this.mat(0xffffff, 0.88, {
        map: this.birchSprayTex,
        alphaTest: 0.46,
        side: THREE.DoubleSide,
      }),
      0.075,
      0.26,
      1.0
    );
    const rockMat = this.mat(0xffffff, 0.95, {
      map: this.rockTexPair.map,
      bumpMap: this.rockTexPair.bumpMap,
      bumpScale: 0.28,
      roughnessMap: this.rockTexPair.roughnessMap,
    });
    const stalkMat = this.mat(0xefe6d0, 0.9, { bumpMap: this.plasterBump, bumpScale: 0.06 });
    const capMat = this.mat(0xffffff, 0.72, { bumpMap: this.plasterBump, bumpScale: 0.05 });
    const spotMat = this.mat(0xfbf6eb, 0.85);
    const grassMat = this.applyWindSway(
      this.mat(0xffffff, 0.9, {
        map: this.foliageTexPair.map,
        bumpMap: this.foliageTexPair.bumpMap,
        bumpScale: 0.14,
        side: THREE.DoubleSide,
      }),
      0.036,
      1.65,
      1.75
    );
    const fernMat = this.applyWindSway(
      this.mat(0xffffff, 0.88, {
        map: this.foliageTexPair.map,
        bumpMap: this.foliageTexPair.bumpMap,
        bumpScale: 0.16,
        side: THREE.DoubleSide,
      }),
      0.036,
      1.4,
      1.55
    );

    // 1. Place Pine Trees (horseshoe amphitheater behind & flanking the clearing)
    const pineTransforms: Array<{ x: number; z: number; s: number; ry: number; c: number }> = [];
    const pineColors = [0x2a5230, 0x326038, 0x3d693b, 0x22462b, 0x456e40];
    for (let attempt = 0; attempt < 420 && pineTransforms.length < 56; attempt++) {
      const ang = Math.PI * (0.04 + rand() * 0.92); // back arc & side flanks only
      const dist = 10.6 + rand() * 14.5;
      const x = Math.cos(ang) * dist * 1.16;
      const z = -Math.sin(ang) * dist + 1.2;
      if (this.isBlockedForTallProps(x, z, 1.0)) continue;
      if (pineTransforms.some((t) => Math.hypot(t.x - x, t.z - z) < 2.25)) continue;
      pineTransforms.push({
        x,
        z,
        s: 0.8 + rand() * 0.72,
        ry: rand() * Math.PI * 2,
        c: pineColors[Math.floor(rand() * pineColors.length)],
      });
    }

    // 2. Place Rounded Storybook Oak & Birch/Beech Trees intermixed cleanly
    const oakTransforms: Array<{ x: number; z: number; s: number; ry: number; c: number; birch: boolean }> = [];
    const oakColors = [0x4f7836, 0x5d843c, 0x71903e, 0x8b9244, 0x416832];
    const birchColors = [0x6d9942, 0x86ab4c, 0x5e8a3c, 0x9bb250, 0x769c46];
    for (let attempt = 0; attempt < 260 && oakTransforms.length < 18; attempt++) {
      const ang = Math.PI * (0.05 + rand() * 0.9);
      const dist = 10.4 + rand() * 11.5;
      const x = Math.cos(ang) * dist * 1.14;
      const z = -Math.sin(ang) * dist + 1.8;
      if (this.isBlockedForTallProps(x, z, 1.2)) continue;
      if (pineTransforms.some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) continue;
      if (oakTransforms.some((t) => Math.hypot(t.x - x, t.z - z) < 2.8)) continue;
      const birch = oakTransforms.length % 2 === 1;
      const palette = birch ? birchColors : oakColors;
      oakTransforms.push({
        x,
        z,
        s: 0.82 + rand() * 0.56,
        ry: rand() * Math.PI * 2,
        c: palette[Math.floor(rand() * palette.length)],
        birch,
      });
    }

    // Seed morning dewdrop glint anchors on pine & oak/birch canopies
    for (let i = 0; i < pineTransforms.length; i += 2) {
      const p = pineTransforms[i];
      this.pushDewAnchor(
        p.x + (rand() - 0.5) * 1.15 * p.s,
        GROUND_Y + (1.7 + rand() * 1.65) * p.s,
        p.z + (rand() - 0.5) * 1.15 * p.s
      );
    }
    for (let i = 0; i < oakTransforms.length; i++) {
      const o = oakTransforms[i];
      this.pushDewAnchor(
        o.x + (rand() - 0.5) * 1.65 * o.s,
        GROUND_Y + (2.4 + rand() * 1.35) * o.s,
        o.z + (rand() - 0.5) * 1.65 * o.s
      );
    }

    // Instantiate Pine Trees (tapered trunk + exposed crooked branches + 3 scalloped drooping tiers + needle sprays)
    const pineCount = pineTransforms.length;
    if (pineCount > 0) {
      const pTrunk = new THREE.InstancedMesh(
        this.trackGeo(new THREE.CylinderGeometry(0.14, 0.3, 2.25, 8)),
        trunkMat,
        pineCount
      );
      const pBranchGeo = this.createBranchClusterGeometry([
        // Lower bare crooked limbs poking visibly out under tier 1
        { pts: [[0, 0.95, 0], [0.55, 0.82, 0.14], [1.05, 0.72, 0.2]], r0: 0.08, r1: 0.025 },
        { pts: [[0, 1.15, 0], [-0.48, 1.0, -0.22], [-0.95, 0.88, -0.3]], r0: 0.075, r1: 0.022 },
        // Mid peeking woody arms between tiers 1 & 2
        { pts: [[0, 1.72, 0], [0.18, 1.65, 0.62], [0.28, 1.54, 1.12]], r0: 0.07, r1: 0.022 },
        { pts: [[0, 2.05, 0], [-0.28, 1.98, 0.5], [-0.62, 1.88, 0.86]], r0: 0.065, r1: 0.02 },
        // Upper exposed side twigs between tiers 2 & 3
        { pts: [[0, 2.65, 0], [0.46, 2.62, -0.35], [0.84, 2.52, -0.58]], r0: 0.055, r1: 0.018 },
        { pts: [[0, 2.95, 0], [-0.42, 2.9, 0.22], [-0.78, 2.8, 0.38]], r0: 0.048, r1: 0.015 },
        // Fine forked secondary twigs peeking out beneath lower boughs
        { pts: [[0.55, 0.82, 0.14], [0.82, 0.66, 0.42], [1.06, 0.56, 0.6]], r0: 0.04, r1: 0.012 },
        { pts: [[-0.48, 1.0, -0.22], [-0.76, 0.84, -0.52], [-0.98, 0.74, -0.7]], r0: 0.038, r1: 0.012 },
        { pts: [[0.18, 1.65, 0.62], [0.48, 1.54, 0.88], [0.74, 1.46, 1.05]], r0: 0.035, r1: 0.011 },
      ]);
      const pBranches = new THREE.InstancedMesh(pBranchGeo, trunkMat, pineCount);

      const tier1 = new THREE.InstancedMesh(
        this.createPineTierGeometry(1.56, 2.15, 7, 1.1),
        pineMat,
        pineCount
      );
      const tier2 = new THREE.InstancedMesh(
        this.createPineTierGeometry(1.22, 1.85, 6, 3.7),
        pineMat,
        pineCount
      );
      const tier3 = new THREE.InstancedMesh(
        this.createPineTierGeometry(0.84, 1.62, 5, 6.2),
        pineMat,
        pineCount
      );
      // Needle-spray fringe cards jutting off the lower/mid whorls
      const pSprayGeo = this.createLeafSprayCardGeometry(1.05, 0.92);
      const pSpraysPerTree = this.isMobile ? 2 : 4;
      const pSprays = new THREE.InstancedMesh(pSprayGeo, pineSprayMat, pineCount * pSpraysPerTree);
      let psi = 0;

      // Hanging & fallen woody pine cones anchored beneath scalloped bough whorls
      const pConeGeo = this.createPineConeGeometry();
      const pConeMat = this.applyWindSway(
        this.mat(0xffffff, 0.88, {
          map: this.pineConeTexPair.map,
          bumpMap: this.pineConeTexPair.bumpMap,
          bumpScale: 0.22,
        }),
        0.075,
        0.26,
        1.0
      );
      const conesT1 = this.isMobile ? 2 : 4;
      const conesT2 = this.isMobile ? 1 : 3;
      const conesT3 = this.isMobile ? 0 : 2;
      const maxCones = pineCount * (conesT1 + conesT2 + conesT3 + 1);
      const pCones = new THREE.InstancedMesh(pConeGeo, pConeMat, maxCones);
      const coneColors = [0x9e6336, 0x824c28, 0xb57845, 0x6e4022];
      let pci = 0;

      for (let i = 0; i < pineCount; i++) {
        const t = pineTransforms[i];
        dummy.position.set(t.x, GROUND_Y + 1.1 * t.s, t.z);
        dummy.rotation.set(0, t.ry, 0);
        dummy.scale.setScalar(t.s);
        dummy.updateMatrix();
        pTrunk.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, GROUND_Y, t.z);
        dummy.rotation.set(0, t.ry + 0.3, 0);
        dummy.scale.setScalar(t.s);
        dummy.updateMatrix();
        pBranches.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, GROUND_Y + 2.02 * t.s, t.z);
        dummy.rotation.set(0, t.ry, 0);
        dummy.scale.setScalar(t.s);
        dummy.updateMatrix();
        tier1.setMatrixAt(i, dummy.matrix);
        tint.setHex(t.c).multiplyScalar(0.95 + rand() * 0.14);
        tier1.setColorAt(i, tint);

        dummy.position.set(t.x, GROUND_Y + 3.04 * t.s, t.z);
        dummy.rotation.set(0, t.ry + 0.85, 0);
        dummy.updateMatrix();
        tier2.setMatrixAt(i, dummy.matrix);
        tint.setHex(t.c).multiplyScalar(1.04 + rand() * 0.14);
        tier2.setColorAt(i, tint);

        dummy.position.set(t.x, GROUND_Y + 4.02 * t.s, t.z);
        dummy.rotation.set(0, t.ry + 1.75, 0);
        dummy.updateMatrix();
        tier3.setMatrixAt(i, dummy.matrix);
        tint.setHex(t.c).multiplyScalar(1.12 + rand() * 0.12);
        tier3.setColorAt(i, tint);

        for (let k = 0; k < pSpraysPerTree; k++) {
          const sa = t.ry + (k / pSpraysPerTree) * Math.PI * 2 + rand() * 0.4;
          const sr = (k % 2 === 0 ? 1.15 : 0.88) * t.s;
          const sy = (k % 2 === 0 ? 1.48 : 2.48) * t.s;
          dummy.position.set(t.x + Math.cos(sa) * sr, GROUND_Y + sy, t.z + Math.sin(sa) * sr);
          dummy.rotation.set(0.35 + rand() * 0.18, -sa + Math.PI * 0.5, (rand() - 0.5) * 0.45);
          dummy.scale.setScalar(t.s * (0.78 + rand() * 0.25));
          dummy.updateMatrix();
          pSprays.setMatrixAt(psi, dummy.matrix);
          tint.setHex(t.c).multiplyScalar(1.02 + rand() * 0.14);
          pSprays.setColorAt(psi, tint);
          psi++;
        }

        // Cluster hanging pine cones on ~80% of pines
        if (i % 5 !== 4) {
          const addTierCones = (count: number, radius: number, heightY: number, scaleBase: number, phase: number) => {
            for (let c = 0; c < count; c++) {
              if (pci >= maxCones) return;
              const ca = t.ry + phase + (c / Math.max(1, count)) * Math.PI * 2 + (rand() - 0.5) * 0.48;
              const cr = radius * (0.86 + rand() * 0.18) * t.s;
              dummy.position.set(
                t.x + Math.cos(ca) * cr,
                GROUND_Y + (heightY + (rand() - 0.5) * 0.14) * t.s,
                t.z + Math.sin(ca) * cr
              );
              dummy.rotation.set(
                (rand() - 0.5) * 0.34,
                rand() * Math.PI * 2,
                (rand() - 0.5) * 0.34
              );
              dummy.scale.setScalar(t.s * scaleBase * (0.84 + rand() * 0.34));
              dummy.updateMatrix();
              pCones.setMatrixAt(pci, dummy.matrix);
              tint.setHex(coneColors[(i + c) % coneColors.length]).multiplyScalar(0.92 + rand() * 0.18);
              pCones.setColorAt(pci, tint);
              pci++;
            }
          };
          addTierCones(conesT1, 1.38, 1.18, 1.05, 0.25);
          addTierCones(conesT2, 1.08, 2.32, 0.92, 0.95);
          addTierCones(conesT3, 0.72, 3.42, 0.78, 1.65);
        }

        // Occasional fallen pine cone nestled on the moss near the base
        if (i % 3 === 0 && pci < maxCones) {
          const fa = t.ry + rand() * Math.PI * 2;
          const fr = (0.72 + rand() * 0.85) * t.s;
          dummy.position.set(t.x + Math.cos(fa) * fr, GROUND_Y + 0.065, t.z + Math.sin(fa) * fr);
          dummy.rotation.set(Math.PI * 0.52 + (rand() - 0.5) * 0.18, fa, (rand() - 0.5) * 0.3);
          dummy.scale.setScalar(0.75 + rand() * 0.28);
          dummy.updateMatrix();
          pCones.setMatrixAt(pci, dummy.matrix);
          tint.setHex(coneColors[(i + 1) % coneColors.length]).multiplyScalar(0.86);
          pCones.setColorAt(pci, tint);
          pci++;
        }
      }
      pCones.count = pci;
      for (const im of [pTrunk, pBranches, tier1, tier2, tier3, pSprays, pCones]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.shadowObj(im, im !== pSprays && im !== pCones, true);
        this.group.add(im);
      }
    }

    // Instantiate Oak & Birch/Beech Trees (tapered trunk + visible forked branches + sculpted multi-lobed crowns + leaf sprays)
    const oakCount = oakTransforms.length;
    if (oakCount > 0) {
      const oTrunk = new THREE.InstancedMesh(
        this.trackGeo(new THREE.CylinderGeometry(0.22, 0.38, 1.9, 8)),
        trunkMat,
        oakCount
      );
      const oBranchGeo = this.createBranchClusterGeometry([
        // Main Y-fork limbs clearly peeking beneath & between crown lobes
        { pts: [[0, 1.42, 0], [-0.46, 1.95, 0.16], [-0.95, 2.38, 0.3]], r0: 0.16, r1: 0.055 },
        { pts: [[0, 1.48, 0], [0.48, 2.02, -0.14], [0.98, 2.48, -0.22]], r0: 0.15, r1: 0.05 },
        { pts: [[0, 1.56, 0], [0.1, 2.15, 0.45], [0.18, 2.66, 0.85]], r0: 0.13, r1: 0.045 },
        { pts: [[0, 1.52, 0], [-0.14, 2.12, -0.42], [-0.28, 2.62, -0.82]], r0: 0.13, r1: 0.045 },
        // Secondary & fine tertiary twigs peeking out between & beyond the crown lobes
        { pts: [[-0.55, 2.02, 0.2], [-0.88, 2.18, 0.62], [-1.28, 2.34, 0.96]], r0: 0.07, r1: 0.018 },
        { pts: [[0.55, 2.08, -0.16], [0.95, 2.22, 0.25], [1.38, 2.38, 0.52]], r0: 0.068, r1: 0.018 },
        { pts: [[-0.46, 1.95, 0.16], [-0.78, 2.48, -0.38], [-1.05, 2.88, -0.68]], r0: 0.055, r1: 0.016 },
        { pts: [[0.48, 2.02, -0.14], [0.82, 2.58, -0.45], [1.14, 2.96, -0.66]], r0: 0.055, r1: 0.015 },
        { pts: [[0.1, 2.15, 0.45], [0.54, 2.52, 0.92], [0.84, 2.74, 1.24]], r0: 0.048, r1: 0.014 },
        { pts: [[-0.14, 2.12, -0.42], [-0.52, 2.48, -0.88], [-0.78, 2.72, -1.18]], r0: 0.048, r1: 0.014 },
        { pts: [[-0.88, 2.18, 0.62], [-1.12, 2.46, 0.46], [-1.34, 2.66, 0.34]], r0: 0.032, r1: 0.01 },
        { pts: [[0.95, 2.22, 0.25], [1.22, 2.48, 0.08], [1.44, 2.64, -0.06]], r0: 0.03, r1: 0.01 },
      ]);
      const oBranches = new THREE.InstancedMesh(oBranchGeo, trunkMat, oakCount);

      const crownGeoMain = this.createOrganicCrownGeometry(4.2, this.isMobile ? 2 : 3, true);
      const crownGeoSide = this.createOrganicCrownGeometry(11.6, 2, true);
      const dSprayGeo = this.createLeafSprayCardGeometry(1.18, 1.15);

      const oakItems = oakTransforms.filter((t) => !t.birch);
      const birchItems = oakTransforms.filter((t) => t.birch);

      // Shared blossom geometries & materials for blossoming woodland trees
      const { petalGeo: dBlossomPetalGeo, centerGeo: dBlossomCenterGeo } = this.createBlossomClusterGeometries();
      const dBlossomPetalMat = this.applyWindSway(
        this.mat(0xffffff, 0.72, { sheen: 0.25, sheenColor: 0xffeef4 }),
        0.075,
        0.26,
        1.0
      );
      const dBlossomCenterMat = this.applyWindSway(this.mat(0xf2ba38, 0.65), 0.075, 0.26, 1.0);
      const treeBlossomPalette = [0xf7b2c4, 0xfff5e6, 0xfad4df, 0xfbcc9c, 0xe8c4f0];

      const buildDeciduousBatch = (
        items: typeof oakTransforms,
        leafMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
        sprayMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
        batchSeedOffset: number
      ) => {
        if (items.length === 0) return;
        const cMain = new THREE.InstancedMesh(crownGeoMain, leafMat, items.length);
        const cL = new THREE.InstancedMesh(crownGeoSide, leafMat, items.length);
        const cR = new THREE.InstancedMesh(crownGeoSide, leafMat, items.length);
        const spraysPerTree = this.isMobile ? 2 : 4;
        const sprays = new THREE.InstancedMesh(dSprayGeo, sprayMat, items.length * spraysPerTree);
        const bloomsPerTree = this.isMobile ? 6 : 12;
        const bPetals = new THREE.InstancedMesh(dBlossomPetalGeo, dBlossomPetalMat, items.length * bloomsPerTree);
        const bCenters = new THREE.InstancedMesh(dBlossomCenterGeo, dBlossomCenterMat, items.length * bloomsPerTree);
        let si = 0;
        let blI = 0;

        items.forEach((t, i) => {
          tint.setHex(t.c);
          dummy.position.set(t.x, GROUND_Y + 2.75 * t.s, t.z);
          dummy.rotation.set(0.08, t.ry, -0.05);
          dummy.scale.set(t.s * 1.24, t.s * 0.94, t.s * 1.14);
          dummy.updateMatrix();
          cMain.setMatrixAt(i, dummy.matrix);
          cMain.setColorAt(i, tint);

          const oxL = Math.cos(t.ry) * 0.88 * t.s;
          const ozL = Math.sin(t.ry) * 0.88 * t.s;
          dummy.position.set(t.x - oxL, GROUND_Y + 2.38 * t.s, t.z - ozL);
          dummy.rotation.set(0.14, t.ry + 1.2, 0.1);
          dummy.scale.set(t.s * 0.92, t.s * 0.72, t.s * 0.86);
          dummy.updateMatrix();
          cL.setMatrixAt(i, dummy.matrix);
          cL.setColorAt(i, tint.clone().multiplyScalar(0.9));

          dummy.position.set(t.x + oxL * 0.95, GROUND_Y + 2.52 * t.s, t.z + ozL * 0.95);
          dummy.rotation.set(-0.1, t.ry + 2.5, -0.1);
          dummy.scale.set(t.s * 0.88, t.s * 0.7, t.s * 0.84);
          dummy.updateMatrix();
          cR.setMatrixAt(i, dummy.matrix);
          cR.setColorAt(i, tint.clone().multiplyScalar(1.08));

          for (let k = 0; k < spraysPerTree; k++) {
            const sa = t.ry + (k / spraysPerTree) * Math.PI * 2 + 0.35;
            dummy.position.set(
              t.x + Math.cos(sa) * 1.15 * t.s,
              GROUND_Y + (2.45 + (k % 2) * 0.55) * t.s,
              t.z + Math.sin(sa) * 1.15 * t.s
            );
            dummy.rotation.set(0.28, -sa + Math.PI * 0.5, 0.42);
            dummy.scale.setScalar(t.s * (0.85 + rand() * 0.25));
            dummy.updateMatrix();
            sprays.setMatrixAt(si, dummy.matrix);
            sprays.setColorAt(si, tint.clone().multiplyScalar(1.05 + rand() * 0.12));
            si++;
          }

          // Dot ~65% of woodland deciduous trees with airy spring blossom clusters
          if ((i + batchSeedOffset) % 3 !== 2) {
            const blossomHex = treeBlossomPalette[(i + batchSeedOffset) % treeBlossomPalette.length];
            for (let b = 0; b < bloomsPerTree; b++) {
              const ba = t.ry + (b / bloomsPerTree) * Math.PI * 2 + (rand() - 0.5) * 0.55;
              const ringPick = b % 3;
              const cx = ringPick === 0 ? t.x : ringPick === 1 ? t.x - oxL * 0.92 : t.x + oxL * 0.88;
              const cz = ringPick === 0 ? t.z : ringPick === 1 ? t.z - ozL * 0.92 : t.z + ozL * 0.88;
              const cy = ringPick === 0 ? 2.75 : ringPick === 1 ? 2.38 : 2.52;
              const rx = (ringPick === 0 ? 1.12 : 0.82) * t.s * (0.72 + rand() * 0.34);
              const elev = (ringPick === 0 ? 0.58 : 0.42) * t.s * (0.28 + rand() * 0.88);
              dummy.position.set(
                cx + Math.cos(ba) * rx,
                GROUND_Y + cy * t.s + elev,
                cz + Math.sin(ba) * rx
              );
              dummy.rotation.set(
                Math.sin(ba) * 0.72 + (rand() - 0.5) * 0.28,
                rand() * Math.PI * 2,
                -Math.cos(ba) * 0.72 + (rand() - 0.5) * 0.28
              );
              dummy.scale.setScalar(t.s * (1.05 + rand() * 0.58));
              dummy.updateMatrix();
              bPetals.setMatrixAt(blI, dummy.matrix);
              bCenters.setMatrixAt(blI, dummy.matrix);
              tint.setHex(blossomHex).multiplyScalar(0.92 + rand() * 0.14);
              bPetals.setColorAt(blI, tint);
              blI++;
            }
          }
        });

        bPetals.count = blI;
        bCenters.count = blI;
        for (const im of [cMain, cL, cR, sprays, bPetals, bCenters]) {
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.computeBoundingSphere();
          this.shadowObj(im, im !== sprays && im !== bPetals && im !== bCenters, true);
          this.group.add(im);
        }
      };

      for (let i = 0; i < oakCount; i++) {
        const t = oakTransforms[i];
        dummy.position.set(t.x, GROUND_Y + 0.92 * t.s, t.z);
        dummy.rotation.set(0, t.ry, 0);
        dummy.scale.setScalar(t.s);
        dummy.updateMatrix();
        oTrunk.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, GROUND_Y, t.z);
        dummy.rotation.set(0, t.ry, 0);
        dummy.scale.setScalar(t.s);
        dummy.updateMatrix();
        oBranches.setMatrixAt(i, dummy.matrix);
      }
      for (const im of [oTrunk, oBranches]) {
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        this.shadowObj(im, true, true);
        this.group.add(im);
      }
      buildDeciduousBatch(oakItems, oakLeafMat, oakSprayMat, 0);
      buildDeciduousBatch(birchItems, birchLeafMat, birchSprayMat, 1);
    }

    // 3. Sculpted Mossy Granite Boulders around clearing flanks, roots & background
    const boulderColors = [0x9c9f94, 0x80897a, 0xa8a396, 0x6f7c66, 0x8d897c];
    const boulderCoords: Array<[number, number, number]> = [];
    const maxBoulders = this.isMobile ? 26 : 36;
    for (let attempt = 0; attempt < 260 && boulderCoords.length < maxBoulders; attempt++) {
      const ang = Math.PI * (0.01 + rand() * 0.98);
      const dist = 7.4 + rand() * 10.2;
      const x = Math.cos(ang) * dist * 1.15;
      const z = -Math.sin(ang) * dist + 3.0;
      if (this.isBlockedForTallProps(x, z, 0.25)) continue;
      if (boulderCoords.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 1.5)) continue;
      boulderCoords.push([x, z, 0.34 + rand() * 0.48]);
    }
    // Add a couple of grounded mossy corner boulders anchoring lower-left edge cleanly
    boulderCoords.push([-7.6, 3.8, 0.56], [-8.6, 2.9, 0.42]);
    if (boulderCoords.length > 0) {
      const boulders = new THREE.InstancedMesh(this.createBoulderGeometry(17.3), rockMat, boulderCoords.length);
      boulderCoords.forEach(([x, z, s], i) => {
        dummy.position.set(x, GROUND_Y + s * 0.26, z);
        dummy.rotation.set(rand() * 0.35, rand() * Math.PI * 2, rand() * 0.35);
        dummy.scale.set(s * (1.05 + rand() * 0.42), s * (0.62 + rand() * 0.22), s * (0.9 + rand() * 0.38));
        dummy.updateMatrix();
        boulders.setMatrixAt(i, dummy.matrix);
        tint.setHex(boulderColors[i % boulderColors.length]).multiplyScalar(0.88 + rand() * 0.24);
        boulders.setColorAt(i, tint);
      });
      boulders.instanceMatrix.needsUpdate = true;
      if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
      boulders.computeBoundingSphere();
      this.shadowObj(boulders, true, true);
      this.group.add(boulders);
    }

    // 3b. Occasional Clearing Field Stones & Low Mossy Rocks scattered naturally around the board
    const clearingStones: Array<[number, number, number, number]> = [];
    const maxStones = this.isMobile ? 28 : 48;
    const stoneColors = [0x9f9b90, 0x8a877d, 0x7c8476, 0xb2aa9a, 0x6f7468, 0x92897b];
    for (let attempt = 0; attempt < 480 && clearingStones.length < maxStones; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 5.1 + rand() * 9.8;
      const x = Math.cos(ang) * dist * 1.14;
      const z = Math.sin(ang) * dist;
      if (this.isBlockedForGroundCover(x, z)) continue;
      // Keep direct foreground camera center low with only occasional tiny flat pebbles
      const inFrontCenter = z > 4.65 && Math.abs(x) < 4.8;
      const isMediumRock = !inFrontCenter && rand() < 0.34;
      const s = isMediumRock ? 0.19 + rand() * 0.2 : 0.08 + rand() * 0.1;
      const hScale = isMediumRock ? 0.44 + rand() * 0.26 : 0.34 + rand() * 0.22;
      if (clearingStones.some(([sx, sz, ss]) => Math.hypot(sx - x, sz - z) < Math.max(0.45, (ss + s) * 1.9))) {
        continue;
      }
      clearingStones.push([x, z, s, hScale]);
      // Occasionally tuck 1–2 tiny companion pebbles beside a medium rock
      if (isMediumRock && clearingStones.length < maxStones && rand() < 0.6) {
        const pa = rand() * Math.PI * 2;
        const px = x + Math.cos(pa) * (s * 1.35 + 0.12 + rand() * 0.16);
        const pz = z + Math.sin(pa) * (s * 1.35 + 0.12 + rand() * 0.16);
        if (!this.isBlockedForGroundCover(px, pz)) {
          clearingStones.push([px, pz, 0.065 + rand() * 0.065, 0.34 + rand() * 0.18]);
        }
      }
    }
    if (clearingStones.length > 0) {
      const stoneMesh = new THREE.InstancedMesh(
        this.createBoulderGeometry(83.7),
        rockMat,
        clearingStones.length
      );
      clearingStones.forEach(([x, z, s, hScale], i) => {
        dummy.position.set(x, GROUND_Y + s * hScale * 0.26, z);
        dummy.rotation.set((rand() - 0.5) * 0.28, rand() * Math.PI * 2, (rand() - 0.5) * 0.28);
        dummy.scale.set(
          s * (0.95 + rand() * 0.52),
          s * hScale,
          s * (0.88 + rand() * 0.46)
        );
        dummy.updateMatrix();
        stoneMesh.setMatrixAt(i, dummy.matrix);
        tint.setHex(stoneColors[i % stoneColors.length]).multiplyScalar(0.86 + rand() * 0.26);
        stoneMesh.setColorAt(i, tint);
      });
      stoneMesh.instanceMatrix.needsUpdate = true;
      if (stoneMesh.instanceColor) stoneMesh.instanceColor.needsUpdate = true;
      stoneMesh.computeBoundingSphere();
      this.shadowObj(stoneMesh, true, true);
      this.group.add(stoneMesh);
    }

    // 4. Fly Agaric (Amanita muscaria) Fairy-Tale Mushrooms — larger hero sizes & many white spots!
    const mushPts: Array<[number, number, number]> = [];
    const targetMushrooms = this.isMobile ? 28 : 42;
    for (let attempt = 0; attempt < 420 && mushPts.length < targetMushrooms; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 6.9 + rand() * 7.2;
      const x = Math.cos(ang) * dist * 1.12;
      const z = Math.sin(ang) * dist;
      if (this.isBlockedForGroundCover(x, z)) continue;
      if (z > 4.9 && Math.abs(x) < 6.0) continue; // keep immediate bottom center calm
      // Mix medium toadstools with prominent large hero fly agaric mushrooms
      const isHero = mushPts.length % 3 === 0;
      const s = isHero ? 1.55 + rand() * 0.85 : 0.92 + rand() * 0.62;
      const minGap = isHero ? 1.05 : 0.78;
      if (mushPts.some(([mx, mz, ms]) => Math.hypot(mx - x, mz - z) < Math.max(minGap, (ms + s) * 0.34))) {
        continue;
      }
      mushPts.push([x, z, s]);
    }
    if (mushPts.length > 0) {
      // Sculpted bulbous fly agaric stem profile with classic ruffled collar ring (annulus)
      const stalkProfile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.095, 0.0),
        new THREE.Vector2(0.115, 0.045),
        new THREE.Vector2(0.098, 0.11),
        new THREE.Vector2(0.072, 0.19),
        new THREE.Vector2(0.106, 0.215), // ruffled collar skirt outer rim
        new THREE.Vector2(0.068, 0.238),
        new THREE.Vector2(0.066, 0.30),
        new THREE.Vector2(0.0, 0.30),
      ];
      const stalkGeo = this.trackGeo(new THREE.LatheGeometry(stalkProfile, 10));

      // Rounded scarlet-crimson domed cupola — strictly bottom-to-top so LatheGeometry normals
      // face OUTWARD and only the glossy red exterior cupola (never the inside bowl) is visible.
      const CAP_RX = 0.246;
      const CAP_RY = 0.175;
      const capProfile: THREE.Vector2[] = [];
      const capSteps = 8;
      for (let sIdx = 0; sIdx <= capSteps; sIdx++) {
        // t goes from PI/2 + 0.04 (brim slightly curled under) up to 0 (top crown)
        const t = (1 - sIdx / capSteps) * (Math.PI * 0.5 + 0.04);
        const r = sIdx === capSteps ? 0.0 : Math.sin(t) * CAP_RX;
        const y = Math.cos(t) * CAP_RY;
        capProfile.push(new THREE.Vector2(r, y));
      }
      const capGeo = this.trackGeo(new THREE.LatheGeometry(capProfile, 16));
      capGeo.computeVertexNormals();

      // Cream gill underside disc tucked firmly beneath the cupola brim
      const gillMat = this.mat(0xe9dfc8, 0.92, {
        bumpMap: this.plasterBump,
        bumpScale: 0.08,
        side: THREE.FrontSide,
      });
      const gillGeo = this.trackGeo(new THREE.CylinderGeometry(0.212, 0.066, 0.022, 12));

      // Glossy-satin scarlet fly agaric outer cupola material (FrontSide: exterior only)
      const agaricCapMat = this.mat(0xffffff, 0.5, {
        bumpMap: this.plasterBump,
        bumpScale: 0.045,
        side: THREE.FrontSide,
      });

      const SPOTS_PER_CAP = 10;
      const spotGeo = this.trackGeo(new THREE.SphereGeometry(0.028, 7, 5));

      const stalks = new THREE.InstancedMesh(stalkGeo, stalkMat, mushPts.length);
      const gills = new THREE.InstancedMesh(gillGeo, gillMat, mushPts.length);
      const caps = new THREE.InstancedMesh(capGeo, agaricCapMat, mushPts.length);
      const spots = new THREE.InstancedMesh(spotGeo, spotMat, mushPts.length * SPOTS_PER_CAP);

      const capColors = [0xcc2422, 0xd92f26, 0xb81e20, 0xe03a28, 0xc22726];
      const tmpUp = new THREE.Vector3(0, 1, 0);
      const tmpNormal = new THREE.Vector3();
      const tmpTilt = new THREE.Quaternion();
      const tmpSpotQuat = new THREE.Quaternion();
      const tmpOffset = new THREE.Vector3();

      // Precomputed golden-spiral spot locations strictly flush on the outer cupola ellipse
      const spotSpecs: Array<{ theta: number; r: number; y: number; a: number; sx: number; sy: number }> = [];
      for (let k = 0; k < SPOTS_PER_CAP; k++) {
        const u = (k + 0.35) / SPOTS_PER_CAP;
        const theta = Math.sqrt(u) * 1.1; // 0 (crown) .. 1.1 rad (outer cupola slope)
        const r = Math.sin(theta) * CAP_RX;
        const y = Math.cos(theta) * CAP_RY;
        const a = k * 2.3999632; // golden angle
        const sizeBias = k < 3 ? 1.24 : k < 6 ? 1.0 : 0.78;
        spotSpecs.push({ theta, r, y, a, sx: sizeBias, sy: 0.38 * sizeBias });
      }

      mushPts.forEach(([x, z, s], i) => {
        const leanZ = (rand() - 0.5) * 0.16;
        const leanX = (rand() - 0.5) * 0.12;
        const yaw = rand() * Math.PI * 2;
        tmpTilt.setFromEuler(new THREE.Euler(leanX, yaw, leanZ));

        // Base stalk seated firmly into the forest floor
        dummy.position.set(x, GROUND_Y - 0.01 * s, z);
        dummy.quaternion.copy(tmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        stalks.setMatrixAt(i, dummy.matrix);

        // Cap anchor point right on top of the tilted stem
        tmpOffset.set(0, 0.275 * s, 0).applyQuaternion(tmpTilt);
        const cx = x + tmpOffset.x;
        const cy = GROUND_Y - 0.01 * s + tmpOffset.y;
        const cz = z + tmpOffset.z;

        // Tucked gill disc well underneath the cupola rim
        tmpOffset.set(0, -0.014 * s, 0).applyQuaternion(tmpTilt);
        dummy.position.set(cx + tmpOffset.x, cy + tmpOffset.y, cz + tmpOffset.z);
        dummy.quaternion.copy(tmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        gills.setMatrixAt(i, dummy.matrix);

        dummy.position.set(cx, cy, cz);
        dummy.quaternion.copy(tmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        caps.setMatrixAt(i, dummy.matrix);
        tint.setHex(capColors[i % capColors.length]);
        caps.setColorAt(i, tint);

        // 10 crisp raised white spots hugging the outer cupola dome along its exact outward normal
        for (let k = 0; k < SPOTS_PER_CAP; k++) {
          const sp = spotSpecs[k];
          const sa = sp.a + i * 0.55;
          const cosA = Math.cos(sa);
          const sinA = Math.sin(sa);
          const lx = cosA * sp.r * s;
          const lz = sinA * sp.r * s;
          const ly = sp.y * s;

          tmpOffset.set(lx, ly, lz).applyQuaternion(tmpTilt);
          dummy.position.set(cx + tmpOffset.x, cy + tmpOffset.y, cz + tmpOffset.z);

          // Exact outward normal of ellipsoid (r/CAP_RX^2, y/CAP_RY^2)
          tmpNormal
            .set((cosA * Math.sin(sp.theta)) / CAP_RX, Math.cos(sp.theta) / CAP_RY, (sinA * Math.sin(sp.theta)) / CAP_RX)
            .normalize();
          tmpNormal.applyQuaternion(tmpTilt);
          tmpSpotQuat.setFromUnitVectors(tmpUp, tmpNormal);
          dummy.quaternion.copy(tmpSpotQuat);

          const jitter = 0.88 + ((i * 7 + k * 13) % 5) * 0.06;
          dummy.scale.set(sp.sx * s * jitter, sp.sy * s * jitter, sp.sx * s * jitter);
          dummy.updateMatrix();
          spots.setMatrixAt(i * SPOTS_PER_CAP + k, dummy.matrix);
        }
      });
      for (const im of [stalks, gills, caps, spots]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.shadowObj(im, im !== spots, true);
        this.group.add(im);
      }
    }

    // 4a. Rich Woodland Mushroom Variety (Foreground flanks & background clearing!)
    //     1) Porcini / King Bolete (plump swollen stem, thick cinnamon bun cap, warm pore cushion)
    //     2) Golden Chanterelles (flared apricot-gold trumpet clusters)
    //     3) Honeycomb Morels (slender pale stem + tall conical textured honey-brown cap)
    //     4) Forest Parasol & Violet Mycena (tall graceful slender stems + broad fluted/bell caps)
    const occupiedMush: Array<[number, number, number]> = mushPts.slice();
    const canPlaceMush = (x: number, z: number, radius: number, allowCloseFront = false): boolean => {
      if (this.isBlockedForGroundCover(x, z)) return false;
      // Keep the playable board center & immediate bottom-center clear
      if (!allowCloseFront && z > 5.1 && Math.abs(x) < 4.8) return false;
      if (z > 4.2 && Math.abs(x) < 3.7) return false;
      if (Math.hypot(x, z) < 5.35) return false;
      for (let i = 0; i < occupiedMush.length; i++) {
        const [ox, oz, or] = occupiedMush[i];
        if (Math.hypot(ox - x, oz - z) < Math.max(0.46, (or + radius) * 0.34)) return false;
      }
      return true;
    };

    const pickVarietySpots = (
      fgCount: number,
      bgCount: number,
      sMin: number,
      sMax: number,
      fgAllowClose = false
    ): Array<[number, number, number]> => {
      const pts: Array<[number, number, number]> = [];
      // Foreground framing clusters along lower-left and lower-right edges near camera
      for (let a = 0; a < 180 && pts.length < fgCount; a++) {
        const side = pts.length % 2 === 0 ? -1 : 1;
        const x = side * (4.15 + rand() * 5.4);
        const z = 3.5 + rand() * 4.4;
        const s = sMin + rand() * (sMax - sMin);
        if (!canPlaceMush(x, z, s, fgAllowClose)) continue;
        pts.push([x, z, s]);
        occupiedMush.push([x, z, s]);
      }
      // Background scattering around cottage flanks, pines, oaks, and clearing edges
      const targetTotal = fgCount + bgCount;
      for (let a = 0; a < 360 && pts.length < targetTotal; a++) {
        const ang = rand() * Math.PI * 2;
        const dist = 6.2 + rand() * 9.2;
        const x = Math.cos(ang) * dist * 1.12;
        const z = Math.sin(ang) * dist - 1.2;
        const s = sMin + rand() * (sMax - sMin);
        if (!canPlaceMush(x, z, s, false)) continue;
        pts.push([x, z, s]);
        occupiedMush.push([x, z, s]);
      }
      return pts;
    };

    const mTmpTilt = new THREE.Quaternion();
    const mTmpOffset = new THREE.Vector3();
    const mTmpEuler = new THREE.Euler();
    let brownMushroomSpeckleTex: THREE.CanvasTexture | undefined;

    // --- 1) Porcini / King Boletes ---
    const porciniPts = pickVarietySpots(this.isMobile ? 6 : 10, this.isMobile ? 10 : 18, 0.95, 1.85);
    if (porciniPts.length > 0) {
      const bStemGeo = this.trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.11, 0.0),
            new THREE.Vector2(0.135, 0.06),
            new THREE.Vector2(0.125, 0.14),
            new THREE.Vector2(0.088, 0.23),
            new THREE.Vector2(0.082, 0.28),
            new THREE.Vector2(0.0, 0.28),
          ],
          10
        )
      );
      const bCapGeo = this.trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.24, -0.01),
            new THREE.Vector2(0.255, 0.03),
            new THREE.Vector2(0.225, 0.1),
            new THREE.Vector2(0.145, 0.155),
            new THREE.Vector2(0.055, 0.175),
            new THREE.Vector2(0.0, 0.18),
          ],
          14
        )
      );
      bCapGeo.computeVertexNormals();
      const bPoreGeo = this.trackGeo(new THREE.CylinderGeometry(0.225, 0.082, 0.038, 12));
      const bStemMat = this.mat(0xdfd0b4, 0.92, { bumpMap: this.plasterBump, bumpScale: 0.09 });
      // Shared crisp procedural micro-speckle cap texture (neutral bright base so instanceColor controls exact brown hues)
      const spSize = this.isMobile ? 128 : 256;
      const spCanvas = document.createElement('canvas');
      spCanvas.width = spSize;
      spCanvas.height = spSize;
      const spCtx = spCanvas.getContext('2d');
      if (spCtx) {
        spCtx.fillStyle = '#fdf8f0';
        spCtx.fillRect(0, 0, spSize, spSize);
        const speckleCount = this.isMobile ? 260 : 520;
        const speckleColors = ['#3b2110', '#4f2c15', '#2c170b', '#663a1c', '#573018'];
        for (let k = 0; k < speckleCount; k++) {
          const sx = rand() * spSize;
          const sy = rand() * spSize;
          // Very small organic speckles (1–2.4 px on 256px canvas)
          const r = (this.isMobile ? 0.55 : 0.75) + rand() * (this.isMobile ? 0.95 : 1.65);
          spCtx.fillStyle = speckleColors[Math.floor(rand() * speckleColors.length)];
          spCtx.globalAlpha = 0.42 + rand() * 0.44;
          for (const dx of [-spSize, 0, spSize]) {
            if (sx + dx < -r * 2 || sx + dx > spSize + r * 2) continue;
            spCtx.beginPath();
            spCtx.ellipse(sx + dx, sy, r * (0.85 + rand() * 0.4), r * (0.75 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
            spCtx.fill();
          }
        }
        spCtx.globalAlpha = 1;
      }
      brownMushroomSpeckleTex = this.configureTex(spCanvas, true, 1, 1);

      const bCapMat = this.mat(0xffffff, 0.62, {
        map: brownMushroomSpeckleTex,
        bumpMap: this.plasterBump,
        bumpScale: 0.07,
      });
      const bPoreMat = this.mat(0xc9b06e, 0.94, { bumpMap: this.plasterBump, bumpScale: 0.1 });

      const bStems = new THREE.InstancedMesh(bStemGeo, bStemMat, porciniPts.length);
      const bCaps = new THREE.InstancedMesh(bCapGeo, bCapMat, porciniPts.length);
      const bPores = new THREE.InstancedMesh(bPoreGeo, bPoreMat, porciniPts.length);
      const bColors = [0x8b4f28, 0x764122, 0x9d5e31, 0x6c3d22, 0xa86c3b];

      porciniPts.forEach(([x, z, s], i) => {
        mTmpEuler.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
        mTmpTilt.setFromEuler(mTmpEuler);
        dummy.position.set(x, GROUND_Y - 0.015 * s, z);
        dummy.quaternion.copy(mTmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        bStems.setMatrixAt(i, dummy.matrix);

        mTmpOffset.set(0, 0.255 * s, 0).applyQuaternion(mTmpTilt);
        dummy.position.set(x + mTmpOffset.x, GROUND_Y - 0.015 * s + mTmpOffset.y, z + mTmpOffset.z);
        dummy.quaternion.copy(mTmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        bCaps.setMatrixAt(i, dummy.matrix);
        tint.setHex(bColors[i % bColors.length]);
        bCaps.setColorAt(i, tint);

        mTmpOffset.set(0, 0.238 * s, 0).applyQuaternion(mTmpTilt);
        dummy.position.set(x + mTmpOffset.x, GROUND_Y - 0.015 * s + mTmpOffset.y, z + mTmpOffset.z);
        dummy.quaternion.copy(mTmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        bPores.setMatrixAt(i, dummy.matrix);
      });
      for (const im of [bStems, bCaps, bPores]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.shadowObj(im, true, true);
        this.group.add(im);
      }
    }

    // --- 2) Golden Chanterelle Trumpet Clusters ---
    const chantCenters = pickVarietySpots(this.isMobile ? 6 : 10, this.isMobile ? 8 : 16, 0.85, 1.45, true);
    if (chantCenters.length > 0) {
      const chantGeo = this.trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.042, 0.0),
            new THREE.Vector2(0.052, 0.08),
            new THREE.Vector2(0.072, 0.16),
            new THREE.Vector2(0.145, 0.24),
            new THREE.Vector2(0.205, 0.285),
            new THREE.Vector2(0.165, 0.295),
            new THREE.Vector2(0.085, 0.26),
            new THREE.Vector2(0.0, 0.245),
          ],
          12
        )
      );
      chantGeo.computeVertexNormals();
      const chantMat = this.mat(0xffffff, 0.68, { bumpMap: this.plasterBump, bumpScale: 0.06 });
      const chantPerCluster = 3;
      const chants = new THREE.InstancedMesh(chantGeo, chantMat, chantCenters.length * chantPerCluster);
      const cColors = [0xee9f1c, 0xf5b832, 0xdf8918, 0xf2a928];

      chantCenters.forEach(([x, z, s], ci) => {
        for (let k = 0; k < chantPerCluster; k++) {
          const idx = ci * chantPerCluster + k;
          const ang = (k / chantPerCluster) * Math.PI * 2 + rand() * 0.9;
          const off = k === 0 ? 0 : 0.14 * s + rand() * 0.08 * s;
          const subScale = k === 0 ? s * 1.1 : s * (0.68 + rand() * 0.3);
          mTmpEuler.set(Math.sin(ang) * (0.14 + rand() * 0.14), rand() * Math.PI * 2, Math.cos(ang) * (0.14 + rand() * 0.14));
          mTmpTilt.setFromEuler(mTmpEuler);
          dummy.position.set(x + Math.cos(ang) * off, GROUND_Y - 0.01 * subScale, z + Math.sin(ang) * off);
          dummy.quaternion.copy(mTmpTilt);
          dummy.scale.setScalar(subScale);
          dummy.updateMatrix();
          chants.setMatrixAt(idx, dummy.matrix);
          tint.setHex(cColors[(ci + k) % cColors.length]);
          chants.setColorAt(idx, tint);
        }
      });
      chants.instanceMatrix.needsUpdate = true;
      if (chants.instanceColor) chants.instanceColor.needsUpdate = true;
      chants.computeBoundingSphere();
      this.shadowObj(chants, true, true);
      this.group.add(chants);
    }

    // --- 3) Honeycomb Morels ---
    const morelPts = pickVarietySpots(this.isMobile ? 5 : 8, this.isMobile ? 8 : 14, 0.95, 1.65);
    if (morelPts.length > 0) {
      const moStemGeo = this.trackGeo(new THREE.CylinderGeometry(0.052, 0.072, 0.18, 9));
      moStemGeo.translate(0, 0.09, 0);
      const moCapGeo = this.trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.085, 0.01),
            new THREE.Vector2(0.118, 0.075),
            new THREE.Vector2(0.105, 0.17),
            new THREE.Vector2(0.074, 0.27),
            new THREE.Vector2(0.036, 0.34),
            new THREE.Vector2(0.0, 0.37),
          ],
          10
        )
      );
      moCapGeo.computeVertexNormals();
      const moStemMat = this.mat(0xe7dbc2, 0.9, { bumpMap: this.plasterBump, bumpScale: 0.08 });
      const moCapMat = this.mat(0xffffff, 0.88, {
        map: this.barkTexPair.map,
        bumpMap: this.barkTexPair.bumpMap,
        bumpScale: 0.28,
      });
      const moStems = new THREE.InstancedMesh(moStemGeo, moStemMat, morelPts.length);
      const moCaps = new THREE.InstancedMesh(moCapGeo, moCapMat, morelPts.length);
      const moColors = [0x9c764b, 0x82603c, 0xad8658, 0x6f5133];

      morelPts.forEach(([x, z, s], i) => {
        mTmpEuler.set((rand() - 0.5) * 0.16, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
        mTmpTilt.setFromEuler(mTmpEuler);
        dummy.position.set(x, GROUND_Y - 0.01 * s, z);
        dummy.quaternion.copy(mTmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        moStems.setMatrixAt(i, dummy.matrix);

        mTmpOffset.set(0, 0.155 * s, 0).applyQuaternion(mTmpTilt);
        dummy.position.set(x + mTmpOffset.x, GROUND_Y - 0.01 * s + mTmpOffset.y, z + mTmpOffset.z);
        dummy.quaternion.copy(mTmpTilt);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        moCaps.setMatrixAt(i, dummy.matrix);
        tint.setHex(moColors[i % moColors.length]);
        moCaps.setColorAt(i, tint);
      });
      for (const im of [moStems, moCaps]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.shadowObj(im, true, true);
        this.group.add(im);
      }
    }

    // --- 4) Tall Slender Parasol & Violet Mycena Fairy Mushrooms ---
    const fairyPts = pickVarietySpots(this.isMobile ? 7 : 12, this.isMobile ? 12 : 22, 0.85, 1.55, true);
    if (fairyPts.length > 0) {
      const fStemGeo = this.trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.044, 0.0),
            new THREE.Vector2(0.028, 0.14),
            new THREE.Vector2(0.022, 0.34),
            new THREE.Vector2(0.026, 0.44),
            new THREE.Vector2(0.0, 0.44),
          ],
          8
        )
      );
      const fCapGeo = this.trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.215, -0.025),
            new THREE.Vector2(0.185, 0.03),
            new THREE.Vector2(0.12, 0.085),
            new THREE.Vector2(0.045, 0.112),
            new THREE.Vector2(0.0, 0.122),
          ],
          14
        )
      );
      fCapGeo.computeVertexNormals();
      const fStemMat = this.mat(0xede6dc, 0.86, { bumpMap: this.plasterBump, bumpScale: 0.04 });
      const fCapMat = this.mat(0xffffff, 0.58, {
        map: brownMushroomSpeckleTex,
        bumpMap: this.plasterBump,
        bumpScale: 0.05,
      });

      const fStems = new THREE.InstancedMesh(fStemGeo, fStemMat, fairyPts.length);
      const fCaps = new THREE.InstancedMesh(fCapGeo, fCapMat, fairyPts.length);
      const fColors = [0x9272b0, 0xdfd0b4, 0x7d659c, 0xc9ab82, 0xa88bc2, 0xe8dfd1];

      fairyPts.forEach(([x, z, s], i) => {
        mTmpEuler.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.24);
        mTmpTilt.setFromEuler(mTmpEuler);
        const hScale = s * (0.9 + rand() * 0.35);
        dummy.position.set(x, GROUND_Y - 0.01 * s, z);
        dummy.quaternion.copy(mTmpTilt);
        dummy.scale.set(s, hScale, s);
        dummy.updateMatrix();
        fStems.setMatrixAt(i, dummy.matrix);

        mTmpOffset.set(0, 0.425 * hScale, 0).applyQuaternion(mTmpTilt);
        dummy.position.set(x + mTmpOffset.x, GROUND_Y - 0.01 * s + mTmpOffset.y, z + mTmpOffset.z);
        dummy.quaternion.copy(mTmpTilt);
        dummy.scale.set(s * (0.95 + rand() * 0.28), s * (0.85 + rand() * 0.3), s * (0.95 + rand() * 0.28));
        dummy.updateMatrix();
        fCaps.setMatrixAt(i, dummy.matrix);
        tint.setHex(fColors[i % fColors.length]);
        fCaps.setColorAt(i, tint);
      });
      for (const im of [fStems, fCaps]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.shadowObj(im, true, true);
        this.group.add(im);
      }
    }

    // 4b. Layered Rounded Fairy-Tale Bushes & Berry Shrubs framing the entire viewport & board perimeter
    const bushCoords: Array<[number, number, number]> = [];
    const maxBushes = this.isMobile ? 68 : 108;
    // Hand-placed hero cottage garden, outhouse flank, wishing well, and board-perimeter bushes
    const seededBushes: Array<[number, number, number]> = [
      // Cottage, outhouse & well framing
      [-6.5, -10.8, 0.56],
      [-10.4, -10.6, 0.62],
      [-8.8, -8.3, 0.44],
      [6.55, -10.6, 0.5],
      [4.25, -10.6, 0.48],
      [9.95, -10.4, 0.62],
      [7.4, -12.1, 0.58],
      // Left & right flanks tightly hugging outside the piece reserves
      [-7.25, 3.6, 0.48],
      [-7.6, 1.8, 0.52],
      [-7.3, -0.4, 0.44],
      [-7.55, -2.7, 0.48],
      [-8.4, 4.7, 0.56],
      [-6.8, 5.4, 0.44],
      [-8.9, 1.5, 0.58],
      [-8.6, -4.6, 0.52],
      [7.25, 3.2, 0.46],
      [7.5, 1.1, 0.5],
      [7.35, -1.2, 0.45],
      [7.7, -3.2, 0.5],
      [8.8, -1.5, 0.54],
      [8.3, 4.5, 0.44],
      [6.95, 5.3, 0.4],
      // Low sculpted shrubs along front corners & gentle foreground edge (never hides board surface y=0.36!)
      [-5.25, 5.45, 0.34],
      [-3.5, 5.7, 0.28],
      [-1.7, 5.85, 0.26],
      [1.8, 5.82, 0.26],
      [3.65, 5.65, 0.29],
      [5.35, 5.38, 0.33],
      [-6.15, 6.45, 0.38],
      [6.2, 6.35, 0.36],
      // Back-corner framing flanking the dwarf lineup
      [-6.1, -6.2, 0.46],
      [-6.95, -5.2, 0.42],
      [6.1, -6.2, 0.46],
      [6.95, -5.1, 0.42],
    ];
    for (const sb of seededBushes) bushCoords.push(sb);
    // Mid-distance lush flanking bushes around the board viewport (all sides except direct board/reserves/lineup)
    for (let attempt = 0; attempt < 680 && bushCoords.length < Math.floor(maxBushes * 0.72); attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 6.9 + rand() * 5.8;
      const x = Math.cos(ang) * dist * 1.14;
      const z = Math.sin(ang) * dist;
      if (this.isBlockedForGroundCover(x, z)) continue;
      if (z > 4.6 && z < 7.8 && Math.abs(x) < 5.0) continue; // keep direct front camera sightline low
      if (z > 6.8 && Math.abs(x) < 6.4) continue;
      if (bushCoords.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 1.15)) continue;
      const frontLow = z > 4.6 ? 0.26 + rand() * 0.14 : 0.38 + rand() * 0.36;
      bushCoords.push([x, z, frontLow]);
    }
    for (let attempt = 0; attempt < 520 && bushCoords.length < maxBushes; attempt++) {
      const ang = Math.PI * (0.0 + rand() * 1.0);
      const dist = 7.4 + rand() * 10.6;
      const x = Math.cos(ang) * dist * 1.15;
      const z = -Math.sin(ang) * dist + 3.2;
      if (this.isBlockedForTallProps(x, z, 0.24)) continue;
      if (bushCoords.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 1.2)) continue;
      bushCoords.push([x, z, 0.42 + rand() * 0.44]);
    }
    if (bushCoords.length > 0) {
      // Sculpted multi-lobed shrub crowns (3 distinct botanical leaf textures + visible inner woody twigs + leaf sprays!)
      const bushGeoA = this.createOrganicCrownGeometry(42.5, this.isMobile ? 2 : 2, true);
      const bushGeoB = this.createOrganicCrownGeometry(71.3, 2, true);
      const bushTwigGeo = this.createBranchClusterGeometry([
        { pts: [[0, 0.0, 0], [0.22, 0.36, 0.14], [0.46, 0.68, 0.24]], r0: 0.055, r1: 0.018 },
        { pts: [[0, 0.0, 0], [-0.26, 0.38, 0.18], [-0.52, 0.72, 0.28]], r0: 0.052, r1: 0.016 },
        { pts: [[0, 0.0, 0], [0.06, 0.42, -0.22], [0.16, 0.84, -0.44]], r0: 0.05, r1: 0.015 },
        { pts: [[0, 0.0, 0], [-0.14, 0.32, -0.26], [-0.34, 0.64, -0.52]], r0: 0.048, r1: 0.016 },
        { pts: [[0.18, 0.28, 0.1], [0.58, 0.48, -0.18], [0.92, 0.6, -0.34]], r0: 0.036, r1: 0.012 },
      ]);
      const bushSprayGeo = this.createLeafSprayCardGeometry(0.92, 0.86);

      const bushMats = [
        this.applyWindSway(
          this.trackDewMat(this.mat(0xffffff, 0.9, {
            map: this.bushLeafTexPair.map,
            bumpMap: this.bushLeafTexPair.bumpMap,
            bumpScale: 0.3,
            vertexColors: true,
            sheen: 0.18,
            sheenColor: 0x8db264,
          })),
          0.052,
          0.58,
          1.35
        ),
        this.applyWindSway(
          this.trackDewMat(this.mat(0xffffff, 0.9, {
            map: this.oakLeafTexPair.map,
            bumpMap: this.oakLeafTexPair.bumpMap,
            bumpScale: 0.28,
            vertexColors: true,
            sheen: 0.16,
            sheenColor: 0x99b368,
          })),
          0.052,
          0.58,
          1.35
        ),
        this.applyWindSway(
          this.trackDewMat(this.mat(0xffffff, 0.88, {
            map: this.birchLeafTexPair.map,
            bumpMap: this.birchLeafTexPair.bumpMap,
            bumpScale: 0.26,
            vertexColors: true,
            sheen: 0.2,
            sheenColor: 0xb0c86d,
          })),
          0.052,
          0.58,
          1.35
        ),
      ];
      const bushSprayMat = this.applyWindSway(
        this.trackDewMat(this.mat(0xffffff, 0.88, {
          map: this.bushSprayTex,
          alphaTest: 0.45,
          side: THREE.DoubleSide,
        })),
        0.052,
        0.58,
        1.35
      );

      const bushTwigs = new THREE.InstancedMesh(bushTwigGeo, trunkMat, bushCoords.length);
      const sprayCount = bushCoords.length * (this.isMobile ? 2 : 3);
      const bushSprays = new THREE.InstancedMesh(bushSprayGeo, bushSprayMat, sprayCount);
      const berryCount = Math.floor(bushCoords.length * 0.68) * 4;
      const berries = new THREE.InstancedMesh(
        this.trackGeo(new THREE.SphereGeometry(0.052, 6, 5)),
        this.applyWindSway(this.mat(0xffffff, 0.42), 0.052, 0.58, 1.35),
        berryCount
      );

      const { petalGeo: bushBlossomPetalGeo, centerGeo: bushBlossomCenterGeo } = this.createBlossomClusterGeometries();
      const bushBlossomPetalMat = this.applyWindSway(
        this.mat(0xffffff, 0.72, { sheen: 0.25, sheenColor: 0xffeef4 }),
        0.052,
        0.58,
        1.35
      );
      const bushBlossomCenterMat = this.applyWindSway(this.mat(0xf2ba38, 0.65), 0.052, 0.58, 1.35);
      const bushMaxBlooms = bushCoords.length * (this.isMobile ? 4 : 6);
      const bushBlossomPetals = new THREE.InstancedMesh(bushBlossomPetalGeo, bushBlossomPetalMat, bushMaxBlooms);
      const bushBlossomCenters = new THREE.InstancedMesh(bushBlossomCenterGeo, bushBlossomCenterMat, bushMaxBlooms);
      const bushBlossomColors = [0xf28db2, 0xfff8ec, 0xfde49b, 0xd4b5f5, 0xf9becd];
      let bblI = 0;

      // Group bushes into 3 buckets by botanical leaf texture
      const buckets: Array<Array<[number, number, number, number]>> = [[], [], []];
      bushCoords.forEach(([x, z, s], i) => {
        this.pushDewAnchor(
          x + (rand() - 0.5) * 0.9 * s,
          GROUND_Y + (0.45 + rand() * 0.38) * s,
          z + (rand() - 0.5) * 0.9 * s
        );
        buckets[i % 3].push([x, z, s, i]);
      });

      const bushColors = [0x3a662e, 0x4b7836, 0x5c893e, 0x2f5626, 0x6b8f42, 0x456e32];
      const berryColors = [0xd63638, 0xe66a35, 0xe84d72, 0xc72b34];
      let bi = 0;
      let bsi = 0;
      const spraysPerBush = this.isMobile ? 2 : 3;

      buckets.forEach((items, matIdx) => {
        if (items.length === 0) return;
        const bMain = new THREE.InstancedMesh(matIdx === 1 ? bushGeoB : bushGeoA, bushMats[matIdx], items.length);
        const bSideA = new THREE.InstancedMesh(bushGeoB, bushMats[matIdx], items.length);
        const bSideB = new THREE.InstancedMesh(bushGeoA, bushMats[matIdx], items.length);

        items.forEach(([x, z, s, i], localIdx) => {
          const yaw = rand() * Math.PI * 2;
          const baseCol = bushColors[i % bushColors.length];

          // Visible inner woody twigs radiating from ground beneath and peeking out through crevices
          dummy.position.set(x, GROUND_Y - 0.02, z);
          dummy.rotation.set(0, yaw + 0.4, 0);
          dummy.scale.set(s * 1.12, s * 1.08, s * 1.12);
          dummy.updateMatrix();
          bushTwigs.setMatrixAt(i, dummy.matrix);

          dummy.position.set(x, GROUND_Y + s * 0.42, z);
          dummy.rotation.set((rand() - 0.5) * 0.24, yaw, (rand() - 0.5) * 0.24);
          dummy.scale.set(s * 1.22, s * 0.84, s * 1.08);
          dummy.updateMatrix();
          bMain.setMatrixAt(localIdx, dummy.matrix);
          tint.setHex(baseCol).multiplyScalar(0.94 + rand() * 0.16);
          bMain.setColorAt(localIdx, tint);

          const ox = Math.cos(yaw) * s * 0.64;
          const oz = Math.sin(yaw) * s * 0.64;
          dummy.position.set(x + ox, GROUND_Y + s * 0.34, z + oz);
          dummy.rotation.set((rand() - 0.5) * 0.2, yaw + 1.1, (rand() - 0.5) * 0.2);
          dummy.scale.set(s * 0.86, s * 0.66, s * 0.8);
          dummy.updateMatrix();
          bSideA.setMatrixAt(localIdx, dummy.matrix);
          tint.setHex(baseCol).multiplyScalar(0.86 + rand() * 0.16);
          bSideA.setColorAt(localIdx, tint);

          dummy.position.set(x - ox * 0.82, GROUND_Y + s * 0.38, z - oz * 0.82);
          dummy.rotation.set((rand() - 0.5) * 0.2, yaw + 2.4, (rand() - 0.5) * 0.2);
          dummy.scale.set(s * 0.78, s * 0.62, s * 0.74);
          dummy.updateMatrix();
          bSideB.setMatrixAt(localIdx, dummy.matrix);
          tint.setHex(baseCol).multiplyScalar(1.04 + rand() * 0.14);
          bSideB.setColorAt(localIdx, tint);

          // Alpha-cutout leaf spray fringe cards breaking up rounded silhouettes
          for (let k = 0; k < spraysPerBush; k++) {
            const sa = yaw + (k / spraysPerBush) * Math.PI * 2 + rand() * 0.5;
            dummy.position.set(
              x + Math.cos(sa) * s * 0.62,
              GROUND_Y + s * (0.48 + rand() * 0.24),
              z + Math.sin(sa) * s * 0.62
            );
            dummy.rotation.set(0.28 + rand() * 0.22, -sa + Math.PI * 0.5, (rand() - 0.5) * 0.4);
            dummy.scale.setScalar(s * (0.95 + rand() * 0.25));
            dummy.updateMatrix();
            bushSprays.setMatrixAt(bsi, dummy.matrix);
            tint.setHex(baseCol).multiplyScalar(1.08 + rand() * 0.12);
            bushSprays.setColorAt(bsi, tint);
            bsi++;
          }

          // Scatter cheerful woodland berries on ~65% of the shrubs
          if (bi + 4 <= berryCount && i % 3 !== 2) {
            const bCol = berryColors[i % berryColors.length];
            for (let k = 0; k < 4; k++) {
              const ba = yaw + (k / 4) * Math.PI * 2 + rand() * 0.4;
              dummy.position.set(
                x + Math.cos(ba) * s * (0.68 + rand() * 0.28),
                GROUND_Y + s * (0.34 + rand() * 0.38),
                z + Math.sin(ba) * s * (0.62 + rand() * 0.28)
              );
              dummy.rotation.set(0, 0, 0);
              dummy.scale.setScalar(0.85 + rand() * 0.45);
              dummy.updateMatrix();
              berries.setMatrixAt(bi, dummy.matrix);
              tint.setHex(bCol);
              berries.setColorAt(bi, tint);
              bi++;
            }
          }

          // Flowering hawthorn/wild-rose blossoms on berry-free bushes & accents on select others
          const bushBloomCount = i % 3 === 2 ? (this.isMobile ? 4 : 6) : i % 3 === 0 ? (this.isMobile ? 2 : 3) : 0;
          if (bushBloomCount > 0) {
            const bHex = bushBlossomColors[i % bushBlossomColors.length];
            for (let k = 0; k < bushBloomCount && bblI < bushMaxBlooms; k++) {
              const ba = yaw + (k / bushBloomCount) * Math.PI * 2 + rand() * 0.5;
              const br = s * (0.48 + rand() * 0.52);
              const bh = s * (0.58 + rand() * 0.42);
              dummy.position.set(x + Math.cos(ba) * br, GROUND_Y + bh, z + Math.sin(ba) * br);
              dummy.rotation.set(
                Math.sin(ba) * 0.55 + (rand() - 0.5) * 0.25,
                rand() * Math.PI * 2,
                -Math.cos(ba) * 0.55 + (rand() - 0.5) * 0.25
              );
              dummy.scale.setScalar(s * (0.85 + rand() * 0.42));
              dummy.updateMatrix();
              bushBlossomPetals.setMatrixAt(bblI, dummy.matrix);
              bushBlossomCenters.setMatrixAt(bblI, dummy.matrix);
              tint.setHex(bHex).multiplyScalar(0.94 + rand() * 0.14);
              bushBlossomPetals.setColorAt(bblI, tint);
              bblI++;
            }
          }
        });

        for (const im of [bMain, bSideA, bSideB]) {
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.computeBoundingSphere();
          this.shadowObj(im, true, true);
          this.group.add(im);
        }
      });

      berries.count = bi;
      bushSprays.count = bsi;
      bushBlossomPetals.count = bblI;
      bushBlossomCenters.count = bblI;
      for (const im of [bushTwigs, bushSprays, berries, bushBlossomPetals, bushBlossomCenters]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.shadowObj(im, im === bushTwigs, true);
        this.group.add(im);
      }
    }

    // 5. Multi-Blade Curved Grass Tufts (~80% clearing feel leaving earthy patches & stones visible)
    const grassPts: Array<[number, number, number]> = [];
    const maxGrass = this.isMobile ? 1020 : 1780;

    // (a) Grass collar hugging the outer board perimeter with natural bare soil breaks
    const collarCount = this.isMobile ? 280 : 520;
    for (let attempt = 0; attempt < collarCount * 4 && grassPts.length < collarCount; attempt++) {
      const edge = attempt % 4;
      let gx = 0;
      let gz = 0;
      if (edge === 0) {
        // Front edge hugging directly in front of the wooden frame
        gx = (rand() - 0.5) * 14.8;
        gz = 4.72 + rand() * 2.4;
      } else if (edge === 1) {
        // Left flank right outside the piece reserve lane
        gx = -(6.48 + rand() * 3.8);
        gz = (rand() - 0.5) * 12.6;
      } else if (edge === 2) {
        // Right flank right outside the piece reserve lane
        gx = 6.48 + rand() * 3.8;
        gz = (rand() - 0.5) * 12.6;
      } else {
        // Back corners flanking Snow White & the dwarfs
        gx = (rand() < 0.5 ? -1 : 1) * (4.95 + rand() * 5.2);
        gz = -(4.75 + rand() * 3.4);
      }
      if (this.isBlockedForGroundCover(gx, gz)) continue;
      // Shorter delicate blades right up against the frame, taller lush clumps slightly further out
      const nearFront = gz > 4.7 && gz < 5.5 && Math.abs(gx) < 5.0;
      grassPts.push([gx, gz, nearFront ? 0.5 + rand() * 0.42 : 0.68 + rand() * 0.88]);
    }

    // (b) Tuck extra lush grass tufts tightly around every single bush & shrub
    for (let i = 0; i < bushCoords.length && grassPts.length < maxGrass * 0.52; i++) {
      const [bx, bz, bs] = bushCoords[i];
      for (let g = 0; g < 4; g++) {
        const ga = rand() * Math.PI * 2;
        const gx = bx + Math.cos(ga) * (bs * 0.85 + 0.14 + rand() * 0.36);
        const gz = bz + Math.sin(ga) * (bs * 0.85 + 0.14 + rand() * 0.36);
        if (!this.isBlockedForGroundCover(gx, gz)) {
          grassPts.push([gx, gz, 0.58 + rand() * 0.8]);
        }
      }
    }

    // (c) Tuck extra lush grass tufts tightly around mossy boulders
    for (let i = 0; i < boulderCoords.length && grassPts.length < maxGrass * 0.64; i++) {
      const [bx, bz, bs] = boulderCoords[i];
      for (let g = 0; g < 3; g++) {
        const ga = rand() * Math.PI * 2;
        const gx = bx + Math.cos(ga) * (bs + 0.12 + rand() * 0.35);
        const gz = bz + Math.sin(ga) * (bs + 0.12 + rand() * 0.35);
        if (!this.isBlockedForGroundCover(gx, gz)) grassPts.push([gx, gz, 0.72 + rand() * 0.9]);
      }
    }

    // (d) Broad sweeping meadow fill across the whole visible clearing
    for (let attempt = 0; attempt < 4200 && grassPts.length < maxGrass; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 5.0 + rand() * 13.6;
      const x = Math.cos(ang) * dist * 1.16;
      const z = Math.sin(ang) * dist;
      if (this.isBlockedForGroundCover(x, z)) continue;
      grassPts.push([x, z, 0.58 + rand() * 1.05]);
    }
    if (grassPts.length > 0) {
      const tufts = new THREE.InstancedMesh(this.createGrassTuftGeometry(), grassMat, grassPts.length);
      const grassColors = [0x4c7a34, 0x3b612a, 0x628e3d, 0x325224, 0x7a9644, 0x547236, 0x8ea44c];
      grassPts.forEach(([x, z, s], i) => {
        dummy.position.set(x, GROUND_Y - 0.01, z);
        dummy.rotation.set((rand() - 0.5) * 0.16, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
        dummy.scale.set(s * (0.85 + rand() * 0.55), s * (0.72 + rand() * 0.65), s * (0.85 + rand() * 0.55));
        dummy.updateMatrix();
        tufts.setMatrixAt(i, dummy.matrix);
        tint.setHex(grassColors[i % grassColors.length]).multiplyScalar(0.84 + rand() * 0.32);
        tufts.setColorAt(i, tint);
        if (i % (this.isMobile ? 4 : 2) === 0) {
          this.pushDewAnchor(x, GROUND_Y + 0.14 + rand() * 0.18 * s, z);
        }
      });
      tufts.instanceMatrix.needsUpdate = true;
      if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
      tufts.computeBoundingSphere();
      this.shadowObj(tufts, false, true);
      this.group.add(tufts);
    }

    // 5b. Arching Woodland Fern Rosettes tucked beside board corners, bushes & mossy boulders
    const fernPts: Array<[number, number, number]> = [];
    const maxFerns = this.isMobile ? 98 : 168;
    for (let i = 0; i < bushCoords.length && fernPts.length < maxFerns * 0.5; i++) {
      const [bx, bz, bs] = bushCoords[i];
      const ang = rand() * Math.PI * 2;
      const fx = bx + Math.cos(ang) * (bs * 0.95 + 0.24);
      const fz = bz + Math.sin(ang) * (bs * 0.95 + 0.24);
      if (this.isBlockedForGroundCover(fx, fz)) continue;
      fernPts.push([fx, fz, 0.56 + rand() * 0.58]);
    }
    for (let i = 0; i < boulderCoords.length && fernPts.length < maxFerns * 0.72; i++) {
      const [bx, bz, bs] = boulderCoords[i];
      const ang = rand() * Math.PI * 2;
      const fx = bx + Math.cos(ang) * (bs + 0.35);
      const fz = bz + Math.sin(ang) * (bs + 0.35);
      if (this.isBlockedForGroundCover(fx, fz)) continue;
      fernPts.push([fx, fz, 0.72 + rand() * 0.68]);
    }
    for (let attempt = 0; attempt < 720 && fernPts.length < maxFerns; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 6.5 + rand() * 9.6;
      const x = Math.cos(ang) * dist * 1.14;
      const z = Math.sin(ang) * dist;
      if (this.isBlockedForGroundCover(x, z)) continue;
      fernPts.push([x, z, 0.62 + rand() * 0.72]);
    }
    if (fernPts.length > 0) {
      const ferns = new THREE.InstancedMesh(this.createFernRosetteGeometry(), fernMat, fernPts.length);
      const fernColors = [0x3c6b32, 0x4b7a38, 0x2f5a2c, 0x5c8942, 0x678f46];
      fernPts.forEach(([x, z, s], i) => {
        dummy.position.set(x, GROUND_Y + 0.01, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        ferns.setMatrixAt(i, dummy.matrix);
        tint.setHex(fernColors[i % fernColors.length]).multiplyScalar(0.86 + rand() * 0.28);
        ferns.setColorAt(i, tint);
        if (i % (this.isMobile ? 2 : 1) === 0) {
          this.pushDewAnchor(
            x + (rand() - 0.5) * 0.45 * s,
            GROUND_Y + 0.18 + rand() * 0.24 * s,
            z + (rand() - 0.5) * 0.45 * s
          );
        }
      });
      ferns.instanceMatrix.needsUpdate = true;
      if (ferns.instanceColor) ferns.instanceColor.needsUpdate = true;
      ferns.computeBoundingSphere();
      this.shadowObj(ferns, true, true);
      this.group.add(ferns);
    }

    // 6. Sculpted 3D Stemmed Wildflowers (6-petal cupped blossoms + golden pollen centers + stems + basal leaves!)
    const flowerPts: Array<[number, number, number]> = [];
    const maxFlowers = this.isMobile ? 140 : 240;
    // Create natural blooming meadow patches (clusters of 5–9 flowers around focal spots)
    const patchCenters: Array<[number, number]> = [
      [-6.8, -8.2],
      [-5.6, -9.2],
      [-9.4, -9.8],
      [6.2, -8.4],
      [4.5, -8.9],
      [7.8, -9.3],
      [-7.6, 2.2],
      [-8.2, -1.2],
      [8.2, -2.2],
      [7.8, 0.8],
      [-7.4, -5.0],
      [7.4, -5.2],
    ];
    for (const [cx, cz] of patchCenters) {
      const cnt = this.isMobile ? 5 : 8;
      for (let k = 0; k < cnt && flowerPts.length < maxFlowers; k++) {
        const a = rand() * Math.PI * 2;
        const r = 0.25 + rand() * 1.15;
        const fx = cx + Math.cos(a) * r;
        const fz = cz + Math.sin(a) * r;
        if (!this.isBlockedForGroundCover(fx, fz)) {
          flowerPts.push([fx, fz, 0.78 + rand() * 0.65]);
        }
      }
    }
    for (let attempt = 0; attempt < 960 && flowerPts.length < maxFlowers; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 6.2 + rand() * 10.6;
      const x = Math.cos(ang) * dist * 1.14;
      const z = Math.sin(ang) * dist;
      if (this.isBlockedForGroundCover(x, z)) continue;
      flowerPts.push([x, z, 0.7 + rand() * 0.72]);
    }
    if (flowerPts.length > 0) {
      const stemGeo = this.trackGeo(new THREE.CylinderGeometry(0.014, 0.02, 1.0, 5));
      stemGeo.translate(0, 0.5, 0);
      const leafGeo = this.trackGeo(new THREE.ConeGeometry(0.045, 0.14, 4));
      leafGeo.rotateX(Math.PI * 0.42);
      const corollaGeo = this.createFlowerCorollaGeometry();
      const centerGeo = this.trackGeo(new THREE.SphereGeometry(0.046, 7, 6));

      const stemMat = this.mat(0x416b2d, 0.9);
      const petalMat = this.mat(0xffffff, 0.76, { side: THREE.DoubleSide });
      const centerMat = this.mat(0xffffff, 0.72);

      const stems = new THREE.InstancedMesh(stemGeo, stemMat, flowerPts.length);
      const leaves = new THREE.InstancedMesh(leafGeo, stemMat, flowerPts.length);
      const petals = new THREE.InstancedMesh(corollaGeo, petalMat, flowerPts.length);
      const centers = new THREE.InstancedMesh(centerGeo, centerMat, flowerPts.length);

      const petalColors = [
        0xfbf6ea, // meadow daisy white
        0xf7de6c, // sunny buttercup
        0xee8ca8, // wild rose pink
        0x94bff2, // twilight bluebell
        0xc79be8, // forest lavender
        0xf28d6b, // warm coral poppy
      ];
      const centerColors = [0xe8aa2e, 0xd47820, 0xf2c94c];

      flowerPts.forEach(([x, z, s], i) => {
        const stemH = 0.24 * s + rand() * 0.14;
        const tiltX = (rand() - 0.5) * 0.24;
        const tiltZ = (rand() - 0.5) * 0.24;
        const yaw = rand() * Math.PI * 2;

        // Grounded stem
        dummy.position.set(x, GROUND_Y, z);
        dummy.rotation.set(tiltX, yaw, tiltZ);
        dummy.scale.set(s * 0.9, stemH, s * 0.9);
        dummy.updateMatrix();
        stems.setMatrixAt(i, dummy.matrix);

        // Little angled basal leaf sticking off stem
        dummy.position.set(x + Math.cos(yaw) * 0.04 * s, GROUND_Y + stemH * 0.36, z + Math.sin(yaw) * 0.04 * s);
        dummy.rotation.set(0.25, yaw + 1.2, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);

        // Blossom top position matching gentle stem tilt
        const topX = x + Math.sin(tiltZ) * stemH * 0.65;
        const topZ = z + Math.sin(tiltX) * stemH * 0.65;
        const topY = GROUND_Y + stemH;

        dummy.position.set(topX, topY, topZ);
        dummy.rotation.set(tiltX * 0.8 + 0.18, yaw, tiltZ * 0.8);
        dummy.scale.setScalar(s * (0.85 + rand() * 0.45));
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
        tint.setHex(petalColors[i % petalColors.length]);
        petals.setColorAt(i, tint);

        dummy.position.set(topX, topY + 0.025 * s, topZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s, s * 0.68, s);
        dummy.updateMatrix();
        centers.setMatrixAt(i, dummy.matrix);
        tint.setHex(centerColors[i % centerColors.length]);
        centers.setColorAt(i, tint);
      });

      for (const im of [stems, leaves, petals, centers]) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.group.add(im);
      }
    }
  }

  /**
   * Sculptural hero oak/beech framing trees around the left, right, and rear outer corners
   * whose curved boughs and trailing mossy canopy puffs lean inward to frame the edges of the
   * viewport without ever occluding the board, pieces, dwarfs, Snow White, or side camera preset.
   */
  private buildFramingTrees(): void {
    const rand = mulberry32(20260404);
    const trunkMat = this.mat(0xffffff, 0.94, {
      map: this.barkTexPair.map,
      bumpMap: this.barkTexPair.bumpMap,
      bumpScale: 0.3,
    });
    const vineMat = this.mat(0x52753b, 0.95, {
      map: this.foliageTexPair.map,
      bumpMap: this.foliageTexPair.bumpMap,
      bumpScale: 0.14,
      sheen: 0.14,
      sheenColor: 0x8ca860,
    });
    const leafColors = [0x3d6630, 0x4f7836, 0x678f3e, 0x35592b, 0x7b9844, 0x567035];
    const leafMats = leafColors.map((hex, i) => {
      const texPair = i % 2 === 0 ? this.oakLeafTexPair : this.birchLeafTexPair;
      return this.trackDewMat(this.mat(hex, 0.92, {
        map: texPair.map,
        bumpMap: texPair.bumpMap,
        bumpScale: 0.44,
        vertexColors: true,
        sheen: 0.16,
        sheenColor: i % 2 === 0 ? 0x99b368 : 0xb0c86d,
      }));
    });
    const sprayMats = leafColors.map((hex, i) =>
      this.trackDewMat(this.mat(hex, 0.88, {
        map: i % 2 === 0 ? this.oakSprayTex : this.birchSprayTex,
        alphaTest: 0.44,
        side: THREE.DoubleSide,
      }))
    );
    const clusterGeoA = this.createOrganicCrownGeometry(31.7, this.isMobile ? 2 : 3, true);
    const clusterGeoB = this.createOrganicCrownGeometry(58.9, this.isMobile ? 2 : 3, true);
    const clusterGeoC = this.createOrganicCrownGeometry(91.3, 2, true);
    const clusterGeos = [clusterGeoA, clusterGeoB, clusterGeoC];
    const framingSprayGeo = this.createLeafSprayCardGeometry(1.08, 1.04);
    const { petalGeo: fBlossomPetalGeo, centerGeo: fBlossomCenterGeo } = this.createBlossomClusterGeometries();
    const fBlossomCenterMat = this.mat(0xf2ba38, 0.65);
    const fBlossomMats = [0xf7b6c8, 0xfff5e6, 0xfad4df, 0xfbcc9c].map((hex) =>
      this.mat(hex, 0.72, { sheen: 0.22, sheenColor: 0xffeef4 })
    );
    const vineGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 1.0, 6));
    vineGeo.translate(0, -0.5, 0);

    interface FramingSpec {
      base: [number, number];
      leanTo: [number, number, number];
      rBase: number;
      boughs: Array<{
        pts: Array<[number, number, number]>;
        r0: number;
        r1: number;
        puffs: Array<[number, number, number, number]>;
        vines?: number;
        nestAt?: [number, number, number];
        skipSubTwigs?: boolean;
      }>;
    }

    // Carefully placed outside board/reserves/characters and clear of side camera (9.6, 7.6, 6.8)
    const specs: FramingSpec[] = [
      // Left-front sweeping oak framing the mid-left and upper-left edges (lifted to keep woodpecker trunk clearly visible)
      {
        base: [-8.75, 2.35],
        leanTo: [-7.9, 5.75, 1.65],
        rBase: 0.56,
        boughs: [
          {
            // Lowest close-up branch: swept far outward-left so its leaves sit cleanly off to the left of the woodpecker
            pts: [
              [-8.1, 4.18, 1.9],
              [-10.85, 4.18, 2.15],
              [-12.15, 3.82, 2.3],
            ],
            r0: 0.2,
            r1: 0.06,
            puffs: [
              [-11.35, 4.15, 2.2, 0.8],
              [-12.25, 3.82, 2.35, 0.76],
            ],
            vines: 0,
            skipSubTwigs: true,
          },
          {
            pts: [
              [-7.94, 5.5, 1.7],
              [-7.3, 6.65, 1.4],
              [-6.65, 6.65, 1.15],
            ],
            r0: 0.22,
            r1: 0.07,
            puffs: [
              [-7.3, 6.75, 1.4, 1.08],
              [-6.65, 6.65, 1.15, 0.84],
              [-8.15, 6.55, 1.9, 0.72],
            ],
            vines: 0,
            skipSubTwigs: true,
          },
        ],
      },
      // Left-mid tall sentinel framing upper-left corner & overhanging edge
      {
        base: [-9.2, -1.65],
        leanTo: [-8.1, 5.8, -1.9],
        rBase: 0.62,
        boughs: [
          {
            // Lowest branch on LeftMid: swept outward-left so its lowest leaf sits left of the trunk
            pts: [
              [-8.22, 5.15, -1.84],
              [-9.75, 5.55, -2.0],
              [-10.95, 5.25, -2.1],
            ],
            r0: 0.23,
            r1: 0.07,
            puffs: [
              [-9.75, 5.65, -2.0, 1.12],
              [-10.85, 5.3, -2.1, 0.9],
              [-9.35, 5.35, -2.4, 0.78],
            ],
            vines: 0,
            skipSubTwigs: true,
          },
          {
            pts: [
              [-8.14, 5.65, -1.88],
              [-7.5, 6.55, -1.1],
              [-6.75, 6.45, -0.35],
            ],
            r0: 0.2,
            r1: 0.07,
            puffs: [
              [-7.5, 6.65, -1.1, 1.14],
              [-6.75, 6.45, -0.35, 0.88],
            ],
            vines: 0,
            skipSubTwigs: true,
          },
        ],
      },
      // Right-mid sweeping oak framing the right & upper-right edges (clear of side preset camera!)
      {
        base: [9.35, -0.45],
        leanTo: [8.25, 5.15, -0.95],
        rBase: 0.58,
        boughs: [
          {
            pts: [
              [8.55, 3.5, -0.7],
              [7.8, 3.7, -0.35],
              [7.2, 3.1, 0.1],
            ],
            r0: 0.2,
            r1: 0.06,
            puffs: [
              [7.6, 3.45, -0.2, 1.02],
              [7.15, 2.9, 0.35, 0.82],
              [8.05, 2.85, 0.65, 0.8],
            ],
            vines: 3,
          },
          {
            pts: [
              [8.25, 4.9, -0.95],
              [7.2, 5.15, -1.5],
              [6.25, 4.7, -2.05],
            ],
            r0: 0.22,
            r1: 0.07,
            puffs: [
              [7.25, 5.2, -1.4, 1.24],
              [6.35, 4.75, -1.95, 0.96],
              [6.85, 4.35, -1.25, 0.82],
            ],
            vines: 4,
          },
        ],
      },
      // Upper-right back corner arch oak beside the wishing well
      {
        base: [8.9, -4.95],
        leanTo: [7.85, 5.35, -4.6],
        rBase: 0.56,
        boughs: [
          {
            pts: [
              [8.0, 4.2, -4.7],
              [7.0, 4.35, -4.3],
              [6.25, 3.85, -4.1],
            ],
            r0: 0.2,
            r1: 0.06,
            puffs: [
              [7.1, 4.4, -4.35, 1.15],
              [6.35, 3.9, -4.15, 0.92],
              [7.55, 4.95, -4.85, 1.18],
            ],
            vines: 3,
          },
        ],
      },
      // Upper-left back corner arch oak framing Snow White & the cottage softly
      {
        base: [-8.65, -5.65],
        leanTo: [-7.55, 5.45, -5.25],
        rBase: 0.58,
        boughs: [
          {
            // Lowest branch on LeftBack: swept outward-left so its lowest leaf never blocks the woodpecker
            pts: [
              [-7.69, 4.66, -5.28],
              [-9.15, 4.88, -5.1],
              [-10.25, 4.5, -4.9],
            ],
            r0: 0.2,
            r1: 0.06,
            puffs: [
              [-9.15, 4.95, -5.1, 1.08],
              [-10.15, 4.55, -4.9, 0.84],
              [-8.65, 5.55, -5.45, 1.12],
            ],
            vines: 0,
            skipSubTwigs: true,
          },
        ],
      },
      // Right-lower sweeping oak framing the lower-right zoomed-out edge with a cozy bird nest
      {
        base: [10.65, 5.85],
        leanTo: [9.35, 5.15, 4.95],
        rBase: 0.56,
        boughs: [
          {
            // Main lower-right visible branch holding the bird nest in clear open view from above
            pts: [
              [9.85, 3.05, 5.35],
              [8.35, 3.32, 4.75],
              [6.75, 3.05, 4.35],
            ],
            r0: 0.21,
            r1: 0.065,
            puffs: [
              [9.15, 3.55, 5.35, 1.05],
              [6.55, 2.95, 4.55, 0.72],
            ],
            vines: 3,
            nestAt: [7.68, 3.28, 4.55],
          },
          {
            // Second fanning lower-right bough for richer silhouette when zoomed out
            pts: [
              [9.55, 3.95, 5.1],
              [8.25, 4.25, 5.85],
              [7.05, 3.85, 6.25],
            ],
            r0: 0.17,
            r1: 0.05,
            puffs: [
              [8.45, 4.45, 5.95, 0.96],
              [7.15, 3.85, 6.3, 0.84],
            ],
            vines: 3,
          },
          {
            // Upper-outer sweeping limb tying back into the right-side woodland canopy
            pts: [
              [9.35, 4.9, 4.95],
              [8.25, 5.2, 4.0],
              [7.45, 4.85, 3.35],
            ],
            r0: 0.19,
            r1: 0.06,
            puffs: [
              [8.35, 5.25, 4.05, 1.1],
              [7.55, 4.85, 3.35, 0.86],
            ],
            vines: 2,
          },
        ],
      },
    ];

    const rootGeo = this.createTaperedBranchGeometry(
      [new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(0.45, 0.16, 0), new THREE.Vector3(0.95, -0.08, 0)],
      0.22,
      0.06,
      7,
      6
    );

    specs.forEach((spec, idx) => {
      const treeGrp = new THREE.Group();
      const [bx, bz] = spec.base;
      const [lx, ly, lz] = spec.leanTo;

      // Gently curved gnarled trunk
      const midX = THREE.MathUtils.lerp(bx, lx, 0.42) + (bx < 0 ? 0.15 : -0.15);
      const midZ = THREE.MathUtils.lerp(bz, lz, 0.48) + 0.12;
      const trunkGeo = this.createTaperedBranchGeometry(
        [
          new THREE.Vector3(bx, GROUND_Y - 0.15, bz),
          new THREE.Vector3(midX, ly * 0.48, midZ),
          new THREE.Vector3(lx, ly, lz),
        ],
        spec.rBase,
        spec.rBase * 0.36,
        14,
        8
      );
      treeGrp.add(this.shadowObj(new THREE.Mesh(trunkGeo, trunkMat), true, true));

      // Buttress surface roots gripping the mossy floor
      for (let r = 0; r < 4; r++) {
        const root = this.shadowObj(new THREE.Mesh(rootGeo, trunkMat), true, true);
        root.position.set(bx, GROUND_Y, bz);
        root.rotation.y = (r / 4) * Math.PI * 2 + idx * 0.65;
        root.scale.setScalar(0.85 + rand() * 0.4);
        treeGrp.add(root);
      }

      // Upper crown cap puffs resting on top of trunk with varied leaf textures, organic silhouettes & exposed fine twigs
      for (let c = 0; c < 3; c++) {
        const matIdx = (idx * 2 + c) % leafMats.length;
        const puff = this.shadowObj(
          new THREE.Mesh(clusterGeos[(idx + c) % clusterGeos.length], leafMats[matIdx]),
          true,
          true
        );
        const pxC = lx + (c - 1) * 0.62;
        const pyC = ly + 0.25 + (c === 1 ? 0.44 : 0);
        const pzC = lz + (rand() - 0.5) * 0.68;
        puff.position.set(pxC, pyC, pzC);
        puff.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
        const s = 1.04 + rand() * 0.44;
        puff.scale.set(s * 1.16, s * 0.72, s * 1.04);
        treeGrp.add(puff);

        // Exposed small fork twig + finer sub-twig peeking out from beneath & between crown puffs
        const tipX = pxC + (c - 1) * 0.52;
        const tipY = pyC + 0.14;
        const tipZ = pzC + (c === 1 ? 0.36 : -0.32);
        const forkTwig = this.createTaperedBranchGeometry(
          [
            new THREE.Vector3(lx, ly - 0.12, lz),
            new THREE.Vector3(pxC * 0.5 + lx * 0.5, pyC - 0.14, pzC * 0.5 + lz * 0.5),
            new THREE.Vector3(tipX, tipY, tipZ),
          ],
          0.12,
          0.028,
          6,
          5
        );
        treeGrp.add(this.shadowObj(new THREE.Mesh(forkTwig, trunkMat), true, true));

        const fineTwig = this.createTaperedBranchGeometry(
          [
            new THREE.Vector3(pxC * 0.65 + lx * 0.35, pyC - 0.04, pzC * 0.65 + lz * 0.35),
            new THREE.Vector3(tipX + (rand() - 0.5) * 0.38, tipY + 0.26, tipZ + (rand() - 0.5) * 0.36),
          ],
          0.042,
          0.014,
          5,
          4
        );
        treeGrp.add(this.shadowObj(new THREE.Mesh(fineTwig, trunkMat), true, true));
      }

      // Sweeping inward boughs + forked sub-twigs + sculpted leafy clusters + alpha-cutout edge sprays + vines
      spec.boughs.forEach((b, bIdx) => {
        const pivot = new THREE.Group();
        const [px, py, pz] = b.pts[0];
        pivot.position.set(px, py, pz);

        const localPts = b.pts.map(([x, y, z]) => new THREE.Vector3(x - px, y - py, z - pz));
        const bGeo = this.createTaperedBranchGeometry(localPts, b.r0, b.r1, 12, 7);
        pivot.add(this.shadowObj(new THREE.Mesh(bGeo, trunkMat), true, true));

        // Add visible forked secondary twig off each major bough (unless suppressed to keep woodpecker view clear)
        if (!b.skipSubTwigs) {
          const midPt = localPts[Math.min(1, localPts.length - 1)];
          const tipPt = localPts[localPts.length - 1];
          for (const side of [-1, 1]) {
            const twigPts = [
              midPt.clone(),
              midPt.clone().lerp(tipPt, 0.55).add(new THREE.Vector3(side * 0.28, 0.14 + (side > 0 ? 0.12 : 0), side * -0.26)),
              tipPt.clone().add(new THREE.Vector3(side * 0.58, -0.05 + (side > 0 ? 0.18 : 0.04), side * -0.52)),
            ];
            const subTwigGeo = this.createTaperedBranchGeometry(twigPts, b.r0 * 0.44, 0.02, 7, 5);
            pivot.add(this.shadowObj(new THREE.Mesh(subTwigGeo, trunkMat), true, true));
          }
        }

        b.puffs.forEach(([fx, fy, fz, fs], pIdx) => {
          const matIdx = (idx * 2 + bIdx + pIdx) % leafMats.length;
          const leafMesh = this.shadowObj(
            new THREE.Mesh(clusterGeos[(idx + bIdx + pIdx) % clusterGeos.length], leafMats[matIdx]),
            true,
            true
          );
          const ox = fx - px;
          const oy = fy - py;
          const oz = fz - pz;
          leafMesh.position.set(ox, oy, oz);
          leafMesh.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
          leafMesh.scale.set(fs * 1.18, fs * 0.68, fs * 1.04);
          pivot.add(leafMesh);
          this.pushDewAnchor(fx + (rand() - 0.5) * 0.85 * fs, fy + 0.32 * fs, fz + (rand() - 0.5) * 0.85 * fs);

          // Delicate dark-bark twiglet peeking out from the canopy puff (skipped where woodpecker sightline stays open)
          if (!b.skipSubTwigs && !this.isMobile) {
            const ta = rand() * Math.PI * 2;
            const twigOut = this.createTaperedBranchGeometry(
              [
                new THREE.Vector3(ox, oy - fs * 0.16, oz),
                new THREE.Vector3(ox + Math.cos(ta) * fs * 0.92, oy + fs * 0.05, oz + Math.sin(ta) * fs * 0.86),
                new THREE.Vector3(ox + Math.cos(ta + 0.18) * fs * 1.38, oy + fs * 0.18, oz + Math.sin(ta + 0.18) * fs * 1.28),
              ],
              0.044,
              0.014,
              5,
              4
            );
            pivot.add(this.shadowObj(new THREE.Mesh(twigOut, trunkMat), true, true));
          }

          // Add feathery leaf-spray fringe cards around every canopy puff silhouette
          const sprayMat = sprayMats[matIdx];
          const cards = this.isMobile ? 2 : 4;
          for (let sc = 0; sc < cards; sc++) {
            const ang = (sc / cards) * Math.PI * 2 + rand() * 0.6;
            const spray = new THREE.Mesh(framingSprayGeo, sprayMat);
            spray.position.set(
              ox + Math.cos(ang) * fs * 0.88,
              oy - fs * 0.1 + rand() * 0.28,
              oz + Math.sin(ang) * fs * 0.82
            );
            spray.rotation.set(0.28 + rand() * 0.25, -ang + Math.PI * 0.5, (rand() - 0.5) * 0.45);
            spray.scale.setScalar(fs * (0.8 + rand() * 0.26));
            spray.renderOrder = 0;
            pivot.add(spray);
          }

          // Delicate storybook blossoms nestled on hero framing canopy puffs (away from bird nest center)
          const bCount = this.isMobile ? 2 : 4;
          const bMat = fBlossomMats[(idx + bIdx) % fBlossomMats.length];
          for (let bc = 0; bc < bCount; bc++) {
            const ang = (bc / bCount) * Math.PI * 2 + pIdx * 0.9 + rand() * 0.5;
            const bOx = ox + Math.cos(ang) * fs * (0.68 + rand() * 0.28);
            const bOy = oy + fs * (0.28 + rand() * 0.34);
            const bOz = oz + Math.sin(ang) * fs * (0.62 + rand() * 0.28);
            if (b.nestAt && Math.hypot(bOx - (b.nestAt[0] - px), bOz - (b.nestAt[2] - pz)) < 0.72) continue;
            const bScale = fs * (0.85 + rand() * 0.38);
            const petalMesh = new THREE.Mesh(fBlossomPetalGeo, bMat);
            const centerMesh = new THREE.Mesh(fBlossomCenterGeo, fBlossomCenterMat);
            petalMesh.position.set(bOx, bOy, bOz);
            centerMesh.position.set(bOx, bOy, bOz);
            const rx = Math.sin(ang) * 0.55 + (rand() - 0.5) * 0.2;
            const ry = rand() * Math.PI * 2;
            const rz = -Math.cos(ang) * 0.55 + (rand() - 0.5) * 0.2;
            petalMesh.rotation.set(rx, ry, rz);
            centerMesh.rotation.set(rx, ry, rz);
            petalMesh.scale.setScalar(bScale);
            centerMesh.scale.setScalar(bScale);
            pivot.add(petalMesh, centerMesh);
          }
        });

        // Trailing soft mossy tendrils hanging gracefully off the overarching limb
        const vineCount = b.vines ?? 0;
        for (let v = 0; v < vineCount; v++) {
          const pick = b.puffs[v % b.puffs.length];
          const vine = new THREE.Mesh(vineGeo, vineMat);
          vine.position.set(
            pick[0] - px + (rand() - 0.5) * 0.65,
            pick[1] - py - pick[3] * 0.25,
            pick[2] - pz + (rand() - 0.5) * 0.65
          );
          const vh = 0.62 + rand() * 0.72;
          vine.scale.set(0.65 + rand() * 0.45, vh, 0.65 + rand() * 0.45);
          pivot.add(vine);
        }

        // Cozy handcrafted bird nest with eggs, 2 nestlings & 3 perched songbirds on the right-lower bough
        if (b.nestAt) {
          this.buildBranchBirdNest(pivot, b.nestAt[0] - px, b.nestAt[1] - py, b.nestAt[2] - pz);
        }

        this.swayingBoughs.push({
          obj: pivot,
          baseRotZ: pivot.rotation.z,
          baseRotX: pivot.rotation.x,
          phase: idx * 1.3 + bIdx * 2.1,
          amp: 0.014 + rand() * 0.01,
        });
        treeGrp.add(pivot);
      });

      this.group.add(treeGrp);
    });
  }

  /**
   * Builds a woven twig & moss nest nestled on a lower-right framing bough with speckled eggs,
   * two bobbing nestlings, and three perched adult songbirds animated smoothly in update().
   */
  private buildBranchBirdNest(parent: THREE.Group, lx: number, ly: number, lz: number): void {
    const nestGroup = new THREE.Group();
    nestGroup.position.set(lx, ly, lz);

    const twigMat = this.mat(0x6e4c2e, 0.96);
    const twigDarkMat = this.mat(0x4f351e, 0.98);
    const mossMat = this.mat(0x5d823b, 0.94);
    const eggMat = this.mat(0xdcebf2, 0.55);
    const beakMat = this.mat(0xe69e35, 0.65);
    const darkMat = this.mat(0x1f1b18, 0.5);

    // Sculpted mossy fork twigs cradling the nest bowl
    const forkGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.045, 0.62, 6));
    const forkL = new THREE.Mesh(forkGeo, twigDarkMat);
    forkL.position.set(-0.18, -0.02, 0.14);
    forkL.rotation.set(0.32, 0.15, -0.92);
    const forkR = new THREE.Mesh(forkGeo, twigDarkMat);
    forkR.position.set(0.18, -0.01, -0.14);
    forkR.rotation.set(-0.28, -0.12, 0.88);
    nestGroup.add(forkL, forkR);

    // Soft layered woven bowl + mossy rim ring
    const cupGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.19, 0.14, 14, 1, false));
    const cup = this.shadowObj(new THREE.Mesh(cupGeo, twigMat), true, true);
    cup.position.y = 0.06;
    const innerGeo = this.trackGeo(new THREE.CircleGeometry(0.23, 12));
    innerGeo.rotateX(-Math.PI / 2);
    const inner = new THREE.Mesh(innerGeo, twigDarkMat);
    inner.position.y = 0.125;
    const rimGeo = this.trackGeo(new THREE.TorusGeometry(0.255, 0.052, 8, 16));
    rimGeo.rotateX(Math.PI / 2);
    const rim = this.shadowObj(new THREE.Mesh(rimGeo, twigMat), true, true);
    rim.position.y = 0.125;
    const mossRimGeo = this.trackGeo(new THREE.TorusGeometry(0.285, 0.032, 6, 14));
    mossRimGeo.rotateX(Math.PI / 2);
    const mossRim = new THREE.Mesh(mossRimGeo, mossMat);
    mossRim.position.y = 0.095;
    nestGroup.add(cup, inner, rim, mossRim);

    // Scattered woven twigs poking naturally around the nest perimeter
    const stickGeo = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 5));
    stickGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + (i % 2) * 0.18;
      const stick = new THREE.Mesh(stickGeo, i % 3 === 0 ? twigDarkMat : twigMat);
      stick.position.set(Math.cos(ang) * 0.25, 0.09 + (i % 3) * 0.022, Math.sin(ang) * 0.25);
      stick.rotation.y = -ang + Math.PI / 2 + ((i % 2) - 0.5) * 0.35;
      stick.rotation.z = ((i % 3) - 1) * 0.18;
      nestGroup.add(stick);
    }

    // Three pale blue-white eggs tucked in the nest floor
    const eggGeo = this.trackGeo(new THREE.SphereGeometry(0.048, 8, 7));
    eggGeo.scale(0.85, 1.18, 0.85);
    const eggSpots: Array<[number, number, number]> = [
      [-0.08, 0.15, -0.05],
      [0.09, 0.148, -0.07],
      [0.01, 0.152, 0.09],
    ];
    eggSpots.forEach(([ex, ey, ez], i) => {
      const egg = new THREE.Mesh(eggGeo, eggMat);
      egg.position.set(ex, ey, ez);
      egg.rotation.set(0.28, i * 1.1, 0.22);
      nestGroup.add(egg);
    });

    // Helper for sculpted perched songbirds & baby nestlings
    const bodyGeo = this.trackGeo(new THREE.SphereGeometry(0.105, 9, 8));
    bodyGeo.scale(0.86, 0.82, 1.28);
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.068, 8, 7));
    const beakGeo = this.trackGeo(new THREE.ConeGeometry(0.02, 0.062, 5));
    beakGeo.rotateX(Math.PI / 2);
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.011, 6, 5));
    const tailGeo = this.trackGeo(new THREE.BoxGeometry(0.075, 0.016, 0.15));
    const wingGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 0.018, 0.105));
    wingGeo.translate(0.075, 0, -0.01);

    const addBird = (
      x: number,
      y: number,
      z: number,
      yaw: number,
      scale: number,
      bodyHex: number,
      bellyHex: number,
      isChick: boolean,
      phase: number
    ): void => {
      const root = new THREE.Group();
      root.position.set(x, y, z);
      root.rotation.y = yaw;
      root.scale.setScalar(scale);

      const bMat = this.mat(bodyHex, 0.82);
      const blMat = this.mat(bellyHex, 0.86);

      const body = this.shadowObj(new THREE.Mesh(bodyGeo, bMat), true, false);
      const belly = new THREE.Mesh(bodyGeo, blMat);
      belly.scale.set(0.82, 0.72, 0.86);
      belly.position.set(0, -0.022, 0.014);

      const head = new THREE.Group();
      head.position.set(0, 0.055, 0.1);
      const hMesh = new THREE.Mesh(headGeo, bMat);
      const beak = new THREE.Mesh(beakGeo, beakMat);
      beak.position.set(0, -0.002, 0.078);
      const eyeL = new THREE.Mesh(eyeGeo, darkMat);
      eyeL.position.set(-0.04, 0.02, 0.042);
      const eyeR = new THREE.Mesh(eyeGeo, darkMat);
      eyeR.position.set(0.04, 0.02, 0.042);
      head.add(hMesh, beak, eyeL, eyeR);

      const tail = new THREE.Mesh(tailGeo, bMat);
      tail.position.set(0, 0.02, -0.155);
      tail.rotation.x = 0.34;

      const leftWing = new THREE.Group();
      leftWing.position.set(0.055, 0.02, 0);
      leftWing.add(new THREE.Mesh(wingGeo, bMat));
      const rightWing = new THREE.Group();
      rightWing.position.set(-0.055, 0.02, 0);
      const rMesh = new THREE.Mesh(wingGeo, bMat);
      rMesh.scale.x = -1;
      rightWing.add(rMesh);

      root.add(body, belly, head, tail, leftWing, rightWing);
      nestGroup.add(root);

      this.nestBirds.push({
        root,
        head,
        leftWing,
        rightWing,
        baseY: y,
        baseYaw: yaw,
        phase,
        isChick,
      });
    };

    // Two fluffy baby nestlings peeking happily inside the cup
    addBird(-0.075, 0.185, 0.025, -2.35, 0.72, 0xdfc16a, 0xf7e9b5, true, 0.4);
    addBird(0.085, 0.185, 0.035, -2.85, 0.68, 0xc99c62, 0xf2dfc2, true, 2.1);

    // Mother robin perched on the nest rim tending her chicks
    addBird(-0.23, 0.215, -0.12, -1.9, 1.02, 0x5c4636, 0xc95232, false, 1.1);

    // Father fairy-tale bluebird perched on the branch just beside the nest
    addBird(0.46, 0.16, 0.14, -2.5, 1.05, 0x3b78b8, 0xebd9b8, false, 3.4);

    // Golden finch perched slightly further out along the curved lower-right limb
    addBird(-0.62, 0.04, -0.16, -2.1, 0.96, 0xe6be3c, 0xf7e8a4, false, 4.9);

    parent.add(nestGroup);
  }

  private buildFireflies(): void {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx * 0.9);
      g.addColorStop(0.0, 'rgba(255, 245, 178, 1.0)');
      g.addColorStop(0.42, 'rgba(255, 214, 96, 0.55)');
      g.addColorStop(1.0, 'rgba(255, 200, 64, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);

    const rand = mulberry32(7731);
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      const ang = Math.PI * (0.04 + rand() * 0.92);
      const dist = 7.4 + rand() * 8.6;
      const bx = Math.cos(ang) * dist * 1.16;
      const bz = -Math.sin(ang) * dist + 1.4;
      const by = 0.65 + rand() * 2.9;
      this.fireflyBase[i * 3] = bx;
      this.fireflyBase[i * 3 + 1] = by;
      this.fireflyBase[i * 3 + 2] = bz;
      this.fireflyPosArr[i * 3] = bx;
      this.fireflyPosArr[i * 3 + 1] = by;
      this.fireflyPosArr[i * 3 + 2] = bz;
      this.fireflyPhase[i] = rand() * Math.PI * 2;
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.fireflyPosArr, 3));
    const mat = new THREE.PointsMaterial({
      size: this.isMobile ? 0.24 : 0.3,
      sizeAttenuation: true,
      map: tex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(mat);
    this.fireflyGeo = geo;
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.group.add(pts);
  }

  private computeMorningDewFactor(date: Date = new Date()): number {
    const h = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    const smooth = (u: number) => {
      const c = Math.max(0, Math.min(1, u));
      return c * c * (3 - 2 * c);
    };
    // Morning dew forms before dawn (04:00->05:30), glistens fully (05:30->09:00),
    // and evaporates softly in late morning (09:00->11:30).
    if (h < 4.0 || h >= 11.5) return 0;
    if (h < 5.5) return smooth((h - 4.0) / 1.5);
    if (h <= 9.0) return 1.0;
    return 1.0 - smooth((h - 9.0) / 2.5);
  }

  private buildMorningDew(): void {
    // Guarantee sparkling dew across visible clearing grass even if anchor cap filled early
    const rand = mulberry32(9187);
    const targetMin = this.isMobile ? 120 : 280;
    for (let attempt = 0; attempt < 260 && this.dewAnchorPts.length < targetMin * 3; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 5.4 + rand() * 8.2;
      const x = Math.cos(ang) * dist * 1.1;
      const z = Math.sin(ang) * dist;
      if (this.isBlockedForGroundCover(x, z)) continue;
      this.dewAnchorPts.push(x, GROUND_Y + 0.08 + rand() * 0.14, z);
    }

    const totalPts = Math.floor(this.dewAnchorPts.length / 3);
    if (totalPts === 0) return;

    // Single cached crisp diamond sun-glint CanvasTexture shared across all dew layers
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const halo = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx * 0.72);
      halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      halo.addColorStop(0.22, 'rgba(232, 248, 255, 0.85)');
      halo.addColorStop(0.55, 'rgba(198, 232, 255, 0.22)');
      halo.addColorStop(1.0, 'rgba(190, 226, 255, 0.0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      // Crisp 4-point morning sun sparkle rays
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.moveTo(cx, cx - cx * 0.86);
      ctx.lineTo(cx + 2.4, cx - 2.4);
      ctx.lineTo(cx + cx * 0.86, cx);
      ctx.lineTo(cx + 2.4, cx + 2.4);
      ctx.lineTo(cx, cx + cx * 0.86);
      ctx.lineTo(cx - 2.4, cx + 2.4);
      ctx.lineTo(cx - cx * 0.86, cx);
      ctx.lineTo(cx - 2.4, cx - 2.4);
      ctx.closePath();
      ctx.fill();
    }
    const dewTex = new THREE.CanvasTexture(canvas);
    dewTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(dewTex);

    const LAYER_COUNT = 4;
    const buckets: number[][] = Array.from({ length: LAYER_COUNT }, () => []);
    for (let i = 0; i < totalPts; i++) {
      const b = buckets[i % LAYER_COUNT];
      b.push(this.dewAnchorPts[i * 3], this.dewAnchorPts[i * 3 + 1], this.dewAnchorPts[i * 3 + 2]);
    }

    for (let l = 0; l < LAYER_COUNT; l++) {
      const coords = buckets[l];
      if (coords.length === 0) continue;
      const geo = this.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
      const baseSize = this.isMobile ? 0.14 + (l % 2) * 0.04 : 0.18 + (l % 2) * 0.05;
      const mat = new THREE.PointsMaterial({
        size: baseSize,
        sizeAttenuation: true,
        map: dewTex,
        color: l % 2 === 0 ? 0xeef8ff : 0xfff8e6,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.materials.push(mat);
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      points.visible = false;
      this.group.add(points);
      this.dewLayers.push({
        points,
        mat,
        baseSize,
        phase: l * 1.63 + 0.4,
        speed: 1.85 + l * 0.42,
      });
    }

    // Apply immediately from the user's current local system clock
    this.dewStrength = this.computeMorningDewFactor();
    this.applyDewMaterials(this.dewStrength);
  }

  private applyDewMaterials(strength: number): void {
    const s = Math.max(0, Math.min(1, strength));
    if (Math.abs(s - this.dewAppliedStrength) < 0.005) return;
    this.dewAppliedStrength = s;

    for (let i = 0; i < this.dewMaterials.length; i++) {
      const entry = this.dewMaterials[i];
      // Wet morning dew drops foliage roughness toward ~0.46 so sunlight catches leaves crisply
      const wetRoughness = Math.max(0.42, entry.baseRoughness - 0.44 * s);
      entry.mat.roughness = wetRoughness;
      if (entry.mat instanceof THREE.MeshPhysicalMaterial) {
        entry.mat.sheen = entry.baseSheen + 0.28 * s;
        entry.mat.clearcoat = entry.baseClearcoat + 0.36 * s;
        entry.mat.clearcoatRoughness = 0.24;
      }
    }
  }

  private buildChimneySmoke(): void {
    const tex = this.createSoftSmokeTexture();
    for (let i = 0; i < CHIMNEY_SMOKE_COUNT; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: 0xe6e1d9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.push(mat);
      const sp = new THREE.Sprite(mat);
      sp.position.copy(this.chimneyOrigin);
      this.group.add(sp);
      const life = 4.2 + (i % 3) * 0.8;
      this.smokeWisps.push({
        sprite: sp,
        mat,
        age: (i / CHIMNEY_SMOKE_COUNT) * life,
        life,
        phase: i * 1.15,
        driftX: 0.12 + (i % 3) * 0.05,
        driftZ: -0.06 + (i % 2) * 0.04,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * 0.35,
      });
    }
  }

  /**
   * Builds charming matte sculpted storybook songbirds, butterflies, and bumblebees
   * that flit around the trees/flowers and periodically swoop or wander over the gameboard.
   */
  private buildWoodlandCritters(): void {
    // Shared songbird geometries
    const birdBodyGeo = this.trackGeo(new THREE.SphereGeometry(0.115, 10, 8));
    birdBodyGeo.scale(0.85, 0.78, 1.38);
    const birdHeadGeo = this.trackGeo(new THREE.SphereGeometry(0.072, 9, 8));
    const beakGeo = this.trackGeo(new THREE.ConeGeometry(0.022, 0.068, 5));
    beakGeo.rotateX(Math.PI / 2);
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.012, 6, 5));
    const tailGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 0.018, 0.16));
    const birdWingGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.018, 0.115));
    birdWingGeo.translate(0.12, 0, -0.01);
    const darkMat = this.mat(0x1f1b18, 0.5);
    const beakMat = this.mat(0xe69e35, 0.65);

    const birdSpecs: Array<{ body: number; belly: number; delay: number }> = [
      { body: 0x3b78b8, belly: 0xebd9b8, delay: 2.2 }, // fairy-tale bluebird
      { body: 0x5c4636, belly: 0xc95232, delay: 6.5 }, // red-breasted robin
      { body: 0xe6be3c, belly: 0xf7e8a4, delay: 11.2 }, // golden finch
    ];

    birdSpecs.forEach((spec, idx) => {
      const root = new THREE.Group();
      const bodyMat = this.mat(spec.body, 0.8);
      const bellyMat = this.mat(spec.belly, 0.84);

      const body = new THREE.Mesh(birdBodyGeo, bodyMat);
      const belly = new THREE.Mesh(birdBodyGeo, bellyMat);
      belly.scale.set(0.82, 0.72, 0.86);
      belly.position.set(0, -0.026, 0.015);
      const head = new THREE.Mesh(birdHeadGeo, bodyMat);
      head.position.set(0, 0.055, 0.125);
      const beak = new THREE.Mesh(beakGeo, beakMat);
      beak.position.set(0, 0.052, 0.21);
      const eyeL = new THREE.Mesh(eyeGeo, darkMat);
      eyeL.position.set(-0.044, 0.072, 0.162);
      const eyeR = new THREE.Mesh(eyeGeo, darkMat);
      eyeR.position.set(0.044, 0.072, 0.162);
      const tail = new THREE.Mesh(tailGeo, bodyMat);
      tail.position.set(0, 0.018, -0.19);
      tail.rotation.x = 0.24;

      const leftWing = new THREE.Group();
      leftWing.position.set(0.055, 0.025, 0.01);
      leftWing.add(new THREE.Mesh(birdWingGeo, bodyMat));

      const rightWing = new THREE.Group();
      rightWing.position.set(-0.055, 0.025, 0.01);
      const rMesh = new THREE.Mesh(birdWingGeo, bodyMat);
      rMesh.scale.x = -1;
      rightWing.add(rMesh);

      root.add(body, belly, head, beak, eyeL, eyeR, tail, leftWing, rightWing);
      root.scale.setScalar(1.08);
      root.visible = false;
      this.group.add(root);

      this.critters.push({
        kind: 'bird',
        root,
        leftWing,
        rightWing,
        mode: 'rest',
        nextFlightAt: spec.delay,
        flightStart: 0,
        flightDur: 7.0,
        p0: new THREE.Vector3(),
        p1: new THREE.Vector3(),
        p2: new THREE.Vector3(),
        p3: new THREE.Vector3(),
        flapFreq: 13.5 + idx * 1.4,
        bobAmp: 0.06,
        phase: idx * 2.1,
        overBoard: false,
      });
    });

    // Shared butterfly curved double-lobed wing shape
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.09, 0.16, 0.24, 0.12, 0.18, 0.0);
    wingShape.bezierCurveTo(0.22, -0.09, 0.09, -0.14, 0, -0.02);
    wingShape.closePath();
    const bflyWingGeo = this.trackGeo(new THREE.ShapeGeometry(wingShape));
    bflyWingGeo.rotateX(-Math.PI / 2);
    const bflyBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.01, 0.16, 5));
    bflyBodyGeo.rotateX(Math.PI / 2);

    const bflyColors = [0xf29f38, 0x73b9f2, 0xee85a8, 0xf2e15c, 0xc392eb];
    bflyColors.forEach((hex, idx) => {
      const root = new THREE.Group();
      const wMat = this.mat(hex, 0.62, {
        side: THREE.DoubleSide,
        emissive: hex,
        emissiveIntensity: 0.18,
      });
      const body = new THREE.Mesh(bflyBodyGeo, darkMat);

      const leftWing = new THREE.Group();
      leftWing.add(new THREE.Mesh(bflyWingGeo, wMat));
      const rightWing = new THREE.Group();
      const rMesh = new THREE.Mesh(bflyWingGeo, wMat);
      rMesh.scale.x = -1;
      rightWing.add(rMesh);

      root.add(body, leftWing, rightWing);
      root.scale.setScalar(0.92 + (idx % 2) * 0.16);
      root.visible = false;
      this.group.add(root);

      this.critters.push({
        kind: 'butterfly',
        root,
        leftWing,
        rightWing,
        mode: 'rest',
        nextFlightAt: 0.8 + idx * 2.4,
        flightStart: 0,
        flightDur: 9.0,
        p0: new THREE.Vector3(),
        p1: new THREE.Vector3(),
        p2: new THREE.Vector3(),
        p3: new THREE.Vector3(),
        flapFreq: 20.0 + idx * 1.8,
        bobAmp: 0.12,
        phase: idx * 1.7,
        overBoard: false,
      });
    });

    // Shared bumblebee geometry (cute striped oval + translucent wings)
    const beeBodyGeo = this.trackGeo(new THREE.SphereGeometry(0.056, 8, 7));
    beeBodyGeo.scale(0.85, 0.82, 1.25);
    const beeStripeGeo = this.trackGeo(new THREE.CylinderGeometry(0.049, 0.049, 0.022, 8));
    beeStripeGeo.rotateX(Math.PI / 2);
    const beeWingGeo = this.trackGeo(new THREE.CircleGeometry(0.055, 8));
    beeWingGeo.scale(1.25, 0.65, 1);
    beeWingGeo.rotateX(-Math.PI / 2);
    beeWingGeo.translate(0.055, 0, 0);
    const beeYellowMat = this.mat(0xf2c835, 0.68);
    const beeWingMat = new THREE.MeshBasicMaterial({
      color: 0xeef5ff,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.materials.push(beeWingMat);

    for (let i = 0; i < 4; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(beeBodyGeo, beeYellowMat);
      const stripeA = new THREE.Mesh(beeStripeGeo, darkMat);
      stripeA.position.z = 0.015;
      const stripeB = new THREE.Mesh(beeStripeGeo, darkMat);
      stripeB.position.z = -0.026;
      stripeB.scale.setScalar(0.85);

      const leftWing = new THREE.Group();
      leftWing.position.set(0.018, 0.042, 0.005);
      leftWing.add(new THREE.Mesh(beeWingGeo, beeWingMat));
      const rightWing = new THREE.Group();
      rightWing.position.set(-0.018, 0.042, 0.005);
      const rMesh = new THREE.Mesh(beeWingGeo, beeWingMat);
      rMesh.scale.x = -1;
      rightWing.add(rMesh);

      root.add(body, stripeA, stripeB, leftWing, rightWing);
      root.visible = false;
      this.group.add(root);

      this.critters.push({
        kind: 'bee',
        root,
        leftWing,
        rightWing,
        mode: 'rest',
        nextFlightAt: 1.5 + i * 3.1,
        flightStart: 0,
        flightDur: 7.5,
        p0: new THREE.Vector3(),
        p1: new THREE.Vector3(),
        p2: new THREE.Vector3(),
        p3: new THREE.Vector3(),
        flapFreq: 42.0 + i * 3.5,
        bobAmp: 0.09,
        phase: i * 2.4,
        overBoard: false,
      });
    }
  }

  private launchCritterFlight(c: CritterAgent, t: number): void {
    const r = this.critterRand;
    const overBoard = r() < (c.kind === 'bird' ? 0.5 : 0.45);
    c.overBoard = overBoard;
    c.mode = 'flight';
    c.flightStart = t;

    const fromLeft = r() < 0.5;
    const sideX = fromLeft ? -1 : 1;

    if (c.kind === 'bird') {
      c.flightDur = 5.4 + r() * 2.8;
      if (overBoard) {
        // Swoop gracefully across the wooden board safely above the carved pieces
        c.p0.set(sideX * (10.5 + r() * 3.0), 3.2 + r() * 1.6, -2.5 + r() * 5.0);
        c.p1.set(sideX * (2.5 + r() * 2.5), 1.65 + r() * 0.85, -2.6 + r() * 4.5);
        c.p2.set(-sideX * (2.0 + r() * 2.5), 1.45 + r() * 0.75, -1.8 + r() * 4.2);
        c.p3.set(-sideX * (10.8 + r() * 3.0), 3.5 + r() * 1.8, -4.5 + r() * 4.5);
      } else {
        // High sweeping arc around the fairy-tale clearing, cottage, and trees
        const zBase = -6.8 - r() * 4.0;
        c.p0.set(sideX * (11.5 + r() * 2.5), 3.6 + r() * 2.0, zBase + r() * 3.0);
        c.p1.set(sideX * (3.2 + r() * 2.0), 2.8 + r() * 1.4, zBase - 1.5);
        c.p2.set(-sideX * (3.0 + r() * 2.0), 3.1 + r() * 1.6, zBase + 1.2);
        c.p3.set(-sideX * (11.5 + r() * 2.5), 4.0 + r() * 2.0, zBase - 1.0);
      }
    } else if (c.kind === 'butterfly') {
      c.flightDur = 8.2 + r() * 3.6;
      if (overBoard) {
        // Lazy curious wander right across the wooden board & pieces
        c.p0.set(sideX * (6.8 + r() * 2.2), 1.05 + r() * 0.65, -2.2 + r() * 5.2);
        c.p1.set(sideX * (1.8 + r() * 1.8), 0.92 + r() * 0.65, -2.8 + r() * 5.4);
        c.p2.set(-sideX * (1.4 + r() * 2.2), 1.1 + r() * 0.65, -2.4 + r() * 5.2);
        c.p3.set(-sideX * (7.2 + r() * 2.4), 1.2 + r() * 0.9, -4.8 + r() * 6.4);
      } else {
        // Flutter between flower patches flanking the board and cottage/well
        const side = fromLeft ? -1 : 1;
        c.p0.set(side * (6.5 + r() * 2.5), 0.72 + r() * 0.6, -9.2 + r() * 3.0);
        c.p1.set(side * (7.8 + r() * 2.4), 1.15 + r() * 0.7, -4.5 + r() * 2.5);
        c.p2.set(side * (6.6 + r() * 2.2), 0.8 + r() * 0.6, -0.8 + r() * 3.0);
        c.p3.set(side * (8.2 + r() * 2.2), 1.1 + r() * 0.8, 2.2 + r() * 2.6);
      }
    } else {
      c.flightDur = 6.2 + r() * 2.8;
      if (overBoard) {
        // Curious bumblebee buzzing smoothly across a corner or center of the board
        c.p0.set(sideX * (6.4 + r() * 2.4), 0.82 + r() * 0.45, -1.8 + r() * 4.4);
        c.p1.set(sideX * (1.5 + r() * 1.6), 0.76 + r() * 0.55, -2.2 + r() * 4.6);
        c.p2.set(-sideX * (1.6 + r() * 1.8), 0.88 + r() * 0.55, -1.8 + r() * 4.4);
        c.p3.set(-sideX * (6.8 + r() * 2.4), 1.05 + r() * 0.65, -3.6 + r() * 5.0);
      } else {
        const side = fromLeft ? -1 : 1;
        c.p0.set(side * (5.2 + r() * 3.8), 0.58 + r() * 0.45, -9.8 + r() * 2.8);
        c.p1.set(side * (6.8 + r() * 2.6), 0.92 + r() * 0.55, -6.4 + r() * 2.4);
        c.p2.set(side * (7.2 + r() * 2.2), 0.64 + r() * 0.45, -2.8 + r() * 3.2);
        c.p3.set(side * (6.2 + r() * 2.8), 0.88 + r() * 0.55, 0.8 + r() * 3.2);
      }
    }
    c.root.visible = true;
  }

  private evalCubicBezier(u: number, p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, out: THREE.Vector3): void {
    const inv = 1 - u;
    const inv2 = inv * inv;
    const u2 = u * u;
    const b0 = inv2 * inv;
    const b1 = 3 * inv2 * u;
    const b2 = 3 * inv * u2;
    const b3 = u2 * u;
    out.set(
      b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
      b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
      b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z
    );
  }

  private updateCritters(t: number, introSec: number | null): void {
    let birdCounter = 0;
    for (let i = 0; i < this.critters.length; i++) {
      const c = this.critters[i];
      if (c.kind === 'bird' && introSec !== null) {
        const myBirdIdx = birdCounter++;
        let matched = false;
        for (let e = 0; e < BIRD_FLIGHTS.length; e++) {
          const ev = BIRD_FLIGHTS[e];
          if (ev.birdIdx !== myBirdIdx) continue;
          if (introSec >= ev.start && introSec <= ev.start + ev.dur) {
            matched = true;
            const u = (introSec - ev.start) / ev.dur;
            const sideX = ev.fromLeft ? -1 : 1;
            const zShift = (myBirdIdx - 1) * 0.65;
            if (ev.overBoard) {
              this._syncP0.set(sideX * 11.4, 3.35 + myBirdIdx * 0.25, -0.8 + zShift);
              this._syncP1.set(sideX * 3.1, 1.85 + myBirdIdx * 0.18, -0.6 + zShift * 0.8);
              this._syncP2.set(-sideX * 2.8, 1.72 + myBirdIdx * 0.15, -0.2 + zShift * 0.6);
              this._syncP3.set(-sideX * 11.6, 3.6 + myBirdIdx * 0.25, -2.4 + zShift);
            } else {
              const zBase = -7.6 - myBirdIdx * 0.9;
              this._syncP0.set(sideX * 12.2, 3.8 + myBirdIdx * 0.3, zBase + 1.4);
              this._syncP1.set(sideX * 3.4, 2.95 + myBirdIdx * 0.25, zBase - 1.1);
              this._syncP2.set(-sideX * 3.2, 3.15 + myBirdIdx * 0.25, zBase + 0.9);
              this._syncP3.set(-sideX * 12.2, 4.1 + myBirdIdx * 0.3, zBase - 0.8);
            }
            c.root.visible = true;
            c.mode = 'flight';
            this.evalCubicBezier(u, this._syncP0, this._syncP1, this._syncP2, this._syncP3, this._critterPos);
            this.evalCubicBezier(Math.min(1, u + 0.02), this._syncP0, this._syncP1, this._syncP2, this._syncP3, this._critterNext);
            this._critterTangent.subVectors(this._critterNext, this._critterPos);

            const env = Math.sin(u * Math.PI);
            const callAge = introSec - (ev.start + ev.callOffset);
            const calling = callAge >= 0 && callAge <= 1.25;
            const callLift = calling ? Math.sin((callAge / 1.25) * Math.PI) * 0.14 : 0;
            const weave = Math.sin(introSec * 3.0 + c.phase) * 0.16 * env;
            const bob = Math.sin(introSec * 3.4 + c.phase) * c.bobAmp * env + callLift;
            c.root.position.set(this._critterPos.x + weave, this._critterPos.y + bob, this._critterPos.z);

            const yaw = Math.atan2(this._critterTangent.x, this._critterTangent.z);
            const horiz = Math.hypot(this._critterTangent.x, this._critterTangent.z) || 0.001;
            const pitch = -Math.atan2(this._critterTangent.y, horiz) * 0.65 - (calling ? 0.1 : 0);
            c.root.rotation.set(pitch, yaw, Math.sin(introSec * 1.9 + c.phase) * 0.18);

            const glideCycle = Math.sin(introSec * 1.45 + c.phase);
            const flap = glideCycle > -0.25 ? Math.sin(introSec * c.flapFreq + c.phase) * 0.72 : 0.12;
            c.leftWing.rotation.z = flap;
            c.rightWing.rotation.z = -flap;
            break;
          }
        }
        if (!matched) {
          c.mode = 'rest';
          c.root.visible = false;
        }
        continue;
      }

      if (c.kind === 'bird') birdCounter++;
      if (c.mode === 'rest') {
        if (t >= c.nextFlightAt) {
          this.launchCritterFlight(c, t);
        }
        continue;
      }

      const u = (t - c.flightStart) / c.flightDur;
      if (u >= 1.0) {
        c.mode = 'rest';
        c.root.visible = false;
        const waitBase = c.kind === 'bird' ? 5.5 : c.kind === 'butterfly' ? 2.5 : 3.2;
        c.nextFlightAt = t + waitBase + this.critterRand() * (c.kind === 'bird' ? 7.5 : 5.0);
        continue;
      }

      this.evalCubicBezier(u, c.p0, c.p1, c.p2, c.p3, this._critterPos);
      this.evalCubicBezier(Math.min(1, u + 0.02), c.p0, c.p1, c.p2, c.p3, this._critterNext);
      this._critterTangent.subVectors(this._critterNext, this._critterPos);

      // Playful fluttering weave & vertical bob (softly tapered at entry/exit)
      const env = Math.sin(u * Math.PI);
      const weave = c.kind === 'butterfly' ? Math.sin(t * 2.4 + c.phase) * 0.42 * env : Math.sin(t * 3.1 + c.phase) * 0.16 * env;
      const bob = Math.sin(t * (c.kind === 'bee' ? 5.5 : 3.4) + c.phase) * c.bobAmp * env;
      c.root.position.set(this._critterPos.x + weave, this._critterPos.y + bob, this._critterPos.z);

      const yaw = Math.atan2(this._critterTangent.x, this._critterTangent.z);
      const horiz = Math.hypot(this._critterTangent.x, this._critterTangent.z) || 0.001;
      const pitch = -Math.atan2(this._critterTangent.y, horiz) * 0.65;
      c.root.rotation.set(pitch, yaw, Math.sin(t * 1.8 + c.phase) * (c.kind === 'bird' ? 0.18 : 0.1));

      if (c.kind === 'bird') {
        // Alternate brisk wingbeats with short graceful glides!
        const glideCycle = Math.sin(t * 1.35 + c.phase);
        const flap = glideCycle > -0.25 ? Math.sin(t * c.flapFreq + c.phase) * 0.72 : 0.12;
        c.leftWing.rotation.z = flap;
        c.rightWing.rotation.z = -flap;
      } else if (c.kind === 'butterfly') {
        const flap = Math.sin(t * c.flapFreq + c.phase) * 0.92;
        c.leftWing.rotation.z = flap;
        c.rightWing.rotation.z = -flap;
      } else {
        const buzz = Math.sin(t * c.flapFreq + c.phase) * 0.65 + 0.15;
        c.leftWing.rotation.z = buzz;
        c.rightWing.rotation.z = -buzz;
      }
    }
  }

  public setCottageDoorOpen(open: number): void {
    this.cottageDoorTarget = THREE.MathUtils.clamp(open, 0, 1);
  }

  public getCottageDoorRoute(): {
    approachPos: THREE.Vector3;
    thresholdPos: THREE.Vector3;
    insidePos: THREE.Vector3;
    doorFacingY: number;
  } {
    return this.cottageDoorRoute;
  }

  public setOuthouseDoorOpen(open: number): void {
    this.outhouseDoorTarget = THREE.MathUtils.clamp(open, 0, 1);
  }

  public getOuthouseDoorRoute(): {
    approachPos: THREE.Vector3;
    thresholdPos: THREE.Vector3;
    insidePos: THREE.Vector3;
    doorFacingY: number;
  } {
    return this.outhouseDoorRoute;
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    this.group.visible = show;
    if (!show) {
      this.cottageDoorTarget = 0;
      this.cottageDoorCurrent = 0;
      if (this.cottageDoorPivot) this.cottageDoorPivot.rotation.y = 0;
      this.outhouseDoorTarget = 0;
      this.outhouseDoorCurrent = 0;
      if (this.outhouseDoorPivot) this.outhouseDoorPivot.rotation.y = 0;
    }
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setIntroTimeProvider(fn: (() => number | null) | null): void {
    this.introTimeProvider = fn;
  }

  public update(t: number, dt: number): void {
    if (!this.visible || this.disposed) return;

    const introSec = this.introTimeProvider ? this.introTimeProvider() : null;
    const breezeBase = 0.22 + 0.16 * Math.sin(t * 0.29) + 0.1 * Math.sin(t * 0.71 + 1.4);
    const gustWave = Math.pow(0.5 + 0.5 * Math.sin(t * 0.17 - 0.8), 3.0) * 0.48;
    const targetGust =
      introSec !== null
        ? Math.max(0.14, sampleWindGust(introSec))
        : Math.max(0.14, breezeBase + gustWave);
    this.currentGust = THREE.MathUtils.damp(this.currentGust, targetGust, 2.4, dt);
    this.windUniforms.uWindTime.value = t;
    this.windUniforms.uWindGust.value = this.currentGust;

    // Smoothly swing cottage front door open/closed and brighten cozy hearth light spilling out
    this.cottageDoorCurrent = THREE.MathUtils.damp(this.cottageDoorCurrent, this.cottageDoorTarget, 6.2, dt);
    if (this.cottageDoorPivot) {
      this.cottageDoorPivot.rotation.y = -1.78 * this.cottageDoorCurrent;
    }
    if (this.doorInteriorMat) {
      this.doorInteriorMat.emissiveIntensity =
        0.35 + this.cottageDoorCurrent * (0.95 + Math.sin(t * 5.2) * 0.1);
    }

    // Smoothly swing wooden outhouse heart-cutout door open/closed
    this.outhouseDoorCurrent = THREE.MathUtils.damp(this.outhouseDoorCurrent, this.outhouseDoorTarget, 6.8, dt);
    if (this.outhouseDoorPivot) {
      this.outhouseDoorPivot.rotation.y = 1.76 * this.outhouseDoorCurrent;
    }

    // Gentle hearth glow pulse on cottage windows & clearing lantern posts
    for (let i = 0; i < this.lanternGlowMats.length; i++) {
      this.lanternGlowMats[i].emissiveIntensity = 0.88 + Math.sin(t * 2.4 + i * 1.7) * 0.16;
    }
    for (let i = 0; i < this.windowGlowMats.length; i++) {
      this.windowGlowMats[i].emissiveIntensity = 0.72 + Math.sin(t * 1.35 + i) * 0.09;
    }

    // Lazy golden firefly drift
    if (this.fireflyGeo) {
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        const b = i * 3;
        const ph = this.fireflyPhase[i];
        this.fireflyPosArr[b] = this.fireflyBase[b] + Math.sin(t * 0.55 + ph) * 0.45;
        this.fireflyPosArr[b + 1] = this.fireflyBase[b + 1] + Math.sin(t * 0.9 + ph * 1.3) * 0.28;
        this.fireflyPosArr[b + 2] = this.fireflyBase[b + 2] + Math.cos(t * 0.48 + ph * 0.8) * 0.38;
      }
      (this.fireflyGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Morning dew synchronized with the user's local system clock (checked every 30s)
    if (t >= this.nextDewClockCheckAt) {
      this.nextDewClockCheckAt = t + 30;
      const targetDew = this.computeMorningDewFactor();
      this.dewStrength = THREE.MathUtils.lerp(this.dewStrength, targetDew, this.nextDewClockCheckAt <= 30.1 ? 1 : 0.35);
      this.applyDewMaterials(this.dewStrength);
    }
    if (this.dewStrength > 0.01) {
      for (let i = 0; i < this.dewLayers.length; i++) {
        const dl = this.dewLayers[i];
        dl.points.visible = true;
        const twinkle = Math.pow(0.5 + 0.5 * Math.sin(t * dl.speed + dl.phase), 4.0);
        dl.mat.opacity = this.dewStrength * (0.24 + 0.76 * twinkle);
        dl.mat.size = dl.baseSize * (0.82 + 0.42 * twinkle);
      }
    } else {
      for (let i = 0; i < this.dewLayers.length; i++) {
        this.dewLayers[i].points.visible = false;
      }
    }

    // Wind-synchronized framing boughs: breathe softly at calm, lean & rustle during gusts
    const g = this.currentGust;
    for (let i = 0; i < this.swayingBoughs.length; i++) {
      const sb = this.swayingBoughs[i];
      const rustleZ = Math.sin(t * 2.7 + sb.phase * 1.9) * g * 0.036;
      const rustleX = Math.cos(t * 2.1 + sb.phase * 1.4) * g * 0.024;
      sb.obj.rotation.z =
        sb.baseRotZ +
        Math.sin(t * 0.68 + sb.phase) * sb.amp +
        g * (0.068 + sb.amp * 1.55) +
        rustleZ;
      sb.obj.rotation.x =
        sb.baseRotX +
        Math.cos(t * 0.52 + sb.phase * 1.2) * sb.amp * 0.65 +
        g * 0.034 +
        rustleX;
    }

    // Cozy curling smoke rising slowly from the dwarf cottage chimney, drifting further in wind gusts
    for (let i = 0; i < this.smokeWisps.length; i++) {
      const w = this.smokeWisps[i];
      w.age += dt;
      if (w.age >= w.life) {
        w.age -= w.life;
      }
      const u = w.age / w.life;
      w.sprite.position.set(
        this.chimneyOrigin.x + w.driftX * w.age + g * 1.35 * u + Math.sin(t * 0.9 + w.phase) * 0.16 * u,
        this.chimneyOrigin.y + u * 2.65,
        this.chimneyOrigin.z + w.driftZ * w.age + Math.cos(t * 0.75 + w.phase) * 0.12 * u
      );
      const sc = 0.36 + u * 1.15;
      w.sprite.scale.set(sc, sc, 1);
      w.mat.rotation = w.phase + w.rotSpeed * w.age;
      const fadeIn = Math.min(1, u / 0.18);
      const fadeOut = Math.max(0, 1 - Math.max(0, (u - 0.55) / 0.45));
      w.mat.opacity = fadeIn * fadeOut * 0.42;
    }

    // Living woodland songbirds (synced to intro loop calls!), butterflies, and bumblebees
    this.updateCritters(t, introSec);

    // Cozy right-lower branch nest birds: gentle chirping hops, head turns & soft wing flutters
    for (let i = 0; i < this.nestBirds.length; i++) {
      const b = this.nestBirds[i];
      const ph = b.phase;
      if (b.isChick) {
        const chirp = Math.max(0, Math.sin(t * 4.4 + ph * 1.9));
        b.root.position.y = b.baseY + chirp * 0.038;
        b.head.rotation.x = -0.25 - chirp * 0.32;
        b.head.rotation.y = Math.sin(t * 2.2 + ph) * 0.38;
        const flutter = Math.sin(t * 14.0 + ph) * (0.14 + chirp * 0.32);
        b.leftWing.rotation.z = flutter;
        b.rightWing.rotation.z = -flutter;
      } else {
        const hopPulse = Math.max(0, Math.sin(t * 0.95 + ph) - 0.84) / 0.16;
        b.root.position.y = b.baseY + Math.sin(hopPulse * Math.PI) * 0.045;
        b.root.rotation.y = b.baseYaw + Math.sin(t * 0.65 + ph) * 0.24;
        b.head.rotation.y = Math.sin(t * 1.7 + ph * 2.1) * 0.48;
        b.head.rotation.x = Math.sin(t * 1.2 + ph) * 0.18;
        const wingBeat = hopPulse > 0.01 ? Math.sin(t * 18.0 + ph) * 0.42 : Math.sin(t * 2.1 + ph) * 0.05;
        b.leftWing.rotation.z = 0.08 + wingBeat;
        b.rightWing.rotation.z = -0.08 - wingBeat;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.group.parent?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    for (const tex of this.textures) tex.dispose();
    this.textures.length = 0;
    this.lanternGlowMats.length = 0;
    this.windowGlowMats.length = 0;
    this.smokeWisps.length = 0;
    this.swayingBoughs.length = 0;
    this.critters.length = 0;
    this.nestBirds.length = 0;
    this.dewMaterials.length = 0;
    this.dewAnchorPts.length = 0;
    this.dewLayers.length = 0;
  }
}
