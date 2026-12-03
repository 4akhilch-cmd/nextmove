/**
 * @module app/ai-status
 * Pure AI header status state machine (hysteresis based on `/api/health` plus
 * consecutive fallback streak) and pauseable toast auto-dismiss timer controller.
 */
import { UI_TIMING } from '../config';
import type { AiMode, ContentSource, ToastVM } from '../ui/types';

/** Tracks `/api/health` readiness and consecutive fallback streak for the global AI badge. */
export interface AiStatusTracker {
  readonly healthMode: AiMode;
  readonly consecutiveFallbacks: number;
  readonly badgeMode: AiMode;
}

/** Creates the initial AI status tracker before `/api/health` responds. */
export function createAiStatusTracker(): AiStatusTracker {
  return { healthMode: 'checking', consecutiveFallbacks: 0, badgeMode: 'checking' };
}

/** Applies the `/api/health` check result to the AI status tracker. */
export function applyHealthCheck(tracker: AiStatusTracker, healthMode: AiMode): AiStatusTracker {
  if (healthMode === 'fallback') {
    return {
      healthMode: 'fallback',
      consecutiveFallbacks: tracker.consecutiveFallbacks,
      badgeMode: 'fallback',
    };
  }
  const reachedStreak = tracker.consecutiveFallbacks >= UI_TIMING.aiFallbackStreakThreshold;
  return {
    healthMode,
    consecutiveFallbacks: tracker.consecutiveFallbacks,
    badgeMode: healthMode === 'live' && reachedStreak ? 'fallback' : healthMode,
  };
}

/**
 * Updates the tracker after an API call completes.
 * Keeps the global badge on `'live'` when `/api/health` reports AI configured
 * until `UI_TIMING.aiFallbackStreakThreshold` (3) consecutive calls fall back.
 */
export function applyApiResultSource(
  tracker: AiStatusTracker,
  source: ContentSource,
): AiStatusTracker {
  if (source === 'ai') {
    return { healthMode: tracker.healthMode, consecutiveFallbacks: 0, badgeMode: 'live' };
  }
  const consecutiveFallbacks = tracker.consecutiveFallbacks + 1;
  const shouldFlip =
    tracker.healthMode === 'fallback' ||
    consecutiveFallbacks >= UI_TIMING.aiFallbackStreakThreshold;
  const badgeMode: AiMode = shouldFlip
    ? 'fallback'
    : tracker.healthMode === 'live'
      ? 'live'
      : tracker.badgeMode;
  return { healthMode: tracker.healthMode, consecutiveFallbacks, badgeMode };
}

/** Controller for auto-dismissing non-error toasts with hover/focus pause support. */
export interface ToastTimerController {
  schedule(toast: ToastVM): void;
  pause(): void;
  resume(): void;
  cancel(): void;
}

/** Options for {@link createToastTimer}. */
export interface ToastTimerOptions {
  readonly autoDismissMs?: number;
  readonly exitMs?: number;
  readonly prefersReducedMotion?: () => boolean;
  readonly onBeginExit?: (toastId: string) => void;
  readonly onDismiss: (toastId: string) => void;
}

interface TimerState {
  activeId: string | null;
  remainingMs: number;
  startedAt: number;
  paused: boolean;
  mainTimer: ReturnType<typeof setTimeout> | null;
  exitTimer: ReturnType<typeof setTimeout> | null;
}

/** Clears both active countdown and exit-animation timers. */
function clearStateTimers(state: TimerState): void {
  if (state.mainTimer !== null) clearTimeout(state.mainTimer);
  if (state.exitTimer !== null) clearTimeout(state.exitTimer);
  state.mainTimer = null;
  state.exitTimer = null;
}

/** Starts the countdown timer for the active toast unless paused. */
function armTimer(state: TimerState, opts: ToastTimerOptions, exitMs: number): void {
  if (state.activeId === null || state.paused || state.mainTimer !== null) return;
  const id = state.activeId;
  state.startedAt = Date.now();
  state.mainTimer = setTimeout(
    () => {
      state.activeId = null;
      state.mainTimer = null;
      const reduced = opts.prefersReducedMotion?.() ?? false;
      if (reduced || !opts.onBeginExit || exitMs <= 0) {
        opts.onDismiss(id);
        return;
      }
      opts.onBeginExit(id);
      state.exitTimer = setTimeout(() => {
        state.exitTimer = null;
        opts.onDismiss(id);
      }, exitMs);
    },
    Math.max(0, state.remainingMs),
  );
}

/** Pauses the countdown timer and saves remaining milliseconds. */
function pauseTimerState(state: TimerState): void {
  if (state.activeId === null || state.paused) return;
  state.paused = true;
  if (state.mainTimer !== null) {
    clearTimeout(state.mainTimer);
    state.mainTimer = null;
    state.remainingMs = Math.max(0, state.remainingMs - (Date.now() - state.startedAt));
  }
}

/**
 * Creates a pauseable auto-dismiss timer for informational (`info` / `success`) toasts.
 * Error toasts are never auto-dismissed. Under reduced motion, dismissal happens
 * immediately without any exit animation delay.
 */
export function createToastTimer(opts: ToastTimerOptions): ToastTimerController {
  const autoMs = opts.autoDismissMs ?? UI_TIMING.toastAutoDismissMs;
  const exitMs = opts.exitMs ?? UI_TIMING.toastExitMs;
  const state: TimerState = {
    activeId: null,
    remainingMs: 0,
    startedAt: 0,
    paused: false,
    mainTimer: null,
    exitTimer: null,
  };
  return {
    schedule(toast: ToastVM): void {
      clearStateTimers(state);
      state.paused = false;
      if (toast.tone === 'error') {
        state.activeId = null;
        return;
      }
      state.activeId = toast.id;
      state.remainingMs = autoMs;
      armTimer(state, opts, exitMs);
    },
    pause(): void {
      pauseTimerState(state);
    },
    resume(): void {
      if (state.activeId === null || !state.paused) return;
      state.paused = false;
      armTimer(state, opts, exitMs);
    },
    cancel(): void {
      clearStateTimers(state);
      state.activeId = null;
      state.paused = false;
    },
  };
}
