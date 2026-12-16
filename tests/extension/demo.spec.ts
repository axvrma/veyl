import { test, expect } from './fixtures';

test('bundled demo keeps controls stacked and contained at normal, narrow and zoomed widths', async ({
  page,
  extensionBrowser,
}) => {
  await page.goto(`chrome-extension://${extensionBrowser.extensionId}/demo.html`);
  const panel = page.locator('#snap-vanish-studio');
  for (const width of [1280, 900, 640, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(panel.locator('.sv-body')).toHaveCSS('display', 'block');
    const bounds = await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('#snap-vanish-studio')!;
      const rect = root.getBoundingClientRect();
      const preview = root.querySelector('canvas')!.getBoundingClientRect();
      const status = root.querySelector('[data-status]')!.getBoundingClientRect();
      const start = root.querySelector('[data-action="start"]')!.getBoundingClientRect();
      const stop = root.querySelector('[data-action="stop"]')!.getBoundingClientRect();
      const notes = root.querySelector('[data-detail]')!.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        contentOverflow: root.scrollWidth > root.clientWidth,
        contained: rect.left >= 0 && rect.right <= innerWidth,
        stacked: status.top >= preview.bottom && stop.top > start.bottom && notes.top > stop.bottom,
        normalButtonHeight: stop.height < 60,
        position: getComputedStyle(root).position,
        display: getComputedStyle(root).display,
        width: rect.width,
      };
    });
    expect(bounds, `layout at ${width}px`).toEqual({
      overflow: false,
      contentOverflow: false,
      contained: true,
      stacked: true,
      normalButtonHeight: true,
      position: width > 900 ? 'fixed' : 'relative',
      display: 'block',
      width: width > 900 ? 322 : Math.min(640, width - 48),
    });
  }
  await page.getByRole('button', { name: 'Minimize VEYL' }).click();
  await expect(panel.locator('.sv-body')).toBeHidden();
  await page.getByRole('button', { name: 'Minimize VEYL' }).click();
  await expect(panel.locator('.sv-body')).toBeVisible();
});
