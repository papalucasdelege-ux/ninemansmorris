import * as THREE from 'three';
import { BOARD_OUTER_HALF_SIZE, BOARD_SURFACE_Y } from './constants.ts';

const GROUND_Y = -0.068;

interface HopWaypoint {
  x: number;
  y: number;
  z: number;
  arcH: number;
  dur: number;
  pauseAfter: number;
}

/**
 * Articulated fairy-tale woodland bunny that periodically hops out of the forest
 * edges, zig-zags briskly across the Nine Men's Morris game board (safely clearing
 * pieces and flower pots), pauses briefly to twitch its ears & sniff, and bounds back
 * into the trees. Zero per-frame allocations; strictly decoupled from React.
 */
export class WoodlandBunnyDirector {
  private readonly root: THREE.Group;
  private readonly bodyPivot: THREE.Group;
  private readonly headPivot: THREE.Group;
  private readonly earLPivot: THREE.Group;
  private readonly earRPivot: THREE.Group;
  private readonly hindLPivot: THREE.Group;
  private readonly hindRPivot: THREE.Group;
  private readonly frontLPivot: THREE.Group;
  private readonly frontRPivot: THREE.Group;
  private readonly tailMesh: THREE.Mesh;

  // Articulated Red Fox chasing the bunny on chase runs
  private readonly foxRoot: THREE.Group;
  private readonly foxBodyPivot: THREE.Group;
  private readonly foxHeadPivot: THREE.Group;
  private readonly foxTailPivot: THREE.Group;
  private readonly foxLegs: THREE.Group[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly allowShadows: boolean;

  private active = false;
  private isChaseRun = false;
  private nextRunTimer = 10.5; // First playful visit arrives ~10.5s after opening!
  private waypoints: HopWaypoint[] = [];
  private hopIndex = 0;
  private hopElapsed = 0;
  private pausing = false;
  private pauseElapsed = 0;
  private yaw = 0;
  private targetYaw = 0;
  private runParity = 0;

  // Fox chase replay trail (exact bunny world positions & yaws)
  private chaseTrail: Array<{ t: number; x: number; y: number; z: number; yaw: number; arc: number }> = [];
  private runClock = 0;
  private foxYaw = 0;
  private foxY = GROUND_Y;
  private foxHeightInit = false;
  private foxActive = false;
  private static readonly FOX_LAG_SEC = 0.62;

  // Optional touchdown SFX callback (fires each time the bunny hits the ground/board)
  private onHopLand: ((onBoard: boolean, isFast: boolean) => void) | null = null;

  // Scratch vectors (no per-frame garbage)
  private readonly _from = new THREE.Vector3();
  private readonly _to = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    isMobile: boolean,
    allowShadows: boolean,
    onHopLand?: (onBoard: boolean, isFast: boolean) => void
  ) {
    this.allowShadows = allowShadows && !isMobile;
    this.onHopLand = onHopLand ?? null;

    this.root = new THREE.Group();
    this.root.visible = false;

    this.bodyPivot = new THREE.Group();
    this.headPivot = new THREE.Group();
    this.earLPivot = new THREE.Group();
    this.earRPivot = new THREE.Group();
    this.hindLPivot = new THREE.Group();
    this.hindRPivot = new THREE.Group();
    this.frontLPivot = new THREE.Group();
    this.frontRPivot = new THREE.Group();

    const makeMat = (color: number, roughness: number) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.0 });
      this.materials.push(m);
      return m;
    };

    const furMain = makeMat(0xcfa982, 0.92); // soft warm storybook oatmeal-fawn fur
    const furCream = makeMat(0xf4ead8, 0.9); // fluffy cream belly, cheeks & tail
    const earInner = makeMat(0xe7a2a6, 0.88); // rosy soft inner ear
    const noseMat = makeMat(0xe07f8d, 0.65); // cute button nose
    const eyeMat = makeMat(0x16110e, 0.22); // glossy dark eyes
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
    this.materials.push(glintMat);

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const shadow = (m: THREE.Mesh) => {
      m.castShadow = this.allowShadows;
      m.receiveShadow = this.allowShadows;
      return m;
    };

    // Scale bunny cleanly so it reads charmingly alongside pieces & dwarfs
    this.bodyPivot.scale.setScalar(1.08);
    this.root.add(this.bodyPivot);

    // 1. Plump rounded bunny torso (facing +Z in local space)
    const torsoGeo = track(new THREE.SphereGeometry(0.22, isMobile ? 10 : 14, isMobile ? 8 : 12));
    const torso = shadow(new THREE.Mesh(torsoGeo, furMain));
    torso.scale.set(0.88, 0.84, 1.32);
    torso.position.set(0, 0.24, 0);
    this.bodyPivot.add(torso);

    // Fluffy cream chest/belly bib
    const chestGeo = track(new THREE.SphereGeometry(0.145, 10, 8));
    const chest = new THREE.Mesh(chestGeo, furCream);
    chest.scale.set(0.92, 0.85, 0.72);
    chest.position.set(0, 0.21, 0.19);
    this.bodyPivot.add(chest);

    // 2. Fluffy white cotton-puff tail
    const tailGeo = track(new THREE.SphereGeometry(0.105, 9, 8));
    this.tailMesh = shadow(new THREE.Mesh(tailGeo, furCream));
    this.tailMesh.position.set(0, 0.24, -0.31);
    this.bodyPivot.add(this.tailMesh);

    // 3. Cute sculpted head, rosy cheeks, glossy eyes, button nose
    this.headPivot.position.set(0, 0.36, 0.26);
    this.bodyPivot.add(this.headPivot);

    const headGeo = track(new THREE.SphereGeometry(0.155, isMobile ? 10 : 14, isMobile ? 8 : 12));
    const head = shadow(new THREE.Mesh(headGeo, furMain));
    head.scale.set(0.96, 0.92, 1.08);
    this.headPivot.add(head);

    const cheekGeo = track(new THREE.SphereGeometry(0.068, 8, 7));
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, furCream);
      cheek.position.set(sx * 0.068, -0.032, 0.115);
      cheek.scale.set(1.0, 0.78, 0.82);
      this.headPivot.add(cheek);
    }

    const noseGeo = track(new THREE.SphereGeometry(0.026, 7, 6));
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, -0.004, 0.168);
    nose.scale.set(1.18, 0.85, 0.85);
    this.headPivot.add(nose);

    const eyeGeo = track(new THREE.SphereGeometry(0.027, 8, 7));
    const glintGeo = track(new THREE.SphereGeometry(0.009, 5, 4));
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx * 0.072, 0.036, 0.125);
      this.headPivot.add(eye);

      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(sx * 0.068, 0.048, 0.148);
      this.headPivot.add(glint);
    }

    // 4. Long expressive floppy ears with rosy pink inner lining
    const earOuterGeo = track(new THREE.CapsuleGeometry(0.038, 0.24, 5, 8));
    const earInnerGeo = track(new THREE.CapsuleGeometry(0.022, 0.19, 4, 6));
    const buildEar = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx * 0.065, 0.115, -0.01);
      pivot.rotation.set(-0.28, sx * 0.14, sx * -0.18);
      const outer = shadow(new THREE.Mesh(earOuterGeo, furMain));
      outer.position.set(0, 0.14, 0);
      outer.scale.set(1.0, 1.0, 0.48);
      const inner = new THREE.Mesh(earInnerGeo, earInner);
      inner.position.set(0, 0.135, 0.016);
      inner.scale.set(1.0, 1.0, 0.3);
      pivot.add(outer, inner);
      this.headPivot.add(pivot);
    };
    buildEar(this.earLPivot, -1);
    buildEar(this.earRPivot, 1);

    // 5. Powerful articulated hind haunches & long rabbit feet
    const thighGeo = track(new THREE.SphereGeometry(0.115, 9, 8));
    const footGeo = track(new THREE.CapsuleGeometry(0.042, 0.16, 4, 7));
    const buildHind = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx * 0.145, 0.16, -0.14);
      const thigh = shadow(new THREE.Mesh(thighGeo, furMain));
      thigh.scale.set(0.75, 1.02, 1.16);
      thigh.position.set(0, 0.0, 0.0);
      const foot = shadow(new THREE.Mesh(footGeo, furCream));
      foot.rotation.x = Math.PI / 2;
      foot.position.set(0, -0.115, 0.095);
      foot.scale.set(1.05, 1.0, 0.62);
      pivot.add(thigh, foot);
      this.bodyPivot.add(pivot);
    };
    buildHind(this.hindLPivot, -1);
    buildHind(this.hindRPivot, 1);

    // 6. Delicate articulated front paws
    const frontLegGeo = track(new THREE.CapsuleGeometry(0.032, 0.14, 4, 7));
    const pawGeo = track(new THREE.SphereGeometry(0.038, 7, 6));
    const buildFront = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx * 0.095, 0.18, 0.17);
      const leg = shadow(new THREE.Mesh(frontLegGeo, furMain));
      leg.position.set(0, -0.07, 0);
      const paw = shadow(new THREE.Mesh(pawGeo, furCream));
      paw.position.set(0, -0.14, 0.025);
      paw.scale.set(1.0, 0.65, 1.25);
      pivot.add(leg, paw);
      this.bodyPivot.add(pivot);
    };
    buildFront(this.frontLPivot, -1);
    buildFront(this.frontRPivot, 1);

    // === Build Articulated Storybook Red Fox ===
    this.foxRoot = new THREE.Group();
    this.foxRoot.visible = false;
    this.foxBodyPivot = new THREE.Group();
    this.foxHeadPivot = new THREE.Group();
    this.foxTailPivot = new THREE.Group();
    this.foxRoot.add(this.foxBodyPivot);

    const foxRusset = makeMat(0xc9521e, 0.88); // vivid storybook red-fox coat
    const foxDeep = makeMat(0x2d1b14, 0.9); // dark espresso socks & ear tips
    const foxCream = makeMat(0xf7efe0, 0.9); // fluffy cream chest, cheek ruff & tail tip
    const foxNoseMat = makeMat(0x141010, 0.35);

    // Sleek fox torso (slightly longer and taller than bunny)
    const fTorsoGeo = track(new THREE.CapsuleGeometry(0.165, 0.42, 6, 10));
    const fTorso = shadow(new THREE.Mesh(fTorsoGeo, foxRusset));
    fTorso.rotation.x = Math.PI / 2;
    fTorso.position.set(0, 0.34, 0);
    fTorso.scale.set(0.95, 1.0, 0.9);
    this.foxBodyPivot.add(fTorso);

    // Cream chest bib & underbelly ruff
    const fChestGeo = track(new THREE.SphereGeometry(0.14, 9, 8));
    const fChest = new THREE.Mesh(fChestGeo, foxCream);
    fChest.position.set(0, 0.3, 0.25);
    fChest.scale.set(0.88, 0.92, 0.82);
    this.foxBodyPivot.add(fChest);

    // Fox head, cheek ruffs, tapered snout, black button nose, pointed ears
    this.foxHeadPivot.position.set(0, 0.45, 0.36);
    this.foxBodyPivot.add(this.foxHeadPivot);

    const fHeadGeo = track(new THREE.SphereGeometry(0.145, 10, 9));
    const fHead = shadow(new THREE.Mesh(fHeadGeo, foxRusset));
    fHead.scale.set(1.06, 0.88, 1.05);
    this.foxHeadPivot.add(fHead);

    const fCheekGeo = track(new THREE.SphereGeometry(0.082, 8, 6));
    for (const sx of [-1, 1]) {
      const fCheek = new THREE.Mesh(fCheekGeo, foxCream);
      fCheek.position.set(sx * 0.088, -0.04, 0.05);
      fCheek.scale.set(1.0, 0.72, 0.95);
      this.foxHeadPivot.add(fCheek);
    }

    const fSnoutGeo = track(new THREE.ConeGeometry(0.072, 0.24, 8));
    const fSnout = shadow(new THREE.Mesh(fSnoutGeo, foxRusset));
    fSnout.rotation.x = Math.PI / 2;
    fSnout.position.set(0, -0.018, 0.19);
    this.foxHeadPivot.add(fSnout);

    const fJawGeo = track(new THREE.ConeGeometry(0.052, 0.19, 7));
    const fJaw = new THREE.Mesh(fJawGeo, foxCream);
    fJaw.rotation.x = Math.PI / 2;
    fJaw.position.set(0, -0.045, 0.165);
    this.foxHeadPivot.add(fJaw);

    const fNoseGeo = track(new THREE.SphereGeometry(0.025, 7, 6));
    const fNose = new THREE.Mesh(fNoseGeo, foxNoseMat);
    fNose.position.set(0, -0.015, 0.305);
    this.foxHeadPivot.add(fNose);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx * 0.076, 0.036, 0.115);
      eye.scale.setScalar(0.92);
      this.foxHeadPivot.add(eye);

      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(sx * 0.072, 0.046, 0.136);
      this.foxHeadPivot.add(glint);
    }

    // Perky triangular pointed fox ears with dark black tips
    const fEarGeo = track(new THREE.ConeGeometry(0.068, 0.21, 5));
    const fEarTipGeo = track(new THREE.ConeGeometry(0.034, 0.095, 5));
    for (const sx of [-1, 1]) {
      const ear = shadow(new THREE.Mesh(fEarGeo, foxRusset));
      ear.position.set(sx * 0.088, 0.15, -0.02);
      ear.rotation.set(0.18, 0, sx * -0.26);
      ear.scale.set(1.0, 1.0, 0.48);
      this.foxHeadPivot.add(ear);

      const tip = new THREE.Mesh(fEarTipGeo, foxDeep);
      tip.position.set(sx * 0.105, 0.22, -0.008);
      tip.rotation.set(0.18, 0, sx * -0.26);
      tip.scale.set(1.0, 1.0, 0.48);
      this.foxHeadPivot.add(tip);
    }

    // Lush bushy white-tipped fox tail sweeping straight back
    this.foxTailPivot.position.set(0, 0.34, -0.34);
    this.foxBodyPivot.add(this.foxTailPivot);

    const fTailBaseGeo = track(new THREE.CapsuleGeometry(0.105, 0.34, 5, 9));
    const fTailBase = shadow(new THREE.Mesh(fTailBaseGeo, foxRusset));
    fTailBase.rotation.x = Math.PI / 2 - 0.18;
    fTailBase.position.set(0, 0.04, -0.24);
    this.foxTailPivot.add(fTailBase);

    const fTailTipGeo = track(new THREE.SphereGeometry(0.108, 9, 8));
    const fTailTip = shadow(new THREE.Mesh(fTailTipGeo, foxCream));
    fTailTip.position.set(0, 0.09, -0.45);
    fTailTip.scale.set(0.95, 0.95, 1.38);
    this.foxTailPivot.add(fTailTip);

    // 4 slender articulated fox legs with dark espresso "socks"
    const fLegUpperGeo = track(new THREE.CapsuleGeometry(0.042, 0.14, 4, 7));
    const fLegSockGeo = track(new THREE.CapsuleGeometry(0.032, 0.14, 4, 7));
    const legOffsets: Array<[number, number]> = [
      [-0.11, 0.23],
      [0.11, 0.23],
      [-0.115, -0.22],
      [0.115, -0.22],
    ];
    for (const [lx, lz] of legOffsets) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.28, lz);
      const upper = shadow(new THREE.Mesh(fLegUpperGeo, foxRusset));
      upper.position.set(0, -0.07, 0);
      const sock = shadow(new THREE.Mesh(fLegSockGeo, foxDeep));
      sock.position.set(0, -0.2, 0);
      pivot.add(upper, sock);
      this.foxBodyPivot.add(pivot);
      this.foxLegs.push(pivot);
    }

    scene.add(this.root);
    scene.add(this.foxRoot);
  }

  private boardElevated = true;

  public setBoardElevated(elevated: boolean): void {
    this.boardElevated = elevated;
  }

  private surfaceHeightAt(x: number, z: number): number {
    if (!this.boardElevated) {
      return GROUND_Y;
    }
    const pad = 0.25;
    if (
      Math.abs(x) <= BOARD_OUTER_HALF_SIZE + pad &&
      Math.abs(z) <= BOARD_OUTER_HALF_SIZE + pad
    ) {
      return BOARD_SURFACE_Y + 0.025;
    }
    return GROUND_Y;
  }

  private launchZigZagRun(): void {
    this.runParity++;
    const leftToRight = this.runParity % 2 === 1;
    const dirX = leftToRight ? 1 : -1;
    const zPhase = Math.random() < 0.5 ? 1 : -1;
    const zAmp = 1.95 + Math.random() * 0.95;

    // Alternate playfully: first run is a thrilling fox chase, thereafter ~55% chance!
    this.isChaseRun = this.runParity === 1 || Math.random() < 0.55;
    this.chaseTrail = [];
    this.runClock = 0;
    this.foxActive = this.isChaseRun;
    this.foxHeightInit = false;
    this.foxRoot.visible = false;

    // 7 crisp diagonal zig-zag points entering from off-board, sweeping over the grid, and exiting
    const xs = [-8.6, -5.6, -2.9, -0.3, 2.5, 5.2, 8.6];
    const zPatterns = [
      zPhase * -0.9,
      zPhase * 1.45,
      zPhase * -zAmp,
      zPhase * (zAmp * 0.85),
      zPhase * -zAmp * 0.92,
      zPhase * 1.25,
      zPhase * -0.6,
    ];

    const speedFactor = this.isChaseRun ? 0.84 : 1.0;

    this.waypoints = xs.map((rawX, idx) => {
      const x = dirX * rawX;
      const z = zPatterns[idx];
      const y = this.surfaceHeightAt(x, z);
      const overBoard = y > 0;
      return {
        x,
        y,
        z,
        // Extra high leap entering/exiting board rim & clearing wooden pieces/flower crowns cleanly
        arcH: idx === 1 || idx === 5 ? 1.15 : overBoard ? 0.88 : 0.52,
        dur: (idx === 0 ? 0 : overBoard ? 0.62 + Math.random() * 0.12 : 0.56) * speedFactor,
        // When NOT chased, adorable mid-board sniff pause; when chased, dash right across!
        pauseAfter: !this.isChaseRun && idx === 3 ? 0.95 : 0.04,
      };
    });

    this.hopIndex = 1;
    this.hopElapsed = 0;
    this.pausing = false;
    this.pauseElapsed = 0;
    this.active = true;

    const first = this.waypoints[0];
    const second = this.waypoints[1];
    this.root.position.set(first.x, first.y, first.z);
    this.yaw = Math.atan2(second.x - first.x, second.z - first.z);
    this.targetYaw = this.yaw;
    this.foxYaw = this.yaw;
    this.root.rotation.y = this.yaw;
    this.root.visible = true;
  }

  public setVisible(visible: boolean): void {
    if (!visible) {
      this.root.visible = false;
      this.foxRoot.visible = false;
    } else if (this.active) {
      this.root.visible = true;
    }
  }

  private updateFox(t: number, dt: number): void {
    if (!this.foxActive) return;

    const targetT = this.runClock - WoodlandBunnyDirector.FOX_LAG_SEC;
    if (targetT < 0) {
      this.foxRoot.visible = false;
      return;
    }

    // Find bracketing trail samples
    let idx = 0;
    while (idx + 1 < this.chaseTrail.length && this.chaseTrail[idx + 1].t < targetT) {
      idx++;
    }
    if (idx >= this.chaseTrail.length - 1) {
      if (!this.active) {
        this.foxActive = false;
        this.foxRoot.visible = false;
      }
      return;
    }

    const s0 = this.chaseTrail[idx];
    const s1 = this.chaseTrail[idx + 1];
    const span = Math.max(0.0001, s1.t - s0.t);
    const alpha = Math.max(0, Math.min(1, (targetT - s0.t) / span));

    const fx = s0.x + (s1.x - s0.x) * alpha;
    const fz = s0.z + (s1.z - s0.z) * alpha;
    const groundY = this.surfaceHeightAt(fx, fz);

    if (!this.foxHeightInit) {
      this.foxY = groundY;
      this.foxHeightInit = true;
    } else {
      // Hug the ground/board smoothly with only a slight step-up spring across the rim
      this.foxY = THREE.MathUtils.damp(this.foxY, groundY, 12.0, dt);
    }

    // Sleek low running gallop stride (much lower & faster than the rabbit's high hops)
    const runPhase = t * 18.5;
    const runBounce = Math.abs(Math.sin(runPhase)) * 0.13;
    const rimDelta = Math.max(0, groundY - this.foxY);

    this.foxRoot.visible = true;
    this.foxRoot.position.set(fx, this.foxY + runBounce + rimDelta * 0.35, fz);

    // Smooth steering along the zig-zag chase path with dynamic corner banking
    const desiredYaw = s0.yaw;
    let dYaw = desiredYaw - this.foxYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    this.foxYaw += dYaw * Math.min(1, dt * 15);
    this.foxRoot.rotation.y = this.foxYaw;

    const bank = THREE.MathUtils.clamp(-dYaw * 0.42, -0.26, 0.26);
    this.foxBodyPivot.rotation.z = THREE.MathUtils.damp(this.foxBodyPivot.rotation.z, bank, 12, dt);

    // Low, stretched predatory fox gallop posture (running, not hopping!)
    const spineFlex = Math.sin(runPhase + 0.35);
    this.foxBodyPivot.rotation.x = spineFlex * 0.12 - rimDelta * 0.35;
    this.foxBodyPivot.scale.set(0.98, 0.96, 1.07 + Math.abs(spineFlex) * 0.05);
    // Head leans intently forward tracking the rabbit
    this.foxHeadPivot.rotation.x = 0.14 - spineFlex * 0.06;
    this.foxHeadPivot.rotation.y = THREE.MathUtils.clamp(dYaw * 0.5, -0.35, 0.35);
    // Bushy white-tipped tail streams nearly horizontal behind, whipping into zig-zags
    this.foxTailPivot.rotation.x = -0.14 + Math.sin(runPhase * 0.5) * 0.05;
    this.foxTailPivot.rotation.y = Math.sin(t * 14.0) * 0.34 - bank * 1.4;

    // Crisp staggered 4-beat canine running stride
    if (this.foxLegs.length === 4) {
      this.foxLegs[0].rotation.x = Math.sin(runPhase) * 0.92;
      this.foxLegs[1].rotation.x = Math.sin(runPhase + 0.55) * 0.92;
      this.foxLegs[2].rotation.x = Math.sin(runPhase + Math.PI) * 0.96;
      this.foxLegs[3].rotation.x = Math.sin(runPhase + Math.PI + 0.55) * 0.96;
    }
  }

  public update(t: number, dt: number): void {
    if (!this.active && !this.foxActive) {
      this.nextRunTimer -= dt;
      if (this.nextRunTimer <= 0) {
        this.launchZigZagRun();
      }
      return;
    }

    this.runClock += dt;

    if (this.active) {
      const fromWp = this.waypoints[this.hopIndex - 1];
      const toWp = this.waypoints[this.hopIndex];
      if (!fromWp || !toWp) {
        this.active = false;
        this.root.visible = false;
        this.waypoints = [];
        if (!this.foxActive) {
          this.nextRunTimer = 26 + Math.random() * 18;
        }
      } else if (this.pausing) {
        this.pauseElapsed += dt;
        // Cute sitting bunny sniff + ear wiggle + tail twitch!
        this.root.position.set(fromWp.x, fromWp.y, fromWp.z);
        this.bodyPivot.rotation.x = -0.18 + Math.sin(t * 9.5) * 0.04;
        this.bodyPivot.scale.set(1.12, 1.02, 1.06);
        this.headPivot.rotation.x = Math.sin(t * 14.0) * 0.1;
        this.headPivot.rotation.y = Math.sin(t * 5.2) * 0.28;
        this.earLPivot.rotation.x = -0.12 + Math.sin(t * 12.0) * 0.18;
        this.earRPivot.rotation.x = -0.1 + Math.cos(t * 11.0) * 0.18;
        this.hindLPivot.rotation.x = 0.25;
        this.hindRPivot.rotation.x = 0.25;
        this.frontLPivot.rotation.x = 0.08;
        this.frontRPivot.rotation.x = 0.08;
        this.tailMesh.scale.setScalar(1.0 + Math.sin(t * 18.0) * 0.08);

        const nextAngle = Math.atan2(toWp.x - fromWp.x, toWp.z - fromWp.z);
        let dYaw = nextAngle - this.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.yaw += dYaw * Math.min(1, dt * 8.5);
        this.root.rotation.y = this.yaw;

        if (this.pauseElapsed >= fromWp.pauseAfter) {
          this.pausing = false;
          this.pauseElapsed = 0;
          this.hopElapsed = 0;
        }
      } else {
        // Active bounding diagonal hop across the board
        this.hopElapsed += dt;
        const u = Math.min(1, this.hopElapsed / Math.max(0.1, toWp.dur));
        this._from.set(fromWp.x, fromWp.y, fromWp.z);
        this._to.set(toWp.x, toWp.y, toWp.z);
        this.root.position.lerpVectors(this._from, this._to, u);
        const arc = Math.sin(u * Math.PI);
        this.root.position.y += arc * toWp.arcH;

        this.targetYaw = Math.atan2(toWp.x - fromWp.x, toWp.z - fromWp.z);
        let dYaw = this.targetYaw - this.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.yaw += dYaw * Math.min(1, dt * 14);
        this.root.rotation.y = this.yaw;

        // Expressive leap squash-and-stretch + ear lag + kicking hind legs
        const pitch = Math.cos(u * Math.PI) * -0.44;
        this.bodyPivot.rotation.x = pitch;
        const stretch = 1.0 + arc * 0.14;
        this.bodyPivot.scale.set(
          1.08 / Math.sqrt(stretch),
          1.08 * (0.94 + arc * 0.12),
          1.08 * stretch
        );

        this.headPivot.rotation.x = -pitch * 0.35;
        this.headPivot.rotation.y = 0;
        // Ears stream even flatter back when running from the fox!
        const earBack = (this.isChaseRun ? -0.45 : -0.25) - arc * 0.72;
        this.earLPivot.rotation.x = earBack;
        this.earRPivot.rotation.x = earBack - 0.06;

        const legKick = Math.sin(u * Math.PI) * 0.85;
        this.hindLPivot.rotation.x = legKick;
        this.hindRPivot.rotation.x = legKick;
        this.frontLPivot.rotation.x = -0.55 + u * 0.85;
        this.frontRPivot.rotation.x = -0.55 + u * 0.85;
        this.tailMesh.scale.setScalar(1.0);

        if (this.isChaseRun) {
          this.chaseTrail.push({
            t: this.runClock,
            x: this.root.position.x,
            y: this.root.position.y,
            z: this.root.position.z,
            yaw: this.yaw,
            arc,
          });
        }

        if (u >= 1) {
          if (this.root.visible) {
            this.onHopLand?.(toWp.y > 0, this.isChaseRun);
          }
          this.hopIndex++;
          if (this.hopIndex >= this.waypoints.length) {
            this.active = false;
            this.root.visible = false;
            this.waypoints = [];
            if (!this.foxActive) {
              this.nextRunTimer = 26 + Math.random() * 18;
            }
          } else {
            this.hopElapsed = 0;
            if (toWp.pauseAfter > 0) {
              this.pausing = true;
              this.pauseElapsed = 0;
            }
          }
        }
      }
    }

    if (this.foxActive) {
      this.updateFox(t, dt);
      if (!this.foxActive && !this.active) {
        this.chaseTrail = [];
        this.nextRunTimer = 26 + Math.random() * 18;
      }
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    this.root.parent?.remove(this.root);
    this.foxRoot.parent?.remove(this.foxRoot);
  }
}
