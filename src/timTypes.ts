/**
 * Canonical pixel scale for Minecraft-style character proportions.
 * Total standing height is 32 * PX = 2.0 world units (feet flush at y = 0).
 */
export const PX = 1 / 16;

export type OutfitMode = 'knight' | 'solo' | 'explorer';

export type TimAnimation =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'celebrate'
  | 'talk'
  | 'think'
  | 'fight';

export type TimExpression =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'wink'
  | 'focused'
  | 'sleepy';

export type TimThemeId = 'classic' | 'forest' | 'nether';

export type CameraPresetId =
  | 'hero'
  | 'portrait'
  | 'side'
  | 'back'
  | 'top'
  | 'full';

export type HeadgearType = 'none' | 'bandana' | 'beanie' | 'headphones' | 'goggles';

export type BackGearType = 'none' | 'backpack' | 'cape';

export type HeldItemType = 'none' | 'pickaxe' | 'lantern' | 'sword';

export type InspectablePartId =
  | 'head_core'
  | 'hair_bangs'
  | 'hair_sides'
  | 'hair_tufts'
  | 'bandana'
  | 'torso_core'
  | 'skin_overlay'
  | 'armor_gorget'
  | 'armor_cuirass'
  | 'armor_pauldron_left'
  | 'armor_pauldron_right'
  | 'armor_tassets'
  | 'armor_vambrace_left'
  | 'armor_vambrace_right'
  | 'armor_greave_left'
  | 'armor_greave_right'
  | 'explorer_jacket'
  | 'scarf'
  | 'back_gear'
  | 'held_item'
  | 'boots'
  | 'fabric_drape'
  | 'eyes'
  | 'eyebrows'
  | 'nose'
  | 'solo_armor'
  | 'solo_hair'
  | 'solo_aura'
  | 'solo_daggers';

export interface PartMetadata {
  id: InspectablePartId;
  label: string;
  layerTier: 'Base Core' | 'Underlayer' | '3D Outer Skin' | 'Knight Armor Plate' | 'Gear';
  dimensionsPx: string;
  material: string;
  physicsNote: string;
  focusPreset: CameraPresetId;
  toggleableLayer?: 'armor' | 'scarf' | 'jacket' | 'bangs' | 'fabric' | 'skin';
}

