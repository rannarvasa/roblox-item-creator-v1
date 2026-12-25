import * as THREE from 'three';

export type SwordBladeStyle =
  | 'rusty'
  | 'steel'
  | 'emerald'
  | 'void'
  | 'sunfire'
  | 'cosmic'
  | 'mystery';

export type SwordCrossSectionProfile =
  | 'lenticular_fuller'
  | 'diamond_crystal'
  | 'obsidian_bevel'
  | 'molten_ridge'
  | 'mystery_hollow';

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Computes a smooth, fully curved half-width contour along normalized blade height v in [0, 1].
 * Every tier uses continuous trigonometric / polynomial curves (never sharp straight polygons)
 * while preserving the iconic silhouette of all 6 tiers + Mystery Sword.
 */
export function evaluateSwordEdgeHalfWidth(
  vRaw: number,
  style: SwordBladeStyle,
  baseHalfW: number,
  side: -1 | 1 = 1,
): number {
  const v = clamp01(vRaw);
  const tipFade = Math.pow(Math.max(0, 1 - v), 0.72);

  if (style === 'rusty') {
    // Classic gently curved weathered blade with smooth taper + 3 organic scalloped battle nicks
    const body = 0.88 + 0.14 * Math.sin(v * Math.PI * 0.85) - 0.1 * Math.pow(v, 1.4);
    const tipCurve = v > 0.74 ? Math.pow(Math.max(0, 1 - (v - 0.74) / 0.26), 0.68) : 1;
    let nick = 0;
    if (side === -1) {
      nick += Math.exp(-Math.pow((v - 0.34) / 0.022, 2)) * 0.18;
      nick += Math.exp(-Math.pow((v - 0.63) / 0.018, 2)) * 0.12;
    } else {
      nick += Math.exp(-Math.pow((v - 0.25) / 0.02, 2)) * 0.14;
      nick += Math.exp(-Math.pow((v - 0.71) / 0.02, 2)) * 0.1;
    }
    return Math.max(0.001, baseHalfW * Math.max(0.08, body - nick) * tipCurve);
  }

  if (style === 'steel') {
    // Graceful noble European longsword: slight ricasso swell, sleek curve, smooth ogee point
    const ricasso = 1.0 + 0.08 * Math.exp(-Math.pow((v - 0.06) / 0.08, 2));
    const taper = 0.96 - 0.16 * Math.pow(v, 1.15);
    const tipCurve = v > 0.72 ? Math.pow(Math.max(0, 1 - (v - 0.72) / 0.28), 0.62) : 1;
    return Math.max(0.001, baseHalfW * ricasso * taper * tipCurve);
  }

  if (style === 'emerald') {
    // Botanical curving leaf-blade: pinched graceful waist, swelling upper belly, arched crystal spear tip
    const baseFlare = 0.88 + 0.12 * Math.exp(-Math.pow((v - 0.03) / 0.07, 2));
    const waist = -0.14 * Math.exp(-Math.pow((v - 0.24) / 0.14, 2));
    const leafBelly = 0.22 * Math.exp(-Math.pow((v - 0.68) / 0.22, 2));
    const tipCurve = v > 0.74 ? Math.pow(Math.max(0, 1 - (v - 0.74) / 0.26), 0.64) : 1;
    return Math.max(0.001, baseHalfW * (baseFlare + waist + leafBelly) * tipCurve);
  }

  if (style === 'void') {
    // Sinister recurve serrated greatsword: curved undulating shark-fin teeth (smooth asymmetric crests!)
    const baseScale = 0.86 + 0.2 * Math.sin(v * Math.PI * 0.88);
    const toothZone = smoothstep(0.08, 0.16, v) * (1 - smoothstep(0.7, 0.8, v));
    // Skewed wave creates forward/upward sweeping curved recurve barbs instead of boxy triangles
    const phase = (v - 0.08) * 6.0 * Math.PI * 2 + (side === 1 ? 0.35 : 0);
    const skewedWave = Math.sin(phase - 0.48 * Math.sin(phase));
    const teeth = toothZone * (0.24 * Math.pow(Math.max(0, skewedWave), 1.35) - 0.09);
    const tipCurve = v > 0.75 ? Math.pow(Math.max(0, 1 - (v - 0.75) / 0.25), 0.66) : 1;
    return Math.max(0.001, baseHalfW * (baseScale + teeth) * tipCurve);
  }

  if (style === 'sunfire') {
    // Sinuous flamberge fire-wave claymore flaring smoothly to broad curved dragon-crest belly
    const baseFlare = 0.82 + 0.28 * smoothstep(0.14, 0.72, v);
    const waveZone = smoothstep(0.08, 0.18, v) * (1 - smoothstep(0.72, 0.84, v));
    const flameWave = waveZone * 0.14 * Math.sin((v - 0.08) * 4.5 * Math.PI * 2);
    const tipCurve = v > 0.74 ? Math.pow(Math.max(0, 1 - (v - 0.74) / 0.26), 0.62) : 1;
    return Math.max(0.001, baseHalfW * (baseFlare + flameWave) * tipCurve);
  }

  if (style === 'cosmic') {
    // Celestial sculpted waisted crescent greatsword flaring cleanly out of the astrolabe ring
    const neck = 0.56 + 0.46 * smoothstep(0.0, 0.18, v);
    const waist = -0.18 * Math.exp(-Math.pow((v - 0.36) / 0.13, 2));
    const starBelly = 0.28 * Math.exp(-Math.pow((v - 0.74) / 0.17, 2));
    const tipCurve = v > 0.76 ? Math.pow(Math.max(0, 1 - (v - 0.76) / 0.24), 0.6) : 1;
    return Math.max(0.001, baseHalfW * Math.max(0.42, neck + waist + starBelly) * tipCurve);
  }

  // 'mystery': Dramatic curved horned fantasy greatsword matching the silhouette
  const lowerFlare = 0.68 * Math.exp(-Math.pow((v - 0.09) / 0.06, 2));
  const midHorn = 0.78 * Math.exp(-Math.pow((v - 0.24) / 0.055, 2));
  const waist = -0.12 * Math.exp(-Math.pow((v - 0.4) / 0.1, 2));
  const upperSwell = 0.36 * Math.exp(-Math.pow((v - 0.74) / 0.18, 2));
  const baseBody = 0.58 + 0.22 * smoothstep(0.0, 0.2, v);
  const tipCurve = v > 0.76 ? Math.pow(Math.max(0, 1 - (v - 0.76) / 0.24), 0.64) : tipFade;
  return Math.max(
    0.001,
    baseHalfW * (baseBody + lowerFlare + midHorn + waist + upperSwell) * (v > 0.76 ? tipCurve : 1),
  );
}

