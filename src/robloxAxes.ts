import * as THREE from 'three';
import { createPixelDissolveDropPool } from './timEffects';
import type { ItemRarity, RobloxAxeTierId } from './auctionCore';
import {
  createMysteryMistTexture,
  createQuestionMarkTexture,
  createSoftAuraTexture,
  drawFourPointStar,
  rbox,
  seededRand,
} from './robloxSwords';
import {
  createAxeGalleryRoom,
  createAxePedestalPlaqueTexture,
  createFloatingTierLabelTexture,
  createPedestalTopGlowTexture,
  createStonePedestalTextures,
} from './axeGalleryAssets';
import {
  type AxeEdgeProfile,
  createAxeThicknessSampler,
  createCosmicOuterCrystalFrameShape,
  createEmeraldGoldWingFrame,
  createRazorTaperedAxeHeadGeometry,
  createRichSaturnTexture,
  createSculptedLeatherWrapGroup,
  createSunfireDragonWingFrame,
  createSunfireFlameSilhouetteTexture,
  createTaperedCurvedHaftGeometry,
  createVerticalAuraColumnTexture,
  createVoidObsidianSpine,
  createWoodsmanClothWrapGroup,
  evaluateAxeHaftRadius,
} from './axeSculptHelpers';

export interface RobloxAxeSpec {
  id: RobloxAxeTierId;
  name: string;
  rarity: ItemRarity;
  tierLabel: string;
  damage: number;
  cooldownSec: number;
  basePrice: number;
  totalHeight: number;
  headSpan: number;
  headHeight: number;
  headDepth: number;
  shaftRadius: number;
  accentHex: string;
  accentColor: number;
  glowColor: number;
  particleColors: number[];
  particleRate: number;
  description: string;
}

export const ROBLOX_AXE_TIERS: ReadonlyArray<RobloxAxeSpec> = [
  {
    id: 'woodsman_axe',
    name: 'Woodsman Axe',
    rarity: 'normal',
    tierLabel: 'Normal',
    damage: 14,
    cooldownSec: 0.72,
    basePrice: 28,
    totalHeight: 1.28,
    headSpan: 0.62,
    headHeight: 0.48,
    headDepth: 0.068,
    shaftRadius: 0.046,
    accentHex: '#b4bac2',
    accentColor: 0x8b929b,
    glowColor: 0x000000,
    particleColors: [],
    particleRate: 0,
    description: 'Weathered single-bit iron hatchet speckled with rust and rawhide handle wraps.',
  },
  {
    id: 'iron_battleaxe',
    name: 'Iron Battleaxe',
    rarity: 'common',
    tierLabel: 'Common',
    damage: 22,
    cooldownSec: 0.78,
    basePrice: 60,
    totalHeight: 1.54,
    headSpan: 0.98,
    headHeight: 0.7,
    headDepth: 0.072,
    shaftRadius: 0.047,
    accentHex: '#e2e8f0',
    accentColor: 0x94a3b8,
    glowColor: 0x94a3b8,
    particleColors: [],
    particleRate: 0,
    description: 'Symmetric forged steel double-battleaxe with riveted center hub and leather grip.',
  },
  {
    id: 'emerald_greataxe',
    name: 'Emerald Greataxe',
    rarity: 'rare',
    tierLabel: 'Rare',
    damage: 34,
    cooldownSec: 0.74,
    basePrice: 125,
    totalHeight: 1.82,
    headSpan: 1.14,
    headHeight: 0.86,
    headDepth: 0.076,
    shaftRadius: 0.048,
    accentHex: '#34d399',
    accentColor: 0x10b981,
    glowColor: 0x34d399,
    particleColors: [0xa7f3d0, 0x34d399, 0x10b981],
    particleRate: 12,
    description: 'Glowing emerald crystal double-axe set into ornate golden collars and faceted gems.',
  },
  {
    id: 'void_cleaver',
    name: 'Void Cleaver',
    rarity: 'epic',
    tierLabel: 'Epic',
    damage: 50,
    cooldownSec: 0.76,
    basePrice: 225,
    totalHeight: 2.12,
    headSpan: 1.32,
    headHeight: 1.14,
    headDepth: 0.084,
    shaftRadius: 0.05,
    accentHex: '#c084fc',
    accentColor: 0x9333ea,
    glowColor: 0xd946ef,
    particleColors: [0xf5d0fe, 0xc084fc, 0x9333ea, 0x3b0764],
    particleRate: 16,
    description: 'Asymmetric obsidian cleaver etched with glowing purple runes and horned demon skull.',
  },
  {
    id: 'sunfire_waraxe',
    name: 'Sunfire Waraxe',
    rarity: 'legendary',
    tierLabel: 'Legendary',
    damage: 72,
    cooldownSec: 0.7,
    basePrice: 385,
    totalHeight: 2.38,
    headSpan: 1.38,
    headHeight: 1.12,
    headDepth: 0.088,
    shaftRadius: 0.052,
    accentHex: '#fbbf24',
    accentColor: 0xf97316,
    glowColor: 0xf59e0b,
    particleColors: [0xfef9c3, 0xfbbf24, 0xf97316, 0xef4444],
    particleRate: 20,
    description: 'Blazing molten-gold battleaxe radiating magma fissures and dragon sunburst wings.',
  },
  {
    id: 'cosmic_doomsday',
    name: 'Cosmic Doomsday',
    rarity: 'mythic',
    tierLabel: 'Mythic',
    damage: 98,
    cooldownSec: 0.65,
    basePrice: 620,
    totalHeight: 2.66,
    headSpan: 1.54,
    headHeight: 1.28,
    headDepth: 0.092,
    shaftRadius: 0.054,
    accentHex: '#67e8f9',
    accentColor: 0x818cf8,
    glowColor: 0x38bdf8,
    particleColors: [0xffffff, 0x67e8f9, 0xa78bfa, 0xf472b6],
    particleRate: 26,
    description: 'Celestial constellation double-axe housing a ringed Saturn orb and stardust ribbons.',
  },
];

export const ROBLOX_AXE_MAP: Record<RobloxAxeTierId, RobloxAxeSpec> = Object.fromEntries(
  ROBLOX_AXE_TIERS.map((a) => [a.id, a]),
) as Record<RobloxAxeTierId, RobloxAxeSpec>;

export function isRobloxAxeTierId(id: string): id is RobloxAxeTierId {
  return id in ROBLOX_AXE_MAP;
}

export type AxeShowcaseId = RobloxAxeTierId | 'mystery_axe';

export const MYSTERY_AXE_SPEC = {
  id: 'mystery_axe' as const,
  name: 'Mystery Axe',
  tierLabel: 'Unknown Tier',
  badgeLabel: '???',
  damageText: '???',
  cooldownText: '???',
  priceText: '???',
  accentHex: '#67e8f9',
  totalHeight: 2.28,
  description:
    'Hidden void double-axe silhouette spawned in the Auction Fountain. Win the auction to reveal its true form!',
};

/** Pure deterministic gallery slot math (unit-tested in src/robloxAxes.test.ts). */
export function computeAxeGallerySlotX(index: number, totalSlots = 7, spacing = 1.72): number {
  return (index - (totalSlots - 1) * 0.5) * spacing;
}

