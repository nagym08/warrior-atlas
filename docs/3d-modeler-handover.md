# 3D Modeler Agent Handover — c. 1217 Great Helm (`warrior-atlas`)

> **Anchor update (Dec 2026):** the project anchor moved from c. 1250 to **c. 1217, an English knight bearing the arms of William Marshal** (Battle of Lincoln). See [design/ui-design-spec.md §7](design/ui-design-spec.md). The helm spec below has been adjusted to the earlier date; a historian still needs to confirm the details.

## 1. Mission & Scope

Build a historically grounded, browser-ready 3D model of an **early 13th-century (c. 1217) English great helm** as the first hero asset for **Interactive Warriors Explorer (`warrior-atlas`)**—an educational React + Three.js / React Three Fiber web experience.

* **Approach:** Build the model reproducibly via **Blender Python (`bpy`)** executed headlessly from the terminal, bake realistic PBR textures, export a clean `.glb`, and **visually verify the exported `.glb`** from multiple angles before finishing.
* **Phase 1 (Current Deliverable):** Standalone **c. 1217 Great Helm** (`eq_great_helm`).
* **Phase 2 (Future — do NOT build unless requested):** Expanding into a 3-layer Head Stack (`eq_great_helm`, `eq_mail_coif`, `eq_arming_cap`, `body_head_bust`) with exploded/inspect locator nodes.

---

## 2. Environment Prerequisite

