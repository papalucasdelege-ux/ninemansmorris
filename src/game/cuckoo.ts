import * as THREE from 'three';
import { getCachedLeafTextures } from './fallingLeaves.ts';
import { BranchSpiderWeb } from './spiderWeb.ts';

type CuckooPhase = 'away' | 'arrive' | 'calling' | 'linger' | 'depart';

const _camPos = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _localOffset = new THREE.Vector3();
const _worldPos = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _binormal = new THREE.Vector3();
const _upRef = new THREE.Vector3(0, 1, 0);
const _altRef = new THREE.Vector3(0, 0, 1);
const _ringPt = new THREE.Vector3();
const _ringNrm = new THREE.Vector3();

interface BranchTextureCache {
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  barkRough: THREE.CanvasTexture;
  mossMap: THREE.CanvasTexture;
  mossBump: THREE.CanvasTexture;
  bellyMap: THREE.CanvasTexture;
  tailMap: THREE.CanvasTexture;
  slateMap: THREE.CanvasTexture;
  slateBump: THREE.CanvasTexture;
}

let cachedBranchTextures: BranchTextureCache | null = null;

/** Simple deterministic PRNG so bark ridges, moss tufts & knots stay crisp and reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates and caches all procedural PBR textures for the permanent hanging oak branch
 * and the visiting European cuckoo (bark albedo/bump/roughness, velvet moss albedo/bump,
 * barred belly plumage, and white-spotted slate tail feathers).
 */
