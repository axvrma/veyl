import { test, expect, _electron as electron } from '@playwright/test';
test('offline desktop capture, room calibration, vanish/reappear, settings and stop', async () => {
  const app = await electron.launch({
    args: [
      '.',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--user-data-dir=/tmp/snap-vanish-e2e',
    ],
    env: { ...process.env },
  });
  try {
    const page = await app.firstWindow();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') console.log('renderer:', m.text());
    });
    await expect(page.getByRole('heading', { name: /Studio\s*✦/ })).toBeVisible();
    expect(await page.evaluate(() => typeof (window as any).require)).toBe('undefined');
    expect(await page.evaluate(() => window.desktop!.nativeCapabilities())).toBe(false);
    expect(await page.evaluate(() => window.desktop!.nativeActivate())).toContain(
      'no signed camera extension',
    );
    await page.context().setOffline(true);
    await page.getByRole('button', { name: 'Enable Snap Vanish' }).click();
    await expect(page.getByText('Visible', { exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.getByText('Vision ready', { exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole('button', { name: /Snap now/ })).toBeDisabled();
    await page.getByRole('button', { name: 'Calibrate room' }).click();
    await expect(page.getByText('CAPTURED', { exact: true })).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: /Snap now/ }).click();
    await expect(page.getByText('Vanishing', { exact: true })).toBeVisible();
    await expect(page.getByText('Invisible', { exact: true })).toBeVisible({ timeout: 6000 });
    await expect(page.getByRole('button', { name: '◌ Silent', exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Reappear/ }).click();
    await expect(page.getByText('Visible', { exact: true })).toBeVisible({ timeout: 6000 });
    await page.getByRole('button', { name: '⚙ Settings', exact: true }).click();
    await page.getByLabel('Particle density').fill('0.5');
    await page
      .getByLabel('Global snap shortcut', { exact: true })
      .fill('CommandOrControl+Shift+InvalidKey');
    await page.getByLabel('Global snap shortcut', { exact: true }).press('Tab');
    await expect(page.getByRole('alert')).toContainText('Shortcut unavailable or invalid');
    await page.getByRole('button', { name: 'Stop all processing' }).click();
    await page.getByRole('button', { name: '◉ Studio', exact: true }).click();
    await expect(page.getByText('Standby', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await app.close();
  }
});
