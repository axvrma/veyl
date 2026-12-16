import { test as base, expect, type Page } from '@playwright/test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { openExtensionBrowser } from '../../scripts/extension-browser.mjs';

export const site = 'https://meet.google.com/snap-vanish-test';
export const test = base.extend<
  { extensionBrowser: Awaited<ReturnType<typeof openExtensionBrowser>> },
  { toneFile: string }
>({
  toneFile: [
    async ({}, use) => {
      const directory = await mkdtemp(resolve(tmpdir(), 'snap-audio-fixture-'));
      const file = resolve(directory, 'tone.wav');
      const samples = 48000;
      const wav = Buffer.alloc(44 + samples * 2);
      wav.write('RIFF');
      wav.writeUInt32LE(36 + samples * 2, 4);
      wav.write('WAVEfmt ', 8);
      wav.writeUInt32LE(16, 16);
      wav.writeUInt16LE(1, 20);
      wav.writeUInt16LE(1, 22);
      wav.writeUInt32LE(48000, 24);
      wav.writeUInt32LE(96000, 28);
      wav.writeUInt16LE(2, 32);
      wav.writeUInt16LE(16, 34);
      wav.write('data', 36);
      wav.writeUInt32LE(samples * 2, 40);
      for (let i = 0; i < samples; i++)
        wav.writeInt16LE(
          Math.round(0.15 * 32767 * Math.sin((2 * Math.PI * 440 * i) / 48000)),
          44 + i * 2,
        );
      await writeFile(file, wav);
      try {
        await use(file);
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
    { scope: 'worker' },
  ],
  extensionBrowser: async ({ toneFile }, use) => {
    const app = await openExtensionBrowser({ fakeMedia: true, tone: toneFile });
    try {
      await use(app);
    } finally {
      await app.close();
    }
  },
  context: async ({ extensionBrowser }, use) => {
    await use(extensionBrowser.context);
  },
  page: async ({ context }, use) => {
    const page = await context.newPage();
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) console.log('browser:', message.text());
    });
    page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
    await page.route(site, (route) =>
      route.fulfill({
        contentType: 'text/html',
        headers: {
          'Content-Security-Policy':
            "default-src 'self'; script-src 'self'; frame-src 'self'; worker-src 'none'; media-src 'self' blob:; style-src 'self'; require-trusted-types-for 'script';",
        },
        body: '<!doctype html><html><head><title>Local conferencing contract fixture</title></head><body><h1>Local conferencing fixture</h1></body></html>',
      }),
    );
    await page.goto(site);
    await expect(page.locator('#snap-vanish-studio')).toBeVisible();
    await use(page);
  },
});
export { expect, type Page };
