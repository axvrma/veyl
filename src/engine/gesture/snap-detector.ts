export interface Point {
  x: number;
  y: number;
  z?: number;
}
export type SnapPhase =
  'IDLE' | 'PREPARATION' | 'RELEASE' | 'AUDIO_CONFIRMATION' | 'CONFIRMED' | 'COOLDOWN';
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
/** Two temporal observations are mandatory; a static pose or sound alone cannot fire. */
export class SnapDetector {
  phase: SnapPhase = 'IDLE';
  sensitivity = 0.55;
  cooldown = 1400;
  confidence = 0;
  preparations = 0;
  releases = 0;
  transients = 0;
  confirmations = 0;
  lastOutcome = 'Awaiting a snap';
  lastAudioStrength = 0;
  private preparedAt = 0;
  private lastCompressedAt = 0;
  private releaseAt = -Infinity;
  private lastAudio = -Infinity;
  private lastFire = -Infinity;
  private lastAt = 0;
  private lastDistance = 1;
  private compressedFrames = 0;
  onSnap: () => void = () => {};
  canTrigger: () => boolean = () => true;
  audio(now: number, strength: number) {
    this.transients++;
    this.lastAudioStrength = strength;
    if (strength < 0.18 + (1 - this.sensitivity) * 0.25) {
      if (this.phase === 'AUDIO_CONFIRMATION')
        this.lastOutcome = 'Visual release found; sound was too weak';
      return;
    }
    this.lastAudio = now;
    this.confirm(now);
  }
  private confirm(now: number) {
    if (this.phase !== 'AUDIO_CONFIRMATION') return;
    if (Math.abs(this.lastAudio - this.releaseAt) > 160 || now - this.lastFire < this.cooldown)
      return;
    if (!this.canTrigger()) {
      this.reset('Wait until the current effect finishes');
      return;
    }
    this.phase = 'CONFIRMED';
    this.lastFire = now;
    this.confidence = 1;
    this.confirmations++;
    this.lastOutcome = 'Snap confirmed';
    this.onSnap();
    this.phase = 'COOLDOWN';
  }
  update(points: Point[] | undefined, score: number, now: number) {
    if (this.phase === 'COOLDOWN') {
      if (now - this.lastFire < this.cooldown) return;
      this.reset();
    }
    if (this.phase === 'AUDIO_CONFIRMATION') {
      if (now - this.releaseAt > 180) this.reset('Visual release found; no matching sound');
      else {
        this.confirm(now);
        return;
      }
    }
    if (!points || points.length < 21 || score < 0.65) {
      this.reset(this.phase === 'PREPARATION' ? 'Hand lost during preparation' : undefined);
      return;
    }
    const scale = distance(points[0], points[9]);
    if (scale < 0.035) {
      this.reset('Bring the hand closer to the camera');
      return;
    }
    const d = distance(points[4], points[12]) / scale;
    const compression = distance(points[12], points[9]) / scale;
    const dt = now - this.lastAt;
    if (dt > 200 && this.phase === 'PREPARATION')
      this.reset('Tracking gap interrupted preparation');
    const velocity = dt > 0 && dt <= 200 ? ((d - this.lastDistance) / dt) * 1000 : 0;
    const threshold = 0.22 + this.sensitivity * 0.16;
    if (d < threshold && compression < 1.25) {
      if (this.phase === 'IDLE') {
        this.phase = 'PREPARATION';
        this.preparedAt = now;
        this.preparations++;
        this.lastOutcome = 'Finger contact detected';
      }
      this.compressedFrames++;
      this.lastCompressedAt = now;
      this.confidence = 0.45;
    } else if (this.phase === 'PREPARATION') {
      const elapsed = now - this.preparedAt;
      // A held contact stays armed. Only the release interval expires, not the pose itself.
      if (now - this.lastCompressedAt > 200 || elapsed < 20 || dt > 200) {
        this.reset('Release was too slow or tracking stalled');
      } else {
        // At camera/inference boundaries a fast snap can contain only one contact sample.
        // That path still requires high hand confidence, a fast release and matching audio.
        const prepared =
          this.compressedFrames >= 2 ||
          (this.compressedFrames === 1 && score >= 0.85 && elapsed <= 180);
        if (prepared && d > threshold + 0.18 && velocity > 3.5 - this.sensitivity * 1.5) {
          this.phase = 'RELEASE';
          this.releaseAt = now;
          this.confidence = 0.8;
          this.releases++;
          this.lastOutcome = 'Visual release found; waiting for sound';
          this.phase = 'AUDIO_CONFIRMATION';
          this.confirm(now);
        }
      }
    }
    this.lastAt = now;
    this.lastDistance = d;
  }
  reset(reason?: string) {
    this.phase = 'IDLE';
    this.confidence = 0;
    this.compressedFrames = 0;
    if (reason) this.lastOutcome = reason;
  }
  resetSession() {
    this.reset();
    this.preparedAt = 0;
    this.lastCompressedAt = 0;
    this.releaseAt = -Infinity;
    this.lastAudio = -Infinity;
    this.lastFire = -Infinity;
    this.lastAt = 0;
    this.lastDistance = 1;
    this.preparations = 0;
    this.releases = 0;
    this.transients = 0;
    this.confirmations = 0;
    this.lastAudioStrength = 0;
    this.lastOutcome = 'Awaiting a snap';
  }
  get active() {
    return this.phase === 'PREPARATION' || this.phase === 'AUDIO_CONFIRMATION';
  }
}
