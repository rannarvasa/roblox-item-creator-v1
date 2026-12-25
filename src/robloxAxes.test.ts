import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROBLOX_AXE_TIERS,
  ROBLOX_AXE_MAP,
  MYSTERY_AXE_SPEC,
  isRobloxAxeTierId,
  computeAxeGallerySlotX,
} from './robloxAxes';
import {
  evaluateAxeHaftRadius,
  createCosmicOuterCrystalFrameShape,
  evaluateAxeEdgeDistanceSq,
  evaluateWedgeHalfThickness,
  createRazorTaperedAxeHeadGeometry,
} from './axeSculptHelpers';
import * as THREE from 'three';

test('All 6 Roblox Axe tiers have strictly ascending height, damage, and price', () => {
  assert.equal(ROBLOX_AXE_TIERS.length, 6);
  for (let i = 1; i < ROBLOX_AXE_TIERS.length; i++) {
    const prev = ROBLOX_AXE_TIERS[i - 1];
    const curr = ROBLOX_AXE_TIERS[i];
    assert.ok(curr.totalHeight > prev.totalHeight, `${curr.id} should be taller than ${prev.id}`);
    assert.ok(curr.headSpan > prev.headSpan, `${curr.id} should have wider span than ${prev.id}`);
    assert.ok(curr.damage > prev.damage, `${curr.id} should deal more damage than ${prev.id}`);
    assert.ok(curr.basePrice > prev.basePrice, `${curr.id} should cost more than ${prev.id}`);
  }
});

test('ROBLOX_AXE_MAP and isRobloxAxeTierId stay in sync with all 6 tiers + mystery axe', () => {
  for (const tier of ROBLOX_AXE_TIERS) {
    assert.equal(isRobloxAxeTierId(tier.id), true);
    assert.equal(ROBLOX_AXE_MAP[tier.id].name, tier.name);
  }
  assert.equal(isRobloxAxeTierId('mystery_axe'), false);
  assert.equal(MYSTERY_AXE_SPEC.badgeLabel, '???');
  assert.ok(MYSTERY_AXE_SPEC.totalHeight > 1.8);
});

test('computeAxeGallerySlotX distributes 7 pedestals symmetrically around x=0', () => {
  const spacing = 1.72;
  const xs = Array.from({ length: 7 }, (_, i) => computeAxeGallerySlotX(i, 7, spacing));
  assert.equal(xs[3], 0);
  assert.ok(Math.abs(xs[0] + xs[6]) < 1e-9);
  assert.ok(Math.abs(xs[1] + xs[5]) < 1e-9);
  assert.ok(Math.abs(xs[2] + xs[4]) < 1e-9);
  for (let i = 1; i < xs.length; i++) {
    assert.ok(Math.abs(xs[i] - xs[i - 1] - spacing) < 1e-9);
  }
});

test('evaluateAxeHaftRadius flares smoothly at butt, grip, and socket collar while clamping t', () => {
  const base = 0.05;
  const butt = evaluateAxeHaftRadius(base, 0);
  const grip = evaluateAxeHaftRadius(base, 0.22);
  const waist = evaluateAxeHaftRadius(base, 0.56);
  const neck = evaluateAxeHaftRadius(base, 0.96);

  assert.ok(Number.isFinite(butt) && butt > waist);
  assert.ok(grip > waist);
  assert.ok(neck > waist);
  assert.equal(evaluateAxeHaftRadius(base, -0.5), butt);
  assert.equal(evaluateAxeHaftRadius(base, 1.5), evaluateAxeHaftRadius(base, 1));
});

test('createCosmicOuterCrystalFrameShape produces 3 cutouts (left nebula, right nebula, center Saturn portal)', () => {
  const shape = createCosmicOuterCrystalFrameShape(0.77, 1.28);
  assert.equal(shape.holes.length, 3);
  for (const hole of shape.holes) {
    assert.ok(hole.getPoints().length >= 6);
  }
});

test('evaluateWedgeHalfThickness tapers to razor knife edge while preserving thick spine and hammered poll', () => {
  const maxHalfZ = 0.048;
  const grindW = 0.16;
  const atEdge = evaluateWedgeHalfThickness(0, grindW, maxHalfZ, 0.002, 0);
  const atGrind = evaluateWedgeHalfThickness(grindW, grindW, maxHalfZ, 0.002, 0);
  const atSpine = evaluateWedgeHalfThickness(grindW * 2.6, grindW, maxHalfZ, 0.002, 0);
  const atPoll = evaluateWedgeHalfThickness(0, grindW, maxHalfZ, 0.002, 1);

  assert.equal(atEdge, 0.002);
  assert.ok(atGrind > atEdge * 10);
  assert.ok(atSpine > atGrind);
  assert.ok(atPoll >= maxHalfZ * 0.9);

  const dSq = evaluateAxeEdgeDistanceSq(0.5, 0.2, [[0, 0, 1, 0]]);
  assert.ok(Math.abs(dSq - 0.04) < 1e-9);
});

test('createRazorTaperedAxeHeadGeometry produces razor-thin cutting edges and thick center socket with finite normals', () => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.16);
  shape.lineTo(0.6, 0.36);
  shape.lineTo(0.6, -0.36);
  shape.lineTo(0, -0.16);
  shape.lineTo(-0.6, -0.36);
  shape.lineTo(-0.6, 0.36);
  shape.closePath();

  const geo = createRazorTaperedAxeHeadGeometry(shape, {
    profile: 'double_bit',
    maxHalfZ: 0.048,
    edgeHalfZ: 0.002,
    grindWidth: 0.18,
    curveSegments: 8,
    subdividePasses: 2,
  });

  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  let maxAbsZCenter = 0;
  let maxAbsZEdge = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = Math.abs(pos.getZ(i));
    assert.ok(Number.isFinite(nrm.getX(i)) && Number.isFinite(nrm.getY(i)) && Number.isFinite(nrm.getZ(i)));
    if (Math.abs(x) < 0.05) maxAbsZCenter = Math.max(maxAbsZCenter, z);
    if (Math.abs(x) > 0.58) maxAbsZEdge = Math.max(maxAbsZEdge, z);
  }
  assert.ok(maxAbsZCenter > 0.04, `Expected thick center spine, got ${maxAbsZCenter}`);
  assert.ok(maxAbsZEdge <= 0.005, `Expected razor-sharp cutting edge, got ${maxAbsZEdge}`);
  geo.dispose();
});


