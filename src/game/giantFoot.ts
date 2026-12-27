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

    // 1. Heel outline horseshoe pad (bottom of canvas = back of heel)
    const heelY = 398;
    ctx.beginPath();
    ctx.ellipse(128, heelY, 64 + pad, 70 + pad, 0, 0, Math.PI * 2);
    ctx.fill();

    // Carve clean lug grooves into heel (or draw individual lugs for crisp Vibram look!)
    ctx.restore();
  };

  const drawIndividualLugs = (ctx: CanvasRenderingContext2D, fill: string, pad = 0) => {
    ctx.save();
    ctx.fillStyle = fill;

    // Heel block lugs (perimeter blocks + cross core)
    const heelPerimeter: Array<[number, number, number, number, number]> = [
      [128, 456, 36, 18, 0],
      [90, 444, 24, 18, 0.45],
      [166, 444, 24, 18, -0.45],
      [74, 412, 22, 20, 0.12],
      [182, 412, 22, 20, -0.12],
      [76, 376, 22, 20, -0.1],
      [180, 376, 22, 20, 0.1],
      [98, 352, 24, 16, -0.25],
      [158, 352, 24, 16, 0.25],
      // Center star cross lugs
      [128, 408, 34, 14, 0],
      [128, 408, 14, 34, 0],
    ];
    for (const [cx, cy, bw, bh, rot] of heelPerimeter) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      drawRoundedRect(ctx, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 2, 4);
      ctx.restore();
    }

    // Arch waist (narrow recessed bridge with tiny stabilizer bar)
    drawRoundedRect(ctx, 114 - pad, 304 - pad, 28 + pad * 2, 16 + pad * 2, 4);
    drawRoundedRect(ctx, 168 - pad, 290 - pad, 16 + pad * 2, 34 + pad * 2, 4);

    // Forefoot perimeter Vibram lugs (broad hiking boot silhouette!)
    const soleRim: Array<[number, number, number, number, number]> = [
      [128, 48, 44, 20, 0], // toe tip bumper
      [82, 62, 32, 20, -0.42],
      [174, 62, 32, 20, 0.42],
      [54, 102, 24, 28, -0.28],
      [202, 104, 24, 28, 0.28],
      [44, 148, 22, 30, -0.06],
      [212, 150, 22, 30, 0.06],
      [46, 198, 22, 30, 0.08],
      [208, 198, 22, 30, -0.08],
      [60, 244, 22, 26, 0.26],
      [194, 246, 22, 26, -0.26],
      [86, 272, 26, 18, 0.16],
      [170, 272, 26, 18, -0.16],
    ];
    for (const [cx, cy, bw, bh, rot] of soleRim) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      drawRoundedRect(ctx, -bw / 2 - pad, -bh / 2 - pad, bw + pad * 2, bh + pad * 2, 4);
      ctx.restore();
    }

    // Center forefoot chevron/cross grip lugs
    const centerLugs: Array<[number, number, number, number, number]> = [
      [104, 114, 30, 14, -0.35],
      [152, 114, 30, 14, 0.35],
      [102, 156, 32, 14, 0.35],
      [154, 156, 32, 14, -0.35],
      [128, 192, 40, 14, 0],
      [128, 192, 14, 36, 0],
      [102, 230, 28, 14, -0.3],
      [154, 230, 28, 14, 0.3],
      [128, 90, 22, 14, 0],
      [128, 256, 26, 14, 0],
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

  // Soft outer wet mud smudge around sole perimeter
  drawLugTread(aCtx, 'rgba(66, 46, 26, 0.34)', 14, 10);
  aCtx.save();
  aCtx.filter = 'blur(12px)';
  aCtx.fillStyle = 'rgba(68, 48, 28, 0.42)';
  aCtx.beginPath();
  aCtx.ellipse(128, 165, 92, 130, 0, 0, Math.PI * 2);
  aCtx.fill();
  aCtx.restore();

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
  private readonly footprints: FootprintRecord[] = [];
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

    // 1. Thick extruded Vibram rubber sole silhouette (anatomically asymmetric: curved inner arch on +X, fuller outer edge on -X)
    const soleShape = new THREE.Shape();
    soleShape.moveTo(0, -1.55);
    soleShape.bezierCurveTo(0.84, -1.55, 0.96, -0.82, 0.72, -0.25); // heel inner
    soleShape.bezierCurveTo(0.56, 0.05, 0.58, 0.30, 0.82, 0.62); // inner medial arch curve
    soleShape.bezierCurveTo(1.18, 1.15, 1.20, 1.98, 0.70, 2.48); // inner forefoot
    soleShape.bezierCurveTo(0.28, 2.88, -0.34, 2.84, -0.82, 2.42); // toe tip (subtle big-toe taper)
    soleShape.bezierCurveTo(-1.30, 1.94, -1.28, 1.12, -0.96, 0.58); // fuller outer lateral forefoot
    soleShape.bezierCurveTo(-0.82, 0.26, -0.80, 0.02, -0.88, -0.28); // outer waist
    soleShape.bezierCurveTo(-1.04, -0.84, -0.90, -1.55, 0, -1.55); // heel outer

    const soleGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.05,
        bevelSegments: 2,
      })
    );
    soleGeo.rotateX(Math.PI / 2);
    const soleMesh = new THREE.Mesh(soleGeo, rubberMat);
    soleMesh.position.y = 0.44;
    bootRoot.add(soleMesh);

    // 2. Chunky lugged heel block & forefoot tread cleats touching y=0
    const lugGeo = this.trackGeo(new THREE.BoxGeometry(0.34, 0.16, 0.22));
    const heelLugs: Array<[number, number]> = [
      [-0.56, -1.16], [0, -1.32], [0.56, -1.16],
      [-0.64, -0.76], [0, -0.84], [0.64, -0.76],
      [-0.44, -0.36], [0.44, -0.36],
    ];
    for (const [lx, lz] of heelLugs) {
      const lug = new THREE.Mesh(lugGeo, rubberMat);
      lug.position.set(lx, 0.08, lz);
      bootRoot.add(lug);
    }
    const foreLugs: Array<[number, number]> = [
      [-0.78, 0.85], [0, 0.88], [0.78, 0.85],
      [-0.92, 1.38], [0, 1.4], [0.92, 1.38],
      [-0.86, 1.92], [0, 1.96], [0.86, 1.92],
      [-0.48, 2.38], [0.48, 2.38],
      [0, 2.6],
    ];
    for (const [lx, lz] of foreLugs) {
      const lug = new THREE.Mesh(lugGeo, rubberMat);
      lug.position.set(lx, 0.08, lz);
      bootRoot.add(lug);
    }

    // 3. Stitched tan Goodyear-welt midsole layer
    const weltGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.11,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.035,
        bevelSegments: 2,
      })
    );
    weltGeo.rotateX(Math.PI / 2);
    const weltMesh = new THREE.Mesh(weltGeo, weltMat);
    weltMesh.position.y = 0.56;
    bootRoot.add(weltMesh);

    // 4. Sculpted leather vamp (main body of the boot)
    const vamp = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(1.06, 22, 16)),
      leatherMat
    );
    vamp.scale.set(1.02, 0.86, 1.65);
    vamp.position.set(0, 0.86, 0.72);
    vamp.rotation.x = 0.14;
    bootRoot.add(vamp);

    // 5. Reinforced oil-rubbed darker toe cap bumper
    const toeCap = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.96, 20, 14)),
      toeCapMat
    );
    toeCap.scale.set(1.06, 0.68, 1.05);
    toeCap.position.set(0, 0.76, 1.68);
    bootRoot.add(toeCap);

    // 6. Sturdy leather heel counter
    const heelCounter = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.84, 0.94, 1.24, 20)),
      toeCapMat
    );
    heelCounter.scale.set(0.96, 1, 1.05);
    heelCounter.position.set(0, 1.12, -0.58);
    bootRoot.add(heelCounter);

    // 7. Tall laced ankle shaft & gusseted tongue
    const shaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.94, 0.96, 1.56, 22)),
      leatherMat
    );
    shaft.scale.set(0.96, 1, 1.12);
    shaft.position.set(0, 1.88, -0.45);
    bootRoot.add(shaft);

    const tongue = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.82, 1.38, 0.24)),
      collarMat
    );
    tongue.position.set(0, 1.78, 0.56);
    tongue.rotation.x = -0.34;
    bootRoot.add(tongue);

    // 8. Padded dark brown leather ankle collar + cozy cream wool sock cuff
    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.92, 0.19, 12, 24)),
      collarMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(0.98, 1.14, 1);
    collar.position.set(0, 2.66, -0.44);
    bootRoot.add(collar);

    const sockCuff = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.84, 0.82, 0.72, 20)),
      sockMat
    );
    sockCuff.scale.set(0.96, 1, 1.1);
    sockCuff.position.set(0, 2.98, -0.44);
    bootRoot.add(sockCuff);

    // 9. Rear leather heel pull-tab loop
    const pullTab = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.22, 0.055, 8, 14, Math.PI)),
      toeCapMat
    );
    pullTab.rotation.y = Math.PI / 2;
    pullTab.position.set(0, 2.74, -1.46);
    bootRoot.add(pullTab);

    // 10. Four pairs of brushed-brass speed-hook eyelets & criss-crossed red hiking laces
    const eyeletGeo = this.trackGeo(new THREE.TorusGeometry(0.085, 0.028, 8, 12));
    const laceSegGeo = this.trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.96, 8));
    laceSegGeo.rotateZ(Math.PI / 2);

    const rows: Array<[number, number, number]> = [
      [1.22, 1.24, 0.44],
      [1.56, 1.0, 0.46],
      [1.92, 0.76, 0.48],
      [2.28, 0.56, 0.5],
    ];
    for (let r = 0; r < rows.length; r++) {
      const [ly, lz, halfW] = rows[r];
      const eL = new THREE.Mesh(eyeletGeo, brassMat);
      eL.position.set(-halfW, ly, lz);
      eL.rotation.y = 0.5;
      bootRoot.add(eL);

      const eR = new THREE.Mesh(eyeletGeo, brassMat);
      eR.position.set(halfW, ly, lz);
      eR.rotation.y = -0.5;
      bootRoot.add(eR);

      // Horizontal bar lace
      const lace = new THREE.Mesh(laceSegGeo, laceMat);
      lace.position.set(0, ly, lz + 0.04);
      bootRoot.add(lace);

      // Diagonal criss-cross to next row up
      if (r < rows.length - 1) {
        const [ny, nz] = rows[r + 1];
        const diagA = new THREE.Mesh(laceSegGeo, laceMat);
        diagA.position.set(0, (ly + ny) * 0.5, (lz + nz) * 0.5 + 0.06);
        diagA.rotation.z = 0.36;
        diagA.rotation.x = -0.22;
        bootRoot.add(diagA);

        const diagB = new THREE.Mesh(laceSegGeo, laceMat);
        diagB.position.set(0, (ly + ny) * 0.5, (lz + nz) * 0.5 + 0.06);
        diagB.rotation.z = -0.36;
        diagB.rotation.x = -0.22;
        bootRoot.add(diagB);
      }
    }

    // Tied crimson lace bow loops at top front
    const bowGeo = this.trackGeo(new THREE.TorusGeometry(0.18, 0.045, 8, 14));
    const bowL = new THREE.Mesh(bowGeo, laceMat);
    bowL.position.set(-0.22, 2.48, 0.62);
    bowL.rotation.set(0.3, 0.4, 0.5);
    bootRoot.add(bowL);
    const bowR = new THREE.Mesh(bowGeo, laceMat);
    bowR.position.set(0.22, 2.48, 0.62);
    bowR.rotation.set(0.3, -0.4, -0.5);
    bootRoot.add(bowR);

    // 11. Tall giant mossy-green hiking trouser leg extending upward off-camera
    const cuffHem = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.18, 0.18, 12, 24)),
      cuffTrimMat
    );
    cuffHem.rotation.x = Math.PI / 2;
    cuffHem.position.set(0, 3.45, -0.46);
    bootRoot.add(cuffHem);

    const leg = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.48, 1.2, 7.6, 22)),
      trouserMat
    );
    leg.position.set(0, 7.25, -0.48);
    bootRoot.add(leg);

    if (this.enableShadows) {
      bootRoot.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
    }

    // Scale gently up so the hiking boot feels truly colossal over the board!
    bootRoot.scale.setScalar(1.12);
    this.bootGroup.add(bootRoot);

    // Clone lightweight second boot instance sharing all geometries & materials for the complementary leg
    const bootRoot2 = bootRoot.clone(true);
    this.bootGroup2.add(bootRoot2);
  }

  private buildFootprintPool(): void {
    const { map, bumpMap } = getBootPrintTextures();
    // Huge muddy Vibram lug-sole print spanning the center of the board!
    const planeGeo = this.trackGeo(new THREE.PlaneGeometry(2.85, 5.55));
    planeGeo.rotateX(-Math.PI / 2);
    // Align canvas top (toe) with boot +Z forward and bottom (heel) with boot -Z
    planeGeo.rotateY(Math.PI);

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
   * Computes a second giant shoe impact strictly aligned with the first boot's heading,
   * placed a full giant stride away along the exact walking line inside the viewport.
   */
  private pickComplementaryTarget(step1: GiantStepSpec): GiantStepSpec {
    const yaw = step1.yaw;
    // Boot toe points toward local +Z; rotated by rotation.y = yaw:
    // Forward (toe) unit vector is (sin(yaw), cos(yaw)), right unit vector is (cos(yaw), -sin(yaw)).
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    // Subtle natural hip-width lateral offset for opposite foot (left vs right)
    // Keeping it tight makes the two prints read unmistakably as aligned along one line.
    const hipSign = step1.isLeft ? 1 : -1;
    const hipOffset = 0.72;
    const baseX = step1.x + rightX * hipSign * hipOffset;
    const baseZ = step1.z + rightZ * hipSign * hipOffset;

    const minX = -4.9;
    const maxX = 4.9;
    const minZ = -4.75;
    const maxZ = 2.05;

    // Measure the maximum straight-line stride distance available inside the viewport
    // for BOTH forward (+1) and backward (-1) along the exact aligned walking line.
    const maxDistInDir = (dir: 1 | -1): number => {
      const dx = dir * fwdX;
      const dz = dir * fwdZ;
      let tMax = 10;
      if (dx > 0.0001) tMax = Math.min(tMax, (maxX - baseX) / dx);
      else if (dx < -0.0001) tMax = Math.min(tMax, (minX - baseX) / dx);
      if (dz > 0.0001) tMax = Math.min(tMax, (maxZ - baseZ) / dz);
      else if (dz < -0.0001) tMax = Math.min(tMax, (minZ - baseZ) / dz);
      return Math.max(0, tMax);
    };

    const maxFwd = maxDistInDir(1);
    const maxBack = maxDistInDir(-1);
    // Prefer stepping backward (deeper into the clearing away from the camera) when it fits a giant stride,
    // otherwise step straight forward along the exact same line so nothing clips outside the viewport.
    const dir: 1 | -1 = maxBack >= 4.6 ? -1 : maxFwd >= maxBack ? 1 : -1;
    const maxAvail = dir === 1 ? maxFwd : maxBack;

    // Giant stride distance (target ~5.2 to 6.4 units along the exact heading, capped cleanly to stay inside bounds)
    const desiredStride = 5.2 + Math.random() * 1.2;
    const stride = Math.min(desiredStride, Math.max(4.0, maxAvail - 0.1));

    const x2 = baseX + dir * stride * fwdX;
    const z2 = baseZ + dir * stride * fwdZ;

    const onBoard = Math.abs(x2) <= 3.7 && Math.abs(z2) <= 3.7;
    const surfaceY = onBoard ? this.boardSurfaceY : -0.068;
    return {
      id: 1,
      x: x2,
      z: z2,
      surfaceY,
      onBoard,
      isLeft: !step1.isLeft,
      yaw, // Strictly aligned with the first shoe impact heading
    };
  }

  private beginCenterStomp(): void {
    const spec = this.pendingStep ?? this.pickStompTarget();
    const spec2 = this.pendingStep2 ?? this.pickComplementaryTarget(spec);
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
    fp.mesh.scale.set(step.isLeft ? -1 : 1, 1, 1);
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

    group.scale.set(step.isLeft ? -1 : 1, 1, 1);

    if (elapsed < tDesc) {
      const u = elapsed / tDesc;
      const ease = u * u * u;
      group.visible = true;
      group.position.set(step.x, step.surfaceY + (1 - ease) * 10.5, step.z);
      group.rotation.set(0.24 * (1 - ease), step.yaw, 0);
      return false;
    }
    if (elapsed < tHold) {
      group.visible = true;
      group.position.set(step.x, step.surfaceY, step.z);
      group.rotation.set(0, step.yaw, 0);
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
      group.visible = true;
      group.position.set(step.x, step.surfaceY + ease * 11.5, step.z);
      group.rotation.set(-0.26 * ease, step.yaw, 0);
      return false;
    }
    if (!alreadyStamped) {
      markStamped();
      this.stampStep(step);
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
            this.pendingStep = this.pickStompTarget();
            this.pendingStep2 = this.pickComplementaryTarget(this.pendingStep);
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
