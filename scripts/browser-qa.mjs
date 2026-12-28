import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORYBOOK_STATIC_DIR = path.join(ROOT_DIR, 'storybook-static');
const QA_OUT_DIR = path.join(ROOT_DIR, '.qa-output');
const MOCKUPS_HTML = path.join(ROOT_DIR, 'docs', 'design', 'mockups', 'index.html');

const rawArgs = process.argv.slice(2);
const captureMode = rawArgs.includes('--capture');
const changedOnly = rawArgs.includes('--changed');
const skipBuild = rawArgs.includes('--skip-build');
const baseArgIdx = rawArgs.indexOf('--base');
const baseBranch = baseArgIdx !== -1 && rawArgs[baseArgIdx + 1] ? rawArgs[baseArgIdx + 1] : 'main';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.ktx2': 'image/ktx2',
  '.hdr': 'application/octet-stream',
  '.wasm': 'application/wasm',
};

const CHROMIUM_ARGS =
  process.platform === 'linux'
    ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
    : [];

function isInsideRoot(targetPath, rootDir) {
  return targetPath === rootDir || targetPath.startsWith(`${rootDir}${path.sep}`);
}

async function mountStaticDirOnOrigin(context, originHost, rootDir) {
  const realRootDir = fs.realpathSync(rootDir);

  await context.route('**/*', async (route) => {
    const reqUrl = new URL(route.request().url());
    if (reqUrl.hostname !== originHost) {
      if (reqUrl.hostname.endsWith('googleapis.com') || reqUrl.hostname.endsWith('gstatic.com')) {
        await route.fulfill({ status: 200, contentType: 'text/css', body: '' });
        return;
      }
      await route.abort();
      return;
    }

    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/') relPath = '/index.html';

    const candidatePath = path.resolve(realRootDir, `.${relPath}`);
    if (!isInsideRoot(candidatePath, realRootDir) || !fs.existsSync(candidatePath)) {
      await route.fulfill({ status: 404, body: 'Not found' });
      return;
    }

    const realTargetPath = fs.realpathSync(candidatePath);
    if (!isInsideRoot(realTargetPath, realRootDir) || fs.statSync(realTargetPath).isDirectory()) {
      await route.fulfill({ status: 404, body: 'Not found' });
      return;
    }

    const ext = path.extname(realTargetPath).toLowerCase();
    await route.fulfill({
      status: 200,
      contentType: MIME_TYPES[ext] || 'application/octet-stream',
      headers: { 'Cache-Control': 'no-store' },
      body: fs.readFileSync(realTargetPath),
    });
  });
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
    sourceFingerprint: hash.digest('hex'),
  };
}

function getChangedFiles(baseRef) {
  try {
    const diffOut = execFileSync('git', ['diff', '--name-only', `${baseRef}...HEAD`], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    }).trim();

    const statusRaw = execFileSync('git', ['status', '--porcelain'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    });

    const uncommitted = statusRaw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const entry = line.slice(3).trim();
        const arrowIdx = entry.indexOf(' -> ');
        return arrowIdx !== -1 ? entry.slice(arrowIdx + 4).trim() : entry;
      });

    return Array.from(new Set([...diffOut.split('\n').filter(Boolean), ...uncommitted]));
  } catch {
    return [];
  }
}

function ensureStorybookBuilt() {
  if (skipBuild && fs.existsSync(path.join(STORYBOOK_STATIC_DIR, 'index.json'))) {
    return;
  }
  console.log('▶ Building static Storybook for real-browser verification...');
  execFileSync('pnpm', ['build-storybook'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
}

function sanitizeFilename(input) {
  return input.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

async function captureMockupReferences(browser, mockupDir) {
  if (!fs.existsSync(MOCKUPS_HTML)) return [];

  fs.mkdirSync(mockupDir, { recursive: true });
  const captured = [];

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });

  try {
    await mountStaticDirOnOrigin(context, 'mockups.local', path.dirname(MOCKUPS_HTML));
    const page = await context.newPage();
    await page.goto('http://mockups.local/index.html', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      const toggle = document.getElementById('annoToggle');
      if (toggle && toggle instanceof HTMLInputElement && toggle.checked) {
        toggle.click();
      }
      document.querySelectorAll('.scaler').forEach((el) => {
        if (el instanceof HTMLElement) {
          el.style.zoom = '1';
        }
      });
    });

    const frames = page.locator('.fw');
    const count = await frames.count();

    for (let i = 0; i < count; i += 1) {
      const fw = frames.nth(i);
      const titleText = (await fw.locator('.cap h3').textContent())?.trim() || `frame_${i + 1}`;
      const frameBox = fw.locator('.frame');
      if ((await frameBox.count()) > 0) {
        const fileName = `${String(i + 1).padStart(2, '0')}_${sanitizeFilename(titleText)}.png`;
        const filePath = path.join(mockupDir, fileName);
        await frameBox.screenshot({ path: filePath });
        captured.push({
          title: titleText,
          screenshot: path.relative(ROOT_DIR, filePath),
        });
      }
    }

    const tokensSection = page.locator('#tokens');
    if ((await tokensSection.count()) > 0) {
      const tokensPath = path.join(mockupDir, 'tokens_and_components.png');
      await tokensSection.screenshot({ path: tokensPath });
      captured.push({
        title: 'Design tokens & core components',
        screenshot: path.relative(ROOT_DIR, tokensPath),
      });
    }

    await page.close();
  } finally {
    await context.close();
  }

  return captured;
}

