import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_EXPLODED_AMOUNT,
  DEFAULT_SPRING_TUNING,
  INSPECTABLE_PARTS,
  PX,
  TIM_THEMES,
  type InspectablePartId,
  type OutfitMode,
  type PartMetadata,
  type SpringTuning,
  type TimAnimation,
  type TimCustomization,
  type TimExpression,
  type TimThemeId,
  type TimThemePalette,
} from './timTypes';
import {
  createSoloLevelingRig,
} from './soloLevelingAssets';
import {
  createAnimatedEyebrowPresetFrames,
  createAnimatedHelmetPresetFrames,
  createBodySecondSkinBundle,
  createHeadCubeTextureBundle,
  createKnightTextureBundle,
  createPixelArmorSheetBundle,
  createPixelFabricTextureBundle,
  createPixelHairSheetBundle,
  createPixelHairWispTexture,
  createPixelItemSheetBundle,
  createPaintedEyebrowTexture,
  createPaintedHelmetTexture,
  createTimTextureBundle,
  paintEyebrowGridToCanvas,
  paintHelmetGridToCanvas,
  type BodySecondSkinBundle,
  type HeadCubeTextureBundle,
  type KnightTextureBundle,
  type PixelArmorSheetBundle,
  type PixelFabricTextureBundle,
  type PixelHairSheetBundle,
  type PixelItemSheetBundle,
  type SoloCoatSurfaceId,
  type TimTextureBundle,
} from './timTextures';
import {
  applyChainImpulse,
  computeBackTabardColliders,
  computeFrontTabardColliders,
  computeHipFlapColliders,
  createClothChain,
  sampleChainPoint,
  solveClothChain,
  type ClothBoneChain,
} from './timClothPhysics';
import {
  clamp,
  computeExplodeOffset,
  createSpring,
  evaluateTimPose,
  expDamp,
  stepSpring,
  type TimPoseState,
} from './timRigMath';

export interface TimCharacterHandle {
  group: THREE.Group;
  update: (
    dt: number,
    elapsedTime: number,
    animation: TimAnimation,
    expression: TimExpression,
  ) => TimPoseState;
  setOutfitMode: (mode: OutfitMode) => void;
  setTheme: (themeId: TimThemeId) => void;
  setCustomization: (next: Partial<TimCustomization>) => void;
  setExplodedAmount: (amount: number) => void;
  setSpringTuning: (tuning: Partial<SpringTuning>) => void;
  setHighlightedParts: (
    hoveredId: InspectablePartId | null,
    selectedId: InspectablePartId | null,
  ) => void;
  getInspectables: () => THREE.Object3D[];
  getPartMetadata: (id: InspectablePartId) => PartMetadata;
  getHipsWorldHeight: () => number;
  getLanternLight: () => THREE.PointLight;
  impulseFabric: (
    target?: 'all' | 'front' | 'back' | 'sides' | 'ribbons',
    strength?: number,
  ) => void;
  getFabricHitTelemetry: () => {
    front: number;
    back: number;
    hipLeft: number;
    hipRight: number;
    ribbonLeft: number;
    ribbonRight: number;
  };
  setLookTarget: (nx: number, ny: number, active: boolean) => void;
  boopFace: (target: 'eyes' | 'eyebrows' | 'nose') => void;
  setCustomBrowPixels: (grid: ReadonlyArray<ReadonlyArray<string | null>> | null) => void;
  setCustomBrowFrames: (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    options?: {
      playing?: boolean;
      fps?: number;
      lockedFrame?: number | null;
    },
  ) => void;
  setCustomHelmetFrames: (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    options?: {
      playing?: boolean;
      fps?: number;
      lockedFrame?: number | null;
    },
  ) => void;
  setCustomSoloArmorFrames: (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    options?: {
      playing?: boolean;
      fps?: number;
      lockedFrame?: number | null;
    },
  ) => void;
  setCustomSoloCoatSurface: (
    surface: Exclude<SoloCoatSurfaceId, 'back_emblem'>,
    grid: ReadonlyArray<ReadonlyArray<string | null>> | null,
  ) => void;
  setCustomSoloHairFrames: (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    options?: {
      playing?: boolean;
      fps?: number;
      lockedFrame?: number | null;
    },
  ) => void;
  getHandMount: () => THREE.Group;
  getBackMount: () => THREE.Group;
  dispose: () => void;
}

const _worldPos = new THREE.Vector3();
const _tailTipWorld = new THREE.Vector3();
const _tailTipLocal = new THREE.Vector3();

function roundedBox(
  w: number,
  h: number,
  d: number,
  radius = PX * 0.14,
  segments = 2,
): RoundedBoxGeometry {
  return new RoundedBoxGeometry(
    w,
    h,
    d,
    segments,
    Math.min(radius, w * 0.22, h * 0.22, d * 0.22),
  );
}

function setShadowFlags(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function tagInspectable(
  obj: THREE.Object3D,
  partId: InspectablePartId,
  bucket: THREE.Object3D[],
): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.partId = partId;
      bucket.push(child);
    }
  });
}

interface ExplodableEntry {
  obj: THREE.Object3D;
  base: THREE.Vector3;
  dir: THREE.Vector3;
}

interface HighlightableGroup {
  partId: InspectablePartId;
  materials: THREE.MeshStandardMaterial[];
}

