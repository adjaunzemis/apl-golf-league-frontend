import type { MockedObject } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { errorInterceptor } from './error-interceptor';
import { NotificationService } from 'src/app/notifications/notification.service';

const DEFAULT_MESSAGE =
  'Uh oh... An unknown error occurred! :( Please try again later. If this error persists, contact the webmaster.';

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

  /** Sends a GET, fails it with the given body/status, and returns the error the caller sees. */
  async function failRequest(body: { detail: string } | null, status: number) {
    let received: unknown;
    httpClient.get('/api/test').subscribe({ error: (e) => (received = e) });
    httpMock.expectOne('/api/test').flush(body, { status, statusText: 'Error' });
    await vi.runAllTimersAsync();
    return received;
  }

  it('shows the API error detail when the response has one', async () => {
    const error = await failRequest({ detail: 'Scorecard is locked' }, 400);

    expect(notificationServiceMock.showError).toHaveBeenCalledWith(
      'Error',
      'Scorecard is locked',
      5000,
    );
    expect(error).toMatchObject({ status: 400 });
  });

  it('shows the default message when the error response has no body', async () => {
    const error = await failRequest(null, 500);

    expect(notificationServiceMock.showError).toHaveBeenCalledWith('Error', DEFAULT_MESSAGE, 5000);
    expect(error).toMatchObject({ status: 500 });
  });

  it('does not retry failed requests', async () => {
    await failRequest(null, 503);
    // httpMock.verify() in afterEach fails if a retry was sent.
  });
});
