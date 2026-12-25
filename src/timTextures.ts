import * as THREE from 'three';
import type { TimThemePalette } from './timTypes';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  if (a >= 1) {
    return `rgb(${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)})`;
  }
  return `rgba(${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)}, ${a.toFixed(3)})`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for procedural textures.');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function configurePixelTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createMattePixelTexture(
  baseHex: string,
  shadowHex: string,
  size: number,
  seed: number,
  noiseAmp: number,
  edgeAo: number,
  maxAnisotropy: number,
  detailFn?: (
    ctx: CanvasRenderingContext2D,
    px: number,
    size: number,
    rand: () => number,
  ) => void,
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(seed);
  const base = hexToRgb(baseHex);
  const shadow = hexToRgb(shadowHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edgeDist = Math.min(x, y, size - 1 - x, size - 1 - y);
      const aoT = edgeAo > 0 ? Math.max(0, 1 - edgeDist / 2.2) * edgeAo : 0;
      const grain = (rand() - 0.5) * noiseAmp;
      const col = mixRgb(base, shadow, aoT);
      ctx.fillStyle = rgbStr(col[0] + grain, col[1] + grain * 0.96, col[2] + grain * 0.92);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  if (detailFn) {
    detailFn(ctx, 1, size, rand);
  }

  return configurePixelTexture(canvas, maxAnisotropy, true);
}

