import * as THREE from 'three';
import {
  BOARD_HALF_SIZE,
  BOARD_SURFACE_Y,
  GROUND_Y,
  NODE_COUNT,
  NODE_WORLD_POS,
  PIECE_RADIUS,
  STANDARD_EDGES,
  DIAGONAL_EDGES,
} from './constants.ts';

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

/**
 * Generates a rich, seamless emerald garden-foliage carpet texture (zero brown soil!)
 * to fill the bright wood areas between the dark brown inlaid grid lines.
 */
function createLushFoliageCarpetTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rand = makeSeededRand(88317);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;

  // Deep velvety emerald base — absolutely no brown earth tones
  ctx.fillStyle = '#245222';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  // Overlapping leafy clover / boxwood rosettes
  const greens = ['#1f4a1d', '#2b6126', '#35742c', '#418634', '#265824', '#4e963c'];
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 3 + rand() * 9;
    ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(100 + rand() * 120);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.globalAlpha = 0.45;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    bctx.fill();
  }
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;

  // Fine bright foliage highlights
  for (let i = 0; i < 900; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(98, 168, 72, 0.45)' : 'rgba(20, 56, 20, 0.45)';
    ctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 3.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 3.2);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Generates a luminous storybook turquoise garden-pond water texture with
 * gentle radial depth shading, submerged jade pebbles, and soft light caustics.
 */
function createPondWaterTexture(): THREE.CanvasTexture {
  const rand = makeSeededRand(99241);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size * 0.5;

  const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, size * 0.5);
  grad.addColorStop(0.0, '#0a4854');
  grad.addColorStop(0.45, '#126572');
  grad.addColorStop(0.8, '#1e8a8d');
  grad.addColorStop(1.0, '#2d7a64');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle submerged mossy jade pebbles near shallow edges
  const pebbles = ['#1d6b66', '#2c8478', '#165258', '#3e947e'];
  for (let i = 0; i < 65; i++) {
    const a = rand() * Math.PI * 2;
    const r = (0.28 + rand() * 0.2) * size;
    const x = cx + Math.cos(a) * r;
    const y = cx + Math.sin(a) * r;
    ctx.fillStyle = pebbles[Math.floor(rand() * pebbles.length)];
    ctx.globalAlpha = 0.28 + rand() * 0.22;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + rand() * 8, 3 + rand() * 6, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate dappled sun caustics shimmering across the water
  ctx.strokeStyle = 'rgba(176, 245, 242, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 28; i++) {
    const x = cx + (rand() - 0.5) * size * 0.72;
    const y = cx + (rand() - 0.5) * size * 0.72;
    const rr = 8 + rand() * 18;
    ctx.globalAlpha = 0.16 + rand() * 0.18;
    ctx.beginPath();
    ctx.arc(x, y, rr, rand() * Math.PI, rand() * Math.PI + 1.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Builds a rounded-square THREE.Shape centered at (0,0) for the central garden basin. */
function makeRoundedSquareShape(halfSize: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = halfSize;
  const r = Math.min(radius, h * 0.8);
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

/**
 * Shared builders for 6 dramatically distinct 3D flower species geometries.
 * Exported so wooden pieces during flower-bed mode can overflow with the
 * exact same rich botanical variety!
 */
export interface VariedFlowerGeometries {
  rose: THREE.BufferGeometry;
  tulip: THREE.BufferGeometry;
  lily: THREE.BufferGeometry;
  daisy: THREE.BufferGeometry;
  pompom: THREE.BufferGeometry;
  spire: THREE.BufferGeometry;
  centerDot: THREE.BufferGeometry;
  leafCushion: THREE.BufferGeometry;
}

function mergeBuffers(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pos = g.attributes.position;
    let norm = g.attributes.normal;
    if (!norm) {
      g.computeVertexNormals();
      norm = g.attributes.normal;
    }
    for (let i = 0; i < pos.count; i++) {
      positions[(vOffset + i) * 3] = pos.getX(i);
      positions[(vOffset + i) * 3 + 1] = pos.getY(i);
      positions[(vOffset + i) * 3 + 2] = pos.getZ(i);
      normals[(vOffset + i) * 3] = norm.getX(i);
      normals[(vOffset + i) * 3 + 1] = norm.getY(i);
      normals[(vOffset + i) * 3 + 2] = norm.getZ(i);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        indices[iOffset + i] = g.index.getX(i) + vOffset;
      }
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.computeVertexNormals();
  return out;
}

export function createVariedFlowerGeometries(): VariedFlowerGeometries {
  // 1. Layered cupped Rose / Peony rosette (2 concentric tilted petal rings + tight bud core)
  const buildPetalRing = (
    count: number,
    innerR: number,
    outerR: number,
    halfW: number,
    baseY: number,
    tipY: number,
    angleOffset: number
  ): THREE.BufferGeometry => {
    const pos: number[] = [];
    const idx: number[] = [];
    let c = 0;
    for (let p = 0; p < count; p++) {
      const a = (p / count) * Math.PI * 2 + angleOffset;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa;
      const pz = ca;
      const midR = (innerR + outerR) * 0.56;
      const midY = baseY + (tipY - baseY) * 0.45;
      pos.push(
        ca * innerR, baseY, sa * innerR,
        ca * midR + px * halfW, midY, sa * midR + pz * halfW,
        ca * outerR, tipY, sa * outerR,
        ca * midR - px * halfW, midY, sa * midR - pz * halfW
      );
      idx.push(c, c + 1, c + 2, c, c + 2, c + 3);
      c += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  const roseCore = new THREE.SphereGeometry(0.03, 7, 5);
  roseCore.scale(1, 0.85, 1);
  roseCore.translate(0, 0.042, 0);
  const rose = mergeBuffers([
    buildPetalRing(6, 0.015, 0.095, 0.042, 0.01, 0.048, 0),
    buildPetalRing(5, 0.012, 0.068, 0.032, 0.025, 0.068, 0.35),
    roseCore,
  ]);

  // 2. Sculpted upright Tulip / Bell Goblet chalice (LatheGeometry)
  const tulipProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.026, 0.008),
    new THREE.Vector2(0.056, 0.038),
    new THREE.Vector2(0.064, 0.088),
    new THREE.Vector2(0.052, 0.132),
    new THREE.Vector2(0.038, 0.118),
    new THREE.Vector2(0.022, 0.065),
  ];
  const tulip = new THREE.LatheGeometry(tulipProfile, 7);
  tulip.computeVertexNormals();

  // 3. Dramatic Star Lily (6 long pointed arched trumpet petals flaring gracefully outward)
  const lilyPos: number[] = [];
  const lilyIdx: number[] = [];
  let lc = 0;
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    const r0 = 0.012;
    const r1 = 0.062;
    const r2 = 0.125;
    const hw = 0.024;
    lilyPos.push(
      ca * r0, 0.012, sa * r0,
      ca * r1 + px * hw, 0.056, sa * r1 + pz * hw,
      ca * r2, 0.032, sa * r2,
      ca * r1 - px * hw, 0.056, sa * r1 - pz * hw
    );
    lilyIdx.push(lc, lc + 1, lc + 2, lc, lc + 2, lc + 3);
    lc += 4;
  }
  const lily = new THREE.BufferGeometry();
  lily.setAttribute('position', new THREE.Float32BufferAttribute(lilyPos, 3));
  lily.setIndex(lilyIdx);
  lily.computeVertexNormals();

  // 4. Daisy / Aster wheel (12 slender radiating petals)
  const daisy = buildPetalRing(12, 0.02, 0.105, 0.016, 0.016, 0.028, 0);

  // 5. Hydrangea / Pom-Pom globe cluster (7 billowing rounded florets)
  const pomParts: THREE.BufferGeometry[] = [];
  const addFloret = (x: number, y: number, z: number, r: number) => {
    const s = new THREE.IcosahedronGeometry(r, 0);
    s.translate(x, y, z);
    pomParts.push(s);
  };
  addFloret(0, 0.072, 0, 0.038);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    addFloret(Math.cos(a) * 0.044, 0.048 + (k % 2) * 0.012, Math.sin(a) * 0.044, 0.032);
  }
  const pompom = mergeBuffers(pomParts);

  // 6. Foxglove / Delphinium mini tiered bell spire (compact tapered vertical blossom spike)
  const spireParts: THREE.BufferGeometry[] = [];
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.03 + tier * 0.042;
    const count = 4 - (tier === 2 ? 1 : 0);
    const rad = 0.032 - tier * 0.008;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + tier * 0.7;
      const bell = new THREE.ConeGeometry(0.024 - tier * 0.004, 0.044, 6);
      bell.rotateX(Math.PI); // tiny bell opening downward
      bell.translate(Math.cos(a) * rad, y, Math.sin(a) * rad);
      spireParts.push(bell);
    }
  }
  const spire = mergeBuffers(spireParts);

  const centerDot = new THREE.SphereGeometry(0.026, 6, 5);
  centerDot.scale(1, 0.62, 1);

  const leafCushion = new THREE.DodecahedronGeometry(1, 0);

  return { rose, tulip, lily, daisy, pompom, spire, centerDot, leafCushion };
}

/**
 * Sculpted 3D ornamental grass tuft (10 curved radiating tapered blades).
 * Used as a predominant plant inside formal parterre grass beds and corner anchors.
 */
function createOrnamentalGrassTuftGeometry(): THREE.BufferGeometry {
  const rand = makeSeededRand(73319);
  const blades = 10;
  const segs = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const px = -sin;
    const pz = cos;
    const height = 0.13 + rand() * 0.11;
    const baseW = 0.017 + rand() * 0.008;
    const baseRad = 0.012 + rand() * 0.036;
    const archOut = 0.085 + rand() * 0.095;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = baseW * (1 - t * 0.92);
      const reach = baseRad + archOut * Math.pow(t, 1.55);
      const y = height * Math.sin(t * Math.PI * 0.58) * (1 - 0.12 * t * t);
      const cx = cos * reach;
      const cz = sin * reach;

      if (s < segs) {
        positions.push(cx - px * w, y, cz - pz * w);
        positions.push(cx + px * w, y, cz + pz * w);
        uvs.push(0, t, 1, t);
      } else {
        positions.push(cx, y, cz);
        uvs.push(0.5, 1);
      }
    }
    for (let s = 0; s < segs - 1; s++) {
      const i0 = vertOffset + s * 2;
      indices.push(i0, i0 + 1, i0 + 2);
      indices.push(i0 + 1, i0 + 3, i0 + 2);
    }
    const lastRow = vertOffset + (segs - 1) * 2;
    indices.push(lastRow, lastRow + 1, lastRow + 2);
    vertOffset += segs * 2 + 1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface VegetableGeometries {
  cabbage: THREE.BufferGeometry[];
  carrotBody: THREE.BufferGeometry[];
  carrotTop: THREE.BufferGeometry[];
  tomatoCluster: THREE.BufferGeometry[];
  pumpkinBody: THREE.BufferGeometry[];
  pumpkinStem: THREE.BufferGeometry[];
  eggplant: THREE.BufferGeometry[];
  radishBody: THREE.BufferGeometry[];
  radishTop: THREE.BufferGeometry[];
  leekTuft: THREE.BufferGeometry[];
  all: THREE.BufferGeometry[];
}

/**
 * Helper: creates an organic ruffled cup leaf ring with wavy heights & curl.
 */
