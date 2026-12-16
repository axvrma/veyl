import { AudioEngine } from '../audio/audio-engine';
import { SnapDetector } from '../gesture/snap-detector';
import { Compositor, type EffectOptions } from '../particles/compositor';
import { VanishMachine } from '../state/vanish-state';
export interface EngineOptions extends EffectOptions {
  duration: number;
  sensitivity: number;
  cooldown: number;
  resolution: string;
}
export const defaultOptions: EngineOptions = {
  duration: 2500,
  sensitivity: 0.55,
  cooldown: 1400,
  resolution: '720',
  density: 0.8,
  size: 3.2,
  wind: 1,
  turbulence: 1,
  direction: 'right',
  quality: 'balanced',
};
export class VanishEngine {
  readonly machine = new VanishMachine();
  readonly detector = new SnapDetector();
  readonly audio = new AudioEngine();
  options: EngineOptions = { ...defaultOptions };
  private video = document.createElement('video');
  private stream?: MediaStream;
  private compositor?: Compositor;
  private workers: Worker[] = [];
  private busy = [false, false];
  private workerReady = [false, false];
  private workerResponded = [false, false];
  private lastInference = [0, 0];
  private inFlight = [false, false];
  private running = false;
  private starting = false;
  private generation = 0;
  private raf = 0;
  private lastDraw = 0;
  private statsAt = 0;
  private frames = 0;
  private captureCallback = 0;
  private captureFrames = 0;
  private captureStatsAt = 0;
  private captureFps = 0;
  private calibrationAt = 0;
  private calibrationPending = false;
  private captureStarted = false;
  private checkCanvas = new OffscreenCanvas(32, 18);
  private reference?: Uint8ClampedArray;
  private motionAt = 0;
  nativeReady = false;
  nativeReadbackMs = 0;
  private nativeBusy = false;
  private nativePixels?: Uint8Array;
  outputFps = 0;
  handMs = 0;
  handDelegate = 'Loading';
  private visionStartedAt = 0;
  segmentMs = 0;
  droppedFrames = 0;
  maskReady = false;
  handSeen = false;
  error = '';
  warning = '';
  onUpdate: () => void = () => {};
  constructor(private canvas: HTMLCanvasElement) {
    this.detector.onSnap = () => this.snap();
    this.detector.canTrigger = () =>
      this.ready &&
      this.maskReady &&
      !this.calibrationPending &&
      !this.reappearPending &&
      (this.machine.state === 'VISIBLE' || this.machine.state === 'INVISIBLE');
    this.audio.onFailure = (message) => this.fail(message);
    this.audio.onTransient = (s) => this.detector.audio(performance.now(), s);
  }
  get ready() {
    return !!this.compositor?.ready;
  }
  get gpuMs() {
    return this.compositor?.gpuMs ?? 0;
  }
  get gpuTimingAvailable() {
    return this.compositor?.gpuTimingAvailable ?? false;
  }
  personCoverage = 0;
  private reappearPending = false;
  private reappearRequested = 0;
  get cameraFps() {
    return this.captureFps;
  }
  get actualResolution() {
    return this.video.videoWidth ? `${this.video.videoWidth} × ${this.video.videoHeight}` : '—';
  }
  get active() {
    return this.running;
  }
  get loading() {
    return this.starting;
  }
  get calibrationSeconds() {
    return this.calibrationPending
      ? Math.max(0, Math.ceil((this.calibrationAt + 3000 - performance.now()) / 1000))
      : 0;
  }
  get calibrating() {
    return this.calibrationPending;
  }
  get visionReady() {
    return this.workerReady.every(Boolean) && this.workerResponded.every(Boolean);
  }
  get particleBudget() {
    return this.compositor?.particleBudget ?? 0;
  }
  async start(cameraId: string, micId: string) {
    if (this.starting) return;
    this.stop();
    this.starting = true;
    this.detector.resetSession();
    this.handDelegate = 'Loading';
    const generation = this.generation;
    this.error = '';
    this.warning = '';
    this.onUpdate();
    try {
      const capture = navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: cameraId ? { exact: cameraId } : undefined,
          width: { ideal: this.options.resolution === '1080' ? 1920 : 1280, max: 1920 },
          height: { ideal: this.options.resolution === '1080' ? 1080 : 720, max: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });
      let timeout: ReturnType<typeof setTimeout>;
      let stream: MediaStream;
      try {
        stream = await Promise.race([
          capture,
          new Promise<never>((_, reject) => {
            timeout = setTimeout(
              () =>
                reject(
                  new Error(
                    'Camera authorization timed out. Allow Snap Vanish in System Settings → Privacy & Security → Camera, then retry.',
                  ),
                ),
              20000,
            );
          }),
        ]);
      } catch (error) {
        void capture
          .then((stream) => stream.getTracks().forEach((track) => track.stop()))
          .catch(() => {});
        throw error;
      } finally {
        clearTimeout(timeout!);
      }
      if (generation !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      if (stream.getVideoTracks().some((track) => /snap vanish camera/i.test(track.label)))
        throw new Error(
          'Choose a physical camera as input. Snap Vanish Camera is an output device.',
        );
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = this.stream;
      let playbackTimeout: ReturnType<typeof setTimeout>;
      try {
        await Promise.race([
          this.video.play(),
          new Promise<never>((_, reject) => {
            playbackTimeout = setTimeout(
              () =>
                reject(
                  new Error(
                    'Camera opened but no video frames arrived. Check the device or select another camera.',
                  ),
                ),
              10000,
            );
          }),
        ]);
      } finally {
        clearTimeout(playbackTimeout!);
      }
      if (generation !== this.generation) return;
      this.stream.getVideoTracks()[0].onended = () =>
        this.fail('Camera disconnected. Output stopped for privacy.');
      this.compositor = new Compositor(this.canvas, this.video.videoWidth, this.video.videoHeight);
      this.running = true;
      this.machine.enable();
      this.maskReady = false;
      this.reference = undefined;
      this.frames = 0;
      this.statsAt = performance.now();
      const base = new URL('./', document.baseURI).href;
      this.visionStartedAt = performance.now();
      for (const [i, kind] of ['hands', 'segmentation'].entries()) {
        const worker = new Worker(base + 'workers/vision.js');
        this.workers.push(worker);
        worker.onmessage = ({ data }) => {
          if (!this.running || generation !== this.generation) return;
          this.busy[i] = false;
          if (data.type === 'ready') {
            if (i === 0) this.handDelegate = data.delegate;
            this.workerReady[i] = true;
            this.onUpdate();
            return;
          }
          if (data.type === 'error') {
            this.fail(`${kind} inference failed: ${data.message}`);
            return;
          }
          if (data.type === 'hands') {
            this.workerResponded[i] = true;
            this.handMs = data.latency;
            this.handSeen = !!data.points;
            this.detector.update(data.points, data.score, data.time);
          }
          if (data.type === 'mask') {
            this.workerResponded[i] = true;
            this.personCoverage = data.coverage;
            this.segmentMs = data.latency;
            this.compositor?.mask(data.mask, data.width, data.height);
            this.maskReady = true;
            if (this.reappearPending) {
              this.reappearPending = false;
              this.machine.trigger(performance.now(), true);
              this.onUpdate();
            }
          }
        };
        worker.onerror = (event) => {
          if (generation === this.generation) this.fail(`Vision worker: ${event.message}`);
        };
        worker.postMessage({ type: 'init', kind, base });
      }
      try {
        await this.audio.start(micId, base);
      } catch (error) {
        if (generation !== this.generation) return;
        this.warning =
          (error instanceof Error ? error.message : 'Microphone unavailable.') +
          ' Manual effects remain available; snap confirmation needs a physical microphone.';
        console.warn(error);
      }
      if (generation !== this.generation) return;
      const nativeReady = (await window.desktop?.nativeStart()) ?? false;
      if (generation !== this.generation) return;
      this.nativeReady = nativeReady;
      if (this.nativeReady)
        this.nativePixels = new Uint8Array(this.canvas.width * this.canvas.height * 4);
      this.captureStatsAt = performance.now();
      this.captureFrames = 0;
      this.captureCallback = this.video.requestVideoFrameCallback(this.captureTick);
      this.loop(performance.now());
    } catch (error) {
      if (generation === this.generation)
        this.fail(error instanceof Error ? error.message : String(error));
    } finally {
      if (generation === this.generation) {
        this.starting = false;
        this.onUpdate();
      }
    }
  }
  configure(options: EngineOptions) {
    this.options = { ...options };
    this.machine.duration = options.duration;
    this.detector.sensitivity = options.sensitivity;
    this.detector.cooldown = options.cooldown;
  }
  calibrate() {
    if (!this.running) return;
    if (this.machine.state !== 'VISIBLE') {
      this.warning = 'Reappear before calibrating the room.';
      this.onUpdate();
      return;
    }
    this.calibrationAt = performance.now() + 3000;
    this.calibrationPending = true;
    this.captureStarted = false;
    this.warning = '';
    this.reference = undefined;
    this.onUpdate();
  }
  snap() {
    if (this.calibrationPending || this.reappearPending) return;
    if (!this.ready || !this.maskReady) {
      this.warning = 'Calibrate an empty room before your first vanish.';
      this.onUpdate();
      return;
    }
    if (this.machine.state === 'INVISIBLE') {
      this.reappearPending = true;
      this.reappearRequested = performance.now();
      this.lastInference[1] = 0;
      return;
    }
    this.machine.trigger(performance.now(), true);
    this.audio.gate(this.machine.audioOpen);
    this.onUpdate();
  }
  private async infer(index: number, now: number) {
    const generation = this.generation;
    this.inFlight[index] = true;
    try {
      const bitmap = await createImageBitmap(this.video, {
        resizeWidth: index === 0 ? 384 : 256,
        resizeHeight: index === 0 ? 216 : 256,
      });
      if (!this.running || generation !== this.generation || !this.workers[index]) {
        bitmap.close();
        return;
      }
      this.busy[index] = true;
      this.lastInference[index] = now;
      this.workers[index].postMessage({ type: 'frame', bitmap, time: now }, [bitmap]);
    } catch (error) {
      if (generation === this.generation) this.fail('Frame acquisition failed: ' + String(error));
    } finally {
      if (generation === this.generation) this.inFlight[index] = false;
    }
  }
  private captureTick = (now: number) => {
    if (!this.running) return;
    this.captureFrames++;
    if (now - this.captureStatsAt >= 1000) {
      this.captureFps = (this.captureFrames * 1000) / (now - this.captureStatsAt);
      this.captureFrames = 0;
      this.captureStatsAt = now;
    }
    this.captureCallback = this.video.requestVideoFrameCallback(this.captureTick);
  };
  private scheduleInference(now: number) {
    const periods = [
      this.detector.active ? 1000 / 30 : 50,
      Math.max(1000 / 18, this.segmentMs * 1.5),
    ];
    for (let i = 0; i < 2; i++)
      if (
        this.workerReady[i] &&
        !this.busy[i] &&
        !this.inFlight[i] &&
        now - this.lastInference[i] >= periods[i] &&
        (i === 0 || this.machine.state !== 'INVISIBLE' || this.reappearPending)
      )
        void this.infer(i, now);
  }
  private loop = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    this.scheduleInference(now);
    if (now - this.lastDraw < 1000 / 30 - 1) return;
    if (now - this.lastDraw > 70 && this.lastDraw) this.droppedFrames++;
    this.lastDraw = now;
    try {
      if (this.reappearPending && now - this.reappearRequested > 3000)
        throw new Error(
          'A fresh foreground mask was not available for reappearance. Output stopped safely.',
        );
      if (!this.visionReady && now - this.visionStartedAt > 15000)
        throw new Error('Local vision models did not initialize. Restart the engine.');
      for (let i = 0; i < 2; i++)
        if (this.busy[i] && now - this.lastInference[i] > (this.workerResponded[i] ? 3000 : 10000))
          throw new Error(
            `${i === 0 ? 'Hand' : 'Segmentation'} inference stalled. Processing stopped for privacy.`,
          );
      this.machine.tick(now);
      this.audio.gate(this.machine.audioOpen);
      if (
        this.calibrationPending &&
        now >= this.calibrationAt &&
        (!this.maskReady || this.personCoverage > 0.035)
      ) {
        this.calibrationAt = now + 500;
        this.captureStarted = false;
        this.warning =
          'Step fully out of view. The room is captured only when no person is detected.';
      }
      if (this.calibrationPending && now >= this.calibrationAt && !this.captureStarted) {
        this.calibrationAt = now;
        this.compositor!.calibrate(now);
        this.captureStarted = true;
      }
      this.compositor!.draw(
        this.video,
        this.machine.progress(now),
        this.machine.state === 'ERROR',
        now,
        this.options,
      );
      if (this.calibrationPending && this.captureStarted && this.compositor!.ready) {
        this.calibrationPending = false;
        this.warning = '';
        this.captureReference();
        this.onUpdate();
      }
      if (
        this.ready &&
        !this.calibrationPending &&
        this.machine.state === 'VISIBLE' &&
        now - this.motionAt > 3000
      ) {
        this.motionAt = now;
        this.checkMovement();
      }
      if (this.nativeReady && !this.nativeBusy && this.nativePixels) {
        this.nativeBusy = true;
        const start = performance.now();
        const gl = this.compositor!.gl;
        gl.readPixels(
          0,
          0,
          this.canvas.width,
          this.canvas.height,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          this.nativePixels,
        );
        this.nativeReadbackMs = performance.now() - start;
        void window
          .desktop!.nativeFrame(this.canvas.width, this.canvas.height, this.nativePixels)
          .finally(() => {
            this.nativeBusy = false;
          });
      }
      this.frames++;
      if (now - this.statsAt >= 500) {
        this.outputFps = (this.frames * 1000) / (now - this.statsAt);
        this.frames = 0;
        this.statsAt = now;
        this.onUpdate();
      }
    } catch (error) {
      this.fail(String(error));
    }
  };
  private sample() {
    const ctx = this.checkCanvas.getContext('2d')!;
    ctx.drawImage(this.video, 0, 0, 32, 18);
    return ctx.getImageData(0, 0, 32, 18).data;
  }
  private captureReference() {
    this.reference = this.sample();
  }
  private checkMovement() {
    if (!this.reference) return;
    const data = this.sample();
    let changed = 0;
    let count = 0;
    // Coarse corner-only scene change heuristic. Never infer hidden room pixels.
    for (let y = 0; y < 18; y++)
      for (let x = 0; x < 32; x++)
        if ((x < 5 || x > 26) && (y < 5 || y > 12)) {
          const i = (y * 32 + x) * 4;
          const d =
            (Math.abs(data[i] - this.reference[i]) +
              Math.abs(data[i + 1] - this.reference[i + 1]) +
              Math.abs(data[i + 2] - this.reference[i + 2])) /
            3;
          if (d > 65) changed++;
          count++;
        }
    if (changed / count > 0.7) {
      this.compositor!.ready = false;
      this.warning = 'The scene changed significantly. Recalibrate the empty room.';
      this.onUpdate();
    }
  }
  nativeFailure() {
    this.fail('Native camera transport stopped unexpectedly. Processing stopped for privacy.');
  }
  private fail(message: string) {
    this.stop();
    this.machine.fail();
    this.error = message;
    this.onUpdate();
  }
  stop() {
    ++this.generation;
    window.desktop?.nativeStop();
    this.nativeReady = false;
    this.nativeBusy = false;
    this.nativePixels = undefined;
    this.reappearPending = false;
    this.running = false;
    this.starting = false;
    cancelAnimationFrame(this.raf);
    this.video.cancelVideoFrameCallback(this.captureCallback);
    this.captureFps = 0;
    this.audio.stop();
    this.workers.forEach((w) => w.terminate());
    this.workers = [];
    this.busy = [false, false];
    this.inFlight = [false, false];
    this.workerReady = [false, false];
    this.workerResponded = [false, false];
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.stream = undefined;
    this.video.pause();
    this.video.srcObject = null;
    this.compositor?.dispose();
    this.compositor = undefined;
    this.calibrationPending = false;
    this.machine.disable();
    this.outputFps = 0;
    this.maskReady = false;
    this.handSeen = false;
    this.detector.reset();
    this.reference = undefined;
    this.onUpdate();
  }
}
