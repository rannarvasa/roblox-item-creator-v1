import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createTimCharacter } from './createTimCharacter';
import {
  createStudioMcpEngine,
  MCP_QUICK_PRESETS,
  MCP_TOOLS,
  type McpCallResult,
  type StudioMcpController,
  type StudioMcpEngine,
} from './timMcp';
import { clamp, expDamp } from './timRigMath';
import {
  PLAZA_BIDDERS,
  RARITY_META,
  STUDIO_ITEMS,
  STUDIO_ITEM_MAP,
  computeItemSellPrice,
  createAuctionState,
  equipInventoryItem,
  getEquippedItemId,
  getMysteryDisplayId,
  getMysteryWeaponLabel,
  placeBid,
  sellItemToFountain,
  settleAuctionRound,
  startAuctionRound,
  stepAuctionTimer,
  type AuctionState,
  type CharacterStudioSubject,
  type StudioItemId,
  type StudioWorkspace,
  type WeaponCategory,
} from './auctionCore';
import {
  buildAllRobloxAxesPackRbxmx,
  buildAllRobloxSwordsPackRbxmx,
  buildMysteryAxeToolRbxmx,
  buildMysterySwordToolRbxmx,
  buildRobloxAuctionFountainRbxmx,
  buildRobloxAxeToolRbxmx,
  buildRobloxItemToolRbxmx,
  buildRobloxR15CharacterRbxmx,
  buildRobloxWeaponToolRbxmx,
  triggerTextDownload,
} from './robloxExporter';
import {
  MYSTERY_AXE_SPEC,
  ROBLOX_AXE_MAP,
  ROBLOX_AXE_TIERS,
  createMysteryAxeMesh,
  createRobloxAxeLineupRig,
  createRobloxAxeMesh,
  isRobloxAxeTierId,
  type AxeShowcaseId,
} from './robloxAxes';
import {
  MYSTERY_SWORD_SPEC,
  ROBLOX_SWORD_MAP,
  ROBLOX_SWORD_TIERS,
  createMysterySwordMesh,
  createRobloxSwordMesh,
  createRobloxSwordLineupRig,
  type SwordShowcaseId,
} from './robloxSwords';
import { createRobloxTimRig, type RobloxTimRigHandle } from './robloxTimRig';
import {
  BROW_CANVAS_H,
  BROW_CANVAS_W,
  FOUNTAIN_CANVAS_H,
  FOUNTAIN_CANVAS_W,
  HELMET_CANVAS_H,
  HELMET_CANVAS_W,
  SOLO_ARMOR_CANVAS_H,
  SOLO_ARMOR_CANVAS_W,
  SOLO_COAT_FRONT_H,
  SOLO_COAT_FRONT_W,
  SOLO_COAT_SKIRT_H,
  SOLO_COAT_SKIRT_W,
  SOLO_COAT_SLEEVE_H,
  SOLO_COAT_SLEEVE_W,
  SOLO_HAIR_CANVAS_H,
  SOLO_HAIR_CANVAS_W,
  createAnimatedEyebrowPresetFrames,
  createAnimatedHelmetPresetFrames,
  createAnimatedSoloArmorPresetFrames,
  createAnimatedSoloHairPresetFrames,
  createFountainCrestPresetGrid,
  createHolySwordPresetGrid,
  createSoftContactShadowTexture,
  createSoloCoatSurfaceGrid,
  createStudioFloorTexture,
  paintEyebrowGridToCanvas,
  paintHelmetGridToCanvas,
  paintSoloArmorGridToCanvas,
  paintSoloHairGridToCanvas,
  type EyebrowPresetId,
  type FountainPresetId,
  type HelmetPresetId,
  type HolySwordPresetId,
  type SoloArmorPresetId,
  type SoloCoatSurfaceId,
  type SoloHairPresetId,
} from './timTextures';
import {
  createAuctionFountainRig,
  createAuctionItemDisplayMesh,
  createPlazaWorldRig,
} from './worldAssets';
import {
  ANIMATION_LIST,
  BACKGEAR_LIST,
  CAMERA_LIST,
  CAMERA_PRESETS,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_EXPLODED_AMOUNT,
  DEFAULT_SPRING_TUNING,
  EXPRESSION_LIST,
  HEADGEAR_LIST,
  HELD_ITEM_LIST,
  INSPECTABLE_PARTS,
  KNIGHT_STAGE_PALETTE,
  SOLO_STAGE_PALETTE,
  TIM_THEMES,
  type BackGearType,
  type CameraPresetId,
  type HeadgearType,
  type HeldItemType,
  type InspectablePartId,
  type OutfitMode,
  type SpringTuning,
  type StudioSnapshot,
  type TimAnimation,
  type TimCustomization,
  type TimExpression,
  type TimThemeId,
} from './timTypes';

declare global {
  interface Window {
    __TIM_MCP__?: StudioMcpEngine;
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBackdropGradientTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.58, horizonHex);
    grad.addColorStop(1.0, '#070a10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function isObjectHierarchyVisible(obj: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (!curr.visible) return false;
    curr = curr.parent;
  }
  return true;
}

