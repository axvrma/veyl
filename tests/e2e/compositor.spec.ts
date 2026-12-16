import { test, expect, _electron as electron } from '@playwright/test';
import { build } from 'esbuild';
test('real GPU compositor reveals captured room and never leaks a moving person while invisible', async () => {
  const bundle = await build({
    entryPoints: ['src/engine/particles/compositor.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'SVCompositor',
    footer: { js: 'globalThis.SVCompositor=SVCompositor;' },
  });
  const app = await electron.launch({
    args: ['.', '--use-fake-device-for-media-stream', '--user-data-dir=/tmp/snap-vanish-gl-test'],
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByRole('heading', { name: /Studio\s*✦/ })).toBeVisible();
    await page.evaluate(bundle.outputFiles[0].text);
    const result = await page.evaluate(() => {
      const { Compositor } = (globalThis as any).SVCompositor;
      const source = document.createElement('canvas');
      source.width = 128;
      source.height = 72;
      const ctx = source.getContext('2d')!;
      ctx.fillStyle = 'rgb(0,180,0)';
      ctx.fillRect(0, 0, 128, 72);
      const target = document.createElement('canvas');
      const renderer = new Compositor(target, 128, 72);
      const options = {
        density: 1,
        size: 3,
        wind: 1,
        turbulence: 1,
        direction: 'right',
        quality: 'high',
      };
      renderer.calibrate(0);
      renderer.draw(source, 0, false, 0, options);
      renderer.draw(source, 0, false, 3100, options);
      const mask = new Uint8Array(128 * 72);
      for (let y = 0; y < 36; y++) for (let x = 32; x < 96; x++) mask[y * 128 + x] = 255;
      renderer.mask(mask, 128, 72);
      ctx.fillStyle = 'rgb(0,0,220)';
      ctx.fillRect(0, 0, 128, 72);
      ctx.fillStyle = 'rgb(220,0,0)';
      ctx.fillRect(32, 0, 64, 36);
      const sample = (x: number, y: number) => {
        const p = new Uint8Array(4);
        renderer.gl.readPixels(x, y, 1, 1, renderer.gl.RGBA, renderer.gl.UNSIGNED_BYTE, p);
        return Array.from(p);
      };
      renderer.draw(source, 0, false, 3200, options);
      const visible = sample(64, 55);
      renderer.draw(source, 0.5, false, 3300, options);
      const gpuError = renderer.gl.getError();
      // Move the synthetic foreground outside the old mask. Fully invisible must still show only the room.
      ctx.fillStyle = 'rgb(220,0,0)';
      ctx.fillRect(0, 0, 128, 72);
      renderer.draw(source, 1, false, 3400, options);
      const invisibleCenter = sample(64, 55);
      const invisibleCorner = sample(5, 5);
      renderer.draw(source, 0, true, 3500, options);
      const failure = sample(64, 55);
      renderer.dispose();
      return { visible, invisibleCenter, invisibleCorner, failure, gpuError };
    });
    expect(result.visible[0]).toBeGreaterThan(210);
    expect(result.visible[1]).toBeLessThan(10);
    for (const pixel of [result.invisibleCenter, result.invisibleCorner]) {
      expect(pixel[0]).toBeLessThan(10);
      expect(pixel[1]).toBeGreaterThan(170);
      expect(pixel[2]).toBeLessThan(10);
    }
    expect(result.failure.slice(0, 3).every((x) => x < 15)).toBe(true);
    expect(result.gpuError).toBe(0);
  } finally {
    await app.close();
  }
});
