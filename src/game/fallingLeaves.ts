import * as THREE from 'three';
import { BOARD_OUTER_HALF_SIZE, BOARD_SURFACE_Y, GROUND_Y } from './constants.ts';
import { sampleWindGust } from './forestAmbienceEvents.ts';

export interface BoardLeafTarget {
  id: number;
  x: number;
  z: number;
  surfaceY: number;
}

type LeafState = 'hidden' | 'falling' | 'resting' | 'carried' | 'tossed' | 'fading';

interface LeafRecord {
  id: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  state: LeafState;
  onBoard: boolean;
  claimed: boolean;
  age: number;
  fallSpeed: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  driftVx: number;
  driftVz: number;
  targetX: number;
  targetZ: number;
  startX: number;
  startY: number;
  startZ: number;
  landY: number;
  tumblePhase: number;
  tumbleFreq: number;
  baseScale: number;
  baseYaw: number;
  tossVx: number;
  tossVy: number;
  tossVz: number;
  fadeStart: number;
  restLimit: number;
}

const LEAF_PALETTE: readonly number[] = [
  0xd49a3a, // warm sunlit gold
  0xc8642c, // autumn copper
  0xa93e2b, // russet maple crimson
  0x7c8f42, // woodland olive green
  0x5f7d3a, // fresh forest leaf green
];

export interface LeafTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
}

let cachedLeafTextures: LeafTextureSet | null = null;

/**
 * Generates and caches a single shared botanical veined leaf texture set
 * (albedo modulation map, raised vein bumpMap, and gently serrated alphaMap).
 * Multiplied by each leaf's color so all 5 woodland hues show crisp veins.
 */
