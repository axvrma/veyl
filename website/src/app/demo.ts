import {
  Component,
  ElementRef,
  ViewChild,
  afterNextRender,
  signal,
  DestroyRef,
  inject,
} from '@angular/core';
@Component({
  selector: 'veyl-demo',
  standalone: true,
  template: `
    <div
      class="demo-shell"
      [attr.data-state]="state()"
      [attr.data-mode]="
        reduced() ? 'reduced' : fallback() ? 'static' : ready() ? 'webgl' : 'poster'
      "
    >
      <div class="demo-topbar">
        <span>
          <i class="live-dot"></i>
          VEYL PLAYGROUND
        </span>
        <span>ILLUSTRATIVE DEMO · NO LIVE CAPTURE</span>
      </div>
      <div class="demo-stage" #stage>
        <img
          class="demo-poster"
          [src]="invisible() ? '/assets/room.webp' : '/assets/scene.webp'"
          alt="Illustrative call preview; the seated person disappears to reveal the empty studio"
          width="1280"
          height="720"
          loading="lazy"
        />
        <canvas
          #canvas
          class="demo-canvas"
          [class.is-ready]="ready() && !fallback() && !reduced()"
          aria-label="Interactive foreground particle demonstration"
        ></canvas>
        <div class="demo-overlay">
          <span class="demo-name">
            You
            <small>with VEYL</small>
          </span>
          <span class="mic-status" [class.is-muted]="muted()">
            <span aria-hidden="true">{{ muted() ? '⊘' : '⌁' }}</span>
            {{ muted() ? 'Mic silent' : 'Mic active' }}
            <small>illustrative</small>
          </span>
        </div>
      </div>
      <div class="demo-controls">
        <div>
          <span class="demo-state" role="status" aria-live="polite">{{ state() }}</span>
          <span class="demo-hint">
            {{
              reduced()
                ? 'Reduced motion · instant preview'
                : fallback()
                  ? 'Static preview · WebGL unavailable'
                  : 'Same particle engine. A bundled scene.'
            }}
          </span>
        </div>
        <div class="snap-buttons">
          <button class="snap-button" (click)="snap(false)" [disabled]="busy() || invisible()">
            Snap
            <span aria-hidden="true">✦</span>
          </button>
          <button
            class="snap-button secondary"
            (click)="snap(true)"
            [disabled]="busy() || !invisible()"
          >
            Snap again
            <span aria-hidden="true">↶</span>
          </button>
        </div>
      </div>
    </div>
  `,
})
export class Demo {
  @ViewChild('canvas') canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('stage') stage!: ElementRef<HTMLElement>;
  state = signal('Visible');
  invisible = signal(false);
  busy = signal(false);
  muted = signal(false);
  reduced = signal(false);
  fallback = signal(false);
  ready = signal(false);
  private renderer?: { draw(progress: number): void; dispose(): void };
  private loading?: Promise<void>;
  private active = false;
  private disposed = false;
  private frame = 0;
  private progress = 0;
  private target = 0;
  private last = 0;
  private observer?: IntersectionObserver;
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const media = matchMedia('(prefers-reduced-motion: reduce)');
      this.reduced.set(media.matches);
      const change = () => {
        this.reduced.set(media.matches);
        if (media.matches && this.busy()) this.finish();
      };
      media.addEventListener('change', change);
      this.observer = new IntersectionObserver(
        (entries) => {
          this.active = entries[0].isIntersecting;
          if (this.active && !document.hidden) {
            if (!this.reduced() && !this.fallback()) void this.load();
            this.resume();
          } else this.pause();
        },
        { threshold: 0.05 },
      );
      this.observer.observe(this.stage.nativeElement);
      const visibility = () => (document.hidden ? this.pause() : this.resume());
      document.addEventListener('visibilitychange', visibility);
      const contextlost = (event: Event) => {
        event.preventDefault();
        this.fallback.set(true);
        this.finish();
      };
      this.canvas.nativeElement.addEventListener('webglcontextlost', contextlost);
      destroy.onDestroy(() => {
        this.disposed = true;
        this.pause();
        this.observer?.disconnect();
        media.removeEventListener('change', change);
        document.removeEventListener('visibilitychange', visibility);
        this.canvas.nativeElement.removeEventListener('webglcontextlost', contextlost);
        this.renderer?.dispose();
      });
    });
  }
  private load() {
    return (this.loading ??= (async () => {
      try {
        const { createDemo } = await import('./particle-demo');
        const renderer = await createDemo(this.canvas.nativeElement);
        if (this.disposed) {
          renderer.dispose();
          return;
        }
        this.renderer = renderer;
        renderer.draw(this.progress);
        this.ready.set(true);
      } catch {
        if (!this.disposed) this.fallback.set(true);
      }
    })());
  }
  async snap(returning: boolean) {
    if (this.busy() || returning !== this.invisible()) return;
    this.busy.set(true);
    this.target = returning ? 0 : 1;
    this.muted.set(true);
    this.state.set(returning ? 'Reappearing' : 'Disappearing');
    if (this.reduced() || this.fallback()) {
      this.finish();
      return;
    }
    await this.load();
    if (this.disposed) return;
    if (this.fallback()) {
      this.finish();
      return;
    }
    this.resume();
  }
  private resume() {
    if (!this.active || document.hidden || !this.busy() || !this.renderer || this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  private tick = (now: number) => {
    this.frame = 0;
    if (!this.active || document.hidden || this.disposed) return;
    const delta = Math.min(100, now - this.last) / 2400;
    this.last = now;
    this.progress = this.target
      ? Math.min(1, this.progress + delta)
      : Math.max(0, this.progress - delta);
    try {
      this.renderer?.draw(this.progress);
    } catch {
      this.fallback.set(true);
      this.finish();
      return;
    }
    if (this.progress === this.target) this.finish();
    else this.frame = requestAnimationFrame(this.tick);
  };
  private pause() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  private finish() {
    this.pause();
    this.progress = this.target;
    this.invisible.set(this.target === 1);
    this.busy.set(false);
    this.muted.set(this.target === 1);
    this.state.set(this.target ? 'Invisible' : 'Visible');
    if (!this.fallback())
      try {
        this.renderer?.draw(this.progress);
      } catch {
        this.fallback.set(true);
      }
  }
}
