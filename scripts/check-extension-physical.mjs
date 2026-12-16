import { openExtensionBrowser } from './extension-browser.mjs';
import { writeFile } from 'node:fs/promises';
const app = await openExtensionBrowser();
const report = {
  at: new Date().toISOString(),
  source:
    'fresh browser, physical camera/microphone, local extension demo only; no recording or meeting transmission',
  passed: false,
};
try {
  const page = app.context.pages()[0] || (await app.context.newPage());
  await page.goto(`chrome-extension://${app.extensionId}/demo.html`);
  console.log(
    'Local extension demo opened. Browser or macOS may request camera/microphone approval.',
  );
  await page.getByRole('button', { name: 'Enable for this tab', exact: true }).click();
  await page
    .getByRole('button', { name: 'Capture empty room', exact: true })
    .waitFor({ state: 'visible' });
  await page.waitForFunction(
    () => !document.querySelector('[data-action="calibrate"]').disabled,
    {},
    { timeout: 60000 },
  );
  await page.getByRole('button', { name: 'Connect simulated call', exact: true }).click();
  await page.getByText('Processed stream connected', { exact: true }).waitFor({ timeout: 15000 });
  console.log('Physical processed stream connected locally.');
  await page.waitForTimeout(15000);
  report.diagnostics = await page.locator('[data-diagnostics]').textContent();
  report.devices = await page.evaluate(async () =>
    (await navigator.mediaDevices.enumerateDevices()).map((device) => ({
      kind: device.kind,
      label: device.label,
    })),
  );
  report.received = await page.evaluate(() =>
    document
      .querySelector('#received')
      .srcObject.getTracks()
      .map((track) => ({
        kind: track.kind,
        state: track.readyState,
        settings: track.getSettings(),
      })),
  );
  await page.getByText('Mute processed microphone', { exact: true }).click();
  await page.waitForTimeout(1000);
  report.mutedLevel = await page.locator('#audio-state').textContent();
  await page.getByRole('button', { name: 'Stop camera & microphone', exact: true }).click();
  report.stopped = await page.evaluate(() =>
    document
      .querySelector('#received')
      .srcObject.getTracks()
      .every((track) => track.readyState === 'ended'),
  );
  report.passed = report.stopped && report.mutedLevel === 'Microphone level: 0.00000';
} catch (error) {
  report.error = String(error);
} finally {
  await writeFile(
    'docs/measurements/extension-physical.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(JSON.stringify(report, null, 2));
  await app.close();
  if (!report.passed) process.exitCode = 1;
}
