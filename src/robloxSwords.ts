import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createPixelDissolveDropPool } from './timEffects';
import type { ItemRarity, RobloxSwordTierId } from './auctionCore';
import {
  SUNFIRE_CARVING_CRACKS,
  SUNFIRE_DIAMOND_SPECS,
  createCurvedCollarGeometry,
  createCurvedFlamePlumeGeometry,
  createCurvedGalaxyRibbonGeometry,
  createCurvedGripGeometry,
  createCurvedQuestionMark3DGroup,
  createCurvedStar3DGeometry,
  createCurvedSwordBladeGeometry,
  createCurvedTaperedTubeGeometry,
  createFacetedGemGeometry,
  createSculptedCurvedGuardGeometry,
  createSculptedGemGeometry,
  createSpiralWrapGeometry,
  evaluateSwordCrossSectionZ,
  evaluateSwordEdgeHalfWidth,
  type SwordBladeStyle,
} from './swordSculptHelpers';

export interface RobloxSwordSpec {
  id: RobloxSwordTierId;
  name: string;
  rarity: ItemRarity;
  tierLabel: string;
  damage: number;
  cooldownSec: number;
  basePrice: number;
  bladeHeight: number;
  bladeWidth: number;
  bladeDepth: number;
  gripHeight: number;
  accentHex: string;
  accentColor: number;
  glowColor: number;
  particleColors: number[];
  particleRate: number;
  description: string;
}

export const ROBLOX_SWORD_TIERS: ReadonlyArray<RobloxSwordSpec> = [
  {
    id: 'rusty_sword',
    name: 'Rusty Sword',
    rarity: 'normal',
    tierLabel: 'Normal',
    damage: 12,
    cooldownSec: 0.55,
    basePrice: 25,
    bladeHeight: 1.15,
    bladeWidth: 0.19,
    bladeDepth: 0.045,
    gripHeight: 0.34,
    accentHex: '#a3a8ae',
    accentColor: 0x7c8288,
    glowColor: 0x000000,
    particleColors: [],
    particleRate: 0,
    description: 'Weathered iron blade speckled with orange rust and a simple dark-iron guard.',
  },
  {
    id: 'steel_blade',
    name: 'Steel Blade',
    rarity: 'common',
    tierLabel: 'Common',
    damage: 18,
    cooldownSec: 0.5,
    basePrice: 55,
    bladeHeight: 1.38,
    bladeWidth: 0.21,
    bladeDepth: 0.05,
    gripHeight: 0.38,
    accentHex: '#dbeafe',
    accentColor: 0xd4a437,
    glowColor: 0x94a3b8,
    particleColors: [],
    particleRate: 0,
    description: 'Clean forged silver steel longsword with golden guard and blue leather grip.',
  },
  {
    id: 'emerald_edge',
    name: 'Emerald Edge',
    rarity: 'rare',
    tierLabel: 'Rare',
    damage: 28,
    cooldownSec: 0.48,
    basePrice: 115,
    bladeHeight: 1.62,
    bladeWidth: 0.27,
    bladeDepth: 0.058,
    gripHeight: 0.42,
    accentHex: '#34d399',
    accentColor: 0x10b981,
    glowColor: 0x34d399,
    particleColors: [0x6ee7b7, 0x34d399, 0x10b981],
    particleRate: 9,
    description: 'Radiant emerald crystal blade with a gem-studded ornate gold crossguard.',
  },
  {
    id: 'void_greatsword',
    name: 'Void Greatsword',
    rarity: 'epic',
    tierLabel: 'Epic',
    damage: 42,
    cooldownSec: 0.62,
    basePrice: 210,
    bladeHeight: 1.88,
    bladeWidth: 0.34,
    bladeDepth: 0.068,
    gripHeight: 0.48,
    accentHex: '#c084fc',
    accentColor: 0x9333ea,
    glowColor: 0xc084fc,
    particleColors: [0xf3e8ff, 0xc084fc, 0x9333ea, 0x581c87],
    particleRate: 13,
    description: 'Serrated obsidian blade inscribed with violet runes above a horned skull guard.',
  },
  {
    id: 'sunfire_claymore',
    name: 'Sunfire Claymore',
    rarity: 'legendary',
    tierLabel: 'Legendary',
    damage: 62,
    cooldownSec: 0.58,
    basePrice: 360,
    bladeHeight: 2.15,
    bladeWidth: 0.38,
    bladeDepth: 0.072,
    gripHeight: 0.52,
    accentHex: '#fbbf24',
    accentColor: 0xf97316,
    glowColor: 0xf59e0b,
    particleColors: [0xfef9c3, 0xfbbf24, 0xf97316, 0xef4444],
    particleRate: 17,
    description: 'Molten gold-amber claymore radiating fire veins and dragon-wing guards.',
  },
  {
    id: 'cosmic_harbinger',
    name: 'Cosmic Harbinger',
    rarity: 'mythic',
    tierLabel: 'Mythic',
    damage: 90,
    cooldownSec: 0.52,
    basePrice: 580,
    bladeHeight: 2.48,
    bladeWidth: 0.42,
    bladeDepth: 0.078,
    gripHeight: 0.56,
    accentHex: '#67e8f9',
    accentColor: 0x818cf8,
    glowColor: 0x60a5fa,
    particleColors: [0xffffff, 0x67e8f9, 0xa78bfa, 0xf472b6],
    particleRate: 22,
    description: 'Galaxy nebula blade featuring glowing constellations, ringed planet guard & prism starburst.',
  },
];

export const ROBLOX_SWORD_MAP: Record<RobloxSwordTierId, RobloxSwordSpec> = Object.fromEntries(
  ROBLOX_SWORD_TIERS.map((s) => [s.id, s]),
) as Record<RobloxSwordTierId, RobloxSwordSpec>;

export function isRobloxSwordTierId(id: string): id is RobloxSwordTierId {
  return id in ROBLOX_SWORD_MAP;
}

export function rbox(w: number, h: number, d: number, r = 0.015): RoundedBoxGeometry {
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.3, h * 0.3, d * 0.3));
}

export function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / 4;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Generates ultra-crisp 256×512 procedural blade albedo + emissive textures
 * closely matching the 6 sword tiers in the user's reference artwork.
 */
