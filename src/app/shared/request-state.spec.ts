import { Subject, of, throwError } from 'rxjs';

import { RequestState, retryFailed } from './request-state';

describe('RequestState', () => {
  let state: RequestState<number[]>;

  beforeEach(() => (state = new RequestState<number[]>()));

  it('starts empty, idle and without an error', () => {
    expect(state.value()).toBeUndefined();
    expect(state.loading()).toBe(false);
    expect(state.error()).toBe(false);
  });

  it('is loading until the response arrives, then holds it', () => {
    const response = new Subject<number[]>();
    state.load(() => response);
    expect(state.loading()).toBe(true);
    expect(state.value()).toBeUndefined();

    response.next([1]);
    response.complete();
    expect(state.value()).toEqual([1]);
    expect(state.loading()).toBe(false);
  });

  it('clears the value for a new load, unless asked to keep it', () => {
    state.load(() => of([1]));
    state.load(() => new Subject<number[]>());
    expect(state.value()).toBeUndefined();

    state.load(() => of([2]));
    state.load(() => new Subject<number[]>(), { keepValue: true });
    expect(state.value()).toEqual([2]);
    expect(state.loading()).toBe(true);
  });

  it('flags an error and stops loading when the request fails', () => {
    state.load(() => throwError(() => new Error('500')));
    expect(state.error()).toBe(true);
    expect(state.loading()).toBe(false);
    expect(state.value()).toBeUndefined();
  });

  it('ignores a slow earlier response once a newer request starts', () => {
    const season2025 = new Subject<number[]>();
    const season2026 = new Subject<number[]>();
    state.load(() => season2025);
    state.load(() => season2026);

    season2026.next([2026]);
    season2025.next([2025]);
    expect(state.value()).toEqual([2026]);
    expect(season2025.observed).toBe(false);
  });

  it('retries the last request, clearing the error', () => {
    let attempts = 0;
    state.load(() => {
      attempts++;
      return attempts === 1 ? throwError(() => new Error('500')) : of([1]);
    });
    expect(state.error()).toBe(true);

    state.retry();
    expect(attempts).toBe(2);
    expect(state.error()).toBe(false);
    expect(state.value()).toEqual([1]);
  });

  it('reset cancels the request and clears everything', () => {
    const response = new Subject<number[]>();
    state.load(() => response);
    state.reset();
    expect(response.observed).toBe(false);
    expect(state.loading()).toBe(false);
    state.retry(); // nothing to retry after a reset
    expect(state.loading()).toBe(false);
  });

  it('exposes a read-only view whose retry re-runs the request', () => {
    let attempts = 0;
    state.load(() => {
      attempts++;
      return of([attempts]);
    });
    const view = state.asReadonly();
    view.retry();
    expect(view.value()).toEqual([2]);
  });
});

describe('retryFailed', () => {
  it('retries only the states that failed', () => {
    const ok = { error: () => false, retry: vi.fn() };
    const failed = { error: () => true, retry: vi.fn() };
    retryFailed(ok, failed);
    expect(ok.retry).not.toHaveBeenCalled();
    expect(failed.retry).toHaveBeenCalled();
  });
});
