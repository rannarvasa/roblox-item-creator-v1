import * as THREE from 'three';
import { seededRand, drawFourPointStar } from './robloxSwords';

export type AxeEdgeProfile = 'woodsman_single' | 'double_bit' | 'void_asym' | 'cosmic_portal';

/**
 * Computes squared Euclidean distance from 2D point (px, py) to the nearest segment in a list.
 * Used to measure exact distance from any blade vertex to the sharpened outer cutting edges.
 */
export function evaluateAxeEdgeDistanceSq(
  px: number,
  py: number,
  segments: ReadonlyArray<readonly [number, number, number, number]>,
): number {
  let bestSq = Infinity;
  for (let i = 0; i < segments.length; i++) {
    const [ax, ay, bx, by] = segments[i];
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
  return bestSq;
}

/**
 * Pure forged wedge cross-section profile returning blade half-thickness (±Z).
 * Thickest across the central spine/socket/cheek (`maxHalfZ`), breaks cleanly along a
 * crisp grind bevel at `distFromEdge == grindWidth`, then plunges linearly down to a
 * razor-sharp knife edge (`edgeHalfZ ≈ 0.002`) right at the outer cutting contour.
 */
export function evaluateWedgeHalfThickness(
  distFromEdge: number,
  grindWidth: number,
  maxHalfZ: number,
  edgeHalfZ = 0.002,
  pollFactor = 0,
): number {
  const safeGrind = Math.max(1e-4, grindWidth);
  const d = Math.max(0, distFromEdge);
  // Two-stage forged axe cross-section: steep razor grind bevel (0..grindW) + subtle convex cheek taper
  let profileZ: number;
  if (d <= safeGrind) {
    const u = d / safeGrind; // 0 at razor edge -> 1 at grind bevel ridge
    // Razor-sharp linear wedge grind with a subtle micro-convex bite
    const bevelZ = maxHalfZ * 0.64;
    profileZ = edgeHalfZ + (bevelZ - edgeHalfZ) * Math.pow(u, 0.92);
  } else {
    const v = Math.min(1, (d - safeGrind) / (safeGrind * 1.1));
    const bevelZ = maxHalfZ * 0.64;
    profileZ = bevelZ + (maxHalfZ - bevelZ) * (1 - Math.pow(1 - v, 1.8));
  }
  if (pollFactor > 0) {
    // Keep hammered poll back solidly thick on single-bit Woodsman Axe
    return profileZ + (maxHalfZ * 0.94 - profileZ) * Math.max(0, Math.min(1, pollFactor));
  }
  return profileZ;
}

/** Extracts sharpened cutting-edge line segments from a 2D axe head shape's outer perimeter. */
export function extractAxeCuttingEdgeSegments(
  shape: THREE.Shape,
  profile: AxeEdgeProfile,
  curveSegments = 28,
): Array<[number, number, number, number]> {
  const pts = shape.getPoints(curveSegments);
  if (pts.length < 3) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const spanX = Math.max(1e-4, maxX - minX);
  const centerX = (minX + maxX) * 0.5;
  const maxAbsX = Math.max(Math.abs(minX), Math.abs(maxX));

  const segs: Array<[number, number, number, number]> = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (dx * dx + dy * dy < 1e-8) continue;

    if (profile === 'woodsman_single') {
      // Cutting edge faces LEFT (-X). Keep hammered poll (+X) & eye socket blunt/thick.
      if (mx < minX + spanX * 0.34) {
        segs.push([a.x, a.y, b.x, b.y]);
      }
    } else if (profile === 'void_asym') {
      // Massive LEFT crescent cutting edge + hooked top horn + barbed RIGHT wing outer tips
      const isLeftBlade = mx < -maxAbsX * 0.4;
      const isRightBarbs = mx > maxAbsX * 0.54;
      const isTopHorn = my > (maxY - minY) * 0.34 && mx < centerX;
      if (isLeftBlade || isRightBarbs || isTopHorn) {
        segs.push([a.x, a.y, b.x, b.y]);
      }
    } else if (profile === 'cosmic_portal') {
      // All outer faceted wing cutting edges & horn tips are razor-sharp crystalline blades
      if (Math.abs(mx) > maxAbsX * 0.58) {
        segs.push([a.x, a.y, b.x, b.y]);
      }
    } else {
      // Symmetrical double-bit battleaxe (Iron, Emerald, Sunfire, Mystery)
      if (Math.abs(mx) > maxAbsX * 0.58) {
        segs.push([a.x, a.y, b.x, b.y]);
      }
    }
  }
  return segs;
}

