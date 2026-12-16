export class AudioEngine {
  private context?: AudioContext;
  private stream?: MediaStream;
  private node?: AudioWorkletNode;
  private sink?: HTMLAudioElement;
  private generation = 0;
  outputStream?: MediaStream;
  inputLevel = 0;
  outputLevel = 0;
  latency = 0;
  onTransient: (strength: number) => void = () => {};
  onFailure: (message: string) => void = () => {};
  async start(deviceId: string, base: string) {
    this.stop();
    const generation = this.generation;
    const request = navigator.mediaDevices.getUserMedia({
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
    if (
      stream
        .getAudioTracks()
        .some((track) => /blackhole|snap vanish|loopback|vb-audio/i.test(track.label))
    ) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error(
        'Choose a physical microphone as input. Virtual loopback devices are outputs.',
      );
    }
    const context = new AudioContext({ latencyHint: 'interactive' });
    try {
      await context.audioWorklet.addModule(base + 'audio-worklet.js');
      if (generation !== this.generation) throw new Error('Microphone start cancelled.');
      const node = new AudioWorkletNode(context, 'snap-audio', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      });
      node.port.onmessage = ({ data }) => {
        if (generation !== this.generation) return;
        if (data.type === 'transient') this.onTransient(data.strength);
        else {
          this.inputLevel = data.input;
          this.outputLevel = data.output;
        }
      };
      node.onprocessorerror = () => {
        if (generation === this.generation)
          this.onFailure('Audio processing failed. Output stopped for privacy.');
      };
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
    this.node?.port.postMessage({ type: 'gate', open });
  }
  async route(deviceId: string) {
    if (this.sink) {
      this.sink.pause();
      this.sink.srcObject = null;
      this.sink = undefined;
    }
    if (!deviceId) return;
    const device = (await navigator.mediaDevices.enumerateDevices()).find(
      (d) => d.deviceId === deviceId && d.kind === 'audiooutput',
    );
    if (!device || !/blackhole|snap vanish|loopback|vb-audio/i.test(device.label))
      throw new Error('Choose a virtual loopback output. Physical speaker monitoring is blocked.');
    if (!this.outputStream) throw new Error('Start the microphone first.');
    this.sink = new Audio();
    this.sink.srcObject = this.outputStream;
    await (this.sink as HTMLAudioElement & { setSinkId(id: string): Promise<void> }).setSinkId(
      deviceId,
    );
    await this.sink.play();
  }
  stop() {
    ++this.generation;
    this.gate(false);
    this.sink?.pause();
    if (this.sink) this.sink.srcObject = null;
    this.sink = undefined;
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.stream = undefined;
    this.outputStream?.getTracks().forEach((t) => t.stop());
    this.node?.disconnect();
    void this.context?.close();
    this.context = undefined;
    this.node = undefined;
    this.outputStream = undefined;
    this.inputLevel = 0;
    this.outputLevel = 0;
  }
}
