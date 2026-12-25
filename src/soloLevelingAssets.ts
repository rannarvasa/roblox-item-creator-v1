import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  computeBackTabardColliders,
  computeFrontTabardColliders,
  computeHipFlapColliders,
  createClothChain,
  applyChainImpulse,
  sampleChainPoint,
  solveClothChain,
  type ClothBoneChain,
} from './timClothPhysics';
import {
  SOLO_COAT_HEM_EFFECT_COLORS,
  createPixelDissolveDropPool,
} from './timEffects';
import {
  SOLO_ARMOR_CANVAS_W,
  SOLO_ARMOR_CANVAS_H,
  SOLO_COAT_FRONT_W,
  SOLO_COAT_FRONT_H,
  SOLO_COAT_SLEEVE_W,
  SOLO_COAT_SLEEVE_H,
  createAnimatedSoloArmorPresetFrames,
  createAnimatedSoloHairPresetFrames,
  createPaintedCoatSkirtTexture,
  createPaintedPixelGridTexture,
  createPaintedSoloArmorTexture,
  createPaintedSoloHairTexture,
  createSoloCoatSurfaceGrid,
  createSoloTextureBundle,
  type SoloCoatSurfaceId,
  type SoloTextureBundle,
} from './timTextures';
import { PX, type InspectablePartId, type TimAnimation } from './timTypes';

export interface SoloBuildDeps {
  group: THREE.Group;
  hipsPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftHipLegPivot: THREE.Group;
  rightHipLegPivot: THREE.Group;
  maxAnisotropy: number;
  glintTex: THREE.CanvasTexture;
  inspectables: THREE.Object3D[];
  registerExplodable: (obj: THREE.Object3D, dx: number, dy: number, dz: number) => void;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
}

export interface SoloLevelingUpdateInput {
  dt: number;
  elapsedTime: number;
  animation: TimAnimation;
  breeze: number;
  reactivity: number;
  hipVelY: number;
  headVelX: number;
  headVelY: number;
  leftLegRotX: number;
  rightLegRotX: number;
  leftArmRotX: number;
  rightArmRotX: number;
  leftKneeRotX: number;
  rightKneeRotX: number;
  leftLegRotZ: number;
  rightLegRotZ: number;
  showArmor: boolean;
  showHair: boolean;
  showSkin: boolean;
  showFabric: boolean;
  enchanted: boolean;
  fabricOpacity: number;
  tipBlurFade: number;
  coatDissolveHem: boolean;
  showcaseStand: boolean;
  showBones: boolean;
}

export interface SoloLevelingHandle {
  applyState: (opts: {
    active: boolean;
    showArmor: boolean;
    showHair: boolean;
    showSkin: boolean;
    showFabric: boolean;
    enchanted: boolean;
    fabricOpacity: number;
    tipBlurFade: number;
    coatDissolveHem: boolean;
    showcaseStand: boolean;
    showBones: boolean;
    heldItem: string;
  }) => void;
  update: (input: SoloLevelingUpdateInput) => void;
  impulse: (strength: number) => void;
  getLayer1Materials: () => {
    torso: THREE.MeshStandardMaterial[];
    arm: THREE.MeshStandardMaterial[];
    leg: THREE.MeshStandardMaterial[];
    hairDark: THREE.CanvasTexture;
    eyeIrisViolet: THREE.CanvasTexture;
  };
  setCustomArmorFrames: (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    opts?: { playing?: boolean; fps?: number; lockedFrame?: number | null },
  ) => void;
  setCustomCoatSurface: (
    surface: Exclude<SoloCoatSurfaceId, 'back_emblem'>,
    grid: ReadonlyArray<ReadonlyArray<string | null>> | null,
  ) => void;
  setCustomHairFrames: (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    opts?: { playing?: boolean; fps?: number; lockedFrame?: number | null },
  ) => void;
  dispose: () => void;
}

function tag(
  obj: THREE.Object3D,
  partId: InspectablePartId,
  inspectables: THREE.Object3D[],
): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.partId = partId;
      inspectables.push(child);
    }
  });
}

function rbox(w: number, h: number, d: number, r = PX * 0.12): RoundedBoxGeometry {
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.25, h * 0.25, d * 0.25));
}

interface SoloClothPanel {
  pivot: THREE.Group;
  geo: THREE.PlaneGeometry;
  baseX: Float32Array;
  baseY: Float32Array;
  chain: ClothBoneChain;
  signZ: number;
  w: number;
  h: number;
  segsY: number;
  boneVisuals: Array<{ joint: THREE.Mesh; rod: THREE.Mesh; mat: THREE.MeshBasicMaterial }>;
}

interface SoloAuraParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  baseScale: number;
  swirlPhase: number;
  swirlAmp: number;
}

