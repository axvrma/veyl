import { _electron as electron } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const app = await electron.launch({
  executablePath: process.env.PHYSICAL_APP,
  args: process.env.PHYSICAL_APP ? [] : ['.'],
});
const report = {
  started: new Date().toISOString(),
  build: process.env.PHYSICAL_APP ? 'packaged' : 'development',
};
try {
  const page = await app.firstWindow();
  report.events = [];
  page.on('pageerror', (error) =>
    report.events.push({ type: 'pageerror', message: error.message }),
  );
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()))
      report.events.push({ type: message.type(), message: message.text() });
  });
  await page.getByRole('button', { name: 'Enable Snap Vanish' }).waitFor();
  report.permissions = await app.evaluate(({ systemPreferences }) => ({
    camera: systemPreferences.getMediaAccessStatus('camera'),
    microphone: systemPreferences.getMediaAccessStatus('microphone'),
  }));
  console.log('PERMISSIONS', report.permissions);
  await page.evaluate(() => {
    globalThis.visionEvents = [];
    const OriginalWorker = window.Worker;
    window.Worker = class extends OriginalWorker {
      postMessage(message, transfer) {
        if (message.type === 'init') this.kind = message.kind;
        super.postMessage(message, transfer);
      }
      constructor(...args) {
        super(...args);
        this.addEventListener('message', ({ data }) => {
          globalThis.visionEvents.push({
            at: performance.now(),
            kind: this.kind,
            type: data.type,
            latency: data.latency,
            delegate: data.delegate,
          });
        });
      }
    };
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    globalThis.captureStates = [];
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      globalThis.captureStates.push({
        stage: 'requested',
        video: !!constraints.video,
        audio: !!constraints.audio,
      });
      try {
        const stream = await get(constraints);
        globalThis.captureStates.push({
          stage: 'opened',
          tracks: stream.getTracks().map((t) => ({
            kind: t.kind,
            label: t.label,
            state: t.readyState,
            enabled: t.enabled,
            muted: t.muted,
            settings: Object.fromEntries(
              Object.entries(t.getSettings()).filter(([key]) =>
                ['width', 'height', 'frameRate', 'sampleRate', 'channelCount'].includes(key),
              ),
            ),
          })),
        });
        return stream;
      } catch (error) {
        globalThis.captureStates.push({ stage: 'failed', message: String(error) });
        throw error;
      }
    };
  });
  await page.getByRole('button', { name: 'Enable Snap Vanish' }).click();
  report.samples = [];
  for (let i = 0; i < Number(process.env.PHYSICAL_SECONDS ?? 30); i++) {
    await page.waitForTimeout(1000);
    report.samples.push({ second: i + 1, ui: await page.locator('body').innerText() });
  }
  report.capture = await page.evaluate(() => globalThis.captureStates);
  report.vision = await page.evaluate(() => globalThis.visionEvents);
  report.ui = await page.locator('body').innerText();
  if (report.ui.includes('Vision ready')) {
    await page.getByRole('button', { name: '▥ Diagnostics', exact: true }).click();
    await page.waitForTimeout(1800);
    report.diagnostics = await page.locator('.diagnostics').innerText();
  }
  report.passed = report.ui.includes('Vision ready') && !report.ui.includes('Stopped safely');
} catch (error) {
  report.error = String(error);
} finally {
  await app.close();
  await writeFile(
    'docs/measurements/physical-' + report.build + '.json',
    JSON.stringify(report, null, 2),
  );
  if (!report.passed) process.exitCode = 1;
}
