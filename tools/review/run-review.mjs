import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROMPTS_DIR = path.join(ROOT_DIR, 'tools', 'review', 'prompts');
const QA_OUT_DIR = path.join(ROOT_DIR, '.qa-output');
const QA_PACKET_PATH = path.join(QA_OUT_DIR, 'qa-packet.json');

const MAX_DIFF_CHARS = 240_000;
const MAX_VERIFIER_SOURCE_CHARS = 180_000;
const MAX_VISUAL_STORIES = 12;

const rawArgs = process.argv.slice(2);
const baseIdx = rawArgs.indexOf('--base');
const baseBranch = baseIdx !== -1 && rawArgs[baseIdx + 1] ? rawArgs[baseIdx + 1] : 'main';
const outIdx = rawArgs.indexOf('--out');
const outPath =
  outIdx !== -1 && rawArgs[outIdx + 1]
    ? path.resolve(ROOT_DIR, rawArgs[outIdx + 1])
    : path.join(QA_OUT_DIR, 'ai-review-report.md');
const allowStalePacket = rawArgs.includes('--allow-stale-packet');

const apiKey = process.env.REVIEW_API_KEY;
const apiBaseUrl = (process.env.REVIEW_API_BASE_URL || 'https://api.openai.com/v1').replace(
  /\/+$/,
  '',
);
const model = process.env.REVIEW_MODEL || 'gpt-4.1';

function readTextIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

function isInsideDir(targetPath, dirPath) {
  return targetPath === dirPath || targetPath.startsWith(`${dirPath}${path.sep}`);
}

function computeSourceFingerprint() {
  const headSha = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim();

  const trackedDiff = execFileSync('git', ['diff', 'HEAD', '--binary'], {
    cwd: ROOT_DIR,
    maxBuffer: 25 * 1024 * 1024,
  });

  const untrackedOut = execFileSync(
    'git',
    ['ls-files', '--others', '--exclude-standard', '-z'],
    { cwd: ROOT_DIR, encoding: 'utf8' },
  );

  const hash = crypto.createHash('sha256');
  hash.update(`HEAD:${headSha}\n`);
  hash.update(trackedDiff);

  const untrackedFiles = untrackedOut.split('\0').filter(Boolean).sort();
  for (const rel of untrackedFiles) {
    const full = path.join(ROOT_DIR, rel);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      hash.update(`UNTRACKED:${rel}\n`);
      hash.update(fs.readFileSync(full));
    }
  }

  return {
    headSha,
    untrackedFiles,
    sourceFingerprint: hash.digest('hex'),
  };
}

