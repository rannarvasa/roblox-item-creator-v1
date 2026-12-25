import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  computeBlinkAmount,
  computeExplodeOffset,
  createSpring,
  evaluateTimPose,
  expDamp,
  getExpressionTarget,
  stepSpring,
} from './timRigMath';
import { ANIMATION_LIST, EXPRESSION_LIST, PX } from './timTypes';

test('PX scale produces exact 2.0 unit canonical character height', () => {
  assert.equal(PX * 32, 2.0);
  assert.equal(PX * 12, 0.75);
});

test('clamp and expDamp behave deterministically', () => {
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(0.4, 0, 1), 0.4);
  const next = expDamp(0, 10, 8, 0.05);
  assert.ok(next > 0 && next < 10);
});

test('blink amount stays within [0, 1] across a full cycle', () => {
  for (let i = 0; i <= 240; i++) {
    const t = i * 0.05;
    const b = computeBlinkAmount(t);
    assert.ok(b >= 0 && b <= 1, `blink out of range at t=${t}: ${b}`);
  }
});

test('all expressions produce valid eyelid and mouth ranges', () => {
  for (const { id } of EXPRESSION_LIST) {
    const target = getExpressionTarget(id);
    assert.ok(target.leftLid >= -0.2 && target.leftLid <= 1.0);
    assert.ok(target.rightLid >= -0.2 && target.rightLid <= 1.0);
    assert.ok(target.mouthOpen >= 0 && target.mouthOpen <= 1.0);
    assert.ok(target.blush >= 0 && target.blush <= 1.0);
  }
});

test('all animations keep Tim grounded without deep floor clipping and shadow stays valid', () => {
  for (const { id } of ANIMATION_LIST) {
    for (let i = 0; i <= 80; i++) {
      const t = i * 0.08;
      const pose = evaluateTimPose(id, t, 'neutral');
      assert.ok(
        Number.isFinite(pose.hipYOffset) && pose.hipYOffset >= -0.04,
        `${id} clipped floor at t=${t}: hipYOffset=${pose.hipYOffset}`,
      );
      assert.ok(pose.shadowScale >= 0.4 && pose.shadowScale <= 1.2);
      assert.ok(pose.shadowOpacity >= 0.15 && pose.shadowOpacity <= 0.7);
      assert.ok(pose.leftLidClose >= 0 && pose.leftLidClose <= 1);
      assert.ok(pose.rightLidClose >= 0 && pose.rightLidClose <= 1);
    }
  }
});

test('jump animation visibly lifts Tim off the ground at apex', () => {
  let maxY = 0;
  for (let i = 0; i <= 60; i++) {
    const pose = evaluateTimPose('jump', i * 0.03, 'happy');
    if (pose.hipYOffset > maxY) maxY = pose.hipYOffset;
  }
  assert.ok(maxY > 0.5, `expected jump apex > 0.5, got ${maxY}`);
});

test('second-order spring converges cleanly, stays bounded, and handles large dt safely', () => {
  const spring = createSpring(0, 120, 11, 0.5);
  // Step with huge dt spikes (e.g. tab switch) and verify finite clamped stability
  for (let i = 0; i < 6; i++) {
    const val = stepSpring(spring, 2.5, 5.0, 2.0);
    assert.ok(Number.isFinite(val));
    assert.ok(Math.abs(val) <= 0.5);
  }

  // Normal convergence toward target within bounds
  const settle = createSpring(0, 120, 14, 0.8);
  for (let i = 0; i < 120; i++) {
    stepSpring(settle, 0.35, 0.016, 1.0);
  }
  assert.ok(Math.abs(settle.value - 0.35) < 0.01, `expected settle near 0.35, got ${settle.value}`);
});

test('computeExplodeOffset returns exact base at 0 and scales monotonically to 1', () => {
  const base = computeExplodeOffset(0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0);
  assert.deepEqual(base, { x: 0.1, y: 0.2, z: 0.3 });

  const mid = computeExplodeOffset(0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.5);
  const full = computeExplodeOffset(0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 1.0);
  assert.ok(mid.x > base.x && full.x > mid.x);
  assert.ok(mid.y > base.y && full.y > mid.y);
  assert.ok(mid.z > base.z && full.z > mid.z);
  assert.ok(Math.abs(full.x - 0.5) < 1e-9);
});

test('fight combo loops seamlessly, stays grounded, and sweeps sword arm wide', () => {
  const start = evaluateTimPose('fight', 0, 'focused');
  const end = evaluateTimPose('fight', 2.8, 'focused');
  assert.ok(Math.abs(start.rightArmRot.x - end.rightArmRot.x) < 1e-6);
  assert.ok(Math.abs(start.rightArmRot.z - end.rightArmRot.z) < 1e-6);
  assert.ok(Math.abs(start.torsoRot.y - end.torsoRot.y) < 1e-6);

  let minZ = Infinity;
  let maxZ = -Infinity;
  let minTorsoY = Infinity;
  let maxTorsoY = -Infinity;
  for (let i = 0; i <= 56; i++) {
    const p = evaluateTimPose('fight', i * 0.05, 'focused');
    assert.ok(p.hipYOffset >= -0.04 && p.hipYOffset <= 0.02, `fight hipYOffset=${p.hipYOffset}`);
    // Ensure right arm never swings behind head like the broken legacy pose (-3.0 rad)
    assert.ok(p.rightArmRot.x > -1.3 && p.rightArmRot.x < -0.4, `rightArmRot.x=${p.rightArmRot.x}`);
    minZ = Math.min(minZ, p.rightArmRot.z);
    maxZ = Math.max(maxZ, p.rightArmRot.z);
    minTorsoY = Math.min(minTorsoY, p.torsoRot.y);
    maxTorsoY = Math.max(maxTorsoY, p.torsoRot.y);
  }
  assert.ok(maxZ - minZ > 1.2, `expected wide sword arm sweep, got ${maxZ - minZ}`);
  assert.ok(maxTorsoY - minTorsoY > 0.45, `expected dynamic torso twist, got ${maxTorsoY - minTorsoY}`);
});

