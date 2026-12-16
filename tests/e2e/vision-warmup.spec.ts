import { test, expect, _electron as electron } from '@playwright/test';

test('first vision inference may warm up without weakening the steady-state watchdog', async () => {
  const app = await electron.launch({
    args: [
      '.',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--user-data-dir=/tmp/snap-vanish-warmup',
    ],
  });
  try {
    const page = await app.firstWindow();
    await page.getByRole('button', { name: 'Enable Snap Vanish' }).waitFor();
    await page.evaluate(() => {
      const capture = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        // An interactive microphone permission prompt must not consume the model budget.
        if (constraints?.audio) await new Promise((resolve) => setTimeout(resolve, 16000));
        return capture(constraints);
      };
      const OriginalWorker = window.Worker;
      window.Worker = class extends OriginalWorker {
        private firstHand = true;
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options);
          this.addEventListener('message', (event) => {
            if (event.data.type !== 'hands') return;
            if (this.firstHand) {
              this.firstHand = false;
              event.stopImmediatePropagation();
              setTimeout(
                () => this.dispatchEvent(new MessageEvent('message', { data: event.data })),
                3500,
              );
            } else if ((globalThis as any).stallHands) event.stopImmediatePropagation();
          });
        }
      };
    });
    await page.getByRole('button', { name: 'Enable Snap Vanish' }).click();
    await expect(page.getByText('Vision ready', { exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText('Engine enabled', { exact: true })).toBeVisible();
    await page.evaluate(() => ((globalThis as any).stallHands = true));
    await expect(page.getByRole('alert')).toContainText('Hand inference stalled', {
      timeout: 6000,
    });
    await expect(page.getByText('Stopped safely', { exact: true })).toBeVisible();
    await expect(page.getByText('Devices inactive', { exact: true })).toBeVisible();
  } finally {
    await app.close();
  }
});
