import * as THREE from 'three';

const BOARD_SURFACE_Y = 0.21;
const DUST_COUNT = 24;
const CLODS_PER_PRINT = 14;

export interface GiantFootprintTarget {
  id: number;
  x: number;
  z: number;
  surfaceY: number;
  onBoard: boolean;
}

export interface GiantStompEvent {
  id: number;
  x: number;
  z: number;
  surfaceY: number;
  onBoard: boolean;
}

interface GiantStepSpec {
  id: number;
  x: number;
  z: number;
  surfaceY: number;
  onBoard: boolean;
  isLeft: boolean;
  yaw: number;
}

interface FootprintRecord {
  spec: GiantStepSpec;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  clods: THREE.Group;
  cleanupProgress: number; // 0 = muddy & fresh, 1 = completely clean
  active: boolean;
}

interface DustPuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  baseScale: number;
  active: boolean;
}

// Module-scope CanvasTexture caches (reused across all sessions, never duplicated)
let cachedBootPrintAlbedo: THREE.CanvasTexture | null = null;
let cachedBootPrintBump: THREE.CanvasTexture | null = null;
let cachedDustTex: THREE.CanvasTexture | null = null;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  ctx.fill();
}

function getBootPrintTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedBootPrintAlbedo && cachedBootPrintBump) {
    return { map: cachedBootPrintAlbedo, bumpMap: cachedBootPrintBump };
  }

  const w = 256;
  const h = 512;

  const drawLugTread = (ctx: CanvasRenderingContext2D, fill: string, blurPx = 0, pad = 0) => {
    ctx.save();
    if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
    ctx.fillStyle = fill;

    // Anatomical RIGHT-foot muddy sole outline:
    // Left side of canvas (x < 128) maps to +X in world = INNER medial arch & big-toe side.
    // Right side of canvas (x > 128) maps to -X in world = OUTER lateral edge & pinky-toe side.
    ctx.beginPath();
    ctx.moveTo(128, 474 + pad);
    ctx.bezierCurveTo(72 - pad, 472 + pad, 62 - pad, 412, 82 - pad * 0.5, 344); // inner heel
    ctx.bezierCurveTo(106 - pad * 0.3, 304, 108 - pad * 0.3, 272, 74 - pad, 232); // deep concave inner arch!
    ctx.bezierCurveTo(32 - pad, 178, 30 - pad, 88 - pad, 80 - pad, 42 - pad); // big-toe inner forefoot
    ctx.bezierCurveTo(122, 16 - pad, 184 + pad, 42 - pad, 214 + pad, 102); // sweeping toe taper toward pinky
    ctx.bezierCurveTo(234 + pad, 168, 226 + pad, 240, 200 + pad, 286); // fuller outer lateral edge
    ctx.bezierCurveTo(186 + pad * 0.6, 318, 188 + pad * 0.6, 348, 198 + pad, 392); // outer waist
    ctx.bezierCurveTo(206 + pad, 444 + pad, 184 + pad, 474 + pad, 128, 474 + pad); // outer heel
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawIndividualLugs = (ctx: CanvasRenderingContext2D, fill: string, pad = 0) => {
    ctx.save();
    ctx.fillStyle = fill;

    // Heel block lugs (slightly shifted along anatomical heel contour)
    const heelPerimeter: Array<[number, number, number, number, number]> = [
      [130, 456, 38, 18, 0],
      [94, 444, 24, 18, 0.45],
      [168, 442, 24, 18, -0.42],
      [78, 410, 22, 20, 0.14],
      [186, 410, 22, 20, -0.1],
      [82, 374, 20, 20, -0.12],
      [184, 374, 22, 20, 0.08],
      [104, 348, 22, 16, -0.25],
      [166, 348, 24, 16, 0.2],
      // Center star cross lugs
      [132, 408, 34, 14, 0],
      [132, 408, 14, 34, 0],
    ];
    for (const [cx, cy, bw, bh, rot] of heelPerimeter) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      drawRoundedRect(ctx, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 2, 4);
      ctx.restore();
    }

    // Outer lateral stabilizer lugs only (inner medial arch left open/concave like a real foot!)
    drawRoundedRect(ctx, 168 - pad, 290 - pad, 22 + pad * 2, 26 + pad * 2, 4);
    drawRoundedRect(ctx, 174 - pad, 318 - pad, 18 + pad * 2, 20 + pad * 2, 4);
    drawRoundedRect(ctx, 128 - pad, 304 - pad, 24 + pad * 2, 15 + pad * 2, 4);

    // Forefoot perimeter Vibram lugs — unmistakable big-toe peak on left (x < 128), swept lateral curve on right (x > 128)
    const soleRim: Array<[number, number, number, number, number]> = [
      [106, 42, 48, 22, -0.14], // prominent big-toe bumper (medial)
      [66, 66, 30, 20, -0.5],
      [158, 56, 34, 20, 0.34],
      [48, 108, 24, 28, -0.22],
      [196, 88, 26, 26, 0.56],
      [46, 156, 22, 30, -0.04],
      [212, 134, 22, 28, 0.22],
      [54, 204, 22, 28, 0.16],
      [214, 182, 22, 30, 0.02],
      [74, 246, 22, 24, 0.38],
      [204, 228, 22, 26, -0.18],
      [102, 272, 24, 16, 0.22],
      [182, 262, 26, 18, -0.32],
    ];
    for (const [cx, cy, bw, bh, rot] of soleRim) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      drawRoundedRect(ctx, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 2, 4);
      ctx.restore();
    }

    // Center forefoot chevron/cross grip lugs shifted along natural ball-of-foot curve
    const centerLugs: Array<[number, number, number, number, number]> = [
      [96, 104, 30, 14, -0.35],
      [146, 108, 30, 14, 0.35],
      [96, 148, 32, 14, 0.32],
      [150, 152, 32, 14, -0.32],
      [126, 188, 40, 14, -0.06],
      [126, 188, 14, 36, -0.06],
      [108, 228, 26, 14, -0.26],
      [158, 224, 28, 14, 0.28],
      [118, 82, 22, 14, -0.1],
      [140, 254, 26, 14, 0.1],
    ];
    for (const [cx, cy, bw, bh, rot] of centerLugs) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      drawRoundedRect(ctx, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 2, 3);
      ctx.restore();
    }

    ctx.restore();
  };

  // Albedo canvas
  const aCanvas = document.createElement('canvas');
  aCanvas.width = w;
  aCanvas.height = h;
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.clearRect(0, 0, w, h);

  // Soft outer wet mud smudge hugging the anatomical sole silhouette
  drawLugTread(aCtx, 'rgba(66, 46, 26, 0.36)', 13, 8);
  drawLugTread(aCtx, 'rgba(64, 44, 24, 0.24)', 5, 1);

  // Soft muddy halo around each tread lug
  aCtx.save();
  aCtx.filter = 'blur(4.5px)';
  drawIndividualLugs(aCtx, 'rgba(58, 39, 22, 0.68)', 4);
  aCtx.restore();

  // Crisp deep dark muddy tread impressions
  drawIndividualLugs(aCtx, 'rgba(38, 24, 12, 0.96)', 0.5);

  // Crushed grit & tiny moss/grass flecks inside the muddy tread
  aCtx.save();
  aCtx.globalCompositeOperation = 'source-atop';
  let s = 4815;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    const px = 22 + rand() * 212;
    const py = 28 + rand() * 456;
    const r = 1.2 + rand() * 3.8;
    const isMoss = rand() < 0.14;
    aCtx.fillStyle = isMoss
      ? 'rgba(78, 102, 42, 0.48)'
      : rand() < 0.5
        ? 'rgba(110, 82, 52, 0.35)'
        : 'rgba(20, 12, 6, 0.45)';
    aCtx.beginPath();
    aCtx.ellipse(px, py, r, r * (isMoss ? 0.38 : 0.72), rand() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();
  }
  aCtx.restore();

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  // Bump canvas (recessed deep dark lugs with slightly raised muddy rims)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  bCtx.save();
  bCtx.filter = 'blur(4px)';
  drawIndividualLugs(bCtx, '#bcbcbc', 5);
  bCtx.restore();
  drawIndividualLugs(bCtx, '#1c1c1c', 0);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.needsUpdate = true;

  cachedBootPrintAlbedo = map;
  cachedBootPrintBump = bumpMap;
  return { map, bumpMap };
}

