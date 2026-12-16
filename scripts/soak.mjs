import { _electron as electron } from '@playwright/test';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
let aborted = false;
process.on('SIGINT', () => {
  aborted = true;
});
const seconds = Number(process.env.SOAK_SECONDS ?? 3600);
const interval = Math.min(30, seconds);
await mkdir('docs/measurements', { recursive: true });
const app = await electron.launch({
  args: [
    '.',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--user-data-dir=/tmp/snap-vanish-soak',
  ],
  env: { ...process.env },
});
const report = {
  build: await readFile('out/renderer/index.html', 'utf8'),
  started: new Date().toISOString(),
  fixture: 'Chromium synthetic camera and audio, no human or room fixture',
  requestedSeconds: seconds,
  completed: false,
  errors: [],
  samples: [],
};
try {
  const page = await app.firstWindow();
  page.on('pageerror', (e) => report.errors.push(e.message));
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Enable Snap Vanish' }).click();
  await page.getByText('Vision ready', { exact: true }).waitFor({ timeout: 45000 });
  await page.getByRole('button', { name: 'Calibrate room' }).click();
  await page.getByText('CAPTURED', { exact: true }).waitFor({ timeout: 15000 });
  const start = Date.now();
  for (let iteration = 0; !aborted && Date.now() - start < seconds * 1000; iteration++) {
    await page.getByRole('button', { name: iteration % 2 === 0 ? /Snap now/ : /Reappear/ }).click();
    await page
      .getByText(iteration % 2 === 0 ? 'Invisible' : 'Visible', { exact: true })
      .waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: '▥ Diagnostics', exact: true }).click();
    await page.waitForTimeout(1600);
    const metrics = await page.locator('.diagnostics').innerText();
    const processes = await app.evaluate(({ app }) =>
      app.getAppMetrics().map((m) => ({
        type: m.type,
        cpu: m.cpu.percentCPUUsage,
        memoryKB: m.memory.workingSetSize,
      })),
    );
    report.samples.push({
      elapsedSeconds: Math.round((Date.now() - start) / 1000),
      metrics,
      processes,
    });
    await page.getByRole('button', { name: '◉ Studio', exact: true }).click();
    await writeFile('docs/measurements/soak.json', JSON.stringify(report, null, 2));
    console.log(
      JSON.stringify({
        sample: iteration,
        seconds: report.samples.at(-1).elapsedSeconds,
        totalMB: Math.round(processes.reduce((s, m) => s + m.memoryKB, 0) / 1024),
      }),
    );
    await page.waitForTimeout(
      Math.min(interval * 1000, Math.max(0, seconds * 1000 - (Date.now() - start))),
    );
  }
  report.completed = !aborted && report.errors.length === 0;
  report.durationSeconds = Math.round((Date.now() - start) / 1000);
} catch (error) {
  report.errors.push(String(error));
} finally {
  report.finished = new Date().toISOString();
  await writeFile('docs/measurements/soak.json', JSON.stringify(report, null, 2));
  await app.close();
  console.log('SOAK COMPLETE', report.completed);
}
