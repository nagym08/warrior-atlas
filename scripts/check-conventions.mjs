import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'vite';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const COMPONENTS_DIR = path.join(SRC_DIR, 'components');
const PUBLIC_MODELS_DIR = path.join(ROOT_DIR, 'public', 'models');
const MODELS_MANIFEST_PATH = path.join(ROOT_DIR, 'models-manifest.json');

const args = new Set(process.argv.slice(2));
const checkGit = args.has('--git');

const errors = [];

function report(file, message, line) {
  const rel = file ? path.relative(ROOT_DIR, file) : 'repo';
  const loc = line ? `${rel}:${line}` : rel;
  errors.push(`${loc} — ${message}`);
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function lineFromOffset(source, offset) {
  let line = 1;
  const end = Math.min(offset, source.length);
  for (let i = 0; i < end; i += 1) {
    if (source[i] === '\n') line += 1;
  }
  return line;
}

function findCommentsInCss(source) {
  const hits = [];
  let line = 1;
  let quote = null;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === '\n') {
      line += 1;
      continue;
    }

    if (quote) {
      if (ch === '\\') {
        if (next === '\n') line += 1;
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }

    if (ch === '/' && next === '*') {
      hits.push({ line });
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') line += 1;
        i += 1;
      }
      i += 1;
    }
  }

  return hits;
}

function checkNoBarrelsCommentsAndImports() {
  const srcFiles = walkFiles(SRC_DIR);
  for (const file of srcFiles) {
    const base = path.basename(file);
    const ext = path.extname(file);

    if (base === 'index.ts' || base === 'index.tsx') {
      report(file, 'Barrel files (index.ts / index.tsx) are prohibited; use direct file imports.');
    }

    if (ext === '.ts' || ext === '.tsx') {
      const content = fs.readFileSync(file, 'utf8');
      const allowTripleSlash = path.relative(ROOT_DIR, file) === path.join('src', 'vite-env.d.ts');
      const parsed = parseSync(file, content);

      for (const comment of parsed.comments || []) {
        const isAllowedRef =
          allowTripleSlash &&
          comment.type === 'Line' &&
          /^\/\s*<reference\s+/.test(comment.value);

        if (!isAllowedRef) {
          const preview = comment.value.trim().slice(0, 60);
          report(
            file,
            `Code comments are prohibited in src/ (found "${preview}").`,
            lineFromOffset(content, comment.start),
          );
        }
      }

      for (const imp of parsed.module?.staticImports || []) {
        const spec = imp.moduleRequest?.value || '';
        if (spec.startsWith('../../')) {
          const resolvedTarget = path.resolve(path.dirname(file), spec);
          const staysInsideSrc =
            resolvedTarget === SRC_DIR || resolvedTarget.startsWith(`${SRC_DIR}${path.sep}`);
          if (staysInsideSrc) {
            report(
              file,
              `Deep relative parent import "${spec}" inside src/ is prohibited; use the "@/" alias.`,
              lineFromOffset(content, imp.moduleRequest.start),
            );
          }
        }
      }
    } else if (ext === '.css') {
      const content = fs.readFileSync(file, 'utf8');
      for (const hit of findCommentsInCss(content)) {
        report(file, 'CSS comments are prohibited in src/.', hit.line);
      }
    }
  }
}