async function waitForStorybookRenderSettled(page) {
  await page.waitForFunction(
    () => {
      const win = window;
      const preview = win.__STORYBOOK_PREVIEW__;
      const phase = preview?.currentRender?.phase;
      if (phase === 'finished' || phase === 'errored' || phase === 'aborted') {
        return true;
      }

      if (
        document.body.classList.contains('sb-show-errordisplay') ||
        document.body.classList.contains('sb-show-nopreview')
      ) {
        return true;
      }

      if (!preview) {
        const root = document.getElementById('storybook-root');
        return Boolean(root && root.children.length > 0);
      }

      return false;
    },
    { timeout: 15000 },
  );
}

async function inspectStorybookRenderState(page) {
  return page.evaluate(() => {
    const win = window;
    const preview = win.__STORYBOOK_PREVIEW__;
    const phase = preview?.currentRender?.phase || null;
    const errEl = document.querySelector('#error-stack, .sb-errordisplay_main');
    const errText =
      errEl && errEl instanceof HTMLElement && errEl.offsetParent !== null
        ? errEl.innerText.trim()
        : '';
    const isNoPreview = document.body.classList.contains('sb-show-nopreview');
    const isErrorDisplay = document.body.classList.contains('sb-show-errordisplay');

    if (phase === 'errored' || isErrorDisplay) {
      return errText || `Storybook render or play function failed (phase: ${phase || 'errored'}).`;
    }
    if (isNoPreview) {
      return 'Storybook reported sb-show-nopreview (story ID failed to render).';
    }
    return '';
  });
}

