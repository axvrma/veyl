export type VanishState =
  'DISABLED' | 'VISIBLE' | 'VANISHING' | 'INVISIBLE' | 'REAPPEARING' | 'ERROR';
export class VanishMachine {
  state: VanishState = 'DISABLED';
  private started = 0;
  duration = 2500;
  audioEnabled = true;
  enable() {
    if (this.state === 'DISABLED' || this.state === 'ERROR') this.state = 'VISIBLE';
  }
  disable() {
    this.state = 'DISABLED';
  }
  fail() {
    this.state = 'ERROR';
  }
  trigger(now: number, backgroundReady: boolean): boolean {
    if (!backgroundReady) return false;
    if (this.state === 'VISIBLE') {
      this.state = 'VANISHING';
    } else if (this.state === 'INVISIBLE') this.state = 'REAPPEARING';
    else return false;
    this.started = now;
    return true;
  }
  tick(now: number) {
    if (now - this.started >= this.duration) {
      if (this.state === 'VANISHING') this.state = 'INVISIBLE';
      else if (this.state === 'REAPPEARING') {
        this.state = 'VISIBLE';
      }
    }
  }
  get audioOpen() {
    return this.state === 'VISIBLE' && this.audioEnabled;
  }
  progress(now: number): number {
    if (this.state === 'INVISIBLE' || this.state === 'ERROR' || this.state === 'DISABLED') return 1;
    if (this.state === 'VISIBLE') return 0;
    const t = Math.min(1, Math.max(0, (now - this.started) / this.duration));
    return this.state === 'REAPPEARING' ? 1 - t : t;
  }
}
