import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createPixelDissolveDropPool } from './timEffects';
import {
  SOLO_ARMOR_CANVAS_H,
  SOLO_ARMOR_CANVAS_W,
  createAnimatedSoloArmorPresetFrames,
  createPaintedPixelGridTexture,
} from './timTextures';
import {
  TIM_THEMES,
  type OutfitMode,
  type TimAnimation,
  type TimCustomization,
  type TimExpression,
  type TimThemeId,
} from './timTypes';

/**
 * Canonical Roblox R15 Stud Scale fitted to ~2.0 world units standing height
 * so Roblox Tim matches the Studio stage, Auction Fountain & Plaza bidders seamlessly.
 */
const ST = 0.365;

function rbxBox(w: number, h: number, d: number, r = 0.028): RoundedBoxGeometry {
  return new RoundedBoxGeometry(
    w,
    h,
    d,
    3,
    Math.min(r, w * 0.28, h * 0.28, d * 0.28),
  );
}

export interface RobloxTimRigHandle {
  group: THREE.Group;
  update: (
    dt: number,
    elapsedTime: number,
    animation: TimAnimation,
    expression: TimExpression,
  ) => { shadowScale: number; shadowOpacity: number };
  setOutfitMode: (mode: OutfitMode) => void;
  setTheme: (themeId: TimThemeId) => void;
  setCustomization: (next: Partial<TimCustomization>) => void;
  setExplodedAmount: (amount: number) => void;
  setCustomSoloBackEmblem: (grid: ReadonlyArray<ReadonlyArray<string | null>> | null) => void;
  getHandMount: () => THREE.Group;
  getBackMount: () => THREE.Group;
  dispose: () => void;
}