export function createSoloLevelingRig(deps: SoloBuildDeps): SoloLevelingHandle {
  const {
    group,
    hipsPivot,
    torsoPivot,
    headPivot,
    leftShoulderPivot,
    leftForearmPivot,
    rightShoulderPivot,
    rightForearmPivot,
    leftKneePivot,
    rightKneePivot,
    maxAnisotropy,
    glintTex,
    inspectables,
    registerExplodable,
    trackGeo,
    trackMat,
  } = deps;

  let currentFade = 0.85;
  let currentDissolveHem = true;
  let soloTex: SoloTextureBundle = createSoloTextureBundle(maxAnisotropy, currentFade, currentDissolveHem);

  // --- Phase 2: Paint Studio Live 2D Surfaces for ALL Monarch Coat Parts ---
  const defaultArmorFrames: THREE.CanvasTexture[] = createAnimatedSoloArmorPresetFrames('monarch').map(
    (grid) => createPaintedSoloArmorTexture(grid, maxAnisotropy),
  );
  const customArmorFrames: THREE.CanvasTexture[] = [];
  let usingCustomArmorFrames = false;
  let armorAnimPlaying = true;
  let armorAnimFps = 6;
  let armorLockedFrame: number | null = null;

  let frontCoatGrid: Array<Array<string | null>> = createSoloCoatSurfaceGrid('front_coat', 'monarch');
  let sleeveCuffGrid: Array<Array<string | null>> = createSoloCoatSurfaceGrid('sleeve_cuff', 'monarch');
  let coatSkirtGrid: Array<Array<string | null>> = createSoloCoatSurfaceGrid('coat_skirt', 'monarch');

  let frontCoatTex: THREE.CanvasTexture = createPaintedPixelGridTexture(
    frontCoatGrid,
    SOLO_COAT_FRONT_W,
    SOLO_COAT_FRONT_H,
    maxAnisotropy,
  );
  let sleeveCuffTex: THREE.CanvasTexture = createPaintedPixelGridTexture(
    sleeveCuffGrid,
    SOLO_COAT_SLEEVE_W,
    SOLO_COAT_SLEEVE_H,
    maxAnisotropy,
  );
  let coatSkirtTex: THREE.CanvasTexture = createPaintedCoatSkirtTexture(
    coatSkirtGrid,
    maxAnisotropy,
    currentDissolveHem,
    currentFade,
  );

  const defaultHairFrames: THREE.CanvasTexture[] = createAnimatedSoloHairPresetFrames('jinwoo').map(
    (grid) => createPaintedSoloHairTexture(grid, maxAnisotropy),
  );
  const customHairFrames: THREE.CanvasTexture[] = [];
  let usingCustomHairFrames = false;
  let hairAnimPlaying = true;
  let hairAnimFps = 6;
  let hairLockedFrame: number | null = null;

  // --- Shared Painted PBR Materials (white multiplier so 2D Paint Studio colors read cleanly!) ---
  const coatFrontMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: frontCoatTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  const coatBackSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: soloTex.coatBackPanel,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  const coatCollarMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: soloTex.collarSlateTex,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.16,
    }),
  );
  const coatSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: sleeveCuffTex,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.16,
    }),
  );
  const coatPocketMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: soloTex.pocketCargoTex,
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.12,
    }),
  );
  const coatSlateSolidMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262a38, roughness: 0.74, metalness: 0.14 }),
  );
  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x35394a, roughness: 0.42, metalness: 0.55 }),
  );
  const plateLightMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b5166, roughness: 0.34, metalness: 0.65 }),
  );
  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x392c2a, roughness: 0.78, metalness: 0.08 }),
  );
  const buckleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xbcc5d6, roughness: 0.25, metalness: 0.86 }),
  );
  const runeGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9333ea,
      emissive: 0x6b21a8,
      emissiveIntensity: 0.36,
      roughness: 0.34,
      metalness: 0.16,
    }),
  );
  const frostGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.22,
    }),
  );
  const soloHairMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: soloTex.hairDark,
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.12,
    }),
  );
  const soloHairTipMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: defaultHairFrames[0],
      transparent: true,
      alphaTest: 0.14,
      side: THREE.DoubleSide,
      roughness: 0.66,
      metalness: 0.1,
    }),
  );
  const soloSigilMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: defaultArmorFrames[0],
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      roughness: 0.24,
      metalness: 0.28,
      emissive: 0xa855f7,
      emissiveMap: defaultArmorFrames[0],
      emissiveIntensity: 0.92,
    }),
  );
  const soloGlintMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: glintTex,
      color: 0xc084fc,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const coatTailMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: coatSkirtTex,
      transparent: true,
      alphaTest: 0.01,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 0.74,
      metalness: 0.12,
      opacity: 0.94,
    }),
  );
  const auraRibbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: soloTex.auraWisp,
      transparent: true,
      alphaTest: 0.01,
      depthWrite: false,
      side: THREE.DoubleSide,
      emissive: 0x9333ea,
      emissiveIntensity: 0.95,
      roughness: 0.3,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
    }),
  );

  // Layer 1 base body materials (black tee, wrist wraps, fingerless gloves, cargo pants)
  const makeLayer1Mat = (map: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    trackMat(new THREE.MeshStandardMaterial({ map, roughness: 0.84, metalness: 0.06 }));
  const l1TorsoFront = makeLayer1Mat(soloTex.torsoFront);
  const l1TorsoBack = makeLayer1Mat(soloTex.torsoBack);
  const l1TorsoSide = makeLayer1Mat(soloTex.torsoSide);
  const l1TorsoCap = makeLayer1Mat(soloTex.torsoCap);
  const l1ArmFront = makeLayer1Mat(soloTex.armFront);
  const l1ArmSide = makeLayer1Mat(soloTex.armSide);
  const l1ArmPalm = makeLayer1Mat(soloTex.armPalm);
  const l1LegFront = makeLayer1Mat(soloTex.legFront);
  const l1LegSide = makeLayer1Mat(soloTex.legSide);

  const l1TorsoMats = [l1TorsoSide, l1TorsoSide, l1TorsoCap, l1TorsoCap, l1TorsoFront, l1TorsoBack];
  const l1ArmMats = [l1ArmSide, l1ArmSide, l1ArmPalm, l1ArmPalm, l1ArmFront, l1ArmFront];
  const l1LegMats = [l1LegSide, l1LegSide, l1ArmPalm, l1ArmPalm, l1LegFront, l1LegFront];

  // Layer 3 Second-Skin Rune Overlay materials (depthWrite: false)
  const clearOverlayMat = trackMat(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  const makeRuneOverlayMat = (map: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        emissive: 0xa855f7,
        emissiveMap: map,
        emissiveIntensity: 0.78,
        roughness: 0.25,
        blending: THREE.AdditiveBlending,
      }),
    );
  const runeTorsoFrontMat = makeRuneOverlayMat(soloTex.runeTorsoFront);
  const runeTorsoBackMat = makeRuneOverlayMat(soloTex.runeTorsoBack);
  const runeLimbOverlayMat = makeRuneOverlayMat(soloTex.runeLimbOverlay);

  const glintMeshes: THREE.Mesh[] = [];
  const skinOverlayMeshes: THREE.Mesh[] = [];
  const clothPanels: SoloClothPanel[] = [];

  const buildClothPanel = (
    name: string,
    parent: THREE.Object3D,
    px: number,
    py: number,
    pz: number,
    w: number,
    h: number,
    mat: THREE.Material,
    signZ: number,
    chainId: 'front' | 'back' | 'hipL' | 'hipR' | 'ribbonL' | 'ribbonR',
    bones: number,
    segsX: number,
    segsY: number,
    stiffness: number,
    damping: number,
    waveFreq: number,
    waveAmp: number,
    explodeOffset: [number, number, number],
    rotY = 0,
    rotZ = 0,
  ): SoloClothPanel => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(px, py, pz);
    pivot.rotation.y = rotY;
    pivot.rotation.z = rotZ;
    parent.add(pivot);
    registerExplodable(pivot, explodeOffset[0], explodeOffset[1], explodeOffset[2]);

    const geo = trackGeo(new THREE.PlaneGeometry(w, h, segsX, segsY));
    geo.translate(0, -h / 2, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const baseX = new Float32Array(pos.count);
    const baseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      baseX[i] = pos.getX(i);
      baseY[i] = pos.getY(i);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 7;
    mesh.castShadow = true;
    pivot.add(mesh);

    const chain = createClothChain(chainId, bones, h / bones, 0.22, -0.04, 1.15, 0.42);
    const boneVisuals: SoloClothPanel['boneVisuals'] = [];
    const jointGeo = trackGeo(new THREE.BoxGeometry(0.45 * PX, 0.45 * PX, 0.45 * PX));
    const rodGeo = trackGeo(new THREE.BoxGeometry(0.18 * PX, 1, 0.18 * PX));
    rodGeo.translate(0, -0.5, 0);
    for (let bi = 0; bi < bones; bi++) {
      const bMat = trackMat(
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.78 }),
      );
      const joint = new THREE.Mesh(jointGeo, bMat);
      const rod = new THREE.Mesh(rodGeo, bMat);
      joint.visible = false;
      rod.visible = false;
      pivot.add(joint, rod);
      boneVisuals.push({ joint, rod, mat: bMat });
    }

    (chain as ClothBoneChain & { _dyn?: { stiffness: number; damping: number; waveFreq: number; waveAmp: number } })._dyn = {
      stiffness,
      damping,
      waveFreq,
      waveAmp,
    };

    const panel: SoloClothPanel = { pivot, geo, baseX, baseY, chain, signZ, w, h, segsY, boneVisuals };
    clothPanels.push(panel);
    return panel;
  };

  // =========================================================================
  // 1. TORSO — MONARCH TRENCH COAT (SHOWCASE GEOMETRY + LIVE PAINTED SURFACES)
  // =========================================================================
  const soloTorsoGroup = new THREE.Group();
  soloTorsoGroup.name = 'SoloMonarchTorso';
  torsoPivot.add(soloTorsoGroup);

  const coatPanelsGroup = new THREE.Group();
  coatPanelsGroup.name = 'SoloCoatPanels';
  soloTorsoGroup.add(coatPanelsGroup);
  registerExplodable(coatPanelsGroup, 0, 0, 0.04);

  // Back coat panel with 1px dark seam outlines + shoulder yoke shading
  const coatBack = new THREE.Mesh(trackGeo(rbox(8.85 * PX, 11.4 * PX, 1.55 * PX)), coatBackSlateMat);
  coatBack.position.set(0, 5.9 * PX, -1.78 * PX);
  coatBack.castShadow = true;
  coatPanelsGroup.add(coatBack);

  // Open front lapels painted directly by Paint Studio Front Coat surface (16×24)
  const coatLapelGeo = trackGeo(rbox(3.05 * PX, 11.2 * PX, 1.75 * PX));
  const coatLapelL = new THREE.Mesh(coatLapelGeo, coatFrontMat);
  coatLapelL.position.set(2.88 * PX, 5.9 * PX, 1.58 * PX);
  coatLapelL.castShadow = true;
  const coatLapelR = new THREE.Mesh(coatLapelGeo, coatFrontMat);
  coatLapelR.position.set(-2.88 * PX, 5.9 * PX, 1.58 * PX);
  coatLapelR.castShadow = true;
  coatPanelsGroup.add(coatLapelL, coatLapelR);

  // Dark inner coat lining / chest shirt behind twin straps (prevents bare wood showing through front!)
  const innerChestLining = new THREE.Mesh(trackGeo(rbox(4.2 * PX, 9.2 * PX, 1.45 * PX)), coatSlateSolidMat);
  innerChestLining.position.set(0, 5.4 * PX, 1.38 * PX);
  innerChestLining.castShadow = true;
  coatPanelsGroup.add(innerChestLining);

  // Subtle royal-violet lapel inner piping
  const pipingGeo = trackGeo(new THREE.BoxGeometry(0.16 * PX, 10.6 * PX, 0.18 * PX));
  const pipingL = new THREE.Mesh(pipingGeo, runeGlowMat);
  pipingL.position.set(1.38 * PX, 5.85 * PX, 2.44 * PX);
  const pipingR = new THREE.Mesh(pipingGeo, runeGlowMat);
  pipingR.position.set(-1.38 * PX, 5.85 * PX, 2.44 * PX);
  coatPanelsGroup.add(pipingL, pipingR);

  // Side torso wrap panels
  const sideCoatGeo = trackGeo(rbox(0.88 * PX, 11.0 * PX, 4.72 * PX));
  const sideCoatL = new THREE.Mesh(sideCoatGeo, coatBackSlateMat);
  sideCoatL.position.set(4.24 * PX, 5.85 * PX, 0.02 * PX);
  const sideCoatR = new THREE.Mesh(sideCoatGeo, coatBackSlateMat);
  sideCoatR.position.set(-4.24 * PX, 5.85 * PX, 0.02 * PX);
  coatPanelsGroup.add(sideCoatL, sideCoatR);

  // Tier 1: Stand-Up Structured Trench Collar + Stepped Folded Rear Hood (matching Showcase Back & Side!)
  const collarPivot = new THREE.Group();
  collarPivot.name = 'SoloHighCollar';
  collarPivot.position.set(0, 11.35 * PX, 0);
  soloTorsoGroup.add(collarPivot);
  registerExplodable(collarPivot, 0, 0.16, -0.08);

  const collarBack = new THREE.Mesh(trackGeo(rbox(9.1 * PX, 2.7 * PX, 0.92 * PX)), coatCollarMat);
  collarBack.position.set(0, 1.25 * PX, -2.42 * PX);
  collarBack.rotation.x = 0.22;
  collarBack.castShadow = true;
  // Stepped folded hood-collar drape curving behind upper back
  const collarHoodFold = new THREE.Mesh(trackGeo(rbox(8.5 * PX, 1.95 * PX, 2.05 * PX)), coatCollarMat);
  collarHoodFold.position.set(0, 0.72 * PX, -3.28 * PX);
  collarHoodFold.rotation.x = 0.34;
  collarHoodFold.castShadow = true;

  const collarSideGeo = trackGeo(rbox(0.82 * PX, 2.75 * PX, 4.65 * PX));
  const collarSideL = new THREE.Mesh(collarSideGeo, coatCollarMat);
  collarSideL.position.set(4.42 * PX, 1.18 * PX, -0.28 * PX);
  collarSideL.rotation.z = -0.18;
  const collarSideR = new THREE.Mesh(collarSideGeo, coatCollarMat);
  collarSideR.position.set(-4.42 * PX, 1.18 * PX, -0.28 * PX);
  collarSideR.rotation.z = 0.18;
  collarPivot.add(collarBack, collarHoodFold, collarSideL, collarSideR);

  // Tier 3: Twin HORIZONTAL Chest Buckle Straps + Plain Silver Rectangular Waist Buckle (Exact Showcase Match!)
  const strapsGroup = new THREE.Group();
  strapsGroup.name = 'SoloChestStraps';
  soloTorsoGroup.add(strapsGroup);
  registerExplodable(strapsGroup, 0, 0, 0.2);

  const chestStrapGeo = trackGeo(rbox(3.85 * PX, 0.78 * PX, 0.36 * PX));
  const chestStrapTop = new THREE.Mesh(chestStrapGeo, leatherMat);
  chestStrapTop.position.set(0, 8.45 * PX, 2.28 * PX);
  const chestStrapLow = new THREE.Mesh(chestStrapGeo, leatherMat);
  chestStrapLow.position.set(0, 6.05 * PX, 2.28 * PX);

  // Crisp silver rectangular buckles on the twin horizontal chest straps
  const chestBuckleGeo = trackGeo(rbox(0.84 * PX, 0.92 * PX, 0.44 * PX));
  const chestBuckleTop = new THREE.Mesh(chestBuckleGeo, buckleMat);
  chestBuckleTop.position.set(-0.35 * PX, 8.45 * PX, 2.33 * PX);
  const chestBuckleLow = new THREE.Mesh(chestBuckleGeo, buckleMat);
  chestBuckleLow.position.set(-0.35 * PX, 6.05 * PX, 2.33 * PX);

  // Waist belt + hollow plain brushed-silver rectangular buckle
  const beltMain = new THREE.Mesh(trackGeo(rbox(8.92 * PX, 1.18 * PX, 4.86 * PX)), leatherMat);
  beltMain.position.set(0, 1.65 * PX, 0.04 * PX);
  const buckleOuter = new THREE.Group();
  buckleOuter.position.set(0, 1.65 * PX, 2.54 * PX);
  const bTop = new THREE.Mesh(trackGeo(rbox(1.75 * PX, 0.24 * PX, 0.28 * PX)), buckleMat);
  bTop.position.set(0, 0.48 * PX, 0);
  const bBot = new THREE.Mesh(trackGeo(rbox(1.75 * PX, 0.24 * PX, 0.28 * PX)), buckleMat);
  bBot.position.set(0, -0.48 * PX, 0);
  const bSideL = new THREE.Mesh(trackGeo(rbox(0.28 * PX, 1.18 * PX, 0.28 * PX)), buckleMat);
  bSideL.position.set(0.74 * PX, 0, 0);
  const bSideR = new THREE.Mesh(trackGeo(rbox(0.28 * PX, 1.18 * PX, 0.28 * PX)), buckleMat);
  bSideR.position.set(-0.74 * PX, 0, 0);
  const bProng = new THREE.Mesh(trackGeo(rbox(0.45 * PX, 0.18 * PX, 0.3 * PX)), buckleMat);
  bProng.position.set(-0.28 * PX, 0, 0.04 * PX);
  buckleOuter.add(bTop, bBot, bSideL, bSideR, bProng);
  strapsGroup.add(chestStrapTop, chestStrapLow, chestBuckleTop, chestBuckleLow, beltMain, buckleOuter);

  // Live Paint Studio 24×24 Glowing Back Runic Emblem centered on Upper Back Coat
  const sigilGroup = new THREE.Group();
  sigilGroup.name = 'SoloPaintStudioSigil';
  soloTorsoGroup.add(sigilGroup);
  registerExplodable(sigilGroup, 0, 0, -0.34);

  const backSigilPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.9 * PX, 7.9 * PX)), soloSigilMat);
  backSigilPlane.position.set(0, 6.7 * PX, -2.62 * PX);
  backSigilPlane.rotation.y = Math.PI;
  backSigilPlane.renderOrder = 6;
  sigilGroup.add(backSigilPlane);

  // Layer 3 Second-Skin Rune Relief Shell (Torso)
  const soloTorsoSecondSkin = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.38 * PX, 12.2 * PX, 4.55 * PX)),
    [clearOverlayMat, clearOverlayMat, clearOverlayMat, clearOverlayMat, runeTorsoFrontMat, runeTorsoBackMat],
  );
  soloTorsoSecondSkin.position.set(0, 6.0 * PX, 0.04 * PX);
  soloTorsoSecondSkin.renderOrder = 8;
  soloTorsoSecondSkin.castShadow = false;
  soloTorsoGroup.add(soloTorsoSecondSkin);
  skinOverlayMeshes.push(soloTorsoSecondSkin);
  registerExplodable(soloTorsoSecondSkin, 0, 0, 0.34);

  // Enchanted Glint Shell on Monarch Coat
  const coatGlint = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2 * PX, 11.7 * PX, 5.2 * PX)), soloGlintMat);
  coatGlint.position.set(0, 6.0 * PX, 0);
  coatGlint.renderOrder = 9;
  coatPanelsGroup.add(coatGlint);
  glintMeshes.push(coatGlint);

  tag(soloTorsoGroup, 'solo_armor', inspectables);

  // --- Phase 1+2+3: Flared A-Line 3D Coat Skirt (6 Bone-Physics Skirt Panels + Hip Cargo Pockets!) ---
  const soloClothRoot = new THREE.Group();
  soloClothRoot.name = 'SoloClothRoot';
  hipsPivot.add(soloClothRoot);

  // Front L/R angled A-line skirt flaps leaving clean V-opening in center front
  const frontTailL = buildClothPanel(
    'SoloCoatSkirtFrontL',
    soloClothRoot,
    2.96 * PX,
    1.95 * PX,
    2.48 * PX,
    4.18 * PX,
    9.8 * PX,
    coatTailMat,
    1,
    'front',
    3,
    4,
    8,
    52,
    6.8,
    4.2,
    0.03,
    [0.14, -0.05, 0.24],
    0,
    0.09,
  );
  const frontTailR = buildClothPanel(
    'SoloCoatSkirtFrontR',
    soloClothRoot,
    -2.96 * PX,
    1.95 * PX,
    2.48 * PX,
    4.18 * PX,
    9.8 * PX,
    coatTailMat,
    1,
    'front',
    3,
    4,
    8,
    52,
    6.8,
    4.5,
    0.03,
    [-0.14, -0.05, 0.24],
    0,
    -0.09,
  );

  // Side A-line flared skirt panels + Sculpted Hip Side-Flap Cargo Pockets!
  const sideTailL = buildClothPanel(
    'SoloCoatSkirtSideL',
    soloClothRoot,
    4.48 * PX,
    2.0 * PX,
    0.0 * PX,
    5.05 * PX,
    10.0 * PX,
    coatTailMat,
    1,
    'hipL',
    2,
    4,
    8,
    52,
    6.8,
    4.0,
    0.025,
    [0.26, -0.05, 0],
    Math.PI / 2,
    0,
  );
  const sideTailR = buildClothPanel(
    'SoloCoatSkirtSideR',
    soloClothRoot,
    -4.48 * PX,
    2.0 * PX,
    0.0 * PX,
    5.05 * PX,
    10.0 * PX,
    coatTailMat,
    1,
    'hipR',
    2,
    4,
    8,
    52,
    6.8,
    4.3,
    0.025,
    [-0.26, -0.05, 0],
    -Math.PI / 2,
    0,
  );

  // Sculpted 3D Hip Cargo Pockets on left & right skirt sides (matching Side & 3/4 views!)
  const pocketGeo = trackGeo(rbox(0.82 * PX, 2.85 * PX, 2.7 * PX));
  const pocketFlapGeo = trackGeo(rbox(0.92 * PX, 0.82 * PX, 2.84 * PX));
  const pocketL = new THREE.Mesh(pocketGeo, coatPocketMat);
  pocketL.position.set(4.78 * PX, 0.1 * PX, 0.05 * PX);
  pocketL.rotation.z = 0.12;
  const pocketFlapL = new THREE.Mesh(pocketFlapGeo, coatPocketMat);
  pocketFlapL.position.set(4.72 * PX, 1.18 * PX, 0.05 * PX);
  pocketFlapL.rotation.z = 0.12;
  const pocketR = new THREE.Mesh(pocketGeo, coatPocketMat);
  pocketR.position.set(-4.78 * PX, 0.1 * PX, 0.05 * PX);
  pocketR.rotation.z = -0.12;
  const pocketFlapR = new THREE.Mesh(pocketFlapGeo, coatPocketMat);
  pocketFlapR.position.set(-4.72 * PX, 1.18 * PX, 0.05 * PX);
  pocketFlapR.rotation.z = -0.12;
  soloClothRoot.add(pocketL, pocketFlapL, pocketR, pocketFlapR);

  // Back L/R flared coat tails with crisp center back vent slit
  const backTailL = buildClothPanel(
    'SoloCoatSkirtBackL',
    soloClothRoot,
    2.45 * PX,
    1.95 * PX,
    -2.46 * PX,
    4.58 * PX,
    10.2 * PX,
    coatTailMat,
    -1,
    'back',
    3,
    4,
    10,
    50,
    6.4,
    4.6,
    0.035,
    [0.12, -0.05, -0.26],
    0,
    0.05,
  );
  const backTailR = buildClothPanel(
    'SoloCoatSkirtBackR',
    soloClothRoot,
    -2.45 * PX,
    1.95 * PX,
    -2.46 * PX,
    4.58 * PX,
    10.2 * PX,
    coatTailMat,
    -1,
    'back',
    3,
    4,
    10,
    50,
    6.4,
    4.9,
    0.035,
    [-0.12, -0.05, -0.26],
    0,
    -0.05,
  );

  // Twin rising/streaming shadow-aura shoulder ribbons behind collar (hidden on showcase stand)
  const auraRibbonL = buildClothPanel(
    'SoloAuraRibbonL',
    torsoPivot,
    4.1 * PX,
    11.6 * PX,
    -2.95 * PX,
    2.8 * PX,
    11.0 * PX,
    auraRibbonMat,
    -1,
    'ribbonL',
    3,
    3,
    8,
    34,
    4.6,
    5.6,
    0.08,
    [0.26, 0.16, -0.28],
  );
  const auraRibbonR = buildClothPanel(
    'SoloAuraRibbonR',
    torsoPivot,
    -4.1 * PX,
    11.6 * PX,
    -2.95 * PX,
    2.8 * PX,
    11.0 * PX,
    auraRibbonMat,
    -1,
    'ribbonR',
    3,
    3,
    8,
    34,
    4.6,
    6.0,
    0.08,
    [-0.26, 0.16, -0.28],
  );
  tag(soloClothRoot, 'solo_armor', inspectables);
  tag(auraRibbonL.pivot, 'solo_aura', inspectables);
  tag(auraRibbonR.pivot, 'solo_aura', inspectables);

  // =========================================================================
  // 2. ARMS — SLEEK 2-TIER CONTOURED SHOULDERS + TAILORED SLEEVES & PURPLE CUFFS
  // =========================================================================
  const buildArmGear = (
    shoulder: THREE.Group,
    forearm: THREE.Group,
    sideX: number,
  ): { pauldron: THREE.Group; bracer: THREE.Group; runeSkin: THREE.Mesh } => {
    const pauldron = new THREE.Group();
    pauldron.name = sideX > 0 ? 'SoloPauldronL' : 'SoloPauldronR';
    pauldron.position.set(sideX * 0.08 * PX, 0.2 * PX, 0);
    shoulder.add(pauldron);
    registerExplodable(pauldron, sideX * 0.28, 0.12, 0);

    // Sleek tailored 2-tier dark-slate shoulder cap painted by Paint Studio Sleeve surface
    const pTop = new THREE.Mesh(trackGeo(rbox(4.78 * PX, 1.28 * PX, 4.72 * PX)), coatSleeveMat);
    pTop.position.set(sideX * 0.14 * PX, 1.22 * PX, 0);
    pTop.rotation.z = -sideX * 0.06;
    pTop.castShadow = true;
    const pLip = new THREE.Mesh(trackGeo(rbox(4.92 * PX, 0.85 * PX, 4.68 * PX)), coatCollarMat);
    pLip.position.set(sideX * 0.22 * PX, 0.34 * PX, 0);
    pLip.rotation.z = -sideX * 0.1;
    // Upper sleeve wrap
    const upperSleeve = new THREE.Mesh(trackGeo(rbox(4.46 * PX, 5.2 * PX, 4.46 * PX)), coatSleeveMat);
    upperSleeve.position.set(0, -2.5 * PX, 0);
    upperSleeve.castShadow = true;
    pauldron.add(pTop, pLip, upperSleeve);

    const pGlint = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1 * PX, 6.0 * PX, 4.9 * PX)), soloGlintMat);
    pGlint.position.set(sideX * 0.14 * PX, -1.6 * PX, 0);
    pGlint.renderOrder = 9;
    pauldron.add(pGlint);
    glintMeshes.push(pGlint);

    // Tailored forearm coat sleeve + crisp purple wrist cuff band slightly above cuff bottom lip!
    const bracer = new THREE.Group();
    bracer.name = sideX > 0 ? 'SoloBracerL' : 'SoloBracerR';
    forearm.add(bracer);
    registerExplodable(bracer, sideX * 0.22, 0, 0.08);

    const forearmSleeve = new THREE.Mesh(trackGeo(rbox(4.52 * PX, 4.55 * PX, 4.52 * PX)), coatSleeveMat);
    forearmSleeve.position.set(0, -1.95 * PX, 0);
    forearmSleeve.castShadow = true;
    const cuffRim = new THREE.Mesh(trackGeo(rbox(4.62 * PX, 0.46 * PX, 4.62 * PX)), runeGlowMat);
    cuffRim.position.set(0, -3.15 * PX, 0);
    bracer.add(forearmSleeve, cuffRim);

    // Layer 3 Rune 2nd-skin overlay on upper arm
    const runeSkin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.32 * PX, 11.4 * PX, 4.32 * PX)),
      [runeLimbOverlayMat, runeLimbOverlayMat, clearOverlayMat, clearOverlayMat, runeLimbOverlayMat, runeLimbOverlayMat],
    );
    runeSkin.position.set(0, -3.5 * PX, 0);
    runeSkin.renderOrder = 8;
    shoulder.add(runeSkin);
    skinOverlayMeshes.push(runeSkin);

    tag(pauldron, 'solo_armor', inspectables);
    tag(bracer, 'solo_armor', inspectables);
    return { pauldron, bracer, runeSkin };
  };

  const armGearL = buildArmGear(leftShoulderPivot, leftForearmPivot, 1);
  const armGearR = buildArmGear(rightShoulderPivot, rightForearmPivot, -1);

  // =========================================================================
  // 3. LEGS — KNEE GUARDS, STRAPPED SHIN PLATES & ARMORED MONARCH BOOTS
  // =========================================================================
  const buildLegGear = (
    knee: THREE.Group,
    sideX: number,
  ): { greave: THREE.Group; runeSkin: THREE.Mesh } => {
    const greave = new THREE.Group();
    greave.name = sideX > 0 ? 'SoloGreaveL' : 'SoloGreaveR';
    knee.add(greave);
    registerExplodable(greave, sideX * 0.22, -0.05, 0.12);

    const kneePad = new THREE.Mesh(trackGeo(rbox(2.75 * PX, 2.35 * PX, 0.68 * PX)), plateLightMat);
    kneePad.position.set(0, -0.25 * PX, 2.18 * PX);
    const kneeRune = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85 * PX, 0.85 * PX, 0.2 * PX)), runeGlowMat);
    kneeRune.position.set(0, -0.25 * PX, 2.48 * PX);
    kneeRune.rotation.z = Math.PI / 4;
    const bootUpper = new THREE.Mesh(trackGeo(rbox(4.52 * PX, 3.6 * PX, 4.52 * PX)), coatSlateSolidMat);
    bootUpper.position.set(0, -4.1 * PX, 0.05 * PX);
    const bootBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.65 * PX, 0.25 * PX, 4.65 * PX)), runeGlowMat);
    bootBand.position.set(0, -2.5 * PX, 0.05 * PX);
    const bootStrap = new THREE.Mesh(trackGeo(rbox(4.66 * PX, 0.55 * PX, 4.68 * PX)), leatherMat);
    bootStrap.position.set(0, -3.55 * PX, 0.05 * PX);
    const bootToe = new THREE.Mesh(trackGeo(rbox(4.45 * PX, 1.35 * PX, 1.2 * PX)), plateMat);
    bootToe.position.set(0, -5.0 * PX, 2.2 * PX);
    greave.add(kneePad, kneeRune, bootUpper, bootBand, bootStrap, bootToe);

    const gGlint = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.82 * PX, 5.2 * PX, 5.0 * PX)), soloGlintMat);
    gGlint.position.set(0, -3.2 * PX, 0.1 * PX);
    gGlint.renderOrder = 9;
    greave.add(gGlint);
    glintMeshes.push(gGlint);

    const runeSkin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.32 * PX, 5.8 * PX, 4.32 * PX)),
      [runeLimbOverlayMat, runeLimbOverlayMat, clearOverlayMat, clearOverlayMat, runeLimbOverlayMat, runeLimbOverlayMat],
    );
    runeSkin.position.set(0, -2.9 * PX, 0);
    runeSkin.renderOrder = 8;
    knee.add(runeSkin);
    skinOverlayMeshes.push(runeSkin);

    tag(greave, 'solo_armor', inspectables);
    return { greave, runeSkin };
  };

  const legGearL = buildLegGear(leftKneePivot, 1);
  const legGearR = buildLegGear(rightKneePivot, -1);

  // =========================================================================
  // 4. SOLO LEVELING HAIRSTYLE (Raven-Black Spiky Crown + Live Paint Studio Fringe)
  // =========================================================================
  const soloHairGroup = new THREE.Group();
  soloHairGroup.name = 'SoloLevelingHair';
  headPivot.add(soloHairGroup);

  const soloHairCrown = new THREE.Group();
  soloHairCrown.name = 'SoloHairCrown';
  soloHairGroup.add(soloHairCrown);
  registerExplodable(soloHairCrown, 0, 0.36, -0.06);

  const capTop = new THREE.Mesh(trackGeo(rbox(8.75 * PX, 1.55 * PX, 8.75 * PX)), soloHairMat);
  capTop.position.set(0, 7.65 * PX, 0);
  capTop.castShadow = true;
  const capBack = new THREE.Mesh(trackGeo(rbox(8.7 * PX, 7.4 * PX, 1.35 * PX)), soloHairMat);
  capBack.position.set(0, 4.65 * PX, -3.95 * PX);
  capBack.castShadow = true;
  const sideGeo = trackGeo(rbox(1.15 * PX, 6.4 * PX, 8.45 * PX));
  const capSideL = new THREE.Mesh(sideGeo, soloHairMat);
  capSideL.position.set(3.98 * PX, 5.1 * PX, -0.1 * PX);
  const capSideR = new THREE.Mesh(sideGeo, soloHairMat);
  capSideR.position.set(-3.98 * PX, 5.1 * PX, -0.1 * PX);
  soloHairCrown.add(capTop, capBack, capSideL, capSideR);

  const spikeDefs: Array<[number, number, number, number, number, number, number, number]> = [
    [-2.4, 8.38, 2.1, 2.2, 1.35, 2.5, 0.24, 0.18],
    [0.2, 8.55, 1.7, 2.5, 1.45, 2.7, 0.16, -0.1],
    [2.6, 8.35, 1.4, 2.1, 1.3, 2.4, 0.22, -0.22],
    [-1.8, 8.45, -1.6, 2.3, 1.4, 2.8, -0.22, 0.14],
    [1.9, 8.48, -1.8, 2.3, 1.45, 2.9, -0.25, -0.16],
    [0, 8.42, -3.0, 2.8, 1.45, 2.3, -0.34, 0.03],
    [-2.4, 2.3, -4.15, 2.5, 2.1, 0.9, -0.14, 0.08],
    [2.4, 2.25, -4.15, 2.5, 2.1, 0.9, -0.14, -0.08],
    [0, 1.95, -4.22, 3.0, 2.2, 0.92, -0.18, 0],
  ];
  for (const [x, y, z, w, h, d, rx, rz] of spikeDefs) {
    const spike = new THREE.Mesh(trackGeo(rbox(w * PX, h * PX, d * PX)), soloHairMat);
    spike.position.set(x * PX, y * PX, z * PX);
    spike.rotation.set(rx, 0, rz);
    spike.castShadow = true;
    soloHairCrown.add(spike);
  }

  const sbGeo = trackGeo(rbox(1.15 * PX, 3.6 * PX, 1.8 * PX));
  const sbL = new THREE.Mesh(sbGeo, soloHairMat);
  sbL.position.set(3.85 * PX, 2.8 * PX, 3.05 * PX);
  const sbR = new THREE.Mesh(sbGeo, soloHairMat);
  sbR.position.set(-3.85 * PX, 2.8 * PX, 3.05 * PX);
  soloHairCrown.add(sbL, sbR);

  const soloFringePivot = new THREE.Group();
  soloFringePivot.name = 'SoloHairFringePivot';
  soloFringePivot.position.set(0, 8.25 * PX, 4.38 * PX);
  soloHairGroup.add(soloFringePivot);
  registerExplodable(soloFringePivot, 0, 0.14, 0.38);

  const fringePlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.9 * PX, 5.2 * PX)), soloHairTipMat);
  fringePlane.position.set(0, -2.25 * PX, 0);
  fringePlane.renderOrder = 8;
  soloFringePivot.add(fringePlane);

  const fringeLayer2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.5 * PX, 4.9 * PX)), soloHairTipMat);
  fringeLayer2.position.set(0, -2.1 * PX, -0.22 * PX);
  fringeLayer2.renderOrder = 7;
  soloFringePivot.add(fringeLayer2);

  tag(soloHairGroup, 'solo_hair', inspectables);

  // =========================================================================
  // 5. DUAL DAGGERS — KNIGHT KILLER (RIGHT) & BARUKA'S DAGGER (LEFT)
  // =========================================================================
  const buildDagger = (
    parent: THREE.Group,
    name: string,
    tex: THREE.CanvasTexture,
    glowColor: number,
    sideX: number,
  ): { root: THREE.Group; slashArc: THREE.Mesh; slashMat: THREE.MeshBasicMaterial } => {
    const root = new THREE.Group();
    root.name = name;
    root.position.set(0, -5.0 * PX, 2.15 * PX);
    root.rotation.set(1.18, sideX > 0 ? Math.PI / 2 - 0.18 : -Math.PI / 2 + 0.18, sideX * 0.16);
    parent.add(root);

    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.25,
        side: THREE.DoubleSide,
        roughness: 0.24,
        metalness: 0.55,
        emissive: glowColor,
        emissiveMap: tex,
        emissiveIntensity: 0.8,
      }),
    );

    const geo = trackGeo(new THREE.PlaneGeometry(10.5 * PX, 15.6 * PX));
    geo.translate(2.5 * PX, 5.2 * PX, 0);
    for (let li = -1; li <= 1; li++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.z = li * 0.24 * PX;
      m.renderOrder = 7;
      root.add(m);
    }

    const slashMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const slashGeo = trackGeo(new THREE.RingGeometry(0.42, 0.72, 20, 1, -0.4, Math.PI * 1.15));
    const slashArc = new THREE.Mesh(slashGeo, slashMat);
    slashArc.position.set(2.0 * PX, 6.0 * PX, 0);
    slashArc.rotation.y = Math.PI / 2;
    slashArc.renderOrder = 10;
    root.add(slashArc);

    tag(root, 'solo_daggers', inspectables);
    return { root, slashArc, slashMat };
  };

  const daggerRight = buildDagger(
    rightForearmPivot,
    'KnightKillerDagger',
    soloTex.daggerKnightKiller,
    0xa855f7,
    -1,
  );
  const daggerLeft = buildDagger(
    leftForearmPivot,
    'BarukaDagger',
    soloTex.daggerBaruka,
    0x38bdf8,
    1,
  );

  // =========================================================================
  // 6. ANIMATED PIXEL AURA + REUSABLE PIXEL DISSOLVE HEM POOL
  // =========================================================================
  const auraPixelGroup = new THREE.Group();
  auraPixelGroup.name = 'SoloPixelAuraFX';
  group.add(auraPixelGroup);

  const auraColors = [0x140726, 0x7e22ce, 0xa855f7, 0xc084fc, 0x0b0518, 0x9333ea, 0x38bdf8, 0xf3e8ff];
  const auraGeo = trackGeo(new THREE.BoxGeometry(0.82 * PX, 0.82 * PX, 0.82 * PX));
  const auraPool: SoloAuraParticle[] = [];
  for (let i = 0; i < 48; i++) {
    const color = auraColors[i % auraColors.length];
    const isShadow = color === 0x140726 || color === 0x0b0518;
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: isShadow ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
    );
    const mesh = new THREE.Mesh(auraGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = isShadow ? 5 : 11;
    mesh.raycast = () => {};
    auraPixelGroup.add(mesh);
    auraPool.push({
      mesh,
      mat,
      active: false,
      life: 0,
      maxLife: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      baseScale: isShadow ? 1.05 + (i % 4) * 0.25 : 0.65 + (i % 5) * 0.18,
      swirlPhase: (i * 1.37) % (Math.PI * 2),
      swirlAmp: 0.09 + (i % 4) * 0.04,
    });
  }

  const coatHemPixelDrops = createPixelDissolveDropPool({
    name: 'SoloCoatHemPixelDropFX',
    parent: group,
    colors: SOLO_COAT_HEM_EFFECT_COLORS,
    count: 42,
    cubeSize: 0.42 * PX,
    renderOrder: 11,
    trackGeo,
    trackMat,
  });
  const _hemTipWorld = new THREE.Vector3();
  const _hemTipLocal = new THREE.Vector3();
  let hemPixelSpawnAccum = 0;

  let auraSpawnAccum = 0;
  let auraNextIdx = 0;
  let isActive = false;

  const rebuildCoatSkirtTexture = (dissolveHem: boolean, tipBlurFade: number): void => {
    const prev = coatSkirtTex;
    coatSkirtTex = createPaintedCoatSkirtTexture(coatSkirtGrid, maxAnisotropy, dissolveHem, tipBlurFade);
    coatTailMat.map = coatSkirtTex;
    coatTailMat.needsUpdate = true;
    prev.dispose();
  };

  const applyState: SoloLevelingHandle['applyState'] = (opts) => {
    isActive = opts.active;
    const onStand = opts.showcaseStand;
    const showArmor = opts.active && opts.showArmor;
    const showHair = opts.active && opts.showHair && !onStand;
    const showSkin = showArmor && opts.showSkin && !onStand;
    const fabOpacity = Math.max(0, Math.min(1, opts.fabricOpacity));
    const showCloth = showArmor && opts.showFabric && fabOpacity > 0.005;

    soloTorsoGroup.visible = showArmor;
    soloClothRoot.visible = showCloth;
    auraRibbonL.pivot.visible = showCloth && !onStand;
    auraRibbonR.pivot.visible = showCloth && !onStand;
    armGearL.pauldron.visible = showArmor;
    armGearL.bracer.visible = showArmor;
    armGearR.pauldron.visible = showArmor;
    armGearR.bracer.visible = showArmor;
    legGearL.greave.visible = showArmor && !onStand;
    legGearR.greave.visible = showArmor && !onStand;
    soloHairGroup.visible = showHair;

    const showDaggers = showArmor && !onStand && (opts.heldItem === 'none' || opts.heldItem === 'sword');
    daggerRight.root.visible = showDaggers;
    daggerLeft.root.visible = showDaggers;

    const showGlint = showArmor && opts.enchanted && !onStand;
    for (const gm of glintMeshes) gm.visible = showGlint;
    for (const sm of skinOverlayMeshes) sm.visible = showSkin;

    coatTailMat.opacity = opts.coatDissolveHem ? fabOpacity : 1.0;
    coatTailMat.depthWrite = !opts.coatDissolveHem;
    coatTailMat.transparent = opts.coatDissolveHem || fabOpacity < 0.995;
    coatTailMat.alphaTest = opts.coatDissolveHem ? 0.01 : 0.4;
    auraRibbonMat.opacity = fabOpacity * 0.88;
    auraPixelGroup.visible = showArmor && !onStand;
    coatHemPixelDrops.setVisible(showCloth && opts.coatDissolveHem);

    if (!showArmor || onStand) {
      for (const p of auraPool) {
        p.active = false;
        p.mesh.visible = false;
      }
    }

    for (const panel of clothPanels) {
      const panelVisible =
        panel.pivot === auraRibbonL.pivot || panel.pivot === auraRibbonR.pivot
          ? showCloth && !onStand
          : showCloth;
      for (const bv of panel.boneVisuals) {
        bv.joint.visible = opts.showBones && panelVisible;
        bv.rod.visible = opts.showBones && panelVisible;
      }
    }

    const fadeChanged = Math.abs(opts.tipBlurFade - currentFade) >= 0.02;
    const dissolveChanged = opts.coatDissolveHem !== currentDissolveHem;
    if (fadeChanged || dissolveChanged) {
      currentFade = opts.tipBlurFade;
      currentDissolveHem = opts.coatDissolveHem;
      if (fadeChanged) {
        const prev = soloTex;
        soloTex = createSoloTextureBundle(maxAnisotropy, currentFade, true);
        auraRibbonMat.map = soloTex.auraWisp;
        auraRibbonMat.needsUpdate = true;
        prev.dispose();
      }
      rebuildCoatSkirtTexture(currentDissolveHem, currentFade);
    }
  };

  const impulse = (strength: number): void => {
    for (const panel of clothPanels) {
      applyChainImpulse(panel.chain, strength * 0.9, (Math.random() - 0.5) * strength * 0.45);
    }
  };

  const update = (input: SoloLevelingUpdateInput): void => {
    if (!isActive) return;
    const {
      dt,
      elapsedTime,
      animation,
      breeze,
      reactivity,
      hipVelY,
      headVelX,
      headVelY,
      leftLegRotX,
      rightLegRotX,
      showArmor,
      showHair,
      showFabric,
      enchanted,
      showcaseStand,
    } = input;

    // 1. Live Paint Studio 24×24 Back Runic Emblem & 16×10 Hair Sync
    const aFrames = usingCustomArmorFrames && customArmorFrames.length > 0 ? customArmorFrames : defaultArmorFrames;
    const aIdx =
      armorLockedFrame !== null
        ? Math.max(0, Math.min(aFrames.length - 1, armorLockedFrame))
        : armorAnimPlaying
          ? Math.floor(elapsedTime * armorAnimFps) % aFrames.length
          : 0;
    const activeArmorTex = aFrames[aIdx];
    if (soloSigilMat.map !== activeArmorTex) {
      soloSigilMat.map = activeArmorTex;
      soloSigilMat.emissiveMap = activeArmorTex;
      soloSigilMat.needsUpdate = true;
    }

    const hFrames = usingCustomHairFrames && customHairFrames.length > 0 ? customHairFrames : defaultHairFrames;
    const hIdx =
      hairLockedFrame !== null
        ? Math.max(0, Math.min(hFrames.length - 1, hairLockedFrame))
        : hairAnimPlaying
          ? Math.floor(elapsedTime * hairAnimFps) % hFrames.length
          : 0;
    const activeHairTex = hFrames[hIdx];
    if (soloHairTipMat.map !== activeHairTex) {
      soloHairTipMat.map = activeHairTex;
      soloHairTipMat.needsUpdate = true;
    }

    // 2. Subtle showcase-balanced rune glow
    const isFight = !showcaseStand && animation === 'fight';
    const isRun = !showcaseStand && animation === 'run';
    const isJump = !showcaseStand && animation === 'jump';
    const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * (isFight ? 7.5 : 3.2));
    const glowBase = (enchanted ? 0.62 : 0.28) + (isFight ? 0.52 : isRun ? 0.2 : 0);
    runeGlowMat.emissiveIntensity = glowBase + pulse * 0.24;
    soloSigilMat.emissiveIntensity = (enchanted ? 0.92 : 0.45) + pulse * 0.3;
    frostGlowMat.emissiveIntensity = glowBase + pulse * 0.38;
    soloGlintMat.opacity = enchanted && !showcaseStand ? 0.14 + pulse * 0.12 : 0;
    glintTex.offset.x = (elapsedTime * 0.22) % 1;
    glintTex.offset.y = (elapsedTime * 0.14) % 1;

    // 3. Hair fringe spring sway & high collar flare
    if (showHair && !showcaseStand) {
      soloFringePivot.rotation.x =
        0.04 +
        Math.sin(elapsedTime * (isRun ? 9.5 : 2.8)) * (isRun ? 0.08 : 0.025) * breeze +
        Math.max(-0.18, Math.min(0.18, headVelY * 0.06 - hipVelY * 0.04));
      soloFringePivot.rotation.z = Math.max(-0.12, Math.min(0.12, headVelX * 0.04));
    }
    collarPivot.rotation.x = showcaseStand
      ? 0
      : Math.sin(elapsedTime * 2.2) * 0.02 + (isRun ? 0.07 : 0) - Math.max(-0.1, Math.min(0.1, hipVelY * 0.04));

    // 4. Dual dagger slash arc FX during Fight
    const slashAlpha = isFight ? 0.42 + 0.45 * Math.abs(Math.sin(elapsedTime * 11.5)) : 0;
    daggerRight.slashMat.opacity = slashAlpha;
    daggerLeft.slashMat.opacity = slashAlpha;
    if (isFight) {
      daggerRight.slashArc.rotation.z = elapsedTime * 14.0;
      daggerLeft.slashArc.rotation.z = -elapsedTime * 13.0 + 1.2;
    }

    // 5. Multi-bone cloth physics for flared A-line coat skirt & shadow ribbons
    if (showArmor && showFabric) {
      const standFreeze = showcaseStand ? 0.12 : 1.0;
      const effBreeze = breeze * standFreeze;
      const windPush = effBreeze * (isRun ? 1.05 : animation === 'walk' && !showcaseStand ? 0.48 : 0.18);
      const legScale = showcaseStand ? 0 : 1;
      const leftLegInput = {
        hipRotX: leftLegRotX * legScale,
        kneeRotX: input.leftKneeRotX * legScale,
        hipRotZ: input.leftLegRotZ * legScale,
        thighHalfDepth: 2.02 * PX,
      };
      const rightLegInput = {
        hipRotX: rightLegRotX * legScale,
        kneeRotX: input.rightKneeRotX * legScale,
        hipRotZ: input.rightLegRotZ * legScale,
        thighHalfDepth: 2.02 * PX,
      };
      const frontCols = computeFrontTabardColliders(leftLegInput, rightLegInput, 3, (9.8 * PX) / 3, 2.62 * PX);
      const backCols = computeBackTabardColliders(leftLegInput, rightLegInput, 3, (10.4 * PX) / 3, 2.54 * PX);
      const sideLCols = computeHipFlapColliders(
        leftLegInput.hipRotX,
        leftLegInput.hipRotZ,
        Math.abs(input.leftArmRotX) * legScale,
        2,
      );
      const sideRCols = computeHipFlapColliders(
        rightLegInput.hipRotX,
        -rightLegInput.hipRotZ,
        Math.abs(input.rightArmRotX) * legScale,
        2,
      );

      // Notice gentle restX ~ 0.10–0.12 rad creates Tim's crisp tailored A-line trenchcoat flare!
      const panelsToSolve: Array<{
        panel: SoloClothPanel;
        restX: number;
        restZ: number;
        cols: number[];
        ampBoost: number;
        phase: number;
      }> = [
        { panel: frontTailL, restX: (showcaseStand ? 0.1 : 0.13) + (isRun ? -0.1 : 0), restZ: 0.08, cols: frontCols.minX, ampBoost: standFreeze, phase: 0 },
        { panel: frontTailR, restX: (showcaseStand ? 0.1 : 0.13) + (isRun ? -0.1 : 0), restZ: -0.08, cols: frontCols.minX, ampBoost: standFreeze, phase: 0.7 },
        { panel: sideTailL, restX: (showcaseStand ? 0.12 : 0.14) + windPush * 0.18, restZ: 0.03, cols: sideLCols.minX, ampBoost: standFreeze * 0.9, phase: 0.9 },
        { panel: sideTailR, restX: (showcaseStand ? 0.12 : 0.14) + windPush * 0.18, restZ: -0.03, cols: sideRCols.minX, ampBoost: standFreeze * 0.9, phase: 1.6 },
        { panel: backTailL, restX: (showcaseStand ? 0.1 : 0.14) + windPush * 0.42 + (isJump ? 0.18 : 0), restZ: 0.06, cols: backCols.minX, ampBoost: standFreeze * 1.15, phase: 1.4 },
        { panel: backTailR, restX: (showcaseStand ? 0.1 : 0.14) + windPush * 0.42 + (isJump ? 0.18 : 0), restZ: -0.06, cols: backCols.minX, ampBoost: standFreeze * 1.15, phase: 2.1 },
      ];
      if (!showcaseStand) {
        panelsToSolve.push(
          { panel: auraRibbonL, restX: 0.52 + windPush * 0.42, restZ: 0.24, cols: [0.2, 0.1, 0.0], ampBoost: 1.65, phase: 0.4 },
          { panel: auraRibbonR, restX: 0.52 + windPush * 0.42, restZ: -0.24, cols: [0.2, 0.1, 0.0], ampBoost: 1.65, phase: 1.9 },
        );
      }

      for (const item of panelsToSolve) {
        const { panel, restX, restZ, cols, ampBoost, phase } = item;
        const dyn = (
          panel.chain as ClothBoneChain & {
            _dyn?: { stiffness: number; damping: number; waveFreq: number; waveAmp: number };
          }
        )._dyn ?? { stiffness: 46, damping: 6.2, waveFreq: 4.5, waveAmp: 0.04 };

        solveClothChain(
          panel.chain,
          {
            restX,
            restZ,
            stiffness: dyn.stiffness,
            damping: dyn.damping,
            waveSpeed: dyn.waveFreq,
            waveAmp: dyn.waveAmp * (0.45 + effBreeze * 0.6) * ampBoost,
            breeze: Math.max(0.05, effBreeze),
            reactivity: showcaseStand ? 0.4 : reactivity,
            phase,
            collidersMinX: cols,
          },
          dt,
          elapsedTime,
        );

        const posAttr = panel.geo.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < posAttr.count; i++) {
          const i3 = i * 3;
          const bx = panel.baseX[i];
          const by = panel.baseY[i];
          const v = Math.max(0, Math.min(1, -by / panel.h));
          const pt = sampleChainPoint(panel.chain, v);
          const flutter =
            standFreeze *
            Math.sin(elapsedTime * (isRun ? 9.5 : 4.2) - v * 5.2 + panel.pivot.position.x * 3) *
            (isRun ? 0.03 : 0.01) *
            v *
            v;
          arr[i3] = bx + pt.x;
          arr[i3 + 1] = pt.y;
          arr[i3 + 2] = panel.signZ * (pt.z + flutter);
        }
        posAttr.needsUpdate = true;

        if (input.showBones) {
          for (let bi = 0; bi < panel.chain.count; bi++) {
            const p0 = sampleChainPoint(panel.chain, bi / panel.chain.count);
            const p1 = sampleChainPoint(panel.chain, (bi + 1) / panel.chain.count);
            const bv = panel.boneVisuals[bi];
            const z0 = panel.signZ * p0.z;
            const z1 = panel.signZ * p1.z;
            bv.joint.position.set(p0.x, p0.y, z0);
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const dz = z1 - z0;
            const len = Math.max(0.01, Math.hypot(dx, dy, dz));
            bv.rod.position.set(p0.x, p0.y, z0);
            bv.rod.scale.set(1, len, 1);
            bv.rod.rotation.x = Math.atan2(-dz, Math.max(0.001, -dy));
            bv.rod.rotation.z = Math.atan2(dx, Math.max(0.001, -dy));
          }
        }
      }
    }

    // 6. Animated Pixel Aura FX Pool (active when worn on Tim, suppressed cleanly on mannequin stand)
    if (showArmor && !showcaseStand) {
      const rate = isFight ? 38 : isRun ? 28 : isJump ? 24 : 15;
      auraSpawnAccum += dt * rate;
      while (auraSpawnAccum >= 1) {
        auraSpawnAccum -= 1;
        const p = auraPool[auraNextIdx];
        auraNextIdx = (auraNextIdx + 1) % auraPool.length;
        p.active = true;
        p.life = 0;
        p.maxLife = 0.72 + Math.random() * 0.85;
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.24 + Math.random() * 0.36;
        const tierY = Math.random();
        const yBase = tierY < 0.35 ? 0.08 + Math.random() * 0.3 : tierY < 0.78 ? 0.55 + Math.random() * 0.78 : 1.38 + Math.random() * 0.42;
        p.mesh.position.set(Math.cos(angle) * radius, yBase, Math.sin(angle) * radius);
        p.vx = (Math.random() - 0.5) * 0.18;
        p.vy = (isFight ? 0.95 : isRun ? 0.78 : 0.52) + Math.random() * 0.42;
        p.vz = (Math.random() - 0.5) * 0.18 - (isRun ? 0.35 : 0);
        p.rx = (Math.random() - 0.5) * 3.8;
        p.ry = (Math.random() - 0.5) * 3.8;
        p.swirlPhase = angle;
        p.mesh.scale.setScalar(p.baseScale);
        p.mat.opacity = 0.9;
        p.mesh.visible = true;
      }

      for (let i = 0; i < auraPool.length; i++) {
        const p = auraPool[i];
        if (!p.active) continue;
        p.life += dt;
        const t = p.life / p.maxLife;
        if (t >= 1) {
          p.active = false;
          p.mesh.visible = false;
          p.mat.opacity = 0;
          continue;
        }
        p.mesh.position.x += (p.vx + Math.sin(elapsedTime * 5 + p.swirlPhase) * p.swirlAmp) * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += (p.vz + Math.cos(elapsedTime * 4.5 + p.swirlPhase) * p.swirlAmp) * dt;
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
        p.mat.opacity = (1 - t) * (1 - t) * 0.9;
        p.mesh.scale.setScalar(Math.max(0.08, p.baseScale * (1 - t * 0.68)));
      }
    }

    // 7. Saved Reusable Effect: Pixel Dissolve Hem drops shedding from the bottom coat skirt
    if (showArmor && showFabric && input.coatDissolveHem) {
      const hemRate = isFight ? 24 : isRun ? 28 : isJump ? 18 : showcaseStand ? 5 : animation === 'walk' ? 12 : 6;
      hemPixelSpawnAccum += dt * hemRate;
      const tailPanels = [frontTailL, frontTailR, sideTailL, sideTailR, backTailL, backTailR];
      while (hemPixelSpawnAccum >= 1) {
        hemPixelSpawnAccum -= 1;
        const tp = tailPanels[Math.floor(Math.random() * tailPanels.length)];
        const sampleV = 0.72 + Math.random() * 0.26;
        const pt = sampleChainPoint(tp.chain, sampleV);
        _hemTipWorld.set(
          pt.x + (Math.random() - 0.5) * tp.w * 0.9,
          pt.y + (Math.random() - 0.5) * 0.03,
          tp.signZ * pt.z,
        );
        tp.pivot.localToWorld(_hemTipWorld);
        _hemTipLocal.copy(_hemTipWorld);
        group.worldToLocal(_hemTipLocal);
        coatHemPixelDrops.spawn({
          x: _hemTipLocal.x,
          y: _hemTipLocal.y,
          z: _hemTipLocal.z,
          vx: (Math.random() - 0.5) * (isRun ? 0.22 : 0.12),
          vy: (Math.random() - 0.45) * 0.06 - (isRun ? 0.14 : 0.16),
          vz: isRun ? -(0.34 + Math.random() * 0.22) : (Math.random() - 0.5) * 0.12,
          maxLife: isRun ? 0.58 + Math.random() * 0.36 : 0.72 + Math.random() * 0.48,
        });
      }
      coatHemPixelDrops.update(dt, 0.72);
    }
  };

  const setCustomArmorFrames: SoloLevelingHandle['setCustomArmorFrames'] = (frames, opts) => {
    if (opts?.playing !== undefined) armorAnimPlaying = opts.playing;
    if (opts?.fps !== undefined) armorAnimFps = Math.max(2, Math.min(12, opts.fps));
    if (opts?.lockedFrame !== undefined) armorLockedFrame = opts.lockedFrame;
    if (!frames || frames.length === 0) {
      usingCustomArmorFrames = false;
      return;
    }
    while (customArmorFrames.length > 0) {
      customArmorFrames.pop()?.dispose();
    }
    for (const grid of frames) {
      const padded = Array.from({ length: SOLO_ARMOR_CANVAS_H }, (_, y) =>
        Array.from({ length: SOLO_ARMOR_CANVAS_W }, (_, x) => grid[y]?.[x] ?? null),
      );
      customArmorFrames.push(createPaintedSoloArmorTexture(padded, maxAnisotropy));
    }
    usingCustomArmorFrames = true;
  };

  const setCustomCoatSurface: SoloLevelingHandle['setCustomCoatSurface'] = (surface, grid) => {
    if (surface === 'front_coat') {
      frontCoatGrid = grid ? grid.map((r) => [...r]) : createSoloCoatSurfaceGrid('front_coat', 'monarch');
      const prev = frontCoatTex;
      frontCoatTex = createPaintedPixelGridTexture(
        frontCoatGrid,
        SOLO_COAT_FRONT_W,
        SOLO_COAT_FRONT_H,
        maxAnisotropy,
      );
      coatFrontMat.map = frontCoatTex;
      coatFrontMat.needsUpdate = true;
      prev.dispose();
    } else if (surface === 'sleeve_cuff') {
      sleeveCuffGrid = grid ? grid.map((r) => [...r]) : createSoloCoatSurfaceGrid('sleeve_cuff', 'monarch');
      const prev = sleeveCuffTex;
      sleeveCuffTex = createPaintedPixelGridTexture(
        sleeveCuffGrid,
        SOLO_COAT_SLEEVE_W,
        SOLO_COAT_SLEEVE_H,
        maxAnisotropy,
      );
      coatSleeveMat.map = sleeveCuffTex;
      coatSleeveMat.needsUpdate = true;
      prev.dispose();
    } else if (surface === 'coat_skirt') {
      coatSkirtGrid = grid ? grid.map((r) => [...r]) : createSoloCoatSurfaceGrid('coat_skirt', 'monarch');
      rebuildCoatSkirtTexture(currentDissolveHem, currentFade);
    }
  };

  const setCustomHairFrames: SoloLevelingHandle['setCustomHairFrames'] = (frames, opts) => {
    if (opts?.playing !== undefined) hairAnimPlaying = opts.playing;
    if (opts?.fps !== undefined) hairAnimFps = Math.max(2, Math.min(12, opts.fps));
    if (opts?.lockedFrame !== undefined) hairLockedFrame = opts.lockedFrame;
    if (!frames || frames.length === 0) {
      usingCustomHairFrames = false;
      return;
    }
    while (customHairFrames.length > 0) {
      customHairFrames.pop()?.dispose();
    }
    for (const grid of frames) {
      customHairFrames.push(createPaintedSoloHairTexture(grid, maxAnisotropy));
    }
    usingCustomHairFrames = true;
  };

  return {
    applyState,
    update,
    impulse,
    getLayer1Materials: () => ({
      torso: l1TorsoMats,
      arm: l1ArmMats,
      leg: l1LegMats,
      hairDark: soloTex.hairDark,
      eyeIrisViolet: soloTex.eyeIrisViolet,
    }),
    setCustomArmorFrames,
    setCustomCoatSurface,
    setCustomHairFrames,
    dispose: () => {
      soloTex.dispose();
      frontCoatTex.dispose();
      sleeveCuffTex.dispose();
      coatSkirtTex.dispose();
      for (const t of defaultArmorFrames) t.dispose();
      for (const t of customArmorFrames) t.dispose();
      for (const t of defaultHairFrames) t.dispose();
      for (const t of customHairFrames) t.dispose();
    },
  };
}
