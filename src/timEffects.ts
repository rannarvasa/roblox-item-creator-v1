import * as THREE from 'three';

export type StudioEffectId =
  | 'pixel_dissolve_hem'
  | 'bone_cloth_physics'
  | 'exploded_layer_view'
  | 'secondary_pose_motion'
  | 'sculpted_multi_tier_trim'
  | 'second_skin_overlay'
  | 'enchanted_glint_shell'
  | 'animated_pixel_aura'
  | 'weapon_slash_arcs'
  | 'socket_ao_depth'
  | 'expression_spring_boil'
  | 'lantern_ember_flicker'
  | 'ambient_dust_motes';

export interface StudioEffectDef {
  id: StudioEffectId;
  label: string;
  category: 'Edge & Hem FX' | 'Physics & Motion' | 'Layer & Surface' | 'Combat & Aura' | 'Face & Stage';
  origin: string;
  description: string;
  reusableOn: string;
  uiToggleable: boolean;
}

/**
 * Canonical Effects Library for Tim — 3D Minecraft Character Studio.
 * Every visual effect is saved here as a named, reusable capability that can be
 * applied after sculpting a 3D garment/object and painting its 2D surfaces in Paint Studio.
 */
export const STUDIO_EFFECT_CATALOG: ReadonlyArray<StudioEffectDef> = [
  {
    id: 'pixel_dissolve_hem',
    label: 'Pixel Dissolve Hem',
    category: 'Edge & Hem FX',
    origin: 'Saved from Helmet/Bandana tail effect',
    description:
      'Turns the bottom edge of any garment into a root-solid -> tip-pixelated fading hem that sheds tiny rotating pixel cubes until gone.',
    reusableOn: 'Monarch coat bottom, helmet tail, tabards, cape banner, scarf tails',
    uiToggleable: true,
  },
  {
    id: 'bone_cloth_physics',
    label: 'Bone Cloth Physics',
    category: 'Physics & Motion',
    origin: 'src/timClothPhysics.ts',
    description:
      'Multi-bone damped spring chains pinned at the root with thigh/knee collision push-out, breeze lag, and interactive flick impulse.',
    reusableOn: 'Coat tails, tabards, hip pennants, shoulder ribbons, helmet tail',
    uiToggleable: true,
  },
  {
    id: 'exploded_layer_view',
    label: 'Exploded Layer Separation',
    category: 'Layer & Surface',
    origin: 'registerExplodable(...) default 7%',
    description:
      'Offsets Base Core, Layer 1 inner clothes, Layer 2 armor/coat, Layer 3 overlays, accessories, and hair along readable outward vectors.',
    reusableOn: 'All armor sets, coats, helmets, hair, daggers, and held gear',
    uiToggleable: true,
  },
  {
    id: 'secondary_pose_motion',
    label: 'Secondary Pose Motion',
    category: 'Physics & Motion',
    origin: 'State-reactive child pivots',
    description:
      'Drives collar flare, hinged visor snap in Fight, fluttering helmet plume, breathing chest filigree, and spring-damped hair fringe.',
    reusableOn: 'Collar, visor, plume, wings, fringe, tassets, cheek wings',
    uiToggleable: false,
  },
  {
    id: 'sculpted_multi_tier_trim',
    label: '3-Tier Sculpted Trim',
    category: 'Layer & Surface',
    origin: 'RoundedBoxGeometry + createThickLame',
    description:
      'Builds thickness variation from heavy forged cores (0.42–0.58 px), angled beveled lames (0.14–0.42 px), and crisp fine ornaments.',
    reusableOn: 'Pauldrons, cuirass, greaves, bracers, helmets, belt hardware',
    uiToggleable: false,
  },
  {
    id: 'second_skin_overlay',
    label: 'Second-Skin Relief Shell',
    category: 'Layer & Surface',
    origin: '6-face +0.09–0.13 px depthWrite: false shells',
    description:
      'Hugs base meshes with crisp translucent relief overlays (straps, runes, rivets, armor trim) that separate cleanly in Exploded View.',
    reusableOn: 'Torso, arms, legs, helmet dome, coat runes',
    uiToggleable: true,
  },
  {
    id: 'enchanted_glint_shell',
    label: 'Enchanted Glint Shimmer',
    category: 'Layer & Surface',
    origin: 'Scrolling additive glintTex shells',
    description:
      'Wraps armor plates, helmet dome, and coat panels with a soft animated diagonal enchantment sheen and boosted rune glow.',
    reusableOn: 'Knight armor, Solo Monarch coat, pauldrons, greaves, helmet',
    uiToggleable: true,
  },
  {
    id: 'animated_pixel_aura',
    label: 'Animated Pixel Aura',
    category: 'Combat & Aura',
    origin: '48-cube zero-allocation aura pool',
    description:
      'Blends dark shadow-smoke cubes with additive glowing violet/frost embers that rise around the silhouette and accelerate in Run/Jump/Fight.',
    reusableOn: 'Solo Leveling armor, shadow forms, boss presets',
    uiToggleable: true,
  },
  {
    id: 'weapon_slash_arcs',
    label: 'Weapon Slash Arcs',
    category: 'Combat & Aura',
    origin: 'Additive RingGeometry crescent trails',
    description:
      'Spawns glowing dual crescent arcs (violet & icy-blue) synced to Fight animation strike timing.',
    reusableOn: 'Knight Killer, Baruka’s Dagger, future enchanted blades',
    uiToggleable: false,
  },
  {
    id: 'socket_ao_depth',
    label: 'Beveled Eye Socket AO',
    category: 'Face & Stage',
    origin: 'Carved headCoreGroup + socketAo inner walls',
    description:
      'Frames tall recessed gradient eyes with stepped beveled socket rims and painted inner ambient-occlusion shading.',
    reusableOn: 'Base head rigs & custom character portraits',
    uiToggleable: false,
  },
  {
    id: 'expression_spring_boil',
    label: 'Living Face & 12 fps Boil',
    category: 'Face & Stage',
    origin: 'Independent L/R springs + pointer gaze',
    description:
      'Drives mouse-tracking iris gaze, independent L/R 3D brow springs, blink/wink shutters, face boops, and stop-motion line boil.',
    reusableOn: 'Character head and eyebrow layers',
    uiToggleable: false,
  },
  {
    id: 'lantern_ember_flicker',
    label: 'Lantern Ember Flicker',
    category: 'Face & Stage',
    origin: 'PointLight + crossed flame sheets',
    description:
      'Dual-frequency warm flicker modulating lantern point light intensity and glowing flame alpha planes.',
    reusableOn: 'Held lantern, torches, camp props',
    uiToggleable: false,
  },
  {
    id: 'ambient_dust_motes',
    label: 'Ambient Studio Dust',
    category: 'Face & Stage',
    origin: 'Stage particle field in main.ts',
    description:
      'Slow drifting atmospheric dust motes giving subtle spatial depth behind the hero silhouette.',
    reusableOn: 'Studio backdrop & showcase turntables',
    uiToggleable: false,
  },
];

