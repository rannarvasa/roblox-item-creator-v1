import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudioMcpEngine, MCP_TOOLS, type StudioMcpController } from './timMcp';
import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_EXPLODED_AMOUNT,
  DEFAULT_SPRING_TUNING,
  type HeadgearType,
  type InspectablePartId,
  type OutfitMode,
  type StudioSnapshot,
  type TimThemeId,
} from './timTypes';

function makeMockController() {
  let state: StudioSnapshot = {
    outfitMode: 'knight',
    theme: 'classic',
    animation: 'idle',
    expression: 'neutral',
    camera: 'hero',
    customization: { ...DEFAULT_CUSTOMIZATION },
    explodedAmount: DEFAULT_EXPLODED_AMOUNT,
    physics: { ...DEFAULT_SPRING_TUNING },
    selectedPart: null,
    paused: false,
    turntable: false,
    playbackSpeed: 1.0,
  };

  let lastFocused = false;

  const controller: StudioMcpController = {
    getSnapshot: () => ({
      ...state,
      customization: { ...state.customization },
      physics: { ...state.physics },
    }),
    setOutfit: (mode: OutfitMode, theme?: TimThemeId, headgear?: HeadgearType) => {
      state.outfitMode = mode;
      if (theme) state.theme = theme;
      if (headgear !== undefined) state.customization.headgear = headgear;
    },
    setArmorOptions: (opts) => {
      state.customization = { ...state.customization, ...opts };
    },
    setExplodedView: (amount) => {
      state.explodedAmount = amount;
    },
    setPhysics: (tuning) => {
      state.physics = { ...state.physics, ...tuning };
    },
    setAnimation: (animation) => {
      state.animation = animation;
    },
    setExpression: (expression) => {
      state.expression = expression;
    },
    setCamera: (preset) => {
      state.camera = preset;
    },
    inspectPart: (partId: InspectablePartId | null, focus = false) => {
      state.selectedPart = partId;
      lastFocused = focus;
    },
    setLayerVisibility: (layer, visible) => {
      if (layer === 'armor') state.customization.showArmor = visible;
      if (layer === 'scarf') state.customization.showScarf = visible;
      if (layer === 'jacket') state.customization.showJacket = visible;
      if (layer === 'bangs') state.customization.showBangs = visible;
      if (layer === 'fabric') state.customization.showFabric = visible;
      if (layer === 'skin') state.customization.showSkinLayer = visible;
    },
    setFabricOptions: (opts) => {
      if (opts.visible !== undefined) state.customization.showFabric = opts.visible;
      if (opts.opacity !== undefined) state.customization.fabricOpacity = opts.opacity;
      if (opts.tipBlurFade !== undefined) state.customization.tipBlurFade = opts.tipBlurFade;
      if (opts.coatDissolveHem !== undefined) state.customization.coatDissolveHem = opts.coatDissolveHem;
    },
    impulseFabric: (_target, strength) => ({
      front: Number(Math.min(1, strength * 0.6).toFixed(2)),
      back: Number(Math.min(1, strength * 0.5).toFixed(2)),
      hipLeft: 0.3,
      hipRight: 0.3,
      ribbonLeft: 0.4,
      ribbonRight: 0.4,
    }),
    setDebugBones: (visible) => {
      state.customization.showBones = visible;
    },
    boopFace: (_target) => {
      // recorded implicitly via ok response
    },
    resetStudio: () => {
      state = {
        outfitMode: 'knight',
        theme: 'classic',
        animation: 'idle',
        expression: 'neutral',
        camera: 'hero',
        customization: { ...DEFAULT_CUSTOMIZATION },
        explodedAmount: DEFAULT_EXPLODED_AMOUNT,
        physics: { ...DEFAULT_SPRING_TUNING },
        selectedPart: null,
        paused: false,
        turntable: false,
        playbackSpeed: 1.0,
      };
      lastFocused = false;
    },
  };

  return {
    engine: createStudioMcpEngine(controller),
    getLastFocused: () => lastFocused,
  };
}

