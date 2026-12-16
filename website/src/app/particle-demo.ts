// Graphics-only import: no capture, workers, inference, audio or extension bridge.
import { Compositor, EffectOptions } from '../../../src/engine/particles/compositor';
const image = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Demo illustration unavailable'));
    img.src = src;
  });
export async function createDemo(canvas: HTMLCanvasElement) {
  const [room, person] = await Promise.all([
    image('/assets/room.webp'),
    image('/assets/person.webp'),
  ]);
  const width = 960,
    height = 540;
  const scene = document.createElement('canvas');
  scene.width = width;
  scene.height = height;
  const ctx = scene.getContext('2d', { willReadFrequently: true })!;
  const compositor = new Compositor(canvas, width, height);
  try {
    const options: EffectOptions = {
      density: 0.94,
      size: 2,
      wind: 1.4,
      turbulence: 1.1,
      direction: 'right',
      quality: matchMedia('(max-width: 768px)').matches ? 'low' : 'balanced',
    };
    ctx.drawImage(room, 0, 0, width, height);
    compositor.mask(new Uint8Array(width * height), width, height);
    compositor.calibrate(0);
    compositor.draw(scene, 0, false, 0, options);
    compositor.draw(scene, 0, false, 3100, options);
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(person, 0, 0, width, height);
    ctx.clearRect(0, height * 0.885, width, height * 0.115);
    const rgba = ctx.getImageData(0, 0, width, height).data;
    const mask = new Uint8Array(width * height);
    for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 3];
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(room, 0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
    compositor.mask(mask, width, height);
    return {
      draw: (progress: number) =>
        compositor.draw(scene, progress, false, performance.now(), options),
      dispose: () => compositor.dispose(),
    };
  } catch (error) {
    compositor.dispose();
    throw error;
  }
}