/** Creates a fast deterministic `(x, y) => halfZ` thickness sampler matching the forged blade surface. */
export function createAxeThicknessSampler(
  shape: THREE.Shape,
  options: {
    profile: AxeEdgeProfile;
    maxHalfZ: number;
    edgeHalfZ?: number;
    grindWidth: number;
    curveSegments?: number;
  },
): (x: number, y: number) => number {
  const segs = extractAxeCuttingEdgeSegments(shape, options.profile, options.curveSegments ?? 28);
  const edgeHalfZ = options.edgeHalfZ ?? 0.002;
  const maxHalfZ = options.maxHalfZ;
  const grindW = options.grindWidth;

  return (x: number, y: number): number => {
    const dEdge = segs.length > 0 ? Math.sqrt(evaluateAxeEdgeDistanceSq(x, y, segs)) : grindW * 2;
    let pollFactor = 0;
    if (options.profile === 'woodsman_single' && x > -0.02) {
      // Hammered poll stays solidly blunt & thick on the right side (+X)
      pollFactor = Math.max(0, Math.min(1, (x + 0.02) / 0.14));
    }
    return evaluateWedgeHalfThickness(dEdge, grindW, maxHalfZ, edgeHalfZ, pollFactor);
  };
}

/** Uniform 4-way midpoint subdivision of a 2D indexed triangle list (zero T-junctions, preserves holes). */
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

/**
 * Builds a true double-sided forged 3D WEDGE axe-head BufferGeometry with razor-sharp
 * knife edges (`±0.002` at cutting contours), thick spine/socket cheeks, hole-aware
 * triangulation, crisp split normals for specular edge glints, and normalized [0,1] UVs.
 */
