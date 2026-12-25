import { clamp } from './timRigMath';

export interface ClothBoneChain {
  id: string;
  count: number;
  segLength: number;
  anglesX: number[];
  velsX: number[];
  anglesZ: number[];
  velsZ: number[];
  hitStrength: number;
  minX: number;
  maxX: number;
  maxZ: number;
}

export interface ClothChainConfig {
  restX: number;
  restZ?: number;
  stiffness: number;
  damping: number;
  waveSpeed: number;
  waveAmp: number;
  breeze: number;
  reactivity: number;
  phase: number;
  /** Optional minimum bend angles per bone from body/limb collisions */
  collidersMinX?: number[];
  /** Optional maximum bend angles per bone from body/limb collisions */
  collidersMaxX?: number[];
  /** Optional lateral target push from limb collision */
  collidersMinZ?: number[];
}

export interface LegCollisionInput {
  hipRotX: number;
  kneeRotX: number;
  hipRotZ: number;
  /** Approximate forward/back surface offset of thigh & shin in local tabard coordinates */
  thighHalfDepth: number;
}

export interface ClothColliderResult {
  minX: number[];
  hitAmount: number;
}

export function createClothChain(
  id: string,
  count: number,
  segLength: number,
  restX = 0.04,
  minX = -0.35,
  maxX = 1.45,
  maxZ = 0.55,
): ClothBoneChain {
  const safeCount = Math.max(2, Math.min(4, Math.floor(count)));
  return {
    id,
    count: safeCount,
    segLength,
    anglesX: new Array<number>(safeCount).fill(restX),
    velsX: new Array<number>(safeCount).fill(0),
    anglesZ: new Array<number>(safeCount).fill(0),
    velsZ: new Array<number>(safeCount).fill(0),
    hitStrength: 0,
    minX,
    maxX,
    maxZ,
  };
}

/**
 * Injects an immediate angular velocity impulse (e.g., user click/flick or MCP impulse_fabric).
 */
export function applyChainImpulse(
  chain: ClothBoneChain,
  impulseX: number,
  impulseZ = 0,
  tipBias = 1.35,
): void {
  const safeX = Number.isFinite(impulseX) ? clamp(impulseX, -12, 12) : 0;
  const safeZ = Number.isFinite(impulseZ) ? clamp(impulseZ, -8, 8) : 0;
  for (let i = 0; i < chain.count; i++) {
    const w = 0.55 + (i / Math.max(1, chain.count - 1)) * (tipBias - 0.55);
    chain.velsX[i] = clamp(chain.velsX[i] + safeX * w, -18, 18);
    chain.velsZ[i] = clamp(chain.velsZ[i] + safeZ * w, -12, 12);
  }
  chain.hitStrength = Math.max(chain.hitStrength, clamp(Math.abs(safeX) * 0.16, 0, 1));
}

/**
 * Computes per-bone minimum deflection angle (positive = pushed outward away from body)
 * when Tim's legs advance toward the FRONT tabard.
 * Note: In Three.js leg rig, NEGATIVE leg.rotation.x swings the leg FORWARD (+Z).
 */
export function computeFrontTabardColliders(
  leftLeg: LegCollisionInput,
  rightLeg: LegCollisionInput,
  boneCount: number,
  segLength: number,
  tabardOffsetZ: number,
): ClothColliderResult {
  const minX = new Array<number>(boneCount).fill(0);
  // Maximum forward-advancing leg angle (negative hipRotX -> positive forward swing)
  const leftFwd = Math.max(0, -leftLeg.hipRotX);
  const rightFwd = Math.max(0, -rightLeg.hipRotX);
  const maxFwd = Math.max(leftFwd, rightFwd);
  const dominantKnee = leftFwd >= rightFwd ? leftLeg.kneeRotX : rightLeg.kneeRotX;
  // Positive kneeRotX bends shin backward, reducing lower-hem poke slightly but keeping thigh/knee push
  const kneeForward = Math.max(0, maxFwd - dominantKnee * 0.52);

  let hitAmount = 0;
  for (let i = 0; i < boneCount; i++) {
    // World reach at the distal end of bone i so the whole segment clears the thigh corner
    const reachY = (i + 1.0) * segLength;
    // Where the advancing leg's front surface sits in Z relative to hip center
    const legAngleAtBone = i === 0 ? maxFwd : kneeForward;
    const legSurfaceZ = Math.sin(legAngleAtBone) * reachY + leftLeg.thighHalfDepth;
    const penetration = legSurfaceZ - tabardOffsetZ;

    if (penetration > 0) {
      // Push outward cleanly so cloth wraps smoothly over advancing thigh and knee
      const reqAngle = Math.atan2(penetration, Math.max(0.06, segLength)) * (i === 0 ? 0.92 : 0.68);
      minX[i] = clamp(reqAngle + 0.06, 0, 1.38);
      hitAmount = Math.max(hitAmount, clamp(penetration / 0.14, 0, 1));
    }
  }

  return { minX, hitAmount };
}