function getDustSpriteTexture(): THREE.CanvasTexture {
  if (cachedDustTex) return cachedDustTex;
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(222, 202, 170, 0.9)');
  grad.addColorStop(0.45, 'rgba(176, 150, 118, 0.56)');
  grad.addColorStop(1, 'rgba(136, 112, 86, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedDustTex = tex;
  return tex;
}

/**
 * Pure imperative Three.js director for a pair of colossal vintage leather hiking boots
 * (left & right complementary legs) that stride onto the gameboard/clearing, leave
 * matching muddy Vibram lug-sole prints & scattered mud clods for the Seven Dwarfs
 * to scrub/repair, and return at very irregular intervals of at least 120 seconds.
 */
export class GiantFootDirector {
  private readonly group = new THREE.Group();
  private readonly isMobile: boolean;
  private readonly enableShadows: boolean;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly bootGroup = new THREE.Group();
  private readonly bootGroup2 = new THREE.Group();
  private readonly bootPairRight: THREE.Group[] = [];
  private readonly bootPairLeft: THREE.Group[] = [];
  private readonly legRigsRight: Array<{ calfPivot: THREE.Group; kneePivot: THREE.Group }> = [];
  private readonly legRigsLeft: Array<{ calfPivot: THREE.Group; kneePivot: THREE.Group }> = [];
  private readonly footprints: FootprintRecord[] = [];
  private planeGeoRight: THREE.PlaneGeometry | null = null;
  private planeGeoLeft: THREE.PlaneGeometry | null = null;
  private readonly dustPuffs: DustPuff[] = [];

  private state: 'idle' | 'approaching' | 'stomping' | 'departing' | 'dirty' = 'idle';
  private nextStompAt = GiantFootDirector.nextIrregularVisitDelay();
  private visitCount = 0;
  private visitDir = 1;
  private distantStepIndex = 0;
  private distantStepTimer = 0;
  private activeStep: GiantStepSpec | null = null;
  private activeStep2: GiantStepSpec | null = null;
  private pendingStep: GiantStepSpec | null = null;
  private pendingStep2: GiantStepSpec | null = null;
  private stepElapsed = 0;
  private step2Elapsed = 0;
  private step2Started = false;
  private step2Warned = false;
  private stepStamped = false;
  private step2Stamped = false;
  private boardSurfaceY = BOARD_SURFACE_Y;
  private enabled = true;
  private autoFadeEnabled = false;
  private dirtyAge = 0;

  private onDistantStep:
    | ((ev: {
        intensity: number;
        pan: number;
        phase: 'approaching' | 'departing';
        stepIndex: number;
        totalSteps: number;
      }) => void)
    | null = null;
  private onTargetChosen:
    | ((target: { x: number; z: number; onBoard: boolean }) => void)
    | null = null;
  private onStomp: ((ev: GiantStompEvent) => void) | null = null;
  private onWalkFinished: ((prints: GiantFootprintTarget[]) => void) | null = null;

  private static readonly APPROACH_INTENSITIES = [0.16, 0.28, 0.44, 0.64, 0.84] as const;
  private static readonly DEPART_INTENSITIES = [0.78, 0.56, 0.36, 0.2, 0.1] as const;
  private static readonly MIN_INCIDENT_INTERVAL_SEC = 120.0;
  private static readonly STRIDE_INTERVAL_SEC = 1.28;
  private static readonly PRE_STOMP_BEAT_SEC = 0.72;
  private static readonly STEP_DESCEND_SEC = 0.68;
  private static readonly STEP_HOLD_SEC = 0.72;
  private static readonly STEP_LIFT_SEC = 0.85;
  private static readonly STEP2_WARN_DELAY_SEC = 0.78;
  private static readonly STEP2_START_DELAY_SEC = 1.12;
  private static readonly STEP_TOTAL_SEC =
    GiantFootDirector.STEP_DESCEND_SEC +
    GiantFootDirector.STEP_HOLD_SEC +
    GiantFootDirector.STEP_LIFT_SEC;

  /** Strictly >= 120s gap between giant visits, very irregular otherwise (2 min to ~6.5 min). */
  private static nextIrregularVisitDelay(): number {
    const r = Math.random();
    const extra =
      r < 0.35
        ? Math.random() * 55.0 // 120–175s
        : r < 0.78
          ? 45.0 + Math.random() * 125.0 // 165–290s
          : 150.0 + Math.random() * 120.0; // 270–390s
    return GiantFootDirector.MIN_INCIDENT_INTERVAL_SEC + extra;
  }

  constructor(
    scene: THREE.Scene,
    isMobile: boolean,
    enableShadows: boolean,
    callbacks?: {
      onDistantStep?: (ev: {
        intensity: number;
        pan: number;
        phase: 'approaching' | 'departing';
        stepIndex: number;
        totalSteps: number;
      }) => void;
      onTargetChosen?: (target: { x: number; z: number; onBoard: boolean }) => void;
      onStomp?: (ev: GiantStompEvent) => void;
      onWalkFinished?: (prints: GiantFootprintTarget[]) => void;
    }
  ) {
    this.isMobile = isMobile;
    this.enableShadows = enableShadows && !isMobile;
    this.onDistantStep = callbacks?.onDistantStep ?? null;
    this.onTargetChosen = callbacks?.onTargetChosen ?? null;
    this.onStomp = callbacks?.onStomp ?? null;
    this.onWalkFinished = callbacks?.onWalkFinished ?? null;

    this.buildHikingBootMesh();
    this.buildFootprintPool();
    this.buildDustPool();

    this.bootGroup.rotation.order = 'YXZ';
    this.bootGroup2.rotation.order = 'YXZ';
    this.bootGroup.visible = false;
    this.bootGroup2.visible = false;
    this.group.add(this.bootGroup, this.bootGroup2);
    scene.add(this.group);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  /**
   * Sculpted composite heirloom leather hiking boot (20+ parts):
   * deep lugged rubber Vibram sole, stitched Goodyear welt, oiled saddle-brown
   * leather upper & darker toe cap, padded ankle collar, cream wool sock cuff,
   * brass eyelets, criss-cross crimson hiking laces with double bow, heel pull
   * loop, and giant mossy-green corduroy trouser leg.
   *
   * Bottom-center pivoted cleanly at y = 0; boot length ~5.65, width ~2.55.
   */
  private buildHikingBootMesh(): void {
    const bootRoot = new THREE.Group();

    const rubberMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x24201c, roughness: 0.94, metalness: 0.0 })
    );
    const weltMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb98f5c, roughness: 0.84, metalness: 0.0 })
    );
    const leatherMat = this.trackMat(
      this.isMobile
        ? new THREE.MeshStandardMaterial({ color: 0x8a542f, roughness: 0.6, metalness: 0.04 })
        : new THREE.MeshPhysicalMaterial({
            color: 0x8a542f,
            roughness: 0.56,
            metalness: 0.04,
            clearcoat: 0.16,
            clearcoatRoughness: 0.65,
            sheen: 0.22,
            sheenRoughness: 0.65,
            sheenColor: new THREE.Color(0xc88d5c),
          })
    );
    const toeCapMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x62391d, roughness: 0.52, metalness: 0.06 })
    );
    const collarMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b311e, roughness: 0.96, metalness: 0.0 })
    );
    const sockMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe6dbc4, roughness: 0.98, metalness: 0.0 })
    );
    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd9aa4c, roughness: 0.26, metalness: 0.88 })
    );
    const laceMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb73828, roughness: 0.85, metalness: 0.0 })
    );
    const trouserMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4c5c43, roughness: 0.94, metalness: 0.0 })
    );
    const cuffTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x637557, roughness: 0.88, metalness: 0.0 })
    );

    // Shared geometries for symmetric upper components
    const lugGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.19));
    const vampGeo = this.trackGeo(new THREE.SphereGeometry(1.06, 22, 16));
    const toeCapGeo = this.trackGeo(new THREE.SphereGeometry(0.96, 20, 14));
    const heelCounterGeo = this.trackGeo(new THREE.CylinderGeometry(0.84, 0.94, 1.24, 20));
    const shaftGeo = this.trackGeo(new THREE.CylinderGeometry(0.94, 0.96, 1.56, 22));
    const tongueGeo = this.trackGeo(new THREE.BoxGeometry(0.82, 1.38, 0.24));
    const collarGeo = this.trackGeo(new THREE.TorusGeometry(0.92, 0.19, 12, 24));
    const sockCuffGeo = this.trackGeo(new THREE.CylinderGeometry(0.84, 0.82, 0.72, 20));
    const pullTabGeo = this.trackGeo(new THREE.TorusGeometry(0.22, 0.055, 8, 14, Math.PI));
    const eyeletGeo = this.trackGeo(new THREE.TorusGeometry(0.085, 0.028, 8, 12));
    const laceSegGeo = this.trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.96, 8));
    laceSegGeo.rotateZ(Math.PI / 2);
    const bowGeo = this.trackGeo(new THREE.TorusGeometry(0.18, 0.045, 8, 14));
    const cuffHemGeo = this.trackGeo(new THREE.TorusGeometry(1.18, 0.18, 12, 24));
    const calfGeo = this.trackGeo(new THREE.CylinderGeometry(1.36, 1.18, 4.15, 22));
    const kneeCapGeo = this.trackGeo(new THREE.SphereGeometry(1.38, 18, 14));
    const thighGeo = this.trackGeo(new THREE.CylinderGeometry(1.66, 1.38, 5.8, 22));

    // Snug anatomically shaped Vibram sole silhouette aligned directly beneath the leather upper
    // Zero negative scale anywhere so normals, clearcoat highlights & shadows stay physically accurate!
    const makeSoleShape = (sideSign: 1 | -1): THREE.Shape => {
      const s = sideSign;
      const shape = new THREE.Shape();
      // For sideSign=+1 (RIGHT foot, toe +Z): inner medial arch & big toe are on +X, outer edge on -X.
      // For sideSign=-1 (LEFT foot, toe +Z): inner medial arch & big toe are on -X, outer edge on +X.
      shape.moveTo(-0.02 * s, -1.5);
      shape.bezierCurveTo(0.76 * s, -1.5, 0.84 * s, -0.82, 0.58 * s, -0.25); // snug inner heel
      shape.bezierCurveTo(0.32 * s, 0.1, 0.38 * s, 0.38, 0.82 * s, 0.72); // inner medial arch
      shape.bezierCurveTo(1.24 * s, 1.24, 1.26 * s, 2.04, 0.76 * s, 2.58); // hugs big-toe cap
      shape.bezierCurveTo(0.36 * s, 2.82, -0.18 * s, 2.74, -0.74 * s, 2.26); // hugs front toe curve
      shape.bezierCurveTo(-1.12 * s, 1.78, -1.1 * s, 1.06, -0.86 * s, 0.52); // snug outer forefoot
      shape.bezierCurveTo(-0.78 * s, 0.2, -0.82 * s, -0.04, -0.86 * s, -0.32); // snug outer waist
      shape.bezierCurveTo(-0.96 * s, -0.86, -0.84 * s, -1.5, -0.02 * s, -1.5); // snug outer heel
      return shape;
    };

    const buildBootInstance = (
      sideSign: 1 | -1
    ): { root: THREE.Group; calfPivot: THREE.Group; kneePivot: THREE.Group } => {
      const root = new THREE.Group();
      const s = sideSign;

      // 1. Thick extruded Vibram rubber sole hugging the leather upper
      const soleShape = makeSoleShape(s);
      const soleGeo = this.trackGeo(
        new THREE.ExtrudeGeometry(soleShape, {
          depth: 0.26,
          bevelEnabled: true,
          bevelThickness: 0.04,
          bevelSize: 0.025,
          bevelSegments: 2,
        })
      );
      soleGeo.rotateX(Math.PI / 2);
      const soleMesh = new THREE.Mesh(soleGeo, rubberMat);
      soleMesh.position.y = 0.44;
      root.add(soleMesh);

      // 2. Chunky lugged heel block & forefoot tread cleats tucked cleanly inside the trimmed sole
      const heelLugs: Array<[number, number]> = [
        [-0.48, -1.12], [0, -1.26], [0.46, -1.12],
        [-0.58, -0.74], [0, -0.82], [0.52, -0.74],
        [-0.46, -0.36], [0.34, -0.36],
      ];
      for (const [lx, lz] of heelLugs) {
        const lug = new THREE.Mesh(lugGeo, rubberMat);
        lug.position.set(lx * s, 0.08, lz);
        root.add(lug);
      }
      const foreLugs: Array<[number, number]> = [
        [-0.68, 0.84], [0.02, 0.90], [0.68, 0.92],
        [-0.80, 1.34], [0.04, 1.40], [0.84, 1.44],
        [-0.72, 1.86], [0.10, 1.96], [0.82, 2.00],
        [-0.36, 2.28], [0.48, 2.40],
        [0.24, 2.54],
      ];
      for (const [lx, lz] of foreLugs) {
        const lug = new THREE.Mesh(lugGeo, rubberMat);
        lug.position.set(lx * s, 0.08, lz);
        root.add(lug);
      }

      // 3. Stitched tan Goodyear-welt midsole layer flush inside the rubber rim
      const weltGeo = this.trackGeo(
        new THREE.ExtrudeGeometry(soleShape, {
          depth: 0.11,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.015,
          bevelSegments: 2,
        })
      );
      weltGeo.rotateX(Math.PI / 2);
      const weltMesh = new THREE.Mesh(weltGeo, weltMat);
      weltMesh.position.y = 0.56;
      root.add(weltMesh);

      // 4. Sculpted leather vamp curved subtly toward the big-toe side (+X*s)
      const vamp = new THREE.Mesh(vampGeo, leatherMat);
      vamp.scale.set(1.02, 0.86, 1.65);
      vamp.position.set(0.04 * s, 0.86, 0.72);
      vamp.rotation.set(0.14, 0.09 * s, 0);
      root.add(vamp);

      // 5. Reinforced oil-rubbed darker toe cap angled naturally for right vs left foot
      const toeCap = new THREE.Mesh(toeCapGeo, toeCapMat);
      toeCap.scale.set(1.06, 0.68, 1.05);
      toeCap.position.set(0.14 * s, 0.76, 1.68);
      toeCap.rotation.y = 0.16 * s;
      root.add(toeCap);

      // 6. Sturdy leather heel counter
      const heelCounter = new THREE.Mesh(heelCounterGeo, toeCapMat);
      heelCounter.scale.set(0.96, 1, 1.05);
      heelCounter.position.set(-0.04 * s, 1.12, -0.58);
      root.add(heelCounter);

      // 7. Tall laced ankle shaft & gusseted tongue
      const shaft = new THREE.Mesh(shaftGeo, leatherMat);
      shaft.scale.set(0.96, 1, 1.12);
      shaft.position.set(0, 1.88, -0.45);
      root.add(shaft);

      const tongue = new THREE.Mesh(tongueGeo, collarMat);
      tongue.position.set(0.04 * s, 1.78, 0.56);
      tongue.rotation.set(-0.34, 0.08 * s, 0);
      root.add(tongue);

      // 8. Padded dark brown leather ankle collar + cozy cream wool sock cuff
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.scale.set(0.98, 1.14, 1);
      collar.position.set(0, 2.66, -0.44);
      root.add(collar);

      const sockCuff = new THREE.Mesh(sockCuffGeo, sockMat);
      sockCuff.scale.set(0.96, 1, 1.1);
      sockCuff.position.set(0, 2.98, -0.44);
      root.add(sockCuff);

      // 9. Rear leather heel pull-tab loop
      const pullTab = new THREE.Mesh(pullTabGeo, toeCapMat);
      pullTab.rotation.y = Math.PI / 2;
      pullTab.position.set(0, 2.74, -1.46);
      root.add(pullTab);

      // 10. Four pairs of brushed-brass speed-hook eyelets & criss-crossed red hiking laces
      const rows: Array<[number, number, number]> = [
        [1.22, 1.24, 0.44],
        [1.56, 1.0, 0.46],
        [1.92, 0.76, 0.48],
        [2.28, 0.56, 0.5],
      ];
      for (let r = 0; r < rows.length; r++) {
        const [ly, lz, halfW] = rows[r];
        const rowShift = (1 - r / 3) * 0.06 * s;
        const eL = new THREE.Mesh(eyeletGeo, brassMat);
        eL.position.set(-halfW + rowShift, ly, lz);
        eL.rotation.y = 0.5;
        root.add(eL);

        const eR = new THREE.Mesh(eyeletGeo, brassMat);
        eR.position.set(halfW + rowShift, ly, lz);
        eR.rotation.y = -0.5;
        root.add(eR);

        const lace = new THREE.Mesh(laceSegGeo, laceMat);
        lace.position.set(rowShift, ly, lz + 0.04);
        root.add(lace);

        if (r < rows.length - 1) {
          const [ny, nz] = rows[r + 1];
          const nextShift = (1 - (r + 1) / 3) * 0.06 * s;
          const diagA = new THREE.Mesh(laceSegGeo, laceMat);
          diagA.position.set((rowShift + nextShift) * 0.5, (ly + ny) * 0.5, (lz + nz) * 0.5 + 0.06);
          diagA.rotation.z = 0.36;
          diagA.rotation.x = -0.22;
          root.add(diagA);

          const diagB = new THREE.Mesh(laceSegGeo, laceMat);
          diagB.position.set((rowShift + nextShift) * 0.5, (ly + ny) * 0.5, (lz + nz) * 0.5 + 0.06);
          diagB.rotation.z = -0.36;
          diagB.rotation.x = -0.22;
          root.add(diagB);
        }
      }

      // Tied crimson lace bow loops at top front (slightly asymmetrical per shoe!)
      const bowL = new THREE.Mesh(bowGeo, laceMat);
      bowL.position.set(-0.22 * s, 2.48, 0.62);
      bowL.rotation.set(0.3, 0.4 * s, 0.5 * s);
      root.add(bowL);
      const bowR = new THREE.Mesh(bowGeo, laceMat);
      bowR.position.set(0.24 * s, 2.50, 0.62);
      bowR.rotation.set(0.26, -0.44 * s, -0.48 * s);
      root.add(bowR);

      // 11. Articulated giant mossy-green hiking trouser leg (ankle cuff -> calf -> knee cap -> thigh)
      const calfPivot = new THREE.Group();
      calfPivot.position.set(0, 3.22, -0.46);

      const cuffHem = new THREE.Mesh(cuffHemGeo, cuffTrimMat);
      cuffHem.rotation.x = Math.PI / 2;
      cuffHem.position.set(0, 0.22, 0);
      calfPivot.add(cuffHem);

      const calf = new THREE.Mesh(calfGeo, trouserMat);
      calf.position.set(0, 2.18, -0.02);
      calfPivot.add(calf);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, 4.25, -0.02);

      const kneeCap = new THREE.Mesh(kneeCapGeo, trouserMat);
      kneeCap.scale.set(0.98, 0.96, 1.04);
      kneeCap.position.set(0, 0, 0.08);
      kneePivot.add(kneeCap);

      const thigh = new THREE.Mesh(thighGeo, trouserMat);
      thigh.position.set(0, 2.9, -0.04);
      kneePivot.add(thigh);

      calfPivot.add(kneePivot);
      root.add(calfPivot);

      if (this.enableShadows) {
        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
      }

      root.scale.setScalar(1.12);
      return { root, calfPivot, kneePivot };
    };

    // Place both a true RIGHT boot and a true mirrored LEFT boot inside each animated boot group
    // so whichever foot steps first or second, its visible silhouette & normals are physically authentic.
    for (const grp of [this.bootGroup, this.bootGroup2]) {
      const rightBoot = buildBootInstance(1);
      const leftBoot = buildBootInstance(-1);
      rightBoot.root.visible = true;
      leftBoot.root.visible = false;
      this.bootPairRight.push(rightBoot.root);
      this.bootPairLeft.push(leftBoot.root);
      this.legRigsRight.push({ calfPivot: rightBoot.calfPivot, kneePivot: rightBoot.kneePivot });
      this.legRigsLeft.push({ calfPivot: leftBoot.calfPivot, kneePivot: leftBoot.kneePivot });
      grp.add(rightBoot.root, leftBoot.root);
    }
  }

  private buildFootprintPool(): void {
    const { map, bumpMap } = getBootPrintTextures();
    // Huge muddy Vibram lug-sole print spanning the center of the board!
    // Right foot plane (canvas left = +X inner medial arch, canvas right = -X outer lateral edge)
    const planeGeoRight = this.trackGeo(new THREE.PlaneGeometry(2.85, 5.55));
    planeGeoRight.rotateX(-Math.PI / 2);
    // Align canvas top (toe) with boot +Z forward and bottom (heel) with boot -Z
    planeGeoRight.rotateY(Math.PI);

    // True UV-mirrored LEFT foot plane (zero negative scale, outward +Y normals preserved!)
    const planeGeoLeft = this.trackGeo(planeGeoRight.clone());
    const uvAttr = planeGeoLeft.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;
    this.planeGeoRight = planeGeoRight;
    this.planeGeoLeft = planeGeoLeft;
    const planeGeo = planeGeoRight;

    const clodGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.16, 0));
    const clodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x422f1d, roughness: 0.96, metalness: 0.0 })
    );

    // Pool 2 independent muddy footprints (id 0 = primary leg, id 1 = complementary other leg)
    for (let id = 0; id < 2; id++) {
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map,
          bumpMap,
          bumpScale: 0.08,
          transparent: true,
          opacity: 0.95,
          roughness: 0.94,
          metalness: 0.0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.visible = false;
      mesh.receiveShadow = this.enableShadows;
      this.group.add(mesh);

      const clods = new THREE.Group();
      for (let c = 0; c < CLODS_PER_PRINT; c++) {
        const ang = (c / CLODS_PER_PRINT) * Math.PI * 2 + 0.3 + id * 0.55;
        const radX = 1.05 + (c % 3) * 0.28;
        const radZ = 2.05 + (c % 2) * 0.45;
        const clod = new THREE.Mesh(clodGeo, clodMat);
        clod.position.set(Math.cos(ang) * radX, 0.06, Math.sin(ang) * radZ);
        clod.scale.set(
          0.85 + (c % 3) * 0.34,
          0.55 + (c % 2) * 0.26,
          0.92 + ((c + 1) % 3) * 0.28
        );
        clod.rotation.set(c * 0.7, c * 1.3 + id * 0.8, c * 0.4);
        clods.add(clod);
      }
      clods.visible = false;
      this.group.add(clods);

      this.footprints.push({
        spec: {
          id,
          x: 0,
          z: 0,
          surfaceY: BOARD_SURFACE_Y,
          onBoard: true,
          isLeft: id === 1,
          yaw: 0.44,
        },
        mesh,
        mat,
        clods,
        cleanupProgress: 0,
        active: false,
      });
    }
  }

  private buildDustPool(): void {
    const tex = getDustSpriteTexture();
    for (let i = 0; i < DUST_COUNT; i++) {
      const mat = this.trackMat(
        new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.dustPuffs.push({
        sprite,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1.15,
        baseScale: 1.25,
        active: false,
      });
    }
  }

  private spawnDustRing(x: number, y: number, z: number): void {
    let spawned = 0;
    for (let i = 0; i < this.dustPuffs.length && spawned < 16; i++) {
      const p = this.dustPuffs[i];
      if (p.active) continue;
      const ang = (spawned / 16) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 2.4 + Math.random() * 1.9;
      p.active = true;
      p.age = 0;
      p.life = 0.95 + Math.random() * 0.45;
      p.vx = Math.cos(ang) * spd;
      p.vy = 0.8 + Math.random() * 0.85;
      p.vz = Math.sin(ang) * spd;
      p.baseScale = 1.15 + Math.random() * 0.72;
      p.sprite.position.set(x + Math.cos(ang) * 1.15, y + 0.18, z + Math.sin(ang) * 1.45);
      p.sprite.visible = true;
      p.mat.opacity = 0.78;
      spawned++;
    }
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      this.reset();
    }
  }

  public setAutoFade(autoFade: boolean): void {
    this.autoFadeEnabled = autoFade;
  }

  public setBoardSurfaceY(y: number): void {
    this.boardSurfaceY = y;
    for (let i = 0; i < this.footprints.length; i++) {
      const fp = this.footprints[i];
      if (fp && fp.active && fp.spec.onBoard) {
        fp.spec.surfaceY = y;
        fp.mesh.position.y = y + 0.016;
        fp.clods.position.y = y;
      }
    }
  }

  public reset(): void {
    this.state = 'idle';
    this.bootGroup.visible = false;
    this.bootGroup2.visible = false;
    this.activeStep = null;
    this.activeStep2 = null;
    this.pendingStep = null;
    this.pendingStep2 = null;
    this.stepElapsed = 0;
    this.step2Elapsed = 0;
    this.step2Started = false;
    this.step2Warned = false;
    this.stepStamped = false;
    this.step2Stamped = false;
    this.distantStepIndex = 0;
    this.distantStepTimer = 0;
    this.dirtyAge = 0;
    this.nextStompAt = GiantFootDirector.nextIrregularVisitDelay();
    for (let i = 0; i < this.footprints.length; i++) {
      const fp = this.footprints[i];
      fp.active = false;
      fp.cleanupProgress = 0;
      fp.mesh.visible = false;
      fp.clods.visible = false;
    }
  }

  public startWalkNow(): void {
    if (!this.enabled || this.state !== 'idle') return;
    this.visitDir = this.visitCount % 2 === 0 ? 1 : -1;
    this.visitCount++;

    // Start with distant approaching footsteps getting louder & shaking the earth harder
    this.state = 'approaching';
    this.distantStepIndex = 0;
    this.distantStepTimer = 0.15;
    this.activeStep = null;
    this.activeStep2 = null;
    this.pendingStep = null;
    this.pendingStep2 = null;
    this.stepElapsed = 0;
    this.step2Elapsed = 0;
    this.step2Started = false;
    this.step2Warned = false;
    this.stepStamped = false;
    this.step2Stamped = false;
    this.dirtyAge = 0;
    this.bootGroup.visible = false;
    this.bootGroup2.visible = false;

    for (let i = 0; i < this.footprints.length; i++) {
      const fp = this.footprints[i];
      fp.active = false;
      fp.cleanupProgress = 0;
      fp.mesh.visible = false;
      fp.clods.visible = false;
    }
  }

  private pickStompTarget(): GiantStepSpec {
    // Varied stomp spots: board quadrants, corners, back row near Snow White & the dwarfs, and occasional center
    const spots: ReadonlyArray<{ x: number; z: number; onBoard: boolean }> = [
      { x: -2.15, z: -1.6, onBoard: true },
      { x: 2.2, z: -1.55, onBoard: true },
      { x: -2.05, z: 1.75, onBoard: true },
      { x: 2.1, z: 1.65, onBoard: true },
      { x: -0.1, z: -4.95, onBoard: false }, // Right near Snow White!
      { x: -2.85, z: -4.6, onBoard: false }, // Near left dwarfs
      { x: 2.85, z: -4.6, onBoard: false }, // Near right dwarfs
      { x: -1.35, z: -2.4, onBoard: true },
      { x: 1.5, z: 0.45, onBoard: true },
      { x: 0.0, z: 0.08, onBoard: true }, // Occasional classic center stomp
    ];
    const choice = spots[Math.floor(Math.random() * spots.length)];
    const jitterX = (Math.random() - 0.5) * 0.5;
    const jitterZ = (Math.random() - 0.5) * 0.45;
    const surfaceY = choice.onBoard ? this.boardSurfaceY : -0.068;
    return {
      id: 0,
      x: choice.x + jitterX,
      z: choice.z + jitterZ,
      surfaceY,
      onBoard: choice.onBoard,
      isLeft: this.visitDir < 0,
      yaw: this.visitDir * (0.28 + Math.random() * 0.34),
    };
  }

  /**
   * Computes a matching pair of giant shoe impacts strictly aligned with the boot's heading
   * and ordered back-to-front along the toe direction (+fwd) so step 2 always strides FORWARD
   * past step 1 rather than landing behind it.
   */
  private buildAlignedStridePair(target: GiantStepSpec): [GiantStepSpec, GiantStepSpec] {
    const yaw = target.yaw;
    // Boot toe points toward local +Z; rotated by rotation.y = yaw:
    // Forward (toe) unit vector is (sin(yaw), cos(yaw)).
    // In right-handed coordinates (+Y up), person's RIGHT vector is fwd x up = (-cos(yaw), sin(yaw)).
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = -Math.cos(yaw);
    const rightZ = Math.sin(yaw);

    // Natural hip-width lateral offset:
    // - If target is LEFT (isLeft=true), place RIGHT foot (+1 * right) to its right side.
    // - If target is RIGHT (isLeft=false), place LEFT foot (-1 * right) to its left side.
    // Inner medial arches then face cleanly inward toward each other like a real pair of boots.
    const hipSign = target.isLeft ? 1 : -1;
    const hipOffset = 1.32;
    const baseX = target.x + rightX * hipSign * hipOffset;
    const baseZ = target.z + rightZ * hipSign * hipOffset;

    const minX = -5.75;
    const maxX = 5.75;
    const minZ = -6.0;
    const maxZ = 2.85;

    const maxDistInDir = (originX: number, originZ: number, dir: 1 | -1): number => {
      const dx = dir * fwdX;
      const dz = dir * fwdZ;
      let tMax = 14;
      if (dx > 0.0001) tMax = Math.min(tMax, (maxX - originX) / dx);
      else if (dx < -0.0001) tMax = Math.min(tMax, (minX - originX) / dx);
      if (dz > 0.0001) tMax = Math.min(tMax, (maxZ - originZ) / dz);
      else if (dz < -0.0001) tMax = Math.min(tMax, (minZ - originZ) / dz);
      return Math.max(0, tMax);
    };

    const maxFwd = maxDistInDir(baseX, baseZ, 1);
    const maxBack = maxDistInDir(baseX, baseZ, -1);
    // Pick whichever end fits a full giant stride inside the viewport; if the partner falls
    // behind `target`, we swap their step order below so the giant ALWAYS walks forward (+fwd).
    const dir: 1 | -1 = maxFwd >= maxBack ? 1 : -1;
    const maxAvail = dir === 1 ? maxFwd : maxBack;

    // Footprint plane is 5.55 units long: 7.4..8.8 center-to-center guarantees a generous gap
    const desiredStride = 7.4 + Math.random() * 1.4;
    let tShift = 0;
    if (maxAvail < desiredStride) {
      // Shift both footprints back along the exact walking line if room exists on the target side
      const roomBehindTarget = maxDistInDir(target.x, target.z, dir === 1 ? -1 : 1);
      tShift = Math.min(desiredStride - maxAvail, Math.max(0, roomBehindTarget - 0.1));
    }
    const stride = Math.min(desiredStride, Math.max(6.2, maxAvail + tShift - 0.1));

    const shiftedTargetX = target.x - dir * tShift * fwdX;
    const shiftedTargetZ = target.z - dir * tShift * fwdZ;
    const shiftedOnBoard = Math.abs(shiftedTargetX) <= 3.7 && Math.abs(shiftedTargetZ) <= 3.7;
    const adjTarget: GiantStepSpec = {
      ...target,
      x: shiftedTargetX,
      z: shiftedTargetZ,
      onBoard: shiftedOnBoard,
      surfaceY: shiftedOnBoard ? this.boardSurfaceY : -0.068,
    };

    const x2 = baseX - dir * tShift * fwdX + dir * stride * fwdX;
    const z2 = baseZ - dir * tShift * fwdZ + dir * stride * fwdZ;
    const onBoard2 = Math.abs(x2) <= 3.7 && Math.abs(z2) <= 3.7;
    const partner: GiantStepSpec = {
      id: 1,
      x: x2,
      z: z2,
      surfaceY: onBoard2 ? this.boardSurfaceY : -0.068,
      onBoard: onBoard2,
      isLeft: !target.isLeft,
      yaw,
    };

    // Always place the rear foot as step 1 (id 0) and the forward foot as step 2 (id 1)
    if (dir < 0) {
      return [
        { ...partner, id: 0 },
        { ...adjTarget, id: 1 },
      ];
    }
    return [{ ...adjTarget, id: 0 }, partner];
  }

  private beginCenterStomp(): void {
    let spec = this.pendingStep;
    let spec2 = this.pendingStep2;
    if (!spec || !spec2) {
      [spec, spec2] = this.buildAlignedStridePair(this.pickStompTarget());
    }
    this.pendingStep = null;
    this.pendingStep2 = null;
    this.activeStep = spec;
    this.activeStep2 = spec2;
    this.stepElapsed = 0;
    this.step2Elapsed = 0;
    this.step2Started = false;
    this.step2Warned = false;
    this.stepStamped = false;
    this.step2Stamped = false;
    this.state = 'stomping';
    this.bootGroup.visible = true;
    this.bootGroup2.visible = false;
    this.onTargetChosen?.({ x: spec.x, z: spec.z, onBoard: spec.onBoard });
  }

  public setFootprintCleanupProgress(id: number, progress: number): void {
    const fp = this.footprints[id];
    if (!fp || !fp.active) return;
    const p = Math.max(fp.cleanupProgress, Math.min(1, progress));
    fp.cleanupProgress = p;
    const remain = 1 - p;
    fp.mat.opacity = remain * 0.94;
    fp.clods.scale.setScalar(Math.max(0.001, remain));
    if (p >= 0.995) {
      fp.active = false;
      fp.mesh.visible = false;
      fp.clods.visible = false;
      const anyActive = this.footprints.some((f) => f.active);
      if (!anyActive && this.state === 'dirty') {
        this.state = 'idle';
        this.nextStompAt = GiantFootDirector.nextIrregularVisitDelay();
      }
    }
  }

  private stampStep(step: GiantStepSpec): void {
    const fp = this.footprints[step.id];
    if (!fp) return;
    fp.spec = { ...step };
    fp.active = true;
    fp.cleanupProgress = 0;
    fp.mesh.position.set(step.x, step.surfaceY + 0.016, step.z);
    fp.mesh.rotation.y = step.yaw;
    if (this.planeGeoLeft && this.planeGeoRight) {
      fp.mesh.geometry = step.isLeft ? this.planeGeoLeft : this.planeGeoRight;
    }
    fp.mesh.scale.set(1, 1, 1);
    fp.mat.opacity = 0.94;
    fp.mesh.visible = true;

    fp.clods.position.set(step.x, step.surfaceY, step.z);
    fp.clods.rotation.y = step.yaw;
    fp.clods.scale.setScalar(1);
    fp.clods.visible = true;

    this.spawnDustRing(step.x, step.surfaceY, step.z);
    this.onStomp?.({
      id: step.id,
      x: step.x,
      z: step.z,
      surfaceY: step.surfaceY,
      onBoard: step.onBoard,
    });
  }

  private updateBootMesh(
    group: THREE.Group,
    step: GiantStepSpec,
    elapsed: number,
    alreadyStamped: boolean,
    markStamped: () => void
  ): boolean {
    const tDesc = GiantFootDirector.STEP_DESCEND_SEC;
    const tHold = tDesc + GiantFootDirector.STEP_HOLD_SEC;
    const tLift = tHold + GiantFootDirector.STEP_LIFT_SEC;
    const tEnd = GiantFootDirector.STEP_TOTAL_SEC;

    const pairIdx = group === this.bootGroup ? 0 : 1;
    if (this.bootPairRight[pairIdx] && this.bootPairLeft[pairIdx]) {
      this.bootPairRight[pairIdx].visible = !step.isLeft;
      this.bootPairLeft[pairIdx].visible = step.isLeft;
    }
    const legRig = step.isLeft ? this.legRigsLeft[pairIdx] : this.legRigsRight[pairIdx];
    group.scale.set(1, 1, 1);

    const fwdX = Math.sin(step.yaw);
    const fwdZ = Math.cos(step.yaw);
    group.rotation.order = 'YXZ';

    if (elapsed < tDesc) {
      const u = elapsed / tDesc;
      const ease = u * u * u;
      const midSwing = Math.sin(u * Math.PI);
      // Forward heel-strike descent: arcs naturally in from behind, toes lifted until heel touches down
      const swing = -1.65 * (1 - ease);
      const arcLift = (1 - ease) * 10.5 + midSwing * 1.15;
      group.visible = true;
      group.position.set(
        step.x + fwdX * swing,
        step.surfaceY + arcLift,
        step.z + fwdZ * swing
      );
      group.rotation.set(-0.26 * (1 - ease), step.yaw, 0);
      if (legRig) {
        // Shin leads slightly forward into heel strike; knee bends forward & smoothly extends at landing
        legRig.calfPivot.rotation.x = 0.24 * midSwing + 0.1 * (1 - ease);
        legRig.kneePivot.rotation.x = -0.52 * midSwing - 0.16 * (1 - ease);
      }
      return false;
    }
    if (elapsed < tHold) {
      const u = (elapsed - tDesc) / Math.max(0.001, GiantFootDirector.STEP_HOLD_SEC);
      const flex = Math.sin(u * Math.PI);
      group.visible = true;
      group.position.set(step.x, step.surfaceY, step.z);
      group.rotation.set(0, step.yaw, 0);
      if (legRig) {
        // Natural weight-bearing knee flex as the giant's weight rolls smoothly over the planted boot
        legRig.calfPivot.rotation.x = 0.08 * flex;
        legRig.kneePivot.rotation.x = -0.18 * flex;
      }
      if (!alreadyStamped) {
        markStamped();
        this.stampStep(step);
      }
      return false;
    }
    if (elapsed < tLift) {
      if (!alreadyStamped) {
        markStamped();
        this.stampStep(step);
      }
      const u = (elapsed - tHold) / GiantFootDirector.STEP_LIFT_SEC;
      const ease = u * u;
      // Natural toe-off lift: heel peels up first, toes trail downward, knee folds clearly forward
      const swing = 1.68 * ease;
      group.visible = true;
      group.position.set(
        step.x + fwdX * swing,
        step.surfaceY + ease * 11.4,
        step.z + fwdZ * swing
      );
      group.rotation.set(0.34 * ease, step.yaw, 0);
      if (legRig) {
        legRig.calfPivot.rotation.x = 0.1 * ease;
        legRig.kneePivot.rotation.x = -0.7 * ease;
      }
      return false;
    }
    if (!alreadyStamped) {
      markStamped();
      this.stampStep(step);
    }
    if (legRig) {
      legRig.calfPivot.rotation.x = 0;
      legRig.kneePivot.rotation.x = 0;
    }
    group.visible = false;
    return elapsed >= tEnd;
  }

  public update(dt: number): void {
    // Always animate active dust puffs smoothly
    for (let i = 0; i < this.dustPuffs.length; i++) {
      const p = this.dustPuffs[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const u = p.age / p.life;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vx *= 1 - Math.min(1, dt * 2.4);
      p.vz *= 1 - Math.min(1, dt * 2.4);
      p.vy -= 0.5 * dt;
      const sc = p.baseScale * (0.65 + u * 1.85);
      p.sprite.scale.set(sc, sc, 1);
      p.mat.opacity = (1 - u) * (1 - u) * 0.72;
    }

    if (!this.enabled) return;

    if (this.state === 'idle') {
      this.nextStompAt -= dt;
      if (this.nextStompAt <= 0) {
        this.startWalkNow();
      }
      return;
    }

    if (this.state === 'approaching') {
      this.distantStepTimer -= dt;
      if (this.distantStepTimer <= 0) {
        const list = GiantFootDirector.APPROACH_INTENSITIES;
        if (this.distantStepIndex < list.length) {
          const idx = this.distantStepIndex++;
          const intensity = list[idx];
          const progress = idx / Math.max(1, list.length - 1);
          const pan = -this.visitDir * THREE.MathUtils.lerp(0.84, 0.16, progress);
          this.onDistantStep?.({
            intensity,
            pan,
            phase: 'approaching',
            stepIndex: idx,
            totalSteps: list.length,
          });
          // Hold a crisp dramatic beat after the nearest approach step before boot 1 descends
          if (idx === list.length - 1) {
            const [s1, s2] = this.buildAlignedStridePair(this.pickStompTarget());
            this.pendingStep = s1;
            this.pendingStep2 = s2;
            this.onTargetChosen?.({
              x: this.pendingStep.x,
              z: this.pendingStep.z,
              onBoard: this.pendingStep.onBoard,
            });
            this.distantStepTimer = GiantFootDirector.PRE_STOMP_BEAT_SEC;
          } else {
            this.distantStepTimer = GiantFootDirector.STRIDE_INTERVAL_SEC;
          }
        } else {
          this.beginCenterStomp();
        }
      }
      return;
    }

    if (this.state === 'departing') {
      if (this.autoFadeEnabled && this.footprints.some((f) => f.active)) {
        this.dirtyAge += dt;
        const autoP = Math.min(1, this.dirtyAge / 18.0);
        for (let i = 0; i < this.footprints.length; i++) {
          if (this.footprints[i].active) this.setFootprintCleanupProgress(i, autoP);
        }
      }
      this.distantStepTimer -= dt;
      if (this.distantStepTimer <= 0) {
        const list = GiantFootDirector.DEPART_INTENSITIES;
        if (this.distantStepIndex < list.length) {
          const idx = this.distantStepIndex++;
          const intensity = list[idx];
          const progress = idx / Math.max(1, list.length - 1);
          const pan = this.visitDir * THREE.MathUtils.lerp(0.18, 0.88, progress);
          this.onDistantStep?.({
            intensity,
            pan,
            phase: 'departing',
            stepIndex: idx,
            totalSteps: list.length,
          });
          this.distantStepTimer = GiantFootDirector.STRIDE_INTERVAL_SEC;
        } else {
          if (this.footprints.some((f) => f.active)) {
            this.state = 'dirty';
          } else {
            this.state = 'idle';
            this.nextStompAt = GiantFootDirector.nextIrregularVisitDelay();
          }
        }
      }
      return;
    }

    if (this.state === 'dirty') {
      if (this.autoFadeEnabled) {
        this.dirtyAge += dt;
        const autoP = Math.min(1, this.dirtyAge / 18.0);
        for (let i = 0; i < this.footprints.length; i++) {
          if (this.footprints[i].active) this.setFootprintCleanupProgress(i, autoP);
        }
      }
      return;
    }

    // Two-leg complementary stride across our terrain -> both lift away -> giant continues onward!
    const step1 = this.activeStep;
    const step2 = this.activeStep2;
    if (!step1) {
      this.state = 'idle';
      this.bootGroup.visible = false;
      this.bootGroup2.visible = false;
      return;
    }

    this.stepElapsed += dt;
    const done1 = this.updateBootMesh(
      this.bootGroup,
      step1,
      this.stepElapsed,
      this.stepStamped,
      () => {
        this.stepStamped = true;
      }
    );

    let done2 = !step2;
    if (step2) {
      if (!this.step2Warned && this.stepElapsed >= GiantFootDirector.STEP2_WARN_DELAY_SEC) {
        this.step2Warned = true;
        this.onTargetChosen?.({ x: step2.x, z: step2.z, onBoard: step2.onBoard });
      }
      if (!this.step2Started && this.stepElapsed >= GiantFootDirector.STEP2_START_DELAY_SEC) {
        this.step2Started = true;
        this.step2Elapsed = 0;
        this.bootGroup2.visible = true;
      }
      if (this.step2Started) {
        this.step2Elapsed += dt;
        done2 = this.updateBootMesh(
          this.bootGroup2,
          step2,
          this.step2Elapsed,
          this.step2Stamped,
          () => {
            this.step2Stamped = true;
          }
        );
      } else {
        done2 = false;
      }
    }

    if (done1 && done2) {
      this.bootGroup.visible = false;
      this.bootGroup2.visible = false;
      this.activeStep = null;
      this.activeStep2 = null;
      this.state = 'departing';
      this.distantStepIndex = 0;
      this.distantStepTimer = 0.72;
      this.dirtyAge = 0;
      const activePrints: GiantFootprintTarget[] = [];
      for (let i = 0; i < this.footprints.length; i++) {
        const fp = this.footprints[i];
        if (fp?.active) {
          activePrints.push({
            id: fp.spec.id,
            x: fp.spec.x,
            z: fp.spec.z,
            surfaceY: fp.spec.surfaceY,
            onBoard: fp.spec.onBoard,
          });
        }
      }
      if (activePrints.length > 0) {
        this.onWalkFinished?.(activePrints);
      }
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
  }
}