export function createRazorTaperedAxeHeadGeometry(
  shape: THREE.Shape,
  options: {
    profile: AxeEdgeProfile;
    maxHalfZ: number;
    edgeHalfZ?: number;
    grindWidth: number;
    curveSegments?: number;
    subdividePasses?: number;
    edgeRefShape?: THREE.Shape;
  },
): THREE.BufferGeometry {
  const curveSegments = options.curveSegments ?? 24;
  const baseGeo = new THREE.ShapeGeometry(shape, curveSegments);
  const posAttr = baseGeo.attributes.position;
  const idxAttr = baseGeo.index;

  const rawVerts: number[] = [];
  for (let i = 0; i < posAttr.count; i++) {
    rawVerts.push(posAttr.getX(i), posAttr.getY(i));
  }
  const rawIndices: number[] = [];
  if (idxAttr) {
    for (let i = 0; i < idxAttr.count; i++) rawIndices.push(idxAttr.getX(i));
  } else {
    for (let i = 0; i < posAttr.count; i++) rawIndices.push(i);
  }
  baseGeo.dispose();

  // Compute exact UV bounds from original blade shape (or shared edgeRefShape for matched overlay alignment)
  const uvShape = options.edgeRefShape ?? shape;
  const uvPts = uvShape.getPoints(curveSegments);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of uvPts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const spanX = Math.max(1e-5, maxX - minX);
  const spanY = Math.max(1e-5, maxY - minY);

  const { verts, indices } = subdivide2DMesh(rawVerts, rawIndices, options.subdividePasses ?? 2);
  const vertCount = verts.length / 2;

  const sampleZ = createAxeThicknessSampler(options.edgeRefShape ?? shape, {
    profile: options.profile,
    maxHalfZ: options.maxHalfZ,
    edgeHalfZ: options.edgeHalfZ ?? 0.002,
    grindWidth: options.grindWidth,
    curveSegments,
  });

  const zs = new Float32Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    zs[i] = sampleZ(verts[i * 2], verts[i * 2 + 1]);
  }

  // Split front / back / thin outer rim vertices so normals break CRISPLY right along the razor cutting edge!
  const outPos: number[] = [];
  const outUv: number[] = [];
  const outIdx: number[] = [];

  // 1. Front surface (+Z, CCW winding)
  for (let i = 0; i < vertCount; i++) {
    const x = verts[i * 2];
    const y = verts[i * 2 + 1];
    outPos.push(x, y, zs[i]);
    outUv.push((x - minX) / spanX, (y - minY) / spanY);
  }
  for (let t = 0; t < indices.length; t += 3) {
    outIdx.push(indices[t], indices[t + 1], indices[t + 2]);
  }

  // 2. Back surface (-Z, reversed CW->CCW winding pointing -Z outward)
  const backBase = outPos.length / 3;
  for (let i = 0; i < vertCount; i++) {
    const x = verts[i * 2];
    const y = verts[i * 2 + 1];
    outPos.push(x, y, -zs[i]);
    outUv.push((x - minX) / spanX, (y - minY) / spanY);
  }
  for (let t = 0; t < indices.length; t += 3) {
    outIdx.push(backBase + indices[t], backBase + indices[t + 2], backBase + indices[t + 1]);
  }

  // 3. Watertight thin boundary walls (razor-thin 0.004 at blade edge, thick at poll & portal collar!)
  const edgeCounts = new Map<string, { a: number; b: number; count: number }>();
  const registerEdge = (a: number, b: number) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    const entry = edgeCounts.get(key);
    if (entry) entry.count += 1;
    else edgeCounts.set(key, { a, b, count: 1 });
  };
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t];
    const b = indices[t + 1];
    const c = indices[t + 2];
    registerEdge(a, b);
    registerEdge(b, c);
    registerEdge(c, a);
  }

  edgeCounts.forEach(({ a, b, count }) => {
    if (count !== 1) return;
    const ax = verts[a * 2];
    const ay = verts[a * 2 + 1];
    const bx = verts[b * 2];
    const by = verts[b * 2 + 1];
    const ua = (ax - minX) / spanX;
    const va = (ay - minY) / spanY;
    const ub = (bx - minX) / spanX;
    const vb = (by - minY) / spanY;

    const base = outPos.length / 3;
    outPos.push(ax, ay, zs[a]);
    outUv.push(ua, va);
    outPos.push(bx, by, zs[b]);
    outUv.push(ub, vb);
    outPos.push(bx, by, -zs[b]);
    outUv.push(ub, vb);
    outPos.push(ax, ay, -zs[a]);
    outUv.push(ua, va);

    // Outward winding from CCW directed boundary edge a -> b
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
 * Pure deterministic radius profile along a sculpted axe haft (t in [0, 1]).
 * Flared ergonomic butt at t=0, comfortable grip swell near t=0.2, sleek waist near t=0.55,
 * and sturdy flared socket collar near t=0.95.
 */
export function evaluateAxeHaftRadius(baseRadius: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const buttFlare = Math.exp(-clamped * 16) * 0.28;
  const gripSwell = Math.exp(-Math.pow((clamped - 0.22) / 0.16, 2)) * 0.14;
  const neckFlare = Math.exp(-Math.pow((clamped - 0.96) / 0.14, 2)) * 0.26;
  return baseRadius * (0.9 + buttFlare + gripSwell + neckFlare);
}

/**
 * Builds a smooth oval-section variable-radius sculpted haft along any 3D curve.
 * Generates clean normals and tiled UVs so wood grain and galaxy nebula textures wrap crisply.
 */
export function createTaperedCurvedHaftGeometry(
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  tubularSegments = 28,
  radialSegments = 16,
  ovalZScale = 0.78,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    tangent.copy(frames.tangents[i]).normalize();
    right.crossVectors(tangent, up);
    if (right.lengthSq() < 1e-4) {
      right.set(1, 0, 0);
    } else {
      right.normalize();
    }
    const r = evaluateAxeHaftRadius(baseRadius, t);

    for (let j = 0; j <= radialSegments; j++) {
      const ang = (j / radialSegments) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      v.copy(pt)
        .addScaledVector(right, cosA * r)
        .addScaledVector(up, sinA * r * ovalZScale);

      positions.push(v.x, v.y, v.z);
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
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
 * Creates a soft vertical rising light-mist column rising from each stone pedestal
 * behind Rare (emerald), Epic (violet), Legendary (amber), and Mythic (cosmic) axes.
 */
export function createVerticalAuraColumnTexture(
  bottomRgba: string,
  midRgba: string,
  topRgba: string,
  sparkleHex: string,
  seed: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const parseRgba = (s: string): [number, number, number, number] => {
    const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return [255, 255, 255, 0.5];
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
  };

  const cBot = parseRgba(bottomRgba);
  const cMid = parseRgba(midRgba);
  const cTop = parseRgba(topRgba);

  for (let y = 0; y < h; y++) {
    const v = 1 - y / (h - 1); // 0 at bottom pedestal, 1 at top fade-out
    const col = v < 0.45 ? cBot.map((b, k) => b + (cMid[k] - b) * (v / 0.45)) : cMid.map((m, k) => m + (cTop[k] - m) * ((v - 0.45) / 0.55));
    const vFade = Math.pow(1 - v, 1.3) * Math.min(1, v * 8.0 + 0.15);
    for (let x = 0; x < w; x++) {
      const u = Math.abs((x / (w - 1)) * 2 - 1);
      const hFade = Math.pow(Math.max(0, 1 - u), 1.85);
      const alpha = Math.max(0, Math.min(1, col[3] * vFade * hFade));
      const idx = (y * w + x) * 4;
      img.data[idx] = Math.round(col[0]);
      img.data[idx + 1] = Math.round(col[1]);
      img.data[idx + 2] = Math.round(col[2]);
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  // Delicate rising stardust / ember flecks baked softly inside the light column
  const rng = seededRand(seed);
  for (let i = 0; i < 34; i++) {
    const sx = w * 0.18 + rng() * w * 0.64;
    const sy = h * 0.12 + rng() * h * 0.8;
    const rad = 2 + rng() * 5.5;
    if (rng() > 0.6) {
      drawFourPointStar(ctx, sx, sy, rad * 2.1, rad * 0.5, sparkleHex);
    } else {
      ctx.fillStyle = sparkleHex;
      ctx.globalAlpha = 0.25 + rng() * 0.55;
      ctx.beginPath();
      ctx.arc(sx, sy, rad * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates vivid stylized flickering fire-lick halo texture tailored for
 * the Legendary Sunfire Waraxe's curved twin wings!
 */
export function createSunfireFlameSilhouetteTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  const rng = seededRand(7741);
  // Dual blazing sun cores centered behind the left & right wings
  for (const cx of [s * 0.28, s * 0.72]) {
    const rg = ctx.createRadialGradient(cx, s * 0.5, 18, cx, s * 0.5, 165);
    rg.addColorStop(0, 'rgba(254, 249, 195, 0.78)');
    rg.addColorStop(0.35, 'rgba(251, 146, 60, 0.54)');
    rg.addColorStop(0.7, 'rgba(234, 88, 12, 0.22)');
    rg.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, s, s);
  }

  // Soft wispy curling flame plumes radiating upward & outward off both horns (zero sharp polygon edges)
  ctx.save();
  ctx.filter = 'blur(8px)';
  for (let i = 0; i < 46; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ang = (i / 23) * Math.PI * 0.92 - Math.PI * 0.46;
    const rad = 108 + rng() * 58;
    const fx = s * 0.5 + side * Math.cos(ang) * rad * 1.12;
    const fy = s * 0.52 + Math.sin(ang) * rad * 1.0 - 12;
    const tipX = fx + side * (18 + rng() * 32);
    const tipY = fy - (34 + rng() * 54);
    const fg = ctx.createLinearGradient(fx, fy, tipX, tipY);
    fg.addColorStop(0, 'rgba(254, 240, 138, 0.58)');
    fg.addColorStop(0.42, 'rgba(249, 115, 22, 0.36)');
    fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.strokeStyle = fg;
    ctx.lineWidth = 14 + rng() * 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx, fy + 8);
    ctx.quadraticCurveTo(fx + side * (12 + rng() * 14), fy - 22, tipX, tipY);
    ctx.stroke();
  }
  ctx.restore();

  // Warm soft ember motes drifting inside the halo
  for (let i = 0; i < 24; i++) {
    const ex = s * 0.14 + rng() * s * 0.72;
    const ey = s * 0.1 + rng() * s * 0.8;
    const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 6 + rng() * 10);
    eg.addColorStop(0, 'rgba(254, 249, 195, 0.8)');
    eg.addColorStop(0.5, 'rgba(251, 146, 60, 0.4)');
    eg.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = eg;
    ctx.fillRect(ex - 18, ey - 18, 36, 36);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an intricate multi-band glowing cosmic Saturn texture with icy-cyan,
 * champagne-gold, and deep violet atmospheric bands matching Cosmic Doomsday.
 */
export function createRichSaturnTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#a5f3fc');
  g.addColorStop(0.18, '#38bdf8');
  g.addColorStop(0.32, '#e0f2fe');
  g.addColorStop(0.46, '#818cf8');
  g.addColorStop(0.58, '#c084fc');
  g.addColorStop(0.72, '#fef08a');
  g.addColorStop(0.86, '#38bdf8');
  g.addColorStop(1, '#312e81');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle swirling storm streaks
  const rng = seededRand(8821);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, rng() * h, w, 2 + rng() * 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds tightly-wrapped chunky diagonal cloth/rawhide bandage strips around the lower
 * Woodsman Axe handle with zero gaps, matching image_3c79a9d1.png.
 */
export function createWoodsmanClothWrapGroup(
  curve: THREE.CatmullRomCurve3,
  shaftBaseRadius: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): THREE.Group {
  const wraps = new THREE.Group();
  const clothColors = [0xa18666, 0x866b4e, 0xae9475, 0x7b6146, 0x997f60];
  const pt = new THREE.Vector3();
  const bandCount = 9;
  for (let i = 0; i < bandCount; i++) {
    const t = 0.08 + i * 0.036;
    curve.getPointAt(t, pt);
    const r = evaluateAxeHaftRadius(shaftBaseRadius, t) * 1.08;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: clothColors[i % clothColors.length],
        roughness: 0.92,
        metalness: 0.02,
      }),
    );
    // Thick slightly tilted overlapping bandage coil hugging the oval haft cleanly
    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(r * 1.05, r * 1.09, 0.056, 14)),
      mat,
    );
    band.position.set(pt.x, pt.y, pt.z);
    band.scale.set(1.02, 1.0, 0.84);
    band.rotation.z = -0.14 + (i % 2 === 0 ? 0.08 : -0.05);
    band.rotation.x = 0.05;
    wraps.add(band);

    // Subtle dark stitched seam groove rim between bandage strips
    const seam = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(r * 1.05, 0.0085, 6, 16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 0.95, metalness: 0.0 })),
    );
    seam.position.set(pt.x, pt.y + 0.026, pt.z);
    seam.scale.set(1.02, 0.84, 1.0);
    seam.rotation.x = Math.PI / 2 + 0.16;
    seam.rotation.y = 0.08;
    wraps.add(seam);
  }
  return wraps;
}

