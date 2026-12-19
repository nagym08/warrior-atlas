# UI Skeleton Agent Handover — Interactive Warriors Explorer (`warrior-atlas`)

## 1. Mission & Scope

Scaffold the **React + TypeScript + Vite** frontend application and build the **complete interactive UI skeleton** implementing [design/ui-design-spec.md](design/ui-design-spec.md) and matching the visual companion in [design/mockups/index.html](design/mockups/index.html).

Your job is to deliver a **working, accessible, data-driven UI shell, state machine, design token system, and cleanly typed 3D viewport boundary** so a follow-up **3D Scene Engineer** agent can drop in the full Three.js / React Three Fiber studio lighting, `setViewOffset` camera choreography, and outline shaders without rewriting UI or state code.

### In Scope (Deliver Now)
1. **Project scaffold:** Vite + React 18/19 + TypeScript + `pnpm` setup at repository root, plus a root `.gitignore` (ignoring `node_modules/`, `dist/`, `.DS_Store`, `assets/great-helm/.cache/`).
2. **Design tokens & typography:** Full **"Warm Stone Studio"** CSS token system (`tokens.css`, `global.css`, `Source Serif 4` + `Inter`, motion tokens, `prefers-reduced-motion`, focus halo rules).
3. **Generic Warrior schema & sample dataset:** TypeScript types matching [ui-design-spec.md §6.1](design/ui-design-spec.md) + sample data for the **c. 1217 English knight (William Marshal arms)**, referencing `eq_great_helm` ([metadata.json](../assets/great-helm/metadata.json)) alongside structured sample entries for the full kit so every UI state (layers, search, auto-peel, info panel, sources) can be exercised immediately.
4. **Full state machine & store:** All state variables, transitions, occluded-layer auto-peel logic (§3.8), equipment search + teaching empty states (§3.7), and keyboard shortcuts (§4.3).
5. **All UI shell & overlay components:** Desktop (primary target, ≥1024px), tablet (768–1023px), and mobile (<768px) layouts, unobstructed viewport measurement (`U`), Device Gate (Option A), Equipment Rail/List/Search, View Toolbar, Info Panel/Sheet with Evidence Gutter, Dialogs (Sources, Help), Toast, Hover Label, Onboarding Hint, Loading Overlay, and polite `aria-live` announcements.
6. **Minimal R3F `<Canvas>` bridge (`SceneViewport`):** Cleanly typed viewport component mounting a basic React Three Fiber `<Canvas>` + `OrbitControls` + Warm Stone Studio radial backdrop, loading `great_helm.glb` (or lightweight interactive placeholder boxes for not-yet-modeled pieces) so hover, click, select, inspect, and explode state flows can be tested end-to-end.

### Out of Scope (Leave for the 3D Scene / Rendering Agent)
* Production HDRI studio lighting, ACES Filmic look-dev tuning, contact shadows
* Custom 3D fresnel/outline and x-ray through-occluder shaders
* Exact `PerspectiveCamera.setViewOffset()` math and 900ms cinematic camera easing
* Multi-piece 3D exploded leader lines and rigged pose interpolation polish
* KTX2 / Draco texture compression pipeline
* Historian sign-off on copy (use the sample content from the spec/mockups and clearly mark it as sample data in code comments)

---

## 2. Source-of-Truth References

Read these files before writing code:
* **Primary UI spec (tokens, layout, state machine, keyboard, ARIA, schema, decisions log):** [design/ui-design-spec.md](design/ui-design-spec.md)
* **Visual reference (all desktop & mobile states, exact CSS values):** [design/mockups/index.html](design/mockups/index.html)
* **Device gate decision (Option A — basic WebGL 2 hardware-accelerated check):** [design/device-gate-options.md](design/device-gate-options.md)
* **First real 3D asset metadata (`eq_great_helm`, 2.18 MB, `+Y` up, `+Z` front):** [../assets/great-helm/metadata.json](../assets/great-helm/metadata.json)

