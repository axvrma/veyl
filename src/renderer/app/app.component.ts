import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { VanishEngine, defaultOptions, type EngineOptions } from '../../engine/camera/engine';
@Component({
  selector: 'sv-app',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild('preview', { static: true }) preview!: ElementRef<HTMLCanvasElement>;
  engine!: VanishEngine;
  page = signal<'studio' | 'settings' | 'diagnostics'>('studio');
  revision = signal(0);
  devices = signal<MediaDeviceInfo[]>([]);
  camera = signal('');
  microphone = signal('');
  audioOutput = signal('');
  settings = signal<EngineOptions>({ ...defaultOptions });
  enabled = signal(false);
  starting = signal(false);
  error = signal('');
  status = signal('DISABLED');
  roomReady = signal(false);
  fps = signal(0);
  inputLevel = signal(0);
  outputLevel = signal(0);
  calibration = signal(0);
  warning = signal('');
  vision = signal(false);
  background = signal(false);
  login = signal(false);
  packaged = signal(false);
  mirror = signal(true);
  shortcut = signal('CommandOrControl+Shift+V');
  systemMetrics = signal({ cpu: 0, memory: 0 });
  private metricsTimer?: ReturnType<typeof setInterval>;
  private unsubscribe?: () => void;
  private unsubscribeNative?: () => void;
  nativeActivatable = signal(false);
  async activateCamera() {
    this.info.set(
      (await window.desktop?.nativeActivate()) ??
        'Native integration is available in the desktop app.',
    );
  }
  private launchVersion = 0;
  info = signal('');
  constructor() {
    try {
      const stored = JSON.parse(localStorage.getItem('snap-preferences') ?? '{}');
      this.settings.set({ ...defaultOptions, ...stored.effect });
      this.mirror.set(stored.mirror ?? true);
    } catch {}
  }
  ngAfterViewInit() {
    this.engine = new VanishEngine(this.preview.nativeElement);
    this.engine.configure(this.settings());
    this.engine.onUpdate = () => this.refresh();
    void this.loadDevices();
    void window.desktop?.readPreferences().then((value) => {
      if (value) {
        this.login.set(value.login);
        this.background.set(value.background);
        this.shortcut.set(value.shortcut);
        this.packaged.set(value.packaged);
      }
    });
    void window.desktop?.nativeCapabilities().then((value) => this.nativeActivatable.set(value));
    this.unsubscribeNative = window.desktop?.onNativeStatus((message) => {
      this.info.set(message);
      void this.loadDevices();
    });
    navigator.mediaDevices.addEventListener('devicechange', this.deviceChange);
    this.unsubscribe = window.desktop?.onAction((action) => {
      if (action === 'snap') this.snap();
      else if (action === 'toggle') void this.toggle();
      else if (action === 'settings') this.navigate('settings');
      else if (action === 'stop') this.stop();
      else if (action === 'native-failure') this.engine.nativeFailure();
      else if (action === 'wake')
        this.info.set('System resumed. Enable the engine when you are ready.');
    });
  }
  private deviceChange = () => {
    void this.loadDevices();
  };
  private refresh() {
    this.enabled.set(this.engine.active);
    this.starting.set(this.engine.loading);
    this.status.set(this.engine.machine.state);
    this.roomReady.set(this.engine.ready);
    this.fps.set(this.engine.outputFps);
    if (this.engine.error) this.error.set(this.engine.error);
    this.warning.set(this.engine.warning);
    this.inputLevel.set(this.engine.audio.inputLevel);
    this.outputLevel.set(this.engine.audio.outputLevel);
    this.calibration.set(this.engine.calibrationSeconds);
    this.vision.set(this.engine.visionReady);
    if (this.page() === 'diagnostics') this.revision.update((x) => x + 1);
  }
  async loadDevices() {
    this.devices.set(await navigator.mediaDevices.enumerateDevices());
  }
  trackDevice(_index: number, device: MediaDeviceInfo) {
    return device.deviceId;
  }
  get cameras() {
    return this.devices().filter(
      (d) => d.kind === 'videoinput' && !/snap vanish camera/i.test(d.label),
    );
  }
  get nativeDevicePresent() {
    return this.devices().some(
      (d) => d.kind === 'videoinput' && /snap vanish camera/i.test(d.label),
    );
  }
  get microphones() {
    return this.devices().filter(
      (d) => d.kind === 'audioinput' && !/blackhole|snap vanish|loopback|vb-audio/i.test(d.label),
    );
  }
  get virtualOutputs() {
    return this.devices().filter(
      (d) => d.kind === 'audiooutput' && /blackhole|snap vanish|loopback|vb-audio/i.test(d.label),
    );
  }
  async toggle() {
    if (this.enabled() || this.starting()) {
      this.stop();
      return;
    }
    await this.start();
  }
  private async start() {
    const version = ++this.launchVersion;
    this.error.set('');
    this.starting.set(true);
    try {
      await window.desktop?.permissions();
      if (version !== this.launchVersion) return;
      await this.engine.start(this.camera(), this.microphone());
      await this.loadDevices();
      if (this.audioOutput()) await this.engine.audio.route(this.audioOutput());
    } catch (error) {
      this.error.set(String(error));
    } finally {
      if (version === this.launchVersion) this.starting.set(false);
    }
  }
  stop() {
    ++this.launchVersion;
    this.starting.set(false);
    this.engine?.stop();
    this.info.set('Engine stopped. Camera and microphone released.');
  }
  snap() {
    this.engine?.snap();
  }
  calibrate() {
    this.engine.calibrate();
  }
  async selectDevice(kind: 'camera' | 'microphone', event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    (kind === 'camera' ? this.camera : this.microphone).set(value);
    if (this.enabled()) {
      this.stop();
      await this.start();
    }
  }
  async route(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    try {
      await this.engine.audio.route(value);
      this.audioOutput.set(value);
    } catch (error) {
      this.error.set(String(error));
    }
  }
  option(key: keyof EngineOptions, event: Event) {
    const value = (event.target as HTMLInputElement).value;
    const numeric = [
      'duration',
      'sensitivity',
      'cooldown',
      'density',
      'size',
      'wind',
      'turbulence',
    ];
    this.settings.update((v) => ({ ...v, [key]: numeric.includes(key) ? Number(value) : value }));
    this.engine.configure(this.settings());
    this.save();
  }
  setMirror() {
    this.mirror.update((v) => !v);
    this.save();
  }
  private save() {
    localStorage.setItem(
      'snap-preferences',
      JSON.stringify({ effect: this.settings(), mirror: this.mirror() }),
    );
  }
  async preference(kind: 'background' | 'login', event: Event) {
    const value = (event.target as HTMLInputElement).checked;
    const result = await window.desktop?.preferences({ [kind]: value });
    if (result) (kind === 'background' ? this.background : this.login).set(value);
  }
  async setShortcut(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    const ok = await window.desktop?.preferences({ shortcut: value });
    if (ok) {
      this.shortcut.set(value);
      this.info.set('Global shortcut updated.');
    } else
      this.error.set('Shortcut unavailable or invalid. The previous shortcut is still active.');
  }
  mute() {
    this.engine.machine.audioEnabled = !this.engine.machine.audioEnabled;
    this.engine.audio.gate(this.engine.machine.audioOpen);
    this.revision.update((v) => v + 1);
  }
  navigate(page: 'studio' | 'settings' | 'diagnostics') {
    this.page.set(page);
    if (this.metricsTimer) clearInterval(this.metricsTimer);
    if (page === 'diagnostics') {
      void this.metrics();
      this.metricsTimer = setInterval(() => void this.metrics(), 1500);
    }
  }
  private async metrics() {
    if (this.page() !== 'diagnostics' || document.hidden) return;
    const items = (await window.desktop?.metrics()) ?? [];
    this.systemMetrics.set({
      cpu: items.reduce((s, m) => s + m.cpu, 0),
      memory: items.reduce((s, m) => s + m.memoryKB, 0) / 1024,
    });
  }
  get shortcutLabel() {
    const symbols: Record<string, string> = {
      CommandOrControl: '⌘',
      Command: '⌘',
      Control: '⌃',
      Shift: '⇧',
      Alt: '⌥',
    };
    return this.shortcut()
      .split('+')
      .map((key) => symbols[key] ?? key.toUpperCase())
      .join(' ');
  }
  get micOpen() {
    this.revision();
    return this.engine?.machine.audioOpen ?? false;
  }
  get stateLabel() {
    const labels: Record<string, string> = {
      DISABLED: 'Standby',
      VISIBLE: 'Visible',
      VANISHING: 'Vanishing',
      INVISIBLE: 'Invisible',
      REAPPEARING: 'Reappearing',
      ERROR: 'Stopped safely',
    };
    return labels[this.status()];
  }
  get levelBars() {
    return Array.from({ length: 20 }, (_, i) => i);
  }
  ngOnDestroy() {
    this.engine?.stop();
    this.unsubscribe?.();
    this.unsubscribeNative?.();
    if (this.metricsTimer) clearInterval(this.metricsTimer);
    navigator.mediaDevices.removeEventListener('devicechange', this.deviceChange);
  }
}