function createWoodHaftTextures(
  tintHex: string,
  darkHex: string,
  highlightHex: string,
  seed: number,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const rng = seededRand(seed);
  for (let i = 0; i < 64; i++) {
    const x = rng() * w;
    const lw = 1.5 + rng() * 4;
    ctx.strokeStyle = rng() > 0.35 ? darkHex : highlightHex;
    ctx.globalAlpha = rng() > 0.35 ? 0.22 + rng() * 0.28 : 0.14 + rng() * 0.18;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const cx1 = x + (rng() - 0.5) * 26;
    const cx2 = x + (rng() - 0.5) * 26;
    const ex = x + (rng() - 0.5) * 14;
    ctx.bezierCurveTo(cx1, h * 0.33, cx2, h * 0.66, ex, h);
    ctx.stroke();

    bCtx.strokeStyle = rng() > 0.5 ? '#b4b4b4' : '#4a4a4a';
    bCtx.globalAlpha = 0.4;
    bCtx.lineWidth = lw * 0.85;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(cx1, h * 0.33, cx2, h * 0.66, ex, h);
    bCtx.stroke();
  }
  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  // Wood knots
  for (let k = 0; k < 3; k++) {
    const kx = 36 + rng() * (w - 72);
    const ky = 80 + rng() * (h - 160);
    ctx.strokeStyle = darkHex;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(kx, ky, 9, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(kx, ky, 4, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;
  return { map, bumpMap };
}

/**
 * Generates crisp 512x512 procedural axe head textures (albedo + emissive + linear bump)
 * closely matched to the illustrated reference artwork for every single tier.
 */
function createAxeHeadTextures(
  tierId: RobloxAxeTierId,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture | null; bumpMap: THREE.CanvasTexture } {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = s;
  em.height = s;
  const emCtx = em.getContext('2d')!;
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, s, s);

  const b = document.createElement('canvas');
  b.width = s;
  b.height = s;
  const bCtx = b.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, s, s);

  let hasEmissive = false;
  const rng = seededRand(tierId.length * 3191 + tierId.charCodeAt(2) * 97);

  if (tierId === 'woodsman_axe') {
    // Flipped left-facing gradient: bright honed steel cutting edge on LEFT (x=0), weathered poll on RIGHT (x=s)
    const g = ctx.createLinearGradient(s, 0, 0, 0);
    g.addColorStop(0, '#4f5259');
    g.addColorStop(0.45, '#717882');
    g.addColorStop(0.76, '#9aa1aa');
    g.addColorStop(0.92, '#cbd5e1');
    g.addColorStop(1, '#f1f5f9');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Forged dimples & brush strokes
    for (let i = 0; i < 120; i++) {
      const sx = rng() * s;
      const sy = rng() * s;
      const rad = 6 + rng() * 18;
      ctx.fillStyle = rng() > 0.48 ? 'rgba(26,30,36,0.22)' : 'rgba(235,240,248,0.12)';
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = rng() > 0.5 ? 'rgba(170,170,170,0.35)' : 'rgba(85,85,85,0.35)';
      bCtx.beginPath();
      bCtx.arc(sx, sy, rad * 0.85, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Authentic reddish-brown oxidized rust patches near socket & right poll
    for (let i = 0; i < 42; i++) {
      const rx = s * 0.3 + rng() * s * 0.7;
      const ry = rng() * s;
      const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, 14 + rng() * 28);
      rg.addColorStop(0, rng() > 0.45 ? 'rgba(138, 66, 32, 0.64)' : 'rgba(92, 42, 18, 0.56)');
      rg.addColorStop(1, 'rgba(138, 66, 32, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - 44, ry - 44, 88, 88);
    }

    // Honed steel edge strip on LEFT edge with wear nicks
    const eg = ctx.createLinearGradient(s * 0.16, 0, 0, 0);
    eg.addColorStop(0, 'rgba(203,213,225,0)');
    eg.addColorStop(0.6, 'rgba(226,232,240,0.62)');
    eg.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = eg;
    ctx.fillRect(0, 0, s * 0.16, s);

    for (let i = 0; i < 65; i++) {
      ctx.strokeStyle = rng() > 0.4 ? 'rgba(25,28,34,0.38)' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.4 + rng() * 2.2;
      const sx = rng() * s;
      const sy = rng() * s;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * 76, sy + (rng() - 0.5) * 48);
      ctx.stroke();
    }
  } else if (tierId === 'iron_battleaxe') {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#f8fafc');
    g.addColorStop(0.08, '#cbd5e1');
    g.addColorStop(0.24, '#848f9c');
    g.addColorStop(0.5, '#525b66');
    g.addColorStop(0.76, '#848f9c');
    g.addColorStop(0.92, '#cbd5e1');
    g.addColorStop(1, '#f8fafc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Hammered forged steel texture & bevel line
    for (let i = 0; i < 110; i++) {
      const sx = rng() * s;
      const sy = rng() * s;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.18)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 14 + rng() * 20, 8 + rng() * 14, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = rng() > 0.5 ? 'rgba(165,165,165,0.32)' : 'rgba(95,95,95,0.32)';
      bCtx.beginPath();
      bCtx.arc(sx, sy, 10 + rng() * 14, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Crisp forged bevel arcs separating dark fuller from honed steel edges
    ctx.strokeStyle = 'rgba(241,245,249,0.52)';
    ctx.lineWidth = 8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      if (side < 0) {
        ctx.moveTo(s * 0.14, 0);
        ctx.quadraticCurveTo(s * 0.25, s * 0.5, s * 0.14, s);
      } else {
        ctx.moveTo(s * 0.86, 0);
        ctx.quadraticCurveTo(s * 0.75, s * 0.5, s * 0.86, s);
      }
      ctx.stroke();
    }

    // Subtle steel battle scratches
    for (let i = 0; i < 55; i++) {
      ctx.strokeStyle = rng() > 0.4 ? 'rgba(20,26,34,0.28)' : 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.6;
      const y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(rng() * s * 0.3, y);
      ctx.lineTo(s * (0.2 + rng() * 0.75), y + (rng() - 0.5) * 32);
      ctx.stroke();
    }
  } else if (tierId === 'emerald_greataxe') {
    hasEmissive = true;
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#ecfdf5');
    g.addColorStop(0.08, '#86efac');
    g.addColorStop(0.24, '#10b981');
    g.addColorStop(0.42, '#044734');
    g.addColorStop(0.5, '#022c22');
    g.addColorStop(0.58, '#044734');
    g.addColorStop(0.76, '#10b981');
    g.addColorStop(0.92, '#86efac');
    g.addColorStop(1, '#ecfdf5');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Rich faceted crystalline inner facets
    for (const side of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const y0 = (i / 12) * s;
        const y1 = ((i + 1) / 12) * s;
        const xEdge = side < 0 ? 0 : s;
        const xIn = side < 0 ? s * (0.22 + rng() * 0.14) : s * (0.78 - rng() * 0.14);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(167,243,208,0.26)' : 'rgba(6,78,59,0.32)';
        ctx.beginPath();
        ctx.moveTo(xEdge, y0);
        ctx.lineTo(xIn, (y0 + y1) * 0.5);
        ctx.lineTo(xEdge, y1);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Carved decorative emerald leaf/spiral filigree matching reference!
    const drawFiligree = (target: CanvasRenderingContext2D, bumpMode: boolean) => {
      target.save();
      target.strokeStyle = bumpMode ? '#e5e5e5' : 'rgba(209, 250, 229, 0.85)';
      target.lineWidth = bumpMode ? 9 : 6;
      target.lineCap = 'round';
      for (const side of [-1, 1]) {
        const cx = side < 0 ? s * 0.2 : s * 0.8;
        const dir = side < 0 ? 1 : -1;
        // Upper curl
        target.beginPath();
        target.moveTo(cx + dir * 24, s * 0.24);
        target.bezierCurveTo(cx - dir * 56, s * 0.14, cx - dir * 68, s * 0.34, cx - dir * 22, s * 0.41);
        target.stroke();
        // Lower curl
        target.beginPath();
        target.moveTo(cx + dir * 24, s * 0.76);
        target.bezierCurveTo(cx - dir * 56, s * 0.86, cx - dir * 68, s * 0.66, cx - dir * 22, s * 0.59);
        target.stroke();
        // Center inner arc & bright gem vein
        target.beginPath();
        target.moveTo(cx - dir * 26, s * 0.5);
        target.lineTo(cx - dir * 66, s * 0.5);
        target.stroke();
        // Outer etched bevel groove
        target.lineWidth = bumpMode ? 6 : 4;
        target.beginPath();
        target.moveTo(cx - dir * 48, s * 0.12);
        target.quadraticCurveTo(cx - dir * 94, s * 0.5, cx - dir * 48, s * 0.88);
        target.stroke();
      }
      target.restore();
    };
    drawFiligree(ctx, false);
    drawFiligree(bCtx, true);

    // Subtle emissive edge glow & glowing filigree lines
    const eg = emCtx.createLinearGradient(0, 0, s, 0);
    eg.addColorStop(0, '#6ee7b7');
    eg.addColorStop(0.14, '#10b981');
    eg.addColorStop(0.38, '#022c22');
    eg.addColorStop(0.62, '#022c22');
    eg.addColorStop(0.86, '#10b981');
    eg.addColorStop(1, '#6ee7b7');
    emCtx.fillStyle = eg;
    emCtx.fillRect(0, 0, s, s);
    drawFiligree(emCtx, false);

    // Sparkling crystal specks
    for (let i = 0; i < 42; i++) {
      const sx = rng() * s;
      const sy = rng() * s;
      drawFourPointStar(ctx, sx, sy, 5 + rng() * 6, 1.4, 'rgba(236,253,245,0.8)');
    }
  } else if (tierId === 'void_cleaver') {
    hasEmissive = true;
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#e9d5ff');
    g.addColorStop(0.06, '#a855f7');
    g.addColorStop(0.18, '#3b1c5f');
    g.addColorStop(0.45, '#190f2b');
    g.addColorStop(0.76, '#361957');
    g.addColorStop(0.92, '#9333ea');
    g.addColorStop(1, '#e9d5ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Obsidian facets & cracks
    for (let i = 0; i < 38; i++) {
      const fx = rng() * s;
      const fy = rng() * s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(88, 28, 135, 0.25)' : 'rgba(8, 4, 18, 0.42)';
      ctx.beginPath();
      ctx.moveTo(fx, fy - 24);
      ctx.lineTo(fx + 32, fy);
      ctx.lineTo(fx, fy + 24);
      ctx.lineTo(fx - 32, fy);
      ctx.closePath();
      ctx.fill();
      bCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#505050';
      bCtx.fillRect(fx - 12, fy - 12, 24, 24);
    }

    // Glowing arcane rune ring sweeping along the big LEFT crescent blade (matches reference!)
    const drawVoidRunes = (target: CanvasRenderingContext2D, glow: boolean) => {
      target.save();
      target.strokeStyle = glow ? '#f5d0fe' : '#e879f9';
      target.lineWidth = glow ? 8 : 5;
      target.lineCap = 'round';
      target.lineJoin = 'round';
      target.shadowColor = '#d946ef';
      target.shadowBlur = glow ? 22 : 10;

      // 6 sculpted glyphs curving cleanly inside the dark left crescent belly
      const runeCenters: Array<[number, number]> = [
        [126, 126],
        [104, 188],
        [94, 250],
        [98, 312],
        [112, 370],
        [130, 418],
      ];
      runeCenters.forEach(([cx, cy], idx) => {
        target.save();
        target.translate(cx, cy);
        target.rotate((idx - 2.5) * -0.14);
        target.beginPath();
        if (idx % 3 === 0) {
          target.moveTo(-14, -18);
          target.lineTo(14, 0);
          target.lineTo(-10, 18);
          target.moveTo(0, -18);
          target.lineTo(0, 18);
        } else if (idx % 3 === 1) {
          target.moveTo(0, -20);
          target.lineTo(15, 0);
          target.lineTo(0, 20);
          target.lineTo(-15, 0);
          target.closePath();
          target.moveTo(-18, 0);
          target.lineTo(18, 0);
        } else {
          target.moveTo(-14, -16);
          target.lineTo(14, -16);
          target.moveTo(0, -16);
          target.lineTo(0, 18);
          target.moveTo(-12, 8);
          target.lineTo(14, 18);
        }
        target.stroke();
        target.restore();
      });

      // Twin fierce glowing rune slashes on the smaller right jagged wing blade
      for (const [rx, ry, ang] of [
        [s - 82, 226, 0.3],
        [s - 68, 286, -0.2],
      ]) {
        target.save();
        target.translate(rx, ry);
        target.rotate(ang);
        target.beginPath();
        target.moveTo(-10, -16);
        target.lineTo(12, 0);
        target.lineTo(-8, 16);
        target.stroke();
        target.restore();
      }
      target.restore();
    };
    drawVoidRunes(ctx, false);
    drawVoidRunes(bCtx, false);

    emCtx.fillStyle = '#090312';
    emCtx.fillRect(0, 0, s, s);
    // Bright neon violet razor edge glow
    const le = emCtx.createLinearGradient(0, 0, 56, 0);
    le.addColorStop(0, '#f5d0fe');
    le.addColorStop(0.5, '#a855f7');
    le.addColorStop(1, 'rgba(0,0,0,0)');
    emCtx.fillStyle = le;
    emCtx.fillRect(0, 0, 56, s);
    const re = emCtx.createLinearGradient(s, 0, s - 48, 0);
    re.addColorStop(0, '#e879f9');
    re.addColorStop(0.5, '#7e22ce');
    re.addColorStop(1, 'rgba(0,0,0,0)');
    emCtx.fillStyle = re;
    emCtx.fillRect(s - 48, 0, 48, s);
    drawVoidRunes(emCtx, true);
  } else if (tierId === 'sunfire_waraxe') {
    hasEmissive = true;
    // Deep volcanic bronze/obsidian magma field bursting with blazing white-gold cracks!
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.08, '#f59e0b');
    g.addColorStop(0.24, '#ea580c');
    g.addColorStop(0.42, '#7c2d12');
    g.addColorStop(0.5, '#451a03');
    g.addColorStop(0.58, '#7c2d12');
    g.addColorStop(0.76, '#ea580c');
    g.addColorStop(0.92, '#f59e0b');
    g.addColorStop(1, '#fef9c3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Blazing cracked molten magma core cells
    const drawMagmaField = (target: CanvasRenderingContext2D, glow: boolean) => {
      target.save();
      target.lineCap = 'round';
      target.lineJoin = 'round';

      // Molten bright glowing crescent pools near edges
      for (const side of [0, 1]) {
        const px = side === 0 ? s * 0.14 : s * 0.86;
        const rg = target.createRadialGradient(px, s * 0.5, 16, px, s * 0.5, 165);
        rg.addColorStop(0, glow ? 'rgba(254,249,195,0.95)' : 'rgba(253,224,71,0.85)');
        rg.addColorStop(0.42, glow ? 'rgba(249,115,22,0.82)' : 'rgba(234,88,12,0.68)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        target.fillStyle = rg;
        target.fillRect(0, 0, s, s);
      }

      target.shadowColor = '#f97316';
      target.shadowBlur = glow ? 26 : 12;

      const paths: Array<Array<[number, number]>> = [
        [
          [38, 60],
          [86, 118],
          [64, 184],
          [116, 256],
          [72, 336],
          [112, 412],
          [48, 460],
        ],
        [
          [86, 118],
          [142, 134],
          [184, 186],
        ],
        [
          [64, 184],
          [28, 224],
          [56, 286],
        ],
        [
          [116, 256],
          [174, 274],
          [144, 344],
        ],
        [
          [72, 336],
          [134, 358],
          [176, 404],
        ],
      ];
      for (const side of [0, 1]) {
        for (const pts of paths) {
          target.strokeStyle = glow ? '#f97316' : '#ea580c';
          target.lineWidth = glow ? 18 : 13;
          target.beginPath();
          pts.forEach(([px, py], i) => {
            const x = side === 0 ? px : s - px;
            if (i === 0) target.moveTo(x, py);
            else target.lineTo(x, py);
          });
          target.stroke();

          target.strokeStyle = glow ? '#fef9c3' : '#fde047';
          target.lineWidth = glow ? 6.5 : 4.5;
          target.beginPath();
          pts.forEach(([px, py], i) => {
            const x = side === 0 ? px : s - px;
            if (i === 0) target.moveTo(x, py);
            else target.lineTo(x, py);
          });
          target.stroke();
        }
      }
      target.restore();
    };
    drawMagmaField(ctx, false);

    // Ornate golden forged trim arc along cutting edge
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(10, s);
    ctx.moveTo(s - 10, 0);
    ctx.lineTo(s - 10, s);
    ctx.stroke();

    emCtx.fillStyle = '#3b0a04';
    emCtx.fillRect(0, 0, s, s);
    drawMagmaField(emCtx, true);

    for (let i = 0; i < 40; i++) {
      bCtx.fillStyle = rng() > 0.5 ? '#c8c8c8' : '#404040';
      bCtx.fillRect(rng() * s, rng() * s, 18, 18);
    }
  } else {
    // Cosmic Doomsday: deep galaxy nebula + crystalline icy-cyan edge + bright glowing constellations!
    hasEmissive = true;
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.24, '#312e81');
    g.addColorStop(0.5, '#581c87');
    g.addColorStop(0.76, '#1d4ed8');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Vibrant nebula cloud plumes
    for (const [nx, ny, rad, col] of [
      [108, 152, 165, 'rgba(103, 232, 249, 0.56)'],
      [404, 178, 165, 'rgba(244, 114, 182, 0.52)'],
      [130, 344, 155, 'rgba(192, 132, 252, 0.58)'],
      [388, 358, 160, 'rgba(56, 189, 248, 0.54)'],
      [256, 256, 150, 'rgba(129, 140, 248, 0.42)'],
    ] as const) {
      const rg = ctx.createRadialGradient(nx, ny, 8, nx, ny, rad);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, s, s);
      emCtx.fillStyle = rg;
      emCtx.fillRect(0, 0, s, s);
    }

    // Bright icy-white crystalline cutting edges
    const lg = ctx.createLinearGradient(0, 0, 56, 0);
    lg.addColorStop(0, '#ffffff');
    lg.addColorStop(0.35, '#7dd3fc');
    lg.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, 56, s);
    emCtx.fillStyle = lg;
    emCtx.fillRect(0, 0, 56, s);

    const rg = ctx.createLinearGradient(s, 0, s - 56, 0);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.35, '#c084fc');
    rg.addColorStop(1, 'rgba(192,132,252,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(s - 56, 0, 56, s);
    emCtx.fillStyle = rg;
    emCtx.fillRect(s - 56, 0, 56, s);

    // Rich twinkling star field
    for (let i = 0; i < 160; i++) {
      const sx = rng() * s;
      const sy = rng() * s;
      const rad = 1 + rng() * 2.8;
      ctx.fillStyle = rng() > 0.25 ? '#ffffff' : '#bae6fd';
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
      emCtx.fillStyle = '#e0f2fe';
      emCtx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
    }

    // Crisp connected constellations on both cosmic wings
    const drawConstellations = (target: CanvasRenderingContext2D) => {
      const leftPts: Array<[number, number]> = [
        [54, 92],
        [124, 152],
        [86, 236],
        [152, 294],
        [78, 366],
        [136, 424],
      ];
      const rightPts = leftPts.map(([px, py]) => [s - px, py] as [number, number]);
      for (const pts of [leftPts, rightPts]) {
        target.save();
        target.strokeStyle = 'rgba(224, 242, 254, 0.94)';
        target.lineWidth = 4;
        target.shadowColor = '#67e8f9';
        target.shadowBlur = 14;
        target.beginPath();
        pts.forEach(([px, py], i) => {
          if (i === 0) target.moveTo(px, py);
          else target.lineTo(px, py);
        });
        target.moveTo(pts[1][0], pts[1][1]);
        target.lineTo(pts[3][0], pts[3][1]);
        target.stroke();
        for (const [px, py] of pts) {
          drawFourPointStar(target, px, py, 16, 4.2, '#ffffff');
        }
        target.restore();
      }
    };
    drawConstellations(ctx);
    drawConstellations(emCtx);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;

  let emissiveMap: THREE.CanvasTexture | null = null;
  if (hasEmissive) {
    emissiveMap = new THREE.CanvasTexture(em);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = maxAnisotropy;
  }
  return { map, emissiveMap, bumpMap };
}

/** Single-bit forged hatchet head facing LEFT (cutting edge -X, hammered poll +X) matching reference. */
function createWoodsmanHeadShape(span: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const pollX = span * 0.3;
  const edgeX = -span * 0.72;
  const hh = h * 0.5;
  s.moveTo(pollX, -hh * 0.36);
  s.quadraticCurveTo(pollX + 0.04, 0, pollX, hh * 0.36);
  s.lineTo(0, hh * 0.36);
  s.quadraticCurveTo(edgeX * 0.42, hh * 0.58, edgeX * 0.88, hh * 1.04);
  // Subtle authentic weathered battle notch along curved LEFT cutting edge
  s.quadraticCurveTo(edgeX * 1.02, hh * 0.42, edgeX * 0.98, hh * 0.08);
  s.lineTo(edgeX * 0.9, -hh * 0.02);
  s.lineTo(edgeX * 0.99, -hh * 0.14);
  s.quadraticCurveTo(edgeX * 1.04, -hh * 0.54, edgeX * 0.86, -hh * 0.98);
  s.quadraticCurveTo(edgeX * 0.42, -hh * 0.52, 0, -hh * 0.32);
  s.closePath();
  return s;
}

/** Bold forged double-bit crescent iron battleaxe head (Common). */
function createIronDoubleBitShape(halfSpan: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h * 0.5;
  s.moveTo(0, hh * 0.36);
  s.quadraticCurveTo(halfSpan * 0.36, hh * 0.46, halfSpan * 0.88, hh * 0.96);
  s.quadraticCurveTo(halfSpan * 1.08, hh * 0.18, halfSpan * 0.98, -hh * 0.08);
  s.lineTo(halfSpan * 0.92, -hh * 0.16);
  s.lineTo(halfSpan * 0.99, -hh * 0.28);
  s.quadraticCurveTo(halfSpan * 1.04, -hh * 0.62, halfSpan * 0.86, -hh * 0.94);
  s.quadraticCurveTo(halfSpan * 0.36, -hh * 0.46, 0, -hh * 0.36);
  s.quadraticCurveTo(-halfSpan * 0.36, -hh * 0.46, -halfSpan * 0.86, -hh * 0.94);
  s.quadraticCurveTo(-halfSpan * 1.08, -hh * 0.2, -halfSpan * 0.99, hh * 0.22);
  s.lineTo(-halfSpan * 0.91, hh * 0.32);
  s.lineTo(-halfSpan * 0.97, hh * 0.44);
  s.quadraticCurveTo(-halfSpan * 0.96, hh * 0.72, -halfSpan * 0.88, hh * 0.96);
  s.quadraticCurveTo(-halfSpan * 0.36, hh * 0.46, 0, hh * 0.36);
  s.closePath();
  return s;
}

/** Ornate sculpted Emerald Greataxe double-blade shape with curved lower beard horns. */
function createEmeraldAxeShape(halfSpan: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h * 0.5;
  s.moveTo(0, hh * 0.34);
  s.quadraticCurveTo(halfSpan * 0.38, hh * 0.48, halfSpan * 0.86, hh * 1.02);
  s.quadraticCurveTo(halfSpan * 1.12, 0, halfSpan * 0.86, -hh * 1.02);
  s.quadraticCurveTo(halfSpan * 0.42, -hh * 0.48, 0, -hh * 0.34);
  s.quadraticCurveTo(-halfSpan * 0.42, -hh * 0.48, -halfSpan * 0.86, -hh * 1.02);
  s.quadraticCurveTo(-halfSpan * 1.12, 0, -halfSpan * 0.86, hh * 1.02);
  s.quadraticCurveTo(-halfSpan * 0.38, hh * 0.48, 0, hh * 0.34);
  s.closePath();
  return s;
}

/**
 * ICONIC ASYMMETRICAL VOID CLEAVER silhouette directly matching reference image 1:
 * Giant sweeping curved crescent blade on the left (tall hooked top horn curling over,
 * serrated lower beard) + smaller menacing jagged wing-hook blade on the right!
 */
function createVoidCleaverAsymShape(halfSpan: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h * 0.5;
  // Start at top-center behind demon skull horn
  s.moveTo(0, hh * 0.3);
  // Right smaller jagged wing-hook blade
  s.quadraticCurveTo(halfSpan * 0.28, hh * 0.46, halfSpan * 0.48, hh * 0.32);
  s.lineTo(halfSpan * 0.68, hh * 0.48);
  s.quadraticCurveTo(halfSpan * 0.94, hh * 0.22, halfSpan * 0.96, -hh * 0.04);
  s.lineTo(halfSpan * 0.68, hh * 0.06);
  s.lineTo(halfSpan * 0.56, -hh * 0.14);
  s.lineTo(halfSpan * 0.34, -hh * 0.08);
  s.lineTo(0, -hh * 0.24);
  // Left MASSIVE curved crescent blade with sweeping top horn & jagged lower beard
  s.lineTo(-halfSpan * 0.32, -hh * 0.38);
  s.lineTo(-halfSpan * 0.44, -hh * 0.68);
  s.lineTo(-halfSpan * 0.62, -hh * 0.56);
  s.quadraticCurveTo(-halfSpan * 0.88, -hh * 0.88, -halfSpan * 0.78, -hh * 1.06);
  // Big dramatic curved outer crescent edge sweeping all the way up over the top horn!
  s.quadraticCurveTo(-halfSpan * 1.24, -hh * 0.22, -halfSpan * 1.12, hh * 0.58);
  s.quadraticCurveTo(-halfSpan * 0.94, hh * 1.18, -halfSpan * 0.42, hh * 1.24);
  // Hooked inner upper notch returning cleanly to center skull
  s.quadraticCurveTo(-halfSpan * 0.62, hh * 0.78, -halfSpan * 0.34, hh * 0.44);
  s.lineTo(-halfSpan * 0.16, hh * 0.52);
  s.closePath();
  return s;
}

/** Towering horned double-wing silhouette for Legendary Sunfire Waraxe. */
function createSunfireWaraxeShape(halfSpan: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h * 0.5;
  s.moveTo(0, hh * 0.34);
  s.quadraticCurveTo(halfSpan * 0.34, hh * 0.52, halfSpan * 0.76, hh * 1.08);
  s.quadraticCurveTo(halfSpan * 0.68, hh * 0.62, halfSpan * 0.92, hh * 0.32);
  s.quadraticCurveTo(halfSpan * 1.12, 0, halfSpan * 0.92, -hh * 0.36);
  s.quadraticCurveTo(halfSpan * 0.68, -hh * 0.66, halfSpan * 0.78, -hh * 1.08);
  s.quadraticCurveTo(halfSpan * 0.38, -hh * 0.48, 0, -hh * 0.34);
  s.quadraticCurveTo(-halfSpan * 0.38, -hh * 0.48, -halfSpan * 0.78, -hh * 1.08);
  s.quadraticCurveTo(-halfSpan * 0.68, -hh * 0.66, -halfSpan * 0.92, -hh * 0.36);
  s.quadraticCurveTo(-halfSpan * 1.12, 0, -halfSpan * 0.92, hh * 0.32);
  s.quadraticCurveTo(-halfSpan * 0.68, hh * 0.62, -halfSpan * 0.76, hh * 1.08);
  s.quadraticCurveTo(-halfSpan * 0.34, hh * 0.52, 0, hh * 0.34);
  s.closePath();
  return s;
}

/**
 * Faceted open-center crystalline double-axe silhouette for Cosmic Doomsday
 * featuring an actual HOLLOW circular hole in the middle framing the 3D ringed Saturn planet!
 */
function createCosmicDoomsdayShape(halfSpan: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h * 0.5;
  s.moveTo(0, hh * 0.46);
  s.lineTo(halfSpan * 0.36, hh * 0.56);
  s.lineTo(halfSpan * 0.8, hh * 1.08);
  s.lineTo(halfSpan * 1.06, hh * 0.32);
  s.lineTo(halfSpan * 1.0, 0);
  s.lineTo(halfSpan * 1.06, -hh * 0.34);
  s.lineTo(halfSpan * 0.8, -hh * 1.08);
  s.lineTo(halfSpan * 0.36, -hh * 0.56);
  s.lineTo(0, -hh * 0.46);
  s.lineTo(-halfSpan * 0.36, -hh * 0.56);
  s.lineTo(-halfSpan * 0.8, -hh * 1.08);
  s.lineTo(-halfSpan * 1.06, -hh * 0.34);
  s.lineTo(-halfSpan * 1.0, 0);
  s.lineTo(-halfSpan * 1.06, hh * 0.32);
  s.lineTo(-halfSpan * 0.8, hh * 1.08);
  s.lineTo(-halfSpan * 0.36, hh * 0.56);
  s.closePath();

  // Open circular portal cutout right in the center for the glowing Saturn planet!
  const hole = new THREE.Path();
  hole.absarc(0, 0, Math.min(halfSpan, hh) * 0.36, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/** Dramatic horned double-cleaver silhouette for the Mystery Axe (`???`). */
function createMysteryAxeSilhouetteShape(halfSpan: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h * 0.5;
  s.moveTo(0, hh * 0.32);
  s.quadraticCurveTo(halfSpan * 0.34, hh * 0.46, halfSpan * 0.72, hh * 1.04);
  s.quadraticCurveTo(halfSpan * 0.82, hh * 0.44, halfSpan * 1.06, hh * 0.08);
  s.quadraticCurveTo(halfSpan * 0.86, -hh * 0.28, halfSpan * 0.96, -hh * 0.58);
  s.lineTo(halfSpan * 0.58, -hh * 0.42);
  s.lineTo(halfSpan * 0.44, -hh * 0.68);
  s.quadraticCurveTo(halfSpan * 0.26, -hh * 0.34, 0, -hh * 0.36);
  s.quadraticCurveTo(-halfSpan * 0.26, -hh * 0.34, -halfSpan * 0.44, -hh * 0.68);
  s.lineTo(-halfSpan * 0.58, -hh * 0.42);
  s.lineTo(-halfSpan * 0.96, -hh * 0.58);
  s.quadraticCurveTo(-halfSpan * 0.86, -hh * 0.28, -halfSpan * 1.06, hh * 0.08);
  s.quadraticCurveTo(-halfSpan * 0.82, hh * 0.44, -halfSpan * 0.72, hh * 1.04);
  s.quadraticCurveTo(-halfSpan * 0.34, hh * 0.46, 0, hh * 0.32);
  s.closePath();
  return s;
}

/** Sculpted Fierce Horned Void Demon Skull centerpiece matching Epic Void Cleaver. */
function createAxeVoidSkull(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): THREE.Group {
  const skull = new THREE.Group();
  const boneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7e6ba1, roughness: 0.3, metalness: 0.56 }));
  const darkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x160c26, roughness: 0.42, metalness: 0.72 }));
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xe879f9,
      emissiveIntensity: 3.4,
      roughness: 0.1,
    }),
  );

  // Tapered diamond skull cranium + sharp pointed jaw (no blocky box look!)
  const cranium = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.135, 1)), boneMat);
  cranium.scale.set(0.95, 1.05, 0.78);
  cranium.position.set(0, 0.03, 0.02);
  const jaw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.088, 0.145, 5)), boneMat);
  jaw.rotation.x = Math.PI;
  jaw.scale.set(1.0, 1.0, 0.72);
  jaw.position.set(0, -0.09, 0.025);
  skull.add(cranium, jaw);

  // Curved crown spike crest
  const crownSpike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.034, 0.18, 5)), boneMat);
  crownSpike.position.set(0, 0.18, 0.02);
  skull.add(crownSpike);

  for (const side of [-1, 1]) {
    // Deep angular brow plate + V-slanted glowing neon-magenta demon eyes
    const brow = new THREE.Mesh(trackGeo(rbox(0.11, 0.028, 0.09, 0.008)), darkMat);
    brow.position.set(side * 0.048, 0.068, 0.085);
    brow.rotation.z = side * 0.36;
    skull.add(brow);

    const eye = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.065, 4)), eyeMat);
    eye.position.set(side * 0.046, 0.028, 0.105);
    eye.rotation.z = side * -1.24;
    skull.add(eye);

    // Sweeping curved demon horns via TubeGeometry
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.085, 0.08, 0.01),
      new THREE.Vector3(side * 0.16, 0.14, 0.0),
      new THREE.Vector3(side * 0.21, 0.24, -0.01),
    ]);
    const horn = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(hornCurve, 12, 0.022, 7, false)), darkMat);
    skull.add(horn);

    const hornTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.08, 6)), boneMat);
    hornTip.position.set(side * 0.22, 0.268, -0.01);
    hornTip.rotation.z = side * -0.45;
    skull.add(hornTip);
  }
  return skull;
}

