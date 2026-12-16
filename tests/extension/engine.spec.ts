import { build } from 'esbuild';
import { test, expect, type Page } from './fixtures';

async function prepare(page: Page, extensionId: string, warmup = false) {
  const bundle = await build({
    entryPoints: ['tests/extension/engine-entry.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'SnapEngineHarness',
    footer: { js: 'globalThis.SnapEngineHarness=SnapEngineHarness;' },
    target: 'chrome120',
  });
  await page.goto(`chrome-extension://${extensionId}/demo.html`);
  await page.evaluate(bundle.outputFiles[0].text);
  await page.evaluate(
    ({ warmup }) => {
      const { VanishEngine, AudioEngine } = (window as any).SnapEngineHarness;
      // Test the engine independently of the call-page hook, using Chrome's real synthetic capture.
      const raw = MediaDevices.prototype.getUserMedia.bind(navigator.mediaDevices);
      const harness = {
        engine: null as any,
        acquired: [] as MediaStream[],
        pending: null as Promise<void> | null,
        delayCapture: false,
        stallHands: false,
      };
      (window as any).engineTest = harness;
      const capture = async (constraints: MediaStreamConstraints) => {
        if (warmup && constraints.audio) await new Promise((resolve) => setTimeout(resolve, 16000));
        const stream = await raw(constraints);
        harness.acquired.push(stream);
        if (harness.delayCapture) await new Promise((resolve) => setTimeout(resolve, 120));
        return stream;
      };
      const canvas = document.createElement('canvas');
      document.body.append(canvas);
      const engine = new VanishEngine(canvas, {
        capture,
        baseUrl: new URL('./', location.href).href,
        audio: new AudioEngine(capture),
        createWorker: (url: string) => {
          const worker = new Worker(url);
          let firstHand = true;
          if (warmup)
            worker.addEventListener('message', (event) => {
              if (event.data.type !== 'hands') return;
              if (firstHand) {
                firstHand = false;
                event.stopImmediatePropagation();
                setTimeout(
                  () => worker.dispatchEvent(new MessageEvent('message', { data: event.data })),
                  3500,
                );
              } else if (harness.stallHands) event.stopImmediatePropagation();
            });
          return worker;
        },
      });
      harness.engine = engine;
      const button = document.createElement('button');
      button.id = 'engine-test-start';
      button.textContent = 'Start engine test';
      button.onclick = () => {
        harness.pending = engine.start('', '');
      };
      document.body.prepend(button);
    },
    { warmup },
  );
}

test('rapid cancellation and device restart release every acquired camera and microphone track', async ({
  page,
  extensionBrowser,
}) => {
  await prepare(page, extensionBrowser.extensionId);
  await page.evaluate(() => {
    const h = (window as any).engineTest;
    h.delayCapture = true;
    h.pending = h.engine.start('', '');
    h.engine.stop();
  });
  await page.evaluate(async () => {
    const h = (window as any).engineTest;
    await h.pending;
    h.delayCapture = false;
  });
  expect(
    await page.evaluate(() =>
      (window as any).engineTest.acquired
        .flatMap((s: MediaStream) => s.getTracks())
        .every((t: MediaStreamTrack) => t.readyState === 'ended'),
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Start engine test', exact: true }).click();
  await page.waitForFunction(
    () => (window as any).engineTest.engine.visionReady,
    {},
    { timeout: 30000 },
  );
  await page.evaluate(async () => {
    const camera = (await navigator.mediaDevices.enumerateDevices()).find(
      (d) => d.kind === 'videoinput' && d.deviceId,
    );
    await (window as any).engineTest.engine.start(camera?.deviceId || '', '');
  });
  await page.waitForFunction(
    () => (window as any).engineTest.engine.visionReady,
    {},
    { timeout: 30000 },
  );
  await page.evaluate(() => (window as any).engineTest.engine.stop());
  expect(
    await page.evaluate(() =>
      (window as any).engineTest.acquired
        .flatMap((s: MediaStream) => s.getTracks())
        .every((t: MediaStreamTrack) => t.readyState === 'ended'),
    ),
  ).toBe(true);
});

test('permission waits and first-inference warm-up do not weaken the steady-state watchdog', async ({
  page,
  extensionBrowser,
}) => {
  await prepare(page, extensionBrowser.extensionId, true);
  await page.getByRole('button', { name: 'Start engine test', exact: true }).click();
  await page.waitForFunction(
    () => (window as any).engineTest.engine.visionReady,
    {},
    { timeout: 35000 },
  );
  expect(await page.evaluate(() => (window as any).engineTest.engine.active)).toBe(true);
  await page.evaluate(() => ((window as any).engineTest.stallHands = true));
  await expect
    .poll(() => page.evaluate(() => (window as any).engineTest.engine.error), { timeout: 7000 })
    .toContain('Hand inference stalled');
  expect(
    await page.evaluate(() =>
      (window as any).engineTest.acquired
        .flatMap((s: MediaStream) => s.getTracks())
        .every((t: MediaStreamTrack) => t.readyState === 'ended'),
    ),
  ).toBe(true);
});
