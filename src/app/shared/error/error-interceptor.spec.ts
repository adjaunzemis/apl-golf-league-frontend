import type { MockedObject } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { errorInterceptor } from './error-interceptor';
import { NotificationService } from 'src/app/notifications/notification.service';

const DEFAULT_MESSAGE =
  'Uh oh... An unknown error occurred! :( Please try again later. If this error persists, contact the webmaster.';

type Method = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

describe('errorInterceptor', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let notificationServiceMock: Pick<MockedObject<NotificationService>, 'showError'>;

  beforeEach(() => {
    vi.useFakeTimers();
    notificationServiceMock = { showError: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr(), withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  /**
   * Sends a request and answers it with each response in turn: a status number fails it with that
   * status (0 = network error), 'ok' succeeds. Runs fake timers after each response so retries go
   * out. Returns what the caller received and how many requests were sent.
   */
  async function send(
    method: Method,
    responses: (number | 'ok')[],
    errorBody: { detail: unknown } | null = null,
  ) {
    let error: unknown;
    let value: unknown;
    httpClient
      .request(method, '/api/test', { body: method === 'GET' || method === 'HEAD' ? null : {} })
      .subscribe({ next: (v) => (value = v), error: (e) => (error = e) });

    let sent = 0;
    for (const response of responses) {
      const req = httpMock.expectOne('/api/test');
      expect(req.request.method).toBe(method);
      sent++;
      if (response === 'ok') {
        req.flush({ ok: true });
      } else if (response === 0) {
        req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
      } else {
        req.flush(errorBody, { status: response, statusText: 'Error' });
      }
      await vi.runAllTimersAsync();
    }
    // httpMock.verify() in afterEach fails if more requests went out than responses were given.
    return { error, value, sent };
  }

  describe('error messages', () => {
    it('shows the API error detail when the response has one', async () => {
      const { error } = await send('POST', [400], { detail: 'Scorecard is locked' });

      expect(notificationServiceMock.showError).toHaveBeenCalledWith(
        'Error',
        'Scorecard is locked',
        5000,
      );
      expect(error).toMatchObject({ status: 400 });
    });

    it('shows a validation error (422) as readable text', async () => {
      await send('POST', [422], {
        detail: [
          { type: 'missing', loc: ['body', 'golfer_id'], msg: 'Field required', input: {} },
          { type: 'greater_than', loc: ['body', 'score'], msg: 'Input should be greater than 0' },
        ],
      });

      expect(notificationServiceMock.showError).toHaveBeenCalledWith(
        'Error',
        'golfer_id: Field required; score: Input should be greater than 0',
        5000,
      );
    });

    it('shows the default message when the error response has no body', async () => {
      const { error } = await send('POST', [500]);

      expect(notificationServiceMock.showError).toHaveBeenCalledWith(
        'Error',
        DEFAULT_MESSAGE,
        5000,
      );
      expect(error).toMatchObject({ status: 500 });
    });
  });

  describe('retries', () => {
    it('retries a GET after a server error and succeeds without showing an error', async () => {
      const { value, error } = await send('GET', [503, 'ok']);

      expect(value).toEqual({ ok: true });
      expect(error).toBeUndefined();
      expect(notificationServiceMock.showError).not.toHaveBeenCalled();
    });

    it('retries a GET after a network error', async () => {
      expect((await send('GET', [0, 'ok'])).value).toEqual({ ok: true });
    });

    it('retries a GET after a 429', async () => {
      expect((await send('GET', [429, 'ok'])).value).toEqual({ ok: true });
    });

    it('retries a HEAD after a server error', async () => {
      expect((await send('HEAD', [500, 'ok'])).sent).toBe(2);
    });

    it('waits a second before retrying', async () => {
      httpClient.get('/api/test').subscribe();
      httpMock.expectOne('/api/test').flush(null, { status: 503, statusText: 'Error' });

      await vi.advanceTimersByTimeAsync(999);
      httpMock.expectNone('/api/test');
      await vi.advanceTimersByTimeAsync(1);
      httpMock.expectOne('/api/test').flush({ ok: true });
    });

    it('gives up after two retries and shows one error', async () => {
      const { error, sent } = await send('GET', [500, 502, 503]);

      expect(sent).toBe(3);
      expect(error).toMatchObject({ status: 503 });
      expect(notificationServiceMock.showError).toHaveBeenCalledTimes(1);
    });

    it('does not retry a GET that failed with a 4xx', async () => {
      const { error, sent } = await send('GET', [404]);

      expect(sent).toBe(1);
      expect(error).toMatchObject({ status: 404 });
    });

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
      'never retries a %s, even after a server error',
      async (method) => {
        const { error, sent } = await send(method, [503]);

        expect(sent).toBe(1);
        expect(error).toMatchObject({ status: 503 });
        expect(notificationServiceMock.showError).toHaveBeenCalledTimes(1);
      },
    );
  });
});
