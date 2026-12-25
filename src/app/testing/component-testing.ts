import type { Mock } from 'vitest';
import { computed, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import { ReadonlyRequestState } from 'src/app/shared/request-state';
import { Highlight } from 'src/app/shared/highlight.model';
import { Season } from 'src/app/shared/season.model';

/** A mock NotificationService whose show* methods are spies. */
export function mockNotificationService(): {
  showSuccess: Mock;
  showError: Mock;
  showWarning: Mock;
  showInfo: Mock;
} {
  return {
    showSuccess: vi.fn(),
    showError: vi.fn(),
    showWarning: vi.fn(),
    showInfo: vi.fn(),
  };
}

/** jsdom lacks ResizeObserver, which some PrimeNG components (e.g. Tabs) use. Call before rendering. */
export function stubResizeObserver(): void {
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

/** An HTTP error like the API's, with a FastAPI-style `detail` message. */
export function apiError(detail: string, status = 400): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: { detail } });
}

/** A stand-in for a service's `RequestState` signals that a test drives by hand. */
export interface FakeRequestState<T> {
  /** Give this to the mock service in place of its read-only state. */
  readonly state: ReadonlyRequestState<T>;
  /**
   * Back to loading, as a new request does: with no value, or keeping it for a refresh
   * (`{ keepValue: true }`). Mock `getX()` methods can call this.
   */
  start(options?: { keepValue?: boolean }): void;
  /** The request succeeded. */
  respond(value: T): void;
  /** The request failed. */
  fail(): void;
}

/**
 * A `FakeRequestState` that starts out loading (or idle, with `{ loading: false }`, like a request
 * that hasn't been made yet). `state.retry` is a spy that restarts loading.
 */
export function fakeRequestState<T>({ loading: startLoading = true } = {}): FakeRequestState<T> {
  const value = signal<T | undefined>(undefined);
  const loading = signal(startLoading);
  const error = signal(false);
  const start = ({ keepValue = false } = {}) => {
    if (!keepValue) value.set(undefined);
    error.set(false);
    loading.set(true);
  };
  return {
    state: {
      value: value.asReadonly(),
      loading: loading.asReadonly(),
      error: error.asReadonly(),
      retry: vi.fn(() => {
        error.set(false);
        loading.set(true);
      }),
    },
    start,
    respond: (v) => {
      value.set(v);
      loading.set(false);
    },
    fail: () => {
      error.set(true);
      loading.set(false);
    },
  };
}

/**
 * A stand-in for `HighlightsService`, for a page with a highlights panel: `highlights` is a fake
 * RequestState that `getHighlights` starts, so `respond`/`fail` fill the panel. Provide it with
 * `mockNotificationService()` if the officers' dialog can open.
 */
export function fakeHighlightsService() {
  const state = fakeRequestState<Highlight[]>({ loading: false });
  return {
    highlights: state.state,
    getHighlights: vi.fn(() => state.start()),
    refresh: vi.fn(),
    createHighlight: vi.fn(),
    updateHighlight: vi.fn(),
    deleteHighlight: vi.fn(),
    respond: state.respond,
    fail: state.fail,
  };
}

/**
 * A stand-in for `SeasonsService`: `seasons` is a fake RequestState and `activeSeason` comes from
 * it, as in the real service. Pass `seasons` to start loaded; otherwise call `respond`/`fail`.
 */
export function fakeSeasonsService(seasons?: Season[]) {
  const state = fakeRequestState<Season[]>({ loading: !seasons });
  if (seasons) {
    state.respond(seasons);
  }
  return {
    seasons: state.state,
    activeSeason: computed(() => state.state.value()?.find((s) => s.is_active)),
    getSeasons: vi.fn(),
    createSeason: vi.fn(),
    setActiveSeason: vi.fn(),
    start: state.start,
    respond: state.respond,
    fail: state.fail,
  };
}
