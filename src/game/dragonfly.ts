import * as THREE from 'three';

type DragonflyPhase = 'away' | 'enter' | 'circle' | 'hover' | 'exit';

interface DragonflyPalette {
  name: string;
  thorax: number;
  thoraxEmissive: number;
  abdomenA: number;
  abdomenB: number;
  eye: number;
  wingTint: number;
  pterostigma: string;
  iridescenceTint: number;
}

const PALETTES: ReadonlyArray<DragonflyPalette> = [
  {
    name: 'sapphire',
    thorax: 0x0ea5a4,
    thoraxEmissive: 0x063638,
    abdomenA: 0x1d8cf8,
    abdomenB: 0x0d1f36,
    eye: 0x19d3c5,
    wingTint: 0xdff8ff,
    pterostigma: '#2a1f16',
    iridescenceTint: 0x38bdf8,
  },
  {
    name: 'ruby',
    thorax: 0xd9480f,
    thoraxEmissive: 0x451203,
    abdomenA: 0xff3b30,
    abdomenB: 0x36100e,
    eye: 0xfbbf24,
    wingTint: 0xfff3e0,
    pterostigma: '#4a1b08',
    iridescenceTint: 0xfb923c,
  },
  {
    name: 'emerald',
    thorax: 0x16a34a,
    thoraxEmissive: 0x06381c,
    abdomenA: 0x06b6d4,
    abdomenB: 0x132a24,
    eye: 0x4ade80,
    wingTint: 0xe6fff5,
    pterostigma: '#1f2937',
    iridescenceTint: 0xa78bfa,
  },
];

// Pre-allocated math helpers — zero GC inside the per-frame render loop
const _camPos = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _localPos = new THREE.Vector3();
const _localVel = new THREE.Vector3();
const _worldPos = new THREE.Vector3();
const _worldTarget = new THREE.Vector3();
const _prevLocalPos = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _bankQuat = new THREE.Quaternion();
const _bankAxis = new THREE.Vector3(0, 0, 1);
const _pitchAxis = new THREE.Vector3(1, 0, 0);
const _pitchQuat = new THREE.Quaternion();
const _upVec = new THREE.Vector3(0, 1, 0);

interface DragonflyWingTextures {
  foreMap: THREE.CanvasTexture;
  hindMap: THREE.CanvasTexture;
}

let cachedWingTextures: DragonflyWingTextures | null = null;

