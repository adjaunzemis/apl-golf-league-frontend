import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Observable } from 'rxjs';

import { environment } from 'src/environments/environment';
import { ReadonlyRequestState } from 'src/app/shared/request-state';

/** Full API URL for a path relative to `environment.apiUrl`. */
export const api = (path: string): string => environment.apiUrl + path;

/** Configure TestBed with a real HttpClient backed by HttpTestingController, and inject `service`. */
export function setupServiceTest<T>(service: Type<T>): { service: T; http: HttpTestingController } {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  return { service: TestBed.inject(service), http: TestBed.inject(HttpTestingController) };
}

/** Subscribe to `source` and collect everything it emits. */
export function collect<T>(source: Observable<T>): T[] {
  const values: T[] = [];
  source.subscribe((v) => values.push(v));
  return values;
}

/** A "load then emit" case: calling `load` issues `GET url`, and `listener` emits the response. */
export interface ListenerCase<S> {
  name: string;
  load: (service: S) => void;
  listener: (service: S) => Observable<unknown>;
  url: string;
}

/**
 * Asserts the common service pattern: `load()` issues exactly one GET to `url`, and once the response
 * arrives, `listener()` emits a value equal to it.
 */
export function expectLoadEmits<S>(
  service: S,
  http: HttpTestingController,
  c: ListenerCase<S>,
  response: object = [{ id: 1 }],
): void {
  const emitted = collect(c.listener(service));
  c.load(service);
  const req = http.expectOne(api(c.url));
  expect(req.request.method).toBe('GET');
  expect(emitted).toEqual([]);
  req.flush(response);
  expect(emitted).toEqual([response]);
}

/** A "load then hold" case: calling `load` issues `GET url`, and `state` then holds the response. */
export interface RequestStateCase<S> {
  name: string;
  load: (service: S) => void;
  state: (service: S) => ReadonlyRequestState<unknown>;
  url: string;
}

/**
 * Asserts the signal service pattern: `load()` issues exactly one GET to `url` and marks `state`
 * loading; once the response arrives `state` holds it, and a failed request sets `state.error()`.
 */
export function expectLoadHolds<S>(
  service: S,
  http: HttpTestingController,
  c: RequestStateCase<S>,
  response: object = [{ id: 1 }],
): void {
  c.load(service);
  const req = http.expectOne(api(c.url));
  expect(req.request.method).toBe('GET');
  expect(c.state(service).loading()).toBe(true);
  req.flush(response);
  expect(c.state(service).value()).toEqual(response);
  expect(c.state(service).loading()).toBe(false);

  c.load(service);
  http.expectOne(api(c.url)).flush('down', { status: 500, statusText: 'Server Error' });
  expect(c.state(service).error()).toBe(true);
}
