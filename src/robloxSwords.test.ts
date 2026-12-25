import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ROBLOX_SWORD_MAP,
  ROBLOX_SWORD_TIERS,
  isRobloxSwordTierId,
} from './robloxSwords';
import {
  SUNFIRE_DIAMOND_SPECS,
  createCurvedCollarGeometry,
  createCurvedFlamePlumeGeometry,
  createCurvedGalaxyRibbonGeometry,
  createCurvedGripGeometry,
  createCurvedStar3DGeometry,
  createCurvedSwordBladeGeometry,
  createCurvedTaperedTubeGeometry,
  createFacetedGemGeometry,
  createSculptedCurvedGuardGeometry,
  createSculptedGemGeometry,
  createSpiralWrapGeometry,
  evaluateSunfireBladeRelief,
  evaluateSwordCrossSectionZ,
  evaluateSwordEdgeHalfWidth,
  evaluateSwordGripRadius,
  type SwordBladeStyle,
} from './swordSculptHelpers';

const ALL_STYLES: SwordBladeStyle[] = [
  'rusty',
  'steel',
  'emerald',
  'void',
  'sunfire',
  'cosmic',
  'mystery',
];

function assertValidExportableGeometry(geo: THREE.BufferGeometry, label: string): void {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  assert.ok(pos && pos.count >= 4, `${label}: expected vertices`);
  assert.ok(norm && norm.count === pos.count, `${label}: expected matching normals`);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i)), `${label}: finite pos.x`);
    assert.ok(Number.isFinite(pos.getY(i)), `${label}: finite pos.y`);
    assert.ok(Number.isFinite(pos.getZ(i)), `${label}: finite pos.z`);
    assert.ok(Number.isFinite(norm.getX(i)), `${label}: finite norm.x`);
    assert.ok(Number.isFinite(norm.getY(i)), `${label}: finite norm.y`);
    assert.ok(Number.isFinite(norm.getZ(i)), `${label}: finite norm.z`);
  }
  const idx = geo.getIndex();
  if (idx) {
    assert.ok(idx.count >= 3 && idx.count % 3 === 0, `${label}: triangle index count`);
    for (let i = 0; i < idx.count; i++) {
      const vi = idx.getX(i);
      assert.ok(vi >= 0 && vi < pos.count, `${label}: index in range`);
    }
  }
}

test('All 6 Roblox sword tiers have strictly ascending height, damage, and price', () => {
  assert.equal(ROBLOX_SWORD_TIERS.length, 6);
  for (let i = 1; i < ROBLOX_SWORD_TIERS.length; i++) {
    assert.ok(ROBLOX_SWORD_TIERS[i].bladeHeight > ROBLOX_SWORD_TIERS[i - 1].bladeHeight);
    assert.ok(ROBLOX_SWORD_TIERS[i].damage > ROBLOX_SWORD_TIERS[i - 1].damage);
    assert.ok(ROBLOX_SWORD_TIERS[i].basePrice > ROBLOX_SWORD_TIERS[i - 1].basePrice);
  }
  for (const spec of ROBLOX_SWORD_TIERS) {
    assert.equal(isRobloxSwordTierId(spec.id), true);
    assert.equal(ROBLOX_SWORD_MAP[spec.id].name, spec.name);
  }
  assert.equal(isRobloxSwordTierId('mystery_sword'), false);
});

test('evaluateSwordEdgeHalfWidth produces smooth positive curves with distinct tier silhouettes', () => {
  for (const style of ALL_STYLES) {
    const wBase = evaluateSwordEdgeHalfWidth(0.05, style, 0.2, 1);
    const wMid = evaluateSwordEdgeHalfWidth(0.5, style, 0.2, 1);
    const wTip = evaluateSwordEdgeHalfWidth(0.995, style, 0.2, 1);
    assert.ok(wBase > 0.05, `${style}: base width positive`);
    assert.ok(wMid > 0.08, `${style}: mid width positive`);
    assert.ok(wTip < wMid * 0.5, `${style}: tapers strongly toward tip`);
  }
  // Cosmic waist should pinch narrower than its flared upper star belly
  const cosmicWaist = evaluateSwordEdgeHalfWidth(0.36, 'cosmic', 0.21, 1);
  const cosmicBelly = evaluateSwordEdgeHalfWidth(0.74, 'cosmic', 0.21, 1);
  assert.ok(cosmicBelly > cosmicWaist * 1.25, 'cosmic blade flares gracefully above waist');
});

test('evaluateSwordCrossSectionZ tapers from thick spine to razor knife edge and needle tip', () => {
  for (const profile of [
    'lenticular_fuller',
    'diamond_crystal',
    'obsidian_bevel',
    'molten_ridge',
    'mystery_hollow',
  ] as const) {
    const centerZ = evaluateSwordCrossSectionZ(0, 0.25, 0.05, profile, 0.0018);
    const edgeZ = evaluateSwordCrossSectionZ(1, 0.25, 0.05, profile, 0.0018);
    const tipZ = evaluateSwordCrossSectionZ(0, 1.0, 0.05, profile, 0.0018);
    assert.ok(centerZ > 0.025, `${profile}: thick central spine`);
    assert.ok(edgeZ <= 0.0022, `${profile}: razor edge <= 0.0022, got ${edgeZ}`);
    assert.ok(tipZ < 0.002, `${profile}: razor needle tip`);
  }
});