function drawWingCanvas(
  width: number,
  height: number,
  isHind: boolean
): { colorCanvas: HTMLCanvasElement; alphaCanvas: HTMLCanvasElement } {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d');

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = width;
  alphaCanvas.height = height;
  const actx = alphaCanvas.getContext('2d');

  if (ctx && actx) {
    ctx.clearRect(0, 0, width, height);
    actx.fillStyle = '#000000';
    actx.fillRect(0, 0, width, height);

    const drawOutline = (target: CanvasRenderingContext2D) => {
      target.beginPath();
      // Wing root at x=0, y=height*0.48; tip at x=width*0.98
      target.moveTo(4, height * 0.42);
      target.bezierCurveTo(
        width * 0.25,
        height * 0.14,
        width * 0.72,
        height * 0.08,
        width * 0.96,
        height * 0.28
      );
      target.bezierCurveTo(
        width * 0.99,
        height * 0.44,
        width * 0.9,
        isHind ? height * 0.86 : height * 0.72,
        width * 0.62,
        isHind ? height * 0.94 : height * 0.82
      );
      target.bezierCurveTo(
        width * 0.34,
        isHind ? height * 0.98 : height * 0.84,
        width * 0.12,
        isHind ? height * 0.76 : height * 0.62,
        4,
        height * 0.56
      );
      target.closePath();
    };

    // Soft pearlescent iridescent wash inside wing membrane
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0.0, 'rgba(255, 244, 210, 0.52)');
    grad.addColorStop(0.35, 'rgba(180, 240, 255, 0.44)');
    grad.addColorStop(0.68, 'rgba(225, 210, 255, 0.36)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.48)');
    drawOutline(ctx);
    ctx.fillStyle = grad;
    ctx.fill();

    // Clip delicate reticulated wing veins inside the silhouette
    ctx.save();
    drawOutline(ctx);
    ctx.clip();

    // Longitudinal veins
    ctx.strokeStyle = 'rgba(54, 42, 32, 0.72)';
    const mainVeins = isHind ? 6 : 5;
    for (let i = 0; i < mainVeins; i++) {
      const f = i / Math.max(1, mainVeins - 1);
      const startY = height * (0.43 + f * 0.12);
      const endY = height * (0.19 + f * (isHind ? 0.64 : 0.52));
      ctx.lineWidth = i === 0 ? 3.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(2, startY);
      ctx.bezierCurveTo(
        width * 0.35,
        startY * 0.55 + endY * 0.45 - 6,
        width * 0.68,
        endY - 4,
        width * 0.96,
        endY
      );
      ctx.stroke();
    }

    // Fine cross-veins creating realistic dragonfly cell mesh
    ctx.strokeStyle = 'rgba(65, 50, 38, 0.42)';
    ctx.lineWidth = 0.95;
    const cols = 18;
    for (let c = 1; c < cols; c++) {
      const x = (c / cols) * width * 0.96;
      const wave = (c % 2 === 0 ? -1 : 1) * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, height * 0.08);
      ctx.quadraticCurveTo(x + wave, height * 0.5, x - wave * 0.8, height * 0.96);
      ctx.stroke();
    }

    // Signature dark amber pterostigma tip spot near leading edge
    ctx.fillStyle = 'rgba(58, 34, 18, 0.88)';
    ctx.fillRect(width * 0.72, height * 0.14, width * 0.12, height * 0.09);
    ctx.restore();

    // Crisp leading edge outline
    drawOutline(ctx);
    ctx.strokeStyle = 'rgba(42, 32, 24, 0.86)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Alpha mask: translucent membrane, solid veins & tip spot
    drawOutline(actx);
    actx.fillStyle = '#525252';
    actx.fill();
    actx.save();
    drawOutline(actx);
    actx.clip();
    actx.strokeStyle = '#d8d8d8';
    for (let i = 0; i < mainVeins; i++) {
      const f = i / Math.max(1, mainVeins - 1);
      const startY = height * (0.43 + f * 0.12);
      const endY = height * (0.19 + f * (isHind ? 0.64 : 0.52));
      actx.lineWidth = i === 0 ? 3.5 : 1.8;
      actx.beginPath();
      actx.moveTo(2, startY);
      actx.bezierCurveTo(
        width * 0.35,
        startY * 0.55 + endY * 0.45 - 6,
        width * 0.68,
        endY - 4,
        width * 0.96,
        endY
      );
      actx.stroke();
    }
    actx.strokeStyle = '#9a9a9a';
    actx.lineWidth = 1.1;
    for (let c = 1; c < cols; c++) {
      const x = (c / cols) * width * 0.96;
      const wave = (c % 2 === 0 ? -1 : 1) * 2.2;
      actx.beginPath();
      actx.moveTo(x, height * 0.08);
      actx.quadraticCurveTo(x + wave, height * 0.5, x - wave * 0.8, height * 0.96);
      actx.stroke();
    }
    actx.fillStyle = '#e8e8e8';
    actx.fillRect(width * 0.72, height * 0.14, width * 0.12, height * 0.09);
    actx.restore();
    drawOutline(actx);
    actx.strokeStyle = '#e6e6e6';
    actx.lineWidth = 2.6;
    actx.stroke();
  }

  return { colorCanvas, alphaCanvas };
}

function getCachedWingTextures(): DragonflyWingTextures {
  if (cachedWingTextures) return cachedWingTextures;
  const fore = drawWingCanvas(256, 72, false);
  const hind = drawWingCanvas(256, 86, true);

  const foreMap = new THREE.CanvasTexture(fore.colorCanvas);
  foreMap.colorSpace = THREE.SRGBColorSpace;
  foreMap.anisotropy = 4;

  const hindMap = new THREE.CanvasTexture(hind.colorCanvas);
  hindMap.colorSpace = THREE.SRGBColorSpace;
  hindMap.anisotropy = 4;

  cachedWingTextures = { foreMap, hindMap };
  return cachedWingTextures;
}

