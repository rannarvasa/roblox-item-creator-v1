import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChainImpulse,
  computeBackTabardColliders,
  computeFrontTabardColliders,
  computeHipFlapColliders,
  createClothChain,
  sampleChainPoint,
  solveClothChain,
} from './timClothPhysics';

test('cloth chain remains strictly pinned at (0,0,0) when v = 0', () => {
  const chain = createClothChain('front', 3, 0.18, 0.1);
  applyChainImpulse(chain, 6.0, 2.0);
  solveClothChain(
    chain,
    {
      restX: 0.08,
      stiffness: 90,
      damping: 8,
      waveSpeed: 3.5,
      waveAmp: 0.08,
      breeze: 1.5,
      reactivity: 1.2,
      phase: 0,
    },
    0.016,
    0.5,
  );
  assert.deepEqual(sampleChainPoint(chain, 0), { x: 0, y: 0, z: 0 });
  const tip = sampleChainPoint(chain, 1);
  assert.ok(Number.isFinite(tip.y) && Number.isFinite(tip.z));
  assert.ok(tip.y < 0);
});

test('advancing running leg physically hits and bends front tabard bones outward (+Z)', () => {
  const chain = createClothChain('front', 3, 0.18, 0.05);
  const idleSample = sampleChainPoint(chain, 1);

  const colliders = computeFrontTabardColliders(
    { hipRotX: -0.88, kneeRotX: 0.15, hipRotZ: 0, thighHalfDepth: 0.125 },
    { hipRotX: 0.65, kneeRotX: 0.55, hipRotZ: 0, thighHalfDepth: 0.125 },
    3,
    0.18,
    0.195,
  );
  assert.ok(colliders.hitAmount > 0.3, `expected clear hitAmount, got ${colliders.hitAmount}`);
  assert.ok(colliders.minX[0] > 0.2, `expected root bone pushout, got ${colliders.minX[0]}`);

  for (let i = 0; i < 8; i++) {
    solveClothChain(
      chain,
      {
        restX: 0.04,
        stiffness: 90,
        damping: 9,
        waveSpeed: 3.0,
        waveAmp: 0.02,
        breeze: 0.5,
        reactivity: 1.0,
        phase: 0,
        collidersMinX: colliders.minX,
      },
      0.016,
      i * 0.016,
    );
  }
  const hitSample = sampleChainPoint(chain, 1);
  assert.ok(
    hitSample.z > idleSample.z + 0.12,
    `expected front tabard tip to deflect forward (+Z): idle=${idleSample.z}, hit=${hitSample.z}`,
  );
  assert.ok(chain.hitStrength > 0.05);
});

test('backward running leg physically kicks and bends back tabard bones outward', () => {
  const colliders = computeBackTabardColliders(
    { hipRotX: 0.88, kneeRotX: 0.65, hipRotZ: 0, thighHalfDepth: 0.125 },
    { hipRotX: -0.6, kneeRotX: 0.1, hipRotZ: 0, thighHalfDepth: 0.125 },
    3,
    0.2,
    0.195,
  );
  assert.ok(colliders.hitAmount > 0.4);
  assert.ok(colliders.minX[1] > 0.25 && colliders.minX[2] > 0.25);
});

test('hip flap collider reacts to arm swings and lateral leg spread', () => {
  const calm = computeHipFlapColliders(0, 0, 0.05, 2);
  const running = computeHipFlapColliders(0.85, 0.1, 0.8, 2);
  assert.ok(running.hitAmount > calm.hitAmount);
  assert.ok(running.minX[0] > calm.minX[0]);
});

test('impulse kicks cloth chain velocity and stays finite under large dt spikes', () => {
  const chain = createClothChain('ribbon', 3, 0.14, 0.2);
  applyChainImpulse(chain, 8.5, -3.2);
  assert.ok(chain.velsX[2] > chain.velsX[0], 'tip should receive stronger impulse bias than root');
  for (let i = 0; i < 6; i++) {
    solveClothChain(
      chain,
      {
        restX: 0.18,
        stiffness: 75,
        damping: 7.5,
        waveSpeed: 4.0,
        waveAmp: 0.1,
        breeze: 1.5,
        reactivity: 1.5,
        phase: 0.5,
      },
      10.0,
      i * 10.0,
    );
    for (let b = 0; b < chain.count; b++) {
      assert.ok(Number.isFinite(chain.anglesX[b]));
      assert.ok(Number.isFinite(chain.velsX[b]));
      assert.ok(chain.anglesX[b] >= chain.minX && chain.anglesX[b] <= chain.maxX);
    }
  }
});
