import {
  Component,
  ElementRef,
  ViewChild,
  afterNextRender,
  inject,
  DestroyRef,
  signal,
} from '@angular/core';
@Component({
  selector: 'veyl-hero-effect',
  standalone: true,
  template: `
    <canvas #canvas class="hero-canvas" [class.playing]="playing()" aria-hidden="true"></canvas>
    <button
      class="hero-effect-play"
      (click)="play()"
      [disabled]="busy()"
      aria-label="Play illustrative disappearance effect"
    >
      {{ busy() ? 'Playing…' : 'Play effect' }}
      <span aria-hidden="true">↗</span>
    </button>
  `,
})
export class HeroEffect {
  @ViewChild('canvas') canvas!: ElementRef<HTMLCanvasElement>;
  playing = signal(false);
  busy = signal(false);
  private start?: () => void;
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      let renderer:
        Awaited<ReturnType<(typeof import('./particle-demo'))['createDemo']>> | undefined;
      let frame = 0,
        last = 0,
        elapsed = 0,
        visible = false,
        disposed = false,
        started = false;
      const media = matchMedia('(prefers-reduced-motion: reduce)');
      const pause = () => {
        cancelAnimationFrame(frame);
        frame = 0;
      };
      const finish = () => {
        pause();
        this.playing.set(false);
        this.busy.set(false);
        renderer?.dispose();
        renderer = undefined;
        started = false;
      };
      const tick = (now: number) => {
        frame = 0;
        if (disposed || !visible || document.hidden || !renderer) return;
        elapsed += Math.min(80, now - last);
        last = now;
        const progress =
          elapsed < 1800
            ? elapsed / 1800
            : elapsed < 2500
              ? 1
              : Math.max(0, 1 - (elapsed - 2500) / 1800);
        try {
          renderer.draw(progress);
        } catch {
          finish();
          return;
        }
        if (elapsed >= 4300) {
          finish();
          return;
        }
        frame = requestAnimationFrame(tick);
      };
      const resume = () => {
        if (visible && !document.hidden && renderer && !frame) {
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
      };
      this.start = async () => {
        if (started || disposed) return;
        if (media.matches) {
          document.querySelector<HTMLAnchorElement>('.hero-actions a[href="#experience"]')?.click();
          return;
        }
        started = true;
        elapsed = 0;
        this.busy.set(true);
        try {
          const { createDemo } = await import('./particle-demo');
          const result = await createDemo(this.canvas.nativeElement);
          if (disposed || media.matches) {
            result.dispose();
            finish();
            return;
          }
          renderer = result;
          result.draw(0);
          this.playing.set(true);
          resume();
        } catch {
          finish();
        }
      };
      const observer = new IntersectionObserver(
        (entries) => {
          visible = entries[0].isIntersecting;
          visible ? resume() : pause();
        },
        { threshold: 0.12 },
      );
      observer.observe(this.canvas.nativeElement);
      const change = () => (document.hidden ? pause() : resume());
      document.addEventListener('visibilitychange', change);
      const reduce = () => {
        if (media.matches) finish();
      };
      media.addEventListener('change', reduce);
      destroy.onDestroy(() => {
        disposed = true;
        finish();
        observer.disconnect();
        document.removeEventListener('visibilitychange', change);
        media.removeEventListener('change', reduce);
      });
    });
  }
  play() {
    this.start?.();
  }
}