Verify Blender is installed on macOS before starting:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --version
```

* If Blender is **not** installed, stop immediately and ask the user to install it (`brew install --cask blender`). Do not fabricate an unverified `.glb` without Blender verification.
* Check the installed Blender major/minor version first (e.g., Blender 4.x / 5.x) so `bpy` API calls (such as `Principled BSDF` socket names, `ShaderNodeTexNoise`, Cycles baking settings, and `bpy.ops.export_scene.gltf`) match the exact installed version.

---

## 3. Historical Specification (c. 1210–1225 Great Helm)

Model an authentic early-13th-century English / Anglo-Norman **early flat-topped great helm**, an enclosed cylinder developed from the face-plated helm. Compare it with early Dargen-type surviving helms, seal images of c. 1200–1230, and Matthew Paris's drawing of the Battle of Lincoln (1217). Paris drew a generation later, so treat his image as approximate. Keep it simpler than a mid-century barrel helm: plainer reinforcements, and no rounded or sugarloaf crown.

**Avoid:** Fantasy spikes, exaggerated flared bottoms, late-14th-century conical "sugarloaf" domes, or frog-mouth jousting helms.

### Proportions (Real-World Scale: `1 unit = 1 meter`)
* **Height:** `0.29 – 0.32 m` (29–32 cm)
* **Width (ear-to-ear):** `0.21 – 0.23 m`
* **Depth (front-to-back):** `0.24 – 0.26 m` (slightly oval in top-down plan, with a subtle forward centerline contour/prow rather than a rigid pipe)
* **Plate wall thickness:** `0.0025 – 0.0035 m` (2.5–3.5 mm visual thickness so rims, eye slits, and vents catch realistic specular edge highlights)

### Required Structural Features
1. **Main Barrel Shell:** Forged iron/steel cylinder with subtle ergonomic curvature—slightly tapered/shaped rather than a primitive tube, with a gentle dip at the front chin/neck edge and slight arch over the shoulders/nape.
2. **Crown (Top Plate):** Flat or very gently domed top plate joined cleanly to the barrel rim with a subtle riveted flange/seam.
3. **Ocularia (Eye Slits):** Two crisp horizontal vision slits (`~10–14 mm` tall) with beveled edges (never zero-thickness paper cuts), separated by the central reinforcing nasal bar.
4. **Cruciform Reinforcing Bands:** Raised horizontal brow band + vertical front centerline strip (`~2–3 mm` proud of the main shell), creating the iconic 13th-century reinforced cross face.
5. **Rivets:** Evenly spaced, dome-headed rivets seated flush along the reinforcing bands, crown seam, and side/rear vertical plate seams (zero floating rivets).
6. **Breathing Perforations:** Symmetrical patterns of small circular ventilation holes (or subtle quatrefoil/cross groupings) on the lower left and right faceplates below the eye slits, cleanly piercing the shell without shading distortion.
7. **Finished Interior (Required):** Users can orbit underneath and inspect the helm from 360°. Model a solid, darkened hammered-iron interior wall (no invisible/missing backfaces). Optionally add a simple, understated dark leather interior suspension rim band—keep it clean and historically plausible.

---

## 4. Technical Contract (glTF 2.0 / Three.js / R3F)

The exported `.glb` will be loaded directly into Three.js / React Three Fiber with an HDRI studio environment map.

### Scene Graph, Orientation & Pivot
* **Object Name:** Name the primary interactive mesh (or parent node) **`eq_great_helm`**.
  * *Preferred:* A single clean mesh named `eq_great_helm` with 2–3 material slots (e.g., `mat_forged_steel`, `mat_rivets_brass_or_iron`, `mat_interior_dark_iron` / `mat_leather_lining`). This simplifies raycasting, highlighting, and transform animation in Three.js.
* **Coordinate Convention:** glTF standard **`+Y` up**, **front of helm facing `+Z`** (verify after export—Blender is `+Z` up and `-Y` forward by default before glTF axis conversion).
* **Origin / Pivot:** Set the origin of `eq_great_helm` at its **geometric center of mass `(0, 0, 0)`** so inspection camera orbit and rotation spin cleanly around the helm's center.
* **Clean Transforms:** Apply all modifiers, rotation, and scale (`scale = (1, 1, 1)`) prior to export.

### Geometry & Shading Quality
* **Triangle Budget:** Target **8,000 – 25,000 triangles** (crisp bevels and rounded rivets while remaining fast on mobile GPUs).
* **Normals & Shading:**
  * Verify all normals face outward (no inverted faces on interior or exterior).
  * Use proper smooth shading with **Weighted Normals / sharp edge creases** (or bevels + controlled smoothing angles) so flat iron plates and cut eye-slit edges don't suffer blobby smoothing artifacts.
  * Avoid messy boolean shading glitches around eye slits and breath holes (use clean topology, support loops, or triangulate/weighted-normal cleanup and verify in renders).

### PBR Materials & Texture Baking (Critical)
> **Important:** Blender procedural shader nodes (`Noise`, `Voronoi`, `Bump`, `Ambient Occlusion`, `Bevel`, etc.) **do NOT export to `.glb`**. If left unbaked, the helm will appear flat plastic grey in Three.js.

* **UV Unwrap:** Clean, non-overlapping UVs across all surfaces (with sensible island margins to avoid seam bleed).
* **Bake PBR Texture Maps** (using Cycles bake in headless Blender) and pack them into the `.glb` wired to a standard `Principled BSDF`:
  * **BaseColor** (`sRGB`): Aged forged steel/iron—mid-dark warm metallic grey with subtle forging mottling, slight edge brightening, and darker oxidation near seams/rivets and inside the helm.
  * **Roughness** (`Non-Color`): Realistic hand-forged variation (`~0.28–0.55` on outer steel—satin forged metal, not chrome mirror and not chalky matte; higher roughness `~0.65–0.85` on darkened interior or leather).
  * **Metallic** (`Non-Color`): `~0.85–0.95` on bare steel/rivets; `0.0` on non-metal leather/heavy grime.
  * **Normal** (`Non-Color`, Tangent Space): Subtle hand-hammered iron micro-undulations and fine surface grain.
  * *(Optional)* **Ambient Occlusion:** Bake AO and connect via glTF's `occlusionTexture` (or gently ground rivet/band crevices) so structural layers read clearly.
* **Texture Resolution & File Size Budget:** `1024×1024` or `2048×2048` max. Target `.glb` size **under 5 MB** (ideally 1–3 MB). If `@gltf-transform/cli` is available, optionally produce an optimized variant while preserving `eq_great_helm` node naming.

---

## 5. Mandatory Visual Verification Loop

**Do not hand off an uninspected `.glb`.**

After exporting `great_helm.glb`, write a small verification render script that **re-imports the exported `.glb`** into a fresh empty Blender scene (proving baked textures, orientation, and normals survived glTF export!) with neutral studio lighting, and render **5 PNGs**:

1. `01_front.png` — Straight front (verify `+Z` facing, eye-slit alignment, cross band symmetry, breath-hole spacing)
2. `02_three_quarter.png` — Hero 3/4 view (verify overall historical silhouette, forged metal roughness/highlights, bevels, rivets)
3. `03_side.png` — Left or right profile (verify front-to-back depth, crown join, curvature)
4. `04_back.png` — Rear view (verify seams, rivets, crown rim)
5. `05_underside_interior.png` — Angled view looking into the open bottom (verify solid wall thickness, finished dark interior, zero missing backfaces or floating geometry)

Inspect all 5 images directly. If you spot shading artifacts, unbaked flat materials, z-fighting, boolean tears, floating rivets, or off proportions, fix the `bpy` build script and re-export + re-verify before finishing.

---

## 6. Expected Output Structure

Place all generated deliverables cleanly under `assets/great-helm/`:

```text
assets/great-helm/
├── build_great_helm.py      # Reproducible headless Blender build + bake + GLB export script
├── verify_great_helm.py     # Re-imports great_helm.glb and renders the 5 verification views
├── great_helm.glb           # Final browser-ready GLB asset
├── metadata.json            # Dimensions (m), bbox, triangle count, node names, texture specs, file size
└── renders/
    ├── 01_front.png
    ├── 02_three_quarter.png
    ├── 03_side.png
    ├── 04_back.png
    └── 05_underside_interior.png
```

### Final Handover Report Should Include
* Exact Blender version and command used to regenerate `great_helm.glb`
* Confirmed object name (`eq_great_helm`), axis orientation (`+Y` up, `+Z` front), bounding box in meters, triangle count, texture resolutions, and `.glb` byte size
* Brief summary of historical reconstruction choices (evidence vs. reconstruction notes for the interior lining/rivet layout)
* Links to the 5 verification renders and any known visual caveats to polish later