> **Key confirmed decisions (already settled in §7 of the spec):**
> * Stack: **React + TypeScript + Vite + Three.js + React Three Fiber + Drei** (static SPA; no Next.js/SSR, no backend).
> * Historical anchor: **English knight, c. 1217**, bearing the arms of **William Marshal** (Battle of Lincoln).
> * Primary audience: **Desktop** (≥1024px is baseline QA; mobile <768px supported via single bottom sheet).
> * **Ships in MVP:** Equipment search (with alt names, synonyms, teaching empty states for later terms like `plate`/`visor`) and **Group by Zone | Layer** switch.
> * **Device gate:** Basic check only (Option A — WebGL 2 with `failIfMajorPerformanceCaveat: true`, `MAX_TEXTURE_SIZE ≥ 4096`). **No non-3D fallback mode.**

---

## 3. Recommended Tech Stack & Dependencies

Environment already available on this machine: **Node `v22.19.0`**, **`pnpm v10.33.0`**.

* **Core:** `react`, `react-dom`, `typescript`, `vite`, `@vitejs/plugin-react`
* **3D shell (compatible versions with installed React):** `three`, `@types/three`, `@react-three/fiber`, `@react-three/drei`
  *(Verify React + `@react-three/fiber` peer dependency compatibility when installing—e.g. React 19 with R3F v9, or React 18 with R3F v8.)*
* **Icons & Accessible Primitives:**
  * `lucide-react` (for generic UI icons per spec §1.6)
  * `@radix-ui/react-dialog` (for focus-trapped, accessible Sources & Help dialogs)
