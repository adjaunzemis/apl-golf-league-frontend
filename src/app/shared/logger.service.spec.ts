import { TestBed } from '@angular/core/testing';

import { Logger, LoggerService } from './logger.service';

describe('Logger', () => {
  let debug: ReturnType<typeof vi.spyOn>;
  let info: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('logs every level outside production', () => {
    const log = new Logger('', true);
    log.debug('d');
    log.info('i', 1);
    log.warn('w');
    log.error('e', { x: 1 });
    expect(debug).toHaveBeenCalledWith('d');
    expect(info).toHaveBeenCalledWith('i', 1);
    expect(warn).toHaveBeenCalledWith('w');
    expect(error).toHaveBeenCalledWith('e', { x: 1 });
  });

  it('drops debug and info in production but keeps warn and error', () => {
    const log = new Logger('', false);
    log.debug('d');
    log.info('i');
    log.warn('w');
    log.error('e');
    expect(debug).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('w');
    expect(error).toHaveBeenCalledWith('e');
  });

  it('prefixes scoped messages and keeps the verbosity', () => {
    const quiet = new Logger('', false).scoped('Thing');
    quiet.debug('hidden');
    quiet.error('Failed');
    expect(debug).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('[Thing] Failed');

    new Logger('', true).scoped('A').scoped('B').debug('hi');
    expect(debug).toHaveBeenCalledWith('[A] [B] hi');
  });

  it('is verbose in the test (development) environment when injected', () => {
    TestBed.inject(LoggerService).scoped('X').debug('shown');
    expect(debug).toHaveBeenCalledWith('[X] shown');
  });
});
