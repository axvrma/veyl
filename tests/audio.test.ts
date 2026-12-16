import { describe, expect, it } from 'vitest';
import { buildSync } from 'esbuild';
const worklet = buildSync({
  entryPoints: ['src/engine/audio/worklet.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'chrome120',
  minify: true,
}).outputFiles[0].text;
import { runInNewContext } from 'node:vm';
function processor() {
  let Processor: any;
  const messages: any[] = [];
  runInNewContext(worklet, {
    AudioWorkletProcessor: class {
      port = { onmessage: null, postMessage: (m: any) => messages.push(m) };
    },
    currentTime: 1,
    registerProcessor: (_name: string, clazz: any) => {
      Processor = clazz;
    },
  });
  return { p: new Processor(), messages };
}
describe('actual AudioWorklet sample processing', () => {
  it('defaults to silence, passes audio when gated open, and closes smoothly to silence', () => {
    const { p } = processor();
    const input = new Float32Array(128).fill(0.1);
    let output = new Float32Array(128);
    p.process([[input]], [[output]]);
    expect(output.every((x) => x === 0)).toBe(true);
    p.port.onmessage({ data: { type: 'gate', open: true } });
    for (let i = 0; i < 10; i++) p.process([[input]], [[output]]);
    expect(output[127]).toBeCloseTo(0.1, 5);
    p.port.onmessage({ data: { type: 'gate', open: false } });
    for (let i = 0; i < 20; i++) p.process([[input]], [[output]]);
    expect(Math.max(...output)).toBeLessThan(1e-10);
  });
  it('keeps local transient analysis active with output gated off', () => {
    const { p, messages } = processor();
    const input = new Float32Array(128);
    input[30] = 0.8;
    const output = new Float32Array(128);
    p.process([[input]], [[output]]);
    expect(output.every((x) => x === 0)).toBe(true);
    expect(messages.some((m) => m.type === 'transient')).toBe(true);
  });
});
