import { describe, expect, it } from 'vitest';
import { VanishMachine } from '../src/engine/state/vanish-state';
describe('privacy synchronized transitions', () => {
  it('honors an explicit local mute applied while invisible', () => {
    const m = new VanishMachine();
    m.enable();
    m.trigger(0, true);
    m.tick(2500);
    m.audioEnabled = false;
    m.trigger(2600, true);
    m.tick(5100);
    expect(m.audioOpen).toBe(false);
  });
  it('rejects triggers until background is captured and ignores duplicates', () => {
    const m = new VanishMachine();
    expect(m.trigger(0, true)).toBe(false);
    m.enable();
    expect(m.trigger(0, false)).toBe(false);
    expect(m.trigger(10, true)).toBe(true);
    expect(m.audioOpen).toBe(false);
    expect(m.trigger(11, true)).toBe(false);
    m.tick(2510);
    expect(m.state).toBe('INVISIBLE');
    expect(m.progress(2600)).toBe(1);
  });
  it('opens audio only after reconstruction and retains a pre-existing mute', () => {
    for (const muted of [true, false]) {
      const m = new VanishMachine();
      m.enable();
      m.audioEnabled = !muted;
      m.trigger(0, true);
      m.tick(2500);
      m.trigger(2600, true);
      expect(m.audioOpen).toBe(false);
      m.tick(5100);
      expect(m.state).toBe('VISIBLE');
      expect(m.audioOpen).toBe(!muted);
    }
  });
  it('clamps progress and fails closed', () => {
    const m = new VanishMachine();
    m.enable();
    m.trigger(100, true);
    expect(m.progress(50)).toBe(0);
    expect(m.progress(9999)).toBe(1);
    m.fail();
    expect(m.audioOpen).toBe(false);
    m.disable();
    expect(m.audioOpen).toBe(false);
  });
});
