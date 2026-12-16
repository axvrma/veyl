import { mkdtemp, cp, symlink, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const root = process.cwd();
const target = await mkdtemp(resolve(tmpdir(), 'veyl-static-only-'));
try {
  await cp('website', resolve(target, 'website'), {
    recursive: true,
    filter: (path) => !/(^|\/)(node_modules|dist|\.angular)(\/|$)/.test(path),
  });
  await cp('shared/design-tokens', resolve(target, 'shared/design-tokens'), { recursive: true });
  await mkdir(resolve(target, 'src/engine/particles'), { recursive: true });
  await cp(
    'src/engine/particles/compositor.ts',
    resolve(target, 'src/engine/particles/compositor.ts'),
  );
  await cp('src/engine/shaders', resolve(target, 'src/engine/shaders'), { recursive: true });
  for (const file of ['package.json', 'pnpm-workspace.yaml']) await cp(file, resolve(target, file));
  await symlink(resolve(root, 'node_modules'), resolve(target, 'node_modules'), 'dir');
  await symlink(
    resolve(root, 'website/node_modules'),
    resolve(target, 'website/node_modules'),
    'dir',
  );
  // The temporary source tree deliberately has no extension source, models, release folder or extension output.
  const result = await run('pnpm', ['build:website'], { cwd: target, maxBuffer: 2e6 });
  console.log(result.stdout);
  const html = await readFile(resolve(target, 'website/dist/website/browser/index.html'), 'utf8');
  if (!html.includes('Control your')) throw new Error('Missing static homepage');
  await writeFile(
    'docs/design/build-isolation.json',
    JSON.stringify(
      {
        at: new Date().toISOString(),
        passed: true,
        method:
          'Built in a temporary tree with website sources/assets/downloads, shared CSS and compositor/shaders only. No extension source, extension output, model directory, release directory or extension build scripts. Dependencies reused through node_modules symlinks.',
      },
      null,
      2,
    ) + '\n',
  );
} finally {
  await rm(target, { recursive: true, force: true });
}