test('createCurvedSwordBladeGeometry builds finite watertight razor-edged meshes for all 7 styles', () => {
  for (const style of ALL_STYLES) {
    const geo = createCurvedSwordBladeGeometry(style, 0.34, 1.85, 0.044, {
      uSegs: 16,
      vSegs: 36,
      edgeHalfZ: 0.0018,
    });
    assertValidExportableGeometry(geo, `blade_${style}`);
    const pos = geo.getAttribute('position');
    let maxCenterZ = 0;
    let maxEdgeZ = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = Math.abs(pos.getX(i));
      const y = pos.getY(i);
      const z = Math.abs(pos.getZ(i));
      if (y > 0.15 && y < 0.6 && x < 0.02) {
        if (z > maxCenterZ) maxCenterZ = z;
      }
      if (y > 0.3 && y < 1.2) {
        const hw = Math.max(
          evaluateSwordEdgeHalfWidth(y / 1.85, style, 0.17, 1),
          evaluateSwordEdgeHalfWidth(y / 1.85, style, 0.17, -1),
        );
        if (x > hw * 0.995) {
          if (z > maxEdgeZ) maxEdgeZ = z;
        }
      }
    }
    assert.ok(maxCenterZ > 0.022, `${style}: expected thick spine (>0.022), got ${maxCenterZ}`);
    assert.ok(maxEdgeZ <= 0.005, `${style}: expected razor edge (<=0.005), got ${maxEdgeZ}`);
    geo.dispose();
  }
});

test('All curved grip, wrap, guard, flame, ribbon, gem, collar, tube, and star builders export cleanly', () => {
  const grip = createCurvedGripGeometry(0.5, 0.046);
  const wrap = createSpiralWrapGeometry(0.5, 0.046, 5, 0.007);
  const collar = createCurvedCollarGeometry(0.05, 0.04, 0.06, 0.045, 0.07);
  const gem = createSculptedGemGeometry(0.08, 0.12, 0.06);
  const flame = createCurvedFlamePlumeGeometry(1.0, 0.14, 0.05, 1.2, 0.06, 0.3);
  const ribbon = createCurvedGalaxyRibbonGeometry(2.0, 0.32, 1.8, 0.055, 0.018, 0);
  const star = createCurvedStar3DGeometry(0.08, 0.025, 0.02);
  const tube = createCurvedTaperedTubeGeometry(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 0.15, -0.04), new THREE.Vector3(0.4, 0.1, -0.08)],
    (t) => 0.02 * (1 - 0.5 * t),
  );
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0);
  s.bezierCurveTo(-0.15, 0.1, 0.15, 0.1, 0.3, 0);
  s.bezierCurveTo(0.15, -0.08, -0.15, -0.08, -0.3, 0);
  s.closePath();
  const guard = createSculptedCurvedGuardGeometry(s, {
    maxHalfZ: 0.05,
    zBend: (x) => -Math.pow(x / 0.3, 2) * 0.06,
  });

  const all: Array<[THREE.BufferGeometry, string]> = [
    [grip, 'grip'],
    [wrap, 'wrap'],
    [collar, 'collar'],
    [gem, 'gem'],
    [flame, 'flame'],
    [ribbon, 'ribbon'],
    [star, 'star'],
    [tube, 'tube'],
    [guard, 'guard'],
  ];
  for (const [g, label] of all) {
    assertValidExportableGeometry(g, label);
    g.dispose();
  }
  assert.ok(evaluateSwordGripRadius(0.05, 0) > evaluateSwordGripRadius(0.05, 0.24));
});

test('Sunfire carved 3D relief recesses diamond sockets and fuller while keeping razor edges clean', () => {
  for (const d of SUNFIRE_DIAMOND_SPECS) {
    const inside = evaluateSunfireBladeRelief(0, d.v);
    const bezel = evaluateSunfireBladeRelief(d.halfU * 1.12, d.v);
    assert.ok(inside < -0.2, `diamond at v=${d.v} should carve deep recess, got ${inside}`);
    assert.ok(bezel > 0.04, `diamond bezel at v=${d.v} should raise proud rim, got ${bezel}`);
  }
  const fullerCenter = evaluateSunfireBladeRelief(0, 0.26);
  const fullerLip = evaluateSunfireBladeRelief(0.105, 0.26);
  assert.ok(fullerCenter < -0.15, `central spine fuller should recess deeply, got ${fullerCenter}`);
  assert.ok(fullerLip > 0.04, `fuller lip should raise cleanly, got ${fullerLip}`);
  assert.equal(evaluateSunfireBladeRelief(0.95, 0.35), 0);
  assert.equal(evaluateSunfireBladeRelief(0, 0.96), 0);

  const fGem = createFacetedGemGeometry(0.1, 0.14, 0.09, 8);
  assertValidExportableGeometry(fGem, 'faceted_gem');
  fGem.dispose();
});