/**
 * Periodic close-up woodland dragonfly director.
 * From time to time a vibrant iridescent dragonfly zips into view, flies in tilted
 * circles close past the player using authentic dart -> hover-freeze -> pivot -> dart
 * kinematics, and darts gracefully back out of the clearing.
 */
export class DragonflyDirector {
  private readonly scene: THREE.Scene;
  private readonly isMobile: boolean;
  private readonly root: THREE.Group;
  private readonly bodyGroup: THREE.Group;
  private readonly abdomenGroup: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly wings: THREE.Object3D[] = [];
  private readonly wingMats: THREE.MeshStandardMaterial[] = [];
  private readonly thoraxMat: THREE.MeshStandardMaterial;
  private readonly abdomenBandAMat: THREE.MeshStandardMaterial;
  private readonly abdomenBandBMat: THREE.MeshStandardMaterial;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private visible = true;
  private phase: DragonflyPhase = 'away';
  private timer = 7.5; // First lively visit arrives soon after opening the clearing
  private phaseElapsed = 0;

  // Circle / dart / hover kinematics in camera-local space
  private orbitAngle = 0;
  private orbitAngularSpeed = 2.0;
  private orbitDir = 1;
  private orbitRadiusX = 1.15;
  private orbitRadiusY = 0.42;
  private orbitCenterY = 0.08;
  private orbitNearZ = -1.62;
  private orbitFarZ = -3.1;
  private totalCircleAngle = 0;
  private targetCircleAngle = Math.PI * 4.4;
  private hoverCount = 0;
  private maxHovers = 3;
  private nextHoverAngle = 1.5;
  private hoverDuration = 0.85;
  private enterSide = -1;
  private currentSpeed = 0;
  private wingPhase = 0;
  private bankSmooth = 0;
  private pitchSmooth = 0;
  private hasPrevPos = false;
  private paletteIndex = 0;
  private activePalette: DragonflyPalette = PALETTES[0];

  constructor(scene: THREE.Scene, isMobile: boolean) {
    this.scene = scene;
    this.isMobile = isMobile;
    this.root = new THREE.Group();
    this.root.name = 'dragonfly_root';
    this.root.visible = false;

    this.bodyGroup = new THREE.Group();
    this.root.add(this.bodyGroup);

    const makeIridescentMat = (
      color: number,
      emissive: number,
      roughness: number,
      metalness: number,
      iridTint: number
    ): THREE.MeshStandardMaterial => {
      const mat = isMobile
        ? new THREE.MeshStandardMaterial({
            color,
            emissive,
            emissiveIntensity: 0.25,
            roughness,
            metalness,
          })
        : new THREE.MeshPhysicalMaterial({
            color,
            emissive,
            emissiveIntensity: 0.28,
            roughness,
            metalness,
            clearcoat: 1.0,
            clearcoatRoughness: 0.14,
            iridescence: 0.92,
            iridescenceIOR: 1.42,
            // Slight shimmer highlight in full PC mode
            sheen: 0.35,
            sheenColor: new THREE.Color(iridTint),
          });
      this.materials.push(mat);
      return mat;
    };

    this.thoraxMat = makeIridescentMat(
      this.activePalette.thorax,
      this.activePalette.thoraxEmissive,
      0.22,
      0.78,
      this.activePalette.iridescenceTint
    );
    this.abdomenBandAMat = makeIridescentMat(
      this.activePalette.abdomenA,
      0x062040,
      0.24,
      0.76,
      this.activePalette.iridescenceTint
    );
    this.abdomenBandBMat = new THREE.MeshStandardMaterial({
      color: this.activePalette.abdomenB,
      roughness: 0.42,
      metalness: 0.52,
    });
    this.materials.push(this.abdomenBandBMat);

    this.eyeMat = makeIridescentMat(
      this.activePalette.eye,
      0x04322e,
      0.1,
      0.35,
      this.activePalette.iridescenceTint
    );

    const legMat = new THREE.MeshStandardMaterial({
      color: 0x1e1815,
      roughness: 0.65,
      metalness: 0.2,
    });
    this.materials.push(legMat);

    // Build model oriented nose toward +Z, dorsal up toward +Y
    // 1. Muscular rounded thorax (primary silhouette)
    const thoraxGeo = new THREE.SphereGeometry(0.115, 16, 12);
    thoraxGeo.scale(0.95, 0.92, 1.45);
    this.geometries.push(thoraxGeo);
    const thoraxMesh = new THREE.Mesh(thoraxGeo, this.thoraxMat);
    thoraxMesh.position.set(0, 0, 0.04);
    this.bodyGroup.add(thoraxMesh);

    // Pronotum collar behind head
    const collarGeo = new THREE.CylinderGeometry(0.072, 0.088, 0.06, 12);
    collarGeo.rotateX(Math.PI / 2);
    this.geometries.push(collarGeo);
    const collarMesh = new THREE.Mesh(collarGeo, this.abdomenBandBMat);
    collarMesh.position.set(0, 0.005, 0.19);
    this.bodyGroup.add(collarMesh);

    // 2. Sculpted head + oversized wrap-around compound eyes
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.012, 0.265);
    this.bodyGroup.add(this.headGroup);