async function main() {
  let revisionMeta = { headSha: 'unknown', sourceFingerprint: 'unknown' };
  if (captureMode) {
    fs.rmSync(QA_OUT_DIR, { recursive: true, force: true });
    fs.mkdirSync(path.join(QA_OUT_DIR, 'stories'), { recursive: true });
    try {
      revisionMeta = computeSourceFingerprint();
    } catch {
      // Ignore git fingerprint lookup errors outside git repos
    }
  }

  ensureStorybookBuilt();

  const indexJsonPath = path.join(STORYBOOK_STATIC_DIR, 'index.json');
  if (!fs.existsSync(indexJsonPath)) {
    throw new Error('storybook-static/index.json not found after Storybook build.');
  }

  const indexData = JSON.parse(fs.readFileSync(indexJsonPath, 'utf8'));
  const allStories = Object.values(indexData.entries || {}).filter(
    (entry) => entry.type === 'story',
  );

  const changedFiles = getChangedFiles(baseBranch);
  const globalUiChanged = changedFiles.some(
    (f) => f.startsWith('src/styles/') || f.startsWith('.storybook/'),
  );

  let storiesToRun = allStories;
  if (changedOnly && !globalUiChanged && changedFiles.length > 0) {
    const changedComponents = changedFiles
      .filter((f) => f.startsWith('src/components/'))
      .map((f) => f.split('/')[2])
      .filter(Boolean);

    if (changedComponents.length > 0) {
      const compSet = new Set(changedComponents);
      const filtered = allStories.filter((entry) => {
        const importPath = entry.importPath || '';
        return Array.from(compSet).some((comp) => importPath.includes(`/${comp}/`));
      });
      if (filtered.length > 0) {
        storiesToRun = filtered;
      }
    }
  }

  const browser = await chromium.launch({ headless: true, args: CHROMIUM_ARGS });
  const failures = [];
  const storyReports = [];
  let mockupScreenshots = [];

  try {
    if (storiesToRun.length === 0) {
      console.log('ℹ No Storybook stories found on this branch (0 stories).');
    } else {
      console.log(
        `▶ Running real-browser Chromium play + Axe A11y gate across ${storiesToRun.length} story/stories...`,
      );

      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 2,
        reducedMotion: 'reduce',
      });

      try {
        await mountStaticDirOnOrigin(context, 'storybook.local', STORYBOOK_STATIC_DIR);

        for (const story of storiesToRun) {
          const page = await context.newPage();
          const pageErrors = [];
          const consoleErrors = [];
          const httpFailures = [];

          page.on('pageerror', (err) => {
            pageErrors.push(err.message);
          });
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              consoleErrors.push(msg.text());
            }
          });
          page.on('response', (res) => {
            const resUrl = new URL(res.url());
            if (resUrl.hostname === 'storybook.local' && res.status() >= 400) {
              httpFailures.push(`HTTP ${res.status()} on ${resUrl.pathname}`);
            }
          });

          const playUrl = `http://storybook.local/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`;
          await page.goto(playUrl, { waitUntil: 'load' });
          await waitForStorybookRenderSettled(page);
          await page.waitForFunction(
            () => !document.querySelector('[data-qa-loading="true"], [data-testid="piece-loading"]'),
            { timeout: 10000 },
          );

          const sbErrorText = await inspectStorybookRenderState(page);

          const axeResults = await new AxeBuilder({ page })
            .include('#storybook-root')
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze();

          const storyScreenshots = {};
          if (captureMode) {
            const cleanUrl = `${playUrl}&embed=true`;
            await page.goto(cleanUrl, { waitUntil: 'load' });
            await waitForStorybookRenderSettled(page);
            await page.waitForFunction(
              () => !document.querySelector('[data-qa-loading="true"], [data-testid="piece-loading"]'),
              { timeout: 10000 },
            );
            await page.evaluate(
              () =>
                new Promise((resolve) => {
                  requestAnimationFrame(() => requestAnimationFrame(resolve));
                }),
            );

            const desktopFile = path.join(
              QA_OUT_DIR,
              'stories',
              `${sanitizeFilename(story.id)}__desktop.png`,
            );
            await page.screenshot({ path: desktopFile });
            storyScreenshots.desktop = path.relative(ROOT_DIR, desktopFile);

            await page.setViewportSize({ width: 390, height: 844 });
            await page.waitForTimeout(80);
            const mobileFile = path.join(
              QA_OUT_DIR,
              'stories',
              `${sanitizeFilename(story.id)}__mobile.png`,
            );
            await page.screenshot({ path: mobileFile });
            storyScreenshots.mobile = path.relative(ROOT_DIR, mobileFile);
            await page.setViewportSize({ width: 1280, height: 800 });
          }

          const axeViolations = axeResults.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            help: v.help,
            nodes: v.nodes.map((n) => ({
              target: n.target,
              failureSummary: n.failureSummary,
            })),
          }));

          const hasFailure =
            Boolean(sbErrorText) ||
            pageErrors.length > 0 ||
            consoleErrors.length > 0 ||
            httpFailures.length > 0 ||
            axeViolations.length > 0;

          if (hasFailure) {
            failures.push({
              storyId: story.id,
              title: `${story.title} / ${story.name}`,
              sbErrorText,
              pageErrors,
              consoleErrors,
              httpFailures,
              axeViolations,
            });
            console.error(`  ✖ ${story.title} / ${story.name}`);
          } else {
            console.log(`  ✔ ${story.title} / ${story.name}`);
          }

          storyReports.push({
            id: story.id,
            title: story.title,
            name: story.name,
            importPath: story.importPath,
            passed: !hasFailure,
            pageErrors,
            consoleErrors,
            httpFailures,
            axeViolationCount: axeViolations.length,
            axeViolations,
            screenshots: storyScreenshots,
          });

          await page.close();
        }
      } finally {
        await context.close();
      }
    }

    if (captureMode) {
      console.log('▶ Capturing reference visual mockups...');
      mockupScreenshots = await captureMockupReferences(
        browser,
        path.join(QA_OUT_DIR, 'mockups'),
      );
    }
  } finally {
    await browser.close();
  }

  if (captureMode) {
    let diffStat = '';
    let branchName = 'unknown';
    try {
      branchName = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
        cwd: ROOT_DIR,
        encoding: 'utf8',
      }).trim();
      diffStat = execFileSync('git', ['diff', '--stat', `${baseBranch}...HEAD`], {
        cwd: ROOT_DIR,
        encoding: 'utf8',
      }).trim();
    } catch {
      // Ignore git metadata errors outside branch comparisons
    }

    const manifest = {
      generatedAt: new Date().toISOString(),
      branch: branchName,
      baseBranch,
      headSha: revisionMeta.headSha,
      sourceFingerprint: revisionMeta.sourceFingerprint,
      changedFiles,
      diffStat,
      summary: {
        totalStoriesTested: storyReports.length,
        passedStories: storyReports.filter((s) => s.passed).length,
        failedStories: failures.length,
        mockupReferenceCount: mockupScreenshots.length,
      },
      stories: storyReports,
      mockupReferences: mockupScreenshots,
    };

    const manifestPath = path.join(QA_OUT_DIR, 'qa-packet.json');
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    console.log(`✔ QA evidence packet written to ${path.relative(ROOT_DIR, manifestPath)}`);
  }

  if (failures.length > 0) {
    console.error(`\nReal-browser QA gate failed on ${failures.length} story/stories:\n`);
    for (const f of failures) {
      console.error(`  ✖ ${f.title} (${f.storyId})`);
      if (f.sbErrorText) console.error(`      Storybook error: ${f.sbErrorText}`);
      for (const pe of f.pageErrors) {
        console.error(`      Runtime error: ${pe}`);
      }
      for (const ce of f.consoleErrors || []) {
        console.error(`      Console error: ${ce}`);
      }
      for (const hf of f.httpFailures || []) {
        console.error(`      Asset error: ${hf}`);
      }
      for (const v of f.axeViolations) {
        console.error(`      Axe [${v.impact}] ${v.id}: ${v.help}`);
        for (const n of v.nodes) {
          console.error(`        Target: ${n.target.join(', ')} — ${n.failureSummary}`);
        }
      }
    }
    process.exit(1);
  }

  console.log('✔ Real-browser Chromium + Axe A11y gate passed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
