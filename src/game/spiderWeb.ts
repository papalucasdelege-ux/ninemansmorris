import * as THREE from 'three';

/**
 * Seconds of active play time before the garden spider emerges on the
 * close-up left oak branches and begins spinning its orb web.
 */
export const SPIDER_START_TIME_SEC = 300; // 5 minutes

export interface BranchSpiderWebCurves {
  mainCurve: THREE.CatmullRomCurve3;
  upperForkCurve: THREE.CatmullRomCurve3;
  upperHorizCurve: THREE.CatmullRomCurve3;
  tipShootCurve: THREE.CatmullRomCurve3;
}

interface SpinSegment {
  from: THREE.Vector3;
  to: THREE.Vector3;
  length: number;
  startDist: number;
  endDist: number;
  /** Index of line group buffer ('frame' | 'spoke' | 'scaffold' | 'capture') */
  layer: 'frame' | 'spoke' | 'scaffold' | 'capture';
  /** Number of sub-vertices emitted to the layer buffer for this segment */
  vertexOffset: number;
  vertexCount: number;
  /** If true, spider walks along the thread WITHOUT emitting new silk (returning to start another spoke) */
  dryWalk?: boolean;
  /** Optional dew bead index placed along this segment */
  dewIndex?: number;
}

// Module-level reusable scratch vectors & matrices (zero GC in render loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _uAxis = new THREE.Vector3();
const _vAxis = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _upFallback = new THREE.Vector3(0, 1, 0);