/**
 * Computes per-bone minimum deflection angle (positive = pushed backward away from calves)
 * when Tim's legs swing BACKWARD toward the BACK tabard.
 * Note: In Three.js leg rig, POSITIVE leg.rotation.x swings the leg BACKWARD (-Z).
 */
export function computeBackTabardColliders(
  leftLeg: LegCollisionInput,
  rightLeg: LegCollisionInput,
  boneCount: number,
  segLength: number,
  tabardOffsetZ: number,
): ClothColliderResult {
  const minX = new Array<number>(boneCount).fill(0);
  const leftBack = Math.max(0, leftLeg.hipRotX);
  const rightBack = Math.max(0, rightLeg.hipRotX);
  const maxBack = Math.max(leftBack, rightBack);
  const dominantKnee = leftBack >= rightBack ? leftLeg.kneeRotX : rightLeg.kneeRotX;
  // Positive kneeRotX bends shin further BACKWARD, kicking the lower back tabard harder!
  const kneeBack = maxBack + dominantKnee * 0.58;

  let hitAmount = 0;
  for (let i = 0; i < boneCount; i++) {
    const reachY = (i + 1.0) * segLength;
    const legAngleAtBone = i === 0 ? maxBack : kneeBack;
    const legSurfaceZ = Math.sin(legAngleAtBone) * reachY + leftLeg.thighHalfDepth;
    const penetration = legSurfaceZ - tabardOffsetZ;

    if (penetration > 0) {
      const reqAngle = Math.atan2(penetration, Math.max(0.06, segLength)) * (i === 0 ? 0.94 : 0.62);
      minX[i] = clamp(reqAngle + 0.08, 0, 1.42);
      hitAmount = Math.max(hitAmount, clamp(penetration / 0.14, 0, 1));
    }
  }

  return { minX, hitAmount };
}

/**
 * Computes lateral hip flap deflection from side leg spread + arm swing collision.
 */
export function computeHipFlapColliders(
  legRotX: number,
  legSpreadOutward: number,
  armSwingAbs: number,
  boneCount: number,
): ClothColliderResult {
  const minX = new Array<number>(boneCount).fill(0);
  const legPush = Math.abs(legRotX) * 0.34 + Math.max(0, legSpreadOutward) * 0.9;
  const armPush = Math.max(0, armSwingAbs - 0.18) * 0.24;
  const totalPush = legPush + armPush;
  const hitAmount = clamp(totalPush / 0.42, 0, 1);
  for (let i = 0; i < boneCount; i++) {
    minX[i] = clamp(totalPush * (i === 0 ? 0.9 : 0.65), 0, 1.12);
  }
  return { minX, hitAmount };
}

/**
 * Steps a multi-bone cloth chain with second-order springs, wave flutter, parent lag,
 * and hard collision push-out constraints so legs/armor physically hit and wrap the cloth.
 */
