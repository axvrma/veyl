import { mkdir, cp, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
await mkdir('assets/wasm', { recursive: true });
await mkdir('assets/models', { recursive: true });
await mkdir('assets/workers', { recursive: true });
await cp('node_modules/@mediapipe/tasks-vision/wasm', 'assets/wasm', { recursive: true });
await build({
  entryPoints: ['src/engine/workers/vision.worker.ts'],
  outfile: 'assets/workers/vision.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome120',
  minify: true,
});
await build({
  entryPoints: ['src/engine/audio/worklet.ts'],
  outfile: 'assets/audio-worklet.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome120',
  minify: true,
});
const models = [
  [
    'hand_landmarker.task',
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  ],
  [
    'selfie_segmenter.tflite',
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite',
  ],
];
const manifest = [];
for (const [file, url] of models) {
  let bytes;
  try {
    bytes = await readFile('assets/models/' + file);
  } catch {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    bytes = Buffer.from(await response.arrayBuffer());
    await writeFile('assets/models/' + file, bytes);
  }
  manifest.push({
    file,
    url,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
}
await writeFile('assets/models/manifest.json', JSON.stringify(manifest, null, 2) + '\n');
console.log('Bundled models, WASM and classic inference worker. No network needed at runtime.');
