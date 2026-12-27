import * as THREE from 'three';
import { GROUND_Y } from './constants.ts';

type WormPhase =
  | 'waiting'
  | 'emerging'
  | 'crawling'
  | 'burrowing'
  | 'bird-swoop'
  | 'bird-grab'
  | 'bird-carry';

/**
 * Pure imperative Three.js director for an articulated earthworm that emerges
 * from the mossy green clearing surrounding the gameboard, crawls with realistic
 * peristaltic inching waves, and either burrows back underground or is occasionally
 * swooped up and carried away by a red-breasted robin.
 */
export class WormBirdDirector {
  private readonly group = new THREE.Group();
  private readonly wormGroup = new THREE.Group();
  private readonly wormSegs: THREE.Mesh[] = [];
  private readonly birdGroup = new THREE.Group();
  private readonly wingLPivot = new THREE.Group();
  private readonly wingRPivot = new THREE.Group();
  private readonly beakPivot = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly allowShadows: boolean;

  private visible = true;
  private phase: WormPhase = 'waiting';
  private phaseTimer = 16.0; // First playful worm appears ~16s in
  private visitCount = 0;

  private wormX = 5.4;
  private wormZ = 2.0;
  private crawlDirX = 1;
  private crawlDirZ = 0;
  private crawlYaw = 0;
  private crawlDist = 2.4;
  private willBeCaptured = false;
  private captureTriggerAt = 0.55;
  private crawlProgress = 0;
  private crawlDuration = 7.5;
  private waveCurve = 0.25;

  private birdStartX = 0;
  private birdStartY = 6.5;
  private birdStartZ = 0;
  private birdExitX = 0;
  private birdExitZ = 0;
  private grabX = 0;
  private grabZ = 0;

  private onBirdChirp: (() => void) | null = null;

  private static readonly SEG_COUNT = 9;
  private static readonly SEG_SPACING = 0.072;
  private static readonly EMERGE_SEC = 1.6;
  private static readonly BURROW_SEC = 1.5;
  private static readonly SWOOP_SEC = 0.92;
  private static readonly GRAB_HOLD_SEC = 0.34;
  private static readonly CARRY_SEC = 1.85;

