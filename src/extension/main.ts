import { VanishEngine } from '../engine/camera/engine';
import { AudioEngine } from '../engine/audio/audio-engine';
import { VisionBridge } from './vision-bridge';

// Installed at document_start, before the call app saves a reference to getUserMedia.
// No processing or capture occurs until the user explicitly enables this tab.
const media = navigator.mediaDevices;
if (media?.getUserMedia) {
  const original = media.getUserMedia.bind(media);
  let controller: CallStudio | undefined;
  let mode: 'choice' | 'processed' | 'original' = 'choice';
  let rawUsed = false;
  let choose!: () => void;
  const decision = new Promise<void>((resolve) => {
    choose = resolve;
  });
  media.getUserMedia = async (constraints) => {
    if (!constraints?.audio && !constraints?.video) return original(constraints);
    // Call apps often acquire a pre-join stream immediately. Queue it before any
    // capture, so a cached raw preview cannot bypass the later enabled engine.
    if (mode === 'choice') await decision;
    if (mode === 'original') {
      rawUsed = true;
      return original(constraints);
    }
    if (!controller) throw new DOMException('Tab closed before capture was enabled.', 'AbortError');
    return controller.forCall(constraints);
  };

  class CallStudio {
    armed = false;
    private starting = false;
    private version = 0;
    private startingPromise?: Promise<void>;
    private output?: MediaStream;
    private leases = new Set<MediaStreamTrack>();
    private everShared = false;
    private idleAt = 0;
    private physical = new Map<string, MediaTrackSettings>();
    private bridge = new VisionBridge();
    private root = document.createElement('section');
    private canvas: HTMLCanvasElement;
    private engine: VanishEngine;
    private message = '';
    private timer: ReturnType<typeof setInterval>;
    constructor(private base: string) {
      this.root.id = 'snap-vanish-studio';
      this.root.setAttribute('aria-label', 'VEYL studio');
      const node = (
        tag: string,
        attributes: Record<string, string> = {},
        ...children: (Node | string)[]
      ) => {
        const element = document.createElement(tag);
        for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
        element.append(...children);
        return element;
      };
      const button = (action: string, text: string, disabled = false) =>
        node('button', { 'data-action': action, ...(disabled ? { disabled: '' } : {}) }, text);
      const label = (text: string, child: Node) => node('label', {}, text, child);
      const camera = node(
        'select',
        { 'data-camera': '', 'aria-label': 'VEYL camera' },
        node('option', { value: '' }, 'System default camera'),
      );
      const microphone = node(
        'select',
        { 'data-microphone': '', 'aria-label': 'VEYL microphone' },
        node('option', { value: '' }, 'System default microphone'),
      );
      const start = button('start', 'Enable for this tab');
      start.className = 'sv-primary';
      const off = button('off', 'Use regular camera');
      off.className = 'sv-link';
      const minimize = button('minimize', '−');
      minimize.setAttribute('aria-label', 'Minimize VEYL');
      this.root.append(
        node(
          'header',
          {},
          node(
            'strong',
            {},
            node('img', { src: base + 'icons/32.png', alt: '', width: '24', height: '24' }),
            'VEYL',
          ),
          minimize,
        ),
        node(
          'div',
          { class: 'sv-body' },
          node('p', { class: 'sv-tagline' }, 'Control your presence.'),
          node('canvas', { 'aria-label': 'VEYL processed preview' }),
          node(
            'p',
            { 'data-status': '', role: 'status' },
            'Off · enable before joining your call.',
          ),
          label('Camera', camera),
          label('Microphone', microphone),
          start,
          button('calibrate', 'Capture empty room', true),
          button('snap', 'Vanish', true),
          node(
            'label',
            { class: 'sv-check' },
            node('input', { type: 'checkbox', 'data-mute': '' }),
            'Mute processed microphone',
          ),
          label(
            'Effect duration',
            node('input', {
              'aria-label': 'VEYL effect duration',
              'data-duration': '',
              type: 'range',
              min: '800',
              max: '4000',
              step: '100',
              value: '2500',
            }),
          ),
          label(
            'Snap sensitivity',
            node('input', {
              'aria-label': 'VEYL sensitivity',
              'data-sensitivity': '',
              type: 'range',
              min: '0.1',
              max: '1',
              step: '0.05',
              value: '0.55',
            }),
          ),
          button('stop', 'Stop camera & microphone'),
          off,
          node('p', { 'data-detail': '', class: 'sv-note' }, 'Enable before joining your call.'),
          node(
            'details',
            {},
            node('summary', {}, 'Diagnostics'),
            node('p', { 'data-diagnostics': '', class: 'sv-note' }),
          ),
          node('p', { class: 'sv-note' }, 'Local processing · no recording · no driver'),
        ),
      );
      document.documentElement.append(this.root);
      this.canvas = this.root.querySelector('canvas')!;
      const capture = async (constraints: MediaStreamConstraints) => {
        const stream = await original(constraints);
        for (const track of stream.getTracks()) this.physical.set(track.kind, track.getSettings());
        return stream;
      };
      this.engine = new VanishEngine(this.canvas, {
        baseUrl: base,
        capture,
        createWorker: this.bridge.createWorker,
        audio: new AudioEngine(capture),
      });
      this.engine.onUpdate = () => {
        if (!this.engine.active && !this.engine.loading && !this.starting && this.output)
          this.releaseOutputs();
        this.render();
      };
      this.engine.onFrame = () => {
        (
          this.output?.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined
        )?.requestFrame();
      };
      this.button('start').onclick = () => {
        void this.start();
      };
      this.button('calibrate').onclick = () => this.engine.calibrate();
      this.button('snap').onclick = () => this.engine.snap();
      this.button('stop').onclick = () =>
        this.stop('Stopped · outgoing tracks ended. Enable again before rejoining.');
      this.button('off').onclick = () => {
        this.stop('Off · new camera requests use the regular camera.');
        this.armed = false;
        mode = 'original';
        choose();
        this.render();
      };
      this.button('minimize').onclick = () => this.root.classList.toggle('sv-minimized');
      this.root.querySelector<HTMLInputElement>('[data-mute]')!.onchange = (event) => {
        this.engine.machine.audioEnabled = !(event.target as HTMLInputElement).checked;
        this.engine.audio.gate(this.engine.machine.audioOpen);
      };
      for (const [attribute, option, scale] of [
        ['duration', 'duration', 1],
        ['sensitivity', 'sensitivity', 1],
      ] as const)
        this.root.querySelector<HTMLInputElement>(`[data-${attribute}]`)!.oninput = (event) =>
          this.engine.configure({
            ...this.engine.options,
            [option]: Number((event.target as HTMLInputElement).value) * scale,
          });
      this.timer = setInterval(() => {
        for (const track of this.leases)
          if (track.readyState === 'ended') this.leases.delete(track);
        if (this.everShared && !this.leases.size && this.engine.active) {
          if (!this.idleAt) this.idleAt = performance.now();
          if (performance.now() - this.idleAt > 2500)
            this.stop('Call tracks closed · camera and microphone released.');
        } else this.idleAt = 0;
        this.render();
      }, 500);
      window.addEventListener('pagehide', () => {
        this.stop('Page closed');
        mode = 'processed';
        choose();
        clearInterval(this.timer);
      });
      navigator.mediaDevices.addEventListener('devicechange', () => {
        if (!this.engine.active) void this.devices();
      });
      void this.devices();
      this.render();
    }
    show() {
      this.root.classList.remove('sv-minimized');
    }
    private button(action: string) {
      return this.root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
    }
    private async devices() {
      const devices = await media.enumerateDevices().catch(() => []);
      for (const kind of ['camera', 'microphone'] as const) {
        const select = this.root.querySelector<HTMLSelectElement>(`[data-${kind}]`)!;
        const value = select.value;
        while (select.options.length > 1) select.remove(1);
        for (const device of devices.filter(
          (device) => device.kind === (kind === 'camera' ? 'videoinput' : 'audioinput'),
        )) {
          const option = document.createElement('option');
          option.value = device.deviceId;
          option.textContent = device.label || `${kind} ${select.options.length}`;
          select.append(option);
        }
        if ([...select.options].some((option) => option.value === value)) select.value = value;
      }
    }
    private start() {
      if (rawUsed) {
        location.reload();
        return;
      }
      if (this.starting) return this.startingPromise;
      this.armed = true;
      this.starting = true;
      this.message = 'Starting local camera and models…';
      const version = ++this.version;
      this.render();
      this.startingPromise = (async () => {
        try {
          this.releaseOutputs();
          this.engine.stop();
          await this.bridge.open(this.base);
          if (version !== this.version) return;
          await this.engine.start(
            this.root.querySelector<HTMLSelectElement>('[data-camera]')!.value,
            this.root.querySelector<HTMLSelectElement>('[data-microphone]')!.value,
          );
          const deadline = performance.now() + 16000;
          while (
            version === this.version &&
            this.engine.active &&
            !this.engine.visionReady &&
            performance.now() < deadline
          )
            await new Promise((resolve) => setTimeout(resolve, 50));
          if (version !== this.version) return;
          if (!this.engine.active || !this.engine.visionReady || !this.engine.audio.outputStream)
            throw new Error(
              this.engine.error ||
                this.engine.warning ||
                'Camera, microphone and both vision models must be ready.',
            );
          this.output = this.canvas.captureStream(0);
          this.engine.onFrame();
          this.message = '';
          await this.devices();
        } catch (error) {
          if (version !== this.version) return;
          this.stop(
            `Processing blocked: ${error instanceof Error ? error.message : String(error)} No regular-camera fallback.`,
          );
        } finally {
          if (version === this.version) {
            this.starting = false;
            this.render();
          }
        }
      })();
      mode = 'processed';
      choose();
      return this.startingPromise;
    }
    async forCall(constraints: MediaStreamConstraints = {}) {
      if (this.startingPromise && this.starting) await this.startingPromise;
      if (!this.engine.active || !this.output || !this.engine.audio.outputStream)
        throw new DOMException(
          'VEYL is protecting this tab. Enable its engine before requesting camera/microphone.',
          'NotReadableError',
        );
      if (!constraints.video && !constraints.audio) throw new TypeError('Request video or audio.');
      for (const [kind, request] of [
        ['video', constraints.video],
        ['audio', constraints.audio],
      ] as const) {
        if (!request || typeof request !== 'object') continue;
        const exact =
          typeof request.deviceId === 'object' && !Array.isArray(request.deviceId)
            ? request.deviceId.exact
            : undefined;
        const requested = exact === undefined ? [] : Array.isArray(exact) ? exact : [exact];
        if (
          requested.length &&
          !requested.some((id) =>
            ['default', 'communications', this.physical.get(kind)?.deviceId].includes(id),
          )
        )
          throw new DOMException(
            'Choose inputs in VEYL before enabling; stop and rejoin to change devices.',
            'OverconstrainedError',
          );
      }
      const tracks: MediaStreamTrack[] = [];
      if (constraints.video) tracks.push(this.output.getVideoTracks()[0].clone());
      if (constraints.audio)
        tracks.push(this.engine.audio.outputStream.getAudioTracks()[0].clone());
      for (const track of tracks) this.leases.add(track);
      this.everShared = true;
      this.idleAt = 0;
      this.render();
      return new MediaStream(tracks);
    }
    private releaseOutputs() {
      this.leases.forEach((track) => track.stop());
      this.leases.clear();
      this.output?.getTracks().forEach((track) => track.stop());
      this.output = undefined;
      this.everShared = false;
      this.idleAt = 0;
    }
    private stop(message: string) {
      ++this.version;
      this.starting = false;
      this.message = message;
      this.releaseOutputs();
      this.engine.stop();
      this.bridge.close();
      this.render();
    }
    private render() {
      const active = this.engine.active;
      this.root.dataset.state = this.starting ? 'STARTING' : this.engine.machine.state;
      this.root.dataset.armed = String(this.armed);
      this.root.dataset.mode = mode;
      this.root.dataset.audio = String(this.engine.machine.audioOpen);
      this.root.dataset.processor = this.engine.audio.processor;
      this.root.querySelector('[data-status]')!.textContent =
        this.engine.error ||
        this.message ||
        (mode === 'choice'
          ? 'Choose VEYL or the regular camera before your call starts.'
          : this.engine.calibrating
            ? `Empty-room capture · ${this.engine.calibrationSeconds}s · step away`
            : `${this.engine.machine.state.toLowerCase()} · ${this.engine.ready ? 'room captured' : 'capture an empty room'} · ${Math.round(this.engine.outputFps)} FPS`);
      this.button('start').disabled = active || this.starting;
      this.button('stop').disabled = !active && !this.starting;
      this.button('start').textContent = rawUsed ? 'Reload tab to use VEYL' : 'Enable for this tab';
      this.button('off').textContent = this.armed ? 'Turn off for this tab' : 'Use regular camera';
      this.button('calibrate').disabled =
        !active || !this.engine.visionReady || this.engine.calibrating;
      this.button('snap').disabled =
        !active ||
        !this.engine.ready ||
        !this.engine.maskReady ||
        this.engine.calibrating ||
        !['VISIBLE', 'INVISIBLE'].includes(this.engine.machine.state);
      this.button('snap').textContent =
        this.engine.machine.state === 'INVISIBLE' ? 'Reappear' : 'Vanish';
      for (const select of this.root.querySelectorAll('select'))
        select.disabled = active || this.starting;
      this.root.querySelector('[data-detail]')!.textContent = active
        ? this.engine.warning ||
          'Your call receives processed video and audio. Use its mute normally; VEYL never unmutes it.'
        : mode === 'choice'
          ? 'Camera requests wait for your choice. Enable VEYL to process them, or choose the regular camera.'
          : rawUsed
            ? 'Regular capture is in use. Reload this tab to switch to VEYL safely.'
            : 'Stopping ends outgoing tracks. Processing errors never fall back to the regular camera.';
      this.root.querySelector('[data-diagnostics]')!.textContent =
        `${this.leases.size} outgoing tracks · ${this.engine.audio.processor}\nCamera ${this.engine.actualResolution} · ${this.engine.cameraFps.toFixed(1)} FPS\nHands ${this.engine.handDelegate}: ${this.engine.handMs.toFixed(1)} ms · segmentation: ${this.engine.segmentMs.toFixed(1)} ms\nInput ${this.engine.audio.inputLevel.toFixed(4)} · output ${this.engine.audio.outputLevel.toFixed(4)} · ${Math.round(this.engine.outputFps)} FPS`;
    }
  }
  const bootstrap = (event: MessageEvent) => {
    if (event.source !== window || event.origin !== location.origin) return;
    if (event.data?.type === 'snap-vanish-show') {
      controller?.show();
      return;
    }
    if (controller || event.data?.type !== 'snap-vanish-bootstrap') return;
    const base = String(event.data.base);
    if (!/^chrome-extension:\/\/[a-p]{32}\/$/.test(base)) return;
    const init = () => {
      if (controller) return;
      controller = new CallStudio(base);
    };
    if (document.documentElement) init();
    else document.addEventListener('DOMContentLoaded', init, { once: true });
  };
  window.addEventListener('message', bootstrap);
  window.postMessage({ type: 'snap-vanish-request-bootstrap' }, location.origin);
}