function drawRobloxFace(
  ctx: CanvasRenderingContext2D,
  expression: TimExpression,
  isSolo: boolean,
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  const eyeColor = isSolo ? '#a855f7' : '#111827';
  const irisGlow = isSolo ? '#e9d5ff' : '#ffffff';
  const browColor = isSolo ? '#18181b' : '#4a2b17';
  const mouthColor = '#111827';

  // Eyes (centered on upper-mid cylinder wrap)
  const lx = w * 0.36;
  const rx = w * 0.64;
  const ey = h * 0.45;

  const drawEyeOval = (x: number, y: number, rxRad: number, ryRad: number): void => {
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.ellipse(x, y, rxRad, ryRad, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glossy Roblox highlight catchlight
    ctx.fillStyle = irisGlow;
    ctx.beginPath();
    ctx.ellipse(x - rxRad * 0.25, y - ryRad * 0.28, rxRad * 0.3, ryRad * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Eyebrows
  ctx.strokeStyle = browColor;
  ctx.lineWidth = 7;
  if (expression === 'focused') {
    ctx.beginPath();
    ctx.moveTo(lx - 18, ey - 28);
    ctx.lineTo(lx + 15, ey - 18);
    ctx.moveTo(rx + 18, ey - 28);
    ctx.lineTo(rx - 15, ey - 18);
    ctx.stroke();
  } else if (expression === 'surprised') {
    ctx.beginPath();
    ctx.moveTo(lx - 16, ey - 32);
    ctx.quadraticCurveTo(lx, ey - 42, lx + 16, ey - 32);
    ctx.moveTo(rx - 16, ey - 32);
    ctx.quadraticCurveTo(rx, ey - 42, rx + 16, ey - 32);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(lx - 16, ey - 26);
    ctx.quadraticCurveTo(lx, ey - 31, lx + 15, ey - 25);
    ctx.moveTo(rx - 15, ey - 25);
    ctx.quadraticCurveTo(rx, ey - 31, rx + 16, ey - 26);
    ctx.stroke();
  }

  // Eye shapes by expression
  if (expression === 'wink') {
    drawEyeOval(lx, ey, 11, 16);
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(rx - 13, ey + 2);
    ctx.quadraticCurveTo(rx, ey - 10, rx + 13, ey + 2);
    ctx.stroke();
  } else if (expression === 'sleepy') {
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(lx - 13, ey + 3);
    ctx.quadraticCurveTo(lx, ey + 8, lx + 13, ey + 3);
    ctx.moveTo(rx - 13, ey + 3);
    ctx.quadraticCurveTo(rx, ey + 8, rx + 13, ey + 3);
    ctx.stroke();
  } else if (expression === 'surprised') {
    drawEyeOval(lx, ey, 12, 19);
    drawEyeOval(rx, ey, 12, 19);
  } else if (expression === 'focused') {
    drawEyeOval(lx, ey + 2, 12, 11);
    drawEyeOval(rx, ey + 2, 12, 11);
  } else {
    drawEyeOval(lx, ey, 11.5, 16);
    drawEyeOval(rx, ey, 11.5, 16);
  }

  // Mouth
  const my = h * 0.67;
  ctx.strokeStyle = mouthColor;
  ctx.lineWidth = 7;
  if (expression === 'happy') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(w * 0.37, my - 4);
    ctx.quadraticCurveTo(w * 0.5, my + 24, w * 0.63, my - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'surprised') {
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, my + 4, 14, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'focused') {
    ctx.beginPath();
    ctx.moveTo(w * 0.42, my + 3);
    ctx.quadraticCurveTo(w * 0.5, my - 2, w * 0.58, my + 1);
    ctx.stroke();
  } else if (expression === 'sleepy') {
    ctx.beginPath();
    ctx.moveTo(w * 0.44, my + 4);
    ctx.lineTo(w * 0.56, my + 4);
    ctx.stroke();
  } else {
    // Classic iconic friendly Roblox smile!
    ctx.beginPath();
    ctx.moveTo(w * 0.38, my - 2);
    ctx.quadraticCurveTo(w * 0.5, my + 15, w * 0.62, my - 2);
    ctx.stroke();
  }
}

function createRobloxClassicHeadGeometry(): THREE.LatheGeometry {
  // Iconic smooth beveled cylindrical Roblox head (radius ~0.235, height ~0.43)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.21),
    new THREE.Vector2(0.145, -0.21),
    new THREE.Vector2(0.205, -0.185),
    new THREE.Vector2(0.235, -0.12),
    new THREE.Vector2(0.235, 0.12),
    new THREE.Vector2(0.205, 0.185),
    new THREE.Vector2(0.145, 0.21),
    new THREE.Vector2(0.001, 0.21),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

export function createRobloxTimRig(
  initialOutfit: OutfitMode,
  initialTheme: TimThemeId,
  maxAnisotropy: number,
): RobloxTimRigHandle {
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

  let outfit: OutfitMode = initialOutfit;
  let theme: TimThemeId = initialTheme;
  let exploded = 0;
  let showArmor = true;
  let showHair = true;
  let enchanted = true;
  let lastFaceKey = '';

  const group = new THREE.Group();
  group.name = 'RobloxR15TimRoot';

  // --- Shared glossy-matte Roblox Plastic Materials ---
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf5c89e, roughness: 0.44, metalness: 0.02 }));
  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.48, metalness: 0.04 }));
  const jacketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.08 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56, metalness: 0.04 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.1 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4a2e1d, roughness: 0.46, metalness: 0.05 }));
  const armorPlateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.72 }));
  const armorDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.55 }));
  const goldTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.24, metalness: 0.86 }));
  const plumeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.05 }));
  const monarchCoatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161622, roughness: 0.46, metalness: 0.16 }));
  const monarchTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9d4edd,
      emissive: 0x9333ea,
      emissiveIntensity: 0.85,
      roughness: 0.28,
      metalness: 0.3,
    }),
  );
  const beltLeatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2820, roughness: 0.65, metalness: 0.08 }));
  const enchantedMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.12,
      wireframe: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // Face canvas texture
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256;
  faceCanvas.height = 256;
  const faceCtx = faceCanvas.getContext('2d')!;
  drawRobloxFace(faceCtx, 'neutral', outfit === 'solo');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = maxAnisotropy;
  const faceMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: faceTex,
      transparent: true,
      depthWrite: false,
    }),
  );

  // Solo Monarch back emblem texture (live-synced with Paint Studio!)
  let soloEmblemTex = createPaintedPixelGridTexture(
    createAnimatedSoloArmorPresetFrames('monarch')[0],
    SOLO_ARMOR_CANVAS_W,
    SOLO_ARMOR_CANVAS_H,
    maxAnisotropy,
  );
  const soloEmblemMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: soloEmblemTex,
      transparent: true,
      alphaTest: 0.2,
      emissive: 0xc084fc,
      emissiveMap: soloEmblemTex,
      emissiveIntensity: 1.0,
      roughness: 0.25,
    }),
  );

  // --- Root / Hip Rig Hierarchy (R15 exact joint tree) ---
  const rootPivot = new THREE.Group();
  rootPivot.name = 'HumanoidRootPart';
  group.add(rootPivot);

  const lowerTorsoY = 0.74; // 2.03 studs -> feet flush at y = 0
  const lowerTorsoPivot = new THREE.Group();
  lowerTorsoPivot.name = 'LowerTorso';
  lowerTorsoPivot.position.y = lowerTorsoY;
  rootPivot.add(lowerTorsoPivot);

  const lowerTorsoMesh = new THREE.Mesh(
    trackGeo(rbxBox(2.0 * ST, 0.5 * ST, 1.0 * ST, 0.032)),
    pantsMat,
  );
  lowerTorsoMesh.position.y = 0.08;
  lowerTorsoMesh.castShadow = true;
  lowerTorsoPivot.add(lowerTorsoMesh);

  // Belt & buckle
  const beltMesh = new THREE.Mesh(
    trackGeo(rbxBox(2.08 * ST, 0.22 * ST, 1.08 * ST, 0.018)),
    beltLeatherMat,
  );
  beltMesh.position.y = 0.14;
  const buckleMesh = new THREE.Mesh(
    trackGeo(rbxBox(0.46 * ST, 0.28 * ST, 0.12 * ST, 0.012)),
    goldTrimMat,
  );
  buckleMesh.position.set(0, 0.14, 0.54 * ST);
  lowerTorsoPivot.add(beltMesh, buckleMesh);

  // UpperTorso (Chest)
  const upperTorsoPivot = new THREE.Group();
  upperTorsoPivot.name = 'UpperTorso';
  upperTorsoPivot.position.y = 0.18;
  lowerTorsoPivot.add(upperTorsoPivot);

  const upperTorsoMesh = new THREE.Mesh(
    trackGeo(rbxBox(2.02 * ST, 1.54 * ST, 1.02 * ST, 0.036)),
    shirtMat,
  );
  upperTorsoMesh.position.y = 0.77 * ST;
  upperTorsoMesh.castShadow = true;
  upperTorsoPivot.add(upperTorsoMesh);

  // Explorer Jacket Overlayer
  const jacketGroup = new THREE.Group();
  jacketGroup.name = 'ExplorerJacketR15';
  const jLeft = new THREE.Mesh(trackGeo(rbxBox(0.76 * ST, 1.56 * ST, 1.1 * ST, 0.025)), jacketMat);
  jLeft.position.set(0.68 * ST, 0.77 * ST, 0);
  const jRight = jLeft.clone();
  jRight.position.x = -0.68 * ST;
  const jBack = new THREE.Mesh(trackGeo(rbxBox(2.1 * ST, 1.56 * ST, 0.22 * ST, 0.022)), jacketMat);
  jBack.position.set(0, 0.77 * ST, -0.46 * ST);
  jacketGroup.add(jLeft, jRight, jBack);
  upperTorsoPivot.add(jacketGroup);

  // Knight Breastplate & Royal Tabard Overlay
  const knightTorsoGroup = new THREE.Group();
  knightTorsoGroup.name = 'KnightCuirassR15';
  const cuirass = new THREE.Mesh(trackGeo(rbxBox(2.16 * ST, 1.48 * ST, 1.14 * ST, 0.03)), armorPlateMat);
  cuirass.position.y = 0.8 * ST;
  const chestTrim = new THREE.Mesh(trackGeo(rbxBox(1.8 * ST, 0.16 * ST, 1.2 * ST, 0.015)), goldTrimMat);
  chestTrim.position.y = 1.26 * ST;
  const crestDiamond = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), goldTrimMat);
  crestDiamond.position.set(0, 0.86 * ST, 0.59 * ST);
  const enchantShellTorso = new THREE.Mesh(trackGeo(rbxBox(2.26 * ST, 1.58 * ST, 1.24 * ST, 0.035)), enchantedMat);
  enchantShellTorso.position.y = 0.8 * ST;
  const tabardFront = new THREE.Mesh(trackGeo(rbxBox(0.95 * ST, 1.22 * ST, 0.06 * ST, 0.012)), plumeMat);
  tabardFront.position.set(0, -0.18, 0.54 * ST);
  knightTorsoGroup.add(cuirass, chestTrim, crestDiamond, enchantShellTorso, tabardFront);
  upperTorsoPivot.add(knightTorsoGroup);

  // Solo Leveling Monarch Coat Overlay + Twin Straps + 24×24 Live Runic Back Emblem
  const soloTorsoGroup = new THREE.Group();
  soloTorsoGroup.name = 'SoloMonarchCoatR15';
  const coatChest = new THREE.Mesh(trackGeo(rbxBox(2.14 * ST, 1.56 * ST, 1.12 * ST, 0.032)), monarchCoatMat);
  coatChest.position.y = 0.78 * ST;
  const innerTunic = new THREE.Mesh(trackGeo(rbxBox(0.74 * ST, 1.52 * ST, 0.08 * ST, 0.015)), trackMat(new THREE.MeshStandardMaterial({ color: 0x262637, roughness: 0.62, metalness: 0.05 })));
  innerTunic.position.set(0, 0.78 * ST, 0.56 * ST);
  const lapelL = new THREE.Mesh(trackGeo(rbxBox(0.14 * ST, 1.54 * ST, 0.1 * ST, 0.012)), monarchTrimMat);
  lapelL.position.set(0.39 * ST, 0.78 * ST, 0.55 * ST);
  const lapelR = lapelL.clone();
  lapelR.position.x = -0.39 * ST;
  const highCollarBack = new THREE.Mesh(trackGeo(rbxBox(2.16 * ST, 0.34 * ST, 0.18 * ST, 0.022)), monarchCoatMat);
  highCollarBack.position.set(0, 1.62 * ST, -0.46 * ST);
  const highCollarL = new THREE.Mesh(trackGeo(rbxBox(0.16 * ST, 0.32 * ST, 0.88 * ST, 0.02)), monarchCoatMat);
  highCollarL.position.set(1.0 * ST, 1.61 * ST, -0.06 * ST);
  const highCollarR = highCollarL.clone();
  highCollarR.position.x = -1.0 * ST;
  const collarTrim = new THREE.Mesh(trackGeo(rbxBox(2.18 * ST, 0.055 * ST, 0.2 * ST, 0.01)), monarchTrimMat);
  collarTrim.position.set(0, 1.79 * ST, -0.46 * ST);
  const strapA = new THREE.Mesh(trackGeo(rbxBox(1.45 * ST, 0.11 * ST, 0.055 * ST, 0.01)), beltLeatherMat);
  strapA.position.set(0, 0.9 * ST, 0.6 * ST);
  strapA.rotation.z = 0.38;
  const strapB = strapA.clone();
  strapB.rotation.z = -0.38;
  const strapBuckle = new THREE.Mesh(trackGeo(rbxBox(0.24 * ST, 0.22 * ST, 0.075 * ST, 0.012)), armorPlateMat);
  strapBuckle.position.set(0, 0.9 * ST, 0.62 * ST);
  // Back glowing 24×24 runic crest plaque (live Paint Studio synced!)
  const emblemPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.56, 0.56)), soloEmblemMat);
  emblemPlane.position.set(0, 0.86 * ST, -0.59 * ST);
  emblemPlane.rotation.y = Math.PI;
  // Flared coat tails (front split panels + back longtail!)
  const coatTailBack = new THREE.Mesh(trackGeo(rbxBox(2.14 * ST, 1.55 * ST, 0.14 * ST, 0.02)), monarchCoatMat);
  coatTailBack.position.set(0, -0.22, -0.52 * ST);
  coatTailBack.rotation.x = 0.14;
  const coatTailTrim = new THREE.Mesh(trackGeo(rbxBox(2.18 * ST, 0.09 * ST, 0.16 * ST, 0.01)), monarchTrimMat);
  coatTailTrim.position.set(0, -0.5, -0.55 * ST);
  const coatFlapL = new THREE.Mesh(trackGeo(rbxBox(0.84 * ST, 1.42 * ST, 0.12 * ST, 0.02)), monarchCoatMat);
  coatFlapL.position.set(0.66 * ST, -0.18, 0.48 * ST);
  coatFlapL.rotation.x = -0.12;
  const coatFlapR = coatFlapL.clone();
  coatFlapR.position.x = -0.66 * ST;
  soloTorsoGroup.add(
    coatChest,
    innerTunic,
    lapelL,
    lapelR,
    highCollarBack,
    highCollarL,
    highCollarR,
    collarTrim,
    strapA,
    strapB,
    strapBuckle,
    emblemPlane,
    coatTailBack,
    coatTailTrim,
    coatFlapL,
    coatFlapR,
  );
  upperTorsoPivot.add(soloTorsoGroup);

  // External Back Mount (for Auction Capes / Items won in World Studio)
  const externalBackMount = new THREE.Group();
  externalBackMount.name = 'RobloxBackAttachment';
  externalBackMount.position.set(0, 0.86 * ST, -0.66 * ST);
  upperTorsoPivot.add(externalBackMount);

  // --- Head (Iconic Beveled Cylindrical Roblox Head!) ---
  const headPivot = new THREE.Group();
  headPivot.name = 'Head';
  headPivot.position.y = 1.58 * ST + 0.21;
  upperTorsoPivot.add(headPivot);

  const headMesh = new THREE.Mesh(trackGeo(createRobloxClassicHeadGeometry()), skinMat);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Neck peg seamlessly joining UpperTorso to Head
  const neckMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 16)),
    skinMat,
  );
  neckMesh.position.y = -0.22;
  headPivot.add(neckMesh);

  // Curved Roblox Face Decal Patch wrapping smoothly onto front of cylinder
  const faceArcGeo = trackGeo(
    new THREE.CylinderGeometry(0.241, 0.241, 0.34, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
  );
  const faceMesh = new THREE.Mesh(faceArcGeo, faceMat);
  faceMesh.position.y = -0.01;
  headPivot.add(faceMesh);

  // Hair Group (Sculpted Roblox-style layered hair hugging the beveled head)
  const hairGroup = new THREE.Group();
  hairGroup.name = 'RobloxHair';
  const hairCrown = new THREE.Mesh(trackGeo(rbxBox(0.5, 0.14, 0.5, 0.055)), hairMat);
  hairCrown.position.set(0, 0.19, -0.01);
  const hairBack = new THREE.Mesh(trackGeo(rbxBox(0.49, 0.34, 0.16, 0.045)), hairMat);
  hairBack.position.set(0, 0.04, -0.18);
  const hairSideL = new THREE.Mesh(trackGeo(rbxBox(0.08, 0.28, 0.3, 0.025)), hairMat);
  hairSideL.position.set(0.225, 0.06, -0.05);
  const hairSideR = hairSideL.clone();
  hairSideR.position.x = -0.225;
  const hairBangL = new THREE.Mesh(trackGeo(rbxBox(0.18, 0.085, 0.09, 0.025)), hairMat);
  hairBangL.position.set(-0.1, 0.175, 0.195);
  hairBangL.rotation.z = 0.2;
  const hairBangR = new THREE.Mesh(trackGeo(rbxBox(0.21, 0.095, 0.095, 0.025)), hairMat);
  hairBangR.position.set(0.09, 0.17, 0.2);
  hairBangR.rotation.z = -0.24;
  const hairBangCenter = new THREE.Mesh(trackGeo(rbxBox(0.13, 0.075, 0.08, 0.02)), hairMat);
  hairBangCenter.position.set(0, 0.185, 0.21);
  hairBangCenter.rotation.z = -0.12;
  const hairSpike1 = new THREE.Mesh(trackGeo(rbxBox(0.16, 0.11, 0.19, 0.035)), hairMat);
  hairSpike1.position.set(-0.1, 0.255, 0.04);
  hairSpike1.rotation.set(0.22, 0, 0.24);
  const hairSpike2 = new THREE.Mesh(trackGeo(rbxBox(0.17, 0.12, 0.21, 0.035)), hairMat);
  hairSpike2.position.set(0.1, 0.265, 0.02);
  hairSpike2.rotation.set(0.18, 0, -0.2);
  hairGroup.add(hairCrown, hairBack, hairSideL, hairSideR, hairBangL, hairBangR, hairBangCenter, hairSpike1, hairSpike2);
  headPivot.add(hairGroup);

  // Knight Open-Face Helmet Overlay + Gold Brow Bar, Cheek Guards, Winged Crest & Flowing Plume
  const knightHelmetGroup = new THREE.Group();
  knightHelmetGroup.name = 'KnightHelmetR15';
  const helmCrown = new THREE.Mesh(trackGeo(rbxBox(0.54, 0.19, 0.54, 0.055)), armorPlateMat);
  helmCrown.position.set(0, 0.175, -0.01);
  const helmBackShell = new THREE.Mesh(trackGeo(rbxBox(0.54, 0.36, 0.22, 0.045)), armorPlateMat);
  helmBackShell.position.set(0, 0.02, -0.17);
  const helmBrow = new THREE.Mesh(trackGeo(rbxBox(0.56, 0.075, 0.14, 0.018)), goldTrimMat);
  helmBrow.position.set(0, 0.14, 0.215);
  const helmNoseGuard = new THREE.Mesh(trackGeo(rbxBox(0.055, 0.11, 0.06, 0.01)), goldTrimMat);
  helmNoseGuard.position.set(0, 0.07, 0.248);
  const helmCheekL = new THREE.Mesh(trackGeo(rbxBox(0.095, 0.26, 0.36, 0.02)), armorDarkMat);
  helmCheekL.position.set(0.245, -0.03, 0.01);
  const helmCheekR = helmCheekL.clone();
  helmCheekR.position.x = -0.245;
  const helmCrest = new THREE.Mesh(trackGeo(rbxBox(0.075, 0.17, 0.42, 0.02)), goldTrimMat);
  helmCrest.position.set(0, 0.32, 0.01);
  const plumePivot = new THREE.Group();
  plumePivot.position.set(0, 0.3, -0.2);
  const plumeMain = new THREE.Mesh(trackGeo(rbxBox(0.11, 0.16, 0.34, 0.03)), plumeMat);
  plumeMain.position.set(0, -0.02, -0.16);
  plumeMain.rotation.x = -0.35;
  const plumeTip = new THREE.Mesh(trackGeo(rbxBox(0.09, 0.12, 0.26, 0.02)), plumeMat);
  plumeTip.position.set(0, -0.14, -0.32);
  plumeTip.rotation.x = -0.68;
  plumePivot.add(plumeMain, plumeTip);
  knightHelmetGroup.add(
    helmCrown,
    helmBackShell,
    helmBrow,
    helmNoseGuard,
    helmCheekL,
    helmCheekR,
    helmCrest,
    plumePivot,
  );
  headPivot.add(knightHelmetGroup);

  // --- Articulated R15 Arms (UpperArm -> LowerArm -> Hand) ---
  const buildArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.name = side === 1 ? 'LeftUpperArm' : 'RightUpperArm';
    shoulder.position.set(side * 1.52 * ST, 1.32 * ST, 0);
    upperTorsoPivot.add(shoulder);

    const upper = new THREE.Mesh(trackGeo(rbxBox(0.96 * ST, 0.78 * ST, 0.96 * ST, 0.03)), shirtMat);
    upper.position.y = -0.28 * ST;
    upper.castShadow = true;
    shoulder.add(upper);

    const pauldron = new THREE.Mesh(trackGeo(rbxBox(1.12 * ST, 0.48 * ST, 1.1 * ST, 0.03)), armorPlateMat);
    pauldron.position.set(side * 0.015, 0.0, 0);
    const pauldronTrim = new THREE.Mesh(trackGeo(rbxBox(1.15 * ST, 0.075 * ST, 1.13 * ST, 0.015)), goldTrimMat);
    pauldronTrim.position.set(side * 0.015, -0.16 * ST, 0);
    shoulder.add(pauldron, pauldronTrim);

    const elbow = new THREE.Group();
    elbow.name = side === 1 ? 'LeftLowerArm' : 'RightLowerArm';
    elbow.position.y = -0.66 * ST;
    shoulder.add(elbow);

    const lower = new THREE.Mesh(trackGeo(rbxBox(0.94 * ST, 0.76 * ST, 0.94 * ST, 0.03)), skinMat);
    lower.position.y = -0.34 * ST;
    lower.castShadow = true;
    elbow.add(lower);

    const gauntlet = new THREE.Mesh(trackGeo(rbxBox(1.06 * ST, 0.62 * ST, 1.06 * ST, 0.025)), armorPlateMat);
    gauntlet.position.y = -0.36 * ST;
    const cuffGem = new THREE.Mesh(trackGeo(rbxBox(0.14 * ST, 0.24 * ST, 0.08 * ST, 0.01)), monarchTrimMat);
    cuffGem.position.set(side * 0.52 * ST, -0.4 * ST, 0);
    elbow.add(gauntlet, cuffGem);

    const hand = new THREE.Mesh(trackGeo(rbxBox(0.9 * ST, 0.34 * ST, 0.9 * ST, 0.025)), skinMat);
    hand.position.y = -0.82 * ST;
    elbow.add(hand);

    const mount = new THREE.Group();
    mount.position.set(0, -0.84 * ST, 0.14);
    mount.rotation.x = Math.PI * 0.38;
    elbow.add(mount);

    return { shoulder, elbow, upper, lower, hand, pauldron, pauldronTrim, gauntlet, cuffGem, mount };
  };

  const armL = buildArm(1);
  const armR = buildArm(-1);

  // Solo Leveling Dual Daggers (Frost Baruka left, Shadow Knight Killer right)
  const buildDagger = (bladeHex: number, glowHex: number) => {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(
      trackGeo(rbxBox(0.06, 0.56, 0.11, 0.012)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: bladeHex,
          emissive: glowHex,
          emissiveIntensity: 0.72,
          roughness: 0.18,
          metalness: 0.65,
        }),
      ),
    );
    blade.position.y = 0.34;
    const guard = new THREE.Mesh(trackGeo(rbxBox(0.14, 0.05, 0.24, 0.01)), goldTrimMat);
    guard.position.y = 0.05;
    const grip = new THREE.Mesh(trackGeo(rbxBox(0.06, 0.18, 0.06, 0.01)), beltLeatherMat);
    grip.position.y = -0.05;
    g.add(blade, guard, grip);
    return g;
  };
  const soloDaggerL = buildDagger(0x7dd3fc, 0x0284c7);
  const soloDaggerR = buildDagger(0xc084fc, 0x7e22ce);
  armL.mount.add(soloDaggerL);
  armR.mount.add(soloDaggerR);

  // --- Articulated R15 Legs (UpperLeg -> LowerLeg -> Foot flush at y = 0) ---
  const buildLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.name = side === 1 ? 'LeftUpperLeg' : 'RightUpperLeg';
    hip.position.set(side * 0.52 * ST, lowerTorsoY - 0.02, 0);
    rootPivot.add(hip);

    const upper = new THREE.Mesh(trackGeo(rbxBox(0.96 * ST, 0.86 * ST, 0.96 * ST, 0.03)), pantsMat);
    upper.position.y = -0.4 * ST;
    upper.castShadow = true;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.name = side === 1 ? 'LeftLowerLeg' : 'RightLowerLeg';
    knee.position.y = -0.8 * ST;
    hip.add(knee);

    const lower = new THREE.Mesh(trackGeo(rbxBox(0.94 * ST, 0.86 * ST, 0.94 * ST, 0.03)), pantsMat);
    lower.position.y = -0.42 * ST;
    lower.castShadow = true;
    knee.add(lower);

    const greave = new THREE.Mesh(trackGeo(rbxBox(1.06 * ST, 0.72 * ST, 1.06 * ST, 0.024)), armorPlateMat);
    greave.position.y = -0.42 * ST;
    knee.add(greave);

    const foot = new THREE.Mesh(trackGeo(rbxBox(0.98 * ST, 0.34 * ST, 1.08 * ST, 0.028)), shoeMat);
    foot.position.set(0, -1.0 * ST, 0.04 * ST);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee, upper, lower, greave, foot };
  };

  const legL = buildLeg(1);
  const legR = buildLeg(-1);

  // Subtle Solo Monarch rising shadow aura pixel pool
  const auraPool = createPixelDissolveDropPool({
    name: 'RobloxSoloAuraPool',
    parent: group,
    colors: [0xa855f7, 0xc084fc, 0x3b0764, 0x38bdf8],
    count: 22,
    cubeSize: 0.045,
    renderOrder: 10,
    trackGeo,
    trackMat,
  });
  let auraAccum = 0;

  // Apply Outfit / Theme Colors & Visibility
  const applyVisuals = (): void => {
    const isKnight = outfit === 'knight';
    const isSolo = outfit === 'solo';
    const isExplorer = outfit === 'explorer';
    const pal = TIM_THEMES[theme];

    shirtMat.color.set(isSolo ? 0x1e1e2b : isKnight ? 0x2563eb : pal.shirtBase);
    jacketMat.color.set(pal.jacketBase);
    pantsMat.color.set(isSolo ? 0x14141f : isKnight ? 0x1e293b : pal.pantsBase);
    shoeMat.color.set(isSolo ? 0x1f1e2e : isKnight ? 0x475569 : pal.bootBase);
    hairMat.color.set(isSolo ? 0x141421 : pal.hairBase);
    plumeMat.color.set(pal.scarfBase);

    jacketGroup.visible = isExplorer;
    knightTorsoGroup.visible = isKnight && showArmor;
    soloTorsoGroup.visible = isSolo && showArmor;
    enchantShellTorso.visible = isKnight && showArmor && enchanted;

    knightHelmetGroup.visible = isKnight && showArmor;
    hairGroup.visible = showHair && !(isKnight && showArmor);

    for (const arm of [armL, armR]) {
      arm.upper.material = isSolo && showArmor ? monarchCoatMat : isKnight && showArmor ? armorDarkMat : shirtMat;
      arm.lower.material = isSolo && showArmor ? monarchCoatMat : skinMat;
      arm.pauldron.visible = (isKnight || isSolo) && showArmor;
      arm.pauldron.material = isSolo ? monarchCoatMat : armorPlateMat;
      arm.pauldronTrim.visible = (isKnight || isSolo) && showArmor;
      arm.pauldronTrim.material = isSolo ? monarchTrimMat : goldTrimMat;
      arm.gauntlet.visible = (isKnight || isSolo) && showArmor;
      arm.gauntlet.material = isSolo ? monarchCoatMat : armorPlateMat;
      arm.cuffGem.visible = isSolo && showArmor && enchanted;
    }

    for (const leg of [legL, legR]) {
      leg.greave.visible = (isKnight || isSolo) && showArmor;
      leg.greave.material = isSolo ? monarchCoatMat : armorPlateMat;
    }

    soloDaggerL.visible = isSolo && showArmor;
    soloDaggerR.visible = isSolo && showArmor;

    // Exploded layer preview (gated cleanly above 0.08 so the default 0.07 studio view stays crisp & snug!)
    const ex = exploded > 0.08 ? ((exploded - 0.08) / 0.92) * 0.36 : 0;
    knightTorsoGroup.position.set(0, 0, ex * 0.8);
    soloTorsoGroup.position.set(0, 0, ex * 0.3);
    knightHelmetGroup.position.set(0, ex * 1.15, 0);
    hairGroup.position.set(0, ex * 0.85, 0);
    armL.shoulder.position.x = 1.5 * ST + ex * 0.7;
    armR.shoulder.position.x = -1.5 * ST - ex * 0.7;
  };

  applyVisuals();

  const update = (
    dt: number,
    elapsedTime: number,
    animation: TimAnimation,
    expression: TimExpression,
  ): { shadowScale: number; shadowOpacity: number } => {
    const faceKey = `${expression}:${outfit === 'solo'}`;
    if (faceKey !== lastFaceKey) {
      lastFaceKey = faceKey;
      drawRobloxFace(faceCtx, expression, outfit === 'solo');
      faceTex.needsUpdate = true;
    }

    // Reset baseline transforms
    rootPivot.position.y = 0;
    upperTorsoPivot.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    armL.shoulder.rotation.set(0, 0, 0);
    armR.shoulder.rotation.set(0, 0, 0);
    armL.elbow.rotation.set(0, 0, 0);
    armR.elbow.rotation.set(0, 0, 0);
    legL.hip.rotation.set(0, 0, 0);
    legR.hip.rotation.set(0, 0, 0);
    legL.knee.rotation.set(0, 0, 0);
    legR.knee.rotation.set(0, 0, 0);

    let shadowScale = 1.0;
    let shadowOpacity = 0.52;

    if (animation === 'idle') {
      const b = Math.sin(elapsedTime * 2.1);
      upperTorsoPivot.position.y = 0.18 + b * 0.012;
      armL.shoulder.rotation.z = 0.08 + b * 0.025;
      armR.shoulder.rotation.z = -0.08 - b * 0.025;
      armL.elbow.rotation.x = -0.14;
      armR.elbow.rotation.x = -0.14;
      headPivot.rotation.y = Math.sin(elapsedTime * 0.9) * 0.12;
    } else if (animation === 'walk' || animation === 'run') {
      const spd = animation === 'run' ? 9.5 : 5.4;
      const amp = animation === 'run' ? 0.78 : 0.48;
      const s = Math.sin(elapsedTime * spd);
      const bob = Math.abs(Math.cos(elapsedTime * spd)) * (animation === 'run' ? 0.08 : 0.035);
      rootPivot.position.y = bob;
      upperTorsoPivot.rotation.x = animation === 'run' ? 0.16 : 0.05;
      legL.hip.rotation.x = s * amp;
      legR.hip.rotation.x = -s * amp;
      legL.knee.rotation.x = Math.max(0, -s) * amp * 0.65;
      legR.knee.rotation.x = Math.max(0, s) * amp * 0.65;
      armL.shoulder.rotation.x = -s * amp * 0.85;
      armR.shoulder.rotation.x = s * amp * 0.85;
      armL.elbow.rotation.x = -0.35;
      armR.elbow.rotation.x = -0.35;
    } else if (animation === 'jump') {
      const j = Math.abs(Math.sin(elapsedTime * 4.2));
      rootPivot.position.y = j * 0.36;
      armL.shoulder.rotation.z = 0.5 + j * 0.55;
      armR.shoulder.rotation.z = -0.5 - j * 0.55;
      legL.hip.rotation.x = -j * 0.3;
      legR.hip.rotation.x = j * 0.22;
      shadowScale = 1 - j * 0.28;
      shadowOpacity = 0.52 - j * 0.22;
    } else if (animation === 'wave') {
      armR.shoulder.rotation.z = -2.45;
      armR.elbow.rotation.z = Math.sin(elapsedTime * 8) * 0.38;
      armL.shoulder.rotation.z = 0.12;
      headPivot.rotation.z = 0.08;
    } else if (animation === 'celebrate') {
      const c = Math.abs(Math.sin(elapsedTime * 6.5));
      rootPivot.position.y = c * 0.24;
      armL.shoulder.rotation.x = -2.55;
      armR.shoulder.rotation.x = -2.55;
      armL.shoulder.rotation.z = 0.28 + Math.sin(elapsedTime * 8) * 0.12;
      armR.shoulder.rotation.z = -0.28 - Math.sin(elapsedTime * 8) * 0.12;
      shadowScale = 1 - c * 0.18;
    } else if (animation === 'fight') {
      const f = Math.sin(elapsedTime * 7.5);
      upperTorsoPivot.rotation.y = f * 0.38;
      armR.shoulder.rotation.x = -1.25 + f * 0.95;
      armL.shoulder.rotation.x = -0.85 - f * 0.7;
      armR.elbow.rotation.x = -0.45;
      legL.hip.rotation.x = -0.22;
      legR.hip.rotation.x = 0.24;
    } else if (animation === 'think') {
      armR.shoulder.rotation.x = -1.05;
      armR.elbow.rotation.x = -1.1;
      headPivot.rotation.set(0.12, -0.18, 0.12);
    } else if (animation === 'talk') {
      const t = Math.sin(elapsedTime * 5.2);
      armL.shoulder.rotation.x = -0.45 + t * 0.18;
      armR.shoulder.rotation.x = -0.35 - t * 0.22;
      headPivot.rotation.x = Math.sin(elapsedTime * 3.8) * 0.08;
    }

    // Gentle knight plume sway
    plumePivot.rotation.x = -0.1 + Math.sin(elapsedTime * 3.4) * 0.12;

    // Solo Leveling shadow aura sparkles
    if (outfit === 'solo' && showArmor && enchanted) {
      auraAccum += dt * 10;
      while (auraAccum >= 1) {
        auraAccum -= 1;
        const a = Math.random() * Math.PI * 2;
        auraPool.spawn({
          x: Math.cos(a) * (0.56 + Math.random() * 0.24),
          y: 0.25 + Math.random() * 1.2,
          z: Math.sin(a) * (0.42 + Math.random() * 0.24),
          vx: (Math.random() - 0.5) * 0.14,
          vy: 0.45 + Math.random() * 0.35,
          vz: (Math.random() - 0.5) * 0.14,
          maxLife: 0.7 + Math.random() * 0.5,
        });
      }
      auraPool.update(dt, -0.04);
    } else {
      auraPool.update(dt, -0.04);
    }

    return { shadowScale, shadowOpacity };
  };

  return {
    group,
    update,
    setOutfitMode: (mode) => {
      outfit = mode;
      applyVisuals();
    },
    setTheme: (themeId) => {
      theme = themeId;
      applyVisuals();
    },
    setCustomization: (next) => {
      if (next.showArmor !== undefined) showArmor = next.showArmor;
      if (next.showBangs !== undefined) showHair = next.showBangs;
      if (next.enchanted !== undefined) enchanted = next.enchanted;
      applyVisuals();
    },
    setExplodedAmount: (amount) => {
      exploded = Math.max(0, Math.min(1, amount));
      applyVisuals();
    },
    setCustomSoloBackEmblem: (grid) => {
      const nextGrid = grid ?? createAnimatedSoloArmorPresetFrames('monarch')[0];
      const prev = soloEmblemTex;
      soloEmblemTex = createPaintedPixelGridTexture(
        nextGrid,
        SOLO_ARMOR_CANVAS_W,
        SOLO_ARMOR_CANVAS_H,
        maxAnisotropy,
      );
      soloEmblemMat.map = soloEmblemTex;
      soloEmblemMat.emissiveMap = soloEmblemTex;
      soloEmblemMat.needsUpdate = true;
      prev.dispose();
    },
    getHandMount: () => armR.mount,
    getBackMount: () => externalBackMount,
    dispose: () => {
      faceTex.dispose();
      soloEmblemTex.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