/**
 * Builds tightly-wrapped solid diagonal leather-wrap coils with crisp metallic ferrules
 * hugging any straight or curved axe handle with zero floating ring gaps.
 */
export function createSculptedLeatherWrapGroup(
  curve: THREE.CatmullRomCurve3 | null,
  startY: number,
  endY: number,
  totalH: number,
  shaftBaseRadius: number,
  count: number,
  colorHex: number,
  trimHex: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): THREE.Group {
  const wraps = new THREE.Group();
  const baseCol = new THREE.Color(colorHex);
  const altCol = baseCol.clone().multiplyScalar(0.76);
  const matA = trackMat(new THREE.MeshStandardMaterial({ color: baseCol, roughness: 0.82, metalness: 0.08 }));
  const matB = trackMat(new THREE.MeshStandardMaterial({ color: altCol, roughness: 0.86, metalness: 0.06 }));
  const seamMat = trackMat(new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.28, metalness: 0.82 }));
  const ridgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x160f0c, roughness: 0.94, metalness: 0.02 }));
  const pt = new THREE.Vector3();
  const stepH = (endY - startY) / Math.max(1, count - 1);

  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    const y = startY + (endY - startY) * u;
    const t = Math.max(0.02, Math.min(0.95, y / totalH));
    let x = 0;
    let slopeZ = 0;
    if (curve) {
      curve.getPointAt(t, pt);
      x = pt.x;
      const tan = curve.getTangentAt(t);
      slopeZ = Math.atan2(-tan.x, tan.y);
    }
    const r = evaluateAxeHaftRadius(shaftBaseRadius, t) * 1.1;
    const isEnd = i === 0 || i === count - 1;
    if (isEnd) {
      const ferrule = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(r * 1.12, r * 1.16, Math.max(0.036, stepH * 0.68), 16)),
        seamMat,
      );
      ferrule.position.set(x, y, 0);
      ferrule.scale.set(1.02, 1.0, 0.84);
      ferrule.rotation.z = slopeZ;
      wraps.add(ferrule);
    } else {
      const sleeve = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(r * 1.06, r * 1.08, stepH * 1.08, 14)),
        i % 2 === 0 ? matA : matB,
      );
      sleeve.position.set(x, y, 0);
      sleeve.scale.set(1.02, 1.0, 0.84);
      sleeve.rotation.z = slopeZ;
      wraps.add(sleeve);

      // Tight diagonal raised cord seam hugging the leather sleeve
      const cord = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(r * 1.07, 0.009, 6, 16)), ridgeMat);
      cord.position.set(x, y + stepH * 0.36, 0);
      cord.scale.set(1.02, 0.84, 1.0);
      cord.rotation.x = Math.PI / 2 + 0.24;
      cord.rotation.y = slopeZ;
      wraps.add(cord);
    }
  }
  return wraps;
}

