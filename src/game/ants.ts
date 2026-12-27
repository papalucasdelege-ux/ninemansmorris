import * as THREE from 'three';
import {
  BOARD_HALF_SIZE,
  BOARD_OUTER_HALF_SIZE,
  BOARD_SURFACE_Y,
  GROUND_Y,
} from './constants.ts';

interface AntLeg {
  pivot: THREE.Group;
  side: -1 | 1;
  tripod: 0 | 1; // Alternating tripod gait: group 0 vs group 1
  baseYaw: number;
}

interface AntActor {
  root: THREE.Group;
  body: THREE.Group;
  gaster: THREE.Mesh;
  leftAntenna: THREE.Group;
  rightAntenna: THREE.Group;
  legs: AntLeg[];
  active: boolean;
  /** Progress in seconds relative to wave start (negative while waiting to enter trail). */
  delay: number;
  /** Individual speed multiplier. */
  speedScale: number;
  /** Lateral scent-trail offset so multiple ants walk organically near each other. */
  lateralOffset: number;
  /** Slight per-ant body scale variance. */
  scale: number;
  /** Current distance progress along the path [0..1]. */
  u: number;
  /** Optional brief scout pause mid-board. */
  pauseAt: number;
  pauseDur: number;
  pausedSoFar: number;
  /** Gait phase accumulator. */
  gaitPhase: number;
  /** Antenna twitch phase offset. */
  antPhase: number;
  /** Slight weave phase offset. */
  weavePhase: number;
}

interface WavePath {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  /** Perpendicular curve amplitude (gentle S-curve across the board). */
  curveAmp: number;
  curveFreq: number;
  /** Unit normal perpendicular to start -> end. */
  normX: number;
  normZ: number;
  /** Total duration for a single ant at speedScale = 1 to cross the full path. */
  duration: number;
}

const MAX_ANTS = 5;
const RAIL_TOP_EXTRA = 0.05; // dark outer frame sits 0.05 above BOARD_SURFACE_Y
const _curPt = { x: 0, y: 0, z: 0 };
const _nxtPt = { x: 0, y: 0, z: 0 };

function sampleBoardHeight(
  x: number,
  z: number,
  surfaceY: number,
  hasOuterRail: boolean
): number {
  const maxCoord = Math.max(Math.abs(x), Math.abs(z));
  if (maxCoord <= BOARD_HALF_SIZE) {
    return surfaceY;
  }
  if (hasOuterRail && maxCoord <= BOARD_OUTER_HALF_SIZE + 0.02) {
    // Climb smoothly up the subtle inner step onto the rail top
    if (maxCoord <= BOARD_HALF_SIZE + 0.06) {
      const k = (maxCoord - BOARD_HALF_SIZE) / 0.06;
      return surfaceY + RAIL_TOP_EXTRA * k;
    }
    return surfaceY + RAIL_TOP_EXTRA;
  }
  const outerEdge = hasOuterRail ? BOARD_OUTER_HALF_SIZE : BOARD_HALF_SIZE;
  const edgeTopY = hasOuterRail ? surfaceY + RAIL_TOP_EXTRA : surfaceY;
  const dropSpan = 0.24;
  if (maxCoord <= outerEdge + dropSpan) {
    const k = (maxCoord - outerEdge) / dropSpan;
    const smooth = k * k * (3 - 2 * k);
    return THREE.MathUtils.lerp(edgeTopY, GROUND_Y, smooth);
  }
  return GROUND_Y;
}

/**
 * Periodic woodland ant visitors — occasionally a solo scout or a small
 * single-file trail of 1–5 articulated ants crawls up the rim, crosses the
 * wooden board with an alternating tripod gait and twitching antennae, pauses
 * briefly to inspect the wood, and descends back into the meadow.
 */
