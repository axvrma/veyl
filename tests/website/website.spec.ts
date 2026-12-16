import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
test('prerendered routes, canonical metadata, security headers and true 404', async ({
  request,
}) => {
  for (const [path, title] of [
    ['/', 'VEYL — Control Your Presence'],
    ['/engineering', 'Engineering — VEYL'],
    ['/privacy', 'Privacy — VEYL'],
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<title>${title}</title>`);
    expect(html).toContain('<h1');
    expect(html).toContain(`href="https://veyl.axvrma.com${path}"`);
    expect(html).toContain('property="og:image"');
    expect(response.headers()['permissions-policy']).toBe(
      'camera=(), microphone=(), geolocation=()',
    );
    expect(response.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(response.headers()['content-security-policy']).not.toContain('unsafe-eval');
  }
  const missing = await request.get('/a-page-that-vanished');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('This page');
  expect(await missing.text()).toContain('noindex,follow');
  expect(await (await request.get('/sitemap.xml')).text()).toContain(
    'https://veyl.axvrma.com/privacy',
  );
});
test('download is the actual checksummed installable ZIP', async ({ request }) => {
  const release = await (await request.get('/downloads/release.json')).json();
  const response = await request.get(`/downloads/${release.file}`);
  const bytes = await response.body();
  expect(response.status()).toBe(200);
  expect(bytes.subarray(0, 2).toString()).toBe('PK');
  expect(bytes.length).toBe(release.bytes);
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(release.sha256);
  expect(response.headers()['content-disposition']).toBe('attachment');
});
test('demo reverses, gates illustration, pauses offscreen and requests no media or external services', async ({
  page,
}) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173/') && !request.url().startsWith('data:'))
      external.push(request.url());
  });
  await page.addInitScript(() => {
    (window as any).captureRequests = 0;
    const api = navigator.mediaDevices;
    if (api)
      api.getUserMedia = async () => {
        (window as any).captureRequests++;
        throw new Error('Website must never capture');
      };
    (window as any).demoFrames = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (callback) =>
      raf.call(window, (time) => {
        (window as any).demoFrames++;
        callback(time);
      });
  });
  await page.goto('/');
  const demo = page.locator('.demo-shell');
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toHaveAttribute('data-mode', 'webgl');
  const snap = page.getByRole('button', { name: 'Snap', exact: true });
  const again = page.getByRole('button', { name: 'Snap again', exact: true });
  await expect(again).toBeDisabled();
  await snap.click();
  await expect(snap).toBeDisabled();
  await expect(demo.locator('.mic-status')).toContainText('Mic silent');
  await expect(demo).toHaveAttribute('data-state', 'Invisible', { timeout: 12000 });
  await again.focus();
  await page.keyboard.press('Enter');
  await expect(demo).toHaveAttribute('data-state', 'Visible', { timeout: 12000 });
  await expect(demo.locator('.mic-status')).toContainText('Mic active');
  await snap.click();
  await expect(demo).toHaveAttribute('data-state', 'Disappearing');
  await page.evaluate(() =>
    document.querySelector('#install')!.scrollIntoView({ behavior: 'instant' }),
  );
  await page.waitForTimeout(250);
  const frames = await page.evaluate(() => (window as any).demoFrames);
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => (window as any).demoFrames)).toBe(frames);
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toHaveAttribute('data-state', 'Invisible', { timeout: 12000 });
  expect(await page.evaluate(() => (window as any).captureRequests)).toBe(0);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
test('reduced motion uses instant accessible states without WebGL loading', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/#experience');
  const demo = page.locator('.demo-shell');
  await expect(demo).toHaveAttribute('data-mode', 'reduced');
  await page.getByRole('button', { name: 'Snap', exact: true }).click();
  await expect(demo).toHaveAttribute('data-state', 'Invisible');
  await page.getByRole('button', { name: 'Snap again', exact: true }).click();
  await expect(demo).toHaveAttribute('data-state', 'Visible');
  expect(requests.some((url) => url.includes('particle-demo'))).toBe(false);
  expect(await demo.locator('canvas').evaluate((canvas) => canvas.width)).toBe(300);
});
test('WebGL failure retains a usable static preview', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: any, ...args: any[]) {
      if (kind === 'webgl2' || kind === 'webgl') return null;
      return (original as any).call(this, kind, ...args);
    } as any;
  });
  await page.goto('/#experience');
  const demo = page.locator('.demo-shell');
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toHaveAttribute('data-mode', 'static');
  await page.getByRole('button', { name: 'Snap', exact: true }).click();
  await expect(demo).toHaveAttribute('data-state', 'Invisible');
  await expect(demo.locator('img')).toHaveAttribute('src', '/assets/room.webp');
  await page.getByRole('button', { name: 'Snap again', exact: true }).click();
  await expect(demo).toHaveAttribute('data-state', 'Visible');
});
test('all target viewport widths have no overflow, broken images or local links', async ({
  page,
  request,
}) => {
  for (const width of [1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    for (const image of await page.locator('img[loading="lazy"]').all())
      await image.scrollIntoViewIfNeeded();
    await page.locator('#install').scrollIntoViewIfNeeded();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.images].every((img) => img.complete && img.naturalWidth > 0),
        ),
      )
      .toBe(true);
  }
  const links = await page.locator('a[href]').evaluateAll((nodes) => [
    ...new Set(
      nodes
        .map((node) => node.getAttribute('href')!)
        .filter((href) => href.startsWith('/') && !href.includes('.zip'))
        .map((href) => href.split('#')[0] || '/'),
    ),
  ]);
  for (const href of links) expect((await request.get(href)).ok()).toBe(true);
});
test('content and install guide remain usable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Control your');
    await expect(page.locator('#install a[download]')).toBeVisible();
    await expect(page.locator('.install-guide')).toHaveAttribute('open', '');
    await page.goto('http://127.0.0.1:4173/privacy');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Your camera.');
  } finally {
    await context.close();
  }
});

test('hero starts graphics only on request and stops after one sequence', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    (window as any).graphicsContexts = 0;
    HTMLCanvasElement.prototype.getContext = function (kind: any, ...args: any[]) {
      if (kind === 'webgl2') (window as any).graphicsContexts++;
      return (original as any).call(this, kind, ...args);
    } as any;
  });
  await page.goto('/');
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => (window as any).graphicsContexts)).toBe(0);
  const play = page.getByRole('button', { name: 'Play illustrative disappearance effect' });
  await play.click();
  await expect(page.locator('.hero-canvas')).toHaveClass(/playing/);
  await expect(play).toBeDisabled();
  await expect(page.locator('.hero-canvas')).not.toHaveClass(/playing/, { timeout: 12000 });
  await expect(play).toBeEnabled();
  expect(await page.evaluate(() => (window as any).graphicsContexts)).toBe(1);
});