function buildFullWorkingTreeDiff(baseRef, untrackedFiles) {
  const mergeBase = execFileSync('git', ['merge-base', baseRef, 'HEAD'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim();

  const changedFilesRaw = execFileSync('git', ['diff', '--name-only', mergeBase], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim();

  const diffStat = execFileSync('git', ['diff', '--stat', mergeBase], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim();

  const trackedDiff = execFileSync(
    'git',
    [
      'diff',
      mergeBase,
      '--',
      '.',
      ':(exclude)pnpm-lock.yaml',
      ':(exclude)package-lock.json',
      ':(exclude)*.glb',
      ':(exclude)*.png',
    ],
    {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      maxBuffer: 25 * 1024 * 1024,
    },
  );

  const untrackedPatches = [];
  for (const rel of untrackedFiles) {
    if (
      rel === 'pnpm-lock.yaml' ||
      rel.endsWith('.glb') ||
      rel.endsWith('.png') ||
      rel.startsWith('.qa-output/')
    ) {
      continue;
    }
    const full = path.join(ROOT_DIR, rel);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;

    const content = fs.readFileSync(full, 'utf8');
    const lines = content.split('\n');
    const body = lines.map((ln) => `+${ln}`).join('\n');
    untrackedPatches.push(
      `diff --git a/${rel} b/${rel}\nnew file mode 100644\n--- /dev/null\n+++ b/${rel}\n@@ -0,0 +1,${lines.length} @@\n${body}`,
    );
  }

  const combinedDiff = [trackedDiff.trim(), ...untrackedPatches].filter(Boolean).join('\n\n');
  const allChangedFiles = Array.from(
    new Set([...changedFilesRaw.split('\n').filter(Boolean), ...untrackedFiles]),
  );

  if (combinedDiff.length > MAX_DIFF_CHARS) {
    throw new Error(
      `Review diff size (${combinedDiff.length} chars) exceeds single-pass API budget (${MAX_DIFF_CHARS} chars) even after excluding lockfiles/binaries. Split the branch into smaller PRs or review interactively via subagents.`,
    );
  }

  return {
    mergeBase,
    diffStat,
    allChangedFiles,
    combinedDiff,
  };
}

async function callChatCompletion({ label, systemPrompt, userParts }) {
  const response = await fetch(`${apiBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userParts },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`[${label}] Review LLM API error (${response.status}): ${errText}`);
  }

  const json = await response.json();
  const rawContent = json.choices?.[0]?.message?.content;
  const text = typeof rawContent === 'string' ? rawContent.trim() : '';

  if (!text) {
    throw new Error(
      `[${label}] Review LLM API returned HTTP 200 with empty completion content (finish_reason: ${json.choices?.[0]?.finish_reason || 'unknown'}).`,
    );
  }

  return text;
}

function safeQaImagePart(relPath) {
  if (!relPath || typeof relPath !== 'string' || !relPath.toLowerCase().endsWith('.png')) {
    throw new Error(`Invalid QA image attachment path in manifest: "${relPath}"`);
  }

  if (!fs.existsSync(QA_OUT_DIR)) {
    return null;
  }

  const realQaDir = fs.realpathSync(QA_OUT_DIR);
  const candidate = path.resolve(ROOT_DIR, relPath);
  if (!isInsideDir(candidate, realQaDir) || !fs.existsSync(candidate)) {
    throw new Error(
      `Refusing to upload attachment outside .qa-output/ evidence boundary: "${relPath}"`,
    );
  }

  const realFile = fs.realpathSync(candidate);
  if (!isInsideDir(realFile, realQaDir) || !fs.statSync(realFile).isFile()) {
    throw new Error(
      `Refusing to upload symlinked/non-file attachment outside .qa-output/: "${relPath}"`,
    );
  }

  const b64 = fs.readFileSync(realFile).toString('base64');
  return {
    type: 'image_url',
    image_url: {
      url: `data:image/png;base64,${b64}`,
    },
  };
}

function collectVerifierSourceFiles(allChangedFiles, candidateTexts) {
  const realRoot = fs.realpathSync(ROOT_DIR);
  const requestedPaths = new Set();

  for (const rel of allChangedFiles) {
    if (/\.(ts|tsx|css|mjs|js|json|md|yml|yaml)$/.test(rel) && rel !== 'pnpm-lock.yaml') {
      requestedPaths.add(rel);
    }
  }

  const pathPattern = /\b((?:src|scripts|tools|\.github|\.agents|\.storybook)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+)(?::\d+)?/g;
  for (const text of candidateTexts) {
    let match = pathPattern.exec(text);
    while (match !== null) {
      requestedPaths.add(match[1]);
      match = pathPattern.exec(text);
    }
  }

  const sections = [];
  let usedChars = 0;

  for (const rel of requestedPaths) {
    const candidate = path.resolve(realRoot, rel);
    if (!isInsideDir(candidate, realRoot) || !fs.existsSync(candidate)) continue;
    const realFile = fs.realpathSync(candidate);
    if (!isInsideDir(realFile, realRoot) || !fs.statSync(realFile).isFile()) continue;

    const content = fs.readFileSync(realFile, 'utf8');
    const numbered = content
      .split('\n')
      .map((ln, i) => `${String(i + 1).padStart(4, ' ')} | ${ln}`)
      .join('\n');

    const block = `### File: ${rel}\n\`\`\`\n${numbered}\n\`\`\``;
    if (usedChars + block.length > MAX_VERIFIER_SOURCE_CHARS) {
      sections.push(`### File: ${rel}\n*(Omitted full file dump due to verifier context budget; refer to Git Diff above.)*`);
      continue;
    }
    sections.push(block);
    usedChars += block.length;
  }

  return sections.join('\n\n');
}

async function main() {
  if (!apiKey) {
    if (fs.existsSync(outPath)) {
      fs.rmSync(outPath, { force: true });
    }
    console.error(
      [
        '✖ REVIEW_API_KEY is not set; cannot execute headless API review (pnpm review:api).',
        '  - For interactive agent sessions (Antigravity, Claude Code, Codex, Cursor), follow .agents/skills/review-and-qa/SKILL.md',
        '    using tools/review/prompts/01..05-*.md directly with your active session model.',
        '  - For headless/CI execution, export REVIEW_API_KEY (plus optional REVIEW_API_BASE_URL and REVIEW_MODEL).',
      ].join('\n'),
    );
    process.exit(2);
  }

  const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim();

  const currentRev = computeSourceFingerprint();
  const { diffStat, allChangedFiles, combinedDiff } = buildFullWorkingTreeDiff(
    baseBranch,
    currentRev.untrackedFiles,
  );

  const reviewMd = readTextIfExists(path.join(ROOT_DIR, 'REVIEW.md'));
  const uiSpecMd = readTextIfExists(path.join(ROOT_DIR, 'docs', 'design', 'ui-design-spec.md'));
  const qaPacketRaw = readTextIfExists(QA_PACKET_PATH);
  const qaPacket = qaPacketRaw ? JSON.parse(qaPacketRaw) : null;

  if (!qaPacket) {
    throw new Error(
      'Missing .qa-output/qa-packet.json. Run "pnpm qa:packet" immediately before "pnpm review:api".',
    );
  }

  if (
    !allowStalePacket &&
    qaPacket.sourceFingerprint &&
    qaPacket.sourceFingerprint !== currentRev.sourceFingerprint
  ) {
    throw new Error(
      `Stale .qa-output/qa-packet.json detected (packet fingerprint ${qaPacket.sourceFingerprint.slice(0, 12)} != current working-tree fingerprint ${currentRev.sourceFingerprint.slice(0, 12)}). Re-run "pnpm qa:packet" so visual evidence matches the reviewed source.`,
    );
  }

  console.log(`▶ Running parallel model-agnostic AI review (${model}) on ${branch} vs ${baseBranch}...`);

  const allStories = qaPacket.stories || [];
  const changedCompNames = new Set(
    allChangedFiles
      .filter((f) => f.startsWith('src/components/'))
      .map((f) => f.split('/')[2])
      .filter(Boolean),
  );

  const prioritizedStories = [...allStories].sort((a, b) => {
    const aChanged = Array.from(changedCompNames).some((c) => (a.importPath || '').includes(`/${c}/`))
      ? 0
      : 1;
    const bChanged = Array.from(changedCompNames).some((c) => (b.importPath || '').includes(`/${c}/`))
      ? 0
      : 1;
    return aChanged - bChanged;
  });

  const attachedStoryIds = [];
  const omittedStoryIds = prioritizedStories.slice(MAX_VISUAL_STORIES).map((s) => s.id);

  const visualUserParts = [];
  for (const story of prioritizedStories.slice(0, MAX_VISUAL_STORIES)) {
    let attachedForStory = false;
    if (story.screenshots?.desktop) {
      const img = safeQaImagePart(story.screenshots.desktop);
      if (img) {
        visualUserParts.push({
          type: 'text',
          text: `Story Screenshot (Desktop 1280x800): ${story.title} / ${story.name} (${story.screenshots.desktop})`,
        });
        visualUserParts.push(img);
        attachedForStory = true;
      }
    }
    if (story.screenshots?.mobile) {
      const mobImg = safeQaImagePart(story.screenshots.mobile);
      if (mobImg) {
        visualUserParts.push({
          type: 'text',
          text: `Story Screenshot (Mobile 390x844): ${story.title} / ${story.name} (${story.screenshots.mobile})`,
        });
        visualUserParts.push(mobImg);
        attachedForStory = true;
      }
    }
    if (attachedForStory) {
      attachedStoryIds.push(story.id);
    } else {
      omittedStoryIds.push(story.id);
    }
  }

  for (const appShot of qaPacket.appScreenshots || []) {
    const img = safeQaImagePart(appShot);
    if (img) {
      visualUserParts.push({
        type: 'text',
        text: `Live Integrated <App /> Screenshot: ${appShot}`,
      });
      visualUserParts.push(img);
    }
  }

  const desktopMockups = (qaPacket.mockupReferences || []).slice(0, 4);
  const mobileMockups = (qaPacket.mockupReferences || [])
    .filter((m) => /\bM\d+/.test(m.title))
    .slice(0, 3);
  const tokenMockups = (qaPacket.mockupReferences || []).filter((m) => m.title.includes('tokens'));
  const selectedMockups = Array.from(
    new Map(
      [...desktopMockups, ...mobileMockups, ...tokenMockups].map((m) => [m.screenshot, m]),
    ).values(),
  );

  for (const mock of selectedMockups) {
    const img = safeQaImagePart(mock.screenshot);
    if (img) {
      visualUserParts.push({
        type: 'text',
        text: `Reference Mockup: ${mock.title} (${mock.screenshot})`,
      });
      visualUserParts.push(img);
    }
  }

  const visualCoverageSummary = [
    `- Total stories in QA packet: ${allStories.length}`,
    `- Stories visually attached as PNGs (${attachedStoryIds.length}): ${attachedStoryIds.join(', ') || 'none'}`,
    `- Stories omitted from PNG upload (${omittedStoryIds.length}): ${omittedStoryIds.join(', ') || 'none'}`,
    `- Source fingerprint verified against .qa-output/qa-packet.json: ${currentRev.sourceFingerprint.slice(0, 16)}`,
  ].join('\n');

  const sharedContext = [
    `# Branch: ${branch} (base: ${baseBranch}, HEAD: ${currentRev.headSha.slice(0, 8)})`,
    '## Visual & QA Coverage Accounting',
    visualCoverageSummary,
    '## Diff Summary (merge-base to current working tree, including untracked files)',
    diffStat || '(no tracked diff stat)',
    `Changed files (${allChangedFiles.length}): ${allChangedFiles.join(', ') || 'none'}`,
    '## REVIEW.md Rubric',
    reviewMd,
    '## UI Design Spec Reference',
    uiSpecMd,
    '## QA Evidence Manifest (.qa-output/qa-packet.json)',
    qaPacketRaw,
    '## Full Working-Tree Git Diff (lockfiles & binary PNG/GLB excluded)',
    combinedDiff || '(no source diff)',
  ].join('\n\n');

  const lens1Prompt = readTextIfExists(path.join(PROMPTS_DIR, '01-architecture-and-tests.md'));
  const lens2Prompt = readTextIfExists(path.join(PROMPTS_DIR, '02-ui-spec-and-a11y.md'));
  const lens3Prompt = readTextIfExists(path.join(PROMPTS_DIR, '03-domain-3d-and-perf.md'));
  const lens4Prompt = readTextIfExists(path.join(PROMPTS_DIR, '04-visual-qa-critique.md'));
  const verifierPrompt = readTextIfExists(path.join(PROMPTS_DIR, '05-verifier-synthesizer.md'));

  const [r1, r2, r3, r4] = await Promise.all([
    callChatCompletion({
      label: 'Lens 1 (Architecture & Tests)',
      systemPrompt: lens1Prompt,
      userParts: [{ type: 'text', text: sharedContext }],
    }),
    callChatCompletion({
      label: 'Lens 2 (UI Spec & A11y)',
      systemPrompt: lens2Prompt,
      userParts: [{ type: 'text', text: sharedContext }],
    }),
    callChatCompletion({
      label: 'Lens 3 (3D & Performance)',
      systemPrompt: lens3Prompt,
      userParts: [{ type: 'text', text: sharedContext }],
    }),
    callChatCompletion({
      label: 'Lens 4 (Visual QA Critique)',
      systemPrompt: lens4Prompt,
      userParts: [{ type: 'text', text: sharedContext }, ...visualUserParts],
    }),
  ]);

  console.log('▶ Supplying full referenced source files to Verifier & Synthesizer pass...');
  const verifierSourceDump = collectVerifierSourceFiles(allChangedFiles, [r1, r2, r3, r4]);

  const finalReport = await callChatCompletion({
    label: 'Verifier & Synthesizer',
    systemPrompt: verifierPrompt,
    userParts: [
      {
        type: 'text',
        text: [
          sharedContext,
          '## Full Numbered Source Files (for Verifier false-positive verification)',
          verifierSourceDump || '(no source files referenced)',
          '## Candidate Findings — Lens 1 (Architecture & Tests)',
          r1,
          '## Candidate Findings — Lens 2 (UI Spec & A11y)',
          r2,
          '## Candidate Findings — Lens 3 (3D & Performance)',
          r3,
          '## Candidate Findings — Lens 4 (Visual QA Critique)',
          r4,
        ].join('\n\n'),
      },
    ],
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${finalReport}\n`, 'utf8');
  console.log(`✔ Final AI Review report written to ${path.relative(ROOT_DIR, outPath)}\n`);
  console.log(finalReport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
