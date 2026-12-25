---
name: tim-studio-designer
description: Technical art and character design skill for Tim — 3D Minecraft Character Studio (pure Three.js + TypeScript + Vite). Enforces the mandatory 3-phase pipeline (3D object/garment mesh first -> 2D surface painting in Paint Studio -> reusable Effects Library stack including Pixel Dissolve Hem saved from Bandana/Helmet tail, Bone Cloth Physics, Exploded Layer View, Secondary Motion, 3-Tier Trim, 2nd Skin, Enchanted Glint, Pixel Aura & Slash Arcs), canonical voxel proportions, Studio MCP tools, and software-WebGL visual QA verification.
---

# Tim Studio Designer Skill

Use this skill whenever designing, upgrading, or auditing characters, skins, armor sets, headgear, props, cloth layers, facial rigs, lighting, or Studio MCP tools inside **Tim — 3D Minecraft Character Studio**.

## 1. Non-Negotiable Architecture & Corrected 3-Phase Item Pipeline

### Mandatory 3-Phase Standard (Every Item Created From Now On)

**Every clothing piece, armor set, headgear, prop, or cosmetic follows this exact order:**

1. **Phase 1 — Build the 3D Object / Garment Mesh FIRST**:
   - Sculpt the true multi-part voxel silhouette first (e.g., flared A-line coat, sleeves, high stand-up collar, belt, hip pockets, pauldrons, helmet dome, boots) using canonical `PX = 1/16` scale, `RoundedBoxGeometry`, and `createThickLame`.
   - Use **3-tier thickness variation**: forged core (`0.42–0.58 px`), angled beveled lames/trims (`0.14–0.42 px`), and crisp fine ornaments (buckles, rivets, straps, gems, crests).
   - Never jump straight to loose stickers before the 3D silhouette stands cleanly on its own from Front, 3/4, Side, and Back.
2. **Phase 2 — Paint Its 2D Surfaces in Paint Studio**:
   - Open the 3D object's **2D paintable surface texture(s)** (front coat, back emblem panel, sleeve cuffs, visor cel, eyebrow layer, hair fringe) inside the in-app **Paint Studio**.
   - Paint pixel-art detail directly onto the 2D surface — **crisp 1px dark seam outlines, beveled highlight edges, trim stripes, sigils, and shading** (so dark materials never crush into flat plastic black).
   - Every Paint Studio asset supports presets, interactive `Brush` / `Eraser` / `Copy Prev` / `Clear Cel` / `Reset`, onion-skin previous frame, `>= 4` animated cels (when animated), FPS/Play-Pause controls, curated palette swatches, and **live 3D sync onto the object**.