function makeOrganicLeafRing(
  count: number,
  rIn: number,
  rOut: number,
  yLow: number,
  yHigh: number,
  hw: number,
  off: number,
  rand: () => number
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  let c = 0;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + off + (rand() - 0.5) * 0.16;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    const ro = rOut * (0.9 + rand() * 0.24);
    const yh = yHigh * (0.86 + rand() * 0.28);
    const w = hw * (0.88 + rand() * 0.24);
    const rm = (rIn + ro) * 0.56;
    const ym = (yLow + yh) * 0.65;
    pos.push(
      ca * rIn, yLow, sa * rIn,
      ca * rm + px * w, ym, sa * rm + pz * w,
      ca * ro, yh, sa * ro,
      ca * rm - px * w, ym, sa * rm - pz * w
    );
    idx.push(c, c + 1, c + 2, c, c + 2, c + 3);
    c += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Builds 3 distinct sculpted organic 3D variants for each of the 7 classic garden
 * vegetables so the potager patch feels lush, hand-grown, and delightfully varied.
 */
function createVegetableGeometries(): VegetableGeometries {
  const rand = makeSeededRand(40291);
  const all: THREE.BufferGeometry[] = [];
  const keep = <T extends THREE.BufferGeometry>(g: T): T => {
    all.push(g);
    return g;
  };

  // ------------------------------------------------------------------
  // 1. CABBAGES: (A) wide ruffled savoy, (B) tall pointed hispi, (C) compact round ball
  // ------------------------------------------------------------------
  const cabAHeart = new THREE.SphereGeometry(0.058, 9, 7);
  cabAHeart.scale(1.06, 0.72, 1.0);
  cabAHeart.translate(0, 0.044, 0);
  const cabA = keep(
    mergeBuffers([
      makeOrganicLeafRing(8, 0.024, 0.145, 0.006, 0.056, 0.056, 0, rand),
      makeOrganicLeafRing(6, 0.018, 0.106, 0.02, 0.09, 0.05, 0.34, rand),
      cabAHeart,
    ])
  );

  const cabBCore = new THREE.ConeGeometry(0.068, 0.145, 9, 2);
  cabBCore.translate(0, 0.072, 0);
  const cabB = keep(
    mergeBuffers([
      makeOrganicLeafRing(6, 0.022, 0.108, 0.008, 0.095, 0.048, 0.12, rand),
      makeOrganicLeafRing(5, 0.018, 0.082, 0.026, 0.128, 0.042, 0.55, rand),
      cabBCore,
    ])
  );

  const cabCCore = new THREE.IcosahedronGeometry(0.074, 1);
  cabCCore.scale(1.02, 0.84, 0.96);
  cabCCore.translate(0, 0.056, 0);
  const cabCPos = cabCCore.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cabCPos.count; i++) {
    const vx = cabCPos.getX(i);
    const vy = cabCPos.getY(i);
    const vz = cabCPos.getZ(i);
    const rib = 1 + 0.08 * Math.sin(Math.atan2(vz, vx) * 5);
    cabCPos.setXYZ(i, vx * rib, vy, vz * rib);
  }
  cabCCore.computeVertexNormals();
  const cabC = keep(
    mergeBuffers([
      makeOrganicLeafRing(5, 0.028, 0.118, 0.01, 0.074, 0.058, 0.2, rand),
      cabCCore,
    ])
  );

  // ------------------------------------------------------------------
  // 2. CARROTS: (A) single Nantes, (B) plump Chantenay pair, (C) slender crooked trio
  // ------------------------------------------------------------------
  const makeCarrotTopFan = (fronds: number, height: number, spread: number, offsetX = 0, offsetZ = 0, baseY = 0.048): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * Math.PI * 2 + (rand() - 0.5) * 0.28;
      const fh = height * (0.78 + rand() * 0.42);
      const fr = new THREE.ConeGeometry(0.015 + rand() * 0.008, fh, 4);
      fr.translate(0, fh * 0.5, 0);
      fr.rotateZ(spread + rand() * 0.26);
      fr.rotateY(a);
      fr.translate(offsetX, baseY, offsetZ);
      parts.push(fr);
    }
    return mergeBuffers(parts);
  };

  const carA = keep(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.019, 0.004),
        new THREE.Vector2(0.036, 0.038),
        new THREE.Vector2(0.041, 0.056),
        new THREE.Vector2(0.028, 0.064),
        new THREE.Vector2(0.0, 0.065),
      ],
      9
    )
  );
  const carTopA = keep(makeCarrotTopFan(7, 0.14, 0.28, 0, 0, 0.052));

  const carB1 = new THREE.CylinderGeometry(0.038, 0.018, 0.072, 8);
  carB1.rotateZ(0.22);
  carB1.translate(-0.032, 0.028, 0.016);
  const carB2 = new THREE.CylinderGeometry(0.032, 0.015, 0.062, 8);
  carB2.rotateZ(-0.28);
  carB2.translate(0.034, 0.024, -0.02);
  const carB = keep(mergeBuffers([carB1, carB2]));
  const carTopB = keep(
    mergeBuffers([
      makeCarrotTopFan(5, 0.115, 0.26, -0.038, 0.016, 0.05),
      makeCarrotTopFan(4, 0.098, 0.3, 0.04, -0.02, 0.044),
    ])
  );

  const carCParts: THREE.BufferGeometry[] = [];
  const carCTopParts: THREE.BufferGeometry[] = [];
  const trioSpecs: Array<[number, number, number, number, number]> = [
    [-0.044, -0.014, 0.28, 0.018, 0.088],
    [0.038, -0.028, -0.32, 0.014, 0.074],
    [0.01, 0.042, 0.18, 0.016, 0.08],
  ];
  for (const [tx, tz, tilt, w, h] of trioSpecs) {
    const body = new THREE.CylinderGeometry(w * 1.45, w * 0.65, h, 7);
    body.rotateZ(tilt);
    body.rotateY(rand() * 0.8);
    body.translate(tx, h * 0.36, tz);
    carCParts.push(body);
    carCTopParts.push(makeCarrotTopFan(4, 0.105 + rand() * 0.035, 0.24, tx, tz, h * 0.64));
  }
  const carC = keep(mergeBuffers(carCParts));
  const carTopC = keep(mergeBuffers(carCTopParts));

  // ------------------------------------------------------------------
  // 3. TOMATOES: (A) ribbed beefsteak pair, (B) 3-globe truss, (C) elongated Roma bunch
  // ------------------------------------------------------------------
  const makeRibbedTomato = (r: number, squat: number, ribs: number): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(r, 12, 7);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const ang = Math.atan2(z, x);
      const mod = 1 + 0.11 * Math.sin(ang * ribs);
      p.setXYZ(i, x * mod, y * squat, z * mod);
    }
    g.computeVertexNormals();
    return g;
  };

  const tomA1 = makeRibbedTomato(0.052, 0.68, 6);
  tomA1.rotateZ(0.16);
  tomA1.translate(-0.036, 0.052, 0.016);
  const tomA2 = makeRibbedTomato(0.044, 0.72, 5);
  tomA2.rotateZ(-0.22);
  tomA2.translate(0.044, 0.048, -0.024);
  const tomA = keep(mergeBuffers([tomA1, tomA2]));

  const tomBParts: THREE.BufferGeometry[] = [];
  const tomBSpecs: Array<[number, number, number, number, number]> = [
    [-0.04, 0.058, 0.024, 0.043, 0.88],
    [0.042, 0.072, -0.022, 0.037, 0.92],
    [0.004, 0.098, 0.032, 0.032, 0.86],
    [-0.008, 0.048, -0.042, 0.029, 0.94],
  ];
  for (const [tx, ty, tz, tr, sq] of tomBSpecs) {
    const s = new THREE.SphereGeometry(tr, 9, 6);
    s.scale(1.06, sq, 1.02);
    s.translate(tx, ty, tz);
    tomBParts.push(s);
  }
  const tomB = keep(mergeBuffers(tomBParts));

  const tomCParts: THREE.BufferGeometry[] = [];
  const romaSpecs: Array<[number, number, number, number, number]> = [
    [-0.042, 0.06, 0.012, 0.42, 0.026],
    [0.036, 0.068, 0.024, -0.36, 0.025],
    [0.008, 0.088, -0.032, 0.2, 0.023],
  ];
  for (const [rx, ry, rz, tilt, r] of romaSpecs) {
    const pl = new THREE.CapsuleGeometry(r, r * 1.4, 5, 8);
    pl.rotateZ(tilt);
    pl.rotateY(rand() * Math.PI);
    pl.translate(rx, ry, rz);
    tomCParts.push(pl);
  }
  const tomC = keep(mergeBuffers(tomCParts));

  // ------------------------------------------------------------------
  // 4. PUMPKINS: (A) wide 8-lobe classic, (B) tall Jarrahdale squash, (C) twin gourds
  // ------------------------------------------------------------------
  const makePumpkinShape = (lobes: number, radius: number, rx: number, ry: number, rz: number, offsetX = 0, offsetY = 0.046, offsetZ = 0): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const lobe = new THREE.SphereGeometry(radius, 8, 6);
      lobe.scale(rx, ry, rz);
      lobe.rotateY(a);
      lobe.translate(offsetX + Math.cos(a) * (radius * 0.44), offsetY, offsetZ + Math.sin(a) * (radius * 0.44));
      parts.push(lobe);
    }
    return mergeBuffers(parts);
  };

  const pumA = keep(makePumpkinShape(8, 0.062, 0.78, 0.66, 0.96, 0, 0.042, 0));
  const pumStemA = keep(
    (() => {
      const st = new THREE.CylinderGeometry(0.009, 0.017, 0.05, 6);
      st.rotateZ(0.32);
      st.translate(0.008, 0.092, 0);
      return st;
    })()
  );

  const pumB = keep(makePumpkinShape(7, 0.058, 0.76, 0.94, 0.88, 0, 0.056, 0));
  const pumStemB = keep(
    (() => {
      const st = new THREE.CylinderGeometry(0.008, 0.014, 0.058, 6);
      st.rotateZ(-0.24);
      st.rotateX(0.18);
      st.translate(-0.006, 0.118, 0.004);
      return st;
    })()
  );

  const pumC = keep(
    mergeBuffers([
      makePumpkinShape(6, 0.048, 0.82, 0.6, 0.94, -0.04, 0.032, 0.012),
      makePumpkinShape(5, 0.034, 0.86, 0.88, 0.86, 0.052, 0.032, -0.022),
    ])
  );
  const pumStemC = keep(
    (() => {
      const s1 = new THREE.CylinderGeometry(0.007, 0.012, 0.034, 5);
      s1.rotateZ(0.28);
      s1.translate(-0.038, 0.068, 0.012);
      const s2 = new THREE.CylinderGeometry(0.006, 0.01, 0.03, 5);
      s2.rotateZ(-0.35);
      s2.translate(0.054, 0.066, -0.022);
      return mergeBuffers([s1, s2]);
    })()
  );

  // ------------------------------------------------------------------
  // 5. EGGPLANTS: (A) teardrop pair, (B) heroic reclining aubergine, (C) slender Asian trio
  // ------------------------------------------------------------------
  const makeTeardropEggplant = (scale: number): THREE.BufferGeometry =>
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.026 * scale, 0.006 * scale),
        new THREE.Vector2(0.042 * scale, 0.034 * scale),
        new THREE.Vector2(0.038 * scale, 0.072 * scale),
        new THREE.Vector2(0.026 * scale, 0.106 * scale),
        new THREE.Vector2(0.014 * scale, 0.132 * scale),
        new THREE.Vector2(0.0, 0.138 * scale),
      ],
      9
    );

  const eggA1 = makeTeardropEggplant(0.95);
  eggA1.rotateZ(0.46);
  eggA1.translate(-0.022, 0.014, 0.018);
  const eggA2 = makeTeardropEggplant(0.8);
  eggA2.rotateZ(-0.38);
  eggA2.rotateY(0.8);
  eggA2.translate(0.034, 0.016, -0.022);
  const eggA = keep(mergeBuffers([eggA1, eggA2]));

  const eggBSingle = makeTeardropEggplant(1.22);
  eggBSingle.rotateZ(1.08);
  eggBSingle.rotateY(0.35);
  eggBSingle.translate(0.052, 0.02, -0.01);
  const eggB = keep(eggBSingle);

  const eggCParts: THREE.BufferGeometry[] = [];
  const asianSpecs: Array<[number, number, number, number]> = [
    [-0.038, 0.018, 0.55, 0.3],
    [0.036, 0.022, -0.5, 2.2],
    [0.004, -0.04, 0.42, 4.1],
  ];
  for (const [ex, ez, tilt, yaw] of asianSpecs) {
    const sl = new THREE.CapsuleGeometry(0.018, 0.098, 4, 7);
    sl.translate(0, 0.049, 0);
    sl.rotateZ(tilt);
    sl.rotateY(yaw);
    sl.translate(ex, 0.014, ez);
    eggCParts.push(sl);
  }
  const eggC = keep(mergeBuffers(eggCParts));

  // ------------------------------------------------------------------
  // 6. RADISHES: (A) round Cherry Belle trio, (B) French Breakfast oval pair, (C) chunky daikon-root pair
  // ------------------------------------------------------------------
  const radAParts: THREE.BufferGeometry[] = [];
  const radASpecs: Array<[number, number, number, number]> = [
    [-0.036, 0.028, 0.016, 0.033],
    [0.034, 0.034, -0.02, 0.029],
    [0.006, 0.024, 0.038, 0.024],
  ];
  for (const [rx, ry, rz, rr] of radASpecs) {
    const rb = new THREE.SphereGeometry(rr, 8, 6);
    rb.scale(1.04, 0.86, 1.0);
    rb.translate(rx, ry, rz);
    radAParts.push(rb);
  }
  const radA = keep(mergeBuffers(radAParts));

  const radB1 = new THREE.CapsuleGeometry(0.024, 0.048, 5, 8);
  radB1.rotateZ(0.32);
  radB1.translate(-0.028, 0.034, 0.01);
  const radB2 = new THREE.CapsuleGeometry(0.021, 0.042, 5, 8);
  radB2.rotateZ(-0.28);
  radB2.translate(0.032, 0.032, -0.016);
  const radB = keep(mergeBuffers([radB1, radB2]));

  const radC1 = new THREE.CylinderGeometry(0.036, 0.018, 0.072, 8);
  radC1.rotateZ(0.18);
  radC1.translate(-0.024, 0.036, 0.012);
  const radC2 = new THREE.CylinderGeometry(0.029, 0.016, 0.058, 8);
  radC2.rotateZ(-0.26);
  radC2.translate(0.032, 0.028, -0.02);
  const radC = keep(mergeBuffers([radC1, radC2]));

  // Matched leafy crowns sprouting right out of each radish variant's bulbs
  const radTopA = keep(
    mergeBuffers([
      makeCarrotTopFan(4, 0.095, 0.3, -0.036, 0.016, 0.048),
      makeCarrotTopFan(4, 0.088, 0.28, 0.034, -0.02, 0.052),
      makeCarrotTopFan(3, 0.078, 0.32, 0.006, 0.038, 0.042),
    ])
  );
  const radTopB = keep(
    mergeBuffers([
      makeCarrotTopFan(4, 0.098, 0.26, -0.04, 0.01, 0.058),
      makeCarrotTopFan(4, 0.092, 0.28, 0.042, -0.016, 0.054),
    ])
  );
  const radTopC = keep(
    mergeBuffers([
      makeCarrotTopFan(5, 0.11, 0.26, -0.03, 0.012, 0.068),
      makeCarrotTopFan(4, 0.095, 0.3, 0.038, -0.02, 0.054),
    ])
  );

  // ------------------------------------------------------------------
  // 7. LEEKS & SCALLIONS: (A) sturdy leek fan, (B) wispy chive fountain, (C) bulbous spring onions
  // ------------------------------------------------------------------
  const leekAParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.1;
    const h = 0.13 + (i % 2) * 0.045 + rand() * 0.03;
    const stalk = new THREE.CylinderGeometry(0.017, 0.021, h, 6);
    stalk.scale(1.25, 1, 0.72);
    stalk.translate(0, h * 0.5, 0);
    stalk.rotateZ(0.14 + (i % 2) * 0.12);
    stalk.rotateY(a);
    stalk.translate(Math.cos(a) * 0.028, 0, Math.sin(a) * 0.028);
    leekAParts.push(stalk);
  }
  const leekA = keep(mergeBuffers(leekAParts));

  const leekBParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const h = 0.16 + rand() * 0.095;
    const blade = new THREE.ConeGeometry(0.012, h, 4);
    blade.translate(0, h * 0.5, 0);
    blade.rotateZ(0.24 + rand() * 0.22);
    blade.rotateY(a);
    blade.translate(Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02);
    leekBParts.push(blade);
  }
  const leekB = keep(mergeBuffers(leekBParts));

  const leekCParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const bx = Math.cos(a) * 0.032;
    const bz = Math.sin(a) * 0.032;
    const bulb = new THREE.SphereGeometry(0.026 + (i % 2) * 0.005, 7, 5);
    bulb.scale(1, 1.35, 1);
    bulb.translate(bx, 0.026, bz);
    leekCParts.push(bulb);
    const shoot = new THREE.CylinderGeometry(0.009, 0.015, 0.125 + rand() * 0.04, 5);
    shoot.translate(0, 0.062, 0);
    shoot.rotateZ(0.2 + (i % 2) * 0.14);
    shoot.rotateY(a);
    shoot.translate(bx, 0.04, bz);
    leekCParts.push(shoot);
  }
  const leekC = keep(mergeBuffers(leekCParts));

  return {
    cabbage: [cabA, cabB, cabC],
    carrotBody: [carA, carB, carC],
    carrotTop: [carTopA, carTopB, carTopC],
    tomatoCluster: [tomA, tomB, tomC],
    pumpkinBody: [pumA, pumB, pumC],
    pumpkinStem: [pumStemA, pumStemB, pumStemC],
    eggplant: [eggA, eggB, eggC],
    radishBody: [radA, radB, radC],
    radishTop: [radTopA, radTopB, radTopC],
    leekTuft: [leekA, leekB, leekC],
    all,
  };
}

