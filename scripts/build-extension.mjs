import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
const out = 'dist/extension';
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of ['main', 'content', 'vision-frame', 'popup', 'demo'])
  await build({
    entryPoints: [`src/extension/${name}.ts`],
    outfile: `${out}/${name}.js`,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'chrome120',
    minify: true,
  });
for (const name of [
  'manifest.json',
  'vision.html',
  'popup.html',
  'popup.css',
  'demo.html',
  'demo.css',
  'studio.css',
])
  await cp(`src/extension/${name}`, `${out}/${name}`);
for (const name of ['wasm', 'models', 'workers', 'licenses', 'audio-worklet.js'])
  await cp(`assets/${name}`, `${out}/${name}`, { recursive: true });
await mkdir(`${out}/icons`, { recursive: true });
for (const size of [16, 32, 128])
  await cp(`assets/icon.iconset/icon_${size}x${size}.png`, `${out}/icons/${size}.png`);
await cp('LICENSE', `${out}/LICENSE`);
await writeFile(`${out}/INSTALL.md`, await readFile('docs/BROWSER-EXTENSION.md', 'utf8'));
console.log(
  'Built dist/extension — load this folder as an unpacked Chrome extension. No Apple account, driver, or server.',
);