export const INSPECTABLE_PARTS: Record<InspectablePartId, PartMetadata> = {
  head_core: {
    id: 'head_core',
    label: 'Head Core (Shallow Sockets)',
    layerTier: 'Base Core',
    dimensionsPx: '8 × 8 × 8 px · Shallow 0.22 px eyes + mouthless',
    material: 'Cube-printed copper hair & matte skin with visible cheek/jaw shading',
    physicsNote: 'Soft 0.22 px shallow curved eye rims frame tall expressive eyes',
    focusPreset: 'portrait',
  },
  hair_bangs: {
    id: 'hair_bangs',
    label: 'Hairstyle & Forehead Fringe',
    layerTier: '3D Outer Skin',
    dimensionsPx: 'Full hair, eyes, eyebrows & +0.18 px diagonal fringe',
    material: 'Cube-aligned copper-auburn hair, animated brows & expressive eyes',
    physicsNote: 'Equipped together as Tim’s Hairstyle over the bare head',
    focusPreset: 'portrait',
    toggleableLayer: 'bangs',
  },
  hair_sides: {
    id: 'hair_sides',
    label: 'Layered Sideburns & Cheek Wisps',
    layerTier: '3D Outer Skin',
    dimensionsPx: 'Snug +0.18 px 2nd-layer sides + tapered temple tips',
    material: 'Printed side contours & stepped flat fringe sheets',
    physicsNote: 'Follows head tilt & breeze springs cleanly around jaw',
    focusPreset: 'side',
    toggleableLayer: 'bangs',
  },
  hair_tufts: {
    id: 'hair_tufts',
    label: 'Snug Crown & Nape Locks',
    layerTier: '3D Outer Skin',
    dimensionsPx: 'Snug +0.18 px hat crown + thin feathered nape tips',
    material: 'Flush Minecraft 2nd-layer crown & windswept nape tips',
    physicsNote: 'Zero protruding cubes; soft nape locks flutter cleanly',
    focusPreset: 'back',
    toggleableLayer: 'bangs',
  },
  bandana: {
    id: 'bandana',
    label: 'Knight Helmet (Paint Studio)',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: 'Sculpted steel dome + hinged 16×10 animated visor + crest & plume',
    material: 'Forged steel, gilded trim & live 4-frame Paint Studio visor cel',
    physicsNote: 'Included with Knight armor; visor snaps down in Fight & plume flutters dynamically',
    focusPreset: 'portrait',
    toggleableLayer: 'armor',
  },
  torso_core: {
    id: 'torso_core',
    label: 'Torso Underlayer',
    layerTier: 'Underlayer',
    dimensionsPx: '8 × 12 × 4 px',
    material: 'Dark riveted chainmail / woven gambeson',
    physicsNote: 'Root spine anchor beneath floating plates',
    focusPreset: 'hero',
  },
  skin_overlay: {
    id: 'skin_overlay',
    label: 'Full-Body 64×64 2nd Skin',
    layerTier: '3D Outer Skin',
    dimensionsPx: '+0.14–0.28 px 6-face shell · head, torso, arms & legs',
    material: 'Per-face pixel lapels, straps, cuffs, palm wraps & shading',
    physicsNote: 'Included with Knight armor over the bare base body',
    focusPreset: 'hero',
    toggleableLayer: 'skin',
  },
  armor_gorget: {
    id: 'armor_gorget',
    label: 'Steel Gorget Collar',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '8.9 × 1.8 × 4.9 px',
    material: 'Forged steel with gilded rim trim',
    physicsNote: 'Floats +0.45 px clear of neck & jaw hinge',
    focusPreset: 'portrait',
    toggleableLayer: 'armor',
  },
  armor_cuirass: {
    id: 'armor_cuirass',
    label: 'Ridged Breastplate',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '9.2 × 8.8 × 5.5 px',
    material: 'Brushed steel plate, gold filigree & rivets',
    physicsNote: 'Floats 1 px proud of chainmail underlayer',
    focusPreset: 'hero',
    toggleableLayer: 'armor',
  },
  armor_pauldron_left: {
    id: 'armor_pauldron_left',
    label: 'Left Pauldron (3-Tier)',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: 'Stepped 5.2 / 4.8 / 4.2 px shells',
    material: 'Layered steel plates with gold edging',
    physicsNote: 'Counter-tilts smoothly during arm swings',
    focusPreset: 'side',
    toggleableLayer: 'armor',
  },
  armor_pauldron_right: {
    id: 'armor_pauldron_right',
    label: 'Right Pauldron (3-Tier)',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: 'Stepped 5.2 / 4.8 / 4.2 px shells',
    material: 'Layered steel plates with gold edging',
    physicsNote: 'Counter-tilts smoothly during arm swings',
    focusPreset: 'hero',
    toggleableLayer: 'armor',
  },
  armor_tassets: {
    id: 'armor_tassets',
    label: 'Waist Tassets (4-Plate)',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '4 hinged hip guards · 3.8 × 3.6 px',
    material: 'Forged steel with gold border trim',
    physicsNote: 'Spring-hinged skirt flares cleanly with stride',
    focusPreset: 'full',
    toggleableLayer: 'armor',
  },
  armor_vambrace_left: {
    id: 'armor_vambrace_left',
    label: 'Left Vambrace',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '4.7 × 4.4 × 4.7 px',
    material: 'Forged steel sleeve with gold cuff',
    physicsNote: 'Tracks forearm elbow articulation',
    focusPreset: 'side',
    toggleableLayer: 'armor',
  },
  armor_vambrace_right: {
    id: 'armor_vambrace_right',
    label: 'Right Vambrace',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '4.7 × 4.4 × 4.7 px',
    material: 'Forged steel sleeve with gold cuff',
    physicsNote: 'Tracks forearm elbow articulation',
    focusPreset: 'hero',
    toggleableLayer: 'armor',
  },
  armor_greave_left: {
    id: 'armor_greave_left',
    label: 'Left Greave & Knee Cop',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '4.7 × 5.2 × 4.8 px',
    material: 'Ridged steel shin guard + gold knee boss',
    physicsNote: 'Follows knee bend cleanly over chainmail',
    focusPreset: 'full',
    toggleableLayer: 'armor',
  },
  armor_greave_right: {
    id: 'armor_greave_right',
    label: 'Right Greave & Knee Cop',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '4.7 × 5.2 × 4.8 px',
    material: 'Ridged steel shin guard + gold knee boss',
    physicsNote: 'Follows knee bend cleanly over chainmail',
    focusPreset: 'full',
    toggleableLayer: 'armor',
  },
  explorer_jacket: {
    id: 'explorer_jacket',
    label: 'Field Jacket Layer',
    layerTier: '3D Outer Skin',
    dimensionsPx: '8.5 × 10.6 × 4.4 px',
    material: 'Woven canvas fabric with brass snaps',
    physicsNote: 'Auto-tucks when Knight armor is equipped',
    focusPreset: 'hero',
    toggleableLayer: 'jacket',
  },
  scarf: {
    id: 'scarf',
    label: 'Pleated Neck Bandana & Scarf',
    layerTier: '3D Outer Skin',
    dimensionsPx: 'Collar wrap + folded V-kerchief + knot & twin tails',
    material: 'Striped knit wool & stitched kerchief hem',
    physicsNote: 'Pendulum cloth sway synced to movement',
    focusPreset: 'portrait',
    toggleableLayer: 'scarf',
  },
  back_gear: {
    id: 'back_gear',
    label: 'Cape / Backpack',
    layerTier: 'Gear',
    dimensionsPx: '8.6 × 15.6 px hinged cape / pack',
    material: 'Embroidered banner cloth or saddle leather',
    physicsNote: '2-segment billow curve driven by locomotion',
    focusPreset: 'back',
  },
  held_item: {
    id: 'held_item',
    label: 'Held Prop',
    layerTier: 'Gear',
    dimensionsPx: 'Voxel Pickaxe / Lantern / Sword',
    material: 'Steel, diamond, wood & warm ember glass',
    physicsNote: 'Mounted to articulated right wrist socket',
    focusPreset: 'hero',
  },
  boots: {
    id: 'boots',
    label: 'Boots & Sabatons',
    layerTier: '3D Outer Skin',
    dimensionsPx: '4.4 × 3.8 × 4.9 px per foot',
    material: 'Waxed leather or steel-plated sabatons',
    physicsNote: 'Bottom sole anchored flush at y = 0',
    focusPreset: 'full',
  },
  fabric_drape: {
    id: 'fabric_drape',
    label: 'Multi-Bone Pixel Cloth',
    layerTier: '3D Outer Skin',
    dimensionsPx: '3-bone & 2-bone chains · 8 thin planes',
    material: 'Root-solid to tip-blurred RGBA weave',
    physicsNote: 'Leg, arm & torso collision + click-flick impulse',
    focusPreset: 'hero',
    toggleableLayer: 'fabric',
  },
  eyes: {
    id: 'eyes',
    label: 'Shallow Tall Pixel Eyes',
    layerTier: 'Base Core',
    dimensionsPx: '2.08 × 2.38 px · Large golden-amber iris & bold pupil',
    material: 'Warm shallow rim framing luminous iris, bold pupil & catchlight',
    physicsNote: 'Gaze tracking, 12fps drawn boil & shutter blink inside shallow eye',
    focusPreset: 'portrait',
  },
  eyebrows: {
    id: 'eyebrows',
    label: 'Paper-Thin Painted Brows',
    layerTier: '3D Outer Skin',
    dimensionsPx: '16 × 7 px · 4-frame Paint Studio cel animation (paper-thin)',
    material: 'Ultra-thin RGBA painted brow sprite driven by Paint Studio',
    physicsNote: 'Cycles 4 painted animation frames + L/R spring arch snaps',
    focusPreset: 'portrait',
  },
  nose: {
    id: 'nose',
    label: 'Subtle Face Center',
    layerTier: 'Base Core',
    dimensionsPx: 'Flush 1.0 × 0.9 px skin-blended bridge (mouthless face)',
    material: 'Clean warm skin tone matching reference',
    physicsNote: 'Click-to-boop triggers playful cross-eyed glance & brow pop',
    focusPreset: 'portrait',
  },
  solo_armor: {
    id: 'solo_armor',
    label: 'Solo Leveling Monarch Coat',
    layerTier: 'Knight Armor Plate',
    dimensionsPx: '3-tier high-collar coat, pauldrons, bracers & 16×16 rune sigil',
    material: 'Obsidian slate, leather straps & live Paint Studio violet runes',
    physicsNote: 'Bone-physics split coat tails + exploded Layer 1/2/3 view',
    focusPreset: 'hero',
    toggleableLayer: 'armor',
  },
  solo_hair: {
    id: 'solo_hair',
    label: 'Solo Leveling Hairstyle',
    layerTier: '3D Outer Skin',
    dimensionsPx: '16 × 10 px · 4-frame Paint Studio fringe + spiky raven crown',
    material: 'Raven-black stepped tufts with amethyst aura tips & violet eyes',
    physicsNote: 'Spring-swaying fringe tips tucked flush with glowing shadow sparks',
    focusPreset: 'portrait',
    toggleableLayer: 'bangs',
  },
  solo_aura: {
    id: 'solo_aura',
    label: 'Shadow Monarch Pixel Aura',
    layerTier: '3D Outer Skin',
    dimensionsPx: '48 rising pixel embers + twin shoulder shadow ribbons',
    material: 'Additive glowing violet, indigo & icy-blue pixel smoke wisps',
    physicsNote: 'Intensifies dynamically in Run, Jump & Dual Dagger Fight',
    focusPreset: 'full',
    toggleableLayer: 'fabric',
  },
  solo_daggers: {
    id: 'solo_daggers',
    label: 'Knight Killer & Baruka’s Dagger',
    layerTier: 'Gear',
    dimensionsPx: 'Dual 3-layer curved pixel daggers + slash arc FX',
    material: 'Violet serrated obsidian (R) & icy-blue gold-guarded frost blade (L)',
    physicsNote: 'Ignites dual violet & frost-blue crescent slash arcs during Fight',
    focusPreset: 'hero',
  },
};