  constructor(
    scene: THREE.Scene,
    isMobile: boolean,
    allowShadows: boolean,
    callbacks?: { onBirdChirp?: () => void }
  ) {
    this.allowShadows = allowShadows && !isMobile;
    this.onBirdChirp = callbacks?.onBirdChirp ?? null;

    // === 1. Segmented Articulated Earthworm ===
    const wormMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc97b74, roughness: 0.42, metalness: 0.04 })
    );
    const clitellumMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe3a89a, roughness: 0.36, metalness: 0.05 })
    );
    const segGeo = this.trackGeo(new THREE.SphereGeometry(0.044, isMobile ? 7 : 10, isMobile ? 6 : 8));

    for (let i = 0; i < WormBirdDirector.SEG_COUNT; i++) {
      const isBand = i === 2 || i === 3;
      const m = new THREE.Mesh(segGeo, isBand ? clitellumMat : wormMat);
      // Natural taper: slightly pointed head & tail, plump middle clitellum band
      const taper =
        i === 0 ? 0.72 : i === WormBirdDirector.SEG_COUNT - 1 ? 0.58 : isBand ? 1.08 : 0.94;
      m.scale.set(taper, taper * 0.86, taper * 1.18);
      m.castShadow = this.allowShadows;
      this.wormGroup.add(m);
      this.wormSegs.push(m);
    }
    this.wormGroup.visible = false;
    this.group.add(this.wormGroup);

    // === 2. Articulated Woodland Red-Breasted Robin ===
    const backMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5d4b3c, roughness: 0.85 })
    );
    const breastMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd9572b, roughness: 0.72 })
    );
    const bellyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.88 })
    );
    const beakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2b241d, roughness: 0.42 })
    );
    const wingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b3c30, roughness: 0.82 })
    );

    // Torso (+Z forward)
    const bTorsoGeo = this.trackGeo(new THREE.SphereGeometry(0.145, 10, 8));
    const bTorso = new THREE.Mesh(bTorsoGeo, backMat);
    bTorso.scale.set(0.86, 0.84, 1.38);
    bTorso.castShadow = this.allowShadows;
    this.birdGroup.add(bTorso);

    // Warm orange-red robin breast
    const bBreastGeo = this.trackGeo(new THREE.SphereGeometry(0.115, 9, 7));
    const bBreast = new THREE.Mesh(bBreastGeo, breastMat);
    bBreast.position.set(0, -0.02, 0.08);
    bBreast.scale.set(0.88, 0.92, 0.96);
    this.birdGroup.add(bBreast);

    // Soft pale lower belly
    const bBellyGeo = this.trackGeo(new THREE.SphereGeometry(0.095, 8, 6));
    const bBelly = new THREE.Mesh(bBellyGeo, bellyMat);
    bBelly.position.set(0, -0.055, -0.04);
    bBelly.scale.set(0.88, 0.7, 1.05);
    this.birdGroup.add(bBelly);

    // Cute rounded head & dark eyes
    const bHeadGeo = this.trackGeo(new THREE.SphereGeometry(0.095, 9, 8));
    const bHead = new THREE.Mesh(bHeadGeo, backMat);
    bHead.position.set(0, 0.085, 0.16);
    this.birdGroup.add(bHead);

    const bEyeGeo = this.trackGeo(new THREE.SphereGeometry(0.014, 6, 5));
    const eyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x111111 }));
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(bEyeGeo, eyeMat);
      eye.position.set(sx * 0.062, 0.105, 0.215);
      this.birdGroup.add(eye);
    }

    // Tapered beak
    this.beakPivot.position.set(0, 0.075, 0.245);
    const beakGeo = this.trackGeo(new THREE.ConeGeometry(0.024, 0.095, 6));
    beakGeo.rotateX(Math.PI / 2);
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.set(0, 0, 0.042);
    this.beakPivot.add(beak);
    this.birdGroup.add(this.beakPivot);

    // Fanned tail
    const tailGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.022, 0.24));
    const tail = new THREE.Mesh(tailGeo, wingMat);
    tail.position.set(0, 0.035, -0.24);
    tail.rotation.x = 0.22;
    this.birdGroup.add(tail);

    // Articulated flapping wings
    const wingGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.024, 0.16));
    const buildWing = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx * 0.11, 0.05, 0.02);
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.position.set(sx * 0.15, 0, -0.02);
      wing.rotation.y = sx * -0.2;
      wing.castShadow = this.allowShadows;
      pivot.add(wing);
      this.birdGroup.add(pivot);
    };
    buildWing(this.wingLPivot, -1);
    buildWing(this.wingRPivot, 1);

    this.birdGroup.visible = false;
    this.group.add(this.birdGroup);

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

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.group.visible = visible;
  }

  private startEpisode(): void {
    this.visitCount++;
    // Pick scenic green meadow spots around the board edge, safely away from
    // Snow White (back center -Z) and the cottage/outhouse structures
    const candidates: Array<[number, number, number]> = [
      [5.35, 1.85, 0.2],
      [-5.4, 2.05, -0.15],
      [4.95, 3.35, 0.6],
      [-4.9, 3.1, -0.6],
      [5.8, -0.8, 0.3],
      [-5.75, -0.95, -0.2],
      [2.8, 5.15, 0.05],
      [-2.75, 5.2, -0.05],
    ];
    const [cx, cz] = candidates[Math.floor(Math.random() * candidates.length)];
    this.wormX = cx + (Math.random() - 0.5) * 0.45;
    this.wormZ = cz + (Math.random() - 0.5) * 0.45;

    // Crawl roughly tangential along the grassy ring around the board
    const tangentAng = Math.atan2(this.wormZ, this.wormX) + (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.48);
    this.crawlDirX = Math.cos(tangentAng);
    this.crawlDirZ = Math.sin(tangentAng);
    this.crawlYaw = Math.atan2(this.crawlDirX, this.crawlDirZ);
    this.crawlDist = 1.9 + Math.random() * 1.1;
    this.crawlDuration = 6.8 + Math.random() * 2.2;
    this.crawlProgress = 0;
    this.waveCurve = (Math.random() < 0.5 ? 1 : -1) * (0.22 + Math.random() * 0.2);

    // ~45% chance a robin swoops in to catch the worm (2nd visit always shows it off!)
    this.willBeCaptured = this.visitCount === 2 || Math.random() < 0.45;
    this.captureTriggerAt = 0.42 + Math.random() * 0.24;

    this.wormGroup.visible = true;
    this.birdGroup.visible = false;
    this.wormGroup.position.set(this.wormX, GROUND_Y + 0.018, this.wormZ);
    this.wormGroup.rotation.set(0, this.crawlYaw, 0);
    this.poseWorm(0, 0, true);

    this.phase = 'emerging';
    this.phaseTimer = 0;
  }

  /** Poses the 9 worm segments with realistic peristaltic inching & lateral S-curve. */
  private poseWorm(t: number, emergeAmount: number, dangling = false): void {
    const count = WormBirdDirector.SEG_COUNT;
    const sp = WormBirdDirector.SEG_SPACING;
    for (let i = 0; i < count; i++) {
      const seg = this.wormSegs[i];
      const u = i / (count - 1); // 0 = head, 1 = tail
      if (dangling) {
        // Wriggling helplessly while carried from the robin's beak
        const drop = i * sp * 0.92;
        const wiggleX = Math.sin(t * 22 + i * 0.85) * (0.018 + u * 0.045);
        const wiggleZ = Math.cos(t * 19 + i * 0.92) * (0.014 + u * 0.032);
        seg.position.set(wiggleX, -drop, wiggleZ);
      } else {
        // Realistic accordion wave: slight vertical arch & forward-back compression
        const wave = Math.sin(t * 6.2 - i * 0.75);
        const inchArch = Math.max(0, wave) * 0.046 * emergeAmount;
        const swayX = Math.sin(t * 2.8 - i * 0.55) * 0.032 * emergeAmount;
        const z = -i * sp * (0.86 + 0.14 * Math.cos(t * 6.2 - i * 0.75));
        const y = -0.095 * (1 - emergeAmount) + inchArch + 0.018;
        seg.position.set(swayX, y, z);
      }
    }
  }

  public update(t: number, dt: number): void {
    if (!this.visible) return;

    if (this.phase === 'waiting') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.startEpisode();
      }
      return;
    }

    this.phaseTimer += dt;

    if (this.phase === 'emerging') {
      const u = Math.min(1, this.phaseTimer / WormBirdDirector.EMERGE_SEC);
      const ease = u * u * (3 - 2 * u);
      this.wormGroup.position.set(this.wormX, GROUND_Y + 0.02, this.wormZ);
      this.wormGroup.rotation.set(0, this.crawlYaw, 0);
      this.poseWorm(t, ease, false);
      if (u >= 1) {
        this.phase = 'crawling';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'crawling') {
      this.crawlProgress += dt / this.crawlDuration;
      const p = Math.min(1, this.crawlProgress);
      const pulse = Math.sin(t * 6.2) * 0.5 + 0.5;
      const dist = p * this.crawlDist + pulse * 0.02;
      const curveOff = Math.sin(p * Math.PI) * this.waveCurve;
      const perpX = -this.crawlDirZ;
      const perpZ = this.crawlDirX;

      const x = this.wormX + this.crawlDirX * dist + perpX * curveOff;
      const z = this.wormZ + this.crawlDirZ * dist + perpZ * curveOff;
      const turnSlope = Math.cos(p * Math.PI) * this.waveCurve * 0.45;
      this.wormGroup.position.set(x, GROUND_Y + 0.02, z);
      this.wormGroup.rotation.set(0, this.crawlYaw + turnSlope, 0);
      this.poseWorm(t, 1, false);

      if (this.willBeCaptured && p >= this.captureTriggerAt) {
        // Cue the woodland robin swooping down from a nearby tree!
        this.grabX = x;
        this.grabZ = z;
        const approachAng = Math.atan2(z, x) + (Math.random() - 0.5) * 0.9;
        this.birdStartX = x + Math.cos(approachAng) * 6.2;
        this.birdStartY = 6.2;
        this.birdStartZ = z + Math.sin(approachAng) * 6.2;
        this.birdExitX = x - Math.cos(approachAng) * 7.5;
        this.birdExitZ = z - Math.sin(approachAng) * 7.5;
        this.birdGroup.position.set(this.birdStartX, this.birdStartY, this.birdStartZ);
        this.birdGroup.visible = true;
        this.phase = 'bird-swoop';
        this.phaseTimer = 0;
        this.onBirdChirp?.();
      } else if (p >= 1) {
        this.wormX = x;
        this.wormZ = z;
        this.phase = 'burrowing';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'burrowing') {
      const u = Math.min(1, this.phaseTimer / WormBirdDirector.BURROW_SEC);
      const remain = 1 - u * u * (3 - 2 * u);
      this.poseWorm(t, remain, false);
      if (u >= 1) {
        this.wormGroup.visible = false;
        this.phase = 'waiting';
        this.phaseTimer = 18 + Math.random() * 18;
      }
    } else if (this.phase === 'bird-swoop') {
      const u = Math.min(1, this.phaseTimer / WormBirdDirector.SWOOP_SEC);
      const ease = 1 - Math.pow(1 - u, 2.2);
      const bx = THREE.MathUtils.lerp(this.birdStartX, this.grabX, ease);
      const bz = THREE.MathUtils.lerp(this.birdStartZ, this.grabZ, ease);
      const by = THREE.MathUtils.lerp(this.birdStartY, GROUND_Y + 0.16, ease * ease);
      const yaw = Math.atan2(this.grabX - this.birdStartX, this.grabZ - this.birdStartZ);
      this.birdGroup.position.set(bx, by, bz);
      this.birdGroup.rotation.set(0.38 * (1 - u), yaw, 0);
      const flap = Math.sin(t * 28) * (0.45 + 0.45 * u);
      this.wingLPivot.rotation.z = flap;
      this.wingRPivot.rotation.z = -flap;
      // Keep worm wriggling nervously right before snatch!
      this.poseWorm(t * 1.4, 1, false);
      if (u >= 1) {
        this.phase = 'bird-grab';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'bird-grab') {
      const u = Math.min(1, this.phaseTimer / WormBirdDirector.GRAB_HOLD_SEC);
      const hop = Math.sin(u * Math.PI) * 0.1;
      const yaw = Math.atan2(this.birdExitX - this.grabX, this.birdExitZ - this.grabZ);
      this.birdGroup.position.set(this.grabX, GROUND_Y + 0.16 + hop, this.grabZ);
      this.birdGroup.rotation.set(-0.22 * Math.sin(u * Math.PI), yaw, 0);
      this.wingLPivot.rotation.z = Math.sin(t * 32) * 0.7;
      this.wingRPivot.rotation.z = -Math.sin(t * 32) * 0.7;
      // Lift worm right into the robin's beak
      const beakX = this.grabX + Math.sin(yaw) * 0.28;
      const beakZ = this.grabZ + Math.cos(yaw) * 0.28;
      this.wormGroup.position.set(beakX, GROUND_Y + 0.24 + hop, beakZ);
      this.wormGroup.rotation.set(0, yaw, 0);
      this.poseWorm(t, 1, true);
      if (u >= 1) {
        this.phase = 'bird-carry';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'bird-carry') {
      const u = Math.min(1, this.phaseTimer / WormBirdDirector.CARRY_SEC);
      const liftEase = u * u;
      const bx = THREE.MathUtils.lerp(this.grabX, this.birdExitX, u);
      const bz = THREE.MathUtils.lerp(this.grabZ, this.birdExitZ, u);
      const by = GROUND_Y + 0.22 + liftEase * 7.2;
      const yaw = Math.atan2(this.birdExitX - this.grabX, this.birdExitZ - this.grabZ);
      this.birdGroup.position.set(bx, by, bz);
      this.birdGroup.rotation.set(-0.32 * (1 - u * 0.4), yaw, Math.sin(t * 5) * 0.08);
      const flap = Math.sin(t * 25) * 0.85;
      this.wingLPivot.rotation.z = flap;
      this.wingRPivot.rotation.z = -flap;

      // Dangle wriggling worm cleanly from the robin's beak!
      this.wormGroup.position.set(
        bx + Math.sin(yaw) * 0.28,
        by + 0.06,
        bz + Math.cos(yaw) * 0.28
      );
      this.wormGroup.rotation.set(0, yaw, 0);
      this.poseWorm(t, 1, true);

      if (u >= 1) {
        this.birdGroup.visible = false;
        this.wormGroup.visible = false;
        this.phase = 'waiting';
        this.phaseTimer = 22 + Math.random() * 20;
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
