import type { TimAnimation, TimExpression } from './timTypes';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface SpringState {
  value: number;
  velocity: number;
  stiffness: number;
  damping: number;
  maxAbs: number;
}

export function createSpring(
  initialValue = 0,
  stiffness = 110,
  damping = 11,
  maxAbs = 0.65,
): SpringState {
  return {
    value: initialValue,
    velocity: 0,
    stiffness,
    damping,
    maxAbs,
  };
}

/**
 * Stable semi-implicit Euler second-order damped spring with sub-stepping.
 * Clamps dt so tab switches or software WebGL pauses can never destabilize hair/tassets.
 */
export function stepSpring(
  spring: SpringState,
  target: number,
  dt: number,
  stiffnessScale = 1,
): number {
  const safeDt = clamp(dt, 0, 0.06);
  const substeps = 2;
  const h = safeDt / substeps;
  const k = spring.stiffness * clamp(stiffnessScale, 0.3, 2.5);
  const c = spring.damping * Math.sqrt(clamp(stiffnessScale, 0.3, 2.5));

  for (let i = 0; i < substeps; i++) {
    const force = (target - spring.value) * k - spring.velocity * c;
    spring.velocity += force * h;
    spring.value += spring.velocity * h;
  }

  if (spring.value > spring.maxAbs) {
    spring.value = spring.maxAbs;
    spring.velocity = Math.min(0, spring.velocity);
  } else if (spring.value < -spring.maxAbs) {
    spring.value = -spring.maxAbs;
    spring.velocity = Math.max(0, spring.velocity);
  }

  if (!Number.isFinite(spring.value) || !Number.isFinite(spring.velocity)) {
    spring.value = target;
    spring.velocity = 0;
  }

  return spring.value;
}

/**
 * Computes exploded-layer displacement scaled cleanly by explodedAmount in [0, 1].
 */
export function computeExplodeOffset(
  baseX: number,
  baseY: number,
  baseZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  explodedAmount: number,
): Vec3Tuple {
  const t = clamp(explodedAmount, 0, 1);
  // Subtle ease-out curve so initial nudge reveals floating seams clearly
  const eased = t * (1.28 - 0.28 * t);
  return {
    x: baseX + dirX * eased,
    y: baseY + dirY * eased,
    z: baseZ + dirZ * eased,
  };
}

export interface TimPoseState {
  hipYOffset: number;
  hipXOffset: number;
  hipRot: Vec3Tuple;
  torsoRot: Vec3Tuple;
  headRot: Vec3Tuple;
  leftArmRot: Vec3Tuple;
  leftForearmRotX: number;
  rightArmRot: Vec3Tuple;
  rightForearmRotX: number;
  leftLegRot: Vec3Tuple;
  leftKneeRotX: number;
  rightLegRot: Vec3Tuple;
  rightKneeRotX: number;
  capeRotX: number;
  scarfTailRotX: number;
  scarfTailRotZ: number;
  mouthOpen: number;
  mouthSmile: number;
  eyeTrackX: number;
  eyeTrackY: number;
  leftLidClose: number;
  rightLidClose: number;
  leftBrowY: number;
  rightBrowY: number;
  leftBrowRotZ: number;
  rightBrowRotZ: number;
  blushOpacity: number;
  shadowScale: number;
  shadowOpacity: number;
}

export interface ExpressionTarget {
  leftLid: number;
  rightLid: number;
  leftBrowY: number;
  rightBrowY: number;
  leftBrowRotZ: number;
  rightBrowRotZ: number;
  mouthOpen: number;
  mouthSmile: number;
  blush: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = clamp(dt, 0, 0.1);
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}

/**
 * Computes a natural blink envelope (0 = open, 1 = fully shut).
 * Periodic double-blink every few cycles keeps Tim feeling alive.
 */
export function computeBlinkAmount(time: number): number {
  const cycle = ((time % 4.6) + 4.6) % 4.6;
  if (cycle > 4.28 && cycle < 4.46) {
    const u = (cycle - 4.28) / 0.18;
    return Math.sin(u * Math.PI);
  }
  const doubleCycle = ((time % 11.4) + 11.4) % 11.4;
  if (doubleCycle > 10.92 && doubleCycle < 11.1) {
    const u = (doubleCycle - 10.92) / 0.18;
    return Math.sin(u * Math.PI);
  }
  return 0;
}