/**
 * Builds the sleek ornate winged GOLD collar frame hugging the Emerald Greataxe
 * centerpiece with FLUSH surface-conforming forged gold relief arcs that follow the
 * exact tapered wedge blade cheek (zero floating spaghetti wires from side angles!).
 */
export function createEmeraldGoldWingFrame(
  headDepth: number,
  goldMat: THREE.Material,
  gemMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  sampleSurfaceZ?: (x: number, y: number) => number,
): THREE.Group {
  const frame = new THREE.Group();
  const getZ = sampleSurfaceZ ?? (() => headDepth * 0.5);
  const centerHalfZ = getZ(0, 0);

  // Compact vertical central golden socket shield matching the tapered socket thickness
  const coreShape = new THREE.Shape();
  coreShape.moveTo(0, 0.25);
  coreShape.quadraticCurveTo(0.11, 0.16, 0.14, 0);
  coreShape.quadraticCurveTo(0.11, -0.16, 0, -0.26);
  coreShape.quadraticCurveTo(-0.11, -0.16, -0.14, 0);
  coreShape.quadraticCurveTo(-0.11, 0.16, 0, 0.25);
  coreShape.closePath();

  const coreDepth = centerHalfZ * 2 + 0.018;
  const coreGeo = trackGeo(
    new THREE.ExtrudeGeometry(coreShape, {
      depth: coreDepth,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  coreGeo.translate(0, 0, -coreDepth * 0.5);
  frame.add(new THREE.Mesh(coreGeo, goldMat));

  // Helper builds low-profile forged relief rib tightly seated along the curved tapered blade cheek
  const addFlushRelief = (ptsXY: ReadonlyArray<[number, number]>, zSign: number, radius: number) => {
    const curvePts = ptsXY.map(([px, py]) => new THREE.Vector3(px, py, zSign * (getZ(px, py) + 0.002)));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const geo = trackGeo(new THREE.TubeGeometry(curve, 14, radius, 8, false));
    // Flatten radial Z thickness slightly into an inlaid forged relief bar hugging the cheek
    const pAttr = geo.attributes.position;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < pAttr.count; i++) {
      const vx = pAttr.getX(i);
      const vy = pAttr.getY(i);
      const vz = pAttr.getZ(i);
      const baseZ = zSign * getZ(vx, vy);
      tmp.set(vx, vy, baseZ + (vz - baseZ) * 0.58);
      pAttr.setZ(i, tmp.z);
    }
    pAttr.needsUpdate = true;
    geo.computeVertexNormals();
    frame.add(new THREE.Mesh(geo, goldMat));
  };

  for (const side of [-1, 1]) {
    for (const zSign of [-1, 1]) {
      addFlushRelief(
        [
          [side * 0.06, 0.13],
          [side * 0.17, 0.19],
          [side * 0.27, 0.28],
        ],
        zSign,
        0.02,
      );
      addFlushRelief(
        [
          [side * 0.06, -0.13],
          [side * 0.17, -0.19],
          [side * 0.27, -0.28],
        ],
        zSign,
        0.02,
      );
      addFlushRelief(
        [
          [side * 0.1, 0.0],
          [side * 0.22, 0.0],
        ],
        zSign,
        0.016,
      );
    }
  }

  // Prominent protruding central emerald diamond gem seated cleanly on BOTH faces!
  for (const zSign of [-1, 1]) {
    const bezel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.114, 0)), goldMat);
    bezel.scale.set(1.06, 1.44, 0.42);
    bezel.position.z = zSign * (centerHalfZ + 0.02);
    const centerGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.084, 0)), gemMat);
    centerGem.scale.set(0.95, 1.38, 0.58);
    centerGem.position.z = zSign * (centerHalfZ + 0.038);
    frame.add(bezel, centerGem);
  }

  // Upper crown & lower shaft-collar emerald diamond studs seated directly onto the surface
  for (const [gy, gs] of [
    [0.24, 0.04],
    [-0.26, 0.038],
    [-0.4, 0.034],
  ]) {
    const zBase = Math.max(getZ(0, gy), 0.034);
    const sb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(gs * 1.42, 0)), goldMat);
    sb.scale.set(1.05, 1.35, 0.52);
    sb.position.set(0, gy, zBase + 0.012);
    const sg = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(gs, 0)), gemMat);
    sg.scale.set(0.95, 1.35, 0.7);
    sg.position.set(0, gy, zBase + 0.028);
    frame.add(sb, sg);
  }
  return frame;
}

