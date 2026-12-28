# Code & Visual Review Rubric (`REVIEW.md`)

This document defines **what constitutes a defect** during AI and human review in `warrior-atlas`.
It is intentionally **model- and harness-agnostic**: any coding agent (Gemini, Claude, GPT, Cursor, Antigravity) or automated CI reviewer must apply these rules verbatim.

---

## 1. Core Review Philosophy

1. **Never Spend Review Tokens on Machine Gates:**
   Formatting, TypeScript types (`pnpm typecheck`), Oxlint (`pnpm lint`), zero-comment rules, barrel-file bans, CSS Module raw-color bans, and automated WCAG `axe-core` rules (`pnpm test:browser`) are enforced deterministically by `pnpm check`. Assume `pnpm check` has already run; only flag mechanical violations if a file slipped past a gate.
2. **Evidence Over Speculation:**
   Every reported finding must describe a **concrete failure scenario** (user-visible bug, state-machine deadlock, accessibility barrier, spec deviation, visual layout break, or measurable WebGL/memory regression) tied to exact `file:line` or screenshot evidence.
3. **Convergence & Signal Cap:**
   - Do **not** invent nitpicks to look thorough. An empty review (`0 blocking issues`) on clean code is the ideal outcome.
   - Cap non-blocking suggestions (`P2`) at **at most 3 items** per review.
   - Cap automated self-review remediation loops at **2 rounds** to guarantee convergence.

---

## 2. Severity Rubric

| Severity | Label | Meaning | Action Required |
|---|---|---|---|
| **`P0`** | **Critical / Broken / Security Leak** | Exposed API keys/secrets/tokens/credentials/sensitive files, runtime crash, broken interaction flow, keyboard trap, severe WCAG failure, broken 3D framing/WebGL leak, or data corruption. | **Blocks merge / handoff.** Must fix (and rotate leaked secrets) immediately. |
| **`P1`** | **Spec / Architecture Defect** | Clear deviation from `docs/design/ui-design-spec.md`, `docs/design/mockups/index.html`, or codebase invariants; missing behavioral tests for interactive logic; visual clipping/overlap. | **Blocks merge / handoff.** Must fix before completion unless explicitly waived by the user. |
| **`P2`** | **Worth Considering** | Meaningful simplification, edge-case hardening, or UX polish question where product judgment is helpful. | Surface concisely in handoff (max 3); does not block. |

---

## 3. Universal Engineering & Test Quality Invariants

* *(Portable across projects)*
- **Zero Secrets & Sensitive Data (`P0`):** No API keys, bearer tokens, passwords, private keys, `.env` files, credential JSONs, internal/private endpoints, or sensitive personal data may ever appear in source code, tests, stories, scripts, docs, or CI configs. All secrets must come strictly from runtime environment variables (`process.env.*` / GitHub Actions Secrets).
- **State Ownership & Purity:** Derived data (filtered lists, highlight ranges, active counts, unobstructed rect math) must be computed deterministically rather than duplicated in mutable state or synchronized via fragile `useEffect` chains.
- **Behavioral Tests Over Tautologies:** Tests (unit tests and Storybook `play` functions) must verify **observable user behavior and state transitions** (keyboard navigation, ARIA attributes, callbacks fired, edge/empty states), not merely assert that a component mounted without throwing.
- **Boundary Safety:** Handle empty datasets, zero search matches, rapid repeated keystrokes/clicks, and missing optional fields without throwing or rendering broken UI shells.

---

## 4. `warrior-atlas` Project Invariants

### 4.1 Component Architecture & Styling
- **Flat Component Folders:** Every UI component lives directly under `src/components/<ComponentName>/` with colocated `<ComponentName>.tsx`, `<ComponentName>.stories.tsx`, and optional `<ComponentName>.module.css` / `<ComponentName>.test.tsx`. No nested category folders; no `index.ts` barrel files.
- **Direct Imports:** Use `@/` alias imports across directories; never use deep relative traversal (`../../`).
- **Warm Stone Studio Tokens (`src/styles/tokens.css`):** Styling uses plain CSS Modules (`.module.css`) consuming CSS custom properties. No Tailwind, no inline style objects for static visual tokens, and no fantasy/parchment/glow tropes (`docs/design/ui-design-spec.md` §1.1–§1.5).
- **Custom SVGs:** Custom domain icons live in `src/assets/icons/*.svg`, loaded via SVGR (`?react`) and keyed through a typed `IconName` map rather than raw string paths or untyped inline SVG sprawl (dynamic data-driven SVG geometry like concentric `LayerDepthGlyph` rings is permitted).