test('MCP lists all 16 studio tools with descriptions and schemas', () => {
  const { engine } = makeMockController();
  const res = engine.callTool('list_tools');
  assert.equal(res.ok, true);
  assert.equal(MCP_TOOLS.length, 16);
  assert.ok(Array.isArray(res.result) && res.result.length === 16);
});

test('MCP supports outfit, armor, exploded view, physics, pose, expression, and camera tools', () => {
  const { engine } = makeMockController();

  assert.equal(
    engine.callTool('set_outfit', { mode: 'explorer', theme: 'forest', headgear: 'bandana' }).ok,
    true,
  );
  assert.equal(engine.getState().outfitMode, 'explorer');
  assert.equal(engine.getState().theme, 'forest');
  assert.equal(engine.getState().customization.headgear, 'bandana');

  assert.equal(engine.callTool('set_outfit', { mode: 'solo' }).ok, true);
  assert.equal(engine.getState().outfitMode, 'solo');

  assert.equal(engine.callTool('set_outfit', { mode: 'knight' }).ok, true);
  assert.equal(
    engine.callTool('set_armor_options', {
      enchanted: true,
      showArmor: true,
      showBangs: false,
      showcaseStand: true,
    }).ok,
    true,
  );
  assert.equal(engine.getState().customization.enchanted, true);
  assert.equal(engine.getState().customization.showBangs, false);
  assert.equal(engine.getState().customization.showcaseStand, true);
  assert.equal(engine.callTool('set_armor_options', { showcaseStand: false }).ok, true);
  assert.equal(engine.getState().customization.showcaseStand, false);

  assert.equal(engine.callTool('set_exploded_view', { amount: 0.75 }).ok, true);
  assert.equal(engine.getState().explodedAmount, 0.75);

  assert.equal(engine.callTool('set_physics', { breeze: 2.1, reactivity: 1.5 }).ok, true);
  assert.equal(engine.getState().physics.breeze, 2.1);
  assert.equal(engine.getState().physics.reactivity, 1.5);

  assert.equal(engine.callTool('set_animation', { animation: 'celebrate' }).ok, true);
  assert.equal(engine.getState().animation, 'celebrate');

  assert.equal(engine.callTool('set_expression', { expression: 'wink' }).ok, true);
  assert.equal(engine.getState().expression, 'wink');

  assert.equal(engine.callTool('set_camera', { preset: 'back' }).ok, true);
  assert.equal(engine.getState().camera, 'back');
});

test('MCP handles inspect_part, set_layer_visibility, and reset_studio cleanly', () => {
  const { engine, getLastFocused } = makeMockController();

  const inspectRes = engine.callTool('inspect_part', {
    partId: 'armor_pauldron_right',
    focus: true,
  });
  assert.equal(inspectRes.ok, true);
  assert.equal(engine.getState().selectedPart, 'armor_pauldron_right');
  assert.equal(getLastFocused(), true);

  assert.equal(engine.callTool('inspect_part', { partId: 'bandana', focus: false }).ok, true);
  assert.equal(engine.getState().selectedPart, 'bandana');

  assert.equal(engine.callTool('set_layer_visibility', { layer: 'armor', visible: false }).ok, true);
  assert.equal(engine.getState().customization.showArmor, false);

  assert.equal(engine.callTool('inspect_part', { partId: null }).ok, true);
  assert.equal(engine.getState().selectedPart, null);

  assert.equal(engine.callTool('reset_studio').ok, true);
  assert.equal(engine.getState().outfitMode, 'knight');
  assert.equal(engine.getState().explodedAmount, DEFAULT_EXPLODED_AMOUNT);
  assert.equal(engine.getState().customization.showArmor, true);
  assert.equal(engine.getState().customization.enchanted, true);
  assert.equal(engine.getState().customization.showSkinLayer, true);
});