* **State & Testing:**
  * Lightweight store: `zustand` or React Context + `useReducer` (keep pure state transition functions exported so they're trivially unit-testable!)
  * `vitest` + `@testing-library/react` (for unit-testing the state machine, auto-peel rules, and search matching)
* **Styling:** Plain CSS custom properties (`tokens.css`) + CSS Modules (`.module.css`) mirroring the exact tokens and rules proven in [design/mockups/index.html](design/mockups/index.html). Keep styles clean, readable, and dependency-free.

---

## 4. Proposed Repository Structure

Keep source files cleanly organized so UI, state, data, and 3D scene layers stay decoupled:

```text
warrior-atlas/
├── assets/great-helm/          # Existing Blender build pipeline & source GLB (keep intact)
├── docs/                       # Existing design spec, mockups, and handovers
├── public/
│   └── models/
│       └── great_helm.glb      # Copied (or linked via build script) from assets/great-helm/
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── styles/
│   │   ├── tokens.css          # §1.2–§1.5 exact colour, type, spacing, radii, motion tokens
│   │   └── global.css          # Reset, fonts, focus halo, reduced-motion, sr-only utility
│   ├── types/
│   │   └── warrior.ts          # §6.1 generic Warrior, Piece, Claim, Source, Transform types
│   ├── data/
│   │   └── knight-england-1217.ts  # Sample c. 1217 Marshal knight manifest (zones, layers, pieces, sources)
│   ├── state/
│   │   ├── explorerMachine.ts  # Pure reducer + visibility, auto-peel (§3.8), and transition helpers
│   │   ├── search.ts           # Accent/case-insensitive word-start search + laterTerms teaching notes
│   │   └── useExplorerStore.ts # Store hook + localStorage persistence for railCollapsed & shortcuts
│   ├── utils/
│   │   └── deviceGate.ts       # Option A WebGL 2 capability check (+ ?debugGate=1 preview override)
│   ├── hooks/
│   │   ├── useUnobstructedRect.ts  # Computes U from viewport minus open rail & panel
│   │   ├── useKeyboardShortcuts.ts # §4.3 global shortcuts (respects inputs & WCAG 2.1.4 toggle)
│   │   └── useViewportLayout.ts    # 'desktop' | 'tablet' | 'mobile' breakpoint hook
│   ├── components/
│   │   ├── DeviceGate/         # DeviceGate.tsx (brand, poster silhouette, reason, tips, Copy link)
│   │   ├── Shell/              # AppShell.tsx, WarriorHeader.tsx, LiveRegion.tsx
│   │   ├── Equipment/          # EquipmentRail.tsx, EquipmentList.tsx, EquipmentSearch.tsx,
│   │   │                       # EquipmentRow.tsx, LayerDepthGlyph.tsx
│   │   ├── Toolbar/            # ViewToolbar.tsx, LayerDepthControl.tsx, InspectChip.tsx
│   │   ├── Info/               # InfoPanel.tsx, InfoSheet.tsx, PieceHeader.tsx, ClaimList.tsx,
│   │   │                       # ClaimItem.tsx, LayerStack.tsx, TradeoffMeters.tsx, SourceCard.tsx
│   │   ├── Overlays/           # PieceHoverLabel.tsx, OnboardingHint.tsx, LoadingOverlay.tsx,
│   │   │                       # Toast.tsx, AboutWarriorCard.tsx, SourcesDialog.tsx, HelpDialog.tsx
│   │   └── Scene/              # SceneViewport.tsx (R3F canvas shell + clean typed bridge contract)
│   └── __tests__/
│       ├── explorerMachine.test.ts
│       └── search.test.ts
├── index.html                  # Loads Source Serif 4 & Inter fonts; sets dark Warm Stone background
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 5. Non-Negotiable Architecture & UX Contracts

### 5.1 Unobstructed Viewport Rect (`U`)
* Desktop rail (`280px` expanded / `64px` collapsed) and right `InfoPanel` (`400px` open / `0px` closed; `360px` on tablet landscape) stay **docked and opaque** (`surface.1` `#1B1815`).
* Compute `U = { x, y, width, height }` in pixels whenever layout, rail state, panel state, mobile sheet snap height, or window size changes, and pass `U` to both:
  * `ViewToolbar` (centered horizontally within `U`, **not** the full window; switches to compact variant when `U.width < 680`).
  * `SceneViewport` (so the 3D scene engineer can feed `U` directly into `camera.setViewOffset()`).

### 5.2 Clean `SceneViewport` Boundary Contract
Define an explicit, well-documented prop interface for `SceneViewport`:

```ts
export interface UnobstructedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneViewportProps {
  warrior: Warrior;
  viewMode: 'assembled' | 'exploded';
  focus: ExplorerFocus;
  visiblePieceIds: ReadonlySet<string>;
  ghostedPieceIds: ReadonlySet<string>;     // auto-peeled occluders (§3.8)
  hoveredPieceId: string | null;
  searchMatchIds: ReadonlySet<string>;      // §3.7 highlight matching pieces while query active
  unobstructedRect: UnobstructedRect;
  resetViewNonce: number;                   // incremented on Reset View (R)
  reducedMotion: boolean;
  onHoverPiece: (pieceId: string | null, screenPos?: { x: number; y: number }) => void;
  onSelectPiece: (pieceId: string) => void;
  onInspectPiece: (pieceId: string) => void;
  onClickEmpty: () => void;
  onLoadProgress: (loadedBytes: number, totalBytes: number) => void;
  onLoadReady: () => void;
  onLoadError: (message: string) => void;
}
```

In this skeleton milestone, `SceneViewport` should:
* Render the Warm Stone Studio radial backdrop (`#4A433B` → `#1F1B17`) behind a transparent/blended R3F `<Canvas>`.
* Load `/models/great_helm.glb` (`eq_great_helm`) with basic neutral lighting + `OrbitControls` so the real helm is visibly inspectable on day one, and optionally display clean clickable debug/placeholder proxies (or allow selecting any piece from the Equipment List while highlighting `eq_great_helm` in 3D).
* Wire `onClick` (select), `onDoubleClick` (inspect), `onPointerOver`/`onPointerOut` (hover), and `onPointerMissed` (empty-canvas click) cleanly to the store.
* Support canvas keyboard accessibility: focusable wrapper `div` (never `role="application"`), `aria-label`, `aria-describedby`, arrow keys / `+` / `-` dispatching orbit/zoom intents, and `Tab` never trapped.

### 5.3 Occluded Inner-Layer Auto-Peel Rule (§3.8)
Implement this exact behavior in `explorerMachine.ts` (and cover it with unit tests):
1. Only applies in `viewMode === 'assembled'`.
2. When selecting a piece `P`, compute occluders = currently visible pieces sharing a `zoneId` with `P` that have a smaller layer depth (or explicit `P.coveredBy` override).
3. Add occluders to `autoPeel` (they render ghosted/non-interactive in 3D, show "Temporarily hidden" in the list, and trigger a `Toast` with a **Restore** action).
4. When entering `inspecting` on `P`, clear `autoPeel` once inspecting begins (the knight looks dressed again while `P` sits beside it).
5. When selection changes or clears, recompute/restore `autoPeel`—**unless** the user manually changed `depth` (manual depth always clears `autoPeel` and wins).

### 5.4 Evidence Gutter & Accessibility Guardrails (§1.3, §4.3–§4.4, §5.1)
* **Never colour-only:** Every state pairs colour with shape, border style, or text (`◆` solid rule + visually hidden `"Attested:"` vs `◇` dashed rule + visually hidden `"Reconstructed:"`; `✓`/left bar + `aria-selected`; concentric `LayerDepthGlyph` + text/`aria-label`).
* **Never raw text on canvas:** Floating chips (`PieceHoverLabel`, `OnboardingHint`, `Toast`, `InspectChip`) must sit on `surface.overlay` (`rgba(27, 24, 21, 0.92)` + `backdrop-filter: blur(8px)`).
* **Single-key shortcuts (`E`, `I`, `R`, `L`, `/`, `1`–`3`, `?`):** Disabled whenever focus is inside an input/textarea/select, and toggleable off in `HelpDialog` (WCAG 2.1.4).
* **Hit targets:** Desktop list rows ≥ `38px`, icon buttons `40×40px`, touch targets ≥ `48×48px`.
* **Dev QA helpers (non-intrusive):** Support optional URL query flags like `?debugGate=1` (force Device Gate view) and `?debugLoadError=1` (force Load Error card) so every state from §3.1 can be verified easily without breaking WebGL.

---

## 6. Verification Checklist (Definition of Done)

Before handing back:
1. `pnpm typecheck` (`tsc --noEmit`) passes with zero errors.
2. `pnpm test` (`vitest run`) passes—covering:
   * `explorerMachine` state transitions (`assembled` ↔ `exploded`, `none` → `selected` → `inspecting` → `selected` → `none`, manual depth overriding `autoPeel`, occluded inner-layer auto-peel + restore).
   * `search.ts` (case/accent insensitivity, word-start matching, `altNames` / `searchTerms` match attribution, `laterTerms` teaching empty state).
3. `pnpm build` succeeds cleanly as a static Vite bundle in `dist/`.
4. Manual/browser check (at both desktop `1280×800` and mobile `390×844` viewports):
   * Device Gate passes on WebGL 2 browsers and renders cleanly with `?debugGate=1`.
   * Warm Stone Studio tokens, typography, rail expand/collapse (`L`), Zone/Layer switch, search (`/`), Info Panel with Evidence Gutter, Sources & Help dialogs, Toast auto-peel, Explode/Reassemble (`E`), Inspect (`I`), and `Esc` step-back all function smoothly with zero console errors.
   * `great_helm.glb` loads and renders inside `SceneViewport`, with bidirectional hover/select synced to the Equipment List.

---

## 7. Handover Output Expected from This Agent

Provide a concise summary listing:
* Commands to run dev server, tests, typecheck, and production build.
* Exact file map of created modules and the `SceneViewportProps` contract ready for the 3D Scene Engineer.
* Any deviations from [design/ui-design-spec.md](design/ui-design-spec.md) or open TODOs left explicitly for the 3D Scene Engineer.
