import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const QA_APP_DIR = path.join(ROOT_DIR, '.qa-output', 'app');

const rawArgs = process.argv.slice(2);
const captureMode = rawArgs.includes('--capture');
const skipBuild = rawArgs.includes('--skip-build');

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

async function mountAppDist(context, originHost, rootDir) {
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

function ensureAppBuilt() {
  if (skipBuild && fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    return;
  }
  console.log('▶ Building production Vite app for live browser E2E verification...');
  execFileSync('pnpm', ['build'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
}

async function waitForLoadingSettled(page) {
  await page.waitForFunction(
    () => !document.querySelector('[data-qa-loading="true"], [data-testid="piece-loading"]'),
    { timeout: 12000 },
  );
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

async function checkNoAlertsOrAxeViolations(page, stepLabel, failures) {
  const alerts = page.locator('[role="alert"]');
  const alertCount = await alerts.count();
  if (alertCount > 0) {
    for (let i = 0; i < alertCount; i += 1) {
      const text = (await alerts.nth(i).innerText()).trim().replace(/\s+/g, ' ');
      failures.push(`[${stepLabel}] Unexpected UI error alert rendered: "${text}"`);
    }
  }

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  for (const v of axe.violations) {
    const targets = v.nodes.map((n) => n.target.join(', ')).join(' | ');
    failures.push(`[${stepLabel}] Axe [${v.impact}] ${v.id}: ${v.help} (${targets})`);
  }
}

async function exerciseCanvasIfPresent(page, stepLabel, failures) {
  const canvas = page.locator('canvas').first();
  if ((await canvas.count()) === 0) {
    return false;
  }

  const box = await canvas.boundingBox();
  if (!box || box.width < 100 || box.height < 100) {
    failures.push(
      `[${stepLabel}] <canvas> rendered with collapsed dimensions: ${JSON.stringify(box)}`,
    );
    return true;
  }

  const cx = box.x + box.width * 0.5;
  const cy = box.y + box.height * 0.5;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 90, cy - 35, { steps: 6 });
  await page.mouse.up();
  await page.mouse.wheel(0, -160);
  await page.waitForTimeout(100);
  return true;
}

async function main() {
  ensureAppBuilt();

  if (captureMode) {
    fs.mkdirSync(QA_APP_DIR, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true, args: CHROMIUM_ARGS });
  const failures = [];
  const capturedAppScreenshots = [];

  try {
    console.log('▶ Running live <App /> real-browser interactive E2E, round-trip & console gate...');

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });

    await mountAppDist(context, 'app.local', DIST_DIR);
    const page = await context.newPage();

    page.on('pageerror', (err) => {
      failures.push(`[Uncaught PageError] ${err.stack || err.message}`);
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        failures.push(`[Console Error] ${msg.text()}`);
      }
    });

    page.on('response', (res) => {
      const url = new URL(res.url());
      if (url.hostname === 'app.local' && res.status() >= 400) {
        failures.push(`[HTTP ${res.status()}] Failed local app asset request: ${url.pathname}`);
      }
    });

    await page.goto('http://app.local/', { waitUntil: 'load' });
    await waitForLoadingSettled(page);
    await checkNoAlertsOrAxeViolations(page, '1. Initial App Load (Desktop 1280x800)', failures);

    if (captureMode) {
      const shot = path.join(QA_APP_DIR, '01_app_initial_desktop.png');
      await page.screenshot({ path: shot });
      capturedAppScreenshots.push(path.relative(ROOT_DIR, shot));
    }

    const leafRows = page.locator('[role="treeitem"]:not([aria-expanded])');
    const rowCount = await leafRows.count();

    if (rowCount >= 2) {
      let firstRowIdx = 0;
      for (let i = 0; i < rowCount; i += 1) {
        const label = (await leafRows.nth(i).getAttribute('aria-label')) || '';
        if (/great helm/i.test(label)) {
          firstRowIdx = i;
          break;
        }
      }
      const secondRowIdx = firstRowIdx === 0 ? Math.min(4, rowCount - 1) : 0;

      const firstLabel =
        (await leafRows.nth(firstRowIdx).getAttribute('aria-label')) || `item-${firstRowIdx}`;
      const secondLabel =
        (await leafRows.nth(secondRowIdx).getAttribute('aria-label')) || `item-${secondRowIdx}`;

      await leafRows.nth(firstRowIdx).click();
      await waitForLoadingSettled(page);
      if ((await leafRows.nth(firstRowIdx).getAttribute('aria-selected')) !== 'true') {
        failures.push(`[2. First Selection] Expected "${firstLabel}" to have aria-selected="true"`);
      }
      await exerciseCanvasIfPresent(page, `2. First Selection (${firstLabel})`, failures);
      await checkNoAlertsOrAxeViolations(page, `2. First Selection (${firstLabel})`, failures);

      if (captureMode) {
        const shot = path.join(QA_APP_DIR, '02_app_first_selection_desktop.png');
        await page.screenshot({ path: shot });
        capturedAppScreenshots.push(path.relative(ROOT_DIR, shot));
      }

      await leafRows.nth(secondRowIdx).click();
      await waitForLoadingSettled(page);
      if ((await leafRows.nth(secondRowIdx).getAttribute('aria-selected')) !== 'true') {
        failures.push(
          `[3. Second Selection] Expected "${secondLabel}" to have aria-selected="true"`,
        );
      }
      await exerciseCanvasIfPresent(page, `3. Second Selection (${secondLabel})`, failures);
      await checkNoAlertsOrAxeViolations(page, `3. Second Selection (${secondLabel})`, failures);

      for (let i = 0; i < rowCount; i += 1) {
        if (i === firstRowIdx || i === secondRowIdx) continue;
        const rowLabel =
          (await leafRows.nth(i).getAttribute('aria-label')) || `item-${i}`;
        await leafRows.nth(i).click();
        await waitForLoadingSettled(page);
        if ((await leafRows.nth(i).getAttribute('aria-selected')) !== 'true') {
          failures.push(
            `[3.${i} All-Pieces Sweep] Expected "${rowLabel}" to have aria-selected="true"`,
          );
        }
        const hasCanvas = await exerciseCanvasIfPresent(
          page,
          `3.${i} All-Pieces Sweep (${rowLabel})`,
          failures,
        );
        if (!hasCanvas) {
          failures.push(
            `[3.${i} All-Pieces Sweep] Expected WebGL <canvas> to mount for "${rowLabel}"`,
          );
        }
        const alerts = await page.locator('[role="alert"]').count();
        if (alerts > 0) {
          failures.push(
            `[3.${i} All-Pieces Sweep] Unexpected error alert while rendering "${rowLabel}"`,
          );
        }
      }

      await leafRows.nth(firstRowIdx).click();
      await waitForLoadingSettled(page);
      if ((await leafRows.nth(firstRowIdx).getAttribute('aria-selected')) !== 'true') {
        failures.push(
          `[4. Round-Trip Re-selection] Expected "${firstLabel}" to have aria-selected="true"`,
        );
      }
      await exerciseCanvasIfPresent(
        page,
        `4. Round-Trip Re-selection (${firstLabel} after ${secondLabel})`,
        failures,
      );
      await checkNoAlertsOrAxeViolations(
        page,
        `4. Round-Trip Re-selection (${firstLabel} after ${secondLabel})`,
        failures,
      );

      if (captureMode) {
        const shot = path.join(QA_APP_DIR, '03_app_roundtrip_reselection_desktop.png');
        await page.screenshot({ path: shot });
        capturedAppScreenshots.push(path.relative(ROOT_DIR, shot));
      }

      await page.keyboard.press('Escape');
      await waitForLoadingSettled(page);
      if ((await leafRows.nth(firstRowIdx).getAttribute('aria-selected')) !== 'false') {
        failures.push(`[5. Escape Deselect] Expected "${firstLabel}" to have aria-selected="false"`);
      }
      await checkNoAlertsOrAxeViolations(page, '5. Escape Deselect', failures);

      await leafRows.nth(firstRowIdx).click();
      await waitForLoadingSettled(page);
      if ((await leafRows.nth(firstRowIdx).getAttribute('aria-selected')) !== 'true') {
        failures.push(
          `[6. Re-selection After Escape] Expected "${firstLabel}" to have aria-selected="true"`,
        );
      }
      await checkNoAlertsOrAxeViolations(
        page,
        `6. Re-selection After Escape (${firstLabel})`,
        failures,
      );
    }

    await page.keyboard.press('l');
    await page.waitForTimeout(80);
    await checkNoAlertsOrAxeViolations(page, '7. Collapsed Rail (L shortcut)', failures);

    await page.keyboard.press('l');
    await page.waitForTimeout(80);

    const searchbox = page.getByRole('searchbox');
    if ((await searchbox.count()) > 0) {
      await page.keyboard.press('/');
      await searchbox.fill('helm');
      await page.waitForTimeout(80);
      await checkNoAlertsOrAxeViolations(page, '8. Search Filter ("helm")', failures);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await waitForLoadingSettled(page);
    await checkNoAlertsOrAxeViolations(page, '9. Mobile Viewport Resize (390x844)', failures);

    if (captureMode) {
      const shot = path.join(QA_APP_DIR, '04_app_mobile_viewport.png');
      await page.screenshot({ path: shot });
      capturedAppScreenshots.push(path.relative(ROOT_DIR, shot));
    }

    await context.close();
  } finally {
    await browser.close();
  }

  if (captureMode && capturedAppScreenshots.length > 0) {
    const packetPath = path.join(ROOT_DIR, '.qa-output', 'qa-packet.json');
    if (fs.existsSync(packetPath)) {
      const packet = JSON.parse(fs.readFileSync(packetPath, 'utf8'));
      packet.appScreenshots = capturedAppScreenshots;
      fs.writeFileSync(packetPath, `${JSON.stringify(packet, null, 2)}\n`, 'utf8');
    }
    console.log(
      `✔ Captured ${capturedAppScreenshots.length} live <App /> screenshots into .qa-output/app/`,
    );
  }

  if (failures.length > 0) {
    console.error(`\nLive <App /> browser E2E gate failed with ${failures.length} issue(s):\n`);
    for (const f of failures) {
      console.error(`  ✖ ${f}`);
    }
    console.error('');
    process.exit(1);
  }

  console.log('✔ Live <App /> browser E2E, round-trip interaction, Axe A11y & zero-console-error gate passed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
