import { TestBed } from '@angular/core/testing';

import { SectionErrorComponent } from './section-error.component';

describe('SectionErrorComponent', () => {
  function render(retryable = true) {
    const fixture = TestBed.createComponent(SectionErrorComponent);
    fixture.componentRef.setInput('message', "Couldn't load teams");
    fixture.componentRef.setInput('retryable', retryable);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the message as an alert', () => {
    const el = render().nativeElement as HTMLElement;
    expect(el.getAttribute('role')).toBe('alert');
    expect(el.textContent).toContain("Couldn't load teams");
  });

  it('emits retry when Retry is clicked', () => {
    const fixture = render();
    const retry = vi.fn();
    fixture.componentInstance.retry.subscribe(retry);
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('can hide the Retry button', () => {
    const el = render(false).nativeElement as HTMLElement;
    expect(el.querySelector('button')).toBeNull();
  });
});