function createBladeTextures(
  tierId: RobloxSwordTierId,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture | null } {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const emCtx = emCanvas.getContext('2d')!;
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, w, h);

  let hasEmissive = false;
  const rng = seededRand(tierId.length * 1337 + tierId.charCodeAt(0) * 97);

  if (tierId === 'rusty_sword') {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#bfc4ca');
    grad.addColorStop(0.18, '#878d94');
    grad.addColorStop(0.49, '#51575e');
    grad.addColorStop(0.51, '#aeb4ba');
    grad.addColorStop(0.82, '#6d737a');
    grad.addColorStop(1, '#bcc1c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Worn center fuller & forged bevels
    ctx.fillStyle = 'rgba(28, 30, 36, 0.56)';
    ctx.fillRect(w * 0.43, h * 0.14, w * 0.14, h * 0.74);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(w * 0.56, h * 0.14, w * 0.03, h * 0.74);
    // Scratches & iron pitting
    for (let i = 0; i < 48; i++) {
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(30,30,35,0.38)' : 'rgba(225,230,235,0.22)';
      ctx.lineWidth = 1 + rng() * 2;
      const sx = rng() * w;
      const sy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * 44, sy + (rng() - 0.5) * 65);
      ctx.stroke();
    }
    // Organic irregular oxidized rust clusters (avoids uniform polka-dots up close!)
    for (let i = 0; i < 42; i++) {
      const cx = rng() * w;
      const cy = rng() * h;
      const baseCol = rng() > 0.45 ? 'rgba(138, 62, 24, 0.42)' : 'rgba(84, 38, 16, 0.56)';
      const flecks = 3 + Math.floor(rng() * 5);
      for (let f = 0; f < flecks; f++) {
        const rx = cx + (rng() - 0.5) * 26;
        const ry = cy + (rng() - 0.5) * 28;
        const rw = 3 + rng() * 14;
        const rh = 2 + rng() * 10;
        ctx.fillStyle = baseCol;
        ctx.fillRect(rx, ry, rw, rh);
      }
      if (rng() > 0.55) {
        ctx.fillStyle = 'rgba(186, 84, 30, 0.36)';
        ctx.fillRect(cx + 1, cy - 1, 4 + rng() * 8, 3 + rng() * 6);
      }
    }
    // Edge nicks & chips
    ctx.fillStyle = '#332a26';
    for (const [nx, ny, nw, nh] of [
      [0, h * 0.34, 16, 18],
      [0, h * 0.62, 12, 12],
      [w - 15, h * 0.25, 15, 14],
      [w - 12, h * 0.72, 12, 16],
    ]) {
      ctx.fillRect(nx, ny, nw, nh);
    }
  } else if (tierId === 'steel_blade') {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.14, '#e2e8f0');
    grad.addColorStop(0.47, '#758599');
    grad.addColorStop(0.51, '#f8fafc');
    grad.addColorStop(0.86, '#a9b8c9');
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Razor-sharp dual-tone fuller channel
    const fuller = ctx.createLinearGradient(w * 0.4, 0, w * 0.6, 0);
    fuller.addColorStop(0, '#334155');
    fuller.addColorStop(0.45, '#64748b');
    fuller.addColorStop(0.55, '#e2e8f0');
    fuller.addColorStop(1, '#94a3b8');
    ctx.fillStyle = fuller;
    ctx.fillRect(w * 0.42, h * 0.14, w * 0.16, h * 0.78);
    // Crisp brushed metal micro-lines
    for (let i = 0; i < 60; i++) {
      const sy = rng() * h;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(51,65,85,0.08)';
      ctx.fillRect(0, sy, w, 1.5);
    }
    // Triple glossy specular bands
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    for (const yOff of [0.16, 0.48]) {
      ctx.beginPath();
      ctx.moveTo(0, h * (yOff + 0.14));
      ctx.lineTo(w, h * yOff);
      ctx.lineTo(w, h * (yOff + 0.06));
      ctx.lineTo(0, h * (yOff + 0.2));
      ctx.closePath();
      ctx.fill();
    }
  } else if (tierId === 'emerald_edge') {
    hasEmissive = true;
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ecfdf5');
    grad.addColorStop(0.14, '#34d399');
    grad.addColorStop(0.36, '#059669');
    grad.addColorStop(0.48, '#065f46');
    grad.addColorStop(0.52, '#a7f3d0');
    grad.addColorStop(0.7, '#10b981');
    grad.addColorStop(0.88, '#34d399');
    grad.addColorStop(1, '#ecfdf5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Chiseled crystalline diamond facets running up the core
    emCtx.fillStyle = '#042f2e';
    emCtx.fillRect(0, 0, w, h);
    const coreGrad = emCtx.createLinearGradient(w * 0.16, 0, w * 0.84, 0);
    coreGrad.addColorStop(0, '#047857');
    coreGrad.addColorStop(0.5, '#6ee7b7');
    coreGrad.addColorStop(1, '#047857');
    emCtx.fillStyle = coreGrad;
    emCtx.fillRect(w * 0.2, h * 0.04, w * 0.6, h * 0.92);

    // Crisp internal crystal fracture planes
    for (let i = 0; i < 12; i++) {
      const cy = h * (0.1 + i * 0.072);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(209,250,229,0.28)' : 'rgba(6,78,59,0.3)';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, cy - 24);
      ctx.lineTo(w * 0.78, cy);
      ctx.lineTo(w * 0.5, cy + 28);
      ctx.lineTo(w * 0.22, cy);
      ctx.closePath();
      ctx.fill();
      emCtx.strokeStyle = 'rgba(236,253,245,0.65)';
      emCtx.lineWidth = 2.5;
      emCtx.stroke();
    }
    // Bright white-emerald center ridge & glowing edges
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(w * 0.482, h * 0.04, w * 0.036, h * 0.92);
    emCtx.fillStyle = '#a7f3d0';
    emCtx.fillRect(0, 0, 14, h);
    emCtx.fillRect(w - 14, 0, 14, h);
    for (let i = 0; i < 28; i++) {
      const x = w * 0.1 + rng() * w * 0.8;
      const y = h * 0.06 + rng() * h * 0.88;
      drawFourPointStar(ctx, x, y, 5 + rng() * 6, 1.8, 'rgba(236,253,245,0.9)');
      drawFourPointStar(emCtx, x, y, 6 + rng() * 7, 2, '#d1fae5');
    }
  } else if (tierId === 'void_greatsword') {
    hasEmissive = true;
    // Deep volcanic-obsidian blade with razor violet bevel edges
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#f3e8ff');
    grad.addColorStop(0.08, '#a855f7');
    grad.addColorStop(0.2, '#231632');
    grad.addColorStop(0.46, '#0b0712');
    grad.addColorStop(0.54, '#130c1f');
    grad.addColorStop(0.8, '#231632');
    grad.addColorStop(0.92, '#a855f7');
    grad.addColorStop(1, '#f3e8ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Chiseled dark stone bevel micro-cracks
    for (let i = 0; i < 22; i++) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
      ctx.lineWidth = 2;
      const cy = h * 0.12 + rng() * h * 0.76;
      const side = rng() > 0.5 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + side * 46, cy);
      ctx.lineTo(w * 0.5 + side * (78 + rng() * 42), cy + (rng() - 0.5) * 44);
      ctx.stroke();
    }

    // Soft outer violet rune aura wash in emissive map
    const drawRune = (cy: number, kind: number) => {
      const renderPath = (target: CanvasRenderingContext2D) => {
        target.beginPath();
        if (kind === 0) {
          target.moveTo(w * 0.5, cy - 32);
          target.lineTo(w * 0.65, cy);
          target.lineTo(w * 0.5, cy + 32);
          target.lineTo(w * 0.35, cy);
          target.closePath();
        } else if (kind === 1) {
          target.moveTo(w * 0.4, cy - 30);
          target.lineTo(w * 0.62, cy - 8);
          target.lineTo(w * 0.38, cy + 14);
          target.lineTo(w * 0.6, cy + 32);
        } else if (kind === 2) {
          target.moveTo(w * 0.5, cy - 34);
          target.lineTo(w * 0.5, cy + 34);
          target.moveTo(w * 0.36, cy - 12);
          target.lineTo(w * 0.64, cy - 12);
          target.moveTo(w * 0.42, cy + 16);
          target.lineTo(w * 0.58, cy + 16);
        } else {
          target.moveTo(w * 0.38, cy - 28);
          target.lineTo(w * 0.5, cy);
          target.lineTo(w * 0.62, cy - 28);
          target.moveTo(w * 0.5, cy);
          target.lineTo(w * 0.5, cy + 30);
        }
      };
      emCtx.lineCap = 'round';
      emCtx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Wide soft violet bloom halo
      emCtx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
      emCtx.lineWidth = 24;
      renderPath(emCtx);
      emCtx.stroke();
      // Crisp neon purple body
      emCtx.strokeStyle = '#d8b4fe';
      emCtx.lineWidth = 11;
      renderPath(emCtx);
      emCtx.stroke();
      // White-hot rune core
      emCtx.strokeStyle = '#faf5ff';
      emCtx.lineWidth = 4.5;
      renderPath(emCtx);
      emCtx.stroke();

      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 13;
      renderPath(ctx);
      ctx.stroke();
      ctx.strokeStyle = '#faf5ff';
      ctx.lineWidth = 5;
      renderPath(ctx);
      ctx.stroke();
    };
    drawRune(h * 0.2, 3);
    drawRune(h * 0.35, 1);
    drawRune(h * 0.5, 2);
    drawRune(h * 0.66, 0);
    drawRune(h * 0.81, 1);

    // Inner rune trench highlight rails
    emCtx.strokeStyle = 'rgba(192,132,252,0.5)';
    emCtx.lineWidth = 4;
    emCtx.beginPath();
    emCtx.moveTo(w * 0.28, h * 0.14);
    emCtx.lineTo(w * 0.28, h * 0.89);
    emCtx.moveTo(w * 0.72, h * 0.14);
    emCtx.lineTo(w * 0.72, h * 0.89);
    emCtx.stroke();

    // Fierce electric purple outer razor bevels
    emCtx.fillStyle = '#c084fc';
    emCtx.fillRect(0, 0, 18, h);
    emCtx.fillRect(w - 18, 0, 18, h);
    emCtx.fillStyle = '#faf5ff';
    emCtx.fillRect(0, 0, 6, h);
    emCtx.fillRect(w - 6, 0, 6, h);
  } else if (tierId === 'sunfire_claymore') {
    hasEmissive = true;
    // Clean forged charred dark-iron/obsidian-basalt metal so the real 3D carved sockets, fuller & fissures stand out sharply!
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#2a0b06');
    grad.addColorStop(0.28, '#4a150b');
    grad.addColorStop(0.58, '#6c2410');
    grad.addColorStop(0.86, '#b45309');
    grad.addColorStop(1, '#fbbf24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle hammered volcanic steel texture grain (no flat duplicate painted diamonds!)
    for (let i = 0; i < 85; i++) {
      const cx = rng() * w;
      const cy = h * (0.06 + rng() * 0.88);
      const rx = 5 + rng() * 18;
      const ry = 6 + rng() * 24;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(146, 64, 14, 0.22)' : 'rgba(28, 8, 4, 0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine vertical forged fuller brushing
    for (let i = 0; i < 54; i++) {
      const sx = rng() * w;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(251, 146, 60, 0.08)' : 'rgba(20, 6, 2, 0.14)';
      ctx.fillRect(sx, 0, 1.5, h);
    }

    // Dark base emissive floor so carved molten inlays & razor edges pop with high contrast
    emCtx.fillStyle = '#1f0602';
    emCtx.fillRect(0, 0, w, h);

    // Incandescent molten gold-orange outer razor bevels & glowing tip chevron
    const tipGlow = emCtx.createLinearGradient(0, h, 0, 0);
    tipGlow.addColorStop(0, '#c2410c');
    tipGlow.addColorStop(0.45, '#f97316');
    tipGlow.addColorStop(0.82, '#fbbf24');
    tipGlow.addColorStop(1, '#fef08a');
    emCtx.fillStyle = tipGlow;
    emCtx.fillRect(0, 0, 26, h);
    emCtx.fillRect(w - 26, 0, 26, h);
    emCtx.fillStyle = '#fef9c3';
    emCtx.fillRect(0, 0, 7, h);
    emCtx.fillRect(w - 7, 0, 7, h);
    emCtx.strokeStyle = '#fde047';
    emCtx.lineWidth = 10;
    emCtx.beginPath();
    emCtx.moveTo(w * 0.5, 4);
    emCtx.lineTo(w * 0.88, h * 0.16);
    emCtx.moveTo(w * 0.5, 4);
    emCtx.lineTo(w * 0.12, h * 0.16);
    emCtx.stroke();

    // Subtle darkened scorch AO + ember glow inside exact 3D carved fuller, diamond sockets & cracks
    const mapU = (u: number) => (u * 0.5 + 0.5) * w;
    const mapV = (v: number) => (1 - v) * h;

    // Carved fuller AO bed
    ctx.strokeStyle = 'rgba(14, 3, 1, 0.72)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, mapV(0.08));
    ctx.lineTo(w * 0.5, mapV(0.82));
    ctx.stroke();
    emCtx.strokeStyle = '#9a3412';
    emCtx.lineWidth = 12;
    emCtx.beginPath();
    emCtx.moveTo(w * 0.5, mapV(0.08));
    emCtx.lineTo(w * 0.5, mapV(0.82));
    emCtx.stroke();

    // Carved diamond socket scorched AO beds (aligned 1:1 with SUNFIRE_DIAMOND_SPECS!)
    for (const d of SUNFIRE_DIAMOND_SPECS) {
      const cx = w * 0.5;
      const cy = mapV(d.v);
      const rx = d.halfU * w * 0.52;
      const ry = d.halfV * h;
      for (const [target, fill, stroke, lw] of [
        [ctx, '#260802', '#180401', 10],
        [emCtx, '#b45309', '#7c2d12', 8],
      ] as const) {
        target.beginPath();
        target.moveTo(cx, cy - ry);
        target.lineTo(cx + rx, cy);
        target.lineTo(cx, cy + ry);
        target.lineTo(cx - rx, cy);
        target.closePath();
        target.fillStyle = fill;
        target.fill();
        target.strokeStyle = stroke;
        target.lineWidth = lw;
        target.stroke();
      }
    }

    // Carved crack channel scorched AO + soft inner ember glow (aligned 1:1 with SUNFIRE_CARVING_CRACKS!)
    for (const crack of SUNFIRE_CARVING_CRACKS) {
      for (const [target, col, lw] of [
        [ctx, 'rgba(18, 4, 1, 0.78)', 10],
        [emCtx, 'rgba(234, 88, 12, 0.78)', 8],
        [emCtx, '#fb923c', 3.5],
      ] as const) {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        target.beginPath();
        crack.forEach(([u, v], idx) => {
          const px = mapU(u);
          const py = mapV(v);
          if (idx === 0) target.moveTo(px, py);
          else target.lineTo(px, py);
        });
        target.stroke();
      }
    }
  } else {
    // cosmic_harbinger: Ultra-rich deep space galaxy nebula + glowing starlit constellation + cyan edge bevels
    hasEmissive = true;
    const bg = ctx.createLinearGradient(0, h, w, 0);
    bg.addColorStop(0, '#0f0c29');
    bg.addColorStop(0.28, '#302b63');
    bg.addColorStop(0.54, '#1e3a8a');
    bg.addColorStop(0.8, '#0284c7');
    bg.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    emCtx.fillStyle = '#09091f';
    emCtx.fillRect(0, 0, w, h);

    // Swirling layered magenta-violet-cyan nebula clouds
    for (const [nx, ny, r, col] of [
      [w * 0.3, h * 0.78, 120, 'rgba(192, 132, 252, 0.62)'],
      [w * 0.7, h * 0.58, 135, 'rgba(236, 72, 153, 0.48)'],
      [w * 0.35, h * 0.38, 140, 'rgba(56, 189, 248, 0.68)'],
      [w * 0.62, h * 0.16, 115, 'rgba(165, 243, 252, 0.85)'],
    ] as const) {
      const rg = ctx.createRadialGradient(nx, ny, 8, nx, ny, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
      emCtx.fillStyle = rg;
      emCtx.fillRect(0, 0, w, h);
    }

    // Intricate celestial constellation network
    const pts: Array<[number, number]> = [
      [w * 0.5, h * 0.08],
      [w * 0.31, h * 0.2],
      [w * 0.68, h * 0.28],
      [w * 0.42, h * 0.43],
      [w * 0.66, h * 0.55],
      [w * 0.34, h * 0.67],
      [w * 0.58, h * 0.79],
      [w * 0.48, h * 0.91],
    ];
    for (const target of [ctx, emCtx]) {
      target.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      target.lineWidth = 4;
      target.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? target.moveTo(px, py) : target.lineTo(px, py)));
      target.stroke();
      // Secondary branch line
      target.lineWidth = 2.5;
      target.beginPath();
      target.moveTo(pts[1][0], pts[1][1]);
      target.lineTo(pts[3][0], pts[3][1]);
      target.lineTo(pts[5][0], pts[5][1]);
      target.stroke();

      for (const [px, py] of pts) {
        drawFourPointStar(target, px, py, 14, 3.5, '#ffffff');
      }
    }
    // Starfield dust & micro-twinkles
    for (let i = 0; i < 110; i++) {
      const sx = rng() * w;
      const sy = rng() * h;
      const r = 1.4 + rng() * 3.4;
      if (rng() > 0.84) {
        drawFourPointStar(ctx, sx, sy, r * 3.2, r * 0.8, '#ffffff');
        drawFourPointStar(emCtx, sx, sy, r * 3.5, r * 0.9, '#e0f2fe');
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, sy, r, r);
        emCtx.fillStyle = rng() > 0.5 ? '#e0f2fe' : '#f5d0fe';
        emCtx.fillRect(sx, sy, r, r);
      }
    }
    // Luminous crystalline icy-blue & white blade edges
    emCtx.fillStyle = '#67e8f9';
    emCtx.fillRect(0, 0, 18, h);
    emCtx.fillRect(w - 18, 0, 18, h);
    emCtx.fillStyle = '#ffffff';
    emCtx.fillRect(0, 0, 6, h);
    emCtx.fillRect(w - 6, 0, 6, h);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  let emissiveMap: THREE.CanvasTexture | null = null;
  if (hasEmissive) {
    emissiveMap = new THREE.CanvasTexture(emCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAnisotropy;
  }
  return { map, emissiveMap };
}

/** Smoothly curved UVs helper for custom procedural shapes. */
function normalizeShapeUVs(geo: THREE.BufferGeometry, w: number, h: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, px / Math.max(0.001, w) + 0.5, py / Math.max(0.001, h));
  }
  uv.needsUpdate = true;
}

