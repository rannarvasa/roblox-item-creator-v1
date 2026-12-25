import {
  ANIMATION_LIST,
  CAMERA_LIST,
  EXPRESSION_LIST,
  HEADGEAR_LIST,
  INSPECTABLE_PARTS,
  type CameraPresetId,
  type HeadgearType,
  type InspectablePartId,
  type OutfitMode,
  type SpringTuning,
  type StudioSnapshot,
  type TimAnimation,
  type TimExpression,
  type TimThemeId,
} from './timTypes';

export interface McpToolSpec {
  name: string;
  description: string;
  defaultArgs: Record<string, unknown>;
  schemaHint: string;
}

export interface McpCallResult {
  ok: boolean;
  tool: string;
  timestamp: string;
  result?: unknown;
  error?: string;
}

export interface McpPresetCommand {
  label: string;
  tool: string;
  args: Record<string, unknown>;
}

export interface StudioMcpController {
  getSnapshot: () => StudioSnapshot;
  setOutfit: (mode: OutfitMode, theme?: TimThemeId, headgear?: HeadgearType) => void;
  setArmorOptions: (opts: {
    enchanted?: boolean;
    showArmor?: boolean;
    showBangs?: boolean;
    showcaseStand?: boolean;
  }) => void;
  setExplodedView: (amount: number) => void;
  setPhysics: (tuning: Partial<SpringTuning>) => void;
  setAnimation: (animation: TimAnimation) => void;
  setExpression: (expression: TimExpression) => void;
  setCamera: (preset: CameraPresetId) => void;
  inspectPart: (partId: InspectablePartId | null, focus?: boolean) => void;
  setLayerVisibility: (
    layer: 'armor' | 'scarf' | 'jacket' | 'bangs' | 'fabric' | 'skin',
    visible: boolean,
  ) => void;
  setFabricOptions: (opts: {
    visible?: boolean;
    opacity?: number;
    tipBlurFade?: number;
    coatDissolveHem?: boolean;
  }) => void;
  impulseFabric: (
    target: 'all' | 'front' | 'back' | 'sides' | 'ribbons',
    strength: number,
  ) => { front: number; back: number; hipLeft: number; hipRight: number; ribbonLeft: number; ribbonRight: number };
  setDebugBones: (visible: boolean) => void;
  boopFace: (target: 'eyes' | 'eyebrows' | 'nose') => void;
  resetStudio: () => void;
}

const VALID_OUTFITS: ReadonlyArray<OutfitMode> = ['knight', 'solo', 'explorer'];
const VALID_THEMES: ReadonlyArray<TimThemeId> = ['classic', 'forest', 'nether'];
const VALID_HEADGEAR: ReadonlyArray<HeadgearType> = HEADGEAR_LIST.map((h) => h.id);
const VALID_ANIMS: ReadonlyArray<TimAnimation> = ANIMATION_LIST.map((a) => a.id);
const VALID_EXPRS: ReadonlyArray<TimExpression> = EXPRESSION_LIST.map((e) => e.id);
const VALID_CAMERAS: ReadonlyArray<CameraPresetId> = CAMERA_LIST.map((c) => c.id);
const VALID_PARTS: ReadonlyArray<InspectablePartId> = Object.keys(
  INSPECTABLE_PARTS,
) as InspectablePartId[];
const VALID_LAYERS = ['armor', 'scarf', 'jacket', 'bangs', 'fabric', 'skin'] as const;
const VALID_FABRIC_TARGETS = ['all', 'front', 'back', 'sides', 'ribbons'] as const;
const VALID_FACE_TARGETS = ['eyes', 'eyebrows', 'nose'] as const;

