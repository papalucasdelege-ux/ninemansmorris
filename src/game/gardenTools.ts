import * as THREE from 'three';
import { BOARD_OUTER_HALF_SIZE, GROUND_Y } from './constants.ts';
import type { ForageDwarfRig } from './woodlandForage.ts';
import type { DwarfId } from './types.ts';

export type GardenToolKind =
  | 'watering-can'
  | 'wheelbarrow'
  | 'spade'
  | 'rake'
  | 'hoe'
  | 'pitchfork'
  | 'shears'
  | 'trowel';

type ToolPhase =
  | 'idle'
  | 'walk-to-tool'
  | 'pick-up'
  | 'walk-to-work'
  | 'work'
  | 'walk-back-tool'
  | 'put-down'
  | 'walk-home';

interface ToolInstance {
  kind: GardenToolKind;
  root: THREE.Group;
  shadow: THREE.Mesh;
  /** Optional moving sub-parts for authentic animations */
  wheelGroup?: THREE.Group;
  shearBladeA?: THREE.Group;
  shearBladeB?: THREE.Group;
  /** Resting transform on the clearing meadow */
  restX: number;
  restZ: number;
  restY: number;
  restRotX: number;
  restRotY: number;
  restRotZ: number;
  /** Outdoor work destination (strictly outside the board!) */
  workX: number;
  workZ: number;
  workYaw: number;
  /** Particle feedback flavor when actively used */
  particleKind: 'water' | 'soil' | 'hay' | 'leaf';
  /** Secondary prop coordinates (e.g. flower patch, soil mound, hay tuft, shrub) */
  propPos: THREE.Vector3;
  /** Dwarf currently using this tool (if any) */
  activeBy: DwarfId | null;
  phase: ToolPhase;
  phaseStart: number;
  phaseDur: number;
  waypoints: Array<{ x: number; z: number }>;
  wpIdx: number;
  toolHiddenByUs: boolean;
  workCycles: number;
  lastCycleEmit: number;
  /** Wheelbarrow rotation accumulator proportional to travel distance */
  wheelAngle: number;
  lastX: number;
  lastZ: number;
  /** Per-tool cooldown so tools feel organic and occasional */
  cooldownUntil: number;
}

interface BurstParticle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

const PARTICLE_POOL_SIZE = 72;
const BOARD_GUARD = BOARD_OUTER_HALF_SIZE + 0.65; // ~5.15m clear outside outer board rail
const DWARF_STAND_Y = 0.24;

// Pre-allocated math helpers (zero heap allocations inside render loop)
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();

let _cachedWoodTex: THREE.CanvasTexture | null = null;
let _cachedShadowTex: THREE.CanvasTexture | null = null;