export class WoodAntDirector {
  private readonly group = new THREE.Group();
  private readonly ants: AntActor[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly isMobile: boolean;
  private visible = true;

  private waveActive = false;
  private waveElapsed = 0;
  private nextWaveAt = 12 + Math.random() * 10;
  private path: WavePath = {
    startX: -5.1,
    startZ: 0.4,
    endX: 5.1,
    endZ: -0.6,
    curveAmp: 0.45,
    curveFreq: 1.0,
    normX: 0,
    normZ: 1,
    duration: 14,
  };

  constructor(scene: THREE.Scene, isMobile: boolean) {
    this.isMobile = isMobile;
    this.group.name = 'WoodAnts';
    scene.add(this.group);
    this.buildColony();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private makeChitinMat(color: number, roughness: number): THREE.Material {
    if (this.isMobile) {
      return this.trackMat(
        new THREE.MeshStandardMaterial({
          color,
          roughness: Math.min(0.65, roughness + 0.14),
          metalness: 0.08,
        })
      );
    }
    return this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness,
        metalness: 0.06,
        clearcoat: 0.72,
        clearcoatRoughness: 0.22,
      })
    );
  }

  private buildColony(): void {
    // Cached shared materials & geometries across all ants
    const headMat = this.makeChitinMat(0x1f120a, 0.34);
    const thoraxMat = this.makeChitinMat(0x4a2410, 0.38); // warm chestnut wood-ant tint for crisp readability
    const gasterMat = this.makeChitinMat(0x180d07, 0.28);
    const legMat = this.makeChitinMat(0x3a1c0d, 0.45);
    const eyeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.18, metalness: 0.2 })
    );

    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 10, 8));
    headGeo.scale(0.95, 0.85, 1.08);
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.009, 6, 5));
    const mandibleGeo = this.trackGeo(new THREE.ConeGeometry(0.007, 0.022, 5));
    const antSegGeo = this.trackGeo(new THREE.CylinderGeometry(0.0028, 0.0036, 0.042, 5));
    const antTipGeo = this.trackGeo(new THREE.CylinderGeometry(0.0022, 0.0028, 0.036, 5));

    const thoraxFrontGeo = this.trackGeo(new THREE.SphereGeometry(0.024, 10, 8));
    thoraxFrontGeo.scale(0.86, 0.84, 1.32);
    const thoraxBackGeo = this.trackGeo(new THREE.SphereGeometry(0.016, 8, 6));
    thoraxBackGeo.scale(0.82, 0.8, 1.15);
    const petioleGeo = this.trackGeo(new THREE.SphereGeometry(0.011, 7, 6));
    const gasterGeo = this.trackGeo(new THREE.SphereGeometry(0.044, 12, 10));
    gasterGeo.scale(0.92, 0.86, 1.34);

    // Tapered leg femur + tibia segment
    const femurGeo = this.trackGeo(new THREE.CylinderGeometry(0.0042, 0.0032, 0.056, 5));
    const tibiaGeo = this.trackGeo(new THREE.CylinderGeometry(0.003, 0.0018, 0.068, 5));

    const castShadow = !this.isMobile;

    for (let i = 0; i < MAX_ANTS; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const body = new THREE.Group();
      // Ground clearance matched to leg tip reach so feet rest flush on the wood
      body.position.y = 0.056;
      root.add(body);

      // Thorax (central anchor facing +Z)
      const thoraxFront = new THREE.Mesh(thoraxFrontGeo, thoraxMat);
      thoraxFront.position.set(0, 0.002, 0.018);
      thoraxFront.castShadow = castShadow;
      body.add(thoraxFront);

      const thoraxBack = new THREE.Mesh(thoraxBackGeo, thoraxMat);
      thoraxBack.position.set(0, -0.002, -0.022);
      thoraxBack.castShadow = castShadow;
      body.add(thoraxBack);

      // Waist node (petiole)
      const petiole = new THREE.Mesh(petioleGeo, thoraxMat);
      petiole.position.set(0, 0.002, -0.048);
      body.add(petiole);

      // Glossy teardrop gaster (abdomen)
      const gaster = new THREE.Mesh(gasterGeo, gasterMat);
      gaster.position.set(0, 0.006, -0.104);
      gaster.rotation.x = -0.12;
      gaster.castShadow = castShadow;
      body.add(gaster);

      // Head + eyes + mandibles
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(0, 0.005, 0.072);
      head.rotation.x = 0.14;
      head.castShadow = castShadow;
      body.add(head);

      const lEye = new THREE.Mesh(eyeGeo, eyeMat);
      lEye.position.set(-0.022, 0.009, 0.012);
      head.add(lEye);
      const rEye = new THREE.Mesh(eyeGeo, eyeMat);
      rEye.position.set(0.022, 0.009, 0.012);
      head.add(rEye);

      const lMandible = new THREE.Mesh(mandibleGeo, gasterMat);
      lMandible.position.set(-0.01, -0.01, 0.036);
      lMandible.rotation.set(Math.PI * 0.56, 0, -0.35);
      head.add(lMandible);
      const rMandible = new THREE.Mesh(mandibleGeo, gasterMat);
      rMandible.position.set(0.01, -0.01, 0.036);
      rMandible.rotation.set(Math.PI * 0.56, 0, 0.35);
      head.add(rMandible);

      // Elbowed antennae
      const makeAntenna = (side: -1 | 1): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.012, 0.009, 0.028);
        const scape = new THREE.Mesh(antSegGeo, legMat);
        scape.position.set(side * 0.013, 0.012, 0.013);
        scape.rotation.set(0.72, 0, -side * 0.58);
        pivot.add(scape);
        const funiculus = new THREE.Mesh(antTipGeo, legMat);
        funiculus.position.set(side * 0.029, 0.014, 0.035);
        funiculus.rotation.set(1.38, 0, -side * 0.28);
        pivot.add(funiculus);
        head.add(pivot);
        return pivot;
      };
      const leftAntenna = makeAntenna(-1);
      const rightAntenna = makeAntenna(1);

      // 6 articulated legs in alternating tripod groups
      const legConfigs: ReadonlyArray<{
        side: -1 | 1;
        attachZ: number;
        baseYaw: number;
        tripod: 0 | 1;
      }> = [
        { side: -1, attachZ: 0.032, baseYaw: 0.58, tripod: 0 }, // front-left
        { side: 1, attachZ: 0.032, baseYaw: -0.58, tripod: 1 }, // front-right
        { side: -1, attachZ: 0.002, baseYaw: 0.0, tripod: 1 },  // mid-left
        { side: 1, attachZ: 0.002, baseYaw: 0.0, tripod: 0 },   // mid-right
        { side: -1, attachZ: -0.026, baseYaw: -0.62, tripod: 0 }, // rear-left
        { side: 1, attachZ: -0.026, baseYaw: 0.62, tripod: 1 },   // rear-right
      ];

      const legs: AntLeg[] = [];
      for (const cfg of legConfigs) {
        const pivot = new THREE.Group();
        pivot.position.set(cfg.side * 0.018, -0.006, cfg.attachZ);
        pivot.rotation.y = cfg.baseYaw;

        const femur = new THREE.Mesh(femurGeo, legMat);
        femur.position.set(cfg.side * 0.024, 0.004, 0);
        femur.rotation.z = -cfg.side * 1.28;
        pivot.add(femur);

        const tibia = new THREE.Mesh(tibiaGeo, legMat);
        tibia.position.set(cfg.side * 0.058, -0.019, 0);
        tibia.rotation.z = -cfg.side * 0.34;
        pivot.add(tibia);

        body.add(pivot);
        legs.push({
          pivot,
          side: cfg.side,
          tripod: cfg.tripod,
          baseYaw: cfg.baseYaw,
        });
      }

      this.group.add(root);
      this.ants.push({
        root,
        body,
        gaster,
        leftAntenna,
        rightAntenna,
        legs,
        active: false,
        delay: 0,
        speedScale: 1,
        lateralOffset: 0,
        scale: 1,
        u: 0,
        pauseAt: -1,
        pauseDur: 0,
        pausedSoFar: 0,
        gaitPhase: i * 1.7,
        antPhase: i * 2.3,
        weavePhase: i * 1.1,
      });
    }
  }

  private spawnWave(): void {
    // Pick an entry side (0: left, 1: right, 2: back, 3: front) and cross toward opposite side
    const side = Math.floor(Math.random() * 4);
    const margin = BOARD_OUTER_HALF_SIZE + 0.55;
    const laneA = (Math.random() * 2 - 1) * 3.1;
    const laneB = (Math.random() * 2 - 1) * 3.1;

    let sx = 0;
    let sz = 0;
    let ex = 0;
    let ez = 0;
    if (side === 0) {
      sx = -margin;
      sz = laneA;
      ex = margin;
      ez = laneB;
    } else if (side === 1) {
      sx = margin;
      sz = laneA;
      ex = -margin;
      ez = laneB;
    } else if (side === 2) {
      sx = laneA;
      sz = -margin;
      ex = laneB;
      ez = margin;
    } else {
      sx = laneA;
      sz = margin;
      ex = laneB;
      ez = -margin;
    }

    const dx = ex - sx;
    const dz = ez - sz;
    const len = Math.hypot(dx, dz) || 1;
    this.path = {
      startX: sx,
      startZ: sz,
      endX: ex,
      endZ: ez,
      curveAmp: (Math.random() * 2 - 1) * 0.72,
      curveFreq: 0.9 + Math.random() * 0.85,
      normX: -dz / len,
      normZ: dx / len,
      duration: 13.5 + Math.random() * 5.0,
    };

    // 1 ant (~30%), 2–3 ants (~45%), or lively 4–5 ant trail (~25%)
    const roll = Math.random();
    const count = roll < 0.3 ? 1 : roll < 0.75 ? 2 + Math.floor(Math.random() * 2) : 4 + Math.floor(Math.random() * 2);

    for (let i = 0; i < MAX_ANTS; i++) {
      const ant = this.ants[i];
      if (i < count) {
        ant.active = true;
        ant.delay = i * (0.95 + Math.random() * 0.65);
        ant.speedScale = 0.92 + Math.random() * 0.18;
        ant.lateralOffset = i === 0 ? 0 : (Math.random() * 2 - 1) * 0.14;
        ant.scale = 1.05 + Math.random() * 0.25; // slightly heroic fairy-tale scale for clear board readability
        ant.u = 0;
        // Occasional scout pause mid-board on some ants
        if (Math.random() < 0.55) {
          ant.pauseAt = 0.3 + Math.random() * 0.38;
          ant.pauseDur = 0.32 + Math.random() * 0.45;
        } else {
          ant.pauseAt = -1;
          ant.pauseDur = 0;
        }
        ant.pausedSoFar = 0;
        ant.root.scale.setScalar(ant.scale);
        ant.root.visible = false; // turns visible once delay passes
      } else {
        ant.active = false;
        ant.root.visible = false;
      }
    }

    this.waveActive = true;
    this.waveElapsed = 0;
  }

  private samplePathPoint(
    u: number,
    lateralOffset: number,
    weavePhase: number,
    surfaceY: number,
    hasOuterRail: boolean,
    out: { x: number; y: number; z: number }
  ): void {
    const p = this.path;
    const baseX = THREE.MathUtils.lerp(p.startX, p.endX, u);
    const baseZ = THREE.MathUtils.lerp(p.startZ, p.endZ, u);
    const curveEnv = Math.sin(u * Math.PI);
    const sCurve = Math.sin(u * Math.PI * 2 * p.curveFreq) * p.curveAmp * curveEnv;
    const microWeave = Math.sin(u * 26 + weavePhase) * 0.045 * curveEnv;
    const offset = sCurve + lateralOffset + microWeave;
    const x = baseX + p.normX * offset;
    const z = baseZ + p.normZ * offset;
    out.x = x;
    out.z = z;
    out.y = sampleBoardHeight(x, z, surfaceY, hasOuterRail);
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    this.group.visible = show;
    if (!show) {
      this.waveActive = false;
      for (const ant of this.ants) {
        ant.active = false;
        ant.root.visible = false;
      }
    }
  }

  public update(
    t: number,
    dt: number,
    surfaceY = BOARD_SURFACE_Y,
    hasOuterRail = true
  ): void {
    if (!this.visible) return;
    if (!this.waveActive) {
      if (t >= this.nextWaveAt) {
        this.spawnWave();
      } else {
        return;
      }
    }

    this.waveElapsed += dt;
    let anyRemaining = false;

    for (let i = 0; i < MAX_ANTS; i++) {
      const ant = this.ants[i];
      if (!ant.active) continue;

      if (this.waveElapsed < ant.delay) {
        anyRemaining = true;
        continue;
      }

      let isPaused = false;
      if (
        ant.pauseAt > 0 &&
        ant.u >= ant.pauseAt &&
        ant.pausedSoFar < ant.pauseDur
      ) {
        ant.pausedSoFar += dt;
        isPaused = true;
      } else {
        ant.u += (dt * ant.speedScale) / this.path.duration;
      }

      if (ant.u >= 1.0) {
        ant.active = false;
        ant.root.visible = false;
        continue;
      }

      anyRemaining = true;
      ant.root.visible = true;

      this.samplePathPoint(
        ant.u,
        ant.lateralOffset,
        ant.weavePhase,
        surfaceY,
        hasOuterRail,
        _curPt
      );
      const aheadU = Math.min(1.0, ant.u + 0.018);
      this.samplePathPoint(
        aheadU,
        ant.lateralOffset,
        ant.weavePhase,
        surfaceY,
        hasOuterRail,
        _nxtPt
      );

      ant.root.position.set(_curPt.x, _curPt.y, _curPt.z);

      const dx = _nxtPt.x - _curPt.x;
      const dy = _nxtPt.y - _curPt.y;
      const dz = _nxtPt.z - _curPt.z;
      const horiz = Math.hypot(dx, dz) || 0.0001;
      ant.root.rotation.y = Math.atan2(dx, dz);
      // Pitch cleanly when climbing up or down the board edge & rail
      ant.root.rotation.x = -Math.atan2(dy, horiz);

      // Gait & subtle abdomen bobbing
      if (!isPaused) {
        ant.gaitPhase += dt * 36.0 * ant.speedScale;
        ant.body.position.y = 0.056 + Math.abs(Math.sin(ant.gaitPhase)) * 0.004;
        ant.gaster.rotation.x = -0.12 + Math.sin(ant.gaitPhase * 0.5) * 0.06;
      } else {
        ant.body.position.y = 0.055;
      }

      for (let j = 0; j < ant.legs.length; j++) {
        const leg = ant.legs[j];
        const phase = ant.gaitPhase + (leg.tripod === 0 ? 0 : Math.PI);
        const swing = isPaused ? 0 : Math.sin(phase) * 0.34;
        const lift = isPaused ? 0 : Math.max(0, Math.cos(phase)) * 0.14;
        leg.pivot.rotation.y = leg.baseYaw + leg.side * swing;
        leg.pivot.rotation.z = leg.side * lift;
      }

      // Lively twitching antennae (extra curious sweeping while paused!)
      const antFreq = isPaused ? 18.0 : 9.5;
      const antAmp = isPaused ? 0.36 : 0.18;
      ant.leftAntenna.rotation.y = Math.sin(t * antFreq + ant.antPhase) * antAmp;
      ant.leftAntenna.rotation.x = Math.cos(t * (antFreq * 0.7) + ant.antPhase) * (antAmp * 0.65);
      ant.rightAntenna.rotation.y = -Math.sin(t * (antFreq * 1.12) + ant.antPhase + 1.1) * antAmp;
      ant.rightAntenna.rotation.x =
        Math.cos(t * (antFreq * 0.78) + ant.antPhase + 0.8) * (antAmp * 0.65);
    }

    if (!anyRemaining) {
      this.waveActive = false;
      this.nextWaveAt = t + 28 + Math.random() * 27;
    }
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.ants.length = 0;
  }
}