    const headCoreGeo = new THREE.SphereGeometry(0.075, 12, 10);
    this.geometries.push(headCoreGeo);
    const headCore = new THREE.Mesh(headCoreGeo, this.abdomenBandBMat);
    this.headGroup.add(headCore);

    const eyeGeo = new THREE.SphereGeometry(0.072, 14, 12);
    eyeGeo.scale(0.86, 1.0, 1.06);
    this.geometries.push(eyeGeo);
    for (const side of [-1, 1] as const) {
      const eye = new THREE.Mesh(eyeGeo, this.eyeMat);
      eye.position.set(side * 0.048, 0.014, 0.016);
      this.headGroup.add(eye);
    }

    // Tiny antennae
    const antGeo = new THREE.CylinderGeometry(0.004, 0.006, 0.075, 6);
    antGeo.rotateX(Math.PI * 0.32);
    this.geometries.push(antGeo);
    for (const side of [-1, 1] as const) {
      const ant = new THREE.Mesh(antGeo, legMat);
      ant.position.set(side * 0.022, 0.036, 0.075);
      ant.rotation.z = -side * 0.35;
      this.headGroup.add(ant);
    }

    // 3. Long slender segmented abdomen extending backward along -Z
    this.abdomenGroup = new THREE.Group();
    this.abdomenGroup.position.set(0, -0.008, -0.105);
    this.bodyGroup.add(this.abdomenGroup);

    const segLengths = [0.11, 0.115, 0.12, 0.12, 0.115, 0.11, 0.10, 0.09];
    const segRadii = [0.056, 0.046, 0.041, 0.039, 0.037, 0.036, 0.034, 0.026];
    let zCursor = 0;
    for (let i = 0; i < segLengths.length; i++) {
      const len = segLengths[i];
      const rFront = segRadii[i];
      const rBack = segRadii[Math.min(segRadii.length - 1, i + 1)] * 0.94;
      const geo = new THREE.CylinderGeometry(rFront, rBack, len, 10);
      geo.rotateX(Math.PI / 2);
      this.geometries.push(geo);

      const segMesh = new THREE.Mesh(
        geo,
        i % 2 === 0 ? this.abdomenBandAMat : this.abdomenBandBMat
      );
      segMesh.position.set(0, -i * 0.0028, zCursor - len * 0.5);
      this.abdomenGroup.add(segMesh);

      // Subtle bright band ring at the joint for rich jewelled contrast
      if (i < segLengths.length - 1) {
        const ringGeo = new THREE.TorusGeometry(rBack * 1.03, 0.007, 6, 12);
        this.geometries.push(ringGeo);
        const ring = new THREE.Mesh(
          ringGeo,
          i % 2 === 0 ? this.abdomenBandBMat : this.abdomenBandAMat
        );
        ring.position.set(0, -i * 0.0028 - 0.001, zCursor - len);
        this.abdomenGroup.add(ring);
      }

      zCursor -= len * 0.94;
    }