// Cached procedural spider abdomen texture (Araneus diadematus cross-spider pattern)
let cachedSpiderTex: THREE.CanvasTexture | null = null;
function getSpiderAbdomenTexture(): THREE.CanvasTexture {
  if (cachedSpiderTex) return cachedSpiderTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich warm chestnut-amber radial base
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.44, 8, size * 0.5, size * 0.5, size * 0.56);
    grad.addColorStop(0, '#a86730');
    grad.addColorStop(0.55, '#6e3d19');
    grad.addColorStop(1, '#341a0a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle dark scalloped folium bands along both flanks
    ctx.strokeStyle = 'rgba(34, 16, 7, 0.55)';
    ctx.lineWidth = 4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const y = size * (0.2 + i * 0.1);
        const x = size * (0.5 + s * (0.14 + Math.sin(i * 1.6) * 0.045));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Iconic delicate creamy-ivory garden cross markings down the dorsal center
    ctx.fillStyle = 'rgba(246, 232, 198, 0.9)';
    const drawDot = (cx: number, cy: number, rx: number, ry: number) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawDot(size * 0.5, size * 0.28, 5, 9);
    drawDot(size * 0.5, size * 0.44, 5.5, 8);
    drawDot(size * 0.5, size * 0.59, 4.2, 7);
    drawDot(size * 0.5, size * 0.72, 3.0, 5);
    // Cross arms
    drawDot(size * 0.39, size * 0.41, 7.5, 3.6);
    drawDot(size * 0.61, size * 0.41, 7.5, 3.6);
    // Flanking flecks
    ctx.fillStyle = 'rgba(235, 212, 165, 0.55)';
    for (const [fx, fy] of [
      [0.33, 0.54],
      [0.67, 0.54],
      [0.36, 0.66],
      [0.64, 0.66],
    ]) {
      drawDot(size * fx, size * fy, 2.8, 3.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSpiderTex = tex;
  return tex;
}

/**
 * Self-contained procedural woodland garden spider & progressive orb web
 * anchored directly between the sculpted close-up left oak branches.
 */
export class BranchSpiderWeb {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly frameLine: THREE.LineSegments;
  private readonly spokeLine: THREE.LineSegments;
  private readonly scaffoldLine: THREE.LineSegments;
  private readonly captureLine: THREE.LineSegments;
  private readonly dragline: THREE.Line;
  private readonly draglineAttr: THREE.BufferAttribute;

  private readonly frameMat: THREE.LineBasicMaterial;
  private readonly spokeMat: THREE.LineBasicMaterial;
  private readonly scaffoldMat: THREE.LineBasicMaterial;
  private readonly captureMat: THREE.LineBasicMaterial;
  private readonly draglineMat: THREE.LineBasicMaterial;

  private readonly dewMesh: THREE.InstancedMesh;
  private readonly dewMat: THREE.MeshBasicMaterial;
  private readonly dewPositions: THREE.Vector3[] = [];
  private readonly dewThresholds: number[] = [];
  private readonly dewScales: number[] = [];

  private readonly spiderGroup = new THREE.Group();
  private readonly legsA = new THREE.Group();
  private readonly legsB = new THREE.Group();
  private readonly abdomenGroup = new THREE.Group();
  private readonly spinneretLocal = new THREE.Vector3(0, 0.008, -0.025);

  private readonly hub = new THREE.Vector3();
  private readonly webNormal = new THREE.Vector3(0, 0, 1);
  private readonly webU = new THREE.Vector3(1, 0, 0);
  private readonly webV = new THREE.Vector3(0, 1, 0);

  private readonly segments: SpinSegment[] = [];
  private readonly totalDistByLayer = { frame: 0, spoke: 0, scaffold: 0, capture: 0 };
  private readonly totalVerts = { frame: 0, spoke: 0, scaffold: 0, capture: 0 };
  private totalPathDist = 0;

  // Spinning choreography timing (seconds after t = 300s)
  private readonly spinDurationSec = 56.0;
  private active = false;
  private completed = false;
  private lastActiveSegIdx = -1;
  private nextPluckAt = 0;
  private pluckTimer = 0;

  // Tracked progress per layer so setDrawRange only updates smoothly
  private readonly shownVerts = { frame: 0, spoke: 0, scaffold: 0, capture: 0 };
  private readonly layerBuffers: Record<'frame' | 'spoke' | 'scaffold' | 'capture', Float32Array>;
  private readonly layerAttrs: Record<'frame' | 'spoke' | 'scaffold' | 'capture', THREE.BufferAttribute>;

  // Cached per-frame state
  private readonly _spinneretWorldInGroup = new THREE.Vector3();

  constructor(curves: BranchSpiderWebCurves, isMobile: boolean) {
    this.group.name = 'left_branch_spider_web';
    this.group.visible = false;

    // 1. Sample 5 real bark-touching anchor points around the upper-left open oak window
    //    (right inside the visible viewport on both widescreen desktop & portrait mobile!)
    const a0 = curves.upperForkCurve.getPointAt(0.52); // Top-left upper sweeping fork
    a0.y -= 0.022;
    a0.z += 0.005;
    const a1 = curves.upperHorizCurve.getPointAt(0.68); // Top-right upper horizontal shoot
    a1.y -= 0.006;
    a1.z += 0.005;
    const a2 = curves.tipShootCurve.getPointAt(0.62); // Right rising tip shoot
    a2.x -= 0.006;
    a2.z += 0.005;
    const a3 = curves.mainCurve.getPointAt(0.79); // Bottom-right main oak bough
    a3.y += 0.028;
    a3.z += 0.008;
    const a4 = curves.mainCurve.getPointAt(0.56); // Bottom-left main oak bough
    a4.y += 0.055;
    a4.z += 0.01;
    const anchors = [a0, a1, a2, a3, a4];

    // Best-fit web hub & orthonormal plane facing slightly toward camera (+Z)
    this.hub.set(0, 0, 0);
    for (const a of anchors) this.hub.add(a);
    this.hub.divideScalar(anchors.length);
    // Slight upward shift so orb feels naturally suspended inside the upper arch
    this.hub.y += 0.018;
    this.hub.z += 0.01;

    // Plane axes: U along bottom edge toward right, V upward
    this.webU.subVectors(a2, a4).normalize();
    _vA.subVectors(a0, a4).normalize();
    this.webNormal.crossVectors(this.webU, _vA).normalize();
    if (this.webNormal.z < 0) this.webNormal.negate();
    this.webV.crossVectors(this.webNormal, this.webU).normalize();

    // 2. Build scalloped outer frame points connecting real bark anchors
    const framePts: THREE.Vector3[] = [];
    const subPerSide = 3;
    const frameSag = 0.045;
    const numAnchors = anchors.length;
    const perimeterNodes: THREE.Vector3[] = [];

    for (let i = 0; i < numAnchors; i++) {
      const p0 = anchors[i];
      const p1 = anchors[(i + 1) % numAnchors];
      for (let s = 0; s < subPerSide; s++) {
        const u = s / subPerSide;
        const pt = new THREE.Vector3().lerpVectors(p0, p1, u);
        // Gentle real-world inward curve toward hub between rigid anchor forks
        const inward = Math.sin(u * Math.PI) * frameSag;
        pt.lerp(this.hub, inward);
        if (s === 0) framePts.push(p0.clone());
        else framePts.push(pt);
        perimeterNodes.push(pt);
      }
    }

    // 3. Pre-collect every ordered spinning segment
    const frameTmp: number[] = [];
    const spokeTmp: number[] = [];
    const scaffoldTmp: number[] = [];
    const captureTmp: number[] = [];
    const layerArrays = {
      frame: frameTmp,
      spoke: spokeTmp,
      scaffold: scaffoldTmp,
      capture: captureTmp,
    };

    const pushSeg = (
      layer: 'frame' | 'spoke' | 'scaffold' | 'capture',
      from: THREE.Vector3,
      to: THREE.Vector3,
      dryWalk = false,
      addDew = false
    ) => {
      const len = Math.max(0.0005, from.distanceTo(to));
      const arr = layerArrays[layer];
      const vertexOffset = arr.length / 3;
      let vertexCount = 0;
      if (!dryWalk) {
        arr.push(from.x, from.y, from.z, to.x, to.y, to.z);
        vertexCount = 2;
      }
      const startDist = this.totalPathDist;
      const endDist = startDist + len * (dryWalk ? 0.85 : 1.0);
      let dewIndex: number | undefined;
      if (addDew) {
        dewIndex = this.dewPositions.length;
        this.dewPositions.push(new THREE.Vector3().lerpVectors(from, to, 0.5));
        this.dewThresholds.push(endDist);
        this.dewScales.push(0.75 + Math.random() * 0.65);
      }
      this.segments.push({
        from: from.clone(),
        to: to.clone(),
        length: len,
        startDist,
        endDist,
        layer,
        vertexOffset,
        vertexCount,
        dryWalk,
        dewIndex,
      });
      this.totalPathDist = endDist;
      if (!dryWalk) this.totalDistByLayer[layer] += len;
    };

    // Phase A: Outer bridge & anchor frame loop (starting at top-left fork A0)
    for (let i = 0; i < framePts.length; i++) {
      const p0 = framePts[i];
      const p1 = framePts[(i + 1) % framePts.length];
      pushSeg('frame', p0, p1);
    }
    // Initial drop line from A0 to hub H
    pushSeg('spoke', anchors[0], this.hub);

    // Phase B: 14 radial spokes (spider walks H -> perimeter -> H)
    const numSpokes = 14;
    const spokeEnds: THREE.Vector3[] = [];
    for (let k = 0; k < numSpokes; k++) {
      const angle = (k / numSpokes) * Math.PI * 2;
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      // Ray in web plane from hub to perimeter ring (interpolated against frame polygon)
      const rayDir = new THREE.Vector3()
        .addScaledVector(this.webU, dirX)
        .addScaledVector(this.webV, dirY)
        .normalize();

      let bestT = Infinity;
      for (let i = 0; i < perimeterNodes.length; i++) {
        const p0 = perimeterNodes[i];
        const p1 = perimeterNodes[(i + 1) % perimeterNodes.length];
        // 2D intersection in (webU, webV) coordinates
        const x0 = _vA.subVectors(p0, this.hub).dot(this.webU);
        const y0 = _vA.dot(this.webV);
        const x1 = _vB.subVectors(p1, this.hub).dot(this.webU);
        const y1 = _vB.dot(this.webV);
        const sx = x1 - x0;
        const sy = y1 - y0;
        const denom = dirX * sy - dirY * sx;
        if (Math.abs(denom) < 1e-6) continue;
        const tRay = (x0 * sy - y0 * sx) / denom;
        const uSeg = (x0 * dirY - y0 * dirX) / denom;
        if (tRay > 0.04 && uSeg >= -0.02 && uSeg <= 1.02) {
          if (tRay < bestT) bestT = tRay;
        }
      }
      const spokeLen = bestT === Infinity ? 0.24 : Math.min(bestT, 0.38);
      const spokeEnd = this.hub.clone().addScaledVector(rayDir, spokeLen);
      spokeEnds.push(spokeEnd);
      // Skip duplicating the A0 spoke already laid at end of Phase A
      if (k > 0) {
        pushSeg('spoke', this.hub, spokeEnd);
        pushSeg('spoke', spokeEnd, this.hub, true);
      }
    }

    // Helper: interpolated point along spoke k at radial fraction r in [0..1]
    const getSpokePt = (spokeIdx: number, frac: number, sag = 0): THREE.Vector3 => {
      const idx = ((spokeIdx % numSpokes) + numSpokes) % numSpokes;
      const p = new THREE.Vector3().lerpVectors(this.hub, spokeEnds[idx], frac);
      // Gentle forward pillow on finished orb face for soft 3D depth
      p.addScaledVector(this.webNormal, Math.sin(Math.min(1, frac) * Math.PI) * 0.008);
      if (sag > 0) p.y -= sag;
      return p;
    };

    // Phase C: Loose temporary scaffolding spiral (2.6 airy turns outward)
    const scaffoldSteps = Math.round(numSpokes * 2.6);
    let prevPt = getSpokePt(0, 0.14);
    pushSeg('scaffold', this.hub, prevPt, true);
    for (let i = 1; i <= scaffoldSteps; i++) {
      const u = i / scaffoldSteps;
      const frac = 0.14 + u * 0.68;
      const nextPt = getSpokePt(i, frac, 0.004);
      pushSeg('scaffold', prevPt, nextPt);
      prevPt = nextPt;
    }

    // Phase D: Tight glossy capture orb spiral (7.5 scalloped turns inward to center hub!)
    const captureTurns = isMobile ? 6 : 8;
    const captureSteps = numSpokes * captureTurns;
    prevPt = getSpokePt(captureSteps, 0.88);
    pushSeg('capture', this.segments[this.segments.length - 1].to, prevPt, true);

    for (let i = 1; i <= captureSteps; i++) {
      const u = i / captureSteps;
      const frac = THREE.MathUtils.lerp(0.88, 0.11, u);
      const nextPt = getSpokePt(captureSteps - i, frac);
      // Subtle scalloped silk sag between neighboring spokes
      const mid = new THREE.Vector3().lerpVectors(prevPt, nextPt, 0.5);
      mid.lerp(this.hub, 0.065);
      mid.y -= 0.0025 * (1 - u * 0.4);
      const dewHere = !isMobile && i % 5 === 0 && u < 0.88;
      pushSeg('capture', prevPt, mid, false, dewHere);
      pushSeg('capture', mid, nextPt);
      prevPt = nextPt;
    }
    // Final silky walk straight to the hub center where the spider settles
    pushSeg('capture', prevPt, this.hub, true);

    // 4. Allocate BufferGeometries with progressive setDrawRange
    const makeLayer = (
      key: 'frame' | 'spoke' | 'scaffold' | 'capture',
      color: number,
      opacity: number
    ): {
      line: THREE.LineSegments;
      mat: THREE.LineBasicMaterial;
      buf: Float32Array;
      attr: THREE.BufferAttribute;
    } => {
      const raw = layerArrays[key];
      const buf = new Float32Array(raw);
      const attr = new THREE.BufferAttribute(buf, 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      geo.setDrawRange(0, 0);
      this.geometries.push(geo);
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      this.materials.push(mat);
      const line = new THREE.LineSegments(geo, mat);
      line.renderOrder = 2;
      line.frustumCulled = false;
      this.totalVerts[key] = raw.length / 3;
      this.group.add(line);
      return { line, mat, buf, attr };
    };

    const fLayer = makeLayer('frame', 0xf6f1e4, 0.48);
    const sLayer = makeLayer('spoke', 0xf3eee2, 0.42);
    const gLayer = makeLayer('scaffold', 0xe5decb, 0.25);
    const cLayer = makeLayer('capture', 0xffffff, 0.6);

    this.frameLine = fLayer.line;
    this.spokeLine = sLayer.line;
    this.scaffoldLine = gLayer.line;
    this.captureLine = cLayer.line;
    this.frameMat = fLayer.mat;
    this.spokeMat = sLayer.mat;
    this.scaffoldMat = gLayer.mat;
    this.captureMat = cLayer.mat;
    this.layerBuffers = {
      frame: fLayer.buf,
      spoke: sLayer.buf,
      scaffold: gLayer.buf,
      capture: cLayer.buf,
    };
    this.layerAttrs = {
      frame: fLayer.attr,
      spoke: sLayer.attr,
      scaffold: gLayer.attr,
      capture: cLayer.attr,
    };

    // Live trailing silk dragline from spider's spinneret to active segment origin
    const dragBuf = new Float32Array(6);
    this.draglineAttr = new THREE.BufferAttribute(dragBuf, 3);
    const dragGeo = new THREE.BufferGeometry();
    dragGeo.setAttribute('position', this.draglineAttr);
    this.geometries.push(dragGeo);
    this.draglineMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    this.materials.push(this.draglineMat);
    this.dragline = new THREE.Line(dragGeo, this.draglineMat);
    this.dragline.renderOrder = 2;
    this.dragline.frustumCulled = false;
    this.group.add(this.dragline);

    // 5. Tiny glistening morning dew beads perched along the finished capture spiral
    const dewCount = Math.max(1, this.dewPositions.length);
    const dewGeo = new THREE.SphereGeometry(0.0022, 6, 5);
    this.geometries.push(dewGeo);
    this.dewMat = new THREE.MeshBasicMaterial({
      color: 0xf4fbff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.materials.push(this.dewMat);
    this.dewMesh = new THREE.InstancedMesh(dewGeo, this.dewMat, dewCount);
    this.dewMesh.renderOrder = 3;
    this.dewMesh.frustumCulled = false;
    // Start all dew beads hidden at scale 0 until spinner weaves past each one
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < dewCount; i++) {
      this.dewMesh.setMatrixAt(i, _mat4);
    }
    this.dewMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.dewMesh);

    // 6. Articulated composite 3D European Garden Cross Spider
    this.buildSpider(isMobile);
    this.spiderGroup.renderOrder = 4;
    this.group.add(this.spiderGroup);
  }

  private buildSpider(isMobile: boolean): void {
    const abdomenTex = getSpiderAbdomenTexture();
    const abdomenMat = isMobile
      ? new THREE.MeshStandardMaterial({
          map: abdomenTex,
          roughness: 0.42,
          metalness: 0.04,
        })
      : new THREE.MeshPhysicalMaterial({
          map: abdomenTex,
          roughness: 0.34,
          metalness: 0.04,
          clearcoat: 0.45,
          clearcoatRoughness: 0.28,
        });
    const carapaceMat = new THREE.MeshStandardMaterial({
      color: 0x3b2011,
      roughness: 0.38,
      metalness: 0.1,
    });
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x5c3419,
      roughness: 0.46,
      metalness: 0.06,
    });
    const legTipMat = new THREE.MeshStandardMaterial({
      color: 0x261409,
      roughness: 0.4,
      metalness: 0.08,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0c,
      roughness: 0.12,
      metalness: 0.25,
    });
    this.materials.push(abdomenMat, carapaceMat, legMat, legTipMat, eyeMat);

    const abdomenGeo = new THREE.SphereGeometry(0.0155, 12, 10);
    const carapaceGeo = new THREE.SphereGeometry(0.0095, 10, 8);
    const spinneretGeo = new THREE.ConeGeometry(0.0032, 0.007, 6);
    const eyeGeo = new THREE.SphereGeometry(0.0018, 6, 5);
    const palpGeo = new THREE.CylinderGeometry(0.0014, 0.0009, 0.011, 5);
    const femurGeo = new THREE.CylinderGeometry(0.0016, 0.0012, 0.022, 5);
    const tibiaGeo = new THREE.CylinderGeometry(0.0012, 0.0006, 0.028, 5);
    this.geometries.push(abdomenGeo, carapaceGeo, spinneretGeo, eyeGeo, palpGeo, femurGeo, tibiaGeo);

    // Plump oval abdomen (opisthosoma) with dorsal ivory cross turned upward toward +Y
    this.abdomenGroup.position.set(0, 0.0105, -0.013);
    const abdomenMesh = new THREE.Mesh(abdomenGeo, abdomenMat);
    abdomenMesh.scale.set(0.88, 1.18, 0.78);
    abdomenMesh.rotation.set(Math.PI * 0.5, -Math.PI * 0.5, 0);
    this.abdomenGroup.add(abdomenMesh);

    const spinneret = new THREE.Mesh(spinneretGeo, carapaceMat);
    spinneret.position.set(0, -0.002, -0.0185);
    spinneret.rotation.x = -Math.PI * 0.55;
    this.abdomenGroup.add(spinneret);
    this.spiderGroup.add(this.abdomenGroup);

    // Cephalothorax
    const carapace = new THREE.Mesh(carapaceGeo, carapaceMat);
    carapace.scale.set(0.84, 0.68, 1.05);
    carapace.position.set(0, 0.0075, 0.0095);
    this.spiderGroup.add(carapace);

    // Tiny glossy eyes clustered on front of carapace
    for (const [ex, ey, ez] of [
      [-0.0028, 0.0095, 0.0178],
      [0.0028, 0.0095, 0.0178],
      [-0.0052, 0.0085, 0.0162],
      [0.0052, 0.0085, 0.0162],
    ]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, ey, ez);
      this.spiderGroup.add(eye);
    }

    // Curved front pedipalps
    for (const s of [-1, 1] as const) {
      const palp = new THREE.Mesh(palpGeo, legMat);
      palp.position.set(s * 0.0048, 0.0058, 0.019);
      palp.rotation.set(1.15, s * 0.25, -s * 0.28);
      this.spiderGroup.add(palp);
    }

    // 8 articulated bent legs in two alternating gait groups (femur arched high, tibia reaching silk!)
    const legSpecs: Array<[side: -1 | 1, yaw: number, scale: number, set: 'A' | 'B', zOff: number]> = [
      [-1, 0.66, 1.08, 'A', 0.012],
      [1, 0.66, 1.08, 'B', 0.012],
      [-1, 0.24, 1.0, 'B', 0.009],
      [1, 0.24, 1.0, 'A', 0.009],
      [-1, -0.22, 0.9, 'A', 0.005],
      [1, -0.22, 0.9, 'B', 0.005],
      [-1, -0.68, 1.04, 'B', 0.002],
      [1, -0.68, 1.04, 'A', 0.002],
    ];

    for (const [side, yaw, sc, set, zOff] of legSpecs) {
      const legRoot = new THREE.Group();
      legRoot.position.set(side * 0.0068, 0.007, zOff);
      legRoot.rotation.y = side * yaw;

      // Upper femur angling out & upward
      const femur = new THREE.Mesh(femurGeo, legMat);
      femur.scale.setScalar(sc);
      const fLen = 0.022 * sc;
      femur.position.set(side * fLen * 0.36, fLen * 0.34, 0);
      femur.rotation.z = -side * 0.85;
      legRoot.add(femur);

      // Lower tibia/tarsus bending sharply down toward web plane
      const tibia = new THREE.Mesh(tibiaGeo, legTipMat);
      tibia.scale.setScalar(sc);
      const tLen = 0.028 * sc;
      tibia.position.set(side * (fLen * 0.72 + tLen * 0.22), fLen * 0.64 - tLen * 0.42, 0);
      tibia.rotation.z = side * 0.34;
      legRoot.add(tibia);

      if (set === 'A') this.legsA.add(legRoot);
      else this.legsB.add(legRoot);
    }

    this.spiderGroup.add(this.legsA, this.legsB);
    this.spiderGroup.scale.setScalar(1.18);
  }

  public update(t: number, dt = 0.016): void {
    if (t < SPIDER_START_TIME_SEC) {
      if (this.group.visible) this.group.visible = false;
      return;
    }

    if (!this.active) {
      this.active = true;
      this.group.visible = true;
      this.nextPluckAt = t + this.spinDurationSec + 5 + Math.random() * 6;
    }

    const elapsed = t - SPIDER_START_TIME_SEC;
    const rawProgress = Math.min(1, elapsed / this.spinDurationSec);
    // Smooth eased pacing so spider moves briskly on straight spokes & carefully on outer/capture arcs
    const currentDist = rawProgress * this.totalPathDist;

    if (rawProgress < 1) {
      // Find active segment
      let seg = this.segments[this.segments.length - 1];
      let segIdx = this.segments.length - 1;
      for (let i = 0; i < this.segments.length; i++) {
        const s = this.segments[i];
        if (currentDist <= s.endDist) {
          seg = s;
          segIdx = i;
          break;
        }
      }

      // Snap any newly-finished segments to their exact final endpoint so no silk gap remains
      if (segIdx > this.lastActiveSegIdx) {
        const startSnap = Math.max(0, this.lastActiveSegIdx);
        for (let i = startSnap; i < segIdx; i++) {
          const s = this.segments[i];
          if (!s.dryWalk && s.vertexCount === 2) {
            const buf = this.layerBuffers[s.layer];
            const tipIdx = (s.vertexOffset + 1) * 3;
            buf[tipIdx] = s.to.x;
            buf[tipIdx + 1] = s.to.y;
            buf[tipIdx + 2] = s.to.z;
            this.layerAttrs[s.layer].needsUpdate = true;
          }
        }
        this.lastActiveSegIdx = segIdx;
      }

      // Compute fraction along active segment
      const span = Math.max(1e-5, seg.endDist - seg.startDist);
      const segU = THREE.MathUtils.clamp((currentDist - seg.startDist) / span, 0, 1);

      // Move spider smoothly along active silk segment facing direction of travel (+Z forward, +Y web normal)
      _vA.lerpVectors(seg.from, seg.to, segU);
      this.spiderGroup.position.copy(_vA);
      _dir.subVectors(seg.to, seg.from);
      if (_dir.lengthSq() > 1e-8) {
        _dir.normalize();
      } else {
        _dir.copy(this.webV);
      }
      _side.crossVectors(this.webNormal, _dir);
      if (_side.lengthSq() < 1e-6) {
        _side.crossVectors(_upFallback, _dir);
      }
      _side.normalize();
      _normal.crossVectors(_dir, _side).normalize();
      _mat4.makeBasis(_side, _normal, _dir);
      this.spiderGroup.quaternion.setFromRotationMatrix(_mat4);

      // Articulated alternating 8-leg crawl gait + tiny busy abdomen sway
      const crawl = Math.sin(t * 24) * 0.16;
      this.legsA.rotation.x = crawl;
      this.legsB.rotation.x = -crawl;
      this.abdomenGroup.rotation.y = Math.sin(t * 14) * 0.11;
      this.abdomenGroup.rotation.x = Math.cos(t * 9) * 0.06;

      // Update live progressive silk buffers up to segIdx
      const counts = { frame: 0, spoke: 0, scaffold: 0, capture: 0 };
      for (let i = 0; i < segIdx; i++) {
        const s = this.segments[i];
        if (s.vertexCount > 0) {
          counts[s.layer] = Math.max(counts[s.layer], s.vertexOffset + s.vertexCount);
        }
      }
      // Partially extend the active drawing segment right up to the spider's spinneret!
      if (!seg.dryWalk && seg.vertexCount === 2) {
        const buf = this.layerBuffers[seg.layer];
        const attr = this.layerAttrs[seg.layer];
        const tipIdx = (seg.vertexOffset + 1) * 3;
        buf[tipIdx] = _vA.x;
        buf[tipIdx + 1] = _vA.y;
        buf[tipIdx + 2] = _vA.z;
        attr.needsUpdate = true;
        counts[seg.layer] = Math.max(counts[seg.layer], seg.vertexOffset + 2);
      }

      for (const layer of ['frame', 'spoke', 'scaffold', 'capture'] as const) {
        if (counts[layer] !== this.shownVerts[layer]) {
          this.shownVerts[layer] = counts[layer];
          (
            layer === 'frame'
              ? this.frameLine
              : layer === 'spoke'
              ? this.spokeLine
              : layer === 'scaffold'
              ? this.scaffoldLine
              : this.captureLine
          ).geometry.setDrawRange(0, counts[layer]);
        }
      }

      // Live silk dragline connecting segment start anchor to spider's spinneret
      this.dragline.visible = !seg.dryWalk;
      if (!seg.dryWalk) {
        this._spinneretWorldInGroup.copy(this.spinneretLocal).applyQuaternion(this.spiderGroup.quaternion).add(this.spiderGroup.position);
        const da = this.draglineAttr.array as Float32Array;
        da[0] = seg.from.x;
        da[1] = seg.from.y;
        da[2] = seg.from.z;
        da[3] = this._spinneretWorldInGroup.x;
        da[4] = this._spinneretWorldInGroup.y;
        da[5] = this._spinneretWorldInGroup.z;
        this.draglineAttr.needsUpdate = true;
      }

      // Reveal glistening dew droplets gently behind the capture spiral as it wraps around them
      let dewChanged = false;
      for (let i = 0; i < this.dewPositions.length; i++) {
        const dtDist = currentDist - this.dewThresholds[i];
        if (dtDist >= 0 && dtDist < this.totalPathDist * 0.08) {
          const s = Math.min(1, dtDist / (this.totalPathDist * 0.035)) * this.dewScales[i];
          _scale.setScalar(s);
          _mat4.compose(this.dewPositions[i], _quat, _scale);
          this.dewMesh.setMatrixAt(i, _mat4);
          dewChanged = true;
        }
      }
      if (dewChanged) this.dewMesh.instanceMatrix.needsUpdate = true;

      // Gently fade the temporary wide scaffolding spiral as the tight capture spiral replaces it
      const captureFraction = this.totalVerts.capture > 0 ? counts.capture / this.totalVerts.capture : 0;
      this.scaffoldMat.opacity = THREE.MathUtils.lerp(0.26, 0.06, captureFraction);
    } else {
      // One-time lock-in when spinning finishes
      if (!this.completed) {
        this.completed = true;
        this.dragline.visible = false;

        // Ensure every single silk segment sits at exact final endpoint
        for (const s of this.segments) {
          if (!s.dryWalk && s.vertexCount === 2) {
            const buf = this.layerBuffers[s.layer];
            const tipIdx = (s.vertexOffset + 1) * 3;
            buf[tipIdx] = s.to.x;
            buf[tipIdx + 1] = s.to.y;
            buf[tipIdx + 2] = s.to.z;
          }
        }
        for (const layer of ['frame', 'spoke', 'scaffold', 'capture'] as const) {
          this.layerAttrs[layer].needsUpdate = true;
          this.shownVerts[layer] = this.totalVerts[layer];
          (
            layer === 'frame'
              ? this.frameLine
              : layer === 'spoke'
              ? this.spokeLine
              : layer === 'scaffold'
              ? this.scaffoldLine
              : this.captureLine
          ).geometry.setDrawRange(0, this.totalVerts[layer]);
        }

        // Reveal all dew beads at full glistening scale
        for (let i = 0; i < this.dewPositions.length; i++) {
          _scale.setScalar(this.dewScales[i]);
          _mat4.compose(this.dewPositions[i], _quat, _scale);
          this.dewMesh.setMatrixAt(i, _mat4);
        }
        this.dewMesh.instanceMatrix.needsUpdate = true;
        this.scaffoldMat.opacity = 0.06;
      }

      // Settled at the center hub, hanging upside-down facing outward toward camera & gently breathing
      this.spiderGroup.position.copy(this.hub);
      this.spiderGroup.position.y += Math.sin(t * 1.45) * 0.0022;
      this.spiderGroup.position.z += 0.009 + Math.cos(t * 1.1) * 0.0012;

      // Orient resting spider head-down (-webV) with dorsal cross facing camera (+webNormal)
      _vC.copy(this.webV).negate();
      _side.crossVectors(this.webNormal, _vC).normalize();
      _mat4.makeBasis(_side, this.webNormal, _vC);
      this.spiderGroup.quaternion.setFromRotationMatrix(_mat4);

      // Subtle living leg-pluck check every few seconds
      if (t >= this.nextPluckAt) {
        this.pluckTimer = 0.7;
        this.nextPluckAt = t + 8 + Math.random() * 10;
      }
      if (this.pluckTimer > 0) {
        this.pluckTimer = Math.max(0, this.pluckTimer - dt);
        const pluck = Math.sin(this.pluckTimer * 28) * 0.14 * (this.pluckTimer / 0.7);
        this.legsA.rotation.x = pluck;
        this.legsB.rotation.x = -pluck * 0.6;
        this.abdomenGroup.rotation.z = pluck * 0.35;
      } else {
        this.legsA.rotation.x = Math.sin(t * 1.6) * 0.025;
        this.legsB.rotation.x = -Math.sin(t * 1.6) * 0.025;
        this.abdomenGroup.rotation.z = Math.sin(t * 0.9) * 0.03;
      }
      this.abdomenGroup.rotation.y = Math.sin(t * 0.7) * 0.02;
      this.abdomenGroup.rotation.x = Math.cos(t * 1.2) * 0.025;
    }

    // Subtle sunlit forest shimmer across the pearly silk threads
    const shimmer = 0.9 + Math.sin(t * 2.1 + 0.6) * 0.1;
    this.frameMat.opacity = 0.46 * shimmer;
    this.spokeMat.opacity = 0.4 * shimmer;
    this.captureMat.opacity = 0.58 * shimmer;
    this.dewMat.opacity = 0.48 + Math.sin(t * 3.1) * 0.16;
  }

  public dispose(): void {
    this.group.parent?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
  }
}
