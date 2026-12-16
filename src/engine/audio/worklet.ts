import { SampleGate } from './sample-gate';
declare const currentTime: number;
declare class AudioWorkletProcessor {
  port: MessagePort;
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void;
class SnapAudio extends AudioWorkletProcessor {
  private gate = new SampleGate((event) => this.port.postMessage(event));
  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      if (data.type === 'gate') this.gate.open = data.open === true;
    };
  }
  process(inputs: Float32Array[][], outputs: Float32Array[][]) {
    this.gate.process(inputs[0]?.[0], outputs[0] ?? [], currentTime);
    return true;
  }
}
registerProcessor('snap-audio', SnapAudio);
