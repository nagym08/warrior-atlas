---
name: review-and-qa
description: >-
  Model-agnostic multi-agent code review and real-browser visual QA workflow for warrior-atlas.
  Activate automatically before finishing any feature or bugfix implementation, or whenever the
  user asks to review a branch, PR, component, or visual UI fidelity.
---

# Multi-Lens Code Review & Visual QA Playbook

This skill implements an Anthropic-style layered review pipeline adapted for UI- and 3D-heavy frontend work. It is **100% model- and agent-agnostic**.

## Procedure

### Phase 1: Deterministic Machine Gates (Never Review Broken Code)
Run the deterministic check suite first:

```bash
pnpm check
```

- **During feature/bugfix implementation (or when fixes were requested):** fix any deterministic failures (TypeScript, Oxlint, zero-comment/no-barrel/token conventions, unit/story `play` tests, production build, Chromium Storybook `axe-core` WCAG checks, or `pnpm test:app` live `<App />` round-trip E2E & zero-console-error checks) before running AI review.
- **During a standalone read-only review (user asked only to review a branch/PR):** do **not** mutate code; record the exact gate failures as `P0` blocking findings and proceed with whatever evidence can still be gathered safely.

### Phase 2: Generate Visual & Live App Evidence Packet + Exploratory Browser Hand-Test
1. Capture real Chromium screenshots (Desktop `1280×800` + Mobile `390×844`) of Storybook stories, reference mockups (`docs/design/mockups/index.html`), and interactive live `<App />` round-trip states:
   ```bash
   pnpm qa:packet
   ```
   Inspect `.qa-output/qa-packet.json` to see which story screenshots (`.qa-output/stories/*.png`), live app screenshots (`.qa-output/app/*.png`), and mockup frames (`.qa-output/mockups/*.png`) were generated.
2. **Exploratory Browser Hand-Test (Mandatory When `App.tsx`, State, Layout, or 3D Viewport Changed):**
   Boot the real app (`pnpm dev` or `pnpm preview`) and use your interactive browser tool (e.g., Antigravity `browser` subagent, Playwright/DevTools MCP, or a custom Playwright exploratory script) to hand-test multi-step round-trip user journeys (`Item A → Item B → back to Item A`, `Escape → Re-select`, mouse drag/wheel zoom on WebGL `<canvas>`, rail collapse `L`, desktop ↔ mobile resize) while verifying **zero `console.error` messages** and **zero failed network requests**.

### Phase 3: Parallel Specialist Review Lenses
Evaluate the full merge-base-to-working-tree diff against `main` (or the target PR base branch)—including any staged, unstaged, and non-ignored untracked files (`git status --porcelain`)—alongside changed source files, `REVIEW.md`, `docs/design/ui-design-spec.md`, and the `.qa-output/` PNG screenshots across the four specialist lenses in `tools/review/prompts/`:

1. **Architecture, State & Test Depth:** [01-architecture-and-tests.md](../../../tools/review/prompts/01-architecture-and-tests.md)
2. **UI Spec, Keyboard UX & Accessibility:** [02-ui-spec-and-a11y.md](../../../tools/review/prompts/02-ui-spec-and-a11y.md)
3. **3D Viewport, Spatial Layout & Performance:** [03-domain-3d-and-perf.md](../../../tools/review/prompts/03-domain-3d-and-perf.md)
4. **Multimodal Visual & Layout QA Critique:** [04-visual-qa-critique.md](../../../tools/review/prompts/04-visual-qa-critique.md) — **Actually view/read the PNG images** in `.qa-output/stories/` and `.qa-output/app/` alongside the matching reference mockup PNGs in `.qa-output/mockups/`.

**Execution rule by environment:**
- **If your agent harness supports subagents** (e.g., Antigravity `invoke_subagent`, Claude Code subagents, Codex subagents): spawn **fresh read-only subagents in parallel** for the relevant lenses so they review with clean context and zero author confirmation bias.
- **If your harness has no subagents:** execute each lens sequentially with strict adherence to its prompt file, viewing the PNG screenshots directly with your file-reading/vision tool.
- **If running headlessly in CI via API:** run `pnpm review:api` (`node tools/review/run-review.mjs`).

### Phase 4: Verifier Filter & Convergence Loop
Apply [05-verifier-synthesizer.md](../../../tools/review/prompts/05-verifier-synthesizer.md):
1. Read the referenced lines in the actual codebase to **discard false positives** (especially `REVIEW.md` §5 exclusions like intentional absence of comments/barrels).
2. Deduplicate and rank into `P0` (Critical), `P1` (Spec/Architecture Defect), and `P2` (Worth Considering, max 3).
3. **If executing during feature/bugfix implementation:** fix all `P0`/`P1` defects, re-run `pnpm check`, and if UI/styles/stories/3D changed, re-run `pnpm qa:packet` to refresh screenshots (capped at **max 2 remediation rounds**).
4. **If executing as a standalone branch/PR review requested by the user:** present the structured `AI Review & Visual QA Report` (with embedded/linked visual evidence) before mutating code unless asked to fix immediately.
5. **Before any `git commit` or `git push`:** explicitly inspect `git status` and `git diff --staged` to confirm zero API keys, tokens, `.env` files, credentials, or sensitive data are present, and record that confirmation in the report / Verification Receipt.
