import { SampleGate } from './sample-gate';
export class AudioEngine {
  private context?: AudioContext;
  private stream?: MediaStream;
  private node?: AudioWorkletNode | ScriptProcessorNode;
  private sampleGate?: SampleGate;
  private generation = 0;
  outputStream?: MediaStream;
  inputLevel = 0;
  outputLevel = 0;
  latency = 0;
  onTransient: (strength: number) => void = () => {};
  onFailure: (message: string) => void = () => {};
  onPulse: () => void = () => {};
  processor = 'Inactive';
  constructor(
    private capture: (constraints: MediaStreamConstraints) => Promise<MediaStream> = (
      constraints,
    ) => navigator.mediaDevices.getUserMedia(constraints),
    private allowPageFallback = false,
  ) {}
  async start(deviceId: string, base: string) {
    this.stop();
    const generation = this.generation;
    const request = this.capture({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    });
    let timeout: ReturnType<typeof setTimeout>;
    let stream: MediaStream;
    try {
      stream = await Promise.race([
        request,
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () =>
              reject(
                new Error(
                  'Microphone authorization timed out. Allow Snap Vanish microphone access in System Settings.',
                ),
              ),
            20000,
          );
        }),
      ]);
    } catch (error) {
      void request
        .then((value) => value.getTracks().forEach((track) => track.stop()))
        .catch(() => {});
      throw error;
    } finally {
      clearTimeout(timeout!);
    }
    if (generation !== this.generation) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error('Microphone start cancelled.');
    }
    const context = new AudioContext({ latencyHint: 'interactive' });
    try {
      let node: AudioWorkletNode | ScriptProcessorNode;
      const receive = (data: {
        type: string;
        strength?: number;
        input?: number;
        output?: number;
      }) => {
        if (generation !== this.generation) return;
        this.onPulse();
        if (data.type === 'transient') this.onTransient(data.strength!);
        else {
          this.inputLevel = data.input!;
          this.outputLevel = data.output!;
        }
      };
      try {
        await context.audioWorklet.addModule(base + 'audio-worklet.js');
        if (generation !== this.generation) throw new Error('Microphone start cancelled.');
        const worklet = new AudioWorkletNode(context, 'snap-audio', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        });
        worklet.port.onmessage = ({ data }) => receive(data);
        worklet.onprocessorerror = () => {
          if (generation === this.generation)
            this.onFailure('Audio processing failed. Output stopped for privacy.');
        };
        node = worklet;
        this.processor = 'AudioWorklet';
      } catch (error) {
        if (!this.allowPageFallback || generation !== this.generation) throw error;
        // Some call sites block extension worklet modules with their CSP. Keep all DSP
        // local and gated, using the same sample processor on the page's audio graph.
        const fallback = context.createScriptProcessor(1024, 1, 1);
        const gate = new SampleGate(receive);
        fallback.onaudioprocess = (event) => {
          if (generation !== this.generation) return;
          try {
            gate.process(
              event.inputBuffer.getChannelData(0),
              [event.outputBuffer.getChannelData(0)],
              context.currentTime,
            );
            this.onPulse();
          } catch {
            this.onFailure('Audio processing failed. Output stopped for privacy.');
          }
        };
        this.sampleGate = gate;
        this.processor = 'Page audio processor (site CSP fallback)';
        node = fallback;
      }
      stream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          if (generation === this.generation)
            this.onFailure('Microphone disconnected. Output stopped for privacy.');
        };
      });
      const source = context.createMediaStreamSource(stream);
      const destination = context.createMediaStreamDestination();
      source.connect(node);
      node.connect(destination);
      let resumeTimeout: ReturnType<typeof setTimeout>;
      try {
        await Promise.race([
          context.resume(),
          new Promise<never>((_, reject) => {
            resumeTimeout = setTimeout(
              () =>
                reject(
                  new Error(
                    'Audio processing could not start. Restart the engine after allowing microphone access.',
                  ),
                ),
              5000,
            );
          }),
        ]);
      } finally {
        clearTimeout(resumeTimeout!);
      }
      if (generation !== this.generation) throw new Error('Microphone start cancelled.');
      this.stream = stream;
      this.context = context;
      this.node = node;
      this.outputStream = destination.stream;
      this.latency = (context.baseLatency + (context.outputLatency ?? 0)) * 1000;
    } catch (error) {
      stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      void context.close().catch(() => {});
      throw error;
    }
  }
  gate(open: boolean) {
    if (typeof AudioWorkletNode !== 'undefined' && this.node instanceof AudioWorkletNode)
      this.node.port.postMessage({ type: 'gate', open });
    if (this.sampleGate) this.sampleGate.open = open;
  }
  stop() {
    ++this.generation;
    this.gate(false);
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.stream = undefined;
    this.outputStream?.getTracks().forEach((t) => t.stop());
    if (typeof ScriptProcessorNode !== 'undefined' && this.node instanceof ScriptProcessorNode)
      this.node.onaudioprocess = null;
    this.node?.disconnect();
    this.sampleGate = undefined;
    this.processor = 'Inactive';
    void this.context?.close();
    this.context = undefined;
    this.node = undefined;
    this.outputStream = undefined;
    this.inputLevel = 0;
    this.outputLevel = 0;
  }
}
