import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyApiResultSource,
  applyHealthCheck,
  createAiStatusTracker,
  createToastTimer,
} from '../../src/app/ai-status';

describe('app/ai-status: steadier AI status badge', () => {
  it('stays live after 1 or 2 fallbacks when /api/health reports AI configured, and flips on 3rd in a row', () => {
    let tracker = createAiStatusTracker();
    expect(tracker.badgeMode).toBe('checking');

    tracker = applyHealthCheck(tracker, 'live');
    expect(tracker.badgeMode).toBe('live');

    tracker = applyApiResultSource(tracker, 'fallback');
    expect(tracker.consecutiveFallbacks).toBe(1);
    expect(tracker.badgeMode).toBe('live');

    tracker = applyApiResultSource(tracker, 'fallback');
    expect(tracker.consecutiveFallbacks).toBe(2);
    expect(tracker.badgeMode).toBe('live');

    tracker = applyApiResultSource(tracker, 'fallback');
    expect(tracker.consecutiveFallbacks).toBe(3);
    expect(tracker.badgeMode).toBe('fallback');

    // A successful AI call resets the streak and restores live
    tracker = applyApiResultSource(tracker, 'ai');
    expect(tracker.consecutiveFallbacks).toBe(0);
    expect(tracker.badgeMode).toBe('live');
  });

  it('shows offline fallback immediately when /api/health reports AI not configured', () => {
    let tracker = createAiStatusTracker();
    tracker = applyHealthCheck(tracker, 'fallback');
    expect(tracker.badgeMode).toBe('fallback');

    tracker = applyApiResultSource(tracker, 'fallback');
    expect(tracker.badgeMode).toBe('fallback');
  });

  it('respects a pre-health fallback streak once /api/health resolves', () => {
    let tracker = createAiStatusTracker();
    tracker = applyApiResultSource(tracker, 'fallback');
    tracker = applyApiResultSource(tracker, 'fallback');
    tracker = applyApiResultSource(tracker, 'fallback');
    expect(tracker.badgeMode).toBe('fallback');

    tracker = applyHealthCheck(tracker, 'live');
    expect(tracker.badgeMode).toBe('fallback');
  });
});

describe('app/ai-status: pauseable toast auto-dismiss timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('auto-dismisses info toasts after 6 seconds, pauses on hover/focus, and resumes remaining time', () => {
    const onBeginExit = vi.fn();
    const onDismiss = vi.fn();
    const timer = createToastTimer({
      prefersReducedMotion: () => false,
      onBeginExit,
      onDismiss,
    });

    timer.schedule({ id: 'info-1', tone: 'info', message: 'Loaded Riya’s recorded demo profile' });

    // Advance 4s, then pause (simulating hover or focus)
    vi.advanceTimersByTime(4000);
    timer.pause();
    vi.advanceTimersByTime(10_000);
    expect(onBeginExit).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();

    // Resume: should finish after remaining ~2s + 200ms exit transition
    timer.resume();
    vi.advanceTimersByTime(1900);
    expect(onBeginExit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(onBeginExit).toHaveBeenCalledWith('info-1');
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onDismiss).toHaveBeenCalledWith('info-1');
  });

  it('removes immediately without exit animation under prefers-reduced-motion', () => {
    const onBeginExit = vi.fn();
    const onDismiss = vi.fn();
    const timer = createToastTimer({
      prefersReducedMotion: () => true,
      onBeginExit,
      onDismiss,
    });

    timer.schedule({ id: 'info-rm', tone: 'info', message: 'Saved.' });
    vi.advanceTimersByTime(6000);
    expect(onBeginExit).not.toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalledWith('info-rm');
  });

  it('never auto-dismisses error toasts and supports explicit cancel', () => {
    const onDismiss = vi.fn();
    const timer = createToastTimer({ onDismiss });

    timer.schedule({ id: 'err-1', tone: 'error', message: 'Could not import file.' });
    vi.advanceTimersByTime(60_000);
    expect(onDismiss).not.toHaveBeenCalled();

    timer.schedule({ id: 'info-2', tone: 'success', message: 'Copied.' });
    timer.cancel();
    vi.advanceTimersByTime(10_000);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
