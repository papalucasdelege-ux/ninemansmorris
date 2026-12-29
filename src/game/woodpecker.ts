import * as THREE from 'three';
import { GROUND_Y } from './constants.ts';

type WoodpeckerPhase = 'hidden' | 'arrive' | 'pause' | 'drum' | 'hitch' | 'depart';

interface BarkChip {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
}

/**
 * Pure imperative Three.js director for a Great Spotted Woodpecker that
 * periodically arrives on the vertical back-right oak trunk (`forest.ts`:
 * base [8.9, -4.95], leanTo [7.85, 5.35, -4.6], rBase 0.56), scaled
 * naturally for the viewer distance (~19.5 units), hitches upward along
 * the bark, drums/pecks with flying bark chips, and bounds away into the canopy.
 */
export class WoodpeckerDirector {
  private readonly root = new THREE.Group();
  private readonly birdGroup = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly upperBodyPivot = new THREE.Group();
  private readonly leftWingPivot = new THREE.Group();
  private readonly rightWingPivot = new THREE.Group();
  private readonly tailPivot = new THREE.Group();
  private readonly chipGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly chips: BarkChip[] = [];

  private readonly isMobile: boolean;
  private readonly enableShadows: boolean;
  private readonly onPeck: ((intensity: number, isDrum: boolean, pan: number) => void) | null;
  private readonly getCamera: (() => THREE.PerspectiveCamera | null) | null;

  // Exact matching CatmullRomCurve3 of the large left-side oak trunks in forest.ts:
  //   LeftFront (-8.75, 2.35) -> (-7.9, 5.75, 1.65), rBase 0.56 (closest foreground trunk when zoomed out!)
  //   LeftMid   (-9.2, -1.65) -> (-8.1, 5.8, -1.9), rBase 0.62 (closest visible trunk in default 16:9 view!)
  //   LeftBack  (-8.65, -5.65) -> (-7.55, 5.45, -5.25), rBase 0.58 (fallback on narrow 4:3 screens)
  private readonly leftFrontCurve: THREE.CatmullRomCurve3;
  private readonly leftMidCurve: THREE.CatmullRomCurve3;
  private readonly leftBackCurve: THREE.CatmullRomCurve3;
  private trunkCurve: THREE.CatmullRomCurve3;
  private trunkRStart = 0.62;
  private trunkREnd = 0.62 * 0.36;

  // Bold, readable scale on LeftFront / LeftMid / LeftBack trunks
  private static readonly WOODPECKER_SCALE = 1.52;

  // Right-and-slightly-forward flank normal so the woodpecker is clearly silhouetted AND faces the watcher
  private readonly flankDir = new THREE.Vector3(0.86, 0, 0.51).normalize();

  private visible = true;
  private phase: WoodpeckerPhase = 'hidden';
  private phaseStart = 0;
  private phaseDur = 0;
  private nextVisitAt = 16.0 + Math.random() * 10.0;

  private trunkU = 0.3;
  private hitchStartU = 0.3;
  private hitchEndU = 0.38;
  private boutsRemaining = 0;

  // Drum / forage peck timing
  private pecksRemaining = 0;
  private nextPeckAt = 0;
  private isDrumBout = false;
  private peckRecoil = 0;
  private headLookYaw = 0;
  private headLookTarget = 0;
  private nextLookAt = 0;

  // Reusable scratch vectors (zero per-frame allocations)
  private readonly _trunkPt = new THREE.Vector3();
  private readonly _trunkTan = new THREE.Vector3();
  private readonly _outNormal = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _basis = new THREE.Matrix4();
  private readonly _perchPos = new THREE.Vector3();
  private readonly _perchQuat = new THREE.Quaternion();
  private readonly _arriveStart = new THREE.Vector3();
  private readonly _departEnd = new THREE.Vector3();
  private readonly _flightPos = new THREE.Vector3();
  private readonly _flightDir = new THREE.Vector3();
  private readonly _flightBack = new THREE.Vector3();
  private readonly _flightRight = new THREE.Vector3();
  private readonly _flightUp = new THREE.Vector3(0, 1, 0);
  private readonly _flightQuat = new THREE.Quaternion();
  private readonly _beakImpactWorld = new THREE.Vector3();