function getWoodHandleTexture(): THREE.CanvasTexture {
  if (_cachedWoodTex) return _cachedWoodTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#a67b4d';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      const wave = Math.sin(y * 0.22) * 8;
      ctx.fillStyle =
        y % 6 === 0
          ? 'rgba(72, 44, 22, 0.34)'
          : y % 4 === 0
            ? 'rgba(218, 180, 128, 0.22)'
            : 'rgba(116, 78, 42, 0.16)';
      ctx.fillRect(0, y, 128, 1.5);
      ctx.fillStyle = 'rgba(60, 35, 18, 0.12)';
      ctx.fillRect((y * 13 + wave) & 127, y, 28, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _cachedWoodTex = tex;
  return tex;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  if (_cachedShadowTex) return _cachedShadowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = size * 0.5;
    const g = ctx.createRadialGradient(half, half, 2, half, half, half);
    g.addColorStop(0.0, 'rgba(18, 22, 12, 0.42)');
    g.addColorStop(0.55, 'rgba(18, 22, 12, 0.18)');
    g.addColorStop(1.0, 'rgba(18, 22, 12, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedShadowTex = tex;
  return tex;
}

/**
 * Builds a perimeter path strictly outside the game board [-5.15, 5.15]^2
 * and safely clear of Doc's rocking chair (-5.18, -4.25).
 */
function buildClearingRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number
): Array<{ x: number; z: number }> {
  const pts: Array<{ x: number; z: number }> = [];
  const inFront = (z: number) => z > -4.75;
  const fromFront = inFront(fromZ);
  const toFront = inFront(toZ);
  const fromSide = fromX < 0 ? -1 : 1;
  const toSide = toX < 0 ? -1 : 1;
  const backZ = -6.05;
  const sideX = (s: -1 | 1) => (s < 0 ? -6.55 : 6.55);

  const crossesBoard =
    (Math.min(fromX, toX) < BOARD_GUARD &&
      Math.max(fromX, toX) > -BOARD_GUARD &&
      Math.min(fromZ, toZ) < BOARD_GUARD &&
      Math.max(fromZ, toZ) > -BOARD_GUARD);

  if (fromFront && toFront && fromSide !== toSide) {
    pts.push({ x: sideX(fromSide), z: backZ });
    pts.push({ x: sideX(toSide), z: backZ });
  } else if (fromFront && !toFront && crossesBoard) {
    pts.push({ x: sideX(fromSide), z: backZ });
  } else if (!fromFront && toFront && crossesBoard) {
    pts.push({ x: sideX(toSide), z: backZ });
  } else if (crossesBoard) {
    const s: -1 | 1 = fromX + toX < 0 ? -1 : 1;
    pts.push({ x: sideX(s), z: Math.min(fromZ, toZ) - 0.6 });
  }
  pts.push({ x: toX, z: toZ });
  return pts;
}

function angleDiff(target: number, current: number): number {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Autonomous woodland gardening tools laid naturally around the clearing.
 * Dwarfs occasionally walk outside the game board to pick them up, water blooms,
 * turn soil, rake the meadow, trim a shrub, pitch hay, or push the wheelbarrow,
 * then return each tool to its resting spot.
 */
export class GardenToolsDirector {
  private readonly group = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly isMobile: boolean;
  private readonly enableShadows: boolean;
  private readonly dwarfMap = new Map<DwarfId, ForageDwarfRig>();
  private readonly tools: ToolInstance[] = [];

  // Shared particle pool (water droplets, soil clods, hay specks, leaf clippings)
  private readonly particles: BurstParticle[] = [];
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particlePos = new Float32Array(PARTICLE_POOL_SIZE * 3);
  private readonly particleCol = new Float32Array(PARTICLE_POOL_SIZE * 3);
  private readonly particlePoints: THREE.Points;

  private lastTime = 0;
  private nextDispatchAt = 5.5;
  private toolCursor = 0;
  private continuousMode = true;

  // Shared PBR materials
  private woodMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private darkWoodMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private ironMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private steelMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private brassMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private copperMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private terracottaMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private soilMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private redHandleMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private hayMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private foliageMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  private shadowMat: THREE.MeshBasicMaterial;

  constructor(
    parent: THREE.Group,
    dwarfs: ForageDwarfRig[],
    isMobile: boolean,
    enableShadows: boolean
  ) {
    this.isMobile = isMobile;
    this.enableShadows = enableShadows;
    this.group.name = 'WoodlandGardenTools';
    parent.add(this.group);

    for (const d of dwarfs) {
      this.dwarfMap.set(d.id, d);
    }

    const woodTex = getWoodHandleTexture();
    this.woodMat = this.makeMat({ map: woodTex, color: 0xffffff, roughness: 0.82, metalness: 0.02 });
    this.darkWoodMat = this.makeMat({ map: woodTex, color: 0x7c5433, roughness: 0.88, metalness: 0.02 });
    this.ironMat = this.makeMat({ color: 0x3b3f44, roughness: 0.56, metalness: 0.78 });
    this.steelMat = this.makeMat({ color: 0x8d959e, roughness: 0.36, metalness: 0.88 });
    this.brassMat = this.makeMat({ color: 0xc99c4a, roughness: 0.34, metalness: 0.86 });
    this.copperMat = this.makeMat({ color: 0xb96a42, roughness: 0.32, metalness: 0.84, clearcoat: 0.25 });
    this.terracottaMat = this.makeMat({ color: 0xb85f3e, roughness: 0.78, metalness: 0.02 });
    this.soilMat = this.makeMat({ color: 0x422d1d, roughness: 0.96, metalness: 0.0 });
    this.redHandleMat = this.makeMat({ color: 0x9e322a, roughness: 0.54, metalness: 0.06, clearcoat: 0.22 });
    this.hayMat = this.makeMat({ color: 0xcfb15e, roughness: 0.92, metalness: 0.0 });
    this.foliageMat = this.makeMat({ color: 0x3e7d34, roughness: 0.72, metalness: 0.02 });
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.materials.push(this.shadowMat);

    // Particle pool
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        age: 0,
        life: 0.6,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 4.5,
        r: 1,
        g: 1,
        b: 1,
      });
      this.particlePos[i * 3 + 1] = -10;
    }
    this.particleGeo = this.trackGeo(new THREE.BufferGeometry());
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleCol, 3));
    const pMat = new THREE.PointsMaterial({
      size: isMobile ? 0.085 : 0.1,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.materials.push(pMat);
    this.particlePoints = new THREE.Points(this.particleGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.group.add(this.particlePoints);

    this.buildAllToolsAndSpots();
  }

  private makeMat(opts: {
    color: number;
    roughness: number;
    metalness: number;
    map?: THREE.Texture;
    clearcoat?: number;
  }): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
    const base = {
      color: opts.color,
      roughness: opts.roughness,
      metalness: opts.metalness,
      map: opts.map,
    };
    const m = this.isMobile
      ? new THREE.MeshStandardMaterial(base)
      : new THREE.MeshPhysicalMaterial({
          ...base,
          clearcoat: opts.clearcoat ?? 0,
          clearcoatRoughness: 0.35,
        });
    this.materials.push(m);
    return m;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private shadowMesh(m: THREE.Mesh): THREE.Mesh {
    if (this.enableShadows) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    return m;
  }

  private makeContactShadow(rx: number, rz: number): THREE.Mesh {
    const g = this.trackGeo(new THREE.PlaneGeometry(rx * 2, rz * 2));
    const s = new THREE.Mesh(g, this.shadowMat);
    s.rotation.x = -Math.PI * 0.5;
    s.position.y = GROUND_Y + 0.008;
    s.renderOrder = 1;
    this.group.add(s);
    return s;
  }

  private addToolInstance(cfg: {
    kind: GardenToolKind;
    root: THREE.Group;
    shadowRx: number;
    shadowRz: number;
    restX: number;
    restZ: number;
    restY: number;
    restRotX: number;
    restRotY: number;
    restRotZ: number;
    workX: number;
    workZ: number;
    workYaw: number;
    particleKind: 'water' | 'soil' | 'hay' | 'leaf';
    propPos: THREE.Vector3;
    wheelGroup?: THREE.Group;
    shearBladeA?: THREE.Group;
    shearBladeB?: THREE.Group;
  }): void {
    cfg.root.position.set(cfg.restX, cfg.restY, cfg.restZ);
    cfg.root.rotation.set(cfg.restRotX, cfg.restRotY, cfg.restRotZ);
    this.group.add(cfg.root);

    const shadow = this.makeContactShadow(cfg.shadowRx, cfg.shadowRz);
    shadow.position.set(cfg.restX, GROUND_Y + 0.008, cfg.restZ);
    shadow.rotation.z = -cfg.restRotY;

    this.tools.push({
      kind: cfg.kind,
      root: cfg.root,
      shadow,
      wheelGroup: cfg.wheelGroup,
      shearBladeA: cfg.shearBladeA,
      shearBladeB: cfg.shearBladeB,
      restX: cfg.restX,
      restZ: cfg.restZ,
      restY: cfg.restY,
      restRotX: cfg.restRotX,
      restRotY: cfg.restRotY,
      restRotZ: cfg.restRotZ,
      workX: cfg.workX,
      workZ: cfg.workZ,
      workYaw: cfg.workYaw,
      particleKind: cfg.particleKind,
      propPos: cfg.propPos,
      activeBy: null,
      phase: 'idle',
      phaseStart: 0,
      phaseDur: 0,
      waypoints: [],
      wpIdx: 0,
      toolHiddenByUs: false,
      workCycles: 3,
      lastCycleEmit: -1,
      wheelAngle: 0,
      lastX: cfg.restX,
      lastZ: cfg.restZ,
      cooldownUntil: 0,
    });
  }

  private buildAllToolsAndSpots(): void {
    // 1) Copper Watering Can + tiny blooming woodland bed (back-left clearing)
    const can = this.buildWateringCan();
    this.buildWateringBed(-5.65, -6.95);
    this.addToolInstance({
      kind: 'watering-can',
      root: can,
      shadowRx: 0.34,
      shadowRz: 0.24,
      restX: -6.35,
      restZ: -6.45,
      restY: GROUND_Y,
      restRotX: 0,
      restRotY: 0.55,
      restRotZ: 0,
      workX: -5.45,
      workZ: -6.28,
      workYaw: Math.PI + 0.35,
      particleKind: 'water',
      propPos: new THREE.Vector3(-5.65, GROUND_Y + 0.14, -6.95),
    });

    // 2) Wooden Wheelbarrow (far-left flank outside reserve lane)
    const { group: barrow, wheel } = this.buildWheelbarrow();
    this.addToolInstance({
      kind: 'wheelbarrow',
      root: barrow,
      shadowRx: 0.48,
      shadowRz: 0.72,
      restX: -7.15,
      restZ: -1.25,
      restY: GROUND_Y,
      restRotX: 0,
      restRotY: 0.18,
      restRotZ: 0,
      workX: -7.0,
      workZ: 1.55,
      workYaw: 0.08,
      particleKind: 'soil',
      propPos: new THREE.Vector3(-7.0, GROUND_Y + 0.38, 1.55),
      wheelGroup: wheel,
    });

    // 3) Forged Garden Spade + turned soil patch (back-right clearing)
    const spade = this.buildSpade();
    this.buildSoilMound(6.95, -4.35, 0.42);
    this.addToolInstance({
      kind: 'spade',
      root: spade,
      shadowRx: 0.16,
      shadowRz: 0.54,
      restX: 6.85,
      restZ: -5.3,
      restY: GROUND_Y + 0.04,
      restRotX: Math.PI * 0.5 - 0.06,
      restRotY: -0.72,
      restRotZ: 0.12,
      workX: 6.45,
      workZ: -4.45,
      workYaw: Math.PI * 0.5 - 0.18,
      particleKind: 'soil',
      propPos: new THREE.Vector3(6.95, GROUND_Y + 0.08, -4.35),
    });

    // 4) Iron Garden Rake (back-left clearing)
    const rake = this.buildRake();
    this.addToolInstance({
      kind: 'rake',
      root: rake,
      shadowRx: 0.24,
      shadowRz: 0.56,
      restX: -3.55,
      restZ: -7.15,
      restY: GROUND_Y + 0.045,
      restRotX: Math.PI * 0.5 - 0.04,
      restRotY: 0.42,
      restRotZ: 0.05,
      workX: -2.65,
      workZ: -6.95,
      workYaw: 0.22,
      particleKind: 'hay',
      propPos: new THREE.Vector3(-2.45, GROUND_Y + 0.04, -6.45),
    });

    // 5) Forged Hand Hoe + small weeded patch (right flank outside reserve lane)
    const hoe = this.buildHoe();
    this.buildSoilMound(7.35, -0.35, 0.34);
    this.addToolInstance({
      kind: 'hoe',
      root: hoe,
      shadowRx: 0.18,
      shadowRz: 0.52,
      restX: 6.95,
      restZ: -1.65,
      restY: GROUND_Y + 0.05,
      restRotX: Math.PI * 0.5 - 0.04,
      restRotY: -0.45,
      restRotZ: 0.18,
      workX: 6.85,
      workZ: -0.35,
      workYaw: Math.PI * 0.5,
      particleKind: 'soil',
      propPos: new THREE.Vector3(7.35, GROUND_Y + 0.06, -0.35),
    });

    // 6) Three-Tine Pitchfork + cozy golden hay/leaf tuft (back-right meadow)
    const fork = this.buildPitchfork();
    this.buildHayTuft(4.65, -7.2);
    this.addToolInstance({
      kind: 'pitchfork',
      root: fork,
      shadowRx: 0.2,
      shadowRz: 0.56,
      restX: 6.05,
      restZ: -7.35,
      restY: GROUND_Y + 0.04,
      restRotX: Math.PI * 0.5 - 0.04,
      restRotY: -1.12,
      restRotZ: 0.08,
      workX: 5.05,
      workZ: -6.95,
      workYaw: -Math.PI * 0.72,
      particleKind: 'hay',
      propPos: new THREE.Vector3(4.65, GROUND_Y + 0.12, -7.2),
    });

    // 7) Pruning Shears + potted miniature shrub (front-right corner clear of dock)
    const { group: shears, bladeA, bladeB } = this.buildPruningShears();
    this.buildPottedPlant(5.65, 5.1, 'shrub');
    this.addToolInstance({
      kind: 'shears',
      root: shears,
      shadowRx: 0.18,
      shadowRz: 0.18,
      restX: 6.18,
      restZ: 5.15,
      restY: GROUND_Y + 0.032,
      restRotX: Math.PI * 0.5,
      restRotY: 0.62,
      restRotZ: 0,
      workX: 5.65,
      workZ: 4.55,
      workYaw: 0.0,
      particleKind: 'leaf',
      propPos: new THREE.Vector3(5.65, GROUND_Y + 0.44, 5.1),
      shearBladeA: bladeA,
      shearBladeB: bladeB,
    });

    // 8) Hand Trowel + terracotta tulip pot (front-left corner clear of dock)
    const trowel = this.buildTrowel();
    this.buildPottedPlant(-5.65, 5.1, 'tulip');
    this.addToolInstance({
      kind: 'trowel',
      root: trowel,
      shadowRx: 0.15,
      shadowRz: 0.22,
      restX: -6.18,
      restZ: 5.15,
      restY: GROUND_Y + 0.035,
      restRotX: Math.PI * 0.5 - 0.05,
      restRotY: -0.48,
      restRotZ: 0.08,
      workX: -5.65,
      workZ: 4.55,
      workYaw: 0.0,
      particleKind: 'soil',
      propPos: new THREE.Vector3(-5.65, GROUND_Y + 0.3, 5.1),
    });
  }

  // ---- COMPOSITE MULTI-PART PROCEDURAL TOOL BUILDERS ----

  private buildWateringCan(): THREE.Group {
    const g = new THREE.Group();
    const bodyPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.19, 0),
      new THREE.Vector2(0.175, 0.32),
      new THREE.Vector2(0.13, 0.35),
      new THREE.Vector2(0.13, 0.39),
      new THREE.Vector2(0.0, 0.39),
    ];
    const body = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(bodyPts, 18)), this.copperMat));
    g.add(body);

    // Decorative brass belly & rim bands
    const bandBot = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.186, 0.012, 8, 22)), this.brassMat);
    bandBot.rotation.x = Math.PI * 0.5;
    bandBot.position.y = 0.06;
    const bandTop = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.174, 0.012, 8, 22)), this.brassMat);
    bandTop.rotation.x = Math.PI * 0.5;
    bandTop.position.y = 0.3;
    g.add(bandBot, bandTop);

    // Curved tubular spout pointing forward (+Z)
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.09, 0.16),
      new THREE.Vector3(0, 0.22, 0.34),
      new THREE.Vector3(0, 0.36, 0.44),
    ]);
    const spout = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(spoutCurve, 12, 0.026, 8, false)), this.copperMat));
    g.add(spout);

    // Brass sprinkler rose head
    const rose = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.062, 0.028, 0.055, 14)), this.brassMat));
    rose.position.set(0, 0.38, 0.46);
    rose.rotation.x = 0.72;
    g.add(rose);

    // Rear curved pouring handle (-Z)
    const rearCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.33, -0.15),
      new THREE.Vector3(0, 0.3, -0.3),
      new THREE.Vector3(0, 0.12, -0.29),
      new THREE.Vector3(0, 0.08, -0.16),
    ]);
    g.add(this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(rearCurve, 14, 0.017, 8, false)), this.brassMat)));

    // Arched top carry bow
    const topBow = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.32, 0),
      new THREE.Vector3(-0.1, 0.51, 0),
      new THREE.Vector3(0.1, 0.51, 0),
      new THREE.Vector3(0.15, 0.32, 0),
    ]);
    g.add(this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(topBow, 14, 0.015, 8, false)), this.brassMat)));

    // Water glint disc inside the top opening
    const waterMat = this.makeMat({ color: 0x6ba8c4, roughness: 0.12, metalness: 0.1, clearcoat: 0.8 });
    const water = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.112, 16)), waterMat);
    water.rotation.x = -Math.PI * 0.5;
    water.position.y = 0.392;
    g.add(water);
    return g;
  }

  private buildWheelbarrow(): { group: THREE.Group; wheel: THREE.Group } {
    const g = new THREE.Group();
    // Twin sculpted oak frame rails / handles
    const railGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 1.38, 10));
    for (const s of [-1, 1]) {
      const rail = this.shadowMesh(new THREE.Mesh(railGeo, this.darkWoodMat));
      rail.rotation.x = Math.PI * 0.5;
      rail.position.set(s * 0.24, 0.3, -0.02);
      rail.rotation.z = s * 0.06;
      g.add(rail);

      // Rear resting legs flush on ground (y = 0)
      const leg = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.045, 0.3, 0.045)), this.darkWoodMat));
      leg.position.set(s * 0.22, 0.15, -0.34);
      g.add(leg);

      // Brass-tipped grip end
      const grip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.026, 0.14, 10)), this.redHandleMat);
      grip.rotation.x = Math.PI * 0.5;
      grip.position.set(s * 0.28, 0.3, -0.71);
      g.add(grip);
    }

    // Sloped wooden tray body
    const trayFloor = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.036, 0.68)), this.woodMat));
    trayFloor.position.set(0, 0.34, 0.04);
    g.add(trayFloor);

    const sideGeo = this.trackGeo(new THREE.BoxGeometry(0.035, 0.24, 0.7));
    for (const s of [-1, 1]) {
      const side = this.shadowMesh(new THREE.Mesh(sideGeo, this.woodMat));
      side.position.set(s * 0.3, 0.45, 0.04);
      side.rotation.z = -s * 0.24;
      g.add(side);
    }
    const frontBoard = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 0.26, 0.035)), this.woodMat));
    frontBoard.position.set(0, 0.45, 0.39);
    frontBoard.rotation.x = 0.28;
    g.add(frontBoard);
    const backBoard = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.22, 0.035)), this.woodMat));
    backBoard.position.set(0, 0.44, -0.3);
    backBoard.rotation.x = -0.22;
    g.add(backBoard);

    // Rich mound of soil & two tiny green sprouts inside tray
    const dirt = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.28, 12, 10)), this.soilMat);
    dirt.scale.set(0.95, 0.44, 1.05);
    dirt.position.set(0, 0.46, 0.04);
    g.add(dirt);
    for (const [lx, lz, rot] of [
      [-0.08, 0.1, 0.4],
      [0.11, -0.04, -0.5],
    ]) {
      const leaf = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.045, 0.12, 6)), this.foliageMat);
      leaf.position.set(lx, 0.6, lz);
      leaf.rotation.set(0.28, rot, 0.2);
      g.add(leaf);
    }

    // Spoked front wheel with iron rim (rotates around local X as it rolls forward along +Z)
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.24, 0.56);
    const tire = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.22, 0.024, 10, 22)), this.ironMat));
    tire.rotation.y = Math.PI * 0.5;
    wheel.add(tire);
    const rim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.195, 0.02, 8, 22)), this.darkWoodMat);
    rim.rotation.y = Math.PI * 0.5;
    wheel.add(rim);
    const hub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12)), this.ironMat);
    hub.rotation.z = Math.PI * 0.5;
    wheel.add(hub);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.39, 6)), this.darkWoodMat);
      spoke.rotation.x = (i * Math.PI) / 3;
      wheel.add(spoke);
    }
    g.add(wheel);

    return { group: g, wheel };
  }

  private buildSpade(): THREE.Group {
    const g = new THREE.Group();
    // Ash wood shaft along Y (blade bottom at y = 0, grip at y = 1.06)
    const shaft = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.78, 10)), this.woodMat));
    shaft.position.y = 0.61;
    g.add(shaft);

    // Brass ferrule socket
    const ferrule = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.1, 10)), this.brassMat);
    ferrule.position.y = 0.27;
    g.add(ferrule);

    // D-grip crossbar handle
    const barL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8)), this.woodMat);
    barL.position.set(-0.045, 1.02, 0);
    barL.rotation.z = -0.35;
    const barR = barL.clone();
    barR.position.x = 0.045;
    barR.rotation.z = 0.35;
    const grip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 8)), this.redHandleMat);
    grip.rotation.z = Math.PI * 0.5;
    grip.position.y = 1.075;
    g.add(barL, barR, grip);

    // Sculpted forged steel blade
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.11, 0.25);
    bladeShape.lineTo(0.11, 0.25);
    bladeShape.lineTo(0.1, 0.06);
    bladeShape.quadraticCurveTo(0, -0.02, -0.1, 0.06);
    bladeShape.closePath();
    const bladeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(bladeShape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2 })
    );
    bladeGeo.translate(0, 0, -0.007);
    const blade = this.shadowMesh(new THREE.Mesh(bladeGeo, this.steelMat));
    g.add(blade);
    return g;
  }

  private buildRake(): THREE.Group {
    const g = new THREE.Group();
    const shaft = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.021, 0.023, 1.06, 10)), this.woodMat));
    shaft.position.y = 0.56;
    g.add(shaft);

    const head = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.036, 0.036)), this.ironMat));
    head.position.y = 0.07;
    g.add(head);

    // Twin brass brace struts
    for (const s of [-1, 1]) {
      const brace = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6)), this.brassMat);
      brace.position.set(s * 0.08, 0.145, 0);
      brace.rotation.z = -s * 0.65;
      g.add(brace);
    }

    // 7 tapered iron tines pointing forward (+Z when held)
    const tineGeo = this.trackGeo(new THREE.ConeGeometry(0.011, 0.11, 6));
    for (let i = 0; i < 7; i++) {
      const x = -0.2 + (i / 6) * 0.4;
      const tine = this.shadowMesh(new THREE.Mesh(tineGeo, this.steelMat));
      tine.position.set(x, 0.065, 0.062);
      tine.rotation.x = Math.PI * 0.5;
      g.add(tine);
    }
    return g;
  }

  private buildHoe(): THREE.Group {
    const g = new THREE.Group();
    const shaft = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.98, 10)), this.woodMat));
    shaft.position.y = 0.54;
    g.add(shaft);

    const collar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10)), this.ironMat);
    collar.position.y = 0.085;
    g.add(collar);

    const blade = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.016)), this.steelMat));
    blade.position.set(0, 0.04, 0.085);
    blade.rotation.x = -1.2;
    g.add(blade);
    return g;
  }

  private buildPitchfork(): THREE.Group {
    const g = new THREE.Group();
    const shaft = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.021, 0.023, 0.88, 10)), this.woodMat));
    shaft.position.y = 0.68;
    g.add(shaft);

    const ferrule = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.027, 0.03, 0.09, 10)), this.brassMat);
    ferrule.position.y = 0.27;
    g.add(ferrule);

    // Three curved slender steel tines
    const baseBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.028, 0.028)), this.ironMat);
    baseBar.position.y = 0.24;
    g.add(baseBar);

    for (const tx of [-0.1, 0, 0.1]) {
      const tineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx, 0.24, 0),
        new THREE.Vector3(tx, 0.11, 0.02),
        new THREE.Vector3(tx, 0.0, 0.07),
      ]);
      g.add(this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(tineCurve, 8, 0.01, 6, false)), this.steelMat)));
    }
    return g;
  }

  private buildPruningShears(): { group: THREE.Group; bladeA: THREE.Group; bladeB: THREE.Group } {
    const g = new THREE.Group();
    const makeHalf = (side: -1 | 1): THREE.Group => {
      const half = new THREE.Group();
      const handle = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.017, 0.14, 4, 8)), this.redHandleMat));
      handle.position.set(side * 0.032, 0.08, 0);
      handle.rotation.z = side * 0.28;
      half.add(handle);

      const blade = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.032, 0.14, 0.008)), this.steelMat));
      blade.position.set(-side * 0.014, -0.065, side * 0.004);
      blade.rotation.z = side * 0.18;
      half.add(blade);
      return half;
    };
    const bladeA = makeHalf(-1);
    const bladeB = makeHalf(1);
    bladeA.position.y = 0.0;
    bladeB.position.y = 0.0;
    const pivot = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.028, 12)), this.brassMat);
    pivot.rotation.x = Math.PI * 0.5;
    g.add(bladeA, bladeB, pivot);
    return { group: g, bladeA, bladeB };
  }

  private buildTrowel(): THREE.Group {
    const g = new THREE.Group();
    const handle = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.02, 0.15, 10)), this.woodMat));
    handle.position.y = 0.24;
    g.add(handle);
    const ferrule = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.021, 0.022, 0.04, 10)), this.brassMat);
    ferrule.position.y = 0.16;
    g.add(ferrule);
    const scoop = this.shadowMesh(
      new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.055, 0.012, 0.16, 10, 1, false, 0, Math.PI)), this.steelMat)
    );
    scoop.rotation.x = Math.PI;
    scoop.position.set(0, 0.08, 0.01);
    g.add(scoop);
    return g;
  }

  // ---- COZY COMPANION WORK PATCHES ----

  private buildWateringBed(x: number, z: number): void {
    const bed = new THREE.Group();
    bed.position.set(x, GROUND_Y, z);
    const mound = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 0.06, 14)), this.soilMat);
    mound.position.y = 0.02;
    bed.add(mound);
    const petalColors = [0xf287a8, 0xf7d046, 0x7cb8f7];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const fx = Math.cos(a) * 0.2;
      const fz = Math.sin(a) * 0.18;
      const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.2, 6)), this.foliageMat);
      stem.position.set(fx, 0.12, fz);
      const blossom = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.058, 10, 8)),
        this.makeMat({ color: petalColors[i], roughness: 0.62, metalness: 0.02 })
      );
      blossom.scale.set(1.15, 0.65, 1.15);
      blossom.position.set(fx, 0.23, fz);
      bed.add(stem, blossom);
    }
    this.group.add(bed);
  }

  private buildSoilMound(x: number, z: number, r: number): void {
    const mound = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(r, 12, 8)), this.soilMat));
    mound.scale.set(1.15, 0.22, 0.95);
    mound.position.set(x, GROUND_Y + 0.01, z);
    this.group.add(mound);
  }

  private buildHayTuft(x: number, z: number): void {
    const tuft = new THREE.Group();
    tuft.position.set(x, GROUND_Y, z);
    const pile = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.32, 1)), this.hayMat));
    pile.scale.set(1.3, 0.48, 1.1);
    pile.position.y = 0.08;
    tuft.add(pile);
    for (let i = 0; i < 6; i++) {
      const straw = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.018, 0.024)), this.hayMat);
      straw.position.set((i - 2.5) * 0.07, 0.14 + (i % 2) * 0.05, Math.sin(i * 1.9) * 0.1);
      straw.rotation.set(0.15, i * 0.72, 0.22);
      tuft.add(straw);
    }
    this.group.add(tuft);
  }

  private buildPottedPlant(x: number, z: number, kind: 'shrub' | 'tulip'): void {
    const g = new THREE.Group();
    g.position.set(x, GROUND_Y, z);
    const potPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.16, 0),
      new THREE.Vector2(0.22, 0.26),
      new THREE.Vector2(0.24, 0.28),
      new THREE.Vector2(0.24, 0.33),
      new THREE.Vector2(0.2, 0.33),
      new THREE.Vector2(0.19, 0.27),
      new THREE.Vector2(0, 0.27),
    ];
    const pot = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(potPts, 16)), this.terracottaMat));
    g.add(pot);
    const dirt = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.19, 14)), this.soilMat);
    dirt.rotation.x = -Math.PI * 0.5;
    dirt.position.y = 0.285;
    g.add(dirt);
    if (kind === 'shrub') {
      const bush = this.shadowMesh(new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.22, 1)), this.foliageMat));
      bush.scale.set(1.05, 0.95, 1.05);
      bush.position.y = 0.45;
      g.add(bush);
    } else {
      const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.015, 0.018, 0.28, 6)), this.foliageMat);
      stem.position.y = 0.41;
      const cup = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(0.085, 0.14, 10, 1, true)),
        this.makeMat({ color: 0xd94356, roughness: 0.5, metalness: 0.02, clearcoat: 0.2 })
      );
      cup.rotation.x = Math.PI;
      cup.position.y = 0.55;
      g.add(stem, cup);
    }
    this.group.add(g);
  }

  // ---- PARTICLE EMITTER ----

  private emitParticles(kind: 'water' | 'soil' | 'hay' | 'leaf', x: number, y: number, z: number, count: number): void {
    let emitted = 0;
    for (let i = 0; i < PARTICLE_POOL_SIZE && emitted < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.age = 0;
      p.x = x + (Math.random() - 0.5) * 0.16;
      p.y = y + Math.random() * 0.08;
      p.z = z + (Math.random() - 0.5) * 0.16;
      if (kind === 'water') {
        p.life = 0.52 + Math.random() * 0.25;
        p.vx = (Math.random() - 0.5) * 0.45;
        p.vy = -0.3 + Math.random() * 0.25;
        p.vz = (Math.random() - 0.5) * 0.45;
        p.gravity = 3.8;
        p.r = 0.52;
        p.g = 0.82;
        p.b = 0.98;
      } else if (kind === 'soil') {
        p.life = 0.55 + Math.random() * 0.25;
        p.vx = (Math.random() - 0.5) * 1.1;
        p.vy = 1.2 + Math.random() * 0.9;
        p.vz = (Math.random() - 0.5) * 1.1;
        p.gravity = 5.4;
        p.r = 0.36;
        p.g = 0.23;
        p.b = 0.14;
      } else if (kind === 'hay') {
        p.life = 0.72 + Math.random() * 0.35;
        p.vx = (Math.random() - 0.5) * 0.95;
        p.vy = 0.9 + Math.random() * 0.7;
        p.vz = (Math.random() - 0.5) * 0.95;
        p.gravity = 2.1;
        p.r = 0.88;
        p.g = 0.74;
        p.b = 0.34;
      } else {
        p.life = 0.82 + Math.random() * 0.38;
        p.vx = (Math.random() - 0.5) * 0.85;
        p.vy = 0.65 + Math.random() * 0.55;
        p.vz = (Math.random() - 0.5) * 0.85;
        p.gravity = 1.5;
        p.r = 0.28;
        p.g = 0.68;
        p.b = 0.24;
      }
      emitted++;
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.particlePos[i * 3 + 1] = -10;
        continue;
      }
      anyActive = true;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < GROUND_Y + 0.02) {
        p.y = GROUND_Y + 0.02;
        p.vy = Math.abs(p.vy) * 0.15;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      this.particlePos[i * 3] = p.x;
      this.particlePos[i * 3 + 1] = p.y;
      this.particlePos[i * 3 + 2] = p.z;
      this.particleCol[i * 3] = p.r;
      this.particleCol[i * 3 + 1] = p.g;
      this.particleCol[i * 3 + 2] = p.b;
    }
    if (anyActive || this.particlePoints.visible) {
      this.particlePoints.visible = anyActive;
      (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.particleGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  // ---- PUBLIC API (mirrors WoodlandForageDirector) ----

  public setVisible(show: boolean): void {
    this.group.visible = show;
  }

  public setContinuousMode(active: boolean): void {
    this.continuousMode = active;
  }

  public isDwarfActive(id: DwarfId): boolean {
    for (let i = 0; i < this.tools.length; i++) {
      if (this.tools[i].activeBy === id) return true;
    }
    return false;
  }

  public cancelDwarf(id: DwarfId): void {
    for (let i = 0; i < this.tools.length; i++) {
      const tool = this.tools[i];
      if (tool.activeBy !== id) continue;
      this.restoreToolToRest(tool);
      const d = this.dwarfMap.get(id);
      if (d && tool.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
        d.toolGroup.visible = true;
      }
      tool.toolHiddenByUs = false;
      tool.activeBy = null;
      tool.phase = 'idle';
      tool.cooldownUntil = this.lastTime + 14;
      if (d) {
        d.leftArm.rotation.set(0, 0, 0);
        d.rightArm.rotation.set(0, 0, 0);
        d.body.rotation.x = 0;
        d.head.rotation.x = 0;
      }
    }
  }

  private restoreToolToRest(tool: ToolInstance): void {
    tool.root.position.set(tool.restX, tool.restY, tool.restZ);
    tool.root.rotation.set(tool.restRotX, tool.restRotY, tool.restRotZ);
    tool.shadow.position.set(tool.restX, GROUND_Y + 0.008, tool.restZ);
    tool.shadow.rotation.z = -tool.restRotY;
    tool.shadow.visible = true;
    if (tool.shearBladeA && tool.shearBladeB) {
      tool.shearBladeA.rotation.z = 0;
      tool.shearBladeB.rotation.z = 0;
    }
    tool.lastX = tool.restX;
    tool.lastZ = tool.restZ;
  }

  private moveDwarfAlongWaypoints(
    d: ForageDwarfRig,
    tool: ToolInstance,
    speed: number,
    t: number,
    dt: number
  ): boolean {
    if (tool.wpIdx >= tool.waypoints.length) return true;
    const wp = tool.waypoints[tool.wpIdx];
    const dx = wp.x - d.root.position.x;
    const dz = wp.z - d.root.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.08) {
      tool.wpIdx++;
      return tool.wpIdx >= tool.waypoints.length;
    }
    const step = Math.min(dist, speed * dt);
    const nx = dx / dist;
    const nz = dz / dist;
    d.root.position.x += nx * step;
    d.root.position.z += nz * step;
    d.root.position.y = THREE.MathUtils.damp(
      d.root.position.y,
      DWARF_STAND_Y + Math.abs(Math.sin(t * 7.2 + d.homePos.x)) * 0.032,
      14,
      dt
    );
    const desiredYaw = Math.atan2(nx, nz);
    d.root.rotation.y += angleDiff(desiredYaw, d.root.rotation.y) * Math.min(1, dt * 8.5);
    return false;
  }

  private positionHeldTool(d: ForageDwarfRig, tool: ToolInstance, forwardOff: number, upOff: number, sideOff = 0): void {
    _tmpForward.set(Math.sin(d.root.rotation.y), 0, Math.cos(d.root.rotation.y));
    _tmpRight.set(_tmpForward.z, 0, -_tmpForward.x);
    tool.root.position.set(
      d.root.position.x + _tmpForward.x * forwardOff + _tmpRight.x * sideOff,
      d.root.position.y + upOff,
      d.root.position.z + _tmpForward.z * forwardOff + _tmpRight.z * sideOff
    );
    tool.shadow.position.set(tool.root.position.x, GROUND_Y + 0.008, tool.root.position.z);
    tool.shadow.rotation.z = -d.root.rotation.y;
  }

  public update(t: number, dt: number, canDwarfUse: (id: DwarfId) => boolean): void {
    this.lastTime = t;
    this.updateParticles(dt);

    // Count active gardening dwarfs (keep it charming & occasional!)
    let activeCount = 0;
    for (let i = 0; i < this.tools.length; i++) {
      if (this.tools[i].activeBy !== null) activeCount++;
    }
    const maxConcurrent = this.continuousMode ? 2 : 1;

    if (activeCount < maxConcurrent && t >= this.nextDispatchAt) {
      // Pick the next available tool & an idle dwarf outside the board
      for (let attempt = 0; attempt < this.tools.length; attempt++) {
        const tool = this.tools[(this.toolCursor + attempt) % this.tools.length];
        if (tool.activeBy !== null || t < tool.cooldownUntil) continue;
        let chosen: ForageDwarfRig | null = null;
        for (const d of this.dwarfMap.values()) {
          if (this.isDwarfActive(d.id)) continue;
          if (!canDwarfUse(d.id)) continue;
          chosen = d;
          break;
        }
        if (chosen) {
          this.toolCursor = (this.toolCursor + attempt + 1) % this.tools.length;
          tool.activeBy = chosen.id;
          tool.phase = 'walk-to-tool';
          tool.phaseStart = t;
          tool.phaseDur = 0;
          tool.lastCycleEmit = -1;
          tool.workCycles = tool.kind === 'wheelbarrow' ? 1 : 3;
          tool.waypoints = buildClearingRoute(chosen.root.position.x, chosen.root.position.z, tool.restX, tool.restZ);
          tool.wpIdx = 0;
          this.nextDispatchAt = t + (this.continuousMode ? 9 + Math.random() * 8 : 16 + Math.random() * 14);
          break;
        }
      }
      if (activeCount === 0 && t >= this.nextDispatchAt) {
        this.nextDispatchAt = t + 3.5;
      }
    }

    // Update each active gardening tool session
    for (let i = 0; i < this.tools.length; i++) {
      const tool = this.tools[i];
      if (!tool.activeBy) continue;
      const d = this.dwarfMap.get(tool.activeBy);
      if (!d) {
        this.restoreToolToRest(tool);
        tool.activeBy = null;
        tool.phase = 'idle';
        continue;
      }

      if (tool.phase === 'walk-to-tool') {
        const swing = Math.sin(t * 7.2) * 0.42;
        d.leftArm.rotation.set(swing, 0, -0.1);
        d.rightArm.rotation.set(-swing, 0, 0.1);
        d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.08, 8, dt);
        const arrived = this.moveDwarfAlongWaypoints(d, tool, 1.05, t, dt);
        if (arrived) {
          tool.phase = 'pick-up';
          tool.phaseStart = t;
          tool.phaseDur = 0.65;
          if (d.toolGroup && d.toolGroup.visible) {
            d.toolGroup.visible = false;
            tool.toolHiddenByUs = true;
          }
        }
      } else if (tool.phase === 'pick-up') {
        const u = Math.min(1, (t - tool.phaseStart) / tool.phaseDur);
        const bend = Math.sin(u * Math.PI);
        d.body.rotation.x = bend * 0.58;
        d.head.rotation.x = bend * 0.25;
        d.leftArm.rotation.set(-bend * 0.85, 0, -0.12);
        d.rightArm.rotation.set(-bend * 0.85, 0, 0.12);
        if (u >= 1) {
          tool.phase = 'walk-to-work';
          tool.phaseStart = t;
          tool.waypoints = buildClearingRoute(d.root.position.x, d.root.position.z, tool.workX, tool.workZ);
          tool.wpIdx = 0;
          tool.lastX = tool.root.position.x;
          tool.lastZ = tool.root.position.z;
        }
      } else if (tool.phase === 'walk-to-work') {
        const walkSpeed = tool.kind === 'wheelbarrow' ? 0.82 : 1.0;
        const arrived = this.moveDwarfAlongWaypoints(d, tool, walkSpeed, t, dt);
        if (tool.kind === 'wheelbarrow') {
          d.leftArm.rotation.set(-0.72, 0, -0.2);
          d.rightArm.rotation.set(-0.72, 0, 0.2);
          d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.16, 8, dt);
          this.positionHeldTool(d, tool, 0.78, -DWARF_STAND_Y + GROUND_Y + 0.02);
          tool.root.rotation.set(0.05, d.root.rotation.y, 0);
          const distStep = Math.hypot(tool.root.position.x - tool.lastX, tool.root.position.z - tool.lastZ);
          tool.wheelAngle += distStep / 0.22;
          if (tool.wheelGroup) tool.wheelGroup.rotation.x = tool.wheelAngle;
          tool.lastX = tool.root.position.x;
          tool.lastZ = tool.root.position.z;
        } else {
          d.leftArm.rotation.set(-0.55, 0, -0.14);
          d.rightArm.rotation.set(-0.62, 0, 0.14);
          d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.06, 8, dt);
          this.positionHeldTool(d, tool, 0.36, 0.28, tool.kind === 'watering-can' ? 0.12 : 0.08);
          tool.root.rotation.set(0.22, d.root.rotation.y, tool.kind === 'watering-can' ? 0 : -0.12);
        }
        if (arrived) {
          tool.phase = 'work';
          tool.phaseStart = t;
          tool.phaseDur = tool.kind === 'wheelbarrow' ? 1.8 : 4.2;
          tool.lastCycleEmit = -1;
        }
      } else if (tool.phase === 'work') {
        const elapsed = t - tool.phaseStart;
        const u = Math.min(1, elapsed / tool.phaseDur);
        d.root.rotation.y += angleDiff(tool.workYaw, d.root.rotation.y) * Math.min(1, dt * 6);
        d.root.position.y = THREE.MathUtils.damp(d.root.position.y, DWARF_STAND_Y, 10, dt);

        if (tool.kind === 'watering-can') {
          const tip = Math.sin(u * Math.PI);
          d.body.rotation.x = 0.22 + tip * 0.14;
          d.head.rotation.x = 0.24;
          d.leftArm.rotation.set(-0.65 - tip * 0.22, 0, -0.16);
          d.rightArm.rotation.set(-0.92 - tip * 0.3, 0, 0.12);
          this.positionHeldTool(d, tool, 0.4, 0.34, 0);
          tool.root.rotation.set(0.68 * tip, d.root.rotation.y, 0);
          const tick = Math.floor(elapsed * 7);
          if (tip > 0.45 && tick !== tool.lastCycleEmit) {
            tool.lastCycleEmit = tick;
            _tmpForward.set(Math.sin(d.root.rotation.y), 0, Math.cos(d.root.rotation.y));
            this.emitParticles(
              'water',
              tool.root.position.x + _tmpForward.x * 0.46,
              tool.root.position.y + 0.18,
              tool.root.position.z + _tmpForward.z * 0.46,
              3
            );
          }
        } else if (tool.kind === 'wheelbarrow') {
          // Pause, gently admire & pat the soil load before wheeling it back
          d.body.rotation.x = 0.14 + Math.sin(elapsed * 3.5) * 0.08;
          d.head.rotation.x = 0.28;
          d.leftArm.rotation.set(-0.55, 0, -0.2);
          d.rightArm.rotation.set(-0.7 + Math.sin(elapsed * 5) * 0.24, 0, 0.14);
          this.positionHeldTool(d, tool, 0.78, -DWARF_STAND_Y + GROUND_Y);
          tool.root.rotation.set(0, d.root.rotation.y, 0);
        } else if (tool.kind === 'spade' || tool.kind === 'hoe' || tool.kind === 'pitchfork') {
          const cycle = elapsed * 2.1;
          const wave = Math.sin(cycle * Math.PI);
          d.body.rotation.x = 0.16 + Math.max(0, wave) * 0.34;
          d.head.rotation.x = 0.2;
          d.leftArm.rotation.set(-0.72 - wave * 0.32, 0, -0.15);
          d.rightArm.rotation.set(-0.62 - wave * 0.28, 0, 0.15);
          this.positionHeldTool(d, tool, 0.42 + wave * 0.12, 0.18 - wave * 0.08, 0.06);
          tool.root.rotation.set(0.32 + wave * 0.55, d.root.rotation.y, 0);
          const cycIdx = Math.floor(cycle);
          if (wave > 0.7 && cycIdx !== tool.lastCycleEmit) {
            tool.lastCycleEmit = cycIdx;
            this.emitParticles(tool.particleKind, tool.propPos.x, tool.propPos.y + 0.05, tool.propPos.z, 5);
          }
        } else if (tool.kind === 'rake') {
          const stroke = Math.sin(elapsed * 4.4);
          d.body.rotation.x = 0.22 + stroke * 0.1;
          d.head.rotation.x = 0.22;
          d.leftArm.rotation.set(-0.62 - stroke * 0.22, 0, -0.16);
          d.rightArm.rotation.set(-0.62 - stroke * 0.22, 0, 0.16);
          this.positionHeldTool(d, tool, 0.46 + stroke * 0.18, 0.12);
          tool.root.rotation.set(0.88 + stroke * 0.15, d.root.rotation.y, 0);
          const cycIdx = Math.floor(elapsed * 2.2);
          if (Math.abs(stroke) > 0.85 && cycIdx !== tool.lastCycleEmit) {
            tool.lastCycleEmit = cycIdx;
            this.emitParticles('hay', tool.propPos.x, tool.propPos.y + 0.06, tool.propPos.z, 4);
          }
        } else if (tool.kind === 'shears') {
          const snip = Math.abs(Math.sin(elapsed * 6.5));
          d.body.rotation.x = 0.22;
          d.head.rotation.x = 0.14;
          d.leftArm.rotation.set(-0.85, 0, -0.14);
          d.rightArm.rotation.set(-0.85, 0, 0.14);
          this.positionHeldTool(d, tool, 0.36, 0.34);
          tool.root.rotation.set(Math.PI * 0.5, d.root.rotation.y, 0);
          if (tool.shearBladeA && tool.shearBladeB) {
            tool.shearBladeA.rotation.z = -snip * 0.34;
            tool.shearBladeB.rotation.z = snip * 0.34;
          }
          const cycIdx = Math.floor(elapsed * 3.25);
          if (snip < 0.18 && cycIdx !== tool.lastCycleEmit) {
            tool.lastCycleEmit = cycIdx;
            this.emitParticles('leaf', tool.propPos.x, tool.propPos.y, tool.propPos.z, 4);
          }
        } else if (tool.kind === 'trowel') {
          const scoop = Math.sin(elapsed * 4.8);
          d.body.rotation.x = 0.36 + scoop * 0.12;
          d.head.rotation.x = 0.28;
          d.leftArm.rotation.set(-0.68, 0, -0.18);
          d.rightArm.rotation.set(-0.84 - scoop * 0.26, 0, 0.12);
          this.positionHeldTool(d, tool, 0.35 + scoop * 0.06, 0.18);
          tool.root.rotation.set(0.7 + scoop * 0.45, d.root.rotation.y, 0);
          const cycIdx = Math.floor(elapsed * 2.4);
          if (scoop > 0.78 && cycIdx !== tool.lastCycleEmit) {
            tool.lastCycleEmit = cycIdx;
            this.emitParticles('soil', tool.propPos.x, tool.propPos.y, tool.propPos.z, 4);
          }
        }

        if (u >= 1) {
          tool.phase = 'walk-back-tool';
          tool.phaseStart = t;
          tool.waypoints = buildClearingRoute(d.root.position.x, d.root.position.z, tool.restX, tool.restZ);
          tool.wpIdx = 0;
          if (tool.shearBladeA && tool.shearBladeB) {
            tool.shearBladeA.rotation.z = 0;
            tool.shearBladeB.rotation.z = 0;
          }
        }
      } else if (tool.phase === 'walk-back-tool') {
        const walkSpeed = tool.kind === 'wheelbarrow' ? 0.82 : 1.0;
        const arrived = this.moveDwarfAlongWaypoints(d, tool, walkSpeed, t, dt);
        if (tool.kind === 'wheelbarrow') {
          d.leftArm.rotation.set(-0.72, 0, -0.2);
          d.rightArm.rotation.set(-0.72, 0, 0.2);
          this.positionHeldTool(d, tool, 0.78, -DWARF_STAND_Y + GROUND_Y + 0.02);
          tool.root.rotation.set(0.05, d.root.rotation.y, 0);
          const distStep = Math.hypot(tool.root.position.x - tool.lastX, tool.root.position.z - tool.lastZ);
          tool.wheelAngle += distStep / 0.22;
          if (tool.wheelGroup) tool.wheelGroup.rotation.x = tool.wheelAngle;
          tool.lastX = tool.root.position.x;
          tool.lastZ = tool.root.position.z;
        } else {
          d.leftArm.rotation.set(-0.55, 0, -0.14);
          d.rightArm.rotation.set(-0.62, 0, 0.14);
          this.positionHeldTool(d, tool, 0.36, 0.28, 0.08);
          tool.root.rotation.set(0.22, d.root.rotation.y, -0.1);
        }
        if (arrived) {
          tool.phase = 'put-down';
          tool.phaseStart = t;
          tool.phaseDur = 0.6;
        }
      } else if (tool.phase === 'put-down') {
        const u = Math.min(1, (t - tool.phaseStart) / tool.phaseDur);
        const bend = Math.sin(u * Math.PI);
        d.body.rotation.x = bend * 0.56;
        d.head.rotation.x = bend * 0.2;
        d.leftArm.rotation.set(-bend * 0.8, 0, -0.12);
        d.rightArm.rotation.set(-bend * 0.8, 0, 0.12);
        if (u >= 0.48) {
          this.restoreToolToRest(tool);
        }
        if (u >= 1) {
          if (tool.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
            d.toolGroup.visible = true;
          }
          tool.toolHiddenByUs = false;
          tool.phase = 'walk-home';
          tool.phaseStart = t;
          tool.waypoints = buildClearingRoute(d.root.position.x, d.root.position.z, d.homePos.x, d.homePos.z);
          tool.wpIdx = 0;
        }
      } else if (tool.phase === 'walk-home') {
        const swing = Math.sin(t * 7.2) * 0.4;
        d.leftArm.rotation.set(swing, 0, -0.1);
        d.rightArm.rotation.set(-swing, 0, 0.1);
        d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.04, 8, dt);
        d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, 0, 8, dt);
        const arrived = this.moveDwarfAlongWaypoints(d, tool, 1.05, t, dt);
        if (arrived) {
          d.leftArm.rotation.set(0, 0, 0);
          d.rightArm.rotation.set(0, 0, 0);
          d.body.rotation.x = 0;
          d.head.rotation.x = 0;
          tool.activeBy = null;
          tool.phase = 'idle';
          tool.cooldownUntil = t + 18 + Math.random() * 14;
        }
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    if (_cachedWoodTex) {
      _cachedWoodTex.dispose();
      _cachedWoodTex = null;
    }
    if (_cachedShadowTex) {
      _cachedShadowTex.dispose();
      _cachedShadowTex = null;
    }
  }
}
