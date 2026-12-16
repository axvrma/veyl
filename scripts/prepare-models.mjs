import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

/** The checked-in manifest pins model provenance; never rewrite its hashes during a build. */
export async function prepareModels() {
  const models = JSON.parse(await readFile('assets/models/manifest.json', 'utf8'));
  await mkdir('assets/models', { recursive: true });
  for (const { file, url, bytes: size, sha256 } of models) {
    const path = 'assets/models/' + file;
    let bytes;
    try {
      bytes = await readFile(path);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      bytes = Buffer.from(await response.arrayBuffer());
      verify(bytes);
      await writeFile(path, bytes);
    }
    verify(bytes);
    function verify(value) {
      if (value.length !== size || createHash('sha256').update(value).digest('hex') !== sha256)
        throw new Error(
          `Model integrity check failed: ${file}. Restore it from the pinned source.`,
        );
    }
  }
  console.log('Pinned local models verified. No runtime downloads are needed.');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await prepareModels();