export const MCP_TOOLS: ReadonlyArray<McpToolSpec> = [
  {
    name: 'get_rig_state',
    description: 'Return current outfit, armor, physics, camera, pose, and selection state.',
    defaultArgs: {},
    schemaHint: '{}',
  },
  {
    name: 'list_tools',
    description: 'List all Studio MCP tools with descriptions and schemas.',
    defaultArgs: {},
    schemaHint: '{}',
  },
  {
    name: 'set_outfit',
    description:
      'Switch between Knight armor (includes Enchanted glint, 2nd skin & Bandana) and Explorer outfits.',
    defaultArgs: { mode: 'knight', theme: 'classic' },
    schemaHint:
      '{ mode: "knight"|"explorer", theme?: "classic"|"forest"|"nether", headgear?: "none"|"bandana"|"beanie"|"headphones"|"goggles" }',
  },
  {
    name: 'set_armor_options',
    description:
      'Toggle armor (Enchanted glint, 2nd skin & helmet), Hairstyle (hair, eyes & brows), or Mannequin Stand View.',
    defaultArgs: { enchanted: true, showArmor: true, showBangs: true, showcaseStand: false },
    schemaHint: '{ enchanted?: boolean, showArmor?: boolean, showBangs?: boolean, showcaseStand?: boolean }',
  },
  {
    name: 'set_exploded_view',
    description: 'Separate floating skin, hair bangs, and Knight armor shells (0 to 1).',
    defaultArgs: { amount: 0.85 },
    schemaHint: '{ amount: number (0..1) }',
  },
  {
    name: 'set_physics',
    description: 'Tune idle wind breeze and spring reactivity for bangs, tufts, and tassets.',
    defaultArgs: { breeze: 1.5, reactivity: 1.3 },
    schemaHint: '{ breeze?: number (0..2.5), reactivity?: number (0.4..2.0) }',
  },
  {
    name: 'set_animation',
    description: 'Play one of Tim’s 9 procedural skeletal animations.',
    defaultArgs: { animation: 'celebrate' },
    schemaHint: '{ animation: "idle"|"walk"|"run"|"jump"|"wave"|"celebrate"|"talk"|"think"|"fight" }',
  },
  {
    name: 'set_expression',
    description: 'Set Tim’s facial expression (brows, eyelids, smile, cheeks).',
    defaultArgs: { expression: 'happy' },
    schemaHint: '{ expression: "neutral"|"happy"|"surprised"|"wink"|"focused"|"sleepy" }',
  },
  {
    name: 'set_camera',
    description: 'Orbit smoothly in spherical space to a studio camera preset.',
    defaultArgs: { preset: 'portrait' },
    schemaHint: '{ preset: "hero"|"portrait"|"side"|"back"|"top"|"full" }',
  },
  {
    name: 'inspect_part',
    description: 'Select an armor/hair/body layer and optionally focus the camera on it.',
    defaultArgs: { partId: 'armor_pauldron_right', focus: true },
    schemaHint: '{ partId: InspectablePartId | null, focus?: boolean }',
  },
  {
    name: 'set_layer_visibility',
    description: 'Show or hide a specific outer skin, 2nd-skin overlay, fabric, or armor layer.',
    defaultArgs: { layer: 'fabric', visible: false },
    schemaHint: '{ layer: "armor"|"scarf"|"jacket"|"bangs"|"fabric"|"skin", visible: boolean }',
  },
  {
    name: 'set_fabric_options',
    description:
      'Toggle pixelated fabric drape, base opacity, root-to-tip blur fade, and Monarch Coat pixel dissolve hem.',
    defaultArgs: { visible: true, opacity: 0.94, tipBlurFade: 0.85, coatDissolveHem: true },
    schemaHint:
      '{ visible?: boolean, opacity?: number (0..1), tipBlurFade?: number (0..1), coatDissolveHem?: boolean }',
  },
  {
    name: 'impulse_fabric',
    description: 'Apply an interactive flick impulse to Tim’s multi-bone fabric chains.',
    defaultArgs: { target: 'all', strength: 1.35 },
    schemaHint: '{ target?: "all"|"front"|"back"|"sides"|"ribbons", strength?: number (0.2..2.5) }',
  },
  {
    name: 'set_debug_bones',
    description: 'Show or hide the 3D cloth bone skeleton and leg collision wireframes.',
    defaultArgs: { visible: true },
    schemaHint: '{ visible: boolean }',
  },
  {
    name: 'boop_face',
    description: 'Trigger an interactive drawn-animation reaction on Tim’s eyes, eyebrows, or nose.',
    defaultArgs: { target: 'nose' },
    schemaHint: '{ target: "eyes"|"eyebrows"|"nose" }',
  },
  {
    name: 'reset_studio',
    description: 'Reset Tim back to default Knight armor (enchanted, 2nd skin, bandana, hairstyle) at 7% exploded view.',
    defaultArgs: {},
    schemaHint: '{}',
  },
];

