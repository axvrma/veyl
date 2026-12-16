import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
await mkdir('release', { recursive: true });
const file = resolve('release/Snap-Vanish-Extension-0.2.0.zip');
await rm(file, { force: true });
execFileSync('/usr/bin/zip', ['-qr', file, '.'], { cwd: 'dist/extension' });
console.log(file);