function createHairTexture(
  theme: TimThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(1013);
  const base = hexToRgb(theme.hairBase);
  const hi = hexToRgb(theme.hairHighlight);
  const sh = hexToRgb(theme.hairShadow);

  for (let x = 0; x < size; x++) {
    const strandBias = (rand() - 0.5) * 0.6;
    const isHighlightCol = x % 4 === 1 || x % 7 === 3;
    const isShadowCol = x % 5 === 0;
    for (let y = 0; y < size; y++) {
      let col = base;
      const tVertical = y / (size - 1);
      if (isHighlightCol && rand() > 0.25) {
        col = mixRgb(base, hi, 0.35 + (1 - tVertical) * 0.35);
      } else if (isShadowCol || tVertical > 0.78) {
        col = mixRgb(base, sh, 0.28 + tVertical * 0.25);
      }
      const jitter = (rand() - 0.5) * 14 + strandBias * 10;
      ctx.fillStyle = rgbStr(col[0] + jitter, col[1] + jitter * 0.9, col[2] + jitter * 0.8);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return configurePixelTexture(canvas, maxAnisotropy, true);
}

function createShirtTexture(
  theme: TimThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 16;
  return createMattePixelTexture(
    theme.shirtBase,
    theme.jacketBase,
    size,
    2027,
    14,
    0.16,
    maxAnisotropy,
    (ctx, _px, s, rand) => {
      const accent = hexToRgb(theme.shirtAccent);
      const base = hexToRgb(theme.shirtBase);
      // Subtle horizontal woven knit bands
      for (let y = 0; y < s; y += 2) {
        ctx.fillStyle = rgbStr(accent[0], accent[1], accent[2], 0.14);
        ctx.fillRect(0, y, s, 1);
      }
      // Subtle diamond-shaped pocket motif on chest
      for (let y = 3; y <= 6; y++) {
        for (let x = 6; x <= 9; x++) {
          if (rand() > 0.15) {
            const c = mixRgb(base, accent, 0.38);
            ctx.fillStyle = rgbStr(c[0], c[1], c[2], 0.45);
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    },
  );
}

function createScarfTexture(
  theme: TimThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 16;
  return createMattePixelTexture(
    theme.scarfBase,
    '#1b100e',
    size,
    3041,
    18,
    0.14,
    maxAnisotropy,
    (ctx, _px, s) => {
      const stripe = hexToRgb(theme.scarfStripe);
      ctx.fillStyle = rgbStr(stripe[0], stripe[1], stripe[2], 0.92);
      ctx.fillRect(0, 3, s, 2);
      ctx.fillRect(0, 11, s, 2);
      for (let x = 0; x < s; x += 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x, 0, 1, s);
      }
    },
  );
}

function createPantsTexture(
  theme: TimThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 16;
  return createMattePixelTexture(
    theme.pantsBase,
    '#141820',
    size,
    4099,
    14,
    0.2,
    maxAnisotropy,
    (ctx, _px, s, rand) => {
      const hi = hexToRgb(theme.pantsHighlight);
      // Twill diagonal denim grain
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x + y) % 3 === 0 && rand() > 0.35) {
            ctx.fillStyle = rgbStr(hi[0], hi[1], hi[2], 0.22);
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // Subtle seam stitch down outer edges
      ctx.fillStyle = rgbStr(hi[0] + 18, hi[1] + 16, hi[2] + 10, 0.35);
      for (let y = 1; y < s; y += 2) {
        ctx.fillRect(1, y, 1, 1);
        ctx.fillRect(s - 2, y, 1, 1);
      }
    },
  );
}

function createJacketTexture(
  theme: TimThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 16;
  return createMattePixelTexture(
    theme.jacketBase,
    '#121922',
    size,
    5179,
    15,
    0.22,
    maxAnisotropy,
    (ctx, _px, s) => {
      const trim = hexToRgb(theme.jacketTrim);
      // Tailored seam borders
      ctx.fillStyle = rgbStr(trim[0], trim[1], trim[2], 0.6);
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, s - 1, s, 1);
      ctx.fillRect(0, 0, 1, s);
      ctx.fillRect(s - 1, 0, 1, s);
      // Subtle pocket flap stitches
      ctx.fillStyle = rgbStr(trim[0] + 12, trim[1] + 12, trim[2] + 12, 0.45);
      for (let x = 2; x < 6; x += 2) {
        ctx.fillRect(x, 10, 1, 1);
        ctx.fillRect(s - 1 - x, 10, 1, 1);
      }
    },
  );
}

function createCapeHalfTextures(
  theme: TimThemePalette,
  maxAnisotropy: number,
): { upper: THREE.CanvasTexture; lower: THREE.CanvasTexture } {
  const w = 16;
  const h = 24;
  const full = makeCanvas(w, h);
  const rand = mulberry32(6217);
  const base = hexToRgb(theme.capeBase);
  const trim = hexToRgb(theme.capeTrim);

  for (let y = 0; y < h; y++) {
    const shade = 1 - (y / h) * 0.24;
    for (let x = 0; x < w; x++) {
      const g = (rand() - 0.5) * 14;
      full.ctx.fillStyle = rgbStr(base[0] * shade + g, base[1] * shade + g, base[2] * shade + g);
      full.ctx.fillRect(x, y, 1, 1);
    }
  }

  // Unified embroidered border around full cape perimeter
  full.ctx.fillStyle = rgbStr(trim[0], trim[1], trim[2]);
  full.ctx.fillRect(1, 1, w - 2, 1);
  full.ctx.fillRect(1, h - 2, w - 2, 1);
  full.ctx.fillRect(1, 1, 1, h - 2);
  full.ctx.fillRect(w - 2, 1, 1, h - 2);

  // Single unified diamond emblem spanning center seam (y = 12)
  const cx = 7.5;
  const cy = 11.5;
  for (let y = 6; y <= 17; y++) {
    for (let x = 3; x <= 12; x++) {
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (d <= 4.4 && d >= 2.2) {
        full.ctx.fillStyle = rgbStr(trim[0], trim[1], trim[2]);
        full.ctx.fillRect(x, y, 1, 1);
      } else if (d < 2.2) {
        full.ctx.fillStyle = rgbStr(trim[0] + 28, trim[1] + 22, trim[2] + 10);
        full.ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  const topHalf = makeCanvas(w, h / 2);
  topHalf.ctx.drawImage(full.canvas, 0, 0, w, h / 2, 0, 0, w, h / 2);
  const botHalf = makeCanvas(w, h / 2);
  botHalf.ctx.drawImage(full.canvas, 0, h / 2, w, h / 2, 0, 0, w, h / 2);

  const upper = configurePixelTexture(topHalf.canvas, maxAnisotropy, true);
  upper.wrapS = THREE.ClampToEdgeWrapping;
  upper.wrapT = THREE.ClampToEdgeWrapping;

  const lower = configurePixelTexture(botHalf.canvas, maxAnisotropy, true);
  lower.wrapS = THREE.ClampToEdgeWrapping;
  lower.wrapT = THREE.ClampToEdgeWrapping;

  return { upper, lower };
}

function createMicroBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(7331);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y) === 0 ? -18 : 0;
      const v = clampByte(132 + (rand() - 0.5) * 44 + edge);
      ctx.fillStyle = rgbStr(v, v, v);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return configurePixelTexture(canvas, maxAnisotropy, false);
}

function createLeatherTexture(
  baseHex: string,
  maxAnisotropy: number,
  seed: number,
): THREE.CanvasTexture {
  return createMattePixelTexture(baseHex, '#18100c', 16, seed, 20, 0.25, maxAnisotropy, (ctx, _px, s) => {
    ctx.fillStyle = 'rgba(255,220,170,0.14)';
    for (let x = 2; x < s - 2; x += 2) {
      ctx.fillRect(x, 2, 1, 1);
      ctx.fillRect(x, s - 3, 1, 1);
    }
  });
}

export function createSoftContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0.0, 'rgba(4, 6, 12, 0.85)');
  grad.addColorStop(0.32, 'rgba(4, 6, 12, 0.52)');
  grad.addColorStop(0.68, 'rgba(4, 6, 12, 0.16)');
  grad.addColorStop(1.0, 'rgba(4, 6, 12, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStudioFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(9001);

  const tiles = 4;
  const tileSize = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = 200 + Math.round((rand() - 0.5) * 20);
      ctx.fillStyle = rgbStr(shade, shade + 4, shade + 10);
      ctx.fillRect(tx * tileSize, ty * tileSize, tileSize, tileSize);

      // Subtle inner voxel pixel grain
      for (let i = 0; i < 64; i++) {
        const px = tx * tileSize + Math.floor(rand() * 8) * (tileSize / 8);
        const py = ty * tileSize + Math.floor(rand() * 8) * (tileSize / 8);
        const d = (rand() - 0.5) * 16;
        ctx.fillStyle = rgbStr(shade + d, shade + 4 + d, shade + 10 + d, 0.35);
        ctx.fillRect(px, py, tileSize / 8, tileSize / 8);
      }

      // Crisp subtle architectural seam groove
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx * tileSize + 1, ty * tileSize + 1, tileSize - 2, tileSize - 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx * tileSize + 3, ty * tileSize + 3, tileSize - 6, tileSize - 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createFlushNoseTexture(
  theme: TimThemePalette,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 8;
  const h = 8;
  const { canvas, ctx } = makeCanvas(w, h);
  const base = hexToRgb(theme.skinBase);
  const sh = hexToRgb(theme.skinShadow);
  ctx.clearRect(0, 0, w, h);

  // Subtle warm skin-blended bridge tone (mouthless clean reference face, still boop-interactive)
  for (let y = 2; y <= 5; y++) {
    for (let x = 2; x <= 5; x++) {
      const col = mixRgb(base, sh, y >= 5 ? 0.24 : 0.12);
      ctx.fillStyle = rgbStr(col[0], col[1], col[2], y === 3 || y === 4 ? 0.72 : 0.45);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return buildCrispAlphaSheetTexture(canvas, maxAnisotropy);
}

export interface TimTextureBundle {
  skin: THREE.CanvasTexture;
  noseFlush: THREE.CanvasTexture;
  hair: THREE.CanvasTexture;
  shirt: THREE.CanvasTexture;
  jacket: THREE.CanvasTexture;
  scarf: THREE.CanvasTexture;
  pants: THREE.CanvasTexture;
  boot: THREE.CanvasTexture;
  backpack: THREE.CanvasTexture;
  capeUpper: THREE.CanvasTexture;
  capeLower: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  dispose: () => void;
}

export const BROW_CANVAS_W = 16;
export const BROW_CANVAS_H = 7;

export type EyebrowPresetId = 'steampunk' | 'smoke' | 'classic' | 'bold' | 'notched';

export function createAnimatedEyebrowPresetFrames(
  preset: EyebrowPresetId,
  hairBaseHex = '#B6461D',
  hairHighlightHex = '#F7A438',
  hairShadowHex = '#3D2013',
): Array<Array<Array<string | null>>> {
  const darkInk = '#24120B';
  const umber = '#3E2114';
  const mid = '#5A2D18';
  const warm = '#7C3E1F';
  const copper = hairBaseHex.toUpperCase();
  const gold = hairHighlightHex.toUpperCase();
  const sh = hairShadowHex.toUpperCase();
  const smokeA = '#B9C4D0';
  const smokeB = '#E5EDF5';

  // 4 hand-painted cel animation frames (16 x 7 RGBA) per preset!
  const frameGlyphs: Record<EyebrowPresetId, string[][]> = {
    steampunk: [
      [
        '.....WWWWCC.....',
        '...WWCCGGGGWW...',
        '..DMMCCCCCCMMWD.',
        '.DUMMMMMMMUUUMD.',
        '.DDUUUUUUUDDDD..',
        '..DDDDUDD.......',
        '................',
      ],
      [
        '....WWWWWCCG....',
        '..WWWCCGGGGWW...',
        '.DDMMCCCCCCCMMW.',
        '.DUMMMMMMMUUUMD.',
        '.DDUUUUUUUDDD...',
        '..DDDDUUD.......',
        '................',
      ],
      [
        '....WWCCGGGGG...',
        '..WWCCCGGGGCCW..',
        '.DMMMCCCCCCMMMW.',
        '.DUMMMMMMMUUUMWD',
        '..DDUUUUUUDDDD..',
        '..DDDDUDD.......',
        '................',
      ],
      [
        '.....WWWWCCC....',
        '...WWCCGGGGWW...',
        '..DMMCCCCCCMMWD.',
        '.DUMMMMMMMUUUMD.',
        '.DDUUUUUUUDDDD..',
        '..DDDDUDD.......',
        '................',
      ],
    ],
    smoke: [
      [
        '............A...',
        '.....WWWWCC.BA..',
        '...WWCCGGGGWW...',
        '..DMMCCCCCCMMWD.',
        '.DUMMMMMMMUUUMD.',
        '.DDUUUUUUUDDDD..',
        '................',
      ],
      [
        '...........BA...',
        '....WWWWCC..AA..',
        '..WWCCGGGGWW.A..',
        '.DMMCCCCCCMMMWD.',
        '.DUMMMMMMMUUUMD.',
        '..DDUUUUUUDDD...',
        '................',
      ],
      [
        '..........BAA...',
        '....WWWCC...BA..',
        '..WWCCGGGGWW....',
        '..DMMCCCCCCMMWD.',
        '.DUMMMMMMMUUUMD.',
        '.DDUUUUUUUDDDD..',
        '................',
      ],
      [
        '.........A......',
        '.....WWWCC.BAA..',
        '...WWCCGGGGWW...',
        '..DMMCCCCCCMMWD.',
        '.DUMMMMMMMUUUMD.',
        '.DDUUUUUUUDDDD..',
        '................',
      ],
    ],
    classic: [
      [
        '................',
        '....WWWWWWWW....',
        '..DDMMMMMMMMMMD.',
        '.DUUUUUUUUUUUUD.',
        '.DDDUUUUUUUUDD..',
        '................',
        '................',
      ],
      [
        '....WWWWWWWW....',
        '...WCCCCCCCCWW..',
        '..DDMMMMMMMMMMD.',
        '.DUUUUUUUUUUUUD.',
        '..DDUUUUUUUUDD..',
        '................',
        '................',
      ],
      [
        '....WWCCCCWW....',
        '...WCCGGGGCCWW..',
        '..DDMMMMMMMMMWD.',
        '.DUUUUUUUUUUUUD.',
        '..DDUUUUUUUDDD..',
        '................',
        '................',
      ],
      [
        '................',
        '....WWWWWWWW....',
        '..DDMMMMMMMMMMD.',
        '.DUUUUUUUUUUUUD.',
        '.DDDUUUUUUUUDD..',
        '................',
        '................',
      ],
    ],
    bold: [
      [
        '..WWWWWWWWWW....',
        '.WCCCCCCCCCCWW..',
        'DMMMMMMMMMMMMMD.',
        'DUUUUUUUUUUUUUD.',
        'DDDDDUUUUUUUDDD.',
        '..DDDDDDDDDD....',
        '................',
      ],
      [
        '..WWCCCCCCCCWW..',
        '.WCCGGGGGGGGCCW.',
        'DMMMMMMMMMMMMMWD',
        'DUUUUUUUUUUUUUD.',
        '.DDDDUUUUUUDDDD.',
        '..DDDDDDDDDD....',
        '................',
      ],
      [
        '.WWWCCCCCCCCCCW.',
        '.WCCGGGGGGGGCCW.',
        'DMMMMMMMMMMMMMD.',
        'DUUUUUUUUUUUUUD.',
        'DDDDDUUUUUUUDDD.',
        '..DDDDDDDDDD....',
        '................',
      ],
      [
        '..WWWWWWWWWW....',
        '.WCCCCCCCCCCWW..',
        'DMMMMMMMMMMMMMD.',
        'DUUUUUUUUUUUUUD.',
        'DDDDDUUUUUUUDDD.',
        '..DDDDDDDDDD....',
        '................',
      ],
    ],
    notched: [
      [
        '.....WWWWW......',
        '...WWCC.CCWW....',
        '..DMMMM.MMMMWWD.',
        '.DUUUUU.UUUUUUD.',
        '.DDUUUU.UUUUDD..',
        '..DDDUU.........',
        '................',
      ],
      [
        '....WWCCWW......',
        '...WWCG.GCWW....',
        '..DMMMM.MMMMWWD.',
        '.DUUUUU.UUUUUUD.',
        '.DDUUUU.UUUUDD..',
        '..DDDUU.........',
        '................',
      ],
      [
        '....WWCCWW..A...',
        '..WWWCG.GCWW....',
        '.DMMMMM.MMMMWWD.',
        '.DUUUUU.UUUUUUD.',
        '..DDUUU.UUUUDD..',
        '..DDDUU.........',
        '................',
      ],
      [
        '.....WWWWW......',
        '...WWCC.CCWW....',
        '..DMMMM.MMMMWWD.',
        '.DUUUUU.UUUUUUD.',
        '.DDUUUU.UUUUDD..',
        '..DDDUU.........',
        '................',
      ],
    ],
  };

  const palette: Record<string, string | null> = {
    '.': null,
    D: darkInk,
    U: umber,
    M: mid,
    W: warm,
    C: copper,
    G: gold,
    S: sh,
    A: smokeA,
    B: smokeB,
  };

  return frameGlyphs[preset].map((frame) =>
    frame.map((row) =>
      row.split('').map((ch) => (ch in palette ? palette[ch] : umber)),
    ),
  );
}

export function createEyebrowPresetGrid(
  preset: EyebrowPresetId,
  hairBaseHex = '#B6461D',
  hairHighlightHex = '#F7A438',
  hairShadowHex = '#3D2013',
): Array<Array<string | null>> {
  return createAnimatedEyebrowPresetFrames(
    preset,
    hairBaseHex,
    hairHighlightHex,
    hairShadowHex,
  )[0];
}

export function paintEyebrowGridToCanvas(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  canvas: HTMLCanvasElement,
): void {
  canvas.width = BROW_CANVAS_W;
  canvas.height = BROW_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, BROW_CANVAS_W, BROW_CANVAS_H);
  for (let y = 0; y < BROW_CANVAS_H; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < BROW_CANVAS_W; x++) {
      const hex = row[x];
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function createPaintedEyebrowTexture(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const { canvas } = makeCanvas(BROW_CANVAS_W, BROW_CANVAS_H);
  paintEyebrowGridToCanvas(grid, canvas);
  const tex = configurePixelTexture(canvas, maxAnisotropy, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export const HELMET_CANVAS_W = 16;
export const HELMET_CANVAS_H = 10;

export type HelmetPresetId = 'knight' | 'gilded' | 'paladin' | 'steampunk';

export function createAnimatedHelmetPresetFrames(
  preset: HelmetPresetId,
): Array<Array<Array<string | null>>> {
  // Legend:
  // '.' transparent (eye window / bevel cutouts)
  // K dark iron/outline, N navy liner/under-trim, S steel mid, L bright steel highlight, W specular gleam
  // G gold trim, Y bright gold shine, R crimson jewel/enamel, C cyan enchanted rune, E bright cyan core
  const palettes: Record<HelmetPresetId, Record<string, string | null>> = {
    knight: {
      '.': null,
      K: '#1E2730',
      N: '#354B6B',
      S: '#8899A6',
      L: '#C4D2DC',
      W: '#F0F9FF',
      G: '#D4AF37',
      Y: '#FFE680',
      R: '#C9543D',
      C: '#2CB6D4',
      E: '#46E0F5',
    },
    gilded: {
      '.': null,
      K: '#2E1F0F',
      N: '#6E261B',
      S: '#B08A28',
      L: '#D4AF37',
      W: '#FFF2A6',
      G: '#99AAB5',
      Y: '#E0F8FF',
      R: '#C9543D',
      C: '#D9644A',
      E: '#FF9A7D',
    },
    paladin: {
      '.': null,
      K: '#2A3644',
      N: '#48607A',
      S: '#B2C3D1',
      L: '#E0F0F8',
      W: '#FFFFFF',
      G: '#D4AF37',
      Y: '#FFE680',
      R: '#3C8DBC',
      C: '#46E0F5',
      E: '#B8FAFF',
    },
    steampunk: {
      '.': null,
      K: '#231710',
      N: '#4A2B16',
      S: '#8C5229',
      L: '#C77D32',
      W: '#F7C16C',
      G: '#D4AF37',
      Y: '#FFE89E',
      R: '#B6461D',
      C: '#3EA388',
      E: '#6CEBC9',
    },
  };

  // 4 animated 16×10 symmetrical cel frames per preset with wide eye windows so Tim's eyes & brows show cleanly
  const frameGlyphs: Record<HelmetPresetId, string[][]> = {
    knight: [
      [
        '.KKKKKGYYGKKKKK.',
        'KWWSSLGEEGLSSSSK',
        'KSLSSLGCCGLSSLSK',
        'KSSSSLGRRGLSSSSK',
        'KSSSSSGYYGSSSSSK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KSSLWWGCCGLSSSLK',
        'KSSLSLGEEGLSSLSK',
        'KSSSSLGYYGLSWSSK',
        'KSSSSSGYYGSSSSSK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGGGGKKKKK.',
        'KSSSSLGEEGLWWSSK',
        'KSSSSLGEEGLSLLSK',
        'KSSSSLGRRGLSSWWK',
        'KSSSSSGYYGSSSSSK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KSSSSLGCCGLSLSSK',
        'KSSWSSGRRGLSSWLK',
        'KSSSSLGEEGLSSLSK',
        'KSSSSSGYYGSWWSSK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
    ],
    gilded: [
      [
        '.KKKKKGYYGKKKKK.',
        'KLLWWLGRRGLSSLLK',
        'KLLSSLGRRGLWSLLK',
        'KLLSSSGEEGSSLLLK',
        'KLLLLLGRRGLLLLLK',
        'KNNKKKGRRGKKKNNK',
        'KN....KLLK....NK',
        'KG....KLLK....GK',
        'KK....KLLK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGGGGKKKKK.',
        'KLLLLLGEEGLWWLLK',
        'KLLWWLGCCGLSSLLK',
        'KLLSSSGEEGSSLLLK',
        'KLLLLLGRRGLLLLLK',
        'KNNKKKGRRGKKKNNK',
        'KN....KLLK....NK',
        'KG....KLLK....GK',
        'KK....KLLK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KLLLLLGRRGLSSWLK',
        'KLLSSLGRRGLWWLLK',
        'KLLWSSGEEGSSLLLK',
        'KLLLLLGRRGLLLLLK',
        'KNNKKKGRRGKKKNNK',
        'KN....KLLK....NK',
        'KG....KLLK....GK',
        'KK....KLLK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KLLWWLGRRGLSSLLK',
        'KLLSSLGRRGLSSLLK',
        'KLLSSSGCCGSSWWLK',
        'KLLLLLGRRGLLLLLK',
        'KNNKKKGRRGKKKNNK',
        'KN....KLLK....NK',
        'KG....KLLK....GK',
        'KK....KLLK....KK',
        '.K.....KK.....K.',
      ],
    ],
    paladin: [
      [
        '.KKKKKGYYGKKKKK.',
        'KWWLLLGEEGLWLLWK',
        'KLLLSLGCCGLSLLLK',
        'KLLGGGGEEGGGGLLK',
        'KLLLLLGYYGLLLLLK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGGGGKKKKK.',
        'KLLWWLGEEGLSSLLK',
        'KWWWSSGEEGLSLLLK',
        'KLLGGGGEEGGGGLLK',
        'KLLLLLGYYGLLLLLK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KLLLLWGCCGLWWLLK',
        'KLLLSLGEEGLSLLLK',
        'KLLGGGGEEGGGGLLK',
        'KLLLLLGYYGWWLLLK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KLLLLLGEEGLSLLLK',
        'KLLLWWGCCGLWWLLK',
        'KLLGGGGCCGGGGLLK',
        'KLLLLLGYYGLLLLLK',
        'KGGKKKGYYGKKKGGK',
        'KG....KGGK....GK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
    ],
    steampunk: [
      [
        '.KKKKKGYYGKKKKK.',
        'KSLWWLGRRGLSSLSK',
        'KSGEELGCCGLEEGSK',
        'KSGEEGGYYGGEEGSK',
        'KLLSSSGYYGSSLLLK',
        'KRRKKKGYYGKKKRRK',
        'KR....KGGK....RK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGGGGKKKKK.',
        'KSSLLLGEEGLSSLSK',
        'KSGEELGRRGLCEGSK',
        'KSGCEGGYYGGECGSK',
        'KLLSSSGYYGSWWLLK',
        'KRRKKKGYYGKKKRRK',
        'KR....KGGK....RK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KLLSWLGCCGLWWLSK',
        'KSGCELGRRGLCEGSK',
        'KSGEEGGYYGGEEGSK',
        'KWLSSSGYYGSSLLLK',
        'KRRKKKGYYGKKKRRK',
        'KR....KGGK....RK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
      [
        '.KKKKKGYYGKKKKK.',
        'KSSLLLGRRGLSSLSK',
        'KSGEELGEEGLCEGSK',
        'KSGCEGGYYGGECGSK',
        'KLLSSSGYYGSSWWLK',
        'KRRKKKGYYGKKKRRK',
        'KR....KGGK....RK',
        'KN....KGGK....NK',
        'KK....KGGK....KK',
        '.K.....KK.....K.',
      ],
    ],
  };

  const pal = palettes[preset];
  return frameGlyphs[preset].map((frame) =>
    frame.map((row) =>
      row.split('').map((ch) => (ch in pal ? pal[ch] : '#8899A6')),
    ),
  );
}

export function paintHelmetGridToCanvas(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  canvas: HTMLCanvasElement,
): void {
  canvas.width = HELMET_CANVAS_W;
  canvas.height = HELMET_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, HELMET_CANVAS_W, HELMET_CANVAS_H);
  for (let y = 0; y < HELMET_CANVAS_H; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < HELMET_CANVAS_W; x++) {
      const hex = row[x];
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function createPaintedHelmetTexture(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const { canvas } = makeCanvas(HELMET_CANVAS_W, HELMET_CANVAS_H);
  paintHelmetGridToCanvas(grid, canvas);
  const tex = configurePixelTexture(canvas, maxAnisotropy, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createTimTextureBundle(
  theme: TimThemePalette,
  maxAnisotropy: number,
): TimTextureBundle {
  const skin = createMattePixelTexture(theme.skinBase, theme.skinShadow, 16, 701, 10, 0.14, maxAnisotropy);
  const noseFlush = createFlushNoseTexture(theme, maxAnisotropy);
  const hair = createHairTexture(theme, maxAnisotropy);
  const shirt = createShirtTexture(theme, maxAnisotropy);
  const jacket = createJacketTexture(theme, maxAnisotropy);
  const scarf = createScarfTexture(theme, maxAnisotropy);
  const pants = createPantsTexture(theme, maxAnisotropy);
  const boot = createLeatherTexture(theme.bootBase, maxAnisotropy, 809);
  const backpack = createLeatherTexture(theme.backpackBase, maxAnisotropy, 887);
  const cape = createCapeHalfTextures(theme, maxAnisotropy);
  const bump = createMicroBumpTexture(maxAnisotropy);

  const all = [
    skin,
    noseFlush,
    hair,
    shirt,
    jacket,
    scarf,
    pants,
    boot,
    backpack,
    cape.upper,
    cape.lower,
    bump,
  ];

  return {
    skin,
    noseFlush,
    hair,
    shirt,
    jacket,
    scarf,
    pants,
    boot,
    backpack,
    capeUpper: cape.upper,
    capeLower: cape.lower,
    bump,
    dispose: () => {
      for (const t of all) {
        t.dispose();
      }
    },
  };
}

function createChainmailTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(4409);

  // Dark gambeson backing
  ctx.fillStyle = '#232830';
  ctx.fillRect(0, 0, size, size);

  // Interlocking forged steel chain rings
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const staggered = (x + (Math.floor(y / 2) % 2)) % 2 === 0;
      const oddRow = y % 2 === 1;
      const jitter = (rand() - 0.5) * 14;
      if (!oddRow && staggered) {
        ctx.fillStyle = rgbStr(106 + jitter, 116 + jitter, 128 + jitter);
        ctx.fillRect(x, y, 1, 1);
      } else if (oddRow && !staggered) {
        ctx.fillStyle = rgbStr(78 + jitter, 86 + jitter, 98 + jitter);
        ctx.fillRect(x, y, 1, 1);
      } else if ((x + y) % 4 === 0) {
        ctx.fillStyle = rgbStr(52 + jitter, 58 + jitter, 66 + jitter);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  return configurePixelTexture(canvas, maxAnisotropy, true);
}

function createArmorSteelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(5527);
  const light = hexToRgb('#E0F8FF');
  const mid = hexToRgb('#99AAB5');
  const shade = hexToRgb('#556068');
  const dark = hexToRgb('#2C353D');

  for (let y = 0; y < size; y++) {
    const vShade = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      let col = mixRgb(mid, shade, vShade * 0.42);
      if (y === 0 || x === 0) {
        col = mixRgb(col, light, 0.55);
      } else if (y === size - 1 || x === size - 1) {
        col = mixRgb(col, dark, 0.65);
      } else if (edge === 1 && (x < 6 || y < 5)) {
        col = mixRgb(col, light, 0.25);
      }
      const brushed = (rand() - 0.5) * 14 + (y % 3 === 0 ? 4 : -2);
      ctx.fillStyle = rgbStr(col[0] + brushed, col[1] + brushed, col[2] + brushed);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // Corner steel rivets
  const rivets: Array<[number, number]> = [
    [2, 2],
    [13, 2],
    [2, 13],
    [13, 13],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#2C353D';
    ctx.fillRect(rx, ry + 1, 1, 1);
    ctx.fillStyle = '#E0F8FF';
    ctx.fillRect(rx, ry, 1, 1);
  }

  return configurePixelTexture(canvas, maxAnisotropy, true);
}

function createBreastplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx } = makeCanvas(size, size);
  const rand = mulberry32(6619);
  const light = hexToRgb('#E0F8FF');
  const mid = hexToRgb('#99AAB5');
  const shade = hexToRgb('#556068');
  const dark = hexToRgb('#2C353D');
  const gold = hexToRgb('#D4AF37');
  const goldHi = hexToRgb('#F7DF84');

  for (let y = 0; y < size; y++) {
    const vShade = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const distCenter = Math.abs(x - 7.5);
      // Forged center ridge + beveled pectoral shading
      let col = mixRgb(light, mid, Math.min(1, distCenter / 6.2) * 0.72 + vShade * 0.35);
      if (distCenter > 5.5 || y > 12) {
        col = mixRgb(col, shade, 0.52);
      }
      if (x === 0 || x === size - 1 || y === size - 1) {
        col = mixRgb(col, dark, 0.65);
      }
      // Crisp forged vertical center spine highlight
      if (x === 7 && y >= 2 && y <= 13) {
        col = mixRgb(col, light, 0.62);
      } else if (x === 8 && y >= 2 && y <= 13) {
        col = mixRgb(col, shade, 0.45);
      }
      const g = (rand() - 0.5) * 10;
      ctx.fillStyle = rgbStr(col[0] + g, col[1] + g, col[2] + g);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // Horizontal forged pectoral bevel line
  ctx.fillStyle = rgbStr(dark[0], dark[1], dark[2], 0.55);
  ctx.fillRect(2, 6, 12, 1);
  ctx.fillStyle = rgbStr(light[0], light[1], light[2], 0.48);
  ctx.fillRect(2, 5, 12, 1);

  // Ornate gold neck collar trim & central diamond crest
  ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
  ctx.fillRect(1, 0, 14, 1);
  ctx.fillRect(2, 1, 12, 1);
  ctx.fillRect(1, 14, 14, 1);

  // Subtle gold chevron emblem down sternum
  const crest: Array<[number, number]> = [
    [7, 3], [8, 3],
    [6, 4], [9, 4],
    [7, 4], [8, 4],
    [7, 8], [8, 8],
    [6, 9], [9, 9],
    [7, 10], [8, 10],
  ];
  for (const [cx, cy] of crest) {
    ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
    ctx.fillRect(cx, cy, 1, 1);
  }
  ctx.fillStyle = rgbStr(goldHi[0], goldHi[1], goldHi[2]);
  ctx.fillRect(7, 3, 1, 1);
  ctx.fillRect(7, 8, 1, 1);

  return configurePixelTexture(canvas, maxAnisotropy, true);
}

function createArmorGoldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 16;
  return createMattePixelTexture('#D4AF37', '#8C6A18', size, 7741, 16, 0.2, maxAnisotropy, (ctx, _px, s) => {
    ctx.fillStyle = 'rgba(255, 244, 160, 0.45)';
    ctx.fillRect(0, 0, s, 1);
    ctx.fillRect(0, 0, 1, s);
    ctx.fillStyle = 'rgba(90, 58, 12, 0.45)';
    ctx.fillRect(0, s - 1, s, 1);
  });
}

function createEnchantGlintTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, 'rgba(130, 68, 255, 0.0)');
  grad.addColorStop(0.22, 'rgba(154, 92, 255, 0.55)');
  grad.addColorStop(0.32, 'rgba(105, 212, 255, 0.85)');
  grad.addColorStop(0.42, 'rgba(176, 108, 255, 0.42)');
  grad.addColorStop(0.58, 'rgba(110, 55, 220, 0.0)');
  grad.addColorStop(0.76, 'rgba(148, 86, 255, 0.48)');
  grad.addColorStop(0.86, 'rgba(195, 240, 255, 0.65)');
  grad.addColorStop(1.0, 'rgba(130, 68, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.6, 1.6);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export interface KnightTextureBundle {
  chainmail: THREE.CanvasTexture;
  armorSteel: THREE.CanvasTexture;
  breastplate: THREE.CanvasTexture;
  armorGold: THREE.CanvasTexture;
  enchantGlint: THREE.CanvasTexture;
  dispose: () => void;
}

export function createKnightTextureBundle(maxAnisotropy: number): KnightTextureBundle {
  const chainmail = createChainmailTexture(maxAnisotropy);
  const armorSteel = createArmorSteelTexture(maxAnisotropy);
  const breastplate = createBreastplateTexture(maxAnisotropy);
  const armorGold = createArmorGoldTexture(maxAnisotropy);
  const enchantGlint = createEnchantGlintTexture(maxAnisotropy);

  const all = [chainmail, armorSteel, breastplate, armorGold, enchantGlint];

  return {
    chainmail,
    armorSteel,
    breastplate,
    armorGold,
    enchantGlint,
    dispose: () => {
      for (const t of all) {
        t.dispose();
      }
    },
  };
}

/**
 * Upsamples crisp pixel cloth to 4× resolution, keeping the root rows razor-sharp
 * and 100% opaque while progressively softening (box blur) and fading alpha
 * toward the hem/tips so the fabric end reads like a blurred translucent edge.
 */
function buildRootToTipBlurredTexture(
  srcCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
  tipBlurFade: number,
  solidUntil = 0.28,
  maxTipAlpha = 0.14,
  maxBlurRadius = 5,
): THREE.CanvasTexture {
  const scale = 4;
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  const w = sw * scale;
  const h = sh * scale;

  // Stage 1: Crisp 4× nearest-neighbor upscale (root stays unmistakably chunky Minecraft pixels!)
  const sharp = makeCanvas(w, h);
  sharp.ctx.imageSmoothingEnabled = false;
  sharp.ctx.drawImage(srcCanvas, 0, 0, w, h);
  const srcData = sharp.ctx.getImageData(0, 0, w, h);
  const srcPx = srcData.data;

  const out = makeCanvas(w, h);
  const outData = out.ctx.createImageData(w, h);
  const dstPx = outData.data;

  const fadeStrength = Math.max(0, Math.min(1, tipBlurFade));
  const clampedSolid = Math.max(0.05, Math.min(0.85, solidUntil));
  const denom = Math.max(0.001, 1 - clampedSolid);

  for (let y = 0; y < h; y++) {
    const v = y / Math.max(1, h - 1);
    // Smoothstep curve from root (solid = 0) → tip (blurred/faded = 1)
    const rawT = Math.max(0, Math.min(1, (v - clampedSolid) / denom));
    const t = rawT * rawT * (3 - 2 * rawT) * fadeStrength;

    // Progressive alpha falloff: root = 1.0, tip fades down to maxTipAlpha
    const alphaMul = 1.0 - t * (1.0 - maxTipAlpha);
    // Progressive blur radius: root = 0 px (razor-sharp), tip = maxBlurRadius px (softly blurred!)
    const radius = Math.round(t * maxBlurRadius);

    for (let x = 0; x < w; x++) {
      const dstIdx = (y * w + x) * 4;
      if (radius <= 0) {
        dstPx[dstIdx] = srcPx[dstIdx];
        dstPx[dstIdx + 1] = srcPx[dstIdx + 1];
        dstPx[dstIdx + 2] = srcPx[dstIdx + 2];
        dstPx[dstIdx + 3] = clampByte(srcPx[dstIdx + 3] * alphaMul);
        continue;
      }

      // Premultiplied weighted separable-like box kernel for clean halo-free blur edges
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let sumW = 0;
      const step = radius >= 4 ? 2 : 1;

      for (let dy = -radius; dy <= radius; dy += step) {
        const ny = Math.max(0, Math.min(h - 1, y + dy));
        const wy = 1 - Math.abs(dy) / (radius + 1.2);
        for (let dx = -radius; dx <= radius; dx += step) {
          const nx = Math.max(0, Math.min(w - 1, x + dx));
          const wx = 1 - Math.abs(dx) / (radius + 1.2);
          const weight = wx * wy;
          const sIdx = (ny * w + nx) * 4;
          const a = srcPx[sIdx + 3] / 255;
          sumR += srcPx[sIdx] * a * weight;
          sumG += srcPx[sIdx + 1] * a * weight;
          sumB += srcPx[sIdx + 2] * a * weight;
          sumA += a * weight;
          sumW += weight;
        }
      }

      const avgA = sumA / Math.max(0.0001, sumW);
      if (avgA > 0.002) {
        dstPx[dstIdx] = clampByte(sumR / sumA);
        dstPx[dstIdx + 1] = clampByte(sumG / sumA);
        dstPx[dstIdx + 2] = clampByte(sumB / sumA);
        dstPx[dstIdx + 3] = clampByte(avgA * 255 * alphaMul);
      } else {
        dstPx[dstIdx] = 0;
        dstPx[dstIdx + 1] = 0;
        dstPx[dstIdx + 2] = 0;
        dstPx[dstIdx + 3] = 0;
      }
    }
  }

  out.ctx.putImageData(outData, 0, 0);

  const tex = new THREE.CanvasTexture(out.canvas);
  // LinearFilter allows the 4× supersampled root blocks to stay crisp while the tip blur glides smoothly!
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createPixelFabricTabardTexture(
  baseHex: string,
  accentHex: string,
  trimHex: string,
  maxAnisotropy: number,
  seed = 9103,
  isBack = false,
  tipBlurFade = 0.85,
): THREE.CanvasTexture {
  const w = 12;
  const h = 18;
  const { canvas, ctx } = makeCanvas(w, h);
  const rand = mulberry32(seed);
  const base = hexToRgb(baseHex);
  const accent = hexToRgb(accentHex);
  const trim = hexToRgb(trimHex);
  const dark = mixRgb(base, [18, 22, 28], 0.48);

  ctx.clearRect(0, 0, w, h);

  // Ragged notched alpha-cutout hem at bottom (signature thin Blockbench cloth edge)
  const hemHeights = isBack
    ? [15, 16, 17, 17, 16, 18, 18, 16, 17, 17, 16, 15]
    : [14, 15, 16, 17, 17, 18, 18, 17, 17, 16, 15, 14];

  for (let x = 0; x < w; x++) {
    const maxY = hemHeights[x];
    for (let y = 0; y < maxY; y++) {
      // Small woven tear notches on lower hem for authentic tattered cloth silhouette
      if (y === maxY - 2 && (x === 3 || x === 8) && !isBack) continue;
      if (y === maxY - 1 && x % 4 === 1 && isBack) continue;

      const isBorder = x === 0 || x === w - 1 || y === 0;
      const isBottomTrim = y === maxY - 1 || y === maxY - 2;
      const warpWeft = ((x + y) % 2 === 0 ? 7 : -6) + (rand() - 0.5) * 14;
      const shadeT = y / (h - 1);

      let col = mixRgb(base, dark, shadeT * 0.34);
      if (isBorder) {
        col = trim;
      } else if (isBottomTrim) {
        col = mixRgb(trim, accent, 0.28);
      } else if (y === 1 || y === 2) {
        col = mixRgb(base, dark, 0.28);
      } else if ((x === 1 || x === w - 2) && y % 2 === 0) {
        col = mixRgb(accent, trim, 0.35);
      }

      // Slight translucent weave pinholes near the tattered bottom edge
      const alpha = y >= maxY - 3 && rand() > 0.78 ? 0.72 : 1.0;
      ctx.fillStyle = rgbStr(col[0] + warpWeft, col[1] + warpWeft, col[2] + warpWeft, alpha);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // Woven central diamond crest on front tabard (or vertical heraldic stripe on back)
  if (!isBack) {
    const crest: Array<[number, number]> = [
      [5, 6], [6, 6],
      [4, 7], [5, 7], [6, 7], [7, 7],
      [3, 8], [4, 8], [5, 8], [6, 8], [7, 8], [8, 8],
      [4, 9], [5, 9], [6, 9], [7, 9],
      [5, 10], [6, 10],
    ];
    for (const [cx, cy] of crest) {
      const inner = (cx === 5 || cx === 6) && (cy === 7 || cy === 8 || cy === 9);
      const col = inner ? accent : trim;
      ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      ctx.fillRect(cx, cy, 1, 1);
    }
    ctx.fillStyle = 'rgba(255, 248, 198, 0.9)';
    ctx.fillRect(5, 7, 1, 1);
  } else {
    for (let y = 2; y < 14; y++) {
      ctx.fillStyle = y % 2 === 0 ? rgbStr(trim[0], trim[1], trim[2]) : rgbStr(accent[0], accent[1], accent[2]);
      ctx.fillRect(5, y, 2, 1);
    }
  }

  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.28, 0.14, 5);
}

function createPixelFabricFlapTexture(
  baseHex: string,
  accentHex: string,
  trimHex: string,
  maxAnisotropy: number,
  seed = 9227,
  tipBlurFade = 0.85,
): THREE.CanvasTexture {
  const w = 8;
  const h = 15;
  const { canvas, ctx } = makeCanvas(w, h);
  const rand = mulberry32(seed);
  const base = hexToRgb(baseHex);
  const accent = hexToRgb(accentHex);
  const trim = hexToRgb(trimHex);
  const dark = mixRgb(base, [18, 22, 28], 0.5);

  ctx.clearRect(0, 0, w, h);

  const hem = [11, 13, 14, 15, 14, 13, 12, 10];
  for (let x = 0; x < w; x++) {
    const maxY = hem[x];
    for (let y = 0; y < maxY; y++) {
      if (y === maxY - 2 && x === 5) continue;
      const jitter = ((x + y) % 2 === 0 ? 6 : -6) + (rand() - 0.5) * 12;
      let col = mixRgb(base, dark, (y / h) * 0.36);
      if (x === 0 || x === w - 1 || y === 0) {
        col = trim;
      } else if (y === maxY - 1) {
        col = mixRgb(trim, accent, 0.2);
      } else if (x === 3 && y >= 3 && y <= maxY - 3) {
        col = accent;
      }
      ctx.fillStyle = rgbStr(col[0] + jitter, col[1] + jitter, col[2] + jitter, 1);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.25, 0.12, 5);
}

function createPixelFabricRibbonTexture(
  baseHex: string,
  trimHex: string,
  maxAnisotropy: number,
  seed = 9411,
  tipBlurFade = 0.85,
): THREE.CanvasTexture {
  const w = 6;
  const h = 14;
  const { canvas, ctx } = makeCanvas(w, h);
  const rand = mulberry32(seed);
  const base = hexToRgb(baseHex);
  const trim = hexToRgb(trimHex);
  const dark = mixRgb(base, [16, 20, 26], 0.45);

  ctx.clearRect(0, 0, w, h);

  // Swallow-tail notched pennant ribbon
  const hem = [14, 13, 11, 11, 13, 14];
  for (let x = 0; x < w; x++) {
    const maxY = hem[x];
    for (let y = 0; y < maxY; y++) {
      const jitter = (rand() - 0.5) * 14;
      let col = mixRgb(base, dark, (y / h) * 0.3);
      if (x === 0 || x === w - 1 || y === maxY - 1) {
        col = trim;
      } else if (y === 0) {
        col = trim;
      }
      ctx.fillStyle = rgbStr(col[0] + jitter, col[1] + jitter, col[2] + jitter, 1);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.22, 0.08, 6);
}

function createPixelFabricCollarFringeTexture(
  baseHex: string,
  accentHex: string,
  trimHex: string,
  maxAnisotropy: number,
  seed = 9551,
  tipBlurFade = 0.85,
): THREE.CanvasTexture {
  const w = 20;
  const h = 8;
  const { canvas, ctx } = makeCanvas(w, h);
  const rand = mulberry32(seed);
  const base = hexToRgb(baseHex);
  const accent = hexToRgb(accentHex);
  const trim = hexToRgb(trimHex);
  const dark = mixRgb(base, [14, 18, 24], 0.56);

  ctx.clearRect(0, 0, w, h);

  // Crisp folded V-kerchief / bandana collar points draping neatly across upper chest/back
  const hem = [3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3];
  for (let x = 0; x < w; x++) {
    const maxY = hem[x];
    for (let y = 0; y < maxY; y++) {
      const isTopFold = y === 0;
      const isPiping = y === maxY - 1;
      const isInnerStitch = y === maxY - 2 && x % 2 === 0;
      const isCrest = (x === 9 || x === 10) && y >= 2 && y <= 5;
      const jitter = (rand() - 0.5) * 10;
      let col = mixRgb(base, dark, (y / h) * 0.34);
      if (isTopFold) {
        col = dark;
      } else if (isPiping) {
        col = trim;
      } else if (isCrest) {
        col = mixRgb(accent, trim, 0.35);
      } else if (isInnerStitch) {
        col = mixRgb(base, trim, 0.55);
      }
      ctx.fillStyle = rgbStr(col[0] + jitter, col[1] + jitter, col[2] + jitter, 1);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.74, 0.36, 1);
}

export function createPixelHairWispTexture(
  hairBaseHex: string,
  hairHighlightHex: string,
  hairShadowHex: string,
  maxAnisotropy: number,
  tipBlurFade = 0.85,
): THREE.CanvasTexture {
  const w = 14;
  const h = 6;
  const { canvas, ctx } = makeCanvas(w, h);
  const base = hexToRgb(hairBaseHex);
  const hi = hexToRgb(hairHighlightHex);
  const sh = hexToRgb(hairShadowHex);

  ctx.clearRect(0, 0, w, h);

  // Crisp serrated hair tips protruding beneath sculpted bangs
  const tips = [3, 5, 4, 2, 4, 6, 5, 3, 2, 4, 6, 5, 3, 4];
  for (let x = 0; x < w; x++) {
    const maxY = tips[x];
    for (let y = 0; y < maxY; y++) {
      let col = base;
      if (y === 0) col = sh;
      else if (x % 3 === 1 && y <= 2) col = hi;
      else if (y === maxY - 1) col = mixRgb(base, hi, 0.42);
      ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.62, 0.28, 1);
}

function createPixelHelmetTailTexture(
  accentHex: string,
  trimHex: string,
  baseHex: string,
  maxAnisotropy: number,
  tipBlurFade = 0.85,
): THREE.CanvasTexture {
  const w = 14;
  const h = 24;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  const solid = accentHex.toUpperCase(); // crimson core
  const gold = trimHex.toUpperCase(); // gilded edge trim
  const navy = baseHex.toUpperCase(); // royal navy inner stripe
  const brightGold = '#FFE680';
  const ember = '#FF865E';
  const cyan = '#46E0F5';
  const dark = '#5A211B';

  // Crisp Minecraft pixel map (14×24):
  // Solid ornate root -> split swallow-tail -> dissolving floating tiny pixel shards!
  const rows: string[] = [
    '.GGGYYYYYYGGG.',
    '.GRRGGNNNGGRG.',
    '.GRRGNYYNGRRG.',
    '.GRRGGNNNGGRG.',
    '.GRRRGYYGRRRG.',
    '.GRRRGGGGGRRG.',
    '.GRRRRRRRRRRG.',
    '.GDRRRRRRRRDG.',
    '.GRRGRRGRRGRG.',
    '.GRR.RRRR.RRG.',
    '.GRR..GG..RRG.',
    '.GRG..RR..GRG.',
    '.GRR..DD..RRG.',
    '.GER..RR..REG.',
    '.GR...GG...RG.',
    '.G.R..E...R.G.',
    '..R.G....G.R..',
    '.E...C..R...Y.',
    '...R..G...E...',
    '..G........R..',
    '....E....C....',
    '..R....G......',
    '.......E......',
    '..............',
  ];

  const pal: Record<string, string | null> = {
    '.': null,
    R: solid,
    D: dark,
    G: gold,
    Y: brightGold,
    N: navy,
    E: ember,
    C: cyan,
  };

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    if (!row) continue;
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const hex = ch in pal ? pal[ch] : null;
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // Keep pixels crisp while smoothly fading opacity to 0.0 at the dissolving tip
  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.28, 0.0, 2);
}

export interface PixelFabricTextureBundle {
  frontTabard: THREE.CanvasTexture;
  backTabard: THREE.CanvasTexture;
  hipFlap: THREE.CanvasTexture;
  shoulderRibbon: THREE.CanvasTexture;
  collarFringe: THREE.CanvasTexture;
  helmetTail: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPixelFabricTextureBundle(
  baseHex: string,
  accentHex: string,
  trimHex: string,
  maxAnisotropy: number,
  tipBlurFade = 0.85,
): PixelFabricTextureBundle {
  const frontTabard = createPixelFabricTabardTexture(baseHex, accentHex, trimHex, maxAnisotropy, 9103, false, tipBlurFade);
  const backTabard = createPixelFabricTabardTexture(baseHex, accentHex, trimHex, maxAnisotropy, 9181, true, tipBlurFade);
  const hipFlap = createPixelFabricFlapTexture(baseHex, accentHex, trimHex, maxAnisotropy, 9227, tipBlurFade);
  const shoulderRibbon = createPixelFabricRibbonTexture(baseHex, trimHex, maxAnisotropy, 9411, tipBlurFade);
  const collarFringe = createPixelFabricCollarFringeTexture(baseHex, accentHex, trimHex, maxAnisotropy, 9551, tipBlurFade);
  const helmetTail = createPixelHelmetTailTexture(accentHex, trimHex, baseHex, maxAnisotropy, tipBlurFade);
  const all = [frontTabard, backTabard, hipFlap, shoulderRibbon, collarFringe, helmetTail];

  return {
    frontTabard,
    backTabard,
    hipFlap,
    shoulderRibbon,
    collarFringe,
    helmetTail,
    dispose: () => {
      for (const t of all) {
        t.dispose();
      }
    },
  };
}

/**
 * Crisp alpha-cutout NearestFilter pixel sheet texture in SRGB color space.
 * Used for structural thin stacked armor plates, weapons, frames, and cages.
 */
function buildCrispAlphaSheetTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface PixelHairSheetBundle {
  bangLock: THREE.CanvasTexture;
  bangOver: THREE.CanvasTexture;
  sideLock: THREE.CanvasTexture;
  backCurtain: THREE.CanvasTexture;
  crownDrift: THREE.CanvasTexture;
  tuftFin: THREE.CanvasTexture;
  flyawayWisp: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPixelHairSheetBundle(
  theme: TimThemePalette,
  maxAnisotropy: number,
  tipBlurFade = 0.85,
): PixelHairSheetBundle {
  const base = hexToRgb(theme.hairBase);
  const hi = hexToRgb(theme.hairHighlight);
  const brightHi = mixRgb(hi, [255, 246, 224], 0.42);
  const sh = hexToRgb(theme.hairShadow);

  // Natural cohesive Minecraft lock sheet — soft root merge (no harsh dark horizontal bar!) + subtle strand depth
  const makeRichStrandSheet = (
    w: number,
    h: number,
    tips: number[],
    gaps: Set<string>,
    seed: number,
    solidUntil: number,
    tipAlpha: number,
    blurR: number,
    haloY: number,
  ): THREE.CanvasTexture => {
    const { canvas, ctx } = makeCanvas(w, h);
    const rand = mulberry32(seed);
    ctx.clearRect(0, 0, w, h);

    for (let x = 0; x < w; x++) {
      const maxY = tips[x % tips.length];
      const lockPhase = x % 4;
      const lockBias = lockPhase === 1 ? 0.16 : lockPhase === 2 ? 0.08 : lockPhase === 0 ? -0.16 : -0.04;
      for (let y = 0; y < maxY; y++) {
        if (gaps.has(`${x},${y}`)) continue;
        const v = y / Math.max(1, h - 1);
        let col = mixRgb(sh, base, Math.min(1, 0.45 + v * 0.55));
        if (lockBias > 0) col = mixRgb(col, hi, lockBias * 1.1);
        else col = mixRgb(col, sh, -lockBias * 1.1);

        // Soft curved highlight ribbon across mid locks
        const distHalo = Math.abs(y - (haloY + Math.sin(x * 0.65) * 0.8));
        if (distHalo < 0.9 && lockPhase !== 0) {
          col = mixRgb(col, brightHi, 0.46 - distHalo * 0.22);
        } else if (distHalo < 1.5 && lockPhase === 1) {
          col = mixRgb(col, hi, 0.28);
        }

        // Gentle root blend & sunlit lock tips (zero hard black root bar)
        if (y === 0) col = mixRgb(col, sh, 0.14);
        else if (y === maxY - 1) col = mixRgb(col, hi, 0.34);

        const j = (rand() - 0.5) * 7;
        ctx.fillStyle = rgbStr(col[0] + j, col[1] + j * 0.9, col[2] + j * 0.85, 1);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, solidUntil, tipAlpha, blurR);
  };

  // Sculpted front bangs curtain (12×12)
  const bangGaps = new Set(['3,8', '3,9', '3,10', '3,11', '7,7', '7,8', '7,9', '7,10', '7,11', '10,10']);
  const bangLock = makeRichStrandSheet(
    12,
    12,
    [7, 9, 11, 6, 8, 10, 11, 6, 8, 10, 9, 6],
    bangGaps,
    1103,
    0.72,
    0.26,
    1,
    3.6,
  );

  // Delicate wispy translucent over-bangs framing the main sculpted locks
  const overGaps = new Set(['0,0', '3,0', '3,1', '3,2', '3,3', '3,4', '3,5', '3,6', '3,7', '3,8', '3,9', '6,3', '6,4', '6,5', '6,6', '6,7', '6,8']);
  const bangOver = makeRichStrandSheet(
    10,
    11,
    [5, 8, 10, 2, 7, 10, 5, 8, 9, 4],
    overGaps,
    1151,
    0.58,
    0.18,
    2,
    2.8,
  );

  // Slim temple sideburn tips (10×14)
  const sideGaps = new Set(['3,10', '3,11', '3,12', '7,9', '7,10', '7,11', '7,12', '7,13']);
  const sideLock = makeRichStrandSheet(
    10,
    14,
    [6, 9, 12, 8, 10, 13, 11, 7, 10, 6],
    sideGaps,
    1187,
    0.66,
    0.22,
    1,
    4.0,
  );

  // Soft feathered nape fringe tips (16×10 — seamlessly emerges from cube nape!)
  const backGaps = new Set(['4,7', '4,8', '4,9', '9,6', '9,7', '9,8', '9,9', '13,7', '13,8']);
  const backCurtain = makeRichStrandSheet(
    16,
    10,
    [5, 7, 8, 9, 6, 8, 9, 7, 5, 8, 9, 7, 6, 8, 7, 5],
    backGaps,
    1249,
    0.62,
    0.2,
    1,
    3.4,
  );

  // Layered crown drift sheet (14×10)
  const crownDrift = makeRichStrandSheet(
    14,
    10,
    [6, 8, 9, 10, 10, 9, 8, 10, 9, 8, 9, 8, 7, 5],
    new Set(['6,9']),
    1291,
    0.76,
    0.28,
    1,
    3.2,
  );

  // Spiky layered tuft / cowlick fin (12×9)
  const tuftFin = makeRichStrandSheet(
    12,
    9,
    [3, 5, 8, 9, 6, 8, 5, 4, 7, 8, 5, 3],
    new Set(['4,8', '8,7']),
    1319,
    0.72,
    0.24,
    1,
    2.6,
  );

  // Grounded windswept cowlick & flyaway curl (6×12 — solid 2px base at bottom y=11 so ahoge anchors seamlessly!)
  const flyawayCanvas = makeCanvas(6, 12);
  flyawayCanvas.ctx.clearRect(0, 0, 6, 12);
  const flyPts: Array<[number, number, number]> = [
    [3, 0, 1], [3, 1, 1], [2, 2, 2], [2, 3, 2], [1, 4, 2],
    [1, 5, 2], [1, 6, 2], [2, 7, 2], [2, 8, 2], [2, 9, 2], [1, 10, 3], [1, 11, 3],
  ];
  for (const [fx, fy, fw] of flyPts) {
    const col = fy >= 8 ? sh : fy >= 4 ? base : hi;
    flyawayCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
    flyawayCanvas.ctx.fillRect(fx, fy, fw, 1);
  }
  const flyawayWisp = buildRootToTipBlurredTexture(flyawayCanvas.canvas, maxAnisotropy, tipBlurFade, 0.72, 0.28, 1);

  const all = [bangLock, bangOver, sideLock, backCurtain, crownDrift, tuftFin, flyawayWisp];
  return {
    bangLock,
    bangOver,
    sideLock,
    backCurtain,
    crownDrift,
    tuftFin,
    flyawayWisp,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

export interface PixelArmorSheetBundle {
  cuirassFront: THREE.CanvasTexture;
  cuirassBack: THREE.CanvasTexture;
  cuirassLame: THREE.CanvasTexture;
  filigreePlastron: THREE.CanvasTexture;
  backWingFin: THREE.CanvasTexture;
  pauldronScale: THREE.CanvasTexture;
  tassetPlate: THREE.CanvasTexture;
  vambraceWrap: THREE.CanvasTexture;
  greaveFront: THREE.CanvasTexture;
  gorgetTrim: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPixelArmorSheetBundle(maxAnisotropy: number): PixelArmorSheetBundle {
  const light = hexToRgb('#E6FAFF');
  const mid = hexToRgb('#99AAB5');
  const shade = hexToRgb('#505C66');
  const dark = hexToRgb('#202830');
  const gold = hexToRgb('#D4AF37');
  const goldSh = hexToRgb('#8A6A16');
  const goldHi = hexToRgb('#FFF0A6');
  const gemCyan = hexToRgb('#4CE6FF');
  const gemHi = hexToRgb('#DCFFFF');

  const drawBevelPlate = (
    w: number,
    h: number,
    seed: number,
    notchMask: (x: number, y: number, w: number, h: number) => boolean,
    decorFn?: (ctx: CanvasRenderingContext2D) => void,
  ): THREE.CanvasTexture => {
    const { canvas, ctx } = makeCanvas(w, h);
    const rand = mulberry32(seed);
    ctx.clearRect(0, 0, w, h);

    for (let y = 0; y < h; y++) {
      const v = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x++) {
        if (notchMask(x, y, w, h)) continue;
        const distC = Math.abs(x - (w - 1) * 0.5) / Math.max(1, w * 0.5);
        let col = mixRgb(light, mid, distC * 0.62 + v * 0.38);
        // Stronger forged-steel side shading for dramatic stepped-layer depth!
        if (distC > 0.68) col = mixRgb(col, shade, 0.56);
        // Subtle horizontal forged grain & lower lip bevel shadow
        if (y === h - 2) col = mixRgb(col, shade, 0.55);
        const edge = x === 0 || x === w - 1 || y === 0 || y === h - 1;
        if (edge) col = dark;
        else if (y === 1 || x === 1) col = mixRgb(col, light, 0.52);
        else if (distC < 0.18 && y > 1 && y < h - 2) col = mixRgb(col, light, 0.25);
        const j = (rand() - 0.5) * 14;
        ctx.fillStyle = rgbStr(col[0] + j, col[1] + j, col[2] + j, 1);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (decorFn) decorFn(ctx);
    return buildCrispAlphaSheetTexture(canvas, maxAnisotropy);
  };

  // Sculpted notched cuirass front backing plate (16×16) with deep beveled ribs & rivets
  const cuirassFront = drawBevelPlate(
    16,
    16,
    4111,
    (x, y, w, h) =>
      (y === 0 && (x < 3 || x > w - 4)) ||
      (y === 0 && x >= 6 && x <= 9) ||
      (y === h - 1 && (x < 2 || x > w - 3)) ||
      (y === h - 2 && (x === 0 || x === w - 1)),
    (ctx) => {
      ctx.fillStyle = rgbStr(goldSh[0], goldSh[1], goldSh[2]);
      ctx.fillRect(2, 13, 12, 1);
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(3, 1, 10, 1);
      ctx.fillRect(2, 14, 12, 1);
      ctx.fillRect(7, 2, 2, 12);
      // Forged pectoral rib lines
      ctx.fillStyle = rgbStr(shade[0], shade[1], shade[2]);
      ctx.fillRect(2, 5, 4, 1);
      ctx.fillRect(10, 5, 4, 1);
      ctx.fillRect(3, 9, 3, 1);
      ctx.fillRect(10, 9, 3, 1);
      // Steel corner rivets
      ctx.fillStyle = rgbStr(light[0], light[1], light[2]);
      ctx.fillRect(2, 3, 1, 1);
      ctx.fillRect(13, 3, 1, 1);
      ctx.fillRect(2, 11, 1, 1);
      ctx.fillRect(13, 11, 1, 1);
    },
  );

  // Back cuirass plate with ornate double spine channels (16×16)
  const cuirassBack = drawBevelPlate(
    16,
    16,
    4177,
    (x, y, w, h) =>
      (y === 0 && (x < 2 || x > w - 3)) ||
      (y === h - 1 && (x < 2 || x > w - 3)),
    (ctx) => {
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(2, 1, 12, 1);
      ctx.fillRect(2, 14, 12, 1);
      ctx.fillRect(6, 2, 4, 12);
      ctx.fillStyle = rgbStr(dark[0], dark[1], dark[2]);
      ctx.fillRect(7, 3, 2, 10);
      ctx.fillStyle = rgbStr(gemCyan[0], gemCyan[1], gemCyan[2]);
      ctx.fillRect(7, 5, 2, 2);
      ctx.fillRect(7, 9, 2, 1);
      ctx.fillStyle = rgbStr(goldHi[0], goldHi[1], goldHi[2]);
      ctx.fillRect(6, 4, 1, 1);
      ctx.fillRect(9, 4, 1, 1);
    },
  );

  // Cascading scalloped armor lame strip (used for chest/back/flank tiered overlap!) (14×6)
  const cuirassLame = drawBevelPlate(
    14,
    6,
    4219,
    (x, y, w, h) =>
      (y === 0 && (x === 0 || x === w - 1)) ||
      (y === h - 1 && (x === 0 || x === w - 1 || x === 6 || x === 7)),
    (ctx) => {
      ctx.fillStyle = rgbStr(goldSh[0], goldSh[1], goldSh[2]);
      ctx.fillRect(1, 3, 12, 1);
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(1, 4, 5, 1);
      ctx.fillRect(8, 4, 5, 1);
      ctx.fillRect(6, 3, 2, 2);
      ctx.fillStyle = rgbStr(goldHi[0], goldHi[1], goldHi[2]);
      ctx.fillRect(2, 4, 2, 1);
      ctx.fillRect(10, 4, 2, 1);
      ctx.fillRect(6, 1, 2, 1);
      ctx.fillStyle = rgbStr(light[0], light[1], light[2]);
      ctx.fillRect(2, 1, 1, 1);
      ctx.fillRect(11, 1, 1, 1);
    },
  );

  // Ornate open alpha-cutout gold filigree plastron crest floating proud of chest (14×14)
  const fCanvas = makeCanvas(14, 14);
  fCanvas.ctx.clearRect(0, 0, 14, 14);
  const fc = fCanvas.ctx;
  const px = (x: number, y: number, w: number, h: number, rgb: [number, number, number]) => {
    fc.fillStyle = rgbStr(rgb[0], rgb[1], rgb[2]);
    fc.fillRect(x, y, w, h);
  };
  // Winged shoulder chevrons
  px(1, 1, 4, 1, gold); px(9, 1, 4, 1, gold);
  px(2, 2, 4, 1, goldHi); px(8, 2, 4, 1, goldHi);
  px(3, 3, 3, 1, gold); px(8, 3, 3, 1, gold);
  // Ribcage scrollwork arcs
  px(1, 5, 3, 1, gold); px(10, 5, 3, 1, gold);
  px(2, 6, 3, 1, goldSh); px(9, 6, 3, 1, goldSh);
  px(3, 9, 3, 1, gold); px(8, 9, 3, 1, gold);
  // Central sword-spine filigree
  px(6, 1, 2, 12, gold);
  px(5, 3, 4, 4, gold);
  px(4, 4, 6, 2, goldHi);
  px(6, 10, 2, 3, goldHi);
  // Glowing cyan heart gem
  px(6, 4, 2, 2, gemCyan);
  px(6, 4, 1, 1, gemHi);
  // Lower belt clasp bar
  px(4, 12, 6, 1, goldSh);
  px(5, 11, 4, 1, goldHi);
  const filigreePlastron = buildCrispAlphaSheetTexture(fCanvas.canvas, maxAnisotropy);

  // Swept steel & gold winged back-fin vane (9×13)
  const wCanvas = makeCanvas(9, 13);
  wCanvas.ctx.clearRect(0, 0, 9, 13);
  const wc = wCanvas.ctx;
  const wp = (x: number, y: number, w: number, h: number, rgb: [number, number, number]) => {
    wc.fillStyle = rgbStr(rgb[0], rgb[1], rgb[2]);
    wc.fillRect(x, y, w, h);
  };
  // Stepped feathered wing silhouette anchored at inner-left edge (x=0)
  const wingLens = [3, 5, 7, 8, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  for (let y = 0; y < wingLens.length; y++) {
    const len = wingLens[y];
    wp(0, y, len, 1, mid);
    wp(0, y, 1, 1, gold);
    wp(len - 1, y, 1, 1, dark);
    if (len >= 3) wp(len - 2, y, 1, 1, y % 2 === 0 ? goldHi : light);
    if (y === 2 || y === 5 || y === 8) wp(2, y, Math.max(1, len - 4), 1, gold);
    if (y === 4 && len >= 5) wp(2, y, 3, 1, gemCyan);
  }
  const backWingFin = buildCrispAlphaSheetTexture(wCanvas.canvas, maxAnisotropy);

  // Upgraded overlapping feathered steel pauldron scale sheet (12×7) with rich bevel + double gold scallop
  const pauldronScale = drawBevelPlate(
    12,
    7,
    4253,
    (x, y, w, h) =>
      (y === 0 && (x === 0 || x === w - 1)) ||
      (y === h - 1 && (x === 0 || x === w - 1 || x === 5 || x === 6)),
    (ctx) => {
      ctx.fillStyle = rgbStr(goldSh[0], goldSh[1], goldSh[2]);
      ctx.fillRect(1, 4, 10, 1);
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(1, 5, 4, 1);
      ctx.fillRect(7, 5, 4, 1);
      ctx.fillRect(5, 3, 2, 2);
      ctx.fillStyle = rgbStr(goldHi[0], goldHi[1], goldHi[2]);
      ctx.fillRect(2, 5, 1, 1);
      ctx.fillRect(9, 5, 1, 1);
      ctx.fillRect(5, 2, 2, 1);
      ctx.fillStyle = rgbStr(gemCyan[0], gemCyan[1], gemCyan[2]);
      ctx.fillRect(5, 3, 2, 1);
    },
  );

  // Upgraded ornate scalloped waist tasset scale sheet (10×7)
  const tassetPlate = drawBevelPlate(
    10,
    7,
    4339,
    (x, y, w, h) =>
      (y === h - 1 && (x === 0 || x === w - 1 || x === 4 || x === 5)),
    (ctx) => {
      ctx.fillStyle = rgbStr(goldSh[0], goldSh[1], goldSh[2]);
      ctx.fillRect(1, 4, 8, 1);
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(1, 5, 3, 1);
      ctx.fillRect(6, 5, 3, 1);
      ctx.fillRect(4, 1, 2, 4);
      ctx.fillStyle = rgbStr(goldHi[0], goldHi[1], goldHi[2]);
      ctx.fillRect(4, 2, 2, 1);
      ctx.fillRect(2, 5, 1, 1);
      ctx.fillRect(7, 5, 1, 1);
    },
  );

  // Slotted ornate vambrace wrap sheet with gilded cuff & center rib (10×9)
  const vambraceWrap = drawBevelPlate(
    10,
    9,
    4421,
    (x, y, w) =>
      (y === 0 && (x === 0 || x === w - 1)) ||
      (y === 4 && (x === 3 || x === 6)),
    (ctx) => {
      ctx.fillStyle = rgbStr(goldSh[0], goldSh[1], goldSh[2]);
      ctx.fillRect(0, 6, 10, 1);
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(0, 7, 10, 1);
      ctx.fillRect(4, 1, 2, 6);
      ctx.fillStyle = rgbStr(goldHi[0], goldHi[1], goldHi[2]);
      ctx.fillRect(4, 2, 2, 1);
      ctx.fillStyle = rgbStr(gemCyan[0], gemCyan[1], gemCyan[2]);
      ctx.fillRect(4, 4, 2, 1);
    },
  );

  // Winged ornate shin greave sheet with gold knee-guard crest (10×12)
  const greaveFront = drawBevelPlate(
    10,
    12,
    4507,
    (x, y, w, h) =>
      (y === 0 && (x < 2 || x > w - 3)) ||
      (y === h - 1 && (x === 0 || x === w - 1)),
    (ctx) => {
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(2, 1, 6, 2);
      ctx.fillRect(1, 2, 8, 1);
      ctx.fillRect(4, 3, 2, 8);
      ctx.fillRect(1, 9, 8, 1);
      ctx.fillStyle = rgbStr(gemCyan[0], gemCyan[1], gemCyan[2]);
      ctx.fillRect(4, 2, 2, 1);
      ctx.fillStyle = rgbStr(goldHi[0], goldHi[1], goldHi[2]);
      ctx.fillRect(4, 1, 2, 1);
      ctx.fillRect(4, 5, 2, 1);
    },
  );

  // High crenellated gilded gorget neck-guard sheet (16×6)
  const gorgetTrim = drawBevelPlate(
    16,
    6,
    4591,
    (x, y, w, h) =>
      (y === 0 && x % 4 === 0) ||
      (y === h - 1 && (x < 2 || x > w - 3)),
    (ctx) => {
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(1, 0, 14, 1);
      ctx.fillRect(2, 4, 12, 1);
      ctx.fillRect(6, 1, 4, 4);
      ctx.fillStyle = rgbStr(gemCyan[0], gemCyan[1], gemCyan[2]);
      ctx.fillRect(7, 2, 2, 2);
      ctx.fillStyle = rgbStr(gemHi[0], gemHi[1], gemHi[2]);
      ctx.fillRect(7, 2, 1, 1);
    },
  );

  const all = [
    cuirassFront,
    cuirassBack,
    cuirassLame,
    filigreePlastron,
    backWingFin,
    pauldronScale,
    tassetPlate,
    vambraceWrap,
    greaveFront,
    gorgetTrim,
  ];
  return {
    cuirassFront,
    cuirassBack,
    cuirassLame,
    filigreePlastron,
    backWingFin,
    pauldronScale,
    tassetPlate,
    vambraceWrap,
    greaveFront,
    gorgetTrim,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

export interface PixelItemSheetBundle {
  swordCore: THREE.CanvasTexture;
  swordAura: THREE.CanvasTexture;
  pickaxeCore: THREE.CanvasTexture;
  pickaxeAura: THREE.CanvasTexture;
  lanternCage: THREE.CanvasTexture;
  lanternFlame: THREE.CanvasTexture;
  capeBanner: THREE.CanvasTexture;
  scarfTail: THREE.CanvasTexture;
  bandanaBand: THREE.CanvasTexture;
  bandanaCrown: THREE.CanvasTexture;
  bandanaTail: THREE.CanvasTexture;
  packFlap: THREE.CanvasTexture;
  beanieFin: THREE.CanvasTexture;
  audioRing: THREE.CanvasTexture;
  goggleLens: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPixelItemSheetBundle(
  theme: TimThemePalette,
  maxAnisotropy: number,
  tipBlurFade = 0.85,
): PixelItemSheetBundle {
  const steel = hexToRgb('#DAE6F2');
  const steelShade = hexToRgb('#7B8C9E');
  const dia = hexToRgb('#5CE1E6');
  const diaHi = hexToRgb('#D4FFFF');
  const gold = hexToRgb('#D4AF37');
  const wood = hexToRgb('#7C5230');
  const woodDark = hexToRgb('#4A2E19');
  const capeB = hexToRgb(theme.capeBase);
  const capeT = hexToRgb(theme.capeTrim);
  const scarfB = hexToRgb(theme.scarfBase);
  const scarfS = hexToRgb(theme.scarfStripe);
  const packB = hexToRgb(theme.backpackBase);
  const packS = hexToRgb(theme.backpackStrap);
  const hgB = hexToRgb(theme.headgearBase);
  const hgA = hexToRgb(theme.headgearAccent);

  // 1. Multi-layer Pixel Sword (16×16 classic diagonal-vertical upright sword)
  const makeSword = (isAura: boolean): THREE.CanvasTexture => {
    const w = 11;
    const h = 24;
    const { canvas, ctx } = makeCanvas(w, h);
    ctx.clearRect(0, 0, w, h);

    if (!isAura) {
      // Blade tip
      ctx.fillStyle = rgbStr(steel[0], steel[1], steel[2]);
      ctx.fillRect(5, 0, 1, 2);
      ctx.fillRect(4, 2, 3, 13);
      ctx.fillStyle = rgbStr(steelShade[0], steelShade[1], steelShade[2]);
      ctx.fillRect(4, 2, 1, 13);
      ctx.fillStyle = rgbStr(dia[0], dia[1], dia[2]);
      ctx.fillRect(5, 3, 1, 11);
      ctx.fillStyle = rgbStr(diaHi[0], diaHi[1], diaHi[2]);
      ctx.fillRect(5, 2, 1, 3);
      // Crossguard
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(1, 15, 9, 2);
      ctx.fillRect(2, 14, 7, 1);
      ctx.fillStyle = rgbStr(diaHi[0], diaHi[1], diaHi[2]);
      ctx.fillRect(5, 15, 1, 1);
      // Grip & pommel
      ctx.fillStyle = rgbStr(woodDark[0], woodDark[1], woodDark[2]);
      ctx.fillRect(4, 17, 3, 5);
      ctx.fillStyle = rgbStr(wood[0], wood[1], wood[2]);
      ctx.fillRect(5, 17, 1, 5);
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(4, 22, 3, 2);
      return buildCrispAlphaSheetTexture(canvas, maxAnisotropy);
    }

    // Translucent cyan energy edge aura (softly blurred & faded outward!)
    for (let y = 0; y < 16; y++) {
      const a = 0.25 + (1 - y / 16) * 0.55;
      ctx.fillStyle = rgbStr(dia[0], dia[1], dia[2], a);
      ctx.fillRect(3, y, 1, 1);
      ctx.fillRect(7, y, 1, 1);
      if (y < 4) {
        ctx.fillStyle = rgbStr(diaHi[0], diaHi[1], diaHi[2], a);
        ctx.fillRect(4, y, 3, 1);
      }
    }
    return buildRootToTipBlurredTexture(canvas, maxAnisotropy, Math.max(0.6, tipBlurFade), 0.15, 0.2, 4);
  };

  // 2. Multi-layer Pixel Pickaxe
  const makePickaxe = (isAura: boolean): THREE.CanvasTexture => {
    const w = 15;
    const h = 18;
    const { canvas, ctx } = makeCanvas(w, h);
    ctx.clearRect(0, 0, w, h);

    if (!isAura) {
      // Wooden shaft
      ctx.fillStyle = rgbStr(woodDark[0], woodDark[1], woodDark[2]);
      ctx.fillRect(6, 2, 3, 16);
      ctx.fillStyle = rgbStr(wood[0], wood[1], wood[2]);
      ctx.fillRect(7, 2, 1, 15);
      // Curved diamond pickaxe head
      const arc: Array<[number, number, number]> = [
        [2, 1, 11],
        [1, 2, 13],
        [0, 3, 4],
        [11, 3, 4],
        [0, 4, 3],
        [12, 4, 3],
        [1, 5, 2],
        [12, 5, 2],
      ];
      for (const [ax, ay, alen] of arc) {
        ctx.fillStyle = rgbStr(dia[0], dia[1], dia[2]);
        ctx.fillRect(ax, ay, alen, 1);
      }
      ctx.fillStyle = rgbStr(diaHi[0], diaHi[1], diaHi[2]);
      ctx.fillRect(3, 1, 9, 1);
      ctx.fillRect(0, 4, 1, 2);
      ctx.fillRect(14, 4, 1, 2);
      ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2]);
      ctx.fillRect(6, 1, 3, 3);
      return buildCrispAlphaSheetTexture(canvas, maxAnisotropy);
    }

    ctx.fillStyle = rgbStr(dia[0], dia[1], dia[2], 0.65);
    ctx.fillRect(1, 0, 13, 2);
    ctx.fillRect(0, 2, 3, 5);
    ctx.fillRect(12, 2, 3, 5);
    return buildRootToTipBlurredTexture(canvas, maxAnisotropy, 0.85, 0.1, 0.25, 4);
  };

  // 3. Thin alpha-cutout Iron Lantern Cage face
  const lanternCageCanvas = makeCanvas(10, 12);
  lanternCageCanvas.ctx.clearRect(0, 0, 10, 12);
  lanternCageCanvas.ctx.fillStyle = '#2d343e';
  lanternCageCanvas.ctx.fillRect(0, 0, 10, 2);
  lanternCageCanvas.ctx.fillRect(0, 10, 10, 2);
  lanternCageCanvas.ctx.fillRect(0, 0, 2, 12);
  lanternCageCanvas.ctx.fillRect(8, 0, 2, 12);
  lanternCageCanvas.ctx.fillRect(4, 2, 2, 8);
  lanternCageCanvas.ctx.fillStyle = '#5c6672';
  lanternCageCanvas.ctx.fillRect(1, 0, 8, 1);
  lanternCageCanvas.ctx.fillRect(1, 10, 8, 1);
  const lanternCage = buildCrispAlphaSheetTexture(lanternCageCanvas.canvas, maxAnisotropy);

  // 4. Soft glowing layered Lantern Flame sheet
  const lanternFlameCanvas = makeCanvas(8, 10);
  lanternFlameCanvas.ctx.clearRect(0, 0, 8, 10);
  lanternFlameCanvas.ctx.fillStyle = 'rgba(255, 145, 38, 0.85)';
  lanternFlameCanvas.ctx.fillRect(2, 2, 4, 7);
  lanternFlameCanvas.ctx.fillRect(1, 4, 6, 4);
  lanternFlameCanvas.ctx.fillStyle = 'rgba(255, 224, 120, 0.96)';
  lanternFlameCanvas.ctx.fillRect(3, 4, 2, 4);
  lanternFlameCanvas.ctx.fillStyle = '#ffffff';
  lanternFlameCanvas.ctx.fillRect(3, 5, 2, 2);
  const lanternFlame = buildRootToTipBlurredTexture(lanternFlameCanvas.canvas, maxAnisotropy, 0.9, 0.15, 0.3, 4);

  // 5. Fluttering Multi-Layer Banner Cape (solid embroidered shoulder -> blurred ragged hem!)
  const capeCanvas = makeCanvas(16, 24);
  capeCanvas.ctx.clearRect(0, 0, 16, 24);
  const capeHem = [20, 22, 23, 22, 21, 23, 24, 24, 24, 24, 23, 21, 22, 23, 22, 20];
  const capeRand = mulberry32(6217);
  for (let x = 0; x < 16; x++) {
    const maxY = capeHem[x];
    for (let y = 0; y < maxY; y++) {
      if (y === maxY - 2 && (x === 3 || x === 12)) continue;
      let col = mixRgb(capeB, [16, 20, 28], (y / 24) * 0.34);
      if (x === 0 || x === 15 || y === 0 || y === maxY - 1) col = capeT;
      else if ((x === 2 || x === 13) && y % 2 === 0) col = mixRgb(capeB, capeT, 0.45);
      const d = Math.abs(x - 7.5) + Math.abs(y - 9.5);
      if (d <= 4.3 && d >= 2.2) col = capeT;
      else if (d < 2.2) col = mixRgb(capeT, [255, 248, 198], 0.45);
      const j = (capeRand() - 0.5) * 14;
      capeCanvas.ctx.fillStyle = rgbStr(col[0] + j, col[1] + j, col[2] + j, 1);
      capeCanvas.ctx.fillRect(x, y, 1, 1);
    }
  }
  const capeBanner = buildRootToTipBlurredTexture(capeCanvas.canvas, maxAnisotropy, tipBlurFade, 0.44, 0.14, 6);

  // 6. Crisp Striped & Fringed Scarf Tail Sheet (solid woven root -> notched tip feather)
  const scarfCanvas = makeCanvas(10, 14);
  scarfCanvas.ctx.clearRect(0, 0, 10, 14);
  const scarfDark = mixRgb(scarfB, [18, 12, 10], 0.44);
  const scarfHem = [12, 14, 13, 11, 14, 14, 11, 13, 14, 12];
  for (let x = 0; x < 10; x++) {
    for (let y = 0; y < scarfHem[x]; y++) {
      let col = mixRgb(scarfB, scarfDark, (y / 14) * 0.28);
      if (x === 0 || x === 9) col = scarfDark;
      else if (y === 2 || y === 3 || y === 8 || y === 9) col = scarfS;
      else if (x === 4 && y % 2 === 0) col = mixRgb(scarfB, scarfS, 0.35);
      if (y === scarfHem[x] - 1) col = scarfS;
      scarfCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      scarfCanvas.ctx.fillRect(x, y, 1, 1);
    }
  }
  const scarfTail = buildRootToTipBlurredTexture(scarfCanvas.canvas, maxAnisotropy, tipBlurFade, 0.68, 0.28, 2);

  // 6b. Patterned Bandana Forehead Band (16×6 crisp cloth weave + crease folds + stitched diamond pattern)
  const bandCanvas = makeCanvas(16, 6);
  const bandDark = mixRgb(scarfB, [18, 10, 10], 0.46);
  const bandLight = mixRgb(scarfB, [255, 232, 210], 0.22);
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 16; x++) {
      let col = y === 2 ? bandLight : y === 4 ? bandDark : scarfB;
      if (y === 0 || y === 5) col = bandDark;
      if (y === 1 && x % 2 === 0) col = scarfS; // gold/accent stitch trim
      if ((y === 2 || y === 3) && (x === 7 || x === 8 || (x % 4 === 2 && y === 3))) col = scarfS;
      bandCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      bandCanvas.ctx.fillRect(x, y, 1, 1);
    }
  }
  const bandanaBand = configurePixelTexture(bandCanvas.canvas, maxAnisotropy, true);

  // 6c. Pleated Bandana Crown Drape (16×12 woven cloth folds covering head crown)
  const bCrownCanvas = makeCanvas(16, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 16; x++) {
      const diag = (x + y * 2) % 5;
      let col = diag === 0 ? bandDark : diag === 2 ? bandLight : scarfB;
      if (x === 0 || x === 15 || y === 0 || y === 11) col = bandDark;
      if ((x === 7 || x === 8) && y >= 4 && y <= 7) col = scarfS;
      bCrownCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      bCrownCanvas.ctx.fillRect(x, y, 1, 1);
    }
  }
  const bandanaCrown = configurePixelTexture(bCrownCanvas.canvas, maxAnisotropy, true);

  // 6d. Trailing Swallow-Tail Bandana Ribbon (8×14 crisp tied knot tail -> feathered tip)
  const bTailCanvas = makeCanvas(8, 14);
  bTailCanvas.ctx.clearRect(0, 0, 8, 14);
  const bTailHem = [13, 14, 12, 10, 10, 12, 14, 13];
  for (let x = 0; x < 8; x++) {
    const maxY = bTailHem[x];
    for (let y = 0; y < maxY; y++) {
      let col = mixRgb(scarfB, bandDark, (y / 14) * 0.32);
      if (x === 0 || x === 7 || y === 0) col = bandDark;
      else if (y === maxY - 1 || (x === 3 && y >= 3 && y <= 7)) col = scarfS;
      else if (y === 2) col = scarfS;
      bTailCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      bTailCanvas.ctx.fillRect(x, y, 1, 1);
    }
  }
  const bandanaTail = buildRootToTipBlurredTexture(bTailCanvas.canvas, maxAnisotropy, tipBlurFade, 0.7, 0.24, 1);

  // 7. Layered Backpack Flap & Tassel Sheet
  const packCanvas = makeCanvas(14, 10);
  packCanvas.ctx.clearRect(0, 0, 14, 10);
  const packHem = [8, 9, 10, 9, 8, 8, 9, 9, 8, 8, 9, 10, 9, 8];
  for (let x = 0; x < 14; x++) {
    for (let y = 0; y < packHem[x]; y++) {
      let col = y < 5 ? packS : packB;
      if (x === 0 || x === 13 || y === 0) col = packS;
      if ((x === 3 || x === 10) && y >= 5 && y <= 7) col = gold;
      packCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      packCanvas.ctx.fillRect(x, y, 1, 1);
    }
  }
  const packFlap = buildRootToTipBlurredTexture(packCanvas.canvas, maxAnisotropy, tipBlurFade * 0.7, 0.45, 0.35, 3);

  // 8. Knitted Beanie Fin Sheet (used for layered cuff & crossed pom-pom fins)
  const beanieCanvas = makeCanvas(12, 8);
  beanieCanvas.ctx.clearRect(0, 0, 12, 8);
  const bHem = [5, 7, 8, 7, 6, 8, 8, 6, 7, 8, 7, 5];
  for (let x = 0; x < 12; x++) {
    for (let y = 0; y < bHem[x]; y++) {
      const col = y >= bHem[x] - 2 ? hgA : x % 2 === 0 ? hgB : mixRgb(hgB, [255, 255, 255], 0.15);
      beanieCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      beanieCanvas.ctx.fillRect(x, y, 1, 1);
    }
  }
  const beanieFin = buildRootToTipBlurredTexture(beanieCanvas.canvas, maxAnisotropy, tipBlurFade * 0.65, 0.45, 0.38, 3);

  // 9. Translucent Headphones Sound-Wave Ring Sheet
  const ringCanvas = makeCanvas(12, 12);
  ringCanvas.ctx.clearRect(0, 0, 12, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const d = Math.hypot(x - 5.5, y - 5.5);
      if (d >= 3.6 && d <= 5.4) {
        ringCanvas.ctx.fillStyle = rgbStr(hgA[0], hgA[1], hgA[2], d < 4.5 ? 0.95 : 0.45);
        ringCanvas.ctx.fillRect(x, y, 1, 1);
      } else if (d >= 1.5 && d <= 2.6) {
        ringCanvas.ctx.fillStyle = rgbStr(hgB[0], hgB[1], hgB[2], 0.88);
        ringCanvas.ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const audioRing = buildCrispAlphaSheetTexture(ringCanvas.canvas, maxAnisotropy);

  // 10. Layered Goggles Glint Lens Sheet
  const lensCanvas = makeCanvas(10, 7);
  lensCanvas.ctx.clearRect(0, 0, 10, 7);
  lensCanvas.ctx.fillStyle = 'rgba(38, 128, 198, 0.82)';
  lensCanvas.ctx.fillRect(1, 1, 8, 5);
  lensCanvas.ctx.fillStyle = 'rgba(170, 238, 255, 0.92)';
  lensCanvas.ctx.fillRect(2, 1, 2, 1);
  lensCanvas.ctx.fillRect(1, 2, 2, 1);
  lensCanvas.ctx.fillRect(6, 4, 2, 1);
  lensCanvas.ctx.fillStyle = rgbStr(gold[0], gold[1], gold[2], 1);
  lensCanvas.ctx.fillRect(0, 0, 10, 1);
  lensCanvas.ctx.fillRect(0, 6, 10, 1);
  lensCanvas.ctx.fillRect(0, 0, 1, 7);
  lensCanvas.ctx.fillRect(9, 0, 1, 7);
  const goggleLens = buildCrispAlphaSheetTexture(lensCanvas.canvas, maxAnisotropy);

  const swordCore = makeSword(false);
  const swordAura = makeSword(true);
  const pickaxeCore = makePickaxe(false);
  const pickaxeAura = makePickaxe(true);

  const all = [
    swordCore,
    swordAura,
    pickaxeCore,
    pickaxeAura,
    lanternCage,
    lanternFlame,
    capeBanner,
    scarfTail,
    bandanaBand,
    bandanaCrown,
    bandanaTail,
    packFlap,
    beanieFin,
    audioRing,
    goggleLens,
  ];

  return {
    swordCore,
    swordAura,
    pickaxeCore,
    pickaxeAura,
    lanternCage,
    lanternFlame,
    capeBanner,
    scarfTail,
    bandanaBand,
    bandanaCrown,
    bandanaTail,
    packFlap,
    beanieFin,
    audioRing,
    goggleLens,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

export interface HeadCubeTextureBundle {
  front: THREE.CanvasTexture;
  back: THREE.CanvasTexture;
  left: THREE.CanvasTexture;
  right: THREE.CanvasTexture;
  top: THREE.CanvasTexture;
  bottom: THREE.CanvasTexture;
  socketAo: THREE.CanvasTexture;
  hatTop: THREE.CanvasTexture;
  hatBack: THREE.CanvasTexture;
  hatSideL: THREE.CanvasTexture;
  hatSideR: THREE.CanvasTexture;
  hatFrontRim: THREE.CanvasTexture;
  crestSwept: THREE.CanvasTexture;
  backTuft: THREE.CanvasTexture;
  eyeSclera: THREE.CanvasTexture;
  eyeIris: THREE.CanvasTexture;
  browLayer: THREE.CanvasTexture;
  dispose: () => void;
}

export function createHeadCubeTextureBundle(
  theme: TimThemePalette,
  maxAnisotropy: number,
): HeadCubeTextureBundle {
  const skinB = hexToRgb(theme.skinBase);
  const skinS = hexToRgb(theme.skinShadow);
  const skinD = mixRgb(skinS, [60, 30, 20], 0.45);
  const skinBlush = hexToRgb(theme.skinBlush);
  const hairB = hexToRgb(theme.hairBase);
  const hairH = hexToRgb(theme.hairHighlight);
  const hairBH = mixRgb(hairH, [255, 244, 192], 0.42);
  const hairS = hexToRgb(theme.hairShadow);
  const hairD = mixRgb(hairS, [16, 8, 6], 0.42);

  // Cohesive copper-auburn voxel hair picker with sunlit diagonal golden highlight sweep
  const pickSteampunkHair = (
    u: number,
    v: number,
    rand: () => number,
    streakDist: number,
    isShadowEdge: boolean,
  ): [number, number, number] => {
    const wave = Math.sin(u * 0.65 + v * 0.42) + Math.cos(u * 1.15 - v * 0.55) * 0.45;
    let col = hairB;
    if (streakDist < 1.15) {
      col = mixRgb(hairH, hairBH, 0.52);
    } else if (streakDist < 2.35) {
      col = mixRgb(hairB, hairH, 0.72);
    } else if (isShadowEdge) {
      col = hairD;
    } else if (wave > 0.35) {
      col = mixRgb(hairB, hairH, 0.28);
    } else if (wave < -0.45) {
      col = mixRgb(hairB, hairS, 0.48);
    }
    const j = (rand() - 0.5) * 8;
    return [col[0] + j, col[1] + j * 0.9, col[2] + j * 0.85];
  };

  // 1. Cube Front Face (16x16: asymmetrical swept diagonal hairline + warm skin & outer cheek blush — ZERO mouth!)
  const frontC = makeCanvas(16, 16);
  const frontRand = mulberry32(3101);
  // Swept asymmetrical diagonal hairline matching [MC] Figura Steampunk Man
  // x=0 is -X (viewer left), x=15 is +X (viewer right)
  const browHairRows = [6, 5, 5, 4, 4, 3, 3, 2, 2, 3, 3, 3, 4, 5, 6, 6];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const hairMax = browHairRows[x];
      if (y < hairMax) {
        // Diagonal golden highlight streak sweeping from center-brow (x=6,y=3) up-right toward (x=13,y=0)
        const streakLine = 4.2 - (x - 5.5) * 0.52;
        const streakDist = x >= 5 && x <= 13 ? Math.abs(y - streakLine) : 9;
        const isTip = y === hairMax - 1 && (x <= 2 || x >= 11);
        const col = pickSteampunkHair(x, y, frontRand, streakDist, isTip);
        frontC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      } else {
        let col = skinB;
        // Soft shadow right along diagonal hairline edge
        if (y === hairMax) col = mixRgb(skinB, skinS, 0.36);
        // Subtle nose bridge warmth & rich cheek blush
        else if ((x === 7 || x === 8) && y >= 10 && y <= 11) col = mixRgb(skinB, skinS, 0.16);
        else if (((x >= 1 && x <= 3) || (x >= 12 && x <= 14)) && y >= 11 && y <= 13) col = mixRgb(skinB, skinBlush, 0.44);
        else if (x === 0 || x === 15 || y === 15) col = mixRgb(skinB, skinS, 0.28);
        const j = (frontRand() - 0.5) * 6;
        frontC.ctx.fillStyle = rgbStr(col[0] + j, col[1] + j, col[2] + j, 1);
      }
      frontC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const front = configurePixelTexture(frontC.canvas, maxAnisotropy, true);
  front.wrapS = THREE.ClampToEdgeWrapping;
  front.wrapT = THREE.ClampToEdgeWrapping;

  // 2. Cube Top Face (+y, 16x16: diagonal swept copper crown + sunlit golden sweep at front-right quadrant)
  const topC = makeCanvas(16, 16);
  const topRand = mulberry32(3109);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      // Diagonal sweep lines curving from back-left (0,0) toward front-right (15,15)
      const diag = (x * 0.68 + y * 0.55);
      const streakDist = Math.abs(diag - 15.2);
      const isCrownShade = y <= 3 || (x <= 3 && y <= 6);
      const col = pickSteampunkHair(x + y * 0.3, y, topRand, streakDist, isCrownShade && (x + y) % 3 === 0);
      topC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      topC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const top = configurePixelTexture(topC.canvas, maxAnisotropy, true);
  top.wrapS = THREE.ClampToEdgeWrapping;
  top.wrapT = THREE.ClampToEdgeWrapping;

  // 3. Cube Back Face (-z, 16x16: layered stepped copper-auburn nape lock taper + warm nape skin below)
  const backC = makeCanvas(16, 16);
  const backRand = mulberry32(3119);
  const backHairMax = [11, 12, 13, 12, 11, 12, 13, 13, 12, 13, 12, 11, 12, 13, 12, 11];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const maxH = backHairMax[x];
      if (y < maxH) {
        const streakDist = y >= 3 && y <= 6 && x >= 3 && x <= 8 ? Math.abs(y - 4.5) * 1.4 : 9;
        const col = pickSteampunkHair(x + 2, y, backRand, streakDist, y >= maxH - 2 && x % 3 === 0);
        backC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      } else {
        let col = y === maxH ? skinS : skinB;
        if (y === 15 || x <= 1 || x >= 14) col = mixRgb(col, skinS, 0.28);
        const j = (backRand() - 0.5) * 6;
        backC.ctx.fillStyle = rgbStr(col[0] + j, col[1] + j, col[2] + j, 1);
      }
      backC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const back = configurePixelTexture(backC.canvas, maxAnisotropy, true);
  back.wrapS = THREE.ClampToEdgeWrapping;
  back.wrapT = THREE.ClampToEdgeWrapping;

  // 4. Cube Left (+x) & Right (-x) Side Faces (16x16: exact side silhouette from reference!)
  const makeSideCubeFace = (isLeft: boolean): THREE.CanvasTexture => {
    const c = makeCanvas(16, 16);
    const r = mulberry32(isLeft ? 3137 : 3163);
    // frontDist = 0 at front cheek edge -> 15 at back edge:
    // High swept temple on front cheek (rows 5..9), dipping steeply behind jaw to row 11..12!
    const sideCurve = isLeft
      ? [8, 9, 8, 7, 8, 10, 11, 12, 11, 11, 12, 12, 11, 11, 10, 11]
      : [6, 7, 8, 9, 10, 11, 12, 11, 11, 12, 12, 11, 10, 11, 11, 11];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const frontDist = isLeft ? x : 15 - x;
        const maxH = sideCurve[frontDist];
        if (y < maxH) {
          // Sunlit golden streak sweeping into front upper corner on +X side & back highlight on -X
          const streakDist = isLeft
            ? frontDist <= 7 ? Math.abs(y - (1.8 + frontDist * 0.45)) : 9
            : frontDist <= 5 ? Math.abs(y - (2.4 + frontDist * 0.35)) : 9;
          const isPaleWispTip = y === maxH - 1 && frontDist >= 2 && frontDist <= 6;
          let col = pickSteampunkHair(frontDist + (isLeft ? 0 : 4), y, r, streakDist, y >= maxH - 2 && !isPaleWispTip);
          if (isPaleWispTip) col = mixRgb(col, hairBH, 0.35);
          c.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
        } else {
          let col = skinB;
          if (y === maxH) col = mixRgb(skinB, skinS, 0.25);
          else if (y === 15 || frontDist === 15) col = mixRgb(skinB, skinS, 0.22);
          const j = (r() - 0.5) * 6;
          c.ctx.fillStyle = rgbStr(col[0] + j, col[1] + j, col[2] + j, 1);
        }
        c.ctx.fillRect(x, y, 1, 1);
      }
    }
    const tex = configurePixelTexture(c.canvas, maxAnisotropy, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const left = makeSideCubeFace(true);
  const right = makeSideCubeFace(false);

  // 5. Cube Bottom Face (-y, 16x16: chin shadow & neck join)
  const botC = makeCanvas(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const inNeck = x >= 4 && x <= 11 && y >= 4 && y <= 11;
      const col = inNeck ? skinD : y >= 13 ? skinB : skinS;
      botC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      botC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const bottom = configurePixelTexture(botC.canvas, maxAnisotropy, true);

  // 6. Soft Shallow Eye Socket Rim AO Texture (gentle warm shadow so eyes sit softly, not buried!)
  const aoC = makeCanvas(8, 8);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const topShadow = y <= 2 ? 0.58 : 0.24 + (y / 7) * 0.22;
      const col = mixRgb(skinB, skinS, topShadow);
      aoC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      aoC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const socketAo = configurePixelTexture(aoC.canvas, maxAnisotropy, true);

  // 7. Snug Minecraft 2nd-Layer Hat Cutout Textures (+0.36 px matching Steampunk hair lock contours)
  const makeHatCrown = (): THREE.CanvasTexture => {
    const c = makeCanvas(16, 16);
    c.ctx.clearRect(0, 0, 16, 16);
    const r = mulberry32(3181);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        // Stepped cutout gaps revealing lower crown layers
        if ((x <= 3 && y >= 4 && y <= 11 && (x + y) % 3 === 0) || (x === 7 && y >= 3 && y <= 8)) continue;
        if ((x === 0 || x === 15 || y === 0 || y === 15) && (x + y) % 2 === 1) continue;
        const diag = x * 0.68 + y * 0.55;
        const col = pickSteampunkHair(x, y, r, Math.abs(diag - 15.2), y <= 2);
        c.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
        c.ctx.fillRect(x, y, 1, 1);
      }
    }
    return buildCrispAlphaSheetTexture(c.canvas, maxAnisotropy);
  };
  const hatTop = makeHatCrown();

  const makeHatBack = (): THREE.CanvasTexture => {
    const c = makeCanvas(16, 16);
    c.ctx.clearRect(0, 0, 16, 16);
    const r = mulberry32(3191);
    const maxH = [10, 11, 12, 11, 9, 11, 12, 12, 10, 12, 11, 9, 11, 12, 11, 10];
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < maxH[x]; y++) {
        if (y >= 8 && (x + y) % 3 === 1) continue;
        if (y >= 3 && y <= 5 && (x + y * 2) % 7 === 0) continue;
        const col = pickSteampunkHair(x + 2, y, r, 9, y === 0);
        c.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
        c.ctx.fillRect(x, y, 1, 1);
      }
    }
    return buildCrispAlphaSheetTexture(c.canvas, maxAnisotropy);
  };
  const hatBack = makeHatBack();

  const makeHatSide = (isLeft: boolean): THREE.CanvasTexture => {
    const c = makeCanvas(16, 16);
    c.ctx.clearRect(0, 0, 16, 16);
    const r = mulberry32(isLeft ? 3203 : 3217);
    const curve = isLeft
      ? [7, 8, 8, 6, 7, 10, 12, 13, 12, 11, 12, 12, 11, 10, 10, 10]
      : [6, 7, 8, 9, 11, 12, 13, 12, 11, 11, 12, 11, 10, 10, 9, 10];
    for (let x = 0; x < 16; x++) {
      const fd = isLeft ? x : 15 - x;
      const maxH = curve[fd];
      for (let y = 0; y < maxH; y++) {
        // Jagged feathered openings near cheek & lower hairline (matching reference!)
        if (y >= maxH - 2 && fd >= 2 && fd <= 7 && (fd + y) % 2 === 0) continue;
        if (y >= 3 && y <= 6 && fd >= 6 && fd <= 12 && (fd + y * 2) % 6 === 0) continue;
        const streakDist = isLeft && fd <= 6 ? Math.abs(y - (1.8 + fd * 0.45)) : 9;
        const col = pickSteampunkHair(fd + (isLeft ? 1 : 5), y, r, streakDist, y === maxH - 1);
        c.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
        c.ctx.fillRect(x, y, 1, 1);
      }
    }
    return buildCrispAlphaSheetTexture(c.canvas, maxAnisotropy);
  };
  const hatSideL = makeHatSide(true);
  const hatSideR = makeHatSide(false);

  // Swept asymmetrical diagonal front brow rim (16x7 — jagged temple tips + swept diagonal wave clearing 3D brows!)
  const hrC = makeCanvas(16, 7);
  const hrR = mulberry32(3229);
  hrC.ctx.clearRect(0, 0, 16, 7);
  const rimDrops = [6, 5, 5, 4, 4, 3, 3, 2, 2, 3, 3, 3, 4, 5, 6, 6];
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < rimDrops[x]; y++) {
      if (y === rimDrops[x] - 1 && (x === 2 || x === 6 || x === 11)) continue;
      const streakLine = 4.2 - (x - 5.5) * 0.52;
      const streakDist = x >= 5 && x <= 13 ? Math.abs(y - streakLine) : 9;
      const col = pickSteampunkHair(x, y, hrR, streakDist, false);
      hrC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      hrC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const hatFrontRim = buildCrispAlphaSheetTexture(hrC.canvas, maxAnisotropy);

  // 8. Signature Raised Swept Pompadour Crest Slab Texture (12x6 — sunlit golden streak on copper-auburn!)
  const crestC = makeCanvas(12, 6);
  const crestR = mulberry32(3251);
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 12; x++) {
      const streakLine = 3.8 - (x - 2) * 0.42;
      const streakDist = Math.abs(y - streakLine);
      const col = pickSteampunkHair(x, y, crestR, streakDist, y === 0 || y === 5);
      crestC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      crestC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const crestSwept = configurePixelTexture(crestC.canvas, maxAnisotropy, true);

  // 9. Tousled Back-Crown Stepped Tuft Block Texture (8x8)
  const tuftC = makeCanvas(8, 8);
  const tuftR = mulberry32(3257);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const col = pickSteampunkHair(x, y, tuftR, y === 2 && x >= 2 && x <= 5 ? 0.8 : 9, y >= 6 || x === 0);
      tuftC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      tuftC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const backTuft = configurePixelTexture(tuftC.canvas, maxAnisotropy, true);

  // 10. Steampunk Figura Tall 2x3 Eye Textures (Outer ice-white sclera column + Luminous gradient inner iris!)
  const sclC = makeCanvas(8, 12);
  // x=0..3 is INNER (bridge side), x=4..7 is OUTER (temple side) when scale.x = sideX!
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 8; x++) {
      let col: [number, number, number] = [252, 253, 255];
      if (y <= 1) col = [184, 198, 214]; // cool shaded upper sclera under lid
      else if (y === 2) col = [226, 234, 244];
      else if (x >= 6 && y <= 4) col = [212, 224, 238];
      else if (y === 11) col = [228, 234, 242];
      sclC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      sclC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const eyeSclera = configurePixelTexture(sclC.canvas, maxAnisotropy, true);

  // Luminous Vertical Gradient Iris + Larger Bold Pupil Core (8x12!)
  const irisC = makeCanvas(8, 12);
  const iMid = hexToRgb(theme.eyeIris);
  const iDeep = hexToRgb(theme.eyeDeep);
  const iGlow = mixRgb(iMid, [255, 246, 140], 0.76);
  const iEdge = mixRgb(iMid, iDeep, 0.58);
  const iPupil = mixRgb(iDeep, [16, 8, 2], 0.72);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 8; x++) {
      let col = iMid;
      if (y <= 1) col = iDeep;
      else if (y <= 3) col = mixRgb(iDeep, iMid, 0.52);
      else if (y >= 8 && y <= 10 && x >= 1 && x <= 6) col = iGlow;
      else if (y === 11) col = iEdge;
      if ((x === 0 || x === 7) && y >= 2 && y <= 10) col = mixRgb(col, iEdge, 0.52);
      // Bold, larger rounded pupil center inside the iris
      const inPupil =
        (x >= 2 && x <= 5 && y >= 4 && y <= 7) ||
        (x >= 3 && x <= 4 && (y === 3 || y === 8));
      if (inPupil) {
        const isCore = x >= 3 && x <= 4 && y >= 5 && y <= 6;
        col = isCore ? [22, 10, 4] : iPupil;
      }
      // Crisp top-outer glossy white pixel glint + soft lower spark
      if (x >= 4 && x <= 5 && y >= 2 && y <= 4) col = [255, 255, 255];
      else if (x === 2 && y === 9) col = [255, 248, 206];
      irisC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      irisC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const eyeIris = configurePixelTexture(irisC.canvas, maxAnisotropy, true);

  // 11. Paper-Thin Painted Sculpted Eyebrow Texture (16x7 RGBA cutout — default Steampunk Arch!)
  const defaultBrowGrid = createEyebrowPresetGrid(
    'steampunk',
    theme.hairBase,
    theme.hairHighlight,
    theme.hairShadow,
  );
  const browLayer = createPaintedEyebrowTexture(defaultBrowGrid, maxAnisotropy);

  const all = [
    front,
    back,
    left,
    right,
    top,
    bottom,
    socketAo,
    hatTop,
    hatBack,
    hatSideL,
    hatSideR,
    hatFrontRim,
    crestSwept,
    backTuft,
    eyeSclera,
    eyeIris,
    browLayer,
  ];
  return {
    front,
    back,
    left,
    right,
    top,
    bottom,
    socketAo,
    hatTop,
    hatBack,
    hatSideL,
    hatSideR,
    hatFrontRim,
    crestSwept,
    backTuft,
    eyeSclera,
    eyeIris,
    browLayer,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

export interface BodySecondSkinBundle {
  headSideL: THREE.CanvasTexture;
  headSideR: THREE.CanvasTexture;
  headTrimFront: THREE.CanvasTexture;
  headNeckBack: THREE.CanvasTexture;
  torsoFront: THREE.CanvasTexture;
  torsoBack: THREE.CanvasTexture;
  torsoSide: THREE.CanvasTexture;
  torsoCap: THREE.CanvasTexture;
  upperArmFront: THREE.CanvasTexture;
  upperArmBack: THREE.CanvasTexture;
  upperArmOuter: THREE.CanvasTexture;
  upperArmCap: THREE.CanvasTexture;
  forearmFront: THREE.CanvasTexture;
  forearmBack: THREE.CanvasTexture;
  forearmSide: THREE.CanvasTexture;
  thighFront: THREE.CanvasTexture;
  thighBack: THREE.CanvasTexture;
  thighSide: THREE.CanvasTexture;
  shinFront: THREE.CanvasTexture;
  shinBack: THREE.CanvasTexture;
  shinSide: THREE.CanvasTexture;
  // Main-body printed opaque textures (prints 2nd-skin & worn armor features directly onto body core!)
  torsoMainFront: THREE.CanvasTexture;
  torsoMainBack: THREE.CanvasTexture;
  torsoMainSide: THREE.CanvasTexture;
  torsoMainCap: THREE.CanvasTexture;
  upperArmMainFront: THREE.CanvasTexture;
  upperArmMainBack: THREE.CanvasTexture;
  upperArmMainOuter: THREE.CanvasTexture;
  upperArmMainCap: THREE.CanvasTexture;
  forearmMainFront: THREE.CanvasTexture;
  forearmMainBack: THREE.CanvasTexture;
  forearmMainSide: THREE.CanvasTexture;
  forearmMainPalm: THREE.CanvasTexture;
  thighMainFront: THREE.CanvasTexture;
  thighMainBack: THREE.CanvasTexture;
  thighMainSide: THREE.CanvasTexture;
  shinMainFront: THREE.CanvasTexture;
  shinMainBack: THREE.CanvasTexture;
  shinMainSide: THREE.CanvasTexture;
  dispose: () => void;
}

export function createBodySecondSkinBundle(
  theme: TimThemePalette,
  isKnight: boolean,
  armorWorn: boolean,
  maxAnisotropy: number,
  tipBlurFade: number,
): BodySecondSkinBundle {
  const skinB = hexToRgb(theme.skinBase);
  const skinS = hexToRgb(theme.skinShadow);
  const skinD = mixRgb(skinS, [62, 32, 22], 0.45);
  const skinH = mixRgb(skinB, [255, 240, 224], 0.28);

  const shirtB = hexToRgb(theme.shirtBase);
  const shirtS = mixRgb(shirtB, [22, 20, 24], 0.28);
  const clothB = isKnight ? hexToRgb('#354B6B') : hexToRgb(theme.jacketBase);
  const clothA = isKnight ? hexToRgb('#243248') : mixRgb(clothB, [16, 14, 18], 0.34);
  const clothHi = isKnight ? hexToRgb('#506E99') : hexToRgb(theme.shirtAccent);
  const strapB = hexToRgb(theme.beltBase);
  const strapS = mixRgb(strapB, [18, 12, 10], 0.45);
  const trimG = isKnight ? hexToRgb('#D4AF37') : hexToRgb(theme.brass);
  const pantsB = isKnight ? hexToRgb('#2E3642') : hexToRgb(theme.pantsBase);
  const pantsS = isKnight ? hexToRgb('#1E242D') : mixRgb(pantsB, [14, 14, 18], 0.36);
  const pantsH = isKnight ? hexToRgb('#596574') : hexToRgb(theme.pantsHighlight);
  const steelB: [number, number, number] = [164, 178, 194];
  const steelD: [number, number, number] = [88, 100, 116];
  const steelH: [number, number, number] = [214, 226, 238];
  const mailA: [number, number, number] = [96, 106, 118];
  const mailB: [number, number, number] = [62, 70, 82];

  const makeOpaqueTexture = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
    const tex = configurePixelTexture(canvas, maxAnisotropy, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  // Helper for authentic body core base pixel (Explorer fabric/skin or Knight chainmail underlayer)
  const paintMailOrFabric = (
    x: number,
    y: number,
    base: [number, number, number],
    shadow: [number, number, number],
    rand: () => number,
    knighted: boolean,
  ): [number, number, number] => {
    if (knighted) {
      const ring = (x + y) % 2 === 0 ? mailA : mailB;
      const g = (rand() - 0.5) * 10;
      return [ring[0] + g, ring[1] + g, ring[2] + g];
    }
    const g = (rand() - 0.5) * 12;
    const edge = (x + y) % 5 === 0 ? 0.14 : 0;
    const col = mixRgb(base, shadow, edge);
    return [col[0] + g, col[1] + g, col[2] + g];
  };

  const skinBlush = hexToRgb(theme.skinBlush);
  const hairB = hexToRgb(theme.hairBase);
  const hairS = hexToRgb(theme.hairShadow);

  // 1. Head Left/Right Clearly Visible 2nd-Skin Overlay (temple shading, side locks, cheekbone & jaw bevel!)
  const makeHeadSideOverlay = (isLeft: boolean): THREE.CanvasTexture => {
    const c = makeCanvas(16, 16);
    c.ctx.clearRect(0, 0, 16, 16);
    for (let y = 5; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const fd = isLeft ? x : 15 - x;
        const isTempleLock = y >= 5 && y <= 9 && fd <= 1;
        const isJaw = y >= 13 && (fd <= 3 || fd >= 11 || y === 15);
        const isCheek = y >= 10 && y <= 12 && (fd >= 1 && fd <= 3);
        const isNeck = y >= 12 && fd >= 13;
        if (isTempleLock) {
          const col = y >= 8 ? hairB : hairS;
          c.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 0.9);
          c.ctx.fillRect(x, y, 1, 1);
        } else if (isJaw || isNeck) {
          const col = y === 15 ? skinD : skinS;
          c.ctx.fillStyle = rgbStr(col[0], col[1], col[2], y === 15 ? 0.94 : 0.78);
          c.ctx.fillRect(x, y, 1, 1);
        } else if (isCheek) {
          const col = mixRgb(skinS, skinBlush, 0.58);
          c.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 0.74);
          c.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return buildCrispAlphaSheetTexture(c.canvas, maxAnisotropy);
  };
  const headSideL = makeHeadSideOverlay(true);
  const headSideR = makeHeadSideOverlay(false);

  // 2. Full-Face 2nd-Layer Skin Relief Overlay (16x16 — clearly visible hairline drop, cheeks, nose bridge & jaw!)
  const hfCanvas = makeCanvas(16, 16);
  hfCanvas.ctx.clearRect(0, 0, 16, 16);
  const hairDropCols = [6, 5, 5, 4, 4, 3, 3, 2, 2, 3, 3, 3, 4, 5, 6, 6];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      // Keep the carved eye apertures completely unobstructed
      const inEyeOpen = y >= 7 && y <= 12 && ((x >= 2 && x <= 5) || (x >= 10 && x <= 13));
      if (inEyeOpen) continue;

      const hairDrop = hairDropCols[x];
      if (y === hairDrop) {
        // Raised hairline cast shadow on forehead
        hfCanvas.ctx.fillStyle = rgbStr(skinD[0], skinD[1], skinD[2], 0.72);
        hfCanvas.ctx.fillRect(x, y, 1, 1);
      } else if (y === hairDrop - 1 && (x <= 3 || x >= 11)) {
        // Crisp 2nd-skin stepped hair edge tips on outer forehead corners
        hfCanvas.ctx.fillStyle = rgbStr(hairB[0], hairB[1], hairB[2], 0.94);
        hfCanvas.ctx.fillRect(x, y, 1, 1);
      } else if ((x === 0 || x === 15) && y >= 6 && y <= 15) {
        // Visible side temple & cheek 2nd-skin framing
        const col = y >= 13 ? skinD : skinS;
        hfCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 0.84);
        hfCanvas.ctx.fillRect(x, y, 1, 1);
      } else if (y >= 11 && y <= 13 && ((x >= 1 && x <= 3) || (x >= 12 && x <= 14))) {
        // Visible warm rosy 2nd-layer cheek contour shading
        const col = mixRgb(skinS, skinBlush, 0.65);
        hfCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 0.82);
        hfCanvas.ctx.fillRect(x, y, 1, 1);
      } else if ((x === 7 || x === 8) && y >= 9 && y <= 11) {
        // Subtle 2nd-skin nose bridge highlight/shadow definition (no protruding block)
        const col = y === 11 ? skinS : skinH;
        hfCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 0.72);
        hfCanvas.ctx.fillRect(x, y, 1, 1);
      } else if (y === 15 || (y === 14 && (x <= 3 || x >= 12))) {
        // Crisp lower jawline & chin bevel contour
        const col = y === 15 ? skinD : skinS;
        hfCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], y === 15 ? 0.92 : 0.76);
        hfCanvas.ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const headTrimFront = buildCrispAlphaSheetTexture(hfCanvas.canvas, maxAnisotropy);

  // 3. Head Back Neckline Overlay (16x6)
  const hbCanvas = makeCanvas(16, 6);
  hbCanvas.ctx.clearRect(0, 0, 16, 6);
  for (let y = 2; y < 6; y++) {
    for (let x = 0; x < 16; x++) {
      if (y >= 4 || x <= 2 || x >= 13) {
        const col = y === 5 ? skinD : skinS;
        hbCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], y >= 4 ? 0.9 : 0.68);
        hbCanvas.ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const headNeckBack = buildCrispAlphaSheetTexture(hbCanvas.canvas, maxAnisotropy);

  // 4. Torso Per-Face (Dual output: 2nd-skin cutout overlay + opaque main-body printed texture!)
  const makeTorsoDual = (face: 'front' | 'back' | 'side'): [THREE.CanvasTexture, THREE.CanvasTexture] => {
    const w = face === 'side' ? 8 : 16;
    const h = 24;
    const overlayC = makeCanvas(w, h);
    const mainC = makeCanvas(w, h);
    const rand = mulberry32(face === 'front' ? 4101 : face === 'back' ? 4103 : 4109);
    overlayC.ctx.clearRect(0, 0, w, h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Paint opaque main body foundation first (tailored vest/shirt OR chainmail)
        let baseCol = paintMailOrFabric(x, y, clothB, clothA, rand, isKnight);
        if (!isKnight && face === 'front') {
          // Steampunk crisp cream shirt triangle at collar + tailored vest body
          const isShirtV = y <= 3 && x >= 6 && x <= 9 && y <= 3 - Math.abs(x - 7.5);
          baseCol = isShirtV ? shirtB : paintMailOrFabric(x, y, clothB, clothA, rand, false);
        }
        if (armorWorn && face === 'front') {
          // When armor is worn, forged steel & gilded under-cuirass framing is printed directly into the torso body!
          const isSteelPlastron = y >= 3 && y <= 14 && x >= 2 && x <= 13;
          const isPlastronRim =
            isSteelPlastron && (x === 2 || x === 13 || y === 3 || y === 14);
          if (isPlastronRim) baseCol = trimG;
          else if (isSteelPlastron) baseCol = (x + y) % 3 === 0 ? steelH : steelB;
        } else if (armorWorn && face === 'back') {
          const isBackPlate = y >= 3 && y <= 14 && x >= 3 && x <= 12;
          if (isBackPlate) {
            baseCol = x === 3 || x === 12 || y === 3 || y === 14 ? trimG : steelD;
          }
        }
        mainC.ctx.fillStyle = rgbStr(baseCol[0], baseCol[1], baseCol[2], 1);
        mainC.ctx.fillRect(x, y, 1, 1);

        // Compute 2nd-skin relief artwork (painted onto BOTH overlay & printed directly onto main body!)
        let ovCol: [number, number, number] | null = null;
        let ovAlpha = 0.95;

        if (face === 'front') {
          const isLapel = y <= 5 && ((x >= 3 && x <= 5) || (x >= 10 && x <= 12)) && y + Math.abs(x - 7.5) <= 9.5;
          const isShoulderYoke = y <= 2 && (x <= 4 || x >= 11);
          const isStrap = Math.abs(x - Math.floor(y * 0.65)) <= 1 && y >= 2 && y <= 18;
          const isButton = !armorWorn && x === 7 && (y === 6 || y === 10 || y === 14);
          const isPocket = y >= 12 && y <= 16 && x >= 10 && x <= 13;
          const isHem = y >= 19 && (y <= 21 || (x + y) % 3 !== 0);
          const isBuckle = isStrap && y >= 5 && y <= 8 && Math.abs(x - Math.floor(y * 0.65)) === 1;
          const isArmorCrest = armorWorn && y >= 6 && y <= 11 && (x === 7 || x === 8) && (y === 7 || y === 10 || x === 7);

          if (isBuckle || isArmorCrest || (isPocket && y === 13 && x === 11)) {
            ovCol = trimG;
            ovAlpha = 1;
          } else if (isButton) {
            ovCol = steelH;
            ovAlpha = 0.96;
          } else if (isStrap) {
            ovCol = (x + y) % 2 === 0 ? strapB : strapS;
            ovAlpha = 0.98;
          } else if (isLapel || isShoulderYoke || isPocket || isHem) {
            ovCol =
              isHem && y === 19
                ? trimG
                : armorWorn && isShoulderYoke
                  ? steelH
                  : isLapel
                    ? clothHi
                    : y === 0
                      ? clothA
                      : clothB;
          }
        } else if (face === 'back') {
          const isYoke = y <= 4 && (y <= 2 || x <= 3 || x >= 12);
          const isCross =
            (Math.abs(x - Math.floor(y * 0.65)) <= 1 || Math.abs(15 - x - Math.floor(y * 0.65)) <= 1) &&
            y >= 2 &&
            y <= 18;
          const isRing = y >= 8 && y <= 10 && x >= 6 && x <= 9;
          const isHem = y >= 19 && (y <= 21 || x < 6 || x > 9);
          if (isRing) {
            ovCol = trimG;
            ovAlpha = 1;
          } else if (isCross) {
            ovCol = (x + y) % 2 === 0 ? strapB : strapS;
            ovAlpha = 0.98;
          } else if (isYoke || isHem) {
            ovCol = isHem && y === 19 ? trimG : armorWorn && isYoke ? steelB : y <= 1 ? clothA : clothB;
          }
        } else {
          const isTopArmTrim = y <= 3 && (x <= 1 || x >= 6 || y === 0);
          const isWaistBand = y >= 16 && y <= 18;
          const isLace = x >= 3 && x <= 4 && y >= 7 && y <= 15 && y % 2 === 0;
          const isHem = y >= 19 && (y <= 21 || (x + y) % 2 === 0);
          if (isLace) {
            ovCol = trimG;
            ovAlpha = 0.96;
          } else if (isWaistBand) {
            ovCol = strapB;
            ovAlpha = 0.96;
          } else if (isTopArmTrim || isHem) {
            ovCol = isHem && y === 19 ? trimG : armorWorn && isTopArmTrim ? steelB : clothA;
            ovAlpha = 0.92;
          }
        }

        if (ovCol) {
          overlayC.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], ovAlpha);
          overlayC.ctx.fillRect(x, y, 1, 1);
          // Print straight onto the main body itself!
          mainC.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 1);
          mainC.ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    return [
      buildRootToTipBlurredTexture(overlayC.canvas, maxAnisotropy, tipBlurFade * 0.6, 0.78, 0.38, 1),
      makeOpaqueTexture(mainC.canvas),
    ];
  };

  const [torsoFront, torsoMainFront] = makeTorsoDual('front');
  const [torsoBack, torsoMainBack] = makeTorsoDual('back');
  const [torsoSide, torsoMainSide] = makeTorsoDual('side');

  const tcCanvas = makeCanvas(16, 8);
  const tcMainCanvas = makeCanvas(16, 8);
  tcCanvas.ctx.clearRect(0, 0, 16, 8);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 16; x++) {
      const inNeck = x >= 5 && x <= 10 && y >= 2 && y <= 5;
      const isCollarRim = x >= 4 && x <= 11 && y >= 1 && y <= 6;
      const mainCol = inNeck ? skinS : armorWorn ? steelB : isCollarRim ? clothHi : clothB;
      tcMainCanvas.ctx.fillStyle = rgbStr(mainCol[0], mainCol[1], mainCol[2], 1);
      tcMainCanvas.ctx.fillRect(x, y, 1, 1);
      if (!inNeck) {
        const col = armorWorn && isCollarRim ? trimG : isCollarRim ? clothHi : clothB;
        tcCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 0.94);
        tcCanvas.ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const torsoCap = buildCrispAlphaSheetTexture(tcCanvas.canvas, maxAnisotropy);
  const torsoMainCap = makeOpaqueTexture(tcMainCanvas.canvas);

  // 5. Upper Arm Dual Textures (Explorer tailored sleeve / Knight armored shoulder-under-plate)
  const makeUpperArmDual = (face: 'front' | 'back' | 'outer'): [THREE.CanvasTexture, THREE.CanvasTexture] => {
    const ov = makeCanvas(12, 16);
    const mc = makeCanvas(12, 16);
    const rand = mulberry32(face === 'front' ? 4201 : face === 'back' ? 4211 : 4229);
    ov.ctx.clearRect(0, 0, 12, 16);

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 12; x++) {
        let baseCol = isKnight
          ? paintMailOrFabric(x, y, mailA, mailB, rand, true)
          : paintMailOrFabric(x, y, shirtB, shirtS, rand, false);
        if (armorWorn && y <= 11) {
          baseCol = (x === 0 || x === 11 || y === 0) ? trimG : (x + y) % 3 === 0 ? steelH : steelB;
        }
        mc.ctx.fillStyle = rgbStr(baseCol[0], baseCol[1], baseCol[2], 1);
        mc.ctx.fillRect(x, y, 1, 1);

        const isShoulder = y <= 3 && (y <= 1 || x % 2 === 0);
        const isSleeveEdge = y >= 12 && (y <= 14 || x % 2 === 1);
        const isBand = y >= 7 && y <= 9;
        const isOuterCrest = face === 'outer' && y >= 2 && y <= 5 && x >= 4 && x <= 7;
        const isBackSeam = face === 'back' && x === 5 && y >= 4 && y <= 11;

        let ovCol: [number, number, number] | null = null;
        if (isOuterCrest || (isBand && y === 8 && (x === 5 || x === 6) && face !== 'back')) {
          ovCol = trimG;
        } else if (isBand) {
          ovCol = armorWorn ? steelD : strapB;
        } else if (isBackSeam || isShoulder || isSleeveEdge) {
          ovCol = y === 13 ? trimG : armorWorn ? steelH : y <= 1 ? clothA : clothB;
        }
        if (ovCol) {
          ov.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 0.96);
          ov.ctx.fillRect(x, y, 1, 1);
          mc.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 1);
          mc.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return [
      buildRootToTipBlurredTexture(ov.canvas, maxAnisotropy, tipBlurFade * 0.55, 0.78, 0.4, 1),
      makeOpaqueTexture(mc.canvas),
    ];
  };

  const [upperArmFront, upperArmMainFront] = makeUpperArmDual('front');
  const [upperArmBack, upperArmMainBack] = makeUpperArmDual('back');
  const [upperArmOuter, upperArmMainOuter] = makeUpperArmDual('outer');

  const uacCanvas = makeCanvas(12, 12);
  const uacMainCanvas = makeCanvas(12, 12);
  uacCanvas.ctx.clearRect(0, 0, 12, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const mCol = armorWorn ? steelB : isKnight ? mailA : shirtB;
      uacMainCanvas.ctx.fillStyle = rgbStr(mCol[0], mCol[1], mCol[2], 1);
      uacMainCanvas.ctx.fillRect(x, y, 1, 1);
      if (x <= 1 || x >= 10 || y <= 1 || y >= 10 || (x >= 4 && x <= 7 && y >= 4 && y <= 7)) {
        const col = armorWorn
          ? (x >= 4 && x <= 7 && y >= 4 && y <= 7 ? trimG : steelH)
          : (x >= 4 && x <= 7 && y >= 4 && y <= 7 ? clothHi : clothB);
        uacCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 0.94);
        uacCanvas.ctx.fillRect(x, y, 1, 1);
        uacMainCanvas.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
        uacMainCanvas.ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const upperArmCap = buildCrispAlphaSheetTexture(uacCanvas.canvas, maxAnisotropy);
  const upperArmMainCap = makeOpaqueTexture(uacMainCanvas.canvas);

  // 6. Forearm & Hand Dual Textures (Skin + rolled sleeve cuff + wrist wrap + fingerless glove / steel gauntlet under-plate!)
  const makeForearmDual = (face: 'front' | 'back' | 'side'): [THREE.CanvasTexture, THREE.CanvasTexture] => {
    const ov = makeCanvas(12, 16);
    const mc = makeCanvas(12, 16);
    const rand = mulberry32(face === 'front' ? 4301 : face === 'back' ? 4311 : 4327);
    ov.ctx.clearRect(0, 0, 12, 16);

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 12; x++) {
        // Warm skin base (or armored vambrace underlay when armorWorn)
        const g = (rand() - 0.5) * 6;
        let baseCol: [number, number, number] = [skinB[0] + g, skinB[1] + g, skinB[2] + g];
        if (!isKnight && y <= 3) {
          baseCol = shirtB; // Rolled crisp shirt edge above forearm
        } else if (armorWorn && y <= 12) {
          baseCol = (x === 0 || x === 11) ? steelD : (x + y) % 3 === 0 ? steelH : steelB;
        } else if (y === 0 || x === 0 || x === 11) {
          baseCol = mixRgb(skinB, skinS, 0.25);
        }
        mc.ctx.fillStyle = rgbStr(baseCol[0], baseCol[1], baseCol[2], 1);
        mc.ctx.fillRect(x, y, 1, 1);

        const isElbowCuff = y <= 2 && (y === 0 || (x + y) % 2 === 0);
        const isSkinMuscle =
          y >= 3 &&
          y <= 5 &&
          (x <= 1 || x >= 10 || (face === 'back' && x >= 4 && x <= 7 && y === 4));
        const isWristWrap = y >= 6 && y <= 10 && (y !== 6 || x % 2 === 0) && (y !== 10 || x % 2 === 1);
        const isPalmKnuckle =
          y >= 12 &&
          y <= 15 &&
          ((y === 12 && x >= 1 && x <= 10) ||
            (y === 13 && (x <= 2 || x >= 9 || (face === 'back' && (x === 5 || x === 6)))) ||
            (y >= 14 && (x === 0 || x === 11 || (face === 'front' && x === 5))));

        let ovCol: [number, number, number] | null = null;
        let ovAlpha = 0.94;
        if (isWristWrap) {
          let col = y === 8 ? strapS : armorWorn ? steelD : strapB;
          if (face === 'front' && y === 8 && (x === 5 || x === 6)) col = trimG;
          else if (face === 'side' && x >= 5 && x <= 6 && y % 2 === 1) col = trimG;
          else if (y === 7 && x % 3 === 0) col = armorWorn ? steelH : clothB;
          ovCol = col;
          ovAlpha = 0.98;
        } else if (isPalmKnuckle) {
          ovCol = y === 12 ? (armorWorn ? trimG : strapB) : armorWorn ? steelB : skinD;
          ovAlpha = y === 12 ? 0.96 : 0.84;
        } else if (isElbowCuff || isSkinMuscle) {
          ovCol = armorWorn ? (isElbowCuff ? trimG : steelH) : isElbowCuff ? skinS : skinH;
          ovAlpha = armorWorn ? 0.92 : 0.74;
        }

        if (ovCol) {
          ov.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], ovAlpha);
          ov.ctx.fillRect(x, y, 1, 1);
          mc.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 1);
          mc.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return [
      buildRootToTipBlurredTexture(ov.canvas, maxAnisotropy, tipBlurFade * 0.48, 0.78, 0.44, 1),
      makeOpaqueTexture(mc.canvas),
    ];
  };

  const [forearmFront, forearmMainFront] = makeForearmDual('front');
  const [forearmBack, forearmMainBack] = makeForearmDual('back');
  const [forearmSide, forearmMainSide] = makeForearmDual('side');

  const fPalmC = makeCanvas(12, 12);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const col = armorWorn && (x <= 1 || x >= 10 || y <= 1 || y >= 10) ? steelD : skinS;
      fPalmC.ctx.fillStyle = rgbStr(col[0], col[1], col[2], 1);
      fPalmC.ctx.fillRect(x, y, 1, 1);
    }
  }
  const forearmMainPalm = makeOpaqueTexture(fPalmC.canvas);

  // 7. Thigh Dual Textures (Steampunk dark trousers + cargo pouches + strap + armor cuisse straps when worn!)
  const makeThighDual = (face: 'front' | 'back' | 'side'): [THREE.CanvasTexture, THREE.CanvasTexture] => {
    const ov = makeCanvas(12, 16);
    const mc = makeCanvas(12, 16);
    const rand = mulberry32(face === 'front' ? 4401 : face === 'back' ? 4411 : 4429);
    ov.ctx.clearRect(0, 0, 12, 16);

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 12; x++) {
        let baseCol = paintMailOrFabric(x, y, pantsB, pantsS, rand, isKnight && !armorWorn);
        if (armorWorn && y >= 2 && y <= 13) {
          baseCol = (x === 1 || x === 10) ? steelD : (x + y) % 4 === 0 ? steelB : mixRgb(pantsB, steelD, 0.55);
        }
        mc.ctx.fillStyle = rgbStr(baseCol[0], baseCol[1], baseCol[2], 1);
        mc.ctx.fillRect(x, y, 1, 1);

        const isHipHem = y <= 2 && (y < 2 || x % 2 === 0);
        const isStrap = y >= 5 && y <= 7;
        const isCargo = face === 'side' && y >= 7 && y <= 12 && x >= 3 && x <= 8;
        const isBackPocket = face === 'back' && y >= 3 && y <= 6 && x >= 3 && x <= 8;
        const isKneeTrim = face === 'front' && y >= 12 && y <= 15 && x >= 2 && x <= 9 && (y < 15 || x % 2 === 0);
        const isSideSeam = (x <= 1 || x >= 10) && y >= 3 && y <= 14;

        let ovCol: [number, number, number] | null = null;
        if (isStrap && y === 6 && x === 5 && face !== 'back') {
          ovCol = trimG;
        } else if (isStrap) {
          ovCol = strapB;
        } else if (isCargo || isBackPocket || isHipHem || isKneeTrim || isSideSeam) {
          ovCol = armorWorn
            ? isKneeTrim
              ? steelH
              : isHipHem
                ? trimG
                : steelB
            : (isKneeTrim && y === 12) || (isCargo && y === 8)
              ? pantsH
              : pantsB;
        }
        if (ovCol) {
          ov.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 0.94);
          ov.ctx.fillRect(x, y, 1, 1);
          mc.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 1);
          mc.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return [
      buildRootToTipBlurredTexture(ov.canvas, maxAnisotropy, tipBlurFade * 0.55, 0.78, 0.36, 1),
      makeOpaqueTexture(mc.canvas),
    ];
  };

  const [thighFront, thighMainFront] = makeThighDual('front');
  const [thighBack, thighMainBack] = makeThighDual('back');
  const [thighSide, thighMainSide] = makeThighDual('side');

  // 8. Shin Dual Textures (Shin strap + cuff + steel greave under-plate when armor is worn!)
  const makeShinDual = (face: 'front' | 'back' | 'side'): [THREE.CanvasTexture, THREE.CanvasTexture] => {
    const ov = makeCanvas(12, 8);
    const mc = makeCanvas(12, 8);
    const rand = mulberry32(face === 'front' ? 4501 : face === 'back' ? 4513 : 4523);
    ov.ctx.clearRect(0, 0, 12, 8);

    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 12; x++) {
        let baseCol = paintMailOrFabric(x, y, pantsB, pantsS, rand, isKnight && !armorWorn);
        if (armorWorn) {
          baseCol = (x === 1 || x === 10) ? steelD : steelB;
        }
        mc.ctx.fillStyle = rgbStr(baseCol[0], baseCol[1], baseCol[2], 1);
        mc.ctx.fillRect(x, y, 1, 1);

        const isTopBand = y >= 1 && y <= 3;
        const isLace = face === 'back' && x >= 5 && x <= 6 && y >= 3 && y <= 6 && y % 2 === 1;
        const isShinPad = face === 'front' && y >= 3 && y <= 6 && x >= 3 && x <= 8;
        const isSeam = (x <= 1 || x >= 10) && y <= 6;

        let ovCol: [number, number, number] | null = null;
        if (isLace) {
          ovCol = trimG;
        } else if (isTopBand || isShinPad || isSeam) {
          ovCol = armorWorn
            ? y === 2
              ? strapB
              : isShinPad
                ? steelH
                : trimG
            : y === 2
              ? strapB
              : pantsH;
        }
        if (ovCol) {
          ov.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 0.94);
          ov.ctx.fillRect(x, y, 1, 1);
          mc.ctx.fillStyle = rgbStr(ovCol[0], ovCol[1], ovCol[2], 1);
          mc.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return [buildCrispAlphaSheetTexture(ov.canvas, maxAnisotropy), makeOpaqueTexture(mc.canvas)];
  };

  const [shinFront, shinMainFront] = makeShinDual('front');
  const [shinBack, shinMainBack] = makeShinDual('back');
  const [shinSide, shinMainSide] = makeShinDual('side');

  const all = [
    headSideL,
    headSideR,
    headTrimFront,
    headNeckBack,
    torsoFront,
    torsoBack,
    torsoSide,
    torsoCap,
    upperArmFront,
    upperArmBack,
    upperArmOuter,
    upperArmCap,
    forearmFront,
    forearmBack,
    forearmSide,
    thighFront,
    thighBack,
    thighSide,
    shinFront,
    shinBack,
    shinSide,
    torsoMainFront,
    torsoMainBack,
    torsoMainSide,
    torsoMainCap,
    upperArmMainFront,
    upperArmMainBack,
    upperArmMainOuter,
    upperArmMainCap,
    forearmMainFront,
    forearmMainBack,
    forearmMainSide,
    forearmMainPalm,
    thighMainFront,
    thighMainBack,
    thighMainSide,
    shinMainFront,
    shinMainBack,
    shinMainSide,
  ];

  return {
    headSideL,
    headSideR,
    headTrimFront,
    headNeckBack,
    torsoFront,
    torsoBack,
    torsoSide,
    torsoCap,
    upperArmFront,
    upperArmBack,
    upperArmOuter,
    upperArmCap,
    forearmFront,
    forearmBack,
    forearmSide,
    thighFront,
    thighBack,
    thighSide,
    shinFront,
    shinBack,
    shinSide,
    torsoMainFront,
    torsoMainBack,
    torsoMainSide,
    torsoMainCap,
    upperArmMainFront,
    upperArmMainBack,
    upperArmMainOuter,
    upperArmMainCap,
    forearmMainFront,
    forearmMainBack,
    forearmMainSide,
    forearmMainPalm,
    thighMainFront,
    thighMainBack,
    thighMainSide,
    shinMainFront,
    shinMainBack,
    shinMainSide,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

// ============================================================================
// SOLO LEVELING ARMOR & HAIRSTYLE — Paint Studio Assets & Procedural Textures
// ============================================================================

export const SOLO_ARMOR_CANVAS_W = 24;
export const SOLO_ARMOR_CANVAS_H = 24;
export type SoloArmorPresetId = 'monarch' | 'shadow' | 'ice' | 'blood';
export type SoloCoatSurfaceId = 'back_emblem' | 'front_coat' | 'sleeve_cuff' | 'coat_skirt';

export const SOLO_COAT_FRONT_W = 16;
export const SOLO_COAT_FRONT_H = 24;
export const SOLO_COAT_SLEEVE_W = 16;
export const SOLO_COAT_SLEEVE_H = 16;
export const SOLO_COAT_SKIRT_W = 16;
export const SOLO_COAT_SKIRT_H = 24;

function getSoloPresetPalette(preset: SoloArmorPresetId): Record<string, string | null> {
  const palettes: Record<SoloArmorPresetId, Record<string, string | null>> = {
    monarch: {
      '.': null,
      K: '#101219',
      D: '#202431',
      M: '#282C3C',
      S: '#373C50',
      H: '#474D66',
      P: '#6D28D9',
      V: '#9D4EDD',
      L: '#C084FC',
      W: '#F3E8FF',
      B: '#38BDF8',
    },
    shadow: {
      '.': null,
      K: '#0B0A12',
      D: '#161425',
      M: '#1F1C33',
      S: '#2C2847',
      H: '#3C3761',
      P: '#5B21B6',
      V: '#7C3AED',
      L: '#A78BFA',
      W: '#EDE9FE',
      B: '#6366F1',
    },
    ice: {
      '.': null,
      K: '#0A131E',
      D: '#162436',
      M: '#203247',
      S: '#2D4661',
      H: '#3E5F82',
      P: '#0284C7',
      V: '#38BDF8',
      L: '#7DD3FC',
      W: '#E0F2FE',
      B: '#C084FC',
    },
    blood: {
      '.': null,
      K: '#14090E',
      D: '#25121B',
      M: '#331A26',
      S: '#482636',
      H: '#613449',
      P: '#9F1239',
      V: '#E11D48',
      L: '#FB7185',
      W: '#FFE4E6',
      B: '#C084FC',
    },
  };
  return palettes[preset];
}

export function createAnimatedSoloArmorPresetFrames(
  preset: SoloArmorPresetId,
): Array<Array<Array<string | null>>> {
  // 4 animated 24×24 frames matching the showcase winged Monarch back runic emblem
  const frameGlyphs = [
    [
      '...........LL...........',
      '..........LWWL..........',
      '..L.......LWVL.......L..',
      '.LVL......LWWL......LVL.',
      '.PVPL....LVWWVL....LPVP.',
      '.KPVPL..LVWLLWVL..LPVPK.',
      '..KPVPL.LVKWWKVL.LPVPK..',
      '...KPVPLLVWWWWVLLPVPK...',
      '..L.KPVLLVWWWWVLLVPK.L..',
      '.LVL.KPPLVLLLLVLPPL.LVL.',
      '.PVPL.KKPVVVVVVPKK.LPVP.',
      '..PVPL..KPVWWVPK..LPVP..',
      '...PVPK.KPVLLVPK.KPVP...',
      '....PVL..KPVVPK..LVP....',
      '...L.VP..KVWWVK..PV.L...',
      '..LVL.P..KPVVPK..P.LVL..',
      '..KVP.....KVVK.....PVK..',
      '...KP....LKVVLK....PK...',
      '.........LVWWVL.........',
      '..........LVVL..........',
      '..........KPPK..........',
      '...........VV...........',
      '...........PP...........',
      '........................',
    ],
    [
      '...........WW...........',
      '..........LWWL..........',
      '..W.......LWWL.......W..',
      '.LWL......LWWL......LWL.',
      '.LVLP....LVWWVL....PLVL.',
      '.KPVPL..LVWLLWVL..LPVPK.',
      '..KLVPL.LVKWWKVL.LPVLK..',
      '...KPVPLLVWWWWVLLPVPK...',
      '..W.KPVLLVWWWWVLLVPK.W..',
      '.LWL.KPPLVWLLWVLPPL.LWL.',
      '.PVPL.KKPVVVVVVPKK.LPVP.',
      '..LVPL..KPVWWVPK..LPVL..',
      '...PVPK.KPVWWVPK.KPVP...',
      '....LVL..KPVVPK..LVL....',
      '...W.VP..KVWWVK..PV.W...',
      '..LWL.P..KPVVPK..P.LWL..',
      '..KVP.....KVVK.....PVK..',
      '...KP....LKVVLK....PK...',
      '.........LVWWVL.........',
      '..........LWWL..........',
      '..........KVVK..........',
      '...........LL...........',
      '...........VV...........',
      '........................',
    ],
    [
      '...........LL...........',
      '..........VWWV..........',
      '..P.......VWWV.......P..',
      '.PVP......LWVL......PVP.',
      '.PVPL....LVWWVL....LPVP.',
      '.KPVPL..LVWLLWVL..LPVPK.',
      '..KPVPL.LVKWWKVL.LPVPK..',
      '...KPVPLLVWLLWVLLPVPK...',
      '..P.KPVLLVWWWWVLLVPK.P..',
      '.PVP.KPPLVLLLLVLPPL.PVP.',
      '.PVPL.KKPVVWWVVPKK.LPVP.',
      '..PVPL..KPVWWVPK..LPVP..',
      '...PVPK.KPVLLVPK.KPVP...',
      '....PVL..KPVVPK..LVP....',
      '...P.VP..KVWWVK..PV.P...',
      '..PVP.P..KPVVPK..P.PVP..',
      '..KVP.....KPPL.....PVK..',
      '...KP....PKVVKP....PK...',
      '.........LVWWVL.........',
      '..........PVVP..........',
      '..........KPPK..........',
      '...........VV...........',
      '...........PP...........',
      '........................',
    ],
    [
      '...........VV...........',
      '..........LWWL..........',
      '..V.......LWWL.......V..',
      '.LVL......LWVL......LVL.',
      '.PVPL....LVWWVL....LPVP.',
      '.KPVPL..LVWLLWVL..LPVPK.',
      '..KPVPL.LVKWWKVL.LPVPK..',
      '...KPVPLLVWWWWVLLPVPK...',
      '..L.KPVLLVWLLWVLLVPK.L..',
      '.LVL.KPPLVLLLLVLPPL.LVL.',
      '.PVPL.KKPVVVVVVPKK.LPVP.',
      '..PVPL..KPVLLVPK..LPVP..',
      '...PVPK.KPVWWVPK.KPVP...',
      '....PVL..KPVVPK..LVP....',
      '...V.VP..KVLLVK..PV.V...',
      '..LVL.P..KPVVPK..P.LVL..',
      '..KVP.....KVVK.....PVK..',
      '...KP....LKVVLK....PK...',
      '.........LVWWVL.........',
      '..........LVVL..........',
      '..........KPPK..........',
      '...........VV...........',
      '...........PP...........',
      '........................',
    ],
  ];

  const pal = getSoloPresetPalette(preset);
  return frameGlyphs.map((frame) =>
    frame.map((row) =>
      row.slice(0, SOLO_ARMOR_CANVAS_W).split('').map((ch) => (ch in pal ? pal[ch] : null)),
    ),
  );
}

export function createSoloCoatSurfaceGrid(
  surface: Exclude<SoloCoatSurfaceId, 'back_emblem'>,
  preset: SoloArmorPresetId,
): Array<Array<string | null>> {
  const pal = getSoloPresetPalette(preset);
  const frontGlyphs = [
    'KKSSSSSSSSSSSSKK',
    'KSHHHMMMMMMHHHSK',
    'KSHMMVMMMMMVHHSK',
    'KSMMDMMMMMMDMMMK',
    'KSMMMMMKMMSMMMPK',
    'KSMMDMMKMMSDMMMK',
    'KSMMMMMKMMSMMMPK',
    'KSHMMMMKMMSHHHSK',
    'KSMMMMMKMMSMMMPK',
    'KSMMDMMKMMSDMMMK',
    'KSMMMMMKMMSMMMPK',
    'KSHMMMMKMMSHHHSK',
    'KSMMMMMKMMSMMMPK',
    'KSMMDMMKMMSDMMMK',
    'KSMMMMMKMMSMMMPK',
    'KSMMMMMKMMSMMMPK',
    'KSHMMMMKMMSHHHSK',
    'KSMMMMMKMMSMMMPK',
    'KSMMDMMKMMSDMMMK',
    'KSMMMMMKMMSMMMPK',
    'KSMMMMMKMMSMMMPK',
    'KSSMMMMKMMSMMSSK',
    'KSPSSSSSSSSSSPSK',
    'KKKKKKKKKKKKKKKK',
  ];
  const sleeveGlyphs = [
    'KKKKKKKKKKKKKKKK',
    'KSSSSMMMMMMSSSSK',
    'KSHHHMMMMMMHHHSK',
    'KSMMVLMMMMMVVMSK',
    'KSMMMMDMMMDMMMSK',
    'KSMMMMMMMMMMMMSK',
    'KSMMMMDMMMDMMMSK',
    'KSHHHMMMMMMHHHSK',
    'KSMMMMMMMMMMMMSK',
    'KSMMMMDMMMDMMMSK',
    'KSMMMMMMMMMMMMSK',
    'KKKKKKKKKKKKKKKK',
    'KPPPPVVVVVVPPPPK',
    'KSSDDDDDDDDDDSSK',
    'KDDDDMMMMMMDDDDK',
    'KKKKKKKKKKKKKKKK',
  ];
  const skirtGlyphs = [
    'KKSSSSSSSSSSSSKK',
    'KSHMMMMMMMMMMHSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMDMDMMDMDMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSHMMMDMMDMMMHSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMDMDMMDMDMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSHMMMDMMDMMMHSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMDMDMMDMDMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSMMMMDMMDMMMMSK',
    'KSSMMMDMMDMMMSSK',
    'KSMMMMDMMDMMMMSK',
    'KDDDDDDDDDDDDDDK',
    'KSSSSMMMMMMSSSSK',
    'KSPPPPPPPPPPPPSK',
    'KKKKKKKKKKKKKKKK',
  ];

  const rows =
    surface === 'front_coat'
      ? frontGlyphs
      : surface === 'sleeve_cuff'
        ? sleeveGlyphs
        : skirtGlyphs;
  const w =
    surface === 'front_coat'
      ? SOLO_COAT_FRONT_W
      : surface === 'sleeve_cuff'
        ? SOLO_COAT_SLEEVE_W
        : SOLO_COAT_SKIRT_W;
  return rows.map((r) => r.slice(0, w).split('').map((ch) => (ch in pal ? pal[ch] : '#282C3C')));
}

export function paintPixelGridToCanvas(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
): void {
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < w; x++) {
      const hex = row[x];
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function createPaintedPixelGridTexture(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  w: number,
  h: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const { canvas } = makeCanvas(w, h);
  paintPixelGridToCanvas(grid, canvas, w, h);
  const tex = configurePixelTexture(canvas, maxAnisotropy, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createPaintedCoatSkirtTexture(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  maxAnisotropy: number,
  dissolveHem: boolean,
  tipBlurFade: number,
): THREE.CanvasTexture {
  const w = SOLO_COAT_SKIRT_W;
  const h = SOLO_COAT_SKIRT_H;
  const { canvas, ctx } = makeCanvas(w, h);
  paintPixelGridToCanvas(grid, canvas, w, h);
  if (!dissolveHem) {
    const tex = configurePixelTexture(canvas, maxAnisotropy, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }
  // Apply modular Pixel Dissolve Hem effect (carves pixelated edge along bottom rows)
  for (let y = Math.floor(h * 0.66); y < h; y++) {
    const rowT = (y - h * 0.66) / (h * 0.34);
    for (let x = 0; x < w; x++) {
      const hash = ((x * 37 + y * 19 + (x ^ y) * 13) & 15) / 15;
      const edgeBias = Math.abs(x - (w - 1) * 0.5) / (w * 0.5);
      if (hash < rowT * 0.92 + edgeBias * 0.16) {
        ctx.clearRect(x, y, 1, 1);
      }
    }
  }
  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.72, 0.0, 2);
}

export function paintSoloArmorGridToCanvas(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  canvas: HTMLCanvasElement,
): void {
  paintPixelGridToCanvas(grid, canvas, SOLO_ARMOR_CANVAS_W, SOLO_ARMOR_CANVAS_H);
}

export function createPaintedSoloArmorTexture(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  return createPaintedPixelGridTexture(grid, SOLO_ARMOR_CANVAS_W, SOLO_ARMOR_CANVAS_H, maxAnisotropy);
}

export const SOLO_HAIR_CANVAS_W = 16;
export const SOLO_HAIR_CANVAS_H = 10;
export type SoloHairPresetId = 'jinwoo' | 'shadow' | 'frost' | 'crimson';

export function createAnimatedSoloHairPresetFrames(
  preset: SoloHairPresetId,
): Array<Array<Array<string | null>>> {
  const palettes: Record<SoloHairPresetId, Record<string, string | null>> = {
    jinwoo: {
      '.': null,
      K: '#0B0B11',
      B: '#161622',
      H: '#27293D',
      S: '#414461',
      V: '#9D4EDD',
      L: '#C77DFF',
    },
    shadow: {
      '.': null,
      K: '#06050A',
      B: '#100E1B',
      H: '#1E1B33',
      S: '#342E54',
      V: '#7C3AED',
      L: '#A78BFA',
    },
    frost: {
      '.': null,
      K: '#09111C',
      B: '#142030',
      H: '#26384E',
      S: '#405D7C',
      V: '#38BDF8',
      L: '#BAE6FD',
    },
    crimson: {
      '.': null,
      K: '#12080C',
      B: '#1E1018',
      H: '#361D2B',
      S: '#5A3147',
      V: '#E11D48',
      L: '#FDA4AF',
    },
  };

  // 4 animated 16×10 frames: sharp spiky raven bangs + shimmering aura ember tips
  const frameGlyphs = [
    [
      'KKBBBBHHBBBBBBKK',
      'KBBBSHHHHBBHBBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBKBBHBBHBBKBBK',
      'KBBKBBBBBBKBKBBK',
      'KB.KB.KBBKB.KB.K',
      'KB..B..KB.B..B.K',
      '.V..K...K....V..',
      '....L...........',
      '................',
    ],
    [
      'KKBBBBHHBBBBBBKK',
      'KBBBHHHHHBBSHBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBKBBHBBHBBKBBK',
      'KBBKBBBBBBKBKBBK',
      'KB.KB.KBBKB.KB.K',
      'KV..B..KB.B..L.K',
      '....K...L.......',
      '.............V..',
      '................',
    ],
    [
      'KKBBBBHHBBBBBBKK',
      'KBBSHBBBBHHBBBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBKBBHBBHBBKBBK',
      'KBBKBBBBBBKBKBBK',
      'KB.KB.KBBKB.KB.K',
      'KB..L..KB.B..B.K',
      '.L..K...V....K..',
      '........L.......',
      '................',
    ],
    [
      'KKBBBBHHBBBBBBKK',
      'KBBBHHBBBBHSHBBK',
      'KBBBBBBBBBBBBBBK',
      'KBBKBBHBBHBBKBBK',
      'KBBKBBBBBBKBKBBK',
      'KB.KB.KBBKB.KB.K',
      'KB..B..KB.V..B.K',
      '.K..V...K....L..',
      '.............K..',
      '................',
    ],
  ];

  const pal = palettes[preset];
  return frameGlyphs.map((frame) =>
    frame.map((row) =>
      row.slice(0, SOLO_HAIR_CANVAS_W).split('').map((ch) => (ch in pal ? pal[ch] : null)),
    ),
  );
}

export function paintSoloHairGridToCanvas(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  canvas: HTMLCanvasElement,
): void {
  canvas.width = SOLO_HAIR_CANVAS_W;
  canvas.height = SOLO_HAIR_CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, SOLO_HAIR_CANVAS_W, SOLO_HAIR_CANVAS_H);
  for (let y = 0; y < SOLO_HAIR_CANVAS_H; y++) {
    const row = grid[y];
    if (!row) continue;
    for (let x = 0; x < SOLO_HAIR_CANVAS_W; x++) {
      const hex = row[x];
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function createPaintedSoloHairTexture(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const { canvas } = makeCanvas(SOLO_HAIR_CANVAS_W, SOLO_HAIR_CANVAS_H);
  paintSoloHairGridToCanvas(grid, canvas);
  const tex = configurePixelTexture(canvas, maxAnisotropy, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createSoloCoatTailTexture(
  baseHex: string,
  trimHex: string,
  runeHex: string,
  maxAnisotropy: number,
  tipBlurFade: number,
  dissolveHem = true,
): THREE.CanvasTexture {
  const w = 14;
  const h = 24;
  const { canvas, ctx } = makeCanvas(w, h);
  const dissolveRows = [
    'KKBBBBBBBBBBKK',
    'KBSSBBBBBBSSBK',
    'KBBBBBBBBBBBBK',
    'KBBKBBBBBBKBBK',
    'KBRBBBBBBBBRBK',
    'KBRBBBBBBBBRBK',
    'KBRBBKBBKBBRBK',
    'KBVBBBBBBBBVBK',
    'KBVBBBBBBBBVBK',
    'KBRBBBBBBBBRBK',
    'KBRBBRBBRBBRBK',
    'KBVBBBBBBBBVBK',
    'KBRBBBBBBBBRBK',
    'KBR..BBBB..RBK',
    'KBV..BBBB..VBK',
    'KBR..KBBK..RBK',
    'KLV..BBBB..VLK',
    'K.V..B..B..V.K',
    '.V...K..K...V.',
    '.L..B....B..L.',
    '....V....V....',
    '..L..K..K..L..',
    '.....V..V.....',
    '..L........L..',
  ];
  const solidRows = [
    'KKBBBBBBBBBBKK',
    'KBSSBBBBBBSSBK',
    'KBSSBBBBBBSSBK',
    'KBBBBKBBKBBBBK',
    'KBRBBKBBKBBRBK',
    'KBRBBBBBBBBRBK',
    'KBRBBKBBKBBRBK',
    'KBRBBBBBBBBRBK',
    'KBSSBBBBBBSSBK',
    'KBRBBKBBKBBRBK',
    'KBRBBBBBBBBRBK',
    'KBRBBKBBKBBRBK',
    'KBSSBBBBBBSSBK',
    'KBRBBBBBBBBRBK',
    'KBRBBKBBKBBRBK',
    'KBRBBBBBBBBRBK',
    'KBSSBBBBBBSSBK',
    'KBRBBKBBKBBRBK',
    'KBRBBBBBBBBRBK',
    'KBRBBBBBBBBRBK',
    'KBVBBBBBBBBVBK',
    'KBVVVVVVVVVVBK',
    'KBRRRRRRRRRRBK',
    'KKKKKKKKKKKKKK',
  ];
  const rows = dissolveHem ? dissolveRows : solidRows;
  const pal: Record<string, string | null> = {
    '.': null,
    K: '#0B0B11',
    B: baseHex,
    S: '#3A3E52',
    R: trimHex,
    V: runeHex,
    L: '#E9D5FF',
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y]?.[x] ?? '.';
      const c = pal[ch];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  if (!dissolveHem) {
    return configurePixelTexture(canvas, maxAnisotropy, true);
  }
  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.42, 0.0, 2);
}

export function createSoloAuraWispTexture(
  primaryHex: string,
  coreHex: string,
  darkHex: string,
  maxAnisotropy: number,
  tipBlurFade: number,
): THREE.CanvasTexture {
  const w = 12;
  const h = 20;
  const { canvas, ctx } = makeCanvas(w, h);
  const rows = [
    '....KKKK....',
    '...KDDDDK...',
    '..KDPPPPDK..',
    '..KDPCCPDK..',
    '..KDPCVPDK..',
    '.KDDPCVPDDK.',
    '.KDDPVPPDDK.',
    '.KD.PVVP.DK.',
    '..K.PVLP.K..',
    '..D..VL..D..',
    '.D...PP...D.',
    '.....LV.....',
    '...D.PP.D...',
    '....V..V....',
    '..L......L..',
    '.....D......',
    '...V....V...',
    '......L.....',
    '....D.......',
    '......V.....',
  ];
  const pal: Record<string, string | null> = {
    '.': null,
    K: '#06040A',
    D: darkHex,
    P: primaryHex,
    V: coreHex,
    C: '#A855F7',
    L: '#F3E8FF',
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y]?.[x] ?? '.';
      const c = pal[ch];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return buildRootToTipBlurredTexture(canvas, maxAnisotropy, tipBlurFade, 0.25, 0.0, 2);
}

export function createSoloDaggerTexture(
  kind: 'knight_killer' | 'baruka',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 16;
  const h = 24;
  const { canvas, ctx } = makeCanvas(w, h);

  // Diagonal curved serrated dagger silhouette (bottom-left hilt -> top-right tip)
  const pal =
    kind === 'knight_killer'
      ? {
          '.': null,
          K: '#0F0B18',
          H: '#3C2836',
          M: '#4B455B',
          G: '#7E22CE',
          B: '#3B0764',
          E: '#C084FC',
          W: '#F3E8FF',
        }
      : {
          '.': null,
          K: '#081826',
          H: '#273848',
          M: '#D4AF37',
          G: '#F7DF84',
          B: '#0284C7',
          E: '#38BDF8',
          W: '#E0F2FE',
        };

  const rows = [
    '..............EW',
    '.............EWW',
    '............EWBE',
    '...........EWBBE',
    '..........EWBBBE',
    '.........EWWBBKE',
    '........EWWBBKE.',
    '.......EWWBBBKE.',
    '......EWWBWBKE..',
    '.....EWWBWBKE...',
    '....EWWBWBKKE...',
    '....EWBBBKKE....',
    '...EWBBBKKE.....',
    '..E.MKKMKKE.....',
    '.MGGMWEKMGM.....',
    '..MGMMEMGGM.....',
    '...KMHHMKM......',
    '...KHHK.........',
    '..KHHK..........',
    '..KMHK..........',
    '.KHHK...........',
    '.KMHK...........',
    'KGMK............',
    'KMK.............',
  ];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y]?.[x] ?? '.';
      const c = pal[ch as keyof typeof pal];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = configurePixelTexture(canvas, maxAnisotropy, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export interface SoloTextureBundle {
  // Layer 1 base skin & inner clothing
  torsoFront: THREE.CanvasTexture;
  torsoBack: THREE.CanvasTexture;
  torsoSide: THREE.CanvasTexture;
  torsoCap: THREE.CanvasTexture;
  armFront: THREE.CanvasTexture;
  armSide: THREE.CanvasTexture;
  armPalm: THREE.CanvasTexture;
  legFront: THREE.CanvasTexture;
  legSide: THREE.CanvasTexture;
  // Layer 3 glowing rune overlay (2nd skin)
  runeTorsoFront: THREE.CanvasTexture;
  runeTorsoBack: THREE.CanvasTexture;
  runeLimbOverlay: THREE.CanvasTexture;
  // Solo Leveling cube hair + amethyst eyes
  hairDark: THREE.CanvasTexture;
  eyeIrisViolet: THREE.CanvasTexture;
  // Coat tail, aura wisp, dual daggers & painted slate surface details
  coatBackPanel: THREE.CanvasTexture;
  collarSlateTex: THREE.CanvasTexture;
  pocketCargoTex: THREE.CanvasTexture;
  coatTail: THREE.CanvasTexture;
  auraWisp: THREE.CanvasTexture;
  daggerKnightKiller: THREE.CanvasTexture;
  daggerBaruka: THREE.CanvasTexture;
  dispose: () => void;
}

export function createSoloTextureBundle(
  maxAnisotropy: number,
  tipBlurFade: number,
  dissolveHem = true,
): SoloTextureBundle {
  const mk = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, clamp = true) => {
    const { canvas, ctx } = makeCanvas(w, h);
    draw(ctx);
    const tex = configurePixelTexture(canvas, maxAnisotropy, true);
    if (clamp) {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    return tex;
  };

  // Layer 1 Torso Front — dark compression tee + subtle shading
  const torsoFront = mk(8, 12, (ctx) => {
    ctx.fillStyle = '#20222A';
    ctx.fillRect(0, 0, 8, 12);
    ctx.fillStyle = '#2B2E38';
    ctx.fillRect(1, 0, 6, 4);
    ctx.fillRect(2, 4, 4, 5);
    ctx.fillStyle = '#15171E';
    ctx.fillRect(0, 10, 8, 2);
    ctx.fillStyle = '#4A4E5E';
    ctx.fillRect(3, 10, 2, 1);
  });

  const torsoBack = mk(8, 12, (ctx) => {
    ctx.fillStyle = '#1A1C24';
    ctx.fillRect(0, 0, 8, 12);
    ctx.fillStyle = '#252832';
    ctx.fillRect(1, 1, 6, 7);
    ctx.fillStyle = '#14151B';
    ctx.fillRect(0, 10, 8, 2);
  });

  const torsoSide = mk(4, 12, (ctx) => {
    ctx.fillStyle = '#1B1D26';
    ctx.fillRect(0, 0, 4, 12);
    ctx.fillStyle = '#252832';
    ctx.fillRect(1, 0, 2, 8);
    ctx.fillStyle = '#121319';
    ctx.fillRect(0, 10, 4, 2);
  });

  const torsoCap = mk(8, 4, (ctx) => {
    ctx.fillStyle = '#1D1F28';
    ctx.fillRect(0, 0, 8, 4);
  });

  // Layer 1 Arm — black sleeve -> skin -> pale hand wraps -> fingerless glove!
  const armFront = mk(4, 12, (ctx) => {
    ctx.fillStyle = '#22242E'; // sleeve
    ctx.fillRect(0, 0, 4, 4);
    ctx.fillStyle = '#F0C0A0'; // skin forearm
    ctx.fillRect(0, 4, 4, 3);
    ctx.fillStyle = '#DDD2BC'; // wrapped bandage
    ctx.fillRect(0, 7, 4, 3);
    ctx.fillStyle = '#B8A98E';
    ctx.fillRect(0, 8, 4, 1);
    ctx.fillStyle = '#1B1D24'; // fingerless glove
    ctx.fillRect(0, 10, 4, 2);
    ctx.fillStyle = '#F0C0A0';
    ctx.fillRect(1, 11, 2, 1);
  });

  const armSide = mk(4, 12, (ctx) => {
    ctx.fillStyle = '#1B1D26';
    ctx.fillRect(0, 0, 4, 4);
    ctx.fillStyle = '#E0AE8D';
    ctx.fillRect(0, 4, 4, 3);
    ctx.fillStyle = '#C9BDA7';
    ctx.fillRect(0, 7, 4, 3);
    ctx.fillStyle = '#A89A80';
    ctx.fillRect(0, 8, 4, 1);
    ctx.fillStyle = '#161820';
    ctx.fillRect(0, 10, 4, 2);
  });

  const armPalm = mk(4, 4, (ctx) => {
    ctx.fillStyle = '#1E2028';
    ctx.fillRect(0, 0, 4, 4);
    ctx.fillStyle = '#EBB998';
    ctx.fillRect(1, 1, 2, 2);
  });

  // Layer 1 Leg — dark cargo pants + straps + laced boots
  const legFront = mk(4, 12, (ctx) => {
    ctx.fillStyle = '#191B23';
    ctx.fillRect(0, 0, 4, 8);
    ctx.fillStyle = '#252834';
    ctx.fillRect(1, 1, 2, 5);
    ctx.fillStyle = '#3B3D4A'; // tactical straps
    ctx.fillRect(0, 3, 4, 1);
    ctx.fillRect(0, 6, 4, 1);
    ctx.fillStyle = '#2B2B35'; // boot
    ctx.fillRect(0, 8, 4, 3);
    ctx.fillStyle = '#4B4E5C'; // laces
    ctx.fillRect(1, 8, 2, 2);
    ctx.fillStyle = '#121218'; // sole
    ctx.fillRect(0, 11, 4, 1);
  });

  const legSide = mk(4, 12, (ctx) => {
    ctx.fillStyle = '#15171E';
    ctx.fillRect(0, 0, 4, 8);
    ctx.fillStyle = '#2D303D';
    ctx.fillRect(0, 3, 4, 1);
    ctx.fillRect(0, 6, 4, 1);
    ctx.fillStyle = '#23232C';
    ctx.fillRect(0, 8, 4, 3);
    ctx.fillStyle = '#0E0E14';
    ctx.fillRect(0, 11, 4, 1);
  });

  // Layer 3 Shadow Monarch Glowing Rune Overlay (delicate crisp 1px violet energy veins!)
  const runeTorsoFront = mk(16, 24, (ctx) => {
    ctx.clearRect(0, 0, 16, 24);
    ctx.fillStyle = 'rgba(139, 92, 246, 0.78)';
    ctx.fillRect(1, 2, 1, 18);
    ctx.fillRect(14, 2, 1, 18);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.9)';
    ctx.fillRect(4, 6, 1, 2);
    ctx.fillRect(11, 6, 1, 2);
    ctx.fillRect(5, 8, 2, 1);
    ctx.fillRect(9, 8, 2, 1);
    ctx.fillRect(7, 9, 2, 1);
    ctx.fillRect(7, 11, 2, 2);
    ctx.fillStyle = 'rgba(233, 213, 255, 0.92)';
    ctx.fillRect(1, 17, 1, 2);
    ctx.fillRect(14, 17, 1, 2);
  });

  const runeTorsoBack = mk(16, 24, (ctx) => {
    ctx.clearRect(0, 0, 16, 24);
    ctx.fillStyle = 'rgba(124, 58, 237, 0.65)';
    ctx.fillRect(2, 4, 1, 12);
    ctx.fillRect(13, 4, 1, 12);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.85)';
    ctx.fillRect(3, 15, 1, 4);
    ctx.fillRect(12, 15, 1, 4);
  });

  const runeLimbOverlay = mk(8, 24, (ctx) => {
    ctx.clearRect(0, 0, 8, 24);
    ctx.fillStyle = 'rgba(139, 92, 246, 0.75)';
    ctx.fillRect(1, 3, 1, 7);
    ctx.fillRect(6, 3, 1, 7);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.92)';
    ctx.fillRect(3, 14, 2, 1);
    ctx.fillRect(3, 16, 2, 1);
    ctx.fillStyle = 'rgba(233, 213, 255, 0.92)';
    ctx.fillRect(3, 15, 2, 1);
    ctx.fillStyle = 'rgba(147, 51, 234, 0.75)';
    ctx.fillRect(0, 21, 8, 1);
  });

  const hairDark = createMattePixelTexture('#151722', '#0D0E16', 16, 911, 10, 0.08, maxAnisotropy, (ctx) => {
    ctx.fillStyle = '#1E2131';
    ctx.fillRect(2, 1, 2, 12);
    ctx.fillRect(7, 2, 2, 11);
    ctx.fillRect(12, 1, 2, 12);
    ctx.fillStyle = '#2A2E42';
    ctx.fillRect(3, 2, 1, 5);
    ctx.fillRect(8, 3, 1, 5);
    ctx.fillRect(13, 2, 1, 5);
  });

  // Glowing Shadow Monarch violet-amethyst tall iris
  const eyeIrisViolet = mk(16, 24, (ctx) => {
    ctx.clearRect(0, 0, 16, 24);
    ctx.fillStyle = '#3B0764';
    ctx.fillRect(2, 2, 12, 20);
    ctx.fillStyle = '#7E22CE';
    ctx.fillRect(3, 4, 10, 16);
    ctx.fillStyle = '#A855F7';
    ctx.fillRect(4, 6, 8, 12);
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(5, 10, 6, 8);
    ctx.fillStyle = '#1E0836';
    ctx.fillRect(6, 7, 4, 6);
    ctx.fillStyle = '#F5F3FF';
    ctx.fillRect(4, 4, 3, 3);
    ctx.fillRect(10, 15, 2, 2);
  });

  // Painted slate coat back yoke + vertical seam shading + 1px dark outline
  const coatBackPanel = mk(16, 24, (ctx) => {
    ctx.fillStyle = '#262A38';
    ctx.fillRect(0, 0, 16, 24);
    ctx.fillStyle = '#11131B';
    ctx.strokeStyle = '#11131B';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 23, 16, 1);
    ctx.fillRect(0, 0, 1, 24);
    ctx.fillRect(15, 0, 1, 24);
    // Shoulder yoke bevel & subtle center spine seam
    ctx.fillStyle = '#34394B';
    ctx.fillRect(1, 1, 14, 2);
    ctx.fillRect(2, 3, 12, 1);
    ctx.fillStyle = '#1D202B';
    ctx.fillRect(7, 4, 2, 19);
    // Belt waist crease
    ctx.fillStyle = '#14161F';
    ctx.fillRect(1, 18, 14, 2);
  });

  // Painted slate collar & rear hood roll with crisp dark outline & shoulder rune dust
  const collarSlateTex = mk(16, 12, (ctx) => {
    ctx.fillStyle = '#2B3040';
    ctx.fillRect(0, 0, 16, 12);
    ctx.fillStyle = '#11131B';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 11, 16, 1);
    ctx.fillRect(0, 0, 1, 12);
    ctx.fillRect(15, 0, 1, 12);
    ctx.fillStyle = '#3B4156';
    ctx.fillRect(1, 1, 14, 2);
    ctx.fillStyle = '#1E212E';
    ctx.fillRect(1, 6, 14, 2);
    ctx.fillStyle = '#9D4EDD';
    ctx.fillRect(2, 3, 1, 1);
    ctx.fillRect(13, 3, 1, 1);
  });

  // Hip cargo pocket with beveled flap & 1px dark seam outline
  const pocketCargoTex = mk(10, 12, (ctx) => {
    ctx.fillStyle = '#262A38';
    ctx.fillRect(0, 0, 10, 12);
    ctx.fillStyle = '#11131B';
    ctx.fillRect(0, 0, 10, 1);
    ctx.fillRect(0, 11, 10, 1);
    ctx.fillRect(0, 0, 1, 12);
    ctx.fillRect(9, 0, 1, 12);
    // Top pocket flap
    ctx.fillStyle = '#363C4F';
    ctx.fillRect(1, 1, 8, 3);
    ctx.fillStyle = '#11131B';
    ctx.fillRect(1, 4, 8, 1);
    ctx.fillStyle = '#4B526B';
    ctx.fillRect(4, 3, 2, 1);
  });

  const coatTail = createSoloCoatTailTexture('#262A38', '#6D28D9', '#A855F7', maxAnisotropy, tipBlurFade, dissolveHem);
  const auraWisp = createSoloAuraWispTexture('#7C3AED', '#C084FC', '#1E0B38', maxAnisotropy, tipBlurFade);
  const daggerKnightKiller = createSoloDaggerTexture('knight_killer', maxAnisotropy);
  const daggerBaruka = createSoloDaggerTexture('baruka', maxAnisotropy);

  const all = [
    torsoFront,
    torsoBack,
    torsoSide,
    torsoCap,
    armFront,
    armSide,
    armPalm,
    legFront,
    legSide,
    runeTorsoFront,
    runeTorsoBack,
    runeLimbOverlay,
    hairDark,
    eyeIrisViolet,
    coatBackPanel,
    collarSlateTex,
    pocketCargoTex,
    coatTail,
    auraWisp,
    daggerKnightKiller,
    daggerBaruka,
  ];

  return {
    torsoFront,
    torsoBack,
    torsoSide,
    torsoCap,
    armFront,
    armSide,
    armPalm,
    legFront,
    legSide,
    runeTorsoFront,
    runeTorsoBack,
    runeLimbOverlay,
    hairDark,
    eyeIrisViolet,
    coatBackPanel,
    collarSlateTex,
    pocketCargoTex,
    coatTail,
    auraWisp,
    daggerKnightKiller,
    daggerBaruka,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

// ============================================================================
// ROBLOX WORLD & ITEM STUDIO — HOLY SWORD, AUCTION FOUNTAIN & PLAZA TEXTURES
// ============================================================================

export const HOLY_SWORD_CANVAS_W = 16;
export const HOLY_SWORD_CANVAS_H = 24;
export type HolySwordPresetId = 'solar' | 'celestial' | 'void_holy' | 'emerald';

export const FOUNTAIN_CANVAS_W = 16;
export const FOUNTAIN_CANVAS_H = 16;
export type FountainPresetId = 'azure' | 'monarch' | 'solar' | 'emerald';

export function getHolySwordPalette(preset: HolySwordPresetId): Record<string, string | null> {
  const palettes: Record<HolySwordPresetId, Record<string, string | null>> = {
    solar: {
      '.': null,
      K: '#51370E',
      G: '#D97706',
      Y: '#F59E0B',
      L: '#FDE047',
      W: '#FEFCE8',
      S: '#E2E8F0',
      C: '#94A3B8',
      B: '#78350F',
    },
    celestial: {
      '.': null,
      K: '#0C2D48',
      G: '#0284C7',
      Y: '#38BDF8',
      L: '#BAE6FD',
      W: '#F0F9FF',
      S: '#E2E8F0',
      C: '#64748B',
      B: '#1E3A8A',
    },
    void_holy: {
      '.': null,
      K: '#2E1065',
      G: '#7E22CE',
      Y: '#A855F7',
      L: '#E9D5FF',
      W: '#FAF5FF',
      S: '#CBD5E1',
      C: '#475569',
      B: '#1E1B4B',
    },
    emerald: {
      '.': null,
      K: '#064E3B',
      G: '#059669',
      Y: '#10B981',
      L: '#6EE7B7',
      W: '#ECFDF5',
      S: '#E2E8F0',
      C: '#64748B',
      B: '#14532D',
    },
  };
  return palettes[preset];
}

export function createHolySwordPresetGrid(
  preset: HolySwordPresetId,
): Array<Array<string | null>> {
  // 16×24 radiant broadsword silhouette (tip at top y=0, pommel at bottom y=23)
  const glyphs = [
    '.......WW.......',
    '......LWLL......',
    '......LWWL......',
    '.....SLWWSL.....',
    '.....SLWWSL.....',
    '.....SLWWSL.....',
    '....CSLWWLSC....',
    '....CSLYYLSC....',
    '....CSLYYLSC....',
    '....CSLWWLSC....',
    '....CSLWWLSC....',
    '....CSLWWLSC....',
    '....CSLYYLSC....',
    '....CSLWWLSC....',
    '....KSLWWLSK....',
    '..GGKYYLLYYKGG..',
    '.GYLLYYWWYYLLYG.',
    'GYYGKKYYYYKKGYYG',
    '.GG...KBBK...GG.',
    '......KGYK......',
    '......KBBK......',
    '......KGYK......',
    '......GLLG......',
    '.......KK.......',
  ];
  const pal = getHolySwordPalette(preset);
  return glyphs.map((row) =>
    row.slice(0, HOLY_SWORD_CANVAS_W).split('').map((ch) => (ch in pal ? pal[ch] : null)),
  );
}

export function getFountainPalette(preset: FountainPresetId): Record<string, string | null> {
  const palettes: Record<FountainPresetId, Record<string, string | null>> = {
    azure: {
      '.': null,
      K: '#1E293B',
      M: '#CBD5E1',
      S: '#94A3B8',
      G: '#EAB308',
      Y: '#FEF08A',
      W: '#E0F2FE',
      C: '#38BDF8',
      D: '#0284C7',
    },
    monarch: {
      '.': null,
      K: '#181026',
      M: '#47435A',
      S: '#2C283B',
      G: '#A855F7',
      Y: '#F3E8FF',
      W: '#E9D5FF',
      C: '#9333EA',
      D: '#581C87',
    },
    solar: {
      '.': null,
      K: '#3B2813',
      M: '#EAE0CE',
      S: '#C7B69B',
      G: '#F59E0B',
      Y: '#FEF9C3',
      W: '#FFFBEB',
      C: '#FBBF24',
      D: '#B45309',
    },
    emerald: {
      '.': null,
      K: '#102A24',
      M: '#CBD5D1',
      S: '#889E96',
      G: '#10B981',
      Y: '#D1FAE5',
      W: '#ECFDF5',
      C: '#34D399',
      D: '#047857',
    },
  };
  return palettes[preset];
}

export function createFountainCrestPresetGrid(
  preset: FountainPresetId,
): Array<Array<string | null>> {
  const glyphs = [
    'KKKKKKKKKKKKKKKK',
    'KMMMMMMGGMMMMMMK',
    'KMSSSSGYYGSSSSMK',
    'KMSDDDGWWGDDDSMK',
    'KMSDWDCWWCDWDSMK',
    'KMSDWWCWWCWWDSMK',
    'KGYYYYWWWWYYYYGK',
    'KGYWWWWWWWWWWYGK',
    'KGYWWWWWWWWWWYGK',
    'KGYYYYWWWWYYYYGK',
    'KMSDWWCWWCWWDSMK',
    'KMSDWDCWWCDWDSMK',
    'KMSDDDGWWGDDDSMK',
    'KMSSSSGYYGSSSSMK',
    'KMMMMMMGGMMMMMMK',
    'KKKKKKKKKKKKKKKK',
  ];
  const pal = getFountainPalette(preset);
  return glyphs.map((row) =>
    row.slice(0, FOUNTAIN_CANVAS_W).split('').map((ch) => (ch in pal ? pal[ch] : null)),
  );
}

export function createPlazaGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = '#252c3b';
  ctx.fillRect(0, 0, size, size);

  const tile = 64;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const alt = (tx + ty) % 2 === 0;
      const x0 = tx * tile;
      const y0 = ty * tile;
      ctx.fillStyle = alt ? '#2e3647' : '#262d3c';
      ctx.fillRect(x0 + 2, y0 + 2, tile - 4, tile - 4);
      // subtle top-left highlight bevel
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x0 + 2, y0 + 2, tile - 4, 2);
      ctx.fillRect(x0 + 2, y0 + 2, 2, tile - 4);
      // subtle Roblox stud circles in tile corners
      ctx.fillStyle = 'rgba(255,255,255,0.055)';
      ctx.beginPath();
      ctx.arc(x0 + 18, y0 + 18, 4, 0, Math.PI * 2);
      ctx.arc(x0 + 46, y0 + 18, 4, 0, Math.PI * 2);
      ctx.arc(x0 + 18, y0 + 46, 4, 0, Math.PI * 2);
      ctx.arc(x0 + 46, y0 + 46, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = configurePixelTexture(canvas, maxAnisotropy, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

export function createFountainWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 64;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const h = ((x * 13 + y * 29) ^ (x * y)) & 15;
      if (h < 3) {
        ctx.fillStyle = '#bae6fd';
      } else if (h < 7) {
        ctx.fillStyle = '#38bdf8';
      } else if (h < 12) {
        ctx.fillStyle = '#0284c7';
      } else {
        ctx.fillStyle = '#0369a1';
      }
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const tex = configurePixelTexture(canvas, maxAnisotropy, true);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
