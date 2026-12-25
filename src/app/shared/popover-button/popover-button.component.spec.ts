import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PopoverButtonComponent } from './popover-button.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopoverButtonComponent],
  template: `
    <app-popover-button label="Officers" popoverLabel="2026 officers">
      <a href="mailto:a@example.com">Email</a>
    </app-popover-button>
  `,
})
class HostComponent {}

describe('PopoverButtonComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let button: HTMLButtonElement;

  beforeEach(async () => {
    vi.useFakeTimers();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    button = fixture.nativeElement.querySelector('button');
  });

  afterEach(() => vi.useRealTimers());

  async function settle() {
    await vi.runAllTimersAsync();
    fixture.detectChanges();
  }

  it('is a button that says it opens a dialog', () => {
    expect(button.textContent?.trim()).toBe('Officers');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('moves focus into the popover, and back to the button on Escape', async () => {
    button.focus();
    button.click();
    await settle();

    const popover = document.querySelector('[role="dialog"]');
    expect(popover?.getAttribute('aria-label')).toBe('2026 officers');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(popover?.contains(document.activeElement)).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });
});
