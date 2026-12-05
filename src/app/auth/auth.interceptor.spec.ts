import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WritableSignal, signal } from '@angular/core';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { User } from '../shared/user.model';

describe('authInterceptor', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let userSubject: WritableSignal<User | null>;

  const futureDate = new Date(Date.now() + 3600 * 1000);
  const loggedInUser = new User(
    1,
    'golfer1',
    'g@a.com',
    'Golfer One',
    false,
    false,
    false,
    false,
    false,
    'bearer-token-999',
    futureDate,
  );

  beforeEach(() => {
    userSubject = signal<User | null>(null);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { user: userSubject } },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should pass request unmodified when user is not logged in', () => {
    userSubject.set(null);

    httpClient.get('/api/test').subscribe();

    const req = httpMock.expectOne('/api/test');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('should append Authorization header when user is logged in with valid token', () => {
    userSubject.set(loggedInUser);

    httpClient.get('/api/test').subscribe();

    const req = httpMock.expectOne('/api/test');
    expect(req.request.headers.has('Authorization')).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe('Bearer bearer-token-999');
    req.flush({});
  });
});