/**
 * Builds the seamless 5-rib jagged obsidian spinal collar with outward-curving
 * thorn spikes following the exact curved haft tangent (Epic Void Cleaver).
 */
export function createVoidObsidianSpine(
  headY: number,
  darkMat: THREE.Material,
  boneMat: THREE.Material,
  glowMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  shaftCurve?: THREE.CatmullRomCurve3 | null,
): THREE.Group {
  const spine = new THREE.Group();
  const topStop = headY - 0.06;
  const pt = new THREE.Vector3();
  for (let i = 0; i < 5; i++) {
    const y = headY - 0.17 - i * 0.082;
    let x = 0.0;
    let rz = 0;
    if (shaftCurve) {
      const t = Math.max(0.1, Math.min(0.98, y / topStop));
      shaftCurve.getPointAt(t, pt);
      x = pt.x;
      const tan = shaftCurve.getTangentAt(t);
      rz = Math.atan2(-tan.x, tan.y) * 0.6;
    }
    const width = 0.132 - i * 0.013;
    const ribShape = new THREE.Shape();
    ribShape.moveTo(0, 0.036);
    ribShape.lineTo(width * 0.62, 0.024);
    ribShape.lineTo(width, -0.022);
    ribShape.lineTo(width * 0.44, -0.024);
    ribShape.lineTo(0, -0.042);
    ribShape.lineTo(-width * 0.44, -0.024);
    ribShape.lineTo(-width, -0.022);
    ribShape.lineTo(-width * 0.62, 0.024);
    ribShape.closePath();

    const depth = 0.11 - i * 0.006;
    const rGeo = trackGeo(
      new THREE.ExtrudeGeometry(ribShape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.005,
        bevelSegments: 2,
      }),
    );
    rGeo.translate(0, 0, -depth * 0.5);
    const rib = new THREE.Mesh(rGeo, i % 2 === 0 ? darkMat : boneMat);
    rib.position.set(x, y, 0);
    rib.rotation.z = rz;
    spine.add(rib);

    if (i < 4) {
      const node = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.02 - i * 0.0018, 0)), glowMat);
      node.scale.set(0.8, 1.32, 0.85);
      node.position.set(x, y - 0.004, depth * 0.5 + 0.012);
      spine.add(node);
    }
  }
  return spine;
}