  private readonly _departDir = new THREE.Vector3(0.88, 0.45, 0.22).normalize();
  private readonly _departWorldPos = new THREE.Vector3();
  private readonly _departNextPos = new THREE.Vector3();
  private departSpeed = 1.8;
  private departElapsed = 0;
  private departLastT = 0;

  private readonly _projVec = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    isMobile: boolean,
    enableShadows: boolean,
    callbacks?: {
      onPeck?: (intensity: number, isDrum: boolean, pan: number) => void;
      getCamera?: () => THREE.PerspectiveCamera | null;
    }
  ) {
    this.isMobile = isMobile;
    this.enableShadows = enableShadows;
    this.onPeck = callbacks?.onPeck ?? null;
    this.getCamera = callbacks?.getCamera ?? null;

    // Mirror the exact LeftFront, LeftMid & LeftBack framing oak curves from forest.ts
    const makeOakCurve = (bx: number, bz: number, lx: number, ly: number, lz: number): THREE.CatmullRomCurve3 => {
      const midX = THREE.MathUtils.lerp(bx, lx, 0.42) + 0.15;
      const midZ = THREE.MathUtils.lerp(bz, lz, 0.48) + 0.12;
      return new THREE.CatmullRomCurve3([
        new THREE.Vector3(bx, GROUND_Y - 0.15, bz),
        new THREE.Vector3(midX, ly * 0.48, midZ),
        new THREE.Vector3(lx, ly, lz),
      ]);
    };
    this.leftFrontCurve = makeOakCurve(-8.75, 2.35, -7.9, 5.75, 1.65);
    this.leftMidCurve = makeOakCurve(-9.2, -1.65, -8.1, 5.8, -1.9);
    this.leftBackCurve = makeOakCurve(-8.65, -5.65, -7.55, 5.45, -5.25);
    this.trunkCurve = this.leftMidCurve;

    this.buildWoodpecker();
    this.buildBarkChips();

    this.birdGroup.scale.setScalar(WoodpeckerDirector.WOODPECKER_SCALE);
    this.birdGroup.visible = false;

    this.root.add(this.birdGroup, this.chipGroup);
    scene.add(this.root);
  }

  private mat(color: number, roughness = 0.85, metalness = 0.02): THREE.Material {
    const m = this.isMobile
      ? new THREE.MeshStandardMaterial({ color, roughness, metalness })
      : new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: 0.08, clearcoatRoughness: 0.65 });
    this.materials.push(m);
    return m;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private addShadow(mesh: THREE.Mesh): THREE.Mesh {
    mesh.castShadow = this.enableShadows;
    mesh.receiveShadow = this.enableShadows;
    return mesh;
  }

  private buildWoodpecker(): void {
    // Great Spotted Woodpecker (Dendrocopos major) crisp storybook palette
    const blackMat = this.mat(0x16181f, 0.58);
    const whiteMat = this.mat(0xfaf6ee, 0.76);
    const creamMat = this.mat(0xf3ece0, 0.8);
    const crimsonMat = this.mat(0xe02828, 0.65);
    const beakMat = this.mat(0x454c58, 0.44, 0.18);
    const footMat = this.mat(0x5a5f68, 0.78);
    const eyeMat = this.mat(0x09090b, 0.14);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.materials.push(glintMat);

    // Local convention while clinging vertically to the trunk:
    //   +Y = up along the trunk
    //   +Z = outward away from the bark (belly faces -Z toward the trunk!)
    //   -Z = toward the oak bark surface (feet & beak point toward -Z)
    this.upperBodyPivot.position.set(0, 0, 0.01);
    this.birdGroup.add(this.upperBodyPivot);

    // Slender vertical torso: pale buff breast facing bark (-Z) & glossy black mantle facing out (+Z)
    const torso = this.addShadow(
      new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.115, 14, 12)), creamMat)
    );
    torso.scale.set(0.84, 1.56, 0.78);
    torso.position.set(0, 0.16, 0.015);
    this.upperBodyPivot.add(torso);

    const mantle = this.addShadow(
      new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.118, 14, 12)), blackMat)
    );
    mantle.scale.set(0.84, 1.48, 0.68);
    mantle.position.set(0, 0.175, 0.045);
    this.upperBodyPivot.add(mantle);

    // Crisp crimson undertail patch (classic Great Spotted Woodpecker diagnostic mark!)
    const vent = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.068, 10, 8)),
      crimsonMat
    );
    vent.scale.set(0.82, 0.9, 0.78);
    vent.position.set(0, 0.005, 0.02);
    this.upperBodyPivot.add(vent);

    // Head pivot positioned cleanly atop shoulders for crisp rapid pecking swings
    this.headPivot.position.set(0, 0.34, 0.01);
    this.upperBodyPivot.add(this.headPivot);

    const cranium = this.addShadow(
      new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.092, 14, 10)), whiteMat)
    );
    cranium.scale.set(0.86, 0.96, 1.04);
    cranium.position.set(0, 0.072, -0.022);
    this.headPivot.add(cranium);

    // Black forehead & crown cap
    const crown = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.088, 12, 8)),
      blackMat
    );
    crown.scale.set(0.85, 0.62, 0.96);
    crown.position.set(0, 0.122, -0.015);
    this.headPivot.add(crown);

    // Vivid crimson male nape patch on the back of the head (super visible from the clearing!)
    const nape = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.056, 10, 8)),
      crimsonMat
    );
    nape.scale.set(0.86, 0.85, 0.88);
    nape.position.set(0, 0.098, 0.056);
    this.headPivot.add(nape);

    // Bold black malar/collar stripes framing bright white cheeks
    for (const sx of [-1, 1]) {
      const collar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.022, 0.11, 0.09)),
        blackMat
      );
      collar.position.set(sx * 0.072, 0.048, 0.018);
      collar.rotation.x = 0.28;
      this.headPivot.add(collar);

      const eye = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.017, 8, 8)), eyeMat);
      eye.position.set(sx * 0.068, 0.09, -0.062);
      const glint = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.006, 6, 6)), glintMat);
      glint.position.set(sx * 0.074, 0.096, -0.075);
      this.headPivot.add(eye, glint);
    }

    // Strong dark slate chisel-beak pointing directly toward the oak bark (-Z)
    const beak = this.addShadow(
      new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.024, 0.145, 7)), beakMat)
    );
    beak.rotation.x = -Math.PI * 0.5 + 0.06;
    beak.position.set(0, 0.074, -0.162);
    this.headPivot.add(beak);

    // Articulated pied wings (bold white shoulder ovals pop clearly against the oak!)
    const wingGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
    const patchGeo = this.trackGeo(new THREE.SphereGeometry(0.058, 10, 8));
    const tipGeo = this.trackGeo(new THREE.ConeGeometry(0.058, 0.24, 7));

    const buildWing = (sx: -1 | 1, pivot: THREE.Group): void => {
      pivot.position.set(sx * 0.09, 0.25, 0.045);

      const wing = this.addShadow(new THREE.Mesh(wingGeo, blackMat));
      wing.scale.set(0.38, 1.38, 0.72);
      wing.position.set(sx * 0.015, -0.11, 0.015);
      pivot.add(wing);

      const whitePatch = new THREE.Mesh(patchGeo, whiteMat);
      whitePatch.scale.set(0.45, 1.32, 0.85);
      whitePatch.position.set(sx * 0.036, -0.075, 0.025);
      pivot.add(whitePatch);

      // Subtle white wing-bar spots
      for (let i = 0; i < 3; i++) {
        const bar = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.016, 0.014, 0.055)),
          whiteMat
        );
        bar.position.set(sx * 0.048, -0.165 - i * 0.035, 0.018);
        pivot.add(bar);
      }

      const tip = this.addShadow(new THREE.Mesh(tipGeo, blackMat));
      tip.scale.set(0.4, 1.0, 0.75);
      tip.rotation.x = Math.PI;
      tip.position.set(sx * 0.015, -0.255, 0.02);
      pivot.add(tip);

      this.upperBodyPivot.add(pivot);
    };
    buildWing(-1, this.leftWingPivot);
    buildWing(1, this.rightWingPivot);

    // Stiff wedge-shaped black-and-white prop tail braced right against the bark below the rump
    this.tailPivot.position.set(0, -0.005, 0.012);
    this.birdGroup.add(this.tailPivot);

    const centerTail = this.addShadow(
      new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.048, 0.25, 6)), blackMat)
    );
    centerTail.scale.set(0.85, 1.0, 0.28);
    centerTail.rotation.x = Math.PI - 0.22;
    centerTail.position.set(0, -0.12, -0.022);
    this.tailPivot.add(centerTail);

    for (const sx of [-1, 1]) {
      const outerTail = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(0.034, 0.21, 5)),
        whiteMat
      );
      outerTail.scale.set(0.75, 1.0, 0.25);
      outerTail.rotation.set(Math.PI - 0.2, 0, sx * 0.14);
      outerTail.position.set(sx * 0.03, -0.1, -0.018);
      this.tailPivot.add(outerTail);
    }

    // Zygodactyl feet gripping directly into the vertical bark surface (-Z)
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.011, 0.009, 0.085, 6));
    const clawGeo = this.trackGeo(new THREE.ConeGeometry(0.009, 0.038, 5));
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, footMat);
      leg.rotation.x = -0.85;
      leg.position.set(sx * 0.052, 0.052, -0.06);
      this.birdGroup.add(leg);

      for (const ty of [-0.018, 0.018]) {
        const claw = new THREE.Mesh(clawGeo, footMat);
        claw.rotation.x = -Math.PI * 0.5;
        claw.position.set(sx * 0.052, 0.048 + ty, -0.095);
        this.birdGroup.add(claw);
      }
    }
  }

  private buildBarkChips(): void {
    const chipGeo = this.trackGeo(new THREE.BoxGeometry(0.042, 0.022, 0.014));
    const chipMat = this.mat(0x8e6b46, 0.94);
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(chipGeo, chipMat);
      mesh.visible = false;
      this.chipGroup.add(mesh);
      this.chips.push({
        mesh,
        active: false,
        age: 0,
        life: 0.65,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
      });
    }
  }

  private spawnBarkChips(worldPos: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.chips.length && spawned < count; i++) {
      const c = this.chips[i];
      if (c.active) continue;
      c.active = true;
      c.age = 0;
      c.life = 0.42 + Math.random() * 0.35;
      c.mesh.visible = true;
      c.mesh.position.copy(worldPos);
      c.mesh.scale.setScalar(0.7 + Math.random() * 0.7);
      // Kick outward along flank normal + random spray
      const spread = 0.75 + Math.random() * 0.95;
      c.vx = this.flankDir.x * spread + (Math.random() - 0.5) * 0.65;
      c.vy = 0.35 + Math.random() * 0.9;
      c.vz = this.flankDir.z * spread + (Math.random() - 0.5) * 0.65;
      c.rx = (Math.random() - 0.5) * 14;
      c.ry = (Math.random() - 0.5) * 14;
      c.rz = (Math.random() - 0.5) * 14;
      spawned++;
    }
  }

  private computeTrunkAnchor(u: number, outPos: THREE.Vector3, outQuat: THREE.Quaternion): void {
    this.trunkCurve.getPointAt(u, this._trunkPt);
    this.trunkCurve.getTangentAt(u, this._trunkTan).normalize();
    const radius = THREE.MathUtils.lerp(this.trunkRStart, this.trunkREnd, Math.pow(u, 0.82));

    // Orthogonalize flank normal against the slightly leaning trunk tangent
    const proj = this.flankDir.dot(this._trunkTan);
    this._outNormal.copy(this.flankDir).addScaledVector(this._trunkTan, -proj).normalize();
    this._side.crossVectors(this._trunkTan, this._outNormal).normalize();

    // Seat feet flush against the outer oak bark (feet local z ≈ -0.095 -> offset ≈ +0.068 * scale)
    outPos.copy(this._trunkPt).addScaledVector(
      this._outNormal,
      radius + 0.062 * WoodpeckerDirector.WOODPECKER_SCALE
    );
    this._basis.makeBasis(this._side, this._trunkTan, this._outNormal);
    outQuat.setFromRotationMatrix(this._basis);
  }

  private resetWingsCling(flap = 0): void {
    this.leftWingPivot.rotation.set(0, 0, -flap);
    this.rightWingPivot.rotation.set(0, 0, flap);
  }

  /**
   * Builds a right-handed flight quaternion matching the woodpecker's anatomy:
   *   +Y (head)  -> forward along flight direction (from -> to)
   *   +Z (back)  -> up toward the sky (mantle & crimson nape face UP!)
   *   -Z (belly) -> down toward the ground
   *   +X (right) -> forward × up
   */
  private computeFlightQuat(from: THREE.Vector3, to: THREE.Vector3, outQuat: THREE.Quaternion): void {
    this._flightDir.subVectors(to, from);
    if (this._flightDir.lengthSq() < 1e-6) {
      outQuat.copy(this._perchQuat);
      return;
    }
    this._flightDir.normalize();
    const d = this._flightDir.dot(this._flightUp);
    this._flightBack.copy(this._flightUp).addScaledVector(this._flightDir, -d);
    if (this._flightBack.lengthSq() < 1e-4) {
      this._flightBack.set(0, 0, 1);
    } else {
      this._flightBack.normalize();
    }
    this._flightRight.crossVectors(this._flightDir, this._flightBack).normalize();
    this._basis.makeBasis(this._flightRight, this._flightDir, this._flightBack);
    outQuat.setFromRotationMatrix(this._basis);
  }

  /** Spreads wings horizontally outward (±Z) and flaps them up/down (±Y -> ±Z) during flight. */
  private setFlightWingPose(spread: number, flapUp: number): void {
    this.leftWingPivot.rotation.set(0, -flapUp, -spread);
    this.rightWingPivot.rotation.set(0, flapUp, spread);
  }

  private startBout(t: number): void {
    this.isDrumBout = Math.random() < 0.55;
    this.phase = 'drum';
    this.phaseStart = t;
    this.pecksRemaining = this.isDrumBout
      ? 5 + Math.floor(Math.random() * 3) // brief natural drumming roll
      : 3 + Math.floor(Math.random() * 2); // gentle foraging chiseling
    this.nextPeckAt = t + 0.12;
    this.headLookTarget = 0;
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.visible = visible;
    if (!visible) {
      this.birdGroup.visible = false;
      for (const c of this.chips) {
        c.active = false;
        c.mesh.visible = false;
      }
    }
  }

  public update(t: number, dt: number): void {
    // Always advance active bark chips cleanly
    for (const c of this.chips) {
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
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.rotation.z += c.rz * dt;
    }

    if (!this.visible) return;

    if (this.phase === 'hidden') {
      this.birdGroup.visible = false;
      if (t >= this.nextVisitAt) {
        // Choose the CLOSEST left-side framing oak trunk that sits comfortably inside the active viewport
        const cam = this.getCamera?.() ?? null;
        const candidates: Array<{ curve: THREE.CatmullRomCurve3; rBase: number; testU: number }> = [
          { curve: this.leftFrontCurve, rBase: 0.56, testU: 0.44 },
          { curve: this.leftMidCurve, rBase: 0.62, testU: 0.42 },
          { curve: this.leftBackCurve, rBase: 0.58, testU: 0.38 },
        ];
        let chosen = candidates[1];
        if (cam) {
          chosen = candidates[2];
          for (const cand of candidates) {
            cand.curve.getPointAt(cand.testU, this._projVec);
            this._projVec.addScaledVector(this.flankDir, cand.rBase);
            this._projVec.project(cam);
            if (
              this._projVec.z >= -1 &&
              this._projVec.z <= 1 &&
              this._projVec.x >= -0.90 &&
              this._projVec.x <= -0.18 &&
              this._projVec.y >= -0.68 &&
              this._projVec.y <= 0.72
            ) {
              chosen = cand;
              break;
            }
          }
        }
        this.trunkCurve = chosen.curve;
        this.trunkRStart = chosen.rBase;
        this.trunkREnd = chosen.rBase * 0.36;
        this.trunkU = chosen.testU - 0.04 + Math.random() * 0.08;
        this.boutsRemaining = Math.random() < 0.45 ? 2 : 1;
        this.computeTrunkAnchor(this.trunkU, this._perchPos, this._perchQuat);
        // Bounding approach across the open clearing right onto the close visible oak trunk
        this._arriveStart.set(
          this._perchPos.x + 4.8,
          this._perchPos.y + 2.1 + Math.random() * 0.5,
          this._perchPos.z + 2.4
        );
        this.phase = 'arrive';
        this.phaseStart = t;
        this.phaseDur = 1.05;
        this.birdGroup.visible = true;
      }
      return;
    }

    // Decay recoil smoothly back to upright posture between peck strikes
    this.peckRecoil = Math.max(0, this.peckRecoil - dt * 11.5);
    this.headLookYaw = THREE.MathUtils.lerp(this.headLookYaw, this.headLookTarget, Math.min(1, dt * 7.5));

    if (this.phase === 'arrive') {
      const u = Math.min(1, (t - this.phaseStart) / this.phaseDur);
      const ease = 1 - Math.pow(1 - u, 2.2);
      this._flightPos.lerpVectors(this._arriveStart, this._perchPos, ease);
      // Classic undulating woodpecker bounding flight wave
      this._flightPos.y += Math.sin(u * Math.PI * 2.5) * 0.28 * (1 - u);

      this.birdGroup.position.copy(this._flightPos);
      // Keep back facing UP & head leading forward, then flare smoothly upright onto the vertical bark
      this.computeFlightQuat(this._arriveStart, this._perchPos, this._flightQuat);
      const flare = THREE.MathUtils.smoothstep(u, 0.62, 1.0);
      this.birdGroup.quaternion.slerpQuaternions(this._flightQuat, this._perchQuat, flare);

      const wingSpread = THREE.MathUtils.lerp(1.26, 0.0, flare);
      const flapUp = Math.sin(t * 24) * 0.66 * (1 - flare * 0.9);
      this.setFlightWingPose(wingSpread, flapUp);
      this.upperBodyPivot.rotation.x = 0.0;
      this.headPivot.rotation.set(THREE.MathUtils.lerp(1.32, 0.12, flare), 0, 0);
      this.tailPivot.rotation.x = 0.0;

      if (u >= 1) {
        this.birdGroup.position.copy(this._perchPos);
        this.birdGroup.quaternion.copy(this._perchQuat);
        this.resetWingsCling(0);
        this.phase = 'pause';
        this.phaseStart = t;
        this.phaseDur = 1.4 + Math.random() * 1.1;
        this.nextLookAt = t + 0.25;
      }
      return;
    }

    if (this.phase === 'pause') {
      this.computeTrunkAnchor(this.trunkU, this._perchPos, this._perchQuat);
      this.birdGroup.position.copy(this._perchPos);
      this.birdGroup.quaternion.copy(this._perchQuat);
      this.resetWingsCling(0.03 * Math.sin(t * 4.5));

      if (t >= this.nextLookAt) {
        this.headLookTarget = (Math.random() - 0.5) * 0.62;
        this.nextLookAt = t + 0.35 + Math.random() * 0.35;
      }
      this.upperBodyPivot.rotation.x = 0.06 + Math.sin(t * 3.1) * 0.025;
      this.headPivot.rotation.set(0.12, this.headLookYaw, this.headLookYaw * -0.18);
      this.tailPivot.rotation.x = 0.0;

      if (t - this.phaseStart >= this.phaseDur) {
        this.startBout(t);
      }
      return;
    }

    if (this.phase === 'drum') {
      this.computeTrunkAnchor(this.trunkU, this._perchPos, this._perchQuat);
      this.birdGroup.position.copy(this._perchPos);
      this.birdGroup.quaternion.copy(this._perchQuat);
      this.resetWingsCling(0.04 + this.peckRecoil * 0.1);

      if (this.pecksRemaining > 0 && t >= this.nextPeckAt) {
        this.pecksRemaining--;
        this.peckRecoil = 1.0;
        const interval = this.isDrumBout
          ? 0.095 + Math.random() * 0.02 // calmer drumming cadence
          : 0.28 + Math.random() * 0.11; // unhurried foraging taps
        this.nextPeckAt = t + interval;

        // Compute bark impact right at the beak tip for crisp woodchip particles
        this.trunkCurve.getPointAt(this.trunkU, this._trunkPt);
        const radius = THREE.MathUtils.lerp(this.trunkRStart, this.trunkREnd, Math.pow(this.trunkU, 0.82));
        this._beakImpactWorld
          .copy(this._trunkPt)
          .addScaledVector(this._outNormal, radius + 0.03)
          .addScaledVector(this._trunkTan, 0.42 * WoodpeckerDirector.WOODPECKER_SCALE);
        this.spawnBarkChips(this._beakImpactWorld, this.isDrumBout ? 1 : 3);
        this.onPeck?.(this.isDrumBout ? 0.95 : 1.15, this.isDrumBout, -0.62);
      }

      // Crisp forward hammer snap into the bark (-X pitches beak toward -Z bark)
      const hammer = Math.sin(this.peckRecoil * Math.PI);
      const backCock = this.peckRecoil > 0.4 ? -0.34 : 0.24;
      this.upperBodyPivot.rotation.x = THREE.MathUtils.lerp(0.18, backCock * 0.65, hammer);
      this.headPivot.rotation.set(THREE.MathUtils.lerp(0.28, -0.46, hammer), this.headLookYaw * 0.2, 0);
      this.tailPivot.rotation.x = -0.06 * hammer;

      if (this.pecksRemaining <= 0 && t >= this.nextPeckAt + 0.28) {
        this.boutsRemaining--;
        if (this.boutsRemaining > 0 && this.trunkU < 0.58) {
          this.hitchStartU = this.trunkU;
          this.hitchEndU = Math.min(0.62, this.trunkU + 0.065 + Math.random() * 0.035);
          this.phase = 'hitch';
          this.phaseStart = t;
          this.phaseDur = 0.28;
        } else {
          this.phase = 'depart';
          this.phaseStart = t;
          this.phaseDur = 12.0; // generous safety cap; real hide happens after exiting frame
          this._departDir.set(
            0.86 + Math.random() * 0.16,
            0.40 + Math.random() * 0.18,
            0.14 + (Math.random() - 0.5) * 0.24
          ).normalize();
          this._departWorldPos.copy(this._perchPos);
          this._departEnd.copy(this._perchPos).addScaledVector(this._departDir, 24.0);
          this.departSpeed = 1.8;
          this.departElapsed = 0;
          this.departLastT = t;
        }
      }
      return;
    }

    if (this.phase === 'hitch') {
      const u = Math.min(1, (t - this.phaseStart) / this.phaseDur);
      const hop = Math.sin(u * Math.PI);
      this.trunkU = THREE.MathUtils.lerp(this.hitchStartU, this.hitchEndU, u);
      this.computeTrunkAnchor(this.trunkU, this._perchPos, this._perchQuat);
      this.birdGroup.position.copy(this._perchPos).addScaledVector(this._outNormal, hop * 0.075);
      this.birdGroup.quaternion.copy(this._perchQuat);
      this.resetWingsCling(hop * 0.35);
      this.upperBodyPivot.rotation.x = 0.14;
      this.headPivot.rotation.set(0.06, 0, 0);

      if (u >= 1) {
        this.phase = 'pause';
        this.phaseStart = t;
        this.phaseDur = 1.6 + Math.random() * 1.4;
        this.nextLookAt = t + 0.2;
      }
      return;
    }

    // Depart upright (head forward, back up, belly down) in undulating woodpecker bounding flight
    // Keep flying smoothly until the entire bird clears the edge of the viewport image.
    const stepDt = Math.min(0.1, Math.max(0, t - this.departLastT));
    this.departLastT = t;
    this.departElapsed += stepDt;

    const accelT = Math.min(1, this.departElapsed / 0.65);
    this.departSpeed = THREE.MathUtils.lerp(1.8, 7.6, accelT * accelT * (3 - 2 * accelT));
    this._departWorldPos.addScaledVector(this._departDir, this.departSpeed * stepDt);

    const waveAmp = Math.min(1, this.departElapsed / 0.35) * 0.28;
    const waveY = Math.sin(this.departElapsed * 8.2) * waveAmp;
    this._flightPos.copy(this._departWorldPos);
    this._flightPos.y += waveY;

    this._departNextPos.copy(this._flightPos).addScaledVector(this._departDir, 1.5);
    this._departNextPos.y += Math.cos(this.departElapsed * 8.2) * waveAmp * 0.35;

    this.birdGroup.position.copy(this._flightPos);
    this.computeFlightQuat(this._flightPos, this._departNextPos, this._flightQuat);
    const takeoff = THREE.MathUtils.smoothstep(this.departElapsed, 0.0, 0.34);
    this.birdGroup.quaternion.slerpQuaternions(this._perchQuat, this._flightQuat, takeoff);

    const wingSpread = THREE.MathUtils.lerp(0.18, 1.28, takeoff);
    const flapUp = Math.sin(t * 25) * 0.72 * (0.4 + 0.6 * takeoff);
    this.setFlightWingPose(wingSpread, flapUp);
    this.upperBodyPivot.rotation.x = 0.0;
    this.headPivot.rotation.set(THREE.MathUtils.lerp(0.12, 1.32, takeoff), 0, 0);
    this.tailPivot.rotation.x = 0.0;

    let leftFrame = false;
    const cam = this.getCamera?.() ?? null;
    if (cam && this.departElapsed >= 0.45) {
      this._projVec.copy(this.birdGroup.position).project(cam);
      // Generous NDC margin (1.16) so outstretched wings & tail clear the screen edge completely
      leftFrame =
        Math.abs(this._projVec.x) > 1.16 ||
        Math.abs(this._projVec.y) > 1.16 ||
        this._projVec.z > 1.0 ||
        this._projVec.z < -1.0;
    } else if (!cam && this.departElapsed >= 3.2) {
      leftFrame = true;
    }

    if (leftFrame || this.departElapsed >= this.phaseDur) {
      this.birdGroup.visible = false;
      this.phase = 'hidden';
      this.nextVisitAt = t + 32.0 + Math.random() * 24.0;
    }
  }

  public dispose(): void {
    this.root.parent?.remove(this.root);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