export const SOLO_COAT_HEM_EFFECT_COLORS = [
  0x222532,
  0x363b4e,
  0x6d28d9,
  0xa855f7,
  0xe9d5ff,
] as const;

export interface PixelDropParticle {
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
}

export interface PixelDissolveDropPool {
  group: THREE.Group;
  spawn: (opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    maxLife: number;
    rx?: number;
    ry?: number;
  }) => void;
  update: (dt: number, gravity?: number) => void;
  clear: () => void;
  setVisible: (visible: boolean) => void;
}

/**
 * Reusable zero-allocation falling pixel-drop effect extracted from the
 * Bandana / Knight Helmet dissolving tail. Attach its `group` to the character
 * root so shed pixels drift naturally behind moving cloth hems.
 */
export function createPixelDissolveDropPool(opts: {
  name: string;
  parent: THREE.Object3D;
  colors: ReadonlyArray<number>;
  count: number;
  cubeSize: number;
  renderOrder?: number;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
  trackMat: <T extends THREE.Material>(mat: T) => T;
}): PixelDissolveDropPool {
  const { name, parent, colors, count, cubeSize, renderOrder = 11, trackGeo, trackMat } = opts;
  const group = new THREE.Group();
  group.name = name;
  parent.add(group);

  const geo = trackGeo(new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize));
  const pool: PixelDropParticle[] = [];
  for (let i = 0; i < count; i++) {
    const col = colors[i % colors.length];
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = renderOrder;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.raycast = () => {};
    group.add(mesh);
    pool.push({
      mesh,
      mat,
      active: false,
      life: 0,
      maxLife: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      baseScale: 0.72 + (i % 5) * 0.14,
    });
  }

  let nextIdx = 0;

  return {
    group,
    spawn: ({ x, y, z, vx, vy, vz, maxLife, rx, ry }) => {
      const p = pool[nextIdx];
      nextIdx = (nextIdx + 1) % pool.length;
      p.active = true;
      p.life = 0;
      p.maxLife = Math.max(0.1, maxLife);
      p.mesh.position.set(x, y, z);
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.rx = rx ?? (Math.random() - 0.5) * 4.5;
      p.ry = ry ?? (Math.random() - 0.5) * 4.5;
      p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      p.mesh.scale.setScalar(p.baseScale);
      p.mat.opacity = 0.94;
      p.mesh.visible = true;
    },
    update: (dt: number, gravity = 0.72) => {
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += dt;
        const t = p.life / p.maxLife;
        if (t >= 1 || p.mesh.position.y <= 0.02) {
          p.active = false;
          p.mat.opacity = 0;
          p.mesh.visible = false;
          continue;
        }
        p.vy -= gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
        const fade = (1 - t) * (1 - t);
        p.mat.opacity = 0.94 * fade;
        p.mesh.scale.setScalar(Math.max(0.05, p.baseScale * (1 - t * 0.72)));
      }
    },
    clear: () => {
      for (const p of pool) {
        p.active = false;
        p.mat.opacity = 0;
        p.mesh.visible = false;
      }
    },
    setVisible: (visible: boolean) => {
      group.visible = visible;
      if (!visible) {
        for (const p of pool) {
          p.active = false;
          p.mat.opacity = 0;
          p.mesh.visible = false;
        }
      }
    },
  };
}
