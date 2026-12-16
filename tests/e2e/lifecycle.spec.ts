import { test, expect, _electron as electron } from '@playwright/test';
test('rapid cancellation and device restart release every acquired camera and microphone track', async () => {
  const app = await electron.launch({
    args: [
      '.',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--user-data-dir=/tmp/snap-vanish-lifecycle',
    ],
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByRole('heading', { name: /Studio\s*✦/ })).toBeVisible();
    await page.evaluate(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      (globalThis as any).acquired = [];
      (globalThis as any).enumerations = 0;
      const enumerate = navigator.mediaDevices.enumerateDevices.bind(navigator.mediaDevices);
      navigator.mediaDevices.enumerateDevices = async () => {
        const devices = await enumerate();
        (globalThis as any).enumerations++;
        return devices;
      };
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        const stream = await original(constraints);
        (globalThis as any).acquired.push(stream);
        return stream;
      };
    });
    await page.getByRole('button', { name: 'Enable Snap Vanish' }).click();
    await page.getByRole('switch', { name: 'Enable engine' }).click();
    await page.getByRole('button', { name: 'Enable Snap Vanish' }).click();
    await expect(page.getByText('Vision ready', { exact: true })).toBeVisible({ timeout: 30000 });
    const cameras = page.getByLabel('CAMERA', { exact: true });
    const options = await cameras.locator('option').all();
    if (options.length > 1) {
      const selectedCamera = (await options[1].getAttribute('value')) ?? '';
      await cameras.selectOption(selectedCamera);
      await expect(page.getByText('Vision ready', { exact: true })).toBeVisible({ timeout: 30000 });
      await expect(page.getByText('Engine enabled', { exact: true })).toBeVisible();
      const before = await page.evaluate(() => (globalThis as any).enumerations);
      await page.evaluate(() => navigator.mediaDevices.dispatchEvent(new Event('devicechange')));
      await expect
        .poll(() => page.evaluate(() => (globalThis as any).enumerations))
        .toBeGreaterThan(before);
      await expect(cameras).toHaveValue(selectedCamera);
    }
    await app.evaluate(({ powerMonitor }) => powerMonitor.emit('suspend'));
    await expect(page.getByText('Standby', { exact: true })).toBeVisible();
    await app.evaluate(({ powerMonitor }) => powerMonitor.emit('resume'));
    await expect(
      page.getByText('System resumed. Enable the engine when you are ready.', { exact: true }),
    ).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            (globalThis as any).acquired
              .flatMap((s: MediaStream) => s.getTracks())
              .filter((t: MediaStreamTrack) => t.readyState !== 'ended').length,
        ),
      )
      .toBe(0);
  } finally {
    await app.close();
  }
});