    // Twin delicate tail cerci
    const cercusGeo = new THREE.ConeGeometry(0.009, 0.075, 6);
    cercusGeo.rotateX(-Math.PI / 2);
    this.geometries.push(cercusGeo);
    for (const side of [-1, 1] as const) {
      const cercus = new THREE.Mesh(cercusGeo, this.abdomenBandBMat);
      cercus.position.set(side * 0.016, -0.022, zCursor - 0.028);
      cercus.rotation.y = side * 0.2;
      this.abdomenGroup.add(cercus);
    }

    // 4. Six slender tucked legs underneath thorax
    const legGeo = new THREE.CylinderGeometry(0.005, 0.003, 0.145, 5);
    this.geometries.push(legGeo);
    for (const side of [-1, 1] as const) {
      for (let k = 0; k < 3; k++) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(side * 0.055, -0.095, 0.10 - k * 0.068);
        leg.rotation.z = side * 0.48;
        leg.rotation.x = 0.55 - k * 0.14;
        this.bodyGroup.add(leg);
      }
    }

    // 5. Four translucent veined wings (fore & hind pairs) pivoting from dorsal thorax sockets
    const tex = getCachedWingTextures();
    const foreGeo = new THREE.PlaneGeometry(0.68, 0.185);
    foreGeo.rotateX(-Math.PI / 2);
    foreGeo.translate(0.34, 0, 0); // Pivot sits exactly at wing root
    this.geometries.push(foreGeo);

    const hindGeo = new THREE.PlaneGeometry(0.64, 0.225);
    hindGeo.rotateX(-Math.PI / 2);
    hindGeo.translate(0.32, 0, 0);
    this.geometries.push(hindGeo);

    const wingDefs = [
      { side: 1, z: 0.095, y: 0.068, sweep: 0.08, isHind: false }, // Right fore
      { side: -1, z: 0.095, y: 0.068, sweep: 0.08, isHind: false }, // Left fore
      { side: 1, z: 0.012, y: 0.062, sweep: -0.14, isHind: true }, // Right hind
      { side: -1, z: 0.012, y: 0.062, sweep: -0.14, isHind: true }, // Left hind
    ] as const;

    for (const wd of wingDefs) {
      const mat = new THREE.MeshStandardMaterial({
        color: this.activePalette.wingTint,
        map: wd.isHind ? tex.hindMap : tex.foreMap,
        transparent: true,
        opacity: 0.86,
        alphaTest: 0.06,
        side: THREE.DoubleSide,
        roughness: 0.18,
        metalness: 0.28,
        depthWrite: false,
      });
      this.materials.push(mat);
      this.wingMats.push(mat);

      const pivot = new THREE.Group();
      pivot.position.set(wd.side * 0.048, wd.y, wd.z);
      pivot.rotation.y = wd.side < 0 ? Math.PI - wd.sweep : wd.sweep;

      const mesh = new THREE.Mesh(wd.isHind ? hindGeo : foreGeo, mat);
      // After PlaneGeometry.rotateX(-PI/2), leading edge (canvas top) sits on -Z.
      // Mirror right wing on Z so leading edge faces +Z (nose); left wing's Y=PI rotation already faces +Z.
      if (wd.side > 0) {
        mesh.scale.z = -1;
      }
      pivot.add(mesh);
      this.bodyGroup.add(pivot);
      this.wings.push(pivot);
    }

    // Scale tuned for crisp close-up pass ~1.6m–3.2m from the player's camera
    this.root.scale.setScalar(0.145);
    this.scene.add(this.root);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    if (!visible) {
      this.root.visible = false;
    } else if (this.phase !== 'away') {
      this.root.visible = true;
    }
  }

  private applyPalette(palette: DragonflyPalette): void {
    this.activePalette = palette;
    this.thoraxMat.color.setHex(palette.thorax);
    this.thoraxMat.emissive.setHex(palette.thoraxEmissive);
    this.abdomenBandAMat.color.setHex(palette.abdomenA);
    this.abdomenBandBMat.color.setHex(palette.abdomenB);
    this.eyeMat.color.setHex(palette.eye);
    if (!this.isMobile && this.thoraxMat instanceof THREE.MeshPhysicalMaterial) {
      this.thoraxMat.sheenColor.setHex(palette.iridescenceTint);
      if (this.abdomenBandAMat instanceof THREE.MeshPhysicalMaterial) {
        this.abdomenBandAMat.sheenColor.setHex(palette.iridescenceTint);
      }
      if (this.eyeMat instanceof THREE.MeshPhysicalMaterial) {
        this.eyeMat.sheenColor.setHex(palette.iridescenceTint);
      }
    }
    for (const wm of this.wingMats) {
      wm.color.setHex(palette.wingTint);
    }
  }

  private startVisit(): void {
    this.paletteIndex = (this.paletteIndex + 1 + Math.floor(Math.random() * 2)) % PALETTES.length;
    this.applyPalette(PALETTES[this.paletteIndex]);

    this.enterSide = Math.random() < 0.5 ? -1 : 1;
    this.orbitDir = -this.enterSide; // Curves naturally inward across the player's view
    this.orbitRadiusX = 0.98 + Math.random() * 0.44;
    this.orbitRadiusY = 0.32 + Math.random() * 0.24;
    this.orbitCenterY = -0.02 + Math.random() * 0.22;
    this.orbitNearZ = -1.52 - Math.random() * 0.26;
    this.orbitFarZ = -2.85 - Math.random() * 0.55;
    this.orbitAngle = this.enterSide < 0 ? Math.PI : 0;
    this.totalCircleAngle = 0;
    // 2 to 3 lively circles close past the player
    this.targetCircleAngle = Math.PI * (3.8 + Math.random() * 2.1);
    this.hoverCount = 0;
    this.maxHovers = 2 + Math.floor(Math.random() * 3);
    this.nextHoverAngle = 1.15 + Math.random() * 1.1;
    this.orbitAngularSpeed = 2.0 + Math.random() * 0.6;
    this.phase = 'enter';
    this.phaseElapsed = 0;
    this.hasPrevPos = false;
    this.root.visible = this.visible;
  }

  private computeOrbitLocalPos(angle: number, t: number, out: THREE.Vector3): void {
    const zMid = (this.orbitNearZ + this.orbitFarZ) * 0.5;
    const zHalf = (this.orbitFarZ - this.orbitNearZ) * 0.5;
    // Subtle organic figure-eight vertical & lateral shimmer as it loops close past the viewer
    const x =
      Math.cos(angle) * this.orbitRadiusX + Math.sin(angle * 2 + t * 0.6) * 0.14;
    const y =
      this.orbitCenterY +
      Math.sin(angle * 1.0 + 0.35) * this.orbitRadiusY +
      Math.sin(t * 3.1) * 0.04;
    const z = zMid - Math.sin(angle) * zHalf;
    out.set(x, y, z);
  }

  public update(elapsedTime: number, dt: number, camera: THREE.Camera): void {
    if (!this.visible) {
      this.root.visible = false;
      return;
    }

    const clampedDt = Math.min(dt, 0.05);
    this.phaseElapsed += clampedDt;

    if (this.phase === 'away') {
      this.timer -= clampedDt;
      if (this.timer <= 0) {
        this.startVisit();
      } else {
        return;
      }
    }

    camera.getWorldPosition(_camPos);
    camera.getWorldQuaternion(_camQuat);

    let desiredBank = 0;
    let desiredPitch = 0;

    if (this.phase === 'enter') {
      const dur = 0.92;
      const u = Math.min(1, this.phaseElapsed / dur);
      // Fast arrival swoop that brakes sharply into hovering circle entry (signature dragonfly!)
      const ease = 1 - Math.pow(1 - u, 3);
      this.computeOrbitLocalPos(this.orbitAngle, elapsedTime, _localTargetHelper);
      const startX = this.enterSide * 3.15;
      const startY = 0.92;
      const startZ = -2.25;
      _localPos.set(
        THREE.MathUtils.lerp(startX, _localTargetHelper.x, ease),
        THREE.MathUtils.lerp(startY, _localTargetHelper.y, ease) + Math.sin(u * Math.PI) * 0.12,
        THREE.MathUtils.lerp(startZ, _localTargetHelper.z, ease)
      );
      if (u >= 1) {
        this.phase = 'circle';
        this.phaseElapsed = 0;
      }
      desiredPitch = -0.18 * (1 - u);
    } else if (this.phase === 'circle') {
      // Alternating snappy dart bursts along the circular path
      const burstPulse = 1 + 0.34 * Math.sin(this.phaseElapsed * 4.6);
      const dAngle = this.orbitAngularSpeed * burstPulse * clampedDt;
      this.orbitAngle += this.orbitDir * dAngle;
      this.totalCircleAngle += dAngle;

      this.computeOrbitLocalPos(this.orbitAngle, elapsedTime, _localPos);
      desiredBank = this.orbitDir * 0.42;
      desiredPitch = 0.14;

      if (this.totalCircleAngle >= this.targetCircleAngle) {
        this.phase = 'exit';
        this.phaseElapsed = 0;
        _exitStartPos.copy(_localPos);
      } else if (
        this.hoverCount < this.maxHovers &&
        this.totalCircleAngle >= this.nextHoverAngle
      ) {
        this.phase = 'hover';
        this.phaseElapsed = 0;
        this.hoverDuration = 0.48 + Math.random() * 0.78;
        this.hoverCount++;
        this.nextHoverAngle = this.totalCircleAngle + 1.45 + Math.random() * 1.45;
      }
    } else if (this.phase === 'hover') {
      // Authentic mid-air dragonfly freeze-hover with razor-crisp micro-bob and slight side-jink
      this.computeOrbitLocalPos(this.orbitAngle, elapsedTime, _localPos);
      _localPos.y += Math.sin(this.phaseElapsed * 11.5) * 0.022;
      _localPos.x += Math.sin(this.phaseElapsed * 7.2) * 0.014;
      desiredPitch = -0.22; // Slight attentive nose-up hover trim
      desiredBank = Math.sin(this.phaseElapsed * 3.8) * 0.09;

      if (this.phaseElapsed >= this.hoverDuration) {
        this.phase = 'circle';
        this.phaseElapsed = 0;
        // Occasional crisp reversal of darting direction for lively realism
        if (Math.random() < 0.28) {
          this.orbitDir = -this.orbitDir;
        }
        this.orbitAngularSpeed = 2.05 + Math.random() * 0.8;
      }
    } else if (this.phase === 'exit') {
      const dur = 0.88;
      const u = Math.min(1, this.phaseElapsed / dur);
      const ease = u * u * u; // Explosive dart away!
      const exitX = -this.enterSide * 3.35;
      const exitY = 1.15;
      const exitZ = -1.95;
      _localPos.set(
        THREE.MathUtils.lerp(_exitStartPos.x, exitX, ease),
        THREE.MathUtils.lerp(_exitStartPos.y, exitY, ease) + Math.sin(u * Math.PI) * 0.16,
        THREE.MathUtils.lerp(_exitStartPos.z, exitZ, ease)
      );
      desiredBank = this.orbitDir * 0.28;
      desiredPitch = -0.28;
      if (u >= 1) {
        this.phase = 'away';
        this.root.visible = false;
        this.hasPrevPos = false;
        // Irregular calm woodland pause before the next dragonfly visit
        this.timer = 19 + Math.random() * 24;
        return;
      }
    }

    // Transform local flight path into world space relative to the player's camera
    _worldPos.copy(_localPos).applyQuaternion(_camQuat).add(_camPos);
    this.root.position.copy(_worldPos);

    if (this.hasPrevPos && clampedDt > 0.0001) {
      _localVel.subVectors(_localPos, _prevLocalPos).divideScalar(clampedDt);
      const speed = _localVel.length();
      this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, speed, 12, clampedDt);

      if (speed > 0.22) {
        // Point +Z nose forward along instantaneous flight trajectory in world space
        _moveDir.copy(_localVel).applyQuaternion(_camQuat).normalize();
        _worldTarget.copy(_worldPos).add(_moveDir);
        _lookMat.lookAt(_worldTarget, _worldPos, _upVec);
        _targetQuat.setFromRotationMatrix(_lookMat);
        this.root.quaternion.slerp(_targetQuat, 1 - Math.exp(-14 * clampedDt));
      } else {
        // During crisp mid-air hover, turn slightly to peek curiously toward the player / sideways
        const peekAngle =
          Math.sin(this.phaseElapsed * 2.4 + this.hoverCount * 1.9) * 0.42;
        _moveDir
          .set(Math.sin(peekAngle) * 0.9, -0.05, Math.cos(peekAngle) * 0.4)
          .applyQuaternion(_camQuat)
          .normalize();
        _worldTarget.copy(_worldPos).add(_moveDir);
        _lookMat.lookAt(_worldTarget, _worldPos, _upVec);
        _targetQuat.setFromRotationMatrix(_lookMat);
        this.root.quaternion.slerp(_targetQuat, 1 - Math.exp(-7 * clampedDt));
      }
    } else {
      // Initial pose facing inward across the viewport
      _moveDir.set(-this.enterSide, 0, 0).applyQuaternion(_camQuat).normalize();
      _worldTarget.copy(_worldPos).add(_moveDir);
      _lookMat.lookAt(_worldTarget, _worldPos, _upVec);
      this.root.quaternion.setFromRotationMatrix(_lookMat);
      this.hasPrevPos = true;
    }

    _prevLocalPos.copy(_localPos);

    // Smooth banking roll & dart pitch applied cleanly on child bodyGroup
    this.bankSmooth = THREE.MathUtils.damp(this.bankSmooth, desiredBank, 9, clampedDt);
    this.pitchSmooth = THREE.MathUtils.damp(this.pitchSmooth, desiredPitch, 10, clampedDt);
    _bankQuat.setFromAxisAngle(_bankAxis, this.bankSmooth);
    _pitchQuat.setFromAxisAngle(_pitchAxis, this.pitchSmooth);
    this.bodyGroup.quaternion.copy(_bankQuat).multiply(_pitchQuat);

    // Subtle organic abdomen counterbalance wag
    this.abdomenGroup.rotation.x =
      this.phase === 'hover'
        ? -0.14 + Math.sin(elapsedTime * 6.5) * 0.04
        : 0.04 + Math.sin(elapsedTime * 9.0) * 0.03;

    // Signature rapid out-of-phase 4-wing dragonfly flutter (forewings lead hindwings)
    const freq = this.phase === 'hover' ? 58 : 72;
    this.wingPhase += clampedDt * freq;
    const foreAmp = this.phase === 'hover' ? 0.52 : 0.44;
    const hindAmp = this.phase === 'hover' ? 0.50 : 0.42;

    const fBeat = Math.sin(this.wingPhase) * foreAmp;
    const hBeat = Math.sin(this.wingPhase + Math.PI * 0.62) * hindAmp;

    // Right fore, Left fore, Right hind, Left hind
    this.wings[0].rotation.z = fBeat + 0.08;
    this.wings[1].rotation.z = -fBeat - 0.08;
    this.wings[2].rotation.z = hBeat + 0.06;
    this.wings[3].rotation.z = -hBeat - 0.06;

    // Subtle forward-aft wing feathering during hovering
    const twist = this.phase === 'hover' ? Math.cos(this.wingPhase) * 0.16 : 0.06;
    this.wings[0].rotation.x = twist;
    this.wings[1].rotation.x = twist;
    this.wings[2].rotation.x = -twist * 0.85;
    this.wings[3].rotation.x = -twist * 0.85;
  }

  public dispose(): void {
    this.scene.remove(this.root);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}

const _localTargetHelper = new THREE.Vector3();
const _exitStartPos = new THREE.Vector3();