export function getExpressionTarget(expression: TimExpression): ExpressionTarget {
  switch (expression) {
    case 'happy':
      return {
        leftLid: 0.14,
        rightLid: 0.14,
        leftBrowY: 0.35,
        rightBrowY: 0.35,
        leftBrowRotZ: 0.08,
        rightBrowRotZ: -0.08,
        mouthOpen: 0.35,
        mouthSmile: 1.0,
        blush: 0.85,
      };
    case 'surprised':
      return {
        leftLid: -0.08,
        rightLid: -0.08,
        leftBrowY: 0.95,
        rightBrowY: 0.95,
        leftBrowRotZ: 0.12,
        rightBrowRotZ: -0.12,
        mouthOpen: 1.0,
        mouthSmile: 0.0,
        blush: 0.2,
      };
    case 'wink':
      return {
        leftLid: 0.02,
        rightLid: 1.0,
        leftBrowY: 0.3,
        rightBrowY: -0.25,
        leftBrowRotZ: 0.08,
        rightBrowRotZ: -0.18,
        mouthOpen: 0.18,
        mouthSmile: 0.85,
        blush: 0.65,
      };
    case 'focused':
      return {
        leftLid: 0.28,
        rightLid: 0.28,
        leftBrowY: -0.45,
        rightBrowY: -0.45,
        leftBrowRotZ: -0.26,
        rightBrowRotZ: 0.26,
        mouthOpen: 0.0,
        mouthSmile: -0.15,
        blush: 0.0,
      };
    case 'sleepy':
      return {
        leftLid: 0.64,
        rightLid: 0.64,
        leftBrowY: -0.15,
        rightBrowY: -0.15,
        leftBrowRotZ: 0.18,
        rightBrowRotZ: -0.18,
        mouthOpen: 0.15,
        mouthSmile: -0.1,
        blush: 0.15,
      };
    case 'neutral':
    default:
      return {
        leftLid: 0.0,
        rightLid: 0.0,
        leftBrowY: 0.0,
        rightBrowY: 0.0,
        leftBrowRotZ: 0.0,
        rightBrowRotZ: 0.0,
        mouthOpen: 0.0,
        mouthSmile: 0.25,
        blush: 0.18,
      };
  }
}

/**
 * Pure procedural pose evaluator for Tim.
 * Grounding contract: hipYOffset >= -0.04 for grounded poses so soles never sink beneath y = 0.
 */