// 0=cabbage, 1=carrot, 2=tomato, 3=pumpkin, 4=eggplant, 5=radish, 6=leek
const VEG_CABBAGE = 0;
const VEG_CARROT = 1;
const VEG_TOMATO = 2;
const VEG_PUMPKIN = 3;
const VEG_EGGPLANT = 4;
const VEG_RADISH = 5;
const VEG_LEEK = 6;
const VEG_COUNT = 7;

const PALETTE_CABBAGE = [0x5ab046, 0x489639, 0x72c253, 0x84ce62, 0x5c9e6c, 0x794d78];
const PALETTE_CARROT = [0xee7424, 0xf68a30, 0xdd601b, 0xf27d28, 0xe85224, 0xf0ae2c];
const PALETTE_TOMATO = [0xdf2b24, 0xee3e2a, 0xc92222, 0xf2a829, 0xe66a22, 0x9e1f2c];
const PALETTE_PUMPKIN = [0xe8731c, 0xf28d29, 0xd86218, 0x5c8542, 0xc97b32, 0xd9a85c];
const PALETTE_EGGPLANT = [0x4c2268, 0x612d82, 0x3d1a54, 0x6e3790, 0x7d4c9c, 0x331644];
const PALETTE_RADISH = [0xcc2452, 0xe23c6c, 0xb21e46, 0xe85a82, 0xd64860, 0xf0d6cf];
const PALETTE_LEEK = [0x4e9e42, 0x6ab450, 0x3b8236, 0x7dc25c, 0x589660, 0x88b86a];
const PALETTE_VEG_TOPS = [0x3b8f2f, 0x4ba036, 0x59ad3d, 0x347a2c, 0x66b848];

function classifyVegetableBed(x: number, z: number, hasDiagonals: boolean): { species: number; palette: number[] } {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const d = Math.max(ax, az);

  // 1) Center square: iconic Storybook Pumpkins around a neat central herb/leek star
  if (d < 1.15) {
    if (Math.hypot(x, z) < 0.42) {
      return { species: VEG_LEEK, palette: PALETTE_LEEK };
    }
    return { species: VEG_PUMPKIN, palette: PALETTE_PUMPKIN };
  }

  // 2) Inner-to-middle ring
  if (d < 2.3) {
    const isDiagonalAlt = hasDiagonals && ((x < 0) === (z < 0) ? ax > az : az > ax);
    if (isDiagonalAlt) return { species: VEG_LEEK, palette: PALETTE_LEEK };
    if (x < 0 && z < 0) return { species: VEG_CABBAGE, palette: PALETTE_CABBAGE };
    if (x >= 0 && z < 0) return { species: VEG_TOMATO, palette: PALETTE_TOMATO };
    if (x < 0 && z >= 0) return { species: VEG_CARROT, palette: PALETTE_CARROT };
    return { species: VEG_EGGPLANT, palette: PALETTE_EGGPLANT };
  }

  // 3) Middle-to-outer ring (bold contrast across every inlaid wood line!)
  if (d < 3.45) {
    const isDiagonalAlt = hasDiagonals && ((x < 0) === (z < 0) ? az > ax : ax > az);
    if (isDiagonalAlt) return { species: VEG_CABBAGE, palette: PALETTE_CABBAGE };
    if (x < 0 && z < 0) return { species: VEG_CARROT, palette: PALETTE_CARROT };
    if (x >= 0 && z < 0) return { species: VEG_LEEK, palette: PALETTE_LEEK };
    if (x < 0 && z >= 0) return { species: VEG_RADISH, palette: PALETTE_RADISH };
    return { species: VEG_PUMPKIN, palette: PALETTE_PUMPKIN };
  }

  // 4) Outer margin potager border & 4 cabbage corner anchors
  if (ax > 3.45 && az > 3.45) return { species: VEG_CABBAGE, palette: PALETTE_CABBAGE };
  if (z < -3.45) return { species: VEG_TOMATO, palette: PALETTE_TOMATO };
  if (z > 3.45) return { species: VEG_CARROT, palette: PALETTE_CARROT };
  if (x < -3.45) return { species: VEG_RADISH, palette: PALETTE_RADISH };
  return { species: VEG_LEEK, palette: PALETTE_LEEK };
}

// 0=rose, 1=tulip, 2=lily, 3=daisy, 4=pompom, 5=spire, 6=3D ornamental grass
const SPECIES_ROSE = 0;
const SPECIES_TULIP = 1;
const SPECIES_LILY = 2;
const SPECIES_DAISY = 3;
const SPECIES_POMPOM = 4;
const SPECIES_SPIRE = 5;
const SPECIES_GRASS = 6;
const SPECIES_COUNT = 7;

const PALETTE_ROSE = [0xd82b57, 0xee5a80, 0xf7a4bc, 0xb81f49];
const PALETTE_TULIP_GOLD = [0xf4b928, 0xfd7e2b, 0xffd75e, 0xe85a32];
const PALETTE_LILY_IVORY = [0xfff7ea, 0xf8b29b, 0xfde2c4, 0xf08c7e];
const PALETTE_DAISY_WHITE = [0xfffcf2, 0xf7ecc7, 0xfef5da, 0xeef3f8];
const PALETTE_DAISY_GOLD = [0xf9cf32, 0xf4a826, 0xfff0a3, 0xe8b931];
const PALETTE_POMPOM_BLUE = [0x6694e8, 0x92b4f2, 0xd8e5ff, 0x5278cc];
const PALETTE_POMPOM_VIOLET = [0x8c56d8, 0xb183eb, 0xdfc8ff, 0x6e3db8];
const PALETTE_SPIRE_ROYAL = [0x3c6be0, 0x7050df, 0x9c8bf5, 0x2b50b8];
const PALETTE_GRASS_EMERALD = [0x2e7528, 0x458e31, 0x60a63b, 0x266224, 0x76b042];
const PALETTE_GRASS_SAGE = [0x37765a, 0x4c8e6c, 0x6ba683, 0x2d6349, 0x80b591];

interface BedSpec {
  primarySpecies: number;
  primaryPalette: number[];
  accentSpecies: number;
  accentPalette: number[];
  accentChance: number;
}

/**
 * Classifies every coordinate strictly by the wooden Nine Men's Morris grid geometry
 * so each enclosed shape forms a deliberate botanical composition dominated by one plant type.
 */
function classifyGardenBed(x: number, z: number, hasDiagonals: boolean): BedSpec {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const d = Math.max(ax, az);

  // 1) Center square (royal rose centerpiece with crisp white/gold daisy medallion core)
  if (d < 1.15) {
    if (Math.hypot(x, z) < 0.42) {
      return {
        primarySpecies: SPECIES_DAISY,
        primaryPalette: PALETTE_DAISY_WHITE,
        accentSpecies: SPECIES_DAISY,
        accentPalette: PALETTE_DAISY_GOLD,
        accentChance: 0.25,
      };
    }
    return {
      primarySpecies: SPECIES_ROSE,
      primaryPalette: PALETTE_ROSE,
      accentSpecies: SPECIES_DAISY,
      accentPalette: PALETTE_DAISY_WHITE,
      accentChance: 0.08,
    };
  }

  // 2) Inner-to-middle ring (4 distinct corner parterre beds, or 8 alternating triangles in 12 Men's Morris)
  if (d < 2.3) {
    const isDiagonalAlt = hasDiagonals && ((x < 0) === (z < 0) ? ax > az : az > ax);
    if (isDiagonalAlt) {
      return {
        primarySpecies: SPECIES_GRASS,
        primaryPalette: PALETTE_GRASS_SAGE,
        accentSpecies: SPECIES_DAISY,
        accentPalette: PALETTE_DAISY_WHITE,
        accentChance: 0.1,
      };
    }
    if (x < 0 && z < 0) {
      // NW: Golden Amber Tulips
      return {
        primarySpecies: SPECIES_TULIP,
        primaryPalette: PALETTE_TULIP_GOLD,
        accentSpecies: SPECIES_GRASS,
        accentPalette: PALETTE_GRASS_EMERALD,
        accentChance: 0.1,
      };
    }
    if (x >= 0 && z < 0) {
      // NE: Royal Blue & Lavender Delphinium Spires
      return {
        primarySpecies: SPECIES_SPIRE,
        primaryPalette: PALETTE_SPIRE_ROYAL,
        accentSpecies: SPECIES_GRASS,
        accentPalette: PALETTE_GRASS_SAGE,
        accentChance: 0.1,
      };
    }
    if (x < 0 && z >= 0) {
      // SW: Periwinkle Blue & Pearl Hydrangeas
      return {
        primarySpecies: SPECIES_POMPOM,
        primaryPalette: PALETTE_POMPOM_BLUE,
        accentSpecies: SPECIES_DAISY,
        accentPalette: PALETTE_DAISY_WHITE,
        accentChance: 0.08,
      };
    }
    // SE: Ivory & Soft-Coral Star Lilies
    return {
      primarySpecies: SPECIES_LILY,
      primaryPalette: PALETTE_LILY_IVORY,
      accentSpecies: SPECIES_GRASS,
      accentPalette: PALETTE_GRASS_EMERALD,
      accentChance: 0.1,
    };
  }

  // 3) Middle-to-outer ring (strong contrast across every wooden line!)
  if (d < 3.45) {
    const isDiagonalAlt = hasDiagonals && ((x < 0) === (z < 0) ? az > ax : ax > az);
    if (isDiagonalAlt) {
      return {
        primarySpecies: SPECIES_DAISY,
        primaryPalette: PALETTE_DAISY_WHITE,
        accentSpecies: SPECIES_GRASS,
        accentPalette: PALETTE_GRASS_EMERALD,
        accentChance: 0.12,
      };
    }
    if (x < 0 && z < 0) {
      // NW: Lush 3D Ornamental Meadow Grass dotted sparingly with crisp white daisies
      return {
        primarySpecies: SPECIES_GRASS,
        primaryPalette: PALETTE_GRASS_EMERALD,
        accentSpecies: SPECIES_DAISY,
        accentPalette: PALETTE_DAISY_WHITE,
        accentChance: 0.12,
      };
    }
    if (x >= 0 && z < 0) {
      // NE: Blush & Crimson Peony Roses
      return {
        primarySpecies: SPECIES_ROSE,
        primaryPalette: PALETTE_ROSE,
        accentSpecies: SPECIES_GRASS,
        accentPalette: PALETTE_GRASS_EMERALD,
        accentChance: 0.09,
      };
    }
    if (x < 0 && z >= 0) {
      // SW: Warm Apricot & Gold Tulips
      return {
        primarySpecies: SPECIES_TULIP,
        primaryPalette: PALETTE_TULIP_GOLD,
        accentSpecies: SPECIES_DAISY,
        accentPalette: PALETTE_DAISY_WHITE,
        accentChance: 0.08,
      };
    }
    // SE: Royal Violet Hydrangeas
    return {
      primarySpecies: SPECIES_POMPOM,
      primaryPalette: PALETTE_POMPOM_VIOLET,
      accentSpecies: SPECIES_GRASS,
      accentPalette: PALETTE_GRASS_SAGE,
      accentChance: 0.1,
    };
  }

  // 4) Outer margin frame strips & 4 sculpted 3D grass corner anchors
  if (ax > 3.45 && az > 3.45) {
    return {
      primarySpecies: SPECIES_GRASS,
      primaryPalette: (x < 0) === (z < 0) ? PALETTE_GRASS_EMERALD : PALETTE_GRASS_SAGE,
      accentSpecies: SPECIES_DAISY,
      accentPalette: PALETTE_DAISY_WHITE,
      accentChance: 0.06,
    };
  }
  if (z < -3.45) {
    // North border facing Snow White & dwarfs: Crisp White Daisies
    return {
      primarySpecies: SPECIES_DAISY,
      primaryPalette: PALETTE_DAISY_WHITE,
      accentSpecies: SPECIES_GRASS,
      accentPalette: PALETTE_GRASS_EMERALD,
      accentChance: 0.1,
    };
  }
  if (z > 3.45) {
    // South border: Royal Sapphire Spires (contrasts cleanly against SW gold tulips & SE violet hydrangeas)
    return {
      primarySpecies: SPECIES_SPIRE,
      primaryPalette: PALETTE_SPIRE_ROYAL,
      accentSpecies: SPECIES_GRASS,
      accentPalette: PALETTE_GRASS_SAGE,
      accentChance: 0.1,
    };
  }
  if (x < -3.45) {
    // West border: Pure White Daisies (bright edge beside NW emerald grass & SW gold tulips)
    return {
      primarySpecies: SPECIES_DAISY,
      primaryPalette: PALETTE_DAISY_WHITE,
      accentSpecies: SPECIES_DAISY,
      accentPalette: PALETTE_DAISY_GOLD,
      accentChance: 0.12,
    };
  }
  // East border: Ivory & Coral Star Lilies (graceful beside NE roses & SE violet hydrangeas)
  return {
    primarySpecies: SPECIES_LILY,
    primaryPalette: PALETTE_LILY_IVORY,
    accentSpecies: SPECIES_GRASS,
    accentPalette: PALETTE_GRASS_EMERALD,
    accentChance: 0.1,
  };
}

interface FloatingPad {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  driftAmp: number;
  driftSpeed: number;
  phase: number;
  baseRotY: number;
  isHero: boolean;
}

interface RippleRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  maxScale: number;
  x: number;
  z: number;
}

interface SplashDrop {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  sx: number;
  sz: number;
}

type FrogPhase = 'sit' | 'crouch' | 'jump' | 'underwater' | 'emerge';
export type GardenEpisodeMode = 'flowers' | 'pond' | 'veggies' | 'trunks';
export const TRUNK_STUMP_HEIGHT = 0.185;
export const TRUNK_STUMP_TOP_Y = GROUND_Y + TRUNK_STUMP_HEIGHT;

/**
 * Generates deeply furrowed ancient oak-bark diffuse + bump textures (cached once).
 */