export function solveClothChain(
  chain: ClothBoneChain,
  cfg: ClothChainConfig,
  dt: number,
  elapsedTime: number,
): void {
  const safeDt = clamp(dt, 0, 0.055);
  const substeps = 2;
  const h = safeDt / substeps;
  const scale = clamp(cfg.reactivity, 0.35, 2.2);
  let frameHit = 0;

  for (let i = 0; i < chain.count; i++) {
    // Lower bones are slightly softer so tips trail gracefully behind root
    const flexFactor = 1 - i * 0.18;
    const k = cfg.stiffness * flexFactor * scale;
    const c = cfg.damping * Math.sqrt(flexFactor * scale);

    // Subtle traveling wind ripple target unique per bone
    const wave =
      Math.sin(elapsedTime * cfg.waveSpeed - i * 1.15 + cfg.phase) * cfg.waveAmp * (0.45 + i * 0.42) * cfg.breeze;
    const flutterZ =
      Math.cos(elapsedTime * cfg.waveSpeed * 0.72 - i * 0.9 + cfg.phase * 1.3) *
      cfg.waveAmp *
      0.32 *
      cfg.breeze;

    // Only root holds full rest angle; lower bones hang straight down relative to parent + slight curl
    const baseTargetX = i === 0 ? cfg.restX : cfg.restX * 0.22;
    const targetX = baseTargetX + wave;
    const targetZ = (i === 0 ? (cfg.restZ ?? 0) : 0) + flutterZ;

    for (let s = 0; s < substeps; s++) {
      const fx = (targetX - chain.anglesX[i]) * k - chain.velsX[i] * c;
      chain.velsX[i] += fx * h;
      chain.anglesX[i] += chain.velsX[i] * h;

      const fz = (targetZ - chain.anglesZ[i]) * k * 0.85 - chain.velsZ[i] * c * 0.9;
      chain.velsZ[i] += fz * h;
      chain.anglesZ[i] += chain.velsZ[i] * h;
    }

    // Hard collision push-out: body/limb physically hits the bone and transfers kick velocity!
    const colMinX = cfg.collidersMinX?.[i];
    if (colMinX !== undefined && chain.anglesX[i] < colMinX) {
      const pen = colMinX - chain.anglesX[i];
      chain.anglesX[i] = colMinX;
      chain.velsX[i] = Math.max(chain.velsX[i], pen * 10.5);
      frameHit = Math.max(frameHit, clamp(pen / 0.28, 0, 1));
    }

    const colMaxX = cfg.collidersMaxX?.[i];
    if (colMaxX !== undefined && chain.anglesX[i] > colMaxX) {
      chain.anglesX[i] = colMaxX;
      chain.velsX[i] = Math.min(0, chain.velsX[i]);
    }

    const colMinZ = cfg.collidersMinZ?.[i];
    if (colMinZ !== undefined && chain.anglesZ[i] < colMinZ) {
      chain.anglesZ[i] = colMinZ;
      chain.velsZ[i] = Math.max(0, chain.velsZ[i]);
    }

    chain.anglesX[i] = clamp(chain.anglesX[i], chain.minX, chain.maxX);
    chain.anglesZ[i] = clamp(chain.anglesZ[i], -chain.maxZ, chain.maxZ);

    if (!Number.isFinite(chain.anglesX[i]) || !Number.isFinite(chain.velsX[i])) {
      chain.anglesX[i] = baseTargetX;
      chain.velsX[i] = 0;
    }
    if (!Number.isFinite(chain.anglesZ[i]) || !Number.isFinite(chain.velsZ[i])) {
      chain.anglesZ[i] = 0;
      chain.velsZ[i] = 0;
    }
  }

  // Smooth decay for hit strength telemetry (drives subtle UI/bone glow!)
  chain.hitStrength = Math.max(frameHit, chain.hitStrength * Math.exp(-safeDt * 6.5));
}

export interface SampledClothVertex {
  x: number;
  y: number;
  z: number;
}

/**
 * Integrates the solved bone chain forward kinematics to sample exact smooth local (x, y, z)
 * offset at normalized length v in [0, 1]. Guaranteed pinned at (0, 0, 0) when v = 0.
 * Positive anglesX bends outward toward +Z (mirroring -rotation.x on Three.js hanging pivots).
 */
export function sampleChainPoint(chain: ClothBoneChain, v: number): SampledClothVertex {
  const safeV = clamp(v, 0, 1);
  if (safeV <= 0) {
    return { x: 0, y: 0, z: 0 };
  }

  const totalLen = chain.count * chain.segLength;
  let remaining = safeV * totalLen;
  let x = 0;
  let y = 0;
  let z = 0;
  let cumX = 0;
  let cumZ = 0;

  for (let i = 0; i < chain.count && remaining > 0; i++) {
    const step = Math.min(remaining, chain.segLength);
    // Smooth blend into next bone angle across segment for supple cloth drape
    const localT = step / chain.segLength;
    const prevAngleX = i === 0 ? 0 : chain.anglesX[i - 1] * 0.12;
    const curX = chain.anglesX[i];
    cumX += prevAngleX * (1 - localT) + curX;
    cumZ += chain.anglesZ[i];

    // Forward kinematics of hanging vector (0, -step, 0) tilted outward (+Z) by cumX and sideways by cumZ
    const sinX = Math.sin(cumX);
    const cosX = Math.cos(cumX);
    const sinZ = Math.sin(cumZ);
    const cosZ = Math.cos(cumZ);

    y -= step * cosX * cosZ;
    z += step * sinX;
    x += step * cosX * sinZ;

    remaining -= step;
  }

  return { x, y, z };
}
