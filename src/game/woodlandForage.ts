import * as THREE from 'three';
import { BOARD_HALF_SIZE, BOARD_OUTER_HALF_SIZE, BOARD_SURFACE_Y, GROUND_Y } from './constants.ts';
import type { DwarfId } from './types.ts';

export interface ForageDwarfRig {
  id: DwarfId;
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  homePos: THREE.Vector3;
  homeRotY: number;
  toolGroup: THREE.Group | null;
  toolIsDown: boolean;
}

type CollectorRole = 'sticks' | 'flowers';

type GatherPhase =
  | 'idle'
  | 'walk-to-item'
  | 'pick-up'
  | 'walk-to-pile'
  | 'place-item'
  | 'admire'
  | 'walk-home';

type ChasePhase = 'idle' | 'run-to-butterfly' | 'swipe' | 'gasp' | 'walk-home';

interface GroundItem {
  mesh: THREE.Group;
  homeX: number;
  homeZ: number;
  homeRotY: number;
  homeScale: number;
  pileX: number;
  pileY: number;
  pileZ: number;
  pileRotX: number;
  pileRotY: number;
  pileRotZ: number;
  state: 'ground' | 'carried' | 'piled';
  /** Slight sway offset for wildflowers. */
  swayPhase: number;
}

interface CollectorState {
  role: CollectorRole;
  dwarfId: DwarfId;
  phase: GatherPhase;
  phaseStart: number;
  phaseDur: number;
  nextStartAt: number;
  targetIdx: number;
  items: GroundItem[];
  pileOrigin: THREE.Vector3;
  waypoints: Array<{ x: number; z: number }>;
  wpIdx: number;
  toolHiddenByUs: boolean;
  fullPileAt: number;
}

interface ButterflyActor {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  freqX: number;
  freqZ: number;
  phase: number;
  flapSpeed: number;
  pos: THREE.Vector3;
  startleTimer: number;
  startleVel: THREE.Vector3;
}

interface ChaserState {
  dwarfId: DwarfId;
  phase: ChasePhase;
  phaseStart: number;
  phaseDur: number;
  nextStartAt: number;
  targetButterfly: number;
  swipesDone: number;
  maxSwipes: number;
  toolHiddenByUs: boolean;
  burstDone: boolean;
  swipeStartX: number;
  swipeStartZ: number;
  swipeYaw: number;
}

// Fallen oak stick spots spread across right, lower-right, front, & back clearing
const STICK_SPOTS: ReadonlyArray<[number, number, number, number]> = [
  [5.55, -5.15, 0.42, 1.0],
  [5.25, -6.45, -1.12, 0.92],
  [3.85, -6.25, 0.78, 1.06],
  [2.45, -6.45, -0.35, 0.88],
  [6.48, -3.55, 1.38, 0.98],
  [6.35, -1.05, -0.62, 0.95],
  [4.95, -6.95, 0.25, 1.04],
  [5.95, 2.15, 0.88, 0.96],
  [4.55, 4.95, -0.45, 1.02],
  [2.15, 5.15, 1.12, 0.94],
  [5.35, -0.45, -0.92, 0.98],
];

// 14 vibrant wildflowers disseminated throughout the visible screen around the board
// (verified clear of board [-4.72,4.72]^2, Doc's rocking chair, basket, bottom dock, and inside 16:9 & 4:3 frames)
const FLOWER_SPOTS: ReadonlyArray<[number, number, number, number]> = [
  [-6.15, -6.25, 0.35, 1.0],   // far back-left
  [-5.85, -5.15, 1.15, 0.96],  // near left basket
  [-6.45, -2.55, -0.65, 1.04], // outer left edge
  [-6.20,  0.45, 0.82, 0.98],  // lower-left meadow
  [-5.35,  2.55, -0.3, 1.02],  // front-left clearing
  [-3.35, -6.85, 0.6, 0.95],   // back-left arc
  [-1.85, -6.95, 1.4, 1.04],   // back center-left
  [-0.35, -7.05, -0.8, 0.98],  // center-back behind Snow White
  [ 1.55, -6.95, 0.45, 1.02],  // back center-right
  [ 3.15, -6.85, -1.1, 0.96],  // back-right arc
  [ 5.85, -6.35, 0.95, 1.0],   // far back-right
  [ 6.45, -2.45, 1.75, 1.02],  // outer right edge
  [ 6.18,  0.55, -0.5, 0.96],  // lower-right meadow
  [ 5.15,  2.65, 0.25, 1.0],   // front-right clearing
];

const FLOWER_COLORS: readonly number[] = [
  0xf7d046, // buttercup gold
  0x6da4f5, // cornflower blue
  0xf287a8, // wild rose pink
  0xf8f3e3, // meadow daisy cream
  0xb994f0, // woodland lavender
  0xff9e54, // marigold orange
  0x84d2f6, // sky forget-me-not
];

// Woven flower basket sits on the LEFT side for Sneezy; stick bundle sits symmetrically on the RIGHT for Grumpy
const FLOWER_BASKET_POS = new THREE.Vector3(-4.65, GROUND_Y, -5.45);
const STICK_PILE_POS = new THREE.Vector3(4.65, GROUND_Y, -5.45);

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _cachedBarkTex: { tex: THREE.CanvasTexture | null } = { tex: null };