export interface SpringTuning {
  breeze: number;
  reactivity: number;
}

export interface TimCustomization {
  headgear: HeadgearType;
  backGear: BackGearType;
  heldItem: HeldItemType;
  showScarf: boolean;
  showJacket: boolean;
  showArmor: boolean;
  showBangs: boolean;
  showSkinLayer: boolean;
  enchanted: boolean;
  showFabric: boolean;
  fabricOpacity: number;
  tipBlurFade: number;
  coatDissolveHem: boolean;
  showcaseStand: boolean;
  showBones: boolean;
}

export interface TimThemePalette {
  id: TimThemeId;
  label: string;
  skinBase: string;
  skinShadow: string;
  skinBlush: string;
  hairBase: string;
  hairHighlight: string;
  hairShadow: string;
  eyeIris: string;
  eyeDeep: string;
  shirtBase: string;
  shirtAccent: string;
  jacketBase: string;
  jacketTrim: string;
  scarfBase: string;
  scarfStripe: string;
  pantsBase: string;
  pantsHighlight: string;
  bootBase: string;
  bootSole: string;
  beltBase: string;
  brass: string;
  capeBase: string;
  capeTrim: string;
  backpackBase: string;
  backpackStrap: string;
  bedroll: string;
  headgearBase: string;
  headgearAccent: string;
  swatch: [string, string, string];
  backdropTop: string;
  backdropHorizon: string;
  rimColor: number;
  floorTint: number;
  accentLight: number;
}