function checkComponentStructure() {
  if (!fs.existsSync(COMPONENTS_DIR)) return;

  for (const entry of fs.readdirSync(COMPONENTS_DIR, { withFileTypes: true })) {
    const full = path.join(COMPONENTS_DIR, entry.name);
    if (!entry.isDirectory()) {
      report(full, 'All components must live in their own folder src/components/<ComponentName>/.');
      continue;
    }

    const compName = entry.name;
    if (!/^[A-Z][A-Za-z0-9]*$/.test(compName)) {
      report(full, `Component folder "${compName}" must be PascalCase.`);
    }

    for (const child of fs.readdirSync(full, { withFileTypes: true })) {
      const childFull = path.join(full, child.name);
      if (child.isDirectory() && child.name !== '__tests__') {
        report(
          childFull,
          'Nested component subfolders are prohibited; keep src/components/<ComponentName>/ flat.',
        );
      }
    }

    const componentTsx = path.join(full, `${compName}.tsx`);
    const storyTsx = path.join(full, `${compName}.stories.tsx`);

    if (!fs.existsSync(componentTsx)) {
      report(full, `Missing primary component file "${compName}.tsx".`);
    }

    if (!fs.existsSync(storyTsx)) {
      report(full, `Missing colocated Storybook file "${compName}.stories.tsx".`);
    } else {
      const storyContent = fs.readFileSync(storyTsx, 'utf8');
      if (!/\bplay\s*:/.test(storyContent)) {
        report(
          storyTsx,
          'Every component story file must include at least one interactive "play" test.',
        );
      }
    }
  }
}