export const MCP_QUICK_PRESETS: ReadonlyArray<McpPresetCommand> = [
  {
    label: 'Solo Leveling',
    tool: 'set_outfit',
    args: { mode: 'solo' },
  },
  {
    label: 'Explode Armor',
    tool: 'set_exploded_view',
    args: { amount: 0.9 },
  },
  {
    label: 'Enchant Steel',
    tool: 'set_armor_options',
    args: { enchanted: true, showArmor: true, showBangs: true },
  },
  {
    label: 'Flick Cloth',
    tool: 'impulse_fabric',
    args: { target: 'all', strength: 1.45 },
  },
  {
    label: 'Toggle Bones',
    tool: 'set_debug_bones',
    args: { visible: true },
  },
  {
    label: 'Boop Nose',
    tool: 'boop_face',
    args: { target: 'nose' },
  },
  {
    label: 'Blur Tips Max',
    tool: 'set_fabric_options',
    args: { visible: true, opacity: 0.94, tipBlurFade: 1.0 },
  },
  {
    label: 'Focus Bangs',
    tool: 'inspect_part',
    args: { partId: 'hair_bangs', focus: true },
  },
  {
    label: 'Reassemble',
    tool: 'set_exploded_view',
    args: { amount: 0 },
  },
];

function isOneOf<T extends string>(val: unknown, list: ReadonlyArray<T>): val is T {
  return typeof val === 'string' && list.includes(val as T);
}

function isFiniteNumberInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

export interface StudioMcpEngine {
  listTools: () => ReadonlyArray<McpToolSpec>;
  getState: () => StudioSnapshot;
  callTool: (toolName: string, rawArgs?: Record<string, unknown>) => McpCallResult;
}