export function evaluateTimPose(
  animation: TimAnimation,
  time: number,
  expression: TimExpression,
): TimPoseState {
  const expr = getExpressionTarget(expression);
  const blink = computeBlinkAmount(time);
  const breath = Math.sin(time * 2.1);

  const pose: TimPoseState = {
    hipYOffset: 0,
    hipXOffset: 0,
    hipRot: { x: 0, y: 0, z: 0 },
    torsoRot: { x: 0, y: 0, z: 0 },
    headRot: { x: 0, y: 0, z: 0 },
    leftArmRot: { x: 0, y: 0, z: 0.09 },
    leftForearmRotX: -0.12,
    rightArmRot: { x: 0, y: 0, z: -0.09 },
    rightForearmRotX: -0.12,
    leftLegRot: { x: 0, y: 0, z: 0 },
    leftKneeRotX: 0,
    rightLegRot: { x: 0, y: 0, z: 0 },
    rightKneeRotX: 0,
    capeRotX: 0.1 + breath * 0.03,
    scarfTailRotX: 0.12 + Math.sin(time * 2.6 + 0.6) * 0.06,
    scarfTailRotZ: Math.sin(time * 1.9) * 0.05,
    mouthOpen: expr.mouthOpen,
    mouthSmile: expr.mouthSmile,
    eyeTrackX: Math.sin(time * 0.72) * 0.18 + Math.sin(time * 0.31) * 0.1,
    eyeTrackY: Math.sin(time * 0.55 + 1.2) * 0.08,
    leftLidClose: clamp(Math.max(expr.leftLid, blink), 0, 1),
    rightLidClose: clamp(Math.max(expr.rightLid, blink), 0, 1),
    leftBrowY: expr.leftBrowY,
    rightBrowY: expr.rightBrowY,
    leftBrowRotZ: expr.leftBrowRotZ,
    rightBrowRotZ: expr.rightBrowRotZ,
    blushOpacity: expr.blush,
    shadowScale: 1.0,
    shadowOpacity: 0.52,
  };

  switch (animation) {
    case 'idle': {
      const sway = Math.sin(time * 0.95);
      pose.hipYOffset = breath * 0.012;
      pose.hipXOffset = sway * 0.012;
      pose.hipRot.z = sway * 0.015;
      pose.torsoRot.x = breath * 0.024;
      pose.torsoRot.y = sway * 0.04;
      pose.headRot.x = -breath * 0.02 + Math.sin(time * 0.7) * 0.04;
      pose.headRot.y = Math.sin(time * 0.62) * 0.14;
      pose.headRot.z = sway * 0.032;
      pose.leftArmRot.x = Math.sin(time * 1.05) * 0.055;
      pose.leftArmRot.z = 0.1 + breath * 0.02;
      pose.leftForearmRotX = -0.18 + breath * 0.03;
      pose.rightArmRot.x = -Math.sin(time * 1.05) * 0.055 - 0.1;
      pose.rightArmRot.z = -0.11 - breath * 0.02;
      pose.rightForearmRotX = -0.26 + breath * 0.04;
      pose.leftLegRot.z = 0.02;
      pose.rightLegRot.z = -0.02;
      break;
    }

    case 'walk': {
      const p = time * 4.8;
      const s = Math.sin(p);
      const bob = Math.abs(Math.cos(p));
      pose.hipYOffset = bob * 0.055;
      pose.hipXOffset = s * 0.015;
      pose.hipRot.y = s * 0.09;
      pose.hipRot.z = -s * 0.03;
      pose.torsoRot.x = 0.085;
      pose.torsoRot.y = -s * 0.12;
      pose.headRot.x = -0.05 + Math.cos(p * 2) * 0.025;
      pose.headRot.y = s * 0.06;
      pose.leftLegRot.x = s * 0.56;
      pose.leftKneeRotX = Math.max(0, -Math.cos(p)) * 0.52;
      pose.rightLegRot.x = -s * 0.56;
      pose.rightKneeRotX = Math.max(0, Math.cos(p)) * 0.52;
      pose.leftArmRot.x = -s * 0.52;
      pose.leftArmRot.z = 0.12;
      pose.leftForearmRotX = -0.25 - Math.max(0, -s) * 0.25;
      pose.rightArmRot.x = s * 0.45 - 0.15;
      pose.rightArmRot.z = -0.12;
      pose.rightForearmRotX = -0.35 - Math.max(0, s) * 0.22;
      pose.capeRotX = 0.24 + bob * 0.12;
      pose.scarfTailRotX = 0.34 + Math.sin(p * 2 + 0.5) * 0.12;
      break;
    }

    case 'run': {
      const p = time * 8.4;
      const s = Math.sin(p);
      const flight = Math.abs(Math.sin(p));
      pose.hipYOffset = flight * 0.115;
      pose.hipXOffset = s * 0.02;
      pose.hipRot.y = s * 0.14;
      pose.torsoRot.x = 0.24;
      pose.torsoRot.y = -s * 0.2;
      pose.headRot.x = -0.18 + Math.cos(p * 2) * 0.04;
      pose.headRot.y = s * 0.09;
      pose.leftLegRot.x = s * 0.88;
      pose.leftKneeRotX = Math.max(0, -Math.cos(p + 0.2)) * 0.92;
      pose.rightLegRot.x = -s * 0.88;
      pose.rightKneeRotX = Math.max(0, Math.cos(p + 0.2)) * 0.92;
      pose.leftArmRot.x = -s * 0.86;
      pose.leftArmRot.z = 0.16;
      pose.leftForearmRotX = -0.82;
      pose.rightArmRot.x = s * 0.82;
      pose.rightArmRot.z = -0.16;
      pose.rightForearmRotX = -0.82;
      pose.capeRotX = 0.58 + Math.sin(p * 2) * 0.14;
      pose.scarfTailRotX = 0.68 + Math.sin(p * 2 + 0.8) * 0.18;
      pose.shadowScale = 1.0 - pose.hipYOffset * 0.9;
      pose.shadowOpacity = 0.52 - pose.hipYOffset * 1.1;
      break;
    }

    case 'jump': {
      const period = 1.55;
      const u = ((time % period) + period) % period;
      const tNorm = u / period;
      if (tNorm < 0.22) {
        const k = Math.sin((tNorm / 0.22) * (Math.PI / 2));
        pose.hipYOffset = -0.02 + k * 0.02;
        pose.torsoRot.x = 0.28 * k;
        pose.headRot.x = -0.2 * k;
        pose.leftLegRot.x = -0.35 * k;
        pose.rightLegRot.x = -0.35 * k;
        pose.leftKneeRotX = 0.58 * k;
        pose.rightKneeRotX = 0.58 * k;
        pose.leftArmRot.x = 0.42 * k;
        pose.rightArmRot.x = 0.42 * k;
        pose.leftForearmRotX = -0.35 * k;
        pose.rightForearmRotX = -0.35 * k;
      } else if (tNorm < 0.78) {
        const air = (tNorm - 0.22) / 0.56;
        const arc = 4 * air * (1 - air);
        pose.hipYOffset = arc * 0.68;
        pose.torsoRot.x = -0.08 + air * 0.18;
        pose.headRot.x = -0.14 + air * 0.16;
        pose.leftArmRot.x = -2.3 * (0.45 + 0.55 * arc);
        pose.leftArmRot.z = 0.3;
        pose.rightArmRot.x = -2.0 * (0.45 + 0.55 * arc);
        pose.rightArmRot.z = -0.3;
        pose.leftForearmRotX = -0.22;
        pose.rightForearmRotX = -0.22;
        pose.leftLegRot.x = -0.34 * arc;
        pose.leftKneeRotX = 0.52 * arc;
        pose.rightLegRot.x = 0.22 * arc;
        pose.rightKneeRotX = 0.34 * arc;
        pose.capeRotX = 0.42 + arc * 0.48;
        pose.scarfTailRotX = 0.48 + arc * 0.42;
      } else {
        const land = (tNorm - 0.78) / 0.22;
        const k = Math.sin(land * Math.PI);
        pose.torsoRot.x = 0.22 * k;
        pose.headRot.x = -0.12 * k;
        pose.leftLegRot.x = -0.22 * k;
        pose.rightLegRot.x = -0.22 * k;
        pose.leftKneeRotX = 0.36 * k;
        pose.rightKneeRotX = 0.36 * k;
        pose.leftArmRot.z = 0.2 + 0.24 * k;
        pose.rightArmRot.z = -0.2 - 0.24 * k;
        pose.capeRotX = 0.18 + 0.2 * k;
      }
      pose.shadowScale = clamp(1.0 - pose.hipYOffset * 0.52, 0.52, 1.0);
      pose.shadowOpacity = clamp(0.52 - pose.hipYOffset * 0.36, 0.2, 0.52);
      break;
    }

    case 'wave': {
      const w = Math.sin(time * 7.2);
      pose.hipYOffset = breath * 0.015;
      pose.torsoRot.z = -0.06;
      pose.torsoRot.y = 0.12;
      pose.headRot.z = 0.08 + w * 0.04;
      pose.headRot.y = -0.06;
      pose.leftArmRot.x = -2.42;
      pose.leftArmRot.z = 0.4 + w * 0.28;
      pose.leftForearmRotX = -0.35 + Math.cos(time * 7.2) * 0.24;
      pose.rightArmRot.x = -0.18;
      pose.rightArmRot.z = -0.14;
      pose.rightForearmRotX = -0.32;
      pose.mouthSmile = Math.max(pose.mouthSmile, 0.92);
      pose.blushOpacity = Math.max(pose.blushOpacity, 0.55);
      pose.eyeTrackX = 0.05;
      pose.eyeTrackY = 0.04;
      break;
    }

    case 'celebrate': {
      const p = time * 6.5;
      const hop = Math.abs(Math.sin(p));
      const sway = Math.sin(p * 0.5);
      pose.hipYOffset = hop * 0.18;
      pose.hipRot.z = sway * 0.05;
      pose.torsoRot.x = -0.08 + Math.sin(p) * 0.05;
      pose.torsoRot.y = sway * 0.14;
      pose.headRot.x = -0.1 + Math.sin(p * 2) * 0.05;
      pose.headRot.z = sway * 0.08;
      pose.leftArmRot.x = -2.62 + Math.sin(p * 2) * 0.14;
      pose.leftArmRot.z = 0.36;
      pose.leftForearmRotX = -0.22;
      pose.rightArmRot.x = -2.62 - Math.sin(p * 2) * 0.14;
      pose.rightArmRot.z = -0.36;
      pose.rightForearmRotX = -0.22;
      pose.leftLegRot.x = Math.sin(p) * 0.14;
      pose.rightLegRot.x = -Math.sin(p) * 0.14;
      pose.leftKneeRotX = hop * 0.22;
      pose.rightKneeRotX = hop * 0.22;
      pose.capeRotX = 0.32 + hop * 0.22;
      pose.mouthOpen = Math.max(pose.mouthOpen, 0.72);
      pose.mouthSmile = Math.max(pose.mouthSmile, 1.0);
      pose.blushOpacity = Math.max(pose.blushOpacity, 0.75);
      pose.shadowScale = clamp(1.0 - pose.hipYOffset * 0.5, 0.75, 1.0);
      pose.shadowOpacity = clamp(0.52 - pose.hipYOffset * 0.4, 0.34, 0.52);
      break;
    }

    case 'talk': {
      const g1 = Math.sin(time * 3.1);
      const g2 = Math.cos(time * 4.4);
      const syllable = Math.max(0, Math.sin(time * 9.5) * 0.6 + Math.sin(time * 14.3) * 0.4);
      pose.hipYOffset = breath * 0.012;
      pose.torsoRot.y = g1 * 0.08;
      pose.torsoRot.x = 0.04 + g2 * 0.02;
      pose.headRot.x = Math.sin(time * 2.7) * 0.09;
      pose.headRot.y = g1 * 0.15;
      pose.headRot.z = g2 * 0.06;
      pose.leftArmRot.x = -0.75 + g1 * 0.28;
      pose.leftArmRot.z = 0.2 + Math.abs(g2) * 0.14;
      pose.leftForearmRotX = -0.95 + g2 * 0.25;
      pose.rightArmRot.x = -0.68 - g2 * 0.24;
      pose.rightArmRot.z = -0.18 - Math.abs(g1) * 0.12;
      pose.rightForearmRotX = -0.88 + g1 * 0.22;
      pose.mouthOpen = clamp(0.2 + syllable * 0.78, 0, 1);
      pose.leftBrowY = expr.leftBrowY + g2 * 0.2;
      pose.rightBrowY = expr.rightBrowY + g2 * 0.2;
      break;
    }

    case 'think': {
      const ponder = Math.sin(time * 0.9);
      pose.hipYOffset = breath * 0.008;
      pose.torsoRot.x = 0.06;
      pose.torsoRot.y = -0.14;
      pose.headRot.x = 0.1 + Math.sin(time * 0.6) * 0.04;
      pose.headRot.y = 0.16 + ponder * 0.07;
      pose.headRot.z = -0.12;
      pose.leftArmRot.x = -1.25;
      pose.leftArmRot.z = -0.18;
      pose.leftForearmRotX = -1.18 + Math.sin(time * 1.4) * 0.05;
      pose.rightArmRot.x = -0.58;
      pose.rightArmRot.z = 0.18;
      pose.rightForearmRotX = -1.05;
      pose.eyeTrackX = 0.28 + ponder * 0.1;
      pose.eyeTrackY = 0.34;
      pose.leftBrowY = 0.55;
      pose.leftBrowRotZ = 0.14;
      pose.rightBrowY = -0.24;
      pose.rightBrowRotZ = 0.22;
      pose.mouthOpen = 0.0;
      pose.mouthSmile = -0.05;
      break;
    }

    case 'fight': {
      // Multi-beat heroic sword combo: Guard -> High Windup -> Diagonal Slash -> Rising Backhand -> Guard
      const period = 2.8;
      const u = (((time % period) + period) % period) / period;
      const smooth = (t: number): number => {
        const c = clamp(t, 0, 1);
        return c * c * (3 - 2 * c);
      };
      const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

      interface FightKey {
        t: number;
        hipY: number;
        hipX: number;
        hipRotY: number;
        torsoX: number;
        torsoY: number;
        torsoZ: number;
        headX: number;
        headY: number;
        headZ: number;
        rArmX: number;
        rArmY: number;
        rArmZ: number;
        rForeX: number;
        lArmX: number;
        lArmY: number;
        lArmZ: number;
        lForeX: number;
        lLegX: number;
        lKneeX: number;
        rLegX: number;
        rKneeX: number;
        capeX: number;
        scarfX: number;
      }

      const keys: readonly FightKey[] = [
        // 0.00: Poised forward guard (sword angled boldly forward-up on Tim's right)
        {
          t: 0.0,
          hipY: -0.015,
          hipX: 0.0,
          hipRotY: -0.06,
          torsoX: 0.14,
          torsoY: -0.12,
          torsoZ: 0.0,
          headX: -0.1,
          headY: 0.16,
          headZ: -0.02,
          rArmX: -0.78,
          rArmY: 0.0,
          rArmZ: -0.36,
          rForeX: -0.32,
          lArmX: -0.34,
          lArmY: -0.14,
          lArmZ: 0.48,
          lForeX: -0.68,
          lLegX: 0.24,
          lKneeX: 0.24,
          rLegX: -0.32,
          rKneeX: 0.34,
          capeX: 0.38,
          scarfX: 0.46,
        },
        // 0.24: Wide high right-side windup (blade gleaming proudly beside right shoulder, forward of body)
        {
          t: 0.24,
          hipY: -0.005,
          hipX: -0.03,
          hipRotY: -0.16,
          torsoX: 0.08,
          torsoY: -0.26,
          torsoZ: -0.06,
          headX: -0.06,
          headY: 0.34,
          headZ: 0.03,
          rArmX: -1.18,
          rArmY: 0.0,
          rArmZ: -0.88,
          rForeX: -0.08,
          lArmX: -0.46,
          lArmY: -0.1,
          lArmZ: 0.56,
          lForeX: -0.58,
          lLegX: 0.28,
          lKneeX: 0.22,
          rLegX: -0.26,
          rKneeX: 0.28,
          capeX: 0.46,
          scarfX: 0.56,
        },
        // 0.44: Diagonal cross-body heroic slash (sweeps wide forward & across in front of Tim!)
        {
          t: 0.44,
          hipY: -0.03,
          hipX: 0.04,
          hipRotY: 0.16,
          torsoX: 0.22,
          torsoY: 0.28,
          torsoZ: 0.05,
          headX: -0.18,
          headY: -0.26,
          headZ: -0.04,
          rArmX: -0.56,
          rArmY: 0.0,
          rArmZ: 0.48,
          rForeX: -0.12,
          lArmX: -0.1,
          lArmY: -0.24,
          lArmZ: 0.68,
          lForeX: -0.42,
          lLegX: 0.34,
          lKneeX: 0.28,
          rLegX: -0.44,
          rKneeX: 0.44,
          capeX: 0.68,
          scarfX: 0.82,
        },
        // 0.66: Wide sweeping backhand cleave out to Tim's right (blade slicing horizontally forward!)
        {
          t: 0.66,
          hipY: -0.015,
          hipX: -0.03,
          hipRotY: -0.14,
          torsoX: 0.14,
          torsoY: -0.24,
          torsoZ: -0.05,
          headX: -0.1,
          headY: 0.28,
          headZ: 0.02,
          rArmX: -0.82,
          rArmY: 0.0,
          rArmZ: -0.92,
          rForeX: -0.05,
          lArmX: -0.24,
          lArmY: -0.16,
          lArmZ: 0.52,
          lForeX: -0.62,
          lLegX: 0.26,
          lKneeX: 0.24,
          rLegX: -0.34,
          rKneeX: 0.36,
          capeX: 0.58,
          scarfX: 0.7,
        },
        // 0.84: Forward thrust-ready duelist extension (sword aimed boldly toward enemy!)
        {
          t: 0.84,
          hipY: -0.022,
          hipX: 0.02,
          hipRotY: -0.02,
          torsoX: 0.18,
          torsoY: -0.04,
          torsoZ: 0.0,
          headX: -0.12,
          headY: 0.08,
          headZ: -0.01,
          rArmX: -0.68,
          rArmY: 0.0,
          rArmZ: -0.2,
          rForeX: -0.22,
          lArmX: -0.38,
          lArmY: -0.12,
          lArmZ: 0.44,
          lForeX: -0.7,
          lLegX: 0.28,
          lKneeX: 0.26,
          rLegX: -0.36,
          rKneeX: 0.38,
          capeX: 0.44,
          scarfX: 0.52,
        },
        // 1.00: Seamless loop back to key 0
        {
          t: 1.0,
          hipY: -0.015,
          hipX: 0.0,
          hipRotY: -0.06,
          torsoX: 0.14,
          torsoY: -0.12,
          torsoZ: 0.0,
          headX: -0.1,
          headY: 0.16,
          headZ: -0.02,
          rArmX: -0.78,
          rArmY: 0.0,
          rArmZ: -0.36,
          rForeX: -0.32,
          lArmX: -0.34,
          lArmY: -0.14,
          lArmZ: 0.48,
          lForeX: -0.68,
          lLegX: 0.24,
          lKneeX: 0.24,
          rLegX: -0.32,
          rKneeX: 0.34,
          capeX: 0.38,
          scarfX: 0.46,
        },
      ];

      let k0 = keys[0];
      let k1 = keys[1];
      for (let i = 0; i < keys.length - 1; i++) {
        if (u >= keys[i].t && u <= keys[i + 1].t) {
          k0 = keys[i];
          k1 = keys[i + 1];
          break;
        }
      }
      const localT = smooth((u - k0.t) / Math.max(0.0001, k1.t - k0.t));

      pose.hipYOffset = lerp(k0.hipY, k1.hipY, localT);
      pose.hipXOffset = lerp(k0.hipX, k1.hipX, localT);
      pose.hipRot.y = lerp(k0.hipRotY, k1.hipRotY, localT);
      pose.torsoRot.x = lerp(k0.torsoX, k1.torsoX, localT);
      pose.torsoRot.y = lerp(k0.torsoY, k1.torsoY, localT);
      pose.torsoRot.z = lerp(k0.torsoZ, k1.torsoZ, localT);
      pose.headRot.x = lerp(k0.headX, k1.headX, localT);
      pose.headRot.y = lerp(k0.headY, k1.headY, localT);
      pose.headRot.z = lerp(k0.headZ, k1.headZ, localT);

      pose.rightArmRot.x = lerp(k0.rArmX, k1.rArmX, localT);
      pose.rightArmRot.y = lerp(k0.rArmY, k1.rArmY, localT);
      pose.rightArmRot.z = lerp(k0.rArmZ, k1.rArmZ, localT);
      pose.rightForearmRotX = lerp(k0.rForeX, k1.rForeX, localT);

      pose.leftArmRot.x = lerp(k0.lArmX, k1.lArmX, localT);
      pose.leftArmRot.y = lerp(k0.lArmY, k1.lArmY, localT);
      pose.leftArmRot.z = lerp(k0.lArmZ, k1.lArmZ, localT);
      pose.leftForearmRotX = lerp(k0.lForeX, k1.lForeX, localT);

      pose.leftLegRot.x = lerp(k0.lLegX, k1.lLegX, localT);
      pose.leftLegRot.z = 0.08;
      pose.leftKneeRotX = lerp(k0.lKneeX, k1.lKneeX, localT);
      pose.rightLegRot.x = lerp(k0.rLegX, k1.rLegX, localT);
      pose.rightLegRot.z = -0.08;
      pose.rightKneeRotX = lerp(k0.rKneeX, k1.rKneeX, localT);

      pose.capeRotX = lerp(k0.capeX, k1.capeX, localT);
      pose.scarfTailRotX = lerp(k0.scarfX, k1.scarfX, localT);
      pose.eyeTrackX = 0.04;
      pose.eyeTrackY = 0.06;
      break;
    }
  }

  return pose;
}
