import { signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

export interface LoadOptions {
  /**
   * Keep the current value on screen while the request runs (a refresh of the same data).
   * By default the value goes back to `undefined`, so sections show their skeletons.
   */
  keepValue?: boolean;
}

/**
 * One API resource a service holds, as signals: its latest `value` (`undefined` until loaded),
 * whether a request is in flight, and whether the last request failed.
 *
 * `load()` cancels any request still running, so a slow earlier response (e.g. the previous
 * season) can never overwrite a newer one.
 *
 * ```ts
 * // service
 * private readonly _golfer = new RequestState<GolferData>();
 * readonly golfer = this._golfer.asReadonly();
 * getGolfer(id: number) { this._golfer.load(() => this.http.get<GolferData>(url)); }
 *
 * // component template
 * @if (golfer.value(); as g) { ... } @else if (golfer.error()) { <app-section-error .../> } @else { skeleton }
 * ```
 */
export class RequestState<T> {
  private readonly _value = signal<T | undefined>(undefined);
  private readonly _loading = signal(false);
  private readonly _error = signal(false);
  private sub?: Subscription;
  private lastSource?: () => Observable<T>;

  /** The latest value; `undefined` until the first successful load. */
  readonly value = this._value.asReadonly();
  /** True while a request is in flight. */
  readonly loading = this._loading.asReadonly();
  /**
   * True when the last request failed (after any retries by the error interceptor, which has
   * already shown the user a toast with the reason).
   */
  readonly error = this._error.asReadonly();

  /** Runs `source` (cancelling any request in flight) and stores what it returns. */
  load(source: () => Observable<T>, options: LoadOptions = {}): void {
    this.sub?.unsubscribe();
    this.lastSource = source;
    if (!options.keepValue) {
      this._value.set(undefined);
    }
    this._error.set(false);
    this._loading.set(true);
    this.sub = source().subscribe({
      next: (value) => this._value.set(value),
      error: () => {
        this._error.set(true);
        this._loading.set(false);
      },
      complete: () => this._loading.set(false),
    });
  }

  /** Runs the last request again, keeping whatever value is showing. */
  retry(): void {
    if (this.lastSource) {
      this.load(this.lastSource, { keepValue: true });
    }
  }

  /** Cancels any request in flight and clears the value and error. */
  reset(): void {
    this.sub?.unsubscribe();
    this.lastSource = undefined;
    this._value.set(undefined);
    this._loading.set(false);
    this._error.set(false);
  }

  /** The read-only view of this state for components: signals plus `retry()`. */
  asReadonly(): ReadonlyRequestState<T> {
    return {
      value: this.value,
      loading: this.loading,
      error: this.error,
      retry: () => this.retry(),
    };
  }
}

export type ReadonlyRequestState<T> = Pick<
  RequestState<T>,
  'value' | 'loading' | 'error' | 'retry'
>;

/** Retries each of `states` whose last request failed, for a section that needs several. */
export function retryFailed(...states: { error: () => boolean; retry: () => void }[]): void {
  for (const state of states) {
    if (state.error()) {
      state.retry();
    }
  }
}
