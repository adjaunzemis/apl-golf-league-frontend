import type { Mock } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';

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