function getCachedBranchTextures(isMobile: boolean): BranchTextureCache {
  if (cachedBranchTextures) return cachedBranchTextures;

  const rand = mulberry32(90421);

  // 1. Deeply furrowed ancient oak bark (flows along U = branch length, V = circumference)
  const bw = isMobile ? 256 : 512;
  const bh = isMobile ? 128 : 256;

  const barkColC = document.createElement('canvas');
  barkColC.width = bw;
  barkColC.height = bh;
  const bCtx = barkColC.getContext('2d');

  const barkBumpC = document.createElement('canvas');
  barkBumpC.width = bw;
  barkBumpC.height = bh;
  const bmCtx = barkBumpC.getContext('2d');

  const barkRoughC = document.createElement('canvas');
  barkRoughC.width = bw;
  barkRoughC.height = bh;
  const brCtx = barkRoughC.getContext('2d');

  if (bCtx && bmCtx && brCtx) {
    // Deep fissure base
    bCtx.fillStyle = '#2d1e14';
    bCtx.fillRect(0, 0, bw, bh);
    bmCtx.fillStyle = '#181818';
    bmCtx.fillRect(0, 0, bw, bh);
    brCtx.fillStyle = '#f6f6f6';
    brCtx.fillRect(0, 0, bw, bh);

    // Wavy longitudinal bark plates & ridges wrapping seamlessly around V
    const ridgeCount = Math.round(bh / 8.5);
    for (let i = 0; i < ridgeCount; i++) {
      const baseV = (i / ridgeCount) * bh;
      const ridgeH = 4.2 + rand() * 5.2;
      const phase = rand() * Math.PI * 2;
      const freq = 1 + Math.floor(rand() * 2);
      const tone = rand();
      const col =
        tone < 0.35
          ? '#5e432c'
          : tone < 0.72
            ? '#6c4d33'
            : '#4e3623';

      // Draw ridge + wrap copies at -bh and +bh for seamless cylinder tiling
      for (const offset of [-bh, 0, bh]) {
        const yCenter = baseV + offset;
        bCtx.beginPath();
        bmCtx.beginPath();
        brCtx.beginPath();
        const segs = 28;
        for (let s = 0; s <= segs; s++) {
          const u = s / segs;
          const x = u * bw;
          const wave =
            Math.sin(u * Math.PI * 2 * freq + phase) * 3.8 +
            Math.sin(u * Math.PI * 6 + phase * 1.7) * 1.5;
          const y = yCenter + wave;
          if (s === 0) {
            bCtx.moveTo(x, y);
            bmCtx.moveTo(x, y);
            brCtx.moveTo(x, y);
          } else {
            bCtx.lineTo(x, y);
            bmCtx.lineTo(x, y);
            brCtx.lineTo(x, y);
          }
        }
        bCtx.lineCap = 'round';
        bCtx.strokeStyle = col;
        bCtx.lineWidth = ridgeH;
        bCtx.stroke();

        // Warm sunlit ridge crest highlight
        bCtx.strokeStyle = 'rgba(138, 102, 68, 0.42)';
        bCtx.lineWidth = ridgeH * 0.42;
        bCtx.stroke();

        bmCtx.lineCap = 'round';
        bmCtx.strokeStyle = '#c8c8c8';
        bmCtx.lineWidth = ridgeH * 0.92;
        bmCtx.stroke();
        bmCtx.strokeStyle = '#f2f2f2';
        bmCtx.lineWidth = ridgeH * 0.38;
        bmCtx.stroke();

        brCtx.lineCap = 'round';
        brCtx.strokeStyle = '#c4c4c4';
        brCtx.lineWidth = ridgeH * 0.72;
        brCtx.stroke();
      }
    }

    // Fine vertical bark fiber micro-grain so close-up edge limbs look tactile
    for (let i = 0; i < (isMobile ? 160 : 380); i++) {
      const fx = rand() * bw;
      const fy = rand() * bh;
      const flen = 18 + rand() * 44;
      bCtx.strokeStyle =
        rand() < 0.5
          ? `rgba(118, 86, 56, ${0.14 + rand() * 0.14})`
          : `rgba(26, 17, 10, ${0.18 + rand() * 0.16})`;
      bCtx.lineWidth = 0.7 + rand() * 1.1;
      bCtx.beginPath();
      bCtx.moveTo(fx, fy);
      bCtx.lineTo(fx + flen, fy + (rand() - 0.5) * 4.5);
      bCtx.stroke();

      bmCtx.strokeStyle =
        rand() < 0.5 ? 'rgba(235, 235, 235, 0.22)' : 'rgba(24, 24, 24, 0.26)';
      bmCtx.lineWidth = 0.9 + rand() * 1.1;
      bmCtx.beginPath();
      bmCtx.moveTo(fx, fy);
      bmCtx.lineTo(fx + flen, fy + (rand() - 0.5) * 4.5);
      bmCtx.stroke();
    }

    // Crisp horizontal/diagonal bark plate cracks & lenticel notches
    for (let i = 0; i < (isMobile ? 105 : 220); i++) {
      const cx = rand() * bw;
      const cy = rand() * bh;
      const len = 4 + rand() * 15;
      const ang = (rand() - 0.5) * 0.65;
      bCtx.strokeStyle = 'rgba(22, 14, 9, 0.78)';
      bCtx.lineWidth = 0.8 + rand() * 1.6;
      bCtx.beginPath();
      bCtx.moveTo(cx, cy);
      bCtx.lineTo(cx + Math.sin(ang) * len * 0.6, cy + Math.cos(ang) * len);
      bCtx.stroke();

      bmCtx.strokeStyle = 'rgba(8, 8, 8, 0.88)';
      bmCtx.lineWidth = 1.2 + rand() * 1.8;
      bmCtx.beginPath();
      bmCtx.moveTo(cx, cy);
      bmCtx.lineTo(cx + Math.sin(ang) * len * 0.6, cy + Math.cos(ang) * len);
      bmCtx.stroke();
    }

    // Pale woodland lichen patches & damp olive moss streaks
    for (let i = 0; i < (isMobile ? 22 : 42); i++) {
      const lx = rand() * bw;
      const ly = rand() * bh;
      const rx = 5 + rand() * 15;
      const ry = 3 + rand() * 8;
      const isMoss = rand() < 0.55;
      bCtx.fillStyle = isMoss
        ? `rgba(74, 104, 46, ${0.26 + rand() * 0.25})`
        : `rgba(164, 174, 146, ${0.2 + rand() * 0.22})`;
      bCtx.beginPath();
      bCtx.ellipse(lx, ly, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      bCtx.fill();

      bmCtx.fillStyle = isMoss ? 'rgba(210, 210, 210, 0.28)' : 'rgba(180, 180, 180, 0.18)';
      bmCtx.beginPath();
      bmCtx.ellipse(lx, ly, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
      bmCtx.fill();
    }

    // Subtle organic wood knots
    for (let i = 0; i < 4; i++) {
      const kx = bw * (0.14 + rand() * 0.72);
      const ky = bh * (0.15 + rand() * 0.7);
      const kr = 6 + rand() * 7;
      const g = bCtx.createRadialGradient(kx, ky, 1, kx, ky, kr * 1.4);
      g.addColorStop(0, '#22150d');
      g.addColorStop(0.5, '#4b3321');
      g.addColorStop(1, 'rgba(90, 62, 38, 0)');
      bCtx.fillStyle = g;
      bCtx.beginPath();
      bCtx.ellipse(kx, ky, kr * 1.6, kr, 0, 0, Math.PI * 2);
      bCtx.fill();

      bmCtx.strokeStyle = 'rgba(235, 235, 235, 0.6)';
      bmCtx.lineWidth = 2.2;
      bmCtx.beginPath();
      bmCtx.ellipse(kx, ky, kr * 1.25, kr * 0.75, 0, 0, Math.PI * 2);
      bmCtx.stroke();
    }
  }

  const barkAniso = isMobile ? 2 : 8;
  const barkMap = new THREE.CanvasTexture(barkColC);
  barkMap.colorSpace = THREE.SRGBColorSpace;
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;
  barkMap.repeat.set(2.4, 1.0);
  barkMap.anisotropy = barkAniso;
  barkMap.needsUpdate = true;

  const barkBump = new THREE.CanvasTexture(barkBumpC);
  barkBump.wrapS = THREE.RepeatWrapping;
  barkBump.wrapT = THREE.RepeatWrapping;
  barkBump.repeat.set(2.4, 1.0);
  barkBump.anisotropy = barkAniso;
  barkBump.needsUpdate = true;

  const barkRough = new THREE.CanvasTexture(barkRoughC);
  barkRough.wrapS = THREE.RepeatWrapping;
  barkRough.wrapT = THREE.RepeatWrapping;
  barkRough.repeat.set(2.4, 1.0);
  barkRough.anisotropy = barkAniso;
  barkRough.needsUpdate = true;

  // 2. Velvety woodland moss cushion texture (albedo + tufted bump)
  const ms = 128;
  const mossColC = document.createElement('canvas');
  mossColC.width = ms;
  mossColC.height = ms;
  const mCtx = mossColC.getContext('2d');

  const mossBumpC = document.createElement('canvas');
  mossBumpC.width = ms;
  mossBumpC.height = ms;
  const mbCtx = mossBumpC.getContext('2d');

  if (mCtx && mbCtx) {
    mCtx.fillStyle = '#3f5f24';
    mCtx.fillRect(0, 0, ms, ms);
    mbCtx.fillStyle = '#383838';
    mbCtx.fillRect(0, 0, ms, ms);

    const greens = ['#4c7129', '#5d8432', '#6f9638', '#83a844', '#37541e', '#93b34e'];
    for (let i = 0; i < 650; i++) {
      const mx = rand() * ms;
      const my = rand() * ms;
      const mr = 1.1 + rand() * 3.2;
      mCtx.fillStyle = greens[Math.floor(rand() * greens.length)];
      mCtx.beginPath();
      mCtx.arc(mx, my, mr, 0, Math.PI * 2);
      mCtx.fill();

      const lum = Math.round(90 + rand() * 155);
      mbCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      mbCtx.beginPath();
      mbCtx.arc(mx, my, mr * 0.9, 0, Math.PI * 2);
      mbCtx.fill();
    }
  }

  const mossMap = new THREE.CanvasTexture(mossColC);
  mossMap.colorSpace = THREE.SRGBColorSpace;
  mossMap.wrapS = THREE.RepeatWrapping;
  mossMap.wrapT = THREE.RepeatWrapping;
  mossMap.repeat.set(1.5, 1.5);
  mossMap.needsUpdate = true;

  const mossBump = new THREE.CanvasTexture(mossBumpC);
  mossBump.wrapS = THREE.RepeatWrapping;
  mossBump.wrapT = THREE.RepeatWrapping;
  mossBump.repeat.set(1.5, 1.5);
  mossBump.needsUpdate = true;

  // 3. Soft feathered cream-and-charcoal barred belly for European cuckoo
  const bellyC = document.createElement('canvas');
  bellyC.width = 128;
  bellyC.height = 128;
  const belCtx = bellyC.getContext('2d');
  if (belCtx) {
    belCtx.fillStyle = '#e6e2da';
    belCtx.fillRect(0, 0, 128, 128);
    for (let y = 6; y < 128; y += 11) {
      belCtx.fillStyle = 'rgba(104, 103, 98, 0.72)';
      belCtx.beginPath();
      for (let x = 0; x <= 128; x += 8) {
        const dy = Math.sin(x * 0.24 + y) * 1.0;
        if (x === 0) belCtx.moveTo(x, y + dy);
        else belCtx.lineTo(x, y + dy);
      }
      belCtx.lineTo(128, y + 3.1);
      belCtx.lineTo(0, y + 3.1);
      belCtx.closePath();
      belCtx.fill();
    }
  }
  const bellyMap = new THREE.CanvasTexture(bellyC);
  bellyMap.colorSpace = THREE.SRGBColorSpace;
  bellyMap.wrapS = THREE.RepeatWrapping;
  bellyMap.wrapT = THREE.RepeatWrapping;
  bellyMap.needsUpdate = true;

  // 4. White-spotted slate tail feathers with subtle central rachis shaft
  const tailC = document.createElement('canvas');
  tailC.width = 64;
  tailC.height = 128;
  const tCtx = tailC.getContext('2d');
  if (tCtx) {
    const tg = tCtx.createLinearGradient(0, 0, 0, 128);
    tg.addColorStop(0, '#727476');
    tg.addColorStop(0.76, '#58595b');
    tg.addColorStop(0.92, '#464749');
    tg.addColorStop(1, '#e2dfd6');
    tCtx.fillStyle = tg;
    tCtx.fillRect(0, 0, 64, 128);

    // Delicate feather barb hatching
    tCtx.strokeStyle = 'rgba(34, 34, 32, 0.24)';
    tCtx.lineWidth = 0.8;
    for (let y = 6; y < 122; y += 4) {
      tCtx.beginPath();
      tCtx.moveTo(32, y);
      tCtx.lineTo(0, y + 6);
      tCtx.moveTo(32, y);
      tCtx.lineTo(64, y + 6);
      tCtx.stroke();
    }

    // Soft off-white central spots & edged notches
    tCtx.fillStyle = '#e0ddd4';
    for (let row = 0; row < 5; row++) {
      const y = 20 + row * 20;
      tCtx.beginPath();
      tCtx.ellipse(32, y, 4.6, 2.5, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.beginPath();
      tCtx.ellipse(10, y + 8, 3.2, 1.9, -0.25, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.beginPath();
      tCtx.ellipse(54, y + 8, 3.2, 1.9, 0.25, 0, Math.PI * 2);
      tCtx.fill();
    }

    // Central feather shaft (rachis)
    tCtx.strokeStyle = '#3b3a37';
    tCtx.lineWidth = 1.5;
    tCtx.beginPath();
    tCtx.moveTo(32, 0);
    tCtx.lineTo(32, 120);
    tCtx.stroke();
  }
  const tailMap = new THREE.CanvasTexture(tailC);
  tailMap.colorSpace = THREE.SRGBColorSpace;
  tailMap.needsUpdate = true;

  // 5. Layered blue-slate dorsal & wing feather plumage (albedo + fine barb bump)
  const fs = 128;
  const slateColC = document.createElement('canvas');
  slateColC.width = fs;
  slateColC.height = fs;
  const sCtx = slateColC.getContext('2d');

  const slateBumpC = document.createElement('canvas');
  slateBumpC.width = fs;
  slateBumpC.height = fs;
  const sbCtx = slateBumpC.getContext('2d');

  if (sCtx && sbCtx) {
    sCtx.fillStyle = '#7e8182';
    sCtx.fillRect(0, 0, fs, fs);
    sbCtx.fillStyle = '#707070';
    sbCtx.fillRect(0, 0, fs, fs);

    // Soft overlapping scalloped neutral dove-ash feather rows
    const rows = 10;
    const cols = 8;
    const rh = fs / rows;
    const cw = fs / cols;
    for (let r = -1; r <= rows; r++) {
      const stagger = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const fx = c * cw + stagger;
        const fy = r * rh;
        const tone = (rand() - 0.5) * 14;
        const cr = Math.round(121 + tone);
        const cg = Math.round(124 + tone);
        const cb = Math.round(126 + tone);

        sCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
        sCtx.beginPath();
        sCtx.ellipse(fx, fy, cw * 0.62, rh * 0.85, 0, 0, Math.PI);
        sCtx.fill();

        // Subtle soft ash feather tip rim highlight
        sCtx.strokeStyle = 'rgba(182, 184, 182, 0.2)';
        sCtx.lineWidth = 1.0;
        sCtx.beginPath();
        sCtx.ellipse(fx, fy, cw * 0.58, rh * 0.8, 0, 0.15, Math.PI - 0.15);
        sCtx.stroke();

        // Matching raised feather dome bump
        sbCtx.fillStyle = 'rgba(205, 205, 205, 0.55)';
        sbCtx.beginPath();
        sbCtx.ellipse(fx, fy, cw * 0.56, rh * 0.78, 0, 0, Math.PI);
        sbCtx.fill();
        sbCtx.strokeStyle = 'rgba(38, 38, 38, 0.6)';
        sbCtx.lineWidth = 1.0;
        sbCtx.stroke();
      }
    }
  }
  const slateMap = new THREE.CanvasTexture(slateColC);
  slateMap.colorSpace = THREE.SRGBColorSpace;
  slateMap.wrapS = THREE.RepeatWrapping;
  slateMap.wrapT = THREE.RepeatWrapping;
  slateMap.needsUpdate = true;

  const slateBump = new THREE.CanvasTexture(slateBumpC);
  slateBump.wrapS = THREE.RepeatWrapping;
  slateBump.wrapT = THREE.RepeatWrapping;
  slateBump.needsUpdate = true;

  cachedBranchTextures = {
    barkMap,
    barkBump,
    barkRough,
    mossMap,
    mossBump,
    bellyMap,
    tailMap,
    slateMap,
    slateBump,
  };
  return cachedBranchTextures;
}

/**
 * Builds a custom gnarled, smoothly tapered tubular oak branch BufferGeometry
 * using parallel-transport frames (twist-free), subtle organic burls/swells,
 * and closed rounded end-caps so no hollow tube ends ever show.
 */
function buildTaperedBranchGeometry(
  curve: THREE.CatmullRomCurve3,
  radiusStart: number,
  radiusEnd: number,
  tubularSegs: number,
  radialSegs: number,
  knarlSeed: number,
  knarlAmp = 0.08
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = radialSegs + 1;

  // Parallel-transport initial frame
  curve.getTangentAt(0, _tangent).normalize();
  const ref = Math.abs(_tangent.y) < 0.9 ? _upRef : _altRef;
  _binormal.crossVectors(_tangent, ref).normalize();
  _normal.crossVectors(_binormal, _tangent).normalize();

  const pts = curve.getSpacedPoints(tubularSegs);
  const length = curve.getLength();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const p = pts[i];

    if (i > 0) {
      curve.getTangentAt(u, _tangent).normalize();
      // Project previous normal orthogonal to new tangent to keep frame twist-free
      const dot = _normal.dot(_tangent);
      _normal.addScaledVector(_tangent, -dot);
      if (_normal.lengthSq() < 1e-6) {
        const r = Math.abs(_tangent.y) < 0.9 ? _upRef : _altRef;
        _normal.crossVectors(r, _tangent);
      }
      _normal.normalize();
      _binormal.crossVectors(_tangent, _normal).normalize();
    }

    // Natural taper with slight swell near base & gentle organic burls
    const baseRadius = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(u, 0.88));
    const burl =
      1 +
      Math.sin(u * Math.PI * 5.2 + knarlSeed) * knarlAmp +
      Math.sin(u * Math.PI * 11.4 + knarlSeed * 2.1) * (knarlAmp * 0.45);
    const tipPinch = i === tubularSegs ? 0.25 : 1;

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      // Subtle cross-section irregularity (slightly oval, knobbly bark ridges)
      const wobble =
        1 +
        Math.sin(theta * 3 + u * 8 + knarlSeed) * 0.08 +
        Math.cos(theta * 2 - u * 4 + knarlSeed) * 0.06;
      const r = baseRadius * burl * wobble * tipPinch;

      _ringNrm.set(0, 0, 0).addScaledVector(_normal, cos).addScaledVector(_binormal, sin);
      _ringPt.copy(p).addScaledVector(_ringNrm, r);
      positions.push(_ringPt.x, _ringPt.y, _ringPt.z);
      uvs.push(u * Math.max(0.7, length * 0.95), v);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Close the tip cleanly with a center vertex
  const tipCenterIdx = positions.length / 3;
  const endPt = pts[tubularSegs];
  positions.push(endPt.x, endPt.y, endPt.z);
  uvs.push(Math.max(0.7, length * 0.95), 0.5);
  const lastRingStart = tubularSegs * stride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(lastRingStart + j, tipCenterIdx, lastRingStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a gently lumpy organic moss cushion dome that hugs the upper surface of the bough. */
function buildMossPadGeometry(seed: number, segs: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.1, segs, Math.max(5, Math.round(segs * 0.7)));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Flatten underside so it cradles flush against the branch
    if (y < 0) y *= 0.25;
    else {
      const bump =
        1 +
        Math.sin(x * 38 + seed) * 0.16 +
        Math.cos(z * 42 + seed * 1.4) * 0.15 +
        Math.sin((x + z) * 28 - seed) * 0.1;
      y *= 0.44 * bump;
    }
    x *= 1.35 + Math.sin(z * 26 + seed) * 0.18;
    z *= 0.92 + Math.cos(x * 22 - seed) * 0.15;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a graceful midrib-arched woodland leaf plane for the oak branch rosettes. */
function buildCurvedLeafGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.28, 0.145, 5, 2);
  // Shift pivot to petiole stem base (x = 0) so leaves grow naturally outward from twigs
  geo.translate(0.14, 0, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = Math.max(0, Math.min(1, x / 0.28));
    // Gentle downward arch along blade length + subtle V-cup along central vein
    const archZ = -Math.pow(u, 1.55) * 0.042 + Math.abs(y) * 0.16;
    pos.setZ(i, archZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a graceful streamlined European cuckoo body via LatheGeometry (+Z forward after rotation). */
function buildCuckooBodyGeometry(segs: number): THREE.BufferGeometry {
  // Profile runs from tail rump (y = -0.22) -> plump breast (y = +0.06) -> slender neck base (y = +0.20)
  const pts = [
    new THREE.Vector2(0.004, -0.235),
    new THREE.Vector2(0.048, -0.205),
    new THREE.Vector2(0.088, -0.145),
    new THREE.Vector2(0.118, -0.065),
    new THREE.Vector2(0.132, 0.025),
    new THREE.Vector2(0.126, 0.105),
    new THREE.Vector2(0.104, 0.168),
    new THREE.Vector2(0.082, 0.212),
    new THREE.Vector2(0.004, 0.228),
  ];
  const geo = new THREE.LatheGeometry(pts, segs);
  // Orient rump -> -Z, breast -> +Z, sleek narrow European cuckoo profile
  geo.rotateX(Math.PI * 0.5);
  geo.scale(0.48, 0.54, 1.14);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted contoured barred breast & belly shield that wraps seamlessly along the underside. */
function buildCuckooBellyGeometry(segs: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.004, -0.195),
    new THREE.Vector2(0.056, -0.162),
    new THREE.Vector2(0.095, -0.095),
    new THREE.Vector2(0.122, -0.005),
    new THREE.Vector2(0.118, 0.082),
    new THREE.Vector2(0.088, 0.145),
    new THREE.Vector2(0.004, 0.168),
  ];
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.rotateX(Math.PI * 0.5);
  geo.scale(0.47, 0.51, 1.08);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a tapered sculptural neck collar that blends torso shoulders smoothly into the cranium. */
function buildCuckooNeckGeometry(segs: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.004, -0.072),
    new THREE.Vector2(0.098, -0.056),
    new THREE.Vector2(0.096, -0.01),
    new THREE.Vector2(0.084, 0.036),
    new THREE.Vector2(0.072, 0.074),
    new THREE.Vector2(0.004, 0.084),
  ];
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.scale(0.50, 1.12, 0.58);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a smooth dorsal mantle cape overlapping shoulders and tapering gracefully over the rump. */
function buildCuckooMantleGeometry(segs: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.004, -0.225),
    new THREE.Vector2(0.058, -0.175),
    new THREE.Vector2(0.098, -0.09),
    new THREE.Vector2(0.118, 0.025),
    new THREE.Vector2(0.104, 0.125),
    new THREE.Vector2(0.072, 0.178),
    new THREE.Vector2(0.004, 0.192),
  ];
  const geo = new THREE.LatheGeometry(pts, segs, Math.PI * 0.12, Math.PI * 0.76);
  geo.rotateX(Math.PI * 0.5);
  geo.rotateZ(Math.PI * 0.5);
  geo.scale(0.51, 0.52, 1.13);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a slightly elongated egg-shaped cranium with smooth nape & cheek contour. */
function buildCuckooHeadGeometry(segs: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.004, -0.108),
    new THREE.Vector2(0.07, -0.092),
    new THREE.Vector2(0.09, -0.048),
    new THREE.Vector2(0.096, 0.008),
    new THREE.Vector2(0.085, 0.064),
    new THREE.Vector2(0.054, 0.104),
    new THREE.Vector2(0.004, 0.12),
  ];
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.rotateX(Math.PI * 0.5);
  geo.scale(0.58, 0.62, 0.98);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a gracefully decurved cuckoo beak mandible with rounded culmen ridge. */
function buildCurvedBeakGeometry(isUpper: boolean): THREE.BufferGeometry {
  const curve = isUpper
    ? new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.006, 0),
        new THREE.Vector3(0, 0.008, 0.048),
        new THREE.Vector3(0, 0.002, 0.095),
        new THREE.Vector3(0, -0.011, 0.132),
      ])
    : new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.005, 0),
        new THREE.Vector3(0, -0.006, 0.046),
        new THREE.Vector3(0, -0.009, 0.088),
        new THREE.Vector3(0, -0.014, 0.118),
      ]);
  const geo = buildTaperedBranchGeometry(
    curve,
    isUpper ? 0.025 : 0.02,
    0.0035,
    10,
    8,
    isUpper ? 1.1 : 2.3,
    0.0
  );
  // Slightly wider laterally at base, flattened vertically like a real insectivorous bill
  geo.scale(1.06, isUpper ? 0.72 : 0.58, 1.0);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a single gently curved, rounded-tip feather blade with clean UVs for spotted tail/wings. */
