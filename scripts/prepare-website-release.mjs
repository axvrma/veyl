import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const manifest = JSON.parse(await readFile('dist/extension/manifest.json', 'utf8'));
const file = `VEYL-Extension-${manifest.version}.zip`;
const source = `release/${file}`;
execFileSync('unzip', ['-t', source], { stdio: 'ignore' });
const archive = await readFile(source);
await mkdir('website/public/downloads', { recursive: true });
await copyFile(source, `website/public/downloads/${file}`);
const metadata = {
  name: manifest.name,
  version: manifest.version,
  file,
  bytes: archive.length,
  sha256: createHash('sha256').update(archive).digest('hex'),
  extensionId: 'hgkkkmginklcdbfinfkkbnomdpingoic',
  preparedAt: new Date().toISOString(),
  installation:
    'Extract the ZIP, enable Developer mode at chrome://extensions, select Load unpacked, then choose the extracted folder.',
  compatibility:
    'Google Meet and Teams Web are experimental. Authenticated meeting validation pending. Native apps unsupported.',
};
await writeFile('website/public/downloads/release.json', JSON.stringify(metadata, null, 2) + '\n');
console.log(
  `Prepared ${file} (${archive.length} bytes). Commit the ZIP and release.json together.`,
);