/**
 * Builds the sweeping sculpted FLUSH golden dragon-wing filigree frame wrapping
 * tightly across the tapered volcanic blade cheeks of the Legendary Sunfire Waraxe
 * (zero detached floating wires visible from 3/4 side views!).
 */
export function createSunfireDragonWingFrame(
  headDepth: number,
  goldMat: THREE.Material,
  sunGemMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  sampleSurfaceZ?: (x: number, y: number) => number,
): THREE.Group {
  const frame = new THREE.Group();
  const getZ = sampleSurfaceZ ?? (() => headDepth * 0.5);
  const centerHalfZ = getZ(0, 0);

  // Sleek sculpted golden diamond hub matching the tapered socket thickness
  const hubShape = new THREE.Shape();
  hubShape.moveTo(0, 0.28);
  hubShape.quadraticCurveTo(0.13, 0.16, 0.18, 0);
  hubShape.quadraticCurveTo(0.13, -0.16, 0, -0.3);
  hubShape.quadraticCurveTo(-0.13, -0.16, -0.18, 0);
  hubShape.quadraticCurveTo(-0.13, 0.16, 0, 0.28);
  hubShape.closePath();

  const hubDepth = centerHalfZ * 2 + 0.022;
  const hubGeo = trackGeo(
    new THREE.ExtrudeGeometry(hubShape, {
      depth: hubDepth,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  hubGeo.translate(0, 0, -hubDepth * 0.5);
  frame.add(new THREE.Mesh(hubGeo, goldMat));

  // Helper builds crisp inlaid forged dragon-talon relief hugging the exact curved tapered cheek!
  const addFlushTalon = (ptsXY: ReadonlyArray<[number, number]>, zSign: number, radius: number) => {
    const curvePts = ptsXY.map(([px, py]) => new THREE.Vector3(px, py, zSign * (getZ(px, py) + 0.002)));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const geo = trackGeo(new THREE.TubeGeometry(curve, 16, radius, 8, false));
    const pAttr = geo.attributes.position;
    for (let i = 0; i < pAttr.count; i++) {
      const vx = pAttr.getX(i);
      const vy = pAttr.getY(i);
      const vz = pAttr.getZ(i);
      const baseZ = zSign * getZ(vx, vy);
      pAttr.setZ(i, baseZ + (vz - baseZ) * 0.56);
    }
    pAttr.needsUpdate = true;
    geo.computeVertexNormals();
    frame.add(new THREE.Mesh(geo, goldMat));
  };

  for (const side of [-1, 1]) {
    for (const zSign of [-1, 1]) {
      addFlushTalon(
        [
          [side * 0.07, 0.15],
          [side * 0.21, 0.23],
          [side * 0.34, 0.38],
        ],
        zSign,
        0.024,
      );
      addFlushTalon(
        [
          [side * 0.12, 0.04],
          [side * 0.27, 0.11],
          [side * 0.42, 0.13],
        ],
        zSign,
        0.02,
      );
      addFlushTalon(
        [
          [side * 0.12, -0.06],
          [side * 0.28, -0.1],
          [side * 0.4, -0.2],
        ],
        zSign,
        0.019,
      );
      addFlushTalon(
        [
          [side * 0.07, -0.17],
          [side * 0.2, -0.26],
          [side * 0.28, -0.37],
        ],
        zSign,
        0.022,
      );
    }
  }

  // Prominent protruding blazing sun-core diamond gem seated inside a dark bronze stepped bezel!
  for (const zSign of [-1, 1]) {
    const bezel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.138, 0)), goldMat);
    bezel.scale.set(1.06, 1.5, 0.42);
    bezel.position.z = zSign * (centerHalfZ + 0.022);
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.098, 0)), sunGemMat);
    gem.scale.set(0.96, 1.44, 0.6);
    gem.position.z = zSign * (centerHalfZ + 0.044);
    frame.add(bezel, gem);
  }

  // Upper & lower collar sun-gem studs seated cleanly onto the socket surface
  for (const gy of [0.27, -0.29]) {
    const zBase = Math.max(getZ(0, gy), 0.036);
    const sg = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.034, 0)), sunGemMat);
    sg.scale.set(0.95, 1.38, 0.65);
    sg.position.set(0, gy, zBase + 0.018);
    frame.add(sg);
  }

  return frame;
}