export interface RobloxAxeMeshHandle {
  group: THREE.Group;
  spec: RobloxAxeSpec;
  update: (dt: number, elapsedTime: number, spin?: boolean) => void;
  dispose: () => void;
}

/**
 * Builds a high-detail composite 3D Roblox Axe faithfully matching the 6 tiers
 * in the attached reference artwork. Origin at bottom-center of pommel.
 */
export function createRobloxAxeMesh(
  tierId: RobloxAxeTierId,
  maxAnisotropy: number,
  enableParticles = true,
): RobloxAxeMeshHandle {
  const spec = ROBLOX_AXE_MAP[tierId];
  const group = new THREE.Group();
  group.name = `RobloxAxe_${tierId}`;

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

  // --- 1. Sculpted Haft (S-curved for Woodsman & Void Cleaver; galaxy shaft for Cosmic) ---
  const shaftH = spec.totalHeight - 0.18;
  const headY = spec.totalHeight - spec.headHeight * 0.52;

  const { map: headMap, emissiveMap: headEm, bumpMap: headBump } = createAxeHeadTextures(tierId, maxAnisotropy);
  texs.push(headMap, headBump);
  if (headEm) texs.push(headEm);

  let haftMat: THREE.MeshStandardMaterial;
  if (tierId === 'cosmic_doomsday') {
    haftMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: headMap,
        emissive: 0xffffff,
        emissiveMap: headEm ?? null,
        emissiveIntensity: 0.72,
        roughness: 0.24,
        metalness: 0.55,
      }),
    );
  } else {
    const woodPair = createWoodHaftTextures(
      tierId === 'woodsman_axe'
        ? '#92613f'
        : tierId === 'void_cleaver'
          ? '#4b3b52'
          : tierId === 'emerald_greataxe'
            ? '#7c5334'
            : tierId === 'sunfire_waraxe'
              ? '#6e3f24'
              : '#7d5235',
      tierId === 'void_cleaver' ? '#1e1626' : '#3a1f10',
      tierId === 'void_cleaver' ? '#7b6885' : '#c08552',
      tierId.length * 421,
      maxAnisotropy,
    );
    texs.push(woodPair.map, woodPair.bumpMap);
    haftMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: woodPair.map,
        bumpMap: woodPair.bumpMap,
        bumpScale: 0.015,
        roughness: 0.78,
        metalness: 0.06,
      }),
    );
  }

  // Sculpted ergonomic variable-radius oval haft (S-curved for Woodsman & Void Cleaver; subtle straight taper for others)
  let shaftCurve: THREE.CatmullRomCurve3 | null = null;
  if (tierId === 'woodsman_axe' || tierId === 'void_cleaver') {
    const sway = tierId === 'woodsman_axe' ? 0.058 : 0.074;
    const topStop = tierId === 'void_cleaver' ? headY - 0.06 : shaftH + 0.06;
    shaftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-sway * 0.78, 0.04, 0),
      new THREE.Vector3(-sway * 0.34, topStop * 0.32, 0),
      new THREE.Vector3(sway * 0.42, topStop * 0.68, 0),
      new THREE.Vector3(0, topStop, 0),
    ]);
    const shaft = new THREE.Mesh(
      trackGeo(createTaperedCurvedHaftGeometry(shaftCurve, spec.shaftRadius, 28, 16, 0.78)),
      haftMat,
    );
    shaft.castShadow = true;
    group.add(shaft);
  } else if (tierId === 'cosmic_doomsday') {
    // Open-portal lower shaft stops cleanly beneath the Saturn circular bezel so Saturn floats in 100% open air!
    const lowerLen = Math.max(0.4, headY - 0.24 - 0.04);
    const cosmicCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0),
      new THREE.Vector3(0, 0.04 + lowerLen * 0.35, 0),
      new THREE.Vector3(0, 0.04 + lowerLen * 0.7, 0),
      new THREE.Vector3(0, 0.04 + lowerLen, 0),
    ]);
    const shaft = new THREE.Mesh(
      trackGeo(createTaperedCurvedHaftGeometry(cosmicCurve, spec.shaftRadius, 24, 16, 0.82)),
      haftMat,
    );
    shaft.castShadow = true;
    group.add(shaft);
  } else {
    const straightCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0),
      new THREE.Vector3(0, 0.04 + shaftH * 0.34, 0),
      new THREE.Vector3(0, 0.04 + shaftH * 0.68, 0),
      new THREE.Vector3(0, 0.04 + shaftH, 0),
    ]);
    const shaft = new THREE.Mesh(
      trackGeo(createTaperedCurvedHaftGeometry(straightCurve, spec.shaftRadius, 24, 16, 0.8)),
      haftMat,
    );
    shaft.castShadow = true;
    group.add(shaft);
  }

  // Sculpted 3D Cloth / Leather Wrap Grip (distinct tactile relief on every tier!)
  if (tierId === 'woodsman_axe' && shaftCurve) {
    group.add(createWoodsmanClothWrapGroup(shaftCurve, spec.shaftRadius, trackGeo, trackMat));
  } else if (tierId === 'iron_battleaxe') {
    group.add(
      createSculptedLeatherWrapGroup(
        null,
        0.16,
        shaftH * 0.42,
        shaftH,
        spec.shaftRadius,
        8,
        0x5a341d,
        0x94a3b8,
        trackGeo,
        trackMat,
      ),
    );
  } else if (tierId === 'emerald_greataxe') {
    group.add(
      createSculptedLeatherWrapGroup(
        null,
        0.2,
        shaftH * 0.44,
        shaftH,
        spec.shaftRadius,
        9,
        0x166534,
        0xf59e0b,
        trackGeo,
        trackMat,
      ),
    );
  } else if (tierId === 'void_cleaver' && shaftCurve) {
    group.add(
      createSculptedLeatherWrapGroup(
        shaftCurve,
        0.2,
        shaftH * 0.44,
        headY - 0.06,
        spec.shaftRadius,
        10,
        0x2e1065,
        0x64748b,
        trackGeo,
        trackMat,
      ),
    );
  } else if (tierId === 'sunfire_waraxe') {
    group.add(
      createSculptedLeatherWrapGroup(
        null,
        0.26,
        shaftH * 0.48,
        shaftH,
        spec.shaftRadius,
        10,
        0x7c2d12,
        0xfbbf24,
        trackGeo,
        trackMat,
      ),
    );
  }

  // Decorative Metallic Collars / Ferrules (sharp low roughness contrast!)
  const trimColor =
    tierId === 'woodsman_axe'
      ? 0x6b7280
      : tierId === 'iron_battleaxe'
        ? 0x94a3b8
        : tierId === 'void_cleaver'
          ? 0x3b2c52
          : tierId === 'cosmic_doomsday'
            ? 0xa5f3fc
            : tierId === 'emerald_greataxe'
              ? 0xd97706
              : 0xb45309;
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: tierId === 'woodsman_axe' ? 0.56 : 0.24,
      metalness: tierId === 'woodsman_axe' ? 0.72 : 0.88,
      emissive: tierId === 'cosmic_doomsday' ? 0x38bdf8 : tierId === 'sunfire_waraxe' ? 0x7c2d12 : 0x000000,
      emissiveIntensity: tierId === 'cosmic_doomsday' ? 0.42 : tierId === 'sunfire_waraxe' ? 0.16 : 0,
    }),
  );

  const collarHeights =
    tierId === 'woodsman_axe'
      ? [headY - spec.headHeight * 0.36]
      : tierId === 'cosmic_doomsday'
        ? [0.22, shaftH * 0.42, headY - 0.32]
        : [shaftH * 0.09 + 0.04, shaftH * 0.46 + 0.04, headY - spec.headHeight * 0.38];

  for (const cy of collarHeights) {
    const tCollar = Math.min(0.95, Math.max(0.05, cy / shaftH));
    const rCollar = evaluateAxeHaftRadius(spec.shaftRadius, tCollar) * 1.18;
    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(rCollar * 1.04, rCollar, 0.054, 16)),
      trimMat,
    );
    collar.scale.set(1.0, 1.0, 0.84);
    collar.position.y = cy;
    if (shaftCurve) {
      const pt = shaftCurve.getPoint(Math.min(0.95, Math.max(0.05, cy / (tierId === 'void_cleaver' ? headY - 0.06 : shaftH + 0.06))));
      collar.position.set(pt.x, pt.y, 0);
    }
    group.add(collar);
  }

  // Grounded rounded wood/iron end-cap butt for Normal/Common; glowing diamond crystal pommel for Rare->Mythic!
  if (tierId === 'woodsman_axe' || tierId === 'iron_battleaxe') {
    const buttR = evaluateAxeHaftRadius(spec.shaftRadius, 0) * 1.04;
    const buttMat = tierId === 'woodsman_axe' ? haftMat : trimMat;
    const butt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(buttR * 0.96, buttR * 1.08, 0.065, 16)),
      buttMat,
    );
    butt.scale.set(1.0, 1.0, 0.82);
    butt.position.set(shaftCurve ? shaftCurve.getPoint(0).x : 0, 0.032, 0);
    group.add(butt);
  } else {
    const pommelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.glowColor,
        emissiveIntensity: 1.85,
        roughness: 0.14,
        metalness: 0.35,
      }),
    );
    const pommel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(spec.shaftRadius * 1.75, 0)), pommelMat);
    pommel.scale.set(1.0, 1.55, 0.8);
    pommel.position.set(shaftCurve ? shaftCurve.getPoint(0).x : 0, 0.075, 0);
    group.add(pommel);
  }

  if (tierId === 'emerald_greataxe' || tierId === 'sunfire_waraxe' || tierId === 'cosmic_doomsday') {
    const pommelRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(spec.shaftRadius * 1.7, 0.015, 8, 18)), trimMat);
    pommelRing.position.set(0, 0.14, 0);
    pommelRing.rotation.x = Math.PI / 2;
    group.add(pommelRing);
  }

  // --- 2. Extruded Sculpted Beveled Axe Head ---
  const headMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: headMap,
      bumpMap: headBump,
      bumpScale: tierId === 'woodsman_axe' ? 0.02 : 0.014,
      emissive: headEm ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveMap: headEm ?? null,
      emissiveIntensity:
        tierId === 'cosmic_doomsday'
          ? 1.55
          : tierId === 'sunfire_waraxe'
            ? 1.75
            : tierId === 'void_cleaver'
              ? 1.5
              : tierId === 'emerald_greataxe'
                ? 0.92
                : 0,
      roughness: tierId === 'woodsman_axe' ? 0.62 : tierId === 'iron_battleaxe' ? 0.28 : 0.2,
      metalness: tierId === 'woodsman_axe' ? 0.65 : tierId === 'iron_battleaxe' ? 0.88 : 0.78,
      clearcoat: tierId === 'emerald_greataxe' || tierId === 'cosmic_doomsday' ? 0.8 : 0.2,
      clearcoatRoughness: 0.16,
    }),
  );

  let headShape: THREE.Shape;
  if (tierId === 'woodsman_axe') {
    headShape = createWoodsmanHeadShape(spec.headSpan, spec.headHeight);
  } else if (tierId === 'iron_battleaxe') {
    headShape = createIronDoubleBitShape(spec.headSpan * 0.5, spec.headHeight);
  } else if (tierId === 'emerald_greataxe') {
    headShape = createEmeraldAxeShape(spec.headSpan * 0.5, spec.headHeight);
  } else if (tierId === 'void_cleaver') {
    headShape = createVoidCleaverAsymShape(spec.headSpan * 0.5, spec.headHeight);
  } else if (tierId === 'sunfire_waraxe') {
    headShape = createSunfireWaraxeShape(spec.headSpan * 0.5, spec.headHeight);
  } else {
    headShape = createCosmicDoomsdayShape(spec.headSpan * 0.5, spec.headHeight);
  }

  const edgeProfile: AxeEdgeProfile =
    tierId === 'woodsman_axe'
      ? 'woodsman_single'
      : tierId === 'void_cleaver'
        ? 'void_asym'
        : tierId === 'cosmic_doomsday'
          ? 'cosmic_portal'
          : 'double_bit';
  const maxBladeHalfZ = spec.headDepth * (tierId === 'woodsman_axe' ? 0.62 : 0.56);
  const grindWidth =
    tierId === 'woodsman_axe'
      ? spec.headSpan * 0.28
      : tierId === 'void_cleaver'
        ? spec.headSpan * 0.2
        : spec.headSpan * 0.19;
  const sampleBladeZ = createAxeThicknessSampler(headShape, {
    profile: edgeProfile,
    maxHalfZ: maxBladeHalfZ,
    edgeHalfZ: 0.002,
    grindWidth,
    curveSegments: 24,
  });

  const headGeo = trackGeo(
    createRazorTaperedAxeHeadGeometry(headShape, {
      profile: edgeProfile,
      maxHalfZ: maxBladeHalfZ,
      edgeHalfZ: 0.002,
      grindWidth,
      curveSegments: 24,
      subdividePasses: 2,
    }),
  );
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.position.y = headY;
  headMesh.castShadow = true;
  group.add(headMesh);

  // Forged top spike / crystal finial seated cleanly on top bridge
  if (tierId !== 'woodsman_axe' && tierId !== 'iron_battleaxe') {
    const finialMat =
      tierId === 'cosmic_doomsday'
        ? trackMat(
            new THREE.MeshStandardMaterial({
              color: 0xe0f2fe,
              emissive: 0x67e8f9,
              emissiveIntensity: 1.65,
              roughness: 0.14,
              metalness: 0.5,
            }),
          )
        : trimMat;
    const finialH = tierId === 'cosmic_doomsday' ? 0.36 : tierId === 'sunfire_waraxe' ? 0.32 : 0.28;
    const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.075, finialH, 6)), finialMat);
    finial.position.y = headY + (tierId === 'cosmic_doomsday' ? spec.headHeight * 0.36 : spec.headHeight * 0.24);
    group.add(finial);
  }

  // --- 3. Tier-Specific Hero Sculpted Accents, Gems, Saturn Core & Auras ---
  let ringPivot: THREE.Group | null = null;
  let ringPivotOuter: THREE.Group | null = null;
  let coronaMesh: THREE.Mesh | null = null;
  let coronaMeshBack: THREE.Mesh | null = null;
  const floatingShards: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }> = [];
  const swirlMeshes: THREE.Mesh[] = [];

  if (tierId === 'woodsman_axe') {
    // Forged iron socket wrap + top steel wedge cap
    const wedge = new THREE.Mesh(trackGeo(rbox(0.072, 0.044, 0.095, 0.008)), trimMat);
    wedge.position.y = shaftH + 0.068;
    group.add(wedge);
    const collarWrap = new THREE.Mesh(trackGeo(rbox(0.145, 0.145, spec.headDepth + 0.036, 0.016)), trimMat);
    collarWrap.position.set(-0.01, headY, 0);
    group.add(collarWrap);
  } else if (tierId === 'iron_battleaxe') {
    // Sculpted forged steel double-socket collar + top wedge dome + prominent dome rivets!
    const socket = new THREE.Mesh(trackGeo(rbox(0.19, 0.34, spec.headDepth + 0.052, 0.024)), trimMat);
    socket.position.y = headY;
    group.add(socket);
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.088, 0.075, 12)), trimMat);
    cap.position.y = headY + 0.21;
    group.add(cap);
    const rivetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.94 }));
    for (const [rx, ry, rSize] of [
      [0, -0.1, 0.026],
      [0, 0.0, 0.03],
      [0, 0.1, 0.026],
      [0.058, -0.05, 0.016],
      [-0.058, -0.05, 0.016],
      [0.058, 0.05, 0.016],
      [-0.058, 0.05, 0.016],
    ]) {
      for (const rz of [-1, 1]) {
        const rivet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(rSize, 10, 8)), rivetMat);
        rivet.scale.set(1, 1, 0.65);
        rivet.position.set(rx, headY + ry, rz * (spec.headDepth * 0.5 + 0.028));
        group.add(rivet);
      }
    }
  } else if (tierId === 'emerald_greataxe') {
    const gemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa7f3d0,
        emissive: 0x10b981,
        emissiveIntensity: 2.35,
        roughness: 0.08,
        metalness: 0.16,
      }),
    );
    const emeraldWings = createEmeraldGoldWingFrame(spec.headDepth, trimMat, gemMat, trackGeo, sampleBladeZ);
    emeraldWings.position.y = headY;
    group.add(emeraldWings);
  } else if (tierId === 'void_cleaver') {
    const skull = createAxeVoidSkull(trackGeo, trackMat);
    skull.scale.setScalar(1.24);
    skull.position.set(0.02, headY, 0.01);
    group.add(skull);

    const boneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7e6ba1, roughness: 0.3, metalness: 0.56 }));
    const glowNodeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf0abfc }));
    group.add(createVoidObsidianSpine(headY, trimMat, boneMat, glowNodeMat, trackGeo, shaftCurve));

    // Orbiting dark void shard flecks peeling off the left crescent blade
    const shardMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1033, emissive: 0x9333ea, emissiveIntensity: 1.05, roughness: 0.2 }));
    for (const [sx, sy, ph] of [
      [-0.66, headY - 0.36, 0.0],
      [-0.82, headY + 0.18, 1.7],
      [0.48, headY - 0.22, 3.1],
      [-0.36, headY + 0.64, 4.4],
      [-0.58, headY + 0.42, 2.3],
      [-0.28, headY - 0.64, 5.1],
    ]) {
      const sh = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.044, 0)), shardMat);
      sh.scale.set(0.65, 1.65, 0.65);
      sh.position.set(sx, sy, 0.08);
      group.add(sh);
      floatingShards.push({ mesh: sh, baseX: sx, baseY: sy, baseZ: 0.08, phase: ph });
    }
  } else if (tierId === 'sunfire_waraxe') {
    const sunGemMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xf97316,
        emissiveIntensity: 3.25,
        roughness: 0.08,
      }),
    );
    const dragonWings = createSunfireDragonWingFrame(spec.headDepth, trimMat, sunGemMat, trackGeo, sampleBladeZ);
    dragonWings.position.y = headY;
    group.add(dragonWings);

    // Dual layered stylized curling fire-lick halo planes radiating off both blazing wings!
    const coronaTex = createSunfireFlameSilhouetteTexture();
    texs.push(coronaTex);
    coronaMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(spec.headSpan * 1.78, spec.headHeight * 1.85)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: coronaTex,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    coronaMesh.position.set(0, headY, -0.055);
    coronaMesh.renderOrder = 6;
    group.add(coronaMesh);

    coronaMeshBack = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(spec.headSpan * 1.56, spec.headHeight * 1.62)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: coronaTex,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    coronaMeshBack.position.set(0, headY + 0.04, 0.052);
    coronaMeshBack.renderOrder = 7;
    group.add(coronaMeshBack);
  } else if (tierId === 'cosmic_doomsday') {
    // Separate 3D RAZOR-TAPERED outer icy-cyan-to-violet crystal armor border frame!
    const frameShape = createCosmicOuterCrystalFrameShape(spec.headSpan * 0.5, spec.headHeight);
    const frameGeo = trackGeo(
      createRazorTaperedAxeHeadGeometry(frameShape, {
        profile: 'cosmic_portal',
        maxHalfZ: maxBladeHalfZ + 0.012,
        edgeHalfZ: 0.0022,
        grindWidth,
        curveSegments: 24,
        subdividePasses: 1,
        edgeRefShape: headShape,
      }),
    );
    // Gradient vertex colors: rich icy-cyan crown/tips -> royal-indigo/violet flanks
    const pos = frameGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cCyan = new THREE.Color(0x7dd3fc);
    const cIndigo = new THREE.Color(0x6366f1);
    const cViolet = new THREE.Color(0xc084fc);
    const cTmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const fy = pos.getY(i) / (spec.headHeight * 0.55);
      const t = Math.max(0, Math.min(1, 0.5 - fy * 0.5));
      if (t < 0.5) {
        cTmp.copy(cCyan).lerp(cIndigo, t * 2);
      } else {
        cTmp.copy(cIndigo).lerp(cViolet, (t - 0.5) * 2);
      }
      cols[i * 3] = cTmp.r;
      cols[i * 3 + 1] = cTmp.g;
      cols[i * 3 + 2] = cTmp.b;
    }
    frameGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const crystalFrameMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        emissive: 0x4f46e5,
        emissiveIntensity: 0.42,
        roughness: 0.14,
        metalness: 0.78,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
    );
    const crystalFrame = new THREE.Mesh(frameGeo, crystalFrameMat);
    crystalFrame.position.y = headY;
    group.add(crystalFrame);

    // Open hollow center bezel framing the 3D ringed Saturn planet!
    const bezel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.245, 0.026, 10, 32)), trimMat);
    bezel.position.y = headY;
    group.add(bezel);

    const pTex = createRichSaturnTexture();
    texs.push(pTex);
    const orb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.122, 24, 20)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: pTex,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.85,
          roughness: 0.16,
          metalness: 0.2,
        }),
      ),
    );
    orb.position.y = headY;
    group.add(orb);

    // Multi-ring tilted Saturn rings + outer luminous orbital ring + tiny moon!
    ringPivot = new THREE.Group();
    ringPivot.position.y = headY;
    ringPivot.rotation.set(0.45, 0.18, -0.32);
    const innerRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.148, 0.215, 36)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xa5f3fc,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        }),
      ),
    );
    innerRing.rotation.x = Math.PI / 2;
    const outerBand = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.228, 0.265, 36)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf0abfc,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        }),
      ),
    );
    outerBand.rotation.x = Math.PI / 2;
    ringPivot.add(innerRing, outerBand);
    group.add(ringPivot);

    ringPivotOuter = new THREE.Group();
    ringPivotOuter.position.y = headY;
    ringPivotOuter.rotation.set(-0.28, 0.4, 0.48);
    const orbit = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.32, 0.008, 6, 40)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 })),
    );
    const moon = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.024, 10, 8)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    );
    moon.position.set(0.32, 0, 0);
    ringPivotOuter.add(orbit, moon);
    group.add(ringPivotOuter);

    // 2 True 3D Spiralling Iridescent Stardust Ribbons wrapping around the galaxy haft!
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const pts: THREE.Vector3[] = [];
      const phase = sIdx * Math.PI;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const angle = t * Math.PI * 3.1 + phase;
        const rad = 0.09 + Math.sin(t * Math.PI) * 0.22;
        pts.push(new THREE.Vector3(Math.cos(angle) * rad, 0.24 + t * (headY - 0.56), Math.sin(angle) * rad * 0.68));
      }
      const ribbonCurve = new THREE.CatmullRomCurve3(pts);
      const ribbonMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: sIdx === 0 ? 0x67e8f9 : 0xe879f9,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const ribbon = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(ribbonCurve, 32, 0.011, 6, false)), ribbonMat);
      ribbon.renderOrder = 8;
      group.add(ribbon);
      swirlMeshes.push(ribbon);
    }

    // Orbiting prism crystal shards flanking the shaft
    const shardMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x67e8f9,
        emissiveIntensity: 2.1,
        roughness: 0.1,
      }),
    );
    for (const [sx, sy, sz, ph] of [
      [-0.3, shaftH * 0.48, 0.1, 0.0],
      [0.32, shaftH * 0.42, -0.06, 1.5],
      [-0.24, shaftH * 0.28, 0.08, 3.0],
      [0.26, shaftH * 0.22, 0.06, 4.5],
      [0.36, headY + 0.36, 0.08, 2.2],
      [-0.38, headY - 0.28, 0.08, 5.2],
    ]) {
      const shard = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.052, 0)), shardMat);
      shard.scale.set(0.6, 1.75, 0.6);
      shard.position.set(sx, sy, sz);
      group.add(shard);
      floatingShards.push({ mesh: shard, baseX: sx, baseY: sy, baseZ: sz, phase: ph });
    }
  }

  // Lush Soft Rarity Aura behind Rare -> Mythic Axes
  if (spec.particleRate > 0) {
    const auraColors: Record<ItemRarity, [string, string]> = {
      normal: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
      common: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
      rare: ['rgba(52, 211, 153, 0.54)', 'rgba(16, 185, 129, 0.2)'],
      epic: ['rgba(217, 70, 239, 0.56)', 'rgba(126, 34, 206, 0.22)'],
      legendary: ['rgba(253, 224, 71, 0.58)', 'rgba(249, 115, 22, 0.26)'],
      mythic: ['rgba(103, 232, 249, 0.66)', 'rgba(192, 132, 252, 0.3)'],
    };
    const [coreCol, midCol] = auraColors[spec.rarity];
    const auraTex = createSoftAuraTexture(coreCol, midCol);
    texs.push(auraTex);
    const aura = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(spec.headSpan * 1.65, spec.headHeight * 1.9)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: auraTex,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    aura.position.set(0, headY, -0.09);
    aura.renderOrder = 4;
    group.add(aura);
  }

  let sparkPool: ReturnType<typeof createPixelDissolveDropPool> | null = null;
  let sparkAccum = 0;
  if (enableParticles && spec.particleRate > 0) {
    sparkPool = createPixelDissolveDropPool({
      name: `AxeParticles_${tierId}`,
      parent: group,
      colors: spec.particleColors,
      count: 26,
      cubeSize: 0.036,
      renderOrder: 12,
      trackGeo,
      trackMat,
    });
  }

  const update = (dt: number, elapsedTime: number, spin = false): void => {
    if (spin) {
      group.rotation.y += dt * 0.85;
    }
    if (ringPivot) {
      ringPivot.rotation.z = -0.32 + Math.sin(elapsedTime * 1.4) * 0.14;
      ringPivot.rotation.y = elapsedTime * 1.1;
    }
    if (ringPivotOuter) {
      ringPivotOuter.rotation.z = 0.48 + elapsedTime * 0.85;
    }
    if (coronaMesh) {
      const pulse = 0.96 + Math.sin(elapsedTime * 3.4) * 0.06;
      coronaMesh.scale.setScalar(pulse);
      coronaMesh.rotation.z = Math.sin(elapsedTime * 1.1) * 0.07;
    }
    if (coronaMeshBack) {
      const pulseB = 0.94 + Math.cos(elapsedTime * 4.2) * 0.08;
      coronaMeshBack.scale.setScalar(pulseB);
      coronaMeshBack.rotation.z = -Math.sin(elapsedTime * 1.6) * 0.09;
    }
    for (let i = 0; i < swirlMeshes.length; i++) {
      swirlMeshes[i].rotation.y = elapsedTime * (i === 0 ? 0.55 : -0.45);
    }
    for (const sh of floatingShards) {
      sh.mesh.position.y = sh.baseY + Math.sin(elapsedTime * 2.2 + sh.phase) * 0.055;
      sh.mesh.rotation.y = elapsedTime * 1.9 + sh.phase;
    }
    if (sparkPool) {
      sparkAccum += dt * spec.particleRate;
      while (sparkAccum >= 1) {
        sparkAccum -= 1;
        sparkPool.spawn({
          x: (Math.random() - 0.5) * spec.headSpan * 1.05,
          y: headY + (Math.random() - 0.5) * spec.headHeight * 0.95,
          z: (Math.random() - 0.5) * 0.22,
          vx: (Math.random() - 0.5) * 0.14,
          vy: 0.26 + Math.random() * 0.36,
          vz: (Math.random() - 0.5) * 0.12,
          maxLife: 0.55 + Math.random() * 0.55,
        });
      }
      sparkPool.update(dt, -0.05);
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

/**
 * Builds the iconic tilted pitch-black Mystery Axe (`??? — UNKNOWN TIER`) matching
 * reference image 2: dramatic horned silhouette, animated dual cyan/magenta rim glow,
 * volumetric overhead spotlight, rising iridescent mist, prominent hero + satellite
 * holographic rainbow `?` marks, and flickering RGB chromatic glitch strips!
 */
export function createMysteryAxeMesh(
  _maxAnisotropy: number,
  enableParticles = true,
  includeSpotlight = false,
): {
  group: THREE.Group;
  update: (dt: number, elapsedTime: number, spin?: boolean) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'MysteryAxe_unknown';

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
  silhouette.position.set(-0.08, 0.2, 0);
  silhouette.rotation.z = -0.45;
  group.add(silhouette);

  const voidCoreMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x05030a }));
  const rimCyanMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const rimPinkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  // Tapered Void Shaft + Faceted Pommel
  const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.064, 1.62, 8)), voidCoreMat);
  shaft.position.y = 0.8;
  const shaftRimC = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.076, 1.64, 8)), rimCyanMat);
  shaftRimC.position.set(-0.02, 0.8, -0.02);
  const shaftRimP = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.076, 1.64, 8)), rimPinkMat);
  shaftRimP.position.set(0.02, 0.8, -0.024);

  const pommel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.125, 0)), voidCoreMat);
  pommel.scale.set(0.95, 1.5, 0.68);
  pommel.position.y = 0.01;
  silhouette.add(shaft, shaftRimC, shaftRimP, pommel);

  // Fierce horned double-cleaver RAZOR-TAPERED void silhouette head
  const axeGeo = trackGeo(
    createRazorTaperedAxeHeadGeometry(createMysteryAxeSilhouetteShape(0.74, 1.18), {
      profile: 'double_bit',
      maxHalfZ: 0.048,
      edgeHalfZ: 0.002,
      grindWidth: 0.28,
      curveSegments: 22,
      subdividePasses: 2,
    }),
  );
  const axeHead = new THREE.Mesh(axeGeo, voidCoreMat);
  axeHead.position.y = 1.52;
  const axeRimC = new THREE.Mesh(axeGeo, rimCyanMat);
  axeRimC.position.set(-0.012, 1.52, -0.02);
  axeRimC.scale.set(1.028, 1.024, 0.5);
  const axeRimP = new THREE.Mesh(axeGeo, rimPinkMat);
  axeRimP.position.set(0.014, 1.52, -0.024);
  axeRimP.scale.set(1.032, 1.028, 0.5);

  const spikeGeo = trackGeo(new THREE.ConeGeometry(0.092, 0.38, 6));
  const topSpike = new THREE.Mesh(spikeGeo, voidCoreMat);
  topSpike.position.y = 1.78;
  const topSpikeRim = new THREE.Mesh(spikeGeo, rimCyanMat);
  topSpikeRim.position.set(0, 1.78, -0.025);
  topSpikeRim.scale.set(1.16, 1.08, 0.65);
  silhouette.add(axeHead, axeRimC, axeRimP, topSpike, topSpikeRim);

  // Lush Iridescent Cyan -> Violet -> Pink Mist Cloud rising from pedestal!
  const mistTex = createMysteryMistTexture();
  texs.push(mistTex);
  const mistBack = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.2, 3.0)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
  );
  mistBack.position.set(0.02, 1.15, -0.14);
  mistBack.renderOrder = 5;
  group.add(mistBack);

  const mistFront = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.75, 2.2)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
  );
  mistFront.position.set(-0.04, 0.88, 0.16);
  mistFront.rotation.z = 0.2;
  mistFront.renderOrder = 10;
  group.add(mistFront);

  // Hero foreground holographic rainbow `?` + varying satellite `?` glyphs!
  const qTexA = createQuestionMarkTexture(0);
  const qTexB = createQuestionMarkTexture(1);
  texs.push(qTexA, qTexB);

  const qConfigs = [
    { x: -0.02, y: 0.82, z: 0.28, s: 1.18, rz: 0.01, tex: qTexA, op: 0.98, phase: 0.0 },
    { x: -0.46, y: 1.48, z: 0.18, s: 0.58, rz: -0.14, tex: qTexB, op: 0.9, phase: 1.1 },
    { x: 0.54, y: 0.78, z: 0.22, s: 0.52, rz: 0.14, tex: qTexB, op: 0.86, phase: 2.3 },
    { x: 0.62, y: 1.32, z: -0.08, s: 0.36, rz: 0.08, tex: qTexA, op: 0.74, phase: 3.5 },
    { x: -0.68, y: 0.96, z: -0.06, s: 0.34, rz: -0.12, tex: qTexA, op: 0.7, phase: 4.2 },
    { x: 0.64, y: 0.22, z: 0.24, s: 0.38, rz: 0.1, tex: qTexB, op: 0.76, phase: 5.1 },
    { x: -0.64, y: 0.28, z: 0.18, s: 0.32, rz: -0.08, tex: qTexA, op: 0.72, phase: 2.9 },
  ];
  const qMeshes: Array<{ mesh: THREE.Mesh; baseY: number; baseX: number; phase: number }> = [];
  for (const cfg of qConfigs) {
    const qMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(cfg.s * 0.8, cfg.s)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: cfg.tex,
          transparent: true,
          opacity: cfg.op,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    qMesh.position.set(cfg.x, cfg.y, cfg.z);
    qMesh.rotation.z = cfg.rz;
    qMesh.renderOrder = 14;
    group.add(qMesh);
    qMeshes.push({ mesh: qMesh, baseY: cfg.y, baseX: cfg.x, phase: cfg.phase });
  }

  // Flickering horizontal RGB Chromatic Glitch Bars!
  const glitchColors = [0x22d3ee, 0xf472b6, 0xfde047, 0xc084fc];
  const glitchBars: Array<{ mesh: THREE.Mesh; baseX: number; phase: number }> = [];
  for (let i = 0; i < 12; i++) {
    const bar = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.2 + (i % 3) * 0.14, 0.024)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: glitchColors[i % glitchColors.length],
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    const bx = (i % 2 === 0 ? -1 : 1) * (0.24 + (i % 4) * 0.16);
    bar.position.set(bx, 0.04 + i * 0.2, 0.3 - (i % 3) * 0.12);
    bar.renderOrder = 15;
    group.add(bar);
    glitchBars.push({ mesh: bar, baseX: bx, phase: i * 1.37 });
  }

  // Soft Volumetric Overhead Spotlight Beam (feathered horizontally & vertically — zero hard edge!)
  if (includeSpotlight) {
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 512;
    const sCtx = sc.getContext('2d')!;
    const img = sCtx.createImageData(256, 512);
    for (let y = 0; y < 512; y++) {
      const v = y / 511; // 0 top, 1 bottom
      const vFade = Math.sin(Math.min(1, v * 1.15) * Math.PI) * (0.28 + 0.72 * Math.sin(v * Math.PI * 0.85));
      for (let x = 0; x < 256; x++) {
        const u = Math.abs((x / 255) * 2 - 1); // 0 center, 1 edge
        const hFade = Math.pow(Math.max(0, 1 - u), 2.1);
        const alpha = Math.round(Math.min(1, vFade * hFade * 0.52) * 255);
        const idx = (y * 256 + x) * 4;
        // Subtle cool-white top fading to iridescent cyan-violet base
        img.data[idx] = Math.round(215 - v * 50);
        img.data[idx + 1] = Math.round(225 - v * 45);
        img.data[idx + 2] = 255;
        img.data[idx + 3] = alpha;
      }
    }
    sCtx.putImageData(img, 0, 0);
    const softSpotTex = new THREE.CanvasTexture(sc);
    softSpotTex.colorSpace = THREE.SRGBColorSpace;
    texs.push(softSpotTex);

    const beamShape = new THREE.PlaneGeometry(2.55, 4.4);
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: softSpotTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const beamMain = new THREE.Mesh(trackGeo(beamShape), beamMat);
    beamMain.position.set(0, 1.98, -0.18);
    beamMain.renderOrder = 3;
    group.add(beamMain);
  }

  let sparkPool: ReturnType<typeof createPixelDissolveDropPool> | null = null;
  let sparkAccum = 0;
  if (enableParticles) {
    sparkPool = createPixelDissolveDropPool({
      name: 'MysteryAxeSparks',
      parent: group,
      colors: [0x67e8f9, 0xc084fc, 0xf472b6, 0xfde047],
      count: 28,
      cubeSize: 0.042,
      renderOrder: 13,
      trackGeo,
      trackMat,
    });
  }

  const update = (dt: number, elapsedTime: number): void => {
    const hue = (0.52 + Math.sin(elapsedTime * 0.9) * 0.18 + 1) % 1;
    rimCyanMat.color.setHSL(hue, 0.92, 0.64);
    rimPinkMat.color.setHSL((hue + 0.34) % 1, 0.92, 0.64);
    mistBack.rotation.z = Math.sin(elapsedTime * 0.4) * 0.07;
    mistFront.rotation.z = 0.2 + Math.cos(elapsedTime * 0.5) * 0.08;

    for (const q of qMeshes) {
      q.mesh.position.y = q.baseY + Math.sin(elapsedTime * 2.1 + q.phase) * 0.068;
      q.mesh.position.x = q.baseX + Math.cos(elapsedTime * 1.4 + q.phase) * 0.025;
    }

    for (const gb of glitchBars) {
      gb.mesh.visible = Math.sin(elapsedTime * 10.5 + gb.phase) > 0.08;
      gb.mesh.position.x = gb.baseX + Math.sin(elapsedTime * 18 + gb.phase) * 0.085;
    }

    if (sparkPool) {
      sparkAccum += dt * 13;
      while (sparkAccum >= 1) {
        sparkAccum -= 1;
        sparkPool.spawn({
          x: (Math.random() - 0.5) * 1.35,
          y: 0.12 + Math.random() * 2.0,
          z: (Math.random() - 0.5) * 0.4,
          vx: (Math.random() - 0.5) * 0.15,
          vy: 0.26 + Math.random() * 0.36,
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

export interface RobloxAxeLineupHandle {
  group: THREE.Group;
  setSelectedTier: (tierId: AxeShowcaseId) => void;
  setFocusMode: (focused: boolean, tierId?: AxeShowcaseId) => void;
  getSelectedTier: () => AxeShowcaseId;
  getSelectableMeshes: () => THREE.Object3D[];
  getAxeHandle: (tierId: AxeShowcaseId) => { group: THREE.Group };
  getAxeSlotCenter: (tierId: AxeShowcaseId) => [number, number, number];
  update: (dt: number, elapsedTime: number) => void;
  dispose: () => void;
}

const TIER_VISUAL_META: Record<
  RobloxAxeTierId,
  {
    pedBaseHex: string;
    plaqueTop: string;
    plaqueBot: string;
    glowHex: string | null;
    labelGrad: ReadonlyArray<[number, string]>;
    labelGlow: string;
    poolInner: string;
    poolOuter: string;
  }
> = {
  woodsman_axe: {
    pedBaseHex: '#6b645c',
    plaqueTop: '#6b7280',
    plaqueBot: '#374151',
    glowHex: null,
    labelGrad: [
      [0, '#f1f5f9'],
      [1, '#94a3b8'],
    ],
    labelGlow: '#64748b',
    poolInner: 'rgba(203, 213, 225, 0.22)',
    poolOuter: 'rgba(148, 163, 184, 0.04)',
  },
  iron_battleaxe: {
    pedBaseHex: '#5c6670',
    plaqueTop: '#94a3b8',
    plaqueBot: '#475569',
    glowHex: null,
    labelGrad: [
      [0, '#ffffff'],
      [1, '#cbd5e1'],
    ],
    labelGlow: '#94a3b8',
    poolInner: 'rgba(226, 232, 240, 0.28)',
    poolOuter: 'rgba(148, 163, 184, 0.06)',
  },
  emerald_greataxe: {
    pedBaseHex: '#4f5d57',
    plaqueTop: '#10b981',
    plaqueBot: '#065f46',
    glowHex: '#34d399',
    labelGrad: [
      [0, '#a7f3d0'],
      [0.5, '#34d399'],
      [1, '#059669'],
    ],
    labelGlow: '#10b981',
    poolInner: 'rgba(110, 231, 183, 0.65)',
    poolOuter: 'rgba(16, 185, 129, 0.16)',
  },
  void_cleaver: {
    pedBaseHex: '#453d56',
    plaqueTop: '#9333ea',
    plaqueBot: '#4c1d95',
    glowHex: '#c084fc',
    labelGrad: [
      [0, '#f5d0fe'],
      [0.5, '#c084fc'],
      [1, '#7e22ce'],
    ],
    labelGlow: '#a855f7',
    poolInner: 'rgba(217, 70, 239, 0.68)',
    poolOuter: 'rgba(147, 51, 234, 0.18)',
  },
  sunfire_waraxe: {
    pedBaseHex: '#634f42',
    plaqueTop: '#f59e0b',
    plaqueBot: '#b45309',
    glowHex: '#fbbf24',
    labelGrad: [
      [0, '#fef9c3'],
      [0.5, '#fbbf24'],
      [1, '#ea580c'],
    ],
    labelGlow: '#f97316',
    poolInner: 'rgba(253, 224, 71, 0.72)',
    poolOuter: 'rgba(249, 115, 22, 0.22)',
  },
  cosmic_doomsday: {
    pedBaseHex: '#50516e',
    plaqueTop: '#38bdf8',
    plaqueBot: '#7c3aed',
    glowHex: '#67e8f9',
    labelGrad: [
      [0, '#f472b6'],
      [0.5, '#a78bfa'],
      [1, '#67e8f9'],
    ],
    labelGlow: '#38bdf8',
    poolInner: 'rgba(103, 232, 249, 0.72)',
    poolOuter: 'rgba(192, 132, 252, 0.24)',
  },
};

/**
 * Full 6-tier Roblox Axes Gallery Showcase + 7th Mystery Axe (`???`) inside a
 * sleek dark-tiled architectural gallery room with neon cyan/magenta ceiling
 * light strips, weathered stone pedestals, riveted metallic plaques, glowing
 * pedestal top pools, and floating stylized tier headers!
 */
export function createRobloxAxeLineupRig(maxAnisotropy: number): RobloxAxeLineupHandle {
  const group = new THREE.Group();
  group.name = 'RobloxAxeLineupGallery';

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

  let selectedTier: AxeShowcaseId = 'cosmic_doomsday';
  let isFocused = false;
  const selectable: THREE.Object3D[] = [];
  const axeHandles = new Map<
    AxeShowcaseId,
    { group: THREE.Group; update: (dt: number, elapsedTime: number) => void; dispose: () => void }
  >();
  const ringMats = new Map<AxeShowcaseId, THREE.MeshBasicMaterial>();
  const pivots = new Map<AxeShowcaseId, THREE.Group>();
  const labelMeshes = new Map<AxeShowcaseId, THREE.Mesh>();
  const slotGroups = new Map<AxeShowcaseId, THREE.Group>();
  const slotCenters = new Map<AxeShowcaseId, [number, number, number]>();

  const totalSlots = ROBLOX_AXE_TIERS.length + 1;
  const spacing = 1.72;

  // Sleek Tiled Architectural Showcase Room with cyan/magenta neon ceiling strips!
  const room = createAxeGalleryRoom(maxAnisotropy, totalSlots * spacing + 4.4, 8.6, 5.25);
  group.add(room.group);

  // Subtle stepped stone pedestal builder helper
  const buildPedestal = (
    slotGroup: THREE.Group,
    pedBaseHex: string,
    accentHex: string,
    seed: number,
    tierId: AxeShowcaseId,
    plaqueTex: THREE.CanvasTexture,
    trimColor: number,
    poolInner: string,
    poolOuter: string,
  ): THREE.MeshBasicMaterial => {
    const stone = createStonePedestalTextures(pedBaseHex, accentHex, seed, maxAnisotropy);
    texs.push(stone.map, stone.bumpMap);

    const pedBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: stone.map,
        bumpMap: stone.bumpMap,
        bumpScale: 0.022,
        roughness: 0.72,
        metalness: 0.14,
      }),
    );

    const pedTopMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: stone.map,
        bumpMap: stone.bumpMap,
        bumpScale: 0.015,
        roughness: 0.56,
        metalness: 0.22,
      }),
    );

    // Lower flared stone plinth base
    const basePlinth = new THREE.Mesh(trackGeo(rbox(1.4, 0.12, 1.32, 0.03)), pedBodyMat);
    basePlinth.position.y = 0.08;
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    slotGroup.add(basePlinth);

    // Main stone body
    const pedH = 0.44;
    const pedBody = new THREE.Mesh(trackGeo(rbox(1.26, pedH, 1.18, 0.035)), pedBodyMat);
    pedBody.position.y = 0.14 + pedH * 0.5;
    pedBody.castShadow = true;
    pedBody.receiveShadow = true;
    pedBody.userData.axeTierId = tierId;
    slotGroup.add(pedBody);
    selectable.push(pedBody);

    // Overhanging stone top slab
    const pedTop = new THREE.Mesh(trackGeo(rbox(1.38, 0.11, 1.3, 0.028)), pedTopMat);
    pedTop.position.y = 0.14 + pedH + 0.035;
    pedTop.receiveShadow = true;
    slotGroup.add(pedTop);

    // Glowing color accent trim frame around lower slab
    const trimMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: trimColor,
        transparent: true,
        opacity: tierId === 'woodsman_axe' || tierId === 'iron_battleaxe' ? 0.18 : 0.75,
      }),
    );
    const trim = new THREE.Mesh(trackGeo(rbox(1.42, 0.024, 1.34, 0.008)), trimMat);
    trim.position.y = 0.148;
    slotGroup.add(trim);

    // Riveted metallic tier plaque on front face
    const plaque = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.06, 0.36)),
      trackMat(new THREE.MeshBasicMaterial({ map: plaqueTex })),
    );
    plaque.position.set(0, 0.14 + pedH * 0.5, 0.598);
    plaque.userData.axeTierId = tierId;
    slotGroup.add(plaque);
    selectable.push(plaque);

    // Colored aura pool radiating across top of stone slab!
    const poolTex = createPedestalTopGlowTexture(poolInner, poolOuter);
    texs.push(poolTex);
    const pool = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.32, 1.24)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.14 + pedH + 0.098;
    pool.renderOrder = 2;
    slotGroup.add(pool);

    // Subtle selection ring on pedestal top (offset Y >= 0.02 above base to avoid Z-fighting)
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: trimColor,
        transparent: true,
        opacity: tierId === selectedTier ? 0.92 : 0.22,
      }),
    );
    ringMats.set(tierId, ringMat);
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.42, 0.52, 40)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14 + pedH + 0.104;
    slotGroup.add(ring);

    return trimMat;
  };

  // --- Populate 6 Main Tier Slots ---
  ROBLOX_AXE_TIERS.forEach((spec, idx) => {
    const x = computeAxeGallerySlotX(idx, totalSlots, spacing);
    const meta = TIER_VISUAL_META[spec.id];
    const slotGroup = new THREE.Group();
    slotGroup.position.set(x, 0, 0);
    group.add(slotGroup);
    slotGroups.set(spec.id, slotGroup);

    const plaqueTex = createAxePedestalPlaqueTexture(
      spec.tierLabel,
      meta.plaqueTop,
      meta.plaqueBot,
      meta.glowHex,
      maxAnisotropy,
      false,
    );
    texs.push(plaqueTex);

    buildPedestal(
      slotGroup,
      meta.pedBaseHex,
      spec.accentHex,
      1000 + idx * 137,
      spec.id,
      plaqueTex,
      spec.accentColor,
      meta.poolInner,
      meta.poolOuter,
    );

    // Soft vertical rising mist/light column behind Rare -> Mythic axes!
    if (spec.particleRate > 0) {
      const colPalette: Record<ItemRarity, [string, string, string, string]> = {
        normal: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', '#ffffff'],
        common: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', '#ffffff'],
        rare: ['rgba(16, 185, 129, 0.56)', 'rgba(52, 211, 153, 0.28)', 'rgba(16, 185, 129, 0)', '#a7f3d0'],
        epic: ['rgba(168, 85, 247, 0.58)', 'rgba(126, 34, 206, 0.3)', 'rgba(88, 28, 135, 0)', '#f5d0fe'],
        legendary: ['rgba(251, 146, 60, 0.64)', 'rgba(245, 158, 11, 0.36)', 'rgba(234, 88, 12, 0)', '#fef08a'],
        mythic: ['rgba(103, 232, 249, 0.62)', 'rgba(167, 139, 250, 0.36)', 'rgba(244, 114, 182, 0)', '#ffffff'],
      };
      const [cBot, cMid, cTop, spHex] = colPalette[spec.rarity];
      const auraColTex = createVerticalAuraColumnTexture(cBot, cMid, cTop, spHex, 4100 + idx * 97);
      texs.push(auraColTex);
      const colH = spec.totalHeight * 1.18 + 0.55;
      const colPlane = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.75, colH)),
        trackMat(
          new THREE.MeshBasicMaterial({
            map: auraColTex,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        ),
      );
      colPlane.position.set(0, 0.66 + colH * 0.5, -0.24);
      colPlane.renderOrder = 3;
      slotGroup.add(colPlane);
    }

    // Axe Hero Mesh grounded flush onto the glowing stone pedestal slab (slab top = 0.67)
    const ax = createRobloxAxeMesh(spec.id, maxAnisotropy, true);
    const pommelBottomOffset =
      spec.id === 'woodsman_axe' || spec.id === 'iron_battleaxe'
        ? 0.0
        : Math.max(0, spec.shaftRadius * 1.75 * 1.55 - 0.075);
    const baseHoverY = 0.68 + pommelBottomOffset;
    const pivot = new THREE.Group();
    pivot.position.set(0, baseHoverY, 0);
    pivot.add(ax.group);
    slotGroup.add(pivot);

    // Invisible click target box
    const hit = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.38, spec.totalHeight + 0.55, 0.65)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hit.position.y = spec.totalHeight * 0.5;
    hit.userData.axeTierId = spec.id;
    pivot.add(hit);
    selectable.push(hit);

    // Floating Glowing Tier + Name Billboard right above each axe!
    const labelTex = createFloatingTierLabelTexture(
      spec.tierLabel,
      spec.name,
      meta.labelGrad,
      meta.labelGlow,
      maxAnisotropy,
      false,
    );
    texs.push(labelTex);
    const labelMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.88, 0.65)),
      trackMat(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false })),
    );
    labelMesh.position.set(0, baseHoverY + spec.totalHeight + 0.44, 0.04);
    labelMesh.renderOrder = 16;
    slotGroup.add(labelMesh);
    labelMeshes.set(spec.id, labelMesh);

    axeHandles.set(spec.id, ax);
    pivots.set(spec.id, pivot);
    slotCenters.set(spec.id, [x, baseHoverY + spec.totalHeight * 0.5, 0]);
  });

  // --- 7th Showcase Pedestal: ??? MYSTERY AXE ---
  const mIdx = ROBLOX_AXE_TIERS.length;
  const mX = computeAxeGallerySlotX(mIdx, totalSlots, spacing);
  const mSlot = new THREE.Group();
  mSlot.position.set(mX, 0, 0);
  group.add(mSlot);
  slotGroups.set('mystery_axe', mSlot);

  const mPlaqueTex = createAxePedestalPlaqueTexture('???', '#64748b', '#334155', '#67e8f9', maxAnisotropy, true);
  texs.push(mPlaqueTex);
  const mTrimMat = buildPedestal(
    mSlot,
    '#524c66',
    '#67e8f9',
    9001,
    'mystery_axe',
    mPlaqueTex,
    0x67e8f9,
    'rgba(192, 132, 252, 0.72)',
    'rgba(34, 211, 238, 0.22)',
  );

  const mHandle = createMysteryAxeMesh(maxAnisotropy, true, true);
  const mBaseHoverY = 0.62;
  const mPivot = new THREE.Group();
  mPivot.position.set(0, mBaseHoverY, 0);
  mPivot.add(mHandle.group);
  mSlot.add(mPivot);

  const mHit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.4, 2.95, 0.7)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  mHit.position.y = 1.2;
  mHit.userData.axeTierId = 'mystery_axe';
  mPivot.add(mHit);
  selectable.push(mHit);

  // Floating `??? / UNKNOWN TIER / MYSTERY AXE` header above the mystery pedestal!
  const mLabelTex = createFloatingTierLabelTexture(
    '???',
    'Mystery Axe',
    [
      [0, '#fde047'],
      [0.5, '#67e8f9'],
      [1, '#f472b6'],
    ],
    '#c084fc',
    maxAnisotropy,
    true,
  );
  texs.push(mLabelTex);
  const mLabelMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.05, 0.96)),
    trackMat(new THREE.MeshBasicMaterial({ map: mLabelTex, transparent: true, depthWrite: false })),
  );
  mLabelMesh.position.set(0, mBaseHoverY + 2.76, 0.06);
  mLabelMesh.renderOrder = 16;
  mSlot.add(mLabelMesh);
  labelMeshes.set('mystery_axe', mLabelMesh);

  axeHandles.set('mystery_axe', mHandle);
  pivots.set('mystery_axe', mPivot);
  slotCenters.set('mystery_axe', [mX, mBaseHoverY + 1.15, 0]);

  const setSelectedTier = (tierId: AxeShowcaseId): void => {
    selectedTier = tierId;
    ringMats.forEach((mat, id) => {
      mat.opacity = id === selectedTier ? 0.95 : id === 'mystery_axe' ? 0.62 : 0.22;
    });
    if (isFocused) {
      room.setNeonMode(tierId === 'mystery_axe' ? 'mystery' : 'tier');
    }
  };

  const setFocusMode = (focused: boolean, tierId?: AxeShowcaseId): void => {
    isFocused = focused;
    if (tierId) selectedTier = tierId;
    room.setNeonMode(focused ? (selectedTier === 'mystery_axe' ? 'mystery' : 'tier') : 'lineup');
    slotGroups.forEach((sg, id) => {
      sg.visible = !focused || id === selectedTier;
      if (focused && id === selectedTier) {
        sg.position.x = 0;
      } else {
        const idx =
          id === 'mystery_axe'
            ? ROBLOX_AXE_TIERS.length
            : ROBLOX_AXE_TIERS.findIndex((t) => t.id === id);
        sg.position.x = computeAxeGallerySlotX(idx, totalSlots, spacing);
      }
    });
  };

  const update = (dt: number, elapsedTime: number): void => {
    room.update(elapsedTime);
    ROBLOX_AXE_TIERS.forEach((spec, idx) => {
      const p = pivots.get(spec.id);
      const ax = axeHandles.get(spec.id);
      const pommelBottomOffset =
        spec.id === 'woodsman_axe' || spec.id === 'iron_battleaxe'
          ? 0.0
          : Math.max(0, spec.shaftRadius * 1.75 * 1.55 - 0.075);
      const baseHoverY = 0.68 + pommelBottomOffset;
      if (p) {
        const isSel = spec.id === selectedTier;
        // Grounded museum poise: minimal subtle breathing sway instead of floating high
        p.position.y =
          baseHoverY + Math.sin(elapsedTime * 1.6 + idx * 0.72) * (isSel ? 0.018 : 0.008) + (isSel ? 0.022 : 0);
        p.rotation.y = isSel ? Math.sin(elapsedTime * 0.85) * 0.2 : Math.sin(elapsedTime * 0.4 + idx) * 0.05;
      }
      ax?.update(dt, elapsedTime);
    });

    const mHue = (0.52 + Math.sin(elapsedTime * 1.1) * 0.22 + 1) % 1;
    mTrimMat.color.setHSL(mHue, 0.92, 0.64);
    const mRingMat = ringMats.get('mystery_axe');
    mRingMat?.color.setHSL((mHue + 0.18) % 1, 0.92, 0.68);
    const mp = pivots.get('mystery_axe');
    if (mp) {
      const isSel = selectedTier === 'mystery_axe';
      mp.position.y = mBaseHoverY + Math.sin(elapsedTime * 1.6) * (isSel ? 0.026 : 0.012) + (isSel ? 0.024 : 0);
      mp.rotation.y = isSel ? Math.sin(elapsedTime * 0.8) * 0.2 : Math.sin(elapsedTime * 0.45) * 0.05;
    }
    axeHandles.get('mystery_axe')?.update(dt, elapsedTime);
  };

  return {
    group,
    setSelectedTier,
    setFocusMode,
    getSelectedTier: () => selectedTier,
    getSelectableMeshes: () => selectable,
    getAxeHandle: (tierId) => axeHandles.get(tierId)!,
    getAxeSlotCenter: (tierId) => slotCenters.get(tierId) ?? [0, 1.5, 0],
    update,
    dispose: () => {
      room.dispose();
      axeHandles.forEach((a) => a.dispose());
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
