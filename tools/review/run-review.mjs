import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PROMPTS_DIR = path.join(ROOT_DIR, 'tools', 'review', 'prompts');
const QA_PACKET_PATH = path.join(ROOT_DIR, '.qa-output', 'qa-packet.json');

const rawArgs = process.argv.slice(2);
const baseIdx = rawArgs.indexOf('--base');
const baseBranch = baseIdx !== -1 && rawArgs[baseIdx + 1] ? rawArgs[baseIdx + 1] : 'main';
const outIdx = rawArgs.indexOf('--out');
const outPath =
  outIdx !== -1 && rawArgs[outIdx + 1]
    ? path.resolve(ROOT_DIR, rawArgs[outIdx + 1])
    : path.join(ROOT_DIR, '.qa-output', 'ai-review-report.md');

const apiKey = process.env.REVIEW_API_KEY;
const apiBaseUrl = (process.env.REVIEW_API_BASE_URL || 'https://api.openai.com/v1').replace(
  /\/+$/,
  '',
);
const model = process.env.REVIEW_MODEL || 'gpt-4.1';

function readTextIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

async function callChatCompletion({ systemPrompt, userParts }) {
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
    throw new Error(`Review LLM API error (${response.status}): ${errText}`);
  }

  const json = await response.json();
  return json.choices?.[0]?.message?.content || '';
}

function imagePartFromFile(relPath) {
  const full = path.join(ROOT_DIR, relPath);
  if (!fs.existsSync(full)) return null;
  const b64 = fs.readFileSync(full).toString('base64');
  return {
    type: 'image_url',
    image_url: {
      url: `data:image/png;base64,${b64}`,
    },
  };
}

async function main() {
  const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim();
  let gitDiff = execFileSync('git', ['diff', `${baseBranch}...HEAD`], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  if (!gitDiff.trim()) {
    gitDiff = execFileSync('git', ['diff', baseBranch], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
    });
  }

  const reviewMd = readTextIfExists(path.join(ROOT_DIR, 'REVIEW.md'));
  const uiSpecMd = readTextIfExists(path.join(ROOT_DIR, 'docs', 'design', 'ui-design-spec.md'));
  const qaPacketRaw = readTextIfExists(QA_PACKET_PATH);
  const qaPacket = qaPacketRaw ? JSON.parse(qaPacketRaw) : null;

  if (!apiKey) {
    console.log(
      [
        'ℹ REVIEW_API_KEY is not set.',
        '  - In interactive agent sessions (Antigravity, Claude Code, Codex, Cursor), follow .agents/skills/review-and-qa/SKILL.md',
        '    using the prompt lenses in tools/review/prompts/01..05-*.md directly with your active session model.',
        '  - In CI or headless API mode, set REVIEW_API_KEY (plus optional REVIEW_API_BASE_URL and REVIEW_MODEL) and re-run.',
      ].join('\n'),
    );
    return;
  }

  console.log(`▶ Running parallel model-agnostic AI review (${model}) on ${branch} vs ${baseBranch}...`);

  const sharedContext = [
    `# Branch: ${branch} (base: ${baseBranch})`,
    '## REVIEW.md Rubric',
    reviewMd,
    '## UI Design Spec Reference',
    uiSpecMd,
    '## QA Evidence Manifest (.qa-output/qa-packet.json)',
    qaPacketRaw || 'No qa-packet.json generated.',
    '## Git Diff',
    gitDiff.slice(0, 140000),
  ].join('\n\n');

  const lens1Prompt = readTextIfExists(path.join(PROMPTS_DIR, '01-architecture-and-tests.md'));
  const lens2Prompt = readTextIfExists(path.join(PROMPTS_DIR, '02-ui-spec-and-a11y.md'));
  const lens3Prompt = readTextIfExists(path.join(PROMPTS_DIR, '03-domain-3d-and-perf.md'));
  const lens4Prompt = readTextIfExists(path.join(PROMPTS_DIR, '04-visual-qa-critique.md'));
  const verifierPrompt = readTextIfExists(path.join(PROMPTS_DIR, '05-verifier-synthesizer.md'));

  const visualUserParts = [{ type: 'text', text: sharedContext }];
  if (qaPacket?.stories?.length) {
    for (const story of qaPacket.stories.slice(0, 8)) {
      if (story.screenshots?.desktop) {
        visualUserParts.push({
          type: 'text',
          text: `Story Screenshot (Desktop 1280x800): ${story.title} / ${story.name} (${story.screenshots.desktop})`,
        });
        const img = imagePartFromFile(story.screenshots.desktop);
        if (img) visualUserParts.push(img);
      }
      if (story.screenshots?.mobile) {
        visualUserParts.push({
          type: 'text',
          text: `Story Screenshot (Mobile 390x844): ${story.title} / ${story.name} (${story.screenshots.mobile})`,
        });
        const mobImg = imagePartFromFile(story.screenshots.mobile);
        if (mobImg) visualUserParts.push(mobImg);
      }
    }
    const desktopMockups = (qaPacket.mockupReferences || []).slice(0, 4);
    const mobileMockups = (qaPacket.mockupReferences || []).filter((m) => /\bM\d+/.test(m.title)).slice(0, 3);
    const tokenMockups = (qaPacket.mockupReferences || []).filter((m) => m.title.includes('tokens'));
    for (const mock of [...desktopMockups, ...mobileMockups, ...tokenMockups]) {
      visualUserParts.push({
        type: 'text',
        text: `Reference Mockup: ${mock.title} (${mock.screenshot})`,
      });
      const img = imagePartFromFile(mock.screenshot);
      if (img) visualUserParts.push(img);
    }
  }

  const [r1, r2, r3, r4] = await Promise.all([
    callChatCompletion({
      systemPrompt: lens1Prompt,
      userParts: [{ type: 'text', text: sharedContext }],
    }),
    callChatCompletion({
      systemPrompt: lens2Prompt,
      userParts: [{ type: 'text', text: sharedContext }],
    }),
    callChatCompletion({
      systemPrompt: lens3Prompt,
      userParts: [{ type: 'text', text: sharedContext }],
    }),
    callChatCompletion({
      systemPrompt: lens4Prompt,
      userParts: visualUserParts,
    }),
  ]);

  console.log('▶ Running Verifier & Synthesizer pass to filter false positives...');
  const finalReport = await callChatCompletion({
    systemPrompt: verifierPrompt,
    userParts: [
      {
        type: 'text',
        text: [
          sharedContext,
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
  fs.writeFileSync(outPath, `${finalReport.trim()}\n`, 'utf8');
  console.log(`✔ Final AI Review report written to ${path.relative(ROOT_DIR, outPath)}\n`);
  console.log(finalReport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