export function getCachedLeafTextures(): LeafTextureSet {
  if (cachedLeafTextures) return cachedLeafTextures;

  const w = 256;
  const h = 128;
  const cy = h * 0.5;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = w;
  alphaCanvas.height = h;
  const aCtx = alphaCanvas.getContext('2d');

  if (ctx && bCtx && aCtx) {
    // 1. Crisp botanical silhouette with gentle serrations & slender petiole stem
    aCtx.fillStyle = '#000000';
    aCtx.fillRect(0, 0, w, h);

    const drawLeafOutline = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      const stemEnd = 22;
      c.moveTo(4, cy);
      c.lineTo(stemEnd, cy);
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = stemEnd + u * (w - stemEnd - 6);
        const envelope = Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.92);
        const serration = 1 + Math.sin(u * Math.PI * 16) * 0.045 * Math.sin(u * Math.PI);
        const halfW = envelope * serration * (h * 0.44);
        c.lineTo(x, cy - halfW);
      }
      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const x = stemEnd + u * (w - stemEnd - 6);
        const envelope = Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.92);
        const serration = 1 + Math.sin(u * Math.PI * 16 + 0.5) * 0.045 * Math.sin(u * Math.PI);
        const halfW = envelope * serration * (h * 0.44);
        c.lineTo(x, cy + halfW);
      }
      c.closePath();
    };

    aCtx.fillStyle = '#ffffff';
    drawLeafOutline(aCtx);
    aCtx.fill();
    // Slender stem stroke
    aCtx.strokeStyle = '#ffffff';
    aCtx.lineWidth = 4.5;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(4, cy);
    aCtx.lineTo(30, cy);
    aCtx.stroke();

    // 2. Neutral-bright diffuse modulation base (darkened slightly near rim & tip)
    const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
    baseGrad.addColorStop(0.0, '#c2b39c');
    baseGrad.addColorStop(0.18, '#f0eadf');
    baseGrad.addColorStop(0.75, '#e8dfd0');
    baseGrad.addColorStop(1.0, '#bca98f');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle darker edge shading across width for organic depth
    const edgeGrad = ctx.createLinearGradient(0, 0, 0, h);
    edgeGrad.addColorStop(0.0, 'rgba(65,42,22,0.28)');
    edgeGrad.addColorStop(0.28, 'rgba(255,255,255,0.0)');
    edgeGrad.addColorStop(0.5, 'rgba(255,248,225,0.12)');
    edgeGrad.addColorStop(0.72, 'rgba(255,255,255,0.0)');
    edgeGrad.addColorStop(1.0, 'rgba(65,42,22,0.28)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft natural leaf freckles / speckles
    let seed = 13371;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 65; i++) {
      const fx = 28 + rand() * (w - 42);
      const fy = 12 + rand() * (h - 24);
      const fr = 1 + rand() * 3.2;
      ctx.fillStyle = rand() < 0.65 ? 'rgba(92,58,28,0.14)' : 'rgba(255,246,214,0.18)';
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bump base
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, w, h);

    // 3. Central raised midrib tapering cleanly from stem to tip
    const midGrad = ctx.createLinearGradient(0, cy, w, cy);
    midGrad.addColorStop(0.0, '#6e5236');
    midGrad.addColorStop(0.2, '#a38968');
    midGrad.addColorStop(1.0, '#c8b496');

    ctx.strokeStyle = midGrad;
    ctx.lineCap = 'round';
    bCtx.strokeStyle = '#ececec';
    bCtx.lineCap = 'round';
    for (let seg = 0; seg < 14; seg++) {
      const u0 = seg / 14;
      const u1 = (seg + 1) / 14;
      const x0 = 6 + u0 * (w - 14);
      const x1 = 6 + u1 * (w - 14);
      const lw = 5.2 * (1 - u0 * 0.78);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, cy);
      ctx.lineTo(x1, cy);
      ctx.stroke();

      bCtx.lineWidth = lw * 1.15;
      bCtx.beginPath();
      bCtx.moveTo(x0, cy);
      bCtx.lineTo(x1, cy);
      bCtx.stroke();
    }

    // 4. Gracefully curving pinnate lateral veins & delicate secondary veinlets
    const veinCount = 7;
    for (let i = 0; i < veinCount; i++) {
      const u = 0.14 + (i / (veinCount - 1)) * 0.72;
      const sx = 24 + u * (w - 38);
      const envelope = Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.92);
      const maxReach = Math.max(10, envelope * (h * 0.42));

      for (const side of [-1, 1]) {
        const ex = sx + 22 + (1 - u) * 18;
        const ey = cy + side * maxReach * 0.92;
        const cpx = sx + 14;
        const cpy = cy + side * maxReach * 0.36;

        // Subtle dark crease beside each vein for high visual readability
        ctx.strokeStyle = 'rgba(72,48,26,0.34)';
        ctx.lineWidth = 2.6 * (1 - u * 0.45);
        ctx.beginPath();
        ctx.moveTo(sx, cy);
        ctx.quadraticCurveTo(cpx, cpy + side * 1.2, ex, ey);
        ctx.stroke();

        // Pale highlighted vein ridge
        ctx.strokeStyle = 'rgba(248,236,210,0.62)';
        ctx.lineWidth = 1.45 * (1 - u * 0.45);
        ctx.beginPath();
        ctx.moveTo(sx, cy);
        ctx.quadraticCurveTo(cpx, cpy, ex, ey);
        ctx.stroke();

        // Matching raised ridge in bumpMap
        bCtx.strokeStyle = '#d8d8d8';
        bCtx.lineWidth = 2.1 * (1 - u * 0.42);
        bCtx.beginPath();
        bCtx.moveTo(sx, cy);
        bCtx.quadraticCurveTo(cpx, cpy, ex, ey);
        bCtx.stroke();

        // Tiny secondary fork veinlets branching toward the leaf margin
        const fx = (sx + cpx + ex) / 3 + 4;
        const fy = (cy + cpy + ey) / 3;
        ctx.strokeStyle = 'rgba(84,56,32,0.24)';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 10, fy + side * 8);
        ctx.stroke();

        bCtx.strokeStyle = '#b4b4b4';
        bCtx.lineWidth = 1.0;
        bCtx.beginPath();
        bCtx.moveTo(fx, fy);
        bCtx.lineTo(fx + 10, fy + side * 8);
        bCtx.stroke();
      }
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.needsUpdate = true;

  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  alphaMap.needsUpdate = true;

  cachedLeafTextures = { map, bumpMap, alphaMap };
  return cachedLeafTextures;
}

/** Builds one gently curved, tapered double-sided leaf mesh geometry (shared by all leaves). */
function createCurvedLeafGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.46, 0.25, 6, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.23 .. +0.23 (stem to tip)
    const y = pos.getY(i); // -0.125 .. +0.125 (width)
    const u = (x + 0.23) / 0.46; // 0 at stem, 1 at tip
    const vNorm = y / 0.125;
    // Gentle midrib V-fold & graceful longitudinal arch so veining catches light
    const z = Math.sin(u * Math.PI) * 0.036 + Math.abs(vNorm) * 0.018;
    pos.setXYZ(i, x, z, y);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pure imperative Three.js director for swirling forest leaves that detach from
 * surrounding trees, tumble in wind currents, and gently land across the clearing
 * and gameboard. When a leaf lands on the gameboard, it emits a callback so an
 * idle dwarf hops over, scoops it up, and carries/tosses it off the board.
 */
