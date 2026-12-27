import * as THREE from 'three';
import {
  BOARD_HALF_SIZE,
  BOARD_OUTER_HALF_SIZE,
  BOARD_SURFACE_Y,
  GROUND_Y,
  NODE_COUNT,
  NODE_WORLD_POS,
} from './constants.ts';

type MolePhase = 'waiting' | 'growing' | 'popout' | 'fleeing' | 'linger';

interface DirtClod {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeedX: number;
  rotSpeedZ: number;
  baseScale: number;
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a rich crumbled-loam dirt diffuse + bump texture (cached once).
 */
function createMoleSoilTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const rand = makeSeededRand(44819);
  if (ctx && bCtx) {
    ctx.fillStyle = '#3d2a1b';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);

    // Dense crumbled earth granules & pebbles
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.5 + rand() * 5.8;
      const dark = rand() < 0.52;
      ctx.fillStyle = dark
        ? `rgb(${38 + Math.floor(rand() * 20)}, ${24 + Math.floor(rand() * 14)}, ${15 + Math.floor(rand() * 10)})`
        : `rgb(${78 + Math.floor(rand() * 32)}, ${54 + Math.floor(rand() * 22)}, ${32 + Math.floor(rand() * 14)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      const b = dark ? 28 + Math.floor(rand() * 44) : 165 + Math.floor(rand() * 82);
      bCtx.fillStyle = `rgb(${b},${b},${b})`;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Tiny pale grit/sand flecks
    for (let i = 0; i < 90; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = 'rgba(154, 128, 96, 0.45)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

/**
 * Builds an irregular, crumbly dome-shaped molehill mound resting flush at y = 0.
 */
function createMoundGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.28, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const rand = makeSeededRand(90213);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    // Crumbly organic mound silhouette
    const lump =
      1 +
      Math.sin(ang * 5) * 0.08 +
      Math.cos(ang * 7 + y * 9) * 0.06 +
      (rand() - 0.5) * 0.06;
    x *= lump;
    z *= lump;
    // Gently flattened base skirt & slight crater depression at peak
    if (y < 0.03) {
      y = 0;
    } else {
      y *= 0.62;
      if (r < 0.08) y -= (0.08 - r) * 0.14;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Occasional woodland molehill event on open pockets of the game board:
 *  1. Mound emerges and heaves larger in bursts, tossing little dirt clods.
 *  2. An articulated velvety mole pops out through the crown, looks around,
 *     twitches its pink nose, and scurries off the edge of the board.
 *  3. The molehill stays for 30 seconds after appearing, then crumbles away.
 */
export class WoodlandMoleDirector {
  public readonly group: THREE.Group;
  private readonly moundGroup: THREE.Group;
  private readonly moundMesh: THREE.Mesh;
  private readonly holeMesh: THREE.Mesh;
  private readonly moleGroup: THREE.Group;
  private readonly moleHead: THREE.Group;
  private readonly moleLeftPaw: THREE.Group;
  private readonly moleRightPaw: THREE.Group;
  private readonly clods: DirtClod[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly soilTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };

  private readonly isMobile: boolean;
  private readonly allowShadows: boolean;
  private enabled = true;
  private surfaceY = BOARD_SURFACE_Y;
  private hasElevatedFrame = true;
  private allowInsideBoard = false;
  private moundIsInside = false;
  private moundY = GROUND_Y;

  private phase: MolePhase = 'waiting';
  private phaseTimer = 22.0; // First molehill arrives after ~22 seconds
  private moundAge = 0; // Tracks exact 30s lifetime of the molehill
  private nextHeaveAt = 0.8;
  private moundX = 5.35;
  private moundZ = 1.95;
  private fleeStartX = 5.35;
  private fleeStartZ = 1.95;
  private fleeDirX = 1;
  private fleeDirZ = 0;
  private fleeYaw = 0;
  private fleeDist = 3.2;

  private static readonly GROW_DURATION = 4.6;
  private static readonly POPOUT_DURATION = 2.4;
  private static readonly FLEE_DURATION = 3.4;
  private static readonly MOLEHILL_LIFETIME = 30.0;
  private static readonly FADE_OUT_SEC = 2.2;

  private onMolehillReadyToClean:
    | ((target: { x: number; z: number; surfaceY: number }) => void)
    | null = null;
  private lastSweepBurstStep = 0;

  constructor(
    scene: THREE.Scene,
    isMobile: boolean,
    allowShadows: boolean,
    callbacks?: {
      onMolehillReadyToClean?: (target: { x: number; z: number; surfaceY: number }) => void;
    }
  ) {
    this.isMobile = isMobile;
    this.allowShadows = allowShadows && !isMobile;
    this.onMolehillReadyToClean = callbacks?.onMolehillReadyToClean ?? null;

    this.group = new THREE.Group();
    scene.add(this.group);

    this.soilTex = createMoleSoilTextures();

    const soilMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.soilTex.map,
        bumpMap: this.soilTex.bumpMap,
        bumpScale: this.isMobile ? 0.08 : 0.14,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    const holeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x160e08 })
    );
    const clodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x453020, roughness: 0.95 })
    );
    const furMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c2524, roughness: 0.92, metalness: 0.02 })
    );
    const muzzleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c5f56, roughness: 0.88 })
    );
    const pinkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd98996, roughness: 0.62 })
    );
    const eyeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.25 })
    );
    const clawMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.55 })
    );

    // 1. Molehill mound + rim clods + dark emergence burrow hole
    this.moundGroup = new THREE.Group();
    this.moundGroup.visible = false;

    const moundGeo = this.trackGeo(createMoundGeometry());
    this.moundMesh = new THREE.Mesh(moundGeo, soilMat);
    this.moundMesh.castShadow = this.allowShadows;
    this.moundMesh.receiveShadow = this.allowShadows;
    this.moundGroup.add(this.moundMesh);

    // Ring of small settled dirt clods around the mound skirt
    const rimClodGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.036, 0));
    const rand = makeSeededRand(7331);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + (rand() - 0.5) * 0.3;
      const dist = 0.23 + rand() * 0.08;
      const c = new THREE.Mesh(rimClodGeo, clodMat);
      c.position.set(Math.cos(ang) * dist, 0.018 + rand() * 0.015, Math.sin(ang) * dist);
      c.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      c.scale.setScalar(0.65 + rand() * 0.85);
      this.moundGroup.add(c);
    }

    const holeGeo = this.trackGeo(new THREE.CircleGeometry(0.095, 14));
    holeGeo.rotateX(-Math.PI / 2);
    this.holeMesh = new THREE.Mesh(holeGeo, holeMat);
    this.holeMesh.position.set(0, 0.158, 0);
    this.holeMesh.visible = false;
    this.moundGroup.add(this.holeMesh);
    this.group.add(this.moundGroup);

    // 2. Articulated velvety woodland mole
    this.moleGroup = new THREE.Group();
    this.moleGroup.visible = false;

    const bodyGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 14, 10));
    bodyGeo.scale(0.95, 0.88, 1.32);
    const body = new THREE.Mesh(bodyGeo, furMat);
    body.position.set(0, 0.09, -0.02);
    body.castShadow = this.allowShadows;
    this.moleGroup.add(body);

    const tailGeo = this.trackGeo(new THREE.ConeGeometry(0.018, 0.095, 7));
    tailGeo.rotateX(-Math.PI * 0.5 + 0.18);
    const tail = new THREE.Mesh(tailGeo, pinkMat);
    tail.position.set(0, 0.058, -0.175);
    this.moleGroup.add(tail);

    // Head with tapered pale snout, star-pink nose tip & shiny bead eyes
    this.moleHead = new THREE.Group();
    this.moleHead.position.set(0, 0.11, 0.105);

    const skullGeo = this.trackGeo(new THREE.SphereGeometry(0.072, 12, 9));
    skullGeo.scale(0.95, 0.84, 1.05);
    const skull = new THREE.Mesh(skullGeo, furMat);
    this.moleHead.add(skull);

    const snoutGeo = this.trackGeo(new THREE.ConeGeometry(0.044, 0.105, 10));
    snoutGeo.rotateX(Math.PI / 2);
    const snout = new THREE.Mesh(snoutGeo, muzzleMat);
    snout.position.set(0, -0.012, 0.072);
    this.moleHead.add(snout);

    const noseGeo = this.trackGeo(new THREE.SphereGeometry(0.019, 8, 6));
    const nose = new THREE.Mesh(noseGeo, pinkMat);
    nose.position.set(0, -0.01, 0.125);
    this.moleHead.add(nose);

    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.012, 7, 6));
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.036, 0.022, 0.052);
      this.moleHead.add(eye);
    }
    this.moleGroup.add(this.moleHead);

    // Broad pink-palmed digging front paws with splayed pale claws
    const makeDiggingPaw = (side: number): THREE.Group => {
      const paw = new THREE.Group();
      paw.position.set(side * 0.105, 0.062, 0.068);
      const palmGeo = this.trackGeo(new THREE.BoxGeometry(0.068, 0.024, 0.062));
      const palm = new THREE.Mesh(palmGeo, pinkMat);
      palm.position.set(side * 0.02, -0.008, 0.016);
      palm.rotation.y = side * -0.35;
      paw.add(palm);

      const clawGeo = this.trackGeo(new THREE.ConeGeometry(0.007, 0.034, 5));
      clawGeo.rotateX(Math.PI / 2 + 0.18);
      for (let c = 0; c < 4; c++) {
        const off = (c - 1.5) * 0.015;
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(side * 0.022 + off, -0.012, 0.055);
        claw.rotation.z = side * -0.2;
        paw.add(claw);
      }
      return paw;
    };
    this.moleLeftPaw = makeDiggingPaw(-1);
    this.moleRightPaw = makeDiggingPaw(1);
    this.moleGroup.add(this.moleLeftPaw, this.moleRightPaw);

    this.group.add(this.moleGroup);

    // 3. Pre-allocated flying dirt clod pool (zero runtime allocations!)
    const flyClodGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.024, 0));
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(flyClodGeo, clodMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.clods.push({
        mesh,
        active: false,
        age: 0,
        life: 0.6,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeedX: 0,
        rotSpeedZ: 0,
        baseScale: 1,
      });
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public setVisible(visible: boolean): void {
    this.enabled = visible;
    this.group.visible = visible;
  }

  private spawnDirtBurst(x: number, y: number, z: number, count: number, power = 1.0): void {
    let spawned = 0;
    for (let i = 0; i < this.clods.length && spawned < count; i++) {
      const c = this.clods[i];
      if (c.active) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * power;
      c.active = true;
      c.age = 0;
      c.life = 0.45 + Math.random() * 0.35;
      c.vx = Math.cos(ang) * spd;
      c.vy = (1.05 + Math.random() * 0.95) * power;
      c.vz = Math.sin(ang) * spd;
      c.rotSpeedX = (Math.random() - 0.5) * 12;
      c.rotSpeedZ = (Math.random() - 0.5) * 12;
      c.baseScale = 0.65 + Math.random() * 0.75;
      c.mesh.position.set(x + Math.cos(ang) * 0.06, y, z + Math.sin(ang) * 0.06);
      c.mesh.scale.setScalar(c.baseScale);
      c.mesh.visible = true;
      spawned++;
    }
  }

  private pickOpenPocket(): { x: number; z: number } {
    // Prefer scenic open pockets between grid lines, strictly clear of all 24 nodes & center pond
    const candidates: Array<[number, number]> = [
      [2.82, 1.65],
      [-2.82, 1.65],
      [2.82, -1.65],
      [-2.82, -1.65],
      [1.68, 2.82],
      [-1.68, 2.82],
      [1.68, -2.82],
      [-1.68, -2.82],
      [2.78, -2.78],
      [-2.78, 2.78],
    ];
    for (let attempt = 0; attempt < 16; attempt++) {
      const [cx, cz] = candidates[Math.floor(Math.random() * candidates.length)];
      const x = cx + (Math.random() - 0.5) * 0.24;
      const z = cz + (Math.random() - 0.5) * 0.24;
      if (Math.hypot(x, z) < 1.35) continue;
      let clear = true;
      for (let n = 0; n < NODE_COUNT; n++) {
        if (Math.hypot(x - NODE_WORLD_POS[n][0], z - NODE_WORLD_POS[n][1]) < 0.58) {
          clear = false;
          break;
        }
      }
      if (clear) return { x, z };
    }
    return { x: 2.82, z: 1.68 };
  }

  private pickOutsideSpot(): { x: number; z: number } {
    // Open sunlit meadow spots strictly outside the dark outer board frame (left, right, and front)
    const outsideCandidates: Array<[number, number]> = [
      [5.35, 1.95],
      [-5.35, 1.95],
      [5.55, 0.25],
      [-5.55, 0.25],
      [5.45, 3.65],
      [-5.45, 3.65],
      [2.85, 5.25],
      [-2.85, 5.25],
      [0.0, 5.35],
    ];
    for (let attempt = 0; attempt < 12; attempt++) {
      const [cx, cz] = outsideCandidates[Math.floor(Math.random() * outsideCandidates.length)];
      const x = cx + (Math.random() - 0.5) * 0.34;
      const z = cz + (Math.random() - 0.5) * 0.34;
      if (Math.max(Math.abs(x), Math.abs(z)) < BOARD_OUTER_HALF_SIZE + 0.52) continue;
      return { x, z };
    }
    return { x: 5.35, z: 1.95 };
  }

  private startEpisode(): void {
    // Only dig inside the board during tree trunk or plant bed modes; otherwise stay outside on the grass
    const spawnInside = this.allowInsideBoard && Math.random() < 0.78;
    const spot = spawnInside ? this.pickOpenPocket() : this.pickOutsideSpot();
    this.moundIsInside = spawnInside;
    this.moundX = spot.x;
    this.moundZ = spot.z;
    this.moundY = spawnInside ? this.surfaceY : GROUND_Y;

    // Choose direction heading outward into the surrounding woodland clearing
    const absX = Math.abs(spot.x);
    const absZ = Math.abs(spot.z);
    if (absX >= absZ) {
      this.fleeDirX = spot.x >= 0 ? 1 : -1;
      this.fleeDirZ = (Math.random() - 0.5) * 0.32;
    } else {
      this.fleeDirX = (Math.random() - 0.5) * 0.32;
      this.fleeDirZ = spot.z >= 0 ? 1 : -1;
    }
    const len = Math.hypot(this.fleeDirX, this.fleeDirZ);
    this.fleeDirX /= len;
    this.fleeDirZ /= len;
    this.fleeYaw = Math.atan2(this.fleeDirX, this.fleeDirZ);
    this.fleeStartX = spot.x;
    this.fleeStartZ = spot.z;
    this.fleeDist = spawnInside
      ? BOARD_HALF_SIZE + 2.6 - Math.max(absX, absZ) * 0.45
      : 2.35 + Math.random() * 0.85;

    this.moundGroup.position.set(this.moundX, this.moundY + 0.004, this.moundZ);
    this.moundGroup.scale.set(0.18, 0.08, 0.18);
    this.moundGroup.visible = true;
    this.holeMesh.visible = false;
    this.moleGroup.visible = false;

    this.phase = 'growing';
    this.phaseTimer = 0;
    this.moundAge = 0;
    this.nextHeaveAt = 0.55;
    this.lastSweepBurstStep = 0;
    this.spawnDirtBurst(this.moundX, this.moundY + 0.04, this.moundZ, 4, 0.72);
  }

  /** Called by the sweeping dwarf (Sneezy with his broom) as he clears the molehill away. */
  public setCleanupProgress(progress: number): void {
    if (this.phase === 'waiting' || !this.moundGroup.visible) return;
    const p = Math.max(0, Math.min(1, progress));
    const remain = 1 - p;
    this.moundGroup.scale.set(
      1.08 * (0.28 + 0.72 * remain),
      Math.max(0.001, 1.04 * remain * remain),
      1.08 * (0.28 + 0.72 * remain)
    );
    const burstStep = Math.floor(p * 4);
    if (burstStep > this.lastSweepBurstStep && p < 0.96) {
      this.lastSweepBurstStep = burstStep;
      this.spawnDirtBurst(
        this.moundX,
        this.moundY + 0.05 + remain * 0.08,
        this.moundZ,
        3,
        0.52
      );
    }
    if (p >= 0.995) {
      this.moundGroup.visible = false;
      this.holeMesh.visible = false;
      this.moleGroup.visible = false;
      this.phase = 'waiting';
      this.phaseTimer = 42.0 + Math.random() * 26.0;
    }
  }

  /** Allow molehills inside the board only while it is in tree trunk or plant bed mode. */
  public setAllowInsideBoard(allow: boolean): void {
    this.allowInsideBoard = allow;
    if (!allow && this.moundIsInside && this.phase !== 'waiting') {
      const fadeStart = WoodlandMoleDirector.MOLEHILL_LIFETIME - WoodlandMoleDirector.FADE_OUT_SEC;
      if (this.moundAge < fadeStart) {
        this.moundAge = fadeStart;
      }
      this.moleGroup.visible = false;
    }
  }

  public setSurfaceHeight(surfaceY: number, hasElevatedFrame: boolean): void {
    this.surfaceY = surfaceY;
    this.hasElevatedFrame = hasElevatedFrame;
    if (this.moundIsInside) {
      this.moundY = surfaceY;
      if (this.moundGroup.visible) {
        this.moundGroup.position.y = surfaceY + 0.004;
      }
    }
  }

  public update(t: number, dt: number): void {
    // 1. Update pooled flying dirt clods regardless of phase
    for (let i = 0; i < this.clods.length; i++) {
      const c = this.clods[i];
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.life) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 5.8 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      if (c.mesh.position.y < this.moundY + 0.015) {
        c.mesh.position.y = this.moundY + 0.015;
        c.vy = -c.vy * 0.25;
        c.vx *= 0.6;
        c.vz *= 0.6;
      }
      c.mesh.rotation.x += c.rotSpeedX * dt;
      c.mesh.rotation.z += c.rotSpeedZ * dt;
      const fade = 1 - c.age / c.life;
      c.mesh.scale.setScalar(c.baseScale * Math.max(0.01, fade));
    }

    if (!this.enabled) return;

    if (this.phase === 'waiting') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.startEpisode();
      }
      return;
    }

    this.moundAge += dt;
    this.phaseTimer += dt;

    if (this.phase === 'growing') {
      const p = Math.min(1, this.phaseTimer / WoodlandMoleDirector.GROW_DURATION);
      const ease = p * p * (3 - 2 * p);
      // Organic underground digging pulse-heaves as mound grows larger
      const heave = Math.abs(Math.sin(p * Math.PI * 5)) * 0.08 * (1 - p * 0.35);
      const sxz = 0.22 + ease * 0.88 + heave;
      const sy = 0.1 + ease * 0.96 + heave * 1.3;
      this.moundGroup.scale.set(sxz, sy, sxz);

      if (this.phaseTimer >= this.nextHeaveAt && p < 0.94) {
        this.nextHeaveAt += 0.9 + Math.random() * 0.4;
        this.spawnDirtBurst(
          this.moundX,
          this.moundY + 0.05 + ease * 0.1,
          this.moundZ,
          4,
          0.78 + ease * 0.3
        );
      }

      if (this.phaseTimer >= WoodlandMoleDirector.GROW_DURATION) {
        this.moundGroup.scale.set(1.08, 1.04, 1.08);
        this.holeMesh.visible = true;
        this.moleGroup.visible = true;
        this.moleGroup.position.set(this.moundX, this.moundY + 0.01, this.moundZ);
        this.moleGroup.rotation.set(-0.28, this.fleeYaw, 0);
        this.spawnDirtBurst(this.moundX, this.moundY + 0.17, this.moundZ, 9, 1.18);
        this.phase = 'popout';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'popout') {
      const p = Math.min(1, this.phaseTimer / WoodlandMoleDirector.POPOUT_DURATION);
      if (p < 0.28) {
        // Burst straight up through crown of the molehill
        const u = p / 0.28;
        const ease = 1 - Math.pow(1 - u, 3);
        this.moleGroup.position.set(
          this.moundX,
          this.moundY + 0.01 + ease * 0.145,
          this.moundZ
        );
        this.moleGroup.rotation.set(-0.42 + u * 0.28, this.fleeYaw, 0);
        this.moleLeftPaw.rotation.x = Math.sin(t * 28) * 0.65;
        this.moleRightPaw.rotation.x = -Math.sin(t * 28) * 0.65;
      } else if (p < 0.78) {
        // Pause blinking/sniffing left and right at the rim
        const look = Math.sin(((p - 0.28) / 0.5) * Math.PI * 2.2);
        this.moleHead.rotation.y = look * 0.65;
        this.moleHead.rotation.x = Math.sin(t * 16) * 0.06;
        this.moleGroup.position.y = this.moundY + 0.155 + Math.abs(Math.sin(t * 9)) * 0.012;
        this.moleLeftPaw.rotation.x = 0.22;
        this.moleRightPaw.rotation.x = 0.22;
      } else {
        // Hop briskly down the front slope ready to bolt!
        const u = (p - 0.78) / 0.22;
        const hopY = Math.sin(u * Math.PI) * 0.12;
        this.moleHead.rotation.y = 0;
        this.moleHead.rotation.x = 0;
        this.moleGroup.position.set(
          this.moundX + this.fleeDirX * (0.34 * u),
          this.moundY + (1 - u) * 0.155 + hopY + u * 0.015,
          this.moundZ + this.fleeDirZ * (0.34 * u)
        );
        this.moleGroup.rotation.set(0.18 * (1 - u), this.fleeYaw, 0);
      }

      if (this.phaseTimer >= WoodlandMoleDirector.POPOUT_DURATION) {
        this.fleeStartX = this.moleGroup.position.x;
        this.fleeStartZ = this.moleGroup.position.z;
        this.phase = 'fleeing';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'fleeing') {
      const p = Math.min(1, this.phaseTimer / WoodlandMoleDirector.FLEE_DURATION);
      const dist = p * this.fleeDist;
      const mx = this.fleeStartX + this.fleeDirX * dist;
      const mz = this.fleeStartZ + this.fleeDirZ * dist;
      const maxAbs = Math.max(Math.abs(mx), Math.abs(mz));
      const overRail =
        this.moundIsInside && this.hasElevatedFrame && maxAbs > BOARD_HALF_SIZE - 0.35;
      const hopHeight = overRail
        ? Math.max(0, 0.26 - (maxAbs - BOARD_HALF_SIZE) * 0.35)
        : 0;
      const baseY = !this.moundIsInside
        ? GROUND_Y + 0.015
        : this.hasElevatedFrame && maxAbs > BOARD_HALF_SIZE + 0.35
          ? 0.04
          : this.moundY + 0.015;
      const waddle = Math.sin(t * 24);

      this.moleGroup.position.set(mx, baseY + hopHeight + Math.abs(waddle) * 0.032, mz);
      this.moleGroup.rotation.set(0.06, this.fleeYaw + waddle * 0.12, waddle * 0.14);
      this.moleLeftPaw.rotation.x = waddle * 0.85;
      this.moleRightPaw.rotation.x = -waddle * 0.85;

      // Hide mole smoothly as it reaches the outer forest clearing bushes
      if (this.phaseTimer >= WoodlandMoleDirector.FLEE_DURATION || p > 0.96) {
        this.moleGroup.visible = false;
        this.phase = 'linger';
        this.lastSweepBurstStep = 0;
        this.onMolehillReadyToClean?.({
          x: this.moundX,
          z: this.moundZ,
          surfaceY: this.moundY,
        });
      }
    }

    // Exact 30-second molehill disappearance timer
    if (this.moundAge >= WoodlandMoleDirector.MOLEHILL_LIFETIME - WoodlandMoleDirector.FADE_OUT_SEC) {
      const rem = Math.max(0, WoodlandMoleDirector.MOLEHILL_LIFETIME - this.moundAge);
      const s = rem / WoodlandMoleDirector.FADE_OUT_SEC;
      this.moundGroup.scale.set(1.08 * (0.45 + 0.55 * s), Math.max(0.001, 1.04 * s), 1.08 * (0.45 + 0.55 * s));
      if (s <= 0.02) {
        this.moundGroup.visible = false;
        this.holeMesh.visible = false;
        this.moleGroup.visible = false;
        this.phase = 'waiting';
        this.phaseTimer = 42.0 + Math.random() * 26.0;
      }
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    this.soilTex.map.dispose();
    this.soilTex.bumpMap.dispose();
  }
}
