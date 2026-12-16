export interface AudioSampleEvent {
  type: 'transient' | 'level';
  strength?: number;
  input?: number;
  output?: number;
}
/** Shared by the AudioWorklet and the strict-page-CSP fallback. No recording or playback. */
export class SampleGate {
  open = false;
  private gain = 0;
  private previous = 0.005;
  private blocks = 0;
  private lastTransient = -1;
  constructor(private send: (event: AudioSampleEvent) => void) {}
  process(input: Float32Array | undefined, output: Float32Array[], time: number) {
    let sum = 0,
      peak = 0;
    if (input)
      for (const value of input) {
        sum += value * value;
        peak = Math.max(peak, Math.abs(value));
      }
    const rms = Math.sqrt(sum / (input?.length || 128));
    if (peak > 0.055 && peak > this.previous * 5.5 && time - this.lastTransient > 0.12) {
      this.lastTransient = time;
      this.send({ type: 'transient', strength: Math.min(1, peak * 4) });
    }
    this.previous = Math.max(0.003, this.previous * 0.94 + rms * 0.06);
    for (let i = 0; i < (output[0]?.length || 0); i++) {
      this.gain += (Number(this.open) - this.gain) * 0.03;
      for (const channel of output) channel[i] = (input?.[i] || 0) * this.gain;
    }
    if (++this.blocks % 8 === 0) this.send({ type: 'level', input: rms, output: rms * this.gain });
  }
}