function buildFeatherBladeGeometry(
  length: number,
  width: number,
  arch: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 2, 7);
  // Pivot at feather quill base (z = 0), extending backward toward -Z
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, 0, -length * 0.5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = Math.min(1, Math.max(0, -z / length));
    // Taper gently at quill root and round cleanly at tip
    const widthProfile =
      u < 0.12
        ? 0.58 + (u / 0.12) * 0.42
        : u > 0.76
          ? Math.max(0.18, Math.cos(((u - 0.76) / 0.24) * Math.PI * 0.46))
          : 1.0;
    const archedY = -Math.pow(u, 1.6) * arch + (1 - Math.abs(x / (width * 0.5))) * 0.005;
    pos.setXYZ(i, x * widthProfile, archedY, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a curved 3D covert feather shell with subtle tapered tip camber for layered wings. */
function buildCovertShellGeometry(
  length: number,
  width: number,
  arch: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 3, 6);
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, 0, -length * 0.5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = Math.min(1, Math.max(0, -z / length));
    const v = Math.abs(x / (width * 0.5));
    const widthProfile =
      u < 0.16
        ? 0.68 + (u / 0.16) * 0.32
        : u > 0.72
          ? Math.max(0.24, Math.cos(((u - 0.72) / 0.28) * Math.PI * 0.44))
          : 1.0;
    const archedY = -Math.pow(u, 1.45) * arch + (1 - v * v) * 0.011;
    pos.setXYZ(i, x * widthProfile, archedY, z);
  }
  geo.computeVertexNormals();
  return geo;
}

interface LeafClusterRef {
  pivot: THREE.Group;
  phase: number;
  baseRx: number;
  baseRy: number;
  baseRz: number;
}

interface BranchAntRef {
  group: THREE.Group;
  legsA: THREE.Group;
  legsB: THREE.Group;
  antennae: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  rStart: number;
  rEnd: number;
  u: number;
  uMin: number;
  uMax: number;
  speed: number;
  dir: 1 | -1;
  radialOffset: number;
  legPhase: number;
  pauseTimer: number;
}

const _antPos = new THREE.Vector3();
const _antTan = new THREE.Vector3();
const _antRefUp = new THREE.Vector3(0, 0.78, 0.62);
const _antSide = new THREE.Vector3();
const _antNormal = new THREE.Vector3();
const _antForward = new THREE.Vector3();
const _antMat4 = new THREE.Matrix4();

/**
 * Pure imperative Three.js director for a permanent sculpted mossy oak branch
 * framing the upper-right viewport, visited by an animated European cuckoo:
 * - The gnarled oak bough, moss cushions, twigs, acorn, and veined leaf rosettes
 *   stay visible permanently whenever Woods are enabled, swaying softly in the breeze.
 * - Only the cuckoo flies in, perches (giving the branch a subtle landing bounce),
 *   calls out the exact 12-hour count at the top of the hour (or a single random call
 *   between hours), looks around, and flies away back into the canopy.
 */
export class CuckooDirector {
  private readonly anchorGroup = new THREE.Group();
  private readonly branchGroup = new THREE.Group();
  private readonly leftAnchorGroup = new THREE.Group();
  private readonly leftBranchGroup = new THREE.Group();
  private readonly birdGroup = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly beakUpper = new THREE.Group();
  private readonly beakLower = new THREE.Group();
  private readonly tailPivot = new THREE.Group();
  private readonly wingLPivot = new THREE.Group();
  private readonly wingRPivot = new THREE.Group();
  private readonly throatPivot = new THREE.Group();
  private readonly tailFeathers: THREE.Mesh[] = [];
  private readonly leafClusters: LeafClusterRef[] = [];
  private readonly leftLeafClusters: LeafClusterRef[] = [];
  private readonly branchAnts: BranchAntRef[] = [];
  private readonly spiderWeb: BranchSpiderWeb;
  private bellyMesh: THREE.Mesh | null = null;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private visible = true;
  private phase: CuckooPhase = 'away';
  private phaseTimer = 0;
  private callsRemaining = 0;
  private callTimer = 0;
  private activeCallAnim = 0;
  private lastClockCheckAt = 0;
  private lastStruckHourKey = '';
  private nextRandomCallAt = 30.0; // Friendly first single visit ~30s after launch

  // Subtle spring bounce on the oak boughs when the cuckoo lands or pushes off
  private bounceY = 0;
  private bounceVel = 0;
  private leftBounceY = 0;
  private leftBounceVel = 0;

  // Dynamic camera-facing yaw/pitch computed from the bird's active perch position
  private viewerYaw = -0.5;
  private viewerPitch = 0.16;
  private birdYaw = -Math.PI * 0.3;

  // Active perch branch ('right' | 'leftUpper' | 'leftLower') and randomized stay duration
  private activeBranch: 'right' | 'leftUpper' | 'leftLower' = 'right';
  private lingerDuration = 6.0;
  private lookTargetOffset = 0;
  private lookSwitchTimer = 0;
  private hopCooldown = 0;
  private idleHopAnim = 0;

  // Perch geometry stored in each branchGroup's local space
  private readonly rightPerchPos = new THREE.Vector3(0.08, 0.072, 0.025);
  private readonly rightPerchYaw = -Math.PI * 0.3;
  private readonly rightArriveStart = new THREE.Vector3(1.65, 1.15, -0.55);
  private readonly rightDepartEnd = new THREE.Vector3(-2.35, 1.45, -0.75);

  private readonly leftUpperPerchPos = new THREE.Vector3(-0.04, 0.11, 0.06);
  private readonly leftLowerPerchPos = new THREE.Vector3(-0.42, -0.35, 0.0);
  private readonly leftPerchYaw = Math.PI * 0.3;
  private readonly leftArriveStart = new THREE.Vector3(-1.85, 1.05, -0.45);
  private readonly leftDepartEnd = new THREE.Vector3(2.15, 1.25, -0.65);

  // Active interpolated perch endpoints (updated whenever a visit starts)
  private readonly perchPos = new THREE.Vector3(0.08, 0.072, 0.025);
  private perchYaw = -Math.PI * 0.3;
  private readonly arriveStart = new THREE.Vector3(1.65, 1.15, -0.55);
  private readonly departEnd = new THREE.Vector3(-2.35, 1.45, -0.75);

  // Cached camera-local anchor coordinates for accurate viewer-facing yaw on all 3 perches
  private rightBaseX = 2.0;
  private rightBaseY = 1.4;
  private rightDist = 5.4;
  private rightScale = 1.0;
  private leftBaseX = -2.0;
  private leftBaseY = 0.8;
  private leftDist = 3.8;
  private leftScale = 1.02;

  private static readonly CUCKOO_SCALE = 0.84;
  private static readonly LEFT_CUCKOO_SCALE = 0.62;

  private onCall: (() => void) | null = null;

  private static readonly CALL_INTERVAL_SEC = 0.88;
  private static readonly CALL_ANIM_SEC = 0.56;
  private static readonly ARRIVE_SEC = 0.95;
  private static readonly DEPART_SEC = 0.96;

