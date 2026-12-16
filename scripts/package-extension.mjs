import { execFileSync } from 'node:child_process';
import { mkdir, rm, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
await mkdir('release', { recursive: true });
const { version } = JSON.parse(await readFile('dist/extension/manifest.json', 'utf8'));
const file = resolve(`release/Snap-Vanish-Extension-${version}.zip`);
await rm(file, { force: true });
execFileSync('zip', ['-qr', file, '.'], { cwd: 'dist/extension' });
console.log(file);
