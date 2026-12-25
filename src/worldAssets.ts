import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  PLAZA_BIDDERS,
  RARITY_META,
  STUDIO_ITEM_MAP,
  type ItemEquipSlot,
  type PlazaBidder,
  type StudioItemId,
} from './auctionCore';
import { createMysterySwordMesh, createRobloxSwordMesh, isRobloxSwordTierId } from './robloxSwords';
import { createMysteryAxeMesh, createRobloxAxeMesh, isRobloxAxeTierId } from './robloxAxes';
import { createPixelDissolveDropPool } from './timEffects';
import {
  FOUNTAIN_CANVAS_H,
  FOUNTAIN_CANVAS_W,
  HOLY_SWORD_CANVAS_H,
  HOLY_SWORD_CANVAS_W,
  createFountainCrestPresetGrid,
  createFountainWaterTexture,
  createHolySwordPresetGrid,
  createPaintedPixelGridTexture,
  createPlazaGroundTexture,
  type FountainPresetId,
  type HolySwordPresetId,
} from './timTextures';
import { PX } from './timTypes';

function rbox(w: number, h: number, d: number, r = PX * 0.14): RoundedBoxGeometry {
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.24, h * 0.24, d * 0.24));
}

export interface HolySwordRigHandle {
  group: THREE.Group;
  setGrid: (grid: ReadonlyArray<ReadonlyArray<string | null>>) => void;
  setPreset: (preset: HolySwordPresetId) => void;
  update: (dt: number, elapsedTime: number, spin?: boolean) => void;
  dispose: () => void;
}

/**
 * 3-Phase Sculpted Holy Sword:
 * Phase 1: Multi-part winged crossguard, grip, pommel & 3-layer blade plane.
 * Phase 2: Live 16×24 Paint Studio painted blade texture.
 * Phase 3: Enchanted glint aura + rising holy pixel sparks.
 */
