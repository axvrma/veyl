import { _electron as electron } from '@playwright/test';
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
// Derive a CPU-only control from the same production worker; record the actual ready delegate.
const source = (await readFile('src/engine/workers/vision.worker.ts', 'utf8')).replaceAll(
  "'GPU'",
  "'CPU'",
);
await build({
  stdin: {
    contents: source,
    sourcefile: 'vision-cpu.ts',
    loader: 'ts',
    resolveDir: resolve('src/engine/workers'),
  },
  outfile: 'out/renderer/workers/vision-cpu-benchmark.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome120',
  minify: true,
});
const app = await electron.launch({ args: ['scripts/vision-benchmark-main.cjs'] });
try {
  const page = await app.firstWindow();
  await page.getByRole('heading', { name: /Studio\s*✦/ }).waitFor();
  const result = await page.evaluate(async () => {
    const base = new URL('./', document.baseURI).href;
    const workers = [
      new Worker(base + 'workers/vision-cpu-benchmark.js'),
      new Worker(base + 'workers/vision.js'),
    ];
    const delegates = [];
    const pending = [null, null];
    const ready = workers.map(
      (worker, i) =>
        new Promise((resolve, reject) => {
          worker.onmessage = ({ data }) => {
            if (data.type === 'ready') {
              delegates[i] = data.delegate;
              resolve(true);
            } else if (data.type === 'error') {
              if (pending[i]) {
                pending[i]({ error: data.message });
                pending[i] = null;
              }
              reject(new Error(data.message));
            } else if (pending[i]) {
              pending[i](data);
              pending[i] = null;
            }
          };
          worker.onerror = (e) => reject(new Error(e.message));
          worker.postMessage({ type: 'init', kind: 'hands', base });
        }),
    );
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 } },
      audio: false,
    });
    const video = document.createElement('video');
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    try {
      await Promise.all(ready);
      const results = [[], []];
      for (let round = 0; round < 8; round++)
        for (let i = 0; i < 2; i++) {
          const bitmap = await createImageBitmap(video, { resizeWidth: 384, resizeHeight: 216 });
          const result = await new Promise((resolve, reject) => {
            const timer = setTimeout(
              () => reject(new Error((i ? 'GPU' : 'CPU') + ' inference timeout')),
              30000,
            );
            pending[i] = (value) => {
              clearTimeout(timer);
              resolve(value);
            };
            workers[i].postMessage({ type: 'frame', bitmap, time: performance.now() }, [bitmap]);
          });
          if (result.error) throw new Error((i ? 'GPU' : 'CPU') + ': ' + result.error);
          results[i].push({ latency: result.latency, hand: !!result.points });
        }
      return {
        at: new Date().toISOString(),
        source:
          'same physical camera, one capture stream, alternating CPU/GPU hand inference, no stored landmarks or frames',
        delegates,
        cpu: results[0],
        gpu: results[1],
      };
    } finally {
      stream.getTracks().forEach((t) => t.stop());
      workers.forEach((w) => w.terminate());
    }
  });
  await writeFile('docs/measurements/vision-delegates.json', JSON.stringify(result, null, 2));
  for (const kind of ['cpu', 'gpu']) {
    const values = result[kind].map((x) => x.latency).sort((a, b) => a - b);
    console.log(kind, {
      medianMs: values[Math.floor(values.length / 2)],
      hands: result[kind].filter((x) => x.hand).length,
      frames: values.length,
    });
  }
} catch (error) {
  console.log('VISION BENCHMARK FAILED', String(error));
} finally {
  await app.close();
}
