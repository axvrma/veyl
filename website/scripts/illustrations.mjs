// Encode original generated art for the website. Compositing mirrors particle-demo.ts.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const room = await sharp(root + 'shared/brand/room-source.png')
  .resize(1280, 720)
  .webp({ quality: 84 })
  .toBuffer();
const cutout = await sharp(root + 'shared/brand/person-source.png')
  .resize(1000, 563)
  .png()
  .toBuffer();
const person = await sharp({
  create: { width: 1280, height: 720, channels: 4, background: '#00000000' },
})
  .composite([{ input: cutout, left: 140, top: 88 }])
  .webp({ quality: 88, alphaQuality: 100 })
  .toBuffer();
await sharp(room).toFile(root + 'website/public/assets/room.webp');
await sharp(person).toFile(root + 'website/public/assets/person.webp');
const desk = await sharp(room).extract({ left: 0, top: 637, width: 1280, height: 83 }).toBuffer();
await sharp(room)
  .composite([{ input: person }, { input: desk, top: 637, left: 0 }])
  .webp({ quality: 85 })
  .toFile(root + 'website/public/assets/scene.webp');