export interface SunfireDiamondSpec {
  readonly v: number;
  readonly halfU: number;
  readonly halfV: number;
}

/** Canonical coordinates for the 4 deeply carved solar diamond sockets on Sunfire Claymore. */
export const SUNFIRE_DIAMOND_SPECS: ReadonlyArray<SunfireDiamondSpec> = [
  { v: 0.16, halfU: 0.28, halfV: 0.068 },
  { v: 0.37, halfU: 0.26, halfV: 0.064 },
  { v: 0.58, halfU: 0.23, halfV: 0.056 },
  { v: 0.77, halfU: 0.18, halfV: 0.044 },
];

/** Curated branching magma fissure polylines `(u, v)` carved into both front and back blade cheeks. */
export const SUNFIRE_CARVING_CRACKS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // Lower left & right dramatic cheek fissures bursting off bottom diamond
  [
    [-0.18, 0.19],
    [-0.36, 0.22],
    [-0.54, 0.26],
    [-0.68, 0.24],
  ],
  [
    [-0.4, 0.23],
    [-0.48, 0.17],
    [-0.58, 0.12],
  ],
  [
    [0.18, 0.18],
    [0.37, 0.21],
    [0.57, 0.17],
    [0.69, 0.2],
  ],
  [
    [0.39, 0.21],
    [0.5, 0.28],
    [0.63, 0.31],
  ],
  // Mid-lower branching runes
  [
    [-0.08, 0.29],
    [-0.29, 0.31],
    [-0.49, 0.35],
    [-0.68, 0.33],
  ],
  [
    [0.09, 0.3],
    [0.31, 0.34],
    [0.52, 0.38],
    [0.69, 0.42],
  ],
  // Mid-blade diamond radiant fractures
  [
    [-0.19, 0.41],
    [-0.39, 0.45],
    [-0.59, 0.43],
    [-0.73, 0.48],
  ],
  [
    [-0.38, 0.45],
    [-0.48, 0.52],
    [-0.62, 0.55],
  ],
  [
    [0.18, 0.4],
    [0.38, 0.44],
    [0.58, 0.48],
    [0.72, 0.53],
  ],
  // Upper-mid glowing forged veins
  [
    [-0.16, 0.61],
    [-0.36, 0.64],
    [-0.56, 0.68],
  ],
  [
    [0.17, 0.6],
    [0.36, 0.63],
    [0.56, 0.6],
    [0.68, 0.65],
  ],
  // Upper shoulder chevron cracks leading cleanly into tip
  [
    [-0.11, 0.78],
    [-0.28, 0.81],
    [-0.44, 0.84],
  ],
  [
    [0.11, 0.78],
    [0.29, 0.81],
    [0.45, 0.84],
  ],
];

