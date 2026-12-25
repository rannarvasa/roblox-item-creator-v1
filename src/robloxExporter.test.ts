import assert from 'node:assert/strict';
import test from 'node:test';
import {
  R15_MOTOR6D_JOINTS,
  R15_PART_POSITIONS,
  buildAllRobloxAxesPackRbxmx,
  buildAllRobloxSwordsPackRbxmx,
  buildMysteryAxeToolRbxmx,
  buildMysterySwordToolRbxmx,
  buildRobloxAxeToolRbxmx,
  buildRobloxItemToolRbxmx,
  buildRobloxR15CharacterRbxmx,
  buildRobloxWeaponToolRbxmx,
} from './robloxExporter';
import { ROBLOX_AXE_TIERS } from './robloxAxes';
import { ROBLOX_SWORD_TIERS } from './robloxSwords';

test('R15 Motor6D joint offsets satisfy Part0 + C0 - C1 == Part1 exactly', () => {
  assert.equal(R15_MOTOR6D_JOINTS.length, 15);
  for (const joint of R15_MOTOR6D_JOINTS) {
    const p0 = R15_PART_POSITIONS[joint.part0];
    const p1 = R15_PART_POSITIONS[joint.part1];
    assert.ok(p0 && p1, `Missing part positions for joint ${joint.name}`);
    for (let i = 0; i < 3; i++) {
      const actual = p0[i] + joint.c0[i] - joint.c1[i];
      assert.ok(
        Math.abs(actual - p1[i]) < 1e-6,
        `Joint ${joint.name} axis ${i}: expected ${p1[i]}, got ${actual}`,
      );
    }
  }
});