function checkCssModulesTokens() {
  const cssFiles = walkFiles(SRC_DIR).filter((f) => f.endsWith('.module.css'));
  const rawColorFnRegex = /\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\s*\(/i;

  for (const file of cssFiles) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((ln, idx) => {
      const stripped = ln.replace(/var\(\s*--[a-zA-Z0-9_-]+\s*\)/g, '');
      const hexMatch = stripped.match(/#[0-9a-fA-F]{3,8}\b/);
      if (hexMatch) {
        report(
          file,
          `Hardcoded hex color "${hexMatch[0]}" in CSS Module; consume a design token from src/styles/tokens.css instead.`,
          idx + 1,
        );
      }
      const fnMatch = stripped.match(rawColorFnRegex);
      if (fnMatch) {
        report(
          file,
          `Hardcoded "${fnMatch[0].trim()}" color in CSS Module; consume a design token from src/styles/tokens.css instead.`,
          idx + 1,
        );
      }
      if (/^\s*font-family\s*:/.test(ln) && !/var\(--font-/.test(ln) && !/\binherit\b/.test(ln)) {
        report(
          file,
          'Hardcoded font-family in CSS Module; use var(--font-sans), var(--font-serif), or inherit.',
          idx + 1,
        );
      }
    });
  }
}

function check3dAssetMetadata() {
  const isCiStubMode = fs.existsSync(path.join(PUBLIC_MODELS_DIR, '.ci-stubs'));

  if (!fs.existsSync(MODELS_MANIFEST_PATH)) {
    report(
      MODELS_MANIFEST_PATH,
      'Missing models-manifest.json; run `pnpm models:manifest` after placing 3D assets in public/models/.',
    );
    return;
  }

  let entries = [];
  try {
    const manifest = JSON.parse(fs.readFileSync(MODELS_MANIFEST_PATH, 'utf8'));
    entries = Array.isArray(manifest.models) ? manifest.models : [];
  } catch (err) {
    report(MODELS_MANIFEST_PATH, `Invalid JSON in models-manifest.json: ${err.message}`);
    return;
  }

  if (entries.length === 0) {
    report(MODELS_MANIFEST_PATH, 'models-manifest.json must declare at least one 3D model.');
    return;
  }

  for (const entry of entries) {
    if (!entry.id || !entry.file) {
      report(MODELS_MANIFEST_PATH, 'Every models-manifest.json entry must have "id" and "file".');
      continue;
    }
    if (typeof entry.sizeBytes !== 'number' || entry.sizeBytes <= 0) {
      report(MODELS_MANIFEST_PATH, `Invalid sizeBytes on "${entry.id}" in models-manifest.json.`);
      continue;
    }
    if (entry.sizeBytes > 5 * 1024 * 1024) {
      report(
        MODELS_MANIFEST_PATH,
        `3D model "${entry.file}" exceeds 5 MB budget (${entry.sizeBytes} bytes).`,
      );
    }
    if (!/^[a-f0-9]{64}$/.test(entry.sha256 || '')) {
      report(
        MODELS_MANIFEST_PATH,
        `Manifest entry for "${entry.id}" must include a valid 64-char hex sha256 digest.`,
      );
    }

    const publicGlbPath = path.join(PUBLIC_MODELS_DIR, entry.file);
    if (!fs.existsSync(publicGlbPath)) {
      report(
        publicGlbPath,
        `Local GLB file "public/models/${entry.file}" is missing; run \`pnpm models:pull\`.`,
      );
    } else if (!isCiStubMode) {
      const buf = fs.readFileSync(publicGlbPath);
      const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
      if (buf.length !== entry.sizeBytes || actualSha !== entry.sha256) {
        report(
          publicGlbPath,
          `Local GLB "public/models/${entry.file}" does not match models-manifest.json (run \`pnpm models:manifest\` or \`pnpm models:pull -- --force\`).`,
        );
      }
    }
  }
}

function checkTrackedScratchFilesAndGit() {
  let trackedFiles = [];
  try {
    const out = execFileSync('git', ['ls-files'], { cwd: ROOT_DIR, encoding: 'utf8' });
    trackedFiles = out.split('\n').filter(Boolean);
  } catch {
    return;
  }

  const allowedTrackedHandovers = new Set([
    'docs/3d-modeler-handover.md',
    'docs/ui-designer-handover.md',
  ]);

  for (const rel of trackedFiles) {
    if (/^docs\/.*-handover\.md$/.test(rel) && !allowedTrackedHandovers.has(rel)) {
      report(
        path.join(ROOT_DIR, rel),
        'Working session handover file must not be tracked in git.',
      );
    }
    if (rel.startsWith('assets/') || rel.endsWith('.glb')) {
      report(
        path.join(ROOT_DIR, rel),
        '3D generator scripts (assets/*) and binary models (.glb) must not be tracked in the public repository; keep generators in private warrior-atlas-assets and register hashes in models-manifest.json.',
      );
    }
    if (path.basename(rel) === '.DS_Store') {
      report(path.join(ROOT_DIR, rel), '.DS_Store must not be tracked in git.');
    }
  }

  if (!checkGit) return;

  const branch =
    process.env.GITHUB_HEAD_REF ||
    execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    }).trim();

  if (branch && branch !== 'main' && branch !== 'HEAD') {
    const branchRegex = /^(feature|fix)\/[a-z0-9]+(?:-[a-z0-9]+){0,2}$/;
    if (!branchRegex.test(branch)) {
      report(
        null,
        `Branch "${branch}" violates AGENTS.md naming: expected "feature/<max-3-words>" or "fix/<max-3-words>" in kebab-case.`,
      );
    } else {
      const [branchKind, scope] = branch.split('/');
      const expectedType = branchKind === 'feature' ? 'feat' : 'fix';
      const validConventionalRegex = /^(feat|fix)\([a-z0-9]+(?:-[a-z0-9]+){0,2}\): \S/;

      try {
        const baseRef = process.env.GITHUB_BASE_REF
          ? `origin/${process.env.GITHUB_BASE_REF}`
          : 'main';
        const logOut = execFileSync('git', ['log', `${baseRef}..HEAD`, '--pretty=%s'], {
          cwd: ROOT_DIR,
          encoding: 'utf8',
        }).trim();

        if (logOut) {
          const subjects = logOut
            .split('\n')
            .filter((s) => Boolean(s) && !s.startsWith('Merge '));

          for (const subject of subjects) {
            if (!validConventionalRegex.test(subject)) {
              report(
                null,
                `Commit "${subject}" violates AGENTS.md commit format "<feat|fix>(<max-3-word-scope>): <message>".`,
              );
            }
          }

          if (subjects.length > 0) {
            const headSubject = subjects[0];
            const expectedPrefix = `${expectedType}(${scope}): `;
            if (!headSubject.startsWith(expectedPrefix)) {
              report(
                null,
                `HEAD commit "${headSubject}" does not match current branch "${branch}"; expected prefix "${expectedPrefix}<message>".`,
              );
            }
          }
        }
      } catch {
        // Ignore commit log check if baseRef is unavailable
      }
    }
  }
}

