import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
/** Fresh development browser only; never attaches to or copies a user's browser profile. */
export async function openExtensionBrowser({ fakeMedia = false, tone } = {}) {
  const extension = resolve('dist/extension');
  const profile = await mkdtemp(resolve(tmpdir(), 'snap-extension-browser-'));
  const manifest = JSON.parse(await readFile(extension + '/manifest.json', 'utf8'));
  const extensionId = [
    ...createHash('sha256').update(Buffer.from(manifest.key, 'base64')).digest().subarray(0, 16),
  ]
    .map((byte) => String.fromCharCode(97 + (byte >> 4), 97 + (byte & 15)))
    .join('');
  const child = spawn(
    chromium.executablePath(),
    [
      `--user-data-dir=${profile}`,
      '--remote-debugging-port=0',
      '--remote-debugging-address=127.0.0.1',
      '--no-first-run',
      '--no-default-browser-check',
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
      ...(fakeMedia
        ? [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
            '--enable-automation',
            // Chromium's fake audio utility cannot read the generated WAV inside its sandbox.
            // Scope this test-only switch to synthetic media. Physical browser checks keep it on.
            '--no-sandbox',
            `--use-file-for-fake-audio-capture=${tone}`,
          ]
        : []),
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  let recentLogs = '';
  child.stderr.on('data', (chunk) => {
    recentLogs = (recentLogs + chunk.toString()).slice(-12000);
  });
  try {
    const endpoint = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Development browser did not start.')),
        15000,
      );
      let pending = '';
      child.stderr.on('data', (chunk) => {
        pending += chunk.toString();
        const match = pending.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:[^\s]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
          pending = '';
        }
        if (pending.length > 16000) pending = pending.slice(-4000);
      });
      child.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once('exit', () => {
        clearTimeout(timer);
        reject(new Error('Development browser exited before connection.'));
      });
    });
    // Do not inject Playwright's always-visible/focused emulation or alter background timers.
    const browser = await chromium.connectOverCDP(endpoint, { noDefaults: true });
    const context = browser.contexts()[0];
    return {
      browser,
      context,
      extensionId,
      pid: child.pid,
      profile,
      recentLogs: () => recentLogs,
      async close() {
        await browser.close().catch(() => {});
        if (child.exitCode === null) {
          const ended = new Promise((resolve) => child.once('exit', resolve));
          child.kill('SIGTERM');
          await ended;
        }
        await rm(profile, { recursive: true, force: true });
      },
    };
  } catch (error) {
    child.kill('SIGTERM');
    await rm(profile, { recursive: true, force: true });
    throw error;
  }
}