export const KNIGHT_STAGE_PALETTE = {
  backdropTop: '#17202d',
  backdropHorizon: '#0b1018',
  rimColor: 0x8cc8ff,
  floorTint: 0x171d27,
  accentLight: 0xffe0b0,
  steelMid: '#99AAB5',
  steelLight: '#E0F8FF',
  steelShade: '#556068',
  steelCrevice: '#2C353D',
  goldMid: '#D4AF37',
  goldLight: '#F7DF84',
  goldShade: '#8C6A18',
  chainmailDark: '#363C44',
  chainmailLight: '#5C6672',
  capeBase: '#2A4366',
  capeTrim: '#D4AF37',
};

export const SOLO_STAGE_PALETTE = {
  backdropTop: '#150f24',
  backdropHorizon: '#06040b',
  rimColor: 0xa855f7,
  floorTint: 0x0f0b19,
  accentLight: 0x38bdf8,
  coatBase: '#181820',
  coatShade: '#0d0d14',
  plateMid: '#373844',
  plateLight: '#585b6d',
  runeCore: '#e9d5ff',
  runeGlow: '#9d4edd',
  runeDeep: '#5b21b6',
  frostCore: '#e0f2fe',
  frostGlow: '#38bdf8',
};

export const TIM_THEMES: Record<TimThemeId, TimThemePalette> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    skinBase: '#F2C3A2',
    skinShadow: '#D79E7A',
    skinBlush: '#EA988C',
    hairBase: '#B6461D',
    hairHighlight: '#F7A438',
    hairShadow: '#5E1D0C',
    eyeIris: '#E28A14',
    eyeDeep: '#6A3508',
    shirtBase: '#3A8FA8',
    shirtAccent: '#5FB7CC',
    jacketBase: '#274463',
    jacketTrim: '#40658B',
    scarfBase: '#C84B3C',
    scarfStripe: '#E5B25D',
    pantsBase: '#3B4861',
    pantsHighlight: '#50607E',
    bootBase: '#4B3222',
    bootSole: '#261A12',
    beltBase: '#382519',
    brass: '#D9AE59',
    capeBase: '#2E5E7A',
    capeTrim: '#E2B45C',
    backpackBase: '#7D5636',
    backpackStrap: '#4B311E',
    bedroll: '#8E493A',
    headgearBase: '#2D4F6C',
    headgearAccent: '#E2B45C',
    swatch: ['#3A8FA8', '#C84B3C', '#274463'],
    backdropTop: '#162030',
    backdropHorizon: '#0d131d',
    rimColor: 0x74b9ff,
    floorTint: 0x161d28,
    accentLight: 0xffd199,
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    skinBase: '#E0AA83',
    skinShadow: '#C2865E',
    skinBlush: '#D98C80',
    hairBase: '#4B2E1E',
    hairHighlight: '#6E462C',
    hairShadow: '#2F1B11',
    eyeIris: '#3F8E67',
    eyeDeep: '#1B4935',
    shirtBase: '#D5C7A7',
    shirtAccent: '#ECE0C6',
    jacketBase: '#36583E',
    jacketTrim: '#4F7B58',
    scarfBase: '#B86A35',
    scarfStripe: '#E7C278',
    pantsBase: '#51402E',
    pantsHighlight: '#6B553E',
    bootBase: '#3C2A1E',
    bootSole: '#1E150F',
    beltBase: '#3A281A',
    brass: '#D6B162',
    capeBase: '#2F5639',
    capeTrim: '#C99846',
    backpackBase: '#6D4F30',
    backpackStrap: '#3D2B1B',
    bedroll: '#A96034',
    headgearBase: '#466A4B',
    headgearAccent: '#E2BA6F',
    swatch: ['#36583E', '#B86A35', '#D5C7A7'],
    backdropTop: '#142320',
    backdropHorizon: '#0c1412',
    rimColor: 0x8ad6b0,
    floorTint: 0x141e1b,
    accentLight: 0xffe0ad,
  },
  nether: {
    id: 'nether',
    label: 'Nether',
    skinBase: '#DFA882',
    skinShadow: '#BE845E',
    skinBlush: '#DA8A84',
    hairBase: '#32262A',
    hairHighlight: '#503B42',
    hairShadow: '#1D1518',
    eyeIris: '#D97B38',
    eyeDeep: '#6B2A14',
    shirtBase: '#3A323B',
    shirtAccent: '#584B59',
    jacketBase: '#5A252C',
    jacketTrim: '#8A3A40',
    scarfBase: '#D98E34',
    scarfStripe: '#F3D27A',
    pantsBase: '#2B262D',
    pantsHighlight: '#413944',
    bootBase: '#2A1D20',
    bootSole: '#140E10',
    beltBase: '#3D2724',
    brass: '#E2A64F',
    capeBase: '#6E2429',
    capeTrim: '#E2A64F',
    backpackBase: '#463235',
    backpackStrap: '#24181A',
    bedroll: '#C86D2E',
    headgearBase: '#4A2228',
    headgearAccent: '#EEB057',
    swatch: ['#5A252C', '#D98E34', '#2B262D'],
    backdropTop: '#24151b',
    backdropHorizon: '#120b0f',
    rimColor: 0xff945e,
    floorTint: 0x1d1418,
    accentLight: 0xffb57d,
  },
};

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  key: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: 'Hero',
    key: '1',
    position: [2.25, 1.88, 3.72],
    target: [0, 1.04, 0],
  },
  portrait: {
    id: 'portrait',
    label: 'Portrait',
    key: '2',
    position: [0.95, 1.72, 1.92],
    target: [0, 1.6, 0],
  },
  side: {
    id: 'side',
    label: 'Side',
    key: '3',
    position: [3.95, 1.48, 0.4],
    target: [0, 1.02, 0],
  },
  back: {
    id: 'back',
    label: 'Back',
    key: '4',
    position: [-1.85, 1.82, -3.72],
    target: [0, 1.05, 0],
  },
  top: {
    id: 'top',
    label: 'Overhead',
    key: '5',
    position: [1.25, 4.2, 2.35],
    target: [0, 0.96, 0],
  },
  full: {
    id: 'full',
    label: 'Wide',
    key: '6',
    position: [0.42, 1.45, 5.1],
    target: [0, 1.0, 0],
  },
};