export function createHolySwordRig(maxAnisotropy: number, showPedestal = true): HolySwordRigHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const group = new THREE.Group();
  group.name = 'HolySwordStudioRig';

  let bladeGrid = createHolySwordPresetGrid('solar');
  let bladeTex = createPaintedPixelGridTexture(
    bladeGrid,
    HOLY_SWORD_CANVAS_W,
    HOLY_SWORD_CANVAS_H,
    maxAnisotropy,
  );

  // Showcase pedestal (visible in Item Studio, hidden when held or floating in Fountain)
  const pedestalGroup = new THREE.Group();
  pedestalGroup.name = 'HolySwordPedestal';
  pedestalGroup.visible = showPedestal;
  group.add(pedestalGroup);

  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x384152, roughness: 0.78, metalness: 0.14 }));
  const marbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.56, metalness: 0.08 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.85 }));
  const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3618, roughness: 0.82, metalness: 0.06 }));

  const pedBase = new THREE.Mesh(trackGeo(rbox(0.95, 0.14, 0.95)), stoneMat);
  pedBase.position.y = 0.07;
  const pedTop = new THREE.Mesh(trackGeo(rbox(0.68, 0.1, 0.68)), marbleMat);
  pedTop.position.y = 0.19;
  const pedRing = new THREE.Mesh(trackGeo(rbox(0.74, 0.035, 0.74)), goldMat);
  pedRing.position.y = 0.245;
  pedestalGroup.add(pedBase, pedTop, pedRing);

  // Floating sword pivot — clear vertical margin above pedestal so pommel never clips
  const swordPivot = new THREE.Group();
  swordPivot.name = 'HolySwordMesh';
  swordPivot.position.y = showPedestal ? 1.14 : 0;
  group.add(swordPivot);

  const bladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bladeTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.2,
      metalness: 0.45,
      emissive: 0xfacc15,
      emissiveMap: bladeTex,
      emissiveIntensity: 0.52,
    }),
  );

  // 3-layer crisp voxel thickness for the painted blade (rows 0..14 only cleanly framed above 3D hilt)
  const bladeGeo = trackGeo(new THREE.PlaneGeometry(0.92, 1.38));
  for (let i = -1; i <= 1; i++) {
    const layer = new THREE.Mesh(bladeGeo, bladeMat);
    layer.position.z = i * 0.024;
    layer.castShadow = true;
    swordPivot.add(layer);
  }

  // Sculpted 3D crossguard wings + central sun gem + grip + pommel aligned flush to 16×24 rows
  const guardBar = new THREE.Mesh(trackGeo(rbox(0.56, 0.11, 0.13)), goldMat);
  guardBar.position.y = -0.31;
  const guardWingL = new THREE.Mesh(trackGeo(rbox(0.32, 0.085, 0.11)), goldMat);
  guardWingL.position.set(0.31, -0.27, 0);
  guardWingL.rotation.z = -0.22;
  const guardWingR = new THREE.Mesh(trackGeo(rbox(0.32, 0.085, 0.11)), goldMat);
  guardWingR.position.set(-0.31, -0.27, 0);
  guardWingR.rotation.z = 0.22;
  const guardGem = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.075, 0)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.05,
        roughness: 0.12,
        metalness: 0.25,
      }),
    ),
  );
  guardGem.position.set(0, -0.31, 0);
  const grip = new THREE.Mesh(trackGeo(rbox(0.115, 0.28, 0.115)), leatherMat);
  grip.position.y = -0.49;
  const pommel = new THREE.Mesh(trackGeo(rbox(0.18, 0.11, 0.14)), goldMat);
  pommel.position.y = -0.65;
  swordPivot.add(guardBar, guardWingL, guardWingR, guardGem, grip, pommel);

  // Subtle aura halo ring around pedestal
  const haloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const haloRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.42, 0.56, 28)), haloMat);
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.27;
  haloRing.visible = showPedestal;
  group.add(haloRing);

  // Rising golden pixel sparkle pool (saved Studio Effect!)
  const sparkPool = createPixelDissolveDropPool({
    name: 'HolySwordSparkPool',
    parent: group,
    colors: [0xfef08a, 0xfacc15, 0xffffff, 0xf59e0b],
    count: 20,
    cubeSize: 0.032,
    renderOrder: 12,
    trackGeo,
    trackMat,
  });
  let spawnAccum = 0;

  const setGrid = (grid: ReadonlyArray<ReadonlyArray<string | null>>): void => {
    bladeGrid = grid.map((r) => [...r]);
    const prev = bladeTex;
    bladeTex = createPaintedPixelGridTexture(
      bladeGrid,
      HOLY_SWORD_CANVAS_W,
      HOLY_SWORD_CANVAS_H,
      maxAnisotropy,
    );
    bladeMat.map = bladeTex;
    bladeMat.emissiveMap = bladeTex;
    bladeMat.needsUpdate = true;
    prev.dispose();
  };

  const setPreset = (preset: HolySwordPresetId): void => {
    setGrid(createHolySwordPresetGrid(preset));
    const emColor =
      preset === 'celestial'
        ? 0x38bdf8
        : preset === 'void_holy'
          ? 0xa855f7
          : preset === 'emerald'
            ? 0x10b981
            : 0xfacc15;
    bladeMat.emissive.setHex(emColor);
    haloMat.color.setHex(emColor);
  };

  const update = (dt: number, elapsedTime: number, spin = true): void => {
    if (showPedestal) {
      swordPivot.position.y = 1.14 + Math.sin(elapsedTime * 2.2) * 0.055;
    }
    if (spin) {
      swordPivot.rotation.y = elapsedTime * 0.75;
    }
    haloMat.opacity = 0.25 + 0.14 * Math.sin(elapsedTime * 3.1);
    spawnAccum += dt * 7;
    while (spawnAccum >= 1) {
      spawnAccum -= 1;
      const a = Math.random() * Math.PI * 2;
      const r = 0.14 + Math.random() * 0.26;
      sparkPool.spawn({
        x: Math.cos(a) * r,
        y: (showPedestal ? 0.52 : -0.35) + Math.random() * 0.85,
        z: Math.sin(a) * r,
        vx: (Math.random() - 0.5) * 0.08,
        vy: 0.35 + Math.random() * 0.28,
        vz: (Math.random() - 0.5) * 0.08,
        maxLife: 0.75 + Math.random() * 0.55,
      });
    }
    sparkPool.update(dt, -0.05);
  };

  return {
    group,
    setGrid,
    setPreset,
    update,
    dispose: () => {
      bladeTex.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

/**
 * Compact 3D display mesh for ANY catalog item — used above the Auction Fountain
 * and equipped on the Player Avatar inside World Studio!
 */
export type FountainDisplayItemId = StudioItemId | 'mystery_sword' | 'mystery_axe';

export function createAuctionItemDisplayMesh(
  itemId: FountainDisplayItemId,
  maxAnisotropy: number,
  _customHolySwordGrid?: ReadonlyArray<ReadonlyArray<string | null>> | null,
  _customHolySwordPreset?: HolySwordPresetId | null,
): THREE.Group {
  const wrap = new THREE.Group();
  wrap.name = `ItemDisplay_${itemId}`;

  if (itemId === 'mystery_sword') {
    const mys = createMysterySwordMesh(maxAnisotropy, true, false);
    // Center the tilted silhouette nicely inside the fountain beam
    mys.group.scale.setScalar(0.62);
    mys.group.position.y = -0.62;
    wrap.add(mys.group);
    wrap.userData.innerRig = mys;
    return wrap;
  }

  if (itemId === 'mystery_axe') {
    const mysAx = createMysteryAxeMesh(maxAnisotropy, true, false);
    mysAx.group.scale.setScalar(0.58);
    mysAx.group.position.y = -0.64;
    wrap.add(mysAx.group);
    wrap.userData.innerRig = mysAx;
    return wrap;
  }

  if (isRobloxAxeTierId(itemId)) {
    const ax = createRobloxAxeMesh(itemId, maxAnisotropy, true);
    ax.group.scale.setScalar(0.56);
    ax.group.position.y = -0.58;
    wrap.add(ax.group);
    wrap.userData.innerRig = ax;
    return wrap;
  }

  const swordId = isRobloxSwordTierId(itemId) ? itemId : 'cosmic_harbinger';
  const sw = createRobloxSwordMesh(swordId, maxAnisotropy, true);
  // Sized so even the tallest Mythic blade floats completely inside the fountain beam
  sw.group.scale.setScalar(0.56);
  wrap.add(sw.group);
  wrap.userData.innerRig = sw;
  return wrap;
}

export interface AuctionFountainRigHandle {
  group: THREE.Group;
  setCrestGrid: (grid: ReadonlyArray<ReadonlyArray<string | null>>) => void;
  setCrestPreset: (preset: FountainPresetId) => void;
  setHolySwordStyle: (
    grid: ReadonlyArray<ReadonlyArray<string | null>> | null,
    preset: HolySwordPresetId | null,
  ) => void;
  setActiveItem: (itemId: FountainDisplayItemId) => void;
  getActiveItemId: () => FountainDisplayItemId;
  triggerRevealBurst: (colorHex: number) => void;
  update: (dt: number, elapsedTime: number) => void;
  dispose: () => void;
}

/**
 * 3-Phase Sculpted Auction Fountain (centerpiece of Character & Item Studio and World Studio Plaza).
 */
export function createAuctionFountainRig(
  maxAnisotropy: number,
  initialItemId: FountainDisplayItemId = 'mystery_sword',
): AuctionFountainRigHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const group = new THREE.Group();
  group.name = 'AuctionFountainRig';

  let crestGrid = createFountainCrestPresetGrid('azure');
  let crestTex = createPaintedPixelGridTexture(
    crestGrid,
    FOUNTAIN_CANVAS_W,
    FOUNTAIN_CANVAS_H,
    maxAnisotropy,
  );
  const waterTex = createFountainWaterTexture(maxAnisotropy);

  const stoneBaseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.08 }));
  const marbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.54, metalness: 0.06 }));
  const slateTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.16 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.84 }));
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.84,
      roughness: 0.12,
      metalness: 0.18,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
    }),
  );
  const crestMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: crestTex,
      emissive: 0x38bdf8,
      emissiveMap: crestTex,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.28,
    }),
  );

  // Tier 1: Stepped Octagonal Plinth Base (flush at y = 0)
  const step1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.15, 2.35, 0.26, 8)), stoneBaseMat);
  step1.position.y = 0.13;
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.88, 1.98, 0.18, 8)), marbleMat);
  step2.position.y = 0.35;
  step2.receiveShadow = true;
  group.add(step1, step2);

  // Tier 2: Carved Marble Basin Walls + 4 Corner Pilasters + Glowing Arcane Water
  const basinFloor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.55, 1.55, 0.16, 8)), slateTrimMat);
  basinFloor.position.y = 0.5;
  group.add(basinFloor);

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const wall = new THREE.Mesh(trackGeo(rbox(1.36, 0.52, 0.24)), i % 2 === 0 ? marbleMat : slateTrimMat);
    wall.position.set(Math.sin(angle) * 1.62, 0.72, Math.cos(angle) * 1.62);
    wall.rotation.y = angle;
    wall.castShadow = true;
    const cap = new THREE.Mesh(trackGeo(rbox(1.42, 0.1, 0.3)), marbleMat);
    cap.position.set(Math.sin(angle) * 1.62, 1.0, Math.cos(angle) * 1.62);
    cap.rotation.y = angle;
    group.add(wall, cap);
  }

  // Water disc + animated concentric ripple ring
  const waterDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.52, 1.52, 0.08, 16)), waterMat);
  waterDisc.position.y = 0.84;
  group.add(waterDisc);

  const rippleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const rippleRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.45, 0.54, 24)), rippleMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.y = 0.895;
  group.add(rippleRing);

  // Tier 3: Central Pedestal Column + Live Paint Studio 16×16 Crest Plaques + Golden Crown
  const pedCore = new THREE.Mesh(trackGeo(rbox(0.86, 1.38, 0.86)), slateTrimMat);
  pedCore.position.y = 1.15;
  pedCore.castShadow = true;
  const pedCrown = new THREE.Mesh(trackGeo(rbox(1.06, 0.16, 1.06)), goldMat);
  pedCrown.position.y = 1.88;
  const pedBowl = new THREE.Mesh(trackGeo(rbox(1.22, 0.12, 1.22)), marbleMat);
  pedBowl.position.y = 1.98;
  group.add(pedCore, pedCrown, pedBowl);

  const crestGeo = trackGeo(new THREE.PlaneGeometry(0.68, 0.68));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const plaque = new THREE.Mesh(crestGeo, crestMat);
    plaque.position.set(Math.sin(a) * 0.445, 1.32, Math.cos(a) * 0.445);
    plaque.rotation.y = a;
    group.add(plaque);
  }

  // Four corner crystal spouts & arcing water streams
  const spoutGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    }),
  );
  const streamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const px = Math.sin(a) * 1.56;
    const pz = Math.cos(a) * 1.56;
    const pillar = new THREE.Mesh(trackGeo(rbox(0.32, 0.92, 0.32)), marbleMat);
    pillar.position.set(px, 1.22, pz);
    const finial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), spoutGlowMat);
    finial.position.set(px, 1.82, pz);
    const stream = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.78, 0.1)), streamMat);
    stream.position.set(Math.sin(a) * 1.24, 1.28, Math.cos(a) * 1.24);
    stream.rotation.order = 'YXZ';
    stream.rotation.y = a;
    stream.rotation.x = 0.68;
    group.add(pillar, finial, stream);
  }

  // Vertical Rarity Beam + Auction Item Display Pedestal floating above Fountain
  const isInitialMystery = initialItemId === 'mystery_sword' || initialItemId === 'mystery_axe';
  const initialBeamColor = isInitialMystery
    ? 0x67e8f9
    : RARITY_META[STUDIO_ITEM_MAP[initialItemId].rarity].beamColor;
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: initialBeamColor,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const beamMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.58, 0.38, 3.0, 12, 1, true)),
    beamMat,
  );
  beamMesh.position.y = 3.25;
  group.add(beamMesh);

  const itemAnchor = new THREE.Group();
  itemAnchor.name = 'FountainProducedItemAnchor';
  itemAnchor.position.y = 3.02;
  group.add(itemAnchor);

  // Expanding reveal shockwave ring for Mystery Sword true-form unveil!
  const revealRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const revealRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.32, 0.56, 36)), revealRingMat);
  revealRing.rotation.x = -Math.PI / 2;
  revealRing.position.y = 3.05;
  group.add(revealRing);
  let revealBurstT = 0;

  // Orbiting auction floor ring around base
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: initialBeamColor,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const auctionRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.35, 2.52, 48)), ringMat);
  auctionRing.rotation.x = -Math.PI / 2;
  auctionRing.position.y = 0.03;
  group.add(auctionRing);

  // Rising pixel fountain sparkles (saved Studio Effect!)
  const fountainDrops = createPixelDissolveDropPool({
    name: 'AuctionFountainSparkles',
    parent: group,
    colors: [0xbae6fd, 0x38bdf8, 0xfef08a, 0xc084fc],
    count: 34,
    cubeSize: 0.052,
    renderOrder: 12,
    trackGeo,
    trackMat,
  });

  let activeItemId: FountainDisplayItemId = initialItemId;
  let customSwordGrid: ReadonlyArray<ReadonlyArray<string | null>> | null = null;
  let customSwordPreset: HolySwordPresetId | null = 'solar';
  let itemDisplay: THREE.Group = createAuctionItemDisplayMesh(
    initialItemId,
    maxAnisotropy,
    customSwordGrid,
    customSwordPreset,
  );
  itemAnchor.add(itemDisplay);
  let sparkAccum = 0;

  const disposeItemDisplay = (meshGroup: THREE.Group): void => {
    const inner = meshGroup.userData.innerRig as HolySwordRigHandle | undefined;
    if (inner) inner.dispose();
  };

  const setActiveItem = (itemId: FountainDisplayItemId): void => {
    if (activeItemId === itemId) return;
    activeItemId = itemId;
    itemAnchor.remove(itemDisplay);
    disposeItemDisplay(itemDisplay);
    itemDisplay = createAuctionItemDisplayMesh(
      itemId,
      maxAnisotropy,
      customSwordGrid,
      customSwordPreset,
    );
    itemAnchor.add(itemDisplay);
    const beamHex =
      itemId === 'mystery_sword' || itemId === 'mystery_axe'
        ? 0x67e8f9
        : RARITY_META[STUDIO_ITEM_MAP[itemId].rarity].beamColor;
    beamMat.color.setHex(beamHex);
    ringMat.color.setHex(beamHex);
  };

  const triggerRevealBurst = (colorHex: number): void => {
    revealBurstT = 1.0;
    revealRingMat.color.setHex(colorHex);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      fountainDrops.spawn({
        x: Math.cos(a) * 0.2,
        y: 3.0,
        z: Math.sin(a) * 0.2,
        vx: Math.cos(a) * (1.2 + Math.random() * 0.8),
        vy: 0.4 + Math.random() * 0.9,
        vz: Math.sin(a) * (1.2 + Math.random() * 0.8),
        maxLife: 0.7 + Math.random() * 0.4,
      });
    }
  };

  const setHolySwordStyle = (
    grid: ReadonlyArray<ReadonlyArray<string | null>> | null,
    preset: HolySwordPresetId | null,
  ): void => {
    customSwordGrid = grid ? grid.map((r) => [...r]) : null;
    customSwordPreset = preset;
  };

  const setCrestGrid = (grid: ReadonlyArray<ReadonlyArray<string | null>>): void => {
    crestGrid = grid.map((r) => [...r]);
    const prev = crestTex;
    crestTex = createPaintedPixelGridTexture(
      crestGrid,
      FOUNTAIN_CANVAS_W,
      FOUNTAIN_CANVAS_H,
      maxAnisotropy,
    );
    crestMat.map = crestTex;
    crestMat.emissiveMap = crestTex;
    crestMat.needsUpdate = true;
    prev.dispose();
  };

  const setCrestPreset = (preset: FountainPresetId): void => {
    setCrestGrid(createFountainCrestPresetGrid(preset));
    const em =
      preset === 'monarch'
        ? 0xa855f7
        : preset === 'solar'
          ? 0xf59e0b
          : preset === 'emerald'
            ? 0x10b981
            : 0x38bdf8;
    crestMat.emissive.setHex(em);
    waterMat.emissive.setHex(em);
    spoutGlowMat.emissive.setHex(em);
  };

  const update = (dt: number, elapsedTime: number): void => {
    waterTex.offset.x = (elapsedTime * 0.14) % 1;
    waterTex.offset.y = (elapsedTime * 0.08) % 1;
    const rippleT = (elapsedTime * 0.72) % 1;
    rippleRing.scale.setScalar(0.55 + rippleT * 2.15);
    rippleMat.opacity = (1 - rippleT) * 0.48;

    const isMystery = activeItemId === 'mystery_sword' || activeItemId === 'mystery_axe';
    itemAnchor.position.y = 3.02 + Math.sin(elapsedTime * 2.0) * 0.11;
    itemAnchor.rotation.y = isMystery
      ? Math.sin(elapsedTime * 0.85) * 0.25
      : elapsedTime * 0.85;
    const inner = itemDisplay.userData.innerRig as HolySwordRigHandle | undefined;
    if (inner) {
      inner.update(dt, elapsedTime, false);
    }
    if (isMystery) {
      const mHue = (0.52 + Math.sin(elapsedTime * 1.1) * 0.22 + 1) % 1;
      beamMat.color.setHSL(mHue, 0.92, 0.62);
      ringMat.color.setHSL((mHue + 0.16) % 1, 0.92, 0.64);
    }
    if (revealBurstT > 0) {
      revealBurstT = Math.max(0, revealBurstT - dt * 1.25);
      const prog = 1 - revealBurstT;
      revealRing.scale.setScalar(0.8 + prog * 5.2);
      revealRingMat.opacity = revealBurstT * 0.92;
      itemAnchor.scale.setScalar(1 + Math.sin(prog * Math.PI) * 0.34);
      beamMat.opacity = 0.16 + revealBurstT * 0.42;
    } else {
      revealRingMat.opacity = 0;
      itemAnchor.scale.setScalar(1);
      beamMat.opacity = 0.11 + 0.06 * Math.sin(elapsedTime * 2.8);
    }
    ringMat.opacity = 0.36 + 0.18 * Math.sin(elapsedTime * 2.2);

    sparkAccum += dt * 11;
    while (sparkAccum >= 1) {
      sparkAccum -= 1;
      const a = Math.random() * Math.PI * 2;
      const rad = 0.45 + Math.random() * 1.1;
      fountainDrops.spawn({
        x: Math.cos(a) * rad,
        y: 0.92 + Math.random() * 0.2,
        z: Math.sin(a) * rad,
        vx: (Math.random() - 0.5) * 0.12,
        vy: 0.52 + Math.random() * 0.44,
        vz: (Math.random() - 0.5) * 0.12,
        maxLife: 0.85 + Math.random() * 0.75,
      });
    }
    fountainDrops.update(dt, -0.02);
  };

  return {
    group,
    setCrestGrid,
    setCrestPreset,
    setHolySwordStyle,
    setActiveItem,
    getActiveItemId: () => activeItemId,
    triggerRevealBurst,
    update,
    dispose: () => {
      disposeItemDisplay(itemDisplay);
      crestTex.dispose();
      waterTex.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export interface PlazaWorldHandle {
  group: THREE.Group;
  fountain: AuctionFountainRigHandle;
  setHolySwordStyle: (
    grid: ReadonlyArray<ReadonlyArray<string | null>> | null,
    preset: HolySwordPresetId | null,
  ) => void;
  setPlayerEquipped: (slot: ItemEquipSlot, itemId: StudioItemId | null) => void;
  setPlaceholderPlayerVisible: (visible: boolean) => void;
  getPlayerPosition: () => readonly [number, number, number];
  getPlayerHopOffset: () => number;
  triggerBidderHop: (bidderId: PlazaBidder['id']) => void;
  update: (dt: number, elapsedTime: number) => void;
  dispose: () => void;
}

/**
 * Roblox-style Plaza World centered on the Auction Fountain, populated with
 * colonnade pillars, benches, warm plaza lanterns, trees, and 3 AI bidders + Player Avatar!
 */
export function createPlazaWorldRig(
  maxAnisotropy: number,
  initialItemId: FountainDisplayItemId = 'mystery_sword',
): PlazaWorldHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const group = new THREE.Group();
  group.name = 'RobloxPlazaWorld';

  // Ground: Stud-grid flagstone Plaza floor
  const plazaTex = createPlazaGroundTexture(maxAnisotropy);
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: plazaTex,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const ground = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(15.5, 48)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  group.add(ground);

  // Raised circular promenade deck around Fountain
  const terraceMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b465a, roughness: 0.78 }));
  const terrace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(5.6, 5.9, 0.08, 32)), terraceMat);
  terrace.position.y = -0.02;
  terrace.receiveShadow = true;
  group.add(terrace);

  // Centerpiece Auction Fountain
  const fountain = createAuctionFountainRig(maxAnisotropy, initialItemId);
  group.add(fountain.group);

  // Perimeter colonnade pillars, warm lanterns, benches & voxel cypress trees
  const pillarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 0.7 }));
  const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.84 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f6f4e, roughness: 0.82 }));
  const lanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    }),
  );

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const dist = 7.4;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;

    // Lantern pillar
    const base = new THREE.Mesh(trackGeo(rbox(0.85, 0.45, 0.85)), trimMat);
    base.position.set(px, 0.225, pz);
    const col = new THREE.Mesh(trackGeo(rbox(0.54, 3.1, 0.54)), pillarMat);
    col.position.set(px, 1.9, pz);
    const cap = new THREE.Mesh(trackGeo(rbox(0.82, 0.26, 0.82)), trimMat);
    cap.position.set(px, 3.55, pz);
    const lamp = new THREE.Mesh(trackGeo(rbox(0.42, 0.52, 0.42)), lanternMat);
    lamp.position.set(px, 3.92, pz);
    group.add(base, col, cap, lamp);

    // Plaza cypress planter tucked behind each pillar
    const tx = Math.cos(a) * 9.5;
    const tz = Math.sin(a) * 9.5;
    const planter = new THREE.Mesh(trackGeo(rbox(1.2, 0.42, 1.2)), trimMat);
    planter.position.set(tx, 0.21, tz);
    const trunk = new THREE.Mesh(trackGeo(rbox(0.32, 0.9, 0.32)), woodMat);
    trunk.position.set(tx, 0.82, tz);
    const leaves1 = new THREE.Mesh(trackGeo(rbox(1.15, 1.05, 1.15)), leafMat);
    leaves1.position.set(tx, 1.65, tz);
    const leaves2 = new THREE.Mesh(trackGeo(rbox(0.76, 0.95, 0.76)), leafMat);
    leaves2.position.set(tx, 2.52, tz);
    group.add(planter, trunk, leaves1, leaves2);
  }

  // 4 Wooden Plaza Benches facing the Fountain
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const bx = Math.sin(a) * 6.5;
    const bz = Math.cos(a) * 6.5;
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = a + Math.PI;
    const seat = new THREE.Mesh(trackGeo(rbox(1.65, 0.14, 0.58)), woodMat);
    seat.position.y = 0.42;
    const legL = new THREE.Mesh(trackGeo(rbox(0.14, 0.42, 0.48)), trimMat);
    legL.position.set(0.65, 0.21, 0);
    const legR = legL.clone();
    legR.position.x = -0.65;
    bench.add(seat, legL, legR);
    group.add(bench);
  }

  // Stylized Roblox-blocky Plaza Bidders (Player + 3 AI rivals facing the Auction Fountain!)
  const bidderRigs: Record<
    PlazaBidder['id'],
    { root: THREE.Group; armR: THREE.Group; handMount: THREE.Group; backMount: THREE.Group; hop: number }
  > = {} as Record<
    PlazaBidder['id'],
    { root: THREE.Group; armR: THREE.Group; handMount: THREE.Group; backMount: THREE.Group; hop: number }
  >;

  const positions: Record<PlazaBidder['id'], [number, number]> = {
    player: [0, 3.85],
    bot_aurelia: [-3.55, 0.65],
    bot_kael: [3.55, 0.65],
    bot_momo: [0, -3.75],
  };

  for (const bidder of PLAZA_BIDDERS) {
    const [bx, bz] = positions[bidder.id];
    const root = new THREE.Group();
    root.name = `PlazaAvatar_${bidder.id}`;
    root.position.set(bx, 0, bz);
    root.lookAt(0, 0, 0);

    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.78 }));
    const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: bidder.color, roughness: 0.65 }));
    const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 }));
    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bidder.accent,
        emissive: bidder.color,
        emissiveIntensity: bidder.id === 'player' ? 0.35 : 0.16,
        roughness: 0.45,
      }),
    );

    const legL = new THREE.Mesh(trackGeo(rbox(0.28, 0.62, 0.28)), pantsMat);
    legL.position.set(0.16, 0.31, 0);
    const legR = legL.clone();
    legR.position.x = -0.16;
    const torso = new THREE.Mesh(trackGeo(rbox(0.62, 0.68, 0.32)), shirtMat);
    torso.position.y = 0.96;
    const head = new THREE.Mesh(trackGeo(rbox(0.46, 0.46, 0.46)), skinMat);
    head.position.y = 1.56;
    const hatBand = new THREE.Mesh(trackGeo(rbox(0.5, 0.14, 0.5)), accentMat);
    hatBand.position.y = 1.76;

    const armL = new THREE.Mesh(trackGeo(rbox(0.24, 0.58, 0.24)), shirtMat);
    armL.position.set(0.45, 0.98, 0);
    const armRPivot = new THREE.Group();
    armRPivot.position.set(-0.45, 1.22, 0);
    const armRMesh = new THREE.Mesh(trackGeo(rbox(0.24, 0.58, 0.24)), shirtMat);
    armRMesh.position.y = -0.24;
    const handMount = new THREE.Group();
    handMount.position.set(0, -0.48, 0.18);
    handMount.rotation.x = Math.PI * 0.36;
    handMount.scale.setScalar(0.62);
    armRPivot.add(armRMesh, handMount);

    const backMount = new THREE.Group();
    backMount.position.set(0, 0.98, -0.24);
    backMount.scale.setScalar(0.75);

    // Subtle ground highlight halo under Player avatar
    if (bidder.id === 'player') {
      const pRing = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(0.45, 0.56, 24)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );
      pRing.rotation.x = -Math.PI / 2;
      pRing.position.y = 0.04;
      root.add(pRing);
    }

    const bodyGroup = new THREE.Group();
    bodyGroup.name = `PlazaAvatarBody_${bidder.id}`;
    bodyGroup.add(legL, legR, torso, head, hatBand, armL, armRPivot, backMount);
    root.add(bodyGroup);
    root.userData.bodyGroup = bodyGroup;
    group.add(root);
    bidderRigs[bidder.id] = { root, armR: armRPivot, handMount, backMount, hop: 0 };
  }

  let equippedHandMesh: THREE.Group | null = null;
  let equippedBackMesh: THREE.Group | null = null;
  let customSwordGrid: ReadonlyArray<ReadonlyArray<string | null>> | null = null;
  let customSwordPreset: HolySwordPresetId | null = 'solar';

  const setPlayerEquipped = (slot: ItemEquipSlot, itemId: StudioItemId | null): void => {
    const pRig = bidderRigs.player;
    if (slot === 'hand') {
      if (equippedHandMesh) {
        const inner = equippedHandMesh.userData.innerRig as HolySwordRigHandle | undefined;
        if (inner) inner.dispose();
        pRig.handMount.remove(equippedHandMesh);
        equippedHandMesh = null;
      }
      if (itemId) {
        equippedHandMesh = createAuctionItemDisplayMesh(
          itemId,
          maxAnisotropy,
          customSwordGrid,
          customSwordPreset,
        );
        pRig.handMount.add(equippedHandMesh);
      }
    } else if (slot === 'back') {
      if (equippedBackMesh) {
        pRig.backMount.remove(equippedBackMesh);
        equippedBackMesh = null;
      }
      if (itemId) {
        equippedBackMesh = createAuctionItemDisplayMesh(itemId, maxAnisotropy);
        pRig.backMount.add(equippedBackMesh);
      }
    }
  };

  const setHolySwordStyle = (
    grid: ReadonlyArray<ReadonlyArray<string | null>> | null,
    preset: HolySwordPresetId | null,
  ): void => {
    customSwordGrid = grid ? grid.map((r) => [...r]) : null;
    customSwordPreset = preset;
    fountain.setHolySwordStyle(customSwordGrid, customSwordPreset);
  };

  const triggerBidderHop = (bidderId: PlazaBidder['id']): void => {
    const rig = bidderRigs[bidderId];
    if (rig) {
      rig.hop = 1.0;
    }
  };

  const setPlaceholderPlayerVisible = (visible: boolean): void => {
    const pBody = bidderRigs.player.root.userData.bodyGroup as THREE.Group | undefined;
    if (pBody) pBody.visible = visible;
  };

  let playerHopOffset = 0;

  const update = (dt: number, elapsedTime: number): void => {
    fountain.update(dt, elapsedTime);
    if (equippedHandMesh) {
      const inner = equippedHandMesh.userData.innerRig as HolySwordRigHandle | undefined;
      if (inner) inner.update(dt, elapsedTime, false);
    }
    for (let i = 0; i < PLAZA_BIDDERS.length; i++) {
      const id = PLAZA_BIDDERS[i].id;
      const rig = bidderRigs[id];
      rig.hop = Math.max(0, rig.hop - dt * 1.9);
      const bounce = Math.sin(rig.hop * Math.PI) * 0.42;
      if (id === 'player') {
        playerHopOffset = bounce;
        const pBody = rig.root.userData.bodyGroup as THREE.Group | undefined;
        if (pBody) {
          pBody.position.y = Math.sin(elapsedTime * 1.8 + i * 1.4) * 0.02 + bounce;
        }
      } else {
        rig.root.position.y = Math.sin(elapsedTime * 1.8 + i * 1.4) * 0.02 + bounce;
      }
      rig.armR.rotation.x = rig.hop > 0.02 ? -Math.sin(rig.hop * Math.PI) * 1.9 : Math.sin(elapsedTime * 1.5 + i) * 0.08;
    }
  };

  return {
    group,
    fountain,
    setHolySwordStyle,
    setPlayerEquipped,
    setPlaceholderPlayerVisible,
    getPlayerPosition: () => [positions.player[0], 0, positions.player[1]],
    getPlayerHopOffset: () => playerHopOffset,
    triggerBidderHop,
    update,
    dispose: () => {
      if (equippedHandMesh) {
        const inner = equippedHandMesh.userData.innerRig as HolySwordRigHandle | undefined;
        if (inner) inner.dispose();
      }
      fountain.dispose();
      plazaTex.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
