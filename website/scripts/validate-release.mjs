import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const release = JSON.parse(
  await readFile(new URL('../public/downloads/release.json', import.meta.url), 'utf8'),
);
const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
if (release.version !== version || release.file !== `VEYL-Extension-${version}.zip`)
  throw new Error('Website release mismatch. Run pnpm release:website explicitly.');
const bytes = await readFile(new URL(`../public/downloads/${release.file}`, import.meta.url));
if (
  bytes.length !== release.bytes ||
  createHash('sha256').update(bytes).digest('hex') !== release.sha256
)
  throw new Error('Extension ZIP checksum mismatch.');
console.log(
  'Verified committed extension download; no extension compilation or model preparation.',
);