function createOakBarkTextures(isMobile: boolean): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = isMobile ? 256 : 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const rand = makeSeededRand(99241);
  if (ctx && bCtx) {
    ctx.fillStyle = '#4c3827';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // Deep vertical bark plates & ridges (wrapped along trunk length X -> canvas Y or X)
    const ridgeCount = isMobile ? 48 : 88;
    for (let i = 0; i < ridgeCount; i++) {
      const baseX = (i / ridgeCount) * size + (rand() - 0.5) * 6;
      const width = 4 + rand() * (isMobile ? 9 : 14);
      const isFissure = i % 3 === 0 || rand() < 0.34;
      const col = isFissure
        ? `rgb(${32 + Math.floor(rand() * 18)}, ${22 + Math.floor(rand() * 12)}, ${15 + Math.floor(rand() * 10)})`
        : `rgb(${84 + Math.floor(rand() * 44)}, ${62 + Math.floor(rand() * 34)}, ${40 + Math.floor(rand() * 24)})`;
      const bVal = isFissure ? 16 + Math.floor(rand() * 26) : 178 + Math.floor(rand() * 68);

      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      bCtx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.lineWidth = width;
      bCtx.lineCap = 'round';

      ctx.beginPath();
      bCtx.beginPath();
      const segs = 12;
      let cx = baseX;
      ctx.moveTo(cx, 0);
      bCtx.moveTo(cx, 0);
      for (let s = 1; s <= segs; s++) {
        cx += (rand() - 0.5) * 14;
        const cy = (s / segs) * size;
        ctx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      ctx.stroke();
      bCtx.stroke();
    }

    // Fine cross-checks & horizontal bark cracks
    const cracks = isMobile ? 55 : 110;
    for (let i = 0; i < cracks; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 10 + rand() * 26;
      ctx.strokeStyle = 'rgba(24,16,10,0.62)';
      ctx.lineWidth = 1.2 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, y);
      ctx.lineTo(x + w * 0.5, y + (rand() - 0.5) * 5);
      ctx.stroke();

      bCtx.strokeStyle = 'rgb(12,12,12)';
      bCtx.lineWidth = 1.4 + rand() * 2.0;
      bCtx.beginPath();
      bCtx.moveTo(x - w * 0.5, y);
      bCtx.lineTo(x + w * 0.5, y + (rand() - 0.5) * 5);
      bCtx.stroke();
    }

    // Organic dark bark knots
    const knotCount = isMobile ? 4 : 7;
    for (let k = 0; k < knotCount; k++) {
      const kx = rand() * size;
      const ky = rand() * size;
      const kr = 8 + rand() * (isMobile ? 12 : 20);
      for (let r = kr; r >= 2; r -= 3.5) {
        const shade = Math.floor(24 + (r / kr) * 56);
        ctx.strokeStyle = `rgba(${shade + 18}, ${shade + 4}, ${Math.max(10, shade - 8)}, 0.72)`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 0.65, r * 1.15, 0, 0, Math.PI * 2);
        ctx.stroke();
        bCtx.strokeStyle = `rgb(${r % 7 < 3 ? 210 : 50},${r % 7 < 3 ? 210 : 50},${r % 7 < 3 ? 210 : 50})`;
        bCtx.lineWidth = 2.6;
        bCtx.beginPath();
        bCtx.ellipse(kx, ky, r * 0.65, r * 1.15, 0, 0, Math.PI * 2);
        bCtx.stroke();
      }
    }

    // Subtle weathered olive-moss & pale lichen streaks clinging inside fissures
    const mossCount = isMobile ? 32 : 68;
    for (let m = 0; m < mossCount; m++) {
      const mx = rand() * size;
      const my = rand() * size;
      const mr = 5 + rand() * (isMobile ? 12 : 22);
      ctx.fillStyle =
        rand() < 0.72
          ? `rgba(${68 + Math.floor(rand() * 34)}, ${94 + Math.floor(rand() * 38)}, ${40 + Math.floor(rand() * 20)}, ${0.28 + rand() * 0.28})`
          : `rgba(${132 + Math.floor(rand() * 28)}, ${142 + Math.floor(rand() * 26)}, ${108 + Math.floor(rand() * 18)}, ${0.22 + rand() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(mx, my, mr * 0.45, mr * 1.15, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1.5);

  return { map, bumpMap };
}

/**
 * Generates a rich annual-growth-ring cross-section texture for the 24 carved stump nodes.
 */
function createTreeRingTopTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = makeSeededRand(31457);
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size / 2;
    // Outer dark bark ring
    ctx.fillStyle = '#3a291b';
    ctx.fillRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR);
    grad.addColorStop(0.0, '#784e2a');
    grad.addColorStop(0.3, '#9e6d3e');
    grad.addColorStop(0.75, '#c89e68');
    grad.addColorStop(0.92, '#d6b482');
    grad.addColorStop(0.94, '#4f3825');
    grad.addColorStop(1.0, '#362518');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.fill();

    // Wavy concentric annual growth rings
    for (let r = 8; r < maxR * 0.91; r += 6 + rand() * 3.5) {
      ctx.strokeStyle =
        rand() < 0.5 ? 'rgba(92,58,28,0.52)' : 'rgba(62,36,16,0.38)';
      ctx.lineWidth = 1.2 + rand() * 1.4;
      ctx.beginPath();
      const wobblePhase = rand() * Math.PI * 2;
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.2) {
        const rr = r + Math.sin(a * 3 + wobblePhase) * 2.2 + Math.cos(a * 5 - wobblePhase) * 1.1;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Subtle radial pith drying cracks
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2 + rand() * 0.9;
      const len = maxR * (0.28 + rand() * 0.36);
      ctx.strokeStyle = 'rgba(42,24,12,0.55)';
      ctx.lineWidth = 1.3 + rand() * 0.9;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a deeply sculpted gnarled oak trunk cylinder oriented along local X,
 * displaced with organic longitudinal ridges, knots, and a flattened resting underside.
 */
function createGnarledTrunkSegmentGeometry(
  length: number,
  radius: number,
  seed: number,
  isMobile: boolean
): THREE.BufferGeometry {
  const radSegs = isMobile ? 10 : 14;
  const lenSegs = isMobile ? 10 : 20;
  const geo = new THREE.CylinderGeometry(radius, radius * 1.04, length, radSegs, lenSegs, false);
  // Orient cylinder axis along +X so atan2(-dz, dx) maps straight onto board edges!
  geo.rotateZ(Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const rand = makeSeededRand(seed);
  const twistRate = (rand() - 0.5) * 0.9;
  const bowAmp = (rand() - 0.5) * 0.022;
  const knotU = (rand() - 0.5) * 0.55;
  const knotAng = rand() * Math.PI * 2;
  const ph1 = rand() * Math.PI * 2;
  const ph2 = rand() * Math.PI * 2;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const u = length > 0.001 ? x / length : 0; // -0.5..0.5
    const r = Math.hypot(y, z);
    if (r > 0.002) {
      const ang = Math.atan2(z, y) + u * twistRate;
      const ridge =
        Math.sin(ang * 5 + ph1) * 0.14 +
        Math.sin(ang * 9 + u * 6 + ph2) * 0.08 +
        Math.cos(ang * 3 - u * 4) * 0.06;
      // Organic burl/knot swelling
      const dKnot = Math.hypot((u - knotU) * 3.2, Math.sin((ang - knotAng) * 0.5) * 2.0);
      const knotBump = Math.exp(-dKnot * dKnot * 3.4) * 0.24;
      // Slight flared collar near ends where trunk meets stump joints
      const endFlare = Math.pow(Math.min(1, Math.abs(u) * 2), 4) * 0.12;
      const scale = 1.0 + ridge + knotBump + endFlare;
      y *= scale;
      z *= scale;
      // Slight organic snake-bow along trunk center
      z += Math.sin(u * Math.PI * 2) * bowAmp;
      // Flatten underside so trunk rests solidly on the board floor
      if (y < -radius * 0.35) y = -radius * 0.35 + (y + radius * 0.35) * 0.22;
      // Gently crown top height so board stays low and playable
      if (y > radius * 0.72) y = radius * 0.72 + (y - radius * 0.72) * 0.4;
      pos.setXYZ(i, x, y, z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a soft-edged, feathered woodland moss patch texture for under the
 * ground-level tree trunks so it blends naturally into the meadow clearing.
 */
function createForestMossFloorTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = makeSeededRand(77419);
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#25331a';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 16;
      const tone = rand();
      ctx.fillStyle =
        tone < 0.45
          ? `rgba(${34 + Math.floor(rand() * 20)}, ${52 + Math.floor(rand() * 28)}, ${20 + Math.floor(rand() * 14)}, 0.48)`
          : tone < 0.8
            ? `rgba(${56 + Math.floor(rand() * 24)}, ${78 + Math.floor(rand() * 32)}, ${26 + Math.floor(rand() * 16)}, 0.38)`
            : `rgba(${58 + Math.floor(rand() * 18)}, ${42 + Math.floor(rand() * 14)}, ${24 + Math.floor(rand() * 10)}, 0.32)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Soft feathered rounded-square alpha fade so zero sharp box frame appears on grass
    ctx.globalCompositeOperation = 'destination-in';
    const img = ctx.getImageData(0, 0, size, size);
    const data = img.data;
    const half = size * 0.5;
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const nx = Math.abs(px - half) / half;
        const ny = Math.abs(py - half) / half;
        // Superellipse distance (rounded rectangle feel)
        const d = Math.pow(Math.pow(nx, 4.2) + Math.pow(ny, 4.2), 1 / 4.2);
        const edge = 1 - smoothstep((d - 0.72) / 0.27);
        const idx = (py * size + px) * 4 + 3;
        data[idx] = Math.floor(data[idx] * edge);
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Periodic Classical Garden Overlay.
 * Keeps the ENTIRE wooden board frame, dark brown inlaid game grid, and exact height
 * completely stationary and untouched (NO stone swap, NO lifting!), while smoothly
 * cycling every geometric bright-wood pocket through:
 *  - Formal flower-bed composition (one predominant species per zone + 3D ornamental grass)
 *  - Flower bed with a central miniature water basin, drifting seaflowers & leaping frog
 *  - Fully filled storybook vegetable patch (cabbages, carrots, tomatoes, pumpkins, eggplants, radishes, leeks)
 */
export class GardenLabyrinthBoard {
  public readonly group: THREE.Group;
  private readonly carpetMesh: THREE.Mesh;
  private readonly carpetMat: THREE.MeshStandardMaterial;
  private readonly foliageGroup: THREE.Group;
  private readonly sharedFlowerGeos: VariedFlowerGeometries;
  private readonly grassTuftGeo: THREE.BufferGeometry;
  private readonly vegGeos: VegetableGeometries;
  private readonly cushionMat: THREE.MeshStandardMaterial;
  private readonly petalMat: THREE.MeshStandardMaterial;
  private readonly grassMat: THREE.MeshStandardMaterial;
  private readonly vegMat: THREE.MeshStandardMaterial;
  private readonly vegGlossMat: THREE.MeshStandardMaterial;
  private readonly vegStemMat: THREE.MeshStandardMaterial;
  private readonly centerMat: THREE.MeshStandardMaterial;

  private readonly flowerGroups: THREE.Group[] = [];
  private readonly bedDynamicGeos: THREE.BufferGeometry[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly tex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private readonly pondWaterTex: THREE.CanvasTexture;
  private readonly barkTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private readonly ringTopTex: THREE.CanvasTexture;
  private readonly mossFloorTex: THREE.CanvasTexture;
  private readonly trunkBarkMat: THREE.MeshStandardMaterial;
  private readonly trunkRingMat: THREE.MeshStandardMaterial;
  private readonly mossFloorMat: THREE.MeshStandardMaterial;
  private readonly mossTuftMat: THREE.MeshStandardMaterial;
  private readonly fungusMat: THREE.MeshStandardMaterial;
  private readonly trunkGroup: THREE.Group;

  // Optional central water basin (appears on some flower-bed episodes, not every one)
  private readonly pondGroup: THREE.Group;
  private readonly pondPads: FloatingPad[] = [];
  private readonly ripples: RippleRing[] = [];
  private readonly drops: SplashDrop[] = [];
  private frogGroup!: THREE.Group;
  private frogBackLeftLeg!: THREE.Group;
  private frogBackRightLeg!: THREE.Group;
  private frogThroatMesh!: THREE.Mesh;
  private frogPhase: FrogPhase = 'sit';
  private frogTimer = 2.6;
  private pondClock = 0;
  private rippleSpawnQueue = 0;
  private rippleSpawnCooldown = 0;
  private frogHeroX = -0.25;
  private frogHeroZ = 0.16;
  private frogSplashX = 0.2;
  private frogSplashZ = -0.14;
  private static readonly WATER_Y = BOARD_SURFACE_Y + 0.012;

  private readonly isMobile: boolean;
  private readonly allowShadows: boolean;
  private hasDiagonals = false;
  private gardenMode: GardenEpisodeMode = 'flowers';
  private gardenEpisodeCount = 0;

  // Automatic periodic cycle: strictly >= 120s between mutations, very irregular otherwise
  private enabled = true;
  private cyclePhase: 'wood' | 'toGarden' | 'garden' | 'toWood' = 'wood';
  private phaseTimer = GardenLabyrinthBoard.nextIrregularWoodHold();
  private blend = 0; // 0 = pure wood, 1 = fully filled garden/potager
  private modeBag: GardenEpisodeMode[] = [];

  private static readonly TRANSITION_SEC = 2.6;
  private static readonly MIN_INCIDENT_INTERVAL_SEC = 120.0;
  private static readonly GARDEN_HOLD_MIN = 22.0;
  private static readonly GARDEN_HOLD_VAR = 8.0;

  private static nextIrregularWoodHold(): number {
    const r = Math.random();
    const extra =
      r < 0.35
        ? Math.random() * 55.0 // 120–175s
        : r < 0.78
          ? 45.0 + Math.random() * 125.0 // 165–290s
          : 150.0 + Math.random() * 120.0; // 270–390s
    return GardenLabyrinthBoard.MIN_INCIDENT_INTERVAL_SEC + extra;
  }

  constructor(
    isMobile: boolean,
    allowShadows: boolean,
    sharedFlowerGeos: VariedFlowerGeometries
  ) {
    this.isMobile = isMobile;
    this.allowShadows = allowShadows && !isMobile;
    this.sharedFlowerGeos = sharedFlowerGeos;

    this.group = new THREE.Group();
    this.group.visible = false;
    this.foliageGroup = new THREE.Group();
    this.pondGroup = new THREE.Group();
    this.pondGroup.visible = false;
    this.trunkGroup = new THREE.Group();
    this.trunkGroup.visible = false;
    this.tex = createLushFoliageCarpetTextures();
    this.pondWaterTex = createPondWaterTexture();
    this.barkTex = createOakBarkTextures(isMobile);
    this.ringTopTex = createTreeRingTopTexture();
    this.mossFloorTex = createForestMossFloorTexture();
    this.trunkBarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.barkTex.map,
        bumpMap: this.barkTex.bumpMap,
        bumpScale: isMobile ? 0.16 : 0.28,
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    this.trunkRingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.ringTopTex,
        roughness: 0.86,
        metalness: 0.0,
      })
    );
    this.mossFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.mossFloorTex,
        roughness: 0.96,
        metalness: 0.0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.mossTuftMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b6324,
        roughness: 0.95,
        metalness: 0.0,
      })
    );
    this.fungusMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2925a,
        roughness: 0.78,
        metalness: 0.0,
      })
    );

    this.grassTuftGeo = this.trackGeo(createOrnamentalGrassTuftGeometry());
    this.vegGeos = createVegetableGeometries();
    this.geometries.push(...this.vegGeos.all);

    // Seamless lush emerald foliage carpet covering ALL bright wood interior
    // Placed at +0.0035 so dark brown inlaid grid strips (top +0.0135) & dark frame stay razor-sharp above it!
    const carpetGeo = this.trackGeo(
      new THREE.PlaneGeometry(BOARD_HALF_SIZE * 2 - 0.01, BOARD_HALF_SIZE * 2 - 0.01)
    );
    carpetGeo.rotateX(-Math.PI / 2);
    this.carpetMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.tex.map,
        bumpMap: this.tex.bumpMap,
        bumpScale: 0.14,
        roughness: 0.94,
        metalness: 0.0,
        transparent: true,
        opacity: 0,
        depthWrite: true,
      })
    );

    this.cushionMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    this.petalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.7,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    this.grassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    this.vegMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    this.vegGlossMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.34,
        metalness: 0.04,
      })
    );
    this.vegStemMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b702f,
        roughness: 0.85,
      })
    );
    this.centerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4c640,
        roughness: 0.68,
      })
    );

    this.carpetMesh = new THREE.Mesh(carpetGeo, this.carpetMat);
    this.carpetMesh.position.set(0, BOARD_SURFACE_Y + 0.0035, 0);
    this.carpetMesh.receiveShadow = this.allowShadows;
    this.group.add(this.carpetMesh, this.foliageGroup, this.pondGroup, this.trunkGroup);

    this.buildCentralBasin();
    this.rebuildActiveBed();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private clearFlowerBeds(): void {
    this.foliageGroup.clear();
    this.trunkGroup.clear();
    for (const fg of this.flowerGroups) {
      this.group.remove(fg);
    }
    this.flowerGroups.length = 0;
    for (const g of this.bedDynamicGeos) g.dispose();
    this.bedDynamicGeos.length = 0;
  }

  private distToSegment(
    px: number,
    pz: number,
    ax: number,
    az: number,
    bx: number,
    bz: number
  ): number {
    const vx = bx - ax;
    const vz = bz - az;
    const lenSq = vx * vx + vz * vz;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq)) : 0;
    return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
  }

  private isNearGridLine(x: number, z: number, margin: number): boolean {
    for (let i = 0; i < STANDARD_EDGES.length; i++) {
      const [a, b] = STANDARD_EDGES[i];
      if (
        this.distToSegment(
          x,
          z,
          NODE_WORLD_POS[a][0],
          NODE_WORLD_POS[a][1],
          NODE_WORLD_POS[b][0],
          NODE_WORLD_POS[b][1]
        ) < margin
      ) {
        return true;
      }
    }
    if (this.hasDiagonals) {
      for (let i = 0; i < DIAGONAL_EDGES.length; i++) {
        const [a, b] = DIAGONAL_EDGES[i];
        if (
          this.distToSegment(
            x,
            z,
            NODE_WORLD_POS[a][0],
            NODE_WORLD_POS[a][1],
            NODE_WORLD_POS[b][0],
            NODE_WORLD_POS[b][1]
          ) < margin
        ) {
          return true;
        }
      }
    }
    return false;
  }

  private minDistToGridLine(x: number, z: number): number {
    let best = Infinity;
    for (let i = 0; i < STANDARD_EDGES.length; i++) {
      const [a, b] = STANDARD_EDGES[i];
      const d = this.distToSegment(
        x,
        z,
        NODE_WORLD_POS[a][0],
        NODE_WORLD_POS[a][1],
        NODE_WORLD_POS[b][0],
        NODE_WORLD_POS[b][1]
      );
      if (d < best) best = d;
    }
    if (this.hasDiagonals) {
      for (let i = 0; i < DIAGONAL_EDGES.length; i++) {
        const [a, b] = DIAGONAL_EDGES[i];
        const d = this.distToSegment(
          x,
          z,
          NODE_WORLD_POS[a][0],
          NODE_WORLD_POS[a][1],
          NODE_WORLD_POS[b][0],
          NODE_WORLD_POS[b][1]
        );
        if (d < best) best = d;
      }
    }
    return best;
  }

  private minDistToNode(x: number, z: number): number {
    let best = Infinity;
    for (let n = 0; n < NODE_COUNT; n++) {
      const d = Math.hypot(x - NODE_WORLD_POS[n][0], z - NODE_WORLD_POS[n][1]);
      if (d < best) best = d;
    }
    return best;
  }

  private isNearNode(x: number, z: number, minR: number): boolean {
    return this.minDistToNode(x, z) < minR;
  }

  private buildFlowerBeds(): void {
    this.clearFlowerBeds();
    const geos = this.sharedFlowerGeos;
    const rand = makeSeededRand(51923 + (this.hasDiagonals ? 7919 : 0));

    const greenPalette = [0x265b24, 0x33702b, 0x3e8133, 0x204d1f, 0x4b903b];

    const cushionPts: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number; color: number }> = [];
    type PlantEntry = { x: number; z: number; y: number; s: number; rx: number; ry: number; rz: number; color: number };
    const buckets: PlantEntry[][] = Array.from({ length: SPECIES_COUNT }, () => []);

    const step = this.isMobile ? 0.24 : 0.175;
    const bound = BOARD_HALF_SIZE - 0.08;

    for (let gx = -bound; gx <= bound; gx += step) {
      for (let gz = -bound; gz <= bound; gz += step) {
        const x = gx + (rand() - 0.5) * step * 0.55;
        const z = gz + (rand() - 0.5) * step * 0.55;
        if (Math.abs(x) > bound || Math.abs(z) > bound) continue;
        // Keep brown wood inlaid grid strips & wooden piece circles razor-sharp and unobstructed!
        if (this.isNearGridLine(x, z, 0.14)) continue;
        if (this.isNearNode(x, z, 0.365)) continue;
        // Leave the central square clear for the tranquil water basin during pond episodes
        if (this.gardenMode === 'pond' && Math.max(Math.abs(x), Math.abs(z)) < 0.88) continue;

        const spec = classifyGardenBed(x, z, this.hasDiagonals);

        // 1) Dense emerald foliage cushion filling every pocket (zero bare wood/earth!)
        const ch = 0.032 + rand() * 0.028;
        cushionPts.push({
          x,
          z,
          sx: 0.15 + rand() * 0.055,
          sy: ch,
          sz: 0.15 + rand() * 0.055,
          ry: rand() * Math.PI,
          color: greenPalette[Math.floor(rand() * greenPalette.length)],
        });

        // 2) Assign the geometric zone's predominant plant species (~88-94%) or delicate accent!
        const useAccent = rand() < spec.accentChance;
        const speciesIdx = useAccent ? spec.accentSpecies : spec.primarySpecies;
        const pal = useAccent ? spec.accentPalette : spec.primaryPalette;
        const color = pal[Math.floor(rand() * pal.length)];

        const isGrass = speciesIdx === SPECIES_GRASS;
        const baseScale = isGrass
          ? (this.isMobile ? 0.96 : 0.9) + rand() * 0.52
          : (this.isMobile ? 0.92 : 0.86) + rand() * 0.44;

        buckets[speciesIdx].push({
          x: x + (rand() - 0.5) * 0.045,
          z: z + (rand() - 0.5) * 0.045,
          y: isGrass ? BOARD_SURFACE_Y + 0.01 : BOARD_SURFACE_Y + ch * 0.92 + rand() * 0.02,
          s: baseScale,
          rx: isGrass ? (rand() - 0.5) * 0.1 : (rand() - 0.5) * 0.2,
          ry: rand() * Math.PI * 2,
          rz: isGrass ? (rand() - 0.5) * 0.1 : (rand() - 0.5) * 0.2,
          color,
        });
      }
    }

    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const mat4 = new THREE.Matrix4();
    const tint = new THREE.Color();

    // Build instanced emerald foliage cushions
    if (cushionPts.length > 0) {
      const cInst = new THREE.InstancedMesh(geos.leafCushion, this.cushionMat, cushionPts.length);
      cInst.receiveShadow = this.allowShadows;
      cushionPts.forEach((cp, i) => {
        pos.set(cp.x, BOARD_SURFACE_Y + cp.sy * 0.32, cp.z);
        euler.set(0, cp.ry, 0);
        quat.setFromEuler(euler);
        scale.set(cp.sx, cp.sy, cp.sz);
        mat4.compose(pos, quat, scale);
        cInst.setMatrixAt(i, mat4);
        tint.setHex(cp.color);
        cInst.setColorAt(i, tint);
      });
      cInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
      cInst.computeBoundingSphere();
      this.foliageGroup.add(cInst);
    }

    // Build 7 separate InstancedMeshes — 6 flower species + 3D ornamental grass tufts!
    const geoList = [
      geos.rose,
      geos.tulip,
      geos.lily,
      geos.daisy,
      geos.pompom,
      geos.spire,
      this.grassTuftGeo,
    ];
    const needsCenterDot = [false, false, true, true, false, false, false];

    buckets.forEach((entries, speciesIdx) => {
      if (entries.length === 0) return;
      const g = new THREE.Group();
      const mat = speciesIdx === SPECIES_GRASS ? this.grassMat : this.petalMat;
      const inst = new THREE.InstancedMesh(geoList[speciesIdx], mat, entries.length);
      const centerInst = needsCenterDot[speciesIdx]
        ? new THREE.InstancedMesh(geos.centerDot, this.centerMat, entries.length)
        : null;

      entries.forEach((e, i) => {
        pos.set(e.x, e.y, e.z);
        euler.set(e.rx, e.ry, e.rz);
        quat.setFromEuler(euler);
        scale.setScalar(e.s);
        mat4.compose(pos, quat, scale);
        inst.setMatrixAt(i, mat4);
        tint.setHex(e.color);
        inst.setColorAt(i, tint);

        if (centerInst) {
          pos.set(e.x, e.y + (speciesIdx === SPECIES_LILY ? 0.036 : 0.025) * e.s, e.z);
          scale.setScalar(e.s);
          mat4.compose(pos, quat, scale);
          centerInst.setMatrixAt(i, mat4);
        }
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      g.add(inst);

      if (centerInst) {
        centerInst.instanceMatrix.needsUpdate = true;
        centerInst.computeBoundingSphere();
        g.add(centerInst);
      }

      this.flowerGroups.push(g);
      this.group.add(g);
    });
  }

  private rebuildActiveBed(): void {
    if (this.gardenMode === 'trunks') {
      this.buildTrunkBoard();
    } else if (this.gardenMode === 'veggies') {
      this.buildVegetableBeds();
    } else {
      this.buildFlowerBeds();
    }
  }

  /**
   * Builds a sculpted woodland board where every game line (all 3 concentric squares,
   * mid-connectors, optional diagonals & outer rim) is formed from deeply furrowed,
   * gnarled ancient oak tree trunks, and all 24 intersections are flat-cut annual-ring
   * tree stumps where pieces rest naturally.
   */
  private buildTrunkBoard(): void {
    this.clearFlowerBeds();
    const rand = makeSeededRand(88421 + (this.hasDiagonals ? 313 : 0));

    // Soft ground-level woodland moss floor melting directly into the clearing grass (no frame!)
    const mossSize = BOARD_HALF_SIZE * 2 + 0.5;
    const mossPlaneGeo = new THREE.PlaneGeometry(mossSize, mossSize);
    mossPlaneGeo.rotateX(-Math.PI / 2);
    this.bedDynamicGeos.push(mossPlaneGeo);
    const mossFloor = new THREE.Mesh(mossPlaneGeo, this.mossFloorMat);
    mossFloor.position.set(0, GROUND_Y + 0.012, 0);
    mossFloor.receiveShadow = this.allowShadows;
    this.trunkGroup.add(mossFloor);

    const edges = this.hasDiagonals
      ? [...STANDARD_EDGES, ...DIAGONAL_EDGES]
      : [...STANDARD_EDGES];

    // 1. Gnarled heavily-barked trunk segments resting directly on ground level along every line!
    for (let i = 0; i < edges.length; i++) {
      const [a, b] = edges[i];
      const [ax, az] = NODE_WORLD_POS[a];
      const [bx, bz] = NODE_WORLD_POS[b];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const isOuter =
        (Math.abs(ax) > 3.2 && Math.abs(bx) > 3.2) ||
        (Math.abs(az) > 3.2 && Math.abs(bz) > 3.2);
      const isDiag = Math.abs(dx) > 0.1 && Math.abs(dz) > 0.1;
      const radius = isOuter ? 0.105 : isDiag ? 0.082 : 0.094;

      const geo = createGnarledTrunkSegmentGeometry(
        len + 0.08,
        radius,
        2000 + i * 97,
        this.isMobile
      );
      this.bedDynamicGeos.push(geo);
      const trunk = new THREE.Mesh(geo, this.trunkBarkMat);
      trunk.position.set((ax + bx) * 0.5, GROUND_Y + radius * 0.36, (az + bz) * 0.5);
      trunk.rotation.y = -Math.atan2(dz, dx);
      trunk.castShadow = this.allowShadows;
      trunk.receiveShadow = this.allowShadows;
      this.trunkGroup.add(trunk);
    }

    // 2. 24 vertical flat-cut tree-stump play fields rooted at ground level,
    //    sized to the exact diameter of the game pieces (PIECE_RADIUS = 0.388)
    const stumpHeight = TRUNK_STUMP_HEIGHT;
    const stumpGeo = new THREE.CylinderGeometry(
      PIECE_RADIUS,
      PIECE_RADIUS + 0.008,
      stumpHeight,
      this.isMobile ? 20 : 32
    );
    this.bedDynamicGeos.push(stumpGeo);
    const stumpMats = [this.trunkBarkMat, this.trunkRingMat, this.trunkBarkMat];
    for (let n = 0; n < NODE_COUNT; n++) {
      const [wx, wz] = NODE_WORLD_POS[n];
      const stump = new THREE.Mesh(stumpGeo, stumpMats);
      stump.position.set(wx, GROUND_Y + stumpHeight * 0.5, wz);
      stump.rotation.y = rand() * Math.PI * 2;
      stump.castShadow = this.allowShadows;
      stump.receiveShadow = this.allowShadows;
      this.trunkGroup.add(stump);
    }

    // 4. Instanced emerald velvet moss tufts & tiny bracket shelf fungi tucked along log edges
    const mossTuftGeo = new THREE.SphereGeometry(0.085, 7, 5);
    mossTuftGeo.scale(1.35, 0.48, 1.05);
    this.bedDynamicGeos.push(mossTuftGeo);

    const fungusGeo = new THREE.CylinderGeometry(0.055, 0.025, 0.018, 8, 1, false, 0, Math.PI);
    this.bedDynamicGeos.push(fungusGeo);

    const mossPts: Array<{ x: number; z: number; s: number; rot: number }> = [];
    const fungiPts: Array<{ x: number; z: number; s: number; rot: number }> = [];
    for (let i = 0; i < edges.length; i++) {
      const [a, b] = edges[i];
      const [ax, az] = NODE_WORLD_POS[a];
      const [bx, bz] = NODE_WORLD_POS[b];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const nx = -dz / Math.max(0.001, len);
      const nz = dx / Math.max(0.001, len);
      const count = len > 2.5 ? 4 : 2;
      for (let k = 0; k < count; k++) {
        const u = 0.24 + (k / Math.max(1, count - 1)) * 0.52 + (rand() - 0.5) * 0.06;
        const side = rand() < 0.5 ? -1 : 1;
        const px = ax + dx * u + nx * side * (0.12 + rand() * 0.06);
        const pz = az + dz * u + nz * side * (0.12 + rand() * 0.06);
        if (!this.isNearNode(px, pz, 0.44)) {
          mossPts.push({ x: px, z: pz, s: 0.72 + rand() * 0.62, rot: rand() * Math.PI * 2 });
        }
      }
      if (rand() < 0.42) {
        const u = 0.34 + rand() * 0.32;
        const side = rand() < 0.5 ? -1 : 1;
        const px = ax + dx * u + nx * side * 0.11;
        const pz = az + dz * u + nz * side * 0.11;
        if (!this.isNearNode(px, pz, 0.46)) {
          fungiPts.push({
            x: px,
            z: pz,
            s: 0.8 + rand() * 0.45,
            rot: Math.atan2(nx * side, nz * side),
          });
        }
      }
    }

    const dummy = new THREE.Object3D();
    if (mossPts.length > 0) {
      const mossInst = new THREE.InstancedMesh(mossTuftGeo, this.mossTuftMat, mossPts.length);
      const c = new THREE.Color();
      mossPts.forEach((p, idx) => {
        dummy.position.set(p.x, GROUND_Y + 0.022, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.set(p.s, p.s * (0.7 + (idx % 3) * 0.18), p.s * 0.9);
        dummy.updateMatrix();
        mossInst.setMatrixAt(idx, dummy.matrix);
        c.setHex(idx % 3 === 0 ? 0x3b6724 : idx % 3 === 1 ? 0x4b7d2c : 0x2f531d);
        mossInst.setColorAt(idx, c);
      });
      mossInst.instanceMatrix.needsUpdate = true;
      if (mossInst.instanceColor) mossInst.instanceColor.needsUpdate = true;
      mossInst.computeBoundingSphere();
      this.trunkGroup.add(mossInst);
    }

    if (fungiPts.length > 0) {
      const fungiInst = new THREE.InstancedMesh(fungusGeo, this.fungusMat, fungiPts.length);
      fungiPts.forEach((p, idx) => {
        dummy.position.set(p.x, GROUND_Y + 0.072 + (idx % 2) * 0.014, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        fungiInst.setMatrixAt(idx, dummy.matrix);
      });
      fungiInst.instanceMatrix.needsUpdate = true;
      fungiInst.computeBoundingSphere();
      this.trunkGroup.add(fungiInst);
    }

    // 5. Sparse, organically grouped 3D woodland grass clumps between the trunks
    //    (leaves generous mossy ground visible around the carved bark logs & stump rings)
    interface TrunkGrassPt {
      x: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      rx: number;
      ry: number;
      rz: number;
      color: number;
      aoDarken: number;
    }
    const trunkGrassPalette = [
      0x2f6b23,
      0x3d7d29,
      0x4e9133,
      0x275b1f,
      0x5da03a,
      0x386e30,
      0x6cad44,
      0x457d2c,
    ];
    const grassPts: TrunkGrassPt[] = [];

    // (a) Natural grouped grass islands scattered selectively inside open pockets between trunks
    const patchCenters: Array<[number, number]> = [];
    const targetPatches = this.isMobile ? 11 : 17;
    const grassBound = BOARD_HALF_SIZE + 0.2;
    for (let attempt = 0; attempt < 260 && patchCenters.length < targetPatches; attempt++) {
      const cx = (rand() * 2 - 1) * grassBound;
      const cz = (rand() * 2 - 1) * grassBound;
      if (this.minDistToNode(cx, cz) < 0.56) continue;
      if (this.minDistToGridLine(cx, cz) < 0.24) continue;
      if (patchCenters.some(([px, pz]) => Math.hypot(px - cx, pz - cz) < 1.15)) continue;
      patchCenters.push([cx, cz]);
    }
    for (const [cx, cz] of patchCenters) {
      const tuftsInGroup = this.isMobile
        ? 3 + Math.floor(rand() * 3)
        : 4 + Math.floor(rand() * 4);
      for (let t = 0; t < tuftsInGroup; t++) {
        const isCore = t === 0;
        const ang = rand() * Math.PI * 2;
        const rad = isCore ? rand() * 0.08 : 0.12 + rand() * 0.3;
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        if (Math.abs(x) > grassBound + 0.12 || Math.abs(z) > grassBound + 0.12) continue;
        const dNode = this.minDistToNode(x, z);
        if (dNode < 0.46) continue;
        const dLine = this.minDistToGridLine(x, z);
        if (dLine < 0.16) continue;

        const lineClear = Math.min(1, Math.max(0, (dLine - 0.16) / 0.38));
        const nodeClear = Math.min(1, Math.max(0, (dNode - 0.46) / 0.32));
        const openFactor = Math.min(lineClear, nodeClear);
        const coreBoost = isCore ? 1.18 : 0.72 + rand() * 0.34;
        const spread = (0.78 + rand() * 0.42) * coreBoost;
        const height = (0.42 + rand() * 0.26 + openFactor * 0.22) * coreBoost;

        grassPts.push({
          x,
          z,
          sx: spread,
          sy: height,
          sz: spread,
          rx: (rand() - 0.5) * 0.18 + Math.sin(ang) * 0.06,
          ry: rand() * Math.PI * 2,
          rz: (rand() - 0.5) * 0.18 - Math.cos(ang) * 0.06,
          color: trunkGrassPalette[Math.floor(rand() * trunkGrassPalette.length)],
          aoDarken: (isCore ? 0.8 : 0.9) * (0.78 + openFactor * 0.22),
        });
      }
    }

    // (b) Occasional small grouped tufts tucked against select horizontal trunk edges (~38% of logs)
    for (let i = 0; i < edges.length; i++) {
      if (rand() > 0.38) continue;
      const [a, b] = edges[i];
      const [ax, az] = NODE_WORLD_POS[a];
      const [bx, bz] = NODE_WORLD_POS[b];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const nx = -dz / Math.max(0.001, len);
      const nz = dx / Math.max(0.001, len);
      const side = rand() < 0.5 ? -1 : 1;
      const baseU = 0.28 + rand() * 0.44;
      const count = this.isMobile ? 2 : 2 + Math.floor(rand() * 2);
      for (let k = 0; k < count; k++) {
        const u = baseU + (rand() - 0.5) * 0.14;
        const offset = 0.15 + rand() * 0.08;
        const px = ax + dx * u + nx * side * offset;
        const pz = az + dz * u + nz * side * offset;
        if (this.minDistToNode(px, pz) < 0.46) continue;
        const spread = 0.72 + rand() * 0.36;
        grassPts.push({
          x: px,
          z: pz,
          sx: spread,
          sy: 0.38 + rand() * 0.26,
          sz: spread,
          rx: nz * side * (0.08 + rand() * 0.1),
          ry: rand() * Math.PI * 2,
          rz: -nx * side * (0.08 + rand() * 0.1),
          color: trunkGrassPalette[Math.floor(rand() * trunkGrassPalette.length)],
          aoDarken: 0.72 + rand() * 0.16,
        });
      }
    }

    // (c) Selective one-sided grass clusters beside ~42% of vertical stumps (no full collars)
    for (let n = 0; n < NODE_COUNT; n++) {
      if (rand() > 0.42) continue;
      const [wx, wz] = NODE_WORLD_POS[n];
      const clusterAngle = rand() * Math.PI * 2;
      const count = this.isMobile ? 2 : 2 + Math.floor(rand() * 2);
      for (let k = 0; k < count; k++) {
        const ang = clusterAngle + (rand() - 0.5) * 0.75;
        const r = PIECE_RADIUS + 0.042 + rand() * 0.065;
        const px = wx + Math.cos(ang) * r;
        const pz = wz + Math.sin(ang) * r;
        if (this.minDistToGridLine(px, pz) < 0.15) continue;
        const spread = 0.72 + rand() * 0.34;
        grassPts.push({
          x: px,
          z: pz,
          sx: spread,
          sy: 0.36 + rand() * 0.26,
          sz: spread,
          rx: Math.sin(ang) * 0.14,
          ry: rand() * Math.PI * 2,
          rz: -Math.cos(ang) * 0.14,
          color: trunkGrassPalette[Math.floor(rand() * trunkGrassPalette.length)],
          aoDarken: 0.74 + rand() * 0.14,
        });
      }
    }

    if (grassPts.length > 0) {
      const grassInst = new THREE.InstancedMesh(
        this.grassTuftGeo,
        this.grassMat,
        grassPts.length
      );
      grassInst.receiveShadow = this.allowShadows;
      grassInst.castShadow = false;
      const gc = new THREE.Color();
      for (let i = 0; i < grassPts.length; i++) {
        const p = grassPts[i];
        dummy.position.set(p.x, GROUND_Y + 0.004, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.set(p.sx, p.sy, p.sz);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
        gc.setHex(p.color).multiplyScalar(p.aoDarken);
        grassInst.setColorAt(i, gc);
      }
      grassInst.instanceMatrix.needsUpdate = true;
      if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
      grassInst.computeBoundingSphere();
      this.trunkGroup.add(grassInst);
    }
  }

  /**
   * Builds a neat, richly packed storybook vegetable patch (potager) filling every
   * geometric bright-wood pocket with one predominant classic garden vegetable per zone
   * (zero stone, zero lifting, brown inlaid grid lines razor-sharp above the bed!).
   */
  private buildVegetableBeds(): void {
    this.clearFlowerBeds();
    const geos = this.sharedFlowerGeos;
    const vg = this.vegGeos;
    const rand = makeSeededRand(91427 + (this.hasDiagonals ? 5171 : 0));

    const greenPalette = [0x265b24, 0x33702b, 0x3e8133, 0x204d1f, 0x4b903b];
    const cushionPts: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number; color: number }> = [];
    type VegEntry = {
      x: number;
      z: number;
      y: number;
      sx: number;
      sy: number;
      sz: number;
      rx: number;
      ry: number;
      rz: number;
      variant: number;
      color: number;
      topColor: number;
    };
    const buckets: VegEntry[][] = Array.from({ length: VEG_COUNT }, () => []);

    // Formal potager rows with lively natural spacing & organic shape variation
    const step = this.isMobile ? 0.28 : 0.23;
    const bound = BOARD_HALF_SIZE - 0.1;

    for (let gx = -bound; gx <= bound; gx += step) {
      for (let gz = -bound; gz <= bound; gz += step) {
        const x = gx + (rand() - 0.5) * step * 0.26;
        const z = gz + (rand() - 0.5) * step * 0.26;
        if (Math.abs(x) > bound || Math.abs(z) > bound) continue;
        if (this.isNearGridLine(x, z, 0.15)) continue;
        if (this.isNearNode(x, z, 0.37)) continue;

        const spec = classifyVegetableBed(x, z, this.hasDiagonals);

        // Dense lush emerald leafy cushion carpet underneath every row
        const ch = 0.03 + rand() * 0.028;
        cushionPts.push({
          x,
          z,
          sx: 0.155 + rand() * 0.055,
          sy: ch,
          sz: 0.155 + rand() * 0.055,
          ry: rand() * Math.PI,
          color: greenPalette[Math.floor(rand() * greenPalette.length)],
        });

        // Natural size distribution: small sprouts (~14%), medium (~70%), prize giants (~16%)
        const sizeRoll = rand();
        const baseScale =
          (this.isMobile ? 1.02 : 0.96) *
          (sizeRoll < 0.14
            ? 0.68 + rand() * 0.18
            : sizeRoll > 0.84
              ? 1.2 + rand() * 0.26
              : 0.88 + rand() * 0.3);

        // Independent width/height/depth squash-stretch so every plant feels unique
        const sx = baseScale * (0.84 + rand() * 0.32);
        const sy = baseScale * (0.8 + rand() * 0.38);
        const sz = baseScale * (0.84 + rand() * 0.32);

        const isHeavy = spec.species === VEG_CABBAGE || spec.species === VEG_PUMPKIN;
        const tilt = isHeavy ? 0.14 : 0.24;

        const color = spec.palette[Math.floor(rand() * spec.palette.length)];
        const topColor = PALETTE_VEG_TOPS[Math.floor(rand() * PALETTE_VEG_TOPS.length)];
        buckets[spec.species].push({
          x,
          z,
          y: BOARD_SURFACE_Y + ch * 0.74,
          sx,
          sy,
          sz,
          rx: (rand() - 0.5) * tilt,
          ry: rand() * Math.PI * 2,
          rz: (rand() - 0.5) * tilt,
          variant: Math.floor(rand() * 3),
          color,
          topColor,
        });
      }
    }

    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const mat4 = new THREE.Matrix4();
    const tint = new THREE.Color();

    if (cushionPts.length > 0) {
      const cInst = new THREE.InstancedMesh(geos.leafCushion, this.cushionMat, cushionPts.length);
      cInst.receiveShadow = this.allowShadows;
      cushionPts.forEach((cp, i) => {
        pos.set(cp.x, BOARD_SURFACE_Y + cp.sy * 0.32, cp.z);
        euler.set(0, cp.ry, 0);
        quat.setFromEuler(euler);
        scale.set(cp.sx, cp.sy, cp.sz);
        mat4.compose(pos, quat, scale);
        cInst.setMatrixAt(i, mat4);
        tint.setHex(cp.color);
        cInst.setColorAt(i, tint);
      });
      cInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
      cInst.computeBoundingSphere();
      this.foliageGroup.add(cInst);
    }

    const vegGeoVariants = [
      vg.cabbage,
      vg.carrotBody,
      vg.tomatoCluster,
      vg.pumpkinBody,
      vg.eggplant,
      vg.radishBody,
      vg.leekTuft,
    ];
    const glossy = [false, false, true, false, true, true, false];

    buckets.forEach((entries, speciesIdx) => {
      if (entries.length === 0) return;
      const g = new THREE.Group();
      const mat = glossy[speciesIdx] ? this.vegGlossMat : this.vegMat;
      const variants = vegGeoVariants[speciesIdx];

      // Split species entries across the 3 distinct sculpted geometry variants (instanced per variant!)
      const byVariant: VegEntry[][] = [[], [], []];
      for (let i = 0; i < entries.length; i++) {
        byVariant[entries[i].variant % 3].push(entries[i]);
      }

      for (let v = 0; v < 3; v++) {
        const list = byVariant[v];
        if (list.length === 0) continue;

        const inst = new THREE.InstancedMesh(variants[v], mat, list.length);
        let extraInst: THREE.InstancedMesh | null = null;
        if (speciesIdx === VEG_CARROT) {
          extraInst = new THREE.InstancedMesh(vg.carrotTop[v], this.grassMat, list.length);
        } else if (speciesIdx === VEG_RADISH) {
          extraInst = new THREE.InstancedMesh(vg.radishTop[v], this.grassMat, list.length);
        } else if (speciesIdx === VEG_PUMPKIN) {
          extraInst = new THREE.InstancedMesh(vg.pumpkinStem[v], this.vegStemMat, list.length);
        }

        list.forEach((e, i) => {
          pos.set(e.x, e.y, e.z);
          euler.set(e.rx, e.ry, e.rz);
          quat.setFromEuler(euler);
          scale.set(e.sx, e.sy, e.sz);
          mat4.compose(pos, quat, scale);
          inst.setMatrixAt(i, mat4);
          tint.setHex(e.color);
          inst.setColorAt(i, tint);

          if (extraInst) {
            if (speciesIdx === VEG_RADISH || speciesIdx === VEG_CARROT) {
              extraInst.setMatrixAt(i, mat4);
              tint.setHex(e.topColor);
              extraInst.setColorAt(i, tint);
            } else {
              extraInst.setMatrixAt(i, mat4);
            }
          }
        });

        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        g.add(inst);

        if (extraInst) {
          extraInst.instanceMatrix.needsUpdate = true;
          if (extraInst.instanceColor) extraInst.instanceColor.needsUpdate = true;
          extraInst.computeBoundingSphere();
          g.add(extraInst);
        }
      }

      this.flowerGroups.push(g);
      this.group.add(g);
    });
  }

  /**
   * Builds the miniature central garden basin seated flush inside the inner square (±1.15)
   * with a low mossy coping rim, turquoise reflective water, drifting lily pads & seaflowers,
   * an articulated green frog that jumps in, splash droplets, and expanding ripple rings.
   */
  private buildCentralBasin(): void {
    const wy = GardenLabyrinthBoard.WATER_Y;

    // 1. Low sculpted mossy-verdigris coping rim (sits gently flat on the board, zero stone walls!)
    const rimShape = makeRoundedSquareShape(0.84, 0.24);
    const rimHole = new THREE.Path(makeRoundedSquareShape(0.73, 0.19).getPoints(28).reverse());
    rimShape.holes.push(rimHole);
    const rimGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(rimShape, {
        depth: 0.015,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.006,
        bevelSegments: 2,
      })
    );
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f6e49,
        roughness: 0.82,
        metalness: 0.05,
      })
    );
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.position.set(0, BOARD_SURFACE_Y + 0.02, 0);
    rimMesh.receiveShadow = this.allowShadows;
    this.pondGroup.add(rimMesh);

    // Subtle delicate pale-jade inner waterline bevel ring
    const lipShape = makeRoundedSquareShape(0.755, 0.2);
    const lipHole = new THREE.Path(makeRoundedSquareShape(0.715, 0.18).getPoints(28).reverse());
    lipShape.holes.push(lipHole);
    const lipGeo = this.trackGeo(new THREE.ShapeGeometry(lipShape, 12));
    lipGeo.rotateX(-Math.PI / 2);
    const lipMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6ea894,
        roughness: 0.55,
        metalness: 0.12,
      })
    );
    const lipMesh = new THREE.Mesh(lipGeo, lipMat);
    lipMesh.position.set(0, BOARD_SURFACE_Y + 0.0155, 0);
    this.pondGroup.add(lipMesh);

    // 2. Reflective turquoise water surface
    const waterShape = makeRoundedSquareShape(0.74, 0.195);
    const waterGeo = this.trackGeo(new THREE.ShapeGeometry(waterShape, 16));
    waterGeo.rotateX(-Math.PI / 2);
    // Normalize UVs cleanly to 0..1 across the rounded square for radial depth texture
    const wPos = waterGeo.attributes.position as THREE.BufferAttribute;
    const wUv = new Float32Array(wPos.count * 2);
    for (let i = 0; i < wPos.count; i++) {
      wUv[i * 2] = wPos.getX(i) / 1.48 + 0.5;
      wUv[i * 2 + 1] = wPos.getZ(i) / 1.48 + 0.5;
    }
    waterGeo.setAttribute('uv', new THREE.BufferAttribute(wUv, 2));

    const waterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.pondWaterTex,
        roughness: 0.14,
        metalness: 0.22,
      })
    );
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.set(0, wy, 0);
    waterMesh.receiveShadow = this.allowShadows;
    this.pondGroup.add(waterMesh);

    // 3. Drifting notched lily pads & sculpted floating seaflowers (water lilies)
    const padColors = [0x2e8034, 0x3b963d, 0x266c30, 0x4ca144];
    const lotusPetalGeo = this.sharedFlowerGeos.rose;
    const lilyMatWhite = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff5f0, roughness: 0.62, side: THREE.DoubleSide })
    );
    const lilyMatPink = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf493b7, roughness: 0.62, side: THREE.DoubleSide })
    );
    const lilyMatRose = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe85a8f, roughness: 0.62, side: THREE.DoubleSide })
    );
    const lilyMatCream = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffeba8, roughness: 0.62, side: THREE.DoubleSide })
    );
    const stamenMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffcb3d, roughness: 0.5 })
    );
    const stamenGeo = this.trackGeo(new THREE.SphereGeometry(0.022, 6, 5));
    stamenGeo.scale(1, 0.7, 1);

    const padSpecs: Array<{
      x: number;
      z: number;
      r: number;
      rot: number;
      drift: number;
      speed: number;
      phase: number;
      flowerMat?: THREE.MeshStandardMaterial;
      flowerScale?: number;
      hero?: boolean;
    }> = [
      // Hero lily pad for the frog!
      { x: this.frogHeroX, z: this.frogHeroZ, r: 0.195, rot: 0.65, drift: 0.012, speed: 0.85, phase: 0.0, hero: true },
      // Drifting pads crowned with glowing floating seaflowers
      { x: -0.34, z: -0.34, r: 0.175, rot: 2.1, drift: 0.026, speed: 0.72, phase: 1.2, flowerMat: lilyMatPink, flowerScale: 1.15 },
      { x: 0.36, z: 0.31, r: 0.165, rot: 4.0, drift: 0.024, speed: 0.64, phase: 2.6, flowerMat: lilyMatWhite, flowerScale: 1.22 },
      { x: 0.42, z: -0.28, r: 0.145, rot: 1.3, drift: 0.022, speed: 0.8, phase: 3.9, flowerMat: lilyMatRose, flowerScale: 0.98 },
      { x: -0.02, z: 0.45, r: 0.135, rot: 3.1, drift: 0.028, speed: 0.68, phase: 5.1, flowerMat: lilyMatCream, flowerScale: 0.95 },
      { x: 0.06, z: -0.46, r: 0.125, rot: 5.0, drift: 0.022, speed: 0.78, phase: 0.7 },
    ];

    padSpecs.forEach((ps, idx) => {
      const pg = new THREE.Group();
      const padGeo = this.trackGeo(new THREE.CircleGeometry(ps.r, 18, 0.3, Math.PI * 2 - 0.6));
      padGeo.rotateX(-Math.PI / 2);
      const padMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: padColors[idx % padColors.length],
          roughness: 0.68,
          side: THREE.DoubleSide,
        })
      );
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.receiveShadow = this.allowShadows;
      pg.add(padMesh);

      if (ps.flowerMat) {
        const fg = new THREE.Group();
        const blossom = new THREE.Mesh(lotusPetalGeo, ps.flowerMat);
        const fs = ps.flowerScale ?? 1.0;
        blossom.scale.set(fs * 1.15, fs * 0.95, fs * 1.15);
        blossom.position.set(0.02, 0.004, -0.015);
        fg.add(blossom);

        const core = new THREE.Mesh(stamenGeo, stamenMat);
        core.position.set(0.02, 0.042 * fs, -0.015);
        fg.add(core);
        pg.add(fg);
      }

      pg.position.set(ps.x, wy + 0.0045, ps.z);
      pg.rotation.y = ps.rot;
      this.pondGroup.add(pg);

      this.pondPads.push({
        group: pg,
        baseX: ps.x,
        baseZ: ps.z,
        driftAmp: ps.drift,
        driftSpeed: ps.speed,
        phase: ps.phase,
        baseRotY: ps.rot,
        isHero: Boolean(ps.hero),
      });
    });

    // 4. Delicate 3D grass & tiny white daisy corner tufts softening the basin inside ±1.05
    const cornerGrassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b8432, roughness: 0.78, side: THREE.DoubleSide })
    );
    const cornerWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.7, side: THREE.DoubleSide })
    );
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const gt = new THREE.Mesh(this.grassTuftGeo, cornerGrassMat);
        gt.position.set(sx * 0.77, BOARD_SURFACE_Y + 0.008, sz * 0.77);
        gt.scale.setScalar(0.86);
        gt.rotation.y = (sx + sz) * 0.9;
        this.pondGroup.add(gt);

        const dm = new THREE.Mesh(this.sharedFlowerGeos.daisy, cornerWhiteMat);
        dm.position.set(sx * 0.85, BOARD_SURFACE_Y + 0.032, sz * 0.69);
        dm.scale.setScalar(0.85);
        this.pondGroup.add(dm);
      }
    }

    // 5. Articulated 3D Storybook Green Frog
    this.buildFrog();

    // 6. Pool of 4 expanding luminous concentric water ripple rings
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.82, 1.0, 28));
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const rMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xdffcff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const rMesh = new THREE.Mesh(ringGeo, rMat);
      rMesh.visible = false;
      rMesh.position.y = wy + 0.007;
      this.pondGroup.add(rMesh);
      this.ripples.push({
        mesh: rMesh,
        mat: rMat,
        active: false,
        age: 0,
        life: 1.5,
        maxScale: 0.56,
        x: this.frogSplashX,
        z: this.frogSplashZ,
      });
    }

    // 7. Pool of 8 sparkling splash droplets
    const dropGeo = this.trackGeo(new THREE.SphereGeometry(0.015, 6, 5));
    const dropMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe8fdff,
        emissive: 0x76d6e2,
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.1,
      })
    );
    for (let i = 0; i < 8; i++) {
      const dm = new THREE.Mesh(dropGeo, dropMat);
      dm.visible = false;
      this.pondGroup.add(dm);
      this.drops.push({
        mesh: dm,
        active: false,
        age: 0,
        life: 0.45,
        vx: 0,
        vy: 0,
        vz: 0,
        sx: this.frogSplashX,
        sz: this.frogSplashZ,
      });
    }
  }

  private buildFrog(): void {
    this.frogGroup = new THREE.Group();
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3ea838, roughness: 0.32, metalness: 0.06 })
    );
    const bellyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe8f2b8, roughness: 0.42 })
    );
    const eyeGoldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf6c938, roughness: 0.25 })
    );
    const pupilMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111511, roughness: 0.12 })
    );

    // Plump ovoid body
    const bodyGeo = this.trackGeo(new THREE.SphereGeometry(0.056, 12, 9));
    bodyGeo.scale(0.95, 0.72, 1.18);
    const body = new THREE.Mesh(bodyGeo, skinMat);
    body.position.set(0, 0.036, 0);
    body.castShadow = this.allowShadows;
    this.frogGroup.add(body);

    // Soft pale throat/belly sac (pulses slightly during ribbit!)
    const throatGeo = this.trackGeo(new THREE.SphereGeometry(0.034, 9, 7));
    throatGeo.scale(0.92, 0.65, 0.95);
    this.frogThroatMesh = new THREE.Mesh(throatGeo, bellyMat);
    this.frogThroatMesh.position.set(0, 0.025, 0.044);
    this.frogGroup.add(this.frogThroatMesh);

    // Head snout
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.042, 10, 8));
    headGeo.scale(1.08, 0.68, 1.0);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0, 0.052, 0.052);
    this.frogGroup.add(head);

    // Two expressive protruding golden eyes
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.017, 8, 6));
    const pupGeo = this.trackGeo(new THREE.SphereGeometry(0.009, 6, 5));
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeGoldMat);
      eye.position.set(side * 0.028, 0.075, 0.058);
      this.frogGroup.add(eye);
      const pupil = new THREE.Mesh(pupGeo, pupilMat);
      pupil.position.set(side * 0.032, 0.079, 0.071);
      this.frogGroup.add(pupil);
    }

    // Tiny front legs
    const frontGeo = this.trackGeo(new THREE.CapsuleGeometry(0.01, 0.032, 4, 6));
    for (const side of [-1, 1]) {
      const fl = new THREE.Mesh(frontGeo, skinMat);
      fl.position.set(side * 0.044, 0.02, 0.042);
      fl.rotation.set(0.35, 0, -side * 0.35);
      this.frogGroup.add(fl);
    }

    // Articulated hind legs (pivot to kick smoothly straight back when jumping!)
    const thighGeo = this.trackGeo(new THREE.CapsuleGeometry(0.017, 0.042, 4, 7));
    const footGeo = this.trackGeo(new THREE.BoxGeometry(0.026, 0.008, 0.042));
    const makeHindLeg = (side: number): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(side * 0.046, 0.028, -0.026);
      const thigh = new THREE.Mesh(thighGeo, skinMat);
      thigh.position.set(side * 0.012, -0.004, -0.016);
      thigh.rotation.set(Math.PI * 0.42, 0, -side * 0.25);
      g.add(thigh);
      const foot = new THREE.Mesh(footGeo, skinMat);
      foot.position.set(side * 0.018, -0.018, 0.01);
      foot.rotation.y = side * 0.35;
      g.add(foot);
      return g;
    };
    this.frogBackLeftLeg = makeHindLeg(-1);
    this.frogBackRightLeg = makeHindLeg(1);
    this.frogGroup.add(this.frogBackLeftLeg, this.frogBackRightLeg);

    // Orient toward open splash pool
    this.frogGroup.position.set(this.frogHeroX, GardenLabyrinthBoard.WATER_Y + 0.005, this.frogHeroZ);
    this.frogGroup.rotation.y = Math.atan2(
      this.frogSplashX - this.frogHeroX,
      this.frogSplashZ - this.frogHeroZ
    );
    this.pondGroup.add(this.frogGroup);
  }

  private spawnRipple(x: number, z: number, maxScale = 0.56, life = 1.6): void {
    const slot = this.ripples.find((r) => !r.active) ?? this.ripples[0];
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.maxScale = maxScale;
    slot.x = x;
    slot.z = z;
    slot.mesh.position.set(x, GardenLabyrinthBoard.WATER_Y + 0.007, z);
    slot.mesh.scale.setScalar(0.05);
    slot.mat.opacity = 0.88;
    slot.mesh.visible = true;
  }

  private spawnSplashDrops(x: number, z: number): void {
    const count = this.drops.length;
    for (let i = 0; i < count; i++) {
      const d = this.drops[i];
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 0.28 + Math.random() * 0.2;
      d.active = true;
      d.age = 0;
      d.life = 0.42 + Math.random() * 0.14;
      d.sx = x;
      d.sz = z;
      d.vx = Math.cos(ang) * spd;
      d.vz = Math.sin(ang) * spd;
      d.vy = 0.95 + Math.random() * 0.45;
      d.mesh.position.set(x, GardenLabyrinthBoard.WATER_Y + 0.012, z);
      d.mesh.scale.setScalar(0.85 + Math.random() * 0.4);
      d.mesh.visible = true;
    }
  }

  private updateCentralBasin(dt: number): void {
    this.pondClock += dt;
    const wy = GardenLabyrinthBoard.WATER_Y;

    // 1. Gently drift and bob every lily pad & floating seaflower on the pond surface
    let heroPadX = this.frogHeroX;
    let heroPadZ = this.frogHeroZ;
    let heroPadY = wy + 0.0045;
    for (let i = 0; i < this.pondPads.length; i++) {
      const p = this.pondPads[i];
      const px = p.baseX + Math.sin(this.pondClock * p.driftSpeed + p.phase) * p.driftAmp;
      const pz = p.baseZ + Math.cos(this.pondClock * p.driftSpeed * 0.8 + p.phase) * p.driftAmp;
      const py = wy + 0.0045 + Math.sin(this.pondClock * 1.6 + p.phase) * 0.0014;
      p.group.position.set(px, py, pz);
      p.group.rotation.y = p.baseRotY + Math.sin(this.pondClock * 0.45 + p.phase) * 0.08;
      if (p.isHero) {
        heroPadX = px;
        heroPadZ = pz;
        heroPadY = py;
      }
    }

    // 2. Staggered ripple ring follow-ups after the frog splashes in
    if (this.rippleSpawnQueue > 0) {
      this.rippleSpawnCooldown -= dt;
      if (this.rippleSpawnCooldown <= 0) {
        this.spawnRipple(this.frogSplashX, this.frogSplashZ, 0.56 - this.rippleSpawnQueue * 0.05, 1.55);
        this.rippleSpawnQueue--;
        this.rippleSpawnCooldown = 0.24;
      }
    }

    // 3. Animate expanding concentric water ripple rings
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      r.age += dt;
      const t = r.age / r.life;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      const s = 0.045 + easeOut * r.maxScale;
      r.mesh.scale.setScalar(s);
      r.mat.opacity = (1 - t) * (1 - t) * 0.82;
    }

    // 4. Animate sparkling water splash droplets
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d.active) continue;
      d.age += dt;
      const t = d.age;
      if (t >= d.life) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const dy = wy + 0.012 + d.vy * t - 2.6 * t * t;
      d.mesh.position.set(d.sx + d.vx * t, dy, d.sz + d.vz * t);
      d.mesh.scale.setScalar(Math.max(0.2, 1 - t / d.life));
    }

    // 5. Frog mini-story loop: sit -> crouch -> leap into water -> splash rings -> underwater -> emerge back on pad!
    if (this.blend < 0.72) {
      this.frogGroup.visible = true;
      this.frogGroup.position.set(heroPadX, heroPadY + 0.004, heroPadZ);
      this.frogGroup.scale.setScalar(1);
      return;
    }

    const yawToSplash = Math.atan2(this.frogSplashX - heroPadX, this.frogSplashZ - heroPadZ);
    const yawToPad = yawToSplash + Math.PI;
    this.frogTimer -= dt;

    if (this.frogPhase === 'sit') {
      this.frogGroup.visible = true;
      this.frogGroup.position.set(heroPadX, heroPadY + 0.004, heroPadZ);
      this.frogGroup.rotation.set(0, yawToSplash, 0);
      this.frogGroup.scale.set(1, 1 + Math.sin(this.pondClock * 3.4) * 0.035, 1);
      const ribbit = Math.max(0, Math.sin(this.pondClock * 4.5));
      this.frogThroatMesh.scale.set(0.95 + ribbit * 0.16, 0.72 + ribbit * 0.25, 0.95 + ribbit * 0.14);
      this.frogBackLeftLeg.rotation.x = 0;
      this.frogBackRightLeg.rotation.x = 0;
      if (this.frogTimer <= 0) {
        this.frogPhase = 'crouch';
        this.frogTimer = 0.36;
      }
    } else if (this.frogPhase === 'crouch') {
      const p = 1 - Math.max(0, this.frogTimer) / 0.36;
      this.frogGroup.visible = true;
      this.frogGroup.position.set(heroPadX, heroPadY + 0.002 - p * 0.006, heroPadZ);
      this.frogGroup.rotation.set(-0.18 * p, yawToSplash, 0);
      this.frogGroup.scale.set(1 + p * 0.14, 1 - p * 0.24, 1 + p * 0.08);
      if (this.frogTimer <= 0) {
        this.frogPhase = 'jump';
        this.frogTimer = 0.66;
        // Departure ripple on the lily pad water!
        this.spawnRipple(heroPadX, heroPadZ, 0.32, 1.1);
      }
    } else if (this.frogPhase === 'jump') {
      const p = 1 - Math.max(0, this.frogTimer) / 0.66;
      const fx = THREE.MathUtils.lerp(heroPadX, this.frogSplashX, p);
      const fz = THREE.MathUtils.lerp(heroPadZ, this.frogSplashZ, p);
      const fy = heroPadY + 0.004 + Math.sin(p * Math.PI) * 0.42 - p * p * 0.06;
      this.frogGroup.visible = true;
      this.frogGroup.position.set(fx, fy, fz);
      this.frogGroup.rotation.set(THREE.MathUtils.lerp(-0.55, 0.95, p), yawToSplash, 0);
      this.frogGroup.scale.set(0.92, 1.12, 1.18);
      // Kick hind legs dramatically backward mid-leap!
      const kick = Math.sin(p * Math.PI) * 1.15;
      this.frogBackLeftLeg.rotation.x = -kick;
      this.frogBackRightLeg.rotation.x = -kick;
      if (this.frogTimer <= 0) {
        // Splash down! Trigger concentric expanding rings & sparkling droplets!
        this.frogGroup.visible = false;
        this.spawnRipple(this.frogSplashX, this.frogSplashZ, 0.6, 1.75);
        this.rippleSpawnQueue = 2;
        this.rippleSpawnCooldown = 0.22;
        this.spawnSplashDrops(this.frogSplashX, this.frogSplashZ);
        this.frogPhase = 'underwater';
        this.frogTimer = 2.1 + Math.random() * 1.1;
      }
    } else if (this.frogPhase === 'underwater') {
      this.frogGroup.visible = false;
      if (this.frogTimer <= 0) {
        this.frogPhase = 'emerge';
        this.frogTimer = 0.56;
        this.spawnRipple(this.frogSplashX, this.frogSplashZ, 0.34, 1.15);
      }
    } else if (this.frogPhase === 'emerge') {
      const p = 1 - Math.max(0, this.frogTimer) / 0.56;
      const fx = THREE.MathUtils.lerp(this.frogSplashX, heroPadX, p);
      const fz = THREE.MathUtils.lerp(this.frogSplashZ, heroPadZ, p);
      const fy = wy + Math.sin(p * Math.PI) * 0.28 + p * 0.005;
      this.frogGroup.visible = true;
      this.frogGroup.position.set(fx, fy, fz);
      this.frogGroup.rotation.set(THREE.MathUtils.lerp(-0.45, 0.25, p), yawToPad, 0);
      this.frogGroup.scale.setScalar(0.95 + p * 0.05);
      const kick = Math.sin(p * Math.PI) * 0.9;
      this.frogBackLeftLeg.rotation.x = -kick;
      this.frogBackRightLeg.rotation.x = -kick;
      if (this.frogTimer <= 0) {
        this.frogPhase = 'sit';
        this.frogTimer = 2.6 + Math.random() * 2.0;
        this.frogGroup.rotation.set(0, yawToSplash, 0);
        this.spawnRipple(heroPadX, heroPadZ, 0.26, 0.95);
      }
    }
  }

  public setDiagonalsVisible(visible: boolean): void {
    if (this.hasDiagonals === visible) return;
    this.hasDiagonals = visible;
    this.rebuildActiveBed();
  }

  public getBlend(): number {
    return this.blend;
  }

  public getMode(): GardenEpisodeMode {
    return this.gardenMode;
  }

  public isFloralMode(): boolean {
    return this.gardenMode === 'flowers' || this.gardenMode === 'pond';
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      this.cyclePhase = 'wood';
      this.phaseTimer = GardenLabyrinthBoard.nextIrregularWoodHold();
      this.blend = 0;
      this.group.visible = false;
      this.pondGroup.visible = false;
      this.trunkGroup.visible = false;
    }
  }

  /**
   * Cycles the stationary wooden board pockets gracefully between:
   *  - Formal geometric flower beds (rose centerpiece + 3D ornamental grass)
   *  - Textured ancient tree trunks shaped exactly to the board grid + stump rings
   *  - Fully filled storybook vegetable patch (potager)
   *  - Flower bed with a central water basin, drifting seaflowers & leaping frog!
   */
  public update(dt: number): boolean {
    if (!this.enabled) {
      if (this.group.visible) {
        this.group.visible = false;
        this.pondGroup.visible = false;
        this.trunkGroup.visible = false;
        return true;
      }
      return false;
    }
    let changed = false;

    this.phaseTimer -= dt;
    if (this.cyclePhase === 'wood') {
      if (this.phaseTimer <= 0) {
        // Balanced non-repeating 4-mode shuffle bag so every mode (including tree trunks) shows up evenly
        this.gardenEpisodeCount++;
        if (this.modeBag.length === 0) {
          const batch: GardenEpisodeMode[] = ['veggies', 'trunks', 'pond', 'flowers'];
          for (let i = batch.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = batch[i];
            batch[i] = batch[j];
            batch[j] = tmp;
          }
          // Avoid back-to-back repeat across bag boundaries
          if (this.gardenEpisodeCount > 1 && batch[0] === this.gardenMode) {
            const swapIdx = 1 + Math.floor(Math.random() * (batch.length - 1));
            const tmp = batch[0];
            batch[0] = batch[swapIdx];
            batch[swapIdx] = tmp;
          }
          this.modeBag = batch;
        }
        const nextMode = this.modeBag.shift() ?? 'trunks';
        if (nextMode !== this.gardenMode) {
          this.gardenMode = nextMode;
          this.rebuildActiveBed();
        }
        if (this.gardenMode === 'pond') {
          this.frogPhase = 'sit';
          this.frogTimer = 2.2;
          this.rippleSpawnQueue = 0;
        }
        this.cyclePhase = 'toGarden';
        this.phaseTimer = GardenLabyrinthBoard.TRANSITION_SEC;
      }
    } else if (this.cyclePhase === 'toGarden') {
      changed = true;
      const p = 1 - Math.max(0, this.phaseTimer) / GardenLabyrinthBoard.TRANSITION_SEC;
      this.blend = smoothstep(p);
      if (this.phaseTimer <= 0) {
        this.blend = 1;
        this.cyclePhase = 'garden';
        this.phaseTimer =
          GardenLabyrinthBoard.GARDEN_HOLD_MIN +
          Math.random() * GardenLabyrinthBoard.GARDEN_HOLD_VAR;
      }
    } else if (this.cyclePhase === 'garden') {
      if (this.phaseTimer <= 0) {
        this.cyclePhase = 'toWood';
        this.phaseTimer = GardenLabyrinthBoard.TRANSITION_SEC;
      }
    } else if (this.cyclePhase === 'toWood') {
      changed = true;
      const p = Math.max(0, this.phaseTimer) / GardenLabyrinthBoard.TRANSITION_SEC;
      this.blend = smoothstep(p);
      if (this.phaseTimer <= 0) {
        this.blend = 0;
        this.cyclePhase = 'wood';
        this.phaseTimer = GardenLabyrinthBoard.nextIrregularWoodHold();
      }
    }

    const show = this.blend > 0.006;
    if (this.group.visible !== show) {
      this.group.visible = show;
      changed = true;
    }

    if (show) {
      const isTrunks = this.gardenMode === 'trunks';
      const showCarpet = !isTrunks;
      this.carpetMesh.visible = showCarpet;
      this.foliageGroup.visible = showCarpet;
      if (showCarpet) {
        // Smoothly cross-fade lush emerald carpet right onto the wood face (zero lifting!)
        this.carpetMat.opacity = Math.min(1, this.blend * 1.25);

        const foliageS = Math.max(0.001, smoothstep((this.blend - 0.06) / 0.65));
        this.foliageGroup.scale.set(1, foliageS, 1);
        this.foliageGroup.position.y = BOARD_SURFACE_Y * (1 - foliageS);
      }

      // Show & grow textured tree trunks + stump rings directly at ground level during 'trunks' episodes
      this.trunkGroup.visible = isTrunks;
      if (isTrunks) {
        this.mossFloorMat.opacity = Math.min(1, this.blend * 1.25);
        const ts = Math.max(0.001, smoothstep((this.blend - 0.04) / 0.78));
        this.trunkGroup.scale.set(1, ts, 1);
        this.trunkGroup.position.y = GROUND_Y * (1 - ts);
      }

      // Show & animate central basin only during pond episodes
      const showPond = this.gardenMode === 'pond' && this.blend > 0.05;
      if (this.pondGroup.visible !== showPond) {
        this.pondGroup.visible = showPond;
        changed = true;
      }
      if (showPond) {
        const ps = Math.max(0.001, smoothstep((this.blend - 0.08) / 0.72));
        this.pondGroup.scale.set(ps, ps, ps);
        this.pondGroup.position.y = BOARD_SURFACE_Y * (1 - ps);
        this.updateCentralBasin(dt);
        changed = true;
      }

      // Stagger each distinct plant/vegetable species blooming in place!
      for (let i = 0; i < this.flowerGroups.length; i++) {
        const fg = this.flowerGroups[i];
        const delay = 0.1 + i * 0.06;
        const s = Math.max(0.001, smoothstep((this.blend - delay) / (1 - delay)));
        fg.scale.set(1, s, 1);
        fg.position.y = BOARD_SURFACE_Y * (1 - s);
      }
    }

    return changed;
  }

  public dispose(): void {
    this.clearFlowerBeds();
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    this.tex.map.dispose();
    this.tex.bumpMap.dispose();
    this.pondWaterTex.dispose();
    this.barkTex.map.dispose();
    this.barkTex.bumpMap.dispose();
    this.ringTopTex.dispose();
    this.mossFloorTex.dispose();
  }
}
