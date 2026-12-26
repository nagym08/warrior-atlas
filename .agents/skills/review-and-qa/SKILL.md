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

If any check fails (TypeScript, Oxlint, zero-comment/no-barrel/token conventions, unit/story `play` tests, production build, or Chromium `axe-core` WCAG checks), fix those deterministic errors first before running AI review.

### Phase 2: Generate Visual & Diff Evidence Packet
Capture real Chromium screenshots (Desktop `1280×800` + Mobile `390×844`) of stories and reference mockups (`docs/design/mockups/index.html`):

```bash
pnpm qa:packet
```

Inspect `.qa-output/qa-packet.json` to see which story screenshots (`.qa-output/stories/*.png`) and mockup frames (`.qa-output/mockups/*.png`) were generated.

### Phase 3: Parallel Specialist Review Lenses
Evaluate `git diff main...HEAD` (or the target PR base branch), changed source files, `REVIEW.md`, `docs/design/ui-design-spec.md`, and the `.qa-output/` PNG screenshots across the four specialist lenses in `tools/review/prompts/`:

1. **Architecture, State & Test Depth:** [01-architecture-and-tests.md](../../../tools/review/prompts/01-architecture-and-tests.md)
2. **UI Spec, Keyboard UX & Accessibility:** [02-ui-spec-and-a11y.md](../../../tools/review/prompts/02-ui-spec-and-a11y.md)
3. **3D Viewport, Spatial Layout & Performance:** [03-domain-3d-and-perf.md](../../../tools/review/prompts/03-domain-3d-and-perf.md)
4. **Multimodal Visual & Layout QA Critique:** [04-visual-qa-critique.md](../../../tools/review/prompts/04-visual-qa-critique.md) — **Actually view/read the PNG images** in `.qa-output/stories/` alongside the matching reference mockup PNGs in `.qa-output/mockups/`.

**Execution rule by environment:**
- **If your agent harness supports subagents** (e.g., Antigravity `invoke_subagent`, Claude Code subagents, Codex subagents): spawn **fresh read-only subagents in parallel** for the relevant lenses so they review with clean context and zero author confirmation bias.
- **If your harness has no subagents:** execute each lens sequentially with strict adherence to its prompt file, viewing the PNG screenshots directly with your file-reading/vision tool.
- **If running headlessly in CI via API:** run `pnpm review:api` (`node tools/review/run-review.mjs`).

### Phase 4: Verifier Filter & Convergence Loop
Apply [05-verifier-synthesizer.md](../../../tools/review/prompts/05-verifier-synthesizer.md):
1. Read the referenced lines in the actual codebase to **discard false positives** (especially `REVIEW.md` §5 exclusions like intentional absence of comments/barrels).
2. Deduplicate and rank into `P0` (Critical), `P1` (Spec/Architecture Defect), and `P2` (Worth Considering, max 3).
3. **If executing during feature/bugfix implementation:** fix all `P0`/`P1` defects and re-run `pnpm check` (capped at **max 2 remediation rounds**).
4. **If executing as a standalone branch/PR review requested by the user:** present the structured `AI Review & Visual QA Report` (with embedded/linked visual evidence) before mutating code unless asked to fix immediately.
