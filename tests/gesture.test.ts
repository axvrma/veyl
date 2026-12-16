import { describe, expect, it } from 'vitest';
import { SnapDetector, type Point } from '../src/engine/gesture/snap-detector';
// Synthetic landmarks, not recorded human fixtures. Real-world accuracy remains unvalidated.
function hand(distance: number, scale = 0.2): Point[] {
  const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  p[0] = { x: 0.5, y: 0.5 + scale, z: 0 };
  p[9] = { x: 0.5, y: 0.5, z: 0 };
  p[12] = { x: 0.5, y: 0.5 - scale * 0.6, z: 0 };
  p[4] = { x: 0.5 + distance * scale, y: 0.5 - scale * 0.6, z: 0 };
  return p;
}
function prepare(d: SnapDetector, t = 1000) {
  d.update(hand(0.15), 0.95, t);
  d.update(hand(0.15), 0.95, t + 40);
}
describe('visual preparation plus acoustic release', () => {
  it('confirms one temporal snap and applies cooldown', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    prepare(d);
    d.audio(1070, 0.8);
    d.update(hand(0.75), 0.95, 1080);
    expect(count).toBe(1);
    expect(d.phase).toBe('COOLDOWN');
    prepare(d, 1200);
    d.update(hand(0.8), 0.95, 1280);
    d.audio(1285, 1);
    expect(count).toBe(1);
  });
  it('rejects acoustic-only clicks, claps, static compression, missing hands and low confidence', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    for (let t = 0; t < 3000; t += 40) {
      d.audio(t, 1);
      d.update(hand(0.15), 0.95, t);
    }
    d.update(undefined, 0, 3100);
    d.update(hand(0.8), 0.95, 3150);
    prepare(d, 4000);
    d.update(hand(0.8), 0.3, 4080);
    d.audio(4080, 1);
    expect(count).toBe(0);
  });
  it('rejects slow release and visual release without timely audio', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    prepare(d);
    for (let t = 1080; t < 1800; t += 40) d.update(hand(0.15 + (t - 1080) / 1200), 0.95, t);
    d.audio(1800, 1);
    expect(count).toBe(0);
    prepare(d, 2200);
    d.update(hand(0.8), 0.95, 2280);
    d.audio(2500, 1);
    expect(count).toBe(0);
  });
  it('normalizes to hand scale', () => {
    for (const scale of [0.08, 0.2, 0.35]) {
      const d = new SnapDetector();
      let count = 0;
      d.onSnap = () => count++;
      d.update(hand(0.15, scale), 0.95, 1000);
      d.update(hand(0.15, scale), 0.95, 1040);
      d.update(hand(0.8, scale), 0.95, 1080);
      d.audio(1100, 1);
      expect(count).toBe(1);
    }
  });
});

describe('physical-test timing regressions', () => {
  it('recognizes one confident contact sample followed by fast release and sound', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    d.update(hand(0.15), 0.95, 1000);
    d.update(hand(0.8), 0.95, 1090);
    d.audio(1100, 1);
    expect(count).toBe(1);
  });
  it('keeps a held preparation armed rather than dropping it after 700ms', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    for (let t = 1000; t <= 2200; t += 40) d.update(hand(0.15), 0.95, t);
    d.update(hand(0.8), 0.95, 2240);
    d.audio(2245, 1);
    expect(count).toBe(1);
  });
  it('requires stronger confidence for a single contact sample and never lets a static pose fire', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    d.update(hand(0.15), 0.75, 1000);
    d.update(hand(0.8), 0.75, 1090);
    d.audio(1100, 1);
    expect(count).toBe(0);
  });
});

describe('animation synchronization', () => {
  it('does not consume cooldown for a gesture ignored during an animation', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    d.canTrigger = () => false;
    prepare(d, 1000);
    d.update(hand(0.8), 0.95, 1080);
    d.audio(1085, 1);
    expect(count).toBe(0);
    expect(d.lastOutcome).toContain('current effect');
    d.canTrigger = () => true;
    prepare(d, 1200);
    d.update(hand(0.8), 0.95, 1280);
    d.audio(1285, 1);
    expect(count).toBe(1);
  });
});

describe('tracking gaps', () => {
  it('does not combine contact samples from unrelated attempts across a tracking stall', () => {
    const d = new SnapDetector();
    let count = 0;
    d.onSnap = () => count++;
    d.update(hand(0.15), 0.75, 1000);
    d.update(hand(0.8), 0.75, 1090);
    d.update(hand(0.15), 0.75, 1500);
    d.update(hand(0.8), 0.75, 1590);
    d.audio(1595, 1);
    expect(count).toBe(0);
  });
});
