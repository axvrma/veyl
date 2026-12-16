import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ headless: false });
await mkdir('docs/design/screenshots', { recursive: true });
try {
  const page = await browser.newPage();
  const report = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('http://127.0.0.1:4173/');
    for (const selector of ['.hero-preview', '.demo-shell', '.showcase', '#install'])
      await page.locator(selector).scrollIntoViewIfNeeded();
    await page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    await page.screenshot({ path: `docs/design/screenshots/home-${width}.png`, fullPage: true });
    await page.screenshot({ path: `docs/design/screenshots/hero-${width}.png` });
    report.push({
      width,
      overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      brokenImages: await page.evaluate(() =>
        [...document.images].filter((img) => !img.naturalWidth).map((img) => img.src),
      ),
    });
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  for (const route of ['engineering', 'privacy']) {
    await page.goto(`http://127.0.0.1:4173/${route}`);
    await page.screenshot({ path: `docs/design/screenshots/${route}.png`, fullPage: true });
  }
  await page.goto('http://127.0.0.1:4173/#experience');
  await page.locator('.demo-shell').scrollIntoViewIfNeeded();
  await page.waitForFunction(
    () => document.querySelector('.demo-shell')?.getAttribute('data-mode') === 'webgl',
  );
  await page.getByRole('button', { name: 'Snap', exact: true }).click();
  await page.waitForTimeout(1100);
  await page
    .locator('.demo-shell')
    .screenshot({ path: 'docs/design/screenshots/demo-transition.png' });
  await page.waitForFunction(
    () => document.querySelector('.demo-shell')?.getAttribute('data-state') === 'Invisible',
  );
  await page
    .locator('.demo-shell')
    .screenshot({ path: 'docs/design/screenshots/demo-invisible.png' });
  await page.getByRole('button', { name: 'Snap again', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('.demo-shell')?.getAttribute('data-state') === 'Visible',
  );
  await page
    .locator('.demo-shell')
    .screenshot({ path: 'docs/design/screenshots/demo-visible.png' });
  await writeFile(
    'docs/design/visual-qa.json',
    JSON.stringify({ at: new Date().toISOString(), viewports: report, errors }, null, 2) + '\n',
  );
  if (errors.length || report.some((entry) => entry.overflow || entry.brokenImages.length))
    throw new Error('Visual QA found page errors, overflow or broken images');
} finally {
  await browser.close();
}