export function createTimCharacter(
  initialOutfit: OutfitMode,
  initialThemeId: TimThemeId,
  maxAnisotropy: number,
): TimCharacterHandle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const inspectables: THREE.Object3D[] = [];
  const explodables: ExplodableEntry[] = [];
  const glintMeshes: THREE.Mesh[] = [];
  const highlightGroups: HighlightableGroup[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const explodableMap = new Map<THREE.Object3D, ExplodableEntry>();

  const registerExplodable = (
    obj: THREE.Object3D,
    dx: number,
    dy: number,
    dz: number,
  ): void => {
    const entry: ExplodableEntry = {
      obj,
      base: obj.position.clone(),
      dir: new THREE.Vector3(dx, dy, dz),
    };
    explodables.push(entry);
    explodableMap.set(obj, entry);
  };

  const setExplodableBase = (obj: THREE.Object3D, x: number, y: number, z: number): void => {
    const entry = explodableMap.get(obj);
    if (entry) {
      entry.base.set(x, y, z);
    } else {
      obj.position.set(x, y, z);
    }
  };

  const registerHighlight = (
    partId: InspectablePartId,
    mats: THREE.MeshStandardMaterial[],
  ): void => {
    highlightGroups.push({ partId, materials: mats });
  };

  let outfitMode: OutfitMode = initialOutfit;
  let currentTheme: TimThemePalette = TIM_THEMES[initialThemeId];
  let customization: TimCustomization = { ...DEFAULT_CUSTOMIZATION };
  let springTuning: SpringTuning = { ...DEFAULT_SPRING_TUNING };
  let targetExploded = DEFAULT_EXPLODED_AMOUNT;
  let currentExploded = DEFAULT_EXPLODED_AMOUNT;

  let textures: TimTextureBundle = createTimTextureBundle(currentTheme, maxAnisotropy);
  const knightTex: KnightTextureBundle = createKnightTextureBundle(maxAnisotropy);

  const getFabricPalette = (): [string, string, string] => {
    if (outfitMode === 'knight') {
      return ['#354B6B', '#C9543D', '#D4AF37'];
    }
    return [currentTheme.capeBase, currentTheme.scarfBase, currentTheme.capeTrim];
  };
  let [fabBase, fabAccent, fabTrim] = getFabricPalette();
  let lastTipBlurFade = customization.tipBlurFade;
  let fabricTex: PixelFabricTextureBundle = createPixelFabricTextureBundle(
    fabBase,
    fabAccent,
    fabTrim,
    maxAnisotropy,
    lastTipBlurFade,
  );
  let hairWispTex: THREE.CanvasTexture = createPixelHairWispTexture(
    currentTheme.hairBase,
    currentTheme.hairHighlight,
    currentTheme.hairShadow,
    maxAnisotropy,
    lastTipBlurFade,
  );
  let hairSheetTex: PixelHairSheetBundle = createPixelHairSheetBundle(
    currentTheme,
    maxAnisotropy,
    lastTipBlurFade,
  );
  const armorSheetTex: PixelArmorSheetBundle = createPixelArmorSheetBundle(maxAnisotropy);
  let itemSheetTex: PixelItemSheetBundle = createPixelItemSheetBundle(
    currentTheme,
    maxAnisotropy,
    lastTipBlurFade,
  );
  let headCubeTex: HeadCubeTextureBundle = createHeadCubeTextureBundle(currentTheme, maxAnisotropy);
  const defaultBrowFrameTextures: THREE.CanvasTexture[] = createAnimatedEyebrowPresetFrames(
    'steampunk',
    currentTheme.hairBase,
    currentTheme.hairHighlight,
    currentTheme.hairShadow,
  ).map((frame) => createPaintedEyebrowTexture(frame, maxAnisotropy));
  const customBrowFrameTextures: THREE.CanvasTexture[] = [];
  let usingCustomBrowFrames = false;
  let browAnimPlaying = true;
  let browAnimFps = 6;
  let browLockedFrame: number | null = null;
  const defaultHelmetFrameTextures: THREE.CanvasTexture[] = createAnimatedHelmetPresetFrames(
    'knight',
  ).map((frame) => createPaintedHelmetTexture(frame, maxAnisotropy));
  const customHelmetFrameTextures: THREE.CanvasTexture[] = [];
  let usingCustomHelmetFrames = false;
  let helmetAnimPlaying = true;
  let helmetAnimFps = 5;
  let helmetLockedFrame: number | null = null;
  let lastSkinOverlayOutfitKnight = outfitMode === 'knight';
  let lastSkinOverlayArmorWorn = lastSkinOverlayOutfitKnight && customization.showArmor;
  let lastSkinOverlayThemeId: TimThemeId = initialThemeId;
  let lastSkinOverlayFade = lastTipBlurFade;
  let skinOverlayTex: BodySecondSkinBundle = createBodySecondSkinBundle(
    currentTheme,
    lastSkinOverlayOutfitKnight,
    lastSkinOverlayArmorWorn,
    maxAnisotropy,
    lastSkinOverlayFade,
  );

  interface SheetWaveEntry {
    geo: THREE.PlaneGeometry;
    basePositions: Float32Array;
    height: number;
    amp: number;
    speed: number;
    phase: number;
    layerOffset: number;
  }
  const sheetWaveEntries: SheetWaveEntry[] = [];

  const registerSheetWave = (
    geo: THREE.PlaneGeometry,
    height: number,
    amp: number,
    speed: number,
    phase: number,
    layerOffset = 0,
  ): void => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    sheetWaveEntries.push({
      geo,
      basePositions: new Float32Array(pos.array as Float32Array),
      height: Math.max(0.001, height),
      amp,
      speed,
      phase,
      layerOffset,
    });
  };

  interface SheetMaterialOpts {
    alphaTest?: number;
    depthWrite?: boolean;
    opacity?: number;
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
  }

  const makePixelSheetMat = (
    tex: THREE.CanvasTexture,
    opts: SheetMaterialOpts = {},
  ): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        transparent: true,
        opacity: opts.opacity ?? 1.0,
        alphaTest: opts.alphaTest ?? 0.02,
        side: THREE.DoubleSide,
        depthWrite: opts.depthWrite ?? false,
        roughness: opts.roughness ?? 0.85,
        metalness: opts.metalness ?? 0.0,
        emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
        emissiveIntensity: opts.emissiveIntensity ?? 0,
      }),
    );

  // Build N stacked parallel thin PlaneGeometry sheets for rich 2.5D layered pixel parallax
  const createMultiLayerSheet = (cfg: {
    w: number;
    h: number;
    layers: number;
    layerGap: number;
    coreMat: THREE.Material;
    outerMat?: THREE.Material;
    anchorTop?: boolean;
    anchorBottom?: boolean;
    segX?: number;
    segY?: number;
    waveAmp?: number;
    waveSpeed?: number;
    wavePhase?: number;
    renderOrder?: number;
    castShadow?: boolean;
  }): THREE.Group => {
    const holder = new THREE.Group();
    const outer = cfg.outerMat ?? cfg.coreMat;
    const mid = (cfg.layers - 1) * 0.5;
    for (let i = 0; i < cfg.layers; i++) {
      const geo = trackGeo(new THREE.PlaneGeometry(cfg.w, cfg.h, cfg.segX ?? 1, cfg.segY ?? 1));
      if (cfg.anchorTop) geo.translate(0, -cfg.h * 0.5, 0);
      else if (cfg.anchorBottom) geo.translate(0, cfg.h * 0.5, 0);
      const isOuter = i !== Math.floor(mid) && cfg.layers >= 2 && cfg.outerMat !== undefined;
      const mesh = new THREE.Mesh(geo, isOuter ? outer : cfg.coreMat);
      mesh.position.z = (i - mid) * cfg.layerGap;
      mesh.renderOrder = (cfg.renderOrder ?? 2) + (isOuter ? 1 : 0);
      mesh.castShadow = cfg.castShadow ?? !isOuter;
      mesh.receiveShadow = true;
      if (cfg.waveAmp && cfg.waveAmp > 0) {
        registerSheetWave(
          geo,
          cfg.h,
          cfg.waveAmp * (1 + Math.abs(i - mid) * 0.25),
          cfg.waveSpeed ?? 2.8,
          (cfg.wavePhase ?? 0) + i * 0.55,
          i * 0.35,
        );
      }
      holder.add(mesh);
    }
    return holder;
  };

  // Build a varied-thickness beveled 3D metallic lame paired with a proud pixel-art cutout sheet
  const createThickLame = (cfg: {
    w: number;
    h: number;
    thickness: number;
    backMat: THREE.Material;
    faceMat: THREE.Material;
    anchorTop?: boolean;
    anchorBottom?: boolean;
    renderOrder?: number;
    backScaleX?: number;
    backScaleY?: number;
  }): THREE.Group => {
    const holder = new THREE.Group();
    const bw = cfg.w * (cfg.backScaleX ?? 0.92);
    const bh = cfg.h * (cfg.backScaleY ?? 0.88);
    const radius = Math.min(cfg.thickness * 0.28, PX * 0.065);
    const backGeo = trackGeo(roundedBox(bw, bh, cfg.thickness, radius, 1));
    const faceGeo = trackGeo(new THREE.PlaneGeometry(cfg.w, cfg.h));
    if (cfg.anchorTop) {
      backGeo.translate(0, -bh * 0.5, 0);
      faceGeo.translate(0, -cfg.h * 0.5, 0);
    } else if (cfg.anchorBottom) {
      backGeo.translate(0, bh * 0.5, 0);
      faceGeo.translate(0, cfg.h * 0.5, 0);
    }
    const backMesh = new THREE.Mesh(backGeo, cfg.backMat);
    backMesh.position.z = 0;
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;
    holder.add(backMesh);

    const faceMesh = new THREE.Mesh(faceGeo, cfg.faceMat);
    faceMesh.position.z = cfg.thickness * 0.5 + 0.03 * PX;
    faceMesh.renderOrder = cfg.renderOrder ?? 4;
    faceMesh.castShadow = false;
    faceMesh.receiveShadow = true;
    holder.add(faceMesh);
    return holder;
  };

  // --- SHARED ENCHANTMENT GLINT SHADER-FREE OVERLAY MATERIAL ---
  const enchantGlintMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: knightTex.enchantGlint,
      color: 0xc296ff,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  // Attach thin enchanted shimmer veil hugging flat pixel armor sheets
  const addSheetGlintOverlay = (parent: THREE.Object3D, w: number, h: number, zOffset: number): void => {
    const g = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w * 0.84, h * 0.8)), enchantGlintMat);
    g.position.z = zOffset;
    g.renderOrder = 10;
    g.castShadow = false;
    g.receiveShadow = false;
    g.visible = false;
    g.raycast = () => {};
    parent.add(g);
    glintMeshes.push(g);
  };

  // --- EXPLORER / BASE MATERIALS ---
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.skin,
      bumpMap: textures.bump,
      bumpScale: 0.004,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );
  registerHighlight('head_core', [skinMat]);

  const skinBlushMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.skinBlush),
      roughness: 0.9,
      metalness: 0.0,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const hairCrownMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.hair,
      bumpMap: textures.bump,
      bumpScale: 0.008,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const hairBangsMat = trackMat(hairCrownMat.clone());
  const hairSidesMat = trackMat(hairCrownMat.clone());
  const hairTuftsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.hairHighlight),
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  registerHighlight('hair_bangs', [hairBangsMat]);
  registerHighlight('hair_sides', [hairSidesMat]);
  registerHighlight('hair_tufts', [hairTuftsMat, hairCrownMat]);

  const hairHighlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.hairHighlight),
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const eyeScleraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: headCubeTex.eyeSclera,
      roughness: 0.22,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const eyeIrisTexMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: headCubeTex.eyeIris,
      roughness: 0.16,
      metalness: 0.06,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  const catchlightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    }),
  );

  // Main-body printed 6-face materials (2nd-skin & armor under-plating printed directly onto core body!)
  const makeMainBodyMat = (tex: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        bumpMap: textures.bump,
        bumpScale: 0.006,
        roughness: 0.84,
        metalness: 0.08,
      }),
    );

  const torsoMainFrontMat = makeMainBodyMat(skinOverlayTex.torsoMainFront);
  const torsoMainBackMat = makeMainBodyMat(skinOverlayTex.torsoMainBack);
  const torsoMainSideMat = makeMainBodyMat(skinOverlayTex.torsoMainSide);
  const torsoMainCapMat = makeMainBodyMat(skinOverlayTex.torsoMainCap);
  const torsoMainMats = [
    torsoMainSideMat,
    torsoMainSideMat,
    torsoMainCapMat,
    torsoMainCapMat,
    torsoMainFrontMat,
    torsoMainBackMat,
  ];

  const upperArmMainFrontMat = makeMainBodyMat(skinOverlayTex.upperArmMainFront);
  const upperArmMainBackMat = makeMainBodyMat(skinOverlayTex.upperArmMainBack);
  const upperArmMainOuterMat = makeMainBodyMat(skinOverlayTex.upperArmMainOuter);
  const upperArmMainCapMat = makeMainBodyMat(skinOverlayTex.upperArmMainCap);
  const upperArmMainMatsL = [
    upperArmMainOuterMat,
    upperArmMainBackMat,
    upperArmMainCapMat,
    upperArmMainCapMat,
    upperArmMainFrontMat,
    upperArmMainBackMat,
  ];
  const upperArmMainMatsR = [
    upperArmMainBackMat,
    upperArmMainOuterMat,
    upperArmMainCapMat,
    upperArmMainCapMat,
    upperArmMainFrontMat,
    upperArmMainBackMat,
  ];

  const forearmMainFrontMat = makeMainBodyMat(skinOverlayTex.forearmMainFront);
  const forearmMainBackMat = makeMainBodyMat(skinOverlayTex.forearmMainBack);
  const forearmMainSideMat = makeMainBodyMat(skinOverlayTex.forearmMainSide);
  const forearmMainPalmMat = makeMainBodyMat(skinOverlayTex.forearmMainPalm);
  const forearmMainMats = [
    forearmMainSideMat,
    forearmMainSideMat,
    forearmMainPalmMat,
    forearmMainPalmMat,
    forearmMainFrontMat,
    forearmMainBackMat,
  ];

  const thighMainFrontMat = makeMainBodyMat(skinOverlayTex.thighMainFront);
  const thighMainBackMat = makeMainBodyMat(skinOverlayTex.thighMainBack);
  const thighMainSideMat = makeMainBodyMat(skinOverlayTex.thighMainSide);
  const thighMainMats = [
    thighMainSideMat,
    thighMainSideMat,
    torsoMainCapMat,
    torsoMainCapMat,
    thighMainFrontMat,
    thighMainBackMat,
  ];

  const shinMainFrontMat = makeMainBodyMat(skinOverlayTex.shinMainFront);
  const shinMainBackMat = makeMainBodyMat(skinOverlayTex.shinMainBack);
  const shinMainSideMat = makeMainBodyMat(skinOverlayTex.shinMainSide);
  const shinMainMats = [
    shinMainSideMat,
    shinMainSideMat,
    torsoMainCapMat,
    torsoMainCapMat,
    shinMainFrontMat,
    shinMainBackMat,
  ];

  const allMainBodyMats = [
    torsoMainFrontMat,
    torsoMainBackMat,
    torsoMainSideMat,
    torsoMainCapMat,
    upperArmMainFrontMat,
    upperArmMainBackMat,
    upperArmMainOuterMat,
    upperArmMainCapMat,
    forearmMainFrontMat,
    forearmMainBackMat,
    forearmMainSideMat,
    forearmMainPalmMat,
    thighMainFrontMat,
    thighMainBackMat,
    thighMainSideMat,
    shinMainFrontMat,
    shinMainBackMat,
    shinMainSideMat,
  ];

  const shirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.shirt,
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.89,
      metalness: 0.0,
    }),
  );
  const chainmailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: knightTex.chainmail,
      bumpMap: knightTex.chainmail,
      bumpScale: 0.018,
      roughness: 0.56,
      metalness: 0.62,
    }),
  );
  registerHighlight('torso_core', [
    shirtMat,
    chainmailMat,
    torsoMainFrontMat,
    torsoMainBackMat,
    torsoMainSideMat,
    torsoMainCapMat,
  ]);

  const jacketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.jacket,
      bumpMap: textures.bump,
      bumpScale: 0.009,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const jacketTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.jacketTrim),
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  registerHighlight('explorer_jacket', [jacketMat, jacketTrimMat]);

  const scarfMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.scarf,
      bumpMap: textures.bump,
      bumpScale: 0.008,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  registerHighlight('scarf', [scarfMat]);

  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.pants,
      bumpMap: textures.bump,
      bumpScale: 0.007,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.boot,
      bumpMap: textures.bump,
      bumpScale: 0.007,
      roughness: 0.48,
      metalness: 0.06,
    }),
  );
  const bootSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.bootSole),
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  registerHighlight('boots', [bootMat]);

  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.beltBase),
      roughness: 0.44,
      metalness: 0.06,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.brass),
      roughness: 0.26,
      metalness: 0.88,
    }),
  );
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd0d8e3, roughness: 0.22, metalness: 0.9 }));
  const diamondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5ce1e6,
      roughness: 0.16,
      metalness: 0.35,
      emissive: 0x1a7f8c,
      emissiveIntensity: 0.28,
    }),
  );
  registerHighlight('held_item', [steelMat, diamondMat]);

  const capeUpperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.capeUpper,
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const capeLowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.capeLower,
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const backpackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.backpack,
      bumpMap: textures.bump,
      bumpScale: 0.008,
      roughness: 0.54,
      metalness: 0.04,
    }),
  );
  const backpackStrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.backpackStrap),
      roughness: 0.46,
      metalness: 0.06,
    }),
  );
  const bedrollMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.bedroll),
      bumpMap: textures.bump,
      bumpScale: 0.008,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  registerHighlight('back_gear', [capeUpperMat, capeLowerMat, backpackMat]);

  const headgearMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.headgearBase),
      bumpMap: textures.bump,
      bumpScale: 0.007,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const headgearAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.headgearAccent),
      roughness: 0.34,
      metalness: 0.58,
    }),
  );
  const lanternGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a1,
      emissive: 0xffa638,
      emissiveIntensity: 2.2,
      roughness: 0.25,
      metalness: 0.0,
    }),
  );
  const ironFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d343e, roughness: 0.38, metalness: 0.84 }));

  // --- DEDICATED KNIGHT ARMOR MATERIALS (cloned per part group for crisp individual hover/click highlight!) ---
  const makeSteelMat = (): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: knightTex.armorSteel,
        bumpMap: knightTex.armorSteel,
        bumpScale: 0.012,
        roughness: 0.28,
        metalness: 0.82,
      }),
    );

  const makeGoldMat = (): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: knightTex.armorGold,
        bumpMap: knightTex.armorGold,
        bumpScale: 0.008,
        roughness: 0.24,
        metalness: 0.92,
      }),
    );

  const gorgetSteelMat = makeSteelMat();
  const gorgetGoldMat = makeGoldMat();
  registerHighlight('armor_gorget', [gorgetSteelMat, gorgetGoldMat]);

  const cuirassSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: knightTex.breastplate,
      bumpMap: knightTex.breastplate,
      bumpScale: 0.014,
      roughness: 0.24,
      metalness: 0.84,
    }),
  );
  const cuirassGoldMat = makeGoldMat();
  const cuirassTrimSteelMat = makeSteelMat();
  registerHighlight('armor_cuirass', [cuirassSteelMat, cuirassGoldMat, cuirassTrimSteelMat]);

  const pauldronLSteelMat = makeSteelMat();
  const pauldronLGoldMat = makeGoldMat();
  registerHighlight('armor_pauldron_left', [pauldronLSteelMat, pauldronLGoldMat]);

  const pauldronRSteelMat = makeSteelMat();
  const pauldronRGoldMat = makeGoldMat();
  registerHighlight('armor_pauldron_right', [pauldronRSteelMat, pauldronRGoldMat]);

  const tassetSteelMat = makeSteelMat();
  const tassetGoldMat = makeGoldMat();
  registerHighlight('armor_tassets', [tassetSteelMat, tassetGoldMat]);

  const vambraceLSteelMat = makeSteelMat();
  const vambraceLGoldMat = makeGoldMat();
  registerHighlight('armor_vambrace_left', [vambraceLSteelMat, vambraceLGoldMat]);

  const vambraceRSteelMat = makeSteelMat();
  const vambraceRGoldMat = makeGoldMat();
  registerHighlight('armor_vambrace_right', [vambraceRSteelMat, vambraceRGoldMat]);

  const greaveLSteelMat = makeSteelMat();
  const greaveLGoldMat = makeGoldMat();
  registerHighlight('armor_greave_left', [greaveLSteelMat, greaveLGoldMat]);

  const greaveRSteelMat = makeSteelMat();
  const greaveRGoldMat = makeGoldMat();
  registerHighlight('armor_greave_right', [greaveRSteelMat, greaveRGoldMat]);

  const sabatonSteelMat = makeSteelMat();

  // --- PIXELATED THIN FABRIC MATERIALS (Root-solid to tip-blurred soft fade!) ---
  const makeFabricMat = (tex: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        transparent: true,
        opacity: customization.fabricOpacity,
        alphaTest: 0.01,
        side: THREE.DoubleSide,
        depthWrite: false,
        roughness: 0.9,
        metalness: 0.04,
      }),
    );

  const fabricFrontMat = makeFabricMat(fabricTex.frontTabard);
  const fabricBackMat = makeFabricMat(fabricTex.backTabard);
  const fabricFlapMat = makeFabricMat(fabricTex.hipFlap);
  const fabricRibbonMat = makeFabricMat(fabricTex.shoulderRibbon);
  const fabricCollarMat = makeFabricMat(fabricTex.collarFringe);
  const helmetTailMat = makeFabricMat(fabricTex.helmetTail);
  const fabricMats = [
    fabricFrontMat,
    fabricBackMat,
    fabricFlapMat,
    fabricRibbonMat,
    fabricCollarMat,
    helmetTailMat,
  ];
  registerHighlight('fabric_drape', fabricMats);

  const hairWispMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairWispTex,
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  // --- MULTI-LAYER PIXEL HAIR SHEET MATERIALS (solid root -> blurred strand tips!) ---
  const hairBangSheetMat = makePixelSheetMat(hairSheetTex.bangLock, {
    alphaTest: 0.02,
    depthWrite: false,
    roughness: 0.84,
  });
  const hairBangOverMat = makePixelSheetMat(hairSheetTex.bangOver, {
    alphaTest: 0.02,
    depthWrite: false,
    opacity: 0.86,
    roughness: 0.85,
  });
  const hairBangOuterMat = makePixelSheetMat(hairSheetTex.bangLock, {
    alphaTest: 0.02,
    depthWrite: false,
    opacity: 0.72,
    roughness: 0.86,
  });
  const hairSideSheetMat = makePixelSheetMat(hairSheetTex.sideLock, {
    alphaTest: 0.02,
    depthWrite: false,
    roughness: 0.85,
  });
  const hairSideOuterMat = makePixelSheetMat(hairSheetTex.sideLock, {
    alphaTest: 0.02,
    depthWrite: false,
    opacity: 0.72,
    roughness: 0.88,
  });
  const hairBackSheetMat = makePixelSheetMat(hairSheetTex.backCurtain, {
    alphaTest: 0.02,
    depthWrite: false,
    roughness: 0.86,
  });
  const hairCrownDriftMat = makePixelSheetMat(hairSheetTex.crownDrift, {
    alphaTest: 0.02,
    depthWrite: false,
    opacity: 0.92,
    roughness: 0.82,
  });
  const hairTuftSheetMat = makePixelSheetMat(hairSheetTex.tuftFin, {
    alphaTest: 0.02,
    depthWrite: false,
    roughness: 0.83,
  });
  const hairFlyawayMat = makePixelSheetMat(hairSheetTex.flyawayWisp, {
    alphaTest: 0.02,
    depthWrite: false,
    opacity: 0.88,
    roughness: 0.85,
  });
  const allHairSheetMats = [
    hairBangSheetMat,
    hairBangOverMat,
    hairBangOuterMat,
    hairSideSheetMat,
    hairSideOuterMat,
    hairBackSheetMat,
    hairCrownDriftMat,
    hairTuftSheetMat,
    hairFlyawayMat,
  ];
  registerHighlight('hair_bangs', [
    hairBangsMat,
    hairHighlightMat,
    hairWispMat,
    hairBangSheetMat,
    hairBangOverMat,
    hairBangOuterMat,
  ]);
  registerHighlight('hair_sides', [hairSidesMat, hairSideSheetMat, hairSideOuterMat, hairFlyawayMat]);
  registerHighlight('hair_tufts', [hairTuftsMat, hairBackSheetMat, hairCrownDriftMat, hairTuftSheetMat]);

  // --- MULTI-LAYER PIXEL KNIGHT ARMOR SHEET MATERIALS (crisp dark steel + warm gold contrast!) ---
  const makeArmorSheetMat = (tex: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    makePixelSheetMat(tex, {
      alphaTest: 0.42,
      depthWrite: true,
      roughness: 0.28,
      metalness: 0.78,
    });

  const gorgetSheetMat = makeArmorSheetMat(armorSheetTex.gorgetTrim);
  registerHighlight('armor_gorget', [gorgetSteelMat, gorgetGoldMat, gorgetSheetMat]);

  const cuirassFrontSheetMat = makeArmorSheetMat(armorSheetTex.cuirassFront);
  const cuirassBackSheetMat = makeArmorSheetMat(armorSheetTex.cuirassBack);
  const cuirassLameMat = makeArmorSheetMat(armorSheetTex.cuirassLame);
  const filigreePlastronMat = makePixelSheetMat(armorSheetTex.filigreePlastron, {
    alphaTest: 0.42,
    depthWrite: true,
    roughness: 0.22,
    metalness: 0.86,
    emissive: 0x226688,
    emissiveIntensity: 0.0,
  });
  const backWingFinMat = makePixelSheetMat(armorSheetTex.backWingFin, {
    alphaTest: 0.42,
    depthWrite: true,
    roughness: 0.24,
    metalness: 0.82,
    emissive: 0x226688,
    emissiveIntensity: 0.0,
  });
  registerHighlight('armor_cuirass', [
    cuirassSteelMat,
    cuirassGoldMat,
    cuirassTrimSteelMat,
    cuirassFrontSheetMat,
    cuirassBackSheetMat,
    cuirassLameMat,
    filigreePlastronMat,
    backWingFinMat,
  ]);

  const pauldronLSheetMat = makeArmorSheetMat(armorSheetTex.pauldronScale);
  const pauldronRSheetMat = makeArmorSheetMat(armorSheetTex.pauldronScale);
  registerHighlight('armor_pauldron_left', [pauldronLSteelMat, pauldronLGoldMat, pauldronLSheetMat]);
  registerHighlight('armor_pauldron_right', [pauldronRSteelMat, pauldronRGoldMat, pauldronRSheetMat]);

  const tassetSheetMat = makeArmorSheetMat(armorSheetTex.tassetPlate);
  registerHighlight('armor_tassets', [tassetSteelMat, tassetGoldMat, tassetSheetMat]);

  const vambraceLSheetMat = makeArmorSheetMat(armorSheetTex.vambraceWrap);
  const vambraceRSheetMat = makeArmorSheetMat(armorSheetTex.vambraceWrap);
  registerHighlight('armor_vambrace_left', [vambraceLSteelMat, vambraceLGoldMat, vambraceLSheetMat]);
  registerHighlight('armor_vambrace_right', [vambraceRSteelMat, vambraceRGoldMat, vambraceRSheetMat]);

  const greaveLSheetMat = makeArmorSheetMat(armorSheetTex.greaveFront);
  const greaveRSheetMat = makeArmorSheetMat(armorSheetTex.greaveFront);
  registerHighlight('armor_greave_left', [greaveLSteelMat, greaveLGoldMat, greaveLSheetMat]);
  registerHighlight('armor_greave_right', [greaveRSteelMat, greaveRGoldMat, greaveRSheetMat]);
  const armorRunePulseMats = [filigreePlastronMat, backWingFinMat];

  // --- MULTI-LAYER ITEM, BACK GEAR & ACCESSORY PIXEL SHEET MATERIALS ---
  const swordCoreMat = makePixelSheetMat(itemSheetTex.swordCore, {
    alphaTest: 0.42,
    depthWrite: true,
    roughness: 0.2,
    metalness: 0.85,
  });
  const swordAuraMat = makePixelSheetMat(itemSheetTex.swordAura, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.72,
    roughness: 0.15,
    emissive: 0x3ce0f0,
    emissiveIntensity: 1.35,
  });
  const pickaxeCoreMat = makePixelSheetMat(itemSheetTex.pickaxeCore, {
    alphaTest: 0.42,
    depthWrite: true,
    roughness: 0.24,
    metalness: 0.55,
  });
  const pickaxeAuraMat = makePixelSheetMat(itemSheetTex.pickaxeAura, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.64,
    roughness: 0.15,
    emissive: 0x4de7f2,
    emissiveIntensity: 1.2,
  });
  const lanternCageMat = makePixelSheetMat(itemSheetTex.lanternCage, {
    alphaTest: 0.45,
    depthWrite: true,
    roughness: 0.38,
    metalness: 0.82,
  });
  const lanternFlameMat = makePixelSheetMat(itemSheetTex.lanternFlame, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.92,
    roughness: 0.2,
    emissive: 0xffaa38,
    emissiveIntensity: 2.35,
  });
  registerHighlight('held_item', [steelMat, diamondMat, swordCoreMat, pickaxeCoreMat, lanternCageMat]);

  const capeBannerMat = makePixelSheetMat(itemSheetTex.capeBanner, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.96,
    roughness: 0.9,
  });
  const capeBannerOuterMat = makePixelSheetMat(itemSheetTex.capeBanner, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.26,
    roughness: 0.92,
  });
  const packFlapMat = makePixelSheetMat(itemSheetTex.packFlap, {
    alphaTest: 0.02,
    depthWrite: false,
    opacity: 0.96,
    roughness: 0.72,
  });
  registerHighlight('back_gear', [capeUpperMat, capeLowerMat, backpackMat, capeBannerMat, packFlapMat]);

  const scarfTailMat = makePixelSheetMat(itemSheetTex.scarfTail, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.98,
    roughness: 0.88,
  });
  const scarfTailOuterMat = makePixelSheetMat(itemSheetTex.scarfTail, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.62,
    roughness: 0.92,
  });
  registerHighlight('scarf', [scarfMat, scarfTailMat, scarfTailOuterMat]);

  const bandanaBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: itemSheetTex.bandanaBand,
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const bandanaCrownMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: itemSheetTex.bandanaCrown,
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const bandanaTailMat = makePixelSheetMat(itemSheetTex.bandanaTail, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.98,
    roughness: 0.85,
  });
  const bandanaTailOuterMat = makePixelSheetMat(itemSheetTex.bandanaTail, {
    alphaTest: 0.01,
    depthWrite: false,
    opacity: 0.6,
    roughness: 0.9,
  });

  const beanieFinMat = makePixelSheetMat(itemSheetTex.beanieFin, {
    alphaTest: 0.02,
    depthWrite: false,
    opacity: 0.95,
    roughness: 0.88,
  });
  const audioRingMat = makePixelSheetMat(itemSheetTex.audioRing, {
    alphaTest: 0.04,
    depthWrite: false,
    opacity: 0.76,
    roughness: 0.25,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
  });
  const goggleLensSheetMat = makePixelSheetMat(itemSheetTex.goggleLens, {
    alphaTest: 0.04,
    depthWrite: false,
    opacity: 0.9,
    roughness: 0.1,
    metalness: 0.35,
  });

  // --- WHOLE-BODY 64x64-STYLE 6-FACE 2ND SKIN OVERLAY MATERIALS ---
  const makeSkinOverlayMat = (
    tex: THREE.CanvasTexture,
    side: THREE.Side = THREE.FrontSide,
  ): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        transparent: true,
        opacity: clamp(0.28 + 0.72 * customization.fabricOpacity, 0, 1),
        alphaTest: 0.04,
        depthWrite: false,
        side,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        roughness: 0.88,
        metalness: 0.02,
      }),
    );

  const skinOverlayCapClearMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      alphaTest: 0.5,
      depthWrite: false,
    }),
  );

  const headSideLSkinMat = makeSkinOverlayMat(skinOverlayTex.headSideL, THREE.DoubleSide);
  const headSideRSkinMat = makeSkinOverlayMat(skinOverlayTex.headSideR, THREE.DoubleSide);
  const headFrontSkinMat = makeSkinOverlayMat(skinOverlayTex.headTrimFront, THREE.DoubleSide);
  const headBackSkinMat = makeSkinOverlayMat(skinOverlayTex.headNeckBack, THREE.DoubleSide);
  const torsoFrontSkinMat = makeSkinOverlayMat(skinOverlayTex.torsoFront, THREE.FrontSide);
  const torsoBackSkinMat = makeSkinOverlayMat(skinOverlayTex.torsoBack, THREE.FrontSide);
  const torsoSideSkinMat = makeSkinOverlayMat(skinOverlayTex.torsoSide, THREE.FrontSide);
  const torsoCapSkinMat = makeSkinOverlayMat(skinOverlayTex.torsoCap, THREE.FrontSide);
  const upperArmFrontSkinMat = makeSkinOverlayMat(skinOverlayTex.upperArmFront, THREE.FrontSide);
  const upperArmBackSkinMat = makeSkinOverlayMat(skinOverlayTex.upperArmBack, THREE.FrontSide);
  const upperArmOuterSkinMat = makeSkinOverlayMat(skinOverlayTex.upperArmOuter, THREE.FrontSide);
  const upperArmCapSkinMat = makeSkinOverlayMat(skinOverlayTex.upperArmCap, THREE.FrontSide);
  const forearmFrontSkinMat = makeSkinOverlayMat(skinOverlayTex.forearmFront, THREE.FrontSide);
  const forearmBackSkinMat = makeSkinOverlayMat(skinOverlayTex.forearmBack, THREE.FrontSide);
  const forearmSideSkinMat = makeSkinOverlayMat(skinOverlayTex.forearmSide, THREE.FrontSide);
  const thighFrontSkinMat = makeSkinOverlayMat(skinOverlayTex.thighFront, THREE.FrontSide);
  const thighBackSkinMat = makeSkinOverlayMat(skinOverlayTex.thighBack, THREE.FrontSide);
  const thighSideSkinMat = makeSkinOverlayMat(skinOverlayTex.thighSide, THREE.FrontSide);
  const shinFrontSkinMat = makeSkinOverlayMat(skinOverlayTex.shinFront, THREE.FrontSide);
  const shinBackSkinMat = makeSkinOverlayMat(skinOverlayTex.shinBack, THREE.FrontSide);
  const shinSideSkinMat = makeSkinOverlayMat(skinOverlayTex.shinSide, THREE.FrontSide);

  const skinOverlayMats = [
    headSideLSkinMat,
    headSideRSkinMat,
    headFrontSkinMat,
    headBackSkinMat,
    torsoFrontSkinMat,
    torsoBackSkinMat,
    torsoSideSkinMat,
    torsoCapSkinMat,
    upperArmFrontSkinMat,
    upperArmBackSkinMat,
    upperArmOuterSkinMat,
    upperArmCapSkinMat,
    forearmFrontSkinMat,
    forearmBackSkinMat,
    forearmSideSkinMat,
    thighFrontSkinMat,
    thighBackSkinMat,
    thighSideSkinMat,
    shinFrontSkinMat,
    shinBackSkinMat,
    shinSideSkinMat,
  ];
  registerHighlight('skin_overlay', skinOverlayMats);

  // --- ROOT HIERARCHY ---
  const group = new THREE.Group();
  group.name = 'TimRoot';

  // --- WOODEN & STONE SHOWCASE MANNEQUIN STAND (matches Showcase Reference!) ---
  const showcaseStandGroup = new THREE.Group();
  showcaseStandGroup.name = 'ShowcaseStand';
  showcaseStandGroup.visible = false;
  group.add(showcaseStandGroup);

  const standStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d95a3,
      bumpMap: textures.bump,
      bumpScale: 0.008,
      roughness: 0.85,
      metalness: 0.06,
    }),
  );
  const standStoneRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x454c59,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  const standOakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa47746,
      bumpMap: textures.bump,
      bumpScale: 0.009,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const standOakShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x74502b,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const plinthOuter = new THREE.Mesh(
    trackGeo(roundedBox(10.6 * PX, 0.85 * PX, 10.6 * PX, PX * 0.08)),
    standStoneRimMat,
  );
  plinthOuter.position.set(0, 0.425 * PX, 0);
  const plinthInner = new THREE.Mesh(
    trackGeo(roundedBox(9.2 * PX, 0.45 * PX, 9.2 * PX, PX * 0.06)),
    standStoneMat,
  );
  plinthInner.position.set(0, 1.075 * PX, 0);

  const standLegGeo = trackGeo(roundedBox(1.85 * PX, 11.4 * PX, 1.85 * PX, PX * 0.08));
  const standLegL = new THREE.Mesh(standLegGeo, standOakMat);
  standLegL.position.set(2.05 * PX, 6.95 * PX, 0);
  const standLegR = new THREE.Mesh(standLegGeo, standOakMat);
  standLegR.position.set(-2.05 * PX, 6.95 * PX, 0);

  const standFootCollarGeo = trackGeo(roundedBox(2.25 * PX, 0.65 * PX, 2.25 * PX, PX * 0.06));
  const standFootL = new THREE.Mesh(standFootCollarGeo, standOakShadeMat);
  standFootL.position.set(2.05 * PX, 1.55 * PX, 0);
  const standFootR = new THREE.Mesh(standFootCollarGeo, standOakShadeMat);
  standFootR.position.set(-2.05 * PX, 1.55 * PX, 0);

  const standHipBar = new THREE.Mesh(
    trackGeo(roundedBox(7.2 * PX, 1.55 * PX, 2.35 * PX, PX * 0.1)),
    standOakShadeMat,
  );
  standHipBar.position.set(0, 12.25 * PX, 0);

  // Central spine post + wooden neck peg emerging cleanly above the stand-up collar
  const standSpinePost = new THREE.Mesh(
    trackGeo(roundedBox(1.85 * PX, 15.6 * PX, 1.85 * PX, PX * 0.1)),
    standOakMat,
  );
  standSpinePost.position.set(0, 21.3 * PX, -0.1 * PX);

  const standShoulderBar = new THREE.Mesh(
    trackGeo(roundedBox(12.2 * PX, 1.45 * PX, 2.0 * PX, PX * 0.1)),
    standOakShadeMat,
  );
  standShoulderBar.position.set(0, 23.0 * PX, 0);

  showcaseStandGroup.add(
    plinthOuter,
    plinthInner,
    standLegL,
    standLegR,
    standFootL,
    standFootR,
    standHipBar,
    standSpinePost,
    standShoulderBar,
  );

  const hipsPivot = new THREE.Group();
  hipsPivot.name = 'HipsPivot';
  hipsPivot.position.set(0, 12 * PX, 0);
  group.add(hipsPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'TorsoPivot';
  hipsPivot.add(torsoPivot);

  // --- TORSO CORE (8 x 12 x 4 px — 2nd skin & worn armor printed directly onto main body!) ---
  const torsoMesh = new THREE.Mesh(
    trackGeo(roundedBox(8 * PX, 12 * PX, 4 * PX, PX * 0.14)),
    torsoMainMats,
  );
  torsoMesh.position.set(0, 6 * PX, 0);
  torsoPivot.add(torsoMesh);
  tagInspectable(torsoMesh, 'torso_core', inspectables);

  const neckMesh = new THREE.Mesh(trackGeo(roundedBox(3.4 * PX, 1.4 * PX, 2.8 * PX, PX * 0.1)), skinMat);
  neckMesh.position.set(0, 12.1 * PX, 0);
  torsoPivot.add(neckMesh);

  // Whole-Torso 6-Face 2nd-Skin Overlay Wrap (lapels, cross-harness, dorsal yoke, side laces, shoulder cap!)
  const torsoSecondSkin = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.26 * PX, 12.22 * PX, 4.26 * PX)),
    [
      torsoSideSkinMat,
      torsoSideSkinMat,
      torsoCapSkinMat,
      skinOverlayCapClearMat,
      torsoFrontSkinMat,
      torsoBackSkinMat,
    ],
  );
  torsoSecondSkin.name = 'TorsoSecondSkin';
  torsoSecondSkin.position.set(0, 6 * PX, 0);
  torsoSecondSkin.renderOrder = 2;
  torsoSecondSkin.castShadow = false;
  torsoPivot.add(torsoSecondSkin);
  tagInspectable(torsoSecondSkin, 'skin_overlay', inspectables);
  registerExplodable(torsoSecondSkin, 0, 0, 0.15);

  // --- EXPLORER JACKET ---
  const jacketGroup = new THREE.Group();
  jacketGroup.name = 'JacketGroup';
  torsoPivot.add(jacketGroup);

  const jacketBack = new THREE.Mesh(trackGeo(roundedBox(8.45 * PX, 10.6 * PX, 1.45 * PX, PX * 0.14)), jacketMat);
  jacketBack.position.set(0, 6.45 * PX, -1.55 * PX);
  jacketGroup.add(jacketBack);

  const jacketFrontGeo = trackGeo(roundedBox(2.9 * PX, 10.5 * PX, 1.8 * PX, PX * 0.12));
  const jacketLeft = new THREE.Mesh(jacketFrontGeo, jacketMat);
  jacketLeft.position.set(2.78 * PX, 6.4 * PX, 1.38 * PX);
  jacketGroup.add(jacketLeft);
  const jacketRight = new THREE.Mesh(jacketFrontGeo, jacketMat);
  jacketRight.position.set(-2.78 * PX, 6.4 * PX, 1.38 * PX);
  jacketGroup.add(jacketRight);

  const jacketSideGeo = trackGeo(roundedBox(0.65 * PX, 10.4 * PX, 4.38 * PX, PX * 0.1));
  const jacketSideL = new THREE.Mesh(jacketSideGeo, jacketMat);
  jacketSideL.position.set(3.96 * PX, 6.45 * PX, 0);
  jacketGroup.add(jacketSideL);
  const jacketSideR = new THREE.Mesh(jacketSideGeo, jacketMat);
  jacketSideR.position.set(-3.96 * PX, 6.45 * PX, 0);
  jacketGroup.add(jacketSideR);

  const collarTrim = new THREE.Mesh(trackGeo(roundedBox(8.6 * PX, 1.0 * PX, 4.45 * PX, PX * 0.1)), jacketTrimMat);
  collarTrim.position.set(0, 11.45 * PX, -0.1 * PX);
  jacketGroup.add(collarTrim);

  const pocketGeo = trackGeo(roundedBox(2.1 * PX, 1.8 * PX, 0.35 * PX, PX * 0.06));
  const pocketL = new THREE.Mesh(pocketGeo, jacketTrimMat);
  pocketL.position.set(2.7 * PX, 4.2 * PX, 2.34 * PX);
  jacketGroup.add(pocketL);
  const pocketR = new THREE.Mesh(pocketGeo, jacketTrimMat);
  pocketR.position.set(-2.7 * PX, 4.2 * PX, 2.34 * PX);
  jacketGroup.add(pocketR);

  const snapGeo = trackGeo(roundedBox(0.45 * PX, 0.45 * PX, 0.25 * PX, PX * 0.04));
  const snapPositions: Array<[number, number]> = [
    [1.65, 8.6],
    [1.65, 6.2],
    [-1.65, 8.6],
    [-1.65, 6.2],
    [2.7, 4.75],
    [-2.7, 4.75],
  ];
  for (const [sx, sy] of snapPositions) {
    const snap = new THREE.Mesh(snapGeo, brassMat);
    snap.position.set(sx * PX, sy * PX, 2.42 * PX);
    jacketGroup.add(snap);
  }
  tagInspectable(jacketGroup, 'explorer_jacket', inspectables);
  registerExplodable(jacketGroup, 0, 0, 0.36);

  // Leather belt & brass buckle (always grounded at waist)
  const belt = new THREE.Mesh(trackGeo(roundedBox(8.5 * PX, 1.55 * PX, 4.55 * PX, PX * 0.1)), beltMat);
  belt.position.set(0, 1.25 * PX, 0);
  torsoPivot.add(belt);
  const buckle = new THREE.Mesh(trackGeo(roundedBox(2.1 * PX, 1.8 * PX, 0.45 * PX, PX * 0.08)), brassMat);
  buckle.position.set(0, 1.25 * PX, 2.26 * PX);
  torsoPivot.add(buckle);
  const beltPouch = new THREE.Mesh(trackGeo(roundedBox(2.2 * PX, 2.3 * PX, 1.15 * PX, PX * 0.1)), backpackMat);
  beltPouch.position.set(3.2 * PX, 0.85 * PX, 1.9 * PX);
  torsoPivot.add(beltPouch);
  const pouchClasp = new THREE.Mesh(trackGeo(roundedBox(0.55 * PX, 0.55 * PX, 0.25 * PX, PX * 0.04)), brassMat);
  pouchClasp.position.set(3.2 * PX, 1.1 * PX, 2.52 * PX);
  torsoPivot.add(pouchClasp);

  // --- KNIGHT ARMOR: 3-TIER VARIED-THICKNESS CASCADING LAMELLA & FILIGREE ---
  const knightTorsoArmorGroup = new THREE.Group();
  knightTorsoArmorGroup.name = 'KnightTorsoArmor';
  torsoPivot.add(knightTorsoArmorGroup);

  // 1. Pleated 2-Tier Gorget Collar + Floating Animated Gem Clasp Fin
  const gorgetGroup = new THREE.Group();
  gorgetGroup.name = 'ArmorGorget';
  knightTorsoArmorGroup.add(gorgetGroup);

  const gorgetFrontLower = createThickLame({
    w: 9.4 * PX,
    h: 1.95 * PX,
    thickness: 0.42 * PX,
    backMat: gorgetSteelMat,
    faceMat: gorgetSheetMat,
    renderOrder: 4,
  });
  gorgetFrontLower.position.set(0, 11.15 * PX, 2.38 * PX);
  gorgetFrontLower.rotation.x = -0.1;
  gorgetGroup.add(gorgetFrontLower);
  addSheetGlintOverlay(gorgetFrontLower, 9.4 * PX, 1.95 * PX, 0.28 * PX);

  const gorgetFrontUpper = createThickLame({
    w: 8.6 * PX,
    h: 1.55 * PX,
    thickness: 0.24 * PX,
    backMat: gorgetGoldMat,
    faceMat: gorgetSheetMat,
    renderOrder: 5,
  });
  gorgetFrontUpper.position.set(0, 11.82 * PX, 2.58 * PX);
  gorgetFrontUpper.rotation.x = -0.18;
  gorgetGroup.add(gorgetFrontUpper);

  const gorgetBackLower = createThickLame({
    w: 9.4 * PX,
    h: 1.95 * PX,
    thickness: 0.4 * PX,
    backMat: gorgetSteelMat,
    faceMat: gorgetSheetMat,
    renderOrder: 4,
  });
  gorgetBackLower.position.set(0, 11.15 * PX, -2.38 * PX);
  gorgetBackLower.rotation.y = Math.PI;
  gorgetBackLower.rotation.x = -0.1;
  gorgetGroup.add(gorgetBackLower);

  const gorgetBackUpper = createThickLame({
    w: 8.6 * PX,
    h: 1.55 * PX,
    thickness: 0.22 * PX,
    backMat: gorgetGoldMat,
    faceMat: gorgetSheetMat,
    renderOrder: 5,
  });
  gorgetBackUpper.position.set(0, 11.82 * PX, -2.56 * PX);
  gorgetBackUpper.rotation.y = Math.PI;
  gorgetBackUpper.rotation.x = -0.18;
  gorgetGroup.add(gorgetBackUpper);

  const gorgetSideL = createThickLame({
    w: 5.2 * PX,
    h: 2.1 * PX,
    thickness: 0.28 * PX,
    backMat: gorgetSteelMat,
    faceMat: gorgetSheetMat,
    renderOrder: 4,
  });
  gorgetSideL.position.set(4.48 * PX, 11.35 * PX, 0);
  gorgetSideL.rotation.y = Math.PI / 2;
  gorgetSideL.rotation.x = -0.12;
  gorgetGroup.add(gorgetSideL);

  const gorgetSideR = gorgetSideL.clone();
  gorgetSideR.position.set(-4.48 * PX, 11.35 * PX, 0);
  gorgetSideR.rotation.y = -Math.PI / 2;
  gorgetSideR.rotation.x = -0.12;
  gorgetGroup.add(gorgetSideR);

  // Floating animated gold diamond gorget clasp
  const gorgetClasp = new THREE.Mesh(
    trackGeo(roundedBox(1.15 * PX, 1.15 * PX, 0.22 * PX, PX * 0.04, 1)),
    gorgetGoldMat,
  );
  gorgetClasp.position.set(0, 11.5 * PX, 2.98 * PX);
  gorgetClasp.rotation.z = Math.PI / 4;
  gorgetGroup.add(gorgetClasp);

  tagInspectable(gorgetGroup, 'armor_gorget', inspectables);
  registerExplodable(gorgetGroup, 0, 0.08, 0.28);

  // 2. Varied-Thickness Tiered Cuirass + Ornate Floating Filigree Plastron + Back Wing Fins
  const cuirassGroup = new THREE.Group();
  cuirassGroup.name = 'ArmorCuirass';
  knightTorsoArmorGroup.add(cuirassGroup);

  const frontPlateGroup = new THREE.Group();
  cuirassGroup.add(frontPlateGroup);

  // Tier 1: Heavy Forged Core Breastplate (0.44 * PX thick, cleanly recessed behind lames)
  const frontCore = createThickLame({
    w: 9.0 * PX,
    h: 8.6 * PX,
    thickness: 0.44 * PX,
    backMat: cuirassSteelMat,
    faceMat: cuirassFrontSheetMat,
    backScaleX: 0.95,
    backScaleY: 0.94,
    renderOrder: 3,
  });
  frontCore.position.set(0, 7.1 * PX, 2.3 * PX);
  frontPlateGroup.add(frontCore);
  addSheetGlintOverlay(frontCore, 9.0 * PX, 8.6 * PX, 0.3 * PX);

  // Tier 2: 3 Cascading Tilted Scalloped Chest-to-Waist Lames (0.38 -> 0.28 -> 0.18 * PX)
  const chestLameSpecs = [
    { y: 10.65, z: 2.58, w: 9.35, h: 2.85, thick: 0.38, tilt: -0.14 },
    { y: 8.15, z: 2.66, w: 8.95, h: 2.7, thick: 0.28, tilt: -0.11 },
    { y: 5.75, z: 2.74, w: 8.35, h: 2.55, thick: 0.18, tilt: -0.08 },
  ];
  const chestLames: THREE.Group[] = [];
  for (const spec of chestLameSpecs) {
    const lame = createThickLame({
      w: spec.w * PX,
      h: spec.h * PX,
      thickness: spec.thick * PX,
      backMat: cuirassTrimSteelMat,
      faceMat: cuirassLameMat,
      anchorTop: true,
      renderOrder: 4,
    });
    lame.position.set(0, spec.y * PX, spec.z * PX);
    lame.rotation.x = spec.tilt;
    frontPlateGroup.add(lame);
    chestLames.push(lame);
  }

  // Tier 3: Floating Ornate Alpha-Cutout Filigree Plastron Crest (hovers with breathing!)
  const filigreePlastron = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.2 * PX, 7.4 * PX)),
    filigreePlastronMat,
  );
  filigreePlastron.position.set(0, 7.75 * PX, 3.26 * PX);
  filigreePlastron.renderOrder = 6;
  filigreePlastron.castShadow = false;
  frontPlateGroup.add(filigreePlastron);

  // Twin angled gilded collarbone chevron fins proud of upper chest lame
  const chevronFinGeo = trackGeo(roundedBox(2.65 * PX, 0.56 * PX, 0.28 * PX, PX * 0.05, 1));
  const chestChevronL = new THREE.Mesh(chevronFinGeo, cuirassGoldMat);
  chestChevronL.position.set(2.55 * PX, 10.18 * PX, 3.12 * PX);
  chestChevronL.rotation.z = 0.28;
  frontPlateGroup.add(chestChevronL);
  const chestChevronR = new THREE.Mesh(chevronFinGeo, cuirassGoldMat);
  chestChevronR.position.set(-2.55 * PX, 10.18 * PX, 3.12 * PX);
  chestChevronR.rotation.z = -0.28;
  frontPlateGroup.add(chestChevronR);

  // Crisp beveled gold waist band framing lower breastplate
  const waistFrameF = new THREE.Mesh(
    trackGeo(roundedBox(9.35 * PX, 0.62 * PX, 0.5 * PX, PX * 0.08, 1)),
    cuirassGoldMat,
  );
  waistFrameF.position.set(0, 2.9 * PX, 2.58 * PX);
  frontPlateGroup.add(waistFrameF);

  // Back Plate Group
  const backPlateGroup = new THREE.Group();
  cuirassGroup.add(backPlateGroup);

  const backCore = createThickLame({
    w: 9.0 * PX,
    h: 8.6 * PX,
    thickness: 0.44 * PX,
    backMat: cuirassSteelMat,
    faceMat: cuirassBackSheetMat,
    backScaleX: 0.95,
    backScaleY: 0.94,
    renderOrder: 3,
  });
  backCore.position.set(0, 7.1 * PX, -2.3 * PX);
  backCore.rotation.y = Math.PI;
  backPlateGroup.add(backCore);
  addSheetGlintOverlay(backCore, 9.0 * PX, 8.6 * PX, 0.3 * PX);

  // 3 Cascading Spine Scale Lames stepping down the back (0.36 -> 0.26 -> 0.18 * PX)
  const spineLameSpecs = [
    { y: 10.55, z: -2.58, w: 9.1, h: 2.75, thick: 0.36, tilt: -0.14 },
    { y: 8.05, z: -2.66, w: 8.5, h: 2.6, thick: 0.26, tilt: -0.11 },
    { y: 5.7, z: -2.72, w: 7.9, h: 2.45, thick: 0.18, tilt: -0.08 },
  ];
  for (const spec of spineLameSpecs) {
    const lame = createThickLame({
      w: spec.w * PX,
      h: spec.h * PX,
      thickness: spec.thick * PX,
      backMat: cuirassTrimSteelMat,
      faceMat: cuirassLameMat,
      anchorTop: true,
      renderOrder: 4,
    });
    lame.position.set(0, spec.y * PX, spec.z * PX);
    lame.rotation.y = Math.PI;
    lame.rotation.x = spec.tilt;
    backPlateGroup.add(lame);
  }

  // Twin Articulated Floating Back-Wing Vanes (symmetrical outward V-shape framing shoulders!)
  const baseWingGeo = trackGeo(new THREE.PlaneGeometry(5.6 * PX, 8.1 * PX));
  baseWingGeo.translate(2.55 * PX, 0.55 * PX, 0);
  const makeBackWing = (sideX: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(sideX * 2.55 * PX, 8.95 * PX, -2.96 * PX);
    const wingHolder = new THREE.Group();
    wingHolder.scale.x = sideX;

    const wingOuter = new THREE.Mesh(baseWingGeo, backWingFinMat);
    wingOuter.renderOrder = 6;
    wingOuter.castShadow = false;
    wingHolder.add(wingOuter);

    // Thin offset twin-vane parallax sheet for dimensional silhouette
    const wingInner = new THREE.Mesh(baseWingGeo, backWingFinMat);
    wingInner.position.set(-0.35 * PX, -0.45 * PX, -0.26 * PX);
    wingInner.scale.set(0.82, 0.82, 1);
    wingInner.renderOrder = 5;
    wingInner.castShadow = false;
    wingHolder.add(wingInner);

    pivot.add(wingHolder);
    pivot.rotation.y = sideX * 0.42;
    pivot.rotation.z = sideX * -0.18;
    backPlateGroup.add(pivot);
    return pivot;
  };
  const backWingLPivot = makeBackWing(1);
  const backWingRPivot = makeBackWing(-1);

  const waistFrameB = new THREE.Mesh(
    trackGeo(roundedBox(9.2 * PX, 0.6 * PX, 0.48 * PX, PX * 0.08, 1)),
    cuirassGoldMat,
  );
  waistFrameB.position.set(0, 2.9 * PX, -2.5 * PX);
  backPlateGroup.add(waistFrameB);

  // Overlapping Cascading Side Rib Scale Lames (3 angled tiers per flank)
  const buildFlankScales = (sideX: number): THREE.Group => {
    const flankGroup = new THREE.Group();
    flankGroup.position.set(sideX * 4.32 * PX, 7.0 * PX, 0);
    const tierSpecs = [
      { y: 3.15, w: 5.35, h: 2.75, thick: 0.32, tilt: -0.15 },
      { y: 0.75, w: 5.15, h: 2.65, thick: 0.24, tilt: -0.12 },
      { y: -1.55, w: 4.85, h: 2.45, thick: 0.16, tilt: -0.09 },
    ];
    for (const s of tierSpecs) {
      const lame = createThickLame({
        w: s.w * PX,
        h: s.h * PX,
        thickness: s.thick * PX,
        backMat: cuirassTrimSteelMat,
        faceMat: cuirassLameMat,
        anchorTop: true,
        renderOrder: 3,
      });
      lame.position.set(0, s.y * PX, 0);
      lame.rotation.y = sideX > 0 ? Math.PI / 2 : -Math.PI / 2;
      lame.rotation.x = s.tilt;
      flankGroup.add(lame);
    }
    return flankGroup;
  };
  const flankL = buildFlankScales(1);
  const flankR = buildFlankScales(-1);
  cuirassGroup.add(flankL, flankR);

  // Beveled shoulder strap fins linking front & back
  const strapFinGeo = trackGeo(roundedBox(1.5 * PX, 0.38 * PX, 5.55 * PX, PX * 0.06, 1));
  const chestStrapL = new THREE.Mesh(strapFinGeo, cuirassGoldMat);
  chestStrapL.position.set(3.2 * PX, 11.78 * PX, 0);
  cuirassGroup.add(chestStrapL);
  const chestStrapR = new THREE.Mesh(strapFinGeo, cuirassGoldMat);
  chestStrapR.position.set(-3.2 * PX, 11.78 * PX, 0);
  cuirassGroup.add(chestStrapR);

  tagInspectable(cuirassGroup, 'armor_cuirass', inspectables);
  registerExplodable(frontPlateGroup, 0, 0.04, 0.58);
  registerExplodable(backPlateGroup, 0, 0.04, -0.58);
  registerExplodable(flankL, 0.44, 0.0, 0);
  registerExplodable(flankR, -0.44, 0.0, 0);

  // 3. 4× Articulated 3-Tier Cascading Shingled Waist Tassets (varied thickness + staggered ripple!)
  const tassetsRoot = new THREE.Group();
  tassetsRoot.name = 'ArmorTassets';
  tassetsRoot.position.set(0, 2.55 * PX, 0);
  knightTorsoArmorGroup.add(tassetsRoot);

  const makeTassetPlate = (w: number, h: number, px: number, py: number, pz: number, rotY = 0) => {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz);
    pivot.rotation.y = rotY;
    tassetsRoot.add(pivot);

    // Top thick forged lame (0.40 * PX)
    const topLame = createThickLame({
      w,
      h: h * 0.48,
      thickness: 0.4 * PX,
      backMat: tassetSteelMat,
      faceMat: tassetSheetMat,
      anchorTop: true,
      renderOrder: 4,
    });
    topLame.rotation.x = -0.06;
    pivot.add(topLame);
    addSheetGlintOverlay(topLame, w, h * 0.48, 0.25 * PX);

    // Lower hinge pivot for staggered wave lag
    const lowerPivot = new THREE.Group();
    lowerPivot.position.set(0, -h * 0.36, 0.08 * PX);
    pivot.add(lowerPivot);

    // Mid cascading lame (0.28 * PX)
    const midLame = createThickLame({
      w: w * 0.96,
      h: h * 0.46,
      thickness: 0.28 * PX,
      backMat: tassetGoldMat,
      faceMat: tassetSheetMat,
      anchorTop: true,
      renderOrder: 5,
    });
    midLame.rotation.x = -0.11;
    lowerPivot.add(midLame);

    // Bottom wafer-thin scalloped fin (0.16 * PX)
    const botLame = createThickLame({
      w: w * 0.9,
      h: h * 0.42,
      thickness: 0.16 * PX,
      backMat: tassetSteelMat,
      faceMat: tassetSheetMat,
      anchorTop: true,
      renderOrder: 6,
    });
    botLame.position.set(0, -h * 0.32, 0.09 * PX);
    botLame.rotation.x = -0.16;
    lowerPivot.add(botLame);

    return { pivot, lowerPivot };
  };

  const tassetFL = makeTassetPlate(4.2 * PX, 4.15 * PX, 2.25 * PX, 0, 2.66 * PX, 0);
  const tassetFR = makeTassetPlate(4.2 * PX, 4.15 * PX, -2.25 * PX, 0, 2.66 * PX, 0);
  const tassetBL = makeTassetPlate(4.2 * PX, 3.95 * PX, 2.25 * PX, 0, -2.58 * PX, Math.PI);
  const tassetBR = makeTassetPlate(4.2 * PX, 3.95 * PX, -2.25 * PX, 0, -2.58 * PX, Math.PI);
  const tassetFrontL = tassetFL.pivot;
  const tassetFrontR = tassetFR.pivot;
  const tassetBackL = tassetBL.pivot;
  const tassetBackR = tassetBR.pivot;

  tagInspectable(tassetsRoot, 'armor_tassets', inspectables);
  registerExplodable(tassetsRoot, 0, -0.18, 0);
  registerExplodable(tassetFrontL, 0.16, 0, 0.34);
  registerExplodable(tassetFrontR, -0.16, 0, 0.34);
  registerExplodable(tassetBackL, 0.16, 0, -0.34);
  registerExplodable(tassetBackR, -0.16, 0, -0.34);

  // --- MULTI-BONE THIN PIXELATED FABRIC LAYER (Real bone chains + collision deflection!) ---
  interface BoneVisualNode {
    joint: THREE.Mesh;
    rod: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
  }

  interface AnimatedClothPanel {
    id: string;
    mesh: THREE.Mesh;
    geo: THREE.PlaneGeometry;
    basePositions: Float32Array;
    height: number;
    phase: number;
    ampScale: number;
    mode: 'tabard' | 'flap' | 'ribbon';
    chain: ClothBoneChain;
    pivot: THREE.Group;
    boneVisuals: BoneVisualNode[];
  }
  const clothPanels: AnimatedClothPanel[] = [];

  const boneJointGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
  const boneRodGeo = trackGeo(new THREE.BoxGeometry(0.014, 1, 0.014));
  boneRodGeo.translate(0, -0.5, 0);

  const createBoneVisuals = (parent: THREE.Group, count: number): BoneVisualNode[] => {
    const visuals: BoneVisualNode[] = [];
    for (let i = 0; i < count; i++) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x56d4ff,
          depthTest: false,
          transparent: true,
          opacity: 0.92,
        }),
      );
      const joint = new THREE.Mesh(boneJointGeo, mat);
      joint.renderOrder = 20;
      joint.castShadow = false;
      joint.receiveShadow = false;
      joint.raycast = () => {};
      const rod = new THREE.Mesh(boneRodGeo, mat);
      rod.renderOrder = 19;
      rod.castShadow = false;
      rod.receiveShadow = false;
      rod.raycast = () => {};
      parent.add(joint);
      parent.add(rod);
      visuals.push({ joint, rod, mat });
    }
    return visuals;
  };

  const createClothPanel = (
    id: string,
    w: number,
    h: number,
    segX: number,
    segY: number,
    mat: THREE.MeshStandardMaterial,
    phase: number,
    ampScale: number,
    mode: 'tabard' | 'flap' | 'ribbon',
    pivot: THREE.Group,
    boneCount: number,
    restX: number,
    minX: number,
    maxX: number,
  ): AnimatedClothPanel => {
    const geo = trackGeo(new THREE.PlaneGeometry(w, h, segX, segY));
    geo.translate(0, -h * 0.5, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const basePositions = new Float32Array(pos.array as Float32Array);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 6;
    pivot.add(mesh);

    const debugParent = new THREE.Group();
    pivot.add(debugParent);
    const boneVisuals = createBoneVisuals(debugParent, boneCount);

    const chain = createClothChain(id, boneCount, h / boneCount, restX, minX, maxX, 0.52);
    const panel: AnimatedClothPanel = {
      id,
      mesh,
      geo,
      basePositions,
      height: h,
      phase,
      ampScale,
      mode,
      chain,
      pivot,
      boneVisuals,
    };
    clothPanels.push(panel);
    return panel;
  };

  const fabricRoot = new THREE.Group();
  fabricRoot.name = 'PixelFabricLayer';
  torsoPivot.add(fabricRoot);

  // 1. Front Waist Tabard (3-bone chain colliding with advancing thighs & knees!)
  const fabricFrontPivot = new THREE.Group();
  fabricFrontPivot.name = 'FabricFrontTabard';
  fabricFrontPivot.position.set(0, 2.75 * PX, 3.16 * PX);
  fabricRoot.add(fabricFrontPivot);
  const frontPanel = createClothPanel(
    'front',
    5.8 * PX,
    8.8 * PX,
    5,
    10,
    fabricFrontMat,
    0.0,
    1.0,
    'tabard',
    fabricFrontPivot,
    3,
    0.05,
    -0.25,
    1.42,
  );

  // 2. Back Waist Tabard (3-bone chain colliding with retreating thighs & calves!)
  const fabricBackPivot = new THREE.Group();
  fabricBackPivot.name = 'FabricBackTabard';
  fabricBackPivot.position.set(0, 2.75 * PX, -3.16 * PX);
  fabricRoot.add(fabricBackPivot);
  const backPanel = createClothPanel(
    'back',
    5.8 * PX,
    9.6 * PX,
    5,
    10,
    fabricBackMat,
    1.4,
    1.12,
    'tabard',
    fabricBackPivot,
    3,
    0.1,
    -0.2,
    1.45,
  );

  // 3. Left & Right Hip Pennant Flaps (2-bone chains reacting to side leg & arm swings!)
  const fabricHipLPivot = new THREE.Group();
  fabricHipLPivot.name = 'FabricHipLeft';
  fabricHipLPivot.position.set(4.68 * PX, 2.85 * PX, 0.05 * PX);
  fabricHipLPivot.rotation.y = Math.PI / 2;
  fabricRoot.add(fabricHipLPivot);
  const hipLPanel = createClothPanel(
    'hipL',
    3.9 * PX,
    7.2 * PX,
    4,
    8,
    fabricFlapMat,
    0.7,
    1.15,
    'flap',
    fabricHipLPivot,
    2,
    0.08,
    -0.18,
    1.18,
  );

  const fabricHipRPivot = new THREE.Group();
  fabricHipRPivot.name = 'FabricHipRight';
  fabricHipRPivot.position.set(-4.68 * PX, 2.85 * PX, 0.05 * PX);
  fabricHipRPivot.rotation.y = -Math.PI / 2;
  fabricRoot.add(fabricHipRPivot);
  const hipRPanel = createClothPanel(
    'hipR',
    3.9 * PX,
    7.2 * PX,
    4,
    8,
    fabricFlapMat,
    2.1,
    1.15,
    'flap',
    fabricHipRPivot,
    2,
    0.08,
    -0.18,
    1.18,
  );

  // 4. Left & Right Shoulder Pennant Ribbons (3-bone wind-blown chains clear of back cuirass!)
  const fabricRibbonLPivot = new THREE.Group();
  fabricRibbonLPivot.name = 'FabricRibbonLeft';
  fabricRibbonLPivot.position.set(2.9 * PX, 11.45 * PX, -3.26 * PX);
  fabricRoot.add(fabricRibbonLPivot);
  const ribbonLPanel = createClothPanel(
    'ribbonL',
    2.6 * PX,
    6.6 * PX,
    3,
    8,
    fabricRibbonMat,
    0.4,
    1.35,
    'ribbon',
    fabricRibbonLPivot,
    3,
    0.26,
    -0.1,
    1.45,
  );

  const fabricRibbonRPivot = new THREE.Group();
  fabricRibbonRPivot.name = 'FabricRibbonRight';
  fabricRibbonRPivot.position.set(-2.9 * PX, 11.45 * PX, -3.26 * PX);
  fabricRoot.add(fabricRibbonRPivot);
  const ribbonRPanel = createClothPanel(
    'ribbonR',
    2.6 * PX,
    6.6 * PX,
    3,
    8,
    fabricRibbonMat,
    2.6,
    1.35,
    'ribbon',
    fabricRibbonRPivot,
    3,
    0.26,
    -0.1,
    1.45,
  );

  // 5. Crisp 2-Tier Tailored Neck Kerchief (upper collar fold + sharp V-kerchief across chest/back!)
  const collarFringeGroup = new THREE.Group();
  collarFringeGroup.name = 'FabricCollarFringe';
  fabricRoot.add(collarFringeGroup);
  const collarFringeGeo = trackGeo(new THREE.PlaneGeometry(8.5 * PX, 2.0 * PX, 6, 3));
  collarFringeGeo.translate(0, -1.0 * PX, 0);
  const collarFringeFront = new THREE.Mesh(collarFringeGeo, fabricCollarMat);
  collarFringeFront.position.set(0, 10.75 * PX, 2.38 * PX);
  collarFringeFront.rotation.x = -0.14;
  collarFringeFront.renderOrder = 6;
  collarFringeGroup.add(collarFringeFront);

  const collarFringeBack = new THREE.Mesh(collarFringeGeo, fabricCollarMat);
  collarFringeBack.position.set(0, 10.75 * PX, -2.35 * PX);
  collarFringeBack.rotation.y = Math.PI;
  collarFringeBack.rotation.x = 0.14;
  collarFringeBack.renderOrder = 6;
  collarFringeGroup.add(collarFringeBack);

  tagInspectable(fabricRoot, 'fabric_drape', inspectables);
  registerExplodable(fabricFrontPivot, 0, -0.06, 0.72);
  registerExplodable(fabricBackPivot, 0, -0.06, -0.72);
  registerExplodable(fabricHipLPivot, 0.62, -0.04, 0);
  registerExplodable(fabricHipRPivot, -0.62, -0.04, 0);
  registerExplodable(fabricRibbonLPivot, 0.36, 0.14, -0.52);
  registerExplodable(fabricRibbonRPivot, -0.36, 0.14, -0.52);
  registerExplodable(collarFringeFront, 0, 0.08, 0.54);
  registerExplodable(collarFringeBack, 0, 0.08, -0.54);

  // Subtle translucent bone collider wireframe material (shown only when Show Bones is ON)
  const colliderMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38d6ff,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
      depthTest: false,
    }),
  );
  const legColliderMeshes: THREE.Mesh[] = [];

  // --- PLEATED NECK BANDANA & SCARF (Explorer mode — 3-tier wrap, folded V-kerchief, sculpted knot & twin tails!) ---
  const scarfGroup = new THREE.Group();
  scarfGroup.name = 'ScarfGroup';
  torsoPivot.add(scarfGroup);

  const scarfRing = new THREE.Mesh(trackGeo(roundedBox(8.68 * PX, 1.25 * PX, 4.92 * PX, PX * 0.14)), scarfMat);
  scarfRing.position.set(0, 11.78 * PX, 0.06 * PX);
  scarfGroup.add(scarfRing);

  // Sculpted front pleated kerchief fold (Tier 2 beveled depth over Explorer chest)
  const scarfFrontPleat = createThickLame({
    w: 8.6 * PX,
    h: 2.25 * PX,
    thickness: 0.24 * PX,
    backMat: scarfMat,
    faceMat: scarfTailMat,
    anchorTop: true,
    renderOrder: 5,
    backScaleX: 0.88,
    backScaleY: 0.72,
  });
  scarfFrontPleat.position.set(0, 11.65 * PX, 2.58 * PX);
  scarfFrontPleat.rotation.x = -0.14;
  scarfGroup.add(scarfFrontPleat);

  const scarfCollarF = createMultiLayerSheet({
    w: 8.85 * PX,
    h: 2.15 * PX,
    layers: 2,
    layerGap: 0.22 * PX,
    coreMat: scarfTailMat,
    outerMat: scarfTailOuterMat,
    anchorTop: true,
    segX: 2,
    segY: 3,
    waveAmp: 0.008,
    waveSpeed: 2.7,
    wavePhase: 0.4,
    renderOrder: 6,
    castShadow: false,
  });
  scarfCollarF.position.set(0, 11.45 * PX, 2.78 * PX);
  scarfCollarF.rotation.x = -0.18;
  scarfGroup.add(scarfCollarF);

  const scarfKnot = new THREE.Mesh(trackGeo(roundedBox(1.85 * PX, 1.55 * PX, 1.05 * PX, PX * 0.16)), scarfMat);
  scarfKnot.position.set(-1.55 * PX, 11.15 * PX, 2.72 * PX);
  scarfKnot.rotation.z = 0.22;
  scarfGroup.add(scarfKnot);

  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(-1.6 * PX, 11.05 * PX, 2.82 * PX);
  scarfGroup.add(scarfTailPivot);

  const scarfTailFront = createMultiLayerSheet({
    w: 3.15 * PX,
    h: 6.1 * PX,
    layers: 2,
    layerGap: 0.22 * PX,
    coreMat: scarfTailMat,
    outerMat: scarfTailOuterMat,
    anchorTop: true,
    segX: 2,
    segY: 4,
    waveAmp: 0.02,
    waveSpeed: 3.4,
    wavePhase: 0.9,
    renderOrder: 7,
    castShadow: false,
  });
  scarfTailFront.position.set(0, 0, 0.24 * PX);
  scarfTailPivot.add(scarfTailFront);

  const scarfTailBack = createMultiLayerSheet({
    w: 3.05 * PX,
    h: 5.3 * PX,
    layers: 2,
    layerGap: 0.22 * PX,
    coreMat: scarfTailMat,
    outerMat: scarfTailOuterMat,
    anchorTop: true,
    segX: 2,
    segY: 4,
    waveAmp: 0.022,
    waveSpeed: 3.2,
    wavePhase: 2.1,
    renderOrder: 7,
    castShadow: false,
  });
  scarfTailBack.position.set(1.2 * PX, 0, -5.35 * PX);
  scarfTailBack.rotation.y = Math.PI;
  scarfTailPivot.add(scarfTailBack);

  tagInspectable(scarfGroup, 'scarf', inspectables);
  registerExplodable(scarfGroup, 0, 0.28, 0.26);

  // --- BACK GEAR: SLIM LAYERED BACKPACK & FLUTTERING BANNER CAPE ---
  const backpackGroup = new THREE.Group();
  backpackGroup.name = 'BackpackGroup';
  torsoPivot.add(backpackGroup);

  const packBody = new THREE.Mesh(trackGeo(roundedBox(6.6 * PX, 7.8 * PX, 1.9 * PX, PX * 0.16)), backpackMat);
  packBody.position.set(0, 6.2 * PX, -2.95 * PX);
  backpackGroup.add(packBody);

  // Layered hanging pixelated flap & tassel sheet over back of pack
  const packFlapSheets = createMultiLayerSheet({
    w: 7.15 * PX,
    h: 5.4 * PX,
    layers: 2,
    layerGap: 0.26 * PX,
    coreMat: packFlapMat,
    anchorTop: true,
    segX: 2,
    segY: 3,
    waveAmp: 0.014,
    waveSpeed: 2.9,
    wavePhase: 1.1,
    renderOrder: 5,
    castShadow: false,
  });
  packFlapSheets.position.set(0, 10.2 * PX, -4.05 * PX);
  packFlapSheets.rotation.y = Math.PI;
  backpackGroup.add(packFlapSheets);

  const packBuckleGeo = trackGeo(roundedBox(0.65 * PX, 0.9 * PX, 0.24 * PX, PX * 0.04));
  const packBuckleL = new THREE.Mesh(packBuckleGeo, brassMat);
  packBuckleL.position.set(1.8 * PX, 7.9 * PX, -4.25 * PX);
  backpackGroup.add(packBuckleL);
  const packBuckleR = new THREE.Mesh(packBuckleGeo, brassMat);
  packBuckleR.position.set(-1.8 * PX, 7.9 * PX, -4.25 * PX);
  backpackGroup.add(packBuckleR);

  const bedroll = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.0 * PX, 1.0 * PX, 7.2 * PX, 12)),
    bedrollMat,
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 10.85 * PX, -3.15 * PX);
  backpackGroup.add(bedroll);

  const strapGeo = trackGeo(roundedBox(1.0 * PX, 9.2 * PX, 0.34 * PX, PX * 0.05));
  const strapL = new THREE.Mesh(strapGeo, backpackStrapMat);
  strapL.position.set(2.45 * PX, 7.45 * PX, 2.34 * PX);
  backpackGroup.add(strapL);
  const strapR = new THREE.Mesh(strapGeo, backpackStrapMat);
  strapR.position.set(-2.45 * PX, 7.45 * PX, 2.34 * PX);
  backpackGroup.add(strapR);

  tagInspectable(backpackGroup, 'back_gear', inspectables);
  registerExplodable(backpackGroup, 0, 0.06, -0.78);

  // Fluttering Multi-Layer Banner Cape (solid shoulder root -> blurred ragged swallow-tail hem!)
  const capePivot = new THREE.Group();
  capePivot.name = 'CapePivot';
  capePivot.position.set(0, 11.45 * PX, -2.95 * PX);
  torsoPivot.add(capePivot);

  const externalBackMount = new THREE.Group();
  externalBackMount.name = 'ExternalBackMount';
  externalBackMount.position.set(0, 6.2 * PX, -3.2 * PX);
  torsoPivot.add(externalBackMount);

  const capeBannerSheets = createMultiLayerSheet({
    w: 9.8 * PX,
    h: 15.8 * PX,
    layers: 3,
    layerGap: 0.16 * PX,
    coreMat: capeBannerMat,
    outerMat: capeBannerOuterMat,
    anchorTop: true,
    segX: 3,
    segY: 6,
    waveAmp: 0.042,
    waveSpeed: 3.1,
    wavePhase: 0.3,
    renderOrder: 6,
    castShadow: false,
  });
  capeBannerSheets.rotation.y = Math.PI;
  capePivot.add(capeBannerSheets);

  const capeLowerPivot = new THREE.Group();
  capeLowerPivot.position.set(0, -7.75 * PX, -0.22 * PX);
  capePivot.add(capeLowerPivot);

  const capeClasp = new THREE.Mesh(trackGeo(roundedBox(2.2 * PX, 0.72 * PX, 0.42 * PX, PX * 0.06)), brassMat);
  capeClasp.position.set(0, -0.15 * PX, -0.28 * PX);
  capePivot.add(capeClasp);

  tagInspectable(capePivot, 'back_gear', inspectables);
  registerExplodable(capePivot, 0, 0.05, -0.82);

  // --- HEAD CORE (8 x 8 x 8 px CUBE-PRINTED HAIR & CARVED STEPPED INWARD EYE SOCKETS) ---
  const headPivot = new THREE.Group();
  headPivot.name = 'HeadPivot';
  headPivot.position.set(0, 12.25 * PX, 0);
  torsoPivot.add(headPivot);

  const makeHeadCubeMat = (tex: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        bumpMap: textures.bump,
        bumpScale: 0.004,
        roughness: 0.86,
        metalness: 0.0,
      }),
    );

  const headCubeFrontMat = makeHeadCubeMat(headCubeTex.front);
  const headCubeBackMat = makeHeadCubeMat(headCubeTex.back);
  const headCubeLeftMat = makeHeadCubeMat(headCubeTex.left);
  const headCubeRightMat = makeHeadCubeMat(headCubeTex.right);
  const headCubeTopMat = makeHeadCubeMat(headCubeTex.top);
  const headCubeBottomMat = makeHeadCubeMat(headCubeTex.bottom);
  const headSocketAoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: headCubeTex.socketAo,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const headSocketRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentTheme.skinShadow),
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const headCubeMats = [
    headCubeFrontMat,
    headCubeBackMat,
    headCubeLeftMat,
    headCubeRightMat,
    headCubeTopMat,
    headCubeBottomMat,
  ];
  registerHighlight('head_core', [...headCubeMats, headSocketAoMat]);

  // Exact pixel-grid UV projection mapping carved front slabs seamlessly into the 8x8x8 head cube faces!
  const applyHeadCubeWorldUvs = (
    geo: THREE.BoxGeometry,
    cxPx: number,
    cyPx: number,
    czPx: number,
  ): THREE.BoxGeometry => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const norm = geo.attributes.normal as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) / PX + cxPx;
      const wy = pos.getY(i) / PX + cyPx;
      const wz = pos.getZ(i) / PX + czPx;
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      if (nz > 0.5) {
        uv.setXY(i, clamp((wx + 4) / 8, 0, 1), clamp(wy / 8, 0, 1));
      } else if (nz < -0.5) {
        uv.setXY(i, clamp((4 - wx) / 8, 0, 1), clamp(wy / 8, 0, 1));
      } else if (nx > 0.5) {
        uv.setXY(i, clamp((4 - wz) / 8, 0, 1), clamp(wy / 8, 0, 1));
      } else if (nx < -0.5) {
        uv.setXY(i, clamp((wz + 4) / 8, 0, 1), clamp(wy / 8, 0, 1));
      } else if (ny > 0.5) {
        uv.setXY(i, clamp((wx + 4) / 8, 0, 1), clamp((4 - wz) / 8, 0, 1));
      } else {
        uv.setXY(i, clamp((wx + 4) / 8, 0, 1), clamp((wz + 4) / 8, 0, 1));
      }
    }
    uv.needsUpdate = true;
    return geo;
  };

  const headCoreGroup = new THREE.Group();
  headCoreGroup.name = 'HeadCoreGroup';
  headPivot.add(headCoreGroup);

  // Gentle shallow skull core backing behind carved 0.22 px eye wells (z = -4.0 -> +3.78 * PX)
  const skullBackCore = new THREE.Mesh(
    trackGeo(applyHeadCubeWorldUvs(new THREE.BoxGeometry(8 * PX, 8 * PX, 7.78 * PX), 0, 4, -0.11)),
    [
      headCubeLeftMat,
      headCubeRightMat,
      headCubeTopMat,
      headCubeBottomMat,
      headSocketAoMat,
      headCubeBackMat,
    ],
  );
  skullBackCore.position.set(0, 4 * PX, -0.11 * PX);
  headCoreGroup.add(skullBackCore);

  // Carved front skull slabs framing Left & Right tall 2.08 x 2.40 px eye openings (x = ±[0.98..3.06], y = [1.75..4.15])
  const foreheadSlab = new THREE.Mesh(
    trackGeo(applyHeadCubeWorldUvs(new THREE.BoxGeometry(8 * PX, 3.85 * PX, 0.22 * PX), 0, 6.075, 3.89)),
    [headCubeLeftMat, headCubeRightMat, headCubeTopMat, headSocketAoMat, headCubeFrontMat, headSocketAoMat],
  );
  foreheadSlab.position.set(0, 6.075 * PX, 3.89 * PX);
  headCoreGroup.add(foreheadSlab);

  const chinSlab = new THREE.Mesh(
    trackGeo(applyHeadCubeWorldUvs(new THREE.BoxGeometry(8 * PX, 1.75 * PX, 0.22 * PX), 0, 0.875, 3.89)),
    [headCubeLeftMat, headCubeRightMat, headSocketRimMat, headCubeBottomMat, headCubeFrontMat, headSocketRimMat],
  );
  chinSlab.position.set(0, 0.875 * PX, 3.89 * PX);
  headCoreGroup.add(chinSlab);

  const bridgeSlab = new THREE.Mesh(
    trackGeo(applyHeadCubeWorldUvs(new THREE.BoxGeometry(1.96 * PX, 2.4 * PX, 0.22 * PX), 0, 2.95, 3.89)),
    [headSocketRimMat, headSocketRimMat, headSocketAoMat, headSocketRimMat, headCubeFrontMat, headSocketRimMat],
  );
  bridgeSlab.position.set(0, 2.95 * PX, 3.89 * PX);
  headCoreGroup.add(bridgeSlab);

  const templeSlabL = new THREE.Mesh(
    trackGeo(applyHeadCubeWorldUvs(new THREE.BoxGeometry(0.94 * PX, 2.4 * PX, 0.22 * PX), 3.53, 2.95, 3.89)),
    [headCubeLeftMat, headSocketRimMat, headSocketAoMat, headSocketRimMat, headCubeFrontMat, headSocketRimMat],
  );
  templeSlabL.position.set(3.53 * PX, 2.95 * PX, 3.89 * PX);
  headCoreGroup.add(templeSlabL);

  const templeSlabR = new THREE.Mesh(
    trackGeo(applyHeadCubeWorldUvs(new THREE.BoxGeometry(0.94 * PX, 2.4 * PX, 0.22 * PX), -3.53, 2.95, 3.89)),
    [headSocketRimMat, headCubeRightMat, headSocketAoMat, headSocketRimMat, headCubeFrontMat, headSocketRimMat],
  );
  templeSlabR.position.set(-3.53 * PX, 2.95 * PX, 3.89 * PX);
  headCoreGroup.add(templeSlabR);

  // Soft shallow inward beveled socket rim (0.18 px inset — gentle contour without deep dark pit!)
  const buildEyeBevelSocket = (sideX: number): void => {
    const bevelGroup = new THREE.Group();
    bevelGroup.position.set(sideX * 2.02 * PX, 2.95 * PX, 0);

    const rimH = trackGeo(new THREE.BoxGeometry(2.12 * PX, 0.12 * PX, 0.1 * PX));
    const rimV = trackGeo(new THREE.BoxGeometry(0.12 * PX, 2.18 * PX, 0.1 * PX));
    const rimTop = new THREE.Mesh(rimH, headSocketAoMat);
    rimTop.position.set(0, 1.16 * PX, 3.94 * PX);
    const rimBot = new THREE.Mesh(rimH, headSocketRimMat);
    rimBot.position.set(0, -1.16 * PX, 3.94 * PX);
    const rimIn = new THREE.Mesh(rimV, headSocketRimMat);
    rimIn.position.set(-sideX * 1.0 * PX, 0, 3.94 * PX);
    const rimOut = new THREE.Mesh(rimV, headSocketRimMat);
    rimOut.position.set(sideX * 1.0 * PX, 0, 3.94 * PX);

    bevelGroup.add(rimTop, rimBot, rimIn, rimOut);
    headCoreGroup.add(bevelGroup);
  };
  buildEyeBevelSocket(1);
  buildEyeBevelSocket(-1);

  tagInspectable(headCoreGroup, 'head_core', inspectables);

  // Seamless bare-skin head shown when Hairstyle (hair + eyebrows + eyes) is unequipped
  const bareHeadMesh = new THREE.Mesh(
    trackGeo(roundedBox(8 * PX, 8 * PX, 8 * PX, PX * 0.14)),
    skinMat,
  );
  bareHeadMesh.name = 'BareHeadCore';
  bareHeadMesh.position.set(0, 4 * PX, 0);
  bareHeadMesh.visible = false;
  headPivot.add(bareHeadMesh);
  tagInspectable(bareHeadMesh, 'head_core', inspectables);

  // Whole-Head & Full-Face Visible 2nd-Skin Overlay (clears eyes/nose for accurate part clicks!)
  const headSecondSkinGroup = new THREE.Group();
  headSecondSkinGroup.name = 'HeadSecondSkin';
  headPivot.add(headSecondSkinGroup);

  const headSideGeo = trackGeo(new THREE.PlaneGeometry(8.24 * PX, 8.24 * PX));
  const headSkinSideL = new THREE.Mesh(headSideGeo, headSideLSkinMat);
  headSkinSideL.position.set(4.12 * PX, 4 * PX, 0);
  headSkinSideL.rotation.y = Math.PI / 2;
  headSkinSideL.renderOrder = 2;
  headSecondSkinGroup.add(headSkinSideL);

  const headSkinSideR = new THREE.Mesh(headSideGeo, headSideRSkinMat);
  headSkinSideR.position.set(-4.12 * PX, 4 * PX, 0);
  headSkinSideR.rotation.y = -Math.PI / 2;
  headSkinSideR.renderOrder = 2;
  headSecondSkinGroup.add(headSkinSideR);

  const makeFaceUvPlane = (
    xPx: number,
    yPx: number,
    wPx: number,
    hPx: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
  ): THREE.Mesh => {
    const geo = trackGeo(new THREE.PlaneGeometry(wPx * PX, hPx * PX));
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    uv.setXY(0, u0, v1);
    uv.setXY(1, u1, v1);
    uv.setXY(2, u0, v0);
    uv.setXY(3, u1, v0);
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, headFrontSkinMat);
    mesh.position.set(xPx * PX, yPx * PX, 4.07 * PX);
    mesh.renderOrder = 2;
    mesh.castShadow = false;
    return mesh;
  };
  headSecondSkinGroup.add(
    makeFaceUvPlane(0, 6.665, 8.26, 2.93, 0, 5.2 / 8, 1, 1),
    makeFaceUvPlane(0, 0.86, 8.26, 1.72, 0, 0, 1, 1.72 / 8),
    makeFaceUvPlane(3.605, 3.46, 1.05, 3.48, (3.08 + 4) / 8, 1.72 / 8, 1, 5.2 / 8),
    makeFaceUvPlane(-3.605, 3.46, 1.05, 3.48, 0, 1.72 / 8, (-3.08 + 4) / 8, 5.2 / 8),
    makeFaceUvPlane(0, 3.8, 1.88, 2.8, (-0.94 + 4) / 8, 2.4 / 8, (0.94 + 4) / 8, 5.2 / 8),
  );

  const headSkinBack = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(8.24 * PX, 3.2 * PX)),
    headBackSkinMat,
  );
  headSkinBack.position.set(0, 1.6 * PX, -4.12 * PX);
  headSkinBack.rotation.y = Math.PI;
  headSkinBack.renderOrder = 2;
  headSecondSkinGroup.add(headSkinBack);

  tagInspectable(headSecondSkinGroup, 'skin_overlay', inspectables);
  registerExplodable(headSecondSkinGroup, 0, 0.05, 0);

  // --- RECESSED CURVED-SOCKET ANIMATED FACE RIG (Nested eyes inside carved cavity + flush brows/nose/mouth) ---
  const socketRecessMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x241612,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const lashInkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x1a1210,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    }),
  );
  const eyelidSkinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.skin,
      bumpMap: textures.bump,
      bumpScale: 0.002,
      roughness: 0.84,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    }),
  );
  const noseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.noseFlush,
      transparent: true,
      alphaTest: 0.2,
      roughness: 0.84,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const browLayerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: defaultBrowFrameTextures[0] ?? headCubeTex.browLayer,
      transparent: true,
      alphaTest: 0.05,
      depthWrite: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );
  registerHighlight('eyes', [eyeIrisTexMat, eyeScleraMat]);
  registerHighlight('eyebrows', [browLayerMat]);
  registerHighlight('nose', [noseMat]);

  // Subtle flush bridge tone (zero protruding nose & zero mouth!)
  const nosePivot = new THREE.Group();
  nosePivot.name = 'NosePivot';
  nosePivot.position.set(0, 2.2 * PX, 4.006 * PX);
  headPivot.add(nosePivot);

  const noseMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.0 * PX, 0.88 * PX)), noseMat);
  noseMesh.renderOrder = 3;
  nosePivot.add(noseMesh);

  tagInspectable(nosePivot, 'nose', inspectables);

  const cheekGeo = trackGeo(new THREE.PlaneGeometry(1.35 * PX, 0.68 * PX));
  const cheekL = new THREE.Mesh(cheekGeo, skinBlushMat);
  cheekL.position.set(2.9 * PX, 1.48 * PX, 4.004 * PX);
  cheekL.renderOrder = 1;
  headPivot.add(cheekL);
  const cheekR = new THREE.Mesh(cheekGeo, skinBlushMat);
  cheekR.position.set(-2.9 * PX, 1.48 * PX, 4.004 * PX);
  cheekR.renderOrder = 1;
  headPivot.add(cheekR);

  // Tall Recessed Steampunk Figura Eyes + Separate Raised 3D Espresso Brow Layer
  interface EyeRig {
    sideX: number;
    eyeGroup: THREE.Group;
    sclera: THREE.Mesh;
    irisGroup: THREE.Group;
    irisMesh: THREE.Mesh;
    catchlightSpark: THREE.Mesh;
    upperLid: THREE.Mesh;
    lowerLid: THREE.Mesh;
    lashInk: THREE.Mesh;
    browPivot: THREE.Group;
    browMesh: THREE.Mesh;
    baseBrowX: number;
    baseBrowY: number;
    baseBrowZ: number;
    baseBrowRotZ: number;
  }

  const createEyeRig = (sideX: number): EyeRig => {
    // Gently recessed 0.20 px inside the shallow carved eye aperture (world head y = 2.95 * PX, z = 3.80 * PX)
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(sideX * 2.02 * PX, 2.95 * PX, 3.8 * PX);
    headPivot.add(eyeGroup);

    // Layer 0: Soft socket shadow backing
    const socket = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.04 * PX, 2.34 * PX)),
      socketRecessMat,
    );
    socket.position.set(0, 0, 0.01 * PX);
    socket.renderOrder = 2;
    eyeGroup.add(socket);

    // Layer 1: Tall ice-white sclera plane
    const sclera = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.04 * PX, 2.34 * PX)),
      eyeScleraMat,
    );
    sclera.scale.x = sideX;
    sclera.position.set(0, 0, 0.04 * PX);
    sclera.renderOrder = 3;
    eyeGroup.add(sclera);

    // Layer 2: Bigger expressive iris & bold dark pupil + gloss catchlight
    const irisGroup = new THREE.Group();
    irisGroup.position.set(-sideX * 0.16 * PX, 0, 0.08 * PX);
    eyeGroup.add(irisGroup);

    const irisMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.48 * PX, 2.12 * PX)),
      eyeIrisTexMat,
    );
    irisMesh.scale.x = sideX;
    irisMesh.renderOrder = 4;
    irisGroup.add(irisMesh);

    const catchlightSpark = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.18 * PX, 0.18 * PX)),
      catchlightMat,
    );
    catchlightSpark.position.set(sideX * 0.26 * PX, 0.48 * PX, 0.03 * PX);
    catchlightSpark.renderOrder = 5;
    irisGroup.add(catchlightSpark);

    // Layer 3: Animated eyelid shutter & lash ink
    const upperLid = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.04 * PX, 2.34 * PX)),
      eyelidSkinMat,
    );
    upperLid.position.set(0, 1.13 * PX, 0.15 * PX);
    upperLid.scale.set(1, 0.03, 1);
    upperLid.renderOrder = 7;
    eyeGroup.add(upperLid);

    const lashInk = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.04 * PX, 0.22 * PX)),
      lashInkMat,
    );
    lashInk.position.set(0, 1.13 * PX, 0.17 * PX);
    lashInk.renderOrder = 8;
    eyeGroup.add(lashInk);

    const lowerLid = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.04 * PX, 0.78 * PX)),
      eyelidSkinMat,
    );
    lowerLid.position.set(0, -1.1 * PX, 0.15 * PX);
    lowerLid.scale.set(1, 0.04, 1);
    lowerLid.renderOrder = 7;
    eyeGroup.add(lowerLid);

    tagInspectable(eyeGroup, 'eyes', inspectables);

    // Paper-Thin Painted Sculpted Eyebrow Sheet (hugs face cleanly — zero thick floating box!)
    const baseBrowX = sideX * 2.02 * PX;
    const baseBrowY = (sideX > 0 ? 4.58 : 4.5) * PX;
    const baseBrowZ = 4.05 * PX;
    const baseBrowRotZ = sideX > 0 ? 0.035 : -0.02;
    const browPivot = new THREE.Group();
    browPivot.position.set(baseBrowX, baseBrowY, baseBrowZ);
    browPivot.rotation.z = baseBrowRotZ;
    headPivot.add(browPivot);

    const browMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.26 * PX, 0.98 * PX)),
      browLayerMat,
    );
    browMesh.scale.x = sideX;
    browMesh.castShadow = false;
    browMesh.renderOrder = 8;
    browPivot.add(browMesh);

    tagInspectable(browPivot, 'eyebrows', inspectables);

    return {
      sideX,
      eyeGroup,
      sclera,
      irisGroup,
      irisMesh,
      catchlightSpark,
      upperLid,
      lowerLid,
      lashInk,
      browPivot,
      browMesh,
      baseBrowX,
      baseBrowY,
      baseBrowZ,
      baseBrowRotZ,
    };
  };

  const leftEye = createEyeRig(1);
  const rightEye = createEyeRig(-1);

  // --- AUTHENTIC CUBE-PRINTED HAIR + SNUG MC 2ND-LAYER HAT SHELL + LIGHTWEIGHT SOFT FRINGE TIPS ---
  const hairGroup = new THREE.Group();
  hairGroup.name = 'HairGroup';
  headPivot.add(hairGroup);

  const makeHatCutoutMat = (tex: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        bumpMap: textures.bump,
        bumpScale: 0.005,
        transparent: true,
        alphaTest: 0.45,
        depthWrite: true,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.0,
      }),
    );

  const hatTopMat = makeHatCutoutMat(headCubeTex.hatTop);
  const hatBackMat = makeHatCutoutMat(headCubeTex.hatBack);
  const hatSideLMat = makeHatCutoutMat(headCubeTex.hatSideL);
  const hatSideRMat = makeHatCutoutMat(headCubeTex.hatSideR);
  const hatFrontRimMat = makeHatCutoutMat(headCubeTex.hatFrontRim);
  const allHatCutoutMats = [hatTopMat, hatBackMat, hatSideLMat, hatSideRMat, hatFrontRimMat];

  registerHighlight('hair_tufts', [hatTopMat, hatBackMat, hairTuftsMat, hairBackSheetMat]);
  registerHighlight('hair_sides', [hatSideLMat, hatSideRMat, hairSideSheetMat, hairSideOuterMat]);
  registerHighlight('hair_bangs', [hatFrontRimMat, hairBangSheetMat, hairBangOverMat, hairWispMat]);

  // 1. Snug Minecraft +0.36 px Outer Hat-Layer Pixel Wrap
  const crownTopSculpt = new THREE.Group();
  crownTopSculpt.name = 'HairCrownTopSculpt';
  hairGroup.add(crownTopSculpt);

  const hatTopMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.36 * PX, 8.36 * PX)), hatTopMat);
  hatTopMesh.position.set(0, 8.18 * PX, 0);
  hatTopMesh.rotation.x = -Math.PI / 2;
  hatTopMesh.renderOrder = 4;
  hatTopMesh.castShadow = false;
  crownTopSculpt.add(hatTopMesh);
  tagInspectable(crownTopSculpt, 'hair_tufts', inspectables);
  registerExplodable(crownTopSculpt, 0, 0.34, 0);

  const hairBack = new THREE.Group();
  hairBack.name = 'HairBackHatLayer';
  hairGroup.add(hairBack);

  const hatBackMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.36 * PX, 8.36 * PX)), hatBackMat);
  hatBackMesh.position.set(0, 4.0 * PX, -4.18 * PX);
  hatBackMesh.rotation.y = Math.PI;
  hatBackMesh.renderOrder = 4;
  hatBackMesh.castShadow = false;
  hairBack.add(hatBackMesh);
  tagInspectable(hairBack, 'hair_tufts', inspectables);
  registerExplodable(hairBack, 0, 0.04, -0.32);

  // Feathered spring nape tips
  const napePivot = new THREE.Group();
  napePivot.position.set(0, 2.72 * PX, -4.2 * PX);
  hairGroup.add(napePivot);
  const hairNapeSheets = createMultiLayerSheet({
    w: 7.4 * PX,
    h: 1.55 * PX,
    layers: 1,
    layerGap: 0,
    coreMat: hairBackSheetMat,
    anchorTop: true,
    segX: 2,
    segY: 3,
    waveAmp: 0.012,
    waveSpeed: 3.1,
    wavePhase: 1.4,
    renderOrder: 6,
    castShadow: false,
  });
  hairNapeSheets.rotation.y = Math.PI;
  napePivot.add(hairNapeSheets);
  tagInspectable(napePivot, 'hair_tufts', inspectables);
  registerExplodable(napePivot, 0, -0.08, -0.38);

  // 2. Snug Hat-Layer Sideburns + Sleek Tapered Temple Tips
  const sideLocksGroup = new THREE.Group();
  sideLocksGroup.name = 'HairSides';
  hairGroup.add(sideLocksGroup);

  const hatSideLMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.36 * PX, 8.36 * PX)), hatSideLMat);
  hatSideLMesh.position.set(4.18 * PX, 4.0 * PX, 0);
  hatSideLMesh.rotation.y = Math.PI / 2;
  hatSideLMesh.renderOrder = 4;
  hatSideLMesh.castShadow = false;
  sideLocksGroup.add(hatSideLMesh);

  const hatSideRMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.36 * PX, 8.36 * PX)), hatSideRMat);
  hatSideRMesh.position.set(-4.18 * PX, 4.0 * PX, 0);
  hatSideRMesh.rotation.y = -Math.PI / 2;
  hatSideRMesh.renderOrder = 4;
  hatSideRMesh.castShadow = false;
  sideLocksGroup.add(hatSideRMesh);

  const buildSideWisp = (sideX: number, phase: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(sideX * 4.22 * PX, 4.95 * PX, 2.75 * PX);
    const wisp = createMultiLayerSheet({
      w: 1.35 * PX,
      h: 1.65 * PX,
      layers: 1,
      layerGap: 0,
      coreMat: hairSideSheetMat,
      anchorTop: true,
      segX: 2,
      segY: 3,
      waveAmp: 0.01,
      waveSpeed: 3.0,
      wavePhase: phase,
      renderOrder: 6,
      castShadow: false,
    });
    wisp.rotation.y = sideX > 0 ? Math.PI / 2 : -Math.PI / 2;
    pivot.add(wisp);
    sideLocksGroup.add(pivot);
    return pivot;
  };
  const sideLockLPivot = buildSideWisp(1, 0.5);
  const sideLockRPivot = buildSideWisp(-1, 1.9);

  tagInspectable(sideLocksGroup, 'hair_sides', inspectables);
  registerExplodable(sideLocksGroup, 0, 0.06, 0.14);

  // 3. Steampunk Asymmetrical Swept Brow Hairline + Raised 3D Pompadour Crest Slab!
  const bangsGroup = new THREE.Group();
  bangsGroup.name = 'HairBangs';
  hairGroup.add(bangsGroup);

  const hatFrontRimMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(8.36 * PX, 3.5 * PX)),
    hatFrontRimMat,
  );
  hatFrontRimMesh.position.set(0, 6.42 * PX, 4.18 * PX);
  hatFrontRimMesh.renderOrder = 5;
  hatFrontRimMesh.castShadow = false;
  bangsGroup.add(hatFrontRimMesh);

  // Clean outer-corner temple wisps (snug flat Minecraft hairline with zero extra protruding cubes!)
  const bangCenterPivot = new THREE.Group();
  bangCenterPivot.position.set(2.45 * PX, 7.62 * PX, 4.19 * PX);
  bangCenterPivot.visible = false;
  bangsGroup.add(bangCenterPivot);

  const bangLeftPivot = new THREE.Group();
  bangLeftPivot.position.set(3.4 * PX, 6.45 * PX, 4.19 * PX);
  bangsGroup.add(bangLeftPivot);
  bangLeftPivot.add(
    createMultiLayerSheet({
      w: 1.3 * PX,
      h: 1.1 * PX,
      layers: 1,
      layerGap: 0,
      coreMat: hairBangSheetMat,
      anchorTop: true,
      segX: 2,
      segY: 2,
      waveAmp: 0.009,
      waveSpeed: 3.3,
      wavePhase: 1.2,
      renderOrder: 7,
      castShadow: false,
    }),
  );

  const bangRightPivot = new THREE.Group();
  bangRightPivot.position.set(-3.4 * PX, 6.18 * PX, 4.19 * PX);
  bangsGroup.add(bangRightPivot);
  bangRightPivot.add(
    createMultiLayerSheet({
      w: 1.3 * PX,
      h: 1.15 * PX,
      layers: 1,
      layerGap: 0,
      coreMat: hairBangSheetMat,
      anchorTop: true,
      segX: 2,
      segY: 2,
      waveAmp: 0.009,
      waveSpeed: 2.9,
      wavePhase: 2.4,
      renderOrder: 7,
      castShadow: false,
    }),
  );

  const hairWispGeo = trackGeo(new THREE.PlaneGeometry(7.8 * PX, 1.05 * PX));
  hairWispGeo.translate(0, -0.525 * PX, 0);
  const hairWispFront = new THREE.Mesh(hairWispGeo, hairWispMat);
  hairWispFront.position.set(-0.25 * PX, 6.82 * PX, 4.21 * PX);
  hairWispFront.renderOrder = 6;
  hairWispFront.visible = false;
  bangsGroup.add(hairWispFront);

  tagInspectable(bangsGroup, 'hair_bangs', inspectables);
  registerExplodable(bangsGroup, 0, 0.14, 0.42);

  // 4. Clean Snug Back Crown (extra protruding cubes removed — feather wisps only!)
  const tuftsGroup = new THREE.Group();
  tuftsGroup.name = 'HairTufts';
  hairGroup.add(tuftsGroup);

  const ahogePivot = new THREE.Group();
  ahogePivot.position.set(0.25 * PX, 6.0 * PX, -4.1 * PX);
  tuftsGroup.add(ahogePivot);

  const makeFlyawayWisp = (sideX: number, phase: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(sideX * 4.21 * PX, 5.25 * PX, -1.65 * PX);
    const wisp = createMultiLayerSheet({
      w: 1.25 * PX,
      h: 1.75 * PX,
      layers: 1,
      layerGap: 0,
      coreMat: hairFlyawayMat,
      anchorTop: true,
      segX: 2,
      segY: 2,
      waveAmp: 0.012,
      waveSpeed: 3.5,
      wavePhase: phase,
      renderOrder: 8,
      castShadow: false,
    });
    wisp.rotation.y = sideX > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
    wisp.rotation.z = sideX * 0.1;
    pivot.add(wisp);
    tuftsGroup.add(pivot);
    return pivot;
  };
  const flyawayLPivot = makeFlyawayWisp(1, 0.6);
  const flyawayRPivot = makeFlyawayWisp(-1, 2.3);

  tagInspectable(tuftsGroup, 'hair_tufts', inspectables);
  registerExplodable(tuftsGroup, 0, 0.24, -0.34);

  // --- KNIGHT HELMET (replaces legacy bandana — 3-tier sculpted animated greathelm driven by Paint Studio!) ---
  const helmetSteelMat = makeSteelMat();
  const helmetGoldMat = makeGoldMat();
  const helmetNavyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x354b6b,
      bumpMap: textures.bump,
      bumpScale: 0.006,
      roughness: 0.56,
      metalness: 0.35,
    }),
  );
  const helmetPlumeCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9543d,
      bumpMap: textures.bump,
      bumpScale: 0.005,
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const helmetPlumeTipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.42,
      metalness: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  const helmetRuneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x46e0f5,
      emissive: 0x46e0f5,
      emissiveIntensity: 0.14,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  armorRunePulseMats.push(helmetRuneMat);
  const helmetVisorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: defaultHelmetFrameTextures[0],
      transparent: true,
      alphaTest: 0.08,
      bumpMap: textures.bump,
      bumpScale: 0.005,
      roughness: 0.26,
      metalness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  registerHighlight('bandana', [
    helmetSteelMat,
    helmetGoldMat,
    helmetNavyMat,
    helmetVisorMat,
    helmetPlumeCoreMat,
    helmetPlumeTipMat,
  ]);

  const bandanaGroup = new THREE.Group();
  bandanaGroup.name = 'BandanaGroup';
  headPivot.add(bandanaGroup);

  // Tier 1: Forged Steel Dome, Crown Bevel, Navy Liner Band & Back Nape Guard
  const helmetDome = new THREE.Mesh(
    trackGeo(roundedBox(9.34 * PX, 2.95 * PX, 9.42 * PX, PX * 0.56, 3)),
    helmetSteelMat,
  );
  helmetDome.position.set(0, 7.25 * PX, -0.06 * PX);
  bandanaGroup.add(helmetDome);

  const helmetCrownBevel = new THREE.Mesh(
    trackGeo(roundedBox(7.85 * PX, 0.92 * PX, 8.2 * PX, PX * 0.28, 2)),
    helmetSteelMat,
  );
  helmetCrownBevel.position.set(0, 8.88 * PX, -0.1 * PX);
  bandanaGroup.add(helmetCrownBevel);

  const helmetRimBand = new THREE.Mesh(
    trackGeo(roundedBox(9.52 * PX, 0.68 * PX, 9.56 * PX, PX * 0.14, 2)),
    helmetNavyMat,
  );
  helmetRimBand.position.set(0, 5.95 * PX, -0.04 * PX);
  bandanaGroup.add(helmetRimBand);

  const helmetGoldTrim = new THREE.Mesh(
    trackGeo(roundedBox(9.62 * PX, 0.34 * PX, 9.64 * PX, PX * 0.08, 1)),
    helmetGoldMat,
  );
  helmetGoldTrim.position.set(0, 5.66 * PX, -0.02 * PX);
  bandanaGroup.add(helmetGoldTrim);

  // Enchanted glint shimmer shell hugging helmet dome
  const helmetDomeGlint = new THREE.Mesh(
    trackGeo(roundedBox(9.46 * PX, 3.05 * PX, 9.54 * PX, PX * 0.58, 2)),
    enchantGlintMat,
  );
  helmetDomeGlint.position.set(0, 7.25 * PX, -0.06 * PX);
  helmetDomeGlint.renderOrder = 10;
  helmetDomeGlint.castShadow = false;
  helmetDomeGlint.receiveShadow = false;
  helmetDomeGlint.visible = false;
  helmetDomeGlint.raycast = () => {};
  bandanaGroup.add(helmetDomeGlint);
  glintMeshes.push(helmetDomeGlint);

  // Sloped steel back nape guard (bevor) protecting neck down toward gorget
  const helmetBackGuard = new THREE.Mesh(
    trackGeo(roundedBox(8.72 * PX, 3.45 * PX, 1.18 * PX, PX * 0.2, 2)),
    helmetSteelMat,
  );
  helmetBackGuard.position.set(0, 4.18 * PX, -4.62 * PX);
  helmetBackGuard.rotation.x = 0.24;
  bandanaGroup.add(helmetBackGuard);

  const helmetBackTrim = new THREE.Mesh(
    trackGeo(roundedBox(8.92 * PX, 0.42 * PX, 1.3 * PX, PX * 0.08, 1)),
    helmetGoldMat,
  );
  helmetBackTrim.position.set(0, 2.52 * PX, -5.06 * PX);
  helmetBackTrim.rotation.x = 0.24;
  bandanaGroup.add(helmetBackTrim);

  // Side steel cheek temple guards framing rear/sides of head
  const helmetSideGuardGeo = trackGeo(roundedBox(0.68 * PX, 3.2 * PX, 4.25 * PX, PX * 0.14, 2));
  const helmetSideGuardL = new THREE.Mesh(helmetSideGuardGeo, helmetSteelMat);
  helmetSideGuardL.position.set(4.56 * PX, 4.28 * PX, -2.15 * PX);
  helmetSideGuardL.rotation.z = -0.05;
  bandanaGroup.add(helmetSideGuardL);

  const helmetSideGuardR = new THREE.Mesh(helmetSideGuardGeo, helmetSteelMat);
  helmetSideGuardR.position.set(-4.56 * PX, 4.28 * PX, -2.15 * PX);
  helmetSideGuardR.rotation.z = 0.05;
  bandanaGroup.add(helmetSideGuardR);

  // Tier 2: Hinged 3D Visor driven live by 4-frame animated Paint Studio 16×10 cel texture
  const rivetGeo = trackGeo(new THREE.CylinderGeometry(0.46 * PX, 0.46 * PX, 0.42 * PX, 6));
  const helmetRivetL = new THREE.Mesh(rivetGeo, helmetGoldMat);
  helmetRivetL.rotation.z = Math.PI / 2;
  helmetRivetL.position.set(4.84 * PX, 5.65 * PX, 0.72 * PX);
  bandanaGroup.add(helmetRivetL);

  const helmetRivetR = new THREE.Mesh(rivetGeo, helmetGoldMat);
  helmetRivetR.rotation.z = Math.PI / 2;
  helmetRivetR.position.set(-4.84 * PX, 5.65 * PX, 0.72 * PX);
  bandanaGroup.add(helmetRivetR);

  const visorPivot = new THREE.Group();
  visorPivot.name = 'HelmetVisorPivot';
  visorPivot.position.set(0, 5.65 * PX, 0.72 * PX);
  bandanaGroup.add(visorPivot);

  // Sculpted steel side struts connecting temple pivot rivets forward to the visor plate
  const visorStrutGeo = trackGeo(roundedBox(0.34 * PX, 0.62 * PX, 4.42 * PX, PX * 0.08, 1));
  const visorStrutL = new THREE.Mesh(visorStrutGeo, helmetGoldMat);
  visorStrutL.position.set(4.84 * PX, -0.05 * PX, 2.2 * PX);
  visorPivot.add(visorStrutL);

  const visorStrutR = new THREE.Mesh(visorStrutGeo, helmetGoldMat);
  visorStrutR.position.set(-4.84 * PX, -0.05 * PX, 2.2 * PX);
  visorPivot.add(visorStrutR);

  // Upper solid brow cap lip behind the painted cel visor face for clean 3/4 depth
  const visorBrowCap = new THREE.Mesh(
    trackGeo(roundedBox(9.68 * PX, 1.48 * PX, 0.56 * PX, PX * 0.14, 2)),
    helmetSteelMat,
  );
  visorBrowCap.position.set(0, 0.72 * PX, 4.18 * PX);
  visorPivot.add(visorBrowCap);

  // Live 16×10 Paint Studio visor cel face (transparent eye windows reveal Tim's eyes & brows!)
  const visorPlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(9.72 * PX, 5.95 * PX)),
    helmetVisorMat,
  );
  visorPlate.position.set(0, -0.96 * PX, 4.54 * PX);
  visorPlate.renderOrder = 9;
  visorPivot.add(visorPlate);

  // Glowing brow gem seated cleanly on the front crown above the hinged visor lip
  const helmetBrowGem = new THREE.Mesh(
    trackGeo(roundedBox(0.98 * PX, 1.24 * PX, 0.36 * PX, PX * 0.08, 1)),
    helmetRuneMat,
  );
  helmetBrowGem.position.set(0, 7.68 * PX, 4.86 * PX);
  helmetBrowGem.rotation.z = Math.PI / 4;
  bandanaGroup.add(helmetBrowGem);

  // Tier 3: Raised Gilded Dorsal Crest Ridge, Flared Ear-Wings & Articulated Feathered Plume
  const helmetCrestMain = new THREE.Mesh(
    trackGeo(roundedBox(1.38 * PX, 1.45 * PX, 7.2 * PX, PX * 0.22, 2)),
    helmetGoldMat,
  );
  helmetCrestMain.position.set(0, 9.48 * PX, -0.25 * PX);
  bandanaGroup.add(helmetCrestMain);

  const helmetCrestFront = new THREE.Mesh(
    trackGeo(roundedBox(1.16 * PX, 2.35 * PX, 1.65 * PX, PX * 0.18, 2)),
    helmetGoldMat,
  );
  helmetCrestFront.position.set(0, 8.65 * PX, 3.85 * PX);
  helmetCrestFront.rotation.x = -0.38;
  bandanaGroup.add(helmetCrestFront);

  const helmetCrestRuneStrip = new THREE.Mesh(
    trackGeo(roundedBox(0.46 * PX, 0.42 * PX, 5.6 * PX, PX * 0.06, 1)),
    helmetRuneMat,
  );
  helmetCrestRuneStrip.position.set(0, 10.18 * PX, -0.28 * PX);
  bandanaGroup.add(helmetCrestRuneStrip);

  const helmetCrestGlint = new THREE.Mesh(
    trackGeo(roundedBox(1.48 * PX, 1.54 * PX, 7.34 * PX, PX * 0.24, 1)),
    enchantGlintMat,
  );
  helmetCrestGlint.position.set(0, 9.48 * PX, -0.25 * PX);
  helmetCrestGlint.renderOrder = 10;
  helmetCrestGlint.castShadow = false;
  helmetCrestGlint.receiveShadow = false;
  helmetCrestGlint.visible = false;
  helmetCrestGlint.raycast = () => {};
  bandanaGroup.add(helmetCrestGlint);
  glintMeshes.push(helmetCrestGlint);

  // Flared gilded cheekguard ear-wings seated cleanly behind temple pivot rivets
  const makeCheekWing = (side: 1 | -1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 4.82 * PX, 5.45 * PX, -1.65 * PX);
    const wingBase = new THREE.Mesh(
      trackGeo(roundedBox(0.44 * PX, 1.65 * PX, 3.1 * PX, PX * 0.1, 1)),
      helmetGoldMat,
    );
    wingBase.position.set(side * 0.34 * PX, 0.95 * PX, -1.15 * PX);
    wingBase.rotation.y = side * -0.26;
    wingBase.rotation.x = 0.34;
    pivot.add(wingBase);

    const wingTip = new THREE.Mesh(
      trackGeo(roundedBox(0.32 * PX, 1.25 * PX, 2.65 * PX, PX * 0.08, 1)),
      helmetSteelMat,
    );
    wingTip.position.set(side * 0.72 * PX, 2.05 * PX, -2.55 * PX);
    wingTip.rotation.y = side * -0.38;
    wingTip.rotation.x = 0.48;
    pivot.add(wingTip);

    bandanaGroup.add(pivot);
    return pivot;
  };
  const cheekWingLPivot = makeCheekWing(1);
  const cheekWingRPivot = makeCheekWing(-1);

  // Articulated 3-segment crimson & gold feathered knight plume + fluttering outer feather sheets
  const helmetPlumePivot = new THREE.Group();
  helmetPlumePivot.name = 'HelmetPlumePivot';
  helmetPlumePivot.position.set(0, 10.25 * PX, -2.85 * PX);
  bandanaGroup.add(helmetPlumePivot);

  const plumeSocket = new THREE.Mesh(
    trackGeo(roundedBox(1.55 * PX, 1.15 * PX, 1.55 * PX, PX * 0.16, 1)),
    helmetGoldMat,
  );
  plumeSocket.position.set(0, 0.35 * PX, -0.25 * PX);
  plumeSocket.rotation.x = 0.28;
  helmetPlumePivot.add(plumeSocket);

  const plumeBase = new THREE.Mesh(
    trackGeo(roundedBox(1.22 * PX, 2.45 * PX, 2.65 * PX, PX * 0.24, 2)),
    helmetPlumeCoreMat,
  );
  plumeBase.position.set(0, 1.25 * PX, -1.55 * PX);
  plumeBase.rotation.x = -0.35;
  helmetPlumePivot.add(plumeBase);

  const plumeMidPivot = new THREE.Group();
  plumeMidPivot.position.set(0, 0.72 * PX, -2.65 * PX);
  helmetPlumePivot.add(plumeMidPivot);

  const plumeMid = new THREE.Mesh(
    trackGeo(roundedBox(1.06 * PX, 2.15 * PX, 3.35 * PX, PX * 0.22, 2)),
    helmetPlumeCoreMat,
  );
  plumeMid.position.set(0, -0.58 * PX, -1.45 * PX);
  plumeMid.rotation.x = 0.34;
  plumeMidPivot.add(plumeMid);

  const plumeMidGoldTrim = new THREE.Mesh(
    trackGeo(roundedBox(1.18 * PX, 0.48 * PX, 2.55 * PX, PX * 0.1, 1)),
    helmetPlumeTipMat,
  );
  plumeMidGoldTrim.position.set(0, 0.36 * PX, -1.35 * PX);
  plumeMidGoldTrim.rotation.x = 0.34;
  plumeMidPivot.add(plumeMidGoldTrim);

  const plumeTipPivot = new THREE.Group();
  plumeTipPivot.position.set(0, -1.2 * PX, -2.75 * PX);
  plumeMidPivot.add(plumeTipPivot);

  const plumeTip = new THREE.Mesh(
    trackGeo(roundedBox(0.84 * PX, 1.55 * PX, 2.95 * PX, PX * 0.2, 2)),
    helmetPlumeTipMat,
  );
  plumeTip.position.set(0, -0.82 * PX, -1.05 * PX);
  plumeTip.rotation.x = 0.56;
  plumeTipPivot.add(plumeTip);

  // Subtle fluttering outer crimson feather vanes for continuous live motion
  const plumeVaneL = createMultiLayerSheet({
    w: 1.85 * PX,
    h: 5.4 * PX,
    layers: 2,
    layerGap: 0.16 * PX,
    coreMat: helmetPlumeCoreMat,
    outerMat: helmetPlumeTipMat,
    anchorTop: true,
    segX: 2,
    segY: 4,
    waveAmp: 0.032,
    waveSpeed: 4.1,
    wavePhase: 0.4,
    renderOrder: 7,
    castShadow: false,
  });
  plumeVaneL.position.set(0.32 * PX, 0.25 * PX, -0.25 * PX);
  plumeVaneL.rotation.y = Math.PI * 0.5;
  plumeVaneL.rotation.x = -0.35;
  plumeMidPivot.add(plumeVaneL);

  const plumeVaneR = createMultiLayerSheet({
    w: 1.85 * PX,
    h: 5.1 * PX,
    layers: 2,
    layerGap: 0.16 * PX,
    coreMat: helmetPlumeCoreMat,
    outerMat: helmetPlumeTipMat,
    anchorTop: true,
    segX: 2,
    segY: 4,
    waveAmp: 0.032,
    waveSpeed: 3.8,
    wavePhase: 2.1,
    renderOrder: 7,
    castShadow: false,
  });
  plumeVaneR.position.set(-0.32 * PX, 0.25 * PX, -0.25 * PX);
  plumeVaneR.rotation.y = -Math.PI * 0.5;
  plumeVaneR.rotation.x = -0.35;
  plumeMidPivot.add(plumeVaneR);

  // Universal Item Standard — Step 2: Bone-Driven Pixelated Dissolving Fabric Tail (floats like a bandana when running!)
  const helmetPlumeRibbonPivot = new THREE.Group();
  helmetPlumeRibbonPivot.name = 'HelmetPlumeFabricBanner';
  helmetPlumeRibbonPivot.position.set(0, 7.65 * PX, -4.72 * PX);
  bandanaGroup.add(helmetPlumeRibbonPivot);
  const HELMET_TAIL_W = 4.8 * PX;
  const HELMET_TAIL_H = 12.2 * PX;
  const helmetPlumeClothGeo = trackGeo(new THREE.PlaneGeometry(HELMET_TAIL_W, HELMET_TAIL_H, 4, 10));
  helmetPlumeClothGeo.translate(0, -HELMET_TAIL_H * 0.5, 0);
  const helmetPlumeClothBase = new Float32Array(
    (helmetPlumeClothGeo.attributes.position as THREE.BufferAttribute).array as Float32Array,
  );
  const helmetPlumeClothMesh = new THREE.Mesh(helmetPlumeClothGeo, helmetTailMat);
  helmetPlumeClothMesh.renderOrder = 6;
  helmetPlumeClothMesh.castShadow = false;
  helmetPlumeClothMesh.receiveShadow = false;
  helmetPlumeRibbonPivot.add(helmetPlumeClothMesh);
  // Second offset wispy bandana tail layer for rich side/back depth
  const helmetTailSubGeo = trackGeo(new THREE.PlaneGeometry(3.4 * PX, 9.8 * PX, 3, 8));
  helmetTailSubGeo.translate(0, -4.9 * PX, 0);
  const helmetTailSubBase = new Float32Array(
    (helmetTailSubGeo.attributes.position as THREE.BufferAttribute).array as Float32Array,
  );
  const helmetTailSubMesh = new THREE.Mesh(helmetTailSubGeo, helmetTailMat);
  helmetTailSubMesh.position.set(0, -0.4 * PX, -0.32 * PX);
  helmetTailSubMesh.renderOrder = 6;
  helmetTailSubMesh.castShadow = false;
  helmetTailSubMesh.receiveShadow = false;
  helmetPlumeRibbonPivot.add(helmetTailSubMesh);

  const helmetClothDebugParent = new THREE.Group();
  helmetPlumeRibbonPivot.add(helmetClothDebugParent);
  const helmetClothBoneVisuals = createBoneVisuals(helmetClothDebugParent, 3);
  const helmetClothChain = createClothChain('ribbonL', 3, HELMET_TAIL_H / 3, 0.28, 0.06, 1.32, 0.58);

  // Special Effect: Zero-allocation pool of tiny falling fading pixels shed by the helmet tail tip
  const HELMET_PIXEL_COLORS = [0xc9543d, 0xd4af37, 0xffe680, 0x46e0f5, 0xff865e];
  const helmetPixelGeo = trackGeo(new THREE.BoxGeometry(0.44 * PX, 0.44 * PX, 0.44 * PX));
  const helmetPixelPool: Array<{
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
  }> = [];
  const helmetPixelGroup = new THREE.Group();
  helmetPixelGroup.name = 'HelmetTailPixelDropFX';
  group.add(helmetPixelGroup);
  for (let i = 0; i < 32; i++) {
    const col = HELMET_PIXEL_COLORS[i % HELMET_PIXEL_COLORS.length];
    const pMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const pMesh = new THREE.Mesh(helmetPixelGeo, pMat);
    pMesh.visible = false;
    pMesh.renderOrder = 11;
    pMesh.castShadow = false;
    pMesh.receiveShadow = false;
    pMesh.raycast = () => {};
    helmetPixelGroup.add(pMesh);
    helmetPixelPool.push({
      mesh: pMesh,
      mat: pMat,
      active: false,
      life: 0,
      maxLife: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      baseScale: 0.75 + (i % 5) * 0.14,
    });
  }
  let helmetPixelSpawnAccum = 0;
  let helmetPixelNextIdx = 0;

  // Universal Item Standard — Step 6: Snug Second-Skin Relief Shell hugging the Knight Helmet Dome
  const helmetSecondSkinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9f0ff,
      map: armorSheetTex.pauldronScale,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      roughness: 0.34,
      metalness: 0.65,
      opacity: 0.62,
      side: THREE.DoubleSide,
    }),
  );
  skinOverlayMats.push(helmetSecondSkinMat);
  const helmetSecondSkin = new THREE.Mesh(
    trackGeo(roundedBox(9.62 * PX, 3.16 * PX, 9.7 * PX, PX * 0.58, 2)),
    helmetSecondSkinMat,
  );
  helmetSecondSkin.name = 'HelmetSecondSkinOverlay';
  helmetSecondSkin.position.set(0, 7.25 * PX, -0.06 * PX);
  helmetSecondSkin.renderOrder = 8;
  helmetSecondSkin.castShadow = false;
  helmetSecondSkin.receiveShadow = true;
  helmetSecondSkin.raycast = () => {};
  bandanaGroup.add(helmetSecondSkin);

  tagInspectable(bandanaGroup, 'bandana', inspectables);
  // Universal Item Standard — Step 3: Exploded Layer Separation (root + distinct sub-tiers)
  registerExplodable(bandanaGroup, 0, 0.48, -0.08);
  registerExplodable(visorPivot, 0, 0.06, 0.42);
  registerExplodable(helmetPlumePivot, 0, 0.34, -0.14);
  registerExplodable(helmetPlumeRibbonPivot, 0, 0.12, -0.44);
  registerExplodable(helmetSecondSkin, 0, 0.2, 0.04);
  const beanieGroup = new THREE.Group();
  headPivot.add(beanieGroup);
  const beanieCap = new THREE.Mesh(trackGeo(roundedBox(8.6 * PX, 2.35 * PX, 8.6 * PX, PX * 0.36)), headgearMat);
  beanieCap.position.set(0, 7.6 * PX, -0.05 * PX);
  beanieGroup.add(beanieCap);
  // Layered knitted cuff sheet wraps
  const bCuffF = createMultiLayerSheet({
    w: 9.0 * PX,
    h: 1.9 * PX,
    layers: 2,
    layerGap: 0.22 * PX,
    coreMat: beanieFinMat,
    renderOrder: 6,
    castShadow: false,
  });
  bCuffF.position.set(0, 6.25 * PX, 4.45 * PX);
  beanieGroup.add(bCuffF);
  const bCuffB = bCuffF.clone();
  bCuffB.position.set(0, 6.25 * PX, -4.45 * PX);
  bCuffB.rotation.y = Math.PI;
  beanieGroup.add(bCuffB);
  const bCuffL = bCuffF.clone();
  bCuffL.position.set(4.45 * PX, 6.25 * PX, 0);
  bCuffL.rotation.y = Math.PI / 2;
  beanieGroup.add(bCuffL);
  const bCuffR = bCuffF.clone();
  bCuffR.position.set(-4.45 * PX, 6.25 * PX, 0);
  bCuffR.rotation.y = -Math.PI / 2;
  beanieGroup.add(bCuffR);
  // Crossed fluffy pom-pom pixel fins
  const beaniePom = new THREE.Group();
  beaniePom.position.set(0, 8.95 * PX, -0.45 * PX);
  beanieGroup.add(beaniePom);
  const pomA = createMultiLayerSheet({
    w: 3.1 * PX,
    h: 2.35 * PX,
    layers: 2,
    layerGap: 0.18 * PX,
    coreMat: beanieFinMat,
    anchorBottom: true,
    renderOrder: 7,
    castShadow: false,
  });
  const pomB = pomA.clone();
  pomB.rotation.y = Math.PI / 2;
  const pomC = pomA.clone();
  pomC.rotation.y = Math.PI / 4;
  beaniePom.add(pomA, pomB, pomC);

  const headphonesGroup = new THREE.Group();
  headPivot.add(headphonesGroup);
  const hpBandTop = new THREE.Mesh(trackGeo(roundedBox(9.2 * PX, 0.58 * PX, 1.35 * PX, PX * 0.12)), ironFrameMat);
  hpBandTop.position.set(0, 8.7 * PX, 0.1 * PX);
  headphonesGroup.add(hpBandTop);
  const hpBandSideGeo = trackGeo(roundedBox(0.55 * PX, 4.9 * PX, 1.05 * PX, PX * 0.08));
  const hpBandL = new THREE.Mesh(hpBandSideGeo, ironFrameMat);
  hpBandL.position.set(4.5 * PX, 6.4 * PX, 0.1 * PX);
  headphonesGroup.add(hpBandL);
  const hpBandR = new THREE.Mesh(hpBandSideGeo, ironFrameMat);
  hpBandR.position.set(-4.5 * PX, 6.4 * PX, 0.1 * PX);
  headphonesGroup.add(hpBandR);
  const earcupGeo = trackGeo(roundedBox(0.95 * PX, 2.75 * PX, 2.75 * PX, PX * 0.2));
  const cupL = new THREE.Mesh(earcupGeo, headgearMat);
  cupL.position.set(4.55 * PX, 3.95 * PX, 0.1 * PX);
  headphonesGroup.add(cupL);
  const cupR = new THREE.Mesh(earcupGeo, headgearMat);
  cupR.position.set(-4.55 * PX, 3.95 * PX, 0.1 * PX);
  headphonesGroup.add(cupR);
  // Pulsing translucent pixel audio-wave ring sheets floating off earcups!
  const audioRingsL = createMultiLayerSheet({
    w: 3.4 * PX,
    h: 3.4 * PX,
    layers: 2,
    layerGap: 0.42 * PX,
    coreMat: audioRingMat,
    renderOrder: 8,
    castShadow: false,
  });
  audioRingsL.position.set(5.32 * PX, 3.95 * PX, 0.1 * PX);
  audioRingsL.rotation.y = Math.PI / 2;
  headphonesGroup.add(audioRingsL);
  const audioRingsR = audioRingsL.clone();
  audioRingsR.position.set(-5.32 * PX, 3.95 * PX, 0.1 * PX);
  audioRingsR.rotation.y = -Math.PI / 2;
  headphonesGroup.add(audioRingsR);

  const gogglesGroup = new THREE.Group();
  headPivot.add(gogglesGroup);
  const goggleStrap = new THREE.Mesh(trackGeo(roundedBox(8.75 * PX, 0.72 * PX, 8.75 * PX, PX * 0.1)), beltMat);
  goggleStrap.position.set(0, 6.85 * PX, 0.02 * PX);
  gogglesGroup.add(goggleStrap);
  const goggleLensL = createMultiLayerSheet({
    w: 3.15 * PX,
    h: 2.35 * PX,
    layers: 2,
    layerGap: 0.26 * PX,
    coreMat: goggleLensSheetMat,
    renderOrder: 8,
    castShadow: false,
  });
  goggleLensL.position.set(1.95 * PX, 6.95 * PX, 4.68 * PX);
  gogglesGroup.add(goggleLensL);
  const goggleLensR = goggleLensL.clone();
  goggleLensR.position.set(-1.95 * PX, 6.95 * PX, 4.68 * PX);
  gogglesGroup.add(goggleLensR);
  const goggleBridge = new THREE.Mesh(trackGeo(roundedBox(1.2 * PX, 0.55 * PX, 0.55 * PX, PX * 0.06)), brassMat);
  goggleBridge.position.set(0, 6.95 * PX, 4.55 * PX);
  gogglesGroup.add(goggleBridge);

  // --- ARMS WITH VARIED-THICKNESS 4-TIER CASCADING PAULDRONS & TIERED VAMBRACES ---
  const createArmRig = (
    sideX: number,
    name: string,
    pauldronPartId: InspectablePartId,
    pauldronSheet: THREE.MeshStandardMaterial,
    pauldronSteel: THREE.MeshStandardMaterial,
    pauldronGold: THREE.MeshStandardMaterial,
    vambracePartId: InspectablePartId,
    vambraceSheet: THREE.MeshStandardMaterial,
    vambraceSteel: THREE.MeshStandardMaterial,
    vambraceGold: THREE.MeshStandardMaterial,
  ) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = name;
    shoulderPivot.position.set(sideX * 6.15 * PX, 10.2 * PX, 0);
    torsoPivot.add(shoulderPivot);

    const upperArm = new THREE.Mesh(
      trackGeo(roundedBox(4 * PX, 6.2 * PX, 4 * PX, PX * 0.14)),
      sideX > 0 ? upperArmMainMatsL : upperArmMainMatsR,
    );
    upperArm.position.set(0, -1.6 * PX, 0);
    shoulderPivot.add(upperArm);

    const upperArmSecondSkin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.24 * PX, 6.28 * PX, 4.24 * PX)),
      sideX > 0
        ? [
            upperArmOuterSkinMat,
            upperArmBackSkinMat,
            upperArmCapSkinMat,
            skinOverlayCapClearMat,
            upperArmFrontSkinMat,
            upperArmBackSkinMat,
          ]
        : [
            upperArmBackSkinMat,
            upperArmOuterSkinMat,
            upperArmCapSkinMat,
            skinOverlayCapClearMat,
            upperArmFrontSkinMat,
            upperArmBackSkinMat,
          ],
    );
    upperArmSecondSkin.position.set(0, -1.6 * PX, 0);
    upperArmSecondSkin.renderOrder = 2;
    upperArmSecondSkin.castShadow = false;
    shoulderPivot.add(upperArmSecondSkin);
    tagInspectable(upperArmSecondSkin, 'skin_overlay', inspectables);

    const sleeveCuff = new THREE.Mesh(trackGeo(roundedBox(4.42 * PX, 1.45 * PX, 4.42 * PX, PX * 0.12)), jacketMat);
    sleeveCuff.position.set(0, -4.1 * PX, 0);
    shoulderPivot.add(sleeveCuff);

    const upperJacketSleeve = new THREE.Mesh(trackGeo(roundedBox(4.36 * PX, 5.1 * PX, 4.36 * PX, PX * 0.14)), jacketMat);
    upperJacketSleeve.position.set(0, -1.2 * PX, 0);
    shoulderPivot.add(upperJacketSleeve);

    // 4-Tier Cascading Feathered Steel Scale Pauldron with real varied backing thicknesses
    const pauldronGroup = new THREE.Group();
    pauldronGroup.name = `${name}Pauldron`;
    pauldronGroup.position.set(sideX * 0.35 * PX, 1.05 * PX, 0);
    shoulderPivot.add(pauldronGroup);

    const pauldronInnerPivot = new THREE.Group();
    pauldronGroup.add(pauldronInnerPivot);

    const addPauldronScale = (
      y: number,
      outX: number,
      w: number,
      h: number,
      tiltZ: number,
      thickness: number,
      backMat: THREE.Material,
    ) => {
      const tier = createThickLame({
        w,
        h,
        thickness: thickness * PX,
        backMat,
        faceMat: pauldronSheet,
        anchorTop: true,
        renderOrder: 5,
      });
      tier.position.set(sideX * outX * PX, y * PX, 0);
      tier.rotation.y = sideX > 0 ? Math.PI / 2 : -Math.PI / 2;
      tier.rotation.x = tiltZ;
      pauldronInnerPivot.add(tier);
      addSheetGlintOverlay(tier, w, h, thickness * 0.5 * PX + 0.08 * PX);
    };

    // Outer shoulder cascading feather-scales (0.42 -> 0.30 -> 0.22 -> 0.14 * PX)
    addPauldronScale(1.15, 2.22, 5.5 * PX, 2.45 * PX, -0.36, 0.42, pauldronSteel);
    addPauldronScale(-0.15, 2.55, 5.3 * PX, 2.35 * PX, -0.27, 0.3, pauldronGold);
    addPauldronScale(-1.45, 2.74, 5.0 * PX, 2.25 * PX, -0.18, 0.22, pauldronSteel);
    addPauldronScale(-2.7, 2.82, 4.65 * PX, 2.05 * PX, -0.11, 0.14, pauldronSteel);

    // Top shoulder ridge cap + raised gold crest blade fin
    const topCap = createThickLame({
      w: 5.1 * PX,
      h: 5.2 * PX,
      thickness: 0.34 * PX,
      backMat: pauldronSteel,
      faceMat: pauldronSheet,
      renderOrder: 4,
    });
    topCap.position.set(sideX * 0.25 * PX, 1.25 * PX, 0);
    topCap.rotation.x = -Math.PI / 2;
    pauldronInnerPivot.add(topCap);

    const pauldronCrestFin = new THREE.Mesh(
      trackGeo(roundedBox(0.32 * PX, 1.35 * PX, 3.85 * PX, PX * 0.05, 1)),
      pauldronGold,
    );
    pauldronCrestFin.position.set(sideX * 1.15 * PX, 1.78 * PX, 0);
    pauldronCrestFin.rotation.z = sideX * -0.24;
    pauldronInnerPivot.add(pauldronCrestFin);

    const pGuardF = createThickLame({
      w: 4.9 * PX,
      h: 3.1 * PX,
      thickness: 0.28 * PX,
      backMat: pauldronSteel,
      faceMat: pauldronSheet,
      anchorTop: true,
      renderOrder: 4,
    });
    pGuardF.position.set(sideX * 0.25 * PX, 1.1 * PX, 2.6 * PX);
    pauldronInnerPivot.add(pGuardF);

    const pGuardB = pGuardF.clone();
    pGuardB.position.set(sideX * 0.25 * PX, 1.1 * PX, -2.6 * PX);
    pGuardB.rotation.y = Math.PI;
    pauldronInnerPivot.add(pGuardB);

    const pauldronGoldBoss = new THREE.Mesh(
      trackGeo(roundedBox(0.46 * PX, 1.05 * PX, 1.05 * PX, PX * 0.08, 1)),
      pauldronGold,
    );
    pauldronGoldBoss.position.set(sideX * 2.95 * PX, 0.55 * PX, 0);
    pauldronGoldBoss.rotation.x = Math.PI / 4;
    pauldronInnerPivot.add(pauldronGoldBoss);

    tagInspectable(pauldronGroup, pauldronPartId, inspectables);
    registerExplodable(pauldronGroup, sideX * 0.52, 0.22, 0);

    // Articulated Forearm
    const forearmPivot = new THREE.Group();
    forearmPivot.name = `${name}Forearm`;
    forearmPivot.position.set(0, -4.65 * PX, 0);
    shoulderPivot.add(forearmPivot);

    const forearm = new THREE.Mesh(
      trackGeo(roundedBox(3.96 * PX, 5.8 * PX, 3.96 * PX, PX * 0.14)),
      forearmMainMats,
    );
    forearm.position.set(0, -2.85 * PX, 0);
    forearmPivot.add(forearm);

    const forearmSecondSkin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.14 * PX, 5.98 * PX, 4.14 * PX)),
      [
        forearmSideSkinMat,
        forearmSideSkinMat,
        skinOverlayCapClearMat,
        skinOverlayCapClearMat,
        forearmFrontSkinMat,
        forearmBackSkinMat,
      ],
    );
    forearmSecondSkin.position.set(0, -2.85 * PX, 0);
    forearmSecondSkin.renderOrder = 2;
    forearmSecondSkin.castShadow = false;
    forearmPivot.add(forearmSecondSkin);
    tagInspectable(forearmSecondSkin, 'skin_overlay', inspectables);

    const wristBand = new THREE.Mesh(trackGeo(roundedBox(4.28 * PX, 1.15 * PX, 4.28 * PX, PX * 0.1)), beltMat);
    wristBand.position.set(0, -3.55 * PX, 0);
    forearmPivot.add(wristBand);
    const wristStud = new THREE.Mesh(trackGeo(roundedBox(0.7 * PX, 0.7 * PX, 0.3 * PX, PX * 0.04)), brassMat);
    wristStud.position.set(sideX * 2.18 * PX, -3.55 * PX, 0.4 * PX);
    forearmPivot.add(wristStud);

    // Varied-Thickness Tiered Vambrace + Winged Articulated Elbow Couter
    const vambraceGroup = new THREE.Group();
    vambraceGroup.name = `${name}Vambrace`;
    forearmPivot.add(vambraceGroup);

    const vamWrapF = createThickLame({
      w: 4.55 * PX,
      h: 4.25 * PX,
      thickness: 0.3 * PX,
      backMat: vambraceSteel,
      faceMat: vambraceSheet,
      renderOrder: 4,
    });
    vamWrapF.position.set(0, -2.35 * PX, 2.28 * PX);
    vambraceGroup.add(vamWrapF);
    addSheetGlintOverlay(vamWrapF, 4.55 * PX, 4.25 * PX, 0.24 * PX);

    const vamWrapB = vamWrapF.clone();
    vamWrapB.position.set(0, -2.35 * PX, -2.28 * PX);
    vamWrapB.rotation.y = Math.PI;
    vambraceGroup.add(vamWrapB);

    const vamWrapOut = createThickLame({
      w: 4.55 * PX,
      h: 4.25 * PX,
      thickness: 0.34 * PX,
      backMat: vambraceSteel,
      faceMat: vambraceSheet,
      renderOrder: 4,
    });
    vamWrapOut.position.set(sideX * 2.28 * PX, -2.35 * PX, 0);
    vamWrapOut.rotation.y = sideX > 0 ? Math.PI / 2 : -Math.PI / 2;
    vambraceGroup.add(vamWrapOut);

    const vamWrapIn = createThickLame({
      w: 4.4 * PX,
      h: 4.05 * PX,
      thickness: 0.22 * PX,
      backMat: vambraceSteel,
      faceMat: vambraceSheet,
      renderOrder: 4,
    });
    vamWrapIn.position.set(-sideX * 2.24 * PX, -2.35 * PX, 0);
    vamWrapIn.rotation.y = sideX > 0 ? -Math.PI / 2 : Math.PI / 2;
    vambraceGroup.add(vamWrapIn);

    // 2 Overlapping Tiered Forearm Cuff Lames (upper 0.34 * PX, lower wrist flare 0.22 * PX)
    const cuffUpper = createThickLame({
      w: 4.8 * PX,
      h: 1.55 * PX,
      thickness: 0.32 * PX,
      backMat: vambraceGold,
      faceMat: cuirassLameMat,
      anchorTop: true,
      renderOrder: 5,
    });
    cuffUpper.position.set(sideX * 2.4 * PX, -0.55 * PX, 0);
    cuffUpper.rotation.y = sideX > 0 ? Math.PI / 2 : -Math.PI / 2;
    cuffUpper.rotation.x = -0.16;
    vambraceGroup.add(cuffUpper);

    const cuffLower = createThickLame({
      w: 4.7 * PX,
      h: 1.45 * PX,
      thickness: 0.2 * PX,
      backMat: vambraceSteel,
      faceMat: cuirassLameMat,
      anchorTop: true,
      renderOrder: 5,
    });
    cuffLower.position.set(sideX * 2.44 * PX, -2.3 * PX, 0);
    cuffLower.rotation.y = sideX > 0 ? Math.PI / 2 : -Math.PI / 2;
    cuffLower.rotation.x = -0.12;
    vambraceGroup.add(cuffLower);

    // Raised beveled forearm ridge fin
    const ridgeBlade = new THREE.Mesh(
      trackGeo(roundedBox(0.3 * PX, 3.6 * PX, 0.72 * PX, PX * 0.05, 1)),
      vambraceGold,
    );
    ridgeBlade.position.set(sideX * 2.58 * PX, -2.3 * PX, -0.15 * PX);
    vambraceGroup.add(ridgeBlade);

    // Winged articulated elbow couter fan (tilts dynamically with forearmPivot!)
    const elbowCopPivot = new THREE.Group();
    elbowCopPivot.position.set(0, -0.32 * PX, -2.42 * PX);
    const elbowCop = new THREE.Mesh(
      trackGeo(roundedBox(2.45 * PX, 1.4 * PX, 0.62 * PX, PX * 0.1, 1)),
      vambraceGold,
    );
    elbowCopPivot.add(elbowCop);
    const elbowWing = createThickLame({
      w: 2.85 * PX,
      h: 1.75 * PX,
      thickness: 0.14 * PX,
      backMat: vambraceSteel,
      faceMat: pauldronSheet,
      renderOrder: 5,
    });
    elbowWing.position.set(sideX * 0.65 * PX, 0.2 * PX, -0.26 * PX);
    elbowWing.rotation.y = Math.PI + sideX * 0.28;
    elbowWing.rotation.x = -0.18;
    elbowCopPivot.add(elbowWing);
    vambraceGroup.add(elbowCopPivot);

    tagInspectable(vambraceGroup, vambracePartId, inspectables);
    registerExplodable(vambraceGroup, sideX * 0.42, -0.05, 0.18);

    return {
      shoulderPivot,
      forearmPivot,
      upperArm,
      forearm,
      upperArmSecondSkin,
      forearmSecondSkin,
      sleeveCuff,
      upperJacketSleeve,
      pauldronGroup,
      pauldronInnerPivot,
      elbowCopPivot,
      vambraceGroup,
      wristBand,
      wristStud,
    };
  };

  const leftArm = createArmRig(
    1,
    'LeftArm',
    'armor_pauldron_left',
    pauldronLSheetMat,
    pauldronLSteelMat,
    pauldronLGoldMat,
    'armor_vambrace_left',
    vambraceLSheetMat,
    vambraceLSteelMat,
    vambraceLGoldMat,
  );
  const rightArm = createArmRig(
    -1,
    'RightArm',
    'armor_pauldron_right',
    pauldronRSheetMat,
    pauldronRSteelMat,
    pauldronRGoldMat,
    'armor_vambrace_right',
    vambraceRSheetMat,
    vambraceRSteelMat,
    vambraceRGoldMat,
  );

  // Small wooden mannequin wrist/hand pegs protruding just under coat sleeve cuffs in Stand View
  const standHandGeo = trackGeo(roundedBox(2.5 * PX, 1.65 * PX, 2.5 * PX, PX * 0.08));
  const standHandL = new THREE.Mesh(standHandGeo, standOakMat);
  standHandL.position.set(0, -4.75 * PX, 0);
  standHandL.visible = false;
  leftArm.forearmPivot.add(standHandL);
  const standHandR = new THREE.Mesh(standHandGeo, standOakMat);
  standHandR.position.set(0, -4.75 * PX, 0);
  standHandR.visible = false;
  rightArm.forearmPivot.add(standHandR);

  // --- HELD ITEMS (all upgraded to multi-layer pixel sheets + animated auras!) ---
  const itemMount = new THREE.Group();
  itemMount.position.set(0, -4.9 * PX, 1.45 * PX);
  itemMount.rotation.x = Math.PI * 0.38;
  rightArm.forearmPivot.add(itemMount);

  // 1. Multi-layer Pixel Pickaxe + Shimmer Aura Sheets
  const pickaxeGroup = new THREE.Group();
  itemMount.add(pickaxeGroup);
  const pickLayers = createMultiLayerSheet({
    w: 9.8 * PX,
    h: 11.8 * PX,
    layers: 3,
    layerGap: 0.28 * PX,
    coreMat: pickaxeCoreMat,
    anchorBottom: true,
    renderOrder: 6,
  });
  pickLayers.position.set(0, -0.8 * PX, 0);
  pickLayers.rotation.y = Math.PI / 2;
  pickaxeGroup.add(pickLayers);

  const pickAuraSheets = createMultiLayerSheet({
    w: 10.6 * PX,
    h: 12.6 * PX,
    layers: 2,
    layerGap: 0.92 * PX,
    coreMat: pickaxeAuraMat,
    anchorBottom: true,
    renderOrder: 7,
    castShadow: false,
  });
  pickAuraSheets.position.set(0, -0.8 * PX, 0);
  pickAuraSheets.rotation.y = Math.PI / 2;
  pickaxeGroup.add(pickAuraSheets);

  // 2. Multi-layer Iron Cage Lantern + Crossed Glowing Flame Sheets
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0, 0.2 * PX, 0.6 * PX);
  lanternGroup.rotation.x = -Math.PI * 0.38;
  itemMount.add(lanternGroup);
  const lanternHook = new THREE.Mesh(trackGeo(roundedBox(1.8 * PX, 0.35 * PX, 0.35 * PX, PX * 0.04)), ironFrameMat);
  lanternHook.position.set(0, -0.35 * PX, 0);
  lanternGroup.add(lanternHook);
  const lanternCap = new THREE.Mesh(trackGeo(roundedBox(3.6 * PX, 0.52 * PX, 3.6 * PX, PX * 0.08)), ironFrameMat);
  lanternCap.position.set(0, -0.95 * PX, 0);
  lanternGroup.add(lanternCap);
  const lanternBase = new THREE.Mesh(trackGeo(roundedBox(3.8 * PX, 0.58 * PX, 3.8 * PX, PX * 0.08)), ironFrameMat);
  lanternBase.position.set(0, -4.85 * PX, 0);
  lanternGroup.add(lanternBase);

  const cageW = 3.25 * PX;
  const cageH = 3.9 * PX;
  const cageY = -2.9 * PX;
  const cageF = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(cageW, cageH)), lanternCageMat);
  cageF.position.set(0, cageY, cageW * 0.5);
  lanternGroup.add(cageF);
  const cageB = cageF.clone();
  cageB.position.set(0, cageY, -cageW * 0.5);
  cageB.rotation.y = Math.PI;
  lanternGroup.add(cageB);
  const cageL = cageF.clone();
  cageL.position.set(cageW * 0.5, cageY, 0);
  cageL.rotation.y = Math.PI / 2;
  lanternGroup.add(cageL);
  const cageR = cageF.clone();
  cageR.position.set(-cageW * 0.5, cageY, 0);
  cageR.rotation.y = -Math.PI / 2;
  lanternGroup.add(cageR);

  const lanternFlameGroup = new THREE.Group();
  lanternFlameGroup.position.set(0, -2.95 * PX, 0);
  lanternGroup.add(lanternFlameGroup);
  const flameA = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.6 * PX, 3.1 * PX)), lanternFlameMat);
  flameA.renderOrder = 8;
  flameA.castShadow = false;
  const flameB = flameA.clone();
  flameB.rotation.y = Math.PI / 2;
  const flameC = flameA.clone();
  flameC.rotation.y = Math.PI / 4;
  lanternFlameGroup.add(flameA, flameB, flameC);

  const lanternLight = new THREE.PointLight(0xffb55c, 2.1, 4.2, 2);
  lanternLight.position.set(0, -2.95 * PX, 0.35 * PX);
  lanternGroup.add(lanternLight);

  // 3. Multi-layer Pixel Sword + Twin Glowing Energy Aura Sheets
  const swordGroup = new THREE.Group();
  itemMount.add(swordGroup);
  const swordLayers = createMultiLayerSheet({
    w: 7.1 * PX,
    h: 15.6 * PX,
    layers: 3,
    layerGap: 0.28 * PX,
    coreMat: swordCoreMat,
    anchorBottom: true,
    renderOrder: 6,
  });
  swordLayers.position.set(0, -1.6 * PX, 0);
  swordLayers.rotation.y = Math.PI / 2;
  swordGroup.add(swordLayers);

  const swordAuraSheets = createMultiLayerSheet({
    w: 7.9 * PX,
    h: 16.4 * PX,
    layers: 2,
    layerGap: 0.94 * PX,
    coreMat: swordAuraMat,
    anchorBottom: true,
    renderOrder: 7,
    castShadow: false,
  });
  swordAuraSheets.position.set(0, -1.6 * PX, 0);
  swordAuraSheets.rotation.y = Math.PI / 2;
  swordGroup.add(swordAuraSheets);

  tagInspectable(pickaxeGroup, 'held_item', inspectables);
  tagInspectable(lanternGroup, 'held_item', inspectables);
  tagInspectable(swordGroup, 'held_item', inspectables);
  registerExplodable(itemMount, -0.35, -0.05, 0.42);

  // --- LEGS WITH 3-TIER CASCADING GREAVES, WINGED KNEE POLEYN & SABATONS ---
  const createLegRig = (
    sideX: number,
    name: string,
    greavePartId: InspectablePartId,
    greaveSheet: THREE.MeshStandardMaterial,
    greaveSteel: THREE.MeshStandardMaterial,
    greaveGold: THREE.MeshStandardMaterial,
  ) => {
    const hipLegPivot = new THREE.Group();
    hipLegPivot.name = name;
    hipLegPivot.position.set(sideX * 2.02 * PX, 0, 0);
    hipsPivot.add(hipLegPivot);

    const thigh = new THREE.Mesh(
      trackGeo(roundedBox(4 * PX, 6.1 * PX, 4 * PX, PX * 0.14)),
      thighMainMats,
    );
    thigh.position.set(0, -3.0 * PX, 0);
    hipLegPivot.add(thigh);

    const thighSecondSkin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.18 * PX, 6.2 * PX, 4.18 * PX)),
      [
        thighSideSkinMat,
        thighSideSkinMat,
        skinOverlayCapClearMat,
        skinOverlayCapClearMat,
        thighFrontSkinMat,
        thighBackSkinMat,
      ],
    );
    thighSecondSkin.position.set(0, -3.0 * PX, 0);
    thighSecondSkin.renderOrder = 2;
    thighSecondSkin.castShadow = false;
    hipLegPivot.add(thighSecondSkin);
    tagInspectable(thighSecondSkin, 'skin_overlay', inspectables);

    const kneePivot = new THREE.Group();
    kneePivot.name = `${name}Knee`;
    kneePivot.position.set(0, -5.95 * PX, 0);
    hipLegPivot.add(kneePivot);

    const shin = new THREE.Mesh(
      trackGeo(roundedBox(3.96 * PX, 3.0 * PX, 3.96 * PX, PX * 0.12)),
      shinMainMats,
    );
    shin.position.set(0, -1.5 * PX, 0);
    kneePivot.add(shin);

    const shinSecondSkin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.14 * PX, 3.14 * PX, 4.14 * PX)),
      [
        shinSideSkinMat,
        shinSideSkinMat,
        skinOverlayCapClearMat,
        skinOverlayCapClearMat,
        shinFrontSkinMat,
        shinBackSkinMat,
      ],
    );
    shinSecondSkin.position.set(0, -1.5 * PX, 0);
    shinSecondSkin.renderOrder = 2;
    shinSecondSkin.castShadow = false;
    kneePivot.add(shinSecondSkin);
    tagInspectable(shinSecondSkin, 'skin_overlay', inspectables);

    // 3-Tier Cascading Greave Lames + Winged Diamond Knee Poleyn + Ankle Flange
    const greaveGroup = new THREE.Group();
    greaveGroup.name = `${name}Greave`;
    kneePivot.add(greaveGroup);

    // Tier 1-3 Front Cascading Shin Lames (0.38 -> 0.28 -> 0.18 * PX)
    const shinLameSpecs = [
      { y: 0.42, z: 2.34, w: 4.6, h: 2.1, thick: 0.38, tilt: -0.14 },
      { y: -1.15, z: 2.4, w: 4.5, h: 2.0, thick: 0.28, tilt: -0.1 },
      { y: -2.6, z: 2.42, w: 4.4, h: 1.85, thick: 0.18, tilt: -0.07 },
    ];
    for (let i = 0; i < shinLameSpecs.length; i++) {
      const s = shinLameSpecs[i];
      const lame = createThickLame({
        w: s.w * PX,
        h: s.h * PX,
        thickness: s.thick * PX,
        backMat: i === 0 ? greaveGold : greaveSteel,
        faceMat: greaveSheet,
        anchorTop: true,
        renderOrder: 5 + i,
      });
      lame.position.set(0, s.y * PX, s.z * PX);
      lame.rotation.x = s.tilt;
      greaveGroup.add(lame);
      if (i === 0) addSheetGlintOverlay(lame, s.w * PX, s.h * PX, s.thick * 0.5 * PX + 0.08 * PX);
    }

    // Beveled outer shin guard lame
    const greaveSideOut = createThickLame({
      w: 4.4 * PX,
      h: 4.15 * PX,
      thickness: 0.26 * PX,
      backMat: greaveSteel,
      faceMat: greaveSheet,
      renderOrder: 4,
    });
    greaveSideOut.position.set(sideX * 2.3 * PX, -1.75 * PX, 0);
    greaveSideOut.rotation.y = sideX > 0 ? Math.PI / 2 : -Math.PI / 2;
    greaveGroup.add(greaveSideOut);

    const greaveB = createThickLame({
      w: 4.3 * PX,
      h: 3.7 * PX,
      thickness: 0.22 * PX,
      backMat: greaveSteel,
      faceMat: greaveSheet,
      renderOrder: 4,
    });
    greaveB.position.set(0, -1.85 * PX, -2.26 * PX);
    greaveB.rotation.y = Math.PI;
    greaveGroup.add(greaveB);

    // Gilded ankle cuff flange
    const ankleFlange = new THREE.Mesh(
      trackGeo(roundedBox(4.78 * PX, 0.72 * PX, 4.78 * PX, PX * 0.08, 1)),
      greaveGold,
    );
    ankleFlange.position.set(0, -3.55 * PX, 0.05 * PX);
    greaveGroup.add(ankleFlange);

    // Floating winged diamond knee poleyn
    const kneePoleyn = new THREE.Group();
    kneePoleyn.position.set(0, 0.16 * PX, 2.74 * PX);
    const kneeBoss = new THREE.Mesh(
      trackGeo(roundedBox(1.55 * PX, 1.55 * PX, 0.45 * PX, PX * 0.08, 1)),
      greaveGold,
    );
    kneeBoss.rotation.z = Math.PI / 4;
    kneePoleyn.add(kneeBoss);
    const kneeWingGeo = trackGeo(roundedBox(1.15 * PX, 0.72 * PX, 0.22 * PX, PX * 0.04, 1));
    const kwOut = new THREE.Mesh(kneeWingGeo, greaveSteel);
    kwOut.position.set(sideX * 1.15 * PX, 0.05 * PX, -0.18 * PX);
    kwOut.rotation.y = sideX * -0.45;
    kneePoleyn.add(kwOut);
    const kwIn = new THREE.Mesh(kneeWingGeo, greaveSteel);
    kwIn.position.set(-sideX * 1.1 * PX, 0.05 * PX, -0.18 * PX);
    kwIn.rotation.y = sideX * 0.45;
    kneePoleyn.add(kwIn);
    greaveGroup.add(kneePoleyn);

    tagInspectable(greaveGroup, greavePartId, inspectables);
    registerExplodable(greaveGroup, sideX * 0.34, -0.05, 0.24);

    // Boots / Sabatons flush at y = 0
    const bootGroup = new THREE.Group();
    kneePivot.add(bootGroup);

    const bootCuff = new THREE.Mesh(trackGeo(roundedBox(4.42 * PX, 1.05 * PX, 4.46 * PX, PX * 0.1)), bootMat);
    bootCuff.position.set(0, -2.95 * PX, 0.04 * PX);
    bootGroup.add(bootCuff);
    const bootBody = new THREE.Mesh(trackGeo(roundedBox(4.24 * PX, 2.25 * PX, 4.5 * PX, PX * 0.14)), bootMat);
    bootBody.position.set(0, -4.3 * PX, 0.25 * PX);
    bootGroup.add(bootBody);
    const bootSole = new THREE.Mesh(trackGeo(roundedBox(4.36 * PX, 0.75 * PX, 4.85 * PX, PX * 0.08)), bootSoleMat);
    bootSole.position.set(0, -5.675 * PX, 0.36 * PX);
    bootGroup.add(bootSole);

    tagInspectable(bootGroup, 'boots', inspectables);

    // Clean bare skin foot flush at y = 0 shown when Armor (and all clothing) is removed
    const bareFoot = new THREE.Mesh(
      trackGeo(roundedBox(3.96 * PX, 3.05 * PX, 3.96 * PX, PX * 0.12)),
      skinMat,
    );
    bareFoot.name = `${name}BareFoot`;
    bareFoot.position.set(0, -4.525 * PX, 0);
    bareFoot.visible = false;
    kneePivot.add(bareFoot);

    return {
      hipLegPivot,
      kneePivot,
      thigh,
      shin,
      thighSecondSkin,
      shinSecondSkin,
      greaveGroup,
      bootGroup,
      bootCuff,
      bootBody,
      bareFoot,
    };
  };

  const leftLeg = createLegRig(
    1,
    'LeftLeg',
    'armor_greave_left',
    greaveLSheetMat,
    greaveLSteelMat,
    greaveLGoldMat,
  );
  const rightLeg = createLegRig(
    -1,
    'RightLeg',
    'armor_greave_right',
    greaveRSheetMat,
    greaveRSteelMat,
    greaveRGoldMat,
  );

  // Build Solo Leveling Armor, Hairstyle, Dual Daggers & Animated Pixel Aura rig
  const soloRig = createSoloLevelingRig({
    group,
    hipsPivot,
    torsoPivot,
    headPivot,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftForearmPivot: leftArm.forearmPivot,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightForearmPivot: rightArm.forearmPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightKneePivot: rightLeg.kneePivot,
    leftHipLegPivot: leftLeg.hipLegPivot,
    rightHipLegPivot: rightLeg.hipLegPivot,
    maxAnisotropy,
    glintTex: knightTex.enchantGlint,
    inspectables,
    registerExplodable,
    trackGeo,
    trackMat,
  });

  setShadowFlags(group, true, true);
  cheekL.castShadow = false;
  cheekR.castShadow = false;
  setShadowFlags(nosePivot, false, true);
  setShadowFlags(leftEye.eyeGroup, false, true);
  setShadowFlags(rightEye.eyeGroup, false, true);
  setShadowFlags(leftEye.browPivot, true, true);
  setShadowFlags(rightEye.browPivot, true, true);
  visorPlate.castShadow = false;
  visorPlate.receiveShadow = true;
  setShadowFlags(plumeVaneL, false, false);
  setShadowFlags(plumeVaneR, false, false);
  setShadowFlags(goggleLensL, false, false);
  setShadowFlags(goggleLensR, false, false);
  setShadowFlags(lanternFlameGroup, false, false);
  setShadowFlags(swordAuraSheets, false, false);
  setShadowFlags(pickAuraSheets, false, false);
  setShadowFlags(audioRingsL, false, false);
  setShadowFlags(audioRingsR, false, false);
  setShadowFlags(filigreePlastron, false, false);
  setShadowFlags(backWingLPivot, false, false);
  setShadowFlags(backWingRPivot, false, false);
  const skinOverlayTargets: THREE.Object3D[] = [
    headSecondSkinGroup,
    torsoSecondSkin,
    leftArm.upperArmSecondSkin,
    leftArm.forearmSecondSkin,
    rightArm.upperArmSecondSkin,
    rightArm.forearmSecondSkin,
    leftLeg.thighSecondSkin,
    leftLeg.shinSecondSkin,
    rightLeg.thighSecondSkin,
    rightLeg.shinSecondSkin,
    helmetSecondSkin,
  ];
  for (const so of skinOverlayTargets) {
    setShadowFlags(so, false, true);
  }
  for (const gm of glintMeshes) {
    gm.castShadow = false;
    gm.receiveShadow = false;
  }

  // --- SECOND-ORDER SPRING BANK (hair bangs, side locks, crown tufts, nape, tassets) ---
  const springs = {
    bangL: createSpring(0, 125, 10.5, 0.52),
    bangC: createSpring(0, 110, 9.8, 0.55),
    bangR: createSpring(0, 132, 11.2, 0.48),
    sideL: createSpring(0, 95, 9.2, 0.42),
    sideR: createSpring(0, 95, 9.2, 0.42),
    tuftA: createSpring(0, 100, 8.8, 0.5),
    tuftB: createSpring(0, 105, 9.2, 0.46),
    nape: createSpring(0, 90, 8.5, 0.48),
    tassetFL: createSpring(0.08, 120, 11.5, 0.72),
    tassetFR: createSpring(0.08, 120, 11.5, 0.72),
    tassetBL: createSpring(-0.08, 120, 11.5, 0.72),
    tassetBR: createSpring(-0.08, 120, 11.5, 0.72),
    fabricFront: createSpring(0.06, 86, 8.2, 0.78),
    fabricBack: createSpring(-0.1, 78, 7.6, 0.85),
    fabricHipL: createSpring(0.1, 84, 8.0, 0.62),
    fabricHipR: createSpring(-0.1, 84, 8.0, 0.62),
    fabricRibbonL: createSpring(-0.16, 68, 7.0, 0.82),
    fabricRibbonR: createSpring(-0.16, 68, 7.0, 0.82),
    // Independent 2.5D animated drawing face springs
    browLY: createSpring(0, 190, 12.5, 0.65),
    browRY: createSpring(0, 175, 11.8, 0.65),
    browLRot: createSpring(0, 185, 12.0, 0.55),
    browRRot: createSpring(0, 172, 11.4, 0.55),
    noseY: createSpring(0, 220, 13.0, 0.35),
    noseScaleZ: createSpring(1, 240, 12.0, 0.5),
    noseRotZ: createSpring(0, 190, 10.5, 0.45),
    pupilPop: createSpring(1, 260, 13.5, 0.5),
  };

  let prevHeadRotY = 0;
  let prevHeadRotX = 0;
  let prevHipY = 0;
  // Interactive pointer look target & face boop timers
  let lookTargetX = 0;
  let lookTargetY = 0;
  let lookTargetActive = false;
  let eyeBoopTimer = 0;
  let browBoopTimer = 0;
  let noseBoopTimer = 0;

  const applyOutfitAndCustomization = (): void => {
    const isKnight = outfitMode === 'knight';
    const isSolo = outfitMode === 'solo';
    const standMode = customization.showcaseStand;
    const showKnightArmor = isKnight && customization.showArmor;
    const showSoloArmor = isSolo && customization.showArmor;
    const bareBody = (isKnight || isSolo) && !customization.showArmor;
    const showHairstyle = customization.showBangs;

    showcaseStandGroup.visible = standMode;

    // Bandana/Helmet is included as part of the Knight armor!
    const wearingBandana = showKnightArmor || (!isKnight && !isSolo && !standMode && customization.headgear === 'bandana');
    const wearingCrownCap = wearingBandana || (!isKnight && !isSolo && !standMode && customization.headgear === 'beanie');
    bandanaGroup.visible = wearingBandana;
    beanieGroup.visible = !isKnight && !isSolo && !standMode && customization.headgear === 'beanie';
    headphonesGroup.visible = !isKnight && !isSolo && !standMode && customization.headgear === 'headphones';
    gogglesGroup.visible = !isKnight && !isSolo && !standMode && customization.headgear === 'goggles';

    // Hairstyle equips hair, eyes, eyebrows, cheek blush & shallow face core together (hidden on armor stand)
    headCoreGroup.visible = !standMode && showHairstyle;
    bareHeadMesh.visible = !standMode && !showHairstyle;
    hairGroup.visible = !standMode && showHairstyle && !isSolo;
    leftEye.eyeGroup.visible = !standMode && showHairstyle;
    rightEye.eyeGroup.visible = !standMode && showHairstyle;
    leftEye.browPivot.visible = !standMode && showHairstyle;
    rightEye.browPivot.visible = !standMode && showHairstyle;
    cheekL.visible = !standMode && showHairstyle && !isSolo;
    cheekR.visible = !standMode && showHairstyle && !isSolo;
    nosePivot.visible = !standMode && showHairstyle;

    // Swap eyes to glowing Shadow Monarch violet amethyst in Solo Leveling mode!
    const soloL1 = soloRig.getLayer1Materials();
    const targetIrisMap = isSolo ? soloL1.eyeIrisViolet : headCubeTex.eyeIris;
    if (eyeIrisTexMat.map !== targetIrisMap) {
      eyeIrisTexMat.map = targetIrisMap;
      eyeIrisTexMat.needsUpdate = true;
    }

    // Tuck top hat-layer crown, cowlick & side flyaways cleanly under Bandana or Beanie
    tuftsGroup.visible = !standMode && showHairstyle && !isSolo && !wearingCrownCap;
    crownTopSculpt.visible = !standMode && showHairstyle && !isSolo && !wearingCrownCap;

    // Bangs & hat-rim toggle + tuck cleanly beneath bandana brim so soft tips frame forehead
    bangsGroup.visible = !standMode && showHairstyle && !isSolo;
    hatFrontRimMesh.visible = !standMode && showHairstyle && !isSolo && !wearingCrownCap;
    setExplodableBase(bangsGroup, 0, 0, wearingBandana ? -0.06 * PX : 0);

    // Original bare body has NO clothes when armor is unequipped; Solo mode uses Layer 1 inner clothing!
    const bareSkinMats = [skinMat, skinMat, skinMat, skinMat, skinMat, skinMat];
    torsoMesh.material = bareBody ? bareSkinMats : isSolo ? soloL1.torso : torsoMainMats;
    leftArm.upperArm.material = bareBody ? bareSkinMats : isSolo ? soloL1.arm : upperArmMainMatsL;
    rightArm.upperArm.material = bareBody ? bareSkinMats : isSolo ? soloL1.arm : upperArmMainMatsR;
    leftArm.forearm.material = bareBody ? bareSkinMats : isSolo ? soloL1.arm : forearmMainMats;
    rightArm.forearm.material = bareBody ? bareSkinMats : isSolo ? soloL1.arm : forearmMainMats;
    leftLeg.thigh.material = bareBody ? bareSkinMats : isSolo ? soloL1.leg : thighMainMats;
    leftLeg.shin.material = bareBody ? bareSkinMats : isSolo ? soloL1.leg : shinMainMats;
    rightLeg.thigh.material = bareBody ? bareSkinMats : isSolo ? soloL1.leg : thighMainMats;
    rightLeg.shin.material = bareBody ? bareSkinMats : isSolo ? soloL1.leg : shinMainMats;

    // Hide character body limbs & core head/torso when displaying armor on the wooden Showcase Stand
    torsoMesh.visible = !standMode;
    neckMesh.visible = !standMode;
    standHandL.visible = standMode;
    standHandR.visible = standMode;
    leftArm.upperArm.visible = !standMode;
    leftArm.forearm.visible = !standMode;
    rightArm.upperArm.visible = !standMode;
    rightArm.forearm.visible = !standMode;
    leftLeg.thigh.visible = !standMode;
    leftLeg.shin.visible = !standMode;
    rightLeg.thigh.visible = !standMode;
    rightLeg.shin.visible = !standMode;

    // Waist belt, buckle, pouch & boots hidden on bare body, Solo armor, or Showcase Stand
    belt.visible = !bareBody && !isSolo;
    buckle.visible = !bareBody && !isSolo;
    beltPouch.visible = !bareBody && !isSolo;
    pouchClasp.visible = !bareBody && !isSolo;
    leftLeg.bootGroup.visible = !standMode && !bareBody && !isSolo;
    rightLeg.bootGroup.visible = !standMode && !bareBody && !isSolo;
    leftLeg.bareFoot.visible = !standMode && bareBody;
    rightLeg.bareFoot.visible = !standMode && bareBody;

    // Boots turn into forged sabatons in Knight mode
    leftLeg.bootCuff.material = isKnight ? sabatonSteelMat : bootMat;
    leftLeg.bootBody.material = isKnight ? sabatonSteelMat : bootMat;
    rightLeg.bootCuff.material = isKnight ? sabatonSteelMat : bootMat;
    rightLeg.bootBody.material = isKnight ? sabatonSteelMat : bootMat;

    // Auto-tuck explorer jacket & conflicting scarf when Knight or Solo armor covers torso
    jacketGroup.visible = !isKnight && !isSolo && customization.showJacket;
    leftArm.upperJacketSleeve.visible = !isKnight && !isSolo && customization.showJacket;
    rightArm.upperJacketSleeve.visible = !isKnight && !isSolo && customization.showJacket;
    leftArm.sleeveCuff.visible = !isKnight && !isSolo && customization.showJacket;
    rightArm.sleeveCuff.visible = !isKnight && !isSolo && customization.showJacket;
    scarfGroup.visible = !standMode && !isKnight && !isSolo && customization.showScarf;
    scarfTailBack.visible = customization.backGear === 'none';

    // Knight floating armor pack visibility
    knightTorsoArmorGroup.visible = showKnightArmor;
    leftArm.pauldronGroup.visible = showKnightArmor;
    rightArm.pauldronGroup.visible = showKnightArmor;
    leftArm.vambraceGroup.visible = showKnightArmor;
    rightArm.vambraceGroup.visible = showKnightArmor;
    leftLeg.greaveGroup.visible = showKnightArmor && !standMode;
    rightLeg.greaveGroup.visible = showKnightArmor && !standMode;

    // Hide plain wristbands under vambraces, Solo bracers, or on bare body / stand
    leftArm.wristBand.visible = !standMode && !bareBody && !showKnightArmor && !showSoloArmor;
    leftArm.wristStud.visible = !standMode && !bareBody && !showKnightArmor && !showSoloArmor;
    rightArm.wristBand.visible = !standMode && !bareBody && !showKnightArmor && !showSoloArmor;
    rightArm.wristStud.visible = !standMode && !bareBody && !showKnightArmor && !showSoloArmor;

    // Back gear & held items (Solo Leveling Armor uses dual daggers instead of generic Knight sword; suppressed on Stand View)
    backpackGroup.visible = !standMode && customization.backGear === 'backpack';
    capePivot.visible = !standMode && customization.backGear === 'cape';
    pickaxeGroup.visible = !standMode && customization.heldItem === 'pickaxe';
    lanternGroup.visible = !standMode && customization.heldItem === 'lantern';
    swordGroup.visible = !standMode && customization.heldItem === 'sword' && !showSoloArmor;
    lanternLight.visible = !standMode && customization.heldItem === 'lantern';

    // Match eyebrows to raven-black Jinwoo hair in Solo Leveling mode
    browLayerMat.color.setHex(isSolo ? 0x1a1c28 : 0xffffff);
    browLayerMat.needsUpdate = true;

    // Enchanted glint shimmer shells (part of Knight armor when worn)
    const showGlint = showKnightArmor && customization.enchanted;
    for (const gm of glintMeshes) {
      gm.visible = showGlint;
    }

    // Attach leg collision proxy boxes once (idempotent check)
    if (legColliderMeshes.length === 0) {
      const colGeo = trackGeo(new THREE.BoxGeometry(4.2 * PX, 10.6 * PX, 4.2 * PX));
      const colL = new THREE.Mesh(colGeo, colliderMat);
      colL.position.set(0, -5.2 * PX, 0);
      colL.renderOrder = 18;
      colL.raycast = () => {};
      leftLeg.hipLegPivot.add(colL);
      const colR = new THREE.Mesh(colGeo, colliderMat);
      colR.position.set(0, -5.2 * PX, 0);
      colR.renderOrder = 18;
      colR.raycast = () => {};
      rightLeg.hipLegPivot.add(colR);
      legColliderMeshes.push(colL, colR);
    }

    // Thin pixelated fabric layer visibility (part of Knight armor / worn outfits, hidden on bare body or Solo mode which uses its own coat tails)
    const fabOpacity = clamp(customization.fabricOpacity, 0, 1);
    fabricRoot.visible = !bareBody && !isSolo && customization.showFabric && fabOpacity > 0.005;
    // Hide back tabard & collar ribbons when cape/backpack occupies the back so zero clipping
    const clearBack = customization.backGear === 'none' || standMode;
    fabricBackPivot.visible = clearBack;
    fabricRibbonLPivot.visible = clearBack;
    fabricRibbonRPivot.visible = clearBack;
    const hasArmor = isKnight && customization.showArmor;
    setExplodableBase(collarFringeFront, 0, hasArmor ? 10.95 * PX : 10.72 * PX, hasArmor ? 3.42 * PX : 2.38 * PX);
    setExplodableBase(collarFringeBack, 0, hasArmor ? 10.95 * PX : 10.72 * PX, hasArmor ? -3.34 * PX : -2.35 * PX);
    collarFringeBack.visible = clearBack;
    // Pull tabards slightly closer to waist when wearing sleek Explorer clothes
    setExplodableBase(fabricFrontPivot, 0, 2.75 * PX, hasArmor ? 3.16 * PX : 2.52 * PX);
    setExplodableBase(fabricBackPivot, 0, 2.75 * PX, hasArmor ? -3.16 * PX : -2.52 * PX);
    setExplodableBase(fabricHipLPivot, hasArmor ? 4.68 * PX : 4.22 * PX, 2.85 * PX, 0.05 * PX);
    setExplodableBase(fabricHipRPivot, hasArmor ? -4.68 * PX : -4.22 * PX, 2.85 * PX, 0.05 * PX);

    for (const fm of fabricMats) {
      fm.opacity = fabOpacity;
      fm.depthWrite = false;
      fm.needsUpdate = true;
    }

    // Whole-Body 2nd-Skin Overlay Layer visibility (part of Knight armor when worn; Solo uses its own Layer 3 rune overlay!)
    const skinOverlayOpacity = clamp(0.45 + 0.55 * fabOpacity, 0.45, 1);
    const showSkinOverlay = isSolo || standMode
      ? false
      : isKnight
        ? showKnightArmor && customization.showSkinLayer
        : customization.showSkinLayer;
    for (const so of skinOverlayTargets) {
      if (so === headSecondSkinGroup) {
        so.visible = showSkinOverlay && showHairstyle;
      } else if (so === helmetSecondSkin) {
        so.visible = showSkinOverlay && bandanaGroup.visible;
      } else {
        so.visible = showSkinOverlay;
      }
    }
    helmetPlumeRibbonPivot.visible = bandanaGroup.visible && customization.showFabric && fabOpacity > 0.005;
    for (const sm of skinOverlayMats) {
      sm.opacity = skinOverlayOpacity;
      sm.depthWrite = false;
      sm.needsUpdate = true;
    }

    // Update Solo Leveling Armor & Hairstyle rig visibility
    soloRig.applyState({
      active: isSolo,
      showArmor: customization.showArmor,
      showHair: showHairstyle,
      showSkin: customization.showSkinLayer,
      showFabric: customization.showFabric,
      enchanted: customization.enchanted,
      fabricOpacity: fabOpacity,
      tipBlurFade: customization.tipBlurFade,
      coatDissolveHem: customization.coatDissolveHem,
      showcaseStand: standMode,
      showBones: customization.showBones,
      heldItem: customization.heldItem,
    });

    // Bone skeleton debug overlay
    const showBones = customization.showBones;
    for (const col of legColliderMeshes) {
      col.visible = showBones;
    }
    for (const panel of clothPanels) {
      for (const bv of panel.boneVisuals) {
        bv.joint.visible = showBones && fabricRoot.visible && panel.pivot.visible;
        bv.rod.visible = showBones && fabricRoot.visible && panel.pivot.visible;
      }
    }
    for (const bv of helmetClothBoneVisuals) {
      bv.joint.visible = showBones && helmetPlumeRibbonPivot.visible;
      bv.rod.visible = showBones && helmetPlumeRibbonPivot.visible;
    }
  };

  const refreshFabricTextures = (force = false): void => {
    const [b, a, t] = getFabricPalette();
    const fade = clamp(customization.tipBlurFade, 0, 1);
    if (!force && b === fabBase && a === fabAccent && t === fabTrim && Math.abs(fade - lastTipBlurFade) < 0.005) {
      return;
    }
    fabBase = b;
    fabAccent = a;
    fabTrim = t;
    lastTipBlurFade = fade;
    const prev = fabricTex;
    fabricTex = createPixelFabricTextureBundle(fabBase, fabAccent, fabTrim, maxAnisotropy, lastTipBlurFade);
    fabricFrontMat.map = fabricTex.frontTabard;
    fabricBackMat.map = fabricTex.backTabard;
    fabricFlapMat.map = fabricTex.hipFlap;
    fabricRibbonMat.map = fabricTex.shoulderRibbon;
    fabricCollarMat.map = fabricTex.collarFringe;
    helmetTailMat.map = fabricTex.helmetTail;
    for (const fm of fabricMats) {
      fm.needsUpdate = true;
    }
    prev.dispose();

    const prevWisp = hairWispTex;
    hairWispTex = createPixelHairWispTexture(
      currentTheme.hairBase,
      currentTheme.hairHighlight,
      currentTheme.hairShadow,
      maxAnisotropy,
      lastTipBlurFade,
    );
    hairWispMat.map = hairWispTex;
    hairWispMat.needsUpdate = true;
    prevWisp.dispose();

    const prevHairSheets = hairSheetTex;
    hairSheetTex = createPixelHairSheetBundle(currentTheme, maxAnisotropy, lastTipBlurFade);
    hairBangSheetMat.map = hairSheetTex.bangLock;
    hairBangOverMat.map = hairSheetTex.bangOver;
    hairBangOuterMat.map = hairSheetTex.bangLock;
    hairSideSheetMat.map = hairSheetTex.sideLock;
    hairSideOuterMat.map = hairSheetTex.sideLock;
    hairBackSheetMat.map = hairSheetTex.backCurtain;
    hairCrownDriftMat.map = hairSheetTex.crownDrift;
    hairTuftSheetMat.map = hairSheetTex.tuftFin;
    hairFlyawayMat.map = hairSheetTex.flyawayWisp;
    for (const hm of allHairSheetMats) {
      hm.needsUpdate = true;
    }
    prevHairSheets.dispose();

    const prevItemSheets = itemSheetTex;
    itemSheetTex = createPixelItemSheetBundle(currentTheme, maxAnisotropy, lastTipBlurFade);
    swordCoreMat.map = itemSheetTex.swordCore;
    swordAuraMat.map = itemSheetTex.swordAura;
    pickaxeCoreMat.map = itemSheetTex.pickaxeCore;
    pickaxeAuraMat.map = itemSheetTex.pickaxeAura;
    lanternCageMat.map = itemSheetTex.lanternCage;
    lanternFlameMat.map = itemSheetTex.lanternFlame;
    capeBannerMat.map = itemSheetTex.capeBanner;
    capeBannerOuterMat.map = itemSheetTex.capeBanner;
    packFlapMat.map = itemSheetTex.packFlap;
    scarfTailMat.map = itemSheetTex.scarfTail;
    scarfTailOuterMat.map = itemSheetTex.scarfTail;
    bandanaBandMat.map = itemSheetTex.bandanaBand;
    bandanaCrownMat.map = itemSheetTex.bandanaCrown;
    bandanaTailMat.map = itemSheetTex.bandanaTail;
    bandanaTailOuterMat.map = itemSheetTex.bandanaTail;
    beanieFinMat.map = itemSheetTex.beanieFin;
    audioRingMat.map = itemSheetTex.audioRing;
    goggleLensSheetMat.map = itemSheetTex.goggleLens;
    for (const im of [
      swordCoreMat,
      swordAuraMat,
      pickaxeCoreMat,
      pickaxeAuraMat,
      lanternCageMat,
      lanternFlameMat,
      capeBannerMat,
      capeBannerOuterMat,
      packFlapMat,
      scarfTailMat,
      scarfTailOuterMat,
      bandanaBandMat,
      bandanaCrownMat,
      bandanaTailMat,
      bandanaTailOuterMat,
      beanieFinMat,
      audioRingMat,
      goggleLensSheetMat,
    ]) {
      im.needsUpdate = true;
    }
    prevItemSheets.dispose();

    const isKnight = outfitMode === 'knight';
    const armorWorn = isKnight && customization.showArmor;
    const themeId = currentTheme.id;
    if (
      force ||
      isKnight !== lastSkinOverlayOutfitKnight ||
      armorWorn !== lastSkinOverlayArmorWorn ||
      themeId !== lastSkinOverlayThemeId ||
      Math.abs(fade - lastSkinOverlayFade) >= 0.005
    ) {
      lastSkinOverlayOutfitKnight = isKnight;
      lastSkinOverlayArmorWorn = armorWorn;
      lastSkinOverlayThemeId = themeId;
      lastSkinOverlayFade = fade;
      const prevSkinTex = skinOverlayTex;
      skinOverlayTex = createBodySecondSkinBundle(
        currentTheme,
        isKnight,
        armorWorn,
        maxAnisotropy,
        lastSkinOverlayFade,
      );
      headSideLSkinMat.map = skinOverlayTex.headSideL;
      headSideRSkinMat.map = skinOverlayTex.headSideR;
      headFrontSkinMat.map = skinOverlayTex.headTrimFront;
      headBackSkinMat.map = skinOverlayTex.headNeckBack;
      torsoFrontSkinMat.map = skinOverlayTex.torsoFront;
      torsoBackSkinMat.map = skinOverlayTex.torsoBack;
      torsoSideSkinMat.map = skinOverlayTex.torsoSide;
      torsoCapSkinMat.map = skinOverlayTex.torsoCap;
      upperArmFrontSkinMat.map = skinOverlayTex.upperArmFront;
      upperArmBackSkinMat.map = skinOverlayTex.upperArmBack;
      upperArmOuterSkinMat.map = skinOverlayTex.upperArmOuter;
      upperArmCapSkinMat.map = skinOverlayTex.upperArmCap;
      forearmFrontSkinMat.map = skinOverlayTex.forearmFront;
      forearmBackSkinMat.map = skinOverlayTex.forearmBack;
      forearmSideSkinMat.map = skinOverlayTex.forearmSide;
      thighFrontSkinMat.map = skinOverlayTex.thighFront;
      thighBackSkinMat.map = skinOverlayTex.thighBack;
      thighSideSkinMat.map = skinOverlayTex.thighSide;
      shinFrontSkinMat.map = skinOverlayTex.shinFront;
      shinBackSkinMat.map = skinOverlayTex.shinBack;
      shinSideSkinMat.map = skinOverlayTex.shinSide;
      for (const sm of skinOverlayMats) {
        sm.needsUpdate = true;
      }

      torsoMainFrontMat.map = skinOverlayTex.torsoMainFront;
      torsoMainBackMat.map = skinOverlayTex.torsoMainBack;
      torsoMainSideMat.map = skinOverlayTex.torsoMainSide;
      torsoMainCapMat.map = skinOverlayTex.torsoMainCap;
      upperArmMainFrontMat.map = skinOverlayTex.upperArmMainFront;
      upperArmMainBackMat.map = skinOverlayTex.upperArmMainBack;
      upperArmMainOuterMat.map = skinOverlayTex.upperArmMainOuter;
      upperArmMainCapMat.map = skinOverlayTex.upperArmMainCap;
      forearmMainFrontMat.map = skinOverlayTex.forearmMainFront;
      forearmMainBackMat.map = skinOverlayTex.forearmMainBack;
      forearmMainSideMat.map = skinOverlayTex.forearmMainSide;
      forearmMainPalmMat.map = skinOverlayTex.forearmMainPalm;
      thighMainFrontMat.map = skinOverlayTex.thighMainFront;
      thighMainBackMat.map = skinOverlayTex.thighMainBack;
      thighMainSideMat.map = skinOverlayTex.thighMainSide;
      shinMainFrontMat.map = skinOverlayTex.shinMainFront;
      shinMainBackMat.map = skinOverlayTex.shinMainBack;
      shinMainSideMat.map = skinOverlayTex.shinMainSide;
      for (const mm of allMainBodyMats) {
        mm.bumpMap = textures.bump;
        mm.needsUpdate = true;
      }
      prevSkinTex.dispose();
    }
  };

  applyOutfitAndCustomization();

  const currentPose: TimPoseState = evaluateTimPose('idle', 0, 'neutral');

  const applyEyeRig = (
    rig: EyeRig,
    trackX: number,
    trackY: number,
    lidClose: number,
    browY: number,
    browRotZ: number,
    pupilScale: number,
    drawBoil: number,
  ): void => {
    // Expressive bigger iris & bold pupil inside shallow eye cavity
    rig.irisGroup.position.x = (-rig.sideX * 0.16 + trackX * 0.24) * PX;
    rig.irisGroup.position.y = trackY * 0.2 * PX;
    rig.irisMesh.scale.set(rig.sideX * pupilScale, pupilScale, 1);
    rig.catchlightSpark.position.x = (rig.sideX * 0.26 + trackX * 0.06 + drawBoil * 0.025) * PX;
    rig.catchlightSpark.position.y = (0.48 + trackY * 0.05) * PX;

    const closeClamped = clamp(lidClose, 0, 1);
    const openStretch = lidClose < 0 ? 1 - lidClose * 0.45 : 1;
    rig.sclera.scale.y = openStretch;

    rig.upperLid.scale.y = Math.max(0.03, closeClamped * 1.04);
    rig.upperLid.position.y = (1.13 - closeClamped * 1.13) * PX;
    rig.upperLid.visible = closeClamped > 0.02;

    // Drawn upper ink lash tracks the eyelid shutter inside the shallow socket
    rig.lashInk.position.y = (1.13 * openStretch - closeClamped * 2.1) * PX;
    rig.lashInk.rotation.z = drawBoil * 0.03 * rig.sideX;

    const cheekLift = Math.max(0, (closeClamped - 0.12) * 0.32);
    rig.lowerLid.scale.y = Math.max(0.04, cheekLift * 1.15);
    rig.lowerLid.position.y = (-1.1 + cheekLift * 0.32) * PX;
    rig.lowerLid.visible = cheekLift > 0.03;

    // Paper-thin painted eyebrow sheet with squash & stretch (preserves sideX symmetry!)
    const yOffset = browY * 0.56 * PX;
    rig.browPivot.position.x = rig.baseBrowX + trackX * 0.1 * PX;
    rig.browPivot.position.y = rig.baseBrowY + yOffset;
    rig.browPivot.position.z = rig.baseBrowZ + Math.abs(browY) * 0.04 * PX;
    rig.browPivot.rotation.z = rig.baseBrowRotZ + browRotZ + drawBoil * 0.02 * rig.sideX;
    const stretch = 1 + Math.min(0.22, Math.abs(browY) * 0.14);
    rig.browMesh.scale.set(rig.sideX / Math.sqrt(stretch), stretch, 1);
  };

  const setOutfitMode = (mode: OutfitMode): void => {
    outfitMode = mode;
    refreshFabricTextures();
    applyOutfitAndCustomization();
  };

  const setTheme = (themeId: TimThemeId): void => {
    currentTheme = TIM_THEMES[themeId];
    const prevTextures = textures;
    textures = createTimTextureBundle(currentTheme, maxAnisotropy);
    const prevHeadCubeTex = headCubeTex;
    headCubeTex = createHeadCubeTextureBundle(currentTheme, maxAnisotropy);

    headCubeFrontMat.map = headCubeTex.front;
    headCubeBackMat.map = headCubeTex.back;
    headCubeLeftMat.map = headCubeTex.left;
    headCubeRightMat.map = headCubeTex.right;
    headCubeTopMat.map = headCubeTex.top;
    headCubeBottomMat.map = headCubeTex.bottom;
    headSocketAoMat.map = headCubeTex.socketAo;
    headSocketAoMat.needsUpdate = true;
    headSocketRimMat.color.set(currentTheme.skinShadow);
    for (const hm of headCubeMats) {
      hm.bumpMap = textures.bump;
      hm.needsUpdate = true;
    }

    hatTopMat.map = headCubeTex.hatTop;
    hatBackMat.map = headCubeTex.hatBack;
    hatSideLMat.map = headCubeTex.hatSideL;
    hatSideRMat.map = headCubeTex.hatSideR;
    hatFrontRimMat.map = headCubeTex.hatFrontRim;
    for (const hcm of allHatCutoutMats) {
      hcm.bumpMap = textures.bump;
      hcm.needsUpdate = true;
    }
    eyeScleraMat.map = headCubeTex.eyeSclera;
    eyeScleraMat.needsUpdate = true;
    eyeIrisTexMat.map = headCubeTex.eyeIris;
    eyeIrisTexMat.needsUpdate = true;
    const nextDefaultBrowFrames = createAnimatedEyebrowPresetFrames(
      'steampunk',
      currentTheme.hairBase,
      currentTheme.hairHighlight,
      currentTheme.hairShadow,
    );
    for (let i = 0; i < defaultBrowFrameTextures.length; i++) {
      const frame = nextDefaultBrowFrames[i % nextDefaultBrowFrames.length];
      paintEyebrowGridToCanvas(frame, defaultBrowFrameTextures[i].image as HTMLCanvasElement);
      defaultBrowFrameTextures[i].needsUpdate = true;
    }
    if (!usingCustomBrowFrames && defaultBrowFrameTextures.length > 0) {
      browLayerMat.map = defaultBrowFrameTextures[0];
      browLayerMat.needsUpdate = true;
    }

    skinMat.map = textures.skin;
    skinMat.bumpMap = textures.bump;
    skinMat.needsUpdate = true;

    eyelidSkinMat.map = textures.skin;
    eyelidSkinMat.bumpMap = textures.bump;
    eyelidSkinMat.needsUpdate = true;

    for (const hMat of [hairCrownMat, hairBangsMat, hairSidesMat]) {
      hMat.map = textures.hair;
      hMat.bumpMap = textures.bump;
      hMat.needsUpdate = true;
    }

    noseMat.map = textures.noseFlush;
    noseMat.needsUpdate = true;
    hairTuftsMat.color.set(currentTheme.hairHighlight);
    hairHighlightMat.color.set(currentTheme.hairHighlight);

    skinBlushMat.color.set(currentTheme.skinBlush);

    shirtMat.map = textures.shirt;
    shirtMat.bumpMap = textures.bump;
    shirtMat.needsUpdate = true;

    jacketMat.map = textures.jacket;
    jacketMat.bumpMap = textures.bump;
    jacketMat.needsUpdate = true;
    jacketTrimMat.color.set(currentTheme.jacketTrim);

    scarfMat.map = textures.scarf;
    scarfMat.bumpMap = textures.bump;
    scarfMat.needsUpdate = true;

    pantsMat.map = textures.pants;
    pantsMat.bumpMap = textures.bump;
    pantsMat.needsUpdate = true;

    bootMat.map = textures.boot;
    bootMat.bumpMap = textures.bump;
    bootMat.needsUpdate = true;
    bootSoleMat.color.set(currentTheme.bootSole);

    beltMat.color.set(currentTheme.beltBase);
    brassMat.color.set(currentTheme.brass);

    capeUpperMat.map = textures.capeUpper;
    capeUpperMat.bumpMap = textures.bump;
    capeUpperMat.needsUpdate = true;
    capeLowerMat.map = textures.capeLower;
    capeLowerMat.bumpMap = textures.bump;
    capeLowerMat.needsUpdate = true;

    backpackMat.map = textures.backpack;
    backpackMat.bumpMap = textures.bump;
    backpackMat.needsUpdate = true;
    backpackStrapMat.color.set(currentTheme.backpackStrap);
    bedrollMat.color.set(currentTheme.bedroll);

    headgearMat.color.set(currentTheme.headgearBase);
    headgearAccentMat.color.set(currentTheme.headgearAccent);

    refreshFabricTextures(true);
    prevTextures.dispose();
    prevHeadCubeTex.dispose();
  };

  const setCustomization = (next: Partial<TimCustomization>): void => {
    const fadeChanged =
      next.tipBlurFade !== undefined && Math.abs(next.tipBlurFade - customization.tipBlurFade) >= 0.005;
    const armorChanged = next.showArmor !== undefined && next.showArmor !== customization.showArmor;
    customization = { ...customization, ...next };
    if (fadeChanged || armorChanged) {
      refreshFabricTextures();
    }
    applyOutfitAndCustomization();
  };

  const setExplodedAmount = (amount: number): void => {
    targetExploded = clamp(amount, 0, 1);
  };

  const setSpringTuning = (tuning: Partial<SpringTuning>): void => {
    springTuning = { ...springTuning, ...tuning };
  };

  const setHighlightedParts = (
    hoveredId: InspectablePartId | null,
    selectedId: InspectablePartId | null,
  ): void => {
    for (const hg of highlightGroups) {
      const isSelected = hg.partId === selectedId;
      const isHovered = hg.partId === hoveredId && !isSelected;
      for (const m of hg.materials) {
        if (isSelected) {
          m.emissive.setHex(0x2a7ec9);
          m.emissiveIntensity = 0.52;
        } else if (isHovered) {
          m.emissive.setHex(0x4b93c9);
          m.emissiveIntensity = 0.28;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0.0;
        }
      }
    }
  };

  const update = (
    dt: number,
    elapsedTime: number,
    animation: TimAnimation,
    expression: TimExpression,
  ): TimPoseState => {
    const standMode = customization.showcaseStand;
    const rawTarget = evaluateTimPose(
      standMode ? 'idle' : animation,
      standMode ? 0 : elapsedTime,
      standMode ? 'neutral' : expression,
    );
    const target = standMode
      ? {
          ...rawTarget,
          hipYOffset: 0,
          hipXOffset: 0,
          hipRot: { x: 0, y: 0, z: 0 },
          torsoRot: { x: 0, y: 0, z: 0 },
          headRot: { x: 0, y: 0, z: 0 },
          leftArmRot: { x: 0, y: 0, z: 0.06 },
          rightArmRot: { x: 0, y: 0, z: -0.06 },
          leftForearmRotX: 0,
          rightForearmRotX: 0,
          leftLegRot: { x: 0, z: 0 },
          rightLegRot: { x: 0, z: 0 },
          leftKneeRotX: 0,
          rightKneeRotX: 0,
          shadowScale: 0.96,
          shadowOpacity: 0.56,
        }
      : rawTarget;
    const blend = standMode ? 18.0 : 11.5;
    const faceBlend = 14.0;

    currentPose.hipYOffset = expDamp(currentPose.hipYOffset, target.hipYOffset, blend, dt);
    currentPose.hipXOffset = expDamp(currentPose.hipXOffset, target.hipXOffset, blend, dt);
    currentPose.hipRot.x = expDamp(currentPose.hipRot.x, target.hipRot.x, blend, dt);
    currentPose.hipRot.y = expDamp(currentPose.hipRot.y, target.hipRot.y, blend, dt);
    currentPose.hipRot.z = expDamp(currentPose.hipRot.z, target.hipRot.z, blend, dt);

    currentPose.torsoRot.x = expDamp(currentPose.torsoRot.x, target.torsoRot.x, blend, dt);
    currentPose.torsoRot.y = expDamp(currentPose.torsoRot.y, target.torsoRot.y, blend, dt);
    currentPose.torsoRot.z = expDamp(currentPose.torsoRot.z, target.torsoRot.z, blend, dt);

    currentPose.headRot.x = expDamp(currentPose.headRot.x, target.headRot.x, blend, dt);
    currentPose.headRot.y = expDamp(currentPose.headRot.y, target.headRot.y, blend, dt);
    currentPose.headRot.z = expDamp(currentPose.headRot.z, target.headRot.z, blend, dt);

    currentPose.leftArmRot.x = expDamp(currentPose.leftArmRot.x, target.leftArmRot.x, blend, dt);
    currentPose.leftArmRot.y = expDamp(currentPose.leftArmRot.y, target.leftArmRot.y, blend, dt);
    currentPose.leftArmRot.z = expDamp(currentPose.leftArmRot.z, target.leftArmRot.z, blend, dt);
    currentPose.leftForearmRotX = expDamp(currentPose.leftForearmRotX, target.leftForearmRotX, blend, dt);

    currentPose.rightArmRot.x = expDamp(currentPose.rightArmRot.x, target.rightArmRot.x, blend, dt);
    currentPose.rightArmRot.y = expDamp(currentPose.rightArmRot.y, target.rightArmRot.y, blend, dt);
    currentPose.rightArmRot.z = expDamp(currentPose.rightArmRot.z, target.rightArmRot.z, blend, dt);
    currentPose.rightForearmRotX = expDamp(currentPose.rightForearmRotX, target.rightForearmRotX, blend, dt);

    currentPose.leftLegRot.x = expDamp(currentPose.leftLegRot.x, target.leftLegRot.x, blend, dt);
    currentPose.leftLegRot.z = expDamp(currentPose.leftLegRot.z, target.leftLegRot.z, blend, dt);
    currentPose.leftKneeRotX = expDamp(currentPose.leftKneeRotX, target.leftKneeRotX, blend, dt);

    currentPose.rightLegRot.x = expDamp(currentPose.rightLegRot.x, target.rightLegRot.x, blend, dt);
    currentPose.rightLegRot.z = expDamp(currentPose.rightLegRot.z, target.rightLegRot.z, blend, dt);
    currentPose.rightKneeRotX = expDamp(currentPose.rightKneeRotX, target.rightKneeRotX, blend, dt);

    currentPose.capeRotX = expDamp(currentPose.capeRotX, target.capeRotX, 8.5, dt);
    currentPose.scarfTailRotX = expDamp(currentPose.scarfTailRotX, target.scarfTailRotX, 9.0, dt);
    currentPose.scarfTailRotZ = expDamp(currentPose.scarfTailRotZ, target.scarfTailRotZ, 9.0, dt);

    currentPose.mouthOpen = expDamp(currentPose.mouthOpen, target.mouthOpen, 18.0, dt);
    currentPose.mouthSmile = expDamp(currentPose.mouthSmile, target.mouthSmile, faceBlend, dt);
    currentPose.eyeTrackX = expDamp(currentPose.eyeTrackX, target.eyeTrackX, 8.0, dt);
    currentPose.eyeTrackY = expDamp(currentPose.eyeTrackY, target.eyeTrackY, 8.0, dt);
    currentPose.leftLidClose = expDamp(currentPose.leftLidClose, target.leftLidClose, 26.0, dt);
    currentPose.rightLidClose = expDamp(currentPose.rightLidClose, target.rightLidClose, 26.0, dt);
    currentPose.leftBrowY = expDamp(currentPose.leftBrowY, target.leftBrowY, faceBlend, dt);
    currentPose.rightBrowY = expDamp(currentPose.rightBrowY, target.rightBrowY, faceBlend, dt);
    currentPose.leftBrowRotZ = expDamp(currentPose.leftBrowRotZ, target.leftBrowRotZ, faceBlend, dt);
    currentPose.rightBrowRotZ = expDamp(currentPose.rightBrowRotZ, target.rightBrowRotZ, faceBlend, dt);
    currentPose.blushOpacity = expDamp(currentPose.blushOpacity, target.blushOpacity, 8.0, dt);
    currentPose.shadowScale = expDamp(currentPose.shadowScale, target.shadowScale, blend, dt);
    currentPose.shadowOpacity = expDamp(currentPose.shadowOpacity, target.shadowOpacity, blend, dt);

    // Skeletal transforms
    hipsPivot.position.set(currentPose.hipXOffset, 12 * PX + currentPose.hipYOffset, 0);
    hipsPivot.rotation.set(currentPose.hipRot.x, currentPose.hipRot.y, currentPose.hipRot.z);
    torsoPivot.rotation.set(currentPose.torsoRot.x, currentPose.torsoRot.y, currentPose.torsoRot.z);
    headPivot.rotation.set(currentPose.headRot.x, currentPose.headRot.y, currentPose.headRot.z);

    leftArm.shoulderPivot.rotation.set(currentPose.leftArmRot.x, currentPose.leftArmRot.y, currentPose.leftArmRot.z);
    leftArm.forearmPivot.rotation.x = currentPose.leftForearmRotX;
    rightArm.shoulderPivot.rotation.set(currentPose.rightArmRot.x, currentPose.rightArmRot.y, currentPose.rightArmRot.z);
    rightArm.forearmPivot.rotation.x = currentPose.rightForearmRotX;

    // Subtle counter-tilt on pauldrons so 3-tier plates never pinch torso during big arm swings
    leftArm.pauldronGroup.rotation.z = -Math.max(0, currentPose.leftArmRot.z - 0.1) * 0.25;
    rightArm.pauldronGroup.rotation.z = -Math.min(0, currentPose.rightArmRot.z + 0.1) * 0.25;

    leftLeg.hipLegPivot.rotation.set(currentPose.leftLegRot.x, 0, currentPose.leftLegRot.z);
    leftLeg.kneePivot.rotation.x = currentPose.leftKneeRotX;
    rightLeg.hipLegPivot.rotation.set(currentPose.rightLegRot.x, 0, currentPose.rightLegRot.z);
    rightLeg.kneePivot.rotation.x = currentPose.rightKneeRotX;

    // --- SECOND-ORDER SPRING PHYSICS FOR FLOATING BANGS, SIDE LOCKS, TUFTS & TASSETS ---
    const safeDt = Math.max(0.001, Math.min(0.06, dt));
    const headVelY = (currentPose.headRot.y - prevHeadRotY) / safeDt;
    const headVelX = (currentPose.headRot.x - prevHeadRotX) / safeDt;
    const hipVelY = (currentPose.hipYOffset - prevHipY) / safeDt;
    prevHeadRotY = currentPose.headRot.y;
    prevHeadRotX = currentPose.headRot.x;
    prevHipY = currentPose.hipYOffset;

    const breeze = springTuning.breeze;
    const reactivity = springTuning.reactivity;
    const gust =
      (Math.sin(elapsedTime * 2.35) * 0.06 + Math.sin(elapsedTime * 4.1 + 0.9) * 0.028) * breeze;
    const moveBoost =
      animation === 'run'
        ? 0.18
        : animation === 'fight'
          ? 0.16
          : animation === 'walk'
            ? 0.08
            : animation === 'jump'
              ? 0.15
              : 0;

    // Front bangs float forward slightly & flutter out of phase for rich organic feel
    bangCenterPivot.rotation.x = stepSpring(
      springs.bangC,
      -0.055 - gust * 1.35 - moveBoost - clamp(hipVelY * 0.22 + headVelX * 0.18, -0.35, 0.35),
      dt,
      reactivity,
    );
    bangCenterPivot.rotation.z = clamp(-headVelY * 0.08 + Math.sin(elapsedTime * 1.9) * 0.02 * breeze, -0.2, 0.2);

    bangLeftPivot.rotation.x = stepSpring(
      springs.bangL,
      -0.07 - gust * 1.65 - moveBoost * 1.1 - clamp(hipVelY * 0.25 + headVelX * 0.16, -0.38, 0.38),
      dt,
      reactivity,
    );
    bangLeftPivot.rotation.z = clamp(-headVelY * 0.1 + Math.sin(elapsedTime * 2.2 + 0.8) * 0.03 * breeze, -0.24, 0.24);

    bangRightPivot.rotation.x = stepSpring(
      springs.bangR,
      -0.045 - gust * 1.15 - moveBoost * 0.9 - clamp(hipVelY * 0.18 + headVelX * 0.14, -0.3, 0.3),
      dt,
      reactivity,
    );

    // Gentle soft spring sway on side cheek wisps, cowlick, flyaways & back nape curl
    sideLockLPivot.rotation.z = stepSpring(
      springs.sideL,
      0.03 + Math.abs(gust) * 0.7 + clamp(hipVelY * 0.12 - headVelY * 0.08, -0.18, 0.24),
      dt,
      reactivity,
    );
    sideLockRPivot.rotation.z = stepSpring(
      springs.sideR,
      -0.03 - Math.abs(gust) * 0.7 - clamp(hipVelY * 0.12 + headVelY * 0.08, -0.18, 0.24),
      dt,
      reactivity,
    );

    const ahogeSpring = stepSpring(springs.tuftA, Math.sin(elapsedTime * 2.4) * 0.03 * breeze - headVelY * 0.06, dt, reactivity);
    ahogePivot.rotation.x = -clamp(hipVelY * 0.16, -0.2, 0.2) - gust * 0.45;
    ahogePivot.rotation.z = ahogeSpring * 0.6;
    flyawayLPivot.rotation.z = 0.04 + Math.sin(elapsedTime * 3.1 + 0.4) * 0.06 * breeze + Math.abs(gust) * 0.65;
    flyawayRPivot.rotation.z = -0.04 - Math.sin(elapsedTime * 2.9 + 1.7) * 0.06 * breeze - Math.abs(gust) * 0.65;
    flyawayLPivot.rotation.x = -gust * 0.55 - moveBoost * 0.45;
    flyawayRPivot.rotation.x = -gust * 0.55 - moveBoost * 0.45;

    napePivot.rotation.x = stepSpring(
      springs.nape,
      0.07 + Math.abs(gust) * 1.0 + moveBoost * 0.75 - clamp(hipVelY * 0.18, -0.22, 0.22),
      dt,
      reactivity,
    );

    // Waist tassets swing forward/backward with staggered lower-lame ripple lag
    tassetFrontL.rotation.x = stepSpring(
      springs.tassetFL,
      Math.min(-0.08, currentPose.leftLegRot.x * 0.65 - 0.08),
      dt,
      reactivity,
    );
    tassetFrontR.rotation.x = stepSpring(
      springs.tassetFR,
      Math.min(-0.08, currentPose.rightLegRot.x * 0.65 - 0.08),
      dt,
      reactivity,
    );
    tassetBackL.rotation.x = stepSpring(
      springs.tassetBL,
      Math.max(0.08, currentPose.leftLegRot.x * 0.6 + 0.08),
      dt,
      reactivity,
    );
    tassetBackR.rotation.x = stepSpring(
      springs.tassetBR,
      Math.max(0.08, currentPose.rightLegRot.x * 0.6 + 0.08),
      dt,
      reactivity,
    );
    const tassetWave = Math.sin(elapsedTime * 3.1) * 0.03 * breeze;
    tassetFL.lowerPivot.rotation.x = tassetFrontL.rotation.x * 0.34 - 0.05 + tassetWave;
    tassetFR.lowerPivot.rotation.x = tassetFrontR.rotation.x * 0.34 - 0.05 - tassetWave;
    tassetBL.lowerPivot.rotation.x = tassetBackL.rotation.x * 0.32 + 0.05 + tassetWave;
    tassetBR.lowerPivot.rotation.x = tassetBackR.rotation.x * 0.32 + 0.05 - tassetWave;

    // --- EXPLODED LAYER SEPARATION ---
    currentExploded = expDamp(currentExploded, targetExploded, 10.5, dt);
    if (Math.abs(currentExploded - targetExploded) < 0.0005) {
      currentExploded = targetExploded;
    }
    for (const entry of explodables) {
      const p = computeExplodeOffset(
        entry.base.x,
        entry.base.y,
        entry.base.z,
        entry.dir.x,
        entry.dir.y,
        entry.dir.z,
        currentExploded,
      );
      entry.obj.position.set(p.x, p.y, p.z);
    }

    // --- LIVE SECONDARY KNIGHT ARMOR ANIMATION (hover, wings, pauldrons, couters, runes!) ---
    if (outfitMode === 'knight' && customization.showArmor) {
      const breath = Math.sin(elapsedTime * 2.2);
      const wingStride = moveBoost * 0.85;
      // Breathing filigree plastron & gorget clasp hover (child meshes, safe with explodables!)
      filigreePlastron.position.z = (3.26 + breath * 0.085) * PX;
      filigreePlastron.position.y = (7.75 + breath * 0.06) * PX;
      gorgetClasp.position.z = (2.98 + breath * 0.06) * PX;
      gorgetClasp.rotation.z = Math.PI / 4 + Math.sin(elapsedTime * 1.8) * 0.04;

      // Subtle breathing expansion across cascading chest lames
      for (let i = 0; i < chestLames.length; i++) {
        const phaseBreath = Math.sin(elapsedTime * 2.2 - i * 0.45);
        chestLames[i].rotation.x = chestLameSpecs[i].tilt - phaseBreath * 0.025;
      }

      // Twin floating back wing vanes sway & flare outward in heroic V-shape!
      const wingFlap = Math.sin(elapsedTime * (2.6 + wingStride * 4.5)) * (0.075 * breeze + wingStride * 0.13);
      backWingLPivot.rotation.y = 0.42 + wingFlap;
      backWingRPivot.rotation.y = -0.42 - wingFlap;
      backWingLPivot.rotation.z = -0.18 - Math.sin(elapsedTime * 2.1) * 0.04 * breeze;
      backWingRPivot.rotation.z = 0.18 + Math.sin(elapsedTime * 2.1) * 0.04 * breeze;

      // Pauldron flare & elbow couter tilt reacting to arm swings
      leftArm.pauldronInnerPivot.rotation.z = 0.04 + Math.abs(currentPose.leftArmRot.x) * 0.14 + breath * 0.02;
      rightArm.pauldronInnerPivot.rotation.z = -0.04 - Math.abs(currentPose.rightArmRot.x) * 0.14 - breath * 0.02;
      leftArm.elbowCopPivot.rotation.x = currentPose.leftForearmRotX * 0.45;
      rightArm.elbowCopPivot.rotation.x = currentPose.rightForearmRotX * 0.45;

      // Subtle dark-cyan aura shimmer ONLY on floating filigree & wing vanes when Enchanted is ON
      const filigreeGlow = customization.enchanted ? 0.12 + Math.sin(elapsedTime * 3.1) * 0.06 : 0.0;
      for (let i = 0; i < armorRunePulseMats.length; i++) {
        armorRunePulseMats[i].emissiveIntensity = filigreeGlow;
      }

      if (customization.enchanted) {
        knightTex.enchantGlint.offset.x = (elapsedTime * 0.24) % 1;
        knightTex.enchantGlint.offset.y = (elapsedTime * 0.17) % 1;
        enchantGlintMat.opacity = 0.34 + Math.sin(elapsedTime * 3.4) * 0.09;
      }
    }

    // Subtle breathing flex on Whole-Body 2nd-Skin torso & bare forearm wrap
    if (torsoSecondSkin.visible) {
      const skinBreath = 1 + Math.sin(elapsedTime * 2.2) * 0.005;
      torsoSecondSkin.scale.set(skinBreath, 1, skinBreath);
    }
    if (leftArm.forearmSecondSkin.visible) {
      const flexL = 1 + Math.abs(currentPose.leftForearmRotX) * 0.008;
      const flexR = 1 + Math.abs(currentPose.rightForearmRotX) * 0.008;
      leftArm.forearmSecondSkin.scale.set(flexL, 1, flexL);
      rightArm.forearmSecondSkin.scale.set(flexR, 1, flexR);
    }

    // Secondary cloth & bandana knot tail motion
    capePivot.rotation.x = currentPose.capeRotX;
    capeLowerPivot.rotation.x = currentPose.capeRotX * 0.42 + Math.sin(elapsedTime * 3.8) * 0.06;
    scarfTailPivot.rotation.x = currentPose.scarfTailRotX;
    scarfTailPivot.rotation.z = currentPose.scarfTailRotZ;
    if (bandanaGroup.visible) {
      // Hinged knight visor: lifted heroically in relaxed poses, snapped down fiercely in fight mode!
      const isFighting = animation === 'fight';
      const targetVisorRot = isFighting
        ? 0.1 + Math.sin(elapsedTime * 5.2) * 0.025
        : -0.14 + Math.sin(elapsedTime * 2.1) * 0.025 * breeze + clamp(-hipVelY * 0.08, -0.05, 0.05);
      visorPivot.rotation.x = expDamp(visorPivot.rotation.x, targetVisorRot, isFighting ? 12 : 7, dt);

      // Articulated feathered knight plume trail & whip animation (lifts smoothly when running like a bandana!)
      const isRunning = animation === 'run';
      helmetPlumePivot.rotation.x =
        0.04 + (isRunning ? 0.34 : moveBoost * 0.24) + (isFighting ? 0.12 : 0) + Math.sin(elapsedTime * (isRunning ? 7.2 : 3.8)) * (isRunning ? 0.075 : 0.05) * breeze;
      helmetPlumePivot.rotation.z =
        -headVelY * 0.08 + Math.cos(elapsedTime * 2.6) * 0.04 * breeze;
      plumeMidPivot.rotation.x =
        0.08 + (isRunning ? 0.44 : moveBoost * 0.34) + Math.sin(elapsedTime * (isRunning ? 8.2 : 4.4) - 0.8) * (isRunning ? 0.1 : 0.08) * breeze;
      plumeTipPivot.rotation.x =
        0.12 + (isRunning ? 0.48 : moveBoost * 0.38) + Math.sin(elapsedTime * (isRunning ? 9.0 : 4.8) - 1.5) * (isRunning ? 0.13 : 0.11) * breeze;

      // Subtle ear-wing flare reacting to breeze & fight stance
      const wingFlare = (isFighting ? 0.12 : 0.02) + Math.sin(elapsedTime * 2.8) * 0.025 * breeze;
      cheekWingLPivot.rotation.y = -wingFlare;
      cheekWingRPivot.rotation.y = wingFlare;
    }

    // Live animated flutter across multi-layer hair curtains, cape banner, scarf tails & pack flap!
    const sheetWind = 0.55 + springTuning.breeze * 0.65;
    for (const entry of sheetWaveEntries) {
      const pos = entry.geo.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const base = entry.basePositions;
      const invH = 1 / entry.height;
      for (let i = 0; i < pos.count; i++) {
        const i3 = i * 3;
        const bx = base[i3];
        const by = base[i3 + 1];
        const bz = base[i3 + 2];
        const t = clamp(Math.abs(by) * invH, 0, 1);
        const w =
          Math.sin(elapsedTime * entry.speed - t * 3.6 + bx * 8.0 + entry.phase) *
          entry.amp *
          sheetWind *
          t *
          t;
        arr[i3 + 2] = bz + w;
      }
      pos.needsUpdate = true;
    }

    // Animated pulsing energy auras on Sword & Pickaxe, Audio Rings & Lantern Flame sheets
    if (swordGroup.visible) {
      const combatBoost = animation === 'fight' ? 1 : 0;
      const pulse = (0.52 + combatBoost * 0.2) + Math.sin(elapsedTime * (4.8 + combatBoost * 4.4)) * 0.22;
      swordAuraMat.opacity = clamp(pulse, 0, 0.96);
      swordAuraMat.emissiveIntensity =
        (1.05 + combatBoost * 0.55) + Math.sin(elapsedTime * (5.2 + combatBoost * 4.2)) * 0.45;
    }
    if (pickaxeGroup.visible) {
      const pulse = 0.48 + Math.sin(elapsedTime * 4.2 + 0.8) * 0.2;
      pickaxeAuraMat.opacity = pulse;
      pickaxeAuraMat.emissiveIntensity = 0.95 + Math.sin(elapsedTime * 4.6) * 0.35;
    }
    if (headphonesGroup.visible) {
      const beat = 1.0 + Math.sin(elapsedTime * 7.2) * 0.08 + Math.sin(elapsedTime * 14.4) * 0.03;
      audioRingsL.scale.set(beat, beat, 1);
      audioRingsR.scale.set(beat, beat, 1);
      audioRingMat.opacity = 0.58 + Math.sin(elapsedTime * 7.2) * 0.2;
    }
    if (lanternGroup.visible) {
      const flicker = 1.0 + Math.sin(elapsedTime * 9.3) * 0.1 + Math.sin(elapsedTime * 17.7) * 0.06;
      lanternFlameGroup.scale.set(0.95 + flicker * 0.05, 0.92 + flicker * 0.1, 0.95 + flicker * 0.05);
      lanternFlameGroup.rotation.y = Math.sin(elapsedTime * 4.1) * 0.22;
      lanternFlameMat.emissiveIntensity = 2.0 * flicker;
    }

    // --- MULTI-BONE THIN PIXELATED FABRIC WITH REAL BODY/LEG COLLISION SOLVER ---
    if (fabricRoot.visible) {
      const windMag = Math.max(0.12, springTuning.breeze);
      const stride = Math.max(Math.abs(currentPose.leftLegRot.x), Math.abs(currentPose.rightLegRot.x));
      const waveSpeed = (3.1 + stride * 4.0) * (0.65 + windMag * 0.4);
      const tabardOffsetZ = Math.abs(fabricFrontPivot.position.z);
      const thighHalfDepth = isKnightActive() ? 2.2 * PX : 2.0 * PX;

      const leftLegCol = {
        hipRotX: currentPose.leftLegRot.x,
        kneeRotX: currentPose.leftKneeRotX,
        hipRotZ: currentPose.leftLegRot.z,
        thighHalfDepth,
      };
      const rightLegCol = {
        hipRotX: currentPose.rightLegRot.x,
        kneeRotX: currentPose.rightKneeRotX,
        hipRotZ: currentPose.rightLegRot.z,
        thighHalfDepth,
      };

      // 1. Front 3-bone tabard physically hit & wrapped by advancing thigh/knee!
      const frontCols = computeFrontTabardColliders(
        leftLegCol,
        rightLegCol,
        frontPanel.chain.count,
        frontPanel.chain.segLength,
        tabardOffsetZ,
      );
      solveClothChain(
        frontPanel.chain,
        {
          restX: 0.05 + Math.abs(gust) * 0.25,
          stiffness: 92,
          damping: 8.6,
          waveSpeed,
          waveAmp: 0.055 + stride * 0.04,
          breeze: windMag,
          reactivity,
          phase: 0.0,
          collidersMinX: frontCols.minX,
        },
        dt,
        elapsedTime,
      );

      // 2. Back 3-bone tabard physically kicked backward by trailing thigh/calf!
      const backCols = computeBackTabardColliders(
        leftLegCol,
        rightLegCol,
        backPanel.chain.count,
        backPanel.chain.segLength,
        Math.abs(fabricBackPivot.position.z),
      );
      solveClothChain(
        backPanel.chain,
        {
          restX: 0.1 + windMag * 0.07 + Math.abs(gust) * 0.3,
          stiffness: 82,
          damping: 8.0,
          waveSpeed: waveSpeed * 1.05,
          waveAmp: 0.065 + stride * 0.05,
          breeze: windMag,
          reactivity,
          phase: 1.4,
          collidersMinX: backCols.minX,
        },
        dt,
        elapsedTime,
      );

      // 3. Side 2-bone hip flaps colliding with lateral leg spread & swinging arms!
      const hipLCols = computeHipFlapColliders(
        currentPose.leftLegRot.x,
        currentPose.leftLegRot.z,
        Math.abs(currentPose.leftArmRot.x),
        hipLPanel.chain.count,
      );
      solveClothChain(
        hipLPanel.chain,
        {
          restX: 0.08 + windMag * 0.05,
          stiffness: 86,
          damping: 8.2,
          waveSpeed: waveSpeed * 0.96,
          waveAmp: 0.06,
          breeze: windMag,
          reactivity,
          phase: 0.7,
          collidersMinX: hipLCols.minX,
        },
        dt,
        elapsedTime,
      );

      const hipRCols = computeHipFlapColliders(
        currentPose.rightLegRot.x,
        -currentPose.rightLegRot.z,
        Math.abs(currentPose.rightArmRot.x),
        hipRPanel.chain.count,
      );
      solveClothChain(
        hipRPanel.chain,
        {
          restX: 0.08 + windMag * 0.05,
          stiffness: 86,
          damping: 8.2,
          waveSpeed: waveSpeed * 0.96,
          waveAmp: 0.06,
          breeze: windMag,
          reactivity,
          phase: 2.1,
          collidersMinX: hipRCols.minX,
        },
        dt,
        elapsedTime,
      );

      // 4. Twin 3-bone shoulder ribbons trailing behind back cuirass & pauldrons!
      const ribMin = [0.22, 0.08, 0.02];
      solveClothChain(
        ribbonLPanel.chain,
        {
          restX: 0.24 + windMag * 0.14 + stride * 0.28 + Math.abs(gust) * 0.42,
          stiffness: 68,
          damping: 7.0,
          waveSpeed: waveSpeed * 1.18,
          waveAmp: 0.095 + stride * 0.05,
          breeze: windMag,
          reactivity,
          phase: 0.4,
          collidersMinX: ribMin,
        },
        dt,
        elapsedTime,
      );
      solveClothChain(
        ribbonRPanel.chain,
        {
          restX: 0.24 + windMag * 0.14 + stride * 0.28 + Math.abs(gust) * 0.42,
          stiffness: 68,
          damping: 7.0,
          waveSpeed: waveSpeed * 1.18,
          waveAmp: 0.095 + stride * 0.05,
          breeze: windMag,
          reactivity,
          phase: 2.6,
          collidersMinX: ribMin,
        },
        dt,
        elapsedTime,
      );

      // Skin every thin pixelated PlaneGeometry smoothly along its live multi-bone chain!
      for (const panel of clothPanels) {
        if (!panel.pivot.visible) continue;
        // Back & ribbon panels bend toward -Z (away from body), front & hip flaps bend toward +Z (local outward!)
        const zDir = panel.id === 'back' || panel.id === 'ribbonL' || panel.id === 'ribbonR' ? -1 : 1;
        panel.pivot.rotation.set(
          panel.id === 'hipL' ? 0 : panel.id === 'hipR' ? 0 : 0,
          panel.id === 'hipL' ? Math.PI / 2 : panel.id === 'hipR' ? -Math.PI / 2 : 0,
          0,
        );

        const pos = panel.geo.attributes.position as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        const base = panel.basePositions;
        const count = pos.count;
        const invH = 1 / Math.max(0.001, panel.height);
        const rippleAmp = (0.005 + windMag * 0.009) * panel.ampScale;

        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const bx = base[i3];
          const by = base[i3 + 1];
          const v = clamp(-by * invH, 0, 1);
          const pt = sampleChainPoint(panel.chain, v);
          const crossRipple = Math.sin(elapsedTime * waveSpeed * 1.4 - v * 5.2 + bx * 9.0 + panel.phase) * rippleAmp * v * v;
          arr[i3] = bx + pt.x;
          arr[i3 + 1] = pt.y;
          arr[i3 + 2] = (pt.z + crossRipple) * zDir;
        }
        pos.needsUpdate = true;

        // Update optional 3D bone skeleton visualization (cyan = free, amber = HIT collision!)
        if (customization.showBones) {
          const hit = panel.chain.hitStrength;
          const r = 0.34 + hit * 0.66;
          const g = 0.83 - hit * 0.18;
          const b = 1.0 - hit * 0.72;
          for (let bi = 0; bi < panel.chain.count; bi++) {
            const v0 = bi / panel.chain.count;
            const v1 = (bi + 1) / panel.chain.count;
            const p0 = sampleChainPoint(panel.chain, v0);
            const p1 = sampleChainPoint(panel.chain, v1);
            const bv = panel.boneVisuals[bi];
            bv.mat.color.setRGB(r, g, b);
            bv.joint.position.set(p0.x, p0.y, p0.z * zDir);
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const dz = (p1.z - p0.z) * zDir;
            const len = Math.max(0.01, Math.hypot(dx, dy, dz));
            bv.rod.position.set(p0.x, p0.y, p0.z * zDir);
            bv.rod.scale.set(1, len, 1);
            bv.rod.rotation.x = Math.atan2(-dz, Math.max(0.001, -dy));
            bv.rod.rotation.z = Math.atan2(dx, Math.max(0.001, -dy));
          }
        }
      }
    }

    // Solve & skin the Knight Helmet's pixelated dissolving tail (floats like a bandana when running!)
    const isTailRunning = animation === 'run';
    const isTailJumping = animation === 'jump';
    const isTailWalking = animation === 'walk';
    const isTailFighting = animation === 'fight';
    if (helmetPlumeRibbonPivot.visible) {
      const hWind = 0.55 + springTuning.breeze * 0.9;
      const hStride = Math.min(1, Math.abs(currentPose.leftLegRot.x) + Math.abs(currentPose.rightLegRot.x));
      const targetRestX = isTailRunning
        ? 0.92 + hWind * 0.08
        : isTailJumping
          ? 0.78 + hWind * 0.08
          : isTailFighting
            ? 0.64 + hWind * 0.08
            : isTailWalking
              ? 0.48 + hWind * 0.1
              : 0.24 + hWind * 0.12 + hStride * 0.28;
      solveClothChain(
        helmetClothChain,
        {
          restX: targetRestX,
          stiffness: isTailRunning ? 52 : 60,
          damping: isTailRunning ? 5.8 : 6.4,
          waveSpeed: isTailRunning ? 10.2 : isTailWalking ? 6.8 : 4.4 + hStride * 2.2,
          waveAmp: isTailRunning ? 0.14 : isTailFighting ? 0.12 : 0.09 + hStride * 0.05,
          breeze: hWind,
          reactivity: 0.55 + springTuning.reactivity * 0.7,
          phase: 1.15,
          collidersMinX: [isTailRunning ? 0.62 : 0.18, isTailRunning ? 0.22 : 0.08, 0.02],
        },
        dt,
        elapsedTime,
      );
      const hPos = helmetPlumeClothGeo.attributes.position as THREE.BufferAttribute;
      const hArr = hPos.array as Float32Array;
      const hInvH = 1 / HELMET_TAIL_H;
      const waveFreq = isTailRunning ? 11.4 : 5.4;
      const rippleScale = isTailRunning ? 0.022 : 0.01;
      for (let i = 0; i < hPos.count; i++) {
        const i3 = i * 3;
        const bx = helmetPlumeClothBase[i3];
        const by = helmetPlumeClothBase[i3 + 1];
        const v = clamp(-by * hInvH, 0, 1);
        const pt = sampleChainPoint(helmetClothChain, v);
        const ripple = Math.sin(elapsedTime * waveFreq - v * 6.0 + bx * 10.0) * (rippleScale + hWind * 0.012) * v * v;
        const swayX = Math.cos(elapsedTime * (isTailRunning ? 7.8 : 3.2) - v * 3.8) * (isTailRunning ? 0.032 : 0.012) * v * v;
        hArr[i3] = bx + pt.x + swayX;
        hArr[i3 + 1] = pt.y;
        hArr[i3 + 2] = -(pt.z + ripple);
      }
      hPos.needsUpdate = true;

      // Secondary offset wispy bandana streamer lagging subtly behind primary tail
      const sPos = helmetTailSubGeo.attributes.position as THREE.BufferAttribute;
      const sArr = sPos.array as Float32Array;
      const sInvH = 1 / (9.8 * PX);
      for (let i = 0; i < sPos.count; i++) {
        const i3 = i * 3;
        const bx = helmetTailSubBase[i3];
        const by = helmetTailSubBase[i3 + 1];
        const v = clamp(-by * sInvH, 0, 1);
        const pt = sampleChainPoint(helmetClothChain, Math.min(1, v * 0.88));
        const ripple = Math.sin(elapsedTime * waveFreq - v * 6.8 + 1.4) * (rippleScale * 1.4 + hWind * 0.014) * v * v;
        const swayX = Math.sin(elapsedTime * (isTailRunning ? 6.4 : 2.9) - v * 4.5 + 0.9) * (isTailRunning ? 0.048 : 0.018) * v * v;
        sArr[i3] = bx + pt.x + swayX;
        sArr[i3 + 1] = pt.y - v * 0.03;
        sArr[i3 + 2] = -(pt.z + ripple);
      }
      sPos.needsUpdate = true;

      if (customization.showBones) {
        const hit = helmetClothChain.hitStrength;
        const r = 0.34 + hit * 0.66;
        const g = 0.83 - hit * 0.18;
        const b = 1.0 - hit * 0.72;
        for (let bi = 0; bi < helmetClothChain.count; bi++) {
          const p0 = sampleChainPoint(helmetClothChain, bi / helmetClothChain.count);
          const p1 = sampleChainPoint(helmetClothChain, (bi + 1) / helmetClothChain.count);
          const bv = helmetClothBoneVisuals[bi];
          bv.mat.color.setRGB(r, g, b);
          bv.joint.position.set(p0.x, p0.y, -p0.z);
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const dz = -(p1.z - p0.z);
          const len = Math.max(0.01, Math.hypot(dx, dy, dz));
          bv.rod.position.set(p0.x, p0.y, -p0.z);
          bv.rod.scale.set(1, len, 1);
          bv.rod.rotation.x = Math.atan2(-dz, Math.max(0.001, -dy));
          bv.rod.rotation.z = Math.atan2(dx, Math.max(0.001, -dy));
        }
      }

      // Emit tiny pixel drops from the dissolving tail end!
      const emitRate = isTailRunning ? 26 : isTailJumping || isTailFighting ? 16 : isTailWalking ? 9 : 4.5;
      helmetPixelSpawnAccum += dt * emitRate;
      while (helmetPixelSpawnAccum >= 1) {
        helmetPixelSpawnAccum -= 1;
        const p = helmetPixelPool[helmetPixelNextIdx];
        helmetPixelNextIdx = (helmetPixelNextIdx + 1) % helmetPixelPool.length;
        const sampleV = 0.62 + Math.random() * 0.36;
        const pt = sampleChainPoint(helmetClothChain, sampleV);
        _tailTipWorld.set(
          pt.x + (Math.random() - 0.5) * HELMET_TAIL_W * 0.9,
          pt.y + (Math.random() - 0.5) * 0.04,
          -pt.z,
        );
        helmetPlumeRibbonPivot.localToWorld(_tailTipWorld);
        _tailTipLocal.copy(_tailTipWorld);
        group.worldToLocal(_tailTipLocal);

        p.active = true;
        p.life = 0;
        p.maxLife = isTailRunning ? 0.62 + Math.random() * 0.42 : 0.78 + Math.random() * 0.55;
        p.mesh.position.copy(_tailTipLocal);
        p.vx = (Math.random() - 0.5) * (isTailRunning ? 0.24 : 0.14);
        p.vy = (Math.random() - 0.45) * 0.1 - (isTailRunning ? 0.14 : 0.16);
        p.vz = -(isTailRunning ? 0.42 + Math.random() * 0.26 : 0.12 + Math.random() * 0.14);
        p.rx = (Math.random() - 0.5) * 4.5;
        p.ry = (Math.random() - 0.5) * 4.5;
        p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        p.mesh.scale.setScalar(p.baseScale);
        p.mat.opacity = 0.95;
        p.mesh.visible = true;
      }
    }

    // Update falling tiny pixel particles (fade opacity & shrink cleanly until gone)
    for (let i = 0; i < helmetPixelPool.length; i++) {
      const p = helmetPixelPool[i];
      if (!p.active) continue;
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1 || p.mesh.position.y <= 0.02) {
        p.active = false;
        p.mat.opacity = 0;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 0.72 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      const fade = (1 - t) * (1 - t);
      p.mat.opacity = 0.95 * fade;
      p.mesh.scale.setScalar(Math.max(0.05, p.baseScale * (1 - t * 0.72)));
    }

    // Lantern ember flicker
    if (lanternLight.visible) {
      const flicker = 1.0 + Math.sin(elapsedTime * 9.3) * 0.09 + Math.sin(elapsedTime * 17.7) * 0.05;
      lanternLight.intensity = 2.1 * flicker;
      lanternGlowMat.emissiveIntensity = 2.1 * flicker;
    }

    // Update Solo Leveling Armor, coat physics, dual daggers & pixel aura FX!
    if (outfitMode === 'solo') {
      soloRig.update({
        dt,
        elapsedTime,
        animation,
        breeze: springTuning.breeze,
        reactivity: springTuning.reactivity,
        hipVelY,
        headVelX: headVelY,
        headVelY,
        leftLegRotX: currentPose.leftLegRot.x,
        rightLegRotX: currentPose.rightLegRot.x,
        leftArmRotX: currentPose.leftArmRot.x,
        rightArmRotX: currentPose.rightArmRot.x,
        leftKneeRotX: currentPose.leftKneeRotX,
        rightKneeRotX: currentPose.rightKneeRotX,
        leftLegRotZ: currentPose.leftLegRot.z,
        rightLegRotZ: currentPose.rightLegRot.z,
        showArmor: customization.showArmor,
        showHair: customization.showBangs,
        showSkin: customization.showSkinLayer,
        showFabric: customization.showFabric,
        enchanted: customization.enchanted,
        fabricOpacity: customization.fabricOpacity,
        tipBlurFade: customization.tipBlurFade,
        coatDissolveHem: customization.coatDissolveHem,
        showcaseStand: customization.showcaseStand,
        showBones: customization.showBones,
      });
    }

    // --- INDEPENDENT 2.5D ANIMATED DRAWING FACE (12fps boil, pointer gaze, click boops!) ---
    eyeBoopTimer = Math.max(0, eyeBoopTimer - dt);
    browBoopTimer = Math.max(0, browBoopTimer - dt);
    noseBoopTimer = Math.max(0, noseBoopTimer - dt);

    // Subtle 12fps hand-drawn line boil giving stop-motion character depth
    const drawFrame = Math.floor(elapsedTime * 12);
    const drawBoil = Math.sin(drawFrame * 2.17) * 0.65;
    const drawBoilB = Math.cos(drawFrame * 1.73) * 0.65;

    // Zero-allocation multi-frame animated eyebrow cel cycling (steampunk/smoke/custom Paint Studio cels)
    const activeBrowBank =
      usingCustomBrowFrames && customBrowFrameTextures.length > 0
        ? customBrowFrameTextures
        : defaultBrowFrameTextures;
    if (activeBrowBank.length > 0) {
      const frameIdx =
        browLockedFrame !== null
          ? ((browLockedFrame % activeBrowBank.length) + activeBrowBank.length) %
            activeBrowBank.length
          : browAnimPlaying
            ? Math.floor(elapsedTime * browAnimFps) % activeBrowBank.length
            : 0;
      const targetBrowTex = activeBrowBank[frameIdx];
      if (browLayerMat.map !== targetBrowTex) {
        browLayerMat.map = targetBrowTex;
      }
    }

    // Zero-allocation multi-frame animated Knight Helmet visor cel cycling (Paint Studio cels)
    if (bandanaGroup.visible) {
      const activeHelmetBank =
        usingCustomHelmetFrames && customHelmetFrameTextures.length > 0
          ? customHelmetFrameTextures
          : defaultHelmetFrameTextures;
      if (activeHelmetBank.length > 0) {
        const hIdx =
          helmetLockedFrame !== null
            ? ((helmetLockedFrame % activeHelmetBank.length) + activeHelmetBank.length) %
              activeHelmetBank.length
            : helmetAnimPlaying
              ? Math.floor(elapsedTime * helmetAnimFps) % activeHelmetBank.length
              : 0;
        const targetHelmetTex = activeHelmetBank[hIdx];
        if (helmetVisorMat.map !== targetHelmetTex) {
          helmetVisorMat.map = targetHelmetTex;
        }
      }
    }

    // Gaze blends autonomous look with live interactive cursor tracking
    const finalLookX = lookTargetActive
      ? clamp(lookTargetX * 0.95 + currentPose.eyeTrackX * 0.15, -1, 1)
      : currentPose.eyeTrackX;
    const finalLookY = lookTargetActive
      ? clamp(lookTargetY * 0.9 + currentPose.eyeTrackY * 0.15, -1, 1)
      : currentPose.eyeTrackY;

    // Independent eye blink boop + playful cross-eyed glance when nose is booped
    const boopBlink =
      eyeBoopTimer > 0.28 || (eyeBoopTimer > 0.06 && eyeBoopTimer < 0.16) ? 0.95 : 0;
    const crossEye = noseBoopTimer > 0.15 ? 0.45 : 0;
    const pupilTarget = eyeBoopTimer > 0 ? 1.24 : expression === 'surprised' ? 0.78 : expression === 'happy' ? 1.12 : 1.0;
    const pupilScale = stepSpring(springs.pupilPop, pupilTarget, dt, reactivity);

    // Staggered independent left/right eyebrow spring pops
    const leftBrowBounce = browBoopTimer > 0.14 ? 1.15 : noseBoopTimer > 0.2 ? 0.55 : 0;
    const rightBrowBounce = browBoopTimer > 0 && browBoopTimer < 0.4 ? 0.92 : noseBoopTimer > 0.15 ? 0.48 : 0;
    const leftBrowWave = Math.sin(elapsedTime * 2.1) * 0.08 + (animation === 'run' ? -0.25 : 0);
    const rightBrowWave = Math.sin(elapsedTime * 2.1 + 0.7) * 0.08 + (animation === 'run' ? -0.2 : 0);

    const sprBrowLY = stepSpring(springs.browLY, currentPose.leftBrowY + leftBrowBounce + leftBrowWave, dt, reactivity);
    const sprBrowRY = stepSpring(springs.browRY, currentPose.rightBrowY + rightBrowBounce + rightBrowWave, dt, reactivity);
    const sprBrowLRot = stepSpring(
      springs.browLRot,
      currentPose.leftBrowRotZ + (browBoopTimer > 0 ? 0.18 : 0) + (animation === 'run' ? -0.14 : 0),
      dt,
      reactivity,
    );
    const sprBrowRRot = stepSpring(
      springs.browRRot,
      currentPose.rightBrowRotZ - (browBoopTimer > 0 ? 0.12 : 0) + (animation === 'run' ? 0.14 : 0),
      dt,
      reactivity,
    );

    applyEyeRig(
      leftEye,
      clamp(finalLookX - crossEye, -1, 1),
      finalLookY,
      Math.max(currentPose.leftLidClose, boopBlink),
      sprBrowLY,
      sprBrowLRot,
      pupilScale,
      drawBoil,
    );
    applyEyeRig(
      rightEye,
      clamp(finalLookX + crossEye, -1, 1),
      finalLookY,
      Math.max(currentPose.rightLidClose, boopBlink),
      sprBrowRY,
      sprBrowRRot,
      pupilScale,
      drawBoilB,
    );

    // Flush animated pixel-art Nose: sniffle, gaze XY slide, 12fps boil & click-boop wiggle (0 depth)
    const sniffle = Math.sin(elapsedTime * 3.8) > 0.94 ? 0.16 : 0;
    const noseTargetY = sniffle + (noseBoopTimer > 0 ? Math.sin(noseBoopTimer * 32) * 0.16 : 0) - Math.abs(hipVelY) * 0.06;
    const noseSprY = stepSpring(springs.noseY, noseTargetY, dt, reactivity);
    const noseSprZ = stepSpring(springs.noseScaleZ, noseBoopTimer > 0.15 ? 0.62 : 1.0, dt, reactivity);
    const noseSprRotZ = stepSpring(
      springs.noseRotZ,
      noseBoopTimer > 0 ? Math.sin(noseBoopTimer * 36) * 0.28 : drawBoil * 0.03,
      dt,
      reactivity,
    );

    nosePivot.position.x = finalLookX * 0.14 * PX;
    nosePivot.position.y = (2.2 + noseSprY * 0.55 + finalLookY * 0.08) * PX;
    nosePivot.rotation.z = noseSprRotZ;
    nosePivot.scale.set(1 + (1 - noseSprZ) * 0.22, 1 + (1 - noseSprZ) * 0.18, 1);

    skinBlushMat.opacity = currentPose.blushOpacity * 0.36 + (noseBoopTimer > 0 ? 0.22 : 0);

    return currentPose;
  };

  const getHipsWorldHeight = (): number => {
    hipsPivot.getWorldPosition(_worldPos);
    return _worldPos.y;
  };

  const isKnightActive = (): boolean => outfitMode === 'knight' && customization.showArmor;

  const impulseFabric = (
    target: 'all' | 'front' | 'back' | 'sides' | 'ribbons' = 'all',
    strength = 1.2,
  ): void => {
    const s = clamp(strength, 0.2, 2.5);
    if (target === 'all' || target === 'front') {
      applyChainImpulse(frontPanel.chain, 6.2 * s, (Math.random() - 0.5) * 2.2 * s);
    }
    if (target === 'all' || target === 'back') {
      applyChainImpulse(backPanel.chain, 6.6 * s, (Math.random() - 0.5) * 2.0 * s);
    }
    if (target === 'all' || target === 'sides') {
      applyChainImpulse(hipLPanel.chain, 5.4 * s, 1.2 * s);
      applyChainImpulse(hipRPanel.chain, 5.4 * s, -1.2 * s);
    }
    if (target === 'all' || target === 'ribbons') {
      applyChainImpulse(ribbonLPanel.chain, 7.2 * s, 1.8 * s);
      applyChainImpulse(ribbonRPanel.chain, 7.2 * s, -1.8 * s);
      applyChainImpulse(helmetClothChain, 7.4 * s, (Math.random() - 0.5) * 2.0 * s);
    }
    if (outfitMode === 'solo') {
      soloRig.impulse(6.8 * s);
    }
  };

  const getFabricHitTelemetry = () => ({
    front: Number(frontPanel.chain.hitStrength.toFixed(2)),
    back: Number(backPanel.chain.hitStrength.toFixed(2)),
    hipLeft: Number(hipLPanel.chain.hitStrength.toFixed(2)),
    hipRight: Number(hipRPanel.chain.hitStrength.toFixed(2)),
    ribbonLeft: Number(ribbonLPanel.chain.hitStrength.toFixed(2)),
    ribbonRight: Number(ribbonRPanel.chain.hitStrength.toFixed(2)),
  });

  const setLookTarget = (nx: number, ny: number, active: boolean): void => {
    lookTargetX = clamp(nx, -1, 1);
    lookTargetY = clamp(ny, -1, 1);
    lookTargetActive = active;
  };

  const boopFace = (target: 'eyes' | 'eyebrows' | 'nose'): void => {
    if (target === 'eyes') {
      eyeBoopTimer = 0.44;
      springs.pupilPop.velocity += 6.5;
      springs.browLY.velocity += 4.2;
      springs.browRY.velocity += 3.6;
    } else if (target === 'eyebrows') {
      browBoopTimer = 0.48;
      springs.browLY.velocity += 10.5;
      springs.browRY.velocity += 8.2;
      springs.browLRot.velocity += 4.5;
      springs.browRRot.velocity -= 3.8;
    } else if (target === 'nose') {
      noseBoopTimer = 0.52;
      springs.noseScaleZ.velocity -= 7.8;
      springs.noseY.velocity += 6.2;
      springs.noseRotZ.velocity += 8.5;
      springs.browLY.velocity += 5.4;
      springs.browRY.velocity += 4.8;
    }
  };

  const setCustomBrowFrames = (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    options?: {
      playing?: boolean;
      fps?: number;
      lockedFrame?: number | null;
    },
  ): void => {
    if (options?.playing !== undefined) browAnimPlaying = options.playing;
    if (options?.fps !== undefined) browAnimFps = clamp(options.fps, 1, 24);
    if (options?.lockedFrame !== undefined) browLockedFrame = options.lockedFrame;

    if (!frames || frames.length === 0) {
      usingCustomBrowFrames = false;
      const idx =
        browLockedFrame !== null
          ? ((browLockedFrame % defaultBrowFrameTextures.length) +
              defaultBrowFrameTextures.length) %
            defaultBrowFrameTextures.length
          : 0;
      browLayerMat.map = defaultBrowFrameTextures[idx] ?? headCubeTex.browLayer;
      browLayerMat.needsUpdate = true;
      return;
    }

    usingCustomBrowFrames = true;
    while (customBrowFrameTextures.length < frames.length) {
      const idx = customBrowFrameTextures.length;
      customBrowFrameTextures.push(createPaintedEyebrowTexture(frames[idx], maxAnisotropy));
    }
    while (customBrowFrameTextures.length > frames.length) {
      const popped = customBrowFrameTextures.pop();
      popped?.dispose();
    }
    for (let i = 0; i < frames.length; i++) {
      paintEyebrowGridToCanvas(frames[i], customBrowFrameTextures[i].image as HTMLCanvasElement);
      customBrowFrameTextures[i].needsUpdate = true;
    }

    const activeIdx =
      browLockedFrame !== null
        ? ((browLockedFrame % customBrowFrameTextures.length) + customBrowFrameTextures.length) %
          customBrowFrameTextures.length
        : 0;
    browLayerMat.map = customBrowFrameTextures[activeIdx];
    browLayerMat.needsUpdate = true;
  };

  const setCustomBrowPixels = (
    grid: ReadonlyArray<ReadonlyArray<string | null>> | null,
  ): void => {
    if (!grid) {
      setCustomBrowFrames(null, { playing: true, lockedFrame: null });
      return;
    }
    setCustomBrowFrames([grid], { playing: false, lockedFrame: 0 });
  };

  const setCustomHelmetFrames = (
    frames: ReadonlyArray<ReadonlyArray<ReadonlyArray<string | null>>> | null,
    options?: {
      playing?: boolean;
      fps?: number;
      lockedFrame?: number | null;
    },
  ): void => {
    if (options?.playing !== undefined) helmetAnimPlaying = options.playing;
    if (options?.fps !== undefined) helmetAnimFps = clamp(options.fps, 1, 24);
    if (options?.lockedFrame !== undefined) helmetLockedFrame = options.lockedFrame;

    if (!frames || frames.length === 0) {
      usingCustomHelmetFrames = false;
      const idx =
        helmetLockedFrame !== null
          ? ((helmetLockedFrame % defaultHelmetFrameTextures.length) +
              defaultHelmetFrameTextures.length) %
            defaultHelmetFrameTextures.length
          : 0;
      helmetVisorMat.map = defaultHelmetFrameTextures[idx];
      helmetVisorMat.needsUpdate = true;
      return;
    }

    usingCustomHelmetFrames = true;
    while (customHelmetFrameTextures.length < frames.length) {
      const idx = customHelmetFrameTextures.length;
      customHelmetFrameTextures.push(createPaintedHelmetTexture(frames[idx], maxAnisotropy));
    }
    while (customHelmetFrameTextures.length > frames.length) {
      const popped = customHelmetFrameTextures.pop();
      popped?.dispose();
    }
    for (let i = 0; i < frames.length; i++) {
      paintHelmetGridToCanvas(frames[i], customHelmetFrameTextures[i].image as HTMLCanvasElement);
      customHelmetFrameTextures[i].needsUpdate = true;
    }

    const activeIdx =
      helmetLockedFrame !== null
        ? ((helmetLockedFrame % customHelmetFrameTextures.length) +
            customHelmetFrameTextures.length) %
          customHelmetFrameTextures.length
        : 0;
    helmetVisorMat.map = customHelmetFrameTextures[activeIdx];
    helmetVisorMat.needsUpdate = true;
  };

  const dispose = (): void => {
    textures.dispose();
    headCubeTex.dispose();
    for (const tex of defaultBrowFrameTextures) tex.dispose();
    for (const tex of customBrowFrameTextures) tex.dispose();
    for (const tex of defaultHelmetFrameTextures) tex.dispose();
    for (const tex of customHelmetFrameTextures) tex.dispose();
    soloRig.dispose();
    knightTex.dispose();
    fabricTex.dispose();
    hairWispTex.dispose();
    hairSheetTex.dispose();
    armorSheetTex.dispose();
    itemSheetTex.dispose();
    skinOverlayTex.dispose();
    for (const g of geometries) {
      g.dispose();
    }
    for (const m of materials) {
      m.dispose();
    }
  };

  return {
    group,
    update,
    setOutfitMode,
    setTheme,
    setCustomization,
    setExplodedAmount,
    setSpringTuning,
    setHighlightedParts,
    getInspectables: () => inspectables,
    getPartMetadata: (id: InspectablePartId) => INSPECTABLE_PARTS[id],
    getHipsWorldHeight,
    getLanternLight: () => lanternLight,
    impulseFabric,
    getFabricHitTelemetry,
    setLookTarget,
    boopFace,
    setCustomBrowPixels,
    setCustomBrowFrames,
    setCustomHelmetFrames,
    setCustomSoloArmorFrames: soloRig.setCustomArmorFrames,
    setCustomSoloCoatSurface: soloRig.setCustomCoatSurface,
    setCustomSoloHairFrames: soloRig.setCustomHairFrames,
    getHandMount: () => itemMount,
    getBackMount: () => externalBackMount,
    dispose,
  };
}