export class FallingLeavesDirector {
  private readonly group = new THREE.Group();
  private readonly isMobile: boolean;
  private readonly enableShadows: boolean;
  private readonly sharedGeo: THREE.BufferGeometry;
  private readonly materials: THREE.MeshStandardMaterial[] = [];
  private readonly leaves: LeafRecord[] = [];

  private visible = true;
  private enabled = true;
  private autoFadeEnabled = false;
  private boardSurfaceY = BOARD_SURFACE_Y;
  private nextSpawnAt = 6.5; // First cheerful drifting leaf arrives early!
  private windSpawnAccum = 0;
  private introTimeProvider: (() => number | null) | null = null;
  private onBoardLeafLanded: ((target: BoardLeafTarget) => void) | null = null;

  constructor(
    scene: THREE.Scene,
    isMobile: boolean,
    enableShadows: boolean,
    callbacks?: {
      onBoardLeafLanded?: (target: BoardLeafTarget) => void;
    }
  ) {
    this.isMobile = isMobile;
    this.enableShadows = enableShadows && !isMobile;
    this.onBoardLeafLanded = callbacks?.onBoardLeafLanded ?? null;
    this.sharedGeo = createCurvedLeafGeometry();
    const leafTex = getCachedLeafTextures();

    const poolSize = isMobile ? 12 : 20;
    for (let i = 0; i < poolSize; i++) {
      const color = LEAF_PALETTE[i % LEAF_PALETTE.length];
      // Individual material per leaf so independent fading never affects siblings;
      // textures are shared across every leaf for minimal memory & zero duplicate canvases.
      const mat = new THREE.MeshStandardMaterial({
        color,
        map: leafTex.map,
        bumpMap: leafTex.bumpMap,
        bumpScale: isMobile ? 0.018 : 0.03,
        alphaMap: leafTex.alphaMap,
        alphaTest: 0.38,
        roughness: 0.72,
        metalness: 0.0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      this.materials.push(mat);

      const mesh = new THREE.Mesh(this.sharedGeo, mat);
      mesh.visible = false;
      mesh.castShadow = this.enableShadows;
      mesh.receiveShadow = this.enableShadows;
      this.group.add(mesh);

      this.leaves.push({
        id: i,
        mesh,
        mat,
        state: 'hidden',
        onBoard: false,
        claimed: false,
        age: 0,
        fallSpeed: 0.85,
        swirlPhase: 0,
        swirlFreq: 2.0,
        swirlAmp: 0.55,
        driftVx: 0,
        driftVz: 0,
        targetX: 0,
        targetZ: 0,
        startX: 0,
        startY: 7,
        startZ: 0,
        landY: GROUND_Y,
        tumblePhase: 0,
        tumbleFreq: 3.0,
        baseScale: 1,
        baseYaw: 0,
        tossVx: 0,
        tossVy: 0,
        tossVz: 0,
        fadeStart: 0,
        restLimit: 10,
      });
    }

    scene.add(this.group);
  }

  public setIntroTimeProvider(provider: (() => number | null) | null): void {
    this.introTimeProvider = provider;
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.group.visible = visible && this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.group.visible = this.visible && enabled;
  }

  public setAutoFade(autoFade: boolean): void {
    this.autoFadeEnabled = autoFade;
  }

  public setBoardSurfaceY(y: number): void {
    this.boardSurfaceY = y;
    for (let i = 0; i < this.leaves.length; i++) {
      const leaf = this.leaves[i];
      if (leaf.onBoard && leaf.state === 'resting') {
        leaf.landY = y + 0.024;
        leaf.mesh.position.y = leaf.landY;
      }
    }
  }

  public markLeafCarried(id: number): void {
    const leaf = this.leaves[id];
    if (!leaf) return;
    if (leaf.state === 'resting' || leaf.state === 'fading') {
      leaf.state = 'carried';
      leaf.claimed = true;
      leaf.mat.opacity = 1;
      leaf.mesh.visible = true;
    }
  }

  public moveCarriedLeaf(id: number, x: number, y: number, z: number, yaw: number): void {
    const leaf = this.leaves[id];
    if (!leaf || leaf.state !== 'carried') return;
    leaf.mesh.position.set(x, y, z);
    leaf.mesh.rotation.set(0.18, yaw, Math.sin(yaw * 2) * 0.25);
    leaf.mesh.visible = true;
  }

  public releaseCarriedLeaf(id: number, vx: number, vy: number, vz: number): void {
    const leaf = this.leaves[id];
    if (!leaf || leaf.state !== 'carried') return;
    leaf.state = 'tossed';
    leaf.onBoard = false;
    leaf.age = 0;
    leaf.tossVx = vx;
    leaf.tossVy = vy;
    leaf.tossVz = vz;
    leaf.landY = GROUND_Y + 0.02;
  }

  public clearLeaf(id: number): void {
    const leaf = this.leaves[id];
    if (!leaf) return;
    leaf.state = 'hidden';
    leaf.onBoard = false;
    leaf.claimed = false;
    leaf.mesh.visible = false;
  }

  private countActiveBoardLeaves(): number {
    let count = 0;
    for (let i = 0; i < this.leaves.length; i++) {
      const l = this.leaves[i];
      if (l.onBoard && (l.state === 'falling' || l.state === 'resting' || l.state === 'carried')) {
        count++;
      }
    }
    return count;
  }

  private spawnLeaf(windStrength: number, preferBoard: boolean): void {
    const slot = this.leaves.find((l) => l.state === 'hidden');
    if (!slot) return;

    const boardCount = this.countActiveBoardLeaves();
    const targetBoard = preferBoard && boardCount < 2;

    const spawnAng = Math.random() * Math.PI * 2;
    const spawnRad = 6.8 + Math.random() * 4.0;
    const startX = Math.cos(spawnAng) * spawnRad;
    const startZ = Math.sin(spawnAng) * spawnRad;
    const startY = 5.4 + Math.random() * 3.4;

    let targetX: number;
    let targetZ: number;
    if (targetBoard) {
      const pad = BOARD_OUTER_HALF_SIZE - 0.72;
      targetX = (Math.random() * 2 - 1) * pad;
      targetZ = (Math.random() * 2 - 1) * pad;
    } else {
      const offAng = spawnAng + (Math.random() - 0.5) * 1.1;
      const offRad = 5.2 + Math.random() * 4.2;
      targetX = Math.cos(offAng) * offRad;
      targetZ = Math.sin(offAng) * offRad;
    }

    const landOnBoard =
      Math.abs(targetX) <= BOARD_OUTER_HALF_SIZE - 0.45 &&
      Math.abs(targetZ) <= BOARD_OUTER_HALF_SIZE - 0.45;

    const estFallDur = (startY - (landOnBoard ? this.boardSurfaceY : GROUND_Y)) / (0.85 + Math.random() * 0.25);

    slot.state = 'falling';
    slot.onBoard = landOnBoard;
    slot.claimed = false;
    slot.age = 0;
    slot.startX = startX;
    slot.startY = startY;
    slot.startZ = startZ;
    slot.targetX = targetX;
    slot.targetZ = targetZ;
    slot.landY = landOnBoard ? this.boardSurfaceY + 0.024 : GROUND_Y + 0.024;
    slot.fallSpeed = (startY - slot.landY) / estFallDur;
    slot.swirlPhase = Math.random() * Math.PI * 2;
    slot.swirlFreq = 1.6 + Math.random() * 1.1 + windStrength * 0.8;
    slot.swirlAmp = 0.48 + Math.random() * 0.52 + windStrength * 0.45;
    slot.driftVx = (targetX - startX) / estFallDur;
    slot.driftVz = (targetZ - startZ) / estFallDur;
    slot.tumblePhase = Math.random() * Math.PI * 2;
    slot.tumbleFreq = 2.6 + Math.random() * 2.2;
    slot.baseScale = 0.86 + Math.random() * 0.36;
    slot.baseYaw = Math.random() * Math.PI * 2;
    slot.restLimit = landOnBoard ? 11.5 : 5.5 + Math.random() * 3.0;
    slot.fadeStart = 0;

    slot.mat.opacity = 1;
    slot.mesh.scale.setScalar(slot.baseScale);
    slot.mesh.position.set(startX, startY, startZ);
    slot.mesh.visible = true;
  }

  public update(t: number, dt: number): void {
    if (!this.visible || !this.enabled) return;

    const introSec = this.introTimeProvider ? this.introTimeProvider() : null;
    const wind =
      introSec !== null
        ? sampleWindGust(introSec)
        : Math.max(0, Math.sin(t * 0.23) * Math.sin(t * 0.09)) * 0.85;

    // Gentle periodic falling leaves
    this.nextSpawnAt -= dt;
    if (this.nextSpawnAt <= 0) {
      this.spawnLeaf(wind, Math.random() < 0.46);
      // Extra leaf pair during lively gusts
      if (wind > 0.35 && Math.random() < 0.6) {
        this.spawnLeaf(wind, false);
      }
      this.nextSpawnAt = 5.2 + Math.random() * 5.8 - wind * 2.1;
    }

    // Extra fluttering flurry when strong wind gusts sweep across the canopy
    if (wind > 0.45) {
      this.windSpawnAccum += dt * (wind - 0.35);
      if (this.windSpawnAccum > 0.9) {
        this.windSpawnAccum = 0;
        this.spawnLeaf(wind, Math.random() < 0.28);
      }
    } else {
      this.windSpawnAccum = 0;
    }

    for (let i = 0; i < this.leaves.length; i++) {
      const leaf = this.leaves[i];
      if (leaf.state === 'hidden' || leaf.state === 'carried') continue;

      leaf.age += dt;

      if (leaf.state === 'falling') {
        const y = leaf.startY - leaf.age * leaf.fallSpeed;
        const heightFrac = Math.max(0, (y - leaf.landY) / Math.max(0.5, leaf.startY - leaf.landY));
        const swirl = leaf.swirlAmp * heightFrac;
        const ang = leaf.swirlPhase + leaf.age * leaf.swirlFreq;
        const x = leaf.startX + leaf.driftVx * leaf.age + Math.sin(ang) * swirl + Math.sin(ang * 0.52) * swirl * 0.4;
        const z = leaf.startZ + leaf.driftVz * leaf.age + Math.cos(ang * 0.88) * swirl * 0.72;

        if (y <= leaf.landY) {
          leaf.mesh.position.set(leaf.targetX, leaf.landY, leaf.targetZ);
          leaf.mesh.rotation.set(0.03, leaf.baseYaw, 0.04);
          leaf.state = 'resting';
          leaf.age = 0;
          if (leaf.onBoard && !leaf.claimed) {
            this.onBoardLeafLanded?.({
              id: leaf.id,
              x: leaf.targetX,
              z: leaf.targetZ,
              surfaceY: this.boardSurfaceY,
            });
          }
        } else {
          leaf.mesh.position.set(x, y, z);
          const tumb = leaf.tumblePhase + leaf.age * leaf.tumbleFreq;
          leaf.mesh.rotation.set(
            Math.sin(tumb) * 0.85,
            leaf.baseYaw + leaf.age * (1.2 + wind * 1.4),
            Math.cos(tumb * 1.32) * 0.72
          );
        }
      } else if (leaf.state === 'resting') {
        // Unclaimed board leaves fade quietly when dwarfs are hidden or busy
        const shouldFade =
          !leaf.onBoard || this.autoFadeEnabled || (!leaf.claimed && leaf.age > leaf.restLimit);
        if (shouldFade && leaf.age > (leaf.onBoard ? leaf.restLimit : leaf.restLimit)) {
          leaf.state = 'fading';
          leaf.fadeStart = leaf.age;
        }
      } else if (leaf.state === 'tossed') {
        leaf.tossVy -= 4.2 * dt;
        leaf.mesh.position.x += leaf.tossVx * dt;
        leaf.mesh.position.y += leaf.tossVy * dt;
        leaf.mesh.position.z += leaf.tossVz * dt;
        leaf.tossVx *= 1 - Math.min(1, dt * 1.8);
        leaf.tossVz *= 1 - Math.min(1, dt * 1.8);
        leaf.mesh.rotation.x += dt * 4.2;
        leaf.mesh.rotation.y += dt * 3.1;
        leaf.mesh.rotation.z += dt * 2.8;

        if (leaf.mesh.position.y <= leaf.landY) {
          leaf.mesh.position.y = leaf.landY;
          leaf.mesh.rotation.x = 0.04;
          leaf.mesh.rotation.z = 0.03;
          leaf.state = 'fading';
          leaf.age = 0;
          leaf.fadeStart = 0;
        }
      } else if (leaf.state === 'fading') {
        const u = Math.min(1, (leaf.age - leaf.fadeStart) / 2.2);
        leaf.mat.opacity = 1 - u;
        if (u >= 1) {
          leaf.state = 'hidden';
          leaf.onBoard = false;
          leaf.claimed = false;
          leaf.mesh.visible = false;
        }
      }
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    this.sharedGeo.dispose();
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
  }
}
