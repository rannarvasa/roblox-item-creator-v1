import * as THREE from 'three';
import { seededRand } from './robloxSwords';

/**
 * Generates a 512x512 seamless tiled architectural concrete/slate wall & floor
 * texture pair (albedo + linear bumpMap + linear roughnessMap) matching the
 * sleek recessed showcase bay in the reference artwork.
 */
export function createGalleryTileTextures(
  maxAnisotropy: number,
  variant: 'floor' | 'wall' | 'ceiling',
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rCtx = r.getContext('2d')!;

  const rng = seededRand(variant === 'floor' ? 1103 : variant === 'wall' ? 2207 : 3313);
  const tiles = variant === 'floor' ? 4 : variant === 'wall' ? 4 : 4;
  const cell = size / tiles;

  // Base grout
  ctx.fillStyle = variant === 'ceiling' ? '#171b24' : '#1b202b';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const px = tx * cell;
      const py = ty * cell;
      const pad = 4;
      const checker = (tx + ty) % 2 === 0;

      let baseLum: number;
      if (variant === 'floor') {
        baseLum = checker ? 42 : 35;
      } else if (variant === 'wall') {
        baseLum = checker ? 38 : 28;
      } else {
        baseLum = checker ? 28 : 22;
      }
      baseLum += Math.round((rng() - 0.5) * 6);

      const cr = Math.max(12, baseLum - 2);
      const cg = Math.max(14, baseLum + 2);
      const cb = Math.max(20, baseLum + 9);

      // Subtle bevelled panel gradient
      const pg = ctx.createLinearGradient(px, py, px + cell, py + cell);
      pg.addColorStop(0, `rgb(${cr + 9}, ${cg + 9}, ${cb + 10})`);
      pg.addColorStop(0.5, `rgb(${cr}, ${cg}, ${cb})`);
      pg.addColorStop(1, `rgb(${cr - 8}, ${cg - 8}, ${cb - 8})`);
      ctx.fillStyle = pg;
      ctx.fillRect(px + pad, py + pad, cell - pad * 2, cell - pad * 2);

      // Micro grid subdivisions inside each architectural tile (matches reference wall blocks)
      if (variant !== 'floor') {
        ctx.strokeStyle = `rgba(18, 22, 30, ${variant === 'ceiling' ? 0.55 : 0.34})`;
        ctx.lineWidth = 2;
        const sub = cell / 4;
        for (let i = 1; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(px + pad, py + i * sub);
          ctx.lineTo(px + cell - pad, py + i * sub);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(px + i * sub, py + pad);
          ctx.lineTo(px + i * sub, py + cell - pad);
          ctx.stroke();
        }
      }

      // Fine concrete speckle grain
      for (let s = 0; s < 48; s++) {
        const sx = px + pad + rng() * (cell - pad * 2);
        const sy = py + pad + rng() * (cell - pad * 2);
        const alpha = 0.04 + rng() * 0.07;
        ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
        ctx.fillRect(sx, sy, 2 + rng() * 4, 2 + rng() * 4);
      }

      // Subtle inner highlight border
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + pad + 1, py + pad + 1, cell - pad * 2 - 2, cell - pad * 2 - 2);

      // Bump height
      bCtx.fillStyle = checker ? '#d8d8d8' : '#b8b8b8';
      bCtx.fillRect(px + pad, py + pad, cell - pad * 2, cell - pad * 2);
      bCtx.strokeStyle = '#606060';
      bCtx.lineWidth = 2;
      const subB = cell / 4;
      if (variant !== 'floor') {
        for (let i = 1; i < 4; i++) {
          bCtx.beginPath();
          bCtx.moveTo(px + pad, py + i * subB);
          bCtx.lineTo(px + cell - pad, py + i * subB);
          bCtx.stroke();
          bCtx.beginPath();
          bCtx.moveTo(px + i * subB, py + pad);
          bCtx.lineTo(px + i * subB, py + cell - pad);
          bCtx.stroke();
        }
      }

      // Roughness variation (floor slightly glossier so neon ceiling strips reflect subtly)
      const roughVal = variant === 'floor' ? (checker ? 105 : 132) : variant === 'wall' ? 185 : 210;
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(px + pad, py + pad, cell - pad * 2, cell - pad * 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

/**
 * Generates weathered stone/concrete pedestal texture with subtle dust, wear
 * scratches, and warm/cool tinted stone variation.
 */
export function createStonePedestalTextures(
  baseHex: string,
  accentHex: string,
  seed: number,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  const rng = seededRand(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle weathered stone mottling
  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 10 + rng() * 34;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    const isLight = rng() > 0.45;
    g.addColorStop(0, isLight ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    bCtx.fillStyle = isLight ? 'rgba(210,210,210,0.18)' : 'rgba(40,40,40,0.22)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad * 0.55, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Hairline cracks & edge scuffing
  for (let i = 0; i < 20; i++) {
    ctx.strokeStyle = rng() > 0.4 ? 'rgba(0,0,0,0.24)' : accentHex;
    ctx.globalAlpha = rng() > 0.4 ? 0.35 : 0.14;
    ctx.lineWidth = 1 + rng() * 1.4;
    let cx = rng() * size;
    let cy = rng() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 3; s++) {
      cx += (rng() - 0.5) * 32;
      cy += (rng() - 0.5) * 28;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Chiseled beveled stone edge vignette
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 12;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates crisp riveted metallic tier plaques matching the reference pedestals
 * (`NORMAL`, `COMMON`, `RARE`, `EPIC`, `LEGENDARY`, `MYTHIC`, `???`).
 */
export function createAxePedestalPlaqueTexture(
  tierLabel: string,
  topHex: string,
  botHex: string,
  glowHex: string | null,
  maxAnisotropy: number,
  isMystery = false,
): THREE.CanvasTexture {
  const w = 320;
  const h = 112;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Dark brushed backing
  ctx.fillStyle = '#0f131b';
  ctx.fillRect(0, 0, w, h);

  // Colored bevel plate fill
  const pg = ctx.createLinearGradient(0, 8, 0, h - 8);
  pg.addColorStop(0, topHex);
  pg.addColorStop(1, botHex);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 10);
  ctx.fill();

  // Inner metallic sheen line
  ctx.strokeStyle = isMystery ? 'rgba(165,243,252,0.8)' : 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(14, 14, w - 28, h - 28, 7);
  ctx.stroke();

  if (glowHex) {
    ctx.strokeStyle = glowHex;
    ctx.lineWidth = 4;
    ctx.shadowColor = glowHex;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(10, 10, w - 20, h - 20, 10);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Corner metal rivets
  for (const [rx, ry] of [
    [28, 28],
    [w - 28, 28],
    [28, h - 28],
    [w - 28, h - 28],
  ]) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.arc(rx + 1, ry + 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d1d5db';
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(rx - 1, ry - 1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp centered tier label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = isMystery ? 52 : tierLabel.length >= 9 ? 36 : 42;
  ctx.font = `900 ${fontSize}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;

  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(10,12,18,0.85)';
  ctx.strokeText(tierLabel.toUpperCase(), w / 2, h / 2 + 2);

  if (isMystery) {
    const mg = ctx.createLinearGradient(w * 0.3, 20, w * 0.7, h - 20);
    mg.addColorStop(0, '#a5f3fc');
    mg.addColorStop(0.5, '#f0abfc');
    mg.addColorStop(1, '#ffffff');
    ctx.fillStyle = mg;
  } else {
    ctx.fillStyle = '#f8fafc';
  }
  ctx.fillText(tierLabel.toUpperCase(), w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates crisp floating 3D title billboard textures matching the stylized
 * tier headers above each axe in both reference images!
 */
export function createFloatingTierLabelTexture(
  tierLine: string,
  nameLine: string,
  gradStops: ReadonlyArray<[number, string]>,
  glowColor: string,
  maxAnisotropy: number,
  isMystery = false,
): THREE.CanvasTexture {
  const w = 512;
  const h = isMystery ? 240 : 176;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (isMystery) {
    // Huge rainbow `???` + glitch offset + `UNKNOWN TIER` + `MYSTERY AXE`
    ctx.font = '900 108px ui-sans-serif, system-ui, -apple-system, sans-serif';
    // Chromatic offset ghosts
    ctx.fillStyle = 'rgba(34,211,238,0.58)';
    ctx.fillText('???', w / 2 - 5, 64);
    ctx.fillStyle = 'rgba(244,114,182,0.58)';
    ctx.fillText('???', w / 2 + 5, 60);

    const qg = ctx.createLinearGradient(w * 0.25, 10, w * 0.75, 110);
    qg.addColorStop(0, '#fde047');
    qg.addColorStop(0.32, '#67e8f9');
    qg.addColorStop(0.66, '#c084fc');
    qg.addColorStop(1, '#f472b6');

    ctx.save();
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 22;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10, 8, 22, 0.88)';
    ctx.strokeText('???', w / 2, 62);
    ctx.fillStyle = qg;
    ctx.fillText('???', w / 2, 62);
    ctx.restore();

    // Subtle RGB glitch slivers across the header
    ctx.fillStyle = 'rgba(34,211,238,0.85)';
    ctx.fillRect(142, 48, 42, 5);
    ctx.fillStyle = 'rgba(244,114,182,0.85)';
    ctx.fillRect(326, 74, 48, 5);

    ctx.font = '900 50px ui-sans-serif, system-ui, -apple-system, sans-serif';
    const tg = ctx.createLinearGradient(w * 0.14, 128, w * 0.86, 176);
    tg.addColorStop(0, '#a5f3fc');
    tg.addColorStop(0.5, '#f0f9ff');
    tg.addColorStop(1, '#f472b6');
    ctx.save();
    ctx.shadowColor = '#67e8f9';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(8,10,18,0.92)';
    ctx.strokeText('UNKNOWN TIER', w / 2, 148);
    ctx.fillStyle = tg;
    ctx.fillText('UNKNOWN TIER', w / 2, 148);
    ctx.restore();

    ctx.font = '800 34px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(8,10,18,0.92)';
    ctx.strokeText(nameLine.toUpperCase(), w / 2, 200);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(nameLine.toUpperCase(), w / 2, 200);
  } else {
    const tierFontSize = tierLine.length >= 9 ? 62 : 70;
    ctx.font = `900 ${tierFontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;

    const tg = ctx.createLinearGradient(w * 0.2, 20, w * 0.8, 108);
    for (const [stop, color] of gradStops) {
      tg.addColorStop(stop, color);
    }

    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10,12,18,0.92)';
    ctx.strokeText(tierLine.toUpperCase(), w / 2, 66);
    ctx.fillStyle = tg;
    ctx.fillText(tierLine.toUpperCase(), w / 2, 66);
    ctx.restore();

    const subSize = nameLine.length >= 16 ? 30 : 34;
    ctx.font = `800 ${subSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(10,12,18,0.92)';
    ctx.strokeText(nameLine.toUpperCase(), w / 2, 128);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(nameLine.toUpperCase(), w / 2, 128);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates radial floor glow texture that pools colored light cleanly on top
 * of each stone pedestal (green for Rare, purple for Epic, gold for Legendary,
 * cyan-magenta for Mythic & Mystery).
 */
export function createPedestalTopGlowTexture(
  innerRgba: string,
  outerRgba: string,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.5, outerRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface GalleryRoomHandle {
  group: THREE.Group;
  setNeonMode: (mode: 'lineup' | 'mystery' | 'tier') => void;
  update: (elapsedTime: number) => void;
  dispose: () => void;
}

/**
 * Builds the sleek dark-tiled architectural showcase bay with recessed ceiling
 * beams, cyan neon strip lights on the left edge, magenta neon strip lights on
 * the right edge, and grounded subtle floor reflections matching BOTH reference
 * images.
 */
export function createAxeGalleryRoom(
  maxAnisotropy: number,
  width = 16.4,
  depth = 8.4,
  height = 5.4,
): GalleryRoomHandle {
  const group = new THREE.Group();
  group.name = 'AxeGalleryShowcaseRoom';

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

  const floorTex = createGalleryTileTextures(maxAnisotropy, 'floor');
  floorTex.map.repeat.set(Math.round(width / 2.2), Math.round(depth / 2.2));
  floorTex.bumpMap.repeat.set(Math.round(width / 2.2), Math.round(depth / 2.2));
  floorTex.roughnessMap.repeat.set(Math.round(width / 2.2), Math.round(depth / 2.2));
  texs.push(floorTex.map, floorTex.bumpMap, floorTex.roughnessMap);

  const wallTex = createGalleryTileTextures(maxAnisotropy, 'wall');
  wallTex.map.repeat.set(Math.round(width / 2.5), Math.round(height / 2.4));
  wallTex.bumpMap.repeat.set(Math.round(width / 2.5), Math.round(height / 2.4));
  wallTex.roughnessMap.repeat.set(Math.round(width / 2.5), Math.round(height / 2.4));
  texs.push(wallTex.map, wallTex.bumpMap, wallTex.roughnessMap);

  const ceilTex = createGalleryTileTextures(maxAnisotropy, 'ceiling');
  ceilTex.map.repeat.set(Math.round(width / 2.4), Math.round(depth / 2.4));
  ceilTex.bumpMap.repeat.set(Math.round(width / 2.4), Math.round(depth / 2.4));
  ceilTex.roughnessMap.repeat.set(Math.round(width / 2.4), Math.round(depth / 2.4));
  texs.push(ceilTex.map, ceilTex.bumpMap, ceilTex.roughnessMap);

  const sideWallTex = createGalleryTileTextures(maxAnisotropy, 'wall');
  sideWallTex.map.repeat.set(Math.round(depth / 2.4), Math.round(height / 2.4));
  sideWallTex.bumpMap.repeat.set(Math.round(depth / 2.4), Math.round(height / 2.4));
  sideWallTex.roughnessMap.repeat.set(Math.round(depth / 2.4), Math.round(height / 2.4));
  texs.push(sideWallTex.map, sideWallTex.bumpMap, sideWallTex.roughnessMap);

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex.map,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.02,
      roughnessMap: floorTex.roughnessMap,
      roughness: 0.58,
      metalness: 0.24,
      envMapIntensity: 0.34,
    }),
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: wallTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.12,
      envMapIntensity: 0.22,
    }),
  );

  const sideWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sideWallTex.map,
      bumpMap: sideWallTex.bumpMap,
      bumpScale: 0.028,
      roughnessMap: sideWallTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.12,
      envMapIntensity: 0.22,
    }),
  );

  const ceilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ceilTex.map,
      bumpMap: ceilTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.92,
      metalness: 0.1,
      envMapIntensity: 0.2,
    }),
  );

  const beamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222936,
      roughness: 0.48,
      metalness: 0.55,
    }),
  );

  const backZ = -depth * 0.44;
  const frontZ = depth * 0.56;
  const floorY = 0.02;

  // Tiled floor extending slightly forward past the plinths
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, depth)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, floorY, (backZ + frontZ) * 0.5);
  floor.receiveShadow = true;
  group.add(floor);

  // Back wall
  const backWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, height)), wallMat);
  backWall.position.set(0, floorY + height * 0.5, backZ);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Side walls
  for (const side of [-1, 1]) {
    const sWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(depth, height)), sideWallMat);
    sWall.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    sWall.position.set(side * (width * 0.5), floorY + height * 0.5, (backZ + frontZ) * 0.5);
    sWall.receiveShadow = true;
    group.add(sWall);
  }

  // Ceiling slab
  const ceil = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width, depth)), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, floorY + height, (backZ + frontZ) * 0.5);
  group.add(ceil);

  // Structural corner columns & baseboard trim framing the gallery bay
  for (const side of [-1, 1]) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, height, 0.52)), beamMat);
    col.position.set(side * (width * 0.5 - 0.16), floorY + height * 0.5, backZ + 0.16);
    group.add(col);

    const upperSideBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.34, depth)), beamMat);
    upperSideBeam.position.set(side * (width * 0.5 - 0.12), floorY + height - 0.17, (backZ + frontZ) * 0.5);
    group.add(upperSideBeam);

    const baseSideTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.22, depth)), beamMat);
    baseSideTrim.position.set(side * (width * 0.5 - 0.1), floorY + 0.11, (backZ + frontZ) * 0.5);
    group.add(baseSideTrim);
  }

  const backHeaderBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.38, 0.44)), beamMat);
  backHeaderBeam.position.set(0, floorY + height - 0.19, backZ + 0.14);
  group.add(backHeaderBeam);

  const backBaseTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.26, 0.3)), beamMat);
  backBaseTrim.position.set(0, floorY + 0.13, backZ + 0.12);
  group.add(backBaseTrim);

  // Neon cyan (left) & magenta (right) recessed LED light tubes matching both reference images!
  const leftNeonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
  const rightNeonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf472b6 }));

  const stripY = floorY + height - 0.34;
  const stripLen = width * 0.32;

  const leftBackStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(stripLen, 0.07, 0.09)), leftNeonMat);
  leftBackStrip.position.set(-width * 0.3, stripY, backZ + 0.35);
  const leftSideStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.07, depth * 0.62)), leftNeonMat);
  leftSideStrip.position.set(-width * 0.5 + 0.3, stripY, backZ + depth * 0.34);

  const rightBackStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(stripLen, 0.07, 0.09)), rightNeonMat);
  rightBackStrip.position.set(width * 0.3, stripY, backZ + 0.35);
  const rightSideStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.07, depth * 0.62)), rightNeonMat);
  rightSideStrip.position.set(width * 0.5 - 0.3, stripY, backZ + depth * 0.34);

  group.add(leftBackStrip, leftSideStrip, rightBackStrip, rightSideStrip);

  // Soft additive wall-wash glow planes directly under the neon strips so they cast believable color spill
  const leftWashTex = createPedestalTopGlowTexture('rgba(34, 211, 238, 0.42)', 'rgba(34, 211, 238, 0.09)');
  const rightWashTex = createPedestalTopGlowTexture('rgba(244, 114, 182, 0.42)', 'rgba(192, 132, 252, 0.09)');
  texs.push(leftWashTex, rightWashTex);

  const leftWash = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(stripLen * 1.35, 2.2)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: leftWashTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  leftWash.position.set(-width * 0.3, stripY - 0.5, backZ + 0.04);

  const rightWash = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(stripLen * 1.35, 2.2)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: rightWashTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  rightWash.position.set(width * 0.3, stripY - 0.5, backZ + 0.04);
  group.add(leftWash, rightWash);

  // Gentle real wall-wash point lights (budget: only 2 unshadowed point lights!)
  const cyanWallLight = new THREE.PointLight(0x38bdf8, 4.4, 15, 1.5);
  cyanWallLight.position.set(-width * 0.28, stripY - 0.65, backZ + 1.8);
  const magentaWallLight = new THREE.PointLight(0xe879f9, 4.4, 15, 1.5);
  magentaWallLight.position.set(width * 0.28, stripY - 0.65, backZ + 1.8);
  group.add(cyanWallLight, magentaWallLight);

  let neonMode: 'lineup' | 'mystery' | 'tier' = 'lineup';

  const setNeonMode = (mode: 'lineup' | 'mystery' | 'tier'): void => {
    neonMode = mode;
    if (mode === 'mystery') {
      cyanWallLight.intensity = 5.6;
      magentaWallLight.intensity = 6.2;
      leftWash.scale.setScalar(1.12);
      rightWash.scale.setScalar(1.12);
    } else {
      cyanWallLight.intensity = 4.4;
      magentaWallLight.intensity = 4.4;
      leftWash.scale.setScalar(1.0);
      rightWash.scale.setScalar(1.0);
    }
  };

  const update = (elapsedTime: number): void => {
    const pulse = 0.92 + Math.sin(elapsedTime * 1.8) * 0.08;
    if (neonMode === 'mystery') {
      leftNeonMat.color.setHex(0x67e8f9).multiplyScalar(pulse);
      rightNeonMat.color.setHex(0xf472b6).multiplyScalar(0.95 + Math.cos(elapsedTime * 2.1) * 0.1);
    } else {
      leftNeonMat.color.setHex(0x67e8f9).multiplyScalar(0.95);
      rightNeonMat.color.setHex(0xf472b6).multiplyScalar(0.95);
    }
  };

  return {
    group,
    setNeonMode,
    update,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