test('MCP validates invalid tool names, out-of-range numbers, and bad enums', () => {
  const { engine } = makeMockController();

  assert.equal(engine.callTool('unknown_tool').ok, false);
  assert.equal(engine.callTool('set_exploded_view', { amount: 1.5 }).ok, false);
  assert.equal(engine.callTool('set_exploded_view', { amount: -0.1 }).ok, false);
  assert.equal(engine.callTool('set_physics', { breeze: 5.0 }).ok, false);
  assert.equal(engine.callTool('set_physics', { reactivity: 0.1 }).ok, false);
  assert.equal(engine.callTool('set_outfit', { mode: 'wizard' }).ok, false);
  assert.equal(engine.callTool('set_outfit', { mode: 'explorer', headgear: 'crown' }).ok, false);
  assert.equal(engine.callTool('set_animation', { animation: 'fly' }).ok, false);
  assert.equal(engine.callTool('set_expression', { expression: 'angry' }).ok, false);
  assert.equal(engine.callTool('set_camera', { preset: 'orbit99' }).ok, false);
  assert.equal(engine.callTool('inspect_part', { partId: 'missing_part' }).ok, false);
  assert.equal(engine.callTool('set_layer_visibility', { layer: 'helmet', visible: true }).ok, false);
  assert.equal(engine.callTool('set_armor_options', { enchanted: 'yes' }).ok, false);
  assert.equal(engine.callTool('set_armor_options', { showcaseStand: 'yes' }).ok, false);
  assert.equal(engine.callTool('set_fabric_options', { visible: 'yes' }).ok, false);
  assert.equal(engine.callTool('set_fabric_options', { coatDissolveHem: 'no' }).ok, false);
  assert.equal(engine.callTool('set_fabric_options', { opacity: 1.4 }).ok, false);
  assert.equal(engine.callTool('set_fabric_options', { opacity: -0.2 }).ok, false);
  assert.equal(engine.callTool('set_fabric_options', { tipBlurFade: 1.5 }).ok, false);
  assert.equal(engine.callTool('impulse_fabric', { target: 'sleeve' }).ok, false);
  assert.equal(engine.callTool('impulse_fabric', { strength: 9.0 }).ok, false);
  assert.equal(engine.callTool('set_debug_bones', { visible: 'yes' }).ok, false);
  assert.equal(engine.callTool('boop_face', { target: 'ears' }).ok, false);
});

test('MCP set_fabric_options, impulse_fabric, set_debug_bones, and boop_face work cleanly', () => {
  const { engine } = makeMockController();
  const res = engine.callTool('set_fabric_options', {
    visible: true,
    opacity: 0.42,
    tipBlurFade: 0.9,
    coatDissolveHem: false,
  });
  assert.equal(res.ok, true);
  assert.equal(engine.getState().customization.showFabric, true);
  assert.equal(engine.getState().customization.fabricOpacity, 0.42);
  assert.equal(engine.getState().customization.tipBlurFade, 0.9);
  assert.equal(engine.getState().customization.coatDissolveHem, false);
  assert.equal(engine.callTool('set_fabric_options', { coatDissolveHem: true }).ok, true);
  assert.equal(engine.getState().customization.coatDissolveHem, true);
  assert.equal(engine.callTool('set_layer_visibility', { layer: 'fabric', visible: false }).ok, true);
  assert.equal(engine.getState().customization.showFabric, false);

  const flick = engine.callTool('impulse_fabric', { target: 'front', strength: 1.4 });
  assert.equal(flick.ok, true);

  assert.equal(engine.callTool('set_debug_bones', { visible: true }).ok, true);
  assert.equal(engine.getState().customization.showBones, true);

  assert.equal(engine.callTool('set_layer_visibility', { layer: 'skin', visible: false }).ok, true);
  assert.equal(engine.getState().customization.showSkinLayer, false);
  assert.equal(engine.callTool('inspect_part', { partId: 'skin_overlay', focus: false }).ok, true);
  assert.equal(engine.getState().selectedPart, 'skin_overlay');

  assert.equal(engine.callTool('boop_face', { target: 'nose' }).ok, true);
  assert.equal(engine.callTool('boop_face', { target: 'eyes' }).ok, true);
  assert.equal(engine.callTool('boop_face', { target: 'eyebrows' }).ok, true);
});