test('Tim R15 .rbxmx contains unanchored R15 parts, PrimaryPart, Humanoid, 15 Motor6D joints, and unique referents', () => {
  const xml = buildRobloxR15CharacterRbxmx('solo');
  assert.match(xml, /<Ref name="PrimaryPart">RBX_HRP<\/Ref>/);
  assert.match(xml, /<token name="RigType">1<\/token>/);
  assert.doesNotMatch(xml, /<bool name="Anchored">true<\/bool>/);

  const motorCount = (xml.match(/<Item class="Motor6D"/g) ?? []).length;
  assert.equal(motorCount, 15, 'Expected exactly 15 Motor6D joints');

  const partCount = (xml.match(/<Item class="Part"/g) ?? []).length;
  assert.equal(partCount, 16, 'Expected 15 body parts + HumanoidRootPart');

  const referents = [...xml.matchAll(/referent="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(referents).size, referents.length, 'Duplicate referent IDs found');
  const refSet = new Set(referents);
  for (const refMatch of xml.matchAll(/<Ref name="(?:Part0|Part1|PrimaryPart)">([^<]+)<\/Ref>/g)) {
    assert.ok(refSet.has(refMatch[1]), `Dangling Ref target: ${refMatch[1]}`);
  }
});

test('Each of the 6 Roblox sword tiers exports a valid welded playable weapon Tool (.rbxmx)', () => {
  assert.equal(ROBLOX_SWORD_TIERS.length, 6);
  for (const spec of ROBLOX_SWORD_TIERS) {
    const xml = buildRobloxWeaponToolRbxmx(spec.id);
    assert.match(xml, /<Item class="Tool"/);
    assert.match(xml, /<bool name="RequiresHandle">true<\/bool>/);
    assert.doesNotMatch(xml, /<bool name="Anchored">true<\/bool>/);
    assert.doesNotMatch(xml, /<\/Properties>\s*<bool name="Massless">true<\/bool>/);

    const partCount = (xml.match(/<Item class="Part"/g) ?? []).length;
    const weldCount = (xml.match(/<Item class="WeldConstraint"/g) ?? []).length;
    const masslessCount = (xml.match(/<bool name="Massless">true<\/bool>/g) ?? []).length;
    assert.ok(partCount >= 4, `${spec.id}: expected at least 4 parts`);
    assert.equal(weldCount, partCount - 1, `${spec.id}: every non-Handle part must have a WeldConstraint`);
    assert.equal(masslessCount, partCount - 1, `${spec.id}: every non-Handle part must be Massless`);

    const referents = [...xml.matchAll(/referent="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(referents).size, referents.length, `${spec.id}: duplicate referent IDs found`);
    const refSet = new Set(referents);
    for (const refMatch of xml.matchAll(/<Ref name="(?:Part0|Part1|PrimaryPart)">([^<]+)<\/Ref>/g)) {
      assert.ok(refSet.has(refMatch[1]), `${spec.id}: dangling Ref target ${refMatch[1]}`);
    }

    assert.match(xml, new RegExp(`local DAMAGE = ${spec.damage}\\b`));
    assert.match(xml, new RegExp(`local COOLDOWN = ${spec.cooldownSec}\\b`));
    assert.match(xml, /humanoid:TakeDamage\(DAMAGE\)/);

    const hasParticles = /<Item class="ParticleEmitter"/.test(xml);
    const hasLight = /<Item class="PointLight"/.test(xml);
    if (spec.particleRate > 0) {
      assert.equal(hasParticles, true, `${spec.id}: expected ParticleEmitter for Rare-Mythic tier`);
      assert.equal(hasLight, true, `${spec.id}: expected PointLight for Rare-Mythic tier`);
    } else {
      assert.equal(hasParticles, false, `${spec.id}: unexpected ParticleEmitter for Normal/Common tier`);
      assert.equal(hasLight, false, `${spec.id}: unexpected PointLight for Normal/Common tier`);
    }

    assert.equal(buildRobloxItemToolRbxmx(spec.id), xml);
  }
});

test('Each of the 6 Roblox axe tiers exports a valid welded playable weapon Tool (.rbxmx)', () => {
  assert.equal(ROBLOX_AXE_TIERS.length, 6);
  for (const spec of ROBLOX_AXE_TIERS) {
    const xml = buildRobloxAxeToolRbxmx(spec.id);
    assert.match(xml, /<Item class="Tool"/);
    assert.match(xml, /<bool name="RequiresHandle">true<\/bool>/);
    assert.doesNotMatch(xml, /<bool name="Anchored">true<\/bool>/);
    assert.doesNotMatch(xml, /<\/Properties>\s*<bool name="Massless">true<\/bool>/);

    const partCount = (xml.match(/<Item class="Part"/g) ?? []).length;
    const weldCount = (xml.match(/<Item class="WeldConstraint"/g) ?? []).length;
    const masslessCount = (xml.match(/<bool name="Massless">true<\/bool>/g) ?? []).length;
    assert.ok(partCount >= 4, `${spec.id}: expected at least 4 parts`);
    assert.equal(weldCount, partCount - 1, `${spec.id}: every non-Handle part must have a WeldConstraint`);
    assert.equal(masslessCount, partCount - 1, `${spec.id}: every non-Handle part must be Massless`);

    const referents = [...xml.matchAll(/referent="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(referents).size, referents.length, `${spec.id}: duplicate referent IDs found`);
    const refSet = new Set(referents);
    for (const refMatch of xml.matchAll(/<Ref name="(?:Part0|Part1|PrimaryPart)">([^<]+)<\/Ref>/g)) {
      assert.ok(refSet.has(refMatch[1]), `${spec.id}: dangling Ref target ${refMatch[1]}`);
    }

    assert.match(xml, new RegExp(`local DAMAGE = ${spec.damage}\\b`));
    assert.match(xml, new RegExp(`local COOLDOWN = ${spec.cooldownSec}\\b`));
    assert.match(xml, /humanoid:TakeDamage\(DAMAGE\)/);

    const hasParticles = /<Item class="ParticleEmitter"/.test(xml);
    const hasLight = /<Item class="PointLight"/.test(xml);
    if (spec.particleRate > 0) {
      assert.equal(hasParticles, true, `${spec.id}: expected ParticleEmitter for Rare-Mythic tier`);
      assert.equal(hasLight, true, `${spec.id}: expected PointLight for Rare-Mythic tier`);
    } else {
      assert.equal(hasParticles, false, `${spec.id}: unexpected ParticleEmitter for Normal/Common tier`);
      assert.equal(hasLight, false, `${spec.id}: unexpected PointLight for Normal/Common tier`);
    }

    assert.equal(buildRobloxItemToolRbxmx(spec.id), xml);
  }
});

test('6-sword pack and 6-axe pack .rbxmx each contain 6 Tools with globally unique referents and valid Refs', () => {
  for (const [label, xml] of [
    ['6-sword pack', buildAllRobloxSwordsPackRbxmx()],
    ['6-axe pack', buildAllRobloxAxesPackRbxmx()],
  ] as const) {
    assert.match(xml, /<Item class="Folder"/);
    const toolCount = (xml.match(/<Item class="Tool"/g) ?? []).length;
    assert.equal(toolCount, 6, `${label}: expected 6 Tools`);

    const referents = [...xml.matchAll(/referent="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(referents).size, referents.length, `Duplicate referent IDs found in ${label}`);
    const refSet = new Set(referents);
    for (const refMatch of xml.matchAll(/<Ref name="(?:Part0|Part1|PrimaryPart)">([^<]+)<\/Ref>/g)) {
      assert.ok(refSet.has(refMatch[1]), `Dangling Ref target in ${label}: ${refMatch[1]}`);
    }
  }
});

test('Mystery Sword and Mystery Axe .rbxmx export valid welded playable Tools with void VFX and reveal Luau scripts', () => {
  for (const [label, xml, expectedName, expectedPartCount] of [
    ['Mystery Sword', buildMysterySwordToolRbxmx(), /Cosmic Harbinger/, 8],
    ['Mystery Axe', buildMysteryAxeToolRbxmx(), /Cosmic Doomsday/, 6],
  ] as const) {
    assert.match(xml, /<Item class="Tool"/);
    assert.match(xml, /<bool name="RequiresHandle">true<\/bool>/);
    assert.doesNotMatch(xml, /<bool name="Anchored">true<\/bool>/);
    assert.doesNotMatch(xml, /<\/Properties>\s*<bool name="Massless">true<\/bool>/);

    const partCount = (xml.match(/<Item class="Part"/g) ?? []).length;
    const weldCount = (xml.match(/<Item class="WeldConstraint"/g) ?? []).length;
    const masslessCount = (xml.match(/<bool name="Massless">true<\/bool>/g) ?? []).length;
    assert.equal(partCount, expectedPartCount, `${label}: unexpected part count`);
    assert.equal(weldCount, expectedPartCount - 1, `${label}: unexpected weld count`);
    assert.equal(masslessCount, expectedPartCount - 1, `${label}: unexpected massless count`);

    const referents = [...xml.matchAll(/referent="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(referents).size, referents.length, `Duplicate referent IDs found in ${label}`);
    const refSet = new Set(referents);
    for (const refMatch of xml.matchAll(/<Ref name="(?:Part0|Part1|PrimaryPart)">([^<]+)<\/Ref>/g)) {
      assert.ok(refSet.has(refMatch[1]), `Dangling Ref target in ${label}: ${refMatch[1]}`);
    }

    assert.match(xml, /<Item class="ParticleEmitter"/);
    assert.match(xml, /<Item class="PointLight"/);
    assert.match(xml, /revealTrueForm/);
    assert.match(xml, expectedName);
  }
});

