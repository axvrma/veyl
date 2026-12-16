import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { prepareModels } from './prepare-models.mjs';

await prepareModels();
const out = 'dist/extension';
const manifest = JSON.parse(await readFile('src/extension/manifest.json', 'utf8'));
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
if (manifest.version !== pkg.version) throw new Error('Package and extension versions must match.');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const entries = [
  ...['main', 'content', 'vision-frame', 'popup', 'demo'].map((name) => [
    `src/extension/${name}.ts`,
    `${out}/${name}.js`,
  ]),
  ['src/engine/workers/vision.worker.ts', `${out}/workers/vision.js`],
  ['src/engine/audio/worklet.ts', `${out}/audio-worklet.js`],
];
await Promise.all(
  entries.map(([entry, outfile]) =>
    build({
      entryPoints: [entry],
      outfile,
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: 'chrome120',
      minify: true,
    }),
  ),
);
await Promise.all([
  ...['manifest.json', 'vision.html', 'popup.html', 'popup.css', 'demo.html', 'demo.css'].map(
    (name) => cp(`src/extension/${name}`, `${out}/${name}`),
  ),
  ...['models', 'licenses', 'icons'].map((name) =>
    cp(`assets/${name}`, `${out}/${name}`, { recursive: true }),
  ),
  cp('node_modules/@mediapipe/tasks-vision/wasm', `${out}/wasm`, { recursive: true }),
  cp('shared/design-tokens/tokens.css', `${out}/tokens.css`),
  cp('LICENSE', `${out}/LICENSE`),
  cp('docs/BROWSER-EXTENSION.md', `${out}/INSTALL.md`),
]);
const tokens = await readFile('shared/design-tokens/tokens.css', 'utf8');
await writeFile(
  `${out}/studio.css`,
  tokens.replace(':root', '#snap-vanish-studio') +
    '\n' +
    (await readFile('src/extension/studio.css', 'utf8')),
);
console.log('Built dist/extension — load this folder as an unpacked Chrome extension.');
