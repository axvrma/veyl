import sharp from 'sharp';
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
await mkdir(root + 'website/public/assets', { recursive: true });
for (const size of [16, 32, 128])
  await sharp(root + 'shared/brand/icon.svg')
    .resize(size, size)
    .png()
    .toFile(root + `assets/icons/${size}.png`);
for (const name of ['icon', 'wordmark'])
  await copyFile(root + `shared/brand/${name}.svg`, root + `website/public/assets/${name}.svg`);
const mono = (await readFile(root + 'shared/brand/wordmark.svg', 'utf8'))
  .replaceAll('#b69ae9', '#ffffff')
  .replaceAll('#f3f0fa', '#ffffff');
await writeFile(root + 'shared/brand/wordmark-mono.svg', mono);
await writeFile(root + 'shared/brand/wordmark-violet.svg', mono.replaceAll('#ffffff', '#b69ae9'));
const social = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#0c0c10"/><circle cx="1050" cy="530" r="420" fill="#15121f"/><text x="90" y="140" font-family="sans-serif" font-size="30" letter-spacing="12" fill="#b69ae9">VEYL</text><text x="85" y="300" font-family="sans-serif" font-size="86" font-weight="600" letter-spacing="-4" fill="#f3f0fa">Control your</text><text x="85" y="395" font-family="sans-serif" font-size="86" font-weight="600" letter-spacing="-4" fill="#b69ae9">presence.</text><text x="90" y="520" font-family="sans-serif" font-size="24" fill="#a6a3b1">Disappear with a snap. Reappear with another.</text><text x="90" y="565" font-family="sans-serif" font-size="18" fill="#a6a3b1">CHROME EXTENSION · LOCAL PROCESSING</text></svg>`;
await sharp(Buffer.from(social))
  .png()
  .toFile(root + 'website/public/assets/social.png');
