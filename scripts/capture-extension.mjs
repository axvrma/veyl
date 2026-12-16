import { openExtensionBrowser } from './extension-browser.mjs';
import { writeFile } from 'node:fs/promises';
import sharp from '../website/node_modules/sharp/lib/index.js';
const app = await openExtensionBrowser();
try {
  const popup = await app.context.newPage();
  await popup.setViewportSize({ width: 331, height: 330 });
  await popup.goto(`chrome-extension://${app.extensionId}/popup.html`);
  await popup.locator('img').evaluate((img) => img.decode());
  const shot = await popup.screenshot({ clip: await popup.locator('body').boundingBox() });
  await sharp(shot).webp({ quality: 95 }).toFile('website/public/assets/popup.webp');
  const page = await app.context.newPage();
  await page.setViewportSize({ width: 1280, height: 1280 });
  await page.route('https://meet.google.com/veyl-screenshot', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>Local extension screenshot fixture</title><body><h1>Local extension UI fixture</h1></body></html>',
    }),
  );
  await page.goto('https://meet.google.com/veyl-screenshot');
  const panel = page.locator('#snap-vanish-studio');
  await panel.waitFor();
  await panel.locator('img').evaluate((img) => img.decode());
  const controls = await panel.screenshot();
  await sharp(controls).webp({ quality: 95 }).toFile('website/public/assets/controls.webp');
  await writeFile(
    'docs/design/extension-screenshots.json',
    JSON.stringify(
      {
        at: new Date().toISOString(),
        extensionId: app.extensionId,
        version: '0.2.0',
        source:
          'Actual installed extension in a fresh Chrome for Testing profile. Camera and microphone were never enabled. Panel captured on a locally fulfilled Meet URL, not an authenticated meeting.',
        popup: await popup.locator('body').boundingBox(),
        controls: await panel.boundingBox(),
      },
      null,
      2,
    ) + '\n',
  );
  console.log('Captured genuine VEYL popup and in-tab controls, no capture permission requested.');
} finally {
  await app.close();
}
