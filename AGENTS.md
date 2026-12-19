# Agent Guidelines

## Git Workflow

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