function init(): () => void {
  const canvas = document.getElementById('scene-canvas') as HTMLCanvasElement | null;
  const fallback = document.getElementById('webgl-fallback') as HTMLElement | null;
  const hud = document.getElementById('hud') as HTMLElement | null;
  const hudToggle = document.getElementById('hud-toggle') as HTMLButtonElement | null;
  const hudReopen = document.getElementById('hud-reopen') as HTMLButtonElement | null;
  const hudCurrentAnim = document.getElementById('hud-current-anim') as HTMLElement | null;
  const hudCurrentOutfit = document.getElementById('hud-current-outfit') as HTMLElement | null;
  const outfitNote = document.getElementById('outfit-note') as HTMLElement | null;
  const headgearHint = document.getElementById('headgear-hint') as HTMLElement | null;

  // Tabs
  const tabStudio = document.getElementById('tab-studio') as HTMLButtonElement | null;
  const tabPaint = document.getElementById('tab-paint') as HTMLButtonElement | null;
  const tabMcp = document.getElementById('tab-mcp') as HTMLButtonElement | null;
  const panelStudio = document.getElementById('panel-studio') as HTMLElement | null;
  const panelPaint = document.getElementById('panel-paint') as HTMLElement | null;
  const panelMcp = document.getElementById('panel-mcp') as HTMLElement | null;

  // Workspace & Subject controls
  const titleMarkHeading = document.getElementById('title-mark-heading');
  const titleMarkSub = document.getElementById('title-mark-sub');
  const wsCharacterBtn = document.getElementById('ws-character') as HTMLButtonElement | null;
  const wsWorldBtn = document.getElementById('ws-world') as HTMLButtonElement | null;
  const worldHud = document.getElementById('world-hud') as HTMLElement | null;
  const subjectNote = document.getElementById('subject-note');
  const subjectSwordsBtn = document.getElementById('subject-swords') as HTMLButtonElement | null;
  const subjectCharacterBtn = document.getElementById('subject-character') as HTMLButtonElement | null;
  const subjectFountainBtn = document.getElementById('subject-fountain') as HTMLButtonElement | null;
  const swordStudioSection = document.getElementById('sword-studio-section') as HTMLElement | null;
  const weaponStudioHeadingEl = document.getElementById('sec-roblox-swords');
  const weaponCatSwordsBtn = document.getElementById('weapon-cat-swords') as HTMLButtonElement | null;
  const weaponCatAxesBtn = document.getElementById('weapon-cat-axes') as HTMLButtonElement | null;
  const swordTierGrid = document.getElementById('sword-tier-grid') as HTMLElement | null;
  const swordViewAllBtn = document.getElementById('sword-view-all') as HTMLButtonElement | null;
  const swordActiveNameEl = document.getElementById('sword-active-name');
  const swordActiveRarityEl = document.getElementById('sword-active-rarity');
  const swordActiveDescEl = document.getElementById('sword-active-desc');
  const swordStatDmgEl = document.getElementById('sword-stat-dmg');
  const swordStatCdEl = document.getElementById('sword-stat-cd');
  const swordStatPriceEl = document.getElementById('sword-stat-price');
  const swordFocusBtn = document.getElementById('sword-focus-btn') as HTMLButtonElement | null;
  const swordEquipTimBtn = document.getElementById('sword-equip-tim-btn') as HTMLButtonElement | null;
  const swordExportRbxmxBtn = document.getElementById('sword-export-rbxmx-btn') as HTMLButtonElement | null;
  const swordExportGlbBtn = document.getElementById('sword-export-glb-btn') as HTMLButtonElement | null;
  const swordExportPackBtn = document.getElementById('sword-export-pack-btn') as HTMLButtonElement | null;
  const swordAuctionBtn = document.getElementById('sword-auction-btn') as HTMLButtonElement | null;
  const rigRobloxBtn = document.getElementById('rig-roblox') as HTMLButtonElement | null;
  const rigMinecraftBtn = document.getElementById('rig-minecraft') as HTMLButtonElement | null;
  const exportTimRbxmxBtn = document.getElementById('export-tim-rbxmx') as HTMLButtonElement | null;
  const exportFountainRbxmxBtn = document.getElementById('export-fountain-rbxmx') as HTMLButtonElement | null;
  const exportSwordRbxmxBtn = document.getElementById('export-sword-rbxmx') as HTMLButtonElement | null;

  // World Studio Plaza Auction elements
  const worldRoundBadge = document.getElementById('world-round-badge');
  const worldPhaseLabel = document.getElementById('world-phase-label');
  const worldGoldValue = document.getElementById('world-gold-value');
  const worldTimerText = document.getElementById('world-timer-text');
  const worldTimerBar = document.getElementById('world-timer-bar') as HTMLElement | null;
  const worldItemName = document.getElementById('world-item-name');
  const worldItemRarity = document.getElementById('world-item-rarity');
  const worldItemDesc = document.getElementById('world-item-desc');
  const worldCurrentBid = document.getElementById('world-current-bid');
  const worldBidLeader = document.getElementById('world-bid-leader');
  const worldSellEst = document.getElementById('world-sell-est');
  const worldBidInput = document.getElementById('world-bid-input') as HTMLInputElement | null;
  const worldBidBtn = document.getElementById('world-bid-btn') as HTMLButtonElement | null;
  const worldBidError = document.getElementById('world-bid-error');
  const worldRevealBanner = document.getElementById('world-reveal-banner');
  const worldPauseBtn = document.getElementById('world-pause-btn') as HTMLButtonElement | null;
  const worldRevealBtn = document.getElementById('world-reveal-btn') as HTMLButtonElement | null;
  const worldNextBtn = document.getElementById('world-next-btn') as HTMLButtonElement | null;
  const worldSpawnSelect = document.getElementById('world-spawn-select') as HTMLSelectElement | null;
  const worldSpawnBtn = document.getElementById('world-spawn-btn') as HTMLButtonElement | null;
  const worldInvCount = document.getElementById('world-inv-count');
  const worldInventoryList = document.getElementById('world-inventory-list');
  const worldAuctionLog = document.getElementById('world-auction-log');
  const worldExportFountainBtn = document.getElementById('world-export-fountain') as HTMLButtonElement | null;
  const worldExportSwordBtn = document.getElementById('world-export-sword') as HTMLButtonElement | null;

  // Paint Studio elements
  const paintAssetHelmetBtn = document.getElementById('paint-asset-helmet') as HTMLButtonElement | null;
  const paintAssetSoloArmorBtn = document.getElementById('paint-asset-solo-armor') as HTMLButtonElement | null;
  const paintAssetSoloHairBtn = document.getElementById('paint-asset-solo-hair') as HTMLButtonElement | null;
  const paintAssetEyebrowsBtn = document.getElementById('paint-asset-eyebrows') as HTMLButtonElement | null;
  const paintAssetFountainBtn = document.getElementById('paint-asset-fountain') as HTMLButtonElement | null;
  const paintCoatSurfaceRow = document.getElementById('paint-coat-surface-row') as HTMLElement | null;
  const paintSurfaceDimsEl = document.getElementById('paint-surface-dims') as HTMLElement | null;
  const coatSurfBackBtn = document.getElementById('coat-surf-back') as HTMLButtonElement | null;
  const coatSurfFrontBtn = document.getElementById('coat-surf-front') as HTMLButtonElement | null;
  const coatSurfSleeveBtn = document.getElementById('coat-surf-sleeve') as HTMLButtonElement | null;
  const coatSurfSkirtBtn = document.getElementById('coat-surf-skirt') as HTMLButtonElement | null;
  const paintPreviewCaptionEl = document.getElementById('paint-preview-caption');
  const paintEditorTitleEl = document.getElementById('sec-paint-editor');
  const paintAxisLeftEl = document.getElementById('paint-axis-left');
  const paintAxisRightEl = document.getElementById('paint-axis-right');
  const paintActivePresetEl = document.getElementById('paint-active-preset');
  const paintPresetControlsEl = document.getElementById('paint-preset-controls');
  const paintAnimToggleBtn = document.getElementById('paint-anim-toggle') as HTMLButtonElement | null;
  const paintFrameStripEl = document.getElementById('paint-frame-strip') as HTMLElement | null;
  const paintBrowCanvas = document.getElementById('paint-brow-canvas') as HTMLCanvasElement | null;
  const paintFpsBlock = document.getElementById('paint-fps-block') as HTMLElement | null;
  const paintFpsSlider = document.getElementById('paint-fps-slider') as HTMLInputElement | null;
  const paintFpsValue = document.getElementById('paint-fps-value');
  const paintColorPicker = document.getElementById('paint-color-picker') as HTMLInputElement | null;
  const paintSwatchRowEl = document.getElementById('paint-swatch-row');
  const paintToolBrushBtn = document.getElementById('paint-tool-brush') as HTMLButtonElement | null;
  const paintToolEraserBtn = document.getElementById('paint-tool-eraser') as HTMLButtonElement | null;
  const paintCopyPrevBtn = document.getElementById('paint-copy-prev') as HTMLButtonElement | null;
  const paintClearFrameBtn = document.getElementById('paint-clear-frame') as HTMLButtonElement | null;
  const paintResetBtn = document.getElementById('paint-reset-btn') as HTMLButtonElement | null;

  // Inspector card
  const inspectorCard = document.getElementById('inspector-card') as HTMLElement | null;
  const inspectorTier = document.getElementById('inspector-tier') as HTMLElement | null;
  const inspectorLabel = document.getElementById('inspector-label') as HTMLElement | null;
  const inspectorDims = document.getElementById('inspector-dims') as HTMLElement | null;
  const inspectorMat = document.getElementById('inspector-mat') as HTMLElement | null;
  const inspectorNote = document.getElementById('inspector-note') as HTMLElement | null;
  const inspectorFocusBtn = document.getElementById('inspector-focus') as HTMLButtonElement | null;
  const inspectorToggleLayerBtn = document.getElementById(
    'inspector-toggle-layer',
  ) as HTMLButtonElement | null;
  const inspectorClearBtn = document.getElementById('inspector-clear') as HTMLButtonElement | null;

  // Armor / Exploded / Physics controls
  const toggleEnchantedBtn = document.getElementById('toggle-enchanted') as HTMLButtonElement | null;
  const toggleArmorBtn = document.getElementById('toggle-armor') as HTMLButtonElement | null;
  const toggleBangsBtn = document.getElementById('toggle-bangs') as HTMLButtonElement | null;
  const toggleSkinBtn = document.getElementById('toggle-skin') as HTMLButtonElement | null;
  const toggleShowcaseStandBtn = document.getElementById(
    'toggle-showcase-stand',
  ) as HTMLButtonElement | null;
  const toggleFabricBtn = document.getElementById('toggle-fabric') as HTMLButtonElement | null;
  const fabricOpacitySlider = document.getElementById(
    'fabric-opacity-slider',
  ) as HTMLInputElement | null;
  const fabricOpacityValue = document.getElementById('fabric-opacity-value') as HTMLElement | null;
  const fabricFadeSlider = document.getElementById(
    'fabric-fade-slider',
  ) as HTMLInputElement | null;
  const fabricFadeValue = document.getElementById('fabric-fade-value') as HTMLElement | null;
  const toggleBonesBtn = document.getElementById('toggle-bones') as HTMLButtonElement | null;
  const flickFabricBtn = document.getElementById('flick-fabric-btn') as HTMLButtonElement | null;
  const toggleCoatDissolveBtn = document.getElementById(
    'toggle-coat-dissolve',
  ) as HTMLButtonElement | null;
  const explodedSlider = document.getElementById('exploded-slider') as HTMLInputElement | null;
  const explodedValue = document.getElementById('exploded-value') as HTMLElement | null;
  const breezeSlider = document.getElementById('breeze-slider') as HTMLInputElement | null;
  const breezeValue = document.getElementById('breeze-value') as HTMLElement | null;
  const reactivitySlider = document.getElementById('reactivity-slider') as HTMLInputElement | null;
  const reactivityValue = document.getElementById('reactivity-value') as HTMLElement | null;

  // Playback / Accessories
  const playToggleBtn = document.getElementById('play-toggle') as HTMLButtonElement | null;
  const speedSlider = document.getElementById('speed-slider') as HTMLInputElement | null;
  const speedValue = document.getElementById('speed-value') as HTMLElement | null;
  const resetCameraBtn = document.getElementById('reset-camera-btn') as HTMLButtonElement | null;
  const resetAllBtn = document.getElementById('reset-all-btn') as HTMLButtonElement | null;
  const exportGlbBtn = document.getElementById('export-glb-btn') as HTMLButtonElement | null;
  const toggleScarfBtn = document.getElementById('toggle-scarf') as HTMLButtonElement | null;
  const toggleJacketBtn = document.getElementById('toggle-jacket') as HTMLButtonElement | null;
  const toggleTurntableBtn = document.getElementById('toggle-turntable') as HTMLButtonElement | null;

  // MCP Console elements
  const mcpPresetsEl = document.getElementById('mcp-presets');
  const mcpToolListEl = document.getElementById('mcp-tool-list');
  const mcpActiveToolEl = document.getElementById('mcp-active-tool');
  const mcpSchemaHintEl = document.getElementById('mcp-schema-hint');
  const mcpArgsInput = document.getElementById('mcp-args-input') as HTMLTextAreaElement | null;
  const mcpRunBtn = document.getElementById('mcp-run-btn') as HTMLButtonElement | null;
  const mcpClearLogBtn = document.getElementById('mcp-clear-log') as HTMLButtonElement | null;
  const mcpLogEl = document.getElementById('mcp-log');

  if (!canvas) {
    return () => {};
  }

  let renderer: THREE.WebGLRenderer;
  const isSoftwareGl = detectSoftwareWebGL();
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch {
    if (fallback) fallback.hidden = false;
    document.body.dataset.state = 'no-webgl';
    return () => {};
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Studio State — defaults to 6-Tier + Mystery Weapon Gallery Showcase
  let studioWorkspace: StudioWorkspace = 'character';
  let charSubject: CharacterStudioSubject = 'swords';
  let weaponCategory: WeaponCategory = 'swords' as WeaponCategory;
  let activeSwordTier: SwordShowcaseId = 'cosmic_harbinger';
  let activeAxeTier: AxeShowcaseId = 'cosmic_doomsday';
  let swordFocusMode = false;
  let rigMode: 'roblox' | 'minecraft' = 'roblox';
  let activeOutfit: OutfitMode = 'knight';
  let activeTheme: TimThemeId = 'classic';
  let activeAnimation: TimAnimation = 'idle';
  let activeExpression: TimExpression = 'neutral';
  let activeCamera: CameraPresetId = 'hero';
  let customization: TimCustomization = { ...DEFAULT_CUSTOMIZATION };
  let explodedAmount = DEFAULT_EXPLODED_AMOUNT;
  let springTuning: SpringTuning = { ...DEFAULT_SPRING_TUNING };
  let selectedPartId: InspectablePartId | null = null;
  let hoveredPartId: InspectablePartId | null = null;
  let activeTab: 'studio' | 'paint' | 'mcp' = 'studio';
  let activeMcpTool = 'get_rig_state';
  let isPaused = false;
  let turntable = false;
  let playbackSpeed = 1.0;
  let hudCollapsed = window.innerWidth <= 768;
  let simTime = 0;
  let disposed = false;
  let auctionState: AuctionState = createAuctionState(600);
  let lastAuctionUiRender = 0;
  let lastRenderedLogId = -1;
  let lastRenderedInvSig = '';

  const getStageColors = () => {
    if (activeOutfit === 'knight') {
      return {
        backdropTop: KNIGHT_STAGE_PALETTE.backdropTop,
        backdropHorizon: KNIGHT_STAGE_PALETTE.backdropHorizon,
        rimColor: KNIGHT_STAGE_PALETTE.rimColor,
        floorTint: KNIGHT_STAGE_PALETTE.floorTint,
        accentLight: KNIGHT_STAGE_PALETTE.accentLight,
      };
    }
    if (activeOutfit === 'solo') {
      return {
        backdropTop: SOLO_STAGE_PALETTE.backdropTop,
        backdropHorizon: SOLO_STAGE_PALETTE.backdropHorizon,
        rimColor: SOLO_STAGE_PALETTE.rimColor,
        floorTint: SOLO_STAGE_PALETTE.floorTint,
        accentLight: SOLO_STAGE_PALETTE.accentLight,
      };
    }
    const t = TIM_THEMES[activeTheme];
    return {
      backdropTop: t.backdropTop,
      backdropHorizon: t.backdropHorizon,
      rimColor: t.rimColor,
      floorTint: t.floorTint,
      accentLight: t.accentLight,
    };
  };

  // Scene & Atmosphere
  const scene = new THREE.Scene();
  const initialStage = getStageColors();
  let backdropTex = createBackdropGradientTexture(
    initialStage.backdropTop,
    initialStage.backdropHorizon,
  );
  scene.background = backdropTex;
  scene.fog = new THREE.FogExp2(initialStage.backdropHorizon, 0.068);

  // Studio IBL reflections via RoomEnvironment (calibrated so matte skin stays rich)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.56;
  pmremGenerator.dispose();

  // Camera
  const camera = new THREE.PerspectiveCamera(
    36,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    60,
  );

  // Controls
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.07;
  controls.minDistance = 1.3;
  controls.maxDistance = 20;
  controls.maxPolarAngle = Math.PI * 0.492;
  controls.minPolarAngle = 0.14;
  controls.enablePan = false;

  // Lighting rig
  const hemiLight = new THREE.HemisphereLight(0xaec8f2, 0x262129, 0.54);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe9c8, 1.85);
  keyLight.position.set(3.4, 5.2, 3.8);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 14.0;
  keyLight.shadow.camera.left = -2.8;
  keyLight.shadow.camera.right = 2.8;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -1.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x8fb0e6, 0.58);
  fillLight.position.set(-3.6, 2.4, 2.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(initialStage.rimColor, 1.25);
  rimLight.position.set(-2.4, 3.1, -3.5);
  scene.add(rimLight);

  // Studio floor & subtle architectural stage ring
  const floorTex = createStudioFloorTexture(maxAnisotropy);
  const floorGeo = new THREE.CircleGeometry(18, 64);
  const floorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialStage.floorTint).multiplyScalar(1.9),
    map: floorTex,
    roughness: 0.86,
    metalness: 0.08,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  const stageRingGeo = new THREE.RingGeometry(1.06, 1.12, 64);
  const stageRingMat = new THREE.MeshStandardMaterial({
    color: initialStage.rimColor,
    roughness: 0.45,
    metalness: 0.55,
    transparent: true,
    opacity: 0.34,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const stageRing = new THREE.Mesh(stageRingGeo, stageRingMat);
  stageRing.rotation.x = -Math.PI / 2;
  stageRing.position.y = 0.004;
  scene.add(stageRing);

  const outerRingGeo = new THREE.RingGeometry(1.62, 1.645, 64);
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0.2,
    transparent: true,
    opacity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.004;
  scene.add(outerRing);

  // Soft radial contact shadow directly beneath Tim
  const shadowTex = createSoftContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.95, 1.95);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.008;
  scene.add(contactShadow);

  // Subtle ambient studio dust motes
  const moteCount = 42;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const angle = (i / moteCount) * Math.PI * 2 + (i % 5) * 0.7;
    const radius = 1.2 + ((i * 73) % 100) / 36;
    motePositions[i * 3] = Math.cos(angle) * radius;
    motePositions[i * 3 + 1] = 0.35 + ((i * 41) % 100) / 30;
    motePositions[i * 3 + 2] = Math.sin(angle) * radius;
    moteSeeds[i] = i * 1.37;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: initialStage.accentLight,
    size: 0.032,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // Build upgraded Tim rigs (Minecraft classic + Roblox R15 default)
  const tim = createTimCharacter(activeOutfit, activeTheme, maxAnisotropy);
  tim.setCustomization(customization);
  tim.setExplodedAmount(explodedAmount);
  tim.setSpringTuning(springTuning);
  scene.add(tim.group);

  const robloxTim: RobloxTimRigHandle = createRobloxTimRig(activeOutfit, activeTheme, maxAnisotropy);
  robloxTim.setCustomization(customization);
  robloxTim.setExplodedAmount(explodedAmount);
  scene.add(robloxTim.group);

  const getActiveRigGroup = (): THREE.Group => (rigMode === 'roblox' ? robloxTim.group : tim.group);
  const getActiveHandMount = (): THREE.Group =>
    rigMode === 'roblox' ? robloxTim.getHandMount() : tim.getHandMount();
  const getActiveBackMount = (): THREE.Group =>
    rigMode === 'roblox' ? robloxTim.getBackMount() : tim.getBackMount();

  // Build Character & Item Studio rigs + World Studio Plaza
  const swordLineupRig = createRobloxSwordLineupRig(maxAnisotropy);
  swordLineupRig.group.visible = charSubject === 'swords' && weaponCategory === 'swords';
  scene.add(swordLineupRig.group);

  const axeLineupRig = createRobloxAxeLineupRig(maxAnisotropy);
  axeLineupRig.group.visible = charSubject === 'swords' && weaponCategory === 'axes';
  scene.add(axeLineupRig.group);

  const itemFountainRig = createAuctionFountainRig(maxAnisotropy, 'mystery_sword');
  itemFountainRig.group.visible = false;
  scene.add(itemFountainRig.group);

  const plazaWorld = createPlazaWorldRig(maxAnisotropy, 'mystery_sword');
  plazaWorld.group.visible = false;
  plazaWorld.setPlaceholderPlayerVisible(false);
  scene.add(plazaWorld.group);

  let timHandAuctionMesh: THREE.Group | null = null;
  let timBackAuctionMesh: THREE.Group | null = null;
  let timHandAuctionParent: THREE.Group | null = null;
  let timBackAuctionParent: THREE.Group | null = null;
  type WeaponShowcaseId = SwordShowcaseId | AxeShowcaseId;
  let previewSwordOnTimId: WeaponShowcaseId | null = null;
  let previewSwordOnTimHandle: { group: THREE.Group; update: (dt: number, elapsedTime: number) => void; dispose: () => void } | null = null;
  let previewSwordOnTimParent: THREE.Group | null = null;
  let timCelebrateTimer = 0;

  // Pre-allocated spherical camera transition helpers
  const desiredCamPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const forwardTmp = new THREE.Vector3();
  const rightTmp = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const currentOffset = new THREE.Vector3();
  const targetOffset = new THREE.Vector3();
  const currentSpherical = new THREE.Spherical();
  const targetSpherical = new THREE.Spherical();
  let isCameraTransitioning = false;

  const isDesktopLayout = (): boolean => window.innerWidth > 768;

  const computePresetGoals = (
    presetId: CameraPresetId,
    outPos: THREE.Vector3,
    outTarget: THREE.Vector3,
  ): void => {
    const preset = CAMERA_PRESETS[presetId];
    outPos.set(preset.position[0], preset.position[1], preset.position[2]);
    outTarget.set(preset.target[0], preset.target[1], preset.target[2]);

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (!isDesktopLayout()) {
      const distScale = Math.min(1.85, Math.max(1.12, 0.86 / Math.max(0.4, aspect)));
      forwardTmp.subVectors(outPos, outTarget).multiplyScalar(distScale);
      outPos.copy(outTarget).add(forwardTmp);
      if (!hudCollapsed) {
        outTarget.y -= 0.28;
        outPos.y -= 0.12;
      }
    } else if (!hudCollapsed) {
      forwardTmp.subVectors(outTarget, outPos).normalize();
      rightTmp.crossVectors(forwardTmp, worldUp).normalize();
      const shift = presetId === 'portrait' ? 0.16 : 0.36;
      outTarget.addScaledVector(rightTmp, shift);
      outPos.addScaledVector(rightTmp, shift);
    }
  };

  computePresetGoals(activeCamera, camera.position, controls.target);
  controls.update();

  const applyStagePalette = (): void => {
    const palette = getStageColors();
    const prevBg = backdropTex;
    backdropTex = createBackdropGradientTexture(palette.backdropTop, palette.backdropHorizon);
    scene.background = backdropTex;
    prevBg.dispose();

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.set(palette.backdropHorizon);
    }
    rimLight.color.setHex(palette.rimColor);
    stageRingMat.color.setHex(palette.rimColor);
    floorMat.color.setHex(palette.floorTint).multiplyScalar(1.9);
    moteMat.color.setHex(palette.accentLight);
  };

  // --- Shared Studio State Mutators (called by both HUD and MCP) ---
  const setTab = (tab: 'studio' | 'paint' | 'mcp'): void => {
    activeTab = tab;
    const isStudio = tab === 'studio';
    const isPaint = tab === 'paint';
    const isMcp = tab === 'mcp';
    tabStudio?.setAttribute('aria-selected', String(isStudio));
    tabPaint?.setAttribute('aria-selected', String(isPaint));
    tabMcp?.setAttribute('aria-selected', String(isMcp));
    if (panelStudio) panelStudio.hidden = !isStudio;
    if (panelPaint) panelPaint.hidden = !isPaint;
    if (panelMcp) panelMcp.hidden = !isMcp;
    document.body.dataset.tab = tab;
  };

  const computeWorkspaceGoal = (
    ws: StudioWorkspace,
    subj: CharacterStudioSubject,
    outPos: THREE.Vector3,
    outTarget: THREE.Vector3,
  ): void => {
    if (ws === 'world') {
      outPos.set(1.6, 5.1, 11.9);
      outTarget.set(0.4, 1.32, 0);
    } else if (subj === 'swords') {
      if (weaponCategory === 'axes') {
        if (swordFocusMode) {
          const [, ay, az] = axeLineupRig.getAxeSlotCenter(activeAxeTier);
          const totalH =
            activeAxeTier === 'mystery_axe'
              ? MYSTERY_AXE_SPEC.totalHeight
              : ROBLOX_AXE_MAP[activeAxeTier].totalHeight;
          const dist = Math.max(7.2, totalH * 2.75 + 2.0);
          const xOff = isDesktopLayout() ? dist * 0.14 : 0;
          outTarget.set(xOff, ay + 0.16, az);
          outPos.set(xOff, ay + 0.36, az + dist);
          return;
        }
        if (isDesktopLayout()) {
          outPos.set(2.3, 2.55, 16.6);
          outTarget.set(2.3, 2.08, -0.4);
        } else {
          outPos.set(0, 2.6, 22.8);
          outTarget.set(0, 1.9, -0.4);
        }
        return;
      }
      if (swordFocusMode) {
        const [sx, sy, sz] = swordLineupRig.getSwordSlotCenter(activeSwordTier);
        const bladeH =
          activeSwordTier === 'mystery_sword'
            ? MYSTERY_SWORD_SPEC.bladeHeight
            : ROBLOX_SWORD_MAP[activeSwordTier].bladeHeight;
        const dist = Math.max(4.4, bladeH * 2.48 + 1.65);
        const xOff = isDesktopLayout() ? dist * 0.16 : 0;
        outTarget.set(sx + xOff, sy + 0.16, sz);
        outPos.set(sx + xOff + dist * 0.04, sy + 0.34, sz + dist);
        return;
      }
      if (isDesktopLayout()) {
        outPos.set(2.15, 3.15, 16.0);
        outTarget.set(2.15, 1.55, 0);
      } else {
        outPos.set(0, 2.95, 19.6);
        outTarget.set(0, 1.42, 0);
      }
      return;
    } else if (subj === 'fountain') {
      outPos.set(5.4, 3.6, 6.8);
      outTarget.set(0.35, 1.65, 0);
    } else {
      computePresetGoals(activeCamera, outPos, outTarget);
      return;
    }

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (!isDesktopLayout()) {
      const distScale = Math.min(1.65, Math.max(1.08, 0.85 / Math.max(0.4, aspect)));
      forwardTmp.subVectors(outPos, outTarget).multiplyScalar(distScale);
      outPos.copy(outTarget).add(forwardTmp);
      outTarget.y -= 0.25;
    } else if (ws === 'world') {
      outTarget.x += 0.95;
      outPos.x += 0.95;
    } else {
      outTarget.x += 0.35;
      outPos.x += 0.35;
    }
  };

  const applyCameraPreset = (presetId: CameraPresetId, instant = false): void => {
    activeCamera = presetId;
    computePresetGoals(presetId, desiredCamPos, desiredTarget);
    if (instant) {
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredTarget);
      controls.update();
      isCameraTransitioning = false;
    } else {
      isCameraTransitioning = true;
    }
    syncHudActiveStates();
  };

  const syncSceneVisibility = (): void => {
    const isWorld = studioWorkspace === 'world';
    const isSwords = !isWorld && charSubject === 'swords';
    const isChar = !isWorld && charSubject === 'character';
    const isFountain = !isWorld && charSubject === 'fountain';

    swordLineupRig.group.visible = isSwords && weaponCategory === 'swords';
    axeLineupRig.group.visible = isSwords && weaponCategory === 'axes';
    robloxTim.group.visible = rigMode === 'roblox' && (isChar || isWorld);
    tim.group.visible = rigMode === 'minecraft' && (isChar || isWorld);
    contactShadow.visible = isChar;
    itemFountainRig.group.visible = isFountain;
    plazaWorld.group.visible = isWorld;

    for (const rigGroup of [robloxTim.group, tim.group]) {
      if (isWorld) {
        const [px, py, pz] = plazaWorld.getPlayerPosition();
        rigGroup.position.set(px, py, pz);
        rigGroup.rotation.set(0, Math.PI, 0);
        rigGroup.scale.setScalar(0.96);
      } else {
        rigGroup.position.set(0, 0, 0);
        rigGroup.rotation.set(0, 0, 0);
        rigGroup.scale.setScalar(1.0);
      }
    }

    const isAxesGallery = isSwords && weaponCategory === 'axes';
    floorMesh.visible = !isWorld && !isAxesGallery;
    stageRing.visible = isChar;
    outerRing.visible = isChar;
    motes.visible = !isAxesGallery;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = isAxesGallery ? 0.008 : 0.068;
    }

    if (hud) hud.hidden = isWorld;
    if (worldHud) worldHud.hidden = !isWorld;
    if (swordStudioSection) swordStudioSection.hidden = !isSwords;
    if (hudReopen) {
      hudReopen.hidden = isWorld || !hudCollapsed;
    }

    if (titleMarkHeading) {
      titleMarkHeading.textContent = isWorld
        ? 'Auction Plaza'
        : isSwords
          ? weaponCategory === 'axes'
            ? 'Roblox Axes'
            : 'Roblox Swords'
          : charSubject === 'fountain'
            ? 'Auction Fountain'
            : 'Tim';
    }
    if (titleMarkSub) {
      titleMarkSub.textContent = isWorld
        ? 'World Studio · Live Bidding'
        : isSwords
          ? 'Normal · Common · Rare · Epic · Legendary · Mythic'
          : rigMode === 'roblox'
            ? 'Roblox R15 · Character & Item Studio'
            : 'Minecraft · Character & Item Studio';
    }

    wsCharacterBtn?.setAttribute('aria-pressed', String(!isWorld));
    wsWorldBtn?.setAttribute('aria-pressed', String(isWorld));
    subjectSwordsBtn?.setAttribute('aria-pressed', String(charSubject === 'swords'));
    subjectCharacterBtn?.setAttribute('aria-pressed', String(charSubject === 'character'));
    subjectFountainBtn?.setAttribute('aria-pressed', String(charSubject === 'fountain'));
    rigRobloxBtn?.setAttribute('aria-pressed', String(rigMode === 'roblox'));
    rigMinecraftBtn?.setAttribute('aria-pressed', String(rigMode === 'minecraft'));
    if (subjectNote) {
      subjectNote.textContent =
        charSubject === 'swords'
          ? '12 Weapons + ???'
          : charSubject === 'fountain'
            ? 'Auction Fountain'
            : rigMode === 'roblox'
              ? 'Roblox R15'
              : 'Minecraft';
    }

    document.body.dataset.workspace = studioWorkspace;
    document.body.dataset.subject = charSubject;
    document.body.dataset.weaponCategory = weaponCategory;
    document.body.dataset.rig = rigMode;
  };

  const switchWorkspace = (ws: StudioWorkspace, instantCam = false): void => {
    studioWorkspace = ws;
    if (ws === 'world') {
      scene.fog = new THREE.FogExp2('#0e1522', 0.022);
      plazaWorld.fountain.setActiveItem(getFountainDisplayId());
    } else {
      const pal = getStageColors();
      scene.fog = new THREE.FogExp2(pal.backdropHorizon, 0.068);
    }
    syncSceneVisibility();
    computeWorkspaceGoal(studioWorkspace, charSubject, desiredCamPos, desiredTarget);
    if (instantCam) {
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredTarget);
      controls.update();
      isCameraTransitioning = false;
    } else {
      isCameraTransitioning = true;
    }
    if (ws === 'world') {
      renderWorldAuctionUi(true);
    }
  };

  const switchSubject = (subj: CharacterStudioSubject, instantCam = false): void => {
    charSubject = subj;
    if (studioWorkspace !== 'character') {
      studioWorkspace = 'character';
      const pal = getStageColors();
      scene.fog = new THREE.FogExp2(pal.backdropHorizon, 0.068);
    }
    syncSceneVisibility();
    computeWorkspaceGoal('character', subj, desiredCamPos, desiredTarget);
    if (instantCam) {
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredTarget);
      controls.update();
      isCameraTransitioning = false;
    } else {
      isCameraTransitioning = true;
    }
  };

  let onThemeUpdatedForPaint: (() => void) | null = null;

  const applyOutfit = (mode: OutfitMode, themeId?: TimThemeId, headgear?: HeadgearType): void => {
    activeOutfit = mode;
    if (themeId) {
      activeTheme = themeId;
      tim.setTheme(themeId);
      robloxTim.setTheme(themeId);
      onThemeUpdatedForPaint?.();
    }
    if (headgear !== undefined) {
      customization.headgear = headgear;
      tim.setCustomization({ headgear });
      robloxTim.setCustomization({ headgear });
    }
    tim.setOutfitMode(mode);
    robloxTim.setOutfitMode(mode);
    applyStagePalette();
    syncHudActiveStates();
  };

  const applyExplodedAmount = (amount: number): void => {
    explodedAmount = clamp(amount, 0, 1);
    tim.setExplodedAmount(explodedAmount);
    robloxTim.setExplodedAmount(explodedAmount);
    syncHudActiveStates();
  };

  const applyPhysics = (tuning: Partial<SpringTuning>): void => {
    if (tuning.breeze !== undefined) {
      springTuning.breeze = clamp(tuning.breeze, 0, 2.5);
    }
    if (tuning.reactivity !== undefined) {
      springTuning.reactivity = clamp(tuning.reactivity, 0.4, 2.0);
    }
    tim.setSpringTuning(springTuning);
    syncHudActiveStates();
  };

  const applyArmorOptions = (opts: {
    enchanted?: boolean;
    showArmor?: boolean;
    showBangs?: boolean;
    showcaseStand?: boolean;
  }): void => {
    if (opts.showArmor !== undefined) {
      customization.showArmor = opts.showArmor;
      if (opts.showArmor) {
        // Equipping armor includes enchanted glint, 2nd skin, fabric drape & bandana
        customization.enchanted = opts.enchanted ?? true;
        customization.showSkinLayer = true;
        customization.showFabric = true;
      } else {
        // Removing armor strips enchanted glint, 2nd skin, fabric drape & bandana to reveal bare body
        customization.enchanted = false;
        customization.showSkinLayer = false;
        customization.showFabric = false;
      }
    } else if (opts.enchanted !== undefined) {
      customization.enchanted = opts.enchanted;
    }
    if (opts.showBangs !== undefined) customization.showBangs = opts.showBangs;
    if (opts.showcaseStand !== undefined) customization.showcaseStand = opts.showcaseStand;
    const armorPatch = {
      enchanted: customization.enchanted,
      showArmor: customization.showArmor,
      showBangs: customization.showBangs,
      showSkinLayer: customization.showSkinLayer,
      showFabric: customization.showFabric,
      showcaseStand: customization.showcaseStand,
    };
    tim.setCustomization(armorPatch);
    robloxTim.setCustomization(armorPatch);
    syncHudActiveStates();
  };

  const applyFabricOptions = (opts: {
    visible?: boolean;
    opacity?: number;
    tipBlurFade?: number;
    coatDissolveHem?: boolean;
  }): void => {
    if (opts.visible !== undefined) customization.showFabric = opts.visible;
    if (opts.opacity !== undefined) customization.fabricOpacity = clamp(opts.opacity, 0, 1);
    if (opts.tipBlurFade !== undefined) customization.tipBlurFade = clamp(opts.tipBlurFade, 0, 1);
    if (opts.coatDissolveHem !== undefined) customization.coatDissolveHem = opts.coatDissolveHem;
    tim.setCustomization({
      showFabric: customization.showFabric,
      fabricOpacity: customization.fabricOpacity,
      tipBlurFade: customization.tipBlurFade,
      coatDissolveHem: customization.coatDissolveHem,
    });
    syncHudActiveStates();
  };

  const applyDebugBones = (visible: boolean): void => {
    customization.showBones = visible;
    tim.setCustomization({ showBones: visible });
    syncHudActiveStates();
  };

  const setLayerVisibility = (
    layer: 'armor' | 'scarf' | 'jacket' | 'bangs' | 'fabric' | 'skin',
    visible: boolean,
  ): void => {
    if (layer === 'armor') {
      customization.showArmor = visible;
      customization.enchanted = visible;
      customization.showSkinLayer = visible;
      customization.showFabric = visible;
    } else if (layer === 'scarf') customization.showScarf = visible;
    else if (layer === 'jacket') customization.showJacket = visible;
    else if (layer === 'bangs') customization.showBangs = visible;
    else if (layer === 'fabric') customization.showFabric = visible;
    else if (layer === 'skin') customization.showSkinLayer = visible;
    tim.setCustomization(customization);
    robloxTim.setCustomization(customization);
    syncHudActiveStates();
  };

  const setSelectedPart = (partId: InspectablePartId | null, focus = false): void => {
    selectedPartId = partId;
    tim.setHighlightedParts(hoveredPartId, selectedPartId);
    if (partId && focus) {
      const meta = INSPECTABLE_PARTS[partId];
      applyCameraPreset(meta.focusPreset, false);
    } else {
      syncHudActiveStates();
    }
  };

  let onResetPaintStudio: (() => void) | null = null;

  const resetStudio = (): void => {
    activeOutfit = 'knight';
    activeTheme = 'classic';
    activeAnimation = 'idle';
    activeExpression = 'neutral';
    customization = { ...DEFAULT_CUSTOMIZATION };
    explodedAmount = DEFAULT_EXPLODED_AMOUNT;
    springTuning = { ...DEFAULT_SPRING_TUNING };
    selectedPartId = null;
    hoveredPartId = null;
    isPaused = false;
    turntable = false;
    playbackSpeed = 1.0;

    tim.group.rotation.y = 0;
    tim.setTheme(activeTheme);
    tim.setOutfitMode(activeOutfit);
    tim.setCustomization(customization);
    tim.setExplodedAmount(DEFAULT_EXPLODED_AMOUNT);
    tim.setSpringTuning(springTuning);
    tim.setHighlightedParts(null, null);

    robloxTim.group.rotation.y = 0;
    robloxTim.setTheme(activeTheme);
    robloxTim.setOutfitMode(activeOutfit);
    robloxTim.setCustomization(customization);
    robloxTim.setExplodedAmount(DEFAULT_EXPLODED_AMOUNT);
    onResetPaintStudio?.();

    applyStagePalette();
    applyCameraPreset('hero', false);
  };

  const getSnapshot = (): StudioSnapshot => ({
    outfitMode: activeOutfit,
    theme: activeTheme,
    animation: activeAnimation,
    expression: activeExpression,
    camera: activeCamera,
    customization: { ...customization },
    explodedAmount: Number(explodedAmount.toFixed(2)),
    physics: {
      breeze: Number(springTuning.breeze.toFixed(2)),
      reactivity: Number(springTuning.reactivity.toFixed(2)),
    },
    selectedPart: selectedPartId,
    paused: isPaused,
    turntable,
    playbackSpeed: Number(playbackSpeed.toFixed(2)),
  });

  // Cancel scripted camera transition the instant user interacts manually
  const onControlsStart = (): void => {
    isCameraTransitioning = false;
  };
  controls.addEventListener('start', onControlsStart);

  // --- HUD Construction ---
  const makeButton = (
    label: string,
    className: string,
    onClick: () => void,
    dataAttr?: [string, string],
    title?: string,
  ): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    btn.setAttribute('aria-pressed', 'false');
    if (dataAttr) {
      btn.dataset[dataAttr[0]] = dataAttr[1];
    }
    if (title) {
      btn.title = title;
    }
    btn.addEventListener('click', onClick);
    return btn;
  };

  const outfitButtons = new Map<string, HTMLButtonElement>();
  const cameraButtons = new Map<CameraPresetId, HTMLButtonElement>();
  const animButtons = new Map<TimAnimation, HTMLButtonElement>();
  const exprButtons = new Map<TimExpression, HTMLButtonElement>();
  const headgearButtons = new Map<HeadgearType, HTMLButtonElement>();
  const backgearButtons = new Map<BackGearType, HTMLButtonElement>();
  const heldButtons = new Map<HeldItemType, HTMLButtonElement>();

  const outfitContainer = document.getElementById('outfit-controls');
  if (outfitContainer) {
    const entries: Array<{
      key: string;
      label: string;
      swatch: [string, string, string];
      onClick: () => void;
    }> = [
      {
        key: 'knight',
        label: 'Knight',
        swatch: [
          KNIGHT_STAGE_PALETTE.steelMid,
          KNIGHT_STAGE_PALETTE.goldMid,
          KNIGHT_STAGE_PALETTE.chainmailDark,
        ],
        onClick: () => applyOutfit('knight'),
      },
      {
        key: 'solo',
        label: 'Solo Leveling',
        swatch: [
          SOLO_STAGE_PALETTE.coatBase,
          SOLO_STAGE_PALETTE.runeGlow,
          SOLO_STAGE_PALETTE.frostGlow,
        ],
        onClick: () => applyOutfit('solo'),
      },
      {
        key: 'classic',
        label: TIM_THEMES.classic.label,
        swatch: TIM_THEMES.classic.swatch,
        onClick: () => applyOutfit('explorer', 'classic'),
      },
      {
        key: 'forest',
        label: TIM_THEMES.forest.label,
        swatch: TIM_THEMES.forest.swatch,
        onClick: () => applyOutfit('explorer', 'forest'),
      },
      {
        key: 'nether',
        label: TIM_THEMES.nether.label,
        swatch: TIM_THEMES.nether.swatch,
        onClick: () => applyOutfit('explorer', 'nether'),
      },
    ];

    for (const entry of entries) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'outfit-btn';
      btn.dataset.outfitOption = entry.key;
      btn.setAttribute('aria-pressed', 'false');

      const swatchRow = document.createElement('span');
      swatchRow.className = 'theme-swatch-row';
      swatchRow.setAttribute('aria-hidden', 'true');
      for (const hex of entry.swatch) {
        const sq = document.createElement('span');
        sq.className = 'theme-swatch';
        sq.style.backgroundColor = hex;
        swatchRow.appendChild(sq);
      }

      const labelSpan = document.createElement('span');
      labelSpan.textContent = entry.label;

      btn.appendChild(swatchRow);
      btn.appendChild(labelSpan);
      btn.addEventListener('click', entry.onClick);

      outfitButtons.set(entry.key, btn);
      outfitContainer.appendChild(btn);
    }
  }

  const camContainer = document.getElementById('camera-controls');
  if (camContainer) {
    for (const preset of CAMERA_LIST) {
      const btn = makeButton(
        preset.label,
        'ctrl-btn',
        () => applyCameraPreset(preset.id),
        ['camera', preset.id],
        `${preset.label} camera (${preset.key})`,
      );
      cameraButtons.set(preset.id, btn);
      camContainer.appendChild(btn);
    }
  }

  const animContainer = document.getElementById('animation-controls');
  if (animContainer) {
    for (const anim of ANIMATION_LIST) {
      const btn = makeButton(
        anim.label,
        'ctrl-btn',
        () => {
          activeAnimation = anim.id;
          if (anim.id === 'fight') {
            if (customization.heldItem === 'none') {
              customization.heldItem = 'sword';
              tim.setCustomization({ heldItem: 'sword' });
            }
            activeExpression = 'focused';
          }
          syncHudActiveStates();
        },
        ['animation', anim.id],
      );
      animButtons.set(anim.id, btn);
      animContainer.appendChild(btn);
    }
  }

  const exprContainer = document.getElementById('expression-controls');
  if (exprContainer) {
    for (const expr of EXPRESSION_LIST) {
      const btn = makeButton(
        expr.label,
        'ctrl-btn',
        () => {
          activeExpression = expr.id;
          syncHudActiveStates();
        },
        ['expression', expr.id],
      );
      exprButtons.set(expr.id, btn);
      exprContainer.appendChild(btn);
    }
  }

  const headgearContainer = document.getElementById('headgear-controls');
  if (headgearContainer) {
    for (const opt of HEADGEAR_LIST) {
      const btn = makeButton(
        opt.label,
        'ctrl-btn',
        () => {
          customization.headgear = opt.id;
          tim.setCustomization({ headgear: opt.id });
          syncHudActiveStates();
        },
        ['headgear', opt.id],
      );
      headgearButtons.set(opt.id, btn);
      headgearContainer.appendChild(btn);
    }
  }

  const backgearContainer = document.getElementById('backgear-controls');
  if (backgearContainer) {
    for (const opt of BACKGEAR_LIST) {
      const btn = makeButton(
        opt.label,
        'ctrl-btn',
        () => {
          customization.backGear = opt.id;
          tim.setCustomization({ backGear: opt.id });
          syncHudActiveStates();
        },
        ['backgear', opt.id],
      );
      backgearButtons.set(opt.id, btn);
      backgearContainer.appendChild(btn);
    }
  }

  const heldContainer = document.getElementById('held-controls');
  if (heldContainer) {
    for (const opt of HELD_ITEM_LIST) {
      const btn = makeButton(
        opt.label,
        'ctrl-btn',
        () => {
          customization.heldItem = opt.id;
          tim.setCustomization({ heldItem: opt.id });
          syncHudActiveStates();
        },
        ['held', opt.id],
      );
      heldButtons.set(opt.id, btn);
      heldContainer.appendChild(btn);
    }
  }

  const setHudCollapsed = (collapsed: boolean): void => {
    hudCollapsed = collapsed;
    hud?.classList.toggle('is-collapsed', collapsed);
    hudToggle?.setAttribute('aria-expanded', String(!collapsed));
    if (hudReopen) {
      hudReopen.hidden = !collapsed;
      hudReopen.setAttribute('aria-expanded', String(!collapsed));
    }
    document.body.dataset.hud = collapsed ? 'collapsed' : 'open';
    applyCameraPreset(activeCamera, false);
  };

  const renderInspectorCard = (): void => {
    if (!inspectorCard) return;
    if (!selectedPartId) {
      inspectorCard.hidden = true;
      return;
    }
    const meta = INSPECTABLE_PARTS[selectedPartId];
    inspectorCard.hidden = false;
    if (inspectorTier) inspectorTier.textContent = meta.layerTier;
    if (inspectorLabel) inspectorLabel.textContent = meta.label;
    if (inspectorDims) inspectorDims.textContent = meta.dimensionsPx;
    if (inspectorMat) inspectorMat.textContent = meta.material;
    if (inspectorNote) inspectorNote.textContent = meta.physicsNote;

    if (inspectorToggleLayerBtn) {
      if (meta.toggleableLayer) {
        const layer = meta.toggleableLayer;
        const isVisible =
          layer === 'armor'
            ? customization.showArmor
            : layer === 'scarf'
              ? customization.showScarf
              : layer === 'jacket'
                ? customization.showJacket
                : layer === 'fabric'
                  ? customization.showFabric
                  : layer === 'skin'
                    ? customization.showSkinLayer
                    : customization.showBangs;
        inspectorToggleLayerBtn.hidden = false;
        inspectorToggleLayerBtn.textContent = isVisible ? 'Hide Layer' : 'Show Layer';
      } else {
        inspectorToggleLayerBtn.hidden = true;
      }
    }
  };

  const syncHudActiveStates = (): void => {
    const isKnight = activeOutfit === 'knight';
    const isSolo = activeOutfit === 'solo';
    const isArmoredMode = isKnight || isSolo;

    outfitButtons.forEach((btn, key) => {
      const pressed = isKnight ? key === 'knight' : isSolo ? key === 'solo' : key === activeTheme;
      btn.setAttribute('aria-pressed', String(pressed));
    });

    if (outfitNote) {
      outfitNote.textContent = isSolo
        ? customization.showArmor
          ? 'Shadow Monarch'
          : 'Bare Base Body'
        : isKnight
          ? customization.showArmor
            ? 'Armored Knight'
            : 'Bare Base Body'
          : `${TIM_THEMES[activeTheme].label} Explorer`;
    }
    if (headgearHint) {
      headgearHint.textContent = isSolo
        ? customization.showArmor
          ? 'Solo Hair & dual daggers active'
          : 'Equip Armor to wear Monarch Coat'
        : isKnight
          ? customization.showArmor
            ? 'Knight Helmet included with Armor'
            : 'Equip Armor to wear Knight Helmet'
          : 'Helmet, beanie & gear';
    }

    if (toggleEnchantedBtn) {
      toggleEnchantedBtn.disabled = !isArmoredMode || !customization.showArmor;
      toggleEnchantedBtn.setAttribute('aria-pressed', String(isArmoredMode && customization.showArmor && customization.enchanted));
    }
    if (toggleArmorBtn) {
      toggleArmorBtn.disabled = !isArmoredMode;
      toggleArmorBtn.setAttribute('aria-pressed', String(isArmoredMode && customization.showArmor));
    }
    if (toggleBangsBtn) {
      toggleBangsBtn.setAttribute('aria-pressed', String(customization.showBangs));
    }
    if (toggleSkinBtn) {
      toggleSkinBtn.disabled = isArmoredMode && !customization.showArmor;
      toggleSkinBtn.setAttribute('aria-pressed', String(isArmoredMode ? customization.showArmor && customization.showSkinLayer : customization.showSkinLayer));
    }
    if (toggleShowcaseStandBtn) {
      toggleShowcaseStandBtn.setAttribute('aria-pressed', String(customization.showcaseStand));
      toggleShowcaseStandBtn.textContent = customization.showcaseStand
        ? 'Stand View: Mannequin (ON)'
        : 'Stand View (Mannequin)';
    }
    if (toggleFabricBtn) {
      toggleFabricBtn.textContent = customization.showFabric ? 'Visible' : 'Hidden';
      toggleFabricBtn.setAttribute('aria-pressed', String(customization.showFabric));
    }
    if (fabricOpacitySlider) {
      fabricOpacitySlider.value = customization.fabricOpacity.toFixed(2);
      fabricOpacitySlider.disabled = !customization.showFabric;
    }
    if (fabricOpacityValue) {
      fabricOpacityValue.textContent = `${Math.round(customization.fabricOpacity * 100)}%`;
    }
    if (fabricFadeSlider) {
      fabricFadeSlider.value = customization.tipBlurFade.toFixed(2);
      fabricFadeSlider.disabled = !customization.showFabric;
    }
    if (fabricFadeValue) {
      fabricFadeValue.textContent = `${Math.round(customization.tipBlurFade * 100)}%`;
    }
    if (toggleBonesBtn) {
      toggleBonesBtn.setAttribute('aria-pressed', String(customization.showBones));
      toggleBonesBtn.textContent = customization.showBones ? 'Hide Bones' : 'Show Bones';
    }
    if (toggleCoatDissolveBtn) {
      toggleCoatDissolveBtn.setAttribute('aria-pressed', String(customization.coatDissolveHem));
      toggleCoatDissolveBtn.textContent = customization.coatDissolveHem
        ? 'Effect: Pixel Dissolve Hem (ON)'
        : 'Effect: Pixel Dissolve Hem (OFF)';
    }

    if (explodedSlider) explodedSlider.value = explodedAmount.toFixed(2);
    if (explodedValue) explodedValue.textContent = `${Math.round(explodedAmount * 100)}%`;

    if (breezeSlider) breezeSlider.value = springTuning.breeze.toFixed(2);
    if (breezeValue) breezeValue.textContent = springTuning.breeze.toFixed(2);

    if (reactivitySlider) reactivitySlider.value = springTuning.reactivity.toFixed(2);
    if (reactivityValue) reactivityValue.textContent = `${springTuning.reactivity.toFixed(2)}×`;

    cameraButtons.forEach((btn, id) => btn.setAttribute('aria-pressed', String(id === activeCamera)));
    animButtons.forEach((btn, id) => btn.setAttribute('aria-pressed', String(id === activeAnimation)));
    exprButtons.forEach((btn, id) => btn.setAttribute('aria-pressed', String(id === activeExpression)));

    headgearButtons.forEach((btn, id) => {
      btn.disabled = isArmoredMode;
      btn.setAttribute('aria-pressed', String(!isArmoredMode && id === customization.headgear));
    });
    backgearButtons.forEach((btn, id) =>
      btn.setAttribute('aria-pressed', String(id === customization.backGear)),
    );
    heldButtons.forEach((btn, id) =>
      btn.setAttribute('aria-pressed', String(id === customization.heldItem)),
    );

    if (toggleScarfBtn) {
      toggleScarfBtn.disabled = isArmoredMode;
      toggleScarfBtn.setAttribute('aria-pressed', String(!isArmoredMode && customization.showScarf));
    }
    if (toggleJacketBtn) {
      toggleJacketBtn.disabled = isArmoredMode;
      toggleJacketBtn.setAttribute('aria-pressed', String(!isArmoredMode && customization.showJacket));
    }
    if (toggleTurntableBtn) {
      toggleTurntableBtn.setAttribute('aria-pressed', String(turntable));
    }

    if (playToggleBtn) {
      playToggleBtn.textContent = isPaused ? 'Play' : 'Pause';
      playToggleBtn.setAttribute('aria-pressed', String(isPaused));
    }

    if (speedSlider) speedSlider.value = playbackSpeed.toFixed(2);
    if (speedValue) speedValue.textContent = `${playbackSpeed.toFixed(2)}×`;

    const animLabel = ANIMATION_LIST.find((a) => a.id === activeAnimation)?.label ?? activeAnimation;
    const outfitLabel = isSolo ? 'Solo Leveling' : isKnight ? 'Knight' : TIM_THEMES[activeTheme].label;
    if (hudCurrentAnim) hudCurrentAnim.textContent = animLabel;
    if (hudCurrentOutfit) hudCurrentOutfit.textContent = outfitLabel;

    renderInspectorCard();

    document.body.dataset.outfit = activeOutfit;
    document.body.dataset.enchanted = String(isArmoredMode && customization.enchanted);
    document.body.dataset.skin = String(customization.showSkinLayer);
    document.body.dataset.fabric = String(customization.showFabric);
    document.body.dataset.fabricOpacity = customization.fabricOpacity.toFixed(2);
    document.body.dataset.fabricFade = customization.tipBlurFade.toFixed(2);
    document.body.dataset.bones = String(customization.showBones);
    document.body.dataset.stand = String(customization.showcaseStand);
    document.body.dataset.exploded = explodedAmount.toFixed(2);
    document.body.dataset.selectedPart = selectedPartId ?? '';
    document.body.dataset.tab = activeTab;
    document.body.dataset.animation = activeAnimation;
    document.body.dataset.expression = activeExpression;
    document.body.dataset.theme = activeTheme;
    document.body.dataset.headgear = customization.headgear;
    document.body.dataset.camera = activeCamera;
    document.body.dataset.paused = String(isPaused);
    document.body.dataset.hud = hudCollapsed ? 'collapsed' : 'open';
  };

  // --- Studio MCP Engine & Console UI ---
  const mcpController: StudioMcpController = {
    getSnapshot,
    setOutfit: applyOutfit,
    setArmorOptions: applyArmorOptions,
    setExplodedView: applyExplodedAmount,
    setPhysics: applyPhysics,
    setAnimation: (animation) => {
      activeAnimation = animation;
      if (animation === 'fight') {
        if (customization.heldItem === 'none') {
          customization.heldItem = 'sword';
          tim.setCustomization({ heldItem: 'sword' });
        }
        activeExpression = 'focused';
      }
      syncHudActiveStates();
    },
    setExpression: (expression) => {
      activeExpression = expression;
      syncHudActiveStates();
    },
    setCamera: (preset) => applyCameraPreset(preset, false),
    inspectPart: setSelectedPart,
    setLayerVisibility,
    setFabricOptions: applyFabricOptions,
    impulseFabric: (target, strength = 1.35) => {
      tim.impulseFabric(target, strength);
      return tim.getFabricHitTelemetry();
    },
    setDebugBones: applyDebugBones,
    boopFace: (target) => {
      tim.boopFace(target);
    },
    resetStudio,
  };

  const mcpEngine = createStudioMcpEngine(mcpController);
  window.__TIM_MCP__ = mcpEngine;

  const mcpToolButtons = new Map<string, HTMLButtonElement>();
  const mcpHistory: McpCallResult[] = [];

  const renderMcpLog = (): void => {
    if (!mcpLogEl) return;
    mcpLogEl.innerHTML = '';
    if (mcpHistory.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'mcp-log-empty';
      empty.textContent = 'Run any command above or call window.__TIM_MCP__.callTool(...) from DevTools.';
      mcpLogEl.appendChild(empty);
      return;
    }

    for (const entry of mcpHistory) {
      const card = document.createElement('article');
      card.className = `mcp-log-entry ${entry.ok ? 'is-ok' : 'is-err'}`;

      const meta = document.createElement('div');
      meta.className = 'mcp-log-meta';

      const status = document.createElement('span');
      status.className = 'mcp-log-status';
      status.textContent = `${entry.ok ? 'OK' : 'ERR'} · ${entry.tool}`;

      const time = document.createElement('span');
      time.className = 'mcp-log-time';
      time.textContent = entry.timestamp;

      meta.appendChild(status);
      meta.appendChild(time);

      const body = document.createElement('pre');
      body.className = 'mcp-log-body';
      body.textContent = entry.ok
        ? JSON.stringify(entry.result, null, 2)
        : (entry.error ?? 'Unknown error');

      card.appendChild(meta);
      card.appendChild(body);
      mcpLogEl.appendChild(card);
    }
  };

  const pushMcpResult = (res: McpCallResult): void => {
    mcpHistory.unshift(res);
    if (mcpHistory.length > 18) mcpHistory.length = 18;
    renderMcpLog();
  };

  const selectMcpTool = (toolName: string, overrideArgs?: Record<string, unknown>): void => {
    const spec = MCP_TOOLS.find((t) => t.name === toolName) ?? MCP_TOOLS[0];
    activeMcpTool = spec.name;
    mcpToolButtons.forEach((btn, name) =>
      btn.setAttribute('aria-selected', String(name === spec.name)),
    );
    if (mcpActiveToolEl) mcpActiveToolEl.textContent = spec.name;
    if (mcpSchemaHintEl) mcpSchemaHintEl.textContent = spec.schemaHint;
    if (mcpArgsInput) {
      mcpArgsInput.value = JSON.stringify(overrideArgs ?? spec.defaultArgs, null, 2);
    }
  };

  if (mcpPresetsEl) {
    for (const preset of MCP_QUICK_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ctrl-btn';
      btn.textContent = preset.label;
      btn.addEventListener('click', () => {
        selectMcpTool(preset.tool, preset.args);
        const res = mcpEngine.callTool(preset.tool, preset.args);
        pushMcpResult(res);
      });
      mcpPresetsEl.appendChild(btn);
    }
  }

  if (mcpToolListEl) {
    for (const tool of MCP_TOOLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mcp-tool-item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(tool.name === activeMcpTool));

      const nameEl = document.createElement('span');
      nameEl.className = 'mcp-tool-name';
      nameEl.textContent = tool.name;

      const descEl = document.createElement('span');
      descEl.className = 'mcp-tool-desc';
      descEl.textContent = tool.description;

      btn.appendChild(nameEl);
      btn.appendChild(descEl);
      btn.addEventListener('click', () => selectMcpTool(tool.name));

      mcpToolButtons.set(tool.name, btn);
      mcpToolListEl.appendChild(btn);
    }
  }

  selectMcpTool(activeMcpTool);
  renderMcpLog();

  mcpRunBtn?.addEventListener('click', () => {
    let parsed: Record<string, unknown> = {};
    const rawText = (mcpArgsInput?.value ?? '').trim();
    if (rawText.length > 0) {
      try {
        const value = JSON.parse(rawText) as unknown;
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          throw new Error('Arguments must be a JSON object.');
        }
        parsed = value as Record<string, unknown>;
      } catch (err) {
        pushMcpResult({
          ok: false,
          tool: activeMcpTool,
          timestamp: new Date().toLocaleTimeString([], { hour12: false }),
          error: `JSON parse error: ${err instanceof Error ? err.message : String(err)}`,
        });
        return;
      }
    }
    const res = mcpEngine.callTool(activeMcpTool, parsed);
    pushMcpResult(res);
  });

  mcpClearLogBtn?.addEventListener('click', () => {
    mcpHistory.length = 0;
    renderMcpLog();
  });

  // --- Multi-Object Paint Studio (Paint-First Universal Hub: Helmet + Solo Armor + Solo Hair + Eyebrows + Holy Sword + Fountain) ---
  type PaintAssetId = 'helmet' | 'solo_armor' | 'solo_hair' | 'eyebrows' | 'fountain';

  const HELMET_PRESETS: Array<{ id: HelmetPresetId; label: string }> = [
    { id: 'knight', label: 'Knight' },
    { id: 'gilded', label: 'Gilded' },
    { id: 'paladin', label: 'Paladin' },
    { id: 'steampunk', label: 'Steampunk' },
  ];
  const HELMET_SWATCHES = [
    '#1E2730',
    '#354B6B',
    '#556068',
    '#99AAB5',
    '#E0F8FF',
    '#C9543D',
    '#D4AF37',
    '#46E0F5',
  ];

  const SOLO_ARMOR_PRESETS: Array<{ id: SoloArmorPresetId; label: string }> = [
    { id: 'monarch', label: 'Monarch' },
    { id: 'shadow', label: 'Shadow' },
    { id: 'ice', label: 'Ice' },
    { id: 'blood', label: 'Blood' },
  ];
  const SOLO_ARMOR_SWATCHES = [
    '#0B0B11',
    '#191924',
    '#353647',
    '#6D28D9',
    '#9D4EDD',
    '#C77DFF',
    '#F3E8FF',
    '#38BDF8',
  ];

  const SOLO_HAIR_PRESETS: Array<{ id: SoloHairPresetId; label: string }> = [
    { id: 'jinwoo', label: 'Jinwoo' },
    { id: 'shadow', label: 'Shadow' },
    { id: 'frost', label: 'Frost' },
    { id: 'crimson', label: 'Crimson' },
  ];
  const SOLO_HAIR_SWATCHES = [
    '#0B0B11',
    '#161622',
    '#27293D',
    '#414461',
    '#9D4EDD',
    '#C77DFF',
    '#38BDF8',
    '#E11D48',
  ];

  const BROW_PRESETS: Array<{ id: EyebrowPresetId; label: string }> = [
    { id: 'steampunk', label: 'Steampunk' },
    { id: 'smoke', label: 'Smoke' },
    { id: 'classic', label: 'Classic' },
    { id: 'bold', label: 'Bold' },
    { id: 'notched', label: 'Notched' },
  ];
  const BROW_SWATCHES = [
    '#24120B',
    '#3E2114',
    '#5A2D18',
    '#7C3E1F',
    '#B6461D',
    '#F7A438',
    '#B9C4D0',
    '#E5EDF5',
  ];

  const FOUNTAIN_PRESETS: Array<{ id: FountainPresetId; label: string }> = [
    { id: 'azure', label: 'Azure' },
    { id: 'monarch', label: 'Monarch' },
    { id: 'solar', label: 'Solar' },
    { id: 'emerald', label: 'Emerald' },
  ];
  const FOUNTAIN_SWATCHES = [
    '#1E293B',
    '#CBD5E1',
    '#EAB308',
    '#38BDF8',
    '#0284C7',
    '#A855F7',
    '#F59E0B',
    '#10B981',
  ];

  interface AssetPaintState<P extends string> {
    preset: P;
    dirty: boolean;
    activeFrame: number;
    animPlaying: boolean;
    animFps: number;
    brushColor: string;
    frames: Array<Array<Array<string | null>>>;
  }

  let activePaintAsset: PaintAssetId = 'helmet';
  let activeSoloCoatSurface: SoloCoatSurfaceId = 'back_emblem';
  let paintTool: 'brush' | 'eraser' = 'brush';

  const helmetPaint: AssetPaintState<HelmetPresetId> = {
    preset: 'knight',
    dirty: false,
    activeFrame: 0,
    animPlaying: true,
    animFps: 5,
    brushColor: '#D4AF37',
    frames: createAnimatedHelmetPresetFrames('knight'),
  };

  const soloArmorPaint: AssetPaintState<SoloArmorPresetId> = {
    preset: 'monarch',
    dirty: false,
    activeFrame: 0,
    animPlaying: true,
    animFps: 6,
    brushColor: '#9D4EDD',
    frames: createAnimatedSoloArmorPresetFrames('monarch'),
  };

  type StaticCoatSurfaceKey = Exclude<SoloCoatSurfaceId, 'back_emblem'>;
  const soloCoatSurfacePaints: Record<StaticCoatSurfaceKey, AssetPaintState<SoloArmorPresetId>> = {
    front_coat: {
      preset: 'monarch',
      dirty: false,
      activeFrame: 0,
      animPlaying: false,
      animFps: 6,
      brushColor: '#9D4EDD',
      frames: [createSoloCoatSurfaceGrid('front_coat', 'monarch')],
    },
    sleeve_cuff: {
      preset: 'monarch',
      dirty: false,
      activeFrame: 0,
      animPlaying: false,
      animFps: 6,
      brushColor: '#9D4EDD',
      frames: [createSoloCoatSurfaceGrid('sleeve_cuff', 'monarch')],
    },
    coat_skirt: {
      preset: 'monarch',
      dirty: false,
      activeFrame: 0,
      animPlaying: false,
      animFps: 6,
      brushColor: '#9D4EDD',
      frames: [createSoloCoatSurfaceGrid('coat_skirt', 'monarch')],
    },
  };

  const soloHairPaint: AssetPaintState<SoloHairPresetId> = {
    preset: 'jinwoo',
    dirty: false,
    activeFrame: 0,
    animPlaying: true,
    animFps: 6,
    brushColor: '#C77DFF',
    frames: createAnimatedSoloHairPresetFrames('jinwoo'),
  };

  const browPaint: AssetPaintState<EyebrowPresetId> = {
    preset: 'steampunk',
    dirty: false,
    activeFrame: 0,
    animPlaying: true,
    animFps: 6,
    brushColor: '#B6461D',
    frames: createAnimatedEyebrowPresetFrames(
      'steampunk',
      TIM_THEMES[activeTheme].hairBase,
      TIM_THEMES[activeTheme].hairHighlight,
      TIM_THEMES[activeTheme].hairShadow,
    ),
  };

  const holySwordPaint: AssetPaintState<HolySwordPresetId> = {
    preset: 'solar',
    dirty: false,
    activeFrame: 0,
    animPlaying: false,
    animFps: 6,
    brushColor: '#FDE047',
    frames: [createHolySwordPresetGrid('solar')],
  };

  const fountainPaint: AssetPaintState<FountainPresetId> = {
    preset: 'azure',
    dirty: false,
    activeFrame: 0,
    animPlaying: false,
    animFps: 6,
    brushColor: '#38BDF8',
    frames: [createFountainCrestPresetGrid('azure')],
  };

  const isStaticCoatSurfaceActive = (): boolean =>
    (activePaintAsset === 'solo_armor' && activeSoloCoatSurface !== 'back_emblem') ||
    activePaintAsset === 'fountain';

  const getActiveGridDims = (): { w: number; h: number } => {
    if (activePaintAsset === 'helmet') return { w: HELMET_CANVAS_W, h: HELMET_CANVAS_H };
    if (activePaintAsset === 'solo_armor') {
      if (activeSoloCoatSurface === 'front_coat') return { w: SOLO_COAT_FRONT_W, h: SOLO_COAT_FRONT_H };
      if (activeSoloCoatSurface === 'sleeve_cuff') return { w: SOLO_COAT_SLEEVE_W, h: SOLO_COAT_SLEEVE_H };
      if (activeSoloCoatSurface === 'coat_skirt') return { w: SOLO_COAT_SKIRT_W, h: SOLO_COAT_SKIRT_H };
      return { w: SOLO_ARMOR_CANVAS_W, h: SOLO_ARMOR_CANVAS_H };
    }
    if (activePaintAsset === 'solo_hair') return { w: SOLO_HAIR_CANVAS_W, h: SOLO_HAIR_CANVAS_H };
    if (activePaintAsset === 'fountain') return { w: FOUNTAIN_CANVAS_W, h: FOUNTAIN_CANVAS_H };
    return { w: BROW_CANVAS_W, h: BROW_CANVAS_H };
  };

  const getActiveState = (): AssetPaintState<string> => {
    if (activePaintAsset === 'helmet') return helmetPaint as unknown as AssetPaintState<string>;
    if (activePaintAsset === 'solo_armor') {
      if (activeSoloCoatSurface === 'back_emblem') {
        return soloArmorPaint as unknown as AssetPaintState<string>;
      }
      return soloCoatSurfacePaints[activeSoloCoatSurface] as unknown as AssetPaintState<string>;
    }
    if (activePaintAsset === 'solo_hair') return soloHairPaint as unknown as AssetPaintState<string>;
    if (activePaintAsset === 'fountain') return fountainPaint as unknown as AssetPaintState<string>;
    return browPaint as unknown as AssetPaintState<string>;
  };

  const paintFrameButtons: HTMLButtonElement[] = [];
  const paintFrameThumbs: HTMLCanvasElement[] = [];
  let paintPresetButtons = new Map<string, HTMLButtonElement>();
  let paintSwatchButtons = new Map<string, HTMLButtonElement>();

  const renderPaintCanvas = (): void => {
    const isTall = activePaintAsset === 'helmet' || activePaintAsset === 'solo_hair';
    const isPortrait =
      activePaintAsset === 'solo_armor' &&
      (activeSoloCoatSurface === 'front_coat' || activeSoloCoatSurface === 'coat_skirt');
    const isSquare = activePaintAsset === 'fountain' || (activePaintAsset === 'solo_armor' && !isPortrait);
    const { w: gridW, h: gridH } = getActiveGridDims();
    const state = getActiveState();

    if (paintBrowCanvas) {
      const targetW = isPortrait ? 192 : 256;
      const targetH = isPortrait ? 288 : isSquare ? 256 : isTall ? 160 : 112;
      if (paintBrowCanvas.width !== targetW || paintBrowCanvas.height !== targetH) {
        paintBrowCanvas.width = targetW;
        paintBrowCanvas.height = targetH;
      }
      paintBrowCanvas.classList.toggle('is-helmet', isTall);
      paintBrowCanvas.classList.toggle('is-square', isSquare);
      paintBrowCanvas.classList.toggle('is-portrait', isPortrait);

      const ctx = paintBrowCanvas.getContext('2d');
      if (ctx) {
        const w = paintBrowCanvas.width;
        const h = paintBrowCanvas.height;
        const cellW = w / gridW;
        const cellH = h / gridH;

        ctx.clearRect(0, 0, w, h);

        for (let y = 0; y < gridH; y++) {
          for (let x = 0; x < gridW; x++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? '#141c28' : '#1b2535';
            ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
          }
        }

        const prevIdx = (state.activeFrame + state.frames.length - 1) % state.frames.length;
        const prevGrid = state.frames[prevIdx];
        if (prevGrid && prevIdx !== state.activeFrame) {
          ctx.save();
          ctx.globalAlpha = 0.18;
          for (let y = 0; y < gridH; y++) {
            const row = prevGrid[y];
            if (!row) continue;
            for (let x = 0; x < gridW; x++) {
              const col = row[x];
              if (!col) continue;
              ctx.fillStyle = col;
              ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
            }
          }
          ctx.restore();
        }

        const grid = state.frames[state.activeFrame];
        if (grid) {
          for (let y = 0; y < gridH; y++) {
            const row = grid[y];
            if (!row) continue;
            for (let x = 0; x < gridW; x++) {
              const col = row[x];
              if (!col) continue;
              ctx.fillStyle = col;
              ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
            }
          }
        }

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.085)';
        ctx.lineWidth = 1;
        for (let x = 1; x < gridW; x++) {
          const px = Math.round(x * cellW) + 0.5;
          ctx.beginPath();
          ctx.moveTo(px, 0);
          ctx.lineTo(px, h);
          ctx.stroke();
        }
        for (let y = 1; y < gridH; y++) {
          const py = Math.round(y * cellH) + 0.5;
          ctx.beginPath();
          ctx.moveTo(0, py);
          ctx.lineTo(w, py);
          ctx.stroke();
        }
      }
    }

    if (!isStaticCoatSurfaceActive()) {
      for (let i = 0; i < paintFrameThumbs.length; i++) {
        const thumb = paintFrameThumbs[i];
        thumb.classList.toggle('is-helmet', isTall);
        thumb.classList.toggle('is-square', isSquare);
        const grid = state.frames[i];
        if (grid) {
          if (activePaintAsset === 'helmet') {
            paintHelmetGridToCanvas(grid, thumb);
          } else if (activePaintAsset === 'solo_armor') {
            paintSoloArmorGridToCanvas(grid, thumb);
          } else if (activePaintAsset === 'solo_hair') {
            paintSoloHairGridToCanvas(grid, thumb);
          } else {
            paintEyebrowGridToCanvas(grid, thumb);
          }
        }
      }
    }
  };

  const pushHelmetToCharacter = (): void => {
    const frames = !helmetPaint.dirty && helmetPaint.preset === 'knight' ? null : helmetPaint.frames;
    tim.setCustomHelmetFrames(frames, {
      playing: helmetPaint.animPlaying,
      fps: helmetPaint.animFps,
      lockedFrame: helmetPaint.animPlaying ? null : helmetPaint.activeFrame,
    });
  };

  const pushSoloCoatSurfaceToCharacter = (surf: StaticCoatSurfaceKey): void => {
    const st = soloCoatSurfacePaints[surf];
    const grid = !st.dirty && st.preset === 'monarch' ? null : st.frames[0];
    tim.setCustomSoloCoatSurface(surf, grid);
  };

  const pushSoloArmorToCharacter = (): void => {
    const frames = !soloArmorPaint.dirty && soloArmorPaint.preset === 'monarch' ? null : soloArmorPaint.frames;
    tim.setCustomSoloArmorFrames(frames, {
      playing: soloArmorPaint.animPlaying,
      fps: soloArmorPaint.animFps,
      lockedFrame: soloArmorPaint.animPlaying ? null : soloArmorPaint.activeFrame,
    });
    robloxTim.setCustomSoloBackEmblem(
      frames ? frames[soloArmorPaint.activeFrame] ?? frames[0] ?? null : null,
    );
    pushSoloCoatSurfaceToCharacter('front_coat');
    pushSoloCoatSurfaceToCharacter('sleeve_cuff');
    pushSoloCoatSurfaceToCharacter('coat_skirt');
  };

  const pushSoloHairToCharacter = (): void => {
    const frames = !soloHairPaint.dirty && soloHairPaint.preset === 'jinwoo' ? null : soloHairPaint.frames;
    tim.setCustomSoloHairFrames(frames, {
      playing: soloHairPaint.animPlaying,
      fps: soloHairPaint.animFps,
      lockedFrame: soloHairPaint.animPlaying ? null : soloHairPaint.activeFrame,
    });
  };

  const pushBrowsToCharacter = (): void => {
    const frames = !browPaint.dirty && browPaint.preset === 'steampunk' ? null : browPaint.frames;
    tim.setCustomBrowFrames(frames, {
      playing: browPaint.animPlaying,
      fps: browPaint.animFps,
      lockedFrame: browPaint.animPlaying ? null : browPaint.activeFrame,
    });
  };


  const pushFountainToStudio = (): void => {
    const grid = fountainPaint.frames[0];
    itemFountainRig.setCrestPreset(fountainPaint.preset);
    itemFountainRig.setCrestGrid(grid);
    plazaWorld.fountain.setCrestPreset(fountainPaint.preset);
    plazaWorld.fountain.setCrestGrid(grid);
  };

  const getActivePresetsAndSwatches = (): {
    presets: Array<{ id: string; label: string }>;
    swatches: string[];
  } => {
    if (activePaintAsset === 'helmet') return { presets: HELMET_PRESETS, swatches: HELMET_SWATCHES };
    if (activePaintAsset === 'solo_armor') return { presets: SOLO_ARMOR_PRESETS, swatches: SOLO_ARMOR_SWATCHES };
    if (activePaintAsset === 'solo_hair') return { presets: SOLO_HAIR_PRESETS, swatches: SOLO_HAIR_SWATCHES };
    if (activePaintAsset === 'fountain') return { presets: FOUNTAIN_PRESETS, swatches: FOUNTAIN_SWATCHES };
    return { presets: BROW_PRESETS, swatches: BROW_SWATCHES };
  };

  const rebuildPresetAndSwatchControls = (): void => {
    const { presets, swatches } = getActivePresetsAndSwatches();
    const state = getActiveState();

    if (paintPresetControlsEl) {
      paintPresetControlsEl.classList.toggle('is-helmet', activePaintAsset !== 'eyebrows');
      paintPresetControlsEl.innerHTML = '';
      paintPresetButtons = new Map<string, HTMLButtonElement>();
      for (const preset of presets) {
        const btn = makeButton(
          preset.label,
          'ctrl-btn',
          () => loadActivePreset(preset.id),
          ['paintPreset', preset.id],
        );
        paintPresetButtons.set(preset.id, btn);
        paintPresetControlsEl.appendChild(btn);
      }
    }

    if (paintSwatchRowEl) {
      paintSwatchRowEl.innerHTML = '';
      paintSwatchButtons = new Map<string, HTMLButtonElement>();
      for (const hex of swatches) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'paint-swatch-btn';
        btn.style.backgroundColor = hex;
        btn.setAttribute('aria-label', `Brush color ${hex}`);
        btn.setAttribute('aria-pressed', String(hex.toUpperCase() === state.brushColor.toUpperCase()));
        btn.addEventListener('click', () => {
          paintTool = 'brush';
          getActiveState().brushColor = hex;
          syncPaintStudio(false);
        });
        paintSwatchButtons.set(hex, btn);
        paintSwatchRowEl.appendChild(btn);
      }
    }
  };

  const syncPaintStudio = (pushToCharacter = true): void => {
    const state = getActiveState();
    const isStaticCoat = isStaticCoatSurfaceActive();
    const { presets } = getActivePresetsAndSwatches();
    const presetMeta = presets.find((p) => p.id === state.preset);
    const { w: gridW, h: gridH } = getActiveGridDims();

    paintAssetHelmetBtn?.setAttribute('aria-selected', String(activePaintAsset === 'helmet'));
    paintAssetSoloArmorBtn?.setAttribute('aria-selected', String(activePaintAsset === 'solo_armor'));
    paintAssetSoloHairBtn?.setAttribute('aria-selected', String(activePaintAsset === 'solo_hair'));
    paintAssetEyebrowsBtn?.setAttribute('aria-selected', String(activePaintAsset === 'eyebrows'));
    paintAssetFountainBtn?.setAttribute('aria-selected', String(activePaintAsset === 'fountain'));

    if (paintCoatSurfaceRow) {
      paintCoatSurfaceRow.hidden = activePaintAsset !== 'solo_armor';
    }
    coatSurfBackBtn?.setAttribute('aria-selected', String(activeSoloCoatSurface === 'back_emblem'));
    coatSurfFrontBtn?.setAttribute('aria-selected', String(activeSoloCoatSurface === 'front_coat'));
    coatSurfSleeveBtn?.setAttribute('aria-selected', String(activeSoloCoatSurface === 'sleeve_cuff'));
    coatSurfSkirtBtn?.setAttribute('aria-selected', String(activeSoloCoatSurface === 'coat_skirt'));
    if (paintSurfaceDimsEl) {
      paintSurfaceDimsEl.textContent = `${gridW}×${gridH}`;
    }

    if (paintFrameStripEl) paintFrameStripEl.hidden = isStaticCoat;
    if (paintAnimToggleBtn) paintAnimToggleBtn.hidden = isStaticCoat;
    if (paintFpsBlock) paintFpsBlock.hidden = isStaticCoat;
    if (paintCopyPrevBtn) paintCopyPrevBtn.disabled = isStaticCoat;

    if (paintPreviewCaptionEl) {
      if (activePaintAsset === 'helmet') {
        paintPreviewCaptionEl.textContent =
          '3D Helmet Mesh → Paint 2D Visor Cel (16×10) → Apply Effects: Pixel Dissolve Hem (Bandana Trail), Bone Physics, Hinged Visor, Exploded View & 2nd Skin.';
      } else if (activePaintAsset === 'solo_armor') {
        paintPreviewCaptionEl.textContent =
          'Phase 1: Sculpted Monarch Coat 3D Mesh → Phase 2: Paint all 4 2D surfaces (Back 24×24, Front 16×24, Sleeve 16×16, Skirt 16×24) → Phase 3: Effects (Pixel Dissolve Hem, Bone Physics, Stand View, Aura).';
      } else if (activePaintAsset === 'solo_hair') {
        paintPreviewCaptionEl.textContent =
          '3D Spiky Crown Mesh → Paint 2D Fringe Surface (16×10) → Apply Effects: Spring Sway, Aura Sparks & Violet Eyes.';
      } else if (activePaintAsset === 'fountain') {
        paintPreviewCaptionEl.textContent =
          'Phase 1: Octagonal 3-Tier Marble Fountain → Phase 2: Paint 16×16 Pedestal Crest → Phase 3: Animated Water, Ripple Ring & Pixel Aura. Syncs to World Studio!';
      } else {
        paintPreviewCaptionEl.textContent =
          '3D Head Core → Paint 2D Eyebrow Layer → Apply Effects: Socket AO, 12 fps Boil & Independent L/R Brow Springs.';
      }
    }
    if (paintEditorTitleEl) {
      if (activePaintAsset === 'solo_armor') {
        const surfTitle =
          activeSoloCoatSurface === 'front_coat'
            ? '16×24 Front & Straps Surface'
            : activeSoloCoatSurface === 'sleeve_cuff'
              ? '16×16 Sleeve & Cuff Surface'
              : activeSoloCoatSurface === 'coat_skirt'
                ? '16×24 Skirt & Hem Surface'
                : '24×24 Back Runic Emblem (4-Cel)';
        paintEditorTitleEl.textContent = surfTitle;
      } else if (activePaintAsset === 'fountain') {
        paintEditorTitleEl.textContent = '16×16 Fountain Crest Plaque';
      } else {
        paintEditorTitleEl.textContent =
          activePaintAsset === 'solo_hair'
            ? '16×10 Solo Fringe Canvas'
            : activePaintAsset === 'helmet'
              ? '16×10 Cel Paint Canvas'
              : '16×7 Cel Paint Canvas';
      }
    }
    if (paintAxisLeftEl) {
      paintAxisLeftEl.textContent =
        activePaintAsset === 'fountain'
          ? 'Left Rim'
          : activePaintAsset === 'solo_armor'
            ? activeSoloCoatSurface === 'back_emblem'
              ? 'Left Wing'
              : 'Outer Seam'
            : activePaintAsset === 'eyebrows'
              ? 'Inner Nose'
              : 'Left Cheek';
    }
    if (paintAxisRightEl) {
      paintAxisRightEl.textContent =
        activePaintAsset === 'fountain'
          ? 'Right Rim'
          : activePaintAsset === 'solo_armor'
            ? activeSoloCoatSurface === 'back_emblem'
              ? 'Right Wing'
              : 'Inner Trim'
            : activePaintAsset === 'eyebrows'
              ? 'Outer Temple'
              : 'Right Cheek';
    }

    if (paintActivePresetEl) {
      paintActivePresetEl.textContent = state.dirty
        ? `${presetMeta?.label ?? 'Custom'} (Edited)`
        : (presetMeta?.label ?? state.preset);
    }

    paintPresetButtons.forEach((btn, id) => {
      btn.setAttribute('aria-pressed', String(id === state.preset));
    });

    paintFrameButtons.forEach((btn, idx) => {
      btn.setAttribute('aria-selected', String(idx === state.activeFrame));
    });

    if (paintAnimToggleBtn) {
      paintAnimToggleBtn.textContent = state.animPlaying ? 'Playing' : 'Paused';
      paintAnimToggleBtn.setAttribute('aria-pressed', String(state.animPlaying));
    }

    if (paintFpsSlider) paintFpsSlider.value = String(state.animFps);
    if (paintFpsValue) paintFpsValue.textContent = `${state.animFps} fps`;

    paintToolBrushBtn?.setAttribute('aria-pressed', String(paintTool === 'brush'));
    paintToolEraserBtn?.setAttribute('aria-pressed', String(paintTool === 'eraser'));

    paintSwatchButtons.forEach((btn, hex) => {
      btn.setAttribute(
        'aria-pressed',
        String(paintTool === 'brush' && hex.toUpperCase() === state.brushColor.toUpperCase()),
      );
    });
    if (paintColorPicker) {
      paintColorPicker.value = state.brushColor;
    }

    renderPaintCanvas();

    if (pushToCharacter) {
      if (activePaintAsset === 'helmet') pushHelmetToCharacter();
      else if (activePaintAsset === 'solo_armor') {
        if (activeSoloCoatSurface === 'back_emblem') {
          pushSoloArmorToCharacter();
        } else {
          pushSoloCoatSurfaceToCharacter(activeSoloCoatSurface);
        }
      } else if (activePaintAsset === 'solo_hair') pushSoloHairToCharacter();
      else if (activePaintAsset === 'fountain') pushFountainToStudio();
      else pushBrowsToCharacter();
    }
  };

  const loadActivePreset = (presetId: string): void => {
    if (activePaintAsset === 'helmet') {
      const id = presetId as HelmetPresetId;
      helmetPaint.preset = id;
      helmetPaint.dirty = false;
      helmetPaint.activeFrame = 0;
      helmetPaint.animPlaying = true;
      helmetPaint.frames = createAnimatedHelmetPresetFrames(id);
    } else if (activePaintAsset === 'solo_armor') {
      const id = presetId as SoloArmorPresetId;
      soloArmorPaint.preset = id;
      soloArmorPaint.dirty = false;
      soloArmorPaint.activeFrame = 0;
      soloArmorPaint.animPlaying = true;
      soloArmorPaint.frames = createAnimatedSoloArmorPresetFrames(id);
      for (const surf of ['front_coat', 'sleeve_cuff', 'coat_skirt'] as const) {
        soloCoatSurfacePaints[surf].preset = id;
        soloCoatSurfacePaints[surf].dirty = false;
        soloCoatSurfacePaints[surf].frames = [createSoloCoatSurfaceGrid(surf, id)];
      }
      if (activeSoloCoatSurface !== 'back_emblem') {
        pushSoloArmorToCharacter();
      }
    } else if (activePaintAsset === 'solo_hair') {
      const id = presetId as SoloHairPresetId;
      soloHairPaint.preset = id;
      soloHairPaint.dirty = false;
      soloHairPaint.activeFrame = 0;
      soloHairPaint.animPlaying = true;
      soloHairPaint.frames = createAnimatedSoloHairPresetFrames(id);
    } else if (activePaintAsset === 'fountain') {
      const id = presetId as FountainPresetId;
      fountainPaint.preset = id;
      fountainPaint.dirty = false;
      fountainPaint.activeFrame = 0;
      fountainPaint.frames = [createFountainCrestPresetGrid(id)];
    } else {
      const id = presetId as EyebrowPresetId;
      const palette = TIM_THEMES[activeTheme];
      browPaint.preset = id;
      browPaint.dirty = false;
      browPaint.activeFrame = 0;
      browPaint.animPlaying = true;
      browPaint.frames = createAnimatedEyebrowPresetFrames(
        id,
        palette.hairBase,
        palette.hairHighlight,
        palette.hairShadow,
      );
    }
    syncPaintStudio(true);
  };

  const switchPaintAsset = (asset: PaintAssetId): void => {
    if (activePaintAsset === asset) return;
    activePaintAsset = asset;
    paintTool = 'brush';
    rebuildPresetAndSwatchControls();
    syncPaintStudio(false);
    if (asset === 'fountain' && charSubject !== 'fountain') {
      switchSubject('fountain', false);
    }
  };

  const switchSoloCoatSurface = (surface: SoloCoatSurfaceId): void => {
    if (activeSoloCoatSurface === surface) return;
    activeSoloCoatSurface = surface;
    paintTool = 'brush';
    syncPaintStudio(false);
  };

  paintAssetHelmetBtn?.addEventListener('click', () => switchPaintAsset('helmet'));
  paintAssetSoloArmorBtn?.addEventListener('click', () => switchPaintAsset('solo_armor'));
  paintAssetSoloHairBtn?.addEventListener('click', () => switchPaintAsset('solo_hair'));
  paintAssetEyebrowsBtn?.addEventListener('click', () => switchPaintAsset('eyebrows'));
  paintAssetFountainBtn?.addEventListener('click', () => switchPaintAsset('fountain'));
  coatSurfBackBtn?.addEventListener('click', () => switchSoloCoatSurface('back_emblem'));
  coatSurfFrontBtn?.addEventListener('click', () => switchSoloCoatSurface('front_coat'));
  coatSurfSleeveBtn?.addEventListener('click', () => switchSoloCoatSurface('sleeve_cuff'));
  coatSurfSkirtBtn?.addEventListener('click', () => switchSoloCoatSurface('coat_skirt'));

  onThemeUpdatedForPaint = () => {
    if (!browPaint.dirty && browPaint.preset === 'steampunk') {
      const palette = TIM_THEMES[activeTheme];
      browPaint.frames = createAnimatedEyebrowPresetFrames(
        'steampunk',
        palette.hairBase,
        palette.hairHighlight,
        palette.hairShadow,
      );
      if (activePaintAsset === 'eyebrows') {
        syncPaintStudio(true);
      } else {
        pushBrowsToCharacter();
      }
    }
  };

  onResetPaintStudio = () => {
    helmetPaint.preset = 'knight';
    helmetPaint.dirty = false;
    helmetPaint.activeFrame = 0;
    helmetPaint.animPlaying = true;
    helmetPaint.animFps = 5;
    helmetPaint.brushColor = '#D4AF37';
    helmetPaint.frames = createAnimatedHelmetPresetFrames('knight');

    soloArmorPaint.preset = 'monarch';
    soloArmorPaint.dirty = false;
    soloArmorPaint.activeFrame = 0;
    soloArmorPaint.animPlaying = true;
    soloArmorPaint.animFps = 6;
    soloArmorPaint.brushColor = '#9D4EDD';
    soloArmorPaint.frames = createAnimatedSoloArmorPresetFrames('monarch');
    for (const surf of ['front_coat', 'sleeve_cuff', 'coat_skirt'] as const) {
      soloCoatSurfacePaints[surf].preset = 'monarch';
      soloCoatSurfacePaints[surf].dirty = false;
      soloCoatSurfacePaints[surf].brushColor = '#9D4EDD';
      soloCoatSurfacePaints[surf].frames = [createSoloCoatSurfaceGrid(surf, 'monarch')];
    }

    soloHairPaint.preset = 'jinwoo';
    soloHairPaint.dirty = false;
    soloHairPaint.activeFrame = 0;
    soloHairPaint.animPlaying = true;
    soloHairPaint.animFps = 6;
    soloHairPaint.brushColor = '#C77DFF';
    soloHairPaint.frames = createAnimatedSoloHairPresetFrames('jinwoo');

    browPaint.preset = 'steampunk';
    browPaint.dirty = false;
    browPaint.activeFrame = 0;
    browPaint.animPlaying = true;
    browPaint.animFps = 6;
    browPaint.brushColor = '#B6461D';
    const palette = TIM_THEMES[activeTheme];
    browPaint.frames = createAnimatedEyebrowPresetFrames(
      'steampunk',
      palette.hairBase,
      palette.hairHighlight,
      palette.hairShadow,
    );

    holySwordPaint.preset = 'solar';
    holySwordPaint.dirty = false;
    holySwordPaint.activeFrame = 0;
    holySwordPaint.brushColor = '#FDE047';
    holySwordPaint.frames = [createHolySwordPresetGrid('solar')];

    fountainPaint.preset = 'azure';
    fountainPaint.dirty = false;
    fountainPaint.activeFrame = 0;
    fountainPaint.brushColor = '#38BDF8';
    fountainPaint.frames = [createFountainCrestPresetGrid('azure')];

    paintTool = 'brush';
    pushHelmetToCharacter();
    pushSoloArmorToCharacter();
    pushSoloHairToCharacter();
    pushBrowsToCharacter();
    pushFountainToStudio();
    syncPaintStudio(false);
  };

  if (paintFrameStripEl) {
    for (let i = 0; i < 4; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'paint-frame-btn';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(i === 0));
      btn.dataset.frameIndex = String(i);

      const thumb = document.createElement('canvas');
      thumb.className = 'paint-frame-thumb is-helmet';
      thumb.width = HELMET_CANVAS_W;
      thumb.height = HELMET_CANVAS_H;

      const lbl = document.createElement('span');
      lbl.textContent = `F${i + 1}`;

      btn.appendChild(thumb);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        getActiveState().activeFrame = i;
        syncPaintStudio(true);
      });

      paintFrameButtons.push(btn);
      paintFrameThumbs.push(thumb);
      paintFrameStripEl.appendChild(btn);
    }
  }

  paintColorPicker?.addEventListener('input', () => {
    paintTool = 'brush';
    getActiveState().brushColor = paintColorPicker.value.toUpperCase();
    syncPaintStudio(false);
  });

  paintAnimToggleBtn?.addEventListener('click', () => {
    const state = getActiveState();
    state.animPlaying = !state.animPlaying;
    syncPaintStudio(true);
  });

  paintFpsSlider?.addEventListener('input', () => {
    const state = getActiveState();
    state.animFps = clamp(parseInt(paintFpsSlider.value, 10) || 5, 2, 12);
    syncPaintStudio(true);
  });

  paintToolBrushBtn?.addEventListener('click', () => {
    paintTool = 'brush';
    syncPaintStudio(false);
  });

  paintToolEraserBtn?.addEventListener('click', () => {
    paintTool = 'eraser';
    syncPaintStudio(false);
  });

  paintCopyPrevBtn?.addEventListener('click', () => {
    const state = getActiveState();
    const prevIdx = (state.activeFrame + state.frames.length - 1) % state.frames.length;
    state.frames[state.activeFrame] = state.frames[prevIdx].map((row) => [...row]);
    state.dirty = true;
    syncPaintStudio(true);
  });

  paintClearFrameBtn?.addEventListener('click', () => {
    const state = getActiveState();
    const { w: gridW, h: gridH } = getActiveGridDims();
    state.frames[state.activeFrame] = Array.from({ length: gridH }, () =>
      Array.from({ length: gridW }, () => null),
    );
    state.dirty = true;
    syncPaintStudio(true);
  });

  paintResetBtn?.addEventListener('click', () => {
    const def =
      activePaintAsset === 'helmet'
        ? 'knight'
        : activePaintAsset === 'solo_armor'
          ? 'monarch'
          : activePaintAsset === 'solo_hair'
            ? 'jinwoo'
            : activePaintAsset === 'fountain'
              ? 'azure'
              : 'steampunk';
    loadActivePreset(def);
  });

  let isPaintingCanvas = false;
  let lastPaintedCell = '';

  const paintAtClientPos = (clientX: number, clientY: number): void => {
    if (!paintBrowCanvas) return;
    const rect = paintBrowCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const { w: gridW, h: gridH } = getActiveGridDims();
    const nx = clamp((clientX - rect.left) / rect.width, 0, 0.9999);
    const ny = clamp((clientY - rect.top) / rect.height, 0, 0.9999);
    const cx = Math.floor(nx * gridW);
    const cy = Math.floor(ny * gridH);
    const key = `${activePaintAsset}:${cx},${cy}`;
    if (key === lastPaintedCell) return;
    lastPaintedCell = key;

    const state = getActiveState();
    const targetGrid = state.frames[state.activeFrame];
    if (!targetGrid || !targetGrid[cy]) return;
    targetGrid[cy][cx] = paintTool === 'eraser' ? null : state.brushColor;
    state.dirty = true;
    syncPaintStudio(true);
  };

  const onPaintCanvasPointerDown = (ev: PointerEvent): void => {
    isPaintingCanvas = true;
    lastPaintedCell = '';
    paintBrowCanvas?.setPointerCapture(ev.pointerId);
    paintAtClientPos(ev.clientX, ev.clientY);
  };
  const onPaintCanvasPointerMove = (ev: PointerEvent): void => {
    if (!isPaintingCanvas) return;
    paintAtClientPos(ev.clientX, ev.clientY);
  };
  const onPaintCanvasPointerUp = (): void => {
    isPaintingCanvas = false;
    lastPaintedCell = '';
  };

  paintBrowCanvas?.addEventListener('pointerdown', onPaintCanvasPointerDown);
  paintBrowCanvas?.addEventListener('pointermove', onPaintCanvasPointerMove);
  paintBrowCanvas?.addEventListener('pointerup', onPaintCanvasPointerUp);
  paintBrowCanvas?.addEventListener('pointercancel', onPaintCanvasPointerUp);

  rebuildPresetAndSwatchControls();
  syncPaintStudio(false);

  // --- Initial HUD State & Direct Listeners ---
  if (hudCollapsed) {
    hud?.classList.add('is-collapsed');
    hudToggle?.setAttribute('aria-expanded', 'false');
    if (hudReopen) {
      hudReopen.hidden = false;
      hudReopen.setAttribute('aria-expanded', 'false');
    }
  }
  syncHudActiveStates();

  // --- World Studio Plaza Auction UI Wiring ---
  const showBidError = (msg: string | null): void => {
    if (!worldBidError) return;
    if (!msg) {
      worldBidError.hidden = true;
      worldBidError.textContent = '';
    } else {
      worldBidError.hidden = false;
      worldBidError.textContent = msg;
    }
  };

  const getFountainDisplayId = (): StudioItemId | 'mystery_sword' | 'mystery_axe' =>
    auctionState.isMystery && !auctionState.revealed
      ? getMysteryDisplayId(auctionState.activeItemId)
      : auctionState.activeItemId;

  if (worldSpawnSelect) {
    worldSpawnSelect.innerHTML = '';
    const mystSwordOpt = document.createElement('option');
    mystSwordOpt.value = 'mystery_sword';
    mystSwordOpt.textContent = '??? Mystery Sword (Hidden)';
    worldSpawnSelect.appendChild(mystSwordOpt);

    const mystAxeOpt = document.createElement('option');
    mystAxeOpt.value = 'mystery_axe';
    mystAxeOpt.textContent = '??? Mystery Axe (Hidden)';
    worldSpawnSelect.appendChild(mystAxeOpt);

    for (const item of STUDIO_ITEMS) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${item.name} (${RARITY_META[item.rarity].label})`;
      worldSpawnSelect.appendChild(opt);
    }
    worldSpawnSelect.value = auctionState.isMystery
      ? getMysteryDisplayId(auctionState.activeItemId)
      : auctionState.activeItemId;
  }

  const syncPlazaEquippedAvatar = (): void => {
    const handId = getEquippedItemId(auctionState, 'hand');
    const backId = getEquippedItemId(auctionState, 'back');
    plazaWorld.setPlayerEquipped('hand', handId);
    plazaWorld.setPlayerEquipped('back', backId);

    // Mount won auction items directly onto the active Tim rig's hand & back!
    const handMount = getActiveHandMount();
    if (timHandAuctionMesh) {
      const inner = timHandAuctionMesh.userData.innerRig as { dispose: () => void } | undefined;
      if (inner) inner.dispose();
      timHandAuctionParent?.remove(timHandAuctionMesh);
      timHandAuctionMesh = null;
      timHandAuctionParent = null;
    }
    if (handId) {
      timHandAuctionMesh = createAuctionItemDisplayMesh(
        handId,
        maxAnisotropy,
        holySwordPaint.frames[0],
        holySwordPaint.preset,
      );
      timHandAuctionMesh.scale.setScalar(0.84);
      timHandAuctionMesh.rotation.set(-0.62, 0.18, -0.14);
      timHandAuctionMesh.position.set(0.0, 0.02, 0.06);
      handMount.add(timHandAuctionMesh);
      timHandAuctionParent = handMount;
    }

    const backMount = getActiveBackMount();
    if (timBackAuctionMesh) {
      timBackAuctionParent?.remove(timBackAuctionMesh);
      timBackAuctionMesh = null;
      timBackAuctionParent = null;
    }
    if (backId) {
      timBackAuctionMesh = createAuctionItemDisplayMesh(backId, maxAnisotropy);
      timBackAuctionMesh.scale.setScalar(0.85);
      backMount.add(timBackAuctionMesh);
      timBackAuctionParent = backMount;
    }
  };

  const syncPreviewSwordOnTim = (): void => {
    if (previewSwordOnTimHandle) {
      previewSwordOnTimParent?.remove(previewSwordOnTimHandle.group);
      previewSwordOnTimHandle.dispose();
      previewSwordOnTimHandle = null;
      previewSwordOnTimParent = null;
    }
    if (!previewSwordOnTimId) return;
    // Only show preview weapon when player doesn't have an auction hand item equipped
    if (getEquippedItemId(auctionState, 'hand')) return;
    const mount = getActiveHandMount();
    let wp: { group: THREE.Group; update: (dt: number, elapsedTime: number) => void; dispose: () => void };
    if (previewSwordOnTimId === 'mystery_sword') {
      wp = createMysterySwordMesh(maxAnisotropy, true, false);
      wp.group.scale.setScalar(0.5);
    } else if (previewSwordOnTimId === 'mystery_axe') {
      wp = createMysteryAxeMesh(maxAnisotropy, true, false);
      wp.group.scale.setScalar(0.52);
    } else if (isRobloxAxeTierId(previewSwordOnTimId)) {
      wp = createRobloxAxeMesh(previewSwordOnTimId, maxAnisotropy, true);
      wp.group.scale.setScalar(0.58);
    } else {
      wp = createRobloxSwordMesh(previewSwordOnTimId, maxAnisotropy, true);
      wp.group.scale.setScalar(0.56);
    }
    wp.group.rotation.set(-0.62, 0.18, -0.14);
    wp.group.position.set(0.0, 0.02, 0.06);
    mount.add(wp.group);
    previewSwordOnTimHandle = wp;
    previewSwordOnTimParent = mount;
  };

  const switchRigMode = (nextMode: 'roblox' | 'minecraft'): void => {
    if (rigMode === nextMode) return;
    rigMode = nextMode;
    syncSceneVisibility();
    syncPlazaEquippedAvatar();
    syncPreviewSwordOnTim();
  };

  // --- 6-Tier + Mystery Roblox Weapons (Swords & Axes) UI Wiring ---
  const swordTierButtons = new Map<WeaponShowcaseId, HTMLButtonElement>();
  const syncSwordStudioUi = (): void => {
    const isAxes = weaponCategory === 'axes';
    weaponCatSwordsBtn?.setAttribute('aria-pressed', String(!isAxes));
    weaponCatAxesBtn?.setAttribute('aria-pressed', String(isAxes));
    if (weaponStudioHeadingEl) {
      weaponStudioHeadingEl.textContent = isAxes ? 'Roblox Axes (6 + ???)' : 'Roblox Swords (6 + ???)';
    }
    if (swordExportPackBtn) {
      swordExportPackBtn.textContent = isAxes
        ? 'Download 6-Axe Pack (.rbxmx)'
        : 'Download 6-Sword Pack (.rbxmx)';
    }

    if (isAxes) {
      axeLineupRig.setSelectedTier(activeAxeTier);
      axeLineupRig.setFocusMode(swordFocusMode, activeAxeTier);
      swordTierButtons.forEach((btn, id) => {
        btn.setAttribute('aria-pressed', String(id === activeAxeTier));
      });
      if (activeAxeTier === 'mystery_axe') {
        if (swordActiveNameEl) swordActiveNameEl.textContent = MYSTERY_AXE_SPEC.name;
        if (swordActiveRarityEl) {
          swordActiveRarityEl.textContent = `${MYSTERY_AXE_SPEC.badgeLabel} Unknown`;
          swordActiveRarityEl.className = 'rarity-badge rarity-mystery';
        }
        if (swordActiveDescEl) swordActiveDescEl.textContent = MYSTERY_AXE_SPEC.description;
        if (swordStatDmgEl) swordStatDmgEl.textContent = MYSTERY_AXE_SPEC.damageText;
        if (swordStatCdEl) swordStatCdEl.textContent = MYSTERY_AXE_SPEC.cooldownText;
        if (swordStatPriceEl) swordStatPriceEl.textContent = MYSTERY_AXE_SPEC.priceText;
      } else {
        const spec = ROBLOX_AXE_MAP[activeAxeTier];
        const rarity = RARITY_META[spec.rarity];
        if (swordActiveNameEl) swordActiveNameEl.textContent = spec.name;
        if (swordActiveRarityEl) {
          swordActiveRarityEl.textContent = rarity.label;
          swordActiveRarityEl.className = `rarity-badge rarity-${spec.rarity}`;
        }
        if (swordActiveDescEl) swordActiveDescEl.textContent = spec.description;
        if (swordStatDmgEl) swordStatDmgEl.textContent = `${spec.damage}`;
        if (swordStatCdEl) swordStatCdEl.textContent = `${spec.cooldownSec.toFixed(2)}s`;
        if (swordStatPriceEl) swordStatPriceEl.textContent = `${spec.basePrice}g`;
      }
      if (swordFocusBtn) swordFocusBtn.textContent = swordFocusMode ? 'Show All 7' : 'Focus Axe';
    } else {
      swordLineupRig.setSelectedTier(activeSwordTier);
      swordTierButtons.forEach((btn, id) => {
        btn.setAttribute('aria-pressed', String(id === activeSwordTier));
      });
      if (activeSwordTier === 'mystery_sword') {
        if (swordActiveNameEl) swordActiveNameEl.textContent = MYSTERY_SWORD_SPEC.name;
        if (swordActiveRarityEl) {
          swordActiveRarityEl.textContent = `${MYSTERY_SWORD_SPEC.badgeLabel} Unknown`;
          swordActiveRarityEl.className = 'rarity-badge rarity-mystery';
        }
        if (swordActiveDescEl) swordActiveDescEl.textContent = MYSTERY_SWORD_SPEC.description;
        if (swordStatDmgEl) swordStatDmgEl.textContent = MYSTERY_SWORD_SPEC.damageText;
        if (swordStatCdEl) swordStatCdEl.textContent = MYSTERY_SWORD_SPEC.cooldownText;
        if (swordStatPriceEl) swordStatPriceEl.textContent = MYSTERY_SWORD_SPEC.priceText;
      } else {
        const spec = ROBLOX_SWORD_MAP[activeSwordTier];
        const rarity = RARITY_META[spec.rarity];
        if (swordActiveNameEl) swordActiveNameEl.textContent = spec.name;
        if (swordActiveRarityEl) {
          swordActiveRarityEl.textContent = rarity.label;
          swordActiveRarityEl.className = `rarity-badge rarity-${spec.rarity}`;
        }
        if (swordActiveDescEl) swordActiveDescEl.textContent = spec.description;
        if (swordStatDmgEl) swordStatDmgEl.textContent = `${spec.damage}`;
        if (swordStatCdEl) swordStatCdEl.textContent = `${spec.cooldownSec.toFixed(2)}s`;
        if (swordStatPriceEl) swordStatPriceEl.textContent = `${spec.basePrice}g`;
      }
      if (swordFocusBtn) swordFocusBtn.textContent = swordFocusMode ? 'Show All 7' : 'Focus Sword';
    }
  };

  const rebuildWeaponTierButtons = (): void => {
    if (!swordTierGrid) return;
    swordTierGrid.innerHTML = '';
    swordTierButtons.clear();
    const isAxes = weaponCategory === 'axes';
    const tiers = isAxes ? ROBLOX_AXE_TIERS : ROBLOX_SWORD_TIERS;

    for (const spec of tiers) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sword-tier-btn';
      btn.dataset.swordTier = spec.id;
      const isSelected = isAxes ? spec.id === activeAxeTier : spec.id === activeSwordTier;
      btn.setAttribute('aria-pressed', String(isSelected));
      const kicker = document.createElement('span');
      kicker.className = 'sword-tier-kicker';
      kicker.style.color = spec.accentHex;
      kicker.textContent = `${spec.tierLabel} · ${spec.damage} DMG`;
      const nameSpan = document.createElement('span');
      nameSpan.className = 'sword-tier-name';
      nameSpan.textContent = spec.name;
      btn.append(kicker, nameSpan);
      btn.addEventListener('click', () => {
        if (weaponCategory === 'axes') {
          activeAxeTier = spec.id as AxeShowcaseId;
        } else {
          activeSwordTier = spec.id as SwordShowcaseId;
        }
        syncSwordStudioUi();
        if (swordFocusMode) {
          computeWorkspaceGoal('character', 'swords', desiredCamPos, desiredTarget);
          isCameraTransitioning = true;
        }
      });
      swordTierButtons.set(spec.id, btn);
      swordTierGrid.appendChild(btn);
    }

    // 7th showcase button: Mystery Weapon (???)
    const mysteryId: WeaponShowcaseId = isAxes ? 'mystery_axe' : 'mystery_sword';
    const mBtn = document.createElement('button');
    mBtn.type = 'button';
    mBtn.className = 'sword-tier-btn';
    mBtn.dataset.swordTier = mysteryId;
    mBtn.setAttribute('aria-pressed', String((isAxes ? activeAxeTier : activeSwordTier) === mysteryId));
    const mKicker = document.createElement('span');
    mKicker.className = 'sword-tier-kicker';
    mKicker.textContent = '??? · UNKNOWN TIER · AUCTION DROP';
    const mName = document.createElement('span');
    mName.className = 'sword-tier-name';
    mName.textContent = isAxes ? 'Mystery Axe' : 'Mystery Sword';
    mBtn.append(mKicker, mName);
    mBtn.addEventListener('click', () => {
      if (weaponCategory === 'axes') {
        activeAxeTier = 'mystery_axe';
      } else {
        activeSwordTier = 'mystery_sword';
      }
      syncSwordStudioUi();
      if (swordFocusMode) {
        computeWorkspaceGoal('character', 'swords', desiredCamPos, desiredTarget);
        isCameraTransitioning = true;
      }
    });
    swordTierButtons.set(mysteryId, mBtn);
    swordTierGrid.appendChild(mBtn);
  };

  const switchWeaponCategory = (nextCat: WeaponCategory, keepFocus = false): void => {
    if (weaponCategory === nextCat) return;
    weaponCategory = nextCat;
    if (!keepFocus) swordFocusMode = false;
    rebuildWeaponTierButtons();
    syncSwordStudioUi();
    syncSceneVisibility();
    computeWorkspaceGoal('character', 'swords', desiredCamPos, desiredTarget);
    isCameraTransitioning = true;
  };

  weaponCatSwordsBtn?.addEventListener('click', () => switchWeaponCategory('swords', false));
  weaponCatAxesBtn?.addEventListener('click', () => switchWeaponCategory('axes', false));

  rebuildWeaponTierButtons();
  syncSwordStudioUi();

  swordViewAllBtn?.addEventListener('click', () => {
    swordFocusMode = false;
    syncSwordStudioUi();
    computeWorkspaceGoal('character', 'swords', desiredCamPos, desiredTarget);
    isCameraTransitioning = true;
  });

  swordFocusBtn?.addEventListener('click', () => {
    swordFocusMode = !swordFocusMode;
    syncSwordStudioUi();
    computeWorkspaceGoal('character', 'swords', desiredCamPos, desiredTarget);
    isCameraTransitioning = true;
  });

  swordEquipTimBtn?.addEventListener('click', () => {
    previewSwordOnTimId = weaponCategory === 'axes' ? activeAxeTier : activeSwordTier;
    syncPreviewSwordOnTim();
    switchSubject('character', false);
  });

  swordExportRbxmxBtn?.addEventListener('click', () => {
    if (weaponCategory === 'axes') {
      const xml =
        activeAxeTier === 'mystery_axe'
          ? buildMysteryAxeToolRbxmx()
          : buildRobloxAxeToolRbxmx(activeAxeTier);
      triggerTextDownload(`${activeAxeTier}.rbxmx`, xml, 'application/xml');
      return;
    }
    const xml =
      activeSwordTier === 'mystery_sword'
        ? buildMysterySwordToolRbxmx()
        : buildRobloxWeaponToolRbxmx(activeSwordTier);
    triggerTextDownload(`${activeSwordTier}.rbxmx`, xml, 'application/xml');
  });

  swordExportPackBtn?.addEventListener('click', () => {
    if (weaponCategory === 'axes') {
      const xml = buildAllRobloxAxesPackRbxmx();
      triggerTextDownload('RobloxAxeTiers_Pack.rbxmx', xml, 'application/xml');
      return;
    }
    const xml = buildAllRobloxSwordsPackRbxmx();
    triggerTextDownload('RobloxSwordTiers_Pack.rbxmx', xml, 'application/xml');
  });

  swordExportGlbBtn?.addEventListener('click', () => {
    const fileKey = weaponCategory === 'axes' ? activeAxeTier : activeSwordTier;
    const target =
      weaponCategory === 'axes'
        ? axeLineupRig.getAxeHandle(activeAxeTier).group
        : swordLineupRig.getSwordHandle(activeSwordTier).group;
    const hiddenAuras: THREE.Object3D[] = [];
    target.traverse((obj) => {
      if (obj.userData?.isScreenAura && obj.visible) {
        obj.visible = false;
        hiddenAuras.push(obj);
      }
    });
    const restoreAuras = (): void => {
      for (const obj of hiddenAuras) obj.visible = true;
    };
    target.updateWorldMatrix(true, true);
    const exporter = new GLTFExporter();
    exporter.parse(
      target,
      (result) => {
        restoreAuras();
        if (!(result instanceof ArrayBuffer)) return;
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileKey}.glb`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      (err) => {
        restoreAuras();
        console.error('Weapon GLB export failed:', err);
      },
      { binary: true, onlyVisible: true },
    );
  });

  swordAuctionBtn?.addEventListener('click', () => {
    if (weaponCategory === 'axes') {
      if (activeAxeTier === 'mystery_axe') {
        startAuctionRound(auctionState, undefined, 22, Math.random, true, 'axe');
      } else {
        startAuctionRound(auctionState, activeAxeTier, 22, Math.random, false);
      }
    } else if (activeSwordTier === 'mystery_sword') {
      startAuctionRound(auctionState, undefined, 22, Math.random, true, 'sword');
    } else {
      startAuctionRound(auctionState, activeSwordTier, 22, Math.random, false);
    }
    plazaWorld.fountain.setActiveItem(getFountainDisplayId());
    switchWorkspace('world', false);
    renderWorldAuctionUi(true);
  });

  const renderWorldAuctionUi = (force = false): void => {
    const isHiddenMystery = auctionState.isMystery && !auctionState.revealed;
    const isRevealedMystery = auctionState.isMystery && auctionState.revealed;
    const item = STUDIO_ITEM_MAP[auctionState.activeItemId];
    const rarity = RARITY_META[item.rarity];
    const sellPrice = computeItemSellPrice(item.basePrice, item.rarity);
    const leaderName = auctionState.highestBidderId
      ? (PLAZA_BIDDERS.find((b) => b.id === auctionState.highestBidderId)?.name ?? auctionState.highestBidderId)
      : 'None';

    if (worldRoundBadge) worldRoundBadge.textContent = `Round ${auctionState.round}`;
    if (worldPhaseLabel) {
      worldPhaseLabel.textContent =
        auctionState.phase === 'bidding'
          ? 'BIDDING'
          : auctionState.phase === 'sold'
            ? (isRevealedMystery ? 'REVEALED' : 'SOLD')
            : 'UNSOLD';
      worldPhaseLabel.classList.toggle('is-sold', auctionState.phase === 'sold');
      worldPhaseLabel.classList.toggle('is-unsold', auctionState.phase === 'unsold');
    }
    if (worldGoldValue) worldGoldValue.textContent = `${auctionState.playerGold}g`;
    if (worldTimerText) {
      worldTimerText.textContent =
        auctionState.phase === 'bidding'
          ? `${Math.max(0, auctionState.timeRemaining).toFixed(1)}s`
          : `Next ${Math.max(0, auctionState.nextRoundDelay).toFixed(1)}s`;
    }
    if (worldTimerBar) {
      const pct =
        auctionState.phase === 'bidding'
          ? clamp((auctionState.timeRemaining / Math.max(1, auctionState.roundDuration)) * 100, 0, 100)
          : 0;
      worldTimerBar.style.width = `${pct.toFixed(1)}%`;
      worldTimerBar.classList.toggle('is-urgent', auctionState.phase === 'bidding' && auctionState.timeRemaining < 5);
    }

    if (worldItemName) {
      worldItemName.textContent = isHiddenMystery
        ? getMysteryWeaponLabel(auctionState.activeItemId)
        : item.name;
    }
    if (worldItemRarity) {
      if (isHiddenMystery) {
        worldItemRarity.textContent = '??? UNKNOWN';
        worldItemRarity.className = 'rarity-badge rarity-mystery';
      } else {
        worldItemRarity.textContent = rarity.label;
        worldItemRarity.className = `rarity-badge rarity-${item.rarity}`;
      }
    }
    if (worldItemDesc) {
      worldItemDesc.textContent = isHiddenMystery
        ? `Hidden ${isRobloxAxeTierId(auctionState.activeItemId) ? 'axe' : 'blade'} forged in the Auction Fountain. Win the auction to reveal its true form!`
        : item.description;
    }
    if (worldCurrentBid) worldCurrentBid.textContent = `${auctionState.currentBid}g`;
    if (worldBidLeader) worldBidLeader.textContent = leaderName;
    if (worldSellEst) worldSellEst.textContent = isHiddenMystery ? '???' : `${sellPrice}g`;
    if (worldBidBtn) worldBidBtn.disabled = auctionState.phase !== 'bidding';
    if (worldRevealBtn) worldRevealBtn.disabled = auctionState.phase !== 'bidding';
    if (worldRevealBanner) {
      if (isRevealedMystery) {
        worldRevealBanner.hidden = false;
        worldRevealBanner.textContent = `REVEALED: ${item.name} · ${rarity.label}!`;
      } else {
        worldRevealBanner.hidden = true;
        worldRevealBanner.textContent = '';
      }
    }
    if (worldPauseBtn) {
      worldPauseBtn.textContent = auctionState.paused ? 'Resume' : 'Pause';
      worldPauseBtn.setAttribute('aria-pressed', String(auctionState.paused));
    }
    if (worldSpawnSelect && force) {
      worldSpawnSelect.value = auctionState.isMystery
        ? getMysteryDisplayId(auctionState.activeItemId)
        : auctionState.activeItemId;
    }
    if (worldBidInput && force) {
      const step = isHiddenMystery ? 15 : rarity.bidStepMin;
      const suggested =
        auctionState.highestBidderId === null
          ? auctionState.startingPrice
          : auctionState.currentBid + step;
      worldBidInput.value = String(suggested);
    }

    const invSig = `${auctionState.inventory.map((it) => `${it.instanceId}:${it.itemId}`).join(',')}|${JSON.stringify(auctionState.equipped)}`;
    if (force || invSig !== lastRenderedInvSig) {
      lastRenderedInvSig = invSig;
      if (worldInvCount) {
        const n = auctionState.inventory.length;
        worldInvCount.textContent = n === 1 ? '1 item' : `${n} items`;
      }
      if (worldInventoryList) {
        worldInventoryList.innerHTML = '';
        if (auctionState.inventory.length === 0) {
          const empty = document.createElement('p');
          empty.className = 'mcp-log-empty';
          empty.textContent = 'Win an item from the Fountain to equip it or sell it back for gold.';
          worldInventoryList.appendChild(empty);
        } else {
          for (const inv of auctionState.inventory) {
            const def = STUDIO_ITEM_MAP[inv.itemId];
            const invSell = computeItemSellPrice(def.basePrice, def.rarity);
            const isEquipped = auctionState.equipped[def.slot] === inv.instanceId;

            const row = document.createElement('div');
            row.className = 'inventory-item-row';

            const head = document.createElement('div');
            head.className = 'inventory-item-head';
            const title = document.createElement('span');
            title.className = 'inventory-item-title';
            title.textContent = def.name;
            const badge = document.createElement('span');
            badge.className = `rarity-badge rarity-${def.rarity}`;
            badge.textContent = RARITY_META[def.rarity].label;
            head.appendChild(title);
            head.appendChild(badge);

            const actions = document.createElement('div');
            actions.className = 'inventory-item-actions';

            const equipBtn = document.createElement('button');
            equipBtn.type = 'button';
            equipBtn.className = `action-btn ${isEquipped ? 'is-equipped' : ''}`;
            equipBtn.textContent = isEquipped ? 'Unequip' : 'Equip';
            equipBtn.addEventListener('click', () => {
              const res = equipInventoryItem(auctionState, inv.instanceId);
              if (res.ok) {
                syncPlazaEquippedAvatar();
                renderWorldAuctionUi(true);
              }
            });

            const sellBtn = document.createElement('button');
            sellBtn.type = 'button';
            sellBtn.className = 'action-btn is-sell';
            sellBtn.textContent = `Sell (+${invSell}g)`;
            sellBtn.addEventListener('click', () => {
              const res = sellItemToFountain(auctionState, inv.instanceId);
              if (res.ok) {
                syncPlazaEquippedAvatar();
                renderWorldAuctionUi(true);
              }
            });

            actions.appendChild(equipBtn);
            actions.appendChild(sellBtn);
            row.appendChild(head);
            row.appendChild(actions);
            worldInventoryList.appendChild(row);
          }
        }
      }
    }

    const topLogId = auctionState.log[0]?.id ?? -1;
    if (force || topLogId !== lastRenderedLogId) {
      lastRenderedLogId = topLogId;
      if (worldAuctionLog) {
        worldAuctionLog.innerHTML = '';
        for (const entry of auctionState.log.slice(0, 12)) {
          const el = document.createElement('div');
          el.className = `auction-log-row is-${entry.kind}`;
          el.textContent = `R${entry.round} · ${entry.text}`;
          worldAuctionLog.appendChild(el);
        }
      }
    }
  };

  wsCharacterBtn?.addEventListener('click', () => switchWorkspace('character', false));
  wsWorldBtn?.addEventListener('click', () => switchWorkspace('world', false));
  subjectSwordsBtn?.addEventListener('click', () => {
    swordFocusMode = false;
    syncSwordStudioUi();
    switchSubject('swords', false);
  });
  subjectCharacterBtn?.addEventListener('click', () => switchSubject('character', false));
  subjectFountainBtn?.addEventListener('click', () => switchSubject('fountain', false));
  rigRobloxBtn?.addEventListener('click', () => switchRigMode('roblox'));
  rigMinecraftBtn?.addEventListener('click', () => switchRigMode('minecraft'));

  document.querySelectorAll<HTMLButtonElement>('[data-bid-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inc = parseInt(btn.dataset.bidInc ?? '10', 10) || 10;
      const base =
        auctionState.highestBidderId === null
          ? auctionState.startingPrice
          : auctionState.currentBid;
      const next = base + inc;
      if (worldBidInput) worldBidInput.value = String(next);
      const res = placeBid(auctionState, 'player', next, simTime);
      if (res.ok) {
        showBidError(null);
        plazaWorld.triggerBidderHop('player');
        timCelebrateTimer = 0.85;
        renderWorldAuctionUi(true);
      } else {
        showBidError(res.reason ?? 'Bid rejected.');
      }
    });
  });

  worldBidBtn?.addEventListener('click', () => {
    const val = parseInt(worldBidInput?.value ?? '0', 10);
    const res = placeBid(auctionState, 'player', val, simTime);
    if (res.ok) {
      showBidError(null);
      plazaWorld.triggerBidderHop('player');
      timCelebrateTimer = 0.85;
      renderWorldAuctionUi(true);
    } else {
      showBidError(res.reason ?? 'Bid rejected.');
    }
  });

  worldPauseBtn?.addEventListener('click', () => {
    auctionState.paused = !auctionState.paused;
    renderWorldAuctionUi(true);
  });

  const triggerAuctionRevealEffects = (didReveal: boolean, winnerId: string | null): void => {
    if (winnerId === 'player') {
      timCelebrateTimer = 1.6;
    }
    plazaWorld.fountain.setActiveItem(getFountainDisplayId());
    if (didReveal) {
      const beamHex = RARITY_META[STUDIO_ITEM_MAP[auctionState.activeItemId].rarity].beamColor;
      plazaWorld.fountain.triggerRevealBurst(beamHex);
    }
  };

  worldRevealBtn?.addEventListener('click', () => {
    if (auctionState.phase !== 'bidding') return;
    const settled = settleAuctionRound(auctionState);
    triggerAuctionRevealEffects(settled.didRevealMystery, settled.winnerId);
    showBidError(null);
    renderWorldAuctionUi(true);
  });

  worldNextBtn?.addEventListener('click', () => {
    startAuctionRound(auctionState, undefined, 22, Math.random, true);
    plazaWorld.fountain.setActiveItem(getFountainDisplayId());
    showBidError(null);
    renderWorldAuctionUi(true);
  });

  worldSpawnBtn?.addEventListener('click', () => {
    const raw = worldSpawnSelect?.value ?? 'mystery_sword';
    if (raw === 'mystery_sword') {
      startAuctionRound(auctionState, undefined, 22, Math.random, true, 'sword');
    } else if (raw === 'mystery_axe') {
      startAuctionRound(auctionState, undefined, 22, Math.random, true, 'axe');
    } else {
      startAuctionRound(auctionState, raw as StudioItemId, 22, Math.random, false);
    }
    plazaWorld.fountain.setActiveItem(getFountainDisplayId());
    showBidError(null);
    renderWorldAuctionUi(true);
  });

  const handleExportTimRbxmx = (): void => {
    const xml = buildRobloxR15CharacterRbxmx(activeOutfit);
    triggerTextDownload(`Tim_${activeOutfit}_R15.rbxmx`, xml, 'application/xml');
  };
  const handleExportFountainRbxmx = (): void => {
    const xml = buildRobloxAuctionFountainRbxmx(auctionState.activeItemId);
    triggerTextDownload('AuctionFountain.rbxmx', xml, 'application/xml');
  };
  const handleExportSwordRbxmx = (): void => {
    if (studioWorkspace === 'world') {
      if (auctionState.isMystery && !auctionState.revealed) {
        if (isRobloxAxeTierId(auctionState.activeItemId)) {
          triggerTextDownload('mystery_axe.rbxmx', buildMysteryAxeToolRbxmx(), 'application/xml');
        } else {
          triggerTextDownload('mystery_sword.rbxmx', buildMysterySwordToolRbxmx(), 'application/xml');
        }
        return;
      }
      triggerTextDownload(`${auctionState.activeItemId}.rbxmx`, buildRobloxItemToolRbxmx(auctionState.activeItemId), 'application/xml');
      return;
    }
    if (weaponCategory === 'axes') {
      if (activeAxeTier === 'mystery_axe') {
        triggerTextDownload('mystery_axe.rbxmx', buildMysteryAxeToolRbxmx(), 'application/xml');
        return;
      }
      triggerTextDownload(`${activeAxeTier}.rbxmx`, buildRobloxAxeToolRbxmx(activeAxeTier), 'application/xml');
      return;
    }
    if (activeSwordTier === 'mystery_sword') {
      triggerTextDownload('mystery_sword.rbxmx', buildMysterySwordToolRbxmx(), 'application/xml');
      return;
    }
    const xml = buildRobloxItemToolRbxmx(activeSwordTier);
    triggerTextDownload(`${activeSwordTier}.rbxmx`, xml, 'application/xml');
  };

  exportTimRbxmxBtn?.addEventListener('click', handleExportTimRbxmx);
  exportFountainRbxmxBtn?.addEventListener('click', handleExportFountainRbxmx);
  exportSwordRbxmxBtn?.addEventListener('click', handleExportSwordRbxmx);
  worldExportFountainBtn?.addEventListener('click', handleExportFountainRbxmx);
  worldExportSwordBtn?.addEventListener('click', handleExportSwordRbxmx);

  syncSceneVisibility();
  computeWorkspaceGoal(studioWorkspace, charSubject, camera.position, controls.target);
  controls.update();
  renderWorldAuctionUi(true);

  tabStudio?.addEventListener('click', () => setTab('studio'));
  tabPaint?.addEventListener('click', () => setTab('paint'));
  tabMcp?.addEventListener('click', () => setTab('mcp'));
  hudToggle?.addEventListener('click', () => setHudCollapsed(true));
  hudReopen?.addEventListener('click', () => setHudCollapsed(false));

  toggleEnchantedBtn?.addEventListener('click', () => {
    applyArmorOptions({ enchanted: !customization.enchanted });
  });
  toggleArmorBtn?.addEventListener('click', () => {
    applyArmorOptions({ showArmor: !customization.showArmor });
  });
  toggleBangsBtn?.addEventListener('click', () => {
    applyArmorOptions({ showBangs: !customization.showBangs });
  });
  toggleSkinBtn?.addEventListener('click', () => {
    setLayerVisibility('skin', !customization.showSkinLayer);
  });
  toggleShowcaseStandBtn?.addEventListener('click', () => {
    applyArmorOptions({ showcaseStand: !customization.showcaseStand });
  });
  toggleFabricBtn?.addEventListener('click', () => {
    applyFabricOptions({ visible: !customization.showFabric });
  });
  fabricOpacitySlider?.addEventListener('input', () => {
    applyFabricOptions({ opacity: parseFloat(fabricOpacitySlider.value) });
  });
  fabricFadeSlider?.addEventListener('input', () => {
    applyFabricOptions({ tipBlurFade: parseFloat(fabricFadeSlider.value) });
  });
  toggleBonesBtn?.addEventListener('click', () => {
    applyDebugBones(!customization.showBones);
  });
  flickFabricBtn?.addEventListener('click', () => {
    tim.impulseFabric('all', 1.45);
  });
  toggleCoatDissolveBtn?.addEventListener('click', () => {
    applyFabricOptions({ coatDissolveHem: !customization.coatDissolveHem });
  });

  explodedSlider?.addEventListener('input', () => {
    applyExplodedAmount(parseFloat(explodedSlider.value));
  });
  breezeSlider?.addEventListener('input', () => {
    applyPhysics({ breeze: parseFloat(breezeSlider.value) });
  });
  reactivitySlider?.addEventListener('input', () => {
    applyPhysics({ reactivity: parseFloat(reactivitySlider.value) });
  });

  inspectorFocusBtn?.addEventListener('click', () => {
    if (selectedPartId) {
      applyCameraPreset(INSPECTABLE_PARTS[selectedPartId].focusPreset, false);
    }
  });
  inspectorToggleLayerBtn?.addEventListener('click', () => {
    if (!selectedPartId) return;
    const layer = INSPECTABLE_PARTS[selectedPartId].toggleableLayer;
    if (!layer) return;
    const currentlyVisible =
      layer === 'armor'
        ? customization.showArmor
        : layer === 'scarf'
          ? customization.showScarf
          : layer === 'jacket'
            ? customization.showJacket
            : layer === 'fabric'
              ? customization.showFabric
              : layer === 'skin'
                ? customization.showSkinLayer
                : customization.showBangs;
    setLayerVisibility(layer, !currentlyVisible);
  });
  inspectorClearBtn?.addEventListener('click', () => setSelectedPart(null, false));

  playToggleBtn?.addEventListener('click', () => {
    isPaused = !isPaused;
    syncHudActiveStates();
  });

  speedSlider?.addEventListener('input', () => {
    playbackSpeed = parseFloat(speedSlider.value);
    if (speedValue) speedValue.textContent = `${playbackSpeed.toFixed(2)}×`;
  });

  toggleScarfBtn?.addEventListener('click', () => {
    setLayerVisibility('scarf', !customization.showScarf);
  });
  toggleJacketBtn?.addEventListener('click', () => {
    setLayerVisibility('jacket', !customization.showJacket);
  });
  toggleTurntableBtn?.addEventListener('click', () => {
    turntable = !turntable;
    syncHudActiveStates();
  });

  resetCameraBtn?.addEventListener('click', () => {
    tim.group.rotation.y = 0;
    robloxTim.group.rotation.y = 0;
    applyCameraPreset('hero', false);
  });
  resetAllBtn?.addEventListener('click', resetStudio);

  let exportResetTimer = 0;
  exportGlbBtn?.addEventListener('click', () => {
    if (!exportGlbBtn || exportGlbBtn.disabled) return;
    exportGlbBtn.disabled = true;
    exportGlbBtn.textContent = 'Exporting…';
    if (exportResetTimer) {
      window.clearTimeout(exportResetTimer);
      exportResetTimer = 0;
    }

    const hadBones = customization.showBones;
    if (hadBones) {
      tim.setCustomization({ showBones: false });
    }
    const exportTarget = getActiveRigGroup();
    exportTarget.updateWorldMatrix(true, true);

    const restoreBones = (): void => {
      if (hadBones) {
        tim.setCustomization({ showBones: true });
      }
    };

    const exporter = new GLTFExporter();
    exporter.parse(
      exportTarget,
      (result) => {
        restoreBones();
        if (!(result instanceof ArrayBuffer)) {
          exportGlbBtn.disabled = false;
          exportGlbBtn.textContent = 'Export Failed';
          return;
        }
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `tim-${rigMode}-${activeOutfit}-${activeTheme}.glb`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);

        exportGlbBtn.disabled = false;
        exportGlbBtn.textContent = 'Exported .glb';
        exportResetTimer = window.setTimeout(() => {
          exportGlbBtn.textContent = 'Export GLB (Blender)';
        }, 2200);
      },
      (err) => {
        restoreBones();
        console.error('GLB export failed:', err);
        exportGlbBtn.disabled = false;
        exportGlbBtn.textContent = 'Export Failed';
        exportResetTimer = window.setTimeout(() => {
          exportGlbBtn.textContent = 'Export GLB (Blender)';
        }, 2500);
      },
      { binary: true, onlyVisible: true, includeCustomExtensions: false },
    );
  });

  // --- Interactive Raycasting (Hover & Click Part Inspection) ---
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;
  let isPointerDown = false;
  let lastHoverCheck = 0;

  const pickPartAtClientPos = (clientX: number, clientY: number): InspectablePartId | null => {
    if (studioWorkspace !== 'character' || charSubject !== 'character') return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(tim.getInspectables(), false);
    for (const hit of hits) {
      if (!isObjectHierarchyVisible(hit.object)) continue;
      const partId = hit.object.userData.partId as InspectablePartId | undefined;
      if (partId && INSPECTABLE_PARTS[partId]) {
        return partId;
      }
    }
    return null;
  };

  const onPointerDown = (ev: PointerEvent): void => {
    isPointerDown = true;
    pointerDownX = ev.clientX;
    pointerDownY = ev.clientY;
  };

  const onPointerMove = (ev: PointerEvent): void => {
    // Feed normalized viewport cursor position directly to Tim's independent 2.5D gaze rig
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const gx = clamp(((ev.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      const gy = clamp(-((ev.clientY - rect.top) / rect.height) * 2 + 1, -1, 1);
      tim.setLookTarget(gx, gy, true);
    }

    if (isPointerDown) return;
    const now = performance.now();
    if (now - lastHoverCheck < (isSoftwareGl ? 90 : 32)) return;
    lastHoverCheck = now;

    const hitId = pickPartAtClientPos(ev.clientX, ev.clientY);
    if (hitId !== hoveredPartId) {
      hoveredPartId = hitId;
      tim.setHighlightedParts(hoveredPartId, selectedPartId);
      canvas.classList.toggle('is-hovering-part', hitId !== null);
    }
  };

  const onPointerLeave = (): void => {
    tim.setLookTarget(0, 0, false);
    if (hoveredPartId !== null) {
      hoveredPartId = null;
      tim.setHighlightedParts(null, selectedPartId);
      canvas.classList.remove('is-hovering-part');
    }
  };

  const onPointerUp = (ev: PointerEvent): void => {
    if (!isPointerDown) return;
    isPointerDown = false;
    const dx = ev.clientX - pointerDownX;
    const dy = ev.clientY - pointerDownY;
    // Ignore drags (camera orbiting) so clicking stays crisp and intentional
    if (dx * dx + dy * dy > 36) return;

    if (studioWorkspace === 'character' && charSubject === 'swords') {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        if (weaponCategory === 'axes') {
          const hits = raycaster.intersectObjects(axeLineupRig.getSelectableMeshes(), false);
          const hitTier = hits[0]?.object?.userData?.axeTierId as AxeShowcaseId | undefined;
          if (hitTier) {
            if (hitTier === activeAxeTier) {
              swordFocusMode = !swordFocusMode;
            } else {
              activeAxeTier = hitTier;
              swordFocusMode = true;
            }
            syncSwordStudioUi();
            computeWorkspaceGoal('character', 'swords', desiredCamPos, desiredTarget);
            isCameraTransitioning = true;
          }
        } else {
          const hits = raycaster.intersectObjects(swordLineupRig.getSelectableMeshes(), false);
          const hitTier = hits[0]?.object?.userData?.swordTierId as SwordShowcaseId | undefined;
          if (hitTier) {
            if (hitTier === activeSwordTier) {
              swordFocusMode = !swordFocusMode;
            } else {
              activeSwordTier = hitTier;
              swordFocusMode = true;
            }
            syncSwordStudioUi();
            computeWorkspaceGoal('character', 'swords', desiredCamPos, desiredTarget);
            isCameraTransitioning = true;
          }
        }
      }
      return;
    }

    const hitId = pickPartAtClientPos(ev.clientX, ev.clientY);
    setSelectedPart(hitId, false);
    if (hitId === 'fabric_drape') {
      tim.impulseFabric('all', 1.35);
    } else if (hitId === 'eyes' || hitId === 'eyebrows' || hitId === 'nose') {
      tim.boopFace(hitId);
    }
    if (hitId && activeTab === 'mcp') {
      setTab('studio');
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointerup', onPointerUp);

  // Keyboard shortcuts
  const onKeyDown = (ev: KeyboardEvent): void => {
    const target = ev.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    if (ev.code === 'Space') {
      ev.preventDefault();
      isPaused = !isPaused;
      syncHudActiveStates();
      return;
    }

    const key = ev.key.toLowerCase();
    if (key === 'r') {
      tim.group.rotation.y = 0;
      applyCameraPreset('hero', false);
    } else if (key === 'h') {
      setHudCollapsed(!hudCollapsed);
    } else if (key === 't') {
      turntable = !turntable;
      syncHudActiveStates();
    } else if (key === 'escape' && selectedPartId !== null) {
      setSelectedPart(null, false);
    } else {
      const camMatch = CAMERA_LIST.find((p) => p.key === key);
      if (camMatch) {
        applyCameraPreset(camMatch.id, false);
      }
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // Resize handler
  const onResize = (): void => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    applyCameraPreset(activeCamera, false);
  };
  window.addEventListener('resize', onResize);

  // WebGL context safety
  const onContextLost = (ev: Event): void => {
    ev.preventDefault();
    document.body.dataset.state = 'context-lost';
  };
  const onContextRestored = (): void => {
    document.body.dataset.state = 'ready';
  };
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  tim.update(0.016, 0, activeAnimation, activeExpression);
  robloxTim.update(0.016, 0, activeAnimation, activeExpression);

  // Software-WebGL paced loop (never starves SwiftShader / headless Chromium)
  let frameId = 0;
  let lastTs = performance.now();

  const afterDraw = (cb: () => void): void => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = (): void => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 75);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  };

  const tick = (): void => {
    if (disposed) return;

    const now = performance.now();
    const rawDt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    if (!isPaused) {
      simTime += rawDt * playbackSpeed;
      if (turntable) {
        getActiveRigGroup().rotation.y += rawDt * 0.65 * playbackSpeed;
      }
    }

    if (studioWorkspace === 'world') {
      const ev = stepAuctionTimer(auctionState, rawDt, simTime);
      if (ev.event === 'ai_bid' && ev.bidderId) {
        plazaWorld.triggerBidderHop(ev.bidderId);
        renderWorldAuctionUi(true);
      } else if (ev.event === 'new_round') {
        plazaWorld.fountain.setActiveItem(getFountainDisplayId());
        renderWorldAuctionUi(true);
      } else if (ev.event === 'settled') {
        triggerAuctionRevealEffects(Boolean(ev.didRevealMystery), auctionState.highestBidderId);
        renderWorldAuctionUi(true);
      } else if (now - lastAuctionUiRender > 120) {
        lastAuctionUiRender = now;
        renderWorldAuctionUi(false);
      }
      plazaWorld.update(rawDt, simTime);
      timCelebrateTimer = Math.max(0, timCelebrateTimer - rawDt);
      const [px, py, pz] = plazaWorld.getPlayerPosition();
      const activeGroup = getActiveRigGroup();
      activeGroup.position.set(px, py + plazaWorld.getPlayerHopOffset(), pz);
      activeGroup.rotation.set(0, Math.PI, 0);
      const worldAnim = timCelebrateTimer > 0.02 ? 'celebrate' : activeAnimation;
      const worldExpr = timCelebrateTimer > 0.02 ? 'happy' : activeExpression;
      if (rigMode === 'roblox') {
        robloxTim.update(rawDt, simTime, worldAnim, worldExpr);
      } else {
        tim.update(rawDt, simTime, worldAnim, worldExpr);
      }
      if (timHandAuctionMesh) {
        const inner = timHandAuctionMesh.userData.innerRig as { update: (dt: number, t: number, p?: boolean) => void } | undefined;
        if (inner) inner.update(rawDt, simTime, false);
      }
      if (previewSwordOnTimHandle) {
        previewSwordOnTimHandle.update(rawDt, simTime);
      }
    } else if (charSubject === 'swords') {
      if (weaponCategory === 'axes') {
        axeLineupRig.update(rawDt, simTime);
      } else {
        swordLineupRig.update(rawDt, simTime);
      }
    } else if (charSubject === 'fountain') {
      itemFountainRig.update(rawDt, simTime);
    } else if (rigMode === 'roblox') {
      const pose = robloxTim.update(rawDt, simTime, activeAnimation, activeExpression);
      contactShadow.scale.set(pose.shadowScale, pose.shadowScale, 1);
      shadowMat.opacity = Math.max(0.18, Math.min(0.6, pose.shadowOpacity));
      if (previewSwordOnTimHandle) {
        previewSwordOnTimHandle.update(rawDt, simTime);
      }
    } else {
      const pose = tim.update(rawDt, simTime, activeAnimation, activeExpression);
      const hipHeight = tim.getHipsWorldHeight();
      const heightScale = Math.max(
        0.55,
        Math.min(1.05, pose.shadowScale * (1 - Math.max(0, hipHeight - 0.78) * 0.35)),
      );
      contactShadow.scale.set(heightScale, heightScale, 1);
      shadowMat.opacity = Math.max(0.18, Math.min(0.6, pose.shadowOpacity));
      if (previewSwordOnTimHandle) {
        previewSwordOnTimHandle.update(rawDt, simTime);
      }
    }

    const posAttr = moteGeo.attributes.position as THREE.BufferAttribute;
    if (!isPaused) {
      for (let i = 0; i < moteCount; i++) {
        const seed = moteSeeds[i];
        const y = posAttr.getY(i) + Math.sin(simTime * 0.6 + seed) * 0.0008;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    if (isCameraTransitioning) {
      const camDt = isSoftwareGl ? 0.14 : rawDt;
      controls.target.x = expDamp(controls.target.x, desiredTarget.x, 8.2, camDt);
      controls.target.y = expDamp(controls.target.y, desiredTarget.y, 8.2, camDt);
      controls.target.z = expDamp(controls.target.z, desiredTarget.z, 8.2, camDt);

      currentOffset.subVectors(camera.position, controls.target);
      targetOffset.subVectors(desiredCamPos, desiredTarget);
      currentSpherical.setFromVector3(currentOffset);
      targetSpherical.setFromVector3(targetOffset);

      let dTheta = targetSpherical.theta - currentSpherical.theta;
      while (dTheta > Math.PI) dTheta -= Math.PI * 2;
      while (dTheta < -Math.PI) dTheta += Math.PI * 2;

      currentSpherical.radius = expDamp(
        currentSpherical.radius,
        targetSpherical.radius,
        7.4,
        camDt,
      );
      currentSpherical.phi = expDamp(currentSpherical.phi, targetSpherical.phi, 7.4, camDt);
      currentSpherical.theta = expDamp(
        currentSpherical.theta,
        currentSpherical.theta + dTheta,
        7.4,
        camDt,
      );

      currentOffset.setFromSpherical(currentSpherical);
      camera.position.copy(controls.target).add(currentOffset);

      if (
        camera.position.distanceToSquared(desiredCamPos) < 0.0009 &&
        controls.target.distanceToSquared(desiredTarget) < 0.0009
      ) {
        camera.position.copy(desiredCamPos);
        controls.target.copy(desiredTarget);
        isCameraTransitioning = false;
      }
    }

    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  };

  tick();

  return () => {
    disposed = true;
    delete window.__TIM_MCP__;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    paintBrowCanvas?.removeEventListener('pointerdown', onPaintCanvasPointerDown);
    paintBrowCanvas?.removeEventListener('pointermove', onPaintCanvasPointerMove);
    paintBrowCanvas?.removeEventListener('pointerup', onPaintCanvasPointerUp);
    paintBrowCanvas?.removeEventListener('pointercancel', onPaintCanvasPointerUp);
    controls.removeEventListener('start', onControlsStart);
    controls.dispose();
    tim.dispose();
    robloxTim.dispose();
    swordLineupRig.dispose();
    axeLineupRig.dispose();
    previewSwordOnTimHandle?.dispose();
    itemFountainRig.dispose();
    plazaWorld.dispose();
    floorGeo.dispose();
    floorMat.dispose();
    floorTex.dispose();
    stageRingGeo.dispose();
    stageRingMat.dispose();
    outerRingGeo.dispose();
    outerRingMat.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    shadowTex.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    envTex.dispose();
    backdropTex.dispose();
    renderer.dispose();
  };
}

const cleanup = init();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cleanup();
  });
}
