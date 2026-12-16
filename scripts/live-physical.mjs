import { _electron as electron } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const app = await electron.launch({
  executablePath:
    process.env.PHYSICAL_APP ?? 'release/mac-arm64/Snap Vanish.app/Contents/MacOS/Snap Vanish',
  args: [],
});
let stopping = false;
process.on('SIGINT', () => {
  stopping = true;
});
const report = {
  started: new Date().toISOString(),
  source: 'physical camera and microphone, packaged app, no audio/video recordings',
  samples: [],
  errors: [],
  completed: false,
};
try {
  const page = await app.firstWindow();
  page.on('pageerror', (error) => report.errors.push(error.message));
  await page.getByRole('button', { name: 'Enable Snap Vanish' }).click();
  await page.getByText('Vision ready', { exact: true }).waitFor({ timeout: 60000 });
  console.log('Physical preview ready. No virtual output connected.');
  const start = Date.now();
  const duration = Number(process.env.PHYSICAL_SECONDS ?? 3600) * 1000;
  while (!stopping && Date.now() - start < duration) {
    const processes = await app.evaluate(({ app }) =>
      app.getAppMetrics().map((m) => ({
        type: m.type,
        cpu: m.cpu.percentCPUUsage,
        memoryKB: m.memory.workingSetSize,
      })),
    );
    const status = await page.locator('.preview-bottom').innerText();
    const fps = await page.locator('.preview-resolution').innerText();
    if (!status.includes('Vision ready'))
      throw new Error(`Physical engine stopped during the soak: ${status}`);
    report.samples.push({
      elapsedSeconds: Math.round((Date.now() - start) / 1000),
      status,
      fps,
      processes,
    });
    await writeFile('docs/measurements/physical-soak.json', JSON.stringify(report, null, 2));
    console.log(
      JSON.stringify({ physicalSeconds: report.samples.at(-1).elapsedSeconds, status, fps }),
    );
    await page.waitForTimeout(Math.min(30000, Math.max(0, duration - (Date.now() - start))));
  }
  report.durationSeconds = Math.round((Date.now() - start) / 1000);
  report.completed =
    !stopping &&
    report.durationSeconds >= Number(process.env.PHYSICAL_SECONDS ?? 3600) &&
    !report.errors.length;
} catch (error) {
  report.errors.push(String(error));
} finally {
  await writeFile('docs/measurements/physical-soak.json', JSON.stringify(report, null, 2));
  await app.close();
}
