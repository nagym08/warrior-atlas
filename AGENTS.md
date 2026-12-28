# Agent Guidelines

These rules apply to **every coding agent and model** (Gemini, Claude, GPT, Antigravity, Cursor, Codex, etc.).

## 1. Git Workflow

### Branching
Always start new work on a dedicated branch cut from a freshly pulled `main`:

```bash
git checkout main
git pull
git checkout -b <branch-name>
```

- **New features:** `feature/<feature-name>` — use kebab-case with a maximum of 3 words (e.g., `feature/project-settings`, `feature/equipment-search`).
- **Bugfixes:** `fix/<fix-name>` — use kebab-case with a maximum of 3 words (e.g., `fix/layer-auto-peel`, `fix/hover-label`).

### Commit Messages
Match the commit type and scope to the branch:

- **New features:** `feat(<feature-name>): <commit message>`
  - Example: `feat(project-settings): scaffold vite project with storybook`
- **Bugfixes:** `fix(<fix-name>): <commit message>`
  - Example: `fix(layer-auto-peel): clear occluders when entering inspect mode`

---

## 2. Codebase & Architecture Conventions

1. **Flat Component Folders:** Place every component directly in `src/components/<ComponentName>/` with colocated `<ComponentName>.tsx`, `<ComponentName>.stories.tsx`, and optional `<ComponentName>.module.css` / `<ComponentName>.test.tsx`. Never create nested category folders or `index.ts` barrel files.
2. **Direct Alias Imports:** Use `@/` imports across directories; never use deep relative traversal (`../../`).
3. **Zero Source Comments:** Keep all files under `src/` (`*.ts`, `*.tsx`, `*.css`) completely free of code comments so code stays self-documenting (only the TypeScript triple-slash references in `src/vite-env.d.ts` are permitted).
4. **Design Tokens Only:** Style with plain CSS Modules (`*.module.css`) consuming `src/styles/tokens.css`. Never hardcode hex/rgb/hsl colors or raw font stacks in CSS Modules.
5. **Interactive Storybook Coverage:** Every component's `*.stories.tsx` must include at least one `storybook/test` `play` interaction test verifying user-observable behavior and accessibility states.
6. **Zero Secrets & Sensitive Data:** Never hardcode, stage, or commit API keys, tokens, credentials, private keys, `.env` files, internal URLs/endpoints, or sensitive personal data anywhere in source files, tests, docs, scripts, or commit messages. Always inspect `git status` and `git diff --staged` before every commit to explicitly confirm zero sensitive data is included.

---

## 3. Mandatory Definition of Done (Pre-Handoff Review & QA Loop)

**No feature (`feature/*`) or bugfix (`fix/*`) task is complete until the agent executes this full verification loop before handing work back to the user or opening/updating a PR:**

### Step 1 — Deterministic Machine Gates (`pnpm check`)
Run and ensure **100% green** exit status:

```bash
pnpm check
```

(`pnpm check` runs TypeScript `typecheck`, `oxlint`, `check:conventions` including secret & sensitive-file scanning, Vitest unit & story `play` tests, production Vite build, static Storybook build, headless Chromium Storybook + `axe-core` WCAG verification, **and** `pnpm test:app` live `<App />` interactive round-trip E2E + zero-console-error verification.)

### Step 2 — Live App Browser Hand-Test & Visual QA Packet (`pnpm qa:packet`)
Whenever UI components, styles, tokens, stories, `App.tsx`, state, or 3D viewport code changed:
1. **Generate Multi-Viewport Story + Live App Visual Evidence:**
   ```bash
   pnpm qa:packet
   ```
   This renders Storybook stories (`.qa-output/stories/`), reference mockups (`.qa-output/mockups/`), **and** multi-step interactive live `<App />` states (`.qa-output/app/`) in headless Chromium at Desktop (`1280×800`) and Mobile (`390×844`) viewports while failing on any `console.error`, uncaught exception, UI alert banner, or failed local asset load.
2. **Interactive Exploratory Browser Hand-Test (Never Rely Only on `jsdom` Mocks or Static First Frames):**
   Open the running application (`pnpm dev` or `pnpm preview`) in an interactive browser tool (e.g., Antigravity `browser` subagent, Playwright/DevTools MCP, or a custom Playwright interactive script) and hand-test the actual user flows end-to-end:
   - Exercise **round-trip state transitions** (`State A → State B → back to State A`, `Select modeled piece → Select unmodeled piece → Re-select modeled piece`, `Escape → Re-select`, rapid clicking, rail collapse/expand `L` while 3D canvas resizes, desktop ↔ mobile viewport resize, and real mouse drag/wheel zoom on `<canvas>`).
   - Inspect browser DevTools console and network logs to confirm **zero runtime/WebGL console errors** and **zero failed asset requests**.

### Step 3 — Independent Multi-Lens AI Review & Visual Critique
Follow `.agents/skills/review-and-qa/SKILL.md` to audit the branch diff and `.qa-output/` screenshots against `REVIEW.md` and `docs/design/ui-design-spec.md`:
- Run the specialist lenses (`tools/review/prompts/01..04-*.md`) — preferably in fresh subagent contexts so author bias is eliminated (or sequentially if your harness has no subagents) — followed by the Verifier pass (`05-verifier-synthesizer.md`) to drop false positives.
- **Auto-Remediate Blocking Issues (Max 2 Rounds):** Fix all valid `P0` and `P1` defects immediately, re-run `pnpm check`, and whenever UI, styling, story, or 3D viewport code changed during remediation, re-run `pnpm qa:packet` so subsequent review passes and the final receipt reflect post-fix screenshots. Cap self-review remediation at **2 rounds** to guarantee convergence.

### Step 4 — Final Session Verification Receipt
Include a concise **Verification Receipt** in your final response (and in any PR description):
- **Machine Gates:** Pass status of `pnpm check` (typecheck, lint, conventions, unit/story tests, Chromium `axe` a11y, live `<App />` E2E `test:app`, build).
- **Live Browser Hand-Test:** Summary of interactive flows & round-trip transitions exercised in the real browser (`A → B → A`, pointer drag/zoom, resize) + confirmation of **zero browser console errors**.
- **Security & Secret Check:** Explicit confirmation that staged/committed diffs and untracked files were audited and contain zero API keys, tokens, `.env` files, credentials, or other sensitive data.
- **AI Review & Visual QA Verdict:** Summary of `P0`/`P1` issues caught & fixed during self-review, visual comparison against mockups/spec, and at most 3 `P2` design tradeoffs for human judgment.