export function createStudioMcpEngine(controller: StudioMcpController): StudioMcpEngine {
  const stamp = (): string => new Date().toLocaleTimeString([], { hour12: false });

  const fail = (tool: string, error: string): McpCallResult => ({
    ok: false,
    tool,
    timestamp: stamp(),
    error,
  });

  const ok = (tool: string, result: unknown): McpCallResult => ({
    ok: true,
    tool,
    timestamp: stamp(),
    result,
  });

  const callTool = (toolName: string, rawArgs: Record<string, unknown> = {}): McpCallResult => {
    if (!rawArgs || typeof rawArgs !== 'object' || Array.isArray(rawArgs)) {
      return fail(toolName, 'Arguments must be a JSON object.');
    }

    switch (toolName) {
      case 'list_tools':
        return ok(
          toolName,
          MCP_TOOLS.map((t) => ({ name: t.name, description: t.description, schema: t.schemaHint })),
        );

      case 'get_rig_state':
        return ok(toolName, controller.getSnapshot());

      case 'set_outfit': {
        if (!isOneOf(rawArgs.mode, VALID_OUTFITS)) {
          return fail(toolName, `Invalid "mode". Expected one of: ${VALID_OUTFITS.join(', ')}.`);
        }
        let theme: TimThemeId | undefined;
        if (rawArgs.theme !== undefined) {
          if (!isOneOf(rawArgs.theme, VALID_THEMES)) {
            return fail(toolName, `Invalid "theme". Expected one of: ${VALID_THEMES.join(', ')}.`);
          }
          theme = rawArgs.theme;
        }
        let headgear: HeadgearType | undefined;
        if (rawArgs.headgear !== undefined) {
          if (!isOneOf(rawArgs.headgear, VALID_HEADGEAR)) {
            return fail(
              toolName,
              `Invalid "headgear". Expected one of: ${VALID_HEADGEAR.join(', ')}.`,
            );
          }
          headgear = rawArgs.headgear;
        }
        controller.setOutfit(rawArgs.mode, theme, headgear);
        return ok(toolName, controller.getSnapshot());
      }

      case 'set_armor_options': {
        const opts: {
          enchanted?: boolean;
          showArmor?: boolean;
          showBangs?: boolean;
          showcaseStand?: boolean;
        } = {};
        if (rawArgs.enchanted !== undefined) {
          if (typeof rawArgs.enchanted !== 'boolean') {
            return fail(toolName, '"enchanted" must be a boolean.');
          }
          opts.enchanted = rawArgs.enchanted;
        }
        if (rawArgs.showArmor !== undefined) {
          if (typeof rawArgs.showArmor !== 'boolean') {
            return fail(toolName, '"showArmor" must be a boolean.');
          }
          opts.showArmor = rawArgs.showArmor;
        }
        if (rawArgs.showBangs !== undefined) {
          if (typeof rawArgs.showBangs !== 'boolean') {
            return fail(toolName, '"showBangs" must be a boolean.');
          }
          opts.showBangs = rawArgs.showBangs;
        }
        if (rawArgs.showcaseStand !== undefined) {
          if (typeof rawArgs.showcaseStand !== 'boolean') {
            return fail(toolName, '"showcaseStand" must be a boolean.');
          }
          opts.showcaseStand = rawArgs.showcaseStand;
        }
        controller.setArmorOptions(opts);
        return ok(toolName, controller.getSnapshot().customization);
      }

      case 'set_exploded_view': {
        if (!isFiniteNumberInRange(rawArgs.amount, 0, 1)) {
          return fail(toolName, '"amount" must be a number between 0 and 1.');
        }
        controller.setExplodedView(rawArgs.amount);
        return ok(toolName, { explodedAmount: Number(rawArgs.amount.toFixed(2)) });
      }

      case 'set_physics': {
        const tuning: Partial<SpringTuning> = {};
        if (rawArgs.breeze !== undefined) {
          if (!isFiniteNumberInRange(rawArgs.breeze, 0, 2.5)) {
            return fail(toolName, '"breeze" must be a number between 0 and 2.5.');
          }
          tuning.breeze = rawArgs.breeze;
        }
        if (rawArgs.reactivity !== undefined) {
          if (!isFiniteNumberInRange(rawArgs.reactivity, 0.4, 2.0)) {
            return fail(toolName, '"reactivity" must be a number between 0.4 and 2.0.');
          }
          tuning.reactivity = rawArgs.reactivity;
        }
        controller.setPhysics(tuning);
        return ok(toolName, controller.getSnapshot().physics);
      }

      case 'set_animation': {
        if (!isOneOf(rawArgs.animation, VALID_ANIMS)) {
          return fail(toolName, `Invalid "animation". Expected: ${VALID_ANIMS.join(', ')}.`);
        }
        controller.setAnimation(rawArgs.animation);
        return ok(toolName, { animation: rawArgs.animation });
      }

      case 'set_expression': {
        if (!isOneOf(rawArgs.expression, VALID_EXPRS)) {
          return fail(toolName, `Invalid "expression". Expected: ${VALID_EXPRS.join(', ')}.`);
        }
        controller.setExpression(rawArgs.expression);
        return ok(toolName, { expression: rawArgs.expression });
      }

      case 'set_camera': {
        if (!isOneOf(rawArgs.preset, VALID_CAMERAS)) {
          return fail(toolName, `Invalid "preset". Expected: ${VALID_CAMERAS.join(', ')}.`);
        }
        controller.setCamera(rawArgs.preset);
        return ok(toolName, { camera: rawArgs.preset });
      }

      case 'inspect_part': {
        if (rawArgs.partId !== null && !isOneOf(rawArgs.partId, VALID_PARTS)) {
          return fail(toolName, `Invalid "partId". Expected null or one of: ${VALID_PARTS.join(', ')}.`);
        }
        const focus = rawArgs.focus === undefined ? false : Boolean(rawArgs.focus);
        controller.inspectPart(rawArgs.partId, focus);
        const meta = rawArgs.partId ? INSPECTABLE_PARTS[rawArgs.partId] : null;
        return ok(toolName, { selectedPart: meta, focused: focus });
      }

      case 'set_layer_visibility': {
        if (!isOneOf(rawArgs.layer, VALID_LAYERS)) {
          return fail(toolName, `Invalid "layer". Expected: ${VALID_LAYERS.join(', ')}.`);
        }
        if (typeof rawArgs.visible !== 'boolean') {
          return fail(toolName, '"visible" must be a boolean.');
        }
        controller.setLayerVisibility(rawArgs.layer, rawArgs.visible);
        return ok(toolName, { layer: rawArgs.layer, visible: rawArgs.visible });
      }

      case 'set_fabric_options': {
        const opts: {
          visible?: boolean;
          opacity?: number;
          tipBlurFade?: number;
          coatDissolveHem?: boolean;
        } = {};
        if (rawArgs.visible !== undefined) {
          if (typeof rawArgs.visible !== 'boolean') {
            return fail(toolName, '"visible" must be a boolean.');
          }
          opts.visible = rawArgs.visible;
        }
        if (rawArgs.opacity !== undefined) {
          if (!isFiniteNumberInRange(rawArgs.opacity, 0, 1)) {
            return fail(toolName, '"opacity" must be a number between 0 and 1.');
          }
          opts.opacity = rawArgs.opacity;
        }
        if (rawArgs.tipBlurFade !== undefined) {
          if (!isFiniteNumberInRange(rawArgs.tipBlurFade, 0, 1)) {
            return fail(toolName, '"tipBlurFade" must be a number between 0 and 1.');
          }
          opts.tipBlurFade = rawArgs.tipBlurFade;
        }
        if (rawArgs.coatDissolveHem !== undefined) {
          if (typeof rawArgs.coatDissolveHem !== 'boolean') {
            return fail(toolName, '"coatDissolveHem" must be a boolean.');
          }
          opts.coatDissolveHem = rawArgs.coatDissolveHem;
        }
        controller.setFabricOptions(opts);
        const snap = controller.getSnapshot().customization;
        return ok(toolName, {
          showFabric: snap.showFabric,
          fabricOpacity: Number(snap.fabricOpacity.toFixed(2)),
          tipBlurFade: Number(snap.tipBlurFade.toFixed(2)),
          coatDissolveHem: snap.coatDissolveHem,
        });
      }

      case 'impulse_fabric': {
        const target = rawArgs.target === undefined ? 'all' : rawArgs.target;
        if (!isOneOf(target, VALID_FABRIC_TARGETS)) {
          return fail(toolName, `Invalid "target". Expected: ${VALID_FABRIC_TARGETS.join(', ')}.`);
        }
        const strength = rawArgs.strength === undefined ? 1.3 : rawArgs.strength;
        if (!isFiniteNumberInRange(strength, 0.2, 2.5)) {
          return fail(toolName, '"strength" must be a number between 0.2 and 2.5.');
        }
        const telemetry = controller.impulseFabric(target, strength);
        return ok(toolName, { target, strength, hitTelemetry: telemetry });
      }

      case 'set_debug_bones': {
        if (typeof rawArgs.visible !== 'boolean') {
          return fail(toolName, '"visible" must be a boolean.');
        }
        controller.setDebugBones(rawArgs.visible);
        return ok(toolName, { showBones: rawArgs.visible });
      }

      case 'boop_face': {
        if (!isOneOf(rawArgs.target, VALID_FACE_TARGETS)) {
          return fail(toolName, `Invalid "target". Expected: ${VALID_FACE_TARGETS.join(', ')}.`);
        }
        controller.boopFace(rawArgs.target);
        return ok(toolName, { booped: rawArgs.target });
      }

      case 'reset_studio':
        controller.resetStudio();
        return ok(toolName, controller.getSnapshot());

      default:
        return fail(toolName, `Unknown tool "${toolName}". Call "list_tools" to see valid tools.`);
    }
  };

  return {
    listTools: () => MCP_TOOLS,
    getState: () => controller.getSnapshot(),
    callTool,
  };
}