function checkSecretsAndSensitiveFiles() {
  let candidateRelPaths = [];
  try {
    const trackedOut = execFileSync('git', ['ls-files', '-z'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    });
    const untrackedOut = execFileSync(
      'git',
      ['ls-files', '--others', '--exclude-standard', '-z'],
      { cwd: ROOT_DIR, encoding: 'utf8' },
    );
    candidateRelPaths = Array.from(
      new Set([
        ...trackedOut.split('\0').filter(Boolean),
        ...untrackedOut.split('\0').filter(Boolean),
      ]),
    );
  } catch {
    return;
  }

  const forbiddenFilePatterns = [
    { regex: /(?:^|\/)\.env(?:\..+)?$/, allow: /(?:^|\/)\.env\.example$/, label: '.env file' },
    { regex: /\.(?:pem|key|p12|pfx|keystore|jks)$/i, label: 'private key / certificate file' },
    { regex: /(?:^|\/)id_(?:rsa|ed25519|ecdsa|dsa)(?:\.pub)?$/i, label: 'SSH key file' },
    {
      regex: /(?:^|\/)(?:\.npmrc|\.pypirc|\.netrc|credentials\.json|service[-_]?account.*\.json)$/i,
      label: 'credential config file',
    },
  ];

  const secretContentPatterns = [
    {
      name: 'Private key block',
      regex: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
    },
    {
      name: 'Anthropic API key',
      regex: /\bsk-ant-(?:api\d{2}-)?[A-Za-z0-9_-]{20,}\b/,
    },
    {
      name: 'OpenAI API key',
      regex: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9]{20,}T3BlbkFJ[A-Za-z0-9]{20,}\b|\bsk-proj-[A-Za-z0-9_-]{32,}\b/,
    },
    {
      name: 'Google / Gemini API key',
      regex: /\bAIza[0-9A-Za-z_-]{35}\b/,
    },
    {
      name: 'GitHub token',
      regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
    },
    {
      name: 'AWS access key ID',
      regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
    },
    {
      name: 'Slack / HuggingFace / OpenRouter token',
      regex: /\bxox[baprs]-[0-9A-Za-z-]{24,}\b|\bhf_[A-Za-z0-9]{30,}\b|\bsk-or-v1-[0-9a-f]{48,}\b/,
    },
  ];

  const binaryExts = new Set(['.glb', '.png', '.jpg', '.jpeg', '.webp', '.woff', '.woff2', '.ico']);

  for (const rel of candidateRelPaths) {
    const full = path.join(ROOT_DIR, rel);
    for (const rule of forbiddenFilePatterns) {
      if (rule.regex.test(rel) && !(rule.allow && rule.allow.test(rel))) {
        report(
          full,
          `Sensitive ${rule.label} must never be committed or left unignored in the repository.`,
        );
      }
    }

    if (rel === 'pnpm-lock.yaml' || binaryExts.has(path.extname(rel).toLowerCase())) {
      continue;
    }
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      continue;
    }

    const content = fs.readFileSync(full, 'utf8');
    const lines = content.split('\n');
    lines.forEach((ln, idx) => {
      for (const pat of secretContentPatterns) {
        if (pat.regex.test(ln)) {
          report(
            full,
            `Potential hardcoded secret detected (${pat.name}). Remove immediately and rotate if real.`,
            idx + 1,
          );
        }
      }
    });
  }
}

checkNoBarrelsCommentsAndImports();
checkComponentStructure();
checkCssModulesTokens();
check3dAssetMetadata();
checkSecretsAndSensitiveFiles();
checkTrackedScratchFilesAndGit();

if (errors.length > 0) {
  console.error(`\nConvention check failed with ${errors.length} issue(s):\n`);
  for (const err of errors) {
    console.error(`  ✖ ${err}`);
  }
  console.error('');
  process.exit(1);
} else {
  console.log(
    '✔ All codebase, token, Story colocation, asset, and zero-secret security checks passed.',
  );
}