export const ANIMATION_LIST: ReadonlyArray<{ id: TimAnimation; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'jump', label: 'Jump' },
  { id: 'wave', label: 'Wave' },
  { id: 'celebrate', label: 'Celebrate' },
  { id: 'talk', label: 'Talk' },
  { id: 'think', label: 'Think' },
  { id: 'fight', label: 'Fight' },
];

export const EXPRESSION_LIST: ReadonlyArray<{ id: TimExpression; label: string }> = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'happy', label: 'Happy' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'wink', label: 'Wink' },
  { id: 'focused', label: 'Focused' },
  { id: 'sleepy', label: 'Sleepy' },
];

export const CAMERA_LIST: ReadonlyArray<CameraPreset> = [
  CAMERA_PRESETS.hero,
  CAMERA_PRESETS.portrait,
  CAMERA_PRESETS.side,
  CAMERA_PRESETS.back,
  CAMERA_PRESETS.top,
  CAMERA_PRESETS.full,
];

export const HEADGEAR_LIST: ReadonlyArray<{ id: HeadgearType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'bandana', label: 'Helmet' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'headphones', label: 'Phones' },
  { id: 'goggles', label: 'Goggles' },
];

export const BACKGEAR_LIST: ReadonlyArray<{ id: BackGearType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'backpack', label: 'Pack' },
  { id: 'cape', label: 'Cape' },
];