  constructor(
    scene: THREE.Scene,
    isMobile: boolean,
    callbacks?: { onCall?: () => void }
  ) {
    this.onCall = callbacks?.onCall ?? null;

    const tex = getCachedBranchTextures(isMobile);
    const leafTex = getCachedLeafTextures();

    const barkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.barkMap,
        bumpMap: tex.barkBump,
        bumpScale: isMobile ? 0.024 : 0.036,
        roughnessMap: tex.barkRough,
        roughness: 0.95,
        metalness: 0.0,
      })
    );
    const mossMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.mossMap,
        bumpMap: tex.mossBump,
        bumpScale: 0.018,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    const lichenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x93a884,
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    const acornCapMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c3c22,
        bumpMap: tex.barkBump,
        bumpScale: 0.018,
        roughness: 0.92,
      })
    );
    const acornNutMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9c6630,
        roughness: 0.34,
        metalness: 0.02,
      })
    );

    const leafMatPalette = [0x5d8532, 0x6f993e, 0x84ac49].map((col) =>
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: col,
          map: leafTex.map,
          bumpMap: leafTex.bumpMap,
          bumpScale: 0.012,
          alphaMap: leafTex.alphaMap,
          alphaTest: 0.42,
          roughness: 0.72,
          metalness: 0.0,
          side: THREE.DoubleSide,
        })
      )
    );

    // === 1. Permanent Sculpted Mossy Oak Branch reaching left from off-screen right ===
    const tSeg = isMobile ? 22 : 34;
    const rSeg = isMobile ? 8 : 12;

    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.15, 0.36, -0.06),
      new THREE.Vector3(1.42, 0.22, 0.03),
      new THREE.Vector3(0.76, 0.08, 0.08),
      new THREE.Vector3(0.08, 0.01, 0.02),
      new THREE.Vector3(-0.34, 0.055, -0.03),
      new THREE.Vector3(-0.68, 0.14, -0.07),
    ]);
    const mainGeo = this.trackGeo(
      buildTaperedBranchGeometry(mainCurve, 0.125, 0.018, tSeg, rSeg, 1.3, 0.09)
    );
    this.branchGroup.add(new THREE.Mesh(mainGeo, barkMat));

    // Upper sweeping fork twig
    const upperTwigCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.68, 0.085, 0.065),
      new THREE.Vector3(0.46, 0.24, -0.05),
      new THREE.Vector3(0.24, 0.36, -0.14),
      new THREE.Vector3(0.04, 0.43, -0.18),
    ]);
    this.branchGroup.add(
      new THREE.Mesh(
        this.trackGeo(
          buildTaperedBranchGeometry(
            upperTwigCurve,
            0.044,
            0.008,
            isMobile ? 12 : 18,
            isMobile ? 6 : 8,
            3.7,
            0.07
          )
        ),
        barkMat
      )
    );

    // Lower trailing side twig
    const lowerTwigCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.06, 0.125, 0.04),
      new THREE.Vector3(0.84, -0.07, -0.06),
      new THREE.Vector3(0.58, -0.18, -0.12),
      new THREE.Vector3(0.38, -0.22, -0.15),
    ]);
    this.branchGroup.add(
      new THREE.Mesh(
        this.trackGeo(
          buildTaperedBranchGeometry(lowerTwigCurve, 0.036, 0.007, 14, 6, 5.9, 0.06)
        ),
        barkMat
      )
    );

    // Small rising spur twig beyond the perch spot (adds authentic oak silhouette)
    const spurCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.04, -0.01),
      new THREE.Vector3(-0.34, 0.18, 0.04),
      new THREE.Vector3(-0.42, 0.27, 0.07),
    ]);
    this.branchGroup.add(
      new THREE.Mesh(
        this.trackGeo(buildTaperedBranchGeometry(spurCurve, 0.022, 0.006, 10, 5, 8.2, 0.05)),
        barkMat
      )
    );

    // Sculpted bark-collar burl stub on underside of thick shoulder
    const knotCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.38, 0.16, 0.04),
      new THREE.Vector3(1.31, 0.07, 0.09),
    ]);
    this.branchGroup.add(
      new THREE.Mesh(
        this.trackGeo(buildTaperedBranchGeometry(knotCurve, 0.042, 0.022, 6, 7, 2.5, 0.12)),
        barkMat
      )
    );

    // Organic lumpy moss cushions hugging the upper curve of the bough
    const mossSpecs: Array<[number, number, number, number, number, number, number]> = [
      [1.26, 0.26, 0.02, 1.45, 0.92, 0.95, 0.4],
      [0.88, 0.16, 0.06, 1.28, 0.85, 0.88, 1.7],
      [0.44, 0.095, 0.04, 1.05, 0.78, 0.82, 3.1],
      [-0.08, 0.065, 0.0, 0.92, 0.7, 0.75, 4.9],
      [-0.42, 0.105, -0.03, 0.68, 0.6, 0.65, 6.2],
    ];
    for (const [mx, my, mz, sx, sy, sz, seed] of mossSpecs) {
      const mGeo = this.trackGeo(buildMossPadGeometry(seed, isMobile ? 8 : 11));
      const m = new THREE.Mesh(mGeo, mossMat);
      m.position.set(mx, my, mz);
      m.scale.set(sx, sy, sz);
      m.rotation.z = -0.11 + (seed % 0.1);
      this.branchGroup.add(m);
    }

    // Delicate hanging lichen wisps underneath the thick right bough
    const wispGeo = this.trackGeo(new THREE.ConeGeometry(0.024, 0.16, 5));
    wispGeo.rotateX(Math.PI);
    const wispCoords: Array<[number, number, number, number]> = [
      [1.16, 0.06, 0.02, 1.0],
      [1.08, 0.04, 0.05, 0.76],
      [0.64, -0.03, 0.04, 0.82],
    ];
    for (const [wx, wy, wz, sc] of wispCoords) {
      const wisp = new THREE.Mesh(wispGeo, lichenMat);
      wisp.position.set(wx, wy, wz);
      wisp.scale.setScalar(sc);
      this.branchGroup.add(wisp);
    }

    // Charming dangling oak acorn near the lower twig fork
    const acornGroup = new THREE.Group();
    acornGroup.position.set(0.56, -0.165, -0.115);
    const stemGeo = this.trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 5));
    const stem = new THREE.Mesh(stemGeo, barkMat);
    stem.position.y = -0.03;
    acornGroup.add(stem);
    const nutGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
    const nut = new THREE.Mesh(nutGeo, acornNutMat);
    nut.scale.set(0.86, 1.18, 0.86);
    nut.position.y = -0.095;
    acornGroup.add(nut);
    const capGeo = this.trackGeo(new THREE.SphereGeometry(0.039, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const cap = new THREE.Mesh(capGeo, acornCapMat);
    cap.position.y = -0.072;
    acornGroup.add(cap);
    this.branchGroup.add(acornGroup);

    // Rich botanical rosettes of curved veined oak leaves (reusing cached leaf textures!)
    const leafGeo = this.trackGeo(buildCurvedLeafGeometry());
    const clusterDefs: Array<{
      pos: [number, number, number];
      phase: number;
      leaves: Array<[number, number, number, number, number]>;
    }> = [
      // Main branch tip rosette
      {
        pos: [-0.66, 0.145, -0.07],
        phase: 0.4,
        leaves: [
          [0.18, Math.PI * 0.92, 0.25, 1.05, 0],
          [-0.22, Math.PI * 0.72, -0.3, 0.92, 1],
          [0.25, -Math.PI * 0.78, -0.45, 0.86, 2],
          [-0.14, Math.PI * 1.12, 0.4, 0.78, 1],
        ],
      },
      // Upper rising spur rosette
      {
        pos: [-0.42, 0.265, 0.068],
        phase: 1.3,
        leaves: [
          [-0.2, Math.PI * 0.7, 0.55, 0.9, 2],
          [0.15, Math.PI * 0.45, 0.25, 0.82, 0],
          [0.32, Math.PI * 1.05, -0.25, 0.75, 1],
        ],
      },
      // Upper main fork twig rosette
      {
        pos: [0.05, 0.425, -0.175],
        phase: 2.1,
        leaves: [
          [-0.16, Math.PI * 0.85, 0.3, 1.02, 1],
          [0.24, Math.PI * 0.55, -0.22, 0.92, 2],
          [-0.28, -Math.PI * 0.85, 0.15, 0.88, 0],
          [0.12, Math.PI * 0.22, 0.42, 0.76, 1],
        ],
      },
      // Mid-upper twig accent leaves
      {
        pos: [0.32, 0.325, -0.11],
        phase: 2.9,
        leaves: [
          [0.22, Math.PI * 0.42, 0.38, 0.88, 0],
          [-0.25, Math.PI * 1.15, 0.18, 0.84, 2],
          [0.14, -Math.PI * 0.4, -0.2, 0.74, 1],
        ],
      },
      // Lower trailing twig rosette
      {
        pos: [0.39, -0.215, -0.145],
        phase: 3.7,
        leaves: [
          [0.2, Math.PI * 0.88, -0.35, 0.95, 1],
          [-0.18, Math.PI * 0.58, -0.62, 0.85, 0],
          [0.28, -Math.PI * 0.65, -0.18, 0.78, 2],
        ],
      },
      // Right-shoulder canopy frame leaves
      {
        pos: [1.05, 0.21, 0.1],
        phase: 4.5,
        leaves: [
          [-0.18, -Math.PI * 0.35, 0.32, 1.04, 0],
          [0.28, Math.PI * 0.25, 0.55, 0.94, 1],
          [0.08, Math.PI * 0.72, -0.18, 0.82, 2],
        ],
      },
    ];

    for (const def of clusterDefs) {
      const pivot = new THREE.Group();
      pivot.position.set(def.pos[0], def.pos[1], def.pos[2]);
      for (const [rx, ry, rz, sc, matIdx] of def.leaves) {
        const leaf = new THREE.Mesh(leafGeo, leafMatPalette[matIdx]);
        leaf.rotation.set(rx, ry, rz);
        leaf.scale.setScalar(sc);
        pivot.add(leaf);
      }
      this.branchGroup.add(pivot);
      this.leafClusters.push({
        pivot,
        phase: def.phase,
        baseRx: 0,
        baseRy: 0,
        baseRz: 0,
      });
    }

    // === 1B. Permanent Close-Up Sculpted Oak Branches framing the LEFT edge ===
    const leftBarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.barkMap,
        bumpMap: tex.barkBump,
        bumpScale: isMobile ? 0.032 : 0.048,
        roughnessMap: tex.barkRough,
        roughness: 0.94,
        metalness: 0.0,
      })
    );
    const addLeftTwig = (
      pts: THREE.Vector3[],
      rStart: number,
      rEnd: number,
      tSegs: number,
      rSegs: number,
      seed: number,
      amp = 0.08
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      this.leftBranchGroup.add(
        new THREE.Mesh(
          this.trackGeo(buildTaperedBranchGeometry(curve, rStart, rEnd, tSegs, rSegs, seed, amp)),
          leftBarkMat
        )
      );
    };

    // Main upper-left gnarled oak bough tapering all the way to a slender whip-tip
    const leftMainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.4, 0.44, 0.08),
      new THREE.Vector3(-0.78, 0.27, 0.14),
      new THREE.Vector3(-0.24, 0.11, 0.09),
      new THREE.Vector3(0.22, -0.02, 0.02),
      new THREE.Vector3(0.56, -0.08, -0.05),
      new THREE.Vector3(0.84, -0.05, -0.1),
    ]);
    addLeftTwig(
      [
        new THREE.Vector3(-1.4, 0.44, 0.08),
        new THREE.Vector3(-0.78, 0.27, 0.14),
        new THREE.Vector3(-0.24, 0.11, 0.09),
        new THREE.Vector3(0.22, -0.02, 0.02),
        new THREE.Vector3(0.56, -0.08, -0.05),
        new THREE.Vector3(0.84, -0.05, -0.1),
      ],
      0.145,
      0.005,
      isMobile ? 24 : 36,
      isMobile ? 8 : 13,
      4.2,
      0.1
    );

    // Fine outer extension fork splitting gently down-right from main bough
    addLeftTwig(
      [
        new THREE.Vector3(0.24, -0.025, 0.02),
        new THREE.Vector3(0.46, -0.14, -0.02),
        new THREE.Vector3(0.68, -0.22, -0.07),
      ],
      0.024,
      0.0035,
      12,
      6,
      5.1,
      0.07
    );

    // Delicate rising tip shoot near main bough end
    const leftTipShootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.42, -0.055, -0.02),
      new THREE.Vector3(0.58, 0.08, -0.07),
      new THREE.Vector3(0.7, 0.18, -0.11),
    ]);
    addLeftTwig(
      [
        new THREE.Vector3(0.42, -0.055, -0.02),
        new THREE.Vector3(0.58, 0.08, -0.07),
        new THREE.Vector3(0.7, 0.18, -0.11),
      ],
      0.017,
      0.003,
      10,
      5,
      6.1,
      0.06
    );

    // Upper sweeping primary fork framing top-left corner
    const leftUpperForkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, 0.21, 0.12),
      new THREE.Vector3(-0.3, 0.39, 0.03),
      new THREE.Vector3(-0.02, 0.54, -0.06),
      new THREE.Vector3(0.26, 0.62, -0.13),
    ]);
    addLeftTwig(
      [
        new THREE.Vector3(-0.56, 0.21, 0.12),
        new THREE.Vector3(-0.3, 0.39, 0.03),
        new THREE.Vector3(-0.02, 0.54, -0.06),
        new THREE.Vector3(0.26, 0.62, -0.13),
      ],
      0.052,
      0.0045,
      isMobile ? 16 : 22,
      isMobile ? 6 : 9,
      6.8,
      0.08
    );

    // Secondary tertiary twigs branching off the upper fork
    addLeftTwig(
      [
        new THREE.Vector3(-0.18, 0.45, -0.01),
        new THREE.Vector3(-0.12, 0.66, -0.06),
        new THREE.Vector3(-0.02, 0.8, -0.11),
      ],
      0.021,
      0.003,
      11,
      5,
      7.4,
      0.06
    );
    const leftUpperHorizCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.53, -0.06),
      new THREE.Vector3(0.22, 0.46, -0.11),
      new THREE.Vector3(0.4, 0.42, -0.15),
    ]);
    addLeftTwig(
      [
        new THREE.Vector3(0.0, 0.53, -0.06),
        new THREE.Vector3(0.22, 0.46, -0.11),
        new THREE.Vector3(0.4, 0.42, -0.15),
      ],
      0.018,
      0.003,
      10,
      5,
      8.0,
      0.06
    );

    // Rising shoulder sprout closer to left border for layered depth
    addLeftTwig(
      [
        new THREE.Vector3(-0.92, 0.31, 0.13),
        new THREE.Vector3(-0.78, 0.54, 0.06),
        new THREE.Vector3(-0.62, 0.72, -0.02),
      ],
      0.032,
      0.004,
      12,
      6,
      8.7,
      0.07
    );

    // Graceful drooping twig carrying twin acorns on close-up left limb
    addLeftTwig(
      [
        new THREE.Vector3(-0.28, 0.12, 0.09),
        new THREE.Vector3(-0.1, -0.1, 0.04),
        new THREE.Vector3(0.1, -0.25, -0.02),
        new THREE.Vector3(0.28, -0.31, -0.07),
      ],
      0.034,
      0.0035,
      14,
      7,
      9.1,
      0.07
    );
    addLeftTwig(
      [
        new THREE.Vector3(-0.1, -0.1, 0.04),
        new THREE.Vector3(-0.24, -0.22, 0.01),
        new THREE.Vector3(-0.34, -0.31, -0.03),
      ],
      0.016,
      0.003,
      9,
      5,
      9.9,
      0.06
    );

    // Slender lower mid-left close-up branching sprig peeking in from the left margin
    const leftLowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.38, -0.58, 0.1),
      new THREE.Vector3(-0.88, -0.51, 0.06),
      new THREE.Vector3(-0.46, -0.41, 0.01),
      new THREE.Vector3(-0.1, -0.35, -0.04),
      new THREE.Vector3(0.22, -0.34, -0.08),
    ]);
    addLeftTwig(
      [
        new THREE.Vector3(-1.38, -0.58, 0.1),
        new THREE.Vector3(-0.88, -0.51, 0.06),
        new THREE.Vector3(-0.46, -0.41, 0.01),
        new THREE.Vector3(-0.1, -0.35, -0.04),
        new THREE.Vector3(0.22, -0.34, -0.08),
      ],
      0.068,
      0.004,
      isMobile ? 16 : 24,
      isMobile ? 7 : 10,
      11.4,
      0.09
    );
    // Rising & drooping forks off the lower sprig so it branches gracefully too
    addLeftTwig(
      [
        new THREE.Vector3(-0.56, -0.43, 0.03),
        new THREE.Vector3(-0.42, -0.28, -0.02),
        new THREE.Vector3(-0.24, -0.19, -0.07),
      ],
      0.02,
      0.003,
      10,
      5,
      12.2,
      0.06
    );
    addLeftTwig(
      [
        new THREE.Vector3(-0.38, -0.39, 0.01),
        new THREE.Vector3(-0.2, -0.53, -0.03),
        new THREE.Vector3(0.02, -0.62, -0.07),
      ],
      0.018,
      0.003,
      10,
      5,
      13.1,
      0.06
    );

    // Sculpted close-up bark collar burl on thick left shoulder
    addLeftTwig(
      [
        new THREE.Vector3(-0.78, 0.19, 0.15),
        new THREE.Vector3(-0.69, 0.08, 0.22),
      ],
      0.048,
      0.024,
      6,
      8,
      3.2,
      0.13
    );

    // Plush close-up moss cushions crowning the left bough & lower sprig
    const leftMossSpecs: Array<[number, number, number, number, number, number, number]> = [
      [-0.84, 0.34, 0.13, 1.5, 0.94, 1.0, 2.2],
      [-0.36, 0.19, 0.09, 1.18, 0.82, 0.9, 5.4],
      [0.06, 0.06, 0.04, 0.84, 0.65, 0.74, 7.6],
      [-0.72, -0.44, 0.06, 0.98, 0.64, 0.74, 8.9],
    ];
    for (const [mx, my, mz, sx, sy, sz, seed] of leftMossSpecs) {
      const mGeo = this.trackGeo(buildMossPadGeometry(seed, isMobile ? 8 : 12));
      const m = new THREE.Mesh(mGeo, mossMat);
      m.position.set(mx, my, mz);
      m.scale.set(sx, sy, sz);
      m.rotation.z = -0.18 + (seed % 0.08);
      this.leftBranchGroup.add(m);
    }

    // Hanging pale-sage lichen wisps under the close-up left limb
    const leftWispCoords: Array<[number, number, number, number]> = [
      [-0.64, 0.11, 0.12, 1.14],
      [-0.54, 0.08, 0.14, 0.86],
      [-0.14, -0.02, 0.05, 0.88],
      [-0.76, -0.58, 0.07, 0.82],
    ];
    for (const [wx, wy, wz, sc] of leftWispCoords) {
      const wisp = new THREE.Mesh(wispGeo, lichenMat);
      wisp.position.set(wx, wy, wz);
      wisp.scale.setScalar(sc);
      this.leftBranchGroup.add(wisp);
    }

    // Twin dangling oak acorns on the close-up left drooping twig
    for (const [ax, ay, az, rotZ] of [
      [-0.1, -0.1, 0.04, 0.1],
      [-0.02, -0.16, 0.025, -0.14],
    ] as Array<[number, number, number, number]>) {
      const ag = new THREE.Group();
      ag.position.set(ax, ay, az);
      ag.rotation.z = rotZ;
      const st = new THREE.Mesh(stemGeo, leftBarkMat);
      st.position.y = -0.03;
      ag.add(st);
      const nt = new THREE.Mesh(nutGeo, acornNutMat);
      nt.scale.set(0.9, 1.2, 0.9);
      nt.position.y = -0.095;
      ag.add(nt);
      const cp = new THREE.Mesh(capGeo, acornCapMat);
      cp.scale.setScalar(1.04);
      cp.position.y = -0.072;
      ag.add(cp);
      this.leftBranchGroup.add(ag);
    }

    // Lush botanical veined oak leaf rosettes across every left branch fork & slender twig tip
    const leftClusterDefs: Array<{
      pos: [number, number, number];
      phase: number;
      leaves: Array<[number, number, number, number, number]>;
    }> = [
      // Main bough slender tip rosette
      {
        pos: [0.8, -0.05, -0.1],
        phase: 0.6,
        leaves: [
          [0.14, 0.08, -0.18, 1.05, 0],
          [-0.22, -0.28, 0.38, 0.94, 1],
          [0.24, 0.42, -0.48, 0.88, 2],
          [-0.16, 0.65, 0.14, 0.82, 1],
          [0.12, -0.58, -0.22, 0.78, 0],
        ],
      },
      // Lower outer extension twig tip
      {
        pos: [0.64, -0.21, -0.07],
        phase: 1.2,
        leaves: [
          [0.18, 0.16, -0.34, 0.96, 1],
          [-0.18, -0.36, -0.12, 0.88, 0],
          [0.22, 0.52, -0.54, 0.8, 2],
          [-0.12, 0.8, -0.18, 0.74, 1],
        ],
      },
      // Rising outer tip shoot
      {
        pos: [0.68, 0.17, -0.11],
        phase: 1.7,
        leaves: [
          [-0.2, 0.22, 0.36, 0.92, 2],
          [0.16, -0.28, 0.52, 0.84, 0],
          [-0.14, 0.72, 0.18, 0.78, 1],
          [0.2, -0.62, 0.26, 0.72, 2],
        ],
      },
      // Upper fork main tip
      {
        pos: [0.24, 0.61, -0.13],
        phase: 2.3,
        leaves: [
          [-0.16, 0.22, 0.28, 1.06, 1],
          [0.24, -0.32, 0.18, 0.96, 0],
          [-0.24, 0.72, -0.16, 0.88, 2],
          [0.12, -0.66, 0.32, 0.82, 1],
          [-0.1, 0.42, 0.64, 0.78, 0],
        ],
      },
      // Upper fork rising tertiary shoot
      {
        pos: [-0.03, 0.78, -0.11],
        phase: 2.8,
        leaves: [
          [-0.18, 0.34, 0.56, 0.98, 0],
          [0.22, -0.2, 0.42, 0.9, 2],
          [-0.16, 0.88, 0.28, 0.84, 1],
          [0.14, -0.65, 0.62, 0.78, 0],
        ],
      },
      // Upper fork horizontal tertiary shoot
      {
        pos: [0.38, 0.42, -0.15],
        phase: 3.1,
        leaves: [
          [0.14, 0.12, -0.2, 0.94, 2],
          [-0.22, -0.24, 0.28, 0.86, 1],
          [0.2, 0.56, -0.38, 0.8, 0],
          [-0.12, 0.85, 0.08, 0.74, 2],
        ],
      },
      // Rising left shoulder sprout
      {
        pos: [-0.62, 0.7, -0.02],
        phase: 3.6,
        leaves: [
          [-0.22, 0.36, 0.48, 1.08, 1],
          [0.18, -0.24, 0.62, 0.96, 0],
          [-0.14, 0.92, 0.34, 0.88, 2],
          [0.16, -0.78, 0.46, 0.82, 1],
        ],
      },
      // Drooping acorn twig tip
      {
        pos: [0.26, -0.3, -0.07],
        phase: 4.0,
        leaves: [
          [0.18, 0.18, -0.38, 0.94, 2],
          [-0.16, -0.38, -0.18, 0.86, 0],
          [0.26, 0.52, -0.58, 0.8, 1],
          [-0.14, 0.78, -0.28, 0.74, 2],
        ],
      },
      // Side shoot under acorn twig
      {
        pos: [-0.33, -0.3, -0.03],
        phase: 4.4,
        leaves: [
          [0.2, 0.62, -0.44, 0.88, 0],
          [-0.18, 0.24, -0.22, 0.82, 1],
          [0.22, -0.42, -0.52, 0.76, 2],
        ],
      },
      // Mid-upper bough crown lushness
      {
        pos: [-0.34, 0.22, 0.12],
        phase: 4.8,
        leaves: [
          [-0.24, 0.38, 0.52, 1.12, 1],
          [0.18, -0.22, 0.34, 1.02, 2],
          [0.12, 0.86, -0.18, 0.92, 0],
          [-0.18, -0.62, 0.28, 0.86, 1],
        ],
      },
      // Lower mid-left sprig main tip
      {
        pos: [0.2, -0.34, -0.08],
        phase: 5.2,
        leaves: [
          [-0.12, 0.14, 0.12, 1.02, 0],
          [0.22, -0.24, -0.28, 0.92, 1],
          [-0.2, 0.48, 0.38, 0.86, 2],
          [0.14, 0.78, -0.12, 0.8, 1],
        ],
      },
      // Lower sprig rising & drooping fork tips
      {
        pos: [-0.24, -0.19, -0.07],
        phase: 5.6,
        leaves: [
          [-0.18, 0.26, 0.44, 0.92, 1],
          [0.2, -0.32, 0.22, 0.84, 2],
          [-0.12, 0.72, 0.16, 0.78, 0],
        ],
      },
      {
        pos: [0.02, -0.61, -0.07],
        phase: 6.0,
        leaves: [
          [0.16, 0.18, -0.34, 0.94, 2],
          [-0.2, -0.28, -0.14, 0.86, 0],
          [0.24, 0.56, -0.48, 0.78, 1],
        ],
      },
      // Dense left-border canopy backing leaves
      {
        pos: [-0.74, 0.3, 0.14],
        phase: 6.4,
        leaves: [
          [-0.22, 0.32, 0.48, 1.16, 0],
          [0.18, -0.26, 0.36, 1.04, 1],
          [0.14, 0.92, -0.12, 0.94, 2],
          [-0.16, -0.58, 0.42, 0.88, 0],
        ],
      },
    ];
    for (const def of leftClusterDefs) {
      const pivot = new THREE.Group();
      pivot.position.set(def.pos[0], def.pos[1], def.pos[2]);
      for (const [rx, ry, rz, sc, matIdx] of def.leaves) {
        const leaf = new THREE.Mesh(leafGeo, leafMatPalette[matIdx]);
        leaf.rotation.set(rx, ry, rz);
        leaf.scale.setScalar(sc);
        pivot.add(leaf);
      }
      this.leftBranchGroup.add(pivot);
      this.leftLeafClusters.push({
        pivot,
        phase: def.phase,
        baseRx: 0,
        baseRy: 0,
        baseRz: 0,
      });
    }
    // Compute exact bark-top perch coordinates on both close-up left oak branches
    const upperU = 0.54;
    const upperR = THREE.MathUtils.lerp(0.145, 0.005, upperU);
    leftMainCurve.getPointAt(upperU, this.leftUpperPerchPos);
    this.leftUpperPerchPos.y += upperR * 0.78;
    const lowerU = 0.52;
    const lowerR = THREE.MathUtils.lerp(0.068, 0.004, lowerU);
    leftLowerCurve.getPointAt(lowerU, this.leftLowerPerchPos);
    this.leftLowerPerchPos.y += lowerR * 0.78;

    // Procedural garden spider that emerges after 5 minutes of play and spins an orb web
    this.spiderWeb = new BranchSpiderWeb(
      {
        mainCurve: leftMainCurve,
        upperForkCurve: leftUpperForkCurve,
        upperHorizCurve: leftUpperHorizCurve,
        tipShootCurve: leftTipShootCurve,
      },
      isMobile
    );
    this.leftBranchGroup.add(this.spiderWeb.group);

    this.leftAnchorGroup.add(this.leftBranchGroup);
    this.leftAnchorGroup.visible = true;
    scene.add(this.leftAnchorGroup);

    // === 1b. Marching wood ants crawling across the close-up oak branches ===
    const antBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e110c,
        roughness: 0.34,
        metalness: 0.12,
      })
    );
    const antThoraxMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4f2114,
        roughness: 0.42,
        metalness: 0.08,
      })
    );
    const gasterGeo = this.trackGeo(new THREE.SphereGeometry(0.0115, 8, 6));
    const thoraxGeo = this.trackGeo(new THREE.SphereGeometry(0.0072, 7, 5));
    const antHeadGeo = this.trackGeo(new THREE.SphereGeometry(0.0082, 7, 5));
    const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.0014, 0.0009, 0.022, 4));
    const antFeelGeo = this.trackGeo(new THREE.CylinderGeometry(0.0009, 0.0006, 0.016, 4));

    const spawnBranchAnt = (
      parent: THREE.Group,
      curve: THREE.CatmullRomCurve3,
      rStart: number,
      rEnd: number,
      u: number,
      uMin: number,
      uMax: number,
      dir: 1 | -1,
      speed: number,
      radialOffset: number,
      scale: number,
      legPhase: number
    ) => {
      const group = new THREE.Group();
      const gaster = new THREE.Mesh(gasterGeo, antBodyMat);
      gaster.scale.set(0.85, 0.78, 1.38);
      gaster.position.set(0, 0.009, -0.018);
      group.add(gaster);

      const thorax = new THREE.Mesh(thoraxGeo, antThoraxMat);
      thorax.scale.set(0.76, 0.76, 1.25);
      thorax.position.set(0, 0.0085, 0.0);
      group.add(thorax);

      const head = new THREE.Mesh(antHeadGeo, antBodyMat);
      head.scale.set(0.92, 0.84, 1.05);
      head.position.set(0, 0.010, 0.0155);
      group.add(head);

      // Pair of arched antennae
      const antennae = new THREE.Group();
      antennae.position.set(0, 0.013, 0.021);
      for (const s of [-1, 1] as const) {
        const feeler = new THREE.Mesh(antFeelGeo, antBodyMat);
        feeler.position.set(s * 0.0045, 0.004, 0.006);
        feeler.rotation.set(0.95, s * 0.35, -s * 0.32);
        antennae.add(feeler);
      }
      group.add(antennae);

      // Alternating tripod-gait leg sets (3 legs per group)
      const legsA = new THREE.Group();
      const legsB = new THREE.Group();
      const legSpecs: Array<[number, number, number, 'A' | 'B']> = [
        [-1, 0.008, 0.38, 'A'],
        [1, 0.008, 0.38, 'B'],
        [-1, 0.0, 0.0, 'B'],
        [1, 0.0, 0.0, 'A'],
        [-1, -0.008, -0.4, 'A'],
        [1, -0.008, -0.4, 'B'],
      ];
      for (const [side, lz, yaw, set] of legSpecs) {
        const leg = new THREE.Mesh(legGeo, antBodyMat);
        leg.position.set(side * 0.0085, 0.005, lz);
        leg.rotation.set(0, side * yaw, side * 0.92);
        if (set === 'A') legsA.add(leg);
        else legsB.add(leg);
      }
      group.add(legsA, legsB);
      group.scale.setScalar(scale);
      parent.add(group);

      this.branchAnts.push({
        group,
        legsA,
        legsB,
        antennae,
        curve,
        rStart,
        rEnd,
        u,
        uMin,
        uMax,
        speed,
        dir,
        radialOffset,
        legPhase,
        pauseTimer: 0,
      });
    };

    // 6 ants marching out & back along the close-up left upper oak bough
    spawnBranchAnt(this.leftBranchGroup, leftMainCurve, 0.145, 0.005, 0.14, 0.06, 0.86, 1, 0.072, 0.08, 1.05, 0.0);
    spawnBranchAnt(this.leftBranchGroup, leftMainCurve, 0.145, 0.005, 0.28, 0.06, 0.86, 1, 0.068, -0.14, 0.96, 1.1);
    spawnBranchAnt(this.leftBranchGroup, leftMainCurve, 0.145, 0.005, 0.48, 0.06, 0.86, -1, 0.082, 0.22, 1.0, 2.3);
    spawnBranchAnt(this.leftBranchGroup, leftMainCurve, 0.145, 0.005, 0.63, 0.06, 0.86, 1, 0.064, -0.05, 0.92, 3.5);
    spawnBranchAnt(this.leftBranchGroup, leftMainCurve, 0.145, 0.005, 0.78, 0.06, 0.86, -1, 0.076, 0.16, 1.02, 4.7);
    spawnBranchAnt(this.leftBranchGroup, leftMainCurve, 0.145, 0.005, 0.36, 0.06, 0.86, -1, 0.061, -0.26, 0.9, 5.4);

    // 3 ants exploring the close-up left lower sprig
    spawnBranchAnt(this.leftBranchGroup, leftLowerCurve, 0.068, 0.004, 0.18, 0.08, 0.88, 1, 0.086, 0.1, 0.92, 0.8);
    spawnBranchAnt(this.leftBranchGroup, leftLowerCurve, 0.068, 0.004, 0.56, 0.08, 0.88, -1, 0.094, -0.18, 0.88, 2.9);
    spawnBranchAnt(this.leftBranchGroup, leftLowerCurve, 0.068, 0.004, 0.76, 0.08, 0.88, 1, 0.078, 0.24, 0.84, 4.1);

    // 2 ants crawling along the close-up right cuckoo oak branch
    spawnBranchAnt(this.branchGroup, mainCurve, 0.125, 0.018, 0.22, 0.1, 0.84, 1, 0.066, 0.12, 1.0, 1.5);
    spawnBranchAnt(this.branchGroup, mainCurve, 0.125, 0.018, 0.66, 0.1, 0.84, -1, 0.074, -0.16, 0.95, 3.8);

    // === 2. Articulated Sculpted European Cuckoo (Cuculus canorus) ===
    const slateMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.slateMap,
        bumpMap: tex.slateBump,
        bumpScale: isMobile ? 0.008 : 0.015,
        roughness: 0.64,
        metalness: 0.02,
      })
    );
    const ashThroatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb2b3b0,
        bumpMap: tex.slateBump,
        bumpScale: isMobile ? 0.006 : 0.011,
        roughness: 0.78,
        metalness: 0.0,
      })
    );
    const darkSlateMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8e908e,
        map: tex.slateMap,
        bumpMap: tex.slateBump,
        bumpScale: isMobile ? 0.009 : 0.017,
        roughness: 0.68,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );
    const primaryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x52514e,
        bumpMap: tex.slateBump,
        bumpScale: 0.012,
        roughness: 0.72,
        side: THREE.DoubleSide,
      })
    );
    const tailMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.tailMap,
        bumpMap: tex.slateBump,
        bumpScale: 0.01,
        roughness: 0.7,
        side: THREE.DoubleSide,
      })
    );
    const rachisMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3a3936, roughness: 0.48 })
    );
    const bellyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.bellyMap,
        bumpMap: tex.slateBump,
        bumpScale: 0.008,
        roughness: 0.88,
      })
    );
    const beakBaseMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9e8f64, roughness: 0.4, metalness: 0.02 })
    );
    const beakTipMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x423a32, roughness: 0.32, metalness: 0.04 })
    );
    const gapeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc29e5e, roughness: 0.46 })
    );
    const mouthMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xa86459, roughness: 0.68 })
    );
    const eyelidMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5f6262, roughness: 0.74 })
    );
    const eyeRingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4b566, roughness: 0.44 })
    );
    const irisMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xbe924a, roughness: 0.18, metalness: 0.04 })
    );
    const eyePupilMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x101012 })
    );
    const glintMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const footMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb89658, roughness: 0.56 })
    );
    const clawMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3a322a, roughness: 0.38 })
    );

    const birdSegs = isMobile ? 14 : 22;
    this.birdGroup.position.copy(this.perchPos);
    this.birdGroup.rotation.set(0, this.perchYaw, 0);

    // Streamlined Lathe-sculpted slate torso tilted in alert perched posture
    const torsoGeo = this.trackGeo(buildCuckooBodyGeometry(birdSegs));
    const torso = new THREE.Mesh(torsoGeo, slateMat);
    torso.position.set(0, 0.122, 0.01);
    torso.rotation.x = -0.34;
    this.birdGroup.add(torso);

    // Sculpted dorsal mantle cape flowing over shoulders down onto the rump
    const mantleGeo = this.trackGeo(buildCuckooMantleGeometry(birdSegs));
    const mantle = new THREE.Mesh(mantleGeo, darkSlateMat);
    mantle.position.set(0, 0.129, -0.01);
    mantle.rotation.x = -0.34;
    this.birdGroup.add(mantle);

    // Soft contoured cream-and-charcoal barred breast & belly tucked sleekly along torso
    const bellyGeo = this.trackGeo(buildCuckooBellyGeometry(birdSegs));
    this.bellyMesh = new THREE.Mesh(bellyGeo, bellyMat);
    this.bellyMesh.position.set(0, 0.112, 0.018);
    this.bellyMesh.rotation.x = -0.34;
    this.birdGroup.add(this.bellyMesh);

    // White barred vent + 3 soft layered under-tail covert feathers
    const ventGeo = this.trackGeo(new THREE.SphereGeometry(0.048, 10, 8));
    const vent = new THREE.Mesh(ventGeo, bellyMat);
    vent.position.set(0, 0.092, -0.155);
    vent.scale.set(0.56, 0.42, 1.24);
    this.birdGroup.add(vent);

    const upperCovertGeo = this.trackGeo(buildCovertShellGeometry(0.16, 0.042, 0.012));
    for (const [cx, cy, ry] of [
      [0.0, 0.116, 0.0],
      [-0.016, 0.11, 0.14],
      [0.016, 0.11, -0.14],
    ] as Array<[number, number, number]>) {
      const uc = new THREE.Mesh(upperCovertGeo, darkSlateMat);
      uc.position.set(cx, cy, -0.145);
      uc.rotation.set(0.24, ry, 0);
      this.birdGroup.add(uc);
      const lc = new THREE.Mesh(upperCovertGeo, bellyMat);
      lc.position.set(cx * 0.85, cy - 0.036, -0.15);
      lc.rotation.set(0.12, ry * 0.85, 0);
      lc.scale.set(0.84, 1.0, 0.78);
      this.birdGroup.add(lc);
    }

    // Tapered sculptural neck-mantle + authentic pale ash-grey throat bib (puffs on every call)
    this.throatPivot.position.set(0, 0.194, 0.128);
    const neckGeo = this.trackGeo(buildCuckooNeckGeometry(birdSegs));
    const neck = new THREE.Mesh(neckGeo, slateMat);
    neck.rotation.x = 0.22;
    this.throatPivot.add(neck);

    const throatBibGeo = this.trackGeo(new THREE.SphereGeometry(0.05, 12, 10));
    const throatBib = new THREE.Mesh(throatBibGeo, ashThroatMat);
    throatBib.position.set(0, -0.008, 0.022);
    throatBib.scale.set(0.58, 0.86, 0.42);
    this.throatPivot.add(throatBib);
    this.birdGroup.add(this.throatPivot);

    // Feathered thigh cuffs + scaled tarsus legs + authentic zygodactyl toes (2 forward, 2 back!)
    const thighGeo = this.trackGeo(new THREE.ConeGeometry(0.026, 0.068, 8));
    const tarsusGeo = this.trackGeo(new THREE.CylinderGeometry(0.0085, 0.01, 0.068, 6));
    const toeFwdGeo = this.trackGeo(
      buildTaperedBranchGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, -0.008, 0.032),
          new THREE.Vector3(0, -0.032, 0.056),
        ]),
        0.0075,
        0.0038,
        5,
        5,
        0.5,
        0.0
      )
    );
    const toeBackGeo = this.trackGeo(
      buildTaperedBranchGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, -0.008, -0.028),
          new THREE.Vector3(0, -0.032, -0.048),
        ]),
        0.007,
        0.0036,
        5,
        5,
        1.1,
        0.0
      )
    );
    const clawGeo = this.trackGeo(new THREE.ConeGeometry(0.004, 0.02, 5));

    for (const sx of [-1, 1]) {
      const legGroup = new THREE.Group();
      legGroup.position.set(sx * 0.026, 0.06, 0.008);

      const thigh = new THREE.Mesh(thighGeo, bellyMat);
      thigh.position.set(0, -0.01, 0);
      thigh.rotation.x = Math.PI;
      legGroup.add(thigh);

      const tarsus = new THREE.Mesh(tarsusGeo, footMat);
      tarsus.position.set(0, -0.048, 0.004);
      tarsus.rotation.x = 0.14;
      legGroup.add(tarsus);

      // Foot hub resting right on the curved mossy bark top
      const footHub = new THREE.Group();
      footHub.position.set(0, -0.072, 0.009);
      for (const yaw of [-0.32, 0.24]) {
        const toe = new THREE.Mesh(toeFwdGeo, footMat);
        toe.rotation.y = yaw * sx;
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(0, -0.039, 0.059);
        claw.rotation.x = 2.4;
        toe.add(claw);
        footHub.add(toe);
      }
      for (const yaw of [-0.28, 0.28]) {
        const toe = new THREE.Mesh(toeBackGeo, footMat);
        toe.rotation.y = yaw * sx;
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(0, -0.038, -0.052);
        claw.rotation.x = -2.4;
        toe.add(claw);
        footHub.add(toe);
      }
      legGroup.add(footHub);
      this.birdGroup.add(legGroup);
    }

    // Sculpted head with smooth crown, lore bridge, auricular cheeks, eyelids & two-tone bill
    this.headPivot.position.set(0, 0.246, 0.168);
    const headGeo = this.trackGeo(buildCuckooHeadGeometry(birdSegs));
    const head = new THREE.Mesh(headGeo, slateMat);
    head.rotation.x = -0.06;
    this.headPivot.add(head);

    // Soft raised forehead lore + subtle pale cheek auricular tufts
    const loreGeo = this.trackGeo(new THREE.SphereGeometry(0.026, 10, 7));
    const lore = new THREE.Mesh(loreGeo, slateMat);
    lore.position.set(0, 0.009, 0.084);
    lore.scale.set(0.84, 0.62, 1.24);
    this.headPivot.add(lore);

    const cheekGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 8, 6));
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, ashThroatMat);
      cheek.position.set(sx * 0.035, -0.012, 0.018);
      cheek.scale.set(0.44, 0.58, 1.05);
      this.headPivot.add(cheek);
    }

    // Layered expressive eyes: dark feathered eyelid rim -> golden eye-ring -> amber iris -> pupil -> glint
    const eyelidGeo = this.trackGeo(new THREE.TorusGeometry(0.0225, 0.0036, 6, 16));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.0185, 0.0044, 8, 16));
    const irisGeo = this.trackGeo(new THREE.SphereGeometry(0.0148, 10, 8));
    const pupilGeo = this.trackGeo(new THREE.SphereGeometry(0.0098, 8, 6));
    const glintGeo = this.trackGeo(new THREE.SphereGeometry(0.0034, 6, 5));
    for (const sx of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(sx * 0.048, 0.016, 0.036);
      eyeGroup.rotation.y = sx * Math.PI * 0.34;

      const lid = new THREE.Mesh(eyelidGeo, eyelidMat);
      lid.position.z = -0.002;
      eyeGroup.add(lid);

      eyeGroup.add(new THREE.Mesh(ringGeo, eyeRingMat));
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.z = 0.002;
      iris.scale.set(1, 1, 0.56);
      eyeGroup.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, eyePupilMat);
      pupil.position.z = 0.0072;
      pupil.scale.set(1, 1, 0.5);
      eyeGroup.add(pupil);

      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(-sx * 0.0038, 0.0052, 0.012);
      eyeGroup.add(glint);

      this.headPivot.add(eyeGroup);
    }

    // Yellow-ochre fleshy gape flanges framing the mouth corners
    const gapeGeo = this.trackGeo(new THREE.SphereGeometry(0.019, 10, 7));
    const gape = new THREE.Mesh(gapeGeo, gapeMat);
    gape.position.set(0, -0.002, 0.096);
    gape.scale.set(1.02, 0.58, 0.98);
    this.headPivot.add(gape);

    // Two-tone curved hinged upper & lower mandibles + nostrils + inner coral tongue
    const upperGeo = this.trackGeo(buildCurvedBeakGeometry(true));
    const upperBaseGeo = this.trackGeo(new THREE.SphereGeometry(0.017, 8, 6));
    const nareGeo = this.trackGeo(new THREE.SphereGeometry(0.0038, 6, 5));
    this.beakUpper.position.set(0, 0.002, 0.094);
    this.beakUpper.add(new THREE.Mesh(upperGeo, beakTipMat));
    const uBase = new THREE.Mesh(upperBaseGeo, beakBaseMat);
    uBase.position.set(0, 0.004, 0.016);
    uBase.scale.set(0.96, 0.58, 1.52);
    this.beakUpper.add(uBase);
    for (const sx of [-1, 1]) {
      const nare = new THREE.Mesh(nareGeo, beakTipMat);
      nare.position.set(sx * 0.009, 0.009, 0.024);
      this.beakUpper.add(nare);
    }

    const lowerGeo = this.trackGeo(buildCurvedBeakGeometry(false));
    this.beakLower.position.set(0, -0.004, 0.094);
    this.beakLower.add(new THREE.Mesh(lowerGeo, beakTipMat));
    const lBase = new THREE.Mesh(upperBaseGeo, beakBaseMat);
    lBase.position.set(0, -0.004, 0.014);
    lBase.scale.set(0.88, 0.45, 1.35);
    this.beakLower.add(lBase);

    const tongueGeo = this.trackGeo(new THREE.ConeGeometry(0.009, 0.052, 6));
    tongueGeo.rotateX(Math.PI * 0.5);
    tongueGeo.scale(1.0, 0.45, 1.0);
    const tongue = new THREE.Mesh(tongueGeo, mouthMat);
    tongue.position.set(0, 0.002, 0.034);
    this.beakLower.add(tongue);

    this.headPivot.add(this.beakUpper, this.beakLower);
    this.birdGroup.add(this.headPivot);

    // Graduated 5-feather long slender spotted tail fan with raised 3D central rachis quill ridges
    this.tailPivot.position.set(0, 0.092, -0.195);
    const tailSpecs: Array<[number, number, number, number]> = [
      [0.0, 0.48, 0.044, 0.006],   // Central long slender rectrix
      [-0.014, 0.44, 0.04, 0.002],
      [0.014, 0.44, 0.04, 0.002],
      [-0.026, 0.385, 0.036, 0.0], // Outer shorter graduated feathers
      [0.026, 0.385, 0.036, 0.0],
    ];
    const rachisGeo = this.trackGeo(
      buildTaperedBranchGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.004, 0),
          new THREE.Vector3(0, -0.008, -0.2),
          new THREE.Vector3(0, -0.028, -0.39),
        ]),
        0.0036,
        0.0012,
        7,
        5,
        0.2,
        0.0
      )
    );
    for (const [tx, len, wid, ty] of tailSpecs) {
      const fGeo = this.trackGeo(buildFeatherBladeGeometry(len, wid, 0.028));
      const fMesh = new THREE.Mesh(fGeo, tailMat);
      fMesh.position.set(tx, ty, 0);
      fMesh.userData.baseYaw = -tx * 2.2;
      fMesh.rotation.y = fMesh.userData.baseYaw;
      fMesh.rotation.x = 0.24;
      const shaft = new THREE.Mesh(rachisGeo, rachisMat);
      shaft.scale.set(1, 1, len / 0.4);
      fMesh.add(shaft);
      this.tailPivot.add(fMesh);
      this.tailFeathers.push(fMesh);
    }
    this.birdGroup.add(this.tailPivot);

    // Multi-tiered anatomical wings folded tightly along sleek flanks (shoulder + 3 coverts + alula + 6 pointed primaries)
    const shoulderGeo = this.trackGeo(new THREE.SphereGeometry(0.058, 12, 10));
    const lesserCovertGeo = this.trackGeo(buildCovertShellGeometry(0.15, 0.064, 0.014));
    const medCovertGeo = this.trackGeo(buildCovertShellGeometry(0.2, 0.068, 0.018));
    const secCovertGeo = this.trackGeo(buildCovertShellGeometry(0.26, 0.064, 0.024));
    const alulaGeo = this.trackGeo(buildFeatherBladeGeometry(0.11, 0.021, 0.01));
    const primaryGeo = this.trackGeo(buildFeatherBladeGeometry(0.36, 0.035, 0.024));

    const buildWing = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx * 0.048, 0.14, 0.03);

      // Sleek shoulder scapular cushion hugging narrow flank
      const shoulder = new THREE.Mesh(shoulderGeo, slateMat);
      shoulder.scale.set(0.36, 0.54, 1.38);
      shoulder.position.set(sx * 0.008, -0.008, -0.042);
      shoulder.rotation.x = -0.22;
      pivot.add(shoulder);

      // Layered curved lesser & median wing coverts for real shingled silhouette
      const lesser = new THREE.Mesh(lesserCovertGeo, slateMat);
      lesser.position.set(sx * 0.011, 0.016, -0.006);
      lesser.rotation.set(-0.2, sx * 0.06, -sx * 0.2);
      pivot.add(lesser);

      const median = new THREE.Mesh(medCovertGeo, darkSlateMat);
      median.position.set(sx * 0.016, 0.01, -0.02);
      median.rotation.set(-0.24, sx * 0.09, -sx * 0.2);
      pivot.add(median);

      const covert = new THREE.Mesh(secCovertGeo, darkSlateMat);
      covert.position.set(sx * 0.017, 0.0, -0.038);
      covert.rotation.set(-0.26, sx * 0.11, -sx * 0.19);
      pivot.add(covert);

      // Crisp leading-edge alula feather tuft
      const alula = new THREE.Mesh(alulaGeo, primaryMat);
      alula.position.set(sx * 0.022, 0.01, -0.014);
      alula.rotation.set(-0.18, sx * 0.15, -sx * 0.3);
      pivot.add(alula);

      // 6 sleek falcon-like pointed primary flight feathers fanning cleanly toward the rump
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        const pBlade = new THREE.Mesh(primaryGeo, i < 2 ? darkSlateMat : primaryMat);
        const pLenScale = 0.74 + (1 - u) * 0.34;
        pBlade.scale.set(1.0, 1.0, pLenScale);
        pBlade.position.set(sx * (0.012 + u * 0.01), 0.006 - u * 0.024, -0.074 - u * 0.022);
        pBlade.rotation.set(-0.25 - u * 0.08, sx * (0.04 + u * 0.17), -sx * (0.12 + u * 0.13));
        pivot.add(pBlade);
      }

      this.birdGroup.add(pivot);
    };
    buildWing(this.wingLPivot, -1);
    buildWing(this.wingRPivot, 1);

    // Only the bird starts hidden; the mossy oak branches stay permanently visible!
    this.birdGroup.scale.setScalar(CuckooDirector.CUCKOO_SCALE);
    this.birdGroup.rotation.order = 'YXZ';
    this.birdGroup.visible = false;
    this.branchGroup.add(this.birdGroup);
    this.anchorGroup.add(this.branchGroup);
    this.anchorGroup.visible = true;
    scene.add(this.anchorGroup);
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
    this.anchorGroup.visible = visible;
    this.leftAnchorGroup.visible = visible;
  }

  private triggerVisit(calls: number): void {
    // Randomly choose between the right branch and either of the two left close-up oak branches
    const branchRoll = Math.random();
    if (branchRoll < 0.44) {
      this.activeBranch = 'right';
      this.perchPos.copy(this.rightPerchPos);
      this.perchYaw = this.rightPerchYaw;
      this.arriveStart.copy(this.rightArriveStart);
      this.departEnd.copy(this.rightDepartEnd);
      this.birdGroup.scale.setScalar(CuckooDirector.CUCKOO_SCALE);
      this.branchGroup.add(this.birdGroup);
    } else if (branchRoll < 0.78) {
      this.activeBranch = 'leftUpper';
      this.perchPos.copy(this.leftUpperPerchPos);
      this.perchYaw = this.leftPerchYaw;
      this.arriveStart.copy(this.leftArriveStart);
      this.departEnd.copy(this.leftDepartEnd);
      this.birdGroup.scale.setScalar(CuckooDirector.LEFT_CUCKOO_SCALE);
      this.leftBranchGroup.add(this.birdGroup);
    } else {
      this.activeBranch = 'leftLower';
      this.perchPos.copy(this.leftLowerPerchPos);
      this.perchYaw = this.leftPerchYaw;
      this.arriveStart.copy(this.leftArriveStart);
      this.departEnd.copy(this.leftDepartEnd);
      this.birdGroup.scale.setScalar(CuckooDirector.LEFT_CUCKOO_SCALE);
      this.leftBranchGroup.add(this.birdGroup);
    }

    // Randomly vary how long the cuckoo lingers on the branch (~3s brief up to ~44s peaceful stay!)
    const stayRoll = Math.random();
    if (stayRoll < 0.25) {
      this.lingerDuration = 2.8 + Math.random() * 3.8; // quick friendly stop
    } else if (stayRoll < 0.65) {
      this.lingerDuration = 7.0 + Math.random() * 11.0; // cozy medium visit
    } else {
      this.lingerDuration = 19.0 + Math.random() * 25.0; // long relaxed perch watching the game
    }

    this.lookSwitchTimer = 1.6 + Math.random() * 2.4;
    this.lookTargetOffset = 0;
    this.hopCooldown = 4.0 + Math.random() * 5.0;
    this.idleHopAnim = 0;

    this.callsRemaining = Math.max(1, calls);
    this.callTimer = 0.14;
    this.activeCallAnim = 0;
    this.phase = 'arrive';
    this.phaseTimer = 0;
    this.birdGroup.visible = true;
  }

  /** Checks system clock top-of-the-hour chime and schedules occasional random single visits. */
  private checkSchedule(dt: number): void {
    this.lastClockCheckAt += dt;
    if (this.lastClockCheckAt >= 0.25) {
      this.lastClockCheckAt = 0;
      const now = new Date();
      const hour = now.getHours();
      const min = now.getMinutes();
      const sec = now.getSeconds();
      const hourKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${hour}`;
      // Strike the exact 12-hour count right at the top of the hour (once per hour)
      if (min === 0 && sec <= 15 && this.lastStruckHourKey !== hourKey) {
        this.lastStruckHourKey = hourKey;
        const strikes = hour % 12 || 12;
        this.nextRandomCallAt = 75 + Math.random() * 45;
        this.triggerVisit(strikes);
        return;
      }
    }

    this.nextRandomCallAt -= dt;
    if (this.nextRandomCallAt <= 0) {
      this.nextRandomCallAt = 68 + Math.random() * 55;
      this.triggerVisit(1);
    }
  }

  private updateCameraFraming(camera: THREE.PerspectiveCamera): void {
    const isPortrait = camera.aspect < 0.85;
    const dist = 5.4;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * dist;
    const halfW = halfH * camera.aspect;
    const scale = isPortrait ? 0.78 : 1.0;

    // Permanent oak branch extends gracefully inward from the upper-right edge
    const baseRightX = halfW * (isPortrait ? 0.58 : 0.76);
    const y = halfH * (isPortrait ? 0.54 : 0.52);

    camera.getWorldPosition(_camPos);
    camera.getWorldQuaternion(_camQuat);
    _localOffset.set(baseRightX, y, -dist).applyQuaternion(_camQuat);
    _worldPos.copy(_camPos).add(_localOffset);

    this.anchorGroup.position.copy(_worldPos);
    this.anchorGroup.quaternion.copy(_camQuat);
    this.anchorGroup.scale.setScalar(scale);

    // Close-up textured oak branches hugging the LEFT edge for natural depth parallax
    const leftDist = 3.8;
    const leftHalfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * leftDist;
    const leftHalfW = leftHalfH * camera.aspect;
    const leftScale = isPortrait ? 0.72 : 1.02;
    const baseLeftX = -leftHalfW * (isPortrait ? 0.84 : 0.86);
    const leftY = leftHalfH * (isPortrait ? 0.36 : 0.32);

    _localOffset.set(baseLeftX, leftY, -leftDist).applyQuaternion(_camQuat);
    _worldPos.copy(_camPos).add(_localOffset);

    this.leftAnchorGroup.position.copy(_worldPos);
    this.leftAnchorGroup.quaternion.copy(_camQuat);
    this.leftAnchorGroup.scale.setScalar(leftScale);

    // Cache anchor framing so active perch yaw aims straight at the camera on any branch
    this.rightBaseX = baseRightX;
    this.rightBaseY = y;
    this.rightDist = dist;
    this.rightScale = scale;
    this.leftBaseX = baseLeftX;
    this.leftBaseY = leftY;
    this.leftDist = leftDist;
    this.leftScale = leftScale;

    const isRight = this.activeBranch === 'right';
    const ax = isRight ? this.rightBaseX : this.leftBaseX;
    const ay = isRight ? this.rightBaseY : this.leftBaseY;
    const ad = isRight ? this.rightDist : this.leftDist;
    const asc = isRight ? this.rightScale : this.leftScale;
    const bScale = isRight ? CuckooDirector.CUCKOO_SCALE : CuckooDirector.LEFT_CUCKOO_SCALE;

    const birdLocalX = ax + this.perchPos.x * asc;
    const birdLocalY = ay + (this.perchPos.y + 0.24 * bScale) * asc;
    const birdLocalZ = ad - this.perchPos.z * asc;
    this.viewerYaw = THREE.MathUtils.clamp(Math.atan2(-birdLocalX, birdLocalZ), -0.78, 0.78);
    const horizDist = Math.max(1.0, Math.hypot(birdLocalX, birdLocalZ));
    this.viewerPitch = THREE.MathUtils.clamp(Math.atan2(birdLocalY, horizDist) * 0.72, 0.06, 0.24);
  }

  public update(t: number, dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.visible) {
      this.anchorGroup.visible = false;
      this.leftAnchorGroup.visible = false;
      return;
    }

    this.anchorGroup.visible = true;
    this.leftAnchorGroup.visible = true;
    this.updateCameraFraming(camera);

    // Damped spring bounce on both right & left oak boughs when the cuckoo lands or pushes off
    const springK = 38;
    const damping = 5.2;
    this.bounceVel += (-springK * this.bounceY - damping * this.bounceVel) * dt;
    this.bounceY += this.bounceVel * dt;
    this.leftBounceVel += (-springK * this.leftBounceY - damping * this.leftBounceVel) * dt;
    this.leftBounceY += this.leftBounceVel * dt;

    // Permanent gentle living breeze sway on both right & close-up left oak boughs
    this.branchGroup.rotation.z = Math.sin(t * 1.15) * 0.022 + this.bounceY * 0.16;
    this.branchGroup.position.y = this.bounceY * 0.09;
    this.leftBranchGroup.rotation.z = Math.sin(t * 0.92 + 1.4) * 0.018 + this.leftBounceY * 0.14;
    this.leftBranchGroup.position.y = this.leftBounceY * 0.07;
    this.leftBranchGroup.rotation.x = Math.cos(t * 0.74 + 0.6) * 0.012;
    for (let i = 0; i < this.leafClusters.length; i++) {
      const lc = this.leafClusters[i];
      lc.pivot.rotation.z = lc.baseRz + Math.sin(t * 2.1 + lc.phase) * 0.055;
      lc.pivot.rotation.x = lc.baseRx + Math.cos(t * 1.6 + lc.phase * 1.3) * 0.035;
    }
    for (let i = 0; i < this.leftLeafClusters.length; i++) {
      const lc = this.leftLeafClusters[i];
      lc.pivot.rotation.z = lc.baseRz + Math.sin(t * 1.9 + lc.phase) * 0.05;
      lc.pivot.rotation.x = lc.baseRx + Math.cos(t * 1.45 + lc.phase * 1.2) * 0.03;
    }

    // After 5 minutes of game time, spin the delicate orb web between the close-up left oak twigs
    this.spiderWeb.update(t, dt);

    // Animate wood ants marching smoothly along the sunlit surface of the close-up oak branches
    for (let i = 0; i < this.branchAnts.length; i++) {
      const ant = this.branchAnts[i];
      let walking = true;
      if (ant.pauseTimer > 0) {
        ant.pauseTimer -= dt;
        walking = false;
      } else {
        ant.u += ant.dir * ant.speed * dt;
        if (ant.u >= ant.uMax) {
          ant.u = ant.uMax;
          ant.dir = -1;
          ant.pauseTimer = 0.25 + Math.random() * 0.55;
        } else if (ant.u <= ant.uMin) {
          ant.u = ant.uMin;
          ant.dir = 1;
          ant.pauseTimer = 0.25 + Math.random() * 0.55;
        } else if (Math.random() < dt * 0.09) {
          ant.pauseTimer = 0.18 + Math.random() * 0.42;
        }
      }

      ant.curve.getPointAt(ant.u, _antPos);
      ant.curve.getTangentAt(ant.u, _antTan).normalize();

      // Orthonormal frame anchored toward the camera-facing upper side of the bark
      _antSide.crossVectors(_antTan, _antRefUp);
      if (_antSide.lengthSq() < 1e-5) {
        _antSide.set(0, 0, 1);
      } else {
        _antSide.normalize();
      }
      _antNormal.crossVectors(_antSide, _antTan).normalize();
      // Rotate gently around branch circumference so ants follow slightly distinct trails
      const ca = Math.cos(ant.radialOffset);
      const sa = Math.sin(ant.radialOffset);
      _antNormal.multiplyScalar(ca).addScaledVector(_antSide, sa).normalize();

      const branchR = THREE.MathUtils.lerp(ant.rStart, ant.rEnd, ant.u) * 1.03 + 0.002;
      ant.group.position.copy(_antPos).addScaledVector(_antNormal, branchR);

      // Forward along walking direction (+Z), up perpendicular to bark (+Y)
      _antForward.copy(_antTan).multiplyScalar(ant.dir);
      _antSide.crossVectors(_antNormal, _antForward).normalize();
      _antMat4.makeBasis(_antSide, _antNormal, _antForward);
      ant.group.quaternion.setFromRotationMatrix(_antMat4);

      if (walking) {
        const stride = Math.sin(t * 28 + ant.legPhase) * 0.28;
        ant.legsA.rotation.x = stride;
        ant.legsB.rotation.x = -stride;
        ant.antennae.rotation.x = Math.sin(t * 14 + ant.legPhase) * 0.16;
      } else {
        ant.legsA.rotation.x = 0;
        ant.legsB.rotation.x = 0;
        ant.antennae.rotation.x = Math.sin(t * 18 + ant.legPhase) * 0.26;
      }
    }

    if (this.phase === 'away') {
      this.birdGroup.visible = false;
      this.checkSchedule(dt);
      return;
    }

    this.birdGroup.visible = true;
    this.phaseTimer += dt;

    if (this.phase === 'arrive') {
      const u = Math.min(1, this.phaseTimer / CuckooDirector.ARRIVE_SEC);
      const ease = 1 - Math.pow(1 - u, 3);
      const flyHeading = this.activeBranch === 'right' ? -Math.PI * 0.5 : Math.PI * 0.5;
      // Graceful swooping arc into the mossy perch
      this.birdGroup.position.lerpVectors(this.arriveStart, this.perchPos, ease);
      this.birdGroup.position.y += Math.sin(u * Math.PI) * 0.22;
      this.birdYaw = THREE.MathUtils.lerp(flyHeading, this.perchYaw, ease);
      this.birdGroup.rotation.y = this.birdYaw;
      this.birdGroup.rotation.x = (1 - ease) * 0.32 - Math.sin(u * Math.PI) * 0.12;
      this.birdGroup.rotation.z = (1 - ease) * (this.activeBranch === 'right' ? -0.18 : 0.18);

      const flapAmp = THREE.MathUtils.lerp(1.15, 0.22, u * u);
      const flap = Math.sin(this.phaseTimer * 36) * flapAmp;
      this.wingLPivot.rotation.z = -0.35 - Math.abs(flap) * 0.95;
      this.wingRPivot.rotation.z = 0.35 + Math.abs(flap) * 0.95;
      this.headPivot.rotation.set(0.05, 0, 0);
      this.beakUpper.rotation.x = 0;
      this.beakLower.rotation.x = 0;
      this.tailPivot.rotation.x = 0.25 - ease * 0.18;

      if (u >= 1) {
        this.birdGroup.position.copy(this.perchPos);
        this.birdYaw = this.perchYaw;
        this.birdGroup.rotation.set(0, this.birdYaw, 0);
        if (this.activeBranch === 'right') {
          this.bounceVel -= 0.72;
        } else {
          this.leftBounceVel -= 0.62;
        }
        this.phase = 'calling';
        this.phaseTimer = 0;
      }
      return;
    }

    if (this.phase === 'calling') {
      this.callTimer -= dt;
      if (this.callTimer <= 0 && this.callsRemaining > 0) {
        this.callsRemaining--;
        this.activeCallAnim = CuckooDirector.CALL_ANIM_SEC;
        this.callTimer = CuckooDirector.CALL_INTERVAL_SEC;
        this.onCall?.();
      }
      if (this.callsRemaining === 0 && this.activeCallAnim <= 0) {
        this.phase = 'linger';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'linger') {
      // Curious looking around & occasional little perch hop during longer stays
      this.lookSwitchTimer -= dt;
      if (this.lookSwitchTimer <= 0) {
        this.lookSwitchTimer = 1.4 + Math.random() * 3.2;
        this.lookTargetOffset = (Math.random() - 0.5) * 0.78;
      }
      this.hopCooldown -= dt;
      if (this.hopCooldown <= 0 && this.idleHopAnim <= 0) {
        this.idleHopAnim = 0.36;
        this.hopCooldown = 5.5 + Math.random() * 8.5;
        if (this.activeBranch === 'right') {
          this.bounceVel -= 0.22;
        } else {
          this.leftBounceVel -= 0.2;
        }
      }
      if (this.phaseTimer >= this.lingerDuration) {
        this.phase = 'depart';
        this.phaseTimer = 0;
        if (this.activeBranch === 'right') {
          this.bounceVel += 0.56;
        } else {
          this.leftBounceVel += 0.48;
        }
      }
    } else if (this.phase === 'depart') {
      const u = Math.min(1, this.phaseTimer / CuckooDirector.DEPART_SEC);
      const exitHeading = this.activeBranch === 'right' ? -Math.PI * 0.56 : Math.PI * 0.56;
      const f = Math.max(0, (u - 0.12) / 0.88);
      const ease = f * f;
      this.birdGroup.position.lerpVectors(this.perchPos, this.departEnd, ease);
      if (u < 0.12) {
        this.birdGroup.position.y -= Math.sin((u / 0.12) * Math.PI) * 0.032;
      } else {
        this.birdGroup.position.y += Math.sin(f * Math.PI) * 0.16;
      }
      this.birdGroup.rotation.y = THREE.MathUtils.lerp(this.birdYaw, exitHeading, ease);
      this.birdGroup.rotation.x = THREE.MathUtils.lerp(0.16, -0.26, ease);
      this.birdGroup.rotation.z = Math.sin(f * Math.PI) * (this.activeBranch === 'right' ? 0.14 : -0.14);

      const flap = Math.sin(this.phaseTimer * 40) * (0.4 + f * 0.95);
      this.wingLPivot.rotation.z = -0.35 - Math.abs(flap) * 1.05;
      this.wingRPivot.rotation.z = 0.35 + Math.abs(flap) * 1.05;
      this.tailPivot.rotation.x = 0.22;
      this.beakUpper.rotation.x = 0;
      this.beakLower.rotation.x = 0;

      if (u >= 1) {
        this.phase = 'away';
        this.birdGroup.visible = false;
      }
      return;
    }

    // Perched animation: turn smoothly toward the viewer once calling, then look curiously during linger
    let callPulse = 0;
    if (this.activeCallAnim > 0) {
      this.activeCallAnim = Math.max(0, this.activeCallAnim - dt);
      const u = 1 - this.activeCallAnim / CuckooDirector.CALL_ANIM_SEC;
      const firstBeat = u < 0.48 ? Math.sin((u / 0.48) * Math.PI) : 0;
      const secondBeat = u >= 0.48 ? Math.sin(((u - 0.48) / 0.52) * Math.PI) * 0.92 : 0;
      callPulse = Math.max(firstBeat, secondBeat);
    }

    let hopOffsetY = 0;
    let hopWingLift = 0;
    if (this.idleHopAnim > 0) {
      this.idleHopAnim = Math.max(0, this.idleHopAnim - dt);
      const hu = 1 - this.idleHopAnim / 0.36;
      hopOffsetY = Math.sin(hu * Math.PI) * 0.06;
      hopWingLift = Math.sin(hu * Math.PI) * 0.26;
    }

    const yawBias = this.activeBranch === 'right' ? -0.12 : 0.12;
    const callFacingYaw = this.viewerYaw + yawBias;
    this.birdYaw = THREE.MathUtils.damp(this.birdYaw, callFacingYaw, 6.2, dt);

    const headToViewerYaw = this.viewerYaw - this.birdYaw;
    const headYawTarget =
      this.phase === 'linger'
        ? headToViewerYaw + this.lookTargetOffset + Math.sin(t * 2.2) * 0.12
        : headToViewerYaw;

    this.birdGroup.position.copy(this.perchPos);
    this.birdGroup.position.y += hopOffsetY;
    this.birdGroup.rotation.set(callPulse * 0.22, this.birdYaw, 0);
    this.headPivot.rotation.x = this.viewerPitch + callPulse * 0.08 + Math.sin(t * 2.2) * 0.03;
    this.headPivot.rotation.y = THREE.MathUtils.damp(this.headPivot.rotation.y, headYawTarget, 7.2, dt);
    this.beakUpper.rotation.x = -callPulse * 0.42;
    this.beakLower.rotation.x = callPulse * 0.38;
    this.tailPivot.rotation.x = 0.08 + callPulse * 0.48 + Math.sin(t * 1.9) * 0.04;
    this.wingLPivot.rotation.z = -0.015 - callPulse * 0.3 - hopWingLift;
    this.wingRPivot.rotation.z = 0.015 + callPulse * 0.3 + hopWingLift;

    // Gentle living breathing + throat puff + tail-feather fan spread on every call
    const breath = 1 + Math.sin(t * 3.2) * 0.016;
    this.throatPivot.scale.set(
      1 + callPulse * 0.09,
      1 + callPulse * 0.06,
      1 + callPulse * 0.1
    );
    if (this.bellyMesh) {
      this.bellyMesh.scale.set(breath, breath, 1.0);
    }
    const fanSpread = 1 + callPulse * 1.45;
    for (let i = 0; i < this.tailFeathers.length; i++) {
      const f = this.tailFeathers[i];
      f.rotation.y = (f.userData.baseYaw as number) * fanSpread;
    }
  }

  public dispose(): void {
    this.spiderWeb.dispose();
    this.anchorGroup.parent?.remove(this.anchorGroup);
    this.leftAnchorGroup.parent?.remove(this.leftAnchorGroup);
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
  }
}