function pointToUvPolylineDist(
  u: number,
  v: number,
  pts: ReadonlyArray<readonly [number, number]>,
): number {
  // Scale v up (~4.2x) so normalized UV distances match physical blade aspect ratio (height >> width)
  const vScale = 4.2;
  const pv = v * vScale;
  let bestSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const ay = pts[i][1] * vScale;
    const bx = pts[i + 1][0];
    const by = pts[i + 1][1] * vScale;
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    let t = 0;
    if (lenSq > 1e-10) {
      t = ((u - ax) * abx + (pv - ay) * aby) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const dx = ax + abx * t - u;
    const dy = ay + aby * t - pv;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

/**
 * Signed 3D carving heightfield for Sunfire Claymore's forged blade markings:
 * - Negative values = deeply recessed chiseled grooves (diamond sockets, central fuller, branching fissures)
 * - Positive values = crisp raised forged chamfer lip rims framing each carved socket & channel
 * Fades strictly to 0 near |u|>=0.84 and v>=0.90 so razor cutting edges & tip remain intact.
 */
export function evaluateSunfireBladeRelief(uRaw: number, vRaw: number): number {
  const au = Math.abs(uRaw);
  const v = clamp01(vRaw);
  const edgeFade = 1 - smoothstep(0.7, 0.86, au);
  const baseTipFade = smoothstep(0.03, 0.08, v) * (1 - smoothstep(0.84, 0.91, v));
  const mask = edgeFade * baseTipFade;
  if (mask <= 1e-4) return 0;

  let relief = 0;

  // 1. Deep central carved fuller groove connecting the diamond sockets + proud flanking bevel lips
  const spineFade = smoothstep(0.06, 0.1, v) * (1 - smoothstep(0.8, 0.86, v));
  const fullerGroove = Math.exp(-Math.pow(au / 0.055, 2)) * 0.28 * spineFade;
  const fullerLip = Math.exp(-Math.pow((au - 0.105) / 0.045, 2)) * 0.11 * spineFade;
  relief += fullerLip - fullerGroove;

  // 2. Four deeply recessed chiseled diamond sockets with raised chamfered bezel rims
  for (const d of SUNFIRE_DIAMOND_SPECS) {
    const manhattan = au / d.halfU + Math.abs(v - d.v) / d.halfV;
    if (manhattan < 1.7) {
      // Deep stepped flat-bottomed concave socket inside manhattan < 0.92
      const socket = (1 - smoothstep(0.42, 0.96, manhattan)) * 0.4;
      // Sharp raised forged metal bezel ridge right around manhattan ≈ 1.05..1.25
      const bezel = Math.exp(-Math.pow((manhattan - 1.12) / 0.16, 2)) * 0.18;
      // Subtle center facet dimple inside the recessed pocket
      relief = Math.min(relief, -socket * 0.92) + bezel - socket * 0.12;
    }
  }

  // 3. Branching V-groove volcanic magma fissure channels radiating across both blade cheeks
  let minCrackDist = Infinity;
  for (let i = 0; i < SUNFIRE_CARVING_CRACKS.length; i++) {
    const dist = pointToUvPolylineDist(uRaw, v, SUNFIRE_CARVING_CRACKS[i]);
    if (dist < minCrackDist) minCrackDist = dist;
  }
  if (minCrackDist < 0.14) {
    const vGroove = (1 - smoothstep(0.0, 0.058, minCrackDist)) * 0.28;
    const lip = Math.exp(-Math.pow((minCrackDist - 0.075) / 0.032, 2)) * 0.075;
    relief += lip - vGroove;
  }

  return Math.max(-0.42, Math.min(0.24, relief)) * mask;
}

/**
 * Pure half-thickness cross-section function `z(u, v)` across normalized width `u in [-1, 1]`
 * and normalized height `v in [0, 1]`. Strictly converges to `edgeHalfZ` (≈ 0.0018) at |u|=1
 * and tapers smoothly to a razor needle tip at v=1 — zero flat extruded slab walls!
 */
export function evaluateSwordCrossSectionZ(
  uRaw: number,
  vRaw: number,
  maxHalfZ: number,
  profile: SwordCrossSectionProfile,
  edgeHalfZ = 0.0018,
): number {
  const au = Math.min(1, Math.abs(uRaw));
  const v = clamp01(vRaw);
  // Distal taper: sturdy thickness near crossguard, sleek razor taper toward tip
  const distal = 1.0 - 0.68 * Math.pow(v, 1.45);
  const peakZ = Math.max(edgeHalfZ + 0.002, maxHalfZ * distal);

  // Tip convergence forces front and back surfaces to meet seamlessly at the razor needle point
  const tipPinch = v > 0.86 ? 1 - smoothstep(0.86, 1.0, v) : 1;

  let shapeFactor = 1;
  if (profile === 'lenticular_fuller') {
    // Smooth convex apple-seed curve + gracefully carved concave oval fuller channel
    const convex = Math.pow(Math.max(0, 1 - au * au), 0.68);
    const fullerY = smoothstep(0.06, 0.14, v) * (1 - smoothstep(0.64, 0.76, v));
    const fullerX = Math.max(0, 1 - Math.pow(au / 0.34, 2));
    const fullerCarve = fullerY * fullerX * fullerX * 0.36;
    shapeFactor = Math.max(0, convex - fullerCarve);
  } else if (profile === 'diamond_crystal') {
    // Subtle proud curved central spine ridge sweeping down hollow-curved crystal facets
    const hollow = Math.pow(Math.max(0, 1 - au), 1.18);
    const ridgeBoost = Math.exp(-Math.pow(au / 0.16, 2)) * 0.18;
    shapeFactor = Math.min(1.08, hollow * 0.92 + ridgeBoost * (1 - au));
  } else if (profile === 'obsidian_bevel') {
    // Swept concave bevels + raised dark central spine + slender carved rune groove
    const bevel = Math.pow(Math.max(0, 1 - au), 1.28);
    const spine = Math.exp(-Math.pow(au / 0.18, 2)) * 0.24;
    const runeGrooveY = smoothstep(0.08, 0.14, v) * (1 - smoothstep(0.8, 0.88, v));
    const runeGrooveX = Math.exp(-Math.pow((au - 0.38) / 0.08, 2));
    shapeFactor = Math.max(0, bevel + spine * (1 - au) - runeGrooveY * runeGrooveX * 0.18);
  } else if (profile === 'molten_ridge') {
    // Curved flamberge heat-wave blade with genuine 3D carved sockets, fuller channel & fissure grooves
    const wave = 1 + 0.08 * Math.sin(v * 6 * Math.PI);
    const convexBevel = Math.pow(Math.max(0, 1 - Math.pow(au, 1.38)), 0.9);
    const spine = Math.exp(-Math.pow(au / 0.24, 2)) * 0.2 * wave;
    const carved = evaluateSunfireBladeRelief(uRaw, v);
    shapeFactor = Math.max(0.0, Math.min(1.26, convexBevel * 0.9 + spine * (1 - au) + carved));
  } else {
    // 'mystery_hollow': razor hollow-ground crescent diamond
    shapeFactor = Math.pow(Math.max(0, 1 - au), 1.22);
  }

  return (edgeHalfZ + (peakZ - edgeHalfZ) * shapeFactor) * (0.04 + 0.96 * tipPinch);
}

/** Subtle sculptural S-curve offset along Z (or 0 for centered blades) so even straight blades feel forged & alive. */
export function evaluateSwordSurfaceZAt(
  v: number,
  u: number,
  maxHalfZ: number,
  profile: SwordCrossSectionProfile,
  edgeHalfZ = 0.0018,
): number {
  return evaluateSwordCrossSectionZ(u, v, maxHalfZ, profile, edgeHalfZ);
}

/**
 * Generates a watertight, fully curved parametric 3D sword blade BufferGeometry with:
 * - Split front / back / thin razor edge normals for crisp knife-edge specular highlights
 * - Silky smooth curved cheeks, carved concave fullers / rune grooves, and proud spine ridges
 * - Distal thickness taper toward a razor needle tip
 * - Clean normalized [0, 1] UVs matching all 6 procedural sword blade textures
 */
export function createCurvedSwordBladeGeometry(
  style: SwordBladeStyle,
  bladeWidth: number,
  bladeHeight: number,
  maxHalfZ: number,
  options?: {
    profile?: SwordCrossSectionProfile;
    uSegs?: number;
    vSegs?: number;
    edgeHalfZ?: number;
    /** Subtle graceful forward/back curve in Z along the blade spine (keeps silhouette majestic yet true). */
    curveArchZ?: number;
  },
): THREE.BufferGeometry {
  const profile: SwordCrossSectionProfile =
    options?.profile ??
    (style === 'rusty' || style === 'steel'
      ? 'lenticular_fuller'
      : style === 'void'
        ? 'obsidian_bevel'
        : style === 'sunfire'
          ? 'molten_ridge'
          : style === 'mystery'
            ? 'mystery_hollow'
            : 'diamond_crystal');

  const uSegs = options?.uSegs ?? 20;
  const vSegs = options?.vSegs ?? 56;
  const edgeHalfZ = options?.edgeHalfZ ?? 0.0018;
  const curveArchZ = options?.curveArchZ ?? 0;
  const baseHalfW = bladeWidth * 0.5;

  const cols = uSegs + 1;
  const rows = vSegs + 1;

  // Compute grid vertices once for front (+Z) and back (-Z)
  const gx = new Float32Array(rows * cols);
  const gy = new Float32Array(rows * cols);
  const gz = new Float32Array(rows * cols);
  const gArch = new Float32Array(rows * cols);
  const gu = new Float32Array(rows * cols);
  const gv = new Float32Array(rows * cols);

  let maxAbsX = 1e-4;
  for (let r = 0; r < rows; r++) {
    const v = r / vSegs;
    const hwLeft = evaluateSwordEdgeHalfWidth(v, style, baseHalfW, -1);
    const hwRight = evaluateSwordEdgeHalfWidth(v, style, baseHalfW, 1);
    const y = v * bladeHeight;
    const arch = Math.sin(v * Math.PI) * curveArchZ;
    for (let c = 0; c < cols; c++) {
      const u = (c / uSegs) * 2 - 1; // -1..+1
      const hw = u < 0 ? hwLeft : hwRight;
      const x = u * hw;
      if (Math.abs(x) > maxAbsX) maxAbsX = Math.abs(x);
      const halfZ = evaluateSwordCrossSectionZ(u, v, maxHalfZ, profile, edgeHalfZ);
      const idx = r * cols + c;
      gx[idx] = x;
      gy[idx] = y;
      gz[idx] = halfZ;
      gArch[idx] = arch;
      gu[idx] = u;
      gv[idx] = v;
    }
  }

  const outPos: number[] = [];
  const outUv: number[] = [];
  const outIdx: number[] = [];

  // 1. Front surface (+Z, CCW winding facing +Z)
  for (let i = 0; i < rows * cols; i++) {
    outPos.push(gx[i], gy[i], gArch[i] + gz[i]);
    outUv.push(gx[i] / (maxAbsX * 2) + 0.5, gv[i]);
  }
  for (let r = 0; r < vSegs; r++) {
    for (let c = 0; c < uSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      outIdx.push(a, b, e);
      outIdx.push(a, e, d);
    }
  }

  // 2. Back surface (-Z, reversed winding facing -Z)
  const backBase = outPos.length / 3;
  for (let i = 0; i < rows * cols; i++) {
    outPos.push(gx[i], gy[i], gArch[i] - gz[i]);
    outUv.push(gx[i] / (maxAbsX * 2) + 0.5, gv[i]);
  }
  for (let r = 0; r < vSegs; r++) {
    for (let c = 0; c < uSegs; c++) {
      const a = backBase + r * cols + c;
      const b = a + 1;
      const d = backBase + (r + 1) * cols + c;
      const e = d + 1;
      outIdx.push(a, e, b);
      outIdx.push(a, d, e);
    }
  }

  // Helper to push outward-facing split-normal rim quad
  const pushQuad = (iA: number, iB: number, reverse = false) => {
    const base = outPos.length / 3;
    const ua = gx[iA] / (maxAbsX * 2) + 0.5;
    const ub = gx[iB] / (maxAbsX * 2) + 0.5;
    outPos.push(gx[iA], gy[iA], gArch[iA] + gz[iA]);
    outUv.push(ua, gv[iA]);
    outPos.push(gx[iB], gy[iB], gArch[iB] + gz[iB]);
    outUv.push(ub, gv[iB]);
    outPos.push(gx[iB], gy[iB], gArch[iB] - gz[iB]);
    outUv.push(ub, gv[iB]);
    outPos.push(gx[iA], gy[iA], gArch[iA] - gz[iA]);
    outUv.push(ua, gv[iA]);
    if (reverse) {
      outIdx.push(base, base + 1, base + 2);
      outIdx.push(base, base + 2, base + 3);
    } else {
      outIdx.push(base, base + 3, base + 1);
      outIdx.push(base + 1, base + 3, base + 2);
    }
  };

  // 3. Watertight ultra-thin razor cutting edges (left c=0, right c=uSegs)
  for (let r = 0; r < vSegs; r++) {
    pushQuad(r * cols, (r + 1) * cols, true);
    pushQuad(r * cols + uSegs, (r + 1) * cols + uSegs, false);
  }
  // 4. Watertight bottom cap (r=0, seated inside crossguard)
  for (let c = 0; c < uSegs; c++) {
    pushQuad(c, c + 1, true);
  }
  // 5. Tiny sealed tip seam (r=vSegs)
  for (let c = 0; c < uSegs; c++) {
    const rTop = vSegs * cols;
    pushQuad(rTop + c, rTop + c + 1, false);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  geo.setIndex(outIdx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pure ergonomic oval-grip radius profile for t in [0, 1] along a sword handle.
 * Creates flared guard bolster, natural palm swell, gentle finger waist, and flared pommel seat.
 */
export function evaluateSwordGripRadius(baseRadius: number, tRaw: number): number {
  const t = clamp01(tRaw);
  const pommelFlare = Math.exp(-t * 14) * 0.24;
  const guardFlare = Math.exp(-(1 - t) * 14) * 0.26;
  const palmSwell = Math.exp(-Math.pow((t - 0.56) / 0.24, 2)) * 0.16;
  const fingerWaist = -Math.exp(-Math.pow((t - 0.24) / 0.12, 2)) * 0.08;
  return baseRadius * (0.9 + pommelFlare + guardFlare + palmSwell + fingerWaist);
}

/**
 * Builds an ergonomically sculpted curved oval-section sword grip centered at y=0.
 * Optionally curves gently along X (`bendX`) or Z (`bendZ`) for a living organic stance.
 */
export function createCurvedGripGeometry(
  height: number,
  baseRadius: number,
  options?: { ovalX?: number; ovalZ?: number; bendX?: number; bendZ?: number; radialSegs?: number; heightSegs?: number },
): THREE.BufferGeometry {
  const ovalX = options?.ovalX ?? 1.18;
  const ovalZ = options?.ovalZ ?? 0.84;
  const bendX = options?.bendX ?? 0;
  const bendZ = options?.bendZ ?? 0;
  const radialSegs = options?.radialSegs ?? 20;
  const heightSegs = options?.heightSegs ?? 24;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const t = iy / heightSegs;
    const y = (t - 0.5) * height;
    const r = evaluateSwordGripRadius(baseRadius, t);
    const cx = Math.sin(t * Math.PI) * bendX;
    const cz = Math.sin(t * Math.PI) * bendZ;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      positions.push(cx + Math.cos(theta) * r * ovalX, y, cz + Math.sin(theta) * r * ovalZ);
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Watertight top & bottom caps for clean GLB export
  const botCenter = positions.length / 3;
  positions.push(0, -height * 0.5, 0);
  uvs.push(0.5, 0);
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(botCenter, ix, ix + 1);
  }
  const topCenter = positions.length / 3;
  const topRow = heightSegs * stride;
  positions.push(0, height * 0.5, 0);
  uvs.push(0.5, 1);
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(topCenter, topRow + ix + 1, topRow + ix);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a continuous curved 3D helical wire/cord wrap hugging an oval sculpted sword grip!
 * Much cleaner for 3D mesh export than disconnected floating slanted torus rings.
 */
export function createSpiralWrapGeometry(
  height: number,
  baseRadius: number,
  turns: number,
  cordRadius: number,
  options?: { ovalX?: number; ovalZ?: number; phase?: number; bendX?: number; bendZ?: number },
): THREE.BufferGeometry {
  const ovalX = options?.ovalX ?? 1.18;
  const ovalZ = options?.ovalZ ?? 0.84;
  const phase = options?.phase ?? 0;
  const bendX = options?.bendX ?? 0;
  const bendZ = options?.bendZ ?? 0;

  const steps = Math.max(48, Math.round(turns * 22));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = 0.06 + (i / steps) * 0.88;
    const y = (t - 0.5) * height;
    const r = evaluateSwordGripRadius(baseRadius, t) + cordRadius * 0.42;
    const theta = phase + (i / steps) * turns * Math.PI * 2;
    const cx = Math.sin(t * Math.PI) * bendX;
    const cz = Math.sin(t * Math.PI) * bendZ;
    pts.push(new THREE.Vector3(cx + Math.cos(theta) * r * ovalX, y, cz + Math.sin(theta) * r * ovalZ));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, steps, cordRadius, 8, false);
}

/**
 * Builds a variable-radius curved tapered 3D tube (horns, wing bones, talons, scrollwork, quillons)
 * along any smooth CatmullRomCurve3 with optional rounded hemispherical end-caps (watertight!).
 */
export function createCurvedTaperedTubeGeometry(
  points: ReadonlyArray<THREE.Vector3>,
  radiusFn: (t: number) => number,
  options?: { tubularSegs?: number; radialSegs?: number; capStart?: boolean; capEnd?: boolean },
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(Array.from(points));
  const tubularSegs = options?.tubularSegs ?? 28;
  const radialSegs = options?.radialSegs ?? 12;
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const r = Math.max(0.0005, radiusFn(t));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      positions.push(
        p.x + r * (cos * n.x + sin * b.x),
        p.y + r * (cos * n.y + sin * b.y),
        p.z + r * (cos * n.z + sin * b.z),
      );
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + j + 1;
      const d = i * stride + j + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (options?.capStart !== false) {
    const p0 = curve.getPointAt(0);
    const cIdx = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(cIdx, j + 1, j);
    }
  }
  if (options?.capEnd !== false) {
    const p1 = curve.getPointAt(1);
    const cIdx = positions.length / 3;
    const lastRow = tubularSegs * stride;
    positions.push(p1.x, p1.y, p1.z);
    uvs.push(0.5, 1);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(cIdx, lastRow + j, lastRow + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Uniform 4-way midpoint subdivision for 2D indexed meshes (zero T-junctions, preserves holes).
 */
function subdivide2DMesh(
  verts: number[],
  indices: number[],
  passes: number,
): { verts: number[]; indices: number[] } {
  let curV = verts;
  let curI = indices;
  for (let p = 0; p < passes; p++) {
    const nextV = curV.slice();
    const nextI: number[] = [];
    const midCache = new Map<string, number>();

    const getMid = (i1: number, i2: number): number => {
      const k = i1 < i2 ? `${i1}_${i2}` : `${i2}_${i1}`;
      const existing = midCache.get(k);
      if (existing !== undefined) return existing;
      const mx = (nextV[i1 * 2] + nextV[i2 * 2]) * 0.5;
      const my = (nextV[i1 * 2 + 1] + nextV[i2 * 2 + 1]) * 0.5;
      const idx = nextV.length / 2;
      nextV.push(mx, my);
      midCache.set(k, idx);
      return idx;
    };

    for (let t = 0; t < curI.length; t += 3) {
      const a = curI[t];
      const b = curI[t + 1];
      const c = curI[t + 2];
      const ab = getMid(a, b);
      const bc = getMid(b, c);
      const ca = getMid(c, a);
      nextI.push(a, ab, ca);
      nextI.push(ab, b, bc);
      nextI.push(ca, bc, c);
      nextI.push(ab, bc, ca);
    }
    curV = nextV;
    curI = nextI;
  }
  return { verts: curV, indices: curI };
}

function pointToSegmentsDist(
  px: number,
  py: number,
  segs: ReadonlyArray<readonly [number, number, number, number]>,
): number {
  let bestSq = Infinity;
  for (let i = 0; i < segs.length; i++) {
    const [ax, ay, bx, by] = segs[i];
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    let t = 0;
    if (lenSq > 1e-10) {
      t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = ax + abx * t - px;
    const cy = ay + aby * t - py;
    const dSq = cx * cx + cy * cy;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

/**
 * Turns ANY smooth curved 2D `THREE.Shape` (crossguard, dragon wing, bat wing, collar, crest)
 * into a **pillowed, softly beveled, organically tapered, 3D-curved solid mesh**!
 * Zero flat slab walls! `zBend` sweeps the wings gracefully backward/forward in 3D space.
 */
export function createSculptedCurvedGuardGeometry(
  shape: THREE.Shape,
  options: {
    maxHalfZ: number;
    edgeHalfZ?: number;
    bevelWidth?: number;
    curveSegments?: number;
    subdividePasses?: number;
    /** Optional 3D sweep bending the guard gracefully backward/forward along Z as a function of (x, y). */
    zBend?: (x: number, y: number) => number;
    /** Optional custom shape for computing edge distance (keeps inner webbing aligned to outer wing). */
    refShape?: THREE.Shape;
  },
): THREE.BufferGeometry {
  const curveSegments = options.curveSegments ?? 24;
  const baseGeo = new THREE.ShapeGeometry(shape, curveSegments);
  const posAttr = baseGeo.attributes.position;
  const idxAttr = baseGeo.index;

  const rawVerts: number[] = [];
  for (let i = 0; i < posAttr.count; i++) rawVerts.push(posAttr.getX(i), posAttr.getY(i));
  const rawIndices: number[] = [];
  if (idxAttr) {
    for (let i = 0; i < idxAttr.count; i++) rawIndices.push(idxAttr.getX(i));
  } else {
    for (let i = 0; i < posAttr.count; i++) rawIndices.push(i);
  }
  baseGeo.dispose();

  const ref = options.refShape ?? shape;
  const refPts = ref.getPoints(curveSegments);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const segs: Array<[number, number, number, number]> = [];
  for (let i = 0; i < refPts.length; i++) {
    const a = refPts[i];
    const b = refPts[(i + 1) % refPts.length];
    if (a.x < minX) minX = a.x;
    if (a.x > maxX) maxX = a.x;
    if (a.y < minY) minY = a.y;
    if (a.y > maxY) maxY = a.y;
    if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 > 1e-8) {
      segs.push([a.x, a.y, b.x, b.y]);
    }
  }
  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  const bevelW = options.bevelWidth ?? Math.min(spanX, spanY) * 0.24;
  const edgeHalfZ = options.edgeHalfZ ?? 0.004;
  const maxHalfZ = options.maxHalfZ;

  const { verts, indices } = subdivide2DMesh(rawVerts, rawIndices, options.subdividePasses ?? 2);
  const vertCount = verts.length / 2;
  const zs = new Float32Array(vertCount);
  const bends = new Float32Array(vertCount);

  for (let i = 0; i < vertCount; i++) {
    const x = verts[i * 2];
    const y = verts[i * 2 + 1];
    const d = pointToSegmentsDist(x, y, segs);
    const u = clamp01(d / Math.max(1e-4, bevelW));
    // Smooth organic pillow dome profile (zero flat slab face!)
    const dome = Math.pow(Math.sin(u * Math.PI * 0.5), 0.72);
    zs[i] = edgeHalfZ + (maxHalfZ - edgeHalfZ) * dome;
    bends[i] = options.zBend ? options.zBend(x, y) : 0;
  }

  const outPos: number[] = [];
  const outUv: number[] = [];
  const outIdx: number[] = [];

  for (let i = 0; i < vertCount; i++) {
    const x = verts[i * 2];
    const y = verts[i * 2 + 1];
    outPos.push(x, y, bends[i] + zs[i]);
    outUv.push((x - minX) / spanX, (y - minY) / spanY);
  }
  for (let t = 0; t < indices.length; t += 3) outIdx.push(indices[t], indices[t + 1], indices[t + 2]);

  const backBase = outPos.length / 3;
  for (let i = 0; i < vertCount; i++) {
    const x = verts[i * 2];
    const y = verts[i * 2 + 1];
    outPos.push(x, y, bends[i] - zs[i]);
    outUv.push((x - minX) / spanX, (y - minY) / spanY);
  }
  for (let t = 0; t < indices.length; t += 3) {
    outIdx.push(backBase + indices[t], backBase + indices[t + 2], backBase + indices[t + 1]);
  }

  // Watertight smooth rim stitch around outer perimeter
  const edgeCounts = new Map<string, { a: number; b: number; count: number }>();
  const reg = (a: number, b: number) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    const e = edgeCounts.get(k);
    if (e) e.count += 1;
    else edgeCounts.set(k, { a, b, count: 1 });
  };
  for (let t = 0; t < indices.length; t += 3) {
    reg(indices[t], indices[t + 1]);
    reg(indices[t + 1], indices[t + 2]);
    reg(indices[t + 2], indices[t]);
  }
  edgeCounts.forEach(({ a, b, count }) => {
    if (count !== 1) return;
    const ax = verts[a * 2];
    const ay = verts[a * 2 + 1];
    const bx = verts[b * 2];
    const by = verts[b * 2 + 1];
    const base = outPos.length / 3;
    outPos.push(ax, ay, bends[a] + zs[a]);
    outUv.push((ax - minX) / spanX, (ay - minY) / spanY);
    outPos.push(bx, by, bends[b] + zs[b]);
    outUv.push((bx - minX) / spanX, (by - minY) / spanY);
    outPos.push(bx, by, bends[b] - zs[b]);
    outUv.push((bx - minX) / spanX, (by - minY) / spanY);
    outPos.push(ax, ay, bends[a] - zs[a]);
    outUv.push((ax - minX) / spanX, (ay - minY) / spanY);
    outIdx.push(base, base + 3, base + 1);
    outIdx.push(base + 1, base + 3, base + 2);
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  geo.setIndex(outIdx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a REAL 3D curved flame tongue plume mesh (NOT a flat 2D plane!) so Sunfire Claymore's
 * roaring flames look sculpted from every orbit angle and export cleanly as real `.glb` geometry.
 */
export function createCurvedFlamePlumeGeometry(
  height: number,
  baseWidth: number,
  thickness: number,
  swirlAngle: number,
  archOutX: number,
  phase = 0,
): THREE.BufferGeometry {
  const vSegs = 28;
  const uSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= vSegs; r++) {
    const v = r / vSegs;
    const taper = Math.sin(Math.pow(v, 0.55) * Math.PI) * (1 - 0.35 * v);
    const w = Math.max(0.002, baseWidth * taper);
    const d = Math.max(0.001, thickness * taper);
    const y = v * height;
    const cx = Math.sin(v * Math.PI * 1.45 + phase) * archOutX * (0.4 + v * 0.8);
    const cz = Math.cos(v * Math.PI * 1.3 + phase) * archOutX * 0.55 * v;
    const twist = v * swirlAngle;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    for (let c = 0; c <= uSegs; c++) {
      const u = c / uSegs;
      const theta = u * Math.PI * 2;
      const lx = Math.cos(theta) * w * 0.5;
      const lz = Math.sin(theta) * d * 0.5;
      positions.push(cx + lx * cosT - lz * sinT, y, cz + lx * sinT + lz * cosT);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  for (let r = 0; r < vSegs; r++) {
    for (let c = 0; c < uSegs; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a REAL 3D curved spiraling stardust galaxy ribbon mesh for Cosmic Harbinger!
 * Wraps gracefully in 3D space around the blade — breathtaking from front, side, and top,
 * and exports cleanly as true curved 3D geometry in `.glb`.
 */
export function createCurvedGalaxyRibbonGeometry(
  height: number,
  radius: number,
  turns: number,
  ribbonWidth: number,
  ribbonThickness: number,
  phase = 0,
): THREE.BufferGeometry {
  const segs = 72;
  const crossSegs = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const env = Math.sin(t * Math.PI); // Smooth tapered ends!
    const w = Math.max(0.002, ribbonWidth * (0.12 + 0.88 * env));
    const th = Math.max(0.001, ribbonThickness * (0.15 + 0.85 * env));
    const ang = phase + t * turns * Math.PI * 2;
    const rad = radius * (0.76 + 0.34 * Math.sin(t * Math.PI));
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad * 0.62;
    const cy = t * height;

    // Ribbon faces smoothly outward along radial direction
    const nx = Math.cos(ang);
    const nz = Math.sin(ang);
    for (let j = 0; j <= crossSegs; j++) {
      const u = j / crossSegs;
      const phi = u * Math.PI * 2;
      const localY = Math.cos(phi) * w * 0.5;
      const localN = Math.sin(phi) * th * 0.5;
      positions.push(cx + nx * localN, cy + localY, cz + nz * localN);
      uvs.push(t, u);
    }
  }

  const stride = crossSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < crossSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const d = (i + 1) * stride + j;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a gracefully curved, multi-faceted 3D gemstone (marquise/teardrop/crown crystal)
 * instead of a blocky 8-face Octahedron.
 */
export function createSculptedGemGeometry(
  rx: number,
  ry: number,
  rz: number,
  radialSegs = 12,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -1.0),
    new THREE.Vector2(0.46, -0.58),
    new THREE.Vector2(0.88, -0.14),
    new THREE.Vector2(1.0, 0.08),
    new THREE.Vector2(0.76, 0.44),
    new THREE.Vector2(0.36, 0.8),
    new THREE.Vector2(0.001, 1.0),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.scale(rx, ry, rz);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a crisp flat-faceted gemstone crystal (sharp diamond/octagonal jewel planes catching light cleanly)
 * so glowing cores look like real chiseled jewels instead of blurry smooth glowing eggs!
 */
export function createFacetedGemGeometry(
  rx: number,
  ry: number,
  rz: number,
  radialSegs = 8,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -1.0),
    new THREE.Vector2(0.56, -0.52),
    new THREE.Vector2(1.0, 0.0),
    new THREE.Vector2(0.62, 0.56),
    new THREE.Vector2(0.001, 1.0),
  ];
  const base = new THREE.LatheGeometry(pts, radialSegs);
  base.scale(rx, ry, rz);
  const faceted = base.toNonIndexed();
  base.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

/**
 * Builds a curved 3D sculpted 4-point starburst star (smooth pinched waist, needle tips, real volume!)
 * so Cosmic Harbinger's floating stars and shards read crisply from every angle & export cleanly to `.glb`.
 */
export function createCurvedStar3DGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / 4;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) s.moveTo(x, y);
    else {
      const prevR = (i - 1) % 2 === 0 ? outerR : innerR;
      const prevAng = ((i - 1) * Math.PI) / 4;
      const midAng = (prevAng + ang) * 0.5;
      const cpR = Math.min(prevR, r) * 0.82;
      s.quadraticCurveTo(Math.cos(midAng) * cpR, Math.sin(midAng) * cpR, x, y);
    }
  }
  const midAng = (7 * Math.PI) / 4 + Math.PI / 8;
  s.quadraticCurveTo(Math.cos(midAng) * innerR * 0.82, Math.sin(midAng) * innerR * 0.82, outerR, 0);
  s.closePath();

  return createSculptedCurvedGuardGeometry(s, {
    maxHalfZ: depth,
    edgeHalfZ: 0.002,
    bevelWidth: outerR * 0.65,
    curveSegments: 10,
    subdividePasses: 1,
  });
}

/**
 * Builds a smooth curved 3D sculptural `?` (question mark hook + spherical dot)
 * for Mystery Sword so it looks solid and sculptural from every angle and exports cleanly in `.glb`.
 */
export function createCurvedQuestionMark3DGroup(
  scale: number,
  mat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const hookPts = [
    new THREE.Vector3(-0.22, 0.24, 0),
    new THREE.Vector3(-0.21, 0.44, 0),
    new THREE.Vector3(-0.02, 0.56, 0),
    new THREE.Vector3(0.21, 0.47, 0),
    new THREE.Vector3(0.24, 0.26, 0),
    new THREE.Vector3(0.11, 0.08, 0),
    new THREE.Vector3(0.01, -0.05, 0),
    new THREE.Vector3(0.0, -0.22, 0),
  ];
  const hookGeo = trackGeo(
    createCurvedTaperedTubeGeometry(
      hookPts,
      (t) => 0.072 + 0.018 * Math.sin(t * Math.PI * 0.85) - 0.018 * t * t,
      { tubularSegs: 30, radialSegs: 12 },
    ),
  );
  const hook = new THREE.Mesh(hookGeo, mat);
  const dot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.088, 16, 14)), mat);
  dot.position.set(0, -0.365, 0);
  g.add(hook, dot);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds a graceful curved bevel collar / ferrule ring to transition seamlessly between grip, guard, and pommel.
 */
export function createCurvedCollarGeometry(
  rxBottom: number,
  rzBottom: number,
  rxTop: number,
  rzTop: number,
  height: number,
  swell = 0.16,
  radialSegs = 20,
): THREE.BufferGeometry {
  const vSegs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= vSegs; iy++) {
    const t = iy / vSegs;
    const y = (t - 0.5) * height;
    const bulge = 1 + Math.sin(t * Math.PI) * swell;
    const rx = (rxBottom + (rxTop - rxBottom) * t) * bulge;
    const rz = (rzBottom + (rzTop - rzBottom) * t) * bulge;
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      positions.push(Math.cos(theta) * rx, y, Math.sin(theta) * rz);
      uvs.push(u, t);
    }
  }
  const stride = radialSegs + 1;
  for (let iy = 0; iy < vSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }
  // Caps
  const bc = positions.length / 3;
  positions.push(0, -height * 0.5, 0);
  uvs.push(0.5, 0);
  for (let ix = 0; ix < radialSegs; ix++) indices.push(bc, ix, ix + 1);

  const tc = positions.length / 3;
  const topRow = vSegs * stride;
  positions.push(0, height * 0.5, 0);
  uvs.push(0.5, 1);
  for (let ix = 0; ix < radialSegs; ix++) indices.push(tc, topRow + ix + 1, topRow + ix);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