/** Creates a fierce, multi-tongue jagged fire texture for Sunfire Claymore. */
function createFlameSheetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);

  // Outer crimson-orange roaring flame silhouette with 5 licking tongues
  const outer = ctx.createLinearGradient(0, 512, 0, 0);
  outer.addColorStop(0, 'rgba(255, 214, 102, 0.95)');
  outer.addColorStop(0.25, 'rgba(249, 115, 22, 0.88)');
  outer.addColorStop(0.62, 'rgba(234, 88, 12, 0.56)');
  outer.addColorStop(0.88, 'rgba(185, 28, 28, 0.25)');
  outer.addColorStop(1, 'rgba(185, 28, 28, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.moveTo(128, 508);
  ctx.quadraticCurveTo(32, 468, 22, 378);
  ctx.quadraticCurveTo(46, 398, 54, 344);
  ctx.quadraticCurveTo(8, 290, 36, 216);
  ctx.quadraticCurveTo(64, 254, 78, 180);
  ctx.quadraticCurveTo(56, 128, 96, 52);
  ctx.quadraticCurveTo(116, 110, 128, 18);
  ctx.quadraticCurveTo(148, 104, 166, 62);
  ctx.quadraticCurveTo(204, 134, 178, 198);
  ctx.quadraticCurveTo(212, 238, 228, 196);
  ctx.quadraticCurveTo(246, 292, 202, 356);
  ctx.quadraticCurveTo(222, 382, 234, 368);
  ctx.quadraticCurveTo(224, 466, 128, 508);
  ctx.closePath();
  ctx.fill();

  // Inner bright solar yellow-white core flame
  const inner = ctx.createLinearGradient(0, 500, 0, 100);
  inner.addColorStop(0, 'rgba(255, 253, 224, 0.96)');
  inner.addColorStop(0.4, 'rgba(253, 224, 71, 0.78)');
  inner.addColorStop(0.85, 'rgba(251, 146, 60, 0.22)');
  inner.addColorStop(1, 'rgba(251, 146, 60, 0.0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.moveTo(128, 496);
  ctx.quadraticCurveTo(66, 444, 70, 356);
  ctx.quadraticCurveTo(96, 368, 106, 266);
  ctx.quadraticCurveTo(118, 292, 128, 128);
  ctx.quadraticCurveTo(142, 262, 154, 240);
  ctx.quadraticCurveTo(166, 338, 184, 352);
  ctx.quadraticCurveTo(188, 442, 128, 496);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a soft radial-elliptical glow texture with clean zero-alpha edges (no visible box borders). */
export function createSoftAuraTexture(coreRgba: string, midRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);
  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(0.5, 1.0);
  const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 238);
  g.addColorStop(0, coreRgba);
  g.addColorStop(0.45, midRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a tactile spiral diamond-wrapped leather grip texture. */
export function createLeatherGripTexture(baseHex: string, darkHex: string, stitchHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = darkHex;
  ctx.lineWidth = 6;
  for (let y = -128; y < 384; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y + 64);
    ctx.moveTo(128, y);
    ctx.lineTo(0, y + 64);
    ctx.stroke();
  }
  ctx.strokeStyle = stitchHex;
  ctx.lineWidth = 1.6;
  for (let y = -128; y < 384; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(128, y + 67);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Creates glowing molten webbing for Sunfire Claymore's dragon wings. */
function createDragonWingFireTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rg = ctx.createRadialGradient(36, 175, 16, 128, 128, 210);
  rg.addColorStop(0, '#fffbeb');
  rg.addColorStop(0.28, '#fde047');
  rg.addColorStop(0.62, '#f97316');
  rg.addColorStop(0.88, '#c2410c');
  rg.addColorStop(1, '#7c2d12');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle ember vein arcs fanning outward
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(20, 200);
    ctx.quadraticCurveTo(100, 140 - i * 16, 240, 40 + i * 32);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a rich sapphire-to-cyan-to-white crystal facet texture for Cosmic Harbinger starburst shards. */
function createCosmicCrystalTexture(darkHex: string, midHex: string, tipHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, darkHex);
  g.addColorStop(0.42, midHex);
  g.addColorStop(0.82, '#e0f2fe');
  g.addColorStop(1, tipHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  // Hard diamond center specular line
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(29, 0, 6, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a swirling dark-nebula planet core texture for Cosmic Harbinger's astrolabe guard. */
export function createCosmicPlanetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#0f172a');
  g.addColorStop(0.28, '#1e3a8a');
  g.addColorStop(0.5, '#38bdf8');
  g.addColorStop(0.72, '#6d28d9');
  g.addColorStop(1, '#0c0a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  // Equatorial gas bands
  for (const [y, h, col] of [
    [34, 12, 'rgba(103,232,249,0.55)'],
    [58, 16, 'rgba(224,242,254,0.65)'],
    [82, 10, 'rgba(192,132,252,0.5)'],
  ] as const) {
    ctx.fillStyle = col;
    ctx.fillRect(0, y, 256, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a dramatic sweeping stardust galaxy ribbon arc for Cosmic Harbinger. */
export function createCosmicSwirlArcTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);
  // Smoothly tapered sweeping galaxy stardust ribbon (dissolves cleanly into fine stars inside canvas bounds!)
  ctx.lineCap = 'round';
  const steps = 48;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const env = Math.sin(t0 * Math.PI); // 0 at both ends -> zero hard clipped blob!
    const px0 = 128 + Math.sin(t0 * Math.PI * 1.9 - 0.8) * 68;
    const py0 = 438 - t0 * 356;
    const px1 = 128 + Math.sin(t1 * Math.PI * 1.9 - 0.8) * 68;
    const py1 = 438 - t1 * 356;
    const r = Math.round(56 + t0 * 168);
    const gr = Math.round(189 - t0 * 60 + Math.sin(t0 * Math.PI) * 35);
    const b = 252;
    ctx.strokeStyle = `rgba(${r},${gr},${b},${(0.72 * env).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, 32 * env);
    ctx.beginPath();
    ctx.moveTo(px0, py0);
    ctx.lineTo(px1, py1);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255,255,255,${(0.85 * env * env).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, 7 * env);
    ctx.beginPath();
    ctx.moveTo(px0, py0);
    ctx.lineTo(px1, py1);
    ctx.stroke();
  }

  const rng = seededRand(9001);
  for (let i = 0; i < 65; i++) {
    const t = 0.06 + rng() * 0.88;
    const env = Math.sin(t * Math.PI);
    const px = 128 + Math.sin(t * Math.PI * 1.9 - 0.8) * 68 + (rng() - 0.5) * 38 * env;
    const py = 438 - t * 356 + (rng() - 0.5) * 24;
    const r = 1.2 + rng() * 2.8 * (0.4 + env * 0.6);
    if (rng() > 0.82) {
      drawFourPointStar(ctx, px, py, r * 3.1, r * 0.75, `rgba(255,255,255,${(0.9 * env).toFixed(3)})`);
    } else {
      ctx.fillStyle = `rgba(255,255,255,${(0.92 * env).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface RobloxSwordMeshHandle {
  group: THREE.Group;
  spec: RobloxSwordSpec;
  update: (dt: number, elapsedTime: number) => void;
  dispose: () => void;
}

/**
 * Builds one ultra-detailed, sculpted, game-ready 3D Roblox Sword centered at its grip origin (0,0,0)
 * pointing up along +Y, matching the user's 6-tier reference artwork.
 */
export function createRobloxSwordMesh(
  tierId: RobloxSwordTierId,
  maxAnisotropy: number,
  enableParticles = true,
): RobloxSwordMeshHandle {
  const spec = ROBLOX_SWORD_MAP[tierId];
  const group = new THREE.Group();
  group.name = `RobloxSword_${tierId}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const { map: bladeMap, emissiveMap: bladeEmissive } = createBladeTextures(tierId, maxAnisotropy);
  texs.push(bladeMap);
  if (bladeEmissive) texs.push(bladeEmissive);

  const bladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bladeMap,
      roughness: tierId === 'rusty_sword' ? 0.68 : tierId === 'steel_blade' ? 0.2 : 0.22,
      metalness: tierId === 'emerald_edge' ? 0.35 : tierId === 'rusty_sword' ? 0.58 : 0.76,
      emissive: bladeEmissive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      ...(bladeEmissive ? { emissiveMap: bladeEmissive } : {}),
      emissiveIntensity:
        tierId === 'cosmic_harbinger'
          ? 1.15
          : tierId === 'sunfire_claymore'
            ? 1.38
            : tierId === 'void_greatsword'
              ? 1.28
              : tierId === 'emerald_edge'
                ? 0.92
                : 0,
    }),
  );

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.22, metalness: 0.88 }),
  );
  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x62564e, roughness: 0.66, metalness: 0.6 }),
  );
  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e162a, roughness: 0.34, metalness: 0.7 }),
  );
  const silverRimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.2, metalness: 0.88 }),
  );

  const guardY = spec.gripHeight * 0.52;

  // --- Ergonomically Curved Oval Grip with Tactile Leather + Continuous Spiral Wrap ---
  const gripPalette: Record<RobloxSwordTierId, [string, string, string]> = {
    rusty_sword: ['#523726', '#2e1d13', 'rgba(148,118,98,0.4)'],
    steel_blade: ['#1e40af', '#0f2559', 'rgba(147,197,253,0.42)'],
    emerald_edge: ['#5c3a21', '#2e1b0d', 'rgba(167,243,208,0.35)'],
    void_greatsword: ['#4c1d95', '#250b4d', 'rgba(216,180,254,0.42)'],
    sunfire_claymore: ['#7c2d12', '#3a1106', 'rgba(253,224,71,0.45)'],
    cosmic_harbinger: ['#312e81', '#17153d', 'rgba(103,232,249,0.45)'],
  };
  const [gBase, gDark, gStitch] = gripPalette[tierId];
  const gripTex = createLeatherGripTexture(gBase, gDark, gStitch);
  texs.push(gripTex);
  const gripMat = trackMat(
    new THREE.MeshStandardMaterial({ map: gripTex, roughness: 0.72, metalness: 0.14 }),
  );
  const trimMetalMat =
    tierId === 'rusty_sword'
      ? ironMat
      : tierId === 'cosmic_harbinger'
        ? silverRimMat
        : goldMat;
  const gripBendZ = tierId === 'rusty_sword' ? 0.01 : 0;
  const gripBaseR = tierId === 'cosmic_harbinger' ? 0.048 : tierId === 'sunfire_claymore' ? 0.047 : 0.044;
  const grip = new THREE.Mesh(
    trackGeo(
      createCurvedGripGeometry(spec.gripHeight, gripBaseR, {
        ovalX: 1.18,
        ovalZ: 0.84,
        bendZ: gripBendZ,
        radialSegs: 20,
        heightSegs: 24,
      }),
    ),
    gripMat,
  );
  grip.castShadow = true;
  group.add(grip);

  // Continuous double-helix 3D curved wrap hugging the sculpted oval grip surface seamlessly
  const wrapTurns = Math.max(3, Math.round(spec.gripHeight * 9.5));
  const wrapA = new THREE.Mesh(
    trackGeo(
      createSpiralWrapGeometry(spec.gripHeight, gripBaseR, wrapTurns, 0.0072, {
        ovalX: 1.18,
        ovalZ: 0.84,
        phase: 0,
        bendZ: gripBendZ,
      }),
    ),
    trimMetalMat,
  );
  wrapA.castShadow = true;
  group.add(wrapA);
  if (tierId !== 'rusty_sword') {
    const wrapB = new THREE.Mesh(
      trackGeo(
        createSpiralWrapGeometry(spec.gripHeight, gripBaseR, wrapTurns, 0.0055, {
          ovalX: 1.18,
          ovalZ: 0.84,
          phase: Math.PI,
          bendZ: gripBendZ,
        }),
      ),
      tierId === 'void_greatsword' ? obsidianMat : trimMetalMat,
    );
    group.add(wrapB);
  }

  // Curved beveled ferrule collars seating grip cleanly into guard & pommel
  const topCollar = new THREE.Mesh(
    trackGeo(createCurvedCollarGeometry(gripBaseR * 1.18, gripBaseR * 0.9, gripBaseR * 1.48, gripBaseR * 1.12, 0.064, 0.24)),
    trimMetalMat,
  );
  topCollar.position.y = spec.gripHeight * 0.455;
  const botCollar = new THREE.Mesh(
    trackGeo(createCurvedCollarGeometry(gripBaseR * 1.44, gripBaseR * 1.08, gripBaseR * 1.16, gripBaseR * 0.9, 0.056, 0.22)),
    trimMetalMat,
  );
  botCollar.position.y = -spec.gripHeight * 0.455;
  group.add(topCollar, botCollar);

  // --- Sculpted Curved Pommel ---
  const pommelY = -spec.gripHeight * 0.54;
  if (tierId === 'rusty_sword' || tierId === 'steel_blade') {
    const pMat = tierId === 'rusty_sword' ? ironMat : goldMat;
    const pWheel = new THREE.Mesh(
      trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.001, -0.072),
            new THREE.Vector2(0.036, -0.064),
            new THREE.Vector2(0.072, -0.028),
            new THREE.Vector2(0.08, 0.0),
            new THREE.Vector2(0.07, 0.032),
            new THREE.Vector2(0.044, 0.058),
            new THREE.Vector2(0.001, 0.068),
          ],
          20,
        ),
      ),
      pMat,
    );
    pWheel.scale.set(1.04, 1.0, 0.78);
    pWheel.position.y = pommelY - 0.01;
    const rimTorus = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.078, 0.011, 10, 22)),
      tierId === 'rusty_sword' ? ironMat : silverRimMat,
    );
    rimTorus.scale.set(1.0, 0.94, 1.0);
    rimTorus.position.y = pommelY - 0.01;
    const peen = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 10, 10)), silverRimMat);
    peen.position.y = pommelY - 0.084;
    group.add(pWheel, rimTorus, peen);
  } else {
    const gemColor =
      tierId === 'emerald_edge'
        ? 0x34d399
        : tierId === 'void_greatsword'
          ? 0xc084fc
          : tierId === 'sunfire_claymore'
            ? 0xfbbf24
            : 0x67e8f9;
    const gemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: gemColor,
        emissive: gemColor,
        emissiveIntensity: 1.18,
        roughness: 0.08,
        metalness: 0.28,
      }),
    );
    const housingMat =
      tierId === 'void_greatsword'
        ? obsidianMat
        : tierId === 'cosmic_harbinger'
          ? silverRimMat
          : goldMat;
    const gem = new THREE.Mesh(
      trackGeo(createSculptedGemGeometry(0.076, 0.118, 0.064, 12)),
      gemMat,
    );
    gem.position.y = pommelY - 0.055;
    group.add(gem);
    // 4 curved sculpted claw petals cradling the pommel crystal seamlessly
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const clawGeo = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(dx * 0.042, pommelY + 0.045, dz * 0.036),
            new THREE.Vector3(dx * 0.094, pommelY - 0.02, dz * 0.082),
            new THREE.Vector3(dx * 0.07, pommelY - 0.11, dz * 0.058),
            new THREE.Vector3(0, pommelY - 0.175, 0),
          ],
          (t) => 0.017 * (1 - 0.68 * t) + 0.004 * Math.sin(t * Math.PI),
          { tubularSegs: 16, radialSegs: 8 },
        ),
      );
      group.add(new THREE.Mesh(clawGeo, housingMat));
    }
  }

  // --- Fully Curved Parametric Razor-Tapered 3D Blade ---
  const bladeStyle: SwordBladeStyle =
    tierId === 'rusty_sword'
      ? 'rusty'
      : tierId === 'steel_blade'
        ? 'steel'
        : tierId === 'emerald_edge'
          ? 'emerald'
          : tierId === 'void_greatsword'
            ? 'void'
            : tierId === 'sunfire_claymore'
              ? 'sunfire'
              : 'cosmic';
  const bladeMaxHalfZ = Math.max(0.028, spec.bladeDepth * 0.64);
  const bladeGeo = trackGeo(
    createCurvedSwordBladeGeometry(bladeStyle, spec.bladeWidth, spec.bladeHeight, bladeMaxHalfZ, {
      uSegs: tierId === 'sunfire_claymore' ? 44 : 22,
      vSegs: tierId === 'sunfire_claymore' ? 120 : 60,
      edgeHalfZ: 0.0018,
    }),
  );

  const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
  bladeMesh.position.y = guardY + (tierId === 'cosmic_harbinger' ? 0.28 : 0.03);
  bladeMesh.castShadow = true;
  group.add(bladeMesh);

  // Dynamic animated sub-parts
  let orbitRing: THREE.Mesh | null = null;
  let planetCore: THREE.Mesh | null = null;
  const galaxyRibbons: Array<{ mesh: THREE.Mesh; speed: number; phase: number }> = [];
  const flameMeshes: Array<{ mesh: THREE.Mesh; baseScaleY: number; phase: number }> = [];
  const twinkleStars: Array<{ mesh: THREE.Mesh; baseScale: number; phase: number }> = [];

  // Helper to tag soft additive backdrop glow cards so GLB mesh export outputs pure clean 3D geometry
  const markAsScreenAura = (obj: THREE.Object3D): THREE.Object3D => {
    obj.userData.isScreenAura = true;
    return obj;
  };

  // --- Tier-Specific Fully Curved 3D Crossguards, Wings, Sculpted Heads & Exportable 3D VFX ---
  if (tierId === 'rusty_sword') {
    const barShape = new THREE.Shape();
    barShape.moveTo(-0.26, 0.022);
    barShape.bezierCurveTo(-0.14, 0.056, -0.04, 0.068, 0, 0.072);
    barShape.bezierCurveTo(0.04, 0.068, 0.14, 0.056, 0.26, 0.022);
    barShape.bezierCurveTo(0.28, -0.005, 0.27, -0.032, 0.24, -0.038);
    barShape.bezierCurveTo(0.12, -0.02, 0.04, -0.058, 0, -0.064);
    barShape.bezierCurveTo(-0.04, -0.058, -0.12, -0.02, -0.24, -0.038);
    barShape.bezierCurveTo(-0.27, -0.032, -0.28, -0.005, -0.26, 0.022);
    barShape.closePath();
    const barGeo = trackGeo(
      createSculptedCurvedGuardGeometry(barShape, {
        maxHalfZ: 0.052,
        edgeHalfZ: 0.01,
        bevelWidth: 0.045,
        zBend: (x) => -Math.pow(x / 0.26, 2) * 0.035,
      }),
    );
    const bar = new THREE.Mesh(barGeo, ironMat);
    bar.position.y = guardY + 0.008;
    group.add(bar);
    // Curved weathered rain-guard collar embracing the base of the blade
    const rainCollar = new THREE.Mesh(
      trackGeo(createCurvedCollarGeometry(spec.bladeWidth * 0.56, bladeMaxHalfZ * 1.48, spec.bladeWidth * 0.44, bladeMaxHalfZ * 1.18, 0.068, 0.24)),
      ironMat,
    );
    rainCollar.position.y = guardY + 0.052;
    group.add(rainCollar);
  } else if (tierId === 'steel_blade') {
    // Graceful S-curved arched gold crossguard with rounded finial knobs
    for (const side of [-1, 1]) {
      const qGeo = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(0, guardY + 0.015, 0),
            new THREE.Vector3(side * 0.11, guardY - 0.012, -0.014),
            new THREE.Vector3(side * 0.23, guardY + 0.036, -0.038),
            new THREE.Vector3(side * 0.3, guardY + 0.088, -0.052),
          ],
          (t) => 0.046 * (1 - 0.42 * t) + 0.018 * Math.exp(-Math.pow((t - 1) / 0.14, 2)),
          { tubularSegs: 24, radialSegs: 12 },
        ),
      );
      group.add(new THREE.Mesh(qGeo, goldMat));
      const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 14, 12)), silverRimMat);
      finial.position.set(side * 0.3, guardY + 0.088, -0.052);
      group.add(finial);
    }
    const centerShield = new THREE.Mesh(
      trackGeo(createSculptedGemGeometry(0.088, 0.072, 0.068, 12)),
      goldMat,
    );
    centerShield.position.set(0, guardY + 0.016, 0);
    const rainCollar = new THREE.Mesh(
      trackGeo(createCurvedCollarGeometry(spec.bladeWidth * 0.56, bladeMaxHalfZ * 1.48, spec.bladeWidth * 0.45, bladeMaxHalfZ * 1.15, 0.074, 0.24)),
      silverRimMat,
    );
    rainCollar.position.y = guardY + 0.064;
    for (const zSign of [-1, 1]) {
      const pin = new THREE.Mesh(
        trackGeo(createSculptedGemGeometry(0.028, 0.042, 0.024, 10)),
        silverRimMat,
      );
      pin.position.set(0, guardY + 0.016, zSign * 0.058);
      group.add(pin);
    }
    group.add(centerShield, rainCollar);
  } else if (tierId === 'emerald_edge') {
    const emGemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6ee7b7,
        emissive: 0x10b981,
        emissiveIntensity: 1.25,
        roughness: 0.08,
        metalness: 0.35,
      }),
    );
    // Swept 3D arched ornate botanical gold crossguard (curves gracefully backward in 3D!)
    const gShape = new THREE.Shape();
    gShape.moveTo(0, 0.25);
    gShape.bezierCurveTo(0.045, 0.14, 0.095, 0.078, 0.17, 0.06);
    gShape.bezierCurveTo(0.26, 0.04, 0.34, 0.075, 0.39, 0.115);
    gShape.bezierCurveTo(0.425, 0.065, 0.415, -0.02, 0.35, -0.058);
    gShape.bezierCurveTo(0.24, -0.08, 0.14, -0.028, 0, -0.1);
    gShape.bezierCurveTo(-0.14, -0.028, -0.24, -0.08, -0.35, -0.058);
    gShape.bezierCurveTo(-0.415, -0.02, -0.425, 0.065, -0.39, 0.115);
    gShape.bezierCurveTo(-0.34, 0.075, -0.26, 0.04, -0.17, 0.06);
    gShape.bezierCurveTo(-0.095, 0.078, -0.045, 0.14, 0, 0.25);
    gShape.closePath();
    const gGeo = trackGeo(
      createSculptedCurvedGuardGeometry(gShape, {
        maxHalfZ: 0.062,
        edgeHalfZ: 0.008,
        bevelWidth: 0.058,
        zBend: (x) => -Math.pow(x / 0.38, 2) * 0.068,
      }),
    );
    const guard = new THREE.Mesh(gGeo, goldMat);
    guard.position.y = guardY;
    group.add(guard);

    // Sweeping curved botanical gold tendril scrolls framing the base of the emerald leaf blade
    for (const side of [-1, 1]) {
      const scrollGeo = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(side * 0.16, guardY + 0.045, -0.015),
            new THREE.Vector3(side * 0.25, guardY + 0.135, -0.032),
            new THREE.Vector3(side * 0.22, guardY + 0.24, -0.026),
            new THREE.Vector3(side * 0.14, guardY + 0.305, -0.008),
          ],
          (t) => 0.019 * (1 - 0.58 * t) + 0.005 * Math.sin(t * Math.PI),
          { tubularSegs: 20, radialSegs: 10 },
        ),
      );
      group.add(new THREE.Mesh(scrollGeo, goldMat));
    }

    // Flush curved gold spine fillet running smoothly up the curved blade center
    for (const zSign of [-1, 1]) {
      const spinePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const v = 0.05 + (i / 10) * 0.52;
        const surfZ = evaluateSwordCrossSectionZ(0, v, bladeMaxHalfZ, 'diamond_crystal', 0.0018);
        spinePts.push(new THREE.Vector3(0, guardY + 0.03 + v * spec.bladeHeight, zSign * (surfZ + 0.003)));
      }
      const spineGeo = trackGeo(
        createCurvedTaperedTubeGeometry(spinePts, (t) => 0.014 * (1 - 0.72 * t), { tubularSegs: 18, radialSegs: 8 }),
      );
      group.add(new THREE.Mesh(spineGeo, goldMat));
    }

    // Smooth curved multi-faceted emerald cabochons nestled in curved gold cradles
    for (const [gx, gy, gz, gs] of [
      [0, guardY + 0.026, 0, 0.088],
      [0.32, guardY + 0.02, -0.048, 0.064],
      [-0.32, guardY + 0.02, -0.048, 0.064],
    ]) {
      const bezel = new THREE.Mesh(
        trackGeo(createSculptedGemGeometry(gs * 1.12, gs * 1.32, gs * 0.76, 12)),
        goldMat,
      );
      bezel.position.set(gx, gy, gz);
      group.add(bezel);
      for (const zSign of [-1, 1]) {
        const gem = new THREE.Mesh(
          trackGeo(createSculptedGemGeometry(gs * 0.82, gs * 1.12, gs * 0.54, 12)),
          emGemMat,
        );
        gem.position.set(gx, gy, gz + zSign * 0.042);
        group.add(gem);
      }
    }

    const emAuraTex = createSoftAuraTexture('rgba(167, 243, 208, 0.52)', 'rgba(16, 185, 129, 0.22)');
    texs.push(emAuraTex);
    const emAura = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.95, 2.2)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: emAuraTex,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    emAura.position.set(0, guardY + 0.9, -0.06);
    emAura.renderOrder = 6;
    group.add(markAsScreenAura(emAura));
  } else if (tierId === 'void_greatsword') {
    const violetGlow = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf3e8ff,
        emissive: 0xa855f7,
        emissiveIntensity: 1.9,
        roughness: 0.1,
      }),
    );
    const socketMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x090510, roughness: 0.92, metalness: 0.08 }),
    );
    const wingVeinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0x7e22ce,
        emissiveIntensity: 1.38,
        roughness: 0.14,
      }),
    );

    // Swept 3D curved obsidian demon-bat wings (zero flat slabs!)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.06, 0.07);
    wingShape.bezierCurveTo(0.22, 0.14, 0.42, 0.24, 0.64, 0.34);
    wingShape.bezierCurveTo(0.56, 0.22, 0.5, 0.16, 0.59, 0.03);
    wingShape.bezierCurveTo(0.46, 0.01, 0.41, -0.03, 0.47, -0.15);
    wingShape.bezierCurveTo(0.32, -0.07, 0.2, -0.09, 0.06, -0.11);
    wingShape.closePath();
    const wingBend = (x: number) => -Math.pow(x / 0.6, 1.55) * 0.13;
    const wingGeo = trackGeo(
      createSculptedCurvedGuardGeometry(wingShape, {
        maxHalfZ: 0.056,
        edgeHalfZ: 0.004,
        bevelWidth: 0.062,
        zBend: wingBend,
      }),
    );

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, obsidianMat);
      wing.position.set(0, guardY + 0.05, 0);
      wing.scale.x = side;
      group.add(wing);

      // Curved organic glowing violet wing-finger energy veins curving flush along wing arc
      const ribCurves: Array<ReadonlyArray<readonly [number, number]>> = [
        [
          [0.09, 0.06],
          [0.28, 0.15],
          [0.45, 0.23],
          [0.57, 0.29],
        ],
        [
          [0.1, 0.01],
          [0.26, 0.03],
          [0.42, 0.03],
          [0.53, 0.03],
        ],
        [
          [0.09, -0.04],
          [0.22, -0.05],
          [0.34, -0.07],
          [0.42, -0.11],
        ],
      ];
      for (const pts2 of ribCurves) {
        const curvePts = pts2.map(
          ([x, y]) => new THREE.Vector3(side * x, guardY + 0.05 + y, wingBend(x)),
        );
        for (const zSign of [-1, 1]) {
          const ribPts = curvePts.map((p, idx) =>
            p.clone().add(new THREE.Vector3(0, 0, zSign * (0.062 - idx * 0.008))),
          );
          const ribGeo = trackGeo(
            createCurvedTaperedTubeGeometry(ribPts, (t) => 0.014 * (1 - 0.56 * t), { tubularSegs: 16, radialSegs: 8 }),
          );
          group.add(new THREE.Mesh(ribGeo, wingVeinMat));
        }
      }

      // Swept curved silver demon ram-horns arching upward off the skull temples & wing crests
      const hornGeo = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(side * 0.1, guardY + 0.125, 0.015),
            new THREE.Vector3(side * 0.28, guardY + 0.285, -0.028),
            new THREE.Vector3(side * 0.49, guardY + 0.37, -0.092),
            new THREE.Vector3(side * 0.67, guardY + 0.355, -0.145),
          ],
          (t) => 0.04 * (1 - 0.86 * t) + 0.008 * Math.sin(t * Math.PI),
          { tubularSegs: 24, radialSegs: 10 },
        ),
      );
      group.add(new THREE.Mesh(hornGeo, silverRimMat));
    }

    // Twin flanking curved violet rail veins running along the sides of the rune channel (never slicing through runes!)
    for (const xSide of [-1, 1]) {
      for (const zSign of [-1, 1]) {
        const railPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 14; i++) {
          const v = 0.06 + (i / 14) * 0.68;
          const u = xSide * 0.38;
          const surfZ = evaluateSwordCrossSectionZ(u, v, bladeMaxHalfZ, 'obsidian_bevel', 0.0018);
          const hw = spec.bladeWidth * 0.5 * (0.86 + 0.2 * Math.sin(v * Math.PI * 0.88));
          railPts.push(new THREE.Vector3(u * hw, guardY + 0.03 + v * spec.bladeHeight, zSign * (surfZ + 0.004)));
        }
        group.add(
          new THREE.Mesh(
            trackGeo(
              createCurvedTaperedTubeGeometry(railPts, (t) => 0.0085 * (1 - 0.55 * t), { tubularSegs: 20, radialSegs: 8 }),
            ),
            wingVeinMat,
          ),
        );
      }
    }

    // Fully sculpted curved demon skull (ZERO BoxGeometry or rbox!)
    const craniumGeo = trackGeo(new THREE.SphereGeometry(0.148, 22, 18));
    const cPos = craniumGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      let px = cPos.getX(i);
      let py = cPos.getY(i);
      let pz = cPos.getZ(i);
      // Taper lower jaw & sculpt subtle cheekbones + arched dome brow
      if (py < 0) {
        const f = Math.min(1, -py / 0.148);
        px *= 1 - 0.34 * f;
        pz *= 1 - 0.18 * f;
      }
      const cheek = Math.exp(-Math.pow((py + 0.025) / 0.045, 2)) * (Math.abs(px) / 0.148) * 0.022;
      cPos.setXYZ(i, px * 1.06 + Math.sign(px) * cheek, py * 1.06, pz * 0.92);
    }
    craniumGeo.computeVertexNormals();
    const cranium = new THREE.Mesh(craniumGeo, silverRimMat);
    cranium.position.set(0, guardY + 0.075, 0);
    group.add(cranium);

    const jawGeo = trackGeo(
      createSculptedGemGeometry(0.088, 0.078, 0.082, 14),
    );
    const jaw = new THREE.Mesh(jawGeo, obsidianMat);
    jaw.position.set(0, guardY - 0.035, 0);
    group.add(jaw);

    for (const zSign of [-1, 1]) {
      for (const xSign of [-1, 1]) {
        // Bold curved menacing brow ridge arching proud over blazing violet eyes
        const browGeo = trackGeo(
          createCurvedTaperedTubeGeometry(
            [
              new THREE.Vector3(0, guardY + 0.114, zSign * 0.149),
              new THREE.Vector3(xSign * 0.062, guardY + 0.133, zSign * 0.153),
              new THREE.Vector3(xSign * 0.116, guardY + 0.105, zSign * 0.114),
            ],
            (t) => 0.02 * (1 - 0.3 * t),
            { tubularSegs: 14, radialSegs: 8 },
          ),
        );
        group.add(new THREE.Mesh(browGeo, obsidianMat));

        // Recessed dark curved orbital socket + proud fierce blazing almond violet eye
        const sock = new THREE.Mesh(trackGeo(createSculptedGemGeometry(0.048, 0.035, 0.024, 12)), socketMat);
        sock.position.set(xSign * 0.056, guardY + 0.08, zSign * 0.136);
        sock.rotation.z = xSign * 0.32;
        const eye = new THREE.Mesh(trackGeo(createSculptedGemGeometry(0.037, 0.021, 0.021, 12)), violetGlow);
        eye.position.set(xSign * 0.056, guardY + 0.081, zSign * 0.156);
        eye.rotation.z = xSign * 0.34;
        // Curved sharp fang
        const fangGeo = trackGeo(
          createCurvedTaperedTubeGeometry(
            [
              new THREE.Vector3(xSign * 0.044, guardY - 0.008, zSign * 0.094),
              new THREE.Vector3(xSign * 0.04, guardY - 0.038, zSign * 0.088),
              new THREE.Vector3(xSign * 0.032, guardY - 0.07, zSign * 0.074),
            ],
            (t) => 0.016 * (1 - 0.85 * t),
            { tubularSegs: 10, radialSegs: 7 },
          ),
        );
        group.add(sock, eye, new THREE.Mesh(fangGeo, silverRimMat));
      }
      const nose = new THREE.Mesh(trackGeo(createSculptedGemGeometry(0.02, 0.029, 0.018, 8)), socketMat);
      nose.position.set(0, guardY + 0.026, zSign * 0.136);
      group.add(nose);
    }

    const voidAuraTex = createSoftAuraTexture('rgba(192, 132, 252, 0.45)', 'rgba(126, 34, 206, 0.2)');
    texs.push(voidAuraTex);
    const voidAura = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.18, 2.5)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: voidAuraTex,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    voidAura.position.set(0, guardY + 1.0, -0.08);
    voidAura.renderOrder = 6;
    group.add(markAsScreenAura(voidAura));
  } else if (tierId === 'sunfire_claymore') {
    const bladeBaseY = guardY + 0.03;
    const baseHalfW = spec.bladeWidth * 0.5;

    // Rich jewel-toned Solar Core Crystal material (deep faceted amber-orange, never blown-out cream!)
    const fireCoreMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        emissive: 0xea580c,
        emissiveIntensity: 0.92,
        roughness: 0.08,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      }),
    );
    const moltenVeinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf97316,
        emissiveIntensity: 1.48,
        roughness: 0.14,
        metalness: 0.12,
      }),
    );
    const forgedBronzeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b1d0c, roughness: 0.34, metalness: 0.88 }),
    );
    const burnishedGoldMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.22, metalness: 0.92 }),
    );
    const wingFireTex = createDragonWingFireTexture();
    texs.push(wingFireTex);
    const wingWebMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: wingFireTex,
        color: 0xf97316,
        emissive: new THREE.Color(0xc2410c),
        emissiveMap: wingFireTex,
        emissiveIntensity: 0.96,
        roughness: 0.28,
        metalness: 0.18,
      }),
    );

    // Helper mapping (u, v) cleanly onto the carved blade surface on front (+Z) or back (-Z)
    const bladePoint = (u: number, v: number, zSign: number, zBias = 0): THREE.Vector3 => {
      const side: -1 | 1 = u < 0 ? -1 : 1;
      const hw = evaluateSwordEdgeHalfWidth(v, 'sunfire', baseHalfW, side);
      const x = u * hw;
      const y = bladeBaseY + v * spec.bladeHeight;
      const surfZ = evaluateSwordCrossSectionZ(u, v, bladeMaxHalfZ, 'molten_ridge', 0.0018);
      return new THREE.Vector3(x, y, zSign * (surfZ + zBias));
    };

    // --- A. REAL SCULPTED 3D BLADE MARKINGS (Seated deep inside the carved fuller, sockets & cracks!) ---
    for (const zSign of [-1, 1]) {
      // 1. Central glowing magma vein nestled deep inside the carved spine fuller
      const fullerPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 26; i++) {
        const v = 0.08 + (i / 26) * 0.72;
        fullerPts.push(bladePoint(0, v, zSign, 0.002));
      }
      group.add(
        new THREE.Mesh(
          trackGeo(createCurvedTaperedTubeGeometry(fullerPts, (t) => 0.0068 * (1 - 0.3 * t), { tubularSegs: 28, radialSegs: 8 })),
          moltenVeinMat,
        ),
      );

      // 2. Twin forged gold chamfer rails riding the raised fuller lips outside the recessed magma channel
      for (const side of [-1, 1]) {
        const railPts: THREE.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
          const v = 0.09 + (i / 24) * 0.7;
          railPts.push(bladePoint(side * 0.115, v, zSign, 0.0022));
        }
        group.add(
          new THREE.Mesh(
            trackGeo(createCurvedTaperedTubeGeometry(railPts, (t) => 0.0052 * (1 - 0.38 * t), { tubularSegs: 24, radialSegs: 6 })),
            goldMat,
          ),
        );
      }

      // 3. Four forged beveled 3D gold diamond bezels + faceted amber crystals deeply recessed in blade sockets
      for (const d of SUNFIRE_DIAMOND_SPECS) {
        const top = bladePoint(0, d.v + d.halfV, zSign, 0.0045);
        const right = bladePoint(d.halfU, d.v, zSign, 0.0045);
        const bot = bladePoint(0, d.v - d.halfV, zSign, 0.0045);
        const left = bladePoint(-d.halfU, d.v, zSign, 0.0045);
        const edges: Array<[THREE.Vector3, THREE.Vector3]> = [
          [top, right],
          [right, bot],
          [bot, left],
          [left, top],
        ];
        for (const [a, b] of edges) {
          const mid = a.clone().lerp(b, 0.5);
          const bezelGeo = trackGeo(
            createCurvedTaperedTubeGeometry([a, mid, b], (t) => 0.0058 + 0.0025 * Math.sin(t * Math.PI), {
              tubularSegs: 8,
              radialSegs: 6,
            }),
          );
          group.add(new THREE.Mesh(bezelGeo, goldMat));
        }
        // Corner forged gold rivets locking each carved bezel cleanly to the blade face
        for (const corner of [top, right, bot, left]) {
          const stud = new THREE.Mesh(trackGeo(createFacetedGemGeometry(0.0085, 0.0085, 0.0085, 6)), burnishedGoldMat);
          stud.position.copy(corner);
          group.add(stud);
        }

        // Recessed flat-faceted glowing amber magma diamond seated cleanly inside the carved socket pocket
        const hw = evaluateSwordEdgeHalfWidth(d.v, 'sunfire', baseHalfW, 1);
        const centerZ = evaluateSwordCrossSectionZ(0, d.v, bladeMaxHalfZ, 'molten_ridge', 0.0018);
        const inlayGem = new THREE.Mesh(
          trackGeo(
            createFacetedGemGeometry(
              d.halfU * hw * 0.72,
              d.halfV * spec.bladeHeight * 0.72,
              0.011,
              4,
            ),
          ),
          moltenVeinMat,
        );
        inlayGem.position.set(0, bladeBaseY + d.v * spec.bladeHeight, zSign * (centerZ + 0.005));
        group.add(inlayGem);
      }

      // 4. Branching 3D molten fissure vein inlays seated neatly inside the carved cheek V-grooves
      for (const crack of SUNFIRE_CARVING_CRACKS) {
        const cPts = crack.map(([u, v]) => bladePoint(u, v, zSign, 0.0016));
        if (cPts.length < 2) continue;
        const veinGeo = trackGeo(
          createCurvedTaperedTubeGeometry(cPts, (t) => 0.0048 * (1 - 0.58 * t) + 0.0012 * Math.sin(t * Math.PI), {
            tubularSegs: 16,
            radialSegs: 6,
          }),
        );
        group.add(new THREE.Mesh(veinGeo, moltenVeinMat));
      }
    }

    // --- B. REDESIGNED HEROIC LAYERED DRAGON-WING CROSSGUARD (Zero clipping, crisp bone-and-web!) ---
    const dWingBend = (x: number) => -Math.pow(x / 0.72, 1.55) * 0.14;

    // 1. Unified sculpted dark-bronze ricasso housing & V-shaped rain-guard chape embracing blade base
    const hubHousing = new THREE.Mesh(
      trackGeo(
        createCurvedCollarGeometry(
          spec.bladeWidth * 0.62,
          bladeMaxHalfZ * 1.95,
          spec.bladeWidth * 0.48,
          bladeMaxHalfZ * 1.55,
          0.115,
          0.26,
          20,
        ),
      ),
      forgedBronzeMat,
    );
    hubHousing.position.y = guardY + 0.095;
    group.add(hubHousing);

    // Flared lower forged bolster collar cleanly bridging guard into grip
    const guardBolster = new THREE.Mesh(
      trackGeo(createCurvedCollarGeometry(gripBaseR * 1.24, gripBaseR * 0.96, gripBaseR * 1.88, gripBaseR * 1.48, 0.09, 0.24, 20)),
      forgedBronzeMat,
    );
    guardBolster.position.y = guardY - 0.075;
    group.add(guardBolster);

    // V-shaped sculpted golden rain-guard chape pointing crisply up over the lower blade spine
    for (const zSign of [-1, 1]) {
      const chapeShape = new THREE.Shape();
      chapeShape.moveTo(0, 0.19);
      chapeShape.quadraticCurveTo(0.068, 0.11, 0.138, 0.02);
      chapeShape.quadraticCurveTo(0.072, -0.02, 0, -0.055);
      chapeShape.quadraticCurveTo(-0.072, -0.02, -0.138, 0.02);
      chapeShape.quadraticCurveTo(-0.068, 0.11, 0, 0.19);
      chapeShape.closePath();
      const chapeGeo = trackGeo(
        createSculptedCurvedGuardGeometry(chapeShape, {
          maxHalfZ: 0.022,
          edgeHalfZ: 0.004,
          bevelWidth: 0.036,
          subdividePasses: 2,
        }),
      );
      const chape = new THREE.Mesh(chapeGeo, burnishedGoldMat);
      chape.position.set(0, guardY + 0.055, zSign * 0.052);
      group.add(chape);
    }

    // 2. Central sculpted octagonal sunburst bezel cradling a rich flat-faceted Solar Core Jewel!
    const bezelRingGeo = trackGeo(new THREE.TorusGeometry(0.118, 0.022, 12, 8));
    for (const zSign of [-1, 1]) {
      const bezel = new THREE.Mesh(bezelRingGeo, goldMat);
      bezel.position.set(0, guardY + 0.025, zSign * 0.056);
      bezel.rotation.z = Math.PI / 8;
      group.add(bezel);
    }
    const coreBacking = new THREE.Mesh(
      trackGeo(createCurvedCollarGeometry(0.128, 0.066, 0.128, 0.066, 0.16, 0.12, 16)),
      forgedBronzeMat,
    );
    coreBacking.position.y = guardY + 0.025;
    group.add(coreBacking);

    const coreGem = new THREE.Mesh(
      trackGeo(createFacetedGemGeometry(0.105, 0.145, 0.095, 8)),
      fireCoreMat,
    );
    coreGem.position.set(0, guardY + 0.025, 0);
    group.add(coreGem);

    // 4 sharp tapered curved golden dragon-talon prongs gripping the crystal bezel cleanly (zero macaroni!)
    for (let i = 0; i < 4; i++) {
      const sx = i % 2 === 0 ? -1 : 1;
      const sy = i < 2 ? 1 : -1;
      for (const zSign of [-1, 1]) {
        const prongGeo = trackGeo(
          createCurvedTaperedTubeGeometry(
            [
              new THREE.Vector3(sx * 0.108, guardY + 0.025 + sy * 0.088, zSign * 0.048),
              new THREE.Vector3(sx * 0.088, guardY + 0.025 + sy * 0.072, zSign * 0.078),
              new THREE.Vector3(sx * 0.056, guardY + 0.025 + sy * 0.048, zSign * 0.096),
            ],
            (t) => 0.017 * (1 - 0.78 * t),
            { tubularSegs: 12, radialSegs: 7 },
          ),
        );
        group.add(new THREE.Mesh(prongGeo, goldMat));
      }
    }

    // Twin swept downward sub-quillons hugging the upper grip bolster gracefully
    for (const side of [-1, 1]) {
      const subQ = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(side * 0.11, guardY - 0.04, 0),
            new THREE.Vector3(side * 0.155, guardY - 0.095, -0.012),
            new THREE.Vector3(side * 0.11, guardY - 0.165, -0.018),
          ],
          (t) => 0.02 * (1 - 0.72 * t) + 0.005 * Math.sin(t * Math.PI),
          { tubularSegs: 14, radialSegs: 8 },
        ),
      );
      group.add(new THREE.Mesh(subQ, burnishedGoldMat));
    }

    // 3. Multi-Bay Swept Dragon Wings (proud bone skeleton + deeply scalloped recessed ember webbing!)
    const wingWebShape = new THREE.Shape();
    wingWebShape.moveTo(0.11, -0.055);
    // Deep concave scalloped crescent bay #1 (lower inner lobe)
    wingWebShape.quadraticCurveTo(0.24, -0.02, 0.37, -0.105);
    // Deep concave scalloped crescent bay #2 (mid-lower finger lobe)
    wingWebShape.quadraticCurveTo(0.45, 0.03, 0.59, 0.055);
    // Deep concave scalloped crescent bay #3 (upper soaring wingtip lobe)
    wingWebShape.quadraticCurveTo(0.61, 0.24, 0.7, 0.41);
    // Swept concave upper leading arch hugging inside the muscular leading wing-arm bone
    wingWebShape.quadraticCurveTo(0.55, 0.26, 0.41, 0.165);
    wingWebShape.quadraticCurveTo(0.26, 0.075, 0.11, 0.065);
    wingWebShape.closePath();

    const wingWebGeo = trackGeo(
      createSculptedCurvedGuardGeometry(wingWebShape, {
        maxHalfZ: 0.022,
        edgeHalfZ: 0.004,
        bevelWidth: 0.045,
        subdividePasses: 2,
        zBend: dWingBend,
      }),
    );
    normalizeShapeUVs(wingWebGeo, 0.74, 0.54);

    for (const side of [-1, 1]) {
      // Recessed glowing molten membrane
      const web = new THREE.Mesh(wingWebGeo, wingWebMat);
      web.position.set(0, guardY + 0.025, 0);
      web.scale.x = side;
      group.add(web);

      // Forged dark-bronze wing-root shoulder pauldron bridging central hub to wing arm
      const shoulder = new THREE.Mesh(
        trackGeo(createSculptedGemGeometry(0.088, 0.074, 0.056, 10)),
        forgedBronzeMat,
      );
      shoulder.position.set(side * 0.135, guardY + 0.055, dWingBend(0.135));
      shoulder.rotation.z = side * -0.4;
      group.add(shoulder);

      // Muscular continuous S-curved leading dragon wing-arm bone (NO disconnected kink!)
      const armGeo = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(side * 0.09, guardY + 0.065, dWingBend(0.09)),
            new THREE.Vector3(side * 0.26, guardY + 0.115, dWingBend(0.26)),
            new THREE.Vector3(side * 0.41, guardY + 0.19, dWingBend(0.41)),
            new THREE.Vector3(side * 0.57, guardY + 0.305, dWingBend(0.57)),
            new THREE.Vector3(side * 0.71, guardY + 0.455, dWingBend(0.71)),
          ],
          (t) => 0.036 * (1 - 0.72 * t) + 0.014 * Math.exp(-Math.pow((t - 0.52) / 0.1, 2)),
          { tubularSegs: 28, radialSegs: 12 },
        ),
      );
      group.add(new THREE.Mesh(armGeo, goldMat));

      // Sharp forward-curling dragon thumb claw springing directly out of the knuckle joint
      const thumbGeo = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(side * 0.41, guardY + 0.195, dWingBend(0.41)),
            new THREE.Vector3(side * 0.4, guardY + 0.315, dWingBend(0.4) + 0.018),
            new THREE.Vector3(side * 0.33, guardY + 0.395, dWingBend(0.33) + 0.01),
          ],
          (t) => 0.022 * (1 - 0.86 * t),
          { tubularSegs: 14, radialSegs: 8 },
        ),
      );
      group.add(new THREE.Mesh(thumbGeo, burnishedGoldMat));

      // Glowing amber jewel stud seated crisply on the wing knuckle joint (both faces)
      for (const zSign of [-1, 1]) {
        const kStud = new THREE.Mesh(trackGeo(createFacetedGemGeometry(0.024, 0.024, 0.016, 6)), fireCoreMat);
        kStud.position.set(side * 0.41, guardY + 0.19, dWingBend(0.41) + zSign * 0.032);
        group.add(kStud);
      }

      // 2 proud curved secondary finger bones branching strictly from the knuckle joint (zero clipping!)
      const fingerConfigs: Array<ReadonlyArray<THREE.Vector3>> = [
        [
          new THREE.Vector3(side * 0.4, guardY + 0.175, dWingBend(0.4)),
          new THREE.Vector3(side * 0.5, guardY + 0.125, dWingBend(0.5)),
          new THREE.Vector3(side * 0.61, guardY + 0.075, dWingBend(0.61)),
        ],
        [
          new THREE.Vector3(side * 0.39, guardY + 0.165, dWingBend(0.39)),
          new THREE.Vector3(side * 0.385, guardY + 0.04, dWingBend(0.385)),
          new THREE.Vector3(side * 0.375, guardY - 0.088, dWingBend(0.375)),
        ],
      ];
      for (const fPts of fingerConfigs) {
        const fGeo = trackGeo(
          createCurvedTaperedTubeGeometry(fPts, (t) => 0.022 * (1 - 0.72 * t) + 0.004 * Math.sin(t * Math.PI), {
            tubularSegs: 16,
            radialSegs: 8,
          }),
        );
        group.add(new THREE.Mesh(fGeo, burnishedGoldMat));
      }

      // Lower forged wing root spar hugging the underside edge of the inner bay cleanly
      const lowerSpar = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(side * 0.1, guardY - 0.032, dWingBend(0.1)),
            new THREE.Vector3(side * 0.24, guardY - 0.045, dWingBend(0.24)),
            new THREE.Vector3(side * 0.375, guardY - 0.085, dWingBend(0.375)),
          ],
          (t) => 0.02 * (1 - 0.55 * t),
          { tubularSegs: 14, radialSegs: 8 },
        ),
      );
      group.add(new THREE.Mesh(lowerSpar, forgedBronzeMat));
    }

    // --- C. EDGE-HUGGING REAL 3D CURVED FLAME PLUMES (Zero dark gaps between flames & blade!) ---
    const flameTex = createFlameSheetTexture();
    texs.push(flameTex);
    const flame3DMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: flameTex,
        color: 0xfef08a,
        transparent: true,
        opacity: 0.76,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const plumeSpecs = [
      { vBase: 0.08, side: -1 as const, h: 0.92, w: 0.115, d: 0.04, swirl: 1.0, arch: 0.042, phase: 0.0 },
      { vBase: 0.08, side: 1 as const, h: 0.92, w: 0.115, d: 0.04, swirl: -1.0, arch: -0.042, phase: 1.6 },
      { vBase: 0.38, side: -1 as const, h: 0.95, w: 0.115, d: 0.04, swirl: -1.25, arch: 0.048, phase: 2.8 },
      { vBase: 0.38, side: 1 as const, h: 0.95, w: 0.115, d: 0.04, swirl: 1.25, arch: -0.048, phase: 4.1 },
      { vBase: 0.66, side: -1 as const, h: 0.72, w: 0.095, d: 0.036, swirl: 1.45, arch: 0.036, phase: 0.9 },
      { vBase: 0.66, side: 1 as const, h: 0.72, w: 0.095, d: 0.036, swirl: -1.45, arch: -0.036, phase: 3.4 },
      { vBase: 0.82, side: 1 as const, h: 0.56, w: 0.09, d: 0.035, swirl: 0.75, arch: 0.022, phase: 5.2 },
    ];
    for (let i = 0; i < plumeSpecs.length; i++) {
      const cfg = plumeSpecs[i];
      const hwAtBase = evaluateSwordEdgeHalfWidth(cfg.vBase + 0.08, 'sunfire', baseHalfW, cfg.side);
      const px = i === plumeSpecs.length - 1 ? 0 : cfg.side * (hwAtBase * 0.96);
      const fGeo = trackGeo(
        createCurvedFlamePlumeGeometry(cfg.h, cfg.w, cfg.d, cfg.swirl, cfg.arch, cfg.phase),
      );
      const fMesh = new THREE.Mesh(fGeo, flame3DMat);
      fMesh.position.set(px, bladeBaseY + cfg.vBase * spec.bladeHeight, 0);
      fMesh.renderOrder = 8;
      group.add(fMesh);
      flameMeshes.push({ mesh: fMesh, baseScaleY: 1, phase: cfg.phase });
    }

    // Subtle soft additive backdrop aura (excluded from GLB mesh export so mesh stays 100% pure 3D curves)
    const fireHaloTex = createSoftAuraTexture('rgba(253, 224, 71, 0.34)', 'rgba(249, 115, 22, 0.16)');
    texs.push(fireHaloTex);
    const fireHalo = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.4, 2.7)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: fireHaloTex,
          transparent: true,
          opacity: 0.64,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    fireHalo.position.set(0, guardY + 1.12, -0.09);
    fireHalo.renderOrder = 5;
    group.add(markAsScreenAura(fireHalo));
  } else {
    // cosmic_harbinger: Curved astrolabe ringed planet + 8 sculpted curved starburst crystals + REAL 3D twin galaxy ribbons + 3D curved 4-pt stars!
    const cyanShardTex = createCosmicCrystalTexture('#1e3a8a', '#38bdf8', '#ffffff');
    const violetShardTex = createCosmicCrystalTexture('#3b0764', '#a855f7', '#fae8ff');
    const planetTex = createCosmicPlanetTexture();
    texs.push(cyanShardTex, violetShardTex, planetTex);

    const cyanCrystalMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: cyanShardTex,
        emissive: new THREE.Color(0x38bdf8),
        emissiveMap: cyanShardTex,
        emissiveIntensity: 1.25,
        roughness: 0.08,
        metalness: 0.28,
      }),
    );
    const violetCrystalMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: violetShardTex,
        emissive: new THREE.Color(0xa855f7),
        emissiveMap: violetShardTex,
        emissiveIntensity: 1.2,
        roughness: 0.1,
        metalness: 0.25,
      }),
    );
    const starGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe0f2fe,
        emissiveIntensity: 1.4,
        roughness: 0.06,
        metalness: 0.2,
      }),
    );

    const ringOuter = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.27, 0.044, 16, 40)),
      goldMat,
    );
    ringOuter.position.y = guardY + 0.06;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rivet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 10, 10)), silverRimMat);
      rivet.position.set(Math.cos(a) * 0.27, guardY + 0.06 + Math.sin(a) * 0.27, 0.036);
      const rivetBack = rivet.clone();
      rivetBack.position.z = -0.036;
      group.add(rivet, rivetBack);
      // Curved radial astrolabe bridge struts tying inner & outer rings cleanly
      if (i % 2 === 1) {
        const strut = new THREE.Mesh(
          trackGeo(
            createCurvedTaperedTubeGeometry(
              [
                new THREE.Vector3(Math.cos(a) * 0.215, guardY + 0.06 + Math.sin(a) * 0.215, 0),
                new THREE.Vector3(Math.cos(a) * 0.27, guardY + 0.06 + Math.sin(a) * 0.27, 0),
              ],
              () => 0.015,
              { tubularSegs: 6, radialSegs: 8 },
            ),
          ),
          goldMat,
        );
        group.add(strut);
      }
    }
    const ringInner = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.215, 0.022, 12, 40)),
      cyanCrystalMat,
    );
    ringInner.position.y = guardY + 0.06;
    planetCore = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.124, 26, 22)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: planetTex,
          emissive: new THREE.Color(0x38bdf8),
          emissiveMap: planetTex,
          emissiveIntensity: 0.98,
          roughness: 0.14,
          metalness: 0.52,
        }),
      ),
    );
    planetCore.position.y = guardY + 0.06;
    orbitRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.184, 0.017, 10, 40)),
      goldMat,
    );
    orbitRing.position.y = guardY + 0.06;
    orbitRing.rotation.set(Math.PI * 0.38, 0.25, 0.4);

    // Sculpted curved crescent cradle seamlessly uniting the astrolabe ring into the galaxy blade neck
    const bladeCollar = new THREE.Mesh(
      trackGeo(createSculptedGemGeometry(0.118, 0.088, 0.068, 14)),
      goldMat,
    );
    bladeCollar.position.set(0, guardY + 0.31, 0);
    group.add(ringOuter, ringInner, planetCore, orbitRing, bladeCollar);

    // 8 gracefully curved sculpted diamond crystal shards radiating around the astrolabe
    const angles = [0, 0.56, 1.06, Math.PI, Math.PI - 0.56, Math.PI - 1.06, -0.58, Math.PI + 0.58];
    angles.forEach((ang, idx) => {
      const len = idx % 2 === 0 ? 0.38 : 0.27;
      const rad = 0.28;
      const dirX = Math.cos(ang);
      const dirY = Math.sin(ang);
      const perpX = -dirY;
      const perpY = dirX;
      const curveBend = (idx % 2 === 0 ? 1 : -1) * 0.045;
      const shardGeo = trackGeo(
        createCurvedTaperedTubeGeometry(
          [
            new THREE.Vector3(dirX * rad, guardY + 0.06 + dirY * rad, 0),
            new THREE.Vector3(
              dirX * (rad + len * 0.48) + perpX * curveBend,
              guardY + 0.06 + dirY * (rad + len * 0.48) + perpY * curveBend,
              -0.015,
            ),
            new THREE.Vector3(
              dirX * (rad + len) + perpX * curveBend * 0.4,
              guardY + 0.06 + dirY * (rad + len) + perpY * curveBend * 0.4,
              -0.035,
            ),
          ],
          (t) => 0.048 * Math.sin(Math.pow(t, 0.52) * Math.PI * 0.94 + 0.14) * (1 - 0.65 * t * t),
          { tubularSegs: 16, radialSegs: 8 },
        ),
      );
      const shard = new THREE.Mesh(shardGeo, idx % 2 === 0 ? cyanCrystalMat : violetCrystalMat);
      group.add(shard);
    });

    // REAL 3D TWIN COUNTER-SPIRALING GALAXY STARDUST RIBBONS (exports cleanly as real curved 3D mesh!)
    const ribbonConfigs = [
      { rad: 0.32, turns: 1.85, w: 0.068, th: 0.021, phase: 0.0, mat: cyanCrystalMat, speed: 0.42 },
      { rad: 0.36, turns: 1.65, w: 0.056, th: 0.018, phase: Math.PI, mat: violetCrystalMat, speed: -0.34 },
    ];
    for (const rc of ribbonConfigs) {
      const rGeo = trackGeo(
        createCurvedGalaxyRibbonGeometry(spec.bladeHeight * 0.94, rc.rad, rc.turns, rc.w, rc.th, rc.phase),
      );
      const rMesh = new THREE.Mesh(rGeo, rc.mat);
      rMesh.position.set(0, guardY + 0.36, 0);
      rMesh.renderOrder = 9;
      group.add(rMesh);
      galaxyRibbons.push({ mesh: rMesh, speed: rc.speed, phase: rc.phase });
    }

    // 4 real sculpted curved 3D 4-point starburst stars hovering around the nebula blade
    const starPositions: Array<[number, number, number, number]> = [
      [-0.36, guardY + 1.88, 0.12, 0.084],
      [0.34, guardY + 1.44, 0.14, 0.068],
      [-0.29, guardY + 1.04, -0.14, 0.072],
      [0.24, guardY + 2.34, 0.08, 0.062],
    ];
    starPositions.forEach(([sx, sy, sz, ss], i) => {
      const star = new THREE.Mesh(
        trackGeo(createCurvedStar3DGeometry(ss, ss * 0.28, ss * 0.22)),
        starGlowMat,
      );
      star.position.set(sx, sy, sz);
      group.add(star);
      twinkleStars.push({ mesh: star, baseScale: 1, phase: i * 1.4 });
    });

    // Soft ambient backdrop aura (skipped on GLB export so mesh exports cleanly)
    const cosAuraTex = createSoftAuraTexture('rgba(165, 243, 252, 0.38)', 'rgba(139, 92, 246, 0.2)');
    texs.push(cosAuraTex);
    const cosAura = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.38, 2.9)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: cosAuraTex,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    cosAura.position.set(0, guardY + 1.38, -0.09);
    cosAura.renderOrder = 5;
    group.add(markAsScreenAura(cosAura));
  }

  // Rising pixel aura particles for Rare / Epic / Legendary / Mythic
  let auraPool: ReturnType<typeof createPixelDissolveDropPool> | null = null;
  let auraAccum = 0;
  if (enableParticles && spec.particleRate > 0) {
    auraPool = createPixelDissolveDropPool({
      name: `SwordAura_${tierId}`,
      parent: group,
      colors: spec.particleColors,
      count: 24,
      cubeSize: tierId === 'cosmic_harbinger' ? 0.046 : 0.038,
      renderOrder: 12,
      trackGeo,
      trackMat,
    });
  }

  const update = (dt: number, elapsedTime: number): void => {
    if (orbitRing) {
      orbitRing.rotation.z = elapsedTime * 1.4;
      orbitRing.rotation.x = Math.PI * 0.38 + Math.sin(elapsedTime * 1.1) * 0.14;
    }
    if (planetCore) {
      planetCore.rotation.y = elapsedTime * 0.9;
    }
    for (const gr of galaxyRibbons) {
      gr.mesh.rotation.y = elapsedTime * gr.speed;
      const sPulse = 0.96 + Math.sin(elapsedTime * 1.4 + gr.phase) * 0.04;
      gr.mesh.scale.set(sPulse, 1, sPulse);
    }
    for (const fl of flameMeshes) {
      const pulse = 0.92 + Math.sin(elapsedTime * 9.5 + fl.phase) * 0.12 + Math.cos(elapsedTime * 14 + fl.phase) * 0.05;
      fl.mesh.scale.y = fl.baseScaleY * pulse;
      fl.mesh.scale.x = 0.94 + Math.cos(elapsedTime * 8.2 + fl.phase) * 0.09;
    }
    for (const st of twinkleStars) {
      const tw = 0.72 + Math.abs(Math.sin(elapsedTime * 3.1 + st.phase)) * 0.56;
      st.mesh.scale.setScalar(st.baseScale * tw);
      st.mesh.rotation.y = elapsedTime * 1.5 + st.phase;
    }
    if (auraPool && spec.particleRate > 0) {
      auraAccum += dt * (spec.particleRate * 0.55);
      while (auraAccum >= 1) {
        auraAccum -= 1;
        const spreadX = (Math.random() - 0.5) * (spec.bladeWidth + 0.38);
        const startY = guardY + Math.random() * spec.bladeHeight * 0.95;
        auraPool.spawn({
          x: spreadX,
          y: startY,
          z: (Math.random() - 0.5) * 0.24,
          vx: (Math.random() - 0.5) * 0.16,
          vy: 0.32 + Math.random() * 0.42,
          vz: (Math.random() - 0.5) * 0.16,
          maxLife: 0.6 + Math.random() * 0.55,
        });
      }
      auraPool.update(dt, -0.05);
    }
  };

  return {
    group,
    spec,
    update,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}

export type SwordShowcaseId = RobloxSwordTierId | 'mystery_sword';

export const MYSTERY_SWORD_SPEC = {
  id: 'mystery_sword' as const,
  name: 'Mystery Sword',
  tierLabel: 'Unknown Tier',
  badgeLabel: '???',
  damageText: '???',
  cooldownText: '???',
  priceText: '???',
  accentHex: '#67e8f9',
  bladeHeight: 2.18,
  gripHeight: 0.48,
  description:
    'Hidden void silhouette spawned in the Auction Fountain. Win the auction to reveal its true form!',
};

export function createQuestionMarkTexture(variant = 0): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 320);

  // Subtle horizontal chroma offset ghost layers (cyan left / magenta right) matching reference!
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 250px ui-sans-serif, system-ui, -apple-system, sans-serif';

  ctx.save();
  ctx.fillStyle = 'rgba(103, 232, 249, 0.55)';
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 18;
  ctx.fillText('?', 122, 168);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(244, 114, 182, 0.5)';
  ctx.shadowColor = '#e879f9';
  ctx.shadowBlur = 18;
  ctx.fillText('?', 134, 164);
  ctx.restore();

  // Main luminous rainbow iridescent question mark
  const grad = ctx.createLinearGradient(50, 40, 210, 280);
  if (variant % 2 === 0) {
    grad.addColorStop(0, '#a5f3fc');
    grad.addColorStop(0.32, '#e0f2fe');
    grad.addColorStop(0.58, '#c084fc');
    grad.addColorStop(0.8, '#f472b6');
    grad.addColorStop(1, '#fde047');
  } else {
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.32, '#67e8f9');
    grad.addColorStop(0.68, '#a78bfa');
    grad.addColorStop(1, '#f472b6');
  }
  ctx.save();
  ctx.fillStyle = grad;
  ctx.shadowColor = variant % 2 === 0 ? '#67e8f9' : '#f472b6';
  ctx.shadowBlur = 24;
  ctx.fillText('?', 128, 166);
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 4;
  ctx.strokeText('?', 128, 166);
  ctx.restore();

  // Subtle horizontal glitch slice cutouts/bars across the glyph
  ctx.fillStyle = 'rgba(103, 232, 249, 0.85)';
  ctx.fillRect(46, 128 + (variant * 17) % 40, 44, 6);
  ctx.fillStyle = 'rgba(244, 114, 182, 0.8)';
  ctx.fillRect(156, 192 - (variant * 13) % 36, 52, 5);
  ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
  ctx.fillRect(92, 244, 38, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMysteryMistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);

  for (const [nx, ny, r, col] of [
    [122, 340, 120, 'rgba(34, 211, 238, 0.56)'],
    [146, 260, 128, 'rgba(192, 132, 252, 0.52)'],
    [102, 200, 108, 'rgba(56, 189, 248, 0.45)'],
    [142, 145, 96, 'rgba(244, 114, 182, 0.44)'],
    [128, 390, 95, 'rgba(250, 204, 21, 0.25)'],
  ] as const) {
    const rg = ctx.createRadialGradient(nx, ny, 8, nx, ny, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 256, 512);
  }
  const rng = seededRand(777);
  for (let i = 0; i < 48; i++) {
    const sx = 28 + rng() * 200;
    const sy = 50 + rng() * 412;
    const r = 1.2 + rng() * 3.0;
    if (rng() > 0.78) {
      drawFourPointStar(ctx, sx, sy, r * 3.4, r * 0.75, 'rgba(255,255,255,0.92)');
    } else {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(165,243,252,0.85)' : 'rgba(249,168,212,0.85)';
      ctx.fillRect(sx, sy, r, r);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMysterySpotlightTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  g.addColorStop(0.18, 'rgba(186, 230, 253, 0.14)');
  g.addColorStop(0.58, 'rgba(192, 132, 252, 0.22)');
  g.addColorStop(0.92, 'rgba(103, 232, 249, 0.34)');
  g.addColorStop(1, 'rgba(165, 243, 252, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMysteryPlaqueTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  // Brushed metal plaque with corner rivets matching the reference artwork!
  const bg = ctx.createLinearGradient(0, 0, 0, 96);
  bg.addColorStop(0, '#475569');
  bg.addColorStop(0.5, '#64748b');
  bg.addColorStop(1, '#334155');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);

  const rim = ctx.createLinearGradient(0, 0, 256, 0);
  rim.addColorStop(0, '#22d3ee');
  rim.addColorStop(0.5, '#c084fc');
  rim.addColorStop(1, '#f472b6');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, 256, 8);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 90);

  // Corner metal rivets
  for (const [rx, ry] of [
    [16, 20],
    [240, 20],
    [16, 76],
    [240, 76],
  ]) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(rx - 1, ry - 1, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px ui-sans-serif, system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('???', 130, 54);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('???', 128, 52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createMysteryGuardShape(): THREE.Shape {
  const g = new THREE.Shape();
  g.moveTo(0, 0.1);
  g.bezierCurveTo(0.14, 0.08, 0.28, 0.16, 0.36, 0.29);
  g.bezierCurveTo(0.3, 0.12, 0.35, 0.02, 0.48, -0.02);
  g.bezierCurveTo(0.3, -0.11, 0.19, -0.06, 0, -0.15);
  g.bezierCurveTo(-0.19, -0.06, -0.3, -0.11, -0.48, -0.02);
  g.bezierCurveTo(-0.35, 0.02, -0.3, 0.12, -0.36, 0.29);
  g.bezierCurveTo(-0.28, 0.16, -0.14, 0.08, 0, 0.1);
  g.closePath();
  return g;
}

/**
 * Builds the 3D Mystery Sword (??? — Unknown Tier) with fully curved 3D void silhouette,
 * razor-tapered edges, swept curved horned guard, curved grip & pommel, and REAL 3D curved
 * iridescent `?` sculptures so the entire sword exports cleanly as a `.glb` mesh!
 */
export function createMysterySwordMesh(
  _maxAnisotropy: number,
  enableParticles = true,
  includeSpotlight = false,
): {
  group: THREE.Group;
  update: (dt: number, elapsedTime: number, spin?: boolean) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'MysterySword_unknown';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const silhouette = new THREE.Group();
  silhouette.position.set(-0.08, 0.92, 0);
  silhouette.rotation.z = -0.46;
  group.add(silhouette);

  const voidCoreMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x05030a, roughness: 0.34, metalness: 0.65 }),
  );
  const rimMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x9333ea,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Curved razor-tapered void blade silhouette
  const bladeGeo = trackGeo(
    createCurvedSwordBladeGeometry('mystery', 0.36, 1.94, 0.044, {
      uSegs: 20,
      vSegs: 56,
      edgeHalfZ: 0.0018,
    }),
  );
  const blade = new THREE.Mesh(bladeGeo, voidCoreMat);
  blade.position.y = 0.04;
  silhouette.add(blade);

  const bladeRim = new THREE.Mesh(bladeGeo, rimMat);
  bladeRim.position.set(0, 0.04, -0.018);
  bladeRim.scale.set(1.06, 1.025, 0.65);
  bladeRim.userData.isScreenAura = true;
  silhouette.add(bladeRim);

  // Swept 3D curved horned crossguard silhouette
  const guardGeo = trackGeo(
    createSculptedCurvedGuardGeometry(createMysteryGuardShape(), {
      maxHalfZ: 0.052,
      edgeHalfZ: 0.004,
      bevelWidth: 0.052,
      zBend: (x) => -Math.pow(x / 0.46, 2) * 0.11,
    }),
  );
  const guard = new THREE.Mesh(guardGeo, voidCoreMat);
  guard.position.y = 0.02;
  silhouette.add(guard);

  const guardRim = new THREE.Mesh(guardGeo, rimMat);
  guardRim.position.set(0, 0.02, -0.02);
  guardRim.scale.set(1.06, 1.08, 0.6);
  guardRim.userData.isScreenAura = true;
  silhouette.add(guardRim);

  // Curved ergonomic grip + spiral cord + sculpted curved diamond pommel
  const grip = new THREE.Mesh(
    trackGeo(createCurvedGripGeometry(0.46, 0.05, { ovalX: 1.18, ovalZ: 0.84 })),
    voidCoreMat,
  );
  grip.position.y = -0.25;
  const wrap = new THREE.Mesh(
    trackGeo(createSpiralWrapGeometry(0.46, 0.05, 4, 0.0085, { ovalX: 1.18, ovalZ: 0.84 })),
    voidCoreMat,
  );
  wrap.position.y = -0.25;
  const pommel = new THREE.Mesh(
    trackGeo(createSculptedGemGeometry(0.095, 0.145, 0.068, 12)),
    voidCoreMat,
  );
  pommel.position.y = -0.55;
  silhouette.add(grip, wrap, pommel);

  // Soft swirling iridescent mist (tagged isScreenAura so GLB mesh exports stay clean 3D curves)
  const mistTex = createMysteryMistTexture();
  texs.push(mistTex);
  const mistMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const mistBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.75, 2.75)), mistMat);
  mistBack.position.set(0.02, 1.05, -0.1);
  mistBack.renderOrder = 6;
  mistBack.userData.isScreenAura = true;
  const mistFront = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.38, 2.15)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
  );
  mistFront.position.set(-0.04, 1.02, 0.09);
  mistFront.rotation.z = -0.22;
  mistFront.renderOrder = 8;
  mistFront.userData.isScreenAura = true;
  group.add(mistBack, mistFront);

  // Floating REAL 3D CURVED iridescent `?` sculptures (exportable as real 3D mesh in `.glb`!)
  const qMatA = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.12,
      roughness: 0.12,
      metalness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  const qMatB = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe879f9,
      emissive: 0xc084fc,
      emissiveIntensity: 1.1,
      roughness: 0.12,
      metalness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  const qConfigs: Array<{ x: number; y: number; z: number; s: number; rz: number; mat: THREE.Material; phase: number }> = [
    { x: 0.05, y: 1.08, z: 0.24, s: 0.88, rz: 0.04, mat: qMatA, phase: 0.0 },
    { x: -0.46, y: 1.48, z: 0.14, s: 0.46, rz: -0.18, mat: qMatB, phase: 1.2 },
    { x: 0.5, y: 0.72, z: 0.18, s: 0.44, rz: 0.15, mat: qMatB, phase: 2.5 },
    { x: 0.62, y: 1.25, z: -0.12, s: 0.3, rz: 0.09, mat: qMatA, phase: 3.4 },
    { x: -0.62, y: 0.98, z: -0.1, s: 0.28, rz: -0.13, mat: qMatA, phase: 4.1 },
    { x: 0.54, y: 0.22, z: 0.22, s: 0.32, rz: 0.11, mat: qMatB, phase: 5.0 },
  ];
  const qMeshes: Array<{ mesh: THREE.Object3D; baseY: number; baseX: number; baseS: number; phase: number }> = [];
  for (const cfg of qConfigs) {
    const qGroup = createCurvedQuestionMark3DGroup(cfg.s, cfg.mat, trackGeo);
    qGroup.position.set(cfg.x, cfg.y, cfg.z);
    qGroup.rotation.z = cfg.rz;
    group.add(qGroup);
    qMeshes.push({ mesh: qGroup, baseY: cfg.y, baseX: cfg.x, baseS: cfg.s, phase: cfg.phase });
  }

  // Flickering horizontal RGB glitch bars (screen effect, excluded from GLB)
  const glitchColors = [0x22d3ee, 0xf472b6, 0xfde047, 0xc084fc];
  const glitchBars: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; phase: number }> = [];
  for (let i = 0; i < 8; i++) {
    const w = 0.18 + (i % 3) * 0.11;
    const h = 0.018 + (i % 2) * 0.014;
    const gm = trackMat(
      new THREE.MeshBasicMaterial({
        color: glitchColors[i % glitchColors.length],
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const bar = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), gm);
    const bx = ((i % 2 === 0 ? -1 : 1) * (0.28 + (i % 4) * 0.14));
    const by = 0.08 + i * 0.22;
    bar.position.set(bx, by, 0.28 - (i % 3) * 0.12);
    bar.renderOrder = 15;
    bar.userData.isScreenAura = true;
    group.add(bar);
    glitchBars.push({ mesh: bar, baseX: bx, baseY: by, phase: i * 1.37 });
  }

  if (includeSpotlight) {
    const spotTex = createMysterySpotlightTexture();
    texs.push(spotTex);
    const cone = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.45, 0.92, 3.3, 24, 1, true)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: spotTex,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    cone.position.y = 1.4;
    cone.renderOrder = 4;
    cone.userData.isScreenAura = true;
    group.add(cone);
  }

  let sparkPool: ReturnType<typeof createPixelDissolveDropPool> | null = null;
  let sparkAccum = 0;
  if (enableParticles) {
    sparkPool = createPixelDissolveDropPool({
      name: 'MysterySwordSparks',
      parent: group,
      colors: [0x67e8f9, 0xc084fc, 0xf472b6, 0xfde047],
      count: 24,
      cubeSize: 0.042,
      renderOrder: 13,
      trackGeo,
      trackMat,
    });
  }

  const update = (dt: number, elapsedTime: number): void => {
    const rimHue = (0.52 + Math.sin(elapsedTime * 0.9) * 0.18 + 1) % 1;
    rimMat.color.setHSL(rimHue, 0.92, 0.62);
    qMatA.emissive.setHSL(rimHue, 0.92, 0.56);
    qMatB.emissive.setHSL((rimHue + 0.34) % 1, 0.92, 0.58);

    mistBack.rotation.z = Math.sin(elapsedTime * 0.45) * 0.08;
    const ms = 0.96 + Math.sin(elapsedTime * 1.3) * 0.05;
    mistBack.scale.set(ms, ms, 1);

    for (const q of qMeshes) {
      q.mesh.position.y = q.baseY + Math.sin(elapsedTime * 2.1 + q.phase) * 0.065;
      q.mesh.position.x = q.baseX + Math.cos(elapsedTime * 1.4 + q.phase) * 0.024;
      q.mesh.rotation.y = Math.sin(elapsedTime * 0.85 + q.phase) * 0.38;
      const sc = q.baseS * (0.96 + Math.sin(elapsedTime * 2.8 + q.phase) * 0.05);
      q.mesh.scale.setScalar(sc);
    }

    for (const gb of glitchBars) {
      const pulse = Math.sin(elapsedTime * 11 + gb.phase);
      gb.mesh.visible = pulse > 0.15;
      gb.mesh.position.x = gb.baseX + Math.sin(elapsedTime * 19 + gb.phase) * 0.08;
      gb.mesh.scale.x = 0.65 + Math.abs(Math.cos(elapsedTime * 7 + gb.phase)) * 0.75;
    }

    if (sparkPool) {
      sparkAccum += dt * 11;
      while (sparkAccum >= 1) {
        sparkAccum -= 1;
        sparkPool.spawn({
          x: (Math.random() - 0.5) * 1.15,
          y: 0.1 + Math.random() * 1.9,
          z: (Math.random() - 0.5) * 0.35,
          vx: (Math.random() - 0.5) * 0.14,
          vy: 0.25 + Math.random() * 0.35,
          vz: (Math.random() - 0.5) * 0.12,
          maxLife: 0.6 + Math.random() * 0.6,
        });
      }
      sparkPool.update(dt, -0.04);
    }
  };

  return {
    group,
    update,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}

export function createPedestalPlaqueTexture(
  tierLabel: string,
  name: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#111621';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 9);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.textAlign = 'center';
  ctx.font = 'bold 26px ui-sans-serif, system-ui, sans-serif';
  ctx.fillStyle = accentHex;
  ctx.fillText(tierLabel.toUpperCase(), 128, 42);

  ctx.font = '600 22px ui-sans-serif, system-ui, sans-serif';
  ctx.fillStyle = '#eef2f7';
  ctx.fillText(name, 128, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface RobloxSwordLineupHandle {
  group: THREE.Group;
  setSelectedTier: (tierId: SwordShowcaseId) => void;
  getSelectedTier: () => SwordShowcaseId;
  getSelectableMeshes: () => THREE.Object3D[];
  getSwordHandle: (tierId: SwordShowcaseId) => { group: THREE.Group };
  getSwordSlotCenter: (tierId: SwordShowcaseId) => [number, number, number];
  update: (dt: number, elapsedTime: number) => void;
  dispose: () => void;
}

/**
 * Full 6-tier Roblox Sword Gallery Lineup + 7th Mystery Sword (???) pedestal matching both
 * the 6-tier and Mystery Sword reference artworks.
 */
export function createRobloxSwordLineupRig(maxAnisotropy: number): RobloxSwordLineupHandle {
  const group = new THREE.Group();
  group.name = 'RobloxSwordLineupGallery';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  let selectedTier: SwordShowcaseId = 'cosmic_harbinger';
  const selectable: THREE.Object3D[] = [];
  const swordHandles = new Map<SwordShowcaseId, { group: THREE.Group; update: (dt: number, elapsedTime: number) => void; dispose: () => void }>();
  const ringMats = new Map<SwordShowcaseId, THREE.MeshBasicMaterial>();
  const pivots = new Map<SwordShowcaseId, THREE.Group>();
  const slotCenters = new Map<SwordShowcaseId, [number, number, number]>();

  const totalSlots = ROBLOX_SWORD_TIERS.length + 1;
  const spacing = 1.48;
  const startX = -((totalSlots - 1) * spacing) / 2;

  const pedestalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.56, metalness: 0.25 }),
  );
  const pedestalTopMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4558, roughness: 0.42, metalness: 0.32 }),
  );

  // Sleek stepped gallery deck spanning all 6 tiers + Mystery Sword pedestal
  const deckGeo = trackGeo(rbox(totalSlots * spacing + 1.2, 0.14, 2.2, 0.04));
  const deck = new THREE.Mesh(
    deckGeo,
    trackMat(new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.72, metalness: 0.2 })),
  );
  deck.position.set(0, 0.07, 0);
  deck.receiveShadow = true;
  group.add(deck);

  ROBLOX_SWORD_TIERS.forEach((spec, idx) => {
    const x = startX + idx * spacing;
    const pedH = 0.46;

    // Stone display pedestal
    const ped = new THREE.Mesh(trackGeo(rbox(1.12, pedH, 1.08, 0.04)), pedestalMat);
    ped.position.set(x, 0.14 + pedH * 0.5, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    ped.userData.swordTierId = spec.id;
    group.add(ped);
    selectable.push(ped);

    const pedTop = new THREE.Mesh(trackGeo(rbox(1.18, 0.09, 1.14, 0.025)), pedestalTopMat);
    pedTop.position.set(x, 0.14 + pedH + 0.02, 0);
    group.add(pedTop);

    // Tier-colored glowing pedestal base rim strip
    const trimMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(spec.accentHex),
        transparent: true,
        opacity: spec.particleRate > 0 ? 0.52 : 0.22,
      }),
    );
    const baseTrim = new THREE.Mesh(trackGeo(rbox(1.15, 0.024, 1.11, 0.008)), trimMat);
    baseTrim.position.set(x, 0.158, 0);
    group.add(baseTrim);

    // Front glowing name plaque
    const plaqueTex = createPedestalPlaqueTexture(spec.tierLabel, spec.name, spec.accentHex, maxAnisotropy);
    texs.push(plaqueTex);
    const plaque = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.98, 0.36)),
      trackMat(new THREE.MeshBasicMaterial({ map: plaqueTex })),
    );
    plaque.position.set(x, 0.14 + pedH * 0.52, 0.548);
    plaque.userData.swordTierId = spec.id;
    group.add(plaque);
    selectable.push(plaque);

    // Selection glow ring around pedestal top
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(spec.accentHex),
        transparent: true,
        opacity: spec.id === selectedTier ? 0.92 : 0.25,
      }),
    );
    ringMats.set(spec.id, ringMat);
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.35, 0.47, 36)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.14 + pedH + 0.072, 0);
    group.add(ring);

    // Subtle colored pedestal top aura disc for Rare - Mythic
    if (spec.particleRate > 0) {
      const glowDisc = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.45, 32)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(spec.accentHex),
            transparent: true,
            opacity: 0.14,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      glowDisc.rotation.x = -Math.PI / 2;
      glowDisc.position.set(x, 0.14 + pedH + 0.07, 0);
      group.add(glowDisc);
    }

    // Floating sword mount
    const swHandle = createRobloxSwordMesh(spec.id, maxAnisotropy, true);
    const baseHoverY = 0.14 + pedH + 0.09 + spec.gripHeight * 0.58 + 0.14;
    const pivot = new THREE.Group();
    pivot.position.set(x, baseHoverY, 0);
    pivot.add(swHandle.group);
    group.add(pivot);

    // Invisible click hitbox covering the entire sword silhouette
    const hitGeo = trackGeo(new THREE.BoxGeometry(0.85, spec.bladeHeight + spec.gripHeight + 0.4, 0.5));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitBox = new THREE.Mesh(hitGeo, hitMat);
    hitBox.position.y = spec.bladeHeight * 0.4;
    hitBox.userData.swordTierId = spec.id;
    pivot.add(hitBox);
    selectable.push(hitBox);

    swordHandles.set(spec.id, swHandle);
    pivots.set(spec.id, pivot);
    slotCenters.set(spec.id, [x, baseHoverY + spec.bladeHeight * 0.38, 0]);
  });

  // --- 7th Showcase Pedestal: ??? MYSTERY SWORD ---
  const mX = startX + ROBLOX_SWORD_TIERS.length * spacing;
  const mPedH = 0.46;
  const mPed = new THREE.Mesh(trackGeo(rbox(1.18, mPedH, 1.12, 0.04)), pedestalMat);
  mPed.position.set(mX, 0.14 + mPedH * 0.5, 0);
  mPed.castShadow = true;
  mPed.receiveShadow = true;
  mPed.userData.swordTierId = 'mystery_sword';
  group.add(mPed);
  selectable.push(mPed);

  const mPedTop = new THREE.Mesh(trackGeo(rbox(1.24, 0.09, 1.18, 0.025)), pedestalTopMat);
  mPedTop.position.set(mX, 0.14 + mPedH + 0.02, 0);
  group.add(mPedTop);

  const mTrimMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.72 }),
  );
  const mBaseTrim = new THREE.Mesh(trackGeo(rbox(1.21, 0.026, 1.15, 0.008)), mTrimMat);
  mBaseTrim.position.set(mX, 0.158, 0);
  group.add(mBaseTrim);

  const mPlaqueTex = createMysteryPlaqueTexture(maxAnisotropy);
  texs.push(mPlaqueTex);
  const mPlaque = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.0, 0.37)),
    trackMat(new THREE.MeshBasicMaterial({ map: mPlaqueTex })),
  );
  mPlaque.position.set(mX, 0.14 + mPedH * 0.52, 0.568);
  mPlaque.userData.swordTierId = 'mystery_sword';
  group.add(mPlaque);
  selectable.push(mPlaque);

  const mRingMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.72 }),
  );
  ringMats.set('mystery_sword', mRingMat);
  const mRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.36, 0.5, 36)), mRingMat);
  mRing.rotation.x = -Math.PI / 2;
  mRing.position.set(mX, 0.14 + mPedH + 0.072, 0);
  group.add(mRing);

  const mHandle = createMysterySwordMesh(maxAnisotropy, true, true);
  const mBaseHoverY = 0.14 + mPedH + 0.14;
  const mPivot = new THREE.Group();
  mPivot.position.set(mX, mBaseHoverY, 0);
  mPivot.add(mHandle.group);
  group.add(mPivot);

  const mHit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.2, 2.8, 0.65)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  mHit.position.y = 1.2;
  mHit.userData.swordTierId = 'mystery_sword';
  mPivot.add(mHit);
  selectable.push(mHit);

  swordHandles.set('mystery_sword', mHandle);
  pivots.set('mystery_sword', mPivot);
  slotCenters.set('mystery_sword', [mX, mBaseHoverY + 1.1, 0]);

  const setSelectedTier = (tierId: SwordShowcaseId): void => {
    selectedTier = tierId;
    ringMats.forEach((mat, id) => {
      mat.opacity = id === selectedTier ? 0.95 : id === 'mystery_sword' ? 0.58 : 0.25;
    });
  };

  const update = (dt: number, elapsedTime: number): void => {
    ROBLOX_SWORD_TIERS.forEach((spec, idx) => {
      const pivot = pivots.get(spec.id);
      const sw = swordHandles.get(spec.id);
      if (pivot) {
        const isSel = spec.id === selectedTier;
        const bob = Math.sin(elapsedTime * 2.0 + idx * 0.7) * (isSel ? 0.065 : 0.032);
        const baseHoverY = 0.14 + 0.46 + 0.09 + spec.gripHeight * 0.58 + 0.14;
        pivot.position.y = baseHoverY + bob + (isSel ? 0.08 : 0);
        pivot.rotation.y = isSel
          ? Math.sin(elapsedTime * 0.95) * 0.34
          : Math.sin(elapsedTime * 0.55 + idx * 0.9) * 0.1;
      }
      sw?.update(dt, elapsedTime);
    });
    // Animate Mystery Sword gently + cycle iridescent trim color!
    const mHue = (0.52 + Math.sin(elapsedTime * 1.1) * 0.22 + 1) % 1;
    mTrimMat.color.setHSL(mHue, 0.92, 0.64);
    mRingMat.color.setHSL((mHue + 0.16) % 1, 0.92, 0.66);
    const mp = pivots.get('mystery_sword');
    if (mp) {
      const isSel = selectedTier === 'mystery_sword';
      mp.position.y = mBaseHoverY + Math.sin(elapsedTime * 1.85) * (isSel ? 0.075 : 0.04) + (isSel ? 0.08 : 0);
      mp.rotation.y = isSel ? Math.sin(elapsedTime * 0.8) * 0.22 : Math.sin(elapsedTime * 0.45) * 0.08;
    }
    swordHandles.get('mystery_sword')?.update(dt, elapsedTime);
  };

  return {
    group,
    setSelectedTier,
    getSelectedTier: () => selectedTier,
    getSelectableMeshes: () => selectable,
    getSwordHandle: (tierId) => swordHandles.get(tierId)!,
    getSwordSlotCenter: (tierId) => slotCenters.get(tierId) ?? [0, 1.4, 0],
    update,
    dispose: () => {
      swordHandles.forEach((h) => h.dispose());
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
