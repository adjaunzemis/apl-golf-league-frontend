import { TestBed } from '@angular/core/testing';

import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = document.documentElement;

  function create(prefersDark = false): ThemeService {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: prefersDark }));
    TestBed.configureTestingModule({});
    return TestBed.inject(ThemeService);
  }

  beforeEach(() => {
    localStorage.clear();
    root.classList.remove('dark');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('restores a saved preference', () => {
    localStorage.setItem('theme-preference', 'dark');
    const service = create(false);
    expect(service.isDark()).toBe(true);
  });

  it('falls back to the system preference when nothing is saved', () => {
    expect(create(true).isDark()).toBe(true);
  });

  it('defaults to light when nothing is saved and the system prefers light', () => {
    expect(create(false).isDark()).toBe(false);
  });

  it('toggleTheme flips the .dark class and saves the choice', () => {
    const service = create(false);
    service.toggleTheme();
    expect(root.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('theme-preference')).toBe('dark');
    service.toggleTheme();
    expect(root.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('theme-preference')).toBe('light');
  });
});