### 4.2 UI Spec, Keyboard & Accessibility (`docs/design/ui-design-spec.md`)
- **Color Is Never the Sole Carrier of Meaning (§1.3):**
  - Selection requires visual marker + `aria-selected` / `aria-pressed` / `aria-current`.
  - Historical claims distinguish **Attested** (`◆` solid + citations) vs. **Reconstructed** (`◇` dashed hollow + basis note) by shape, stroke, and text—never color alone.
  - Layer depth pairs `LayerDepthGlyph` with text or accessible labeling.
- **Full Keyboard Operability & Shortcut Safety:**
  - Single-key global shortcuts (`E`, `I`, `R`, `L`, `/`, `1`–`3`, `Esc`, `?`) must **never** hijack keystrokes when focus is inside an `<input>`, `<textarea>`, contenteditable element, or modal dialog (except `Esc` / modal-appropriate keys).
  - Focus rings (`2px solid var(--focus)`) must remain clearly visible on every interactive control and **never** be clipped by `overflow: hidden` on parent containers.
- **Hit Targets & Responsive Ergonomics (§1.5, §2):**
  - Desktop list rows ≥ `38px` tall, icon buttons ≥ `40×40px`; mobile/sheet touch targets ≥ `48px` tall (`36px+` for compact segmented controls per spec) with body/input text ≥ `16px` on mobile to prevent iOS input zoom.
- **Canvas Safe Zones & Overlay Contrast (§1.2, §2):**
  - HTML text is never placed bare over the 3D canvas; floating chips/toasts/labels must sit on `var(--surface-overlay)`.
  - Docked panels (`EquipmentRail` 280px / 64px collapsed, `InfoPanel` 400px) and mobile bottom sheets must leave a clean unobstructed rect `U` so the 3D warrior and side-inspected piece are never occluded.
- **Reduced Motion (§1.5):** Respect `prefers-reduced-motion: reduce` across CSS transitions and 3D camera/pose transitions.

### 4.3 3D / WebGL / React Three Fiber (`SceneViewport` / `PieceViewer`)
- **Conditional `<Canvas>` Mount/Unmount & Context-Loss Lifecycle (`P0`):** When React Three Fiber unmounts a `<Canvas>` (for example, switching from a 3D piece to an empty/coming-soon HTML card), R3F calls `gl.forceContextLoss()` during teardown, synchronously firing `webglcontextlost` on the old canvas element. Any parent component that outlives `<Canvas>` **must** detach `webglcontextlost` listeners before/during `<Canvas>` unmount and reset or key context-loss state per `<Canvas>` mount cycle so re-selecting a 3D model (`Model A → Non-3D state → Model A`) never shows a false context-lost error or leaks listeners.
- **Never Rely Only on Mocked `<Canvas>` in `jsdom` (`P1`):** Unit tests that mock `@react-three/fiber` hide real WebGL lifecycle, GLB loading, shader, and pointer/OrbitControls bugs. Every 3D/viewport change must pass unmocked real-Chromium round-trip transitions (`A → B → A`).
- **Zero Per-Frame Allocations:** Never allocate `new THREE.Vector3()`, `Matrix4`, `Color`, arrays, or closures inside `useFrame` loops; pre-allocate scratch objects at module or `useRef` scope.
- **Resource Disposal & Clean Console:** Geometries, materials, textures, and post-processing passes created imperatively must be disposed on unmount, and normal user interaction must emit zero browser `console.error` messages.
- **Data-Driven Schema:** Components and 3D framing must derive zones, layers, and equipment from the `Warrior` schema (`docs/design/ui-design-spec.md` §6.1)—never hardcode `3` layers or medieval-only IDs into reusable UI components.

---

## 5. Known False Positives (Do NOT Flag)

1. **Lack of code comments in `src/`:** Intentional project convention—code in `src/` is strictly comment-free except `src/vite-env.d.ts`. Do not ask authors to add JSDoc or inline comments.
2. **No `index.ts` barrel exports:** Intentional convention.
3. **Local `docs/*-handover.md` files (untracked):** Working session briefs ignored by git; only flag if staged/tracked beyond the baseline design briefs.

---

## 6. Incident → Review Flywheel

Whenever a human review or production bug catches an issue that slipped past automated gates and AI review:
1. If deterministic, add a rule to `scripts/check-conventions.mjs` or `.oxlintrc.json`.
2. If semantic or visual, add a concise 2-line invariant under §4 of this `REVIEW.md` so no future session repeats it.