function getBarkCanvasTexture(): THREE.CanvasTexture {
  if (_cachedBarkTex.tex) return _cachedBarkTex.tex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 42; i++) {
      const x = (i * 19) % 128;
      const w = 2 + (i % 4);
      ctx.fillStyle = i % 3 === 0 ? '#3f2715' : i % 3 === 1 ? '#724d30' : '#4d311b';
      ctx.fillRect(x, 0, w, 128);
    }
    for (let j = 0; j < 26; j++) {
      ctx.fillStyle = 'rgba(28, 16, 8, 0.35)';
      ctx.fillRect((j * 29) % 120, (j * 41) % 124, 14, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _cachedBarkTex.tex = tex;
  return tex;
}

/**
 * Smoothly builds a board-avoiding perimeter route around [-4.7, 4.7]^2 (and clear of
 * Doc's rocking chair on the left upper corner at (-5.18, -4.25)).
 */
function buildSafeRoute(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  _sideSign: -1 | 1
): Array<{ x: number; z: number }> {
  const pts: Array<{ x: number; z: number }> = [];
  const fromFlank = fromZ > -4.65;
  const toFlank = toZ > -4.65;
  const fromSide: -1 | 1 = fromX < 0 ? -1 : 1;
  const toSide: -1 | 1 = toX < 0 ? -1 : 1;
  const cornerZ = -5.6;
  const safeCornerX = (s: -1 | 1) => (s < 0 ? -6.05 : 5.65);

  if (fromFlank && toFlank && fromSide !== toSide) {
    // Route out around the back clearing to reach the opposite flank
    pts.push({ x: safeCornerX(fromSide), z: cornerZ });
    pts.push({ x: safeCornerX(toSide), z: cornerZ });
    pts.push({ x: toX, z: toZ });
  } else if (fromFlank && !toFlank) {
    pts.push({ x: safeCornerX(fromSide), z: cornerZ });
    pts.push({ x: toX, z: toZ });
  } else if (!fromFlank && toFlank) {
    pts.push({ x: safeCornerX(toSide), z: cornerZ });
    pts.push({ x: toX, z: toZ });
  } else {
    pts.push({ x: toX, z: toZ });
  }
  return pts;
}

/**
 * Autonomous woodland foraging props & choreography:
 * - Sneezy picks 14 wildflowers disseminated across the clearing into the left-side wicker basket.
 * - Grumpy gathers 7 fallen oak sticks into a crisscrossed bundle on the right clearing.
 * - Dopey chases 3 fluttering storybook butterflies with a crafted net.
 * All items exist visibly from frame 1 and stay strictly inside the camera frame.
 */
export class WoodlandForageDirector {
  private readonly group = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly isMobile: boolean;
  private readonly enableShadows: boolean;
  private readonly dwarfMap = new Map<DwarfId, ForageDwarfRig>();

  private stickCollector: CollectorState;
  private flowerCollector: CollectorState;
  private chaser: ChaserState;
  private butterflies: ButterflyActor[] = [];
  private netGroup: THREE.Group;
  private basketGroup: THREE.Group;

  // Lightweight pollen sparkle burst when Dopey swipes at a butterfly
  private sparkPoints: THREE.Points;
  private sparkGeo: THREE.BufferGeometry;
  private sparkPosArr: Float32Array;
  private sparkVelArr: Float32Array;
  private sparkAge = 99;
  private readonly sparkLife = 0.72;

  private lastTime = 0;
  private continuousMode = true;

  constructor(
    parent: THREE.Group,
    dwarfs: ForageDwarfRig[],
    isMobile: boolean,
    enableShadows: boolean
  ) {
    this.isMobile = isMobile;
    this.enableShadows = enableShadows;
    this.group.name = 'WoodlandForage';
    parent.add(this.group);

    for (const d of dwarfs) {
      this.dwarfMap.set(d.id, d);
    }

    const barkTex = getBarkCanvasTexture();
    const stickMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: barkTex,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const stickEndMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb99262, roughness: 0.88, metalness: 0.0 })
    );
    const stemMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b722c, roughness: 0.78, metalness: 0.02 })
    );
    const leafMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4c8a36,
        roughness: 0.74,
        side: THREE.DoubleSide,
      })
    );
    const centerMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe69f24, roughness: 0.56, metalness: 0.04 })
    );

    const sticks = this.buildSticks(stickMat, stickEndMat);
    const { basket, flowers } = this.buildFlowersAndBasket(stemMat, leafMat, centerMat);
    this.basketGroup = basket;
    this.netGroup = this.buildButterflyNet();
    this.buildButterflies();

    // Pollen spark pool (zero allocations during render loop)
    const sparkCount = 16;
    this.sparkPosArr = new Float32Array(sparkCount * 3);
    this.sparkVelArr = new Float32Array(sparkCount * 3);
    this.sparkGeo = this.trackGeo(new THREE.BufferGeometry());
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPosArr, 3));
    const sparkMat = this.trackMat(
      new THREE.PointsMaterial({
        size: isMobile ? 0.1 : 0.13,
        color: 0xffe995,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sparkPoints = new THREE.Points(this.sparkGeo, sparkMat);
    this.sparkPoints.visible = false;
    this.group.add(this.sparkPoints);

    this.stickCollector = {
      role: 'sticks',
      dwarfId: 'grumpy',
      phase: 'idle',
      phaseStart: 0,
      phaseDur: 0,
      nextStartAt: 0.9,
      targetIdx: -1,
      items: sticks,
      pileOrigin: STICK_PILE_POS,
      waypoints: [],
      wpIdx: 0,
      toolHiddenByUs: false,
      fullPileAt: 0,
    };

    this.flowerCollector = {
      role: 'flowers',
      dwarfId: 'sneezy',
      phase: 'idle',
      phaseStart: 0,
      phaseDur: 0,
      nextStartAt: 0.35,
      targetIdx: -1,
      items: flowers,
      pileOrigin: FLOWER_BASKET_POS,
      waypoints: [],
      wpIdx: 0,
      toolHiddenByUs: false,
      fullPileAt: 0,
    };

    this.chaser = {
      dwarfId: 'dopey',
      phase: 'idle',
      phaseStart: 0,
      phaseDur: 0,
      nextStartAt: 1.4,
      targetButterfly: 0,
      swipesDone: 0,
      maxSwipes: 3,
      toolHiddenByUs: false,
      burstDone: false,
      swipeStartX: 0,
      swipeStartZ: 0,
      swipeYaw: 0,
    };
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildSticks(
    barkMat: THREE.Material,
    endMat: THREE.Material
  ): GroundItem[] {
    // Shared subtle base shadow pad beneath the stick bundle
    const shadowPadGeo = this.trackGeo(new THREE.CircleGeometry(0.46, 16));
    const shadowPadMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x160e07,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    const pad = new THREE.Mesh(shadowPadGeo, shadowPadMat);
    pad.rotation.x = -Math.PI * 0.5;
    pad.position.set(STICK_PILE_POS.x, GROUND_Y + 0.008, STICK_PILE_POS.z);
    this.group.add(pad);

    const mainGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.044, 0.72, 7));
    mainGeo.rotateZ(Math.PI * 0.5);
    const twigGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.024, 0.26, 6));
    const capGeo = this.trackGeo(new THREE.CircleGeometry(0.036, 7));

    // Crisscrossed tidy campfire-style stack offsets
    const pileOffsets: ReadonlyArray<[number, number, number, number, number]> = [
      [0, 0.044, -0.06, 0.14, 0.03],
      [0.02, 0.044, 0.08, -0.22, -0.02],
      [-0.02, 0.092, 0.01, 1.18, 0.05],
      [0.03, 0.118, -0.02, -0.78, -0.04],
      [-0.03, 0.15, 0.02, 0.42, 0.08],
      [0.01, 0.18, -0.03, 1.62, -0.07],
      [0.0, 0.212, 0.01, -0.18, 0.06],
      [-0.02, 0.244, -0.02, 0.94, -0.05],
      [0.02, 0.274, 0.03, -1.08, 0.04],
      [-0.01, 0.304, -0.01, 0.36, -0.03],
      [0.01, 0.334, 0.02, -0.52, 0.05],
    ];

    const items: GroundItem[] = [];
    for (let i = 0; i < STICK_SPOTS.length; i++) {
      const [hx, hz, rotY, sc] = STICK_SPOTS[i];
      const stick = new THREE.Group();

      const main = new THREE.Mesh(mainGeo, barkMat);
      main.castShadow = this.enableShadows;
      main.receiveShadow = this.enableShadows;
      stick.add(main);

      // Forked offshoot twig for unmistakable branch silhouette
      const twig = new THREE.Mesh(twigGeo, barkMat);
      twig.position.set(i % 2 === 0 ? 0.11 : -0.12, 0.028, 0.075);
      twig.rotation.set(0.62, 0, i % 2 === 0 ? -0.82 : 0.82);
      twig.castShadow = this.enableShadows;
      stick.add(twig);

      // Exposed pale cut wood ends
      const capL = new THREE.Mesh(capGeo, endMat);
      capL.position.set(-0.362, 0, 0);
      capL.rotation.y = -Math.PI * 0.5;
      stick.add(capL);

      const capR = new THREE.Mesh(capGeo, endMat);
      capR.position.set(0.362, 0, 0);
      capR.rotation.y = Math.PI * 0.5;
      capR.scale.setScalar(0.84);
      stick.add(capR);

      stick.position.set(hx, GROUND_Y + 0.042 * sc, hz);
      stick.rotation.set(0, rotY, i % 2 === 0 ? 0.03 : -0.02);
      stick.scale.setScalar(sc);
      this.group.add(stick);

      const [px, py, pz, pYaw, pTilt] = pileOffsets[i % pileOffsets.length];
      items.push({
        mesh: stick,
        homeX: hx,
        homeZ: hz,
        homeRotY: rotY,
        homeScale: sc,
        pileX: STICK_PILE_POS.x + px,
        pileY: GROUND_Y + py,
        pileZ: STICK_PILE_POS.z + pz,
        pileRotX: pTilt * 0.5,
        pileRotY: pYaw,
        pileRotZ: pTilt,
        state: 'ground',
        swayPhase: i * 1.1,
      });
    }
    return items;
  }

  private buildFlowersAndBasket(
    stemMat: THREE.Material,
    leafMat: THREE.Material,
    centerMat: THREE.Material
  ): { basket: THREE.Group; flowers: GroundItem[] } {
    // Charming woven wicker basket resting at FLOWER_BASKET_POS
    const basket = new THREE.Group();
    const wickerMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9c6e3c, roughness: 0.88, metalness: 0.02 })
    );
    const rimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x795128, roughness: 0.84, metalness: 0.02 })
    );
    const mossMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3f6e2d, roughness: 0.94, metalness: 0.0 })
    );
    const basketGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.16, 0.28, 12));
    const rimGeo = this.trackGeo(new THREE.TorusGeometry(0.245, 0.028, 7, 16));
    rimGeo.rotateX(Math.PI * 0.5);
    const mossGeo = this.trackGeo(new THREE.SphereGeometry(0.21, 10, 7));
    mossGeo.scale(1, 0.32, 1);

    const body = new THREE.Mesh(basketGeo, wickerMat);
    body.position.y = 0.14;
    body.castShadow = this.enableShadows;
    body.receiveShadow = this.enableShadows;
    basket.add(body);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = 0.28;
    rim.castShadow = this.enableShadows;
    basket.add(rim);

    const moss = new THREE.Mesh(mossGeo, mossMat);
    moss.position.y = 0.24;
    basket.add(moss);

    basket.position.copy(FLOWER_BASKET_POS);
    this.group.add(basket);

    // Shared wildflower geometries
    const stemGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.021, 0.36, 5));
    const leafGeo = this.trackGeo(new THREE.SphereGeometry(0.06, 6, 4));
    leafGeo.scale(0.65, 0.18, 1.55);
    const petalGeo = this.trackGeo(new THREE.SphereGeometry(0.068, 7, 5));
    petalGeo.scale(0.62, 0.22, 1.25);
    const centerGeo = this.trackGeo(new THREE.SphereGeometry(0.048, 8, 6));
    centerGeo.scale(1, 0.55, 1);

    // Lush fanned bouquet slots inside the left-side wicker basket for all 14 disseminated flowers
    const bouquetSlots: ReadonlyArray<[number, number, number, number]> = [
      [0.0, 0.0, 0.0, 0.0],
      [-0.08, -0.05, 0.28, -0.22],
      [0.09, -0.04, -0.26, -0.24],
      [-0.07, 0.07, 0.25, 0.25],
      [0.08, 0.06, -0.24, 0.24],
      [0.0, -0.09, 0.05, -0.34],
      [0.01, 0.09, -0.04, 0.32],
      [-0.12, 0.01, 0.38, -0.04],
      [0.12, 0.02, -0.38, 0.06],
      [-0.05, -0.12, 0.16, -0.44],
      [0.06, -0.11, -0.18, -0.42],
      [-0.11, 0.09, 0.34, 0.36],
      [0.11, 0.09, -0.32, 0.34],
      [0.0, 0.04, -0.08, 0.12],
    ];

    const flowers: GroundItem[] = [];
    for (let i = 0; i < FLOWER_SPOTS.length; i++) {
      const [hx, hz, rotY, sc] = FLOWER_SPOTS[i];
      const petalColor = FLOWER_COLORS[i % FLOWER_COLORS.length];
      const petalMat = this.isMobile
        ? this.trackMat(
            new THREE.MeshStandardMaterial({ color: petalColor, roughness: 0.55, metalness: 0.0 })
          )
        : this.trackMat(
            new THREE.MeshPhysicalMaterial({
              color: petalColor,
              roughness: 0.42,
              metalness: 0.0,
              sheen: 0.35,
              sheenRoughness: 0.55,
            })
          );

      const flower = new THREE.Group();
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 0.18;
      stem.castShadow = this.enableShadows;
      flower.add(stem);

      const leafL = new THREE.Mesh(leafGeo, leafMat);
      leafL.position.set(-0.045, 0.11, 0.02);
      leafL.rotation.set(0.32, 0.5, 0.48);
      flower.add(leafL);

      const leafR = new THREE.Mesh(leafGeo, leafMat);
      leafR.position.set(0.045, 0.15, -0.02);
      leafR.rotation.set(-0.28, -0.6, -0.45);
      flower.add(leafR);

      const head = new THREE.Group();
      head.position.y = 0.36;
      head.rotation.x = 0.18;
      for (let p = 0; p < 6; p++) {
        const ang = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.position.set(Math.sin(ang) * 0.088, 0.008, Math.cos(ang) * 0.088);
        petal.rotation.set(-0.18, ang, 0);
        head.add(petal);
      }
      const center = new THREE.Mesh(centerGeo, centerMat);
      center.position.y = 0.02;
      head.add(center);
      flower.add(head);

      flower.position.set(hx, GROUND_Y, hz);
      flower.rotation.y = rotY;
      flower.scale.setScalar(sc);
      this.group.add(flower);

      const [bx, bz, tiltZ, tiltX] = bouquetSlots[i % bouquetSlots.length];
      flowers.push({
        mesh: flower,
        homeX: hx,
        homeZ: hz,
        homeRotY: rotY,
        homeScale: sc,
        pileX: FLOWER_BASKET_POS.x + bx,
        pileY: GROUND_Y + 0.16,
        pileZ: FLOWER_BASKET_POS.z + bz,
        pileRotX: tiltX,
        pileRotY: rotY,
        pileRotZ: tiltZ,
        state: 'ground',
        swayPhase: i * 1.47,
      });
    }
    return { basket, flowers };
  }

  private buildButterflyNet(): THREE.Group {
    const net = new THREE.Group();
    const handleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.72, metalness: 0.04 })
    );
    const hoopMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc29356, roughness: 0.56, metalness: 0.08 })
    );
    const meshMat = this.isMobile
      ? this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xf4f8f2,
            transparent: true,
            opacity: 0.58,
            roughness: 0.85,
            side: THREE.DoubleSide,
          })
        )
      : this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0xf4f8f2,
            transparent: true,
            opacity: 0.54,
            roughness: 0.72,
            sheen: 0.3,
            side: THREE.DoubleSide,
          })
        );

    // Handle extending forward along +Z from hand anchor
    const handleGeo = this.trackGeo(new THREE.CylinderGeometry(0.02, 0.026, 0.86, 7));
    handleGeo.rotateX(Math.PI * 0.5);
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.set(0, 0, 0.38);
    handle.castShadow = this.enableShadows;
    net.add(handle);

    // Bentwood oval hoop at tip
    const hoopGeo = this.trackGeo(new THREE.TorusGeometry(0.22, 0.018, 7, 18));
    hoopGeo.rotateX(Math.PI * 0.5);
    hoopGeo.scale(0.92, 1, 1.15);
    const hoop = new THREE.Mesh(hoopGeo, hoopMat);
    hoop.position.set(0, 0, 1.04);
    hoop.castShadow = this.enableShadows;
    net.add(hoop);

    // Fine conical mesh bag trailing gently downward from the hoop
    const bagGeo = this.trackGeo(new THREE.ConeGeometry(0.21, 0.52, 14, 1, true));
    bagGeo.scale(0.92, 1, 1.15);
    const bag = new THREE.Mesh(bagGeo, meshMat);
    bag.position.set(0, -0.26, 1.04);
    bag.rotation.z = Math.PI;
    net.add(bag);

    net.visible = false;
    this.group.add(net);
    return net;
  }

  private buildButterflies(): void {
    const configs: ReadonlyArray<{
      color: number;
      accent: number;
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      y: number;
      fx: number;
      fz: number;
      phase: number;
      flap: number;
    }> = [
      // Morpho blue fluttering behind-right to center-back
      { color: 0x3ba9ff, accent: 0x102848, cx: 1.5, cz: -6.15, rx: 2.35, rz: 0.72, y: 1.48, fx: 0.36, fz: 0.72, phase: 0.0, flap: 18.0 },
      // Monarch amber gliding across back-left to center
      { color: 0xff8b28, accent: 0x261408, cx: -1.4, cz: -6.25, rx: 2.45, rz: 0.68, y: 1.32, fx: 0.32, fz: 0.64, phase: 2.1, flap: 16.5 },
      // Sulphur lemon yellow circling gently near the right/left flanks & back edge
      { color: 0xf7e14c, accent: 0x705814, cx: 0.25, cz: -5.95, rx: 3.15, rz: 0.86, y: 1.62, fx: 0.28, fz: 0.56, phase: 4.3, flap: 19.2 },
    ];

    const bodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.011, 0.16, 6));
    bodyGeo.rotateX(Math.PI * 0.5);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.02);
    wingShape.bezierCurveTo(0.09, 0.14, 0.24, 0.16, 0.22, 0.02);
    wingShape.bezierCurveTo(0.19, -0.05, 0.11, -0.02, 0.09, -0.03);
    wingShape.bezierCurveTo(0.15, -0.08, 0.17, -0.17, 0.07, -0.15);
    wingShape.bezierCurveTo(0.02, -0.14, 0.0, -0.07, 0, -0.02);
    const wingGeo = this.trackGeo(new THREE.ShapeGeometry(wingShape, 8));
    wingGeo.rotateX(-Math.PI * 0.5);

    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e1612, roughness: 0.72 })
    );

    for (const c of configs) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      root.add(body);

      const wingMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: c.color,
          emissive: c.color,
          emissiveIntensity: 0.18,
          roughness: 0.44,
          side: THREE.DoubleSide,
        })
      );

      const leftWing = new THREE.Group();
      const lMesh = new THREE.Mesh(wingGeo, wingMat);
      leftWing.add(lMesh);
      root.add(leftWing);

      const rightWing = new THREE.Group();
      const rMesh = new THREE.Mesh(wingGeo, wingMat);
      rMesh.rotation.y = Math.PI;
      rightWing.add(rMesh);
      root.add(rightWing);

      root.scale.setScalar(1.18);
      const startPos = new THREE.Vector3(c.cx, c.y, c.cz);
      root.position.copy(startPos);
      this.group.add(root);

      this.butterflies.push({
        root,
        leftWing,
        rightWing,
        centerX: c.cx,
        centerZ: c.cz,
        radiusX: c.rx,
        radiusZ: c.rz,
        baseY: c.y,
        freqX: c.fx,
        freqZ: c.fz,
        phase: c.phase,
        flapSpeed: c.flap,
        pos: startPos,
        startleTimer: 0,
        startleVel: new THREE.Vector3(),
      });
    }
  }

  private spawnPollenBurst(origin: THREE.Vector3): void {
    const count = this.sparkPosArr.length / 3;
    for (let i = 0; i < count; i++) {
      const b = i * 3;
      this.sparkPosArr[b] = origin.x + (Math.random() - 0.5) * 0.2;
      this.sparkPosArr[b + 1] = origin.y + (Math.random() - 0.5) * 0.2;
      this.sparkPosArr[b + 2] = origin.z + (Math.random() - 0.5) * 0.2;
      const a = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 1.1;
      this.sparkVelArr[b] = Math.cos(a) * spd;
      this.sparkVelArr[b + 1] = 0.8 + Math.random() * 1.2;
      this.sparkVelArr[b + 2] = Math.sin(a) * spd;
    }
    (this.sparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.sparkAge = 0;
    this.sparkPoints.visible = true;
  }

  public isDwarfActive(id: DwarfId): boolean {
    if (id === this.stickCollector.dwarfId) return this.stickCollector.phase !== 'idle';
    if (id === this.flowerCollector.dwarfId) return this.flowerCollector.phase !== 'idle';
    if (id === this.chaser.dwarfId) return this.chaser.phase !== 'idle';
    return false;
  }

  /** Immediately release a dwarf (e.g., when called for a match move, dance party, or boot flee). */
  public cancelDwarf(id: DwarfId): void {
    const t = this.lastTime;
    if (id === this.stickCollector.dwarfId && this.stickCollector.phase !== 'idle') {
      this.releaseCollector(this.stickCollector, t + 8.0);
    } else if (id === this.flowerCollector.dwarfId && this.flowerCollector.phase !== 'idle') {
      this.releaseCollector(this.flowerCollector, t + 9.0);
    } else if (id === this.chaser.dwarfId && this.chaser.phase !== 'idle') {
      this.releaseChaser(t + 10.0);
    }
  }

  private releaseCollector(state: CollectorState, resumeAt: number): void {
    const d = this.dwarfMap.get(state.dwarfId);
    if (state.targetIdx >= 0) {
      const item = state.items[state.targetIdx];
      if (item && item.state === 'carried') {
        item.state = 'ground';
        item.mesh.position.set(
          item.homeX,
          state.role === 'sticks' ? GROUND_Y + 0.042 * item.homeScale : GROUND_Y,
          item.homeZ
        );
        item.mesh.rotation.set(0, item.homeRotY, 0);
      }
    }
    if (d && state.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
      d.toolGroup.visible = true;
    }
    state.toolHiddenByUs = false;
    state.phase = 'idle';
    state.targetIdx = -1;
    state.waypoints = [];
    state.wpIdx = 0;
    state.nextStartAt = Math.max(state.nextStartAt, resumeAt);
  }

  private releaseChaser(resumeAt: number): void {
    const d = this.dwarfMap.get(this.chaser.dwarfId);
    this.netGroup.visible = false;
    if (d && this.chaser.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
      d.toolGroup.visible = true;
    }
    this.chaser.toolHiddenByUs = false;
    this.chaser.phase = 'idle';
    this.chaser.nextStartAt = Math.max(this.chaser.nextStartAt, resumeAt);
  }

  public setContinuousMode(active: boolean): void {
    this.continuousMode = active;
    if (active) {
      const soon = this.lastTime + 1.2;
      if (this.flowerCollector.phase === 'idle') this.flowerCollector.nextStartAt = Math.min(this.flowerCollector.nextStartAt, soon);
      if (this.stickCollector.phase === 'idle') this.stickCollector.nextStartAt = Math.min(this.stickCollector.nextStartAt, soon + 2.2);
      if (this.chaser.phase === 'idle') this.chaser.nextStartAt = Math.min(this.chaser.nextStartAt, soon + 7.5);
    }
  }

  public setVisible(show: boolean): void {
    this.group.visible = show;
    if (!show) {
      this.releaseCollector(this.stickCollector, 0);
      this.releaseCollector(this.flowerCollector, 0);
      this.releaseChaser(0);
    }
  }

  public update(
    t: number,
    dt: number,
    canDwarfForage: (id: DwarfId) => boolean
  ): void {
    this.lastTime = t;
    if (!this.group.visible) return;

    this.updateButterflies(t, dt);
    this.updateSparks(dt);
    this.updateWildflowerSway(t);

    this.updateCollector(this.stickCollector, t, dt, canDwarfForage);
    this.updateCollector(this.flowerCollector, t, dt, canDwarfForage);
    this.updateChaser(t, dt, canDwarfForage);
  }

  private updateWildflowerSway(t: number): void {
    for (const item of this.flowerCollector.items) {
      if (item.state === 'ground') {
        item.mesh.rotation.z = Math.sin(t * 1.45 + item.swayPhase) * 0.05;
        item.mesh.rotation.x = Math.cos(t * 1.1 + item.swayPhase) * 0.03;
      }
    }
  }

  private updateButterflies(t: number, dt: number): void {
    for (const b of this.butterflies) {
      const tx = this.continuousMode
        ? Math.sin(t * b.freqX * 0.65 + b.phase) * 5.6
        : b.centerX + Math.sin(t * b.freqX + b.phase) * b.radiusX;
      const tz = this.continuousMode
        ? -1.1 + Math.cos(t * b.freqZ * 0.58 + b.phase * 1.3) * 5.5
        : b.centerZ + Math.sin(t * b.freqZ + b.phase * 1.3) * b.radiusZ;
      const ty = b.baseY + Math.sin(t * 2.1 + b.phase) * 0.24;

      if (b.startleTimer > 0) {
        b.startleTimer = Math.max(0, b.startleTimer - dt);
        b.pos.addScaledVector(b.startleVel, dt);
        b.pos.x = THREE.MathUtils.clamp(b.pos.x, -6.2, 6.2);
        b.pos.z = THREE.MathUtils.clamp(b.pos.z, -7.15, this.continuousMode ? 4.85 : -5.05);
        b.pos.y = THREE.MathUtils.clamp(b.pos.y, 1.05, 2.35);
      } else {
        const dx = tx - b.pos.x;
        const dy = ty - b.pos.y;
        const dz = tz - b.pos.z;
        b.pos.x = THREE.MathUtils.damp(b.pos.x, tx, 2.6, dt);
        b.pos.y = THREE.MathUtils.damp(b.pos.y, ty, 3.0, dt);
        b.pos.z = THREE.MathUtils.damp(b.pos.z, tz, 2.6, dt);
        if (Math.hypot(dx, dz) > 0.02) {
          b.root.rotation.y = Math.atan2(dx, dz);
        }
        b.root.rotation.z = THREE.MathUtils.clamp(-dx * 0.14, -0.35, 0.35);
        b.root.rotation.x = THREE.MathUtils.clamp(dy * 0.25, -0.22, 0.22);
      }

      b.root.position.copy(b.pos);
      const flapMult = b.startleTimer > 0 ? 1.85 : 1.0;
      const flap = Math.sin(t * b.flapSpeed * flapMult + b.phase) * 0.92;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }
  }

  private updateSparks(dt: number): void {
    if (!this.sparkPoints.visible) return;
    this.sparkAge += dt;
    if (this.sparkAge >= this.sparkLife) {
      this.sparkPoints.visible = false;
      return;
    }
    const count = this.sparkPosArr.length / 3;
    for (let i = 0; i < count; i++) {
      const b = i * 3;
      this.sparkVelArr[b + 1] -= 2.6 * dt;
      this.sparkPosArr[b] += this.sparkVelArr[b] * dt;
      this.sparkPosArr[b + 1] += this.sparkVelArr[b + 1] * dt;
      this.sparkPosArr[b + 2] += this.sparkVelArr[b + 2] * dt;
    }
    (this.sparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateCollector(
    state: CollectorState,
    t: number,
    dt: number,
    canDwarfForage: (id: DwarfId) => boolean
  ): void {
    const d = this.dwarfMap.get(state.dwarfId);
    if (!d) return;

    if (!canDwarfForage(d.id)) {
      if (state.phase !== 'idle') this.releaseCollector(state, t + 6.0);
      return;
    }

    // If all items were piled up for ~22s, gently respawn them around the clearing
    if (state.fullPileAt > 0 && t - state.fullPileAt > 22.0) {
      state.fullPileAt = 0;
      for (const item of state.items) {
        item.state = 'ground';
        item.mesh.position.set(
          item.homeX,
          state.role === 'sticks' ? GROUND_Y + 0.042 * item.homeScale : GROUND_Y,
          item.homeZ
        );
        item.mesh.rotation.set(0, item.homeRotY, 0);
      }
      state.nextStartAt = Math.max(state.nextStartAt, t + 2.5);
    }

    const sideSign: -1 | 1 = state.role === 'flowers' ? -1 : 1;

    if (state.phase === 'idle') {
      if (t < state.nextStartAt) return;
      // Pick closest uncollected ground item
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < state.items.length; i++) {
        if (state.items[i].state !== 'ground') continue;
        const dist = Math.hypot(
          state.items[i].homeX - d.root.position.x,
          state.items[i].homeZ - d.root.position.z
        );
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) {
        if (state.fullPileAt === 0) state.fullPileAt = t;
        state.nextStartAt = t + 5.0;
        return;
      }
      const target = state.items[bestIdx];
      state.targetIdx = bestIdx;
      state.waypoints = this.continuousMode
        ? [{ x: target.homeX, z: target.homeZ }]
        : buildSafeRoute(
            d.root.position.x,
            d.root.position.z,
            target.homeX,
            target.homeZ,
            sideSign
          );
      state.wpIdx = 0;
      state.phase = 'walk-to-item';
      state.phaseStart = t;
      if (d.toolGroup && !d.toolIsDown) {
        d.toolGroup.visible = false;
        state.toolHiddenByUs = true;
      }
    }

    const item = state.targetIdx >= 0 ? state.items[state.targetIdx] : null;
    if (state.phase === 'walk-to-item' && item) {
      const done = this.stepWalkWaypoints(d, state, this.continuousMode ? 1.85 : 1.55, t, dt, false);
      if (done) {
        state.phase = 'pick-up';
        state.phaseStart = t;
        state.phaseDur = 1.05;
      }
    } else if (state.phase === 'pick-up' && item) {
      const k = Math.min(1, (t - state.phaseStart) / state.phaseDur);
      const reach = Math.sin(k * Math.PI);
      const dx = item.homeX - d.root.position.x;
      const dz = item.homeZ - d.root.position.z;
      if (Math.hypot(dx, dz) > 0.04) {
        this.dampYaw(d.root, Math.atan2(dx, dz), dt, 10);
      }
      d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.72 * reach, 10, dt);
      d.body.rotation.z = THREE.MathUtils.damp(d.body.rotation.z, 0, 10, dt);
      d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, 0.35 * reach, 10, dt);
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, -1.18 * reach - 0.55 * k, 12, dt);
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -1.18 * reach - 0.55 * k, 12, dt);
      d.leftArm.rotation.z = THREE.MathUtils.damp(d.leftArm.rotation.z, 0.24, 10, dt);
      d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, -0.24, 10, dt);
      d.root.position.y = THREE.MathUtils.damp(d.root.position.y, d.homePos.y - 0.08 * reach, 10, dt);

      if (k >= 0.52) {
        item.state = 'carried';
        this.attachCarriedItem(d, item, state.role);
      }
      if (k >= 1.0) {
        // Stand slightly beside the left-side flower basket or right-side stick pile
        const dropX = state.pileOrigin.x + (state.role === 'flowers' ? -0.36 : 0.36);
        const dropZ = state.pileOrigin.z - 0.16;
        state.waypoints = this.continuousMode
          ? [{ x: dropX, z: dropZ }]
          : buildSafeRoute(
              d.root.position.x,
              d.root.position.z,
              dropX,
              dropZ,
              sideSign
            );
        state.wpIdx = 0;
        state.phase = 'walk-to-pile';
        state.phaseStart = t;
      }
    } else if (state.phase === 'walk-to-pile' && item) {
      const done = this.stepWalkWaypoints(d, state, this.continuousMode ? 1.72 : 1.48, t, dt, true);
      this.attachCarriedItem(d, item, state.role);
      if (done) {
        state.phase = 'place-item';
        state.phaseStart = t;
        state.phaseDur = 0.95;
      }
    } else if (state.phase === 'place-item' && item) {
      const k = Math.min(1, (t - state.phaseStart) / state.phaseDur);
      const reach = Math.sin(k * Math.PI);
      const dx = state.pileOrigin.x - d.root.position.x;
      const dz = state.pileOrigin.z - d.root.position.z;
      this.dampYaw(d.root, Math.atan2(dx, dz), dt, 10);
      d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.58 * reach, 10, dt);
      d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, 0.28 * reach, 10, dt);
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, -1.05 * reach, 12, dt);
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -1.05 * reach, 12, dt);
      d.root.position.y = THREE.MathUtils.damp(d.root.position.y, d.homePos.y - 0.05 * reach, 10, dt);

      if (k < 0.55) {
        this.attachCarriedItem(d, item, state.role);
      } else {
        item.state = 'piled';
        item.mesh.position.set(item.pileX, item.pileY, item.pileZ);
        item.mesh.rotation.set(item.pileRotX, item.pileRotY, item.pileRotZ);
      }
      if (k >= 1.0) {
        state.phase = 'admire';
        state.phaseStart = t;
        state.phaseDur = 1.45;
      }
    } else if (state.phase === 'admire') {
      const k = Math.min(1, (t - state.phaseStart) / state.phaseDur);
      const bounce = Math.abs(Math.sin(k * Math.PI * 2)) * 0.06;
      d.root.position.y = THREE.MathUtils.damp(d.root.position.y, d.homePos.y + bounce, 10, dt);
      d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, -0.05, 8, dt);
      d.body.rotation.z = THREE.MathUtils.damp(d.body.rotation.z, Math.sin(t * 5.2) * 0.07, 8, dt);
      d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, 0.14, 8, dt);
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, -0.35, 8, dt);
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -0.35, 8, dt);
      if (k >= 1.0) {
        const remaining = state.items.some((it) => it.state === 'ground');
        if (remaining && Math.random() < (this.continuousMode ? 0.32 : 0.45)) {
          // Occasionally chain a second flower/stick right away
          state.phase = 'idle';
          state.targetIdx = -1;
          state.nextStartAt = t + 0.45 + Math.random() * 0.6;
        } else if (this.continuousMode) {
          // Stay out in the clearing so free roaming sends the dwarf somewhere new
          if (state.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
            d.toolGroup.visible = true;
          }
          state.toolHiddenByUs = false;
          state.phase = 'idle';
          state.targetIdx = -1;
          state.nextStartAt = t + 7.5 + Math.random() * 7.5;
          if (!remaining && state.fullPileAt === 0) state.fullPileAt = t;
        } else {
          state.waypoints = [{ x: d.homePos.x, z: d.homePos.z }];
          state.wpIdx = 0;
          state.phase = 'walk-home';
          state.phaseStart = t;
          if (!remaining && state.fullPileAt === 0) state.fullPileAt = t;
        }
      }
    } else if (state.phase === 'walk-home') {
      const done = this.stepWalkWaypoints(d, state, 1.5, t, dt, false);
      if (done) {
        if (state.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
          d.toolGroup.visible = true;
        }
        state.toolHiddenByUs = false;
        state.phase = 'idle';
        state.targetIdx = -1;
        state.nextStartAt = t + (this.continuousMode ? 6.5 + Math.random() * 6.0 : 8.5 + Math.random() * 6.5);
      }
    }
  }

  private attachCarriedItem(
    d: ForageDwarfRig,
    item: GroundItem,
    role: CollectorRole
  ): void {
    d.root.updateMatrixWorld(true);
    if (role === 'sticks') {
      // Hold oak stick horizontally across both arms in front of chest
      _tmpVec.set(0, 0.5, 0.34);
      d.root.localToWorld(_tmpVec);
      item.mesh.position.copy(_tmpVec);
      d.root.getWorldQuaternion(_tmpQuat);
      item.mesh.quaternion.copy(_tmpQuat);
      item.mesh.rotateX(0.12);
    } else {
      // Hold wildflower upright right in front of Bashful's smiling face
      _tmpVec.set(0.06, 0.44, 0.33);
      d.root.localToWorld(_tmpVec);
      item.mesh.position.copy(_tmpVec);
      d.root.getWorldQuaternion(_tmpQuat);
      item.mesh.quaternion.copy(_tmpQuat);
      item.mesh.rotateX(0.24);
    }
  }

  private stepWalkWaypoints(
    d: ForageDwarfRig,
    state: CollectorState,
    speed: number,
    t: number,
    dt: number,
    carrying: boolean
  ): boolean {
    const wp = state.waypoints[state.wpIdx];
    if (!wp) return true;
    const dx = wp.x - d.root.position.x;
    const dz = wp.z - d.root.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.14) {
      state.wpIdx++;
      return state.wpIdx >= state.waypoints.length;
    }
    const step = Math.min(dist, speed * dt);
    d.root.position.x += (dx / dist) * step;
    d.root.position.z += (dz / dist) * step;
    this.dampYaw(d.root, Math.atan2(dx, dz), dt, 10);

    const waddle = t * 11.5;
    let baseY = d.homePos.y;
    if (this.continuousMode) {
      const cheb = Math.max(Math.abs(d.root.position.x), Math.abs(d.root.position.z));
      if (cheb <= BOARD_HALF_SIZE) baseY = BOARD_SURFACE_Y + 0.06;
      else if (cheb <= BOARD_OUTER_HALF_SIZE + 0.14) baseY = 0.472;
    }
    d.root.position.y = THREE.MathUtils.damp(
      d.root.position.y,
      baseY + Math.abs(Math.sin(waddle)) * 0.11,
      14,
      dt
    );
    d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.11, 9, dt);
    d.body.rotation.z = Math.sin(waddle) * 0.09;
    d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, 0.04, 8, dt);
    d.head.rotation.y = THREE.MathUtils.damp(d.head.rotation.y, 0, 8, dt);
    if (carrying) {
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, -1.05, 10, dt);
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -1.05, 10, dt);
      d.leftArm.rotation.z = THREE.MathUtils.damp(d.leftArm.rotation.z, 0.22, 10, dt);
      d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, -0.22, 10, dt);
    } else {
      d.leftArm.rotation.x = Math.sin(waddle) * 0.52;
      d.rightArm.rotation.x = -Math.sin(waddle) * 0.52;
      d.leftArm.rotation.z = -0.14;
      d.rightArm.rotation.z = 0.14;
    }
    return false;
  }

  private updateChaser(
    t: number,
    dt: number,
    canDwarfForage: (id: DwarfId) => boolean
  ): void {
    const d = this.dwarfMap.get(this.chaser.dwarfId);
    if (!d) return;
    if (!canDwarfForage(d.id)) {
      if (this.chaser.phase !== 'idle') this.releaseChaser(t + 7.0);
      return;
    }

    if (this.chaser.phase === 'idle') {
      if (t < this.chaser.nextStartAt) return;
      this.chaser.targetButterfly = Math.floor(Math.random() * this.butterflies.length);
      this.chaser.swipesDone = 0;
      this.chaser.maxSwipes = Math.random() < 0.55 ? 1 : 2;
      this.chaser.phase = 'run-to-butterfly';
      this.chaser.phaseStart = t;
      this.chaser.burstDone = false;
      this.netGroup.visible = true;
      if (d.toolGroup && !d.toolIsDown) {
        d.toolGroup.visible = false;
        this.chaser.toolHiddenByUs = true;
      }
    }

    const bf = this.butterflies[this.chaser.targetButterfly];
    if (this.chaser.phase === 'run-to-butterfly') {
      // In non-match mode, chase butterflies across the total clearing & board; during matches stay behind the board
      const tx = this.continuousMode
        ? THREE.MathUtils.clamp(bf.pos.x, -6.1, 6.1)
        : THREE.MathUtils.clamp(bf.pos.x, -4.1, 4.1);
      const tz = this.continuousMode
        ? THREE.MathUtils.clamp(bf.pos.z, -7.05, 4.85)
        : THREE.MathUtils.clamp(bf.pos.z, -7.05, -5.15);
      const dx = tx - d.root.position.x;
      const dz = tz - d.root.position.z;
      const dist = Math.hypot(dx, dz);

      const sprint = t * 15.0;
      if (dist > 0.72) {
        const step = Math.min(dist, 2.35 * dt);
        d.root.position.x += (dx / dist) * step;
        d.root.position.z += (dz / dist) * step;
        this.dampYaw(d.root, Math.atan2(dx, dz), dt, 12);
        let baseY = d.homePos.y;
        if (this.continuousMode) {
          const cheb = Math.max(Math.abs(d.root.position.x), Math.abs(d.root.position.z));
          if (cheb <= BOARD_HALF_SIZE) baseY = BOARD_SURFACE_Y + 0.06;
          else if (cheb <= BOARD_OUTER_HALF_SIZE + 0.14) baseY = 0.472;
        }
        d.root.position.y = baseY + Math.abs(Math.sin(sprint)) * 0.16;
        d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.24, 10, dt);
        d.body.rotation.z = Math.sin(sprint) * 0.12;
        d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, -0.22, 10, dt);
        // Right arm raised holding butterfly net ready to swing!
        d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -2.1 + Math.sin(sprint) * 0.16, 12, dt);
        d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, -0.24, 10, dt);
        d.leftArm.rotation.x = Math.sin(sprint) * 0.65;
        d.leftArm.rotation.z = -0.35;
      } else {
        this.chaser.phase = 'swipe';
        this.chaser.phaseStart = t;
        this.chaser.phaseDur = 0.65;
        this.chaser.burstDone = false;
        this.chaser.swipeStartX = d.root.position.x;
        this.chaser.swipeStartZ = d.root.position.z;
        this.chaser.swipeYaw = Math.atan2(dx, dz);
      }
      this.positionNetInHand(d);
    } else if (this.chaser.phase === 'swipe') {
      const k = Math.min(1, (t - this.chaser.phaseStart) / this.chaser.phaseDur);
      const hop = Math.sin(k * Math.PI) * 0.34;
      let baseY = d.homePos.y;
      if (this.continuousMode) {
        const cheb = Math.max(Math.abs(d.root.position.x), Math.abs(d.root.position.z));
        if (cheb <= BOARD_HALF_SIZE) baseY = BOARD_SURFACE_Y + 0.06;
        else if (cheb <= BOARD_OUTER_HALF_SIZE + 0.14) baseY = 0.472;
      }
      d.root.position.y = baseY + hop;
      d.root.position.x = this.chaser.swipeStartX + Math.sin(this.chaser.swipeYaw) * k * 0.28;
      d.root.position.z = THREE.MathUtils.clamp(
        this.chaser.swipeStartZ + Math.cos(this.chaser.swipeYaw) * k * 0.28,
        -7.1,
        this.continuousMode ? 4.95 : -5.05
      );
      this.dampYaw(d.root, this.chaser.swipeYaw, dt, 14);
      // Sweeping arc from overhead down in front
      d.rightArm.rotation.x = THREE.MathUtils.lerp(-2.35, -0.65, Math.min(1, k * 1.45));
      d.rightArm.rotation.z = THREE.MathUtils.lerp(-0.26, 0.32, k);
      d.body.rotation.x = THREE.MathUtils.lerp(-0.08, 0.36, k);
      d.head.rotation.x = -0.18 + k * 0.28;
      this.positionNetInHand(d);

      if (!this.chaser.burstDone && k >= 0.48) {
        this.chaser.burstDone = true;
        this.spawnPollenBurst(bf.pos);
        // Butterfly playfully darts upward & away!
        bf.startleTimer = 1.6;
        bf.startleVel.set(
          (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 0.7),
          0.95 + Math.random() * 0.45,
          (Math.random() - 0.5) * 0.55
        );
      }

      if (k >= 1.0) {
        this.chaser.swipesDone++;
        this.chaser.phase = 'gasp';
        this.chaser.phaseStart = t;
        this.chaser.phaseDur = 0.9;
      }
    } else if (this.chaser.phase === 'gasp') {
      const k = Math.min(1, (t - this.chaser.phaseStart) / this.chaser.phaseDur);
      d.root.position.y = THREE.MathUtils.damp(d.root.position.y, d.homePos.y, 10, dt);
      d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.06, 8, dt);
      d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, -0.26, 8, dt);
      d.head.rotation.y = Math.sin(t * 7.5) * 0.28;
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -1.05, 9, dt);
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, -0.8, 9, dt);
      this.positionNetInHand(d);
      if (k >= 1.0) {
        if (this.chaser.swipesDone < this.chaser.maxSwipes) {
          this.chaser.targetButterfly =
            (this.chaser.targetButterfly + 1 + Math.floor(Math.random() * 2)) %
            this.butterflies.length;
          this.chaser.phase = 'run-to-butterfly';
          this.chaser.phaseStart = t;
        } else if (this.continuousMode) {
          // Finish right out in the clearing with a long cooldown so Dopey wanders & does other things
          this.netGroup.visible = false;
          if (this.chaser.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
            d.toolGroup.visible = true;
          }
          this.chaser.toolHiddenByUs = false;
          this.chaser.phase = 'idle';
          this.chaser.nextStartAt = t + 20.0 + Math.random() * 14.0;
          return;
        } else {
          this.chaser.phase = 'walk-home';
          this.chaser.phaseStart = t;
        }
      }
    } else if (this.chaser.phase === 'walk-home') {
      const dx = d.homePos.x - d.root.position.x;
      const dz = d.homePos.z - d.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.14) {
        this.netGroup.visible = false;
        if (this.chaser.toolHiddenByUs && d.toolGroup && !d.toolIsDown) {
          d.toolGroup.visible = true;
        }
        this.chaser.toolHiddenByUs = false;
        this.chaser.phase = 'idle';
        this.chaser.nextStartAt = t + 20.0 + Math.random() * 14.0;
        return;
      }
      const step = Math.min(dist, 1.75 * dt);
      d.root.position.x += (dx / dist) * step;
      d.root.position.z += (dz / dist) * step;
      this.dampYaw(d.root, Math.atan2(dx, dz), dt, 10);
      const waddle = t * 12.0;
      d.root.position.y = d.homePos.y + Math.abs(Math.sin(waddle)) * 0.11;
      d.body.rotation.x = 0.08;
      d.body.rotation.z = Math.sin(waddle) * 0.09;
      d.rightArm.rotation.x = -1.25;
      d.rightArm.rotation.z = -0.18;
      d.leftArm.rotation.x = Math.sin(waddle) * 0.45;
      this.positionNetInHand(d);
    }
  }

  private positionNetInHand(d: ForageDwarfRig): void {
    d.root.updateMatrixWorld(true);
    _tmpVec.set(0.02, -0.22, 0.05);
    d.rightArm.localToWorld(_tmpVec);
    this.netGroup.position.copy(_tmpVec);
    d.rightArm.getWorldQuaternion(_tmpQuat);
    this.netGroup.quaternion.copy(_tmpQuat);
    // Align handle out in front of forearm
    this.netGroup.rotateX(Math.PI * 0.5);
  }

  private dampYaw(obj: THREE.Object3D, targetYaw: number, dt: number, speed: number): void {
    let diff = targetYaw - obj.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    obj.rotation.y += diff * Math.min(1, dt * speed);
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.butterflies.length = 0;
    this.dwarfMap.clear();
  }
}