3. **Phase 3 — Apply Modular Effects from the Saved Effects Library (`/src/timEffects.ts`)**:
   - Effects are **NOT hardcoded to one item** (for example, the Bandana/Helmet tail dissolving pixels are saved as a reusable effect, **`pixel_dissolve_hem`**, that the UI can toggle onto ANY garment's bottom edge — like the Monarch Coat hem!).
   - Stack effects cleanly on top of the painted 3D object:

### Saved Effects Library (`STUDIO_EFFECT_CATALOG` in `/src/timEffects.ts`)

| Effect ID | Name | Category | Origin / Notes | UI Toggleable |
| --- | --- | --- | --- | --- |
| `pixel_dissolve_hem` | **Pixel Dissolve Hem** *(Bandana Tail Effect)* | Edge & Hem FX | Root-solid → pixelated dissolving bottom hem + `createPixelDissolveDropPool` falling cubes that fade until gone | Yes (`Effect: Pixel Dissolve Hem`) |
| `bone_cloth_physics` | **Bone Cloth Physics** | Physics & Motion | Pure multi-bone spring chains (`src/timClothPhysics.ts`), root-pinned, limb/head collision push-out, breeze lag & flick impulse | Yes (`Show Bones`, `Flick Cloth`, `Breeze`) |
| `exploded_layer_view` | **Exploded Layer Separation** | Layer & Surface | Separates Base Core → Layer 1 → Layer 2 → Layer 3 overlays via `registerExplodable(...)` (default `7%` / `0.07`) | Yes (`Exploded Layer View`) |
| `secondary_pose_motion` | **Secondary Pose Motion** | Physics & Motion | State-reactive collar flare, Fight visor snap, plume flutter, breathing filigree, spring hair fringe | Auto (pose-reactive) |
| `sculpted_multi_tier_trim` | **3-Tier Sculpted Trim** | Layer & Surface | Thick core + beveled angled lames + floating fine hardware | Built into geometry |
| `second_skin_overlay` | **Second-Skin Relief Shell** | Layer & Surface | Snug `+0.09–0.13 px` 6-face translucent overlay (`depthWrite: false`) | Yes (`2nd Skin`) |
| `enchanted_glint_shell` | **Enchanted Glint Shimmer** | Layer & Surface | Scrolling additive diagonal `glintTex` sheen hugging plates & boosting rune glow | Yes (`Enchanted`) |
| `animated_pixel_aura` | **Animated Pixel Aura** | Combat & Aura | 48-cube zero-allocation pool blending dark shadow smoke + additive violet/frost embers | Yes (`Armor` / Solo mode) |
| `weapon_slash_arcs` | **Weapon Slash Arcs** | Combat & Aura | Dual additive `RingGeometry` crescent arcs synced to `fight` animation | Auto (`fight` pose) |
| `socket_ao_depth` | **Beveled Eye Socket AO** | Face & Stage | Carved stepped eye cavities with painted ambient-occlusion inner walls | Built into head core |
| `expression_spring_boil` | **Living Face & 12 fps Boil** | Face & Stage | Pointer-tracking iris gaze, independent L/R 3D brow springs, blink/wink shutters, line boil | Auto / boop |
| `lantern_ember_flicker` | **Lantern Ember Flicker** | Face & Stage | Dual-frequency oscillating `PointLight` + glowing crossed flame planes | Auto (lantern held) |
| `ambient_dust_motes` | **Ambient Studio Dust** | Face & Stage | Drifting warm atmospheric particles across stage backdrop | Auto |

### Showcase Fidelity Checklist (Matching Concept Turnaround Sheets)

When reproducing a voxel turnaround sheet (like the **Monarch Coat Showcase**), verify all 6 items:
- **Painted Pixel Bevel & Ink Outlines**: 3D PBR alone looks flat — always paint subtle `1 px` dark seam outlines and lighter slate bevel highlights around lapels, collars, pockets, cuffs, and hems.
- **Matte Value Separation**: Lift near-black coats into readable cool slate-charcoal (`#252936`–`#3a3f52`) so silhouette pleats read clearly under rim lighting.
- **Exact Skirt Silhouette**: Long trench coats flare outward in an **A-line voxel skirt** with a clean front split and vertical back pleats — never hang flat vertical sheets alone (apply `pixel_dissolve_hem` only when the dissolving-pixel effect is toggled ON).
- **Hardware Accuracy**: Match exact strap count & orientation (e.g., twin horizontal chest buckle straps vs X-crossed straps), buckle shape (plain silver rectangular waist buckle vs glowing gem buckle), hip side-flap cargo pockets, and sleeve cuff bands.
- **High-Res Emblem Panel**: Paint intricate back emblems onto a crisp full back-panel texture (`24×24` or larger) rather than floating a small loose sticker.
- **Optional Showcase Stand**: Support clean `FRONT`, `3/4 FRONT`, `SIDE`, `BACK`, and `3/4 BACK` inspection framing.

### Stack & Runtime Constraints

- **Stack**: Pure Three.js (`RoundedBoxGeometry`, `OrbitControls`, `RoomEnvironment`) + TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`) + Vite + vanilla DOM/CSS.
- **Zero External Assets**: Every mesh, pixel-art `CanvasTexture`, contact shadow, material, animation curve, expression, and UI control is generated 100% procedurally in code. Never import React, Tailwind, GLTF/GLB, HDRI, or external PNG/JPG/font files.
- **Canonical Scale**: `PX = 1 / 16`. Full standing character height is `32 * PX = 2.0` world units with boot/sabaton soles flush at `y = 0` (`hipsPivot` rests at `y = 12 * PX`).
- **Performance & Software-WebGL Rules**:
  - Keep `pixelRatio = 1`, `antialias = false`, `shadowMap.enabled = false`, and `controls.enableDamping = false` when `detectSoftwareWebGL()` returns true.
  - Pace software-WebGL loops with `gl.fenceSync` + `afterDraw(tick)` so headless Chromium stays responsive.
  - Never place CSS `backdrop-filter` over the WebGL canvas.

## 2. Canonical Layered Silhouette & Clearance Budget

All new outfits must preserve Tim's **combined multi-layer aesthetic** — sculpted 3D voxels paired with thin floating pixelated fabric accents across **both** Knight and Explorer modes:

| Layer Tier | Example Elements | Clearance Rule |
| --- | --- | --- |
| **Base Core** | Head (`8×8×8 px`), Torso (`8×12×4 px`), Limbs (`4×12×4 px`) | Anchor everything to canonical block joints |
| **Underlayer** | Chainmail (Knight) / Woven Shirt & Pants (Explorer) | Dark contrasting value so floating plates pop |
| **Whole-Body 6-Face 2nd Skin + Main-Body Print** | `BodySecondSkinBundle` (`showSkinLayer`, inspectable `'skin_overlay'`) renders BOTH snug `+0.09–0.13 px` 2nd-skin relief overlays AND opaque 6-face main-body textures directly printed onto `torsoMesh`, `upperArm`, `forearm`, `thigh`, and `shin`! When **Knight Armor (`isKnight && showArmor`)** is worn, forged steel & gold armor under-plating, riveted cuirass framing, bracers, and cuisses are automatically printed onto the main body & 2nd skin itself. | Proud `+0.09–0.13 px` overlay (`depthWrite: false`, decoupled from `fabricOpacity`) + opaque main-body 6-face materials; sleek jaw/cheek perimeter (no blocky side ears) |
| **Cube Hair & Steampunk Pompadour** | Copper-auburn cube-printed hair (`HeadCubeTextureBundle`: asymmetrical diagonal swept hairline + sunlit golden streak, tapered sideburns, nape fade) + snug `+0.36 px` hat-layer shell + **raised 3D swept pompadour crest slab** (`crestSwept`) + **chunky stepped back-crown tousled tufts** (`backTuft`) + soft brow-clearing spring tips; Explorer jacket, **3-tier pleated scarf**, crisp **pointed V-kerchief collar** | Raised `+0.55 px` pompadour crest clears brow/eyes cleanly; chunky stepped back tufts replace single vertical antenna; crown crest & back tufts auto-tuck under Bandana/Beanie |
| **Knight Armor** | **3-Tier Varied-Thickness Cascading Armor**: forged steel core slabs (`0.42–0.58 px`), angled shingled scale lames (`0.14–0.42 px`, tilted `8°–22°`) with beveled 3D sides via `createThickLame`, and wafer-thin floating filigree/crest/wing-vane fins (`filigreePlastron`, `backWingFin`, collar chevrons, winged elbow couters & knee poleyns) + **printed body armor under-trim** | Crisp `NearestFilter` `alphaTest: 0.42` `depthWrite: true`; keep bareheaded; live cyan gem/rune pulse (`0.16` base, `0.56+` Enchanted); auto-tuck jacket/scarf; wearing armor prints armored under-trim onto torso & limbs |
| **Held Items & Headgear** | **Animated Knight Helmet** (replaces legacy Bandana as part of Knight Armor: steel dome + gilded dorsal crest + live Paint-Studio 4-frame animated hinged visor + ear cheekguard wings + spring-fluttering crimson/gold plume + enchanted glint), Beanie cuff & crossed pom-pom fins, Headphones pulsing rings, Goggles double-layer glint lenses, 3-layer Sword/Pickaxe + aura, Lantern cage + flame, Banner Cape, Slim Backpack | Helmet/Beanie sit cleanly over tucked crown tufts; visor opens gently in Idle/Talk and snaps down boldly in `fight` mode; primary bangs peek neatly beneath the brow rim |
| **Thin Pixel Cloth** | Front/back tabards, hip pennant flaps, shoulder ribbons, **crisp pointed V-kerchief collar** (`20×8`, `solidUntil: 0.74`), scalloped hair wisps | Offset clear of outermost armor ridge (`+0.08–0.12 px`); root-solid → tip-blurred |

### 2.1 Varied-Thickness Tiered Armor & Cascading Hair Standard (Build 7)

Never build armor plates as uniform flat paper stickers or monolithic blocks. Every armor region uses **three distinct physical thickness tiers** (built via `createThickLame` + `PlaneGeometry` alpha-cutouts) so side and 3/4 silhouettes read like layered forged plate:

1. **Tier 1 — Heavy Forged Core (`0.42–0.58 * PX` thick)**: Solid beveled `RoundedBoxGeometry` backing core with `castShadow = true` anchoring silhouette depth (gorget lower collar, cuirass front/back cores, top pauldron tier, ankle cuff flange).
2. **Tier 2 — Cascading Angled Scale Lames (`0.14–0.42 * PX` thick)**: Overlapping scalloped plates stepping thickness **thick → mid → thin** from top to bottom and tilting outward (`-0.07` to `-0.36 rad`) so specular rim light catches each beveled lip:
   - **Pauldrons**: 4-tier feather scales (`0.42 → 0.30 → 0.22 → 0.14 px`) + raised gold crest blade.
   - **Cuirass & Back**: 3 cascading chest lames (`0.38 → 0.28 → 0.18 px`), 3 spine lames (`0.36 → 0.26 → 0.18 px`), and 3 flank rib scales (`0.32 → 0.24 → 0.16 px`).
   - **Waist Tassets**: 4× 3-tier shingled skirts (`0.40 → 0.28 → 0.16 px`) with hinged `lowerPivot` lag.
   - **Vambraces & Greaves**: 2 overlapping forearm cuff lames (`0.34 → 0.22 px`) + ridge blade; 3 cascading shin lames (`0.38 → 0.28 → 0.18 px`) + winged diamond knee poleyn.
3. **Tier 3 — Wafer-Thin Floating Filigree & Wing Vanes (`0.14–0.32 * PX` proud)**: Alpha-cutout `PlaneGeometry` ornaments (`castShadow = false`) hovering proud of cores: ornate `filigreePlastron` chest crest, floating `gorgetClasp`, twin splayed `backWingFin` vanes, collarbone chevron fins, and winged elbow couters.

**Live Secondary Armor Animation Rules**:
- Animate **child meshes/pivots** inside explodable groups — never mutate a `registerExplodable` root's `.position` directly.
- Drive gentle breathing hover on `filigreePlastron`, `gorgetClasp`, and `chestLames`; dynamic breeze/run flap on `backWingLPivot`/`backWingRPivot`; swing-reactive flare on `pauldronInnerPivot` & `elbowCopPivot`; staggered ripple lag on tasset `lowerPivot`s; and continuous subtle cyan rune/gem `emissiveIntensity` pulse (stronger when Enchanted is ON).

**Steampunk Swept Hair + Snug MC 2nd-Layer & Bandana Rules (Build 11)**:
- **Per-Face Head Cube Hair (`HeadCubeTextureBundle`)**: Print asymmetrical diagonal swept copper hair + golden highlight streak, jagged brow hairline (`browHairRows` staying strictly above the 3D eyebrows), tapered sideburns, and nape lock taper directly onto the 6 world-UV-projected faces of `headCoreGroup`.
- **Snug `+0.36 px` Hat-Layer + Sculpted Pompadour Crest & Back Tufts**: Wrap the head cube with a crisp hat-layer cutout shell (`hatTop`, `hatBack`, `hatSideL`, `hatSideR`, `hatFrontRim` at `+0.36 * PX`), add the raised stepped **swept pompadour crest** (`crestLowerMesh` + `crestPeakMesh`, `+0.55 * PX` proud above front-right crown), chunky stepped **back-crown tousled tufts** (`backTuftMain` + `backTuftSub` at `z = -4.22 * PX`), and lightweight forehead-clearing spring tips (`bangCenter/Left/Right`, `sideLockL/R`, `napePivot`, `flyawayL/R`).
- **Animated Knight Helmet Standard (Replaces Legacy Bandana)**: Design the helmet visor/browplate first in **Paint Studio** (`16×10`, 4 animated frames, presets: `Knight Greathelm`, `Gilded Crown`, `Paladin Visor`, `Steampunk Brass`). Mount the live animated cel texture onto the hinged `visorPivot` of the 3D steel dome (`helmetDome`), add a raised gilded central crest (`helmetCrest`), twin flared cheekguard wings, Enchanted glint shimmer shells, and a fluttering layered crimson/gold plume (`helmetPlumePivot`). Visor subtly raises in relaxed states (`idle`/`talk`/`wave`) and snaps low during `fight`. Auto-tuck crown hat-top/tufts/flyaways underneath while bangs peek neatly below the brow rim.

### Verified Armor/Cloth Z-Clearance Offsets (Knight vs Explorer)

- **Front collar fringe**: Knight `y = 10.9 * PX, z = 3.44 * PX` (clears breastplate front sheets + filigree plastron at `3.22 * PX`); Explorer `y = 10.65 * PX, z = 2.38 * PX`.
- **Back collar fringe**: Knight `y = 10.9 * PX, z = -3.34 * PX` (clears back cuirass sheets); Explorer `y = 10.65 * PX, z = -2.35 * PX`.
- **Front / Back waist tabards**: Knight `z = ±3.16 * PX`; Explorer `z = ±2.52 * PX`.
- **Hip pennant flaps**: Knight `x = ±4.68 * PX`; Explorer `x = ±4.22 * PX`.
- **Shoulder ribbons**: `x = ±2.9 * PX, y = 11.45 * PX, z = -3.26 * PX` (auto-hidden when `backGear !== 'none'`).
- **Elbow couters**: Centered flush on back of forearm vambraces at `(0, -0.32 * PX, -2.46 * PX)` with articulated winged blade tracking `elbowRotX`.

## 3. Color Space & Root-to-Tip Blurred Fabric Standard

1. **Always tag color/albedo pixel textures as `THREE.SRGBColorSpace`** (`isColor = true`). Only bump/roughness maps use `THREE.NoColorSpace`.
2. **Root-Solid → Tip-Blurred Gradient (`buildRootToTipBlurredTexture`)**:
   - Never apply flat uniform opacity across hanging cloth.
   - Upsample crisp pixel art `4×` with `imageSmoothingEnabled = false` so the **root rows remain razor-sharp chunky Minecraft pixels at `1.0` alpha**.
   - Smoothstep toward the bottom frayed hem (`solidUntil` `0.22–0.36` on flowing cloth tabards/ribbons; `0.68–0.78` with `blurR: 1–2` on short kerchief collars, scarf/bandana tails, and primary hair locks so small shapes never smear into blurry rectangles).
   - Use `transparent: true`, `alphaTest: 0.01`, `depthWrite: false`, `side: THREE.DoubleSide`, `renderOrder: 6` so blurred hems blend seamlessly over greaves/legs with zero cutout halos.
   - Multiply cleanly by the live user sliders: **Fabric Opacity** (`fabricOpacity`, default `0.94`) and **Tip Blur Fade** (`tipBlurFade`, default `0.85`).
3. **Palette Pairing**:
   - **Knight**: Royal navy cloth `#354B6B`, crimson accent `#C9543D`, gilded gold trim `#D4AF37`, steel `#99AAB5 / #E0F8FF / #556068`.
   - **Explorer (Classic / Forest / Nether)**: Derive cloth palette automatically from `[theme.capeBase, theme.scarfBase, theme.capeTrim]` so every theme stays cohesive.

## 4. Multi-Bone Cloth Physics & Limb Collision

Implement pure physics in `/src/timClothPhysics.ts` (zero Three.js imports) and unit-test with `node:test`.

- **Bone Counts by Garment Type**:
  - Front & Back tabards: `3` bones each (`5×10` mesh grid).
  - Side hip pennant flaps: `2` bones each (`4×8` mesh grid).
  - Shoulder pennant ribbons: `3` bones each (`3×8` mesh grid).
- **Root Pinning Guarantee**: `sampleChainPoint(chain, 0)` MUST always return exact `{ x: 0, y: 0, z: 0 }`.
- **Rotation & Collision Conventions**:
  - In Three.js leg rigs, **negative `leg.rotation.x`** swings forward (`+Z`) into the front tabard; **positive `leg.rotation.x`** swings backward (`-Z`) into the back tabard.
  - Sample distal end of each bone segment (`(i + 1.0) * segLength`) against the advancing thigh/knee surface so blocky thighs never poke through the cloth during `run`.
  - Apply hard push-out with kick velocity transfer (`velsX = max(velsX, pen * 10.5)`) and decay `hitStrength` for bone-debug telemetry (cyan `0x56d4ff` idle → amber on hit).
- **Skinning Sign**: Front & rotated hip flaps (`±PI/2`) bend along local `+Z`; back & shoulder ribbons bend along local `-Z`.
- **Interactivity**: Wire clicking `fabric_drape` and the **Flick Cloth** button / `impulse_fabric` MCP tool to inject tip-biased angular impulse.

## 5. Steampunk Figura Mouthless Face, Recessed Eyes & 3D Brow Layer Standard

Tim's face uses the iconic **[MC] Figura Steampunk Man** expression — **zero mouth**, **tall recessed gradient eyes**, and a **separate raised 3D dark espresso eyebrow block layer**:

- **Carved `headCoreGroup` & Tall Inward Beveled Eye Sockets**:
  - Split the head into `skullBackCore` (`z = -4.0..+3.32 * PX`) and carved front slabs (`foreheadSlab`, `chinSlab`, `bridgeSlab`, `templeSlabL`, `templeSlabR`) leaving tall `2.08 × 2.40 px` eye openings centered at `(±2.02 * PX, 2.95 * PX)`.
  - Project exact world pixel-grid UVs (`applyHeadCubeWorldUvs`) across every carved slab so skin tones and asymmetrical swept hairline join seamlessly.
  - Line each opening with a 2-step inward beveled socket rim (`z = 3.89 * PX`) + AO inner walls (`socketAo` texture spanning `z = 3.48–3.84 * PX`) for genuine curved-inward eye cavity depth.
- **Tall Recessed `2×3` Figura Eye Rig** (per eye, inspectable as `'eyes'`, anchored inside socket at `(±2.02 * PX, 2.95 * PX, 3.44 * PX)`):
  - Back shade → ice-white outer sclera (`eyeSclera` texture, mirrored cleanly via `scale.x = sideX` + `DoubleSide`) → vertical-gradient amber/jewel inner iris (`eyeIris` texture shifted toward bridge `-sideX * 0.24 * PX`, plus live pointer-tracking `catchlightSpark`) → animated eyelid skin shutter & `lashInk` bar (`±1.13 * PX` bounds) driven by blink/wink curves and `12 fps` micro-boil.
- **Separate Raised 3D Espresso Eyebrow Block Layer** (per brow, inspectable as `'eyebrows'`):
  - Thick `roundedBox(2.16 * PX, 0.62 * PX, 0.28 * PX)` dark espresso layer (`browLayer` texture, `castShadow = true`) proud on `z = 4.16 * PX` above `y = 4.64..4.78 * PX` with subtle resting asymmetry and **independent L/R second-order springs** (`browLY`, `browRY`, `browLRot`, `browRRot`).
- **Mouthless Clean Lower Face & Interactive Subtle Bridge** (inspectable as `'nose'`):
  - **Zero mouth meshes** (`mouthGroup` completely removed); keep clean warm lower face + outer lower-cheek blush (`y = 1.48 * PX, x = ±2.9 * PX`) and soft flush nose bridge (`y = 2.20 * PX, z = 4.006 * PX`) for `boop_face('nose')`.
- **Live Pointer Gaze**: Normalize cursor position across `#scene-canvas` into `tim.setLookTarget(nx, ny, true)` on `pointermove`, resetting to `false` on `pointerleave`.

## 6. Studio MCP Control Surface (`window.__TIM_MCP__`)

When adding new visual or interactive capabilities, expose them symmetrically across:
1. **Studio HUD** (`/index.html` + `/src/main.ts`)
2. **Inspectable Parts** (`INSPECTABLE_PARTS` in `/src/timTypes.ts` + `tagInspectable` in `/src/createTimCharacter.ts`)
3. **Studio MCP Tool Catalog** (`/src/timMcp.ts`) with strict runtime schema validation and unit tests in `/src/timMcp.test.ts`

Core tool groups:
- Inspection & State: `get_rig_state`, `list_tools`, `inspect_part`, `reset_studio`
- Outfit & Layers: `set_outfit`, `set_armor_options`, `set_layer_visibility`, `set_exploded_view`
- Cloth & Bones: `set_fabric_options` (`visible`, `opacity`, `tipBlurFade`), `impulse_fabric`, `set_debug_bones`
- Character Performance: `set_animation`, `set_expression`, `boop_face`, `set_physics`, `set_camera`

## 7. Design & Visual QA Checklist

Before finishing any studio update:
1. Run pure unit tests: `npx --yes tsx --test src/timRigMath.test.ts src/timMcp.test.ts src/timClothPhysics.test.ts`.
2. Co-execute `compile_applet` and `lint_applet` (`tsc --noEmit` must pass cleanly).
3. Restart dev server (`restart_dev_server`) and capture `1440×900` headless Chromium screenshots in `.playwright-cli/` with zero console errors:
   - **Steampunk Face & Hair Portrait**: verifies zero mouth, separate raised 3D dark espresso eyebrows, tall recessed `2×3` ice-white + amber gradient eyes, copper-gold diagonal swept pompadour crest, and chunky stepped back-crown tufts.
   - **Main-Body-Printed + Armor-Integrated 2nd Skin**: verifies 2nd-skin designs printed directly onto core body meshes AND forged armor under-plating printed onto torso & limbs when Armor is worn (tested both assembled and Exploded).
   - **Knight Hero & Side/Back Silhouette**: verifies 3-tier varied-thickness armor nesting cleanly over printed/2nd-skin body with zero z-fighting, plus clean side/back hair & armor framing.
4. Visually inspect every screenshot with `view_file` and fix any clipping, washout, z-fighting, or framing defect before replying.
