import { Injectable } from '@angular/core';

import { environment } from 'src/environments/environment';

/**
 * Writes to the browser console. `debug` and `info` are dropped in production (and staging)
 * builds; `warn` and `error` always log.
 */
export class Logger {
  constructor(
    private readonly prefix = '',
    private readonly verbose = !environment.production,
  ) {}

  /** A logger whose messages start with `[scope]`, e.g. the component's name. */
  scoped(scope: string): Logger {
    return new Logger(`${this.prefix}[${scope}] `, this.verbose);
  }

  debug(message: string, ...data: unknown[]): void {
    if (this.verbose) {
      console.debug(this.prefix + message, ...data);
    }
  }

  info(message: string, ...data: unknown[]): void {
    if (this.verbose) {
      console.info(this.prefix + message, ...data);
    }
  }

  warn(message: string, ...data: unknown[]): void {
    console.warn(this.prefix + message, ...data);
  }

  error(message: string, ...data: unknown[]): void {
    console.error(this.prefix + message, ...data);
  }
}

/** The app's logger: `private log = inject(LoggerService).scoped('MyComponent')`. */
@Injectable({ providedIn: 'root' })
export class LoggerService extends Logger {
  constructor() {
    super();
  }
}