export const HELD_ITEM_LIST: ReadonlyArray<{ id: HeldItemType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'pickaxe', label: 'Pickaxe' },
  { id: 'lantern', label: 'Lantern' },
  { id: 'sword', label: 'Sword' },
];

export const DEFAULT_EXPLODED_AMOUNT = 0.07;

export const DEFAULT_CUSTOMIZATION: TimCustomization = {
  headgear: 'none',
  backGear: 'none',
  heldItem: 'none',
  showScarf: false,
  showJacket: true,
  showArmor: true,
  showBangs: true,
  showSkinLayer: true,
  enchanted: true,
  showFabric: true,
  fabricOpacity: 0.94,
  tipBlurFade: 0.85,
  coatDissolveHem: true,
  showcaseStand: false,
  showBones: false,
};

export const DEFAULT_SPRING_TUNING: SpringTuning = {
  breeze: 1.0,
  reactivity: 1.0,
};

export interface StudioSnapshot {
  outfitMode: OutfitMode;
  theme: TimThemeId;
  animation: TimAnimation;
  expression: TimExpression;
  camera: CameraPresetId;
  customization: TimCustomization;
  explodedAmount: number;
  physics: SpringTuning;
  selectedPart: InspectablePartId | null;
  paused: boolean;
  turntable: boolean;
  playbackSpeed: number;
}