/**
 * Builds the gleaming faceted outer icy-cyan-to-violet crystal armor border frame
 * encircling the Cosmic Doomsday blades and open central Saturn portal with wide galaxy windows!
 */
export function createCosmicOuterCrystalFrameShape(halfSpan: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h * 0.5;
  const pad = 0.028;
  const hs = halfSpan + pad;
  const hhp = hh + pad * 0.85;

  s.moveTo(0, hhp * 0.46);
  s.lineTo(hs * 0.36, hhp * 0.56);
  s.lineTo(hs * 0.82, hhp * 1.1);
  s.lineTo(hs * 1.07, hhp * 0.32);
  s.lineTo(hs * 1.0, 0);
  s.lineTo(hs * 1.07, -hhp * 0.34);
  s.lineTo(hs * 0.82, -hhp * 1.1);
  s.lineTo(hs * 0.36, -hhp * 0.56);
  s.lineTo(0, -hhp * 0.46);
  s.lineTo(-hs * 0.36, -hhp * 0.56);
  s.lineTo(-hs * 0.82, -hhp * 1.1);
  s.lineTo(-hs * 1.07, -hhp * 0.34);
  s.lineTo(-hs * 1.0, 0);
  s.lineTo(-hs * 1.07, hhp * 0.32);
  s.lineTo(-hs * 0.82, hhp * 1.1);
  s.lineTo(-hs * 0.36, hhp * 0.56);
  s.closePath();

  // Wide left inner galaxy cutout window so deep-space nebula & constellations shine clearly!
  const leftWin = new THREE.Path();
  leftWin.moveTo(-halfSpan * 0.38, hh * 0.42);
  leftWin.lineTo(-halfSpan * 0.76, hh * 0.92);
  leftWin.lineTo(-halfSpan * 0.94, hh * 0.28);
  leftWin.lineTo(-halfSpan * 0.89, 0);
  leftWin.lineTo(-halfSpan * 0.94, -hh * 0.28);
  leftWin.lineTo(-halfSpan * 0.76, -hh * 0.92);
  leftWin.lineTo(-halfSpan * 0.38, -hh * 0.42);
  leftWin.closePath();
  s.holes.push(leftWin);

  // Wide right inner galaxy cutout window
  const rightWin = new THREE.Path();
  rightWin.moveTo(halfSpan * 0.38, hh * 0.42);
  rightWin.lineTo(halfSpan * 0.38, -hh * 0.42);
  rightWin.lineTo(halfSpan * 0.76, -hh * 0.92);
  rightWin.lineTo(halfSpan * 0.94, -hh * 0.28);
  rightWin.lineTo(halfSpan * 0.89, 0);
  rightWin.lineTo(halfSpan * 0.94, hh * 0.28);
  rightWin.lineTo(halfSpan * 0.76, hh * 0.92);
  rightWin.closePath();
  s.holes.push(rightWin);

  // Center circular Saturn portal cutout
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, Math.min(halfSpan, hh) * 0.43, 0, Math.PI * 2, true);
  s.holes.push(centerHole);

  return s;
}
